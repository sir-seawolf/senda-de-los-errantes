// Imágenes del personaje sacadas de su figura 3D, para lo que se dibuja en 2D: el avatar de espaldas de la exploración
// en tercera persona (engine/renderers/raycast.js) y el retrato del combate táctico (tactical/bridge). Las hace el
// visor 3D (visor3d.js, fotografiar) al cambiar aspecto o equipo; aquí solo se guardan y se leen, sin THREE.
// Sin imagen guardada, cada consumidor usa lo de siempre (recursos del módulo): nada depende de que exista.
const CLAVE = "la_senda_figuras_v1";
const MAX = 24;   // personajes con imagen guardada; se descarta el más antiguo
const usable = s => s && typeof s.getItem === "function" && typeof s.setItem === "function";
function leer(storage) { try { const d = JSON.parse(storage.getItem(CLAVE) || "{}"); return d && typeof d === "object" && !Array.isArray(d) ? d : {}; } catch { return {}; } }

/** { firma, espalda, frente, retrato, t } del personaje, o null. Las imágenes son URL data:. */
export function figuraDe(id, storage = globalThis.localStorage) {
  if (!id || !usable(storage)) return null;
  const f = leer(storage)[id];
  return f && typeof f === "object" ? f : null;
}

export function guardarFigura(id, { firma, espalda, frente, retrato }, storage = globalThis.localStorage) {
  if (!id || !usable(storage)) return false;
  const todo = leer(storage);
  const valida = u => typeof u === "string" && /^data:image\/(png|webp);base64,/.test(u) ? u : undefined;
  todo[id] = { firma: String(firma ?? ""), espalda: valida(espalda), frente: valida(frente), retrato: valida(retrato), t: Date.now() };
  const ids = Object.keys(todo).sort((a, b) => (todo[b].t ?? 0) - (todo[a].t ?? 0));
  for (const viejo of ids.slice(MAX)) delete todo[viejo];
  try { storage.setItem(CLAVE, JSON.stringify(todo)); return true; }
  catch { // almacenamiento lleno: se queda solo este personaje
    try { storage.setItem(CLAVE, JSON.stringify({ [id]: todo[id] })); return true; } catch { return false; }
  }
}
