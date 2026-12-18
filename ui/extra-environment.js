import { Vector3 } from './extra-three.js'
import { sunlight, conditions } from './extra-conditions.js'
import { precipitation } from './extra-weather.js'
import { cameraMotion } from './extra-camera.js'

// Keep the stock shaders intact until the first customised lighting change.
// The grade runs inside the existing draw, without a full-size post-process buffer.
function grade({scene,u}) {
  u.extraLight={value:new Vector3(1,1,1)}
  u.extraAir={value:new Vector3()}
  const seen=new Set()
  scene.traverse(({material:m})=>{
    if(!m||seen.has(m))return
    seen.add(m)
    m.fragmentShader='#define main sceneColour\n'+m.fragmentShader+`
      #undef main
      uniform vec3 extraLight,extraAir;
      void main(){
        sceneColour();
        float distanceFactor=clamp(1./(gl_FragCoord.w*31.),.07,1.);
        gl_FragColor.rgb=gl_FragColor.rgb*extraLight+extraAir*distanceFactor;
      }`
    m.needsUpdate=true
  })
}

function lighting(w,id){
  const {u}=w
  const original={}
  for(const name of ['sun','zenith','horizon','fog']){
    if(u[name])original[name]=u[name].value.clone()
  }
  const mist=u.mist.value
  const colour=new Vector3(), neutral=new Vector3(1,1,1)
  const dawn=new Vector3(1.17,.88,.83), dusk=new Vector3(1.2,.74,.6)
  const night=new Vector3(.49,.58,.84), noon=new Vector3(1.18,1.18,1.16)
  const haze=new Vector3(.58,.65,.77)
  function set(options,date){
    const {weather,tint}=options
    const cycle=sunlight(options,date)
    const sun=cycle?.light??null
    if(u.cloudCover){
      u.cloudCover.value=weather==='clear' ? 0 : weather==='storm' ? 1.3 : 1
      u.dayAmount.value=sun??0
      u.nightAmount.value=sun===null ? 0 : 1-sun
    }
    const fog=weather==='mist'?.41:weather==='storm'?.16:weather==='heavy'?.17:0
    if(!u.extraLight && (sun!==null||tint||fog))grade(w)
    if(!u.extraLight)return
    const shift=u.extraLight.value, air=u.extraAir.value
    shift.copy(neutral)
    air.setScalar(0)
    for(const [key,value] of Object.entries(original))if(key!=='sun'||id!=='orbital-sunrise')u[key].value.copy(value)
    if(sun!==null){
      const amber=colour.copy(dusk).lerp(dawn,cycle.east)
      if(sun<.5)shift.copy(night).lerp(amber,2*sun)
      else shift.copy(amber).lerp(noon,2*sun-1)
      air.set(.04,.066,.096).multiplyScalar(sun)
      if(u.horizon){
        u.horizon.value.set(.09,.16,.31).lerp(colour.set(.65,.82,1.),sun)
        u.horizon.value.lerp(colour.set(1.,.54,.32),1-Math.abs(2*sun-1))
        u.zenith.value.set(.01,.02,.08).lerp(colour.set(.14,.38,.71),sun)
        u.sun.value.set(.68*cycle.east-.34,.085+Math.abs(sun-.5)*.38,-1).normalize()
      }
    }
    if(tint)shift.multiply(colour.copy(neutral).lerp(u.accent.value,.32))
    u.mist.value=mist+.048*fog
    if(fog){
      u.fog.value.lerp(haze,.82)
      shift.multiplyScalar(1-fog)
      air.addScaledVector(haze,fog)
    }
  }
  return set
}

export function environment(w,id) {
  const camera=cameraMotion(w)
  const weather=precipitation(w)
  const light=lighting(w,id)
  const defaults=conditions(id)
  let last, second, accent
  return {
    update(t,settings=defaults,colour){
      const clock=settings.light==='local'||settings.light==='schedule'
      const now=clock?Math.floor(Date.now()/1000):null
      if(last!==settings){
        camera.configure(settings)
        weather(settings.weather)
      }
      if(last!==settings||now!==second||colour!==accent){
        light(settings,clock?new Date():null)
        last=settings
        second=now
        accent=colour
      }
      camera.move(t)
    },
    dispose:camera.dispose
  }
}
