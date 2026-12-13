function ctex(w,h,draw,rep){ const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h); const t=new THREE.CanvasTexture(c); if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;} t.anisotropy=8; return t; }
let SEED=7; const rnd=()=>{ SEED=(SEED*16807)%2147483647; return SEED/2147483647; };
function speckle(g,w,h,amp){ const im=g.getImageData(0,0,w,h), d=im.data; for(let i=0;i<d.length;i+=4){ const n=(rnd()-0.5)*amp; d[i]+=n; d[i+1]+=n; d[i+2]+=n; } g.putImageData(im,0,0); }
const FL=[0,4.5,9,13.5,18,22.5,27,31.5,36], CHR=3.2, HH=22, R0=0.28, XL=56, ZC=26, ZR=28.5, ZB=36, NL=FL.length, PW=5;
const OFF=l=>l>=PW;
let fang=null, eth=-2.75, eph=0.12, er=360; const extL=new THREE.DirectionalLight(0xffe6c8,1.1); extL.position.set(-300,260,-200); const extF=new THREE.DirectionalLight(0x9fc4ff,0.45); extF.position.set(300,-100,300); extL.visible=extF.visible=false; scene.add(extL,extF);
const texFang=ctex(1024,256,(g,w,h)=>{ SEED=303; g.fillStyle='#b9b4a2'; g.fillRect(0,0,w,h); speckle(g,w,h,20);
  for(let i=0;i<260;i++){ const x=rnd()*w,y=rnd()*h,a=10+rnd()*70,b=6+rnd()*30, c=rnd(); g.fillStyle=c<0.25?'rgba(60,55,45,.35)':c<0.4?'rgba(140,90,50,.35)':'rgba(255,255,255,.08)'; g.fillRect(x,y,a,b); g.strokeStyle='rgba(30,30,30,.35)'; g.strokeRect(x,y,a,b); }
  for(let i=0;i<w;i+=64){ g.fillStyle='rgba(30,30,30,.4)'; g.fillRect(i,0,2,h); }
  for(let i=0;i<120;i++){ const x=rnd()*w,y=h*0.35+rnd()*h*0.3; g.fillStyle=rnd()<0.18?'#ffd38a':'#2a2e33'; g.fillRect(x,y,4,3); } },true);
