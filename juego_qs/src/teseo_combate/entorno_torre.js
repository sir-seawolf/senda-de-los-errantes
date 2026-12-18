/* entorno_torre.js — Oasis alrededor de la torre (caps. 12–13): que se vea grande y que se pierda.
   Torres de contenedores apiladas entre 25 y 80 m que bajan hasta la bruma, con ventanas encendidas, neones, pasarelas
   entre ellas y puentes hasta nuestra plataforma; plataformas más abajo con puestos iluminados; y fachadas de hormigón
   con ventanales para las torres lejanas. Texturas CC0 de Poly Haven que ya están en img/tex (ver img/tex/LEEME.md).
   Usa window.SENDA.torre (interno de torre.html, no es contrato). Para usarlo fuera del asedio, basta con
   <script src="entorno_torre.js"></script> después del script principal de torre.html. Se monta una sola vez. */
(function(){
  'use strict';
  function montar(){
    const T=window.SENDA&&window.SENDA.torre; if(!T||T.__entorno) return false; T.__entorno=true;
    const {THREE,grp,PL,TOWERS}=T, V3=THREE.Vector3;
    let SEED=1301; const rnd=()=>{ SEED=(SEED*16807)%2147483647; return (SEED-1)/2147483646; }; // determinista: la misma ciudad siempre
    const TXL=new THREE.TextureLoader();
    const tx=(n,r,lin)=>{ const t=TXL.load('img/tex/'+n+'.jpg'); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(r[0],r[1]); if(!lin) t.encoding=THREE.sRGBEncoding; t.anisotropy=4; return t; };
    const lienzo=(w,h,f)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; f(c.getContext('2d'),w,h); const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; return t; };
    const G=new THREE.Group(); G.name='entorno_torre'; grp.add(G);
    const CX=(PL.x0+PL.x1)/2, CZ=(PL.z0+PL.z1)/2;
    // ---------- dónde no poner nada: la plataforma, las torres que ya hay y el pasillo de los cables de escape del asedio ----------
    const pick=sg=>{ let b=null, bd=1e9; TOWERS.forEach(t=>{ if(sg*t[0]<40) return; const d=Math.hypot(t[0],t[1]-8); if(d<bd){ bd=d; b=t; } }); return b; };
    const CORR=[pick(1),pick(-1)].filter(Boolean).map(t=>[0,8,t[0],t[1]]);
    const distSeg=(x,z,s)=>{ const [ax,az,bx,bz]=s, dx=bx-ax, dz=bz-az, L=dx*dx+dz*dz, u=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/L)); return Math.hypot(x-ax-dx*u,z-az-dz*u); };
    const OCUP=[];
    const libre=(x0,z0,x1,z1,m)=>{ if(x1>PL.x0-m-6&&x0<PL.x1+m+6&&z1>PL.z0-m-6&&z0<PL.z1+m+6) return false;
      for(const t of TOWERS) if(x1>t[0]-t[2]/2-m&&x0<t[0]+t[2]/2+m&&z1>t[1]-t[3]/2-m&&z0<t[1]+t[3]/2+m) return false;
      for(const o of OCUP) if(x1>o[0]-m&&x0<o[2]+m&&z1>o[1]-m&&z0<o[3]+m) return false;
      const cx=(x0+x1)/2, cz=(z0+z1)/2, r=Math.hypot(x1-x0,z1-z0)/2; for(const s of CORR) if(distSeg(cx,cz,s)<r+7) return false; return true; };
    // ---------- contenedores: un solo InstancedMesh con color por instancia (r128 lo admite) ----------
    const CL=6.1, CH=2.6, CW=2.44, MAXC=2600;
    const matC=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.55,metalness:0.5,map:tx('container_side_diff',[1,1]),normalMap:tx('container_side_nor',[1,1],1)});
    const IC=new THREE.InstancedMesh(new THREE.BoxGeometry(CL,CH,CW),matC,MAXC); IC.name='contenedores'; G.add(IC);
    const PALETA=[0x9a4030,0x2e6474,0x3e7250,0x8a7640,0x74404e,0x30405e,0x8a8a84,0xb06a2a];
    const VEN=[], NEON=[], LUZ=[], PAS=[]; let nC=0; const M4=new THREE.Matrix4(), Q=new THREE.Quaternion(), E=new THREE.Euler(), UNO=new V3(1,1,1), col=new THREE.Color();
    const pon=(x,y,z,ry,c)=>{ if(nC>=MAXC) return; E.set(0,ry,0); Q.setFromEuler(E); M4.compose(new V3(x,y,z),Q,UNO); IC.setMatrixAt(nC,M4); col.setHex(c).multiplyScalar(0.75+rnd()*0.35); IC.setColorAt(nC,col); nC++; };
    const PILAS=[];
    for(let intento=0;intento<400&&PILAS.length<30;intento++){
      const a=rnd()*Math.PI*2, d=26+rnd()*56, cx=CX+Math.cos(a)*d*1.15, cz=CZ+Math.sin(a)*d;
      const gira=rnd()<0.5, nx=2+(rnd()*3|0), nz=1+(rnd()*3|0); // contenedores a lo largo y en fondo
      const ex=(gira?CW*nz:CL*nx)/2+0.3, ez=(gira?CL*nx:CW*nz)/2+0.3;
      if(!libre(cx-ex,cz-ez,cx+ex,cz+ez,3)) continue;
      OCUP.push([cx-ex,cz-ez,cx+ex,cz+ez]);
      const cerca=d<45, base=-34-rnd()*10, niveles=Math.round((cerca?8:10)+rnd()*(cerca?9:16)); // desde la bruma de abajo
      const c0=PALETA[(rnd()*PALETA.length)|0]; const P={cx,cz,ex,ez,top:base+niveles*CH,base,gira};
      for(let k=0;k<niveles;k++){ const y=base+k*CH+CH/2, salto=rnd()<0.18; // algún nivel desplazado: pilas desordenadas
        for(let i=0;i<nx;i++) for(let j=0;j<nz;j++){ if(k===niveles-1&&rnd()<0.35) continue; // la cima, a medio llenar
          const u=(i-(nx-1)/2)*(CL+0.15)+(salto?0.8:0), v=(j-(nz-1)/2)*(CW+0.1);
          const x=gira?cx+v:cx+u, z=gira?cz+u:cz+v; const c=rnd()<0.55?c0:PALETA[(rnd()*PALETA.length)|0]; pon(x,y,z,gira?Math.PI/2:0,c);
          // ventana encendida o puerta con luz en la cara que mira a la torre (de vez en cuando también en la otra)
          if(y>-22&&rnd()<0.34){ const hacia=Math.sign((gira?(CX-cx):(CZ-cz))||1)*(rnd()<0.75?1:-1);
            const fx=gira?x+hacia*(CW/2+0.02):x+(rnd()-0.5)*3, fz=gira?z+(rnd()-0.5)*3:z+hacia*(CW/2+0.02);
            VEN.push({x:fx,y:y+0.2,z:fz,ry:gira?(hacia>0?Math.PI/2:-Math.PI/2):(hacia>0?0:Math.PI),c:rnd()<0.8?[0xffc880,0xffb060,0xf6dcb4][(rnd()*3)|0]:[0x9fe0ff,0xff7ab8,0x7dff9a][(rnd()*3)|0]}); } } }
      if(rnd()<0.6) NEON.push({P,y:base+niveles*CH*(0.55+rnd()*0.4)});
      LUZ.push({x:cx,y:P.top+0.4,z:cz,roja:true}); // baliza en lo alto
      PILAS.push(P); }
    IC.count=nC; IC.instanceMatrix.needsUpdate=true; if(IC.instanceColor) IC.instanceColor.needsUpdate=true;
    // ventanas: planos emisivos instanciados
    { const mv=new THREE.MeshBasicMaterial({color:0xffffff,fog:true}); mv.toneMapped=false; const IV=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1,0.8),mv,Math.max(1,VEN.length)); IV.name='ventanas';
      VEN.forEach((w,i)=>{ E.set(0,w.ry,0); Q.setFromEuler(E); M4.compose(new V3(w.x,w.y,w.z),Q,UNO); IV.setMatrixAt(i,M4); col.setHex(w.c).multiplyScalar(0.6+rnd()*0.5); IV.setColorAt(i,col); });
      IV.count=VEN.length; G.add(IV); }
    // neones: carteles verticales en el costado de algunas pilas
    { const TXT=[['NOODLES','#ff5ab4'],['PIEZAS','#5fe0ff'],['24H','#ffd25a'],['CLÍNICA','#7dff9a'],['CHATARRA','#ff7a3a'],['HOSTAL','#bfe0f0'],['PORTALES','#c08aff'],['AGUA','#5fe0ff'],['MORT','#ff3a3a'],['RAMEN','#ffd25a']];
      const cache={}; const tex=(t,c)=>cache[t]||(cache[t]=lienzo(64,256,(g,w,h)=>{ g.fillStyle='#07060b'; g.fillRect(0,0,w,h); g.strokeStyle=c; g.lineWidth=3; g.strokeRect(4,4,w-8,h-8); g.fillStyle=c; g.shadowColor=c; g.shadowBlur=8;
        g.font='700 30px "Barlow Condensed",Inter,sans-serif'; g.textAlign='center'; g.textBaseline='middle'; const L=[...t]; L.forEach((ch,i)=>g.fillText(ch,w/2,h/2+(i-(L.length-1)/2)*Math.min(30,(h-24)/L.length))); }));
      NEON.forEach(n=>{ const [t,c]=TXT[(rnd()*TXT.length)|0], P=n.P; const lado=rnd()<0.5?1:-1, m=new THREE.MeshBasicMaterial({map:tex(t,c),fog:true}); m.toneMapped=false;
        const p=new THREE.Mesh(new THREE.PlaneGeometry(2.2,8.5),m); const hx=CX-P.cx, hz=CZ-P.cz; // en la cara que mira a la torre
        if(Math.abs(hx)>Math.abs(hz)){ p.position.set(P.cx+Math.sign(hx)*(P.ex+0.05),n.y,P.cz+lado*P.ez*0.4); p.rotation.y=Math.sign(hx)>0?Math.PI/2:-Math.PI/2; }
        else { p.position.set(P.cx+lado*P.ex*0.4,n.y,P.cz+Math.sign(hz)*(P.ez+0.05)); p.rotation.y=Math.sign(hz)>0?0:Math.PI; }
        G.add(p); }); }
    // ---------- pasarelas entre pilas vecinas y puentes hasta nuestra plataforma ----------
    const matP=new THREE.MeshStandardMaterial({color:0xb0a8a0,roughness:0.6,metalness:0.55,map:tx('metal_grate_rusty_diff',[6,1]),normalMap:tx('metal_grate_rusty_nor',[6,1],1)});
    const matR=new THREE.MeshStandardMaterial({color:0x3a3a3e,roughness:0.6,metalness:0.5});
    const pasarela=(a,b,ancho)=>{ const d=new V3().subVectors(b,a), L=d.length(); if(L<2) return; const g=new THREE.Group(); g.position.copy(a).addScaledVector(d,0.5); g.lookAt(b); G.add(g);
      const s=new THREE.Mesh(new THREE.BoxGeometry(ancho,0.12,L),matP); g.add(s); s.material.map.repeat.set(1,L/3);
      [1,-1].forEach(k=>{ const r=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.05,L),matR); r.position.set(k*ancho/2,1.05,0); g.add(r); for(let z=-L/2;z<=L/2;z+=2){ const p=new THREE.Mesh(new THREE.BoxGeometry(0.04,1.05,0.04),matR); p.position.set(k*ancho/2,0.52,z); g.add(p); } });
      for(let u=3;u<L;u+=7){ const q=a.clone().lerp(b,u/L); LUZ.push({x:q.x,y:q.y+1.6,z:q.z,calida:true}); } PAS.push(g); };
    const borde=(P,hx,hz,y)=>new V3(P.cx+(Math.abs(hx)>Math.abs(hz)?Math.sign(hx)*P.ex:0),y,P.cz+(Math.abs(hx)>Math.abs(hz)?0:Math.sign(hz)*P.ez));
    for(let i=0;i<PILAS.length;i++) for(let j=i+1;j<PILAS.length;j++){ const A=PILAS[i], B=PILAS[j], d=Math.hypot(A.cx-B.cx,A.cz-B.cz); if(d>34||rnd()<0.45) continue;
      const y=Math.min(A.top,B.top)-CH*(2+(rnd()*5|0)); if(y<-20) continue; pasarela(borde(A,B.cx-A.cx,B.cz-A.cz,y),borde(B,A.cx-B.cx,A.cz-B.cz,y),1.6); }
    { const cand=PILAS.filter(P=>P.top>2).map(P=>({P,d:Math.hypot(P.cx-CX,P.cz-CZ)})).sort((a,b)=>a.d-b.d).slice(0,3); // puentes al nivel de la plataforma
      cand.forEach(({P})=>{ const hx=P.cx-CX, hz=P.cz-CZ; let a; if(Math.abs(hx)/(PL.x1-PL.x0)>Math.abs(hz)/(PL.z1-PL.z0)) a=new V3(hx>0?PL.x1:PL.x0,-0.08,Math.max(PL.z0+3,Math.min(PL.z1-3,P.cz))); else a=new V3(Math.max(PL.x0+3,Math.min(PL.x1-3,P.cx)),-0.08,hz>0?PL.z1:PL.z0);
        pasarela(a,borde(P,CX-P.cx,CZ-P.cz,-0.08),2.2); }); }
    // ---------- plataformas más abajo, con puestos iluminados: la vida sigue por debajo ----------
    { const matS=new THREE.MeshStandardMaterial({color:0x9a948e,roughness:0.65,metalness:0.5,map:tx('metal_plate_diff',[6,4]),normalMap:tx('metal_plate_nor',[6,4],1)});
      const matK=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.8,metalness:0.2,map:tx('corrugated_iron_02_diff',[2,1]),normalMap:tx('corrugated_iron_02_nor',[2,1],1)});
      const tela=[0xd84a3a,0x3a8ad8,0xe8b040,0x40a870,0xc860c0].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:0.9,side:THREE.DoubleSide}));
      let n=0; for(let intento=0;intento<200&&n<7;intento++){ const a=rnd()*Math.PI*2, d=30+rnd()*45, cx=CX+Math.cos(a)*d*1.1, cz=CZ+Math.sin(a)*d, w=14+rnd()*12, h=10+rnd()*8;
        if(!libre(cx-w/2,cz-h/2,cx+w/2,cz+h/2,2)) continue; OCUP.push([cx-w/2,cz-h/2,cx+w/2,cz+h/2]); n++;
        const y=-6-rnd()*20, g=new THREE.Group(); g.position.set(cx,y,cz); G.add(g);
        const s=new THREE.Mesh(new THREE.BoxGeometry(w,0.4,h),matS); s.position.y=-0.2; g.add(s);
        for(let k=0;k<4;k++){ const p=new THREE.Mesh(new THREE.BoxGeometry(0.5,40,0.5),matR); p.position.set((k&1?1:-1)*(w/2-0.5),-20.4,(k&2?1:-1)*(h/2-0.5)); g.add(p); } // pilares hacia la bruma
        const nk=3+(rnd()*4|0); for(let k=0;k<nk;k++){ const kx=-w/2+2+rnd()*(w-4), kz=-h/2+2+rnd()*(h-4), kw=2+rnd()*1.5;
          const caseta=new THREE.Mesh(new THREE.BoxGeometry(kw,2.2,1.8),matK); caseta.position.set(kx,1.1,kz); g.add(caseta);
          const toldo=new THREE.Mesh(new THREE.PlaneGeometry(kw+0.6,1.4),tela[(rnd()*tela.length)|0]); toldo.position.set(kx,2.3,kz+1.4); toldo.rotation.x=-1.1; g.add(toldo);
          const lc=[0xffc070,0x9fe0ff,0xff8ac0,0x7dff9a][(rnd()*4)|0], fr=new THREE.Mesh(new THREE.PlaneGeometry(kw*0.8,0.9),new THREE.MeshBasicMaterial({color:lc,fog:true})); fr.material.toneMapped=false; fr.position.set(kx,1.2,kz+0.91); g.add(fr);
          LUZ.push({x:cx+kx,y:y+2.6,z:cz+kz+1.6,calida:true}); }
        for(let k=0;k<10;k++) LUZ.push({x:cx-w/2+k*w/9,y:y+3.4+Math.sin(k)*0.3,z:cz+(rnd()-0.5)*h*0.8,calida:true}); } } // guirnaldas
    // ---------- luces: balizas rojas que parpadean y bombillas cálidas (un solo InstancedMesh por tipo) ----------
    const balizas=[]; { const geo=new THREE.SphereGeometry(0.22,6,4);
      const mc=new THREE.MeshBasicMaterial({color:0xffc070,fog:true}); mc.toneMapped=false; const cal=LUZ.filter(l=>!l.roja), IL=new THREE.InstancedMesh(geo,mc,Math.max(1,cal.length));
      cal.forEach((l,i)=>{ const p=l.pos||new V3(l.x,l.y,l.z); M4.compose(p,Q.identity(),new V3(0.8,0.8,0.8)); IL.setMatrixAt(i,M4); }); IL.count=cal.length; G.add(IL);
      LUZ.filter(l=>l.roja).forEach(l=>{ const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0xff2a1a,fog:true})); m.material.toneMapped=false; m.position.set(l.x,l.y,l.z); m.userData.fase=rnd()*6; G.add(m); balizas.push(m); }); }
    // ---------- fachadas: hormigón con ventanales para las torres lejanas de torre.html ----------
    { const img=new Image(); img.onload=()=>{
        const VENT=[]; let s2=77; const r2=()=>{ s2=(s2*16807)%2147483647; return (s2-1)/2147483646; };
        for(let fl=0;fl<2;fl++) for(let k=0;k<4;k++){ const r=r2(); VENT.push([k*64+6,fl*128+26,52,84,r<0.62?null:r<0.9?['#f0c890','#e0b070','#f6dcb4'][k%3]:r<0.96?'#c8e4f4':'#e890cc',r2()<0.4?r2()*0.6:0]); }
        const mapa=lienzo(256,256,(g,w,h)=>{ g.drawImage(img,0,0,w,h); g.fillStyle='rgba(40,36,44,.45)'; g.fillRect(0,0,w,h); // hormigón, algo apagado por la noche
          g.fillStyle='rgba(20,18,22,.7)'; g.fillRect(0,0,w,14); g.fillRect(0,128,w,14); // forjados
          VENT.forEach(([x,y,ww,hh,c,bl])=>{ g.fillStyle='#141318'; g.fillRect(x-3,y-3,ww+6,hh+6); // marco
            if(c){ g.fillStyle=c; g.fillRect(x,y,ww,hh); if(bl){ g.fillStyle='rgba(60,46,36,.9)'; g.fillRect(x,y,ww,hh*bl); } }
            else { const gr=g.createLinearGradient(x,y,x+ww,y+hh); gr.addColorStop(0,'#24303c'); gr.addColorStop(0.5,'#161d26'); gr.addColorStop(1,'#2a3846'); g.fillStyle=gr; g.fillRect(x,y,ww,hh); }
            g.fillStyle='#0e0d12'; g.fillRect(x+ww/2-1,y,2,hh); g.fillRect(x,y+hh*0.62,ww,2); // montantes
            g.fillStyle='rgba(30,28,32,.85)'; g.fillRect(x-4,y+hh+3,ww+8,5); }); }); // alféizar
        const emis=lienzo(256,256,(g,w,h)=>{ g.fillStyle='#000'; g.fillRect(0,0,w,h); VENT.forEach(([x,y,ww,hh,c,bl])=>{ if(!c) return; g.fillStyle=c; g.globalAlpha=0.85; g.fillRect(x,y+hh*bl,ww,hh*(1-bl)); }); });
        const nor=tx('concrete_wall_008_nor',[1,1],1);
        grp.traverse(o=>{ const m=o.material; if(!o.isMesh||!m||!m.userData||!m.userData.envK||!m.emissiveMap||!m.map) return; // las fachadas de TOWERS en torre.html
          const r=m.map.repeat.clone(); const a=mapa.clone(), e=emis.clone(), n=nor.clone(); [a,e,n].forEach(t=>{ t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.copy(r); t.needsUpdate=true; });
          m.map=a; m.emissiveMap=e; m.normalMap=n; m.roughnessMap=null; m.metalnessMap=null; m.roughness=0.85; m.metalness=0.15; m.needsUpdate=true; }); };
      img.src='img/tex/concrete_wall_008_diff.jpg'; }
    // ---------- vida: parpadeo de balizas ----------
    let t=0; (T.HOOKS||[]).push(dt=>{ t+=dt; for(const b of balizas) b.visible=Math.sin(t*2.2+b.userData.fase)>-0.2; });
    window.SENDA_ENTORNO_TORRE={ grupo:G, contenedores:nC, pilas:PILAS.length, ventanas:VEN.length };
    return true;
  }
  if(!montar()){ let n=0; const iv=setInterval(()=>{ if(montar()||++n>100) clearInterval(iv); },100); }
})();
