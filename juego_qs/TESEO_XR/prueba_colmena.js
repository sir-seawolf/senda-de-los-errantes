// Navegador: Hestia y Achates en la visita real (COLMENA=1 python probar_a1.py).
(async()=>{
 const v=window.testColmena,frame=()=>new Promise(ok=>requestAnimationFrame(()=>ok()))
 if(!v)throw new Error('sin testColmena')
 const ev=[];addEventListener('senda:evento',e=>ev.push(e.detail.tipo+':'+e.detail.accion))
 for(let i=0;i<60&&!v.cuerpos.achates;i++)await frame()
 if(!v.cuerpos.achates)throw new Error('pd_pequeno.glb no cargado')
 // Luis: con el comedor cargado y el visitante en el pasillo, la avería lo saca de su rutina.
 const h=testA3.habitat
 for(let i=0;i<600&&!h.routine;i++)await frame()
 if(!h.routine)throw new Error('Luis no cargado')
 testA3.move(8.5,3.65);testA3.rig.updateMatrixWorld(true)
 v.colmena.averia('panel_pasillo')
 if(!h.routine.urgent&&!v.aviso)throw new Error('Luis sin encargo')
 const t0=performance.now()
 while(!v.sabe('luis','panel_pasillo.averia.1')&&performance.now()-t0<30000)await frame()
 if(!v.sabe('luis','panel_pasillo.averia.1'))throw new Error('Luis no consultó: '+JSON.stringify({estado:h.routine.state,ev}))
 const consola=((performance.now()-t0)/1000).toFixed(1)
 const ojosVerdes=v.ojos?.[0]?.emissive.getHex()===0x39ff8a
 if(!ojosVerdes)throw new Error('ojos de Luis sin evaluar: '+v.ojos?.length)
 const puerta=Object.values(v.puertas)[0]
 if(!puerta)throw new Error('sin puerta dro en doorObjs')
 let abierta=0
 // Adelantar la lógica a saltos cortos dejando pintar cada fotograma.
 for(let i=0;i<900&&v.colmena.estado.agentes.achates.estado!=='reposo'||i<5;i++){
  v.colmena.tick(.1);await frame();abierta=Math.max(abierta,puerta.d.open)
 }
 const a=v.colmena.estado.agentes.achates,cuerpo=v.cuerpos.achates.s.position
 const ok=a.estado==='reposo'&&abierta>.9&&v.sabe('hestia','panel_pasillo.reparado')&&Math.hypot(cuerpo.x-a.x,cuerpo.z-a.z)<.01
 if(!ok)throw new Error(JSON.stringify({estado:a.estado,abierta,ev}))
 return 'colmena y Luis OK ('+consola+' s hasta la consola) '+ev.join(' ')
})()
