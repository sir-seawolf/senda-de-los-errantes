import { moduloIdActivo, manifiestoActivo, MODULE_ID_MIGRACION_GUARDADO_ANTIGUO } from "./engine/moduleLoader.js";
import { sincronizarRuntimeImportado, cerrarAventuraImportado, registrarFallecimientoImportado } from "./data/characterVault.js";
import { normalizarContinuidad, diferenciaInventario, puedeIniciarAventura } from "./data/continuidad.js";
import { ingresarEnFondo } from "./data/fondoComun.js";
import { crearRuntimeEscena, leerRuntimeEscena, esRuntimeEscena } from "./engine/sceneRuntime.js";
import R, { EQUIPO } from "./rules/reglasComun.js";
import { dotacionPara } from "./data/dotacionStore.js";
import * as Grupo from "./data/grupo.js";

// Estado central del motor. Un único objeto mutable + suscriptores simples.
//
// Refactor de arquitectura (iteración 2): el estado ya no asume un único
// "personaje" — mantiene un grupo (`partyMembers`) de copias runtime mutables
// sobre los datos base de `characters.json`. Los datos base (atributos, retrato,
// nombre, rol, arma, armadura) NUNCA se duplican ni se mutan: solo se referencian
// desde `base`. Lo único que vive como copia mutable por miembro es lo que puede
// cambiar durante la partida: habilidades (progresión), vida, inventario, Puntos
// Épicos y disponibilidad.
// Prefijo específico y no genérico a propósito: el sitio publicado
// (sir-seawolf.github.io) sirve varios proyectos bajo el mismo origen, y
// localStorage se comparte por origen, no por subcarpeta — una clave como
// "save_v2" podría chocar con cualquier otra página del sitio que también
// use localStorage. Ver docs/PUBLISHING.md.
//
// Iteración 5: el motor ahora carga módulos de contenido — el guardado debe
// distinguir cuál (dos módulos jugados en el mismo navegador no deben
// pisarse el guardado entre sí). Una clave POR MÓDULO, no un contenedor
// único con todos dentro: así escribir el guardado de un módulo nunca
// obliga a releer/reescribir el de los demás. Ver docs/SAVE_MIGRATION.md
// para la clave antigua (anterior a los módulos) y cómo se migra.
const STORAGE_KEY_ANTIGUA = "la_senda_errantes_juego_qs_save_v1";
let espacioSimulacion = "";
// Modalidades (D19): solo una aventura oficial tiene efectos sobre las fichas (evolución, heridas, pertenencias,
// dinero y muerte). Exploración, simulaciones y aventuras experimentales no escriben nada en la biblioteca. Las
// partidas oficiales siguen cerradas hasta la validación del autor: sin habilitarlas, una «oficial» se juega
// como experimental. Solo el autor (o las pruebas) las abre con configurarPartidasOficiales(true).
let oficialesHabilitadas = false;
export function configurarPartidasOficiales(habilitar) { oficialesHabilitadas = !!habilitar; }
export function efectosOficiales() { return !espacioSimulacion && oficialesHabilitadas && state.modalidad === "oficial"; }
export function aislarSimulacion(id) {
  if (state.moduloId || espacioSimulacion || !/^[a-z0-9_-]+$/.test(id)) throw new Error("Sesión incompatible");
  espacioSimulacion = "sim_" + id + "_";
}
function claveGuardado(moduleId) {
  return `${espacioSimulacion}la_senda_module_${moduleId}_save_v1`;
}

// Dos canales de notificación separados a propósito:
//   - `listenersEscena`: SOLO navegación (cambiarEscena/iniciarPartida). Provoca
//     un remount completo de #scenario. Debe ser rara.
//   - `listenersFicha`: cualquier otra mutación (inventario, flags, vida, PE,
//     progreso). Solo refresca la ficha lateral, NUNCA #scenario — de lo
//     contrario un combate o una persecución en curso (con su propio bucle de
//     requestAnimationFrame y estado local en closures) se desmontaría a mitad
//     de ejecución cada vez que algo tan trivial como coger un objeto disparase
//     un cambio de estado.
const listenersEscena = new Set();
const listenersFicha = new Set();

export const state = {
  moduloId: null,           // id del módulo activo — ver src/engine/moduleLoader.js
  moduloVersion: null,
  playerCharacterId: null,
  partyMembers: {},        // id -> runtime (ver crearRuntimeDesdeBase); solo quien se ha incorporado a la partida
  grupo: null,             // quién acompaña al jugador y cómo entró — ver src/data/grupo.js
  posicion: "callejon",
  escena: "module_select",
  entrySpawnId: null,       // punto de llegada solicitado al cambiar entre localizaciones Tiled
  flags: {},                // banderas genéricas que leen/escriben las escenas JSON
  enemigosActivos: [],
  objetosDescubiertos: [],
  pistasDescubiertas: [],
  decisiones: [],
  resources: {},            // contadores narrativos declarativos (PC, tiempo, favores...)
  historialTiradas: [],     // log de tiradas — ver registrarTirada()
  mejoras: [],              // mejoras de habilidad acreditadas — ver registrarMejora(); las fiscaliza characterAudit
  acontecimientos: [],      // equipo, munición, dinero y Moira acreditados — ver registrarAcontecimiento(); ídem
  mapaDescubierto: {},      // fog-of-war del minimapa: { "x,y": true }
  progresoEscenas: {},      // estado reanudable propio de renderers: { escenaId: datos JSON-safe }
  estadoPersecucion: null,
  estadoCombate: null,
  finalTipo: null
};

// Munición (Combat UX & Resources 0.2): cargador/reserva separados, solo
// para armas a distancia que declaren magazineSize en su base — un arma
// cuerpo a cuerpo (o un actor sin arma a distancia) no tiene concepto de
// munición y `municion` se queda en null (ver docs/AMMO_SYSTEM.md, "armas
// sin munición" — nunca un hack por módulo, el motor ya lo distingue por
// dato). ammoReserve ausente cuenta como 0, nunca como "infinita".
function municionInicialDesdeArma(arma) {
  if (!arma || arma.magazineSize === undefined) return null;
  return { cargador: arma.magazineSize, reserva: arma.ammoReserve ?? 0 };
}

// Organizar la dotacion desde «Mis personajes» sin partida: un miembro temporal, sin tocar ni guardar la partida.
let gestionFuera = null;
export function prepararDotacionFueraDePartida(base) {
  const previo = { partyMembers: state.partyMembers, playerCharacterId: state.playerCharacterId, grupo: state.grupo };
  const miembro = crearRuntimeDesdeBase(base);
  gestionFuera = previo;
  state.partyMembers = { [base.id]: miembro };
  state.grupo = null;
  state.playerCharacterId = base.id;
  return { miembro, terminar() { if (gestionFuera !== previo) return; Object.assign(state, previo); gestionFuera = null; } };
}

