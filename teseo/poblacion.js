/* poblacion.js — gente de ambiente, común a los escenarios del Teseo (gala del palacio primero; luego mercado, arrabales, torre…).
   Reutiliza la biblioteca de figuras (civiles de la línea QS: materiales piel, ropa, ropa2, pelo, calzado) y el sistema de tintes
   de modelos.js. Cada puesto sale de una semilla fija: la misma persona en el mismo sitio en cada visita, y personas distintas entre sí
   (figura, piel, pelo, ropa por ambiente, estatura y complexión dentro de lo humano, gesto y desfase de animación).
   No crea gente nueva en la lógica: solo viste y varía los puestos que la página ya decide.
   Oficios (civil, puestero, tendero, obrero, tecnico, sanitario, seguridad, policia): un oficio es una combinación de cuerpos posibles, accesorios y colores;
   sin oficio pedido, la calle reparte los suyos. Las mismas figuras (gente_*) sirven para todos.
   Uso: SENDA_POBLACION.cuerpo(semilla, i, ambiente, {oficio, sexo, sin:['mochila']}) → {cuerpo, alto, tinte, piezas, escala} para VIDA.persona
        SENDA_POBLACION.poblar({semilla:'palacio.gala', ambiente:'gala', puestos:[[x,z,ry,{sexo,anim,mira}],…], par:scene}) → [Group]
        SENDA_POBLACION.vestir(grupo, semilla, i, ambiente, {sexo,anim,mira,extra,faena}) → viste un grupo que la página ya ha colocado
        SENDA_POBLACION.ficha(semilla, i, ambiente) → la elección (para pruebas y para quien necesite saber quién es quién). */
