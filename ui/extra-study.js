import * as T from './extra-three.js'
import { random } from './extra-field.js'
import { batch, mesh, sparks, sky } from './extra-space.js'
import { grove } from './extra-pines.js'

const flame=`
varying vec2 vUv;
void main(){
  vec2 p=vUv;
  float a=fb(p*vec2(1.4,.62)-vec2(0.,t*.37));
  float b=fb(p*vec2(3.,1.88)-vec2(0.,t*.69));
  float f=1.-length((p-vec2(.5,.08))*vec2(1.97,1.09))+(a-.52)*1.51+(b-.48)*.56;
  float heat=smoothstep(.21,.71,f);
  vec3 c=vec3(1.,.117,.011)*heat*1.42+vec3(1.,.72,.08)*heat*heat+
    vec3(1.,.73,.55)*pow(heat,7.)*.52;
  gl_FragColor=vec4(c,.91*(1.-smoothstep(.74,.99,p.y)));
}`
const panes=`
varying vec2 vUv;
void main(){
  vec2 p=vUv;
  vec2 lattice=p*vec2(47.,21.);
  float phase=hash(floor(lattice));
  float h=fract(lattice.y+t*.39*phase*.41);
  vec2 v=vec2(fract(lattice.x)-.5,h-.5);
  float lens=length(vec2(v.x*1.8,v.y));
  float glint=step(.66,phase)*(1.-smoothstep(.027,.092,abs(lens-.16)))*smoothstep(-.15,.12,v.y);
  vec2 streak=p*vec2(121.,6.);
  float strip=falloff((fract(streak.x)-.5)*28.)*smoothstep(.31,.98,fract(streak.y+t*1.23+hash(vec2(floor(streak.x),3.))));
  vec3 c=mix(vec3(.14,.34,.48),vec3(1.,.65,.24),exp(-length(p-vec2(.67,.71))*2.76));
  gl_FragColor=vec4(c+glint+.52*strip,.24+.71*glint+.22*strip);
}`

function shelves(b,x,width,rand) {
  const wood='#643728'
  const bindings=['#99352d','#284953','#838242','#655b7c','#894940','#3e6155','#484d72','#b67431']
  b.box('#2c1a20',x,2.75,-3.88,width,5.5,.24)
  for(const dir of [-1,1])b.box(wood,x+dir*width*.5,2.75,-3.48,.164,5.5,.84)
  for(let i=0;i<7;i++){
    const y=.19+i*.801
    b.box('#814529',x,y,-3.53,width,.139,.89)
    let left=x-width*.5+.12
    while(left<x+width*.5-.21){
      const wide=.124+rand()*.157, high=.396+rand()*.248
      b.box(bindings[Math.floor(rand()*8)],left+wide/2,y+.073+high/2,-3.44,wide,high,.47)
      b.box('#c19459',left+wide/2,y+.013+high,-3.197,wide*.77,.014,.015)
      b.box('#ac844c',left+wide/2,y+.17,-3.197,wide*.77,.042,.015)
      left+=wide+.014
    }
  }
}

