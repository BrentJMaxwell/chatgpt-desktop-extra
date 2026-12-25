const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
const {fixture} = require('./test_render.cjs')

async function checkHex(browser) {
  const {page,errors}=await fixture(browser,process.env.EXTRA_ASSETS || 'dist',{scene:'hex-bloom',renderer:'canvas'})
  const pixels=()=>page.evaluate(()=>stage.querySelector('canvas').toDataURL())
  await page.waitForFunction(()=>framesPainted>2)
  const moving=await pixels()
  await page.waitForTimeout(250)
  assert(await pixels() !== moving,'Hex Bloom did not animate')
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.waitForFunction(()=>document.querySelector('[data-motion]').hidden)
  const paused=await pixels()
  await page.waitForTimeout(250)
  assert(await pixels() === paused,'Hex Bloom ignored reduced motion')
  await page.click('#extra-toggle')
  await page.fill('[type=search]','Hex Bloom')
  assert.equal(await page.locator('[data-scene="hex-bloom"] canvas').count(),1)
  assert(await page.locator('[name=renderer]').isVisible())
  const blend=()=>page.locator('#extra-stage').evaluate(el=>getComputedStyle(el).mixBlendMode)
  await page.evaluate(()=>document.documentElement.removeAttribute('data-theme'))
  assert.equal(await blend(),'lighten')
  await page.evaluate(()=>document.documentElement.dataset.theme='light')
  assert.equal(await blend(),'darken')
  await page.waitForFunction(()=>stage.querySelector('canvas').getContext('2d').getImageData(0,0,1,1).data[0]>200)
  await page.selectOption('[name=background]','off')
  assert(await page.locator('#extra-stage').isHidden())
  assert.deepEqual(errors,[])
  await page.close()
}

