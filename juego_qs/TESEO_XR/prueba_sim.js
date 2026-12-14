(async()=>{
 const {ruta,r,head}=testA3,b=ruta.boarding
 const check=(v,m)=>{if(!v)throw Error(m)}
 const files=()=>performance.getEntriesByType('resource').filter(e=>e.name.includes('experimental-encuentro'))
 check(!files().length,'carga anticipada')
 const before=head()
 check(b.enter(),'entrada')
 b.launch()
 const v=b.vehiculo
 b.tick(100,null)
 const mem=()=>[r.info.memory.geometries,r.info.memory.textures,r.info.render.calls]
 await testA3.habitat.ready
 await testA3.entrada.ready
 if(!v.texPlate.image)await new Promise((ok,fail)=>{
  const timer=setInterval(()=>{if(v.texPlate.image){clearInterval(timer);ok()}},50)
  setTimeout(()=>{clearInterval(timer);fail(Error('textura compartida'))},10000)
 })
 b.tick(110,null)
 const base=mem()
 const pending=b.train()
 b.park();await pending
 check(!v.round&&b.perfil==='estacionado','aborto de carga')
 b.launch()
 await b.train()
 const run=v.round
 check(run&&run.state.en.length===11,'oleada')
 const start=run.state.en[0].m.position.clone()
 b.tick(150,null)
 b.launch()
 check(run.state.shots.length===2,'entrada')
 for(let i=0;i<160;i++)run.update(.05)
 check(!start.equals(run.state.en[0].m.position),'movimiento')
 b.tick(200,null)
 const active=mem()
 const pos=v.ship.position.clone()
 v.ship.position.x+=4
 b.resume();b.tick(250,null)
 const after=mem()
 check(!v.round&&v.ship.position.equals(pos)&&after[0]===base[0]&&after[1]===base[1],'retorno '+[base,after])
 await b.train()
 for(let i=0;i<1600&&!v.round.state.over;i++)v.round.update(.05)
 check(v.round.state.over,'fin de ronda')
 b.park()
 check(b.leave()&&head().distanceTo(before)<.001,'salida')
 return {base,active,after,requests:files().length}
})()
