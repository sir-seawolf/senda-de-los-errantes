(async()=>{
 const a=testA3,{habitat:h,ruta,move,visit,rooms,head,rig,cam,clearPath,zonas}=a
 await h.ready
 function go(id,x,z){
  visit(rooms.findIndex(i=>i[0]===id));move(x,z);rig.updateMatrixWorld(true);ruta.update(2000)
 }
 const check=(v,m)=>{if(!v)throw Error(m)}
 const b=ruta.boarding
 check(!b.enter(),'acceso remoto')
 go('pasU',19.7,.63)
 for(const dir of [1,-1]){
  for(let i=0;i<66;i++){
   const p=head(),q=p.clone();q.x+=dir*.1
   check(clearPath(p,q),'escalón '+p.toArray())
   move(q.x,q.z);rig.updateMatrixWorld(true);ruta.update(2000)
  }
  check(Math.abs(head().y-(dir===1?1.74:4.64))<.02,'altura '+head().y)
 }
 go('han',22.1,2.4)
 const before=head()
 check(b.enter(),'embarque')
 b.tick(100,null)
 check(b.perfil==='estacionado','asiento')
 b.launch()
 const v=b.vehiculo
 v.keys.add('KeyW')
 b.tick(150,null)
 check(v.vel.length()>0&&!b.leave(),'vuelo')
 const d=v.destino
 check(!d.assist(true),'captura remota')
 const metrics=[]
 function sample(){
  const t=performance.now();b.tick(200,null)
  metrics.push([b.perfil,performance.now()-t,a.r.info.render.calls,a.r.info.render.triangles,{...a.r.info.memory}])
 }
 sample();b.launch();sample()
 for(let i=0;i<600&&!d.landed;i++)d.step(.05)
 sample()
 check(b.perfil==='atracado','aterrizaje')
 b.launch();sample()
 check(b.perfil==='ep7','salida')

 const room=b.station
 let t=300
 function route(x,z){
  const n=Math.ceil(Math.hypot(head().x-x,head().z-z)/.08)
  for(let i=n;i>0;i--){
   const p=head(),q=p.clone()
   q.x+=(x-p.x)/i;q.z+=(z-p.z)/i
   check(clearPath(p,q),'colisión '+q.toArray())
   move(q.x,q.z);rig.updateMatrixWorld(true);room.update(.05)
  }
 }
 function toggle(){
  b.launch()
  for(let i=0;i<16;i++)room.update(.05)
 }
 route(47,23.5);route(42,23.5);route(42,25)
 check(!room.valid(42,26),'puerta cerrada')
 toggle();route(42,27.2);toggle()
 check(!room.hang.visible,'portal hangar')
 route(48,27.2);toggle();route(48,29.3);toggle()
 route(48,33.6);b.launch();check(room.notice(),'examinar')
 sample()
 route(48,29.4);toggle();route(48,27.2);route(42,27.2);toggle()
 route(42,23.5);route(47,23.5);route(47.1,6)
 b.launch();check(b.perfil==='atracado'&&!b.station,'reembarque')
 sample()
 b.launch();check(b.station.doors.every(d=>d.open===1),'memoria')
 b.launch()
 const stats={...d.stats}
 b.park()
 b.launch()
 v.ship.position.set(23,8,-86)
 check(d.assist(true),'captura manual')
 b.park()
 check(b.leave()&&head().distanceTo(before)<.001,'retorno')
 go('pasL',6.9,3.65);cam.lookAt(14,1,3.65)
 const c=testContexto
 const id=h.robot.uuid,cup=testA1.items[0].object,place=cup.position.clone()
 const durations=[]
 for(const active of [false,true]){
  zonas.portals(active)
  c.orden('cerrada',true)
  let t=performance.now()
  for(let i=0;i<12;i++)c.update(t+i*90)
  check(!c.door.open,'cierre')
  c.orden('abierta')
  let ms=0
  for(;ms<1250&&!c.door.open;ms+=16)c.update(t+990+ms)
  check(c.door.open,'apertura')
  durations.push(ms)
  c.orden('cerrada')
  for(let i=0;i<12;i++)c.update(t+2250+i*90)
  check(h.robot.uuid===id&&cup.position.equals(place),'persistencia')
 }
 return {durations,metrics,stats}
})()
