/* escena_cap.js — puesta en escena común de los capítulos-aventura (pelicula.js) para las páginas del Teseo.
   Lo que cada página aporta: sus figuras, sus planos (PRE) y cómo se coloca al jugador. Lo que pone este módulo:
   figuras GLB (modelos.js), cámaras que se cortan cada pocos segundos, rutas a pie, posturas que se reponen si la
   biblioteca de animaciones llega tarde, objetos que se mueven con los personajes (un camión, una moto) y el reparto
   con la escena que ya hubiera (otra página o capítulos anteriores). Interno, no es contrato.

   SENDA_ESCENA_CAP({ ids:/^cap1[01]_/, figs:{hacedor:['modelos/hacedor_oasis.glb',1.87,{cojea:true}]…}, PRE,
     scene, cam, suelo:(x,z)=>y, jugar:(p)=>void, extra:{preparar(p,tr), tick(p,dt,t,tr,D), limpiar()},
     alTerminar:(cap)=>bool, otraPagina:(tr)=>url|null })
   También: SENDA_ESCENA_CAP.R (mirar hacia un punto), .moto (la moto del Hacedor), .teseo (el Teseo de contenedores) y .beky (becky.glb).
   PRE[id] = { cams:[[[x,y,z],[x,y,z]],…], corte:7, jug:[x,z,yaw,…], f:{ quien:{de:[x,z], a:[x,z], y, ry, an, ra, tras, dur, mv} },
               movil:{obj, de:[x,z], v:[vx,vz]} } */
