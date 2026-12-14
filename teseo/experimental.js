// Definiciones independientes de las instancias de Three y del guardado.
const fichasA12={
 taza_teseo:{nombre:'Taza del Teseo',detalle:'Esmalte con el emblema de la nave.',contenidos:[
  {tipo:'capítulo',titulo:'7 · Ruinas y sombras',url:'https://elpeciodeseawolf.blogspot.com/2025/10/ruinas-y-sombras.html'}]},
 vaso:{nombre:'Vaso',detalle:'Vaso de la mesa del comedor.'},
 termo:{nombre:'Termo',detalle:'Tapón con cierre. Utilizar alterna entre abierto y cerrado.'},
 consola:{nombre:'Consola del comedor',detalle:'Cubierta inferior · paso del comedor al pasillo.'}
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
 let focus=null,info='',audio,last=0,progress=port.modo==='abierta'?1:0
 function cerca(dx=1.95,dz=1.8){
  const p=head()
  return deck===0&&Math.abs(p.x-door.x)<dx&&Math.abs(p.z-door.z)<dz
 }
 function sonido(){
  try{
   audio??=new AudioContext()
   audio.resume().catch(()=>{})
   const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime
   osc.frequency.setValueAtTime(310,t);osc.frequency.exponentialRampToValueAtTime(port.modo==='abierta'?620:155,t+.22)
   gain.gain.setValueAtTime(.035,t);gain.gain.exponentialRampToValueAtTime(.0001,t+.25)
   osc.connect(gain).connect(audio.destination);osc.start();osc.stop(t+.26)
  }catch{}
 }
 function orden(m,prueba=false){
  const prev=port.modo
  info=port.orden(m,prueba)
  if(prev!==port.modo)sonido()
  render()
 }
 function mostrar(id){
  focus=id;info='';render()
  if(session){contextoXR=true;setMenu(true)}
 }
 function cerrar(){focus=null;info='';contextoXR=false;render();if(menuOpen)setMenu(false)}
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
   for(const c of f.contenidos||[])list.push([c.tipo+' '+c.titulo,()=>{
    if(c.url&&new URL(c.url,location.href).protocol==='https:'){
     if(session){say('Sal de VR para leer en el navegador');return}
     window.open(c.url,'_blank','noopener,noreferrer')
    }else say(c.texto||c.titulo)
   }])
  }
  return [...list,['Cerrar panel',cerrar]]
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
  progress=T.MathUtils.clamp(progress+(port.modo==='abierta'?1:-1)*dt*1.6,0,1)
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
 api.onSelect=i=>{if(i&&!session)mostrar(i.id);else if(focus)cerrar()}
 api.refresh=render
 door.contextual=true
 render();update(performance.now())
 return {target,update,wristRows,mostrar,port,door,orden,api}
}

