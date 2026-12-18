import { themes, animated } from './extra-scenes.js'

import { motion } from './extra-motion.js'

const geometry = new WeakMap()
// Only the desktop's top-level webview gets an overlay.
if (window === window.top && document.getElementById('root')) startExtras()

function startExtras() {
  const sheet = document.createElement('link')
  sheet.rel = 'stylesheet'
  sheet.href = '/assets/desktop-extra.css'
  document.head.append(sheet)

  const key = 'desktop-extra.appearance.v1'
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const defaults = { profile: 'quality', pacing: 'sync', scene: 'aurora', background: '', strength: 30, motion: !reduced.matches, speed: 1, blur: 10 }
  let prefs = { ...defaults }
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (saved && Object.hasOwn(themes, saved.scene)) {
      for (const field of Object.keys(defaults)) {
        if (typeof saved[field] === typeof defaults[field]) prefs[field] = saved[field]
      }
      if (!['quality','balanced','efficiency','static'].includes(prefs.profile)) prefs.profile = 'quality'
      if (!['sync','smooth','original'].includes(prefs.pacing)) prefs.pacing = defaults.pacing
      if (prefs.scene === 'off' || !Object.hasOwn(themes, prefs.background)) prefs.background = ''
      if (/^#[0-9a-f]{6}$/i.test(saved.accent)) prefs.accent = saved.accent
      if (reduced.matches) prefs.motion = false
    }
  } catch { /* Use the default theme if local storage is unavailable. */ }

  const stage = document.createElement('div')
  stage.id = 'extra-stage'
  stage.setAttribute('aria-hidden', 'true')
  const launch = document.createElement('button')
  launch.id = 'extra-toggle'
  launch.title = 'Desktop Extra · Ctrl+Shift+,'
  launch.setAttribute('aria-label', 'Open Desktop Extra')
  launch.textContent = '✦'
  const panel = document.createElement('dialog')
  panel.id = 'extra-panel'
  panel.setAttribute('aria-labelledby', 'extra-title')
  panel.innerHTML = `
    <header><h2 id="extra-title">Desktop Extra</h2>
      <button aria-label="Close" data-close>×</button></header>
    <div class="extra-layout">
      <div class="extra-settings">
        <div class="extra-preview">
          <div class="extra-art" aria-hidden="true"></div>
          <strong></strong><button data-motion aria-label="Play or pause animation"></button>
        </div>
        <div class="extra-choice"><span></span><button data-save></button></div>
        <label>Rendering <select name="profile">
          <option value="quality">Quality</option><option value="balanced">Balanced</option>
          <option value="efficiency">Efficiency</option><option value="static">Static</option>
        </select></label>
        <label>Quality motion <select name="pacing">
          <option value="sync">Display synchronised</option>
          <option value="smooth">Smooth</option>
          <option value="original">Original</option>
        </select></label>
        <label>Background <select name="background"><option value="">Theme default</option><option value="off">None</option></select></label>
        <label>Accent colour <input type="color" aria-label="Accent colour"></label>
        <label>Backdrop <input type="range" name="strength" min="0" max="80"><output></output></label>
        <label>Motion speed <input type="range" name="speed" min="0.25" max="2" step="0.25"><output></output></label>
        <label>Glass blur <input type="range" name="blur" min="0" max="24"><output></output></label>
      </div>
      <div class="extra-library">
        <div class="extra-search">
          <input type="search" placeholder="Find a theme" aria-label="Find a theme">
          <select aria-label="Collection">
            <option value="">All themes</option><option value="saved">★ Favourites</option>
            <option value="motion">Animated</option><option value="original">Originals</option>
            <option value="scene">Scenes</option><option value="linux">Linux</option>
            <option value="classic">Classic</option><option value="gaming">Gaming</option>
            <option value="community">Community</option>
          </select>
        </div>
        <div class="extra-scenes" role="group" aria-label="Themes"></div>
        <small aria-live="polite"></small>
      </div>
    </div>
    <footer><button data-reset>Reset</button><span role="status"></span><button data-close>Done</button></footer>`
  document.body.append(stage, launch, panel)
  const find = selector => panel.querySelector(selector)
  const colour = find('[type=color]')
  const ranges = panel.querySelectorAll('[type=range]')
  const play = find('[data-motion]')
  const status = find('[role=status]')
  const root = document.documentElement
  const gallery = find('.extra-scenes')
  const search = find('[type=search]')
  const category = find('[aria-label=Collection]')
  const save = find('[data-save]')
  const background = find('[name=background]')
  const profile = find('[name=profile]')
  const pacing = find('[name=pacing]')
  const render = motion(stage, find('.extra-art'), draw)
  profile.onchange = () => { prefs.profile = profile.value; apply() }
  pacing.onchange = () => { prefs.pacing = pacing.value; apply() }
  const favourites = new Set()
  const starKey = 'desktop-extra.themes.v1'
  try {
    const ids = JSON.parse(localStorage.getItem(starKey))
    if (Array.isArray(ids)) for (const id of ids) if (Object.hasOwn(themes, id)) favourites.add(id)
  } catch { /* Private storage. */ }
  const ids = Object.keys(themes)
  for (const id of ids) {
    if (animated(id) && themes[id].category !== 'classic') background.add(new Option(themes[id].name, id))
  }
  const mode = () => (['dark','light'].includes(root.dataset.theme) && root.dataset.theme) || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  const normalise = value => value.toLowerCase().replace(/[^a-z0-9]/g, '')
  const cards = new Map()
  const thumbnails = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting || !target.isConnected || !panel.open) continue
      thumbnails.unobserve(target)
      target.src = target.dataset.src
    }
  }, {root: gallery, rootMargin: '100px'})
  function clearGallery() {
    thumbnails.disconnect()
    gallery.replaceChildren()
    cards.clear()
  }
  function browse() {
    const group = category.value
    const query = normalise(search.value)
    const matches = ids.filter(id => {
      if (group === 'saved' && !favourites.has(id)) return false
      if (group === 'motion' && !animated(id)) return false
      if (group && !['saved', 'motion'].includes(group) && group !== themes[id].category) return false
      return normalise(themes[id].name).includes(query) || normalise(id.replace(/^cde-/, '')).includes(query)
    })
    const fragment = document.createDocumentFragment()
    const colourMode = mode()
    for (const id of matches) {
      if (cards.has(id)) {
        fragment.append(cards.get(id))
        continue
      }
      const theme = themes[id]
      const button = document.createElement('button')
      button.dataset.scene = id
      button.title = theme.name
      button.setAttribute('aria-pressed', id === prefs.scene)
      const sample = document.createElement('div')
      sample.className = 'extra-sample'
      const [accent, base, ink, muted] = theme[mode()]
      const art = theme[colourMode + 'Art']
      if (art) {
        const image = document.createElement('img')
        image.alt = ''
        image.dataset.src = '/assets/extra-still-' + art + '.svg'
        thumbnails.observe(image)
        sample.append(image)
      } else if (theme.category === 'original' && animated(id)) {
        const thumbnail = document.createElement('canvas')
        thumbnail.style.cssText = 'width:100%;height:100%;display:block'
        sample.append(thumbnail)
      } else if (theme.category === 'original') {
        sample.style.background = 'linear-gradient(135deg,' + base + ',' + ink + ',' + accent + ')'
      } else {
        sample.style.background = 'linear-gradient(115deg,' + base + ' 38%,' + accent + ' 38% 61%,' +
          muted + ' 61% 80%,' + ink + ' 80%)'
      }
      const name = document.createElement('span')
      name.textContent = (favourites.has(id) ? '★ ' : '') + theme.name
      button.append(sample, name)
      button.onclick = () => {
        prefs.scene = id
        prefs.background = ''
        delete prefs.accent
        apply()
      }
      cards.set(id, button)
      fragment.append(button)
    }
    gallery.replaceChildren(fragment)
    for (const canvas of gallery.querySelectorAll('canvas')) {
      const id = canvas.closest('button').dataset.scene
      draw(canvas, id, [themes[id].name, ...themes[id][mode()]], 2)
    }
    find('small').textContent = matches.length ? matches.length + (matches.length === 1 ? ' theme' : ' themes')
      : group === 'saved' && !favourites.size ? 'Star a theme to save it here.' : 'No matching themes'
    gallery.scrollTop = 0
  }
  search.oninput = category.onchange = browse
  save.onclick = () => {
    if (favourites.has(prefs.scene)) favourites.delete(prefs.scene)
    else favourites.add(prefs.scene)
    try { localStorage.setItem(starKey, JSON.stringify([...favourites])) } catch { status.textContent = 'Session only' }
    const card = cards.get(prefs.scene)
    if (card) card.querySelector('span').textContent = (favourites.has(prefs.scene) ? '★ ' : '') + themes[prefs.scene].name
    const y = gallery.scrollTop
    browse()
    gallery.scrollTop = y
    apply(false)
  }
  background.onchange = () => { prefs.background = background.value; apply() }

  function refresh() {
    const scene = prefs.background || prefs.scene
    const palette = [themes[scene].name, ...themes[scene][mode()]]
    palette[1] = prefs.accent || palette[1]
    render({ scene, mode: mode(), palette, speed: prefs.speed, profile: prefs.profile, pacing: prefs.pacing,
      play: prefs.motion && prefs.profile !== 'static' && !reduced.matches, open: panel.open })
  }
  let selected
  function apply(savePrefs = true) {
    const theme = themes[prefs.scene]
    const [accent, base, ink, muted] = theme[mode()]
    const off = prefs.scene === 'off'
    const moving = animated(prefs.background || prefs.scene)
    stage.hidden = !moving || prefs.strength === 0
    root.toggleAttribute('data-extra-theme', !stage.hidden)
    root.toggleAttribute('data-extra-palette', theme.category !== 'original')
    for (const [name, value] of Object.entries({
      accent: prefs.accent || accent, base, ink, muted: muted || ink,
      blur: prefs.blur + 'px', strength: prefs.strength / 100
    })) root.style.setProperty('--extra-' + name, value)
    colour.value = prefs.accent || accent
    colour.disabled = background.disabled = off
    background.value = prefs.background
    profile.value = prefs.profile
    pacing.value = prefs.pacing
    pacing.parentElement.hidden = prefs.profile !== 'quality' || !moving ||
      themes[prefs.background || prefs.scene].category !== 'original'
    if (selected !== prefs.scene) {
      cards.get(selected)?.setAttribute('aria-pressed', false)
      cards.get(prefs.scene)?.setAttribute('aria-pressed', true)
      selected = prefs.scene
    }
    find('strong').textContent = theme.name
    find('.extra-choice span').textContent = theme.category === 'original' ? 'Desktop Extra' : 'Claude Desktop Extra'
    find('.extra-preview').classList.toggle('is-static', !moving)
    save.textContent = favourites.has(prefs.scene) ? '★ Saved' : '☆ Save'
    save.setAttribute('aria-pressed', favourites.has(prefs.scene))
    play.hidden = !moving || reduced.matches || prefs.profile === 'static'
    play.textContent = prefs.motion ? 'Ⅱ  Pause' : '▷  Play'
    for (const range of ranges) {
      range.disabled = off || (!moving && range.name !== 'blur') || (range.name === 'speed' && play.hidden)
      range.value = prefs[range.name]
      range.nextElementSibling.value = range.value + ({ strength: '%', speed: '×', blur: 'px' })[range.name]
    }
    if (savePrefs) {
      try {
        localStorage.setItem(key, JSON.stringify(prefs))
        status.textContent = 'Saved locally'
      } catch { status.textContent = 'Session only' }
    }
    refresh()
  }
  launch.onclick = () => {
    panel.showModal()
    status.textContent = ''
    search.value = category.value = ''
    browse()
    gallery.querySelector('[aria-pressed=true]')?.scrollIntoView({block: 'nearest'})
    search.focus({preventScroll: true})
    refresh()
  }
  new MutationObserver(() => {
    if (panel.open) { clearGallery(); browse() }
    apply(false)
  }).observe(root, { attributes: true, attributeFilter: ['data-theme'] })
  panel.onclose = () => { clearGallery(); refresh() }
  for (const button of panel.querySelectorAll('[data-close]')) button.onclick = () => panel.close()
  panel.querySelector('[data-reset]').onclick = () => { prefs = { ...defaults }; apply() }
  play.onclick = () => { prefs.motion = !prefs.motion; apply() }
  colour.oninput = () => { prefs.accent = colour.value; apply() }
  for (const range of ranges) {
    range.oninput = () => { prefs[range.name] = Number(range.value); apply() }
  }
  window.addEventListener('keydown', event => {
    if (event.ctrlKey && event.shiftKey && event.code === 'Comma' && !event.repeat) {
      event.preventDefault()
      event.stopPropagation()
      if (panel.open) panel.close()
      else launch.click()
    }
  }, true)
  reduced.onchange = () => { if (reduced.matches) prefs.motion = false; apply(false) }
  apply(false)
}

