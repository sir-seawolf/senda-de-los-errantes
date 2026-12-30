// ===== P1 · presentación del callejón (solo esta página; predator.html no cambia) =====
// Arthur yace sobre las bolsas: la pose se aplica cuando la biblioteca de animaciones ya está cargada.
addEventListener('load',()=>{ if(!window.SENDA_MODELO) return;
  SENDA_MODELO.biblioteca('modelos/anim_teseo.glb').then(()=>{ let n=0; const t=setInterval(()=>{ const d=MUERTO.userData.modelo;
    if(d){ d.actual=null; SENDA_MODELO.anim(MUERTO,'Death01',{congelar:-0.02}); clearInterval(t); } else if(++n>120) clearInterval(t); },250); }); });
// Luz dramática y suciedad: farol de sodio que parpadea sobre el cuerpo, contraluz frío desde la calle, charcos, grafitis y mancha.
const P1L={}; { hemi.intensity=0.32; hemi.color.setHex(0x8f9cb0); scene.fog.density=0.05; scene.background.setHex(0x2e353e); scene.fog.color.setHex(0x2e353e); ren.toneMappingExposure=0.95; 
  P1L.farol=new THREE.PointLight(0xffa04a,2.2,9,1.6); P1L.farol.position.set(-1.3,3.4,5.3); scene.add(P1L.farol);
  const bombilla=new THREE.Mesh(new THREE.SphereGeometry(0.07,8,6),new THREE.MeshBasicMaterial({color:0xffc070})); bombilla.position.copy(P1L.farol.position); scene.add(bombilla); P1L.bombilla=bombilla;
  const brazo=new THREE.Mesh(new THREE.BoxGeometry(0.9,0.05,0.05),S_(0x2a2c30,0.6,0.5)); brazo.position.set(-2.5,3.5,5.3); scene.add(brazo);
  const fria=new THREE.SpotLight(0x7fa6ff,1.6,22,0.5,0.7,1.4); fria.position.set(1.2,4.2,-3.5); fria.target.position.set(-1.9,0.4,5.7); scene.add(fria,fria.target);
  const charco=new THREE.MeshStandardMaterial({color:0x10141a,roughness:0.18,metalness:0.25,transparent:true,opacity:0.8,depthWrite:false}); { const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d'); g.fillStyle='#000'; g.fillRect(0,0,128,128); for(let i=0;i<26;i++){ const a=i*2.4, r=34*Math.sqrt(i/26), s=16+((i*37)%17), x=64+Math.cos(a)*r, y=64+Math.sin(a)*r, q=g.createRadialGradient(x,y,2,x,y,s); q.addColorStop(0,'rgba(255,255,255,.75)'); q.addColorStop(0.7,'rgba(255,255,255,.4)'); q.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=q; g.fillRect(0,0,128,128); } charco.alphaMap=new THREE.CanvasTexture(c); } /* contorno irregular y orilla que se seca */
  [[0.6,4.6,1.3,0.7,0.3],[-0.8,9.4,1.8,0.9,1.1],[1.0,13.5,1.1,0.6,2.0],[-0.2,19,2.2,1.0,0.6]].forEach(([x,z,w,h,r])=>{ const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),charco); m.scale.set(w*1.35,h*1.35,1); m.rotation.set(-Math.PI/2,0,r); m.position.set(x,0.012,z); scene.add(m); });
  const TL=new THREE.TextureLoader(), cartel=(url,x,y,z,ry,w,h)=>{ const m=new THREE.MeshStandardMaterial({transparent:true,alphaTest:0.05,depthWrite:false,roughness:0.9}); TL.load(url,t=>{ t.encoding=THREE.sRGBEncoding; m.map=t; m.needsUpdate=true; }); const p=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m); p.position.set(x,y,z); p.rotation.y=ry; scene.add(p); };
  cartel('img/grafitis/chaf.png',-2.97,1.5,7.5,Math.PI/2,2.4,1.3); cartel('img/grafitis/kaw2.png',2.97,1.4,11.5,-Math.PI/2,1.8,1.3); cartel('img/decals/carteles_mort.png',-2.97,1.6,15.5,Math.PI/2,1.6,1.2); // Las tuberías son una imagen plana: en la pared se notaba; en el suelo, girada y medio oculta bajo el contenedor, pasa por suciedad.
  { const m=new THREE.MeshStandardMaterial({transparent:true,alphaTest:0.05,depthWrite:false,roughness:0.95,opacity:0.8}); TL.load('img/decals/tuberias.png',t=>{ t.encoding=THREE.sRGBEncoding; m.map=t; m.needsUpdate=true; });
    const p=new THREE.Mesh(new THREE.PlaneGeometry(1.6,1.75),m); p.rotation.set(-Math.PI/2,0,2.3); p.position.set(-2.05,0.022,4.15); scene.add(p); } }
