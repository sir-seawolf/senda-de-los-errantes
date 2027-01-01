/* Tiendas y mochila. Artículos y precios en tiendas.json (Plasti-Créditos, PC).
   La bolsa (PC + mochila) se guarda en el navegador y, si el servidor de salas responde, también allí bajo un código
   de 16 caracteres: con ese código tienes la misma bolsa en el PC y en el móvil.
   API: SENDA_TIENDA.abrir(id,{nombre,lema}?) · .mochilaPanel() · .bolsa() · .mochila() · .tiene(id) · .gastar(id,n) · .alUsar(id,fn)
   alUsar: la página dice qué hace un objeto al usarlo; fn() devuelve un texto (se gasta uno), false (no se puede ahora) o {no:motivo} (no se gasta y se dice por qué).
   Un artículo con «retirado» ya no se vende, pero conserva su nombre en la mochila de quien lo tenga. */
(function(){
  const K={b:'senda_bolsa',m:'senda_mochila',c:'senda_bolsa_codigo',v:'senda_bolsa_v'};
  const get=(k,d)=>{ try{ const v=localStorage.getItem(k); return v==null?d:JSON.parse(v); }catch(e){ return d; } }, set=(k,v)=>{ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} };
  const HTTP=(()=>{ let u='wss://senda-salas.pascualcaballero.workers.dev'; try{ u=localStorage.getItem('sendaSalasURL')||u; }catch(e){} return u.replace(/^ws/,'http'); })();
  let DATOS=null; const datos=()=>DATOS||(DATOS=fetch('tiendas.json').then(r=>r.json()).catch(()=>({tiendas:{},bolsaInicial:500})));
  const USOS={}, cambios=[];
  const css=document.createElement('style'); css.textContent=`
  #tdaPan{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;width:min(440px,calc(100vw - 24px));max-height:82vh;overflow:auto;background:rgba(14,16,20,.96);color:#eee;border:1px solid rgba(255,182,72,.45);border-radius:14px;padding:16px;font:14px system-ui,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.6)}
  #tdaPan h3{margin:0 0 2px;font:700 19px system-ui,sans-serif;color:#ffd9a0} #tdaPan .lema{color:#aaa;font-style:italic;margin-bottom:10px} #tdaPan .bolsa{float:right;color:#ffb648;font-weight:700}
  #tdaPan .art{display:flex;gap:10px;align-items:center;border-top:1px solid #2a2f38;padding:8px 0} #tdaPan .art div{flex:1} #tdaPan .art b{display:block} #tdaPan .art small{color:#aaa}
  #tdaPan button{padding:7px 11px;border-radius:8px;border:0;background:#ffb648;color:#1a1208;font-weight:700;cursor:pointer;white-space:nowrap} #tdaPan button:disabled{background:#444;color:#888;cursor:default} #tdaPan .sec{background:#38404c;color:#eee}
  #tdaPan .moch{margin-top:10px;font-size:13px;color:#ccc} #tdaPan .prov{color:#c89a5a;font-size:11px} #tdaPan .msg{margin-top:8px;color:#9fe0b0;min-height:1em}
  #tdaPan .sync{margin-top:12px;border-top:1px solid #2a2f38;padding-top:8px;font-size:12px;color:#999} #tdaPan .sync code{color:#ffd9a0;user-select:all} #tdaPan input{width:12em;padding:5px;border-radius:6px;border:1px solid #444;background:#111;color:#eee;font:13px monospace;text-transform:uppercase}
  #tdaMoch{position:fixed;right:12px;bottom:200px;z-index:35;font:600 15px system-ui,sans-serif;background:rgba(14,18,24,.78);color:#ffd9a0;border:1px solid rgba(255,182,72,.45);border-radius:22px;padding:8px 12px;cursor:pointer;display:none}`;
  document.head.appendChild(css);
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  let pan=null, vista=null, msg='';

  // ---- bolsa local + servidor ----
  const bolsa=()=>get(K.b,null), mochila=()=>get(K.m,{});
  function guardaLocal(pc,m){ set(K.b,pc); set(K.m,m); }
  function codigo(){ let c=get(K.c,null); if(!c){ const a=new Uint8Array(16), A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; crypto.getRandomValues(a); c=Array.from(a,x=>A[x%32]).join(''); set(K.c,c); set(K.v,0); } return c; }
  let srvOk=false, subiendo=null, pendiente=false;
  function baja(){ return fetch(HTTP+'/bolsa/'+codigo(),{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject()).then(d=>{ srvOk=true;
      if(d.v>(get(K.v,0)|0)&&d.pc!=null){ guardaLocal(d.pc,d.moch||{}); set(K.v,d.v); repinta(); } else if((get(K.v,0)|0)===0&&d.v===0&&bolsa()!=null) sube(); }).catch(()=>{ srvOk=false; }); }
  function sube(){ if(!srvOk) return; if(subiendo){ pendiente=true; return; }
    subiendo=fetch(HTTP+'/bolsa/'+codigo(),{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({v:get(K.v,0)|0,pc:bolsa()||0,moch:mochila()})})
      .then(r=>r.json().then(d=>({s:r.status,d}))).then(({s,d})=>{ if(s===200) set(K.v,d.v); else if(s===409){ guardaLocal(d.pc==null?bolsa():d.pc,d.moch||{}); set(K.v,d.v); msg='Otro dispositivo cambió la bolsa: la he puesto al día.'; repinta(); } })
      .catch(()=>{}).finally(()=>{ subiendo=null; if(pendiente){ pendiente=false; sube(); } }); }
  function cambia(pc,m){ guardaLocal(pc,m); sube(); botonMoch(); cambios.forEach(f=>{ try{ f(); }catch(e){} }); }
  function vincular(c){ c=String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,''); if(c.length!==16){ msg='El código tiene 16 letras o cifras.'; repinta(); return; }
    set(K.c,c); set(K.v,0); fetch(HTTP+'/bolsa/'+c,{cache:'no-store'}).then(r=>r.json()).then(d=>{ srvOk=true; if(d.pc!=null){ guardaLocal(d.pc,d.moch||{}); set(K.v,d.v); msg='Bolsa vinculada.'; } else { msg='Ese código está vacío: guardo ahí tu bolsa actual.'; sube(); } botonMoch(); repinta(); }).catch(()=>{ msg='No llego al servidor.'; repinta(); }); }

  // ---- uso de objetos ----
  function tiene(id){ return (mochila()[id]|0)>0; }
  function gastar(id,n){ n=n||1; const m=mochila(); if((m[id]|0)<n) return false; m[id]-=n; if(!m[id]) delete m[id]; cambia(bolsa()||0,m); return true; }
  function usar(id){ const f=USOS[id]; if(!f||!tiene(id)) return; const r=f(); if(r===false||r==null){ msg='Ahora no tiene sentido usarlo.'; } else if(r.no){ msg=r.no; } else { gastar(id); msg=String(r); window.SFX&&SFX('beep'); } repinta(); }

  // ---- paneles ----
  function nombres(D){ const n={}; Object.values(D.tiendas).forEach(t=>t.articulos.forEach(a=>n[a.id]=a.nombre)); return n; }
  function pieSync(){ return `<div class="sync">${srvOk?'☁️ Bolsa guardada en el servidor. Tu código: <code>'+codigo()+'</code><br>En otro dispositivo, escríbelo aquí: ':'Bolsa guardada solo en este navegador (el servidor no responde). Código: '}<input id="tdaCod" maxlength="19" placeholder="código"> <button class="sec" id="tdaVin">Vincular</button></div>`; }
  function listaMoch(D){ const m=mochila(), N=nombres(D); const ids=Object.keys(m); if(!ids.length) return '<div class="moch">🎒 Mochila vacía.</div>';
    return ids.map(k=>`<div class="art"><div><b>${esc(N[k]||k)} ×${m[k]}</b></div>${USOS[k]?`<button data-usar="${esc(k)}">Usar</button>`:''}</div>`).join(''); }
  function engancha(){ pan.querySelectorAll('[data-usar]').forEach(b=>b.onclick=()=>usar(b.dataset.usar)); const v=pan.querySelector('#tdaVin'); if(v) v.onclick=()=>vincular(pan.querySelector('#tdaCod').value); const x=pan.querySelector('#tdaX'); if(x) x.onclick=cerrar; }
  function pintar(D){ if(!pan) return; let b=bolsa(); if(b==null){ b=D.bolsaInicial||500; guardaLocal(b,mochila()); sube(); }
    if(vista==='mochila'){ pan.innerHTML=`<span class="bolsa">${b} PC</span><h3>🎒 Mochila</h3>${listaMoch(D)}<div class="msg">${esc(msg)}</div>${pieSync()}<button class="sec" id="tdaX" style="margin-top:10px">Cerrar</button>`; engancha(); return; }
    const T=D.tiendas[vista]; if(!T){ cerrar(); return; }
    pan.innerHTML=`<span class="bolsa">${b} PC</span><h3>${esc(COMO&&COMO.nombre||T.nombre)}</h3><div class="lema">${esc(COMO?COMO.lema||'':T.lema||'')}</div>`+
      T.articulos.filter(a=>!a.retirado).map(a=>`<div class="art"><div><b>${esc(a.nombre)}</b><small>${esc(a.desc||'')}</small>${a.provisional?'<div class="prov">precio provisional</div>':''}</div><button data-id="${esc(a.id)}"${a.precio>b?' disabled':''}>${a.precio} PC</button></div>`).join('')+
      `<h3 style="font-size:15px;margin-top:12px">🎒 Tu mochila</h3>${listaMoch(D)}<div class="msg">${esc(msg)}</div>${pieSync()}<button class="sec" id="tdaX" style="margin-top:10px">Salir de la tienda</button>`;
    pan.querySelectorAll('[data-id]').forEach(bt=>bt.onclick=()=>{ const a=T.articulos.find(x=>x.id===bt.dataset.id); const b2=bolsa(); if(!a||a.precio>b2) return; const m=mochila(); m[a.id]=(m[a.id]|0)+1; msg='Compras: '+a.nombre+'.'; window.SFX&&SFX('beep'); cambia(b2-a.precio,m); repinta(); });
    engancha(); }
  function repinta(){ if(pan) datos().then(pintar); }
  function cerrar(){ if(pan){ pan.remove(); pan=null; vista=null; msg=''; } }
  let COMO=null; function abre(v,como){ cerrar(); COMO=como||null; /* otro local con el mismo género: {nombre,lema} */ pan=document.createElement('div'); pan.id='tdaPan'; pan.setAttribute('role','dialog'); pan.textContent='Abriendo…'; document.body.appendChild(pan); vista=v;
    ['keydown','keyup'].forEach(t=>pan.addEventListener(t,e=>{ if(e.key!=='Escape') e.stopPropagation(); })); baja().then(repinta); repinta(); }
  addEventListener('keydown',e=>{ if(e.key==='Escape'&&pan) cerrar(); });
  let mb=null; function botonMoch(){ if(!document.body) return; if(!mb){ mb=document.createElement('button'); mb.id='tdaMoch'; mb.textContent='🎒'; mb.title='Mochila'; mb.onclick=()=>pan&&vista==='mochila'?cerrar():abre('mochila'); document.body.appendChild(mb); }
    mb.style.display=Object.keys(mochila()).length?'block':'none'; }
  addEventListener('load',()=>{ botonMoch(); baja(); });
  window.SENDA_TIENDA={ abrir:abre, mochilaPanel:()=>abre('mochila'), cerrar, abierta:()=>!!pan, bolsa, mochila, tiene, gastar,
    /* mover(±PC): paga o cobra fuera de una tienda. Devuelve la bolsa que queda, o null si no llega (y entonces no toca nada) */
    listo:()=>datos().then(D=>{ if(bolsa()==null) guardaLocal(D.bolsaInicial||500,mochila()); return bolsa(); }), mover:n=>{ const b=bolsa(); if(b==null||!Number.isFinite(n)||b+n<0) return null; cambia(b+n,mochila()); return b+n; },
    /* artículos de todas las tiendas, para quien venda lo mismo en otro sitio; comprar(a): paga y mete uno en la mochila */
    articulos:()=>datos().then(D=>{ const o={}; Object.values(D.tiendas).forEach(t=>t.articulos.forEach(a=>{ if(!a.retirado) o[a.id]=a; })); return o; }), comprar:a=>{ const b=bolsa(); if(b==null||!a||a.precio>b) return false; const m=mochila(); m[a.id]=(m[a.id]|0)+1; cambia(b-a.precio,m); return true; },
    alUsar:(id,fn)=>{ USOS[id]=fn; }, alCambiar:f=>cambios.push(f), codigo };
})();
