/* luces.js — un número fijo de luces puntuales activas: las más cercanas a la cámara.
   three.js escribe el número de luces dentro de cada sombreador: 39 luces hacen lentos todos los materiales, y cada vez que ese número cambia
   (una tienda que termina de cargar) se recompila la escena entera con el juego parado. Aquí siempre hay N encendidas; si faltan, se completa con luces
   negras. Las que entran o salen crecen o menguan en alcance durante 0,4 s: no aparecen de golpe. No toca intensity ni visible: siguen siendo de la página.
   Se carga justo después de three.js. Uso: const L=SENDA_LUCES(scene,cam,12);  y  L(dt)  antes de cada dibujo. */
(function(){ if(!window.THREE) return; const P=THREE.PointLight, TODAS=[], FUERA=30;
  function Luz(...a){ const l=new P(...a); l.layers.set(FUERA); TODAS.push(l); return l; } Luz.prototype=P.prototype; let puesto=false;
  window.SENDA_LUCES=function(scene,cam,NA,NB){ NB=NB||3; window.SENDA_LUCES.NB=NB; let N=NA; /* NA en calidad alta, NB en baja: fijos los dos */ const act=[], neg=[], v=new THREE.Vector3(), c=new THREE.Vector3(), ult=new THREE.Vector3(1e9,0,0); let t=1; const PF=window.SENDA_PERFIL; addEventListener('senda-perfil',()=>{ const a=N; ajusta(); if(N!==a) t=1; });
    function ajusta(){ const k=PF?PF.v('luces'):1; N=k?Math.max(NB,Math.round(NA*k)):NB; /* perfiles.js */ while(act.length>N) quita(act.length-1); }
    for(let i=0;i<NA;i++){ const l=new P(0,0,1,1); l.position.set(0,-500,0); l.layers.set(FUERA); l.userData.clave=true; scene.add(l); neg.push(l); }
    const viva=l=>{ let p=l; while(p){ if(!p.visible) return false; if(p===scene) return true; p=p.parent; } return false; };
    const pon=(e,k)=>{ e.k=k; if(e.D>0) e.l.distance=Math.max(0.01,e.D*k); };
    ajusta(); return function(dt){ cam.getWorldPosition(c); const salto=ult.distanceToSquared(c)>36; t+=dt;
      if(salto||t>0.2){ t=0; ult.copy(c);
        const o=TODAS.filter(viva).map(l=>{ l.getWorldPosition(v); const a=act.find(e=>e.l===l), D=a?a.D:l.distance; return {l,D,s:v.distanceTo(c)-D*0.5-(a&&!a.sale?3:0)}; }).sort((a,b)=>a.s-b.s).slice(0,N), q=new Set(o.map(e=>e.l));
        act.forEach(e=>{ e.sale=!q.has(e.l); }); if(salto) for(let i=act.length-1;i>=0;i--) if(act[i].sale) quita(i);
        o.forEach(e=>{ if(act.length<N&&!act.some(a=>a.l===e.l)){ const a={l:e.l,D:e.D,k:0,sale:false}; act.push(a); pon(a,salto?1:0); e.l.layers.set(0); } }); }
      let n=0; for(let i=act.length-1;i>=0;i--){ const e=act[i]; if(e.sale){ if(e.k<=0||!viva(e.l)){ quita(i); continue; } pon(e,Math.max(0,e.k-dt*2.5)); } else if(e.k<1) pon(e,Math.min(1,e.k+dt*2.5)); if(viva(e.l)) n++; }
      const faltan=N-n; neg.forEach((l,i)=>l.layers.set(i<faltan?0:FUERA)); };
    function quita(i){ const e=act[i]; e.l.distance=e.D; e.l.layers.set(FUERA); act.splice(i,1); } };
  THREE.PointLight=Luz; })();
