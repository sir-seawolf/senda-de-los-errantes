// tallerPartida.js — el taller dentro de una partida: mejora el arma que llevas y fabrica munición para ella.
// Las cuentas son de rules/taller.js. Aquí solo se une con el inventario, el dinero, el reloj y el registro de la partida.
// EXPERIMENTAL: no se ofrece en partidas oficiales. La mejora vive en recursosEquipo[instancia].mods: viaja con el arma si se presta o se suelta.
import { state, obtenerMiembro, integrantes, efectosOficiales, recogerBotin, registrarAcontecimiento, comprobarRecogida, equipamientoActivoDe, actualizar } from "../gameState.js";
import { avanzar as pasarMinutos } from "../engine/narrativeClock.js";
import { valorDeHabilidad } from "../rules/skills.js";
import { TALLER as T } from "../rules/reglasComun.js";

const PRECIO_CARGADOR = 20;            // CAP04d, NX-7: munición energética estándar, 20 PC/carga. Las demás no tienen precio publicado: no se ofrecen
export const TRABAJOS = ["mira", "teleobjetivo", "zoom", "visor", "arma_dano", "municion"];
const PORTATIL = T.CANON.LUGAR.portatil.mod;   // −10 con un kit
const deposito = () => (state.taller ??= T.deposito({ v: 2, n: 0, piezas: [], fichas: {}, objetos: {}, sitios: {} }));
const clave = ref => ref?.split(":").slice(1).join(":") || null;
const indiceDe = (m, inst) => m?.inventarioInstancias?.indexOf(inst) ?? -1;
const recursosDe = (m, inst) => m?.recursosEquipo?.[inst] ?? {};
const HABILIDAD = { armeria: "Armería", mecanica: "Mecánica" };

/** El arma a distancia de la ficha con sus mejoras y la munición cargada. Sin nada montado devuelve la de la ficha, tal cual. */
export function armaEnUso(miembro) {
  const arma = miembro?.base?.arma; if (!arma) return null;
  const mia = equipamientoActivoDe(miembro.baseId, "ranged").find(e => clave(e.referencia) === clave(arma.equipoId));
  return T.armaMontada(arma, mia?.recursos?.mods, miembro.municion?.pen);
}

/** Quien trabaja: el mejor armero del grupo que esté disponible, y solo si alguien lleva el kit de herramientas. */
export function armero() {
  const gente = integrantes().filter(m => m.estadoDisponibilidad === "disponible");
  const kit = gente.some(m => m.inventarioRefs?.includes("gear:kitHerramientas"));
  const mejor = gente.map(m => ({ m, ...valorDeHabilidad(m.habilidades, "Armería") })).sort((a, b) => b.valor - a.valor)[0];
  return mejor ? { id: mejor.m.baseId, nombre: mejor.m.base.nombre, valor: mejor.valor, skillId: mejor.skillId, kit } : null;
}
export const fondosTaller = () => (Number(state.resources?.pc) || 0) + (obtenerMiembro("player")?.base?.creditos ?? 0);

/** El objeto del taller se rehace cada vez desde el inventario: manda lo que lleva el arma, no una copia. */
function objetoDe(D, m, inst) {
  const i = indiceDe(m, inst); if (i < 0) return null;
  const o = D.objetos[inst] ?? T.objeto(D, { id: inst, pde: T.EXPERIMENTAL.PDE.pistola, total: T.EXPERIMENTAL.PDE.pistola, familia: "arma", calidad: "estandar" }); // catálogo y producción en serie: Estándar (CAP04d §5)
  o.mods = recursosDe(m, inst).mods ?? []; return o;
}
export const proyectoDe = inst => Object.values(state.taller?.proyectos ?? {}).find(p => T.vivo(p) && (p.objeto === inst || p.para === inst)) ?? null;