async function checkHexBlur(browser) {
  const {page,errors}=await fixture(browser,process.env.EXTRA_ASSETS||'dist',{scene:'aurora',blur:17})
  const expectBlur=async value=>{
    assert.equal(await page.inputValue('[name=blur]'),String(value))
    assert.equal(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--extra-blur')),value+'px')
  }
  await page.click('#extra-toggle')
  await expectBlur(17)
  await page.selectOption('[name=background]','hex-pulse')
  await expectBlur(10)
  await page.click('[data-scene="hex-bloom"]')
  await expectBlur(10)
  await page.locator('[name=blur]').press('Home')
  await expectBlur(0)
  await page.reload()
  await page.click('#extra-toggle')
  await page.click('[data-scene="hex-pulse"]')
  await expectBlur(0)
  await page.selectOption('[name=background]','aurora')
  await expectBlur(17)
  await page.evaluate(()=>localStorage.setItem('desktop-extra.appearance.v1',
    JSON.stringify({scene:'hex-bloom',blur:17,hexBlur:99})))
  await page.reload()
  await page.click('#extra-toggle')
  await expectBlur(10)
  assert.deepEqual(errors,[])
  await page.close()
}

async function checkHexInteraction(browser,renderer) {
  const {page,errors}=await fixture(browser,process.env.EXTRA_ASSETS||'dist',
    {scene:'hex-bloom',renderer,strength:70,blur:17})
  await page.waitForFunction(()=>framesPainted>2)
  assert.equal(await page.evaluate(()=>stage.firstElementChild.dataset.renderer),renderer)
  await page.evaluate(()=>{
    document.getElementById('root').innerHTML=
      '<div data-app-shell-frame data-app-shell-sidebar-open="true">'+
      '<aside data-sidebar-navigation-root style="position:fixed;inset:0 auto 0 0;width:204px">Projects</aside>'+
      '<aside data-app-shell-focus-area="right-panel" style="position:fixed;inset:0 0 0 auto;width:285px">Files</aside></div>'
  })
  const panels=()=>page.evaluate(()=>['::before','::after'].map(side=>{
    const s=getComputedStyle(stage.host,side)
    return [s.left,s.width,s.backdropFilter.split(' ')[0]]
  }))
  const glass=await page.evaluate(()=>['::before','::after'].map(side=>{
    const {opacity,maskImage,backgroundColor}=getComputedStyle(stage.host,side)
    return {opacity,maskImage,backgroundColor}
  }))
  for(const layer of glass) {
    assert.equal(layer.opacity,'1','Keep full filter strength away from the fade')
    assert.equal(layer.backgroundColor,'rgba(0, 0, 0, 0)','Keep the glass untinted')
    const stops=Array.from(layer.maskImage.matchAll(/([\d.]+)%/g),m=>Number(m[1]))
    assert(stops.length>=5 && stops.at(-1)>=60,'Ease the blur across most of each panel')
  }
  assert.deepEqual(await panels(),[['0px','204px','blur(3.75px)'],['915px','285px','blur(3.75px)']])
  assert.match(glass[0].maskImage,/linear-gradient\(to left, rgba\(0, 0, 0, 0\)/)
  assert.match(glass[1].maskImage,/linear-gradient\(to right, rgba\(0, 0, 0, 0\)/)
  const setBlur=value=>page.evaluate(value=>{
    const slider=document.querySelector('#extra-panel [name=blur]')
    slider.value=value
    slider.dispatchEvent(new Event('input'))
  },value)
  await setBlur(0)
  assert.deepEqual((await panels()).map(side=>side[2]),['blur(0px)','blur(0px)'])
  await setBlur(24)
  assert.deepEqual((await panels()).map(side=>side[2]),['blur(9px)','blur(9px)'])
  await setBlur(8)
  await page.evaluate(()=>{
    document.querySelector('[data-app-shell-frame]').dataset.appShellSidebarOpen='false'
    document.querySelector('[data-app-shell-focus-area]').style.width='205px'
  })
  assert.deepEqual(await panels(),[['0px','0px','blur(3px)'],['995px','205px','blur(3px)']])
  await page.evaluate(()=>document.querySelector('[data-app-shell-focus-area]').inert=true)
  assert.equal((await panels())[1][1],'0px')
  // Read the centre during the same frame as the GPU draw, before buffer discard.
  const brightness=()=>page.evaluate(()=>new Promise((resolve,reject)=>{
    const frame=framesPainted, deadline=performance.now()+1500
    requestAnimationFrame(function read(){
      if(performance.now()>deadline) return reject(Error('No hex frame'))
      if(framesPainted===frame) return requestAnimationFrame(read)
      const ctx=document.createElement('canvas').getContext('2d')
      ctx.drawImage(stage.firstElementChild,550,350,100,100,0,0,100,100)
      const pixels=ctx.getImageData(0,0,100,100).data
      let total=0
      for(let i=0;i<pixels.length;i+=4) total+=pixels[i]
      resolve(total)
    })
  }))
  const original=await brightness()
  await page.mouse.move(600,400)
  await page.waitForTimeout(120)
  const lit=await brightness()
  assert(lit>original+5000,'Hexes did not brighten near the mouse')
  await page.waitForTimeout(900)
  assert(await brightness()<lit-5000,'Highlight did not fade')
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.waitForFunction(()=>document.querySelector('[data-motion]').hidden)
  const frozen=await page.evaluate(()=>framesPainted)
  await page.mouse.move(670,350,{steps:5})
  assert.equal(await page.evaluate(()=>framesPainted),frozen)
  assert.deepEqual(errors,[])
  await page.close()
}

async function checkPulse(browser) {
  const {page,errors}=await fixture(browser,process.env.EXTRA_ASSETS || 'dist',{scene:'hex-pulse',motion:false})
  const gpu=await page.evaluate(()=>stage.firstElementChild.dataset.renderer==='gpu')
  if(process.env.EXTRA_GPU) assert(gpu,'Hex Pulse did not select WebGL2 automatically')
  const result=await page.evaluate(async gpu=>{
    const {hexBloom,pulseAt}=await import('/assets/extra-hex.js')
    const {hexRenderer}=await import('/assets/extra-hex-gpu.js')
    const {themes}=await import('/assets/extra-scenes.js')
    const starts=[]
    for(let t=0;t<3600;t+=.25) {
      const pulse=pulseAt(t,42)
      if(pulse && pulse.wave[0]*9<.25) starts.push(t)
    }
    const w=960,h=600
    const surface=document.createElement('canvas')
    surface.width=w
    surface.height=h
    const ctx=surface.cloneNode().getContext('2d',{willReadFrequently:true})
    const draw=gpu && hexRenderer(surface,()=>{},'hex-pulse')
    const frames=[]
    for(const mode of ['dark','light']) {
      const [,base,ink]=themes['hex-pulse'][mode]
      // Neutral junctions let us distinguish a yellow wave from the normal gold dots.
      const accent=ink
      for(const t of [2.6,6.4,9.25]) {
        hexBloom(ctx,w,h,t,base,ink,accent,pulseAt(t))
        const reference=ctx.getImageData(0,0,w,h).data
        if(draw) {
          draw(t,w,h,accent,base,ink)
          ctx.drawImage(surface,0,0)
        }
        const pixels=ctx.getImageData(0,0,w,h).data
        let error=0, left=0, right=0
        const colours=new Set()
        for(let i=0;i<pixels.length;i+=4) {
          error+=Math.abs(reference[i]-pixels[i])
          const r=pixels[i], g=pixels[i+1], b=pixels[i+2]
          if(Math.max(r,g,b)-Math.min(r,g,b)>55) {
            colours.add(b>r ? '#40adff' : g>b ? '#ffed76' : '#ff2178')
            if((i/4)%w<w/2) left++
            else right++
          }
        }
        frames.push({left,right,error:error/(w*h),colours:[...colours]})
      }
    }
    if(draw) draw.dispose()
    return {starts,frames,tints:starts.map(t=>pulseAt(t,42).tint),first:pulseAt(2.6).tint}
  },gpu)
  const gaps=result.starts.slice(1).map((t,i)=>t-result.starts[i])
  const average=gaps.reduce((sum,gap)=>sum+gap,0)/gaps.length
  assert(Math.abs(average-30)<.1,'Expected one pulse every 30 seconds on average')
  assert(gaps.every(gap=>gap>=20 && gap<=40),'Unexpected pulse timing')
  assert(Math.min(...gaps)<24 && Math.max(...gaps)>36,'Pulse starts lack variation')
  for(const i of [0,3]) {
    const [a,b,quiet]=result.frames.slice(i,i+3)
    assert.equal(a.colours.length,1,'Multiple colours in a single wave')
    assert.deepEqual(a.colours,[result.first])
    assert.deepEqual(b.colours,a.colours,'Wave changed colour as it travelled')
    assert((a.left>100 && b.right>100) || (a.right>100 && b.left>100),'Wave did not cross the mesh')
    assert.equal(quiet.left+quiet.right,0,'Wave did not dissipate')
    assert(quiet.error<.8,'Resting mesh differs from Hex Bloom')
  }
  assert.deepEqual([...new Set(result.tints)].sort(),['#40adff','#ff2178','#ffed76'])
  if(gpu) {
    await page.evaluate(()=>stage.firstElementChild.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
    await page.waitForFunction(()=>stage.firstElementChild.dataset.renderer==='canvas')
  }
  assert.deepEqual(errors,[])
  await page.close()
}

;(async () => {
  const executablePath = process.env.CHROMIUM
  if (process.env.EXTRA_GPU) {
    const gpu = await chromium.launch({ executablePath, args:['--enable-gpu','--use-gl=angle','--use-angle=gl'] })
    try {
      await checkHexInteraction(gpu,'gpu')
      await checkPulse(gpu)
    } finally { await gpu.close() }
  }
  const browser = await chromium.launch({ executablePath })
  try {
    await checkHexBlur(browser)
    await checkHex(browser)
    await checkHexInteraction(browser,'canvas')
    if (!process.env.EXTRA_GPU) await checkPulse(browser)
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
    const errors = []
    page.on('pageerror', (e) => {
      console.error(e)
      errors.push(e)
    })
    await page.route('http://test.local/**', (route) => {
      const file = path.basename(route.request().url())
      if (file === 'test.local')
        return route.fulfill({
          contentType: 'text/html',
          body: '<html data-theme="dark"><body style="background:#19191b"><div id="root"></div><script type="module" src="/assets/desktop-extra.js"></script></body></html>',
        })
      if (!/^(desktop-extra|extra-[a-z0-9-]+)\.(js|css|svg|webp)$/.test(file)) return route.abort()
      return route.fulfill({ path: path.join(process.cwd(), process.env.EXTRA_ASSETS || 'dist', file) })
    })
    page.setDefaultTimeout(3000)
    await page.goto('http://test.local/')
    await page.click('#extra-toggle')
    await page.waitForTimeout(300)
    const count = () => page.locator('[data-scene]').count()
    assert.equal(await count(), 157)
    const select = (id) => page.click('[data-scene="' + id + '"]')
    await select('cde-honu-lagoon')
    await page.waitForTimeout(500)
    await page.click('[data-save]')
    await page.selectOption('[aria-label="Collection"]', 'saved')
    assert.equal(await count(), 1)
    await page.fill('[type=search]', 'none!')
    assert.equal(await count(), 0)
    await page.keyboard.press('Escape')
    await page.reload()
    await page.click('#extra-toggle')
    assert.equal(await page.textContent('#extra-panel strong'), 'Honu Lagoon')
    await page.selectOption('[aria-label="Collection"]', 'saved')
    assert.equal(await count(), 1)
    await page.selectOption('[aria-label="Collection"]', 'linux')
    await select('cde-cachyos')
    await page.waitForTimeout(250)
    await page.selectOption('[aria-label="Collection"]', 'community')
    await select('cde-cherry-blossom')
    await page.selectOption('[name=background]', 'cde-snow-pines')
    await page.click('[data-motion]')
    await page.waitForTimeout(250)
    const snap = () => page.locator('.extra-preview').screenshot()
    const a = await snap()
    await page.waitForTimeout(300)
    assert(a.equals(await snap()), 'not paused')
    await page.click('[data-motion]')
    await page.waitForTimeout(400)
    assert(!a.equals(await snap()), 'not moving')
    await page.setViewportSize({ width: 360, height: 680 })
    await page.evaluate(() => {
      document.documentElement.dataset.theme = 'light'
    })
    await page.waitForTimeout(150)
    assert(
      await page.evaluate(
        () =>
          document.querySelector('dialog').scrollWidth <= document.querySelector('dialog').clientWidth + 1,
      ),
    )
    await page.setViewportSize({ width: 1200, height: 800 })
    await page.evaluate(() => (document.documentElement.style.fontSize = '20px'))
    assert(
      await page.evaluate(
        () =>
          document.querySelector('.extra-scenes').scrollHeight >
          document.querySelector('.extra-scenes').clientHeight,
      ),
    )
    await page.selectOption('[aria-label="Collection"]', '')
    const info = await page.evaluate(async () => {
      const { themes, svgFor, animated } = await import('/assets/extra-scenes.js')
      const failure = []
      for (const mode of ['dark', 'light']) {
        document.documentElement.dataset.theme = mode
        await new Promise((r) => requestAnimationFrame(r))
        for (const id of Object.keys(themes)) {
          const svg = await svgFor(id, mode)
          if (svg) {
            const node = document.createElement('div')
            document.body.append(node)
            const root = node.attachShadow({ mode: 'open' })
            root.innerHTML = svg
            if (!root.getAnimations().length) failure.push(id + '-' + mode)
            node.remove()
          }
          document.querySelector('[data-scene="' + id + '"]').click()
          if (document.querySelector('#extra-panel strong').textContent !== themes[id].name) throw Error(id)
        }
      }
      return [Object.keys(themes).filter(animated).length, failure]
    })

    assert.deepEqual(info, [71, []])
    await select('off')
    assert.equal(await page.locator('[data-extra-palette],[data-extra-theme]').count(), 0)
    assert.equal(errors.length, 0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await select('cde-cachyos')
    assert(await page.locator('[data-motion]').isHidden())
    assert(await page.locator('[name=speed]').isDisabled())
    await page.click('[data-reset]')
    assert.equal(await page.textContent('#extra-panel strong'), 'Northern lights')
    console.log('All 157 theme choices passed in both modes')
  } finally {
    await browser.close()
  }
})()
