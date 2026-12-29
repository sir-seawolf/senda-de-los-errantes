/* props.js — objetos del catálogo de la línea QS (interno, no es contrato; ver props/manifest.json y modelos/ENTREGA_QS.md).
   Un .glb por ambientación (nave, clinica, oasis, ruinas, armas); cada objeto es un nodo de primer nivel con nombre fijo,
   base en y=0, mirando a +Z. Se colocan por nombre; si el archivo no carga, la escena sigue con lo suyo (son decorado extra).
   Uso: SENDA_PROPS.poner('oasis','caja',x,y,z,ry,{par, solido:obstArray, escala}) → Promise<Object3D|null>
        SENDA_PROPS.puerta(obj,abierta) — abre o cierra una puerta automática (hojas a ±X, recorridoM del manifiesto). */
(function(){
  if(!window.THREE) return; const T=THREE, cache={}, base=(document.currentScript&&document.currentScript.src||'').replace(/[^/]*$/,'')+'props/';
  /* los catálogos van con EXT_meshopt_compression (geometría sin pérdida): el decodificador está en vendor/, el mismo que usa modelos.js */
  let meshopt=null; const cargarMeshopt=()=>meshopt||(meshopt=import(base.replace(/props\/$/,'')+'vendor/meshopt_decoder.module.js').then(m=>m.MeshoptDecoder.ready.then(()=>m.MeshoptDecoder)).catch(()=>null));
  let man=null; const manP=fetch(base+'manifest.json?v=5') /* subir v al añadir un catálogo: quien ya visitó el juego tiene el anterior en la caché del service worker */.then(r=>r.ok?r.json():null).then(j=>man=j).catch(()=>null);
  const GL=()=>new Promise(res=>{ if(T.GLTFLoader) return res(true); const s=document.createElement('script'); s.src='https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js'; s.onload=()=>res(!!T.GLTFLoader); s.onerror=()=>res(false); document.head.appendChild(s); });
  /* el paquete urbano trae en el color de vértice una máscara de suciedad (blanco limpio, rojo sucio), no un color: pintada tal cual, las aceras salían rojas. Se pasa a gris y oscurece bordillos y zócalos */
  function suciedad(r){ const vis=new Set(); r.traverse(o=>{ const g=o.isMesh&&o.geometry, c=g&&g.attributes.color; if(!c||vis.has(g)) return; vis.add(g); const a=new Uint8Array(c.count*3), z=c.data?c.data.array:c.array, mx=z instanceof Uint8Array?255:z instanceof Uint16Array?65535:1; /* r128 devuelve el entero sin normalizar */ for(let i=0;i<c.count;i++){ const v=Math.round(255*(0.5+0.5*c.getY(i)/mx)); a[i*3]=v; a[i*3+1]=v*0.985; a[i*3+2]=v*0.96; } g.setAttribute('color',new T.BufferAttribute(a,3,true)); }); }
  function cargar(amb){ if(cache[amb]) return cache[amb]; cache[amb]=Promise.all([GL(),manP,cargarMeshopt()]).then(([ok,,dec])=>{ if(!ok||!man||!man.ambientaciones||!man.ambientaciones[amb]) return null;
      return new Promise(res=>{ const to=setTimeout(()=>res(null),120000); /* móviles y redes lentas: con varias figuras y 2 MB de catálogo puede tardar; mientras, se ven los muebles sencillos */ const LD=new T.GLTFLoader(); if(dec&&LD.setMeshoptDecoder) LD.setMeshoptDecoder(dec); LD.load(base+man.ambientaciones[amb].archivo+(man.ambientaciones[amb].version?'?v='+man.ambientaciones[amb].version:'') /* catálogo corregido: que nadie siga con el de la caché */,g=>{ clearTimeout(to); const m={}; if(amb==='predator') suciedad(g.scene); g.scene.children.forEach(c=>{ m[c.name]=c; const I=info(amb,c.name), k=I&&I.ajuste; /* proporción real donde el modelo de origen no la tiene (turismos de 1,18 m de alto) */ if(k){ c.position.set(c.position.x*k[0],c.position.y*k[1],c.position.z*k[2]); c.scale.set(c.scale.x*k[0],c.scale.y*k[1],c.scale.z*k[2]); } }); res(m); },undefined,()=>{ clearTimeout(to); res(null); }); }); });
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
    if(op&&op.sin){ const q=[]; raiz.traverse(o=>{ if(o.isMesh&&[].concat(o.material).some(x=>op.sin.includes(x.name))) q.push(o); }); q.forEach(o=>o.parent.remove(o)); } /* op.sin: partes del modelo que no se quieren, por nombre de material */
    const lod=lodDe(amb,L,op), BASE=lod?[]:null;
    if(lod&&!(op&&op.lod&&op.lod.cerca)){ const h=new T.Box3().setFromObject(raiz).getSize(new T.Vector3()).y*L.reduce((a,p)=>a+(Array.isArray(p[4])?p[4][1]:(p[4]||1)),0)/L.length;
      if(h<1.2){ lod.cerca=22; lod.lejos=lod.lejos||40; } } /* matas y flores: no se distinguen a 40 m */
    raiz.traverse(o=>{ if(!o.isMesh) return; const loc=o.matrixWorld.clone(), im=new T.InstancedMesh(o.geometry,L.some(p=>p[7]!=null)?(Array.isArray(o.material)?o.material.map(x=>x.clone()):o.material.clone()):o.material,L.length), M4=new T.Matrix4(), q=new T.Quaternion(), e=new T.Euler(), v=new T.Vector3(), sc=new T.Vector3();
      L.forEach((p,i)=>{ e.set(p[6]||0,p[3]||0,p[5]||0,'YXZ'); q.setFromEuler(e); v.set(p[0],p[1],p[2]); const k=p[4]||1; if(Array.isArray(k)) sc.set(k[0],k[1],k[2]); else sc.set(k,k,k); /* p[4]: escala, o [x,y,z] para estirar (cipreses) */ M4.compose(v,q,sc); if(BASE&&!BASE[i]) BASE[i]=M4.clone(); M4.multiply(loc); im.setMatrixAt(i,M4); if(p[7]!=null) im.setColorAt(i,Array.isArray(p[7])?new T.Color(p[7][0],p[7][1],p[7][2]):new T.Color(p[7])); }); /* p[7]: tono que multiplica el material (lomos de colores distintos); con tono, material propio: three r128 no distingue en su caché un material con color por instancia de uno sin él, y la mezcla rompe el dibujo */
      im.instanceMatrix.needsUpdate=true; im.castShadow=im.receiveShadow=false; if(op&&op.sombra===false) im.userData.sombra=false; (par||window.SENDA&&SENDA.grp&&SENDA.grp()).add(im); res.push(im);
      if(lod) lodParte(lod,im,o.geometry,loc,L,par); });
    if(lod){ lod.base=BASE; if(amb==='naturaleza'||(op.lod&&op.lod.plana)) impostor(lod,raiz,L,(par||window.SENDA&&SENDA.grp&&SENDA.grp())); LODS.push(lod); lodBucle(); }
    return res; }); }
  /* LOD por distancia de las instancias (vegetación y lo que pida op.lod): cerca, el modelo de la biblioteca; a media distancia, una silueta
     (icosaedro del tamaño de la pieza, con su mismo material y textura: sin programas nuevos); pasada la niebla, nada. Las mismas llamadas de dibujo
     y muchos menos triángulos. Se reordena cuando la cámara avanza 3 m o gira 12°, y lo que queda a la espalda no se dibuja (con 25° de margen: al girar ya está puesto). op.lod:false lo desactiva; {cerca, lejos} lo ajusta. */
  const LODS=[]; let lodOn=false, todas=0; /* todas=1: sin recorte por dirección (otra cámara, o rayos) */ const ICO=new T.IcosahedronGeometry(1,1);
  function lodDe(amb,L,op){ const o=op&&op.lod; if(o===false) return null; if(!o&&amb!=='naturaleza') return null; if(L.length<8) return null;
    return {cerca:(o&&o.cerca)||45, lejos:(o&&o.lejos)||0, plana:(o&&o.plana)||0, partes:[], rad:0, pos:L.map(p=>[p[0],p[1],p[2]]), col:L.map(p=>p[7]), ult:null}; }
  function lodParte(lod,im,geo,loc,L,par){ if(!geo.boundingBox) geo.computeBoundingBox(); const bb=geo.boundingBox, c=bb.getCenter(new T.Vector3()), z=bb.getSize(new T.Vector3());
    const g=ICO.clone(); g.scale(Math.max(z.x,0.05)/2,Math.max(z.y,0.05)/2,Math.max(z.z,0.05)/2); g.translate(c.x,c.y,c.z);
    const px=new T.InstancedMesh(g,im.material,L.length); if(im.instanceColor) px.setColorAt(0,new T.Color(1,1,1)); px.count=0; px.frustumCulled=false; im.frustumCulled=false; px.castShadow=px.receiveShadow=false; im.parent.add(px);
    if(im.instanceColor) L.forEach((p,i)=>{ if(p[7]!=null) px.setColorAt(i,Array.isArray(p[7])?new T.Color(p[7][0],p[7][1],p[7][2]):new T.Color(p[7])); });
    const wb=new T.Box3().copy(bb).applyMatrix4(loc), esc=L.reduce((a,p)=>Math.max(a,...(Array.isArray(p[4])?p[4]:[p[4]||1])),0); lod.rad=Math.max(lod.rad,Math.max(wb.min.length(),wb.max.length())*esc); /* radio de la copia mayor: nadie desaparece asomando por el borde */
    lod.partes.push({im,px,loc}); }
  /* IMPOSTORES: la vegetación lejana es un plano vertical por árbol con la imagen de su propio modelo, hecha una sola vez al cargar (nada que descargar).
     Material corriente, así que recibe la luz, la niebla y la noche de la escena. Un dibujo y 2 triángulos por copia, en vez de una silueta lisa por pieza.
     Se orienta al recolocar (cada 3 m): a más de 40 m son menos de 5 grados de error. Lo muy inclinado o tumbado sigue siendo modelo. */
  function impostor(lod,raiz,L,par){ const R=window.SENDA&&SENDA.ren&&SENDA.ren(); if(!R) return; const plana=lod.plana, b=new T.Box3().setFromObject(raiz), w=plana?b.max.x-b.min.x:2*Math.max(-b.min.x,b.max.x,0.05), h=Math.max(b.max.y-b.min.y,0.05);
    const g=new T.PlaneGeometry(w,h); g.translate(0,(b.max.y+b.min.y)/2,0); { const n=g.attributes.normal; for(let i=0;i<n.count;i++) n.setXYZ(i,0,0.6,0.8); } /* copa: mira al jugador y al cielo */
    const alto=h>1.2, rt=new T.WebGLRenderTarget(alto?256:128,alto?512:128,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,encoding:T.sRGBEncoding}); rt.texture.anisotropy=4;
    const m=new T.MeshStandardMaterial({map:rt.texture,color:new T.Color(0.42,0.42,0.42) /* las hojas del modelo miran a todos lados y reciben menos luz que un plano de cara */,alphaTest:0.45,roughness:1,metalness:0,side:T.DoubleSide}), im=new T.InstancedMesh(g,m,L.length); if(L.some(p=>p[7]!=null)) im.setColorAt(0,new T.Color(1,1,1)); /* antes de poner count a 0: three r128 reserva los colores según count */ im.count=0; im.frustumCulled=false; im.castShadow=im.receiveShadow=false; im.name='impostor'; par.add(im);
    if(L.some(p=>p[7]!=null)) L.forEach((p,i)=>im.setColorAt(i,p[7]==null?new T.Color(1,1,1):Array.isArray(p[7])?new T.Color(p[7][0],p[7][1],p[7][2]):new T.Color(p[7])));
    lod.partes.forEach(P=>{ P.px.parent.remove(P.px); P.px=null; }); lod.tumba=L.map(p=>Math.abs(p[5]||0)>0.2||Math.abs(p[6]||0)>0.2); lod.esc=L.map(p=>{ const k=p[4]||1; return Array.isArray(k)?[Math.max(k[0],k[2]),k[1]]:[k,k]; }); lod.y=L.map(p=>p[1]);
    if(plana){ g.dispose(); const g2=new T.PlaneGeometry(w,h); g2.translate((b.min.x+b.max.x)/2,(b.max.y+b.min.y)/2,plana===true?0:plana); im.geometry=g2; im.name='fachada_lejos'; im.receiveShadow=true; im.userData.sombra=false; m.color.setRGB(1,1,1); m.side=T.FrontSide; m.roughness=0.9; }
    lod.imp={im,rt,raiz,w,h,b,plana,hecho:false}; }
  function retrata(I){ I.hecho=true; const R=SENDA.ren(), sc=new T.Scene(), mx=I.plana?(I.b.min.x+I.b.max.x)/2:0, c=new T.OrthographicCamera(mx-I.w/2,mx+I.w/2,I.b.max.y,I.b.min.y,0.01,200), q=I.raiz; c.position.set(0,0,100);
    const MB={}, mb=m=>MB[m.uuid]||(MB[m.uuid]=new (I.plana?T.MeshBasicMaterial:T.MeshLambertMaterial)({visible:!(I.plana&&m.transparent),map:m.map,color:m.color,alphaTest:m.alphaTest||(m.transparent?0.4:0),side:T.DoubleSide,vertexColors:m.vertexColors})); let tono=null;
    q.traverse(o=>{ if(o.isMesh){ o.userData._m=o.material; o.material=Array.isArray(o.material)?o.material.map(mb):mb(o.material); if(o.geometry.attributes.position) tono=(o.userData._m.color||tono); } });
    sc.add(q,new T.HemisphereLight(0xffffff,0x6a6a6a,0.95)); const d=new T.DirectionalLight(0xffffff,0.35); d.position.set(0.4,1,0.6); sc.add(d);
    const rt0=R.getRenderTarget(), a0=R.getClearAlpha(), c0=R.getClearColor(new T.Color()), tm=R.toneMapping, sa=R.shadowMap.autoUpdate, sn=R.shadowMap.needsUpdate; R.shadowMap.autoUpdate=false; R.shadowMap.needsUpdate=false; R.toneMapping=T.NoToneMapping; R.setRenderTarget(I.rt); R.setClearColor(I.plana?0x5a4038:0x3a4a2a,0); R.clear(); R.render(sc,c);
    R.setRenderTarget(rt0); R.setClearColor(c0,a0); R.toneMapping=tm; R.shadowMap.autoUpdate=sa; R.shadowMap.needsUpdate=sn; q.traverse(o=>{ if(o.isMesh){ o.material=o.userData._m; delete o.userData._m; } }); sc.remove(q); Object.values(MB).forEach(m=>m.dispose()); }
  function lodBucle(){ if(lodOn) return; lodOn=true; const v=new T.Vector3(), M=new T.Matrix4(), C=new T.Color(), D=new T.Vector3(), IP=new T.Vector3(), IQ=new T.Quaternion(), IS=new T.Vector3(), EJE=new T.Vector3(0,1,0);
    const f=()=>{ const cam=window.SENDA&&SENDA.cam&&SENDA.cam(); if(!cam) return; { const R=SENDA.ren&&SENDA.ren(); if(R&&R.xr&&R.xr.isPresenting) D.set(0,0,0); else { cam.getWorldDirection(D); } } cam.getWorldPosition(v);
      /* en visor no se recorta por dirección: la cabeza gira más deprisa que cualquier margen. Mirando muy arriba o abajo, tampoco */
      const h=Math.hypot(D.x,D.z), dirigido=h>0.5&&!todas; if(dirigido){ D.x/=h; D.z/=h; } const med=Math.atan(Math.tan((cam.fov||60)*Math.PI/360)*Math.max(1,cam.aspect||1)*1.15/Math.max(h,0.5))+0.44, cosM=Math.cos(Math.min(Math.PI,med));
      const sc=window.SENDA&&SENDA.scene&&SENDA.scene(), fog=sc&&sc.fog, lejNiebla=fog?(fog.isFogExp2?2.2/Math.max(fog.density,1e-4):fog.far*1.02):1e9;
      LODS.forEach(l=>{ if(l.ult&&l.ult.distanceToSquared(v)<9&&l.dir===dirigido&&(!dirigido||(l.dx*D.x+l.dz*D.z>0.978&&Math.abs(l.med-med)<0.1))) return; (l.ult||(l.ult=new T.Vector3())).copy(v); l.dir=dirigido; l.dx=D.x; l.dz=D.z; l.med=med; const cer2=(l.rad+4)*(l.rad+4);
        const c2=l.cerca*l.cerca, lj=l.lejos||lejNiebla, l2=lj*lj; const cerca=[], medio=[];
        l.pos.forEach((p,i)=>{ const dx=p[0]-v.x, dz=p[2]-v.z, d=dx*dx+dz*dz; if(dirigido&&d>cer2){ const r=Math.sqrt(d); if((dx*D.x+dz*D.z+l.rad)/r<cosM) return; } if(d<c2||(l.tumba&&l.tumba[i]&&d<l2)) cerca.push(i); else if(d<l2) medio.push(i); });
        l.partes.forEach(P=>{ [[P.im,cerca],[P.px,medio]].forEach(([im,ids])=>{ if(!im) return; ids.forEach((i,k)=>{ M.copy(l.base[i]).multiply(P.loc); im.setMatrixAt(k,M); if(im.instanceColor&&l.col[i]!=null){ const q=l.col[i]; im.setColorAt(k,Array.isArray(q)?C.setRGB(q[0],q[1],q[2]):C.set(q)); } });
          im.count=ids.length; im.instanceMatrix.needsUpdate=true; if(im.instanceColor) im.instanceColor.needsUpdate=true; }); });
        if(l.imp){ const I=l.imp, im=I.im; if(!I.hecho) retrata(I); medio.forEach((i,k)=>{ const p=l.pos[i], e=l.esc[i]; if(I.plana) M.copy(l.base[i]); else { IP.set(p[0],l.y[i],p[2]); IQ.setFromAxisAngle(EJE,Math.atan2(v.x-p[0],v.z-p[2])); IS.set(e[0],e[1],e[0]); M.compose(IP,IQ,IS); } im.setMatrixAt(k,M); if(im.instanceColor){ const q=l.col[i]; im.setColorAt(k,q==null?C.setRGB(1,1,1):Array.isArray(q)?C.setRGB(q[0],q[1],q[2]):C.set(q)); } }); im.count=medio.length; im.instanceMatrix.needsUpdate=true; if(im.instanceColor) im.instanceColor.needsUpdate=true; } }); };
    lodYa=f; /* justo antes de cada dibujo, con la cámara ya en su sitio: ni al girar deprisa ni en un corte de plano falta nada un solo fotograma */
    const engancha=()=>{ const sc=window.SENDA&&SENDA.scene&&SENDA.scene(); if(!sc){ setTimeout(engancha,100); return; } const ant=sc.onBeforeRender; sc.onBeforeRender=function(r,s,c){ ant.apply(this,arguments); todas=c===SENDA.cam()?0:1; f(); todas=0; }; }; engancha(); }
  /* para quien lance rayos contra la vegetación (planos de película: ¿hay un árbol delante?): repone lo que está a la espalda de la cámara hasta el fotograma siguiente */
  let lodYa=null; function completas(){ if(!lodYa) return; todas=1; lodYa(); todas=0; }
  /* ANCLAJES Y SUPERFICIES DE APOYO. Un objeto se coloca respecto a su mueble, no con coordenadas sueltas: si el mueble cambia de forma o de sitio, lo de encima va con él.
     superficie(obj) → {y,cx,cz,hx,hz,redonda}: el tablero real del mueble, en su propio espacio, medido en la malla (la mayor cara horizontal alta). null si no tiene.
     apoyar(mueble,[{n,amb,u,v,ry,escala,obj,encima:[…]}…]) → Promise<objetos>: u,v de −1 a 1 sobre el tablero (0,0 el centro; en mesa redonda el límite es el círculo). Resta el
       radio del objeto, así nada sobresale, y asienta su base real (aunque el origen de la malla no esté en la base). obj: un Object3D ya hecho; encima: lo que va sobre ese objeto.
     cambiarMueble(viejo,nuevo): pasa lo apoyado al mueble nuevo con las mismas u,v.
     SUPERFICIES: tableros del mundo ya medidos, para quien los necesite (agarrar, físicas). */
  const SUP=new Map(), SUPERFICIES=[];
  function cajaPropia(o){ const p=o.parent, i=o.matrixAutoUpdate; if(p) p.remove(o); const a=o.position.clone(), r=o.quaternion.clone(); o.position.set(0,0,0); o.quaternion.identity(); o.updateMatrixWorld(true); const b=new T.Box3().setFromObject(o); o.position.copy(a); o.quaternion.copy(r); if(p) p.add(o); o.updateMatrixWorld(true); return b; }
  function superficie(o){ if(!o) return null; if(o.userData.superficie) return o.userData.superficie; const k=o.name&&info2(o.name)?o.name+'|'+o.scale.x:null; if(k&&SUP.has(k)) return SUP.get(k);
    o.updateMatrixWorld(true); const inv=o.matrixWorld.clone().invert(), M=new T.Matrix4(), S=new T.Matrix4().makeScale(o.scale.x,o.scale.y,o.scale.z), A=new T.Vector3(), B=new T.Vector3(), C=new T.Vector3(), t=[]; let y0=1e9,y1=-1e9;
    o.traverse(m=>{ if(!m.isMesh||!m.visible) return; const q=m.geometry, p=q.attributes.position, ix=q.index, n=ix?ix.count:p.count; M.multiplyMatrices(inv,m.matrixWorld).premultiply(S); const L=(v,i)=>v.set(leeN(p,i,0),leeN(p,i,1),leeN(p,i,2)).applyMatrix4(M);
      for(let i=0;i<n;i+=3){ L(A,ix?ix.getX(i):i); L(B,ix?ix.getX(i+1):i+1); L(C,ix?ix.getX(i+2):i+2); y0=Math.min(y0,A.y,B.y,C.y); y1=Math.max(y1,A.y,B.y,C.y); const ny=(B.z-A.z)*(C.x-A.x)-(B.x-A.x)*(C.z-A.z), nx=(B.y-A.y)*(C.z-A.z)-(B.z-A.z)*(C.y-A.y), nz=(B.x-A.x)*(C.y-A.y)-(B.y-A.y)*(C.x-A.x), l=Math.hypot(nx,ny,nz);
        if(l>1e-9&&ny/l>0.97) t.push([(A.y+B.y+C.y)/3,ny/2,Math.min(A.x,B.x,C.x),Math.min(A.z,B.z,C.z),Math.max(A.x,B.x,C.x),Math.max(A.z,B.z,C.z)]); } });
    const N={}; t.forEach(f=>{ const h=Math.round(f[0]/0.006); (N[h]=N[h]||{a:0,y:0,b:[1e9,1e9,-1e9,-1e9]}); const q=N[h]; q.a+=f[1]; q.y+=f[0]*f[1]; q.b=[Math.min(q.b[0],f[2]),Math.min(q.b[1],f[3]),Math.max(q.b[2],f[4]),Math.max(q.b[3],f[5])]; });
    const L=Object.values(N).map(q=>({a:q.a,y:q.y/q.a,b:q.b})), mx=Math.max(0,...L.map(q=>q.a)), s=L.filter(q=>q.a>mx*0.6&&q.y>y0+(y1-y0)*0.15).sort((a,b)=>b.y-a.y)[0]||L.sort((a,b)=>b.a-a.a)[0]; let r=null;
    if(s){ const w=s.b[2]-s.b[0], d=s.b[3]-s.b[1], f=s.a/(w*d); r={y:s.y,cx:(s.b[0]+s.b[2])/2,cz:(s.b[1]+s.b[3])/2,hx:w/2,hz:d/2,redonda:Math.abs(w-d)<0.06*w&&f>0.66&&f<0.86}; }
    if(k) SUP.set(k,r); return r; }
  const info2=n=>man&&Object.values(man.ambientaciones).some(a=>a.objetos.some(o=>o.nombre===n));
  function asentar(mueble,s,o,a){ const b=o.userData.cajaPropia||(o.userData.cajaPropia=cajaPropia(o)), rx=(b.max.x-b.min.x)/2, rz=(b.max.z-b.min.z)/2, rad=a.radio==null?Math.max(rx,rz):a.radio; let u=a.u||0, v=a.v||0; if(s.redonda){ const l=Math.hypot(u,v); if(l>1){ u/=l; v/=l; } }
    const lx=s.cx+u*Math.max(0,s.hx-rad), lz=s.cz+v*Math.max(0,s.hz-rad), c=Math.cos(mueble.rotation.y), n=Math.sin(mueble.rotation.y); o.position.set(mueble.position.x+lx*c+lz*n,mueble.position.y+s.y-b.min.y,mueble.position.z-lx*n+lz*c); o.rotation.y=mueble.rotation.y+(a.ry||0); o.userData.apoyo={mueble,u,v}; o.updateMatrixWorld(true); }
  function apoyar(mueble,L){ const s=superficie(mueble), par=mueble&&mueble.parent; if(!s||!par) return Promise.resolve([]); if(!SUPERFICIES.some(q=>q.obj===mueble)) SUPERFICIES.push({obj:mueble,s}); const AP=mueble.userData.apoyados||(mueble.userData.apoyados=[]);
    return Promise.all(L.map(a=>(a.obj?Promise.resolve(a.obj):poner(a.amb||'nave',a.n,0,0,0,0,{par,escala:a.escala})).then(o=>{ if(!o) return null; if(o.parent!==par) par.add(o); asentar(mueble,s,o,a); AP.push([o,a]); return a.encima?apoyar(o,a.encima).then(()=>o):o; }))); }
  function cambiarMueble(viejo,nuevo){ const s=superficie(nuevo), L=viejo&&viejo.userData.apoyados||[]; if(!s) return false; const mv=(m,q,X)=>X.forEach(([o,a])=>{ asentar(m,q,o,a); if(o.userData.apoyados) mv(o,superficie(o),o.userData.apoyados); }); mv(nuevo,s,L); nuevo.userData.apoyados=L; viejo.userData.apoyados=[]; const i=SUPERFICIES.findIndex(q=>q.obj===viejo); if(i>=0) SUPERFICIES.splice(i,1); SUPERFICIES.push({obj:nuevo,s}); return true; }
  /* mueble hecho en la página (cajas): da su tablero en coordenadas de mundo y sirve igual que uno del catálogo */
  function tablero(par,x0,z0,x1,z1,y){ const g=new T.Group(); g.name='tablero'; g.position.set((x0+x1)/2,0,(z0+z1)/2); g.userData.superficie={y,cx:0,cz:0,hx:(x1-x0)/2,hz:(z1-z0)/2,redonda:false}; par.add(g); return g; }
  const API=window.SENDA_PROPS={compacto:false,cargar,poner,puerta,enMano,instancias,completas,superficie,apoyar,cambiarMueble,tablero,SUPERFICIES,get manifest(){ return man; }};
})();