/** Por qué no se puede. Lista vacía: se puede. */
export function impedimentos(miembroId, inst, trabajo) {
  const m = obtenerMiembro(miembroId), F = T.CANON.TRABAJOS[trabajo], quien = armero();
  if (efectosOficiales()) return ["las partidas oficiales no usan todavía el taller"];
  if (indiceDe(m, inst) < 0 || !m.inventarioRefs[indiceDe(m, inst)]?.startsWith("ranged:")) return ["esa arma no está aquí"];
  if (!quien) return ["no hay nadie que pueda trabajar"];
  const L = []; if (!quien.kit) L.push("hace falta un kit de herramientas");
  if (F.piezas !== "basico") L.push("con un kit solo se hacen trabajos simples: pide un taller de campaña");
  const D = deposito(); objetoDe(D, m, inst); if (proyectoDe(inst)) L.push("ya hay un proyecto abierto con esta arma");
  const ficha = m.base?.arma, suya = ficha && clave(ficha.equipoId) === clave(m.inventarioRefs[indiceDe(m, inst)]);
  if (["mira", "teleobjetivo"].includes(trabajo) && suya && ficha.sistemaPunteria === true) L.push("esta arma ya permite Apuntar: no ganarías nada");
  if (F.que === "fabricar" && !suya) L.push("no consta su cargador");
  const pc = F.parte ? Math.ceil(PRECIO_CARGADOR * F.parte) : F.precio; if (fondosTaller() < pc) L.push(`cuesta ${pc} PC y hay ${fondosTaller()}`);
  return [...new Set([...L, ...T.impedimentos(D, { trabajo, objeto: F.que === "mejorar" ? inst : null, precioComercial: PRECIO_CARGADOR, valor: quien.valor }).filter(x => !x.startsWith("ya hay"))])];
}

/** Paga los materiales y los deja reservados en el trabajo. Todo o nada. */
export function empezar(miembroId, inst, trabajo) {
  const no = impedimentos(miembroId, inst, trabajo); if (no.length) return { ok: false, motivos: no };
  const D = deposito(), F = T.CANON.TRABAJOS[trabajo], quien = armero();
  const p = T.proyectar(D, { trabajo, objeto: F.que === "mejorar" ? inst : null, para: inst, precioComercial: PRECIO_CARGADOR, modo: state.modalidad ?? "aventura", autor: quien.id, titular: obtenerMiembro(miembroId).baseId, valor: quien.valor });
  comprarMateriales(D, p); actualizar(); return { ok: true, p };
}
function comprarMateriales(D, p) {
  const pc = p.presupuesto.pc; state.resources ||= {}; state.resources.pc = (Number(state.resources.pc) || 0) - pc;
  registrarAcontecimiento("economia", { recurso: "pc", delta: -pc, motivo: `materiales del taller · ${T.CANON.TRABAJOS[p.trabajo].nombre}`, participantes: [state.playerCharacterId] });
  const pieza = T.guardarPieza(D, { clase: p.presupuesto.clase, nombre: "materiales comprados", familia: "varios", procedencia: "compra" }); T.reservar(D, p, pieza.id);
}
/** Tras una pifia hay que volver a poner materiales: se usa una pieza suelta que sirva o se compran otros. */
export function reponer(p) {
  const D = deposito(); if (p.e.fase !== "diagnosticado") return { ok: false, motivo: "no hacen falta materiales" };
  const suelta = D.piezas.find(q => T.sirve(q, p.e.pide)); if (suelta) T.reservar(D, p, suelta.id);
  else if (fondosTaller() < p.presupuesto.pc) return { ok: false, motivo: `cuestan ${p.presupuesto.pc} PC y hay ${fondosTaller()}` }; else comprarMateriales(D, p);
  actualizar(); return { ok: true };
}

export const tiradaDe = p => { const m = obtenerMiembro(p.autor), h = valorDeHabilidad(m?.habilidades ?? {}, HABILIDAD[T.CANON.TRABAJOS[p.trabajo].habilidad]); return { actorId: p.autor, skillId: h.skillId, habilidadBase: h.valor, dificultad: PORTATIL }; };
/** Aplica una tirada ya hecha y gasta el tiempo de ficción. r: el resultado de rules/dice.js. */
export function trabajar(p, r) {
  const x = T.avanzar(p, { exito: r.exito, pifia: r.esPifia, grados: r.exitos ?? r.exitosTotal ?? 0, tirada: r.tirada }, r.habilidadEfectiva ?? tiradaDe(p).habilidadBase + PORTATIL);
  if (x.ok) { pasarMinutos(state, Math.max(0, Math.round(x.minutos))); actualizar(); } return x;
}

