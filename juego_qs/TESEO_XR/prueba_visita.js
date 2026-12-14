(async()=>{
 const {habitat:h,zonas,audioA5:s,rig,cam,move,visit,rooms,r}=testA3
 await h.ready
 h.mix.timeScale=0
 const states=new Set(),events=[]
 window.addEventListener('senda:evento',e=>events.push(e.detail.accion))
 const pos=h.robot.position
 for(let i=0;i<1300;i++){
  h.routine.tick(.05,new THREE.Vector3(5,1.7,6))
  h.mix.update(.05)
  states.add(h.routine.state)
  if(pos.z>3.05||pos.z<1.17||pos.x<1||pos.x>5.14)throw Error('Ruta fuera de zona')
 }
 if(!['walk','idle','enter','sit','exit'].every(k=>states.has(k)))throw Error([...states]+' '+pos.toArray())
 h.follow.click()
 h.routine.tick(.05,pos.clone())
 if(!h.routine.follow||!events.includes('saludo')||!events.includes('consulta'))throw Error('sin reacción')
 h.follow.click()
 if(!s.ctx||s.ctx.state!=='running'||s.levels.length!==6)throw Error('audio')
 const toggle=s.rows()[0][1]
 toggle();if(!s.muted)throw Error('silencio')
 toggle()
 s.rows()[1][1]()
 if(s.levels[0]===.42)throw Error('nivel')
 visit(rooms.findIndex(i=>i[0]==='pasL'))
 move(6.9,3.65);rig.updateMatrixWorld(true);cam.lookAt(14,1,3.65)
 return [[...states],s.ctx.state,zonas.stats]
})()
