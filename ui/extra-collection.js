import { worlds } from './extra-scenes.js'
import { conditions } from './extra-conditions.js'
import { SceneError } from './extra-binary.js'
import { preset, placement, readScene, validate } from './extra-pack.js'
import { addScene, listScenes, readSaved, removeScene } from './extra-store.js'
import { localPanel, row } from './extra-panel.js'

function download(pack){
  const link=document.createElement('a')
  const url=URL.createObjectURL(new Blob([JSON.stringify(pack,null,2)+'\n'],{type:'application/json'}))
  link.href=url
  link.download=pack.name.replace(/[^a-z0-9]+/gi,'-').slice(0,48)+'.scene.json'
  link.click()
  // Give the desktop time to start the download before releasing the blob.
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}

export function collection(panel,api){
  const pane=localPanel(panel)
  const find=selector=>pane.querySelector(selector)
  const feedback=find('[data-feedback]'),picker=find('[type=file]')
  const title=find('[name=sceneTitle]'),details=find('details')
  const events=typeof BroadcastChannel==='function'?new BroadcastChannel('desktop-extra.scenes.v1'):null
  let epoch=0, draft, removing, busy=false
  function say(text,error=false){
    feedback.textContent=text
    feedback.hidden=!text
    feedback.classList.toggle('is-error',error)
    if(text)pane.scrollTop=0
  }
  function show(name){
    for(const key of ['list','edit','confirm'])find('[data-'+key+']').hidden=name!==key
    if(name!=='edit')draft=null
    if(name!=='confirm')removing=null
    say('')
  }
  function lock(value){
    busy=value
    for(const key of ['list','edit','confirm'])find('[data-'+key+']').inert=value
  }
  async function run(task){
    if(busy||pane.hidden)return
    const token=epoch
    const current=()=>token===epoch&&!pane.hidden&&panel.open
    lock(true)
    say('')
    try{await task(current)}catch(e){
      if(current())say(e instanceof SceneError ? e.message :
        'Couldn’t open the scene. Choose a readable local file, then reload the list before trying again.',true)
    }finally{if(current())lock(false)}
  }
  function selected(){
    const {world,environment,accent}=api.current()
    const active=api.active()?.pack
    return preset(active?.name||worlds[world][0],world,environment,accent,active?.model,active?.object)
  }
  function objectOptions(){
    const object=api.active()?.pack.object
    details.hidden=!object
    if(!object){details.open=false;return}
    for(const [key,value] of Object.entries(object)){
      const field=find('[name='+key+']')
      field.value=value
      if(field.type==='range')field.nextElementSibling.value=value+(key==='yaw'?'°':'%')
    }
  }
  details.oninput=event=>{
    const field=event.target,pack=api.active()?.pack
    if(!pack?.object || !Object.hasOwn(pack.object,field.name))return
    const value=field.type==='range'?field.valueAsNumber:field.value
    pack.object=placement({...pack.object,[field.name]:value})
    objectOptions()
    api.update()
  }
  function promptRemove(record){
    show('confirm')
    removing=record
    find('[data-warning]').textContent='Remove “'+record.name+'” from this device? Keep an exported copy if you might need it later.'
    find('[data-keep]').focus()
  }
  function list(records,loaded=true){
    const {world,available}=api.current()
    find('[data-export]').disabled=!available
    find('[data-import]').disabled=!loaded
    find('[data-copy]').disabled=!available||!loaded
    find('[data-instructions]').textContent='Choose an Extra scene JSON or a GLB up to 3 MiB. Models use '+worlds[world][0]+'. '+
      (available?'Use solid colours and embedded geometry.':'Select a 3D environment to save your own settings.')
    objectOptions()
    find('[data-blank]').hidden=!loaded||records.length!==0
    const elements=records.map(record=>{
      const choose=()=>run(async current=>{
        const value=await readSaved(record.id)
        if(!current())return
        api.use(value)
        list(records)
        say('Using '+value.pack.name+'.')
      })
      const save=()=>run(async current=>{
        const {pack}=await readSaved(record.id)
        if(current())download(pack)
      })
      const base=Object.hasOwn(worlds,record.world)?worlds[record.world][0]:'Unknown scene'
      return row(record,base,api.active(),choose,save,()=>promptRemove(record))
    })
    find('ul').replaceChildren(...elements)
  }
  async function reload(current,message=''){
    let records
    try{records=await listScenes()}catch(error){
      if(current())list([],false)
      throw error
    }
    if(!current())return
    if(api.active()&&!records.some(r=>r.id===api.active().id)){
      api.use(undefined)
      message='The saved scene was removed. Showing the built-in view.'
    }
    list(records)
    say(message)
  }
  function edit(pack,copy){
    show('edit')
    draft=pack
    title.value=copy?pack.name.slice(0,42)+' copy':pack.name
    find('[data-title]').textContent=copy?'Save current view':'Import local scene'
    find('[data-summary]').textContent=worlds[pack.world][0]+(pack.model?' with a 3D model':' with saved settings')+
      '. The scene stays in this desktop profile. Export a backup before clearing app data.'
    requestAnimationFrame(()=>{if(!busy && !pane.hidden && draft===pack){title.focus();title.select()}})
  }
  find('[data-import]').onclick=()=>picker.click()
  picker.onchange=()=>{
    const file=picker.files?.[0]
    picker.value=''
    if(!file)return
    run(async current=>{
      say('Checking the file…')
      const {pack}=await readScene(file,api.current())
      if(current())edit(pack,false)
    })
  }
  find('[data-export]').onclick=()=>run(async current=>{
    const {pack}=await validate(selected())
    if(current())download(pack)
  })
  find('[data-copy]').onclick=()=>edit(selected(),Boolean(api.active()))
  title.onkeydown=event=>{
    if(event.key==='Enter' && !event.isComposing){
      event.preventDefault()
      find('[data-add]').click()
    }
  }
  find('[data-add]').onclick=()=>run(async current=>{
    const saved=await addScene({...draft,name:title.value})
    events?.postMessage(null)
    if(!current())return
    api.use(saved)
    show('list')
    await reload(current,'Saved '+saved.pack.name+' on this device.')
  })
  find('[data-remove]').onclick=()=>run(async current=>{
    const id=removing.id
    const removed=await removeScene(id)
    events?.postMessage(null)
    if(api.active()?.id===id)api.use(undefined)
    if(!current())return
    show('list')
    await reload(current,removed?'Scene removed.':'That scene was already removed.')
  })
  function back(){
    show('list')
    run(reload)
  }
  find('[data-keep]').onclick=find('[data-cancel]').onclick=find('[data-reload]').onclick=back
  pane.onkeydown=event=>{
    if(event.key==='Escape' && find('[data-list]').hidden && !busy){
      event.preventDefault()
      event.stopPropagation()
      back()
    }
  }
  find('[data-exit]').onclick=()=>{api.close();panel.querySelector('[data-local]').focus()}
  if(events)events.onmessage=async()=>{
    if(!pane.hidden && !find('[data-list]').hidden)run(reload)
    else if(api.active()){
      const id=api.active().id
      try{
        const records=await listScenes()
        if(api.active()?.id===id&&!records.some(r=>r.id===id))api.use(undefined)
      }catch{ /* A failed read cannot establish removal. */ }
    }
  }
  return {
    async restore(saved){
      const value=await readSaved(saved.id)
      if(saved.environment)value.pack.environment=conditions(value.pack.world,saved.environment)
      if(value.parts && saved.object)value.pack.object=placement(saved.object)
      return value
    },
    close(){
      epoch++
      lock(false)
      pane.hidden=true
      show('list')
      details.open=false
    },
    open(){
      pane.hidden=false
      show('list')
      list([],false)
      run(reload)
      pane.scrollIntoView({block:'nearest'})
    }
  }
}