texFang.repeat.set(10,3);
function buildFang(){ fang=new THREE.Group();
  // EP-7 en vertical: corona ancha arriba (los nueve niveles y el hangar) y el colmillo que se estrecha hacia abajo, con una ligera curva
  const TOP=48, TIP=-255, RC=50, OV=0.82, bx=y=>y>=0?0:30*Math.pow(-y/(-TIP),2.2);
  const rad=y=>{ if(y>TOP) return Math.sqrt(Math.max(0,1-Math.pow((y-TOP)/12,2)))*RC*0.96+ (y<TOP+11?0:0);
    if(y>=0) return RC*(1+0.04*Math.sin(Math.PI*y/TOP));
    if(y>-6) return RC+3.5*Math.sin(Math.PI*(-y)/6); // reborde bajo la corona
    const s=(y-TIP)/(-TIP); return Math.max(0.4,RC*0.96*Math.pow(s,0.62)); };
  const YS=[]; for(let y=TOP+12;y>TOP;y-=1.5) YS.push(y); for(let y=TOP;y>=-6;y-=2) YS.push(y); for(let y=-8;y>TIP;y-=6) YS.push(y); YS.push(TIP);
  const Mr=64, pos=[], uv=[], idx=[];
  YS.forEach((y,i)=>{ const r=rad(y), cx=bx(y); for(let j=0;j<=Mr;j++){ const a=j/Mr*Math.PI*2, k=1+0.035*Math.sin(a*5)*(y<0?1:0); pos.push(cx+Math.sin(a)*r*k,y,Math.cos(a)*r*OV*k); uv.push(j/Mr,(y-TIP)/(TOP+12-TIP)); } });
  for(let i=0;i<YS.length-1;i++) for(let j=0;j<Mr;j++){ const ym=(YS[i]+YS[i+1])/2, am=(j+0.5)/Mr*Math.PI*2; if(ym>0&&ym<22.5&&Math.cos(am)<0&&Math.abs(Math.sin(am)*rad(ym))<28.5) continue; // hueco de la boca del hangar
    const a=i*(Mr+1)+j, b=a+Mr+1; idx.push(a,a+1,b,b,a+1,b+1); }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); geo.setIndex(idx); geo.computeVertexNormals();
  texFang.repeat.set(8,9); fang.add(new THREE.Mesh(geo,S(0xffffff,0.55,0.55,{map:texFang,side:THREE.DoubleSide})));
  // costillas oscuras a lo largo del colmillo
  for(let y=-20;y>TIP+30;y-=22){ const r=rad(y), b=new THREE.Mesh(new THREE.TorusGeometry(r*1.012,0.5+r*0.025,8,64),M.frame); b.rotation.x=Math.PI/2; b.scale.set(1,OV,1); b.position.set(bx(y),y,0); fang.add(b); }
  [0,TOP].forEach(y=>{ const b=new THREE.Mesh(new THREE.TorusGeometry(RC*1.04,1.1,8,72),M.frame); b.rotation.x=Math.PI/2; b.scale.set(1,OV,1); b.position.set(0,y,0); fang.add(b); });
  // ventanas de la corona: los cinco niveles de abajo con luz, los cuatro de arriba apagados (alguna luz de emergencia)
  { SEED=77; const lit=new THREE.MeshBasicMaterial({color:0xffd38a}), off=new THREE.MeshBasicMaterial({color:0x22272b}), em=new THREE.MeshBasicMaterial({color:0xff4a3a}), wg=new THREE.BoxGeometry(1.6,1.1,0.4);
    FL.forEach((fy,l)=>{ if(l===0) return; const y=fy+1.8; for(let k=0;k<70;k++){ const a=k/70*Math.PI*2; if(y<24&&Math.abs(Math.sin(a))<0.62&&Math.cos(a)<0) continue; // la boca del hangar
        const pw=!OFF(l), m=pw?(rnd()<0.62?lit:off):(rnd()<0.05?em:off), w=new THREE.Mesh(wg,m), r=rad(y)*1.003; w.position.set(Math.sin(a)*r,y,Math.cos(a)*r*OV); w.lookAt(Math.sin(a)*r*2,y,Math.cos(a)*r*OV*2); fang.add(w); } }); }
  // boca del hangar (56 × 22 m) con su campo de fuerza azul y el Teseo dentro, encendida
  { const zf=-RC*OV*Math.sqrt(1-Math.pow(28/RC,2))-0.5;
    const back=new THREE.Mesh(new THREE.BoxGeometry(56,22,26),new THREE.MeshBasicMaterial({color:0x4a3826,side:THREE.BackSide})); back.position.set(0,11,zf+13); fang.add(back);
    const glow=new THREE.Mesh(new THREE.PlaneGeometry(54,20),new THREE.MeshBasicMaterial({color:0xffd9a0})); glow.position.set(0,12,zf+25.8); glow.material.side=THREE.DoubleSide; fang.add(glow);
    const ship=new THREE.Mesh(new THREE.BoxGeometry(36,7,9),new THREE.MeshBasicMaterial({color:0x4a3c30})); ship.position.set(-3,4.5,zf+13); fang.add(ship);
    const ff=new THREE.Mesh(new THREE.PlaneGeometry(56,22),new THREE.MeshBasicMaterial({color:0x4fb8ff,transparent:true,opacity:0.16,depthWrite:false,side:THREE.DoubleSide})); ff.position.set(0,11,zf); fang.add(ff);
    [[0,22.6,58,1.4],[0,-0.6,58,1.4]].forEach(([x,y,w,h])=>{ const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,3),M.frame); b.position.set(x,y,zf-0.6); fang.add(b); });
    [-28.6,28.6].forEach(x=>{ const b=new THREE.Mesh(new THREE.BoxGeometry(1.4,24,3),M.frame); b.position.set(x,11,zf-0.6); fang.add(b); });
    for(let k=0;k<11;k++){ const l=new THREE.Mesh(new THREE.BoxGeometry(1.2,0.6,0.6),M.amb); l.position.set(-25+k*5,-1.6,zf-2.2); fang.add(l); } }
  // el nombre en el casco, grande, para quien quiera verlo
  { const t=ctex(1024,256,(g,w,h)=>{ g.clearRect(0,0,w,h); g.fillStyle='rgba(235,226,205,.92)'; g.font='900 190px "Barlow Condensed",Inter,sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('EP-7',w/2,h/2+8);
      g.globalCompositeOperation='destination-out'; SEED=5; for(let i=0;i<260;i++){ g.fillStyle=`rgba(0,0,0,${0.3+rnd()*0.7})`; g.fillRect(rnd()*w,rnd()*h,2+rnd()*14,1+rnd()*5); } });
    const nm=new THREE.Mesh(new THREE.CylinderGeometry(RC*1.06,RC*1.06,15,40,1,true,Math.PI-0.55,1.1),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,side:THREE.DoubleSide})); nm.scale.set(1,1,OV); nm.position.set(0,35,0); fang.add(nm); }
  // anillo de mantenimiento con gravedad parcial (el campo de béisbol de Kais), abrazando el colmillo bajo la corona
  { const y=-34, R=rad(y)+20, ring=new THREE.Group(); ring.position.set(bx(y),y,0); fang.add(ring);
    const tor=new THREE.Mesh(new THREE.TorusGeometry(R,2.8,10,80),S(0x9a9484,0.6,0.5,{map:texPlate})); tor.rotation.x=Math.PI/2; ring.add(tor);
    for(let k=0;k<6;k++){ const a=k*Math.PI/3, s=new THREE.Mesh(new THREE.CylinderGeometry(0.9,0.9,20,8),M.frame); s.position.set(Math.cos(a)*(R-10),0,Math.sin(a)*(R-10)); s.rotation.z=Math.PI/2; s.rotation.y=-a; ring.add(s); }
    for(let k=0;k<28;k++){ const a=k*Math.PI/14, l=new THREE.Mesh(new THREE.BoxGeometry(0.9,0.9,0.9),k%4?M.amb:M.green); l.position.set(Math.cos(a)*(R+2.8),0,Math.sin(a)*(R+2.8)); ring.add(l); } }
  { const t=texPlate.clone(); t.needsUpdate=true; t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(28,6); const cap=new THREE.Mesh(new THREE.SphereGeometry(1,64,16,0,Math.PI*2,0,Math.PI/2),S(0x6a665e,0.7,0.6,{map:t})); cap.scale.set(RC*0.962,12.05,RC*0.962*OV); cap.position.y=TOP; fang.add(cap); } // cubierta de chapa de la cúpula: por aquí anduvo Becky
  // antenas y parabólicas sobre la cúpula (nivel 9)
  [[-14,8,26],[10,-12,34],[22,10,20],[-24,-6,16]].forEach(([x,z,hh])=>{ const yb=TOP+10*Math.sqrt(Math.max(0,1-(x*x+z*z)/(RC*RC))), m=new THREE.Mesh(new THREE.CylinderGeometry(0.4,0.6,hh,8),M.steel); m.position.set(x,yb+hh/2,z); fang.add(m); const tip=new THREE.Mesh(new THREE.SphereGeometry(0.8,8,6),M.red); tip.position.set(x,yb+hh,z); fang.add(tip); });
  { const d=new THREE.Mesh(new THREE.SphereGeometry(9,20,8,0,Math.PI*2,0,Math.PI/3),M.white); d.rotation.x=-0.6; d.position.set(-6,TOP+14,-18); fang.add(d); }
  // la punta del colmillo con su luz roja
  { const l=new THREE.Mesh(new THREE.SphereGeometry(1.6,10,8),M.red); l.position.set(bx(TIP),TIP,0); fang.add(l); }
  fang.visible=false; scene.add(fang); }
