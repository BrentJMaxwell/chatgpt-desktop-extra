import { check, SceneError } from './extra-binary.js'
import { validate, sceneName } from './extra-pack.js'

const dbName='desktop-extra.scenes.v1'
const limit=12
export const validId=id=>typeof id==='string' && /^[a-f0-9]{32}$/.test(id)
function failure(error){
  if(error instanceof SceneError)return error
  if(error?.name==='QuotaExceededError')
    return new SceneError('Local storage is full. Export your saved scenes, then free space or remove an unused scene.')
  if(error?.name==='ConstraintError')
    return new SceneError('A scene with this name already exists. Choose a different name or open the saved scene.')
  return new SceneError('Couldn’t access the local library. Reopen Local scenes to check what was saved. Check disk space and site storage permissions.')
}
function open(){
  return new Promise((resolve,reject)=>{
    let blocked=false
    const request=indexedDB.open(dbName,1)
    request.onupgradeneeded=()=>{
      const store=request.result.createObjectStore('scenes',{keyPath:'id'})
      store.createIndex('name','key',{unique:true})
      store.createIndex('summary',['pack.name','pack.world','kind'])
    }
    request.onblocked=()=>{
      blocked=true
      reject(new SceneError('Another window is holding the scene library open. Close other Extra windows and reload the list.'))
    }
    request.onerror=()=>reject(request.error)
    request.onsuccess=()=>{
      if(blocked)request.result.close()
      else resolve(request.result)
    }
  })
}

// No success until the transaction commits. The capacity check and unique
// insert share a write lock. Deletion targets an immutable ID, never a name.
async function transaction(write,work){
  let db
  try{
    db=await open()
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('scenes',write?'readwrite':'readonly')
      const store=tx.objectStore('scenes')
      let result,error
      tx.oncomplete=()=>resolve(result)
      tx.onabort=()=>reject(error||tx.error)
      function request(req,success){
        req.onsuccess=()=>guard(()=>success(req.result))
      }
      function guard(run){
        try{run()}catch(e){error=e; tx.abort()}
      }
      guard(()=>work(store,request,value=>{result=value}))
    })
  }catch(error){throw failure(error)}
  finally{db?.close()}
}

export async function addScene(candidate){
  const {pack,parts}=await validate(candidate)
  const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')
  const key=pack.name.normalize('NFKC').toLowerCase()
  await transaction(true,(store,request,done)=>{
    request(store.count(),count=>{
      check(count<limit,'The library holds 12 scenes. Export a scene, remove it, then save this one.')
      request(store.add({id,key,pack,kind:parts?'model':'preset'}),done)
    })
  })
  return {id,pack,parts}
}

export async function readSaved(id){
  check(validId(id),'Select a scene from the local library.')
  const entry=await transaction(false,(store,request,done)=>request(store.get(id),done))
  check(entry,'This scene is no longer in the library. Reload the list or import a backup.')
  const validated=await validate(entry.pack)
  return {id,...validated}
}

export function removeScene(id){
  check(validId(id),'Select the scene again before removing it.')
  return transaction(true,(store,request,done)=>{
    request(store.getKey(id),key=>{
      if(key===undefined)return done(false)
      request(store.delete(id),()=>done(true))
    })
  })
}

export function listScenes(){
  return transaction(false,(store,request,done)=>{
    // Read the index, not the model bytes for every saved scene.
    const list=[]
    request(store.index('summary').openKeyCursor(),cursor=>{
      if(!cursor||list.length===limit)return done(list)
      const [label,world,kind]=cursor.key
      if(validId(cursor.primaryKey)){
        let name
        try{name=sceneName(label)}catch{name='Unreadable scene'}
        list.push({id:cursor.primaryKey,name,world,kind})
      }
      cursor.continue()
    })
  })
}
