import * as T from './extra-three.js'
import { random } from './extra-field.js'
import { mesh, batch, sparks } from './extra-space.js'
import { horizon, mountains, lake } from './extra-horizon.js'

// Each bough has a dark, drooping underside and a separate irregular snow cap.
export function grove(w,trees,snow) {
  const rand=random(664)
  const data=[], colours=[]
  function face(a,b,c,shade){
    data.push(...a,...b,...c)
    colours.push(shade,shade,shade)
  }
  for(let i=0;i<12;i++){
    const y=.125+i*.072
    const base=.174*(1.-i/13)
    for(let branch=0;branch<9;branch++){
      const a=branch*.698+i*1.71+.12*rand()
      const length=base*(.76+.46*rand())
      const point=(r,h,offset=0)=>[r*Math.cos(a+offset),h,r*Math.sin(a+offset)]
      const tip=point(length,y-.021-rand()*.062)
      const left=point(length*.76,y-.021,-.48)
      const right=point(length*.82,y-.015,.45)
      const mid=point(length*.48,y+.039)
      const root=point(0,y+.128)
      const colour=.32+rand()*.43
      face(left,tip,root,colour*.63)
      face(tip,right,root,colour)
      face(left,right,tip,colour*.42)
      if(snow){
        const white=1.1+.25*rand()
        const cap=point(length*.95,y-.012)
        face(root,left,mid,white)
        face(root,mid,right,white+.23)
        face(mid,left,cap,white-.05)
        face(mid,cap,right,white+.12)
      }
    }
  }
  const shape=new T.BufferGeometry()
  shape.setAttribute('position',new T.Float32BufferAttribute(data,3))
  shape.setAttribute('shade',new T.Float32BufferAttribute(colours,1))
  const material=new T.ShaderMaterial({uniforms:w.u,side:T.DoubleSide,
    vertexShader:`attribute float shade;
      varying vec3 tint;
      uniform vec3 fog;
      uniform float t,mist;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        p.x+=sin(t*.82+p.z+instanceMatrix[3].x)*position.y*position.y*.048;
        vec3 colour=shade<1.?vec3(.019,.119,.144)*shade:
          vec3(.32,.51,.77)*(.52+(shade-1.));
        float density=mist*length(p.xyz-cameraPosition);
        tint=mix(colour,fog,1.-exp(-density));
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`varying vec3 tint;
      void main(){gl_FragColor=vec4(tint,1.);}`})
  const stand=new T.InstancedMesh(shape,material,trees.length)
  // The closest trees hide many more distant branches. Keep seeds in creation
  // order, then submit branches before the more distant landscape.
  const trunks=batch(w),dummy=new T.Object3D(),instances=[]
  trees.forEach(([x,y,z,s])=>{
    dummy.position.set(x,y,z)
    dummy.rotation.y=rand()*6.28
    dummy.scale.set(s*(.8+rand()*.31),s,s)
    dummy.updateMatrix()
    instances.push({matrix:dummy.matrix.clone(),distance:dummy.position.distanceToSquared(w.camera.position)})
    trunks.tube('#261d29',x,y+s*.15,z,s*.045,s*.4,s*.045)
  })
  instances.sort((a,b)=>a.distance-b.distance).forEach((item,i)=>stand.setMatrixAt(i,item.matrix))
  stand.renderOrder=-10
  trunks.finish()
  w.scene.add(stand)
}

export function north(w){
  w.camera.position.set(0,2.1,7)
  w.target.set(0,3.4,-10)
  w.u.fog.value.set(.14,.29,.40)
  w.u.mist.value=.014
  horizon(w,'aurora')
  mountains(w,false,true)
  lake(w)
  const rand=random(337)
  const trees=[], bank=batch(w)
  for(let i=0;i<62;i++){
    const dir=i%2?1:-1, z=rand()*16.-13.
    const x=dir*(3.7+(4.-z)*.43+rand()*3.)
    const h=.33+rand()*.81
    bank.ball('#193143',x,-.37,z,4.1,h*1.8,2.2)
    trees.push([x,.04,z,.66+rand()*4.3])
  }
  for(let i=0;i<31;i++){
    const x=rand()*27.-13.5
    bank.ball('#153049',x,-.33,-14.5,2.45,.88,1.4)
    trees.push([x,0,-14.5,.36+rand()*.76])
  }
  trees.push([-4.9,0,-1.,5.74],[5.81,0,-1.44,4.37])
  bank.ball('#0e283a',-5.3,-.35,-1.,4.4,1.89,2.9)
  bank.ball('#0e283a',5.95,-.3,-1.5,4.,1.28,2.6)
  bank.finish()
  grove(w,trees,false)
  sparks(w,132,343,`
    p=vec3((seed.x-.5)*17.,.11+seed.y*.47+.07*sin(t+seed.z*35.),-seed.z*14.);
    scale=.013+.037*seed.z;
    tint=vec4(.4,.81,.88,.38+.33*sin(t+seed.y*12.));
  `,'gl_FragColor=tint*vec4(1.,1.,1.,max(0.,1.-r));')
  const streak=mesh(w,new T.PlaneGeometry(3,.019),`
    varying vec2 vUv;
    void main(){gl_FragColor=vec4(.78,.91,1.,(1.-vUv.x)*sin(vUv.y*3.14));}
    `,{depthWrite:false,transparent:true,blending:T.AdditiveBlending})
  streak.rotation.z=.37
  return t=>{
    const phase=t%33-6
    streak.visible=phase>0 && phase<1.26
    streak.position.set(10-phase*10,9-phase*3.77,-14)
  }
}
