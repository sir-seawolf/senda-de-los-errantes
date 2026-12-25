// Definiciones independientes de las instancias de Three y del guardado.
const fichasA12={
 taza_teseo:{nombre:'Taza del Teseo',detalle:'Esmalte con el emblema de la nave.',contenidos:[
  {id:'recuerdo.cap07',tipo:'capítulo',titulo:'7 · Ruinas y sombras',url:'https://elpeciodeseawolf.blogspot.com/2025/10/ruinas-y-sombras.html',
   clase:'canonico',fuente:'Blog · cap. 7 «Ruinas y sombras»'}]},
 vaso:{nombre:'Vaso',detalle:'Vaso de la mesa del comedor.'},
 termo:{nombre:'Termo',detalle:'Tapón con cierre. Utilizar alterna entre abierto y cerrado.'},
 consola:{nombre:'Consola del comedor',detalle:'Cubierta inferior · paso del comedor al pasillo.',contenidos:[
  {id:'aventura.predator1',modalidad:'aventura',tipo:'aventura',titulo:'PREDATOR I',url:'p1.html?origen=teseo'},
  {id:'personajes.biblioteca',modalidad:'personajes',tipo:'personajes',titulo:'Mis personajes',url:'../juego_qs/index.html?pantalla=personajes'}]},
 'ep7.carga':{nombre:'Carga del almacén',detalle:'Repuestos, cajas del Vertedero y piezas para la Mecha.'}
}
// Sistema de recuerdos (docs/SISTEMA_RECUERDOS.md): antes de entrar se dice qué es.
// Misma salida y retorno para recuerdos y aventuras; cada modalidad conserva su estado.
// Navegación a otra página del sitio; sustituible en pruebas.
let salirA=url=>location.assign(new URL(url,location.href))
function claseRecuerdo(c){
 if(c.modalidad==='aventura')return 'Aventura experimental · sin efectos oficiales · su progreso se guarda en la propia aventura'
 if(c.modalidad==='personajes')return 'Biblioteca de personajes · crear ficha, aspecto y equipo · solo apariencia, las reglas no cambian'
 if(c.clase==='canonico'&&c.fuente)return 'Acontecimiento canónico · '+c.fuente
 if(c.clase==='alternativo')return 'Experiencia alternativa · tus decisiones no reescriben la historia'
 return 'Clasificación pendiente'
}
const modosA2=['cerrada','abierta','bloqueada','averiada','acceso restringido']
function estadoInteractivo(id,defaults){
 const key='senda.contexto.1.'+id
 const data={...defaults}
 try{
  const saved=JSON.parse(localStorage.getItem(key))
  for(const k in defaults)if(typeof saved?.[k]===typeof defaults[k])data[k]=saved[k]
 }catch{}
 function emitir(accion){
  window.dispatchEvent(new CustomEvent('senda:evento',{detail:{tipo:'interaccion',id,accion,estado:{...data}}}))
 }
 return {data,emitir,cambiar(accion,patch){
  Object.assign(data,patch)
  try{localStorage.setItem(key,JSON.stringify(data))}catch{}
  emitir(accion)
 }}
}
function puertaInteractiva(id,ocupada){
 const s=estadoInteractivo(id,{modo:'cerrada'})
 if(!modosA2.includes(s.data.modo))s.data.modo='cerrada'
 return {get modo(){return s.data.modo},orden(modo,diagnostico=false){
  if(!modosA2.includes(modo))return 'Orden desconocida'
  if(!diagnostico&&(!modosA2.slice(0,2).includes(s.data.modo)||!modosA2.slice(0,2).includes(modo)))return 'Paso denegado · '+s.data.modo
  if(modo!=='abierta'&&ocupada())return 'Umbral ocupado'
  s.cambiar('puerta',{modo})
  return 'Puerta · '+modo
 }}
}
function conectarContexto(api,door,consoleModel){
 const panel=document.createElement('section')
 panel.style.cssText='padding:6px;border-top:1px solid #599;line-height:1.5'
 document.querySelector('#xrbar').prepend(panel)
 const term=estadoInteractivo('comedor.termo',{abierto:false})
 const port=puertaInteractiva('comedor.paso',()=>cerca(.53,.82))
 let focus=null,info='',last=0,progress=0,requested=0,pendiente=null
 function cerca(dx=1.95,dz=1.8){
  const p=head()
  return deck===0&&Math.abs(p.x-door.x)<dx&&Math.abs(p.z-door.z)<dz
 }
 function orden(m,prueba=false){
  info=port.orden(m,prueba)
  render()
 }
 function mostrar(id){
  focus=id;info='';render()
  if(!session)entrada.display(true)
  if(session){contextoXR=true;setMenu(true)}
 }
 function cerrar(){focus=null;info='';pendiente=null;contextoXR=false;render();if(menuOpen)setMenu(false)}
 function choices(){
  if(!focus)return []
  const f=fichasA12[focus]
  const say=text=>{info=text;render()}
  const list=[['Examinar',()=>say(f.detalle)]]
  if(focus==='consola'){
   list.push(['Activar · '+(port.modo==='abierta'?'cerrar':'abrir'),()=>orden(port.modo==='abierta'?'cerrada':'abierta')],
    ['Información',()=>say('Cubierta inferior · comedor ↔ pasillo')],
    ['Simular bloqueo',()=>orden('bloqueada',true)],['Simular avería',()=>orden('averiada',true)],
    ['Simular restricción',()=>orden('acceso restringido',true)],['Restablecer',()=>orden('cerrada',true)])
  }else{
   list.push(['Información',()=>say(f.nombre+' · '+(api.active?'en mano':'depositado'))])
   if(focus==='termo')list.push(['Utilizar · '+(term.data.abierto?'cerrar':'abrir'),()=>{
    term.cambiar('utilizar',{abierto:!term.data.abierto});say(term.data.abierto?'Termo abierto':'Termo cerrado')
   }])
   if(!session)list.push([api.active?'Depositar':'Agarrar',()=>{api.toggle(focus);render()}])
  }
  if(pendiente)return [['Entrar · '+pendiente.titulo,()=>entrar(pendiente)],['Cancelar',()=>{pendiente=null;say('')}],['Cerrar panel',cerrar]]
  for(const c of f.contenidos||[])list.push([c.tipo+' '+c.titulo,()=>{pendiente=c;say(claseRecuerdo(c))}])
  return [...list,['Cerrar panel',cerrar]]
 }
 // Entrar en un recuerdo: guardar el punto de retorno y abrir el destino.
 function entrar(c){
  pendiente=null
  const say=text=>{info=text;render()}
  const modalidad=c.modalidad||'recuerdo',aventura=modalidad==='aventura',enSitio=aventura||modalidad==='personajes'
  const evento=accion=>window.dispatchEvent(new CustomEvent('senda:evento',{detail:{tipo:modalidad,id:c.id,accion,clase:aventura?'experimental':c.clase||'pendiente',objeto:focus}}))
  // Recuerdos: web https en otra pestaña. Aventuras: página del propio sitio, misma pestaña.
  const web=c.url&&(enSitio||new URL(c.url,location.href).protocol==='https:')
  if(!web&&!c.texto){evento('ausente');say('Destino no disponible · '+c.titulo);return}
  if(web&&session){say(aventura?'Sal de VR para empezar la aventura':enSitio?'Sal de VR para abrir tus personajes':'Sal de VR para leer en el navegador');return}
  const p=head()
  try{localStorage.setItem('teseo.retorno.1',JSON.stringify({v:1,modalidad,origen:'nave',objeto:focus,[modalidad]:c.id,zona:rooms[index][0],pos:[+p.x.toFixed(2),+p.z.toFixed(2)],rot:+rig.rotation.y.toFixed(3)}))}catch{}
  evento('entrar')
  if(enSitio)salirA(c.url)
  else if(web)window.open(c.url,'_blank','noopener,noreferrer')
  else say(c.texto)
 }
 function title(){return focus==='consola'?'Puerta · '+port.modo:fichasA12[focus]?.nombre||''}
 function render(){
  panel.replaceChildren()
  if(!focus){panel.hidden=true;return}
  panel.hidden=false
  const heading=document.createElement('div')
  heading.textContent=title()+' · '+info
  panel.append(heading)
  for(const [text,fn] of choices()){
   const b=document.createElement('button');b.textContent=text;b.onclick=fn;panel.append(b)
  }
  if(contextoXR)drawMenu()
 }
 function wristRows(){return [[info||title(),()=>{}],...choices()]}
 function target(){
  if(cerca()&&ray.intersectObjects([door.leaf.parent,consoleModel].filter(Boolean),true).length)return ()=>mostrar('consola')
  if(session){
   const item=api.pick(ray)
   if(item)return ()=>mostrar(item.id)
  }
 }
 function update(time){
  if(port.modo!=='abierta'&&cerca(.43,.75)&&progress>.85)orden('abierta',true)
  const dt=Math.max(0,Math.min(.1,(time-last)/1000));last=time
  let opening=port.modo==='abierta'
  if(opening&&!habitat.prepared){
   habitat.prepare()
   requested ||= time
   if(time-requested<4500)opening=false
   else if(!door.userDataFallback){
    door.userDataFallback=true
    info='Paso disponible con equipamiento básico';render()
   }
  }else requested=0
  progress=T.MathUtils.clamp(progress+(opening?1:-1)*dt*1.6,0,1)
  door.leaf.position.x=progress*1.08
  door.leaf.visible=progress<1
  door.open=Number(progress>.96)
  if(focus==='consola'&&!cerca()||focus&&focus!=='consola'&&!api.reachable(focus))cerrar()
  button.hidden=!cerca()
 }
 const button=document.createElement('button')
 button.textContent='Consola · paso';button.onclick=()=>mostrar('consola')
 document.querySelector('#xrbar').append(button)
 const shortcut=document.createElement('button')
 shortcut.textContent='Ir a consola'
 shortcut.onclick=()=>{
  if(session)return
  visit(rooms.findIndex(a=>a[0]==='com'));rig.rotation.set(0,0,0);move(4.85,3.65)
  rig.updateMatrixWorld(true);cam.lookAt(6,1,3.15);mostrar('consola')
 }
 button.after(shortcut)
 // Volver de un recuerdo al mismo lugar, con la ficha del objeto delante.
 if(new URLSearchParams(location.search).get('zona')==='retorno'&&!session){
  try{
   const v=JSON.parse(localStorage.getItem('teseo.retorno.1'))
   const i=rooms.findIndex(a=>a[0]===v?.zona)
   if(i>=0){visit(i);move(v.pos[0],v.pos[1]);rig.rotation.set(0,v.rot,0);rig.updateMatrixWorld(true);if(fichasA12[v.objeto])mostrar(v.objeto)}
  }catch{}
 }
 if(new URLSearchParams(location.search).get('zona')==='comedor'&&!session){
  visit(rooms.findIndex(a=>a[0]==='com'));rig.rotation.set(0,0,0);move(5.04,5.97)
  rig.updateMatrixWorld(true);cam.lookAt(2.4,1,2.55)
 }
 api.onSelect=i=>{if(i&&!session)mostrar(i.id);else if(focus)cerrar()}
 api.refresh=render
 door.contextual=true
 render();update(performance.now())
 return {target,update,wristRows,mostrar,port,door,orden,api,fichas:fichasA12,foco:()=>focus,salir(f){salirA=f}}
}
