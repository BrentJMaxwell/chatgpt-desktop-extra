// Exercise local clock rules, saved controls and the actual GPU scene shaders.
const assert = require('node:assert/strict')
const {chromium} = require('playwright')
const {fixture} = require('./test_render.cjs')
const gpu = process.env.EXTRA_GPU === '1'
const dir = process.env.EXTRA_ASSETS || 'dist'

async function clock() {
  const {conditions,sunlight} = await import('./ui/extra-conditions.js')
  const id='ocean-dusk'
  const at=(settings,h,m=0)=>sunlight(conditions(id,settings),new Date(2026,10,1,h,m))?.light??null
  const eastAt=h=>sunlight(conditions(id,{light:'local'}),new Date(2026,10,1,h)).east
  assert.equal(eastAt(6),1)
  assert.equal(eastAt(18),0)
  assert(eastAt(12)<eastAt(11) && eastAt(12)>eastAt(13))
  const overnight={light:'schedule',sunrise:'21:00',sunset:'07:00'}
  assert.equal(at(overnight,22),1)
  assert.equal(at(overnight,1),1)
  assert.equal(at(overnight,7),.5)
  assert.equal(at(overnight,13),0)
  assert.equal(at(overnight,20,15),0)
  assert.equal(at({light:'local'},6),.5)
  assert.equal(at({light:'local'},12),1)
  assert.equal(at({light:'local'},19),0)
  assert.equal(at({...overnight,sunrise:overnight.sunset},20),null)
  assert.deepEqual(conditions('cosy-study',{camera:'abc',tint:1,weather:'mist',amount:Infinity,
    sunrise:'77:10',sunset:'25:61',light:'abc'}),conditions(id))
  assert.equal(conditions(id,{amount:999}).amount,100)
  assert.equal(conditions('tropical-lagoon',{weather:'snow'}).weather,'original')
}

async function navigatorProfile() {
  const {portrait}=await import('./ui/extra-portrait.js')
  const {Group,Matrix4}=await import('./ui/extra-three.js')
  const head=new Group()
  portrait({u:{}},head,new Matrix4(),1)
  // At the centre of the mouth, find the darkest crease and the highest
  // projection above it. The lip should rise vertically before it rolls back.
  const {uv,paint,position}=head.children[0].geometry.attributes
  const lips=[]
  for(let i=0;i<uv.count;i++){
    if(Math.abs(uv.getX(i))<.01 && paint.getX(i)>.5){
      lips.push({y:uv.getY(i),light:paint.getY(i),depth:Math.hypot(position.getX(i),position.getZ(i))})
    }
  }
  assert(lips.length,'Missing lip surface')
  const seam=lips.reduce((a,b)=>a.light<b.light?a:b)
  const upper=lips.filter(p=>p.y>=seam.y)
  const peak=upper.reduce((a,b)=>a.depth>b.depth?a:b)
  assert(upper.at(-1).y-seam.y>12 && peak.y-seam.y>5,'Upper lip points down or is too thin')
}

