// Conocimiento, memoria y actitud de los PNJ (K1–K3). Funciones puras sobre
// el estado de la partida (`mundo`), como narrativeClock: no conocen DOM,
// renderer ni módulo concreto, de modo que sirven igual a QS, P1, Teseo o VR.
//
// Separación de capas (docs/SCENE_SCHEMA.md, «PNJ: conocimiento, memoria y actitud»):
// - El mundo (flags, escenas) es lo que sabe el director.
// - mundo.pnj[id] es lo que sabe y recuerda cada PNJ. Solo cambia por
//   percepción, comunicación o acontecimiento programado; nunca se deduce del
//   estado oculto.
// - Los datos fijos (nombre, personalidad, relaciones, objetivos y saber
//   inicial) viven en el perfil del módulo y no se copian al guardado.

// Grado de certeza con que el PNJ sostiene un dato. Una mentira no es un
// grado de certeza: es una línea de diálogo que contradice lo que el PNJ
// sabe (`miente` en el nodo). `falso` marca, solo para el director, que el
// dato no es cierto en el mundo aunque el PNJ lo crea.
export const CERTEZAS = ["hecho", "rumor", "creencia", "sospecha"];

export function pnj(mundo, id) {
  if (typeof id !== "string" || !id) throw new TypeError("Identificador de PNJ inválido");
  mundo.pnj ??= {};
  return mundo.pnj[id] ??= { actitud: null, conocimientos: [], recuerdos: [] };
}

// Crea el estado del PNJ a partir de su perfil la primera vez que aparece.
// Si ya existe (partida guardada, otra escena), no lo toca.
export function sembrar(mundo, perfil) {
  if (!perfil?.id) throw new TypeError("Perfil de PNJ sin id");
  if (mundo.pnj?.[perfil.id]) return mundo.pnj[perfil.id];
  const p = pnj(mundo, perfil.id);
  p.actitud = perfil.actitudInicial ?? null;
  for (const c of perfil.conocimientos ?? []) {
    aprender(mundo, perfil.id, { ...c, via: c.via ?? "previo", escena: null, minuto: null });
  }
  return p;
}

function minutoActual(mundo) {
  return mundo.reloj?.minutos ?? null;
}

// Registra un dato. La primera adquisición conserva procedencia y momento;
// una nueva vía solo puede elevar la certeza a "hecho" (p. ej. un rumor
// confirmado), nunca rebajarla ni borrar la procedencia original.
export function aprender(mundo, npcId, { id, certeza = "hecho", via, fuente = null, escena, minuto, falso = false }) {
  if (typeof id !== "string" || !id) throw new TypeError("Conocimiento sin id");
  if (!CERTEZAS.includes(certeza)) throw new RangeError(`Certeza inválida: ${certeza}`);
  if (typeof via !== "string" || !via) throw new TypeError("Conocimiento sin vía de adquisición");
  const p = pnj(mundo, npcId);
  const previo = p.conocimientos.find(c => c.id === id);
  if (previo) {
    if (certeza === "hecho" && previo.certeza !== "hecho") {
      previo.certeza = "hecho";
      previo.confirmado = { via, fuente, escena: escena ?? mundo.escena ?? null, minuto: minuto ?? minutoActual(mundo) };
    }
    return previo;
  }
  const entrada = { id, certeza, via, fuente, escena: escena === undefined ? (mundo.escena ?? null) : escena,
    minuto: minuto === undefined ? minutoActual(mundo) : minuto };
  if (falso) entrada.falso = true;
  p.conocimientos.push(entrada);
  return entrada;
}

export function conocimiento(mundo, npcId, id) {
  return mundo.pnj?.[npcId]?.conocimientos.find(c => c.id === id) ?? null;
}

export function sabe(mundo, npcId, id, certezas = null) {
  const c = conocimiento(mundo, npcId, id);
  return !!c && (!certezas || certezas.includes(c.certeza));
}

// Recuerdos de interacción: qué ocurrió con quién, no cada frase.
export function recordar(mundo, npcId, { id, con = null, escena, minuto }) {
  if (typeof id !== "string" || !id) throw new TypeError("Recuerdo sin id");
  const p = pnj(mundo, npcId);
  if (p.recuerdos.some(r => r.id === id)) return;
  p.recuerdos.push({ id, con, escena: escena === undefined ? (mundo.escena ?? null) : escena,
    minuto: minuto === undefined ? minutoActual(mundo) : minuto });
}

export function recuerda(mundo, npcId, id) {
  return !!mundo.pnj?.[npcId]?.recuerdos.some(r => r.id === id);
}

export function cambiarActitud(mundo, npcId, actitud) {
  if (typeof actitud !== "string" || !actitud) throw new TypeError("Actitud inválida");
  pnj(mundo, npcId).actitud = actitud;
}

export function actitud(mundo, npcId) {
  return mundo.pnj?.[npcId]?.actitud ?? null;
}

// Requisitos declarativos de escenas y diálogos. Un PNJ ausente no sabe ni
// recuerda nada.
export function cumpleRequisitosPnj(mundo, r) {
  if (!(r.npcKnows ?? []).every(({ npc, id, certeza }) => sabe(mundo, npc, id, certeza ? [].concat(certeza) : null))) return false;
  if ((r.npcIgnores ?? []).some(({ npc, id }) => sabe(mundo, npc, id))) return false;
  if (!(r.npcRemembers ?? []).every(({ npc, id }) => recuerda(mundo, npc, id))) return false;
  if ((r.npcNotRemembers ?? []).some(({ npc, id }) => recuerda(mundo, npc, id))) return false;
  for (const [npc, valores] of Object.entries(r.npcAttitude ?? {})) {
    if (![].concat(valores).includes(actitud(mundo, npc))) return false;
  }
  return true;
}

// Consecuencias declarativas. `fuente` es quien comunica o provoca el dato.
// `momento` ({escena, minuto}) lo fija el reloj para lo ocurrido fuera de
// cámara; por defecto se toman la escena y el minuto actuales.
export function aplicarConsecuenciasPnj(mundo, cons, fuente = null, momento = {}) {
  for (const c of cons.npcLearn ?? []) {
    aprender(mundo, c.npc, { id: c.id, certeza: c.certeza ?? "hecho", via: c.via ?? "comunicado",
      fuente: c.fuente ?? fuente, falso: !!c.falso, ...momento });
  }
  for (const r of cons.npcRemember ?? []) recordar(mundo, r.npc, { id: r.id, con: r.con ?? fuente, ...momento });
  for (const [npc, valor] of Object.entries(cons.npcAttitude ?? {})) cambiarActitud(mundo, npc, valor);
}
