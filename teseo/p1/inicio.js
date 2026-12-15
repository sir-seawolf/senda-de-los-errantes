import { cargarModulo, rutaDeManifiesto } from "./engine/moduleLoader.js";
import { cargarEscena, buscarInteraccion, ejecutarInteraccion } from "./engine/sceneEngine.js";
import { aislarSimulacion, iniciarPartida, state, obtenerJugador, cambiarEscena,
  hayPartidaGuardada, cargar, guardar } from "./gameState.js";
import { reloj, avanzar, programar } from "./engine/narrativeClock.js";

export async function iniciar(vista) {
  const casa = new URLSearchParams(location.search).get("zona")==="casa";
  let id = casa ? "arthur_apartamento" : "callejon";
  aislarSimulacion("p1_"+id);
  await cargarModulo("predator_n52","p1/modules/");
  document.title = "PREDATOR · Simulación experimental";
  const parking="aparcamiento_panoramico_piloto", piso="arthur_apartamento";
  const rutas=["callejon","decision","esconderse",parking,"rastrear_tarjeta","mapa_investigacion",piso,"decision_arthur","contacto_chafry"];
  const escenas=new Map((await Promise.all(rutas.map(cargarEscena))).map(s=>[s.id,s]));
  escenas.set("portal",{title:"Portal · Extrarradio",introText:"Siete lámparas aún funcionan. El papel amarillento se despega de la pared."});
  escenas.set("tercero",{title:"Tercer piso",introText:"El ascensor cruje al detenerse. Frente a la puerta hay un lector de tarjetas."});
  let escena = escenas.get(id);
  const llave=()=>obtenerJugador().inventario.includes("Tarjeta-llave electrónica");
  const chip=()=>obtenerJugador().inventario.includes("Chip CHAFRY CORP");
  const {pregenerados} = await (await fetch(rutaDeManifiesto("characters"))).json();
  const el = id => document.getElementById(id);
  const ocupado = () => !!document.querySelector(".roll-overlay");
  const titulo = texto => { el("room").querySelector("span").textContent=texto; };
  const textoPlano = html => new DOMParser().parseFromString(html,"text/html").body.textContent;
  const boton = (host,t,fn) => {
    const b = document.createElement("button");
    b.textContent=t;
    b.onclick=fn;
    host.append(b);
  };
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
    id=destino;
    escena=escenas.get(id);
    if(id===piso){
      state.flags.vigilados_por_chafry=true;
      programar(state,"identificar",16*60,"chafry_identifica");
      programar(state,"domicilio",20*60,"llegada_domicilio");
    }
    cambiarEscena(id);
    vista.entorno(id);
    anterior="";
    titulo("Experimental · "+obtenerJugador().base.nombre+" · "+escena.title);
    const intro=id==="rastrear_tarjeta" ? "La lluvia golpea el parabrisas. El lector portátil está encendido." : escena.introText;
    mensaje([previo,intro].filter(Boolean).join("\n\n"));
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
        c.text=state.flags.chafry_identifica?"La operadora os llama por vuestro nombre. La línea se corta.":"La operadora escucha y corta la comunicación.";
      }
    }
    let relato="";
    ejecutarInteraccion({escenaId:id,escena,interaccion,reanudable:true,
      onTexto:(t,a)=>{relato=t;mensaje(t,a?.base.nombre);},
      onCustom:c=>{
        if(interaccion.timeCostPulses && (c===interaccion.onSuccess || c===interaccion.onFailure))
          avanzar(state,0,interaccion.timeCostPulses);
        if(c.setFlags?.includes("vigilancia_chafry_consumida")) state.flags.chafry_identifica=true;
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
    if(id==="decision") accion("Esconderse",{choice:"esconder"});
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
    if(id==="decision_arthur"){
      if(chip() || state.flags.documentos_revisados) accion("Contactar con CHAFRY",{choice:"chafry"});
      if(llave() && !state.flags.direccion_arthur_localizada) ir("Consultar el lector","rastrear_tarjeta");
      if(llave() && state.flags.direccion_arthur_localizada) ir("Volver al edificio","portal");
    } else if(id!=="decision" && id!=="esconderse" && id!==parking) ir("Explorar otras líneas","decision_arthur");
    if(["portal","tercero","decision_arthur"].includes(id)) agregar("Esperar una hora",()=>{
      avanzar(state,60);guardar();mensaje("Ha transcurrido una hora.");
    });
    agregar("Dejar la investigación · guardar",()=>{guardar();location.reload();});
  }
  function acciones(cerca) {
    const bloqueado = !activo || transicion || ocupado() || vista.leyendo();
    vista.bloquear(bloqueado || id!=="callejon");
    if(bloqueado) { zona.style.display="none"; anterior=""; return; }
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
      boton(zona,verb+" · "+z.label,()=>{
        if(!activo || transicion || ocupado() || vista.leyendo() ||
           (id==="callejon" && vista.cerca()!==z.id) || buscarInteraccion(escena,trigger)!==interaccion) return;
        zona.style.display="none";
        anterior="";
        ejecutar(interaccion);
      });
    }
  }
  function fin(previo=""){
    activo=false;
    vista.bloquear(true);
    vista.narr("Fin de la prueba",textoPlano(previo)+" La siguiente escena queda fuera de esta simulación. Se conserva el destino.",[],
      [{t:"Volver al selector",pri:true,fn:()=>location.reload()}]);
  }
  function jugar(pj){
    if(pj){
      iniciarPartida(pregenerados,pj.id);
      cambiarEscena(id);
    } else if(!cargar() || !obtenerJugador()) {
      el("lobP").textContent="No se ha podido recuperar la simulación.";
      return;
    }
    panel.style.display="none";
    titulo("Experimental · "+obtenerJugador().base.nombre);
    id=state.escena;
    escena=escenas.get(id);
    if(!escena) return fin();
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
  el("breset").textContent="Selector";
  el("breset").onclick=()=>location.reload();
  titulo("Experimental · Simulación individual");
  el("lobH").textContent=escena.title;
  el("lobP").textContent=(casa?"Prueba aislada del apartamento. ":"Ruta experimental por Sigilo. Combate y persecución quedan fuera de esta prueba. ")+"Elegir personaje inicia una simulación sin efectos oficiales.";
  menu.replaceChildren();
  if(hayPartidaGuardada()) boton(menu,"Continuar",()=>jugar());
  for(const pj of pregenerados) boton(menu,pj.nombre,()=>{
    if(!hayPartidaGuardada() || confirm("¿Sustituir la simulación de esta escena?")) jugar(pj);
  });
  boton(menu,casa?"Probar callejón 3D":"Probar apartamento",()=>location.search=casa?"?zona=callejon":"?zona=casa");
  panel.style.display="block";
  el("load").remove();
  return ()=>acciones(vista.cerca());
}
