// Fiscalización de fichas de creación (CAP02 y ANEXO A2). Funciones puras:
// reciben la ficha interna del motor y devuelven hallazgos; no corrigen nada.
// Es requisito para habilitar partidas oficiales (ADAPTACION_MODULOS), no un
// importador ni un editor: las correcciones las decide el autor.
//
import { ramaDe, GENERALES, DUALES } from "./skills.js";
import R, { EQUIPO } from "./reglasComun.js";

// Fuentes: CAP02 Pasos 1–5 y 8 (tipos, atributos, derivados, profesiones,
// ventaja humana, techo 90, redondeo hacia arriba) y ANEXO A2 §1 (fórmula de
// cada habilidad). Donde el Glosario (Tabla 4) discrepa del Anexo, manda el
// Anexo, que coincide con CAP02 y la ficha autocalculada.

export const TIPOS = {
  "Héroe": { primario: 40, secundario: 35, gratuitos: 10, pe: 1, peMax: 4 },
  "Madera de Héroe": { primario: 35, secundario: 30, gratuitos: 20, pe: 3, peMax: 9 },
  "Predestinado": { primario: 30, secundario: 25, gratuitos: 30, pe: 9, peMax: 9 }
};

const FISICOS = ["AGI", "CON", "FUE", "HAB"];
const MENTALES = ["CAR", "INT", "PER", "VOL"];

// CAP02, «Concentrar te equipa mejor»: ingreso una sola vez por categoría distinta.
export const INGRESOS = { "Combatiente": 4000, "Civil": 10000, "Científico": 6000, "Especialista Técnico": 6000, "Iniciado": 3000 };

export const PROFESIONES = {
  "Combatiente": { Combate: 15, "Atlética": 10, "Tecnológica": 5 },
  "Civil": { "Académicas": 15, Social: 10, "Atlética": 5 },
  "Científico": { "Académicas": 15, "Tecnológica": 10, Social: 5 },
  "Especialista Técnico": { "Tecnológica": 15, Social: 10, "Académicas": 5 },
  "Iniciado": { "Distorsión": 15, "Académicas": 10, "Tecnológica": 5 }
};

const media = (...v) => Math.ceil(v.reduce((a, b) => a + b, 0) / v.length);

const BASE_RAMA = {
  "Académicas": a => media(a.INT, a.VOL),
  "Tecnológica": a => media(a.HAB, a.PER),
  "Atlética": a => media(a.AGI, a.FUE),
  "Social": a => media(a.CAR, a.PER)
};
const BASE_COMBATE = {
  "Iniciativa": a => media(a.AGI, a.PER),
  "Alerta": a => media(a.PER, a.INT),
  "Esquivar": a => media(a.AGI, a.HAB),
  "Distancia Corta": a => media(a.AGI, a.HAB),
  "Distancia Media": a => media(a.AGI, a.HAB),
  "Distancia Larga": a => media(a.AGI, a.HAB),
  "Sin Armas": a => media(a.FUE, a.CON, a.AGI),
  "Arma CC Corta": a => media(a.FUE, a.AGI, a.HAB),
  "Arma CC Media": a => media(a.FUE, a.AGI, a.HAB),
  "Arma CC Larga": a => media(a.FUE, a.AGI, a.HAB)
};

// Base y rama de una habilidad (ANEXO A2; con `quickstart`, también los
// nombres de las tarjetas del Quickstart vigente).
export function baseDeHabilidad(nombre, a, opciones = {}) {
  if (BASE_COMBATE[nombre]) return { rama: "Combate", bases: [BASE_COMBATE[nombre](a)], general: false };
  if (DUALES[nombre]) return { rama: DUALES[nombre].join("|"), bases: DUALES[nombre].map(r => BASE_RAMA[r](a)), general: false };
  const rama = ramaDe(nombre, opciones);
  if (!rama || !BASE_RAMA[rama]) return null;
  return { rama, bases: [BASE_RAMA[rama](a)], general: GENERALES.includes(nombre) };
}

