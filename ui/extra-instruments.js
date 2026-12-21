import * as T from './extra-three.js'
import { random } from './extra-field.js'

const PI=Math.PI

// Etch the three sets of markings once. The live traces share this texture.
export function instruments(w){
  const panel=document.createElement('canvas')
  panel.width=1536
  panel.height=512
  const ctx=panel.getContext('2d'), rand=random(574)
  ctx.fillStyle='#020913'
  ctx.fillRect(0,0,1536,512)
  for(let i=-1;i<=1;i++){
    ctx.save()
    ctx.translate(768+i*512,256)
    const lit=['#66ffbc','#ffd792','#ff9a46'][i+1]
    ctx.fillStyle=ctx.strokeStyle=lit
    ctx.shadowColor=lit
    ctx.shadowBlur=9
    if(i<1){
      for(let k=0;k<72;k++){
        ctx.fillRect(-2,-191,k%6?3:7,k%6?9:21)
        ctx.rotate(PI/36)
      }
      if(i===-1){
        ctx.lineWidth=3
        ctx.globalAlpha=.53
        for(const r of [44,86,129,171]){
          ctx.beginPath()
          ctx.arc(0,0,r,0,2*PI)
          ctx.stroke()
        }
        for(let j=0;j<6;j++){
          ctx.fillRect(-1,-167,2,334)
          ctx.rotate(PI/6)
        }
        ctx.globalAlpha=1
        for(let j=0;j<19;j++){
          ctx.rotate(2.4)
          ctx.fillRect(0,rand()*151,7,7)
        }
      }else{
        ctx.fillRect(-88,-4,57,8)
        ctx.fillRect(31,-4,57,8)
        ctx.fillRect(-6,-6,12,12)
        for(const s of [-1,1])ctx.fillRect(s*31-4,-4,8,23)
        ctx.fillRect(-8,-161,16,18)
      }
    }else{
      for(let j=0;j<6;j++){
        ctx.fillStyle=j<4?lit:'#ff5943'
        ctx.fillRect(-164+j*55,112,42,7)
        ctx.fillRect(-164+j*55,131,42,15)
      }
      for(let j=0;j<22;j++)ctx.fillRect(-166+15*j,-171,4,j%4?10:20)
    }
    ctx.restore()
  }
  w.u.scopes={value:new T.CanvasTexture(panel)}
}

// Project directly onto the remeshed convex glass so the traces follow the
// gauges at every viewing angle. Coordinates are in the desk's local space.
export const display=`
  varying vec3 local;
  uniform sampler2D scopes;
  uniform float lift,selectCourse;
  uniform vec2 bank;
  vec3 instrumentLight(vec3 base){
    float dial=round(local.x/.165);
    vec2 p=vec2(local.x-dial*.165,local.y-.031)/vec2(.159,.164);
    float r=length(p);
    if(abs(dial)>1.||r>.397||local.z<-.066)return base;
    vec2 coord=vec2((dial+1.5+p.x)/3.,.5+p.y);
    vec3 c=texture2D(scopes,coord).rgb;
    float glass=1.-smoothstep(.36,.39,r);
    if(dial<-.5){
      float sweep=fract(atan(p.y,p.x)/6.283+t*.34);
      float ping=1.-smoothstep(-.03,.018,lift);
      vec2 contact=p-vec2(flyLight.x*.05,.08);
      c+=glass*vec3(.04,.89,.59)*(.1+pow(sweep,10.)*.69+ping*.54);
      c+=glass*vec3(1.,.55,.15)*falloff(length(contact)*42.)*3.*flyLight.y;
    }else if(dial<.5){
      vec2 h=mat2(bank.x,-bank.y,bank.y,bank.x)*p;
      h.y-=course.y*1.9;
      float ball=1.-smoothstep(.307,.32,r);
      vec3 colour=mix(vec3(.65,.22,.08),vec3(.03,.49,.74),smoothstep(-.006,.006,h.y));
      float rung=falloff((fract(h.y*12.+.5)-.5)*15.)*step(abs(h.x),.092);
      c+=ball*(colour*(1.-r*r*5.)+vec3(.71,.94,1.)*(rung+falloff(h.y*127.)+selectCourse*.42));
      c+=vec3(.6,.92,1.)*falloff((r-.32)*175.);
    }else{
      float lane=floor(p.x*9.3+3.);
      float power=.12+.075*sin(3.*t+lane*1.7)+.035*cos(t*7.+lane)+flyLight.y*.1;
      if(abs(p.x)<.32&&p.y>-.191&&p.y<power){
        float bar=step(.19,fract(p.x*9.3))*step(.24,fract(p.y*29.));
        c+=mix(vec3(.98,.48,.1),vec3(1.,.09,.01),step(.14,p.y))*(bar+.17);
      }
    }
    c*=.92+.08*sin(p.y*310.);
    c+=glass*vec3(.18,.26,.32)*falloff((p.y-.3+p.x*.29+r*r*.6)*14.);
    return mix(base,c+.23*base,glass);
  }`