function crearRuntimeDesdeBase(base) {
  // Un personaje importado que sobrevivió a otra aventura empieza como la terminó (src/data/continuidad.js).
  const previa = base.origen === "importado" ? normalizarContinuidad(base.continuidad, base) : null;
  const inventario = previa ? [...previa.inventario] : [...base.equipo];
  const inventarioRefs = previa ? previa.inventarioRefs.map((r, i) => r ?? base.equipoIds?.[base.equipo.indexOf(inventario[i])] ?? null)
    : inventario.map((_, indice) => base.equipoIds?.[indice] ?? null);
  const inventarioInstancias = inventario.map((_, indice) => `${base.id}:${indice}:${inventarioRefs[indice] ?? "item"}`);
  return {
    baseId: base.id,
    base,                                       // referencia de solo lectura a characters.json
    habilidades: { ...base.habilidades },        // copia mutable: aquí escribe la progresión
    vidaActual: previa ? { ...previa.vidaActual } : { ...base.niveles },
    puntosEpicosActuales: previa ? previa.puntosEpicos : base.puntosEpicos,
    inventario,
    // Identificador de definición alineado por instancia con `inventario`.
    // El texto sigue siendo presentación; las reglas solo podrán enlazar un
    // objeto cuando el módulo declare este id estable de forma explícita.
    inventarioRefs,
    inventarioInstancias,
    recursosEquipo: {},
    equipoEstados: (dotacionPara(base.id, inventario) ?? inventario.map((item, i) => previa?.equipoEstados[i] ?? estadoInicialDeEquipo(base, item))),
    estadoDisponibilidad: "disponible",          // disponible | separado | herido | inconsciente | ocupado | ausente
    municion: previa?.municion ? { ...previa.municion } : municionInicialDesdeArma(base.arma),
    cobertura: 0                                 // nivel de cobertura activo (src/rules/cover.js) — por combatiente, no un booleano global de la escena (ver docs/COMBAT_UX.md)
  };
}

// equipado: puesto (armadura) o en su funda · en_uso: en la mano · guardado: dentro de la mochila · colgado: de la mochila (+50 % de volumen, a mano).
const ESTADOS_EQUIPO = new Set(["equipado", "guardado", "en_uso", "colgado"]);

function estadoInicialDeEquipo(base, item) {
  const nombre = String(item).toLocaleLowerCase("es");
  const referencias = [base?.arma?.nombre, base?.armaCC?.nombre, base?.armadura?.nombre]
    .filter(Boolean).map(valor => String(valor).toLocaleLowerCase("es"));
  return referencias.some(ref => ref !== "sin arma" && nombre.includes(ref)) ? "equipado" : "guardado";
}

function asegurarEquipoEstado(miembro) {
  const inventario = miembro.inventario || [];
  if (!Array.isArray(miembro.equipoEstados)) {
    const legado = miembro.equipoEstado || {};
    miembro.equipoEstados = inventario.map(item => ESTADOS_EQUIPO.has(legado[item]) ? legado[item] : estadoInicialDeEquipo(miembro.base, item));
    delete miembro.equipoEstado;
  }
  while (miembro.equipoEstados.length < inventario.length) {
    const indice = miembro.equipoEstados.length;
    miembro.equipoEstados.push(estadoInicialDeEquipo(miembro.base, inventario[indice]));
  }
  miembro.equipoEstados.length = inventario.length;

  if (!Array.isArray(miembro.inventarioRefs)) miembro.inventarioRefs = [];
  while (miembro.inventarioRefs.length < inventario.length) miembro.inventarioRefs.push(null);
  miembro.inventarioRefs.length = inventario.length;
  if (!Array.isArray(miembro.inventarioInstancias)) miembro.inventarioInstancias = [];
  while (miembro.inventarioInstancias.length < inventario.length) {
    const indice = miembro.inventarioInstancias.length;
    miembro.inventarioInstancias.push(`legacy:${miembro.baseId}:${indice}:${miembro.inventarioRefs[indice] ?? "item"}`);
  }
  miembro.inventarioInstancias.length = inventario.length;
  miembro.recursosEquipo ||= {};
}

// Migración de saves anteriores a esta iteración (punto 26 del encargo):
// una partida guardada antes de que existiera `municion`/`cobertura` en el
// runtime no los tiene — Object.assign(state, datos) en cargar() sobrescribe
// state.partyMembers entero con lo guardado, así que hay que rellenarlos
// después de cargar, nunca antes. Nunca revienta una partida antigua: si al
// personaje ya guardado le falta municion, se le da una carga completa
// nueva (no hay munición "gastada" que preservar de antes de que el sistema
// existiera) a partir de la propia arma que el save ya tenía serializada.
function migrarRecursosCombateSiFalta() {
  Object.values(state.partyMembers).forEach(m => {
    if (m.municion === undefined) m.municion = municionInicialDesdeArma(m.base?.arma);
    if (m.cobertura === undefined) m.cobertura = 0;
    asegurarEquipoEstado(m);
  });
}

// Arranca una partida nueva. `candidatos` es el catálogo (pregenerados y biblioteca): solo el protagonista y sus
// compañeros reciben estado; las demás fichas no aportan dinero, habilidades, conocimientos ni equipo.
// Sin `companeros` se usa la pareja que propone el módulo; si el módulo no declara compañeros, entran todos los candidatos.
// Todo se comprueba antes de tocar el estado: un reparto que no vale deja la partida como estaba.
export function iniciarPartida(candidatos, playerBaseId, { modalidad = "aventura", companeros } = {}) {
  const jugador = candidatos.find(p => p.id === playerBaseId);
  if (jugador && !puedeIniciarAventura(jugador)) throw new Error(`${jugador.nombre} ha fallecido: no puede iniciar aventuras.`);
  const manifest = manifiestoActivo();
  const config = manifest?.companeros ?? null;
  const elegidos = companeros ?? (jugador ? Grupo.parejaInicial(config, playerBaseId, candidatos) : null);
  if (companeros) {
    const error = Grupo.errorDeReparto(config, playerBaseId, companeros, candidatos);
    if (error) throw new Error(error);
  }
  const reparto = elegidos ? [playerBaseId, ...elegidos].map(id => candidatos.find(c => c.id === id)) : candidatos;
  const runtimes = Object.fromEntries(reparto.map(base => [base.id, crearRuntimeDesdeBase(base)]));
  state.moduloId = moduloIdActivo();
  state.moduloVersion = manifest?.version ?? null;
  state.partyMembers = runtimes;
  state.grupo = elegidos ? Grupo.crearGrupo(elegidos) : null;
  delete state.fichasApartadas;
  state.playerCharacterId = playerBaseId;
  state.modalidad = espacioSimulacion ? "simulacion" : modalidad === "oficial" && oficialesHabilitadas ? "oficial" : "aventura";
  state.flags = {};
  delete state.reloj;
  delete state.pnj;
  delete state.taller;
  state.objetosDescubiertos = [];
  state.pistasDescubiertas = [];
  state.decisiones = [];
  state.resources = {};
  state.registros = {};
  state.historialTiradas = [];
  state.mejoras = [];
  state.acontecimientos = [];
  Object.values(state.partyMembers).forEach(acreditarAventuraAnterior);
  // Una partida nueva sustituye a propósito a la guardada.
  state.revision = state.moduloId ? revisionEnDisco(state.moduloId) : 0;
  delete state.tiradaPendiente;
  state.mapaDescubierto = {};
  state.progresoEscenas = {};
  state.entrySpawnId = null;
  state.finalTipo = null;
  notificarEscena();
}

// Lo que se trae de la aventura anterior queda acreditado frente a la ficha, como cualquier otro cambio: así
// fiscalizarPartida lo explica (y no es un atajo para cambiar equipo, dinero ni munición sin pasar por el registro).
function acreditarAventuraAnterior(m) {
  const previa = m.base?.origen === "importado" ? normalizarContinuidad(m.base.continuidad, m.base) : null;
  if (!previa) return;
  const motivo = "aventura anterior";
  const { adquiere, pierde } = diferenciaInventario(m.base.equipo, m.inventario);
  pierde.forEach(item => registrarAcontecimiento("equipo", { actorId: m.baseId, accion: "pierde", item, motivo }));
  adquiere.forEach(item => registrarAcontecimiento("equipo", { actorId: m.baseId, accion: "adquiere", item, origen: motivo }));
  const inicial = municionInicialDesdeArma(m.base.arma), ahora = m.municion;
  const gastada = inicial && ahora ? (inicial.cargador + inicial.reserva) - (ahora.cargador + ahora.reserva) : 0;
  if (gastada > 0) registrarAcontecimiento("municion", { actorId: m.baseId, consumo: gastada, origen: motivo });
  const peGastados = (m.base.puntosEpicos ?? 0) - m.puntosEpicosActuales;
  if (peGastados > 0) registrarAcontecimiento("moira", { actorId: m.baseId, gasto: peGastados, motivo });
  if (previa.saldoPC) {
    state.resources.pc = (Number(state.resources.pc) || 0) + previa.saldoPC;
    registrarAcontecimiento("economia", { recurso: "pc", delta: previa.saldoPC, motivo, participantes: [m.baseId] });
  }
  const nivel = nivelHeridaDe(m);
  if (nivel !== "sano") m.estadoDisponibilidad = "herido";
}

