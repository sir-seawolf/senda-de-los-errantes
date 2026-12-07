/* pelicula.js — reproduce los capítulos-aventura (capitulos/cap_NN.json, formato de capitulo.schema.json; plan: sprint 2)
   Los tramos «pelicula» se ven sin jugar: la página pone cámara y personajes con window.SENDA_ESCENA
   { preparar(tramo, cap), tick(dt, t, tramo), salir() }; este módulo pone franjas, subtítulos (texto literal del blog),
   «Saltar» y «Salir», y al terminar marca los hitos con SENDA_AVENTURA. Los tramos «jugables» devuelven el control. */
(function(){
  const css=document.createElement('style'); css.textContent=`#pel{position:fixed;inset:0;z-index:90;display:none;pointer-events:auto}
#pel .bar{position:absolute;left:0;right:0;height:9vh;background:#000}#pel .top{top:0}#pel .bot{bottom:0}
#pel .tit{position:absolute;top:2.2vh;left:16px;font:600 clamp(15px,2.4vw,22px) "Barlow Condensed",Inter,sans-serif;color:#ffb648;letter-spacing:.03em}
#pel .sub{position:absolute;left:50%;bottom:12vh;transform:translateX(-50%);width:min(760px,calc(100% - 32px));text-align:center;font:500 clamp(15px,2.2vw,19px)/1.45 Georgia,"Times New Roman",serif;color:#fff6e6;text-shadow:0 2px 6px #000,0 0 2px #000;opacity:0;transition:opacity .6s}
#pel .sub.rot{font:italic 600 clamp(13px,1.8vw,16px)/1.4 Inter,sans-serif;color:#ffd890}
#pel .ctl{position:absolute;right:12px;bottom:2vh;display:flex;gap:8px}#pel button{min-height:40px;padding:6px 14px;font:700 14px Inter,sans-serif;border-radius:8px;border:1px solid #ffb648;background:rgba(14,18,22,.85);color:#ffe0a8;cursor:pointer}
#pel button:focus-visible{outline:3px solid #6fd3ff;outline-offset:2px}body.peli .card,body.peli #joy,body.peli #lad,body.peli #avP{display:none!important}`;
  document.head.appendChild(css);
  const O=document.createElement('div'); O.id='pel'; O.setAttribute('role','region'); O.setAttribute('aria-label','Escena del capítulo');
  O.innerHTML='<div class="bar top"></div><div class="bar bot"></div><div class="tit"></div><div class="sub" aria-live="polite"></div><div class="ctl"><button type="button" data-a="saltar">Saltar ⏭</button><button type="button" data-a="salir">Salir</button></div>';
  const tit=O.querySelector('.tit'), sub=O.querySelector('.sub');
  let cap=null, i=0, t=0, last=0, raf=0, txt=null;
  const E=()=>window.SENDA_ESCENA||{};
  function tramo(){ return cap&&cap.tramos[i]; }
  function empezarTramo(){ const tr=tramo(); if(!tr){ terminar(true); return; } t=0; txt=null; sub.style.opacity=0;
    tit.textContent='Cap. '+cap.capitulo+' · '+cap.titulo+' — '+(tr.titulo||'');
    if(tr.tipo!=='pelicula'){ cerrar(); return; } try{ E().preparar&&E().preparar(tr,cap); }catch(e){ console.warn('escena',e); } }
  function finTramo(){ const tr=tramo(); (cap.hitos||[]).forEach(h=>{ if(h.cuando&&h.cuando.alTerminarTramo===tr.id&&window.SENDA_AVENTURA) SENDA_AVENTURA.hito(h.id,h.texto); }); i++; empezarTramo(); }
  function frame(now){ raf=requestAnimationFrame(frame); const dt=Math.min(0.1,(now-last)/1000||0); last=now; t+=dt; const tr=tramo(); if(!tr) return;
    try{ E().tick&&E().tick(dt,t,tr); }catch(e){}
    const x=(tr.textos||[]).find(q=>t>=q.en&&t<q.en+q.dur)||null; if(x!==txt){ txt=x; if(x){ sub.textContent=x.texto; sub.className='sub'+(x.voz==='rotulo'||x.voz==='pantalla'?' rot':''); sub.style.opacity=1; } else sub.style.opacity=0; }
    if(t>=(tr.duracionS||10)) finTramo(); }
  function cerrar(){ cancelAnimationFrame(raf); O.style.display='none'; document.body.classList.remove('peli'); try{ E().salir&&E().salir(); }catch(e){} }
  function terminar(completo){ if(completo&&cap&&window.SENDA_AVENTURA){ const ta=cap.tiempoAventura; if(ta&&ta.cantidad) SENDA_AVENTURA.tiempo(ta.cantidad); try{ SENDA_AVENTURA.estado.capitulo=Math.max(SENDA_AVENTURA.estado.capitulo||1,(cap.siguiente&&cap.siguiente.capitulo)||cap.capitulo); SENDA_AVENTURA.guardar(); }catch(e){} }
    cerrar(); if(completo&&cap&&window.SENDA_AVENTURA) SENDA_AVENTURA.aviso('Fin del capítulo '+cap.capitulo+(cap.siguiente?' · sigue en el '+cap.siguiente.capitulo:'')); cap=null; }
  O.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; if(b.dataset.a==='saltar') finTramo(); else terminar(false); });
  addEventListener('keydown',e=>{ if(!cap) return; if(e.code==='Escape') terminar(false); if(e.code==='Space'||e.code==='Enter'){ e.preventDefault(); finTramo(); } },true);
  function reproducir(c){ cap=c; i=0; last=performance.now(); O.style.display='block'; document.body.classList.add('peli'); empezarTramo(); cancelAnimationFrame(raf); raf=requestAnimationFrame(frame); }
  function cargar(url){ return fetch(url,{cache:'no-cache'}).then(r=>{ if(!r.ok) throw new Error(r.status); return r.json(); }); }
  function montar(){ document.body.appendChild(O); }
  if(document.readyState==='loading') addEventListener('DOMContentLoaded',montar); else montar();
  window.SENDA_PELICULA={reproducir, cargar, jugar:url=>cargar(url).then(reproducir), get activo(){ return !!cap; }};
})();
