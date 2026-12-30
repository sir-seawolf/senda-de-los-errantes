// Dotación organizada fuera de partida («Mis personajes»): qué va puesto, a mano, colgado o en la mochila.
//
// Solo guarda el estado de cada objeto, nunca el inventario: añadir o quitar cosas sigue siendo cosa de la ficha
// y de las aventuras. Se aplica al empezar partida si el inventario no ha cambiado desde que se organizó; si cambió,
// se ignora y el personaje empieza con el reparto por defecto. Las reglas de carga ya se comprobaron al organizar.
const CLAVE = "la_senda_dotaciones_v1";
const ESTADOS = new Set(["equipado", "guardado", "en_uso", "colgado"]);
const usable = s => s && typeof s.getItem === "function" && typeof s.setItem === "function";
function mapa(storage) { try { const d = JSON.parse(storage.getItem(CLAVE) || "{}"); return d && typeof d === "object" && !Array.isArray(d) ? d : {}; } catch { return {}; } }

/** Dotación guardada válida para ese inventario, o null. */
export function dotacionPara(id, inventario, storage = globalThis.localStorage) {
  if (!id || !usable(storage) || !Array.isArray(inventario)) return null;
  const d = mapa(storage)[id];
  if (!d || !Array.isArray(d.inventario) || !Array.isArray(d.estados)) return null;
  if (d.inventario.length !== inventario.length || d.inventario.some((item, i) => item !== inventario[i])) return null;
  return d.estados.every(e => ESTADOS.has(e)) ? [...d.estados] : null;
}

/** Guarda el reparto actual de un miembro (runtime). */
export function guardarDotacion(id, miembro, storage = globalThis.localStorage) {
  if (!id || !usable(storage) || !Array.isArray(miembro?.inventario) || !Array.isArray(miembro?.equipoEstados)) return false;
  try {
    const m = mapa(storage);
    m[id] = { inventario: [...miembro.inventario], estados: [...miembro.equipoEstados] };
    storage.setItem(CLAVE, JSON.stringify(m));
    return true;
  } catch { return false; }
}