/** Entrega el resultado una sola vez: la mejora en el arma, o el cargador en la mochila de su dueño. */
export function comprobar(p) {
  const D = deposito(), inst = p.objeto ?? p.para, m = integrantes().find(x => indiceDe(x, inst) >= 0);
  if (!m) return { ok: false, motivo: "el arma ya no está con el grupo" };
  if (p.que === "fabricar" && !comprobarRecogida(m.baseId, "Cargador", "gear:cargador").ok) return { ok: false, motivo: `${m.base.nombre} no puede cargar más peso` };
  objetoDe(D, m, inst); const r = T.terminar(D, p); if (!r) return { ok: false, motivo: "el trabajo no está acabado" };
  if (p.que === "mejorar") {
    m.recursosEquipo[inst] = { ...recursosDe(m, inst), mods: structuredClone(r.mods) };
    registrarAcontecimiento("taller", { actorId: p.autor, proyecto: p.id, item: m.inventario[indiceDe(m, inst)], mejora: T.CANON.TRABAJOS[p.trabajo].pone });
  } else {
    const nombre = `Cargador (${m.inventario[indiceDe(m, inst)]})`; recogerBotin(m.baseId, { nombre, ref: "gear:cargador" }, "el taller");
    m.recursosEquipo[m.inventarioInstancias.at(-1)] = { taller: { proyecto: p.id, producto: r.id, para: clave(m.inventarioRefs[indiceDe(m, inst)]), balas: m.base.arma.magazineSize, pen: r.pen } };
  }
  actualizar(); return { ok: true, texto: p.que === "mejorar" ? descripcionMontada(m.baseId, inst) : "Un cargador nuevo, en tu mochila." };
}
export function dejar(p) { const ok = T.cancelar(deposito(), p); if (ok) actualizar(); return ok; }

/** Pone en el arma un cargador hecho en el taller: desaparece de la mochila y sus balas pasan al arma. Lo que había dentro va a la reserva. */
export function usarCargador(miembroId, inst) {
  const m = obtenerMiembro(miembroId), i = indiceDe(m, inst), c = recursosDe(m, inst).taller;
  if (i < 0 || !c) return { ok: false, motivo: "no es un cargador del taller" };
  if (!m.municion || clave(m.base?.arma?.equipoId) !== c.para || !equipamientoActivoDe(miembroId, "ranged").some(e => clave(e.referencia) === c.para)) return { ok: false, motivo: "no es para el arma que lleva equipada" };
  if (m.municion.pen) return { ok: false, motivo: "ya tiene puesto un cargador especial" };
  m.municion = { cargador: c.balas, reserva: m.municion.reserva + m.municion.cargador, ...(c.pen ? { pen: c.pen } : {}) };
  const arma = equipamientoActivoDe(miembroId, "ranged").find(e => clave(e.referencia) === c.para);
  if (arma.recursos?.municion) m.recursosEquipo[arma.instanciaId] = { ...arma.recursos, municion: { ...m.municion } };
  const item = m.inventario[i]; for (const l of [m.inventario, m.inventarioRefs, m.equipoEstados, m.inventarioInstancias]) l.splice(i, 1); delete m.recursosEquipo[inst];
  registrarAcontecimiento("equipo", { actorId: m.baseId, accion: "pierde", item, motivo: "puesto en el arma" });
  registrarAcontecimiento("municion_taller", { actorId: m.baseId, balas: c.balas, proyecto: c.proyecto });
  actualizar(); return { ok: true, arma: arma.item };
}

export function descripcionMontada(miembroId, inst) { const L = recursosDe(obtenerMiembro(miembroId), inst).mods ?? []; return L.length ? `Lleva ${L.map(x => x.nombre).join(" y ")}.` : ""; }
