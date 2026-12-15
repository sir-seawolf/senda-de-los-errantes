import { cargarModulo, rutaDeManifiesto } from "./engine/moduleLoader.js";
import { cargarEscena, buscarInteraccion, ejecutarInteraccion } from "./engine/sceneEngine.js";
import { aislarSimulacion, iniciarPartida, state, obtenerJugador, cambiarEscena,
  hayPartidaGuardada, cargar, suscribirEscena } from "./gameState.js";

export async function iniciar(vista) {
  const casa = new URLSearchParams(location.search).get("zona")==="casa";
  const id = casa ? "arthur_apartamento" : "callejon";
  aislarSimulacion("p1_"+id);
  await cargarModulo("predator_n52","p1/modules/");
  document.title = "PREDATOR · Simulación experimental";
  const escena = await cargarEscena(id);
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
  function ejecutar(interaccion) {
    if(!casa) state.progresoEscenas[id]={posicion:vista.posicion()};
    ejecutarInteraccion({escenaId:id,escena,interaccion,reanudable:true,
      onTexto:(t,a)=>mensaje(t,a?.base.nombre),
      onCustom:c=>{transicion=!!c.transition;}
    });
  }
  function acciones(cerca) {
    const bloqueado = !activo || transicion || ocupado() || vista.leyendo();
    vista.bloquear(bloqueado || casa);
    if(bloqueado) { zona.style.display="none"; anterior=""; return; }
    const puntos = casa ? escena.zones : escena.zones.filter(z=>z.id===cerca);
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
           (!casa && vista.cerca()!==z.id) || buscarInteraccion(escena,trigger)!==interaccion) return;
        zona.style.display="none";
        anterior="";
        ejecutar(interaccion);
      });
    }
  }
  function fin(){
    activo=false;
    vista.bloquear(true);
    vista.narr("Fin de la prueba","La siguiente escena queda fuera de esta simulación.",[],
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
    if(state.escena!==id) return fin();
    if(!casa) vista.volver(state.progresoEscenas[id]?.posicion);
    suscribirEscena(fin);
    activo=true;
    if(state.tiradaPendiente){
      const accion=escena.interactions.find(i=>i.id===state.tiradaPendiente.id);
      if(!accion || state.tiradaPendiente.escenaId!==id) return fin();
      return ejecutar(accion);
    }
    mensaje(escena.introText || escena.title);
  }
  el("bpj").textContent="Mi memoria";
  el("bpj").onclick=()=>{
    if(!activo || ocupado() || transicion || vista.leyendo()) return;
    const yo=obtenerJugador();
    mensaje([...(yo.memoria||[]).flatMap(m=>m.pistas),"Inventario · "+yo.inventario.join(", ")].join("\n"),yo.base.nombre);
  };
  el("breset").textContent="Selector";
  el("breset").onclick=()=>location.reload();
  titulo("Experimental · Simulación individual");
  el("lobH").textContent=escena.title;
  el("lobP").textContent="Pruebas independientes. Elegir un personaje inicia una nueva simulación en esta escena. Sin efectos en partidas oficiales.";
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
