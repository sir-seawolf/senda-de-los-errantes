const T=THREE,{ren:r,scene,cam,ROOMS,FL,free,doorObjs,lights,inStair}=window.ship
const btn=document.querySelector('#xrbar button'),msg=document.querySelector('#xrbar span'),failures=[]
const rig=new T.Group()
scene.add(rig)
rig.add(cam)
r.xr.enabled=true
r.xr.setFramebufferScaleFactor(.75)
r.setPixelRatio(1)
cam.far=45
cam.updateProjectionMatrix()
const resize=()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
const mixer=null,light=()=>{}
let active=true,deck=0,index=0,held=false
function dispose(root){
 root.traverse(o=>{o.geometry?.dispose();for(const m of [].concat(o.material||[])){
 for(const t of Object.values(m))if(t?.isTexture)t.dispose()
 m.dispose()
 }})
}
const rooms=[...ROOMS,['han',14,'Hangar',0,18,1.6,30,7.3]]
rooms.push(['cab',0,'Cabina de Juanda · visita',0])
const menu=document.querySelector('#rooms')
rooms.forEach(a=>menu.add(new Option(a[2])))
function reset(){
 deck=0
 rig.position.set(0,0,0)
 rig.rotation.set(0,0,0)
 cam.position.set(0,1.74,0)
 cam.rotation.set(-.12,0,0,'YXZ')
 visit(index)
}

// El seguimiento físico también desplaza la cámara entre teletransportes.
const safe=new T.Vector3()
let anchor=false, firstPose=true
const originalMove=move, originalNavigate=navigate, originalHit=hit
move=function(x,z){
 originalMove(x,z)
 safe.set(x,deck,z)
 anchor=true
}
function clearPath(a,b){
 const length=Math.hypot(b.x-a.x,b.z-a.z)
 if(!Number.isFinite(length)||length>8)return false
 const steps=Math.max(1,Math.ceil(length/.045))
 const level=rooms[index][3]
 for(let i=1;i<=steps;i++){
  const x=a.x+(b.x-a.x)*i/steps,z=a.z+(b.z-a.z)*i/steps
  if(inStair(x,z)||!free(x,z,level))return false
  if(doorObjs.some(d=>d.lvl===level&&!d.open&&Math.hypot(x-d.x,z-d.z)<.34))return false
 }
 return true
}
hit=function(){
 const result=originalHit()
 return result&&clearPath(head(),point)?result:undefined
}
r.xr.addEventListener('sessionstart',()=>{firstPose=true})
navigate=function(){
 if(r.xr.isPresenting&&anchor&&rooms[index][0]!=='cab'){
  if(firstPose){
   originalMove(safe.x,safe.z)
   firstPose=false
  }else{
   const p=head()
   if(clearPath(safe,p))safe.copy(p)
   else originalMove(safe.x,safe.z)
  }
  rig.updateMatrixWorld(true)
 }
 originalNavigate()
}

