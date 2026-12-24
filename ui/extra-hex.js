// Each upper vertex owns three edges. Neighbours sample the same displacement
// at their shared endpoints, so the mesh stays connected as it moves.
export function hexBloom(ctx, width, height, time, base, ink, accent) {
  const radius = Math.max(10, Math.min(46, width / 23))
  const pitch = Math.sqrt(3) * radius
  const small = width < 500
  const symbols = '01+/#<>*=-'
  const count = Math.max(2, Math.round(radius / 7.5))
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
    const light = (.12 + .88 * margin ** 2) * (.5 + .32 * wave + .18 * ripple) ** 2
    ctx.globalAlpha = .015 + margin * (small ? .22 : .085) + light * (small ? .65 : .38)
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.lineTo(endX,endY)
    ctx.stroke()
    if (light < .09) return
    ctx.globalAlpha = Math.min(1, (light - .09) * 1.65)
    for (let i = 0; i < count; i++) {
      const t = (i + .5) / count
      ctx.fillText(symbols[(seed + i * 7) % symbols.length], x + dx * t, y + dy * t)
    }
    ctx.fillStyle = accent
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
