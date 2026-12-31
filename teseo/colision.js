/* colision.js — volumen físico de lo que se ve y la página no tenía declarado (interno).
   Tres cosas distintas: lo que se ve (mallas), lo que ocupa (obst de la página + colisiones/<página>.json) y con qué se interactúa (cada escena).
   colisiones/<página>.json lo genera JUEGO_QS/TESEO_XR/pruebas_navegador/colisiones.py con HORNEAR=1: cajas [x0,z0,x1,z1,y0,y1] en metros, y0/y1 el suelo desde el que estorban.
   La página lo consulta en su función de paso:  …&&!(window.SENDA_COL&&SENDA_COL.choca(x,z,y))
   Si el jugador ya está dentro de una caja (llegó por un salto o una escena), no lo retiene: solo impide entrar. Sin el archivo, todo sigue como antes. */
(function(){
  const pag=(location.pathname.split('/').pop()||'index.html').replace(/\.html$/,'')||'index', DATOS=/^(xr|nave|experimental)$/.test(pag)?'index':pag, G=new Map(), L=[], R=0.16, N=4; let ex=false;
  const mete=b=>{ const i=L.push(b)-1; for(let x=Math.floor((b[0]-R)/N);x<=Math.floor((b[2]+R)/N);x++) for(let z=Math.floor((b[1]-R)/N);z<=Math.floor((b[3]+R)/N);z++){ const k=x*4096+z, q=G.get(k); q?q.push(i):G.set(k,[i]); } };
  const dentro=(x,z,y)=>{ const q=G.get(Math.floor(x/N)*4096+Math.floor(z/N)); if(!q) return false; for(const i of q){ const b=L[i]; if(b&&x>b[0]-R&&x<b[2]+R&&z>b[1]-R&&z<b[3]+R&&y>b[4]-0.3&&y<b[5]+0.3) return true; } return false; };
  function choca(x,z,y){ if(!ex||!dentro(x,z,y||0)) return false; const p=window.SENDA&&SENDA.yo&&SENDA.yo(); return !(p&&dentro(p[0],p[1],p[2]||0)); }
  const listo=(window.__sinHorno?Promise.resolve({ok:false}):fetch('colisiones/'+DATOS+'.json')).then(r=>r.ok?r.json():null).then(j=>{ if(j&&j.cajas){ j.cajas.forEach(mete); ex=true; } return L.length; }).catch(()=>0);
  window.SENDA_COL={choca,dentro,listo,cajas:L,poner:b=>{ mete(b); ex=true; return L.length-1; },quitar:i=>{ L[i]=null; }};
})();