const ray=new T.Raycaster(), point=new T.Vector3(), axis=new T.Vector3(0,1,0)
function head(){
 return cam.getWorldPosition(new T.Vector3())
}
function move(x,z){
 const p=head()
 rig.position.x+=x-p.x
 rig.position.z+=z-p.z
}
function turn(sign){
 const p=head()
 rig.rotateY(sign*Math.PI/6)
 rig.updateMatrixWorld(true)
 // En XR la cámara estéreo se actualiza al renderizar. Girar el origen alrededor de la cabeza.
 rig.position.sub(p).applyAxisAngle(axis,sign*Math.PI/6).add(p)
}
function visit(i){
 const chosen=(i+rooms.length)%rooms.length
 const [, ,name,l,a,b,c,d]=rooms[chosen]
 if(rooms[chosen][0]==='cab'){
 const eye=window.ship.MECHEYE.getWorldPosition(new T.Vector3())
 index=menu.selectedIndex=chosen
 rig.position.y+=eye.y-1.74-deck
 deck=eye.y-1.74
 rig.rotation.y=Math.PI/2
 cam.rotation.y=0
 move(eye.x,eye.z)
 rig.updateMatrixWorld(true)
 return
}
let best=Infinity,dest
 for(let x=a+.35;x<c-.3;x+=.22)for(let z=b+.35;z<d-.3;z+=.22){
 const cost=Math.hypot(x-(a+c)/2,z-(b+d)/2)
 if(cost<best&&!inStair(x,z)&&free(x,z,l)){best=cost;dest=[x,z]}
 }
 if(!dest){msg.textContent='Sin espacio libre en '+name;menu.selectedIndex=index;return}
 index=menu.selectedIndex=chosen
 rig.position.y+=FL[l]-deck
 deck=FL[l]
 move(...dest)
 rig.updateMatrixWorld(true)
}
menu.onchange=()=>visit(menu.selectedIndex)
function hit(){
 if(rooms[index][0]==='cab')return
 const dir=ray.ray.direction
 if(dir.y>-.06)return
 const distance=(deck-ray.ray.origin.y)/dir.y
 if(distance<0||distance>6)return
 ray.ray.at(distance,point)
 const start=head()
 for(let n=1;n<=40;n++){
 const x=start.x+(point.x-start.x)*n/40,z=start.z+(point.z-start.z)*n/40
 if(inStair(x,z)||!free(x,z,rooms[index][3]))return
 }
 return 'floor'
}
const plate=new T.TextureLoader().load('img/tex/metal_plate_nor.jpg')
plate.wrapS=plate.wrapT=T.RepeatWrapping
plate.repeat.set(2,2)
const metal=window.ship.M
metal.wallW.normalMap=plate
metal.wallW.normalScale.set(.38,.38)
metal.wall.normalScale.set(.65,.65)
metal.floor.normalScale.set(.55,.55)
const fill=new T.PointLight(0x86caff,.46,4)
rig.add(fill)
fill.position.set(.5,2.1,.4)
let last=new T.Vector3(100,100,100)
function navigate(){
 let step=0
 if(session)for(const src of session.inputSources){
 const b=src.gamepad?.buttons
 if(src.handedness==='right'&&b?.[5]?.pressed)step=1
 if(src.handedness==='left'&&b?.[4]?.pressed)step=-1
 if(src.handedness==="left"&&b?.[5]?.pressed)step=2
 }
 if(step&&!held){
 if(step===2)visit(rooms.findIndex(a=>a[0]===(rooms[index][3]?'pasL':'pasU')))
 else visit(index+step)
}
 held=!!step
 const p=head()
 if(last.distanceToSquared(p)<.04)return
 last.copy(p)
 doorObjs.forEach(d=>{
 const open=d.lvl===rooms[index][3]&&Math.hypot(p.x-d.x,p.z-d.z)<1.9
 d.open=Number(open)
 d.leaf.visible=!open
 })
 const score=v=>v.position.distanceToSquared(p)+(p.x<18&&Math.abs(v.position.y-p.y)>2?80:0)
 lights.sort((a,b)=>score(a)-score(b))
 lights.forEach((v,i)=>v.visible=i<3)
}
reset()

