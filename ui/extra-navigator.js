import * as T from './extra-three.js'
import { group } from './extra-space.js'
import { sculpt } from './extra-brood.js'
import { textures, character, pivot } from './extra-crew.js'
import * as suit from './extra-flight.js'

const {sin,cos,PI}=Math
const leather='#222439', graphite='#101425', alloy='#788493', ice='#76fff9'

const maps=await textures(suit)
const unit=2.52
const rest=(x,y,z)=>new T.Vector3(x,y-.36,z-.019).multiplyScalar(unit)

function segment(matrix,start,end){
  const base=new T.Vector3().subVectors(end,start)
  const length=base.length()
  base.normalize()
  const offset=new T.Matrix4().makeTranslation(-start.x,-start.y,-start.z)
  const node=new T.Object3D(), target=new T.Vector3()
  return (a,b)=>{
    target.subVectors(b,a)
    node.position.copy(a)
    node.scale.setScalar(target.length()/length)
    node.quaternion.setFromUnitVectors(base,target.normalize())
    node.updateMatrix()
    matrix.multiplyMatrices(node.matrix,offset)
  }
}

function arm(bones,side,index){
  const root=rest(side*.188,.11,.045), bend=rest(side*.302,-.115,.048), hand=rest(side*.404,-.321,.042)
  const upper=segment(bones[index],root,bend), lower=segment(bones[index+1],bend,hand)
  const humerus=root.distanceTo(bend), radius=bend.distanceTo(hand)
  const axis=new T.Vector3(), pole=new T.Vector3()
  const elbow=new T.Vector3(), shoulder=new T.Vector3()
  return wrist=>{
    shoulder.copy(root).applyMatrix4(bones[0])
    axis.subVectors(wrist,shoulder)
    const d=axis.length()
    axis.normalize()
    const along=(d*d+humerus*humerus-radius*radius)/(2*d)
    pole.set(side*.55,-1,.28)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    elbow.copy(shoulder).addScaledVector(axis,along)
      .addScaledVector(pole,Math.sqrt(Math.max(0,humerus*humerus-along*along)))
    upper(shoulder,elbow)
    lower(elbow,wrist)
  }
}

function glove(w,cabin,side){
  const palm=group(cabin,0,0,0)
  const hand=sculpt(w,palm)
  hand.oval(graphite,0,-.074,.104,.081,.076,.086)
  hand.oval(graphite,0,0,.08,.095,.113,.054)
  hand.oval(alloy,0,.016,.125,.066,.081,.019)
  hand.limb(leather,f=>[-side*(.061+.039*sin(PI*f)),.106-.082*f,.091-.131*f,.029-.007*f])
  for(let j=0;j<3;j++){
    hand.limb(graphite,f=>[side*.082*sin(PI*f),.026-.042*j-.01*f,.11-.183*f,.023-.005*f])
    hand.oval(alloy,side*.067,.026-.042*j,.08,.027,.019,.028)
  }
  hand.finish()
  const knuckle=group(palm,side*.047,.07,.071)
  const finger=sculpt(w,knuckle)
  finger.limb(graphite,f=>[side*.028*sin(PI*f),0,-.187*f,.024-.007*f])
  for(let i=0;i<3;i++)finger.oval(alloy,side*.023,.014,-.034-i*.054,.019,.012,.024,6)
  finger.oval(ice,0,0,-.187,.016,.015,.016,6)
  finger.finish()
  const wrist=new T.Vector3(), target=new T.Vector3()
  return (grip,key,reach)=>{
    target.set(key.x-side*.047,key.y-.07,key.z+.174)
    palm.position.copy(grip).lerp(target,reach)
    palm.position.y+=.226*sin(PI*reach)
    palm.position.z+=.21*sin(PI*reach)
    knuckle.rotation.y=side*.39*(1-reach)
    wrist.copy(palm.position)
    wrist.y-=.069
    wrist.z+=.106
    return wrist
  }
}

export function navigator(w,cabin){
  const body=new T.Object3D()
  const bones=character(w,cabin,suit,maps,unit)
  const head=pivot(bones[1],rest(0,.273,.022))
  const tails=[pivot(bones[2],rest(-.115,.449,.055)),pivot(bones[3],rest(.112,.454,.03))]
  const left=arm(bones,-1,4),right=arm(bones,1,6)
  const select=glove(w,cabin,-1), throttle=glove(w,cabin,1)
  const outside=new T.Vector3(2.43,-1.027,1.66)
  return (t,{right:grip,key,reach,dashY})=>{
    // The gaze leads each reach. Shoulders follow, then the hair settles.
    const gaze=Math.exp(-(((t%11-3.02)/1.08)**4))
    const glance=Math.exp(-(((t%11-8.94)/1.21)**4))
    const breath=.013*sin(1.92*t)
    body.position.set(1.435-.163*reach-.04*glance,-.132+breath-.067*reach,2.39-.213*reach)
    body.rotation.set(-.054-.091*reach,.072+.135*glance+.088*reach,.032*sin(.78*t)+.049*reach)
    body.updateMatrix()
    bones[0].copy(body.matrix)
    const inward=.21+.22*Math.max(0,1.56-w.camera.aspect)
    const look=inward+(.45-inward)*gaze+(.73-inward)*glance
    head(bones[0],-.028-.33*gaze+.051*sin(t*1.63),look+.09*sin(.88*t),-.052*glance+.024*cos(t))
    const lag=.27*(glance-Math.exp(-(((t%11-9.18)/1.21)**4)))
    for(let i=0;i<2;i++){
      const side=2*i-1
      tails[i](bones[1],.32*gaze+.053*sin(t*2.1+i)-.09*glance,0,
        .068*cos(t*1.55+i)+side*(.064+.043*sin(2.31*t))+lag)
    }
    left(select(grip,key,reach))
    outside.y=-1.027+dashY
    right(throttle(outside,key,0))
  }
}
