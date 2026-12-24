import * as T from './extra-three.js'
import { batch, group, mesh } from './extra-space.js'
import { model } from './extra-hull.js'

const steel='#33445e', trim='#68768a', black='#070a16'
const amber='#ffad52', ice='#68faff'
const {sin,PI}=Math

// The dark pressure hull continues beyond the oval frame, even on wide screens.
function arch(w,parent){
  const rim=model(w,'canopy',parent)
  rim.geometry.rotateY(-PI/2)
  rim.scale.set(10.8,9.6,2.35)
  rim.position.set(0,.17,.15)
  const lining=mesh(w,new T.RingGeometry(1,4,96),`
    varying vec3 local;
    void main(){
      float r=length(local.xy);
      float rib=falloff((fract(r*12.)-.5)*11.);
      vec3 c=vec3(.045,.064,.086)*(.79+rib*.75+.42*ridges(local.xy*8.));
      gl_FragColor=vec4(c*falloff((r-1.)*2.7),1.);
    }`,{},undefined,parent)
  lining.position.set(0,-.06,-.15)
  lining.scale.set(4.13,2.35,1)
  // A navigator's brass orrery swings from the port-side latch.
  const mount=group(parent,-2.68,1.71,.49)
  const charm=group(mount,0,0,0)
  const chain=batch(w,charm)
  chain.ball('#9e703f',0,0,0,.116,.144,.107)
  chain.tube('#b48859',0,-.29,0,.014,.6,.014)
  for(let j=0;j<4;j++)chain.ball('#ae804b',0,-.436-.038*j,0,.036,.036,.036)
  chain.ball('#faa443',0,-.659,0,.112,.112,.112,0,0,0,true)
  chain.ball('#d1e9ec',.116,-.61,0,.04,.04,.04)
  chain.finish()
  for(const pitch of [0,1.17]){
    const ring=mesh(w,new T.TorusGeometry(.14,.009,6,34),
      'varying vec3 norm;void main(){gl_FragColor=vec4(vec3(.85,.58,.28)*(.68+.54*norm.y),1.);}',{},undefined,charm)
    ring.position.y=-.659
    ring.rotation.set(pitch,.23,.42)
  }
  return t=>{
    const scale=Math.min(1,parent.scale.x*1.5)
    mount.scale.set(scale/parent.scale.x,scale/parent.scale.y,scale)
    charm.rotation.z=.098*sin(t*2.35)-.15*sin(.27*t)
    charm.rotation.y=.68*sin(t*1.13)
  }
}

function stick(w,cabin,x){
  const pivot=group(cabin,x,-1.49,1.92)
  const b=batch(w,pivot)
  b.tube(trim,0,.225,0,.062,.45,.062)
  b.tube(black,0,.503,0,.117,.276,.117)
  b.tube(amber,0,.396,0,.126,.025,.126,0,0,0,true)
  b.ball(steel,0,.644,0,.152,.132,.154)
  b.ball(ice,0,.686,0,.085,.076,.086,0,0,0,true)
  b.finish()
  const grip=new T.Vector3()
  return {grip,tilt(pitch,bank){
    pivot.rotation.set(pitch,0,bank)
    grip.set(0,.536,0).applyQuaternion(pivot.quaternion).add(pivot.position)
  }}
}

