import R from "../../rules/reglasComun.js";
import { figuraDe } from "../../ui/personaje/figuraCache.js";

const SIN_ARMA_DISTANCIA = Object.freeze({
  nombre: "Sin arma a distancia",
  danioBase: 0,
  penetracion: 0,
  tamano: "pequena",
  cadenciaMax: "tiroATiro",
  noDisponible: true
});

const SIN_ARMA_CC = Object.freeze({
  nombre: "Sin armas",
  danioBase: 0,
  fuerzaMinima: 0,
  tamano: "pequena"
});

function maximoHabilidad(habilidades, nombres, fallback = 0) {
  const valores = nombres.map(nombre => habilidades?.[nombre]).filter(Number.isFinite);
  return valores.length ? Math.max(...valores) : fallback;
}

function idMaximoHabilidad(habilidades, nombres) {
  return nombres.filter(nombre => Number.isFinite(habilidades?.[nombre]))
    .sort((a, b) => habilidades[b] - habilidades[a])[0] ?? null;
}

function cadenciaTactica(valor) {
  const clave = String(valor ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, "");
  if (clave === "fuegosostenido") return "fuegoSostenido";
  if (clave === "rafaga") return "rafaga";
  return "tiroATiro";
}

function armaDistanciaDesde(base) {
  if (!base?.arma) return { ...SIN_ARMA_DISTANCIA };
  return {
    nombre: base.arma.nombre ?? "Arma a distancia",
    danioBase: base.arma.danio ?? 0,
    penetracion: base.arma.penetracion ?? 0,
    tamano: base.arma.tamano ?? "pequena",
    cadenciaMax: cadenciaTactica(base.arma.cadenciaMax),
    sistemaPunteria: base.arma.sistemaPunteria === true
  };
}

function armaCCDesde(base) {
  if (!base?.armaCC) return { ...SIN_ARMA_CC };
  return {
    nombre: base.armaCC.nombre ?? "Sin armas",
    danioBase: base.armaCC.danio ?? 0,
    fuerzaMinima: base.armaCC.fuerzaMinima ?? 0,
    tamano: base.armaCC.tamano ?? "pequena"
  };
}

function actorDesdeJugador(jugador, plaza) {
  const base = jugador.base;
  const agilidad = base.atributos?.AGI ?? 0;
  const habilidad = base.atributos?.HAB ?? 0;
  const fuerza = base.atributos?.FUE ?? 0;
  const arma = armaDistanciaDesde(base);
  const municion = jugador.municion ?? {
    cargador: base.arma?.magazineSize ?? 0,
    reserva: base.arma?.ammoReserve ?? 0
  };

  return {
    ...plaza,
    id: base.id,
    nombre: base.nombre,
    esPJ: true,
    habilidadDisparo: maximoHabilidad(jugador.habilidades, ["Distancia Corta", "Distancia Media", "Distancia Larga"], habilidad),
    habilidadCC: maximoHabilidad(jugador.habilidades, ["Arma CC Corta", "Arma CC Media", "Arma CC Larga", "Sin Armas"], Math.max(agilidad, fuerza)),
    habilidadDisparoId: idMaximoHabilidad(jugador.habilidades, ["Distancia Corta", "Distancia Media", "Distancia Larga"]),
    habilidadCCId: idMaximoHabilidad(jugador.habilidades, ["Arma CC Corta", "Arma CC Media", "Arma CC Larga", "Sin Armas"]),
    habilidadEsquivar: maximoHabilidad(jugador.habilidades, ["Esquivar"], agilidad),
    blindaje: base.armadura?.blindaje ?? 0,
    armaPrimaria: arma,
    armaCC: armaCCDesde(base),
    municion: { primaria: { ...municion } },
    vidaActual: { ...jugador.vidaActual },
    base: { ...base, niveles: { ...base.niveles } },
    estadoDisponibilidad: jugador.estadoDisponibilidad ?? "disponible"
  };
}

// Estados de la partida que no pueden combatir; el resto entra «disponible».
const FUERA_DE_COMBATE = new Set(["inconsciente", "muerto", "ausente", "separado"]);

/**
 * La definición táctica del módulo trae vida de referencia; la partida manda.
 * Cada miembro del grupo que exista en gameState entra con su vida, su estado
 * y sus Puntos Épicos reales, y al terminar se devuelven (ver result.js). Sin
 * esto un grupo herido entraba sano y salía sin heridas.
 */
