import { Matrix4, Object3D, Vector3 } from './extra-three.js'
import { check, container, fields, list, reader, vector, whole } from './extra-binary.js'

function transform(node){
  fields(node,['name','children','mesh','translation','rotation','scale','matrix'])
  if(node.matrix!==undefined){
    check(node.translation===undefined && node.scale===undefined && node.rotation===undefined)
    const a=vector(node.matrix,16)
    check(a[3]===0&&a[7]===0&&a[11]===0&&a[15]===1)
    return new Matrix4().fromArray(a)
  }
  const obj=new Object3D()
  if(node.translation!==undefined)obj.position.fromArray(vector(node.translation,3))
  if(node.scale!==undefined)obj.scale.fromArray(vector(node.scale,3))
  if(node.rotation!==undefined){
    const q=vector(node.rotation,4,1)
    check(Math.abs(Math.hypot(...q)-1)<.001)
    obj.quaternion.fromArray(q).normalize()
  }
  obj.updateMatrix()
  return obj.matrix
}

function material(m){
  fields(m,['name','pbrMetallicRoughness','doubleSided','alphaMode','emissiveFactor'],
    'Use a solid, opaque material without maps or extensions.')
  check(m.alphaMode===undefined||m.alphaMode==='OPAQUE','Convert transparent materials to solid colours.')
  const p=m.pbrMetallicRoughness===undefined?{}:m.pbrMetallicRoughness
  fields(p,['baseColorFactor','metallicFactor','roughnessFactor'],'Use solid colours without texture maps.')
  const colour=vector(p.baseColorFactor===undefined?[1,1,1,1]:p.baseColorFactor,4,1)
  const gloss=p.roughnessFactor===undefined?1:p.roughnessFactor
  const metal=p.metallicFactor===undefined?1:p.metallicFactor
  const glow=vector(m.emissiveFactor===undefined?[0,0,0]:m.emissiveFactor,3,1)
  check([...colour,...glow,metal,gloss].every(n=>Number.isFinite(n)&&n>=0&&n<=1))
  return {colour:colour.slice(0,3).map(n=>n**(1/2.2)),glow,metal,gloss}
}

function applyMatrix(array,m,normal=false){
  const p=new Vector3()
  for(let i=0;i<array.length;i+=3){
    p.fromArray(array,i)
    if(normal){
      p.transformDirection(m)
      check(p.lengthSq()>.5)
    }else p.applyMatrix4(m)
    check(p.lengthSq()<1e12)
    p.toArray(array,i)
  }
}

// Large stacked triangles can overwhelm a GPU even in a small file. Bound
// both primitive counts and surface area after normalising the whole model.
function normalise(parts){
  const min=new Vector3(Infinity,Infinity,Infinity),max=min.clone().negate()
  const p=new Vector3(),a=new Vector3(),b=new Vector3()
  for(const {positions} of parts){
    for(let i=0;i<positions.length;i+=3){
      p.fromArray(positions,i)
      min.min(p); max.max(p)
    }
  }
  const span=min.distanceTo(max)
  check(Number.isFinite(span)&&span>1e-7,'The model has no visible geometry. Export it at a larger scale.')
  const centre=min.add(max).multiplyScalar(.5)
  let area=0
  for(const {positions,indices} of parts){
    for(let i=0;i<positions.length;i+=3)
      p.fromArray(positions,i).sub(centre).multiplyScalar(1/span).toArray(positions,i)
    for(let i=0;i<indices.length;i+=3){
      p.fromArray(positions,3*indices[i])
      a.fromArray(positions,3*indices[i+1]).sub(p)
      b.fromArray(positions,3*indices[i+2]).sub(p)
      area+=a.cross(b).length()*.5
    }
  }
  check(area>1e-7 && area<=30,'The mesh has no visible faces or too many overlapping layers. Simplify it and try again.')
  return parts
}

export function decodeModel(bytes){
  const {data,view}=container(bytes)
  const read=reader(data,view)
  const [scene]=list(data.scenes,1)
  check(data.scene===undefined || data.scene===0)
  fields(scene,['nodes','name'])
  const nodes=list(data.nodes,96),meshes=list(data.meshes,48)
  const materials=data.materials===undefined?[]:list(data.materials,48).map(material)
  const parts=[],seen=new Set(),used=new Set()
  let triangles=0
  function add(prim,m){
    fields(prim,['attributes','indices','material','mode'])
    fields(prim.attributes,['POSITION','NORMAL','TEXCOORD_0'],
      'Use solid material colours. Remove vertex colours, tangents and skinning.')
    check((prim.mode===undefined||prim.mode===4)&&parts.length<48,
      'Use no more than 48 triangle primitives. Convert lines and points to mesh faces.')
    const positions=read(prim.attributes.POSITION,'POSITION')
    const count=positions.length/3
    const indices=prim.indices===undefined?Uint32Array.from({length:count},(_,i)=>i):read(prim.indices,'indices',count)
    triangles+=indices.length/3
    check(indices.length%3===0&&triangles<=60000,'Export at most 60,000 triangles.')
    const n=prim.attributes.NORMAL
    const normals=n===undefined?undefined:read(n,'NORMAL',count)
    if(prim.attributes.TEXCOORD_0!==undefined)read(prim.attributes.TEXCOORD_0,'TEXCOORD_0',count)
    const surface=prim.material===undefined?material({}):materials[whole(prim.material,0,materials.length-1)]
    applyMatrix(positions,m)
    if(normals)applyMatrix(normals,m.clone().invert().transpose(),true)
    parts.push({positions,normals,indices,...surface})
  }
  function visit(i,parent,depth){
    check(depth<=16&&!seen.has(i),'Flatten the node hierarchy. Each object needs a single parent.')
    const node=nodes[whole(i,0,nodes.length-1)]
    seen.add(i)
    const m=parent.clone().multiply(transform(node))
    const det=m.determinant()
    check(Number.isFinite(det) && Math.abs(det)>1e-18)
    if(node.mesh!==undefined){
      const mesh=meshes[whole(node.mesh,0,meshes.length-1)]
      fields(mesh,['name','primitives'])
      used.add(node.mesh)
      for(const prim of list(mesh.primitives,48))add(prim,m)
    }
    if(node.children!==undefined)for(const j of list(node.children,96))visit(j,m,depth+1)
  }
  for(const i of list(scene.nodes,96))visit(i,new Matrix4(),1)
  check(seen.size===nodes.length && used.size===meshes.length,'Remove unused objects and export a single scene.')
  return normalise(parts)
}
