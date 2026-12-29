/* Sectores y puertas: solo se dibuja lo que se puede ver desde donde está la cámara.
   La página declara SENDA.sectores=()=>({salas:[{id,x0,z0,x1,z1,y0,y1}], puertas:[{a,b,p:[[x,y,z]×4],abierta:()=>bool}], activo:()=>bool}).
   · Desde la sala de la cámara se recorren las puertas abiertas; cada una recorta el encuadre de lo que hay detrás.
   · Todo ocurre durante el dibujo y se deshace al terminar: la lógica, los choques, la percepción, las rutinas y los guardados no se enteran.
   · Vale para cualquier cámara que dibuje la escena: jugador, cine y monitores de seguridad, cada una con su propio recorrido.
   · Cámara fuera de las salas (exterior, torreta, plano imposible): se dibuja todo. Si la página da nombre al exterior (fuera:'calle'), la calle es una sala
     más: desde ella se ve el interior de los locales solo por su puerta o escaparate, y desde un local se ve la calle solo por ahí.
   · Las piezas repetidas (InstancedMesh), que three.js dibuja siempre enteras, se descartan si el conjunto queda fuera del encuadre.
   · Las sombras se calculan con todo puesto. Si no se ve el exterior, su mapa se renueva una vez por segundo o al andar 4 m (API.cielo, estetica.js).
   · Las paredes tocan el borde de su sala y no se ocultan nunca. ?sectores=0 lo apaga para comparar. */
