/* Móvil: en pantallas pequeñas o táctiles, el menú se compacta en una fila de iconos (el texto completo queda en
   la etiqueta accesible y en el título), arranca plegado y lo secundario (subtítulo de zona, volumen, ayuda) se oculta.
   Independiente: cada página funciona sin este archivo. */
(function(){
  const MQ=matchMedia('(max-width:820px), (pointer:coarse)'); if(!MQ.matches) return;
  // iconos por palabra clave para los botones que no empiezan por un emoji
  const ICON=[[/música/i,'♪'],[/sonido/i,'🔊'],[/viaje/i,'🧭'],[/aventura|modo libre|ficha/i,'🎲'],[/de día|día/i,'☀'],[/de noche|noche/i,'🌙'],
    [/reinici/i,'↺'],[/superior|planta|nivel/i,'⇅'],[/vida/i,'♥'],[/hangar/i,'🚀'],[/casa/i,'🏠'],[/selva|jungla/i,'🌴'],[/cap\.|capítulo|película/i,'🎬'],
    [/plano|mapa/i,'🗺'],[/salir|volver/i,'↩'],[/campaña|entrar|login/i,'👤'],[/subir|azotea|cabina/i,'⬆'],[/acción|combate/i,'⚔'],[/rescate/i,'⛓'],[/taller/i,'🔧'],[/tormenta/i,'⛈'],
    [/viaj/i,'🧭'],[/por fuera|exterior/i,'🛰'],[/operativo/i,'⚙'],[/pecio/i,'🕳'],[/muebles/i,'🪑'],[/^\d+ · /,null]];
  const EMO=/^(\p{Extended_Pictographic}|[♪♥☀↺⇅↩▶✚✂])️?/u;
  function icono(b){ const t=(b.dataset.full!=null&&b.textContent===b.dataset.ico)?b.dataset.full:b.textContent.trim(); if(!t) return;
    let ico=(t.match(EMO)||[])[0]; if(!ico){ const r=ICON.find(([re])=>re.test(t)); ico=r&&r[1]?r[1]:(t.match(/^\d+/)||[t.slice(0,2)])[0]; }
    if(/^▶/.test(t)){ const n=t.match(/\d+/); ico='🎬'+(n?n[0]:''); } /* «▶ Cap. 2 · …» → 🎬2 */
    b.dataset.full=t; b.dataset.ico=ico; if(b.textContent!==ico) b.textContent=ico; b.title=t; b.setAttribute('aria-label',t); }
  function todo(){ document.querySelectorAll('#tog button, #left > button').forEach(b=>{ if(!b.closest('#bmenu')) icono(b); }); }
  const css=document.createElement('style'); css.textContent=`
  body.movil #tog{display:flex!important;flex-direction:row!important;flex-wrap:wrap;gap:6px;padding:6px!important}
  body.movil #tog > *:not(button):not(input){flex-basis:100%}
  body.movil #tog button{width:auto!important;min-width:42px;height:42px;display:inline-flex!important;align-items:center;justify-content:center;padding:0 8px!important;font-size:20px!important;line-height:1;flex:0 0 auto;margin:0!important}
  body.movil #tog input[type=range], body.movil #ra, body.movil #help{display:none!important}
  body.movil #room b{font-size:15px!important}
  body.movil #map canvas{width:52px!important;height:auto!important;transition:width .2s}
  body.movil #map{opacity:.6;padding:3px!important;transition:opacity .2s}
  body.movil #map.grande{opacity:1;z-index:40}
  body.movil #map.grande canvas{width:auto!important;height:min(62vh,480px)!important;max-width:70vw}
  body.movil.min #tog{display:none!important}
  body.movil #tog{background:rgba(14,18,24,.62)!important;backdrop-filter:blur(3px)}
  body.movil #tog button{background-color:rgba(30,36,46,.7)}
  body.movil #note{font-size:13px!important;max-width:calc(100% - 24px)!important;left:12px!important;transform:none!important}
  body.movil #bag{font-size:12px!important;max-width:46vw}`;
  document.head.appendChild(css);
  addEventListener('DOMContentLoaded',()=>{ document.body.classList.add('movil');
    // arranca plegado: solo el título y el botón de desplegar
    const bm=document.getElementById('bmenu'); if(bm&&!document.body.classList.contains('min')) bm.click();
    // al elegir algo en el menú, se recoge solo para dejar ver la escena (salvo el volumen, que se ajusta a ratos)
    const tg=document.getElementById('tog'); if(tg&&bm) tg.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b||b===bm) return; clearTimeout(tg._r); tg._r=setTimeout(()=>{ if(!document.body.classList.contains('min')) bm.click(); },700); });
    // minimapa: pequeño y medio transparente; el primer toque lo agranda, el segundo salta a la sala; se encoge solo a los 6 s
    const mp=document.getElementById('map'); if(mp){ const enc=()=>mp.classList.remove('grande');
      mp.addEventListener('click',e=>{ if(!mp.classList.contains('grande')){ e.stopPropagation(); e.preventDefault(); mp.classList.add('grande'); } clearTimeout(mp._t); mp._t=setTimeout(enc,6000); },true);
      addEventListener('pointerdown',e=>{ if(mp.classList.contains('grande')&&!mp.contains(e.target)) enc(); },true); }
    todo(); const tog=document.getElementById('tog'); if(tog) new MutationObserver(()=>{ clearTimeout(todo.t); todo.t=setTimeout(todo,60); }).observe(tog,{childList:true,subtree:true,characterData:true}); });
})();