// Investigar con el cursor: al pasar sobre un punto cercano se resalta y sus opciones aparecen junto al puntero.
let P1H=null, P1M=null; const P1V=new THREE.Vector3(), P1A=document.getElementById('acc');
const anillo=new THREE.Mesh(new THREE.RingGeometry(0.55,0.66,32),new THREE.MeshBasicMaterial({color:0xffc070,transparent:true,opacity:0.7,depthWrite:false})); anillo.rotation.x=-Math.PI/2; anillo.visible=false; scene.add(anillo);
function puntoBajoCursor(cx,cy){ let mejor=null, md=80; for(const q of puntos){ if(Math.hypot(q.x-px,q.z-pz)>q.radio+2.5) continue; P1V.set(q.x,0.7,q.z).project(cam); if(P1V.z>1) continue;
    const sx=(P1V.x+1)/2*innerWidth, sy=(1-P1V.y)/2*innerHeight, d=Math.hypot(sx-cx,sy-cy); if(d<md){ md=d; mejor=q; } } return mejor; }
addEventListener('pointermove',e=>{ if(e.buttons||casa||document.body.classList.contains('qs-motor')||document.body.classList.contains('trayecto')) return; const q=puntoBajoCursor(e.clientX,e.clientY); P1H=q?q.id:null; P1M=q?[e.clientX,e.clientY]:null; document.body.style.cursor=q?'pointer':''; });
addEventListener('pointerdown',e=>{ if(e.pointerType==='touch'){ const q=puntoBajoCursor(e.clientX,e.clientY); if(q){ P1H=q.id; P1M=[e.clientX,e.clientY]; } } });
function p1Tick(dt){ const t=performance.now()/1000, f=Math.sin(t*23)>0.93||Math.sin(t*3.1)>0.985?0.15:1; P1L.farol.intensity=2.2*f; P1L.bombilla.material.color.setHex(f<1?0x553a20:0xffc070);
  const q=P1H&&puntos.find(p=>p.id===P1H); anillo.visible=!!q; if(q){ anillo.position.set(q.x,0.02,q.z); anillo.material.opacity=0.45+0.3*Math.sin(t*4); }
  if(P1M&&P1A.style.display==='flex'){ P1A.style.left=Math.min(innerWidth-180,Math.max(10,P1M[0]+18))+'px'; P1A.style.top=Math.min(innerHeight-120,Math.max(10,P1M[1]-10))+'px'; P1A.style.bottom='auto'; P1A.style.transform='none'; }
  else if(!P1M){ P1A.style.left=P1A.style.top=P1A.style.bottom=P1A.style.transform=''; } }
window.SENDA_P1={muerto:MUERTO,cam,mirar:(y,p)=>{yaw=y;pitch=p;},hover:()=>P1H}; /* para las pruebas de navegador */
// ===== P1.4 · composición, materiales, sonido y relato progresivo =====
// Arthur cae algo más adentro (sigue cerca de la entrada, como en el módulo), con postura asimétrica y el puño derecho cerrado.
MUERTO.position.set(-1.95,0.4,5.75); MUERTO.rotation.set(-0.06,2.35,0.12);
addEventListener('load',()=>{ if(!window.SENDA_MODELO) return;
  SENDA_MODELO.biblioteca('modelos/anim_teseo.glb').then(()=>{ let n=0; const t=setInterval(()=>{ const d=MUERTO.userData.modelo; if(!d||d.actual!=='Death01'||!d.acc.Death01){ if(++n>160) clearInterval(t); return; } clearInterval(t);
    const c=d.acc.Death01.getClip().clone(); c.name='Death01_puno'; c.tracks=c.tracks.filter(k=>!/(index|middle|ring|pinky|thumb)_0\d_r\./.test(k.name)); /* la mano derecha no la mueve la animación */
    d.acc.Death01_puno=d.mixer.clipAction(c); d.actual=null; SENDA_MODELO.anim(MUERTO,'Death01_puno',{congelar:-0.02});
    MUERTO.traverse(b=>{ const m=/^(index|middle|ring|pinky)_0([123])_r$/.exec(b.name); if(m) b.rotation.z+=m[2]==='1'?1.25:1.45; const p=/^thumb_0([23])_r$/.exec(b.name); if(p) b.rotation.x+=0.7; });
    const chip=new THREE.Mesh(new THREE.BoxGeometry(0.022,0.004,0.016),new THREE.MeshStandardMaterial({color:0x5a0a12,roughness:0.4,metalness:0.3})); const h=MUERTO.getObjectByName('hand_r'); if(h){ h.add(chip); chip.position.set(0.03,0.07,0.02); chip.scale.setScalar(1/(h.getWorldScale(new THREE.Vector3()).x||1)); } }, 250); }); });
