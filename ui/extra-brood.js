import * as T from './extra-three.js'
import { group, mesh } from './extra-space.js'
import { textures, character, pivot } from './extra-crew.js'
import * as mantle from './extra-mantle.js'

const maps=await textures(mantle)

const skin=`
varying vec3 point, n, dye, pattern;
uniform vec2 flyLight,course;
uniform vec3 flyTint;
void main(){
  vec3 v=normalize(cameraPosition-point);
  vec3 N=normalize(n);
  float edge=1.-max(0.,dot(N,v));
  float back=max(0.,dot(N,normalize(vec3(.27+course.x*4.,.8,-.64))));
  float key=max(0.,dot(N,normalize(vec3(-sign(point.x),.7,.32))));
  vec2 uv=pattern.xy+.38*pattern.z;
  float sheen=fb(uv*6.);
  sheen=.56+sheen*.19;
  vec3 c=dye*(.24+.54*back+.52*key+.21*sheen);
  float rim=edge*edge;
  c+=vec3(.13,.58,.71)*rim*(.36+key);
  c+=vec3(1.,.54,.2)*back*(rim+.14);
  vec3 refl=reflect(-v,N);
  c+=vec3(.56,.88,1.)*pow(max(0.,dot(refl,normalize(vec3(.4,.7,.64)))),37.)*sheen;
  c+=vec3(.12,.48,.6)*pow(max(0.,-refl.y),9.)*.48;
  float fleck=grain(uv*612.);
  if(dye.g<.31 && dye.r<.31){
    float cloth=.7+.43*fleck+.45*fb(uv*3.);
    c=dye*(.44+.48*key+.31*back)*cloth;
    c+=vec3(.24,.44,.54)*rim*(.48+key)+vec3(.52,.26,.13)*back*back;
    c+=vec3(.16,.22,.28)*pow(max(0.,refl.y),5.)*cloth;
  }
  #ifdef PAD
    float freckles=smoothstep(.55,.8,ridges(uv*3.));
    float veins=fb(uv*vec2(5.,26.));
    c*=.56+.43*veins+.36*freckles;
    c+=vec3(.19,.31,.36)*pow(max(0.,refl.y),15.);
    c+=vec3(.024,.07,.09)*max(0.,-N.y);
  #endif
  if(dye.r>1.5)c=dye*(.79+.13*sin(3.*t+point.y*8.));
  if(dye.g>1.)c=dye*(.54+.41*max(0.,N.y)+.18*edge);
  float flash=flyLight.y*falloff((point.x-flyLight.x)*.9);
  c+=flyTint*.84*flash*(.11+.43*edge+.17*max(0.,N.y));
  gl_FragColor=vec4(.65*c+dither(),1.);
}`
const vertex=`
attribute vec3 paint;
#ifdef PAD
uniform float lift;
#endif
varying vec3 point, n, dye, pattern;
void main(){
  vec3 p=position;
    #ifdef PAD
  p.y+=lift*smoothstep(-1.2,-.42,p.x);
  #endif
  pattern=position;
  point=(modelMatrix*vec4(p,1.)).xyz;
  n=normalMatrix*normal*mat3(viewMatrix);
  dye=paint;
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`

// Sweep a varying radius along a curve. Transport the frame through each bend.
// Each independently moving part shares a vertex buffer and a single draw.
export function sculpt(w,parent){
  const positions=[], colours=[], indices=[]
  function sweep(colour,steps,sides,path){
    const tint=new T.Color(colour).convertLinearToSRGB()
    if(colour==='#76fff9'||colour==='#ffdf66')tint.multiplyScalar(1.45)
    if(colour==='#ff309f')tint.multiplyScalar(1.65)
    let axis=new T.Vector3(1,0,0)
    for(let i=0;i<=steps;i++){
      const f=i/steps
      const [x,y,z,r,depth=r]=path(f)
      const before=path(Math.max(0,f-.001)), after=path(Math.min(1,f+.001))
      const tangent=new T.Vector3().fromArray(after).sub(new T.Vector3().fromArray(before)).normalize()
      if(Math.abs(tangent.dot(axis))>.999)axis.set(0,0,1)
      const other=new T.Vector3().crossVectors(tangent,axis).normalize()
      axis.crossVectors(other,tangent)
      const start=positions.length/3
      for(let j=0;j<sides;j++){
        const angle=j*Math.PI*2/sides
        const a=r*Math.cos(angle), b=depth*Math.sin(angle)
        const X=x+a*axis.x+b*other.x, Y=y+a*axis.y+b*other.y, Z=z+a*axis.z+b*other.z
        positions.push(X,Y,Z)
        colours.push(tint.r,tint.g,tint.b)
        const k=start+j, l=start+(j+1)%sides
        if(i)indices.push(k-sides,l-sides,k,k,l-sides,l)
      }
    }
  }
  function oval(c,x,y,z,rx,ry,rz,segments=Math.max(rx,ry,rz)<.06?5:8){
    sweep(c,segments,segments*2,f=>{
      const a=f*Math.PI
      return [x,y-ry*Math.cos(a),z,rx*Math.sin(a),rz*Math.sin(a)]
    })
  }
  function limb(c,path){
    const fine=path(.5)[3]<.034
    sweep(c,fine?12:17,fine?6:8,path)
  }
  function finish(defines={}){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('paint',new T.Float32BufferAttribute(colours,3))
    g.setIndex(indices)
    g.computeVertexNormals()
    mesh(w,g,skin,{defines},vertex,parent)
  }
  return {oval,limb,sweep,finish}
}

