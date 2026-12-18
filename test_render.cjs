// Emulate changes in scale on the same running page. No account or network access.
const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
const dir = process.env.EXTRA_ASSETS || 'dist'
const shots = process.env.EXTRA_SHOTS

async function fixture(browser, root, prefs, light = false, deviceScaleFactor = 1) {
  const page = await browser.newPage({viewport:{width:1200,height:800}, deviceScaleFactor, colorScheme:light?'light':'dark'})
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.hostname !== 'test.local') return route.abort()
    if (url.pathname === '/') return route.fulfill({contentType:'text/html', body:
      '<html data-theme="'+(light?'light':'dark')+'"><body style="background:'+(light?'#eee':'#19191b')+
      '"><div id="root"></div><script type="module" src="/assets/desktop-extra.js"></script></body></html>'})
    return route.fulfill({path:path.resolve(root,path.basename(url.pathname))})
  })
  await page.addInitScript(initial=>{
    if (!localStorage.getItem('desktop-extra.appearance.v1')) localStorage.setItem('desktop-extra.appearance.v1',JSON.stringify(initial))
    const orig=Element.prototype.attachShadow
    Element.prototype.attachShadow=function(options){
      const result=orig.call(this,options)
      if (this.id==='extra-stage') window.stage=result
      if (this.classList.contains('extra-art')) window.preview=result
      return result
    }
    const origFill=CanvasRenderingContext2D.prototype.fillRect
    window.framesPainted=0
    const submit=WebGL2RenderingContext.prototype.drawArrays
    WebGL2RenderingContext.prototype.drawArrays=function(mode,...args){
      if(mode===this.TRIANGLES && this.canvas.getRootNode()===window.stage) window.framesPainted++
      return submit.call(this,mode,...args)
    }
    CanvasRenderingContext2D.prototype.fillRect=function(...args){
      if(this.canvas.getRootNode()===window.stage) window.framesPainted++
      return origFill.apply(this,args)
    }
  },prefs)
  page.setDefaultTimeout(5000)
  await page.goto('http://test.local/')
  await page.waitForFunction(()=>window.stage?.firstElementChild)
  return {page,errors}
}

