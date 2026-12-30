// Motor genérico de escenas data-driven. Ver docs/SCENE_SCHEMA.md para el
// esquema completo de los JSON que consume. Este módulo NO conoce ninguna escena
// por nombre — todo lo que hace depende de lo que el JSON describe. Los
// renderers (src/engine/renderers/*) solo se ocupan de layout por `type`.
import {
  state, obtenerMiembro, obtenerJugador, esJugador, miembrosDisponibles, miembrosDelGrupo, grupoSabe,
  establecerFlag, tieneFlag, descubrirObjeto, descubrirPista, actualizar, registrarAcontecimiento,
  nivelHeridaDe, penalizadorCargaDe, cambiarEscena, registrarDecision, registrarMejora
} from "../gameState.js";
import { mostrarTirada } from "../ui/rollDisplay.js";
import { rollD100, interpretarTirada } from "../rules/dice.js";
import { penalizadorPorNivel } from "../rules/woundPenalty.js";
import { aplicarProgreso } from "../rules/progression.js";
import { recuperarNatural, aprendizajeColectivo } from "../rules/recovery.js";
import { elegirEjecutor } from "../ui/delegation.js";
import { elegirAyudantes } from "../ui/helpSelector.js";
import { agregarResultadosColaborativos } from "../rules/helping.js";
import { rutaDeManifiesto, moduloIdActivo } from "./moduleLoader.js";
import { sembrar, cumpleRequisitosPnj, aplicarConsecuenciasPnj } from "./npcKnowledge.js";
import { valorDeHabilidad } from "../rules/skills.js";
import { programar, avanzar } from "./narrativeClock.js";

// Caché de escenas por módulo — dos módulos distintos pueden usar el mismo id
// de escena sin colisionar entre sí.
const cacheEscenas = new Map();

export async function cargarEscena(id) {
  const moduloId = moduloIdActivo();
  const clave = `${moduloId}:${id}`;
  if (cacheEscenas.has(clave)) return cacheEscenas.get(clave);
  const res = await fetch(`${rutaDeManifiesto("scenes")}${id}.json`);
  if (!res.ok) throw new Error(`Escena no encontrada: ${id} (módulo ${moduloId})`);
  const data = await res.json();
  cacheEscenas.set(clave, data);
  return data;
}

// Perfiles de PNJ del módulo (paths.npcs en module.json): datos fijos y saber
// inicial. La escena declara `npcs: ["id"]`; su estado vivo se siembra una
// sola vez en state.pnj y viaja con el guardado.
const cachePerfiles = new Map();

export async function cargarPerfilPnj(id) {
  const clave = `${moduloIdActivo()}:${id}`;
  if (cachePerfiles.has(clave)) return cachePerfiles.get(clave);
  const res = await fetch(`${rutaDeManifiesto("npcs")}${id}.json`);
  if (!res.ok) throw new Error(`PNJ no encontrado: ${id} (módulo ${moduloIdActivo()})`);
  const perfil = await res.json();
  cachePerfiles.set(clave, perfil);
  return perfil;
}

export async function prepararPnjEscena(escena) {
  const perfiles = {};
  for (const id of escena.npcs ?? []) {
    perfiles[id] = await cargarPerfilPnj(id);
    sembrar(state, perfiles[id]);
  }
  return perfiles;
}

export function cumpleRequisitos(interaccion) {
  for (const { actor, id } of interaccion.requiresKnowledge || []) {
    // "party": basta con que lo sepa un miembro del grupo que sigue en la partida.
    const sabe = actor === "party"
      ? grupoSabe(id)
      : obtenerMiembro(actor)?.conocimientos?.includes(id);
    if (!sabe) return false;
  }
  if (!cumpleRequisitosPnj(state, interaccion)) return false;
  const req = interaccion.requiresFlags || [];
  const block = interaccion.blockedByFlags || [];
  if (!req.every(f => tieneFlag(f))) return false;
  if (block.some(f => tieneFlag(f))) return false;
  return true;
}

