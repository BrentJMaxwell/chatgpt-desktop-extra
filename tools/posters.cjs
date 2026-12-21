// Developer-only. Render stills with the same shaders and camera as the live scenes.
const { chromium } = require('playwright')
const { mkdirSync, writeFileSync } = require('node:fs')
const path = require('node:path')

;(async()=>{
  const { worlds } = await import('../ui/extra-scenes.js')
  const root = path.resolve(__dirname,'../ui')
  mkdirSync(path.join(root,'posters'),{recursive:true})
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM,
    args:['--enable-gpu','--use-gl=angle','--use-angle=gl']})
  try {
    const page = await browser.newPage()
    await page.route('**/*',route=>{
      const url = new URL(route.request().url())
      if(url.hostname!=='scene.test')return route.abort()
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'})
      if(!/^\/extra-[a-z-]+\.js$/.test(url.pathname))return route.abort()
      return route.fulfill({path:path.join(root,path.basename(url.pathname))})
    })
    await page.goto('http://scene.test/')
    for(const [id,[,accent]] of Object.entries(worlds)){
      const images = await page.evaluate(async ([id,accent])=>{
        const { loadWorld }=await import('./extra-world.js')
        const canvas=document.createElement('canvas')
        const draw=(await loadWorld(id))(canvas,()=>{throw Error('Graphics context lost')})
        try {
          return [3840,480].map(width=>{
            canvas.width=width
            canvas.height=width*9/16
            draw(7,width,canvas.height,accent)
            const url=canvas.toDataURL('image/webp',width===480?.9:.94)
            if(!url.startsWith('data:image/webp;base64,'))throw Error('Could not save '+id)
            return url.split(',')[1]
          })
        } finally { draw.dispose() }
      },[id,accent])
      for(const [i,kind] of ['still','thumb'].entries()){
        const name='extra-'+kind+'-'+id+'.webp'
        writeFileSync(path.join(root,'posters',name),Buffer.from(images[i],'base64'))
      }
      console.log(id)
    }
  } finally { await browser.close() }
})().catch(error=>{console.error(error);process.exitCode=1})