// A1. Coordenadas en metros. Las instancias registradas conservan el pivote inferior.
function objetosA1(zone,bounds,surfaces){
 const items=[],fixed=[],hands=[leftHand,otherHand],canvas=r.domElement
 const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0))
 const [xmin,xmax,zmin,zmax,ceiling]=bounds
 const key='senda.a1.1.'+zone
 let active=null,owner=null,selected=null
 const label=document.createElement('output')
 const store=document.createElement('button')
 store.textContent='Guardar en su sitio'
 store.hidden=true
 document.querySelector(lab?'aside':'#xrbar').append(label,store)
 const ring=new T.Mesh(new T.RingGeometry(.08,.088,32),new T.MeshBasicMaterial({color:0x5effcd,side:T.DoubleSide}))
 scene.add(ring);ring.rotation.x=-Math.PI/2;ring.visible=false
 const inside=(p,d=0)=>Number.isFinite(p.x+p.y+p.z)&&p.x>=xmin+d&&p.x<=xmax-d&&p.z>=zmin+d&&p.z<=zmax-d&&p.y>=-.2&&p.y<=ceiling
 function support(p,d){
  let y=0
  for(const [a,b,c,e,h] of surfaces)
   if(p.x>a-d&&p.x<b+d&&p.z>c-d&&p.z<e+d)y=Math.max(y,h)
  return y
 }
 function persist(){
  try{localStorage.setItem(key,JSON.stringify(Object.fromEntries(items.map(i=>[i.id,i.object.position.toArray()]))))}
  catch{label.textContent='Sin guardado local'}
 }
 function place(i,p,drop){
  const {radius:d,height:h,object}=i
  if(!inside(p,d))return false
  const y=support(p,d)
  const base=drop?y:Math.min(ceiling-h,Math.max(y,p.y))
  for(const b of fixed)if(base<b.max.y&&base+h>b.min.y&&p.x>b.min.x-d&&p.x<b.max.x+d&&p.z>b.min.z-d&&p.z<b.max.z+d)return false
  for(const j of items)if(j!==i){
   const q=j.object.position
   if(Math.hypot(p.x-q.x,p.z-q.z)<d+j.radius&&base<q.y+j.height&&base+h>q.y)return false
   // Reservar el hueco de retorno de cada objeto.
   if(Math.hypot(p.x-j.home.x,p.z-j.home.z)<d+j.radius)return false
  }
  object.position.set(p.x,base,p.z)
  return true
 }
 function selectItem(i){
  selected=i;store.hidden=!i
  label.textContent=i?' · '+i.text+' ':''
  api.onSelect?.(i)
 }
 function clear(a,b){
  if(!inside(a)||!inside(b))return false
  const line=new T.Line3(a,b)
  const probe=new T.Ray(a,b.clone().sub(a).normalize())
  for(const box of fixed){
   const hit=probe.intersectBox(box,new T.Vector3())
   if(hit&&a.distanceTo(hit)<line.distance()-.005)return false
  }
  for(const [x,X,z,Z,y] of surfaces){
   const box=new T.Box3(new T.Vector3(x,0,z),new T.Vector3(X,y-.002,Z))
   const hit=probe.intersectBox(box,new T.Vector3())
   if(hit&&a.distanceTo(hit)<line.distance()-.005)return false
  }
  return true
 }
 function take(i,who,p){
  if(!i||active||menuOpen||!inside(head())||head().distanceTo(i.object.position)>2.35||
     p.distanceTo(i.object.position)>.235)return false
  const center=i.object.position.clone();center.y+=i.height/2
  if(!clear(head(),center)||!clear(p,center))return false
  active=i;owner=who;selectItem(i)
  notify(i,'agarrar')
  return true
 }
 function release(who,recover=false){
  if(!active||owner!==who)return false
  if(recover||!place(active,active.object.position,true))active.object.position.copy(active.home)
  const i=active
  active=owner=null;persist();notify(i,recover?'recuperar':'depositar');api.refresh?.();return true
 }
 function notify(i,accion){
  window.dispatchEvent(new CustomEvent('senda:evento',{detail:{tipo:'interaccion',id:zone+'.'+i.id,accion,posicion:i.object.position.toArray()}}))
 }
 function reset(){
  active=owner=null
  for(const i of items)i.object.position.copy(i.home)
  selectItem(null);persist()
 }
 store.onclick=()=>{if(selected&&!active){selected.object.position.copy(selected.home);persist()}}
 function register(object,config){
  const i={id:object.name,text:object.name,home:object.position.clone(),...config,object}
  items.push(i)
  return i
 }
 function restore(){
  try{
   const data=JSON.parse(localStorage.getItem(key))
   for(const i of items){
    const a=data?.[i.id]
    if(Array.isArray(a)&&a.length===3&&a.every(Number.isFinite))place(i,new T.Vector3(...a),true)
   }
  }catch{}
 }
 function nearest(p){
  let best=null,dist=.235
  for(const i of items){
   const d=i.object.position.distanceTo(p)
   if(d<dist){dist=d;best=i}
  }
  return best
 }
 for(const [n,g] of hands.entries()){
  const source=r.xr.getController(n)
  source.addEventListener('squeezestart',()=>{
   if(!session||!g.visible)return
   const p=g.getWorldPosition(new T.Vector3())
   if(inside(p))take(nearest(p),g,p)
  })
  source.addEventListener('squeezeend',()=>release(g))
  source.addEventListener('disconnected',()=>release(g,true))
 }
 function recover(){release(owner,true)}
 r.xr.addEventListener('sessionend',recover)
 window.addEventListener('blur',recover)
 window.addEventListener('keydown',e=>{if(e.code==='KeyR')reset()})
 function project(e){
  const b=canvas.getBoundingClientRect()
  ray.setFromCamera({x:2*(e.clientX-b.left)/b.width-1,y:1-2*(e.clientY-b.top)/b.height},cam)
 }
 canvas.addEventListener('pointerdown',e=>{
  if(owner==='carry'){release(owner);e.stopImmediatePropagation();return}
  if(session||!e.isPrimary||e.button!==0||active||!inside(head()))return
  project(e)
  const hit=ray.intersectObjects(items.map(i=>i.object),true)[0]
  if(!hit){selectItem(null);return}
  const i=items.find(i=>i.object.getObjectById(hit.object.id))
  if(take(i,e.pointerId,i.object.position)){
   plane.constant=-i.object.position.y
   e.stopImmediatePropagation();canvas.setPointerCapture(e.pointerId)
  }
 },true)
 canvas.addEventListener('pointermove',e=>{
  if(owner!==e.pointerId&&owner!=='carry')return
  project(e)
  const p=ray.ray.intersectPlane(plane,new T.Vector3())
  if(p&&head().distanceTo(p)<2.35){p.y+=.12;place(active,p,false)}
  e.stopImmediatePropagation()
 },true)
 for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
  if(release(e.pointerId,event!=='pointerup'))e.stopImmediatePropagation()
 },true)
 function update(){
  if(active&&(!inside(head())||menuOpen||head().distanceTo(active.object.position)>2.5))recover()
  if(active&&typeof owner!=='number'&&owner!=='carry'){
   const p=owner.localToWorld(new T.Vector3(-.05,-.05,-.035))
   if(!owner.visible||!inside(p))recover()
   else place(active,p,false)
  }
  let focus=active
  if(!focus&&session)for(const g of hands)if(g.visible){
   focus=nearest(g.getWorldPosition(new T.Vector3()))
   if(focus)break
  }
  ring.visible=!!focus
  if(focus){ring.position.copy(focus.object.position);ring.position.y+=.004}
 }
 function reachable(id){
  const i=items.find(i=>i.id===id)
  return i&&inside(head())&&head().distanceTo(i.object.position)<2.35
 }
 function pick(ray){
  const h=ray.intersectObjects(items.map(i=>i.object),true)[0]
  return h&&items.find(i=>i.object.getObjectById(h.object.id)&&reachable(i.id)&&clear(head(),h.point))
 }
 function toggle(id){
  if(owner==='carry')return release(owner)
  const i=items.find(i=>i.id===id)
  if(i&&take(i,'carry',i.object.position))plane.constant=-i.object.position.y
 }
 const api={register,restore,update,reset,reachable,pick,toggle,get active(){return active},block:o=>fixed.push(new T.Box3().setFromObject(o))}
 if(new URLSearchParams(location.search).has('test'))
  window.testA1={items,take,release,place,reset,head,cam,rig,nearest,update,hands,clear,get active(){return active}}
 return api
}
function manipulable(object,config){
 const api=objetosA1('lab',[-2.5,2.5,-1.52,1.52,2.66],config.surfaces)
 api.register(object,{...config,id:'taza_teseo',text:'Taza del Teseo · esmalte con emblema'})
 api.restore()
 return api
}
function iniciarComedor(objects){
 const api=objetosA1('comedor',[.1,5.9,.1,7.2,2.66],[
  [1.6,4,2.7,4.6,.78],[1.6,4,2.15,2.5,.45],[1.6,4,4.8,5.15,.45]])
 const specs={taza_teseo:[.078,.11,'Taza del Teseo · emblema de la nave'],
  vaso:[.046,.12,'Vaso del comedor'],termo:[.053,.285,'Termo del comedor']}
 for(const object of objects){
  if(!object)continue
  if(!Object.hasOwn(specs,object.name)){api.block(object);continue}
  const [radius,height,text]=specs[object.name]
  api.register(object,{radius,height,text})
 }
 api.restore()
 const mesa=document.createElement('button')
 mesa.textContent='Mesa · A1'
 mesa.onclick=()=>{
  if(session)return
  visit(rooms.findIndex(a=>a[0]==='com'))
  rig.rotation.set(0,0,0)
  move(1,3)
  rig.updateMatrixWorld(true)
  cam.lookAt(2,.8,3)
 }
 document.querySelector('#xrbar').append(mesa)
 return api
}