const mint='#76fff9'
const {sin,cos,PI}=Math

// Let the eyeball turn independently so the base of the stalk never twists.
function globe(w,root,stem,side){
  const centre=new T.Vector3(side*.198-.018,.312,.028)
  const uniforms=Object.assign(Object.create(w.u),{
    stem:{value:stem},centre:{value:centre},peek:{value:0}
  })
  const shape=new T.SphereGeometry(.0505,48,32)
  const node=mesh(w,shape,`
    uniform vec2 flyLight;
    uniform vec3 flyTint;
    varying vec3 radial,origin,spot;
    varying vec3 local;
    varying vec3 axis;
    void main(){
      vec3 N=normalize(radial), V=normalize(cameraPosition-spot);
      vec3 u=normalize(cross(vec3(0.,1.,0.),axis));
      vec3 v=cross(axis,u);
      vec2 q=vec2(dot(N,u),dot(N,v));
      float d=dot(axis,N),r=length(q);
      vec3 sun=normalize(vec3(.51,.66,-.63));
      float edge=pow(1.-abs(dot(V,N)),2.);
      float key=max(0.,dot(N,sun));
      float gleam=flyLight.y*falloff((origin.x-flyLight.x)*.79);
      float veins=fb(local.xy*1.8+local.z*.89);
      float fleck=ridges(local.xy*1.3-local.z*.47);
      vec3 skin=vec3(.029,.142,.189)*(.76+.53*N.y+.32*veins);
      skin+=vec3(.046,.15,.18)*smoothstep(.56,.87,fleck)*(.58+.42*N.y);
      skin+=vec3(.076,.23,.29)*edge+vec3(.43,.29,.19)*key*key;
      skin+=vec3(.085,.18,.24)*pow(max(0.,dot(N,normalize(vec3(.12,.9,.53)))),9.);
      skin+=vec3(.29,.45,.54)*pow(max(0.,dot(N,normalize(V+vec3(-.081,.8,-.13)))),57.)*(.55+.57*veins);
      float rim=1.-smoothstep(.018,.048,abs(d-.53));
      skin+=rim*vec3(.124,.168,.135)*(.55+.46*N.y);
      vec3 c=skin;
      if(d>.48){
        float blink=1.-smoothstep(.021,.154,abs(mod(t,5.3)-4.4));
        float seam=abs(q.y-.06+.32*q.x*q.x);
        float lid=seam-.83*(1.-blink);
        float a=atan(q.y,q.x);
        float ray=sin(65.*a+.5*sin(a*21.))*.064+.07*sin(106.*a+7.*r);
        vec3 iris=mix(vec3(.73,.32,.076),vec3(1.,.82,.33),.56-.61*q.y);
        iris*=.81+ray-.26*q.y+.13*sin(21.*r);
        iris*=1.-.9*smoothstep(.68,.84,r);
        vec3 pupil=vec3(.012,.024,.056)+vec3(.024,.11,.18)*smoothstep(.1,.58,-q.y);
        vec3 ball=mix(pupil,iris,smoothstep(.444,.478,r));
        ball+=vec3(.15,.25,.35)*smoothstep(.14,.67,q.y+.46*q.x*q.x);
        vec3 glint=normalize(V+normalize(vec3(-.28,.68,.71)));
        ball+=vec3(.94,.97,1.)*pow(max(0.,dot(N,glint)),105.);
        ball+=vec3(.45,.78,.92)*exp(-sq(length(q-vec2(.28,-.21))*18.));
        ball*=.42+.58*smoothstep(-.15,.02,-lid);
        skin*=mix(1.,smoothstep(.008,.043,seam),blink);
        c=mix(skin,ball,smoothstep(.54,.62,d)*(1.-smoothstep(-.04,.008,lid)));
      }
      c+=flyTint*gleam*(.046+.124*edge);
      gl_FragColor=vec4(.9*c+dither(),1.);
    }`,{uniforms},`
    uniform mat4 stem;
    uniform vec3 centre;
    uniform float peek;
    varying vec3 radial,origin,spot;
    varying vec3 local;
    varying vec3 axis;
    void main(){
      mat4 pose=modelMatrix*stem;
      origin=(pose*vec4(centre,1.)).xyz;
      spot=(pose*vec4(centre+position,1.)).xyz;
      radial=spot-origin;
      local=normal;
      vec3 toUs=normalize(cameraPosition-origin);
      float yaw=mix(2.37+.104*sin(.69*t)+.059*cos(1.5*t),atan(toUs.x,toUs.z),peek);
      float pitch=mix(.21+.064*sin(t*1.23),asin(toUs.y),peek);
      axis=vec3(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch));
      gl_Position=projectionMatrix*viewMatrix*vec4(spot,1.);
    }`,root)
  node.frustumCulled=false
  return uniforms.peek
}

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
function peekAt(t){
  // Irregular intervals and a shorter second glance, between cargo passes.
  const cycle=t%54
  const start=cycle<17?11.6:cycle<35?26.9:48.25
  const u=cycle-start
  const pause=start===26.9?.66:1.03
  return smooth(u/.55)*smooth((.55+pause+.76-u)/.76)
}

