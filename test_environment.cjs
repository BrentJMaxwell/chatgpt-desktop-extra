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

async function graphics(page) {
  // Same timestamp for each pair isolates configuration changes from animation.
  const checked=await page.evaluate(async()=>{
    const {world}=await import('/assets/extra-world.js')
    const {worlds}=await import('/assets/extra-scenes.js')
    const {conditions,weatherFor}=await import('/assets/extra-conditions.js')
    const checked=[]
    for(const id of Object.keys(worlds)){
      const canvas=document.createElement('canvas')
      canvas.width=320;canvas.height=180
      const draw=world(canvas,()=>{},id)
      const gl=canvas.getContext('webgl2')
      const pixels=new Uint8Array(320*180*4)
      function render(options,time=8){
        draw(time,320,180,'#5bdbea','','',conditions(id,options))
        gl.readPixels(0,0,320,180,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        if(gl.getError()!==gl.NO_ERROR)throw Error(id+' GL error')
        let total=0
        for(let i=0;i<pixels.length;i+=4)total+=pixels[i]+pixels[i+1]+pixels[i+2]
        return total
      }
      try{
        const base=render({})
        if(!base)throw Error('Empty '+id)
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
  assert.equal(checked.length,8)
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
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,
    args:gpu?['--enable-gpu','--use-gl=angle','--use-angle=gl']:[]})
  try{await controls(browser)}finally{await browser.close()}
  console.log('PASS clock, overnight schedule, preference validation, narrow controls and restore'+
    (gpu?', eight live camera, lighting, weather and tint checks with reduced motion':''))
})().catch(e=>{console.error(e);process.exitCode=1})