function profesionesDe(ficha) {
  if (Array.isArray(ficha.profesiones)) return ficha.profesiones;
  const m = /\(([^)]+)\)/.exec(ficha.rol || "");
  return m ? [m[1].trim()] : [];
}

// opciones: { tipo, especie: "humano" }
export function fiscalizarCreacion(ficha, opciones = {}) {
  const hallazgos = [];
  const h = (regla, gravedad, detalle, datos = {}) => hallazgos.push({ ficha: ficha.id, regla, gravedad, detalle, ...datos });
  const a = ficha.atributos || {};
  const tipo = TIPOS[opciones.tipo];
  if (!tipo) h("Paso 1 · tipo", "bloqueo", `Tipo de personaje desconocido: ${opciones.tipo}`);

  // Paso 1–2: atributos.
  for (const k of [...FISICOS, ...MENTALES]) {
    const v = a[k];
    if (!Number.isInteger(v)) { h("Paso 2 · atributos", "bloqueo", `Falta ${k}`); continue; }
    if (v % 5) h("Paso 1 · bloques de 5", "error", `${k} ${v} no es múltiplo de 5`);
    if (v < 20 || v > 50) h("Paso 1 · límites 20–50", "error", `${k} ${v} fuera de 20–50 (humano)`);
  }
  if (tipo) {
    const f = FISICOS.reduce((s, k) => s + (a[k] || 0), 0), m = MENTALES.reduce((s, k) => s + (a[k] || 0), 0);
    const total = 4 * (tipo.primario + tipo.secundario) + tipo.gratuitos;
    if (f + m !== total) h("Paso 1 · total de atributos", "error", `Suman ${f + m}; ${opciones.tipo} da ${total}`, { esperado: total, actual: f + m });
    const posible = [[f, m], [m, f]].some(([p, s]) => p >= 4 * tipo.primario && s >= 4 * tipo.secundario);
    if (f + m === total && !posible) h("Paso 1 · grupos", "error", `Físicos ${f} / mentales ${m} no encajan en primario ${4 * tipo.primario} y secundario ${4 * tipo.secundario} + gratuitos`);
  }

  // Paso 3: derivados (redondeo hacia arriba).
  const pv = Math.ceil(((a.AGI || 0) + (a.CON || 0) + (a.FUE || 0)) / 6);
  if (ficha.pvBase !== pv) h("Paso 3 · PV base", "error", `PV base ${ficha.pvBase}; (A+C+F)÷6 = ${pv}`, { esperado: pv, actual: ficha.pvBase });
  for (const n of ["sano", "herido", "tullido"]) {
    if (ficha.niveles?.[n] !== pv) h("Paso 3 · niveles", "error", `Nivel ${n} ${ficha.niveles?.[n]}; debe ser ${pv}`);
  }
  if (ficha.humanidad !== 100) h("Paso 3 · Humanidad", "error", `Humanidad ${ficha.humanidad}; humano normal 100`);
  if (ficha.saludMental !== 100) h("Paso 3 · Salud Mental", "error", `Salud Mental ${ficha.saludMental}; base 100`);
  if (ficha.deriva !== 0) h("Paso 3 · Deriva", "error", `Deriva ${ficha.deriva}; base 0`);
  const almaTotal = profesionesDe(ficha).includes("Iniciado") ? 10 : 8;
  if (ficha.alma?.actual !== almaTotal) h("Paso 3 · Alma", "error", `Alma ${ficha.alma?.actual}; total ${almaTotal}`);
  if (ficha.alma?.maxima !== Math.floor((ficha.humanidad ?? 100) / 10)) h("Paso 3 · Alma accesible", "error", `Máxima ${ficha.alma?.maxima}; suelo(Humanidad/10)`);
  // Carga (CAP02): la fórmula y el reparto del equipo salen del reglamento común, no de aquí.
  const carga = R.capacidadCarga(a.FUE || 0, a.CON || 0);
  if (ficha.cargaLibre !== carga.libre) h("Paso 3 · Carga", "error", `Carga libre ${ficha.cargaLibre}; (F+C)÷4 = ${carga.libre}`, { esperado: carga.libre, actual: ficha.cargaLibre });
  if (Array.isArray(ficha.equipoIds)) {
    const ev = EQUIPO.cargaDeIds(ficha.equipoIds, a.FUE || 0, a.CON || 0);
    for (const o of ev.objetos.filter(x => x.desconocido)) h("Paso 8 · equipo", "aviso", `«${o.ref}» no está en el catálogo de equipo: su volumen no cuenta`);
    if (ev.tramo === "excedido") h("Paso 8 · carga", "error", `Equipo de ${ev.total} vol.; máximo ordinario (F+C)÷2 = ${ev.maxima}`, { esperado: ev.maxima, actual: ev.total });
    else if (ev.tramo === "cargado") h("Paso 8 · carga", "aviso", `Equipo de ${ev.total} vol. por encima de la carga libre ${ev.libre}: −20 a las habilidades físicas`);
    for (const p of ev.problemas.filter(x => x.tipo !== "excedido")) h("Paso 8 · carga", "error", p.texto);
  }
  // Pregenerados del Quickstart: su dinero (INT × 100). Personajes nuevos: CAP02.
  const ingreso = opciones.dinero === "quickstart" ? 0 : [...new Set(profesionesDe(ficha))].reduce((t, p) => t + (INGRESOS[p] || 0), 0);
  const dinero = (a.INT || 0) * 100 + ingreso;
  if (ficha.creditos !== dinero) h("Paso 8 · dinero", "error", `Créditos ${ficha.creditos}; esperado ${dinero}`, { esperado: dinero, actual: ficha.creditos });

  // Moira (Puntos Épicos): base del tipo − méritos − MéritoDefecto especial
  // activo + defectos (hasta el tope del tipo). Cada coste se descuenta una vez.
  if (tipo) {
    const meritos = (ficha.meritos || []).reduce((t, m) => t + (m.costePE || 0), 0);
    const especial = ficha.rasgoOpcionalActivo ? 3 : 0;
    const defectos = (ficha.defectos || []).reduce((t, d) => t + (d.devuelvePE || 0), 0);
    const esperado = Math.min(tipo.peMax, tipo.pe + defectos) - meritos - especial;
    if (ficha.puntosEpicos !== esperado) h("Paso 6–7 · Moira", "error", `PE ${ficha.puntosEpicos}; ${opciones.tipo} ${tipo.pe} − méritos ${meritos} − especial ${especial} + defectos ${defectos} = ${esperado}`, { esperado, actual: ficha.puntosEpicos });
    if (esperado < 0) h("Paso 6–7 · Moira", "error", "Los méritos cuestan más PE de los disponibles");
  }

  // Paso 4–5: habilidades.
  const bolsas = {};
  for (const p of profesionesDe(ficha)) {
    if (!PROFESIONES[p]) { h("Paso 4 · profesión", "bloqueo", `Profesión no reglamentaria: ${p}`); continue; }
    for (const [r, v] of Object.entries(PROFESIONES[p])) bolsas[r] = (bolsas[r] || 0) + v;
  }
  const ventaja = opciones.especie === "humano" ? 10 : 0;
  const extra = {};
  const catalogo = { quickstart: opciones.catalogo === "quickstart" };
  for (const [nombre, total] of Object.entries(ficha.habilidades || {})) {
    if (total > 90) h("Paso 5 · techo 90", "error", `${nombre} ${total} supera 90 en creación`);
    const b = baseDeHabilidad(nombre, a, catalogo);
    if (!b) { h("ANEXO A2 · habilidad", "error", `«${nombre}» no figura en el catálogo de habilidades`, { habilidad: nombre }); continue; }
    const delta = Math.min(...b.bases.map(x => total - x).filter(d => d >= 0), Infinity);
    if (delta === Infinity) { h("Paso 5 · base", "error", `${nombre} ${total} por debajo de su base ${b.bases.join("/")}`, { habilidad: nombre }); continue; }
    if (delta % 5) h("Paso 5 · bloques de 5", "error", `${nombre} ${total}: base ${b.bases.join("/")} + ${delta}, que no es múltiplo de 5`, { habilidad: nombre });
    // La general de rama es solo la base: la bolsa va a habilidades concretas.
    if (b.general && delta) h("Paso 5 · general de rama", "error", `«${nombre}» ${total} lleva +${delta} sobre su base; la bolsa se reparte entre especialidades`, { habilidad: nombre });
    if (delta) extra[b.rama] = (extra[b.rama] || 0) + delta;
  }
  // La ventaja humana (+10 o +5/+5) cubre lo que exceda las bolsas, en cualquier rama.
  let exceso = 0;
  const detalle = [];
  for (const [rama, usado] of Object.entries(extra)) {
    const disponible = Math.max(...rama.split("|").map(r => bolsas[r] || 0));
    if (usado > disponible) { exceso += usado - disponible; detalle.push(`${rama} +${usado} con bolsa ${disponible}`); }
  }
  if (exceso > ventaja) h("Paso 4–5 · bolsas", "error", `Exceso sobre las bolsas de profesión: ${detalle.join("; ")}. Suma +${exceso}; la ventaja humana solo cubre +${ventaja}`, { esperado: ventaja, actual: exceso });
  return hallazgos;
}

