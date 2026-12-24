// Run against the packaged, offline assets. No desktop sign-in required.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { fixture } = require('./test_render.cjs')
const dir = process.env.EXTRA_ASSETS || 'dist'
const gpu = process.env.EXTRA_GPU === '1'
const ids = ['northern-lights-3d','snow-pines-3d','orbital-sunrise','ocean-dusk',
  'rainy-city','tropical-lagoon','cosy-study','black-hole','molt-run']

async function test(browser) {
  const { page,errors } = await fixture(browser,dir,{scene:'winter',renderer:'canvas'})
  const engineRequests = () => page.evaluate(() => performance.getEntriesByType('resource')
    .filter(e=>e.name.endsWith('extra-three.js')).length)
  const gallery = () => page.click('#extra-toggle')
  const choose = id => page.click('[data-scene='+id+']')
  const close = () => page.keyboard.press('Escape')
  const filter = () => page.selectOption('[aria-label=Collection]','world')
  const still = () => page.waitForFunction(()=>stage.querySelector('img')?.naturalWidth===3840)
  const ready = (where,id) => page.waitForFunction(([where,id])=>
    window[where].querySelector('canvas[data-renderer=world]')?.dataset.world===id,[where,id])
  await page.evaluate(()=>{
    const orig=HTMLCanvasElement.prototype.getContext
    window.contexts=new Set()
    window.drawn=0
    const clear=WebGL2RenderingContext.prototype.clear
    WebGL2RenderingContext.prototype.clear=function(...args){
      if(this.canvas.dataset.renderer==='world') window.drawn++
      return clear.apply(this,args)
    }
    HTMLCanvasElement.prototype.getContext=function(...args){
      const result=orig.apply(this,args)
      if(args[0]==='webgl2' && result) contexts.add(result)
      return result
    }
  })
  await gallery()
  await filter()
  assert.equal(await page.locator('[data-scene]').count(),ids.length)
  assert.equal(await page.innerText('[data-scene=molt-run]'),'Trade Run')
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('[data-scene] img')).filter(i=>i.naturalWidth===480).length>=3)
  assert.equal(await engineRequests(),0,'3D imported during browsing')
  await choose(ids[0])
  await close()
  await still()
  assert.equal(await engineRequests(),0,'Compatibility imported the engine')
  if(gpu){
    await gallery()
    await page.selectOption('[name=renderer]','auto')
    await filter()
    for(const id of ids){
      await choose(id)
      await ready('preview',id)
      const models=await page.evaluate(()=>performance.getEntriesByType('resource')
        .filter(e=>/extra-(flight|mantle|cargo|fittings|portrait)\.js$/.test(e.name)).length)
      assert.equal(models,id==='molt-run'?5:0,'Load crew, traffic and cockpit assets only for Trade Run')
      await page.waitForFunction(()=>Array.from(contexts).filter(gl=>!gl.isContextLost()).length===1)
      const before=await page.evaluate(()=>drawn)
      await page.waitForFunction(n=>drawn>n+3,before)
      await page.click('[data-expand]')
      await page.waitForFunction(()=>preview.querySelector('canvas')?.width>850)
      await close()
      assert(await page.locator('#extra-panel').isVisible())
      await page.click('[data-diagnostics]')
      await ready('stage',id)
      assert.match(await page.innerText('#extra-metrics'),/WebGL2/)
      assert.equal(await page.evaluate(()=>stage.querySelector('canvas').width),1200)
      await page.click('[data-diagnostics]')
      await ready('preview',id)
    }
    assert.equal(await engineRequests(),1)
    await page.evaluate(()=>{
      window.bitmap=window.createImageBitmap
      window.createImageBitmap=(source,...args)=>{
        if(source.dataset?.renderer==='world')return new Promise((resolve,reject)=>{window.rejectCapture=reject})
        return bitmap(source,...args)
      }
    })
    await choose('cosy-study')
    await ready('preview','cosy-study')
    await page.waitForFunction(()=>window.rejectCapture && stage.querySelector('[data-snapshot="cosy-study"]'))
    await page.evaluate(()=>{window.createImageBitmap=bitmap})
    await choose('ocean-dusk')
    await ready('preview','ocean-dusk')
    await page.evaluate(()=>rejectCapture(Error('Obsolete capture')))
    assert.equal(await page.evaluate(()=>stage.firstChild.dataset.snapshot),'ocean-dusk')
    await page.evaluate(()=>{window.createImageBitmap=()=>{throw Error('No bitmap available')}})
    await choose(ids.at(-1))
    await ready('preview',ids.at(-1))
    await still()
    assert.equal(await page.evaluate(()=>stage.firstChild.dataset.still),ids.at(-1))
    await page.evaluate(()=>{window.createImageBitmap=bitmap})
    await close()
    await ready('stage',ids.at(-1))
    const c=await page.context().newCDPSession(page)
    for (const [width,height,deviceScaleFactor] of [[1800,1125,1.6],[2194,1234,1.75],[1200,800,1]]){
      await c.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,mobile:false})
      await page.waitForFunction(([a,b])=>{
        const gl=stage.querySelector('canvas')?.getContext('webgl2')
        return gl?.drawingBufferWidth===a && gl.drawingBufferHeight===b
      },[Math.round(width*deviceScaleFactor),Math.round(height*deviceScaleFactor)])
    }
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.waitForTimeout(220)
    const stopped=await page.evaluate(()=>drawn)
    await page.waitForTimeout(260)
    assert.equal(stopped,await page.evaluate(()=>drawn))
    await page.emulateMedia({reducedMotion:'no-preference'})
    await page.evaluate(()=>stage.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
    await still()
    await gallery()
    assert.match(await page.innerText('[data-world-status]'),/Retry/)
    await page.click('[data-retry]')
    await ready('preview',ids.at(-1))
    await page.selectOption('[name=profile]','static')
    await close()
    await still()
    await page.waitForFunction(()=>Array.from(contexts).every(gl=>gl.isContextLost()))
    await gallery()
    await page.selectOption('[name=profile]','balanced')
    await close()
    await ready('stage',ids.at(-1))
    assert((await page.evaluate(()=>stage.querySelector('canvas').width))<=1600)
    await gallery()
    await page.selectOption('[name=profile]','quality')
    await close()
  }
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
      return kind==='webgl2'?null:get.call(this,kind,...args)
    }
    localStorage.setItem('desktop-extra.appearance.v1',JSON.stringify({scene:'snow-pines-3d'}))
  })
  await page.reload()
  await still()
  await gallery()
  await page.waitForFunction(()=>document.querySelector('[data-world-status]')?.textContent.includes('Retry'))
  await page.setViewportSize({width:360,height:700})
  await filter()
  await choose('rainy-city')
  await page.waitForFunction(()=>preview.querySelector('img')?.naturalWidth===3840)
  assert(await page.evaluate(()=>document.querySelector('#extra-panel').scrollWidth<=document.querySelector('#extra-panel').clientWidth))
  await page.evaluate(()=>{
    document.querySelector('[data-scene=black-hole]').click()
    document.querySelector('[data-scene=cosy-study]').click()
    document.querySelector('[data-reset]').click()
  })
  await close()
  await page.waitForFunction(()=>stage.querySelector('canvas')?.dataset.renderer==='canvas')
  assert.deepEqual(errors,[])
  await page.close()
  console.log('PASS nine 3D choices, lazy loading, 4K posters, missing GPU and narrow layout'+
    (gpu?', one context, animated worlds, diagnostics, snapshot races, screen changes, pause, loss and retry':''))
}

;(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,
    args:gpu?['--enable-gpu','--use-gl=angle','--use-angle=gl']:[]})
  try{await test(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
