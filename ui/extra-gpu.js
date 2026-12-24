// A context belongs to one visible surface. Release it even on a link or setup failure.
export function context(canvas, fallback, initialise, depth = false) {
  const gl = canvas.getContext('webgl2', {
    alpha:false, antialias:depth, depth, stencil:false, failIfMajorPerformanceCaveat:true
  })
  if (!gl) throw Error('WebGL2 unavailable')
  let render
  function dispose() {
    canvas.removeEventListener('webglcontextlost', fallback)
    try { render?.dispose?.() } finally {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }
  try {
    render = initialise(gl)
    canvas.addEventListener('webglcontextlost', fallback)
  } catch (error) {
    dispose()
    throw error
  }
  let width, height
  const draw = (...args) => {
    if (width !== canvas.width || height !== canvas.height) {
      width = canvas.width
      height = canvas.height
      if (gl.drawingBufferWidth !== width || gl.drawingBufferHeight !== height)
        throw Error('WebGL size mismatch')
    }
    render(...args)
  }
  draw.dispose = dispose
  return draw
}

export function rgb(hex) {
  return [1,3,5].map(i => parseInt(hex.slice(i,i+2), 16) / 255)
}

export const screen = `
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(p, 0., 1.);
}`

export function program(gl, vertex, fragment) {
  const p = gl.createProgram()
  for (const [type, src] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, '#version 300 es\nprecision highp float;\n' + src)
    gl.compileShader(shader)
    gl.attachShader(p, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
  const uniforms = new Map()
  return { use: () => gl.useProgram(p), at(name) {
    if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(p, name))
    return uniforms.get(name)
  } }
}

// One batch of point sprites. Keep the original index for each star's phase.
const points = `
layout(location=0) in vec4 star;
uniform vec2 scale;
uniform float drift, phase, fall;
out vec2 radii;
out float opacity;
void main() {
  vec2 p = vec2(fract(star.x + drift), 1. - fract(star.y + fall * (28. + mod(star.w, 5.) * (1000./95.))));
  gl_Position = vec4(p * 2. - 1., 0., 1.);
  radii = star.z * scale;
  gl_PointSize = ceil(max(radii.x, radii.y) * 2. + 2.);
  opacity = .56 + .35 * sin(phase + star.w);
}`
const light = `
in vec2 radii;
in float opacity;
out vec4 pixel;
void main() {
  float size = ceil(max(radii.x, radii.y) * 2. + 2.);
  float d = length((gl_PointCoord - .5) * size / radii);
  pixel = vec4(1., 1., 1., opacity * clamp(.5 + (1. - d) * min(radii.x, radii.y), 0., 1.));
}`

export function particles(gl, scene) {
  const snow = scene === 'winter'
  const orbit = scene === 'orbit'
  const stars = program(gl, points, light)
  const data = []
  for (let i = 1; i < 145; i++) {
    const y = (i*i*.03713) % 1
    if (snow || orbit || y <= .58) data.push((i*.618034) % 1, y, (snow ? 1.15 : .5) + i%4*.31, i)
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0)
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
  return (t, sx, sy) => {
    stars.use()
    gl.uniform2f(stars.at('scale'), sx, sy)
    gl.uniform1f(stars.at('drift'), (t * (orbit ? .003 : .0006)) % 1)
    gl.uniform1f(stars.at('phase'), t % (2*Math.PI))
    // Each fall speed is an integer multiple of 1/4750.
    gl.uniform1f(stars.at('fall'), snow ? (t % 4750) / 1000 : 0)
    gl.enable(gl.BLEND)
    gl.drawArrays(gl.POINTS, 0, data.length/4)
  }
}
