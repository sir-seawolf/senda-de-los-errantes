// Objeto vertical con pivote inferior. Las superficies se expresan en metros.
function manipulable(object,{radius,height,home,surfaces}){
 let owner=null
 const hint=new T.Mesh(new T.RingGeometry(radius,radius+.008,32),new T.MeshBasicMaterial({color:0x5effcd,side:T.DoubleSide}))
 scene.add(hint);hint.rotation.x=-Math.PI/2
 function place(p,drop=false){
  if(!Number.isFinite(p.x+p.y+p.z)||Math.abs(p.x)>2.5||Math.abs(p.z)>1.52||p.y<-.3||p.y>2.66)p=home
  const x=T.MathUtils.clamp(p.x,-2.5+radius,2.5-radius),z=T.MathUtils.clamp(p.z,-1.52+radius,1.52-radius)
  let support=0
  for(const [a,b,c,d,h] of surfaces)if(x>a-radius&&x<b+radius&&z>c-radius&&z<d+radius)support=Math.max(support,h)
  object.position.set(x,drop?support:T.MathUtils.clamp(p.y,support,2.66-height),z)
 }
 const near=p=>object.position.distanceTo(p)<.235
 function take(who,p){
  if(owner||!near(p))return false
  owner=who;return true
 }
 function release(who){
  if(who!==owner)return
  owner=null;place(object.position,true)
 }
 function reset(){owner=null;place(home,true)}
 const grips=[leftHand,otherHand]
 for(const [i,grip] of grips.entries()){
  const source=r.xr.getController(i)
  source.addEventListener('squeezestart',()=>{if(!menuOpen&&grip.visible)take(grip,grip.getWorldPosition(new T.Vector3()))})
  for(const event of ['squeezeend','disconnected'])source.addEventListener(event,()=>release(grip))
 }
 r.xr.addEventListener('sessionend',reset)
 const cursor=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-home.y)
 const canvas=r.domElement
 function project(e){
  const b=canvas.getBoundingClientRect()
  cursor.setFromCamera({x:2*(e.clientX-b.left)/b.width-1,y:1-2*(e.clientY-b.top)/b.height},cam)
 }
 canvas.addEventListener('pointerdown',e=>{
  if(session)return
  project(e)
  const h=cursor.intersectObject(object,true)[0]
  if(h&&take('pc',h.point)){
   plane.constant=-object.position.y
   e.stopImmediatePropagation();canvas.setPointerCapture(e.pointerId)
  }
 },true)
 canvas.addEventListener('pointermove',e=>{
  if(owner!=='pc')return
  project(e)
  const p=cursor.ray.intersectPlane(plane,new T.Vector3())
  if(p){p.y+=.12;place(p)}
  e.stopImmediatePropagation()
 },true)
 for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
  if(owner==='pc'){e.stopImmediatePropagation();release('pc')}
 },true)
 window.addEventListener('keydown',e=>{if(e.code==='KeyR')reset()})
 function update(){
  if(owner&&owner!=='pc'){
   const p=owner.localToWorld(new T.Vector3(-.05,-.05,-.035))
   place(p)
  }
  hint.visible=!!owner||grips.some(g=>g.visible&&near(g.getWorldPosition(new T.Vector3())))
  hint.position.copy(object.position);hint.position.y+=.004
 }
 if(params.has('test')){
  const check=v=>{if(!v)throw Error('Fallo de manipulación')}
  check(!take('pc',new T.Vector3(2,2,2)))
  check(take('pc',home)&&!take('otro',home))
  place(new T.Vector3(.2,.3,-1));release('pc');check(object.position.y===.925)
  place(new T.Vector3(0,1,0),true);check(object.position.y===0)
  place(new T.Vector3(5,1,0),true);check(object.position.equals(home))
  console.log('LAB READY taza')
 }
 return {update,reset,place,take,release}
}
