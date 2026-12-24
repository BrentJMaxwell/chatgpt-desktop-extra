import * as T from './extra-three.js'
import { group, sky, sparks, uniforms } from './extra-space.js'
import { random, noise } from './extra-field.js'
import { pilot } from './extra-brood.js'
import { navigator } from './extra-navigator.js'
import { convoy, fragments } from './extra-traffic.js'
import { bridge } from './extra-bridge.js'

// Distant objects share one sky pass. The ring plane crosses the planet's limb.
const flight=`
  uniform vec2 course, moonCentre;
  uniform vec2 bank;
  vec2 skyCentre(){return course-vec2(0.,.069);}
  mat2 roll(){return mat2(bank.x,bank.y,-bank.y,bank.x);}
`
const system=`${flight}
vec3 sky(vec3 ray){
  vec2 p=transpose(roll())*(ray.xy/-ray.z-skyCentre());
  vec2 q=vec2(p.x,p.y-.27*p.x);
  float dust=fb(q*1.7)+.42*ridges(q*4.)+.18*fb(q*14.)+.09*fb(q*46.);
  float band=exp(-abs(q.y-.12+.18*(dust-.9))*6.);
  vec3 mist=mix(vec3(.08,.55,.72),vec3(.65,.18,.43),smoothstep(-.3,.42,q.x));
  vec3 c=vec3(.014,.023,.073)+mist*band*max(.04,dust-.52)*1.6;
  vec2 star=p-vec2(-.21,.091);
  float r=length(star);
  c+=vec3(1.,.38,.14)*(.85*falloff(r*7.)+1.6*falloff(r*40.));
  c+=vec3(1.,.79,.48)*(1.-smoothstep(.018,.019,r)+.5*falloff(star.y*720.)*falloff(star.x*4.));
  c+=vec3(.6,.38,.26)*falloff(star.x*1300.)*falloff(star.y*18.);
  vec2 a=p-vec2(.23,.19);
  a=mat2(.96,-.28,.28,.96)*a;
  float d=length(a)/.161;
  float ring=length(a*vec2(1.,5.6));
  c+=vec3(.38,.14,.13)*falloff(max(0.,d-1.)*9.);
  if(d<1.){
    vec3 n=vec3(a/.161,sqrt(1.-d*d));
    vec2 winds=n.xy+vec2(t*.034,0.);
    float h=n.y+.12*n.z+.055*ridges(winds*1.2)+.011*fb(winds*7.);
    float lanes=fb(vec2(.1,h*2.))+.18*fb(vec2(.1,h*12.));
    float l=dot(n,normalize(vec3(-.94,.18,-.31)));
    vec3 cloud=mix(vec3(.36,.1,.18),vec3(1.5,1.,.65),smoothstep(.25,.82,lanes));
    c=vec3(.069,.044,.15)+cloud*(.07+.95*smoothstep(-.25,.85,l));
    c+=vec3(.98,.64,.35)*(.21+max(0.,l))*pow(1.-n.z,2.);
  }
  if((d>=1.||a.y<0.) && ring>.194 && ring<.356){
    float lanes=fb(vec2(0.,ring*13.));
    float density=(.24+lanes*.67)*(1.-smoothstep(.31,.356,ring))*smoothstep(.194,.219,ring);
    if(abs(ring-.295)<.005||abs(ring-.245)<.002)density*=.13;
    c=mix(c,vec3(1.,.81,.63)*(.55+lanes)*(.73-.47*a.x),density);
  }
  vec2 moon=(p-moonCentre)/.027;
  if(length(moon)<1. && (d>1.||moonCentre.y>.19))
    c=vec3(.055,.039,.11)+vec3(.68,.52,.48)*max(0.,dot(moon,vec2(-.8,-.6)));
  return c;
}`

