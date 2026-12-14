// Síntesis local. Un contexto y un oyente para toda la visita.
function ambienteNave(){
 const names=['Ambiente','Mecanismos','Pasos','Habitantes','Comunicaciones','Alarmas']
 const levels=[.42,.55,.42,.55,.45,.32],flows=[],controls=[]
 const field=document.createElement('fieldset')
 field.innerHTML='<legend>Audio espacial</legend>'
 $('xrbar').append(field)
 let ac,master,muted=false,lastStep,travel=0,alarm=0,profile=-1
 const key='teseo.audio.1'
 try{
  const saved=JSON.parse(localStorage.getItem(key))
  if(saved){muted=!!saved.muted;levels.forEach((v,i)=>{if(Number.isFinite(saved.levels[i]))levels[i]=T.MathUtils.clamp(saved.levels[i],0,1)})}
 }catch{}
 function sync(){
  if(master)master.gain.setTargetAtTime(muted?0:.65,ac.currentTime,.025)
  mute.textContent=muted?'Activar sonido':'Silenciar'
  controls.forEach((el,i)=>{
   el.value=levels[i]
   if(flows[i])flows[i].gain.setTargetAtTime(levels[i],ac.currentTime,.03)
  })
  try{localStorage.setItem(key,JSON.stringify({muted,levels}))}catch{}
 }
 const mute=document.createElement('button')
 field.append(mute)
 mute.onclick=()=>{start();muted=!muted;sync()}
 names.forEach((name,i)=>{
  const l=document.createElement('label'),b=document.createElement('input')
  b.type='range';b.min=0;b.max=1;b.step=.05
  b.oninput=()=>{levels[i]=Number(b.value);sync()}
  controls.push(b);l.append(name,b);field.append(document.createElement('br'),l)
 })
 const pos=(n,p)=>{n.positionX.value=p[0];n.positionY.value=p[1];n.positionZ.value=p[2]}
 function source(i,p){
  const node=ac.createPanner()
  node.panningModel='equalpower';node.refDistance=1.1;node.rolloffFactor=1.45
  pos(node,p);node.connect(flows[i]);return node
 }
 function tone(i,p,f,to,duration,volume=.11,type='sine'){
  if(!ac||muted||!levels[i]||ac.state!=='running')return
  const pan=source(i,p),o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime
  o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+duration)
  v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(volume,t+.009);v.gain.exponentialRampToValueAtTime(.0001,t+duration)
  o.connect(v);v.connect(pan);o.onended=()=>{pan.disconnect();o.disconnect();v.disconnect()}
  o.start();o.stop(t+duration+.01)
 }
 function start(){
  if(ac){if(ac.state==='suspended')ac.resume().catch(()=>{});return}
  const C=window.AudioContext||window.webkitAudioContext
  if(!C)return
  ac=new C();master=ac.createGain();master.connect(ac.destination)
  for(const name of names){const b=ac.createGain();b.connect(master);flows.push(b)}
  sync()
  const noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate)
  const data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  for(const [x,y,z,hz,gain] of [[32,1,6,46,.42],[32,1,1,92,.21],[24,2,4,58,.21],[3,2.4,.4,125,.065],[9,2.4,3.6,0,.24],[13,5.2,3.6,0,.24],[2,2.3,5,0,.29],[19,5,2,0,.24],[25,2,.6,87,.09],[22,1,4,113,.12]]){
   const v=ac.createGain();v.gain.value=gain;v.connect(source(0,[x,y,z]))
   if(hz){const o=ac.createOscillator();o.frequency.value=hz;o.connect(v);o.start()}
   else{const n=ac.createBufferSource(),f=ac.createBiquadFilter();n.buffer=noise;n.loop=true;f.frequency.value=580;n.connect(f);f.connect(v);n.start()}
  }
 }
 for(const evt of ['pointerdown','keydown','touchend'])window.addEventListener(evt,start,{passive:true})
 document.addEventListener('visibilitychange',()=>{if(ac)(document.hidden?ac.suspend():ac.resume()).catch(()=>{})})
 const oldDoors=new Map()
 function update(time){
  if(!ac)return
  const p=head(),dir=cam.getWorldDirection(new T.Vector3()),l=ac.listener
  if(l.positionX){
   pos(l,p.toArray());l.forwardX.value=dir.x;l.forwardY.value=dir.y;l.forwardZ.value=dir.z
  }
  const delta=lastStep?Math.hypot(p.x-lastStep.x,p.z-lastStep.z):0
  lastStep=p
  if(delta<.55)travel+=delta
  else travel=0
  if(travel>.67){travel=0;tone(2,[p.x,deck+.1,p.z],148,42,.14,.24,'triangle')}
  if(ruta.boarding.perfil==='ep7')return
  for(const d of doorObjs){
   if(!d.contextual&&oldDoors.has(d)&&d.open!==oldDoors.get(d))tone(1,[d.x,FL[d.lvl]+1,d.z],210,d.open?480:92,.38)
   oldDoors.set(d,d.open)
  }
  if(profile!==habitat.profile){profile=habitat.profile;alarm=0}
  if(profile>=2&&time>alarm){
   const f=profile===2?620:430
   tone(5,[p.x,deck+2.4,p.z],f,f*1.35,.55,.12)
   alarm=time+(profile===2?3600:2200)
  }
 }
 window.addEventListener('senda:evento',({detail:d})=>{
  if(!d)return
  if(d.tipo==='habitante'){
   if(d.accion==='paso')tone(3,d.posicion,270,87,.09,.19,'triangle')
   else tone(3,d.posicion,570,d.accion==='saludo'?1120:780,.26,.14)
  }
  if(d.accion==='puerta')tone(1,[6,1,3.65],310,d.estado.modo==='abierta'?620:155,.26)
  if(d.accion==='depositar'&&d.posicion)tone(1,d.posicion,810,620,.1)
  if(d.accion==='utilizar')tone(1,[3.1,.95,3.8],820,1120,.13)
  if(d.accion==='consulta')tone(1,[5.68,1,2.77],820,1120,.13)
  if(d.tipo==='megafonia')tone(4,d.posicion||head().toArray(),460,680,.48,.12)
 })
 const test=document.createElement('button')
 test.textContent='Probar aviso'
 test.onclick=()=>{start();window.dispatchEvent(new CustomEvent('senda:evento',{detail:{tipo:'megafonia'}}))}
 field.append(test)
 sync()
 return {tone,update,start,sim(name){
  const hz=name==='laser'?840:name==='boom'?85:170
  tone(1,head().toArray(),hz,48,name==='boom'?.45:.14,.12,'triangle')
 },update,start,viaje(activo){if(master)master.gain.setTargetAtTime(activo||muted?0:.65,ac.currentTime,.08)},get ctx(){return ac},get levels(){return levels},get muted(){return muted},
 rows:()=>[[mute.textContent,()=>mute.click()],...names.map((n,i)=>[n+' · '+Math.round(levels[i]*100)+'%',()=>{levels[i]=levels[i]>=1?0:Math.min(1,levels[i]+.2);sync()}]),['Probar aviso',()=>test.click()],['Volver',()=>{audioMenu=false}]]}
}
