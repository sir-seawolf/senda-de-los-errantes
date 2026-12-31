// Lo que se suma o se resta a cualquier tirada por cómo está quien tira: heridas (CAP03), carga (CAP02) y runas encendidas (CAP04c §1).
// Un solo sitio: lo usan la tirada (ui/rollDisplay.js) y la cifra que se enseña antes de elegir quién la hace (engine/sceneEngine.js).
import { obtenerMiembro, nivelHeridaDe, penalizadorCargaDe } from "../gameState.js";
import { penalizadorPorNivel } from "../rules/woundPenalty.js";
import { efectoFueraDeCombate } from "./tallerPartida.js";

/** runas: el efecto ya calculado (el combate cuenta sus asaltos); sin él, las que siguen encendidas según el reloj. */
export function ajusteDeTirada(miembroId, skillId = null, runas = null) {
  const m = obtenerMiembro(miembroId);
  if (!m) return { nivel: "sano", herida: 0, carga: 0, runa: 0, total: 0 };
  const e = runas ?? efectoFueraDeCombate(m.baseId), nivel = nivelHeridaDe(m);
  const herida = penalizadorPorNivel(nivel, e.aguante), carga = skillId ? penalizadorCargaDe(miembroId, skillId) : 0;
  const runa = skillId ? (["Alerta", "Vigilar / Rastrear"].includes(skillId) ? e.alerta : 0) + (e.impulso?.[skillId] ?? 0) : 0;
  return { nivel, herida, carga, runa, total: herida + carga + runa };
}