/** Cierre de una aventura que el personaje ha sobrevivido: cada importado vivo guarda lo que se lleva a la siguiente.
 *  El dinero del grupo (resources.pc) solo se asigna si juega solo: el reparto entre varios lo decide la mesa. */
export function cerrarAventura() {
  if (!efectosOficiales()) return 0;
  const miembros = Object.values(state.partyMembers);
  const pc = Number(state.resources?.pc) || 0;
  if (miembros.length === 1) return cerrarAventuraImportado(miembros[0], { moduloId: state.moduloId, saldoPC: pc }) ? 1 : 0;
  // En grupo, lo ganado o perdido en esta aventura va al fondo común (src/data/fondoComun.js); cada personaje conserva
  // el saldo que traía. resources.pc ya incluye esos saldos (acreditados al empezar): solo entra la diferencia.
  const traido = miembros.reduce((t, m) => t + (normalizarContinuidad(m.base?.continuidad, m.base)?.saldoPC ?? 0), 0);
  const cerrados = miembros.filter(m => cerrarAventuraImportado(m, { moduloId: state.moduloId })).length;
  ingresarEnFondo(pc - traido, { modulo: state.moduloId, participantes: miembros.map(m => m.baseId) });
  return cerrados;
}

export function obtenerJugador() {
  return state.partyMembers[state.playerCharacterId] || null;
}

export function obtenerMiembro(id) {
  if (id === "player") return obtenerJugador();
  return state.partyMembers[id] || null;
}

// Apariencia del personaje (cuerpo, piel, paleta, piezas que se ha quitado a la vista): solo cómo se ve, nunca sus reglas.
export function establecerApariencia(miembroId, cambios = {}) {
  const miembro = obtenerMiembro(miembroId);
  if (!miembro) return null;
  miembro.apariencia = { ...(miembro.apariencia ?? miembro.base?.apariencia ?? {}), ...cambios };
  return miembro.apariencia;
}

export function estadoEquipoDe(miembroId, item, indice = -1) {
  const miembro = obtenerMiembro(miembroId);
  if (!miembro || !miembro.inventario.includes(item)) return null;
  asegurarEquipoEstado(miembro);
  const posicion = indice >= 0 && miembro.inventario[indice] === item ? indice : miembro.inventario.indexOf(item);
  return miembro.equipoEstados[posicion] ?? null;
}

export function referenciaEquipoDe(miembroId, item, indice = -1) {
  const miembro = obtenerMiembro(miembroId);
  if (!miembro || !miembro.inventario.includes(item)) return null;
  asegurarEquipoEstado(miembro);
  const posicion = indice >= 0 && miembro.inventario[indice] === item ? indice : miembro.inventario.indexOf(item);
  return miembro.inventarioRefs[posicion] ?? null;
}

export function equipamientoActivoDe(miembroId, prefijo) {
  const miembro = obtenerMiembro(miembroId);
  if (!miembro) return [];
  asegurarEquipoEstado(miembro);
  return miembro.inventario.flatMap((item, indice) => {
    const referencia = miembro.inventarioRefs[indice];
    const estado = miembro.equipoEstados[indice];
    if (!referencia?.startsWith(`${prefijo}:`) || !["equipado", "en_uso"].includes(estado)) return [];
    const instanciaId = miembro.inventarioInstancias[indice];
    return [{ item, indice, referencia, estado, instanciaId, recursos: miembro.recursosEquipo[instanciaId] ?? null }];
  });
}

export function actualizarRecursosEquipo(miembroId, instanciaId, recursos) {
  const miembro = obtenerMiembro(miembroId);
  if (!miembro || !instanciaId || !miembro.inventarioInstancias?.includes(instanciaId) || !recursos || typeof recursos !== "object") return false;
  asegurarEquipoEstado(miembro);
  // Las mejoras del arma son suyas: quien solo actualiza la munición no las borra.
  const { mods, origen, piezas, runas } = miembro.recursosEquipo[instanciaId] ?? {};
  miembro.recursosEquipo[instanciaId] = { ...(mods ? { mods } : {}), ...(origen ? { origen } : {}), ...(piezas ? { piezas } : {}), ...(runas ? { runas } : {}), ...structuredClone(recursos) };
  const referencia = miembro.inventarioRefs[miembro.inventarioInstancias.indexOf(instanciaId)];
  const mismaDefinicionBase = referencia?.split(":")[1] === miembro.base?.arma?.equipoId?.split(":")[1];
  if (mismaDefinicionBase && recursos.municion) {
    const total = m => (m?.cargador ?? 0) + (m?.reserva ?? 0);
    const consumo = total(miembro.municion) - total(recursos.municion);
    if (consumo) registrarAcontecimiento("municion", { actorId: miembro.baseId, consumo, origen: "tactico" });
    miembro.municion = { ...recursos.municion };
  }
  notificarFicha();
  guardar();
  return true;
}

// --- Carga (CAP02). Todo el cálculo vive en el reglamento común (rules/reglas.js + rules/catalogoEquipo.js);
// aquí solo se traduce el inventario del miembro a la lista de objetos que esas reglas evalúan.
function entradasCarga(miembro, estados = miembro.equipoEstados) {
  // vol propio de la instancia (un lote de munición recogido) en recursosEquipo; si no, el del catálogo.
  return miembro.inventario.map((item, i) => {
    const id = miembro.inventarioInstancias?.[i] ?? `${miembro.baseId}:${i}`;
    return { id, ref: miembro.inventarioRefs?.[i] ?? null, nombre: item, estado: estados[i], vol: miembro.recursosEquipo?.[id]?.vol };
  });
}
function objetosCargaDe(miembro, estados, extra = null) {
  const entradas = entradasCarga(miembro, estados);
  return EQUIPO.aObjetosCarga(extra ? [...entradas, extra] : entradas);
}
function evaluarCargaMiembro(miembro, estados, extra) {
  const a = miembro.base?.atributos || {};
  return R.evaluarCarga(objetosCargaDe(miembro, estados, extra), a.FUE || 0, a.CON || 0);
}

// Carga actual de un miembro: { total, libre, maxima, tramo, penalizador, mochilas, problemas, valida, objetos }.
export function cargaDe(miembroId) {
  const miembro = obtenerMiembro(miembroId);
  if (!miembro) return null;
  asegurarEquipoEstado(miembro);
  return { ...evaluarCargaMiembro(miembro), objetos: objetosCargaDe(miembro) };
}

// Penalizador de carga para una habilidad (−20 en el tramo cargado a las habilidades físicas de CAP02).
export function penalizadorCargaDe(miembroId, skillId, dificultaFisicamente = false) {
  const carga = cargaDe(miembroId);
  return carga ? R.penalizadorCarga(skillId, carga.tramo, dificultaFisicamente) : 0;
}

