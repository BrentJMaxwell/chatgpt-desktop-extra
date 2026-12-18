// One live 3D context follows the active surface. The other surface gets a still.
// An abandoned import must never take over a newer selection.
export function player(refresh) {
  const status = document.querySelector('#extra-panel [data-world-status]')
  const retry = status?.querySelector('[data-retry]')
  let current
  function release() {
    const old = current
    current = null
    old?.shader?.dispose()
    if (status) status.hidden = true
  }
  if (retry) retry.onclick = () => {
    release()
    refresh()
  }
  function message(item, warning, help, canRetry = false) {
    item.warning = warning
    if (!status) return
    status.hidden = !help
    status.querySelector('span').textContent = help
    retry.hidden = !canRetry
  }
  function start(item) {
    const canvas = document.createElement('canvas')
    canvas.dataset.renderer = 'world'
    canvas.dataset.world = item.id
    canvas.style.cssText = 'width:100%;height:100%;display:block'
    const fail = reason => {
      if (item !== current || item.failed) return
      item.failed = true
      item.shader?.dispose()
      item.shader = item.canvas = null
      message(item,'Still · Graphics unavailable',
        reason+' Showing a still. Retry now or choose Compatibility. If this keeps happening, check graphics acceleration and restart Extra.',true)
      queueMicrotask(() => refresh())
    }
    item.fail = () => fail(canvas.getContext('webgl2')?.isContextLost()
      ? 'The graphics context was lost.' : 'The 3D renderer stopped.')
    message(item,'Loading 3D','Preparing the 3D scene…')
    import('./extra-world.js').then(({world}) => {
      if (item !== current) return
      try {
        item.shader = world(canvas,() => fail('The graphics context was lost.'),item.id)
        item.canvas = canvas
        message(item,'','')
      } catch {
        fail('Couldn’t start WebGL2.')
        return
      }
      refresh()
    },() => fail('Couldn’t load the local 3D engine. Reinstall Extra if a retry fails.'))
  }
  return (id,state) => {
    const still = state.profile === 'static' || state.renderer === 'canvas'
    if (current && (current.id !== id || current.still !== still)) release()
    if (!id) return null
    if (!current) {
      current = {id,still}
      if (!still) start(current)
    }
    if (still) {
      const compatibility = state.profile !== 'static'
      message(current,compatibility ? 'Still · Compatibility' : 'Still · Static',
        compatibility ? 'Compatibility uses a still. Choose Automatic for live 3D.' : '')
    }
    return current
  }
}

export function showWorld(view,shadow,item,active) {
  if (!view.world) {
    view.shader?.dispose()
    view.animations = []
  }
  view.world = item
  view.warning = item.warning
  view.canvas = active ? item.canvas : null
  view.shader = active ? item.shader : null
  if (view.canvas) {
    if (view.canvas.parentNode !== shadow) shadow.replaceChildren(view.canvas)
    return
  }
  if (shadow.firstChild?.dataset.still === item.id) return
  const image = document.createElement('img')
  image.alt = ''
  image.dataset.still = item.id
  image.style.cssText = 'height:100%;width:100%;object-fit:cover;display:block'
  image.src = '/assets/extra-still-' + item.id + '.webp'
  shadow.replaceChildren(image)
}