function belt(w){
  const rand=random(511)
  const mat=new T.ShaderMaterial({uniforms:w.u,vertexShader:uniforms+flight+`
    varying vec3 stone,point;
    varying float depth;
    void main(){
      vec3 seed=instanceColor;
      depth=mod(instanceMatrix[3].z-t*8.2,159.);
      float angle=seed.x*77.+t*(seed.y-.5)*.32;
      float s=sin(angle), c=cos(angle);
      vec3 p=position*(.93+.16*sin(dot(position,vec3(4.,7.,6.))+seed.z*57.));
      stone=p;
      p.xz=mat2(c,s,-s,c)*p.xz;
      p*=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
      p*=1.-smoothstep(142.,159.,depth);
      float spin=angle*.74;
      p.xy=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*p.xy;
      p.xy=roll()*(p.xy+instanceMatrix[3].xy)+course*depth;
      p.z-=depth;
      point=p;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,fragmentShader:uniforms+noise+`
    varying vec3 stone,point;
    varying float depth;
    void main(){
      vec3 n=normalize(cross(dFdx(point),dFdy(point)));
      vec2 uv=stone.xy+.6*stone.z;
      float strata=ridges(uv*vec2(1.7,5.4));
      float grit=fb(uv*2.)+.46*strata;
      float chips=grain(uv*68.);
      float relief=clamp(1.+(chips-.5)*.6+(strata-.65)*1.47,.32,1.6);
      float l=max(0.,dot(n,normalize(vec3(-.73,.55,-.56)))+.46*(grit-.8));
      vec3 ore=mix(vec3(.63,.59,.67),vec3(.85,.49,.28),smoothstep(.68,.83,strata));
      vec3 base=vec3(.052,.044,.088)+vec3(.17,.24,.34)*max(0.,n.y)*grit;
      vec3 c=base*(.53+.47*relief)+ore*relief*grit*l;
      gl_FragColor=vec4(mix(c,vec3(.26,.24,.36),depth*.0045),1.);
    }`})
  // Small stones need only 20 faces. Keep subdivision for the near boulders.
  const layers=[[],[]]
  for(let i=0;i<1150;i++){
    const x=(rand()-.5)*153, y=(rand()+rand()-1)*42-.16*x+2
    const z=rand()*159
    const r=.16+rand()**5*2.6
    const radius=Math.min(r,Math.max(0,Math.hypot(x,y)-11)*.32)
    const m=new T.Matrix4().makeScale(1.2*radius,radius*(.5+rand()*.5),radius*.9)
    m.setPosition(x,y,z)
    const seed=new T.Color(rand(),rand(),rand())
    if(radius>0)layers[radius>.68?1:0].push([m,seed])
  }
  for(const [detail,items] of layers.entries()){
    const rocks=new T.InstancedMesh(new T.IcosahedronGeometry(1,detail),mat,items.length)
    rocks.frustumCulled=false
    items.forEach(([m,seed],i)=>{
      rocks.setMatrixAt(i,m)
      rocks.setColorAt(i,seed)
    })
    w.scene.add(rocks)
  }
}

export function moltRun(w){
  w.camera.fov=44
  w.camera.updateProjectionMatrix()
  w.camera.position.z=6
  w.target.z=2.4
  const course=new T.Vector2(), bank=new T.Vector2(), moon=new T.Vector2()
  w.u.course={value:course}
  w.u.bank={value:bank}
  w.u.moonCentre={value:moon}
  sky(w,system)
  const stars=sparks(w,4500,82,`
    p=vec3((seed.xy-.5)*vec2(460.,245.),-190.);
    scale=.24+1.12*pow(seed.z,8.);
    if(length(p.xy/196.-vec2(.23,.19))<.161||length(p.xy/196.-moonCentre)<.027)scale=0.;
    p.xy=roll()*p.xy+skyCentre()*196.;
    tint=vec4(.74,.86,1.,scale*(1.7+.45*sin(t*2.+seed.x*400.)));
  `, 'gl_FragColor=tint*exp(-r*5.);')
  stars.material.vertexShader=flight+stars.material.vertexShader
  // Dust streams out from the vanishing point. Distant particles fade in.
  sparks(w,620,931,`
    float depth=mod(seed.z*72.-t*14.,72.);
    p=vec3((seed.xy-.5)*vec2(72.,42.),-depth);
    scale=.025+.045*seed.x;
    tint=vec4(.62,.86,1.,.87*smoothstep(1.,9.,depth)*(1.-smoothstep(54.,72.,depth)));
  `, 'gl_FragColor=tint*exp(-r*3.);')
  // Draw solid foreground first so hidden fragments fail the depth test.
  const cabin=group(w.scene,0,0,0)
  cabin.renderOrder=-1
  w.u.flyLight={value:new T.Vector2()}
  w.inBridge=true
  const helm=pilot(w,cabin), nav=navigator(w,cabin)
  const dash=group(cabin,0,0,0)
  const consoleMotion=bridge(w,dash)
  w.inBridge=false
  belt(w)
  const ships=convoy(w), rocks=fragments(w)
  return t=>{
    const angle=.12*Math.sin(t*.27)
    bank.set(Math.cos(angle),Math.sin(angle))
    course.set(.069*Math.sin(.23*t),.034*Math.sin(.37*t))
    moon.set(.23-.235*Math.cos(t*.12-.42),.19+.116*Math.sin(t*.12-.42))
    const aspect=w.camera.aspect
    // Keep the eye stalk and visor at the edges as the window changes shape.
    // Scale about the camera so the bridge stays in front of the canopy.
    const distance=2.16
    const gap=distance*16/9/aspect
    const scale=Math.min(1,4.65/(gap+2.32))
    const height=.18+(gap-distance)*(gap>distance?.36:.14)
    cabin.scale.setScalar(scale)
    cabin.position.set(0,-scale*height,6-scale*(gap+2.32))
    dash.position.y=Math.min(0,Math.max(-.53,height+.55-(gap+1.15)*.362))
    rocks(t)
    ships(t)
    const controls=consoleMotion(t,aspect*.685)
    helm(t,controls)
    nav(t,controls)
  }
}