// Objetos del callejón: bolsas mate y algo deformadas, bordillos sin el rojo de los colores de vértice, sombras de contacto.
addEventListener('load',()=>{ let n=0; const t=setInterval(()=>{ let cambio=0; grp.traverse(o=>{ if(!o.isMesh||o.userData.p1) return; const ms=Array.isArray(o.material)?o.material:[o.material];
      ms.forEach(m=>{ if(!m||m.name==='bolsa_plastico') return; if(m.vertexColors){ m.vertexColors=false; m.needsUpdate=true; cambio++; } if(m.color&&m.color.getHSL({}).l<0.12&&(m.metalness>0.2||m.roughness<0.5)){ m.roughness=0.72; m.metalness=0; m.color.setHex(0x14181a); if(m.envMapIntensity!=null) m.envMapIntensity=0.3; m.needsUpdate=true; cambio++; } });
      o.userData.p1=1; }); if(++n>24) clearInterval(t); }, 500); });
{ const cs=document.createElement('canvas'); cs.width=cs.height=64; { const g=cs.getContext('2d'), q=g.createRadialGradient(32,32,6,32,32,32); q.addColorStop(0,'rgba(0,0,0,.72)'); q.addColorStop(0.55,'rgba(0,0,0,.42)'); q.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=q; g.fillRect(0,0,64,64); } const sombra=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cs),transparent:true,depthWrite:false}); const sb=(x,z,w,h)=>{ const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),sombra); m.scale.set(w*1.2,h*1.2,1); m.rotation.x=-Math.PI/2; m.position.set(x,0.009,z); scene.add(m); };
  sb(-2.1,5.7,2.2,1.6); sb(-1.3,6.7,0.9,0.7); sb(1.95,8.2,1.6,2.4); sb(-2.25,11.9,1.6,3.2);
  // sangre en el pavimento: mancha irregular, húmeda, mezclada con el agua
  const cv=document.createElement('canvas'); cv.width=cv.height=256; const g=cv.getContext('2d'); g.clearRect(0,0,256,256);
  for(let i=0;i<70;i++){ const a=Math.random()*6.28, r=Math.random()**1.6*95, x=128+Math.cos(a)*r, y=128+Math.sin(a)*r*0.7, s=6+Math.random()*26*(1-r/110); g.fillStyle=`rgba(${40+Math.random()*25|0},4,4,${0.25+Math.random()*0.35})`; g.beginPath(); g.ellipse(x,y,s,s*0.7,a,0,6.28); g.fill(); }
  const tx=new THREE.CanvasTexture(cv); tx.encoding=THREE.sRGBEncoding; const mm=new THREE.Mesh(new THREE.PlaneGeometry(1.5,1.5),new THREE.MeshStandardMaterial({map:tx,transparent:true,depthWrite:false,roughness:0.12,metalness:0.2}));
  mm.rotation.x=-Math.PI/2; mm.position.set(-1.65,0.013,5.4); scene.add(mm); P1L.sangre=mm; }
// Lluvia más densa y con salpicaduras en los charcos.
{ const N=420, g=new THREE.BufferGeometry(), a=new Float32Array(N*3); for(let i=0;i<N;i++){ a[i*3]=(Math.random()-0.5)*7; a[i*3+1]=0.02; a[i*3+2]=Math.random()*26; } g.setAttribute('position',new THREE.BufferAttribute(a,3));
  P1L.gotas=new THREE.Points(g,new THREE.PointsMaterial({color:0x8fa0b4,size:0.018,transparent:true,opacity:0.3,depthWrite:false})); scene.add(P1L.gotas); }
// Sonido espacial sencillo (síntesis, sin archivos): disparos, golpe sobre bolsas y pasos metálicos.
function p1Sonido(tipo,x,z){ try{ audioInit(); }catch(e){} if(!AC||!master) return; const dx=x-px, dz=z-pz, d=Math.hypot(dx,dz), ang=Math.atan2(dx,dz)-Math.atan2(-Math.sin(yaw),-Math.cos(yaw));
  const p=AC.createStereoPanner(), g=AC.createGain(), t=AC.currentTime; p.pan.value=Math.max(-1,Math.min(1,Math.sin(ang))); g.gain.value=Math.min(1,3/(1+d*0.35)); g.connect(p); p.connect(master);
  const ruido=(dur,f,q)=>{ const b=AC.createBuffer(1,AC.sampleRate*dur|0,AC.sampleRate), c=b.getChannelData(0); for(let i=0;i<c.length;i++) c[i]=(Math.random()*2-1)*Math.pow(1-i/c.length,3); const s=AC.createBufferSource(); s.buffer=b; const fl=AC.createBiquadFilter(); fl.type='bandpass'; fl.frequency.value=f; fl.Q.value=q; s.connect(fl); return [s,fl]; };
  if(tipo==='disparo'){ const [s,f]=ruido(0.35,900,0.7); f.connect(g); s.start(t); }
  if(tipo==='golpe'){ const [s,f]=ruido(0.5,140,1.2); f.connect(g); s.start(t); }
  if(tipo==='pasos'){ for(let i=0;i<8;i++){ const [s,f]=ruido(0.09,2400,4); const gg=AC.createGain(); gg.gain.value=0.6; f.connect(gg); gg.connect(g); s.start(t+i*0.32); } } }