// Busca, en orden, la primera interacción cuyo trigger coincide y cuyos
// requisitos de flags se cumplen. Así una misma pareja verbo+zona puede tener
// varias versiones (primera vez / ya hecho / bloqueado) sin ninguna condicional
// en JS — el orden del array actúa como prioridad.
export function buscarInteraccion(escena, trigger) {
  return (escena.interactions || []).find(i =>
    triggerCoincide(i.trigger, trigger) && cumpleRequisitos(i)
  ) || null;
}

function triggerCoincide(a, b) {
  if (!a || !b) return false;
  const clavesA = Object.keys(a);
  const clavesB = Object.keys(b);
  if (clavesA.length !== clavesB.length) return false;
  return clavesA.every(k => a[k] === b[k]);
}

function resolverListaEjecutores(spec, escena) {
  if (spec === "party") return escena.availableParty || ["player"];
  if (Array.isArray(spec)) return spec;
  return ["player"]; // por defecto, solo el jugador
}

// Algunas acciones representan un intento material que no puede repetirse
// indefinidamente (forzar una cerradura, descifrar un chip...). La clave vive
// en el guardado genérico como flag y combina escena, interacción y actor: el
// contenido decide cuándo usar la regla mediante `oncePerActor`, mientras el
// motor evita que cada renderer tenga que reinventarla.
export function claveIntentoActor(escenaId, interaccionId, actorId) {
  return `intento:${escenaId}:${interaccionId}:${actorId}`;
}

export function actorYaIntento(escenaId, interaccionId, actorId) {
  return tieneFlag(claveIntentoActor(escenaId, interaccionId, actorId));
}

// Valor con que tira un actor (rules/skills.js): especialidad, entrada
// compuesta de la tarjeta, alternativa de la escena o general de su rama.
// `anyOf`: la escena admite varias habilidades («Alerta o Buscar
// información»); se usa la mejor del actor. `combined`: tirada combinada del
// Quickstart, media de las dos (redondeo arriba) + `synergy` declarada por la
// escena; no genera progresión porque no hay una sola habilidad usada.
// `specialtyContext`: la escena declara qué especialización de una tarjeta es
// pertinente para una habilidad en ESA acción ({"Seguridad": ["Ciber-Seguridad"]}
// en la tarjeta-llave electrónica). No es una equivalencia global: solo se usa
// si el actor tiene esa especialización propia y le da más que la habilidad.
function valorEnContexto(h, nombre, roll, alternativa = null) {
  const base = valorDeHabilidad(h, nombre, alternativa);
  for (const esp of roll.specialtyContext?.[nombre] ?? []) {
    const v = valorDeHabilidad(h, esp);
    if (v.desde === undefined && v.valor > base.valor) return v;
  }
  return base;
}

function valorHabilidad(actorRuntime, roll) {
  const h = actorRuntime.habilidades;
  if (roll.combined) {
    const partes = roll.combined.map(n => valorEnContexto(h, n, roll));
    const valor = Math.ceil(partes.reduce((t, p) => t + p.valor, 0) / partes.length) + (roll.synergy || 0);
    return { skillId: null, etiqueta: roll.combined.join(" + "), valor, combinada: true };
  }
  const candidatas = [roll.skill, ...(roll.anyOf || [])].map(n => valorEnContexto(h, n, roll, roll.fallbackSkill));
  return candidatas.reduce((mejor, c) => c.valor > mejor.valor ? c : mejor);
}

