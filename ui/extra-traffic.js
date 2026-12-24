import * as T from './extra-three.js'
import { group, mesh } from './extra-space.js'
import { model } from './extra-hull.js'

// Large fragments share one mesh and material. Each has its own orbit and
// spin. Let the camera cull them individually near the edge of the window.
export function fragments(w){
  const source=model(w,'rift',w.scene)
  const pieces=[]
  for(let i=0;i<10;i++){
    const rock=i?new T.Mesh(source.geometry,source.material):source
    if(i)w.scene.add(rock)
    pieces.push(rock)
  }
  return t=>{
    const {x:c,y:s}=w.u.bank.value
    const course=w.u.course.value
    for(let i=0;i<pieces.length;i++){
      const rock=pieces[i]
      const depth=((i*3.72+7.18-t)%37.2+37.2)%37.2*5.4-10.8
      // Distant rubble already fills the belt. Bring the detailed pieces
      // in gradually, and skip their draw calls beyond the near field.
      rock.visible=depth<98
      if(!rock.visible)continue
      const x=(i%2?-1:1)*(8.7+3.1*Math.sin(i*4.2))
      const y=3.3+3.7*Math.sin(i*7.66)
      rock.position.set(c*x-s*y+course.x*depth,c*y+s*x+course.y*depth,-depth)
      rock.rotation.set(i*1.22+t*.21,i*3.77+t*(i%2?-.27:.23),i*1.7-t*.13)
      const size=(4.8+1.52*Math.sin(i*1.71))*Math.min(1,(98-depth)/34)
      rock.scale.set(size*(1+.24*Math.cos(i)),size*(.8+.19*Math.sin(i)),size)
    }
  }
}

// Place each exhaust at its own nozzle in hull space so the wake banks with it.
function plume(w,parent,x,y,z,diameter,colour){
  const jet=mesh(w,new T.PlaneGeometry(.83,diameter*2.6),`
    varying vec2 vUv;
    uniform vec3 flame;
    void main(){
      float u=vUv.x;
      float r=abs(vUv.y-.5);
      float heat=fb(vec2(u*2.+t*3.,vUv.y*1.4));
      float beam=pow(u,2.3)*exp(-r*(11.+8.*u));
      float core=smoothstep(.77,1.,u)*exp(-r*r*48.);
      vec3 c=flame*(beam*(.87+heat)+.41*core)+vec3(.43)*core;
      gl_FragColor=vec4(c,1.);
    }`,{transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
      uniforms:Object.assign(Object.create(w.u),{flame:{value:new T.Vector3(...colour)}})},undefined,parent)
  jet.position.set(x-.409,y,z)
}

export function convoy(w){
  const tint=new T.Vector3()
  w.u.flyTint={value:tint}
  const shell=group(w.scene,0,0,0)
  model(w,'nautilus',shell).rotation.y=-Math.PI/2
  for(const y of [-.007,-.132])plume(w,shell,-.499,y,0,.133,[.12,.87,1.])
  shell.scale.setScalar(8.5)
  const ray=group(w.scene,0,0,0)
  model(w,'razor',ray).rotation.y=-Math.PI/2
  for(const z of [-.061,.061])plume(w,ray,-.482,-.007,z,.098,[1.,.35,.065])
  ray.scale.setScalar(6.9)
  const wing=ray.clone()
  w.scene.add(wing)
  wing.scale.setScalar(4.7)
  const tanker=group(w.scene,0,0,0)
  model(w,'orchard',tanker).rotation.y=-Math.PI/2
  for(const z of [-.212,.212])for(const y of [.04,-.092]){
    plume(w,tanker,-.502,y,z,.113,[.65,.23,1.])
  }
  tanker.scale.setScalar(10.4)
  return t=>{
    const cycle=Math.floor(t/36)
    const time=t-cycle*36
    const side=cycle%2?-1:1
    const yaw=side===1?0:Math.PI
    const u=time-7
    shell.visible=Math.abs(u)<5
    shell.position.set(side*(u*5.85-1.15),3.48-.27*u,-17-.92*u)
    shell.rotation.set(.28+.15*Math.sin(u),yaw+.26+.09*u,-.08,'YXZ')
    const v=time-19
    ray.visible=wing.visible=Math.abs(v)<3.2
    ray.position.set(-side*(v*10.8+.7),3.3+.6*v,-15+1.9*v)
    ray.rotation.set(-.86-.49*Math.cos(v*1.86),yaw+Math.PI-.17-.28*v,.13,'YXZ')
    wing.position.set(-side*(v*11.5-8.7),5.8-v*.67,-24+1.7*v)
    wing.rotation.set(-.65-.5*Math.cos(v*2.-1.),yaw+Math.PI-.19-.21*v,-.12,'YXZ')
    const k=time-31
    tanker.visible=Math.abs(k)<5
    tanker.position.set(side*(k*6.1+.2),4.04+.15*k,-18.7-1.43*k)
    tanker.rotation.set(side*(.34-.13*Math.sin(k)),yaw+.37+.1*k,.055,'YXZ')

    const light=w.u.flyLight.value
    if(ray.visible){
      tint.set(1.,.39,.09)
      light.set(-side*v*3.7,Math.exp(-1.1*v*v))
    }else if(tanker.visible){
      tint.set(.66,.31,1.)
      light.set(side*(k*2.03-.75),Math.exp(-.34*k*k))
    }else{
      tint.set(.17,.65,.98)
      light.set(side*(u*2.15-.87),Math.exp(-.31*u*u))
    }
  }
}