(function(){ const G=window.SENDA, T=window.THREE; if(!G||!G.sectores||!T||/[?&]sectores=0/.test(location.search)) return;
  const ren=G.ren(), scene=G.scene(), D=G.sectores(), S=D.salas, P=D.puertas, porId={}, FUERA=D.fuera||null, BORDE=0.04, CERCA=1.3, MARGEN=0.04; S.forEach(s=>porId[s.id]=s);
  const b=new T.Box3(), b1=new T.Box3(), m4=new T.Matrix4(), vp=new T.Matrix4(), v=new T.Vector3(), ojo=new T.Vector3(), v4=new T.Vector4();
  const salaEn=(x,y,z)=>{ for(const s of S) if(x>=s.x0&&x<=s.x1&&z>=s.z0&&z<=s.z1&&y>=s.y0-0.02&&y<=s.y1+0.02) return s; return null; };
  const salaDe=c=>{ for(const s of S) if(c.min.x>s.x0+BORDE&&c.max.x<s.x1-BORDE&&c.min.z>s.z0+BORDE&&c.max.z<s.z1-BORDE&&c.min.y>=s.y0-0.03&&c.max.y<s.y1-0.005) return s.id; return null; };
  const cajaDe=o=>{ const g=o.geometry; if(!g.boundingBox){ g.computeBoundingBox(); const p=g.attributes.position, k=p.normalized?{Int8Array:127,Int16Array:32767,Uint8Array:255,Uint16Array:65535}[p.array.constructor.name]:0; if(k){ g.boundingBox.min.divideScalar(k); g.boundingBox.max.divideScalar(k); } } /* r128 no aplica el factor de los comprimidos */ if(!o.isInstancedMesh) return b.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
    b.makeEmpty(); for(let i=0;i<o.count;i++){ o.getMatrixAt(i,m4); b.union(b1.copy(g.boundingBox).applyMatrix4(m4.premultiply(o.matrixWorld))); } return b; };

  // ---- registro: qué pieza está en qué sala. Se repasa cada 2 s: lo que llega tarde (modelos) entra, y lo que se ha movido cambia de sala
  let F=[], A=[], E=[], REG=new WeakMap(), tReg=-1e9;
  const ver3=o=>o.isInstancedMesh?o.instanceMatrix.version+o.count*1e4:o.geometry.attributes.position.version;
  function registrar(){ F=[]; A=[]; E=[]; const baja=(o,a)=>{ if(a===2) return; const act=o.userData&&(o.userData.rig||o.userData.modelo); 
      if((act&&tienePiel(o))||(o.userData&&o.userData.sectorR)){ A.push(o); return; } /* una figura entera: se mueve, así que su sala se mira en cada fotograma */
      if((o.isMesh||o.isPoints||o.isLine)&&o.geometry&&o.geometry.attributes.position&&!o.isSkinnedMesh&&(o.frustumCulled||o.isInstancedMesh)){ const e=o.matrixWorld.elements; let r=REG.get(o);
        if(!r||r.g!==o.geometry||r.n!==ver3(o)||Math.abs(e[12]-r.x)+Math.abs(e[13]-r.y)+Math.abs(e[14]-r.z)>1e-3){ const mov=!!r&&r.g===o.geometry; cajaDe(o); r={g:o.geometry,n:ver3(o),x:e[12],y:e[13],z:e[14],mov,sala:mov?null:salaDe(b),toca:mov?null:S.filter(s=>b.max.x>s.x0-0.5&&b.min.x<s.x1+0.5&&b.max.z>s.z0-0.5&&b.min.z<s.z1+0.5&&b.max.y>s.y0-0.5&&b.min.y<s.y1+0.5).map(s=>s.id),c:b.getCenter(new T.Vector3()),r:b.getSize(v).length()/2}; REG.set(o,r); } /* lo que se mueve deja de ocultarse */
        if(r.mov||!(r.r<1e4)) {} else if(r.sala&&r.r<25) /* una pieza de 50 m se ve por más de una sala: no se oculta */ F.push({o,s:r.sala,c:r.c,r:r.r,e:[r.x,r.y,r.z],n:r.n}); else if(FUERA||(o.isInstancedMesh&&!o.frustumCulled)) E.push({o,s:FUERA,toca:r.toca,c:r.c,r:r.r,e:[r.x,r.y,r.z],n:r.n}); }
      for(const h of o.children) baja(h,a); };
    baja(scene,0); }
  const PIEL=new WeakMap(); function tienePiel(o){ let q=PIEL.get(o); if(q) return true; q=false; o.traverse(h=>{ if(h.isSkinnedMesh) q=true; }); if(q) PIEL.set(o,true); return q; }

  // ---- recorrido por las puertas: encuadre (en -1..1) por el que se ve cada sala
  const R=new Map();
  function rect(p){ let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9,det=0; for(const q of p){ v4.set(q[0],q[1],q[2],1).applyMatrix4(vp); if(v4.w<0.02){ det++; continue; } const x=v4.x/v4.w, y=v4.y/v4.w; x0=Math.min(x0,x); x1=Math.max(x1,x); y0=Math.min(y0,y); y1=Math.max(y1,y); }
    return det===p.length?null:det?[-1,-1,1,1]:[x0-MARGEN,y0-MARGEN,x1+MARGEN,y1+MARGEN]; } /* una esquina a la espalda: no se recorta */
  const lejos=p=>{ let x=0,y=0,z=0; for(const q of p){ x+=q[0]/p.length; y+=q[1]/p.length; z+=q[2]/p.length; } return Math.hypot(x-ojo.x,y-ojo.y,z-ojo.z); };
  function ver(id,r,cam,hondo){ const a=R.get(id); if(a){ if(a[0]<=r[0]&&a[1]<=r[1]&&a[2]>=r[2]&&a[3]>=r[3]) return; R.set(id,[Math.min(a[0],r[0]),Math.min(a[1],r[1]),Math.max(a[2],r[2]),Math.max(a[3],r[3])]); } else R.set(id,r);
    if(hondo>7) return; for(const p of P){ const o=p.a===id?p.b:p.b===id?p.a:null; if(!o||!p.abierta()) continue; if(lejos(p.p)<CERCA){ ver(o,r,cam,hondo+1); continue; }
      const q=rect(p.p); if(!q) continue; const c=[Math.max(r[0],q[0]),Math.max(r[1],q[1]),Math.min(r[2],q[2]),Math.min(r[3],q[3])]; if(c[0]<c[2]&&c[1]<c[3]) ver(o,c,cam,hondo+1); } }
  function seVe(r,c,rad,cam){ if(!r) return false; v4.set(c.x,c.y,c.z,1).applyMatrix4(vp); if(v4.w<-rad) return false; if(v4.w<=rad+0.05) return true; const w=v4.w-rad, e=cam.projectionMatrix.elements, dx=rad*e[0]/w*1.5, dy=rad*e[5]/w*1.5, x=v4.x/v4.w, y=v4.y/v4.w; return x+dx>r[0]&&x-dx<r[2]&&y+dy>r[1]&&y-dy<r[3]; }

  const TODO=[-1,-1,1,1], cambio=f=>{ const e=f.o.matrixWorld.elements; return Math.abs(e[12]-f.e[0])+Math.abs(e[13]-f.e[1])+Math.abs(e[14]-f.e[2])>1e-3||ver3(f.o)!==f.n; }; /* se está moviendo o cambiando: se dibuja */
  const API={salaDe,salaEn,activo:true,cielo:true,tapadas:new Set(),ms:0,vistas:[],ocultos:0,piezas:0,figuras:0}, N=[], NA=[];
  function ocultar(cam){ API.vistas=['todas']; API.ocultos=0; API.cielo=true; const yo=cam===G.cam(); if(yo) API.tapadas.clear(); if(!API.activo||(D.activo&&!D.activo())||ren.xr.isPresenting) return; cam.updateMatrixWorld(); ojo.setFromMatrixPosition(cam.matrixWorld); const s0=salaEn(ojo.x,ojo.y,ojo.z), s=s0?s0.id:FUERA; if(!s) return;
    const t=performance.now(); if(t-tReg>2000){ tReg=t; registrar(); API.piezas=F.length; API.figuras=A.length+0; }
    vp.multiplyMatrices(cam.projectionMatrix,m4.copy(cam.matrixWorld).invert()); R.clear(); ver(s,[-1,-1,1,1],cam,0); API.vistas=[...R.keys()]; API.cielo=!FUERA||R.has(FUERA);
    for(const f of E){ if(cambio(f)) continue; if(f.o.isInstancedMesh?seVe(TODO,f.c,f.r,cam)&&(!FUERA||s===FUERA||f.toca.some(k=>R.has(k))||seVe(R.get(FUERA),f.c,f.r,cam)):s===FUERA||f.toca.some(k=>R.has(k))||seVe(R.get(FUERA),f.c,f.r,cam)) continue; N.push(f.o,f.o.layers.mask); f.o.layers.mask=0; }
    for(const f of F){ if(cambio(f)) continue; if(!seVe(R.get(f.s),f.c,f.r,cam)){ N.push(f.o,f.o.layers.mask); f.o.layers.mask=0; } } /* por capas y no por «visible»: la sombra de lo fijo vigila «visible» */
    for(const o of A){ if(!o.visible) continue; v.setFromMatrixPosition(o.matrixWorld); const q=salaEn(v.x,v.y+0.1,v.z), rr=o.userData.sectorR; if(rr){ /* vehículo que se mueve o se transforma: userData.sectorR = su radio, con el origen en el suelo */ v.y+=rr*0.6; if(q&&!seVe(R.get(q.id),v,rr,cam)){ NA.push(o); o.visible=false; } continue; } if(!q){ if(!FUERA||s===FUERA) continue; let ve=false; for(const h of S) if(R.has(h.id)&&v.x+1>h.x0&&v.x-1<h.x1&&v.z+1>h.z0&&v.z-1<h.z1){ ve=true; break; } v.y+=0.95; if(!ve&&!seVe(R.get(FUERA),v,1.3,cam)){ NA.push(o); o.visible=false; } continue; } if(v.x-0.6<q.x0||v.x+0.6>q.x1||v.z-0.6<q.z0||v.z+0.6>q.z1){ let ve=!!FUERA&&R.has(FUERA)&&s!==FUERA; for(const h of S) if(R.has(h.id)&&v.x+0.6>h.x0&&v.x-0.6<h.x1&&v.z+0.6>h.z0&&v.z-0.6<h.z1&&v.y+0.1>=h.y0&&v.y<=h.y1){ ve=true; break; } if(ve) continue; } /* junto a un umbral puede asomar por los dos lados */
      else { v.y+=0.95; if(seVe(R.get(q.id),v,1.3,cam)) continue; } NA.push(o); o.visible=false; }
    API.ocultos=N.length/2+NA.length; if(yo) for(const o of NA) API.tapadas.add(o); /* modelos.js las anima a un cuarto del ritmo mientras sigan tapadas */ API.lista=API.guardar?N.filter((q,i)=>i%2===0).concat(NA):null; }
  function devolver(){ for(let i=0;i<N.length;i+=2) N[i].layers.mask=N[i+1]; N.length=0; for(const o of NA) o.visible=true; NA.length=0; }
  const m0=ren.shadowMap.render; ren.shadowMap.render=function(){ devolver(); return m0.apply(this,arguments); }; /* three.js ya ha hecho la lista de lo visible: aquí se devuelve todo, y las sombras salen completas */
  const r0=ren.render; let dentro=false;
  ren.render=function(s,c){ if(s!==scene||dentro||!c.isPerspectiveCamera) return r0.apply(this,arguments); dentro=true; const t0=performance.now(); try{ ocultar(c); API.ms=performance.now()-t0; return r0.apply(this,arguments); } finally{ devolver(); dentro=false; } };
  window.SENDA_SECTORES=API;
})();
