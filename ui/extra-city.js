import * as T from './extra-three.js'
import { random } from './extra-field.js'
import { group, batch, mesh, sky, sparks } from './extra-space.js'

const facade = `
  varying vec3 local,world,tint;
  varying vec2 panes;
  void main(){
    vec2 q=fract(panes);
    vec2 tile=floor(panes);
    float seed=hash(tile+floor(world.y*.001));
    float lit=step(.62,seed)*(.18+seed*.53);
    float glass=step(.13,q.x)*step(q.x,.92)*step(.29,q.y)*step(q.y,.97);
    vec3 c=vec3(.021,.035,.093)+vec3(.13,.062,.21)*glass*.35;
    c+=tint*glass*lit*mix(.33,.95,step(.34,hash(vec2(tile.x,0.))));
    c+=tint*.4*step(.984,q.y)*step(.65,hash(vec2(2.,tile.y)));
    float side=step(.497,abs(local.x));
    c+=vec3(.022,.026,.087)*side;
    c+=vec3(.13,.012,.19)*exp(-abs(world.y)*.28);
    float haze=1.-exp(-length(cameraPosition-world)*.026);
    gl_FragColor=vec4(mix(c,vec3(.15,.11,.36),haze),1.);
  }`
const towerVertex=`
  varying vec3 world,local,tint;
  varying vec2 panes;
  void main(){
    local=position;
    panes=uv*vec2(floor(length(instanceMatrix[0].xyz)*1.27),floor(length(instanceMatrix[1].xyz)*.91));
    vec4 p=instanceMatrix*vec4(position,1.);
    world=p.xyz; tint=instanceColor;
    if(p.y<0.){
      p.x+=.17*sin(p.z*2.1+t*2.)+.059*sin(p.z*7.+t);
      tint*=.61;
    }
    gl_Position=projectionMatrix*viewMatrix*p;
  }`

function towers(w,rand) {
  const boxes=[], matrix=new T.Matrix4()
  const palette=[0x3ef2ff,0xd460ff,0x547dff,0xff417f,0xffae49,0x2db7ff]
  for(const side of [-1,1])for(let i=0;i<29;i++){
    const depth=5.+rand()*4, z=5.-i*6.2
    const h=7.+rand()*24.
    const x=side*(9.6+rand()*2.2)
    const c=new T.Color(palette[i%palette.length]).convertLinearToSRGB()
    boxes.push([x,h/2,z,9,h,depth,c],[x,-h/2,z,9,h,depth,c])
    boxes.push([side*(16.+rand()*9.),24.,z-5.,9.,31.+rand()*52.,8.,c])
  }
  for(let i=0;i<17;i++)boxes.push([rand()*26.-13.,12.,-76.-rand()*12,4.,19.+rand()*40.,7.,new T.Color(.22,.7,.82)])
  const block=mesh(w,new T.BoxGeometry(),facade,{},towerVertex)
  w.scene.remove(block)
  const buildings=new T.InstancedMesh(block.geometry,block.material,boxes.length)
  boxes.forEach(([x,y,z,width,height,depth,c],i)=>{
    buildings.setMatrixAt(i,matrix.makeScale(width,height,depth).setPosition(x,y,z))
    buildings.setColorAt(i,c)
  })
  w.scene.add(buildings)
}