async function test(browser) {
  const {page,errors} = await fixture(browser,dir,{scene:'winter',speed:1.5})
  const client=await page.context().newCDPSession(page)
  const setScreen=async(width,height,scale)=>{
    await client.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:scale,mobile:false})
    await page.waitForFunction(([w,h])=>{
      const canvas=stage.querySelector('canvas')
      return canvas.width===w && canvas.height===h
    },[Math.round(width*scale),Math.round(height*scale)])
  }
  await page.evaluate(()=>{window.original=stage.firstElementChild})
  for(const [w,h,dpr] of [[1800,1125,1.6],[2194,1234,1.75],[1200,810,1.7],[1200,810,1.75],[1200,810,1.6],[1200,800,1]]){
    await setScreen(w,h,dpr)
    assert(await page.evaluate(()=>stage.firstElementChild===window.original))
  }
  await page.click('#extra-toggle')
  assert.equal(await page.inputValue('[name=profile]'),'quality')
  assert.equal(await page.inputValue('[name=pacing]'),'sync')
  assert.equal(await page.inputValue('[name=speed]'),'1.5')
  await page.waitForFunction(()=>document.querySelector('.extra-sample img')?.naturalWidth>0)
  const first=await page.evaluate(()=>framesPainted)
  await page.waitForTimeout(220)
  assert.equal(await page.evaluate(()=>framesPainted),first,'background repainted behind preview')
  assert(await page.locator('.extra-sample img[src]').count()<30)
  if(shots) await page.screenshot({path:shots+'/gallery.png'})
  await page.selectOption('[name=pacing]','smooth')
  await page.selectOption('[name=profile]','static')
  assert(await page.locator('[name=pacing]').isHidden())
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>!document.querySelector('[data-scene]'))
  await page.reload()
  await page.waitForFunction(()=>window.stage?.firstElementChild)
  await page.waitForTimeout(150)
  const still=await page.evaluate(()=>framesPainted)
  await page.waitForTimeout(240)
  assert.equal(await page.evaluate(()=>framesPainted),still,'static mode moved')
  await page.click('#extra-toggle')
  assert.equal(await page.inputValue('[name=profile]'),'static')
  for(const profile of ['balanced','efficiency','quality']){
    await page.selectOption('[name=profile]',profile)
    const count=await page.evaluate(()=>framesPainted)
    await page.keyboard.press('Escape')
    await page.waitForFunction(n=>framesPainted>n+1,count)
    assert.equal(await page.evaluate(()=>stage.firstElementChild.width),profile==='efficiency'?960:1200)
    await page.click('#extra-toggle')
  }
  assert.equal(await page.inputValue('[name=pacing]'),'smooth')
  await page.selectOption('[name=pacing]','original')
  await page.locator('[data-scene=cde-snow-pines]').click()
  assert(await page.locator('[name=pacing]').isHidden())
  await page.keyboard.press('Escape')
  // The SVG can exist while paused behind the preview. Wait for the close
  // handler and the native animation to start before sampling its timeline.
  await page.waitForFunction(()=>{
    const first=stage.getAnimations()[0]
    return !document.querySelector('[data-scene]') && first?.playState==='running' && !first.pending
  })
  await page.evaluate(()=>{window.snowTimeline=stage.getAnimations()[0]})
  const time=()=>page.evaluate(()=>stage.getAnimations()[0].currentTime)
  const t=await time()
  await page.waitForTimeout(200)
  const beforeResize=await time()
  assert(beforeResize>t,'Snow Pines did not resume after closing the gallery')
  await page.setViewportSize({width:1152,height:700})
  await page.waitForTimeout(130)
  assert(await page.evaluate(()=>stage.getAnimations()[0]===snowTimeline),'Resize restarted the Snow Pines timeline')
  assert(await time()>beforeResize,'Snow Pines did not advance across the resize')
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.waitForTimeout(160)
  const frozen=await time()
  await page.waitForTimeout(220)
  assert.equal(await time(),frozen)
  assert.deepEqual(errors,[])
  await page.close()
  console.log('PASS Quality default, pixel sizes, scale transitions, preview, static, profiles, persistence, reduced motion')
}

// Drive the actual animation loop with display timestamps, including a
// monitor change on the same surface. No dependency on the CI display rate.
async function checkPacing(browser) {
  const {page,errors}=await fixture(browser,dir,{scene:'winter',motion:false})
  const samples=await page.evaluate(async()=>{
    const {motion}=await import('/assets/extra-motion.js')
    let now=0,id=0
    const pending=new Map(), draws=[]
    Object.defineProperty(performance,'now',{value:()=>now})
    window.requestAnimationFrame=fn=>{pending.set(++id,fn);return id}
    window.cancelAnimationFrame=key=>pending.delete(key)
    const surface=()=>document.createElement('div')
    const update=motion(surface(),surface(),(_,scene,palette,time)=>draws.push(time))
    const results=[]
    for(const pacing of ['sync','smooth','original']){
      const state={scene:'aurora',profile:'quality',pacing,speed:1.5,play:true}
      update(state)
      for(const hz of [50,60,90,120,144,50]){
        const start=now, gaps=[]
        let last=0,maxError=0
        for(let i=1;i<=hz*4;i++){
          now=start+i*1000/hz+(pacing==='original'?0:[0,.1,-.1][i%3])
          const count=draws.length
          for(const [key,fn] of [...pending]){pending.delete(key);fn(now)}
          if(draws.length>count){
            if(last) gaps.push(i-last)
            last=i
            maxError=Math.max(maxError,Math.abs(draws.at(-1)-now*1.5/1000))
          }
        }
        results.push({pacing,hz,count:gaps.length+1,min:Math.min(...gaps),max:Math.max(...gaps),maxError})
      }
      update({...state,play:false})
      if(pending.size) throw Error('Paused loop kept running')
    }
    update({scene:'aurora',profile:'quality',pacing:'sync',speed:1,play:true})
    for(const hidden of [true,false]){
      let paused=true
      if(hidden) Object.defineProperty(document,'hidden',{get:()=>paused})
      else Object.defineProperty(document,'hasFocus',{value:()=>!paused})
      const notify=()=>hidden ? document.dispatchEvent(new Event('visibilitychange')) :
        window.dispatchEvent(new Event(paused?'blur':'focus'))
      notify()
      if(pending.size) throw Error('Inactive window kept running')
      const frozen=draws.at(-1)
      now+=5000
      paused=false
      notify()
      if(pending.size!==1 || draws.at(-1)!==frozen) throw Error('Resume jumped or duplicated the loop')
    }
    return results
  })
  for(const row of samples){
    const {pacing,hz,count,min,max,maxError}=row
    const target=pacing==='original'?hz/Math.ceil(hz*.04):Math.min(hz,60)/(pacing==='smooth'?2:1)
    assert(Math.abs(count-target*4)<=1,JSON.stringify(row))
    assert(max-min<=1 && maxError<.00001,JSON.stringify(row))
  }
  assert.deepEqual(errors,[])
  await page.close()
  console.log('PASS pacing, screen changes, speed and pause at 50/60/90/120/144 Hz, visibility and focus')
}