// `onCustom` deja que un renderer concreto (p.ej. la persecución 2.5D) interprete
// campos de consecuencia que no son genéricos de todas las escenas (como
// `pursuerPauseTicks`), sin que el motor central tenga que conocerlos.
export function aplicarConsecuencias(consecuencia, actorId, { onTexto, onCustom, escena } = {}) {
  if (!consecuencia) return;
  const actor = obtenerMiembro(actorId);

  if (actor && consecuencia.learn) {
    actor.conocimientos = [...new Set([...(actor.conocimientos ?? []), ...consecuencia.learn])];
    actor.memoria ||= [];
    for (const id of consecuencia.learn) {
      if (!actor.memoria.some(m => m.id === id)) {
        actor.memoria.push({id, escena: state.escena, pistas: [...(consecuencia.discoverClues ?? [])]});
      }
    }
  }
  (consecuencia.setFlags || []).forEach(f => establecerFlag(f, true));
  (consecuencia.clearFlags || []).forEach(f => establecerFlag(f, false));
  (consecuencia.discoverClues || []).forEach(descubrirPista);
  (consecuencia.discoverObjects || []).forEach(descubrirObjeto);
  // Todo objeto que entra o sale queda acreditado (registrarAcontecimiento):
  // la fiscalización del guardado reconcilia el inventario con el catálogo.
  const adquirir = (m, items) => {
    m.inventario.push(...items);
    for (const item of items) registrarAcontecimiento("equipo", { actorId: m.baseId, accion: "adquiere", item });
  };
  if (consecuencia.inventoryAdd && actor) adquirir(actor, consecuencia.inventoryAdd);
  // `inventoryAddEach`: un objeto para cada miembro del grupo (los trajes estancos).
  if (consecuencia.inventoryAddEach)
    for (const m of miembrosDelGrupo(escena?.availableParty ?? ["player"])) adquirir(m, consecuencia.inventoryAddEach);
  if (consecuencia.inventoryRemove && actor) {
    // Se retira cada instancia junto con sus datos paralelos (referencia,
    // estado, instancia), para que el resto del equipo no herede los ajenos.
    const retirados = new Set(consecuencia.inventoryRemove);
    for (let i = actor.inventario.length - 1; i >= 0; i--) {
      const item = actor.inventario[i];
      if (!retirados.has(item)) continue;
      for (const lista of [actor.inventario, actor.inventarioRefs, actor.equipoEstados, actor.inventarioInstancias])
        if (Array.isArray(lista) && lista.length > i) lista.splice(i, 1);
      registrarAcontecimiento("equipo", { actorId: actor.baseId, accion: "pierde", item });
    }
  }
  // `adjustResourcesPerMember`: precio por persona (pasaje), por cada miembro
  // del grupo de la escena que siga vivo.
  const porPersona = consecuencia.adjustResourcesPerMember
    ? miembrosDelGrupo(escena?.availableParty ?? ["player"]).length : 0;
  // Quién paga o cobra: los presentes en la escena (la indicada o la vigente).
  // La fiscalización solo cuenta como fondos los créditos de quienes participan.
  const vigente = escena ?? cacheEscenas.get(`${moduloIdActivo()}:${state.escena}`);
  const presentes = () => miembrosDelGrupo(vigente?.availableParty ?? ["player"]).map(m => m.baseId);
  for (const [ajuste, factor] of [[consecuencia.adjustResources, 1], [consecuencia.adjustResourcesPerMember, porPersona]]) {
    if (!ajuste) continue;
    state.resources ||= {};
    for (const [id, delta] of Object.entries(ajuste)) {
      const cambio = Number(delta || 0) * factor;
      state.resources[id] = (Number(state.resources[id]) || 0) + cambio;
      if (cambio) registrarAcontecimiento("economia", { recurso: id, delta: cambio, motivo: consecuencia.registerDecision ?? null, participantes: presentes() });
    }
  }
  // Reloj narrativo desde los datos: `schedule` programa un plazo de la fuente
  // ({id, minutes, flag, effect}); `advanceMinutes` deja pasar un tiempo que la
  // fuente fija (esperar las 24 h de Pitágoras). Sin duraciones inventadas.
  for (const e of [].concat(consecuencia.schedule ?? [])) programar(state, e.id, e.minutes, e.flag, e.effect ?? null);
  if (consecuencia.advanceMinutes) avanzar(state, consecuencia.advanceMinutes);
  if (consecuencia.interlude) pasarTiempoMuerto(consecuencia.interlude, vigente);
  aplicarConsecuenciasPnj(state, consecuencia, actorId);
  if (consecuencia.registerDecision) registrarDecision(consecuencia.registerDecision);
  if (consecuencia.setFinalTipo) state.finalTipo = consecuencia.setFinalTipo;

  actualizar();

  const variante = consecuencia.ifKnown;
  const texto = variante && actor?.conocimientos?.includes(variante.id)
    ? variante.text : consecuencia.text;
  if (texto && onTexto) onTexto(texto, actor);
  if (onCustom) onCustom(consecuencia, actor);

  if (consecuencia.transition) {
    const delay = consecuencia.transitionDelay ?? 0;
    setTimeout(() => cambiarEscena(consecuencia.transition, {
      spawnId: consecuencia.transitionSpawnId ?? null
    }), delay);
  }
}

