// glTF 2.0 GLB, little endian. Only embedded geometry, never URI resolution.
export const maxModel=3*1024*1024
export class SceneError extends Error {}
export function check(test,help) {
  if(!test)throw new SceneError(help||'The 3D data is incomplete or out of range. Export a new, uncompressed GLB.')
}
export function fields(obj,allowed,help){
  check(obj && typeof obj==='object' && !Array.isArray(obj) &&
    Object.keys(obj).every(k=>allowed.includes(k)),help)
}
export function whole(n,min,max){
  check(Number.isSafeInteger(n) && n>=min && n<=max)
  return n
}
export function list(array,max,min=1){
  check(Array.isArray(array) && array.length>=min && array.length<=max,
    'The model is missing data or has too many parts. Flatten the scene and combine small meshes.')
  return array
}
export function vector(v,n,bound=1e6){
  check(Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<=bound))
  return v
}

export function container(bytes){
  check(bytes instanceof Uint8Array && bytes.byteLength>=32 && bytes.byteLength<=maxModel,
    'Choose a self-contained GLB up to 3 MiB.')
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const u32=i=>view.getUint32(i,true)
  check(u32(0)===0x46546c67 && u32(4)===2,
    'This file needs GLB version 2. Export as glTF Binary with embedded geometry.')
  const size=u32(12)
  check(u32(8)===bytes.length && size>0 && size<=256*1024 && size%4===0 &&
    size+28<=bytes.length && u32(16)===0x4e4f534a,
    'The GLB header is invalid or the scene description exceeds 256 KiB. Export a smaller copy.')
  const offset=28+size, length=u32(offset-8)
  check(u32(offset-4)===0x004e4942 && length%4===0 && length+offset===bytes.length,
    'Include one binary buffer in the GLB, without extra files or chunks.')
  let data
  try{data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(20,20+size)))}
  catch{throw new SceneError('The GLB description is damaged. Export a fresh copy.')}
  fields(data,['asset','scene','scenes','nodes','meshes','materials','buffers','bufferViews','accessors'],
    'Use static meshes and solid colours. Remove external assets, textures, scripts, animations, cameras and extensions.')
  fields(data.asset,['version','minVersion','generator','copyright'])
  check(data.asset.version==='2.0' && (data.asset.minVersion===undefined||data.asset.minVersion==='2.0'))
  const [buffer]=list(data.buffers,1)
  fields(buffer,['byteLength','name'],'Remove external buffers. Embed all geometry in the GLB.')
  const used=whole(buffer.byteLength,Math.max(1,length-3),length)
  for(let k=used;k<length;k++)check(view.getUint8(offset+k)===0)
  return {data,view:new DataView(bytes.buffer,bytes.byteOffset+offset,used)}
}

// Cap totals before allocating arrays. Reusing the same accessor in several
// primitives counts each use, including instances that share the same bytes.
export function reader(data,view){
  const views=list(data.bufferViews,256), accessors=list(data.accessors,256)
  let vertices=0,elements=0
  for(const v of views){
    fields(v,['name','buffer','byteOffset','byteLength','byteStride','target'])
    check(v.buffer===0)
    const start=v.byteOffset===undefined?0:whole(v.byteOffset,0,view.byteLength)
    whole(v.byteLength,1,view.byteLength-start)
    if(v.byteStride!==undefined)check(whole(v.byteStride,4,252)%4===0)
    if(v.target!==undefined)check(v.target===34962||v.target===34963)
  }
  for(const a of accessors){
    fields(a,['name','bufferView','byteOffset','componentType','count','type','min','max','normalized'],
      'Use uncompressed, non-sparse position and normal data.')
    whole(a.bufferView,0,views.length-1)
    whole(a.count,1,180000)
    check(a.normalized===undefined||a.normalized===false)
  }
  return function read(index,kind,vertexCount){
    const a=accessors[whole(index,0,accessors.length-1)]
    const v=views[a.bufferView],indices=kind==='indices'
    if(indices){
      check(a.type==='SCALAR' && [5121,5123,5125].includes(a.componentType) && v.byteStride===undefined)
      check(a.count%3===0)
      elements+=a.count
    }else{
      const uv=kind==='TEXCOORD_0'
      check(a.componentType===5126 && a.type===(uv?'VEC2':'VEC3'),
        'Use 32-bit float vertex positions and normals. Turn off compression.')
      if(kind==='POSITION')vertices+=a.count
      else check(a.count===vertexCount)
    }
    check(vertices<=65000&&elements<=180000,
      'Simplify the mesh to at most 65,000 vertices and 60,000 triangles.')
    const width=indices?1:kind==='TEXCOORD_0'?2:3
    const unit=a.componentType===5121?1:a.componentType===5123?2:4
    const start=a.byteOffset===undefined?0:whole(a.byteOffset,0,v.byteLength)
    const stride=v.byteStride??unit*width
    const offset=(v.byteOffset??0)+start
    check((v.target===undefined || v.target===(indices?34963:34962)) &&
      offset%unit===0 && start%unit===0 && stride>=unit*width &&
      start+(a.count-1)*stride+width*unit<=v.byteLength)
    const result=indices?new Uint32Array(a.count):new Float32Array(width*a.count)
    for(let i=0;i<a.count;i++){
      const p=offset+i*stride
      if(indices){
        const n=unit===1?view.getUint8(p):unit===2?view.getUint16(p,true):view.getUint32(p,true)
        check(n<vertexCount&&n<2**(8*unit)-1)
        result[i]=n
      }else for(let j=0;j<width;j++){
        const value=view.getFloat32(p+4*j,true)
        check(Number.isFinite(value)&&Math.abs(value)<=1e6)
        result[i*width+j]=value
      }
    }
    return result
  }
}
