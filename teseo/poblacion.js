/* poblacion.js — gente de ambiente, común a los escenarios del Teseo (gala del palacio primero; luego mercado, arrabales, torre…).
   Reutiliza la biblioteca de figuras (civiles de la línea QS: materiales piel, ropa, ropa2, pelo, calzado) y el sistema de tintes
   de modelos.js. Cada puesto sale de una semilla fija: la misma persona en el mismo sitio en cada visita, y personas distintas entre sí
   (figura, piel, pelo, ropa por ambiente, estatura y complexión dentro de lo humano, gesto y desfase de animación).
   No crea gente nueva en la lógica: solo viste y varía los puestos que la página ya decide.
   Oficios (civil, puestero, tendero, obrero, tecnico, sanitario, policia): un oficio es una combinación de cuerpos posibles, accesorios y colores;
   sin oficio pedido, la calle reparte los suyos. Las mismas figuras (gente_*) sirven para todos.
   Uso: SENDA_POBLACION.cuerpo(semilla, i, ambiente, {oficio, sexo, sin:['mochila']}) → {cuerpo, alto, tinte, piezas, escala} para VIDA.persona
        SENDA_POBLACION.poblar({semilla:'palacio.gala', ambiente:'gala', puestos:[[x,z,ry,{sexo,anim,mira}],…], par:scene}) → [Group]
        SENDA_POBLACION.vestir(grupo, semilla, i, ambiente, {sexo,anim,mira,extra}) → viste un grupo que la página ya ha colocado
        SENDA_POBLACION.ficha(semilla, i, ambiente) → la elección (para pruebas y para quien necesite saber quién es quién). */
