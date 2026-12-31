import { cargarModulo, rutaDeManifiesto, rutaAsset } from "./engine/moduleLoader.js";
import { cargarEscena, buscarInteraccion, ejecutarInteraccion } from "./engine/sceneEngine.js";
import { aislarSimulacion, iniciarPartida, state, obtenerJugador, cambiarEscena, grupoSabe, resolverAjeno,
  prepararDotacionFueraDePartida, resumenGuardado, estadoGuardado, cargar, guardar } from "./gameState.js";
import { reloj, avanzar } from "./engine/narrativeClock.js";
import { aprender, sabe } from "./engine/npcKnowledge.js";
import { programarVigilancia } from "../modules/predator_n52/p1_reloj.js";
import { suscribirEscena } from "./gameState.js";
import { montarPersecucion } from "./engine/renderers/raycast.js";
import { montarCombateTactico } from "./tactical/tacticalPhaserRenderer.js";
import { montarDialogo } from "./engine/renderers/dialogue.js";
import { montarCombate } from "./engine/renderers/combat.js";
import { resolverTratamientoFinal } from "./engine/renderers/ending.js";
// Biblioteca común con el QS (mismo origen): el personaje creado o importado allí también juega aquí.
import { listarPersonajesImportados } from "./data/characterVault.js";
import { conApariencia } from "./data/aparienciaStore.js";
import { figuraDe } from "./ui/personaje/figuraCache.js";
import { puedeIniciarAventura } from "./data/continuidad.js";
import { guardarDotacion } from "./data/dotacionStore.js";
import { manifiestoActivo } from "./engine/moduleLoader.js";
import { montarPreparacion } from "./ui/prepararPartida.js";

