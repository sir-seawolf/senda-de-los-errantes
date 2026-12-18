// Embarque por estación. La sesión y el renderizador pertenecen al recorrido.
function transporte({acceso,crear,alSalir}){
 let perfil='exploracion',vehiculo,prev=0,guard=false
 let station,saved,pending,loading=false
 async function train(){
  if(loading||!['estacionado','pilotaje'].includes(perfil)||vehiculo.destino.guiding||vehiculo.destino.landed)return
  loading=true
  try{
   if(await vehiculo.train()){
    perfil='pilotaje';audioA5.viaje(false);paint()
   }
  }catch(e){console.warn(e);paint();tools.prepend('Encuentro no disponible · reintentar ')}
  finally{loading=false}
 }
 function resume(){
  vehiculo.endRound();vehiculo.keys.clear();audioA5.viaje(true);paint()
 }
 // Precarga en tres etapas, una por fotograma durante el descenso guiado:
 // construir, compilar y calentar (subir texturas con un render diminuto).
 let etapa=0,calor=null
 function precargar(){
  const stats=vehiculo.destino.stats,t=performance.now()
  // Anticipar la luz del rig para compilar exactamente el perfil del paseo.
  const conLuz=fn=>{const preview=fill.clone();pending.world.add(preview);try{fn()}finally{pending.world.remove(preview)}}
  if(!pending){pending=estacionEP(vehiculo,boardAgain);etapa=1;stats.estacionMs=+(performance.now()-t).toFixed(1);return false}
  if(etapa===1){conLuz(()=>r.compile(pending.world,cam));etapa=2;stats.compilarMs=+(performance.now()-t).toFixed(1);return false}
  if(etapa===2){
   if(!r.xr.isPresenting){
    calor??=new T.WebGLRenderTarget(8,8)
    const previo=r.getRenderTarget()
    conLuz(()=>{r.setRenderTarget(calor);r.render(pending.world,cam)})
    r.setRenderTarget(previo)
   }
   etapa=3;stats.calentarMs=+(performance.now()-t).toFixed(1)
  }
  return true
 }
 function preload(){
  while(!precargar());
  return pending
 }
 function restore(){
  pending?.dispose();pending=null;etapa=0
  if(!station)return
  entrada.display(false);setMenu(false);start=null;keys.clear()
  for(const node of [rig,wrist,entrada.brace])if(node)scene.add(node)
  rig.position.copy(saved.p);rig.quaternion.copy(saved.q)
  cam.quaternion.copy(saved.c);cam.position.copy(saved.eye);rig.updateMatrixWorld(true)
  for(const el of saved.disabled)el.disabled=false
  $('a3bar').style.visibility='hidden'
  station.dispose();station=null;audioA5.viaje(true)
 }
 function boardAgain(){
  if(vehiculo.destino.walk(false)){restore();perfil='atracado';paint()}
 }
 function disembark(){
  const t0=performance.now()
  try{station=preload();pending=null;etapa=0}catch(e){pending?.dispose();pending=null;console.warn(e);$('navEP').textContent='Error en el muelle · reintentar o salir';return}
  saved={p:rig.position.clone(),q:rig.quaternion.clone(),c:cam.quaternion.clone(),eye:cam.position.clone(),disabled:[]}
  for(const el of $('xrbar').querySelectorAll('button,select')){
   if(!el.disabled&&!el.closest('fieldset')&&!['comfort','height','stats','options','mapa'].includes(el.id)){saved.disabled.push(el);el.disabled=true}
  }
  vehiculo.destino.walk(true)
  perfil='ep7';keys.clear();start=null
  for(const node of [rig,wrist,entrada.brace])if(node)station.world.add(node)
  rig.position.y-=deck;rig.rotation.set(0,Math.PI,0)
  if(!session)cam.rotation.set(-.08,0,0,'YXZ')
  rig.updateMatrixWorld(true);move(47.1,6);rig.updateMatrixWorld(true)
  $('a3bar').style.visibility='';audioA5.viaje(false);paint()
  vehiculo.destino.stats.desembarcoMs=+(performance.now()-t0).toFixed(1)
 }
 // Viaje guardado: atracado en EP-7 o a pie en la estación. Fin SIM o bajar lo borran.
 const CLAVE='teseo.viaje.1'
 let reanudando=false
 function guardar(){
  if(reanudando)return
  try{
   if(perfil==='ep7'&&station){const p=head();localStorage.setItem(CLAVE,JSON.stringify({v:1,perfil,lugar:station.place(),pos:[+p.x.toFixed(2),+p.z.toFixed(2),+rig.rotation.y.toFixed(3)]}))}
   else if(perfil==='atracado')localStorage.setItem(CLAVE,JSON.stringify({v:1,perfil}))
   else localStorage.removeItem(CLAVE)
  }catch{}
 }
 function reanudar(){
  let v=null
  try{v=JSON.parse(localStorage.getItem(CLAVE))}catch{}
  if(!['atracado','ep7'].includes(v?.perfil)||!enter())return false
  reanudando=true
  try{
   vehiculo.launch();perfil='pilotaje'
   if(!vehiculo.destino.aterrizar()){reanudando=false;park();return false}
   perfil='atracado';paint()
   if(v.perfil==='ep7'){
    disembark()
    if(station&&Array.isArray(v.pos)&&v.pos[1]>23)station.prepare()
    if(station&&Array.isArray(v.pos)&&station.valid(v.pos[0],v.pos[1])){
     move(v.pos[0],v.pos[1]);rig.rotation.y=v.pos[2];rig.updateMatrixWorld(true)
    }
   }
  }finally{reanudando=false}
  guardar()
  return true
 }
 function rows(){
  return [['EP-7 · '+station.place(),()=>{}],['Mapa',()=>mapOpen=true],[station.notice()||station.context()[0],launch],
   ['Giro · '+comfort.selectedOptions[0].text,()=>cycle(comfort)],['Audio',()=>audioMenu=true],
   ['Métricas',()=>$('stats').click()],['Fin simulación',park],['Cerrar',()=>setMenu(false)],['Salir de VR',()=>session?.end()]]
 }
 const tools=document.createElement('div')
 tools.id='cabinaB'
 tools.style.cssText='position:fixed;bottom:12px;left:4%;z-index:100010;color:#ffe4ae;background:#102535ed;padding:9px;font:14px system-ui;max-width:90vw'
 document.body.append(tools)
 tools.hidden=true
 function park(){
  if(!['pilotaje','ep7','atracado'].includes(perfil))return
  restore();vehiculo.park();audioA5.viaje(true)
  perfil='estacionado';paint()
 }
 function leave(force=false){
  if(perfil==='exploracion'||(!force&&perfil!=='estacionado'))return false
  restore();vehiculo.park();vehiculo.keys.clear();perfil='exploracion';tools.hidden=true;guardar()
  $('a3bar').style.visibility='';keys.clear();alSalir()
  return true
 }
 function launch(){
  const d=vehiculo.destino
  if(vehiculo.round){vehiculo.round.fire();return}
  if(perfil==='pilotaje'){if(!loading)d.assist();return}
  if(perfil==='atracado')return disembark()
  if(station)return station.context()[1]()
  if(perfil!=='estacionado')return
  vehiculo.launch();perfil='pilotaje';paint()
 }
 function paint(){
  guardar()
  const parked=perfil==='estacionado'
  tools.replaceChildren(parked?'SIMULADOR · Estacionado · gatillo derecho / izquierdo · ':'SIM · WASD · Q/E giro · R/F altura · Espacio freno · ')
  function add(text,fn){
   const b=document.createElement('button');b.textContent=text
   b.style.cssText='padding:10px;background:#193b46;color:#a6eee4;border:1px solid #649495;touch-action:none'
   tools.append(b);b.onclick=fn;return b
  }
  tools.style.left=station?'max(122px,12%)':'4%'
  if(station){
   tools.replaceChildren();add('Acción',launch).id='epAction'
   add('Mapa',()=>{entrada.display(true);$('mapa').click()});add('Fin SIM',park);return
  }
  if(!parked){
   tools.replaceChildren()
   const info=document.createElement('span');info.id='navEP';tools.append(info)
   if(perfil==='atracado')add('Desembarcar · Intro',launch)
   else if(perfil==='ep7')add('Embarcar · Intro',launch)
   else if(vehiculo.round){
    add('Acción · Intro',launch);add('Volver a vuelo',resume)
   }
   else{add('Entrenar',train);add('Asistencia · Intro',launch);add('Aterrizar · L',()=>vehiculo.destino.assist(true))}
  }
  if(parked){
   add('Entrenar · T',train);add('Iniciar · Intro',launch);add('Bajar · Esc',()=>leave())
  }else{
   if(perfil!=='atracado')for(const [text,code] of [['←','KeyA'],['↑','KeyW'],['↓','KeyS'],['→','KeyD'],['↶','KeyQ'],['↷','KeyE'],['+','KeyR'],['−','KeyF'],['Freno','Space']]){
    const b=add(text,null)
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);vehiculo.keys.add(code)}
    b.onlostpointercapture=()=>vehiculo.keys.delete(code)
   }
   add('Fin simulación · Esc',park)
  }
 }
 function enter(){
  if(perfil!=='exploracion'||!acceso()||comedorA1?.active)return false
  try{vehiculo??=crear();vehiculo.park()}catch(e){console.error(e);return false}
  keys.clear();entrada.display(false);setMenu(false)
  old=Array.from(navigator.getGamepads?.()||[]).find(g=>g?.mapping==='standard')?.buttons.map(b=>b.pressed)||[]
  perfil='estacionado';guard=true
  $('a3bar').style.visibility='hidden';tools.hidden=false
  paint();return true
 }
 function keyboard(e){
  if(perfil==='exploracion')return
  if(station){
   if(e.code==='KeyR'){e.stopImmediatePropagation();return}
   if(!['Enter','Escape'].includes(e.code)||e.target.closest?.('#xrbar'))return
  }
  if(station&&e.code==='Escape'&&!$('xrbar').hidden)return
  e.stopImmediatePropagation()
  if(e.type==='keyup')vehiculo.keys.delete(e.code)
  else if(!e.repeat){
   if(e.code==='KeyT')vehiculo.round?resume():train()
   else if(e.code==='Escape'&&vehiculo.round)resume()
   else if(e.code==='Escape')perfil==='estacionado'?leave():park()
   else if(e.code==='Enter')launch()
   else if(e.code==='Home'&&perfil==='pilotaje'&&!vehiculo.destino.guiding)vehiculo.home()
   else if(e.code==='KeyL'&&!vehiculo.round&&!loading&&perfil==='pilotaje')vehiculo.destino.assist(true)
   else if(perfil==='pilotaje'||perfil==='ep7')vehiculo.keys.add(e.code)
  }
 }
 for(const evt of ['keydown','keyup'])window.addEventListener(evt,keyboard,true)
 window.addEventListener('blur',()=>vehiculo?.keys.clear())
 r.xr.addEventListener('sessionend',()=>leave(true))
 for(const c of controllers.map((_,i)=>r.xr.getController(i))){
  c.addEventListener('selectstart',()=>{if(perfil!=='exploracion')guard=false})
  c.addEventListener('select',()=>{
   if(perfil==='exploracion'||guard)return
   if(station&&menuOpen){
    ray.ray.origin.setFromMatrixPosition(c.matrixWorld)
    ray.ray.direction.set(0,0,-1).transformDirection(c.matrixWorld)
    wristHit()?.();drawMenu();return
   }
   if(c.userData.side==='left'&&vehiculo.round){resume();return}
   if(c.userData.side==='left')perfil==='estacionado'?leave():park()
   else launch()
  })
 }
 let old=[],guardY=false,guardado=0
 function tick(t,frame){
  if(perfil==='exploracion'){prev=t;return false}
  const dt=Math.max(0,Math.min(.05,(t-prev)/1000));prev=t
  if(session&&!station){
   const pressed=Array.from(session.inputSources).some(s=>s.handedness==='left'&&s.gamepad?.buttons[5]?.pressed)
   if(pressed&&!guardY)vehiculo.round?resume():train()
   guardY=pressed
  }
  if(station){
   drive(t)
   if(!station)return true
   station.update(dt);audioA5.update(t)
   if(t-guardado>2000){guardado=t;guardar()}
   const btn=$('epAction'),msg=station.notice()||station.context()[0]
   if(btn)btn.hidden=msg.endsWith('Plano')
   if(btn&&btn.textContent!==msg)btn.textContent=msg
   r.render(station.world,cam);sample(t);return true
  }
  const pad=!session&&Array.from(navigator.getGamepads?.()||[]).find(g=>g?.mapping==='standard')
  if(pad){
   const b=pad.buttons.map(x=>x.pressed)
   if(b[3]&&!old[3])vehiculo.round?resume():train()
   else if(b[1]&&!old[1]&&vehiculo.round)resume()
   else if(b[1]&&!old[1])perfil==='estacionado'?leave():park()
   else if(b[0]&&!old[0])launch()
   old=b
  }
  if(perfil==='exploracion')return false
  vehiculo.render(t,frame,dt,perfil==='estacionado'||perfil==='atracado',session,pad)
  if(vehiculo.destino.guiding&&etapa<3&&vehiculo.ship.position.z< -100){
   try{precargar()}catch(e){pending?.dispose();pending=null;etapa=0;console.warn(e);park();return true}
  }
  if(perfil==='pilotaje'&&vehiculo.destino.landed){perfil='atracado';paint()}
  const info=tools.querySelector('#navEP')
  const text=vehiculo.round?.status()||vehiculo.destino.hint()
  if(info&&info.textContent!==text)info.textContent=text
  return true
 }
 return {train,resume,reanudar,rows,get station(){return station},enter,leave,launch,park,tick,get perfil(){return perfil},get vehiculo(){return vehiculo}}
}

