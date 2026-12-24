import * as T from './extra-three.js'
import { mesh } from './extra-space.js'
import { geometry, textures } from './extra-crew.js'
import { display, instruments } from './extra-instruments.js'
import * as cargo from './extra-cargo.js'
import * as fittings from './extra-fittings.js'

const assets={...cargo,...fittings}
const maps={}
await Promise.all(Object.entries(assets).map(async ([name,asset])=>{
  maps[name]=await textures(asset)
}))

// Baked normals preserve small ridges and panel seams on the reduced geometry.
const surface=`
  varying vec3 world,norm;
  varying vec2 vUv;
  uniform sampler2D albedo,relief,finish;
  uniform vec2 course;
  #ifdef CABIN
    uniform vec2 flyLight;
    uniform vec3 flyTint;
  #endif
  #ifdef HELM
    ${display}
  #endif
  void main(){
    vec3 n=normalize(norm);
    vec3 dx=dFdx(world),dy=dFdy(world);
    vec2 a=dFdx(vUv),b=dFdy(vUv);
    vec3 i=cross(dy,n),j=cross(n,dx);
    vec3 T=i*a.x+j*b.x,B=i*a.y+j*b.y;
    float scale=inversesqrt(max(1e-15,max(dot(T,T),dot(B,B))));
    vec2 bump=texture2D(relief,vUv).xy*2.-1.;
    n=normalize(n+scale*(T*bump.x+B*bump.y));
    vec3 dye=texture2D(albedo,vUv).rgb;
    vec2 metal=texture2D(finish,vUv).gb;
    vec3 v=normalize(cameraPosition-world);
    vec3 key=normalize(vec3(-.65+course.x*4.,.77,.36));
    vec3 rim=normalize(vec3(-.52,.27,-.82));
    float light=max(0.,dot(n,key));
    float edge=pow(1.-abs(dot(v,n)),3.);
    float glint=pow(max(0.,dot(normalize(v+key),n)),mix(92.,10.,metal.r));
    vec3 warm=vec3(1.,.64,.34),cold=vec3(.38,.68,1.);
    vec3 c=dye*(vec3(.51,.54,.7)+vec3(.83,.76,.65)*light);
    c+=warm*max(0.,dot(n,rim))*(dye*.74+.25+edge*.66);
    c+=cold*max(0.,dot(n,vec3(.57,-.48,.21)))*(.11+.57*edge);
    c+=vec3(1.,.84,.63)*glint*(.11+.62*metal.g);
    float glass=smoothstep(.05,.29,min(dye.g,dye.b)-dye.r);
    #ifdef CABIN
      // Overhead work lamps, reflected instruments and passing engine light.
      float lamp=smoothstep(.52,.93,dye.r)*smoothstep(.12,.44,dye.g-dye.b);
      float lightPool=falloff((world.x-flyLight.x)*1.12)*flyLight.y;
      float window=smoothstep(-.65,.3,world.y);
      vec3 tint=mix(vec3(.32,.32,.4),vec3(.38,.41,.49),window);
      c*=tint;
      c+=cold*(.03+.11*edge)*max(0.,n.y)*falloff(world.x);
      c+=flyTint*lightPool*(.13+.25*metal.g+.14*light+.24*edge);
      c+=dye*(lamp*.31+glass*.42)*(.93+.07*sin(t*3.+world.x*7.));
    #else
      c+=glass*dye*(.64+.14*sin(t*3.+world.y*8.));
    #endif
    #ifdef MINERAL
      c*=vec3(.69,.69,.78)+.32*light;
      float ice=smoothstep(.033,.15,min(dye.g,dye.b)-dye.r);
      c+=ice*vec3(.13,.82,1.)+warm*max(0.,dye.r-dye.b)*.74;
      c=mix(c,vec3(.26,.24,.36),clamp(-world.z*.0045,0.,.7));
    #endif
    #ifdef HELM
      c=instrumentLight(c)*.66;
    #endif
    gl_FragColor=vec4(c,1.);
  }`

export function model(w,key,parent){
  if(key==='helm')instruments(w)
  const uniforms=Object.create(w.u)
  const images=maps[key]
  for(const [i,name] of ['albedo','relief','finish'].entries()){
    w.u[key+name]=uniforms[name]={value:new T.CanvasTexture(images[i])}
  }
  const defines=key==='rift'?{MINERAL:1}:key in fittings?{CABIN:1}:{}
  if(key==='helm')defines.HELM=1
  return mesh(w,geometry(assets[key]),surface,{uniforms,defines},undefined,parent)
}
