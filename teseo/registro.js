/* registro.js — registro único del juego: mundos y destinos, capítulos de las Crónicas del Hacedor y aventuras de rol.
   Lo leen el launcher (index.html), el lanzador de viajes (viajes.html), el panel de aventura de cada escenario
   (SENDA_CAPITULOS) y el aerobús de Oasis. Un cambio aquí se ve en todos los accesos. Cárguese con <script> antes del script de la página.
   Además anota el último escenario visitado para «Continuar» (localStorage 'sendaUltimo'). */
(function(){
  const R={
 "mundos": [
  {
   "id": "teseo",
   "nombre": "El Teseo",
   "epoca": "hoy",
   "texto": "La nave del Hacedor: el presente desde el que escribe el blog. Exploración a bordo, simulaciones y entrenamiento.",
   "destinos": [
    {
     "id": "a_bordo",
     "tipo": "zona",
     "nombre": "A bordo del Teseo",
     "url": "nave.html?zona=comedor",
     "estado": "disponible",
     "texto": "Recorre las cubiertas, el comedor, el puente y el hangar."
    },
    {
     "id": "simulaciones",
     "tipo": "zona",
     "nombre": "Simulaciones",
     "url": "nave.html?zona=hangar",
     "estado": "disponible",
     "texto": "Steelfang atracado en EP-7: viaje simulado, sin efectos oficiales."
    },
    {
     "id": "entrenamiento",
     "tipo": "zona",
     "nombre": "Entrenamiento",
     "url": "nave.html?zona=entrenamiento",
     "estado": "disponible",
     "texto": "Simulación voluntaria contra drones y Arcanitas."
    }
   ]
  },
  {
   "id": "tierra",
   "nombre": "La Tierra",
   "epoca": "caps. 2–4",
   "texto": "Antes de la Senda: la casa de campo a las afueras de Cuenca, donde desapareció Luis y apareció el zippo.",
   "destinos": [
    {
     "id": "casa_campo",
     "tipo": "episodio",
     "nombre": "La casa de campo",
     "caps": "2, 3, 4",
     "url": "tierra.html",
     "estado": "disponible",
     "texto": "El dormitorio del dosel, el despacho de Luis con el portátil y el zippo de Alfa y Omega; los capítulos 2 a 4 como película."
    }
   ]
  },
  {
   "id": "oasis",
   "nombre": "Oasis",
   "epoca": "caps. 5–14",
   "texto": "Donde empezó todo: la jungla, la mansión de Totovía y la capital, Oasis.",
   "destinos": [
    {
     "id": "selva",
     "tipo": "episodio",
     "nombre": "La llegada: la selva y las falsas ruinas",
     "caps": "4",
     "url": "tierra.html#selva",
     "estado": "disponible",
     "texto": "Tras la desconexión: el templo de imitación que devora la selva, la tormenta en el tronco hueco y la calzada hasta la finca de Totovía."
    },
    {
     "id": "finca",
     "tipo": "zona",
     "nombre": "La finca de Totovía",
     "caps": "5, 6, 10, 11, 13, 14",
     "url": "finca.html",
     "estado": "disponible",
     "texto": "La mansión victoriana en el claro, la casita de servicio, el taller donde nació Becky y la cuadra de Orange y Flash."
    },
    {
     "id": "ruinas",
     "tipo": "zona",
     "nombre": "Antiguo Oasis: las ruinas y los búnkeres",
     "caps": "7",
     "url": "ruinas.html",
     "estado": "disponible",
     "texto": "Al oeste de la finca, por el sendero del bosque. De noche, entre federales: llena la mochila en su búnker sin que te vean."
    },
    {
     "id": "contenedores",
     "tipo": "zona",
     "nombre": "Oasis: el rescate y el taller del carnicero",
     "caps": "8, 9, 10",
     "url": "contenedores.html",
     "estado": "disponible",
     "texto": "Lluvia y neón en la capital. Dos episodios: el rescate de Miguel con runas de azúcar y el taller del carnicero, donde aparece Kais."
    },
    {
     "id": "cap09-taller",
     "tipo": "episodio",
     "nombre": "El taller del carnicero",
     "caps": "9",
     "url": "contenedores.html#taller",
     "estado": "disponible",
     "texto": "Bajo la autocaravana del vendedor, el taller del horror… y una droide a medio montar que te llama papá."
    },
    {
     "id": "torre",
     "tipo": "zona",
     "nombre": "Oasis: la zona de contenedores (la torre)",
     "caps": "11, 12, 13",
     "url": "torre.html",
     "estado": "disponible",
     "texto": "El suburbio vertical de contenedores apilados alrededor de la vieja torre de comunicaciones: vuestra casa, la caseta de Isthar y el taller donde nació el Teseo."
    },
    {
     "id": "asedio",
     "tipo": "episodio",
     "nombre": "El asedio de la torre",
     "caps": "12, 13",
     "url": "torre.html#asedio",
     "estado": "disponible",
     "texto": "Treinta y dos soldados abajo, vosotros cinco arriba. Unos cinco minutos para terminar el Teseo en la azotea: corta la escalera, aguanta con la vibroespada y despega mientras la torre se viene abajo."
    },
    {
     "id": "palacio",
     "tipo": "zona",
     "nombre": "El palacio flotante",
     "caps": "14",
     "url": "palacio.html",
     "estado": "disponible",
     "texto": "Sobre Central City: la gala, los pasillos de servicio y la custodia del palacio que flota encima de Oasis."
    },
    {
     "id": "central",
     "tipo": "zona",
     "nombre": "Central City",
     "url": "",
     "estado": "pronto",
     "texto": "El centro de Oasis, por encima de los arrabales: avenidas, aerobuses y torres de cristal."
    },
    {
     "id": "espaciopuerto",
     "tipo": "zona",
     "nombre": "El espaciopuerto",
     "url": "",
     "estado": "pronto",
     "texto": "Donde aterrizan las naves que llegan a Oasis."
    }
   ]
  },
  {
   "id": "ep9",
   "nombre": "EP-9",
   "epoca": "caps. 16–27",
   "texto": "Casi una ciudad flotante: un disco con una ciudad encima y otra colgando, dentro de un anillo de atraque.",
   "destinos": [
    {
     "id": "ep9_muelle",
     "tipo": "zona",
     "nombre": "El muelle C-12",
     "url": "ep9.html",
     "estado": "disponible",
     "texto": "Experimental. Atraque, recepción y servicio de fabricación. La nave que encuentres no la conoce nadie de antemano. El resto de la estación se ve, pero no se visita."
    }
   ]
  },
  {
   "id": "ep7",
   "nombre": "EP-7",
   "epoca": "caps. 32–47",
   "texto": "La vieja estación hospital, el colmillo vertical.",
   "destinos": [
    {
     "id": "ep7",
     "tipo": "zona",
     "nombre": "La estación EP-7",
     "caps": "32–47",
     "url": "ep7.html#llegada",
     "estado": "disponible",
     "texto": "Nueve niveles, el hangar donde atraca el Teseo y Becky."
    },
    {
     "id": "cap47-vuelo",
     "tipo": "episodio",
     "nombre": "Cap. 47 · Becky contra la fragata",
     "caps": "47",
     "url": "ep7.html#vuelo",
     "estado": "disponible",
     "texto": "Kais saca a Becky al espacio contra cuatro Steelfang."
    },
    {
     "id": "cap47-casco",
     "tipo": "episodio",
     "nombre": "Cap. 47 · La mecha sobre el casco",
     "caps": "47",
     "url": "ep7.html#casco",
     "estado": "disponible",
     "texto": "Juanda salta, abraza un Steelfang y lo estrella contra el casco."
    }
   ]
  },
  {
   "id": "rol",
   "nombre": "El juego de rol",
   "epoca": "",
   "texto": "Aventuras con reglas d100, con tu propia ficha.",
   "destinos": [
    {
     "id": "predator",
     "tipo": "juego",
     "nombre": "Predator N-5.2 · Las guerras secretas",
     "caps": "",
     "url": "p1.html?origen=portada",
     "estado": "disponible",
     "texto": "El módulo de ejemplo del Kit de Inicio."
    }
   ]
  }
 ],
 "capitulos": [
  {
   "n": 1,
   "titulo": "Encontrando el camino desde casa",
   "url": "capitulos/cap_01.json",
   "modo": "pelicula",
   "pagina": "nave.html",
   "lugar": "El Teseo"
  },
  {
   "n": 2,
   "titulo": "El Zippo I",
   "url": "capitulos/cap_02.json",
   "modo": "pelicula",
   "pagina": "tierra.html",
   "lugar": "La Tierra"
  },
  {
   "n": 3,
   "titulo": "El Zippo II",
   "url": "capitulos/cap_03.json",
   "modo": "pelicula",
   "pagina": "tierra.html",
   "lugar": "La Tierra"
  },
  {
   "n": 4,
   "titulo": "Sonríe, esto no es una broma",
   "url": "capitulos/cap_04.json",
   "modo": "pelicula",
   "pagina": "tierra.html",
   "lugar": "La Tierra · la selva"
  },
  {
   "n": 5,
   "titulo": "La mansión del bosque",
   "url": "capitulos/cap_05.json",
   "modo": "mixto",
   "pagina": "finca.html",
   "lugar": "Oasis · la finca"
  },
  {
   "n": 6,
   "titulo": "El regreso",
   "url": "capitulos/cap_06.json",
   "modo": "mixto",
   "pagina": "finca.html",
   "lugar": "Oasis · la finca"
  },
  {
   "n": 7,
   "titulo": "Ruinas y sombras",
   "url": "capitulos/cap_07.json",
   "modo": "mixto",
   "pagina": "finca.html",
   "lugar": "Oasis · la finca y las ruinas"
  },
  {
   "n": 8,
   "titulo": "El rescate",
   "url": "capitulos/cap_08.json",
   "modo": "mixto",
   "pagina": "contenedores.html",
   "lugar": "Oasis · los arrabales"
  },
  {
   "n": 9,
   "titulo": "El taller del carnicero",
   "url": "capitulos/cap_09.json",
   "modo": "mixto",
   "pagina": "contenedores.html",
   "lugar": "Oasis · los arrabales"
  },
  {
   "n": 10,
   "titulo": "Raíces en Oasis (I)",
   "url": "capitulos/cap_10.json",
   "modo": "mixto",
   "pagina": "finca.html",
   "lugar": "Oasis · la finca y el cuartel"
  },
  {
   "n": 11,
   "titulo": "Raíces en Oasis (II)",
   "url": "capitulos/cap_11.json",
   "modo": "mixto",
   "pagina": "torre.html",
   "lugar": "Oasis · la torre"
  },
  {
   "n": 12,
   "titulo": "El asedio (I)",
   "url": "capitulos/cap_12.json",
   "modo": "mixto",
   "pagina": "torre.html",
   "lugar": "Oasis · la torre"
  },
  {
   "n": 13,
   "titulo": "El asedio (II)",
   "url": "capitulos/cap_13.json",
   "modo": "mixto",
   "pagina": "torre.html",
   "lugar": "Oasis · la torre y la finca"
  },
  {
   "n": 14,
   "titulo": "Recepción en las nubes",
   "url": "capitulos/cap_14.json",
   "modo": "mixto",
   "pagina": "palacio.html",
   "lugar": "Oasis · el palacio y la finca"
  }
 ],
 "aventuras": [
  {
   "id": "predator1",
   "nombre": "PREDATOR I",
   "corto": "Aventura completa · tu personaje o un pregenerado, con compañeros",
   "texto": "Primera aventura del sistema de rol oficial, con tu personaje, uno pregenerado o uno nuevo. Experimental: sin efectos oficiales.",
   "url": "p1.html?origen=portada",
   "estado": "disponible"
  },
  {
   "id": "predator1.juntos",
   "nombre": "PREDATOR I · jugar juntos",
   "corto": "De 2 a 6 personas · primera escena",
   "texto": "La primera escena entre varias personas: quien abre la partida tira los dados y cada cual decide por su personaje.",
   "url": "predator.html",
   "estado": "disponible"
  },
  {
   "id": "predator1.2d",
   "nombre": "PREDATOR I · modo ligero 2D",
   "corto": "Sin 3D · conserva sus partidas guardadas",
   "texto": "La misma aventura sin escenario 3D, para equipos modestos. Sus partidas guardadas son las del modo 2D.",
   "url": "../juego_qs/index.html",
   "estado": "disponible"
  },
  {
   "id": "oficiales",
   "nombre": "Partidas oficiales",
   "corto": "Se abrirán tras la validación del autor",
   "texto": "Se abrirán tras la validación del autor.",
   "url": null,
   "estado": "cerrado"
  }
 ]
};
  const pag=()=>location.pathname.split('/').pop()||'index.html';
  R.capitulo=n=>R.capitulos.find(c=>c.n===+n)||null;
  R.destino=id=>{ for(const m of R.mundos) for(const d of m.destinos) if(d.id===id) return d; return null; };
  /* CONTINUIDAD. Son cuatro cosas distintas:
     visto (se llegó al final, viéndolo o jugándolo) · empezado (tiene hitos o es donde va la partida, pero no se ha terminado) ·
     punto (el tramo exacto en que se dejó un capítulo, 'sendaPunto') · último lugar visitado ('sendaUltimo').
     Partidas antiguas sin «vistos»: un capítulo con hitos se da por terminado solo si la partida ya va más allá. */
  const lee=k=>{ try{ return JSON.parse(localStorage.getItem(k)||'null'); }catch(e){ return null; } };
  R.progreso=()=>{ const S=lee('sendaPartida')||{}, V=new Set((Array.isArray(S.vistos)?S.vistos:[]).map(Number)), H=new Set((Array.isArray(S.hitos)?S.hitos:[]).map(x=>+(/^cap(\d+)_/.exec(x&&x.id||'')||[])[1]).filter(Boolean));
    const va=Math.max(1,S.capitulo|0,...H); H.forEach(n=>{ if(n<va) V.add(n); }); return {va,vistos:V,empezados:new Set([...H].filter(n=>!V.has(n)))}; };
  R.siguiente=()=>{ const P=R.progreso(), C=R.capitulos; return C.find(c=>c.n>=P.va&&!P.vistos.has(c.n))||C.find(c=>!P.vistos.has(c.n))||null; };
  /* direcciones de cuando la nave era index.html o experimental.html (guardados anteriores al 31/12/2026) */
  R.direccion=u=>{ u=String(u||''); const m=/^(?:\.\/)?(?:index|experimental)\.html(.*)$/.exec(u); return m?'nave.html'+m[1]:u; };
  R.ultimo=()=>{ const u=lee('sendaUltimo'); if(!u||!u.url) return null; u.url=R.direccion(u.url); const D=R.mundos.flatMap(m=>m.destinos), g=u.url.split(/[?#]/)[0], d=D.find(d=>d.url===u.url)||D.find(d=>d.url.split(/[?#]/)[0]===g); if(d) u.titulo=d.nombre; if(u.url==='nave.html?zona=comedor'&&R.sitio.leer()) u.url='nave.html?zona=retorno'; /* al sitio en que se dejó, no a la entrada */ return /^(viajes|acceso)\.html/.test(u.url)?null:u; };
  /* el punto en que se dejó un capítulo; retomar() vuelve a ese tramo con el mismo modo (película o jugado) */
  R.punto=()=>{ const p=lee('sendaPunto'); return p&&R.capitulo(p.n)&&p.url&&p.pagina?p:null; };
  R.retomar=p=>{ p=p||R.punto(); if(!p) return ''; try{ sessionStorage.setItem('sendaPeli',JSON.stringify({url:p.url,i:p.i|0,comoPeli:!!p.comoPeli,n:p.n})); }catch(e){} return R.direccion(p.pagina)+'#cap'+p.n+'@'+(p.i|0); };
  /* abrir un capítulo: la página de su escenario con #capN; modo 'peli' o 'jugar' salta la pregunta de pelicula.js */
  R.abrirCapitulo=(n,modo)=>{ const c=R.capitulo(n); if(!c) return; try{ if(modo) sessionStorage.setItem('sendaModo',modo); }catch(e){} location.href=c.pagina+'#cap'+c.n; };
  /* PRECARGA DE LO PREVISIBLE: con el escenario ya en marcha, trae a la caché los modelos y texturas del siguiente que toca por orden de capítulo.
     De uno en uno y con prioridad baja; no con ahorro de datos, red lenta, pestaña oculta ni sin service worker (sin él no quedaría guardado). Lista: precarga.json */
  R.siguientePagina=()=>{ const m=/^#cap(\d+)/.exec(location.hash), s=m?null:R.siguiente(), n=m?+m[1]:s?s.n:null; if(n==null) return null; const c=R.capitulos.find(q=>q.n>=n&&q.pagina!==pag()); return c?c.pagina:null; };
  R.precargar=async()=>{ const N=navigator, red=N.connection||{}; if(!N.serviceWorker||!N.serviceWorker.controller||!window.caches||red.saveData||/2g|3g/.test(red.effectiveType||'')) return 0; const P=R.siguientePagina(); if(!P) return 0; let n=0;
    try{ const L=(await (await fetch('precarga.json')).json())[P]||[]; for(const u of L){ while(document.hidden) await new Promise(r=>setTimeout(r,2000)); if(await caches.match(new URL(u,location.href).href)) continue; const r=await fetch(u,{priority:'low'}); if(r.ok){ await r.arrayBuffer(); n++; } await new Promise(r=>setTimeout(r,150)); } }catch(e){} return n; };
  addEventListener('load',()=>setTimeout(R.precargar,30000));
  window.SENDA_REGISTRO=R;
  /* lo que le pasa al mundo (daños, objetos movidos o rotos, lo que recuerda la gente, la colmena) se guarda por separado en cada modo: la exploración libre conserva sus claves de siempre;
     la aventura y cada campaña, las suyas. Se decide al entrar en la página: cambiar de modo a mitad de una visita vale desde la siguiente */
  const MODO=(()=>{ try{ const c=JSON.parse(sessionStorage.getItem('sendaCampana')||'null'); if(c&&c.campaignId&&!(c.expiresAt&&c.expiresAt<Date.now())) return '@campana.'+c.campaignId; return JSON.parse(localStorage.getItem('sendaPartida')||'{}').modo==='aventura'?'@aventura':''; }catch(e){ return ''; } })();
  window.SENDA_CLAVE=k=>k+MODO;
  /* PUNTO DE RETORNO A BORDO: dónde se dejó el Teseo, el mismo para el paseo libre y para la visita con visor o mando, y uno por partida.
     {zona, pos:[x,z], rot} y, si se salió desde la ficha de un objeto, cuál. Al entrar en una aventura cambia el modo: a la vuelta se acepta el que se dejó antes de entrar. */
  const RET='teseo.retorno.1', aBordo=v=>v&&v.zona&&Array.isArray(v.pos)&&v.pos.length===2&&v.pos.every(Number.isFinite)&&Number.isFinite(v.rot)?v:null;
  R.sitio={leer(){ const v=aBordo(lee(RET+MODO)); if(v||!MODO) return v; const b=aBordo(lee(RET)); return b&&/^(aventura|personajes)$/.test(b.modalidad)?b:null; },
    guardar(v){ const a=aBordo(lee(RET+MODO)), cerca=a&&a.zona===v.zona&&Math.hypot(a.pos[0]-v.pos[0],a.pos[1]-v.pos[1])<1;
      try{ localStorage.setItem(RET+MODO,JSON.stringify({v:1,origen:'nave',...(cerca?a:{}),...v,pos:v.pos.map(n=>+n.toFixed(2)),rot:+v.rot.toFixed(3)})); }catch(e){} }};
  if(!/^(index|experimental|viajes|acceso)\.html$/.test(pag())){ /* un escenario: es lo que retoma «Continuar»; el launcher no lo es */
    const anotar=()=>{ try{ const m=/^#cap(\d+)/.exec(location.hash); localStorage.setItem('sendaUltimo',JSON.stringify({url:pag()+location.search+(m?'':location.hash),titulo:(document.title||'').split('·')[0].trim(),t:Date.now()})); }catch(e){} };
    if(document.readyState==='loading') addEventListener('DOMContentLoaded',anotar); else anotar(); }
})();
