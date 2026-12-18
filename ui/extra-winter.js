import * as T from './extra-three.js'
import { random } from './extra-field.js'
import { mesh, sparks, batch, group } from './extra-space.js'
import { horizon, mountains } from './extra-horizon.js'
import { grove } from './extra-pines.js'

const frost = `
varying vec3 world;
void main(){
  vec2 p=world.xz;
  float shadow=smoothstep(.18,2.3,length((p-vec2(1.6,-2.1))*.55));
  float snow=fb(p*.22)*.09+fb(p*1.59)*.042;
  float path=abs(p.x-1.5*cos(p.y*.71)-.28);
  float tracks=smoothstep(.49,.51,cos(p.y*9.5+sign(p.x-1.5*cos(p.y*.71)-.28)*1.5));
  snow-=.07*exp(-sq((path-.19)*11.))*tracks;
  float dark=1.-.47*smoothstep(2.6,6.4,abs(p.x));
  float shade=1.-.52*exp(-2.*length(vec2(max(0.,abs(p.x-1.64)-2.04),max(0.,abs(p.y+2.43)-1.78))));
  vec3 c=vec3(.35,.50,.81)*(.67+snow)*dark*(.38+.62*shadow)*shade;
  c+=vec3(1.,.42,.079)*(.79+.042*sin(t*2.))*exp(-length((p-vec2(1.67,-.71))*vec2(.66,.91)));
  c=mix(c,vec3(.31,.34,.57),smoothstep(4.,26.,-world.z));
  gl_FragColor=vec4(c+dither(),1.);
}`

function cabin(w){
  const house=group(w.scene,1.7,.02,-2.4)
  house.rotation.y=-.25
  const b=batch(w,house)
  for(let i=0;i<17;i++){
    const span=i<10?3.9:(17-i)*.53
    const log=i%2?'#794435':'#66362f'
    b.box(log,0,.14+i*.208,0,span,.212,3.22)
    if(i<10){
      for(const dir of [-1,1]){
        b.tube(log,0,.14+i*.208,dir*1.6,.211,span+.19,.211,0,0,Math.PI/2)
        b.tube('#694134',dir*1.94,.14+i*.208,0,.21,3.55,.21,Math.PI/2)
      }
    }
  }
  for(const dir of [-1,1]){
    b.box('#301e2d',dir*1.11,2.86,0,2.97,.2,4.16,0,0,-dir*.67)
    b.box('#a5c5fa',dir*1.11,3.03,0,3.08,.24,4.24,0,0,-dir*.67)
    b.tube('#b1cbf5',dir*2.27,2.17,0,.19,4.32,.18,Math.PI/2)
    for(let i=0;i<11;i++)
      b.ball('#a2bdec',dir*i*.219,3.83-.17*i,2.13,.39,.25,.24)
    for(const x of [-1.16,1.16]){
      const side=dir<0
      const windows=side?group(house,-2.,1.16,x*.65):group(house,x,1.16,1.712)
      if(side)windows.rotation.y=-Math.PI/2
      const frame=batch(w,windows)
      frame.box('#261822',0,0,0,.91,1.06,.13)
      for(const a of [-1,1])for(const j of [-1,1])
        frame.box(j===1?'#ffcb60':'#ff9830',a*.192,j*.221,.075,.327,.373,.03,0,0,0,true)
      frame.box('#bbd6fb',0,-.49,.094,1.03,.1,.19)
      frame.finish()
    }
  }
  b.box('#392032',0,.93,1.751,.91,1.83,.13)
  b.box('#a15632',0,.91,1.84,.69,1.67,.061)
  b.box('#ffb846',0,1.39,1.879,.48,.48,.031,0,0,0,true)
  b.box('#412031',0,2.79,1.75,.78,.81,.21)
  b.box('#ffad47',0,2.79,1.89,.61,.64,.092,0,0,0,true)
  b.box('#211321',0,2.79,1.97,.049,.7,.056)
  b.box('#211321',0,2.79,1.97,.68,.049,.056)
  b.box('#4c3039',.87,3.55,-.41,.54,1.89,.49)
  b.box('#bdd5f4',.87,4.49,-.41,.61,.099,.56)
  for(let i=0;i<3;i++)
    b.box('#6d4941',0,.06+i*.09,2.39-.22*i,1.51,.18,.37)
  b.finish()
  sparks(w,2,74,`
    float a=gl_VertexID==0?-1.:1.;
    p=vec3(1.22+1.12*a,1.16,-.52+.28*a);
    scale=3.75;
    tint=vec4(1.,.29,.032,.48+.026*sin(t*5.));
  `,'gl_FragColor=tint*vec4(1.,1.,1.,exp(-r*6.));')
  sparks(w,46,371,`
    float age=fract(seed.x+t*.096);
    p=vec3(2.65+1.76*age*age+.18*age*sin(t*.61+seed.y*5.),4.43+age*2.72,-2.5+seed.z*.42);
    scale=.34+1.45*age;
    tint=vec4(.52,.63,.82,.082*pow(1.-age,1.4));
  `,'gl_FragColor=tint*vec4(1.,1.,1.,max(0.,1.-r)*max(0.,1.-r));')
}

export function winter(w){
  w.camera.position.set(0,2.5,9.65)
  w.target.set(0,2.06,-2.)
  w.u.fog.value.set(.31,.35,.58)
  w.u.mist.value=.015
  horizon(w,'snow')
  mountains(w)
  const floor=new T.PlaneGeometry(110,70)
  floor.rotateX(-Math.PI/2)
  mesh(w,floor,frost)
  const trees=[], rand=random(493)
  for(let i=0;i<145;i++){
    const z=rand()*23.-18.
    let x=(rand()-.5)*32.
    if(z>-6. && x>-4. && x<5.8)x+=x<0?-5.1:5.8
    trees.push([x,-.12,z,1.9+rand()*6.2])
  }
  trees.push([-4.,-.08,.48,6.1],[-4.1,-.11,-.69,4.2],[5.82,-.1,1.2,6.57])
  grove(w,trees,true)
  cabin(w)
  const flakes=sparks(w,2430,273,`
    float depth=1.-seed.z;
    p=vec3((seed.x-.5)*24.+.32*sin(t*.98+seed.z*86.),
      fract(seed.y-t*(.033+.058*fract(seed.z*424.)))*11.,9.43-23.*depth);
    scale=.013+.046*fract(seed.z*441.);
    tint=vec4(.74,.85,1.,.83-depth*.51);
    tint.a*=smoothstep(.1,1.,9.65-p.z)*smoothstep(0.,.12,p.y);
  `,'gl_FragColor=tint*vec4(1.,1.,1.,1.-smoothstep(.08,.93,r));')
  w.snow=[flakes]
}
