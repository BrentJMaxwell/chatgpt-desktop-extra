import * as T from './extra-three.js'
import { mesh, sky, stars } from './extra-space.js'
import { random } from './extra-field.js'

const skies = `
uniform vec3 horizon,zenith;
uniform float dayAmount,nightAmount,cloudCover;
vec3 sunset(vec3 d){
  float h=max(0.,d.y);
  vec3 c=mix(horizon,zenith,1.-exp(-h*4.7));
  float s=length(d-sun);
  c+=mix(vec3(1.,.43,.12),vec3(.36,.65,.96),nightAmount)*(.41*exp(-s*4.)+1.24*exp(-s*20.));
  c+=mix(vec3(1.,.97,.71),vec3(.68,.79,.92),nightAmount)*(1.-smoothstep(.058,.0595,s));
  vec2 p=d.xz/(h+.046)*vec2(.16,.32)+vec2(.0014*t,.3);
  float f=detail(p);
  float cover=smoothstep(.47,.66,f);
  vec3 silver=mix(vec3(1.12,.49,.27),vec3(.32,.18,.43),smoothstep(.01,.39,h));
  silver+=vec3(1.,.59,.31)*exp(-s*4.)*(1.-smoothstep(.45,.54,f));
  silver=mix(silver,vec3(.67,.76,.87),dayAmount*.76);
  return mix(c,silver,cover*(1.-exp(-h*45.))*.76*cloudCover);
}
vec3 lunar(vec3 d){
  float h=max(0.,d.y);
  vec3 c=mix(horizon,zenith,1.-exp(-h*6.))+cosmos(d)*smoothstep(.005,.25,h)*.89*(1.-dayAmount);
  float s=length(d-sun);
  c+=vec3(.46,.65,1.)*(.18*exp(-s*5.)+.51*exp(-s*16.));
  vec3 moon=vec3(.85,.94,1.)*(.69+.59*detail(d.xy*11.));
  c=mix(c,moon,1.-smoothstep(.043,.044,s));
  vec2 p=d.xz/(h+.061)*vec2(.14,.24)+vec2(-.0015*t,.1);
  float cover=smoothstep(.46,.73,fb(p)+.1*fb(p*5.))*(1.-exp(-h*24.));
  return mix(c,mix(horizon,vec3(.18,.25,.42),smoothstep(.04,.3,h)),min(1.,cover*.78*cloudCover));
}

// Nested curtains with fluted vertical rays. Each apparent elevation and phase
// has its own depth so the reflection can sample the curtain in a second direction.
vec3 curtain(vec3 d){
  vec2 uv=vec2(atan(d.x,-d.z),d.y);
  float drift=t*.065;
  float warp=.067*sin(uv.x*7.+drift)+.035*sin(uv.x*16.-drift*.84);
  float h=uv.y-.175-.10*uv.x-warp-.018*fb(vec2(uv.x*4.,.008*t));
  float tail=h-.087+.051*sin(uv.x*12.+drift*.6);
  float lines=fb(vec2(uv.x*7.+t*.031,.01*t-h*.24));
  float ray=grain(vec2(uv.x*449.+t*2.,h*5.+.1*t));
  float folds=.47+.68*lines+.28*ray;
  float intensity=smoothstep(-.015,.022,h)*exp(-abs(h)*12.);
  float echo=smoothstep(-.007,.011,tail)*exp(-abs(tail)*13.);
  vec3 green=mix(vec3(.02,.97,.55),vec3(.11,.49,.99),smoothstep(.007,.2,h));
  vec3 violet=mix(vec3(.27,.92,1.),vec3(.71,.15,.95),smoothstep(.0,.09,tail));
  return (.96*green*intensity+.64*violet*echo)*folds*(.63+.54*sin(uv.x*5.+drift*.5)*sin(uv.x*5.+drift*.5))*(1.-.83*dayAmount);
}`

export function horizon(w,style){
  const day=style==='ocean'
  const aurora=style==='aurora'
  w.u.cloudCover={value:1}
  w.u.dayAmount={value:0}
  w.u.nightAmount={value:0}
  w.u.zenith={value:new T.Vector3(...(day?[.23,.12,.42]:[.006,.023,.075]))}
  w.u.horizon={value:new T.Vector3(...(day?[1.,.47,.24]:aurora?[.16,.31,.38]:[.46,.38,.57]))}
  w.u.sun.value.set(day?-.31:.36,day?.117:.31,-1).normalize()
  sky(w,stars+skies+`
    vec3 sky(vec3 d){
      return ${day?'sunset(d)':aurora?'lunar(d)+curtain(d)':'lunar(d)'};
    }`)
}

