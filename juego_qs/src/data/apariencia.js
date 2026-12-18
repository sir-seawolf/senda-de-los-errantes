// Apariencia física del personaje: cómo se ve, nunca sus reglas (docs/CHARACTER_IMPORT_SPEC.md, «apariencia»).
//
// Puro (sin THREE ni DOM): lo usan el importador, la biblioteca, el editor de aspecto y el visor 3D, y se prueba en Node.
//
// Separación con el reglamento (CAP02): la apariencia no cambia atributos, PV, carga ni nada calculado. Las reglas sí
// acotan la apariencia: la raza decide si hay creación física (en este incremento, solo humanos) y los méritos
// Grande / Pequeño (CAP02, «MéritoDefecto especial») desplazan el rango de estatura. Un personaje sin esos méritos se
// queda en el rango humano corriente; elegir 2,15 m no le da «Grande», y ser Grande no se pierde por bajar la barra.

export const CUERPOS = ["cuerpo_hombre", "cuerpo_mujer"];
// Estatura de los modelos base (tools/build_skins.mjs, CUERPOS[].altura): la escala de la figura sale de aquí.
export const ALTURA_MODELO = { cuerpo_hombre: 178, cuerpo_mujer: 168 };

// Rangos de estatura en cm. Lo corriente cubre la población humana adulta; Grande y Pequeño, según su mérito/defecto.
const ESTATURA = {
  normal: { min: 150, max: 200 },
  Grande: { min: 195, max: 225 },
  "Pequeño": { min: 125, max: 155 },
};
const IMC = { min: 17, max: 36, medio: 22.5 };   // el peso se acota por índice de masa corporal a la estatura elegida

export const COMPLEXIONES = {
  menuda:   { nombre: "Menuda",   hombros: 0.93, caderas: 0.96 },
  media:    { nombre: "Media",    hombros: 1.00, caderas: 1.00 },
  atletica: { nombre: "Atlética", hombros: 1.08, caderas: 1.00 },
  robusta:  { nombre: "Robusta",  hombros: 1.06, caderas: 1.06 },
};

// Peinados: «de_serie» es el pelo que trae cada cuerpo (pintado en su skin); el resto, assets/3d/peinados_<cuerpo>.glb
// (tools/build_peinados.mjs). La barba es aparte y se combina con cualquiera.
export const PEINADOS = {
  de_serie: "De serie", corto: "Corto con raya", largo: "Largo", recogido: "Recogido",
  rapado: "Rapado", rapado_fino: "Rapado fino", sin_pelo: "Sin pelo",
};

// Muestras de color (el editor admite también cualquier #rrggbb).
export const TONOS_PIEL = ["#f3d6c0", "#e8bfa0", "#d8a47f", "#c08a63", "#9c6b48", "#7a4e32", "#5a3824", "#3e261a"];
export const TONOS_PELO = ["#141110", "#2b1d14", "#4a3020", "#6e4a2c", "#a87a4a", "#d9b878", "#b5452a", "#8f8f8f", "#e6e2da"];
export const TONOS_OJOS = ["#3a2516", "#6b4426", "#4f6b3a", "#3f6f8f", "#7a8c99", "#2b2b2b"];

const HEX = /^#[0-9a-f]{6}$/i;
const entero = (v, min, max) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : undefined; };

/** Datos reglamentarios que acotan la apariencia, tal como llegan de la ficha (raza, tamano). */
export function reglasDeAspecto(personaje = {}) {
  const raza = typeof personaje.raza === "string" ? personaje.raza.trim() : "";
  const tamano = personaje.tamano === "Grande" || personaje.tamano === "Pequeño" ? personaje.tamano : null;
  return { raza: raza || null, tamano, humano: !raza || /^humano/i.test(raza) };
}

/** Rangos permitidos y valores por defecto para un cuerpo. */
export function rangosAspecto(reglas = {}, cuerpo = "cuerpo_hombre") {
  const est = ESTATURA[reglas.tamano] ?? ESTATURA.normal;
  const base = reglas.tamano === "Grande" ? 205 : reglas.tamano === "Pequeño" ? 140 : ALTURA_MODELO[cuerpo] ?? 175;
  return { altura: { ...est, defecto: Math.min(est.max, Math.max(est.min, base)) } };
}

export function rangoPeso(alturaCm) {
  const m2 = (alturaCm / 100) ** 2;
  return { min: Math.round(IMC.min * m2), max: Math.round(IMC.max * m2), defecto: Math.round(IMC.medio * m2) };
}

/**
 * Deja solo campos conocidos y valores válidos. Lo que falta se queda sin poner (el visor usa lo de siempre): así un
 * personaje antiguo, sin apariencia o con la de 17/12 (cuerpo, skin, paleta, ocultas), se ve igual que antes.
 */
export function normalizarApariencia(cruda, reglas = {}) {
  if (!cruda || typeof cruda !== "object" || Array.isArray(cruda)) return {};
  const a = {};
  if (CUERPOS.includes(cruda.cuerpo)) a.cuerpo = cruda.cuerpo;
  const { altura } = rangosAspecto(reglas, a.cuerpo);
  if (cruda.altura !== undefined) a.altura = entero(cruda.altura, altura.min, altura.max);
  if (cruda.peso !== undefined) { const p = rangoPeso(a.altura ?? altura.defecto); a.peso = entero(cruda.peso, p.min, p.max); }
  if (COMPLEXIONES[cruda.complexion]) a.complexion = cruda.complexion;
  for (const k of ["piel", "pelo", "ojos"]) if (HEX.test(cruda[k] ?? "")) a[k] = cruda[k].toLowerCase();
  if (PEINADOS[cruda.peinado]) a.peinado = cruda.peinado;
  if (typeof cruda.barba === "boolean") a.barba = cruda.barba;
  if (typeof cruda.skin === "string" && /^skins\/[a-z0-9_]+\.(jpg|png|webp)$/i.test(cruda.skin)) a.skin = cruda.skin;
  if (typeof cruda.paleta === "string" && /^[a-z0-9_]{1,32}$/i.test(cruda.paleta)) a.paleta = cruda.paleta;
  if (Array.isArray(cruda.ocultas)) a.ocultas = cruda.ocultas.filter(p => typeof p === "string" && /^[a-z0-9_]{1,32}$/i.test(p)).slice(0, 32);
  for (const k of Object.keys(a)) if (a[k] === undefined) delete a[k];
  return a;
}

/**
 * Parámetros de la figura 3D para una apariencia: escala (estatura), anchura de hombros y caderas (complexión) y
 * grosor en metros a lo largo de la normal (peso respecto al medio de su estatura). Sin estatura ni peso, la neutra.
 */
export function parametrosFigura(apariencia = {}, cuerpo = apariencia.cuerpo ?? "cuerpo_hombre") {
  const base = ALTURA_MODELO[cuerpo] ?? 175, altura = apariencia.altura ?? base;
  const c = COMPLEXIONES[apariencia.complexion] ?? COMPLEXIONES.media;
  let grosor = 0;
  if (apariencia.peso !== undefined) {
    const imc = apariencia.peso / (altura / 100) ** 2;
    grosor = Math.min(0.03, Math.max(-0.008, (imc - IMC.medio) * 0.0022));
  }
  return { escala: altura / base, hombros: c.hombros, caderas: c.caderas, grosor: Math.round(grosor * 10000) / 10000 };
}
