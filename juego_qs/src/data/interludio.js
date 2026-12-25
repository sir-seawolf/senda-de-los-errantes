// Interludio entre aventuras para los personajes de la biblioteca (tiempo muerto, CAP04d §2).
// Un turno = una semana; cada personaje elige UNA actividad principal:
//   · recuperar — recuperación natural de CAP03 (rules/recovery.js), con o sin atención médica.
//   · entrenar  — entrenamiento colectivo de CAP03 (3 h/día una semana): fallo → +1 permanente
//                 (más la mejora normal si pifia); éxito → nada salvo la mejora por crítico.
//                 Un mismo programa solo concede el +1 una vez al mismo personaje.
// Quedan fuera, porque el interludio de la biblioteca no tiene con quién o cuánto: la enseñanza directa
// (necesita un maestro y su tirada) y el entrenamiento individual (tres meses, +5 temporal).
// Coste de vida (CAP04d §7, CAP05 §6): solo en mundo despertado; por persona y semana, alojamiento (lo fija el mundo, el
// módulo o el Narrador: básico 100–500 PC) + raciones (200 PC). No hay coste universal: sin alojamiento indicado no se cobra.
// Los Puntos Épicos no se recuperan: el reglamento no lo prevé. Humanidad, Alma y Salud Mental no se tocan.
// Solo para quien ya tiene continuidad (aventura oficial cerrada) y no ha fallecido.
import { listarPersonajesImportados, guardarPersonajeImportado } from "./characterVault.js";
import { normalizarContinuidad } from "./continuidad.js";
import { recuperarNatural, aprendizajeColectivo } from "../rules/recovery.js";
import { evaluarProgreso } from "../rules/progression.js";
import { rollD100, interpretarTirada } from "../rules/dice.js";

export const ACTIVIDADES_INTERLUDIO = ["recuperar", "entrenar"];
export const RACIONES_SEMANA = 200; // CAP05 §6, raciones 1 persona / semana

/** Coste de vida semanal por persona según el lugar: { mundoDespertado, alojamientoSemana } → PC (0 si no aplica). */
export function costeVidaSemanal({ mundoDespertado = false, alojamientoSemana = null } = {}) {
  const a = Math.round(+alojamientoSemana);
  return mundoDespertado && Number.isFinite(a) && a >= 0 && alojamientoSemana !== null && alojamientoSemana !== "" ? a + RACIONES_SEMANA : 0;
}

export function puedeHacerInterludio(p) {
  return !!(p && !p.fallecido && p.continuidad);
}

/** Aplica un turno (o varios) de tiempo muerto y lo guarda en la biblioteca. Devuelve { ok, registro | motivo }. */
export function aplicarInterludio(personajeId, { actividad, semanas = 1, atencionMedica = false, habilidad = null, programa = null, lugar = null } = {},
  { storage = globalThis.localStorage, tirar = rollD100 } = {}) {
  const p = listarPersonajesImportados(storage).find(x => x.id === personajeId);
  if (!puedeHacerInterludio(p)) return { ok: false, motivo: "solo tras una aventura oficial cerrada y con el personaje vivo" };
  if (!ACTIVIDADES_INTERLUDIO.includes(actividad)) return { ok: false, motivo: "actividad no válida" };
  const n = Math.max(1, Math.min(52, Math.round(+semanas) || 1));
  const c = normalizarContinuidad(p.continuidad, p);
  if (!c) return { ok: false, motivo: "continuidad no válida" };
  const registro = { fecha: new Date().toISOString(), semanas: n, actividad };
  const habilidades = { ...(p.habilidades ?? {}) };
  const programas = [...(p.continuidad.programas ?? [])];

  if (actividad === "recuperar") {
    c.vidaActual = recuperarNatural(c.vidaActual, p.niveles, n * 168, !!atencionMedica);
    Object.assign(registro, { atencionMedica: !!atencionMedica, vida: { ...c.vidaActual } });
  } else {
    if (n !== 1) return { ok: false, motivo: "el entrenamiento colectivo dura una semana" };
    const valor = habilidades[habilidad];
    const prog = String(programa ?? "").trim().slice(0, 80);
    if (!Number.isFinite(valor) || !prog) return { ok: false, motivo: "elige una habilidad de la ficha y un programa" };
    const clave = `${habilidad}::${prog.toLowerCase()}`;
    const tirada = interpretarTirada({ tirada: tirar(), habilidadEfectiva: valor });
    const mas = programas.includes(clave) ? 0 : aprendizajeColectivo(tirada);
    const normal = evaluarProgreso(tirada)?.incremento ?? 0;
    habilidades[habilidad] = valor + mas + normal;
    if (mas) programas.push(clave);
    Object.assign(registro, { habilidad, programa: prog, tirada: tirada.tirada, exito: tirada.exito, anterior: valor, aprendizaje: mas, mejoraNormal: normal });
  }

  const coste = costeVidaSemanal(lugar ?? {}) * n;
  if (coste) {
    const bolsillo = (p.creditos ?? 0) + c.saldoPC;
    if (coste > bolsillo) return { ok: false, motivo: `el coste de vida (${coste} PC) supera lo que tiene (${bolsillo} PC)` };
    c.saldoPC -= coste; Object.assign(registro, { costeVida: coste, alojamientoSemana: Math.round(+lugar.alojamientoSemana), racionesSemana: RACIONES_SEMANA });
  }
  const continuidad = { ...p.continuidad, ...c, programas, interludios: [...(p.continuidad.interludios ?? []), registro].slice(-50) };
  if (!guardarPersonajeImportado({ ...p, habilidades, continuidad }, storage)) return { ok: false, motivo: "no se pudo guardar la ficha" };
  return { ok: true, registro };
}
