import * as T from './extra-three.js'
import { mesh } from './extra-space.js'

// Only bundled assets have maps. Keep local GLB imports geometry only.
export async function textures({atlas,normal,material}){
  return Promise.all([atlas,normal,material].map(async data=>{
    const image=new Image()
    image.src='data:image/webp;base64,'+data
    await image.decode()
    return image
  }))
}

const vertex=`
attribute vec3 joint;
uniform mat4 bones[8];
varying vec3 point,n;
varying vec2 tex;
#ifdef PELAGIC
varying vec3 eye;
#endif
void main(){
  mat4 bind=bones[int(joint.x)]*(1.-joint.z)+bones[int(joint.y)]*joint.z;
  vec3 p=position;
  #ifdef PELAGIC
    // Shorten the mantle above the harness. Move the stalks and gills
    // with it, leaving the tentacles and their grip in the bind pose.
    float side=sign(p.x);
    vec3 centre=vec3(side*.263-.018,.42,.044);
    eye=(p-centre)/.065;
    if(abs(p.x)<.15)eye.z=-1.;
    float outer=smoothstep(.12,.205,abs(p.x+.022));
    float stalk=outer*smoothstep(.24,.36,p.y);
    float tuft=outer*smoothstep(.09,.2,p.y);
    vec3 dome=p;
    dome.y-=.45*max(0.,p.y+.016);
    dome.xz*=1.-.24*smoothstep(-.16,.02,p.y)+.36*smoothstep(.15,.45,p.y);
    if(joint.y>=5.)dome=mix(dome,p,joint.z*smoothstep(.265,.36,abs(p.x)));
    vec3 lifted=p-vec3(side*.065,.108,0.);
    p=mix(dome,p-vec3(side*.041,.081,0.),tuft);
    p=mix(p,lifted,stalk);
    float crest=smoothstep(-.13,.4,p.y);
    p.xz*=1.+.018*crest*sin(2.5*t+p.y*8.);
    p.x-=.051*smoothstep(.195,.258,p.x)*smoothstep(-.188,-.321,p.y);
    p.z+=.036*smoothstep(-.19,-.39,p.y);
    p.x+=.012*sin(t*2.+p.y*11.+p.z*7.)*smoothstep(.12,.48,-p.y);
  #endif
  point=(modelMatrix*bind*vec4(p,1.)).xyz;
  n=normalMatrix*mat3(bind)*normal*mat3(viewMatrix);
  tex=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`
const fragment=`
uniform sampler2D cloth,relief,finish;
uniform vec2 flyLight,course;
uniform vec3 flyTint;
varying vec3 point,n;
varying vec2 tex;
#ifdef PELAGIC
varying vec3 eye;
#endif
void main(){
  vec3 N=normalize(n);
  vec3 dx=dFdx(point), dy=dFdy(point);
  vec2 a=dFdx(tex), b=dFdy(tex);
  vec3 i=cross(dy,N), j=cross(N,dx);
  vec3 T=i*a.x+j*b.x, B=i*a.y+j*b.y;
  float scale=inversesqrt(max(1e-15,max(dot(T,T),dot(B,B))));
  vec3 bump=texture2D(relief,tex).xyz*2.-1.;
  N=normalize(N+.62*scale*(T*bump.x+B*bump.y));
  vec3 dye=texture2D(cloth,tex).rgb;
  vec2 surface=texture2D(finish,tex).gb;
  vec3 V=normalize(cameraPosition-point);
  float side=sign(point.x);
  vec3 L=normalize(vec3(-side*.67,.78,.31));
  vec3 rim=normalize(vec3(-side*.71+course.x*4.,.52+course.y*4.,-.71));
  float diffuse=max(0.,dot(N,L));
  float edge=pow(max(0.,1.-abs(dot(N,V))),3.);
  float key=max(0.,dot(N,rim));
  float glow=max(0.,dot(N,normalize(vec3(-.42,-.53,-.34))));
  float spec=pow(max(0.,dot(normalize(L+V),N)),mix(86.,12.,surface.x));
  vec3 colour=dye*(vec3(.54,.57,.67)+diffuse*.59+vec3(.85,.41,.22)*key);
  colour+=vec3(.97,.55,.29)*key*(.106+.36*edge);
  colour+=vec3(.15,.78,.96)*glow*(.08+.23*edge);
  colour+=vec3(.12,.22,.33)*edge+spec*vec3(.64,.73,.9)*(.14+.55*surface.y);
  #ifdef PELAGIC
    float pulse=.64+.31*sin(3.*t+14.*point.y+point.x*5.);
    float cyan=smoothstep(.12,.48,min(dye.g,dye.b)-dye.r);
    float amber=smoothstep(.22,.67,dye.r-dye.b);
    vec3 wet=reflect(-V,N);
    float glint=pow(max(0.,dot(wet,normalize(vec3(.18,.65,.83)))),46.);
    colour+=vec3(.12,.8,.89)*pulse*cyan+vec3(.43,.21,.03)*amber;
    colour+=vec3(.77,.91,1.)*glint*.73+vec3(.04,.24,.21)*edge;
  #else
    colour+=vec3(.08,.63,.82)*smoothstep(.07,.26,dye.b-dye.r);
  #endif
  float flash=flyLight.y*falloff((point.x-flyLight.x)*.9);
  colour+=flyTint*.87*flash*(.12+.53*edge+.17*max(0.,N.y));
  // Roll off reflections on the white ceramic plates under the sun.
  vec3 over=max(colour-.69,0.);
  colour=min(colour,.69)+over/(1.+over*3.2);
  colour*=vec3(.61,.65,.73);
  #ifdef PELAGIC
    // Round, honey-coloured irises under a glossy dome.
    vec2 q=eye.xy-vec2(.044,.012);
    float r=length(q);
    if(eye.z>.2 && r<.88){
      vec3 iris=mix(vec3(.96,.49,.12),vec3(1.,.86,.4),.45-.6*q.y);
      iris*=.42+.63*dye.g-.28*q.y+.065*sin(atan(q.y,q.x)*53.);
      vec3 pupil=vec3(.018,.026,.065)+vec3(.08,.26,.32)*smoothstep(.05,.59,-q.y);
      vec3 ball=mix(pupil,iris,smoothstep(.44,.51,length(q-vec2(.04,.055))));
      ball*=1.-.77*smoothstep(.59,.8,r);
      ball+=vec3(.21,.29,.39)*smoothstep(.14,.62,q.y+.46*q.x*q.x);
      ball+=vec3(.87,.95,1.)*falloff(sq(length(q-vec2(-.17,.29))*7.));
      ball+=vec3(.64,.89,1.)*falloff(length(q-vec2(.23,-.18))*16.);
      ball+=flyTint*flash*.24*edge;
      float blink=1.-smoothstep(.025,.15,abs(mod(t,5.3)-4.4));
      float seam=abs(q.y-.06+.36*q.x*q.x);
      vec3 skin=vec3(.024,.16,.21)*(.72+.64*q.y+.38*dye.g)+.17*key;
      skin*=smoothstep(.016,.076,seam);
      ball=mix(ball,skin,smoothstep(.72,.8,max(seam+blink*.8,r)));
      colour=mix(colour,ball,smoothstep(.2,.48,eye.z)*(1.-smoothstep(.79,.88,r)));
    }
  #endif
  gl_FragColor=vec4(colour+dither(),1.);
}`

