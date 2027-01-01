/* portador.js — lo que quien juega lleva en el cuerpo y puesto: implantes, gabardina con camuflaje y dosis tomadas (D35).
   Cuentas: reglas/personal.js. Se compra en las tiendas (tiendas.json), va a la mochila y desde ella se usa: instalar un implante, ponerse una prenda o darle camuflaje gasta el objeto.
   Se guarda junto a la bolsa, en este navegador. Los fármacos se toman en combate (combate.js); aquí se cuentan las dosis.
   SENDA_PORTADOR: .Q() lo que lleva · .alcance() cuánto se acorta la distancia a la que le ven y oyen · .nocturna · .sindrome() · .dosis(id) · .oye (último ruido localizado)
   En un lugar con patrullas (SENDA.ruinas) tira Alerta cada pocos segundos para localizar de oído a quien no se ve. */
(function(){
  const P=window.SENDA_PERSONAL, T=window.SENDA_TIENDA; if(!P||!T||!T.alUsar) return;
  const CL='senda_portador', C=P.CANON, YO={nombre:'El Hacedor',alerta:59,con:90}; /* hoja del Hacedor: Alerta 59 [Probable], Constitución 50+40 [Probable] */
  const A=()=>window.SENDA_AVENTURA, Q=()=>{ try{ return P.portador(JSON.parse(localStorage.getItem(CL))); }catch(e){ return P.portador(null); } }, guarda=q=>{ try{ localStorage.setItem(CL,JSON.stringify(q)); }catch(e){} };
  const minuto=()=>((window.SENDA_BANCO&&SENDA_BANCO.deposito().minutos)||0)+((A()&&A().estado&&A().estado.tiempo)||0), alerta=()=>{ const f=A()&&A().ficha; return f&&f.habilidades&&f.habilidades.Alerta||YO.alerta; };
  let q=Q(); const pon=f=>{ q=Q(); const r=f(q); if(r.ok){ guarda(q); const R=window.SENDA&&SENDA.ruinas; if(R&&R.luz) R.luz(); } return r; }, no=r=>r.motivo[0].toUpperCase()+r.motivo.slice(1)+'.';
  Object.keys(C.IMPLANTES).forEach(k=>T.alUsar(k,()=>{ const r=pon(x=>P.implantar(x,k)); return r.ok?C.IMPLANTES[k].nombre+' instalado. '+C.IMPLANTES[k].efecto+' Humanidad: '+r.humanidad+'.':{no:no(r)}; }));
  T.alUsar('gabardina_blindada',()=>{ const r=pon(x=>P.vestir(x,'gabardina')); return r.ok?'Te pones la gabardina. Admite camuflaje.':{no:no(r)}; });
  [1,2].forEach(n=>T.alUsar('camuflaje_n'+n,()=>{ const r=pon(x=>P.camuflar(x,n)); return r.ok?'La tela de la gabardina copia lo que tiene detrás: +'+C.CAMUFLAJE[n].sigilo+' a Sigilo.':{no:no(r)}; }));
  /** Recubre de Tron una parte de la armadura. El dinero lo cobra quien lo vende. */
  const recubrir=(parte,grado)=>pon(x=>P.recubrir(x,parte,grado));
  /** Una dosis tomada. Si toca, tira Constitución para no quedarse enganchado. */
  function dosis(k){ if(!C.FARMACOS[k]) return null; q=Q(); const d=P.dosis(q,k,minuto()); let m=null; if(d.tira){ const t=SENDA_REGLAS.tirar({habilidad:YO.con}), a=P.resistir(q,k,t.exito); m=a?'El cuerpo pide más '+C.FARMACOS[k].nombre+' (Constitución '+t.tiradaTexto+' contra '+YO.con+'): dependencia de grado '+C.FARMACOS[k].grado+'.':'El cuerpo aguanta sin engancharse (Constitución '+t.tiradaTexto+' contra '+YO.con+').'; if(window.SENDA&&SENDA.ruinas) SENDA.ruinas.say(m); } guarda(q); return m; }
  /* ---- oído ---- */
  let oye=null, t=0, chip=null, dicho=new Map();
  function avisa(G,R){ const g=G.g.position, p=R.p, d=Math.hypot(g.x-p.px,g.z-p.pz); let a=Math.atan2(-(g.x-p.px),-(g.z-p.pz))-p.yaw; a=Math.atan2(Math.sin(a),Math.cos(a)); const lado=Math.abs(a)<.6?'delante':Math.abs(a)>2.4?'detrás':a>0?'a tu izquierda':'a tu derecha';
    if(!chip){ chip=document.createElement('div'); chip.id='oido'; chip.setAttribute('role','status'); chip.style.cssText='position:fixed;left:50%;top:16%;transform:translateX(-50%);z-index:20;padding:8px 14px;border-radius:10px;background:rgba(12,20,27,.85);color:#e4f3fb;font:600 15px Inter,system-ui,sans-serif;pointer-events:none;transition:opacity .4s'; document.body.append(chip); }
    oye={lado,d}; chip.textContent='Oyes pasos '+lado+(d<8?', muy cerca':''); chip.style.opacity=1; clearTimeout(chip.t); chip.t=setTimeout(()=>{ chip.style.opacity=0; oye=null; },3500); }
  function escucha(dt){ const R=window.SENDA.ruinas, K=window.SENDA_RUINAS_COMBATE; if((t-=dt)>0||R.UNDER||!R.vigilan||window.__peliCam||(K&&K.activo)) return; t=P.PRESENTACION.CADA; const p=R.p, ya=performance.now();
    const L=R.GUARDS.filter(G=>!G.down&&!(ya-(dicho.get(G)||-1e9)<25000)).map(G=>({G,d:Math.hypot(G.g.position.x-p.px,G.g.position.z-p.pz)})).filter(x=>{ if(x.d>P.PRESENTACION.OIDO) return false; const g=x.G.g.position, a=Math.atan2(-(g.x-p.px),-(g.z-p.pz))-p.yaw; return Math.cos(a)<.5||!R.ve(g.x,g.z); }).sort((a,b)=>a.d-b.d)[0]; /* solo a quien no se tiene a la vista */
    if(!L) return; const r=SENDA_REGLAS.tirar({habilidad:alerta(),fijos:[{origen:'Audio-Amp',valor:P.escucha(q)}]}); if(r.exito){ dicho.set(L.G,ya); avisa(L.G,R); } }
  const engancha=()=>{ const R=window.SENDA&&SENDA.ruinas; if(R&&R.HOOKS&&R.ve&&window.SENDA_REGLAS) R.HOOKS.push(escucha); if(R&&R.luz&&q.implantes.length) R.luz(); }; document.readyState==='complete'?engancha():addEventListener('load',engancha);
  window.SENDA_PORTADOR={Q:()=>q=Q(),alcance:()=>P.alcance(q),get nocturna(){ return P.lleva(q,'night_eye_1')&&!/^#cap/.test(location.hash); },/* en los capítulos manda lo que pasó en la partida: allí no cuenta lo comprado */ get tron(){ return /^#cap/.test(location.hash)?{}:P.tron(q=Q()); },recubrir,sindrome:()=>P.sindrome(q=Q(),minuto()),dosis,escucha:()=>P.escucha(q),get oye(){ return oye; },ya:()=>{ t=0; dicho=new Map(); }};
})();