// Evolución: toda diferencia entre la ficha base y la actual debe venir de una
// mejora registrada (crítico o pifia, progression.js). Devuelve hallazgos.
export function fiscalizarEvolucion(base, actual, mejoras = []) {
  const hallazgos = [];
  const acreditado = {};
  for (const m of mejoras) acreditado[m.skillId] = (acreditado[m.skillId] || 0) + m.incremento;
  for (const [nombre, v] of Object.entries(actual.habilidades || {})) {
    // Una especialidad que no estaba en la ficha nace con el valor usado en la
    // tirada que la hizo progresar (skills.js): ese valor viene en la mejora.
    const previo = base.habilidades?.[nombre] ?? mejoras.find(m => m.skillId === nombre && Number.isFinite(m.anterior))?.anterior;
    if (previo === undefined) { hallazgos.push({ ficha: base.id, regla: "Evolución", gravedad: "error", detalle: `Habilidad nueva sin origen: ${nombre}` }); continue; }
    const diferencia = v - previo;
    if (diferencia !== (acreditado[nombre] || 0)) {
      hallazgos.push({ ficha: base.id, regla: "Evolución", gravedad: "error",
        detalle: `${nombre}: ${previo}→${v} (+${diferencia}); mejoras registradas +${acreditado[nombre] || 0}` });
    }
  }
  for (const k of Object.keys(base.atributos || {})) {
    if (actual.atributos?.[k] !== base.atributos[k]) hallazgos.push({ ficha: base.id, regla: "Evolución", gravedad: "error", detalle: `Atributo ${k} cambiado sin regla` });
  }
  return hallazgos;
}

