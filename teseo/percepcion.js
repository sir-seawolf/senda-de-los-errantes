/* percepcion.js — sucesos del entorno, quién los percibe y cómo reacciona cada cual (interno, no es contrato).
   No es otro motor: el suceso viaja por «senda:evento», el golpe lo da fisica.js («senda:impacto»), suena por sfx.js, lo ejecutan vida.js, los corros de la gala
   y la rutina de Luis, y lo que cada uno sabe se guarda con npcKnowledge (K1–K3). Aquí solo está lo que los une.

   SENDA_SUCESOS.emitir({tipo, pos:[x,y,z], fuerza:1, autor:'jugador', sonido:['boom',{…}], lugar:'mercado'})
     tipo: una clave de TIPOS. Un mismo suceso suena y se percibe desde el mismo punto y por el mismo camino.
     megafonia:true — se oye igual en todas las salas (la alarma de la nave).
     autor: solo llega a saberlo quien tenga a la vista a la vez el suceso y a su autor (autorPos; si falta, el mismo punto). Oír un disparo no dice quién ha disparado.
   SENDA_SUCESOS.mapa({sector:(x,y,z)=>id, puertas:[{a,b,x,y,z,paso:()=>0..1}], ruido:(x,y,z)=>0..1, habito:{golpe:0.4}, lugar:'mercado'}) — lo declara cada página
   SENDA_SUCESOS.camino(de,a) → {ruta (m), trans 0..1, corte (Hz), por:[x,y,z] (de dónde parece venir), recto}
   SENDA_SUCESOS.poblacion({id, gente:()=>[{id,x,y,z,ry,oficio,edad,atento 0..1,fijo,solo:[reacciones admitidas],ref}], reaccionar:(ref,decision,suceso)=>{}})
   SENDA_SUCESOS.testigos(id) → qué sabe cada persona de un suceso        SENDA_SUCESOS.calma() → 1 tranquilo … 0 recién asustados (el murmullo de la gente la sigue)
   Los números son de presentación: no son reglas del manual ni hacen tiradas. */
