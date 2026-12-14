(async()=>{
 const {habitat:h,visit,rooms}=testA3
 visit(rooms.findIndex(i=>i[0]==='com'))
 await h.ready
 const s=h.robot
 for(let i=0;i<1200;i++){
  h.routine.tick(.05,new THREE.Vector3(5,1.7,6));h.mix.update(.05)
  if(h.routine.state==='sit')break
 }
 h.mix.update(.5);h.mix.timeScale=0
 s.updateWorldMatrix(true,true)
 const pelvis=s.getObjectByName('pelvis').getWorldPosition(new THREE.Vector3())
 let low=Infinity,feet=Infinity
 s.traverse(o=>{
  if(!o.isSkinnedMesh)return
  const p=new THREE.Vector3()
  for(let i=0;i<o.geometry.attributes.position.count;i++){
   o.boneTransform(i,p).applyMatrix4(o.matrixWorld)
   feet=Math.min(feet,p.y)
   if(p.y>.15&&Math.hypot(p.x-pelvis.x,p.z-pelvis.z)<.105)low=Math.min(low,p.y)
  }
 })
 const box=new THREE.Box3().setFromObject(h.perch)
 if(h.routine.state!=='sit'||!Number.isFinite(low)||Math.abs(box.max.y-low)>.017||Math.abs(feet)>.012||!box.containsPoint(new THREE.Vector3(pelvis.x,box.max.y,pelvis.z)))throw Error([low,feet,box.max.y])
 return [h.routine.state,s.position.toArray(),s.rotation.y,pelvis.toArray(),low,feet]
})()