(function(){
  const T=window.THREE; if(!T) return;
  const alCargar=fn=>{ if(document.readyState==='complete') setTimeout(fn,0); else addEventListener('load',fn); }; /* la página puede montar su escena después del load */
  window.SENDA_ESCENA_CAP=function(cfg){
    const E0=window.SENDA_ESCENA||{}, scene=cfg.scene, cam=cfg.cam, suelo=cfg.suelo||(()=>0), X=cfg.extra||{};
    const mio=tr=>!!tr&&cfg.ids.test(tr.id);
    alCargar(()=>{ if(window.SENDA_MODELO&&SENDA_MODELO.biblioteca) SENDA_MODELO.biblioteca('modelos/anim_teseo.glb'); });
    const FIGS={};
    Object.entries(cfg.figs||{}).forEach(([k,[url,alt,o]])=>{ o=o||{}; const g=new T.Group(); g.visible=false; scene.add(g); g.userData.ok=false; g.userData.alt=alt; if(o.cojea) g.userData.cojea=true; FIGS[k]=g;
      const pon=(ms,otra)=>SENDA_MODELO.poner(url,[g],{altura:alt,anim:'idle',ms}).then(ok=>{ g.userData.ok=!!ok; if(!ok){ if(otra) setTimeout(()=>pon(90000,false),2000); return; } /* un reintento, con más margen, si la red va lenta */
        (o.ocultar||[]).forEach(n=>{ const q=g.getObjectByName(n); if(q) q.visible=false; }); if(o.tinte&&SENDA_MODELO.tinte) SENDA_MODELO.tinte(g,o.tinte,o.piezas?{propio:true}:undefined); /* piezas: figura de gente_* con sus accesorios y peinado, en una sola malla */ if(o.piezas){ SENDA_MODELO.piezas(g,o.piezas); SENDA_MODELO.unir(g); if(o.porte) SENDA_MODELO.porte(g,o.porte); } if(o.ojos&&SENDA_MODELO.ojos) SENDA_MODELO.ojos(g,true); if(o.listo) o.listo(g); }); alCargar(()=>{ if(window.SENDA_MODELO) pon(30000,true); }); });
    const an=(g,n,o)=>{ const d=g.userData.modelo; if(window.SENDA_MODELO&&d){ d.mixer.stopAllAction(); d.actual=null; SENDA_MODELO.anim(g,n,o); } };
    /* asiento improvisado (sobre:['naturaleza','roca_2',0.22]): se pone bajo la cadera de quien se sienta donde no hay mueble y se retira al cambiar de escena */
    const SOBRE={}; function sobre(k,g,m){ if(!m.sobre||!window.SENDA_PROPS) return; const [amb,n,e]=m.sobre, c=k+n, s=SOBRE[c]||(SOBRE[c]=new T.Group()); if(!s.parent){ scene.add(s); SENDA_PROPS.poner(amb,n,0,0,0,0,{par:s,escala:e}).then(o=>{ if(!o) return; /* el pivote de las rocas no está en su centro */ const p=s.position.clone(), r=s.rotation.y; s.position.set(0,0,0); s.rotation.y=0; s.updateMatrixWorld(true); const b=new T.Box3().setFromObject(o); o.position.x-=(b.min.x+b.max.x)/2; o.position.z-=(b.min.z+b.max.z)/2; s.updateMatrixWorld(true); /* la altura cuenta donde se apoya la cadera, no en el pico de la roca */ /* se leen los vértices: con mallas comprimidas (enteros normalizados) el rayo de r128 no vale */ const v=new T.Vector3(), y=[]; o.traverse(q=>{ if(!q.isMesh) return; const a=q.geometry.attributes.position, A=a.array||a.data.array, f=a.normalized?1/(A instanceof Int8Array?127:A instanceof Uint8Array?255:A instanceof Uint16Array?65535:32767):1; for(let i=0;i<a.count;i++){ v.fromBufferAttribute(a,i).multiplyScalar(f).applyMatrix4(q.matrixWorld); if(Math.hypot(v.x,v.z-0.05)<0.17&&v.y>b.max.y*0.5) y.push(v.y); } }); const ym=y.length?y.reduce((x,c)=>x+c,0)/y.length:b.max.y; o.position.y+=0.47-ym; s.position.copy(p); s.rotation.y=r; }); }
      s.visible=true; s.position.set(g.position.x+Math.sin(g.rotation.y)*0.32,g.position.y-0.02,g.position.z+Math.cos(g.rotation.y)*0.32); s.rotation.y=m.ry+(amb==='naturaleza'?k.length*1.7:0); }
    let P=null, camK=-1;
    /* en primera persona con la espada fuera (p.katana y p.jug), se lleva en la mano como en los combates (en_mano.js). p.desenvaina: empieza siendo el bastón y la ilusión se deshace a los segundos que diga */
    let MN=null; const enMano=p=>{ const v=!!(p&&p.jug&&p.katana&&window.SENDA_EN_MANO&&cfg.figs.hacedor); if(!v){ MN&&MN.ver(false); return; } if(!MN){ if(!cam.parent) scene.add(cam); MN=SENDA_EN_MANO.crear({cam,modelo:cfg.figs.hacedor[0],arma:'vibroespada'}); } const c=MN.objeto.userData.catana; c.ocultar(); if(!p.desenvaina){ c.revelar(); c.paso(1); } MN.ver(true); };
    function ponerCam(k,off){ const c=P.cams[k]; cam.position.set(c[0][0]+off[0],c[0][1],c[0][2]+off[1]); cam.lookAt(c[1][0]+off[0],c[1][1],c[1][2]+off[1]); }
    /* p.tomas=[{t, de:[x,y,z], a:[x,y,z], hasta:[x,y,z], fov}|{t, quien, ad, la, al, baja, acerca, fov}]: montaje por datos. La primera forma es un plano fijo (o que se desliza hasta «hasta»);
       la segunda, el rostro de alguien: a ad metros por delante de su cabeza, la a su derecha y al más alto; acerca: metros que gana durante el plano. p.miran=[[t, quién o '*', a quién o [x,y,z] o null]]: miradas cuando nadie habla (si alguien habla, manda pelicula.js) */
    let tomaK=-1, miraK=0, fovC=0; const _tc=new THREE.Vector3(), _tm=new THREE.Vector3(), _th=new THREE.Vector3(); const cabeza=k=>{ const g=FIGS[k], d=g&&g.visible&&g.userData.modelo; return d?d.m.getObjectByName('Head'):null; };
    function sinTomas(){ tomaK=-1; miraK=0; if(fovC){ cam.fov=fovC; fovC=0; cam.updateProjectionMatrix(); } }
    function tomas(p,t,dt,D){ const L=p.tomas; let k=0; while(k+1<L.length&&t>=L[k+1].t) k++; const c=L[k], fin=L[k+1]?L[k+1].t:D, q=Math.max(0,Math.min(1,(t-c.t)/Math.max(0.1,fin-c.t))), nuevo=k!==tomaK; let h=null;
      if(c.quien){ h=cabeza(c.quien); if(!h){ if(nuevo&&tomaK>=0) return; } else { h.getWorldPosition(_th); const y=FIGS[c.quien].rotation.y, fx=-Math.sin(y), fz=-Math.cos(y), ad=c.ad-(c.acerca||0)*q; _tc.set(_th.x+fx*ad-fz*(c.la||0),_th.y+(c.al||0),_th.z+fz*ad+fx*(c.la||0)); _tm.set(_th.x,_th.y+0.06-(c.baja||0),_th.z); } }
      if(!c.quien){ const e=q*q*(3-2*q), b=c.hasta||c.de; _tc.set(c.de[0]+(b[0]-c.de[0])*e,c.de[1]+(b[1]-c.de[1])*e,c.de[2]+(b[2]-c.de[2])*e); _tm.set(...c.a); } else if(!h) return;
      if(nuevo){ tomaK=k; if(!fovC) fovC=cam.fov; cam.fov=fovC*(c.fov||1); cam.updateProjectionMatrix(); tomas.m=_tm.clone(); } else tomas.m.lerp(_tm,1-Math.exp(-dt*3)); cam.position.copy(_tc); cam.lookAt(tomas.m); }
    function miradas(p,t){ const M=window.SENDA_MODELO; while(miraK<p.miran.length&&t>=p.miran[miraK][0]){ const [,q,o]=p.miran[miraK++], ob=o==null?null:typeof o==='string'?cabeza(o):new THREE.Vector3(...o); (q==='*'?Object.keys(p.f):[q]).forEach((k,i)=>{ if(k===o||!FIGS[k]) return; setTimeout(()=>{ if(P===p&&M&&M.mirar) M.mirar(FIGS[k],ob,{max:0.8,vel:1.5+Math.random()}); },i*170+Math.random()*350); }); } }
    function limpiar(){ enMano(null); if(P&&P.miran&&window.SENDA_MODELO) Object.keys(P.f||{}).forEach(k=>FIGS[k]&&SENDA_MODELO.mirar(FIGS[k],null)); sinTomas(); Object.values(FIGS).forEach(g=>g.visible=false); Object.values(SOBRE).forEach(s=>s.visible=false); try{ X.limpiar&&X.limpiar(); }catch(e){ console.warn('escena',e); } }
    function preparar(tr,cap,o){ const p=cfg.PRE[tr.id]||null; if(E0.salir&&!P) try{ E0.salir(); }catch(e){} limpiar(); P=p; camK=-1; if(!p) return;
      p._re=0; p._ev=0; Object.values(p.f||{}).forEach(m=>delete m._an); try{ X.preparar&&X.preparar(p,tr,cap,o); }catch(e){ console.warn('escena',e); }
      if(p.movil){ p.movil.obj.visible=true; p.movil.obj.position.x=p.movil.de[0]; p.movil.obj.position.z=p.movil.de[1]; }
      Object.entries(p.f||{}).forEach(([k,m])=>{ const g=FIGS[k]; if(!g) return; g.visible=g.userData.ok; delete m._r; delete m._fin; g.position.set(m.de[0],m.y!=null?m.y:suelo(m.de[0],m.de[1]),m.de[1]);
        g.rotation.y=m.ry!=null?m.ry:m.a?R(m.de[0],m.de[1],m.a[0],m.a[1]):0; if(m.av){ g.position.x-=Math.sin(m.ry)*m.av; g.position.z-=Math.cos(m.ry)*m.av; } /* av: metros que se adelanta en el asiento, para que la rodilla caiga en el borde (asientos.py) */ sobre(k,g,m); an(g,m.a&&!m.tras?(m.ra||(m.an==='idle'?'walk':'Walk_Loop')):(m.an||'Idle_Loop')); });
      if(p.jug){ window.__peliCam=false; cfg.jugar(p); try{ enMano(p); }catch(e){ console.warn('escena',e); } return; }
      window.__peliCam=true; if(p.cams) ponerCam(0,[0,0]); }
    function tick(dt,t,tr){ const p=P; if(!p) return; const D=tr.duracionS||30, mv=p.movil, off=mv?[mv.v[0]*t,mv.v[1]*t]:[0,0];
      if(p.cams&&!p.jug){ const k=Math.floor(t/(p.corte||7))%p.cams.length; if(k!==camK||mv){ camK=k; ponerCam(k,off); } }
      if(p.tomas&&!p.jug) tomas(p,t,dt,D); if(p.miran) miradas(p,t);
      if(mv){ mv.obj.position.x=mv.de[0]+off[0]; mv.obj.position.z=mv.de[1]+off[1]; }
      if(MN&&MN.grupo.visible){ if(p.desenvaina&&t>=p.desenvaina&&!MN.objeto.userData.catana.revelada) MN.objeto.userData.catana.revelar(); MN.paso(dt); }
      if((p._re+=dt)>1){ p._re=0; Object.entries(p.f||{}).forEach(([k,m])=>{ const g=FIGS[k], d=g&&g.userData.modelo; if(!d||(m.a&&!m._fin&&!(m.tras&&t<D*m.tras))) return; const w=m._an||m.an||'Idle_Loop'; if(d.actual!==w||(/[A-Z]/.test(w)&&!d.acc[w])){ d.actual=null; SENDA_MODELO.anim(g,w); } }); }
      Object.entries(p.f||{}).forEach(([k,m])=>{ const g=FIGS[k]; if(!g) return; if(m.mv){ g.position.x=m.de[0]+off[0]; g.position.z=m.de[1]+off[1]; return; } if(!m.a||!window.SENDA_MODELO||!SENDA_MODELO.ruta) return; if(m.tras&&t<D*m.tras) return;
        if(!m._r) m._r=SENDA_MODELO.ruta(g,[m.de,...(m.por||[]),m.a],{duracion:D*(m.dur||0.65),anim:m.ra||(m.an==='idle'?'walk':'Walk_Loop'),altura:g.userData.alt,y:m.y!=null?(()=>m.y):suelo});
        if(m._r.paso(dt)&&!m._fin){ m._fin=1; an(g,m.an||'Idle_Loop'); } });
      /* p.ev=[[segundo,figura o null,animación,sonido]], por orden: gestos y sonidos en el momento en que los cuenta el texto */
      while(p.ev&&p._ev<p.ev.length&&t>=p.ev[p._ev][0]){ const [,k,w,s]=p.ev[p._ev++], g=k&&FIGS[k]; if(g&&w){ p.f[k]._an=w; an(g,w); } if(s&&window.SFX) try{ SFX(s,g?{pos:g.position.toArray()}:undefined); }catch(e){} }
      try{ X.tick&&X.tick(p,dt,t,tr,D); }catch(e){} }
    const S={
      otraPagina(tr){ if(cfg.otraPagina){ const u=cfg.otraPagina(tr); if(u!==undefined) return u; } return mio(tr)?null:(E0.otraPagina?E0.otraPagina(tr):null); },
      preparar(tr,cap,o){ if(mio(tr)) return preparar(tr,cap,o); if(P){ P=null; limpiar(); } return E0.preparar&&E0.preparar(tr,cap,o); },
      tick(dt,t,tr){ return mio(tr)?tick(dt,t,tr):(E0.tick&&E0.tick(dt,t,tr)); },
      diana(v){ if(!P) return E0.diana?E0.diana(v):null; if(v.personaje){ const g=FIGS[v.personaje]; if(!g||!g.visible) return null; return {x:g.position.x,y:g.position.y,z:g.position.z,ry:g.rotation.y,alto:g.userData.alt*0.9}; } return null; },
      ocluye(p,m){ return ocluido(scene,p,m,[...Object.values(FIGS),P&&P.movil&&P.movil.obj]); },
      camara(p,m){ window.__peliCam=true; cam.position.set(p[0],p[1],p[2]); cam.lookAt(m[0],m[1],m[2]); },
      posCamara(){ return cam.position.toArray(); },
      anim(q,n){ if(!P) return E0.anim&&E0.anim(q,n); const g=FIGS[q]; if(!g||!g.visible||/Walk|Jog|Sprint/.test(n)) return; const m=P.f&&P.f[q]; if(m&&(m.a||m.mv)&&!m._fin) return; an(g,n); },
      alTerminar(c){ if(cfg.alTerminar&&cfg.alTerminar(c)) return; return E0.alTerminar&&E0.alTerminar(c); },
      salir(){ if(P){ P=null; limpiar(); } window.__peliCam=false; E0.salir&&E0.salir(); }
    };
    S.FIGS=FIGS; S.PRE=cfg.PRE; S.REPARTOS=[...(E0.REPARTOS||[E0.FIGS||(window.__C89&&__C89.FIGS)]),FIGS].filter(Boolean); S.PRES=[...(E0.PRES||[E0.PRE||(window.__C89&&__C89.PRE)]),cfg.PRE].filter(Boolean); /* todas las escenas de la página, para las comprobaciones */ window.SENDA_ESCENA=S; return S; };
  /* ¿algo fijo tapa a m visto desde p, o la cámara queda pegada a ello? Solo mallas sin esqueleto; lo casi transparente no cuenta. fuera: grupos que no tapan (el reparto). Compartido por las páginas */
  const RAY=new T.Raycaster(), OCL=new WeakMap();
  function ocluido(scene,p,m,fuera){ if(window.SENDA_PROPS&&SENDA_PROPS.completas) SENDA_PROPS.completas(); const o=new T.Vector3(...p), d=new T.Vector3(...m).sub(o), L=d.length(), ya=performance.now(); let c=OCL.get(scene); if(!c||ya-c.t>4000){ c={t:ya,L:[]}; scene.traverse(n=>{ if(n.isMesh&&!n.isSkinnedMesh) c.L.push(n); }); OCL.set(scene,c); } /* se relee cada 4 s: las escenas ponen y quitan decorado */
    if(L<0.35) return false; RAY.set(o,d.normalize()); RAY.far=L-0.3; let hs=[]; try{ hs=RAY.intersectObjects(c.L,false); }catch(e){ return false; }
    return hs.some(h=>{ let n=h.object; const q=Array.isArray(n.material)?n.material[0]:n.material; if(!q||q.visible===false||(q.transparent&&q.opacity<0.6)||q.isShaderMaterial||q.blending===T.AdditiveBlending) return false; while(n){ if(!n.visible||(fuera||[]).includes(n)) return false; n=n.parent; } return true; }); }
  window.SENDA_ESCENA_CAP.ocluido=ocluido;
  /* mirar desde (x,z) hacia (tx,tz): rotation.y de una figura (miran a −Z con ry=0) */
  function R(x,z,tx,tz){ return Math.atan2(-(tx-x),-(tz-z)); }
  window.SENDA_ESCENA_CAP.R=R;
  /* la moto del Hacedor (caps. 10-14): la de Crix, reparada; patines de sustentación, panel de Beky (userData.panel) y sidecar (userData.sidecar) */
  window.SENDA_ESCENA_CAP.moto=function(o){ o=o||{}; const g=new T.Group(), M=(c,m,r)=>new T.MeshStandardMaterial({color:c,metalness:m==null?0.6:m,roughness:r==null?0.4:r}), a=(ge,mt,x,y,z,rx,ry,rz,par)=>{ const q=new T.Mesh(ge,mt); q.position.set(x,y,z); q.rotation.set(rx||0,ry||0,rz||0); (par||g).add(q); return q; };
    const casco=M(o.rota?0x5a3a2a:0x8a2a22,0.55,o.rota?0.8:0.35), oscuro=M(0x1e2024,0.5,0.5), cromo=M(0xc8ccd0,0.9,0.2), luz=new T.MeshBasicMaterial({color:0x6fd3ff}); luz.toneMapped=false;
    const cuerpo=a(new T.CylinderGeometry(0.28,0.22,1.7,12),casco,0,0.75,0,0,0,Math.PI/2); cuerpo.scale.set(1,1,0.75);
    a(new T.SphereGeometry(0.3,12,10),casco,0.85,0.82,0).scale.set(1.1,0.75,0.75); a(new T.BoxGeometry(0.75,0.1,0.34),oscuro,-0.25,1.02,0); /* asiento */
    a(new T.CylinderGeometry(0.025,0.025,0.7,8),cromo,0.75,1.12,0,Math.PI/2); a(new T.CylinderGeometry(0.03,0.03,0.3,8),cromo,0.72,0.98,0,0,0,0.4);
    [[0.55,0],[-0.55,0]].forEach(([x])=>{ const p=a(new T.CylinderGeometry(0.26,0.3,0.12,16),oscuro,x,0.32,0); a(new T.CylinderGeometry(0.2,0.2,0.02,16),luz,x,0.25,0); });
    const panel=a(new T.BoxGeometry(0.16,0.09,0.2),luz,0.9,1.05,0,0,0,-0.5); g.userData.panel=panel;
    if(o.rota){ panel.visible=false; a(new T.BoxGeometry(0.5,0.05,0.4),M(0x3a3430,0.2,0.9),0.2,0.62,0.25,0.4,0,0.3); }
    const sc=new T.Group(); sc.position.set(0,0,0.78); g.add(sc); a(new T.SphereGeometry(0.42,14,10,0,Math.PI*2,0,Math.PI/2),casco,0,0.55,0,Math.PI,0,0,sc).scale.set(1.5,0.8,0.85); a(new T.BoxGeometry(0.5,0.08,0.4),oscuro,-0.1,0.6,0,0,0,0,sc); a(new T.CylinderGeometry(0.2,0.24,0.1,14),oscuro,0,0.3,0,0,0,0,sc); a(new T.BoxGeometry(0.06,0.06,0.6),cromo,0,0.5,-0.42,0,0,0,sc);
    sc.visible=!!o.sidecar; g.userData.sidecar=sc;
    if(o.lona){ const l=a(new T.BoxGeometry(2.1,0.9,0.9),M(0x3a4a3a,0,0.95),0.1,0.62,0); l.scale.y=1; g.userData.lona=l; }
    return g; };
  /* el Teseo de los caps. 12-14: dos contenedores soldados, medio contenedor de cabina, cúpula y cuatro toberas vectoriales; morro hacia −x (como asedio.js).
     o.cont: materiales de chapa de la página (la torre pasa los suyos). userData.toberas: discos que se encienden. */
  /* chapa de contenedor: ondas, soldaduras, óxido que chorrea y golpes. Un color y un relieve, compartidos por los dos contenedores */
  let CHAPA=null; const chapa=()=>{ if(CHAPA) return CHAPA; let s=31; const r=()=>(s=(s*16807)%2147483647)/2147483647, W=1024, H=512, li=()=>{ const c=document.createElement('canvas'); c.width=W; c.height=H; return [c,c.getContext('2d')]; }, [a,g]=li(), [b,k]=li(), N=22, p=W/N;
    g.fillStyle='#d8d8d8'; g.fillRect(0,0,W,H); k.fillStyle='#808080'; k.fillRect(0,0,W,H); for(let i=0;i<N;i++){ const q=k.createLinearGradient(i*p,0,(i+1)*p,0); [[0,'#fff'],[.3,'#fff'],[.45,'#222'],[.85,'#222'],[1,'#fff']].forEach(e=>q.addColorStop(...e)); k.fillStyle=q; k.fillRect(i*p,26,p+1,H-52); g.fillStyle='rgba(0,0,0,.2)'; g.fillRect(i*p+p*.42,26,p*.46,H-52); g.fillStyle='rgba(255,255,255,.12)'; g.fillRect(i*p+p*.02,26,p*.05,H-52); }
    for(let i=0;i<70;i++){ const x=r()*W, y=r()<.6?26+r()*40:r()*H, h=30+r()*190, w=3+r()*11, q=g.createLinearGradient(0,y,0,y+h); q.addColorStop(0,`rgba(96,48,22,${.25+r()*.45})`); q.addColorStop(1,'rgba(96,48,22,0)'); g.fillStyle=q; g.fillRect(x,y,w,h); }
    for(let i=0;i<60;i++){ g.fillStyle=r()<.5?'rgba(70,40,24,.45)':'rgba(30,30,32,.3)'; g.beginPath(); g.ellipse(r()*W,H-r()*r()*150,4+r()*20,3+r()*9,0,0,7); g.fill(); } g.fillStyle='rgba(20,16,12,.35)'; g.fillRect(0,H-26,W,26); g.fillRect(0,0,W,8);
    const t=c=>{ const x=new T.CanvasTexture(c); x.anisotropy=8; return x; }; const m=t(a); m.encoding=T.sRGBEncoding; return CHAPA={m,b:t(b)}; };
  window.SENDA_ESCENA_CAP.teseo=function(o){ o=o||{}; const g=new T.Group(), MS=(c,me,ro)=>new T.MeshStandardMaterial({color:c,metalness:me,roughness:ro}), MB=(c,x)=>{ const m=new T.MeshBasicMaterial(Object.assign({color:c},x||{})); m.toneMapped=false; return m; },
      a=(ge,mt,x,y,z,rx,ry,rz)=>{ const q=new T.Mesh(ge,mt); q.position.set(x,y,z); q.rotation.set(rx||0,ry||0,rz||0); g.add(q); return q; };
    const con=c=>{ const h=chapa(); return new T.MeshStandardMaterial({color:c,map:h.m,bumpMap:h.b,bumpScale:0.03,metalness:0.25,roughness:0.68}); };
    const MC=o.cont||[con(0xa0583a),con(0x4f6a82),MS(0x5a5a48,0.5,0.6),MS(0x3c4046,0.7,0.45)], sold=MB(0xff8a3a,{transparent:true,opacity:0.85}), dk=MS(0x1a1c20,0.6,0.5), TOB=[];
    a(new T.BoxGeometry(6,2.45,2.4),MC[0%MC.length],0.5,1.62,-1.22); a(new T.BoxGeometry(6,2.45,2.4),MC[1%MC.length],0.5,1.62,1.22);
    a(new T.BoxGeometry(2,0.8,2.4),MC[3%MC.length],-3.5,0.85,0); a(new T.BoxGeometry(1.7,0.7,2.1),MB(0x9fd8ff,{transparent:true,opacity:0.55}),-3.4,1.55,0,0,0,-0.35);
    if(!o.cont){ /* marcos, cantoneras y barras de cierre; y las pintadas de siempre, a la altura de un brazo */
      const L=[]; [-1,1].forEach(s=>{ [0.44,2.8].forEach(y=>L.push([6.06,0.13,0.1,0.5,y,s*2.4])); [-2.46,3.46].forEach(x=>{ L.push([0.13,2.45,0.1,x,1.62,s*2.4]); [0.46,2.78].forEach(y=>L.push([0.2,0.17,0.16,x+(x<0?0.02:-0.02),y,s*2.4])); }); [0.55,0.95,1.5,1.9].forEach(z=>L.push([0.05,2.2,0.05,3.54,1.62,s*z])); });
      const im=new T.InstancedMesh(new T.BoxGeometry(1,1,1),MS(0x4a4642,0.55,0.6),L.length), M4=new T.Matrix4(); L.forEach((q,i)=>im.setMatrixAt(i,M4.makeScale(q[0],q[1],q[2]).setPosition(q[3],q[4],q[5]))); im.name='teseo_marcos'; im.frustumCulled=false; g.add(im);
      const tl=new T.TextureLoader(); [['kaw2',1,-0.7,2.5],['run2',1,2.1,1.7],['oas1',-1,1.3,3.0],['sta',-1,-1.5,1.6]].forEach(([k,s,x,w])=>{ const m=new T.MeshStandardMaterial({transparent:true,alphaTest:0.04,depthWrite:false,roughness:0.85,polygonOffset:true,polygonOffsetFactor:-2}); m.visible=false; tl.load('img/grafitis/'+k+'.png',t=>{ t.encoding=T.sRGBEncoding; t.anisotropy=8; m.map=t; m.visible=true; m.needsUpdate=true; }); const q=a(new T.PlaneGeometry(w,1.1),m,x,1.28,s*2.432,0,s<0?Math.PI:0,0); q.renderOrder=2; }); }
    [[-2.4,1],[3.2,1],[-2.4,-1],[3.2,-1]].forEach(([x,s])=>a(new T.CylinderGeometry(0.08,0.12,0.9,6),dk,x,0.45,s*2.2));
    [-2.5,0.5,3.5].forEach(x=>a(new T.BoxGeometry(0.06,0.05,4.9),sold,x,2.86,0));
    [[0.9,1],[2.3,1],[0.9,-1],[2.3,-1]].forEach(([y,s])=>{ a(new T.CylinderGeometry(0.42,0.5,0.7,14),dk,3.75,y,s*2.05,0,0,Math.PI/2); TOB.push(a(new T.CircleGeometry(0.36,14),MB(0x3a6aff),4.11,y,s*2.05,0,Math.PI/2,0)); });
    g.userData.toberas=TOB; return g; };
  /* Beky (caps. 12-14): el triciclo de propulsores vectoriales, modelos/becky.glb; mientras carga (o si falla), una silueta. userData.luces: los propulsores */
  window.SENDA_ESCENA_CAP.beky=function(){ const g=new T.Group(), L=[], MB=c=>{ const m=new T.MeshBasicMaterial({color:c}); m.toneMapped=false; return m; };
    const sil=new T.Mesh(new T.BoxGeometry(1.8,0.6,0.8),new T.MeshStandardMaterial({color:0x5a4a3a,metalness:0.6,roughness:0.5})); sil.position.y=0.2; g.add(sil);
    [[-0.7,0],[0.6,0.45],[0.6,-0.45]].forEach(([x,z])=>{ const q=new T.Mesh(new T.CircleGeometry(0.2,12),MB(0x6fd3ff)); q.position.set(x,-0.12,z); q.rotation.x=Math.PI/2; g.add(q); L.push(q); });
    const carga=n=>{ if(!window.SENDA_MODELO||!SENDA_MODELO.cargar){ if(n<60) setTimeout(()=>carga(n+1),500); return; } SENDA_MODELO.cargar('modelos/becky.glb',20000).then(r=>{ if(!r) return; const m=r.scene.clone(true); SENDA_MODELO.niveles(m,{clave:'becky'}); m.rotation.y=-Math.PI/2; m.position.y=-0.48; g.add(m); sil.visible=false; }).catch(()=>{}); };
    alCargar(()=>carga(0)); g.userData.luces=L; return g; };
})();