export function pilot(w,cabin){
  const root=group(cabin,-1.56,-.90,2.25)
  root.scale.set(1.96,2.05,1.88)
  const bones=character(w,root,mantle,maps,1,true)
  const curl=pivot(bones[5],new T.Vector3(-.24,-.085,0))
  const motion=[-1,1].map((s,j)=>{
    const eye=pivot(bones[1+j],new T.Vector3(s*.16,.19,0))
    const peek=globe(w,root,bones[1+j],s)
    const gills=pivot(bones[3+j],new T.Vector3(s*.17,.14,0))
    return t=>{
      peek.value=peekAt(t-.105*(1-j))
      const follow=peekAt(t-.12-.105*(1-j))
      const facing=.64+.095*sin(t*.57)-.17*(1-j)-.5*follow
      eye(bones[0],.085*sin(t*.76+j)-.16*facing-.08*follow,.29+facing+.12*sin(t*.81+.4*j),s*(.1*cos(t*1.6+j)-.1*follow))
      gills(bones[0],.1*sin(4.1*t+j),.18*sin(2.4*t),s*.056*sin(t*2.4))
    }
  })
  // Two rows of cupped pads follow the curve of the radar probe.
  function suckers(part,path,count){
    for(let j=0;j<count;j++){
      const [x,y,z,r]=path((j+.4)/count)
      for(const row of [-1,1]){
        const Y=y+row*r*.365, Z=z+.87*r
        part.oval('#d77655',x,Y,Z,r*.23,r*.28,r*.155,5)
        part.oval('#732d29',x,Y,Z+.105*r,r*.142,r*.151,r*.068,4)
      }
    }
  }
  const grip=new T.Object3D(), inverse=new T.Matrix4()
  const anchor=new T.Matrix4().makeTranslation(-.443,.018,-.056)
  const tip=group(cabin,0,0,0)
  const feeler=sculpt(w,tip)
  const probe=f=>[
    -1.64+1.254*f,-1.18+.109*sin(PI*f)-.22*f,2.41-.606*f,.102-.079*f]
  feeler.limb('#11747a',probe)
  suckers(feeler,probe,19)
  feeler.oval(mint,-.386,-1.4,1.804,.036,.032,.036,7)
  feeler.finish({PAD:1})
  return (t,{left,dashY})=>{
    tip.position.y=dashY
    motion[0](t)
    motion[1](t)
    curl(bones[0],.13*sin(t*1.6),-.27-.21*cos(t*1.49),-.18*sin(t*1.6))
    root.rotation.y=.04+.13*sin(t*.47-1)
    root.rotation.z=.043*sin(t*.79-1)
    root.position.y=-.605+.04*sin(1.3*t-1)
    root.updateMatrix()
    // Hold the hook on the moving stick in the swaying pilot's local space.
    inverse.copy(root.matrix).invert()
    grip.position.copy(left).applyMatrix4(inverse)
    grip.rotation.set(-.95,0,0)
    grip.updateMatrix()
    bones[6].multiplyMatrices(grip.matrix,anchor)
  }
}