function fireplace(w,b,rand){
  const x=3.46
  b.box('#391f21',x,3.2,-3.85,3.91,6.79,.45)
  for(let row=0;row<16;row++)for(let i=0;i<6;i++){
    const y=.18+row*.36
    if(y<1.91 && i>0 && i<5)continue
    b.box(rand()>.5?'#945240':'#724036',x-1.48+i*.591,y,-3.21,.578,.341,.76)
  }
  b.box('#261119',x,1.04,-3.32,2.48,2.2,.31)
  b.box('#92542d',x,2.31,-3.13,3.89,.21,1.12)
  b.box('#84533e',x,.13,-2.71,3.9,.23,1.51)
  for(let i=0;i<6;i++)b.tube('#6b352b',x-.38+i*.146,.37+.043*i,-2.59,.229,1.43,.23,.04,i*.27,1.39)
  const fire=mesh(w,new T.PlaneGeometry(2.25,1.79),flame,
    {transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  fire.position.set(x,1.19,-2.44)
  b.box('#c08238',x,3.78,-2.73,2.62,1.93,.16)
  b.box('#4d2930',x,3.78,-2.63,2.47,1.78,.12)
  b.ball('#ecab57',x+.41,4.02,-2.55,.62,.62,.075)
  for(let i=0;i<5;i++){
    b.cone('#2e2738',x-.87+i*.41,3.46,-2.5,.74,.71+rand()*.57,.12)
  }
  sparks(w,1,2,'p=vec3(3.46,.79,-2.18);scale=6.21;tint=vec4(1.,.29,.068,.55+.035*sin(t*6.));',
    'gl_FragColor=tint*vec4(1.,1.,1.,exp(-r*4.));')
  sparks(w,32,116,`
    float age=fract(seed.x+t*(.56+.26*seed.z));
    p=vec3(3.46+seed.y*1.5-.75+.092*sin(t+seed.x*16.),.41+age*1.57,-2.29);
    tint=vec4(1.,.49,.08,1.-age);scale=.029;
  `,'gl_FragColor=tint*vec4(1.,1.,1.,max(0.,1.-r));')
}

function plant(b,x,y,z,s,rand){
  b.tube('#ad5a37',x,y+.21*s,z,.48*s,.45*s,.48*s)
  b.tube('#cb7752',x,y+.41*s,z,.54*s,.09*s,.54*s)
  for(let i=0;i<19;i++){
    const a=6.28*rand(),r=rand()*.33
    b.ball(i%2?'#698a35':'#3d7449',x+r*s*Math.cos(a),y+(.65+rand()*.32)*s,z+r*s*Math.sin(a),
      s*.19,s*(.55+rand()*.77),s*.078,.082,a,-r*2.82)
  }
}

function desk(w,b,rand) {
  for(let j=0;j<6;j++)
    b.box(j%2?'#844632':'#7b4026',-.72,1.05,.86+j*.406,7.16,.19,.399)
  for(const i of [-1,1])for(const j of [-1,1])b.box('#452620',-.72+i*3.1,.49,1.89+j*.69,.29,1.13,.3)
  b.box('#683628',-.72,.865,2.83,7.08,.24,.18)
  b.box('#672727',-.16,1.165,2.15,2.27,.09,1.46)
  for(const side of [-1,1]){
    b.box('#e7c895',-.16+side*.54,1.25,2.15,1.073,.15,1.37,0,0,side*.078)
    for(let line=0;line<16;line++){
      const width=line%4?.75+rand()*.11:.43+rand()*.16
      b.box('#694e3f',-.16+side*.54,1.328,1.66+line*.069,width,.009,.018,0,0,side*.078)
    }
  }
  b.tube('#315468',1.36,1.369,1.85,.511,.43,.51)
  b.tube('#afc8c3',1.36,1.586,1.85,.51,.027,.51)
  b.tube('#341c1e',1.36,1.603,1.85,.46,.009,.46)
  const handle=mesh(w,new T.TorusGeometry(.156,.039,9,21),'void main(){gl_FragColor=vec4(.17,.31,.32,1.);}')
  handle.position.set(1.65,1.377,1.85)
  sparks(w,51,48,`
    float a=fract(seed.x+t*.44);
    p=vec3(1.38+.105*sin(a*5.+t*1.7)+seed.y*.08,1.62+.79*a,1.87+.087*seed.z);
    tint=vec4(.96,.90,.76,.047*(1.-a));scale=.126+a*.31;
  `,'gl_FragColor=tint*vec4(1.,1.,1.,exp(-3.1*r));')
  b.tube('#b07539',-1.89,1.19,1.47,.64,.098,.64)
  b.tube('#bb8432',-1.89,1.73,1.47,.073,1.08,.073)
  b.ball('#ffe699',-1.89,2.17,1.47,.84,.25,.66,0,0,0,true)
  b.ball('#146651',-1.89,2.34,1.47,1.26,.51,.81)
  b.tube('#bc963f',-1.89,2.56,1.47,.087,.173,.087)
  sparks(w,1,8,'p=vec3(-1.89,2.08,1.93);scale=2.2;tint=vec4(1.,.68,.19,.57);',
    'gl_FragColor=tint*vec4(1.,1.,1.,exp(-r*5.));')
  plant(b,-3.22,1.15,1.29,.92,rand)
}

export function study(w){
  w.room=true
  w.camera.position.set(.17,2.57,6.79)
  w.target.set(0,1.92,-2.61)
  w.u.sun.value.set(-.5,.84,.33).normalize()
  const rand=random(462)
  const b=batch(w)
  sky(w,`vec3 sky(vec3 d){
    return mix(vec3(1.,.58,.27),vec3(.13,.11,.33),smoothstep(.01,.31,d.y))+
      vec3(1.,.58,.19)*exp(-length(d-vec3(-.19,.093,-.976))*17.);
  }`)
  const trees=[]
  for(let i=0;i<86;i++)trees.push([rand()*21.-19.,-2.,-6.-rand()*14,3.7+rand()*5.47])
  grove(w,trees,false)
  shelves(b,.33,2.41,rand)
  shelves(b,6.62,2.64,rand)
  shelves(b,-6.61,2.37,rand)
  fireplace(w,b,rand)
  b.box('#542927',-3.14,.47,-3.77,4.53,1.01,.44)
  b.box('#643828',-3.14,5.37,-3.77,4.53,1.49,.44)
  for(let i=0;i<4;i++)b.box('#76402b',-5.31+i*1.44,2.8,-3.57,.119,3.89,.29)
  for(let i=0;i<3;i++)b.box('#824b35',-3.16,1.03+i*1.77,-3.57,4.55,.138,.39)
  b.box('#8e5136',-3.16,1.02,-3.44,4.65,.12,.81)
  const glass=mesh(w,new T.PlaneGeometry(4.53,3.64),panes,{transparent:true,depthWrite:false})
  glass.position.set(-3.14,2.81,-3.68)
  w.rain=[glass]
  for(let i=0;i<21;i++)b.box('#723829',-7.7+i*.776,-.061,.42,.77,.12,10.)
  b.box('#281d24',0,-.15,.52,16,.14,11.)
  b.box('#412530',0,5.64,.36,16,.19,11.)
  for(const dir of [-1,1])b.box('#451e28',dir*7.4,2.76,1.,.44,6.,10.)
  desk(w,b,rand)
  plant(b,-4.61,1.1,-3.15,1.01,rand)
  plant(b,2.28,2.42,-2.65,.69,rand)
  plant(b,5.8,0,-1.58,1.82,rand)
  b.finish()
  sparks(w,346,52,`
    p=vec3((seed.x-.5)*9.+.17*sin(t*.75+seed.z*137.),fract(seed.y+t*.011)*5.,4.-seed.z*7.);
    tint=vec4(1.,.69,.32,.22+seed.z*.35);scale=.012;
  `,'gl_FragColor=tint*vec4(1.,1.,1.,1.-smoothstep(.04,1.,r));')
}
