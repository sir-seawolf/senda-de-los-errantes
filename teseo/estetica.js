/* estetica.js — capa visual opcional para los recorridos (interno, no es contrato).
   La página la activa declarando window.SENDA.estetica = () => ({ ... }) con:
     entorno: {base, paneles:[[color, intensidad, x, y, z, ancho, alto], ...], mate, brillante}
        → luz por imagen: una «habitación» pequeña con paneles de color se convierte en mapa de entorno (PMREM).
          Metales, charcos y cascos reflejan la paleta del mundo. Se calcula una vez; luego cuesta casi nada.
     brillo: {fuerza, radio, umbral, gamma}   (gamma:false en páginas que no usan salida sRGB: Teseo y EP-7)
        → resplandor solo en lo muy luminoso (neones, pantallas, motores). Solo en calidad alta y sin pantalla táctil;
          se dibuja a media resolución. Si las librerías no cargan, no pasa nada.
     cielo: {malla, luz:() => DirectionalLight, hemi:() => HemisphereLight, estado:() => ({arriba, medio, horizonte, niebla, nubes, luzNubes, estrellas, luna:[x,y,z]|null, momento, lluvia, clave})}
          Con mundos/<mundo>.json (horizonte.js) y «momento», las lunas del mundo sustituyen a «luna», con su fase, y aparecen los hitos lejanos.
          Con «luz» y «hemi», la luz principal viene del astro que manda a esa hora (SENDA_MUNDO.iluminar).
        → cielo generado: degradado, nubes que se mueven (iluminadas por debajo por la ciudad), estrellas y luna con halo.
          Sustituye el material de la cúpula que ya tiene la página; estado() se consulta en cada fotograma y, si cambia
          su «clave» (la hora, el día), se actualizan los colores sin rehacer nada.
     luzSombras: {luz:() => DirectionalLight, radio}
        → sombras de verdad de esa luz (luna o sol), en un cuadro de «radio» metros que sigue a la cámara.
          Mapa de 2048 en calidad alta, 1024 en media; en baja, nada.
     sombras: () => [[objeto, radio], ...]
        → sombras de contacto falsas (una mancha suave bajo cada objeto, que lo sigue si se mueve).
     ao: {niveles:[0, 4.2, [y, x0, z0, x1, z1], ...], alto, techo, fuerza, en:() => Object3D}
        → oclusión ambiental económica: oscurece paredes, pilares y muebles junto al suelo (y algo bajo el techo) de cada planta.
          Solo en superficies verticales y en lo estático de «en» (por defecto, toda la escena menos las figuras); un único programa compartido.
     haces: () => [{de, a, r0, r1, color, op, vis}]   (de/a: [x,y,z], Object3D o función)
        → luz volumétrica económica: un haz (cono aditivo de bordes suaves que se desvanece) por foco, ventana o farola.
     halos: () => [{en, tam, color, op, vis}]
        → resplandor alrededor de bombillas y apliques (una lámina que mira a la cámara).
     En marcha: SENDA_ESTETICA.haz({...}) y SENDA_ESTETICA.halo({...}) añaden uno y devuelven su malla (p. ej. focos de una escena).
   Si la página no declara nada, este archivo no hace nada. */
