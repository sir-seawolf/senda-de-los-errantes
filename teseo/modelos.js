/* modelos.js — figuras GLB opcionales para los recorridos (interno, no es contrato).
   Uso desde una página, cuando ya ha cargado todo:
     SENDA_MODELO.poner('modelos/kais.glb', [grupo1, grupo2], {altura:1.38, paneles:true, anim:'idle'})
   Cada grupo es la figura sencilla que la página ya dibuja. Si el GLB carga, se esconde la figura sencilla y se pone el modelo
   dentro del mismo grupo (misma posición y giro). Si no carga en 4 s, o falla, no pasa nada: se queda la figura sencilla.
   Convenciones del GLB: glTF 2.0, Y arriba, 1 unidad = 1 m, origen en los pies, mirando a +Z (estándar glTF; aquí se gira 180° porque las figuras de teseo/ miran a −Z); nodo o material «ojos»; nodo «paneles»;
   animaciones «idle», «walk», «sit» y, opcional, «despertar».
   Skins: SENDA_MODELO.poner('modelos/cuerpo_hombre.glb', [G], {altura:1.78, skin:'modelos/skins/soldado.jpg'}) o, después,
   SENDA_MODELO.skin(G, 'modelos/skins/civil.jpg'). Ver modelos/skins/LEEME.md. */
