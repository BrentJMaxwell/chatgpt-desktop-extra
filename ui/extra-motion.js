import { svgFor, themes, animated } from './extra-scenes.js'
import { aurora } from './extra-aurora.js'

// One timeline per scene. Only the visible preview moves while the gallery is open.
export function motion(stage, preview, draw) {
  const main = surface(stage)
  const mini = surface(preview)
  let frame, elapsed = 0, started, next, skip, current, state
  let battery, busyUntil = 0
  function clock(now) {
    return elapsed + (started == null ? 0 : (now - started) * state.speed)
  }
  function cadence() {
    if (state.profile === 'quality') return 0
    if (state.profile === 'efficiency') return 1000 / 8
    return 1000 / (performance.now() < busyUntil ? 8 : battery?.charging === false ? 10 : 15)
  }
  function paint(view, time) {
    const canvas = view.canvas
    if (!canvas) return
    try {
      draw(canvas, current, state.palette, time / 1000, state.profile, view.size, view.shader)
    } catch (error) {
      if (!view.shader) throw error
      view.fallback()
    }
  }
  function tick(now) {
    frame = requestAnimationFrame(tick)
    const interval = cadence()
    if (!interval && state.pacing !== 'original') {
      // Follow display refreshes up to 60 fps. Carry fractional time on
      // faster displays, tolerate clock rounding and discard missed frames.
      const period = 1000 / 60
      if (now + 0.5 < next) return
      next = (now + 0.5 >= next + period ? now : next) + period
      if (state.pacing === 'smooth') {
        skip = !skip
        if (skip) return
      }
    } else {
      if (now < next) return
      next = interval ? Math.max(next + interval, now) : now + 40
    }
    const view = state.open ? mini : main
    const time = clock(now)
    if (view.canvas) paint(view, time)
    else for (const a of view.animations) a.currentTime = time
  }
  function update(options = state) {
    if (!options) return
    const now = performance.now()
    elapsed = current === options.scene ? clock(now) : 0
    state = options
    current = options.scene
    cancelAnimationFrame(frame)
    const running = state.play && !document.hidden && document.hasFocus()
    started = running ? now : null
    const active = state.open ? mini : main
    for (const view of [main, mini]) {
      const enabled = view === main ? !stage.hidden : state.open
      view.show(enabled ? current : 'off', state.mode)
      if (!enabled) continue
      const native = running && active === view && !cadence()
      for (const a of view.animations) {
        a.pause()
        a.currentTime = elapsed
        a.playbackRate = state.speed
        if (native) a.play()
      }
      paint(view, elapsed)
    }
    if (running && (active.canvas || (active.animations.length && cadence()))) {
      skip = false
      next = now + (cadence() || (state.pacing === 'original' ? 40 : 1000 / 60))
      frame = requestAnimationFrame(tick)
    }
  }
  function surface(host) {
    const shadow = host.attachShadow({ mode: 'closed' })
    let key
    const view = { animations: [], canvas: null, size: null, show, fallback }
    function mount(gpu) {
      const canvas = document.createElement('canvas')
      if (gpu) view.shader = aurora(canvas, fallback)
      view.canvas = canvas
      canvas.dataset.renderer = gpu ? 'gpu' : 'canvas'
      canvas.style.cssText = 'width:100%;height:100%;display:block'
      shadow.replaceChildren(canvas)
    }
    function fallback() {
      view.shader?.dispose()
      view.shader = null
      mount(false)
      paint(view, clock(performance.now()))
      reportFallback()
    }
    function reportFallback() {
      document.querySelector('#extra-panel [role=status]').textContent =
        'GPU unavailable. Using Canvas. Switch to Canvas and back to retry.'
    }
    function show(id, mode) {
      const gpu = id === 'aurora' && state.profile === 'quality' && state.renderer === 'gpu'
      const nextKey = id + mode + (gpu ? '-gpu' : '')
      if (key === nextKey) {
        if (gpu && !view.shader && state.open) reportFallback()
        return
      }
      key = nextKey
      view.shader?.dispose()
      view.shader = null
      if (!animated(id)) {
        shadow.replaceChildren()
        view.canvas = null
        view.animations = []
      } else if (themes[id].category === 'original') {
        view.animations = []
        if (gpu) {
          try { mount(true) } catch { fallback() }
        } else {
          mount(false)
        }
      } else {
        // Keep the previous frame until the selected artwork is available.
        for (const a of view.animations) a.pause()
        view.animations = []
        view.canvas = null
        svgFor(id, mode).then(svg => {
          if (key !== id + mode) return
          shadow.innerHTML = svg
          view.animations = shadow.getAnimations()
          update()
        }).catch(() => {
          if (key !== id + mode) return
          key = null
          shadow.replaceChildren()
          document.querySelector('#extra-panel [role=status]').textContent = 'Artwork unavailable. Select another theme.'
        })
      }
    }
    const observer = new ResizeObserver(([entry]) => {
      const box = entry.devicePixelContentBoxSize?.[0]
      view.size = box && { width: box.inlineSize, height: box.blockSize, scale: devicePixelRatio }
      if (view.canvas && state) paint(view, clock(performance.now()))
    })
    observer.observe(host, { box: 'device-pixel-content-box' })
    return view
  }
  function watchScale() {
    matchMedia('(resolution: ' + devicePixelRatio + 'dppx)').addEventListener('change', () => {
      watchScale()
      for (const view of [main, mini]) {
        if (view.canvas) paint(view, clock(performance.now()))
      }
    }, { once: true })
  }
  watchScale()
  for (const event of ['focus', 'blur']) window.addEventListener(event, () => update())
  document.addEventListener('visibilitychange', () => update())
  const busy = () => { if (state?.profile === 'balanced') busyUntil = performance.now() + 650 }
  for (const name of ['keydown', 'wheel', 'scroll']) window.addEventListener(name, busy, { passive: true, capture: true })
  return options => {
    if (options.profile === 'balanced' && !battery && navigator.getBattery) {
      battery = {}
      navigator.getBattery().then(b => { battery = b }).catch(() => {})
    }
    update(options)
  }
}
