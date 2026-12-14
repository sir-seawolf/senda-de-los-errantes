const $=id=>document.getElementById(id)
const comfort=$('comfort'),tele=$('tele')
comfort.add(new Option('Continuo','-1'))
const config='senda.piloto.1'
try{
 const saved=JSON.parse(localStorage.getItem(config))
 if(saved){
 comfort.value=saved.turn
 heightSelect.value=saved.height
 tele.checked=saved.tele
 }
}catch{}
function save(){
 try{localStorage.setItem(config,JSON.stringify({turn:comfort.value,height:heightSelect.value,tele:tele.checked}))}catch{}
 calibrate=true
 drawMenu()
}
for(const el of [comfort,tele,heightSelect])el.addEventListener('change',save)
function cycle(el){el.selectedIndex=(el.selectedIndex+1)%el.options.length;save()}
const leftHand=r.xr.getControllerGrip(0),otherHand=r.xr.getControllerGrip(1)
for(const hand of [leftHand,otherHand]){
 rig.add(hand)
 hand.addEventListener('connected',e=>hand.userData.side=e.data.handedness)
}
const pad=document.createElement('canvas')
pad.width=512;pad.height=768
const ink=pad.getContext('2d'),textureMenu=new T.CanvasTexture(pad)
const wrist=new T.Mesh(new T.PlaneGeometry(.31,.465),new T.MeshBasicMaterial({map:textureMenu,side:T.DoubleSide,depthTest:false,depthWrite:false}))
wrist.renderOrder=9998
scene.add(wrist)
wrist.visible=false
let menuOpen=false,pressed=false,before=0,mapOpen=false
function actions(){
 return [
 ['Giro · '+comfort.selectedOptions[0].text,()=>cycle(comfort)],
 [heightSelect.value==='0'?'De pie · real':'Sentado · '+heightSelect.value+' m',()=>cycle(heightSelect)],
 ['Salto · '+(tele.checked?'sí':'no'),()=>{tele.checked=!tele.checked;save()}],
 ...(lab?['mode','env','clip'].map(id=>[$(id).textContent,()=>$(id).click()]):[
 ['Mapa · '+rooms[index][2],()=>{mapOpen=true}],
 ['Cambiar cubierta',changeDeck],
 ['Anterior',()=>visit(index-1)]]),
 ['Métricas',()=>$('stats').click()],
 ['Cerrar menú',()=>setMenu(false)],
 ['Salir de VR',()=>session?.end()]
 ]
}
function drawMenu(){
 ink.fillStyle='#102330';ink.fillRect(0,0,512,768)
 ink.font='bold 30px sans-serif'
 if(mapOpen){
  const p=head()
  ink.fillStyle='#ffcb86'
  ink.fillText(deck?'Cubierta superior':'Cubierta inferior',20,48)
  ink.strokeStyle='#9af5e2'
  for(const [,n,,l,x,z,u,v] of rooms){
   if(FL[l]!==deck||x===undefined)continue
   ink.strokeRect(26+z*60,78+x*18,(v-z)*60,(u-x)*18)
   if(n)ink.fillText(String(n),28+z*60,108+x*18)
  }
  ink.fillStyle='#ff775a';ink.beginPath();ink.arc(26+p.z*60,78+p.x*18,10,0,Math.PI*2);ink.fill()
  ink.fillText('Gatillo · volver',20,740)
  textureMenu.needsUpdate=true
  return
 }
 actions().forEach(([name],i)=>{
 ink.fillStyle=i===8?'#ffc18a':'#a4f3e7'
 ink.fillText(name,22,54+i*768/9,470)
 ink.fillRect(20,79+i*768/9,470,1)
 })
 textureMenu.needsUpdate=true
}
function setMenu(v){menuOpen=v;mapOpen=false;wrist.visible=v;drawMenu()}
$('options').onclick=()=>{cycle(comfort)}
$('options').textContent='Cambiar giro'
function wristHit(){
 if(!menuOpen)return
 if(mapOpen)return ()=>{mapOpen=false;drawMenu()}
 const h=ray.intersectObject(wrist)[0]
 if(!h)return ()=>{}
 const action=actions()[Math.min(8,Math.floor((1-h.uv.y)*9))][1]
 return ()=>{action();drawMenu()}
}
r.xr.addEventListener('sessionend',()=>setMenu(false))
const keys=new Set()
window.addEventListener('keydown',e=>{if(!e.target.matches('input,select'))keys.add(e.code)})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',()=>keys.clear())
const stick=v=>Math.sign(v)*Math.max(0,Math.abs(v)-.18)/.82
const dir=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(0,1,0)
function drive(time){
 const dt=Math.max(0,Math.min(.05,(time-before)/1000))
 before=time
 let x=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),z=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),yaw=0,push=false
 if(session)for(const src of session.inputSources){
 const g=src.gamepad
 if(!g)continue
 if(src.handedness==='left'){x=stick(g.axes[2]||0);z=-stick(g.axes[3]||0)}
 if(src.handedness==='right'){yaw=stick(g.axes[2]||0);push=g.buttons[3]?.pressed}
 }
 if(push&&!pressed)setMenu(!menuOpen)
 pressed=push
 if(menuOpen){
 const hand=[leftHand,otherHand].find(h=>h.visible&&h.userData.side==='left')
 if(hand)hand.getWorldPosition(wrist.position)
 else wrist.position.copy(head()).addScaledVector(cam.getWorldDirection(dir),.7)
 wrist.position.y+=.19
 wrist.lookAt(head());wrist.updateMatrixWorld()
 return
 }
 if(comfort.value==='-1'&&yaw){
 const p=head(),angle=-yaw*dt*.87
 rig.rotateY(angle);rig.position.sub(p).applyAxisAngle(up,angle).add(p)
 rig.updateMatrixWorld(true)
 }else if(Number(comfort.value)>0){
 if(Math.abs(yaw)<.3)latched=false
 if(!latched&&Math.abs(yaw)>.7){turn(-Math.sign(yaw));latched=true}
 }
 if(!(x||z)||(!lab&&rooms[index][0]==='cab'))return
 cam.getWorldDirection(dir);dir.y=0;dir.normalize()
 right.crossVectors(dir,up)
 dir.multiplyScalar(z).addScaledVector(right,x).clampLength(0,1).multiplyScalar(dt*1.35)
 const p=head()
 for(const k of ['x','z']){
 const next=p.clone();next[k]+=dir[k]
 if(lab?Math.abs(next.x)<2.13&&next.z>-.22&&next.z<1.17:clearPath(p,next))p.copy(next)
 }
 move(p.x,p.z);rig.updateMatrixWorld(true)
}
