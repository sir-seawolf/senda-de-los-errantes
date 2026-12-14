let cupControl,closed=false
const offsets=new Map()
function restorePose(){
 for(const [bone,q] of offsets)bone.quaternion.copy(q)
 offsets.clear()
}
function actuate(time){
 if(!ready)return
 cupControl?.update()
 if(params.get('luis')!=='3')return
 const t=params.has('foto')?0:time*.001
 robot.traverse(o=>{
  if(o.isBone&&o.name==='Head'){
   offsets.set(o,o.quaternion.clone())
   o.rotateY(.095*Math.sin(t*.92));o.rotateZ(.045*Math.sin(t*1.73))
  }
  if(o.isBone&&(closed||params.has('mano'))&&/^(middle|index|ring|pinky|thumb)_0[123]_/.test(o.name)){
   offsets.set(o,o.quaternion.clone())
   o.rotateZ((o.name.endsWith('_l')?-1:1)*(o.name.startsWith('thumb')?.36:.74))
  }
  if(o.isMesh&&o.material.name==='ojos')o.material.emissiveIntensity=.85+.14*Math.sin(t*2.1)
  if(o.name==='reactor'&&o.isMesh){
   if(!o.userData.pulse){o.material=o.material.clone();o.userData.pulse=o.material}
   o.material=o.userData.pulse
   o.material.emissive.setHex(0x36c8a9);o.material.emissiveIntensity=.31+.16*Math.sin(t*1.9)
  }
 })
}
