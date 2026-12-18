// C3: puertas de EP-7 con el estado común de contexto.js y viaje guardado.
(async()=>{
 const b=testA3.ruta.boarding,st=b.station,frame=()=>new Promise(ok=>requestAnimationFrame(ok))
 const ev=[];addEventListener('senda:evento',e=>ev.push(e.detail.id+':'+e.detail.accion))
 for(const k of ['senda.contexto.1.ep7.hangar','senda.contexto.1.ep7.almacen'])localStorage.removeItem(k)
 // Acercarse a la puerta del hangar y activarla con la misma acción del brazal.
 testA3.move(42,24.9);testA3.rig.updateMatrixWorld(true)
 const [rotulo,accion]=st.context()
 if(!rotulo.startsWith('Activar · abrir'))throw new Error('rótulo '+rotulo)
 accion()
 if(st.puertas[0].modo!=='abierta')throw new Error('no abre')
 if(JSON.parse(localStorage.getItem('senda.contexto.1.ep7.hangar')).modo!=='abierta')throw new Error('sin guardar')
 // Modo común de avería: el activador la deniega igual que la consola del comedor.
 st.puertas[1].orden('averiada',true)
 testA3.move(48,27.2);testA3.rig.updateMatrixWorld(true)
 st.context()[1]()
 if(st.puertas[1].modo!=='averiada'||!st.notice().startsWith('Paso denegado'))throw new Error('avería ignorada '+st.notice())
 st.puertas[1].orden('cerrada',true)
 // Examinar la carga y dejar al jugador en el almacén para la reanudación.
 st.puertas[1].orden('abierta');for(let i=0;i<60;i++)await frame()
 testA3.move(48,30);testA3.rig.updateMatrixWorld(true)
 for(let i=0;i<5;i++)await frame()
 busca:for(let z=29;z<35.5;z+=.25)for(let x=40.6;x<55.5;x+=.25){
  if(!st.valid(x,z))continue
  testA3.move(x,z);testA3.rig.updateMatrixWorld(true)
  if(st.context()[0]==='Examinar · carga')break busca
 }
 const [ex,fn]=st.context();if(ex!=='Examinar · carga')throw new Error('sin examinar: '+ex);fn()
 for(let i=0;i<150;i++)await frame()     // guardado periódico (2 s)
 const v=JSON.parse(localStorage.getItem('teseo.viaje.1'))
 if(v?.perfil!=='ep7'||v.lugar!=='Almacén')throw new Error('viaje '+JSON.stringify(v))
 return 'puertas y viaje OK '+ev.join(' ')
})()
