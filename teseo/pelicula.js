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
#pel button:focus-visible{outline:3px solid #6fd3ff;outline-offset:2px}body.peli .card,body.peli #joy,body.peli #lad,body.peli #avP{display:none!important}
#pel.jug{pointer-events:none}#pel.jug .bar{display:none}#pel .ctl,#pel .pts{pointer-events:auto}#pel.jug .sub{bottom:18vh}
#pel .pts{position:absolute;right:12px;top:12px;width:min(330px,calc(100% - 24px));display:none;flex-direction:column;gap:6px;background:rgba(14,18,22,.9);border:1px solid rgba(255,182,72,.4);border-radius:10px;padding:10px 12px;color:#eef2f4;font:14px/1.35 Inter,sans-serif}
#pel.jug .pts{display:flex}#pel .pts b{font:600 18px "Barlow Condensed",Inter,sans-serif;color:#ffb648}#pel .pts small{color:#9fb0bb}#pel .pts p{margin:2px 0 4px;font-size:13px}
#pel .pts button{text-align:left}#pel .pts button[disabled]{opacity:.55;cursor:default}#pel .pts .ok{color:#8fe39a}#pel .pts .ko{color:#ffb08a}
body.pelij .card,body.pelij #avP{display:none!important}
#pel .eleg{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(420px,calc(100% - 32px));background:rgba(14,18,22,.95);border:1px solid #ffb648;border-radius:12px;padding:16px;display:none;flex-direction:column;gap:8px;color:#eef2f4;font:15px/1.4 Inter,sans-serif;pointer-events:auto}
#pel .eleg b{font:600 22px "Barlow Condensed",Inter,sans-serif;color:#ffb648}#pel .eleg button{text-align:left;min-height:48px}`;
  document.head.appendChild(css);
  const O=document.createElement('div'); O.id='pel'; O.setAttribute('role','region'); O.setAttribute('aria-label','Escena del capítulo');
  O.innerHTML='<div class="bar top"></div><div class="bar bot"></div><div class="tit"></div><div class="sub" aria-live="polite"></div><div class="pts" role="group" aria-label="Tramo jugable"></div><div class="eleg" role="dialog" aria-label="Cómo quieres este capítulo"></div><div class="ctl"><button type="button" data-a="voz" aria-pressed="false">🔊 Leer en voz alta</button><button type="button" data-a="saltar">Saltar ⏭</button><button type="button" data-a="salir">Salir</button></div>';
  const tit=O.querySelector('.tit'), sub=O.querySelector('.sub'), PTS=O.querySelector('.pts'); let jug=false, hechos={}, comoPeli=false; const ELG=O.querySelector('.eleg');
  let cap=null, i=0, t=0, last=0, raf=0, txt=null, NOMBRES=[];
  // lectura en voz alta (como un audiolibro): la voz del navegador en español; mientras habla, la escena espera
  const SY=window.speechSynthesis||null; let VOZ=false, hablando=false; try{ VOZ=localStorage.getItem('sendaVoz')==='1'; }catch(e){}
  function vozEs(){ const v=SY?SY.getVoices():[]; return v.find(x=>/^es[-_]ES/i.test(x.lang))||v.find(x=>/^es/i.test(x.lang))||null; }
  function decir(tx){ if(!SY||!VOZ) return; SY.cancel(); const u=new SpeechSynthesisUtterance(tx); u.lang='es-ES'; const v=vozEs(); if(v) u.voice=v; u.rate=0.98; hablando=true; clearTimeout(decir.to); decir.to=setTimeout(()=>{ hablando=false; },(tx.length*0.085+4)*1000); /* por si el navegador no avisa al acabar */ u.onend=u.onerror=()=>{ hablando=false; clearTimeout(decir.to); }; SY.speak(u); }
  function callar(){ if(SY) SY.cancel(); hablando=false; }
  function pintarVoz(){ const b=O.querySelector('[data-a=voz]'); if(!b) return; b.hidden=!SY; b.setAttribute('aria-pressed',String(VOZ)); b.textContent=VOZ?'🔊 Leyendo':'🔈 Leer en voz alta'; }
  // nombres de hoy sobre el texto publicado (p. ej. «Pixel» → Robogato), decidido por Miguel; el dato guarda el texto literal
  const nombrar=tx=>NOMBRES.reduce((a,[de,a2])=>a.split(de).join(a2),tx);
  const E=()=>window.SENDA_ESCENA||{};
  function tramo(){ return cap&&cap.tramos[i]; }
  function empezarTramo(){ const tr=tramo(); if(!tr){ terminar(true); return; } t=0; txt=null; PL=null; sub.style.opacity=0;
    tit.textContent='Cap. '+cap.capitulo+' · '+cap.titulo+' — '+(tr.titulo||'');
    jug=tr.tipo==='jugable'&&!comoPeli; O.classList.toggle('jug',jug); document.body.classList.toggle('peli',!jug); document.body.classList.toggle('pelij',jug); hechos={};
    try{ E().preparar&&E().preparar(tr,cap,{comoPelicula:tr.tipo==='jugable'&&comoPeli}); }catch(e){ console.warn('escena',e); } if(jug) pintarPts(); }
  // tramo jugable: te mueves tú; cada punto de tirada es un botón con tu ficha (aventura.js + reglas.js). El fallo cuesta tiempo o recursos, nunca cambia el canon
  const DIF={muy_facil:'muy fácil',facil:'fácil',normal:'normal',dificil:'difícil',muy_dificil:'muy difícil'};
  function puntos(){ const tr=tramo(); return (cap.puntosDeTirada||[]).filter(p=>p.tramo===tr.id); }
  function pintarPts(){ const L=puntos(), tr=tramo(), todo=L.every(p=>hechos[p.id]);
    PTS.innerHTML='<b>'+esc(tr.titulo||'Tu turno')+'</b><small>Muévete libremente; cuando quieras, tira con tu ficha.</small>'+L.map(p=>{ const h=hechos[p.id];
      return '<button type="button" data-p="'+esc(p.id)+'"'+(h?' disabled':'')+'>🎲 '+esc(p.habilidad)+' · '+esc(DIF[p.dificultad]||p.dificultad||'normal')+'</button>'+(h?'<p class="'+(h.ok?'ok':'ko')+'">'+esc(h.txt)+'</p>':''); }).join('')+
      '<button type="button" data-a="seguir"'+(todo?'':' disabled')+'>Continuar ▶</button>'; }
  const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function tirarPunto(id){ const p=puntos().find(q=>q.id===id); if(!p||hechos[id]) return; const A=window.SENDA_AVENTURA;
    const r=A?A.tirada(p.habilidad,{dificultad:p.dificultad,situacionales:p.situacionales,fijos:p.fijos,fallo:p.fallo}):null; const ok=!!(r&&r.exito);
    hechos[id]={ok,txt:((ok?p.siExito:p.siFallo)||{}).texto||(ok?'Lo consigues.':'No sale a la primera.')};
    if(ok) (cap.hitos||[]).forEach(h=>{ if(h.cuando&&h.cuando.alAcertar===id&&A) A.hito(h.id,h.texto); }); pintarPts(); }
  PTS.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b||b.disabled) return; if(b.dataset.p) tirarPunto(b.dataset.p); else if(b.dataset.a==='seguir'){ callar(); finTramo(); } });
  function finTramo(){ const tr=tramo(); const ps=comoPeli?(cap.puntosDeTirada||[]).filter(p=>p.tramo===tr.id).map(p=>p.id):[]; (cap.hitos||[]).forEach(h=>{ if(h.cuando&&(h.cuando.alTerminarTramo===tr.id||ps.includes(h.cuando.alAcertar))&&window.SENDA_AVENTURA) SENDA_AVENTURA.hito(h.id,h.texto); }); i++; empezarTramo(); }
  function frame(now){ raf=requestAnimationFrame(frame); const dt=Math.min(0.1,(now-last)/1000||0); last=now; t+=dt; const tr=tramo(); if(!tr) return;
    try{ E().tick&&E().tick(dt,t,tr); }catch(e){} if(PL&&!jug){ if(PL.tipo==='travelling') moverPlano(); else E().camara(PL.a,PL.mira); }
    if(hablando&&txt&&t>=txt.en+txt.dur-0.05){ t-=dt; } /* espera a que termine la frase */
    const x=(tr.textos||[]).find(q=>t>=q.en&&t<q.en+q.dur)||null; if(x!==txt){ txt=x; if(x&&!jug) encuadre(x.plano); if(x){ const tx=nombrar(x.texto); sub.textContent=tx; decir(tx); sub.className='sub'+(x.voz==='rotulo'||x.voz==='pantalla'?' rot':''); sub.style.opacity=1; } else sub.style.opacity=0; }
    if(!jug&&t>=(tr.duracionS||10)&&!hablando) finTramo(); }
  function cerrar(){ PL=null; callar(); cancelAnimationFrame(raf); O.style.display='none'; O.classList.remove('jug'); jug=false; document.body.classList.remove('peli','pelij'); try{ E().salir&&E().salir(); }catch(e){} }
  function terminar(completo){ comoPeli=false; ELG.style.display='none'; if(completo&&cap&&window.SENDA_AVENTURA){ const ta=cap.tiempoAventura; if(ta&&ta.cantidad) SENDA_AVENTURA.tiempo(ta.cantidad); try{ SENDA_AVENTURA.estado.capitulo=Math.max(SENDA_AVENTURA.estado.capitulo||1,(cap.siguiente&&cap.siguiente.capitulo)||cap.capitulo); SENDA_AVENTURA.guardar(); }catch(e){} }
    const fin=cap; cerrar(); if(completo&&fin){ try{ E().alTerminar&&E().alTerminar(fin); }catch(e){} } if(completo&&cap&&window.SENDA_AVENTURA) SENDA_AVENTURA.aviso('Fin del capítulo '+cap.capitulo+(cap.siguiente?' · sigue en el '+cap.siguiente.capitulo:'')); cap=null; }
  O.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; if(b.dataset.a==='voz'){ VOZ=!VOZ; try{ localStorage.setItem('sendaVoz',VOZ?'1':'0'); }catch(e){} pintarVoz(); if(!VOZ) callar(); else if(txt) decir(nombrar(txt.texto)); return; } if(b.dataset.a==='saltar'){ if(jug) return; callar(); finTramo(); } else if(b.dataset.a==='salir') terminar(false); });
  addEventListener('keydown',e=>{ if(!cap||jug) return; if(e.code==='Escape') terminar(false); if(e.code==='Space'||e.code==='Enter'){ e.preventDefault(); callar(); finTramo(); } },true);
  function reproducir(c){ if(c.modo==='mixto'&&!c._elegido){ elegir(c); return; } cap=c; i=0; NOMBRES=(c.enPantalla||[]).concat((c.personajes||[]).filter(p=>p.nombreEnCapitulo&&p.nombreEnPantalla).map(p=>[p.nombreEnCapitulo,p.nombreEnPantalla])); /* frases enteras primero, luego nombres sueltos */ pintarVoz(); last=performance.now(); O.style.display='block'; document.body.classList.add('peli'); empezarTramo(); cancelAnimationFrame(raf); raf=requestAnimationFrame(frame); }
  // capítulo mixto: verlo (y escucharlo) como película, o jugar sus tramos con tu ficha
  function elegir(c){ O.style.display='block'; document.body.classList.add('peli'); ELG.style.display='flex'; O.querySelector('.ctl').style.display='none';
    ELG.innerHTML='<b>Cap. '+c.capitulo+' · '+esc(c.titulo)+'</b><span>Tiene tramos que se pueden jugar con tu ficha. ¿Cómo lo quieres?</span>'+
      '<button type="button" data-m="peli">🎬 Verlo como película, con voz<br><small>Todo seguido, como un audiolibro con imágenes</small></button>'+
      '<button type="button" data-m="jugar" class="on">🎲 Jugarlo<br><small>Película y, en los tramos jugables, te mueves y tiras con tu ficha</small></button>';
    ELG.onclick=e=>{ const b=e.target.closest('button'); if(!b) return; comoPeli=b.dataset.m==='peli'; if(comoPeli&&SY&&!VOZ){ VOZ=true; try{ localStorage.setItem('sendaVoz','1'); }catch(_){} }
      ELG.style.display='none'; O.querySelector('.ctl').style.display=''; c._elegido=true; reproducir(c); }; }
  // ---- un plano por frase (texto.plano: {tipo, ve:{personaje|objeto|lugar}, quien?, animacion?}): corte de cámara en cada frase.
  //      La página aporta SENDA_ESCENA.diana(ve) → {x,y,z, ry?, cam?:[x,y,z]} (o null: se queda su cámara), .camara(pos,mira) y .anim(quien,anim)
  let PL=null;
  const DIST={general:4.6,medio:2.3,primer_plano:1.0,detalle:0.65,travelling:3.2,subjetivo:0};
  const ALT={general:1.9,medio:1.55,primer_plano:0,detalle:0.45,travelling:1.6,subjetivo:0};
  function encuadre(p){ const e=E(); if(!p||!e.diana||!e.camara){ PL=null; return; } const d=e.diana(p.ve||{}); if(p.quien&&p.animacion&&e.anim){ try{ e.anim(p.quien,p.animacion); }catch(_){} } if(!d){ PL=null; return; }
    const tipo=p.tipo||'medio', esPer=!!(p.ve&&p.ve.personaje), cara=esPer?(d.alto||1.6)*0.93:0, mira=[d.x,d.y+(esPer?cara:0),d.z];
    if(d.cam&&!esPer&&tipo!=='detalle'){ PL={de:d.cam.slice(),a:d.cam.slice(),mira,tipo}; e.camara(PL.de,mira); return; }
    if(tipo==='subjetivo'){ const q=e.diana({personaje:p.quien||'hacedor'}); if(q){ const ex=mira[0]-q.x, ez=mira[2]-q.z, l=Math.hypot(ex,ez)||1; const o=[q.x+ex/l*0.4,q.y+(q.alto||1.7)*0.92,q.z+ez/l*0.4]; PL={de:o,a:o,mira,tipo}; e.camara(o,mira); return; } /* los ojos, un poco por delante de la cabeza */ }
    // de frente al personaje (ry: hacia −z con ry=0) o desde el lado de la cámara actual
    let vx, vz; if(esPer&&d.ry!=null){ vx=-Math.sin(d.ry); vz=-Math.cos(d.ry); } else { const c=e.posCamara?e.posCamara():null; vx=c?c[0]-d.x:0.6; vz=c?c[2]-d.z:0.8; const l=Math.hypot(vx,vz)||1; vx/=l; vz/=l; }
    const D=(DIST[tipo]||2.3)+(d.r||0)+(esPer&&p.ve.objeto?0.3:0), h=esPer?cara+(tipo==='primer_plano'?0.02:ALT[tipo]-1.5):ALT[tipo];
    // si algo tapa (una maceta, una columna), se prueba girando alrededor y, al final, desde más arriba
    const prueba=(a,extra)=>{ const c=Math.cos(a), s2=Math.sin(a), ux=vx*c-vz*s2, uz=vx*s2+vz*c; return [d.x+ux*D+uz*D*0.25,d.y+Math.max(0.3,h)+(extra||0),d.z+uz*D-ux*D*0.25]; };
    let pos=prueba(0); if(e.ocluye){ const C=[[0],[0.6],[-0.6],[1.2],[-1.2],[2.0],[-2.0],[0,0.8],[0.6,0.8],[-0.6,0.8],[0,1.6]]; for(const [a,x] of C){ const q=prueba(a,x); if(!e.ocluye(q,mira)){ pos=q; break; } } }
    if(tipo==='travelling'){ const de=[d.x+vx*D*2,pos[1]+0.2,d.z+vz*D*2]; PL={de,a:pos,mira,tipo}; e.camara(de,mira); return; }
    PL={de:pos,a:pos,mira,tipo}; e.camara(pos,mira); }
  function moverPlano(){ if(!PL||PL.tipo!=='travelling'||!txt) return; const k=Math.min(1,(t-txt.en)/Math.max(1,txt.dur)); E().camara(PL.de.map((v,j)=>v+(PL.a[j]-v)*k),PL.mira); }
  function cargar(url){ return fetch(url,{cache:'no-cache'}).then(r=>{ if(!r.ok) throw new Error(r.status); return r.json(); }); }
  function montar(){ document.body.appendChild(O); }
  if(document.readyState==='loading') addEventListener('DOMContentLoaded',montar); else montar();
  window.SENDA_PELICULA={reproducir, cargar, jugar:url=>cargar(url).then(reproducir), get activo(){ return !!cap; }, _encuadre:encuadre};
})();