// Interludio: tiempo muerto entre aventuras (CAP04d §2), por semanas.
// Recuperación natural (CAP03, rules/recovery.js) para cada miembro vivo del
// grupo de la escena; quien estaba inconsciente y estabilizado despierta al
// recuperar PV. Coste de vida por persona y semana si el módulo lo declara
// (raciones + alojamiento, CAP05 §6: el módulo fija el alojamiento). Entrenamiento
// colectivo opcional por personaje ({habilidad, programa}). Los Puntos Épicos
// no se recuperan: el reglamento no lo prevé. Todo queda acreditado.
export function pasarTiempoMuerto({ semanas = 1, atencionMedica = false, costeVidaSemana = null, entrenamiento = {} } = {}, escena = null) {
  const grupo = miembrosDelGrupo(escena?.availableParty ?? ["player"]);
  for (const m of grupo) {
    m.vidaActual = recuperarNatural(m.vidaActual, m.base?.niveles, semanas * 168, atencionMedica);
    const pv = m.vidaActual.sano + m.vidaActual.herido + m.vidaActual.tullido;
    if (m.estadoDisponibilidad === "inconsciente" && pv > 0) m.estadoDisponibilidad = "disponible";
    const plan = entrenamiento[m.baseId] ?? (esJugador(m.baseId) ? entrenamiento.player : null);
    const valor = plan ? m.habilidades?.[plan.habilidad] : undefined;
    const repetido = plan && (state.mejoras ?? []).some(x => x.actorId === m.baseId && x.programa === plan.programa);
    if (!Number.isFinite(valor) || repetido) continue;
    const tirada = interpretarTirada({ tirada: rollD100(), habilidadEfectiva: valor });
    if (aprendizajeColectivo(tirada)) {
      m.habilidades[plan.habilidad] = valor + 1;
      registrarMejora(m.baseId, { skillId: plan.habilidad, anterior: valor, incremento: 1, motivo: "entrenamiento colectivo" }, { origen: "interludio", programa: plan.programa });
    }
    const normal = aplicarProgreso(m, plan.habilidad, tirada);
    if (normal) registrarMejora(m.baseId, normal, { origen: "interludio", programa: plan.programa });
  }
  if (costeVidaSemana) {
    const delta = -costeVidaSemana * semanas * grupo.length;
    state.resources ||= {};
    state.resources.pc = (Number(state.resources.pc) || 0) + delta;
    registrarAcontecimiento("economia", { recurso: "pc", delta, motivo: `coste de vida · ${semanas} semana(s)`, participantes: grupo.map(m => m.baseId) });
  }
  avanzar(state, semanas * 7 * 24 * 60);
  registrarDecision(`Interludio: ${semanas} semana(s) de tiempo muerto${atencionMedica ? " con atención médica" : ""}.`);
}

