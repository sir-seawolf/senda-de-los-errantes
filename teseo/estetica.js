/* estetica.js — capa visual opcional para los recorridos (interno, no es contrato).
   La página la activa declarando window.SENDA.estetica = () => ({ ... }) con:
     entorno: {base, paneles:[[color, intensidad, x, y, z, ancho, alto], ...], mate, brillante}
        → luz por imagen: una «habitación» pequeña con paneles de color se convierte en mapa de entorno (PMREM).
          Metales, charcos y cascos reflejan la paleta del mundo. Se calcula una vez; luego cuesta casi nada.
     brillo: {fuerza, radio, umbral, gamma}   (gamma:false en páginas que no usan salida sRGB: Teseo y EP-7)
        → resplandor solo en lo muy luminoso (neones, pantallas, motores). Solo en calidad alta y sin pantalla táctil;
          se dibuja a media resolución. Si las librerías no cargan, no pasa nada.
     sombras: () => [[objeto, radio], ...]
        → sombras de contacto falsas (una mancha suave bajo cada objeto, que lo sigue si se mueve).
   Si la página no declara nada, este archivo no hace nada. */
(function(){
  const G=window.SENDA; if(!G||!G.estetica||!window.THREE) return;
  let C; try{ C=G.estetica()||{}; }catch(e){ return; }
  const ren=G.ren(), scene=G.scene(), cam=G.cam(), KEY='teseoCalidad';
  const calidad=()=>{ try{ return localStorage.getItem(KEY)||'alta'; }catch(e){ return 'alta'; } };
  const tactil=matchMedia('(pointer:coarse)').matches;

  // ---------- 1. luz por imagen ----------
  function entorno(E){ try{
    const s=new THREE.Scene(); s.background=new THREE.Color(E.base||0x101018);
    const room=new THREE.Mesh(new THREE.BoxGeometry(20,10,20),new THREE.MeshBasicMaterial({color:E.base||0x101018,side:THREE.BackSide})); room.position.y=4; s.add(room);
    (E.paneles||[]).forEach(([col,k,x,y,z,w,h])=>{ const m=new THREE.Mesh(new THREE.PlaneGeometry(w||4,h||1),new THREE.MeshBasicMaterial({color:new THREE.Color(col).multiplyScalar(k||1),side:THREE.DoubleSide})); m.position.set(x,y,z); m.lookAt(0,1.5,0); s.add(m); });
    const pm=new THREE.PMREMGenerator(ren), rt=pm.fromScene(s,0.035); pm.dispose(); scene.environment=rt.texture;
    // lo mate recibe poca luz del entorno (si no, todo se lava); lo metálico y lo mojado, mucha (es donde se nota el reflejo)
    const kd=E.mate!=null?E.mate:0.3, km=E.brillante!=null?E.brillante:1.2;
    scene.traverse(o=>{ const ms=o.material?(Array.isArray(o.material)?o.material:[o.material]):[]; ms.forEach(m=>{ if(m.isMeshStandardMaterial&&!m.userData.envK){ m.userData.envK=1; const t=Math.min(1,Math.max(m.metalness,1-m.roughness)); m.envMapIntensity=kd+(km-kd)*t*t; m.needsUpdate=true; } }); });
  }catch(e){ console.warn('entorno',e); } }

  // ---------- 2. sombras de contacto ----------
  const SOM=[]; function sombras(lista){ const t=(()=>{ const c=document.createElement('canvas'); c.width=c.height=64; const g=c.getContext('2d'), gr=g.createRadialGradient(32,32,2,32,32,31); gr.addColorStop(0,'rgba(0,0,0,.55)'); gr.addColorStop(0.6,'rgba(0,0,0,.25)'); gr.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64); return new THREE.CanvasTexture(c); })();
    const mat=new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}), geo=new THREE.PlaneGeometry(1,1), v=new THREE.Vector3();
    (lista||[]).forEach(([o,r,y])=>{ if(!o) return; const m=new THREE.Mesh(geo,mat); m.rotation.x=-Math.PI/2; m.scale.set(r*2,r*2,1); m.renderOrder=1; scene.add(m); SOM.push({o,m,y:y||0.025,v}); }); }
  function seguir(){ SOM.forEach(s=>{ let vis=s.o.visible, p=s.o; while(vis&&p.parent){ p=p.parent; vis=p.visible; } s.m.visible=vis; if(!vis) return; s.o.getWorldPosition(s.v); s.m.position.set(s.v.x,s.y,s.v.z); }); }

  // ---------- 3. resplandor (bloom) ----------
  let comp=null, activo=false, cargando=null;
  const CDN='https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/';
  const script=src=>new Promise((ok,ko)=>{ const s=document.createElement('script'); s.src=CDN+src; s.onload=ok; s.onerror=ko; document.head.appendChild(s); });
  function cargarBrillo(B){ if(cargando) return cargando;
    return cargando=script('shaders/CopyShader.js').then(()=>Promise.all([script('shaders/LuminosityHighPassShader.js'),script('shaders/GammaCorrectionShader.js'),script('postprocessing/EffectComposer.js')]))
      .then(()=>Promise.all([script('postprocessing/RenderPass.js'),script('postprocessing/ShaderPass.js'),script('postprocessing/UnrealBloomPass.js')]))
      .then(()=>{ const w=innerWidth, h=innerHeight; comp=new THREE.EffectComposer(ren); comp.addPass(new THREE.RenderPass(scene,cam));
        comp.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(w/2,h/2),B.fuerza||0.8,B.radio||0.5,B.umbral!=null?B.umbral:0.8));
        if(B.gamma!==false) comp.addPass(new THREE.ShaderPass(THREE.GammaCorrectionShader)); ajustar(); return true; })
      .catch(e=>{ console.info('Resplandor no disponible; sigue sin él.'); comp=null; return false; }); }
  function ajustar(){ if(!comp) return; comp.setPixelRatio(Math.min(ren.getPixelRatio(),1)); comp.setSize(innerWidth,innerHeight); }
  addEventListener('resize',()=>setTimeout(ajustar,0));
  // la página sigue llamando a ren.render(scene, cam) como siempre; si el resplandor está activo, se dibuja a través de él
  const orig=ren.render.bind(ren); let dentro=false;
  ren.render=function(s,c){ if(s===scene&&!dentro){ seguir(); if(comp&&activo){ dentro=true; try{ comp.render(); } finally{ dentro=false; } return; } } return orig(s,c); };
  let Qp=null; function decidir(e){ if(e&&e.detail) Qp=e.detail; activo=!!C.brillo&&!tactil&&(Qp||calidad())==='alta'; if(activo&&!comp) cargarBrillo(C.brillo); }
  addEventListener('teseo-calidad',decidir); addEventListener('storage',decidir);

  if(C.entorno) entorno(C.entorno);
  if(C.sombras) sombras(typeof C.sombras==='function'?C.sombras():C.sombras);
  decidir();
  window.SENDA_ESTETICA={get brillo(){ return activo&&!!comp; }, decidir};
})();
