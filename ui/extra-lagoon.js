import * as T from './extra-three.js'
import { random } from './extra-field.js'
import { batch, group, mesh, sky, sparks, uniforms } from './extra-space.js'

const currents=`
float caustic(vec2 p){
  p*=.48;
  float a=fb(p+vec2(t*.036,.0));
  float b=fb(p*1.33+vec2(.0,t*.034));
  return falloff(49.*(a+b-.93))+.35*falloff(66.*(a-b-.12));
}
vec3 sky(vec3 ray){
  vec2 p=ray.xy/max(.25,-ray.z);
  vec3 c=mix(vec3(.004,.126,.266),vec3(.038,.63,.73),smoothstep(-.45,.47,p.y));
  float light=exp(-length(p-vec2(-.32,.52))*2.77);
  float q=(p.x+.28)/(1.3-p.y);
  float shaft=fb(vec2(q*1.57+t*.013,.5))+.48*fb(vec2(q*6.-t*.009,.54));
  c+=vec3(.42,.97,.91)*light*(.49+shaft*.38);
  c+=vec3(.25,.65,.76)*smoothstep(.54,1.2,shaft)*smoothstep(-.56,.68,p.y);
  vec2 v=ray.xz/max(.14,ray.y);
  float ripple=caustic(v*1.87);
  c+=vec3(.31,.48,.51)*ripple*smoothstep(.18,.5,ray.y);
  return c;
}
`
const seabed=`
varying vec3 world;
void main(){
  vec2 p=world.xz;
  float v=sin(p.y*8.+fb(p*.13)*16.+.82*sin(p.x*2.6));
  float sand=.48+.22*fb(.36*p)+.064*grain(p*125.)+.045*v;
  float light=caustic(p*.72)*.25;
  float edge=smoothstep(1.4,7.,abs(p.x));
  vec3 colour=vec3(.42,.84,.85)*(sand+light)*(.93-.63*edge);
  gl_FragColor=vec4(mix(colour,vec3(.013,.292,.465),smoothstep(1.,19.,-p.y)),1.);
}`

function reef(w,rand){
  const b=batch(w)
  const reds=['#ff7f55','#fc4055','#f7c250','#b6519d','#fa6bbc','#fe826d']
  for(const dir of [-1,1]) for(let i=0;i<32;i++){
    const z=rand()*19.-14.,x=dir*(2.8+rand()*4.-.17*z)
    const y=.17+rand()*.97
    b.ball(rand()<.5?'#156979':'#23526b',x,0,z,2.8,y*1.98,2.41)
    const ink=reds[Math.floor(rand()*reds.length)]
    for(let j=0;j<8;j++){
      const angle=j*.79, r=.16+rand()*.51
      const h=.43+rand()*.79
      const dx=r*Math.cos(angle), dz=r*Math.sin(angle)
      if(i%3===0){
        b.tube(ink,x+dx,y-.14+h*.43,z+dz,.235,h,.235,.14,0,-.18*dx)
        b.tube('#47245e',x+dx+dx*.08,y-.14+h*.93,z+dz+.07*h,.16,.016,.16,.14,0,-.18*dx)
      } else if(i%3===1){
        b.ball(j%2?'#22ad88':'#5fb288',x+dx,y+.38,z+dz,.19,h*1.63,.17,.37*dz,angle,.52*dx)
      } else {
        const a=rand()*.93-.45
        b.tube(ink,x+dx,y+h*.31,z+dz,.087,h,.087,0,0,a)
        b.ball(ink,x+dx-h*.49*Math.sin(a),y+h*.31+h*.49*Math.cos(a),z+dz,.13,.19,.13)
        b.tube(ink,x+dx+.12,y+.44*h,z+dz,.071,.41,.071,0,0,-.78)
        b.tube(ink,x+dx-.12,y+.35*h,z+dz,.076,.46,.076,0,0,.72)
      }
    }
  }
  for(let i=0;i<320;i++){
    const side=i%2?1:-1
    const r=.19+.79*rand()
    const z=rand()*21.-14.
    const x=side*(2.+rand()*4.-.2*z)
    b.ball(rand()<.5?'#26909a':'#14687c',x,.08,z,r+.13,r*.71,r)
    if(i%3===0) b.cone('#439375',x+.15,.09+r*.45,z,.125,r*1.21,.139,0,0,rand()-.5)
  }
  b.finish()
}

