/* poblacion.js — gente de ambiente, común a los escenarios del Teseo (gala del palacio primero; luego mercado, arrabales, torre…).
   Reutiliza la biblioteca de figuras (civiles de la línea QS: materiales piel, ropa, ropa2, pelo, calzado) y el sistema de tintes
   de modelos.js. Cada puesto sale de una semilla fija: la misma persona en el mismo sitio en cada visita, y personas distintas entre sí
   (figura, piel, pelo, ropa por ambiente, estatura y complexión dentro de lo humano, gesto y desfase de animación).
   No crea gente nueva en la lógica: solo viste y varía los puestos que la página ya decide.
   Uso: SENDA_POBLACION.poblar({semilla:'palacio.gala', ambiente:'gala', puestos:[[x,z,ry,{sexo,anim,mira}],…], par:scene}) → [Group]
        SENDA_POBLACION.vestir(grupo, semilla, i, ambiente, {sexo,anim,mira,extra}) → viste un grupo que la página ya ha colocado
        SENDA_POBLACION.ficha(semilla, i, ambiente) → la elección (para pruebas y para quien necesite saber quién es quién). */
(function(){
  if(!window.THREE) return;
  const FIG={ h:[['civil_hombre_1',1.80],['civil_hombre_2',1.76]], m:[['civil_mujer_1',1.64],['civil_mujer_2',1.66]] };
  /* figuras propias de un ambiente (JUEGO_QS/tools/build_gala.mjs): trajes y vestidos largos con anatomía corriente, no los civiles teñidos */
  const FIGA={ gala:{ h:[['gala_hombre_1',1.79],['gala_hombre_2',1.74]], m:[['gala_mujer_1',1.67],['gala_mujer_2',1.63]] } };
  const PIEL=[0xf3d6c0,0xe6c2a4,0xd8b090,0xc29070,0xa87454,0x8a5a3c,0x6a4028,0x4e2e1e];
  const PELO=[0x0e0c0a,0x1e1a16,0x2e2218,0x4a3020,0x6a4a2a,0x8a6a40,0xb89060,0xd0b080,0x8c8c8c,0xc8c8c8,0x4a1810];
  const AMB={
    gala:{ h:{ ropa:[0x14161c,0x14161c,0x101a2c,0x2c2e34,0x3a1420,0x23302c,0x4a4238], ropa2:null, calzado:[0x0a0a0a,0x111111,0x2a1a10], camisa:[0xeeeae0,0xeeeae0,0xd8dce4,0x1a1a1e], solapa:[0x08090c,0x0c0e14], corbata:[0x5a1420,0x14243e,0x8a6a2a,0x101010,0x3a4a3a] },
      m:{ ropa:[0x5a1a2a,0x10243e,0x14161c,0x1e4a42,0x4a2a56,0xb89a5a,0xc8b8a0,0x7c828e,0x2a5a78], ropa2:null, calzado:[0x0a0a0a,0x2a1a10,0x6a5a3a], solapa:[0x0c0c10,0x8a7038,0xa8a8b0], corbata:[0xd8b860,0xd8dce4] },
           anim:['Idle_Loop','Idle_Talking_Loop','Idle_Talking_Loop','Idle_Loop','Idle_FoldArms_Loop'] },
    calle:{ ropa:[0x3a3a34,0x4a4030,0x2a3440,0x5a4a3a,0x3a2a24,0x6a5a48,0x2a2a2a,0x4a5a4a,0x7a3a2a,0x5a5a60],
           ropa2:[0x2a2a2a,0x3a3028,0x4a4a44,0x1e2a34,0x5a4030], calzado:[0x1a1612,0x2a2218,0x3a2e22,0x111111],
           anim:['Idle_Loop','Idle_Loop','Idle_Talking_Loop','Idle_FoldArms_Loop'] }
  };
  // xorshift con semilla de texto: determinista y sin dependencias
  function rng(sem){ let h=2166136261>>>0; for(let i=0;i<sem.length;i++) h=Math.imul(h^sem.charCodeAt(i),16777619)>>>0; if(!h) h=1;
    return ()=>{ h^=h<<13; h>>>=0; h^=h>>>17; h^=h<<5; h>>>=0; return h/4294967296; }; }
  const de=(r,a)=>a[Math.floor(r()*a.length)%a.length];
  /* la ropa se reparte barajada, no al azar: dos puestos seguidos (los del mismo corro) nunca llevan el mismo color */
  const BAR={}; function baraja(semilla,a,k){ const c=semilla+k; if(!BAR[c]){ const r=rng(c), q=a.map((_,j)=>j); for(let j=q.length-1;j>0;j--){ const t=Math.floor(r()*(j+1)); [q[j],q[t]]=[q[t],q[j]]; } BAR[c]=q; } return BAR[c]; }
  function ficha(semilla,i,ambiente,o){ o=o||{}; const r=rng(semilla+'#'+i), A=AMB[ambiente]||AMB.calle;
    const sexo=o.sexo||(r()<0.5?'h':'m'), [mod,alt]=de(r,(FIGA[ambiente]||FIG)[sexo]), V=A[sexo]||A;
    const estatura=1+(r()-0.5)*0.12, complexion=1+(r()-0.5)*0.12; /* ±6 %: de 1,60 a 1,90 m en ellos, de 1,55 a 1,76 m en ellas */
    r(); const B=baraja(semilla,V.ropa,sexo), ropa=V.ropa[B[i%B.length]]; let ropa2=V.ropa2?de(r,V.ropa2):ropa; if(V.ropa2&&ropa2===ropa) ropa2=de(r,V.ropa2); /* sin ropa2: el traje entero del mismo paño */
    const mas={}; ['camisa','solapa','corbata'].forEach(k=>{ if(V[k]) mas[k]=de(r,V[k]); });
    return { modelo:'modelos/'+mod+'.glb', altura:alt, estatura, complexion, anim:o.anim||de(r,A.anim), fase:r(),
      tinte:Object.assign({ piel:de(r,PIEL), pelo:de(r,PELO), ropa, ropa2, calzado:de(r,V.calzado) },mas) }; }
  // perfil: en dispositivos flojos o en calidad baja, los puestos marcados como extra no se visten (la escena sigue con los esenciales)
  const flojo=()=>{ let q=null; try{ q=localStorage.getItem('teseoCalidad'); }catch(e){} if(q) return q==='baja';
    return matchMedia('(pointer:coarse)').matches&&((navigator.deviceMemory||4)<=4||(navigator.hardwareConcurrency||4)<=4); };
  /* vestir(g, semilla, i, ambiente, o): pone en un grupo ya colocado la persona que toca a ese puesto. o: {sexo, anim, mira, extra} */
  function vestir(g,semilla,i,ambiente,o){ o=o||{}; const f=ficha(semilla,i,ambiente,o); g.userData.poblacion=f;
    if(o.extra&&flojo()){ g.visible=false; return Promise.resolve(false); }
    const M=window.SENDA_MODELO; if(!M) return Promise.resolve(false);
    return M.poner(f.modelo,[g],{altura:f.altura,anim:'idle',ms:o.ms||30000}).then(ok=>{ if(!ok) return false; M.tinte(g,f.tinte,{propio:true}); if(M.unir) M.unir(g); if(g.userData.modelo) g.userData.modelo.mixer.timeScale=0.92+0.16*((f.fase*7.3)%1); /* ritmo propio: dos con el mismo gesto se separan enseguida */
      g.scale.set(f.estatura*f.complexion,f.estatura,f.estatura*f.complexion); /* complexión: más o menos ancho, misma estatura */
      setTimeout(()=>M.anim(g,f.anim),200+f.fase*1800); if(o.mira&&M.mirar) M.mirar(g,o.mira,{max:0.8}); return true; }); }
  function poblar(cfg){ const par=cfg.par||(window.SENDA&&SENDA.scene&&SENDA.scene());
    return cfg.puestos.map((p,i)=>{ const [x,z,ry,o]=p, g=new THREE.Group(); g.position.set(x,(o&&o.y)||0,z); g.rotation.y=ry||0; par.add(g); vestir(g,cfg.semilla,i,cfg.ambiente,o); return g; }); }
  window.SENDA_POBLACION={poblar,vestir,ficha,AMB};
})();
