import { sparks } from './extra-space.js'

// Rain and snow are real points in world space. The study has glass in front
// of the particles, so the weather stays outside when the camera moves.
export function precipitation(w) {
  let snow, rain
  const volume=w.room
    ? 'p=vec3((seed.x-.5)*11.-3.4,age*7.,-3.86-7.*seed.z);'
    : 'p=vec3((seed.x-.5)*29.,age*13.,cameraPosition.z-1.3-seed.z*29.);'
  return weather=>{
    const wet=weather==='rain'||weather==='storm'
    const cold=weather==='snow'||weather==='heavy'
    const native=weather==='original'||(w.rain && wet)||(w.snow && cold)
    for(const obj of w.rain||w.snow||[])obj.visible=Boolean(native)
    const flakes=cold&&(!w.snow||weather==='heavy')
    const streaks=wet&&((!w.rain&&!w.room)||weather==='storm')
    if(flakes&&!snow){
      snow=sparks(w,w.room?1940:5400,17,`
        float age=fract(seed.y-t*(.035+.052*fract(seed.z*521.)));
        ${volume}
        p.x+=.48*sin(t*.97+seed.y*72.)+.38*age;
        scale=.012+.051*fract(seed.y*556.);
        tint=vec4(.78,.86,1.,.78-.44*seed.z);
      `,'gl_FragColor=tint*vec4(1.,1.,1.,1.-smoothstep(.07,.99,r));')
    }
    if(streaks&&!rain){
      rain=sparks(w,w.room?1530:4100,113,`
        float age=fract(seed.y-t*(.79+.46*seed.z));
        ${volume}
        p.x+=age*2.4;
        scale=.28+.1*seed.y;
        tint=vec4(.68,.82,1.,.47-.18*seed.z);
      `,`float edge=max(.02,fwidth(q.x)*.82);
        gl_FragColor=tint*vec4(1.,1.,1.,(1.-smoothstep(0.,edge,abs(q.x+.18*q.y)))*(1.-abs(q.y)));`)
    }
    if(snow){
      snow.visible=flakes
      snow.geometry.setDrawRange(0,weather==='heavy'?5400:w.room?1940:2580)
    }
    if(rain)rain.visible=streaks
  }
}