function select(target){
 if(target==='light')light()
 if(target==='floor')move(point.x,point.z)
}
const controllers=[0,1].map(i=>{
 const c=r.xr.getController(i)
 rig.add(c)
 const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,0,-1)]),new T.LineBasicMaterial({color:0x72efff}))
 c.add(line)
 const ring=new T.Mesh(new T.RingGeometry(.105,.13,24),new T.MeshBasicMaterial({color:0x72efff,side:T.DoubleSide}))
 ring.rotation.x=-Math.PI/2
 ring.visible=false
 scene.add(ring)
 function aim(){
 ray.ray.origin.setFromMatrixPosition(c.matrixWorld)
 ray.ray.direction.set(0,0,-1).transformDirection(c.matrixWorld)
 return hit()
 }
 c.addEventListener('select',()=>select(aim()))
 c.addEventListener('squeeze',()=>session?.end())
 return ()=>{
 const dest=session&&c.visible&&aim()
 ring.visible=dest==='floor'
 if(ring.visible)ring.position.copy(point).setY(deck+.008)
 line.scale.z=ring.visible?ray.ray.origin.distanceTo(point):.45
 }
})
let session,latched=false,calibrate=false,buttonHeld=false
const heightSelect=document.querySelector('#height')
function adjustHeight(frame){
 if(!session||!frame||frame.session!==session)return
 const pressed=Array.from(session.inputSources).some(src=>
   src.handedness==='right'&&src.gamepad?.mapping==='xr-standard'&&src.gamepad.buttons[4]?.pressed)
 if(pressed&&!buttonHeld)calibrate=true
 buttonHeld=pressed
 if(!calibrate)return
 const pose=frame.getViewerPose(r.xr.getReferenceSpace())
 if(!pose)return
 const y=pose.transform.position.y
 const target=Number(heightSelect.value)
 rig.position.y=deck+(target?target-y:0)
 rig.updateMatrixWorld(true)
 calibrate=false
 msg.textContent='Altura inicial del visor '+y.toFixed(2)+' m'
}
function inputs(){
 controllers.forEach(update=>update())
 if(!session)return
 let x=0
 for(const src of session.inputSources){
 const a=src.gamepad?.axes
 if(a){const v=a.length>=4?a[2]:a[0];if(Math.abs(v)>Math.abs(x))x=v}
 }
 if(Math.abs(x)<.35)latched=false
 if(!latched&&Math.abs(x)>.75){turn(-Math.sign(x));latched=true}
}
let start
r.domElement.onpointerdown=e=>{if(!session){start=[e.clientX,e.clientY,cam.rotation.y,cam.rotation.x];r.domElement.setPointerCapture(e.pointerId)}}
r.domElement.onpointermove=e=>{
 if(start&&!session){
 cam.rotation.y=start[2]+(start[0]-e.clientX)*.004
 cam.rotation.x=T.MathUtils.clamp(start[3]+(start[1]-e.clientY)*.004,-1.48,1.48)
 }}
r.domElement.onpointerup=e=>{
 if(start&&!session&&Math.hypot(start[0]-e.clientX,start[1]-e.clientY)<5){
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam)
 select(hit())
 }
 start=null
}
window.onkeydown=e=>{if(!session)({q:()=>turn(1),e:()=>turn(-1),l:light})[e.key.toLowerCase()]?.()}
async function detect(){
 try{
 const ok=await navigator.xr?.isSessionSupported('immersive-vr')
 btn.disabled=!ok
 if(!failures.length)msg.textContent=ok?'VR disponible':'Vista de escritorio · VR no disponible'
 }catch{msg.textContent='No se pudo consultar WebXR'}
}
detect()
btn.onclick=async()=>{
 if(session)return session.end()
 btn.disabled=true
 try{
 session=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']})
 session.addEventListener('end',()=>{
 // al salir de VR: donde estabas y mirando adonde mirabas (sin alabeo, cabeceo acotado), a la altura de escritorio
 const p=head(),q=new T.Euler().setFromQuaternion(cam.getWorldQuaternion(new T.Quaternion()),'YXZ'),d0=deck
 session=null
 reset()
 cam.matrixAutoUpdate=true
 if(Math.abs(deck-d0)<.05&&!inStair(p.x,p.z)&&free(p.x,p.z,rooms[index][3]))move(p.x,p.z)
 cam.rotation.set(T.MathUtils.clamp(q.x,-.6,.6),q.y-rig.rotation.y,0,'YXZ')
 latched=false
 btn.textContent='Entrar en VR'
 btn.disabled=false
 requestAnimationFrame(resize)
 },{once:true})
 reset()
 cam.position.setScalar(0)
 cam.rotation.set(0,0,0)
 calibrate=true
 buttonHeld=false
 await r.xr.setSession(session)
 btn.textContent='Salir de VR'
 }catch(e){
 await session?.end().catch(()=>{})
 msg.textContent='VR · '+e.name
 }finally{btn.disabled=false}
}
const clock=new T.Clock()
r.setAnimationLoop((time,frame)=>{
 adjustHeight(frame)
 mixer?.update(Math.min(clock.getDelta(),.06))
 navigate()
 inputs()
 r.render(scene,cam)
})
window.addEventListener('pagehide',e=>{
 if(e.persisted)return
 active=false
 session?.end()
 r.setAnimationLoop(null)
 mixer?.stopAllAction()
 dispose(scene)
 r.dispose()
})
