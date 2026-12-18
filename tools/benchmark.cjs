// Local Chromium fixture. Use the same browser, geometry, foreground and samples for both builds.
const { chromium } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const [baseline, candidate] = process.argv.slice(2)
const trials = Number(process.env.TRIALS || 3)
const scenes = (process.env.SCENES || 'aurora,cde-snow-pines,cde-gta-i,cde-honu-lagoon,paused,gallery').split(',')
const sizes = { laptop: [1800,1125,1.6], external: [2194,1234,1.75], other: [2259,1271,1.7] }
const num = x => +x.toFixed(2)
const sleep = ms => new Promise(r => setTimeout(r, ms))

async function run(browser, system, size, name, variant) {
  const [width,height,deviceScaleFactor] = sizes[size]
  const dir = variant === 'baseline' ? baseline : candidate
  const pacing = ['sync','smooth','original'].includes(variant) ? variant : undefined
  const scene = ['paused','gallery'].includes(name) ? 'aurora' : name
  const page = await browser.newPage({viewport:{width,height},deviceScaleFactor,colorScheme:'dark'})
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const client = await page.context().newCDPSession(page)
  await client.send('Performance.enable')
  const metrics = async () => Object.fromEntries((await client.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
  const cpu = async () => Object.fromEntries((await system.send('SystemInfo.getProcessInfo')).processInfo.map(p=>[p.id,p.cpuTime]))
  await page.route('http://test.local/**', route => {
    const f = path.basename(route.request().url())
    if (f === 'test.local') return route.fulfill({contentType:'text/html',body:
      '<html data-theme="dark"><body style="background:#19191b;color:#ddd"><div id="root" style="font:16px system-ui;width:65%;margin:auto">'+
      '<p>Sample text for a local desktop performance measurement. No network requests.</p>'.repeat(17)+
      '<div data-composer-surface style="height:125px;position:fixed;bottom:32px;width:60%;background:#262626ad;border-radius:20px;">Composer</div></div>'+
      '<script type="module" src="/assets/desktop-extra.js"></script></body></html>'})
    if (!/^(desktop-extra|extra-[a-z0-9-]+)\.(js|css|svg)$/.test(f)) return route.abort()
    return route.fulfill({path:path.resolve(dir,f)})
  })
  await page.addInitScript(prefs=>{
    localStorage.setItem('desktop-extra.appearance.v1', JSON.stringify(prefs))
    const orig = Element.prototype.attachShadow
    Element.prototype.attachShadow = function(opts) {
      const root=orig.call(this,opts)
      if (this.id==='extra-stage') window.stage=root
      return root
    }
    const fill=CanvasRenderingContext2D.prototype.fillRect
    window.draws=0
    CanvasRenderingContext2D.prototype.fillRect=function(...args) {
      if (this.canvas.getRootNode()===window.stage) window.draws++
      return fill.apply(this,args)
    }
  }, {scene,profile:pacing || variant === 'baseline' ? 'quality' : variant,pacing,motion:scene===name})
  await page.goto('http://test.local/')
  await page.waitForFunction(()=>window.stage?.firstElementChild, null,{timeout:5000})
  await sleep(650)
  const data = {size,name,variant}
  if (name==='gallery') {
    Object.assign(data,await page.evaluate(async()=>{
      const wait=ms=>new Promise(r=>setTimeout(r,ms))
      const measure=f=>{const t=performance.now(); f();return +(performance.now()-t).toFixed(2)}
      const panel=document.querySelector('#extra-panel')
      const open=measure(()=>document.querySelector('#extra-toggle').click())
      await wait(350)
      const count=panel.querySelectorAll('[data-scene]').length
      const previews=panel.querySelectorAll('img[src]').length
      const input=panel.querySelector('input[type=search]')
      const search=[]
      for(const query of ['a','','s','','a','','e','','s','','a','']){
        search.push(measure(()=>{input.value=query;input.dispatchEvent(new Event('input'))}))
        await wait(80)
      }
      panel.close()
      await wait(250)
      return {open,count,previews,search,retained:panel.querySelectorAll('[data-scene]').length}
    }))
    assert.equal(data.count,146)
  } else {
    const state = () => page.evaluate(()=>{
      const canvas=stage.querySelector('canvas')
      const a=stage.getAnimations()[0]
      return {width:canvas?.width,height:canvas?.height,draws,at:a?.currentTime,focus:document.hasFocus()}
    })
    const first = await state(), start = await cpu(), t = await metrics()
    await sleep(Number(process.env.SAMPLE_MS || 2400))
    const last = await metrics(), end = await cpu(), second = await state()
    const dt = last.Timestamp - t.Timestamp
    assert(first.focus && second.focus)
    const changed = first.draws !== second.draws || first.at !== second.at
    assert.equal(changed,name!=='paused',JSON.stringify({first,second,data}))
    Object.assign(data,{cpu:num(100*Object.keys(start).reduce((n,k)=>n+((end[k]??start[k])-start[k]),0)/dt),
      scriptMsSec:num(1000*(last.ScriptDuration-t.ScriptDuration)/dt),
      width:second.width,height:second.height,canvasFps:second.width?num((second.draws-first.draws)/dt):undefined})
  }
  assert.deepEqual(errors,[])
  console.log(JSON.stringify(data))
  await page.close()
}
;(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-gpu','--use-gl=angle','--use-angle=gl']})
  try {
    const system=await browser.newBrowserCDPSession()
    console.log(JSON.stringify({renderer:(await system.send('SystemInfo.getInfo')).gpu.auxAttributes.glRenderer,browser:browser.version()}))
    for(let i=0;i<trials;i++) for(const size of (process.env.SIZES || 'laptop,external').split(',')) {
      for(const name of scenes) {
        const variants=(process.env.VARIANTS || 'baseline,quality,efficiency').split(',')
        for(const variant of i%2 ? variants.reverse() : variants) await run(browser,system,size,name,variant)
      }
    }
  } finally { await browser.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
