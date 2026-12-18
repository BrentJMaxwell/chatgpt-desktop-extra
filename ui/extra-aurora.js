import { context, particles, program, screen } from './extra-gpu.js'

// The same 100 ribbon segments and 60 ridge segments as the Canvas artwork.
// Interpolate between samples instead of smoothing away the original corners.
const landscape = `
uniform vec2 resolution;
uniform highp sampler2D colours;
uniform vec3 ribbon[101], ridge[61];
out vec4 pixel;
#ifndef AURORA
uniform vec2 design, centre;
uniform vec3 accent, limb;
uniform float radius;

vec3 planet(vec2 p, vec3 colour) {
  vec2 d = p * design - centre;
  float aa = resolution.x / design.x;
  float coverage = clamp(.5 + (radius - length(d)) * aa, 0., 1.);
  vec3 result = mix(colour, mix(accent, limb, .5 + .5*d.y/radius), coverage);
#ifdef ORBIT
  // Inverse rotation and the distance to the visible part of the elliptical orbit.
  vec2 delta = mat2(cos(.35),sin(.35),-sin(.35),cos(.35)) * d;
  vec2 axis = radius * vec2(1.8,.31);
  vec2 q = delta / axis;
  float dist = abs(dot(q,q)-1.) / max(.0001, 2.*length(q/axis));
  if (dist < 2. && q.y > (q.x < 0. ? sin(-.2) : sin(-.3)))
    result = mix(result,accent,clamp(.5 + (1. - dist) * aa, 0., 1.));
#endif
  return result;
}
#endif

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
#ifdef AURORA
  vec3 bands = coverage(ribbon[i], ribbon[i+1], fract(u), y, 100.);
#else
  vec3 bands = vec3(0.);
#endif
  u = p.x * 60.;
  i = int(u);
  #ifdef ORBIT
  vec3 mountains = vec3(0.);
  #else
  vec3 mountains = 1. - coverage(ridge[i], ridge[i+1], fract(u), y, 60.);
  #endif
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
#ifndef AURORA
  vec3 sky = texelFetch(colours, ivec2(pos.x & 7, pos.y), 0).rgb;
  vec3 transmission = 1. - mountains * vec3(112./255.,175./255.,1.);
  pixel.rgb += (planet(vec2(p.x,y),sky) - sky) * transmission.x * transmission.y * transmission.z;
#endif
}`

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

function rgb(hex) {
  return [1,3,5].map(i => parseInt(hex.slice(i,i+2), 16) / 255)
}

export function original(canvas, fallback, scene) {
  return context(canvas, fallback, gl => prepare(gl, scene))
}

function prepare(gl, scene) {
  const sky = program(gl, screen, '#define ' + scene.toUpperCase() + '\n' + landscape)
  const drawParticles = particles(gl, scene)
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
    const {width, height} = gl.canvas
    gl.viewport(0, 0, width, height)
    sky.use()
    const key = height + accent + base + glow
    if (palette !== key) {
      colours(gl, height, accent, base, glow)
      if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL texture unavailable')
      if (scene !== 'aurora') {
        gl.uniform3fv(sky.at('accent'), rgb(accent))
        gl.uniform3fv(sky.at('limb'), rgb(scene === 'orbit' ? base : glow))
      }
      palette = key
    }
    if (scene === 'aurora') {
      for (let i = 0; i <= 100; i++) {
        const ripple = .06 * Math.cos(i/8 - t/3)
        for (let j = 0; j < 3; j++)
          waves[i*3+j] = .39 + .09*j + .14*Math.sin(i/17 + t/4 + j) + ripple
      }
      gl.uniform3fv(sky.at('ribbon[0]'), waves)
    } else {
      gl.uniform2f(sky.at('design'), w, h)
      gl.uniform2f(sky.at('centre'), w*.73, h*(scene === 'sunset' ? .59 : .36) + 3*Math.sin(t/4))
      gl.uniform1f(sky.at('radius'), Math.min(w*.16,h*.24))
    }
    gl.uniform2f(sky.at('resolution'), width, height)
    gl.disable(gl.BLEND)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    drawParticles(t, width/w, height/h)
  }
  return render
}