async function graphics(page) {
  // Same timestamp for each pair isolates configuration changes from animation.
  const checked=await page.evaluate(async()=>{
    const {loadWorld}=await import('/assets/extra-world.js')
    const {worlds}=await import('/assets/extra-scenes.js')
    const {conditions,weatherFor}=await import('/assets/extra-conditions.js')
    const checked=[]
    for(const id of Object.keys(worlds)){
      const canvas=document.createElement('canvas')
      // Resolve the iris and visor at opposite edges of Trade Run.
      const width=id==='molt-run'?640:320, height=width*9/16
      canvas.width=width;canvas.height=height
      const draw=(await loadWorld(id))(canvas,()=>{})
      const gl=canvas.getContext('webgl2')
      const pixels=new Uint8Array(width*height*4)
      function render(options,time=8){
        draw(time,width,height,'#5bdbea','','',conditions(id,options))
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        if(gl.getError()!==gl.NO_ERROR)throw Error(id+' GL error')
        let total=0
        for(let i=0;i<pixels.length;i+=4)total+=pixels[i]+pixels[i+1]+pixels[i+2]
        return total
      }
      try{
        const base=render({})
        if(!base)throw Error('Empty '+id)
        if(id==='molt-run'){
          const pixel=(x,y)=>((height-1-y)*width+x)*4
          // The blue engines cross the upper window, then leave the frame.
          const exhaust=t=>{
            render({},t)
            let lit=0
            for(let y=40;y<130;y++)for(let x=140;x<352;x++){
              const i=pixel(x,y)
              if(pixels[i+2]>215 && pixels[i+1]>pixels[i]+35)lit++
            }
            return lit
          }
          if(exhaust(7)<=exhaust(16)+40)throw Error('Missing Nautilus flyby')
          // The Ray's red wings and the Orchard's glass tanks pass separately.
          function hull(t){
            render({},t)
            let wings=0,tanks=0
            for(let y=62;y<152;y++)for(let x=224;x<398;x++){
              const i=pixel(x,y)
              const r=pixels[i],g=pixels[i+1],b=pixels[i+2]
              if(r>120&&r>2*g&&r>b*1.45)wings++
              if(b>150&&g>145&&g>r+32)tanks++
            }
            return {wings,tanks}
          }
          const quiet=hull(16), ray=hull(19), orchard=hull(31)
          if(ray.wings<quiet.wings+160||ray.wings<orchard.wings+160)
            throw Error('Missing Ribbon Ray wings')
          if(orchard.tanks<Math.max(ray.tanks,quiet.tanks)+180)
            throw Error('Missing Lantern Orchard tanks')
          // Check the ice seam on the near fragment before the Nautilus arrives.
          render({},5.4)
          let ice=0
          for(let y=46;y<124;y++)for(let x=200;x<286;x++){
            const i=pixel(x,y)
            if(pixels[i+2]>100&&pixels[i+1]>pixels[i]+30&&pixels[i+2]>pixels[i]+60)ice++
          }
          if(ice<16)throw Error('Missing mineral seam on close asteroid')
          // A thin amber crescent faces the window. The iris turns back only
          // during short glances. A blink crosses the third cycle's first glance.
          function iris(t){
            render({},t)
            let amber=0
            for(let y=150;y<290;y++)for(let x=24;x<128;x++){
              const i=pixel(x,y), r=pixels[i],g=pixels[i+1],b=pixels[i+2]
              if(r>112&&g>.46*r&&g<.91*r&&b<.69*g)amber++
            }
            return amber
          }
          for(const t of [12.6,27.9,49.2]){
            if(iris(t)<Math.max(220,3*iris(t-1.5),3*iris(t+1.8)))throw Error('Missing pilot glance at '+t)
          }
          if(iris(121)>30||iris(120.7)<220||iris(121.25)<220)throw Error('Check pilot blink')
          function visor(t,x,y){
            render({},t)
            let lights=0
            for(let row=y;row<y+45;row++)for(let col=x;col<x+80;col++){
              const i=pixel(col,row), r=pixels[i],g=pixels[i+1],b=pixels[i+2]
              if(b>145&&g>r+50&&b>r+65)lights++
            }
            return lights
          }
          if(visor(3,450,245)<15||visor(3,524,216)>10||visor(9,524,216)<32)
            throw Error('Navigator visor did not turn from the console to the window')
          render({},7)
          let strands=0
          for(let y=168;y<325;y++)for(let x=565;x<640;x++){
            const i=pixel(x,y)
            if(pixels[i]>62 && pixels[i]>2*pixels[i+1] && pixels[i+2]>19)strands++
          }
          if(strands<1800)throw Error('Missing navigator pigtail')
          render({},16)
          // Between flybys, sample only the sky through the fixed canopy.
          const earlier=pixels.slice()
          render({},17)
          let changed=0
          for(let y=64;y<160;y++)for(let x=220;x<420;x++){
            const i=pixel(x,y)
            if(Math.abs(pixels[i]-earlier[i])>20)changed++
          }
          if(changed<1920)throw Error('Space appears stationary between flybys')

          // Only the top of the console and its projector clear the new crop.
          function controls(t){
            render({},t)
            const green=(x,y,width,height)=>{
              let sum=0
              for(let row=y;row<y+height;row++)for(let col=x;col<x+width;col++)
                sum+=pixels[pixel(col,row)+1]
              return sum/(width*height)
            }
            return {projector:green(300,305,40,33),base:green(307,337,25,13),
              frame:green(230,2,35,13),deck:green(189,343,91,17),cabin:green(90,293,460,67)}
          }
          const idle=controls(1), before=controls(2), select=controls(3), back=controls(5)
          const flyby=controls(7)
          if(flyby.cabin>72)throw Error('Cabin too bright during flyby')
          if(flyby.frame<idle.frame+10||flyby.deck<idle.deck+10)
            throw Error('The passing convoy did not illuminate the canopy and dashboard')
          for(const part of ['projector','base']){
            if(select[part]<Math.max(before[part],back[part])+20)
              throw Error('No response to course selection on '+part)
          }
        }
        const compare=options=>{
          if(render(options)===base)throw Error('No visible change '+id+JSON.stringify(options))
        }
        for(const camera of ['drift','orbit','push'])compare({camera})
        render({camera:'pointer'},7.9)
        window.dispatchEvent(new PointerEvent('pointermove',{clientX:innerWidth*.91,clientY:innerHeight*.8}))
        compare({camera:'pointer'})
        for(const light of ['dawn','day','dusk','night'])compare({light})
        compare({tint:true})
        for(const weather of weatherFor(id))render({weather})
        if(weatherFor(id).length>1)compare({weather:'storm'})
        if(Math.abs(render({})-base)>base*.001)throw Error('Did not restore '+id)
        checked.push(id)
      }finally{draw.dispose()}
    }
    return checked
  })
  assert.equal(checked.length,9)
}

