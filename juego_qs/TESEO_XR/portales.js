// Separar los volúmenes opacos del casco de los elementos que pueden desaparecer.
function portalesVisita(){
 const pboxes=[],frustum=new T.Frustum(),vp=new T.Matrix4()
 const b=new T.Box3()
 const areas=rooms.filter(a=>a.length>=8)
 const graph=[
  ['com','pasL',0],['camA','pasL',1],['camB','pasL',2],
  ['nev','pasL',3],['med','pasL',4],['ban','pasL',5],['dro','pasL',6],
  ['pasL','han',7],['gen','han',8],['mot','han',9],
  ['mando','pasU',10],['comms','pasU',11],['seg','pasU',12],
  ['cap','pasU',13],['obs','pasU',14],['cyb','pasU',15],['pasU','han',16],
  ['com','mando'],['han','pasU'],['han','tun']
 ]
 const tracked=new Set(),hidden=[]
 let signature=''
 const panes=window.ship.ventanas
 const state={visibles:[],descargados:[],cache:[],memoria:[],simulacion:[],ocultos:0}
 function register(){
  scene.updateMatrixWorld(true)
  window.ship.interior.traverse(o=>{
   if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||o.children.length||o.material?.transparent||tracked.has(o)||o===doorObjs[0].leaf)return
   if(o.parent.name==='taza_teseo'||o.parent.name==='termo'||o.parent.name==='vaso')return
   if(!o.geometry?.attributes.position)return
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
   b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)
   const {min:l,max:h}=b
   const z=areas.find(a=>l.x>a[4]+.04&&h.x<a[6]-.04&&l.z>a[5]+.04&&h.z<a[7]-.04&&l.y>=FL[a[3]]-.01&&h.y<(a[0]==='han'?5.58:FL[a[3]]+2.65))
   if(!z)return
   tracked.add(o);pboxes.push([z[0],o])
  })
 }
 register()
 window.vajillaA1?.then(()=>register())
 function restore(){signature='';while(hidden.length)hidden.pop().visible=true}
 let last=-1000
 function update(p){
  if(performance.now()-last>1000){
   last=performance.now()
   state.descargados=performance.getEntriesByType('resource').filter(e=>/\.(glb|gltf)$/.test(e.name)&&e.responseEnd>0&&e.decodedBodySize>0).map(e=>e.name.split('/').pop())
  }
  state.cache=habitat.prepared&&!habitat.failed?['comedor']:[]
  state.memoria=['casco','pasillos','camarotes','hangar',...(habitat.robot?['luis']:[])]
  state.simulacion=habitat.routine?['puertas','luis']:['puertas']
  state.visibles=['todas'];state.ocultos=0
  const area=areas.find(a=>FL[a[3]]===deck&&p.x>=a[4]&&p.x<a[6]&&p.z>=a[5]&&p.z<a[7])
  if(!area||inStair(p.x,p.z)||p.x>17.55&&p.x<20.5||rooms[index][0]==='cab'){restore();return}
  const visible=new Set([area[0]])
  cam.updateMatrixWorld(true)
  frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  // Las ventanas actuales comunican con el exterior, nunca se elimina el casco.
  if(panes.some(a=>a[0]===area[0]))visible.add('exterior')
  let more=true
  while(more){
   more=false
   for(const [a,c,k] of graph){
    if(visible.has(a)===visible.has(c))continue
    const d=doorObjs[k]
    if(d){
     if(!d.open&&d.leaf.visible&&!d.leaf.position.x&&!d.leaf.material.transparent)continue
     const center=new T.Vector3(d.x,FL[d.lvl]+1.08,d.z)
     if(!session&&center.distanceTo(p)>1.65&&!frustum.intersectsSphere(new T.Sphere(center,1.42)))continue
    }
    visible.add(a);visible.add(c);more=true
   }
  }
  const key=[...visible].join('/')+pboxes.length
  if(key!==signature){
   restore()
   signature=key
   for(const [id,o] of pboxes)if(o.visible&&!visible.has(id)){hidden.push(o);o.visible=false}
  }
  state.visibles=[...visible];state.ocultos=hidden.length
 }
 // Cámaras de seguridad: durante su render se ven las piezas ocultas de sus áreas y vuelven a ocultarse
 function mostrar(ids,fn){
  const h=new Set(hidden),on=[]
  for(const [id,o] of pboxes)if(ids.includes(id)&&h.has(o)){o.visible=true;on.push(o)}
  try{fn()}finally{for(const o of on)o.visible=false}
 }
 return {restore,update,state,mostrar}
}