(function(){
  if(!window.THREE) return;
  const CDN='https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/';
  const cache={}, vivos=[]; let reloj=null;
  const script=src=>new Promise((ok,ko)=>{ const s=document.createElement('script'); s.src=src; s.onload=ok; s.onerror=ko; document.head.appendChild(s); });
  let libs=null; const cargarLibs=()=>libs||(libs=(THREE.GLTFLoader?Promise.resolve():script(CDN+'loaders/GLTFLoader.js')).then(()=>THREE.SkeletonUtils?0:script(CDN+'utils/SkeletonUtils.js').catch(()=>0)));
  // GLB con EXT_meshopt_compression (JUEGO_QS/tools/comprimir_meshopt.mjs): decodificador de meshoptimizer (MIT) en vendor/.
  // Sin él, un modelo comprimido no carga y queda la figura sencilla, como con cualquier modelo opcional.
  /* fondo(true): las figuras se descargan con su propio gestor y la pantalla de carga (que cuenta las del gestor común) no las espera */
  let FONDO=null; const fondo=v=>{ FONDO=v?new THREE.LoadingManager():null; };
  const AQUI=(document.currentScript&&document.currentScript.src)||location.href;
  let meshopt=null; const cargarMeshopt=()=>meshopt||(meshopt=import(new URL('vendor/meshopt_decoder.module.js',AQUI).href).then(m=>m.MeshoptDecoder.ready.then(()=>m.MeshoptDecoder)).catch(()=>null));
  // solo se pide un GLB si figura en modelos/indice.json (así no aparecen 404 en la consola cuando aún no existe)
  let indice=null; const enIndice=url=>(indice||(indice=fetch('modelos/indice.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{modelos:[]}).catch(()=>({modelos:[]}))))
    .then(j=>(j.modelos||[]).some(m=>url.endsWith('/'+(m.archivo||m))));
  /* la cara viva (rostro.js) se pide con la primera figura; sin ella, todo sigue como estaba */
  let rostro=null; const cargarRostro=()=>rostro||(rostro=(window.SENDA_ROSTRO?Promise.resolve():script(new URL('rostro.js',AQUI).href)).catch(()=>0));
  let cuerpo=null; const cargarCuerpo=()=>cuerpo||(cuerpo=(window.SENDA_CUERPO?Promise.resolve():script(new URL('cuerpo.js',AQUI).href)).catch(()=>0));
  function cargar(url,ms){ if(cache[url]) return cache[url];
    return cache[url]=enIndice(url).then(si=>!si?null:Promise.race([ Promise.all([cargarLibs(),cargarMeshopt()]).then(([,dec])=>new Promise((ok,ko)=>{ const L=new THREE.GLTFLoader(FONDO||undefined); if(dec&&L.setMeshoptDecoder) L.setMeshoptDecoder(dec); L.load(url,ok,undefined,ko); })), new Promise(ok=>setTimeout(()=>ok(null),Math.max(ms||0,120000)) /* como los catálogos: en móvil o red lenta tardan; con 4 s los personajes se quedaban en figura de cajas toda la visita */) ])
      ).then(g=>{ if(!g) delete cache[url]; return g||null; }).catch(e=>{ delete cache[url]; console.info('Modelo opcional no disponible, sigo con la figura sencilla:',url); return null; }); } /* lo que no llega no se guarda: un reintento vuelve a pedirlo */
  /* FIGURAS COMPACTAS A DISTANCIA: una figura son 7-20 mallas de color liso con el mismo esqueleto. A partir de COMPACTA.lejos metros se dibuja como una
     sola malla (mismos huesos, geometría y animación; el color de cada material pasa a los vértices) y al acercarse vuelven las piezas. Lo que tiene
     textura, transparencia o luz propia (ojos encendidos, pantallas) se sigue dibujando aparte. Si cambian la ropa, el tinte o una pieza visible, se rehace.
     La distancia tiene en cuenta el teleobjetivo de las cinemáticas. Más allá de 30 y 55 m la animación avanza cada 2 y 3 fotogramas, sin perder tiempo. */
  const COMPACTA={lejos:10,cerca:8.5,activa:true,niveles:[[9,0.016],[22,0.03]]} /* niveles: desde qué distancia (m) y tamaño de celda (parte de la estatura) de las versiones lejanas */, GEOC={}, _pc=new THREE.Vector3(), _pg=new THREE.Vector3(); let NF=0, ultC=-1; const MATC={};
  /* material de la figura unida: la rugosidad y el metal de cada pieza van en los vértices, así que la seda sigue brillando y la lana no. Por eso la gente de
     ambiente (unir) se dibuja siempre en una sola malla, también de cerca: una llamada por persona en vez de una por prenda. */
  function materialC(side){ if(MATC[side]) return MATC[side]; const m=MATC[side]=new THREE.MeshStandardMaterial({vertexColors:true,skinning:true,roughness:1,metalness:1,side});
    m.onBeforeCompile=sh=>{ sh.vertexShader='attribute vec2 acabado; varying vec2 vAcabado;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vAcabado=acabado;');
      sh.fragmentShader='varying vec2 vAcabado;\n'+sh.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor*=vAcabado.x;').replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n metalnessFactor*=vAcabado.y;'); }; return m; }
  /* piezas(G,{acc:['gorra','mochila'], pelo:1}): enciende los accesorios (nodos acc_<nombre>…) y el peinado (peloN…) de esta persona */
  function piezas(G,p){ const d=G&&G.userData.modelo; if(!d||!p) return; d.m.traverse(c=>{ let k=/^acc_([a-z]+)/.exec(c.name); if(k){ c.visible=(p.acc||[]).includes(k[1]); return; } k=/^pelo(\d)/.exec(c.name); if(k) c.visible=[].concat(p.pelo||0).includes(+k[1]); }); } /* pelo puede ser una lista (corto + coleta); un número que no existe es cabeza rapada */
  /* porte(G, rad): espalda más o menos vencida hacia delante (gente mayor, quien carga peso), sumada a cualquier animación. 0 la quita. */
  const _X=new THREE.Vector3(1,0,0), _pq=new THREE.Quaternion(), _pr=new THREE.Quaternion();
  function porte(G,a){ const d=G&&G.userData.modelo; if(!d) return; if(!a){ d.porte=null; return; } d.porte={a,g:G,h:['spine_01','spine_02'].map(n=>d.m.getObjectByName(n)).filter(Boolean).map(b=>({b,q:b.quaternion.clone(),u:new THREE.Quaternion()}))}; }
  function portePaso(d){ const P=d.porte; P.g.getWorldQuaternion(_pq); _pr.copy(_pq).multiply(_qd.setFromAxisAngle(_X,-P.a)).multiply(_pq.invert()); _qd.copy(_pr); P.h.forEach(e=>girar(e.b,0.5,_qd,e.q,e.u)); }
  /* CONSTITUCIÓN: cuerpos distintos con la misma malla, el mismo esqueleto y las mismas animaciones. volumen y reparto son desviaciones típicas (0 = como está modelado): volumen, de flaco a corpulento;
     reparto, de más hombro (−) a más cadera (+). Cuánto cambia cada zona con cada uno sale de medir 1.200 cuerpos al azar de MHR (Meta, Apache 2.0): esos dos ejes explican el 96 % de la variación.
     Se aplica una vez en la pose de enlace, hueso a hueso y a lo ancho del hueso: la ropa y el cinturón se ensanchan con el cuerpo, la cabeza, las manos y los pies no cambian. Ni triángulos, ni llamadas, ni coste por fotograma. */
  const CONSTI={ /* [volumen, reparto]; en el tronco, a lo ancho y a lo hondo */
    upperarm:[.094,.005], lowerarm:[.064,-.007], thigh:[.101,.042], calf:[.057,.012], neck_01:[.02,-.008], clavicle:[.045,-.02],
    pelvis:[.085,.047,.15,.028], spine_01:[.127,.025,.18,.016], spine_02:[.11,-.005,.18,-.01], spine_03:[.07,-.03,.155,-.03] };
  function constitucion(G,c){ const d=G&&G.userData.modelo; if(!d||!c) return false; const ya=new Map(), p=(M,v)=>v.setFromMatrixPosition(M.clone().invert()); let n=0;
    d.m.traverse(o=>{ if(!o.isSkinnedMesh||o.userData.compacta) return; const S=o.skeleton, orig=S.enlace||(S.enlace=S.boneInverses); let N=ya.get(orig);
      if(!N){ const ix={}; S.bones.forEach((b,i)=>ix[b.name]=i); if(ix.pelvis==null||ix.neck_01==null||ix.thigh_l==null||ix.thigh_r==null) return; const P=k=>p(orig[ix[k]],new THREE.Vector3()), up=P('neck_01').sub(P('pelvis')).normalize(), la=P('thigh_l').sub(P('thigh_r')); la.addScaledVector(up,-la.dot(up)).normalize(); const fr=new THREE.Vector3().crossVectors(la,up);
        N=S.bones.map((b,i)=>{ const q=CONSTI[b.name]||CONSTI[b.name.replace(/_[lr]$/,'')]; if(!q) return orig[i]; const f=(a,z)=>Math.max(.72,1+a*(c.volumen||0)+z*(c.reparto||0)), o0=p(orig[i],new THREE.Vector3()), A=new THREE.Matrix4(); let ejes;
          if(q.length===4) ejes=[[la,f(q[0],q[1])],[fr,f(q[2],q[3])]]; else { const hijo=S.bones.findIndex(h=>h.parent===b&&!/leaf/.test(h.name)), e=hijo<0?up.clone():p(orig[hijo],new THREE.Vector3()).sub(o0).normalize(), u=new THREE.Vector3().crossVectors(e,Math.abs(e.dot(fr))<.9?fr:la).normalize(), k=f(q[0],q[1]); ejes=[[u,k],[new THREE.Vector3().crossVectors(e,u),k]]; }
          const m=[1,0,0,0,1,0,0,0,1]; ejes.forEach(([v,k])=>{ const a=v.toArray(); for(let r=0;r<3;r++) for(let s=0;s<3;s++) m[r*3+s]+=(k-1)*a[r]*a[s]; }); A.set(m[0],m[1],m[2],0,m[3],m[4],m[5],0,m[6],m[7],m[8],0,0,0,0,1); const t=o0.clone().sub(o0.clone().applyMatrix4(A)); A.setPosition(t); return orig[i].clone().multiply(A); }); ya.set(orig,N); }
      S.boneInverses=N; n++; });
    if(n){ d.consti=c; if(d.cmp&&d.cmp.on) expandir(d); if(d.cmp) d.cmp.firma=''; } return n>0; }
  /* FACCIONES: caras distintas con la misma cabeza. Un campo suave mueve a la vez piel, ojos, cejas, pelo, barba y gorra en la pose de enlace, así que nada se separa; lo manda el peso del hueso Head y muere en el cuello.
     Siete semblantes por cabeza (0 = como está modelada), compartidos por todos los que lo llevan. Ni triángulos, ni llamadas, ni coste por fotograma; rostro.js mide la cara nueva y habla y parpadea con ella. Cifras a ojo, dentro de lo corriente en una persona adulta. */
  const SEMBLANTES=7, COSTE={n:0,ms:0,max:0}, FAZ=new Map(), FGEO=new Map(), RASGOS=['cara','mand','largo','pomulo','ojos','narizA','narizL','narizP','caballete','boca','menton','arco','cejas'];
  const semblante=(n,mujer)=>{ let h=(n*2654435761+(mujer?977:131))>>>0; const r=()=>{ h^=h<<13; h>>>=0; h^=h>>>17; h^=h<<5; h>>>=0; return h/4294967296; }, o={}; for(let i=0;i<6;i++) r(); RASGOS.forEach(k=>{ const v=r()*2-1; o[k]=n?Math.sign(v)*(.5+1.1*Math.abs(v))*(mujer&&/mand|arco|menton|caballete/.test(k)?.6:1):0; }); return o; };
  const _gs=(d,s)=>Math.exp(-d*d/(2*s*s)), _ss=(a,b,t)=>{ const k=Math.min(1,Math.max(0,(t-a)/(b-a))); return k*k*(3-2*k); };
  function campo(q,f,a,w){ const k=f.k, X=q.x/k, x=Math.abs(X), s=Math.sign(X)||1, Y=(q.y-f.ey)/k, Z=(q.z-f.nz)/k, n=f.ny, m=f.ym, fr=_ss(-.075,-.035,Z), cu=_ss(m-.05,m-.005,Y);
    const dx=X*.035*a.cara*cu+X*.075*a.mand*cu*(1-_ss(n-.05,n,Y))+s*.0028*a.pomulo*_gs(Math.hypot(x-.055,Y+.035),.02)+s*.0012*a.ojos*_gs(Y,.022)*_ss(0,.02,x)*(1-_ss(.05,.075,x))*fr+X*.17*a.narizA*_gs(Math.hypot(x-.012,Y-n),.011)*fr+X*.07*a.boca*_gs(Y-n+.036,.012)*(1-_ss(.03,.05,x))*fr;
    const dy=Math.max(m-n,Math.min(0,Y-n))*.055*a.largo*_ss(m-.07,m-.015,Y)-.0026*a.narizL*_gs(Math.hypot(X,Y-n),.013)*fr+.0018*a.cejas*_gs(Y-.022,.012)*fr;
    const dz=(.0034*a.narizP*_gs(X,.011)*_gs(Y-n,.016)+.0022*a.caballete*_gs(X,.008)*_gs(Y-n*.45,.01)+.003*a.menton*_gs(Math.hypot(X,Y-m-.008),.016)+.0018*a.arco*_gs(Y-.02,.009)*(1-_ss(.05,.075,x)))*fr;
    q.x+=dx*k*w; q.y+=dy*k*w; q.z+=dz*k*w; }
  /* CAPAS: lo de abajo no asoma por lo de arriba. Cada vértice de la capa de abajo que queda tapado se hunde hasta `m` metros bajo la malla que lo cubre, en la pose de enlace; el borde de la prenda no se toca. Se calcula una vez por pareja de mallas y se comparte. Solo piel bajo pelo: en cuellos y solapas, que se cruzan a propósito, empeoraba. */
  const CAPAS=[[/^(piel|piel_cara|cuerpo_skin)$/,/^pelo[0-9_]/,.003,.007]], HUND=new Map();
  function tapas(o,g){ const k=g.uuid; let R=HUND.get(k); if(R) return R; const P=g.attributes.position, I=g.index?g.index.array:null, N=I?I.length:P.count, V=[], id=[], W=new Map(), B=new Map(); for(let i=0;i<P.count;i++){ const v=new THREE.Vector3(lee(P,i,0),lee(P,i,1),lee(P,i,2)).applyMatrix4(o.bindMatrix), h=Math.round(v.x*2e4)+'|'+Math.round(v.y*2e4)+'|'+Math.round(v.z*2e4); if(!W.has(h)) W.set(h,i); id.push(W.get(h)); V.push(v); }
    const ar=(a,b)=>a<b?a+'_'+b:b+'_'+a; R=[]; for(let t=0;t<N;t+=3){ const i=[0,1,2].map(j=>id[I?I[t+j]:t+j]); if(i[0]===i[1]||i[1]===i[2]||i[0]===i[2]) continue; const q=new THREE.Triangle(V[i[0]],V[i[1]],V[i[2]]); if(q.getArea()<1e-9) continue; const c=q.getMidpoint(new THREE.Vector3()); R.push({q,i,c,r:Math.max(c.distanceTo(q.a),c.distanceTo(q.b),c.distanceTo(q.c)),n:q.getNormal(new THREE.Vector3())}); for(let j=0;j<3;j++){ const e=ar(i[j],i[(j+1)%3]); B.set(e,(B.get(e)||0)+1); } }
    R.forEach(f=>f.b=[0,1,2].map(j=>B.get(ar(f.i[j],f.i[(j+1)%3]))===1)); HUND.set(k,R); return R; }
  function hundida([o,g],arriba,m,tope){ const k=g.uuid+'<'+arriba.map(x=>x[1].uuid).join('+'); let N=HUND.get(k); if(N) return N; const P=g.attributes.position, v=new THREE.Vector3(), c=new THREE.Vector3(), mc=new THREE.Vector3(), b=new THREE.Vector3(), inv=new THREE.Matrix4().copy(o.bindMatrix).invert(), T=[].concat(...arriba.map(x=>tapas(x[0],x[1]))), caja=new THREE.Box3(); T.forEach(f=>{ caja.expandByPoint(f.q.a); caja.expandByPoint(f.q.b); caja.expandByPoint(f.q.c); }); caja.expandByScalar(tope); let A=null;
    for(let i=0;i<P.count;i++){ v.set(lee(P,i,0),lee(P,i,1),lee(P,i,2)).applyMatrix4(o.bindMatrix); if(!caja.containsPoint(v)) continue; let d=tope, me=null; for(let t=0;t<T.length;t++){ const f=T[t], l=f.r+d; if(v.distanceToSquared(f.c)>l*l) continue; f.q.closestPointToPoint(v,c); const e=v.distanceTo(c); if(e<d){ d=e; me=f; mc.copy(c); } } if(!me) continue;
      me.q.getBarycoord(mc,b); if((me.b[0]&&b.z<.02)||(me.b[1]&&b.x<.02)||(me.b[2]&&b.y<.02)) continue; const h=(v.x-mc.x)*me.n.x+(v.y-mc.y)*me.n.y+(v.z-mc.z)*me.n.z; if(h<=-m) continue;
      if(!A){ A=new Float32Array(P.count*3); for(let j=0;j<P.count;j++) A.set([lee(P,j,0),lee(P,j,1),lee(P,j,2)],j*3); } v.addScaledVector(me.n,-(h+m)).applyMatrix4(inv).toArray(A,i*3); }
    N=A?conPuntos(g,A):g; HUND.set(k,N); return N; }
  function conPuntos(g,A){ const N=new THREE.BufferGeometry(); Object.keys(g.attributes).forEach(q=>N.setAttribute(q,g.attributes[q])); N.setAttribute('position',new THREE.BufferAttribute(A,3)); N.setIndex(g.index); g.groups.forEach(q=>N.addGroup(q.start,q.count,q.materialIndex)); if(Object.keys(g.morphAttributes).length){ N.morphAttributes=g.morphAttributes; N.morphTargetsRelative=g.morphTargetsRelative; } N.boundingSphere=g.boundingSphere; N.boundingBox=g.boundingBox; Object.assign(N.userData,g.userData); return N; }
  function facciones(G,n,mujer){ const d=G&&G.userData.modelo; n=Math.floor(n); if(!d||!(n>=0&&n<SEMBLANTES)) return false; const L=[]; let ojos=null, piel=null, mal=false;
    d.m.traverse(o=>{ if(!o.isSkinnedMesh||o.userData.compacta) return; const g0=o.userData.geoCara||o.geometry; if(g0!==o.geometry&&o.userData.geoPuesta!==o.geometry) mal=true; /* la está usando rostro.js */ const t=!Array.isArray(o.material)&&o.material.name||''; L.push([o,g0]); if(/^(iris|ojos)(_\d+)?$/.test(o.name||'')||(t==='ojos'&&!/visor|gafas/.test(o.name||''))) ojos=[o,g0]; else if(/^(piel|piel_cara|cuerpo_skin)$/.test(t)&&!/^pelo/.test(o.name||'')&&(!piel||g0.attributes.position.count>piel[1].attributes.position.count)) piel=[o,g0]; });
    if(mal||!ojos||!piel) return false; const pun=([o,g],f)=>{ const P=g.attributes.position, v=new THREE.Vector3(); for(let i=0;i<P.count;i++) f(v.set(lee(P,i,0),lee(P,i,1),lee(P,i,2)).applyMatrix4(o.bindMatrix),i); }, hi=o=>o.skeleton.bones.findIndex(b=>b.name==='Head'), peso=(g,i,h)=>{ const I=g.attributes.skinIndex, W=g.attributes.skinWeight; let w=0, t=0; for(let j=0;j<4;j++){ const q=lee(W,i,j); t+=q; if((j===0?I.getX(i):j===1?I.getY(i):j===2?I.getZ(i):I.getW(i))===h) w+=q; } return t?w/t:0; };
    const t0=performance.now(); let f=FAZ.get(piel[1].uuid); if(f===undefined){ let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; pun(ojos,v=>{ if(v.x<=0) return; x0=Math.min(x0,v.x); x1=Math.max(x1,v.x); y0=Math.min(y0,v.y); y1=Math.max(y1,v.y); }); const k=(x0+x1)/2/.0345, ey=(y0+y1)/2; f=null;
      if(k>.3&&k<2.6){ let nz=null, me=1e9; const h=hi(piel[0]); pun(piel,(v,i)=>{ if(Math.abs(v.x)<.008*k&&v.y<ey&&v.y>ey-.07*k&&(!nz||v.z>nz.z)) nz=v.clone(); }); if(nz){ pun(piel,(v,i)=>{ if(Math.abs(v.x)<.008*k&&v.z>nz.z-.05*k&&v.y>nz.y-.1*k&&v.y<me&&peso(piel[1],i,h)>.3) me=v.y; }); f={k,ey,nz:nz.z,ny:(nz.y-ey)/k,ym:(me-ey)/k}; } } FAZ.set(piel[1].uuid,f); }
    if(!f) return false; const a=semblante(n,!!mujer);
    const nom=o=>!Array.isArray(o.material)&&o.material.name||'';
    L.forEach(([o,g0])=>{ let g=g0; CAPAS.forEach(([ab,ar,m,t])=>{ if(!ab.test(nom(o))) return; const S=L.filter(x=>x[0]!==o&&x[0].visible&&ar.test(x[0].name||'')&&!ab.test(nom(x[0]))); if(S.length) g=hundida([o,g],S,m,t); });
      let N=g; if(n){ const c=g.uuid+'|'+n+'|'+piel[1].uuid; N=FGEO.get(c); if(!N){ const h=hi(o), P=g.attributes.position; let A=null; const inv=new THREE.Matrix4().copy(o.bindMatrix).invert(); if(h>=0) pun([o,g],(v,i)=>{ if(v.y<f.ey+(f.ym-.08)*f.k) return; const w=peso(g,i,h); if(w<.01) return; if(!A){ A=new Float32Array(P.count*3); for(let j=0;j<P.count;j++) A.set([lee(P,j,0),lee(P,j,1),lee(P,j,2)],j*3); } campo(v,f,a,w); v.applyMatrix4(inv).toArray(A,i*3); });
        if(!A) N=g; else { N=conPuntos(g,A); } FGEO.set(c,N); } }
      o.userData.geoCara=g0; o.userData.geoPuesta=o.geometry=N; });
    d.cara=n; const ms=performance.now()-t0; COSTE.n++; COSTE.ms+=ms; COSTE.max=Math.max(COSTE.max,ms); if(d.cmp&&d.cmp.on) expandir(d); if(d.cmp) d.cmp.firma=''; return true; }
  function unir(G){ const d=G&&G.userData.modelo; if(d) d.unida=true; }
  const camara=()=>{ const S=window.SENDA; return S&&S.cam?S.cam():null; };
  function lejania(d,cam){ cam.getWorldPosition(_pc); d.m.getWorldPosition(_pg); const t=cam.isPerspectiveCamera?Math.tan((cam.fov||60)*Math.PI/360)/0.7:1; d.lej=_pc.distanceTo(_pg)*Math.min(1,t);
    const cara=window.SENDA_ROSTRO&&SENDA_ROSTRO.nivel(d), quiere=COMPACTA.activa&&!cara&&(d.unida||d.lej>(d.cmp&&d.cmp.on?COMPACTA.cerca:COMPACTA.lejos));
    if(!quiere){ if(d.cmp&&d.cmp.on) expandir(d); return; } if(d.nocmp) return;
    if(d.cmp&&d.cmp.on){ if(firmaC(d,d.cmp.partes)===d.cmp.firma){ nivel(d); return; } expandir(d); }
    if(ultC===NF) return; ultC=NF; /* una por fotograma */
    try{ compactar(d); }catch(e){ d.nocmp=true; if(d.cmp) expandir(d); console.info('Figura sin versión compacta:',e.message); } }
  function piezasC(d){ const L=[]; d.m.traverse(o=>{ if(!o.isSkinnedMesh||o.userData.compacta) return; let p=o; while(p&&p!==d.m){ if(!p.visible) return; p=p.parent; } const m=o.material;
      if(!m||Array.isArray(m)||m.map||m.normalMap||m.transparent||m.alphaTest>0||m.visible===false||o.morphTargetInfluences&&o.morphTargetInfluences.length||(m.emissive&&m.emissive.getHex()&&m.emissiveIntensity>0)) return; L.push(o); }); return L; }
  const firmaC=(d,L0)=>{ const L=piezasC(d); return L.map(o=>o.uuid+o.material.color.getHexString()).join(); };
  function expandir(d){ const c=d.cmp; c.on=false; c.malla.visible=false; c.partes.forEach(o=>{ if(o.userData.capas!=null){ o.layers.mask=o.userData.capas; delete o.userData.capas; } }); }
  const lee=(a,i,k)=>{ const v=k===0?a.getX(i):k===1?a.getY(i):k===2?a.getZ(i):a.getW(i); if(!a.normalized) return v; const A=(a.data?a.data.array:a.array); return A instanceof Int8Array?Math.max(v/127,-1):A instanceof Uint8Array?v/255:A instanceof Int16Array?Math.max(v/32767,-1):A instanceof Uint16Array?v/65535:v; }; /* los GLB cuantizados guardan enteros normalizados y r128 no los convierte al leer */
  /* dónde cae una pieza en la figura unida */
  const enC=(o,ref,rem)=>{ const B=o.skeleton.bones; let T=null; for(let j=0;j<B.length;j++){ if(rem[j]<0) throw new Error('huesos distintos'); const M=ref[rem[j]].clone().invert().multiply(o.skeleton.boneInverses[j]).multiply(o.bindMatrix); if(!T) T=M; else if(M.elements.some((e,q)=>Math.abs(e-T.elements[q])>2e-3)) throw new Error('poses de enlace distintas'); } return T; };
  function geometriaC(L){ const k=L.map(o=>o.geometry.uuid).join(); if(GEOC[k]) return GEOC[k];
    /* caras distintas: se comparte toda la figura unida (pesos, normales, índices y versiones lejanas) y solo cambian las posiciones de las piezas que tienen facciones */
    const suya=o=>o.userData.geoCara&&o.userData.geoPuesta===o.geometry&&o.geometry!==o.userData.geoCara; if(L.some(suya)){ const B=geometriaC(L.map(o=>suya(o)?{geometry:o.userData.geoCara,skeleton:o.skeleton,bindMatrix:o.bindMatrix,userData:{}}:o)), S0=L[0].skeleton, idx=new Map(S0.bones.map((b,i)=>[b.name,i])), P=B.P.array.slice(), v=new THREE.Vector3(); B.le=B.le||[];
      L.forEach((o,t)=>{ if(!suya(o)) return; const M=enC(o,S0.boneInverses,o.skeleton.bones.map(b=>idx.has(b.name)?idx.get(b.name):-1)), A=o.geometry.attributes.position, a=B.tramos[t][0]; for(let i=0;i<A.count;i++) v.set(lee(A,i,0),lee(A,i,1),lee(A,i,2)).applyMatrix4(M).toArray(P,(a+i)*3); });
      return GEOC[k]=Object.assign({},B,{P:new THREE.BufferAttribute(P,3)}); }
    const S0=L[0].skeleton, ref=S0.boneInverses, idx=new Map(S0.bones.map((b,i)=>[b.name,i]));
    let nv=0, ni=0; L.forEach(o=>{ const g=o.geometry, n=g.attributes.position.count; nv+=n; ni+=g.index?g.index.count:n; });
    const P=new Float32Array(nv*3), N=new Float32Array(nv*3), SI=new Uint16Array(nv*4), SW=new Float32Array(nv*4), I=new Uint32Array(ni), tramos=[], v=new THREE.Vector3(), NM=new THREE.Matrix3(); let ov=0, oi=0;
    L.forEach(o=>{ const g=o.geometry, A=g.attributes, B=o.skeleton.bones, rem=B.map(b=>idx.has(b.name)?idx.get(b.name):-1), T=enC(o,ref,rem);
      NM.getNormalMatrix(T); const n=A.position.count; tramos.push([ov,n]);
      for(let i=0;i<n;i++){ v.set(lee(A.position,i,0),lee(A.position,i,1),lee(A.position,i,2)).applyMatrix4(T); P.set([v.x,v.y,v.z],(ov+i)*3); v.set(lee(A.normal,i,0),lee(A.normal,i,1),lee(A.normal,i,2)).applyMatrix3(NM).normalize(); N.set([v.x,v.y,v.z],(ov+i)*3);
        let s=0; for(let q=0;q<4;q++) s+=lee(A.skinWeight,i,q); for(let q=0;q<4;q++){ const j=q===0?A.skinIndex.getX(i):q===1?A.skinIndex.getY(i):q===2?A.skinIndex.getZ(i):A.skinIndex.getW(i); SI[(ov+i)*4+q]=Math.max(0,rem[j]||0); SW[(ov+i)*4+q]=lee(A.skinWeight,i,q)/(s||1); } }
      if(g.index) for(let i=0;i<g.index.count;i++) I[oi+i]=g.index.getX(i)+ov; else for(let i=0;i<n;i++) I[oi+i]=i+ov; oi+=g.index?g.index.count:n; ov+=n; });
    return GEOC[k]={P:new THREE.BufferAttribute(P,3),N:new THREE.BufferAttribute(N,3),SI:new THREE.BufferAttribute(SI,4),SW:new THREE.BufferAttribute(SW,4),I:new THREE.BufferAttribute(I,1),tramos,nv}; }
  /* VERSIÓN LEJANA: los mismos vértices con menos triángulos. Los que caen en la misma celda, pieza y hueso se funden en el más céntrico; a 9 m la celda mide unos 3 cm y no se aprecia.
     Solo cambia la lista de índices, compartida por todas las figuras con las mismas prendas: ni descarga ni memoria de vértices aparte. */
  function lejana(Q,k){ Q.le=Q.le||[]; if(Q.le[k]) return Q.le[k]; const P=Q.P.array, SI=Q.SI.array, SW=Q.SW.array, I=Q.I.array; let y0=1e9, y1=-1e9; for(let i=1;i<P.length;i+=3){ y0=Math.min(y0,P[i]); y1=Math.max(y1,P[i]); } let ex=y1-y0; for(const a of [0,2]){ let m=1e9, M=-1e9; for(let i=a;i<P.length;i+=3){ m=Math.min(m,P[i]); M=Math.max(M,P[i]); } ex=Math.max(ex,M-m); }
    const c=ex*COMPACTA.niveles[k][1], G=new Map(), de=new Int32Array(Q.nv); Q.tramos.forEach(([a,n],t)=>{ for(let i=a;i<a+n;i++){ let h=0, w=-1; for(let q=0;q<4;q++) if(SW[i*4+q]>w){ w=SW[i*4+q]; h=SI[i*4+q]; } const key=t+'|'+h+'|'+Math.floor(P[i*3]/c)+'|'+Math.floor(P[i*3+1]/c)+'|'+Math.floor(P[i*3+2]/c); let g=G.get(key); if(!g) G.set(key,g={x:0,y:0,z:0,l:[]}); g.x+=P[i*3]; g.y+=P[i*3+1]; g.z+=P[i*3+2]; g.l.push(i); } });
    G.forEach(g=>{ const n=g.l.length, x=g.x/n, y=g.y/n, z=g.z/n; let b=g.l[0], bd=1e9; g.l.forEach(i=>{ const e=(P[i*3]-x)**2+(P[i*3+1]-y)**2+(P[i*3+2]-z)**2; if(e<bd){ bd=e; b=i; } }); g.l.forEach(i=>de[i]=b); });
    const O=[], ya=new Set(); for(let i=0;i<I.length;i+=3){ const a=de[I[i]], b=de[I[i+1]], d=de[I[i+2]]; if(a===b||b===d||a===d) continue; const m=Math.min(a,b,d), t=(m===a?[a,b,d]:m===b?[b,d,a]:[d,a,b]).join(); if(ya.has(t)) continue; ya.add(t); O.push(a,b,d); }
    return Q.le[k]=new THREE.BufferAttribute(new Uint32Array(O),1); }
  function nivel(d){ const c=d.cmp, N=COMPACTA.niveles; let k=-1; N.forEach(([m],i)=>{ if(d.lej>(c.nv>=i?m*0.9:m)) k=i; }); if(k===c.nv) return; c.nv=k; c.malla.geometry.setIndex(k<0?c.Q.I:lejana(c.Q,k)); }
  function compactar(d){ const L=piezasC(d); if(L.length<3){ d.nocmp=!L.length; return; } const Q=geometriaC(L), C=new Float32Array(Q.nv*3), R=new Float32Array(Q.nv*2);
    L.forEach((o,q)=>{ const [a,n]=Q.tramos[q], c=o.material.color, ru=o.material.roughness==null?0.72:o.material.roughness, mt=o.material.metalness||0, vc=o.material.vertexColors&&o.geometry.attributes.color; for(let i=0;i<n;i++){ R[(a+i)*2]=ru; R[(a+i)*2+1]=mt; C[(a+i)*3]=c.r*(vc?lee(vc,i,0):1); C[(a+i)*3+1]=c.g*(vc?lee(vc,i,1):1); C[(a+i)*3+2]=c.b*(vc?lee(vc,i,2):1); } });
    const g=new THREE.BufferGeometry(); g.setAttribute('position',Q.P); g.setAttribute('normal',Q.N); g.setAttribute('skinIndex',Q.SI); g.setAttribute('skinWeight',Q.SW); g.setAttribute('color',new THREE.BufferAttribute(C,3)); g.setAttribute('acabado',new THREE.BufferAttribute(R,2)); g.setIndex(Q.I);
    const piv=d.m.parent, alto=(piv.parent&&piv.parent.userData.alto)||2; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,alto*0.5,0),alto*0.9);
    const mat=materialC(L.some(o=>o.material.side===THREE.DoubleSide)?THREE.DoubleSide:L[0].material.side);
    if(d.cmp){ d.cmp.malla.geometry.dispose(); piv.remove(d.cmp.malla); }
    const s=new THREE.SkinnedMesh(g,mat); s.userData.compacta=true; s.userData.sinColision=true; s.castShadow=L.some(o=>o.castShadow); s.receiveShadow=L.some(o=>o.receiveShadow); piv.add(s); s.updateMatrixWorld(true); s.bind(new THREE.Skeleton(L[0].skeleton.bones,L[0].skeleton.boneInverses),new THREE.Matrix4());
    L.forEach(o=>{ o.userData.capas=o.layers.mask; o.layers.mask=0; }); d.cmp={on:true,malla:s,partes:L,firma:firmaC(d),Q,nv:-1}; nivel(d); }
  /* falda larga: la deformación «sentada» del modelo (tools/lib/falda.mjs) se enciende al sentarse, para que la tela caiga del regazo en vez de partirse por la rodilla */
  const faldasDe=m=>{ const L=[]; m.traverse(o=>{ if(o.morphTargetDictionary&&o.morphTargetDictionary.sentada!=null) L.push(o); }); return L.length?L:null; };
  function faldaPaso(v,dt){ const s=/^(sit|Sitting_(?!Exit)|Driving)/i.test(v.actual||'')?1:0, w=v.fw==null?s:v.fw+(s-v.fw)*(1-Math.exp(-dt*7)); v.fw=Math.abs(w-s)<0.004?s:w; v.faldas.forEach(o=>{ o.morphTargetInfluences[o.morphTargetDictionary.sentada]=v.fw; }); }
  function bucle(){ if(reloj) return; reloj=new THREE.Clock(); const f=()=>{ const dt=Math.min(0.05,reloj.getDelta()); NF++; const cam=camara(); vivos.forEach((v,iv)=>{ let o=v.m; while(o){ if(!o.visible) return; o=o.parent; } /* oculto (en su casa, tras una puerta, otra cubierta): no se anima; su lógica sigue en la página (D11) */ if(cam&&(NF+iv)%12===0) lejania(v,cam); v.ac=(v.ac||0)+dt; const SE=window.SENDA_SECTORES, cada=SE&&SE.tapadas.has(v.G)?4:v.lej>55?3:v.lej>30?2:1; if((NF+iv)%cada) return; const du=v.ac, RO=v.rostro&&v.rostro.on?window.SENDA_ROSTRO:null; v.ac=0; const CU=window.SENDA_CUERPO; if(RO) RO.antes(v); if(v.largo) largoAntes(v); if(CU) CU.antes(v); if(v.pose&&v.pose.antes) v.pose.antes(); v.mixer.update(du); if(v.trans) transPaso(v,du); if(CU) CU.paso(v,du); if(v.faldas===undefined) v.faldas=faldasDe(v.m); if(v.faldas) faldaPaso(v,du); if(v.monta) montaPaso(v); if(v.pose) v.pose(v,du); if(v.bst) anclajesPaso(v,du); if(v.porte&&!v.pose&&!(v.lej>25)) portePaso(v); if(v.mira) mirarPaso(v,du); if(v.mano&&!(v.lej>25)) manoPaso(v,du); if(v.largo&&!(v.lej>45)) largoPaso(v,du); if(RO) RO.paso(v,du); }); requestAnimationFrame(f); }; requestAnimationFrame(f); }
  /* alto del modelo en reposo. Box3.setFromObject no vale: suma los morfos (la falda larga trae los de sentarse y andar), medía 1,95 m a las invitadas de la gala y las encogía */
  function altoDe(m){ let a=Infinity, b=-Infinity; const q=new THREE.Box3(); m.updateMatrixWorld(true); m.traverse(o=>{ if(!o.isMesh||!o.geometry||!o.geometry.attributes.position) return; const g=o.geometry; q.setFromBufferAttribute(g.attributes.position).applyMatrix4(o.matrixWorld); a=Math.min(a,q.min.y); b=Math.max(b,q.max.y); }); return b-a; }
  /* monta(G,true): a horcajadas (ikarú, moto). Sobre la postura sentada, los muslos se abren a los lados del asiento y las pantorrillas cuelgan. G.position.y + lo que devuelve «cadera» = altura de la cadera. */
  const _mp1=new THREE.Vector3(), _mp2=new THREE.Vector3(), _mo1=new THREE.Vector3(), _mo2=new THREE.Vector3(), _mo3=new THREE.Vector3(), _moq=new THREE.Quaternion(), _mog=new THREE.Quaternion();
  function apunta(b,h,x,y,z){ b.updateWorldMatrix(true,true); b.getWorldPosition(_mo1); h.getWorldPosition(_mo2).sub(_mo1).normalize(); _mo3.set(x,y,z).normalize().applyQuaternion(_mog); _moq.setFromUnitVectors(_mo2,_mo3); b.parent.getWorldQuaternion(_qp); _qd.copy(_qp).invert().multiply(_moq).multiply(_qp); b.quaternion.premultiply(_qd); }
  function montaPaso(d){ const M=d.monta; if(!M.p){ const h=n=>d.m.getObjectByName(n); M.p=['l','r'].map(k=>[h('thigh_'+k),h('calf_'+k),h('foot_'+k),h('ball_'+k)]); M.p=M.p.every(q=>q[0]&&q[1]&&q[2])?M.p:[]; }
    d.G.getWorldQuaternion(_mog); const PT=M.puntos, toca=(L,s)=>{ for(const o of L){ o.getWorldPosition(_mp1); d.G.worldToLocal(_mp2.copy(_mp1)); if(_mp2.x*s>0) break; } return _mp1; }; // el de su lado
    M.p.forEach(([a,b,c,e],i)=>{ if(M.s==null){ a.getWorldPosition(_mo1); d.G.worldToLocal(_mo1); M.s=_mo1.x<0?-1:1; } const s=i?-M.s:M.s; if(PT&&PT.pie){ alcanza(a,b,c,toca(PT.pie,s),s*0.75,0.35,-1); if(e) apunta(c,e,s*0.12,-0.42,-1); return; } apunta(a,b,s*0.92,-0.2,-0.5); apunta(b,c,s*0.3,-1,0.12); if(e) apunta(c,e,s*0.25,-0.3,-1); });
    if(M.manillar){ const h=n=>d.m.getObjectByName(n); if(!M.b) M.b=['l','r'].map(k=>[h('upperarm_'+k),h('lowerarm_'+k),h('hand_'+k)]); M.b.forEach(([a,b,c],i)=>{ if(!a||!b||!c||M.s==null) return; const s=i?-M.s:M.s; if(PT&&PT.mano){ alcanza(a,b,c,toca(PT.mano,s),s*0.9,-0.75,0.15); return; } apunta(a,b,s*0.45,-0.8,-0.5); apunta(b,c,s*0.12,-0.05,-1); }); } }
  /* manos y pies a un punto fijo de la montura (M.puntos: {mano:[a,b],pie:[a,b]}, objetos en el asa y en la estribera): el codo y la rodilla se resuelven solos */
  const _al1=new THREE.Vector3(), _al2=new THREE.Vector3(), _al3=new THREE.Vector3(), _al4=new THREE.Vector3();
  function haciaMundo(b,h,dir){ b.updateWorldMatrix(true,true); b.getWorldPosition(_mo1); h.getWorldPosition(_mo2).sub(_mo1).normalize(); _moq.setFromUnitVectors(_mo2,dir); b.parent.getWorldQuaternion(_qp); _qd.copy(_qp).invert().multiply(_moq).multiply(_qp); b.quaternion.premultiply(_qd); }
  function alcanza(a,b,c,meta,px,py,pz){ a.updateWorldMatrix(true,true); a.getWorldPosition(_al1); b.getWorldPosition(_al2); c.getWorldPosition(_al3); const l1=_al1.distanceTo(_al2), l2=_al2.distanceTo(_al3), D=_al4.copy(meta).sub(_al1), d=Math.max(Math.abs(l1-l2)+0.005,Math.min(l1+l2-0.003,D.length())); D.normalize();
    const polo=_al3.set(px,py,pz).applyQuaternion(_mog); polo.addScaledVector(D,-polo.dot(D)).normalize(); const k=(l1*l1+d*d-l2*l2)/(2*l1*d), codo=D.clone().multiplyScalar(k*l1).addScaledVector(polo,Math.sqrt(Math.max(0,1-k*k))*l1), fin=D.clone().multiplyScalar(d).sub(codo).normalize(); haciaMundo(a,b,codo.normalize()); haciaMundo(b,c,fin); }
  function pose(G,fn){ const d=G&&G.userData.modelo; if(!d) return; if(d.pose&&d.pose.antes) d.pose.antes(); d.pose=fn||null; } /* postura calculada, tras el mezclador (cable.js): fn(d,dt); fn.antes() devuelve los huesos a su sitio */
  function monta(G,on,o){ const d=G&&G.userData.modelo; if(d) d.monta=on?Object.assign(d.monta||{},o):null; } /* o.manillar: además, las dos manos al manillar */
  /* mirar(G, objetivo|null, {max, vel}): la cabeza (y algo el cuello) se vuelve hacia un Object3D, un Vector3 o una función que lo da; se suma a la animación
     después del mezclador, con límite de giro y entrada/salida suaves. Solo presentación: no mueve la figura ni toca la lógica. null = deja de mirar. */
  const _v=new THREE.Vector3(), _w=new THREE.Vector3(), _f=new THREE.Vector3(), _q=new THREE.Quaternion(), _qp=new THREE.Quaternion(), _qd=new THREE.Quaternion(), _id=new THREE.Quaternion();
  function huesos(d){ if(d._hh!==undefined) return d._hh; let h=d.m.getObjectByName('Head')||null, n=d.m.getObjectByName('neck_01')||d.m.getObjectByName('Neck')||null;
    if(!h) d.m.traverse(o=>{ if(!h&&o.isBone&&/head/i.test(o.name)&&!/end|top|_end/i.test(o.name)) h=o; }); if(h&&!n&&h.parent&&h.parent.isBone) n=h.parent;
    d._hh=h?{h,n,qh:h.quaternion.clone(),qn:n?n.quaternion.clone():null,uh:new THREE.Quaternion(),un:new THREE.Quaternion()}:null; return d._hh; }
  function girar(b,frac,qd,base,ult){ if(b.quaternion.equals(ult)) b.quaternion.copy(base); else base.copy(b.quaternion); /* si el mezclador no anima este hueso, se parte de su pose y no se acumula */
    _q.copy(_id).slerp(qd,frac); b.parent.getWorldQuaternion(_qp); const qw=b.getWorldQuaternion(new THREE.Quaternion()); qw.premultiply(_q); b.quaternion.copy(_qp.invert().multiply(qw)); ult.copy(b.quaternion); }
  /* MANOS: sostener(G, {obj, en, gesto, sorbo}) — la mano derecha lleva un objeto de verdad: el brazo se resuelve con dos huesos hasta el punto pedido, después del
     mezclador, los dedos se cierran y el objeto va en la palma, nivelado (una copa no se vuelca al gesticular). Vale para cualquier animación, andando o sentado.
     en: punto de la mano en el espacio de la figura (m; +x a su derecha, −z al frente), para 1,80 m; se escala con su estatura.
     gesto: 'copa' (puño vertical, el pulgar arriba), 'bandeja' (palma hacia arriba) o 'tocar' (palma hacia abajo: mostrador, mesa, panel).
     sorbo:{cada} bebe de vez en cuando. obj puede faltar. SENDA_MODELO.sostener(G,null) suelta. */
  const GESTO={ copa:{q:[[1,0,0],[0,0.12,-1],[0,1,0.12]],dedos:0.72,sube:0.0,sale:0.03}, bandeja:{q:[[0,-1,0],[0.25,0,-1],[1,0,0.25]],dedos:0.12,sube:0.035,sale:0.0}, tocar:{q:[[0,1,0],[0,0,-1],[-1,0,0]],dedos:0.2,sube:-0.02,sale:0.0} };
  const _ma=new THREE.Vector3(), _mb=new THREE.Vector3(), _mc=new THREE.Vector3(), _mt=new THREE.Vector3(), _md=new THREE.Vector3(), _mp=new THREE.Vector3(), _my=new THREE.Vector3(), _mq=new THREE.Quaternion(), _mg=new THREE.Quaternion(), _mr=new THREE.Quaternion(), _ms=new THREE.Vector3(), _mm=new THREE.Matrix4();
  function sostener(G,o){ const d=G&&G.userData.modelo; if(!d) return null; if(d.mano&&d.mano.obj&&d.mano.obj.parent===G) G.remove(d.mano.obj); if(!o){ d.mano=null; return null; } const n=s=>d.m.getObjectByName(s), u=n('upperarm_r'), l=n('lowerarm_r'), h=n('hand_r'); if(!u||!l||!h) return null;
    const g=GESTO[o.gesto||'copa'], X=new THREE.Vector3(...g.q[0]).normalize(), Y=new THREE.Vector3(...g.q[1]).normalize(), Z=new THREE.Vector3(...g.q[2]).normalize(); _mm.makeBasis(X,Y,Z);
    const e=(G.userData.poblacion&&G.userData.poblacion.altura||G.userData.alto||G.userData.alt||1.75)/1.8; if(o.obj) G.add(o.obj);
    d.mano={G,u,l,h,g,e,c:n('Head'),obj:o.obj||null,en:o.en||[0.2,1.12,-0.32],q:new THREE.Quaternion().setFromRotationMatrix(_mm),dedos:['index','middle','ring','pinky'].map(f=>[1,2,3].map(k=>n(f+'_0'+k+'_r'))),w:o.ya?1:0,sorbo:o.sorbo?Object.assign({cada:14},o.sorbo):null,t:o.sorbo?3+Math.random()*(o.sorbo.cada||14):0,b:0}; return d.mano; }
  const alzar=(b,qw)=>{ b.parent.getWorldQuaternion(_mr).invert(); b.quaternion.copy(_mr.multiply(qw)); b.updateMatrixWorld(true); };
  function manoPaso(d,dt){ const M=d.mano, S=M.sorbo; M.w=Math.min(1,M.w+dt*2.5); if(S){ M.t-=dt; if(M.t<-3.2) M.t=S.cada*(0.6+Math.random()*0.8); const q=M.t<0?Math.min(1,Math.min(-M.t,3.2+M.t)/1.1):0; M.b=q*q*(3-2*q); }
    M.u.parent.updateWorldMatrix(true,false); M.u.updateMatrixWorld(true); _ma.setFromMatrixPosition(M.u.matrixWorld); _mb.setFromMatrixPosition(M.l.matrixWorld); _mc.setFromMatrixPosition(M.h.matrixWorld);
    const b=M.b, e=M.e, A=_ma.distanceTo(_mb), B=_mb.distanceTo(_mc); _mt.set(M.en[0]*e,M.en[1]*e,M.en[2]*e); if(b>0&&M.c){ /* la boca de verdad: sentado queda mucho más baja que de pie */ M.c.getWorldPosition(_mp); M.G.worldToLocal(_mp); _mt.x+=(_mp.x+0.07*e-_mt.x)*b; _mt.y+=(_mp.y-0.1*e-_mt.y)*b; _mt.z+=(_mp.z-0.19*e-_mt.z)*b; } M.G.localToWorld(_mt); _mt.lerpVectors(_mc,_mt,M.w);
    M.G.getWorldQuaternion(_mg); _md.subVectors(_mt,_ma); let D=_md.length(); _md.normalize(); D=Math.min(D,(A+B)*0.985); D=Math.max(D,Math.abs(A-B)+0.02); const c=Math.max(-1,Math.min(1,(A*A+D*D-B*B)/(2*A*D))), s=Math.sqrt(1-c*c);
    _mp.set(0.42+0.5*b,-1,0.35).applyQuaternion(_mg); _mp.addScaledVector(_md,-_mp.dot(_md)).normalize(); /* el codo cae hacia fuera y atrás */
    _mb.copy(_ma).addScaledVector(_md,A*c).addScaledVector(_mp,A*s); /* codo */
    M.u.getWorldQuaternion(_mq); _my.set(0,1,0).applyQuaternion(_mq); _mp.subVectors(_mb,_ma).normalize(); alzar(M.u,_mq.premultiply(_qd.setFromUnitVectors(_my,_mp)));
    M.l.getWorldQuaternion(_mq); _my.set(0,1,0).applyQuaternion(_mq); _mp.copy(_ma).addScaledVector(_md,D).sub(_mb).normalize(); alzar(M.l,_mq.premultiply(_qd.setFromUnitVectors(_my,_mp)));
    M.h.getWorldQuaternion(_mq); _qp.copy(_mg).multiply(M.q); if(b>0) _qp.multiply(_qd.setFromAxisAngle(_X,0.5*b)); alzar(M.h,_mq.slerp(_qp,M.w));
    const k=M.g.dedos*M.w; M.dedos.forEach((f,i)=>f.forEach((q,j)=>{ if(!q) return; _qd.setFromAxisAngle(_X,k*(1+i*0.06)); if(j===0){ _mq.set(0,-0.70711,0,0.70711).multiply(_qd); q.quaternion.slerp(_mq,M.w); } else q.quaternion.slerp(_qd,M.w); }));
    if(M.obj){ M.h.updateMatrixWorld(true); _mt.set(-0.035-M.g.sale,0.085,0.012).applyMatrix4(M.h.matrixWorld); M.G.worldToLocal(_mt); M.obj.position.set(_mt.x,_mt.y+M.g.sube,_mt.z); M.obj.rotation.set(b*0.75,0,0); } }
  /* ARMAS LARGAS: dosManos(G, arma) — el rifle se lleva y se dispara a dos manos. La biblioteca solo trae clips de pistola, así que tras el mezclador se coloca el arma
     (culata al hombro si apunta; cruzada ante el pecho si anda, corre, espera o se agacha) y los dos brazos se resuelven hasta ella: la derecha en la empuñadura, la izquierda en el guardamanos.
     Al apuntar el tronco se perfila y la cabeza sigue al frente. En caídas, golpes, sentado o montado manda el clip. Lo pone solo props.js (enMano) con rifle y francotirador */
  const LARGO={apunta:/^Pistol_(Aim|Shoot)/, listo:/^(idle|walk|Idle_Loop|Idle_No_Loop|Walk_|Jog_|Sprint_|Crouch_|Pistol_Idle|Pistol_Reload)/};
  const _lv=new THREE.Vector3(), _lz=new THREE.Vector3(), _lx=new THREE.Vector3(), _ly=new THREE.Vector3(), _lp=new THREE.Vector3(), _lq=new THREE.Quaternion(), _lr=new THREE.Quaternion(), _lh=new THREE.Quaternion(), _lm=new THREE.Matrix4(), _lt=new THREE.Vector3();
  function dosManos(G,a,o){ const d=G&&G.userData.modelo; if(!d) return null; if(d.largo) largoAntes(d); d.largo=null; if(!a) return null; const n=s=>d.m.getObjectByName(s), H={}; for(const k of ['spine_02','Head','upperarm_r','lowerarm_r','hand_r','upperarm_l','lowerarm_l','hand_l','middle_01_l','index_01_l','pinky_01_l','middle_01_r','index_01_r','pinky_01_r']) if(!(H[k]=n(k))) return null;
    const eje=l=>{ const F=H['middle_01_'+l].position.clone().normalize(), A=H['pinky_01_'+l].position.clone().sub(H['index_01_'+l].position), N=F.clone().cross(A).normalize(); return {F,N}; }, D=eje('r'), I=eje('l'), s=D.N.x>0?1:-1; I.N.multiplyScalar(-s); /* N: el dorso; la mano izquierda es la derecha en espejo */
    const ded=[]; ['thumb','index','middle','ring','pinky'].forEach(f=>[1,2,3].forEach(k=>['l','r'].forEach(l=>{ const b=n(f+'_0'+k+'_'+l); if(b) ded.push(b); })));
    const cj=a.children[0]?new THREE.Box3().setFromObject(a.children[0].clone()):null; const hs=['spine_02','Head','upperarm_r','lowerarm_r','hand_r','upperarm_l','lowerarm_l','hand_l'].map(k=>H[k]).concat(ded);
    return d.largo={G,a,H,ded,culata:cj?-cj.min.z:0.28,apoyo:(o&&o.apoyo)||[0,0.02,0.21],Bi:new THREE.Quaternion().setFromRotationMatrix(_lm.makeBasis(I.F,I.N,_lv.crossVectors(I.F,I.N))).invert(),w:0,k:0,G0:hs.map(b=>({b,base:new THREE.Quaternion(),ult:new THREE.Quaternion(9,9,9,9)})),e:(G.userData.alto||G.userData.alt||1.8)/1.8}; }
  function largoAntes(d){ d.largo.G0.forEach(x=>{ if(x.b.quaternion.equals(x.ult)) x.b.quaternion.copy(x.base); }); }
  const girarMundo=(b,q)=>{ b.parent.getWorldQuaternion(_lr); _lh.copy(_lr).invert().multiply(q).multiply(_lr); b.quaternion.premultiply(_lh); b.updateMatrixWorld(true); };
  function largoPaso(d,dt){ const L=d.largo, H=L.H, n=d.actual||'', ap=LARGO.apunta.test(n), si=L.a.parent&&L.a.visible&&!d.mano&&!d.pose&&!d.monta&&!d.trans&&(ap||LARGO.listo.test(n)); if(!L.a.parent){ d.largo=null; return; }
    L.w=L.nuevo===undefined&&si?1:Math.max(0,Math.min(1,L.w+(si?1:-1)*dt*5)); L.nuevo=0; L.k=Math.max(0,Math.min(1,L.k+(ap?1:-1)*dt*5)); if(L.w<=0) return; const w=L.w, k=L.k*L.k*(3-2*L.k), e=L.e; L.G0.forEach(x=>x.base.copy(x.b.quaternion));
    d.m.updateWorldMatrix(true,true); L.G.getWorldQuaternion(_mog); const giro=-0.55*k*w; if(k>0){ _ly.set(0,1,0).applyQuaternion(_mog); girarMundo(H.spine_02,_lq.setFromAxisAngle(_ly,giro)); girarMundo(H.Head,_lq.setFromAxisAngle(_ly,-giro)); _lz.set(0,0,-1).applyQuaternion(_mog); girarMundo(H.Head,_lq.setFromAxisAngle(_lz,0.14*k*w)); }
    const sc=L.a.getWorldScale(_lv).x, sR=L.G.worldToLocal(H.upperarm_r.getWorldPosition(new THREE.Vector3())), sL=L.G.worldToLocal(H.upperarm_l.getWorldPosition(new THREE.Vector3()));
    const cab=n==='Pistol_Aim_Up'?0.5:n==='Pistol_Aim_Down'?-0.5:0, marco=(x,y,z)=>{ _lz.set(x,y,z).normalize(); _lx.crossVectors(_ly.set(0,1,0),_lz).normalize(); _ly.crossVectors(_lz,_lx); return new THREE.Quaternion().setFromRotationMatrix(_lm.makeBasis(_lx,_ly,_lz)); };
    const qL=marco(-0.62,-0.42,-0.72), pL=sR.clone().add(sL).multiplyScalar(0.5).add(_lp.set(0.13*e,-0.25*e,-0.23*e)), qA=marco(0,cab,-1), at=n==='Pistol_Shoot'&&d.acc[n]?Math.max(0,1-d.acc[n].time/0.16)*0.035:0, pA=sR.clone().add(_lp.set(0,0,1).applyQuaternion(qA).multiplyScalar(L.culata*sc+0.035*e-at)); pA.x-=0.02*e; pA.y-=0.05*e;
    const qW=qL.slerp(qA,k).premultiply(_mog), pW=L.G.localToWorld(pL.lerp(pA,k));
    const brazo=(l,meta,q,px,py,pz)=>{ const h=H['hand_'+l]; h.getWorldPosition(_lt); alcanza(H['upperarm_'+l],H['lowerarm_'+l],h,_lt.lerp(meta,w).clone(),px,py,pz); h.updateWorldMatrix(true,false); h.getWorldQuaternion(_lq); alzar(h,_lq.slerp(q,w).clone()); };
    const qR=qW.clone().multiply(_lq.copy(L.a.quaternion).invert()), hs=H.hand_r.getWorldScale(_lv).x; brazo('r',pW.clone().sub(_lp.copy(L.a.position).multiplyScalar(hs).applyQuaternion(qR)),qR,0.75,-1,0.25);
    L.a.updateWorldMatrix(true,false); L.a.getWorldQuaternion(qW); const F=new THREE.Vector3(-0.6,0.12,0.75).normalize().applyQuaternion(qW), N=new THREE.Vector3(0.45,-1,0).applyQuaternion(qW); N.addScaledVector(F,-N.dot(F)).normalize(); /* +z del arma: el cañón; −x: su derecha. La izquierda llega por debajo, palma arriba */
    const qI=new THREE.Quaternion().setFromRotationMatrix(_lm.makeBasis(F,N,_lx.crossVectors(F,N))).multiply(L.Bi), g=L.a.localToWorld(_lp.fromArray(L.apoyo)).clone().addScaledVector(F,-0.085*e).addScaledVector(N,0.032*e); brazo('l',g,qI,-0.35,-1,0.05);
    if(LIB&&LIB.Pistol_Aim_Neutral){ const T=L.T||(L.T=L.ded.map(b=>{ const t=LIB.Pistol_Aim_Neutral.tracks.find(x=>x.name===b.name.replace(/^index(.*_l)$/,'middle$1')+'.quaternion'); return t?new THREE.Quaternion().fromArray(t.values,0):null; })); L.ded.forEach((b,i)=>T[i]&&b.quaternion.slerp(T[i],w)); }
    L.G0.forEach(x=>x.ult.copy(x.b.quaternion)); H.spine_02.updateMatrixWorld(true); }
  function mirarPaso(d,dt){ const M=d.mira, H=huesos(d); if(!H) return; const quiere=!!M.obj&&M.activa; M.w+=((quiere?1:0)-M.w)*Math.min(1,dt*(M.vel||3)); if(M.w<0.01&&!quiere){ d.mira=null; return; }
    const o=M.obj; let t=null; if(quiere){ t=typeof o==='function'?o():o; if(t&&t.isObject3D) t=t.getWorldPosition(_w); if(t&&t.x==null&&Array.isArray(t)) t=_w.set(t[0],t[1],t[2]); } if(quiere&&!t) return; if(t) M.ult=(M.ult||new THREE.Vector3()).copy(t); else if(!M.ult) return;
    d.m.updateMatrixWorld(true); H.h.getWorldPosition(_v); const dir=_w.copy(M.ult).sub(_v); if(dir.lengthSq()<1e-4) return; dir.normalize(); const G=d.g||d.m; G.getWorldQuaternion(_qp); _f.set(0,0,-1).applyQuaternion(_qp); /* las figuras de teseo/ miran a −Z */
    _qd.setFromUnitVectors(_f,dir); let ang=2*Math.acos(Math.min(1,Math.abs(_qd.w))); const max=M.max||1.05; if(ang>max){ const f=max/ang*Math.min(1,Math.max(0,(2.3-ang)/0.5)); _q.copy(_qd); if(_q.w<0) _q.set(-_q.x,-_q.y,-_q.z,-_q.w); _qd.copy(_id).slerp(_q,f); } /* hasta su límite; a quien queda detrás no se le mira retorciendo el cuello */
    if(H.n) girar(H.n,0.35*M.w,_qd,H.qn,H.un); girar(H.h,(H.n?0.65:1)*M.w,_qd,H.qh,H.uh); }
  function mirar(G,obj,o){ const d=G&&G.userData.modelo; if(!d) return false; o=o||{}; if(!d.mira) d.mira={w:0}; d.mira.obj=obj; d.mira.activa=!!obj; d.mira.max=o.max; d.mira.vel=o.vel; d.g=G; return true; }
  // con esqueleto hace falta SkeletonUtils para que cada copia tenga sus propios huesos; si no está, solo se usa el original una vez
  // y las demás copias se quedan con la figura sencilla (mejor eso que dos figuras compartiendo huesos)
  function clonar(sc){ let skinned=false; sc.traverse(o=>{ if(o.isSkinnedMesh) skinned=true; }); if(!skinned) return sc.clone(true);
    if(THREE.SkeletonUtils) return THREE.SkeletonUtils.clone(sc); if(sc.userData.usado) return null; sc.userData.usado=true; return sc; }
  /* POSTURA DE CALLE: el reposo de la biblioteca es de combate (pies a más de medio metro, puntas abiertas, puños cerrados) y toda la gente parecía en guardia.
     Al cargar cada GLB se corrigen una vez sus animaciones de estar de pie: pies bajo la cadera, puntas casi al frente, la cadera sube hasta casi estirar la pierna, la espalda se endereza
     y los dedos se abren a medias. El desplazamiento es constante en todo el clip, así que los pies siguen tan quietos como antes. No hay coste por fotograma.
     No se toca a quien sí debe estar en guardia (soldados, máquinas) ni la mano que lleva un anclaje. */
  const POSTURA={activa:true, sin:/soldado|predator|robo|glados|agente/i, pie:/^(idle|Idle_Loop|Idle_Talking_Loop|Idle_FoldArms_Loop|Idle_No_Loop|Idle_TalkingPhone_Loop|Yes)$/, manos:/^(idle|walk|sit|Idle_Loop|Idle_Talking_Loop|Idle_No_Loop|Walk_Loop|Walk_Limp_Loop|Sitting_Idle_Loop|Sitting_Talking_Loop|Yes|Walk_Formal_Loop|Idle_Rail_Loop|Farm_Harvest|Farm_PlantSeed)$/};
  function relajar(g,url){ if(!g||g.postura||!POSTURA.activa) return; g.postura=true; if(POSTURA.sin.test(url||'')||!(g.animations||[]).length||!THREE.SkeletonUtils) return;
    const m=THREE.SkeletonUtils.clone(g.scene), H={}; let sk=null; m.traverse(o=>{ if(o.isBone||o.isObject3D&&!H[o.name]) H[o.name]=o; if(o.isSkinnedMesh&&(!sk||o.skeleton.bones.length>sk.bones.length)) sk=o.skeleton; });
    if(!H.pelvis||!H.thigh_l||!H.calf_l||!H.foot_l||!H.thigh_r||!H.calf_r||!H.foot_r) return;
    const V=()=>new THREE.Vector3(), Q=()=>new THREE.Quaternion(), wp=o=>o.getWorldPosition(V()), wq=o=>o.getWorldQuaternion(Q()), abierta={};
    if(sk) sk.bones.forEach((b,i)=>{ if(!/^(index|middle|ring|pinky|thumb)_0[1-3]/.test(b.name)) return; const j=sk.bones.indexOf(b.parent); if(j<0) return; const q=Q(); sk.boneInverses[j].clone().multiply(sk.boneInverses[i].clone().invert()).decompose(V(),q,V()); abierta[b.name]=q; });
    const lleva=l=>Object.keys(ANCLAJES).some(k=>H[k]&&ANCLAJES[k].hueso==='hand_'+l);
    const marco=(u,w)=>{ const y=u.clone().normalize(), z=w.clone().addScaledVector(y,-w.dot(y)).normalize(), x=V().crossVectors(y,z); return new THREE.Matrix4().makeBasis(x,y,z); };
    const giro=(u0,w0,u1,w1)=>Q().setFromRotationMatrix(marco(u1,w1).multiply(marco(u0,w0).transpose()));
    g.animations.forEach(c=>{ if(POSTURA.manos.test(c.name)) c.tracks.forEach(t=>{ const n=t.name.split('.')[0], q=abierta[n]; if(!q||!/quaternion$/.test(t.name)||lleva(n.slice(-1))) return; const a=Q(), f=/^thumb/.test(n)?0.35:0.6, W=t.values=Float32Array.from(t.values); for(let i=0;i<W.length;i+=4){ a.fromArray(W,i).slerp(q,f).toArray(W,i); } });
      /* cuello y cabeza: la biblioteca los trae adelantados y mirando al suelo; se quitan unos grados constantes (los clips de andar, sentarse y estar de pie) */
      if(POSTURA.manos.test(c.name)&&sk) [['neck_01',5],['Head',5]].forEach(([n,g0])=>{ const b=sk.bones.findIndex(k=>k.name===n), j=b<0?-1:sk.bones.indexOf(sk.bones[b].parent), t=c.tracks.find(t=>t.name===n+'.quaternion'); if(j<0||!t) return;
        const qp=Q(); sk.boneInverses[j].clone().invert().decompose(V(),qp,V()); const k=qp.clone().invert().multiply(Q().setFromAxisAngle(V().set(1,0,0),-g0*Math.PI/180)).multiply(qp), a=Q(), W=t.values=Float32Array.from(t.values); for(let i=0;i<W.length;i+=4) a.fromArray(W,i).premultiply(k).toArray(W,i); });
      if(!POSTURA.pie.test(c.name)) return;
      const T=c.tracks.filter(t=>/^(root|pelvis|thigh_[lr]|calf_[lr]|foot_[lr]|ball_[lr])\./.test(t.name)).map(t=>{ const [n,k]=t.name.split('.'); return {o:H[n],k,f:t.createInterpolant()}; }).filter(t=>t.o), tp=c.tracks.find(t=>t.name==='pelvis.position'); if(!tp) return;
      const N=Math.max(2,Math.ceil(c.duration*12)+1), ts=new Float32Array(N); for(let i=0;i<N;i++) ts[i]=c.duration*i/(N-1);
      const pon=t=>{ T.forEach(e=>{ if(e.o[e.k]&&e.o[e.k].fromArray) e.o[e.k].fromArray(e.f.evaluate(t)); }); m.updateMatrixWorld(true); };
      const lee1=()=>['l','r'].map(l=>{ const h=wp(H['thigh_'+l]), k=wp(H['calf_'+l]), f=wp(H['foot_'+l]), b=H['ball_'+l]?wp(H['ball_'+l]).sub(f):V().set(0,0,1); return {h,k,f,b}; });
      const med=[0,1].map(()=>({h:V(),f:V(),b:V(),l:0})), tor=V(), qpel=wq(H.pelvis); for(let i=0;i<N;i++){ pon(ts[i]); lee1().forEach((p,j)=>['h','f','b'].forEach(k=>med[j][k].addScaledVector(p[k],1/N))); if(!i){ lee1().forEach((p,j)=>med[j].l=p.h.distanceTo(p.k)+p.k.distanceTo(p.f)); if(H.spine_01) qpel.copy(wq(H.spine_01.parent)); } if(H.spine_01&&H.neck_01) tor.add(wp(H.neck_01).sub(wp(H.spine_01))); }
      const cx=(med[0].h.x+med[1].h.x)/2, cz=(med[0].h.z+med[1].h.z)/2, ancho=Math.abs(med[0].h.x-med[1].h.x)/2; let sube=Infinity;
      const D=med.map(p=>{ const s=Math.sign(p.f.x-cx)||1, x=cx+s*Math.min(Math.abs(p.f.x-cx),ancho*1.15), z=cz+(p.f.z-cz)*0.55, L2=p.h.distanceToSquared(p.f), y=p.h.y-p.f.y, h2=(x-p.h.x)**2+(z-p.h.z)**2; sube=Math.min(sube,Math.sqrt(Math.max(L2,(p.l*0.988)**2)-h2)-y);
        const yaw=Math.atan2(p.b.x,p.b.z), obj=s*Math.min(Math.abs(yaw),0.2); return {d:V().set(x-p.f.x,0,z-p.f.z),q:Q().setFromAxisAngle(V().set(0,1,0),obj-yaw)}; });
      /* la espalda: se quitan dos tercios de la inclinación media hacia delante; la cabeza, que miraba al suelo, sube con ella */
      const te=c.tracks.find(t=>t.name==='spine_01.quaternion'), incl=Math.atan2(tor.z,tor.y); if(te&&incl>0.02&&incl<0.7){ const k=qpel.clone().invert().multiply(Q().setFromAxisAngle(V().set(1,0,0),-incl*0.66)).multiply(qpel), a=Q(), W=te.values=Float32Array.from(te.values); for(let i=0;i<W.length;i+=4) a.fromArray(W,i).premultiply(k).toArray(W,i); }
      const S=V().set(0,sube,0), out={}; ['l','r'].forEach(l=>['thigh_','calf_','foot_'].forEach(n=>out[n+l]=new Float32Array(N*4)));
      for(let i=0;i<N;i++){ pon(ts[i]); const P=lee1(); ['l','r'].forEach((l,j)=>{ const p=P[j], h=p.h.clone().add(S), f=p.f.clone().add(D[j].d), a=p.h.distanceTo(p.k), b=p.k.distanceTo(p.f), e=f.clone().sub(h), d=Math.min(e.length(),(a+b)*0.999); e.normalize();
          const e0=p.f.clone().sub(p.h).normalize(), po0=p.k.clone().sub(p.h); po0.addScaledVector(e0,-po0.dot(e0)); if(po0.lengthSq()<1e-8) po0.set(0,0,1); po0.normalize(); const po=po0.clone().applyQuaternion(D[j].q); po.addScaledVector(e,-po.dot(e)).normalize();
          const c1=Math.max(-1,Math.min(1,(a*a+d*d-b*b)/(2*a*d))), k=h.clone().addScaledVector(e,a*c1).addScaledVector(po,a*Math.sqrt(1-c1*c1)), fr=h.clone().addScaledVector(e,d);
          const qp=wq(H['thigh_'+l].parent), qt=giro(p.k.clone().sub(p.h),po0,k.clone().sub(h),po).multiply(wq(H['thigh_'+l])), qc=giro(p.f.clone().sub(p.k),po0,fr.sub(k),po).multiply(wq(H['calf_'+l])), qf=D[j].q.clone().multiply(wq(H['foot_'+l]));
          qp.invert().multiply(qt).toArray(out['thigh_'+l],i*4); qt.invert().multiply(qc).toArray(out['calf_'+l],i*4); qc.invert().multiply(qf).toArray(out['foot_'+l],i*4); }); }
      Object.keys(out).forEach(n=>{ const W=out[n]; for(let i=4;i<W.length;i+=4) if(W[i]*W[i-4]+W[i+1]*W[i-3]+W[i+2]*W[i-2]+W[i+3]*W[i-1]<0) for(let q=0;q<4;q++) W[i+q]*=-1; const k=c.tracks.findIndex(t=>t.name===n+'.quaternion'), t=new THREE.QuaternionKeyframeTrack(n+'.quaternion',Array.from(ts),Array.from(W)); if(k<0) c.tracks.push(t); else c.tracks[k]=t; });
      const M=new THREE.Matrix4().copy(H.pelvis.parent.matrixWorld).invert(), o=V().applyMatrix4(M), dl=S.clone().applyMatrix4(M).sub(o), W=tp.values=Float32Array.from(tp.values); for(let i=0;i<W.length;i+=3){ W[i]+=dl.x; W[i+1]+=dl.y; W[i+2]+=dl.z; }
    }); }
  function montar(G,g,o,url){ if(!G||G.userData.modelo) return; try{ relajar(g,url); }catch(e){ console.info('Postura sin corregir:',url,e.message); } const m=clonar(g.scene); if(!m) return;
      // escala: se respeta la del archivo; solo se corrige si se aleja más de un 15 % de la altura pedida
      if(o.altura){ const h=altoDe(m); if(h>0&&Math.abs(h/o.altura-1)>0.15) m.scale.multiplyScalar(o.altura/h); }
      /* descarte por cámara: three mide cada malla en la pose de enlace (de pie). Sentado o agachado, el pelo o las gafas quedaban «fuera» de cuadro y la figura salía calva: todas las mallas con huesos usan la esfera del cuerpo entero */
      { m.updateMatrixWorld(true); const L=[]; m.traverse(c=>{ if(c.isSkinnedMesh&&!c.geometry.userData.esferaCuerpo) L.push(c); }); if(L.length){ const b=new THREE.Box3().setFromObject(m), S0=b.getBoundingSphere(new THREE.Sphere()); S0.radius=Math.max(0.6,(b.max.y-b.min.y)*0.72); L.forEach(c=>{ c.geometry.boundingSphere=S0.clone().applyMatrix4(new THREE.Matrix4().copy(c.matrixWorld).invert()); c.geometry.userData.esferaCuerpo=true; }); } }
      let ojos=[], paneles=null; m.traverse(c=>{ const n=(c.name||'').toLowerCase(); if(n==='paneles') paneles=c; else if(!paneles&&n.indexOf('paneles')===0) paneles=c; /* el grupo, no la última pieza suelta (p. ej. paneles_espalda) */
        if(c.isMesh){ const arr=Array.isArray(c.material), ms=arr?c.material:[c.material]; const nm=ms.map(mt=>{ if(n.indexOf('ojos')===0||((mt&&mt.name)||'').toLowerCase().indexOf('ojos')===0){ const k=mt.clone(); ojos.push(k); return k; } return mt; }); c.material=arr?nm:nm[0]; } });
      m.traverse(c=>{ if(/^acc_|^pelo[1-9]/.test(c.name)) c.visible=false; }); /* accesorios y peinados intercambiables: apagados hasta que piezas() los elija */
      G.children.forEach(c=>{ if(!(o.conservar&&o.conservar.includes(c))) c.visible=false; }); /* conservar: piezas propias que siguen (linterna, luces) */ const piv=new THREE.Group(); piv.rotation.y=o.frente==='-z'?0:Math.PI; if(o.dy) piv.position.y=o.dy; if(o.dz) piv.position.z=o.dz; piv.add(m); G.add(piv);
      const mixer=new THREE.AnimationMixer(m), acc={}; (g.animations||[]).forEach(cl=>acc[cl.name]=mixer.clipAction(cl));
      const d={m,G,url,mixer,acc,ojos,paneles,actual:null}; G.userData.modelo=d; d.bst=anclajes(m); vivos.push(d); bucle(); cargarRostro(); cargarCuerpo();
      if(paneles&&o.paneles===false) paneles.visible=false; if(o.skin) skin(G,o.skin); anim(G,o.anim||'idle'); mixer.update(0); if(o.ojos!=null) verOjos(G,o.ojos);  }
  /* COLA DE FIGURAS: poner() no bloquea. Se descargan hasta 3 modelos a la vez y se monta una figura por turno (o las que quepan en 5 ms), siempre la más
     urgente: primero las visibles y cercanas, luego las que quedan a la espalda y al final las ocultas (escenas de capítulo, gente en su casa). La urgencia
     se recalcula en cada turno, así que si el jugador se mueve o una escena empieza, cambian de orden. La promesa se cumple con todas sus figuras puestas. */
  const COLA=[], _cp=new THREE.Vector3(), _cd=new THREE.Vector3(), _cg=new THREE.Vector3(); let bajando=0, turnoOn=false, orden=0;
  function urgencia(G,n){ const cam=camara(); if(!cam||!G) return n; let p=G, vis=true; while(p){ if(!p.visible) vis=false; p=p.parent; } cam.getWorldPosition(_cp); cam.getWorldDirection(_cd); G.getWorldPosition(_cg).sub(_cp); const d=_cg.length(); return d+(d>6&&_cg.dot(_cd)<0?25:0)+(vis?0:1e4)+n*1e-4; }
  function turno(){ turnoOn=false; COLA.forEach(e=>{ if(e.est<2||e.g) e.u=Math.min(...e.faltan.map(G=>urgencia(G,e.n))); });
    while(bajando<3){ const e=COLA.filter(q=>q.est===0).sort((a,b)=>a.u-b.u)[0]; if(!e) break; bajando++; let suelto=false; const fin=()=>{ if(!suelto){ suelto=true; bajando--; } };
      COLA.filter(q=>q.est===0&&q.url===e.url).forEach(q=>{ q.est=1; cargar(q.url,q.o.ms).then(g=>{ fin(); q.g=g; q.est=2; if(!g){ COLA.splice(COLA.indexOf(q),1); q.res(false); } otro(); }); }); }
    const t0=performance.now(); do{ const L=COLA.filter(q=>q.est===2&&q.g); if(!L.length) break; let e=L[0]; L.forEach(q=>{ if(q.u<e.u) e=q; }); let k=0; if(e.faltan.length>1){ let m=1e9; e.faltan.forEach((G,i)=>{ const u=urgencia(G,0); if(u<m){ m=u; k=i; } }); }
      const G=e.faltan.splice(k,1)[0]; try{ montar(G,e.g,e.o,e.url); }catch(x){ console.warn('figura',e.url,x); } if(e.faltan.length) e.u=Math.min(...e.faltan.map(q=>urgencia(q,e.n))); else { COLA.splice(COLA.indexOf(e),1); e.res(true); } }while(performance.now()-t0<5);
    if(COLA.some(q=>q.est===2&&q.g)) otro(); }
  function otro(){ if(turnoOn) return; turnoOn=true; let h=false; const f=()=>{ if(!h){ h=true; turno(); } }; requestAnimationFrame(f); setTimeout(f,80); /* en visor el fotograma de la ventana puede no llegar */ }
  function poner(url,grupos,o){ return new Promise(res=>{ const faltan=(grupos||[]).filter(Boolean); if(!faltan.length) return cargar(url,o&&o.ms).then(g=>res(!!g)); COLA.push({url,faltan,o:o||{},res,est:0,g:null,u:0,n:orden++}); otro(); }); }
  /* ANCLAJES COMUNES: objetos que lleva una figura (bastón, armas, herramientas) colocados según su estado — andando, reposo, sentado, combate —
     sin depender de que cada animación los traiga. Si un GLB trae un nodo con el nombre de la tabla, sus mallas se hornean en piezas rígidas
     (las que van atadas solo a la raíz se quedaban flotando junto al cuerpo) y cada fotograma se recolocan con la regla de su estado.
     Espacio del personaje: +z al frente, −x a su derecha, suelo en y=0. Reglas:
       {modo:'apoyo', inc}        extremo de arriba en el hueso y punta al suelo (inclinación máx. inc rad; si la mano queda baja, la empuña más abajo)
       {modo:'empunar', dir}      extremo de arriba en el hueso y la punta hacia dir
       {modo:'dejar', pos, dir}   apoyado: la punta en pos y el eje hacia dir (junto a la silla, contra la pared)
       {modo:'oculto'}
     El estado lo fija la página con SENDA_MODELO.estado(G,'combate') o se deduce de la animación en curso. La tabla se amplía con SENDA_MODELO.anclajes. */
  const ANCLAJES={
    baston:{hueso:'hand_r', siguen:['katana_oculta'], estados:{ andando:{modo:'apoyo',inc:0.3}, reposo:{modo:'apoyo',inc:0.3},
      sentado:{modo:'apoyo',inc:0.42}, mostrador:{modo:'dejar',pos:[-0.46,0,0.04],dir:[0.04,1,0.12]}, pared:{modo:'dejar',pos:[-0.44,0,-0.06],dir:[0.05,1,-0.24]}, combate:{modo:'empunar',dir:[0,0.35,1]} }} };
  const EST=[[/sit/i,'sentado'],[/walk|run|jog|limp|strafe/i,'andando'],[/sword|punch|kick|pistol|shoot|hit_|death|attack|block|spell|combat|reload/i,'combate']];
  function estadoDe(d){ if(d.estado) return d.estado; const n=d.actual||'', ap=d.cpo&&d.cpo.apo; if(ap&&/^(idle|Idle_)/.test(n)) return ap.en; /* con las manos en la barra o los brazos cruzados contra la pared, el bastón se deja apoyado */ for(const [r,e] of EST) if(r.test(n)) return e; return 'reposo'; }
  function anclajes(m){ m.updateMatrixWorld(true); const out=[], inv=new THREE.Matrix4(), v=new THREE.Vector3();
    Object.entries(ANCLAJES).forEach(([nom,A])=>{ const B=m.getObjectByName(nom), H=m.getObjectByName(A.hueso); if(!B||!H||!B.parent) return; const nodos=[B].concat((A.siguen||[]).map(n=>m.getObjectByName(n)).filter(Boolean));
      inv.copy(B.matrixWorld).invert(); let y0=Infinity, y1=-Infinity, cx=0, cz=0, n=0;
      nodos.forEach(N=>N.children.slice().forEach(s=>{ if(!s.isMesh) return; if(s.skeleton) s.skeleton.update(); const pa=s.geometry.attributes.position, out3=new Float32Array(pa.count*3);
        for(let i=0;i<pa.count;i++){ v.fromBufferAttribute(pa,i); if(s.isSkinnedMesh) s.boneTransform(i,v); v.applyMatrix4(s.matrixWorld).applyMatrix4(inv); out3.set([v.x,v.y,v.z],i*3); if(N===B){ y0=Math.min(y0,v.y); y1=Math.max(y1,v.y); cx+=v.x; cz+=v.z; n++; } }
        const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(out3,3)); if(s.geometry.index) g.setIndex(s.geometry.index); g.computeVertexNormals();
        const mr=s.material.clone(); mr.skinning=false; /* material propio: si una pieza rígida comparte material con la ropa, three r128 dibuja la ropa sin esqueleto y se queda atrás */ const r=new THREE.Mesh(g,mr); r.name=s.name; r.castShadow=s.castShadow; r.frustumCulled=false; N.add(r); N.remove(s); }));
      if(!n) return; nodos.forEach(N=>{ N.position.copy(B.position); N.quaternion.copy(B.quaternion); N.scale.copy(B.scale); }); /* los que siguen se hornearon en el marco del principal */
      if(nodos[1]) nodos[1].visible=false; /* la hoja no se ve hasta que la escena la pide */
      out.push({A,B,raiz:m,nodos,H,P:B.parent,top:new THREE.Vector3(cx/n,y1,cz/n),L:y1-y0,base:y0,q:new THREE.Quaternion(),p:new THREE.Vector3(),ok:false}); });
    return out.length?out:null; }
  const _Y=new THREE.Vector3(0,1,0), _h=new THREE.Vector3(), _a=new THREE.Vector3(), _o=new THREE.Vector3(), _t=new THREE.Vector3(), _q2=new THREE.Quaternion(), _p2=new THREE.Vector3(), _k=new THREE.Vector3();
  /* el hueso de la mano está en la muñeca: el objeto se empuña en el hueco de la palma, entre los nudillos y el pulgar */
  function palma(b){ if(b.pal===undefined){ const s=b.A.hueso.slice(-2), h=n=>b.B.parent&&b.raiz.getObjectByName(n+s); b.pal=/^hand_/.test(b.A.hueso)&&h('middle_01')&&h('index_01')&&h('pinky_01')&&h('thumb_02')?['middle_01','index_01','pinky_01','thumb_02'].map(h):null; }
    if(!b.pal) return; const [m,i,p,t]=b.pal.map((o,k)=>o.getWorldPosition(_v4[k])), n=_v4[4].copy(i).sub(p).cross(_v4[5].copy(m).sub(_h)).normalize(), esc=m.distanceTo(_h); if(t.sub(i).dot(n)<0) n.negate(); _h.lerp(m,0.8).addScaledVector(n,esc*0.3); }
  const _v4=[0,1,2,3,4,5].map(()=>new THREE.Vector3());
  /* EL BASTÓN PISA: al andar, la punta se clava mientras carga la pierna mala (la izquierda) y pasa por el aire al paso siguiente; antes se arrastraba con la mano. En mundo, porque la figura avanza */
  const _pi=new THREE.Vector3(), _pd=new THREE.Vector3(), _pn=new THREE.Vector3();
  function puntaAndando(b,dt,hw,y0,alcance){ const F=b.pies||(b.pies=['foot_l','foot_r'].map(n=>b.raiz.getObjectByName(n))); if(!F[0]||!F[1]) return null; F[0].getWorldPosition(_pi); F[1].getWorldPosition(_pd); const G=b.raiz.parent.parent, X=b.x||(b.x={p:new THREE.Vector3(),a:new THREE.Vector3(),f:1,on:false,v:new THREE.Vector3(),u:new THREE.Vector3().copy(hw)});
    G.getWorldQuaternion(_q2); _pn.set(0,0,-1).applyQuaternion(_q2); const der=new THREE.Vector3(1,0,0).applyQuaternion(_q2); X.v.lerp(_t.copy(hw).sub(X.u).divideScalar(Math.max(dt,0.001)),0.1); X.u.copy(hw); const adel=_t.copy(_pi).sub(_pd).dot(_pn); /* el pie izquierdo por delante del derecho */
    const ideal=_o.copy(hw).addScaledVector(der,0.07).addScaledVector(_pn,0.26); ideal.y=y0; if(!X.on){ X.on=true; X.p.copy(ideal); X.aire=0; X.ad=adel; }
    const pisa=adel>0.08&&adel<X.ad; X.ad=adel; /* el pie izquierdo acaba de llegar al suelo */
    if(!X.aire){ X.p.y+=(y0-X.p.y)*Math.min(1,dt*20); if((X.p.x-hw.x)*_pn.x+(X.p.z-hw.z)*_pn.z<-alcance){ X.aire=0.001; X.a.copy(X.p); } }
    else { X.aire+=dt/0.32; const k=Math.min(1,X.aire), q=k*k*(3-2*k); X.p.lerpVectors(X.a,ideal,q); X.p.y=y0+0.05*Math.min(1,k*3); if(k>=1&&(pisa||X.aire>2.6)) X.aire=0; } return X.p; }
  /* La catana en la mano (nodo katana_oculta a la vista): el bastón era una ilusión, así que desaparece. La hoja sale por el lado del índice, como la animaron los clips Sword_* */
  const _mx=new THREE.Matrix4(), _cx=new THREE.Vector3(), _cy=new THREE.Vector3(), _cz=new THREE.Vector3(), _cw=new THREE.Vector3();
  function catanaEnMano(b,dt){ if(!b.cat){ b.cat=SENDA_CATANA.crear({mano:true}); b.P.add(b.cat); b.cat.visible=false; } if(!b.cat.visible){ b.cat.visible=true; b.B.children.forEach(x=>x.visible=false); b.nodos[1].children.forEach(x=>x.visible=false); b.cat.userData.catana.golpe(); }
    b.H.getWorldPosition(_h); _cw.copy(_h); palma(b); if(!b.pal) return; b.pal[1].getWorldPosition(_cz); b.pal[2].getWorldPosition(_cx); _cz.sub(_cx).normalize().negate(); /* −Z: del meñique al índice */ b.pal[0].getWorldPosition(_cy); _cy.sub(_cw).negate(); /* el filo, −Y, hacia los nudillos */ _cx.crossVectors(_cy,_cz).normalize(); _cy.crossVectors(_cz,_cx); _mx.makeBasis(_cx,_cy,_cz); b.cat.quaternion.setFromRotationMatrix(_mx).premultiply(b.P.getWorldQuaternion(_q2).invert()); b.cat.position.copy(b.P.worldToLocal(_h)); b.cat.userData.catana.paso(dt); }
  function anclajesPaso(d,dt){ const e=estadoDe(d); d.bst.forEach(b=>{ const R=b.A.estados[e]||b.A.estados.reposo||{modo:'apoyo'}, sc=b.B.scale.y, L=b.L*sc;
      const N0=b.nodos[0], K=b.nodos[1]; if(K&&window.SENDA_CATANA){ if(K.visible){ catanaEnMano(b,dt); return; } if(b.cat&&b.cat.visible){ b.cat.visible=false; b.B.children.forEach(x=>x.visible=true); b.ok=false; } } if(R.modo==='oculto'){ if(N0.visible){ N0.visible=false; b.oc=true; } return; } if(b.oc){ N0.visible=true; b.oc=false; } /* la visibilidad sigue siendo de la página: solo se devuelve lo que ocultó la regla */
      if(!N0.visible) return;
      b.H.getWorldPosition(_h); palma(b); b.P.worldToLocal(_h);
      if(R.modo==='dejar'){ _a.fromArray(R.dir).normalize(); _t.fromArray(R.pos).addScaledVector(_a,L); }
      else if(R.modo==='empunar'){ _a.fromArray(R.dir).normalize().negate(); _t.copy(_h); }
      else if(e==='andando'&&!R.fijo&&(b.pt=puntaAndando(b,dt,b.H.getWorldPosition(_w).clone(),b.raiz.getWorldPosition(_v).y,L*0.32))){ const p=b.P.worldToLocal(_w.copy(b.pt)); p.y+=b.base*sc; _a.subVectors(_h,p); if(_a.y<0.2) _a.set(0,1,0); _a.normalize(); _t.copy(p).addScaledVector(_a,L); }
      else { if(b.x) b.x.on=false; const hy=_h.y-b.base*sc; _o.set(_h.x,0,_h.z); if(_o.lengthSq()<1e-4) _o.set(-1,0,0); _o.normalize();
        const t=hy<L?Math.min(R.inc||0.3,Math.acos(Math.max(0,hy)/L)):0, gy=hy>L?hy-L:0, hz=Math.max(0,hy)*Math.tan(t);
        _a.set(-_o.x*Math.sin(t),Math.cos(t),-_o.z*Math.sin(t)); /* la punta fuera, el eje sube hacia la mano */ _t.set(_h.x+_o.x*hz,b.base*sc+gy,_h.z+_o.z*hz).addScaledVector(_a,L); }
      _q2.setFromUnitVectors(_Y,_a); _k.set(b.top.x*b.B.scale.x,b.top.y*sc,b.top.z*b.B.scale.z).applyQuaternion(_q2); _p2.copy(_t).sub(_k);
      if(b.e!==e){ b.e=e; b.te=0; } b.te+=dt; const f=(b.ok&&b.te<0.3)?1-Math.exp(-dt*12):1; b.ok=true; b.p.lerp(_p2,f); b.q.slerp(_q2,f); /* transición suave solo al cambiar de estado; después va exacto con el hueso */
      b.nodos.forEach(N=>{ N.position.copy(b.p); N.quaternion.copy(b.q); }); }); }
  function estado(G,e){ const d=G&&G.userData.modelo; if(d) d.estado=e||null; return !!d; }
  const UNAVEZ=/^(LayToIdle|Death|Hit_|Pistol_Shoot|Pistol_Reload|sit_enter|sit_exit|Sitting_Enter|Sitting_Exit|despertar|Interact)/; // se reproducen una vez y se quedan en la última pose
  // biblioteca compartida de animaciones (anim_teseo.glb, mismo esqueleto): si el modelo no trae una, se toma de ahí; la posición de la pelvis se escala por rigScale
  let LIB=null, LIBP=null; function biblioteca(url){ if(LIBP) return LIBP; LIBP=cargar(url).then(g=>{ try{ relajar(g,url); }catch(e){ console.info('Postura sin corregir:',url,e.message); } LIB=LIB||{}; (g&&g.animations||[]).forEach(c=>LIB[c.name]=c); return LIB; }); return LIBP; }
  /* segundo paquete (anim_vida.glb: huerto, barandilla, gala): se suma a la biblioteca en las páginas que lo piden */
  function ampliar(url){ return Promise.all([LIBP,cargar(url)]).then(([,g])=>{ if(!g) return null; try{ relajar(g,url); }catch(e){ console.info('Postura sin corregir:',url,e.message); } LIB=LIB||{}; g.animations.forEach(c=>LIB[c.name]=LIB[c.name]||c); return LIB; }); }
  function deLib(d,n){ if(!LIB||!LIB[n]) return null; let rs=1; d.m.traverse(k=>{ if(k.userData&&k.userData.senda&&k.userData.senda.rigScale) rs=k.userData.senda.rigScale; });
    const c=LIB[n].clone(); if(rs!==1) c.tracks.forEach(t=>{ if(/\.position$/.test(t.name)) for(let i=0;i<t.values.length;i++) t.values[i]*=rs; }); return d.acc[n]=d.mixer.clipAction(c); }
  /* Quien lleva bastón gesticula con la izquierda: en las charlas el brazo derecho conserva la postura de reposo, y sentado la mano se cierra sobre el puño */
  const BRZ=/^(clavicle|upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)\w*_r\.quaternion$/, DED=/^(thumb|index|middle|ring|pinky)/;
  function conBaston(d,n,a){ const h=d.conB||(d.conB={}); if(h[n]) return a; h[n]=1; const sen=/^(sit$|Sitting_(Idle|Talking)_Loop)/.test(n); if(!sen&&!/Talking/.test(n)) return a; const I=d.acc.idle, S=sen&&(d.acc.sit||d.acc.Sitting_Idle_Loop||deLib(d,'Sitting_Idle_Loop')); if(!I) return a;
    const de=(A,t)=>A&&A.getClip().tracks.find(x=>x.name===t), c=a.getClip().clone(); c.tracks=c.tracks.map(t=>{ if(!BRZ.test(t.name)) return t; const f=de(sen&&!DED.test(t.name)?S:I,t.name); return f?new THREE.QuaternionKeyframeTrack(t.name,[0],Array.from(f.values.slice(0,4))):t; }); a.stop(); return d.acc[n]=d.mixer.clipAction(c); }
  /* SENTARSE Y LEVANTARSE: al pasar de estar de pie a sentado (y al revés) se intercala el clip de la biblioteca. d.actual ya es el destino: quien pregunta no nota la diferencia. Un susto o una carrera lo cortan */
  const ESTA_PIE=/^(idle|walk|Idle_|Walk_Loop|Walk_Limp_Loop)/, ESTA_SIT=/^(sit|Sitting_Idle_Loop|Sitting_Talking_Loop)$/;
  function transicion(d,n,a,prev,antes){ const q=ESTA_PIE.test(antes)&&ESTA_SIT.test(n)?'Sitting_Enter':ESTA_SIT.test(antes)&&ESTA_PIE.test(n)?'Sitting_Exit':null; if(!q||(d.lej||0)>14||window.SENDA_MODELO.sinTransicion) return false; const t=d.acc[q]||deLib(d,q); if(!t) return false; t.setLoop(THREE.LoopOnce,1); t.clampWhenFinished=true; t.paused=false; const v=1.25; t.reset().setEffectiveTimeScale(v).fadeIn(0.18).play(); prev.fadeOut(0.18); d.trans={t,a,q,queda:t.getClip().duration/v-0.28}; return true; }
  function transPaso(d,dt){ const x=d.trans; if((x.queda-=dt)>0) return; d.trans=null; x.a.reset().fadeIn(0.28).play(); x.t.fadeOut(0.28); }
  const andar=(G,n)=>n!=='Walk_Loop'||!G?n:G.userData.cojea?'Walk_Limp_Loop' /* el Hacedor cojea de la pierna izquierda */:LIB&&LIB[G.userData.paso]?G.userData.paso:n; /* paso propio, p. ej. Walk_Formal_Loop en la gala */
  function anim(G,n,o){ n=andar(G,n); const d=G&&G.userData.modelo; if(d&&d.bst&&n==='Idle_FoldArms_Loop'&&!(d.cpo&&d.cpo.apo)) n='idle'; if(!d||d.actual===n) return; let a=d.acc[n]||deLib(d,n)||d.acc.idle; if(!a) return; if(d.bst&&d.bst.some(b=>b.nodos[0].visible)) a=conBaston(d,n,a); if(UNAVEZ.test(n)){ a.setLoop(THREE.LoopOnce,1); a.clampWhenFinished=true; } a.paused=false;
    if(o&&o.congelar!=null){ d.actual=null; Object.values(d.acc).forEach(x=>x!==a&&x.stop()); a.reset().play(); a.time=o.congelar<0?Math.max(0,a.getClip().duration+o.congelar):o.congelar; a.paused=true; d.actual=n; return; } /* congelado en un fotograma (p. ej. Kais tumbada en la camilla) */ let prev=d.actual&&d.acc[d.actual]; if(d.trans){ prev=d.trans.t; d.trans=null; } else if(prev&&prev!==a&&!(o&&o.directo)&&transicion(d,n,a,prev,d.actual)){ d.actual=n; return; } if(prev&&prev!==a){ a.reset().fadeIn(0.25).play(); prev.fadeOut(0.25); } else { Object.values(d.acc).forEach(x=>x!==a&&x.stop()); a.reset().stopFading().setEffectiveWeight(1).play(); } /* sin postura anterior se entra de golpe: fundir desde nada enseñaba los brazos en cruz */ d.actual=n; }
  function verOjos(G,on){ const d=G&&G.userData.modelo; if(!d) return; d.ojos.forEach(mt=>{ if(mt.emissive){ mt.emissive.set(on?0x7fe3ff:0x000000); mt.emissiveIntensity=on?1.6:0; } }); }
  // skins (cuerpos base cuerpo_hombre/cuerpo_mujer): una imagen JPG/WebP con la plantilla de modelos/skins/plantilla_uv.png
  // sustituye la textura del material «cuerpo_skin». Un material por skin, compartido por todas las figuras que la llevan.
  const TEX={}, MATSKIN={}; const texSkin=url=>TEX[url]||(TEX[url]=Object.assign(new THREE.TextureLoader().load(url),{flipY:false,encoding:THREE.sRGBEncoding}));
  function skin(G,url){ const d=G&&G.userData.modelo; if(!d||!url) return; d.m.traverse(c=>{ if(!c.isMesh||!c.material||c.material.name!=='cuerpo_skin'&&!c.material.userData.skin) return;
    const base=c.userData.matSkinBase||(c.userData.matSkinBase=c.material), k=base.uuid+'|'+url;
    if(!MATSKIN[k]){ const m=base.clone(); m.map=texSkin(url); m.userData.skin=url; m.needsUpdate=true; MATSKIN[k]=m; } c.material=MATSKIN[k]; }); d.skin=url; }
  function paneles(G,on){ const d=G&&G.userData.modelo; if(d&&d.paneles) d.paneles.visible=!!on; }
  function tinte(G,mapa,o){ const d=G&&G.userData.modelo; if(!d) return; d.m.traverse(c=>{ if(!c.isMesh) return; if(o&&o.propio&&!c.userData.matPropio){ c.material=Array.isArray(c.material)?c.material.map(m=>m.clone()):c.material.clone(); c.userData.matPropio=1; } /* propio: cada clon con su color */ (Array.isArray(c.material)?c.material:[c.material]).forEach(mt=>{ const t=mapa[mt.name]; if(t==null) return; if(typeof t==='object'){ if(t.color!=null) mt.color.setHex(t.color).convertSRGBToLinear(); if(t.emissive!=null&&mt.emissive) mt.emissive.setHex(t.emissive).convertSRGBToLinear(); } else mt.color.setHex(t).convertSRGBToLinear(); /* glTF guarda el color en lineal */ }); }); } // recolorear por material (p. ej. el soldado por bando)
  // andar por una ruta con los pasos acompasados al avance (sin patinar) y mirando hacia donde va.
  // La biblioteca anda «en el sitio»; el pie de apoyo retrocede a ~1,05 m/s en Walk_Loop (esqueleto de referencia).
  // ruta(G,[[x,z],…],{duracion?, vel?, anim?, alFinal?, altura?, y?(x,z)}) → {paso(dt) → true al llegar, total, vel}
  const PASO={Walk_Loop:1.05,Walk_Limp_Loop:0.97,Walk_Carry_Loop:0.66,Crouch_Fwd_Loop:0.72,Jog_Fwd_Loop:5.75,Walk_Formal_Loop:1.05}; /* modelos/velocidades.json (medido por la línea de personajes); se escala por la altura del modelo */
  /* rodeos (colisiones): la página da su escena con SENDA_MODELO.colisiones(scene) y cada ruta, al crearse, mira con rayos (rodillas y pecho, centro y hombros)
     si algo fijo se cruza en un tramo (un poste, una mesa, una pared) y mete un desvío por el lado libre. Sin escena, o con {evitar:false}, la ruta va recta */
  let COLR=null, COLL=null, COLT=0; const RC=new THREE.Raycaster();
  function colisiones(r){ COLR=r||null; COLL=null; }
  function fijos(){ if(COLL&&performance.now()-COLT<5000) return COLL; COLT=performance.now(); COLL=[]; /* se rehace cada 5 s: los props llegan tarde */ if(COLR) COLR.traverse(n=>{ if(n.isMesh&&!n.isSkinnedMesh&&!(n.userData&&n.userData.sinColision)) COLL.push(n); }); return COLL; }
  function vale(n,G,ign){ if(n.material&&n.material.transparent&&n.material.opacity<0.6) return false; for(let q=n;q;q=q.parent){ if(!q.visible||q===G||(q.userData&&(q.userData.modelo||q.userData.rig||q.userData.sinColision))||(ign&&ign.includes(q))) return false; } return true; }
  function choque(a,b,y,G,ign){ const dx=b[0]-a[0], dz=b[1]-a[1], L=Math.hypot(dx,dz); if(L<0.05) return null; const ux=dx/L, uz=dz/L, L2=fijos(); let best=null;
    for(const h of [0.45,1.1]) for(const k of [-0.28,0,0.28]){ RC.set(new THREE.Vector3(a[0]-uz*k,y+h,a[1]+ux*k),new THREE.Vector3(ux,0,uz)); RC.far=L; let hs=[]; try{ hs=RC.intersectObjects(L2,false); }catch(e){ return null; }
      const x=hs.find(q=>q.distance>0.05&&vale(q.object,G,ign)); if(x&&(!best||x.distance<best)) best=x.distance; }
    return best==null?null:{d:best,ux,uz}; }
  function planear(pts,G,o){ if(!COLR||o.evitar===false||pts.length<2) return pts; const y=G.position.y||0, ign=o.ignorar||null, out=[pts[0]];
    const tramo=(a,b,n)=>{ const h=choque(a,b,y,G,ign); if(!h||n>3){ out.push(b); return; } const c=[a[0]+h.ux*Math.max(0,h.d-0.2),a[1]+h.uz*Math.max(0,h.d-0.2)]; let alt=null;
      for(const s of [0.9,1.5,2.2,3.0]){ for(const sd of [1,-1]){ const w=[c[0]-h.uz*s*sd,c[1]+h.ux*s*sd]; if(choque(a,w,y,G,ign)) continue; if(!choque(w,b,y,G,ign)){ out.push(w); out.push(b); return; } if(!alt) alt=w; } }
      if(alt){ out.push(alt); tramo(alt,b,n+1); } else out.push(b); };
    for(let i=1;i<pts.length;i++) tramo(out[out.length-1],pts[i],0); return out; }
  function ruta(G,pts,o){ o=o||{}; try{ pts=planear(pts,G,o); }catch(e){} const seg=[]; let tot=0; for(let i=1;i<pts.length;i++){ const l=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]); seg.push(l); tot+=l; }
    const clip=andar(G,o.anim||'Walk_Loop'), nat=(PASO[clip]||1.05)*(o.altura||G.userData.alt||1.823)/1.823; let vel=o.vel||(o.duracion?tot/o.duracion:nat); vel=Math.max(nat*0.7,Math.min(nat*1.4,vel));
    let s=0, fin=false, empez=false;
    const R={total:tot, vel, get andando(){ return empez&&!fin; }, paso(dt){ if(fin||!seg.length) return true; const d=G.userData.modelo;
      if(!empez){ empez=true; if(d&&d.actual!==clip){ d.actual=null; } anim(G,clip); } s=Math.min(tot,s+vel*dt);
      let r=s, i=0; while(i<seg.length-1&&r>seg[i]){ r-=seg[i]; i++; } const a=pts[i], b=pts[i+1], f=seg[i]?Math.min(1,r/seg[i]):1, x=a[0]+(b[0]-a[0])*f, z=a[1]+(b[1]-a[1])*f;
      G.position.x=x; G.position.z=z; if(o.y) G.position.y=o.y(x,z);
      let da=Math.atan2(-(b[0]-a[0]),-(b[1]-a[1]))-G.rotation.y; da=Math.atan2(Math.sin(da),Math.cos(da)); G.rotation.y+=(s<=vel*dt*1.01)?da:da*Math.min(1,dt*7); /* gira con suavidad en las esquinas */
      const ac=d&&d.acc[clip]; if(ac) ac.timeScale=vel/nat/(d.mixer.timeScale||1); /* las piernas al ritmo del avance */
      if(s>=tot){ fin=true; if(ac) ac.timeScale=1; anim(G,o.alFinal||'Idle_Loop'); } return fin; } };
    return R; }
  /* NIVELES LEJANOS (30/12/2026), para vehículos hechos con tools/lib/becky_taller.mjs: el GLB trae el detalle y dos mallas ligeras por nodo (<nodo>_lejos_1 y _2). Se elige por
     tamaño en pantalla (vale para cualquier objetivo y para el visor), con un 12 % de holgura para que no salte. o.piel: las piezas articuladas pasan a ser huesos de una sola
     malla por material; se mueven igual (se giran los mismos nodos), con una llamada por material en vez de una por pieza. Devuelve el THREE.LOD: .nivel, .turno (última vez que se dibujó). */
  const GEO_N=new Map();
  function niveles(sc,o){ o=o||{}; const R=o.radio||1.5, UMB=o.umbral||[0.3,0.095], cap=[[],[],[]]; sc.updateMatrixWorld(true); const inv=sc.matrixWorld.clone().invert();
    sc.traverse(q=>{ if(!q.isMesh) return; const m=/lejos_([12])$/.exec(q.name); if(m) cap[+m[1]].push(q); else { cap[0].push(q); if(/cristal|rotulo/.test(q.material.name)) cap[1].push(q); } }); if(!cap[1].length||!cap[2].length) return null;
    const L=new THREE.LOD(), huesos=[...new Set(cap.flat().map(q=>q.parent))], quita=new Set(cap.flat()); let esq=null; if(o.piel){ esq=new THREE.Skeleton(huesos,huesos.map(h=>h.matrixWorld.clone().invert().multiply(sc.matrixWorld))); }
    const funde=(Q,k)=>{ const id=(o.clave||sc.uuid)+'|'+k+'|'+Q[0].material.name; if(GEO_N.has(id)) return GEO_N.get(id); let nv=0, ni=0; Q.forEach(q=>{ nv+=q.geometry.attributes.position.count; ni+=q.geometry.index?q.geometry.index.count:q.geometry.attributes.position.count; });
      const P=new Float32Array(nv*3), N=new Float32Array(nv*3), U=new Float32Array(nv*2), C=new Uint8Array(nv*4), S=new Uint8Array(nv*4), W=new Uint8Array(nv*4), I=nv>65535?new Uint32Array(ni):new Uint16Array(ni), v=new THREE.Vector3(), M4=new THREE.Matrix4(), M3=new THREE.Matrix3(); let a=0, b=0; const esc=A=>A&&A.normalized?1/({Int8Array:127,Uint8Array:255,Int16Array:32767,Uint16Array:65535}[(A.data?A.data.array:A.array).constructor.name]||1):1;
      Q.forEach(q=>{ const g=q.geometry, A=g.attributes, p=A.position, n=A.normal, u=A.uv, c=A.color, ep=esc(p), en=esc(n), eu=esc(u), ec=esc(c), h=huesos.indexOf(q.parent); M4.multiplyMatrices(inv,q.matrixWorld); M3.getNormalMatrix(M4);
        for(let i=0;i<p.count;i++){ const j=a+i; v.set(p.getX(i)*ep,p.getY(i)*ep,p.getZ(i)*ep).applyMatrix4(M4).toArray(P,j*3); v.set(n.getX(i)*en,n.getY(i)*en,n.getZ(i)*en).applyMatrix3(M3).normalize().toArray(N,j*3); if(u){ U[j*2]=u.getX(i)*eu; U[j*2+1]=u.getY(i)*eu; } C[j*4]=c?Math.round(c.getX(i)*ec*255):255; C[j*4+1]=c?Math.round(c.getY(i)*ec*255):255; C[j*4+2]=c?Math.round(c.getZ(i)*ec*255):255; C[j*4+3]=255; S[j*4]=h; W[j*4]=255; }
        const x=g.index, m=x?x.count:p.count; for(let i=0;i<m;i++) I[b+i]=a+(x?x.getX(i):i); a+=p.count; b+=m; });
      const G=new THREE.BufferGeometry(); G.setAttribute('position',new THREE.BufferAttribute(P,3)); G.setAttribute('normal',new THREE.BufferAttribute(N,3)); G.setAttribute('uv',new THREE.BufferAttribute(U,2)); G.setAttribute('color',new THREE.BufferAttribute(C,4,true)); if(o.piel){ G.setAttribute('skinIndex',new THREE.BufferAttribute(S,4)); G.setAttribute('skinWeight',new THREE.BufferAttribute(W,4,true)); } G.setIndex(new THREE.BufferAttribute(I,1)); G.computeBoundingSphere(); if(o.piel) G.boundingSphere.radius=Math.max(G.boundingSphere.radius,R*1.6);
      let mt=Q[0].material; if(o.piel){ mt=mt.clone(); mt.name=Q[0].material.name; mt.skinning=true; } const r={G,mt}; GEO_N.set(id,r); return r; };
    cap.forEach((Q,k)=>{ const g=new THREE.Group(), por=new Map(); g.name='nivel_'+k; Q.forEach(q=>{ const n=q.material.name; por.has(n)?por.get(n).push(q):por.set(n,[q]); }); por.forEach((q,n)=>{ const {G,mt}=funde(q,k), m=o.piel?new THREE.SkinnedMesh(G,mt):new THREE.Mesh(G,mt); m.name='nivel_'+k+'_'+n; m.castShadow=!mt.transparent; m.receiveShadow=true; if(o.piel) m.bind(esq,new THREE.Matrix4()); g.add(m); }); g.visible=!k; L.add(g); });
    quita.forEach(q=>q.parent.remove(q)); L.name='niveles'; L.nivel=0; L.turno=0; const p=new THREE.Vector3(), c=new THREE.Vector3(), H=L.children.slice(); L.levels=H.map((g,i)=>({distance:i,object:g}));
    L.update=function(cam){ L.turno=performance.now(); p.setFromMatrixPosition(L.matrixWorld); c.setFromMatrixPosition(cam.matrixWorld); const e=L.matrixWorld.elements, t=R*Math.hypot(e[0],e[1],e[2])*cam.projectionMatrix.elements[5]/Math.max(0.01,p.distanceTo(c)), n=L.nivel; let k=n; if(t<UMB[1]*(n>1?1.12:1)) k=2; else if(t<UMB[0]*(n>0?1.12:1)) k=1; else k=0; if(o.fijo!=null) k=o.fijo; if(k!==n||!H[k].visible){ L.nivel=k; H.forEach((g,i)=>g.visible=i===k); } };
    L.raycast=()=>{}; L.fijo=k=>{ o.fijo=k; }; sc.add(L); return L; }
  window.SENDA_MODELO={niveles,monta,pose,compacta:COMPACTA,postura:POSTURA,relajar,fondo,cola:()=>COLA.length,poner,estado,anclajes:ANCLAJES,anim,ojos:verOjos,paneles,cargar,tinte,porte,constitucion,facciones,SEMBLANTES,COSTE_CARA:COSTE,_hundida:hundida,piezas,unir,skin,biblioteca,ampliar,ruta,mirar,sostener,dosManos,colisiones,PASO};
})();
