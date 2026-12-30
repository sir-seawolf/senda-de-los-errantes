/* SENDA_NAVE_FEDERAL(THREE) → el transporte federal de Oasis (caps. 13 y 14), según la lámina aprobada y su ficha (docs/webxr/NAVE_FEDERAL_OASIS_FICHA_PRODUCCION.md).
   Origen: umbral de la rampa a ras de suelo; +x hacia la proa, z=0 el eje. Cubierta a 0,9 m; bodega de 13 m; hueco de la rampa de z −2,1 a 2,1.
   Devuelve {g, rampa, bajada(v), rampaLargo, asientos:[[x,z,lado]…]}. bajada(0) rampa en el suelo, bajada(1) cerrada.
   Seis dibujos en total: casco, estructura y luces, y lo mismo en la rampa. No es la nave principal, que sigue en órbita y no se recorre. */
(function(){
  const DK=0.9, RL=3.13, HZ=2.1, LB=13;
  const COL={casco:0x5c656e,claro:0xc3c6c2,azul:0x23376b,oscuro:0x2b3036,mamp:0x59636b,pared:0x737c82,suelo:0x343b41,asiento:0x20282f,cincha:0xb4a98e,acero:0x9aa2a8,goma:0x17191c};
  const LUZ={blanca:0xdfeae8,ambar:0xffa63a,pantalla:0x59c8c4,foco:0xf4f8ff,cabina:0xd8b878};
  let TEX=null;
  window.SENDA_NAVE_FEDERAL=function(T){
    const lin=h=>{ const c=new T.Color(h).convertSRGBToLinear(); return [c.r,c.g,c.b]; };
    function acum(){ const P=[],N=[],C=[],U=[], a=new T.Vector3(), b=new T.Vector3(), n=new T.Vector3();
      const tri=(p,q,r,c,uv)=>{ a.set(q[0]-p[0],q[1]-p[1],q[2]-p[2]); b.set(r[0]-p[0],r[1]-p[1],r[2]-p[2]); n.crossVectors(a,b).normalize(); [p,q,r].forEach((v,i)=>{ P.push(v[0],v[1],v[2]); N.push(n.x,n.y,n.z); if(c) C.push(c[0],c[1],c[2]); if(uv) U.push(uv(v)[0],uv(v)[1]); }); };
      const quad=(p,q,r,s,c,uv)=>{ tri(p,q,r,c,uv); tri(p,r,s,c,uv); };
      /* cara que mira hacia fuera de un punto, venga como venga el orden de las esquinas */
      const fuera=(o,p,q,r,s,c,uv)=>{ a.set(q[0]-p[0],q[1]-p[1],q[2]-p[2]); b.set(r[0]-p[0],r[1]-p[1],r[2]-p[2]); n.crossVectors(a,b); if(n.x*(p[0]+r[0]-2*o[0])+n.y*(p[1]+r[1]-2*o[1])+n.z*(p[2]+r[2]-2*o[2])>=0) quad(p,q,r,s,c,uv); else quad(s,r,q,p,c,uv); };
      const m=new T.Matrix4(), e=new T.Euler(), qn=new T.Quaternion(), geo=(g,c,x,y,z,rx,ry,rz)=>{ g=g.index?g.toNonIndexed():g; m.compose(new T.Vector3(x,y,z),qn.setFromEuler(e.set(rx||0,ry||0,rz||0)),new T.Vector3(1,1,1)); g.applyMatrix4(m); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for(let i=0;i<g.attributes.position.count;i++) C.push(c[0],c[1],c[2]); };
      return {P,N,C,U,tri,quad,fuera,geo,caja:(sx,sy,sz,h,x,y,z,rx,ry,rz)=>geo(new T.BoxGeometry(sx,sy,sz),lin(h),x,y,z,rx,ry,rz),cil:(r1,r2,l,h,x,y,z,rx,ry,rz,s)=>geo(new T.CylinderGeometry(r1,r2,l,s||10),lin(h),x,y,z,rx,ry,rz),
        malla(mt,nom){ const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setAttribute('normal',new T.Float32BufferAttribute(N,3)); if(C.length) g.setAttribute('color',new T.Float32BufferAttribute(C,3)); if(U.length) g.setAttribute('uv',new T.Float32BufferAttribute(U,2)); const o=new T.Mesh(g,mt); o.name=nom; o.castShadow=o.receiveShadow=true; return o; }}; }

    /* ---- pintura del casco: alzado (arriba) y planta (abajo) en una sola lámina, a 96 px por metro ---- */
    const ESC=96, X0=-0.8, AN=2048, AL=1024, YB=440; /* y de la planta en la lámina */
    const uvLado=v=>[(v[0]-X0)*ESC/AN,1-(YB-v[1]*ESC)/AL], uvPlanta=v=>[(v[0]-X0)*ESC/AN,1-(YB+20+Math.abs(v[2])*ESC)/AL];
    /* se pinta la primera vez que se ve, no al cargar la página */
    if(!TEX){ const c=document.createElement('canvas'), h=document.createElement('canvas'); c.width=h.width=AN; c.height=h.height=AL; const r=document.createElement('canvas'); r.width=AN/2; r.height=AL/2; const t=new T.CanvasTexture(c), tn=new T.CanvasTexture(r); t.encoding=T.sRGBEncoding; t.anisotropy=8; TEX={map:t,normal:tn,pinta(){ TEX.pinta=null; const g=c.getContext('2d'), k=h.getContext('2d'); let s=4177; const rnd=()=>(s=(s*16807)%2147483647)/2147483647, X=x=>(x-X0)*ESC, css=v=>'#'+v.toString(16).padStart(6,'0');
      k.fillStyle='#808080'; k.fillRect(0,0,AN,AL); g.fillStyle=css(COL.casco); g.fillRect(0,0,AN,AL);
      const linea=(pts,w)=>{ [[g,'rgba(18,22,26,.75)',w||2],[k,'#202020',(w||2)+1]].forEach(([q,cl,an])=>{ q.strokeStyle=cl; q.lineWidth=an; q.beginPath(); pts.forEach((p,i)=>i?q.lineTo(...p):q.moveTo(...p)); q.stroke(); }); };
      const pano=(pts,cl)=>{ g.fillStyle=css(cl); g.beginPath(); pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p)); g.closePath(); g.fill(); linea([...pts,pts[0]],2.5); };
      const Y=y=>YB-y*ESC, Z=z=>YB+20+z*ESC;
      /* tonos de panel, distintos de uno a otro como en una serie */
      for(let x=X0;x<19.4;x+=1.35) for(const [y0,y1] of [[0,1.35],[1.35,2.15],[2.15,2.95],[2.95,4.3]]){ const v=(rnd()-0.5)*0.12; g.fillStyle=v>0?`rgba(255,255,255,${v})`:`rgba(0,0,0,${-v})`; g.fillRect(X(x),Y(y1),1.35*ESC,(y1-y0)*ESC); }
      for(let x=X0;x<19.4;x+=1.35) for(let z=0;z<4;z+=1){ const v=(rnd()-0.5)*0.12; g.fillStyle=v>0?`rgba(255,255,255,${v})`:`rgba(0,0,0,${-v})`; g.fillRect(X(x),Z(z),1.35*ESC,ESC); }
      /* blindaje marfil de media nave a proa y franja azul en diagonal, que sube al techo */
      pano([[X(8.6),Y(1.55)],[X(12.2),Y(1.55)],[X(13.9),Y(3.0)],[X(13.9),Y(4.5)],[X(8.6),Y(4.5)]],COL.claro);
      pano([[X(13.1),Y(1.3)],[X(17.4),Y(1.3)],[X(18.6),Y(2.1)],[X(18.6),Y(2.35)],[X(14.9),Y(2.95)]],COL.claro);
      pano([[X(12.2),Y(1.3)],[X(13.2),Y(1.3)],[X(14.75),Y(2.75)],[X(16.4),Y(2.75)],[X(16.4),Y(3.1)],[X(14.1),Y(3.1)]],COL.azul);
      pano([[X(8.6),Z(2.0)],[X(14.8),Z(2.0)],[X(14.8),Z(4.2)],[X(8.6),Z(4.2)]],COL.claro); pano([[X(10.2),Z(0)],[X(12.2),Z(0)],[X(12.2),Z(1.3)],[X(10.2),Z(1.3)]],COL.claro);
      /* juntas, registros, rejillas y remaches */
      for(let x=0.4;x<19;x+=1.35){ linea([[X(x),Y(0)],[X(x),Y(1.35)]]); if((x*10|0)%2) linea([[X(x),Y(1.35)],[X(x),Y(2.95)]]); linea([[X(x),Z(0)],[X(x),Z(4.2)]]); }
      [1.35,2.95].forEach(y=>linea([[0,Y(y)],[AN,Y(y)]],3)); [1.35,2.65].forEach(z=>linea([[0,Z(z)],[AN,Z(z)]],2)); linea([[X(0),Y(2.15)],[X(8.6),Y(2.15)]]);
      [[5.3,1.55,1.3,0.75],[2.1,1.6,0.6,0.4],[9.4,2.0,0.32,0.22],[10.9,1.75,0.3,0.3],[15.6,1.6,0.45,0.3],[7.5,2.4,0.4,0.35]].forEach(([x,y,w,a])=>{ linea([[X(x),Y(y)],[X(x+w),Y(y)],[X(x+w),Y(y+a)],[X(x),Y(y+a)],[X(x),Y(y)]],3); g.fillStyle='rgba(255,255,255,.05)'; g.fillRect(X(x),Y(y+a),w*ESC,a*ESC); });
      [[3.6,3.25,1.5,0.4],[6.4,3.25,1.2,0.4]].forEach(([x,y,w,a])=>{ for(let j=0;j<6;j++){ g.fillStyle='#15181b'; g.fillRect(X(x),Y(y+a)+j*a*ESC/6,w*ESC,a*ESC/6*0.55); k.fillStyle='#303030'; k.fillRect(X(x),Y(y+a)+j*a*ESC/6,w*ESC,a*ESC/6*0.55); } });
      for(const y of [1.42,2.88]) for(let x=0;x<18;x+=0.22){ g.fillStyle='rgba(20,24,28,.5)'; g.fillRect(X(x),Y(y),2,2); }
      /* uso: polvo y barro en la panza, chorreo bajo juntas y registros, roce en los bordes de los paños claros, hollín junto a los motores */
      let q=g.createLinearGradient(0,Y(1.5),0,Y(0.3)); q.addColorStop(0,'rgba(58,48,34,0)'); q.addColorStop(1,'rgba(58,48,34,.55)'); g.fillStyle=q; g.fillRect(0,Y(1.5),AN,1.5*ESC);
      for(let i=0;i<170;i++){ const x=rnd()*19, y=[2.95,2.15,1.35,3.3][i&3], l=(0.12+rnd()*0.55)*ESC; q=g.createLinearGradient(0,Y(y),0,Y(y)+l); q.addColorStop(0,'rgba(30,26,20,.32)'); q.addColorStop(1,'rgba(30,26,20,0)'); g.fillStyle=q; g.fillRect(X(x),Y(y),1+rnd()*4,l); }
      for(let i=0;i<120;i++){ g.fillStyle=`rgba(${rnd()<0.5?'70,76,82':'205,208,204'},.5)`; g.fillRect(X(8.6+rnd()*9.6),Y(1.35)-rnd()*5-1,2+rnd()*14,1+rnd()*2.5); }
      q=g.createRadialGradient(X(-0.4),Y(3.4),10,X(-0.4),Y(3.4),260); q.addColorStop(0,'rgba(12,11,10,.6)'); q.addColorStop(1,'rgba(12,11,10,0)'); g.fillStyle=q; g.fillRect(0,0,360,YB);
      g.fillStyle='rgba(232,234,230,.85)'; g.font=`700 ${ESC*0.34|0}px "Barlow Condensed",Inter,sans-serif`; g.fillStyle='#3f464b'; g.fillRect(8,900,224,60); g.strokeStyle='rgba(18,22,26,.8)'; g.lineWidth=3; g.strokeRect(10,902,220,56); g.fillStyle='rgba(232,234,230,.85)'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('FO · T-07',120,932); /* placa de matrícula, aparte: la lámina es la misma para los dos costados y ahí saldría en espejo por uno */
      /* relieve de las juntas */
      const w2=AN/2, h2=AL/2, rg=r.getContext('2d'); rg.drawImage(h,0,0,w2,h2); const D=rg.getImageData(0,0,w2,h2), S=D.data, H=new Float32Array(w2*h2); for(let i=0;i<w2*h2;i++) H[i]=S[i*4]/255; for(let y=0;y<h2;y++) for(let x=0;x<w2;x++){ const i=y*w2+x, dx=(H[y*w2+Math.max(0,x-1)]-H[y*w2+Math.min(w2-1,x+1)])*1.3, dy=(H[Math.min(h2-1,y+1)*w2+x]-H[Math.max(0,y-1)*w2+x])*1.3, l=1/Math.sqrt(dx*dx+dy*dy+1); S[i*4]=(dx*l*0.5+0.5)*255; S[i*4+1]=(dy*l*0.5+0.5)*255; S[i*4+2]=(l*0.5+0.5)*255; } rg.putImageData(D,0,0);
      t.needsUpdate=tn.needsUpdate=true; }}; }

    const g=new T.Group(); g.name='transporte_federal'; const H=acum(), E=acum(), L=acum(), B=acum();
    /* ---- casco: anillos de ocho lados ---- */
    const EST=[[-0.45,2.6,.6,3.9,1.35,2.95,2.75,4.2],[6,2.7,.5,3.95,1.35,2.95,2.75,4.25],[12.5,2.6,.5,3.9,1.35,2.95,2.7,4.25],[15,2.2,.6,3.65,1.4,2.95,2.5,4.15],[17.2,1.75,.85,2.95,1.5,2.6,1.95,3.45],[18.9,1.25,1.1,2.1,1.6,2.15,1.45,2.6]];
    const an=e=>[[e[0],e[2],-e[1]],[e[0],e[4],-e[3]],[e[0],e[5],-e[3]],[e[0],e[7],-e[6]],[e[0],e[7],e[6]],[e[0],e[5],e[3]],[e[0],e[4],e[3]],[e[0],e[2],e[1]]];
    for(let i=0;i<EST.length-1;i++){ const A=an(EST[i]), B=an(EST[i+1]); for(let j=0;j<8;j++){ const j1=(j+1)%8, uv=j===3||j===7?uvPlanta:uvLado; H.fuera([(EST[i][0]+EST[i+1][0])/2,2.1,0],A[j],B[j],B[j1],A[j1],null,uv); } }
    { const F=an(EST[EST.length-1]), c=[18.95,1.8,0]; for(let j=0;j<8;j++){ const p=F[j], q=F[(j+1)%8]; H.fuera([10,1.8,0],p,q,c,c,null,uvLado); } } /* morro */
    for(const s of [1,-1]){ const xa=s>0?3.3:5.63, xb=s>0?5.63:3.3, z=s*3.957, uv=v=>[(8+224*Math.abs(v[0]-xa)/2.33)/AN,1-(v[1]>2.4?900:960)/AL]; H.quad([xa,2.17,z],[xb,2.17,z],[xb,2.79,z],[xa,2.79,z],null,uv); } /* matrícula */
    /* marco trasero: del anillo al hueco de la rampa */
    { const A=an(EST[0]), hueco=[[-HZ-.35,DK-.12],[-HZ-.35,2.55],[-HZ+.35,3.45],[HZ-.35,3.45],[HZ+.35,2.55],[HZ+.35,DK-.12]].map(([z,y])=>[-0.5,y,z]), R=[A[1],A[2],A[3],A[4],A[5],A[6]]; for(let j=0;j<5;j++) E.fuera([5,2,0],R[j],R[j+1],hueco[j+1],hueco[j],lin(COL.casco));
      E.fuera([5,2,0],A[0],A[1],hueco[0],[-0.5,DK-.12,-1],lin(COL.casco)); E.fuera([5,2,0],A[6],A[7],[-0.5,DK-.12,1],hueco[5],lin(COL.casco)); E.fuera([5,2,0],A[7],A[0],[-0.5,DK-.12,-1],[-0.5,DK-.12,1],lin(COL.casco));
      const B=hueco.map(p=>[0.35,p[1]-(p[1]>1?.1:0),p[2]*.95]); for(let j=0;j<5;j++) E.quad(hueco[j],hueco[j+1],B[j+1],B[j],lin(COL.oscuro)); }
    /* ---- cristales de la cabina, encajados en los paños altos de proa ---- */
    { const A=an(EST[3]), B=an(EST[4]), C=an(EST[5]), me=(p,q,k)=>p.map((v,i)=>v+(q[i]-v)*k), cr=lin(0x1c2a33), mk=lin(COL.oscuro); /* cuatro ventanas por paño */
      const vent=(a,b,c,d,n,du)=>{ { const u=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]), w=new T.Vector3(d[0]-a[0],d[1]-a[1],d[2]-a[2]); if(u.cross(w).dot(new T.Vector3(a[0]-14,a[1]-1.8,a[2]))<0){ [a,b]=[b,a]; [c,d]=[d,c]; } } for(let i=0;i<n;i++){ const k0=(i+.08)/n, k1=(i+.92)/n, p=me(a,b,k0), q=me(a,b,k1), r=me(d,c,k1), s=me(d,c,k0), f=(x,y,k)=>me(x,y,k), nor=new T.Vector3().crossVectors(new T.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]),new T.Vector3(s[0]-p[0],s[1]-p[1],s[2]-p[2])).normalize(), o=v=>[v[0]+nor.x*.02,v[1]+nor.y*.02,v[2]+nor.z*.02], Q=[f(p,s,.14),f(q,r,.14),f(q,r,.86),f(p,s,.86)].map(o); E.quad(Q[0],Q[1],Q[2],Q[3],cr); if(du){ const w=Q.map((v,j)=>me(v,Q[(j+2)%4],.12)).map(v=>[v[0]+nor.x*.01,v[1]+nor.y*.01-.0,v[2]+nor.z*.01]); L.quad(w[0],w[1],me(w[1],w[2],.35),me(w[0],w[3],.35),lin(LUZ.cabina).map(v=>v*.35)); } } };
      vent(A[2],B[2],B[3],A[3],2,1); vent(B[5],A[5],A[4],B[4],2,1); vent(B[3],C[3],C[4],B[4],1,0); vent(B[2],C[2],C[3],B[3],1,1); vent(C[5],B[5],B[4],C[4],1,1); }
    /* ---- góndolas de motor, altas y a popa ---- */
    [-1,1].forEach(s=>{ const oc=(x,r,ry)=>[...Array(8)].map((_,i)=>{ const a=(i+.5)/8*Math.PI*2; return [x,3.75+Math.sin(a)*ry,s*4.75+Math.cos(a)*r]; }), R=[[-1.5,.82,.78,COL.oscuro],[-0.7,1.12,1.05,COL.casco],[0.2,1.25,1.2,COL.claro],[2.1,1.25,1.2,COL.azul],[2.9,1.25,1.2,COL.casco],[3.5,1.18,1.12,COL.casco]];
      for(let i=0;i<R.length-1;i++){ const A=oc(...R[i].slice(0,3)), B=oc(...R[i+1].slice(0,3)); for(let j=0;j<8;j++) E.fuera([(R[i][0]+R[i+1][0])/2,3.75,s*4.75],A[(j+1)%8],B[(j+1)%8],B[j],A[j],lin(R[i][3])); }
      const F=oc(3.5,1.18,1.12), I=oc(3.5,1.0,.94), K=oc(3.05,.96,.9); for(let j=0;j<8;j++){ const n=(j+1)%8; const o=[0,3.75,s*4.75], k=[3.05,3.75,s*4.75]; E.fuera(o,F[n],I[n],I[j],F[j],lin(COL.acero)); E.fuera([9,3.75,s*4.75],I[j],I[n],K[n],K[j],lin(COL.goma)); E.fuera(o,K[n],K[j],k,k,lin(0x0b0c0e)); }
      for(let j=-3;j<=3;j++) E.caja(.3,.05,1.86-Math.abs(j)*.12,COL.mamp,3.22,3.75+j*.25,s*4.75,0,0,.5); /* lamas de la toma de aire */
      const b=oc(-1.5,.82,.78), d=oc(-1.0,.6,.56); for(let j=0;j<8;j++){ const n=(j+1)%8; const k=[-1.0,3.75,s*4.75]; E.fuera([6,3.75,s*4.75],b[j],d[j],d[n],b[n],lin(0x4a3c34)); E.fuera([6,3.75,s*4.75],d[j],d[n],k,k,lin(0x120d0b)); } /* tobera, apagada */
      E.caja(2.6,.7,1.5,COL.casco,1.1,3.35,s*3.6); E.caja(1.4,.12,1.7,COL.oscuro,1.1,3.0,s*3.7);
      [[-0.3,4.55,.35],[0.9,2.6,.2]].forEach(([x,y,w])=>L.caja(w,.1,.06,LUZ.ambar,x,y,s*5.6)); 
      /* patas: brazo, amortiguador y zapata */
      [2.6,13.2].forEach(x=>{ E.caja(1.5,.12,1.0,COL.oscuro,x,.06,s*3.35); E.caja(1.0,.16,.7,COL.mamp,x,.19,s*3.35); E.caja(.34,1.05,.3,COL.acero,x-.22,.68,s*3.15,s*-.3,0,.12); E.cil(.09,.09,1.0,COL.acero,x+.25,.65,s*3.1,s*-.35,0,-.12); E.caja(.9,.45,.7,COL.casco,x,1.12,s*2.95); });
      L.caja(.5,.1,.05,LUZ.ambar,14.4,2.72,s*3.79); L.caja(.36,.1,.05,LUZ.ambar,15.2,1.52,s*3.62); L.caja(.3,.06,.3,LUZ.foco,7,.47,s*1.6); L.caja(.08,.16,.5,LUZ.foco,18.93,1.5,s*.95);
      L.caja(.05,.11,.5,LUZ.ambar,-.56,3.75,s*1.5); L.caja(.05,.2,.14,LUZ.ambar,-.56,2.75,s*3.3);
      B.cil(.07,.07,.55,COL.acero,0,-.275,s*2.2); B.cil(.045,.045,1,0xc8ced2,0,-.5,s*2.2); /* pistones de la rampa: del marco a media rampa, de largo 1; bajada() los estira y los gira */ });
    E.caja(7.5,.22,1.5,COL.casco,5.4,4.34,0); E.caja(3,.18,.9,COL.oscuro,5.6,4.5,0); E.caja(1.4,.35,1.1,COL.casco,9.6,4.42,0); E.cil(.03,.04,1.5,COL.oscuro,9.3,5.2,.2); E.cil(.025,.03,1.0,COL.oscuro,9.8,5.0,-.25); L.caja(.12,.12,.12,LUZ.ambar,9.6,4.66,.35); E.caja(1.8,.3,2.2,COL.casco,13.6,4.3,0);
    /* ---- bodega: cubierta, costados, techo a dos aguas, costillas, luces, asientos y mamparo ---- */
    { const x0=-.35, x1=LB, W=3.0, yp=2.65, yt=3.62, wt=1.75, su=lin(COL.suelo), pa=lin(COL.pared), te=lin(COL.mamp);
      E.quad([x0,DK,W],[x1,DK,W],[x1,DK,-W],[x0,DK,-W],su); [-1,1].forEach(s=>{ const f=(a,b,c,d,k)=>s>0?E.quad(a,b,c,d,k):E.quad(d,c,b,a,k); f([x1,DK,s*W],[x0,DK,s*W],[x0,yp,s*W],[x1,yp,s*W],pa); f([x1,yp,s*W],[x0,yp,s*W],[x0,yt,s*wt],[x1,yt,s*wt],te); }); E.quad([x0,yt,-wt],[x1,yt,-wt],[x1,yt,wt],[x0,yt,wt],te);
      for(let x=.1;x<x1;x+=1.1){ E.caja(1.0,.012,1.62,0x3f474d,x+.5,DK+.006,0); for(let k=-3;k<=3;k++) E.caja(.9,.006,.025,0x565f66,x+.5,DK+.014,k*.22); } [-1,1].forEach(s=>E.caja(x1-.2,.008,.07,0xaeb2ae,x1/2,DK+.006,s*.95));
      for(let x=.5;x<x1;x+=1.65) [-1,1].forEach(s=>{ E.caja(.2,yp-DK+.05,.2,COL.acero,x,(yp+DK)/2,s*(W-.1)); const dx=wt-W, dy=yt-yp, l=Math.hypot(dx,dy); E.caja(.2,l+.1,.2,COL.acero,x,(yp+yt)/2-.07,s*((W+wt)/2-.07),s*-Math.atan2(W-wt,dy)); E.caja(.2,.16,wt+.05,COL.acero,x,yt-.08,s*wt/2); E.caja(.05,.5,.12,COL.mamp,x+.82,2.2,s*(W-.03));
        L.caja(.5,.04,.2,LUZ.blanca,x+.82,3.16,s*2.32,s*.92); }); /* luminarias en el quiebro del techo */
      for(let x=1.3;x<x1;x+=1.65) L.caja(.62,.03,.34,LUZ.blanca,x+.02,yt-.02,0);
      [-1,1].forEach(s=>{ E.caja(x1-1.2,.08,.12,COL.acero,x1/2+.3,2.42,s*(W-.28)); E.caja(x1-1.2,.1,.5,COL.mamp,x1/2+.3,DK+.2,s*2.68); });
      /* mamparo con puerta doble, registros y dos pantallas */
      E.caja(.16,yt-DK,W*2,COL.pared,x1+.08,(yt+DK)/2,0); E.caja(.1,2.3,1.9,COL.mamp,x1-.02,DK+1.15,0); [-1,1].forEach(s=>{ E.caja(.06,2.12,.84,COL.acero,x1-.09,DK+1.08,s*.44); E.caja(.03,.5,.4,COL.mamp,x1-.13,DK+1.5,s*.44); E.caja(.03,.5,.4,COL.mamp,x1-.13,DK+.6,s*.44); E.caja(.08,.42,.62,COL.oscuro,x1-.05,DK+1.45,s*1.6); L.caja(.02,.3,.5,LUZ.pantalla,x1-.1,DK+1.45,s*1.6); E.caja(.08,.5,.5,COL.mamp,x1-.05,DK+.6,s*1.6); }); L.caja(.04,.07,.7,LUZ.blanca,x1-.08,DK+2.42,0); L.caja(.03,.08,.08,LUZ.ambar,x1-.1,DK+1.1,1.08); }
    const asientos=[]; const silla=(x,z,s)=>{ asientos.push([x,z,s]); /* s: hacia dónde mira en z */ const b=(sx,sy,sz,h,dx,y,dz,rx)=>E.caja(sx,sy,sz,h,x+dx,DK+y,z+s*dz,rx||0);
      b(.5,.1,.5,COL.asiento,0,.42,.02); b(.52,.05,.52,COL.mamp,0,.35,.02); b(.48,.72,.1,COL.asiento,0,.85,-.27,s*-.08); b(.34,.2,.12,COL.asiento,0,1.33,-.31); b(.2,.35,.2,COL.mamp,0,.16,-.1); [-1,1].forEach(k=>{ b(.05,.05,.4,COL.acero,k*.27,.62,-.02); b(.05,.3,.05,COL.acero,k*.27,.5,.14); b(.045,.62,.02,COL.cincha,k*.11,.9,-.205,s*-.08); }); b(.3,.045,.02,COL.cincha,0,.62,-.19); b(.09,.08,.03,COL.acero,0,.64,-.18); };
    for(let x=1.4;x<12;x+=1.1) [[-2.65,1],[2.65,-1]].forEach(([z,s])=>silla(x,z,s));
    /* asiento de mando, solo, de cara a la rampa */
    E.caja(.6,.1,.6,COL.asiento,12.3,DK+.42,0); E.caja(.5,.3,.5,COL.mamp,12.3,DK+.18,0); E.caja(.1,.85,.6,COL.asiento,12.62,DK+.88,0,0,0,-.08); E.caja(.12,.22,.4,COL.asiento,12.68,DK+1.42,0); [-1,1].forEach(k=>E.caja(.45,.05,.07,COL.acero,12.32,DK+.66,k*.33));
    const mC=new T.MeshStandardMaterial({map:TEX.map,normalMap:TEX.normal,metalness:.35,roughness:.55}), mE=new T.MeshStandardMaterial({vertexColors:true,metalness:.35,roughness:.6}), mL=new T.MeshBasicMaterial({vertexColors:true}); mL.toneMapped=false;
    const luces=L.malla(mL,'federal_luces'); luces.castShadow=false; const casco=H.malla(mC,'federal_casco'); casco.onBeforeRender=()=>{ if(TEX.pinta) TEX.pinta(); }; g.add(casco,E.malla(mE,'federal_estructura'),luces);
    /* ---- rampa: bisagra en el umbral ---- */
    const rampa=new T.Group(); rampa.position.set(0,DK,0); g.add(rampa); const RE=acum(), RLz=acum(); RE.caja(RL,.12,HZ*2,COL.suelo,-RL/2,-.06,0); for(let i=0;i<4;i++) for(let j=-1;j<=1;j++){ RE.caja(.68,.012,1.12,0x4a5259,-.42-i*.76,.006,j*1.2); for(let k=-2;k<=2;k++) RE.caja(.62,.008,.03,0x6a737a,-.42-i*.76,.014,j*1.2+k*.2); }
    [-1,1].forEach(s=>{ RE.caja(RL,.2,.22,COL.casco,-RL/2,.02,s*(HZ-.05)); for(let i=0;i<4;i++) RLz.caja(.2,.02,.1,LUZ.ambar,-.45-i*.75,.13,s*(HZ-.05)); }); RE.caja(.12,.05,HZ*2,COL.acero,-RL+.05,.0,0);
    const rl=RLz.malla(mL,'federal_luces'); rl.castShadow=false; rampa.add(RE.malla(mE,'federal_estructura'),rl);
    const BAJA=Math.asin(DK/RL), brazos=B.malla(mE.material,'pistones'), bajada=v=>{ const r=rampa.rotation.z=BAJA+(-Math.PI/2-BAJA)*v, dx=-1.7*Math.cos(r)+.42, dy=DK-1.7*Math.sin(r)-2.75; brazos.scale.y=Math.hypot(dx,dy); brazos.rotation.z=Math.atan2(dx,-dy); }; brazos.position.set(-.42,2.75,0); brazos.userData.vivo=true; g.add(brazos); bajada(0);
    return {g,rampa,bajada,rampaLargo:RL,asientos,casco:mC,estructura:mE}; };
})();
