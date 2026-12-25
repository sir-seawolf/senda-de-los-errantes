// Solo mobiliario inmóvil. No tocar puertas, personajes, pantallas ni objetos interactivos.
function zonasVisita(){
 const portal=portalesVisita()
 let usePortal=!new URLSearchParams(location.search).has('sinPortales')
 const buckets=new Map(),lots=[],hidden=[],stats={grupos:0,piezas:0,ocultas:0}
 const base=window.ship.muebles
 scene.updateMatrixWorld(true)
 const seen=new Set()
 function id(g){
  if(g.type!=='BoxGeometry')return g.uuid
  // Las cajas con UV escaladas solo se agrupan si sus dimensiones coinciden.
  return JSON.stringify(g.parameters)
 }
 for(const o of base.children){
  if(!o.isMesh||o.children.length||!o.visible||o.isSkinnedMesh||o.isInstancedMesh||o.userData.a3||
    !o.material?.isMeshStandardMaterial||o.material.transparent||o.material.emissiveMap||
    o.geometry.type!=='BoxGeometry'||o.position.x<6.1||o.position.x>17.9)continue
  const p=o.position
  const key=[Math.floor(p.x/3),p.z<3?0:p.z>4.25?2:1,p.y>2.8,o.material.uuid,id(o.geometry)].join('|')
  if(!buckets.has(key))buckets.set(key,[])
  buckets.get(key).push(o)
 }
 for(const items of buckets.values()){
  if(items.length<4)continue
  const o=items[0],mesh=new T.InstancedMesh(o.geometry,o.material,items.length)
  items.forEach((v,i)=>{mesh.setMatrixAt(i,v.matrix);seen.add(v)})
  base.add(mesh);lots.push([mesh,items]);stats.grupos++;stats.piezas+=items.length
 }
 // Cajas de visibilidad en coordenadas mundiales. Solo se ocultan interiores tras mamparos cerrados.
 const eligible=rooms.filter(a=>['camA','camB','nev','med','ban','dro','seg','comms','cap','obs','cyb'].includes(a[0]))
 const zones=eligible.map(a=>({a,meshes:[],doors:doorObjs.filter(d=>d.lvl===a[3]&&d.x>=a[4]&&d.x<=a[6]&&Math.min(Math.abs(d.z-a[5]),Math.abs(d.z-a[7]))<.01)}))
 const box=new T.Box3()
 scene.traverse(o=>{
  if(!o.isMesh||!o.visible||o.isSkinnedMesh||o.isInstancedMesh||seen.has(o)||o.children.length||o.userData.a3||!o.geometry?.attributes.position)return
  if(o.parent!==base&&o.parent!==window.ship.interior)return
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
  box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)
  const {min:l,max:h}=box
  if(!Number.isFinite(l.x+h.x))return
  const zone=zones.find(({a})=>l.y>=FL[a[3]]-.001&&h.y<FL[a[3]]+2.64&&l.x>a[4]+.08&&h.x<a[6]-.08&&l.z>a[5]+.08&&h.z<a[7]-.08)
  if(zone)zone.meshes.push(o)
 })
 let enabled=!new URLSearchParams(location.search).has('sinZonas')
 function update(){
  if(!enabled||!usePortal)portal.restore()
  const p=head()
  while(hidden.length)hidden.pop().visible=true
  for(const [mesh,items] of lots){
   mesh.visible=enabled
   for(const o of items)o.visible=!enabled
  }
  if(enabled&&!usePortal&&p.x>6.36&&p.x<17.45&&p.z>=3.3&&p.z<=4){
   for(const z of zones){
    if(z.a[3]===rooms[index][3]&&(!z.doors.length||z.doors.some(d=>d.open)))continue
    for(const o of z.meshes)if(o.visible){o.visible=false;hidden.push(o)}
   }
  }
  stats.ocultas=hidden.length
  if(enabled&&usePortal)portal.update(p)
  // cámaras de seguridad del Teseo, después de D11 y antes del render del fotograma
  const cams=window.ship.camaras
  if(cams){cams.envolver=(ids,fn)=>enabled&&usePortal?portal.mostrar(ids,fn):fn();cams.update(window.ship.ren,cam,performance.now()/1000)}
 }
 return {update,stats,portal,portals(v){usePortal=v;update()},set(v){enabled=v;update()}}
}
