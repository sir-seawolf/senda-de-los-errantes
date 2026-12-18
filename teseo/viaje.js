/* Viajes entre zonas: efecto de salto y botón «🧭 Viajes» en el menú de cada página.
   Independiente: cada página funciona sin este archivo; si está, añade el botón y window.viajar(url). */
(function(){
  function warp(dir,done){ const w=document.createElement('canvas'); w.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:60;pointer-events:none'; document.body.appendChild(w);
    const W=w.width=innerWidth, H=w.height=innerHeight, g=w.getContext('2d'), D=Math.hypot(W,H)/2, st=[...Array(320)].map(()=>({a:Math.random()*6.283,r:0.04+Math.random()*0.9,s:0.4+Math.random()})), T=dir>0?1500:1200, t0=performance.now();
    (function f(now){ const k=Math.min(1,(now-t0)/T), p=dir>0?k*k:Math.pow(1-k,1.6); g.clearRect(0,0,W,H); g.fillStyle=`rgba(2,6,14,${Math.min(1,p*1.6)})`; g.fillRect(0,0,W,H); g.lineCap='round';
      st.forEach(s=>{ const r0=s.r*D*(0.3+p*0.9), len=p*p*D*0.9*s.s+2; g.strokeStyle=`rgba(${170+s.s*50|0},${210+s.s*30|0},255,${Math.min(1,p*1.5)})`; g.lineWidth=1+s.s*1.6*p; g.beginPath(); g.moveTo(W/2+Math.cos(s.a)*r0,H/2+Math.sin(s.a)*r0); g.lineTo(W/2+Math.cos(s.a)*(r0+len),H/2+Math.sin(s.a)*(r0+len)); g.stroke(); });
      if(p>0.82){ g.fillStyle=`rgba(220,240,255,${(p-0.82)/0.18*0.95})`; g.fillRect(0,0,W,H); }
      if(k<1) requestAnimationFrame(f); else { if(dir<0) w.remove(); if(done) done(); } })(t0); }
  window.viajar=url=>warp(1,()=>{ location.href=url; });
  window.llegada=()=>warp(-1);
  addEventListener('DOMContentLoaded',()=>{ const tog=document.getElementById('tog'); if(!tog||document.getElementById('bviajes')) return;
    const b=document.createElement('button'); b.id='bviajes'; b.type='button'; b.textContent='🧭 Viajes y episodios'; b.style.cssText='background:#2a1c38;border-color:#b48cff;color:#f0e6ff';
    b.addEventListener('click',()=>window.viajar('viajes.html')); tog.appendChild(b); });
})();
