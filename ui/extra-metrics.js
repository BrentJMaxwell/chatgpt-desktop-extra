// Opt-in counters for the actual background, independent of the small preview.
// Draw rates describe submissions. Only an external compositor trace measures presentation.
export function monitor(panel, view, host, running, interval) {
  const set = (key, text) => { panel.querySelector('[data-' + key + ']').textContent = text }
  let frame, first, last, count = 0, longest = 0, refreshes = 0, gaps = 0, time = 0
  const native = !view.canvas && !interval
  const surface = view.canvas
  const svg = view.animations.length > 0
  const label = surface?.dataset.renderer
  let gpu = 'Managed by browser'
  const accelerated = label === 'gpu' || label === 'world'
  if (accelerated) {
    const gl = surface.getContext('webgl2')
    const ext = gl?.getExtension('WEBGL_debug_renderer_info')
    gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'WebGL2'
  }
  set('backend', accelerated ? label === 'world' ? 'WebGL2 · 3D' : 'WebGL2' : surface ? 'Canvas 2D' : svg ? 'SVG' : 'Still')
  set('device', gpu)
  set('health', view.warning || (host.hidden ? 'Background off' : 'Ready'))
  function size() {
    const w = surface?.width || Math.round(host.clientWidth * devicePixelRatio)
    const h = surface?.height || Math.round(host.clientHeight * devicePixelRatio)
    set('size', host.hidden ? '—' : w + ' × ' + h)
  }
  size()
  set('rate', running && (surface || svg) ? 'Measuring…' : 'Paused')
  set('interval', '—')
  set('refresh', '—')
  function sample(now) {
    first ??= now
    refreshes++
    const elapsed = now - first
    if (elapsed >= 1000) {
      size()
      set('refresh', ((refreshes - 1) * 1000 / elapsed).toFixed(1) + ' Hz')
      set('rate', native ? 'SVG timeline' : (time ? (count * 1000 / time).toFixed(1) + ' fps' : 'Measuring…'))
      set('interval', native || !count ? '—' :
        (time / count).toFixed(1) + ' ms · ' + longest.toFixed(1) + ' ms peak · ' + gaps + ' late')
      first = now
      count = longest = gaps = time = 0
      refreshes = 1
    }
    frame = requestAnimationFrame(sample)
  }
  if (running && (surface || svg)) frame = requestAnimationFrame(sample)
  return {
    draw(now) {
      if (last !== undefined) {
        const delta = now - last
        count++
        time += delta
        longest = Math.max(longest, delta)
        if (delta > interval * 1.5) gaps++
      }
      last = now
    },
    stop() { cancelAnimationFrame(frame) }
  }
}
