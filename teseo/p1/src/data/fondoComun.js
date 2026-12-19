// Fondo común del grupo: el dinero que gana o pierde un grupo de varios personajes en una aventura oficial no se
// reparte solo. Entra en este fondo y cada reparto o aportación es un movimiento explícito entre el fondo y un
// personaje de la biblioteca: el dinero está en un sitio o en otro, nunca en los dos.
// Criterio definitivo (quién decide, cuándo y en qué proporción): pendiente de aprobación del autor.
import { listarPersonajesImportados, guardarPersonajeImportado } from "./characterVault.js";
import { normalizarContinuidad } from "./continuidad.js";

const CLAVE = "la_senda_fondo_comun_v1";
const usable = s => s && typeof s.getItem === "function" && typeof s.setItem === "function";
const entero = v => Number.isFinite(+v) ? Math.round(+v) : NaN;

export function leerFondo(storage = globalThis.localStorage) {
  if (!usable(storage)) return { saldo: 0, movimientos: [] };
  try {
    const d = JSON.parse(storage.getItem(CLAVE) || "null");
    return d && Number.isFinite(d.saldo) && Array.isArray(d.movimientos) ? d : { saldo: 0, movimientos: [] };
  } catch { return { saldo: 0, movimientos: [] }; }
}

function escribir(fondo, storage) { storage.setItem(CLAVE, JSON.stringify(fondo)); return fondo; }
function anotar(fondo, mov) {
  fondo.saldo += mov.importe;
  fondo.movimientos.push({ orden: fondo.movimientos.length + 1, fecha: new Date().toISOString(), ...mov });
  return fondo;
}

/** Resultado de una aventura de grupo (puede ser negativo: gastos del grupo por encima de lo ganado). */
export function ingresarEnFondo(importe, { modulo = null, participantes = [] } = {}, storage = globalThis.localStorage) {
  const n = entero(importe);
  if (!usable(storage) || !Number.isFinite(n) || n === 0) return leerFondo(storage);
  return escribir(anotar(leerFondo(storage), { tipo: "aventura", importe: n, modulo, participantes: [...participantes] }), storage);
}

function personajeConDinero(id, storage) {
  const p = listarPersonajesImportados(storage).find(x => x.id === id);
  if (!p || p.fallecido) return null;
  const c = normalizarContinuidad(p.continuidad, p);
  return c ? { p, c } : null;
}

/** Mueve dinero del fondo a un personaje (importe > 0) o de un personaje al fondo (importe < 0). Explícito y sin
 *  duplicar: el fondo no puede quedar por debajo de lo que tenía si era positivo, ni el personaje con menos de 0 PC. */
export function moverFondo(personajeId, importe, storage = globalThis.localStorage) {
  const n = entero(importe);
  if (!usable(storage) || !Number.isFinite(n) || n === 0) return { ok: false, motivo: "importe no válido" };
  const pj = personajeConDinero(personajeId, storage);
  if (!pj) return { ok: false, motivo: "el personaje no tiene aventuras oficiales cerradas o ha fallecido" };
  const fondo = leerFondo(storage);
  if (n > 0 && n > fondo.saldo) return { ok: false, motivo: `el fondo solo tiene ${fondo.saldo} PC` };
  const bolsillo = (pj.p.creditos ?? 0) + pj.c.saldoPC;
  if (n < 0 && -n > bolsillo) return { ok: false, motivo: `${pj.p.nombre} solo tiene ${bolsillo} PC` };
  const continuidad = { ...pj.p.continuidad, saldoPC: pj.c.saldoPC + n };
  if (!guardarPersonajeImportado({ ...pj.p, continuidad }, storage)) return { ok: false, motivo: "no se pudo guardar la ficha" };
  escribir(anotar(fondo, { tipo: n > 0 ? "reparto" : "aportacion", importe: -n, personajeId }), storage);
  return { ok: true, fondo: leerFondo(storage) };
}
