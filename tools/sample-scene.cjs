// Original brass celestial sphere used for the offline round-trip test and demo.
const fs=require('node:fs')
const path=require('node:path')
async function example(){
  const T=await import('../ui/extra-three.js')
  const {preset}=await import('../ui/extra-pack.js')
  const colours=['#efae53','#a65120','#09798f','#b3f8ff','#ffe3a5','#1f436d']
  const materials=colours.map((hex,i)=>({
    pbrMetallicRoughness:{baseColorFactor:[...new T.Color(hex).toArray(),1],
      metallicFactor:i===2||i===3?.15:.88,roughnessFactor:.29},
    emissiveFactor:i===3?[.09,.27,.33]:[0,0,0]
  }))
  const groups=materials.map(()=>({p:[],n:[],i:[]}))
  function add(geo,material){
    const g=groups[material],offset=g.p.length/3
    g.p.push(...geo.attributes.position.array)
    g.n.push(...geo.attributes.normal.array)
    for(const i of geo.index.array)g.i.push(i+offset)
    geo.dispose()
  }
  const ring=(r,width)=>new T.TorusGeometry(r,width,8,112)
  const ball=(r,detail=12)=>new T.SphereGeometry(r,detail,Math.round(detail*.68))
  add(ball(.44,44),2)
  for(let i=-2;i<=2;i++){
    const h=.145*i
    add(ring(Math.sqrt(.44**2-h*h),.006).rotateX(Math.PI/2).translate(0,h,0),4)
  }
  for(let i=0;i<5;i++)add(ring(.441,.006).rotateY(i*Math.PI/5),0)
  add(ring(.644,.028).rotateY(.64),0)
  add(ring(.7,.012).rotateY(.64),1)
  add(ring(.736,.017).rotateX(1.4).rotateZ(.37),4)
  add(ring(.894,.018).rotateX(-.48).rotateY(.55),0)
  add(ring(1.08,.044).rotateZ(.35),0)
  add(ring(1.01,.013),1)
  for(let i=0;i<96;i++){
    const big=i%4===0
    add(new T.BoxGeometry(big?.026:.012,big?.084:.046,.06)
      .translate(0,1.033,0).rotateZ(2*Math.PI*i/96),big?4:1)
  }
  for(const s of [-1,1]){
    add(new T.CylinderGeometry(.021,.021,.59,12).translate(0,.75*s,0),0)
    add(ball(.074).translate(0,.86*s,0),4)
    add(ball(.056).translate(s*1.079,0,.04),3)
    add(new T.ConeGeometry(.076,.21,12).rotateZ(s<0?Math.PI:0).translate(0,s*1.18,0),0)
  }
  add(ball(.117,24).translate(.735,0,0).rotateZ(.37),3)
  add(ball(.081,18).translate(-.894,0,0).rotateY(.55),5)
  add(ring(.132,.034).translate(0,1.395,0),0)
  const doc={asset:{version:'2.0',generator:'ChatGPT Extra'},scene:0,scenes:[{nodes:[0]}],
    nodes:[{mesh:0}],meshes:[{primitives:[]}],accessors:[],bufferViews:[],materials}
  const chunks=[]
  let length=0
  function put(values,index=false){
    const bytes=index?new Uint16Array(values):new Float32Array(values)
    const view=doc.bufferViews.push({buffer:0,byteLength:bytes.byteLength,byteOffset:length,target:index?34963:34962})-1
    chunks.push(Buffer.from(bytes.buffer))
    const pad=(4-bytes.byteLength%4)%4
    chunks.push(Buffer.alloc(pad))
    length+=bytes.byteLength+pad
    const a={bufferView:view,count:index?values.length:values.length/3,componentType:index?5123:5126,type:index?'SCALAR':'VEC3'}
    if(!index){
      a.min=[Infinity,Infinity,Infinity];a.max=[-Infinity,-Infinity,-Infinity]
      bytes.forEach((v,i)=>{a.min[i%3]=Math.min(a.min[i%3],v);a.max[i%3]=Math.max(a.max[i%3],v)})
    }
    return doc.accessors.push(a)-1
  }
  groups.forEach(({p,n,i},material)=>{
    if(p.length)doc.meshes[0].primitives.push({attributes:{POSITION:put(p),NORMAL:put(n)},indices:put(i,true),material})
  })
  doc.buffers=[{byteLength:length}]
  const glb=encode(doc,Buffer.concat(chunks))
  const scene=preset('The Brass Orrery','orbital-sunrise',{camera:'drift',amount:27},
    '#efae53',glb.toString('base64'),{size:125,position:'right',height:-19,yaw:-16,spin:'slow'})
  return {glb,scene,doc,bin:Buffer.concat(chunks)}
}
function encode(doc,bin){
  const json=Buffer.from(JSON.stringify(doc))
  const size=Math.ceil(json.length/4)*4
  const glb=Buffer.alloc(28+size+bin.length,32)
  for(const [offset,n] of [[0,0x46546c67],[4,2],[8,glb.length],[12,size],[16,0x4e4f534a],
    [20+size,bin.length],[24+size,0x004e4942]])glb.writeUInt32LE(n,offset)
  json.copy(glb,20)
  bin.copy(glb,28+size)
  return glb
}
module.exports={example,encode}
if(require.main===module)example().then(({glb,scene})=>{
  const out=process.argv[2]||'.'
  fs.writeFileSync(path.join(out,'brass-orrery.glb'),glb)
  fs.writeFileSync(path.join(out,'brass-orrery.scene.json'),JSON.stringify(scene,null,2)+'\n')
})
