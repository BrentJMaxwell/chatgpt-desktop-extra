import * as T from './extra-three.js'
import { sky, stars, mesh, sparks } from './extra-space.js'

// The primary image is a tilted annulus in front of and behind the shadow.
// Approximate the lensed secondary images in angular coordinates around the same centre.
const plasma = `
vec3 fire(float heat){
  return vec3(1.48,.29,.045)*heat+vec3(.33,1.,.36)*pow(heat,2.)+vec3(.32,.4,1.18)*pow(heat,4.);
}
float filaments(float r, float angle) {
  float a=angle-t*(.056+.095/(r+.45))+r*.37;
  vec2 p=vec2(sin(a),cos(a));
  float band=fb(vec2(r*3.,.45+p.x*.045));
  float bodies=fb(p*.46+vec2(.4*r,r));
  float lines=grain(vec2(r*620.,p.y*3.+18.));
  return max(0.,.32+.7*band+.55*(bodies-.5)+.25*(lines-.5));
}
`

const lens = `
vec3 sky(vec3 ray){
  vec3 toCentre=normalize(-cameraPosition);
  vec3 right=normalize(cross(toCentre,vec3(0.,1.,0.)));
  vec3 up=cross(right,toCentre);
  vec2 screen=vec2(dot(ray,right),dot(ray,up))/dot(ray,toCentre);
  float size=1.59/sqrt(dot(cameraPosition,cameraPosition)-1.59*1.59);
  vec2 p=screen/size;
  float r=max(.0001,length(p));
  vec2 lensed=screen*(1.-1.65/(r*r));
  vec3 d=normalize(toCentre+right*lensed.x+up*lensed.y);
  vec3 c=cosmos(d)*vec3(1.,.87,1.21);
  float halo=abs(r-1.);
  c+=vec3(.84,.15,.026)*.32*exp(-1.6*halo);
  if (r<2.85) {
    float phi=atan(p.y,p.x);
    float y=p.y-.14*p.x;
    float h=length(vec2(p.x*.79,y-.17))-.954;
    float under=length(vec2(p.x*.92,y+.035))-1.04;
    float top=exp(-4.2*max(0.,h))*smoothstep(-.014,.035,h)*smoothstep(-.13,.47,y);
    float low=exp(-15.*max(0.,under))*smoothstep(-.008,.034,under)*(1.-smoothstep(-.32,.23,y));
    float arc=filaments(.51+abs(y>0.?h:under)*2.2,phi);
    float shift=1.-p.x*.18;
    c+=fire((top*1.2+low*.9)*arc*shift);
    c+=vec3(1.,.57,.18)*(.37*falloff(halo*34.)+1.7*falloff(halo*230.));
    c+=vec3(.46,.19,.05)*exp(-abs(y)*2.)*exp(-abs(h)*1.3);
  }
  return c;
}`
const disk = `
varying vec3 local,world;
void main(){
  float r=length(local.xy);
  float phi=atan(local.y,local.x);
  float extent=smoothstep(1.87,2.2,r)*(1.-smoothstep(3.1,7.9,r));
  float hot=pow(2.21/r,1.04)*extent;
  float arms=filaments(r*.43,phi);
  float front=smoothstep(-1.2,1.,world.z);
  float shift=1.-.255*cos(phi);
  float inner=exp(-9.*abs(r-2.27));
  float radiance=(hot*(.29+arms)+.24*inner)*shift;
  vec3 c=fire(radiance);
  c+=vec3(.45,.1,.03)*hot;
  gl_FragColor=vec4(c,extent*(.75+.25*front));
}`

export function singularity(w){
  const {scene,camera,target}=w
  camera.position.set(0,1.12,10)
  target.set(.25,.06,0)
  sky(w,stars+plasma+lens)
  mesh(w,new T.SphereGeometry(1.59,160,96),`
    varying vec3 world,norm;
    void main(){
      float edge=dot(normalize(cameraPosition-world),normalize(norm));
      gl_FragColor=vec4(vec3(.002,.001,.008)+vec3(.82,.32,.083)*exp(-edge*22.),1.);
    }`)
  const ring=mesh(w,new T.RingGeometry(1.78,8,160),plasma+disk,{
    side:T.DoubleSide,depthWrite:false,transparent:true,blending:T.AdditiveBlending})
  ring.rotation.order='ZXY'
  ring.rotation.set(-Math.PI/2,0,.14)
  sparks(w,900,434,`
    float radius=2.+seed.x*6.3;
    float a=seed.y*6.283+t*.65/pow(radius,1.5);
    p=vec3(radius*cos(a),(.23+seed.x*.53)*(seed.z-.5),radius*sin(a));
    p.y+=.14*p.x;
    tint=vec4(1.,.42,.11,.48*seed.z);
    scale=.026*seed.z;
  `,'gl_FragColor=tint*vec4(1.,1.,1.,max(0.,1.-r));')
}
