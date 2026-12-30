// Grupo de la partida: quién acompaña al jugador, cómo entró y si sigue. Puro: sin DOM, sin almacenamiento, sin módulo.
//
// Tres cosas distintas que antes eran una sola:
//   candidatos  -> catálogo del módulo y biblioteca del jugador. Solo se consultan; no crean estado en la partida.
//   grupo       -> state.grupo.miembros. Quien se ha incorporado de verdad. Solo estos tienen runtime en state.partyMembers.
//   presentes   -> quienes están en una escena: la lista `availableParty` de su JSON resuelta con presentes().
//
// Las escenas del módulo se escribieron con nombres fijos (["player","bishop","salim"]). El módulo declara esos nombres
// como puestos (module.json, companeros.puestos) y una lista que contiene al jugador y todos los puestos significa «el
// grupo entero». Una lista solo con "player" es solo el jugador, y una referencia suelta a Bishop sigue siendo Bishop.

export const VIAS = ["asignado", "conocido", "contratado"];
// La inconsciencia, las heridas y la muerte viven en estadoDisponibilidad (gameState): no son salidas del grupo.
export const SALIDAS = ["separado", "retirado", "fin_acuerdo"];

export function parejaInicial(config, protagonistaId, candidatos = []) {
  if (!config?.puestos?.length) return null; // el módulo no declara compañeros: se conserva el comportamiento de siempre
  const lista = config.parejas?.[protagonistaId] ?? config.parejas?.["*"] ?? config.puestos;
  const existe = id => candidatos.some(c => c.id === id && !c.fallecido);
  const elegidos = lista.filter(id => id !== protagonistaId && existe(id));
  for (const c of candidatos) {
    if (elegidos.length >= config.puestos.length) break;
    if (c.origen !== "importado" && c.id !== protagonistaId && !c.fallecido && !elegidos.includes(c.id)) elegidos.push(c.id);
  }
  return elegidos.slice(0, config.puestos.length);
}

/** Motivo por el que un reparto no vale, o null. Se comprueba antes de tocar la partida anterior. */
export function errorDeReparto(config, protagonistaId, companeros, candidatos) {
  const c = id => candidatos.find(x => x.id === id);
  if (!c(protagonistaId)) return "El protagonista no está entre los personajes disponibles.";
  if (new Set([protagonistaId, ...companeros]).size !== companeros.length + 1) return "Cada persona solo puede estar una vez en el grupo.";
  const falta = companeros.find(id => !c(id));
  if (falta) return `No se encuentra la ficha de ${falta}.`;
  const caido = [protagonistaId, ...companeros].map(c).find(x => x.fallecido);
  if (caido) return `${caido.nombre} ha fallecido: no puede iniciar aventuras.`;
  if (config?.puestos && companeros.length !== config.puestos.length) return `Hay que elegir ${config.puestos.length} compañeros.`;
  return null;
}

export function crearGrupo(companeros) {
  return { v: 1, miembros: companeros.map(id => ({ id, via: "asignado", estado: "activo" })), operaciones: [], compromisos: [] };
}

export function idsActivos(grupo) { return (grupo?.miembros ?? []).filter(m => m.estado === "activo").map(m => m.id); }

/** Fuera del grupo ahora mismo (se separó, se retiró o terminó su acuerdo). El jugador nunca lo está. */
export function haSalido(grupo, id) { const m = grupo?.miembros?.find(x => x.id === id); return !!m && m.estado !== "activo"; }

export function presentes(lista, grupo, puestos = [], protagonistaId = null) {
  const deGrupo = grupo && puestos.length && lista.includes("player") && puestos.every(p => lista.includes(p));
  const ids = deGrupo ? ["player", ...lista.filter(x => x !== "player" && !puestos.includes(x)), ...idsActivos(grupo)] : lista;
  return [...new Set(ids.map(id => (id === "player" ? protagonistaId : id)))].filter(id => !haSalido(grupo, id));
}

const hecha = (grupo, op) => grupo.operaciones.some(o => o.id === op);

/** Alta de un miembro. `op` identifica la operación: repetirla (recarga, dos pestañas) no hace nada. */
export function alta(grupo, { op, id, via, motivo = null }) {
  if (!op || !id || !VIAS.includes(via)) return { ok: false, motivo: "faltan datos del alta" };
  if (hecha(grupo, op)) return { ok: true, repetida: true };
  const previo = grupo.miembros.find(m => m.id === id);
  if (previo?.estado === "activo") return { ok: false, motivo: "ya está en el grupo" };
  if (previo) Object.assign(previo, { via, estado: "activo", motivo: null });
  else grupo.miembros.push({ id, via, estado: "activo" });
  grupo.operaciones.push({ id: op, tipo: "alta", miembro: id, via, motivo });
  return { ok: true, reencuentro: !!previo };
}