async function checkRenderer(browser) {
  const {page,errors}=await fixture(browser,dir,{scene:'aurora',motion:false})
  const surface=()=>page.evaluate(()=>stage.querySelector('canvas')?.dataset.renderer)
  const accelerated=await surface()==='gpu'
  if(process.env.EXTRA_GPU) assert(accelerated,'Northern Lights did not use WebGL2')
  if(accelerated){
    // Compare the unmasked art, so muted or missing layers cannot hide behind the UI.
    await page.addStyleTag({content:'#extra-stage{opacity:1!important;mask-image:none!important;mix-blend-mode:normal!important}#extra-toggle{visibility:hidden}'})
    for (const id of ['winter','sunset','orbit','aurora']) {
      await page.evaluate(()=>document.querySelector('#extra-toggle').click())
      await page.click('[data-scene='+id+']')
      if (id==='winter') {
        await page.evaluate(()=>Object.defineProperty(navigator,'deviceMemory',{value:2,configurable:true}))
        await page.selectOption('[name=renderer]','auto')
        assert.equal(await surface(),'canvas')
      }
      await page.selectOption('[name=renderer]','gpu')
      if (id==='winter') await page.evaluate(()=>{delete navigator.deviceMemory})
      await page.keyboard.press('Escape')
      await page.waitForFunction(()=>stage.firstElementChild.dataset.renderer==='gpu')
      const shader=await page.screenshot()
      await page.evaluate(()=>document.querySelector('#extra-toggle').click())
      await page.selectOption('[name=renderer]','canvas')
      await page.keyboard.press('Escape')
      await page.waitForFunction(()=>stage.firstElementChild.dataset.renderer==='canvas')
      const canvas=await page.screenshot()
      const accuracy=await page.evaluate(async images=>{
        const arrays=[]
        for(const src of images){
          const bmp=await createImageBitmap(await (await fetch('data:image/png;base64,'+src)).blob())
          const ctx=new OffscreenCanvas(bmp.width,bmp.height).getContext('2d')
          ctx.drawImage(bmp,0,0)
          arrays.push(ctx.getImageData(0,0,bmp.width,bmp.height).data)
        }
        let absolute=0,large=0
        for(let i=0;i<arrays[0].length;i++){
          const delta=Math.abs(arrays[0][i]-arrays[1][i])
          absolute+=delta
          if(delta>12) large++
        }
        return {mean:absolute/arrays[0].length,large:large/arrays[0].length}
      },[shader.toString('base64'),canvas.toString('base64')])
      assert(accuracy.mean<1 && accuracy.large<.001,id+' '+JSON.stringify(accuracy))
    }
    await page.evaluate(()=>document.querySelector('#extra-toggle').click())
    await page.selectOption('[name=renderer]','gpu')
    await page.click('[data-motion]')
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>stage.firstElementChild.dataset.renderer==='gpu')
    const client=await page.context().newCDPSession(page)
    for(const [width,height,deviceScaleFactor] of [[2194,1234,1.75],[1800,1125,1.6],[1200,800,1]]){
      await client.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,mobile:false})
      await page.waitForFunction(([w,h])=>{
        const gl=stage.firstElementChild.getContext('webgl2')
        return gl?.drawingBufferWidth===w && gl.drawingBufferHeight===h
      },[Math.round(width*deviceScaleFactor),Math.round(height*deviceScaleFactor)])
    }
    await page.evaluate(()=>{
      window.framesPainted=0
      const gl=stage.querySelector('canvas').getContext('webgl2')
      gl.getExtension('WEBGL_lose_context').loseContext()
    })
    await page.waitForFunction(()=>stage.querySelector('canvas')?.dataset.renderer==='canvas')
    await page.waitForFunction(()=>window.framesPainted>2)
  }
  await page.evaluate(()=>document.querySelector('#extra-toggle').click())
  assert.equal(await page.inputValue('[name=renderer]'),accelerated?'gpu':'auto')
  assert.match(await page.textContent('#extra-panel footer [role=status]'),/Using Canvas/)
  await page.selectOption('[name=renderer]','canvas')
  await page.keyboard.press('Escape')
  assert.equal(await surface(),'canvas')
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type==='webgl2' ? null : get.call(this,type,...args)
    }
    localStorage.setItem('desktop-extra.appearance.v1',JSON.stringify({scene:'aurora',renderer:'gpu',motion:true}))
  })
  await page.reload()
  await page.waitForFunction(()=>window.framesPainted>2)
  assert.equal(await surface(),'canvas')
  await page.click('#extra-toggle')
  await page.click('[data-diagnostics]')
  await page.waitForFunction(()=>document.querySelector('#extra-metrics').textContent.includes('fps'))
  const metrics=()=>page.innerText('#extra-metrics')
  assert.match(await metrics(),/Canvas 2D/)
  assert.match(await metrics(),/1200 × 800/)
  assert.match(await metrics(),/Fallback/)
  assert(await page.locator('.extra-scenes').isHidden())
  await page.click('[data-motion]')
  await page.waitForFunction(()=>document.querySelector('#extra-metrics').textContent.includes('Paused'))
  await page.keyboard.press('Escape')
  await page.click('#extra-toggle')
  assert(await page.locator('#extra-metrics').isHidden())
  assert.deepEqual(errors,[])
  await page.close()
  console.log('PASS renderer selection, WebGL2 unavailable'+(accelerated?', GPU drawing and context loss':''))
}

