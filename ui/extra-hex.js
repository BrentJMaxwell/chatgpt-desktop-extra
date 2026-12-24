export const symbols = '01+/#<>*=-'

// Sample the latest mouse position on the existing scene clock. Pointer
// events never draw frames or change the scene's animation speed.
export function hexPointer() {
  let x, y, moved = -Infinity, began
  function move(event) {
    if (event.pointerType !== 'mouse') return
    const now = performance.now()
    if (now - moved > 850) began = now
    x = event.clientX / innerWidth
    y = event.clientY / innerHeight
    moved = now
  }
  function clear() { moved = -Infinity }
  window.addEventListener('pointermove', move, { passive:true, capture:true })
  document.addEventListener('pointerleave', clear)
  return {
    sample() {
      const now = performance.now()
      const age = now - moved
      if (age >= 850) return
      const fade = Math.min(1, (now-began)/90, (850-age)/700)
      return [x, y, .38 * fade * fade * (3 - 2 * fade)]
    },
    dispose() {
      window.removeEventListener('pointermove', move, true)
      document.removeEventListener('pointerleave', clear)
    }
  }
}

// One random sequence per window. Looking up events by scene time keeps the
// preview, background and fallback in step, even across pauses or skipped frames.
const sequence = Math.random() * 10000
const pulseColours = ['#ff2178', '#40adff', '#ffed76']
export const pulseHalfWidth = .12
export function pulseAt(time, seed = sequence) {
  // Moving each start up to five seconds either way gives 20–40 seconds
  // between waves without accumulating drift from the 30-second average.
  const slot = Math.floor((time + 5) / 30)
  const random = n => {
    const value = Math.sin(seed + slot * 37 + n * 17) * 43758.5453
    return value - Math.floor(value)
  }
  const start = slot * 30 + (slot ? random(1) * 10 - 5 : 0)
  const progress = (time - start) / 9
  if (progress < 0 || progress >= 1) return null
  return {
    wave: [progress, random(2) < .5 ? -1 : 1, .2 + .6 * random(3), random(4) * Math.PI * 2],
    tint: pulseColours[Math.floor(random(5) * pulseColours.length)]
  }
}

// Match the WebGL wave on the compatibility path. Bend the front at two
// scales and taper both ends so only a patch of the mesh catches the light.
function waveAt(u, v, margin, [t, direction, centre, phase]) {
  const x = direction > 0 ? u : 1 - u
  const y = v - centre - .13 * Math.sin(5*x + phase)
  const bend = .08 * Math.sin(8*v + phase + t*4) + .035 * Math.sin(19*v - t*6)
  const d = x - (1.5*t - .25 + bend)
  const power = Math.max(0, 1 - (y/.38)**2 - (d/pulseHalfWidth)**2)
  const strength = power**2 * Math.min(1, t*8, (1-t)*8) * (.28 + .72*margin)
  return strength < .005 ? 0 : strength
}

export function hexLayout(width) {
  const radius = Math.max(10, Math.min(46, width / 23))
  return { radius, pitch: Math.sqrt(3) * radius, small: width < 500,
    count: Math.max(2, Math.round(radius / 7.5)) }
}

// Each upper vertex owns three edges. Neighbours sample the same displacement
// at their shared endpoints, so the mesh stays connected as it moves.
export function hexBloom(ctx, width, height, time, base, ink, accent, pulse, pointer) {
  const { radius, pitch, small, count } = hexLayout(width)
  const { sin, cos } = Math
  function vertex(x, y) {
    const u = x / radius, v = y / radius
    return [
      x + radius * (.23 * sin(v * .43 + time * .48) + .12 * cos(u * .61 - time * .35)),
      y + radius * (.28 * cos(u * .38 + time * .4) + .13 * sin(v * .69 - time * .32))
    ]
  }
  function edge([x,y], [endX,endY], seed) {
    const dx = endX - x, dy = endY - y
    const u = (x + dx / 2) / width, v = (y + dy / 2) / height
    if (u < -radius / width || u > 1 + radius / width || v < -radius / height || v > 1 + radius / height) return
    const margin = Math.min(1, Math.abs(2 * u - 1) * 1.55)
    const wave = cos(11 * u + 5 * v - time * .83 + sin(7 * v + time * .37))
    const ripple = sin(13 * v - 5 * u + time * .57)
    let light = (.12 + .88 * margin ** 2) * (.5 + .32 * wave + .18 * ripple) ** 2
    if (pointer) {
      const x = (u - pointer[0]) * width, y = (v - pointer[1]) * height
      const falloff = Math.max(0, 1 - (x*x + y*y) / (3.4*radius)**2)
      light += (1-light) * pointer[2] * falloff**2
    }
    ctx.globalAlpha = .015 + margin * (small ? .22 : .085) + light * (small ? .65 : .38)
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.lineTo(endX,endY)
    ctx.stroke()
    const flash = pulse ? waveAt(u,v,margin,pulse.wave) : 0
    if (flash) {
      ctx.save()
      ctx.strokeStyle = pulse.tint
      ctx.lineWidth = 5
      ctx.globalAlpha = flash * .1
      ctx.stroke()
      ctx.lineWidth = 1.4
      ctx.globalAlpha = flash
      ctx.stroke()
      ctx.restore()
    }
    if (light < .09 && !flash) return
    ctx.globalAlpha = Math.max(flash, Math.min(1, (light - .09) * 1.65))
    if (flash > .12) ctx.fillStyle = pulse.tint
    for (let i = 0; i < count; i++) {
      const t = (i + .5) / count
      ctx.fillText(symbols[(seed + i * 7) % symbols.length], x + dx * t, y + dy * t)
    }
    ctx.fillStyle = flash > .12 ? pulse.tint : accent
    ctx.beginPath()
    ctx.arc(x,y,small ? 1 : 1.4,0,2 * Math.PI)
    ctx.fill()
    ctx.fillStyle = ink
  }
  ctx.save()
  ctx.fillStyle = base
  ctx.fillRect(0,0,width,height)
  ctx.fillStyle = ctx.strokeStyle = ink
  ctx.font = (small ? 6 : 9) + 'px monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = small ? 1 : .85
  for (let row = 0; row * 1.5 * radius < height + 3 * radius; row++) {
    const y = (row * 1.5 - 1) * radius
    for (let col = 0; col * pitch < width + 2 * pitch; col++) {
      const x = (col - 1 + (row % 2) / 2) * pitch
      const point = vertex(x,y)
      const seed = row * 13 + col * 17
      edge(point, vertex(x, y - radius), seed)
      edge(point, vertex(x - pitch / 2, y + radius / 2), seed + 3)
      edge(point, vertex(x + pitch / 2, y + radius / 2), seed + 8)
    }
  }
  ctx.restore()
}
