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

// Linux package energy and system battery discharge are different scopes.
// Never treat charging power or an unreadable counter as GPU consumption.
function energy() {
  const read = file => {
    try { return fs.readFileSync('/sys/class/' + file, 'utf8').trim() } catch { return '' }
  }
  const battery = read('power_supply/BAT0/status')
  const measured = read('powercap/intel-rapl:0/energy_uj')
  return {battery, packageUJ: measured ? Number(measured) : undefined,
    batteryUWh: battery === 'Discharging' ? Number(read('power_supply/BAT0/energy_now')) || undefined : undefined}
}

// Per-client Linux DRM counters. Omit unsupported readings rather than reporting zeros.
function gpuStats(pid) {
  const dir='/proc/'+pid+'/fdinfo/'
  const clients=new Map()
  if (!fs.existsSync(dir)) return clients
  for (const name of fs.readdirSync(dir)) {
    try {
      const text=fs.readFileSync(dir+name,'utf8')
      const values=Object.fromEntries([...text.matchAll(/^(drm-[a-z0-9-]+):\s+(\d+)/gm)].map(m=>[m[1],Number(m[2])]))
      if (values['drm-client-id']!=null) clients.set(values['drm-client-id'],values)
    } catch { /* File descriptors can close during a sample. */ }
  }
  return clients
}

function outputStats(times) {
  times.sort((a,b)=>a-b)
  const gaps=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
  if (!gaps.length) return {frames:times.length}
  const period=1000/Number(process.env.REFRESH_HZ || 60)
  return {frames:times.length, fps:num(1000*gaps.length/(times.at(-1)-times[0])),
    p95Ms:num(gaps[Math.ceil(gaps.length*.95)-1]),maxMs:num(gaps.at(-1)),
    longGaps:gaps.filter(g=>g>period*1.5).length}
}

