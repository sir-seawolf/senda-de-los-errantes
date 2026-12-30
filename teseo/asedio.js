/* asedio.js — El asedio de la torre (caps. 12–13).
   torre.html#asedio         → combate por actuaciones (combate.js, SENDA_COMBATE): iniciativa, tu actuación con menú,
                               IA de aliados y soldados, coberturas, y los hitos de canon en rondas fijas.
   torre.html#asedio-accion  → la versión anterior, en tiempo real (unos cinco minutos).
   Si faltan reglas/reglas.js o combate.js, #asedio cae a la versión en tiempo real.
   Usa window.SENDA.torre (interno de torre.html, no es contrato).
   Canon: 32 soldados abajo, vosotros cinco arriba; granada de fósforo; cables de escape a los edificios vecinos;
   Miguel cae y Becky lo recoge; el disparo en el hombro y la lluvia; la vibroespada corta la escalera por la soldadura
   preparada; el ataque sónico de Luis; el despegue del Teseo y la torre que se viene abajo. Despertáis en el bosque, junto a la finca.
   La música del ataque sónico es un riff original (no la canción del capítulo). */
(function(){
  const H0=location.hash; if(H0!=='#asedio'&&H0!=='#asedio-accion') return; const T=window.SENDA&&window.SENDA.torre; if(!T) return;
  const TURNOS=H0==='#asedio'&&!!(window.SENDA_COMBATE&&window.SENDA_REGLAS); // combate por actuaciones
  const QS=new URLSearchParams(location.search), COBX=TURNOS&&QS.get('coberturas')==='1'; // ?coberturas=1: prueba experimental de coberturas que se rompen (coberturas.js); ?auto=1: el combate se juega solo (pruebas)
  const VEL=Math.min(20,Math.max(1,+new URLSearchParams(location.search).get('vel')||1)); // ?vel=N acelera el combate (pruebas)
  const {THREE,scene,dyn,cam,YR,SXM,SX1,SZ0,SZ1,W,OB,PEOPLE,BECKY,TL,TOWERS,say,sendaEv,keys}=T, V3=THREE.Vector3, R=Math.random;
  if(!window.SENDA_ENTORNO_TORRE&&!document.querySelector('script[src="entorno_torre.js"]')){ const sc=document.createElement('script'); sc.src='entorno_torre.js'; document.head.appendChild(sc); } // Oasis alrededor: torres de contenedores, pasarelas y plataformas (17/12/26)
  const bm=(c,o)=>{ const m=new THREE.MeshBasicMaterial(Object.assign({color:c},o||{})); m.toneMapped=false; return m; }, S=T.S, cm=T.cm;
  const addD=(geo,mat,x,y,z,par)=>{ const m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); (par||dyn).add(m); return m; };
  // ---------- escena: de noche, sin vecinos ni federales; el Teseo arriba, en su hangar improvisado ----------
  T.setNight(true); dyn.children.forEach(o=>o.visible=false); if(TL.v) TL.v.visible=false; { const h=document.getElementById('help'); if(h) h.textContent=TURNOS?'Combate por actuaciones · en tu actuación, W A S D dentro del círculo verde y elige en el panel (teclas 1–9) · arrastra para mirar':'W A S D para moverte · F o ⚔ vibroespada · Q o ⚡ aceleración nerviosa · E o el botón naranja para actuar · quédate junto al banco para terminar el Teseo'; }
  ['bnoche','bsube'].forEach(id=>{ const e=document.getElementById(id); if(e) e.style.display='none'; });
  { const rn=document.getElementById('rn'), ra=document.getElementById('ra'); if(rn) rn.textContent='El asedio de la torre'; if(ra) ra.textContent='Oasis · azotea · caps. 12–13'; }
  scene.add(cam);
  const TESEO_ANTIGUO=/teseo=antiguo/.test(location.search), TECHO=TESEO_ANTIGUO?2.35:2.85; let OBRA=null; const TOB=[]; const SH=new THREE.Group(); SH.position.set(-6.7,YR,4.2); dyn.add(SH); // el Teseo: chatarra vectorial, morro hacia −x
  { const hull=S(0x3c4046,0.7,0.45), pan=[S(0x6a3a22,0.4,0.7),S(0x2a3a4a,0.5,0.55),S(0x5a5a48,0.5,0.6)], dk=cm(0x1a1c20), a=(g,m,x,y,z,rx,ry,rz)=>{ const o=new THREE.Mesh(g,m); o.position.set(x,y,z); o.rotation.set(rx||0,ry||0,rz||0); SH.add(o); return o; };
    if(TESEO_ANTIGUO){ // la nave anterior (casco, morro y cúpula), para comparar
    a(T.B(6.4,1.7,3.0),hull,0.3,1.45,0); a(new THREE.ConeGeometry(1.5,2.6,10),hull,-4.2,1.45,0,0,0,Math.PI/2).scale.set(1,1,0.68);
      a(new THREE.SphereGeometry(1.0,16,10,0,Math.PI*2,0,Math.PI/2),S(0x8fd8ff,0.2,0.1,{transparent:true,opacity:0.55}),-2.4,2.25,0).scale.set(1.5,0.7,0.9);
      for(let k=0;k<6;k++) a(T.B(1.1,0.05,1.2),pan[k%3],-2+k*1.05,2.32,(k%2?0.6:-0.6));
      [1,-1].forEach(sg=>{ a(T.C(0.62,0.7,3.8,14),hull,0.6,1.25,sg*2.15,0,0,Math.PI/2); a(T.C(0.5,0.42,0.3,14),dk,2.62,1.25,sg*2.15,0,0,Math.PI/2); a(new THREE.CircleGeometry(0.36,14),bm(0x4fa8d8),2.78,1.25,sg*2.15,0,Math.PI/2,0); a(T.B(2.2,0.12,0.9),hull,0.4,1.3,sg*1.6);
        a(T.B(1.2,0.9,0.08),pan[1],2.6,2.4,sg*0.9,0,0,-0.4); a(T.C(0.06,0.06,0.6,6),dk,-1.5,0.3,sg*1.1); a(T.C(0.06,0.06,0.6,6),dk,2.0,0.3,sg*1.1); }); }
    else { // propuesta (16/12/26): el Teseo hecho con contenedores de la propia torre, soldados entre sí (cap. 12: «parte de uno de los contenedores
      // de los búnkeres antiguos formaba ahora su casco»). Misma chapa que la torre (T.M.cont), cordones de soldadura aún calientes y
      // cuatro toberas vectoriales. Ocupa la misma huella que antes, así que coberturas, sólido y el aterrizaje de Nadine no cambian.
      const MC=(T.M&&T.M.cont)||pan, sold=bm(0xff8a3a,{transparent:true,opacity:0.85}), vid=bm(0x9fd8ff,{transparent:true,opacity:0.6});
      const NADA=new THREE.MeshBasicMaterial({visible:false}), DOS=m=>{ const c=m.clone(); c.side=THREE.DoubleSide; return c; }, M0=DOS(MC[0%MC.length]), M1=DOS(MC[1%MC.length]);
      // dos contenedores de 6 m, costado con costado; huecos: sin la cara de popa (+x) ni la pared que los separa, para ver la bodega por la rampa (17/12/26)
      a(T.B(6.0,2.45,2.4),[NADA,M0,M0,M0,NADA,M0],0.5,1.62,-1.22); a(T.B(6.0,2.45,2.4),[NADA,M1,M1,M1,M1,NADA],0.5,1.62,1.22);
      [1,-1].forEach(k=>a(T.B(0.08,2.45,1.12),M0,3.5,1.62,k*1.86)); a(T.B(0.08,0.5,2.6),M0,3.5,2.6,0); // marco de popa: hueco de 2,6 × 1,95 m
      a(T.B(2.0,0.8,2.4),MC[3%MC.length],-3.5,0.85,0); // medio contenedor delante, cortado: el cuerpo de la cabina
      { const vidrio=new THREE.MeshStandardMaterial({color:0x9fd8ff,roughness:0.05,metalness:0.9,transparent:true,opacity:0.32,side:THREE.DoubleSide,depthWrite:false});
        // cabina como la de un coche (Miguel, 17/12/26): parabrisas inclinado, ventanillas laterales, montantes y techo
        const XF=-4.45, XT=-3.35, YB=1.25, YT=2.3, ZW=1.15, L=Math.hypot(XT-XF,YT-YB), ang=Math.atan2(YT-YB,XT-XF);
        const pb=a(T.B(L,0.03,2*ZW),vidrio,(XF+XT)/2,(YB+YT)/2,0,0,0,ang); pb.renderOrder=2; // parabrisas
        a(T.B(-2.5-XT+0.05,0.08,2*ZW+0.1),MC[3%MC.length],(XT-2.5)/2,YT+0.04,0); // techo, hasta el frente del casco
        [1,-1].forEach(k=>{ const g=new THREE.Shape(); g.moveTo(XF,YB); g.lineTo(-2.5,YB); g.lineTo(-2.5,YT); g.lineTo(XT,YT); g.lineTo(XF,YB);
          const v=a(new THREE.ShapeGeometry(g),vidrio,0,0,k*ZW); v.renderOrder=2; // ventanilla lateral
          const pil=a(T.B(L,0.07,0.07),dk,(XF+XT)/2,(YB+YT)/2,k*ZW,0,0,ang); a(T.B(0.07,YT-YB,0.07),dk,-2.95,(YB+YT)/2,k*ZW); }); // montantes
        a(T.B(0.06,0.05,2*ZW),dk,XF,YB+0.02,0); // junta baja del parabrisas
        a(T.B(2.0,0.06,2.44),dk,-3.5,1.26,0); } // brocal
      /* el parabrisas y el techo de cabina ahora son la cúpula */
      a(T.B(6.02,0.05,0.07),sold,0.5,2.86,0); a(T.B(6.02,0.05,0.07),sold,0.5,0.4,0); // soldaduras entre los dos contenedores
      [-1.2,1.2].forEach(z=>a(T.B(0.07,0.8,0.05),sold,-2.52,0.85,z)); // y donde se une la cabina
      for(let k=0;k<4;k++) a(T.B(0.08,0.08,4.9),dk,-2.0+k*1.6,2.9,0); // refuerzos sobre el techo
      [[-2.2,-2.6],[-2.2,2.6],[2.9,-2.6],[2.9,2.6]].forEach(([x,z])=>{ a(T.C(0.42,0.48,0.95,14),hull,x,1.35,z); // toberas vectoriales, apuntando abajo
        a(T.B(0.7,0.14,0.4),dk,x,1.5,z-Math.sign(z)*0.4); }); { const PR=SENDA_MATERIALES.toberas(THREE,[[-2.2,-2.6],[-2.2,2.6],[2.9,-2.6],[2.9,2.6]].map(([x,z])=>[x,0.28,z,Math.PI/2,0,0]),{r:0.92,chorro:false}); SH.add(PR.g); PR.discos.forEach(q=>TOB.push(q.material)); }
      [[-2.6,-2.2],[-2.6,2.2],[2.8,-2.2],[2.8,2.2]].forEach(([x,z])=>{ const m=addD(T.B(0.16,0.4,0.16),dk,SH.position.x+x,YR+0.2,SH.position.z+z); m.visible=true; }); // calzos de la torre: se quedan al despegar
      { // obra a medio terminar (17/12/26, Miguel): paneles abiertos con las tripas a la vista, cables sueltos, humo y chispas.
        // Todo depende del avance del Teseo (prog): cada panel se cierra al llegar a su umbral; el último, solo al completarlo.
        const humoTx=(()=>{ const c=document.createElement('canvas'); c.width=c.height=64; const g=c.getContext('2d'), r=g.createRadialGradient(32,32,2,32,32,30); r.addColorStop(0,'rgba(255,255,255,0.85)'); r.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=r; g.fillRect(0,0,64,64); return new THREE.CanvasTexture(c); })();
        const COLS=[0xd8442a,0x3a8fd8,0xe8c040,0x40c070,0xdddddd];
        // sitio: centro (x,y,z) en la cara, orientación (rx,ry) con +z hacia fuera, tamaño w×h, umbral u (fracción del avance en que queda cerrado)
        const SITIOS=[{x:1.0,y:1.7,z:2.42,rx:0,ry:0,w:1.3,h:1.0,u:0.3},{x:-0.6,y:1.5,z:-2.42,rx:0,ry:Math.PI,w:1.1,h:0.9,u:0.55},
          {x:2.0,y:2.85,z:0.9,rx:-Math.PI/2,ry:0,w:1.1,h:1.0,u:0.8},{x:-3.6,y:0.85,z:1.2,rx:0,ry:0,w:0.9,h:0.6,u:0.999}];
        const loc=(s,x,y,z)=>new V3(x,y,z).applyEuler(new THREE.Euler(s.rx,s.ry,0)).add(new V3(s.x,s.y,s.z)); // de la cara del sitio a la nave
        SITIOS.forEach((s,i)=>{ const G=new THREE.Group(); G.position.set(s.x,s.y,s.z); G.rotation.set(s.rx,s.ry,0); SH.add(G); s.G=G;
          const fondo=new THREE.Mesh(T.B(s.w,s.h,0.3),cm(0x101214)); fondo.position.z=-0.12; G.add(fondo); const n0=G.children.length;
          for(let k=0;k<6;k++){ const m=new THREE.Mesh(T.B(s.w*0.2,s.h*0.24,0.1),S(k%2?0x4a4f56:0x2e3238,0.5,0.6)); m.position.set(-s.w*0.3+(k%3)*s.w*0.3,(k<3?0.2:-0.2)*s.h,0.05); G.add(m); }
          for(let k=0;k<5;k++){ const cv=new THREE.CatmullRomCurve3([new V3(-s.w*0.45,(0.38-k*0.17)*s.h,0.05),new V3(0,(0.3-k*0.13)*s.h-0.09,0.15),new V3(s.w*0.45,(0.33-k*0.18)*s.h,0.05)]);
            G.add(new THREE.Mesh(new THREE.TubeGeometry(cv,10,0.018,4),cm(COLS[k%5]))); }
          s.tripas=G.children.slice(n0); s.led=new THREE.Mesh(T.B(0.06,0.06,0.04),bm(0xff3a2a)); s.led.position.set(s.w*0.42,s.h*0.42,0.09); G.add(s.led);
          // la tapa, con bisagra arriba: abierta se levanta hacia fuera como un ala
          s.bis=new THREE.Group(); s.bis.position.set(0,s.h/2,0.05); G.add(s.bis); const tapa=new THREE.Mesh(T.B(s.w+0.04,s.h+0.04,0.04),MC[(i+2)%MC.length]); tapa.position.y=-s.h/2-0.02; s.bis.add(tapa);
          s.ang=-1.9; s.bis.rotation.x=s.ang;
          // cables sueltos que cuelgan del hueco hasta el suelo (o hasta el banco de trabajo, el del techo)
          s.cab=[]; const n=i===2?1:2;
          for(let k=0;k<n;k++){ const a0=loc(s,(k?0.3:-0.3)*s.w,-0.2*s.h,0.1); let b0, m0;
            if(i===2){ b0=new V3(0-SH.position.x-0.6,0.95,4.2-SH.position.z) /* el banco de trabajo (CON), que se crea después */; m0=a0.clone().lerp(b0,0.5); m0.y=0.25; }
            else { b0=loc(s,(k?0.6:-0.5)*s.w,0,1.1+k*0.4); b0.y=0.02; m0=a0.clone().lerp(b0,0.4); m0.y=Math.max(0.05,a0.y*0.35); }
            const cb=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a0,m0,b0]),16,0.03,5),cm(k?0x1a1a1a:0x2a2a30)); SH.add(cb); s.cab.push(cb); }
          s.boca=loc(s,0,0,0.25); });
        // luces de estado en el costado de la cabina: se encienden en verde según el avance
        const LUZ=[]; for(let k=0;k<5;k++){ const m=new THREE.Mesh(T.B(0.12,0.08,0.03),bm(0xff3a2a)); m.position.set(-4.3+k*0.2,1.05,-1.215); SH.add(m); LUZ.push(m); }
        // humo y chispas: dos depósitos fijos que se reciclan
        const HUMO=[], CHIS=[];
        for(let k=0;k<70;k++){ const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:humoTx,color:0x8a8a8a,transparent:true,opacity:0,depthWrite:false})); sp.visible=false; SH.add(sp); HUMO.push({sp,v:0}); }
        for(let k=0;k<36;k++){ const m=new THREE.Mesh(T.B(0.035,0.035,0.035),bm(0xffc060,{transparent:true})); m.visible=false; SH.add(m); CHIS.push({m,v:new V3(),t:0}); }
        const humo=(p,oscuro)=>{ const h=HUMO.find(o=>!o.sp.visible); if(!h) return; h.sp.position.copy(p); h.sp.position.x+=(Math.random()-0.5)*0.3; h.sp.position.z+=(Math.random()-0.5)*0.3;
          h.sp.material.color.set(oscuro?0x5a5a5a:0xc8c8c8); h.v=0; h.dur=oscuro?3.6:3.0; h.sp.visible=true; };
        const chispas=(p,n)=>{ for(let k=0;k<n;k++){ const c=CHIS.find(o=>!o.m.visible); if(!c) return; c.m.position.copy(p); c.v.set((Math.random()-0.5)*2.4,Math.random()*2.2+0.6,(Math.random()-0.5)*2.4); c.t=0.5+Math.random()*0.4; c.m.visible=true; } };
        let tHumo=0, tChis=0, tParp=0, antes=-1;
        // tubos y conductos a las toberas (17/12/26): colector por cada costado y bajantes a cada motor; el de la tobera trasera derecha cuelga suelto hasta el 80 %
        const cobre=S(0xb0683a,0.35,0.85), acero=S(0x7a7e84,0.35,0.8), negro=cm(0x202226);
        const tubo=(pts,r,m,par)=>{ const o=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),20,r,8),m); (par||SH).add(o); return o; };
        const abraz=(p,r,par)=>{ const o=new THREE.Mesh(new THREE.TorusGeometry(r*1.4,r*0.35,6,12),negro); o.position.copy(p); o.rotation.y=Math.PI/2; (par||SH).add(o); return o; };
        [1,-1].forEach(sg=>{ tubo([new V3(-2.45,2.3,sg*2.54),new V3(3.45,2.3,sg*2.54)],0.09,acero); for(let x=-2;x<=3;x+=1) abraz(new V3(x,2.3,sg*2.54),0.09); });
        const SUELTO={piv:null,ang:-0.9,boca:new V3(2.9,1.75,2.6)};
        [[-2.2,-2.6],[-2.2,2.6],[2.9,-2.6],[2.9,2.6]].forEach(([x,z],i)=>{ const sg=Math.sign(z);
          if(i===3){ const piv=new THREE.Group(); piv.position.set(x,2.3,sg*2.56); SH.add(piv); tubo([new V3(0,0,0),new V3(0,-0.2,sg*0.06),new V3(0,-0.52,sg*0.04)],0.12,acero,piv); abraz(new V3(0,-0.5,sg*0.04),0.12,piv).rotation.set(Math.PI/2,0,0); SUELTO.piv=piv; piv.rotation.x=sg*SUELTO.ang; }
          else { tubo([new V3(x,2.3,sg*2.56),new V3(x,2.1,sg*2.62),new V3(x,1.78,sg*2.6)],0.12,acero); }
          [-1,1].forEach(k=>tubo([new V3(x+k*0.75,1.55,sg*2.43),new V3(x+k*0.6,1.45,sg*2.66),new V3(x+k*0.43,1.3,sg*2.62)],0.045,cobre)); });
        // interior: bodega amueblada con piezas de nave.glb (catálogo de teseo/) y la cabina con su puesto de pilotaje
        a(T.B(6.0,0.04,4.8),S(0x56524c,0.5,0.6),0.5,0.42,0); { const L=new THREE.PointLight(0xffb070,1.4,7,2); L.position.set(1.0,2.3,0); SH.add(L); }
        (function amueblar(n){ if(!window.SENDA_PROPS){ if(n<60) setTimeout(()=>amueblar(n+1),500); return; } const F=0.44, P=(o,x,y,z,ry,e)=>SENDA_PROPS.poner('nave',o,x,y,z,ry,{par:SH,escala:e});
          P('banco_pasillo',-0.6,F,-2.15,0); P('banco_pasillo',0.8,F,-2.15,0); P('taquilla',2.2,F,-2.2,0); P('taquilla',2.9,F,-2.2,0);
          P('caja_metal',2.7,F,1.95,Math.PI); P('caja_metal',2.05,F,2.0,Math.PI*0.95); P('caja_metal',2.7,F+0.6,1.95,Math.PI*1.05); P('caja_municion',1.4,F,2.15,Math.PI);
          P('bidon_grande',0.6,F,2.15,Math.PI); P('bidon_grande',0.15,F,2.1,Math.PI); P('columna_tuberias',-2.2,F,-2.15,0,0.88); P('columna_tuberias',-2.2,F,2.15,0,0.88);
          P('cables_techo',-0.6,F,2.28,Math.PI,0.88); P('cables_suelo_largo',1.2,F,0,Math.PI/2); P('rejilla',1.0,F+0.005,-0.8,0);
          P('pantalla_estado',-2.45,1.3,0,Math.PI/2); P('emblema_teseo',-2.46,1.5,-1.3,Math.PI/2); P('consola_mando',-2.1,F,1.6,Math.PI/2);
          P('luz_pared',0.0,2.74,0,0); P('luz_pared',2.2,2.74,0,0); P('puesto_pilotaje',-3.3,0.55,0,-Math.PI/2);
          P('tuberias_suelo',-0.8,2.85,1.75,0); P('tuberias_suelo',1.4,2.85,-1.75,0); })(0); // y tuberías de nave.glb sobre el techo
        OBRA={ f:0, foco:null,
          // panel abierto más cercano a pie de azotea (el del techo no se alcanza): ahí también se puede reparar
          sitioCerca(x,z,max){ let mejor=null, md=max||2.2; SITIOS.forEach(s=>{ if(this.f>=s.u||s.rx) return; const w=loc(s,0,0,0.9); w.y=0; SH.localToWorld(w); const d=Math.hypot(w.x-x,w.z-z); if(d<md){ md=d; mejor={s,x:w.x,y:w.y,z:w.z,d}; } }); return mejor; },
          tick(dt,f){ this.f=f; tParp+=dt; const on=Math.sin(tParp*6)>0;
          let trabajo=null; SITIOS.forEach(s=>{ const abierto=f<s.u, obj=abierto?-1.9:0; s.ang+=(obj-s.ang)*(1-Math.exp(-dt*3)); s.bis.rotation.x=s.ang;
            const cerrado=s.ang>-0.05; s.cab.forEach(c=>c.visible=!cerrado); s.tripas.forEach(m=>m.visible=!cerrado); s.led.material.color.set(abierto?(on?0xff3a2a:0x401010):0x40ff70); // cerrada, la tapa tapa las tripas y la luz pasa a verde
            if(abierto&&(!trabajo||s.u<trabajo.u)) trabajo=s; });
          if(SUELTO.piv){ const obj=f>=0.8?0:SUELTO.ang+Math.sin(tParp*1.3)*0.06; SUELTO.piv.rotation.x+=(obj-SUELTO.piv.rotation.x)*(1-Math.exp(-dt*4)); if(f<0.8&&Math.random()<dt*1.5) humo(SUELTO.boca,true); }
          const aqui=this.foco&&f<this.foco.s.u?this.foco.s:trabajo; if(antes>=0&&f>antes&&aqui) chispas(aqui.boca,16); // un acierto en Mecánica: chispazo en el panel que se está terminando
          antes=f;
          LUZ.forEach((m,k)=>m.material.color.set(f>=(k+1)/5-1e-6?0x40ff70:(on&&k===Math.floor(f*5)?0xffb030:0x401010)));
          tHumo-=dt; if(tHumo<=0){ tHumo=0.12; SITIOS.forEach(s=>{ if(f<s.u&&Math.random()<0.7) humo(s.boca,false); }); if(f<1&&Math.random()<(1-f)*0.9) humo(new V3(2.9,0.25,2.6),true); } // y una tobera que tose
          tChis-=dt; if(tChis<=0){ tChis=0.6+Math.random()*1.4; if(trabajo) chispas(trabajo.boca,5); }
          HUMO.forEach(h=>{ if(!h.sp.visible) return; h.v+=dt; const u=h.v/h.dur; if(u>=1){ h.sp.visible=false; return; }
            h.sp.position.y+=dt*0.7; h.sp.position.x+=dt*0.15; const e=0.5+u*2.2; h.sp.scale.set(e,e,e); h.sp.material.opacity=0.65*(1-u)*Math.min(1,u*6); });
          CHIS.forEach(c=>{ if(!c.m.visible) return; c.t-=dt; if(c.t<=0){ c.m.visible=false; return; } c.v.y-=9.8*dt; c.m.position.addScaledVector(c.v,dt); c.m.material.opacity=Math.min(1,c.t*3); });
          TOB.forEach(m=>{ m.color.setHSL(0.55,0.8,(0.04+0.61*f)*(f<1?0.75+Math.random()*0.25:1)); }); } };
      }
    }
    if(TESEO_ANTIGUO) a(T.B(2.2,0.08,2.2),dk,4.1,0.42,0,0,0,0.38); else a(T.B(2.2,0.08,2.3),dk,4.6,0.21,0,0,0,-0.19); // rampa trasera bajada: de la bodega (y 0,42) a la azotea
    if(TESEO_ANTIGUO){ a(T.B(0.06,1.5,2.6),dk,3.52,1.45,0); a(T.B(0.08,1.2,1.8),S(0x1a1410,0.3,0.8),3.54,1.2,0); const hl=a(T.B(0.04,1.15,1.75),bm(0xffb060,{transparent:true,opacity:0.25}),3.57,1.2,0);
    [[0.5,-1.0],[0.5,1.0],[2.1,-1.0],[2.1,1.0]].forEach(([y,z])=>a(T.B(0.05,0.18,0.5),pan[(y*2|0)%3],3.56,y,z)); for(let k=0;k<5;k++) a(T.B(0.02,0.04,1.2),dk,3.56,1.9+k*0.07,0); }
    T.solid(-11.4,1.4,-2.0,7.0,YR,YR+3.6); }
  // banco de trabajo con cables al Teseo: aquí terminas la nave
  const CON={x:0,z:4.2}; { const b=addD(T.B(1.2,0.9,1.2),cm(0x3a3634),CON.x,YR+0.45,CON.z); const sc=addD(new THREE.PlaneGeometry(0.9,0.5),bm(0x5fe0ff),CON.x-0.62,YR+1.15,CON.z,null); sc.rotation.y=-Math.PI/2; CON.sc=sc;
    T.solid(CON.x-0.6,CON.z-0.6,CON.x+0.6,CON.z+0.6,YR,YR+0.9); const cv=new THREE.CatmullRomCurve3([new V3(-0.6,YR+0.6,4.0),new V3(-1.2,YR+0.05,4.2),new V3(-2.2,YR+0.8,4.4)]); addD(new THREE.TubeGeometry(cv,12,0.04,5),cm(0x1a1a1a),0,0,0); }
  // ---------- gente ----------
  const AL={ miguel:T.person(11.0,YR,-1.6,-Math.PI/2,{body:0x4a5a3a,skin:0xd8b494,hair:0x3a2a1a,eyes:0x2a2a2a}),
    isthar:T.person(11.0,YR,-3.4,-Math.PI/2,{body:0x2a3440,skin:0xe0c0a8,hair:0x6a3a20,long:true,eyes:0x7fd8ff,glow:true}),
    nadine:T.person(10.6,YR,0.2,-Math.PI/2,{body:0x6a2e22,skin:0xd8b898,hair:0x1e1a1a,long:true,ears:true,tail:true,eyes:0xffd23a,glow:true}),
    luis:T.robogato(10.2,YR,-2.6,-Math.PI/2) };
  const BG=BECKY.halo&&BECKY.halo.parent; if(BG){ BG.position.set(8.6,YR+0.7,1.6); BG.rotation.y=Math.PI; }
  // Becky con modelo propio (build_becky.mjs → modelos/becky.glb) y con vida (17/12/26): flota y se mece, se inclina al girar y al acelerar,
  // las bobinas laten y el fusil giratorio (el rifle de props/armas.glb) barre la zona. Si el GLB no carga, se queda la de torre.html.
  const BK={g:null,luz:[],t:0,py:null,pp:null,roll:0,cab:0,mon:null};
  if(BG){ (function cargaBecky(n){ const L=window.SENDA_MODELO; if(!L||!L.niveles){ if(n<100) setTimeout(()=>cargaBecky(n+1),400); return; }
      L.cargar('modelos/becky.glb',20000).then(g=>{ if(!g) return; const m=g.scene.clone(true); L.niveles(m,{clave:'becky_asedio'}); m.rotation.y=-Math.PI/2; m.position.y=-0.48; // morro hacia −x, como la de torre.html
        BG.children.forEach(c=>{ if(c!==BECKY.halo) c.visible=false; }); const piv=new THREE.Group(); piv.add(m); BG.add(piv); /* la de torre.html puede llegar después */ const quita=n=>{ BG.children.forEach(c=>{ if(c!==BECKY.halo&&c!==piv) c.visible=false; }); if(n<60) setTimeout(()=>quita(n+1),500); }; quita(0); BK.g=piv;
        m.traverse(o=>{ if(o.isMesh&&o.material&&/bobina|faro|pantalla/.test(o.material.name)){ o.material=o.material.clone(); o.material.toneMapped=false; BK.luz.push(o.material); } });
        BK.mon=m.getObjectByName('montaje_arma'); if(BK.mon&&window.SENDA_PROPS) SENDA_PROPS.cargar('armas').then(A=>{ if(A&&A.rifle&&BK.mon){ const r=A.rifle.clone(true); r.scale.setScalar(0.7); BK.mon.add(r); } });
      }).catch(()=>{}); })(0);
    T.HOOKS.push(dt=>{ if(!BK.g||!BG.visible||dt<=0) return; BK.t+=dt; const t=BK.t, p=BG.position, yaw=BG.rotation.y;
      let giro=0, vel=0; if(BK.py!=null){ let d=yaw-BK.py; d=Math.atan2(Math.sin(d),Math.cos(d)); giro=d/dt; vel=Math.hypot(p.x-BK.pp.x,p.z-BK.pp.z)/dt; } BK.py=yaw; BK.pp=p.clone();
      BK.roll+=(Math.max(-0.45,Math.min(0.45,-giro*0.35))-BK.roll)*Math.min(1,dt*3); BK.cab+=(Math.min(0.18,vel*0.025)-BK.cab)*Math.min(1,dt*2.5);
      BK.g.position.y=Math.sin(t*2.1)*0.05+Math.sin(t*5.3)*0.012; // flota
      BK.g.rotation.x=BK.roll+Math.sin(t*1.3)*0.035; BK.g.rotation.z=BK.cab+Math.sin(t*1.7)*0.025; // se mece; inclina en curvas y baja el morro al acelerar (morro en −x)
      const k=0.75+0.35*Math.sin(t*7)+Math.min(0.6,vel*0.06); BK.luz.forEach(mt=>{ if(/bobina/.test(mt.name)) mt.emissiveIntensity=k*(0.9+Math.random()*0.15); });
      if(BECKY.halo&&BECKY.halo.material) BECKY.halo.material.opacity=0.22+0.12*Math.sin(t*7)+Math.min(0.25,vel*0.03);
      if(BK.mon) BK.mon.rotation.y=Math.sin(t*0.6)*0.7; }); }
  // dos edificios vecinos para los cables de escape (este y oeste)
  function pick(sg){ let b=null, bd=1e9; TOWERS.forEach(t=>{ if(sg*t[0]<40) return; const d=Math.hypot(t[0],t[1]-8); if(d<bd){ bd=d; b=t; } }); return b; }
  function ledge(t,sg){ const fx=t[0]-sg*t[2]/2, Ly=Math.min(t[4],YR-2), p=new V3(fx-sg*1.4,Ly,t[1]); addD(T.B(3.2,0.3,4),cm(0x3a3a40),fx-sg*1.5,Ly-0.15,t[1]); addD(T.B(3.2,0.3,4),cm(0x3a3a40),fx-sg*1.5,Ly-10.15,t[1]+1); p.low=new V3(fx-sg*1.4,Ly-10,t[1]+1); return p; }
  const tE=pick(1), tW=pick(-1);
  const cable=(a,b)=>{ const m=a.clone().lerp(b,0.5); m.y-=5; const c=new THREE.QuadraticBezierCurve3(a,m,b); dyn.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(c.getPoints(30)),new THREE.LineBasicMaterial({color:0x2a2426}))); return c; };
  // LE/LW: donde acaba cada cable. En tiempo real, una cornisa en la cara de la torre; por actuaciones, la azotea vecina (montarVecinas, más abajo)
  let LE, LW, CE, CW;
  function tender(e,w){ LE=e||(tE?ledge(tE,1):new V3(80,YR-2,-4)); LW=w||(tW?ledge(tW,-1):new V3(-80,YR-2,4)); if(!LE.low) LE.low=LE.clone().add(new V3(0,-10,1)); if(!LW.low) LW.low=LW.clone().add(new V3(0,-10,1));
    CE=cable(new V3(12.1,YR+1.3,-2.4),LE.clone().add(new V3(0,1.9,0))); CW=cable(new V3(-12.1,YR+1.3,-3.4),LW.clone().add(new V3(0,1.9,0))); }
  if(!TURNOS) tender();
  // soldados corporativos (suposición de aspecto: armadura gris oscura, visor rojo; el capítulo no dice qué corporación)
  const SA=S(0x2e3236,0.5,0.5), SB=S(0x1a1c20,0.4,0.6), SV=bm(0xff3040);
  function soldier(x,y,z){ const g=new THREE.Group(); g.position.set(x,y,z); dyn.add(g); const a=(ge,m,px,py,pz)=>{ const o=new THREE.Mesh(ge,m); o.position.set(px,py,pz); g.add(o); return o; };
    const lg=[a(T.B(0.18,0.85,0.2),SB,0.12,0.43,0),a(T.B(0.18,0.85,0.2),SB,-0.12,0.43,0)]; a(T.B(0.5,0.62,0.32),SA,0,1.18,0); a(T.B(0.54,0.2,0.36),SB,0,0.86,0); a(new THREE.SphereGeometry(0.17,10,8),SA,0,1.66,0); a(T.B(0.26,0.07,0.06),SV,0,1.68,-0.15);
    a(T.B(0.08,0.1,0.75),SB,0.22,1.25,-0.35); g.userData.lg=lg; return g; }
  // en la azotea, el soldado GLB de la otra línea (si carga): gris corporativo con visor rojo; si no, se queda la figura sencilla
  const CORP={uniforme:0x2e3236,blindaje:0x45494e,mecanica:0x1a1c20,correaje:0x22201c,ojos:{color:0xff3040,emissive:0xff2030}};
  function glb(g){ g.userData.alt=1.85; if(!window.SENDA_MODELO) return; SENDA_MODELO.poner('modelos/soldado_prueba.glb',[g],{altura:1.85,anim:'walk',ms:15000}).then(ok=>{ if(ok){ SENDA_MODELO.tinte(g,CORP); armaEnMano(g,'rifle'); } }); }
  // armas en la mano (props.js de teseo/; torre.html no lo carga, se pide aquí): fusil para los soldados, la suya para cada aliado
  let PROPSP=null; const cargarProps=()=>PROPSP||(PROPSP=window.SENDA_PROPS?Promise.resolve():new Promise(ok=>{ const sc=document.createElement('script'); sc.src='props.js'; sc.onload=ok; sc.onerror=ok; document.head.appendChild(sc); }));
  function armaEnMano(g,arma){ cargarProps().then(()=>window.SENDA_PROPS&&SENDA_PROPS.enMano(g,arma)).catch(()=>{}); }
  // aliados con su modelo (las figuras sencillas se quedan si el GLB no carga) y la biblioteca de animaciones compartida
  if(window.SENDA_MODELO){ SENDA_MODELO.cargar('modelos/anim_teseo.glb',15000); SENDA_MODELO.biblioteca('modelos/anim_teseo.glb'); // la precarga con 15 s: biblioteca() reutiliza esa promesa (su límite propio es 4 s)
    [['miguel_jr',AL.miguel,1.76,'pistola'],['isthar',AL.isthar,1.70,'rifle'],['nadine',AL.nadine,1.80,null],['robogato',AL.luis,1.2,null]].forEach(([m,G,h,arma])=>{ G.userData.alt=h;
      SENDA_MODELO.poner('modelos/'+m+'.glb',[G],{altura:h,anim:'idle',ms:15000}).then(ok=>{ if(ok&&arma) armaEnMano(G,arma); }); }); }
  const ANI=(g,n)=>window.SENDA_MODELO&&g.userData.modelo&&SENDA_MODELO.anim(g,n);
  const BASE=[]; for(let i=0;i<12;i++){ const x=-8+R()*30, z=i<6?14+R()*12:10+R()*6; const g=soldier(x>12&&z<12?x+6:x,0,z); g.rotation.y=Math.PI+(R()-0.5); BASE.push(g); }
  // ---------- efectos ----------
  const BEAMS=[]; function beam(a,b,c,life){ const d=b.clone().sub(a), L=d.length(); const m=new THREE.Mesh(T.B(0.05,0.05,L),bm(c,{transparent:true,opacity:0.95,blending:THREE.AdditiveBlending,depthWrite:false})); m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); dyn.add(m); BEAMS.push([m,life||0.12]); }
  /* huellas de los disparos en la azotea, el Teseo y las torres vecinas (deterioro.js). Solo aspecto: ninguna cobertura se pierde por recibirlos (CAP03). */
  const DET=window.SENDA_DETERIORO?SENDA_DETERIORO.crear({escena:scene,max:96}):null; SH.userData.soporteImpactos=true;
  if(DET){ let n=0; SH.traverse(o=>{ const m=o.isMesh&&o.material; if(m&&m.transparent&&m.opacity===0.32) DET.pieza('teseo.cristal'+(n++),o,{tipo:'vidrio',golpes:[1,1e9]}); }); } // el parabrisas se agrieta, pero no se rompe: el Teseo despega
  /* la ventana de la caseta: se agrieta; con las coberturas experimentales, al tercer impacto cae y el hueco deja ver y disparar */
  if(DET&&T.CRISTAL.m) DET.pieza('caseta.ventana',T.CRISTAL.m,{tipo:'vidrio',golpes:[1,COBX?3:1e9],alCambiar:e=>{ if(e==='destruido'&&COBR) COBR.abrir('caseta.ventana'); }});
  const huella=(a,b,sigue)=>{ const h=DET&&DET.tiro(a,b,{sigue:sigue||0}); return h?h.punto:null; };
  const FL=[]; function flash(p,c,i,life){ const l=new THREE.PointLight(c,i,40,1.6); l.position.copy(p); dyn.add(l); const s=addD(new THREE.SphereGeometry(0.6,10,8),bm(c,{transparent:true,opacity:0.9,depthWrite:false}),p.x,p.y,p.z); s.userData.sinImpacto=true; FL.push([l,s,life,life,i]); }
  const ov=document.createElement('div'); ov.style.cssText='position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:40;transition:none'; document.body.appendChild(ov);
  const vg=document.createElement('div'); vg.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:39;opacity:0;box-shadow:inset 0 0 160px 40px rgba(95,224,255,.55)'; document.body.appendChild(vg);
  const hurt=document.createElement('div'); hurt.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:39;opacity:0;box-shadow:inset 0 0 180px 60px rgba(200,20,20,.7)'; document.body.appendChild(hurt);
  const hud=document.createElement('div'); hud.className='card'; hud.setAttribute('aria-live','off'); hud.style.cssText='position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:30;padding:8px 14px;font:700 14px Inter,sans-serif;display:flex;gap:14px;align-items:center;white-space:nowrap'; document.body.appendChild(hud);
  const mk=(txt,lab,right,bottom,fn)=>{ const b=document.createElement('button'); b.type='button'; b.textContent=txt; b.setAttribute('aria-label',lab); b.style.cssText=`position:fixed;right:${right}px;bottom:${bottom}px;z-index:30;width:58px;height:58px;border-radius:50%;border:2px solid #5fe0ff;background:#10202a;color:#e8f6ff;font:700 22px Inter,sans-serif;cursor:pointer`; b.addEventListener('click',fn); document.body.appendChild(b); return b; };
  if(!TURNOS){ mk('⚔','Vibroespada (F)',16,130,()=>swing()); mk('⚡','Aceleración nerviosa (Q)',84,130,()=>accel());
    addEventListener('keydown',e=>{ if(e.code==='KeyF') swing(); if(e.code==='KeyQ') accel(); }); }
  // la vibroespada, en mano (catana.js): parece un bastón de madera hasta el primer golpe, cuando la runa de ilusión se apaga
  const MANO=SENDA_EN_MANO.crear({cam,modelo:'modelos/hacedor_asedio.glb',arma:'vibroespada'}); // arma y mano: en_mano.js, el mismo en todos los combates
  let AGACH=0, AGY=0; // agachado (0/1) y su altura suavizada
  const mano=()=>{ const ver=!gone&&CAMF.k<0.05; MANO.ver(ver); };
  // lluvia (empieza cuando te alcanzan, como en el capítulo)
  const RN=1400, rg=new THREE.BufferGeometry(), ra=new Float32Array(RN*6); for(let i=0;i<RN;i++){ const x=(R()-0.5)*50, y=R()*25, z=(R()-0.5)*50; ra.set([x,y,z,x,y-0.5,z],i*6); } rg.setAttribute('position',new THREE.BufferAttribute(ra,3));
  const rain=new THREE.LineSegments(rg,new THREE.LineBasicMaterial({color:0x9fb4c8,transparent:true,opacity:0.35})); rain.visible=false; rain.frustumCulled=false; dyn.add(rain);
  // polvo y escombros del derrumbe
  const DEB=[];
  // ---------- sonido: el ataque sónico (riff original con distorsión) ----------
  function riff(){ const A=T.audio(); if(!A.AC) T.audioInit(); const {AC,master}=T.audio(); if(!AC) return; const ws=AC.createWaveShaper(), cu=new Float32Array(1024); for(let i=0;i<1024;i++){ const x=i/512-1; cu[i]=Math.tanh(x*6); } ws.curve=cu; const g=AC.createGain(); g.gain.value=0.22; ws.connect(g).connect(master);
    const N=[[82.4,0],[98,0.3],[110,0.6],[82.4,1.2],[98,1.5],[116.5,1.8],[110,2.0],[82.4,2.6],[98,2.9],[110,3.2],[98,3.8],[82.4,4.1]]; const t0=AC.currentTime+0.05;
    for(let rep=0;rep<2;rep++) N.forEach(([f,d])=>{ [1,1.5,2].forEach(m=>{ const o=AC.createOscillator(), e=AC.createGain(); o.type='sawtooth'; o.frequency.value=f*m; const t=t0+rep*4.6+d; e.gain.setValueAtTime(0.0001,t); e.gain.exponentialRampToValueAtTime(0.5/m,t+0.02); e.gain.exponentialRampToValueAtTime(0.0001,t+0.28); o.connect(e).connect(ws); o.start(t); o.stop(t+0.32); }); }); }
  // ---------- estado ----------
  let t=0, hp=100, lastHit=-9, prog=0, slow=0, slowCd=0, swingCd=0, cut=false, cutT=0, done=false, gone=false, lost=false, spawnN=0, nextSpawn=16, firstHit=false, tipQ=false, end=0, tk=-1;
  const SOL=[]; const sf=()=>slow>0?0.3:1;
  T.setP({px:1.4,pz:4.2,py:YR,yaw:Math.PI/2,pitch:0});
  const BLK=[[-11.4,1.4,-2.0,7.0],[T.CAS.x0,T.CAS.z0,T.CAS.x1,T.CAS.z1],[1.6,-8.4,6.4,-3.6],[8,-6.5,10.4,-4.1]];
  function los(ax,az,bx,bz){ for(const [x0,z0,x1,z1] of BLK){ for(let k=1;k<10;k++){ const x=ax+(bx-ax)*k/10, z=az+(bz-az)*k/10; if(x>x0&&x<x1&&z>z0&&z<z1) return false; } } return true; }
  const roofFree=(x,z)=>x>-11.6&&x<11.9&&z>-9.8&&z<9.1&&!OB.some(o=>o[4]<YR+1&&o[5]>YR+0.2&&x>o[0]-0.3&&x<o[2]+0.3&&z>o[1]-0.3&&z<o[3]+0.3);
  const WP=[[15.5,YR-1.45,-2.2],[15.5,YR-1.45,-1.0],[15.5,YR,8.0],[14.4,YR,8.6],[11.4,YR,8.6]];
  function spawn(){ spawnN++; const v=TURNOS?2.4*VEL:1; if(!cut){ const g=soldier(...WP[0]); glb(g); SOL.push({g,st:'climb',seg:0,u:0,cd:2+R()*2,v}); }
    else { let z; do{ z=-8+R()*15; }while(z>-6.8&&z<-3.8); const g=soldier(12.7,YR-3.5,z); glb(g); g.rotation.y=Math.PI/2; SOL.push({g,st:'hook',u:0,cd:2.5+R()*2,v}); const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(12.3,YR+0.9,z),new V3(12.9,YR-12,z)]),new THREE.LineBasicMaterial({color:0x1a1a1a})); dyn.add(l); }
    if(spawnN===1) say(TURNOS?'Han encontrado la escalera exterior: botas en la rejilla. La soldadura preparada está en el último tramo: ve al rellano y elige «Cortar la escalera» en tu actuación.':'Han encontrado la escalera exterior: botas en la rejilla, cada vez más cerca. La soldadura preparada está en el último tramo; córtala con la vibroespada (E en el rellano de llegada).');
    return SOL[SOL.length-1]; }
  function knock(s,dx,dz){ const L=Math.hypot(dx,dz)||1; s.kx=dx/L*6; s.kz=dz/L*6; s.st='down'; s.t=0; window.SFX&&SFX('hit'); window.SFX&&SFX('clang'); }
  function swing(){ if(swingCd>0||gone||lost) return; swingCd=0.45; MANO.golpe(); const {px,pz,py,yaw}=T.p, fx=-Math.sin(yaw), fz=-Math.cos(yaw);
    SOL.forEach(s=>{ if(!['adv','climb','hook'].includes(s.st)) return; const p=s.g.position, dx=p.x-px, dz=p.z-pz, d=Math.hypot(dx,dz); if(d>2.7||Math.abs(p.y-py)>1.6) return; if((dx*fx+dz*fz)/(d||1)<0.42) return; knock(s,dx,dz); }); }
  function accel(){ if(slowCd>0||gone||lost) return; slow=6; slowCd=18; window.SFX&&SFX('turbo'); say('Los implantes zumban: el mundo se ralentiza. Cada músculo, cada tendón.'); }
  // aliados: tirolinas por los cables
  const ZIP=[]; function zip(o,c,from,to,dur,hang,done2){ ZIP.push({o,c,from,to,dur,u:0,hang:hang==null?-1.75:hang,done:done2}); }
  const TL2=[]; const at=(tt,fn)=>{ if(!TURNOS) TL2.push([tt,fn]); }; // en el combate por actuaciones, los hitos van por rondas (más abajo)
  at(0.5,()=>{ say('Treinta y dos soldados de élite abajo. Vosotros cinco arriba. «Dadme cinco minutos», les pides. «Te daremos más», ronronea Nadine.'); sendaEv('combate','asedio',{fase:'inicio'}); });
  at(4,()=>{ flash(new V3(4,1,18),0xffffff,60,3.5); ov.style.opacity=1; window.SFX&&SFX('boom',{big:true}); BASE.forEach(g=>g.rotation.z=(R()-0.5)*0.5); say('La granada de fósforo blanco: el mundo se vuelve blanco y sus visores nocturnos se saturan. ¡Ahora!'); });
  at(5.5,()=>zip(AL.miguel,CE,0,1,5)); at(6.5,()=>zip(AL.isthar,CW,0,1,5)); at(7.2,()=>zip(AL.nadine,CE,0,0.55,2.5,0)); at(9,()=>zip(AL.luis,CE,0,1,5.5));
  at(14,()=>say('Te quedas atrás: alguien tiene que terminar la nave. Trabaja en el banco junto al Teseo; si te alejas, la nave no avanza.'));
  at(72,()=>{ flash(AL.miguel.position.clone().add(new V3(0,1.3,0)),0x9fd8ff,8,0.5); say('La pistola de Miguel chisporrotea y se le cae de las manos. Por el comunicador, solo estática.'); });
  at(96,()=>{ const p=AL.miguel.position.clone(); flash(p.clone().add(new V3(0,1,1.5)),0xffa040,30,1.2); window.SFX&&SFX('boom'); say('La granada rebota en un cable y cae a sus pies. Miguel se lanza al vacío; los cables frenan la caída, pero no la paran.'); AL.miguel.userData.fall=0; });
  at(101,()=>{ say('«Becky, ve por él. ¡Ahora!» Pitido de confirmación y el susurro musical de sus propulsores.'); if(BG) BG.userData.fly=0; });
  at(150,()=>{ if(!rain.visible){ rain.visible=true; say('Empieza a llover: una lluvia fina, casi neblina. Metal mojado y electricidad húmeda.'); } });
  // ---------- interfaz del episodio ----------
  let lastAct='';
  T.ui(()=>{ const {px,pz,py}=T.p; let fn=null, txt='';
    if(!TURNOS&&!cut&&py>YR-0.4&&Math.hypot(px-14.4,pz-8.4)<2.6){ txt='Cortar la escalera por la soldadura'; fn=()=>cutStair(); }
    else if(done&&!gone&&end>8&&Math.hypot(px-CON.x,pz-CON.z)<4){ txt='¡Despegar!'; fn=()=>takeoff(); }
    if(txt!==lastAct){ lastAct=txt; T.act(fn,txt); } });
  function cutStair(){ if(cut) return; cut=true; cutT=0; T.act(null); lastAct=''; window.SFX&&SFX('slam'); window.SFX&&SFX('clang'); const i=W.indexOf(T.TOPW); if(i>=0) W.splice(i,1);
    T.TOPF.forEach(m=>m.userData.v=0); SOL.forEach(s=>{ if(s.st==='climb'&&s.seg<3){ s.st='fall'; s.vy=0; if(s.nollega) s.nollega(); } }); nextSpawn=t+38;
    say('La vibroespada encuentra la soldadura como si fuera magnética. El tramo se desgaja: un hueco de más de cuatro metros. Necesitarán tiempo… y ganchos.'); sendaEv('combate','asedio',{fase:'escalera-cortada'}); }
  function finale(){ done=true; end=0; riff(); say('Sistemas online. Activas el sonido que preparasteis con Luis: un riff atronador por los altavoces del Teseo. Vuestros cascos lo cancelan; a ellos los tumba. Es la señal: volved a casa.');
    SOL.forEach(s=>{ if(['adv','climb','hook'].includes(s.st)){ s.st='down'; s.t=0; s.kx=s.kz=0; } }); BASE.forEach(g=>g.rotation.x=-0.6);
    zip(AL.isthar,CW,1,0,4,null,()=>AL.isthar.visible=false); zip(AL.luis,CE,1,0,4.5,null,()=>AL.luis.visible=false);
    if(TURNOS){ if(NADC) zip(AL.nadine,NADC,1,0,3,0,aterrizaNadine); else setTimeout(aterrizaNadine,2500); } else zip(AL.nadine,CE,AL.nadine.userData.u||0.5,0,3,0,aterrizaNadine);
    if(BG) BG.userData.back=0; }
  // Nadine sobre el Teseo: la altura del casco donde cae (rayo hacia abajo, sin la cúpula de cristal), en guardia y hija de la nave
  function aterrizaNadine(){ const o=AL.nadine, lx=0.3, lz=0; SH.updateMatrixWorld(true);
    const rc=new THREE.Raycaster(new V3(SH.position.x+lx,SH.position.y+12,SH.position.z+lz),new V3(0,-1,0)); rc.camera=cam; /* los carteles (sprites) lo exigen: sin él, el rayo falla y Nadine no aterriza */ const h=rc.intersectObjects(SH.children,true).filter(i=>!(i.object.material&&i.object.material.transparent))[0];
    const y=h?h.point.y-SH.position.y:TECHO; if(o.parent) o.parent.remove(o); SH.add(o); o.position.set(lx,y,lz); o.rotation.set(0,-Math.PI/2,0); o.visible=true;
    ANI(o,'Sword_Idle'); }
  function takeoff(){ if(gone) return; gone=true; borraDanos(); tk=0; T.lock(true); T.act(null); MANO.ver(false); window.SFX&&SFX.engine&&SFX.engine(0.9,true); sendaEv('combate','asedio',{fase:'despegue'}); sendaEv('vehiculo','teseo',{estado:'despegue'});
    say('El Teseo ruge. Despegáis, y la torre que llamasteis hogar se viene abajo detrás. Y no pilotas tú: pilota Miguel.'); }
  function lose(){ lost=true; borraDanos(); T.lock(true); sendaEv('combate','asedio',{fase:'derrota'}); card('Te superan en la azotea','Eran demasiados y la nave aún no estaba lista. Inténtalo otra vez: corta la escalera pronto, ponte a cubierto tras el Teseo y usa la aceleración nerviosa (Q) cuando lleguen varios.',[['Reintentar',()=>location.reload()]]); }
  function card(h,p,btns){ const c=document.createElement('div'); c.className='card'; c.setAttribute('role','dialog'); c.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:50;max-width:min(520px,92vw);padding:20px 22px;font:15px/1.5 Inter,sans-serif';
    c.innerHTML=`<h2 style="margin:0 0 8px;font:700 22px 'Barlow Condensed',Inter,sans-serif;color:var(--amb)">${h}</h2><p style="margin:0 0 14px">${p}</p>`; const r=document.createElement('div'); r.style.cssText='display:flex;gap:10px;flex-wrap:wrap';
    btns.forEach(([l,f])=>{ const b=document.createElement('button'); b.type='button'; b.textContent=l; b.style.cssText='font:700 15px Inter,sans-serif;min-height:44px;padding:8px 16px;border-radius:8px;border:0;background:var(--amb);color:#1a1205;cursor:pointer'; b.addEventListener('click',f); r.appendChild(b); }); c.appendChild(r); document.body.appendChild(c); r.firstChild.focus(); }
  // ---------- bucle ----------
  const tmp=new V3();
  T.HOOKS.push(dt=>{ if(OBRA) OBRA.tick(dt,Math.min(1,prog/100)); if(DET) DET.tic(dt); }); // la obra del Teseo sigue el avance (antes del bucle principal: MAINH debe ser el último)
  T.HOOKS.push(dt=>{ t+=dt; const {px,pz,py,yaw}=T.p; if(slow>0) slow-=dt; if(slowCd>0) slowCd-=dt; if(swingCd>0) swingCd-=dt; vg.style.opacity=slow>0?Math.min(1,slow):0;
    while(TL2.length&&TL2[0][0]<=t){ TL2.shift()[1](); }
    ov.style.opacity=Math.max(0,(+ov.style.opacity||0)-dt*0.5);
    // aliados en los cables
    for(let i=ZIP.length-1;i>=0;i--){ const z=ZIP[i]; z.u+=dt/z.dur; const u=Math.min(1,z.u), s=z.from+(z.to-z.from)*u; z.c.getPoint(s,tmp); z.o.position.set(tmp.x,tmp.y+z.hang,tmp.z); z.o.userData.u=s; if(z.u>=1){ ZIP.splice(i,1); if(z.done) z.done(); } }
    if(!TURNOS&&t>10&&!done&&!ZIP.some(z=>z.o===AL.nadine)){ const u=AL.nadine.userData.u||0.55; zip(AL.nadine,CE,u,u>0.5?0.15+R()*0.2:0.6+R()*0.3,2+R()*1.5,0); }
    // tiradores aliados y soldados de abajo
    if(!TURNOS&&t>12&&!done&&R()<dt*0.9){ const g=BASE[(R()*BASE.length)|0], who=R()<0.5?AL.isthar:AL.miguel; if(who.visible&&!(who===AL.miguel&&t>72)){ const a=who.position.clone().add(new V3(0,1.3,0)), b=g.position.clone().add(new V3(0,1,0)); beam(a,b,who===AL.isthar?0x5fe0ff:0xffb648); window.SFX&&R()<0.3&&SFX('laser'); } }
    if(t>8&&!done&&R()<dt*(TURNOS?0.35:1.2)){ /* los de abajo disparan a ciegas: ambiente, en el combate por actuaciones no cuentan */ const g=BASE[(R()*BASE.length)|0], tg=[AL.nadine,AL.isthar,AL.miguel][(R()*3)|0]; const a=g.position.clone().add(new V3(0,1.3,0)), b=tg.position.clone().add(new V3((R()-0.5)*3,1+R()*2,(R()-0.5)*3)), fin=huella(a,b,12); beam(a,fin||b,0xff3040); }
    // Miguel cae; Becky va por él y vuelve al final
    if(AL.miguel.userData.fall!=null&&AL.miguel.userData.fall<1){ const f=AL.miguel.userData.fall=Math.min(1,AL.miguel.userData.fall+dt/1.4); AL.miguel.position.lerpVectors(AL.miguel.userData.p0||LE,LE.low,f*f); AL.miguel.rotation.z=f*1.4; }
    if(BG&&BG.userData.fly!=null&&BG.userData.back==null){ const f=BG.userData.fly+=dt; const P0=new V3(8.6,YR+0.7,1.6), P1=new V3(16,YR+4,0), P2=LE.low.clone().add(new V3(0,0.8,0)), HV=new V3(30,YR+3,-8);
      if(f<4) BG.position.lerpVectors(f<1.5?P0:P1,f<1.5?P1:P2,f<1.5?f/1.5:(f-1.5)/2.5); else if(f<6){ BG.position.copy(P2); if(f>5) AL.miguel.visible=false; if(f>5&&!BG.userData.said){ BG.userData.said=1; say('«Lo tengo», suena la voz sintetizada de Becky. «Está vivo. Herido, pero vivo.»'); } }
      else if(f<9) BG.position.lerpVectors(P2,HV,(f-6)/3); else BG.position.set(HV.x,HV.y+Math.sin(t*2)*0.3,HV.z); BG.rotation.y=Math.atan2(-(LE.x-8.6),-(LE.z-1.6))+Math.PI/2; }
    if(BG&&BG.userData.back!=null){ const f=BG.userData.back+=dt; const a=BG.userData.from||(BG.userData.from=BG.position.clone()), b=new V3(-1.6,YR+0.9,4.2); if(f<4) BG.position.lerpVectors(a,b,f/4); else BG.visible=false; }
    // el trabajo en la nave
    if(!TURNOS&&!done&&!lost){ const near=(Math.hypot(px-CON.x,pz-CON.z)<2.6||!!(OBRA&&OBRA.sitioCerca(px,pz)))&&py>YR-0.3; if(near) prog=Math.min(100,prog+dt*100/230); CON.sc.material.color.set(near?0x7dff9a:0x5fe0ff); if(prog>=100) finale(); }
    if(done) end+=dt;
    // soldados
    if(!TURNOS&&!done&&!lost&&t>=nextSpawn&&spawnN<24){ const alive=SOL.filter(s=>['adv','climb','hook'].includes(s.st)).length; if(alive<5){ spawn(); if(t>130&&alive<4) setTimeout(()=>{ if(!done&&!lost) spawn(); },1500); } nextSpawn=t+Math.max(7,14-t/40); }
    for(let i=SOL.length-1;i>=0;i--){ const s=SOL[i], g=s.g, p=g.position, k=sf()*dt;
      if(!(TURNOS&&s.st==='adv')) ANI(g,s.st==='climb'||s.st==='hook'?'walk':s.st==='adv'?(s.anda?'walk':(s.cd<0.4?'Pistol_Shoot':'Pistol_Aim_Neutral')):s.st==='down'||s.st==='fall'?'Death01':'idle');
      if(s.st==='climb'){ const a=WP[s.seg], b=WP[s.seg+1], L=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]); s.u+=k*1.7*(s.v||1)/L; if(s.u>=1){ s.u=0; s.seg++; if(s.seg>=WP.length-1){ s.st='adv'; if(s.llega) s.llega(); continue; } } const A=WP[s.seg], Bq=WP[s.seg+1]; p.set(A[0]+(Bq[0]-A[0])*s.u,A[1]+(Bq[1]-A[1])*s.u,A[2]+(Bq[2]-A[2])*s.u); g.rotation.y=Math.atan2(-(Bq[0]-A[0]),-(Bq[2]-A[2])); }
      else if(s.st==='hook'){ s.u+=k*(s.v||1)/2.6; if(s.u<1) p.set(12.7,YR-3.5+3.5*s.u,p.z); else { p.set(11.4,YR,p.z); s.st='adv'; if(s.llega) s.llega(); } }
      else if(s.st==='adv'&&!TURNOS){ const dx=px-p.x, dz=pz-p.z, d=Math.hypot(dx,dz); g.rotation.y=Math.atan2(-dx,-dz); const want=d>6.5?1:0; s.anda=!!want; // no retroceden: si te acercas, puedes alcanzarlos
        if(want){ const sp=1.5*k*want, nx=p.x+dx/d*sp, nz=p.z+dz/d*sp; if(roofFree(nx,nz)) p.set(nx,YR,nz); else { const sx=p.x-dz/d*sp, sz=p.z+dx/d*sp; if(roofFree(sx,sz)) p.set(sx,YR,sz); } }
        const L=s.g.userData.lg; L[0].rotation.x=want?Math.sin(t*9)*0.5:0; L[1].rotation.x=-L[0].rotation.x;
        s.cd-=k; if(s.cd<=0&&d<24&&!gone&&!lost){ s.cd=2.8+R()*1.8; const a=p.clone().add(new V3(0,1.3,0)); if(los(p.x,p.z,px,pz)){ const mv=keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD, ph=Math.max(0.1,Math.min(0.4,0.42-d/50-(mv?0.15:0)))*(slow>0?0.5:1), hit=R()<ph;
            const b=new V3(px+(hit?0:(R()-0.5)*2.5),py+1.4+(hit?0:(R()-0.5)*1.2),pz+(hit?0:(R()-0.5)*2.5)); if(!hit){ const fin=huella(a,b,40); if(fin) b.copy(fin); } beam(a,b,0xff3040); window.SFX&&SFX('laser');
            if(hit){ hp-=7; lastHit=t; hurt.style.opacity=0.9; window.SFX&&SFX('impact'); if(!firstHit){ firstHit=true; rain.visible=true; say('Un martillazo en el hombro: el chaleco absorbe el disparo y huele a plástico fundido. Empieza a llover. Sigues vivo.'); } else if(!tipQ&&hp<70){ tipQ=true; say('Pulsa Q (o ⚡) para la aceleración nerviosa: todo se ralentiza unos segundos. F (o ⚔) para la vibroespada.'); } if(hp<=0) lose(); } } } }
      else if(s.st==='down'){ s.t+=dt; if(s.t<0.4){ p.x+=s.kx*dt; p.z+=s.kz*dt; } if(!g.userData.modelo) g.rotation.x=Math.max(-Math.PI/2,g.rotation.x-dt*6); // con el GLB, ya cae él (Death01)
        if(!s.vec&&(p.x>11.9||p.x<-11.7||p.z<-9.9||p.z>9.2)){ s.st='fall'; s.vy=1; } else if(s.t>10){ g.visible=false; SOL.splice(i,1); } }
      else if(s.st==='fall'){ s.vy=(s.vy||0)-9.8*dt; p.y+=s.vy*dt; g.rotation.x-=dt*3; if(p.y<-30){ dyn.remove(g); SOL.splice(i,1); } } }
    // la escalera cortada cae
    if(cut){ cutT+=dt; T.TOPF.forEach(m=>{ if(!m.visible) return; m.userData.v-=9.8*dt; m.position.y+=m.userData.v*dt; m.rotation.z+=dt*0.6; if(m.position.y<-40) m.visible=false; }); }
    // efectos
    for(let i=BEAMS.length-1;i>=0;i--){ BEAMS[i][1]-=dt; BEAMS[i][0].material.opacity=Math.max(0,BEAMS[i][1]*8); if(BEAMS[i][1]<=0){ dyn.remove(BEAMS[i][0]); BEAMS.splice(i,1); } }
    for(let i=FL.length-1;i>=0;i--){ const f=FL[i]; f[2]-=dt; const k2=Math.max(0,f[2]/f[3]); f[0].intensity=f[4]*k2; f[1].material.opacity=k2*0.9; f[1].scale.setScalar(1+(1-k2)*4); if(f[2]<=0){ dyn.remove(f[0]); dyn.remove(f[1]); FL.splice(i,1); } }
    if(rain.visible){ rain.position.set(px,py-8,pz); const a=rg.attributes.position.array; for(let i=0;i<RN;i++){ let y=a[i*6+1]-dt*20; if(y<0) y+=25; a[i*6+1]=y; a[i*6+4]=y-0.5; } rg.attributes.position.needsUpdate=true; }
    if(!TURNOS&&t-lastHit>4&&hp<100&&!lost) hp=Math.min(100,hp+dt*4); hurt.style.opacity=Math.max(0,(+hurt.style.opacity||0)-dt*1.5);
    // la espada: balanceo
    MANO.paso(dt); if(!CB) mano();
    // despegue y derrumbe
    if(gone){ tk+=dt; const up=Math.min(1,tk/3); SH.position.set(-6.7-Math.max(0,tk-2)*Math.max(0,tk-2)*1.2,YR+up*up*10+Math.max(0,tk-3)*4,4.2+Math.sin(tk*1.3)*Math.min(1,tk)*1.5); SH.rotation.set(Math.sin(tk*2)*0.06,Math.max(0,tk-2)*0.08,Math.sin(tk*1.7)*0.12);
      if(AL.nadine.visible&&AL.nadine.parent!==SH) AL.nadine.position.set(SH.position.x+0.3,SH.position.y+TECHO,SH.position.z);
      if(tk>1.5&&DEB.length<90&&R()<dt*40){ const d=addD(T.B(1+R()*2.5,0.8+R()*2,1+R()*5),[T.M.cont[(R()*6)|0],SA,cm(0x4a4644)][(R()*3)|0]||SA,-11+R()*24,YR-R()*12,-10+R()*18); d.userData.v=-R()*2; d.userData.r=new V3(R()-0.5,R()-0.5,R()-0.5); DEB.push(d); if(R()<0.1) window.SFX&&SFX('boom',{big:R()<0.5}); }
      DEB.forEach(d=>{ d.userData.v-=9.8*dt; d.position.y+=d.userData.v*dt; d.rotation.x+=d.userData.r.x*dt*2; d.rotation.z+=d.userData.r.z*dt*2; });
      if(tk>1.5&&tk<1.6){ flash(new V3(0,6,0),0xffa060,40,3); }
      if(R()<dt*5&&tk<7) beam(new V3(-6+R()*30,0.5,10+R()*15),SH.position.clone().add(new V3((R()-0.5)*8,(R()-0.5)*5,(R()-0.5)*8)),0xff3040,0.15);
      const cp=new V3(14,YR+6+tk*1.2,18+tk*0.8); cam.position.copy(cp); cam.lookAt(SH.position.x*0.6+4*0.4,SH.position.y-2,SH.position.z*0.6); cam.position.x+=(R()-0.5)*0.15*Math.max(0,4-tk); cam.position.y+=(R()-0.5)*0.15*Math.max(0,4-tk);
      if(tk>8.5) ov.style.background='#000', ov.style.opacity=Math.min(1,(tk-8.5)/1.5)+0.001;
      if(tk>10.2&&!SH.userData.card){ SH.userData.card=1; window.SFX&&SFX.engine&&SFX.engine(0); sendaEv('combate','asedio',{fase:'fin'});
        card('Desperté con el olor a tierra húmeda','Subisteis tanto que el aire se escapó por las rendijas del Teseo y os desmayasteis. Miguel, con su casco de piloto federal, os llevó hasta el bosque junto a la finca. Estáis vivos, todos. Y Totovía os espera… de uniforme.',[['Seguir el capítulo 13 en el bosque',()=>{ try{ sessionStorage.setItem('sendaPeli',JSON.stringify({url:'capitulos/cap_13.json',i:7,comoPeli:false,n:13})); }catch(e){} location.href='finca.html#cap13@7'; }],['Ir a la finca',()=>location.href='finca.html#despertar'],['Repetir el asedio',()=>location.reload()]]); } }
    // marcador
    if(CB) CB.tick(dt);
    const mm=Math.floor(t/60), ss=Math.floor(t%60);
    if(TURNOS) hud.style.display='none'; else hud.innerHTML=`<span style="color:#7dff9a">TESEO ${Math.floor(prog)}%</span><span>⏱ ${mm}:${String(ss).padStart(2,'0')}</span><span style="color:${hp<40?'#ff6a6a':'#ffd9a0'}">♥ ${Math.max(0,Math.round(hp))}</span><span style="color:#5fe0ff;opacity:${slowCd>0?0.4:1}">⚡${slowCd>0?Math.ceil(slowCd):''}</span>${cut?'':'<span style="color:#ffb648">Escalera intacta</span>'}`;
  });
  // ================= combate por actuaciones (torre.html#asedio) =================
  /* el deterioro que cambia el combate (paños rotos, boquetes, la ventana) se guarda: si se cierra a medias, al volver sigue igual. Reintentar o acabar el asedio lo deja limpio */
  const DANOS=(window.SENDA_CLAVE||String)('senda.danos.torre'); let danT=0; const guardaDanos=()=>{ if(danT||!COBR) return; danT=setTimeout(()=>{ danT=0; try{ if(!gone&&!lost) localStorage.setItem(DANOS,JSON.stringify(COBR.estado())); }catch(e){} },300); }, borraDanos=()=>{ clearTimeout(danT); danT=0; try{ localStorage.removeItem(DANOS); }catch(e){} };
  if(COBX) addEventListener('senda:cobertura',guardaDanos);
  let COBR=null; const guion=u=>new Promise((r,x)=>{ const s=document.createElement('script'); s.src=u; s.onload=r; s.onerror=()=>x(new Error(u)); document.head.appendChild(s); });
  /* la obra del Teseo es una ficha de trabajo como las del banco (reglas/taller.js), en el mismo depósito. La meta, la ronda mínima y lo que cuesta fallar son de esta escena, decididos por Miguel; las piezas están a mano (pide 0).
     Lo avanzado no se guarda a medias, igual que el combate: cada intento empieza de nuevo y al acabar queda la ficha cerrada, una sola */
  let FICHA_T=null; const avisaObra=x=>{ if(window.SENDA_BANCO&&FICHA_T){ SENDA_BANCO.guardar(); SENDA_BANCO.avisa(FICHA_T,Object.assign({lugar:'torre'},x)); } };
  function abrirObra(meta){ const W=window.SENDA_TALLER, D=window.SENDA_BANCO?SENDA_BANCO.deposito():{piezas:[],fichas:{}}; delete D.fichas.teseo_torre; FICHA_T=W.ficha(D,'teseo_torre',{id:'teseo_torre',objeto:'Teseo',tipo:'nave_combate',necesarios:meta,horas:0,piezas:0}); W.diagnosticar(FICHA_T); }
  let CB=null, NADC=null; // NADC: el cable por el que cruzó Nadine
  if(TURNOS) iniciarTurnos();
  async function iniciarTurnos(){
    const SC=window.SENDA_COMBATE, get=u=>fetch('combate/'+u).then(r=>{ if(!r.ok) throw new Error(u+' ('+r.status+')'); return r.json(); });
    const NF=['hacedor','isthar','miguel_jr','becky','luis','nadine','soldado_corporativo','soldado_tirador'], NP=['becky','miguel','isthar','luis','nadine','soldado','tirador'], F={}, P={}; let COB;
    try{ (await Promise.all(NF.map(n=>get('fichas/'+n+'.json')))).forEach((j,i)=>F[NF[i]]=j); (await Promise.all(NP.map(n=>get('perfiles/'+n+'.json')))).forEach((j,i)=>P[NP[i]]=j); COB=await get('coberturas/torre.json'); }
    catch(e){ card('No se pudo cargar el combate','Faltan las fichas de combate: '+e.message+'. Puedes jugar el asedio en tiempo real.',[['Asedio en tiempo real',()=>{ location.hash='#asedio-accion'; location.reload(); }]]); return; }
    // coberturas: las cajas OB de torre.html (las que llegan a la altura de la azotea) con la solidez marcada a mano
    FT.f=F.soldado_tirador; FT.p=P.tirador; const VEC=montarVecinas(COB.azoteasVecinas);
    const cajas=SC.espacio.marcarCajas(OB.filter(o=>o[5]>YR-6),COB.piezas,COB.solidezPorDefecto).concat(VEC.cajas);
    try{ await guion('reglas/taller.js'); await guion('taller.js'); }catch(e){ card('No se pudo cargar el combate','Faltan las reglas de reparación. Puedes jugar el asedio en tiempo real.',[['Asedio en tiempo real',()=>{ location.hash='#asedio-accion'; location.reload(); }]]); return; }
    if(COBX) try{ await guion('coberturas.js'); const Y1=YR+3, pz=COB.piezas.filter(p=>p.material&&p.caja).map(p=>Object.assign({},p)); VEC.piezas.forEach(p=>pz.push(p)); COBR=SENDA_COBERTURAS.crear({THREE,cajas,solidos:[OB].concat(ZON.map(z=>z.obs)),reglas:window.SENDA_TALLER,DET,mallas:T.rompibles().concat(VEC.mallas),piezas:pz,ventanas:[{id:'caseta.ventana',caja:T.CRISTAL.caja}]}); try{ const g=JSON.parse(localStorage.getItem(DANOS)||'null'); if(g){ COBR.aplicar(g); if(DET&&(g.v||[]).includes('caseta.ventana')) DET.estado('caseta.ventana','destruido'); } }catch(e){ borraDanos(); } }
      catch(e){ console.warn('coberturas',e); COBR=null; }
    let primerImpacto=false, fallos=0, nS=0, avisoDespegue=false, ajustes=false; const META=15, RONDA_TESEO=6; abrirObra(META); // meta y ronda mínima: decisión de Miguel (09/12/26)
    const c3=(c,h)=>{ const q=CB.api.pos(c); return new V3(q.x,q.y+h,q.z); };
    const colorDe=c=>c.bando==='enemigo'?0xff3040:c.id==='isthar'?0x5fe0ff:c.id==='luis'?0xc89fff:0xffb648;
    // poses, pasos y reacciones: los de combate.js (SENDA_COMBATE.escena), los mismos que en las ruinas. Luis (robogato) solo trae idle/walk.
    const AN=SC.escena.animador({ velocidad:VEL, modelo:c=>{ const G=c.obj; return G&&G.userData.modelo&&G!==BG?G:null; }, simple:c=>c.id==='luis',
      pos:c=>CB.api.pos(c), girar, sinGiro:G=>GIRO.delete(G) }), poseQuieto=AN.poseQuieto;
    let MIRA=null; const NOM_MAT={chapa:'el panel de chapa',metal:'la plancha',madera:'el tablero',ladrillo:'el murete',hormigon:'el muro',vidrio:'el cristal'};
    /* un disparo que se queda en una cobertura, buscado o no: la misma cuenta. Si cae, quien se cubría con ella se queda al aire y lo sabe */
    function muerde(c,r,arma,q){ const g=COBR.golpe(c,{exitos:r.exitos+(r.exitosCritico||0),dano:arma.danio,pen:arma.pen||0,punto:q}); if(!g) return null; if(g.estado===g.antes) return g; if(g.estado==='destruido'){ window.SFX&&SFX('impact'); g.expuestos=CB.sinCobertura(c); } const n=(g.nombre||NOM_MAT[g.material]||'la cobertura'); g.dice=n[0].toUpperCase()+n.slice(1)+({'dañado':' empieza a ceder.',averiado:' está a punto de romperse.',destruido:' se viene abajo: ya no cubre a nadie.'}[g.estado]||''); return g; }
    const E={ THREE, scene, camara:cam, cajas, libre:libreV, sueloEn:sueloV, enfocar(c){ CAMF.enfocar(c); if(c&&c._suelo&&!c.saltar) c._suelo=false; },
      posJugador:()=>{ const q=T.p; return {x:q.px,y:q.py,z:q.pz}; }, colocarJugador:q=>T.setP({px:q.x,pz:q.z}), bloquearJugador:v=>T.lock(v), decir:x=>say(x),
      disparo(a,b,r,tipo){ const pa=c3(a,a.jugador?1.25:1.3), pb=c3(b,(b.ficha.alto||1.75)*0.62); if(CAMF.c===a) CAMF.mira=pb.clone();
        if(a.jugador&&tipo!=='cc') MANO.disparo(); if(tipo==='cc'){ if(a.jugador) MANO.golpe(); window.SFX&&SFX(r.impacto?'hit':'clang'); if(r.impacto) flash(pb,0xffffff,4,0.2); return; }
        if(r.trayecto){ pa.set(r.trayecto.de.x,r.trayecto.de.y,r.trayecto.de.z); pb.set(r.trayecto.a.x,r.trayecto.a.y,r.trayecto.a.z); } /* por el boquete: se ve pasar por él */
        else if(!r.impacto&&!r.exito){ pb.x+=(R()-0.5)*2.4; pb.y+=(R()-0.5)*1.2; pb.z+=(R()-0.5)*2.4; const fin=huella(pa,pb,40); if(fin) pb.copy(fin); } // el que falla sigue hasta lo primero sólido
        else if(!r.impacto){ const fin=huella(pa,pb); if(fin) pb.copy(fin); } // parado por la cobertura o la armadura: marca lo que haya en medio
        beam(pa,pb,colorDe(a)); window.SFX&&SFX('laser'); if(r.impacto&&!b.jugador) flash(pb,0xffa060,3,0.25); },
      anim:AN.animar, mover:AN.mover,
      mirar(c){ if(c.bando==='enemigo'&&c.obj){ const q=T.p; girar(c.obj,Math.atan2(-(q.px-c.obj.position.x),-(q.pz-c.obj.position.z))); } },
      caer(c){ const s=SOL.find(x=>x.c===c); if(s){ s.st='down'; s.t=0; s.kx=s.kz=0; } },
      herido(c,r,golpe){ if(!c.jugador){ AN.reaccion(c,r,golpe); return; }
        hurt.style.opacity=0.9; window.SFX&&SFX('impact');
        if(!primerImpacto){ primerImpacto=true; rain.visible=true; say('Un martillazo en el hombro: el chaleco absorbe el disparo y huele a plástico fundido. Empieza a llover. Sigues vivo.'); } },
      cobertura:COBR?(a,b,r,arma,cb)=>{ const c=cb.pieza, A=CB.api.pos(a), q=new V3((c.x0+c.x1)/2,(c.y0+c.y1)/2,(c.z0+c.z1)/2); q.x=Math.min(c.x1,Math.max(c.x0,A.x)); q.z=Math.min(c.z1,Math.max(c.z0,A.z)); const g=muerde(c,r,arma,q); return g?g.dice:null; }:null,
      ...(COBR?{ /* apuntar a una cobertura: qué es cada caja, qué le pasa y cómo se ve */
        seccion:c=>{ const s=COBR.de(c); if(!s||s.caido) return null; const M=SENDA_TALLER.EXPERIMENTAL; return {ref:s,id:s.id,nombre:(s.nombre||NOM_MAT[s.material]||'cobertura')+(s.muro&&s.muro.ny>1?s.j?', paño alto':', paño bajo':''),material:s.material,estado:M.NOMBRE_ESTADO[s.estado],pde:s.pde,total:s.total,resistencia:s.resistencia,bld:M.MATERIAL[s.material].bld}; },
        secciones:()=>COBR.secciones.filter(s=>!s.caido).map(s=>s.caja), golpeCobertura:muerde,
        disparoA(a,p,r){ const pa=c3(a,a.jugador?1.25:1.3), pb=new V3(p.x,p.y,p.z); if(CAMF.c===a) CAMF.mira=pb.clone(); if(a.jugador) MANO.disparo(); if(!r.exito){ pb.x+=(R()-0.5)*1.6; pb.y+=(R()-0.5)*1.6; pb.z+=(R()-0.5)*1.6; } const fin=huella(pa,pb,r.exito?1.5:40); if(fin) pb.copy(fin); beam(pa,pb,colorDe(a)); window.SFX&&SFX('laser'); },
        senala(p){ if(!MIRA){ MIRA=new THREE.Mesh(new THREE.RingGeometry(0.13,0.17,28),new THREE.MeshBasicMaterial({color:0xffb648,transparent:true,opacity:0.95,depthTest:false,side:THREE.DoubleSide})); MIRA.renderOrder=20; MIRA.name='mira_cobertura'; MIRA.userData.sinImpacto=true; scene.add(MIRA); } MIRA.visible=!!p; if(p){ MIRA.position.set(p.x,p.y,p.z); MIRA.lookAt(cam.getWorldPosition(new V3())); } },
        sobresalto(c,k){ const p=c.obj&&c.obj.position; if(p) AN.reaccion(c,{localizacion:'pecho',danio:0},null); } }:{}),
      iluminar(b,t){ beam(c3(b,0.1),c3(t,1.2),0x9fefff,0.7); },
      arma(c,a){ if(!c.jugador) return; MANO.arma(a?a.id:'puno',a&&a.tipo); mano(); },
      agachar(c,v){ if(c.jugador) AGACH=v?1:0; else if(c.obj&&c.obj.userData.modelo) ANI(c.obj,poseQuieto(c)); else if(c.obj) c.obj.scale.y=v?0.65:1; },
      curar(c,b){ flash(c3(b,1.1),0x7dff9a,4,0.6); window.SFX&&SFX('turbo'); },
      implante(){ slow=1.5; window.SFX&&SFX('turbo'); } };
    function llegaSoldado(api){ return new Promise(res=>{ const s=spawn(); const k=++nS;
      s.llega=()=>{ s.llega=null; s.c=api.anadir({id:'s'+k,nombre:'Soldado '+k,corto:'S'+k,ficha:F.soldado_corporativo,perfil:P.soldado,bando:'enemigo',obj:s.g}); res(true); };
      s.nollega=()=>{ s.nollega=null; res(false); }; }); }
    async function trabajar(api,yo){ if(OBRA) OBRA.foco=OBRA.sitioCerca(T.p.px,T.p.pz); const W=SENDA_TALLER, h=W.habilidadPara('nave_combate',yo.ficha.habilidades), n=api.nivel(yo), t=api.tirar({habilidad:h.valor,herida:n==='muerto'?'tullido':n});
      CON.sc.material.color.set(0x7dff9a); window.SFX&&SFX('clang');
      const antes=FICHA_T.exitos; W.trabajar(FICHA_T,t,h.valor); if(FICHA_T.fase==='reparado'&&api.ronda<RONDA_TESEO){ FICHA_T.exitos=META-1; FICHA_T.fase='listo'; }
      if(t.exito){ let g=antes+t.grados; api.progreso(FICHA_T.exitos-antes); // el Teseo no se completa antes de la ronda 6 (decisión de Miguel): siempre pasan los hechos de las rondas 4 y 5
        if(g>=META&&api.ronda<RONDA_TESEO){ g=META-1; if(!ajustes){ ajustes=true; say('El Teseo arranca… y tose. Faltan los últimos ajustes: hasta la ronda '+RONDA_TESEO+' no estará listo. Aguantad.'); } }
        prog=Math.min(100,g/META*100); api.flotar(yo,'+'+t.grados,'impacto'); api.log('Trabajas en el Teseo (Mecánica '+t.tiradaTexto+' contra '+t.efectiva+'%): +'+t.grados+(t.grados===1?' grado':' grados')+' → '+Math.min(g,META)+'/'+META+(g===META-1&&api.ronda<RONDA_TESEO?' (faltan los últimos ajustes)':''),'impacto'); }
      else { fallos++; api.flotar(yo,'falla','fallo'); api.log('Trabajas en el Teseo (Mecánica '+t.tiradaTexto+' contra '+t.efectiva+'%): una pieza no encaja. Pierdes el tiempo y otro soldado aprovecha para subir.','fallo'); }
      avisaObra({accion:FICHA_T.fase==='reparado'?'reparado':'intento',exitos:FICHA_T.exitos,necesarios:META}); await api.esperar(1.1); CON.sc.material.color.set(0x5fe0ff); }
    BG&&BG.position.set(8.6,YR+0.7,1.6);
    const cmb=[{ficha:F.hacedor,bando:'pj',jugador:true,canon:true,arma:'vibroespada'},
      {ficha:F.nadine,perfil:P.nadine,bando:'pj',canon:true,obj:AL.nadine},
      {ficha:F.miguel_jr,perfil:P.miguel,bando:'pj',canon:true,obj:AL.miguel,fijo:true},
      {ficha:F.isthar,perfil:P.isthar,bando:'pj',canon:true,obj:AL.isthar,fijo:true,arma:'fusil'},
      {ficha:F.luis,perfil:P.luis,bando:'pj',canon:true,obj:AL.luis,fijo:true}];
    if(BG) cmb.push({ficha:F.becky,perfil:P.becky,bando:'pj',canon:true,obj:BG,fijo:true});
    CB=SC.iniciar({ escena:E, combatientes:cmb, velocidad:VEL, puestos:COB.puestos.map(q=>({x:q.x,z:q.z,y:YR,nota:q.nota})).concat(VEC.puestos),
      auto:QS.get('auto')==='1', objetivo:{id:'teseo',texto:'TESEO',meta:META},
      canon:{ suelo:true, eventos:[
        {ronda:1,fn:async api=>{ say('Treinta y dos soldados de élite abajo. Vosotros cinco arriba. «Dadme cinco minutos», les pides. «Te daremos más», ronronea Nadine.'); sendaEv('combate','asedio',{fase:'inicio',modo:'actuaciones'});
          await api.esperar(2.5); flash(new V3(4,1,18),0xffffff,60,3.5); ov.style.opacity=1; window.SFX&&SFX('boom',{big:true}); BASE.forEach(g=>g.rotation.z=(R()-0.5)*0.5);
          say('La granada de fósforo blanco: el mundo se vuelve blanco y sus visores nocturnos se saturan. ¡Ahora!'); zip(AL.miguel,CE,0,1,5,null,()=>apartar(AL.miguel,LE,0.6)); zip(AL.isthar,CW,0,1,5,null,()=>apartar(AL.isthar,LW,0.6)); zip(AL.luis,CE,0,1,5.5,null,()=>apartar(AL.luis,LE,2));
          await api.esperar(5.5); say('Te quedas atrás: alguien tiene que terminar la nave. En tu actuación, junto al banco: «Trabajar en el Teseo».'); }},
        {ronda:4,fn:async api=>{ const m=api.buscar('miguel'); if(!m||!m.activo) return; m.armas.forEach(a=>{ if(a.tipo==='distancia') a.rota=true; });
          flash(AL.miguel.position.clone().add(new V3(0,1.3,0)),0x9fd8ff,8,0.5); say('La pistola de Miguel chisporrotea y se le cae de las manos. Por el comunicador, solo estática.'); await api.esperar(2); }},
        {ronda:5,fn:async api=>{ const p=AL.miguel.position.clone(); flash(p.clone().add(new V3(0,1,1.5)),0xffa040,30,1.2); window.SFX&&SFX('boom');
          say('La granada rebota en un cable y cae a sus pies. Miguel se lanza al vacío; los cables frenan la caída, pero no la paran.'); AL.miguel.userData.p0=AL.miguel.position.clone(); AL.miguel.userData.fall=0; api.retirar('miguel','cae');
          await api.esperar(2.5); say('«Becky, ve por él. ¡Ahora!» Pitido de confirmación y el susurro musical de sus propulsores.'); if(BG){ api.retirar('becky','rescate'); BG.userData.fly=0; } await api.esperar(2); }},
        {ronda:7,fn:async()=>{ if(!rain.visible){ rain.visible=true; say('Empieza a llover: una lluvia fina, casi neblina. Metal mojado y electricidad húmeda.'); } }} ]},
      alInicioRonda:async(ronda,api)=>{ // refuerzos: por la escalera cada ronda; con la escalera cortada, con ganchos cada dos
        const vivos=api.combatientes.filter(c=>c.bando==='enemigo'&&c.activo&&!c.muerto).length;
        let n=cut?(ronda%2===0?1:0):(ronda===1?2:1); n+=fallos; fallos=0; n=Math.max(0,Math.min(n,4-vivos,18-nS));
        await Promise.all(Array.from({length:n},(_,i)=>api.esperar(i*0.9).then(()=>llegaSoldado(api))));
        // azoteas vecinas: en la ronda 2 salen tiradores por las casetas de escalera (dos al este, uno al oeste); después, uno si quedan menos de dos
        if(ronda>=2) for(const z of ZON){ const vz=api.combatientes.filter(c=>c.bando==='enemigo'&&c.activo&&!c.muerto&&zonaId(c)===z.id).length;
          let m=ronda===2?(z.lado>0?2:1):(vz<2?1:0); m=Math.max(0,Math.min(m,3-vz,10-nT)); for(let i=0;i<m;i++){ tirador(api,z,i); await api.esperar(0.5); } }
        if(ronda===2&&ZON.length) say('En las azoteas vecinas se abren las puertas de las escaleras: tiradores corporativos toman posiciones tras chimeneas y depósitos.'); },
      turnoPropio:async(api,c)=>{ if(c.id!=='nadine'||NADC||api.ronda<RONDA_NADINE||!ZON.length) return false; await cruzaNadine(api,c); return true; },
      accionesEscena:(api,yo)=>{ const q=T.p, l=[], arriba=q.py>YR-0.3, dB=Math.hypot(q.px-CON.x,q.pz-CON.z), sp=OBRA&&OBRA.sitioCerca(q.px,q.pz,99), cerca=arriba&&(dB<2.6||!!(sp&&sp.d<2.2)), ir=sp&&sp.d<dB?{x:sp.x,y:YR+1.7,z:sp.z}:{x:CON.x,y:YR+1.7,z:CON.z};
        l.push({id:'trabajar',lugar:ir,icono:'🔧',corto:'Trabajar en el Teseo',texto:'Trabajar en el Teseo (Mecánica '+yo.ficha.habilidades.mecanica+'%)',nota:cerca?'Los grados de éxito suman progreso. Fallar cuesta tiempo y deja subir a otro soldado.':'Acércate al banco de trabajo o a un panel abierto del Teseo.',disponible:cerca,auto:true,fn:trabajar});
        if(!cut){ const ce=q.py>YR-0.4&&Math.hypot(q.px-14.4,q.pz-8.4)<2.6; l.push({id:'cortar',lugar:{x:14.4,y:YR+1.4,z:8.4},icono:'✂',corto:'Cortar la escalera',texto:'Cortar la escalera por la soldadura',nota:ce?'La vibroespada corta el último tramo: después solo subirán con ganchos.':'Ve al rellano de la escalera, al este de la azotea.',disponible:ce,fn:async api2=>{ MANO.golpe(); cutStair(); await api2.esperar(1.5); }}); }
        return l; },
      alObjetivo:async api=>{ prog=100; if(SENDA_TALLER.comprobar(FICHA_T)) avisaObra({accion:'comprobado'}); /* arranca: esa es la prueba */ api.hito('cap12_asedio','El asedio de la torre: terminaste el Teseo'); finale();
        api.combatientes.filter(c=>c.bando==='enemigo'&&c.activo&&!c.muerto).forEach(c=>api.derribar(c)); await api.esperar(4); },
      alTerminar:res=>{ CAMF.fin=true; CAMF.c=null; sendaEv('combate','asedio',{fase:'fin-combate',rondas:res.rondas,municion:res.municion}); T.lock(false); { const h=document.getElementById('help'); if(h) h.textContent='El Teseo está listo · W A S D para moverte · vuelve al banco y pulsa «¡Despegar!» (E o el botón naranja)'; }
        setTimeout(()=>{ if(!gone&&!avisoDespegue){ avisoDespegue=true; say('El Teseo está listo. Vuelve al banco: «¡Despegar!».'); } },8500); } });
    T.HOOKS.push(giros,camSigue); botonCam();
    window.__AS.combate=CB; window.__AS.obra=()=>FICHA_T; window.__AS.cob=COBR; window.__AS.cajas=cajas; window.__AS.zonas=ZON; window.__AS.cam=CAMF; }
  // ================= azoteas vecinas, cámara que sigue las actuaciones y el cruce de Nadine (solo por actuaciones) =================
  const ZON=[], RONDA_NADINE=3; let nT=0;
  const zonaDe=(x,z)=>ZON.find(r=>x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1)||null;
  const zonaId=c=>{ const q=CB.api.pos(c), r=zonaDe(q.x,q.z); return r?r.id:'nuestra'; };
  const libreV=(x,z)=>{ if(roofFree(x,z)) return true; const r=zonaDe(x,z); if(!r) return false; return x>r.x0+0.5&&x<r.x1-0.5&&z>r.z0+0.5&&z<r.z1-0.5&&!r.obs.some(o=>x>o[0]-0.3&&x<o[2]+0.3&&z>o[1]-0.3&&z<o[3]+0.3); };
  const sueloV=(x,z,y)=>{ const r=zonaDe(x,z); return r?r.y:(x>-12.5&&x<12.5&&z>-10.5&&z<10?YR:y); };
  function apartar(o,L,k){ if(!L.cen) return; const d=L.cen.clone().sub(L); d.y=0; d.normalize(); o.position.set(L.x+d.x*k,L.y,L.z+d.z*k); }
  /* Las azoteas vecinas salen de coberturas/torre.json (azoteasVecinas): piezas en coordenadas locales desde el centro de la azotea.
     Si la torre queda a más de ±3 m de nuestra azotea, se le adosa un anexo en la cara que mira a la nuestra. Devuelve cajas y puestos. */
  function montarVecinas(cfg){ const SC=window.SENDA_COMBATE, out={cajas:[],puestos:[],piezas:[],mallas:[]}; let e=null, w=null; const n0=dyn.children.length;
    const SOL2={parcial:1,solida:2,total:3}, mat={caseta:cm(0x3a3a40),chimenea:S(0x5a3a2e,0.9,0.1),deposito:S(0x4a5058,0.5,0.5),antena:cm(0x2a2a2e),maquina:S(0x6a6e72,0.6,0.4)};
    ((cfg&&cfg.lista)||[]).forEach(v=>{ const t=v.lado>0?tE:tW; if(!t) return;
      let x0=t[0]-t[2]/2, x1=t[0]+t[2]/2, z0=t[1]-t[3]/2, z1=t[1]+t[3]/2, y=t[4];
      if(Math.abs(y-YR)>3&&v.anexo){ const a=v.anexo; y=YR+a.altura;
        if(Math.abs(t[1])>Math.abs(t[0])){ const f=t[1]>0?z0:z1; x0=t[0]-a.ancho/2; x1=t[0]+a.ancho/2; if(t[1]>0){ z1=f; z0=f-a.fondo; } else { z0=f; z1=f+a.fondo; } }
        else { const f=t[0]>0?x0:x1; z0=t[1]-a.ancho/2; z1=t[1]+a.ancho/2; if(t[0]>0){ x1=f; x0=f-a.fondo; } else { x0=f; x1=f+a.fondo; } }
        addD(T.B(x1-x0,y+110,z1-z0),cm(0x34323a),(x0+x1)/2,(y-110)/2,(z0+z1)/2); }
      const cx=(x0+x1)/2, cz=(z0+z1)/2; addD(T.B(x1-x0,0.1,z1-z0),cm(0x2a2a2e),cx,y+0.05,cz); y+=0.1;
      const boxes=[], piezas=[], obs=[];
      const pon=(b,sol,nom)=>{ boxes.push(b); piezas.push({caja:b,solidez:sol,nombre:nom}); };
      // pretil de 0,9 m en el borde
      [[x0,z0,x1,z0+0.3],[x0,z1-0.3,x1,z1],[x0,z0,x0+0.3,z1],[x1-0.3,z0,x1,z1]].forEach(([a,b,c,d])=>{ addD(T.B(c-a,0.9,d-b),cm(0x45444a),(a+c)/2,y+0.45,(b+d)/2); pon([a,b,c,d,y,y+0.9],'parcial','el pretil'); if(cfg.pretil) out.piezas.push(Object.assign({id:'pretil_'+v.id,caja:[a,b,c,d,y,y+0.9]},cfg.pretil)); });
      (v.piezas||[]).forEach(pz=>{ const k=pz.caja, b=[cx+k[0],cz+k[1],cx+k[2],cz+k[3],y+k[4],y+k[5]], W2=b[2]-b[0], D2=b[3]-b[1], H2=b[5]-b[4], mx=(b[0]+b[2])/2, mz=(b[1]+b[3])/2;
        if(pz.tipo==='deposito'){ addD(T.C(Math.min(W2,D2)/2,Math.min(W2,D2)/2,H2-0.6,16),mat.deposito,mx,b[4]+0.6+(H2-0.6)/2,mz); [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([i,j])=>addD(T.B(0.1,0.6,0.1),mat.antena,mx+i*W2*0.3,b[4]+0.3,mz+j*D2*0.3)); }
        else if(pz.tipo==='antena'){ addD(T.C(0.06,0.1,H2,6),mat.antena,mx,b[4]+H2/2,mz); const pl=addD(new THREE.SphereGeometry(0.5,10,6,0,Math.PI*2,0,Math.PI/2),S(0x8a8e92,0.4,0.6),mx,b[4]+H2*0.7,mz); pl.rotation.x=Math.PI/2.4; addD(new THREE.SphereGeometry(0.09,6,4),bm(0xff3040),mx,b[5]+0.05,mz); }
        else { addD(T.B(W2,H2,D2),mat[pz.tipo]||mat.caseta,mx,b[4]+H2/2,mz); if(pz.tipo==='chimenea') addD(T.B(W2+0.15,0.12,D2+0.15),mat.antena,mx,b[5]+0.06,mz);
          if(pz.tipo==='caseta'){ const ex=cx+v.entrada.x, ez=cz+v.entrada.z, lmp=new THREE.PointLight(0xffb070,1.4,16,1.6); lmp.position.set(ex,y+2.3,ez); dyn.add(lmp); const fa=addD(new THREE.SphereGeometry(0.12,8,6),bm(0xffc080),ex,y+2.3,ez); if(DET) DET.pieza('farol.'+(v.id||cx.toFixed(0)),fa,{tipo:'luz',golpes:[1,1],luces:[lmp]}); } }
        pon(b,pz.solidez||'solida',pz.nombre); if(pz.material) out.piezas.push({id:pz.id,caja:b,material:pz.material,espesor_cm:pz.espesor_cm,resto:pz.resto}); obs.push(b); });
      const cajasZ=SC.espacio.marcarCajas(boxes,piezas,'solida'); out.cajas.push(...cajasZ);
      const L=new V3(cx+v.cable.x,y,cz+v.cable.z); L.cen=new V3(cx,y,cz);
      { const d=L.clone().sub(L.cen); d.y=0; d.normalize(); const q=L.clone(); while(q.x>x0&&q.x<x1&&q.z>z0&&q.z<z1) q.addScaledVector(d,0.5); q.addScaledVector(d,1.2); q.y-=10; L.low=q; }
      const zona={id:v.id,nombre:v.nombre,lado:v.lado,x0,z0,x1,z1,y,obs,cable:L,entrada:{x:cx+v.entrada.x,z:cz+v.entrada.z}}; ZON.push(zona);
      out.puestos.push(...SC.espacio.generarPuestos(cajasZ,{x:0,y:YR,z:0},{y,zona:[x0+0.6,z0+0.6,x1-0.6,z1-0.6],libre:libreV}));
      if(v.lado>0) e=L; else w=L; });
    out.mallas=dyn.children.slice(n0).filter(m=>m.isMesh); tender(e,w); return out; }
  function tirador(api,z,i){ const k=++nT, g=soldier(z.entrada.x+(i%2?0.8:-0.8),z.y,z.entrada.z); glb(g); g.rotation.y=Math.atan2(z.entrada.x,z.entrada.z);
    const s={g,st:'adv',vec:true,cd:0,v:1}; SOL.push(s); s.c=api.anadir({id:'t'+k,nombre:'Tirador '+k,corto:'T'+k,ficha:FT.f,perfil:FT.p,bando:'enemigo',obj:g}); return s.c; }
  const FT={}; // ficha y perfil del tirador (los pone iniciarTurnos)
  async function cruzaNadine(api,c){ const cuenta=(z,b)=>api.combatientes.filter(o=>o.bando===b&&o.activo&&!o.muerto&&zonaId(o)===z.id).length;
    const z=ZON.slice().sort((a,b)=>(cuenta(b,'enemigo')-cuenta(a,'enemigo'))||(cuenta(a,'pj')-cuenta(b,'pj')))[0], n=cuenta(z,'enemigo'); const cab=z.lado>0?CE:CW, o=AL.nadine; NADC=cab;
    api.decir('Nadine mira a '+z.nombre+(n?': '+n+(n===1?' tirador':' tiradores')+' allí.':'.')+' «Vuestro turno, chicos», ronronea, y salta al cable.'); CAMF.mira=z.cable.clone();
    const a0=o.position.clone(), p0=cab.getPoint(0), a1=new V3(p0.x-Math.sign(p0.x)*0.8,YR,p0.z), q=new V3();
    girar(o,Math.atan2(-(a1.x-a0.x),-(a1.z-a0.z)),12); ANI(o,'Jog_Fwd_Loop'); await api.tween(Math.max(0.3,Math.min(2,a0.distanceTo(a1)/7)),u=>o.position.lerpVectors(a0,a1,u));
    await api.tween(0.45,u=>{ o.position.lerpVectors(a1,p0,u); o.position.y+=Math.sin(u*Math.PI)*0.9; }); window.SFX&&SFX('clang'); ANI(o,'Crouch_Idle_Loop'); // encogida, deslizándose por el cable
    GIRO.delete(o); await api.tween(4.5,u=>{ const k=u*u*(3-2*u); cab.getPoint(k,q); o.position.copy(q); const d=cab.getTangent(Math.min(0.99,Math.max(0.01,k))); o.rotation.y=Math.atan2(-d.x,-d.z); });
    const e=cab.getPoint(1), f=z.cable.clone(); apartar({position:f},z.cable,1.2); await api.tween(0.45,u=>{ o.position.lerpVectors(e,f,u); o.position.y+=Math.sin(u*Math.PI)*0.7; });
    o.position.copy(f); ANI(o,'Sword_Idle'); c.posicionado=false; api.log('Nadine cruza por el cable a '+z.nombre+' (gasta su actuación).','mov'); }
  // la cámara sigue las actuaciones de la IA (C o 🎥 para quitarlo); en la tuya vuelve a tus ojos
  // seguimiento de cámara: amortiguación exponencial (independiente de los fps) y lenta, para que el cambio de actor no dé latigazos
  const CAM_POS=1.3, CAM_MIRA=1.6, CAM_ENTRA=1.2; // la mitad que en la 1.5.1: Miguel la notaba aún rápida (17/12)
  // cámara que sigue las actuaciones: la común de combate.js; sin ella (sin #asedio), un estado quieto para que la mano se vea
  const CAMF=TURNOS&&SENDA_COMBATE.escena?SENDA_COMBATE.escena.camara({ THREE, cam, api:()=>CB&&CB.api, vista:()=>T.p, mirarPorDefecto:new V3(0,YR,0), vel:{pos:CAM_POS,mira:CAM_MIRA,entra:CAM_ENTRA}, scene })
    :{on:false,c:null,k:0,mira:null,fin:false,tick:()=>0,enfocar(){},alternar(){ return false; }};
  // giros amortiguados: nadie se da la vuelta de golpe (apuntar, rodar, encararse); el desplazamiento ya gira solo con SENDA_MODELO.ruta
  const GIRO=new Map(); function girar(G,yaw,vel){ if(G) GIRO.set(G,{y:yaw,v:vel||9}); }
  function giros(dt){ GIRO.forEach((g,G)=>{ let da=g.y-G.rotation.y; da=Math.atan2(Math.sin(da),Math.cos(da)); if(Math.abs(da)<0.005){ G.rotation.y=g.y; GIRO.delete(G); return; } G.rotation.y+=da*(1-Math.exp(-dt*g.v)); }); }
  function camSigue(dt){ if(gone||!CB){ if(gone) MANO.ver(false); return; }
    AGY+=(AGACH-AGY)*Math.min(1,dt*8); if(AGY>0.005) cam.position.y-=0.7*AGY; CAMF.tick(dt); mano(); }
  function botonCam(){ const b=mk('🎥','Cámara: seguir las actuaciones (C)',16,200,()=>alterna()); b.setAttribute('aria-pressed',String(CAMF.on)); const pinta=()=>{ b.style.opacity=CAMF.on?1:0.45; b.setAttribute('aria-pressed',String(CAMF.on)); b.title=CAMF.on?'La cámara sigue las actuaciones (C para quitarlo)':'Cámara fija en tus ojos (C para seguir las actuaciones)'; }; pinta();
    function alterna(){ CAMF.alternar(); pinta(); }
    addEventListener('keydown',ev=>{ if(ev.code==='KeyC'&&!ev.repeat) alterna(); }); }
  const MAINH=T.HOOKS[T.HOOKS.length-1]; window.__ASsol=()=>SOL; window.__AS={DET,huella,ff(sec){ const H=MAINH; for(let i=0;i<sec*20;i++) H(0.05); },get s(){ return {t,hp,prog,cut,done,gone,lost,sol:SOL.map(s=>s.st)}; }, prog(v){ prog=v; }, cut:()=>cutStair(), go:()=>takeoff(), aterriza:()=>aterrizaNadine(), get SH(){ return SH; }, AL, hp(v){ hp=v; }, get cam(){ return CAMF; }};
})();
