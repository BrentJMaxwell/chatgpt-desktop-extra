import { hexBloom, pulseAt } from './extra-hex.js'

// Keep geometry in the original design coordinates, independent of backing resolution.
const geometry = new WeakMap()
const sizes = new WeakMap()

export function draw(canvas, scene, [, accent, base, glow], time, profile = 'quality', size, shader, environment, pointer) {
  // ResizeObserver and the scale watcher invalidate these physical measurements.
  const box = sizes.get(canvas)
  if (shader && box && box.size === size && box.scale === devicePixelRatio && box.profile === profile)
    return shader(time, box.width, box.height, accent, base, glow, environment, pointer)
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
  if (shader) {
    if (size) sizes.set(canvas, {width, height, scale:devicePixelRatio, size, profile})
    return shader(time, width, height, accent, base, glow, environment, pointer)
  }
  const ctx = canvas.getContext('2d', {alpha: false})
  if (!ctx) return
  ctx.setTransform(physicalWidth / width, 0, 0, physicalHeight / height, 0, 0)
  if (scene === 'hex-bloom' || scene === 'hex-pulse') {
    return hexBloom(ctx, width, height, time, base, glow, accent, scene === 'hex-pulse' && pulseAt(time), pointer)
  }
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
