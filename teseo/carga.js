/* Pantalla de carga común: tapa la escena hasta que han llegado modelos, texturas y objetos del catálogo,
   para no ver caer objetos, personajes que aparecen ni texturas que cambian. Cuenta lo que pide THREE.DefaultLoadingManager
   (texturas y modelos glTF) y espera a que pase un rato sin peticiones nuevas. Tras unos segundos ofrece «Entrar ya»;
   y si algo se atasca, se abre sola a los 30 s. Va antes que three.min.js en cada página. */
(function(){
  const css=document.createElement('style'); css.textContent=`
  #cargaSenda{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:radial-gradient(ellipse at center,#1a1f27 0%,#07090c 75%);color:#e8dcc8;font:15px system-ui,sans-serif;transition:opacity .6s}
  #cargaSenda.fuera{opacity:0;pointer-events:none} #cargaSenda h2{margin:0;font:700 22px system-ui,sans-serif;color:#ffd9a0;letter-spacing:.5px;text-align:center;padding:0 16px}
  #cargaSenda .barra{width:min(360px,76vw);height:6px;background:#2a2f38;border-radius:3px;overflow:hidden} #cargaSenda .barra i{display:block;height:100%;width:0;background:#ffb648;transition:width .3s}
  #cargaSenda .msg{font-size:13px;color:#a9a090;text-align:center;padding:0 16px} #cargaSenda button{display:none;margin-top:6px;padding:8px 14px;border-radius:9px;border:1px solid rgba(255,182,72,.5);background:transparent;color:#ffd9a0;font:600 14px system-ui,sans-serif;cursor:pointer}`;
  document.head.appendChild(css);
  const ov=document.createElement('div'); ov.id='cargaSenda'; ov.setAttribute('role','status');
  ov.innerHTML=`<h2>${(document.title||'La Senda').replace(/[<>&]/g,'')}</h2><div class="barra"><i></i></div><div class="msg">Preparando el escenario…</div><button type="button">Entrar ya</button>`;
  const pon=()=>{ (document.body||document.documentElement).appendChild(ov); }; if(document.body) pon(); else document.addEventListener('DOMContentLoaded',pon);
  const barra=ov.querySelector('i'), msg=ov.querySelector('.msg'), bt=ov.querySelector('button');
  let cargada=false, abierta=false, l=0, t=0, ultimo=performance.now(); const t0=performance.now();
  function abrir(){ if(abierta) return; abierta=true; barra.style.width='100%'; msg.textContent='Listo.'; ov.classList.add('fuera'); setTimeout(()=>ov.remove(),700); window.dispatchEvent(new Event('senda-cargada')); }
  bt.onclick=abrir;
  function enganchar(){ if(!window.THREE||!THREE.DefaultLoadingManager) return false; const M=THREE.DefaultLoadingManager, pS=M.onStart, pP=M.onProgress, pL=M.onLoad;
    M.onStart=function(u,a,b){ l=a; t=b; ultimo=performance.now(); pS&&pS.apply(this,arguments); };
    M.onProgress=function(u,a,b){ l=a; t=b; ultimo=performance.now(); pP&&pP.apply(this,arguments); };
    M.onLoad=function(){ l=t; ultimo=performance.now(); pL&&pL.apply(this,arguments); }; return true; }
  let ok=false; const intenta=()=>{ if(!ok) ok=enganchar(); }; intenta(); document.addEventListener('DOMContentLoaded',intenta);
  addEventListener('load',()=>{ intenta(); cargada=true; ultimo=performance.now(); });
  (function mira(){ if(abierta) return; const now=performance.now(), seg=(now-t0)/1000;
    const k=t?l/t:0; barra.style.width=Math.round((cargada?0.35+0.65*k:0.3*Math.min(1,seg/6))*100)+'%';
    msg.textContent=t?`Cargando modelos y texturas… ${l} de ${t}`:'Preparando el escenario…';
    if(seg>7) bt.style.display='inline-block';
    if((cargada&&l>=t&&now-ultimo>900&&seg>1.5&&!(window.SENDA_PINTA&&SENDA_PINTA.espera))||seg>30) return abrir(); /* SENDA_PINTA: falta la primera imagen */ /* sin peticiones nuevas durante casi un segundo: ya está todo */
    setTimeout(mira,150); })();
  window.SENDA_CARGA={ lista:()=>abierta, abrir };
})();