const ESTADOS = new Set(["disponible", "separado", "herido", "inconsciente", "ocupado", "ausente", "muerto"]);

// Guardado de una partida: cada personaje se contrasta con la ficha del
// catálogo del módulo (no con la copia que viaja en el guardado, que podría
// estar alterada), su evolución con las mejoras acreditadas en `mejoras`, y
// vida, Puntos Épicos, estado y dinero con sus límites. No corrige nada.
// Inventario: equipo del catálogo + adquisiciones − pérdidas ± transferencias,
// recorrido en orden (no se pierde ni se cede lo que no se tiene).
function fiscalizarEquipo(miembros, fichas, registro) {
  const hallazgos = [];
  const h = (ficha, detalle) => hallazgos.push({ ficha, regla: "Equipo", gravedad: "error", detalle });
  const cuentas = new Map(miembros.map(m => [m.baseId, new Map()]));
  const mover = (id, item, n) => { const c = cuentas.get(id); if (c) c.set(item, (c.get(item) ?? 0) + n); return c; };
  for (const m of miembros) for (const item of fichas.get(m.baseId)?.equipo ?? []) mover(m.baseId, item, 1);
  for (const a of registro.filter(x => x.tipo === "equipo")) {
    const sale = a.accion === "pierde" || a.accion === "transfiere";
    if (sale) {
      if (!(cuentas.get(a.actorId)?.get(a.item) > 0)) h(a.actorId, `Acontecimiento ${a.orden}: ${a.accion === "pierde" ? "pierde" : "cede"} «${a.item}» sin tenerlo`);
      mover(a.actorId, a.item, -1);
    }
    if (a.accion === "adquiere") mover(a.actorId, a.item, 1);
    else if (a.accion === "transfiere") mover(a.destinoId, a.item, 1);
    else if (!sale) h(a.actorId, `Acontecimiento ${a.orden}: acción de equipo desconocida «${a.accion}»`);
  }
  for (const m of miembros) {
    const esperado = cuentas.get(m.baseId), actual = new Map();
    for (const item of m.inventario ?? []) actual.set(item, (actual.get(item) ?? 0) + 1);
    for (const item of new Set([...esperado.keys(), ...actual.keys()])) {
      const e = Math.max(0, esperado.get(item) ?? 0), v = actual.get(item) ?? 0;
      if (e !== v) h(m.baseId, `«${item}»: ${v} en el guardado; acreditados ${e}`);
    }
  }
  return hallazgos;
}

