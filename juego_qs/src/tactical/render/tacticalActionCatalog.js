// Catálogo de acciones legales -- Production Integration Phase 6B
// (docs/TACTICAL_PRODUCTION_PHASE6_AUDIT.md §3.3/§5).
//
// Hoy NO existe en el motor una función que calcule "qué acciones son
// legales ahora mismo" -- el panel Phaser actual solo tiene un
// atenuado GLOBAL ("¿es mi turno?") y cada botón descubre su propia
// legalidad al pulsarlo, llamando a validateIntent() y solo logueando
// el rechazo. Este módulo cierra ese hueco SIN reimplementar ninguna
// regla: construye, por cada tipo de acción que el motor ya soporta,
// un intent candidato y consulta validateIntent() (función pura, sin
// efectos secundarios, ya verificado en fases anteriores) en modo
// consulta -- nunca decide legalidad por sí mismo.
//
// Familias (PROPUESTA_UI_TACTICA_RESPONSIVE_PREDATOR.md §3): la
// pertenencia se fija aquí por USO concreto de la acción, no por el
// nombre de una Habilidad -- "Ofensivas" (dañar), "Tácticas"
// (posición/utilidad/preparación, aunque internamente sea `mixed`),
// "Defensivas" (esquiva/protección). `terminar` queda fuera de las
// tres familias a propósito (§5: "acción contextual" como acceso
// rápido, no forma parte del selector de familias).
import R, { EQUIPO, TALLER } from "../../rules/reglasComun.js";
export const ALCANCE_REGISTRO = R.REGISTRO.alcance + 0.6;
import {
  penalizadorOscuridad, penalizadorPorNivel, nivelHeridaDe, movementRemaining, cambiarArma as accionCambiarArmaLegal, validateIntent, modificadorCadencia
} from "../bridge/qsRulesBridge.js";
import { efectoRunasActor, iluminadoPorRuna, toQsActor, toQsAttackIntent, armaActivaDe, municionArmaActivaDe } from "../bridge/qsDataAdapter.js";
import { calcularVistaPreviaDisparo } from "./tacticalAimPreview.js";

export const FAMILIA = Object.freeze({
  OFENSIVAS: "ofensivas",
  TACTICAS: "tacticas",
  DEFENSIVAS: "defensivas",
  CONTEXTUAL: "contextual" // fuera de las tres familias -- ver nota arriba
});

function evaluarObjetivoAtaque(atacanteConfig, objetivoConfig, activation, adapter, actorId, targetId, cc, bonusRafaga, asalto, iluminacion, iluminado) {
  const dificultad = penalizadorOscuridad({ iluminacion, iluminado, conEquipo: !cc && armaActivaDe(atacanteConfig)?.nocturno }) + penalizadorPorNivel(nivelHeridaDe(atacanteConfig), efectoRunasActor(atacanteConfig, "puesto", asalto).aguante);
  const qsActor = toQsActor(atacanteConfig);
  const spatialContext = cc ? null : adapter.getCover(actorId, targetId);
  const intentBase = toQsAttackIntent(atacanteConfig, objetivoConfig, { cc });
  const claveEstado = cc ? "cc" : (atacanteConfig.armaActiva ?? "primaria");
  const estadoArma = atacanteConfig.armaEstado?.[claveEstado] ?? { jammed: false, broken: false };
  intentBase.armaJammed = estadoArma.jammed;
  intentBase.armaBroken = estadoArma.broken;
  if (cc && objetivoConfig.exitosDefensaPendiente) intentBase.exitosDefensa = objetivoConfig.exitosDefensaPendiente;
  const validacion = validateIntent(qsActor, intentBase, activation, spatialContext);
  return {
    targetId,
    nombre: objetivoConfig.nombre,
    valid: validacion.valid,
    reasons: validacion.reasons,
    cover: spatialContext?.level ?? null,
    canAttack: spatialContext?.canAttack ?? true,
    coverSource: spatialContext?.source ?? null,
    distance: Number(adapter.getDistance(actorId, targetId).toFixed(1)),
    baseHitChance: cc ? null : calcularVistaPreviaDisparo({ atacante: atacanteConfig, objetivo: objetivoConfig, asalto, dificultad }),
    hitChance: cc ? null : calcularVistaPreviaDisparo({ atacante: atacanteConfig, objetivo: objetivoConfig, spatialContext, asalto, dificultad }),
    burstHitChance: cc ? null : calcularVistaPreviaDisparo({ atacante: atacanteConfig, objetivo: objetivoConfig, spatialContext, cadenciaBonus: bonusRafaga, asalto, dificultad })
  };
}

