// Dónde se guarda la apariencia de cada personaje entre sesiones (src/data/apariencia.js).
//
// - Importado: dentro de su ficha en la biblioteca (characterVault), así viaja con el JSON que se exporta.
// - Pregenerado del módulo: su ficha es del módulo y no se toca; la apariencia va a un mapa propio por id.
// La partida guardada lleva además la apariencia del miembro (gameState), como antes del 18/12.
import { normalizarApariencia, reglasDeAspecto } from "./apariencia.js";
import { listarPersonajesImportados, guardarPersonajeImportado } from "./characterVault.js";

const CLAVE = "la_senda_apariencias_v1";
const usable = s => s && typeof s.getItem === "function" && typeof s.setItem === "function";
function mapa(storage) { try { const d = JSON.parse(storage.getItem(CLAVE) || "{}"); return d && typeof d === "object" && !Array.isArray(d) ? d : {}; } catch { return {}; } }

/** Apariencia guardada de un personaje (ficha base), normalizada; {} si no hay. */
export function leerApariencia(personaje, storage = globalThis.localStorage) {
  if (!personaje?.id) return {};
  const reglas = reglasDeAspecto(personaje);
  if (personaje.origen === "importado") return normalizarApariencia(personaje.apariencia, reglas);
  if (!usable(storage)) return normalizarApariencia(personaje.apariencia, reglas);
  return normalizarApariencia(mapa(storage)[personaje.id] ?? personaje.apariencia, reglas);
}

/** Guarda la apariencia (se normaliza con las reglas del personaje). Devuelve la apariencia guardada o null. */
export function guardarApariencia(personaje, apariencia, storage = globalThis.localStorage) {
  if (!personaje?.id || !usable(storage)) return null;
  const limpia = normalizarApariencia(apariencia, reglasDeAspecto(personaje));
  try {
    if (personaje.origen === "importado") {
      const ficha = listarPersonajesImportados(storage).find(p => p.id === personaje.id);
      if (!ficha) return null;
      return guardarPersonajeImportado({ ...ficha, apariencia: limpia }, storage) ? limpia : null;
    }
    const m = mapa(storage); m[personaje.id] = limpia; storage.setItem(CLAVE, JSON.stringify(m));
    return limpia;
  } catch { return null; }
}

/** Personajes listos para empezar partida: cada uno con su apariencia guardada en base.apariencia. */
export function conApariencia(personajes, storage = globalThis.localStorage) {
  return personajes.map(p => { const a = leerApariencia(p, storage); return Object.keys(a).length ? { ...p, apariencia: a } : p; });
}
