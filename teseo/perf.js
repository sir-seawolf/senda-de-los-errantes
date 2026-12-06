/* Calidad y rendimiento, común al Teseo y a EP-7.
   · Calidad alta / baja (botón en el menú, se guarda en el navegador). Si no se ha elegido, se mide la fluidez
     los primeros segundos y, si va a menos de ~30 imágenes por segundo, se pasa sola a baja.
   · Solo se dibuja lo que está cerca: lo que queda lejos de la cámara pasa a una capa que no se pinta
     (no se toca su visibilidad, así que puertas, muebles y menús siguen funcionando igual).
   · En baja: resolución 1:1, sin luces puntuales (se compensa con luz ambiente) y distancia de dibujo corta.
   · Caché: un service worker guarda imágenes, modelos, música y three.js; la segunda visita carga casi al instante.
   La página expone window.SENDA con ren, scene, cam, grp, EXT y, si existen, FLY y TURM. */
(function(){ const G=window.SENDA; if(!G) return; const ren=G.ren(), scene=G.scene(), cam=G.cam(), on=k=>!!(G[k]&&G[k]());
  const KEY='teseoCalidad', $=id=>document.getElementById(id);
  let pick=null; try{ pick=localStorage.getItem(KEY); }catch(e){}
  const weak=matchMedia('(pointer:coarse)').matches&&((navigator.deviceMemory||4)<=4||(navigator.hardwareConcurrency||4)<=4);
  let Q=pick||(weak?'baja':'alta'), auto=!pick;
  const amb=new THREE.AmbientLight(0xfff1dc,0); scene.add(amb);
  const lay1=o=>o.traverse(c=>c.layers.set(1)), lay0=o=>o.traverse(c=>c.layers.set(0));
  let lastG=null, items=[], tAcc=0;
  function lightsOn(on){ const grp=G.grp(); if(!grp) return; grp.traverse(o=>{ if(o.isPointLight) o.visible=on; }); /* apagarlas de verdad: el sombreador deja de calcularlas */ amb.intensity=on?0:0.32; }
  function scan(){ items=[]; const grp=G.grp(); if(!grp) return; const add=o=>{ const b=new THREE.Box3().setFromObject(o); if(b.isEmpty()) return; const s=b.getBoundingSphere(new THREE.Sphere()); items.push({o,c:s.center,r:s.radius,f:true}); };
    grp.children.forEach(o=>{ if(o.isLight) return; if(o.isGroup&&o.children.length>40) o.children.forEach(c=>{ if(!c.isLight) add(c); }); else add(o); }); }
  function cull(){ const R=Q==='alta'?34:15, p=cam.getWorldPosition(new THREE.Vector3());
    items.forEach(it=>{ const near=p.distanceTo(it.c)-it.r<R; if(near!==it.f){ it.f=near; (near?lay0:lay1)(it.o); } }); }
  function uncullAll(){ items.forEach(it=>{ if(!it.f){ it.f=true; lay0(it.o); } }); }
  function apply(){ ren.setPixelRatio(Math.min(devicePixelRatio,Q==='alta'?2:1)); dispatchEvent(new Event('resize')); lightsOn(Q==='alta');
    const b=$('bq'); if(b){ b.textContent='Calidad: '+Q; b.setAttribute('aria-pressed',String(Q==='alta')); } }
  // botón en el menú, junto a «Por fuera»
  const be=$('bext'); if(be&&!$('bq')){ const b=document.createElement('button'); b.id='bq'; b.type='button'; be.parentNode.appendChild(b);
    b.addEventListener('click',()=>{ Q=Q==='alta'?'baja':'alta'; auto=false; try{ localStorage.setItem(KEY,Q); }catch(e){} apply(); toast(Q==='alta'?'Calidad alta: más luces y más distancia de dibujo':'Calidad baja: más fluido en móviles modestos'); }); }
  function toast(t){ let d=$('qtoast'); if(!d){ d=document.createElement('div'); d.id='qtoast'; d.style.cssText='position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:60;background:rgba(14,18,22,.88);color:#f0e6d2;padding:8px 14px;border-radius:10px;font:600 13px Inter,system-ui,sans-serif;pointer-events:none;transition:opacity .4s'; document.body.appendChild(d); }
    d.textContent=t; d.style.opacity=1; clearTimeout(d._t); d._t=setTimeout(()=>d.style.opacity=0,3200); }
  // medir la fluidez: de 3 a 8 s tras empezar a moverse por la nave
  let fr=0, ft=0, measured=false, prev=performance.now();
  function tick(now){ const dt=Math.min(0.25,(now-prev)/1000); prev=now;
    if(G.grp()!==lastG){ lastG=G.grp(); scan(); lightsOn(Q==='alta'); }
    const out=on('EXT')||on('FLY')||on('TURM'), st=$('start'), waiting=st&&!st.hidden&&getComputedStyle(st).display!=='none';
    if(out) uncullAll(); else if((tAcc+=dt)>0.25){ tAcc=0; cull(); }
    if(auto&&!measured&&!waiting&&!out&&!document.hidden){ ft+=dt; if(ft>3){ fr++; if(ft>8){ measured=true; const fps=fr/(ft-3); if(fps<30&&Q==='alta'){ Q='baja'; apply(); toast('Iba a '+Math.round(fps)+' imágenes por segundo: paso a calidad baja (puedes cambiarlo en el menú)'); } } } }
    requestAnimationFrame(tick); }
  apply(); requestAnimationFrame(tick);
  if('serviceWorker' in navigator&&location.protocol==='https:') navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
