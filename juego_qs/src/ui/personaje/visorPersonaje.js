// Figura del personaje en la pantalla de equipo. Hoy pinta el retrato; un visor 3D (modelo base + piezas + skin) se
// registra con registrarVisor() y sustituye al retrato sin tocar el inventario. La misma figura servirá para la creación
// visual de personajes: recibe una apariencia (cuerpo, piel, pelo, rostro) y el equipo visible, nada de reglas.
//
// Separación: las reglas (volumen, ubicación, blindaje) viven en rules/; qué se VE (modelo, hueso, skin corporativa)
// vive en apariencia_equipo.json, por ref de catálogo. Un objeto sin apariencia simplemente no se dibuja.
import { parametrosFigura } from "../../data/apariencia.js";

// Ranura visible según dónde lo lleva (ubicación de rules/reglas.js), no según qué es.
const RANURA_POR_UBICACION = { puesta: "cuerpo", mano: "mano_derecha", funda: "cadera", espalda: "espalda", colgado: "colgado", mochila: null };

// objetosCarga: lo que devuelve cargaDe(id).objetos. Devuelve lo que una figura tiene que mostrar, en orden estable.
// recursosDe(instancia): lo que guarda la partida de ese objeto; de ahí sale de quién era cada pieza de la armadura.
export function equipoVisible(objetosCarga = [], recursosDe = () => null) {
  const manos = [];
  return objetosCarga.flatMap(o => {
    let ranura = RANURA_POR_UBICACION[o.ubicacion];
    if (!ranura) return [];
    if (ranura === "mano_derecha") { ranura = manos.length ? "mano_izquierda" : "mano_derecha"; manos.push(o.id); }
    const { piezas, origen } = recursosDe(o.id) ?? {};
    return [{ instanciaId: o.id, ref: o.ref, nombre: o.nombre, ranura, ...(piezas ? { piezas } : {}), ...(origen ? { origen } : {}) }];
  });
}

let fabricaVisor = null;
// fabrica(contenedor, { miembro, apariencia, equipo, corporacion }) → { actualizar(datos), destruir() }
export function registrarVisor(fabrica) { fabricaVisor = fabrica; }
export function hayVisor3D() { return !!fabricaVisor; }

// Monta la figura en el contenedor. Sin visor 3D registrado, deja el retrato (comportamiento actual).
export function montarFigura(contenedor, datos) {
  if (!fabricaVisor || !contenedor) return { actualizar() {}, destruir() {} };
  contenedor.classList.add("con-visor-3d");
  return fabricaVisor(contenedor, datos);
}

// ---- Qué se ve: cuerpo, skin, piezas y paleta (apariencia_equipo.json). Puro: sin THREE ni DOM, se prueba en Node. ----
// datos: { miembro, apariencia, equipo (equipoVisible), corporacion, prueba? }. apariencia (del miembro, no de las
// reglas; ver src/data/apariencia.js): { cuerpo?, skin?, paleta?, ocultas?, altura?, peso?, complexion?, piel?, pelo?,
// ojos?, peinado?, barba? }. prueba = { piezas: [...] }: piezas que el editor de aspecto enseña sin que se lleven.
export function vestuario(datos = {}, ap = {}) {
  const id = datos.miembro?.id ?? datos.miembro?.base?.id ?? null, propia = datos.apariencia ?? {}, deFicha = (ap.personajes ?? {})[id] ?? {};
  const objetos = ap.objetos ?? {}, piezas = new Set(), deQuien = {}; let skinRopa = null;
  for (const e of datos.equipo ?? []) {
    if (e.ranura === "mochila") continue;
    let ref = e.ref, m = /^armor:blindaje(\d+)$/.exec(ref ?? "");
    if (m && objetos["armor:blindaje"]) ref = +m[1] <= 2 ? objetos["armor:blindaje"].hasta2 : objetos["armor:blindaje"].mas;
    const o = objetos[ref]; if (!o) continue;
    // la ropa y la armadura se ven puestas; una pistola, solo si va en su funda (en la mano no lleva funda a la vista)
    if (ref.startsWith("ranged:") && e.ranura !== "cadera") continue;
    (o.piezas ?? []).forEach(p => { piezas.add(p); const c = (e.piezas?.[p] ?? e.origen)?.corporacion; if (c && (ap.skins ?? {})[c]) deQuien[p] = c; });
    if (o.skin && e.ranura === "cuerpo") skinRopa = o.skin;
  }
  if (Array.isArray(datos.prueba?.piezas)) { piezas.clear(); datos.prueba.piezas.forEach(p => piezas.add(p)); }
  const ocultas = new Set(datos.prueba ? [] : propia.ocultas ?? []), skins = ap.skins ?? {};
  const corp = propia.paleta ?? (skins[datos.corporacion] ? datos.corporacion : "ninguna");
  const cuerpo = propia.cuerpo ?? deFicha.cuerpo ?? "cuerpo_hombre";
  return {
    cuerpo,
    skin: propia.skin ?? skinRopa ?? deFicha.skin ?? "skins/civil.jpg",
    llevadas: [...piezas],                                   // lo que su equipo le pone
    piezas: [...piezas].filter(p => !ocultas.has(p)),        // lo que se ve
    // una pieza que venía de otra corporación conserva sus colores (sin lo que la delate: skins[x].sinMarcas)
    coloresPieza: Object.fromEntries(Object.entries(deQuien).filter(([p]) => piezas.has(p)).map(([p, c]) => [p, { ...skins[c], ...skins[c].sinMarcas }])),
    paleta: corp, colores: skins[corp] ?? skins.ninguna ?? {},
    // cuerpo físico: proporciones de la figura, colores sobre la skin y peinado (sin dato, lo de siempre)
    figura: parametrosFigura(propia, cuerpo),
    tonos: Object.fromEntries(["piel", "pelo", "ojos"].filter(k => propia[k]).map(k => [k, propia[k]])),
    peinado: propia.peinado ?? "de_serie", barba: propia.barba === true,
  };
}
