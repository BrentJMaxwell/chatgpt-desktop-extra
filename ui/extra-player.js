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
    if (item.parts) canvas.dataset.model = 'local'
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
    import('./extra-world.js').then(({loadWorld}) => loadWorld(item.id)).then(world => {
      if (item !== current) return
      try {
        item.shader = world(canvas,() => fail('The graphics context was lost.'),item.parts)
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
    if (current && (current.id !== id || current.still !== still || current.parts !== state.parts)) release()
    if (!id) return null
    if (!current) {
      current = {id,still,parts:state.parts}
      if (!still) start(current)
    }
    if (still) {
      const compatibility = state.profile !== 'static'
      message(current,compatibility ? 'Still · Compatibility' : 'Still · Static',
        current.parts ? 'The still shows the base scene. Choose Quality and Automatic to see your model.' :
          compatibility ? 'Compatibility uses a still. Choose Automatic for live 3D.' : '')
    }
    return current
  }
}

function still(shadow,id) {
  if (shadow.firstChild?.dataset.still === id) return
  const image = document.createElement('img')
  image.alt = ''
  image.dataset.still = id
  image.style.cssText = 'height:100%;width:100%;object-fit:cover;display:block'
  image.src = '/assets/extra-still-' + id + '.webp'
  shadow.replaceChildren(image)
}

// Capture before moving the live canvas into the preview. Keep one snapshot,
// never capture on an animation tick and ignore an abandoned transfer.
async function freeze(view,shadow,item,paint) {
  const frame = document.createElement('canvas')
  const ctx = frame.getContext('bitmaprenderer')
  if (!ctx || !window.createImageBitmap) return still(shadow,item.id)
  const canvas = item.canvas
  if (canvas.parentNode !== shadow) shadow.replaceChildren(canvas)
  view.shader = item.shader
  view.canvas = canvas
  paint()
  view.canvas = view.shader = null
  if (item.failed) return still(shadow,item.id)
  frame.dataset.snapshot = item.id
  frame.width = canvas.width
  frame.height = canvas.height
  frame.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block'
  shadow.replaceChildren(frame)
  try {
    const bitmap = await createImageBitmap(canvas)
    if (frame.parentNode === shadow) ctx.transferFromImageBitmap(bitmap)
    else bitmap.close()
  } catch {
    if (frame.parentNode === shadow) still(shadow,item.id)
  }
}

export function showWorld(view,shadow,item,active,paint) {
  const same = view.world === item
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
  if (item.failed || item.still) return still(shadow,item.id)
  if (!item.shader) return
  if (shadow.host.id !== 'extra-stage') return still(shadow,item.id)
  if (same && shadow.firstChild?.dataset.snapshot === item.id) return
  freeze(view,shadow,item,paint)
}
