/* Calidad y rendimiento, común al Teseo y a EP-7.
   · Calidad alta / baja (botón en el menú, se guarda en el navegador). Si no se ha elegido, se mide la fluidez
     los primeros segundos y, si va a menos de ~30 imágenes por segundo, se pasa sola a baja.
   · Solo se dibuja lo que está cerca: lo que queda lejos de la cámara pasa a una capa que no se pinta
     (no se toca su visibilidad, así que puertas, muebles y menús siguen funcionando igual).
   · En baja: resolución 1:1, sin luces puntuales (se compensa con luz ambiente) y distancia de dibujo corta.
   · Caché: un service worker guarda imágenes, modelos, música y three.js; la segunda visita carga casi al instante.
   La página expone window.SENDA con ren, scene, cam, grp, EXT y, si existen, FLY y TURM. */
(function(){ const G=window.SENDA; if(!G) return; const ren=G.ren(), scene=G.scene(), cam=G.cam(), on=k=>!!(G[k]&&G[k]());
  const KEY='teseoCalidad', $=id=>document.getElementById(id);
  let pick=null; try{ pick=localStorage.getItem(KEY); }catch(e){}
  const weak=matchMedia('(pointer:coarse)').matches&&((navigator.deviceMemory||4)<=4||(navigator.hardwareConcurrency||4)<=4);
  let Q=pick||(weak?'baja':'alta'), auto=!pick;
  const amb=new THREE.AmbientLight(0xfff1dc,0); scene.add(amb);
  const lay1=o=>o.traverse(c=>c.layers.set(1)), lay0=o=>o.traverse(c=>c.layers.set(0));
  let lastG=null, items=[], tAcc=0;
  // en baja se apagan las luces puntuales (el sombreador deja de calcularlas); en alta se devuelven solo las que apagamos nosotros
  function lightsOn(on){ const grp=G.grp(); if(!grp) return; grp.traverse(o=>{ if(!o.isPointLight||o.userData.clave) return; /* las luces clave (la que pinta la escena) siguen en baja */ if(!on){ if(o.visible){ o.visible=false; o.userData.qOff=true; } } else if(o.userData.qOff){ o.userData.qOff=false; o.visible=true; } });
    if(on&&G.relight) G.relight(); amb.intensity=on?0:0.22; }
  // fusionar piezas: todo lo que no se mueve y comparte material se junta en una sola malla por celda de 8 m,
  // así el móvil dibuja decenas de veces en vez de cientos. Lo que la página marca como vivo (puertas, Becky...) no se toca.
  // La página puede pedir una fusión más amplia con SENDA.fusion={celda:16}: celdas de ese lado sin cortar por altura (fachadas), y los materiales que solo
  // se distinguen en el color se juntan llevando el color a los vértices. Los materiales con luz propia, los que cambian (userData.vivo) y los de SENDA.materialesVivos() van aparte.
  function merge(root,keep){ const FU=G.fusion||null, MV=new Set(FU&&G.materialesVivos?G.materialesVivos():[]), MC={};
    const firma=m=>(!FU||MV.has(m)||m.userData.vivo||m.vertexColors||!m.color||(m.emissive&&m.emissive.getHex())||m.onBeforeCompile!==THREE.Material.prototype.onBeforeCompile||!/^Mesh(Standard|Basic|Lambert)Material$/.test(m.type))?null:[m.type,m.map&&m.map.uuid,m.normalMap&&m.normalMap.uuid,m.roughnessMap&&m.roughnessMap.uuid,m.alphaMap&&m.alphaMap.uuid,m.aoMap&&m.aoMap.uuid,m.bumpMap&&m.bumpMap.uuid,m.envMap&&m.envMap.uuid,m.normalScale&&m.normalScale.x,Math.round((m.roughness||0)*10),Math.round((m.metalness||0)*10),m.side,m.toneMapped,m.fog,m.polygonOffset,m.polygonOffsetFactor,m.opacity,m.alphaTest,m.depthWrite,m.visible,m.flatShading,m.envMapIntensity].join('|'); root.updateMatrixWorld(true); const prot=new Set(); keep.forEach(o=>o&&o.traverse&&o.traverse(c=>prot.add(c)));
    const B=new Map(), cell=FU?FU.celda||16:8, v=new THREE.Vector3();
    root.traverse(o=>{ if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||prot.has(o)||!o.visible||o.renderOrder||o.name||o.userData.vivo||o.onBeforeRender!==THREE.Object3D.prototype.onBeforeRender) return; /* con nombre (otro script la busca), con esqueleto, viva o con su propio dibujo: no se funde */ /* las instancias no se funden: su geometría es una sola pieza repetida */ const m=o.material, g=o.geometry;
      if(Array.isArray(m)||m.transparent||m.vertexColors||(!g.index&&!FU)||!g.attributes.uv||!g.attributes.normal||g.morphAttributes.position) return;
      let top=o, ok=true; while(top.parent&&top.parent!==root){ top=top.parent; if(!top.visible||prot.has(top)){ ok=false; break; } } if(!ok) return; if(top===o) top=root;
      if(!g.boundingSphere) g.computeBoundingSphere(); v.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
      const s=firma(m), chica=FU?(g.boundingSphere.radius*o.matrixWorld.getMaxScaleOnAxis()<=2.5):false; const k=top.uuid+'|'+(s||m.uuid)+'|'+chica+Math.floor(v.x/cell)+','+(FU?0:Math.floor(v.y/cell))+','+Math.floor(v.z/cell); if(!B.has(k)) B.set(k,{top,m,s,chica,list:[]}); B.get(k).list.push(o); });
    let n0=0, n1=0;
    B.forEach(({top,m,s,chica,list})=>{ if(list.length<2) return; n0+=list.length; n1++; let nv=0, ni=0; list.forEach(o=>{ nv+=o.geometry.attributes.position.count; ni+=o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count; });
      const CO=s&&list.some(o=>o.material!==m)?new Float32Array(nv*3):null;
      const P=new Float32Array(nv*3), N=new Float32Array(nv*3), U=new Float32Array(nv*2), I=new Uint32Array(ni), inv=new THREE.Matrix4().copy(top.matrixWorld).invert(), M4=new THREE.Matrix4(), NM=new THREE.Matrix3(); let ov=0, oi=0;
      list.forEach(o=>{ const g=o.geometry, pa=g.attributes.position, na=g.attributes.normal, ua=g.attributes.uv, ix=g.index||{count:pa.count,getX:i=>i}, cc=o.material.color; M4.multiplyMatrices(inv,o.matrixWorld); NM.getNormalMatrix(M4);
        for(let i=0;i<pa.count;i++){ v.fromBufferAttribute(pa,i).applyMatrix4(M4); P[(ov+i)*3]=v.x; P[(ov+i)*3+1]=v.y; P[(ov+i)*3+2]=v.z; v.fromBufferAttribute(na,i).applyMatrix3(NM).normalize(); N[(ov+i)*3]=v.x; N[(ov+i)*3+1]=v.y; N[(ov+i)*3+2]=v.z; U[(ov+i)*2]=ua.getX(i); U[(ov+i)*2+1]=ua.getY(i); if(CO){ CO[(ov+i)*3]=cc.r; CO[(ov+i)*3+1]=cc.g; CO[(ov+i)*3+2]=cc.b; } }
        for(let i=0;i<ix.count;i++) I[oi+i]=ix.getX(i)+ov; ov+=pa.count; oi+=ix.count; o.parent.remove(o); });
      const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(P,3)); g.setAttribute('normal',new THREE.BufferAttribute(N,3)); g.setAttribute('uv',new THREE.BufferAttribute(U,2)); g.setIndex(new THREE.BufferAttribute(I,1)); g.computeBoundingSphere();
      let mt=m; if(CO){ g.setAttribute('color',new THREE.BufferAttribute(CO,3)); mt=MC[s]; if(!mt){ mt=MC[s]=m.clone(); mt.color.setRGB(1,1,1); mt.vertexColors=true; } }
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
            for(const g of L){ if(g.o===o||Math.abs(g.pos-pos)>0.0015) continue; const ob=Math.min(f.b1,g.b1)-Math.max(f.b0,g.b0), oc=Math.min(f.c1,g.c1)-Math.max(f.c0,g.c0); if(ob<0.05||oc<0.05) continue;
              const mv=f.area<=g.area?f:g; if(mv.o.userData.zfDone) continue; mv.o.userData.zfDone=true; const w=mv.o.getWorldPosition(e); w.setComponent(a,w.getComponent(a)+sd*0.004); mv.o.position.copy(mv.o.parent.worldToLocal(w)); mv.o.updateMatrixWorld(true); n++; } }
          if(!F.has(key)) F.set(key,[]); F.get(key).push(f); }); } });
    return n; }
  function scan(){ items=[]; const grp=G.grp(); if(!grp) return;
    if(!grp.userData.zf){ grp.userData.zf=true; try{ const n=dezf(grp); grp.userData.zfN=n; console.info('Caras despegadas: '+n); }catch(e){ console.warn('dezf',e); } }
    if(G.keep&&!grp.userData.merged){ grp.userData.merged=true; try{ const r=merge(grp,G.keep()); console.info('Fusionadas '+r[0]+' piezas en '+r[1]+' mallas'); }catch(e){ console.warn('fusión',e); } }
    grp.updateMatrixWorld(true); grp.traverse(o=>{ if(!o.isMesh) return; const g=o.geometry; if(!g.boundingSphere) g.computeBoundingSphere(); const sp=g.boundingSphere.clone().applyMatrix4(o.matrixWorld); items.push({o,c:sp.center,r:sp.radius,f:true,big:o.isInstancedMesh||o.userData.merged||(sp.radius>2.5&&!o.userData.menuda)}); }); } // las instancias (repartidas por toda la escena) y lo grande (paredes, suelos, casco) siempre se dibuja
  function cull(){ const R=Q==='alta'?40:22, p=cam.getWorldPosition(new THREE.Vector3());
    items.forEach(it=>{ const near=it.big||p.distanceTo(it.c)-it.r<R; if(near!==it.f){ it.f=near; it.o.layers.set(near?0:1); } }); }
  function uncullAll(){ items.forEach(it=>{ if(!it.f){ it.f=true; it.o.layers.set(0); } }); }
  function apply(){ ren.setPixelRatio(Math.min(devicePixelRatio,Q==='alta'?2:1)); dispatchEvent(new Event('resize')); lightsOn(Q==='alta');
    const b=$('bq'); if(b){ b.textContent='Calidad: '+Q; b.setAttribute('aria-pressed',String(Q==='alta')); } try{ dispatchEvent(new CustomEvent('teseo-calidad',{detail:Q})); }catch(e){} }
  // botón en el menú, junto a «Por fuera»
  const be=$('bext'); if(be&&!$('bq')){ const b=document.createElement('button'); b.id='bq'; b.type='button'; be.parentNode.appendChild(b);
    b.addEventListener('click',()=>{ Q=Q==='alta'?'baja':'alta'; auto=false; try{ localStorage.setItem(KEY,Q); }catch(e){} apply(); toast(Q==='alta'?'Calidad alta: más luces y más distancia de dibujo':'Calidad baja: más fluido en móviles modestos'); }); }
  function toast(t){ let d=$('qtoast'); if(!d){ d=document.createElement('div'); d.id='qtoast'; d.style.cssText='position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:60;background:rgba(14,18,22,.88);color:#f0e6d2;padding:8px 14px;border-radius:10px;font:600 13px Inter,system-ui,sans-serif;pointer-events:none;transition:opacity .4s'; document.body.appendChild(d); }
    d.textContent=t; d.style.opacity=1; clearTimeout(d._t); d._t=setTimeout(()=>d.style.opacity=0,3200); }
  // medir la fluidez: de 3 a 8 s tras empezar a moverse por la nave
  let fr=0, ft=0, measured=false, prev=performance.now();
  function tick(now){ const dt=Math.min(0.25,(now-prev)/1000); prev=now;
    if(G.grp()!==lastG){ lastG=G.grp(); scan(); lightsOn(Q==='alta'); }
    const out=on('EXT')||on('FLY')||on('TURM'), st=$('start'), waiting=st&&!st.hidden&&getComputedStyle(st).display!=='none';
    if(out) uncullAll(); else if((tAcc+=dt)>0.25){ tAcc=0; cull(); if(Q==='baja') lightsOn(false); }
    if(auto&&!measured&&!waiting&&!out&&!document.hidden){ ft+=dt; if(ft>3){ fr++; if(ft>8){ measured=true; const fps=fr/(ft-3); if(fps<30&&Q==='alta'){ Q='baja'; apply(); toast('Iba a '+Math.round(fps)+' imágenes por segundo: paso a calidad baja (puedes cambiarlo en el menú)'); } } } }
    requestAnimationFrame(tick); }
  apply(); requestAnimationFrame(tick);
  if('serviceWorker' in navigator&&location.protocol==='https:') navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
