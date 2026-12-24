import * as T from './extra-three.js'
import { mesh } from './extra-space.js'

// Millimetres in the head's bind pose. The imported head looks to port.
const {abs,sin,cos,exp,sqrt,pow,min,max,PI}=Math
const C=cos(.79), S=sin(.79)
function ramp(a,b,x){
  const v=min(1,max(0,(x-a)/(b-a)))
  return v*v*(3-2*v)
}
const bell=(x,w)=>exp(-x*x/(w*w))
function world(x,y,d){return [C*x-S*d,y-360,-S*x-C*d]}

// Recess the old baked face under the new skin, retaining the hair and ears.
export function fitSkull(geo){
  const p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const X=p.getX(i)*1000, y=p.getY(i)*1000,Z=p.getZ(i)*1000-19
    let x=C*X-S*Z,d=-S*X-C*Z
    if(y<247||y>398||d<39||abs(x-9)>99)continue
    const amount=ramp(39,74,d)*ramp(247,258,y)*ramp(393,378,y)
    x+=(9-x)*amount*(.075+.245*ramp(381,356,y))
    d-=amount*min(12+36*ramp(379,354,y),d*.41)
    const [xx,yy,zz]=world(x,y,d)
    p.setXYZ(i,xx*.001,(yy+360)*.001,(zz+19)*.001)
  }
}

// Height, jaw width, cheek depth, facial plane, centre. A cubic spline keeps
// the silhouette tangent through the underside of the chin and the forehead.
const sections=[
  [251,7,103,111,6],[252,15,104,124,6],[255,23,102,133,6],
  [260,33,99,137,6],[267,46,92,140,6],[275,56,84,140,6.5],
  [282,61,77,140,7],[293,66,68,142,7.4],[308,71,61,143,8],
  [323,74,59,137,9],[339,75,57,132,10],[355,76,55,132,10.5],
  [369,78,51,132,10.5],[385,79,47,141,10],[404,79,42,140,9]
]
const nose=[
  [304,0],[311,1.4],[316,4.4],[319,9],[321,14],[324,18.9],
  [328,23.1],[331,24.4],[334,24.3],[338,22.3],[343,18.8],
  [349,15.6],[358,12.8],[367,8.4],[377,4.3],[387,1.1],[408,0]
]
function profile(y,sections){
  let n=1
  while(n<sections.length-1&&sections[n][0]<y)n++
  const a=sections[max(0,n-2)],b=sections[n-1],c=sections[n],d=sections[min(sections.length-1,n+1)]
  const dy=c[0]-b[0], q=(y-b[0])/dy, e=q*(1-q)
  return b.slice(1).map((_,k)=>{
    const j=k+1
    return b[j]+(c[j]-b[j])*q*q*(3-2*q)+
      dy*e*((1-q)*(c[j]-a[j])/(c[0]-a[0])-q*(d[j]-b[j])/(d[0]-b[0]))
  })
}

function facePoint(a,y,shape){
  const [width,base,front,centre,bridge]=shape
  const x=width*sin(a), side=abs(x), m=cos(a)
  let d=base+(front-base)*(m>0?pow(m,.98):m)
  const forward=ramp(.09,.64,m)
  let detail=0
  const g=(xc,yc,w,h)=>bell(side-xc,w)*bell(y-yc,h)
  detail+=9*g(44,335,22,22)-4.6*g(38,361,21,11)+3*g(37,388,21,8)
  detail-=2.5*g(46,304,13,14)+.6*g(0,278,17,4)
  // Bridge and rounded tip, columella, alar wings, nostril cavities.
  detail+=bridge*bell(x,11.5+2.9*bell(y-333,9)-4.5*bell(y-319,6.4))
  detail+=10.4*g(14.4,327.5,7.1,7.3)-1.9*g(21,326,3,6)
  const aperture=bell(side-10,5.15)*bell(y-323.9-.34*(side-10),2.6)
  detail-=3.4*aperture
  // Twin philtral columns flow into the two peaks of the upper lip.
  const columns=.8*g(5.2,309,3.3,8.8)-.54*g(0,310,3.3,8.7)
  const bow=.6*g(5.2,312,3.7,6.4)-.34*g(0,312,3.8,6.4)
  detail+=columns+(bow-columns)*ramp(318,310,y)
  const v=side/29, fade=ramp(1.08,.37,v)
  const line=294.1+4.3*v*v-.62*bell(x,4)+.28*bell(side-9,5)+x*.022
  // Lift the centre of the seam gently, fading out above the lower lip's roll.
  const q=y-line-(.58*bell(x,4.5)+1.24*bell(x,11))*ramp(-7,0,y-line)
  const fullness=ramp(.98,.36,v)
  const lipY=q/(1+.32*fullness)
  const upper=8.2+2.25*ramp(1,.46,v)+1.35*bell(side-6,4.4)-.7*bell(side,4)
  const deep=bell(q,1.28)*ramp(1.12,.65,v)
  detail+=fade*((5.45+1.14*fullness)*bell(lipY-3.24,4.75)
    +(5.1+1.43*fullness)*bell(lipY+4.35,5.16)-1.45*deep)
  // Roll the upper lip upwards, keeping the lower edge from jutting out.
  detail+=fullness*ramp(-4,0,lipY)*ramp(318,312,y)*
    (2.25*bell(lipY-7.45,3.45)-1.25*bell(lipY-2.15,2.8))
  detail-=2.6*g(28,297,3.6,3.7)
  const lip=ramp(1.06,.82,v)*ramp(2.4,-1.5,abs(lipY)-(lipY>0?upper:9.6)*sqrt(max(0,1-v*v)))
  const occlusion=1-.89*min(1,aperture*1.45)-.24*g(10,322,12,3.4)-.25*g(19,324,4,3.5)
    -.8*deep-.26*g(28,297,3.5,2.7)-.17*g(0,281,17,3.6)
  const lift=(1.3*g(13,296,23,12)+3.8*g(27,297,12,9)+1.9*g(38,317,17,17))*forward
  const recess=ramp(385,395,y)
  return {p:world(x*(1-.29*recess)+centre,y,d+detail*forward-35*recess),uv:[x,y],
    paint:[lip*forward,1+(max(.036,occlusion)-1)*forward,lift]}
}