function estadosTrasCambio(miembro, posicion, estado) {
  const estados = [...miembro.equipoEstados];
  const referencia = miembro.inventarioRefs[posicion];
  if (["equipado", "en_uso"].includes(estado) && referencia) {
    const categoria = referencia.split(":", 1)[0];
    if (["ranged", "melee", "armor"].includes(categoria)) {
      miembro.inventarioRefs.forEach((otraReferencia, otraPosicion) => {
        if (otraPosicion !== posicion && otraReferencia?.startsWith(`${categoria}:`) && ["equipado", "en_uso"].includes(estados[otraPosicion])) {
          estados[otraPosicion] = "guardado";
        }
      });
    }
  }
  estados[posicion] = estado;
  return estados;
}

// ¿Puede ponerse ese objeto en ese estado sin que la mochila rebose ni se pase de la carga máxima? { ok, motivos, carga }
export function comprobarEstadoEquipo(miembroId, item, estado, indice = -1) {
  const miembro = obtenerMiembro(miembroId);
  if (!miembro || !miembro.inventario.includes(item) || !ESTADOS_EQUIPO.has(estado)) return { ok: false, motivos: ["Ese objeto no está en el inventario."], carga: null };
  asegurarEquipoEstado(miembro);
  const posicion = indice >= 0 && miembro.inventario[indice] === item ? indice : miembro.inventario.indexOf(item);
  return R.cambioPermitido(evaluarCargaMiembro(miembro), evaluarCargaMiembro(miembro, estadosTrasCambio(miembro, posicion, estado)));
}

export function establecerEstadoEquipo(miembroId, item, estado, indice = -1) {
  const miembro = obtenerMiembro(miembroId);
  if (!miembro || !miembro.inventario.includes(item) || !ESTADOS_EQUIPO.has(estado)) return false;
  asegurarEquipoEstado(miembro);
  const posicion = indice >= 0 && miembro.inventario[indice] === item ? indice : miembro.inventario.indexOf(item);
  const estados = estadosTrasCambio(miembro, posicion, estado);
  if (!R.cambioPermitido(evaluarCargaMiembro(miembro), evaluarCargaMiembro(miembro, estados)).ok) return false;
  miembro.equipoEstados = estados;
  notificarFicha();
  guardar();
  return true;
}

// Dónde le cabe a un miembro un objeto nuevo: dentro de la mochila, si no colgado, si no en la mano. null si no puede cargarlo.
function estadoQueCabe(miembro, item, referencia, instanciaId, vol) {
  const antes = evaluarCargaMiembro(miembro);
  for (const estado of ["guardado", "colgado", "en_uso"]) {
    const despues = evaluarCargaMiembro(miembro, undefined, { id: instanciaId, ref: referencia, nombre: item, estado, vol });
    if (R.cambioPermitido(antes, despues).ok) return { estado, carga: despues };
  }
  return null;
}

// ¿Dónde lo llevaría si lo coge? { ok, estado, motivos, carga } — para el registro de caídos y el reparto de botín.
export function comprobarRecogida(miembroId, item, referencia = null, vol = undefined) {
  const miembro = obtenerMiembro(miembroId);
  if (!miembro) return { ok: false, estado: null, motivos: ["Nadie para cargarlo."], carga: null };
  asegurarEquipoEstado(miembro);
  const r = estadoQueCabe(miembro, item, referencia, "recogida:prueba", vol);
  if (r) return { ok: true, estado: r.estado, motivos: [], carga: r.carga };
  const a = miembro.base?.atributos || {};
  return { ok: false, estado: null, motivos: [`No le cabe: pasaría de su carga máxima (${R.capacidadCarga(a.FUE || 0, a.CON || 0).maxima} vol.).`], carga: null };
}

// Registro de caídos: coger una pieza del botín (EQUIPO.botinDe). Entra donde quepa (mochila, colgado, mano);
// si no cabe, no se coge y se queda en el suelo. Los créditos van al fondo común. Todo queda acreditado.
export function recogerBotin(miembroId, pieza, origen = null) {
  const miembro = obtenerMiembro(miembroId);
  if (!miembro || !pieza) return { ok: false, estado: null, motivos: ["Nadie para cogerlo."] };
  if (pieza.creditos > 0) {
    state.resources ||= {};
    state.resources.pc = (Number(state.resources.pc) || 0) + pieza.creditos;
    registrarAcontecimiento("economia", { recurso: "pc", delta: pieza.creditos, motivo: `registro de ${origen ?? "un caído"}`, participantes: [miembro.baseId] });
    notificarFicha(); guardar();
    return { ok: true, estado: "fondos", motivos: [] };
  }
  asegurarEquipoEstado(miembro);
  const instanciaId = `botin:${miembro.baseId}:${Date.now().toString(36)}:${miembro.inventario.length}:${pieza.ref ?? "item"}`;
  const volPropio = pieza.ref && pieza.vol != null && pieza.vol !== EQUIPO.objeto(pieza.ref).vol ? pieza.vol : undefined;
  const cabe = estadoQueCabe(miembro, pieza.nombre, pieza.ref ?? null, instanciaId, volPropio);
  if (!cabe) return { ...comprobarRecogida(miembroId, pieza.nombre, pieza.ref ?? null, volPropio), ok: false };
  miembro.inventario.push(pieza.nombre);
  miembro.equipoEstados.push(cabe.estado);
  miembro.inventarioRefs.push(pieza.ref ?? null);
  miembro.inventarioInstancias.push(instanciaId);
  if (pieza.municion || volPropio !== undefined) miembro.recursosEquipo[instanciaId] = { ...(pieza.municion ? { municion: { reserva: pieza.municion.balas, cargador: 0 }, para: pieza.municion.arma, cargas: pieza.municion.cargas } : {}), ...(volPropio !== undefined ? { vol: volPropio } : {}) };
  // De quién era la armadura, sus piezas cambiadas, las mejoras y las runas viajan con el objeto.
  const suyo = { ...(pieza.recursos?.origen ? { origen: pieza.recursos.origen } : pieza.dotacion ? { origen: { ...pieza.dotacion, procedencia: origen ? `registro de ${origen}` : null } } : {}), ...(pieza.recursos?.piezas ? { piezas: pieza.recursos.piezas } : {}), ...(pieza.recursos?.mods?.length ? { mods: pieza.recursos.mods } : {}), ...(pieza.recursos?.runas?.length ? { runas: pieza.recursos.runas } : {}) };
  if (Object.keys(suyo).length) miembro.recursosEquipo[instanciaId] = { ...miembro.recursosEquipo[instanciaId], ...structuredClone(suyo) };
  registrarAcontecimiento("equipo", { actorId: miembro.baseId, accion: "adquiere", item: pieza.nombre, origen: origen ? `registro de ${origen}` : "registro" });
  notificarFicha(); guardar();
  return { ok: true, estado: cabe.estado, motivos: [], carga: cabe.carga };
}

// --- Registro de caídos (regla en rules/reglas.js: planRegistro). Lo que queda en el cuerpo se guarda por caído:
// lo que no se coge, o no cabe, sigue en el suelo y se puede volver a por ello.
export function abrirRegistro(caidoId, ficha, nombre = ficha?.nombre ?? caidoId) {
  state.registros ||= {};
  if (!state.registros[caidoId]) {
    state.registros[caidoId] = { nombre, piezas: EQUIPO.botinDe(ficha).map((p, i) => ({ ...p, idx: i, fallos: [] })) };
    guardar();
  }
  return state.registros[caidoId];
}

// Qué puede hacer este miembro con cada pieza, con calma o en combate. Lo oculto que ya buscó y no encontró, no lo vuelve a buscar.
export function planDeRegistro(caidoId, miembroId, modo = "calma") {
  const reg = state.registros?.[caidoId];
  if (!reg) return [];
  return R.planRegistro(reg.piezas, modo).map(p => p.acceso === "tirada" && modo === "calma" && p.fallos?.includes(miembroId)
    ? { ...p, acceso: "no", motivo: "Ya lo buscaste y no diste con ello; otro quizá sí." } : p);
}

