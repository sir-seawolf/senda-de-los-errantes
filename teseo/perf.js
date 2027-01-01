/* Calidad y rendimiento, común al Teseo y a EP-7.
   · Calidad alta / baja (botón en el menú, se guarda en el navegador). Si no se ha elegido, se mide la fluidez
     los primeros segundos y, si va a menos de ~30 imágenes por segundo, se pasa sola a baja.
   · Solo se dibuja lo que está cerca: lo que queda lejos de la cámara pasa a una capa que no se pinta
     (no se toca su visibilidad, así que puertas, muebles y menús siguen funcionando igual).
   · En baja: resolución 1:1, sin luces puntuales (se compensa con luz ambiente) y distancia de dibujo corta.
   · Caché: un service worker guarda imágenes, modelos, música y three.js; la segunda visita carga casi al instante.
   La página expone window.SENDA con ren, scene, cam, grp, EXT y, si existen, FLY y TURM. */
(function(){ const G=window.SENDA; if(!G) return; const ren=G.ren(), scene=G.scene(), cam=G.cam(), on=k=>!!(G[k]&&G[k]());
  const PF=window.SENDA_PERFIL, KEY='teseoCalidad', $=id=>document.getElementById(id);
  let pick=PF.elegido;
  let Q=PF.nivel==='baja'?'baja':'alta', auto=!pick; /* «media» es alta sin resplandor ni recompilar: el primer escalón */
  const amb=new THREE.AmbientLight(0xfff1dc,0); scene.add(amb); let ambK=1, ambV=0; window.SENDA_RELLENO=k=>{ ambK=k; amb.intensity=ambV*k; }; /* una escena de noche puede pedir menos relleno; al salir, 1 */
  /* Matrices: three.js recalcula en cada imagen la de todos los objetos, también los ocultos y los que no se mueven (en Oasis, 8.600 para dibujar unos cientos).
     Aquí solo se recalcula lo visible que ha cambiado de sitio, de giro, de tamaño o de padre. Lo oculto se repasa por turnos (cada 32 imágenes) y lo que perf.js
     deja fuera por lejano, cada 8: su posición nunca queda vieja más de medio segundo. ?matrices=0 vuelve a lo de siempre, para comparar. */
  if(!/[?&]matrices=0/.test(location.search)){ const OM=THREE.Object3D.prototype.updateMatrixWorld, SM=THREE.SkinnedMesh.prototype.updateMatrixWorld; let F=0;
    const paso=(o,f)=>{ const v=o.visible;
      if(F>90&&(!v||o.layers.mask===2)&&((o.id+F)&(v?7:31))){ if(f) o._mz?o._mz.d=true:o.matrixWorldNeedsUpdate=true; return; }
      const u=o.updateMatrixWorld; if(u!==OM&&u!==SM){ o.updateMatrixWorld(f); return; }
      const P=o.parent; let c=o._mz, n1=false; /* n1: cambió de verdad. matrixWorldNeedsUpdate no sirve: getWorldPosition la deja puesta en todos los antepasados */
      if(o.matrixAutoUpdate){ const p=o.position, q=o.quaternion, s=o.scale;
        const e=o.matrixWorld.elements; if(!c) c=o._mz={p:null,m0:0,m1:0,m5:0,m10:0,m12:0,m13:0,m14:0,a:NaN,b:0,c:0,x:0,y:0,z:0,w:0,i:0,j:0,k:0,d:true};
        if(c.a!==p.x||c.b!==p.y||c.c!==p.z||c.x!==q.x||c.y!==q.y||c.z!==q.z||c.w!==q.w||c.i!==s.x||c.j!==s.y||c.k!==s.z
          ||c.m0!==e[0]||c.m1!==e[1]||c.m5!==e[5]||c.m10!==e[10]||c.m12!==e[12]||c.m13!==e[13]||c.m14!==e[14]){ /* otro código la movió, midió y la devolvió a su sitio: la matriz quedó a medias */
          c.a=p.x; c.b=p.y; c.c=p.z; c.x=q.x; c.y=q.y; c.z=q.z; c.w=q.w; c.i=s.x; c.j=s.y; c.k=s.z; o.updateMatrix(); n1=true; } }
      else { if(!c) c=o._mz={p:null}; n1=o.matrixWorldNeedsUpdate; }
      if(f||n1||c.d||c.p!==P){ c.p=P; c.d=false; if(P) o.matrixWorld.multiplyMatrices(P.matrixWorld,o.matrix); else o.matrixWorld.copy(o.matrix); o.matrixWorldNeedsUpdate=false; f=true;
        { const e=o.matrixWorld.elements; c.m0=e[0]; c.m1=e[1]; c.m5=e[5]; c.m10=e[10]; c.m12=e[12]; c.m13=e[13]; c.m14=e[14]; }
        if(o.isSkinnedMesh) o.bindMatrixInverse.copy(o.bindMode==='detached'?o.bindMatrix:o.matrixWorld).invert(); }
      const L=o.children; for(let i=0,n=L.length;i<n;i++) paso(L[i],f); };
    scene.updateMatrixWorld=function(f){ if(f) return OM.call(this,true); F++; this.updateMatrixWorld=OM; paso(this,false); this.updateMatrixWorld=MIA; };
    const MIA=scene.updateMatrixWorld; }
  const lay1=o=>o.traverse(c=>c.layers.set(1)), lay0=o=>o.traverse(c=>c.layers.set(0));
  let lastG=null, items=[], tAcc=0;
  // en baja se apagan las luces puntuales (el sombreador deja de calcularlas); en alta se devuelven solo las que apagamos nosotros
  function lightsOn(on){ const grp=G.grp(); if(!grp) return; grp.traverse(o=>{ if(!o.isPointLight||o.userData.clave) return; /* las luces clave (la que pinta la escena) siguen en baja */ if(!on){ if(o.visible){ o.visible=false; o.userData.qOff=true; } } else if(o.userData.qOff){ o.userData.qOff=false; o.visible=true; } });
    if(on&&G.relight) G.relight(); ambV=on||window.SENDA_LUZH?0:0.22; amb.intensity=ambV*ambK; /* con las lámparas horneadas, en baja no se pierde ninguna */ }
  // fusionar piezas: todo lo que no se mueve y comparte material se junta en una sola malla por celda de 8 m,
  // así el móvil dibuja decenas de veces en vez de cientos. Lo que la página marca como vivo (puertas, Becky...) no se toca.
  // La página puede pedir una fusión más amplia con SENDA.fusion={celda:16}: celdas de ese lado sin cortar por altura (fachadas), y los materiales que solo
  // se distinguen en el color se juntan llevando el color a los vértices. Los materiales con luz propia, los que cambian (userData.vivo) y los de SENDA.materialesVivos() van aparte.
  /* Una misma textura con distinta repetición (paredes, aceras, cristales) daba un material por pieza. La repetición se lleva a las coordenadas de cada pieza y
     todas usan una sola textura base: la imagen es la misma y se dibujan juntas. */
  const IMGID=new WeakMap(); let nImg=0; const CANALES=['map','normalMap','roughnessMap','metalnessMap','bumpMap','aoMap','alphaMap','emissiveMap'];
  const texK=t=>{ if(!t) return 0; let f=t.fuente; if(!f){ if(!t.image) return t.uuid; f=t.image.src||IMGID.get(t.image); if(!f) IMGID.set(t.image,f='i'+(++nImg)); } return [f,t.wrapS,t.wrapT,t.encoding,t.magFilter,t.minFilter,t.flipY,t.anisotropy].join(','); };
  const uvDe=m=>{ const t=CANALES.map(c=>m[c]).find(Boolean); if(!t) return null; if(t.matrixAutoUpdate) t.updateMatrix(); return t.matrix; };
  function sinRepetir(mt){ CANALES.forEach(c=>{ const o=mt[c]; if(!o) return; const t=o.clone(); t.repeat.set(1,1); t.offset.set(0,0); t.rotation=0; t.center.set(0,0); t.fuente=o.fuente; mt[c]=t; const pon=()=>{ if(!o.image){ setTimeout(pon,150); return; } t.image=o.image; if(!o.image.src||o.image.complete) t.needsUpdate=true; else o.image.addEventListener('load',()=>{ t.needsUpdate=true; },{once:true}); }; pon(); }); }
  function merge(root,keep){ const FU=G.fusion||null, MV=new Set(FU&&G.materialesVivos?G.materialesVivos():[]), MC={};
    const firma=m=>(!FU||MV.has(m)||m.userData.vivo||m.vertexColors||!m.color||(m.emissive&&m.emissive.getHex())||m.onBeforeCompile!==THREE.Material.prototype.onBeforeCompile||!/^Mesh(Standard|Basic|Lambert)Material$/.test(m.type))?null:[m.type,texK(m.map),texK(m.normalMap),texK(m.roughnessMap),texK(m.metalnessMap),texK(m.alphaMap),texK(m.aoMap),texK(m.bumpMap),m.envMap&&m.envMap.uuid,m.normalScale&&m.normalScale.x,Math.round((m.roughness||0)*10),Math.round((m.metalness||0)*10),m.side,m.toneMapped,m.fog,m.polygonOffset,m.polygonOffsetFactor,m.opacity,m.alphaTest,m.depthWrite,m.visible,m.flatShading,m.envMapIntensity].join('|'); root.updateMatrixWorld(true); const prot=new Set(); keep.forEach(o=>o&&o.traverse&&o.traverse(c=>prot.add(c)));
    const B=new Map(), cell=FU?FU.celda||16:8, v=new THREE.Vector3();
    root.traverse(o=>{ if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||prot.has(o)||!o.visible||o.renderOrder||o.name||o.userData.vivo||o.onBeforeRender!==THREE.Object3D.prototype.onBeforeRender) return; /* con nombre (otro script la busca), con esqueleto, viva o con su propio dibujo: no se funde */ /* las instancias no se funden: su geometría es una sola pieza repetida */ const m=o.material, g=o.geometry;
      if(Array.isArray(m)||m.transparent||m.vertexColors||(!g.index&&!FU)||!g.attributes.uv||!g.attributes.normal||g.morphAttributes.position) return;
      let top=o, ok=true; while(top.parent&&top.parent!==root){ top=top.parent; if(!top.visible||prot.has(top)){ ok=false; break; } } if(!ok) return; if(top===o) top=root;
      if(!g.boundingSphere) g.computeBoundingSphere(); v.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
      const s=firma(m), SE=window.SENDA_SECTORES, sala=SE?SE.salaDe(new THREE.Box3().setFromObject(o)):null, chica=FU?(g.boundingSphere.radius*o.matrixWorld.getMaxScaleOnAxis()<=2.5):false; const k=top.uuid+'|'+(s||m.uuid)+'|'+chica+(sala?'·'+sala:Math.floor(v.x/cell)+','+(FU?0:Math.floor(v.y/cell))+','+Math.floor(v.z/cell)); /* con sectores.js, lo que cabe en una sala se junta con lo de su sala */ if(!B.has(k)) B.set(k,{top,m,s,chica,list:[]}); B.get(k).list.push(o); });
    let n0=0, n1=0;
    B.forEach(({top,m,s,chica,list})=>{ if(list.length<2) return; if(window.__FUND) list.forEach(o=>__FUND.push({o,c:o.material.color&&o.material.color.getHex(),m:o.material,p:o.position.toArray(),k:list.length})); /* solo pruebas: qué se fundió, para comprobar que nadie lo cambia después */ n0+=list.length; n1++; let nv=0, ni=0; list.forEach(o=>{ nv+=o.geometry.attributes.position.count; ni+=o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count; });
      const CO=s&&list.some(o=>o.material!==m)?new Float32Array(nv*3):null, uvw=new THREE.Vector2();
      const P=new Float32Array(nv*3), N=new Float32Array(nv*3), U=new Float32Array(nv*2), I=new Uint32Array(ni), inv=new THREE.Matrix4().copy(top.matrixWorld).invert(), M4=new THREE.Matrix4(), NM=new THREE.Matrix3(); let ov=0, oi=0;
      list.forEach(o=>{ const g=o.geometry, pa=g.attributes.position, na=g.attributes.normal, ua=g.attributes.uv, ix=g.index||{count:pa.count,getX:i=>i}, cc=o.material.color, UM=CO&&uvDe(o.material); M4.multiplyMatrices(inv,o.matrixWorld); NM.getNormalMatrix(M4);
        for(let i=0;i<pa.count;i++){ v.fromBufferAttribute(pa,i).applyMatrix4(M4); P[(ov+i)*3]=v.x; P[(ov+i)*3+1]=v.y; P[(ov+i)*3+2]=v.z; v.fromBufferAttribute(na,i).applyMatrix3(NM).normalize(); N[(ov+i)*3]=v.x; N[(ov+i)*3+1]=v.y; N[(ov+i)*3+2]=v.z; U[(ov+i)*2]=ua.getX(i); U[(ov+i)*2+1]=ua.getY(i); if(UM){ uvw.set(ua.getX(i),ua.getY(i)).applyMatrix3(UM); U[(ov+i)*2]=uvw.x; U[(ov+i)*2+1]=uvw.y; } if(CO){ CO[(ov+i)*3]=cc.r; CO[(ov+i)*3+1]=cc.g; CO[(ov+i)*3+2]=cc.b; } }
        for(let i=0;i<ix.count;i++) I[oi+i]=ix.getX(i)+ov; ov+=pa.count; oi+=ix.count; o.parent.remove(o); });
      const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(P,3)); g.setAttribute('normal',new THREE.BufferAttribute(N,3)); g.setAttribute('uv',new THREE.BufferAttribute(U,2)); g.setIndex(new THREE.BufferAttribute(I,1)); g.computeBoundingSphere();
      let mt=m; if(CO){ g.setAttribute('color',new THREE.BufferAttribute(CO,3)); mt=MC[s]; if(!mt){ mt=MC[s]=m.clone(); mt.color.setRGB(1,1,1); mt.vertexColors=true; sinRepetir(mt); } }
      const mm=new THREE.Mesh(g,mt); mm.userData.merged=!chica; if(chica) mm.userData.menuda=true; /* menuda: solo piezas pequeñas; se sigue descartando por distancia, como cada una de ellas */ top.add(mm); });
    return [n0,n1]; }
  // despegar caras que coinciden: dos piezas alineadas con una cara en el mismo plano y mirando al mismo lado parpadean
  // (el ordenador no sabe cuál pintar encima). La más pequeña es el detalle (alfombra, moldura, placa): se adelanta 4 mm.
  function dezf(root){ root.updateMatrixWorld(true); const F=new Map(), bb=new THREE.Box3(), e=new THREE.Vector3(), q=new THREE.Quaternion(), sc=new THREE.Vector3(), ps=new THREE.Vector3(); let n=0;
    const aligned=m=>{ m.matrixWorld.decompose(ps,q,sc); const R=new THREE.Matrix4().makeRotationFromQuaternion(q).elements; for(let c=0;c<3;c++){ const a=Math.abs(R[c*4]),b=Math.abs(R[c*4+1]),d=Math.abs(R[c*4+2]); if(Math.max(a,b,d)<0.999) return false; } return true; };
    root.traverse(o=>{ if(!o.isMesh||o.isInstancedMesh||!o.visible||!o.geometry) return; const t=o.geometry.type; if(t!=='BoxGeometry'&&t!=='BoxBufferGeometry'&&t!=='PlaneGeometry'&&t!=='PlaneBufferGeometry') return; if(!aligned(o)) return;
      bb.setFromObject(o); const mn=bb.min.toArray(), mx=bb.max.toArray(); const flat=t.indexOf('Plane')===0;
      for(let a=0;a<3;a++){ const ext=mx[a]-mn[a]; const sides=flat?(ext<0.002?[0]:[]):[-1,1];
        if(flat&&ext<0.002){ const nrm=new THREE.Vector3(0,0,1).applyQuaternion(q).toArray(); sides[0]=Math.sign(nrm[a])||1; }
        sides.forEach(sd=>{ const pos=sd<0?mn[a]:mx[a], b=(a+1)%3, c=(a+2)%3, area=(mx[b]-mn[b])*(mx[c]-mn[c]); const key=a+'|'+sd+'|'+Math.round(pos*500);
          const f={o,a,sd,pos,b0:mn[b],b1:mx[b],c0:mn[c],c1:mx[c],area}; for(const k of [key,a+'|'+sd+'|'+(Math.round(pos*500)+1),a+'|'+sd+'|'+(Math.round(pos*500)-1)]){ const L=F.get(k); if(!L) continue;
            for(const g of L){ if(g.o===o||Math.abs(g.pos-pos)>0.0015) continue; const ob=Math.min(f.b1,g.b1)-Math.max(f.b0,g.b0), oc=Math.min(f.c1,g.c1)-Math.max(f.c0,g.c0); if(ob<0.05||oc<0.05||G.continuo&&f.o.material===g.o.material) continue; /* continuo: la página dibuja la textura por metros de mundo, así que dos paños seguidos del mismo material no parpadean y moverlos dejaría una raya */
              const mv=f.area<=g.area?f:g; if(mv.o.userData.zfDone) continue; mv.o.userData.zfDone=true; const w=mv.o.getWorldPosition(e); w.setComponent(a,w.getComponent(a)+sd*0.004); mv.o.position.copy(mv.o.parent.worldToLocal(w)); mv.o.updateMatrixWorld(true); n++; } }
          if(!F.has(key)) F.set(key,[]); F.get(key).push(f); }); } });
    return n; }
  function scan(){ items=[]; const grp=G.grp(); if(!grp) return;
    if(!grp.userData.zf){ grp.userData.zf=true; try{ const n=dezf(grp); grp.userData.zfN=n; console.info('Caras despegadas: '+n); }catch(e){ console.warn('dezf',e); } }
    if(G.keep&&!grp.userData.merged){ grp.userData.merged=true; try{ const r=merge(grp,G.keep()); console.info('Fusionadas '+r[0]+' piezas en '+r[1]+' mallas'); }catch(e){ console.warn('fusión',e); } }
    grp.updateMatrixWorld(true); const MV=new Set(); (G.keep?G.keep():[]).forEach(k=>k&&k.traverse&&k.traverse(o=>MV.add(o))); grp.traverse(o=>{ if(!o.isMesh) return; const g=o.geometry; if(!g.boundingSphere) g.computeBoundingSphere(); const sp=g.boundingSphere.clone().applyMatrix4(o.matrixWorld); items.push({o,c:sp.center,r:sp.radius,f:true,mv:MV.has(o)&&g.boundingSphere,big:o.isInstancedMesh||o.userData.merged||(sp.radius>2.5&&!o.userData.menuda)}); }); } // las instancias (repartidas por toda la escena) y lo grande (paredes, suelos, casco) siempre se dibuja
  let ligero=pick==='media'; /* primer escalón: alta sin resplandor, a resolución 1 y con menos distancia para lo menudo */
  function cull(){ const R=PF.v('lejos'), p=cam.getWorldPosition(new THREE.Vector3());
    items.forEach(it=>{ if(it.mv&&!it.big) it.c.copy(it.mv.center).applyMatrix4(it.o.matrixWorld); /* lo que se mueve (aves, puertas): donde está ahora, no donde estaba al cargar */ const near=it.big||p.distanceTo(it.c)-it.r<R; if(near!==it.f){ it.f=near; it.o.layers.set(near?0:1); } }); }
  function uncullAll(){ items.forEach(it=>{ if(!it.f){ it.f=true; it.o.layers.set(0); } }); }
  function apply(){ PF.nivel=Q==='alta'&&ligero?'media':Q; if(!(ren.xr&&ren.xr.isPresenting)){ ren.setPixelRatio(Math.min(devicePixelRatio,PF.v('resolucion'))); dispatchEvent(new Event('resize')); } lightsOn(Q==='alta');
    const b=$('bq'); if(b){ b.textContent='Calidad: '+PF.nivel; b.setAttribute('aria-pressed',String(PF.nivel==='alta')); } try{ dispatchEvent(new CustomEvent('teseo-calidad',{detail:Q})); }catch(e){} }
  /* PREPARAR LA CALIDAD BAJA: three.js escribe en cada sombreador el número de luces y la salida de color, así que al bajar se recompilaba todo en un
     solo fotograma. Aquí se compilan antes, unos pocos por fotograma, en una escena aparte con las luces que quedarán; al cambiar ya están hechos. */
  let preparando=false;
  function preparar(fin){ if(preparando) return; preparando=true; const mini=new THREE.Scene(), grp=G.grp(), LU=window.SENDA_LUCES; let np=0; mini.fog=scene.fog; mini.environment=scene.environment;
    const enGrp=o=>{ while(o){ if(o===grp) return true; o=o.parent; } return false; };
    scene.traverseVisible(o=>{ if(!o.isLight) return; if(o.isPointLight){ if(LU&&LU.NB){ return; } if(!o.layers.test(cam.layers)||(enGrp(o)&&!o.userData.clave&&!o.userData.qOff)||o.userData.qOff) return; np++; return; } if(o.layers.test(cam.layers)){ const l=o.clone(false); if(!PF.calcula(PF.dispositivo,'baja',PF.escenario).sombras) l.castShadow=false; mini.add(l); } });
    if(LU&&LU.NB) np=LU.NB; for(let i=0;i<np;i++) mini.add(new THREE.PointLight(0,0,1,1)); mini.children.forEach(l=>l.layers.set(0));
    const vis=new Set(), L=[]; scene.traverse(o=>{ if(!(o.isMesh||o.isPoints||o.isLine||o.isSprite)||!o.material||!o.geometry) return; (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{ if(!m||!m.visible) return; const k=m.uuid+(o.isSkinnedMesh?'s'+o.skeleton.bones.length:'')+(o.isInstancedMesh?'i'+!!o.instanceColor:''); if(vis.has(k)) return; vis.add(k); L.push([o,m]); }); });
    const una=([o,m])=>{ const c=m.clone(); c.onBeforeCompile=m.onBeforeCompile; c.customProgramCacheKey=m.customProgramCacheKey; let q; if(o.isSkinnedMesh){ q=new THREE.SkinnedMesh(o.geometry,c); q.skeleton=o.skeleton; q.bindMatrix=o.bindMatrix; } else if(o.isInstancedMesh){ q=new THREE.InstancedMesh(o.geometry,c,1); if(o.instanceColor) q.instanceColor=o.instanceColor; } else q=o.isSprite?new THREE.Sprite(c):o.isPoints?new THREE.Points(o.geometry,c):o.isLineSegments?new THREE.LineSegments(o.geometry,c):o.isLine?new THREE.Line(o.geometry,c):new THREE.Mesh(o.geometry,c); q.receiveShadow=o.receiveShadow; q.frustumCulled=false; return q; };
    const hechos=[], paso=()=>{ const t0=performance.now(); const n0=ren.info.programs.length; while(L.length&&performance.now()-t0<5&&ren.info.programs.length===n0){ try{ const q=una(L.pop()); mini.add(q); ren.compile(mini,cam); mini.remove(q); hechos.push(q.material); }catch(e){} }
      if(L.length) return requestAnimationFrame(paso); preparando=false; fin(); setTimeout(()=>hechos.forEach(m=>m.dispose()),4000); }; requestAnimationFrame(paso); }
  const aBaja=msg=>preparar(()=>{ Q='baja'; ligero=false; apply(); if(msg) toast(msg); });
  // botón en el menú, junto a «Por fuera»
  const be=$('bext')||$('bamb'); if(be&&!$('bq')){ const b=document.createElement('button'); b.id='bq'; b.type='button'; be.parentNode.appendChild(b);
    b.addEventListener('click',()=>{ if(preparando) return; auto=false; const N=PF.NIVELES[(PF.NIVELES.indexOf(PF.nivel)+1)%3]; try{ localStorage.setItem(KEY,N); }catch(e){} if(N==='baja'){ toast('Preparando la calidad baja…'); aBaja('Calidad baja: más fluido en móviles modestos'); } else { Q='alta'; ligero=N==='media'; apply(); toast(ligero?'Calidad media: mismas luces, sin resplandor y con menos resolución':'Calidad alta: más luces y más distancia de dibujo'); } }); }
  function toast(t){ let d=$('qtoast'); if(!d){ d=document.createElement('div'); d.id='qtoast'; d.style.cssText='position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:60;background:rgba(14,18,22,.88);color:#f0e6d2;padding:8px 14px;border-radius:10px;font:600 13px Inter,system-ui,sans-serif;pointer-events:none;transition:opacity .4s'; document.body.appendChild(d); }
    d.textContent=t; d.style.opacity=1; clearTimeout(d._t); d._t=setTimeout(()=>d.style.opacity=0,3200); }
  // medir la fluidez: de 3 a 8 s tras empezar a moverse por la nave
  let fr=0, ft=0, measured=false, prev=performance.now();
  function tick(now){ const dt=Math.min(0.25,(now-prev)/1000); prev=now;
    if(G.grp()!==lastG){ lastG=G.grp(); scan(); lightsOn(Q==='alta'); }
    const out=on('EXT')||on('FLY')||on('TURM'), st=$('start'), waiting=st&&!st.hidden&&getComputedStyle(st).display!=='none';
    if(out) uncullAll(); else if((tAcc+=dt)>0.25){ tAcc=0; cull(); if(Q==='baja') lightsOn(false); }
    if(auto&&!measured&&!waiting&&!out&&!document.hidden){ ft+=dt; if(ft>3){ fr++; if(ft>8){ measured=true; const fps=fr/(ft-3); if(fps<30&&Q==='alta'){ if(!ligero){ /* primero, lo que no obliga a recompilar; si no basta, la calidad baja */ ligero=true; apply(); fr=0; ft=0; measured=false; } else aBaja('Iba a '+Math.round(fps)+' imágenes por segundo: paso a calidad baja (puedes cambiarlo en el menú)'); } } } }
    requestAnimationFrame(tick); }
  /* TEXTURAS REPETIDAS: three.js sube a la tarjeta una copia por cada textura, aunque salgan del mismo archivo y solo cambie su repetición. Aquí las que
     comparten archivo y ajustes de muestreo pasan a usar una sola copia. Los lienzos no se tocan: un mismo lienzo puede haberse redibujado entre dos subidas. */
  /* Las imágenes que vienen dentro de un GLB no tienen dirección propia: la misma lámina en dos catálogos se reconoce por una miniatura de 24×24 y su tamaño. */
  const HUE=new WeakMap(); let lz=null; const quien=i=>{ if(i.src&&!/^blob:/.test(i.src)) return i.src; let h=HUE.get(i); if(!h){ if(!lz){ const c=document.createElement('canvas'); c.width=c.height=24; lz=c.getContext('2d'); } lz.clearRect(0,0,24,24); lz.drawImage(i,0,0,24,24); h='glb'+i.width+'x'+i.height+':'+Array.from(lz.getImageData(0,0,24,24).data).join(); HUE.set(i,h); } return h; };
  const UNA=new Map(); let unidas=0, megas=0;
  function compartir(){ const PR=ren.properties, gl=ren.getContext(), V=new Set(); if(!PR) return; scene.traverse(o=>{ if(o.material) for(const m of [].concat(o.material)) for(const k in m){ const t=m[k]; if(t&&t.isTexture&&t.version>0&&t.image&&(t.image.src&&t.image.complete||window.ImageBitmap&&t.image instanceof ImageBitmap&&t.image.width)&&!t.isVideoTexture) V.add(t); } });
    V.forEach(t=>{ const p=PR.get(t); if(p.__comun) return; const k=[quien(t.image),t.wrapS,t.wrapT,t.minFilter,t.magFilter,t.anisotropy,t.flipY,t.format,t.type,t.premultiplyAlpha,t.unpackAlignment,t.generateMipmaps,t.internalFormat].join('|');
      if(!p.__webglTexture||p.__version!==t.version) return; /* aún sin subir: a la próxima pasada */
      let c=UNA.get(k); if(!c){ c={tex:p.__webglTexture,de:new Set()}; UNA.set(k,c); } else { gl.deleteTexture(p.__webglTexture); p.__webglTexture=c.tex; ren.info.memory.textures--; unidas++; megas+=t.image.width*t.image.height*4*(t.generateMipmaps?1.333:1)/1048576; } p.__comun=true; c.de.add(t);
      const fin=()=>{ t.removeEventListener('dispose',fin); if(UNA.get(k)===c) UNA.delete(k); c.de.forEach(o=>{ if(o!==t&&PR.get(o).__webglTexture===c.tex) PR.remove(o); }); c.de.clear(); }; t.addEventListener('dispose',fin); /* si una se libera, las demás se vuelven a subir solas */ }); }
  window.SENDA_TEXTURAS={compartir,unidas:()=>unidas,megas:()=>Math.round(megas)}; [4,9,18,35,70].forEach(s=>setTimeout(()=>{ try{ compartir(); }catch(e){ console.warn('texturas',e); } },s*1000));
  apply(); requestAnimationFrame(tick);
  if('serviceWorker' in navigator&&location.protocol==='https:') navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
