import { context, program, rgb } from './extra-gpu.js'
import { hexLayout, pulseAt, pulseHalfWidth, symbols } from './extra-hex.js'

// Six vertices per quad. Each edge draws its line, upright characters and
// junction in Canvas order. Only the clock changes between steady-state frames.
const vertex = `
uniform vec2 design, scale;
uniform float time, radius, pitch, tile;
uniform int columns, count;
uniform vec3 ink, accent, tint;
uniform vec4 pulse;
uniform vec3 pointer;
out vec2 uv;
flat out vec4 colour;
flat out float shape;
vec2 bend(vec2 p) {
  vec2 q = p / radius;
  return p + radius * vec2(.23*sin(q.y*.43 + time*.48) + .12*cos(q.x*.61 - time*.35),
                          .28*cos(q.x*.38 + time*.4) + .13*sin(q.y*.69 - time*.32));
}
void main() {
  int quad = gl_VertexID / 6;
  int parts = count + (pulse.x > 0. ? 3 : 2);
  int part = quad % parts;
  int edge = quad / parts;
  int side = edge % 3;
  int row = edge / 3 / columns;
  int col = edge / 3 % columns;
  vec2 origin = vec2((float(col-1) + float(row%2)*.5)*pitch, (float(row)*1.5-1.)*radius);
  vec2 delta = side==0 ? vec2(0.,-radius) : vec2(side==1 ? -pitch*.5 : pitch*.5, radius*.5);
  vec2 a = bend(origin), b = bend(origin+delta);
  vec2 p = (a+b)*.5 / design;
  float margin = min(1.,abs(2.*p.x-1.)*1.55);
  float wave = cos(11.*p.x+5.*p.y-time*.83+sin(7.*p.y+time*.37));
  float ripple = sin(13.*p.y-5.*p.x+time*.57);
  float f = .5+.32*wave+.18*ripple;
  float light = (.12+.88*margin*margin)*f*f;
  vec2 dist = (p-pointer.xy)*design/(3.4*radius);
  float falloff = max(0.,1.-dot(dist,dist));
  light += (1.-light)*pointer.z*falloff*falloff;
  float strength = 0.;
  if (pulse.x > 0.) {
    float t = pulse.x, phase = pulse.w;
    float x = pulse.y > 0. ? p.x : 1.-p.x;
    float y = p.y-pulse.z-.13*sin(5.*x+phase);
    float bend = .08*sin(8.*p.y+phase+t*4.)+.035*sin(19.*p.y-t*6.);
    float d = x-(1.5*t-.25+bend);
    vec2 offset = vec2(y/.38,d/${pulseHalfWidth});
    float power = max(0.,1.-dot(offset,offset));
    strength = power*power*min(1.,8.*min(t,1.-t))*(.28+.72*margin);
  }
  bool halo = part==count+2;
  if ((halo || (part>0 && light<.09)) && strength<.005) {
    gl_Position = vec4(2.,2.,0.,1.);
    return;
  }
  vec2 corner = vec2[6](vec2(0,0),vec2(1,0),vec2(0,1),vec2(0,1),vec2(1,0),vec2(1,1))[gl_VertexID%6];
  bool small = design.x < 500.;
  vec2 pos;
  a *= scale;
  b *= scale;
  colour = vec4(mix(ink,tint,smoothstep(.0,.25,strength)), max(strength,min(1.,(light-.09)*1.65)));
  if (part==0 || halo) {
    vec2 normal = normalize(vec2(a.y-b.y,b.x-a.x));
    float radiusPx = (small ? .5 : .425)*scale.x;
    if (halo) {
      colour = vec4(tint,strength);
      shape = -scale.x*.7;
      radiusPx = -shape*6.;
    } else {
      colour.a = .015+margin*(small ? .22 : .085)+light*(small ? .65 : .38);
      shape = radiusPx;
    }
    uv = vec2(0.,(corner.y*2.-1.)*(radiusPx+1.));
    pos = mix(a,b,corner.x) + normal*uv.y;
  } else if (part==count+1) {
    colour.rgb = mix(accent,tint,smoothstep(.0,.25,strength));
    shape = (small ? 1. : 1.4)*scale.x;
    uv = (corner*2.-1.)*(shape+1.);
    pos = a+uv;
  } else {
    int seed = row*13+col*17+(side==0 ? 0 : side==1 ? 3 : 8);
    int glyph = (seed+(part-1)*7) % ${symbols.length};
    vec2 centre = mix(a,b,(float(part)-.5)/float(count));
    // Preserve subpixel placement as the edges shift beneath the glyphs.
    vec2 phase = floor(fract(centre)*4.);
    pos = floor(centre) + (corner-.5)*tile;
    uv = (vec2(float(glyph)*4.,0.)+phase+corner)/vec2(${symbols.length*4}.,4.);
    shape = 0.;
  }
  gl_Position = vec4(pos/(design*scale)*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
}`