export function aplicarResultadoInteraccion(interaccion, actorId, resultado, callbacks) {
  if (!cumpleRequisitos(interaccion)) return;
  // `onFailureSevere`: fallo por 2 o más éxitos negativos, cuando la fuente
  // distingue dos grados de fallo (Quickstart, marcas del bloc de Arthur).
  const exitos = resultado.exitos ?? resultado.exitosTotal ?? 0;
  const grave = !resultado.exito && interaccion.onFailureSevere && exitos <= -2;
  aplicarConsecuencias(resultado.exito ? interaccion.onSuccess : grave ? interaccion.onFailureSevere : interaccion.onFailure, actorId, callbacks);
}

// Ejecuta una interacción ya encontrada: resuelve quién la hace (delegando si
// hay varios candidatos disponibles), tira si hace falta, y aplica consecuencias.
export function ejecutarInteraccion({ escenaId, escena, interaccion, onTexto, onCustom, reanudable = false }) {
  // La vista puede conservar una acción ya consumida antes de refrescarse.
  if (!cumpleRequisitos(interaccion)) return;
  if (reanudable && state.tiradaPendiente) {
    const p = state.tiradaPendiente;
    if (p.escenaId === escenaId && p.id === interaccion.id) {
      ejecutarTiradaColaborativa(p.participantes[0], p.participantes.slice(1));
    }
    return;
  }
  // `executors: "none"`: le ocurre al grupo, aunque nadie pueda actuar (captura).
  if (interaccion.executors === "none" && !interaccion.roll) {
    aplicarConsecuencias(interaccion.onAlways, "player", { onTexto, onCustom, escena });
    return;
  }
  const idsElegibles = resolverListaEjecutores(interaccion.executors, escena);
  const disponiblesBase = miembrosDisponibles(idsElegibles);
  const disponibles = interaccion.oncePerActor
    ? disponiblesBase.filter(m => !actorYaIntento(escenaId, interaccion.id, m.baseId))
    : disponiblesBase;

  if (disponibles.length === 0) {
    if (interaccion.oncePerActor && disponiblesBase.length > 0 && interaccion.onExhausted) {
      aplicarConsecuencias(interaccion.onExhausted, "player", { onTexto, onCustom, escena });
      return;
    }
    onTexto(interaccion.noExecutorText || (interaccion.oncePerActor
      ? "Nadie del grupo puede volver a intentar exactamente lo mismo."
      : "No hay nadie disponible para hacer esto ahora mismo."));
    return;
  }

  if (disponibles.length === 1) {
    continuarConActor(disponibles[0].baseId);
    return;
  }

  const opciones = disponibles.map(m => {
    const info = interaccion.roll ? valorHabilidad(m, interaccion.roll) : null;
    return {
      id: m.baseId,
      nombre: m.base.nombre,
      esJugador: esJugador(m.baseId),
      habilidadNombre: info ? (info.etiqueta || info.skillId) : "",
      habilidadValor: info ? info.valor : "",
      // Lo que tiene que igualar o quedar por debajo: el mismo cálculo que hace la tirada (ui/rollDisplay.js).
      objetivo: info ? info.valor + (interaccion.roll.difficulty ?? 0) + penalizadorPorNivel(nivelHeridaDe(m)) + (info.skillId ? penalizadorCargaDe(m.baseId, info.skillId) : 0) : null
    };
  });

  elegirEjecutor({
    titulo: interaccion.delegationTitle || interaccion.label || "¿Quién lo hace?",
    candidatos: opciones,
    onElegido: continuarConActor
  });

  function continuarConActor(actorId) {
    if (!cumpleRequisitos(interaccion)) return;
    const actor = obtenerMiembro(actorId);

    if (!interaccion.roll) {
      aplicarConsecuencias(interaccion.onAlways, actorId, { onTexto, onCustom, escena });
      return;
    }
    // CAP03. Solo la dificultad de la tarea, sin sumar heridas o puntos épicos.
    const dificultad = interaccion.roll.difficulty ?? 0;
    if (dificultad < -20) {
      onTexto?.("En estas condiciones la acción es imposible. Necesitas otro enfoque.", actor);
      return;
    }
    if (dificultad > 20) {
      aplicarConsecuencias(interaccion.onSuccess, actorId, { onTexto, onCustom, escena });
      return;
    }

    // Ayudar (SOURCE_OVERRIDE: MANUAL_CANON, ver docs/QS_RULE_MAP.md y
    // src/rules/helping.js): solo se ofrece si la interacción lo declara
    // explícitamente y hay más candidatos disponibles además del que tira.
    if (interaccion.roll.allowsHelp) {
      const otros = disponibles.filter(m => m.baseId !== actorId);
      if (otros.length > 0) {
        const opcionesAyuda = otros.map(m => {
          const info = valorHabilidad(m, interaccion.roll);
          return { id: m.baseId, nombre: m.base.nombre, habilidadNombre: info.etiqueta || info.skillId, habilidadValor: info.valor };
        });
        elegirAyudantes({
          titulo: `¿Alguien ayuda a ${actor.base.nombre}?`,
          primario: actor.base.nombre,
          candidatos: opcionesAyuda,
          onConfirmar: (idsAyudantes) => ejecutarTiradaColaborativa(actorId, idsAyudantes)
        });
        return;
      }
    }
    ejecutarTiradaColaborativa(actorId, []);
  }

  // participantes[0] siempre es quien "hace" la acción a efectos de
  // consecuencias (inventario, atribución); el resto son ayudantes cuyos
  // éxitos (o fallos) se suman al total, tal como indica la regla real.
  function ejecutarTiradaColaborativa(actorId, idsAyudantes) {
    if (!cumpleRequisitos(interaccion)) return;
    const participantes = [actorId, ...idsAyudantes];
    const pendiente = reanudable ? (state.tiradaPendiente ??= {
      escenaId, id: interaccion.id, participantes, resultados: []
    }) : null;
    const resultados = pendiente?.resultados ?? [];

    if (interaccion.oncePerActor) {
      participantes.forEach(id => establecerFlag(claveIntentoActor(escenaId, interaccion.id, id), true));
      actualizar();
    }

    rodarSiguiente(resultados.length);

    function rodarSiguiente(i) {
      if (i >= participantes.length) return finalizar();
      const pid = participantes[i];
      const pActor = obtenerMiembro(pid);
      const { skillId, valor } = valorHabilidad(pActor, interaccion.roll);
      if (pendiente) {
        pendiente.dado ??= rollD100();
        actualizar();
      }
      mostrarTirada({
        pendiente,
        actorId: pid,
        etiquetaHabilidad: (i === 0 ? "" : "Ayudando — ") + (interaccion.roll.label || skillId),
        skillId,
        habilidadBase: valor,
        dificultad: interaccion.roll.difficulty ?? 0,
        dificultadTexto: interaccion.roll.difficultyLabel ?? "Normal",
        escenaId,
        onResuelto: (resultado) => {
          if (!pendiente) resultados.push(resultado);
          rodarSiguiente(i + 1);
        }
      });
    }

    function finalizar() {
      if (!cumpleRequisitos(interaccion)) return;
      if (pendiente) delete state.tiradaPendiente;
      if (resultados.length === 1) {
        aplicarResultadoInteraccion(interaccion, actorId, resultados[0], { onTexto, onCustom, escena });
        return;
      }
      const agregado = agregarResultadosColaborativos(resultados);
      const nombres = participantes.map(id => obtenerMiembro(id).base.nombre);
      if (onTexto) {
        onTexto(`Tirada colaborativa de ${nombres.join(", ")}: ${agregado.exitosTotal} éxito${agregado.exitosTotal === 1 ? "" : "s"} en total.`);
      }
      aplicarResultadoInteraccion(interaccion, actorId, agregado, { onTexto, onCustom, escena });
    }
  }
}

export { obtenerJugador, obtenerMiembro, esJugador, valorHabilidad };
