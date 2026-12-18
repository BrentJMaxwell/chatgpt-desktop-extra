// The same 100 ribbon segments and 60 ridge segments as the Canvas artwork.
// Interpolate between samples instead of smoothing away the original corners.
const screen = `
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(p, 0., 1.);
}`

const landscape = `
uniform vec2 resolution;
uniform highp sampler2D colours;
uniform vec3 ribbon[101], ridge[61];
out vec4 pixel;

vec3 coverage(vec3 a, vec3 b, float f, float y, float segments) {
  vec3 slope = abs(b - a) * segments * resolution.y / resolution.x;
  vec3 d = (mix(a, b, f) - y) * resolution.y;
  return clamp(.5 + d / max(vec3(1.), slope), 0., 1.);
}
void main() {
  vec2 p = gl_FragCoord.xy / resolution;
  float y = 1. - p.y;
  float u = p.x * 100.;
  int i = int(u);
  vec3 bands = coverage(ribbon[i], ribbon[i+1], fract(u), y, 100.);
  u = p.x * 60.;
  i = int(u);
  vec3 mountains = 1. - coverage(ridge[i], ridge[i+1], fract(u), y, 60.);
  vec2 layers = vec2(dot(bands, vec3(1.)), dot(mountains, vec3(1.)));
  ivec2 cell = ivec2(layers);
  vec2 edge = fract(layers);
  ivec2 pos = ivec2((int(gl_FragCoord.x) & 7) + cell.x * 8 + cell.y * 32, int(resolution.y - gl_FragCoord.y));
  pixel = texelFetch(colours, pos, 0);
  if (edge.x > 0.) pixel = mix(pixel, texelFetch(colours, pos + ivec2(8,0), 0), edge.x);
  if (edge.y > 0.) {
    pos.x += 32;
    vec4 next = texelFetch(colours, pos, 0);
    if (edge.x > 0.) next = mix(next, texelFetch(colours, pos + ivec2(8,0), 0), edge.x);
    pixel = mix(pixel, next, edge.y);
  }
}`

// One batch of point sprites. Keep the original index for each star's phase.
const points = `
layout(location=0) in vec4 star;
uniform vec2 scale;
uniform float drift, phase;
out vec2 radii;
out float opacity;
void main() {
  vec2 p = vec2(fract(star.x + drift), 1. - star.y);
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

function program(gl, vertex, fragment) {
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

// Store the original gradient dithering for each combination of zero to
// three ribbons and foreground ridges. Rebuild only on resize or recolour.
function colours(gl, height, accent, base, glow) {
  const strip = new OffscreenCanvas(128, height)
  const ctx = strip.getContext('2d', {alpha:false})
  const sky = ctx.createLinearGradient(0,0,0,height)
  sky.addColorStop(0,base)
  sky.addColorStop(.8,glow)
  sky.addColorStop(1,base)
  const wave = ctx.createLinearGradient(0,0,0,height*.78)
  wave.addColorStop(0,accent+'00')
  wave.addColorStop(.48,accent+'b0')
  wave.addColorStop(1,glow+'00')
  ctx.fillStyle = sky
  ctx.fillRect(0,0,128,height)
  ctx.fillStyle = wave
  for (let i = 0; i < 4; i++) {
    for (let j = 1; j <= 3; j++) ctx.fillRect(i*32+j*8,0,32-j*8,height)
  }
  for (let i = 1; i <= 3; i++) {
    ctx.fillStyle = base + ['70','af','ff'][i-1]
    ctx.fillRect(i*32,0,128-i*32,height)
  }
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, strip)
}

export function aurora(canvas, fallback) {
  const gl = canvas.getContext('webgl2', {alpha:false, antialias:false, depth:false, failIfMajorPerformanceCaveat:true})
  if (!gl) throw Error('WebGL2 unavailable')
  const sky = program(gl, screen, landscape)
  const stars = program(gl, points, light)
  const data = []
  for (let i = 1; i < 145; i++) {
    const y = (i*i*.03713) % 1
    if (y <= .58) data.push((i*.618034) % 1, y, .5 + i%4*.31, i)
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0)
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
  const ridges = new Float32Array(61*3)
  for (let i = 0; i <= 60; i++) {
    for (let j = 0; j < 3; j++) {
      ridges[i*3+j] = .68 + j*.105 + Math.sin(i/4+j)*.06 + Math.cos(i*31.7)*.035
    }
  }
  sky.use()
  gl.uniform3fv(sky.at('ridge[0]'), ridges)
  const waves = new Float32Array(101*3)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  let palette
  function render(t, w, h, accent, base, glow) {
    const {width, height} = canvas
    if (gl.drawingBufferWidth !== width || gl.drawingBufferHeight !== height) throw Error('WebGL size mismatch')
    gl.viewport(0, 0, width, height)
    sky.use()
    const key = height + accent + base + glow
    if (palette !== key) {
      colours(gl, height, accent, base, glow)
      if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL texture unavailable')
      palette = key
    }
    for (let i = 0; i <= 100; i++) {
      const ripple = .06 * Math.cos(i/8 - t/3)
      for (let j = 0; j < 3; j++) {
        waves[i*3+j] = .39 + .09*j + .14*Math.sin(i/17 + t/4 + j) + ripple
      }
    }
    gl.uniform3fv(sky.at('ribbon[0]'), waves)
    gl.uniform2f(sky.at('resolution'), width, height)
    gl.disable(gl.BLEND)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    stars.use()
    gl.uniform2f(stars.at('scale'), width/w, height/h)
    gl.uniform1f(stars.at('drift'), (t*.0006)%1)
    gl.uniform1f(stars.at('phase'), t%(2*Math.PI))
    gl.enable(gl.BLEND)
    gl.drawArrays(gl.POINTS, 0, data.length/4)
  }
  canvas.addEventListener('webglcontextlost', fallback)
  render.dispose = () => {
    canvas.removeEventListener('webglcontextlost', fallback)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
  return render
}