export function geometry({vertices,triangles},rigged=false){
  const stride=rigged?11:8
  const geo=new T.BufferGeometry()
  const data=new Int16Array(Uint8Array.fromBase64(vertices).buffer)
  const attributes=[['position',3,0],['normal',3,3],['uv',2,6]]
  if(rigged)attributes.push(['joint',3,8])
  for(const [name,size,offset] of attributes){
    const attr=new T.Float32BufferAttribute(data.length/stride*size,size)
    for(let i=0,j=0;i<data.length;i+=stride,j++){
      const k=i+offset
      if(name==='position')attr.setXYZ(j,data[k]/32767,data[k+1]/32767,data[k+2]/32767)
      if(name==='normal')attr.setXYZ(j,data[k]/32767,data[k+1]/32767,data[k+2]/32767)
      if(name==='uv')attr.setXY(j,data[k]/32767,data[k+1]/32767)
      if(name==='joint')attr.setXYZ(j,data[k],data[k+1],data[k+2]/32767)
    }
    geo.setAttribute(name,attr)
  }
  geo.setIndex(Array.from(new Uint16Array(Uint8Array.fromBase64(triangles).buffer)))
  return geo
}

export function character(w,cabin,asset,maps,unit=1,alien=false){
  const geo=geometry(asset,true)
  if(!alien)geo.translate(0,-.36,-.019)
  geo.scale(unit,unit,unit)
  const bones=Array.from({length:8},()=>new T.Matrix4())
  // Lighting presets add uniforms lazily. Inherit those updates while each
  // character keeps its own bones and textures.
  const uniforms=Object.create(w.u)
  uniforms.bones={value:bones}
  for(const [i,name] of ['cloth','relief','finish'].entries()){
    const key=(alien?'pilot':'navigator')+name
    w.u[key]=uniforms[name]={value:new T.CanvasTexture(maps[i])}
  }
  const defines=alien?{PELAGIC:1}:{}
  const obj=mesh(w,geo,fragment,{side:T.DoubleSide,uniforms,defines},vertex,cabin)
  obj.frustumCulled=false
  return bones
}

// Construct a skin matrix around the bind-pose pivot.
export function pivot(matrix,origin){
  const offset=new T.Matrix4().makeTranslation(-origin.x,-origin.y,-origin.z)
  const node=new T.Object3D()
  node.position.copy(origin)
  node.rotation.order='YXZ'
  return (parent,pitch,yaw,roll)=>{
    node.rotation.set(pitch,yaw,roll)
    node.updateMatrix()
    matrix.multiplyMatrices(parent,node.matrix).multiply(offset)
  }
}