export function bridge(w,cabin){
  const canopy=group(w.scene,0,0,0)
  canopy.scale.y=1.165
  const swing=arch(w,canopy)
  const b=batch(w,cabin)
  const desk=model(w,'helm',cabin)
  desk.geometry.rotateY(-PI/2)
  desk.scale.set(4.04,4.06,4)
  desk.position.set(0,-1.23,1.55)
  b.box(black,0,-2.46,1.48,6,1.02,1.52)
  for(const s of [-1,1]){
    // Accordion boots at the base of the joysticks.
    for(let j=0;j<5;j++){
      const width=.192-j*.023
      b.tube(j%2?'#332a30':'#171118',s*.69,-1.42+j*.026,1.92,width,.028,width)
    }
    b.tube('#896142',s*.69,-1.544,1.92,.284,.161,.284)
    b.tube('#d3a76f',s*.69,-1.471,1.92,.276,.018,.276)
    b.tube(black,s*.69,-1.456,1.92,.225,.054,.225)
  }
  b.tube('#b7844b',-.387,-1.519,1.804,.125,.14,.125)
  b.tube(black,-.387,-1.47,1.804,.101,.055,.101)
  const pad=group(cabin,-.387,-1.44,1.804)
  const padButton=batch(w,pad)
  padButton.box(ice,0,0,0,.068,.04,.086,0,0,0,true)
  padButton.finish()
  w.u.lift={value:0}
  w.u.selectCourse={value:0}
  const port=stick(w,cabin,-.69), starboard=stick(w,cabin,.69)
  const key=group(cabin,.416,-.661,1.35)
  const cap=batch(w,key)
  b.tube('#aa7444',.416,-.661,1.17,.185,.29,.185,PI/2)
  b.tube(black,.416,-.661,1.301,.151,.035,.151,PI/2)
  cap.tube('#d49554',0,0,-.04,.129,.133,.129,PI/2)
  cap.ball(amber,0,0,.021,.114,.114,.063,0,0,0,true)
  cap.finish()
  b.tube(black,2.43,-1.266,1.66,.113,.446,.113)
  b.ball(trim,2.43,-1.027,1.66,.144,.19,.149)
  // Projector and rotating navigation globe.
  b.tube(black,0,-.67,1.17,.64,.11,.64)
  b.tube(ice,0,-.62,1.17,.52,.025,.52,0,0,0,true)
  b.tube('#a26c42',0,-.59,1.17,.44,.04,.44)
  b.tube(black,0,-.568,1.17,.394,.025,.394)
  b.tube(ice,0,-.554,1.17,.31,.008,.31,0,0,0,true)
  for(let i=0;i<24;i++){
    const a=i*PI/12
    b.box(i%3?'#95603d':'#ebce85',.28*sin(a),-.658,1.17+.28*Math.cos(a),.021,.082,.096,0,a)
  }
  b.finish()
  const globe=mesh(w,new T.SphereGeometry(.224,36,24),`
    varying vec3 norm,world,local;
    varying vec2 vUv;
    uniform float selectCourse;
    void main(){
      vec2 grid=abs(fract(vUv*vec2(12.,8.))-.5);
      float edge=1.-abs(dot(normalize(norm),normalize(cameraPosition-world)));
      vec2 p=local.xy*2.6+local.z*1.2;
      float coast=fb(p)+.23*ridges(p*3.);
      float scan=.6+.4*sin(490.*local.y-4.*t);
      float land=smoothstep(.56,.62,coast)*scan;
      float light=.09+.73*edge*edge+.24*step(.44,max(grid.x,grid.y))+.42*land;
      float route=falloff((local.y-local.x*.42-.019)*290.);
      vec3 amber=vec3(1.,.43,.09)*(route+selectCourse*.53);
      gl_FragColor=vec4((vec3(.06,.58,.72)*light+.68*amber)*.66,1.);
    }`,{transparent:true,depthWrite:false,blending:T.AdditiveBlending},undefined,cabin)
  const lens=.59
  globe.position.set(0,-.553+.224*lens,1.17)
  const orbit=mesh(w,new T.RingGeometry(.297,.304,72),
    'void main(){gl_FragColor=vec4(.28,.64,.71,1.);}',{side:T.DoubleSide},undefined,cabin)
  orbit.position.copy(globe.position)
  orbit.scale.setScalar(lens)
  orbit.rotation.x=1.29
  const beacon=mesh(w,new T.SphereGeometry(.019,10,8),
    'void main(){gl_FragColor=vec4(1.,.61,.18,1.);}',{},undefined,orbit)
  const controls={left:port.grip,right:starboard.grip,key:new T.Vector3(),reach:0,dashY:0}
  const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
  return (t,size)=>{
    // Take the hand off the stick, select a course, then regrip.
    const phase=t%11
    controls.reach=smooth((phase-2)/.86)*smooth((4.28-phase)/.9)
    const press=smooth((phase-2.87)/.14)*smooth((3.35-phase)/.17)
    w.u.selectCourse.value=press
    key.position.z=1.35-.048*press
    const tap=.5+.5*sin(t*2.27+.51*sin(t*.87))
    w.u.lift.value=.17*tap-.031
    pad.position.y=-1.45+Math.min(0,w.u.lift.value)
    const steer=.26*sin(.27*t)+.13*sin(1.61*t)
    port.tilt(.36*sin(1.5*t),steer)
    starboard.tilt(-.24*sin(1.15*t)*(1-controls.reach),steer*(1-controls.reach))
    canopy.scale.x=size
    swing(t)
    orbit.rotation.y=.3*sin(t*.72)
    beacon.position.set(.3*Math.cos(t*1.42),.3*sin(t*1.42),0)
    globe.rotation.y=t*.45+smooth((phase-2.96)/1.22)*2*PI
    globe.scale.setScalar(lens*(1+.28*press))
    // Convert the control positions to the pilots' space without moving the switch.
    controls.dashY=cabin.position.y
    controls.left.add(cabin.position)
    controls.right.add(cabin.position)
    controls.key.copy(key.position).add(cabin.position)
    return controls
  }
}