// Relato del módulo repartido en el tiempo y en el espacio: el texto es el original, frase a frase; lo que depende de mirar llega al acercarse.
let P1R=null;
window.SENDA_P1.relato=(texto,alFinal)=>{ const F=(texto||'').match(/[^.!?]+[.!?]+/g)||[]; if(!F.length){ alFinal&&alFinal(); return; }
  const cuando=F.map((f,i)=>/te asomas|No se mueve|puño apretado|rojo oscuro/i.test(f)?null:i*3.2); const sonido={1:['disparo',-6,-9],4:['disparo',-3,-5],5:['golpe',-1.95,5.75],6:['pasos',4,-2]};
  P1R={F,cuando,t:0,t0:performance.now()/1000,i:0,sonido,alFinal,cerca:F.map((f,i)=>cuando[i]===null?i:null).filter(x=>x!=null)}; };
const _p1TickBase=p1Tick; p1Tick=function(dt){ if(P1H){ const q=puntos.find(p=>p.id===P1H); if(!q||Math.hypot(q.x-px,q.z-pz)>q.radio+2.5){ P1H=null; P1M=null; document.body.style.cursor=''; } }
  _p1TickBase(dt); const t=performance.now()/1000;
  if(P1L.gotas){ const a=P1L.gotas.geometry.attributes.position.array; for(let i=0;i<a.length;i+=3){ if(Math.random()<0.02){ a[i]=(Math.random()-0.5)*5.6; a[i+2]=Math.random()*26; } } P1L.gotas.geometry.attributes.position.needsUpdate=true; P1L.gotas.material.opacity=0.18+0.15*Math.random(); }
  if(!P1R) return; P1R.t=t-P1R.t0; /* reloj real: el relato no depende de los fotogramas */
  while(P1R.i<P1R.F.length&&P1R.cuando[P1R.i]!==null&&P1R.t>=P1R.cuando[P1R.i]){ const s=P1R.sonido[P1R.i]; if(s){ p1Sonido(s[0],s[1],s[2]); if(s[0]==='disparo') setTimeout(()=>p1Sonido('disparo',s[1]+1,s[2]),260); } say(P1R.F[P1R.i].trim()); P1R.i++; }
  if(P1R.i<P1R.F.length&&P1R.cuando[P1R.i]===null){ if(Math.hypot(px-MUERTO.position.x,pz-MUERTO.position.z)<4.5){ const fr=P1R.F.slice(P1R.i).filter((f,k)=>!/puño apretado|rojo oscuro/i.test(f)||Math.hypot(px-MUERTO.position.x,pz-MUERTO.position.z)<2.2); if(fr.length){ say(fr[0].trim()); P1R.i+=P1R.F.slice(P1R.i).indexOf(fr[0])+1; } } }
  if(P1R.i>=P1R.F.length){ const f=P1R.alFinal; P1R=null; f&&f(); } };
// D09: paneles fijos mínimos. El panel superior empieza plegado y la ayuda de teclas se retira sola.
addEventListener('load',()=>{ const bm=document.getElementById('bmenu'); if(bm&&!document.body.classList.contains('min')) bm.click(); setTimeout(()=>{ const h=document.getElementById('help'); if(h) h.style.display='none'; },12000); });
window.SENDA_P1.estadoRelato=()=>P1R&&{i:P1R.i,t:P1R.t,cuando:P1R.cuando};
// Contenedor, cubo y cartones (biblioteca predator) entre la boca del callejón y el cuerpo: desde la calle no se ve de inmediato.
addEventListener('load',()=>{ if(!window.SENDA_PROPS) return; const put=(a,n,x,y,z,ry)=>SENDA_PROPS.poner(a,n,x,y,z,ry,{par:grp});
  put('predator','contenedor_basura',-2.25,0,4.0,Math.PI/2); put('predator','cubo_basura',-1.55,0,4.45,0.4); put('predator','cartones',-1.7,0,3.55,0.9); OB.push([-2.95,3.3,-1.3,4.7]); });
