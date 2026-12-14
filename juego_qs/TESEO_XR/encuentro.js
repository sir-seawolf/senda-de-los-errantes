// Simulación local. Nunca escribe en el marcador ni cambia datos de campaña.
export function encuentro({scene,ship,S,sound,mode='simulacion'}){
 if(mode!=='simulacion')throw Error('Modalidad sin validar')
 const T=THREE,AY=new T.Vector3(0,1,0),CZ=true,SHM=null,dmgE={style:{}}
 const WORLD=new T.Group(),PB=new T.Group(),arena=new T.Group()
 const origin=ship.position.clone(),orientation=ship.quaternion.clone()
 const shipP=new T.Vector3(),toLocal=v=>v,updWorld=()=>{},hudDraw=()=>{}
 const sfx=sound
 let CB,result='',disposed=false
 function finishRound(ok){result=ok?'Zona despejada':'Fin de la ronda'}
 // FUENTE_TESEO
 // El eje de salida del encuentro original es -X. Se alinea con la proa local -Z.
 arena.position.copy(origin)
 arena.quaternion.copy(orientation).multiply(new T.Quaternion().setFromAxisAngle(AY,-Math.PI/2))
 arena.add(WORLD,PB)
 arena.updateMatrixWorld(true)
 const inverse=arena.matrixWorld.clone().invert()
 const owned=new Set([GOLD,GLOW,ROCK,RED,SHOTG,FLASHG])
 function collect(o){
  if(o.geometry)owned.add(o.geometry)
  if(o.material)owned.add(o.material)
 }
 const M={dark:S(0x24303a),steel:S(0x85969a),frame:S(0x404a54)}
 begin()
 arena.traverse(collect)
 // Recursos temporales de la ronda. No liberar mallas compartidas al retirar una instancia.
 for(const group of [WORLD,PB]){
  const remove=group.remove.bind(group)
  group.remove=o=>{
   if(o.geometry&&!owned.has(o.geometry))o.geometry.dispose()
   if(o.material&&!owned.has(o.material))o.material.dispose()
   return remove(o)
  }
 }
 scene.add(arena)
 function sync(){shipP.copy(ship.position).applyMatrix4(inverse)}
 function fire(){
  if(disposed||CB.over||pcool>0)return
  ship.updateMatrixWorld(true);sync();pcool=.13;sfx('laser')
  const forward=new T.Vector3(0,0,-1).applyQuaternion(ship.quaternion).transformDirection(inverse)
  const target=shipP.clone().addScaledVector(forward,300)
  for(const x of [-1.6,1.6]){
   const o=new T.Vector3(x,-.64,-1.1).applyMatrix4(ship.matrixWorld).applyMatrix4(inverse)
   spawnShot(o,target.clone().sub(o).normalize(),0x7fe8ff)
  }
 }
 function update(dt){
  if(disposed)return
  sync()
  // Subpasos estables incluso cuando la aplicación pierde fotogramas.
  const n=Math.max(1,Math.ceil(dt*60))
  for(let i=0;i<n;i++)cbUpdate(dt/n)
 }
 function status(){
  return result||('SIM · Casco '+Math.max(0,CB.hp)+' · Drones '+(CB.nd-CB.kd)+' · Arcanitas '+(CB.na-CB.ka))
 }
 function draw(g){
  g.fillStyle='#061621';g.fillRect(0,0,1024,256)
  g.fillStyle='#f6bc75';g.font='bold 34px monospace';g.fillText(status(),26,55,716)
  g.fillStyle='#b4f4ed';g.font='29px monospace'
  g.fillText('STEELFANG  /  ENTRENAMIENTO',26,115)
  g.fillText('D: acción   I: salir',26,210)
  g.strokeStyle='#537980';g.beginPath();g.arc(875,128,100,0,7);g.stroke()
  const inv=ship.quaternion.clone().invert()
  let closest=Infinity,vertical=0
  for(const e of CB.en){
   const v=e.m.position.clone().sub(shipP).applyQuaternion(arena.quaternion).applyQuaternion(inv)
   if(v.length()<closest){closest=v.length();vertical=v.y}
   v.clampLength(0,190)
   g.fillStyle=e.k==='d'?'#ff6656':'#ffce70';g.fillRect(870+v.x*.48,123+v.z*.48,10,10)
  }
  g.fillStyle='#b4f4ed';g.fillText('▲',866,136)
  if(Number.isFinite(closest))g.fillText('Contacto '+Math.round(closest)+' m · ΔY '+Math.round(vertical),26,164)
 }
 function dispose(){
  if(disposed)return
  disposed=true;scene.remove(arena);arena.traverse(collect)
  owned.forEach(x=>x.dispose());owned.clear()
 }
 return {dispose,update,fire,status,draw,get state(){return CB}}
}
