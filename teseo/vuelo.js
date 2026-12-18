const T=THREE,r=new T.WebGLRenderer({antialias:true}),cam=new T.PerspectiveCamera(76,1,.035,4000)
document.body.append(r.domElement)
r.xr.enabled=true
r.xr.setReferenceSpaceType('local')
const ship=new T.Group(),seat=new T.Group()
scene.add(ship)
ship.add(seat)
seat.add(cam)
function resize(){
 if(r.xr.isPresenting)return
 r.setSize(innerWidth,innerHeight)
 cam.aspect=innerWidth/innerHeight
 cam.updateProjectionMatrix()
}
window.onresize=resize
resize()
window.S=(color,metalness=.3,roughness=.65,opts={})=>new T.MeshStandardMaterial({color,metalness,roughness,...opts})
const basic=color=>new T.MeshBasicMaterial({color})
window.M={frame:S(0x44494e),amb:basic(0xffbe61),green:basic(0x50ffdf),steel:S(0x949eab),white:S(0xeeeeee),red:basic(0xff4521)}
window.texPlate=new T.TextureLoader().load('img/tex/metal_plate_diff.jpg')
texPlate.wrapS=texPlate.wrapT=T.RepeatWrapping
buildFang()
fang.visible=extL.visible=extF.visible=true
scene.add(new T.HemisphereLight(0xd0e6ff,0xa39183,.65))
const groups=new Map()
for(const o of fang.children){
 if(!o.isMesh)continue
 if(!groups.has(o.material))groups.set(o.material,[])
 groups.get(o.material).push(o)
}
for(const list of groups.values()){
 const same=list.filter(o=>o.geometry===list[0].geometry)
 if(same.length<10)continue
 const inst=new T.InstancedMesh(same[0].geometry,same[0].material,same.length)
 same.forEach((o,i)=>{o.updateMatrix();inst.setMatrixAt(i,o.matrix);fang.remove(o)})
 fang.add(inst)
}
const stars=[]
for(let i=0;i<7600;i++)stars.push(...new T.Vector3().setFromSphericalCoords(2600,Math.acos(2*Math.random()-1),Math.random()*Math.PI*2).toArray())
scene.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(stars,3)),new T.PointsMaterial({color:0xc2dcff,size:1.55,sizeAttenuation:false})))
const steel=S(0x59626e,.46,.54,{map:texPlate}),black=S(0x16212a),gold=S(0xbe7c34),unit=new T.BoxGeometry()
function box(x,y,z,w,h,d,m=steel,angle=0){
 const o=new T.Mesh(unit,m)
 o.scale.set(w,h,d);o.position.set(x,y,z);o.rotation.z=angle;ship.add(o);return o
}
box(0,-.49,-.91,1.58,.44,.47,black)
box(0,-.3,-.93,1.65,.065,.51,steel)
box(0,-1,0,1.8,.14,2.4)
box(0,0,.68,1.85,1.9,.15)
box(0,.69,0,1.48,.08,1.5)
for(const s of [-1,1]){
 box(.88*s,-.6,0,.19,.95,2.2)
 box(.8*s,.19,-.84,.069,1.13,.1,black,s*.24)
 box(.75*s,.61,0,.1,.1,1.85)
 box(.77*s,-.26,-.1,.19,.13,1.35,black)
 box(.77*s,-.19,-.1,.023,.01,1.25,s>0?M.amb:M.green)
 box(1.65*s,-.69,.2,1.8,.13,1.3,steel,s*.09)
 box(2.42*s,-.6,.2,.13,.14,1.3,gold,s*.09)
 for(let j=0;j<6;j++)box(.63*s,-.42,-.661,.09,.028,.02,j===2?M.amb:black,j*.01).position.y-=j*.043
}
const light=new T.PointLight(0x87ceff,.82,2.6)
light.position.set(0,.22,-.38);ship.add(light)
const screen=document.createElement('canvas')
screen.width=1024;screen.height=256
const g=screen.getContext('2d'),map=new T.CanvasTexture(screen)
const panel=new T.Mesh(new T.PlaneGeometry(1.04,.26),new T.MeshBasicMaterial({map}))
panel.position.set(0,-.444,-.665);ship.add(panel)
const keys=new Set(),vel=new T.Vector3(),delta=new T.Vector3(),clock=new T.Clock()
let session,center=false,turn=false,back=false,prevX=false,warning=false,next=0
function home(){
 ship.position.set(0,-32,-225);ship.rotation.y=Math.PI;vel.setScalar(0)
}
home()
window.onkeydown=e=>{keys.add(e.code);if(e.code==='Home')home()}
window.onkeyup=e=>keys.delete(e.code)
window.onblur=()=>keys.clear()
const key=k=>Number(keys.has(k)),axis=x=>Math.abs(x)>.18?x:0
function controls(dt){
 let x=key('KeyD')-key('KeyA'),z=key('KeyS')-key('KeyW'),y=key('KeyR')-key('KeyF'),yaw=key('KeyE')-key('KeyQ'),brake=key('Space'),reset=false,recenter=false
 for(const src of session?.inputSources||[]){
 const pad=src.gamepad
 if(!pad)continue
 const [a,b]=pad.axes.slice(-2)
 if(src.handedness==='left'){x=axis(a);z=axis(b);recenter=pad.buttons[4]?.pressed}
 else if(src.handedness==='right'){yaw=axis(a);y=-axis(b);brake=pad.buttons[4]?.pressed;reset=pad.buttons[5]?.pressed}
 }
 if(reset&&!back)home()
 back=reset
 if(recenter&&!prevX)center=true
 prevX=recenter
 if(Math.abs(yaw)<.35)turn=false
 if(!turn&&Math.abs(yaw)>.72){ship.rotation.y-=Math.sign(yaw)*Math.PI/12;turn=true}
 delta.set(x,y,z).clampLength(0,1).multiplyScalar(22).applyQuaternion(ship.quaternion)
 if(brake)vel.setScalar(0)
 else vel.lerp(delta,1-Math.exp(-dt*2.7))
 delta.copy(ship.position).addScaledVector(vel,dt)
 const h=Math.hypot(delta.x,delta.z)
 warning=h<76&&delta.y>-265&&delta.y<103||delta.length()>780
 if(warning){
  if(h<76&&Math.hypot(ship.position.x,ship.position.z)>=76&&delta.length()<780){
   delta.x*=76.01/h;delta.z*=76.01/h
   ship.position.copy(delta)
  }
  vel.setScalar(0)
 }
 else ship.position.copy(delta)
}
function display(){
 const p=ship.position,v=delta.copy(p).negate().applyAxisAngle(new T.Vector3(0,1,0),-ship.rotation.y)
 g.fillStyle='#061621';g.fillRect(0,0,1024,256)
 g.fillStyle='#ffc170';g.font='bold 31px monospace';g.fillText('STEELFANG    /    '+(warning?'LÍMITE':'VUELO LIBRE'),32,45)
 g.fillStyle='#9eeeff';g.font='bold 55px monospace';g.fillText(vel.length().toFixed(1)+' m/s',32,127);g.fillText(Math.round(p.length())+' m',382,127)
 g.font='28px monospace';g.fillText('VELOCIDAD          A EP-7',32,168)
 g.fillStyle='#ffc170';g.fillText('A FRENO    B INICIO    X ASIENTO',32,226)
 g.strokeStyle='#4c9fae';g.beginPath();g.arc(864,128,100,0,7);g.stroke()
 const a=Math.atan2(v.x,-v.z)
 g.fillText('▲',856,136);g.fillStyle='#7dffdb';g.fillText('EP7',840+74*Math.sin(a),137-74*Math.cos(a));map.needsUpdate=true
}
const btn=document.querySelector('button'),msg=document.querySelector('span')
navigator.xr?.isSessionSupported('immersive-vr').then(ok=>btn.disabled=!ok).catch(()=>msg.textContent='VR no disponible')
btn.onclick=async()=>{
 try{
 session=await navigator.xr.requestSession('immersive-vr')
 session.addEventListener('end',()=>{session=null;seat.position.setScalar(0);cam.position.setScalar(0);cam.quaternion.identity();vel.setScalar(0);requestAnimationFrame(resize)},{once:true})
 session.addEventListener('squeeze',()=>session?.end())
 center=true
 await r.xr.setSession(session)
 }catch(e){msg.textContent=e.message;session?.end()}
}
r.setAnimationLoop((time,frame)=>{
 if(center&&frame&&session){
 const p=frame.getViewerPose(r.xr.getReferenceSpace())?.transform.position
 if(p){seat.position.set(-p.x,-p.y,-p.z);center=false}
 }
 controls(Math.min(clock.getDelta(),.05))
 if(time>next){display();next=time+100}
 r.render(scene,cam)
})
