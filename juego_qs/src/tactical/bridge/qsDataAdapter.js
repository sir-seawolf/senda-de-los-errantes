// Adaptador de datos mínimo (punto 18/19 del encargo SHARED_RULES_BRIDGE,
// ampliado para el Vertical Slice): convierte la forma de combatiente del
// prototipo táctico (src/config/predatorTactical.js, PROTOTYPE_DATA) a la
// forma que el Rules Engine real espera. Evita mantener dos esquemas de
// actor divergentes sin necesidad de tocar ningún dato productivo.

import { TALLER } from "../../rules/reglasComun.js";

// Runas encendidas que cuentan ahora: las del arma con que se ataca ("distancia", "cc") o las de lo que lleva puesto ("puesto").
// El efecto sale del reglamento común; aquí solo se mira cuáles siguen encendidas en este asalto.
export function efectoRunasActor(actorConfig, uso, asalto) {
  if (uso === "distancia" && actorConfig.armaActiva === "secundaria") return TALLER.efectoRunas([]);
  const encendidas = actorConfig.runasEncendidas ?? {};
  const efecto = TALLER.efectoRunas((actorConfig.runas ?? []).filter(r => r.usos.includes(uso) && (encendidas[r.id] ?? 0) >= asalto));
  return actorConfig.impetuAsalto === asalto ? { ...efecto, primerImpacto: 0 } : efecto;
}

// Blindaje rúnico del objetivo por localización: {Pecho: 1}. Solo el de las runas que siguen encendidas.
export const blindajeZonasDe = (objetivo, asalto) => efectoRunasActor(objetivo, "puesto", asalto).resistencia;

// ¿Le llega al blanco la luz de alguna runa encendida? Vale para los dos bandos: la luz también delata a quien la lleva.
export const iluminadoPorRuna = (session, adapter, targetId) => [...session.party, ...session.enemies].some(a => {
  const nivel = efectoRunasActor(session.configDe(a.id), "puesto", session.round).luz;
  return nivel > 0 && (a.id === targetId || adapter.getDistance(a.id, targetId) <= TALLER.radioRuna("luz", nivel));
});

// Arma actualmente empuñada (primaria/secundaria) -- CHANGE_WEAPON solo
// cambia `armaActiva`, nunca duplica el objeto arma.
export function armaActivaDe(actorConfig) {
  return actorConfig.armaActiva === "secundaria" && actorConfig.armaSecundaria
    ? actorConfig.armaSecundaria
    : actorConfig.armaPrimaria;
}

export function municionArmaActivaDe(actorConfig) {
  return actorConfig.municion[actorConfig.armaActiva] ?? actorConfig.municion.primaria;
}

// actor.municion.{cargador,reserva} -- forma runtime esperada por
// validateIntent()/resolveIntent() reales (ver
// JUEGO_QS/src/combat/rulesEngine.js). El cuerpo a cuerpo no consume
// munición (intent.cc=true) así que el valor exacto es irrelevante en ese
// camino, pero se rellena igualmente por consistencia de forma.
export function toQsActor(actorConfig) {
  const municion = municionArmaActivaDe(actorConfig);
  return {
    id: actorConfig.id,
    municion: { cargador: municion.cargador, reserva: municion.reserva }
  };
}

// Construye el `intent` ATTACK que resolveIntent() real espera.
// coberturaObjetivo se deja sin definir a propósito: el bridge
// (qsRulesBridge.js) la rellena leyendo el nivel del Spatial Adapter,
// nunca se calcula aquí (punto 23: no restar cobertura manualmente en
// Phaser). exitosDefensa se inyecta aparte por el caller (defensa activa
// CC del objetivo, si la declaró en su actuación anterior).
export function toQsAttackIntent(attackerConfig, targetConfig, { cc = false, modoFuego = "tiroATiro", cadenciaBonus = 0, asalto = 0 } = {}) {
  const runas = efectoRunasActor(attackerConfig, cc ? "cc" : "distancia", asalto);
  if (cc) {
    return {
      type: "ATTACK", cc: true,
      habilidadBase: attackerConfig.habilidadCC,
      penetracion: runas.penetracion,
      blindajeObjetivo: targetConfig.blindaje,
      blindajeZonas: blindajeZonasDe(targetConfig, asalto),
      danioBase: attackerConfig.armaCC.danioBase + runas.primerImpacto
    };
  }
  const arma = armaActivaDe(attackerConfig);
  return {
    type: modoFuego === "rafaga" ? "BURST" : "ATTACK",
    habilidadBase: attackerConfig.habilidadDisparo,
    cadenciaBonus,
    // La munición especial cargada suma su penetración a la del arma (CAP04d).
    penetracion: (arma.penetracion ?? 0) + (municionArmaActivaDe(attackerConfig)?.pen ?? 0) + runas.penetracion,
    blindajeObjetivo: targetConfig.blindaje,
    blindajeZonas: blindajeZonasDe(targetConfig, asalto),
    danioBase: arma.danioBase + runas.primerImpacto
  };
}