(function(){
  if(!window.THREE) return;
  /* cuerpo: [modelo, altura, peinado corto (el que va bajo gorra o casco), prenda] */
  const FIG={ h:[['gente_hombre_1',1.77,1,'chaqueta'],['gente_hombre_2',1.73,0,'abrigo'],['gente_hombre_3',1.75,0,'mono']], m:[['gente_mujer_1',1.66,1,'abrigo'],['gente_mujer_2',1.62,0,'chaqueta'],['gente_mujer_3',1.69,1,'mono']] };
  /* acc: probabilidad de cada pieza; una lista [a,b] elige como mucho una de las dos. tonos: colores propios del oficio (si faltan, los del ambiente) */
  const OFICIO={
    /* gestos: lo que hace a ratos quien está parado (null = reposo). Los usa vida.js */
    civil:{ gestos:[null,null,'Idle_FoldArms_Loop','Idle_TalkingPhone_Loop'], peso:0.66, prendas:['chaqueta','abrigo','chaqueta','abrigo','mono'], acc:[[['mochila','bandolera'],0.42],['bufanda',0.22],['gorra',0.16],['gafas',0.08],['mascarilla',0.06]] },
    obrero:{ gestos:[null,'Idle_FoldArms_Loop'], peso:0.15, prendas:['mono','mono','chaqueta'], acc:[[['casco','gorra'],0.85],['cinturon',0.9],['chaleco',0.5]], tonos:{ ropa:[0x6a7276,0x4c6076,0x80704f,0x62704f], acento:[0xb8722a,0xb09a32,0xa8492a] } },
    tecnico:{ gestos:[null,'Idle_FoldArms_Loop','Idle_TalkingPhone_Loop'], peso:0.12, prendas:['mono'], acc:[['cinturon',1],['gafas',0.5],['gorra',0.35]], tonos:{ ropa:[0x546a80,0x787f86,0x466070,0x7e7058], acento:[0x2e5a70,0x3a3f44,0x7a5a2a] } },
    sanitario:{ peso:0.07, prendas:['abrigo'], acc:[['bandolera',0.8],['mascarilla',0.6]], tonos:{ ropa:[0xb8bdb8,0xa9b6b8,0xc2bcae], ropa2:[0x3a5a5c,0x2f4a58], acento:[0x2f7a74], camisa:[0x5f8f8c,0x7a9a98] } },
    puestero:{ gestos:['Interact','Interact',null,'Idle_FoldArms_Loop'], peso:0, prendas:['chaqueta','mono'], acc:[['delantal',0.8],['gorra',0.35],['bufanda',0.2]] },
    tendero:{ gestos:['Interact',null,'Idle_FoldArms_Loop'], peso:0, prendas:['chaqueta'], acc:[['delantal',1]] },
    seguridad:{ peso:0, prendas:['chaqueta'], acc:[['gafas',0.7],['cinturon',1]], gestos:['Idle_FoldArms_Loop','Idle_FoldArms_Loop',null], tonos:{ ropa:[0x17181b,0x1e2126,0x24201e], ropa2:[0x141518,0x1c1e22], camisa:[0x2a2c30], calzado:[0x0c0c0e], cuero:[0x15130f] } },
    /* compra tecnología recuperada: negro y plata, sin distintivos (lámina 01 de corporaciones, CAP10) */
    recuperador:{ peso:0, prendas:['abrigo'], acc:[['gafas',1],['bandolera',1]], gestos:['Idle_FoldArms_Loop',null], tonos:{ ropa:[0x131418,0x17181c], ropa2:[0x1a1b1f,0x202226], acento:[0x8d949b], solapa:[0x6d747b], camisa:[0x3a3d42,0x2c2e33], calzado:[0x0c0c0e], cuero:[0x1a1a1c] } },
    policia:{ peso:0, prendas:['chaqueta'], acc:[['gorra',1],['chaleco',1],['cinturon',1]], gestos:['Idle_FoldArms_Loop',null,null], tonos:{ ropa:[0x1c2634], ropa2:[0x161c26], acento:[0x141b26], camisa:[0x3a4452], calzado:[0x0e0e10] } } };
  /* figuras propias de un ambiente (JUEGO_QS/tools/build_gente.mjs): trajes y vestidos largos con anatomía corriente, no los civiles teñidos */
  const FIGA={ gala:{ h:[['gala_hombre_1',1.79],['gala_hombre_2',1.74]], m:[['gala_mujer_1',1.67],['gala_mujer_2',1.63]] } };
  const PIEL=[0xe0bca2,0xd6ab8a,0xca9d7a,0xc29070,0xa87454,0x8a5a3c,0x6a4028,0x4e2e1e];
  const PELO=[0x0e0c0a,0x1e1a16,0x2e2218,0x4a3020,0x6a4a2a,0x8a6a40,0xb89060,0xd0b080,0x8c8c8c,0xc8c8c8,0x4a1810];
  const CANAS=[0x8c8c8c,0xc8c8c8,0xb4b0a8,0x6e6a66,0xe0dcd4], TENIDO=[0x1f5a68,0x6e2450,0x43286e,0x8e3426];
  /* EDAD: joven, adulto o mayor. Sale de su propia semilla (no cambia quién es cada cual). El pelo cano, las entradas, la espalda algo vencida y el paso
     más lento hacen la edad; los jóvenes llevan a veces el pelo teñido. En la gala no hay tintes. */
  function edad(f,semilla,i,sexo,corto,o,gala){ const r=rng(semilla+'#edad'+i), u=r(), e=f.edad=o.edad||(u<0.3?'joven':u<0.75?'adulto':'mayor'), t=f.tinte, P=f.piezas, cub=P&&(P.acc.includes('gorra')||P.acc.includes('casco')), v=r(), w=r();
    if(e==='mayor'){ t.pelo=de(r,CANAS); f.porte=0.09+w*0.13; f.estatura*=0.985; f.ritmo=0.72+w*0.12; }
    else { if(CANAS.includes(t.pelo)) t.pelo=de(r,PELO.slice(0,8)); if(e==='joven'){ f.ritmo=1.08; if(!gala&&w<0.16) t.pelo=de(r,TENIDO); } }
    if(!P) return f; /* pelo: h → 0/1 cortes, 2 entradas, 9 rapado; m → larga o moños, corta, corta + moño (2), corta + coleta (3) */
    if(sexo==='h'){ if(cub) P.pelo=e==='mayor'?2:corto; else if(e==='mayor') P.pelo=v<0.5?2:v<0.68?9:corto; else if(e==='adulto'&&v<0.14) P.pelo=v<0.07?9:2; }
    else { const largo=1-corto; if(cub) P.pelo=v<0.5?[corto,3]:corto; else if(e==='mayor') P.pelo=v<0.45?[corto,2]:v<0.8?corto:largo; else P.pelo=v<0.34?largo:v<0.56?corto:v<0.74?[corto,2]:[corto,3]; }
    return f; }
  const AMB={
    gala:{ h:{ ropa:[0x14161c,0x14161c,0x101a2c,0x2c2e34,0x3a1420,0x23302c,0x4a4238], ropa2:null, calzado:[0x0a0a0a,0x111111,0x17100c], camisa:[0xeeeae0,0xeeeae0,0xd8dce4,0x1a1a1e], solapa:[0x08090c,0x0c0e14], corbata:[0x5a1420,0x14243e,0x8a6a2a,0x101010,0x3a4a3a] },
      m:{ ropa:[0x5a1a2a,0x10243e,0x14161c,0x1e4a42,0x4a2a56,0xb89a5a,0xc8b8a0,0x7c828e,0x2a5a78], ropa2:null, calzado:[0x0a0a0a,0x1a100c,0x3a0e14], solapa:[0x0c0c10,0x8a7038,0xa8a8b0], corbata:[0xd8b860,0xd8dce4] },
           anim:['Idle_Loop','Idle_Talking_Loop','Idle_Talking_Loop','Idle_Loop','Idle_FoldArms_Loop'] },
    calle:{ ropa:[0x6a6a5c,0x8a7650,0x4a627c,0x9a7a58,0x74503e,0xa89472,0x484c52,0x6c8468,0xa04e36,0x84848e,0x5c7f80,0x7c5670],
           ropa2:[0x3a3a3c,0x54463a,0x62625a,0x304254,0x6e5240], calzado:[0x1a1612,0x2a2218,0x3a2e22,0x111111],
           camisa:[0xa09a8c,0x6a6a68,0xb09a7a,0x7c8a90,0x484c4c,0x6a3f42], solapa:[0x1c1a18,0x2c2824,0x24282c], acento:[0xa65232,0x97823e,0x4a7878,0x7a4a64,0x64784a,0xb89658,0x566c84], cuero:[0x2a221c,0x3a2c20,0x1c1c1e],
           anim:['Idle_Loop','Idle_Loop','Idle_Talking_Loop','Idle_FoldArms_Loop'] }
  };
  // xorshift con semilla de texto: determinista y sin dependencias
  function rng(sem){ let h=2166136261>>>0; for(let i=0;i<sem.length;i++) h=Math.imul(h^sem.charCodeAt(i),16777619)>>>0; if(!h) h=1;
    return ()=>{ h^=h<<13; h>>>=0; h^=h>>>17; h^=h<<5; h>>>=0; return h/4294967296; }; }
  const de=(r,a)=>a[Math.floor(r()*a.length)%a.length];
  /* la ropa se reparte barajada, no al azar: dos puestos seguidos (los del mismo corro) nunca llevan el mismo color */
  const BAR={}; function baraja(semilla,a,k){ const c=semilla+k; if(!BAR[c]){ const r=rng(c), q=a.map((_,j)=>j); for(let j=q.length-1;j>0;j--){ const t=Math.floor(r()*(j+1)); [q[j],q[t]]=[q[t],q[j]]; } BAR[c]=q; } return BAR[c]; }
  /* de flaco a corpulento y de más hombro a más cadera: abunda lo corriente y hay pocos extremos (modelos.js, CONSTI). Con su propio azar, para que nadie cambie de cara ni de ropa */
  function constitucion(u,semilla,i,sexo){ const r=rng(semilla+'#cuerpo'+i), v=Math.sign(u)*Math.pow(Math.abs(u),1.4)*2; return {volumen:+Math.max(-1.2,v).toFixed(2),reparto:+((r()+r()-1)*1.2+(sexo==='m'?0.25:-0.25)).toFixed(2)}; }
  /* qué semblante le toca (modelos.js, facciones): con su propio azar. De siete en siete salen los siete, y el primero de una tanda no repite el último de la anterior */
  const CARAS=7; function cara(semilla,i){ const r=rng(semilla+'#cara'), q=[0,1,2,3,4,5,6], b=Math.floor(i/CARAS); for(let j=CARAS-1;j>0;j--){ const t=Math.floor(r()*(j+1)); [q[j],q[t]]=[q[t],q[j]]; } return q[(((i*(1+((b%3)+3)%3)+b)%CARAS)+CARAS)%CARAS]; }
  function ficha(semilla,i,ambiente,o){ o=o||{}; const r=rng(semilla+'#'+i), A=AMB[ambiente]||AMB.calle;
    const sexo=o.sexo||(r()<0.5?'h':'m'), V=A[sexo]||A;
    let oficio=null, O=null, piezas=null; if(!FIGA[ambiente]){ oficio=o.oficio; const u=r(); if(!oficio){ let s=0; oficio='civil'; for(const k in OFICIO){ s+=OFICIO[k].peso; if(u<s){ oficio=k; break; } } } O=OFICIO[oficio]||OFICIO.civil; }
    const L=(FIGA[ambiente]||FIG)[sexo], pr=O&&O.prendas[baraja(semilla,O.prendas,oficio)[i%O.prendas.length]], [mod,alt,corto]=O?L.find(f=>f[3]===pr):de(r,L), tono=k=>(O&&O.tonos&&O.tonos[k])||V[k];
    const estatura=1+(r()-0.5)*0.12+(ambiente==='gala'&&sexo==='m'?0.04:0) /* de gala, con tacón */, uc=(r()-0.5)*2; /* ±6 %: de 1,60 a 1,90 m en ellos, de 1,55 a 1,76 m en ellas */
    r(); const TR=tono('ropa'), T2=tono('ropa2'), B=baraja(semilla,TR,sexo+(oficio||'')), ropa=TR[B[i%B.length]]; let ropa2=T2?de(r,T2):ropa; if(T2&&ropa2===ropa) ropa2=de(r,T2); /* sin ropa2: el traje entero del mismo paño */
    const mas={}; ['camisa','solapa','corbata','acento','cuero'].forEach(k=>{ const t=tono(k); if(t) mas[k]=de(r,t); });
    if(O){ const acc=[]; O.acc.forEach(([n,p])=>{ const u=r(), v=r(); if(u<p){ const k=Array.isArray(n)?n[v<0.5?0:1]:n; if(!(o.sin||[]).includes(k)) acc.push(k); } }); if(sexo==='h'&&r()<0.5) acc.push('barba'); piezas={acc,pelo:acc.includes('gorra')||acc.includes('casco')?corto:r()<0.6?0:1}; }
    return edad({ modelo:'modelos/'+mod+'.glb', altura:alt, estatura, constitucion:constitucion(uc,semilla,i,sexo), cara:cara(semilla,i), anim:o.anim||de(r,A.anim), fase:r(), oficio, piezas,
      tinte:Object.assign({ piel:de(r,PIEL), pelo:de(r,PELO), ropa, ropa2, calzado:de(r,tono('calzado')) },mas) },semilla,i,sexo,corto||0,o,!!FIGA[ambiente]); }
  // perfil: en dispositivos flojos o en calidad baja, los puestos marcados como extra no se visten (la escena sigue con los esenciales)
  const PF=window.SENDA_PERFIL, flojo=()=>!!PF&&!PF.v('extras');
  /* vestir(g, semilla, i, ambiente, o): pone en un grupo ya colocado la persona que toca a ese puesto. o: {sexo, anim, mira, extra} */
  function vestir(g,semilla,i,ambiente,o){ o=o||{}; const f=ficha(semilla,i,ambiente,o); g.userData.poblacion=f; g.userData.edad=f.edad==='mayor'?0.7:0; /* la piel de cerca (rostro.js) */
    if(o.extra&&flojo()){ g.visible=false; return Promise.resolve(false); }
    const M=window.SENDA_MODELO; if(!M) return Promise.resolve(false);
    return M.poner(f.modelo,[g],{altura:f.altura,anim:'idle',ms:o.ms||30000}).then(ok=>{ if(!ok) return false; M.tinte(g,f.tinte,{propio:true}); if(M.constitucion) M.constitucion(g,f.constitucion); if(f.piezas&&M.piezas) M.piezas(g,f.piezas); if(M.facciones) M.facciones(g,f.cara,/mujer/.test(f.modelo)); if(o.faena&&M.faena) M.faena(g,o.faena); if(M.unir) M.unir(g); if(f.porte) M.porte(g,f.porte); if(g.userData.modelo) g.userData.modelo.mixer.timeScale=(0.92+0.16*((f.fase*7.3)%1))*(f.edad==='mayor'?0.88:1); /* ritmo propio: dos con el mismo gesto se separan enseguida */
      g.scale.setScalar(f.estatura);
      setTimeout(()=>M.anim(g,f.anim),200+f.fase*1800); if(o.mira&&M.mirar) M.mirar(g,o.mira,{max:0.8}); return true; }); }
  /* REPARTO SECUNDARIO: gente con nombre o papel en los capítulos que no tiene modelo propio. Cada cual es la misma persona en todas las páginas; `uniforme`
     le cambia la ropa, no la cara. Aspecto propuesto: el blog apenas los describe (Marcus lleva chaqueta; Sara y Samuel son hermanos). */
  const FEDERAL={ropa:0x1e2a44,ropa2:0x18223a,calzado:0x111111,camisa:0x2a3550,solapa:0x10182a,acento:0x1a2540,cuero:0x15130f};
  const REPARTO={
    marcus:['gente_hombre_1',1.8,{pelo:1,acc:['cinturon']},{piel:0xb88a66,pelo:0x1e1a16,ropa:0x2f3238,ropa2:0x24262c,camisa:0x4a4e52,solapa:0x1a1b1e,calzado:0x1a1a1a,cuero:0x1c1814}],
    sara:['gente_mujer_2',1.66,{pelo:1,acc:['cinturon']},{piel:0xd8b898,pelo:0x5a3a22,ropa:0x3c464e,ropa2:0x24303a,camisa:0x7c8a90,solapa:0x1e2226,calzado:0x1a1a1a,cuero:0x241c16}],
    samuel:['gente_hombre_3',1.76,{pelo:1,acc:['cinturon','barba']},{piel:0xd8b898,pelo:0x5a3a22,ropa:0x4a4c42,ropa2:0x2e2f2c,camisa:0x6a6a60,solapa:0x22231f,calzado:0x1a1a1a,cuero:0x241c16}],
    oficial:['gente_hombre_1',1.78,{pelo:1,acc:['gorra','cinturon']},{piel:0xd0a888,pelo:0x3a2a1a},1],
    yara:['gente_mujer_1',1.68,{pelo:[1,3],acc:['cinturon']},{piel:0xc89a70,pelo:0x1a1410,ropa:0x33443a,ropa2:0x26282c,camisa:0x5a6258,solapa:0x1c1e1c,acento:0x7a4a2a,calzado:0x1a1a1a,cuero:0x2a221c}],
    vendedor:['gente_hombre_2',1.75,{pelo:9,acc:['gafas','bandolera']},{piel:0xb89878,pelo:0x2a2420,ropa:0x4a3e34,ropa2:0x2a2a2c,camisa:0x5a5048,solapa:0x201c18,calzado:0x1a1612,cuero:0x2a221c}],
    prisionero:['gente_hombre_3',1.77,{pelo:0,acc:['barba']},{piel:0xc8a888,pelo:0x2a2420,ropa:0x6a6e70,ropa2:0x50545a,camisa:0x7a7c7c,solapa:0x3a3c40,calzado:0x2a2a2a}],
    prisionero2:['gente_mujer_3',1.67,{pelo:1,acc:[]},{piel:0xa87454,pelo:0x1a1410,ropa:0x6a6e70,ropa2:0x50545a,camisa:0x7a7c7c,solapa:0x3a3c40,calzado:0x2a2a2a}],
    prisionero3:['gente_hombre_2',1.74,{pelo:2,acc:[]},{piel:0xd8b090,pelo:0x8c8c8c,ropa:0x5c5a50,ropa2:0x46494c,camisa:0x8a8880,solapa:0x2c2c2a,calzado:0x222222},0,0.14],
    resistente:['gente_hombre_1',1.76,{pelo:0,acc:['bufanda','cinturon','barba']},{piel:0xa87454,pelo:0x0e0c0a,ropa:0x46553a,ropa2:0x2e2e26,camisa:0x5a5a50,solapa:0x1e201a,acento:0x7a3226,calzado:0x1a1a1a,cuero:0x2a221c}],
    resistente2:['gente_mujer_2',1.64,{pelo:[0,3],acc:['mochila','mascarilla']},{piel:0xc29070,pelo:0x2e2218,ropa:0x4e4a38,ropa2:0x2e2e26,camisa:0x8a9488,solapa:0x1e201a,acento:0x5a5a3a,calzado:0x1a1a1a,cuero:0x2a221c}] };
  /* reparto(nombre, {uniforme}) → [url, altura, {tinte, piezas, porte}], el formato de `figs` en escena_cap.js. ponerReparto(grupo, nombre, {anim}) lo monta suelto */
  function reparto(n,o){ const [m,alt,piezas,tinte,uni,porte]=REPARTO[n]; return ['modelos/'+m+'.glb',alt,{tinte:Object.assign({},tinte,uni||(o&&o.uniforme)?FEDERAL:{}),piezas,porte}]; }
  function ponerReparto(g,n,o){ const M=window.SENDA_MODELO, [u,alt,k]=reparto(n,o); if(!M) return Promise.resolve(false); return M.poner(u,[g],{altura:alt,anim:(o&&o.anim)||'idle'}).then(ok=>{ if(!ok) return false; M.tinte(g,k.tinte,{propio:true}); M.piezas(g,k.piezas); M.unir(g); if(k.porte) M.porte(g,k.porte); return true; }); }
  /* cuerpo(): la misma elección, en el formato de VIDA.persona. En calidad baja, nada: se quedan las figuras sencillas */
  function cuerpo(semilla,i,ambiente,o){ if(PF&&PF.elegido==='baja') return {id:semilla+'#'+i}; const f=ficha(semilla,i,ambiente,o);
    return {id:semilla+'#'+i,cuerpo:f.modelo,alto:f.altura,tinte:f.tinte,piezas:f.piezas,escala:[f.estatura,f.estatura],constitucion:f.constitucion,cara:f.cara,oficio:f.oficio,edad:f.edad,porte:f.porte,ritmo:f.ritmo,gestos:(OFICIO[f.oficio]||{}).gestos}; }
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
      G.forEach(k=>{ const c=k.c.filter(g=>g.visible&&g.userData.modelo&&!g._re), d=c.length?Math.hypot(c[0].position.x-p.x,c[0].position.z-p.z):1e9; if(c.length<2||d>lejos){ if(!k.pausa){ k.pausa=true; k.c.forEach(g=>ve(g,null)); } return; } k.pausa=false;
        if((k.t-=0.4)<=0||!c.includes(k.quien)){ let q; do{ q=c[(R()*c.length)|0]; }while(q===k.quien); k.quien=q; k.t=3.5+R()*5; k.a=null; c.forEach(g=>M.anim(g,g===q?'Idle_Talking_Loop':reposo(g))); }
        const otros=c.filter(g=>g!==k.quien); if(!k.a||!otros.includes(k.a)||R()<0.16) k.a=otros[(R()*otros.length)|0];
        c.forEach(g=>{ const cerca=Math.hypot(g.position.x-p.x,g.position.z-p.z)<1.8; ve(g,cerca?'cam':g===k.quien?k.a:k.quien); if(g!==k.quien){ if(g._si>0){ g._si-=0.4; if(g._si<=0) M.anim(g,reposo(g)); } else if(R()<0.025){ g._si=2.4; M.anim(g,'Yes'); } } }); }); };
    const turno=(k,g,a,seg)=>{ if(k.quien!==g){ k.quien=g; k.c.forEach(q=>{ if(q.userData.modelo){ q._si=0; M.anim(q,q===g?'Idle_Talking_Loop':reposo(q)); } }); } k.a=a; k.t=seg; }; /* charlas.js fija quién habla */
    return {grupos:G,paso,turno,para:(id=>()=>clearInterval(id))(setInterval(paso,400))}; }
  /* reacciones(figuras, {lugar, semilla, corros}): gente de puesto fijo (la gala) ante un suceso (percepcion.js). Se vuelve, se sobresalta, se cubre, se aparta un par de pasos o avisa;
     después recupera sitio, postura, gesto y mirada. figuras: [{g, i, oficio, sent, serv, reac}]. Un g._re activo saca a esa persona de su corro mientras dura */
  function reacciones(L,o){ const S=window.SENDA_SUCESOS, M=window.SENDA_MODELO; if(!S||!M) return null; const V=new Map(); let id=0;
    const reposo=e=>{ const a=e.g.userData.poblacion&&e.g.userData.poblacion.anim; return e.sent?'Sitting_Idle_Loop':a&&!/Talking/.test(a)?a:'Idle_Loop'; };
    function acaba(e,v){ if(v.fase!=='volver'&&v.casa&&Math.hypot(e.g.position.x-v.casa.x,e.g.position.z-v.casa.z)>0.15){ v.fase='volver'; v.r=M.ruta(e.g,[[e.g.position.x,e.g.position.z],[v.casa.x,v.casa.z]],{alFinal:'Idle_Loop',altura:1.7}); return; } V.delete(e); e.g._re=null; M.mirar(e.g,null); e.g._mc=null; if(v.casa) e.g.position.set(v.casa.x,v.casa.y,v.casa.z); v.gira=v.ry; e.g._ry=v.ry; M.anim(e.g,reposo(e)); }
    const hacia=(g,ry,dt)=>{ let a=ry-g.rotation.y; a=Math.atan2(Math.sin(a),Math.cos(a)); g.rotation.y+=Math.sign(a)*Math.min(Math.abs(a)*Math.min(1,dt*6)+0.002,3*dt,Math.abs(a)); return Math.abs(a); };
    let u=performance.now(); function paso(){ const n=performance.now(), dt=Math.min(0.1,(n-u)/1000); u=n; V.forEach((v,e)=>{ const g=e.g; if(!g.visible||window.__peliCam){ if(v.casa) g.position.set(v.casa.x,v.casa.y,v.casa.z); if(!e.serv) g.rotation.y=v.ry; V.delete(e); g._re=null; M.mirar(g,null); g._mc=null; M.anim(g,reposo(e)); return; }
        if(v.r){ if(v.r.paso(dt)){ v.r=null; if(v.fase==='volver'){ acaba(e,v); return; } } return; } if(v.golpe>0){ v.golpe-=dt; if(v.golpe<=0) M.anim(g,v.an); } if(v.giro!=null) hacia(g,v.giro,dt); if((v.t-=dt)<=0) acaba(e,v); });
      L.forEach(e=>{ if(e.g._ry!=null&&!e.g._re&&hacia(e.g,e.g._ry,dt)<0.01) e.g._ry=null; }); if(V.size||L.some(e=>e.g._ry!=null)) id=requestAnimationFrame(paso); else id=0; }
    function reaccionar(e,d){ const g=e.g, f=d.foco, ya=V.get(e); if(!g.visible||!g.userData.modelo) return; if(window.SENDA_ROSTRO) SENDA_ROSTRO.reaccion(g,d,{oficio:e.oficio,edad:(g.userData.poblacion||{}).edad}); const P={x:f[0],y:Math.max(0.2,f[1]),z:f[2]}; if(ya&&(ya.r||ya.fuerza>=d.alerta)) return;
      if(d.r==='mirar'){ if(ya) return; g._re=g._re||null; M.mirar(g,()=>P,{max:1,vel:4}); setTimeout(()=>{ if(!V.has(e)){ M.mirar(g,null); g._mc=null; } },d.dura*1000); return; }
      const v=ya||{ry:g._ry!=null?g._ry:g.rotation.y,casa:e.serv?null:g.position.clone()}; Object.assign(v,{t:d.dura,fuerza:d.alerta,r:null,golpe:d.susto&&!e.sent&&!e.serv&&d.r!=='protegerse'?0.55:0,giro:null}); g._re=d.r; V.set(e,v); g._ry=null; M.mirar(g,()=>P,{max:1,vel:6});
      const lado=Math.atan2(g.position.x-f[0],g.position.z-f[2]); if(e.sent||e.serv) v.an=e.sent?'Sitting_Idle_Loop':'Idle_Loop'; else if(d.r==='protegerse') v.an='Crouch_Idle_Loop'; else if(d.r==='pedir_ayuda') v.an='Idle_TalkingPhone_Loop'; else { v.an='Idle_Loop'; v.giro=lado;
        if(d.r==='huir'||d.r==='investigar'||d.r==='intervenir'){ const s=d.r==='huir'?1:-1, k=s>0?1.6+Math.random()*1.4:Math.max(0,Math.min(3.5,Math.hypot(g.position.x-f[0],g.position.z-f[2])-2.2)); if(k>0.6){ v.fase='ir'; v.r=M.ruta(g,[[g.position.x,g.position.z],[g.position.x+Math.sin(lado)*k*s,g.position.z+Math.cos(lado)*k*s]],{alFinal:'Idle_Loop',altura:1.7,vel:s>0?1.9:1.2}); if(v.r.total>k*2.2) v.r=null; /* sin hueco: no da un rodeo por medio salón */ } } }
      if(!v.r) M.anim(g,v.golpe>0?'Hit_Chest':v.an); if(!id){ u=performance.now(); id=requestAnimationFrame(paso); } }
    S.poblacion({id:o.lugar,reaccionar,activa:o.activa,gente:()=>L.filter(e=>e.g.visible).map(e=>{ const f=e.g.userData.poblacion||{}; return {id:o.semilla+'#'+e.i,x:e.g.position.x,y:e.g.position.y,z:e.g.position.z,ry:e.g.rotation.y,oficio:e.oficio||'civil',edad:f.edad,fijo:!!(e.sent||e.serv),solo:e.reac||null,atento:/Talking/.test(f.anim||'')?0.75:0.9,ref:e}; })});
    return {get activas(){ return [...V].map(([e,v])=>({i:e.i,r:e.g._re,fase:v.fase||null})); }}; }
  window.SENDA_POBLACION={reacciones,reparto,ponerReparto,corros,poblar,vestir,ficha,cuerpo,AMB,OFICIO};
})();
