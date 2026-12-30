// armaduraPiezas.js — TALLER-02: cada pieza de una armadura recuerda de dónde viene, y dos armaduras iguales pueden cambiarse una pieza.
// Qué piezas tiene cada armadura sale de apariencia_equipo.json. Lo que no consta queda en null: no se inventa ni se rellena.
// El registro vive en recursosEquipo[instancia].piezas: viaja con la armadura si se presta, se suelta o se recoge.
// EXPERIMENTAL y solo de aspecto: no toca blindaje, volumen ni tiradas, y por eso solo se cambia entre armaduras con la misma ficha.
import { state, integrantes, obtenerMiembro, efectosOficiales, registrarAcontecimiento, tieneFlag, actualizar } from "../gameState.js";

export const CAMPOS = ["corporacion", "fabricante", "procedencia", "material", "estado", "dano", "servo", "personalizacion", "revelarConFlag", "de"];
const registro = x => Object.fromEntries(CAMPOS.map(c => [c, x?.[c] ?? null]));
const indiceDe = (m, inst) => m?.inventarioInstancias?.indexOf(inst) ?? -1;
const refDe = (m, inst) => m?.inventarioRefs?.[indiceDe(m, inst)] ?? null;

/** Nombres de las piezas de una armadura. armor:blindajeN se ve como la ligera o la media (apariencia_equipo.json). */
export function piezasDeRef(ref, ap) {
  if (!ref?.startsWith("armor:")) return [];
  const o = ap?.objetos ?? {}, n = /^armor:blindaje(\d+)$/.exec(ref);
  return o[n && o["armor:blindaje"] ? (+n[1] <= 2 ? o["armor:blindaje"].hasta2 : o["armor:blindaje"].mas) : ref]?.piezas ?? [];
}

/** Las piezas de una armadura con todo lo que se sabe de cada una. Una partida guardada antes no tiene registro: todo a null. */
export function piezasDe(miembro, inst, ap) {
  const r = miembro?.recursosEquipo?.[inst] ?? {};
  return piezasDeRef(refDe(miembro, inst), ap).map(pieza => ({ pieza, nombre: ap.piezas?.[pieza] ?? pieza, ...registro(r.piezas?.[pieza] ?? { ...r.origen, de: inst }) }));
}

/** Lo que el jugador puede leer. La corporación de una identidad oculta no se dice hasta que la historia la revela. */
export function descripcionPieza(p, ap) {
  const oculta = p.revelarConFlag && !tieneFlag(p.revelarConFlag), corp = p.corporacion && (ap?.skins?.[p.corporacion]?.nombre ?? p.corporacion);
  const L = [oculta ? "Sin marcas" : corp ? `Dotación de ${corp}` : "Sin origen conocido"];
  if (p.procedencia) L.push(oculta ? "registro de un caído" : p.procedencia);
  for (const [c, t] of [["fabricante", "fabricante"], ["material", "material"], ["estado", "estado"], ["dano", "daño"], ["servo", "servo"], ["personalizacion", "acabado"]]) if (p[c]) L.push(`${t}: ${p[c]}`);
  return L.join(" · ");
}

/** Armaduras del grupo que pueden cederle esa pieza a esta: misma ficha de catálogo y mismo volumen. */
export function candidatas(miembroId, inst, pieza, ap) {
  const m = obtenerMiembro(miembroId), ref = refDe(m, inst), vol = m?.recursosEquipo?.[inst]?.vol ?? null;
  if (!piezasDeRef(ref, ap).includes(pieza)) return [];
  return integrantes().filter(x => x.estadoDisponibilidad !== "ausente").flatMap(x => (x.inventarioInstancias ?? []).flatMap((otra, i) =>
    otra === inst || x.inventarioRefs[i] !== ref || (x.recursosEquipo?.[otra]?.vol ?? null) !== vol ? []
      : [{ miembroId: x.baseId, dueno: x.base.nombre, inst: otra, armadura: x.inventario[i], ...piezasDe(x, otra, ap).find(p => p.pieza === pieza) }]));
}

/** Cómo quedaría la armadura con esa pieza. No cambia nada: es lo que enseña la vista previa. */
export function conPieza(miembro, inst, pieza, otra, ap) {
  return Object.fromEntries(piezasDe(miembro, inst, ap).map(p => [p.pieza, registro(p.pieza === pieza ? otra : p)]));
}

/** Cambia la pieza entre las dos armaduras. Las dos se conservan: nada se crea, se pierde ni se gasta. */
export function cambiarPieza(miembroId, inst, pieza, otroId, otra, ap) {
  if (efectosOficiales()) return { ok: false, motivo: "las partidas oficiales no usan todavía el taller" };
  const c = candidatas(miembroId, inst, pieza, ap).find(x => x.miembroId === otroId && x.inst === otra); if (!c) return { ok: false, motivo: "esas dos armaduras no comparten esa pieza" };
  const a = obtenerMiembro(miembroId), b = obtenerMiembro(otroId), mia = piezasDe(a, inst, ap).find(p => p.pieza === pieza);
  const pa = conPieza(a, inst, pieza, c, ap), pb = conPieza(b, otra, pieza, mia, ap);
  a.recursosEquipo[inst] = { ...a.recursosEquipo[inst], piezas: pa }; b.recursosEquipo[otra] = { ...b.recursosEquipo[otra], piezas: pb };
  registrarAcontecimiento("taller", { actorId: state.playerCharacterId, item: a.inventario[indiceDe(a, inst)], cambio: pieza, participantes: [...new Set([a.baseId, b.baseId])] });
  actualizar(); return { ok: true, texto: `${mia.nombre}: cambio hecho. La pieza anterior queda en la otra armadura.` };
}
