/* ruinas_combate.js — combate por actuaciones en las ruinas de Oasis (caps. 4 y 7), con SENDA_COMBATE.
   Si un federal te descubre (la alarma llega al máximo), en vez de huir a la jungla empieza un combate en una zona
   de unos 50×50 m alrededor del encuentro. Coberturas: detectadas por rayos contra las mallas de la escena; solidez
   por material (combate/coberturas/ruinas.json). Puestos de la IA: generados alrededor de los obstáculos.
   Salidas: ganas (los federales caen y sigues con el sigilo), te retiras (acción «Huir a la jungla») o llegas a
   tu suelo de canon sin nadie que te cubra: huyes a la jungla como antes (te vieron una vez más).
   Necesita el parche de ruinas.html (window.SENDA.ruinas), reglas/reglas.js y combate.js. ruinas.html#sigilo
   desactiva el combate (vuelve el comportamiento anterior).
   También lo usan las criaturas de los pecios (amenazas.js): .contra({enemigos,aviso,victoria,alejado,caida,alFin}), con quien haya que enfrentarse y los textos del encuentro. El motor es el mismo. */
(function(){
  const T=window.SENDA&&window.SENDA.ruinas, SC=window.SENDA_COMBATE; if(!T||!SC||!window.SENDA_REGLAS||location.hash==='#sigilo') return;
  const THREE=T.THREE, get=u=>fetch('combate/'+u).then(r=>{ if(!r.ok) throw new Error(u+' ('+r.status+')'); return r.json(); });
  const DET=window.SENDA_DETERIORO&&T.scene?SENDA_DETERIORO.crear({escena:T.scene,max:96,clave:'ruinas'}):null; if(DET) T.HOOKS.push(dt=>DET.tic(dt)); // huellas de los disparos: se quedan de una visita a otra
  let D=null, CB=null; const VEL=Math.min(20,Math.max(1,+new URLSearchParams(location.search).get('vel')||1));
  const listo=Promise.all([get('fichas/hacedor.json'),get('fichas/federal.json'),get('perfiles/federal.json'),get('coberturas/ruinas.json')])
    .then(([hac,fed,pf,cob])=>{ D={hac,fed,pf,cob}; }).catch(e=>{ console.warn('ruinas_combate: sin datos de combate, sigue el sigilo de siempre',e); });
  const FI={}, fichaDe=k=>FI[k]||(FI[k]=Promise.all([get('fichas/'+k+'.json'),get('perfiles/'+k+'.json')]).then(([ficha,perfil])=>({ficha,perfil})));
  const SOL={ninguna:0,parcial:1,solida:2,total:3};
  // cajas a partir de las mallas de la escena (sin los federales), dentro de la zona
  function cajasDeEscena(zona){ const nom=new Map(); Object.keys(T.M).forEach(k=>nom.set(T.M[k],k)); const guardias=new Set(T.GUARDS.map(G=>G.g)), out=[], b=new THREE.Box3();
    T.grp.updateMatrixWorld(true);
    T.grp.traverse(m=>{ if(!m.isMesh||!m.geometry) return; for(let p=m.parent;p;p=p.parent) if(guardias.has(p)) return;
      const ty=m.geometry.type; if(ty!=='BoxGeometry'&&ty!=='CylinderGeometry') return;
      b.setFromObject(m); if(b.max.x<zona[0]||b.min.x>zona[2]||b.max.z<zona[1]||b.min.z>zona[3]) return; if(b.max.y-b.min.y<0.3||b.max.y<0.3) return;
      const k=nom.get(m.material), s=k&&D.cob.materiales[k]!=null?D.cob.materiales[k]:D.cob.solidezPorDefecto;
      if(m.material&&m.material.isMeshBasicMaterial) return;
      out.push({x0:b.min.x,z0:b.min.z,x1:b.max.x,z1:b.max.z,y0:b.min.y,y1:b.max.y,solidez:SOL[s]||0,transparente:s==='ninguna',material:k}); });
    return SC.espacio.marcarCajas(out,D.cob.piezas,D.cob.solidezPorDefecto).map((c,i)=>Object.assign(c,{transparente:out[i].transparente||c.transparente})); }
  // lo que tapa la vista sin ser cobertura (lonas de las tiendas: ExtrudeGeometry): un rayo contra esas mallas, solo para colocar la cámara
  function tapaVista(){ const lonas=[], ray=new THREE.Raycaster(), o=new THREE.Vector3(), d=new THREE.Vector3();
    T.grp.traverse(m=>{ if(m.isMesh&&m.geometry&&m.geometry.type==='ExtrudeGeometry') lonas.push(m); });
    return (ojo,P)=>{ if(!lonas.length) return false; o.set(ojo.x,ojo.y,ojo.z); d.set(P.x-ojo.x,P.y-ojo.y,P.z-ojo.z); const L=d.length(); if(L<0.01) return false; ray.set(o,d.divideScalar(L)); ray.far=L; return ray.intersectObjects(lonas,false).length>0; }; }
  function caer(G){ G.down=true; G.lamp.visible=G.pool.visible=false; G.sp.intensity=0; if(G.g.userData.modelo&&window.SENDA_MODELO) SENDA_MODELO.anim(G.g,'Death01'); else { G.g.rotation.set(-Math.PI/2,G.g.rotation.y,0); G.g.position.y=0.18; } }
  function empezar(vistos){ if(!D||CB||T.UNDER) return false; const q=T.p, enem=T.GUARDS.filter(G=>!G.down&&(vistos.includes(G)||Math.hypot(G.g.position.x-q.px,G.g.position.z-q.pz)<30)); if(!enem.length) return false;
    return lucha({ enem:enem.map((G,i)=>({g:G.g,G,id:'f'+(i+1),nombre:'Federal '+(i+1),corto:'F'+(i+1),ficha:D.fed,perfil:Object.assign({},D.pf)})), aviso:'¡Alto! ¡Federales! Te han visto. No hay tiempo de huir: a cubierto.', son:'alarm', cubierta:true, victoria:'Los federales caen. Silencio otra vez… ¿cuánto tardarán en echarlos de menos?',
      alInicioRonda:(r,api)=>{ const f=api.combatientes.filter(c=>c.bando==='enemigo'); if(f.filter(c=>c.muerto).length*2>=f.length) f.forEach(c=>{ if(!c.muerto&&c.perfil.base!=='defensive'){ c.perfil=Object.assign({},c.perfil,{base:'defensive',noAvanza:true}); api.log(c.corto+' se repliega: han caído la mitad.','mov'); } }); },
      salidas:fin=>[{id:'huir',texto:'Huir a la jungla',nota:'Dejas el combate: vuelves al sendero y los federales siguen en su sitio.',fn:async api=>{ fin('huida'); api.terminar('huida'); }}],
      limite:'Llegan refuerzos federales: te escabulles entre los escombros y vuelves al sendero.', caida:'Caes, te arrastras a cubierto y huyes a la jungla. Vuelves a intentarlo desde el sendero.' }); }
  /** Encuentro con criaturas: enemigos = [{tipo, cri (de SENDA_CRIATURAS), sorpresa}]. Devuelve una promesa: true si ha empezado. */
  const contra=e=>listo.then(()=>Promise.all(e.enemigos.map(x=>fichaDe(x.tipo)))).then(L=>!D||CB||T.UNDER?false:lucha(Object.assign({radio:42},e,{enem:e.enemigos.map((x,i)=>({g:x.cri.g,cri:x.cri,id:x.tipo+(i?i+1:''),nombre:L[i].ficha.nombre,corto:L[i].ficha.corto,ficha:L[i].ficha,perfil:L[i].perfil,sorpresa:x.sorpresa}))})));
  function lucha(EN){ const q=T.p, enem=EN.enem, R=EN.radio||D.cob.tamano/2, zona=[q.px-R,q.pz-R,q.px+R,q.pz+R], PI=window.SENDA.pista, alto=(x,z)=>PI&&PI.alto?PI.alto(x,z):0;
    const cajas=cajasDeEscena(zona).concat((EN.cajas||[]).map(c=>Object.assign({solidez:2},c))), cen=enem.reduce((a,G)=>({x:a.x+G.g.position.x/enem.length,z:a.z+G.g.position.z/enem.length}),{x:0,z:0});
    const puestos=!EN.cubierta?[]:SC.espacio.generarPuestos(cajas,{x:cen.x,y:0,z:cen.z},{zona,libre:(x,z)=>T.libre(x,z),y:0,paso:1.5}).slice(0,60);
    T.sigilo(false); window.SFX&&SFX(EN.son||'clang'); T.say(EN.aviso); const HI=[]; let AT=null;
    const c3=(c,h)=>{ const p=CB.api.pos(c); return new THREE.Vector3(p.x,p.y+h,p.z); }, BEAMS=[];
    function beam(a,b,col){ const d=b.clone().sub(a), L=d.length(), m=new THREE.Mesh(new THREE.BoxGeometry(0.04,0.04,L),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:0.95,blending:THREE.AdditiveBlending,depthWrite:false})); m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); T.scene.add(m); BEAMS.push([m,0.14]); }
    let AGR=false; const GIRO=new Map(); const hook=dt=>{ if(CB) CB.tick(dt); for(let i=HI.length-1;i>=0;i--) if(HI[i].tic(dt)) HI.splice(i,1); if(AT&&CB&&!AT.c.inmovil){ AT.g.userData.libera(); AT=null; } GIRO.forEach((y,g)=>{ let da=y-g.rotation.y; da=Math.atan2(Math.sin(da),Math.cos(da)); if(Math.abs(da)<0.005){ g.rotation.y=y; GIRO.delete(g); } else g.rotation.y+=da*(1-Math.exp(-dt*9)); }); if(AGR) T.cam.position.y=Math.min(T.cam.position.y,1.05); CAM.tick(dt); MANO.ver(!(CAM.k>=0.05)); MANO.paso(dt); for(let i=BEAMS.length-1;i>=0;i--){ BEAMS[i][1]-=dt; BEAMS[i][0].material.opacity=Math.max(0,BEAMS[i][1]*7); if(BEAMS[i][1]<=0){ const m=BEAMS[i][0]; T.scene.remove(m); m.geometry.dispose(); m.material.dispose(); BEAMS.splice(i,1); } } };
    T.HOOKS.push(hook);
    const porObj=new Map(enem.map(G=>[G.g,G])), deC=c=>c.obj&&porObj.get(c.obj), PATAS={1:1,2:0,3:3,4:2};
    // poses, pasos, reacciones y cámara: las mismas que en el asedio (SENDA_COMBATE.escena). V quita o pone el seguimiento (C es agacharse aquí).
    const AN=SC.escena.animador({ velocidad:VEL, modelo:c=>c.obj&&porObj.has(c.obj)&&c.obj.userData.modelo?c.obj:null, pos:c=>CB.api.pos(c),
      girar:(g,y)=>{ if(g) GIRO.set(g,y); }, sinGiro:g=>GIRO.delete(g) });
    const CAM=SC.escena.camara({ THREE, cam:T.cam, api:()=>CB&&CB.api, vista:()=>T.p, vel:{pos:1.3,mira:1.6,entra:1.2}, tapaVista:tapaVista(), scene:T.scene });
    const MANO=SENDA_EN_MANO.crear({cam:T.cam,modelo:'modelos/hacedor_tierra.glb',arma:'uzi'}); if(!T.cam.parent) T.scene.add(T.cam); /* sin la cámara en la escena, lo que cuelga de ella no se dibuja */
    const teclaCam=ev=>{ if(ev.code==='KeyV'&&!ev.repeat) T.say(CAM.alternar()?'La cámara sigue las actuaciones de los federales (V para quitarlo).':'Cámara fija en tus ojos (V para seguir las actuaciones).'); };
    addEventListener('keydown',teclaCam);
    const E={ THREE, scene:T.scene, camara:T.cam, cajas, libre:(x,z)=>T.libre(x,z)&&x>zona[0]&&x<zona[2]&&z>zona[1]&&z<zona[3], sueloEn:(x,z)=>alto(x,z),
      posJugador:()=>{ const p=T.p; return {x:p.px,y:alto(p.px,p.pz),z:p.pz}; }, colocarJugador:p=>T.setP({px:p.x,pz:p.z}), bloquearJugador:v=>T.lock(v), decir:x=>T.say(x),
      enfocar:c=>CAM.enfocar(c),
      arma(c,a){ if(c.jugador) MANO.arma(a?a.id:'puno',a&&a.tipo); },
      disparo(a,b,r,tipo){ const ca=deC(a); if(ca&&ca.cri){ const p=CB.api.pos(b); ca.cri.hacia(p.x,p.z); ca.cri.anim(tipo==='cc'?'golpe':'escupe'); if(tipo!=='cc'){ const t=c3(b,r.exito?.5:.1); if(!r.exito){ t.x+=1.6; t.z-=1.1; } const o=new THREE.Vector3(0,.8,-.5); ca.g.localToWorld(o); HI.push(SENDA_CRIATURAS.hilo(T.scene,o,t)); window.SFX&&SFX('step'); return; } } if(a.jugador) tipo==='cc'?MANO.golpe():MANO.disparo(); if(tipo==='cc'){ window.SFX&&SFX(r.impacto?'hit':'clang'); return; } const pa=c3(a,a.jugador?1.3:1.35), pb=c3(b,1.1); if(CAM.c===a) CAM.mira=pb.clone(); if(!r.exito){ pb.x+=(Math.random()-0.5)*2.4; pb.y+=(Math.random()-0.5); pb.z+=(Math.random()-0.5)*2.4; } if(DET&&!r.impacto){ const h=DET.tiro(pa,pb,{tipo:'agujero',r:0.16,sigue:r.exito?0:40}); if(h) pb.copy(h.punto); } beam(pa,pb,a.bando==='enemigo'?0xffb648:0x9fe8ff); window.SFX&&SFX('laser'); },
      agachar(c,v){ if(c.jugador) AGR=!!v; },
      anim:(c,n,op)=>{ const k=deC(c); if(k&&k.cri){ if(n!=='golpe'&&n!=='disparo') k.cri.anim(n); return; } return AN.animar(c,n,op); }, mover:AN.mover,
      sujeta(c){ if(!c.jugador||AT) return; const p=CB.api.pos(c), g=SENDA_CRIATURAS.atadura(p.x,p.y,p.z); T.scene.add(g); AT={c,g}; },
      mirar(c){ const G=c.obj&&porObj.get(c.obj); if(G){ const p=T.p; GIRO.set(G.g,Math.atan2(-(p.px-G.g.position.x),-(p.pz-G.g.position.z))); } }, // se encara contigo girando, no de golpe
      caer(c){ const G=deC(c); if(G) G.cri?G.cri.caer():caer(G.G); },
      herido(c,r,golpe){ const k=deC(c); if(k&&k.cri){ k.cri.herir(r.danio/20); if(golpe&&golpe.inutiliza&&golpe.zona) k.cri.rompe(PATAS[golpe.zona.slice(5)]); window.SFX&&SFX('hit'); return; } if(!c.jugador) return AN.reaccion(c,r,golpe); { const a=document.getElementById('alarm'); if(a){ a.style.opacity='0.9'; setTimeout(()=>a.style.opacity='0',400); } window.SFX&&SFX('impact'); } } };
    /* lo que llevas en la mochila y en el cuerpo: fármacos, medikits comprados y, si hay adicción sin dosis, su penalizador (portador.js) */
    const PO=window.SENDA_PORTADOR, TI=window.SENDA_TIENDA, saco=TI&&TI.mochila?TI.mochila():{}, yoF=Object.assign({},D.hac,{objetos:Object.assign({},D.hac.objetos)}), FA=window.SENDA_PERSONAL?Object.keys(SENDA_PERSONAL.CANON.FARMACOS):[];
    FA.concat('medikit').forEach(k=>{ if(saco[k]>0) yoF.objetos[k]=(yoF.objetos[k]||0)+saco[k]; }); if(PO){ yoF.sindrome=PO.sindrome(); yoF.tron=PO.tron; }
    E.usa=(c,k)=>{ if(!c.jugador) return; if(D.hac.objetos[k]>0){ D.hac.objetos[k]--; return; } TI.gastar(k); if(PO) PO.dosis(k); };
    const cmb=[{ficha:yoF,bando:'pj',jugador:true,canon:true,arma:'uzi'}].concat(enem.map(G=>({id:G.id,nombre:G.nombre,corto:G.corto,ficha:G.ficha,perfil:G.perfil,sorpresa:G.sorpresa,bando:'enemigo',obj:G.g})));
    const mochi=v=>{ const b=document.getElementById('tdaMoch'); if(b) b.style.visibility=v?'':'hidden'; }; if(TI&&TI.cerrar) TI.cerrar(); mochi(false); /* en combate se usa desde el menú */
    let salida='victoria';
    CB=SC.iniciar({ escena:E, combatientes:cmb, puestos, velocidad:VEL, canon:{suelo:true,eventos:[]}, finSinEnemigos:true, guardarEnAventura:false, maxRondas:20,
      alInicioRonda:EN.alInicioRonda, accionesEscena:()=>EN.salidas?EN.salidas(v=>{ salida=v; }):[],
      alTerminar:res=>{ const i=T.HOOKS.indexOf(hook); if(i>=0) T.HOOKS.splice(i,1); CB=null; HI.forEach(h=>{ while(!h.tic(.05)); }); if(AT) AT.g.userData.libera(); mochi(true); CAM.fin=true; MANO.quitar(); removeEventListener('keydown',teclaCam); T.lock(false);
        if(EN.alFin) EN.alFin(res.motivo,res); if(res.motivo==='victoria'||res.motivo==='alejado'||EN.limite==null&&res.motivo==='limite'){ T.sigilo(true); T.say(res.motivo==='victoria'?EN.victoria:EN.alejado); }
        else { // huida voluntaria o suelo sin nadie que te cubra: como antes, a la jungla
          T.sigilo(true); T.huir(res.motivo==='huida'?'Te escabulles entre los escombros y vuelves al sendero.':''+(res.motivo==='limite'?EN.limite:EN.caida)); }
        window.dispatchEvent(new CustomEvent('senda:evento',{detail:{lugar:'ruinas',tipo:'combate',resultado:res.motivo,rondas:res.rondas}})); } });
    CB.on(ev=>{ if(ev.tipo==='suelo'&&ev.datos.id==='hacedor') setTimeout(()=>{ if(CB) CB.terminar('suelo'); },1200); });
    window.__RC=CB; return true; }
  window.SENDA_RUINAS_COMBATE={ contra, visto:vistos=>empezar(vistos), empezar:()=>listo.then(()=>empezar([])), get activo(){ return !!CB; }, get combate(){ return CB; } };
})();