// Carga (CAP02): si va cargado, −20 a Esquivar, al cuerpo a cuerpo y a la Iniciativa. La cuenta es del reglamento
// común (cargaDe de gameState → rules/reglas.js); aquí solo se aplica al entrar, sobre los valores de la definición.
function valoresCarga(base, carga) {
  const pen = id => (carga ? R.penalizadorCarga(id, carga.tramo) : 0);
  return {
    habilidadEsquivar: typeof base.habilidadEsquivar === "number" ? base.habilidadEsquivar + pen("Esquivar") : base.habilidadEsquivar,
    habilidadCC: typeof base.habilidadCC === "number" ? base.habilidadCC + pen(base.habilidadCCId ?? "Sin Armas") : base.habilidadCC,
    penalizadorIniciativa: pen("Iniciativa"),
    carga: carga ? { tramo: carga.tramo, total: carga.total, maxima: carga.maxima } : null
  };
}
function conCarga(actor, carga) {
  // sinCarga: los valores de la definición, para recalcular cuando la carga cambie a mitad de combate.
  const sinCarga = { habilidadEsquivar: actor.habilidadEsquivar, habilidadCC: actor.habilidadCC, habilidadCCId: actor.habilidadCCId };
  return { ...actor, sinCarga, ...valoresCarga(sinCarga, carga) };
}

// La carga cambia durante el combate (recoger, equipar, soltar): se recalcula sobre los valores sin carga y vale para
// las acciones siguientes. Lo ya resuelto no se toca; la Iniciativa nueva entra en el orden de la ronda siguiente.
export function actualizarCargaActor(actor, carga) {
  if (!actor) return actor;
  if (!actor.sinCarga) actor.sinCarga = { habilidadEsquivar: actor.habilidadEsquivar, habilidadCC: actor.habilidadCC, habilidadCCId: actor.habilidadCCId };
  return Object.assign(actor, valoresCarga(actor.sinCarga, carga));
}

export function aplicarEstadoDelGrupo(definition, obtenerMiembro, cargaDe = null) {
  const party = definition.actors.party.map(actor => {
    const m = obtenerMiembro(actor.id);
    if (!m) return actor;
    return {
      ...conCarga(actor, cargaDe ? cargaDe(actor.id) : null),
      vidaActual: { ...m.vidaActual },
      base: { ...actor.base, niveles: { ...(m.base?.niveles ?? actor.base?.niveles) } },
      puntosEpicos: m.puntosEpicosActuales ?? 0,
      estadoDisponibilidad: FUERA_DE_COMBATE.has(m.estadoDisponibilidad) ? m.estadoDisponibilidad : "disponible"
    };
  });
  return { ...definition, actors: { ...definition.actors, party } };
}

/**
 * Inserta el personaje que pilota la persona en la definición táctica sin
 * acoplar el motor a un módulo. Si ya existe, solo actualiza `esPJ`. Si no
 * existe, el módulo debe declarar `playerActorSlotId`: esa plaza aporta la
 * posición inicial y mantiene el tamaño/equilibrio del grupo del encuentro.
 */
export function integrarJugadorEnDefinicion(definition, jugador) {
  const party = definition.actors.party;
  const jugadorId = jugador?.base?.id;
  const indiceExistente = party.findIndex(actor => actor.id === jugadorId);
  let partyAdaptada = party.map(actor => ({ ...actor, esPJ: actor.id === jugadorId }));

  if (jugadorId && indiceExistente < 0 && definition.playerActorSlotId) {
    const indicePlaza = party.findIndex(actor => actor.id === definition.playerActorSlotId);
    if (indicePlaza >= 0) partyAdaptada[indicePlaza] = actorDesdeJugador(jugador, party[indicePlaza]);
  }

  // Retrato y ficha del mapa: los sacados de su figura 3D si existen (figuraCache, con su aspecto y su equipo
  // puesto), si no los de su ficha y del módulo. La ficha del mapa solo tiene pose de reposo: herido o caído lo
  // dicen la vida y el estado, no otra imagen de otra persona.
  const figura = figuraDe(jugadorId);
  const retrato = figura?.retrato ?? jugador?.base?.retrato;
  const actorId = jugador?.base?.id;
  let assets = definition.assets;
  if (retrato) assets = { ...assets, portraits: { ...(assets?.portraits ?? {}), [jugadorId]: retrato } };
  if (figura?.frente && actorId) assets = { ...assets, actors: { ...(assets?.actors ?? {}), [actorId]: { idle: figura.frente } } };
  return {
    ...definition,
    actors: { ...definition.actors, party: partyAdaptada },
    assets
  };
}
