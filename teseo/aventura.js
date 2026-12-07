/* aventura.js — modo Libre / Aventura y ficha del personaje en los recorridos (plan: claude/PLAN_ROL_EN_RECORRIDOS.md, sprint 1)
   PROVISIONAL: la ficha usa un formato mínimo hasta que llegue el esquema del QS; normalizar() es el único sitio que habrá que adaptar.
   Si existe window.SENDA_REGLAS (reglas.js del QS) se usa para tirar; si no, una tirada d100 sencilla (éxito si sale ≤ habilidad).
   API: SENDA_AVENTURA.modo ('libre'|'aventura'), .ficha, .tirada(habilidad, mod) → {ok, saca, valor, critico, pifia, coste},
        .gastar(recurso, n), .tiempo(min), .hito(id, texto), .guardar(), .exportar(), .importar(json)
   Emite 'senda:aventura' en window cuando cambia algo. Se guarda en localStorage ('sendaPartida'). */
(function(){
  const KEY='sendaPartida';
  const BASE={modo:'libre',ficha:null,recursos:{creditos:50,baterias:3,herramientas:2,municion:12},tiempo:0,hitos:[],capitulo:1};
  const PJ_RAPIDO={nombre:'Errante sin nombre',concepto:'Recién llegado a la Senda',provisional:true,
    habilidades:{Fuerza:45,Mecánica:40,Electrónica:35,Informática:30,Sigilo:40,Atletismo:45,Pilotar:30,Artillería:25,Percepción:50,Persuasión:35}};
  let S; try{ S=Object.assign({},BASE,JSON.parse(localStorage.getItem(KEY)||'{}')); }catch(e){ S=Object.assign({},BASE); }
  const emit=()=>{ try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){} try{ dispatchEvent(new CustomEvent('senda:aventura',{detail:S})); }catch(e){} pintar(); };
  // aquí se adaptará el esquema real de la ficha del QS
  function normalizar(j){ if(!j||typeof j!=='object') throw new Error('No es una ficha'); const f=j.ficha||j;
    const h=f.habilidades||f.skills||{}; if(!Object.keys(h).length) throw new Error('La ficha no trae habilidades');
    return {nombre:f.nombre||f.name||'Sin nombre',concepto:f.concepto||'',habilidades:h,provisional:!!f.provisional}; }
  function tirada(hab,mod){ const f=S.ficha||PJ_RAPIDO; const v=Math.max(1,Math.min(99,((f.habilidades||{})[hab]||20)+(mod||0)));
    if(window.SENDA_REGLAS&&SENDA_REGLAS.tirada){ try{ return SENDA_REGLAS.tirada(f,hab,mod||0); }catch(e){} }
    const saca=1+Math.floor(Math.random()*100), critico=saca<=Math.max(1,Math.floor(v/10)), pifia=saca>=96;
    const ok=!pifia&&saca<=v; const r={ok,saca,valor:v,critico,pifia,habilidad:hab,coste:ok?null:(pifia?{tiempo:20,recurso:'herramientas',n:1}:{tiempo:10})};
    aviso((ok?'✔ ':'✘ ')+hab+' '+v+'% · sale '+saca+(critico?' · ¡crítico!':'')+(pifia?' · pifia':'')); return r; }
  function aplicarCoste(c){ if(!c) return; if(c.tiempo) tiempo(c.tiempo); if(c.recurso) gastar(c.recurso,c.n||1); }
  function gastar(r,n){ S.recursos[r]=Math.max(0,(S.recursos[r]||0)-(n||1)); emit(); return S.recursos[r]; }
  function tiempo(m){ S.tiempo+=m||0; emit(); }
  function hito(id,txt){ if(S.hitos.some(h=>h.id===id)) return false; S.hitos.push({id,txt:txt||id,t:Date.now()}); aviso('★ Hito: '+(txt||id)); emit(); return true; }
  function exportar(){ const b=new Blob([JSON.stringify(S,null,2)],{type:'application/json'}), a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download='senda_partida.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),2000); }
  function importar(txt){ const j=JSON.parse(txt); if(j.modo&&j.recursos){ S=Object.assign({},BASE,j); } else { S.ficha=normalizar(j); } emit(); }
  // ---- interfaz: botón en el panel de la escena y una tarjeta con la ficha ----
  const css=document.createElement('style'); css.textContent=`#avB{font:600 14px Inter,system-ui,sans-serif;min-height:40px;padding:7px 10px;border-radius:8px;border:1px solid #3a4652;background:#1c242c;color:#eef2f4;cursor:pointer}
#avB[aria-pressed=true]{background:#2a4a2a;border-color:#7fd08a}
#avP{position:fixed;inset:auto 12px 12px auto;width:min(340px,calc(100% - 24px));max-height:70vh;overflow:auto;z-index:60;display:none;background:rgba(14,18,22,.95);border:1px solid rgba(255,182,72,.35);border-radius:10px;padding:12px 14px;color:#eef2f4;font:14px/1.4 Inter,system-ui,sans-serif}
#avP h3{margin:0 0 2px;font:600 20px "Barlow Condensed",Inter,sans-serif;color:#ffb648}#avP small{color:#9fb0bb}#avP table{width:100%;border-collapse:collapse;margin:8px 0}#avP td{padding:2px 0;border-bottom:1px solid #26313a}#avP td+td{text-align:right;font-weight:700}
#avP .row{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}#avP button{flex:1;min-height:40px;font:600 13px Inter,sans-serif;border-radius:8px;border:1px solid #3a4652;background:#1c242c;color:#eef2f4;cursor:pointer}#avP button.on{background:#ffb648;color:#1a1205;border-color:#ffb648}
#avP button:focus-visible,#avB:focus-visible{outline:3px solid #6fd3ff;outline-offset:2px}
#avT{position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:70;background:rgba(14,18,22,.92);border:1px solid #ffb648;border-radius:10px;padding:10px 16px;font:700 16px Inter,sans-serif;color:#ffe0a8;opacity:0;transition:opacity .3s;pointer-events:none}`;
  document.head.appendChild(css);
  const P=document.createElement('div'); P.id='avP'; P.setAttribute('role','dialog'); P.setAttribute('aria-label','Ficha y partida');
  const T=document.createElement('div'); T.id='avT'; T.setAttribute('aria-live','polite');
  const F=document.createElement('input'); F.type='file'; F.accept='.json,application/json'; F.hidden=true;
  F.addEventListener('change',()=>{ const f=F.files[0]; if(!f) return; f.text().then(t=>{ try{ importar(t); aviso('Ficha cargada'); }catch(e){ aviso('No se pudo leer: '+e.message); } F.value=''; }); });
  let tT=0; function aviso(t){ T.textContent=t; T.style.opacity=1; clearTimeout(tT); tT=setTimeout(()=>T.style.opacity=0,2600); }
  const ETQ={creditos:'Créditos',baterias:'Baterías',herramientas:'Herramientas',municion:'Munición'};
  const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function pintar(){ const B=document.getElementById('avB'); if(B){ B.textContent=S.modo==='aventura'?'🎲 Aventura · ficha':'🎲 Modo libre'; B.setAttribute('aria-pressed',String(S.modo==='aventura')); }
    if(P.style.display!=='block') return; const f=S.ficha;
    P.innerHTML=`<h3>${f?esc(f.nombre):'Sin ficha'}</h3><small>${f?esc(f.concepto||'')+(f.provisional?' · ficha rápida provisional':''):'Carga tu ficha del QS o genera una rápida'}</small>
      <div class="row"><button data-m="libre" class="${S.modo==='libre'?'on':''}">Libre</button><button data-m="aventura" class="${S.modo==='aventura'?'on':''}">Aventura</button></div>
      ${f?`<table>${Object.entries(f.habilidades).map(([k,v])=>`<tr><td>${esc(k)}</td><td>${esc(v)}%</td></tr>`).join('')}</table>`:''}
      <table>${Object.entries(S.recursos).map(([k,v])=>`<tr><td>${esc(ETQ[k]||k)}</td><td>${esc(v)}</td></tr>`).join('')}<tr><td>tiempo de partida</td><td>${S.tiempo} min</td></tr><tr><td>hitos</td><td>${S.hitos.length}</td></tr></table>
      <div class="row"><button data-a="cargar">Cargar ficha</button><button data-a="rapida">Ficha rápida</button></div>
      <div class="row"><button data-a="exportar">Guardar archivo</button><button data-a="borrar">Nueva partida</button><button data-a="cerrar">Cerrar</button></div>`; }
  P.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; if(b.dataset.m){ S.modo=b.dataset.m; if(S.modo==='aventura'&&!S.ficha) S.ficha=JSON.parse(JSON.stringify(PJ_RAPIDO)); emit(); return; }
    const a=b.dataset.a; if(a==='cargar') F.click(); if(a==='rapida'){ S.ficha=JSON.parse(JSON.stringify(PJ_RAPIDO)); emit(); } if(a==='exportar') exportar();
    if(a==='borrar'&&confirmar()){ S=Object.assign({},BASE,{recursos:Object.assign({},BASE.recursos),hitos:[]}); emit(); } if(a==='cerrar'){ P.style.display='none'; } });
  let armado=0; function confirmar(){ if(Date.now()-armado<4000) return true; armado=Date.now(); aviso('Pulsa otra vez «Nueva partida» para borrar'); return false; }
  function montar(){ document.body.append(P,T,F); const tog=document.getElementById('tog')||document.body; const B=document.createElement('button'); B.id='avB'; B.type='button';
    B.addEventListener('click',()=>{ P.style.display=P.style.display==='block'?'none':'block'; pintar(); }); tog.appendChild(B); pintar(); }
  if(document.readyState==='loading') addEventListener('DOMContentLoaded',montar); else montar();
  window.SENDA_AVENTURA={get modo(){ return S.modo; }, get ficha(){ return S.ficha; }, get estado(){ return S; }, tirada, aplicarCoste, gastar, tiempo, hito, exportar, importar, aviso, guardar:emit};
})();