const T=THREE,{ren:r,scene,cam,ROOMS,FL,free,doorObjs,lights,inStair}=window.ship
const btn=document.querySelector('#xrbar button'),msg=document.querySelector('#xrbar span'),failures=[]
const rig=new T.Group()
scene.add(rig)
rig.add(cam)
r.xr.enabled=true
r.xr.setFramebufferScaleFactor(.75)
r.setPixelRatio(1)
cam.far=45
cam.updateProjectionMatrix()
const resize=()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
const mixer=null,light=()=>{}
let active=true,deck=0,index=0,held=false
function dispose(root){
 root.traverse(o=>{o.geometry?.dispose();for(const m of [].concat(o.material||[])){
 for(const t of Object.values(m))if(t?.isTexture)t.dispose()
 m.dispose()
 }})
}
const rooms=[...ROOMS,['han',14,'Hangar',0,18,1.6,30,7.3]]
rooms.push(['cab',0,'Cabina de Juanda · visita',0])
const menu=document.querySelector('#rooms')
rooms.forEach(a=>menu.add(new Option(a[2])))
function reset(){
 rig.position.set(0,0,0)
 rig.rotation.set(0,0,0)
 cam.position.set(0,1.74,0)
 cam.rotation.set(-.12,0,0,'YXZ')
 visit(index)
}