async function run(browser, system, size, name, variant) {
  const [width,height,deviceScaleFactor] = sizes[size]
  const dir = variant === 'baseline' ? baseline : candidate
  const pacing = ['sync','smooth','original'].includes(variant) ? variant : undefined
  const renderer = ['gpu','canvas','auto'].includes(variant) ? variant : undefined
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
      '<p>Sample text for a local desktop performance measurement. No network requests.</p>'.repeat(process.env.LONG_CHAT ? 600 : 17)+
      '<div data-composer-surface style="height:125px;position:fixed;bottom:32px;width:60%;background:#262626ad;border-radius:20px;">Composer</div></div>'+
      '<script type="module" src="/assets/desktop-extra.js"></script></body></html>'})
    if (!/^(desktop-extra|extra-[a-z0-9-]+)\.(js|css|svg|webp)$/.test(f)) return route.abort()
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
    const raf=window.requestAnimationFrame.bind(window)
    window.ticks=0
    window.requestAnimationFrame=callback=>raf(t=>{
      if (callback.name==='tick') window.ticks++
      callback(t)
    })
    const issue=WebGL2RenderingContext.prototype.drawArrays
    WebGL2RenderingContext.prototype.drawArrays=function(mode,...args){
      if (mode===this.TRIANGLES && this.canvas.dataset.renderer!=='world' && this.canvas.getRootNode()===window.stage) window.draws++
      return issue.call(this,mode,...args)
    }
    // A world has many meshes and one colour/depth clear per frame.
    const clear=WebGL2RenderingContext.prototype.clear
    WebGL2RenderingContext.prototype.clear=function(...args){
      if(this.canvas.dataset.renderer==='world' && this.canvas.getRootNode()===window.stage) window.draws++
      return clear.apply(this,args)
    }
    CanvasRenderingContext2D.prototype.fillRect=function(...args) {
      if (this.canvas.getRootNode()===window.stage) window.draws++
      return fill.apply(this,args)
    }
  }, {scene,renderer,profile:renderer || pacing || variant === 'baseline' ? 'quality' : variant,pacing,motion:scene===name,
    environments:process.env.WORLD_SETTINGS ? {[scene]:JSON.parse(process.env.WORLD_SETTINGS)} : {}})
  await page.goto('http://test.local/')
  await page.waitForFunction(()=>window.stage?.firstElementChild, null,{timeout:5000})
  if(process.env.LOCAL_MODEL==='1'){
    const {glb}=await require('./sample-scene.cjs').example()
    await page.click('#extra-toggle')
    await page.click('#extra-panel [data-local]')
    await page.waitForSelector('#extra-local [data-import]:enabled')
    await page.setInputFiles('#extra-local [type=file]',{name:'Example.glb',mimeType:'model/gltf-binary',buffer:glb})
    await page.click('#extra-local [data-add]')
    await page.waitForSelector('#extra-local [data-use]')
    await page.click('#extra-panel footer [data-close]')
    await page.waitForFunction(()=>stage.querySelector('canvas[data-model=local]'),null,{timeout:5000})
  }
  await sleep(Number(process.env.WARMUP || 1500))
  const data = {size,name,variant}
  if(process.env.LOCAL_MODEL==='1')data.model='brass-orrery.glb'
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
    assert.equal(data.count,variant==='baseline' ? Number(process.env.BASE_COUNT||146) : 157)
  } else {
    const state = () => page.evaluate(()=>{
      const canvas=stage.querySelector('canvas')
      const a=stage.getAnimations()[0]
      return {ticks,renderer:canvas?.dataset.renderer,model:canvas?.dataset.model,width:canvas?.width,height:canvas?.height,draws,at:a?.currentTime,focus:document.hasFocus()}
    })
    const tracing=process.env.TRACE!=='0'
    const times=[]
    let paints=0
    if (tracing) {
      client.on('Tracing.dataCollected',({value})=>{
        for(const event of value) {
          if(event.name==='Display::DrawAndSwap') times.push(event.ts/1000)
          if(event.name==='Paint') paints++
        }
      })
      await client.send('Tracing.start',{categories:'-*,viz,devtools.timeline',transferMode:'ReportEvents'})
    }
    const gpu=(await system.send('SystemInfo.getProcessInfo')).processInfo.find(p=>p.type==='GPU')?.id
    const before=gpuStats(gpu), power=energy()
    const first = await state(), start = await cpu(), t = await metrics()
    await sleep(Number(process.env.SAMPLE_MS || 2400))
    const last = await metrics(), end = await cpu(), second = await state()
    const dt = last.Timestamp - t.Timestamp
    const after=gpuStats(gpu), powerEnd=energy()
    data.powerState=power.battery || 'unknown'
    if(powerEnd.packageUJ>power.packageUJ) data.packageW=num((powerEnd.packageUJ-power.packageUJ)/1e6/dt)
    if(powerEnd.batteryUWh<power.batteryUWh && dt>=30) data.systemW=num((power.batteryUWh-powerEnd.batteryUWh)*.0036/dt)
    if (tracing) {
      const done=new Promise(resolve=>client.once('Tracing.tracingComplete',resolve))
      await client.send('Tracing.end')
      await done
      data.output=outputStats(times)
      data.paints=paints
      if (name!=='paused' && variant!=='static') {
        assert(data.output.fps,'Missing compositor events')
        if (process.env.MIN_FPS) assert(data.output.fps>=Number(process.env.MIN_FPS),JSON.stringify(data))
        if (process.env.MAX_LONG_GAPS) assert(data.output.longGaps<=Number(process.env.MAX_LONG_GAPS),JSON.stringify(data))
      }
    }
    let busy=0, resident=0, measured=false
    for(const [id,b] of after) {
      const a=before.get(id)
      const total=b['drm-total-cycles-rcs']-a?.['drm-total-cycles-rcs']
      if(total>0) {
        busy+=(b['drm-cycles-rcs']-a['drm-cycles-rcs'])/total/(b['drm-engine-capacity-rcs']||1)
        measured=true
      }
      for(const [k,v] of Object.entries(b)) if(k.startsWith('drm-resident-')) resident+=v
    }
    if(measured) data.renderEnginePct=num(100*busy)
    if(resident) data.residentMiB=num(resident/1024)
    if(gpu && end[gpu]!=null) data.gpuProcessCPU=num(100*(end[gpu]-start[gpu])/dt)
    data.renderer=second.renderer
    if(process.env.LOCAL_MODEL==='1')assert.equal(second.model,'local')
    if(process.env.EXPECT_WORLD==='1'){
      assert.equal(second.renderer,'world')
      const native=variant!=='balanced' && variant!=='efficiency'
      if(native)assert.deepEqual([second.width,second.height],
        [Math.round(width*deviceScaleFactor),Math.round(height*deviceScaleFactor)])
    }
    data.callbacksPerSec=num((second.ticks-first.ticks)/dt)
    if(renderer && renderer!=='auto' && ['aurora','winter','sunset','orbit','hex-bloom','hex-pulse'].includes(scene)) assert.equal(second.renderer,renderer)
    assert(first.focus && second.focus)
    const changed = first.draws !== second.draws || first.at !== second.at
    assert.equal(changed,name!=='paused' && variant!=='static',JSON.stringify({first,second,data}))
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