function visorPoint(a,h){
  const k=abs(a)
  const low=342+18*bell(k,.205)+20*ramp(.51,1.33,k)
  const high=392+3.4*bell(k-.51,.44)-8*ramp(.76,1.5,k)
  const y=low+(high-low)*h
  const x=10+(92+2.1*h)*sin(a)
  const depth=49+(100+4.4*h+3.3*sin(h*PI))*cos(a)
  return {p:world(x,y,depth),uv:[a,h],paint:[0,1,0]}
}

const vertex=`
  uniform mat4 skull;
  attribute vec3 paint;
  varying vec3 normalW,spot,tint;
  varying vec2 coords;
  void main(){
    vec3 local=position;
    float smile=exp(-pow(abs(mod(t,11.)-8.94)/1.28,4.));
    local.y+=paint.z*(.25+.1*sin(2.1*t)+.65*smile)*.00252;
    spot=(modelMatrix*skull*vec4(local,1.)).xyz;
    normalW=normalMatrix*mat3(skull)*normal*mat3(viewMatrix);
    coords=uv;
    tint=paint;
    gl_Position=projectionMatrix*viewMatrix*vec4(spot,1.);
  }`
const start=`
  varying vec3 normalW,spot,tint;
  varying vec2 coords;
  uniform vec2 flyLight,course;
  uniform vec3 flyTint;
  void main(){
    vec3 V=normalize(cameraPosition-spot),N=normalize(normalW);
    vec3 light=normalize(vec3(-.68+course.x,.58,-.58));
    float flash=flyLight.y*falloff((spot.x-flyLight.x)*.83);
    float edge=pow(1.-abs(dot(V,N)),3.);
    float key=max(0.,dot(light,N));
    vec3 R=reflect(-V,N);
`
const skin=start+`
    vec2 uv=coords;
    float x=abs(uv.x),y=uv.y,lip=tint.x;
    float pores=grain(uv*2.8)-.5;
    float mottling=fb(uv*.085)-.5;
    float blush=exp(-sq((x-41.)/20.)-sq((y-327.)/15.));
    float bridge=exp(-sq(x/15.)-sq((y-329.)/13.));
    float under=1.-.31*smoothstep(326.,348.,y)*(1.-smoothstep(389.,400.,y));
    float hair=1.-.29*smoothstep(50.,75.,x);
    vec3 albedo=vec3(.49,.32,.27)+vec3(.045,-.019,-.008)*blush+vec3(.039,.007,0.)*bridge;
    float lower=1.-smoothstep(292.,296.,y);
    vec3 rose=mix(vec3(.415,.164,.18),vec3(.58,.278,.29),lower);
    albedo=mix(albedo,rose,lip);
    albedo*=1.+.079*pores+.15*mottling+.036*lip*sin(uv.x*4.+mottling);
    float fill=max(0.,dot(normalize(vec3(-.91,.54,.22)),N));
    float blue=max(0.,dot(normalize(vec3(-.54,-.79,-.3)),N));
    vec3 c=albedo*(vec3(.227,.248,.345)+vec3(.32,.345,.46)*fill+vec3(.56,.46,.39)*key);
    c+=vec3(.036,.088,.152)*blue*blue;
    float shine=pow(max(0.,dot(R,light)),25.);
    c+=vec3(.95,.69,.65)*shine*(.12+.17*lip+.044*bridge)*(.97+.52*pores);
    c+=vec3(.09,.115,.155)*pow(max(0.,R.y),9.);
    c+=vec3(.91,.54,.32)*key*(.025+.17*edge);
    c+=flyTint*flash*(.035+.13*edge+.044*fill);
    c*=max(.16,tint.y)*hair*under;
    c+=vec3(.045,.045,.063)*pow(max(0.,dot(R,normalize(vec3(-.87,.49,.06)))),21.)*(.46+lip+bridge);
    vec2 p=uv*.31;
    vec2 seed=floor(p);
    float fleck=length(fract(p)-vec2(hash(seed),hash(seed+.74))*.74-.13);
    c*=1.-.22*(1.-smoothstep(.04,.196,fleck))*smoothstep(.53,.95,hash(seed+3.21))*(blush+.62*bridge);
    c+=vec3(.04,.077,.12)*edge*(1.-smoothstep(270.,320.,y));
    c+=vec3(.009,.051,.089)*exp(-sq((y-339.-.0017*x*x)/5.))*smoothstep(12.,32.,x);
    gl_FragColor=vec4(c+dither(),1.);
  }`