// Agrega la legalidad de un ataque sobre TODOS los objetivos vivos
// disponibles: legal si existe al menos un objetivo válido; si
// ninguno lo es, el motivo mostrado es el del primer objetivo
// evaluado (consistente, no arbitrario -- mismo orden que session.enemies/party).
function evaluarAtaque(session, adapter, actorId, actorConfig, activation, objetivosPosibles, cc, bonusRafaga) {
  const evaluaciones = objetivosPosibles.map(t => evaluarObjetivoAtaque(actorConfig, session.configDe(t.id), activation, adapter, actorId, t.id, cc, bonusRafaga, session.round, session.iluminacion, !!session.iluminacion && iluminadoPorRuna(session, adapter, t.id)));
  const objetivoValido = evaluaciones.find(e => e.valid);
  if (objetivoValido) return { legal: true, reasons: [], objetivosValidos: evaluaciones.filter(e => e.valid).map(e => e.targetId), objetivos: evaluaciones };
  const motivo = evaluaciones[0]?.reasons ?? ["NO_TARGETS"];
  return { legal: false, reasons: evaluaciones.length ? motivo : ["NO_TARGETS_AVAILABLE"], objetivosValidos: [], objetivos: evaluaciones };
}

/**
 * Construye el catálogo de acciones legales/ilegales-con-motivo para el
 * actor activo. Puramente derivado de datos existentes -- no muta
 * `session`/`activation` en ningún caso (validateIntent() es de solo
 * lectura, confirmado en fases previas).
 *
 * @returns {{familias: object, contextuales: Array}} estructura plana
 *   serializable: cada acción es {id, label, familia, legal, reasons}.
 */
