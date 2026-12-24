import * as T from './extra-three.js'
import { noise, random } from './extra-field.js'

export const uniforms = `
uniform float t;
uniform vec2 resolution;
uniform vec3 accent;
uniform vec3 sun;
`
export const meshVertex = `
varying vec3 world, local, norm;
varying vec2 vUv;
void main(){
  vUv=uv; local=position;
  world=(modelMatrix*vec4(position,1.)).xyz;
  norm=normalize(normalMatrix*normal)*mat3(viewMatrix);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
export function mesh(w,geometry,fragment,options={},vertex=meshVertex,parent=w.scene) {
  const material = new T.ShaderMaterial({
    uniforms:w.u, vertexShader:uniforms+vertex,
    fragmentShader:uniforms+noise+fragment, ...options
  })
  const obj = new T.Mesh(geometry,material)
  parent.add(obj)
  return obj
}
export function sky(w,source) {
  const obj=mesh(w,new T.PlaneGeometry(2,2),`
    varying vec3 ray;
    ${source}
    void main(){gl_FragColor=vec4(sky(normalize(ray))+dither(),1.);}
  `,{depthWrite:false},`
    varying vec3 ray;
    void main(){
      ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);
      gl_Position=vec4(position.xy,1.,1.);
    }`)
  obj.frustumCulled = false
  obj.renderOrder = 100
}

export const stars = `
float dots(vec2 uv, float size) {
  vec2 v=uv*size, id=floor(v);
  vec3 seed=textureLod(field,(id+.5)/256.,0.).rag;
  vec2 d=fract(v)-.16-seed.xy*.68;
  float mag=hash(id);
  float r2=dot(d,d)*sq(resolution.y/size);
  return smoothstep(.973,1.,mag)*(.54+.24*sin(t*1.3+mag*230.))*
    (1.15*exp(-r2*(1.9-seed.z))+.09*exp(-r2*.052));
}
vec3 cosmos(vec3 d) {
  vec2 uv=d.xy/max(.1,-d.z);
  vec2 st=mat2(.83,-.56,.56,.83)*uv;
  vec2 p=st*vec2(.67,1.35);
  float f=fb(p)+.3*ridges(p*3.)+.1*fb(p*19.);
  float nebula=smoothstep(.45,1.,f)*exp(-abs(st.y-.1)*4.);
  vec3 haze=mix(vec3(.06,.17,.28),vec3(.32,.13,.32),smoothstep(.25,.7,fb(.74+uv)));
  float light=dots(uv,152.)+.66*dots(uv+.72,282.)+.18*dots(uv+.31,521.);
  return vec3(.012,.024,.067)+haze*nebula+light*vec3(.87,.94,1.1);
}`

// Batch the repeating geometry in each moving group. Colours are specified in sRGB.
const vertex = `
varying vec3 tint;
varying float distanceToEye;
#ifdef BRIDGE
varying vec3 surface,face,local;
#endif
#ifdef ROOM
varying vec3 point;
#endif
void main(){
  mat4 m=modelMatrix*instanceMatrix;
  vec4 p=m*vec4(position,1.);
  vec3 n=normalize(mat3(m)*(normal/vec3(dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,m[2].xyz))));
  float light=.55+.25*n.y+.48*max(dot(n,sun),0.);
  tint=instanceColor*mix(light,1.,step(.5,glow));
  distanceToEye=length(cameraPosition-p.xyz);
  #ifdef BRIDGE
    surface=p.xyz;
    face=n;
    local=position;
  #endif
  #ifdef ROOM
  point=p.xyz;
  #endif
  gl_Position=projectionMatrix*viewMatrix*p;
}`
const fragment = `
varying vec3 tint;
varying float distanceToEye;
uniform vec3 fog;
#ifdef BRIDGE
varying vec3 surface,face,local;
uniform vec2 flyLight,course;
uniform vec3 flyTint;
#endif
uniform float mist;
#ifdef ROOM
varying vec3 point;
#endif
void main(){
  float a=1.-exp(-mist*distanceToEye);
  vec3 c=tint;
  #ifdef BRIDGE
  vec3 N=normalize(face);
  vec2 uv=surface.xy+surface.z*vec2(.47,.82);
  vec3 V=normalize(cameraPosition-surface);
  vec3 R=reflect(-V,N);
  vec3 sunward=normalize(vec3(-.65+course.x*3.,.75,-.47));
  float brush=texture2D(field,uv*vec2(1.5,51.)).g;
  float wear=texture2D(field,uv*3.9).b;
  float pits=texture2D(field,uv*10.).r;
  vec3 q=abs(local);
  float lip=smoothstep(.449,.5,min(max(q.x,q.y),max(q.z,min(q.x,q.y))));
  float scar=smoothstep(.63,.87,wear*brush+.35*pits);
  float metal=clamp(length(c)*2.7,0.,1.);
  float pass=flyLight.y*exp(-.65*abs(surface.x-flyLight.x));
  vec3 bounce=vec3(.03,.19,.26)*exp(-2.*abs(surface.y+1.2)-abs(surface.x));
  float light=max(0.,dot(N,sunward));
  vec3 steel=c*(.45+wear*.4+brush*.32+.45*light);
  steel+=metal*(vec3(.53,.39,.24)*(lip*(.32+scar)+.14*scar)
    +vec3(1.,.55,.23)*light*light*.34+vec3(.32,.65,.87)*pow(max(0.,R.y),9.)*.36);
  steel+=bounce*(.24+.48*abs(N.z))+flyTint*.49*pass*(.11+.64*metal);
  c=mix(steel*.56,c*(.51+.12*pow(max(0.,dot(N,V)),2.)),glow);
  #endif
  #ifdef ROOM
  float lamp=length((point-vec3(-1.89,2.,1.54))*vec3(.91,1.06,1.));
  float hearth=length(point-vec3(3.46,.64,-2.35));
  float flicker=.91+.062*sin(t*4.)+.03*sin(t*11.);
  float grain=texture2D(field,(point.xz+point.y)*vec2(.56,3.72)).g;
  vec3 sunbeam=vec3(1.,.63,.30)*1.55*exp(-.44*length(point-vec3(-3.,2.5,-3.5)));
  c*=vec3(.59,.47,.52)+sunbeam+vec3(1.,.51,.22)*flicker*3.3*exp(-hearth*.72)
    +vec3(1.,.81,.4)*2.25*exp(-lamp*.72);
  c*=.82+grain*.36;
  #endif
  gl_FragColor=vec4(mix(c,fog,a),1.);
}`

export function batch(w,parent=w.scene) {
  const groups=new Map(), dummy=new T.Object3D()
  function put(type,c,x,y,z,a,b,h,rx=0,ry=0,rz=0,lit=false) {
    const key=type+(lit?'+':'')
    if(!groups.has(key))groups.set(key,{type,lit,items:[]})
    dummy.position.set(x,y,z)
    dummy.rotation.set(rx,ry,rz)
    dummy.scale.set(a,b,h)
    dummy.updateMatrix()
    groups.get(key).items.push([dummy.matrix.clone(),new T.Color(c).convertLinearToSRGB()])
  }
  return {
    box:(...args)=>put('box',...args),
    ball:(...args)=>put('ball',...args),
    cone:(...args)=>put('cone',...args),
    tube:(...args)=>put('tube',...args),
    finish(){
      for(const {type,lit,items} of groups.values()){
        const geo=type==='ball'?new T.IcosahedronGeometry(.5,1):
          type==='cone'?new T.ConeGeometry(.5,1,8):type==='tube'?new T.CylinderGeometry(.5,.5,1,12):new T.BoxGeometry()
        const lighting='const float glow='+(lit?'1.;':'0.;')
        const mat=new T.ShaderMaterial({
          uniforms:w.u, defines:w.room?{ROOM:1}:w.inBridge?{BRIDGE:1}:{},
          vertexShader:uniforms+lighting+vertex,
          fragmentShader:uniforms+lighting+'uniform sampler2D field;\n'+fragment
        })
        const obj=new T.InstancedMesh(geo,mat,items.length)
        items.forEach(([m,c],i)=>{obj.setMatrixAt(i,m);obj.setColorAt(i,c)})
        parent.add(obj)
      }
      groups.clear()
    }
  }
}
export function group(parent,x,y,z) {
  const root=new T.Group()
  root.position.set(x,y,z)
  parent.add(root)
  return root
}

// World-space billboards. One draw call per effect, no per-particle JS on a frame.
export function sparks(w,count,seed,position,colour,options={}) {
  const rand=random(seed), attr=[]
  for(let i=0;i<count;i++)attr.push(rand(),rand(),rand())
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(attr,3))
  const vertexShader=uniforms+`
    varying vec4 tint;
    varying vec3 seed;
    void main(){
      seed=position;
      vec3 p=position;
      float scale=1.;
      tint=vec4(1.);
      ${position}
      vec4 v=viewMatrix*modelMatrix*vec4(p,1.);
      gl_PointSize=clamp(scale*resolution.y*projectionMatrix[1][1]/max(.1,-2.*v.z),1.,1024.);
      gl_Position=projectionMatrix*v;
    }`
  const fragmentShader=uniforms+`
    varying vec4 tint;
    varying vec3 seed;
    void main(){
      vec2 q=gl_PointCoord*2.-1.;
      float r=dot(q,q);
      ${colour}
    }`
  const mat=new T.ShaderMaterial({uniforms:w.u,vertexShader,fragmentShader,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,...options})
  const points=new T.Points(geo,mat)
  points.frustumCulled=false
  w.scene.add(points)
  return points
}