const fragment = `
uniform sampler2D glyphs;
in vec2 uv;
flat in vec4 colour;
flat in float shape;
out vec4 pixel;
void main() {
  float coverage = shape==0. ? texture(glyphs,uv).a : clamp(shape+.5-length(uv),0.,1.);
  if (shape<0.) {
    float d = abs(uv.y/shape);
    coverage = .84*(1.-smoothstep(.35,1.35,d))+.16*exp(-d*d*.12);
  }
  pixel = vec4(colour.rgb,colour.a*coverage);
}`

// Rasterise the same system font once per size, at the actual display scale.
function glyphTexture(gl, size, sx, sy) {
  const tile = Math.ceil(size * Math.max(sx,sy) * .8 + 2) * 2
  const strip = new OffscreenCanvas(symbols.length * tile * 4, tile * 4)
  const ctx = strip.getContext('2d')
  ctx.scale(sx,sy)
  ctx.font = size + 'px monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let i = 0; i < symbols.length; i++) {
    for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) {
      ctx.fillText(symbols[i], ((i*4+x+.5)*tile+(x+.5)/4)/sx, ((y+.5)*tile+(y+.5)/4)/sy)
    }
  }
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, strip)
  if (gl.getError() !== gl.NO_ERROR) throw Error('Hex glyphs unavailable')
  return tile
}

export function hexRenderer(canvas, fallback, scene) {
  return context(canvas, fallback, gl => {
    const mesh = program(gl, vertex, fragment)
    mesh.use()
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    let key, vertices, edgeVertices
    return (time, width, height, accent, base, ink, environment, pointer) => {
      const next = [canvas.width,canvas.height,width,height,accent,base,ink].join()
      if (key !== next) {
        const {radius,pitch,small,count} = hexLayout(width)
        const columns = Math.ceil(width / pitch + 2)
        const rows = Math.ceil(height / (1.5*radius) + 2)
        const sx = canvas.width / width, sy = canvas.height / height
        gl.viewport(0,0,canvas.width,canvas.height)
        gl.clearColor(...rgb(base),1)
        gl.uniform3fv(mesh.at('accent'),rgb(accent))
        gl.uniform3fv(mesh.at('ink'),rgb(ink))
        gl.uniform2f(mesh.at('design'),width,height)
        gl.uniform2f(mesh.at('scale'),sx,sy)
        gl.uniform1f(mesh.at('tile'),glyphTexture(gl,small ? 6 : 9,sx,sy))
        gl.uniform1f(mesh.at('radius'),radius)
        gl.uniform1f(mesh.at('pitch'),pitch)
        gl.uniform1i(mesh.at('columns'),columns)
        gl.uniform1i(mesh.at('count'),count)
        edgeVertices = rows * columns * 3 * 6
        vertices = edgeVertices * (count+2)
        key = next
      }
      gl.uniform1f(mesh.at('time'),time)
      gl.uniform3fv(mesh.at('pointer'),pointer || [0,0,0])
      const pulse = scene === 'hex-pulse' ? pulseAt(time) : null
      if (scene === 'hex-pulse') gl.uniform4fv(mesh.at('pulse'),pulse?.wave || [0,0,0,0])
      if (pulse) gl.uniform3fv(mesh.at('tint'),rgb(pulse.tint))
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES,0,vertices + (pulse?.wave[0] ? edgeVertices : 0))
    }
  })
}
