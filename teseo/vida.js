/* vida.js — gente con vida propia en los recorridos (interno, no es contrato).
   Inteligencia sencilla por necesidades, no guion: cada persona tiene sed, ganas de hablar e inquietud; elige el sitio que
   mejor las calma (taburete de la barra, silla, ventana, salir a la calle), camina hasta él por una red de puntos de paso,
   se sienta o se queda de pie, pide, bebe, charla con quien tenga al lado y mira al jugador cuando pasa cerca.
   El camarero tiene su propia rutina: atiende pedidos, limpia la barra, saca brillo a los vasos y da conversación.
   Figuras articuladas propias (caderas, rodillas, hombros, codos, cabeza); cuando haya GLB con esqueleto (biblioteca de QS),
   los mismos estados se traducen a nombres de animación: idle, walk, sit, talk, drink.
   Uso (antes de construir la escena): const V=VIDA.mundo({par, obst:[[x0,z0,x1,z1],...], nodos:[[x,z],...], pois:[...], jugador:()=>({x,z})});
   V.persona(opciones de figura, {rol:'cliente'|'camarero', anclas:[ids de pois preferidos], fija:true, solo:true (no se mueve de b.en), cuerpo, alto, tinte, listo:(ok,g)=>{} al cargar o fallar el GLB}) → devuelve el grupo.
   Turnos de trabajo (tenderos, puesteros): turno:{casa:id del portal 'salir' de su casa, trabajo:[s,s], libre:[s,s], fuera:true si empieza en casa}.
   Acabado el turno deja lo que esté haciendo, camina hasta su portal y desaparece; pasado el descanso vuelve por el mismo portal a su puesto (b.en).
   Reacciones (percepcion.js decide quién y cómo; aquí se ejecutan): p.re interrumpe la rutina sin borrarla — el sitio, el camino y la compra quedan como estaban — y al acabar sigue
   donde iba. p.vistazo solo gira la cabeza. persona(…,{id, reac:['mirar','observar']}): id estable para la memoria; reac limita las reacciones (personajes de la historia). cfg.lugar da nombre al sitio. */