// El seguimiento físico también desplaza la cámara entre teletransportes.
const safe=new T.Vector3()
let anchor=false, firstPose=true
const originalMove=move, originalNavigate=navigate, originalHit=hit
move=function(x,z){
 originalMove(x,z)
 safe.set(x,deck,z)
 anchor=true
}
function clearPath(a,b){
 const length=Math.hypot(b.x-a.x,b.z-a.z)
 if(!Number.isFinite(length)||length>8)return false
 const steps=Math.max(1,Math.ceil(length/.045))
 const level=rooms[index][3]
 for(let i=1;i<=steps;i++){
  const x=a.x+(b.x-a.x)*i/steps,z=a.z+(b.z-a.z)*i/steps
  if(level===0&&Math.abs(x-5.68)<.45&&Math.abs(z-2.77)<.5)return false
  if(inStair(x,z)||!free(x,z,level))return false
  if(doorObjs.some(d=>d.lvl===level&&!d.open&&Math.hypot(x-d.x,z-d.z)<.34))return false
 }
 return true
}
hit=function(){
 const result=originalHit()
 return result&&clearPath(head(),point)?result:undefined
}
r.xr.addEventListener('sessionstart',()=>{firstPose=true})
navigate=function(){
 if(r.xr.isPresenting&&anchor&&rooms[index][0]!=='cab'){
  if(firstPose){
   originalMove(safe.x,safe.z)
   firstPose=false
  }else{
   const p=head()
   if(clearPath(safe,p))safe.copy(p)
   else originalMove(safe.x,safe.z)
  }
  rig.updateMatrixWorld(true)
 }
 originalNavigate()
}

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
 const angle=sign*Number(document.querySelector("#comfort").value)*Math.PI/180
 const p=head()
 rig.rotateY(angle)
 rig.updateMatrixWorld(true)
 // En XR la cámara estéreo se actualiza al renderizar. Girar el origen alrededor de la cabeza.
 rig.position.sub(p).applyAxisAngle(axis,angle).add(p)
}
function visit(i){
 const chosen=(i+rooms.length)%rooms.length
 const [, ,name,l,a,b,c,d]=rooms[chosen]
 if(rooms[chosen][0]==='cab'){
 const eye=window.ship.MECHEYE.getWorldPosition(new T.Vector3())
 index=menu.selectedIndex=chosen
 rig.position.y+=eye.y-1.74-deck
 deck=eye.y-1.74
 rig.rotation.y=Math.PI/2
 cam.rotation.y=0
 move(eye.x,eye.z)
 rig.updateMatrixWorld(true)
 return
}
let best=Infinity,dest
 for(let x=a+.35;x<c-.3;x+=.22)for(let z=b+.35;z<d-.3;z+=.22){
 const cost=Math.hypot(x-(a+c)/2,z-(b+d)/2)
 if(cost<best&&!inStair(x,z)&&free(x,z,l)){best=cost;dest=[x,z]}
 }
 if(!dest){msg.textContent='Sin espacio libre en '+name;menu.selectedIndex=index;return}
 index=menu.selectedIndex=chosen
 rig.position.y+=FL[l]-deck
 deck=FL[l]
 move(...dest)
 rig.updateMatrixWorld(true)
}
menu.onchange=()=>visit(menu.selectedIndex)
function hit(){
 if(rooms[index][0]==='cab')return
 const dir=ray.ray.direction
 if(dir.y>-.06)return
 const distance=(deck-ray.ray.origin.y)/dir.y
 if(distance<0||distance>6)return
 ray.ray.at(distance,point)
 const start=head()
 for(let n=1;n<=40;n++){
 const x=start.x+(point.x-start.x)*n/40,z=start.z+(point.z-start.z)*n/40
 if(inStair(x,z)||!free(x,z,rooms[index][3]))return
 }
 return 'floor'
}
const plate=new T.TextureLoader().load('img/tex/metal_plate_nor.jpg')
plate.wrapS=plate.wrapT=T.RepeatWrapping
plate.repeat.set(2,2)
const metal=window.ship.M
metal.wallW.normalMap=plate
metal.wallW.normalScale.set(.38,.38)
metal.wall.normalScale.set(.65,.65)
metal.floor.normalScale.set(.55,.55)
const fill=new T.PointLight(0x86caff,.46,4)
rig.add(fill)
fill.position.set(.5,2.1,.4)
let last=new T.Vector3(100,100,100)
function navigate(){
 let step=0
 if(session)for(const src of session.inputSources){
 const b=src.gamepad?.buttons
 if(src.handedness==='right'&&b?.[5]?.pressed)step=1
 if(src.handedness==='left'&&b?.[4]?.pressed)step=-1
 if(src.handedness==="left"&&b?.[5]?.pressed)step=2
 }
 if(step&&!held&&!menuOpen){
 if(step===2)changeDeck()
 else visit(index+step)
}
 held=!!step
 const p=head()
 if(last.distanceToSquared(p)<.04)return
 last.copy(p)
 doorObjs.forEach(d=>{
 if(d.contextual)return
 const open=d.lvl===rooms[index][3]&&Math.hypot(p.x-d.x,p.z-d.z)<1.9
 d.open=Number(open)
 d.leaf.visible=!open
 })
 const score=v=>v.position.distanceToSquared(p)+(p.x<18&&Math.abs(v.position.y-p.y)>2?80:0)
 lights.sort((a,b)=>score(a)-score(b))
 lights.forEach((v,i)=>v.visible=i<3)
}
reset()

