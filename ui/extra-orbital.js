import * as T from './extra-three.js'
import { batch, group, mesh, sky, stars } from './extra-space.js'

const atmosphere = `
uniform vec3 planet;
uniform float radius;
float glow(vec3 direction) { return length(direction-sun); }
vec3 sky(vec3 d) {
  vec3 delta=planet-cameraPosition;
  float h=length(cross(delta,d))/radius-1.;
  float dist=glow(d);
  vec3 c=cosmos(d);
  vec3 tint=mix(vec3(.08,.35,1.),vec3(1.,.37,.12),exp(-dist*7.));
  c+=tint*(.16*exp(-h*11.)+.54*exp(-h*48.)+.57*exp(-h*290.));
  c+=vec3(1.,.36,.10)*(.24*exp(-dist*5.)+1.95*exp(-dist*24.));
  c+=vec3(1.,.89,.51)*2.1*exp(-dist*87.);
  c+=vec3(1.,.58,.22)*exp(-abs(d.y-sun.y)*390.)*exp(-dist*6.);
  c+=vec3(1.,.98,.84)*(1.-smoothstep(.013,.014,dist));
  return c;
}`

const surface = `
varying vec3 world,local;
uniform vec3 planet;
void main(){
  vec3 n=normalize(world-planet);
  vec3 v=normalize(cameraPosition-world);
  float light=dot(n,sun);
  float altitude=max(0.,dot(n,v));
  float day=smoothstep(-.38,.125,light);
  vec3 p=normalize(local);
  vec2 uv=vec2(p.x+.46*p.z,p.y-.24*p.z)*vec2(1.07,1.36)+vec2(.13,.45);
  float shape=fb(uv)*.52+fb(uv*2.)*.37+.12*fb(uv*10.);
  float rock=ridges(uv*6.)+.55*ridges(uv*20.);
  float land=smoothstep(.512,.521,shape+.068*(rock-.9));
  float ice=smoothstep(.75,.99,n.y+shape*.2);
  vec3 soil=mix(vec3(.12,.21,.20),vec3(.54,.43,.28),smoothstep(.6,1.35,rock));
  soil=mix(soil,vec3(.9,.84,.76),smoothstep(1.15,1.35,rock)*ice);
  vec3 c=mix(vec3(.015,.15,.30),soil,land);
  float glint=pow(max(0.,dot(reflect(-sun,n),v)),270.);
  c=c*(vec3(.12,.18,.32)+vec3(1.,.74,.53)*day)+vec3(1.,.6,.28)*glint*(1.-land);
  vec2 wind=vec2(p.x*.87+.33*p.z,p.y*2.7-.55*p.z)+vec2(t*.002,0.);
  wind+=vec2(.16,.06)*(fb(wind*.52)-.5);
  float clouds=smoothstep(.43,.69,fb(wind)*.61+.26*fb(wind*3.5)+.13*ridges(wind*17.));
  c=mix(c,mix(vec3(.10,.22,.38),vec3(.94,.82,.74),day),clouds*.93);
  float city=land*(1.-day)*(1.-clouds)*smoothstep(.4,.68,fb(uv*15.));
  city*=smoothstep(.51,.78,grain(uv*580.))*(1.-smoothstep(.53,.59,shape));
  c+=vec3(1.,.57,.21)*city*2.1;
  float h=length(normalize(world-cameraPosition)-sun);
  vec3 air=mix(vec3(.15,.46,1.),vec3(1.,.4,.095),exp(-h*7.));
  c+=air*(.78*exp(-altitude*10.)+.41*exp(-altitude*5.));
  c+=vec3(1.,.64,.32)*exp(-altitude*8.-h*11.)*1.6;
  c+=vec3(1.,.97,.89)*exp(-altitude*37.)*1.8;
  gl_FragColor=vec4(c+dither(),1.);
}`

function satellite(scene,w) {
  const body=group(scene,2.25,1.25,-1.2)
  body.scale.setScalar(.62)
  const b=batch(w,body)
  b.box('#caa06a',0,0,0,.26,.24,.25)
  b.tube('#e3dace',0,0,.15,.18,.18,.18,Math.PI/2)
  b.tube('#acafbf',0,0,0,.035,1.5,.035,0,0,Math.PI/2)
  b.ball('#f3f3f0',0,.19,.03,.22,.055,.22,.55)
  for(const dir of [-1,1]){
    b.box('#b1b2ce',.49*dir,0,0,.59,.275,.025)
    for(let i=0;i<6;i++) for(let j=-1;j<=1;j++)
      b.box(i%2?'#4165a7':'#3c5385',dir*(.245+i*.098),j*.088,.014,.09,.081,.009)
    b.box('#f6c191',.49*dir,.14,0,.59,.008,.026,0,0,0,true)
  }
  b.finish()
  return body
}

export function orbital(w){
  const {u,scene,camera,target}=w
  camera.position.set(0,.52,6)
  target.set(0,-.23,-7.2)
  u.sun.value.set(-.29,-.015,-1).normalize()
  u.planet={value:new T.Vector3(-.85,-10.2,-9)}
  u.radius={value:10.7}
  sky(w,stars+atmosphere)
  const earth=mesh(w,new T.SphereGeometry(u.radius.value,256,160),surface)
  earth.position.copy(u.planet.value)
  const sat=satellite(scene,w)
  return t=>{
    earth.rotation.set(-.78,t*.008,-.12)
    u.sun.value.set(-.29,-.018+.042*Math.sin(.038*t),-1).normalize()
    sat.position.x=2.6+1.02*Math.sin(.026*t)
    sat.position.y=1.48+.45*Math.sin(.047*t+.2)
    sat.rotation.set(.31,-.35+.31*Math.sin(.06*t),-.32+.04*Math.sin(t*.4))
  }
}