(function(){
  const G=window.SENDA; if(!G||!G.estetica||!window.THREE) return;
  const PF=window.SENDA_PERFIL; let C; try{ C=G.estetica()||{}; }catch(e){ return; } ['entorno','brillo'].forEach(k=>{ if(!C[k]&&PF.aspecto[k]) C[k]=PF.aspecto[k]; }); /* la identidad del escenario y cuánto se pone de cada efecto: perfiles.js */
  const ren=G.ren(), scene=G.scene(), cam=G.cam();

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
  function seguir(){ const con=PF.v('contacto')>0; SOM.forEach(s=>{ let vis=con&&s.o.visible, p=s.o; while(vis&&p.parent){ p=p.parent; vis=p.visible; } s.m.visible=vis; if(!vis) return; s.o.getWorldPosition(s.v); s.m.position.set(s.v.x,s.y,s.v.z); }); }

  // ---------- 3. resplandor (bloom) ----------
  /* Propio (01/01/2027), en lugar del compositor de three.js: aquel suavizaba a 4x todas sus pasadas y gastaba dos tercios del fotograma. Aquí solo se suaviza la escena;
     lo luminoso se reduce en seis pasos (de un cuarto a 1/128), se vuelve a sumar y un único dibujo final lo junta con la imagen y pone la salida sRGB. Sin descargas. */
  const PINTA=window.SENDA_PINTA=window.SENDA_PINTA||{espera:false}, tapada=()=>!!(window.SENDA_CARGA&&SENDA_CARGA.lista&&!SENDA_CARGA.lista());
  let RS=null, activo=false;
  function resplandor(B){ const T=THREE, gam=B.gamma!==false, N=6, PESO=[0.45,0.5,0.6,0.6,0.58,0.56], q=new T.Mesh(new T.PlaneGeometry(2,2)), es=new T.Scene(), ca=new T.Camera(); q.frustumCulled=false; es.add(q); es.matrixAutoUpdate=false;
    const VS='varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.0,1.0); }', mat=(U,f,mez)=>new T.ShaderMaterial({uniforms:U,vertexShader:VS,fragmentShader:'varying vec2 v; uniform sampler2D t; uniform vec2 p;\n'+f,depthTest:false,depthWrite:false,toneMapped:false,...(mez?{blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,transparent:true}:{})});
    const alto=mat({t:{value:null},p:{value:new T.Vector2()},u:{value:0.8}},'uniform float u; vec3 b(vec2 d){ vec3 c=texture2D(t,v+d*p).rgb; return c*smoothstep(u,u+0.02,dot(c,vec3(0.299,0.587,0.114))); } void main(){ gl_FragColor=vec4((b(vec2(-1.0))+b(vec2(1.0))+b(vec2(1.0,-1.0))+b(vec2(-1.0,1.0)))*0.25,1.0); }'),
      baja=mat({t:{value:null},p:{value:new T.Vector2()}},'void main(){ vec3 c=texture2D(t,v).rgb*4.0; c+=texture2D(t,v-p).rgb+texture2D(t,v+p).rgb+texture2D(t,v+vec2(p.x,-p.y)).rgb+texture2D(t,v+vec2(-p.x,p.y)).rgb; gl_FragColor=vec4(c*0.125,1.0); }'),
      sube=mat({t:{value:null},p:{value:new T.Vector2()},k:{value:1}},'uniform float k; void main(){ vec2 a=vec2(p.x,0.0), b=vec2(0.0,p.y); vec3 c=(texture2D(t,v-p).rgb+texture2D(t,v+p).rgb+texture2D(t,v+a-b).rgb+texture2D(t,v-a+b).rgb)+(texture2D(t,v-a).rgb+texture2D(t,v+a).rgb+texture2D(t,v-b).rgb+texture2D(t,v+b).rgb)*2.0+texture2D(t,v).rgb*4.0; gl_FragColor=vec4(c*k*0.0625,1.0); }',true),
      fin=mat({t:{value:null},p:{value:new T.Vector2()},g:{value:null},k:{value:0}},'uniform sampler2D g; uniform float k; void main(){ vec3 c=texture2D(t,v).rgb; if(k>0.0) c+=texture2D(g,v).rgb*k;'+(gam?' c=mix(pow(max(c,vec3(0.0)),vec3(0.41666))*1.055-0.055,c*12.92,vec3(lessThanEqual(c,vec3(0.0031308))));':'')+' gl_FragColor=vec4(c,1.0); }');
    const op={minFilter:T.LinearFilter,magFilter:T.LinearFilter,format:T.RGBAFormat}, MS=ren.capabilities.isWebGL2&&T.WebGLMultisampleRenderTarget&&!/[?&]ms=0/.test(location.search);
    const E=new (MS?T.WebGLMultisampleRenderTarget:T.WebGLRenderTarget)(4,4,{...op,stencilBuffer:true}), R=[]; for(let i=0;i<N;i++) R.push(new T.WebGLRenderTarget(4,4,{...op,type:ren.capabilities.isWebGL2&&ren.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,depthBuffer:false})); if(MS) E.samples=4; /* profundidad de 24 bits: con 16 las superficies juntas parpadean */
    let hecho=false; /* al resolver el suavizado, three.js copia también profundidad y plantilla, que aquí no lee nadie: 11 ms por fotograma en la Iris Xe. Se declaran para crear el lienzo y después se retiran */
    const pinta=(m,rt)=>{ q.material=m; ren.setRenderTarget(rt); orig(es,ca); };
    return {E,R,tam(){ const k=Math.min(ren.getPixelRatio(),1), w=Math.round(innerWidth*k), h=Math.round(innerHeight*k); hecho=false; E.setSize(w,h); R.forEach((r,i)=>r.setSize(Math.max(2,w>>(i+2)),Math.max(2,h>>(i+2)))); },
      dibuja(s,c){ E.depthBuffer=E.stencilBuffer=!hecho; hecho=true; ren.setRenderTarget(E); orig(s,c); const k=(B.fuerza||0.8)*PF.v('brillo'), ac=ren.autoClear, sa=ren.shadowMap.autoUpdate, nu=ren.shadowMap.needsUpdate; ren.shadowMap.autoUpdate=ren.shadowMap.needsUpdate=false; ren.autoClear=false;
        if(k>0){ alto.uniforms.t.value=E.texture; alto.uniforms.p.value.set(1/E.width,1/E.height); alto.uniforms.u.value=B.umbral!=null?B.umbral:0.8; pinta(alto,R[0]);
          for(let i=1;i<N;i++){ baja.uniforms.t.value=R[i-1].texture; baja.uniforms.p.value.set(1/R[i-1].width,1/R[i-1].height); pinta(baja,R[i]); }
          const r=B.radio||0.5, w=i=>PESO[i]*(0.55+r); for(let i=N-1;i>0;i--){ sube.uniforms.t.value=R[i].texture; sube.uniforms.p.value.set(1/R[i].width,1/R[i].height); sube.uniforms.k.value=i===N-1?w(i)/w(i-1):w(i)/w(i-1); pinta(sube,R[i-1]); } fin.uniforms.k.value=k*w(0); }
        else fin.uniforms.k.value=0; fin.uniforms.t.value=E.texture; fin.uniforms.g.value=R[0].texture; pinta(fin,null); ren.autoClear=ac; ren.shadowMap.autoUpdate=sa; ren.shadowMap.needsUpdate=nu; }}; }
  addEventListener('resize',()=>setTimeout(()=>RS&&RS.tam(),0));
  // la página sigue llamando a ren.render(scene, cam) como siempre; si el resplandor está activo, se dibuja a través de él
  const orig=ren.render.bind(ren); let dentro=false;
  ren.render=function(s,c){ if(s===scene&&!dentro&&!ren.getRenderTarget()){ if(PINTA.luz&&tapada()) return; /* la luz horneada está en camino: dibujar antes compilaría todo dos veces. Con destino propio (monitores de seguridad) se dibuja directo */ voPaso(); seguir(); if(HZ.length||HL.length) volTick(); if(CI) CI.tick(); if(SR) SR.tick();
      if(RS&&activo&&!(ren.xr&&ren.xr.isPresenting)){ dentro=true; try{ RS.dibuja(s,c); } finally{ dentro=false; } return; } } return orig(s,c); };
  function decidir(){ const k=C.brillo?PF.v('brillo'):0; activo=k>0||!!(RS&&PF.nivel==='media'&&PF.dispositivo==='pc'); /* en «media», sin resplandor pero por el mismo camino: así no se recompila nada */ if(k>0&&!RS){ RS=resplandor(C.brillo); RS.tam(); } }
  addEventListener('senda-perfil',decidir);

  // ---------- 4. cielo generado ----------
  const VS='varying vec3 vD; void main(){ vD=(modelMatrix*vec4(position,0.0)).xyz; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.0); gl_Position.z=gl_Position.w*0.99999; }';
  const FS=['uniform vec3 uA,uM,uH,uN,uLN,uLu; uniform float uNub,uEst,uT,uLuOn; uniform vec4 uL2[2]; uniform vec3 uLc[2]; uniform vec3 uSol,uRe; varying vec3 vD;',
    'float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }',
    'float h3(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }',
    'float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }',
    'float fbm(vec2 p){ float a=0.5, s=0.0; for(int k=0;k<5;k++){ s+=a*vn(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }',
    /* luna del mundo: disco con mares y fase (la ilumina el sol del mundo) y un halo proporcional a su tamaño y a la parte iluminada; uL2 = dirección y radio angular */
    'vec3 luna(vec3 d,vec4 L,vec3 C,float cov){ if(L.w<=0.0||L.y<-0.05) return vec3(0.0); float m=dot(d,L.xyz); vec3 h=C*(pow(max(m,0.0),0.4/(L.w*L.w))*0.22+pow(max(m,0.0),24.0)*0.05)*(1.0-cov*0.5)*min(1.0,L.w/0.0209)*(0.35+0.65*(0.5-0.5*dot(L.xyz,uSol))); vec3 q=(d-L.xyz*m)/L.w; float r2=dot(q,q); if(m<0.0||r2>1.0) return h; vec3 n=q-L.xyz*sqrt(1.0-r2); float s=smoothstep(-0.06,0.22,dot(n,uSol)); float mar=mix(0.42,1.0,smoothstep(0.36,0.58,fbm(n.xy*2.6+n.z*1.7+L.w*900.0))); float bo=smoothstep(1.0,0.9,r2); return h*(1.0-0.45*bo)+C*(0.02+0.74*s*mar)*(1.0-cov*0.85)*bo; }',
    'void main(){ vec3 d=normalize(vD); float e=d.y;',
    ' vec3 c=mix(uH,uM,smoothstep(0.0,0.2,e)); c=mix(c,uA,smoothstep(0.2,0.75,e));',
    ' float cov=0.0; if(e>0.0){ vec2 q=d.xz/(e+0.15); vec2 w=vec2(uT*0.012,uT*0.004);',
    '  float n=fbm(q*0.9+w), n2=fbm(q*2.3-w*1.7); cov=smoothstep(1.0-uNub,1.0-uNub+0.32,n*0.75+n2*0.35)*smoothstep(0.0,0.14,e);',
    '  vec3 cc=mix(uLN*(0.55+0.6*(1.0-e)), uM*1.25+vec3(0.03), smoothstep(0.35,0.85,n2));',   /* panza de la nube, encendida por la ciudad */
    '  if(uLuOn>0.5){ float ml=max(dot(d,normalize(uLu)),0.0); cc+=vec3(0.55,0.6,0.7)*pow(ml,8.0)*0.5; }',
    '  c=mix(c,cc,cov*0.92); }',
    ' if(uEst>0.0&&e>0.02){ vec3 g=floor(d*220.0); float st=smoothstep(0.9968,1.0,h3(g)); st*=0.6+0.4*sin(uT*1.7+h3(g+3.1)*40.0); c+=vec3(0.85,0.9,1.0)*st*uEst*(1.0-cov)*smoothstep(0.02,0.25,e); }',
    ' c+=luna(d,uL2[0],uLc[0],cov)+luna(d,uL2[1],uLc[1],cov);',
    ' if(uLuOn>0.5){ float m=dot(d,normalize(uLu)); c+=vec3(1.0,0.97,0.9)*smoothstep(0.99955,0.99975,m)*(1.0-cov*0.85)*1.6; c+=vec3(0.6,0.66,0.8)*(pow(max(m,0.0),220.0)*0.35+pow(max(m,0.0),16.0)*0.06)*(1.0-cov*0.5); }',
    ' if(uRe.z>0.0&&e>-0.02) c+=vec3(1.0,0.62,0.5)*uRe.z*pow(max(dot(normalize(d.xz+1e-5),uRe.xy),0.0),5.0)*exp(-max(e,0.0)*4.5);', /* la ciudad, por debajo del horizonte */
    ' c=mix(uN,c,smoothstep(-0.02,0.2,e));',
    ' gl_FragColor=vec4(c+(h2(gl_FragCoord.xy)-0.5)/200.0,1.0); }' /* grano mínimo: sin escalones en los degradados oscuros */].join('\n');
  let CI=null;
  function cielo(Q){ try{ if(!Q||!Q.malla) return;
    const col=v=>new THREE.Color(v==null?0:v), U={uA:{value:col()},uM:{value:col()},uH:{value:col()},uN:{value:col()},uLN:{value:col()},uLu:{value:new THREE.Vector3(0,1,0)},uNub:{value:0.5},uEst:{value:0},uT:{value:0},uLuOn:{value:0},uL2:{value:[new THREE.Vector4(),new THREE.Vector4()]},uLc:{value:[col(),col()]},uSol:{value:new THREE.Vector3(0,-1,0)},uRe:{value:new THREE.Vector3()}};
    Q.malla.material=new THREE.ShaderMaterial({uniforms:U,vertexShader:VS,fragmentShader:FS,side:THREE.BackSide,depthWrite:false,fog:false}); Q.malla.renderOrder=1; /* después de los opacos: solo se calcula el cielo que se ve */
    let clave=null; const t0=performance.now();
    CI={tick(){ U.uT.value=(performance.now()-t0)/1000; const E=Q.estado(), W=window.SENDA_MUNDO&&SENDA_MUNDO.listo?SENDA_MUNDO:null; if(W&&E&&E.momento) W.horizonte({scene,cam,malla:Q.malla,E}); const cl=E&&E.clave+(W?'·m'+W.dia:''); if(!E||cl===clave) return; clave=cl;
      U.uA.value.set(E.arriba); U.uM.value.set(E.medio); U.uH.value.set(E.horizonte); U.uN.value.set(E.niebla!=null?E.niebla:E.horizonte); U.uLN.value.set(E.luzNubes!=null?E.luzNubes:E.horizonte);
      U.uNub.value=E.nubes!=null?E.nubes:0.5; U.uEst.value=E.estrellas||0; const LL=W&&E.momento?W.lunas(E.momento):null; U.uLuOn.value=E.luna&&!LL?1:0; if(LL){ if(Q.luz) W.iluminar(Q.luz(),Q.hemi&&Q.hemi(),E.momento); U.uRe.value.fromArray(W.resplandor(E.momento)); const s=W.sol(E.momento); U.uSol.value.set(s[0],s[1],s[2]); LL.slice(0,2).forEach((l,i)=>{ U.uL2.value[i].set(l.dir[0],l.dir[1],l.dir[2],l.radio); U.uLc.value[i].set(l.color).multiplyScalar(0.86+0.14*Math.sqrt(l.luz)); }); } if(E.luna) U.uLu.value.set(E.luna[0],E.luna[1],E.luna[2]); }};
    CI.tick();
  }catch(e){ console.warn('cielo',e); } }

  // ---------- 5. sombras de verdad ----------
  let SR=null;
  function luzSombras(Q){ try{ let n=PF.v('sombras'); if(SR||!n||!Q||!Q.luz) return; const L=Q.luz(); if(!L) return;
    ren.shadowMap.enabled=true; ren.shadowMap.type=THREE.PCFSoftShadowMap; L.castShadow=true; L.shadow.mapSize.set(n,n);
    const r=Q.radio||32, sc=L.shadow.camera; sc.left=-r; sc.right=r; sc.top=r; sc.bottom=-r; sc.near=1; sc.far=420; sc.updateProjectionMatrix(); L.shadow.bias=-0.0005; L.shadow.normalBias=0.03;
    if(!L.target.parent) scene.add(L.target); const dir=L.position.clone().sub(L.target.position).normalize(), v=new THREE.Vector3(); let tm=0;
    const marcar=()=>scene.traverse(o=>{ if(!o.isMesh||o.userData.sr) return; o.userData.sr=1; const ms=Array.isArray(o.material)?o.material:[o.material], m=ms[0];
      if(!m||m.isShaderMaterial||m.transparent||m.side===THREE.BackSide) return; const lit=!m.isMeshBasicMaterial; o.receiveShadow=lit; o.castShadow=lit&&o.userData.sombra!==false; /* sombra:false: relieve pegado a un muro que ya da la suya */ if(lit) ms.forEach(x=>{ x.needsUpdate=true; }); });
    /* SOMBRA DE LO FIJO: cada pieza del decorado costaba una llamada más en el mapa de sombras. Sus formas se juntan en una malla por zona de 40 m que solo existe durante
       ese pase; lo que se ve no cambia. Si una pieza se mueve, se oculta o se quita, sale del grupo y vuelve a dar sombra por su cuenta. */
    const t00=performance.now(), SOM={hecho:false,L:[],P:[],funde(){ const G=window.SENDA, grp=G&&G.grp&&G.grp(); if(!grp||!grp.userData.merged) return; SOM.hecho=true; const viva=new Set(), B=new Map(), w=new THREE.Vector3(); try{ (G.keep?G.keep():[]).forEach(o=>o&&viva.add(o)); }catch(e){} scene.updateMatrixWorld(true);
      grp.traverse(o=>{ if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||!o.castShadow||Array.isArray(o.material)||o.material.alphaTest>0||o.material.transparent||o.customDepthMaterial||o.geometry.morphAttributes.position||o.userData.vivo) return; const g=o.geometry, n=g.index?g.index.count:g.attributes.position.count; if(n>24000||g.drawRange.count!==Infinity) return;
        for(let q=o;q&&q!==grp;q=q.parent) if(!q.visible||viva.has(q)||q.userData.modelo||q.userData.rig||q.userData.vivo||q.userData.fisica) return; if(!g.boundingSphere) g.computeBoundingSphere(); w.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
        const sd=o.material.shadowSide!=null?'s'+o.material.shadowSide:o.material.side, k=sd+'|'+Math.floor(w.x/40)+'|'+Math.floor(w.z/40); if(!B.has(k)) B.set(k,[]); B.get(k).push(o); });
      B.forEach(L=>{ if(L.length>1) SOM.malla(L); }); },
      malla(L){ let nv=0, ni=0; L.forEach(o=>{ const g=o.geometry; nv+=g.attributes.position.count; ni+=g.index?g.index.count:g.attributes.position.count; }); const P=new Float32Array(nv*3), I=new Uint32Array(ni), v=new THREE.Vector3(); let ov=0, oi=0;
        L.forEach(o=>{ const g=o.geometry, p=g.attributes.position, ix=g.index, inv=o.matrixWorld.determinant()<0; for(let i=0;i<p.count;i++) v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).toArray(P,(ov+i)*3); const n=ix?ix.count:p.count; for(let i=0;i<n;i++){ const j=inv?i-i%3+(2-i%3):i; I[oi+i]=(ix?ix.getX(j):j)+ov; } ov+=p.count; oi+=n; });
        const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(P,3)); g.setIndex(new THREE.BufferAttribute(I,1)); g.computeBoundingSphere(); const m0=L[0].material, m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:m0.side})); if(m0.shadowSide!=null) m.material.shadowSide=m0.shadowSide;
        m.name='sombra_fija'; m.castShadow=true; m.visible=false; m.matrixAutoUpdate=false; m.userData.sr=2; m.userData.sinColision=true; m.raycast=()=>{}; scene.add(m); m.updateMatrixWorld(true); const q={m,L:L.map(o=>({o,e:o.matrixWorld.elements.slice()}))}; L.forEach(o=>o.castShadow=false); SOM.P.push(q); },
      revisa(){ SOM.P.slice().forEach(q=>{ let mal=null; q.L.forEach(k=>{ let v=true, a=k.o; while(a&&a!==scene){ if(!a.visible){ v=false; break; } a=a.parent; } if(!a) v=false; const e=k.o.matrixWorld.elements; if(v) for(const i of [0,2,5,12,13,14]) if(Math.abs(e[i]-k.e[i])>1e-3){ v=false; break; } if(!v) (mal=mal||new Set()).add(k.o); });
        if(!mal) return; const R=q.L.filter(k=>!mal.has(k.o)).map(k=>k.o); mal.forEach(o=>o.castShadow=true); scene.remove(q.m); q.m.geometry.dispose(); SOM.P.splice(SOM.P.indexOf(q),1); if(R.length>1) SOM.malla(R); else R.forEach(o=>o.castShadow=true); }); }};
    { const M=ren.shadowMap, r0=M.render; let tr=0; M.render=function(...a){ if(!SOM.P.length||!M.needsUpdate) return r0.apply(this,a); if(tr++%8===0) SOM.revisa(); /* unas cuatro veces por segundo */ SOM.P.forEach(q=>q.m.visible=true); try{ return r0.apply(this,a); } finally{ SOM.P.forEach(q=>q.m.visible=false); } }; }
    ren.shadowMap.autoUpdate=false; let par=0, tSom=0, cielo0=true; const vSom=new THREE.Vector3(); /* el mapa se redibuja un fotograma sí y otro no: en Oasis era un tercio de las llamadas. Su matriz solo cambia al redibujarlo, así que no se desalinea */
    SR={SOM,perfil(){ const k=PF.v('sombras'); L.castShadow=k>0; if(k>0&&k!==n){ n=k; L.shadow.mapSize.set(n,n); if(L.shadow.map){ L.shadow.map.dispose(); L.shadow.map=null; } } ren.shadowMap.needsUpdate=true; },tick(){ if(!L.castShadow) return; if(L.userData.dir) dir.copy(L.userData.dir); /* la página puede cambiar de astro con la hora */ cam.getWorldPosition(v); { const SE=window.SENDA_SECTORES, a=performance.now(); if(SE&&!SE.cielo){ if(a-tSom>1000||v.distanceToSquared(vSom)>16){ tSom=a; vSom.copy(v); ren.shadowMap.needsUpdate=true; } else return; } /* bajo techo y sin ver la calle: el mapa se queda como estaba */ else { tSom=0; if(par++%2===0||!cielo0) ren.shadowMap.needsUpdate=true; } cielo0=!SE||SE.cielo; } const k=r*2/n; v.x=Math.round(v.x/k)*k; v.z=Math.round(v.z/k)*k; /* sin parpadeo al andar */
      L.target.position.set(v.x,0,v.z); L.position.copy(L.target.position).addScaledVector(dir,200); const t=performance.now(); if(t-tm>2000){ tm=t; marcar(); if(!SOM.hecho&&t-t00>7000) SOM.funde(); } }};
  }catch(e){ console.warn('sombras',e); } }

  // ---------- 6. oclusión ambiental económica ----------
  const AOU={uAoL:{value:[0,1e4,1e4,1e4]},uAoZ:{value:[0,0,0,0].map(()=>new THREE.Vector4(-1e5,-1e5,1e5,1e5))},uAoA:{value:0.9},uAoT:{value:0.5},uAoF:{value:0.45}};
  const aoCompile=function(sh){ Object.assign(sh.uniforms,AOU);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vAoY; varying float vAoN; varying vec2 vAoP;')
      .replace('#include <project_vertex>','#include <project_vertex>\n vec4 aoW=vec4(transformed,1.0);\n #ifdef USE_INSTANCING\n aoW=instanceMatrix*aoW;\n #endif\n aoW=modelMatrix*aoW; vAoY=aoW.y; vAoP=aoW.xz; vAoN=abs(normalize(mat3(modelMatrix)*objectNormal).y);');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vAoY; varying float vAoN; varying vec2 vAoP; uniform float uAoL[4]; uniform vec4 uAoZ[4]; uniform float uAoA, uAoT, uAoF;')
      .replace(/#include <output_fragment>|gl_FragColor = vec4\( outgoingLight, diffuseColor\.a \);/,m=>'float aoB=-1e4, aoU=1e4; for(int i=0;i<4;i++){ float l=uAoL[i]; vec4 z=uAoZ[i]; if(vAoP.x<z.x||vAoP.y<z.y||vAoP.x>z.z||vAoP.y>z.w) continue; if(l<=vAoY+0.01) aoB=max(aoB,l); else aoU=min(aoU,l); }\n float aoK=mix(1.0-uAoF,1.0,smoothstep(0.0,uAoA,vAoY-aoB))*mix(1.0-uAoF*0.5,1.0,smoothstep(0.0,uAoT,aoU-vAoY));\n outgoingLight*=mix(aoK,1.0,smoothstep(0.35,0.7,vAoN));\n'+m); }; /* r128 escribe gl_FragColor a mano; versiones nuevas usan output_fragment */
  function ao(Q){ try{ if(!Q) return; if(Q.volumen) return volumen(Q); const N=(Q.niveles||[0]).slice(0,4), L=N.map(n=>Array.isArray(n)?n[0]:n); N.forEach((n,i)=>{ if(Array.isArray(n)&&n.length>=5) AOU.uAoZ.value[i].set(n[1],n[2],n[3],n[4]); }); while(L.length<4) L.push(1e4); AOU.uAoL.value=L; /* nivel: y, o [y, x0, z0, x1, z1] si solo cuenta en una zona */ if(Q.alto) AOU.uAoA.value=Q.alto; if(Q.techo) AOU.uAoT.value=Q.techo; if(Q.fuerza!=null) AOU.uAoF.value=Q.fuerza;
    const raiz=(Q.en&&Q.en())||scene; const hechos=new Set(); const figura=o=>{ while(o){ if(o.userData&&(o.userData.modelo||o.userData.haz)) return true; o=o.parent; } return false; };
    const marcar=()=>raiz.traverse(o=>{ if(!o.isMesh||o.isSkinnedMesh||figura(o)) return; (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{ if(!m||hechos.has(m)||!(m.isMeshStandardMaterial||m.isMeshLambertMaterial||m.isMeshPhongMaterial)||m.onBeforeCompile!==THREE.Material.prototype.onBeforeCompile) return; hechos.add(m); m.onBeforeCompile=aoCompile; m.customProgramCacheKey=()=>'senda-ao'; m.needsUpdate=true; }); });
    marcar(); setTimeout(marcar,4000); setTimeout(marcar,12000); /* lo que llega tarde del catálogo */
  }catch(e){ console.warn('ao',e); } }

  /* Interiores fijos (p. ej. el Teseo): «volumen» = ao/<página>, horneado con hornear_ao.py. Son imágenes con una lámina por altura del aire de la escena:
       <página>.png       cuánta luz ambiental llega a cada punto (rincones);
       <página>_luz.png   si se pide «luz:true»: la luz de todas las lámparas fijas, con las sombras de paredes y muebles, y la dirección de la que viene.
     Con la segunda, las lámparas dejan de calcularse una a una en cada píxel: el sombreador hace una sola cuenta, sean 3 o 30. Las luces que no estaban al
     hornear (disparos, averías, focos de escena) siguen siendo dinámicas. «activo» dice cuándo vale (p. ej. no por fuera de la nave). ?ao=0 lo apaga. */
  const VOU={uVo:{value:null},uVl:{value:null},uVoA:{value:new THREE.Vector3()},uVoB:{value:new THREE.Vector3(1,1,1)},uVoN:{value:new THREE.Vector4(1,1,1,1)},uVlN:{value:new THREE.Vector4(1,1,1,1)},uVoF:{value:0},uVlF:{value:0}};
  const VPF='varying vec3 vVoP; uniform sampler2D uVo, uVl; uniform vec3 uVoA, uVoB; uniform vec4 uVoN, uVlN; uniform float uVoF, uVlF; vec4 voT, vlT; float voY, vlY; bool voS;\n'
    +'vec2 voC(vec3 g,float y,vec4 N){ vec2 c=vec2(mod(y,N.w),floor(y/N.w)), R=vec2(N.w,ceil(N.y/N.w)); return (c+clamp(g.xz,vec2(0.5),N.xz-0.5)/N.xz)/R; }\n'
    +'void voIni(){ vec3 f=(vVoP-uVoA)/(uVoB-uVoA); voS=(uVoF>0.0||uVlF>0.0)&&all(greaterThan(f,vec3(0.0)))&&all(lessThan(f,vec3(1.0))); vec3 g=f*uVoN.xyz; float y=clamp(g.y-0.5,0.0,uVoN.y-1.001), i=floor(y); voT=vec4(voC(g,i,uVoN),voC(g,i+1.0,uVoN)); voY=y-i; if(uVlF>0.0){ g=f*uVlN.xyz; y=clamp(g.y-0.5,0.0,uVlN.y-1.001); i=floor(y); vlT=vec4(voC(g,i,uVlN),voC(g,i+1.0,uVlN)); vlY=y-i; } }\n'
    +'float voz(){ return voS?mix(1.0,mix(texture2D(uVo,voT.xy).r,texture2D(uVo,voT.zw).r,voY),uVoF):1.0; }\n'
    +'vec3 voR(float m){ vec2 e=vec2(1.0,0.5), d=vec2(0.0,0.5*m); return mix(texture2D(uVl,vlT.xy*e+d).rgb,texture2D(uVl,vlT.zw*e+d).rgb,vlY); }\n';
  const voCompile=function(sh){ if(sh.fragmentShader.indexOf('#include <lights_fragment_begin>')<0||sh.vertexShader.indexOf('#include <project_vertex>')<0||sh.vertexShader.indexOf('#include <beginnormal_vertex>')<0) return; Object.assign(sh.uniforms,VOU);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vVoP;')
      .replace('#include <project_vertex>','#include <project_vertex>\n { vec4 q=vec4(transformed,1.0); vec3 n=objectNormal;\n #ifdef USE_INSTANCING\n q=instanceMatrix*q; n=mat3(instanceMatrix)*n;\n #endif\n vVoP=(modelMatrix*q).xyz+normalize(mat3(modelMatrix)*n+vec3(1e-5))*0.17; }');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+VPF)
      .replace('#include <lights_fragment_begin>','#include <lights_fragment_begin>\n voIni(); if(voS&&uVlF>0.0){ vec3 vE=voR(0.0), vD=voR(1.0)*2.0-1.0; vE*=vE*uVlF*1.12; float vc=min(length(vD),1.0); IncidentLight vL; vL.color=vE*vc; vL.direction=normalize((viewMatrix*vec4(vD+vec3(0.0,1e-4,0.0),0.0)).xyz); vL.visible=true; RE_Direct(vL,geometry,material,reflectedLight); reflectedLight.indirectDiffuse+=vE*(1.0-vc)*0.25*PI*BRDF_Diffuse_Lambert(material.diffuseColor); }')
      .replace('#include <aomap_fragment>','#include <aomap_fragment>\n { float k=voz(); k*=k; reflectedLight.indirectDiffuse*=k; reflectedLight.directDiffuse*=mix(1.0,k,uVlF>0.0?0.4:0.7);\n #ifdef STANDARD\n reflectedLight.indirectSpecular*=k;\n #endif\n }'); };
  /* Todos los materiales con luz pasan por voCompile, también los que ya traen su propio retoque (caras, cuerpos): se encadenan. Los que lleguen después, también. */
  function engancha(){ const P=THREE.Material.prototype, base=function(sh,r){ voCompile(sh,r); }; base.vo=true; Object.defineProperty(P,'onBeforeCompile',{configurable:true,get(){ return this._obc||base; },set(f){ if(!f||f===base){ this._obc=undefined; return; } if(f.vo){ this._obc=f; return; } const w=function(sh,r){ f.call(this,sh,r); voCompile(sh,r); }; w.vo=true; const t=f.toString()+'|vo'; w.toString=()=>t; this._obc=w; }}); 
    scene.traverse(o=>{ if(o.material) [].concat(o.material).forEach(m=>{ if(!m) return; if(Object.prototype.hasOwnProperty.call(m,'onBeforeCompile')){ const f=m.onBeforeCompile; delete m.onBeforeCompile; m.onBeforeCompile=f; } m.needsUpdate=true; }); }); }
  let VOQ=null, voListo=false, voGrp=null, voL=[];
  function voPaso(){ if(!VOQ) return; const a=!VOQ.activo||VOQ.activo(), g=VOQ.raiz?VOQ.raiz():G.grp&&G.grp(); VOU.uVoF.value=voListo&&a?(VOQ.fuerza!=null?VOQ.fuerza:0.8):0; const l=voListo&&a&&!!VOQ.j.luces&&VOQ.luz; VOU.uVlF.value=l?VOQ.j.luz:0;
    if(l&&g&&g!==voGrp){ voGrp=g; const v=new THREE.Vector3(); g.updateMatrixWorld(true); g.traverse(o=>{ if(!o.isPointLight) return; o.getWorldPosition(v); if(VOQ.j.luces.some(q=>Math.abs(q[0]-v.x)+Math.abs(q[1]-v.y)+Math.abs(q[2]-v.z)<0.06)){ o.visible=false; o.userData.horneada=true; } }); } }
  function volumen(Q){ const b=Q.volumen; if(!b||/[?&]ao=0/.test(location.search)) return; const t2=(t,f)=>{ t.minFilter=t.magFilter=THREE.LinearFilter; t.generateMipmaps=false; t.flipY=false; t.format=f; t.needsUpdate=true; return t; };
    const c=document.createElement('canvas'); c.width=c.height=1; const g=c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,1,1); VOU.uVo.value=t2(new THREE.CanvasTexture(c),THREE.LuminanceFormat); VOU.uVl.value=t2(new THREE.CanvasTexture(c),THREE.RGBFormat); engancha(); VOQ=Q;
    const lee=n=>new Promise((ok,ko)=>new THREE.TextureLoader().load(n,ok,undefined,ko)); if(Q.luz) PINTA.luz=true; /* la primera imagen espera a la luz: si no, se compilaría todo dos veces */
    fetch(b+'.json').then(r=>r.json()).then(j=>{ Q.j=j; return Promise.all([lee(b+'.png'),Q.luz&&j.luces?lee(b+'_luz.png'):null]); }).then(([o,l])=>{ VOU.uVo.value=t2(o,THREE.LuminanceFormat); if(l) VOU.uVl.value=t2(l,THREE.RGBFormat); else Q.luz=false; const j=Q.j; VOU.uVoA.value.fromArray(j.caja); VOU.uVoB.value.fromArray(j.caja,3); VOU.uVoN.value.set(j.n[0],j.n[1],j.n[2],j.cols); { const n=j.nl||j.n; VOU.uVlN.value.set(n[0],n[1],n[2],j.colsl||j.cols); } /* la rejilla de luz puede ser más gruesa que la de rincones */ voListo=true; window.SENDA_LUZH=!!Q.luz; }).catch(e=>{ Q.luz=false; console.warn('ao',e); }).then(()=>{ PINTA.luz=false; }); }

  // ---------- 7. luz volumétrica económica: haces y halos ----------
  const HZ=[], HL=[]; const pos=(x,v)=>{ if(!x) return null; if(typeof x==='function') x=x(); if(!x) return null; if(x.isObject3D) return x.getWorldPosition(v); return v.set(x[0],x[1],x[2]); };
  const HVS='#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec3 vN; varying vec3 vV; varying float vT; void main(){ vT=uv.y; vec4 w=modelMatrix*vec4(position,1.0); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w;\n#include <logdepthbuf_vertex>\n}'; /* las páginas usan profundidad logarítmica: sin estos trozos el haz no se ve */
  const HFS='#include <logdepthbuf_pars_fragment>\nuniform vec3 uC; uniform float uO; varying vec3 vN; varying vec3 vV; varying float vT; void main(){\n#include <logdepthbuf_fragment>\n float e=pow(abs(dot(normalize(vN),normalize(vV))),1.2); float a=uO*e*pow(vT,0.9); gl_FragColor=vec4(uC,a); }';
  function haz(D){ try{ const g=new THREE.CylinderGeometry(D.r0||0.15,D.r1||1.2,1,20,1,true); g.translate(0,-0.5,0); /* arriba (y=0) el foco, uv.y=1; abajo (y=-1) la punta */
    const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:{uC:{value:new THREE.Color(D.color||0xfff0d0)},uO:{value:0.18}},vertexShader:HVS,fragmentShader:HFS,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false}));
    m.frustumCulled=false; m.renderOrder=5; m.userData.haz=D; scene.add(m); HZ.push(m); return m; }catch(e){ return null; } }
  const texHalo=(()=>{ const c=document.createElement('canvas'); c.width=c.height=64; const g=c.getContext('2d'), gr=g.createRadialGradient(32,32,0,32,32,32); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(0.25,'rgba(255,255,255,.45)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64); return new THREE.CanvasTexture(c); })();
  function halo(D){ try{ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:texHalo,color:new THREE.Color(D.color||0xffd6a0),transparent:true,opacity:D.op!=null?D.op:0.5,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
    s.scale.setScalar(D.tam||0.8); s.renderOrder=5; s.userData.halo=D; scene.add(s); HL.push(s); return s; }catch(e){ return null; } }
  const _a=new THREE.Vector3(), _b=new THREE.Vector3(), _d=new THREE.Vector3();
  const _Yn=new THREE.Vector3(0,-1,0);
  function volTick(){ const con=PF.v('haces')>0; HZ.forEach(m=>{ const D=m.userData.haz; const ok=con&&(!D.vis||D.vis())&&pos(D.de,_a)&&pos(D.a,_b); m.visible=!!ok; if(!ok) return; _d.subVectors(_b,_a); const L=_d.length(); if(L<0.01){ m.visible=false; return; }
      m.position.copy(_a); m.quaternion.setFromUnitVectors(_Yn,_d.divideScalar(L)); m.scale.set(1,L,1); const U=m.material.uniforms; if(U&&U.uO) U.uO.value=D.op==null?0.18:(typeof D.op==='function'?D.op():D.op); });
    HL.forEach(s=>{ const D=s.userData.halo; const ok=con&&(!D.vis||D.vis())&&pos(D.en,_a); s.visible=!!ok; if(ok) s.position.copy(_a); }); }
  if(C.entorno) entorno(C.entorno);
  if(C.cielo) cielo(C.cielo);
  if(C.luzSombras){ luzSombras(C.luzSombras); addEventListener('senda-perfil',()=>{ if(SR) SR.perfil(); else luzSombras(C.luzSombras); }); }
  if(C.sombras) sombras(typeof C.sombras==='function'?C.sombras():C.sombras);
  if(C.ao) ao(C.ao);
  if(C.haces) (C.haces()||[]).forEach(haz);
  if(C.halos) (C.halos()||[]).forEach(halo);
  decidir();
  window.SENDA_ESTETICA={haz,halo,aoU:AOU,voU:VOU,get resplandor(){ return RS; },get brillo(){ return activo&&!!RS; }, decidir, get cielo(){ return !!CI; }, get sombrasReales(){ return !!SR&&PF.v('sombras')>0; }};
})();