function rutaHangar(){
 const near=()=>deck===0&&Math.hypot(head().x-22.1,head().z-3.1)<2.05&&head().z<3.31
 const boarding=transporte({acceso:near,crear:crearSimulador,alSalir(){
  safe.copy(head());anchor=true;calibrate=true;start=null;audioA5.viaje(false)
 }})
 const markers=[]
 function mark(x,y,z,text,w,action){
  const c=document.createElement('canvas');c.width=768;c.height=128
  const g=c.getContext('2d')
  g.fillStyle='#0a2029';g.fillRect(0,0,768,128)
  g.fillStyle='#e7a54a';g.fillRect(0,0,12,128);g.fillRect(756,0,12,128)
  g.fillStyle='#b8f5ed';g.font='bold 54px monospace';g.textAlign='center';g.fillText(text,384,83,720)
  const o=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c)}))
  o.position.set(x,y,z);o.scale.set(w,w/6,1);scene.add(o);markers.push({o,action})
 }
 mark(22.1,1.58,3.22,'STEELFANG · SIM / SUBIR',1.85,()=>{if(boarding.enter())audioA5.viaje(true)})
 mark(17.65,2.24,3.65,'14   HANGAR   ›',1.08)
 mark(17.65,5.14,3.65,'PASARELA  ›  BAJAR',1.08)
 mark(5.8,2.29,3.65,'HANGAR   ›   14',1.05)
 let lastMap=0
 function update(t){
  const p=head()
  if(p.x>=20&&p.x<=26&&p.z>=.3&&p.z<=.9){
   const y=(26-p.x)*FL[1]/6
   rig.position.y+=y-deck;deck=y;rig.updateMatrixWorld(true)
  }else if(deck>0&&deck<FL[1]){
   const y=p.x>=26?0:FL[1]
   rig.position.y+=y-deck;deck=y;rig.updateMatrixWorld(true)
  }
  if(rooms[index][0]!=='cab'){
   const i=rooms.findIndex(a=>a[0]==='han'&&deck===0&&p.x>=18&&p.x<30||a[0]==='pasU'&&deck===FL[1]&&p.x>=18&&p.x<=20||a[4]!=null&&FL[a[3]]===deck&&p.x>=a[4]&&p.x<a[6]&&p.z>=a[5]&&p.z<a[7])
   if(i>=0&&i!==index)index=menu.selectedIndex=i
  }
  for(const {o} of markers)o.visible=Math.abs(o.position.y-p.y)<1.55&&o.position.distanceTo(p)<6
  if(mapOpen&&t-lastMap>250){drawMenu();lastMap=t}
 }
 function aim(){
  for(const {o,action} of markers)if(action&&o.visible&&near()&&ray.intersectObject(o).length)return action
 }
 return {boarding,near,update,aim}
}