// Coger una pieza. exito: el resultado de la tirada si el plan la pedía (la hace la interfaz con rollDisplay).
// { ok, estado, motivos, encontrado } — encontrado: si era oculta y ya se sabe que está, aunque no quepa.
export function cogerDelRegistro(caidoId, idx, miembroId, modo = "calma", exito = null) {
  const reg = state.registros?.[caidoId];
  const pieza = reg?.piezas.find(p => p.idx === idx);
  if (!pieza) return { ok: false, motivos: ["Ya no está."] };
  const plan = planDeRegistro(caidoId, miembroId, modo).find(p => p.idx === idx);
  if (plan.acceso === "no") return { ok: false, motivos: [plan.motivo] };
  if (plan.acceso === "tirada" && !exito) {
    // Con prisa se pasa por alto, pero se puede volver con calma; con calma, ese miembro ya no lo encuentra.
    if (modo === "calma") pieza.fallos.push(miembroId);
    guardar();
    return { ok: false, motivos: [modo === "combate" ? "Con las prisas se te pasa." : "No encuentras nada más."] };
  }
  if (pieza.visibilidad === "oculto") { pieza.visibilidad = "a_la_vista"; pieza.encontrado = true; }
  const r = recogerBotin(miembroId, pieza, reg.nombre);
  if (r.ok) reg.piezas = reg.piezas.filter(p => p !== pieza);
  guardar();
  return { ...r, nombre: pieza.nombre, encontrado: !!pieza.encontrado };
}

// El registro entero de una vez (lo que hace la interfaz): una tirada de Alerta como mucho. Devuelve qué se cogió,
// qué no cabe (se queda en el suelo), cuánto se pasó por alto y qué se encontró de lo escondido.
export function ejecutarRegistro(caidoId, miembroId, modo = "calma", tirada = null, alerta = 0) {
  const reg = state.registros?.[caidoId];
  const salida = { cogidas: [], noCaben: [], pasadas: 0, ocultasEncontradas: [], noDisponibles: [] };
  if (!reg) return salida;
  const plan = planDeRegistro(caidoId, miembroId, modo);
  const res = R.resolverRegistro(plan, tirada, alerta);
  for (const idx of res.pasadas) {
    const p = reg.piezas.find(x => x.idx === idx);
    if (p && modo === "calma") p.fallos.push(miembroId);
    if (p && p.visibilidad !== "oculto") salida.pasadas++;
  }
  for (const idx of res.noDisponibles) { const p = plan.find(x => x.idx === idx); if (p && p.visibilidad !== "oculto") salida.noDisponibles.push({ nombre: p.nombre, motivo: p.motivo }); }
  for (const idx of res.coger) {
    const r = cogerDelRegistro(caidoId, idx, miembroId, modo, true);
    const nombre = r.ok ? null : reg.piezas.find(x => x.idx === idx)?.nombre;
    if (r.ok) salida.cogidas.push({ nombre: r.nombre, estado: r.estado });
    else salida.noCaben.push({ nombre, motivo: r.motivos?.[0] });
    if (r.encontrado) salida.ocultasEncontradas.push(r.nombre ?? nombre);
  }
  guardar();
  return salida;
}

// Soltar al suelo de la escena: queda como un montón que se puede volver a registrar (evidente, sin tirada).
export function dejarEnSuelo(miembroId, item, indice = -1) {
  const pieza = soltarEquipo(miembroId, item, indice);
  if (!pieza) return null;
  const id = `suelo:${state.escena ?? "aqui"}`;
  state.registros ||= {};
  const reg = state.registros[id] ||= { nombre: "el suelo", piezas: [] };
  const idx = reg.piezas.reduce((m, p) => Math.max(m, p.idx + 1), 0);
  reg.piezas.push({ ...pieza, idx, fallos: [], visibilidad: "evidente", lento: false });
  guardar();
  return { id, pieza };
}

// Piezas que quedan en un cuerpo o en el suelo (para pintar el botón «Registrar» solo si queda algo).
export function quedaEnRegistro(caidoId) { return (state.registros?.[caidoId]?.piezas.length ?? 0) > 0; }

// Soltar un objeto al suelo (para hacer sitio). Devuelve la pieza soltada, que se puede volver a recoger.
export function soltarEquipo(miembroId, item, indice = -1) {
  const miembro = obtenerMiembro(miembroId);
  if (!miembro) return null;
  asegurarEquipoEstado(miembro);
  const i = indice >= 0 && miembro.inventario[indice] === item ? indice : miembro.inventario.indexOf(item);
  if (i < 0) return null;
  const ref = miembro.inventarioRefs[i] ?? null, inst = miembro.inventarioInstancias[i];
  for (const lista of [miembro.inventario, miembro.inventarioRefs, miembro.equipoEstados, miembro.inventarioInstancias]) lista.splice(i, 1);
  const recursos = inst ? miembro.recursosEquipo[inst] : null;
  if (inst) delete miembro.recursosEquipo[inst];
  registrarAcontecimiento("equipo", { actorId: miembro.baseId, accion: "pierde", item, motivo: "suelta" });
  notificarFicha(); guardar();
  const d = EQUIPO.objeto(ref);
  return { ref, nombre: item, tipo: d.tipo, vol: recursos?.vol ?? d.vol, recursos, ...(recursos?.municion ? { municion: { arma: recursos.para, balas: recursos.municion.reserva + (recursos.municion.cargador || 0), cargas: recursos.cargas } } : {}) };
}

export function transferirEquipo(origenId, destinoId, item, indiceOrigen = -1) {
  const origen = obtenerMiembro(origenId);
  const destino = obtenerMiembro(destinoId);
  const indice = indiceOrigen >= 0 && origen?.inventario[indiceOrigen] === item ? indiceOrigen : (origen?.inventario.indexOf(item) ?? -1);
  if (!origen || !destino || origen === destino || indice < 0) return false;
  asegurarEquipoEstado(origen);
  asegurarEquipoEstado(destino);
  const cabe = estadoQueCabe(destino, item, origen.inventarioRefs[indice] ?? null, origen.inventarioInstancias[indice], origen.recursosEquipo?.[origen.inventarioInstancias[indice]]?.vol);
  if (!cabe) return false;
  origen.inventario.splice(indice, 1);
  origen.equipoEstados.splice(indice, 1);
  const referencia = origen.inventarioRefs.splice(indice, 1)[0] ?? null;
  const instanciaId = origen.inventarioInstancias.splice(indice, 1)[0];
  const recursos = instanciaId ? origen.recursosEquipo[instanciaId] : null;
  if (instanciaId) delete origen.recursosEquipo[instanciaId];
  destino.inventario.push(item);
  destino.equipoEstados.push(cabe.estado);
  destino.inventarioRefs.push(referencia);
  destino.inventarioInstancias.push(instanciaId ?? `transfer:${destino.baseId}:${destino.inventario.length - 1}:${referencia ?? "item"}`);
  if (recursos) destino.recursosEquipo[destino.inventarioInstancias.at(-1)] = recursos;
  registrarAcontecimiento("equipo", { actorId: origen.baseId, accion: "transfiere", item, destinoId: destino.baseId });
  notificarFicha();
  guardar();
  return true;
}

// Estados que impiden delegar una acción en ese miembro. "herido" queda FUERA
// a propósito: en el QS, Herido es un penalizador de −10 a las habilidades
// (CAP03 / QUICKSTART línea 230), no una incapacitación — un compañero herido
// sigue pudiendo actuar, solo que peor. Los estados narrativos de verdad
// ausente son los que bloquean la delegación.
const ESTADOS_NO_DELEGABLES = new Set(["inconsciente", "ausente", "separado", "ocupado", "muerto"]);

