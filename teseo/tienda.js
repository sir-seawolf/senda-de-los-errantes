/* Tiendas: entrar a comprar en los locales. Los artículos y precios están en tiendas.json (Plasti-Créditos, PC).
   La bolsa y la mochila se guardan en este navegador (localStorage) y valen para todas las páginas.
   Uso: SENDA_TIENDA.abrir('repuestos'). SENDA_TIENDA.mochila() devuelve {id:cantidad}; SENDA_TIENDA.bolsa() los PC que quedan. */
(function(){
  const K={b:'senda_bolsa',m:'senda_mochila'}, get=(k,d)=>{ try{ const v=localStorage.getItem(k); return v==null?d:JSON.parse(v); }catch(e){ return d; } }, set=(k,v)=>{ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} };
  let DATOS=null; const datos=()=>DATOS||(DATOS=fetch('tiendas.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>({tiendas:{},bolsaInicial:500})));
  const css=document.createElement('style'); css.textContent=`
  #tdaPan{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;width:min(440px,calc(100vw - 24px));max-height:82vh;overflow:auto;background:rgba(14,16,20,.96);color:#eee;border:1px solid rgba(255,182,72,.45);border-radius:14px;padding:16px;font:14px system-ui,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.6)}
  #tdaPan h3{margin:0 0 2px;font:700 19px system-ui,sans-serif;color:#ffd9a0} #tdaPan .lema{color:#aaa;font-style:italic;margin-bottom:10px} #tdaPan .bolsa{float:right;color:#ffb648;font-weight:700}
  #tdaPan .art{display:flex;gap:10px;align-items:center;border-top:1px solid #2a2f38;padding:8px 0} #tdaPan .art div{flex:1} #tdaPan .art b{display:block} #tdaPan .art small{color:#aaa}
  #tdaPan button{padding:7px 11px;border-radius:8px;border:0;background:#ffb648;color:#1a1208;font-weight:700;cursor:pointer;white-space:nowrap} #tdaPan button:disabled{background:#444;color:#888;cursor:default} #tdaPan .sec{background:#38404c;color:#eee}
  #tdaPan .moch{margin-top:10px;font-size:13px;color:#ccc} #tdaPan .prov{color:#c89a5a;font-size:11px}`;
  document.head.appendChild(css);
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  let pan=null, abierta=null;
  function bolsa(){ return get(K.b,null); }
  function cerrar(){ if(pan){ pan.remove(); pan=null; abierta=null; } }
  function pintar(D,id){ const T=D.tiendas[id]; if(!T) return; let b=bolsa(); if(b==null){ b=D.bolsaInicial||500; set(K.b,b); } const moch=get(K.m,{});
    const nombres={}; Object.values(D.tiendas).forEach(t=>t.articulos.forEach(a=>nombres[a.id]=a.nombre));
    pan.innerHTML=`<span class="bolsa">${b} PC</span><h3>${esc(T.nombre)}</h3><div class="lema">${esc(T.lema||'')}</div>`+
      T.articulos.map(a=>`<div class="art"><div><b>${esc(a.nombre)}</b><small>${esc(a.desc||'')}</small>${a.provisional?'<div class="prov">precio provisional</div>':''}</div><button data-id="${esc(a.id)}"${a.precio>b?' disabled':''}>${a.precio} PC</button></div>`).join('')+
      `<div class="moch">🎒 Mochila: ${Object.keys(moch).length?Object.entries(moch).map(([k,n])=>esc(nombres[k]||k)+' ×'+n).join(', '):'vacía'}</div><button class="sec" id="tdaX" style="margin-top:10px">Salir de la tienda</button>`;
    pan.querySelectorAll('.art button').forEach(bt=>bt.onclick=()=>{ const a=T.articulos.find(x=>x.id===bt.dataset.id); let b2=bolsa(); if(!a||a.precio>b2) return; b2-=a.precio; set(K.b,b2); const m=get(K.m,{}); m[a.id]=(m[a.id]||0)+1; set(K.m,m); window.SFX&&SFX('beep'); pintar(D,id); });
    pan.querySelector('#tdaX').onclick=cerrar; }
  function abrir(id){ cerrar(); pan=document.createElement('div'); pan.id='tdaPan'; pan.setAttribute('role','dialog'); pan.textContent='Abriendo…'; document.body.appendChild(pan); abierta=id;
    pan.addEventListener('keydown',e=>e.stopPropagation()); datos().then(D=>{ if(abierta===id) pintar(D,id); }); }
  addEventListener('keydown',e=>{ if(e.key==='Escape'&&pan) cerrar(); });
  window.SENDA_TIENDA={ abrir, cerrar, abierta:()=>!!pan, bolsa:()=>bolsa(), mochila:()=>get(K.m,{}) };
})();