async function checkAurora(browser) {
  const {page,errors} = await fixture(browser,dir,{scene:'aurora',motion:false,renderer:'canvas'},false,1.5)
  for (const width of [1198,1200]) {
    await page.setViewportSize({width,height:731})
    await page.waitForFunction(w=>stage.querySelector('canvas').width===w,width*1.5)
    // A fractional join leaves a continuous vertical line through the gradient.
    // Allow short crossings of the band edges, mountains and stars.
    const longest = await page.evaluate(()=>{
      const c=stage.querySelector('canvas')
      const data=c.getContext('2d').getImageData(Math.floor(c.width/2)-2,0,5,c.height).data
      let max=0,run=0
      for(let i=0;i<data.length;i+=20){
        const jump=[4,8,12].some(x=>Math.abs(data[i+x+1]-data[i+1])>3)
        run=jump?run+1:0
        max=Math.max(max,run)
      }
      return max
    })
    assert(longest<40,'Aurora has a vertical seam at '+width)
  }
  assert.deepEqual(errors,[])
  await page.close()
}

async function checkSnow(browser) {
  const {page,errors}=await fixture(browser,dir,{scene:'cde-snow-pines',motion:false},false,1.75)
  await page.setViewportSize({width:2194,height:1234})
  await page.addStyleTag({content:'#extra-stage{opacity:1!important;mask-image:none!important;mix-blend-mode:normal!important}'})
  const details=await page.evaluate(()=>{
    const flakes=[...stage.querySelectorAll('text.a,text.b,text.c')]
    const marks=[...stage.querySelectorAll('.settle>*')]
    return {
      falling:flakes.map(e=>e.textContent).join('').length,
      settled:marks.map(e=>e.textContent).join('').length,
      cells:marks.reduce((n,e)=>n+(e.getAttribute('d')?.match(/M/g)?.length||0),0),
      maxWidth:Math.max(...marks.map(e=>e.getBBox().width)),
      motion:stage.getAnimations().filter(a=>/^(fall.|sway)$/.test(a.animationName)).length
    }
  })
  assert.equal(details.falling,512)
  assert.equal(details.settled,206)
  assert.equal(details.cells,206)
  assert.equal(details.motion,10)
  assert(details.maxWidth<1000,'Sparse snow spans the whole scene')
  let firstY
  for(const t of [0,1475,17000,38813]){
    const y=await page.evaluate(async t=>{
      for(const a of stage.getAnimations()) a.currentTime=t
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      return stage.querySelector('text.a').getBoundingClientRect().y
    },t)
    if(t===0) firstY=y
    else assert.notEqual(y,firstY)
    // Read the composited image. Missing GPU tiles still have valid DOM bounds.
    const png=await page.screenshot()
    const colours=await page.evaluate(async bytes=>{
      const image=await createImageBitmap(new Blob([Uint8Array.fromBase64(bytes)],{type:'image/png'}))
      const c=new OffscreenCanvas(3840,2160).getContext('2d',{willReadFrequently:true})
      c.drawImage(image,0,0)
      image.close()
      return [[1920,2120],[3300,1780],[320,1850],[3800,1990]].map(([x,y])=>[...c.getImageData(x,y,1,1).data])
    },png.toString('base64'))
    const [ground,roof,left,right]=colours
    assert(ground[2]>95 && ground[1]>51 && roof[2]>125 && left[1]>50 && right[1]>50,
      'Missing Snow Pines scenery at '+t+' ms '+JSON.stringify(colours))
  }
  assert.deepEqual(errors,[])
  await page.close()
}