export async function iniciar(vista) {
  const casa = new URLSearchParams(location.search).get("zona")==="casa";
  let id = casa ? "arthur_apartamento" : "callejon";
  aislarSimulacion("p1_"+id);
  await cargarModulo("predator_n52","p1/modules/");
  document.title = "PREDATOR · Simulación experimental";
  const parking="aparcamiento_panoramico_piloto", piso="arthur_apartamento";
  // Acceso desde el Teseo: solo se lee su punto de retorno; los estados no se mezclan.
  if(new URLSearchParams(location.search).get("origen")==="teseo") try{sessionStorage.setItem("p1.origen","teseo");}catch{}
  const desdeTeseo=(()=>{try{return sessionStorage.getItem("p1.origen")==="teseo";}catch{return false;}})();
  function volverTeseo(){
    let r=null;
    try{r=JSON.parse(localStorage.getItem("teseo.retorno.1"));}catch{}
    location.href = r?.modalidad==="aventura" && r.origen==="nave" ? "nave.html?zona=retorno" : "index.html";
  }
  const rutas=["callejon","decision","esconderse","persecucion","combate_inicial","finales",parking,"rastrear_tarjeta","mapa_investigacion",piso,"decision_arthur","contacto_chafry","dialogo_cinthia",
    "pitagoras","drake_street","drake_street_trato","drake_street_combate",
    "almacenes","almacenes_dentro","almacenes_embarque","almacenes_captura","almacenes_combate"];
  const ALMACENES=["almacenes","almacenes_dentro","almacenes_embarque","almacenes_captura"];
  // Persecución, combate y conversaciones se montan con sus renderers del QS, sin resolvedor propio.
  const MOTORES={raycast:montarPersecucion,"tactical-phaser":montarCombateTactico,dialogue:montarDialogo,combat:montarCombate};
  // D09 · acciones contextuales del callejón. Los verbos siguen en el motor; aquí solo se elige
  // qué combinaciones tienen sentido y cómo se nombran: observar, manipular, moverse o habilidad.
  const CONTEXTO={
    cuerpo:{MIRAR:["Observar el cuerpo","obs"],COGER:["Registrar al hombre","man"]},
    salida:{MIRAR:["Asomarse a la calle","obs"],MOVERSE:["Salir del callejón","mov"]},
    cobertura:{MIRAR:["Examinar la cobertura","obs"]}
  };
  const escenas=new Map((await Promise.all(rutas.map(cargarEscena))).map(s=>[s.id,s]));
  escenas.set("portal",{title:"Portal · Extrarradio",introText:"Siete lámparas aún funcionan. El papel amarillento se despega de la pared."});
  escenas.set("tercero",{title:"Tercer piso",introText:"El ascensor cruje al detenerse. Frente a la puerta hay un lector de tarjetas."});
  let escena = escenas.get(id);
  const llave=()=>obtenerJugador().inventario.includes("Tarjeta-llave electrónica");
  const chip=()=>obtenerJugador().inventario.includes("Chip CHAFRY CORP");
  const {pregenerados} = await (await fetch(rutaDeManifiesto("characters"))).json();
  // Simulación: lee la biblioteca (ficha, aspecto y continuidad) pero aislarSimulacion impide escribir en ella.
  const candidatos = () => conApariencia([...pregenerados,
    ...listarPersonajesImportados().filter(p => puedeIniciarAventura(p) && !pregenerados.some(b => b.id === p.id))]);
  const el = id => document.getElementById(id);
  const ocupado = () => !!document.querySelector(".roll-overlay");
  const titulo = texto => { el("room").querySelector("span").textContent=texto; };
  const textoPlano = html => new DOMParser().parseFromString(html,"text/html").body.textContent;
  const boton = (host,t,fn) => {
    const b = document.createElement("button");
    b.textContent=t;
    b.onclick=fn;
    host.append(b);
    return b;
  };
  // Retrato: el de su figura 3D si se ha personalizado; si no, el del módulo.
  const retratoDe = pj => figuraDe(pj.id)?.retrato ?? (pj.retrato ? rutaAsset(pj.retrato) : null);
  const menu = el("pjs");
  const zona = el("acc");
  const panel = el("lobby");
  let activo=false, anterior="", transicion=false;
  const mensaje = (t,h=escena.title) => {
    zona.style.display="none";
    anterior="";
    vista.narr(h,textoPlano(t),[],[{t:"Seguir",pri:true,fn:vista.cerrar}]);
  };
  function entrar(destino, previo="") {
    if(!escenas.has(destino)) {
      cambiarEscena(destino);
      return fin(previo);
    }
    if(!casa && destino===piso && (!llave() || !state.flags.direccion_arthur_localizada)) return mensaje("Necesitas la llave y la dirección.");
    if(escenas.get(destino).type==="ending") return final(previo);
    id=destino;
    escena=escenas.get(id);
    if(MOTORES[escena.type]) return montar(previo);
    if(id===piso){
      state.flags.vigilados_por_chafry=true;
      programarVigilancia(state); // identificación (16 h) y domicilio (20 h), Quickstart
    }
    cambiarEscena(id);
    vista.entorno(id);
    anterior="";
    titulo("Experimental · "+obtenerJugador().base.nombre+" · "+escena.title);
    const intro=id==="rastrear_tarjeta" ? "La lluvia golpea el parabrisas. El lector portátil está encendido." : escena.introText;
    // D12 · en el callejón la entrada del módulo se reparte en el tiempo y en el espacio (texto original, frase a frase).
    if(id==="callejon" && !previo && !state.flags.p1_relato_callejon && vista.relato){
      state.flags.p1_relato_callejon=true;
      guardar();
      zona.style.display="none";
      return vista.relato(intro);
    }
    mensaje([previo,intro].filter(Boolean).join("\n\n"));
  }
  // Hojas de estilo del QS solo mientras hay una escena suya montada.
  const hojas=["./ui/theme.css","./ui/style.css"].map(r=>{
    const l=document.createElement("link");
    l.rel="stylesheet";l.href=new URL(r,import.meta.url).href;l.disabled=true;
    document.head.append(l);return l;
  });
  const capaCss=document.createElement("style");
  capaCss.textContent="#qsMotor{position:fixed;inset:0;z-index:30;overflow:auto;background:var(--shell-fondo,#0b1117)}body.qs-motor #acc,body.qs-motor #help,body.qs-motor #joy,body.qs-motor #lad{display:none!important}";
  document.head.append(capaCss);
  function estilosQS(on){ for(const l of hojas) l.disabled=!on; }
  // Monta la escena con el renderer del QS sobre la vista 3D. Al cambiar state.escena
  // (victoria, huida, captura, final) se desmonta y se sigue por la ruta de P1.
  function montar(previo){
    cambiarEscena(id);
    vista.entorno(id);
    vista.bloquear(true);
    zona.style.display="none";
    anterior="";
    titulo("Experimental · "+obtenerJugador().base.nombre+" · "+escena.title);
    estilosQS(true);
    const capa=document.createElement("div");
    capa.id="qsMotor";
    document.body.classList.add("qs-motor");
    document.body.append(capa);
    const propia=id;
    const salir=suscribirEscena(()=>{
      if(state.escena===propia) return;
      salir();
      capa.remove();
      document.body.classList.remove("qs-motor");
      estilosQS(false);
      entrar(state.escena);
    });
    const empezar=()=>MOTORES[escena.type](capa,propia).catch(e=>{
      salir();capa.remove();document.body.classList.remove("qs-motor");estilosQS(false);
      mensaje("No se ha podido cargar esta escena: "+(e?.message||e));
    });
    if(previo) vista.narr(escena.title,textoPlano(previo),[],[{t:"Seguir",pri:true,fn:()=>{vista.cerrar();empezar();}}]);
    else empezar();
  }
  // Finales del QS: los no definitivos continúan por su escena; en esta simulación
  // un final definitivo cierra la prueba sin tocar ninguna ficha oficial.
  function final(previo){
    const t=resolverTratamientoFinal(escenas.get("finales"),state.finalTipo);
    state.finalTipo=null;
    const texto=[previo,t.final.texto].filter(Boolean).join("\n\n");
    if(t.esDefinitivo || !t.final.continuacion || !escenas.has(t.final.continuacion)){
      cambiarEscena("finales");
      return fin(textoPlano(t.final.titulo+". "+texto));
    }
    guardar();
    entrar(t.final.continuacion,t.final.titulo+"\n\n"+texto);
  }
  function ejecutar(original) {
    if(id==="callejon") state.progresoEscenas[id]={posicion:vista.posicion()};
    // Las transiciones de P1 se confirman con el resultado, sin temporizadores de interfaz.
    const interaccion=structuredClone(original);
    const destinos=new Map();
    for(const k of ["onSuccess","onFailure","onAlways","onExhausted"]){
      const c=interaccion[k];
      if(!c) continue;
      if(c.transition){
        destinos.set(c,c.transition===piso?"portal":c.transition);
        delete c.transition;
      }
      if(id==="esconderse" && !llave() && k==="onSuccess") c.text="Los pasos se alejan hacia la calle principal.";
      if(id===parking && k==="onSuccess" && interaccion.timeCostPulses)
        c.text=c.text.split(". ")[0]+".";
      if(id==="contacto_chafry"){
        delete c.discoverClues;
        c.text=sabe(state,"chafry","grupo.identidad")?"La operadora os llama por vuestro nombre. La línea se corta.":"La operadora escucha y corta la comunicación.";
      }
    }
    let relato="";
    ejecutarInteraccion({escenaId:id,escena,interaccion,reanudable:true,
      onTexto:(t,a)=>{relato=t;mensaje(t,a?.base.nombre);},
      onCustom:c=>{
        if(interaccion.timeCostPulses && (c===interaccion.onSuccess || c===interaccion.onFailure))
          avanzar(state,0,interaccion.timeCostPulses);
        if(c.setFlags?.includes("vigilancia_chafry_consumida")){
          // El módulo: si contactan sin montárselo muy bien, CHAFRY los reconoce.
          state.flags.chafry_identifica=true;
          aprender(state,"chafry",{id:"grupo.identidad",via:"contacto_directo"});
        }
        guardar();
        if(destinos.has(c)) entrar(destinos.get(c),relato);
      }
    });
  }
  function opciones(){
    const agregar=(t,fn)=>boton(zona,t,()=>{
      if(!activo || ocupado() || vista.leyendo() || state.escena!==id) return;
      anterior="";
      fn();
    });
    const accion=(t,trigger)=>{
      const i=buscarInteraccion(escena,trigger);
      if(i) agregar(t,()=>ejecutar(i));
    };
    const ir=(t,d)=>agregar(t,()=>entrar(d));
    if(id==="decision"){
      accion("Huir",{choice:"huir"});
      accion("Luchar",{choice:"luchar"});
      accion("Esconderse",{choice:"esconder"});
    }
    if(id==="esconderse") accion(escena.actions[0].label,{action:"contener"});
    if(id===parking) for(const h of escena.hotspots)
      for(const a of h.actions) if(a.trigger) accion(h.label+" · "+a.label,{hotspot:a.trigger});
    if(id==="rastrear_tarjeta" && llave()) accion(escena.actions[0].label,{action:"rastrear"});
    if(id==="mapa_investigacion" && llave()) accion(escena.choices[0].label,{choice:"apartamento_arthur"});
    if(id==="portal") ir("Subir en ascensor","tercero");
    if(id==="tercero"){
      if(llave()) ir("Abrir con la tarjeta",piso);
      ir("Bajar al portal","portal");
    }
    if(id==="contacto_chafry") accion("Sondear a la operadora",{choice:"investigar"});
    if(id==="drake_street") for(const a of escena.actions) accion(a.label,{action:a.id});
    if(id==="drake_street_trato" || ALMACENES.includes(id)) for(const c of escena.choices) accion(c.label,{choice:c.id});
    if(id==="decision_arthur"){
      if(chip() || state.flags.documentos_revisados) accion("Contactar con CHAFRY",{choice:"chafry"});
      // Quickstart, Escena 2: el teléfono de Cinthia sale de las notas del bloc (Escena 3A).
      if(grupoSabe(k=>k.startsWith("arthur.bloc.")))
        accion("Visitar a Cinthia Mollis",{choice:"cinthia"});
      // Escena 3B: Pitágoras descifra el chip; el encargo pagado sigue abierto aunque el chip se venda.
      if(chip() || state.flags.pitagoras_encargo) accion("Buscar a Pitágoras",{choice:"pitagoras"});
      // Escena 3D: la cita de Drake Street sale del bloc y solo tiene sentido con el chip.
      if(chip() && grupoSabe(k=>k.startsWith("arthur.bloc.")))
        accion("Acudir a Drake Street",{choice:"drake"});
      // Escena 4: se llega por el pasaje de MORT o por lo averiguado (Pitágoras, Drake, combate).
      accion("Ir a los almacenes",{choice:"almacenes"});
      if(llave() && !state.flags.direccion_arthur_localizada) ir("Consultar el lector","rastrear_tarjeta");
      if(llave() && state.flags.direccion_arthur_localizada) ir("Volver al edificio","portal");
    } else if(!["decision","esconderse",parking,"drake_street_trato",...ALMACENES].includes(id) && !MOTORES[escena.type]) ir("Explorar otras líneas","decision_arthur");
    if(["portal","tercero","decision_arthur"].includes(id)) agregar("Esperar una hora",()=>{
      avanzar(state,60);guardar();mensaje("Ha transcurrido una hora.");
    });
    agregar("Dejar la investigación · guardar",()=>{guardar();location.reload();});
  }
  function acciones(cerca) {
    const bloqueado = !activo || transicion || ocupado() || vista.leyendo();
    vista.bloquear(bloqueado || id!=="callejon");
    if(bloqueado || MOTORES[escena.type]) { zona.style.display="none"; anterior=""; return; }
    if(!escena.zones){
      if(anterior!==id){anterior=id;zona.replaceChildren();zona.style.display="flex";opciones();}
      return;
    }
    const puntos = id===piso ? escena.zones : escena.zones.filter(z=>z.id===cerca);
    const clave = puntos.map(z=>z.id).join("|");
    if(clave===anterior) return;
    anterior=clave;
    zona.replaceChildren();
    zona.style.display=puntos.length?"flex":"none";
    for(const z of puntos) for(const verb of escena.verbs) {
      const trigger={verb,zone:z.id};
      const interaccion=buscarInteraccion(escena,trigger);
      if(!interaccion) continue;
      const ctx=id==="callejon" && CONTEXTO[z.id];
      if(ctx && !ctx[verb]) continue;
      const rotulo=ctx ? ctx[verb][0]+(interaccion.roll?" · "+[interaccion.roll.skill,interaccion.roll.orSkill].filter(Boolean).join(" o "):"") : verb+" · "+z.label;
      const b=boton(zona,rotulo,()=>{
        if(!activo || transicion || ocupado() || vista.leyendo() ||
           (id==="callejon" && vista.cerca()!==z.id) || buscarInteraccion(escena,trigger)!==interaccion) return;
        zona.style.display="none";
        anterior="";
        ejecutar(interaccion);
      });
      if(ctx) b.dataset.cat=interaccion.roll?"hab":ctx[verb][1];
    }
  }
  function fin(previo=""){
    activo=false;
    vista.bloquear(true);
    vista.narr("Fin de la prueba",textoPlano(previo)+" La siguiente escena queda fuera de esta simulación. Se conserva el destino.",[],
      [{t:"Volver al selector",pri:true,fn:()=>location.reload()},...(desdeTeseo?[{t:"Volver al Teseo",fn:volverTeseo}]:[])]);
  }
  function empezar(pjId,companeros){
    iniciarPartida(candidatos(),pjId,{companeros});
    cambiarEscena(id);
    const g=estadoGuardado();
    if(!g.ok) throw new Error(g.motivo || "el navegador no permite guardar");
    history.replaceState(null,"",location.pathname+(casa?"?zona=casa":"?zona=callejon"));
    abrir();
  }
  function continuar(){
    if(!cargar() || !obtenerJugador()) {
      el("lobP").textContent="No se ha podido recuperar la partida. Sigue guardada tal como estaba.";
      return;
    }
    if(state.grupo?.ajeno) return revisarAjeno();
    abrir();
  }
  // Guardados anteriores al 30/12: pudieron recibir dinero u objetos de fichas que no jugaban. Lo decide el jugador.
  function revisarAjeno(){
    const {saldo,objetos}=state.grupo.ajeno;
    el("lobH").textContent="Antes de seguir";
    el("lobP").textContent="Esta partida recibió cosas de personajes que no están en ella: "+
      [...saldo.map(s=>s.pc+" PC de "+s.nombre),...objetos.map(o=>o.item+" de "+o.nombre)].join("; ")+". Hay una copia de la partida original.";
    menu.replaceChildren();
    boton(menu,"Devolverlo y seguir",()=>{resolverAjeno(true);abrir();});
    boton(menu,"Conservarlo y seguir",()=>{resolverAjeno(false);abrir();});
  }
  function abrir(){
    panel.style.display="none";
    titulo("Experimental · "+obtenerJugador().base.nombre);
    id=state.escena;
    escena=escenas.get(id);
    if(!escena) return fin();
    if(MOTORES[escena.type]){ activo=true; return montar(); }
    if(escena.type==="ending"){ activo=true; return final(); }
    if(id==="callejon") vista.volver(state.progresoEscenas[id]?.posicion);
    vista.entorno(id);
    activo=true;
    if(state.tiradaPendiente){
      const accion=escena.interactions.find(i=>i.id===state.tiradaPendiente.id);
      if(!accion || state.tiradaPendiente.escenaId!==id) return fin();
      return ejecutar(accion);
    }
    entrar(id);
  }
  el("bpj").textContent="Mi memoria";
  el("bpj").onclick=()=>{
    if(!activo || ocupado() || transicion || vista.leyendo()) return;
    const yo=obtenerJugador();
    const r=reloj(state);
    mensaje([...(yo.memoria||[]).flatMap(m=>m.pistas),"Inventario · "+yo.inventario.join(", "),r.minutos+" min de ficción · "+r.pulsos+" pulsos de acción"].join("\n"),yo.base.nombre);
  };
  // Equipo del grupo durante la exploración: el inventario del QS, y desde él el taller (experimental).
  const beq=document.createElement("button"); beq.type="button"; beq.id="beq"; beq.textContent="Equipo"; el("bpj").after(beq);
  beq.onclick=()=>{
    if(!activo || ocupado() || transicion || vista.leyendo()) return;
    transicion=true; vista.bloquear(true); beq.blur();
    conEstilos(async()=>{
      const {mostrarGestorInventario}=await import("./ui/inventoryManager.js");
      await new Promise(fin=>mostrarGestorInventario(state.playerCharacterId,{onCerrar:fin}));
    }).catch(e=>mensaje("No se puede abrir el equipo: "+e.message)).finally(()=>{ transicion=false; if(activo) acciones(vista.cerca()); });
  };
  el("breset").textContent="Selector";
  el("breset").onclick=()=>location.reload();
  titulo("Experimental · PREDATOR I");
  // Aspecto y equipo son los del QS. El editor se abre desde el propio QS (mismo origen): allí están sus figuras.
  const conEstilos=async fn=>{ estilosQS(true); try{ await fn(); } finally{ estilosQS(false); } };
  const QS_WEB=new URL("../../../juego_qs/src/",import.meta.url);
  const consulta=new URLSearchParams(location.search), nuevo=consulta.get("pj"), g=resumenGuardado();
  montarPreparacion(menu,{
    config:manifiestoActivo().companeros, candidatos, retratoDe,
    titulo:(h,p)=>{ el("lobH").textContent=h; el("lobP").textContent=p; },
    guardado:g && {...g,lugar:escenas.get(g.escena)?.title ?? "en curso"},
    onContinuar:continuar, onEmpezar:empezar,
    preseleccion:nuevo, avisoCreado:nuevo && consulta.has("creado") ? "Guardado en tu biblioteca." : null,
    crear:()=>{ location.href="../ficha_v4.html?destino=predator"; },
    onAspecto:pj=>conEstilos(async()=>{ const {abrirEditorAspecto}=await import(new URL("ui/personaje/editorAspecto.js",QS_WEB).href); await abrirEditorAspecto(pj); }),
    onEquipo:pj=>conEstilos(async()=>{
      const {mostrarGestorInventario}=await import("./ui/inventoryManager.js");
      const gestion=prepararDotacionFueraDePartida(pj);
      await new Promise(fin=>mostrarGestorInventario(pj.id,{fueraDePartida:true,onCambio:()=>guardarDotacion(pj.id,gestion.miembro),onCerrar:()=>{gestion.terminar();fin();}}));
    }),
    extras:[{t:casa?"Probar callejón 3D":"Probar apartamento",fn:()=>location.search=casa?"?zona=callejon":"?zona=casa"},
      {t:"Jugar juntos · primera escena",fn:()=>{location.href="predator.html";}},{t:desdeTeseo?"Volver al Teseo":"Volver al inicio",fn:volverTeseo}]
  });
  panel.style.display="block";
  el("load").remove();
  return ()=>acciones(vista.cerca());
}
