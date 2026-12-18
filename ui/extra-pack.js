import { worlds } from './extra-scenes.js'
import { conditions } from './extra-conditions.js'
import { check, fields, maxModel, SceneError } from './extra-binary.js'

const format='chatgpt-extra.scene'
const maxJson=4*1024*1024+8192
export const defaults={position:'left',size:85,spin:'slow',yaw:0,height:0}
export function placement(options={}){
  fields(options,Object.keys(defaults),'Check the object position, size, height and rotation settings.')
  const p={...defaults,...options}
  const integer=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi
  check(['left','centre','right'].includes(p.position)&&['fixed','slow','reverse'].includes(p.spin)
    && integer(p.size,25,140) && integer(p.yaw,-180,180) && integer(p.height,-40,40),
  'Choose a valid position, size, rotation and height for the model.')
  return p
}
export function sceneName(name){
  check(typeof name==='string' && name.length<=96,'Use a short name for the scene.')
  const result=name.normalize('NFC').trim().replace(/ +/g,' ')
  check(/^[\p{L}\p{N}][\p{L}\p{N}\p{M} &()+.,’'_-]{0,47}$/u.test(result),
    'Give the scene a name of up to 48 characters. Start with a letter or number and leave out paths and symbols.')
  return result
}
export function preset(name,world,environment,accent,model,object){
  return {format,version:1,name:sceneName(name),world,environment:conditions(world,environment),
    ...(accent?{accent}:{}),...(model?{model,object:placement(object)}:{})}
}

export async function validate(value){
  fields(value,['format','version','name','world','environment','accent','model','object'],
    'Choose a ChatGPT Extra scene. Remove unsupported fields, scripts and external files.')
  check(value.format===format&&value.version===1,'Use a version 1 Extra scene. For newer packs, update Extra first.')
  const {name,world,environment,accent,model,object}=value
  sceneName(name)
  check(typeof world==='string'&&Object.hasOwn(worlds,world),'This pack needs an unknown environment. Choose one of the eight built-in 3D scenes.')
  check(accent===undefined||(typeof accent==='string'&&/^#[0-9a-f]{6}$/i.test(accent)),
    'Use a six-digit hex colour such as #78bada.')
  if(environment!==undefined){
    const clean=conditions(world,environment)
    const help='Check the camera, lighting, times and weather. Only use settings available in this environment.'
    fields(environment,Object.keys(clean),help)
    for(const [key,v] of Object.entries(environment))check(v===clean[key],help)
    check(clean.light!=='schedule'||clean.sunrise!==clean.sunset,'Set different times for sunrise and sunset.')
  }
  let parts
  if(model!==undefined){
    const help='Embed a valid GLB of up to 3 MiB in the scene file.'
    check(typeof model==='string'&&model.length>0&&model.length<=maxModel*4/3,help)
    placement(object)
    let raw
    try{raw=atob(model)}catch{throw new SceneError(help)}
    check(btoa(raw)===model,help)
    const {decodeModel}=await import('./extra-mesh.js')
    parts=decodeModel(Uint8Array.from(raw,c=>c.charCodeAt(0)))
  }else check(object===undefined,'Add a GLB before choosing the object position.')
  return {pack:preset(name,world,environment,accent,model,object),parts}
}

function encode(bytes){
  let raw=''
  for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(raw)
}

export async function readScene(file,current){
  const glb=/\.glb$/i.test(file.name)
  check(glb||/\.json$/i.test(file.name),'Choose a .scene.json file or a self-contained .glb model.')
  check(file.size>0&&file.size<=(glb?maxModel:maxJson),'Choose a non-empty GLB up to 3 MiB or a scene JSON up to 4 MiB plus settings.')
  const bytes=new Uint8Array(await file.arrayBuffer())
  check(bytes.length===file.size,'The file changed. Choose the saved file again.')
  if(glb){
    const title=file.name.slice(0,-4).replace(/[^\p{L}\p{N} _-]/gu,' ').trim().slice(0,42)
    return validate(preset(/^[\p{L}\p{N}]/u.test(title)?title:'My model',current.world,
      current.environment,current.accent,encode(bytes)))
  }
  let decoded
  try{decoded=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}
  catch{throw new SceneError('This file is not readable JSON. Export a fresh scene from Extra.')}
  return validate(decoded)
}
