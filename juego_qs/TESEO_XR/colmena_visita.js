// Vista de la colmena en la visita del Teseo. La lógica vive en colmena.mjs
// (empaquetada por piloto.py como ColmenaA4) y avanza aunque el PD no se vea:
// esta capa solo copia posiciones y traduce eventos a los sistemas de la nave.
// Hestia no habla ni tiene cuerpo: se manifiesta en el panel, la luz y la puerta.
function colmenaVisita({datos,eye,habitat=null}){
 const CLAVE='teseo.colmena.1'
 let mundo={}
 try{mundo=JSON.parse(localStorage.getItem(CLAVE)||'{}')}catch(e){mundo={}}
 const vistas=[]
 const emitir=ev=>{
  const a=ev.tipo==='habitante'||ev.tipo==='colmena'?colmena.estado.agentes[ev.id]:null
  const detail={...ev,...(a?{posicion:[a.x,0,a.z]}:{})}
  vistas.forEach(v=>v(ev))
  window.dispatchEvent(new CustomEvent('senda:evento',{detail}))
 }
 const colmena=ColmenaA4.crearColmena(datos,mundo,emitir)

 // Panel de distribución: un piloto y una luz corta. Ámbar intermitente = avería.
 const sistema=datos.sistemas.panel_pasillo,pp=sistema.panel
 const piloto=new T.Mesh(new T.BoxGeometry(.08,.05,.02),new T.MeshStandardMaterial({color:0x222222,emissive:0x0a1a12,emissiveIntensity:1}))
 // Caja del panel (provisional hasta la revisión visual): el piloto va en su frente.
 const caja=new T.Mesh(new T.BoxGeometry(.34,.46,.06),new T.MeshStandardMaterial({color:0x3a4048,metalness:.6,roughness:.5}))
 caja.position.set(pp.x,pp.y-.12,pp.z+.03);caja.name='panel_pasillo'
 piloto.scale.set(1.6,1.6,1)
 piloto.position.set(pp.x,pp.y,pp.z+.07);piloto.name='panel_pasillo_piloto'
 scene.add(caja)
 const luz=new T.PointLight(0xffa040,0,1.6,2);luz.position.set(pp.x,pp.y,pp.z+.15)
 scene.add(piloto,luz)
 // Anclar el panel a la pared real: rayo desde el punto de trabajo hacia donde mira el PD.
 let anclado=!T.Raycaster,intentos=0
 function anclar(){
  const n=datos.grafo.nodos[sistema.nodo],m=n.mira
  const origen=new T.Vector3(n.x,pp.y,n.z),dir=new T.Vector3(m.x-n.x,0,m.z-n.z).normalize()
  const propios=new Set([caja,piloto])
  const mallas=[];scene.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh&&o.visible&&!propios.has(o))mallas.push(o)})
  const hit=new T.Raycaster(origen,dir,0,1.5).intersectObjects(mallas,false)[0]
  if(!hit)return ++intentos>120
  const p=hit.point.clone().addScaledVector(dir,-.03)
  caja.position.set(p.x,pp.y-.12,p.z);piloto.position.copy(p).addScaledVector(dir,-.04)
  caja.rotation.y=piloto.rotation.y=Math.atan2(dir.x,dir.z)
  luz.position.copy(p).addScaledVector(dir,-.15)
  return true
 }
 let pulso=0
 vistas.push(ev=>{if(ev.tipo==='sistema'&&ev.accion==='resuelto')pulso=1.6})
 function pintarPanel(t){
  const e=colmena.estado.sistemas.panel_pasillo.estado,m=piloto.material
  if(e!=='ok'){
   const on=Math.floor(t*2.2)%2===0
   m.emissive.setHex(on?0xff8a1c:0x2a1200);luz.color.setHex(0xffa040);luz.intensity=on?.55:0
  }else{
   m.emissive.setHex(0x0a1a12)
   luz.color.setHex(0x7fd8ff);luz.intensity=pulso>0?Math.sin(pulso/1.6*Math.PI)*.7:0
  }
 }

 // Puerta de la bahía de droides: Hestia la abre justo a tiempo y la cierra tras el PD.
 const puertas={}
 for(const [id,p] of Object.entries(datos.puertas)){
  const d=doorObjs.find(d=>d.lvl===p.lvl&&Math.abs(d.x-p.x)<.1&&Math.abs(d.z-p.z)<.1)
  if(d)puertas[id]={d,abierta:false,valor:0}
 }
 vistas.push(ev=>{if(ev.tipo==='puerta'&&puertas[ev.id])puertas[ev.id].abierta=ev.accion==='abrir'})
 // Tras el bucle de puertas de la nave, en cada render: no depende de su orden.
 const previo=scene.onBeforeRender
 scene.onBeforeRender=function(...args){
  previo?.apply(this,args)
  for(const p of Object.values(puertas)){
   if(!p.abierta&&p.valor<=0)continue
   p.d.open=p.valor
   p.d.leaf.position.x=p.valor*1.02;p.d.leaf.visible=p.valor<.97
  }
 }

 // Cuerpo del PD: modelo provisional pd_pequeno.glb con sus clips.
 const cuerpos={}
 for(const def of datos.agentes){
  new T.GLTFLoader().loadAsync(def.modelo).then(({scene:s,animations})=>{
   const mix=new T.AnimationMixer(s),acciones=new Map(animations.map(c=>[c.name,mix.clipAction(c)]))
   s.traverse(o=>{if(o.isMesh)o.castShadow=true})
   scene.add(s);cuerpos[def.id]={s,mix,acciones,actual:null}
  }).catch(e=>console.warn('colmena: sin modelo',def.id,e))
 }
 const clip={reposo:'idle',yendo:'walk',volviendo:'walk',trabajando:'Fixing_Kneeling'}
 function pintarAgente(id,a,dt){
  const c=cuerpos[id];if(!c)return
  const parado=a.camino.length&&c.s.position.distanceTo(new T.Vector3(a.x,0,a.z))<1e-4
  const nombre=parado?'idle':clip[a.estado]||'idle'
  const accion=c.acciones.get(nombre)||c.acciones.get('idle')
  if(accion&&c.actual!==accion){c.actual?.fadeOut(.2);accion.reset().fadeIn(.2).play();c.actual=accion}
  const hacia=a.camino.length?datos.grafo.nodos[a.camino[0]]:a.estado==='trabajando'?datos.grafo.nodos[a.nodo].mira:null
  if(hacia){
   const giro=Math.atan2(hacia.x-a.x,hacia.z-a.z)-c.s.rotation.y
   c.s.rotation.y+=T.MathUtils.clamp(Math.atan2(Math.sin(giro),Math.cos(giro)),-dt*4,dt*4)
  }
  c.s.position.set(a.x,0,a.z)
  c.mix.update(dt)
 }

 // Luis: recuerda al visitante, reconoce la avería y toma la iniciativa de consultarla.
 // Reutiliza su rutina del comedor (habitantes.js) y sus ojos (material «ojos»).
 const luis=datos.habitantes?.luis?ColmenaA4.crearLuis(mundo,datos.habitantes.luis,colmena):null
 let ojos=null,base=null,brillo=0,pendiente=false,aviso=null
 function mirar(color,segundos=Infinity){
  if(!ojos?.length){
   ojos=[];habitat?.robot?.traverse(o=>{if(o.isMesh&&o.material?.name==='ojos'&&!ojos.includes(o.material))ojos.push(o.material)})
   base??=ojos[0]?.emissive.getHex()
  }
  if(color===null){brillo=0;ojos.forEach(m=>m.emissive.setHex(base));return}
  ojos.forEach(m=>m.emissive.setHex(color));brillo=segundos
 }
 if(luis){
  vistas.push(ev=>{
   if(ev.tipo!=='sistema'||ev.accion!=='averia')return
   aviso=luis.aviso(ev.id)
  })
  addEventListener('senda:evento',e=>{
   const d=e.detail;if(d.tipo!=='habitante'||d.id!=='luis')return
   if(d.accion==='saludo'){const r=luis.saludo();if(!pendiente)mirar(r.ojos,r.segundos)}
   if(d.accion==='consulta'){
    const r=luis.consulta()
    pendiente=!!r.ojos;aviso=null
    r.ojos?mirar(r.ojos):mirar(null)
    if(r.vistos.length)window.dispatchEvent(new CustomEvent('senda:evento',{detail:{tipo:'conocimiento',id:'luis',accion:'consulta',vistos:r.vistos}}))
   }
  })
 }
 // El jugador en el paso detiene al PD, que espera sin cambiar de tarea.
 const bloqueado=(x,z)=>{const p=eye();return Math.abs(p.y-1.6)<2.6&&Math.hypot(p.x-x,p.z-z)<.45}
 let antes=performance.now(),guardado=0
 function update(){
  const ahora=performance.now(),dt=Math.min(.1,(ahora-antes)/1000);antes=ahora
  colmena.tick(dt,{bloqueado})
  if(!anclado)anclado=anclar()
  pulso=Math.max(0,pulso-dt)
  // Luis cargado tarde: si hay avería que no conoce, el encargo espera a su rutina.
  // El encargo espera a que el comedor haya cargado a Luis.
  if(aviso&&habitat?.routine?.encargo(aviso.ir)){pendiente=true;mirar(aviso.ojos);aviso=null}
  if(brillo>0&&brillo!==Infinity&&(brillo-=dt)<=0)mirar(null)
  const ojo=eye()
  for(const p of Object.values(puertas)){
   const cerca=Math.hypot(ojo.x-p.d.x,ojo.z-p.d.z)<1.7
   p.valor+=((p.abierta||(cerca&&p.valor>0)?1:0)-p.valor)*Math.min(1,dt*4)
   if(p.valor<.01&&!p.abierta&&p.valor>0){p.valor=0;p.d.open=0;p.d.leaf.position.x=0;p.d.leaf.visible=true}
  }
  pintarPanel(ahora/1000)
  for(const [id,a] of Object.entries(colmena.estado.agentes))pintarAgente(id,a,dt)
  if((guardado+=dt)>5){guardado=0;try{localStorage.setItem(CLAVE,JSON.stringify(mundo))}catch(e){}}
 }
 return {update,colmena,mundo,
  luis,get ojos(){return ojos},get aviso(){return aviso},
  sabe:(npc,id)=>ColmenaA4.sabe(mundo,npc,id),recuerda:(npc,id)=>ColmenaA4.recuerda(mundo,npc,id),
  get cuerpos(){return cuerpos},get piloto(){return piloto},get puertas(){return puertas}}
}