// Recursos del grupo (PC y demás contadores): parten de cero y solo cambian
// por ingresos y gastos acreditados. `resources.pc` es el saldo de la aventura;
// lo que se paga sale del bolsillo de los personajes, así que puede bajar de
// cero, pero nunca más allá de los créditos (catálogo) de quienes han
// participado en algún ingreso o gasto hasta ese momento; los pregenerados
// que no juegan no aportan dinero.
function fiscalizarEconomia(recursos, registro, creditosDe) {
  const hallazgos = [];
  const h = detalle => hallazgos.push({ ficha: null, regla: "Economía", gravedad: "error", detalle });
  const saldo = {}, participantes = new Set();
  let fondos = 0;
  for (const a of registro.filter(x => x.tipo === "economia" && Number.isFinite(x.delta))) {
    for (const id of a.participantes ?? []) if (!participantes.has(id)) { participantes.add(id); fondos += creditosDe(id); }
    saldo[a.recurso] = (saldo[a.recurso] ?? 0) + a.delta;
    if (a.recurso === "pc" && saldo.pc < -fondos) h(`Acontecimiento ${a.orden}: gasto de ${-a.delta} PC sin fondos (saldo ${saldo.pc}; créditos del grupo ${fondos})`);
  }
  for (const id of new Set([...Object.keys(saldo), ...Object.keys(recursos)])) {
    const v = Number(recursos[id] ?? 0), e = saldo[id] ?? 0;
    if (v !== e) h(`${id}: ${v} en el guardado; ingresos − gastos acreditados = ${e}`);
  }
  return hallazgos;
}

