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
 function support(p,d,drop){
  let y=0
  for(const [a,b,c,e,h] of surfaces)
   if(p.x>a-d&&p.x<b+d&&p.z>c-d&&p.z<e+d){
    if(drop&&(p.x<a+d||p.x>b-d||p.z<c+d||p.z>e-d))return null
    y=Math.max(y,h)
   }
  return y
 }
 function persist(){
  try{localStorage.setItem(key,JSON.stringify(Object.fromEntries(items.map(i=>[i.id,i.object.position.toArray()]))))}
  catch{label.textContent='Sin guardado local'}
 }
 function place(i,p,drop){
  const {radius:d,height:h,object}=i
  if(!inside(p,d))return false
  const y=support(p,d,drop)
  if(y===null)return false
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
 function follow(){
  if(owner!=='carry')return
  const p=head().addScaledVector(cam.getWorldDirection(new T.Vector3()),1.2)
  place(active,p,false)
 }
 const api={register,restore,update,reset,reachable,pick,toggle,follow,cancelCarry:()=>release('carry',true),get active(){return active},block:o=>fixed.push(new T.Box3().setFromObject(o))}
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
