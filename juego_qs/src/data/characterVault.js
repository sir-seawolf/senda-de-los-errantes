import { normalizeCharacter } from "./adapters/characterImport.js";
import { continuidadDeMiembro } from "./continuidad.js";

const STORAGE_KEY = "la_senda_personajes_importados_v1";
const SCHEMA_VERSION = 1;

function storageDisponible(storage) {
  return storage && typeof storage.getItem === "function" && typeof storage.setItem === "function";
}

function escribirPersonajes(personajes, storage) {
  storage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: SCHEMA_VERSION, characters: personajes }));
}

export function listarPersonajesImportados(storage = globalThis.localStorage) {
  if (!storageDisponible(storage)) return [];
  try {
    const datos = JSON.parse(storage.getItem(STORAGE_KEY) || "null");
    const personajes = Array.isArray(datos) ? datos : datos?.schemaVersion === SCHEMA_VERSION ? datos.characters : [];
    if (!Array.isArray(personajes)) return [];
    return personajes.flatMap(personaje => {
      try {
        return [normalizeCharacter(personaje)];
      } catch (_error) {
        return [];
      }
    });
  } catch (_error) {
    return [];
  }
}

export function guardarPersonajeImportado(personaje, storage = globalThis.localStorage) {
  if (!storageDisponible(storage) || !personaje?.id || personaje.origen !== "importado") return false;
  try {
    const personajes = listarPersonajesImportados(storage);
    const copia = normalizeCharacter(personaje);
    const indice = personajes.findIndex(p => p.id === copia.id);
    // La muerte definitiva no se deshace reimportando una ficha anterior con el mismo id.
    if (indice >= 0 && personajes[indice].fallecido && !copia.fallecido) copia.fallecido = personajes[indice].fallecido;
    if (indice >= 0) personajes[indice] = copia;
    else personajes.push(copia);
    escribirPersonajes(personajes, storage);
    return true;
  } catch (_error) {
    return false;
  }
}

export function eliminarPersonajeImportado(id, storage = globalThis.localStorage) {
  if (!storageDisponible(storage) || typeof id !== "string") return false;
  try {
    const personajes = listarPersonajesImportados(storage);
    const restantes = personajes.filter(personaje => personaje.id !== id);
    if (restantes.length === personajes.length) return false;
    escribirPersonajes(restantes, storage);
    return true;
  } catch (_error) {
    return false;
  }
}

export function renombrarPersonajeImportado(id, nombre, storage = globalThis.localStorage) {
  if (!storageDisponible(storage) || typeof id !== "string" || typeof nombre !== "string") return false;
  try {
    const personajes = listarPersonajesImportados(storage);
    const indice = personajes.findIndex(personaje => personaje.id === id);
    if (indice < 0) return false;
    // El id es la identidad estable usada por partidas guardadas. Renombrar
    // solo cambia la etiqueta visible para no dejar referencias huérfanas.
    personajes[indice] = normalizeCharacter({ ...personajes[indice], nombre: nombre.trim() });
    escribirPersonajes(personajes, storage);
    return true;
  } catch (_error) {
    return false;
  }
}

export function serializarPersonajeImportado(id, storage = globalThis.localStorage) {
  if (typeof id !== "string") return null;
  const personaje = listarPersonajesImportados(storage).find(candidato => candidato.id === id);
  if (!personaje) return null;
  return JSON.stringify({
    ...personaje,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString()
  }, null, 2);
}

// Parte del registro guardado (no de la copia que viaja en la partida): así no se pisan el aspecto ni la
// continuidad que se hayan guardado después de empezar.
function registroActual(base, storage) {
  return listarPersonajesImportados(storage).find(p => p.id === base.id) ?? base;
}

export function sincronizarRuntimeImportado(miembroRuntime, storage = globalThis.localStorage) {
  if (miembroRuntime?.base?.origen !== "importado") return false;
  return guardarPersonajeImportado({
    ...registroActual(miembroRuntime.base, storage),
    habilidades: { ...miembroRuntime.habilidades }
  }, storage);
}

/** Muerte definitiva en una aventura oficial: queda en la ficha y el personaje sigue en la biblioteca como fallecido. */
export function registrarFallecimientoImportado(miembroRuntime, { moduloId = null, escena = null } = {}, storage = globalThis.localStorage) {
  if (miembroRuntime?.base?.origen !== "importado") return false;
  const actual = registroActual(miembroRuntime.base, storage);
  if (actual.fallecido) return true;
  return guardarPersonajeImportado({
    ...actual,
    habilidades: { ...miembroRuntime.habilidades },
    fallecido: { fecha: new Date().toISOString(), modulo: moduloId, escena }
  }, storage);
}

/** Cierre de aventura: si sobrevivió, guarda lo que se lleva a la siguiente (heridas, PE, pertenencias, munición, dinero). */
export function cerrarAventuraImportado(miembroRuntime, { moduloId = null, saldoPC = null } = {}, storage = globalThis.localStorage) {
  if (miembroRuntime?.base?.origen !== "importado" || miembroRuntime.estadoDisponibilidad === "muerto") return false;
  const actual = registroActual(miembroRuntime.base, storage);
  return guardarPersonajeImportado({
    ...actual,
    habilidades: { ...miembroRuntime.habilidades },
    continuidad: continuidadDeMiembro(miembroRuntime, { moduloId, saldoPC, anterior: actual.continuidad })
  }, storage);
}
