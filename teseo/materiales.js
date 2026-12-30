/* SENDA_MATERIALES: acabados comunes a todas las páginas (30/12/2026).
   chapa(o): chapa de contenedor pintada. El óxido sale donde se acumula agua o salta la pintura (larguero de abajo, bajo el larguero de arriba,
     soldaduras de las esquinas y golpes) y escurre hacia abajo; nunca al azar por el paño. Las ondas del color, del relieve y del brillo coinciden.
   toberas(T,L,o): propulsores con campana, anillo, escudo térmico y conductos (un solo dibujo para todos) y un interior hondo por propulsor.
     Cada interior se enciende como antes el disco: q.material.color (negro = parado). */
(function(){
  const lin=h=>[(h>>16&255),(h>>8&255),(h&255)], ss=(a,b,x)=>{ x=(x-a)/(b-a); x=x<0?0:x>1?1:x; return x*x*(3-2*x); };
  function ruido(sem){ const N=64, R=new Float32Array(N*N); let s=sem*7919+13; for(let i=0;i<N*N;i++){ s=(s*16807)%2147483647; R[i]=s/2147483647; }
    return (x,y)=>{ const i=Math.floor(x), j=Math.floor(y); let f=x-i, g=y-j; f=f*f*(3-2*f); g=g*g*(3-2*g); const a=i&63, b=(i+1)&63, c=(j&63)*N, d=((j+1)&63)*N; return (R[a+c]*(1-f)+R[b+c]*f)*(1-g)+(R[a+d]*(1-f)+R[b+d]*f)*g; }; }
  /* desgaste: lo que no depende del color. W×H; n ondas; edad 0..1 */
  const DES={};
  function desgaste(W,H,n,edad,sem){ const k=[W,H,n,edad,sem].join(); if(DES[k]) return DES[k];
    const A=new Float32Array(W*H), O=new Float32Array(W*H), Z=new Float32Array(W*H), G=new Float32Array(W*H), r1=ruido(sem), r2=ruido(sem+5), mx=W*0.022, my0=H*0.045, my1=H*0.06, p=(W-2*mx)/n; let s=sem*31+7; const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
    const GOL=[]; for(let i=0;i<Math.round(3+edad*7);i++){ const baja=rnd()<0.7; GOL.push([mx+rnd()*(W-2*mx),H*(baja?0.62+rnd()*0.3:0.12+rnd()*0.5),W*(0.004+rnd()*0.012),H*(0.008+rnd()*0.02),H*(0.06+rnd()*0.28)]); }
    for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const i=y*W+x, marco=x<mx||x>W-mx||y<my0||y>H-my1; let z=0.75, valle=0; if(!marco){ const u=((x-mx)/p)%1; z=u<0.3?1:u<0.42?1-(u-0.3)/0.12:u<0.88?0:(u-0.88)/0.12; valle=1-z; } Z[i]=z;
      const yb=(H-my1-y)/H, yt=(y-my0)/H, xb=Math.min(x-mx,W-mx-x)/W, col=r2(x*70/W,3.7), nn=r1(x*46/W,y*46*H/W/H*1.0)*0.55+r1(x*150/W+9,y*150/W)*0.3+r2(x*330/W,y*330/W)*0.15;
      let e=yb>=0?Math.exp(-yb/(0.035+0.07*col))*0.8:0.5; if(yt>=0) e+=Math.exp(-yt/(0.02+0.2*col*col*col))*0.42*(0.4+valle*0.6); else e+=0.25; if(xb>=0) e+=Math.exp(-xb/0.005)*0.45; else e+=0.22;
      for(const [gx,gy,gw,gh,gl] of GOL){ const dx=(x-gx)/gw, dy=y-gy; if(dx>4||dx<-4) continue; const q=dy/gh; if(q>-4&&q<4) e+=Math.exp(-dx*dx-q*q)*0.75; if(dy>0) e+=Math.exp(-dx*dx*2.2-dy/gl)*0.42; }
      const v=e*(0.45+1.1*nn)*(0.62+0.5*edad); O[i]=ss(0.44,0.66,v); A[i]=ss(0.16,0.5,v)*0.45; G[i]=r1(x*7/W,y*7/W); }
    return DES[k]={A,O,Z,G,n,mx,my0,my1,W,H}; }
  function pinta(d,color){ const {A,O,Z,G,W,H}=d, c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'), im=g.createImageData(W,H), D=im.data, C=lin(color), r=ruido(91), gris=(C[0]+C[1]+C[2])/3;
    for(let y=0;y<H;y++){ const v=y/H, sol=(1-v)*0.16, sucio=ss(0.72,1,v)*0.3; for(let x=0;x<W;x++){ const i=y*W+x, z=Z[i], luz=(0.74+0.26*z+(z>0&&z<1?0.05:0))*(0.93+0.14*G[i])*(1-sucio), a=A[i], o=O[i], n=r(x*120/W,y*120/W), ox=[92+n*62,46+n*34,24+n*14];
      for(let k=0;k<3;k++){ let q=C[k]+(gris+40-C[k])*sol; q=q*luz*(1-a)+ox[k]*1.15*luz*a; q=q*(1-o)+ox[k]*(0.72+0.28*z)*o; D[i*4+k]=q; } D[i*4+3]=255; } }
    g.putImageData(im,0,0); return c; }
  function letras(c,cod,logo){ const g=c.getContext('2d'), W=c.width, H=c.height; g.fillStyle='rgba(236,232,220,.72)'; g.font=`700 ${H*0.115|0}px "Barlow Condensed",Inter,sans-serif`; g.textAlign='right'; if(cod) g.fillText(cod,W*0.95,H*0.19); g.textAlign='left'; g.globalAlpha=0.5; g.font=`700 ${H*0.32|0}px "Barlow Condensed",Inter,sans-serif`; if(logo) g.fillText(logo,W*0.09,H*0.56); g.globalAlpha=1; }
  /* relieve (normal) y brillo (canal verde: rugosidad) */
  function relieve(d,f){ const {Z,O,W,H}=d, c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'), im=g.createImageData(W,H), D=im.data; f=f||1.1;
    const h=(x,y)=>{ x=x<0?0:x>=W?W-1:x; y=y<0?0:y>=H?H-1:y; const i=y*W+x; return Z[i]*2.2-O[i]*0.35; };
    for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const dx=(h(x-1,y)-h(x+1,y))*f*0.5, dy=(h(x,y+1)-h(x,y-1))*f*0.5, l=1/Math.sqrt(dx*dx+dy*dy+1), i=(y*W+x)*4; D[i]=(dx*l*0.5+0.5)*255; D[i+1]=(dy*l*0.5+0.5)*255; D[i+2]=(l*0.5+0.5)*255; D[i+3]=255; } g.putImageData(im,0,0); return c; }
  function brillo(d){ const {O,A,G,W,H}=d, c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'), im=g.createImageData(W,H), D=im.data; for(let i=0;i<W*H;i++){ D[i*4]=255; D[i*4+1]=(0.5+0.12*G[i]+0.2*A[i]+(0.36-0.1*A[i])*O[i])*255; D[i*4+2]=(1-O[i]*0.9)*255; D[i*4+3]=255; } g.putImageData(im,0,0); return c; }
  const tex=(T,c,srgb)=>{ const t=new T.CanvasTexture(c); t.anisotropy=8; t.wrapS=t.wrapT=T.RepeatWrapping; if(srgb) t.encoding=T.sRGBEncoding; return t; };
  const API={
    /* pone la textura de una caja a escala real: t metros por dibujo; rep: el repeat que ya lleva la textura */
    metrico(m,t,rep){ const p=m.geometry.parameters, u=m.geometry.attributes.uv, D=[p.width,p.height,p.depth], E=[[2,1],[2,1],[0,2],[0,2],[0,1],[0,1]]; rep=rep||[1,1]; for(let j=0;j<u.count;j++){ const e=E[j>>2]; u.setXY(j,u.getX(j)*D[e[0]]/t/rep[0],u.getY(j)*D[e[1]]/t/rep[1]); } return m; },
    /* lona echada sobre un bulto: L=[[x0,x1,z0,z1,alto]..]; cae con pliegues hasta el suelo. alto(x,z) sirve para las cinchas */
    lona(T,L,o){ o=Object.assign({nx:64,nz:36,vuelo:0.75,semilla:4},o); const r=ruido(o.semilla), X0=Math.min(...L.map(q=>q[0]))-o.vuelo, X1=Math.max(...L.map(q=>q[1]))+o.vuelo, Z0=Math.min(...L.map(q=>q[2]))-o.vuelo, Z1=Math.max(...L.map(q=>q[3]))+o.vuelo,
        alto=(x,z)=>{ let h=0; L.forEach(q=>{ const d=Math.hypot(Math.max(q[0]-x,0,x-q[1]),Math.max(q[2]-z,0,z-q[3])), k=1-ss(0,o.vuelo*0.95,d); h=Math.max(h,q[4]*Math.pow(k,0.8)); }); const m=Math.max(...L.map(q=>q[4])), v=h/m, a=(x+z*0.6)*2.3; return Math.max(0.015,h-(0.10*Math.sin(x*1.9+1)*Math.sin(z*1.4)+0.05)*ss(0.5,1,v)+(r(a*1.6,x-z)-0.5)*0.5*ss(0,0.4,v)*(1-ss(0.65,0.98,v))+(r(x*1.7,z*1.7)-0.5)*0.1); };
      const g=new T.PlaneGeometry(X1-X0,Z1-Z0,o.nx,o.nz); g.rotateX(-Math.PI/2); g.translate((X0+X1)/2,0,(Z0+Z1)/2); const p=g.attributes.position; for(let i=0;i<p.count;i++) p.setY(i,alto(p.getX(i),p.getZ(i))); g.computeVertexNormals(); g.userData.alto=alto; g.userData.z=[Z0,Z1]; return g; },
    /* reparte una pared de caja en nx × ny paños de chapa */ paneles(geo,nx,ny){ const u=geo.attributes.uv; nx=Math.max(1,Math.round(nx)); for(let j=0;j<u.count;j++) u.setXY(j,u.getX(j)*nx,u.getY(j)*(ny||1)); return geo; },
    /* {color,W,H,ondas,edad,semilla,cod,logo} → {map,normalMap,roughnessMap}; normal y brillo se comparten entre colores con el mismo desgaste */
    chapa(T,o){ o=Object.assign({color:0x8a3a2a,W:512,H:256,ondas:22,edad:0.5,semilla:3},o); const d=desgaste(o.W,o.H,o.ondas,o.edad,o.semilla), c=pinta(d,o.color); if(o.cod||o.logo) letras(c,o.cod,o.logo); d.tn=d.tn||tex(T,relieve(d)); d.tr=d.tr||tex(T,brillo(d)); return {map:tex(T,c,1),normalMap:d.tn,roughnessMap:d.tr}; },
    /* seis (o las que sean) chapas en una sola lámina: un material para todos los contenedores de la página. uv(geo,i) lleva una caja a su casilla */
    lamina(T,L,o){ o=Object.assign({W:512,H:256,ondas:22,col:2},o); const nc=o.col, nf=Math.ceil(L.length/nc), hoja=()=>{ const c=document.createElement('canvas'); c.width=o.W*nc; c.height=o.H*nf; return c; }, h=[hoja(),hoja(),hoja()], g=h.map(c=>c.getContext('2d'));
      L.forEach((q,i)=>{ const d=desgaste(o.W,o.H,o.ondas,q.edad==null?0.5:q.edad,q.semilla||1), c=pinta(d,q.color); letras(c,q.cod,q.logo); d.cn=d.cn||relieve(d); d.cr=d.cr||brillo(d); [c,d.cn,d.cr].forEach((e,k)=>g[k].drawImage(e,(i%nc)*o.W,(i/nc|0)*o.H)); });
      const mg=1.5; return {map:tex(T,h[0],1),normalMap:tex(T,h[1]),roughnessMap:tex(T,h[2]),uv(geo,i,lx,lz){ const L=Math.max(lx||1,lz||1), an=j=>j<8?(lz||L)/L:j>=16?(lx||L)/L:1; const u=geo.attributes.uv, a=(i%nc)*o.W+mg, b=(i/nc|0)*o.H+mg, w=o.W-2*mg, k=o.H-2*mg, X=o.W*nc, Y=o.H*nf; for(let j=0;j<u.count;j++) u.setXY(j,(a+u.getX(j)*an(j)*w)/X,1-(b+(1-u.getY(j))*k)/Y); u.needsUpdate=true; return geo; }}; },
    toberas(T,L,o){ o=o||{}; const g=new T.Group(), R=o.r||1, V=(a)=>a.map(q=>new T.Vector2(q[0],q[1])), P=[], N=[], C=[], I=[], c0=new T.Color();
      const mete=(ge,hex,m)=>{ if(m) ge.applyMatrix4(m); const p=ge.attributes.position, n=ge.attributes.normal, b=P.length/3; c0.setHex(hex).convertSRGBToLinear(); for(let i=0;i<p.count;i++){ P.push(p.getX(i),p.getY(i),p.getZ(i)); N.push(n.getX(i),n.getY(i),n.getZ(i)); const t=ss(-0.3,0,p.getZ(i)); C.push(c0.r*(1-t*0.35),c0.g*(1-t*0.5),c0.b*(1-t*0.55)); } const ix=ge.index; if(ix) for(let i=0;i<ix.count;i++) I.push(b+ix.getX(i)); else for(let i=0;i<p.count;i++) I.push(b+i); },
        RX=new T.Matrix4().makeRotationX(Math.PI/2), torno=(L,hex,s)=>mete(new T.LatheGeometry(V(L),s||24),hex,RX), M4=(x,y,z,rz)=>new T.Matrix4().makeRotationZ(rz||0).setPosition(x,y,z);
      torno([[0.02,-0.82],[0.3,-0.82],[0.41,-0.72],[0.43,-0.42]],0x3c4046); torno([[0.43,-0.42],[0.485,-0.4],[0.485,-0.33],[0.43,-0.31]],0x8a8276); torno([[0.43,-0.31],[0.455,-0.16],[0.5,-0.01]],0x5c5650); torno([[0.5,-0.01],[0.49,0.015],[0.41,0.015],[0.375,-0.03]],0xa89a86);
      for(let k=0;k<12;k++){ const a=k/12*6.2832; mete(new T.BoxGeometry(0.03,0.13,0.24),0x4a4642,M4(Math.cos(a)*0.475,Math.sin(a)*0.475,-0.17,a)); } /* escudo térmico: doce lamas */
      [0.7,2.3,4.2].forEach(a=>{ const q=new T.CylinderGeometry(0.028,0.028,0.5,7); q.rotateX(Math.PI/2); mete(q,0x9a6a3a,M4(Math.cos(a)*0.46,Math.sin(a)*0.46,-0.58)); }); /* conductos de alimentación */
      const ge=new T.BufferGeometry(); ge.setAttribute('position',new T.Float32BufferAttribute(P,3)); ge.setAttribute('normal',new T.Float32BufferAttribute(N,3)); ge.setAttribute('color',new T.Float32BufferAttribute(C,3)); ge.setIndex(I);
      const im=new T.InstancedMesh(ge,new T.MeshStandardMaterial({vertexColors:true,metalness:0.55,roughness:0.5,side:T.DoubleSide}),L.length); im.name='toberas'; im.frustumCulled=false; g.add(im);
      const gi=new T.LatheGeometry(V([[0,-0.4],[0.09,-0.4],[0.17,-0.37],[0.2,-0.33],[0.27,-0.2],[0.33,-0.09],[0.38,0]]),24); gi.applyMatrix4(RX);
      if(!API._fondo){ /* interior: núcleo claro, corona de álabes, pared que se apaga y tizne en el labio */ const c=document.createElement('canvas'); c.width=128; c.height=64; const k=c.getContext('2d'), q=k.createLinearGradient(0,64,0,0); [[0,'#fff'],[0.2,'#e8e8e8'],[0.34,'#9a9a9a'],[0.5,'#5c5c5c'],[0.7,'#303030'],[0.9,'#161616'],[1,'#0c0c0c']].forEach(e=>q.addColorStop(...e)); k.fillStyle=q; k.fillRect(0,0,128,64); k.fillStyle='rgba(0,0,0,.62)'; for(let i=0;i<16;i++) k.fillRect(i*8,28,3,24); k.fillStyle='rgba(0,0,0,.35)'; for(let i=0;i<8;i++) k.fillRect(i*16+5,0,2,28);
        const p=document.createElement('canvas'); p.width=8; p.height=64; const e=p.getContext('2d'), w=e.createLinearGradient(0,64,0,0); [[0,'#8a8a8a'],[0.25,'#4a4a4a'],[0.6,'#161616'],[1,'#000']].forEach(x=>w.addColorStop(...x)); e.fillStyle=w; e.fillRect(0,0,8,64); API._fondo=[tex(T,c,1),tex(T,p,1)]; API._fondo[0].wrapS=T.RepeatWrapping; }
      const gp=new T.CylinderGeometry(0.1,0.3,1.3,16,1,true); gp.applyMatrix4(new T.Matrix4().makeRotationX(Math.PI/2)); gp.translate(0,0,0.52); /* chorro: ancho en la boca, fino lejos */
      const ob=new T.Object3D(), D=[]; L.forEach((p,i)=>{ const q=new T.Mesh(gi,new T.MeshBasicMaterial({color:o.color==null?0x3a6aff:o.color,map:API._fondo[0],side:T.DoubleSide})); q.material.toneMapped=false; q.position.set(p[0],p[1],p[2]); q.rotation.set(p[3]||0,p[4]||0,p[5]||0); q.scale.setScalar(R); q.name='tobera';
        const ch=new T.Mesh(gp,new T.MeshBasicMaterial({map:API._fondo[1],transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false})); ch.material.toneMapped=false; ch.visible=false; ch.name='chorro'; q.add(ch); const f=i*1.7;
        q.onBeforeRender=()=>{ const c=q.material.color, l=Math.max(c.r,c.g,c.b), e=o.chorro===false?0:ss(0.75,1.05,l+Math.min(c.r,c.g)*0.35), t=performance.now()/1000; ch.visible=e>0.02; if(ch.visible){ const v=0.86+0.09*Math.sin(t*31+f)+0.05*Math.sin(t*73+f*3); ch.material.color.copy(c).multiplyScalar(e*0.7*v); ch.scale.set(1,1,0.55+e*0.6*v); } };
        g.add(q); D.push(q); ob.position.copy(q.position); ob.rotation.copy(q.rotation); ob.scale.copy(q.scale); ob.updateMatrix(); im.setMatrixAt(i,ob.matrix); });
      return {g,discos:D,cuerpo:im}; }
  };
  window.SENDA_MATERIALES=API;
})();
