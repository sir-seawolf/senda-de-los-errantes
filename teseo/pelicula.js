/* pelicula.js — reproduce los capítulos-aventura (capitulos/cap_NN.json, formato de capitulo.schema.json; plan: sprint 2)
   Los tramos «pelicula» se ven sin jugar: la página pone cámara y personajes con window.SENDA_ESCENA
   { preparar(tramo, cap), tick(dt, t, tramo), salir() }; este módulo pone franjas, subtítulos (texto literal del blog),
   «Saltar» y «Salir», y al terminar marca los hitos con SENDA_AVENTURA. Los tramos «jugables» devuelven el control. */
(function(){
  const css=document.createElement('style'); css.textContent=`#pel{position:fixed;inset:0;z-index:90;display:none;pointer-events:auto}
#pel .bar{position:absolute;left:0;right:0;height:9vh;background:#000}#pel .top{top:0}#pel .bot{bottom:0}
#pel .tit{position:absolute;top:2.2vh;left:16px;font:600 clamp(15px,2.4vw,22px) "Barlow Condensed",Inter,sans-serif;color:#ffb648;letter-spacing:.03em}
#pel .sub{position:absolute;left:50%;bottom:12vh;transform:translateX(-50%);width:min(30em,calc(100% - 32px));text-align:center;text-wrap:balance;font:500 clamp(17px,2.3vw,23px)/1.4 Georgia,"Times New Roman",serif;color:#fff6e6;text-shadow:0 2px 6px #000,0 0 2px #000;opacity:0;transition:opacity .6s}
#pel .sub.largo{width:min(760px,calc(100% - 32px));text-wrap:pretty;font-size:clamp(15px,2.2vw,19px);max-height:46vh;overflow:auto}
#pel .lee{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#pel .ctl,#pel .tit{transition:opacity .35s}#pel.quieto{cursor:none}#pel.quieto .ctl,#pel.quieto .tit{opacity:0}#pel.quieto .ctl,#pel.quieto .ctl button{pointer-events:none}
@media (max-width:640px){#pel .ctl{left:12px;flex-wrap:wrap;justify-content:flex-end;gap:6px}#pel:not(.jug):not(.quieto) .sub{bottom:calc(2vh + 104px)}}
@media (prefers-reduced-motion:reduce){#pel .sub,#pel .ctl,#pel .tit{transition:none}}
#pel .sub.rot{font:italic 600 clamp(13px,1.8vw,16px)/1.4 Inter,sans-serif;color:#ffd890}
#pel .ctl{position:absolute;right:12px;bottom:2vh;display:flex;gap:8px}#pel button{min-height:40px;padding:6px 14px;font:700 14px Inter,sans-serif;border-radius:8px;border:1px solid #ffb648;background:rgba(14,18,22,.85);color:#ffe0a8;cursor:pointer}
#pel button:focus-visible{outline:3px solid #6fd3ff;outline-offset:2px}body.peli .card,body.peli #joy,body.peli #lad,body.peli #avP{display:none!important}
#pel.jug{pointer-events:none}#pel.jug .bar{display:none}#pel .ctl,#pel .pts{pointer-events:auto}#pel.jug .sub{bottom:18vh}#pel .sub{pointer-events:auto;cursor:pointer}#pel .pts .res{font-weight:700;font-size:13px;margin:2px 0 0}#pel .pts .hit{color:#ffd25a;font-size:12px;margin:0 0 4px}
#pel .pts{position:absolute;right:12px;top:12px;width:min(330px,calc(100% - 24px));display:none;flex-direction:column;gap:6px;background:rgba(14,18,22,.9);border:1px solid rgba(255,182,72,.4);border-radius:10px;padding:10px 12px;color:#eef2f4;font:14px/1.35 Inter,sans-serif}
#pel.jug .pts{display:flex}#pel .pts b{font:600 18px "Barlow Condensed",Inter,sans-serif;color:#ffb648}#pel .pts small{color:#9fb0bb}#pel .pts p{margin:2px 0 4px;font-size:13px}
#pel .pts button{text-align:left}#pel .pts button[disabled]{opacity:.55;cursor:default}#pel .pts .ok{color:#8fe39a}#pel .pts .ko{color:#ffb08a}
body.pelij .card,body.pelij #avP{display:none!important}
#pel .eleg{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(420px,calc(100% - 32px));background:rgba(14,18,22,.95);border:1px solid #ffb648;border-radius:12px;padding:16px;display:none;flex-direction:column;gap:8px;color:#eef2f4;font:15px/1.4 Inter,sans-serif;pointer-events:auto}
#pel .eleg b{font:600 22px "Barlow Condensed",Inter,sans-serif;color:#ffb648}#pel .eleg button{text-align:left;min-height:48px}`;
  document.head.appendChild(css);
  const O=document.createElement('div'); O.id='pel'; O.setAttribute('role','region'); O.setAttribute('aria-label','Escena del capítulo');
  O.innerHTML='<div class="bar top"></div><div class="bar bot"></div><div class="tit"></div><div class="sub" aria-hidden="true"></div><div class="lee" aria-live="polite"></div><div class="pts" role="group" aria-label="Tramo jugable"></div><div class="eleg" role="dialog" aria-label="Cómo quieres este capítulo"></div><div class="ctl"><button type="button" data-a="voz" aria-pressed="false">🔊 Leer en voz alta</button><button type="button" data-a="texto" aria-pressed="false" title="Ver el párrafo entero en vez de por partes">Párrafo entero</button><button type="button" data-a="sig" title="Siguiente párrafo (Espacio)">Siguiente ▶</button><button type="button" data-a="saltar" title="Saltar la escena entera">Saltar escena ⏭</button><button type="button" data-a="salir">Salir</button></div>';
  const tit=O.querySelector('.tit'), sub=O.querySelector('.sub'), PTS=O.querySelector('.pts'); let jug=false, hechos={}, comoPeli=false; const ELG=O.querySelector('.eleg');
  let cap=null, i=0, t=0, last=0, raf=0, txt=null, NOMBRES=[];
  /* SUBTÍTULOS: el texto del blog va íntegro, repartido en trozos de dos líneas que se cortan donde respira la frase.
     trocear(texto,max) → trozos que, unidos por un espacio, dan el mismo texto. Elige los cortes de menor coste: punto, punto y coma, raya, coma, conjunción… y nunca, si puede, tras un artículo o una preposición.
     El tiempo del párrafo se reparte según lo que se tarda en leer cada trozo; con voz, manda la voz. «Párrafo entero» lo muestra completo. */
  const LIGA=/^(?:el|la|los|las|un|una|unos|unas|de|del|al|a|en|con|por|para|sin|su|sus|mi|mis|tu|tus|y|e|o|u|que|se|me|te|le|les|lo|nos|no|muy|más|tan|como|entre|sobre|hasta|desde|hacia|era|es|había|ha|he)$/i, NEXO=/^(?:y|e|o|u|ni|que|pero|porque|cuando|mientras|como|donde|aunque|si|para|sin|con|entre|hasta|desde|hacia|por|en|a|de|del)$/i;
  function trocear(s,max){ const w=String(s||'').trim().split(/\s+/), n=w.length, ini=[0]; if(!w[0]) return []; w.forEach((x,i)=>ini.push(ini[i]+x.length+1)); const L=(i,j)=>ini[j]-ini[i]-1; if(L(0,n)<=max) return [w.join(' ')];
    const corte=j=>{ if(j===n) return 0; const a=w[j-1], b=w[j]; return /[.!?…]["»”’)\]]*$/.test(a)?0:/[;:]["»”’)\]]*$/.test(a)?8:/^[—–]/.test(b)||/[—–],?$/.test(a)?10:/,["»”’)\]]*$/.test(a)?14:(NEXO.test(b)?30:55)+(LIGA.test(a)?70:0); };
    const cola=(i,j)=>{ for(let k=j-1;k>i&&L(k,j)<26;k--) if(corte(k)===0) return 60; return 0; }; /* no dejar una frase recién empezada al final del trozo */
    const best=[0], de=[0]; for(let j=1;j<=n;j++){ best[j]=Infinity; const c=corte(j); for(let i=j-1;i>=0;i--){ const l=L(i,j); if(l>max&&i<j-1) break; const h=(max-l)/max, q=best[i]+c+22+h*h*30+(l<18?40:0)+(c>0?cola(i,j):0); if(q<best[j]){ best[j]=q; de[j]=i; } } }
    const r=[]; for(let j=n;j>0;j=de[j]) r.unshift(w.slice(de[j],j).join(' ')); return r; }
  const pesos=T=>T.map(x=>x.length+(/[.!?…]["»”’)]*$/.test(x)?10:/[,;:—–]$/.test(x)?5:2)), MAXSUB=84; let ENTERO=false, TZ=[], TF=[], TO=[], tk=-1, vozK=-1, vozT=0; try{ ENTERO=localStorage.getItem('sendaTexto')==='entero'; }catch(e){}
  function subtitular(tx){ TZ=ENTERO?[tx]:trocear(tx,MAXSUB); const P=pesos(TZ), S=P.reduce((a,b)=>a+b,0); let a=0, o=0; TF=P.map(p=>{ const f=a/S; a+=p; return f; }); TO=TZ.map(x=>{ const q=tx.indexOf(x.split(' ')[0],o); o=q<0?o:q; const r=o; o+=x.length-2; return r; }); tk=-1; vozK=-1; vozT=performance.now(); }
  function pasarSub(){ if(!txt||!TZ.length) return; let k=0; const f=hablando?(vozK>=0?-1:(performance.now()-vozT)/1000*14/Math.max(1,TO[TO.length-1]+TZ[TZ.length-1].length)):(t-txt.en)/txt.dur; if(f<0&&hablando) k=vozK; else while(k+1<TZ.length&&f>=TF[k+1]) k++; if(k>tk){ tk=k; sub.textContent=TZ[k]; } }
  function pintarTexto(){ const b=O.querySelector('[data-a=texto]'); b.setAttribute('aria-pressed',String(ENTERO)); b.textContent=ENTERO?'Por partes':'Párrafo entero'; }
  /* los mandos se retiran a los 3 s de no tocar nada y vuelven al mover, tocar o pulsar una tecla (o al llegar con el tabulador) */
  let quietoT=0; const despierta=()=>{ O.classList.remove('quieto'); clearTimeout(quietoT); quietoT=setTimeout(()=>{ const a=document.activeElement; if(cap&&!jug&&ELG.style.display!=='flex'&&!(a&&O.contains(a)&&a.matches(':focus-visible'))) O.classList.add('quieto'); },3000); };
  ['pointermove','pointerdown','keydown','focusin'].forEach(e=>addEventListener(e,()=>{ if(O.style.display==='block') despierta(); },true));
  // lectura en voz alta (como un audiolibro): la voz del navegador en español; mientras habla, la escena espera
  const SY=window.speechSynthesis||null; let VOZ=false, hablando=false; try{ VOZ=localStorage.getItem('sendaVoz')==='1'; }catch(e){}
  function vozEs(){ const v=SY?SY.getVoices():[]; return v.find(x=>/^es[-_]ES/i.test(x.lang))||v.find(x=>/^es/i.test(x.lang))||null; }
  function decir(tx){ if(!SY||!VOZ) return; SY.cancel(); const u=new SpeechSynthesisUtterance(tx); u.lang='es-ES'; const v=vozEs(); if(v) u.voice=v; u.rate=0.98; hablando=true; baja(true); clearTimeout(decir.to); decir.to=setTimeout(()=>{ hablando=false; baja(false); },(tx.length*0.085+4)*1000); /* por si el navegador no avisa al acabar */ u.onend=u.onerror=()=>{ if(decir.u!==u) return; /* la frase anterior, cortada por esta */ hablando=false; baja(false); clearTimeout(decir.to); }; u.onboundary=e=>{ if(decir.u!==u) return; let k=0; while(k+1<TO.length&&e.charIndex>=TO[k+1]) k++; vozK=k; }; decir.u=u; vozT=performance.now(); vozK=-1; SY.speak(u); }
  function callar(){ if(SY) SY.cancel(); hablando=false; baja(false); }
  const baja=on=>{ if(window.SFX&&SFX.narrar) SFX.narrar(on); }; /* mientras se lee, el ambiente baja */
  function pintarVoz(){ const b=O.querySelector('[data-a=voz]'); if(!b) return; b.hidden=!SY; b.setAttribute('aria-pressed',String(VOZ)); b.textContent=VOZ?'🔊 Leyendo':'🔈 Leer en voz alta'; }
  // nombres de hoy sobre el texto publicado (p. ej. «Pixel» → Robogato), decidido por Miguel; el dato guarda el texto literal
  const nombrar=tx=>NOMBRES.reduce((a,[de,a2])=>a.split(de).join(a2),tx);
  const E=()=>window.SENDA_ESCENA||{};
  function tramo(){ return cap&&cap.tramos[i]; }
  function empezarTramo(){ soltar(); ultimo=null; const tr=tramo(); if(!tr){ terminar(true); return; }
    /* el tramo se rueda en otra página (p. ej. el cap. 4 pasa de la casa a las ruinas y a la finca): se sigue allí desde este tramo */
    const op=E().otraPagina&&E().otraPagina(tr); if(op&&capURL){ try{ sessionStorage.setItem('sendaPeli',JSON.stringify({url:capURL,i,comoPeli,n:cap.capitulo})); }catch(e){} callar(); location.href=op+'#cap'+cap.capitulo+'@'+i; return; }
    try{ localStorage.setItem('sendaPunto',JSON.stringify({n:cap.capitulo,i,url:capURL||'capitulos/cap_'+String(cap.capitulo).padStart(2,'0')+'.json',comoPeli,pagina:location.pathname.split('/').pop()||'nave.html',tramo:tr.titulo||'',t:Date.now()})); }catch(e){} /* registro.js: R.punto */
    t=0; txt=null; PL=null; sub.style.opacity=0;
    tit.textContent='Cap. '+cap.capitulo+' · '+cap.titulo+' — '+(tr.titulo||'');
    jug=tr.tipo==='jugable'&&!comoPeli; despierta(); O.classList.toggle('jug',jug); document.body.classList.toggle('peli',!jug); document.body.classList.toggle('pelij',jug); hechos=memo();
    try{ E().preparar&&E().preparar(tr,cap,{comoPelicula:tr.tipo==='jugable'&&comoPeli}); }catch(e){ console.warn('escena',e); } if(jug) pintarPts(); }
  // tramo jugable: te mueves tú; cada punto de tirada es un botón con tu ficha (aventura.js + reglas.js). El fallo cuesta tiempo o recursos, nunca cambia el canon
  const DIF={muy_facil:'muy fácil',facil:'fácil',normal:'normal',dificil:'difícil',muy_dificil:'muy difícil'};
  /* resultados guardados en la partida (aventura.js): recargar no da otra tirada gratis */
  function memo(){ const A=window.SENDA_AVENTURA; if(!A||!cap) return {}; const P=(A.estado.puntos=A.estado.puntos||{}), k='cap'+cap.capitulo; return (P[k]=P[k]||{}); }
  function puntos(){ const tr=tramo(); return (cap.puntosDeTirada||[]).filter(p=>p.tramo===tr.id); }
  /* resuelto: tirado una vez (su fallo se paga y la historia sigue), o logrado si es obligatorio; los opcionales no hace falta tirarlos */
  const resuelto=p=>{ const h=hechos[p.id]; return !!p.opcional||!!(h&&(h.ok||!p.obligatorio)); };
  function pintarPts(){ const L=puntos(), tr=tramo(), todo=L.every(resuelto), ob=L.some(p=>p.obligatorio);
    PTS.innerHTML='<b>'+esc(tr.titulo||'Tu turno')+'</b><small>Muévete libremente; cuando quieras, tira con tu ficha. Cada tirada se hace una vez: si fallas, pagas lo indicado y la historia sigue con lo que salga.'+(ob?' Lo marcado como imprescindible sí hay que lograrlo: repetir cuesta lo mismo.':'')+'</small>'+L.map(p=>{ const h=hechos[p.id], cerrado=h&&(h.ok||!p.obligatorio);
      const et=(h&&!h.ok&&p.obligatorio?'🎲 Volver a intentarlo: '+esc(p.habilidad):'🎲 '+esc(p.habilidad)+' · '+esc(DIF[p.dificultad]||p.dificultad||'normal'))+(p.obligatorio?' · imprescindible':p.opcional?' · opcional':'');
      return '<button type="button" data-p="'+esc(p.id)+'"'+(cerrado?' disabled':'')+'>'+et+'</button>'+(h?'<p class="res '+(h.ok?'ok':'ko')+'">'+esc(h.res)+'</p><p class="'+(h.ok?'ok':'ko')+'">'+esc(h.txt)+'</p>'+(h.hitos&&h.hitos.length?'<p class="hit">★ '+h.hitos.map(esc).join(' · ★ ')+'</p>':''):''); }).join('')+
      '<button type="button" data-a="seguir"'+(todo?'':' disabled')+'>Continuar ▶</button>'; }
  const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  // el resultado se ve entero: lo que sale contra tu porcentaje, qué consigues y los hitos; un fallo cuesta su tiempo (como mucho unas horas) y se puede repetir
  const RES={critico:'¡Crítico!',exito:'Éxito',fallo:'Fallo',pifia:'Pifia'}, UNI={asaltos:'asaltos',turnos:'turnos',minutos:'min',horas:'h',dias:'días',semanas:'semanas'};
  const costeTx=c=>{ if(!c) return ''; const q=[]; if(c.tiempo) q.push(c.tiempo.cantidad+' '+(UNI[c.tiempo.unidad]||c.tiempo.unidad)); (c.recursos||[]).forEach(x=>q.push(x.cantidad+' '+String(x.recurso).replace(/_/g,' '))); return q.join(' y '); };
  function tirarPunto(id){ const p=puntos().find(q=>q.id===id); if(!p||(hechos[id]&&(hechos[id].ok||!p.obligatorio))) return; const A=window.SENDA_AVENTURA;
    const r=A?A.tirada(p.habilidad,{dificultad:p.dificultad,situacionales:p.situacionales,fijos:p.fijos,fallo:p.fallo}):null; const ok=!!(r&&r.exito), co=r&&!ok?costeTx(r.coste||p.fallo):'';
    const res=r?(ok?'✔ ':'✘ ')+(RES[r.resultado]||(ok?'Éxito':'Fallo'))+': sale '+(r.tiradaTexto||r.tirada)+' contra '+r.efectiva+'%'+(co?' · pasan '+co:''):(ok?'✔ Éxito':'✘ Fallo');
    const hs=[]; if(ok) (cap.hitos||[]).forEach(h=>{ if(h.cuando&&h.cuando.alAcertar===id&&A){ A.hito(h.id,h.texto); hs.push(h.texto||h.id); } });
    hechos[id]={ok,res,hitos:hs,txt:((ok?p.siExito:p.siFallo)||{}).texto||(ok?'Lo consigues.':'No sale a la primera.'),n:((hechos[id]&&hechos[id].n)||0)+1}; if(A&&A.guardar) A.guardar(); pintarPts(); }
  PTS.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b||b.disabled) return; if(b.dataset.p) tirarPunto(b.dataset.p); else if(b.dataset.a==='seguir'){ callar(); finTramo(); } });
  /* hitos al terminar un tramo: los de un tramo de pelicula, solo si se ha visto entero (no al saltarlo); los de un tramo jugable, solo jugandolo y con sus puntos logrados.
     Verlo como pelicula avanza el capitulo, pero no da hitos ni meritos */
  function finTramo(saltado){ const tr=tramo(); const A=window.SENDA_AVENTURA; let vale=!saltado;
    if(tr.tipo==='jugable') vale=!comoPeli&&puntos().every(resuelto);
    if(vale&&A) (cap.hitos||[]).forEach(h=>{ if(h.cuando&&h.cuando.alTerminarTramo===tr.id) A.hito(h.id,h.texto); }); i++; empezarTramo(); }
  /* INTERPRETACIÓN: quién dice cada frase, con qué ánimo y con qué gesto, leído del propio texto («dijo Nadine», «grité», «sonrió»). Si el texto no lo aclara, no se le atribuye a nadie.
     leer(texto, presentes, antes) → {quien, voz (parte que se dice en alto, 0-1), caras:[[quien,emoción,fuerza]], gestos:[[quien,gesto]]} · presentes: claves de las figuras a la vista. El narrador es el Hacedor. */
  const LL=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(), YO=/^(?:(?:me|le|les|lo|la|se|nos|os|no|casi)\s+)*[a-zñ]+(?:é|í)(?=[\s,.;:—–]|$)/i, YO2=/^(?:(?:me|le|les|lo|la|se)\s+)*(?:dije|puse|hice|quise|pude|tuve|traje)\b|\bmi (?:propia )?voz\b/i, EL=/^(?:(?:me|le|les|lo|la|se|nos|os|no|casi)\s+)*[a-zñ]+(?:ó|jo|zo|so)(?=[\s,.;:—–]|$)/i;
  const ANIMO=[[/rabia|furios|furia|escupi|gruñ|ira\b/i,'enfado',0.7],[/sonri|sonre|\bri[óe](?![a-zñáéíóú])|\bre[ií](?![a-zñáéíóú])|risa|brome|divertid/i,'sonrisa',0.75],[/solloz|llor|quebr|triste|suspir|cansad|temblo/i,'tristeza',0.7],[/dolor|mueca|jade/i,'dolor',0.6],[/grit|sobresalt|sorpr|exclam/i,'sorpresa',0.65],[/frunc|adverti|orden[óe]|urgi|tensa?\b|firme/i,'ceno',0.5],[/pregunt|cuestion|dud[óe]/i,'duda',0.4]];
  const animoDe=s=>{ const a=ANIMO.find(q=>q[0].test(s)); return a&&[a[1],a[2]]; }, NIEGA=/\bneg(?:ó|ué|ando) (?:levemente |lentamente )?con la cabeza/i, ASIENTE=/\basint|\basent/i;
  function leer(s,P,antes){ s=String(s||''); const r={quien:null,voz:0,caras:[],gestos:[]}, nom=P.map(k=>[k,LL(k.split('_')[0])]).concat(P.includes('becky')?[['becky','beky']]:[]), hay=P.includes('hacedor');
    const enTexto=t=>{ const q=[]; t.replace(/[A-ZÁÉÍÓÚ][a-záéíóúñ]+/g,(w,i)=>{ const n=nom.find(e=>e[1]===LL(w)); if(n) q.push([n[0],i]); return w; }); return q; };
    if(/^\s*[—–]/.test(s)){ const tr=s.replace(/^\s*[—–]\s*/,'').split(/\s*[—–]\s*/), dice=tr.filter((_,i)=>i%2===0).join(' '), ac=tr.filter((_,i)=>i%2===1), a=(ac[0]||'').trim(); r.voz=Math.max(0.15,dice.length/Math.max(1,s.length));
      const suj=enTexto(a.replace(/\b(?:a|de|con|hacia|para) [A-ZÁÉÍÓÚ][a-záéíóúñ]+/g,m=>/\bvoz de/.test(a)&&/^de /.test(m)?m:m.toLowerCase())), otros=P.filter(k=>k!=='hacedor');
      if(a&&(YO2.test(a)||YO.test(a))) r.quien=hay?'hacedor':null; else if(suj.length) r.quien=suj[0][0]; else if(a&&(EL.test(a)||/^(?:su|la) voz/i.test(a))) r.quien=otros.length===1&&hay?otros[0]:null; else if(!a&&antes&&P.length===2&&P.includes(antes)) r.quien=P.find(k=>k!==antes);
      if(r.quien){ const m=animoDe(ac.join(' '))||(/^¿/.test(dice)?['duda',0.32]:/^¡/.test(dice)?['sorpresa',0.4]:null); if(m) r.caras.push([r.quien,...m]); if(NIEGA.test(ac.join(' '))||/^No\b/.test(dice)) r.gestos.push([r.quien,'negar']); else if(ASIENTE.test(ac.join(' '))||/^(?:Sí|Claro|Exacto|De acuerdo)(?![a-zñáéíóú])/.test(dice)) r.gestos.push([r.quien,'asentir']); }
    } else s.split(/(?<=[.!?…])\s+/).forEach(f=>{ /* narración: solo lo que hace alguien en esa misma frase */ const L=enTexto(f); L.forEach(([k,i],n)=>{ const tz=f.slice(i,L[n+1]?L[n+1][1]:i+70).split(/[,;:]/)[0]; if(/\b(?:sonri|ri)ó(?![a-zñáéíóú])/i.test(tz)) r.caras.push([k,'sonrisa',0.7]); else if(/\bfrunció/i.test(tz)) r.caras.push([k,'ceno',0.6]); else if(/\bsuspiró/i.test(tz)) r.caras.push([k,'tristeza',0.35]); if(/\basintió/i.test(tz)) r.gestos.push([k,'asentir']); else if(NIEGA.test(tz)) r.gestos.push([k,'negar']); });
      if(hay){ if(/^(?:Le )?Sonreí(?![a-zñáéíóú])/.test(f)) r.caras.push(['hacedor','sonrisa',0.7]); if(/^Asentí(?![a-zñáéíóú])/.test(f)) r.gestos.push(['hacedor','asentir']); if(/^Negué con/.test(f)) r.gestos.push(['hacedor','negar']); if(/^Suspiré(?![a-zñáéíóú])/.test(f)) r.caras.push(['hacedor','tristeza',0.35]); } });
    return r; }
  let ACT=null; fetch('capitulos/actuacion.json').then(r=>r.ok?r.json():null).then(j=>ACT=j).catch(()=>{}); /* partitura de los caps. 1-7: narrados en primera persona, el texto no dice quién siente qué */
  let ultimo=null, atentos=[], mira0=[];
  const figuras=()=>{ const F={}; [window.SENDA_FIGURAS,window.__C89&&window.__C89.FIGS,E()&&E().FIGS].forEach(S=>S&&Object.entries(S).forEach(([k,g])=>{ if(g&&g.visible&&g.parent&&g.userData.modelo) F[k]=g; })); return F; };
  const soltar=()=>{ atentos.forEach(clearTimeout); atentos=[]; const C=window.SENDA_ROSTRO, M=window.SENDA_MODELO; mira0.forEach(g=>{ C&&C.escuchar(g,false); M&&M.mirar&&M.mirar(g,null); }); mira0=[]; };
  function interpretar(x){ soltar(); const C=window.SENDA_ROSTRO, M=window.SENDA_MODELO; if(!C||!x||x.voz==='rotulo'||x.voz==='pantalla') return; const F=figuras(), P=Object.keys(F); if(!P.length) return; const r=leer(nombrar(x.texto),P,ultimo), tr=tramo(), pa=ACT&&tr&&ACT[tr.id], nota=pa&&pa[(tr.textos||[]).indexOf(x)];
    if(nota){ const L=nota.filter(q=>F[q[0]]); r.caras=L.map(q=>[q[0],q[1],q[2]]); L.forEach(q=>{ if(q[3]==='habla'){ r.quien=q[0]; r.voz=r.voz||0.9; } else if(q[3]) r.gestos.push([q[0],q[3]]); });
      if(!r.voz&&L.length>1&&M&&M.mirar&&ACT._miran.includes(tr.id)) L.slice(0,2).forEach((q,i)=>{ const o=F[L[1-i][0]], h=o.userData.modelo.m.getObjectByName('Head'); if(h&&o.position.distanceTo(F[q[0]].position)<5) atentos.push(setTimeout(()=>{ mira0.push(F[q[0]]); M.mirar(F[q[0]],h,{max:0.8,vel:1.8+Math.random()}); },300+i*700+Math.random()*600)); }); }
        r.caras.forEach(([k,n,f])=>C.emocion(F[k],n,{fuerza:f,dura:Math.min(6,x.dur*0.8)})); r.gestos.forEach(([k,n])=>C.gesto(F[k],n)); if(!r.voz) return; const q=F[r.quien]; if(!q){ P.forEach(k=>C.callar(F[k])); return; }
    ultimo=r.quien; P.forEach(k=>k!==r.quien&&C.callar(F[k])); C.hablar(q,{texto:nombrar(x.texto).replace(/^\s*[—–]\s*/,'').split(/\s*[—–]\s*/).filter((_,i)=>i%2===0).join(' '),dura:x.dur*r.voz*0.92}); const c=q.userData.modelo.m.getObjectByName('Head'); if(!c) return;
    /* quienes están cerca lo miran y escuchan, cada uno cuando se da cuenta */ const cerca=P.filter(k=>k!==r.quien&&F[k].position.distanceTo(q.position)<4.5); cerca.forEach(k=>atentos.push(setTimeout(()=>{ mira0.push(F[k]); M&&M.mirar&&M.mirar(F[k],c,{max:0.9,vel:2+Math.random()*1.6}); C.escuchar(F[k],true); },150+Math.random()*900)));
    const o=cerca.sort((a,b)=>F[a].position.distanceTo(q.position)-F[b].position.distanceTo(q.position))[0], h=o&&F[o].userData.modelo.m.getObjectByName('Head'); if(h&&M&&M.mirar){ mira0.push(q); M.mirar(q,h,{max:0.8,vel:2.4}); } }
  function frame(now){ raf=requestAnimationFrame(frame); const dt=Math.min(0.1,(now-last)/1000||0); last=now; t+=dt; const tr=tramo(); if(!tr) return;
    try{ E().tick&&E().tick(dt,t,tr); }catch(e){} if(PL&&!jug) moverPlano(dt);
    if(hablando&&txt&&t>=txt.en+txt.dur-0.05){ t-=dt; } /* espera a que termine la frase */
    const x=(tr.textos||[]).find(q=>t>=q.en&&t<q.en+q.dur)||null; if(x!==txt){ txt=x; try{ interpretar(x); }catch(e){ console.warn('interpretación',e); } window.__peliDialogo=!!(x&&/^\s*[—–"“«]/.test(x.texto||'')); if(x&&!jug) encuadre(x.plano,tr); if(x){ const tx=nombrar(x.texto); O.querySelector('.lee').textContent=tx; subtitular(tx); decir(tx); sub.scrollTop=0; sub.className='sub'+(ENTERO?' largo':'')+(x.voz==='rotulo'||x.voz==='pantalla'?' rot':''); sub.style.opacity=1; } else sub.style.opacity=0; }
    pasarSub(); if(!jug&&t>=(tr.duracionS||10)&&!hablando) finTramo(); }
  // siguiente párrafo: adelanta el texto sin saltarse la escena (si era el último, pasa a la escena siguiente)
  function siguiente(){ const tr=tramo(); if(!tr) return; const L=(tr.textos||[]).filter(q=>q.en>t+0.05).sort((a,b)=>a.en-b.en); callar(); if(L.length){ t=L[0].en; } else if(!jug) finTramo(); }
  sub.addEventListener('click',()=>{ if(cap) siguiente(); });
  function cerrar(){ soltar(); PL=null; callar(); cancelAnimationFrame(raf); clearTimeout(quietoT); O.style.display='none'; O.classList.remove('jug','quieto'); jug=false; document.body.classList.remove('peli','pelij'); try{ E().salir&&E().salir(); }catch(e){} }
  function terminar(completo){ const vista=comoPeli||cap&&cap.modo==='pelicula'; comoPeli=false; ELG.style.display='none'; if(completo&&cap) try{ localStorage.removeItem('sendaPunto'); }catch(e){} if(completo&&cap&&window.SENDA_AVENTURA){ const ta=cap.tiempoAventura; try{ const V=(SENDA_AVENTURA.estado.vistos=SENDA_AVENTURA.estado.vistos||[]); if(!V.includes(cap.capitulo)) V.push(cap.capitulo); }catch(e){} if(ta&&ta.cantidad&&!vista) SENDA_AVENTURA.tiempo(Math.round(ta.cantidad*({asaltos:0.1,turnos:1,minutos:1,horas:60,dias:1440,semanas:10080}[ta.unidad]??1))); /* el tiempo base va en su unidad (aventura.tiempo suma minutos) */ try{ SENDA_AVENTURA.estado.capitulo=Math.max(SENDA_AVENTURA.estado.capitulo||1,(cap.siguiente&&cap.siguiente.capitulo)||cap.capitulo); SENDA_AVENTURA.guardar(); }catch(e){} }
    const fin=cap; cerrar(); if(completo&&fin){ try{ E().alTerminar&&E().alTerminar(fin); }catch(e){} } if(completo&&cap&&window.SENDA_AVENTURA) SENDA_AVENTURA.aviso('Fin del capítulo '+cap.capitulo+(cap.siguiente?' · sigue en el '+cap.siguiente.capitulo:'')); cap=null; }
  O.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; if(b.dataset.a==='voz'){ VOZ=!VOZ; try{ localStorage.setItem('sendaVoz',VOZ?'1':'0'); }catch(e){} pintarVoz(); if(!VOZ) callar(); else if(txt) decir(nombrar(txt.texto)); return; } if(b.dataset.a==='texto'){ ENTERO=!ENTERO; try{ localStorage.setItem('sendaTexto',ENTERO?'entero':'partes'); }catch(e){} pintarTexto(); if(txt){ const v=vozT, k=vozK; subtitular(nombrar(txt.texto)); vozT=v; if(!ENTERO&&k>=0) vozK=-1; sub.classList.toggle('largo',ENTERO); } return; } if(b.dataset.a==='sig'){ siguiente(); return; } if(b.dataset.a==='saltar'){ if(jug) return; callar(); finTramo(true); } else if(b.dataset.a==='salir') terminar(false); });
  addEventListener('keydown',e=>{ if(!cap||jug) return; if(e.code==='Escape') terminar(false); if(e.code==='Space'||e.code==='Enter'){ e.preventDefault(); siguiente(); } },true); /* Espacio o Intro: el párrafo siguiente; «Saltar escena», la escena entera */
  let capURL=null;
  function reproducir(c,desde){ if(c.modo==='mixto'&&!c._elegido){ elegir(c); return; } if(c.modo!=='mixto'){ try{ sessionStorage.removeItem('sendaModo'); }catch(_){} } cap=c; i=desde|0; NOMBRES=(c.enPantalla||[]).concat((c.personajes||[]).filter(p=>p.nombreEnCapitulo&&p.nombreEnPantalla).map(p=>[p.nombreEnCapitulo,p.nombreEnPantalla])); /* frases enteras primero, luego nombres sueltos */ pintarVoz(); pintarTexto(); last=performance.now(); O.style.display='block'; document.body.classList.add('peli'); empezarTramo(); cancelAnimationFrame(raf); raf=requestAnimationFrame(frame); }
  // capítulo mixto: verlo (y escucharlo) como película, o jugar sus tramos con tu ficha
  function elegir(c){ let md=null; try{ md=sessionStorage.getItem('sendaModo'); sessionStorage.removeItem('sendaModo'); }catch(_){} /* el launcher ya preguntó «Jugar / Película» */
    if(md==='peli'||md==='jugar'){ comoPeli=md==='peli'; if(comoPeli&&SY&&!VOZ){ VOZ=true; try{ localStorage.setItem('sendaVoz','1'); }catch(_){} } c._elegido=true; reproducir(c); return; }
    O.style.display='block'; document.body.classList.add('peli'); ELG.style.display='flex'; O.querySelector('.ctl').style.display='none';
    ELG.innerHTML='<b>Cap. '+c.capitulo+' · '+esc(c.titulo)+'</b><span>Tiene tramos que se pueden jugar con tu ficha. ¿Cómo lo quieres?</span>'+
      '<button type="button" data-m="peli">🎬 Verlo como película, con voz<br><small>Todo seguido, como un audiolibro con imágenes</small></button>'+
      '<button type="button" data-m="jugar" class="on">🎲 Jugarlo<br><small>Película y, en los tramos jugables, te mueves y tiras con tu ficha</small></button>';
    ELG.onclick=e=>{ const b=e.target.closest('button'); if(!b) return; comoPeli=b.dataset.m==='peli'; if(comoPeli&&SY&&!VOZ){ VOZ=true; try{ localStorage.setItem('sendaVoz','1'); }catch(_){} }
      ELG.style.display='none'; O.querySelector('.ctl').style.display=''; c._elegido=true; reproducir(c); }; }
  // ---- un plano por frase (texto.plano: {tipo, ve:{personaje|objeto|lugar}, quien?, animacion?}): corte de cámara en cada frase.
  //      La página aporta SENDA_ESCENA.diana(ve) → {x,y,z, ry?, cam?:[x,y,z]} (o null: se queda su cámara), .camara(pos,mira) y .anim(quien,anim)
  // Normas mínimas de rodaje (8-12-2026):
  //  1. Plano de situación: la primera frase de cada tramo abre más ancho y se acerca despacio al plano pedido.
  //  2. Eje de acción (180°): todo el tramo se rueda desde el mismo lado del personaje; la cámara no salta al otro lado.
  //  3. Regla de 30°: no se corta a un plano casi igual al anterior (mismo sujeto, menos de 30° de giro, tamaño parecido); se sigue con el que hay.
  //  4. Duración mínima: ningún plano dura menos de 2,5 s.
  //  5. Aire y tercios: los ojos en el tercio de arriba y más aire hacia donde mira o anda que detrás de la nuca.
  //  6. Si el personaje anda, la cámara lo acompaña con el mismo ángulo (suavizado); no se queda clavada viendo cómo se va.
  //  7. Cámara a la altura de los ojos en planos medios y cortos; el general, algo por encima.
  let PL=null, lado=1, ultCorte=-99, trPL=null;
  const DIST={general:4.6,medio:2.3,primer_plano:1.0,detalle:0.65,travelling:3.2,subjetivo:0};
  const ALT={general:1.9,medio:1.55,primer_plano:0,detalle:0.45,travelling:1.6,subjetivo:0};
  const BAJA={general:0.55,medio:0.22,primer_plano:0.06,detalle:0,travelling:0.3}; /* cuánto por debajo de los ojos se apunta: así los ojos quedan en el tercio de arriba */
  function fijar(P,d,ve,per){ P.d0=[d.x,d.y,d.z]; P.ve=ve; P.per=per; P.sh=[0,0,0]; P.mh=[0,0,0]; PL=P; ultCorte=t; E().camara(P.de,P.mira); }
  function encuadre(p,tr,forzar){ const e=E(); if(!p||!e.diana||!e.camara){ PL=null; return; } try{ e.atencion&&e.atencion(p.ve||null,p,tr); }catch(er){} /* la escena puede hacer que los personajes atiendan a lo que enseña el plano */
    const nuevoTr=!!tr&&tr.id!==trPL; if(nuevoTr){ trPL=tr.id; lado=Math.random()<0.5?1:-1; PL=null; }
    const d=e.diana(p.ve||{}); if(p.quien&&p.animacion&&e.anim){ try{ e.anim(p.quien,p.animacion); }catch(_){} } if(!d){ PL=null; return; }
    let tipo=p.tipo||'medio'; const esPer=!!(p.ve&&p.ve.personaje), cara=esPer?(d.alto||1.6)*0.93:0;
    // regla 4: si el plano anterior lleva menos de 2,5 s, no se corta todavía
    if(PL&&!nuevoTr&&!forzar&&t-ultCorte<2.5) return;
    if(d.cam&&!esPer&&(tipo!=='detalle'||d.camDetalle)){ /* camDetalle: la página ya trae su plano de detalle (p. ej. por encima del hombro) */ const m=[d.x,d.y,d.z]; if(PL&&!nuevoTr&&PL.a+''===d.cam+'') return; fijar({de:d.cam.slice(),a:d.cam.slice(),mira:m,tipo},d,p.ve,false); return; }
    if(tipo==='subjetivo'){ const q=e.diana({personaje:p.quien||'hacedor'}); if(q){ const m=[d.x,d.y+cara,d.z], ex=m[0]-q.x, ez=m[2]-q.z, l=Math.hypot(ex,ez)||1; const o=[q.x+ex/l*0.4,q.y+(q.alto||1.7)*0.92,q.z+ez/l*0.4]; fijar({de:o,a:o,mira:m,tipo},q,{personaje:p.quien||'hacedor'},true); return; } /* los ojos, un poco por delante de la cabeza */ }
    // de frente al personaje (ry: hacia −z con ry=0) o desde el lado de la cámara actual
    let vx, vz, fx=0, fz=0; if(esPer&&d.ry!=null){ fx=-Math.sin(d.ry); fz=-Math.cos(d.ry); vx=fx; vz=fz; } else { const c=e.posCamara?e.posCamara():null; vx=c?c[0]-d.x:0.6; vz=c?c[2]-d.z:0.8; const l=Math.hypot(vx,vz)||1; vx/=l; vz/=l; }
    const D=(DIST[tipo]||2.3)+(d.r||0)+(esPer&&p.ve.objeto?0.3:0), h=esPer?cara+(tipo==='primer_plano'?0.02:ALT[tipo]-1.5):ALT[tipo];
    // regla 2: el desplazamiento lateral y los giros para esquivar lo que tapa van siempre hacia el mismo lado (lado)
    const prueba=(a,extra,dd)=>{ dd=dd||D; a*=lado; const c=Math.cos(a), s2=Math.sin(a), ux=vx*c-vz*s2, uz=vx*s2+vz*c; return [d.x+ux*dd+uz*dd*0.3*lado,d.y+Math.max(0.3,h)+(extra||0),d.z+uz*dd-ux*dd*0.3*lado]; };
    // regla 5: apunta un poco por debajo de los ojos y adelanta la mira hacia donde mira el personaje
    const mira=esPer?[d.x+fx*D*0.12,d.y+cara-(BAJA[tipo]||0)*Math.min(1,D/2.3+0.3),d.z+fz*D*0.12]:[d.x,d.y,d.z];
    /* tapado: algo se cruza entre la cámara y lo que mira, o la propia cámara ha quedado dentro de un mueble o un muro (desde dentro, sus caras no se ven
       y el rayo hacia delante no las encuentra: se mira también hacia atrás, desde un poco más adelante) */
    const tapado=q=>{ if(!e.ocluye) return false; if(e.ocluye(q,mira)) return true; const v=mira.map((c,j)=>c-q[j]), l=Math.hypot(...v)||1, f=Math.min(1.5,l*0.6)/l; return e.ocluye(q.map((c,j)=>c+v[j]*f),q.map((c,j)=>c-v[j]/l*0.4)); };
    let pos=prueba(0); if(e.ocluye){ const C=[[0],[0.6],[1.2],[2.0],[-0.5],[0,0.8],[0.6,0.8],[1.2,0.8],[0,1.6],[0,0,0.65],[0.8,0,0.65],[-0.8,0,0.65],[2.6,0,0.65]]; for(const [a,x,c] of C){ const q=prueba(a,x,c&&D*c); if(!tapado(q)){ pos=q; break; } } }
    // regla 3: mismo sujeto, menos de 30° y tamaño parecido → no hay corte
    if(PL&&!nuevoTr&&!forzar&&PL.ve&&JSON.stringify(PL.ve)===JSON.stringify(p.ve||{})&&PL.D){ const ax=PL.a[0]-PL.d0[0], az=PL.a[2]-PL.d0[2], bx=pos[0]-d.x, bz=pos[2]-d.z;
      const ang=Math.acos(Math.max(-1,Math.min(1,(ax*bx+az*bz)/((Math.hypot(ax,az)||1)*(Math.hypot(bx,bz)||1))))), r=D/PL.D; if(ang<0.52&&r>0.7&&r<1.43) return; }
    let de=pos, tp=tipo;
    // regla 1: la primera frase del tramo abre más ancho y se acerca
    if(nuevoTr&&tipo!=='general'&&tipo!=='subjetivo'){ const ab=[3.2,2,1.1].map(x=>prueba(0.25,0.5,D+x)).find(q=>!tapado(q)); if(ab){ de=ab; tp='travelling'; } }
    if(tipo==='travelling'){ de=[2,1.6,1.3].map(x=>[d.x+(pos[0]-d.x)*x,pos[1]+0.2,d.z+(pos[2]-d.z)*x]).find(q=>!tapado(q))||pos; tp='travelling'; } /* si detrás hay pared, el recorrido empieza más cerca */
    const P={de,a:pos,mira,tipo:tp,D,p}; fijar(P,d,p.ve||{},esPer); }
  // cada fotograma: travelling (de → a a lo largo de la frase) y, si el personaje se mueve, la cámara lo acompaña (regla 6)
  function moverPlano(dt){ const e=E(), P=PL; let k=1; if(P.tipo==='travelling'&&txt){ k=Math.min(1,(t-txt.en)/Math.max(1,txt.dur*0.9)); k=k*k*(3-2*k); }
    if(P.per){ const d=e.diana(P.ve); if(d){ const tg=[d.x-P.d0[0],d.y-P.d0[1],d.z-P.d0[2]], f=1-Math.exp(-dt*2.5), g=1-Math.exp(-dt*8); P.sh=P.sh.map((v,j)=>v+(tg[j]-v)*f); P.mh=P.mh.map((v,j)=>v+(tg[j]-v)*g); } }
    const c=P.de.map((v,j)=>v+(P.a[j]-v)*k+P.sh[j]), m=P.mira.map((v,j)=>v+P.mh[j]); e.camara(c,m);
    // si al moverse el personaje algo lo tapa (se mete en otra sala), se vuelve a encuadrar
    if(P.per&&P.p&&e.ocluye&&(P.od=(P.od||0)+dt)>0.2){ /* cinco veces por segundo: es un rayo contra todo el decorado */ const q=P.od; P.od=0; P.oc=(e.ocluye(c,m)?(P.oc||0)+q:0); if(P.oc>0.6&&t-ultCorte>1.5) encuadre(P.p,null,true); } }
  function cargar(url){ return fetch(url,{cache:'no-cache'}).then(r=>{ if(!r.ok) throw new Error(r.status); return r.json(); }); }
  function montar(){ document.body.appendChild(O); }
  // llegada desde otra página a mitad de capítulo: pagina.html#capN@tramo (el resto lo guarda sessionStorage). Empieza cuando la escena ha cargado
  addEventListener('load',()=>{ const m=/^#cap(\d+)@(\d+)$/.exec(location.hash); if(!m) return; let s=null; try{ s=JSON.parse(sessionStorage.getItem('sendaPeli')||'null'); }catch(e){} if(!s||s.n!==+m[1]) return;
    let ya=false; const go=()=>{ if(ya) return; ya=true; capURL=s.url; cargar(s.url).then(c=>{ c._elegido=true; comoPeli=!!s.comoPeli; reproducir(c,+m[2]); }).catch(()=>{}); };
    if(window.SENDA_CARGA&&!SENDA_CARGA.lista()){ addEventListener('senda-cargada',()=>setTimeout(go,400)); setTimeout(go,40000); } else setTimeout(go,1500); });
  let pedido=false; /* algún gancho de la página ya pidió un capítulo */
  /* #capN: red común para abrir un capítulo desde el launcher o el panel en cualquier escenario. Si la página ya lo arrancó
     con su propio gancho (finca, palacio, tierra), o tiene puerta de entrada (#start del Teseo), no hace nada */
  addEventListener('load',()=>{ const m=/^#cap(\d+)$/.exec(location.hash); if(!m) return;
    const go=()=>{ if(pedido||cap||O.style.display==='block') return; const st=document.getElementById('start'); if(st&&getComputedStyle(st).display!=='none') return;
      const c=(window.SENDA_CAPITULOS||[]).find(q=>q.n===+m[1]); if(c){ capURL=c.url; cargar(c.url).then(k=>reproducir(k)).catch(()=>{}); } };
    if(window.SENDA_CARGA&&!SENDA_CARGA.lista()){ addEventListener('senda-cargada',()=>setTimeout(go,3000)); setTimeout(go,45000); } else setTimeout(go,3000); });
  if(document.readyState==='loading') addEventListener('DOMContentLoaded',montar); else montar();
  window.SENDA_PELICULA={reproducir, cargar, jugar:url=>{ pedido=true; capURL=url; return cargar(url).then(c=>reproducir(c)); }, get activo(){ return !!cap; }, _encuadre:encuadre, leer, trocear, get _plano(){ return PL; }};
})();
