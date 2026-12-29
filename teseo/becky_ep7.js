/* Becky de EP-7: un solo modelo articulado (modelos/becky_ep7.glb, hecho con JUEGO_QS/tools/build_becky_ep7.mjs) que pasa de moto a mecha moviendo sus piezas.
   SENDA_BECKY7.crear({alListo}) -> { g, postura(u), cupula(v), tick(dt,t,empuje), asiento }. u: 0 moto, 1 mecha. Morro hacia -x, suelo en y = 0. */
(function(){ const T=THREE, V=(x,y,z)=>new T.Vector3(x,y,z);
  const e=x=>{ x=Math.max(0,Math.min(1,x)); return x*x*(3-2*x); }, tr=(u,a,b)=>e((u-a)/(b-a));
  // cadena de la pata en la moto (lateral z,y): cadera > rodilla > tobillo; el tobillo queda a 0,48 de la suela
  const CAD=[-0.55,0.8], ROD=[0.28,0.58], TOB=[-1.16,0.5], SUELA=0.48, gira=(z,y,a)=>[z*Math.cos(a)+y*Math.sin(a),y*Math.cos(a)-z*Math.sin(a)]; // +a: el morro baja
  function crear(o){ o=o||{}; const g=new T.Group(), piv=new T.Group(); piv.rotation.y=-Math.PI/2; g.add(piv); g.userData.sectorR=2.6; /* sectores.js: no se dibuja si no se ve */
    const sil=new T.Mesh(new T.BoxGeometry(0.8,0.6,3.2),new T.MeshStandardMaterial({color:0x34393e,metalness:0.6,roughness:0.5})); sil.position.y=0.8; piv.add(sil);
    const asiento=new T.Group(); asiento.position.set(0,1.08,-0.1); piv.add(asiento);
    const ojo=new T.Object3D(); ojo.position.set(0,0.62,0.02); asiento.add(ojo);
    // Kais, a horcajadas y con las manos en el manillar; se oculta cuando vas tú en su asiento
    const piloto=new T.Group(), kais=new T.Group(); piloto.rotation.set(0.16,Math.PI,0); piloto.position.z=-0.1; piloto.add(kais); asiento.add(piloto); let cad=null, asienta=0;
    if(o.piloto){ const pon=n=>{ if(!window.SENDA_MODELO||!SENDA_MODELO.poner){ if(n<80) setTimeout(()=>pon(n+1),300); return; } SENDA_MODELO.poner('modelos/kais.glb',[kais],{altura:1.38,paneles:true,anim:'sit'}).then(ok=>{ if(!ok) return; SENDA_MODELO.monta(kais,true,{manillar:true}); cad=kais.getObjectByName('pelvis'); asienta=2; }); }; pon(0); }
    const luzS=[], chorros=[]; { const m=new T.MeshBasicMaterial({color:0x6fd3ff,transparent:true,opacity:0.2,depthWrite:false,blending:T.AdditiveBlending}); [[0,1.16],[0.66,-0.74],[-0.66,-0.74]].forEach(([x,z])=>{ const q=new T.Mesh(new T.CircleGeometry(0.5,20),m); q.rotation.x=-Math.PI/2; q.position.set(x,0.012,z); g.add(q); q.position.applyAxisAngle(V(0,1,0),-Math.PI/2); luzS.push(q); }); }
    let vuelo=0; const N={}, luces=[], est={u:0,cup:0,listo:false}; let base={};
    const rot=(n,x)=>{ const q=N[n]; if(q) q.rotation.x=x; };
    function postura(u,vu){ est.u=u; if(vu!=null) vuelo=vu; luzS.forEach(q=>q.visible=!vuelo&&u<0.3); chorros.forEach(q=>q.visible=!!vuelo); if(!est.listo) return;
      // orden: se sueltan los brazos y el pico, se levanta sobre las patas y al final el maletero y la garra
      const pata=tr(u,0.08,0.86), cab=tr(u,0.3,0.95), br=tr(u,0.0,0.55), ant=tr(u,0.25,0.9), del=tr(u,0.18,0.72), mal=tr(u,0.45,1);
      const muslo=(0.68-0.42*vuelo)*pata, esp=(-1.27+0.6*vuelo)*pata, cuerpo=-0.3*cab; // giros respecto al suelo
      const a=gira(ROD[0]-CAD[0],ROD[1]-CAD[1],muslo), b=gira(TOB[0]-ROD[0],TOB[1]-ROD[1],esp), c=N.cuerpo;
      c.position.y=TOB[1]-SUELA-0.02+SUELA-a[1]-b[1]; c.position.z=base.cuerpo.z-(a[0]+b[0]-(TOB[0]-CAD[0]))*0.5*pata; c.rotation.x=cuerpo;
      for(const s of ['i','d']){ const k=s==='i'?1:-1; rot('muslo_'+s,muslo-cuerpo); rot('espinilla_'+s,esp-muslo); rot('pie_'+s,-esp*(1-0.35*vuelo)+0.5*vuelo*pata); rot('brazo_'+s,1.0*br-cuerpo*br); rot('antebrazo_'+s,-3.6*ant); N['brazo_'+s].rotation.z=k*0.22*br; N['muslo_'+s].position.x=base['muslo_'+s].x+k*0.08*pata; }
      rot('delantera',1.02*del); rot('maletero',0.42*mal); N.maletero.position.y=base.maletero.y+0.1*mal; }
    function cupula(v){ est.cup=v; if(N.cupula) N.cupula.rotation.x=-0.62*(1-e(v)); }
    let giro=0;
    function tick(dt,t,empuje){ if(asienta>0&&cad&&dt>0){ asienta-=dt; const p=V(0,0,0); cad.getWorldPosition(p); asiento.worldToLocal(p); kais.position.y+=(0.05-p.y)*0.5; } // la cadera, en el cuero
      piv.position.y=vuelo?0:(1-est.u)*(0.05+Math.sin(t*1.7)*0.04); piv.rotation.z=vuelo?0:(1-est.u)*Math.sin(t*0.9)*0.012; luzS.forEach(q=>q.material.opacity=0.2+0.05*Math.sin(t*5));
      const k=empuje||0, m=est.u>0.02&&est.u<0.98?7:0.35+k*2; giro+=dt*m;
      if(!est.listo) return; for(const s of ['i','d']){ const q=s==='i'?1:-1; N['engranaje_a'+s].rotation.x=giro*q; N['engranaje_b'+s].rotation.x=-giro*q*18/11; }
      if(N.canon) N.canon.rotation.y=k?0:Math.sin(t*0.5)*0.22; const p=0.8+0.18*Math.sin(t*5)+k*0.5; luces.forEach(l=>l.emissiveIntensity=p); if(vuelo) chorros.forEach((q,i)=>{ const w=(0.5+1.3*k)*(0.85+0.15*Math.sin(t*37+i*2)); q.scale.set(q.userData.r,q.userData.r,w); }); }
    function monta(sc){ sc.traverse(q=>{ if(q.name&&!N[q.name]) N[q.name]=q; if(q.isMesh){ q.castShadow=true; if(/bobina/.test(q.material.name)&&!luces.includes(q.material)) luces.push(q.material); } }); for(const n in N) base[n]=N[n].position.clone(); piv.add(sc); sil.visible=false; est.listo=true;
      const h=N.asiento_piloto; if(h){ asiento.position.set(0,0,0); h.add(asiento); } 
      { const c=new T.ConeGeometry(1,1,12,1,true); c.translate(0,0.5,0); c.rotateX(-Math.PI/2); const m=new T.MeshBasicMaterial({color:0x7fd0ff,transparent:true,opacity:0.6,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}); m.toneMapped=false; // chorros: solo en vuelo
        [['maletero',0.24,-0.32,-0.66,0.1],['maletero',-0.24,-0.32,-0.66,0.1],['espinilla_i',0.06,-0.08,-1.46,0.12],['espinilla_d',-0.06,-0.08,-1.46,0.12]].forEach(([n,x,y,z,r0])=>{ if(!N[n]) return; const q=new T.Mesh(c,m); q.position.set(x,y,z); q.userData.r=r0; q.visible=!!vuelo; N[n].add(q); chorros.push(q); }); }
      postura(est.u); cupula(est.cup); if(o.alListo) o.alListo(api); }
    const api={g,postura,cupula,tick,asiento,ojo,piloto,N,est};
    if(o.escena) monta(o.escena); else { const carga=n=>{ if(!window.SENDA_MODELO||!SENDA_MODELO.cargar){ if(n<80) setTimeout(()=>carga(n+1),300); return; } SENDA_MODELO.cargar('modelos/becky_ep7.glb',30000).then(r=>{ if(r) monta(r.scene.clone(true)); }).catch(x=>console.warn("becky_ep7",x)); }; carga(0); }
    return api; }
  window.SENDA_BECKY7={crear}; })();
