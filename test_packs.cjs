const test=require('node:test')
const assert=require('node:assert/strict')
const {example,encode}=require('./tools/sample-scene.cjs')
const sample=example()

test('the example survives import, including all six solid materials',async()=>{
  const {validate,readScene}=await import('./ui/extra-pack.js')
  const {scene,glb}=await sample
  const decoded=await validate(JSON.parse(JSON.stringify(scene)))
  assert.deepEqual(decoded.pack,scene)
  assert.equal(decoded.parts.length,6)
  assert.equal(decoded.parts.reduce((n,p)=>n+p.indices.length/3,0),36100)
  const raw=await readScene(new File([glb],'Orbit.glb'),{world:'black-hole'})
  assert.equal(raw.pack.world,'black-hole')
  assert.equal(raw.pack.model,scene.model)
  assert.equal(raw.pack.name,'Orbit')
})

test('reject oversized files before reading the body and flag malformed content',async()=>{
  const {readScene}=await import('./ui/extra-pack.js')
  const {SceneError}=await import('./ui/extra-binary.js')
  for(const name of ['test.glb','test.json']){
    const file={name,size:5*1024*1024,arrayBuffer(){assert.fail('read over size limit')}}
    await assert.rejects(readScene(file,{}),SceneError)
  }
  for(const [name,body] of [['data.js','{}'],['data.json','<?xml>'],['data.json','null'],
    ['data.json',Buffer.from([0xff])],['data.glb','not binary']])
    await assert.rejects(readScene(new File([body],name),{world:'cosy-study'}),SceneError)
})

test('user files cannot supply code, extra properties, paths or unknown settings',async()=>{
  const {validate,preset}=await import('./ui/extra-pack.js')
  const {SceneError}=await import('./ui/extra-binary.js')
  const base=preset('City','rainy-city',{})
  for(const bad of [{name:'<script>'},{name:'../City'},{name:'City\u202ename'},
      {name:'a'.repeat(49)},{format:[]},{version:2},{world:'__proto__'},{world:'unknown'},
      {src:'https://invalid.example/'},{code:'run'},{model:'bad!'},{object:{size:50}},
      {environment:{camera:'fast'}},{environment:{tint:'true'}},{environment:{amount:102}},
      {environment:{sunrise:'53:00'}},{environment:{light:'schedule',sunrise:'18:00'}},
      {environment:JSON.parse('{"__proto__":1}')},{accent:'red'},{accent:['#112233']},
      {environment:{weather:'heavy'},world:'black-hole'}]){
    await assert.rejects(validate({...base,...bad}),SceneError)
  }
  const {scene}=await sample
  for(const object of [{position:'top'},{spin:'script'},{size:-1},{height:50},{yaw:900},{yaw:null},{url:'x'}])
    await assert.rejects(validate({...scene,object}),SceneError)
})

test('constrain buffer ranges, transforms, file references, geometry and graph structure',async()=>{
  const {decodeModel}=await import('./ui/extra-mesh.js')
  const {SceneError}=await import('./ui/extra-binary.js')
  const {glb,doc,bin}=await sample
  for(const change of [
    d=>d.asset.version='1.0',d=>d.buffers[0].uri='data:application/octet-stream,0',
    d=>d.buffers[0].byteLength-=4,d=>d.images=[{uri:'texture.png'}],
    d=>d.extensionsRequired=['KHR_draco_mesh_compression'],d=>d.animations=[],
    d=>d.nodes[0].children=[0],d=>d.nodes[0].matrix=new Array(16).fill(0),
    d=>d.nodes[0].scale=[0,0,0],d=>d.nodes[0].translation=[1e20,0,0],
    d=>d.meshes[0].primitives[0].mode=1,d=>d.meshes[0].primitives[0].material=-1,
    d=>d.meshes[0].primitives[0].attributes.POSITION='0',
    d=>d.materials[0].pbrMetallicRoughness.baseColorTexture={index:1},
    d=>d.bufferViews[0].byteLength=29,d=>d.bufferViews[0].byteStride=7,
    d=>d.bufferViews[0].byteOffset=d.buffers[0].byteLength-1,d=>d.bufferViews[0].buffer=1,
    d=>d.accessors[0].count=999999,d=>d.accessors[0].byteOffset=1,
    d=>d.accessors[0].sparse={},d=>d.accessors[0].type='SCALAR',
    d=>d.accessors[2].count-=1,d=>d.accessors[2].componentType=5126,
    d=>{d.nodes.push({mesh:0});d.scenes[0].nodes.push(1)},
    (d,b)=>b.writeFloatLE(NaN,0),(d,b)=>b.writeFloatLE(Infinity,12),
    (d,b)=>b.writeUInt16LE(65535,d.bufferViews[2].byteOffset)
  ]){
    const d=structuredClone(doc),b=Buffer.from(bin)
    change(d,b)
    assert.throws(()=>decodeModel(encode(d,b)),SceneError,String(change))
  }
  for(const i of [0,4,8,12,16,20+glb.readUInt32LE(12),24+glb.readUInt32LE(12)]){
    const corrupted=Buffer.from(glb)
    corrupted.writeUInt32LE(0xffffffff,i)
    assert.throws(()=>decodeModel(corrupted),SceneError)
  }
})

test('non-indexed triangles accept interleaved float positions and reject excessive coverage',async()=>{
  const {decodeModel}=await import('./ui/extra-mesh.js')
  const {SceneError}=await import('./ui/extra-binary.js')
  const d={asset:{version:'2.0'},scenes:[{nodes:[0]}],nodes:[{children:[1]},{mesh:0,translation:[3,4,2]}],
    buffers:[{byteLength:48}],bufferViews:[{buffer:0,byteStride:16,byteLength:48}],
    accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]}],
    meshes:[{primitives:[{attributes:{POSITION:0}}]}]}
  const bytes=Buffer.from(new Float32Array([0,0,0,0,1,0,0,0,0,1,0,0]).buffer)
  const [part]=decodeModel(encode(d,bytes))
  assert.deepEqual(Array.from(part.indices),[0,1,2])
  assert(Math.abs(part.positions[0]+.35355339)<1e-6)
  assert.throws(()=>decodeModel(encode(d,Buffer.alloc(48))),SceneError)
  const count=144
  d.accessors[0].count=3*count
  d.buffers[0].byteLength=d.bufferViews[0].byteLength=48*count
  assert.throws(()=>decodeModel(encode(d,Buffer.concat(Array(count).fill(bytes)))),/overlapping layers/)
})
