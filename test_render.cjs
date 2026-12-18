// Emulate changes in scale on the same running page. No account or network access.
const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
const dir = process.env.EXTRA_ASSETS || 'dist'
const shots = process.env.EXTRA_SHOTS

async function fixture(browser, root, prefs, light = false) {
  const page = await browser.newPage({viewport:{width:1200,height:800}, colorScheme:light?'light':'dark'})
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
      return result
    }
    const origFill=CanvasRenderingContext2D.prototype.fillRect
    window.framesPainted=0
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
  assert.equal(await page.inputValue('[name=speed]'),'1.5')
  await page.waitForFunction(()=>document.querySelector('.extra-sample img')?.naturalWidth>0)
  const first=await page.evaluate(()=>framesPainted)
  await page.waitForTimeout(220)
  assert.equal(await page.evaluate(()=>framesPainted),first,'background repainted behind preview')
  assert(await page.locator('.extra-sample img[src]').count()<30)
  if(shots) await page.screenshot({path:shots+'/gallery.png'})
  await page.selectOption('[name=profile]','static')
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
  await page.locator('[data-scene=cde-snow-pines]').click()
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>stage.getAnimations().length>0)
  const time=()=>page.evaluate(()=>stage.getAnimations()[0].currentTime)
  const t=await time()
  await page.waitForTimeout(200)
  await page.setViewportSize({width:1152,height:700})
  await page.waitForTimeout(130)
  assert(await time()>t)
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.waitForTimeout(160)
  const frozen=await time()
  await page.waitForTimeout(220)
  assert.equal(await time(),frozen)
  assert.deepEqual(errors,[])
  await page.close()
  console.log('PASS Quality default, pixel sizes, scale transitions, preview, static, profiles, persistence, reduced motion')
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

;(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM})
  try{
    await test(browser)
    if(shots&&process.env.EXTRA_BASE) await compare(browser)
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