export function construirCatalogoAcciones({ session, adapter, actorId = session.currentActorId, cadenciaData = {} }) {
  if (!actorId) return { familias: { [FAMILIA.OFENSIVAS]: [], [FAMILIA.TACTICAS]: [], [FAMILIA.DEFENSIVAS]: [] }, contextuales: [] };

  const actor = session.configDe(actorId);
  const activation = session.activations.get(actorId);
  const qsActor = toQsActor(actor);
  const esParty = session.esParty(actorId);
  const objetivosVivos = (esParty ? session.vivos(session.enemies) : session.vivos(session.party)).map(o => ({ id: o.id }));

  const acciones = [];

  // Ofensivas
  const bonusRafaga = modificadorCadencia("rafaga", cadenciaData);
  const armaActiva = armaActivaDe(actor);
  const municionActiva = municionArmaActivaDe(actor);
  const disparar = armaActiva.noDisponible
    ? { legal: false, reasons: ["NO_RANGED_WEAPON"], objetivosValidos: [], objetivos: [] }
    : evaluarAtaque(session, adapter, actorId, actor, activation, objetivosVivos, false, bonusRafaga);
  const permiteRafaga = ["rafaga", "fuegoSostenido"].includes(armaActiva.cadenciaMax);
  const razonesApuntar = !TALLER.puedeApuntar(armaActiva) && !objetivosVivos.some(o => TALLER.puedeApuntar(armaActiva, adapter.getDistance(actorId, o.id))) ? ["NO_SIGHT_SYSTEM"]
    : activation.movementSpent > 0 ? ["AIM_REQUIRES_NO_PRIOR_MOVEMENT"]
      : !activation.mainActionAvailable ? ["MAIN_ACTION_SPENT"] : [];
  const razonesTiroCertero = actor.habilidadDisparoId !== "Distancia Media" || actor.habilidadDisparo < 75
    ? ["PRECISE_SHOT_BELOW_MINIMUM_SKILL"] : razonesApuntar;
  acciones.push({
    id: "disparar", label: "Disparar", familia: FAMILIA.OFENSIVAS, legal: disparar.legal,
    reasons: disparar.reasons, objetivosValidos: disparar.objetivosValidos, objetivos: disparar.objetivos,
    modosFuego: [
      { id: "tiroATiro", label: "Tiro", municion: 1, legal: municionActiva.cargador >= 1 },
      { id: "rafaga", label: "Ráfaga", municion: 3, legal: permiteRafaga && municionActiva.cargador >= 3, bonusExitos: bonusRafaga }
    ],
    modosPunteria: [
      { id: "normal", label: "Sin apuntar", legal: true, bonusDanio: 0 },
      { id: "apuntar", label: "Apuntar", legal: razonesApuntar.length === 0, bonusDanio: 1, reasons: razonesApuntar },
      { id: "tiroCertero", label: "Tiro certero", legal: razonesTiroCertero.length === 0, bonusDanio: 2, reasons: razonesTiroCertero }
    ],
    localizaciones: ["Cabeza", "Ojos", "Pecho", "Oídos", "Lengua/mandíbula", "Espalda", "Brazo derecho", "Brazo izquierdo", "Pierna derecha", "Pierna izquierda"]
  });

  const objetivosRepartidos = disparar.objetivosValidos.slice(0, 2);
  const habilidadRepartida = actor.habilidadDisparoId === "Distancia Media" ? actor.habilidadDisparo : 0;
  const repartoFuego = [Math.ceil(habilidadRepartida / 2), Math.floor(habilidadRepartida / 2)];
  const intentFuegoRepartido = {
    type: "SPREAD_FIRE", distanciaMedia: habilidadRepartida,
    targets: objetivosRepartidos.map((targetId, i) => ({ targetId, skillAllocation: repartoFuego[i], proyectiles: 1 }))
  };
  const validacionFuegoRepartido = objetivosRepartidos.length >= 2
    ? validateIntent(qsActor, intentFuegoRepartido, activation)
    : { valid: false, reasons: ["SPREAD_FIRE_NEEDS_MULTIPLE_TARGETS"] };
  acciones.push({
    id: "fuegoRepartido", label: "Fuego repartido", familia: FAMILIA.OFENSIVAS,
    legal: disparar.legal && validacionFuegoRepartido.valid,
    reasons: disparar.legal ? validacionFuegoRepartido.reasons : disparar.reasons,
    objetivosValidos: disparar.objetivosValidos, objetivos: disparar.objetivos,
    reparto: repartoFuego, proyectiles: [1, 1], objetivosRequeridos: 2
  });

  const cc = actor.armaCC?.noDisponible
    ? { legal: false, reasons: ["NO_MELEE_WEAPON"], objetivosValidos: [], objetivos: [] }
    : evaluarAtaque(session, adapter, actorId, actor, activation, objetivosVivos, true, 0);
  acciones.push({ id: "cc", label: "Cuerpo a cuerpo", familia: FAMILIA.OFENSIVAS, legal: cc.legal, reasons: cc.reasons, objetivosValidos: cc.objetivosValidos, objetivos: cc.objetivos });
  const repartoMultiple = [Math.ceil((actor.habilidadCC ?? 0) / 2), Math.floor((actor.habilidadCC ?? 0) / 2)];
  const validacionMultiple = validateIntent(qsActor, {
    type: "MULTI_ATTACK", habilidadTotal: actor.habilidadCC ?? 0,
    attacks: repartoMultiple.map(skillAllocation => ({ targetId: cc.objetivosValidos[0], skillAllocation }))
  }, activation);
  const multipleLegal = cc.legal && validacionMultiple.valid;
  acciones.push({
    id: "ataqueMultipleCC", label: "Ataque múltiple (2 golpes)", familia: FAMILIA.OFENSIVAS,
    legal: multipleLegal, reasons: cc.legal ? validacionMultiple.reasons : cc.reasons,
    objetivosValidos: cc.objetivosValidos, objetivos: cc.objetivos, reparto: repartoMultiple
  });

  // Tácticas
  const mover = validateIntent(qsActor, { type: "MOVE" }, activation);
  acciones.push({ id: "mover", label: "Mover", familia: FAMILIA.TACTICAS, legal: mover.valid && movementRemaining(activation) > 0, reasons: mover.valid ? (movementRemaining(activation) > 0 ? [] : ["NO_MOVEMENT_REMAINING"]) : mover.reasons });

  const recargar = validateIntent(qsActor, { type: "RELOAD" }, activation);
  acciones.push({ id: "recargar", label: "Recargar", familia: FAMILIA.TACTICAS, legal: recargar.valid, reasons: recargar.reasons });

  const claveArmaActiva = actor.armaActiva ?? "primaria";
  const estadoArmaActiva = actor.armaEstado?.[claveArmaActiva] ?? { jammed: false, broken: false };
  if (estadoArmaActiva.jammed && !estadoArmaActiva.broken) {
    const desencasquillar = validateIntent(qsActor, { type: "CLEAR_JAM", armaJammed: true }, activation);
    acciones.push({ id: "desencasquillar", label: "Desencasquillar", familia: FAMILIA.TACTICAS, legal: desencasquillar.valid, reasons: desencasquillar.reasons });
  }

  const puedeCambiarArma = accionCambiarArmaLegal(activation.minorActionAvailable) && !!actor.armaSecundaria;
  acciones.push({
    id: "cambiarArma", label: "Cambiar arma", familia: FAMILIA.TACTICAS, legal: puedeCambiarArma,
    reasons: puedeCambiarArma ? [] : (!actor.armaSecundaria ? ["NO_SECONDARY_WEAPON"] : ["MINOR_ACTION_SPENT"])
  });

  // Runas del equipo (CAP04c): se encienden con la acción menor y se pagan con PV o, si hay perlas con carga, con PD.
  const vida = Object.values(actor.vidaActual ?? {}).reduce((t, n) => t + n, 0);
  for (const r of (actor.runas ?? []).filter(x => !x.falta && (x.runa !== "luz" || session.iluminacion === "oscuridad_total"))) { // la Luz solo se ofrece a oscuras
    const sinMenor = activation.minorActionAvailable === false ? ["MINOR_ACTION_SPENT"] : [];
    const conPv = sinMenor.length ? sinMenor : r.pv >= vida ? ["RUNE_WOULD_KILL"] : [];
    acciones.push({ id: `runa|${r.id}|0`, label: `Encender ${r.nombre} (${r.pv} PV)`, familia: FAMILIA.TACTICAS, legal: !conPv.length, reasons: conPv });
    if ((actor.pdRunas ?? 0) >= r.pd) acciones.push({ id: `runa|${r.id}|${r.nivel}`, label: `Encender ${r.nombre} (${r.pd} PD)`, familia: FAMILIA.TACTICAS, legal: !sinMenor.length, reasons: sinMenor });
  }

  // Defensivas -- requieren habilidadEsquivar (guard P5/6, ver
  // docs/TACTICAL_PRODUCTION_PHASE5_AUDIT.md); si el actor no la tiene
  // (p.ej. ejecutores MORT) la acción es directamente ilegal, no
  // "desconocida" -- por eso NO se omite del catálogo (sigue visible,
  // deshabilitada, con motivo).
  const tieneEsquiva = typeof actor.habilidadEsquivar === "number";
  const defender = tieneEsquiva ? validateIntent(qsActor, { type: "DODGE_TOTAL", cc: true }, activation) : { valid: false, reasons: ["NO_DODGE_CAPABILITY"] };
  acciones.push({ id: "defender", label: "Defender", familia: FAMILIA.DEFENSIVAS, legal: defender.valid, reasons: defender.reasons });

  const esquivar = tieneEsquiva ? validateIntent(qsActor, { type: "EVASIVE_MOVEMENT" }, activation) : { valid: false, reasons: ["NO_DODGE_CAPABILITY"] };
  acciones.push({ id: "esquivar", label: "Movimiento evasivo", familia: FAMILIA.DEFENSIVAS, legal: esquivar.valid, reasons: esquivar.reasons });

  // Registrar a un caído (CAP02): acción completa, en contacto (el mismo 1,6 m de contacto que el CC de la IA: un metro
  // de alcance más el hueco entre fichas). Solo el grupo registra; el botín sale del reglamento común (botinDe).
  if (esParty) {
    const caidos = (session.enemies ?? []).filter(e => e.estadoDisponibilidad !== "disponible" && EQUIPO.botinDe(session.configDe(e.id)).length);
    const cerca = caidos.map(e => ({ id: e.id, nombre: session.configDe(e.id).nombre, distance: Number(adapter.getDistance(actorId, e.id).toFixed(1)) }))
      .filter(c => c.distance <= ALCANCE_REGISTRO);
    if (caidos.length) {
      const completa = activation.mainActionAvailable && activation.minorActionAvailable !== false && activation.movementSpent === 0;
      const reasons = !cerca.length ? ["SEARCH_TOO_FAR"] : !completa ? ["SEARCH_NEEDS_FULL_ACTION"] : [];
      acciones.push({ id: "registrar", label: "Registrar", familia: FAMILIA.TACTICAS, legal: !reasons.length, reasons, objetivos: cerca });
    }
  }

  const familias = { [FAMILIA.OFENSIVAS]: [], [FAMILIA.TACTICAS]: [], [FAMILIA.DEFENSIVAS]: [] };
  for (const a of acciones) familias[a.familia].push(a);

  const contextuales = [
    { id: "terminar", label: "Terminar actuación", familia: FAMILIA.CONTEXTUAL, legal: true, reasons: [] }
  ];

  return { familias, contextuales };
}