const links=[]
function stair(id,x,z,title,to,spots){
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=128
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#10212b';ctx.fillRect(0,0,512,128)
 ctx.strokeStyle='#ffbe68';ctx.lineWidth=10;ctx.strokeRect(0,0,512,128)
 ctx.fillStyle='#ffe2ad';ctx.font='bold 49px sans-serif';ctx.textAlign='center'
 ctx.fillText(title,256,82)
 const sign=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas)}))
 sign.scale.set(.86,.215,1)
 sign.position.set(x,FL[rooms.find(a=>a[0]===id)[3]]+1.08,z)
 scene.add(sign)
 links.push({id,to,spots,sign})
}
const ladder=[[2.8,6],[2.6,5.6],[3,5.4],[2.2,6.2],[2.4,5]]
stair('mando',3.48,6.55,'↓ COMEDOR','com',ladder)
stair('com',3.55,6.65,'↑ MANDO','mando',ladder)
stair('pasU',19.95,.74,'↓ HANGAR','han',[[26.55,.7],[26.8,1],[26.4,1.7],[26.2,2]])
stair('han',26.05,.74,'↑ PASARELA','pasU',[[19.45,.75],[19.4,1.35],[19.4,2.4]])
function showLinks(){
 const p=head()
 for(const {id,sign} of links){
 const near=id==='pasU'?p.x>17.85&&p.x<20.25:id==='han'?p.x>25.4&&p.x<30:p.x<4.2
 sign.visible=near&&rooms[index][0]!=='cab'&&FL[rooms.find(a=>a[0]===id)[3]]===deck&&p.distanceTo(sign.position)<4.4
 }
}
function climb(link){
 const dest=rooms.findIndex(a=>a[0]===link.to),level=rooms[dest][3]
 const spot=link.spots.find(([x,z])=>free(x,z,level)&&!inStair(x,z))
 if(!spot)return visit(dest)
 index=menu.selectedIndex=dest
 rig.position.y+=FL[level]-deck
 deck=FL[level]
 move(...spot)
 rig.updateMatrixWorld(true)
 showLinks()
}
const previousHit=hit
hit=function(){
 ray.camera=cam
 const action=contexto?.target();if(action)return action
 for(const link of links){
 if(link.sign.visible&&ray.intersectObject(link.sign).length)return link
 }
 return previousHit()
}