export function fiscalizarPartida(guardado, catalogo, opciones = {}) {
  const hallazgos = [];
  const h = (ficha, regla, detalle) => hallazgos.push({ ficha, regla, gravedad: "error", detalle });
  const fichas = new Map(catalogo.map(f => [f.id, f]));
  const miembros = Object.values(guardado?.partyMembers ?? {});
  if (!miembros.length) h(null, "Guardado", "Partida sin personajes");
  if (guardado?.playerCharacterId && !guardado.partyMembers?.[guardado.playerCharacterId]) h(guardado.playerCharacterId, "Guardado", "El personaje jugador no está en el grupo");
  const registro = guardado?.acontecimientos ?? [];
  const fondos = [...new Set(registro.filter(a => a.tipo === "economia").flatMap(a => a.participantes ?? []))]
    .reduce((t, id) => t + (fichas.get(id)?.creditos ?? 0), 0);
  for (const a of registro) {
    const n = { moira: a.gasto, municion: a.consumo, economia: a.delta }[a.tipo];
    if (a.tipo in { moira: 1, municion: 1, economia: 1 } && !Number.isFinite(n)) h(a.actorId ?? null, "Registro", `Acontecimiento ${a.orden} (${a.tipo}) sin cantidad válida`);
    else if ((a.tipo === "moira" || a.tipo === "municion") && n <= 0) h(a.actorId ?? null, "Registro", `Acontecimiento ${a.orden}: ${a.tipo} ${n}; solo se acreditan consumos`);
  }
  hallazgos.push(...fiscalizarEquipo(miembros, fichas, registro), ...fiscalizarEconomia(guardado?.resources ?? {}, registro, id => fichas.get(id)?.creditos ?? 0));
  for (const m of miembros) {
    const base = fichas.get(m.baseId);
    if (!base) { h(m.baseId ?? null, "Guardado", "Personaje sin ficha en el catálogo del módulo"); continue; }
    if (m.base && JSON.stringify(m.base) !== JSON.stringify(base)) h(base.id, "Guardado", "La ficha base del guardado no coincide con el catálogo");
    hallazgos.push(...fiscalizarCreacion(base, opciones));
    const mejoras = (guardado.mejoras ?? []).filter(x => x.actorId === base.id);
    hallazgos.push(...fiscalizarEvolucion(base, { habilidades: m.habilidades, atributos: m.atributos ?? base.atributos }, mejoras));
    for (const nivel of ["sano", "herido", "tullido"]) {
      const v = m.vidaActual?.[nivel], max = base.niveles?.[nivel];
      if (!Number.isInteger(v) || v < 0 || v > max) h(base.id, "Vida", `${nivel}: ${v} fuera de 0–${max}`);
    }
    const pe = m.puntosEpicosActuales;
    if (!Number.isInteger(pe) || pe < 0 || pe > base.puntosEpicos) h(base.id, "Puntos Épicos", `${pe} fuera de 0–${base.puntosEpicos}`);
    const gastada = registro.filter(a => a.tipo === "moira" && a.actorId === base.id).reduce((t, a) => t + a.gasto, 0);
    if (Number.isInteger(pe) && pe !== base.puntosEpicos - gastada) h(base.id, "Moira", `${pe} PE; catálogo ${base.puntosEpicos} − ${gastada} gastados acreditados = ${base.puntosEpicos - gastada}`);
    // Munición del arma principal: solo se consume (recargar mueve reserva a
    // cargador, no crea balas); el total debe cuadrar con lo acreditado.
    if (base.arma?.magazineSize !== undefined && m.municion) {
      const inicial = base.arma.magazineSize + (base.arma.ammoReserve ?? 0);
      const consumida = registro.filter(a => a.tipo === "municion" && a.actorId === base.id).reduce((t, a) => t + a.consumo, 0);
      // Cargadores fabricados en el taller y puestos en el arma (src/data/tallerPartida.js).
      const hecha = registro.filter(a => a.tipo === "municion_taller" && a.actorId === base.id && a.balas > 0 && a.proyecto).reduce((t, a) => t + a.balas, 0);
      const total = (m.municion.cargador ?? 0) + (m.municion.reserva ?? 0), debe = inicial - consumida + hecha;
      if (total !== debe) h(base.id, "Munición", `${total} balas; catálogo ${inicial} − ${consumida} consumidas acreditadas${hecha ? ` + ${hecha} del taller` : ""} = ${debe}`);
    }
    if (!ESTADOS.has(m.estadoDisponibilidad)) h(base.id, "Estado", `Estado desconocido: ${m.estadoDisponibilidad}`);
  }
  const pc = guardado?.resources?.pc;
  if (pc !== undefined && (!Number.isInteger(pc) || pc < -fondos)) h(null, "Dinero", `Saldo de PC del grupo: ${pc}; créditos de las fichas ${fondos}`);
  return hallazgos;
}
