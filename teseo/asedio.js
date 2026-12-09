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
  const VEL=Math.min(20,Math.max(1,+new URLSearchParams(location.search).get('vel')||1)); // ?vel=N acelera el combate (pruebas)
  const {THREE,scene,dyn,cam,YR,SXM,SX1,SZ0,SZ1,W,OB,PEOPLE,BECKY,TL,TOWERS,say,sendaEv,keys}=T, V3=THREE.Vector3, R=Math.random;
  const bm=(c,o)=>{ const m=new THREE.MeshBasicMaterial(Object.assign({color:c},o||{})); m.toneMapped=false; return m; }, S=T.S, cm=T.cm;
  const addD=(geo,mat,x,y,z,par)=>{ const m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); (par||dyn).add(m); return m; };
  // ---------- escena: de noche, sin vecinos ni federales; el Teseo arriba, en su hangar improvisado ----------
  T.setNight(true); dyn.children.forEach(o=>o.visible=false); if(TL.v) TL.v.visible=false; { const h=document.getElementById('help'); if(h) h.textContent=TURNOS?'Combate por actuaciones · en tu actuación, W A S D dentro del círculo verde y elige en el panel (teclas 1–9) · arrastra para mirar':'W A S D para moverte · F o ⚔ vibroespada · Q o ⚡ aceleración nerviosa · E o el botón naranja para actuar · quédate junto al banco para terminar el Teseo'; }
  ['bnoche','bsube'].forEach(id=>{ const e=document.getElementById(id); if(e) e.style.display='none'; });
  { const rn=document.getElementById('rn'), ra=document.getElementById('ra'); if(rn) rn.textContent='El asedio de la torre'; if(ra) ra.textContent='Oasis · azotea · caps. 12–13'; }
  scene.add(cam);
  const SH=new THREE.Group(); SH.position.set(-6.7,YR,4.2); dyn.add(SH); // el Teseo: chatarra vectorial, morro hacia −x
  { const hull=S(0x3c4046,0.7,0.45), pan=[S(0x6a3a22,0.4,0.7),S(0x2a3a4a,0.5,0.55),S(0x5a5a48,0.5,0.6)], dk=cm(0x1a1c20), a=(g,m,x,y,z,rx,ry,rz)=>{ const o=new THREE.Mesh(g,m); o.position.set(x,y,z); o.rotation.set(rx||0,ry||0,rz||0); SH.add(o); return o; };
    a(T.B(6.4,1.7,3.0),hull,0.3,1.45,0); a(new THREE.ConeGeometry(1.5,2.6,10),hull,-4.2,1.45,0,0,0,Math.PI/2).scale.set(1,1,0.68);
    a(new THREE.SphereGeometry(1.0,16,10,0,Math.PI*2,0,Math.PI/2),S(0x8fd8ff,0.2,0.1,{transparent:true,opacity:0.55}),-2.4,2.25,0).scale.set(1.5,0.7,0.9);
    for(let k=0;k<6;k++) a(T.B(1.1,0.05,1.2),pan[k%3],-2+k*1.05,2.32,(k%2?0.6:-0.6));
    [1,-1].forEach(sg=>{ a(T.C(0.62,0.7,3.8,14),hull,0.6,1.25,sg*2.15,0,0,Math.PI/2); a(T.C(0.5,0.42,0.3,14),dk,2.62,1.25,sg*2.15,0,0,Math.PI/2); a(new THREE.CircleGeometry(0.36,14),bm(0x4fa8d8),2.78,1.25,sg*2.15,0,Math.PI/2,0); a(T.B(2.2,0.12,0.9),hull,0.4,1.3,sg*1.6);
      a(T.B(1.2,0.9,0.08),pan[1],2.6,2.4,sg*0.9,0,0,-0.4); a(T.C(0.06,0.06,0.6,6),dk,-1.5,0.3,sg*1.1); a(T.C(0.06,0.06,0.6,6),dk,2.0,0.3,sg*1.1); });
    a(T.B(2.2,0.08,2.2),dk,4.1,0.42,0,0,0,0.38); // rampa trasera bajada
    a(T.B(0.06,1.5,2.6),dk,3.52,1.45,0); a(T.B(0.08,1.2,1.8),S(0x1a1410,0.3,0.8),3.54,1.2,0); const hl=a(T.B(0.04,1.15,1.75),bm(0xffb060,{transparent:true,opacity:0.25}),3.57,1.2,0);
    [[0.5,-1.0],[0.5,1.0],[2.1,-1.0],[2.1,1.0]].forEach(([y,z])=>a(T.B(0.05,0.18,0.5),pan[(y*2|0)%3],3.56,y,z)); for(let k=0;k<5;k++) a(T.B(0.02,0.04,1.2),dk,3.56,1.9+k*0.07,0);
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
  // dos edificios vecinos para los cables de escape (este y oeste)
  function pick(sg){ let b=null, bd=1e9; TOWERS.forEach(t=>{ if(sg*t[0]<40) return; const d=Math.hypot(t[0],t[1]-8); if(d<bd){ bd=d; b=t; } }); return b; }
  function ledge(t,sg){ const fx=t[0]-sg*t[2]/2, Ly=Math.min(t[4],YR-2), p=new V3(fx-sg*1.4,Ly,t[1]); addD(T.B(3.2,0.3,4),cm(0x3a3a40),fx-sg*1.5,Ly-0.15,t[1]); addD(T.B(3.2,0.3,4),cm(0x3a3a40),fx-sg*1.5,Ly-10.15,t[1]+1); p.low=new V3(fx-sg*1.4,Ly-10,t[1]+1); return p; }
  const tE=pick(1), tW=pick(-1); const LE=tE?ledge(tE,1):new V3(80,YR-2,-4), LW=tW?ledge(tW,-1):new V3(-80,YR-2,4); if(!LE.low) LE.low=LE.clone().add(new V3(0,-10,1)); if(!LW.low) LW.low=LW.clone().add(new V3(0,-10,1));
  const cable=(a,b)=>{ const m=a.clone().lerp(b,0.5); m.y-=5; const c=new THREE.QuadraticBezierCurve3(a,m,b); dyn.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(c.getPoints(30)),new THREE.LineBasicMaterial({color:0x2a2426}))); return c; };
  const CE=cable(new V3(12.1,YR+1.3,-2.4),LE.clone().add(new V3(0,1.9,0))), CW=cable(new V3(-12.1,YR+1.3,-3.4),LW.clone().add(new V3(0,1.9,0)));
  // soldados corporativos (suposición de aspecto: armadura gris oscura, visor rojo; el capítulo no dice qué corporación)
  const SA=S(0x2e3236,0.5,0.5), SB=S(0x1a1c20,0.4,0.6), SV=bm(0xff3040);
  function soldier(x,y,z){ const g=new THREE.Group(); g.position.set(x,y,z); dyn.add(g); const a=(ge,m,px,py,pz)=>{ const o=new THREE.Mesh(ge,m); o.position.set(px,py,pz); g.add(o); return o; };
    const lg=[a(T.B(0.18,0.85,0.2),SB,0.12,0.43,0),a(T.B(0.18,0.85,0.2),SB,-0.12,0.43,0)]; a(T.B(0.5,0.62,0.32),SA,0,1.18,0); a(T.B(0.54,0.2,0.36),SB,0,0.86,0); a(new THREE.SphereGeometry(0.17,10,8),SA,0,1.66,0); a(T.B(0.26,0.07,0.06),SV,0,1.68,-0.15);
    a(T.B(0.08,0.1,0.75),SB,0.22,1.25,-0.35); g.userData.lg=lg; return g; }
  // en la azotea, el soldado GLB de la otra línea (si carga): gris corporativo con visor rojo; si no, se queda la figura sencilla
  const CORP={uniforme:0x2e3236,blindaje:0x45494e,mecanica:0x1a1c20,correaje:0x22201c,ojos:{color:0xff3040,emissive:0xff2030}};
  function glb(g){ if(!window.SENDA_MODELO) return; SENDA_MODELO.poner('modelos/soldado_prueba.glb',[g],{altura:1.85,anim:'walk'}).then(ok=>{ if(ok) SENDA_MODELO.tinte(g,CORP); }); }
  const ANI=(g,n)=>window.SENDA_MODELO&&g.userData.modelo&&SENDA_MODELO.anim(g,n);
  const BASE=[]; for(let i=0;i<12;i++){ const x=-8+R()*30, z=i<6?14+R()*12:10+R()*6; const g=soldier(x>12&&z<12?x+6:x,0,z); g.rotation.y=Math.PI+(R()-0.5); BASE.push(g); }
  // ---------- efectos ----------
  const BEAMS=[]; function beam(a,b,c,life){ const d=b.clone().sub(a), L=d.length(); const m=new THREE.Mesh(T.B(0.05,0.05,L),bm(c,{transparent:true,opacity:0.95,blending:THREE.AdditiveBlending,depthWrite:false})); m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); dyn.add(m); BEAMS.push([m,life||0.12]); }
  const FL=[]; function flash(p,c,i,life){ const l=new THREE.PointLight(c,i,40,1.6); l.position.copy(p); dyn.add(l); const s=addD(new THREE.SphereGeometry(0.6,10,8),bm(c,{transparent:true,opacity:0.9,depthWrite:false}),p.x,p.y,p.z); FL.push([l,s,life,life,i]); }
  const ov=document.createElement('div'); ov.style.cssText='position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:40;transition:none'; document.body.appendChild(ov);
  const vg=document.createElement('div'); vg.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:39;opacity:0;box-shadow:inset 0 0 160px 40px rgba(95,224,255,.55)'; document.body.appendChild(vg);
  const hurt=document.createElement('div'); hurt.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:39;opacity:0;box-shadow:inset 0 0 180px 60px rgba(200,20,20,.7)'; document.body.appendChild(hurt);
  const hud=document.createElement('div'); hud.className='card'; hud.setAttribute('aria-live','off'); hud.style.cssText='position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:30;padding:8px 14px;font:700 14px Inter,sans-serif;display:flex;gap:14px;align-items:center;white-space:nowrap'; document.body.appendChild(hud);
  const mk=(txt,lab,right,bottom,fn)=>{ const b=document.createElement('button'); b.type='button'; b.textContent=txt; b.setAttribute('aria-label',lab); b.style.cssText=`position:fixed;right:${right}px;bottom:${bottom}px;z-index:30;width:58px;height:58px;border-radius:50%;border:2px solid #5fe0ff;background:#10202a;color:#e8f6ff;font:700 22px Inter,sans-serif;cursor:pointer`; b.addEventListener('click',fn); document.body.appendChild(b); return b; };
  if(!TURNOS){ mk('⚔','Vibroespada (F)',16,130,()=>swing()); mk('⚡','Aceleración nerviosa (Q)',84,130,()=>accel());
    addEventListener('keydown',e=>{ if(e.code==='KeyF') swing(); if(e.code==='KeyQ') accel(); }); }
  // la vibroespada, en mano (la runa de ilusión ya no la disimula)
  const SW=new THREE.Group(); SW.position.set(0.38,-0.36,-0.62); cam.add(SW); { const bl=new THREE.Mesh(T.B(0.035,0.012,1.0),bm(0x9fefff)); bl.position.z=-0.5; SW.add(bl); const h=new THREE.Mesh(T.C(0.03,0.03,0.24,8),cm(0x3a2a1a)); h.rotation.x=Math.PI/2; h.position.z=0.1; SW.add(h); SW.rotation.set(0.5,0.25,0.3); }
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
  let t=0, hp=100, lastHit=-9, prog=0, slow=0, slowCd=0, swingT=0, swingCd=0, cut=false, cutT=0, done=false, gone=false, lost=false, spawnN=0, nextSpawn=16, firstHit=false, tipQ=false, end=0, tk=-1;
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
  function swing(){ if(swingCd>0||gone||lost) return; swingCd=0.45; swingT=0.3; const {px,pz,py,yaw}=T.p, fx=-Math.sin(yaw), fz=-Math.cos(yaw);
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
    if(TURNOS) setTimeout(()=>AL.nadine.position.set(-6.4,YR+3.15,4.2),2500); else zip(AL.nadine,CE,AL.nadine.userData.u||0.5,0,3,0,()=>{ AL.nadine.position.set(-6.4,YR+3.15,4.2); });
    if(BG) BG.userData.back=0; }
  function takeoff(){ if(gone) return; gone=true; tk=0; T.lock(true); T.act(null); SW.visible=false; window.SFX&&SFX.engine&&SFX.engine(0.9,true); sendaEv('combate','asedio',{fase:'despegue'}); sendaEv('vehiculo','teseo',{estado:'despegue'});
    say('El Teseo ruge. Despegáis, y la torre que llamasteis hogar se viene abajo detrás. Y no pilotas tú: pilota Miguel.'); }
  function lose(){ lost=true; T.lock(true); sendaEv('combate','asedio',{fase:'derrota'}); card('Te superan en la azotea','Eran demasiados y la nave aún no estaba lista. Inténtalo otra vez: corta la escalera pronto, ponte a cubierto tras el Teseo y usa la aceleración nerviosa (Q) cuando lleguen varios.',[['Reintentar',()=>location.reload()]]); }
  function card(h,p,btns){ const c=document.createElement('div'); c.className='card'; c.setAttribute('role','dialog'); c.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:50;max-width:min(520px,92vw);padding:20px 22px;font:15px/1.5 Inter,sans-serif';
    c.innerHTML=`<h2 style="margin:0 0 8px;font:700 22px 'Barlow Condensed',Inter,sans-serif;color:var(--amb)">${h}</h2><p style="margin:0 0 14px">${p}</p>`; const r=document.createElement('div'); r.style.cssText='display:flex;gap:10px;flex-wrap:wrap';
    btns.forEach(([l,f])=>{ const b=document.createElement('button'); b.type='button'; b.textContent=l; b.style.cssText='font:700 15px Inter,sans-serif;min-height:44px;padding:8px 16px;border-radius:8px;border:0;background:var(--amb);color:#1a1205;cursor:pointer'; b.addEventListener('click',f); r.appendChild(b); }); c.appendChild(r); document.body.appendChild(c); r.firstChild.focus(); }
  // ---------- bucle ----------
  const tmp=new V3();
  T.HOOKS.push(dt=>{ t+=dt; const {px,pz,py,yaw}=T.p; if(slow>0) slow-=dt; if(slowCd>0) slowCd-=dt; if(swingCd>0) swingCd-=dt; vg.style.opacity=slow>0?Math.min(1,slow):0;
    while(TL2.length&&TL2[0][0]<=t){ TL2.shift()[1](); }
    ov.style.opacity=Math.max(0,(+ov.style.opacity||0)-dt*0.5);
    // aliados en los cables
    for(let i=ZIP.length-1;i>=0;i--){ const z=ZIP[i]; z.u+=dt/z.dur; const u=Math.min(1,z.u), s=z.from+(z.to-z.from)*u; z.c.getPoint(s,tmp); z.o.position.set(tmp.x,tmp.y+z.hang,tmp.z); z.o.userData.u=s; if(z.u>=1){ ZIP.splice(i,1); if(z.done) z.done(); } }
    if(!TURNOS&&t>10&&!done&&!ZIP.some(z=>z.o===AL.nadine)){ const u=AL.nadine.userData.u||0.55; zip(AL.nadine,CE,u,u>0.5?0.15+R()*0.2:0.6+R()*0.3,2+R()*1.5,0); }
    // tiradores aliados y soldados de abajo
    if(!TURNOS&&t>12&&!done&&R()<dt*0.9){ const g=BASE[(R()*BASE.length)|0], who=R()<0.5?AL.isthar:AL.miguel; if(who.visible&&!(who===AL.miguel&&t>72)){ const a=who.position.clone().add(new V3(0,1.3,0)), b=g.position.clone().add(new V3(0,1,0)); beam(a,b,who===AL.isthar?0x5fe0ff:0xffb648); window.SFX&&R()<0.3&&SFX('laser'); } }
    if(t>8&&!done&&R()<dt*(TURNOS?0.35:1.2)){ /* los de abajo disparan a ciegas: ambiente, en el combate por actuaciones no cuentan */ const g=BASE[(R()*BASE.length)|0], tg=[AL.nadine,AL.isthar,AL.miguel][(R()*3)|0]; beam(g.position.clone().add(new V3(0,1.3,0)),tg.position.clone().add(new V3((R()-0.5)*3,1+R()*2,(R()-0.5)*3)),0xff3040); }
    // Miguel cae; Becky va por él y vuelve al final
    if(AL.miguel.userData.fall!=null&&AL.miguel.userData.fall<1){ const f=AL.miguel.userData.fall=Math.min(1,AL.miguel.userData.fall+dt/1.4); AL.miguel.position.lerpVectors(LE,LE.low,f*f); AL.miguel.rotation.z=f*1.4; }
    if(BG&&BG.userData.fly!=null&&BG.userData.back==null){ const f=BG.userData.fly+=dt; const P0=new V3(8.6,YR+0.7,1.6), P1=new V3(16,YR+4,0), P2=LE.low.clone().add(new V3(0,0.8,0)), HV=new V3(30,YR+3,-8);
      if(f<4) BG.position.lerpVectors(f<1.5?P0:P1,f<1.5?P1:P2,f<1.5?f/1.5:(f-1.5)/2.5); else if(f<6){ BG.position.copy(P2); if(f>5) AL.miguel.visible=false; if(f>5&&!BG.userData.said){ BG.userData.said=1; say('«Lo tengo», suena la voz sintetizada de Becky. «Está vivo. Herido, pero vivo.»'); } }
      else if(f<9) BG.position.lerpVectors(P2,HV,(f-6)/3); else BG.position.set(HV.x,HV.y+Math.sin(t*2)*0.3,HV.z); BG.rotation.y=Math.atan2(-(LE.x-8.6),-(LE.z-1.6))+Math.PI/2; }
    if(BG&&BG.userData.back!=null){ const f=BG.userData.back+=dt; const a=BG.userData.from||(BG.userData.from=BG.position.clone()), b=new V3(-1.6,YR+0.9,4.2); if(f<4) BG.position.lerpVectors(a,b,f/4); else BG.visible=false; }
    // el trabajo en la nave
    if(!TURNOS&&!done&&!lost){ const near=Math.hypot(px-CON.x,pz-CON.z)<2.6&&py>YR-0.3; if(near) prog=Math.min(100,prog+dt*100/230); CON.sc.material.color.set(near?0x7dff9a:0x5fe0ff); if(prog>=100) finale(); }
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
            const b=new V3(px+(hit?0:(R()-0.5)*2.5),py+1.4+(hit?0:(R()-0.5)*1.2),pz+(hit?0:(R()-0.5)*2.5)); beam(a,b,0xff3040); window.SFX&&SFX('laser');
            if(hit){ hp-=7; lastHit=t; hurt.style.opacity=0.9; window.SFX&&SFX('impact'); if(!firstHit){ firstHit=true; rain.visible=true; say('Un martillazo en el hombro: el chaleco absorbe el disparo y huele a plástico fundido. Empieza a llover. Sigues vivo.'); } else if(!tipQ&&hp<70){ tipQ=true; say('Pulsa Q (o ⚡) para la aceleración nerviosa: todo se ralentiza unos segundos. F (o ⚔) para la vibroespada.'); } if(hp<=0) lose(); } } } }
      else if(s.st==='down'){ s.t+=dt; if(s.t<0.4){ p.x+=s.kx*dt; p.z+=s.kz*dt; } if(!g.userData.modelo) g.rotation.x=Math.max(-Math.PI/2,g.rotation.x-dt*6); // con el GLB, ya cae él (Death01)
        if(p.x>11.9||p.x<-11.7||p.z<-9.9||p.z>9.2){ s.st='fall'; s.vy=1; } else if(s.t>10){ g.visible=false; SOL.splice(i,1); } }
      else if(s.st==='fall'){ s.vy=(s.vy||0)-9.8*dt; p.y+=s.vy*dt; g.rotation.x-=dt*3; if(p.y<-30){ dyn.remove(g); SOL.splice(i,1); } } }
    // la escalera cortada cae
    if(cut){ cutT+=dt; T.TOPF.forEach(m=>{ if(!m.visible) return; m.userData.v-=9.8*dt; m.position.y+=m.userData.v*dt; m.rotation.z+=dt*0.6; if(m.position.y<-40) m.visible=false; }); }
    // efectos
    for(let i=BEAMS.length-1;i>=0;i--){ BEAMS[i][1]-=dt; BEAMS[i][0].material.opacity=Math.max(0,BEAMS[i][1]*8); if(BEAMS[i][1]<=0){ dyn.remove(BEAMS[i][0]); BEAMS.splice(i,1); } }
    for(let i=FL.length-1;i>=0;i--){ const f=FL[i]; f[2]-=dt; const k2=Math.max(0,f[2]/f[3]); f[0].intensity=f[4]*k2; f[1].material.opacity=k2*0.9; f[1].scale.setScalar(1+(1-k2)*4); if(f[2]<=0){ dyn.remove(f[0]); dyn.remove(f[1]); FL.splice(i,1); } }
    if(rain.visible){ rain.position.set(px,py-8,pz); const a=rg.attributes.position.array; for(let i=0;i<RN;i++){ let y=a[i*6+1]-dt*20; if(y<0) y+=25; a[i*6+1]=y; a[i*6+4]=y-0.5; } rg.attributes.position.needsUpdate=true; }
    if(!TURNOS&&t-lastHit>4&&hp<100&&!lost) hp=Math.min(100,hp+dt*4); hurt.style.opacity=Math.max(0,(+hurt.style.opacity||0)-dt*1.5);
    // la espada: balanceo
    if(swingT>0){ swingT-=dt; const u=1-swingT/0.3; SW.rotation.set(0.5-Math.sin(u*Math.PI)*1.4,0.25+u*-1.2,0.3); } else SW.rotation.set(0.5,0.25,0.3);
    // despegue y derrumbe
    if(gone){ tk+=dt; const up=Math.min(1,tk/3); SH.position.set(-6.7-Math.max(0,tk-2)*Math.max(0,tk-2)*1.2,YR+up*up*10+Math.max(0,tk-3)*4,4.2+Math.sin(tk*1.3)*Math.min(1,tk)*1.5); SH.rotation.set(Math.sin(tk*2)*0.06,Math.max(0,tk-2)*0.08,Math.sin(tk*1.7)*0.12);
      if(AL.nadine.visible) AL.nadine.position.set(SH.position.x+0.3,SH.position.y+3.15,SH.position.z);
      if(tk>1.5&&DEB.length<90&&R()<dt*40){ const d=addD(T.B(1+R()*2.5,0.8+R()*2,1+R()*5),[T.M.cont[(R()*6)|0],SA,cm(0x4a4644)][(R()*3)|0]||SA,-11+R()*24,YR-R()*12,-10+R()*18); d.userData.v=-R()*2; d.userData.r=new V3(R()-0.5,R()-0.5,R()-0.5); DEB.push(d); if(R()<0.1) window.SFX&&SFX('boom',{big:R()<0.5}); }
      DEB.forEach(d=>{ d.userData.v-=9.8*dt; d.position.y+=d.userData.v*dt; d.rotation.x+=d.userData.r.x*dt*2; d.rotation.z+=d.userData.r.z*dt*2; });
      if(tk>1.5&&tk<1.6){ flash(new V3(0,6,0),0xffa060,40,3); }
      if(R()<dt*5&&tk<7) beam(new V3(-6+R()*30,0.5,10+R()*15),SH.position.clone().add(new V3((R()-0.5)*8,(R()-0.5)*5,(R()-0.5)*8)),0xff3040,0.15);
      const cp=new V3(14,YR+6+tk*1.2,18+tk*0.8); cam.position.copy(cp); cam.lookAt(SH.position.x*0.6+4*0.4,SH.position.y-2,SH.position.z*0.6); cam.position.x+=(R()-0.5)*0.15*Math.max(0,4-tk); cam.position.y+=(R()-0.5)*0.15*Math.max(0,4-tk);
      if(tk>8.5) ov.style.background='#000', ov.style.opacity=Math.min(1,(tk-8.5)/1.5)+0.001;
      if(tk>10.2&&!SH.userData.card){ SH.userData.card=1; window.SFX&&SFX.engine&&SFX.engine(0); sendaEv('combate','asedio',{fase:'fin'});
        card('Desperté con el olor a tierra húmeda','Subisteis tanto que el aire se escapó por las rendijas del Teseo y os desmayasteis. Miguel, con su casco de piloto federal, os llevó hasta el bosque junto a la finca. Estáis vivos, todos. Y Totovía os espera… de uniforme.',[['Ir a la finca',()=>location.href='finca.html#despertar'],['Repetir el asedio',()=>location.reload()]]); } }
    // marcador
    if(CB) CB.tick(dt);
    const mm=Math.floor(t/60), ss=Math.floor(t%60);
    if(TURNOS) hud.style.display='none'; else hud.innerHTML=`<span style="color:#7dff9a">TESEO ${Math.floor(prog)}%</span><span>⏱ ${mm}:${String(ss).padStart(2,'0')}</span><span style="color:${hp<40?'#ff6a6a':'#ffd9a0'}">♥ ${Math.max(0,Math.round(hp))}</span><span style="color:#5fe0ff;opacity:${slowCd>0?0.4:1}">⚡${slowCd>0?Math.ceil(slowCd):''}</span>${cut?'':'<span style="color:#ffb648">Escalera intacta</span>'}`;
  });
  // ================= combate por actuaciones (torre.html#asedio) =================
  let CB=null;
  if(TURNOS) iniciarTurnos();
  async function iniciarTurnos(){
    const SC=window.SENDA_COMBATE, get=u=>fetch('combate/'+u).then(r=>{ if(!r.ok) throw new Error(u+' ('+r.status+')'); return r.json(); });
    const NF=['hacedor','isthar','miguel_jr','becky','luis','nadine','soldado_corporativo'], NP=['becky','miguel','isthar','luis','nadine','soldado'], F={}, P={}; let COB;
    try{ (await Promise.all(NF.map(n=>get('fichas/'+n+'.json')))).forEach((j,i)=>F[NF[i]]=j); (await Promise.all(NP.map(n=>get('perfiles/'+n+'.json')))).forEach((j,i)=>P[NP[i]]=j); COB=await get('coberturas/torre.json'); }
    catch(e){ card('No se pudo cargar el combate','Faltan las fichas de combate: '+e.message+'. Puedes jugar el asedio en tiempo real.',[['Asedio en tiempo real',()=>{ location.hash='#asedio-accion'; location.reload(); }]]); return; }
    // coberturas: las cajas OB de torre.html (las que llegan a la altura de la azotea) con la solidez marcada a mano
    const cajas=SC.espacio.marcarCajas(OB.filter(o=>o[5]>YR-6),COB.piezas,COB.solidezPorDefecto);
    let primerImpacto=false, fallos=0, nS=0, avisoDespegue=false;
    const c3=(c,h)=>{ const q=CB.api.pos(c); return new V3(q.x,q.y+h,q.z); };
    const colorDe=c=>c.bando==='enemigo'?0xff3040:c.id==='isthar'?0x5fe0ff:c.id==='luis'?0xc89fff:0xffb648;
    const ANIM={andar:'walk',correr:'walk',quieto:'Pistol_Aim_Neutral',apuntar:'Pistol_Aim_Neutral',disparo:'Pistol_Shoot',golpe:'Pistol_Shoot'};
    const E={ THREE, scene, camara:cam, cajas, libre:(x,z)=>roofFree(x,z), sueloEn:()=>YR,
      posJugador:()=>{ const q=T.p; return {x:q.px,y:q.py,z:q.pz}; }, colocarJugador:q=>T.setP({px:q.x,pz:q.z}), bloquearJugador:v=>T.lock(v), decir:x=>say(x),
      disparo(a,b,r,tipo){ const pa=c3(a,a.jugador?1.25:1.3), pb=c3(b,(b.ficha.alto||1.75)*0.62);
        if(tipo==='cc'){ if(a.jugador) swingT=0.3; window.SFX&&SFX(r.impacto?'hit':'clang'); if(r.impacto) flash(pb,0xffffff,4,0.2); return; }
        if(!r.impacto&&!r.exito){ pb.x+=(R()-0.5)*2.4; pb.y+=(R()-0.5)*1.2; pb.z+=(R()-0.5)*2.4; }
        beam(pa,pb,colorDe(a)); window.SFX&&SFX('laser'); if(r.impacto&&!b.jugador) flash(pb,0xffa060,3,0.25); },
      anim(c,n){ if(c.bando==='enemigo'&&c.obj) ANI(c.obj,ANIM[n]||'idle'); },
      mirar(c){ if(c.bando==='enemigo'&&c.obj){ const q=T.p; c.obj.rotation.y=Math.atan2(-(q.px-c.obj.position.x),-(q.pz-c.obj.position.z)); } },
      caer(c){ const s=SOL.find(x=>x.c===c); if(s){ s.st='down'; s.t=0; s.kx=s.kz=0; } },
      herido(c){ if(!c.jugador) return; hurt.style.opacity=0.9; window.SFX&&SFX('impact');
        if(!primerImpacto){ primerImpacto=true; rain.visible=true; say('Un martillazo en el hombro: el chaleco absorbe el disparo y huele a plástico fundido. Empieza a llover. Sigues vivo.'); } },
      iluminar(b,t){ beam(c3(b,0.1),c3(t,1.2),0x9fefff,0.7); },
      implante(){ slow=1.5; window.SFX&&SFX('turbo'); } };
    function llegaSoldado(api){ return new Promise(res=>{ const s=spawn(); const k=++nS;
      s.llega=()=>{ s.llega=null; s.c=api.anadir({id:'s'+k,nombre:'Soldado '+k,corto:'S'+k,ficha:F.soldado_corporativo,perfil:P.soldado,bando:'enemigo',obj:s.g}); res(true); };
      s.nollega=()=>{ s.nollega=null; res(false); }; }); }
    async function trabajar(api,yo){ const n=api.nivel(yo), t=api.tirar({habilidad:yo.ficha.habilidades.mecanica,herida:n==='muerto'?'tullido':n});
      CON.sc.material.color.set(0x7dff9a); window.SFX&&SFX('clang');
      if(t.exito){ const g=api.progreso(t.grados); prog=Math.min(100,g/12*100); api.flotar(yo,'+'+t.grados,'impacto'); api.log('Trabajas en el Teseo (Mecánica '+t.tiradaTexto+' contra '+t.efectiva+'%): +'+t.grados+(t.grados===1?' grado':' grados')+' → '+Math.min(g,12)+'/12','impacto'); }
      else { fallos++; api.flotar(yo,'falla','fallo'); api.log('Trabajas en el Teseo (Mecánica '+t.tiradaTexto+' contra '+t.efectiva+'%): una pieza no encaja. Pierdes el tiempo y otro soldado aprovecha para subir.','fallo'); }
      await api.esperar(1.1); CON.sc.material.color.set(0x5fe0ff); }
    BG&&BG.position.set(8.6,YR+0.7,1.6);
    const cmb=[{ficha:F.hacedor,bando:'pj',jugador:true,canon:true,arma:'vibroespada'},
      {ficha:F.nadine,perfil:P.nadine,bando:'pj',canon:true,obj:AL.nadine},
      {ficha:F.miguel_jr,perfil:P.miguel,bando:'pj',canon:true,obj:AL.miguel,fijo:true},
      {ficha:F.isthar,perfil:P.isthar,bando:'pj',canon:true,obj:AL.isthar,fijo:true,arma:'fusil'},
      {ficha:F.luis,perfil:P.luis,bando:'pj',canon:true,obj:AL.luis,fijo:true}];
    if(BG) cmb.push({ficha:F.becky,perfil:P.becky,bando:'pj',canon:true,obj:BG,fijo:true});
    CB=SC.iniciar({ escena:E, combatientes:cmb, velocidad:VEL, puestos:COB.puestos.map(q=>({x:q.x,z:q.z,y:YR,nota:q.nota})),
      objetivo:{id:'teseo',texto:'TESEO',meta:12},
      canon:{ suelo:true, eventos:[
        {ronda:1,fn:async api=>{ say('Treinta y dos soldados de élite abajo. Vosotros cinco arriba. «Dadme cinco minutos», les pides. «Te daremos más», ronronea Nadine.'); sendaEv('combate','asedio',{fase:'inicio',modo:'actuaciones'});
          await api.esperar(2.5); flash(new V3(4,1,18),0xffffff,60,3.5); ov.style.opacity=1; window.SFX&&SFX('boom',{big:true}); BASE.forEach(g=>g.rotation.z=(R()-0.5)*0.5);
          say('La granada de fósforo blanco: el mundo se vuelve blanco y sus visores nocturnos se saturan. ¡Ahora!'); zip(AL.miguel,CE,0,1,5); zip(AL.isthar,CW,0,1,5); zip(AL.luis,CE,0,1,5.5);
          await api.esperar(5.5); say('Te quedas atrás: alguien tiene que terminar la nave. En tu actuación, junto al banco: «Trabajar en el Teseo».'); }},
        {ronda:4,fn:async api=>{ const m=api.buscar('miguel'); if(!m||!m.activo) return; m.armas.forEach(a=>{ if(a.tipo==='distancia') a.rota=true; });
          flash(AL.miguel.position.clone().add(new V3(0,1.3,0)),0x9fd8ff,8,0.5); say('La pistola de Miguel chisporrotea y se le cae de las manos. Por el comunicador, solo estática.'); await api.esperar(2); }},
        {ronda:5,fn:async api=>{ const p=AL.miguel.position.clone(); flash(p.clone().add(new V3(0,1,1.5)),0xffa040,30,1.2); window.SFX&&SFX('boom');
          say('La granada rebota en un cable y cae a sus pies. Miguel se lanza al vacío; los cables frenan la caída, pero no la paran.'); AL.miguel.userData.fall=0; api.retirar('miguel','cae');
          await api.esperar(2.5); say('«Becky, ve por él. ¡Ahora!» Pitido de confirmación y el susurro musical de sus propulsores.'); if(BG){ api.retirar('becky','rescate'); BG.userData.fly=0; } await api.esperar(2); }},
        {ronda:7,fn:async()=>{ if(!rain.visible){ rain.visible=true; say('Empieza a llover: una lluvia fina, casi neblina. Metal mojado y electricidad húmeda.'); } }} ]},
      alInicioRonda:async(ronda,api)=>{ // refuerzos: por la escalera cada ronda; con la escalera cortada, con ganchos cada dos
        const vivos=api.combatientes.filter(c=>c.bando==='enemigo'&&c.activo&&!c.muerto).length;
        let n=cut?(ronda%2===0?1:0):(ronda===1?2:1); n+=fallos; fallos=0; n=Math.max(0,Math.min(n,4-vivos,18-nS));
        await Promise.all(Array.from({length:n},(_,i)=>api.esperar(i*0.9).then(()=>llegaSoldado(api)))); },
      accionesEscena:(api,yo)=>{ const q=T.p, l=[], cerca=Math.hypot(q.px-CON.x,q.pz-CON.z)<2.6&&q.py>YR-0.3;
        l.push({id:'trabajar',texto:'Trabajar en el Teseo (Mecánica '+yo.ficha.habilidades.mecanica+'%)',nota:cerca?'Los grados de éxito suman progreso. Fallar cuesta tiempo y deja subir a otro soldado.':'Acércate al banco de trabajo, junto al Teseo.',disponible:cerca,auto:true,fn:trabajar});
        if(!cut){ const ce=q.py>YR-0.4&&Math.hypot(q.px-14.4,q.pz-8.4)<2.6; l.push({id:'cortar',texto:'Cortar la escalera por la soldadura',nota:ce?'La vibroespada corta el último tramo: después solo subirán con ganchos.':'Ve al rellano de la escalera, al este de la azotea.',disponible:ce,fn:async api2=>{ swingT=0.3; cutStair(); await api2.esperar(1.5); }}); }
        return l; },
      alObjetivo:async api=>{ prog=100; api.hito('cap12_asedio','El asedio de la torre: terminaste el Teseo'); finale();
        api.combatientes.filter(c=>c.bando==='enemigo'&&c.activo&&!c.muerto).forEach(c=>api.derribar(c)); await api.esperar(4); },
      alTerminar:res=>{ sendaEv('combate','asedio',{fase:'fin-combate',rondas:res.rondas,municion:res.municion}); T.lock(false); { const h=document.getElementById('help'); if(h) h.textContent='El Teseo está listo · W A S D para moverte · vuelve al banco y pulsa «¡Despegar!» (E o el botón naranja)'; }
        setTimeout(()=>{ if(!gone&&!avisoDespegue){ avisoDespegue=true; say('El Teseo está listo. Vuelve al banco: «¡Despegar!».'); } },8500); } });
    window.__AS.combate=CB; }
  window.__ASsol=()=>SOL; window.__AS={ff(sec){ const H=T.HOOKS[T.HOOKS.length-1]; for(let i=0;i<sec*20;i++) H(0.05); },get s(){ return {t,hp,prog,cut,done,gone,lost,sol:SOL.map(s=>s.st)}; }, prog(v){ prog=v; }, cut:()=>cutStair(), go:()=>takeoff(), hp(v){ hp=v; }};
})();
