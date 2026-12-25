import { themes, animated, worlds } from './extra-scenes.js'
import { conditions } from './extra-conditions.js'
import { environmentPanel } from './extra-controls.js'
import { localLibrary } from './extra-local.js'
import { draw } from './extra-draw.js'
import { motion } from './extra-motion.js'

// Only the desktop's top-level webview gets an overlay.
if (window === window.top && document.getElementById('root')) startExtras()

function startExtras() {
  const sheet = document.createElement('link')
  sheet.rel = 'stylesheet'
  sheet.href = '/assets/desktop-extra.css'
  document.head.append(sheet)

  const key = 'desktop-extra.appearance.v1'
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const defaults = { profile: 'quality', pacing: 'sync', renderer: 'auto', scene: 'aurora', background: '', strength: 30, motion: !reduced.matches, speed: 1, blur: 10, hexBlur: 10 }
  let prefs = { ...defaults }
  const setting = name => name === 'blur' && themes[prefs.background || prefs.scene].hex ? 'hexBlur' : name
  let environments = {}
  let restore
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (saved && Object.hasOwn(themes, saved.scene)) {
      for (const field of Object.keys(defaults)) if (typeof saved[field] === typeof defaults[field]) prefs[field] = saved[field]
      if (!Number.isInteger(prefs.hexBlur) || prefs.hexBlur < 0 || prefs.hexBlur > 24) prefs.hexBlur = defaults.hexBlur
      if (!['quality','balanced','efficiency','static'].includes(prefs.profile)) prefs.profile = 'quality'
      if (!['sync','smooth','original'].includes(prefs.pacing)) prefs.pacing = defaults.pacing
      if (!['auto','gpu','canvas'].includes(prefs.renderer)) prefs.renderer = defaults.renderer
      if (prefs.scene === 'off' || !Object.hasOwn(themes, prefs.background)) prefs.background = ''
      if (/^#[0-9a-f]{6}$/i.test(saved.accent)) prefs.accent = saved.accent
      if (reduced.matches) prefs.motion = false
      if (Object.hasOwn(worlds,prefs.scene) && !prefs.background && typeof saved.local?.id === 'string') restore=saved.local
      for (const id of Object.keys(worlds)) {
        if (saved.environments?.[id]) environments[id] = conditions(id,saved.environments[id])
      }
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
          <button data-expand hidden aria-expanded="false">Expand</button>
          <strong></strong><button data-motion aria-label="Play or pause animation"></button>
        </div>
        <div data-world-status role="status" hidden><span></span> <button data-retry>Retry</button></div>
        <div data-local-note role="status" hidden><span></span>
          <button data-reload-local>Retry</button><button data-base>Use base</button>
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
        <label>Engine <select name="renderer">
          <option value="auto">Automatic</option><option value="gpu">Prefer GPU</option>
          <option value="canvas">Compatibility</option>
        </select></label>
        <label>Background <select name="background"><option value="">Theme default</option><option value="off">None</option></select></label>
        <label>Accent colour <input type="color" aria-label="Accent colour"></label>
        <label>Backdrop <input type="range" name="strength" min="0" max="80"><output></output></label>
        <label>Motion speed <input type="range" name="speed" min="0.25" max="2" step="0.25"><output></output></label>
        <label>Glass blur <input type="range" name="blur" min="0" max="24"><output></output></label>
      </div>
      <div class="extra-library">
        <section id="extra-metrics" hidden aria-label="Rendering diagnostics">
          <h3>Background diagnostics</h3>
          <dl>
            <dt>Renderer</dt><dd data-backend></dd>
            <dt>Resolution</dt><dd data-size></dd>
            <dt>Frame rate</dt><dd data-rate></dd>
            <dt>Frame time</dt><dd data-interval></dd>
            <dt>Browser refresh</dt><dd data-refresh></dd>
            <dt>Graphics</dt><dd data-device></dd>
            <dt>State</dt><dd data-health></dd>
          </dl>
          <p>The preview pauses while you measure the full background. Rates count draw requests. Late frames exceed 1.5 target intervals.</p>
        </section>
        <div class="extra-search">
          <input type="search" placeholder="Find a theme" aria-label="Find a theme">
          <select aria-label="Collection">
            <option value="">All themes</option><option value="saved">★ Favourites</option>
            <option value="world">3D environments</option>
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
    <footer><button data-reset>Reset</button>
      <button data-diagnostics aria-expanded="false" aria-controls="extra-metrics">Diagnostics</button>
      <button data-local aria-expanded="false" aria-controls="extra-local">Local scenes</button>
      <span role="status"></span><button data-close>Done</button></footer>`
  document.body.append(stage, launch, panel)
  const find = selector => panel.querySelector(selector)
  const colour = find('[type=color]')
  const ranges = panel.querySelectorAll('[type=range]')
  const play = find('[data-motion]')
  const status = find('footer [role=status]')
  const metrics = find('#extra-metrics')
  const diagnostics = find('[data-diagnostics]')
  const expand = find('[data-expand]')
  const controls = environmentPanel(panel,(id,settings)=>{
    if (local.active) local.active.pack.environment = settings
    else environments[id] = settings
    apply()
  })
  const local = localLibrary(panel,{
    current(){
      const id=prefs.background||prefs.scene
      const available=Object.hasOwn(worlds,id)
      const world=available?id:'orbital-sunrise'
      const environment=local.active?.pack.environment ?? environments[world] ?? conditions(world)
      return {world,environment,accent:available?prefs.accent:undefined,available}
    },
    apply(value,restoring){
      if (value) {
        prefs.scene=value.pack.world
        prefs.background=''
      }
      if (!restoring) {
        if (value?.pack.accent) prefs.accent=value.pack.accent
        else delete prefs.accent
      }
      apply(!restoring)
    },
    update:()=>apply(),
    showGallery(){ controls.close(); if(!metrics.hidden)measure(false) }
  })
  find('[aria-controls=extra-environment]').addEventListener('click',local.close)
  function fullPreview(enabled) {
    panel.classList.toggle('extra-wide', enabled)
    expand.setAttribute('aria-expanded', enabled)
    expand.textContent = enabled ? 'Back to gallery' : 'Expand'
    if (panel.open) expand.focus({ preventScroll: true })
  }
  expand.onclick = () => fullPreview(!panel.classList.contains('extra-wide'))
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !panel.classList.contains('extra-wide')) return
    event.preventDefault()
    event.stopPropagation()
    fullPreview(false)
  })
  function measure(enabled) {
    if (enabled) local.close()
    metrics.hidden = !enabled
    diagnostics.setAttribute('aria-expanded', enabled)
    diagnostics.textContent = enabled ? 'Show themes' : 'Diagnostics'
    expand.hidden = enabled || themes[prefs.background || prefs.scene].category !== 'world'
    refresh()
    if (panel.open && enabled) metrics.scrollIntoView({ block: 'nearest' })
  }
  diagnostics.onclick = () => measure(metrics.hidden)
  const root = document.documentElement
  const gallery = find('.extra-scenes')
  const search = find('[type=search]')
  const category = find('[aria-label=Collection]')
  const save = find('[data-save]')
  const background = find('[name=background]')
  const profile = find('[name=profile]')
  const pacing = find('[name=pacing]')
  const renderer = find('[name=renderer]')
  renderer.onchange = () => { prefs.renderer = renderer.value; apply() }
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
      if (theme.category === 'world' || art) {
        button.toggleAttribute('data-3d-card',theme.category === 'world')
        const image = document.createElement('img')
        image.alt = ''
        image.dataset.src = theme.category === 'world' ? '/assets/extra-thumb-' + id + '.webp' :
          '/assets/extra-still-' + art + '.svg'
        thumbnails.observe(image)
        sample.append(image)
      } else if (theme.hex || (theme.category === 'original' && animated(id))) {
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
        local.detach()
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
  background.onchange = () => { local.detach(); local.close(); prefs.background = background.value; apply() }

  function refresh() {
    const scene = prefs.background || prefs.scene
    const palette = [themes[scene].name, ...themes[scene][mode()]]
    palette[1] = prefs.accent || palette[1]
    const active=local.active
    const environment = active ? active.pack.environment : Object.hasOwn(worlds,scene) ? environments[scene] ?? conditions(scene) : undefined
    controls.update(environment && scene,environment,prefs.profile==='static'||prefs.renderer==='canvas',!metrics.hidden)
    render({ scene, parts:active?.parts, environment:active?.parts?{...environment,object:active.pack.object}:environment,
      mode: mode(), palette, speed: prefs.speed, profile: prefs.profile, pacing: prefs.pacing, renderer: prefs.renderer,
      play: prefs.motion && prefs.profile !== 'static' && !reduced.matches, open: panel.open,
      metrics: panel.open && !metrics.hidden ? metrics : null })
  }
  let selected
  function apply(savePrefs = true) {
    const theme = themes[prefs.scene]
    const [accent, base, ink, muted] = theme[mode()]
    const off = prefs.scene === 'off'
    const scene = prefs.background || prefs.scene
    const moving = animated(scene), world = themes[scene].category === 'world'
    stage.hidden = !moving || prefs.strength === 0
    stage.toggleAttribute('data-3d', world)
    stage.toggleAttribute('data-hex', !!themes[scene].hex)
    root.toggleAttribute('data-extra-theme', !stage.hidden)
    root.toggleAttribute('data-extra-palette', theme.category !== 'original')
    for (const [name, value] of Object.entries({
      accent: prefs.accent || accent, base, ink, muted: muted || ink,
      blur: prefs[setting('blur')] + 'px', strength: prefs.strength / 100
    })) root.style.setProperty('--extra-' + name, value)
    colour.value = prefs.accent || accent
    colour.disabled = background.disabled = off
    background.value = prefs.background
    profile.value = prefs.profile
    pacing.value = prefs.pacing
    renderer.value = prefs.renderer
    const accelerated = moving && (themes[scene].category === 'original' || themes[scene].hex)
    renderer.parentElement.hidden = world ? prefs.profile === 'static' : prefs.profile !== 'quality' || !accelerated
    pacing.parentElement.hidden = prefs.profile !== 'quality' || !(accelerated || (world && prefs.renderer !== 'canvas'))
    expand.hidden = !world || !metrics.hidden
    if (selected !== prefs.scene) {
      cards.get(selected)?.setAttribute('aria-pressed', false)
      cards.get(prefs.scene)?.setAttribute('aria-pressed', true)
      selected = prefs.scene
    }
    find('strong').textContent = local.active?.pack.name ?? (world ? themes[scene].name : theme.name)
    save.hidden = Boolean(local.active)
    find('.extra-choice span').textContent = local.active ? 'Local scene' : theme.category === 'world' ? '3D environment' :
      theme.category === 'original' || theme.hex ? 'Desktop Extra' : 'Claude Desktop Extra'
    find('.extra-preview').classList.toggle('is-static', !moving)
    save.textContent = favourites.has(prefs.scene) ? '★ Saved' : '☆ Save'
    save.setAttribute('aria-pressed', favourites.has(prefs.scene))
    play.hidden = !moving || reduced.matches || prefs.profile === 'static' || (world && prefs.renderer === 'canvas')
    play.textContent = prefs.motion ? 'Ⅱ  Pause' : '▷  Play'
    for (const range of ranges) {
      range.disabled = off || (!moving && range.name !== 'blur') || (range.name === 'speed' && play.hidden)
      range.value = prefs[setting(range.name)]
      range.nextElementSibling.value = range.value + ({ strength: '%', speed: '×', blur: 'px' })[range.name]
    }
    if (savePrefs) {
      try {
        localStorage.setItem(key, JSON.stringify({ ...prefs, environments, local:local.saved }))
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
  panel.onclose = () => { fullPreview(false); controls.close(); local.close(); clearGallery(); measure(false) }
  for (const button of panel.querySelectorAll('[data-close]')) button.onclick = () => panel.close()
  panel.querySelector('[data-reset]').onclick = () => {
    local.detach()
    local.close()
    prefs = { ...defaults }
    environments = {}
    apply()
  }
  play.onclick = () => { prefs.motion = !prefs.motion; apply() }
  colour.oninput = () => { prefs.accent = colour.value; apply() }
  for (const range of ranges) {
    range.oninput = () => { prefs[setting(range.name)] = Number(range.value); apply() }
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
  if (restore) local.restore(restore)
}
