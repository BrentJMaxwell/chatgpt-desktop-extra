import { Vector2 } from './extra-three.js'

export function cameraMotion({camera,target}) {
  const home=camera.position.clone()
  const forward=target.clone().sub(home).normalize()
  const travel=Math.min(1.65,home.distanceTo(target)*.118)
  const aim=new Vector2(), cursor=new Vector2()
  let previous, mode='fixed', distance=0
  function point(event) {
    aim.set(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2)
  }
  function detach() {
    window.removeEventListener('pointermove',point)
  }
  function configure({camera:name,amount}){
    if(mode!==name){
      if(name==='pointer'){
        aim.set(0,0)
        cursor.set(0,0)
        window.addEventListener('pointermove',point,{passive:true})
      }else detach()
      camera.position.copy(home)
      camera.lookAt(target)
      mode=name
    }
    distance=travel*amount/100
  }
  function move(t){
    if(mode==='fixed')return
    const p=camera.position.copy(home)
    if(mode==='pointer'){
      const delta=Math.min(.1,Math.max(0,t-(previous??t)))
      previous=t
      cursor.lerp(aim,1-Math.exp(-delta*4))
      p.x+=distance*cursor.x
      p.y+=distance*.28*cursor.y
    }else if(mode==='push'){
      p.addScaledVector(forward,distance*.5*(1-Math.cos(.103*t)))
    }else if(mode==='orbit'){
      // A limited arc keeps the subject in view and the camera inside the room.
      const angle=.125*Math.sin(.095*t)*distance/travel
      const x=p.x-target.x, z=p.z-target.z
      p.x=target.x+Math.cos(angle)*x+Math.sin(angle)*z
      p.z=target.z+Math.cos(angle)*z-Math.sin(angle)*x
    }else{
      p.x+=distance*.54*Math.sin(.14*t)
      p.y+=distance*.17*Math.sin(.193*t)
    }
    camera.lookAt(target)
  }
  return {configure,move,dispose:detach}
}