async function compare(browser){
  for(const [key,root] of [['baseline',process.env.EXTRA_BASE],['quality',dir]]) {
    for(const light of [false,true]){
      const {page,errors}=await fixture(browser,root,{scene:'aurora',motion:false},light)
      await page.addStyleTag({content:'#extra-stage{opacity:1!important;mask-image:none!important;mix-blend-mode:normal!important}#extra-toggle{visibility:hidden}'})
      for (const id of ['aurora','winter','sunset','orbit','cde-snow-pines','cde-gta-i','cde-honu-lagoon']) {
        await page.evaluate(id=>{
          document.querySelector('#extra-toggle').click()
          document.querySelector('[data-scene="'+id+'"]').click()
          document.querySelector('dialog').close()
        },id)
        await page.waitForTimeout(300)
        for(const t of id.startsWith('cde-')?[0,17000]:[0]){
          await page.evaluate(t=>{for(const a of stage.getAnimations()){a.pause();a.currentTime=t}},t)
          await page.waitForTimeout(120)
          await page.screenshot({path:shots+'/'+key+'-'+id+'-'+light+'-'+t+'.png'})
        }
      }
      assert.deepEqual(errors,[])
      await page.close()
    }
  }
}

module.exports={fixture}
if(require.main===module) (async()=>{
  const args=process.env.EXTRA_GPU ? ['--enable-gpu','--use-gl=angle','--use-angle=gl'] : []
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args})
  try{
    await checkPacing(browser)
    await test(browser)
    await checkRenderer(browser)
    await checkAurora(browser)
    await checkSnow(browser)
    console.log('PASS fractional Aurora joins and 4K Snow Pines scenery, detail and motion')
    if(shots&&process.env.EXTRA_BASE) await compare(browser)
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