(function(){
  if(!window.THREE) return;
  /* cuerpo: [modelo, altura, peinado corto (el que va bajo gorra o casco), prenda] */
  const FIG={ h:[['gente_hombre_1',1.77,1,'chaqueta'],['gente_hombre_2',1.73,0,'abrigo'],['gente_hombre_3',1.75,0,'mono']], m:[['gente_mujer_1',1.66,1,'abrigo'],['gente_mujer_2',1.62,0,'chaqueta'],['gente_mujer_3',1.69,1,'mono']] };
  /* acc: probabilidad de cada pieza; una lista [a,b] elige como mucho una de las dos. tonos: colores propios del oficio (si faltan, los del ambiente) */
  const OFICIO={
    civil:{ peso:0.66, prendas:['chaqueta','abrigo','chaqueta','abrigo','mono'], acc:[[['mochila','bandolera'],0.42],['bufanda',0.22],['gorra',0.16],['gafas',0.08],['mascarilla',0.06]] },
    obrero:{ peso:0.15, prendas:['mono','mono','chaqueta'], acc:[[['casco','gorra'],0.85],['cinturon',0.9],['chaleco',0.5]], tonos:{ ropa:[0x6a7276,0x4c6076,0x80704f,0x62704f], acento:[0xb8722a,0xb09a32,0xa8492a] } },
    tecnico:{ peso:0.12, prendas:['mono'], acc:[['cinturon',1],['gafas',0.5],['gorra',0.35]], tonos:{ ropa:[0x546a80,0x787f86,0x466070,0x7e7058], acento:[0x2e5a70,0x3a3f44,0x7a5a2a] } },
    sanitario:{ peso:0.07, prendas:['abrigo'], acc:[['bandolera',0.8],['mascarilla',0.6]], tonos:{ ropa:[0xb8bdb8,0xa9b6b8,0xc2bcae], ropa2:[0x3a5a5c,0x2f4a58], acento:[0x2f7a74], camisa:[0x5f8f8c,0x7a9a98] } },
    puestero:{ peso:0, prendas:['chaqueta','mono'], acc:[['delantal',0.8],['gorra',0.35],['bufanda',0.2]] },
    tendero:{ peso:0, prendas:['chaqueta'], acc:[['delantal',1]] },
    policia:{ peso:0, prendas:['chaqueta'], acc:[['gorra',1],['chaleco',1],['cinturon',1]], tonos:{ ropa:[0x1c2634], ropa2:[0x161c26], acento:[0x141b26], camisa:[0x3a4452], calzado:[0x0e0e10] } } };
  /* figuras propias de un ambiente (JUEGO_QS/tools/build_gente.mjs): trajes y vestidos largos con anatomía corriente, no los civiles teñidos */
  const FIGA={ gala:{ h:[['gala_hombre_1',1.79],['gala_hombre_2',1.74]], m:[['gala_mujer_1',1.67],['gala_mujer_2',1.63]] } };
  const PIEL=[0xf3d6c0,0xe6c2a4,0xd8b090,0xc29070,0xa87454,0x8a5a3c,0x6a4028,0x4e2e1e];
  const PELO=[0x0e0c0a,0x1e1a16,0x2e2218,0x4a3020,0x6a4a2a,0x8a6a40,0xb89060,0xd0b080,0x8c8c8c,0xc8c8c8,0x4a1810];
  const AMB={
    gala:{ h:{ ropa:[0x14161c,0x14161c,0x101a2c,0x2c2e34,0x3a1420,0x23302c,0x4a4238], ropa2:null, calzado:[0x0a0a0a,0x111111,0x2a1a10], camisa:[0xeeeae0,0xeeeae0,0xd8dce4,0x1a1a1e], solapa:[0x08090c,0x0c0e14], corbata:[0x5a1420,0x14243e,0x8a6a2a,0x101010,0x3a4a3a] },
      m:{ ropa:[0x5a1a2a,0x10243e,0x14161c,0x1e4a42,0x4a2a56,0xb89a5a,0xc8b8a0,0x7c828e,0x2a5a78], ropa2:null, calzado:[0x0a0a0a,0x2a1a10,0x6a5a3a], solapa:[0x0c0c10,0x8a7038,0xa8a8b0], corbata:[0xd8b860,0xd8dce4] },
           anim:['Idle_Loop','Idle_Talking_Loop','Idle_Talking_Loop','Idle_Loop','Idle_FoldArms_Loop'] },
    calle:{ ropa:[0x6a6a5c,0x8a7650,0x4a627c,0x9a7a58,0x74503e,0xa89472,0x484c52,0x6c8468,0xa04e36,0x84848e,0x5c7f80,0x7c5670],
           ropa2:[0x3a3a3c,0x54463a,0x62625a,0x304254,0x6e5240], calzado:[0x1a1612,0x2a2218,0x3a2e22,0x111111],
           camisa:[0xa09a8c,0x6a6a68,0xb09a7a,0x7c8a90,0x484c4c,0x8e6252], solapa:[0x1c1a18,0x2c2824,0x24282c], acento:[0xa65232,0x97823e,0x4a7878,0x7a4a64,0x64784a,0xb89658,0x566c84], cuero:[0x2a221c,0x3a2c20,0x1c1c1e],
           anim:['Idle_Loop','Idle_Loop','Idle_Talking_Loop','Idle_FoldArms_Loop'] }
  };
  // xorshift con semilla de texto: determinista y sin dependencias
  function rng(sem){ let h=2166136261>>>0; for(let i=0;i<sem.length;i++) h=Math.imul(h^sem.charCodeAt(i),16777619)>>>0; if(!h) h=1;
    return ()=>{ h^=h<<13; h>>>=0; h^=h>>>17; h^=h<<5; h>>>=0; return h/4294967296; }; }
  const de=(r,a)=>a[Math.floor(r()*a.length)%a.length];
  /* la ropa se reparte barajada, no al azar: dos puestos seguidos (los del mismo corro) nunca llevan el mismo color */
  const BAR={}; function baraja(semilla,a,k){ const c=semilla+k; if(!BAR[c]){ const r=rng(c), q=a.map((_,j)=>j); for(let j=q.length-1;j>0;j--){ const t=Math.floor(r()*(j+1)); [q[j],q[t]]=[q[t],q[j]]; } BAR[c]=q; } return BAR[c]; }
  function ficha(semilla,i,ambiente,o){ o=o||{}; const r=rng(semilla+'#'+i), A=AMB[ambiente]||AMB.calle;
    const sexo=o.sexo||(r()<0.5?'h':'m'), V=A[sexo]||A;
    let oficio=null, O=null, piezas=null; if(!FIGA[ambiente]){ oficio=o.oficio; const u=r(); if(!oficio){ let s=0; oficio='civil'; for(const k in OFICIO){ s+=OFICIO[k].peso; if(u<s){ oficio=k; break; } } } O=OFICIO[oficio]||OFICIO.civil; }
    const L=(FIGA[ambiente]||FIG)[sexo], pr=O&&O.prendas[baraja(semilla,O.prendas,oficio)[i%O.prendas.length]], [mod,alt,corto]=O?L.find(f=>f[3]===pr):de(r,L), tono=k=>(O&&O.tonos&&O.tonos[k])||V[k];
    const estatura=1+(r()-0.5)*0.12, complexion=1+(r()-0.5)*0.12; /* ±6 %: de 1,60 a 1,90 m en ellos, de 1,55 a 1,76 m en ellas */
    r(); const TR=tono('ropa'), T2=tono('ropa2'), B=baraja(semilla,TR,sexo+(oficio||'')), ropa=TR[B[i%B.length]]; let ropa2=T2?de(r,T2):ropa; if(T2&&ropa2===ropa) ropa2=de(r,T2); /* sin ropa2: el traje entero del mismo paño */
    const mas={}; ['camisa','solapa','corbata','acento','cuero'].forEach(k=>{ const t=tono(k); if(t) mas[k]=de(r,t); });
    if(O){ const acc=[]; O.acc.forEach(([n,p])=>{ const u=r(), v=r(); if(u<p){ const k=Array.isArray(n)?n[v<0.5?0:1]:n; if(!(o.sin||[]).includes(k)) acc.push(k); } }); if(sexo==='h'&&r()<0.5) acc.push('barba'); piezas={acc,pelo:acc.includes('gorra')||acc.includes('casco')?corto:r()<0.6?0:1}; }
    return { modelo:'modelos/'+mod+'.glb', altura:alt, estatura, complexion, anim:o.anim||de(r,A.anim), fase:r(), oficio, piezas,
      tinte:Object.assign({ piel:de(r,PIEL), pelo:de(r,PELO), ropa, ropa2, calzado:de(r,tono('calzado')) },mas) }; }
  // perfil: en dispositivos flojos o en calidad baja, los puestos marcados como extra no se visten (la escena sigue con los esenciales)
  const flojo=()=>{ let q=null; try{ q=localStorage.getItem('teseoCalidad'); }catch(e){} if(q) return q==='baja';
    return matchMedia('(pointer:coarse)').matches&&((navigator.deviceMemory||4)<=4||(navigator.hardwareConcurrency||4)<=4); };
  /* vestir(g, semilla, i, ambiente, o): pone en un grupo ya colocado la persona que toca a ese puesto. o: {sexo, anim, mira, extra} */
  function vestir(g,semilla,i,ambiente,o){ o=o||{}; const f=ficha(semilla,i,ambiente,o); g.userData.poblacion=f;
    if(o.extra&&flojo()){ g.visible=false; return Promise.resolve(false); }
    const M=window.SENDA_MODELO; if(!M) return Promise.resolve(false);
    return M.poner(f.modelo,[g],{altura:f.altura,anim:'idle',ms:o.ms||30000}).then(ok=>{ if(!ok) return false; M.tinte(g,f.tinte,{propio:true}); if(f.piezas&&M.piezas) M.piezas(g,f.piezas); if(M.unir) M.unir(g); if(g.userData.modelo) g.userData.modelo.mixer.timeScale=0.92+0.16*((f.fase*7.3)%1); /* ritmo propio: dos con el mismo gesto se separan enseguida */
      g.scale.set(f.estatura*f.complexion,f.estatura,f.estatura*f.complexion); /* complexión: más o menos ancho, misma estatura */
      setTimeout(()=>M.anim(g,f.anim),200+f.fase*1800); if(o.mira&&M.mirar) M.mirar(g,o.mira,{max:0.8}); return true; }); }
  /* cuerpo(): la misma elección, en el formato de VIDA.persona. En calidad baja, nada: se quedan las figuras sencillas */
  function cuerpo(semilla,i,ambiente,o){ let baja=false; try{ baja=localStorage.getItem('teseoCalidad')==='baja'; }catch(e){} if(baja) return {}; const f=ficha(semilla,i,ambiente,o);
    return {cuerpo:f.modelo,alto:f.altura,tinte:f.tinte,piezas:f.piezas,escala:[f.estatura*f.complexion,f.estatura],oficio:f.oficio}; }
  function poblar(cfg){ const par=cfg.par||(window.SENDA&&SENDA.scene&&SENDA.scene());
    return cfg.puestos.map((p,i)=>{ const [x,z,ry,o]=p, g=new THREE.Group(); g.position.set(x,(o&&o.y)||0,z); g.rotation.y=ry||0; par.add(g); vestir(g,cfg.semilla,i,cfg.ambiente,o); return g; }); }
  /* corros(figuras, {radio, semilla}): quienes están juntos conversan por turnos. Uno habla y reparte la mirada; los demás le miran y a veces asienten; quien
     tiene al jugador a menos de 1,8 m le echa un vistazo. Se decide cada 0,4 s, no por fotograma, y a más de `lejos` metros el corro queda en pausa.
     Solo presentación: ni mueve a nadie ni toca la lógica de la página. */
  function corros(lista,o){ o=o||{}; const M=window.SENDA_MODELO; if(!M||!M.mirar) return null; const radio=o.radio||1.9, lejos=o.lejos||16; let s=(o.semilla||7)>>>0; const R=()=>(s=(s*1664525+1013904223)>>>0)/4294967296;
    const L=lista.slice(), G=[]; while(L.length){ const c=[L.pop()]; for(let i=0;i<c.length;i++) for(let j=L.length-1;j>=0;j--) if(Math.hypot(L[j].position.x-c[i].position.x,L[j].position.z-c[i].position.z)<radio) c.push(L.splice(j,1)[0]); if(c.length>1) G.push({c,h:-1,t:R()*2}); }
    const cara=g=>()=>{ const m=g.userData.poblacion; return {x:g.position.x,y:g.position.y+(m?m.altura*m.estatura:1.7)*0.92,z:g.position.z}; }, ve=(g,t)=>{ if(g._mc!==t){ g._mc=t; M.mirar(g,t==null?null:t==='cam'?()=>{ const k=window.SENDA.cam(); return k.getWorldPosition(new THREE.Vector3()); }:cara(t),{max:0.8,vel:2.5}); } };
    const reposo=g=>{ const a=g.userData.poblacion&&g.userData.poblacion.anim; return a&&!/Talking/.test(a)?a:'Idle_Loop'; }, p=new THREE.Vector3();
    const paso=()=>{ const cam=window.SENDA&&SENDA.cam&&SENDA.cam(); if(!cam||document.hidden) return; cam.getWorldPosition(p);
      G.forEach(k=>{ const c=k.c.filter(g=>g.visible&&g.userData.modelo), d=c.length?Math.hypot(c[0].position.x-p.x,c[0].position.z-p.z):1e9; if(c.length<2||d>lejos){ if(!k.pausa){ k.pausa=true; k.c.forEach(g=>ve(g,null)); } return; } k.pausa=false;
        if((k.t-=0.4)<=0||!c.includes(k.quien)){ let q; do{ q=c[(R()*c.length)|0]; }while(q===k.quien); k.quien=q; k.t=3.5+R()*5; k.a=null; c.forEach(g=>M.anim(g,g===q?'Idle_Talking_Loop':reposo(g))); }
        const otros=c.filter(g=>g!==k.quien); if(!k.a||!otros.includes(k.a)||R()<0.16) k.a=otros[(R()*otros.length)|0];
        c.forEach(g=>{ const cerca=Math.hypot(g.position.x-p.x,g.position.z-p.z)<1.8; ve(g,cerca?'cam':g===k.quien?k.a:k.quien); if(g!==k.quien){ if(g._si>0){ g._si-=0.4; if(g._si<=0) M.anim(g,reposo(g)); } else if(R()<0.025){ g._si=2.4; M.anim(g,'Yes'); } } }); }); };
    return {grupos:G,paso,para:(id=>()=>clearInterval(id))(setInterval(paso,400))}; }
  window.SENDA_POBLACION={corros,poblar,vestir,ficha,cuerpo,AMB,OFICIO};
})();
