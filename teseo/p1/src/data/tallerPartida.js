// tallerPartida.js — el taller dentro de una partida: mejora el arma que llevas y fabrica munición para ella.
// Las cuentas son de rules/taller.js. Aquí solo se une con el inventario, el dinero, el reloj y el registro de la partida.
// EXPERIMENTAL: no se ofrece en partidas oficiales. La mejora vive en recursosEquipo[instancia].mods: viaja con el arma si se presta o se suelta.
import { state, obtenerMiembro, integrantes, aplicarDanio, efectosOficiales, recogerBotin, registrarAcontecimiento, comprobarRecogida, equipamientoActivoDe, actualizar } from "../gameState.js";
import { reloj, avanzar as pasarMinutos } from "../engine/narrativeClock.js";
import { valorDeHabilidad } from "../rules/skills.js";
import { TALLER as T, EQUIPO } from "../rules/reglasComun.js";

const PRECIO_CARGADOR = 20;            // CAP04d, NX-7: munición energética estándar, 20 PC/carga. Las demás no tienen precio publicado: no se ofrecen
export const TRABAJOS = ["mira", "teleobjetivo", "zoom", "visor", "arma_dano", "municion"];
const PORTATIL = T.CANON.LUGAR.portatil.mod;   // −10 con un kit
const deposito = () => (state.taller ??= T.deposito({ v: 2, n: 0, piezas: [], fichas: {}, objetos: {}, sitios: {} }));
const clave = ref => ref?.split(":").slice(1).join(":") || null;
const indiceDe = (m, inst) => m?.inventarioInstancias?.indexOf(inst) ?? -1;
const recursosDe = (m, inst) => m?.recursosEquipo?.[inst] ?? {};
const HABILIDAD = { armeria: "Armería", mecanica: "Mecánica", herrero_runico: "Herrero Rúnico" };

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

// CAP04d §5: las armas pequeñas ocupan hasta 1 volumen; las medianas, 2; las grandes, 3. La tabla es la misma en los dos sentidos.
const TAMANO = { 1: "pequena", 2: "mediana", 3: "grande" };
/** El objeto del taller se rehace cada vez desde el inventario: manda lo que lleva el arma, no una copia. */
function objetoDe(D, m, inst) {
  const i = indiceDe(m, inst); if (i < 0) return null;
  const o = D.objetos[inst] ?? T.objeto(D, { id: inst, pde: T.EXPERIMENTAL.PDE.pistola, total: T.EXPERIMENTAL.PDE.pistola, familia: "arma", calidad: "estandar" }); // catálogo y producción en serie: Estándar (CAP04d §5)
  const def = EQUIPO.objeto(m.inventarioRefs[i]); o.familia = def.tipo === "armadura" ? "armadura" : "arma"; o.vol = def.vol ?? 0;
  o.tamano = o.familia === "arma" ? TAMANO[Math.ceil(o.vol)] ?? "pequena" : null;
  o.mods = recursosDe(m, inst).mods ?? []; o.runas = structuredClone(recursosDe(m, inst).runas ?? []); return o;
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
  if (p.que === "inscribir") { const ok = T.entintar(D, p); if (ok) actualizar(); return ok ? { ok } : { ok, motivo: "no queda tinta rúnica" }; }
  const suelta = D.piezas.find(q => T.sirve(q, p.e.pide)); if (suelta) T.reservar(D, p, suelta.id);
  else if (fondosTaller() < p.presupuesto.pc) return { ok: false, motivo: `cuestan ${p.presupuesto.pc} PC y hay ${fondosTaller()}` }; else comprarMateriales(D, p);
  actualizar(); return { ok: true };
}

export const tiradaDe = p => { if (p.que === "inscribir") return tiradaRuna(p); const m = obtenerMiembro(p.autor), h = valorDeHabilidad(m?.habilidades ?? {}, HABILIDAD[T.CANON.TRABAJOS[p.trabajo].habilidad]); return { actorId: p.autor, skillId: h.skillId, habilidadBase: h.valor, dificultad: PORTATIL }; };
/** Aplica una tirada ya hecha y gasta el tiempo de ficción. r: el resultado de rules/dice.js. */
export function trabajar(p, r) {
  const x = T.avanzar(p, { exito: r.exito, pifia: r.esPifia, grados: r.exitos ?? r.exitosTotal ?? 0, tirada: r.tirada }, r.habilidadEfectiva ?? tiradaDe(p).habilidadBase + PORTATIL);
  if (x.ok && p.que === "inscribir" && r.esCritico) { const m = obtenerMiembro(p.autor); T.criticoRuna(distorsionDe(m), p.runa.runa, m.base?.atributos?.INT); }
  if (x.ok) { pasarMinutos(state, Math.max(0, Math.round(x.minutos))); actualizar(); } return x;
}

