/* salto.js — saltar a pie, igual en todos los escenarios (interno, no es contrato). Espacio, botón «Saltar» en pantallas táctiles o botón A/cruz del mando.
   La página suma SENDA_SALTO.paso(dt,puede) a la altura de los ojos. Es un salto de verdad (gravedad 9,8): flexiona, sube medio metro, cae y amortigua. No cambia por dónde se puede pasar.
   puede=false (sentado, montado, en una escena o en turno de combate): no salta y, si estaba en el aire, vuelve al suelo. */
(function(){
  const G=9.8, V0=3.2, COGE=0.07; let y=0, v=0, est='suelo', te=0, pide=0, hunde=0, hv=0, mando=false, boton=null, puedeYa=true, ultimo=-1e9; const vale=()=>puedeYa&&performance.now()-ultimo<400&&!window.__peliCam; /* pilotando o en una escena la página deja de llamar a paso */
  const pedir=()=>{ pide=0.14; }; /* se recuerda un momento: pulsar justo antes de tocar suelo también vale */
  const escribe=e=>/^(INPUT|SELECT|TEXTAREA|BUTTON|A|SUMMARY)$/.test(e.tagName||'')||e.isContentEditable;
  addEventListener('keydown',e=>{ if(e.code!=='Space'||e.defaultPrevented||escribe(e.target)||document.querySelector('dialog[open]')) return; if(vale()){ e.preventDefault(); if(!e.repeat) pedir(); } });
  addEventListener('click',e=>{ const b=e.detail>0&&e.target.closest&&e.target.closest('button'); if(b&&document.activeElement===b) b.blur(); }); /* tras pulsar un botón con el ratón, Espacio vuelve a ser saltar; con teclado el foco no se toca */
  function tactil(){ if(boton||!matchMedia('(pointer:coarse)').matches||!document.body) return; boton=document.createElement('button'); boton.type='button'; boton.id='bsalto'; boton.textContent='Saltar';
    boton.style.cssText='position:fixed;right:16px;bottom:16px;z-index:24;min-width:76px;min-height:52px;border-radius:26px;border:1px solid rgba(255,255,255,.35);background:rgba(14,18,24,.55);color:#fff;font:700 15px Inter,sans-serif;touch-action:none'; boton.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); pedir(); }); document.body.appendChild(boton); setInterval(()=>{ const v=vale(); if(boton.hidden===v) boton.hidden=!v; },250); }
  function paso(dt,puede){ puede=puede!==false; puedeYa=puede; ultimo=performance.now(); tactil();
    try{ const g=navigator.getGamepads&&[...navigator.getGamepads()].find(q=>q&&q.mapping==='standard'), a=!!(g&&g.buttons[0]&&g.buttons[0].pressed); if(a&&!mando) pedir(); mando=a; }catch(e){}
    pide=Math.max(0,pide-dt); if(!puede){ y=v=hunde=hv=0; est='suelo'; pide=0; return 0; }
    if(est==='suelo'&&pide>0){ est='coge'; te=0; pide=0; }
    if(est==='coge'){ te+=dt; hv=-0.9; if(te>=COGE){ est='aire'; v=V0; window.SFX&&SFX('step'); } }
    else if(est==='aire'){ y+=v*dt-G*dt*dt/2; v-=G*dt; if(y<=0){ y=0; est='suelo'; hv=-Math.min(1.1,-v*0.32); v=0; window.SFX&&SFX('step'); } }
    for(let i=0,h=dt/4;i<4;i++){ hv+=(-260*hunde-26*hv)*h; hunde+=hv*h; } /* rodillas: un muelle amortiguado */
    return y+Math.max(-0.12,Math.min(0.02,hunde)); }
  window.SENDA_SALTO={paso,pedir,enAire:()=>est==='aire',alto:()=>y};
})();
