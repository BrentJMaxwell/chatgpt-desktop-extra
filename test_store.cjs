// Two real connections to the same profile exercise the IndexedDB write lock.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {example}=require('./tools/sample-scene.cjs')
const dir=process.env.EXTRA_ASSETS||'dist'
async function test(browser){
  const context=await browser.newContext()
  const a=await context.newPage(),b=await context.newPage(),errors=[]
  await context.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(!['test.local','quota.local'].includes(url.hostname))return route.abort()
    if(url.pathname==='/')return route.fulfill({body:'<!doctype html>',contentType:'text/html'})
    return route.fulfill({path:path.resolve(dir,path.basename(url.pathname))})
  })
  await Promise.all([a,b].map(page=>{
    page.on('pageerror',error=>errors.push(error.message))
    return page.goto('http://test.local/')
  }))
  for(const page of [a,b])await page.evaluate(async()=>{
    window.library=await import('/assets/extra-store.js')
    window.preset=(await import('/assets/extra-pack.js')).preset
  })
  const save=(page,name)=>page.evaluate(async name=>{
    try{return {id:(await library.addScene(preset(name,'cosy-study',{}))).id}}
    catch(e){return {error:e.message}}
  },name)
  const remove=(page,id)=>page.evaluate(id=>library.removeScene(id),id)
  const list=()=>a.evaluate(()=>library.listScenes())
  const pair=await Promise.all([save(a,'Winter study'),save(b,'winter  STUDY')])
  assert.equal(pair.filter(x=>x.id).length,1)
  assert.match(pair.find(x=>x.error).error,/already exists/)
  const old=pair.find(x=>x.id).id
  assert.equal(await remove(b,old),true)
  const {id}=await save(a,'Winter study')
  assert.notEqual(old,id)
  assert.equal(await remove(a,old),false,'stale confirmation removed a replacement')
  assert.equal((await list())[0].id,id)
  await assert.rejects(b.evaluate(key=>library.readSaved(key),old),/no longer/)
  // Abort after the add request resolves but before the transaction commits.
  const aborted=await b.evaluate(async()=>{
    const proto=IDBObjectStore.prototype, original=proto.add
    try{
      proto.add=function(...args){
        const request=original.apply(this,args)
        request.addEventListener('success',()=>this.transaction.abort())
        return request
      }
      await library.addScene(preset('Interrupted','cosy-study',{}))
      return false
    }catch{return true}finally{proto.add=original}
  })
  assert(aborted)
  assert.equal((await list()).length,1)
  // A fresh origin avoids a previously reserved quota for the open DB.
  const c=await context.newPage()
  const client=await context.newCDPSession(c)
  const origin='http://quota.local'
  await c.goto(origin)
  await c.evaluate(async()=>{window.library=await import('/assets/extra-store.js')})
  await client.send('Storage.overrideQuotaForOrigin',{origin,quotaSize:65536})
  try{
    const {scene}=await example()
    const budget=await client.send('Storage.getUsageAndQuota',{origin})
    assert(budget.overrideActive && budget.quota===65536 && budget.usage===0)
    const quota=await c.evaluate(async pack=>{
      try{await library.addScene(pack);return 'commit'}
      catch(e){return e.message}
    },scene)
    assert.match(quota,/storage is full/)
    assert.equal(await c.evaluate(async()=>(await library.listScenes()).length),0)
  }finally{
    await client.send('Storage.overrideQuotaForOrigin',{origin})
  }
  for(let i=0;i<10;i++)assert((await save(a,'Scene '+i)).id)
  const last=await Promise.all([save(a,'Final scene A'),save(b,'Final scene B')])
  assert.equal(last.filter(x=>x.id).length,1)
  assert.match(last.find(x=>x.error).error,/12 scenes/)
  assert.equal((await list()).length,12)
  assert.deepEqual(errors,[])
  await context.close()
  console.log('PASS two-window duplicate and capacity races, stale delete, interrupted save, quota failure and missing records')
}
;(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM})
  try{await test(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