// Ids de quienes están en una escena según su lista (`availableParty` o `executors`): resuelve "player" y los puestos.
function idsPresentes(lista) {
  return Grupo.presentes(lista, state.grupo, manifiestoActivo()?.companeros?.puestos ?? [], state.playerCharacterId);
}

// Quiénes forman el grupo en la escena, aunque no puedan actuar (un inconsciente
// viaja y paga su pasaje); solo quedan fuera los muertos y quien se ha marchado.
export function miembrosDelGrupo(idsListaEscena = []) {
  return idsPresentes(idsListaEscena)
    .map(id => state.partyMembers[id])
    .filter(m => m && m.estadoDisponibilidad !== "muerto");
}

// Miembros presentes en la escena actual (según su lista `availableParty`,
// deduplicada — "player" se resuelve al elegido) y mecánicamente disponibles
// para ejecutar o recibir una acción delegada.
export function miembrosDisponibles(idsListaEscena = []) {
  return idsPresentes(idsListaEscena)
    .map(id => state.partyMembers[id])
    .filter(m => m && !ESTADOS_NO_DELEGABLES.has(m.estadoDisponibilidad));
}

// Todos los que siguen en la partida (incluye heridos, inconscientes y caídos; excluye a quien se marchó).
export function integrantes() {
  return Object.values(state.partyMembers).filter(m => !Grupo.haSalido(state.grupo, m.baseId));
}

/** Lo sabe alguien que sigue en el grupo. Quien se ha marchado se lleva lo que sabe. */
export function grupoSabe(prueba) {
  const vale = typeof prueba === "function" ? prueba : k => k === prueba;
  return integrantes().some(m => m.conocimientos?.some(vale));
}

const nombreDe = id => state.partyMembers[id]?.base?.nombre ?? id;

/** Incorpora a un PNJ con su propia ficha. `op` hace que repetir la operación no dé otra alta. */
export function incorporarCompanero(base, { op, via = "conocido", motivo = null } = {}) {
  if (!state.grupo || !base?.id || base.fallecido) return { ok: false, motivo: "no puede incorporarse" };
  if (base.id === state.playerCharacterId) return { ok: false, motivo: "es el protagonista" };
  if (state.partyMembers[base.id]?.estadoDisponibilidad === "muerto") return { ok: false, motivo: "ha muerto" };
  const r = Grupo.alta(state.grupo, { op, id: base.id, via, motivo });
  if (!r.ok || r.repetida) return r;
  // En un reencuentro se recupera el mismo individuo, con sus heridas y su memoria.
  state.partyMembers[base.id] ??= crearRuntimeDesdeBase(base);
  registrarAcontecimiento("grupo", { operacion: op, accion: "alta", actorId: base.id, via, motivo });
  notificarFicha(); guardar();
  return r;
}

/** Contrato de acompañamiento: alta y anticipo en la misma operación, o ninguna de las dos. */
export function contratarCompanero(base, oferta, { rec = null, pot = null } = {}) {
  if (state.grupo?.operaciones.some(o => o.id === oferta?.op)) return { ok: true, repetida: true };
  const fondos = (Number(state.resources?.pc) || 0) + (obtenerJugador()?.base?.creditos ?? 0);
  const v = Grupo.revisarContrato(oferta, { fondos, rec, pot });
  if (!v.ok) return v;
  if (oferta.id !== base?.id) return { ok: false, motivo: "la oferta es de otra persona" };
  const r = incorporarCompanero(base, { op: oferta.op, via: "contratado", motivo: oferta.encargo });
  if (!r.ok || r.repetida) return r;
  state.grupo.compromisos.push({ op: oferta.op, id: base.id, encargo: oferta.encargo, coste: oferta.coste, pendiente: oferta.coste - oferta.anticipo, pagador: oferta.pagador, salida: oferta.salida, incluye: oferta.incluye });
  if (oferta.anticipo) pagarDelGrupo(oferta.anticipo, `anticipo · ${nombreDe(base.id)}`);
  notificarFicha(); guardar();
  return { ...r, aviso: v.aviso };
}

function pagarDelGrupo(pc, motivo) {
  state.resources ||= {};
  state.resources.pc = (Number(state.resources.pc) || 0) - pc;
  registrarAcontecimiento("economia", { recurso: "pc", delta: -pc, motivo, participantes: [state.playerCharacterId] });
}

/** Paga lo que queda de un contrato. Una sola vez. */
export function liquidarContrato(op) {
  const c = state.grupo?.compromisos.find(x => x.op === op);
  if (!c) return { ok: false, motivo: "no hay contrato" };
  if (!c.pendiente) return { ok: true, repetida: true };
  if ((Number(state.resources?.pc) || 0) + (obtenerJugador()?.base?.creditos ?? 0) < c.pendiente) return { ok: false, motivo: "no hay fondos" };
  const pc = c.pendiente; c.pendiente = 0;
  pagarDelGrupo(pc, `pago final · ${nombreDe(c.id)}`);
  notificarFicha(); guardar();
  return { ok: true };
}

/** Sale del grupo con lo suyo: nada pasa al jugador y lo que se le deba queda anotado en compromisos. */
export function despedirCompanero(id, { op, salida = "separado", motivo = null } = {}) {
  if (!state.grupo) return { ok: false, motivo: "la partida no tiene grupo" };
  const r = Grupo.baja(state.grupo, { op, id, salida, motivo });
  if (!r.ok || r.repetida) return r;
  registrarAcontecimiento("grupo", { operacion: op, accion: "baja", actorId: id, salida, motivo });
  notificarFicha(); guardar();
  return r;
}

/** Decisión del jugador sobre lo que un guardado antiguo recibió de fichas que no jugaban (src/data/grupo.js, migrarGrupo). */
export function resolverAjeno(retirar) {
  const ajeno = state.grupo?.ajeno;
  if (!ajeno) return false;
  if (retirar) {
    for (const { pc, nombre } of ajeno.saldo) {
      state.resources.pc = (Number(state.resources.pc) || 0) - pc;
      registrarAcontecimiento("economia", { recurso: "pc", delta: -pc, motivo: `devolución · ${nombre} no juega esta partida`, participantes: [state.playerCharacterId] });
    }
    for (const { a, item } of ajeno.objetos) {
      const m = state.partyMembers[a], i = m?.inventario.indexOf(item) ?? -1;
      if (i < 0) continue;
      asegurarEquipoEstado(m);
      const instancia = m.inventarioInstancias[i];
      for (const lista of [m.inventario, m.inventarioRefs, m.equipoEstados, m.inventarioInstancias]) lista.splice(i, 1);
      delete m.recursosEquipo[instancia];
      registrarAcontecimiento("equipo", { actorId: a, accion: "pierde", item, motivo: "devolución" });
    }
  }
  state.grupo.ajenoResuelto = retirar ? "retirado" : "conservado";
  delete state.grupo.ajeno;
  notificarFicha(); guardar();
  return true;
}

export function establecerDisponibilidad(miembroId, estado) {
  const m = obtenerMiembro(miembroId);
  if (!m) return;
  m.estadoDisponibilidad = estado;
  // Muerte definitiva en aventura oficial: se registra en la ficha en el momento (no depende de llegar al final).
  if (estado === "muerto" && efectosOficiales()) registrarFallecimientoImportado(m, { moduloId: state.moduloId, escena: state.escena });
  notificarFicha();
  guardar();
}

export function esJugador(id) {
  return id === "player" || id === state.playerCharacterId;
}

export function nombreVisible(miembroRuntime) {
  return miembroRuntime.base.nombre;
}

export function registrarDecision(texto) {
  state.decisiones.push(texto);
  guardar();
}

export function descubrirObjeto(nombre) {
  if (!state.objetosDescubiertos.includes(nombre)) state.objetosDescubiertos.push(nombre);
  guardar();
}

