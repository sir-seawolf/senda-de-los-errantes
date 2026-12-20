// Continuidad entre aventuras de un personaje importado: lo que se lleva de una aventura a la siguiente si sobrevive
// (heridas, Puntos Épicos, pertenencias, munición y dinero). Puro: sin DOM ni almacenamiento.
//
// No es una regla nueva: cada valor ya existe en la partida (gameState) y aquí solo se conserva. La ficha del
// personaje (atributos, equipo y créditos de creación) no se toca; al empezar la aventura siguiente, la diferencia
// con la ficha se acredita como acontecimientos («aventura anterior»), así que fiscalizarPartida sigue cuadrando.
// Las habilidades ya se guardan en la biblioteca en cada guardado (sincronizarRuntimeImportado).

const ESTADOS_EQUIPO = new Set(["equipado", "guardado", "en_uso", "colgado"]);
const MAX_OBJETOS = 200;
const entero = (v, min, max) => Number.isFinite(+v) ? Math.min(max, Math.max(min, Math.round(+v))) : null;

/** Lo que se conserva de un miembro de la partida al cerrar la aventura. */
export function continuidadDeMiembro(m, { moduloId = null, saldoPC = null, anterior = null } = {}) {
  return {
    vidaActual: { ...m.vidaActual },
    puntosEpicos: m.puntosEpicosActuales,
    inventario: [...(m.inventario ?? [])],
    inventarioRefs: [...(m.inventarioRefs ?? [])],
    equipoEstados: [...(m.equipoEstados ?? [])],
    municion: m.municion ? { ...m.municion } : null,
    saldoPC: saldoPC ?? anterior?.saldoPC ?? 0,
    aventuras: (anterior?.aventuras ?? 0) + 1,
    ultimoModulo: moduloId,
    programas: [...(anterior?.programas ?? [])],
    interludios: [...(anterior?.interludios ?? [])]
  };
}

/** Valida contra la ficha; devuelve null si no hay nada aprovechable. Nunca supera lo que la ficha permite. */
export function normalizarContinuidad(c, base) {
  if (!c || typeof c !== "object" || !base?.niveles) return null;
  const vidaActual = {};
  for (const k of ["sano", "herido", "tullido"]) {
    const v = entero(c.vidaActual?.[k], 0, base.niveles[k] ?? 0);
    if (v === null) return null;
    vidaActual[k] = v;
  }
  // Agotar Tullido es la muerte (CAP03): un registro así no es de alguien que sobrevivió.
  if (vidaActual.tullido <= 0) return null;
  const inventario = Array.isArray(c.inventario) ? c.inventario.filter(x => typeof x === "string" && x.length <= 120).slice(0, MAX_OBJETOS) : [...(base.equipo ?? [])];
  const n = inventario.length;
  const alinear = (lista, valido, defecto) => Array.from({ length: n }, (_, i) => valido(lista?.[i]) ? lista[i] : defecto);
  const salida = {
    vidaActual,
    puntosEpicos: entero(c.puntosEpicos, 0, base.puntosEpicos ?? 0) ?? base.puntosEpicos ?? 0,
    inventario,
    inventarioRefs: alinear(c.inventarioRefs, x => x === null || (typeof x === "string" && x.length <= 80), null),
    equipoEstados: alinear(c.equipoEstados, x => ESTADOS_EQUIPO.has(x), null),
    municion: null,
    saldoPC: entero(c.saldoPC, -1e9, 1e9) ?? 0,
    aventuras: entero(c.aventuras, 0, 9999) ?? 0,
    ultimoModulo: typeof c.ultimoModulo === "string" ? c.ultimoModulo.slice(0, 60) : null,
    // Interludios (src/data/interludio.js): programas de entrenamiento colectivo ya aprovechados y bitácora.
    programas: Array.isArray(c.programas) ? c.programas.filter(x => typeof x === "string" && x.length <= 160).slice(0, 200) : [],
    interludios: Array.isArray(c.interludios) ? c.interludios.filter(x => x && typeof x === "object" && ["recuperar", "entrenar"].includes(x.actividad)).slice(-50).map(x => ({ ...x })) : []
  };
  // Munición del arma principal: solo puede haberse gastado (no hay compra de balas fuera del equipo).
  const arma = base.arma;
  if (arma?.magazineSize !== undefined && c.municion) {
    const cargador = entero(c.municion.cargador, 0, arma.magazineSize), reserva = entero(c.municion.reserva, 0, 1e6);
    if (cargador !== null && reserva !== null) {
      const tope = arma.magazineSize + (arma.ammoReserve ?? 0);
      salida.municion = { cargador, reserva: Math.min(reserva, Math.max(0, tope - cargador)) };
    }
  }
  return salida;
}

/** Diferencia de inventario entre la ficha y lo que se trae (multiconjuntos): qué se adquirió y qué se perdió. */
export function diferenciaInventario(ficha = [], actual = []) {
  const cuenta = lista => lista.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map());
  const a = cuenta(ficha), b = cuenta(actual), adquiere = [], pierde = [];
  for (const item of new Set([...a.keys(), ...b.keys()])) {
    const d = (b.get(item) ?? 0) - (a.get(item) ?? 0);
    for (let i = 0; i < Math.abs(d); i++) (d > 0 ? adquiere : pierde).push(item);
  }
  return { adquiere, pierde };
}

/** Un final cierra la aventura (y el personaje sigue vivo) si no es definitivo ni continúa en otra escena. */
export function cierraAventura(final) {
  return !!final && final.definitivo === false && !final.continuacion;
}

/** Muerte definitiva registrada en la ficha (solo en aventuras oficiales). El personaje sigue en la biblioteca como
 *  fallecido, pero no puede iniciar aventuras. «Parecía que había muerto» (1 PE, CAP02/CAP03) no llega aquí: deja al
 *  personaje inconsciente y estabilizado, no muerto. */
export function normalizarFallecido(f) {
  if (!f || typeof f !== "object") return null;
  const texto = (v, n) => typeof v === "string" ? v.slice(0, n) : null;
  return { fecha: texto(f.fecha, 40) ?? "", modulo: texto(f.modulo, 60), escena: texto(f.escena, 80) };
}

export function puedeIniciarAventura(personaje) {
  return !personaje?.fallecido;
}