function signs(w,rand,b) {
  const image=document.createElement('canvas')
  image.width=1024;image.height=1024
  const ctx=image.getContext('2d')
  const names=['HOTEL','NOVA','KARA','LUNA','METRO','RION','AERO','PIXEL']
  const colours=['#fe528b','#19f4ff','#ff8852','#ff408b','#5bdbff','#ff67e6','#51f6ec','#c497ff']
  for(let i=0;i<8;i++){
    const x=i*128+64
    ctx.fillStyle='#0b0a26'
    ctx.fillRect(x-64,0,128,1024)
    ctx.strokeStyle=ctx.fillStyle=ctx.shadowColor=colours[i]
    ctx.lineWidth=5;ctx.shadowBlur=12
    ctx.strokeRect(x-57,8,114,1008)
    ctx.beginPath()
    ctx.arc(x,90,31,0,Math.PI*2)
    ctx.stroke()
    ctx.font='bold 85px sans-serif';ctx.textAlign='center'
    for(let j=0;j<names[i].length;j++){
      ctx.fillText(names[i][j],x,247+j*136)
    }
    for(let y=0;y<4;y++)ctx.fillRect(x-35,891+23*y,70,6)
  }
  const atlas=new T.CanvasTexture(image)
  w.u.signage={value:atlas}
  const positions=[],uvs=[]
  for(const dir of [-1,1])for(let i=0;i<14;i++){
    const z=.85-5.9*i+(dir===1?-1.25:0.)
    const x=(4.8+rand()*.52)*dir, width=.81+rand()*.53
    const h=5.4+rand()*2.3, bottom=2.63+rand()*1.9
    const index=(i*3+(dir===1?1:0))%8
    b.box('#141634',x,bottom+h*.5,z-.12,width+.12,h+.13,.24)
    b.box('#383561',x+dir,bottom+.35,z,1.68,.083,.083)
    for(const reflect of [1,-1]){
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        positions.push(x+width*(u-.5),reflect*(bottom+v*h),z+.01)
        uvs.push((index+u*.98+.01)/8,v)
      }
    }
    b.box(colours[index],dir*5.68,2.64,z,width*1.43,.042,4.,0,0,0,true)

  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
  mesh(w,g,`
    varying vec2 vUv;
    varying vec3 world;
    uniform sampler2D signage;
    void main(){
      vec3 c=texture2D(signage,vUv).rgb;
      float light=.85+.15*smoothstep(.015,.08,hash(vec2(floor(t*6.),floor(vUv.x*8.))));
      gl_FragColor=vec4(c*light,1.);
    }`,{side:T.DoubleSide})
}

const asphalt=`
  varying vec3 world;
  void main(){
    vec2 p=world.xz;
    float rough=fb(p*vec2(2.,4.))+grain(p*129.)*.28;
    vec2 uv=p*3.;
    float r=length(fract(uv)-.5);
    float age=fract(t*1.23+hash(floor(uv)));
    float drop=falloff((r-age*.47)*57.)*(1.-age)*.16;
    float lines=(1.-smoothstep(.055,.067,abs(abs(p.x)-3.74)))+.7*(1.-smoothstep(.043,.056,abs(p.x)))*step(.44,fract(p.y*.26));
    float shine=grain(vec2(p.x*2.,p.y*22.));
    vec3 ink=mix(vec3(.98,.02,.39),vec3(.04,.77,1.),smoothstep(-1.,1.,p.x));
    vec3 c=vec3(.017,.022,.09)+.26*lines+.23*rough*ink+drop+
      ink*pow(shine,2.)*(.14+.26*abs(sin(p.x*1.2)));
    if(abs(p.x)>4.1)c+=vec3(.044,.049,.084)*step(.025,fract(p.x))*step(.037,fract(p.y));
    gl_FragColor=vec4(c,smoothstep(.27,1.3,rough)*.57+.39);
  }`

function traffic(w,dir){
  const car=group(w.scene,-dir*1.86,.03,0)
  const b=batch(w,car)
  b.box('#22223f',0,.51,0,1.86,.58,3.93)
  b.box('#151a3a',0,.95,.19,1.62,.61,2.53)
  b.box('#43346a',0,1.23,.28,1.56,.09,2.3)
  for(const side of [-1,1]){
    b.box('#df2868',side*.57,.64,-1.99,.59,.12,.051,0,0,0,true)
    b.box('#6fe0ff',side*.57,.57,1.99,.57,.14,.05,0,0,0,true)
    b.box('#237bdd',side*.92,.68,0,.026,.045,3.9,0,0,0,true)
    for(const z of [-1.19,1.18])b.tube('#10112c',side*.91,.34,z,.66,.19,.66,0,0,Math.PI/2)
  }
  b.finish()
  car.rotation.y=dir<0?Math.PI:0
  const reflection=car.clone()
  reflection.scale.y=-1
  w.scene.add(reflection)
  return t=>{car.position.z=reflection.position.z=dir>0?((t*3.6+24)%86)-70:16-(t*3.2+12)%86}
}