(function(){
  const R=Math.random, TAU=Math.PI*2;
  /* las ~16 piezas de una figura pasan a una sola malla con huesos: los huesos son sus propias articulaciones, así que pose() no cambia y se ve igual. Antes, una llamada de dibujo por pieza.
     Mate para todas las figuras; lo que brilla (visor, ojo biónico, ojos con luz) va en una segunda malla. fuera: lo que se enciende y se apaga aparte */
  const MATE={};
  function articular(g,fuera){ const T=THREE; g.updateMatrixWorld(true); const inv=new T.Matrix4().copy(g.matrixWorld).invert(), H=[], X=[[],[]], M=new T.Matrix4(), NM=new T.Matrix3(), v=new T.Vector3();
    g.traverse(o=>{ if(o.isMesh&&o!==fuera) X[o.material.isMeshBasicMaterial&&o.material.toneMapped===false?1:0].push(o); });
    X.forEach((L,luz)=>{ if(!L.length) return; let nv=0, ni=0; L.forEach(o=>{ nv+=o.geometry.attributes.position.count; ni+=o.geometry.index.count*(o.material.side===T.DoubleSide?2:1); });
      const P=new Float32Array(nv*3), N=new Float32Array(nv*3), C=new Float32Array(nv*3), SI=new Uint8Array(nv*4), SW=new Float32Array(nv*4), I=new Uint16Array(ni); let ov=0, oi=0;
      L.forEach(o=>{ const q=o.geometry, pa=q.attributes.position, na=q.attributes.normal, c=o.material.color; let h=H.indexOf(o.parent); if(h<0) h=H.push(o.parent)-1; M.multiplyMatrices(inv,o.matrixWorld); NM.getNormalMatrix(M);
        for(let i=0;i<pa.count;i++){ const k=ov+i; v.fromBufferAttribute(pa,i).applyMatrix4(M).toArray(P,k*3); v.fromBufferAttribute(na,i).applyMatrix3(NM).normalize().toArray(N,k*3); c.toArray(C,k*3); SI[k*4]=h; SW[k*4]=1; }
        const ix=q.index; for(let i=0;i<ix.count;i++) I[oi++]=ix.getX(i)+ov; if(o.material.side===T.DoubleSide) for(let i=0;i<ix.count;i++) I[oi++]=ix.getX(ix.count-1-i)+ov; ov+=pa.count; });
      const ge=new T.BufferGeometry(); ge.setAttribute('position',new T.BufferAttribute(P,3)); ge.setAttribute('normal',new T.BufferAttribute(N,3)); ge.setAttribute('color',new T.BufferAttribute(C,3)); ge.setAttribute('skinIndex',new T.BufferAttribute(SI,4)); ge.setAttribute('skinWeight',new T.BufferAttribute(SW,4)); ge.setIndex(new T.BufferAttribute(I,1)); ge.boundingSphere=new T.Sphere(new T.Vector3(0,0.95,0),1.5);
      const mt=MATE[luz]||(MATE[luz]=luz?new T.MeshBasicMaterial({vertexColors:true,skinning:true,toneMapped:false}):new T.MeshStandardMaterial({vertexColors:true,skinning:true,metalness:0.1,roughness:0.85}));
      const me=new T.SkinnedMesh(ge,mt); g.add(me); X[luz]=me; });
    X.forEach(me=>{ if(me.isSkinnedMesh) me.bind(new T.Skeleton(H),new T.Matrix4()); });
    const Q=[]; g.traverse(o=>{ if(o.isMesh&&!o.isSkinnedMesh&&o!==fuera) Q.push(o); }); Q.forEach(o=>{ o.parent.remove(o); o.geometry.dispose(); }); }
  function figura(o,par){ const T=THREE, s=o.s||1, g=new T.Group(), M=c=>new T.MeshStandardMaterial({color:c,metalness:0.1,roughness:0.85});
    const body=M(o.body||0x4a4a4a), legs=M(o.legs||0x2a2a30), skin=M(o.skin||0xd8b494), add=(p,ge,m,x,y,z)=>{ const q=new T.Mesh(ge,m); q.position.set(x,y,z); p.add(q); return q; }, piv=(p,x,y,z)=>{ const q=new T.Group(); q.position.set(x,y,z); p.add(q); return q; }, B=(a,b,c)=>new T.BoxGeometry(a*s,b*s,c*s);
    const hips=piv(g,0,0.92*s,0), L={};
    [['l',1],['r',-1]].forEach(([k,sd])=>{ const th=piv(hips,0.1*s*sd,0,0); add(th,B(0.15,0.46,0.16),legs,0,-0.23*s,0); const kn=piv(th,0,-0.46*s,0); add(kn,B(0.13,0.42,0.14),legs,0,-0.21*s,0); add(kn,B(0.13,0.07,0.24),M(0x1a1a1a),0,-0.43*s,-0.05*s); L['th'+k]=th; L['kn'+k]=kn; });
    const torso=piv(hips,0,0,0); add(torso,B(0.42,0.6,0.26),body,0,0.32*s,0); add(torso,B(0.4,0.12,0.24),legs,0,0.02*s,0); if(o.coat) add(torso,B(0.46,0.62,0.3),M(o.coat),0,0.2*s,0);
    [['l',1],['r',-1]].forEach(([k,sd])=>{ const sh=piv(torso,0.27*s*sd,0.58*s,0); add(sh,B(0.11,0.3,0.11),body,0,-0.15*s,0); const el=piv(sh,0,-0.3*s,0); add(el,B(0.1,0.26,0.1),body,0,-0.13*s,0); add(el,B(0.09,0.09,0.09),skin,0,-0.29*s,0); L['sh'+k]=sh; L['el'+k]=el; });
    const head=piv(torso,0,0.66*s,0); add(head,new T.SphereGeometry(0.14*s,12,10),skin,0,0.14*s,0); const hy=0.14*s;
    if(o.hair) add(head,new T.SphereGeometry(0.15*s,12,10,0,TAU,0,Math.PI*0.55),M(o.hair),0,hy+0.03*s,0.01);
    if(o.long){ const mh=add(head,new T.SphereGeometry(0.16*s,12,10),M(o.hair||0x1e1a1a),0,hy-0.1*s,0.07*s); mh.scale.set(1,1.6,0.55); }
    if(o.beard){ const bd=add(head,new T.ConeGeometry(0.1*s,0.26*s,8),M(o.beard),0,hy-0.15*s,-0.08*s); bd.rotation.x=Math.PI; }
    if(o.ears) [0.08,-0.08].forEach(e=>add(head,new T.ConeGeometry(0.05*s,0.12*s,4),M(o.hair||0x2a2420),e*s,hy+0.16*s,0.01));
    if(o.tail){ const tl=piv(hips,0,0.02*s,0.14*s); const t2=add(tl,new T.CylinderGeometry(0.03*s,0.045*s,0.7*s,6),M(o.hair||0x1e1a1a),0,-0.3*s,0.12*s); t2.rotation.x=-0.5; L.tail=tl; }
    const eyes=new T.MeshBasicMaterial({color:o.eyes||0x222222}); if(o.glow) eyes.toneMapped=false; [0.045,-0.045].forEach(e=>add(head,B(0.03,0.018,0.01),eyes,e*s,hy+0.01*s,-0.135*s));
    if(o.bionic){ const bm=new T.MeshBasicMaterial({color:0x5fe0ff}); bm.toneMapped=false; const r=add(head,new T.TorusGeometry(0.035*s,0.01*s,6,14),bm,0.05*s,hy+0.01*s,-0.135*s); }
    if(o.visor){ const vm=new T.MeshBasicMaterial({color:0x5fe0ff}); vm.toneMapped=false; add(head,B(0.26,0.07,0.05),vm,0,hy+0.01*s,-0.13*s); }
    if(o.paraguas){ const pg=piv(torso,0.22*s,0.9*s,-0.12*s); add(pg,new T.CylinderGeometry(0.012*s,0.012*s,0.8*s,5),M(0x1a1a1a),0,0.2*s,0); const c=add(pg,new T.ConeGeometry(0.55*s,0.25*s,10,1,true),new T.MeshStandardMaterial({color:o.paraguas,roughness:0.6,side:T.DoubleSide}),0,0.6*s,0); }
    const cup=add(L.elr,new T.CylinderGeometry(0.04*s,0.035*s,0.1*s,10),M(0xe8e0d0),0,-0.34*s,-0.04*s); cup.visible=false;
    const bub=(()=>{ const c=document.createElement('canvas'); c.width=64; c.height=32; const x=c.getContext('2d'); x.fillStyle='rgba(20,20,26,.8)'; x.beginPath(); x.ellipse(32,14,28,12,0,0,TAU); x.fill(); x.fillStyle='#ffd9a0'; [20,32,44].forEach(px=>{ x.beginPath(); x.arc(px,14,3.5,0,TAU); x.fill(); });
      const sp=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false})); sp.scale.set(0.36,0.18,1); sp.position.set(0,0.42*s,0); sp.visible=false; head.add(sp); return sp; })();
    articular(g,cup); Object.assign(g.userData,{rig:{hips,torso,head,cup,bub,...L},s}); (par||null)&&par.add(g); return g; }
  // pose: mezcla suave hacia los ángulos objetivo de cada articulación
  function pose(g,st,t,dt,ph){ const r=g.userData.rig, s=g.userData.s, k=Math.min(1,dt*8), A={thl:0,thr:0,knl:0,knr:0,shl:0,shr:0,ell:0,elr:0,shlz:0,shrz:0,hy:0.92*s,tor:0,hd:0,hdx:0};
    if(st==='run'){ const w=Math.sin(ph); A.thl=w*0.8; A.thr=-w*0.8; A.knl=-Math.max(0,-Math.sin(ph-0.6))*1.1; A.knr=-Math.max(0,Math.sin(ph-0.6))*1.1; A.shl=2.6; A.shr=2.6; A.ell=1.3; A.elr=1.3; A.tor=0.25; A.hy=0.9*s+Math.abs(Math.cos(ph))*0.05*s; } // huye cubriéndose la cabeza
    else if(st==='walk'){ const w=Math.sin(ph); A.thl=w*0.5; A.thr=-w*0.5; A.knl=-Math.max(0,-Math.sin(ph-0.6))*0.7; A.knr=-Math.max(0,Math.sin(ph-0.6))*0.7; A.shl=-w*0.35; A.shr=w*0.35; A.ell=0.25; A.elr=0.25; A.hy=0.92*s+Math.abs(Math.cos(ph))*0.03*s; }
    else if(st==='sit'||st==='sittalk'||st==='sitdrink'){ A.thl=A.thr=Math.PI/2; A.knl=A.knr=-Math.PI/2+0.1; A.hy=g.userData.seat||0.5; A.tor=-0.08; A.shl=A.shr=0.35; A.ell=A.elr=0.9; } // manos sobre el regazo (rotación positiva = hacia delante)
    if(st==='talk'||st==='sittalk'){ A.shr=0.5+Math.sin(t*3.1)*0.25; A.elr=0.9+Math.sin(t*2.3)*0.3; A.shrz=0.15; if(Math.sin(t*0.9)>0){ A.shl=0.3+Math.sin(t*2.7)*0.2; A.ell=0.7; } A.hdx=Math.sin(t*2.1)*0.08; }
    if(st==='drink'||st==='sitdrink'){ A.shr=1.0; A.elr=1.9; A.hdx=-0.25; }
    if(st==='wipe'){ A.shr=0.9+Math.sin(t*5)*0.15; A.elr=0.6; A.shrz=Math.cos(t*5)*0.2; A.tor=0.12; }
    if(st==='polish'){ A.shr=0.9; A.elr=1.2+Math.sin(t*6)*0.2; A.shl=0.9; A.ell=1.2; }
    if(st==='serve'){ A.shr=1.2; A.elr=0.3; A.tor=0.15; }
    if(st==='cubre'){ A.thl=A.thr=1.35; A.knl=A.knr=-1.9; A.hy=0.55*s; A.tor=0.35; A.shl=A.shr=2.3; A.ell=A.elr=1.5; } // agachado, con los brazos sobre la cabeza
    if(st==='idle'||st==='look'){ A.tor=Math.sin(t*0.7)*0.02; A.shl=Math.sin(t*0.8)*0.04; A.shr=-Math.sin(t*0.8)*0.04; }
    const L=(o,v)=>{ o.rotation.x+=(v-o.rotation.x)*k; };
    L(r.thl,A.thl); L(r.thr,A.thr); L(r.knl,A.knl); L(r.knr,A.knr); L(r.shl,A.shl); L(r.shr,A.shr); L(r.ell,A.ell); L(r.elr,A.elr); L(r.torso,A.tor); L(r.head,A.hdx);
    r.shr.rotation.z+=(-A.shrz-r.shr.rotation.z)*k; r.hips.position.y+=(A.hy-r.hips.position.y)*k; r.torso.scale.y=1+Math.sin(t*1.6)*0.008;
    r.cup.visible=(st==='drink'||st==='sitdrink'); if(r.tail) r.tail.rotation.z=Math.sin(t*1.3)*0.35; }
  // ---------- el mundo: red de paso y sitios ----------
  /* lo que lleva la gente en la mano (modelos.js, sostener): geometrías únicas, un material para lo opaco y otro para el vidrio */
  const OBJ={}; function objeto(k){ const T=THREE; if(!OBJ.mat){ OBJ.mat=new T.MeshStandardMaterial({vertexColors:true,roughness:0.7}); OBJ.vid=new T.MeshStandardMaterial({vertexColors:true,roughness:0.08,metalness:0.1,transparent:true,opacity:0.62,depthWrite:false}); }
    if(!OBJ[k]){ const L=[], c=(g,h,x,y,z)=>{ g=g.index?g.toNonIndexed():g; g.translate(x||0,y||0,z||0); L.push([g,new T.Color(h).convertSRGBToLinear()]); }, torno=(P,n)=>new T.LatheGeometry(P.map(q=>new T.Vector2(q[0],q[1])),n||16);
      if(k==='vaso'){ c(torno([[0,0.004],[0.029,0.004],[0.034,0.12]]),0xd8902c); c(torno([[0.0345,0.118],[0.0345,0.136],[0,0.142]]),0xfff4dc); c(torno([[0,0],[0.032,0],[0.0385,0.155]]),0xcfe0e4); }
      if(k==='taza'){ c(torno([[0,0],[0.026,0],[0.037,0.03],[0.039,0.082],[0.035,0.082],[0.034,0.07],[0,0.07]]),0xe8e2d4); c(new T.CylinderGeometry(0.034,0.034,0.002,16),0x2c1a10,0,0.071,0); const a=new T.TorusGeometry(0.02,0.005,5,12); c(a,0xe8e2d4,0,0.042,-0.05); }
      if(k==='bolsa'){ const b=new T.BoxGeometry(0.13,0.27,0.24); { const q=b.attributes.position; for(let i=0;i<q.count;i++) if(q.getY(i)>0) q.setX(i,q.getX(i)*0.55); } c(b,0xa98556,0,-0.33,0); c(new T.BoxGeometry(0.075,0.012,0.242),0x7e6038,0,-0.2,0); [-0.028,0.028].forEach(x=>{ const t=new T.TorusGeometry(0.06,0.005,5,12,Math.PI); t.rotateY(Math.PI/2); t.scale(1,3.1,1); c(t,0x5e4626,x,-0.195,0); }); c(new T.SphereGeometry(0.045,8,6),0xb8402c,0.0,-0.18,0.05); c(new T.SphereGeometry(0.045,8,6),0x6f8f3a,0.0,-0.175,-0.05); }
      if(k==='pano'){ const g=new T.PlaneGeometry(0.2,0.17,6,5); g.rotateX(-Math.PI/2); const q=g.attributes.position; for(let i=0;i<q.count;i++) q.setY(i,0.006+0.008*Math.sin(q.getX(i)*50)*Math.cos(q.getZ(i)*43)); c(g,0xc8c2b0,0,-0.045,-0.02); }
      const n=L.reduce((a,l)=>a+l[0].attributes.position.count,0), P=new Float32Array(n*3), N=new Float32Array(n*3), C=new Float32Array(n*3); let i=0; L.forEach(([g,h])=>{ P.set(g.attributes.position.array,i*3); N.set(g.attributes.normal.array,i*3); for(let j=0;j<g.attributes.position.count;j++) C.set([h.r,h.g,h.b],(i+j)*3); i+=g.attributes.position.count; });
      const g=OBJ[k]=new T.BufferGeometry(), baja=k==='vaso'?0.075:k==='taza'?0.04:0; for(let j=1;j<P.length;j+=3) P[j]-=baja; /* se agarra por el cuerpo */ g.setAttribute('position',new T.BufferAttribute(P,3)); g.setAttribute('normal',new T.BufferAttribute(N,3)); g.setAttribute('color',new T.BufferAttribute(C,3)); OBJ.mat.side=T.DoubleSide; }
    const m=new T.Mesh(OBJ[k],k==='vaso'?OBJ.vid:OBJ.mat); m.name='mano_'+k; m.userData.vivo=true; return m; }
  /* qué toca llevar ahora: la copa que le han servido, el paño del camarero, la bolsa de la compra */
  function manos(p,T){ const S=window.SENDA_MODELO, g=p.g, q=p.poi; if(!S||!S.sostener||p.sinMano) return; let k=null; const sent=/^sit/.test(p.st);
    if(p.rol==='camarero'){ k=p.st==='wipe'?'pano':p.st==='serve'||p.st==='polish'?'vaso':null; }
    else if(sent&&(p.servido&&p.cup>0||q&&q.bebe&&!p.want)) k=p.bebida||'vaso'; else if(!sent&&p.bolsa&&!(p.miedo>0)) k='bolsa';
    if(k!==(p.lleva||null)){ p.lleva=k; if(!k){ S.sostener(g,null); return; } const y=sent?Math.max(0,(g.userData.seat||0.5)-0.56):0, m=S.sostener(g,{obj:objeto(k),gesto:k==='pano'?'tocar':'copa',en:k==='bolsa'?[0.27,0.8,0.0]:k==='pano'?[0.1,1.21,-0.52]:sent?[0.16,0.99+y,-0.6]:p.st==='serve'?[0.08,1.27,-0.5]:[0.1,1.18,-0.34],sorbo:sent?{cada:15}:null}); if(!m) p.sinMano=true; p.mano=m; if(m&&sent) m.u&&(p.cup=p.cup||1); }
    if(k==='pano'&&p.mano){ p.mano.en[0]=0.12+Math.sin(T*3.1)*0.15; p.mano.en[2]=-0.52+Math.cos(T*3.1)*0.05; } }
  function mundo(cfg){ const Y0=cfg.suelo||0; /* altura del suelo (p. ej. la planta baja de la mansión) */ const P=cfg.pois.map((p,i)=>Object.assign({id:p.id||('p'+i),occ:null},p)), N=cfg.nodos.map(([x,z])=>({x,z})), OB=cfg.obst||[], gente=[];
    const libre=(ax,az,bx,bz)=>{ const L=Math.hypot(bx-ax,bz-az), n=Math.max(2,Math.ceil(L/0.25)); for(let i=1;i<n;i++){ const x=ax+(bx-ax)*i/n, z=az+(bz-az)*i/n; if(OB.some(([a,b,c,d])=>x>a-0.28&&x<c+0.28&&z>b-0.28&&z<d+0.28)) return false; } return true; };
    const ME=cfg.maxArista||1e9; N.forEach((a,i)=>{ a.v=[]; N.forEach((b,j)=>{ if(i!==j&&Math.hypot(a.x-b.x,a.z-b.z)<ME&&libre(a.x,a.z,b.x,b.z)) a.v.push(j); }); });
    /* colisiones/<página>.json (colision.js): lo que la escena no declaró. Un tramo que lo toca cuesta más y, si no hay otro, se rodea; a menos de 0,9 m del origen y del destino se admite (la barra, la silla) */
    const lejos=(x,z,E)=>E.every(e=>Math.hypot(x-e[0],z-e[1])>0.9);
    const toca=(ax,az,bx,bz,E)=>{ const C=window.SENDA_COL; if(!C||!C.cajas.length) return -1; const L=Math.hypot(bx-ax,bz-az), n=Math.max(1,Math.ceil(L/0.2)); for(let i=0;i<=n;i++){ const x=ax+(bx-ax)*i/n, z=az+(bz-az)*i/n; if(C.dentro(x,z,Y0+(cfg.sueloEn?cfg.sueloEn(x,z):0))&&(!E||lejos(x,z,E))) return i/n; } return -1; };
    let nCol=-1; function pesos(){ const C=window.SENDA_COL, k=C?C.cajas.length:0; if(k===nCol) return; nCol=k; N.forEach(a=>{ a.c=a.v.map(j=>toca(a.x,a.z,N[j].x,N[j].z)<0?1:4); }); }
    /* rodeo: camino más corto en una rejilla de 0,3 m alrededor del tramo, enderezado después; sin hueco, el tramo recto */
    function rodeo(a,b,E){ if(toca(a[0],a[1],b[0],b[1],E)<0) return [b]; const C=window.SENDA_COL, c=0.3, M=4.5, x0=Math.min(a[0],b[0])-M, z0=Math.min(a[1],b[1])-M, nx=Math.ceil((Math.max(a[0],b[0])+M-x0)/c), nz=Math.ceil((Math.max(a[1],b[1])+M-z0)/c); if(nx*nz>12000) return [b];
      const cel=p=>Math.round((p[0]-x0)/c)*nz+Math.round((p[1]-z0)/c), pt=k=>[x0+Math.floor(k/nz)*c,z0+(k%nz)*c], S=cel(a), F=cel(b), [fx,fz]=pt(F), est=new Uint8Array(nx*nz), g=new Float32Array(nx*nz).fill(1e9), de=new Int32Array(nx*nz).fill(-1), Q=[S];
      const vale=k=>{ if(!est[k]){ const [x,z]=pt(k); est[k]=k===S||k===F||(!OB.some(o=>x>o[0]-0.3&&x<o[2]+0.3&&z>o[1]-0.3&&z<o[3]+0.3)&&(!lejos(x,z,E)||!C.dentro(x,z,Y0+(cfg.sueloEn?cfg.sueloEn(x,z):0))))?1:2; } return est[k]===1; }, h=k=>{ const [x,z]=pt(k); return g[k]+Math.hypot(x-fx,z-fz); }; g[S]=0;
      while(Q.length){ let m=0; for(let i=1;i<Q.length;i++) if(h(Q[i])<h(Q[m])) m=i; const u=Q.splice(m,1)[0]; if(u===F) break; if(est[u]===3) continue; est[u]=3; const ux=Math.floor(u/nz), uz=u%nz;
        for(let i=-1;i<2;i++) for(let j=-1;j<2;j++){ const X=ux+i, Z=uz+j, v=X*nz+Z; if((!i&&!j)||X<0||Z<0||X>=nx||Z>=nz||est[v]===3||!vale(v)) continue; const n=g[u]+Math.hypot(i,j)*c; if(n<g[v]-1e-4){ g[v]=n; de[v]=u; Q.push(v); } } }
      if(de[F]<0) return [b]; const L=[b]; for(let k=de[F];k>=0&&k!==S;k=de[k]) L.unshift(pt(k)); const o=[]; let q=a; for(let i=0;i<L.length;){ let j=L.length-1; while(j>i&&!(libre(q[0],q[1],L[j][0],L[j][1])&&toca(q[0],q[1],L[j][0],L[j][1],E)<0)) j--; o.push(q=L[j]); i=j+1; } return o; }
    function ruta(ax,az,bx,bz){ const E=[[ax,az],[bx,bz]]; pesos(); if(libre(ax,az,bx,bz)&&toca(ax,az,bx,bz,E)<0) return [[bx,bz]]; let q=[ax,az]; return base(ax,az,bx,bz,toca(ax,az,bx,bz,E)>=0&&Math.hypot(bx-ax,bz-az)>9).filter((p,i,l)=>i===l.length-1||toca(p[0],p[1],p[0],p[1],E)<0).reduce((o,p)=>{ o.push(...rodeo(q,p,E)); q=p; return o; },[]); }
    function base(ax,az,bx,bz,red){ /* red: la recta larga toca algo; se va por los nodos */ if(!red&&libre(ax,az,bx,bz)) return [[bx,bz]]; const near=(x,z)=>N.map((n,i)=>i).filter(i=>Math.hypot(N[i].x-x,N[i].z-z)<ME), s=near(ax,az).filter(i=>libre(ax,az,N[i].x,N[i].z)), e=new Set(near(bx,bz).filter(i=>libre(N[i].x,N[i].z,bx,bz)));
      const d=N.map(()=>1e9), pr=N.map(()=>-1), Q=[]; s.forEach(i=>{ d[i]=Math.hypot(N[i].x-ax,N[i].z-az); Q.push(i); });
      while(Q.length){ Q.sort((a,b)=>d[a]-d[b]); const u=Q.shift(); for(let k=0;k<N[u].v.length;k++){ const v=N[u].v[k], nd=d[u]+Math.hypot(N[v].x-N[u].x,N[v].z-N[u].z)*(N[u].c?N[u].c[k]:1); if(nd<d[v]){ d[v]=nd; pr[v]=u; Q.push(v); } } }
      let best=-1, bd=1e9; e.forEach(i=>{ const t=d[i]+Math.hypot(bx-N[i].x,bz-N[i].z); if(t<bd){ bd=t; best=i; } }); if(best<0) return [[bx,bz]];
      const out=[[bx,bz]]; for(let i=best;i>=0;i=pr[i]) out.unshift([N[i].x,N[i].z]); return out; }
    const camarero=()=>gente.find(p=>p.rol==='camarero'&&p.g.visible);
    function persona(o,b){ b=b||{}; const g=figura(o,cfg.par); if(b.edad==='mayor') g.userData.edad=0.7; const p={g,id:b.id||(cfg.lugar||'gente')+'.'+gente.length,reac:b.reac||(b.rol&&!/^(cliente|camarero|puestero|tendero)$/.test(b.rol)?['mirar','observar']:null),oficio:b.oficio||null,edad:b.edad||null,gestos:b.gestos||null,vel:(b.vel||(0.95+R()*0.4))*(b.ritmo||1),rol:b.rol||'cliente',anclas:b.anclas||[],bebida:b.bebida||null,fija:!!b.fija,solo:!!b.solo,need:{sed:R()*0.6,social:R()*0.6,inq:R()*0.4},st:'idle',t:R()*3,ph:0,path:[],poi:null,want:null,cup:0,pedido:false,habla:0,fuera:false,zona:b.zona};
      const rng=a=>a[0]+R()*(a[1]-a[0]); if(b.turno){ const tu=p.turno=Object.assign({trabajo:[240,360],libre:[90,150]},b.turno,{puesto:b.en,fin:1e9}); tu.rng=rng;
        tu.volver=()=>{ p.fuera=false; const c=P.find(o=>o.id===tu.casa), w=P.find(o=>o.id===tu.puesto); if(c){ g.position.set(c.x,Y0+(cfg.sueloEn?cfg.sueloEn(c.x,c.z):0),c.z); } g.visible=true; tu.fin=T+rng(tu.trabajo); if(w&&(!w.occ||w.occ===p)) ir(p,w); else { p.st='idle'; p.t=0.1; } };
        if(tu.fuera) setTimeout(()=>{ g.visible=false; p.fuera=true; if(p.poi){ p.poi.occ=null; p.poi=null; } setTimeout(tu.volver,rng(tu.libre)*1000/(window.VIDA.vel||1)); },0); else setTimeout(()=>{ tu.fin=T+rng(tu.trabajo); },0); }
      // cuerpo GLB (civiles de la línea QS): si carga, sustituye a la figura; los estados pasan a sus animaciones
      const ponerC=()=>window.SENDA_MODELO&&SENDA_MODELO.poner(b.cuerpo,[g],{altura:b.alto||1.72,anim:'idle'}).then(ok=>{ if(b.listo) b.listo(!!ok,g); if(!ok) return; g.userData.alto=b.alto||1.72; if(b.tinte) SENDA_MODELO.tinte(g,b.tinte,{propio:true}); if(b.piezas&&SENDA_MODELO.piezas) SENDA_MODELO.piezas(g,b.piezas); if(b.escala){ const e=b.escala; g.userData.modelo.m.scale.multiply(new THREE.Vector3(e[0],e[1],e[0])); } if(SENDA_MODELO.unir) SENDA_MODELO.unir(g); if(b.porte&&SENDA_MODELO.porte) SENDA_MODELO.porte(g,b.porte);
        const bub=g.userData.rig.bub; g.add(bub); bub.position.set(0,(b.alto||1.72)+0.25,0); bub.scale.set(0.42,0.21,1); g.userData.glb=true; });
      if(b.cuerpo){ const esp=[]; g.children.forEach(c=>{ if(c.visible){ c.visible=false; esp.push(c); } }); /* mientras llega el GLB no se ve la figura de bloques: si falla, vuelve */
        const ponerB=()=>{ const r=ponerC(); if(r&&r.then) r.then(()=>{ if(!g.userData.glb) esp.forEach(c=>c.visible=true); }); else esp.forEach(c=>c.visible=true); };
        if(window.SENDA_MODELO) ponerB(); else addEventListener('load',ponerB); } // modelos.js se carga al final de la página
      const ini=b.en?P.find(q=>q.id===b.en):null; if(ini){ sentar(p,ini,true); } else { if(b.x==null&&N.length>1){ const k=N[(gente.length*7+3)%N.length]; b.x=k.x; b.z=k.z; b.ry=gente.length*2.4; } /* sin sitio dado: ya repartidos por la calle, no todos saliendo del origen */ g.position.set(b.x||0,Y0+(cfg.sueloEn?cfg.sueloEn(b.x||0,b.z||0):0),b.z||0); g.rotation.y=b.ry||0; }
      gente.push(p); return g; }
    function sentar(p,q,ya){ if(p.poi) p.poi.occ=null; p.poi=q; q.occ=p; if(ya){ p.g.position.set(q.x,Y0+(cfg.sueloEn?cfg.sueloEn(q.x,q.z):0),q.z); p.g.rotation.y=q.ry; p.g.userData.seat=q.alto!=null?q.alto+0.08:0.92; p.st=q.sit?'sit':'idle'; p.t=q.dur?q.dur[0]+R()*(q.dur[1]-q.dur[0]):20; } }
    function elegir(p){ const pref=P.filter(q=>(!q.occ||q.tipo==='salir')&&(p.rol==='cliente'?!q.rol:q.rol===p.rol)&&(!p.zona||q.zona===p.zona)); let best=null, bs=-1e9;
      pref.forEach(q=>{ const e=q.efecto||{}; let sc=(e.sed||0)*p.need.sed+(e.social||0)*p.need.social+(e.inq||0)*p.need.inq-Math.hypot(q.x-p.g.position.x,q.z-p.g.position.z)*0.02+R()*0.15;
        if(q.tipo==='salir'&&p.fija) sc=-1e9; if(q===p.ultimo) sc-=0.8; /* variedad: no repetir el mismo sitio seguido */ if(p.anclas.includes(q.id)) sc+=0.5; if(q.vecino&&P.some(o=>q.vecino.includes(o.id)&&o.occ)) sc+=0.3*p.need.social; if(sc>bs){ bs=sc; best=q; } }); return best; }
    function ir(p,q){ if(p.poi&&p.poi!==q){ p.poi.occ=null; } p.poi=null; p.servido=false; p.cup=0; p.pedido=false; q.occ=p; p.want=q; p.gesto=null; const ax=q.ax!=null?q.ax:q.x, az=q.az!=null?q.az:q.z; p.path=ruta(p.g.position.x,p.g.position.z,ax,az); if(ax!==q.x||az!==q.z) p.path.push([q.x,q.z]); p.st='walk'; } // el último paso, del pasillo al asiento, andando
    let last=performance.now(), T=0;
    function tick(){ const now=performance.now(), dt=Math.min(0.05,(now-last)/1000)*(window.VIDA.vel||1); last=now; T+=dt; const J=cfg.jugador?cfg.jugador():null;
      for(const p of gente){ const g=p.g; if(!g.visible) continue; p.t-=dt;
        if(p.vistazo&&(p.vistazo.t-=dt)<=0) p.vistazo=null; if(p.re) pasoRe(p,dt); const re=p.re, quieto=!!re&&re.fase!=='ir'; if(p.turno&&!p.aCasa&&!re&&T>p.turno.fin&&!(p.miedo>0)){ const c=P.find(o=>o.id===p.turno.casa); if(c){ p.aCasa=true; p.habla=0; ir(p,c); } } /* fin del turno: a casa */ if(p.miedo>0) p.miedo-=dt; const lejos=J&&Math.hypot(J.x-g.position.x,J.z-g.position.z)>(cfg.lejos||60); const n=p.need; n.sed=Math.min(1,n.sed+dt*0.006); n.social=Math.min(1,n.social+dt*0.005); n.inq=Math.min(1,n.inq+dt*0.004);
        if(p.st==='walk'&&!quieto){ const w=p.path[0]; if(!w){ llegar(p); } else { const dx=w[0]-g.position.x, dz=w[1]-g.position.z, d=Math.hypot(dx,dz);
            const bloqueo=J&&Math.hypot(J.x-g.position.x,J.z-g.position.z)<0.7&&((J.x-g.position.x)*dx+(J.z-g.position.z)*dz)>0; // no atraviesa al jugador: espera…
            if(bloqueo){ p.espera=(p.espera||0)+dt; if(p.espera>1.6){ p.espera=0; p.path.unshift([g.position.x-dz/d*0.9,g.position.z+dx/d*0.9]); } } else p.espera=0; // …y si no te apartas, te rodea
            if(d<0.08) p.path.shift(); else if(!bloqueo){ const a=Math.atan2(-dx,-dz); let da=a-g.rotation.y; da=Math.atan2(Math.sin(da),Math.cos(da)); /* arranca poco a poco, frena al llegar y no avanza de espaldas: primero se encara */ const resta=p.path.length===1?d:9, meta=(p.miedo>0?p.huye||3.4:(p.vel||1.15)*(re?1.2:1))*Math.max(0.12,Math.min(1,1.35*Math.cos(da)+0.1))*Math.min(1,0.35+resta*1.3); p.av=p.miedo>0?meta:(p.av||0)+(meta-(p.av||0))*Math.min(1,dt*6); const sp=Math.min(d,Math.max(0.12,p.av)*dt); g.position.x+=dx/d*sp; g.position.z+=dz/d*sp; if(cfg.sueloEn) g.position.y=Y0+cfg.sueloEn(g.position.x,g.position.z); /* aceras y escalones: que no se les hundan los pies */ p.ph+=dt*(p.miedo>0?13:7.5); g.rotation.y+=Math.sign(da)*Math.min(Math.abs(da)*Math.min(1,dt*8),5*dt); } } }
        else { p.av=0; if(!quieto) rutina(p,dt); else if(!/^sit/.test(p.st)&&re.r!=='protegerse'&&re.r!=='pedir_ayuda') p.giro=Math.atan2(g.position.x-re.x,g.position.z-re.z); if(p.giro!=null&&(quieto||p.st!=='walk')){ let da=p.giro-g.rotation.y; da=Math.atan2(Math.sin(da),Math.cos(da)); if(Math.abs(da)<0.02){ g.rotation.y=p.giro; p.giro=null; } else g.rotation.y+=Math.sign(da)*Math.min(Math.abs(da)*Math.min(1,dt*7)+0.004,3.4*dt); } } if(p.st==='walk'&&!quieto) p.giro=null; /* al llegar se vuelve con pasos cortos, no de golpe */ const gira=p.giro!=null&&!/^sit/.test(p.st)&&Math.abs(Math.atan2(Math.sin(p.giro-g.rotation.y),Math.cos(p.giro-g.rotation.y)))>0.3;
        // mirar al jugador cuando pasa cerca (y no está bebiendo)
        const h=g.userData.rig.head; let ly=0, alJ=false; if(J){ const dx=J.x-g.position.x, dz=J.z-g.position.z, d=Math.hypot(dx,dz); if(d<3.2&&p.st!=='walk'){ let a=Math.atan2(-dx,-dz)-g.rotation.y; a=Math.atan2(Math.sin(a),Math.cos(a)); if(Math.abs(a)<1.6){ ly=Math.max(-1,Math.min(1,a)); alJ=true; } } }
        if(p.mira&&!ly){ const dx=p.mira.g.position.x-g.position.x, dz=p.mira.g.position.z-g.position.z; let a=Math.atan2(-dx,-dz)-g.rotation.y; a=Math.atan2(Math.sin(a),Math.cos(a)); if(Math.abs(a)<1.6) ly=Math.max(-1,Math.min(1,a)); }
        const foco=p.vistazo||(quieto&&re.r!=='pedir_ayuda'?re:null); if(foco){ let a=Math.atan2(g.position.x-foco.x,g.position.z-foco.z)-g.rotation.y; a=Math.atan2(Math.sin(a),Math.cos(a)); ly=Math.abs(a)<1.9?Math.max(-1.1,Math.min(1.1,a))||0.001:0; alJ=false; } /* lo que acaba de pasar manda sobre el jugador y la charla */
        if(g.userData.glb&&SENDA_MODELO.mirar){ /* la misma decisión, con la cabeza y el cuello del modelo */ const k=!ly?null:foco?foco:alJ?J0:p.mira; if(k!==(p._mk||null)){ p._mk=k; if(k===J0&&window.SENDA_ROSTRO&&!p.re&&!(p.miedo>0)&&!(p.saludo>T)){ p.saludo=T+25; if(R()<0.55) SENDA_ROSTRO.emocion(g,'sonrisa',{fuerza:0.3+R()*0.3,dura:1.6+R()*1.4}); } SENDA_MODELO.mirar(g,!k?null:k===foco?()=>({x:k.x,y:k.y,z:k.z}):k===J0?()=>{ const j=cfg.jugador(); return j?{x:j.x,y:g.position.y+1.6,z:j.z}:null; }:()=>({x:k.g.position.x,y:k.g.position.y+(k.g.userData.alto||1.72)*0.92-(/^sit/.test(k.st)?0.38:0),z:k.g.position.z}),{max:0.95}); } }
        h.rotation.y+=(ly-h.rotation.y)*Math.min(1,dt*4); if(!(p.habla>0)) p.charla=false; /* con texto propio no hace falta el bocadillo de puntos */ g.userData.rig.bub.visible=!p.charla&&p.habla>0&&Math.sin(T*6)>-0.6; if(p.habla>0) p.habla-=dt;
        if(g.userData.glb){ const st=p.st, sent=st==='sit'||st==='sittalk'||st==='sitdrink', pv=g.userData.modelo&&g.userData.modelo.m.parent;
          SENDA_MODELO.anim(g,quieto?(sent?'sit':re.golpe>0?'Hit_Chest':gira?'walk':re.r==='protegerse'?'Crouch_Idle_Loop':re.r==='pedir_ayuda'?'Idle_TalkingPhone_Loop':'idle'):st==='walk'&&p.miedo>0&&d_(g)?'Jog_Fwd_Loop':st==='walk'?(p.espera>0.25?'idle':'walk'):gira?'walk':st==='talk'?'Idle_Talking_Loop':st==='sittalk'?'Sitting_Talking_Loop':sent?'sit':st==='drink'?'Consume':p.lleva?'idle':p.gesto||'idle'); manos(p,T);
          { const d=g.userData.modelo, j=d&&d.acc.Jog_Fwd_Loop, w=d&&d.acc.walk; if(j&&p.miedo>0) j.timeScale=Math.max(0.55,(p.av||0)/(5.75*(g.userData.alto||1.72)/1.823))/(d.mixer.timeScale||1); if(w) w.timeScale=Math.max(gira?0.8:0.25,Math.min(2.2,(p.av||0)/(1.05*(g.userData.alto||1.72)/1.823)))/(d.mixer.timeScale||1); } /* pasos al ritmo del avance; se descuenta el ritmo propio de la figura (poblacion.js), que hacía patinar los pies */
          if(pv){ const k=(g.userData.alto||1.72)/1.72, ty=sent?Math.max(0,(g.userData.seat||0.5)-0.08-0.48*k):0, tz=sent?-0.30*k:0; /* k: figuras más bajas (Robogato) */ pv.position.y+=(ty-pv.position.y)*Math.min(1,dt*6); pv.position.z+=(tz-pv.position.z)*Math.min(1,dt*6); } } // asiento: con la animación «sit» actual el apoyo queda 0,48 m sobre la raíz del modelo y algo adelantado (medido en finca.html el 24/12: antes flotaban sobre el taburete)
        else if(!lejos) pose(g,quieto&&!/^sit/.test(p.st)?(re.r==='protegerse'?'cubre':'idle'):p.miedo>0&&p.st==='walk'?'run':p.st,T+(p.seed||(p.seed=R()*9)),dt,p.ph); }
      requestAnimationFrame(tick); }
    function llegar(p){ const q=p.want; p.want=null; if(q&&q.re){ p.st='idle'; if(p.re) p.re.fase='alli'; return; } if(!q) { p.st='idle'; p.t=2; return; }
      if(q.tipo==='salir'&&p.turno){ p.g.visible=false; q.occ=null; p.miedo=0; p.fuera=true; p.bolsa=false; p.aCasa=false; setTimeout(p.turno.volver,p.turno.rng(p.turno.libre)*1000/(window.VIDA.vel||1)); return; } /* en casa: descansa y vuelve a su puesto */
      if(q.tipo==='salir'){ p.g.visible=false; q.occ=null; p.miedo=0; p.fuera=true; p.bolsa=false; setTimeout(()=>{ if(!p.fuera) return; p.fuera=false; const ex=P.filter(o=>o.tipo==='salir'), e=ex[(R()*ex.length)|0]; p.g.position.set(e.x,Y0,e.z); p.g.visible=true; p.need={sed:0.7+R()*0.3,social:R(),inq:0}; p.st='idle'; p.t=0.1; },20000+R()*30000); return; }
      p.poi=q; p.g.position.set(q.x,Y0+(cfg.sueloEn?cfg.sueloEn(q.x,q.z):0),q.z); p.giro=q.ry; p.g.userData.seat=q.alto!=null?q.alto+0.08:0.92; p.st=q.sit?'sit':'idle'; p.t=q.dur?q.dur[0]+R()*(q.dur[1]-q.dur[0]):20; p.pedido=false; }
    function rutina(p,dt){ const q=p.poi, sit=q&&q.sit;
      if(p.rol==='camarero'){ const pend=gente.find(o=>o.pedido&&o.poi&&o.poi.barra!=null&&!o.servido);
        if(pend&&p.st!=='serve'&&!p.sirviendo){ p.sirviendo=pend; const bx=Math.max(cfg.camarero.x0,Math.min(cfg.camarero.x1,pend.poi.x)); p.path=ruta(p.g.position.x,p.g.position.z,bx,cfg.camarero.z); p.want={x:bx,z:cfg.camarero.z,ry:cfg.camarero.ry,serv:true}; p.st='walk'; return; }
        if(p.want===null&&p.sirviendo&&p.st==='idle'&&Math.abs(p.g.position.z-cfg.camarero.z)<0.1){ p.st='serve'; p.t=1.6; return; }
        if(p.st==='serve'&&p.t<=0){ const c=p.sirviendo; p.sirviendo=null; if(c){ c.servido=true; c.pedido=false; c.cup=1; c.habla=2; p.habla=2; } p.st='idle'; p.t=1.5; return; }
        if(p.t<=0){ const cl=gente.filter(o=>o!==p&&o.g.visible&&o.poi&&o.poi.barra!=null); const r=R();
          if(cl.length&&r<0.45){ const c=cl[(R()*cl.length)|0]; const bx=Math.max(cfg.camarero.x0,Math.min(cfg.camarero.x1,c.poi.x)); p.path=ruta(p.g.position.x,p.g.position.z,bx,cfg.camarero.z); p.want={x:bx,z:cfg.camarero.z,ry:cfg.camarero.ry,charla:c}; p.st='walk'; }
          else { const bx=cfg.camarero.x0+R()*(cfg.camarero.x1-cfg.camarero.x0); p.path=ruta(p.g.position.x,p.g.position.z,bx,cfg.camarero.z); p.want={x:bx,z:cfg.camarero.z,ry:cfg.camarero.ry,tarea:r<0.75?'wipe':'polish'}; p.st='walk'; } return; }
        return; }
      // clientes
      if(q&&q.efecto) for(const k in q.efecto) if(p.need[k]!=null&&q.efecto[k]>0) p.need[k]=Math.max(0,p.need[k]-q.efecto[k]*dt*0.02); /* el sitio calma lo que calma */
      if(p.t<=0&&p.solo){ p.t=60; return; } /* solo: se queda en su sitio (el Hacedor con su café) */
      if(p.t<=0){ if(q&&q.tipo==='puesto'&&p.rol==='cliente'&&R()<0.6) p.bolsa=true; /* se va con la compra */ if(q) q.occ=null; p.ultimo=q; p.poi=null; p.mira=null; const nq=elegir(p); if(nq) ir(p,nq); else { p.t=4; } return; }
      if(q&&q.barra!=null&&!p.pedido&&!p.servido&&p.need.sed>0.35){ p.pedido=true; p.habla=1.5; }
      if(p.servido&&p.cup>0&&R()<dt*0.12){ p.st=sit?'sitdrink':'drink'; p.dr=1.4; p.need.sed=Math.max(0,p.need.sed-0.15); p.cup-=0.2; }
      if(p.lleva&&p.mano&&p.dr>1.3&&p.dr<=1.4) p.mano.t=Math.min(p.mano.t,-0.01); /* el trago lo da la mano */ if(p.dr>0){ p.dr-=dt; if(p.dr<=0) p.st=sit?'sit':'idle'; return; }
      /* gestos de quien espera: brazos cruzados, una llamada, ordenar el género…; se cortan al hablar o al echar a andar */
      if(p.gestos&&!sit){ if(p.habla>0) p.gesto=null; else if((p.gt=(p.gt==null?R()*8:p.gt)-dt)<=0){ const s=p.gestos[(R()*p.gestos.length)|0], solo=!gente.some(o=>o!==p&&o.g.visible&&Math.hypot(o.g.position.x-p.g.position.x,o.g.position.z-p.g.position.z)<2.1); p.gesto=s==='Idle_TalkingPhone_Loop'&&!solo?null:p.gesto===s?null:s; p.gt=p.gesto==='Interact'?2.2:p.gesto?7+R()*9:3+R()*7; } }
      // charla con quien tenga al lado (o con el camarero si está enfrente)
      const vec=gente.filter(o=>o!==p&&o.g.visible&&o.st!=='walk'&&Math.hypot(o.g.position.x-p.g.position.x,o.g.position.z-p.g.position.z)<2.1);
      if(vec.length){ p.mira=vec[0]; if(R()<dt*0.35&&!vec.some(o=>o.habla>0)){ p.habla=2+R()*3; p.need.social=Math.max(0,p.need.social-0.2); } }
      p.st=p.habla>0?(sit?'sittalk':'talk'):(sit?'sit':(q&&q.tipo==='ventana'?'look':'idle'));
      if(q&&q.efecto&&q.efecto.inq) p.need.inq=Math.max(0,p.need.inq-dt*0.03); }
    // el camarero al llegar a su punto
    const J0={}; /* marca: mira al jugador */ const llegar0=llegar; llegar=function(p){ if(p.rol==='camarero'&&p.want){ const w=p.want; p.want=null; p.giro=w.ry; if(w.serv){ p.st='idle'; } else if(w.charla){ p.st='talk'; p.habla=3; p.mira=w.charla; p.t=4+R()*4; } else { p.st=w.tarea||'idle'; p.t=5+R()*6; } return; } llegar0(p); };
    requestAnimationFrame(tick);
    // ---------- reacciones a lo que pasa alrededor ----------
    const d_=g=>g.userData.modelo, ORDEN={observar:1,investigar:2,sobresalto:3,pedir_ayuda:4,intervenir:5,protegerse:6,huir:7};
    /* sale corriendo hacia el portal que le aleja; false si no hay por dónde */
    function huida(p,x,z){ let best=null, bs=-1e9; P.forEach(o=>{ if(o.tipo!=='salir') return; const sc=Math.hypot(o.x-x,o.z-z)-0.6*Math.hypot(o.x-p.g.position.x,o.z-p.g.position.z)+R()*4; if(sc>bs){ bs=sc; best=o; } }); if(!best) return false;
      if(p.poi) p.poi.occ=null; if(p.want&&p.want.occ===p) p.want.occ=null; if(p.re&&p.re.vuelve&&p.re.vuelve.occ===p) p.re.vuelve.occ=null; p.re=null; p.poi=null; p.want=best; p.path=ruta(p.g.position.x,p.g.position.z,best.x,best.z); p.st='walk'; p.huye=2.9+R()*1.3; return true; }
    /* un sitio libre a la distancia prudente de lo ocurrido, por el lado de quien se acerca */
    function acercar(p,re,lejos){ const g=p.g.position, a0=Math.atan2(g.x-re.x,g.z-re.z), C=window.SENDA_COL; if(Math.hypot(g.x-re.x,g.z-re.z)<lejos+0.5) return false;
      for(const da of [0,0.5,-0.5,1,-1,1.6,-1.6]){ const x=re.x+Math.sin(a0+da)*lejos, z=re.z+Math.cos(a0+da)*lejos; if(OB.some(([a,b,c,d])=>x>a-0.3&&x<c+0.3&&z>b-0.3&&z<d+0.3)||(C&&C.dentro(x,z,g.y))) continue; const L=ruta(g.x,g.z,x,z); let t=0, q=[g.x,g.z], ok=true; L.forEach(w=>{ t+=Math.hypot(w[0]-q[0],w[1]-q[1]); if(!libre(q[0],q[1],w[0],w[1])&&L.length===1) ok=false; q=w; }); if(!ok||t>lejos+22) continue;
        re.vuelve=p.poi||(p.want&&!p.want.re?p.want:null); p.poi=null; p.want={re:true}; p.path=L; p.st='walk'; re.fase='ir'; re.max=t/0.8+4; return true; } return false; }
    function pasoRe(p,dt){ const re=p.re; if(re.golpe>0) re.golpe-=dt; if(re.fase==='ir'){ if((re.max-=dt)<0){ p.path=[]; p.want=null; p.st='idle'; re.fase='alli'; } return; } if((re.t-=dt)>0) return;
      p.re=null; p.giro=null; const q=re.vuelve; if(re.fase!=='alli') { if(p.poi&&!/^sit/.test(p.st)) p.giro=p.poi.ry; return; } /* no se movió del sitio: sigue con lo suyo */ if(q&&(!q.occ||q.occ===p)&&q.x!=null){ const t=q.id&&p.t; ir(p,q); if(t>0) p.t=t; } else { p.st='idle'; p.t=0.3; } }
    function reaccionar(p,d,s){ if(!p.g.visible||p.aCasa&&d.r!=='huir') return; if(window.SENDA_ROSTRO) SENDA_ROSTRO.reaccion(p.g,d,{oficio:p.oficio||p.rol,edad:p.edad}); const f=d.foco; if(d.r==='mirar'){ if(!p.re) p.vistazo={x:f[0],y:f[1],z:f[2],t:d.dura}; return; } if(p.miedo>0) return; if(p.re&&ORDEN[p.re.r]>ORDEN[d.r]){ p.re.t=Math.max(p.re.t,1.5); return; }
      p.habla=0; p.charla=false; p.gesto=null; p.vistazo=null; if(p.dr>0){ p.dr=0; if(/^sit/.test(p.st)) p.st='sit'; else if(p.st==='drink') p.st='idle'; } if(p.st==='talk') p.st='idle'; if(p.st==='sittalk') p.st='sit';
      let r=d.r; if(r==='huir'){ if(p.rol!=='camarero'&&!p.fija&&!p.solo&&huida(p,f[0],f[2])){ p.miedo=d.dura; return; } r='protegerse'; }
      const an=p.re, re=p.re={r,t:d.dura,x:f[0],y:Math.max(0.2,f[1]),z:f[2],golpe:d.susto&&r!=='protegerse'&&r!=='pedir_ayuda'?0.6:0,fase:an&&an.fase!=='ir'?an.fase:'aqui',vuelve:an&&an.vuelve}; if(an&&an.fase==='ir'){ p.want=null; p.path=[]; p.st='idle'; re.fase='alli'; }
      if(r==='pedir_ayuda') p.habla=d.dura; const T=s&&window.SENDA_SUCESOS&&SENDA_SUCESOS.TIPOS[s.tipo], am=T&&T.clase==='amenaza'; if((r==='investigar'||r==='intervenir')&&p.rol!=='camarero'&&!p.fija&&!p.solo&&!acercar(p,re,am?4.5:1.7)) re.fase=re.fase==='ir'?'aqui':re.fase; }
    if(window.SENDA_SUCESOS) SENDA_SUCESOS.poblacion({id:cfg.lugar||'gente',reaccionar,gente:()=>gente.filter(p=>p.g.visible).map(p=>({id:p.id,x:p.g.position.x,y:p.g.position.y,z:p.g.position.z,ry:p.g.rotation.y,oficio:p.rol==='camarero'?'camarero':p.oficio||(OF[p.rol]?p.rol:'civil'),edad:p.edad,fijo:p.fija||p.solo||p.rol==='camarero',solo:p.reac,atento:p.gesto==='Idle_TalkingPhone_Loop'?0.55:p.habla>0?0.75:p.dr>0?0.8:p.st==='walk'?0.88:1,ref:p}))}); const OF={puestero:1,tendero:1};
    // susto: una explosión cerca y salen corriendo hacia la salida que les aleja del estallido (los fijos se agachan y se tapan)
    function susto(x,z,r){ gente.forEach(p=>{ if(!p.g.visible) return; const d=Math.hypot(p.g.position.x-x,p.g.position.z-z); if(d>r) return; p.miedo=6+R()*3; p.habla=2.5; p.dr=0;
        if(p.fija||p.rol==='camarero'){ p.t=Math.max(p.t,4); return; } const ex=P.filter(o=>o.tipo==='salir'); let best=null, bs=-1e9; ex.forEach(o=>{ const sc=Math.hypot(o.x-x,o.z-z)-0.6*Math.hypot(o.x-p.g.position.x,o.z-p.g.position.z); if(sc>bs){ bs=sc; best=o; } });
        if(best){ if(p.poi) p.poi.occ=null; p.poi=null; p.want=best; p.path=ruta(p.g.position.x,p.g.position.z,best.x,best.z); p.st='walk'; } }); }
    return {persona,gente,pois:P,ruta,susto,get estado(){ return gente.map(p=>({st:p.st,poi:p.poi&&p.poi.id,x:+p.g.position.x.toFixed(1),z:+p.g.position.z.toFixed(1),v:p.g.visible,pedido:p.pedido,servido:!!p.servido,rol:p.rol,casa:!!p.aCasa,re:p.re?p.re.r+':'+p.re.fase:p.miedo>0?'huir':p.vistazo?'mirar':null,id:p.id})); }}; }
  window.VIDA={mundo,figura};
})();
