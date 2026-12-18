// Coordenadas métricas del exterior. Escena compartida, detalle de estancia local.
function escalaOrbital(){
 const cm=c=>new T.MeshStandardMaterial({color:c}),M={glass:basic(0x295970),frame:steel,dark:black}
 const lip=-50*.82*Math.sqrt(1-(28/50)**2)-.5
 const gate=new T.Vector3(23,8,-86),pad=new T.Vector3(23,1.65,lip+6)
 const p=ship.position,exit=pad.clone().add(new T.Vector3(-3.9,0,0))
 const stats={}
 let zone,craft,route=[],walking=false,landed=false,error='',clockStart
 const near=()=>p.distanceTo(exit)<1.9
 function release(){
  if(zone){
   scene.remove(zone)
   const owned=new Set()
   zone.traverse(o=>{if(o.geometry&&o.geometry!==unit)owned.add(o.geometry)})
   owned.forEach(x=>x.dispose())
   zone=craft=null
  }
 }
 // MODELO_EP7
 function prepare(){
  if(zone)return true
  const start=performance.now()
  try{
   zone=new T.Group()


   craft=steelfang(pad.x,pad.z)
   craft.rotation.y=Math.PI/2
   craft.visible=false;zone.add(craft)
   const lamp=new T.PointLight(0xffdfae,1.65,22)
   lamp.position.set(21,6,pad.z);zone.add(lamp)
   function strip(x,z,w,d,m){
    const o=new T.Mesh(unit,m);o.scale.set(w,.02,d);o.position.set(x,m===steel ? .01 : .031,lip+z);zone.add(o)
   }
   strip(21,12,13.8,23.9,steel)
   for(const side of [-1,1]){
    for(let i=1;i<12;i+=2)strip(23+side*3.4,i,.09,1,gold)
    strip(23+side*3.1,6,.045,7,basicLane)
   }
   for(let i=0;i<6;i++)strip(18,3+i*2,1.1,.18,gold)
   scene.add(zone);error='';stats.prepareMs=performance.now()-start
   return true
  }catch(e){release();error='Fallo de muelle · reintentar o salir';console.warn(e);return false}
 }
 function assist(manual=false){
  if(route.length||landed||!prepare())return false
  if(p.z> -76 && !(manual&&p.distanceTo(gate)<=6)){error='Vuelve al frente · Z ≤ −76';return false}
  if(manual&&(p.distanceTo(gate)>6||vel.length()>5)){error='Acércate a 6 m y frena';return false}
  error='';warning=false;vel.setScalar(0);clockStart=0
  route=[gate,new T.Vector3(23,8,lip-6),new T.Vector3(23,4,lip+6),pad]
  return true
 }
 function step(dt){
  if(!route.length)return false
  clockStart+=dt
  const d=route[0].clone().sub(p),dist=d.length()
  ship.quaternion.rotateTowards(new T.Quaternion(0,1,0,0),dt*1.1)
  vel.copy(d.normalize()).multiplyScalar(Math.min([0,1.5,4,10,22][route.length],dist/Math.max(.001,dt)))
  p.addScaledVector(vel,dt)
  if(p.distanceTo(route[0])<.001){
   p.copy(route.shift())
   if(!route.length){landed=true;vel.setScalar(0);stats.simulatedSeconds=+clockStart.toFixed(2)}
  }
  return true
 }
 // Reanudar un viaje guardado: atracado en el muelle sin repetir el descenso.
 function aterrizar(){
  if(landed)return true
  if(!prepare())return false
  route=[];p.copy(pad);vel.setScalar(0);ship.quaternion.set(0,1,0,0);landed=true
  return true
 }
 function walk(on){
  if(!landed||(!on&&!near()))return false
  walking=on;keys.clear();center=true
  ship.children.forEach(o=>{if(o!==seat)o.visible=!on})
  craft.visible=on;p.copy(on?exit:pad);ship.rotation.set(0,on?-Math.PI/2:Math.PI,0)
  return true
 }
 function stroll(dt,game){
  let x=key('KeyD')-key('KeyA'),z=key('KeyS')-key('KeyW'),yaw=key('KeyE')-key('KeyQ')
  for(const src of session?.inputSources||[]){
   if(!src.gamepad)continue
   const [a,b]=src.gamepad.axes.slice(-2)
   if(src.handedness==='left'){x=axis(a);z=axis(b)}
   else yaw=axis(a)
  }
  if(game){x+=axis(game.axes[0]);z+=axis(game.axes[1]);yaw+=axis(game.axes[2])}
  ship.rotation.y-=yaw*dt*1.35
  delta.set(x,0,z).clampLength(0,1).applyQuaternion(ship.quaternion).multiplyScalar(dt*1.65)
  const safe=(x,z)=>x>16&&x<27.4&&z>lip+.8&&z<lip+20&&(Math.abs(x-pad.x)>3||Math.abs(z-pad.z)>3.8)
  if(safe(p.x+delta.x,p.z))p.x+=delta.x
  if(safe(p.x,p.z+delta.z))p.z+=delta.z
 }
 function reset(){
  if(walking){p.copy(exit);walk(false)}
  route=[];landed=walking=false;error=''
  if(craft)craft.traverse(o=>{if(o.material&&![steel,black,M.glass].includes(o.material))o.material.dispose()})
  release()
 }
 function hint(){
  if(walking)return near()?'EP-7 · Embarcar':'EP-7 · Vuelve a la franja junto al ala'
  if(landed)return 'EP-7 · Desembarcar'
  if(route.length)return 'EP-7 · Descenso guiado · '+Math.round(p.distanceTo(pad))+' m'
  const d=gate.clone().sub(p).applyQuaternion(ship.quaternion.clone().invert())
  return (error?error+' · ':'')+'Baliza '+Math.round(d.length())+' m · '+(d.x<0?'←':'→')+Math.round(Math.abs(d.x))+' '+(d.y<0?'↓':'↑')+Math.round(Math.abs(d.y))+(d.z>0?' detrás':'')
 }
 return {steelfang,prepare,assist,aterrizar,step,walk,stroll,reset,hint,stats,near,get landed(){return landed},get walking(){return walking},get guiding(){return !!route.length}}
}
const basicLane=M.green,destino=escalaOrbital()
