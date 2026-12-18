import * as T from './extra-three.js'

// Tileable noise shared by cloud banks, rock, water, wood and nebulae.
// Build once on the first 3D selection. All scene randomness uses a local seed.
export function random(seed) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

let cache
function bytes() {
  const rand = random(146)
  const data = new Uint8Array(256 * 256 * 4)
  const grid = Float32Array.from({ length:256*256 }, rand)
  function octave(x,y,step) {
    const x0 = x & -step, y0 = y & -step
    const x1 = (x0+step)&255, y1 = (y0+step)&255
    const u = (x-x0)/step, v = (y-y0)/step
    const a = u*u*(3-2*u), b = v*v*(3-2*v)
    return ((1-a)*grid[y0*256+x0]+a*grid[y0*256+x1])*(1-b)
         + ((1-a)*grid[y1*256+x0]+a*grid[y1*256+x1])*b
  }
  for (let y=0, i=0; y<256; y++) for (let x=0; x<256; x++) {
    let f=0, ridge=0, sum=0, weight=1
    for (let step=64; step>=1; step>>=1) {
      const n = octave(x,y,step)
      f += weight*n
      ridge += weight*(1-Math.abs(2*n-1))
      sum += weight
      weight *= .61
    }
    data[i++] = rand()*255
    data[i++] = f*255/sum
    data[i++] = ridge*255/sum
    data[i++] = octave(x,y,8)*255
  }
  return data
}
export function field() {
  const map = new T.DataTexture(cache ??= bytes(),256,256)
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipMapLinearFilter
  map.generateMipmaps = true
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.needsUpdate = true
  return map
}
export const noise = `
uniform sampler2D field;
float hash(vec2 p) {
  vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float fb(vec2 uv) {return texture(field,uv).g;}
float ridges(vec2 uv) {return texture(field,uv).b;}
float grain(vec2 uv) {return texture(field,uv/256.).r;}
float detail(vec2 uv){
  return fb(uv)*.65 + fb(uv*4.31+.32)*.27 + fb(uv*19.2)*.08;
}
float sq(float v){return v*v;}
float falloff(float x){return 1./(1.+x*x);}
vec2 sphereUV(vec3 v) {
  return vec2(.5 + atan(v.x,-v.z)*.15915494, .5 + asin(clamp(v.y,-1.,1.))*.31830989);
}
float dither() {return (fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5)/255.;}
`
