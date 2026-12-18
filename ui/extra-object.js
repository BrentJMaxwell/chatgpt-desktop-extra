import * as T from './extra-three.js'
import { mesh, group } from './extra-space.js'

// Only typed geometry and bounded material values enter this fixed shader.
// The model cannot supply GLSL, textures, URLs or executable behaviours.
const vertex=`
attribute vec3 paint, emission;
attribute vec2 finish;
varying vec3 n, eye, colour, glow;
varying vec2 surface;
void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  n=normalMatrix*normal;
  eye=-p.xyz;
  colour=paint;
  glow=emission;
  surface=finish;
  gl_Position=projectionMatrix*p;
}`
const fragment=`
varying vec3 n, eye, colour, glow;
varying vec2 surface;
void main(){
  vec3 v=normalize(eye);
  vec3 normal=normalize(n);
  if(dot(normal,v)<0.)normal=-normal;
  vec3 light=normalize(vec3(-.64,.84,.5));
  float hemi=.4+.18*normal.y;
  float diffuse=max(dot(light,normal),0.);
  float sharp=mix(116.,12.,surface.y);
  float spec=pow(max(dot(normal,normalize(v+light)),0.),sharp);
  float rim=pow(1.-clamp(dot(normal,v),0.,1.),3.);
  vec3 r=reflect(-v,normal);
  vec3 env=mix(vec3(.22,.19,.34),vec3(.88,.94,1.),smoothstep(-.13,.43,r.y));
  env+=vec3(.94,.65,.38)*exp(-abs(r.y+.18)*17.);
  vec3 c=colour*mix(vec3(hemi+.67*diffuse),env+.24*diffuse,surface.x);
  c+=spec*mix(vec3(.68),colour,surface.x)+glow+rim*mix(vec3(.3,.45,.64),accent,.38);
  gl_FragColor=vec4(c+dither(),1.);
}`

function combine(parts){
  const geo=new T.BufferGeometry()
  const count=parts.reduce((n,p)=>n+p.positions.length/3,0)
  const attributes={position:3,normal:3,paint:3,emission:3,finish:2}
  for(const [name,size] of Object.entries(attributes))
    geo.setAttribute(name,new T.Float32BufferAttribute(count*size,size))
  const index=[]
  const a=geo.attributes
  let offset=0
  for(const {positions,normals,indices,colour,glow,metal,gloss} of parts){
    let n=normals
    if(!n){
      const part=new T.BufferGeometry()
      part.setAttribute('position',new T.Float32BufferAttribute(positions,3))
      part.setIndex(Array.from(indices))
      part.computeVertexNormals()
      n=part.attributes.normal.array
      part.dispose()
    }
    a.position.array.set(positions,offset*3)
    a.normal.array.set(n,offset*3)
    for(const i of indices)index.push(offset+i)
    for(let i=0;i<positions.length/3;i++){
      a.paint.setXYZ(offset,...colour)
      a.emission.setXYZ(offset,...glow)
      a.finish.setXY(offset,metal,gloss)
      offset++
    }
  }
  geo.setIndex(index)
  return geo
}

export function displayObject(w,parts){
  const {camera,target}=w
  const home=camera.position.clone()
  const direction=target.clone().sub(home).normalize()
  const side=new T.Vector3().crossVectors(direction,camera.up).normalize()
  const root=group(w.scene,0,0,0)
  const model=mesh(w,combine(parts),fragment,{side:T.DoubleSide},vertex,root)
  const distance=4.18
  const frame=distance*Math.tan(camera.fov*Math.PI/360)
  return (t,settings)=>{
    const x=settings.position==='left'?-.57:settings.position==='right'?.57:0
    const scale=settings.size/100*frame*Math.min(camera.aspect,1)
    root.scale.setScalar(scale)
    root.position.copy(home).addScaledVector(direction,distance)
      .addScaledVector(side,frame*x*Math.min(2,camera.aspect))
    root.position.y+=settings.height*frame/100
    const speed=settings.spin==='slow'?.118:settings.spin==='reverse'?-.118:0
    model.rotation.y=t*speed+settings.yaw*Math.PI/180
  }
}