export function descubrirPista(texto) {
  if (!state.pistasDescubiertas.includes(texto)) state.pistasDescubiertas.push(texto);
  guardar();
}

export function establecerFlag(nombre, valor = true) {
  state.flags[nombre] = valor;
}

export function tieneFlag(nombre) {
  return !!state.flags[nombre];
}

export function obtenerProgresoEscena(escenaId) {
  const entrada = state.progresoEscenas?.[escenaId] ?? null;
  // Compatibilidad con el contrato antiguo usado por dialogue: los sobres
  // nuevos exponen sus datos y los guardados previos conservan su forma.
  return esRuntimeEscena(entrada) ? structuredClone(entrada.data) : entrada;
}

export function guardarProgresoEscena(escenaId, progreso) {
  state.progresoEscenas ||= {};
  state.progresoEscenas[escenaId] = structuredClone(progreso);
  guardar();
}

export function limpiarProgresoEscena(escenaId) {
  if (!state.progresoEscenas?.[escenaId]) return;
  delete state.progresoEscenas[escenaId];
  guardar();
}

export function obtenerRuntimeEscena(escenaId, renderer) {
  return leerRuntimeEscena(state.progresoEscenas?.[escenaId], renderer);
}

export function guardarRuntimeEscena(escenaId, renderer, datos) {
  if (typeof escenaId !== "string" || !escenaId) return false;
  try {
    state.progresoEscenas ||= {};
    state.progresoEscenas[escenaId] = crearRuntimeEscena(renderer, datos);
    guardar();
    return true;
  } catch (_error) {
    return false;
  }
}

export function limpiarRuntimeEscena(escenaId, renderer = null) {
  const entrada = state.progresoEscenas?.[escenaId];
  if (!entrada || (renderer && esRuntimeEscena(entrada) && entrada.renderer !== renderer)) return false;
  delete state.progresoEscenas[escenaId];
  guardar();
  return true;
}

// Munición (Combat UX & Resources 0.2) — mutaciones centralizadas aquí,
// igual que gastarPuntoEpico/aplicarDanio, para que combat.js solo orqueste
// turnos y nunca toque el estado del combatiente directamente.
export function tieneMunicionPara(miembroId, cantidad) {
  const m = obtenerMiembro(miembroId);
  return !!(m?.municion && m.municion.cargador >= cantidad);
}

export function consumirMunicion(miembroId, cantidad) {
  const m = obtenerMiembro(miembroId);
  if (!m?.municion || m.municion.cargador < cantidad) return false;
  m.municion.cargador -= cantidad;
  registrarAcontecimiento("municion", { actorId: m.baseId, consumo: cantidad, origen: "combate" });
  notificarFicha();
  guardar();
  return true;
}

// Nunca crea munición: solo mueve reserva -> cargador hasta el máximo del
// arma. Devuelve cuánto se transfirió realmente (0 si no había nada que
// recargar, para que la UI pueda decir "no hace falta"/"sin reserva").
export function recargarArma(miembroId) {
  const m = obtenerMiembro(miembroId);
  if (!m?.municion) return 0;
  const magazineSize = m.base?.arma?.magazineSize ?? m.municion.cargador;
  const hueco = Math.max(0, magazineSize - m.municion.cargador);
  const transferido = Math.min(hueco, m.municion.reserva);
  m.municion.cargador += transferido;
  m.municion.reserva -= transferido;
  if (transferido) delete m.municion.pen; // la reserva es munición normal
  notificarFicha();
  guardar();
  return transferido;
}

export function establecerCobertura(miembroId, nivel) {
  const m = obtenerMiembro(miembroId);
  if (!m) return;
  m.cobertura = nivel;
  notificarFicha();
  guardar();
}

export function gastarPuntoEpico(miembroId = "player", motivo = null) {
  const m = obtenerMiembro(miembroId);
  if (!m || m.puntosEpicosActuales <= 0) return false;
  m.puntosEpicosActuales -= 1;
  registrarAcontecimiento("moira", { actorId: m.baseId, gasto: 1, motivo });
  notificarFicha();
  guardar();
  return true;
}

// Acredita una mejora de habilidad (crítico o pifia, progression.js) con el id
// real del personaje. Es el respaldo que exige fiscalizarEvolucion: sin
// registro, una subida en el guardado se considera sin origen.
export function registrarMejora(miembroId, progreso, contexto = {}) {
  if (!progreso?.skillId || !Number.isFinite(progreso.incremento)) return;
  state.mejoras ||= [];
  state.mejoras.push({ orden: state.mejoras.length + 1, actorId: miembroId, skillId: progreso.skillId,
    anterior: progreso.anterior, incremento: progreso.incremento, motivo: progreso.motivo,
    escena: contexto.escena ?? state.escena ?? null, origen: contexto.origen ?? "tirada",
    ...(contexto.programa ? { programa: contexto.programa } : {}) });
}

// Acredita un acontecimiento con efecto sobre lo que la partida oficial
// conserva: equipo que entra, sale o cambia de manos, munición consumida,
// ingresos y gastos, y Moira gastada. Mismo patrón que registrarMejora; se
// llama solo desde los puntos que ya mutan ese estado, y characterAudit
// reconcilia el guardado contra el catálogo más este registro.
export function registrarAcontecimiento(tipo, datos = {}) {
  state.acontecimientos ||= [];
  state.acontecimientos.push({ orden: state.acontecimientos.length + 1, tipo, ...datos, escena: datos.escena ?? state.escena ?? null });
}

// Registra una tirada en el historial. `entrada` ya trae los campos calculados
// por rules/dice.js más contexto (escena, actor, habilidad, progreso).
export function registrarTirada(entrada) {
  state.historialTiradas.push({ orden: state.historialTiradas.length + 1, ...entrada });
  // Una tirada con progresión ya ha mutado las habilidades runtime antes de
  // llegar aquí. Refrescar la ficha ahora hace visible el nuevo valor sin
  // esperar a otra acción o cambio de escena.
  if (entrada.progreso) notificarFicha();
  guardar();
}

export function aplicarDanio(miembroId, localizacion, danioFinal) {
  const m = obtenerMiembro(miembroId);
  if (!m || !Number.isFinite(danioFinal) || danioFinal <= 0) return false;
  let restante = danioFinal;
  for (const nivel of ["sano", "herido", "tullido"]) {
    if (restante <= 0) break;
    const disponible = m.vidaActual[nivel];
    const consumido = Math.min(disponible, restante);
    m.vidaActual[nivel] -= consumido;
    restante -= consumido;
  }
  if (nivelHeridaDe(m) !== "sano") m.estadoDisponibilidad = m.estadoDisponibilidad === "disponible" ? "herido" : m.estadoDisponibilidad;
  notificarFicha();
  guardar();
  const vidaRestante = m.vidaActual.sano + m.vidaActual.herido + m.vidaActual.tullido;
  return restante > 0 || vidaRestante <= 0; // true = golpe mortal (Tullido a 0 o daño sobrante)
}

export function nivelHeridaDe(miembroRuntime) {
  const v = miembroRuntime.vidaActual;
  const base = miembroRuntime.base.niveles;
  if (v.sano === 0 && v.herido === 0 && v.tullido < base.tullido) return "tullido";
  if (v.sano === 0) return "herido";
  return "sano";
}

// Compatibilidad: la mayoría de pantallas solo necesitan el nivel del jugador.
export function nivelHeridaActual() {
  const j = obtenerJugador();
  return j ? nivelHeridaDe(j) : "sano";
}

export function cambiarEscena(nombre, { spawnId = null } = {}) {
  state.escena = nombre;
  // Las escenas que no declaran destino limpian cualquier llegada anterior.
  // Así una transición narrativa normal nunca hereda por accidente el spawn
  // de una localización panorámica visitada antes.
  state.entrySpawnId = spawnId;
  notificarEscena();
  guardar();
}