(function(raiz,f){ const M=f(); if(typeof module==='object'&&module.exports) module.exports=M; else { raiz.SENDA_SUCESOS=M; M.enlazar(raiz); } })(typeof window!=='undefined'?window:this,function(){
  'use strict';
  /* oido: metros a los que se distingue en silencio y campo abierto · vista: metros a los que llama la atención · peso: cuánto importa (0–1) · dura: s que sigue ocurriendo */
  const TIPOS={
    paso:     {clase:'cotidiano',oido:7,  vista:0,  peso:0.1, dura:0.2},   // andando; correr suena más y agachado, casi nada (fuerza)
    golpe:    {clase:'cotidiano',oido:13, vista:7,  peso:0.24,dura:0.3},
    rotura:   {clase:'cotidiano',oido:20, vista:9,  peso:0.36,dura:0.6},
    impacto:  {clase:'cotidiano',oido:32, vista:14, peso:0.46,dura:0.6},   // algo pesado
    averia:   {clase:'tecnico',  oido:9,  vista:12, peso:0.42,dura:4},
    alarma:   {clase:'aviso',    oido:55, vista:0,  peso:0.62,dura:6},
    grito:    {clase:'aviso',    oido:38, vista:18, peso:0.5, dura:1.2},
    disparo:  {clase:'amenaza',  oido:400,vista:45, peso:0.9, dura:0.4},
    explosion:{clase:'amenaza',  oido:1200,vista:90, peso:1,   dura:1.2} };
  /* costumbre por oficio: 1 = ni levanta la vista. valor: aguanta el miedo · curio: se acerca a mirar · deber: le toca actuar · apego: no abandona su puesto */
  const OFICIOS={
    civil:    {valor:0.35,curio:0.5, deber:0.08,apego:0,  habito:{}},
    obrero:   {valor:0.5, curio:0.35,deber:0.15,apego:0,  habito:{golpe:0.7,impacto:0.55,averia:0.4,alarma:0.2}},
    tecnico:  {valor:0.45,curio:0.45,deber:0.3, apego:0,  habito:{golpe:0.5,impacto:0.4},experto:['averia','alarma']},
    sanitario:{valor:0.55,curio:0.35,deber:0.6, apego:0,  habito:{grito:0.2},experto:['grito']},
    maquina:  {valor:1,   curio:0,   deber:0,   apego:0,  habito:{golpe:0.7,rotura:0.4,grito:0.6,alarma:0.3}}, // un PD: mira y sigue; ni miedo ni curiosidad
    puestero: {valor:0.4, curio:0.35,deber:0.15,apego:0.8,habito:{golpe:0.75,rotura:0.3,impacto:0.35}},
    tendero:  {valor:0.4, curio:0.35,deber:0.15,apego:0.8,habito:{golpe:0.6,rotura:0.25,impacto:0.3}},
    camarero: {valor:0.45,curio:0.3, deber:0.3, apego:0.8,habito:{golpe:0.85,rotura:0.55,impacto:0.3}},
    seguridad:{valor:0.85,curio:0.3, deber:0.95,apego:0.2,habito:{golpe:0.5},experto:['disparo','explosion','alarma','grito']},
    policia:  {valor:0.85,curio:0.35,deber:1,   apego:0,  habito:{golpe:0.5},experto:['disparo','explosion','alarma','grito']} };
  const REACCIONES=['mirar','sobresalto','observar','investigar','huir','protegerse','pedir_ayuda','intervenir'];
  const lim=(v,a,b)=>v<a?a:v>b?b:v, dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

  // ---------- 1. el camino: por el aire, por las puertas o a través de la pared ----------
  const PARED={trans:0.07,corte:380}, CERRADA={trans:0.24,corte:620}, ABIERTA={trans:0.94,corte:8000}, LIBRE=20000;
  let MAPA={};
  function mapa(m){ if(m) MAPA=m; return MAPA; }
  const sector=(p,M)=>M.sector?M.sector(p[0],p[1],p[2]):null;
  /* la rendija cuenta: con la hoja a medias ya pasa casi todo */
  const hoja=k=>{ k=Math.sqrt(lim(k,0,1)); return {trans:CERRADA.trans+(ABIERTA.trans-CERRADA.trans)*k,corte:CERRADA.corte*Math.pow(ABIERTA.corte/CERRADA.corte,k)}; };
  function camino(de,a,M){ M=M||MAPA; const A=sector(de,M), B=sector(a,M), d=dist(de,a); if(A===B) return {ruta:d,trans:1,corte:LIBRE,por:de,recto:true};
    let mejor={ruta:d,trans:PARED.trans,corte:PARED.corte,por:de,recto:false}; const vale=c=>c.trans/(1+c.ruta*0.12);
    /* el mejor camino por las puertas: pocas salas, así que se recorre a lo ancho guardando el mejor de cada una */
    const P=M.puertas||[], V=new Map([[A,{ruta:0,trans:1,corte:LIBRE,en:de,recto:true,por:de}]]), Q=[A]; let n=0;
    while(Q.length&&n++<400){ const s=Q.shift(), c=V.get(s); for(const p of P){ const o=p.a===s?p.b:p.b===s?p.a:undefined; if(o===undefined) continue; const k=p.paso?p.paso():1, h=hoja(k), q=[p.x,p.y==null?1.2:p.y,p.z], e={ruta:c.ruta+dist(c.en,q),trans:c.trans*h.trans,corte:Math.min(c.corte,h.corte),en:q,por:q,pasos:(c.pasos||0)+1,k};
        const v=V.get(o); if(!v||vale(e)>vale(v)+1e-6){ V.set(o,e); Q.push(o); } } }
    const f=V.get(B); if(f){ const e={ruta:f.ruta+dist(f.en,a),trans:f.trans,corte:f.corte,por:f.por,recto:false}; if(vale(e)>vale(mejor)) mejor=e; }
    /* a la vista por un solo hueco abierto: suena donde está, no en el marco */
    if(f&&f.pasos===1&&f.k>0.5&&alHilo(de,a,f.en)){ mejor=Object.assign({},mejor,{por:de,recto:true}); } return mejor; }
  /* ¿la línea de a a b pasa por el hueco q? (0,8 m) */
  function alHilo(a,b,q){ const x=b[0]-a[0], z=b[2]-a[2], L=x*x+z*z; if(L<1e-6) return true; const t=lim(((q[0]-a[0])*x+(q[2]-a[2])*z)/L,0,1); return Math.hypot(a[0]+x*t-q[0],a[2]+z*t-q[2])<0.8; }
  /* 0..1: cuánto llega. Cae deprisa cerca y despacio lejos, como el oído */
  const nivel=(alcance,c)=>c.ruta>=alcance?0:(1-Math.log(1+c.ruta)/Math.log(1+alcance))*Math.pow(c.trans,0.45);

  // ---------- 2. lo que percibe cada uno ----------
  /* quien mira hacia −Z con ry=0. De frente (±65°) ve a distancia completa; de reojo (hasta 105°), a menos de la mitad */
  function ve(p,q,alcance,recto){ if(!alcance||!recto) return false; const dx=q[0]-p.x, dz=q[2]-p.z, d=Math.hypot(dx,dz); if(d>alcance) return false; if(d<0.6) return true; let a=Math.atan2(-dx,-dz)-(p.ry||0); a=Math.abs(Math.atan2(Math.sin(a),Math.cos(a))); return a<1.13||(a<1.83&&d<alcance*0.45); }
  function percibir(p,s,M){ M=M||MAPA; const T=TIPOS[s.tipo], cabeza=[p.x,(p.y||0)+1.5,p.z], c=s.megafonia?{ruta:4,trans:1,corte:6000,por:s.pos,recto:false}:camino(s.pos,cabeza,M), F=s.fuerza==null?1:s.fuerza, at=p.atento==null?1:p.atento;
    const fondo=lim((M.ruido?M.ruido(p.x,p.y||0,p.z):0)+(p.edad==='mayor'?0.05:0),0,0.6), oye=s.mudo?0:nivel(T.oido*F,c), oido=oye>fondo*0.75+0.04?oye:0;
    const visto=at>0.25&&ve(p,s.pos,T.vista*Math.sqrt(F),c.recto); if(!oido&&!visto) return null;
    let autor=null; if(visto&&s.autor){ const q=s.autorPos; if(!q) autor=s.autor; else { const k=camino(q,cabeza,M); if(ve(p,q,30,k.recto)) autor=s.autor; } }
    /* por el sonido solo se distingue de qué se trata si llega claro */
    const claro=visto||(oido>0.22&&c.corte>550); return {oido,visto,autor,claro,camino:c,distancia:dist(s.pos,cabeza),desde:visto?s.pos:c.por,que:claro?s.tipo:T.clase==='cotidiano'?'ruido':'estruendo'}; }

  // ---------- 3. la decisión: temperamento, oficio, costumbre y circunstancias ----------
  const azar=(n)=>{ let h=2166136261; n=String(n); for(let i=0;i<n.length;i++) h=Math.imul(h^n.charCodeAt(i),16777619); h^=h>>>13; h=Math.imul(h,1274126177); return ((h^h>>>16)>>>0)/4294967296; };
  const CAR=new Map(); function caracter(p){ let c=CAR.get(p.id); if(c) return c; const O=OFICIOS[p.oficio]||OFICIOS.civil, v=(k,b,a)=>lim(b+(azar(p.id+k)-0.5)*a,0,1); /* siempre el mismo carácter para la misma persona */
    c={valor:v('v',O.valor+(p.edad==='joven'?0.05:p.edad==='mayor'?-0.05:0),0.5),curio:v('c',O.curio+(p.edad==='joven'?0.15:p.edad==='mayor'?-0.1:0),0.6),deber:v('d',O.deber,0.2),apego:O.apego,reflejo:0.16+azar(p.id+'r')*0.5+(p.edad==='mayor'?0.25:0),O}; CAR.set(p.id,c); return c; }
  const COST=new Map(); /* lo que se repite deja de sorprender; se olvida en un minuto. Una amenaza no: nadie se acostumbra a los disparos */
  function costumbre(p,tipo,ahora,suma){ const k=p.id+'|'+tipo, e=COST.get(k), v=e?e.v*Math.pow(0.5,(ahora-e.t)/40):0; if(suma) COST.set(k,{v:Math.min(0.9,v+suma),t:ahora}); return v; }
  function decidir(p,s,q,X){ X=X||{}; const T=TIPOS[s.tipo], C=caracter(p), R=X.azar||Math.random, ahora=X.ahora||0, M=X.mapa||MAPA, am=T.clase==='amenaza', exp=(C.O.experto||[]).includes(s.tipo);
    const h=am?0:1-(1-(C.O.habito[s.tipo]||0))*(1-((M.habito||{})[s.tipo]||0))*(1-costumbre(p,s.tipo,ahora)), llega=Math.max(q.visto?0.75:0,q.oido), at=p.atento==null?1:p.atento;
    if(!am) costumbre(p,s.tipo,ahora,T.clase==='cotidiano'?0.4:0.25);
    const alerta=T.peso*Math.min(1.2,s.fuerza==null?1:Math.sqrt(s.fuerza))*(0.3+0.85*llega)*(1-h)*(0.65+0.35*at)*(0.8+R()*0.4), cerca=q.distancia<(am?16:5);
    let r=null, dura=0; const otros=X.cuenta||{}, cupo=(k,n)=>(otros[k]||0)<n;
    if(am&&!q.claro){ /* un estruendo lejano: se para, escucha y mira hacia allí; pocos se inquietan */ r=alerta>0.3?(R()<0.6?'observar':'sobresalto'):alerta>0.16?'mirar':null; }
    else if(am){ if(exp&&C.deber>0.5&&cupo('intervenir',3)) r='intervenir'; else { const miedo=lim(1.15-C.valor-(cerca?0:0.35)-(q.visto?0:0.15)+(s.tipo==='explosion'?0.12:0),0.05,1), u=R();
        if(u<miedo) r=C.apego>R()?'protegerse':(p.edad==='mayor'&&R()<0.45||q.distancia<4&&R()<0.35)?'protegerse':'huir'; else if(cerca||q.visto) r=cupo('pedir_ayuda',2)&&R()<0.35+C.deber*0.4?'pedir_ayuda':R()<0.4?'protegerse':'sobresalto'; else r=cupo('pedir_ayuda',2)&&R()<0.2?'pedir_ayuda':'observar'; } }
    else if(alerta<0.045) r=null;
    else if(T.clase==='aviso'||T.clase==='tecnico'){ if(exp&&cupo('intervenir',2)&&(q.claro||s.tipo==='alarma')) r=s.tipo==='alarma'&&C.deber<0.5?'investigar':'intervenir'; else if(alerta>0.3&&s.tipo==='grito'&&R()>C.valor+0.35) r='protegerse'; else r=alerta>0.13?'observar':'mirar'; }
    else { if(alerta>0.2&&!q.visto&&q.distancia<4&&R()<0.7) r='sobresalto'; else if(alerta>0.09&&q.distancia<11&&!s.gen&&R()<C.curio*0.55&&cupo('investigar',1)) r='investigar'; else { /* cuanto más importa, más se paran; el resto echa un vistazo o sigue con lo suyo */ const u=R(); r=u<(alerta-0.08)*2.6*(0.6+C.curio*0.8)?'observar':u>1-(q.distancia<3?0.05:0.3)?null:'mirar'; } }
    if(!r) return null; if(p.fijo&&(r==='huir')) r='protegerse'; if(p.fijo&&(r==='investigar'||r==='intervenir')) r=am?'protegerse':'observar'; if(s.gen&&!['mirar','observar','protegerse','sobresalto','intervenir'].includes(r)) r='observar'; /* lo que provoca otra reacción no abre más cadenas */
    if(p.solo&&!p.solo.includes(r)) r=p.solo.includes(am?'observar':'mirar')?(am?'observar':'mirar'):null; if(!r) return null;
    dura={mirar:0.9+R()*1.3,sobresalto:0.7+R()*0.7,observar:2.2+R()*4,investigar:2.5+R()*3.5,huir:6+R()*4,protegerse:4+R()*5,pedir_ayuda:5+R()*5,intervenir:5+R()*6}[r]*(am?1.35:1);
    /* tarda lo que tarda el sonido en llegar y cada cual en reaccionar; un susto es más rápido que una decisión */
    const espera=(q.visto?0.02:q.camino.ruta/340)+C.reflejo*(r==='sobresalto'?0.6:r==='mirar'?1.1:1)*(0.75+R()*0.6)+(r==='investigar'||r==='pedir_ayuda'?0.7+R()*0.9:r==='huir'?R()*0.5:0);
    otros[r]=(otros[r]||0)+1; return {r,dura,espera,alerta,foco:q.desde,susto:am&&q.oido>0.3||r==='sobresalto',visto:q.visto,que:q.que}; }

  // ---------- 4. lo que queda en la memoria ----------
  /* percibir no es saber: visto → hecho; oído → sospecha de lo que pareció. El autor solo consta si se le vio */
  let CLAVE='senda.testigos.1'; const TOPE=60; let MUNDO={}, K=null, guardar=null;
  function anotar(p,s,q){ const id=(s.lugar||MAPA.lugar||'aqui')+'.'+q.que+'.'+s.n; (s.testigos=s.testigos||[]).push({id:p.id,sabe:q.que,certeza:q.visto?'hecho':'sospecha',autor:q.autor}); if(!K||TIPOS[s.tipo].peso<0.42) return; /* una taza que cae no se recuerda mañana */
    K.aprender(MUNDO,p.id,{id,certeza:q.visto?'hecho':'sospecha',via:q.visto?'visto':'oido',fuente:null,escena:s.lugar||MAPA.lugar||null,minuto:s.minuto==null?null:s.minuto}); if(q.autor) K.recordar(MUNDO,p.id,{id:id+'.autor',con:q.autor,escena:s.lugar||MAPA.lugar||null,minuto:s.minuto==null?null:s.minuto});
    const o=MUNDO.pnj[p.id]; o.conocimientos=o.conocimientos.slice(-6); o.recuerdos=o.recuerdos.slice(-6); const L=Object.keys(MUNDO.pnj); if(L.length>TOPE) L.slice(0,L.length-TOPE).forEach(k=>delete MUNDO.pnj[k]); if(guardar) guardar(); }

  // ---------- 5. el reparto ----------
  const POB=[], ULT=[]; let n=0, G=null, tension=0, tT=0; const reloj=()=>(G&&G.performance?G.performance.now():Date.now())/1000;
  function poblacion(o){ POB.push(o); return ()=>{ const i=POB.indexOf(o); if(i>=0) POB.splice(i,1); }; }
  function calma(){ return 1-tension*Math.pow(0.5,(reloj()-tT)/14); }
  function emitir(s){ const T=TIPOS[s&&s.tipo]; if(!T||!Array.isArray(s.pos)) return null; s=Object.assign({fuerza:1,gen:0},s); if(G&&G.SENDA_RUNAS&&G.SENDA_RUNAS.mudo(s)){ s.mudo=true; s.sonido=null; } /* dentro del Silencio no sale ningún sonido: lo que se ve, se sigue viendo */ s.n=++n; s.t=reloj(); s.lugar=s.lugar||MAPA.lugar; if(G){ const r=G.SENDA_MUNDO&&G.SENDA_MUNDO.reloj&&G.SENDA_MUNDO.listo&&G.SENDA_MUNDO.reloj(); if(r) s.minuto=Math.round((r.dia*24+r.hora)*60);
      if(s.sonido&&G.SFX) try{ G.SFX(s.sonido[0],Object.assign({pos:s.pos},s.sonido[1])); }catch(e){}
      G.dispatchEvent(new G.CustomEvent('senda:evento',{detail:{tipo:'suceso',id:s.tipo,n:s.n,lugar:s.lugar||null,posicion:s.pos.slice(),fuerza:s.fuerza,autor:s.autor||null,gen:s.gen}})); if(G.__peliCam) return s; } /* en una escena de capítulo manda el guion: suena, pero la gente hace lo escrito */
    ULT.push(s); if(ULT.length>12) ULT.shift(); if(T.clase==='amenaza'){ tension=Math.max(1-calma(),0.9*Math.min(1,s.fuerza)); tT=s.t; } else if(s.tipo==='rotura'||s.tipo==='alarma'){ tension=Math.max(1-calma(),0.4); tT=s.t; }
    const cuenta={}; s.reacciones=[]; for(const P of POB){ if(P.activa&&!P.activa()) continue; const L=P.gente().map(p=>({p,q:percibir(p,s)})).filter(e=>e.q).sort((a,b)=>a.q.distancia-b.q.distancia); /* los de cerca deciden antes: los cupos son suyos */
      for(const {p,q} of L){ if(p.id===s.autor) continue; anotar(p,s,q); const d=decidir(p,s,q,{ahora:s.t,cuenta}); s.reacciones.push({id:p.id,r:d?d.r:null,espera:d?+d.espera.toFixed(2):0,oido:+q.oido.toFixed(2),visto:q.visto,que:q.que}); if(!d) continue;
        const da=()=>{ P.reaccionar(p.ref,d,s); if(d.r==='pedir_ayuda'&&!s.gen) emitir({tipo:'grito',pos:[p.x,1.6,p.z],autor:p.id,gen:1,fuerza:0.8,lugar:s.lugar}); }; if(G) G.setTimeout(da,d.espera*1000/((G.VIDA&&G.VIDA.vel)||1)); else da(); } }
    return s; }
  /* Validación: con ?sucesos en la dirección, unos botones provocan sucesos en el escenario real. No existe otro modo ni otra escena */
  function probar(L){ if(!G||!/[?&]sucesos\b/.test(G.location.search)) return null; const D=G.document, d=D.createElement('div'); d.id='sucesos'; d.setAttribute('role','group'); d.setAttribute('aria-label','Provocar un suceso'); d.style.cssText='position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:40;display:flex;gap:8px;flex-wrap:wrap;justify-content:center;max-width:calc(100% - 24px)';
    L.forEach(([t,f])=>{ const b=D.createElement('button'); b.type='button'; b.textContent=t; b.style.cssText='min-height:44px;padding:8px 14px;border-radius:8px;border:1px solid #ffb648;background:rgba(14,18,22,.9);color:#eef2f4;font:600 14px Inter,system-ui,sans-serif;cursor:pointer'; b.onclick=()=>{ if(G.SENDA&&G.SENDA.audioInit) G.SENDA.audioInit(); f(); b.blur(); }; d.append(b); }); D.body.append(d); return d; }
  function testigos(k){ const s=ULT.find(e=>e.n===k)||ULT[ULT.length-1]; return s?s.testigos||[]:[]; }

  // ---------- 6. en la página ----------
  function enlazar(w){ if(!w.addEventListener) return; G=w; if(w.SENDA_CLAVE) CLAVE=w.SENDA_CLAVE(CLAVE); const base=(w.document.currentScript&&w.document.currentScript.src||'').replace(/[^/]*$/,'');
    try{ MUNDO=JSON.parse(w.localStorage.getItem(CLAVE)||'{}')||{}; }catch(e){ MUNDO={}; } let to=0; guardar=()=>{ if(to) return; to=setTimeout(()=>{ to=0; try{ w.localStorage.setItem(CLAVE,JSON.stringify(MUNDO)); }catch(e){} },1500); };
    let pedido=false; const saber=()=>{ if(pedido) return; pedido=true; import(base+'p1/src/engine/npcKnowledge.js').then(m=>{ K=m; }).catch(()=>{}); }; w.addEventListener('load',()=>setTimeout(saber,4000));
    /* un objeto que cae rebota varias veces: es un suceso, no cinco. Los toques flojos suenan pero no llaman la atención */
    const U=new Map(); w.addEventListener('senda:impacto',e=>{ const d=e.detail; if(!d||d.velocidad<1.5&&d.energia<0.6) return; const t=reloj(), u=U.get(d.zona+d.id); if(u&&t-u.t<1.6&&d.energia<u.e*3) return; U.set(d.zona+d.id,{t,e:d.energia});
      const fr=(d.material==='loza'||d.material==='vidrio')&&d.velocidad>3; emitir({tipo:d.energia>25?'impacto':fr?'rotura':'golpe',pos:d.posicion,fuerza:lim(0.55+d.energia/9,0.6,1.5),autor:t-(d.suelto||-99)<4?'jugador':null,autorPos:w.SENDA&&w.SENDA.yo?(q=>[q[0],(q[2]||0)+1.5,q[1]])(w.SENDA.yo()):null}); }); }
  return {TIPOS,OFICIOS,REACCIONES,mapa,camino,nivel,percibir,decidir,caracter,poblacion,emitir,probar,testigos,calma,enlazar,get ultimos(){ return ULT; },get mundo(){ return MUNDO; },get gente(){ return POB; },olvidar(){ COST.clear(); }};
});