export function baja(grupo, { op, id, salida, motivo = null }) {
  if (!op || !SALIDAS.includes(salida)) return { ok: false, motivo: "faltan datos de la baja" };
  if (hecha(grupo, op)) return { ok: true, repetida: true };
  const m = grupo.miembros.find(x => x.id === id && x.estado === "activo");
  if (!m) return { ok: false, motivo: "no está en el grupo" };
  Object.assign(m, { estado: salida, motivo });
  grupo.operaciones.push({ id: op, tipo: "baja", miembro: id, salida, motivo });
  return { ok: true };
}

// Contrato de acompañamiento (CAP03, «Los tres factores de un contrato»). Lo que falte no se inventa: sin un dato comercial no
// hay oferta. El módulo o el Narrador fijan el precio; aquí nunca se calcula.
const DATOS_CONTRATO = ["encargo", "coste", "anticipo", "pagador", "salida", "incluye"];
export function revisarContrato(oferta, { fondos = 0, rec = null, pot = null } = {}) {
  const faltan = DATOS_CONTRATO.filter(k => oferta?.[k] === undefined || oferta[k] === null || oferta[k] === "");
  if (!oferta?.op || !oferta?.id) faltan.push("identificador");
  if (faltan.length) return { ok: false, motivo: `oferta incompleta: ${faltan.join(", ")}` };
  const { coste, anticipo } = oferta;
  if (![coste, anticipo].every(n => Number.isInteger(n) && n >= 0) || anticipo > coste) return { ok: false, motivo: "importes no válidos" };
  if (oferta.disponible === false || oferta.dispuesto === false) return { ok: false, motivo: oferta.motivoRechazo ?? "no está disponible" };
  if (oferta.rec) {
    const tiene = rec?.[oferta.rec.categoria];
    if (!Number.isFinite(tiene)) return { ok: false, motivo: `no consta el REC ${oferta.rec.categoria} del grupo` };
    if (tiene < oferta.rec.valor) return { ok: false, motivo: `pide REC ${oferta.rec.categoria} ${oferta.rec.valor} y el grupo tiene ${tiene}` };
  }
  if (anticipo > fondos) return { ok: false, motivo: `el anticipo son ${anticipo} PC y hay ${fondos}` };
  // POT es una recomendación: avisa, no impide (CAP03).
  const t = oferta.pot && pot?.[oferta.pot.categoria];
  return { ok: true, aviso: Number.isFinite(t) && t < oferta.pot.valor ? `POT ${oferta.pot.categoria} recomendado ${oferta.pot.valor}; el grupo tiene ${t}` : null };
}

/**
 * Guardados anteriores a state.grupo: tenían runtime de todas las fichas conocidas. Conserva el grupo que de verdad jugaba (el
 * protagonista y los puestos del módulo) y aparta el resto, sin borrarlo. Lo que pudo entrar desde una ficha apartada se
 * devuelve como `ajeno` para que lo decida el jugador; aquí no se corrige nada.
 */
export function migrarGrupo(datos, puestos = []) {
  if (datos.grupo || !puestos.length || !datos.playerCharacterId || !datos.partyMembers) return null;
  const pj = datos.playerCharacterId, dentro = puestos.filter(id => id !== pj && datos.partyMembers[id]);
  const fuera = Object.keys(datos.partyMembers).filter(id => id !== pj && !dentro.includes(id));
  datos.grupo = crearGrupo(dentro);
  if (!fuera.length) return { apartados: [] };
  datos.fichasApartadas = {};
  for (const id of fuera) { datos.fichasApartadas[id] = datos.partyMembers[id]; delete datos.partyMembers[id]; }
  const nombre = id => datos.fichasApartadas[id]?.base?.nombre ?? id;
  const registro = datos.acontecimientos ?? [];
  const saldo = registro.filter(a => a.tipo === "economia" && a.recurso === "pc" && a.motivo === "aventura anterior" && a.participantes?.length && a.participantes.every(id => fuera.includes(id)))
    .map(a => ({ de: a.participantes[0], nombre: nombre(a.participantes[0]), pc: a.delta }));
  const objetos = registro.filter(a => a.tipo === "equipo" && a.accion === "transfiere" && fuera.includes(a.actorId) && !fuera.includes(a.destinoId))
    .map(a => ({ de: a.actorId, nombre: nombre(a.actorId), a: a.destinoId, item: a.item }));
  if (saldo.length || objetos.length) datos.grupo.ajeno = { saldo, objetos };
  return { apartados: fuera, ajeno: datos.grupo.ajeno ?? null };
}
