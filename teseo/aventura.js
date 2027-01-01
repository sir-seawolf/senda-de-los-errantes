/* aventura.js — modo Libre / Aventura y ficha del personaje en los recorridos (plan: claude/PLAN_ROL_EN_RECORRIDOS.md, sprint 1)
   Ficha: el «Guardar JSON» de la ficha del QS ({version:4, state, form}; ver reglas/LEEME.md), o una ficha rápida de prueba.
   Tiradas: reglas/reglas.js (window.SENDA_REGLAS, el mismo motor que el juego). Recursos: los ids del canon (reglas/recursos.json).
   API: SENDA_AVENTURA.modo ('libre'|'aventura'), .ficha, .tirada(habilidad, mod) → {ok, saca, valor, critico, pifia, coste},
        .gastar(recurso, n), .tiempo(min), .hito(id, texto), .guardar(), .exportar(), .importar(json)
   Emite 'senda:aventura' en window cuando cambia algo. Se guarda en localStorage ('sendaPartida'). */
(function(){
  const KEY='sendaPartida';
  const BASE={modo:'libre',ficha:null,recursos:{pc:0,municion:0,componentes_basicos:2,raciones:2,medikit:1,puntos_epicos:1},tiempo:0,hitos:[],capitulo:1,v:2};
  const ORDEN={academicas:['Ciencias','Biotecnología','Navegación','Burocracia','Buscar información','Programación','Diagnóstico','Investigación','Juego','Diseño Hardware','Sentido del Negocio','Supervivencia','Vigilar/Rastrear'],
    tecnologicas:['Armería','Artesanía','Ciber-tecnología','Demoliciones','Disfraz','Electrónica','Falsificación','Química','Mecánica','Manos ágiles','Seguridad','Primeros Auxilios','Conducir','Pilotar','Trajes Servoasistidos','Sigilo'],
    atleticas:['Acrobacias','Resistir','Proezas','Conducir','Pilotar','Sigilo'],sociales:['Absorción','Autocontrol','Bajos Fondos','Empatía','Interrogatorio','Liderazgo','Manejo de Animales','Persuasión','Seducción','Estilo'],
    combate:['Iniciativa','Alerta','Esquivar','Distancia Corta','Distancia Media','Distancia Larga','Sin Armas','Arma CC Corta','Arma CC Media','Arma CC Larga'],
    distorsion:['Detección de Distorsión','Manipulación de Distorsión','Camino de los Portales','Tatuador Rúnico','Herrero Rúnico','Proyección de Energía','Protección de Energía','Invocación de Energía']}; /* = x-ordenHabilidades del esquema de la ficha */
  const PE={'Héroe':1,'Madera de Héroe':3,'Predestinado':9};
  const PJ_RAPIDO={nombre:'Errante sin nombre',concepto:'Recién llegado a la Senda',provisional:true,
    habilidades:{'Mecánica':40,'Electrónica':35,'Seguridad':30,'Programación':30,'Sigilo':40,'Proezas':40,'Pilotar':30,'Alerta':50,'Persuasión':35,'Primeros Auxilios':30,'Distancia Corta':40,'Esquivar':35}};
  let S; try{ const g=JSON.parse(localStorage.getItem(KEY)||'{}'); S=g.v===2?Object.assign({},BASE,g):Object.assign({},BASE,{recursos:Object.assign({},BASE.recursos)}); }catch(e){ S=Object.assign({},BASE,{recursos:Object.assign({},BASE.recursos)}); }
  const ETQ={pc:'Plasti-Créditos',municion:'Munición',cargador:'Cargadores',componentes_basicos:'Componentes básicos',componentes_funcionales:'Componentes funcionales',componente_raro:'Componente raro',raciones:'Raciones',helio3:'Helio-3',pd:'Puntos de Distorsión',perla_blanca:'Perlas blancas',perla_negra:'Perlas negras',tron:'Tron',tinta_runica:'Tinta rúnica',dosis:'Dosis de la Farmacopea',medikit:'Medikit (un uso: 15 PV)',pde:'PDE',puntos_epicos:'Puntos Épicos'};
  const emit=()=>{ try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){} try{ dispatchEvent(new CustomEvent('senda:aventura',{detail:S})); }catch(e){} pintar(); programarSubida(); };
  // ---- «Entrar en mi campaña» (sprint 5, entregas/teseo/servidor/CONTRATO_PROGRESO.md): la misma entrada que partida/campaign/ (código, alias, PIN).
  //      La ficha aprobada se lee; el progreso (hitos, recursos, tiempo, capítulo, propuestas) se guarda aparte. Sin sesión, o sin servidor, todo sigue en local.
  const API='https://senda-partida.pascualcaballero.workers.dev/api/v1', SK='sendaCampana';
  let CS=null; try{ CS=JSON.parse(sessionStorage.getItem(SK)||'null'); if(CS&&CS.expiresAt&&CS.expiresAt<Date.now()) CS=null; }catch(e){ CS=null; }
  let srv={estado:CS?'conectando':'local', msg:''}, tSub=0, subiendo=false;
  const guardaCS=()=>{ try{ CS?sessionStorage.setItem(SK,JSON.stringify(CS)):sessionStorage.removeItem(SK); }catch(e){} };
  async function pedir(ruta,o){ o=o||{}; const h={}; if(CS&&CS.token) h.Authorization='Bearer '+CS.token; if(o.body!==undefined) h['Content-Type']='application/json'; if(o.rev!=null) h['If-Match']=String(o.rev);
    const r=await fetch(API+ruta,{method:o.method||'GET',headers:h,body:o.body!==undefined?JSON.stringify(o.body):undefined}); let j=null; const tx=await r.text(); try{ j=tx?JSON.parse(tx):null; }catch(e){ j=tx; }
    if(!r.ok){ const e=new Error((j&&j.error&&j.error.message)||('HTTP '+r.status)); e.status=r.status; e.code=j&&j.error&&j.error.code; throw e; } return j; }
  const ruta=()=>'/campaigns/'+encodeURIComponent(CS.campaignId)+'/players/'+encodeURIComponent(CS.playerId);
  function caer(e){ if(e&&e.status===401){ CS=null; guardaCS(); srv={estado:'local',msg:'La sesión de la campaña caducó: sigues en local, sin perder nada.'}; }
    else if(e&&e.status===404){ srv={estado:'sinprogreso',msg:'El servidor aún no guarda el progreso de aventura: tu partida sigue en este navegador.'}; }
    else srv={estado:'error',msg:'No llego al servidor de la campaña ('+((e&&e.message)||'sin red')+'): sigues en local.'}; pintar(); }
  async function entrar(code,alias,pin){ srv={estado:'conectando',msg:''}; pintar();
    try{ const r=await pedir('/auth/player',{method:'POST',body:{code,alias,pin}}); CS={token:r.token,expiresAt:r.expiresAt,campaignId:r.campaignId,playerId:r.playerId,alias,rev:r.progressRevision||1}; guardaCS(); await cargarCampana(true); }
    catch(e){ CS=null; guardaCS(); srv={estado:'local',msg:e.status===429?'Demasiados intentos: espera un poco.':e.status===401||e.status===403?'Código, alias o PIN incorrectos.':'No se pudo entrar: '+e.message}; pintar(); } }
  async function cargarCampana(recienEntrado){ if(!CS) return; try{
      try{ const of=await pedir(ruta()+'/official'); const f=normalizar(typeof of==='string'?JSON.parse(of):of); S.ficha=f; aviso('Ficha aprobada de la campaña cargada'); }
      catch(e){ if(e.status===401) throw e; if(e.code==='PENDING'||e.status===403) aviso('Tu ficha aún no está aprobada: juegas con la de este navegador'); else if(e.status!==404) throw e; }
      let p=null; try{ p=await pedir(ruta()+'/progress'); }catch(e){ if(e.status===404){ srv={estado:'sinprogreso',msg:'Conectado. El servidor aún no guarda el progreso de aventura: la partida sigue en este navegador.'}; try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(_){} pintar(); return; } throw e; }
      CS.rev=p.progressRevision; guardaCS();
      if(p.progress){ mezclar(p.progress); srv={estado:'conectado',msg:''}; }
      else srv={estado:'conectado',msg:S.hitos.length?'La campaña no tiene partida guardada: puedes subir la de este navegador.':'',ofrecerSubida:S.hitos.length>0};
      try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){} pintar(); }
    catch(e){ caer(e); } }
  // del servidor a la partida local: unión de hitos, el capítulo más alto; recursos y tiempo, los del servidor (más recientes)
  function mezclar(p){ const ids=new Set(S.hitos.map(h=>h.id)); (p.hitos||[]).forEach(h=>{ if(!ids.has(h.id)) S.hitos.push({id:h.id,txt:h.texto||h.id,t:h.at}); });
    S.capitulo=Math.max(S.capitulo||1,p.capitulo||1); if(p.recursos) S.recursos=Object.assign({},p.recursos); if(p.tiempo) S.tiempo=Math.round((p.tiempo.minutos||0)+(p.tiempo.horas||0)*60+(p.tiempo.dias||0)*1440+(p.tiempo.semanas||0)*10080);
    if(Array.isArray(p.propuestasMejora)) S.propuestas=p.propuestasMejora.slice(); }
  const limpio=t=>String(t||'').replace(/[<>\u0000-\u001f]/g,'').slice(0,300);
  function documento(){ const d={formato:1,capitulo:Math.max(1,Math.min(999,S.capitulo|0||1)),tramo:null,
      hitos:S.hitos.filter(h=>/^cap\d{2,3}_[a-z0-9_]{1,60}$/.test(h.id)).slice(0,500).map(h=>({id:h.id,at:h.t||Date.now(),texto:limpio(h.txt)})),
      recursos:{}, tiempo:{minutos:Math.max(0,S.tiempo|0)}, propuestasMejora:(S.propuestas||[]).slice(-100)};
    Object.entries(S.recursos||{}).forEach(([k,v])=>{ if(/^[a-z0-9_]{1,40}$/.test(k)) d.recursos[k]=Math.round(+v||0); }); return d; }
  function programarSubida(){ if(!CS||srv.estado!=='conectado') return; clearTimeout(tSub); tSub=setTimeout(subir,2500); }
  async function subir(reintento){ if(!CS||subiendo) return; subiendo=true; try{ const r=await pedir(ruta()+'/progress',{method:'PUT',rev:CS.rev,body:documento()}); CS.rev=r.progress_revision; guardaCS(); srv.msg=''; srv.ofrecerSubida=false; pintar(); }
    catch(e){ if(e.status===412&&!reintento){ try{ const p=await pedir(ruta()+'/progress'); CS.rev=p.progressRevision; if(p.progress) mezclar(p.progress); subiendo=false; return subir(true); }catch(e2){ caer(e2); } } else caer(e); }
    finally{ subiendo=false; } }
  function salirCampana(){ CS=null; guardaCS(); srv={estado:'local',msg:'Has salido de la campaña. La partida sigue en este navegador.'}; pintar(); }
  if(CS) setTimeout(()=>cargarCampana(false),300);
  // aquí se adaptará el esquema real de la ficha del QS
  // ficha del QS (export v4): habilidades totales sktot-<rama>-<n>; si una habilidad está en dos ramas, vale la mayor
  function normalizar(j){ if(!j||typeof j!=='object') throw new Error('No es una ficha');
    if(j.form){ const F=j.form, h={}; Object.entries(ORDEN).forEach(([r,L])=>L.forEach((n,i)=>{ const v=parseInt(F['sktot-'+r+'-'+i],10); if(v>0) h[n]=Math.max(h[n]||0,v); }));
      if(!Object.keys(h).length) throw new Error('La ficha no trae habilidades (¿es el «Guardar JSON» de la ficha?)');
      const pc=parseInt(String(F.dineroFinal||'').replace(/[^\d-]/g,''),10);
      return {nombre:F.personaje||'Sin nombre',concepto:F.tipoPersonaje||'',habilidades:h,provisional:false,pc:isNaN(pc)?null:Math.max(0,pc),pe:PE[F.tipoPersonaje]||1,distorsion:distorsion(j)}; }
    const f=j.ficha||j, h=f.habilidades||{}; if(!Object.keys(h).length) throw new Error('La ficha no trae habilidades');
    return {nombre:f.nombre||'Sin nombre',concepto:f.concepto||'',habilidades:h,provisional:!!f.provisional,distorsion:distorsion(f)}; }
  /* runas básicas que sabe inscribir y perlas que lleva: el mismo criterio que la importación de PREDATOR I (characterImport.js) */
  function distorsion(j){ const N={'Filo':'filo','Ímpetu':'impetu','Resistencia':'resistencia','Luz':'luz','Alerta':'alerta','Paso Ligero':'paso_ligero','Silencio':'silencio','Aguante':'aguante','Impulso':'impulso'}, V=Object.values(N), d=j.distorsion, runas={}; let perlas=0;
    if(d&&typeof d==='object'){ Object.entries(d.runas||{}).forEach(([k,v])=>{ if(V.includes(k)&&(v===1||v===2)) runas[k]=v; }); perlas=Number.isInteger(d.perlas)?Math.max(0,Math.min(20,d.perlas)):0; }
    else if(j.state&&Array.isArray(j.state.runes)){ j.state.runes.forEach(r=>{ const k=N[r&&r.name]; if(k&&r.tipo!=='Tatuaje') runas[k]=Math.max(runas[k]||0,Number(r.level)||1); }); const m=String((j.form||{}).equipoInicial||''); if(/\bperlas?\b/i.test(m)) perlas=Number((m.match(/(\d+)\s*perlas?\b/i)||[])[1])||3; }
    return Object.keys(runas).length||perlas?{runas,perlas}:null; }
  // tirada con reglas.js: o = {dificultad, situacionales, fijos, fallo:{modo,tiempo,recursos}} (ver reglas/LEEME.md); el coste del fallo se aplica solo
  function tirada(hab,o){ o=o||{}; const f=S.ficha||PJ_RAPIDO, R=window.SENDA_REGLAS; const base=(f.habilidades||{})[hab]||0;
    if(!R){ aviso('Faltan las reglas (reglas.js)'); return null; }
    const t=R.tirar(Object.assign({habilidad:base},o)); t.habilidad=hab; if(t.critico){ (S.propuestas=S.propuestas||[]).push({habilidad:String(hab).slice(0,80),motivo:'critico',capitulo:Math.max(1,S.capitulo|0||1),tirada:Math.min(99,t.tirada|0),at:Date.now()}); } aplicarCoste(t.coste);
    const TX={critico:'¡crítico!',exito:'éxito',fallo:'fallo',pifia:'pifia'};
    aviso((t.exito?'✔ ':'✘ ')+hab+' '+t.efectiva+'% · sale '+t.tiradaTexto+' · '+TX[t.resultado]+(t.coste?' · cuesta '+costeTxt(t.coste):'')); return t; }
  const MIN={asaltos:0.1,turnos:1,minutos:1,horas:60,dias:1440,semanas:10080,saltos:0};
  function costeTxt(c){ const p=[]; if(c.tiempo) p.push(c.tiempo.cantidad+' '+c.tiempo.unidad); (c.recursos||[]).forEach(r=>p.push(r.cantidad+' '+(ETQ[r.recurso]||r.recurso))); return p.join(' y ')||'nada'; }
  /* un recurso se gasta si lo hay; si no alcanza, no se recorta a cero en silencio: lo que falta queda pendiente (S.pendientes) y se ve en el panel */
  function aplicarCoste(c){ if(!c) return null; if(c.tiempo) S.tiempo+=Math.round(c.tiempo.cantidad*(MIN[c.tiempo.unidad]??1)); const falta=[];
    (c.recursos||[]).forEach(r=>{ const hay=S.recursos[r.recurso]||0, n=r.cantidad||0; if(hay>=n) S.recursos[r.recurso]=hay-n; else { S.recursos[r.recurso]=0; falta.push({recurso:r.recurso,cantidad:n-hay}); } });
    if(falta.length){ const P=(S.pendientes=S.pendientes||{}); falta.forEach(f=>{ P[f.recurso]=(P[f.recurso]||0)+f.cantidad; }); aviso('Te falta '+falta.map(f=>f.cantidad+' '+(ETQ[f.recurso]||f.recurso)).join(' y ')+': queda pendiente'); }
    emit(); return falta.length?{falta}:null; }
  function gastar(r,n){ S.recursos[r]=Math.max(0,(S.recursos[r]||0)-(n||1)); emit(); return S.recursos[r]; }
  function tiempo(m){ S.tiempo+=m||0; emit(); }
  function hito(id,txt){ if(S.hitos.some(h=>h.id===id)) return false; S.hitos.push({id,txt:txt||id,t:Date.now()}); aviso('★ Hito: '+(txt||id)); emit(); return true; }
  function exportar(){ const b=new Blob([JSON.stringify(S,null,2)],{type:'application/json'}), a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download='senda_partida.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),2000); }
  function importar(txt){ const j=JSON.parse(txt); if(j.modo&&j.recursos){ S=Object.assign({},BASE,j,{v:2}); } else { const f=normalizar(j); S.ficha=f; if(f.pc!=null) S.recursos.pc=f.pc; if(f.pe) S.recursos.puntos_epicos=f.pe; } emit(); }
  // ---- interfaz: botón en el panel de la escena y una tarjeta con la ficha ----
  const css=document.createElement('style'); css.textContent=`#avB{font:600 14px Inter,system-ui,sans-serif;min-height:40px;padding:7px 10px;border-radius:8px;border:1px solid #3a4652;background:#1c242c;color:#eef2f4;cursor:pointer}
#avB[aria-pressed=true]{background:#2a4a2a;border-color:#7fd08a}
#avP{position:fixed;inset:auto 12px 12px auto;width:min(340px,calc(100% - 24px));max-height:70vh;overflow:auto;z-index:60;display:none;background:rgba(14,18,22,.95);border:1px solid rgba(255,182,72,.35);border-radius:10px;padding:12px 14px;color:#eef2f4;font:14px/1.4 Inter,system-ui,sans-serif}
#avP h3{margin:0 0 2px;font:600 20px "Barlow Condensed",Inter,sans-serif;color:#ffb648}#avP small{color:#9fb0bb}#avP table{width:100%;border-collapse:collapse;margin:8px 0}#avP td{padding:2px 0;border-bottom:1px solid #26313a}#avP td+td{text-align:right;font-weight:700}
#avP .camp{margin-top:8px;border-top:1px solid #26313a;padding-top:6px}#avP .camp p{margin:4px 0}#avP .msg{color:#ffd890;font-size:13px}#avP summary{cursor:pointer;min-height:36px;padding:6px 0;color:#ffb648;font-weight:600}
#avP .login{display:flex;flex-direction:column;gap:6px}#avP input{min-height:40px;padding:6px 10px;border-radius:8px;border:1px solid #3a4652;background:#0e1418;color:#eef2f4;font:15px Inter,sans-serif}
#avP .row{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}#avP button{flex:1;min-height:40px;font:600 13px Inter,sans-serif;border-radius:8px;border:1px solid #3a4652;background:#1c242c;color:#eef2f4;cursor:pointer}#avP button.on{background:#ffb648;color:#1a1205;border-color:#ffb648}
#avP button:focus-visible,#avB:focus-visible{outline:3px solid #6fd3ff;outline-offset:2px}
#avT{position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:70;background:rgba(14,18,22,.92);border:1px solid #ffb648;border-radius:10px;padding:10px 16px;font:700 16px Inter,sans-serif;color:#ffe0a8;opacity:0;transition:opacity .3s;pointer-events:none}`;
  document.head.appendChild(css);
  const P=document.createElement('div'); P.id='avP'; P.setAttribute('role','dialog'); P.setAttribute('aria-label','Ficha y partida');
  const T=document.createElement('div'); T.id='avT'; T.setAttribute('aria-live','polite');
  const F=document.createElement('input'); F.type='file'; F.accept='.json,application/json'; F.hidden=true;
  F.addEventListener('change',()=>{ const f=F.files[0]; if(!f) return; f.text().then(t=>{ try{ importar(t); aviso('Ficha cargada'); }catch(e){ aviso('No se pudo leer: '+e.message); } F.value=''; }); });
  let tT=0; function aviso(t){ T.textContent=t; T.style.opacity=1; clearTimeout(tT); tT=setTimeout(()=>T.style.opacity=0,2600); }
  const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function pintar(){ const B=document.getElementById('avB'); if(B){ B.textContent=S.modo==='aventura'?'🎲 Aventura · ficha':'🎲 Modo libre'; B.setAttribute('aria-pressed',String(S.modo==='aventura')); }
    if(P.style.display!=='block') return; const f=S.ficha;
    P.innerHTML=`<h3>${f?esc(f.nombre):'Sin ficha'}</h3><small>${f?esc(f.concepto||'')+(f.provisional?' · ficha rápida provisional':''):'Carga tu ficha del QS o genera una rápida'}</small>
      <div class="row"><button data-m="libre" class="${S.modo==='libre'?'on':''}">Libre</button><button data-m="aventura" class="${S.modo==='aventura'?'on':''}">Aventura</button></div>
      ${f?`<table>${Object.entries(f.habilidades).sort((a,b)=>b[1]-a[1]).slice(0,14).map(([k,v])=>`<tr><td>${esc(k)}</td><td>${esc(v)}%</td></tr>`).join('')}</table>`:''}
      <table>${Object.entries(S.recursos).map(([k,v])=>`<tr><td>${esc(ETQ[k]||k)}</td><td>${esc(v)}</td></tr>`).join('')}<tr><td>Tiempo de partida</td><td>${S.tiempo<120?S.tiempo+' min':Math.floor(S.tiempo/60)+' h '+(S.tiempo%60)+' min'}</td></tr><tr><td>Hitos</td><td>${S.hitos.length}</td></tr>${Object.entries(S.pendientes||{}).filter(([,v])=>v>0).map(([k,v])=>`<tr><td>Pendiente: ${esc(ETQ[k]||k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
      ${S.modo==='aventura'&&window.SENDA_CAPITULOS?`<div class="row">${SENDA_CAPITULOS.map(c=>`<button data-cap="${esc(c.url)}" data-pag="${esc(c.pagina||'')}" class="${S.hitos.some(h=>h.id.startsWith('cap'+String(c.n).padStart(2,'0')+'_'))?'':'on'}">▶ Cap. ${c.n} · ${esc(c.titulo)}</button>`).join('')}</div>`:''}
      <div class="row"><button data-a="cargar">Cargar ficha</button><button data-a="rapida">Ficha rápida</button></div>
      <div class="camp">${CS?`<p>🔗 Campaña · <b>${esc(CS.alias||'')}</b> ${srv.estado==='conectado'?'· guardado en el servidor':srv.estado==='conectando'?'· conectando…':''}</p>`:`<p>Partida en este navegador.</p>`}
        ${srv.msg?`<p class="msg">${esc(srv.msg)}</p>`:''}
        ${CS?`<div class="row">${srv.ofrecerSubida?'<button data-a="subir" class="on">Subir mi partida local</button>':''}<button data-a="salircamp">Salir de la campaña</button></div>`
          :`<details${srv.msg?' open':''}><summary>Entrar en mi campaña</summary><form class="login"><input name="code" placeholder="Código de campaña" autocomplete="off" required><input name="alias" placeholder="Tu alias" autocomplete="username" required><input name="pin" placeholder="PIN" type="password" inputmode="numeric" autocomplete="current-password" required><button type="submit" class="on">Entrar</button></form></details>`}</div>
      <div class="row"><button data-a="exportar">Guardar archivo</button><button data-a="borrar">Nueva partida</button><button data-a="cerrar">Cerrar</button></div>`; }
  P.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; if(b.dataset.cap&&b.dataset.pag&&!location.pathname.endsWith('/'+b.dataset.pag)){ const n=(b.dataset.cap.match(/cap_0*(\d+)/)||[])[1]; location.href=b.dataset.pag+'#cap'+n; return; } if(b.dataset.cap&&window.SENDA_PELICULA){ P.style.display='none'; SENDA_PELICULA.jugar(b.dataset.cap).catch(()=>aviso('No se pudo cargar el capítulo')); return; } if(b.dataset.m){ S.modo=b.dataset.m; if(S.modo==='aventura'&&!S.ficha) S.ficha=JSON.parse(JSON.stringify(PJ_RAPIDO)); emit(); return; }
    const a=b.dataset.a; if(a==='subir'){ srv.ofrecerSubida=false; subir(); return; } if(a==='salircamp'){ salirCampana(); return; } if(a==='cargar') F.click(); if(a==='rapida'){ S.ficha=JSON.parse(JSON.stringify(PJ_RAPIDO)); emit(); } if(a==='exportar') exportar();
    if(a==='borrar'&&confirmar()){ S=Object.assign({},BASE,{recursos:Object.assign({},BASE.recursos),hitos:[]}); emit(); } if(a==='cerrar'){ P.style.display='none'; } });
  P.addEventListener('submit',e=>{ const fm=e.target.closest('form.login'); if(!fm) return; e.preventDefault(); const d=new FormData(fm); entrar(String(d.get('code')).trim(),String(d.get('alias')).trim(),String(d.get('pin')).trim()); });
  let armado=0; function confirmar(){ if(Date.now()-armado<4000) return true; armado=Date.now(); aviso('Pulsa otra vez «Nueva partida» para borrar'); return false; }
  function montar(){ document.body.append(P,T,F); const tog=document.getElementById('tog')||document.body; const B=document.createElement('button'); B.id='avB'; B.type='button';
    B.addEventListener('click',()=>{ P.style.display=P.style.display==='block'?'none':'block'; pintar(); }); tog.appendChild(B); pintar(); }
  if(document.readyState==='loading') addEventListener('DOMContentLoaded',montar); else montar();
  window.SENDA_AVENTURA={get campana(){ return CS?{alias:CS.alias,estado:srv.estado}:null; }, get modo(){ return S.modo; }, get ficha(){ return S.ficha; }, get estado(){ return S; }, tirada, aplicarCoste, gastar, tiempo, hito, exportar, importar, aviso, guardar:emit};
})();