// Fuerza un refresco de SOLO la ficha lateral + guardado tras mutar el estado
// directamente (p.ej. empujar al inventario o marcar un flag). Nunca remonta
// la escena en curso — ver comentario junto a los sets de listeners arriba.
export function actualizar() {
  notificarFicha();
  guardar();
}

export function suscribirEscena(fn) {
  listenersEscena.add(fn);
  return () => listenersEscena.delete(fn);
}

export function suscribirFicha(fn) {
  listenersFicha.add(fn);
  return () => listenersFicha.delete(fn);
}

function notificarEscena() {
  for (const fn of listenersEscena) fn(state);
}

function notificarFicha() {
  for (const fn of listenersFicha) fn(state);
}

// Revisión del guardado en una clave pequeña aparte: si otra pestaña ha
// guardado la misma partida después que esta, esta no la pisa (la última en
// escribir borraría progreso y registro ajenos). Un fallo de almacenamiento
// tampoco bloquea el juego, pero queda visible en estadoGuardado().
let resultadoGuardado = { ok: true, motivo: null };
const claveRevision = moduleId => `${claveGuardado(moduleId)}:rev`;
function revisionEnDisco(moduleId) {
  try { return Number(localStorage.getItem(claveRevision(moduleId))) || 0; } catch (e) { return 0; }
}
function anotarGuardado(ok, motivo = null) {
  if (!ok && resultadoGuardado.motivo !== motivo) console.warn(`Partida sin guardar: ${motivo}`);
  resultadoGuardado = { ok, motivo };
  return ok;
}
export function estadoGuardado() {
  return { ...resultadoGuardado, revision: state.revision ?? 0 };
}

export function guardar() {
  // Sin módulo activo (pantalla de selección de módulos) no hay nada propio
  // de una partida que guardar todavía.
  if (!state.moduloId || gestionFuera) return false;
  try {
    if (efectosOficiales()) Object.values(state.partyMembers).forEach(miembro => sincronizarRuntimeImportado(miembro));
    const enDisco = revisionEnDisco(state.moduloId);
    if (enDisco > (state.revision ?? 0)) return anotarGuardado(false, "otra pestaña ha guardado esta partida después; recarga para continuar");
    state.revision = enDisco + 1;
    localStorage.setItem(claveGuardado(state.moduloId), JSON.stringify(state));
    localStorage.setItem(claveRevision(state.moduloId), String(state.revision));
    return anotarGuardado(true);
  } catch (e) {
    // localStorage puede no estar disponible (file://) o estar lleno — no bloquear el juego por esto.
    return anotarGuardado(false, "el navegador no permite guardar");
  }
}

// Ambas funciones operan sobre el módulo actualmente CARGADO (moduloIdActivo(),
// fijado por moduleLoader.cargarModulo() al entrar desde el selector de
// módulos) — así "Continuar partida" en el menú de un módulo solo ve el
// guardado de ESE módulo, nunca el de otro.
export function hayPartidaGuardada() {
  const moduleId = moduloIdActivo();
  if (!moduleId) return false;
  try {
    return !!localStorage.getItem(claveGuardado(moduleId));
  } catch (e) {
    return false;
  }
}

/** Quién y dónde, para «Continuar». Solo lee. */
export function resumenGuardado() {
  try {
    const d = JSON.parse(localStorage.getItem(claveGuardado(moduloIdActivo())));
    if (!d?.partyMembers?.[d.playerCharacterId]) return null;
    Grupo.migrarGrupo(d, manifiestoActivo()?.companeros?.puestos ?? []);
    const nombre = id => d.partyMembers[id]?.base?.nombre;
    return { protagonista: nombre(d.playerCharacterId), grupo: Grupo.idsActivos(d.grupo).map(nombre).filter(Boolean), escena: d.escena };
  } catch { return null; }
}

export function cargar() {
  const moduleId = moduloIdActivo();
  if (!moduleId) return false;
  try {
    const raw = localStorage.getItem(claveGuardado(moduleId));
    if (!raw) return false;
    const datos = JSON.parse(raw);
    const migrado = Grupo.migrarGrupo(datos, manifiestoActivo()?.companeros?.puestos ?? []);
    // Copia íntegra del guardado antiguo antes de que nadie lo sobrescriba. Si no cabe, no se continúa: se perdería.
    if (migrado?.apartados.length && !localStorage.getItem(claveGuardado(moduleId) + "_antes_grupo")) localStorage.setItem(claveGuardado(moduleId) + "_antes_grupo", raw);
    delete state.grupo;
    delete state.fichasApartadas;
    delete state.reloj;
    delete state.pnj;
    delete state.taller;
    delete state.tiradaPendiente;
    Object.assign(state, datos);
    state.progresoEscenas ||= {};
    state.mejoras ||= [];
    state.acontecimientos ||= [];
    // Lo recién leído es lo último que hay: esta pestaña pasa a ser la vigente.
    state.revision = Math.max(state.revision ?? 0, revisionEnDisco(moduleId));
    migrarRecursosCombateSiFalta();
    notificarEscena();
    return true;
  } catch (e) {
    return false;
  }
}

export function borrarGuardado() {
  const moduleId = moduloIdActivo();
  if (!moduleId) return;
  try { localStorage.removeItem(claveGuardado(moduleId)); } catch (e) {}
}

// Cierre atómico de una partida terminada: borra primero el guardado y
// navega sin pasar por cambiarEscena(), porque esa función guarda después de
// notificar. Usarla aquí recrearía inmediatamente un save vacío y haría que
// el menú ofreciese una falsa opción "Continuar partida".
export function cerrarPartidaDefinitiva(destino = "menu") {
  const moduleId = moduloIdActivo() || state.moduloId;
  if (moduleId) {
    try { localStorage.removeItem(claveGuardado(moduleId)); } catch (e) {}
  }
  state.partyMembers = {};
  state.grupo = null;
  delete state.fichasApartadas;
  state.playerCharacterId = null;
  state.finalTipo = null;
  state.escena = destino;
  state.entrySpawnId = null;
  state.moduloId = null;
  state.moduloVersion = null;
  notificarEscena();
}

// Migración del guardado de la iteración 4 (anterior al concepto de módulo,
// ver docs/SAVE_MIGRATION.md). Se ejecuta una sola vez al arrancar la app,
// antes de mostrar cualquier pantalla — si existe la clave antigua y NO
// existe ya la nueva del módulo de migración, copia los datos añadiendo
// moduloId/moduloVersion y BORRA la clave antigua (política documentada:
// no se conserva, para no reintentar la migración en cada arranque ni dejar
// datos duplicados obsoletos). Si la clave nueva ya existe, no hace nada
// (no pisa una partida ya migrada o empezada de cero en el módulo).
export function migrarGuardadoAntiguoSiExiste() {
  try {
    const antiguo = localStorage.getItem(STORAGE_KEY_ANTIGUA);
    if (!antiguo) return false;
    const claveNueva = claveGuardado(MODULE_ID_MIGRACION_GUARDADO_ANTIGUO);
    if (localStorage.getItem(claveNueva)) {
      localStorage.removeItem(STORAGE_KEY_ANTIGUA);
      return false;
    }
    const datos = JSON.parse(antiguo);
    datos.moduloId = MODULE_ID_MIGRACION_GUARDADO_ANTIGUO;
    datos.moduloVersion = datos.moduloVersion ?? "migrado";
    localStorage.setItem(claveNueva, JSON.stringify(datos));
    localStorage.removeItem(STORAGE_KEY_ANTIGUA);
    return true;
  } catch (e) {
    return false;
  }
}