async function controls(browser) {
  const {page,errors}=await fixture(browser,dir,{scene:'ocean-dusk',renderer:gpu?'auto':'canvas',motion:true})
  const open=()=>page.click('#extra-toggle')
  const edit=()=>page.click('[aria-controls=extra-environment]')
  const value=key=>page.inputValue('[name='+key+']')
  const set=(key,v)=>page.selectOption('[name='+key+']',v)
  const close=()=>page.keyboard.press('Escape')
  const still=()=>page.waitForFunction(()=>preview.querySelector('img')?.naturalWidth===3840)
  const ready=()=>page.waitForFunction(()=>preview.querySelector('canvas[data-renderer=world]'))
  await open()
  if(gpu)await ready()
  else await still()
  await edit()
  assert.equal(await value('camera'),'fixed')
  await set('camera','pointer')
  await set('weather','storm')
  await set('light','schedule')
  await page.fill('[name=sunrise]','21:12')
  await page.fill('[name=sunset]','07:11')
  await page.check('[name=tint]')
  await close()
  await page.reload()
  await open()
  await edit()
  for(const [field,expected] of Object.entries({camera:'pointer',weather:'storm',light:'schedule',sunrise:'21:12',sunset:'07:11'}))
    assert.equal(await value(field),expected)
  assert(await page.isChecked('[name=tint]'))
  if(gpu){
    await ready()
    await page.mouse.move(1080,560)
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.waitForTimeout(150)
    const before=await page.locator('.extra-art').screenshot()
    await page.mouse.move(112,48)
    await page.waitForTimeout(190)
    assert(before.equals(await page.locator('.extra-art').screenshot()),'Reduced motion must stop pointer parallax')
    await page.emulateMedia({reducedMotion:'no-preference'})
  }
  await page.setViewportSize({width:360,height:700})
  assert(await page.evaluate(()=>document.querySelector('#extra-panel').scrollWidth<=document.querySelector('#extra-panel').clientWidth))
  await page.click('[data-original]')
  assert.equal(await value('camera'),'fixed')
  assert.equal(await value('weather'),'original')
  await page.click('[data-back]')
  await page.selectOption('[aria-label=Collection]','world')
  await page.click('[data-scene=black-hole]')
  await edit()
  assert(await page.locator('[name=weather]').isHidden())
  await page.click('[data-diagnostics]')
  assert(await page.locator('#extra-environment').isHidden())
  await close()
  if(gpu)await graphics(page)
  assert.deepEqual(errors,[])
  await page.close()
}
;(async()=>{
  await clock()
  await navigatorProfile()
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,
    args:gpu?['--enable-gpu','--use-gl=angle','--use-angle=gl']:[]})
  try{await controls(browser)}finally{await browser.close()}
  console.log('PASS clock, overnight schedule, preference validation, narrow controls and restore'+
    (gpu?', nine live camera, lighting, weather and tint checks with reduced motion':''))
})().catch(e=>{console.error(e);process.exitCode=1})
