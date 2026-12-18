// Resolver de derrota táctica de Predator N-5.2 (Production Integration
// Phase 5, ver docs/TACTICAL_PRODUCTION_PHASE5.md). Vive DENTRO del
// módulo (nunca en src/tactical/) -- es la implementación real que
// src/tactical/tacticalOutcomeResolver.js invoca cuando
// predatorTacticalEncounter.js declara `transitions.defeat: {resolver:
// "module"}` (Phase 3.5).
//
// Reutiliza aplicarConsecuencias() real -- nunca reimplementa
// transición/flags/registro de decisión.
import { aplicarConsecuencias } from "../../../../src/engine/sceneEngine.js";
import { rutaDeManifiesto } from "../../../../src/engine/moduleLoader.js";
import { obtenerJugador } from "../../../../src/gameState.js";

// Moira en el táctico (reglamento vigente, decisión del autor 16/12/2026):
// TacticalSession gasta el Punto Épico de quien cae (inconsciente y
// estabilizado) y el combate sigue mientras quede alguien en pie; sin él, un
// compañero muere y la muerte del PJ termina el combate. tacticalPhaserRenderer
// devuelve vida, estado y Moira a la partida ANTES de llamar aquí, así que el
// estado del PJ decide el desenlace existente: inconsciente -> «Parecía que
// había muerto» (onDeathWithEpicPoint, casi_muerto); muerto -> onDeath.
// Sin capturas inventadas: el callejón no tiene otra salida escrita.
export async function resolverOutcomeModulo(result, { actorId, onTexto } = {}) {
  if (result.outcome !== "defeat") return; // este resolver solo sabe de derrota

  // rutaDeManifiesto() resuelve contra el módulo ACTIVO -- correcto aquí
  // porque este resolver solo se invoca mientras Predator es el módulo
  // en curso (nunca se importa "en frío" sin que el módulo esté cargado).
  const res = await fetch(`${rutaDeManifiesto("encounters")}encuentro_perseguidores_01.json`);
  const encuentro = await res.json();
  const salvado = obtenerJugador()?.estadoDisponibilidad === "inconsciente";
  aplicarConsecuencias(salvado ? encuentro.onDeathWithEpicPoint : encuentro.onDeath, actorId, { onTexto });
}
