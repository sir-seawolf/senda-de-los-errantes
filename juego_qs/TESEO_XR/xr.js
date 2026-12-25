const T=window.THREE, btn=document.querySelector('button'), msg=document.querySelector('span')
const r=new T.WebGLRenderer({antialias:true}), scene=new T.Scene(), rig=new T.Group()
document.body.append(r.domElement)
r.outputEncoding=T.sRGBEncoding
r.xr.enabled=true
const cam=new T.PerspectiveCamera(68,1,.04,20)
scene.add(rig)
rig.add(cam)
function resize(){
 if(r.xr.isPresenting)return
 cam.aspect=innerWidth/innerHeight
 cam.updateProjectionMatrix()
 r.setSize(innerWidth,innerHeight)
}
window.onresize=resize
resize()
function reset(){
 rig.position.set(0,0,.94)
 rig.rotation.set(0,0,0)
 cam.position.set(0,1.58,0)
 cam.rotation.set(-.19,0,0,'YXZ')
}
reset()
const steel=new T.MeshStandardMaterial({color:0x526372,metalness:.37,roughness:.65})
const dark=new T.MeshStandardMaterial({color:0x242f38})
const strip=new T.MeshBasicMaterial({color:0xffcb82})
const unit=new T.BoxGeometry()
function box(x,y,z,w,h,d,m=steel){
 const o=new T.Mesh(unit,m)
 o.scale.set(w,h,d)
 o.position.set(x,y,z)
 scene.add(o)
 return o
}
const failures=[]
function fail(file){failures.push(file);msg.textContent='Falta '+failures.join(', ')}
const tex=new T.TextureLoader().load('./concrete_floor_1k.jpg',undefined,undefined,()=>fail('suelo'))
tex.encoding=T.sRGBEncoding
tex.wrapS=tex.wrapT=T.RepeatWrapping
tex.repeat.set(3,2)
const floor=box(0,-.05,0,5,.1,3.05,new T.MeshStandardMaterial({map:tex,color:0x859097}))
box(0,2.71,0,5,.1,3.05,dark)
for(const s of [-1,1]){
 box(s*2.55,1.33,0,.1,2.66,3.05)
 box(0,1.33,s*1.575,5,2.66,.1)
 box(0,.1,s*1.49,5,.2,.07,dark)
 for(const x of [-2,-1,0,1,2])box(x,1.33,s*1.47,.075,2.66,.11,dark)
 box(0,2.57,s*.81,5,.16,.22)
 box(0,2.48,s*.81,3.8,.02,.055,s<0?strip:new T.MeshBasicMaterial({color:0xa0e5ff}))
}
scene.add(new T.HemisphereLight(0xc8e7ff,0x535563,.86))
const lamp=new T.PointLight(0xffac60,1.9,4)
lamp.position.set(-.65,2.23,-.65)
scene.add(lamp)
const cold=new T.PointLight(0x84cdff,1.25,4)
cold.position.set(1.75,2,.56)
scene.add(cold)
box(0,.87,-1.03,1.95,.11,.82)
for(const x of [-.83,.83])box(x,.41,-1.04,.16,.82,.72,dark)
const toggle=box(0,.86,-.605,.24,.085,.045,strip)
function light(){lamp.visible=!lamp.visible;strip.color.setHex(lamp.visible?0xffcb82:0x664530)}
const loader=new T.GLTFLoader()
let mixer, active=true
function dispose(root){
 root.traverse(o=>{if(o.geometry)o.geometry.dispose()
 for(const m of [].concat(o.material||[])){for(const p of Object.values(m))if(p?.isTexture)p.dispose();m.dispose()}})
}
async function load(file,place){
 try{
 const g=await loader.loadAsync('./'+file+'.glb')
 if(!active)return dispose(g.scene)
 place(g)
 }catch(e){fail(file);console.warn(e)}
}
const props=load('nave',g=>{
 function put(name,x,y,z,angle=0){
 const o=g.scene.getObjectByName(name).clone()
 o.position.set(x,y,z)
 o.rotation.y=angle
 scene.add(o)
 }
 put('monitor_estado',-.48,.925,-1.05)
 put('taza_teseo',.36,.925,-.9)
 put('consola',-1.42,0,-1.15)
 put('taquilla',-2.15,0,-1.2)
 put('caja_metal',2,0,-1)
 put('caja_metal',2,.6,-1)
})
const actor=props.then(()=>load('robogato',g=>{
 scene.add(g.scene)
 g.scene.position.set(1.29,0,-.68)
 g.scene.rotation.y=-.66
 mixer=new T.AnimationMixer(g.scene)
 mixer.clipAction(g.animations.find(a=>a.name==='idle')).play()
}))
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
function hit(){
 const h=ray.intersectObjects([floor,toggle],false)[0]
 if(!h)return
 if(h.object===toggle)return 'light'
 point.copy(h.point)
 if(Math.abs(point.x)<2.13&&point.z>-.22&&point.z<1.17)return 'floor'
}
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
 if(ring.visible)ring.position.copy(point).setY(.008)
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
 rig.position.y=target?target-y:0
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
actor.then(detect)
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