const glass=start+`
    float k=abs(coords.x), h=coords.y;
    float edgeY=min(h,1.-h);
    float rim=1.-smoothstep(.036,.051,edgeY);
    float arm=smoothstep(.955,.972,k-.24*h);
    vec3 c=mix(vec3(.023,.038,.105),vec3(.17,.056,.163),h);
    c+=vec3(.033,.22,.32)*pow(1.-h,3.);
    float arc=R.y-.11*R.z+.13*R.x+.093+course.y*.8;
    float halo=exp(-sq(arc/.153));
    c+=mix(vec3(.15,.27,.39),vec3(.68,.29,.12),smoothstep(-.12,.54,R.x))*halo;
    c+=vec3(.39,.22,.14)*exp(-sq(arc/.019))*(.28+.52*key);
    c+=vec3(.62,.79,1.)*exp(-sq((arc-.22)/.027))*.23;
    c+=vec3(.51,.69,.86)*smoothstep(.54,1.1,R.y+.57*R.x);
    c+=flyTint*flash*.25*(.22+.74*halo);
    c+=vec3(.44,.22,.088)*pow(max(0.,dot(R,normalize(vec3(.55,-.067,-.827)))),64.);
    c+=vec3(.14,.16,.18)*pow(max(0.,R.y),3.);
    float rail=smoothstep(1.005,1.03,k)*(1.-smoothstep(1.49,1.53,k));
    vec3 frame=vec3(.026,.036,.069)+vec3(.093,.087,.12)*key+vec3(.29,.27,.26)*edge;
    frame+=vec3(.14,.125,.116)*exp(-sq((h-.78)/.093));
    c=mix(c,frame,max(arm,rim));
    c+=vec3(.092,.62,.72)*exp(-sq((h-.09)*65.))*smoothstep(.17,.39,k)*(1.-.84*arm);
    c+=vec3(.67,.48,.27)*exp(-sq((h-.961)*98.));
    c+=vec3(.54,.39,.272)*exp(-sq((k-.964-.24*h)/.009));
    c+=vec3(.31,.74,.79)*rail*(1.-smoothstep(.024,.045,abs(h-.5)))*(.33+.64*arm);
    float meter=smoothstep(.16,.31,abs(fract(39.*k)-.5))*smoothstep(.71,.76,k)*(1.-smoothstep(.89,.9,k));
    c+=vec3(.27,.63,.73)*meter*exp(-sq((h-.177)*28.));
    vec2 dial=vec2((k-.62)*2.34,h-.52);
    float circle=length(dial);
    c+=vec3(.14,.32,.4)*exp(-sq((circle-.197)/.009))*smoothstep(.023,.085,abs(dial.x));
    c+=vec3(.11,.24,.3)*exp(-sq((circle-.151)/.008))*step(.42,sin(atan(dial.y,dial.x)*14.+t*.65));
    c+=vec3(.38,.81,.85)*exp(-sq(circle/.02));
    gl_FragColor=vec4(c+dither(),1.);
  }`

export function portrait(w,parent,bone,unit){
  function surface(shape,n,m,angle,fragment){
    const xyz=[],uv=[],paint=[],indices=[]
    for(let i=0;i<=m;i++){
      // Sample more densely across the mouth and nose than on the temples.
      const y=shape===facePoint?(i<24?251+1.25*i:i<124?281+.65*(i-24):346+2*(i-124)):i/m
      const row=shape===facePoint?[...profile(y,sections),y<304?0:profile(y,nose)[0]]:null
      for(let j=0;j<=n;j++){
        const z=2*j/n-1
        const a=angle*(shape===facePoint?z*(.4+.6*z*z):z)
        const v=shape(a,y,row)
        xyz.push(...v.p)
        uv.push(...v.uv)
        paint.push(...v.paint)
        const f=i*(n+1)+j
        if(j&&i)indices.push(f-n-2,f-1,f,f-n-2,f,f-n-1)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setAttribute('paint',new T.Float32BufferAttribute(paint,3))
    geo.setIndex(indices)
    geo.scale(unit*.001,unit*.001,unit*.001)
    geo.computeVertexNormals()
    const uniforms=Object.assign(Object.create(w.u),{skull:{value:bone}})
    const face=mesh(w,geo,fragment,{side:T.DoubleSide,uniforms},vertex,parent)
    face.frustumCulled=false
  }
  surface(facePoint,128,153,2.08,skin)
  surface(visorPoint,132,18,1.62,glass)
}