// Keep geometry in the original design coordinates, independent of backing resolution.
function draw(canvas, scene, [, accent, base, glow], time, profile = 'quality', size) {
  const rect = canvas.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  // Some Chromium surfaces report a logical box even at fractional scale.
  const native = size?.scale === devicePixelRatio &&
    Math.abs(size.width - rect.width * devicePixelRatio) <= 1 &&
    Math.abs(size.height - rect.height * devicePixelRatio) <= 1
  const pixels = native ? size.width : Math.round(rect.width * devicePixelRatio)
  const limit = profile === 'efficiency' ? 960 : profile === 'balanced' ? 1600 : Infinity
  const physicalWidth = Math.min(limit, pixels)
  const physicalHeight = physicalWidth === pixels && native ? size.height :
    Math.round(physicalWidth * rect.height / rect.width)
  const width = Math.min(1600, canvas.clientWidth)
  const height = Math.round(width * canvas.clientHeight / canvas.clientWidth)
  if (!width || !height) return
  if (canvas.width !== physicalWidth || canvas.height !== physicalHeight) {
    canvas.width = physicalWidth
    canvas.height = physicalHeight
    geometry.delete(canvas)
  }
  const ctx = canvas.getContext('2d', {alpha: false})
  if (!ctx) return
  ctx.setTransform(physicalWidth / width, 0, 0, physicalHeight / height, 0, 0)
  const key = [width, height, accent, base, glow].join()
  let cached = geometry.get(canvas)
  if (cached?.key !== key) {
    const sky = ctx.createLinearGradient(0, 0, 0, height)
    sky.addColorStop(0, base)
    sky.addColorStop(0.8, glow)
    sky.addColorStop(1, base)
    const wave = ctx.createLinearGradient(0, 0, 0, height * 0.78)
    wave.addColorStop(0, accent + '00')
    wave.addColorStop(0.48, accent + 'b0')
    wave.addColorStop(1, glow + '00')
    const ridges = [0, 1, 2].map(layer => {
      const path = new Path2D()
      path.moveTo(0, height)
      for (let i = 0; i <= 60; i++) {
        const ridge = Math.sin(i / 4 + layer) * 0.06 + Math.cos(i * 31.7) * 0.035
        path.lineTo(i * width / 60, height * (0.68 + layer * 0.105 + ridge))
      }
      path.lineTo(width, height)
      return path
    })
    cached = { key, sky, wave, ridges }
    geometry.set(canvas, cached)
  }
  ctx.fillStyle = cached.sky
  ctx.fillRect(0, 0, width, height)
  function disc(x, y, radius, fill) {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, 2 * Math.PI)
    ctx.fill()
  }
  const snow = scene === 'winter'
  const orbit = scene === 'orbit'
  const dusk = scene === 'sunset'
  if (dusk || orbit || snow) {
    const size = Math.min(width * 0.16, height * 0.24)
    const x = width * 0.73
    const y = height * (dusk ? 0.59 : 0.36) + 3 * Math.sin(time / 4)
    const sun = ctx.createLinearGradient(x, y - size, x, y + size)
    sun.addColorStop(0, accent)
    sun.addColorStop(1, orbit ? base : glow)
    disc(x, y, size, sun)
    if (orbit) {
      ctx.strokeStyle = accent
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.ellipse(x, y, size * 1.8, size * 0.31, -0.35, -0.3, Math.PI + 0.2)
      ctx.stroke()
    }
  } else {
    for (let band = 0; band < 3; band++) {
      ctx.fillStyle = cached.wave
      ctx.beginPath()
      ctx.moveTo(0, 0)
      let previousY
      for (let i = 0; i <= 100; i++) {
        const y = 0.39 + 0.09 * band + 0.14 * Math.sin(i / 17 + time / 4 + band)
          + 0.06 * Math.cos(i / 8 - time / 3)
        const x = width * i / 100
        // Draw the same contour in two smaller paths. Split on a physical
        // pixel boundary even at fractional zoom so the fills meet cleanly.
        if (i === 50 && physicalWidth >= 100) {
          const cut = Math.floor(physicalWidth / 2) * width / physicalWidth
          const t = (x - cut) * 100 / width
          const edge = height * (y + t * (previousY - y))
          ctx.lineTo(cut, edge)
          ctx.lineTo(cut, 0)
          ctx.fill()
          ctx.beginPath()
          ctx.moveTo(cut, 0)
          ctx.lineTo(cut, edge)
        }
        ctx.lineTo(x, height * y)
        previousY = y
      }
      ctx.lineTo(width, 0)
      ctx.fill()
    }
  }
  if (!orbit) {
    for (let layer = 0; layer < 3; layer++) {
      ctx.fillStyle = base + ['70', 'af', 'ff'][layer]
      ctx.fill(cached.ridges[layer])
    }
  }
  for (let i = 1; i < 145; i++) {
    const x = (i * 0.618034 + time * (orbit ? 0.003 : 0.0006)) % 1
    const y = (i * i * 0.03713 + (snow ? time * (0.028 + i % 5 / 95) : 0)) % 1
    if (!snow && !orbit && y > 0.58) continue
    ctx.globalAlpha = 0.56 + 0.35 * Math.sin(time + i)
    disc(x * width, y * height, (snow ? 1.15 : 0.5) + i % 4 * 0.31, '#ffffff')
  }
  ctx.globalAlpha = 1
}