const rock = `
varying vec3 norm,world;
uniform vec3 fog;
uniform float mist;
void main(){
  vec3 n=normalize(norm);
  float shade=clamp(dot(n,normalize(vec3(.76,.38,.22))),0.,1.);
  vec2 uv=vec2(world.x+world.z*.34,abs(world.y)+world.z*.37);
  float strata=ridges(uv*.083)+.33*ridges(uv*.54)+.14*ridges(uv*1.6);
  float rock=.61+.4*strata;
#ifdef ISLE
  vec3 c=mix(vec3(.055,.047,.13),vec3(.32,.19,.33),shade*rock);
#else
  float frost=smoothstep(.19,.53,strata*.42+n.y*.48+abs(world.y)*.048-.486);
  vec3 c=mix(vec3(.019,.055,.13),vec3(.23,.36,.56),frost);
  c*=rock*(.51+shade*1.34);
#endif
  float a=1.-exp(-mist*length(cameraPosition-world));
  c=mix(c,fog,clamp(a+exp(-.77*abs(world.y))*.15,0.,1.));
  gl_FragColor=vec4(c,1.);
}`

export function mountains(w,isles=false,mirror=false) {
  const rand=random(733)
  for(let row=0;row<3;row++){
    const grid=new T.PlaneGeometry(112,12,260,21)
    grid.rotateX(-Math.PI/2)
    const p=grid.attributes.position
    const phase=row*5.73
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i), z=p.getZ(i)
      const edge=Math.min(1,Math.abs(x+3.)/24)
      const peak=1.35*Math.sin(x*.44+phase)+.47*Math.sin(x*1.55+phase)+.26*Math.sin(x*4.11)
      const spine=Math.max(0.,1-Math.abs(z-.93*Math.sin(x*.4+phase))*.202)
      let y=(1.05+row*2.32+6.*edge+peak)*spine+rand()*.74-.65
      if(isles)y=y*.46-.85-Math.max(0,12.-Math.abs(x+(24+row*12)*.31))*.78
      y=Math.max(-.31,y)
      p.setXYZ(i,x,y,z-17.-row*12.)
    }
    grid.computeVertexNormals()
    const obj=mesh(w,grid,(isles?'#define ISLE\n':'')+rock)
    if(mirror && row===0){
      const reflection=obj.clone()
      reflection.position.y=-.41
      reflection.scale.y=-1
      w.scene.add(reflection)
    }
  }
}

const waves = `
varying vec3 world;
void main(){
  vec3 p=position;
  float fade=1.-smoothstep(16.,58.,abs(p.z));
  p.y+=amplitude*fade*(sin(p.x*1.9+p.z*2.2+t*.88)*.044+sin(p.z*4.7-p.x*.6+t*1.6)*.027
    +sin(.6*p.x+.93*p.z+t*.74)*.096+sin(8.1*p.z+t*.63)*.013);
  world=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`

const water = `
varying vec3 world;
void main(){
  vec3 eye=normalize(world-cameraPosition);
  vec2 uv=world.xz*vec2(.17,.57);
  float a=fb(uv+vec2(.022,.043)*t);
  float b=fb(uv*2.6-vec2(.025,.077)*t);
  float f=a+.58*b-.8;
  vec3 n=normalize(vec3(f*.36,1.,f*.18+(b-.5)*.48));
  vec3 d=reflect(eye,n);
  float sunAngle=length(d-sun);
  float crest=smoothstep(.43,.72,a+.16*(b-.5));
#ifdef OCEAN
  vec3 sea=mix(vec3(.041,.046,.142),vec3(.31,.21,.38),crest);
  vec3 colour=mix(sea,mix(horizon,zenith,smoothstep(.02,.46,d.y)),.46-.37*max(0.,d.y));
  float sparkle=exp(-sq((d.x-sun.x)*7.9))*exp(-sq((d.y-sun.y)*3.2));
  colour+=mix(vec3(1.,.43,.091),vec3(.41,.59,.9),nightAmount)*(.93*sparkle+.22*exp(-sunAngle*4.));
  colour+=vec3(1.,.85,.61)*(1.-smoothstep(.044,.097,sunAngle))*1.6;
  colour+=vec3(.86,.61,.62)*smoothstep(.72,.86,a+.15*b)*.48;
  gl_FragColor=vec4(colour+dither(),.96);
#else
  vec3 colour=vec3(.013,.074,.14)+curtain(d)*(.42+.38*crest);
  colour+=mix(horizon,zenith,clamp(d.y,0.,1.))*.49*dayAmount;
  colour+=vec3(.36,.61,.97)*falloff(sunAngle*19.);
  colour+=vec3(.13,.28,.39)*crest*.29;
  gl_FragColor=vec4(colour+dither(),.96);
#endif
}`

export function lake(w,ocean=false) {
  const plane=new T.PlaneGeometry(100,65,200,142)
  plane.rotateX(-Math.PI/2)
  plane.translate(0,0,-21)
  const lake=mesh(w,plane,(ocean?'#define OCEAN\n':'')+stars+skies+water,
    {transparent:true,depthWrite:false},'const float amplitude='+(ocean?'1.;':'.18;')+waves)
  lake.renderOrder=-3
}