export function city(w){
  w.camera.position.set(.48,1.68,8)
  w.target.set(-.35,3.94,-18)
  w.u.mist.value=.011
  w.u.fog.value.set(.16,.13,.37)
  const rand=random(2324)
  sky(w,'vec3 sky(vec3 d){return mix(vec3(.61,.32,.81),vec3(.042,.023,.19),smoothstep(.0,.54,d.y));}')
  const street=batch(w)
  towers(w,rand)
  signs(w,rand,street)
  for(const side of [-1,1])for(let i=0;i<11;i++){
    const z=3.-i*6.
    street.tube('#20233f',side*4.33,2.18,z,.087,4.4,.087)
    street.box('#4e4379',side*3.94,4.38,z,.86,.075,.1)
    street.box('#9bd6ff',side*3.6,4.29,z,.66,.11,.31,0,0,0,true)
    street.tube('#232340',side*4.04,.31,z-2.4,.15,.65,.15)
    street.tube('#f98b52',side*4.04,.56,z-2.4,.17,.081,.17,0,0,0,true)
  }
  street.box('#111133',0,5.8,-32,14,1.22,3)
  street.box('#328bc8',0,5.29,-30.41,13,.07,.06,0,0,0,true)
  street.finish()
  const plane=new T.PlaneGeometry(44,150)
  plane.rotateX(-Math.PI/2)
  plane.translate(0,0,-56)
  mesh(w,plane,asphalt,{transparent:true,depthWrite:false}).renderOrder=-5
  sparks(w,65,139,`
    float age=fract(seed.x+t*.24);
    p=vec3(-3.7+age*.62+seed.y*.6,age*3.1,seed.z-1.);
    scale=.7+1.7*age;
    tint=vec4(.53,.22,.56,.06*(1.-age));
  `,'gl_FragColor=tint*vec4(1.,1.,1.,exp(-r*4.));')
  const rain=sparks(w,4900,132,`
    float age=fract(seed.y-t*(.68+.41*seed.z));
    p=vec3((seed.x-.5)*27.+age*1.26,age*12.,7.85-31.*seed.z);
    scale=.31;
    tint=vec4(.69,.77,1.,.18+.52*seed.y);
  `,`float width=max(.023,fwidth(q.x)*.93);
     gl_FragColor=tint*vec4(1.,1.,1.,(1.-smoothstep(.0,width,abs(q.x+.113*q.y)))*(1.-abs(q.y)));`)
  const mist=sparks(w,18,142,`
    float dir=gl_VertexID%2==0?1.:-1.;
    p=vec3(3.62*dir,4.24,3.46-float(gl_VertexID/2)*6.);
    scale=3.6;
    tint=vec4(.45,.72,1.,.47);
  `,'gl_FragColor=tint*vec4(1.,1.,1.,exp(-7.*r)+1.9*exp(-r*80.));')
  mist.renderOrder=1
  sparks(w,24,111,`
    float dir=gl_VertexID%2==0?1.:-1.;
    p=vec3(4.69*dir,5.,1.98-float(gl_VertexID/2)*5.9);
    tint=vec4(mix(vec3(1.,.014,.42),vec3(.009,.62,1.),.5+.5*dir),.22);
    scale=9.;
  `,'gl_FragColor=tint*vec4(1.,1.,1.,exp(-5.*r));')
  sparks(w,4,12,`
    bool front=gl_VertexID<2;
    float dir=front?1.:-1.;
    float x=(gl_VertexID%2==0?.57:-.57)-1.86*dir;
    float z=front?mod(t*3.6+24.,86.)-70.:16.-mod(t*3.2+12.,86.);
    p=vec3(x,.64,z+2.07);
    tint=vec4(front?vec3(.41,.81,1.):vec3(1.,.035,.12),.85);
    scale=3.;
  `,'gl_FragColor=tint*vec4(1.,1.,1.,exp(-7.*r)+1.6*exp(-r*54.));')
  const drops=sparks(w,124,914,`
    float age=fract(t*(.018+seed.y*.061)+seed.z);
    p=vec3((seed.x-.5)*1.65,2.21-age*1.11,7.)+vec3(.449,0.,0.);
    float cycle=smoothstep(.0,.08,age)*(1.-smoothstep(.68,1.,age));
    scale=.007+.024*seed.y;
    tint=vec4(.73,.88,1.,.44*cycle);
  `,`float lens=length(q*vec2(1.35,.97));
    float edge=1.-smoothstep(.07,.31,abs(lens-.72));
    gl_FragColor=tint*vec4(1.,1.,1.,edge*max(0.,q.y+.19)+.55*exp(-18.*dot(q+.34,q+.34)));`)
  drops.renderOrder=3
  w.rain=[rain,drops]
  const a=traffic(w,1), b=traffic(w,-1)
  return t=>{a(t);b(t)}
}