/** Entrega el resultado una sola vez: la mejora en el arma, o el cargador en la mochila de su dueño. */
export function comprobar(p) {
  const D = deposito(), inst = p.objeto ?? p.para, m = integrantes().find(x => indiceDe(x, inst) >= 0);
  if (!m) return { ok: false, motivo: "el arma ya no está con el grupo" };
  if (p.que === "fabricar" && !comprobarRecogida(m.baseId, "Cargador", "gear:cargador").ok) return { ok: false, motivo: `${m.base.nombre} no puede cargar más peso` };
  objetoDe(D, m, inst); const r = T.terminar(D, p); if (!r) return { ok: false, motivo: "el trabajo no está acabado" };
  if (p.que === "inscribir") {
    m.recursosEquipo[inst] = { ...recursosDe(m, inst), runas: structuredClone(r.runas) };
    registrarAcontecimiento("taller", { actorId: p.autor, proyecto: p.id, item: m.inventario[indiceDe(m, inst)], runa: p.runa.runa, nivel: p.runa.nivel });
    actualizar(); return { ok: true, texto: `La runa queda grabada y ya resuena con ${obtenerMiembro(p.titular)?.base.nombre ?? "su dueño"}.` };
  }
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

// ---------- runas en objetos (CAP04b §5). Lo que hace cada una, más abajo ----------
/** Lo que un personaje tiene de distorsión: perlas (PD que le quedan a cada una) y runas que domina. */
export function distorsionDe(m) { return m.distorsion ??= { perlas: Array(m.base?.distorsion?.perlas ?? 0).fill(PERLA), criticos: {}, favoritas: [] }; }
const PERLA = 100;   // CAP04b §4: una perla blanca, 100 PD
const conoce = (m, runa) => m.base?.distorsion?.runas?.[runa] ?? 0;
const herrero = m => m.habilidades?.["Herrero Rúnico"] ?? 0;
export const pdDe = m => distorsionDe(m).perlas.reduce((s, n) => s + n, 0);
export const tintaTaller = () => state.taller?.tinta ?? 0;
export const perlaEntera = () => integrantes().find(m => distorsionDe(m).perlas.includes(PERLA)) ?? null;

/** Quién inscribe: de los que saben Herrería Rúnica, primero quien conozca la runa y luego el más hábil. */
export function herreroRunico(runa, nivel = 1) {
  const m = integrantes().filter(x => x.estadoDisponibilidad === "disponible" && herrero(x) > 0)
    .sort((a, b) => (conoce(b, runa) >= nivel) - (conoce(a, runa) >= nivel) || herrero(b) - herrero(a))[0];
  return m ? { id: m.baseId, nombre: m.base.nombre, valor: herrero(m), conoce: conoce(m, runa) } : null;
}
/** Las que se enseñan: las que sabe alguien del grupo y, siempre, Luz N1. */
export function runasOfrecidas() {
  const L = new Map([["luz:1", { runa: "luz", nivel: 1 }]]);
  for (const m of integrantes()) if (herrero(m) > 0) for (const [runa, n] of Object.entries(m.base?.distorsion?.runas ?? {})) for (let nivel = 1; nivel <= n; nivel++) L.set(`${runa}:${nivel}`, { runa, nivel });
  return [...L.values()];
}
/** Qué haría y qué costaría. No gasta nada. */
export const previaRuna = (runa, nivel) => T.previaRuna({ runa, nivel, valor: herreroRunico(runa, nivel)?.valor ?? 0 });

/** zona: solo para Resistencia, que blinda la localización en la que se graba. */
export const ZONAS_RUNA = T.CANON.RUNA.zonas;
export function impedimentosRuna(miembroId, inst, runa, nivel, zona = "Pecho") {
  const m = obtenerMiembro(miembroId), i = indiceDe(m, inst), quien = herreroRunico(runa, nivel);
  if (efectosOficiales()) return ["las partidas oficiales no usan todavía el taller"];
  if (i < 0) return ["ese objeto no está aquí"];
  if (!["ranged", "melee", "armor"].includes(m.inventarioRefs[i]?.split(":")[0])) return ["ese objeto no sirve de soporte"];
  const L = []; if (!quien) L.push("nadie del grupo sabe Herrería Rúnica");
  if (!armero()?.kit) L.push("hace falta un kit de herramientas");
  const D = deposito(); objetoDe(D, m, inst);
  L.push(...T.impedimentos(D, { trabajo: "runa", runa, nivel, zona, objeto: inst, ...(quien ? { valor: quien.valor, conoce: quien.conoce } : {}) }));
  const n = T.CANON.RUNA.tinta[nivel]; if (tintaTaller() < n && !perlaEntera()) L.push(`pide ${n} ${n === 1 ? "uso" : "usos"} de tinta rúnica y no hay tinta ni perlas`);
  return [...new Set(L)];
}
/** Muele una perla entera: 100 usos de tinta. No tiene vuelta atrás, así que se pide aparte. */
export function hacerTinta() {
  const m = perlaEntera(); if (!m) return { ok: false, motivo: "no hay ninguna perla entera" };
  const d = distorsionDe(m); d.perlas.splice(d.perlas.indexOf(PERLA), 1); T.pulverizar(deposito());
  registrarAcontecimiento("runa", { actorId: m.baseId, accion: "tinta" }); actualizar();
  return { ok: true, texto: `${m.base.nombre} muele una perla. Hay ${tintaTaller()} usos de tinta.` };
}
/** Reserva la tinta. La runa se hace para quien lleva el objeto: resonará con esa persona. */
export function empezarRuna(miembroId, inst, runa, nivel, zona = "Pecho") {
  const no = impedimentosRuna(miembroId, inst, runa, nivel, zona); if (no.length) return { ok: false, motivos: no };
  if (tintaTaller() < T.CANON.RUNA.tinta[nivel]) return { ok: false, motivos: ["antes hay que moler una perla"] };
  const D = deposito(), quien = herreroRunico(runa, nivel);
  const p = T.proyectar(D, { trabajo: "runa", runa, nivel, zona, objeto: inst, para: inst, modo: state.modalidad ?? "aventura", autor: quien.id, titular: obtenerMiembro(miembroId).baseId, valor: quien.valor, conoce: quien.conoce });
  T.entintar(D, p); actualizar(); return { ok: true, p };
}
function tiradaRuna(p) { const m = obtenerMiembro(p.autor); return { actorId: p.autor, skillId: "Herrero Rúnico", habilidadBase: herrero(m), dificultad: PORTATIL + T.bonoRuna(distorsionDe(m), p.runa.runa) }; }

const vida = m => Object.values(m.vidaActual).reduce((s, n) => s + n, 0);
/** Las runas del objeto con lo que le cuestan a quien lo lleva ahora. */
export function runasDe(miembroId, inst) {
  const m = obtenerMiembro(miembroId), ahora = state.reloj?.minutos ?? 0;
  return (recursosDe(m, inst).runas ?? []).map(r => ({ ...r, nombre: `${T.CANON.RUNAS[r.runa].nombre} N${r.nivel}${r.runa === "resistencia" ? ` · ${T.zonaRuna(r).toLowerCase()}` : ""}`, efecto: T.CANON.RUNAS[r.runa].efecto[r.nivel], suya: T.resuena(r, m.baseId), dueno: obtenerMiembro(r.propietario)?.base.nombre ?? null,
    coste: T.costeRuna(r, m.baseId), conPd: T.costeRuna(r, m.baseId, r.nivel), van: r.cerca?.quien === m.baseId ? r.cerca.n : 0, activa: ahora < r.hasta, falta: Math.max(0, r.lista - ahora) }));
}
/** Activa y cobra. pd: niveles que se pagan con perla. No deja matarse: forzarla sin PV es la Sobrecarga, que no está hecha. */
export function activarRuna(miembroId, inst, runaId, pd = 0, con = null) {
  const m = obtenerMiembro(miembroId), r = recursosDe(m, inst).runas?.find(x => x.id === runaId); if (!r) return { ok: false, motivo: "esa runa no está" };
  if (efectosOficiales()) return { ok: false, motivo: "las partidas oficiales no usan todavía el taller" };
  if (r.runa === "impulso" && !ATLETICAS.includes(con)) return { ok: false, motivo: "hay que elegir una habilidad Atlética" };
  const c = T.costeRuna(r, m.baseId, pd); if (c.pd > pdDe(m)) return { ok: false, motivo: "no tiene perlas con carga" };
  if (c.pv >= vida(m)) return { ok: false, motivo: "le costaría la vida" };
  const x = T.activarRuna(r, { quien: m.baseId, minuto: reloj(state).minutos, pd, con }); if (!x.ok) return x;
  const d = distorsionDe(m); for (let falta = x.pd; falta > 0;) { const min = Math.min(...d.perlas.filter(n => n > 0)), k = d.perlas.indexOf(min), usa = Math.min(falta, min); d.perlas[k] -= usa; falta -= usa; }   // primero la perla más gastada
  if (x.pv) aplicarDanio(m.baseId, null, x.pv);
  registrarAcontecimiento("runa", { actorId: m.baseId, accion: "activa", runa: r.runa, nivel: r.nivel, pv: x.pv, pd: x.pd }); actualizar();
  return { ok: true, texto: `${T.CANON.RUNAS[r.runa].nombre} se enciende seis asaltos. ${m.base.nombre} paga ${x.pv ? `${x.pv} PV` : `${x.pd} PD`}.${x.resuena ? " Desde ahora la runa resuena con " + m.base.nombre + "." : ""}` };
}

// ---------- runas en combate ----------
/** Las que hoy cambian una tirada o un daño, y dónde tienen que estar: en el arma con la que se ataca, en algo que se lleva puesto o en la armadura. */
const EN_COMBATE = { filo: "arma", impetu: "arma", paso_ligero: "puesto", aguante: "puesto", luz: "puesto", resistencia: "armadura" };
const cuentaAqui = (donde, esArmadura, uso) => donde === "arma" ? !esArmadura : uso === "puesto" && (donde === "puesto" || esArmadura);
/** Las que cuentan en cualquier tirada hecha antes de que el reloj se mueva. */
const FUERA = ["aguante", "alerta", "impulso"];
export const cuentaEnCombate = runa => runa in EN_COMBATE;
export const tieneEfecto = runa => cuentaEnCombate(runa) || FUERA.includes(runa);
/** Habilidades que puede reforzar Impulso (ANEXO A2, rama Atlética). */
export const ATLETICAS = ["Atlética", "Acrobacias", "Proezas", "Resistir"];
/** Efecto en una escena de lo que lleva equipado y sigue encendido según el reloj. */
export function efectoFueraDeCombate(miembroId) {
  if (efectosOficiales()) return T.efectoRunas([]);
  return T.efectoRunas(deUso.puesto.flatMap(p => equipamientoActivoDe(miembroId, p)).flatMap(e => runasDe(miembroId, e.instanciaId)).filter(r => r.activa && FUERA.includes(r.runa)));
}
const deUso = { distancia: ["ranged"], cc: ["melee", "weapon"], puesto: ["ranged", "melee", "weapon", "armor"] };
/** Runas con efecto en combate de lo que este personaje lleva equipado. uso: "puesto", todo; "distancia" o "cc", solo las del arma con que ataca. */
export function runasDeCombate(miembroId, uso = "puesto") {
  if (efectosOficiales()) return [];
  return deUso[uso].flatMap(p => equipamientoActivoDe(miembroId, p)).flatMap(e => runasDe(miembroId, e.instanciaId)
    .filter(r => EN_COMBATE[r.runa] && cuentaAqui(EN_COMBATE[r.runa], e.referencia.startsWith("armor:"), uso)).map(r => ({ ...r, inst: e.instanciaId, item: e.item })));
}
/** Efecto de las que siguen encendidas en este asalto. encendidas: {idRuna: último asalto}, del combate en curso. */
export const efectoEnCombate = (miembroId, uso, encendidas, asalto) => T.efectoRunas(runasDeCombate(miembroId, uso).filter(r => (encendidas?.[r.id] ?? 0) >= asalto));
