import * as T from './extra-three.js'
import { horizon, lake, mountains } from './extra-horizon.js'
import { batch, group, mesh, sparks } from './extra-space.js'

function gulls(w) {
  const positions=[]
  for(let i=0;i<9;i++)for(const dir of [-1,1]){
    const wing=(a,y,z)=>[i+dir*a*.35,y,z]
    positions.push(...wing(.001,0,.13),...wing(.5,.15,-.05),...wing(.001,-.047,-.1),
      ...wing(.5,.15,-.05),...wing(.001,0,.13),...wing(1,.065,.03))
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const flock=mesh(w,geo,'void main(){gl_FragColor=vec4(.075,.032,.10,1.);}',{side:T.DoubleSide},`
    void main(){
      float i=floor(position.x+.5);
      vec3 p=position;
      float beat=sin(i*9.+t*3.);
      p.x=position.x-i+mod(i*1.72+t*.48+11.,45.)-22.5;
      p.y+=abs(position.x-i)*.53*beat+7.33+.62*sin(i*5.+t*.35)+.19*mod(i*7.,3.);
      p.z-=13.+mod(i*7.47,5.);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`)
  flock.frustumCulled=false
}

function sail(w,x,z,scale){
  const hull=group(w.scene,x,0,z)
  const b=batch(w,hull)
  b.box('#25172f',0,.1,0,1.69,.21,.49)
  b.tube('#422436',0,1.13,0,.035,2.15,.035)
  b.finish()
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(
    [-.03,2.15,0,-.03,.38,0,-.91,.31,0,.05,1.95,0,.06,.41,0,.68,.34,0],3))
  mesh(w,geo,`varying vec3 local;
    void main(){
      vec3 ink=mix(vec3(.38,.14,.19),vec3(.99,.56,.34),smoothstep(-.12,.07,local.x));
      gl_FragColor=vec4(ink,1.);
    }`,{side:T.DoubleSide},undefined,hull)
  hull.scale.setScalar(scale)
  return hull
}

export function ocean(w){
  w.camera.position.set(0,2.68,7)
  w.target.set(0,2.02,-9)
  w.u.fog.value.set(.67,.33,.43)
  w.u.mist.value=.014
  horizon(w,'ocean')
  mountains(w,true,true)
  lake(w,true)
  gulls(w)
  const a=sail(w,-3.6,-9,.76)
  const b=sail(w,-5.9,-12,.44)
  const tower=batch(w)
  tower.ball('#40273e',12,.61,-20,10.4,4.83,6.8)
  tower.ball('#64384d',9,.51,-19,5.9,2.5,4.4)
  for(let i=0;i<11;i++){
    const d=1.55-.061*i
    tower.tube(i%3===2?'#783741':'#c29381',12,2.19+.34*i,-20,d,.35,d)
  }
  tower.tube('#42253d',12,5.88,-20,1.55,.13,1.55)
  for(let i=0;i<6;i++)tower.box('#40253d',12+.48*Math.sin(i*1.047),6.15,-20+.48*Math.cos(i*1.047),.046,.47,.046)
  tower.tube('#ffc87a',12,6.14,-20,.78,.46,.78,0,0,0,true)
  tower.cone('#362036',12,6.55,-20,1.3,.47,1.3)
  tower.finish()
  sparks(w,1,17,`
    p=vec3(12.,6.14,-19.4);scale=4.;
    tint=vec4(1.,.53,.14,.5+.49*cos(t*2.1));
  `,'gl_FragColor=tint*vec4(1.,1.,1.,exp(-r*6.));')
  return t=>{
    a.position.x=-3.6+Math.sin(t*.022)*4.
    b.position.x=-5.9+Math.sin(t*.025)*3.
    a.rotation.z=.048*Math.sin(t*1.3)
    b.rotation.z=.058*Math.cos(t)
    a.position.y=.055*Math.cos(t)
    b.position.y=.04*Math.sin(t*.9)
  }
}
