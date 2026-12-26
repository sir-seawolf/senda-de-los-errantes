/* props.js — objetos del catálogo de la línea QS (interno, no es contrato; ver props/manifest.json y modelos/ENTREGA_QS.md).
   Un .glb por ambientación (nave, clinica, oasis, ruinas, armas); cada objeto es un nodo de primer nivel con nombre fijo,
   base en y=0, mirando a +Z. Se colocan por nombre; si el archivo no carga, la escena sigue con lo suyo (son decorado extra).
   Uso: SENDA_PROPS.poner('oasis','caja',x,y,z,ry,{par, solido:obstArray, escala}) → Promise<Object3D|null>
        SENDA_PROPS.puerta(obj,abierta) — abre o cierra una puerta automática (hojas a ±X, recorridoM del manifiesto). */
(function(){
  if(!window.THREE) return; const T=THREE, cache={}, base=(document.currentScript&&document.currentScript.src||'').replace(/[^/]*$/,'')+'props/';
  /* los catálogos van con EXT_meshopt_compression (geometría sin pérdida): el decodificador está en vendor/, el mismo que usa modelos.js */
  let meshopt=null; const cargarMeshopt=()=>meshopt||(meshopt=import(base.replace(/props\/$/,'')+'vendor/meshopt_decoder.module.js').then(m=>m.MeshoptDecoder.ready.then(()=>m.MeshoptDecoder)).catch(()=>null));
  let man=null; const manP=fetch(base+'manifest.json?v=4') /* subir v al añadir un catálogo: quien ya visitó el juego tiene el anterior en la caché del service worker */.then(r=>r.ok?r.json():null).then(j=>man=j).catch(()=>null);
  const GL=()=>new Promise(res=>{ if(T.GLTFLoader) return res(true); const s=document.createElement('script'); s.src='https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js'; s.onload=()=>res(!!T.GLTFLoader); s.onerror=()=>res(false); document.head.appendChild(s); });
  function cargar(amb){ if(cache[amb]) return cache[amb]; cache[amb]=Promise.all([GL(),manP,cargarMeshopt()]).then(([ok,,dec])=>{ if(!ok||!man||!man.ambientaciones||!man.ambientaciones[amb]) return null;
      return new Promise(res=>{ const to=setTimeout(()=>res(null),120000); /* móviles y redes lentas: con varias figuras y 2 MB de catálogo puede tardar; mientras, se ven los muebles sencillos */ const LD=new T.GLTFLoader(); if(dec&&LD.setMeshoptDecoder) LD.setMeshoptDecoder(dec); LD.load(base+man.ambientaciones[amb].archivo+(man.ambientaciones[amb].version?'?v='+man.ambientaciones[amb].version:'') /* catálogo corregido: que nadie siga con el de la caché */,g=>{ clearTimeout(to); const m={}; g.scene.children.forEach(c=>{ m[c.name]=c; const I=info(amb,c.name), k=I&&I.ajuste; /* proporción real donde el modelo de origen no la tiene (turismos de 1,18 m de alto) */ if(k){ c.position.set(c.position.x*k[0],c.position.y*k[1],c.position.z*k[2]); c.scale.set(c.scale.x*k[0],c.scale.y*k[1],c.scale.z*k[2]); } }); res(m); },undefined,()=>{ clearTimeout(to); res(null); }); }); });
    return cache[amb]; }
  /* COMPACTAR (la página lo pide con SENDA_PROPS.compacto=true antes de colocar): dentro de cada objeto, las piezas lisas y opacas de acabado parecido pasan a
     una sola malla con el color en los vértices. No toca lo que tiene textura, luz, transparencia o hijos, ni lo que se busca por nombre (hojas, pantallas, rótulos, ruedas). */
  const VIVA=/hoja|pantalla|puerta|rotulo|luz|rueda|tapa|ojo|precio/i, COMP={};
  const leeN=(a,i,k)=>{ const v=k===0?a.getX(i):k===1?a.getY(i):a.getZ(i); if(!a.normalized) return v; const A=a.data?a.data.array:a.array; return A instanceof Int8Array?Math.max(v/127,-1):A instanceof Uint8Array?v/255:A instanceof Int16Array?Math.max(v/32767,-1):A instanceof Uint16Array?v/65535:v; };
  function compactado(amb,n,src){ const k=amb+'/'+n; if(COMP[k]) return COMP[k]; const raiz=new T.Group(), c=src.clone(true); raiz.add(c); raiz.updateMatrixWorld(true); const B={};
    c.traverse(o=>{ if(!o.isMesh||o.children.length||VIVA.test(o.name)||VIVA.test(o.material.name||'')) return; const m=o.material; if(Array.isArray(m)||m.type!=='MeshStandardMaterial'||m.map||m.normalMap||m.transparent||m.alphaTest>0||(m.emissive&&m.emissive.getHex())||!o.geometry.attributes.normal) return;
      const s=[Math.round(m.roughness*4),Math.round(m.metalness*2),m.side].join(); (B[s]=B[s]||[]).push(o); });
    Object.values(B).forEach(L=>{ if(L.length<2) return; let nv=0, ni=0; L.forEach(o=>{ const q=o.geometry; nv+=q.attributes.position.count; ni+=q.index?q.index.count:q.attributes.position.count; });
      const P=new Float32Array(nv*3), N=new Float32Array(nv*3), C=new Float32Array(nv*3), I=new Uint32Array(ni), v=new T.Vector3(), NM=new T.Matrix3(); let ov=0, oi=0, rg=0, mt=0;
      L.forEach(o=>{ const q=o.geometry, A=q.attributes, m=o.material, vc=m.vertexColors&&A.color, cnt=A.position.count; NM.getNormalMatrix(o.matrixWorld); rg+=m.roughness*cnt; mt+=m.metalness*cnt;
        for(let i=0;i<cnt;i++){ const j=(ov+i)*3; v.set(leeN(A.position,i,0),leeN(A.position,i,1),leeN(A.position,i,2)).applyMatrix4(o.matrixWorld); P[j]=v.x; P[j+1]=v.y; P[j+2]=v.z; v.set(leeN(A.normal,i,0),leeN(A.normal,i,1),leeN(A.normal,i,2)).applyMatrix3(NM).normalize(); N[j]=v.x; N[j+1]=v.y; N[j+2]=v.z;
          C[j]=m.color.r*(vc?leeN(vc,i,0):1); C[j+1]=m.color.g*(vc?leeN(vc,i,1):1); C[j+2]=m.color.b*(vc?leeN(vc,i,2):1); }
        const fl=o.matrixWorld.determinant()<0, nn=q.index?q.index.count:cnt; for(let i=0;i<nn;i++){ const w=fl?i-(i%3)+[0,2,1][i%3]:i; I[oi+i]=(q.index?q.index.getX(w):w)+ov; } ov+=cnt; oi+=nn; o.parent.remove(o); });
      const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(P,3)); g.setAttribute('normal',new T.BufferAttribute(N,3)); g.setAttribute('color',new T.BufferAttribute(C,3)); g.setIndex(new T.BufferAttribute(I,1));
      const x=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:rg/nv,metalness:mt/nv,side:L[0].material.side})); x.name=n+'_compacto'; raiz.add(x); });
    return COMP[k]=raiz; }
  const pieza=(amb,n,m)=>API.compacto?compactado(amb,n,m[n]):m[n];
  const info=(amb,n)=>man&&man.ambientaciones[amb]&&man.ambientaciones[amb].objetos.find(o=>o.nombre===n);
  function poner(amb,n,x,y,z,ry,o){ o=o||{}; return cargar(amb).then(m=>{ if(!m||!m[n]) return null; const c=new T.Group(); c.name=n; c.add(pieza(amb,n,m).clone(true)); /* envoltorio: el nodo del GLB conserva su propia transformación (la cuantización de mallas guarda ahí escala y desplazamiento) */ c.position.set(x,y||0,z); c.rotation.y=ry||0; if(o.escala) c.scale.setScalar(o.escala);
      c.traverse(k=>{ if(k.isMesh){ k.castShadow=false; k.receiveShadow=false; } }); (o.par||window.SENDA&&SENDA.grp&&SENDA.grp()).add(c);
      const I=info(amb,n); if(I&&o.solido){ const w=I.medidas[0]*(o.escala||1)/2, d=I.medidas[2]*(o.escala||1)/2, cs=Math.abs(Math.cos(ry||0)), sn=Math.abs(Math.sin(ry||0)), hx=w*cs+d*sn, hz=w*sn+d*cs; o.solido.push([x-hx,z-hz,x+hx,z+hz]); }
      if(I&&I.recorridoM){ const L=c.getObjectByName(n+'_hoja_L'), R=c.getObjectByName(n+'_hoja_R'); c.userData.puerta={L,R,L0:L?L.position.x:0,R0:R?R.position.x:0,r:I.recorridoM,u:0,obj:0}; PUERTAS.push(c); }
      return c; }); }
  // puertas automáticas: se deslizan solas hacia su estado
  const PUERTAS=[]; let last=performance.now();
  function puerta(c,ab){ if(c&&c.userData.puerta) c.userData.puerta.obj=ab?1:0; }
  (function tick(){ const now=performance.now(), dt=Math.min(0.05,(now-last)/1000); last=now; PUERTAS.forEach(c=>{ const p=c.userData.puerta; if(p.u===p.obj) return; p.u+=Math.sign(p.obj-p.u)*Math.min(Math.abs(p.obj-p.u),dt*2.2);
      if(p.L) p.L.position.x=p.L0-p.r*p.u; if(p.R) p.R.position.x=p.R0+p.r*p.u; }); requestAnimationFrame(tick); })();
  // armas en la mano: hijo del hueso montajeMano.hueso con posición × rigScale y rotación del manifiesto
  function enMano(G,arma){ return cargar('armas').then(m=>{ const d=G&&G.userData.modelo; if(!m||!m[arma]||!d) return null; const I=info('armas',arma), mm=I&&I.montajeMano; if(!mm) return null;
      let hueso=null, rs=1; d.m.traverse(k=>{ if(k.name===mm.hueso) hueso=k; if(k.userData&&k.userData.senda&&k.userData.senda.rigScale) rs=k.userData.senda.rigScale; }); if(!hueso) return null;
      const a=new T.Group(); a.add(m[arma].clone(true)); a.position.fromArray(mm.posicion).multiplyScalar(rs); a.quaternion.fromArray(mm.rotacion); hueso.add(a); const prop=d.m.getObjectByName('arma'); if(prop) prop.visible=false; return a; }); }
  // muchas copias de un mismo objeto (filas de libros en estanterías…) en una sola llamada de dibujo: SENDA_PROPS.instancias(amb,n,[[x,y,z,ry,esc,rz,rx,color],…],par) → InstancedMesh(es)
  function instancias(amb,n,L,par,op){ return cargar(amb).then(m=>{ if(!m||!m[n]||!L.length) return null; const raiz=new T.Group(); raiz.add(pieza(amb,n,m).clone(true)); raiz.updateMatrixWorld(true); const res=[];
    const lod=lodDe(amb,L,op), BASE=lod?[]:null;
    if(lod&&!(op&&op.lod&&op.lod.cerca)){ const h=new T.Box3().setFromObject(raiz).getSize(new T.Vector3()).y*L.reduce((a,p)=>a+(Array.isArray(p[4])?p[4][1]:(p[4]||1)),0)/L.length;
      if(h<1.2){ lod.cerca=22; lod.lejos=lod.lejos||40; } } /* matas y flores: no se distinguen a 40 m */
    raiz.traverse(o=>{ if(!o.isMesh) return; const loc=o.matrixWorld.clone(), im=new T.InstancedMesh(o.geometry,L.some(p=>p[7]!=null)?(Array.isArray(o.material)?o.material.map(x=>x.clone()):o.material.clone()):o.material,L.length), M4=new T.Matrix4(), q=new T.Quaternion(), e=new T.Euler(), v=new T.Vector3(), sc=new T.Vector3();
      L.forEach((p,i)=>{ e.set(p[6]||0,p[3]||0,p[5]||0,'YXZ'); q.setFromEuler(e); v.set(p[0],p[1],p[2]); const k=p[4]||1; if(Array.isArray(k)) sc.set(k[0],k[1],k[2]); else sc.set(k,k,k); /* p[4]: escala, o [x,y,z] para estirar (cipreses) */ M4.compose(v,q,sc); if(BASE&&!BASE[i]) BASE[i]=M4.clone(); M4.multiply(loc); im.setMatrixAt(i,M4); if(p[7]!=null) im.setColorAt(i,Array.isArray(p[7])?new T.Color(p[7][0],p[7][1],p[7][2]):new T.Color(p[7])); }); /* p[7]: tono que multiplica el material (lomos de colores distintos); con tono, material propio: three r128 no distingue en su caché un material con color por instancia de uno sin él, y la mezcla rompe el dibujo */
      im.instanceMatrix.needsUpdate=true; im.castShadow=im.receiveShadow=false; (par||window.SENDA&&SENDA.grp&&SENDA.grp()).add(im); res.push(im);
      if(lod) lodParte(lod,im,o.geometry,loc,L,par); });
    if(lod){ lod.base=BASE; LODS.push(lod); lodBucle(); }
    return res; }); }
  /* LOD por distancia de las instancias (vegetación y lo que pida op.lod): cerca, el modelo de la biblioteca; a media distancia, una silueta
     (icosaedro del tamaño de la pieza, con su mismo material y textura: sin programas nuevos); pasada la niebla, nada. Las mismas llamadas de dibujo
     y muchos menos triángulos. Se reordena cuando la cámara avanza 3 m o gira 12°, y lo que queda a la espalda no se dibuja (con 25° de margen: al girar ya está puesto). op.lod:false lo desactiva; {cerca, lejos} lo ajusta. */
  const LODS=[]; let lodOn=false, todas=0; /* todas=1: sin recorte por dirección (otra cámara, o rayos) */ const ICO=new T.IcosahedronGeometry(1,1);
  function lodDe(amb,L,op){ const o=op&&op.lod; if(o===false) return null; if(!o&&amb!=='naturaleza') return null; if(L.length<8) return null;
    return {cerca:(o&&o.cerca)||45, lejos:(o&&o.lejos)||0, partes:[], rad:0, pos:L.map(p=>[p[0],p[1],p[2]]), col:L.map(p=>p[7]), ult:null}; }
  function lodParte(lod,im,geo,loc,L,par){ if(!geo.boundingBox) geo.computeBoundingBox(); const bb=geo.boundingBox, c=bb.getCenter(new T.Vector3()), z=bb.getSize(new T.Vector3());
    const g=ICO.clone(); g.scale(Math.max(z.x,0.05)/2,Math.max(z.y,0.05)/2,Math.max(z.z,0.05)/2); g.translate(c.x,c.y,c.z);
    const px=new T.InstancedMesh(g,im.material,L.length); px.count=0; px.frustumCulled=false; im.frustumCulled=false; px.castShadow=px.receiveShadow=false; im.parent.add(px);
    if(im.instanceColor) L.forEach((p,i)=>{ if(p[7]!=null) px.setColorAt(i,Array.isArray(p[7])?new T.Color(p[7][0],p[7][1],p[7][2]):new T.Color(p[7])); });
    const wb=new T.Box3().copy(bb).applyMatrix4(loc), esc=L.reduce((a,p)=>Math.max(a,...(Array.isArray(p[4])?p[4]:[p[4]||1])),0); lod.rad=Math.max(lod.rad,Math.max(wb.min.length(),wb.max.length())*esc); /* radio de la copia mayor: nadie desaparece asomando por el borde */
    lod.partes.push({im,px,loc}); }
  function lodBucle(){ if(lodOn) return; lodOn=true; const v=new T.Vector3(), M=new T.Matrix4(), C=new T.Color(), D=new T.Vector3();
    const f=()=>{ const cam=window.SENDA&&SENDA.cam&&SENDA.cam(); if(!cam) return; { const R=SENDA.ren&&SENDA.ren(); if(R&&R.xr&&R.xr.isPresenting) D.set(0,0,0); else { cam.getWorldDirection(D); } } cam.getWorldPosition(v);
      /* en visor no se recorta por dirección: la cabeza gira más deprisa que cualquier margen. Mirando muy arriba o abajo, tampoco */
      const h=Math.hypot(D.x,D.z), dirigido=h>0.5&&!todas; if(dirigido){ D.x/=h; D.z/=h; } const med=Math.atan(Math.tan((cam.fov||60)*Math.PI/360)*Math.max(1,cam.aspect||1)*1.15/Math.max(h,0.5))+0.44, cosM=Math.cos(Math.min(Math.PI,med));
      const sc=window.SENDA&&SENDA.scene&&SENDA.scene(), fog=sc&&sc.fog, lejNiebla=fog?(fog.isFogExp2?2.2/Math.max(fog.density,1e-4):fog.far*1.02):1e9;
      LODS.forEach(l=>{ if(l.ult&&l.ult.distanceToSquared(v)<9&&l.dir===dirigido&&(!dirigido||(l.dx*D.x+l.dz*D.z>0.978&&Math.abs(l.med-med)<0.1))) return; (l.ult||(l.ult=new T.Vector3())).copy(v); l.dir=dirigido; l.dx=D.x; l.dz=D.z; l.med=med; const cer2=(l.rad+4)*(l.rad+4);
        const c2=l.cerca*l.cerca, lj=l.lejos||lejNiebla, l2=lj*lj; const cerca=[], medio=[];
        l.pos.forEach((p,i)=>{ const dx=p[0]-v.x, dz=p[2]-v.z, d=dx*dx+dz*dz; if(dirigido&&d>cer2){ const r=Math.sqrt(d); if((dx*D.x+dz*D.z+l.rad)/r<cosM) return; } if(d<c2) cerca.push(i); else if(d<l2) medio.push(i); });
        l.partes.forEach(P=>{ [[P.im,cerca],[P.px,medio]].forEach(([im,ids])=>{ ids.forEach((i,k)=>{ M.copy(l.base[i]).multiply(P.loc); im.setMatrixAt(k,M); if(im.instanceColor&&l.col[i]!=null){ const q=l.col[i]; im.setColorAt(k,Array.isArray(q)?C.setRGB(q[0],q[1],q[2]):C.set(q)); } });
          im.count=ids.length; im.instanceMatrix.needsUpdate=true; if(im.instanceColor) im.instanceColor.needsUpdate=true; }); }); }); };
    lodYa=f; /* justo antes de cada dibujo, con la cámara ya en su sitio: ni al girar deprisa ni en un corte de plano falta nada un solo fotograma */
    const engancha=()=>{ const sc=window.SENDA&&SENDA.scene&&SENDA.scene(); if(!sc){ setTimeout(engancha,100); return; } const ant=sc.onBeforeRender; sc.onBeforeRender=function(r,s,c){ ant.apply(this,arguments); todas=c===SENDA.cam()?0:1; f(); todas=0; }; }; engancha(); }
  /* para quien lance rayos contra la vegetación (planos de película: ¿hay un árbol delante?): repone lo que está a la espalda de la cámara hasta el fotograma siguiente */
  let lodYa=null; function completas(){ if(!lodYa) return; todas=1; lodYa(); todas=0; }
  const API=window.SENDA_PROPS={compacto:false,cargar,poner,puerta,enMano,instancias,completas,get manifest(){ return man; }};
})();
