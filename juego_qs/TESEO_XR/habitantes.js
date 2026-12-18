// Un agente recorre un grafo de puntos transitables. La ficha aporta clips, límites y reacciones.
function habitante({model,mixer,clips,points,valid,speed=.66,react,animation}){
 const actions=new Map(clips.map(c=>[c.name,mixer.clipAction(c)]))
 let state='',current,remaining=0,next=1,follow=false,step=0,noticed=false,face=null,urgent=null
 const p=model.position
 function play(key,seconds=Infinity,once=false){
  if(state===key)return
  const a=actions.get(animation[key])||actions.get(animation.idle)
  if(current!==a){
   current?.fadeOut(.17)
   a.reset().setLoop(once?T.LoopOnce:T.LoopRepeat,once?1:Infinity)
   a.clampWhenFinished=once;a.fadeIn(.17).play();current=a
  }
  state=key;remaining=once?a.getClip().duration:seconds
 }
 function turn(x,z,dt){
  const delta=Math.atan2(x-p.x,z-p.z)-model.rotation.y
  const a=Math.atan2(Math.sin(delta),Math.cos(delta))
  model.rotation.y+=T.MathUtils.clamp(a,-dt*3.8,dt*3.8)
  return Math.abs(a)<.43
 }
 function clear(x,z){
  const n=Math.ceil(Math.hypot(x-p.x,z-p.z)/.09)
  for(let i=1;i<=n;i++)if(!valid(p.x+(x-p.x)*i/n,p.z+(z-p.z)*i/n))return false
  return true
 }
 function tick(dt,eye){
  const d=Math.hypot(p.x-eye.x,p.z-eye.z)
  const near=d<1.38&&Math.abs(eye.y-p.y)<2.6
  if(near&&!noticed)react('saludo',p)
  noticed=near
  remaining-=dt
  if(state==='enter'||state==='exit'){
   if(remaining<=0)state==='enter'?play('sit',3.6):play('idle',.6)
   return
  }
  if(state==='sit'){
   if(near||follow||urgent||remaining<=0)play('exit',0,true)
   return
  }
  if(near){play('look',1);turn(eye.x,eye.z,dt);return}
  if(state!=='walk'&&state!=='turn'&&remaining>0&&!follow&&!urgent){
   if(face)turn(face.x,face.z,dt)
   return
  }
  let target=urgent||points[next]
  if(follow){
   if(d<1.45){play('look',1);turn(eye.x,eye.z,dt);return}
   // Elegir el punto visible más cercano al jugador si la mesa corta el trayecto.
   const candidates=points.filter(q=>clear(q.x,q.z)).sort((a,b)=>Math.hypot(a.x-eye.x,a.z-eye.z)-Math.hypot(b.x-eye.x,b.z-eye.z))
   target=clear(eye.x,eye.z)?eye:candidates[0]
   if(!target){play('look');return}
  }
  if(!clear(target.x,target.z)){
   urgent=null
   next=points.findIndex(q=>clear(q.x,q.z))
   if(next<0)next=0
   play('idle',.5);return
  }
  const len=Math.hypot(target.x-p.x,target.z-p.z)
  if(len<.05){
   if(follow){play('look');turn(eye.x,eye.z,dt);return}
   // Iniciativa: tras un encargo vuelve a su ruta donde la dejó.
   if(target===urgent){urgent=null;face=target.face||null;if(target.action)react(target.action,p);play('idle',target.wait||1.7);return}
   if(target.rest){
    p.x=target.x;p.z=target.z
    if(!turn(target.face.x,target.face.z,dt)){play('turn');return}
    model.rotation.y=Math.atan2(target.face.x-p.x,target.face.z-p.z)
   }
   next=(next+1)%points.length
   if(target.action)react(target.action,p)
   face=target.face||null
   play(target.rest?'enter':'idle',target.wait||1.7,!!target.rest)
   return
  }
  if(!turn(target.x,target.z,dt)){play('turn');return}
  play('walk')
  const advance=Math.min(dt*speed,len)
  p.x+=(target.x-p.x)*advance/len;p.z+=(target.z-p.z)*advance/len
  step+=advance
  if(step>.31){react('paso',p);step=0}
 }
 play('idle',2)
 return {tick,encargo(accion){const q=points.find(q=>q.action===accion);if(q){urgent=q;remaining=0}return !!q},get urgent(){return urgent},get state(){return state},get follow(){return follow},toggle(){
  follow=!follow;remaining=0
  if(!follow){next=points.findIndex(q=>clear(q.x,q.z));if(next<0)next=0}
 }}
}
function rutinaComedor(h){
 const points=[{x:4.35,z:1.22,rest:!!h.perch,face:{x:4.35,z:2}},{x:4.86,z:2.6,action:'consulta',face:{x:5.68,z:2.77},wait:2.4},
  {x:4.61,z:1.56},{x:2.64,z:1.54,wait:2},{x:1.26,z:1.54},{x:2.8,z:1.54},{x:4.35,z:1.55,wait:.1}]
 const valid=(x,z)=>x>1&&x<5.13&&z>1.18&&z<3.05&&free(x,z,0)
 return habitante({model:h.robot,mixer:h.mix,clips:h.clips,points,valid,
  animation:{idle:'idle',walk:'walk',enter:'sit_enter',sit:'sit',exit:'sit_exit',look:'idle',turn:'idle'},
  react:(accion,pos)=>window.dispatchEvent(new CustomEvent('senda:evento',{detail:{tipo:'habitante',id:'luis',accion,posicion:pos.toArray()}}))})
}