function select(target){
 if(typeof target==="function")return target()
 if(target==="floor"&&!tele.checked)return
 if(target?.spots)return climb(target)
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
 return wristHit()||hit()
 }
 c.addEventListener('select',()=>select(aim()))
 c.addEventListener('connected',e=>c.userData.side=e.data.handedness)
 return ()=>{
 const dest=session&&c.visible&&aim()
 ring.visible=tele.checked&&dest==='floor'
 if(ring.visible)ring.position.copy(point).setY(deck+.008)
 line.material.color.setHex(dest?.spots?0xffbe68:0x72efff)
 line.scale.z=dest?.spots?ray.ray.origin.distanceTo(dest.sign.position):ring.visible?ray.ray.origin.distanceTo(point):.45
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
 rig.position.y=deck+(target?target-y:0)
 rig.updateMatrixWorld(true)
 calibrate=false
 msg.textContent='Altura inicial del visor '+y.toFixed(2)+' m'
}
function inputs(){
 controllers.forEach(update=>update())
 if(!session)return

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
detect()
btn.onclick=async()=>{
 if(session)return session.end()
 btn.disabled=true
 try{
 session=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']})
 session.addEventListener('end',()=>{
 session=null
 reset()
 cam.matrixAutoUpdate=true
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
function changeDeck(){
 showLinks()
 const nearby=links.find(link=>link.sign.visible)
 if(nearby)return climb(nearby)
 visit(rooms.findIndex(a=>a[0]===(rooms[index][3]?'pasL':'pasU')))
}
document.querySelector('#deck').onclick=changeDeck
r.domElement.onpointercancel=()=>{start=null}
window.addEventListener('keydown',e=>{
 if(session||e.repeat||e.target.matches('select,input'))return
 if(e.code==='KeyC')changeDeck()
 if(e.code==='KeyM')toggleStats()
})
const out=document.querySelector('#report'),button=document.querySelector('#stats')
const chart=document.createElement('canvas')
chart.width=768;chart.height=112
const pen=chart.getContext('2d'),texture=new T.CanvasTexture(chart)
const hud=new T.Mesh(new T.PlaneGeometry(.76,.111),new T.MeshBasicMaterial({map:texture,depthTest:false,depthWrite:false}))
hud.renderOrder=9999
hud.position.set(0,-.29,-1.15)
cam.add(hud)
hud.visible=false
let enabled=false,prev=0,frames=[]
function toggleStats(){
 enabled=!enabled
 button.textContent=enabled?'Ocultar métricas':'Métricas'
 prev=0;frames=[];out.textContent=''
 hud.visible=false
}
button.onclick=toggleStats
for(const event of ['sessionstart','sessionend'])r.xr.addEventListener(event,()=>{prev=0;frames=[];hud.visible=false})
function sample(time){
 if(!enabled)return
 if(prev&&time>prev)frames.push(time-prev)
 prev=time
 if(frames.length<2||frames.reduce((a,b)=>a+b,0)<1000)return
 const ms=frames.reduce((a,b)=>a+b,0)/frames.length
 const p95=frames.sort((a,b)=>a-b)[Math.ceil(.95*frames.length)-1]
 frames=[]
 const {render,memory}=r.info
 const lines=[(1000/ms).toFixed(1)+' FPS   '+ms.toFixed(1)+' ms   p95 '+p95.toFixed(1)+' ms',
 render.calls+' llamadas · '+render.triangles+' tris · '+memory.textures+' tex · '+memory.geometries+' geo']
 out.textContent=lines.join(' · ')
 pen.fillStyle='#061521';pen.fillRect(0,0,768,112)
 pen.fillStyle='#9af5de';pen.font='25px monospace'
 lines.forEach((s,i)=>pen.fillText(s,15,40+i*46,738))
 texture.needsUpdate=true
 hud.visible=r.xr.isPresenting
}
if(location.search==='?prueba'){
 toggleStats()
 window.addEventListener('load',()=>{
 const results=[]
 for(const link of links){
 visit(rooms.findIndex(a=>a[0]===link.id))
 const v=link.sign.position
 move(v.x+(link.id==='han'?1:-1),v.z)
 rig.updateMatrixWorld(true)
 showLinks()
 link.sign.updateMatrixWorld()
 ray.set(head(),v.clone().sub(head()).normalize())
 const target=hit()
 const before=head().y
 select(target)
 results.push([link.to,target===link,rooms[index][0]===link.to,free(head().x,head().z,rooms[index][3]),Math.abs(Math.abs(head().y-before)-2.9)<.001])
 }
 console.log('ESCALERAS '+JSON.stringify(results))
 reset()
 })
}

const lab=false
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
let contextoXR=false
function actions(){
 if(contextoXR)return contexto.wristRows()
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
function setMenu(v){if(!v)contextoXR=false;menuOpen=v;mapOpen=false;wrist.visible=v;drawMenu()}
$('options').onclick=()=>{cycle(comfort)}
$('options').textContent='Cambiar giro'
function wristHit(){
 if(!menuOpen)return
 if(mapOpen)return ()=>{mapOpen=false;drawMenu()}
 const h=ray.intersectObject(wrist)[0]
 if(!h)return ()=>{}
 const action=actions()[Math.min(8,Math.floor((1-h.uv.y)*9))]?.[1]||(()=>{})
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


let comedorA1,contexto
function conectarMesa(){window.vajillaA1?.then(async objects=>{
 comedorA1=iniciarComedor(objects)
 const door=doorObjs.find(d=>d.lvl===0&&d.x===6&&d.z===3.65)
 if(!door)return
 const model=await SENDA_PROPS.poner('nave','consola',5.68,0,2.77,-Math.PI/2,{par:scene})
 contexto=conectarContexto(comedorA1,door,model)
 if(location.search.includes('test'))window.testContexto={...contexto,clearPath}
})}
if(window.vajillaA1)conectarMesa()
else window.addEventListener('load',conectarMesa,{once:true})
const clock=new T.Clock()
r.setAnimationLoop((time,frame)=>{
 adjustHeight(frame)
 mixer?.update(Math.min(clock.getDelta(),.06))
 navigate()
 showLinks()
 drive(time)
 comedorA1?.update()
 contexto?.update(time)
 inputs()
 r.render(scene,cam)
 sample(time)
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
