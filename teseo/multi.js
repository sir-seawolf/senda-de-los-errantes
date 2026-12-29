/* Jugar juntos: de 2 a 6 personas recorren a la vez los mismos escenarios.
   Una sala es un código de 6 letras; quien la crea comparte el enlace y los demás entran con él.
   Cada página manda su posición (la de su cámara) unas 8 veces por segundo y dibuja a los demás con el personaje que eligieron.
   Sólo se ven quienes están en la misma página. El servidor (servidor_salas/) no guarda nada: sólo reparte mensajes.
   Necesita window.SENDA.scene() y window.SENDA.cam(); si la página no los da, este archivo no hace nada. */
(function(){
  const SRV=(()=>{ try{ return localStorage.getItem('sendaSalasURL')||'wss://senda-salas.pascualcaballero.workers.dev'; }catch(e){ return 'wss://senda-salas.pascualcaballero.workers.dev'; } })();
  const PJS=[['hacedor_oasis','El Hacedor'],['isthar','Isthar'],['miguel_jr','Miguel Jr.'],['nadine','Nadine'],['kais','Kais'],['totovia','Totovía'],['robogato','Luis (robogato)'],['civil_hombre_1','Civil'],['civil_mujer_1','Civil (mujer)'],
    ...[['civil','civil'],['soldado','soldado'],['tripulante_teseo','tripulante del Teseo'],['mecanico_contenedores','mecánico']].flatMap(([k,t])=>[['cuerpo_hombre:'+k,'Hombre, '+t],['cuerpo_mujer:'+k,'Mujer, '+t]])]; /* cuerpo base + skin (modelos/skins) */
  const PAG=(location.pathname.split('/').pop()||'index.html');
  const SS={ get(k){ try{ return sessionStorage.getItem('senda_'+k); }catch(e){ return null; } }, set(k,v){ try{ v==null?sessionStorage.removeItem('senda_'+k):sessionStorage.setItem('senda_'+k,v); }catch(e){} } };
  const LS={ get(k){ try{ return localStorage.getItem('senda_'+k); }catch(e){ return null; } }, set(k,v){ try{ localStorage.setItem('senda_'+k,v); }catch(e){} } };
  let ws=null, yo=null, sala=null, vivo=false, reintento=0, ALT={};
  const OTROS=new Map(); /* id → {nombre,pj,pag,g,et,obj:{x,y,z,r},m} */
  const JUEGO=[]; let OCULTOS=false; /* mensajes «j» de las aventuras compartidas (predator.html) y figuras ocultas mientras la página las pinta ella */
  const avisarJuego=d=>JUEGO.forEach(f=>{ try{ f(d); }catch(e){ console.warn(e); } });

  // ---------- interfaz ----------
  const css=document.createElement('style'); css.textContent=`
  body.peli #mjBtn,body.peli #mjPan,body.peli #mjChat,body.peli #tdaMoch{display:none!important} #mjBtn{position:fixed;right:12px;bottom:150px;z-index:35;font:600 15px system-ui,sans-serif;background:rgba(14,18,24,.78);color:#ffd9a0;border:1px solid rgba(255,182,72,.45);border-radius:22px;padding:8px 12px;cursor:pointer}
  #mjBtn.on{background:#ffb648;color:#1a1208}
  #mjPan{position:fixed;right:12px;bottom:134px;z-index:36;width:min(320px,calc(100vw - 24px));max-height:70vh;overflow:auto;background:rgba(14,18,24,.94);color:#eee;border:1px solid rgba(255,182,72,.35);border-radius:12px;padding:12px;font:14px system-ui,sans-serif;display:none}
  #mjPan h3{margin:0 0 8px;font-size:15px;color:#ffd9a0} #mjPan label{display:block;margin:6px 0 2px;font-size:12px;color:#bbb}
  #mjPan input,#mjPan select{width:100%;box-sizing:border-box;padding:7px;border-radius:7px;border:1px solid #555;background:#1e242c;color:#fff;font-size:15px}
  #mjPan button{margin:8px 6px 0 0;padding:8px 11px;border-radius:8px;border:0;background:#ffb648;color:#1a1208;font-weight:700;cursor:pointer;font-size:14px} #mjPan button.sec{background:#38404c;color:#eee}
  #mjPan .cod{font:700 24px ui-monospace,monospace;letter-spacing:3px;color:#ffb648} #mjPan ul{margin:6px 0;padding-left:18px} #mjPan .peq{font-size:12px;color:#aaa}
  #mjChat{position:fixed;left:50%;transform:translateX(-50%);top:58px;z-index:34;max-width:min(560px,92vw);pointer-events:none;font:14px system-ui,sans-serif}
  #mjChat div{background:rgba(10,12,16,.78);color:#fff;border-radius:8px;padding:5px 10px;margin:4px 0;transition:opacity 1s} #mjChat b{color:#ffb648}
  @media (pointer:coarse){#mjBtn{bottom:auto;top:118px;right:12px;padding:6px 10px}#mjPan{bottom:auto;top:160px}}`;
  document.head.appendChild(css);
  const $=(tag,attrs,html)=>{ const e=document.createElement(tag); Object.assign(e,attrs||{}); if(html!=null) e.innerHTML=html; return e; };
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  let btn, pan, chat;
  function montarUI(){ btn=$('button',{id:'mjBtn',type:'button',title:'Jugar juntos (de 2 a 6)'},'👥 Juntos'); pan=$('div',{id:'mjPan'}); chat=$('div',{id:'mjChat'});
    document.body.append(btn,pan,chat); btn.addEventListener('click',()=>{ pan.style.display=pan.style.display==='block'?'none':'block'; pintar(); }); pintar(); }
  function pintar(){ if(!pan) return; btn.classList.toggle('on',!!sala); btn.textContent=sala?('👥 '+(1+[...OTROS.values()].length)):'👥 Juntos';
    if(!sala){ const n=esc(LS.get('nombre')||''), pj=LS.get('pj')||'isthar', cq=esc((new URLSearchParams(location.search).get('sala')||'').toUpperCase());
      pan.innerHTML=`<h3>Jugar juntos</h3><div class="peq">De 2 a 6 personas en los mismos escenarios. Cada uno ve a los demás con su personaje.</div>
      <label>Tu nombre</label><input id="mjN" maxlength="24" value="${n}" placeholder="Cómo te verán">
      <label>Tu personaje</label><select id="mjP">${PJS.map(([f,t])=>`<option value="${f}"${f===pj?' selected':''}>${t}</option>`).join('')}</select>
      <label>Código de sala (si te han invitado)</label><input id="mjC" maxlength="8" value="${cq}" placeholder="p. ej. KX4P2M" style="text-transform:uppercase">
      <button id="mjE">Entrar</button><button id="mjNueva" class="sec">Crear sala nueva</button><div class="peq" id="mjEst"></div>`;
      const datos=()=>{ const nm=pan.querySelector('#mjN').value.trim()||'Errante', p=pan.querySelector('#mjP').value; LS.set('nombre',nm); LS.set('pj',p); return [nm,p]; };
      pan.querySelector('#mjE').onclick=()=>{ const c=pan.querySelector('#mjC').value.trim().toUpperCase().replace(/[^A-Z0-9]/g,''); if(c.length<4){ pan.querySelector('#mjEst').textContent='Escribe el código que te han pasado, o crea una sala nueva.'; return; } datos(); entrar(c); };
      pan.querySelector('#mjNueva').onclick=()=>{ datos(); const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c=''; const r=crypto.getRandomValues(new Uint8Array(6)); r.forEach(v=>c+=A[v%A.length]); entrar(c); };
      return; }
    const url=location.origin+location.pathname+'?sala='+sala, lista=[...OTROS.values()];
    pan.innerHTML=`<h3>Sala <span class="cod">${sala}</span></h3><div class="peq">${vivo?'Conectado':'Conectando…'} · tú: ${esc(LS.get('nombre')||'')}</div>
      <button id="mjCop">Copiar enlace de invitación</button>
      <label>En la sala (${lista.length+1}/6)</label><ul>${lista.length?lista.map(o=>`<li>${esc(o.nombre)} <span class="peq">${o.pag===PAG?'· aquí':'· en '+esc((o.pag||'').replace('.html',''))}${o.mo?' · a lomos de '+esc(o.mo):''}</span> <button class="sec mjIr" data-id="${esc(o.id)}" style="padding:3px 8px;margin:2px 0 0 4px;font-size:12px">Ir</button></li>`).join(''):'<li class="peq">Aún no ha llegado nadie</li>'}</ul>
      <label>Mensaje</label><input id="mjM" maxlength="200" placeholder="Escribe y pulsa Intro"><button id="mjS" class="sec">Salir de la sala</button>`;
    pan.querySelector('#mjCop').onclick=e=>{ const ok=()=>{ e.target.textContent='¡Copiado!'; setTimeout(()=>e.target.textContent='Copiar enlace de invitación',1500); };
      if(navigator.share) navigator.share({title:'La Senda: jugar juntos',url}).catch(()=>{}); else if(navigator.clipboard) navigator.clipboard.writeText(url).then(ok,()=>prompt('Copia este enlace',url)); else prompt('Copia este enlace',url); };
    const m=pan.querySelector('#mjM'); m.addEventListener('keydown',e=>{ e.stopPropagation(); if(e.key==='Enter'&&m.value.trim()){ enviar({t:'chat',txt:m.value.trim()}); aviso(LS.get('nombre'),m.value.trim()); m.value=''; } });
    m.addEventListener('keyup',e=>e.stopPropagation());
    pan.querySelectorAll('.mjIr').forEach(b=>b.onclick=()=>irA(OTROS.get(b.dataset.id)));
    pan.querySelector('#mjS').onclick=salir; }
  /* ir a donde está otro: en esta página, se salta a su lado; en otra, se cambia de página y al llegar se salta a su lado */
  function irA(o){ if(!o) return; if(o.pag===PAG){ if(o.obj&&window.SENDA_IR){ const a=o.obj.r; SENDA_IR(o.obj.x-Math.sin(a)*1.2,o.obj.y,o.obj.z-Math.cos(a)*1.2); pan.style.display='none'; } return; }
    if(!o.pag||!/^[a-z0-9_]+\.html$/.test(o.pag)) return; location.href=o.pag+'?sala='+sala+'&ir='+encodeURIComponent(o.nombre); }
  let IR_A=(new URLSearchParams(location.search).get('ir')||'');
  function aviso(nombre,t){ if(!chat) return; const d=$('div',null,(nombre?`<b>${esc(nombre)}:</b> `:'')+esc(t)); chat.appendChild(d); setTimeout(()=>d.style.opacity=0,7000); setTimeout(()=>d.remove(),8200); while(chat.children.length>4) chat.firstChild.remove(); }

  // ---------- conexión ----------
  function enviar(o){ if(ws&&ws.readyState===1) ws.send(JSON.stringify(o)); }
  function entrar(c){ sala=c; SS.set('sala',c); conectar(); pintar(); }
  function salir(){ sala=null; SS.set('sala',null); vivo=false; if(ws){ ws.onclose=null; try{ ws.close(); }catch(e){} ws=null; } OTROS.forEach(o=>quitar(o)); OTROS.clear(); pintar(); }
  function conectar(){ if(!sala) return; try{ ws=new WebSocket(SRV+'/sala/'+sala); }catch(e){ aviso('','No se pudo conectar con la sala.'); return; }
    ws.onopen=()=>{ vivo=true; reintento=0; enviar({t:'hola',nombre:LS.get('nombre')||'Errante',pj:LS.get('pj')||'isthar',pag:PAG}); ultimo=''; pintar(); };
    ws.onmessage=e=>{ let d; try{ d=JSON.parse(e.data); }catch(x){ return; } recibir(d); };
    ws.onclose=ev=>{ vivo=false; OTROS.forEach(o=>quitar(o)); OTROS.clear(); pintar(); if(!sala) return;
      if(ev.code===1006&&reintento===0&&!yo) aviso('','La sala está llena (6) o el servidor no responde.');
      if(reintento<6){ reintento++; setTimeout(conectar,1000*reintento); } };
  }
  function recibir(d){
    if(d.t==='j'){ avisarJuego(d); return; }
    if(d.t==='tu'){ yo=d.id; (d.otros||[]).forEach(o=>alta(o)); pintar(); avisarJuego({t:'_tu',id:yo,otros:d.otros||[]}); return; }
    if(d.t==='hola'){ avisarJuego({t:'_hola',id:d.id,nombre:d.nombre,pj:d.pj,pag:d.pag}); const o=alta(d); aviso('',o.nombre+' ha entrado'+(o.pag===PAG?' aquí':'')); ultimo=''; tEnv=0; pintar(); return; } /* el recién llegado ya tiene la lista; le basta con nuestra próxima posición */
    if(d.t==='pos'){ let o=OTROS.get(d.id); if(!o) o=alta({id:d.id,nombre:'…',pj:'',pag:d.pag}); if(o.pag!==d.pag){ o.pag=d.pag; pintar(); } o.obj={x:d.x,y:d.y,z:d.z,r:d.r}; o.m=d.m; if((d.mo||'')!==(o.mo||'')){ o.mo=d.mo||''; pintar(); } o.t=performance.now();
      if(IR_A&&o.nombre===IR_A&&o.pag===PAG&&window.SENDA_IR){ IR_A=''; setTimeout(()=>irA(o),300); } return; }
    if(d.t==='chat'){ const o=OTROS.get(d.id); aviso(d.nombre||(o&&o.nombre),d.txt); if(o&&o.et) bocadillo(o,d.txt); return; }
    if(d.t==='adios'){ avisarJuego({t:'_adios',id:d.id}); const o=OTROS.get(d.id); if(o){ aviso('',o.nombre+' se ha ido'); quitar(o); OTROS.delete(d.id); pintar(); } }
  }
  function alta(d){ let o=OTROS.get(d.id); if(!o){ o={id:d.id}; OTROS.set(d.id,o); } const cambia=o.pj!==d.pj&&d.pj; Object.assign(o,{nombre:d.nombre||o.nombre||'Errante',pj:d.pj||o.pj,pag:d.pag||o.pag}); if(cambia&&o.g){ quitar(o); } return o; }

  // ---------- figuras de los demás ----------
  const G=()=>window.SENDA&&window.SENDA.scene&&window.SENDA.scene();
  function etiqueta(t){ const c=document.createElement('canvas'); c.width=256; c.height=64; const x=c.getContext('2d'); x.font='bold 30px system-ui,sans-serif'; x.textAlign='center'; x.textBaseline='middle';
    x.fillStyle='rgba(10,12,16,.7)'; const w=Math.min(250,x.measureText(t).width+28); x.fillRect(128-w/2,8,w,48); x.fillStyle='#ffd9a0'; x.fillText(t,128,33);
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false,transparent:true})); s.scale.set(1.2,0.3,1); s.renderOrder=5; return s; }
  function bocadillo(o,t){ if(o.bo){ o.g.remove(o.bo); } const s=etiqueta(t.length>26?t.slice(0,25)+'…':t); s.position.y=(o.alt||1.8)+0.65; s.scale.set(2.2,0.55,1); o.g.add(s); o.bo=s; clearTimeout(o.boT); o.boT=setTimeout(()=>{ if(o.bo){ o.g.remove(o.bo); o.bo=null; } },6000); }
  function crear(o){ const sc=G(); if(!sc||!window.THREE) return; const g=new THREE.Group(); g.name='jugador_'+o.id;
    const caps=new THREE.Mesh(new THREE.CylinderGeometry(0.28,0.28,1.5,12),new THREE.MeshStandardMaterial({color:0xffb648,roughness:0.7})); caps.position.y=0.75; g.add(caps); /* figura sencilla mientras carga (o si falla) */
    const [cu,sk]=(o.pj||'').split(':'); o.alt=ALT[cu]||1.8; o.et=etiqueta(o.nombre); o.et.position.y=o.alt+0.3; g.add(o.et); sc.add(g); o.g=g; o.vis={x:o.obj.x,y:o.obj.y,z:o.obj.z,r:o.obj.r};
    if(window.SENDA_MODELO&&o.pj) SENDA_MODELO.poner('modelos/'+cu+'.glb',[g],Object.assign({altura:ALT[cu],conservar:[o.et],ms:20000},sk?{skin:'modelos/skins/'+sk+'.jpg'}:{})).then(ok=>{ if(ok&&window.SENDA_MODELO.biblioteca) SENDA_MODELO.biblioteca('modelos/anim_teseo.glb'); }); }
  function quitar(o){ if(o.g&&o.g.parent) o.g.parent.remove(o.g); o.g=null; o.et=null; o.bo=null; }

  // ---------- bucle: mandar mi posición y mover a los demás ----------
  let ULT=null; setInterval(()=>{ if(vivo&&ULT){ ULT.m=false; enviar(ULT); } },2000); /* latido: aunque estés quieto (o con la pestaña atrás) los demás te siguen viendo */
  let ultimo='', tEnv=0, tPrev=performance.now(); const v=window.THREE?new THREE.Vector3():null, dir=window.THREE?new THREE.Vector3():null;
  function bucle(now){ requestAnimationFrame(bucle); const dt=Math.min(0.1,(now-tPrev)/1000); tPrev=now; if(!sala||!window.SENDA||!SENDA.cam) return; const cam=SENDA.cam(); if(!cam) return;
    if(vivo&&now-tEnv>125){ tEnv=now; cam.getWorldPosition(v); cam.getWorldDirection(dir); const r=Math.atan2(dir.x,dir.z), y=v.y-1.62;
      const k=[v.x.toFixed(2),y.toFixed(2),v.z.toFixed(2),r.toFixed(2)].join(','); if(k!==ultimo){ const mov=ultimo&&k.split(',').slice(0,3).join()!==ultimo.split(',').slice(0,3).join(); ultimo=k; ULT={t:'pos',pag:PAG,x:v.x,y,z:v.z,r,m:mov,mo:(window.SENDA_MONTURA&&SENDA_MONTURA())||''}; enviar(ULT); } }
    OTROS.forEach(o=>{ const aqui=!OCULTOS&&o.pag===PAG&&o.obj&&now-(o.t||0)<15000; if(!aqui){ if(o.g) o.g.visible=false; return; } if(!o.g) crear(o); if(!o.g) return; o.g.visible=true;
      const a=Math.min(1,dt*8), vv=o.vis, dx=o.obj.x-vv.x, dz=o.obj.z-vv.z, lejos=Math.hypot(dx,dz)>6; vv.x=lejos?o.obj.x:vv.x+dx*a; vv.z=lejos?o.obj.z:vv.z+dz*a; vv.y+=(o.obj.y-vv.y)*a;
      let dr=o.obj.r-vv.r; dr=Math.atan2(Math.sin(dr),Math.cos(dr)); vv.r+=dr*a; o.g.rotation.y=vv.r+Math.PI; /* las figuras miran a −z dentro de su grupo */
      const ave=o.mo&&window.__AVES?window.__AVES.find(b=>b.userData.nombre===o.mo):null;
      if(ave){ ave.position.set(vv.x,vv.y-1.43,vv.z); ave.rotation.y=vv.r+Math.PI/2; o.g.position.set(vv.x,vv.y+0.01,vv.z); } else o.g.position.set(vv.x,vv.y,vv.z); /* a lomos de un ikarú: el ave va debajo y la figura sentada */
      const anda=Math.hypot(dx,dz)>0.05&&now-(o.t||0)<600, est=ave?'Sitting_Idle_Loop':anda?'Walk_Loop':'idle'; if(window.SENDA_MODELO&&o.g.userData.modelo&&est!==o.est){ o.est=est; SENDA_MODELO.anim(o.g,est); SENDA_MODELO.monta(o.g,!!ave); } }); }

  // ---------- arranque ----------
  function iniciar(){ if(!window.SENDA||!SENDA.scene||!SENDA.cam) return;
    /* el botón sólo aparece si el servidor de salas responde (hasta que esté desplegado, no se ve nada) */
    fetch(SRV.replace(/^ws/,'http')+'/salud',{cache:'no-store'}).then(r=>{ if(r.ok) arrancar(); }).catch(()=>{}); }
  function arrancar(){ montarUI();
    fetch('modelos/indice.json').then(r=>r.json()).then(j=>{ (j.modelos||[]).forEach(m=>{ if(m.altura) ALT[m.archivo.replace('.glb','')]=m.altura; }); }).catch(()=>{});
    const q=(new URLSearchParams(location.search).get('sala')||'').toUpperCase().replace(/[^A-Z0-9]/g,''), s=SS.get('sala');
    if(s&&(!q||q===s)) entrar(s); /* seguía en una sala al cambiar de página: se vuelve a entrar sola */
    else if(q){ pan.style.display='block'; pintar(); } /* llega por un enlace de invitación: sólo falta el nombre y el personaje */
    requestAnimationFrame(bucle); }
  if(document.readyState==='complete') iniciar(); else addEventListener('load',iniciar);
  window.SENDA_JUNTOS={ sala:()=>sala, otros:()=>OTROS, yo:()=>yo, conectado:()=>vivo, pag:PAG,
    enviar:o=>enviar(Object.assign({},o,{t:'j'})), on:f=>{ JUEGO.push(f); }, ocultar:v=>{ OCULTOS=!!v; }, figura:id=>{ const o=OTROS.get(id); return o&&o.g; } }; /* para las aventuras compartidas */
})();
