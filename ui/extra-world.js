import * as T from './extra-three.js'
import { context } from './extra-gpu.js'
import { field } from './extra-field.js'
import { orbital } from './extra-orbital.js'
import { singularity } from './extra-singularity.js'
import { ocean } from './extra-ocean.js'
import { north } from './extra-pines.js'
import { winter } from './extra-winter.js'
import { city } from './extra-city.js'
import { lagoon } from './extra-lagoon.js'
import { study } from './extra-study.js'

const scenes = {
  'cosy-study':study,
  'tropical-lagoon':lagoon,
  'rainy-city':city,
  'snow-pines-3d':winter,
  'northern-lights-3d':north,
  'ocean-dusk':ocean,
  'black-hole':singularity,
  'orbital-sunrise':orbital
}

export function world(canvas, fallback, id) {
  return context(canvas,fallback,gl => build(gl,scenes[id]),true)
}

function build(gl, setup) {
  const renderer = new T.WebGLRenderer({context:gl,canvas:gl.canvas,alpha:false,antialias:true})
  let error
  renderer.debug.onShaderError = (gl,p,v,f) => {
    error = Error([gl.getProgramInfoLog(p),gl.getShaderInfoLog(v),gl.getShaderInfoLog(f)].join(' '))
  }
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(48,1,.08,300)
  const u = {
    t:{value:0}, field:{value:field()}, resolution:{value:new T.Vector2()},
    sun:{value:new T.Vector3(-.6,.7,.5).normalize()}, accent:{value:new T.Vector3(1,1,1)},
    mist:{value:0}, fog:{value:new T.Vector3()}
  }
  const target = new T.Vector3()
  const w = {scene,camera,u,target}
  function dispose(){
    scene.traverse(obj=>{
      obj.geometry?.dispose()
      obj.material?.dispose()
      if(obj.isInstancedMesh)obj.dispose()
    })
    for(const {value} of Object.values(u)) if(value?.isTexture)value.dispose()
    renderer.dispose()
  }
  try{
    const move = setup(w)
    camera.lookAt(target)
    let colour
    const draw = (time,_,__,accent)=>{
      const {width,height} = gl.canvas
      if(u.resolution.value.x!==width || u.resolution.value.y!==height){
        u.resolution.value.set(width,height)
        renderer.setViewport(0,0,width,height)
        camera.aspect=width/height
        camera.updateProjectionMatrix()
      }
      if(colour!==accent){
        colour=accent
        u.accent.value.fromArray(new T.Color(accent).convertLinearToSRGB().toArray())
      }
      u.t.value=time
      move?.(time)
      renderer.render(scene,camera)
      if(error) throw error
    }
    draw.dispose=dispose
    return draw
  }catch(e){ dispose(); throw e }
}