// Instance a tapered body, split tail, dorsal fin and eyes together so the tail
// follows the advancing school without any per-fish draw calls or JS updates.
function shoal(w,rand){
  const attr=[],part=[]
  function add(geo,kind,x,y,z,sx,sy,sz) {
    const a=geo.index?geo.toNonIndexed():geo
    const p=a.attributes.position
    for(let i=0;i<p.count;i++){
      attr.push(x+p.getX(i)*sx,y+p.getY(i)*sy,z+p.getZ(i)*sz)
      part.push(kind)
    }
    a.dispose()
    if(a!==geo)geo.dispose()
  }
  add(new T.SphereGeometry(1,18,10),0,.03,0,0,.39,.19,.097)
  for(const dir of [-1,1]) {
    add(new T.SphereGeometry(1,7,5),1,.255,.05,.077*dir,.035,.035,.021)
    const fin=new T.ConeGeometry(.14,.34,5)
    fin.rotateZ(-Math.PI*.5+dir*.18)
    add(fin,2,-.425,.066*dir,0,1.,.91,.21)
  }
  add(new T.ConeGeometry(.12,.21,5),2,-.063,.16,0,1.,1.,.24)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(attr,3))
  geo.setAttribute('part',new T.Float32BufferAttribute(part,1))
  const mat=new T.ShaderMaterial({
    uniforms:w.u, side:T.DoubleSide,
    vertexShader:uniforms+`
      attribute float part;
      varying vec3 tint;
      void main(){
        float group=floor(float(gl_InstanceID)/17.);
        vec3 seed=instanceMatrix[3].xyz;
        float a=t*(.146-.023*group)+group*2.47+seed.x*.72-.82;
        vec3 p=position;
        p.z+=.13*sin(a*37.+p.x*6.)*max(0.,.21-p.x);
        p.y+=.016*sin(t*5.+seed.z);
        float scale=.49+seed.y*.72;
        p*=scale;
        vec2 dir=normalize(vec2(7.9*cos(a),-1.92*sin(a)));
        p.xz=mat2(dir.x,dir.y,-dir.y,dir.x)*p.xz;
        vec3 centre=vec3(7.9*sin(a),1.43+.98*group+.25*cos(a*3.5+seed.z*7.),-2.9-group*2.82+1.92*cos(a));
        p+=centre+(seed-.5)*vec3(1.75,1.66,2.1);
        float stripe=smoothstep(.66,.78,sin(position.x*26.+position.y*3.));
        tint=mix(instanceColor,vec3(.98,.96,.78),stripe);
        if(part>.5)tint=part>1.5?instanceColor*1.18:vec3(.013,.045,.12);
        tint*=.79+position.y*1.62;
        tint=mix(tint,vec3(.01,.38,.54),smoothstep(3.,28.,length(p-cameraPosition)));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:'varying vec3 tint; void main(){gl_FragColor=vec4(tint,1.);}'
  })
  const school=new T.InstancedMesh(geo,mat,51)
  const inks=[new T.Color(1,.32,.015),new T.Color(1,.86,.19),new T.Color(.2,.77,1.)]
  for(let i=0;i<51;i++){
    school.setMatrixAt(i,new T.Matrix4().makeTranslation(rand(),rand(),rand()))
    school.setColorAt(i,inks[Math.floor(i/17)])
  }
  school.frustumCulled=false
  w.scene.add(school)
}

function turtle(w){
  const body=group(w.scene,0,2.8,0)
  const b=batch(w,body)
  b.ball('#8aac75',0,0,0,1.8,.54,1.31)
  b.ball('#367955',0,.105,0,1.82,.68,1.29)
  b.ball('#bfd19a',.93,.015,0,.61,.41,.45)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    b.ball('#59855b',.66*Math.cos(a),.26,.47*Math.sin(a),.38,.163,.33)
  }
  b.ball('#778c43',.07,.345,0,1.01,.232,.75)
  for(let i=0;i<7;i++) b.ball('#b4b66b',-.61+i*.21,.16,.62-.38*Math.abs(i-3)/3,.16,.135,.12)
  const wings=[]
  for(const dir of [-1,1]){
    b.ball('#071e29',1.08,.083,dir*.18,.102,.09,.075)
    b.ball('#658956',-.75,-.092,dir*.46,.32,.12,.56,0,-dir*.63,0)
    const fin=group(body,.44,0,dir*.39)
    const blade=batch(w,fin)
    blade.ball('#85aa6d',-.23,-.024,dir*.43,.47,.14,1.24,0,-dir*.61,0)
    blade.finish()
    wings.push(fin)
  }
  b.finish()
  return t=>{
    const phase=t*.118-.93
    body.position.set(3.96*Math.sin(phase),3.60+.27*Math.sin(t*.31),.12+1.05*Math.cos(phase))
    body.rotation.y=Math.atan2(1.05*Math.sin(phase),3.96*Math.cos(phase))-.14
    body.rotation.z=.085*Math.cos(t*.31)
    body.rotation.x=.28+.1*Math.sin(t*.46)
    wings[0].rotation.x=.22+.44*Math.sin(t*1.57)
    wings[1].rotation.x=-wings[0].rotation.x
  }
}

export function lagoon(w){
  w.camera.position.set(0,2.62,8)
  w.target.set(0,2.38,-6)
  w.u.fog.value.set(.005,.33,.52)
  w.u.mist.value=.046
  sky(w,currents)
  const g=new T.PlaneGeometry(94,64,110,92)
  g.rotateX(-Math.PI/2)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++)p.setY(i,.09*Math.cos(p.getX(i)*1.82)+.12*Math.sin(p.getZ(i)*1.74))
  mesh(w,g,currents+seabed)
  const rand=random(9221)
  reef(w,rand)
  shoal(w,rand)
  sparks(w,1270,742,`
    p=vec3((seed.x-.5)*23.+.14*sin(t*.75+seed.z*241.),fract(seed.y+t*.021)*10.,7.-seed.z*21.);
    scale=.009+.024*seed.y;
    tint=vec4(.45,.93,1.,.53*seed.z+.11);
  `,'gl_FragColor=tint*vec4(1.,1.,1.,max(0.,1.-r));')
  return turtle(w)
}
