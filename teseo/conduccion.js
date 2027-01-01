/* conduccion.js — subir, conducir, bajar y estacionar el vehículo propio en un escenario (VEH-01, D33 y D34).
   El vehículo es el del depósito (SENDA_BANCO): mismo diseño, piezas, pintura, estado y dueño. Aquí solo se dibuja y se mueve; cifras, carga y traslados son de reglas/vehiculos.js.
   La página presta su terreno en SENDA.pista: {lugar, entrada:[x,z,rumbo], firme(x,z)→'asfalto'|'campo', libre(x,z), alto(x,z), obst, hooks, p, setP(), lock(v), conduce(v), libreDeMision(v), mando()→[x,y], dia(), conductor()→grupo|null, say()}.
   Mecánica y representación, separadas: velocidad máxima de CAP05b y mitad fuera de la carretera (CAP05: 60 y 30 m por turno). Aceleración y agarre son dibujo: salen de la FUE, el peso y la Maniobra de la ficha, y no cambian ninguna.
   Un golpe contra el decorado no quita PDE: el manual solo da daño entre dos vehículos.
   SENDA_CONDUCCION: accion() para el botón de la página · plaza() · conduce · camara · estado · paso() y rasgos() para pruebas. Sin vehículo aquí, no crea nada. */
(function(){
  const V=window.SENDA_VEHICULOS, DIB=window.SENDA_VEHICULO, B=window.SENDA_BANCO, P=window.SENDA&&SENDA.pista; if(!V||!DIB||!B||!P||!window.THREE) return;
  const S=()=>window.SENDA, K=THREE, lim=(v,a,b)=>Math.max(a,Math.min(b,v)), dec=(v,n)=>v.toLocaleString('es-ES',{minimumFractionDigits:n,maximumFractionDigits:n}), ev=(d)=>{ try{ dispatchEvent(new CustomEvent('senda:evento',{detail:Object.assign({lugar:P.lugar,tipo:'vehiculo'},d)})); }catch(e){} };

  /* ===== movimiento ===== */
  const FIRME={asfalto:{n:'Carretera vieja',v:1,agarre:7.5,freno:7,roce:.4,bache:.3},camino:{n:'Camino viejo',v:.5,agarre:5.6,freno:6,roce:.9,bache:.8}, campo:{n:'Campo',v:.5,agarre:4.4,freno:4.8,roce:1.6,bache:1}}, ATRAS=3.5;
  /** Lo que el dibujo necesita de la ficha. */
  function rasgos(v){ const d=V.limpio(v.diseno), c=V.calcular(d), kg=(V.peso(v)||1)+V.lleva(B.deposito(),v), n2=d.nivel===2, at=d.cuerpo==='compacto', sx=n2?1:.62, sy=n2?1:.68, sz=n2?1:.74, an=1.9*sz;
    return {max:c.kmh/3.6, acel:lim(35*c.fue/kg,1.1,4), agarre:lim(1+(c.maniobra||0)/100,.6,1.3), kg, largo:5.3*sx, ancho:an+(n2?.76:.63), batalla:3.24*sx, techo:(at?2.12:2.36)*sy, asiento:(at?(n2?.25:-.25):.75)*sx, lado:.44*sz, tablero:((at?1.4:1.75)-.42)*sx, mesa:1.46*sy, n2, sy, ojos:Math.min((at?2.12:2.36)*sy-.17,1.88*sy)}; }
  /** Un paso. s:{x,z,r,vx,vz,d} (r: rumbo, 0 mira a −z; d: dirección) · m:{gas,freno,giro,mano} de 0 a 1, giro de −1 a 1 (derecha +). toca(x,z,r) dice si ahí no cabe. Devuelve {v,golpe,patina}. */
  function paso(s,m,c,firme,dt,toca){ const F=FIRME[firme]||FIRME.campo, ax=-Math.sin(s.r), az=-Math.cos(s.r), lx=Math.cos(s.r), lz=-Math.sin(s.r), tope=c.max*F.v, ag=F.agarre*c.agarre; let u=s.vx*ax+s.vz*az, w=s.vx*lx+s.vz*lz;
    s.d+=(m.giro*.58/(1+Math.abs(u)*.09)-s.d)*Math.min(1,dt*5);
    if(m.gas>0){ if(u<-.2) u=Math.min(0,u+F.freno*m.gas*dt); else if(u<tope) u=Math.min(tope,u+c.acel*m.gas*(1-.85*Math.pow(Math.max(0,u)/tope,2))*dt); }
    if(m.freno>0){ if(u>.2) u=Math.max(0,u-F.freno*m.freno*dt); else u=Math.max(-ATRAS,u-c.acel*.7*m.freno*dt); }
    if(m.mano) u-=Math.sign(u)*Math.min(Math.abs(u),F.freno*.6*dt); if(!(m.gas>0)&&!(m.freno>0)) u-=Math.sign(u)*Math.min(Math.abs(u),(F.roce+Math.abs(u)*.06)*dt); if(u>tope) u=Math.max(tope,u-3.2*dt);
    if(m.cuesta&&(Math.abs(u)>.05||m.gas>0)) u-=3.4*m.cuesta*dt; /* la gravedad pesa a un tercio: las marchas cortas no se dibujan */
    const pide=u*Math.tan(s.d)/c.batalla, hay=ag/Math.max(1,Math.abs(u)), g=lim(pide,-hay,hay), patina=Math.abs(pide)>hay*1.05||Math.abs(w)>1.2; w-=Math.sign(w)*Math.min(Math.abs(w),ag*(m.mano?.4:1)*dt);
    s.vx=ax*u+lx*w; s.vz=az*u+lz*w; let golpe=0; const ya=toca(s.x,s.z,s.r), r=s.r-g*dt; if(ya||!toca(s.x,s.z,r)) s.r=r;
    if(ya){ const q=Math.hypot(s.vx,s.vz); if(q>1.5){ s.vx*=1.5/q; s.vz*=1.5/q; } s.x+=s.vx*dt; s.z+=s.vz*dt; /* si ya estaba metido en algo, se le deja salir despacio */ }
    else { const nx=s.x+s.vx*dt, nz=s.z+s.vz*dt; if(!toca(nx,nz,s.r)){ s.x=nx; s.z=nz; } else { const px=!toca(nx,s.z,s.r), pz=!toca(s.x,nz,s.r); if(px&&(!pz||Math.abs(s.vx)>Math.abs(s.vz))){ golpe=Math.abs(s.vz); s.x=nx; s.vz*=-.15; s.vx*=.96; } else if(pz){ golpe=Math.abs(s.vx); s.z=nz; s.vx*=-.15; s.vz*=.96; } else { golpe=Math.hypot(s.vx,s.vz); s.vx*=-.2; s.vz*=-.2; } } }
    return {v:s.vx*-Math.sin(s.r)+s.vz*-Math.cos(s.r),golpe,patina,giro:g}; }

  /* ===== el vehículo en el escenario ===== */
  const G=new K.Group(), C=new K.Group(); G.name='vehiculo_propio'; G.visible=false; G.add(C); S().scene().add(G); const keep0=S().keep; S().keep=()=>[...(keep0?keep0():[]),G]; /* se mueve: no se funde con el decorado */
  let id=null, v=null, c=null, s=null, M=null, RU=[], foco=null, faro=null, luces=false, dentro=false, interior=false, libre=false, mir=0, mirP=0, arr=null, cab=0, bal=0, bot=0, uAnt=0, km=0, guardaT=0, cuadroT=0, cuadro=null, hud=null, fig=null, tG=0, cue=0, lad=0, ult=null, gas=0, subeT=0, CG=null;
  const mias=()=>Object.values(V.vehiculos(B.deposito())).filter(q=>V.enSitio(q,P.lugar)&&V.conducible(q).ok);
  const toca=(x,z,r)=>{ const a=c.largo/2-.3, b=c.ancho/2-.3, fx=-Math.sin(r), fz=-Math.cos(r), lx=Math.cos(r), lz=-Math.sin(r), cabe=P.cabe||P.libre, mal=(i,j)=>!cabe(x+fx*i+lx*j,z+fz*i+lz*j); for(let k=0;k<=6;k++){ const i=-a+2*a*k/6; if(mal(i,b)||mal(i,-b)) return true; } return mal(a,0)||mal(-a,0); };
  function hueco(x,z,r){ if(!toca(x,z,r)) return [x,z,r]; for(let d=1;d<26;d+=1) for(let k=0;k<12;k++){ const a=k/12*6.283, X=x+Math.cos(a)*d, Z=z+Math.sin(a)*d; for(const q of [r,r+Math.PI/2]) if(!toca(X,Z,q)) return [X,Z,q]; } return [x,z,r]; }
  /* lo que ocupa aparcado, girado como está: un rectángulo recto dejaría atrapado a quien baja en diagonal */
  function ocupa(x,z,R){ if(!v||!libre||dentro) return false; const dx=x-s.x, dz=z-s.z, sn=Math.sin(s.r), cs=Math.cos(s.r); return Math.abs(-dx*sn-dz*cs)<c.largo/2+R&&Math.abs(dx*cs-dz*sn)<c.ancho/2+R; }
  function pon(){ v=mias().find(q=>q.id===id)||mias()[0]||null; if(M){ DIB.libera(M); C.remove(M); M=null; } if(!v){ G.visible=false; id=null; return false; } id=v.id; c=rasgos(v); km=v.km||0;
    const D=B.deposito(), o=DIB.vista(D,v); o.ruedas=true; M=DIB.malla(v.diseno,o); C.add(M); RU=[0,1,2,3].map(i=>M.getObjectByName('rueda'+i)).filter(Boolean); RU.forEach(q=>{ q.rotation.order='YXZ'; });
    const e=v.plaza||{x:P.entrada[0],z:P.entrada[1],r:P.entrada[2]}; s={x:e.x,z:e.z,r:e.r,vx:0,vz:0,d:0}; const h=hueco(e.x,e.z,e.r); s.x=h[0]; s.z=h[1]; s.r=h[2]; suelo(0); coloca(0);
    if(!foco){ foco=new K.SpotLight(0xffe2b0,0,42,.52,.7,1.2); faro=new K.Object3D(); foco.target=faro; C.add(foco,faro); } const n=c.n2?1:.65; foco.position.set(c.largo/2+.05,1.02*n,0); faro.position.set(c.largo/2+9,-.9,0);
    if(!cuadro){ const q=document.createElement('canvas'); q.width=256; q.height=96; const t=new K.CanvasTexture(q); t.encoding=K.sRGBEncoding; cuadro=new K.Mesh(new K.PlaneGeometry(.3,.1125),new K.MeshBasicMaterial({map:t,toneMapped:false})); cuadro.userData={q,t}; cuadro.rotation.set(0,-Math.PI/2,0); } C.add(cuadro); cuadro.position.set(c.tablero-.14,c.mesa+.3*c.sy,c.lado-.325); cuadro.visible=false; llevar(); return true; }
  /* lo que lleva a bordo: se ve encima y pesa al acelerar y al girar */
  function llevar(){ if(CG){ DIB.libera(CG); C.remove(CG); CG=null; } if(!v||!M) return; v=V.vehiculos(B.deposito())[id]||v; c=rasgos(v); const L=V.aBordo(B.deposito(),v), U=window.SENDA_BULTOS; if(!L.length||!U) return; CG=U.cargamento(M,v.diseno,L); C.add(CG); }
  /* inclinación del suelo bajo las ruedas */
  function suelo(dt){ const a=c.batalla/2, b=c.ancho/2-.2, fx=-Math.sin(s.r), fz=-Math.cos(s.r), lx=Math.cos(s.r), lz=-Math.sin(s.r), h=(i,j)=>P.alto(s.x+fx*i+lx*j,s.z+fz*i+lz*j), k=(h(a,0)-h(-a,0))/(2*a), l=(h(0,b)-h(0,-b))/(2*b), t=dt?Math.min(1,dt*9):1; cue+=(Math.atan(k)-cue)*t; lad+=(-Math.atan(l)-lad)*t; return k; }
  function coloca(dt){ G.position.set(s.x,P.alto(s.x,s.z)+bot,s.z); G.rotation.y=s.r+Math.PI/2; C.rotation.set(bal+lad,0,cab+cue); RU.forEach((q,i)=>{ q.rotation.z-=uAnt*dt/(c.n2?.54:.4); q.rotation.y=i>1?-s.d:0; }); }

  /* ===== guardar: el sitio es del vehículo, no de la sesión ===== */
  function guarda(){ if(!v) return; B.fresco(); const q=V.vehiculos(B.deposito())[id]; if(!q||!V.enSitio(q,P.lugar)) return; V.estacionar(q,{x:+s.x.toFixed(2),z:+s.z.toFixed(2),r:+s.r.toFixed(3)},Math.round(km)); B.guardar(); v=q; guardaT=0; }
  addEventListener('pagehide',()=>{ if(dentro) guarda(); });

  /* ===== subir y bajar ===== */
  const dist=()=>{ const q=P.p, dx=q.px-s.x, dz=q.pz-s.z, f=dx*-Math.sin(s.r)+dz*-Math.cos(s.r), l=dx*Math.cos(s.r)+dz*-Math.sin(s.r); return Math.hypot(Math.max(0,Math.abs(f)-c.largo/2),Math.max(0,Math.abs(l)-c.ancho/2)); };
  function sienta(){ if(fig||!(fig=P.conductor())) return; fig.userData.padre=fig.parent; C.add(fig); fig.position.set(c.asiento-.02,c.ojos+.1-1.34,c.lado); fig.rotation.set(0,-Math.PI/2,0); fig.visible=!interior; if(window.SENDA_MODELO) SENDA_MODELO.anim(fig,'Driving_Loop'); }
  function sube(){ if(!v||dentro) return; dentro=true; P.lock(true); P.conduce(true); P.setP({px:s.x,pz:s.z,yaw:s.r,pitch:-.05}); mir=0; mirP=-.05; s.rA=s.r; uAnt=0; luces=!P.dia(); subeT=performance.now(); sienta();
    window.SFX&&SFX('clang'); panel(true); P.say('«'+v.diseno.nombre+'». '+(matchMedia('(pointer:coarse)').matches?'La palanca acelera, frena y gira.':'W y S aceleran y frenan, A y D giran, Espacio es el freno de mano.')); ev({id,que:'sube'}); }
  function baja(){ if(!dentro) return; if(Math.hypot(s.vx,s.vz)>1){ P.say('Para primero.'); return; } const L=[1,-1].map(k=>[s.x+Math.cos(s.r)*k*(c.ancho/2+.55),s.z-Math.sin(s.r)*k*(c.ancho/2+.55)]).concat([1,-1].map(k=>[s.x-Math.sin(s.r)*k*(c.largo/2+.6),s.z-Math.cos(s.r)*k*(c.largo/2+.6)])), q=L.find(p=>P.libre(p[0],p[1])); if(!q){ P.say('No hay sitio para abrir. Muévelo un poco.'); return; }
    s.vx=s.vz=s.d=0; dentro=false; suelta(); P.setP({px:q[0],pz:q[1],yaw:s.r,pitch:0}); P.lock(false); P.conduce(false); luces=false; panel(false); coloca(0); guarda(); window.SFX&&(SFX.engine(0),SFX('clang')); P.say('Queda aquí. Al volver seguirá donde lo dejas.'); ev({id,que:'estaciona',km:Math.round(km)}); }
  function suelta(){ if(fig){ fig.visible=false; (fig.userData.padre||S().scene()).add(fig); fig.position.set(0,0,0); fig.rotation.set(0,0,0); fig=null; } cuadro&&(cuadro.visible=false); }
  function recoloca(){ if(!dentro) return; s.vx=s.vz=s.d=0; const h=hueco(s.x,s.z,s.r); s.x=h[0]; s.z=h[1]; s.r=h[2]; P.say('Recolocado en el sitio libre más cercano.'); }

  /* ===== mandos ===== */
  const T={}, escribe=e=>/INPUT|TEXTAREA|SELECT/.test((e.target||{}).tagName||'')||document.querySelector('dialog[open]');
  addEventListener('keydown',e=>{ if(escribe(e)) return; T[e.code]=true; if(!dentro||e.repeat) return; if(e.code==='KeyE'){ if(performance.now()-subeT<250) return; /* la pulsación que acaba de subir */ e.stopImmediatePropagation(); baja(); } else if(e.code==='KeyC') camara(); else if(e.code==='KeyL') luz(); else if(e.code==='KeyR') recoloca(); if(e.code==='Space') e.preventDefault(); },true);
  addEventListener('keyup',e=>{ T[e.code]=false; }); addEventListener('blur',()=>{ for(const k in T) T[k]=false; });
  const cv=document.getElementById('c'); cv.addEventListener('pointerdown',e=>{ arr=e.pointerId; }); ['pointerup','pointercancel'].forEach(t=>cv.addEventListener(t,()=>{ arr=null; }));
  function mando(){ const j=P.mando(), m={gas:T.KeyW||T.ArrowUp?1:0,freno:T.KeyS||T.ArrowDown?1:0,giro:(T.KeyD||T.ArrowRight?1:0)-(T.KeyA||T.ArrowLeft?1:0),mano:!!T.Space}; if(Math.abs(j[1])>.12) j[1]<0?m.gas=-j[1]:m.freno=j[1]; if(Math.abs(j[0])>.12) m.giro=j[0];
    const g=(navigator.getGamepads?[...navigator.getGamepads()]:[]).find(Boolean); if(g&&g.buttons.length>7){ if(g.buttons[7].value>.05) m.gas=g.buttons[7].value; if(g.buttons[6].value>.05) m.freno=g.buttons[6].value; if(Math.abs(g.axes[0])>.15) m.giro=g.axes[0]; if(g.buttons[0].pressed) m.mano=true; } return m; }
  const camara=()=>{ interior=!interior; if(fig) fig.visible=!interior; mir=0; }, luz=()=>{ luces=!luces; window.SFX&&SFX('beep'); };

  /* ===== instrumentos ===== */
  const el=(t,x,f)=>{ const e=document.createElement(t); if(x!=null) e.textContent=x; if(f) e.onclick=f; return e; };
  let plegue=false; function panel(on){ document.body.classList.toggle('conduce',on); const bm=document.getElementById('bmenu'); if(bm&&on!==plegue&&document.body.classList.contains('min')!==on){ bm.click(); plegue=on; } /* el menú estorba al conducir */ if(!hud&&on){ const st=el('style'); st.textContent=`#vehHud{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);display:none;gap:14px;align-items:center;padding:9px 14px;border-radius:12px;background:rgba(12,16,18,.88);border:1px solid rgba(255,182,72,.35);color:#eef2f0;font:14px/1.35 Inter,system-ui,sans-serif;width:max-content;max-width:calc(100% - 24px);z-index:6;box-sizing:border-box}
      body.conduce #vehHud{display:flex} body.conduce #help{display:none} body.conduce #note{bottom:98px} #vehHud .n{font:700 38px/1 "Barlow Condensed",Inter,sans-serif;min-width:66px;text-align:right;font-variant-numeric:tabular-nums} #vehHud small{color:#a9bab0;font-size:13px} #vehHud .b{width:120px;height:5px;border-radius:3px;background:#2a3338;margin:4px 0;overflow:hidden} #vehHud .b i{display:block;height:100%;width:100%;transform-origin:left;transform:scaleX(0);background:#ffb648}
      #vehHud .m{display:flex;gap:6px;flex-wrap:wrap} #vehHud button{min-height:40px;padding:6px 11px;border-radius:8px;border:1px solid #3a4652;background:#1c242c;color:#eef2f0;font:600 14px Inter,sans-serif;cursor:pointer} #vehHud button[aria-pressed=true]{background:#ffb648;color:#1a1205}
      @media(pointer:coarse){#vehHud{bottom:150px} body.conduce #note{bottom:236px}} @media(pointer:coarse) and (orientation:landscape){#vehHud{bottom:12px;left:auto;right:16px;transform:none;max-width:calc(100% - 180px)}} @media(max-width:600px){#vehHud{gap:8px;flex-wrap:wrap;justify-content:center;width:calc(100% - 24px)}}`; document.head.append(st);
      hud=el('div'); hud.id='vehHud'; const n=el('div'); n.className='n'; const q=el('div'), t=el('div'), b=el('div'), i=el('i'), x=el('small'); b.className='b'; b.append(i); q.append(t,b,x); const m=el('div'); m.className='m'; const L=el('button','Luces',luz); m.append(el('button','Bajar',baja),el('button','Cámara',camara),L,el('button','Recolocar',recoloca)); hud.append(n,q,m); hud._={n,t,i,x,L}; document.body.append(hud); } }
  const malas=()=>V.sistemas(v).filter(q=>q.pct<1||q.averia);
  function instrumentos(r){ const kh=Math.abs(r.v)*3.6, F=FIRME[r.f], tope=c.max*3.6*F.v, b=malas(), h=hud._; h.n.textContent=Math.round(kh); h.t.textContent='km/h · '+F.n+(r.v<-.3?' · marcha atrás':''); h.i.style.transform='scaleX('+lim(kh/tope,0,1)+')'; h.x.textContent=dec(km/1000,2)+' km · '+(b.length?'Revisar: '+b.map(q=>q.nombre.toLowerCase()).join(', '):'Todo en orden'); h.L.setAttribute('aria-pressed',String(luces));
    if(cuadro.visible){ const {q,t}=cuadro.userData, g=q.getContext('2d'); g.fillStyle='#0b0f10'; g.fillRect(0,0,256,96); g.fillStyle='#ffb648'; g.font='700 58px "Barlow Condensed",sans-serif'; g.textAlign='right'; g.fillText(Math.round(kh),112,62); g.textAlign='left'; g.font='600 20px Inter,sans-serif'; g.fillText('km/h',120,62); g.fillStyle='#a9bab0'; g.font='600 17px Inter,sans-serif'; g.fillText(dec(km/1000,2)+' km',120,32); g.fillStyle=b.length?'#ff6a4a':'#4fae74'; g.beginPath(); g.arc(238,26,7,0,7); g.fill(); if(luces){ g.fillStyle='#6fd3ff'; g.beginPath(); g.arc(238,50,6,0,7); g.fill(); } g.fillStyle='#2a3338'; g.fillRect(12,78,232,7); g.fillStyle='#ffb648'; g.fillRect(12,78,232*lim(kh/tope,0,1),7); t.needsUpdate=true; } }

  /* ===== cada fotograma: va detrás de la cámara de la página ===== */
  const cam=S().cam(), A=new K.Vector3(), E=new K.Vector3();
  function tapa(x0,z0,x1,z1){ const n=14; for(let i=1;i<=n;i++){ const x=x0+(x1-x0)*i/n, z=z0+(z1-z0)*i/n; if(P.obst.some(o=>x>o[0]&&x<o[2]&&z>o[1]&&z<o[3])) return Math.max(.25,(i-1)/n); } return 1; }
  function tick(dt){ if(!v) return; const fuera=!!window.__peliCam||!libre; G.visible=!fuera; if(foco) foco.intensity=!fuera&&luces?9:0; if(!dentro||fuera) return; const m=mando(); m.cuesta=suelo(dt); const n=Math.hypot(s.vx,s.vz)>6?2:1, f=P.firme(s.x,s.z); let r; for(let i=0;i<n;i++){ r=paso(s,m,c,f,dt/n,toca); if(r.golpe>1.2) break; } r.f=f; ult=r;
    km+=Math.abs(r.v)*dt; const ac=(r.v-uAnt)/Math.max(dt,.001); uAnt=r.v; cab+=(lim(ac*.012,-.06,.06)-cab)*Math.min(1,dt*6); bal+=(lim(r.giro*r.v*-.011,-.07,.07)-bal)*Math.min(1,dt*6); tG+=dt*Math.abs(r.v); const ba=FIRME[f].bache*Math.min(1,Math.abs(r.v)/5); bot=ba*(.022*Math.sin(tG*2.7)+.014*Math.sin(tG*6.1+1)); cab+=ba*.0016*Math.sin(tG*4.3); coloca(dt);
    if(r.golpe>1.2){ window.SFX&&SFX(r.golpe>4?'boom':'hit'); cab-=lim(r.golpe*.01,0,.08); } gas+=((m.gas?.55:.12)*.5+Math.abs(r.v)/c.max*.6-gas)*Math.min(1,dt*4); window.SFX&&SFX.engine&&SFX.engine(Math.max(.05,gas),false);
    /* cámara: se mira arrastrando y vuelve sola al frente al andar */
    const q=P.p; if(arr!=null){ mir+=q.yaw-s.rA; mirP=q.pitch; } else if(Math.abs(r.v)>1){ mir*=Math.max(0,1-dt*1.6); mirP+=(-.05-mirP)*Math.min(1,dt*1.6); } mir=Math.atan2(Math.sin(mir),Math.cos(mir)); s.rA=s.r; P.setP({px:s.x,pz:s.z,yaw:s.r,pitch:mirP}); G.updateMatrixWorld(true); cuadro.visible=interior;
    if(interior){ E.set(c.asiento+.02,c.ojos,c.lado); C.localToWorld(E); cam.position.copy(E); cam.rotation.set(mirP+(cab+cue)*Math.cos(mir),s.r+mir,-(bal+lad)*.6); }
    else { const a=s.r+mir, L=c.largo*1.15+2.2, y=G.position.y, al=c.techo+.75-mirP*3, X=s.x+Math.sin(a)*L, Z=s.z+Math.cos(a)*L, k=tapa(s.x,s.z,X,Z); A.set(s.x+(X-s.x)*k,0,s.z+(Z-s.z)*k); A.y=Math.max(y+Math.max(.6,al),P.alto(A.x,A.z)+.7); cam.position.copy(A); E.set(s.x-Math.sin(a)*1.5,y+c.techo*.75,s.z-Math.cos(a)*1.5); cam.lookAt(E); }
    if((cuadroT+=dt)>.1){ cuadroT=0; if(!fig) sienta(); instrumentos(r); } if((guardaT+=dt)>6) guarda(); }
  P.hooks.push(tick);

  /* ===== recorrido libre: aparte de la incursión y de los capítulos ===== */
  let bt=null; function modo(on){ if(on&&!v) return; if(!on&&dentro){ s.vx=s.vz=0; baja(); if(dentro){ dentro=false; suelta(); P.lock(false); P.conduce(false); panel(false); SFX&&SFX.engine(0); } } libre=!!on; P.libreDeMision(libre); if(bt) bt.setAttribute('aria-pressed',String(libre)); }
  function arranca(){ B.fresco(); const L=mias(); if(!L.length) return; id=L[L.length-1].id; pon(); const z=document.getElementById('tog'); if(z){ bt=el('button','Recorrer con tu vehículo',()=>modo(!libre)); bt.type='button'; z.append(bt); if(L.length>1){ const o=el('button','Cambiar de vehículo',()=>{ if(dentro){ P.say('Bájate antes.'); return; } const q=mias(); id=q[(q.findIndex(w=>w.id===id)+1)%q.length].id; pon(); P.say('Ahora usas «'+v.diseno.nombre+'».'); }); o.type='button'; z.append(o); } }
    const N=window.SENDA_ESCENA; if(N&&N.preparar){ let antes=null; const p0=N.preparar, s0=N.salir; N.preparar=function(){ if(antes===null) antes=libre; modo(false); return p0.apply(this,arguments); }; N.salir=function(){ const r=s0&&s0.apply(this,arguments); if(antes) modo(true); antes=null; return r; }; }
    if(!window.__peliCam&&!/cap/i.test(location.hash)){ modo(true); P.say('Recorrido libre, sin patrullas. «'+v.diseno.nombre+'» está '+(v.km?'donde lo dejaste.':'al final del sendero.')); } }
  document.readyState==='complete'?arranca():addEventListener('load',arranca);

  window.SENDA_CONDUCCION={ocupa,llevar,get carga(){ return CG; },mirar:a=>{ mir=a; },accion(){ return v&&libre&&!dentro&&!window.__peliCam&&dist()<1.3?['Subir a «'+v.diseno.nombre+'»',sube]:null; },plaza:()=>v&&libre?[s.x,s.z,s.r]:null,modo,sube,baja,camara,luz,recoloca,paso,rasgos,FIRME,get conduce(){ return dentro; },get estado(){ return v?{id,x:s.x,z:s.z,r:s.r,v:ult?ult.v:0,firme:ult&&ult.f,golpe:ult&&ult.golpe,km,dentro,interior,libre,luces,ruedas:RU.length,figura:!!fig}:null; },poner(o){ Object.assign(s,o); suelo(0); coloca(0); },toca:(x,z,r)=>toca(x,z,r),malla:()=>M};
})();
