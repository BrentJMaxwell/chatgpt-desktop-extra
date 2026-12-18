// Load file handling and IndexedDB only after opening Local scenes or
// restoring a previously selected pack. Ordinary themes never open a database.
export function localLibrary(panel,{current,apply,showGallery,update}){
  const button=panel.querySelector('[data-local]')
  const note=panel.querySelector('[data-local-note]')
  let active, library, generation=0, opening=0, pending
  function status(text){
    note.hidden=!text
    note.querySelector('span').textContent=text
  }
  function detach(){
    generation++
    active=pending=undefined
    status('')
  }
  function use(value,restore=false){
    detach()
    active=value
    apply(value,restore)
  }
  function close(){
    opening++
    button.setAttribute('aria-expanded','false')
    button.textContent='Local scenes'
    library?.close()
  }
  async function load(){
    if(!library){
      const {collection}=await import('./extra-collection.js')
      library??=collection(panel,{current,active:()=>active,use,close,update})
    }
    return library
  }
  async function restore(saved){
    const request=++generation
    pending=saved
    try{
      const value=await (await load()).restore(saved)
      if(request===generation && current().world===value.pack.world)use(value,true)
    }catch{
      if(request===generation)status('Couldn’t restore the local scene. Showing the base view. Retry or open Local scenes to import a backup.')
    }
  }
  button.onclick=async()=>{
    if(button.getAttribute('aria-expanded')==='true'){close();return}
    showGallery()
    const request=++opening
    try{
      const view=await load()
      if(request!==opening||!panel.open)return
      button.setAttribute('aria-expanded','true')
      button.textContent='Show themes'
      view.open()
    }catch{
      status('Couldn’t load Local scenes. Reopen Extra or reinstall the package if this continues.')
    }
  }
  note.querySelector('[data-base]').onclick=()=>use(undefined)
  note.querySelector('[data-reload-local]').onclick=()=>{
    if(pending)restore(pending)
    else button.click()
  }
  return {detach,close,restore,
    get active(){return active},
    get saved(){
      if(!active)return pending
      const {id,pack:{environment,object}}=active
      return {id,environment,object}
    }
  }
}
