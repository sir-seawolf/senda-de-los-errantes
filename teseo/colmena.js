/* colmena.js — la vida del Teseo: Hestia, Achates, Luis y los sistemas que se averían. UNA SOLA FUENTE para el paseo libre y para la visita con visor o mando (D32):
   misma lógica, mismos datos y misma clave de guardado, así que lo que pasa en una forma de jugar sigue en la otra.
   Es un programa clásico: nave.html lo carga siempre, antes de quien lo usa.
   SENDA_COLMENA.visita({scene,doorObjs,eye:()=>({x,y,z}),habitat}) → {update(),mostrar(si),colmena,mundo,…}. habitat (el cuerpo y la rutina de Luis) es opcional.  */
(()=>{
const ColmenaA4=(()=>{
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
const CERTEZAS = ["hecho", "rumor", "creencia", "sospecha"];

function pnj(mundo, id) {
  if (typeof id !== "string" || !id) throw new TypeError("Identificador de PNJ inválido");
  mundo.pnj ??= {};
  return mundo.pnj[id] ??= { actitud: null, conocimientos: [], recuerdos: [] };
}

// Crea el estado del PNJ a partir de su perfil la primera vez que aparece.
// Si ya existe (partida guardada, otra escena), no lo toca.
function sembrar(mundo, perfil) {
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
function aprender(mundo, npcId, { id, certeza = "hecho", via, fuente = null, escena, minuto, falso = false }) {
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

function conocimiento(mundo, npcId, id) {
  return mundo.pnj?.[npcId]?.conocimientos.find(c => c.id === id) ?? null;
}

function sabe(mundo, npcId, id, certezas = null) {
  const c = conocimiento(mundo, npcId, id);
  return !!c && (!certezas || certezas.includes(c.certeza));
}

// Recuerdos de interacción: qué ocurrió con quién, no cada frase.
function recordar(mundo, npcId, { id, con = null, escena, minuto }) {
  if (typeof id !== "string" || !id) throw new TypeError("Recuerdo sin id");
  const p = pnj(mundo, npcId);
  if (p.recuerdos.some(r => r.id === id)) return;
  p.recuerdos.push({ id, con, escena: escena === undefined ? (mundo.escena ?? null) : escena,
    minuto: minuto === undefined ? minutoActual(mundo) : minuto });
}

function recuerda(mundo, npcId, id) {
  return !!mundo.pnj?.[npcId]?.recuerdos.some(r => r.id === id);
}

function cambiarActitud(mundo, npcId, actitud) {
  if (typeof actitud !== "string" || !actitud) throw new TypeError("Actitud inválida");
  pnj(mundo, npcId).actitud = actitud;
}

function actitud(mundo, npcId) {
  return mundo.pnj?.[npcId]?.actitud ?? null;
}

// Requisitos declarativos de escenas y diálogos. Un PNJ ausente no sabe ni
// recuerda nada.
function cumpleRequisitosPnj(mundo, r) {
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
function aplicarConsecuenciasPnj(mundo, cons, fuente = null, momento = {}) {
  for (const c of cons.npcLearn ?? []) {
    aprender(mundo, c.npc, { id: c.id, certeza: c.certeza ?? "hecho", via: c.via ?? "comunicado",
      fuente: c.fuente ?? fuente, falso: !!c.falso, ...momento });
  }
  for (const r of cons.npcRemember ?? []) recordar(mundo, r.npc, { id: r.id, con: r.con ?? fuente, ...momento });
  for (const [npc, valor] of Object.entries(cons.npcAttitude ?? {})) cambiarActitud(mundo, npc, valor);
}

// Los plazos se expresan en minutos de ficción. Los pulsos no son minutos.
// Un evento puede llevar un efecto sobre los PNJ (npcLearn, npcRemember,
// npcAttitude): así un actor aprende fuera de cámara una sola vez.
function reloj(mundo) {
  return mundo.reloj ??= { minutos: 0, pulsos: 0, eventos: [] };
}

function programar(mundo, id, demora, flag, efecto = null) {
  const r = reloj(mundo);
  if (!Number.isSafeInteger(demora) || demora < 0 || !Number.isSafeInteger(r.minutos + demora))
    throw new RangeError("Plazo inválido");
  if (r.eventos.some(e => e.id === id)) return;
  r.eventos.push({ id, vence: r.minutos + demora, flag, ejecutado: false, ...(efecto ? { efecto } : {}) });
}

function avanzar(mundo, minutos, pulsos = 0) {
  const r = reloj(mundo);
  if (![minutos,pulsos,r.minutos+minutos,r.pulsos+pulsos].every(n=>Number.isSafeInteger(n) && n>=0))
    throw new RangeError("Tiempo inválido");
  r.minutos += minutos;
  r.pulsos += pulsos;
  for (const e of r.eventos.slice().sort((a,b)=>a.vence-b.vence)) {
    if (e.ejecutado || e.vence > r.minutos) continue;
    if (e.flag) mundo.flags[e.flag] = true;
    if (e.efecto) aplicarConsecuenciasPnj(mundo, e.efecto, e.id, { escena: null, minuto: e.vence });
    e.ejecutado = true;
  }
}

// Colmena: un nodo (Hestia) que percibe los sistemas, encarga tareas a agentes
// móviles (los PD) y recibe su resultado. Lógica pura sobre `mundo`, sin three.js
// ni DOM: avanza aunque la estancia no esté cargada o el jugador no esté presente.
// La vista solo copia posiciones y traduce los eventos (luces, puertas, paneles).
//
// Reutiliza el conocimiento y la memoria de los PNJ (npcKnowledge) y el reloj
// narrativo (narrativeClock). En la visita, un minuto de reloj es un minuto real.
// Los datos de cada escenario (grafo, sistemas, agentes, eventos) van aparte, de
// modo que el mismo módulo sirve al Teseo y a EP-7.

// Camino más corto por el grafo de puntos transitables (pocos nodos: Dijkstra simple).
function ruta(grafo, desde, hasta) {
  const dist = new Map([[desde, 0]]), previo = new Map(), pendientes = new Set(Object.keys(grafo.nodos));
  const d = (a, b) => Math.hypot(grafo.nodos[a].x - grafo.nodos[b].x, grafo.nodos[a].z - grafo.nodos[b].z);
  while (pendientes.size) {
    let u = null;
    for (const n of pendientes) if (dist.has(n) && (u === null || dist.get(n) < dist.get(u))) u = n;
    if (u === null) return null;
    if (u === hasta) break;
    pendientes.delete(u);
    for (const [a, b] of grafo.aristas) {
      const v = a === u ? b : b === u ? a : null;
      if (v === null || !pendientes.has(v)) continue;
      const nd = dist.get(u) + d(u, v);
      if (!dist.has(v) || nd < dist.get(v)) { dist.set(v, nd); previo.set(v, u); }
    }
  }
  if (!dist.has(hasta)) return null;
  const camino = [hasta];
  while (camino[0] !== desde) camino.unshift(previo.get(camino[0]));
  return camino;
}

// Los tres grados de una avería, de menos a más. «intacto» es el estado "ok".
const GRADOS = ["deteriorado", "averiado", "destruido"];

// opciones.reparar(sistema, agente, estado): lo que de verdad cuesta arreglarlo (la ficha de reglas/taller.js y sus piezas).
// Devuelve {ok:true} o {ok:false, falta}. Sin él, el agente repara siempre.
function crearColmena(datos, mundo, emitir = () => {}, { reparar = null } = {}) {
  const { nodo, grafo } = datos;
  mundo.flags ??= {};
  const c = mundo.colmena ??= { segundos: 0, agentes: {}, sistemas: {}, atendidos: [] };
  for (const perfil of datos.perfiles) sembrar(mundo, perfil);
  for (const a of datos.agentes) {
    const n = grafo.nodos[a.base];
    c.agentes[a.id] ??= { nodo: a.base, x: n.x, z: n.z, estado: "reposo", tarea: null, camino: [], trabajo: 0, puerta: null };
  }
  for (const id of Object.keys(datos.sistemas)) c.sistemas[id] ??= { estado: "ok" };
  for (const e of datos.eventos ?? []) programar(mundo, e.id, e.minutos, e.flag);
  const definicion = id => datos.agentes.find(a => a.id === id);

  // Hestia percibe la avería por sus sensores y la encarga en silencio.
  // Un daño mayor sobre algo ya estropeado lo agrava: es la misma incidencia, con más trabajo por delante.
  function averia(sistema, grado = "averiado") {
    const s = c.sistemas[sistema];
    if (!s) return false;
    if (s.estado !== "ok") {
      if (GRADOS.indexOf(grado) <= GRADOS.indexOf(s.grado ?? "averiado")) return false;
      s.grado = grado;
      emitir({ tipo: "sistema", id: sistema, accion: "agrava", grado });
      return true;
    }
    s.estado = "averiado"; s.grado = grado; delete s.falta; delete s.por;
    s.incidencia = (s.incidencia ?? 0) + 1;
    aprender(mundo, nodo, { id: `${sistema}.averia`, via: "sensores", fuente: sistema, escena: null });
    emitir({ tipo: "sistema", id: sistema, accion: "averia", grado });
    asignar(sistema);
    return true;
  }

  function asignar(sistema) {
    const def = datos.sistemas[sistema];
    const libre = Object.entries(c.agentes).find(([id, a]) =>
      a.estado === "reposo" && definicion(id).oficios.includes(def.oficio));
    if (!libre) return false;
    const [id, a] = libre;
    a.tarea = sistema;
    a.estado = "yendo";
    a.camino = ruta(grafo, a.nodo, def.nodo).slice(1);
    c.sistemas[sistema].estado = "asignado";
    aprender(mundo, id, { id: `tarea.${sistema}`, via: "colmena", fuente: nodo, escena: null });
    emitir({ tipo: "colmena", id, accion: "tarea", sistema });
    return true;
  }

  // Lo que ocurre a bordo y no es una avería. Hestia no oye: lo sabe por los sensores de la sala.
  // Un golpe serio donde un PD puede llegar se manda revisar; lo demás solo queda anotado.
  const REVISAR = ["impacto", "rotura", "explosion"];
  function percibir({ tipo, sala, x, z }) {
    if (!sala) return false;
    aprender(mundo, nodo, { id: `suceso.${tipo}.${sala}`, via: "sensores", fuente: sala, escena: null });
    if (!REVISAR.includes(tipo)) return false;
    const cerca = Object.entries(grafo.nodos).filter(([, n]) => n.sala === sala && !n.puerta)
      .sort(([, a], [, b]) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
    if (!cerca || c.revisar?.nodo === cerca[0]) return false;
    if (Object.values(c.agentes).some(a => a.revisa?.nodo === cerca[0] && a.estado !== "volviendo")) return false;
    c.revisar = { nodo: cerca[0], tipo, sala, x, z };
    emitir({ tipo: "colmena", id: nodo, accion: "percibe", suceso: tipo, sala });
    return true;
  }

  // Las averías van primero: solo sale a revisar quien está en reposo.
  function revisar() {
    const libre = Object.entries(c.agentes).find(([, a]) => a.estado === "reposo");
    if (!libre) return false;
    const [id, a] = libre, r = c.revisar;
    c.revisar = null;
    a.revisa = r; a.estado = "yendo"; a.camino = ruta(grafo, a.nodo, r.nodo).slice(1);
    aprender(mundo, id, { id: `revisar.${r.sala}`, via: "colmena", fuente: nodo, escena: null });
    emitir({ tipo: "colmena", id, accion: "revision", sala: r.sala });
    if (!a.camino.length) llegar(id, a);
    return true;
  }

  // Un PD puede pararse un momento ante lo que percibe; la tarea y el camino no cambian.
  function atender(id, segundos) {
    const a = c.agentes[id];
    if (a) a.pausa = Math.max(a.pausa ?? 0, segundos);
  }

  function llegar(id, a) {
    a.estado = a.revisa ? "revisando" : "trabajando";
    a.trabajo = a.revisa ? datos.revision ?? 4 : datos.sistemas[a.tarea].duracion;
    emitir({ tipo: "habitante", id, accion: a.revisa ? "revisa" : "trabajo", sistema: a.tarea });
  }

  function mover(id, a, dt, bloqueado) {
    const destino = a.camino[0], n = grafo.nodos[destino];
    // El nodo abre la puerta justo a tiempo y la cierra cuando el agente ha pasado.
    if (n.puerta && a.puerta !== n.puerta && Math.hypot(n.x - a.x, n.z - a.z) < 1.5) {
      a.puerta = n.puerta;
      emitir({ tipo: "puerta", id: n.puerta, accion: "abrir", por: id });
    }
    const largo = Math.hypot(n.x - a.x, n.z - a.z), paso = Math.min(largo, dt * definicion(id).velocidad);
    const x = a.x + (n.x - a.x) * paso / (largo || 1), z = a.z + (n.z - a.z) * paso / (largo || 1);
    if (bloqueado?.(x, z)) return;
    a.x = x; a.z = z;
    if (paso < largo) return;
    a.nodo = destino;
    a.camino.shift();
    if (a.puerta && !n.puerta) {
      emitir({ tipo: "puerta", id: a.puerta, accion: "cerrar", por: id });
      a.puerta = null;
    }
    if (a.camino.length) return;
    if (a.estado === "yendo") {
      llegar(id, a);
    } else {
      a.estado = "reposo";
      emitir({ tipo: "habitante", id, accion: "reposo" });
    }
  }

  // El PD comunica el resultado a la colmena; Hestia lo sabe y lo muestra con el sistema.
  function terminar(id, a) {
    if (a.revisa) {
      const sala = a.revisa.sala;
      recordar(mundo, id, { id: `revisar.${sala}`, con: nodo, escena: null });
      aprender(mundo, nodo, { id: `revisado.${sala}`, via: "colmena", fuente: id, escena: null });
      emitir({ tipo: "colmena", id, accion: "revisado", sala });
      a.revisa = null;
      return volver(id, a);
    }
    const sistema = a.tarea, s = c.sistemas[sistema], r = reparar?.(sistema, id, s) ?? { ok: true };
    if (!r.ok) {
      s.estado = "espera"; s.falta = r.falta;
      aprender(mundo, nodo, { id: `${sistema}.espera`, via: "colmena", fuente: id, escena: null });
      emitir({ tipo: "sistema", id: sistema, accion: "espera", falta: r.falta, por: id });
      a.tarea = null;
      return volver(id, a);
    }
    arreglado(s, id);
    recordar(mundo, id, { id: `tarea.${sistema}`, con: nodo, escena: null });
    aprender(mundo, nodo, { id: `${sistema}.reparado`, via: "colmena", fuente: id, escena: null });
    emitir({ tipo: "sistema", id: sistema, accion: "resuelto", por: id });
    a.tarea = null;
    a.ultima = sistema;
    volver(id, a);
  }

  function arreglado(s, por) { s.estado = "ok"; s.por = por; delete s.grado; delete s.falta; }

  // Lo ha arreglado otro (el visitante): los sensores lo notan y quien iba para allá se da la vuelta.
  function resuelto(sistema, por) {
    const s = c.sistemas[sistema];
    if (!s || s.estado === "ok") return false;
    arreglado(s, por);
    aprender(mundo, nodo, { id: `${sistema}.reparado`, via: "sensores", fuente: sistema, escena: null });
    emitir({ tipo: "sistema", id: sistema, accion: "resuelto", por });
    for (const [id, a] of Object.entries(c.agentes)) if (a.tarea === sistema) { a.tarea = null; volver(id, a); }
    return true;
  }

  // Han entrado piezas: lo que esperaba y ya se puede hacer vuelve a la cola. `puede` evita viajes en balde.
  function suministro(puede = () => true) {
    let n = 0;
    for (const [sistema, s] of Object.entries(c.sistemas)) if (s.estado === "espera" && puede(sistema, s)) { s.estado = "averiado"; delete s.falta; n++; }
    return n;
  }

  function volver(id, a) {
    const base = definicion(id).base, n = grafo.nodos[base];
    a.estado = "volviendo";
    a.camino = ruta(grafo, a.nodo, base).slice(1);
    if (!a.camino.length && Math.hypot(n.x - a.x, n.z - a.z) > 0.01) a.camino = [base];
    if (!a.camino.length) a.estado = "reposo";
  }

  function tick(dt, { bloqueado } = {}) {
    c.segundos += dt;
    const minutos = Math.floor(c.segundos / 60) - reloj(mundo).minutos;
    if (minutos > 0) avanzar(mundo, minutos);
    for (const e of datos.eventos ?? []) {
      if (mundo.flags[e.flag] && !c.atendidos.includes(e.id)) {
        c.atendidos.push(e.id);
        averia(e.sistema);
      }
    }
    // Una avería sin agente libre espera a que alguno quede en reposo.
    for (const [sistema, s] of Object.entries(c.sistemas)) if (s.estado === "averiado") asignar(sistema);
    if (c.revisar) revisar();
    for (const [id, a] of Object.entries(c.agentes)) {
      if (a.pausa > 0) { a.pausa -= dt; continue; }
      if (a.camino.length) mover(id, a, dt, bloqueado);
      else if ((a.estado === "trabajando" || a.estado === "revisando") && (a.trabajo -= dt) <= 0) terminar(id, a);
    }
  }

  return { tick, averia, resuelto, suministro, percibir, atender, get estado() { return c; } };
}

// Luis (Robogato) en la visita: memoria del visitante, reconocimiento e
// iniciativa ante los sistemas del Teseo. Lógica pura sobre el mismo `mundo`
// que la colmena; la vista mueve el cuerpo y pinta los ojos.
// Canon (DOSSIER_PERSONAJES, caps. 23, 33, 38): observador y leal, analiza
// sistemas; sus ojos dicen más de su estado que sus palabras.

const OJOS = { evalua: 0x39ff8a, reconoce: 0xffe27a };

function crearLuis(mundo, perfil, colmena) {
  sembrar(mundo, perfil);
  const id = perfil.id;

  // Al acercarse el visitante: la primera vez lo evalúa, después lo reconoce.
  function saludo() {
    const reconoce = recuerda(mundo, id, "encuentro.visitante");
    if (!reconoce) aprender(mundo, id, { id: "visitante", via: "observacion", escena: null });
    recordar(mundo, id, { id: "encuentro.visitante", con: "visitante", escena: null });
    return { reconoce, ojos: reconoce ? OJOS.reconoce : OJOS.evalua, segundos: reconoce ? 1.2 : 2.5 };
  }

  // Cada avería es una incidencia numerada: conocer la anterior no basta.
  const incidencia = sistema => `${sistema}.averia.${colmena.estado.sistemas[sistema]?.incidencia ?? 0}`;

  const espera = n => n.replace(".averia.", ".espera.");

  // Ante una avería que aún no conoce, toma la iniciativa de ir a la consola.
  function aviso(sistema) {
    const n = incidencia(sistema);
    if (sabe(mundo, id, colmena.estado.sistemas[sistema]?.estado === "espera" ? espera(n) : n)) return null;
    return { ir: "consulta", ojos: OJOS.evalua };
  }

  // En la consola lee el estado real de los sistemas que vigila la colmena.
  function consulta() {
    const vistos = [];
    for (const [sistema, s] of Object.entries(colmena.estado.sistemas)) {
      const averia = incidencia(sistema), reparado = averia.replace(".averia.", ".reparado.");
      if (s.estado !== "ok" && !sabe(mundo, id, averia)) {
        aprender(mundo, id, { id: averia, via: "consola", fuente: "hestia", escena: null });
        vistos.push(averia);
      }
      if (s.estado === "espera" && !sabe(mundo, id, espera(averia))) {
        aprender(mundo, id, { id: espera(averia), via: "consola", fuente: "hestia", escena: null });
        vistos.push(espera(averia));
      }
      if (s.estado === "ok" && sabe(mundo, id, averia) && !sabe(mundo, id, reparado)) {
        const por = s.por ?? Object.entries(colmena.estado.agentes).find(([, a]) => a.ultima === sistema)?.[0] ?? null; // guardados de antes del 28/12/2026: sin «por»
        aprender(mundo, id, { id: reparado, via: "consola", fuente: por, escena: null });
        vistos.push(reparado);
      }
    }
    const pendiente = Object.values(colmena.estado.sistemas).some(s => s.estado !== "ok");
    return { vistos, ojos: pendiente ? OJOS.evalua : null };
  }

  return { id, saludo, aviso, consulta };
}

return {crearColmena,crearLuis,ruta,sabe,recuerda}
})()
const COLMENA_DATOS={"nota": "Piloto de colmena en la cubierta 0 del Teseo: Hestia percibe una avería en un panel de distribución del pasillo y Achates sale de la bahía de carga de droides a repararlo. Coordenadas de la nave publicada (salas dro y pasL, puerta [0,'z',4.25,16.5]).", "nodo": "hestia", "perfiles": [{"id": "hestia", "nombre": "Hestia", "fuente": "BlogCapitulos/System/nota_canon_Teseo_Hestia_Becky.md y DOSSIER_PERSONAJES.md", "personalidad": "Nodo de la colmena de PD. No habla con nadie: se manifiesta en luces, patrones y sistemas que responden justo a tiempo. Actúa, no declara que actúa. Dirige a los PD en reparaciones continuas, de fondo.", "relaciones": {"becky": "voz de a bordo del Teseo mientras se completa la transición", "pd": "colmena que administra"}, "objetivos": ["Mantener el Teseo en marcha y mejorándolo poco a poco a través de los PD"], "manifestacion": "Sistemas que controla: paneles, luces y puertas. Nunca una réplica hablada.", "actitudInicial": null, "conocimientos": []}, {"id": "achates", "nombre": "Achates (PD-2)", "fuente": "BlogCapitulos/cap_23_La_colmena_emergente.md y DOSSIER_PERSONAJES.md («Los PD»)", "personalidad": "El que acompaña. El que ejecuta sin preguntar. En un panel de distribución desconecta, prueba, sustituye lo quemado de la caja de recambios y vuelve a conectar: un ciclo limpio, sin pausa. Sin confirmación verbal, sin luces.", "relaciones": {"argos": "PD-1, la otra unidad comprada en DP9", "hestia": "nodo de la colmena"}, "objetivos": [], "actitudInicial": null, "conocimientos": [], "notasDirector": "Robot humanoide de servicio, gris metálico apagado. Cuerpo provisional: assets/3d/pd_pequeno.glb."}], "grafo": {"nodos": {"nicho": {"x": 16.5, "z": 6.4, "sala": "dro"}, "bahia_puerta": {"x": 16.5, "z": 4.25, "puerta": "dro", "sala": "dro"}, "pasillo_este": {"x": 16.5, "z": 3.65, "sala": "pasL"}, "pasillo_panel": {"x": 11.0, "z": 3.5, "sala": "pasL", "mira": {"x": 11.0, "z": 3.05}}}, "aristas": [["nicho", "bahia_puerta"], ["bahia_puerta", "pasillo_este"], ["pasillo_este", "pasillo_panel"]]}, "puertas": {"dro": {"x": 16.5, "z": 4.25, "lvl": 0}}, "sistemas": {"panel_pasillo": {"nombre": "Panel de distribución del pasillo", "nodo": "pasillo_panel", "oficio": "electrico", "duracion": 12, "panel": {"x": 11.0, "y": 1.35, "z": 3.07}, "duracionNota": "Ritmo de presentación del ciclo de Achates, no una regla."}}, "agentes": [{"id": "achates", "base": "nicho", "oficios": ["electrico"], "velocidad": 0.5, "modelo": "a3/pd_pequeno.glb"}], "revision": 4, "revisionNota": "Segundos que Achates mira el sitio de un golpe. Ritmo de presentación, no una regla.", "eventos": [{"id": "teseo.panel_pasillo.fallo", "minutos": 1, "flag": "panel_pasillo_fallo", "sistema": "panel_pasillo"}], "habitantes": {"luis": {"id": "luis", "nombre": "Luis (Robogato)", "fuente": "BlogCapitulos/System/DOSSIER_PERSONAJES.md («Robogato (Luis / DummyBot)») y caps. 23, 33 y 38", "personalidad": "Tranquilo, leal, observador, irónicamente poético sin pretenderlo. Explorador, reconocimiento, análisis y sistemas. El color de sus ojos dice más de su estado que sus palabras.", "relaciones": {"miguel": "amigo del protagonista", "hestia": "nodo de la colmena que mantiene el Teseo"}, "objetivos": ["Vigilar el estado del Teseo", "Acompañar a quien se lo pida"], "actitudInicial": null, "conocimientos": [], "notasDirector": "Ojos: verde al evaluar con preocupación (cap. 23), amarillo tenue un instante al reconocer (cap. 33). Cuerpo de la visita: a3/luis.glb con su rutina del comedor."}}}
// Luis: un solo cuerpo y una sola rutina para el paseo libre y para la capa con visor o mando. Quien lo pide pone el escenario y, si tiene, su sombra de contacto.
const variantes=new Map()
const acabados={
 acero_pulido:[0xb6b8af,.88,.29],junta_goma:[0x302f2b,.01,.88],
 carcasa_marfil:[0xb6a789,.09,.63],metal_expuesto:[0x96948d,.77,.44],
 mecanica:[0x434851,.68,.57],marcas_rojas:[0xbc4e2c,.32,.6],oxido:[0x9b4421,.14,.86]}
// Las recetas y el shader aged se importan de arte.js en el generador del piloto.
function envejecer(src){
 if(variantes.has(src))return variantes.get(src)
 const m=src.clone(),recipe=acabados[src.name]
 if(recipe){
 const [color,metalness,roughness]=recipe
 m.envMapIntensity=.38;m.color.setHex(color).convertSRGBToLinear();m.metalness=metalness;m.roughness=roughness
 m.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 rest;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrest=position;')
 s.fragmentShader=`varying vec3 rest;
 float grain(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec4 d=dot(i,vec3(1.,57.,113.))+vec4(0.,1.,57.,58.);
 vec4 a=mix(fract(sin(d)*43758.55),fract(sin(d+113.)*43758.55),f.z);
 return mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y);}
 `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float fine=grain(rest*310.);
 float wear=smoothstep(.64,.82,grain(rest*36.)*.61+fine*.39);
 diffuseColor.rgb*=.79+.26*fine;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.062,.019),wear*.86);`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+.3*(fine-.5)+wear*.2,.27,.96);')
 }
 }else if(src.name==='ojos'){m.color.setHex(0x54f792);m.emissive.setHex(0x03cd45)}
 variantes.set(src,m);return m
}


// Un agente recorre un grafo de puntos transitables. La ficha aporta clips, límites y reacciones.
function habitante({T,model,mixer,clips,points,valid,speed=.66,react,animation}){
 const actions=new Map(clips.map(c=>[c.name,mixer.clipAction(c)]))
 let state='',current,remaining=0,next=1,follow=false,step=0,noticed=false,face=null,urgent=null,foco=null
 const p=model.position
 function play(key,seconds=Infinity,once=false){
  if(state===key)return
  const a=actions.get(animation[key])||actions.get(animation.idle)
  if(current!==a){
   current?.fadeOut(.17)
   a.reset().setLoop(once?T.LoopOnce:T.LoopRepeat,once?1:Infinity)
   a.clampWhenFinished=once;a.fadeIn(.17).play();current=a
  }
  state=key;remaining=once?a.getClip().duration:seconds
 }
 function turn(x,z,dt){
  const delta=Math.atan2(x-p.x,z-p.z)-model.rotation.y
  const a=Math.atan2(Math.sin(delta),Math.cos(delta))
  model.rotation.y+=T.MathUtils.clamp(a,-dt*3.8,dt*3.8)
  return Math.abs(a)<.43
 }
 function clear(x,z){
  const n=Math.ceil(Math.hypot(x-p.x,z-p.z)/.09)
  for(let i=1;i<=n;i++)if(!valid(p.x+(x-p.x)*i/n,p.z+(z-p.z)*i/n))return false
  return true
 }
 function tick(dt,eye){
  const d=Math.hypot(p.x-eye.x,p.z-eye.z)
  const near=d<1.38&&Math.abs(eye.y-p.y)<2.6
  if(near&&!noticed)react('saludo',p)
  noticed=near
  remaining-=dt
  if(state==='enter'||state==='exit'){
   if(remaining<=0)state==='enter'?play('sit',3.6):play('idle',.6)
   return
  }
  if(state==='sit'){
   if(near||follow||urgent||foco||remaining<=0)play('exit',0,true)
   return
  }
  // Un suceso (percepcion.js): se para, se vuelve hacia él y, si procede, se acerca. Después sigue la ruta donde la dejó.
  if(foco&&!urgent){
   play('look',Infinity);turn(foco.x,foco.z,dt)
   if((foco.t-=dt)<=0){if(foco.ir)urgent={...foco.ir,face:{x:foco.x,z:foco.z},wait:2.6};foco=null;remaining=0}
   return
  }
  if(near&&!urgent?.suceso){play('look',1);turn(eye.x,eye.z,dt);return}
  if(state!=='walk'&&state!=='turn'&&remaining>0&&!follow&&!urgent){
   if(face)turn(face.x,face.z,dt)
   return
  }
  let target=urgent||points[next]
  if(follow){
   if(d<1.45){play('look',1);turn(eye.x,eye.z,dt);return}
   // Elegir el punto visible más cercano al jugador si la mesa corta el trayecto.
   const candidates=points.filter(q=>clear(q.x,q.z)).sort((a,b)=>Math.hypot(a.x-eye.x,a.z-eye.z)-Math.hypot(b.x-eye.x,b.z-eye.z))
   target=clear(eye.x,eye.z)?eye:candidates[0]
   if(!target){play('look');return}
  }
  if(!clear(target.x,target.z)){
   urgent=null
   next=points.findIndex(q=>clear(q.x,q.z))
   if(next<0)next=0
   play('idle',.5);return
  }
  const len=Math.hypot(target.x-p.x,target.z-p.z)
  if(len<.05){
   if(follow){play('look');turn(eye.x,eye.z,dt);return}
   // Iniciativa: tras un encargo vuelve a su ruta donde la dejó.
   if(target===urgent){urgent=null;face=target.face||null;if(target.action)react(target.action,p);play('idle',target.wait||1.7);return}
   if(target.rest){
    p.x=target.x;p.z=target.z
    if(!turn(target.face.x,target.face.z,dt)){play('turn');return}
    model.rotation.y=Math.atan2(target.face.x-p.x,target.face.z-p.z)
   }
   next=(next+1)%points.length
   if(target.action)react(target.action,p)
   face=target.face||null
   play(target.rest?'enter':'idle',target.wait||1.7,!!target.rest)
   return
  }
  if(!turn(target.x,target.z,dt)){play('turn');return}
  play('walk')
  const advance=Math.min(dt*speed,len)
  p.x+=(target.x-p.x)*advance/len;p.z+=(target.z-p.z)*advance/len
  step+=advance
  if(step>.31){react('paso',p);step=0}
 }
 play('idle',2)
 return {tick,encargo(accion){const q=points.find(q=>q.action===accion);if(q){urgent=q;remaining=0}return !!q},atender(x,z,t,acercarse){
  let ir=null
  if(acercarse){const d=Math.hypot(p.x-x,p.z-z),a=Math.atan2(p.x-x,p.z-z)
   if(d>.95)for(const k of [0,.6,-.6,1.2,-1.2,2,-2]){const q={x:x+Math.sin(a+k)*.62,z:z+Math.cos(a+k)*.62,suceso:true};if(valid(q.x,q.z)&&clear(q.x,q.z)){ir=q;break}}}
  foco={x,z,t,ir}
 },
 // Dónde está y qué le toca: se guarda con el mundo, para que siga ahí al cambiar de modo o al volver.
 get sitio(){return {x:+p.x.toFixed(2),z:+p.z.toFixed(2),ry:+model.rotation.y.toFixed(2),next,follow}},
 situar(s){if(!s||!valid(s.x,s.z)||!points[s.next])return false;p.x=s.x;p.z=s.z;model.rotation.y=s.ry||0;next=s.next;follow=!!s.follow;return true},
 get foco(){return foco},get urgent(){return urgent},get state(){return state},get follow(){return follow},toggle(){
  follow=!follow;remaining=0
  if(!follow){next=points.findIndex(q=>clear(q.x,q.z));if(next<0)next=0}
 }}
}
function rutinaComedor(h,T,free){
 const points=[{x:4.35,z:1.22,rest:!!h.perch,face:{x:4.35,z:2}},{x:4.86,z:2.6,action:'consulta',face:{x:5.68,z:2.77},wait:2.4},
  {x:4.61,z:1.56},{x:2.64,z:1.54,wait:2},{x:1.26,z:1.54},{x:2.8,z:1.54},{x:4.35,z:1.55,wait:.1}]
 const valid=(x,z)=>x>1&&x<5.13&&z>1.18&&z<3.05&&free(x,z,0)
 return habitante({T,model:h.robot,mixer:h.mix,clips:h.clips,points,valid,
  animation:{idle:'idle',walk:'walk',enter:'sit_enter',sit:'sit',exit:'sit_exit',look:'idle',turn:'idle'},
  react:(accion,pos)=>window.dispatchEvent(new CustomEvent('senda:evento',{detail:{tipo:'habitante',id:'luis',accion,posicion:pos.toArray()}}))})
}

function sombraContacto(T,par,x,y,z,w,d){
 const c=document.createElement('canvas');c.width=c.height=64
 const q=c.getContext('2d'),g=q.createRadialGradient(32,32,1,32,32,32)
 g.addColorStop(0,'rgba(3,10,20,.85)');g.addColorStop(1,'rgba(3,10,20,0)');q.fillStyle=g;q.fillRect(0,0,64,64)
 const o=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}))
 o.rotation.x=-Math.PI/2;o.position.set(x,y+.005,z);par.add(o);return o
}
async function cuerpoLuis({T=window.THREE,par,free,contacto=(...a)=>sombraContacto(T,par,...a)}){
 const {scene:robot,animations:clips}=await new T.GLTFLoader().loadAsync('a3/luis.glb')
 const perch=await window.SENDA_PROPS?.poner('nave','caja_metal',4.35,0,1.02,0,{par}).catch(()=>null)
 if(perch)perch.scale.set(.6,.345,.46)
 const box=new T.Box3().setFromObject(robot)
 robot.position.set(4.35,-box.min.y,1.52);robot.rotation.y=.07;robot.userData.vivo=true
 robot.traverse(o=>{if(o.isMesh){o.material=envejecer(o.material);o.castShadow=o.receiveShadow=true}})
 par.add(robot)
 const pie=contacto(4.35,0,1.52,.88,.62),mix=new T.AnimationMixer(robot);pie.userData.vivo=true
 return {robot,clips,mix,perch,pie,routine:rutinaComedor({robot,mix,clips,perch},T,free)}
}
// El comedor del paseo libre: carga a Luis y su consola cuando quien juega se acerca, y les da cuerda.
function comedorPaseo({T,scene,free,eye}){
 const h={robot:null,mix:null,routine:null,perch:null};let pedido=false
 h.update=dt=>{
  const p=eye()
  if(!pedido&&p.y<2.7&&p.x<11){pedido=true
   window.SENDA_PROPS?.poner('nave','consola',5.68,0,2.77,-Math.PI/2,{par:scene}).then(o=>{h.consola=o}).catch(()=>{})
   cuerpoLuis({T,par:scene,free}).then(v=>Object.assign(h,v)).catch(e=>console.warn('comedor: sin Luis',e))}
  if(!h.routine)return
  h.routine.tick(Math.min(.09,dt),p);h.mix.update(dt)
  h.pie.position.x=h.robot.position.x;h.pie.position.z=h.robot.position.z
 }
 // Los mismos bultos que en la visita con visor. Solo estorba lo que acerca más: nadie se queda encajado si Luis se le arrima.
 h.estorba=(x,z,nx,nz)=>{const c=(X,Z,a,b)=>Math.abs(nx-X)<a&&Math.abs(nz-Z)<b&&Math.hypot(nx-X,nz-Z)<Math.hypot(x-X,z-Z),r=h.robot?.position
  return !!(h.perch&&c(4.35,1.02,.39,.32)||h.consola&&c(5.68,2.77,.45,.5)||r&&Math.hypot(nx-r.x,nz-r.z)<.44&&Math.hypot(nx-r.x,nz-r.z)<Math.hypot(x-r.x,z-r.z))}
 h.cerca=()=>{const p=eye(),r=h.robot?.position;return !!r&&p.y<2.7&&Math.hypot(p.x-r.x,p.z-r.z)<1.5}
 h.mostrar=si=>{for(const o of [h.robot,h.perch,h.pie,h.consola])if(o)o.visible=si}
 return h
}
// Vista de la colmena en la visita del Teseo. La lógica vive en colmena.mjs
// (empaquetada por piloto.py como ColmenaA4) y avanza aunque el PD no se vea:
// esta capa solo copia posiciones y traduce eventos a los sistemas de la nave.
// Hestia no habla ni tiene cuerpo: se manifiesta en el panel, la luz y la puerta.
function colmenaVisita({T=window.THREE,scene,doorObjs,datos=COLMENA_DATOS,eye,habitat=null,free=null}){
 const paseo=!habitat&&free?comedorPaseo({T,scene,free,eye}):null;habitat??=paseo
 const CLAVE=(window.SENDA_CLAVE||String)('teseo.colmena.1')
 let mundo={}
 try{mundo=JSON.parse(localStorage.getItem(CLAVE)||'{}')}catch(e){mundo={}}
 const vistas=[]
 const emitir=ev=>{
  const a=ev.tipo==='habitante'||ev.tipo==='colmena'?colmena.estado.agentes[ev.id]:null
  const detail={...ev,...(a?{posicion:[a.x,0,a.z]}:{})}
  vistas.forEach(v=>v(ev))
  window.dispatchEvent(new CustomEvent('senda:evento',{detail}))
 }
 // Lo que cuesta arreglar una avería es la ficha común de taller.js, con las piezas del depósito de a bordo.
 const TALLER=window.SENDA_BANCO,caso=(id,s)=>({grado:s.grado||'averiado',caso:s.incidencia})
 const colmena=ColmenaA4.crearColmena(datos,mundo,emitir,TALLER?.repararSolo?{reparar:(id,agente,s)=>TALLER.repararSolo(id,agente,caso(id,s))}:{})

 const estrenar=o=>{if(o.isMesh&&o.frustumCulled){o.frustumCulled=false;o.onAfterRender=()=>{o.frustumCulled=true;o.onAfterRender=()=>{}}}}
 // Panel de distribución: un piloto y una luz corta. Ámbar intermitente = avería.
 const sistema=datos.sistemas.panel_pasillo,pp=sistema.panel
 const piloto=new T.Mesh(new T.BoxGeometry(.08,.05,.02),new T.MeshStandardMaterial({color:0x222222,emissive:0x0a1a12,emissiveIntensity:1}))
 // Caja del panel (provisional hasta la revisión visual): el piloto va en su frente.
 const caja=new T.Mesh(new T.BoxGeometry(.34,.46,.06),new T.MeshStandardMaterial({color:0x3a4048,metalness:.6,roughness:.5}))
 const COLOR_CAJA={ok:0x3a4048,deteriorado:0x3a4048,averiado:0x2f3338,destruido:0x15120f}
 // Frente del panel: dos filas de automáticos, rótulo y bornes. Cada grado de avería se ve: borne suelto, relé quemado, módulo reventado.
 const FRENTE={},frente=typeof document==='undefined'?null:new T.Mesh(new T.PlaneGeometry(.32,.44),new T.MeshStandardMaterial({metalness:.25,roughness:.6}))
 function dibujarFrente(g){
  if(FRENTE[g])return FRENTE[g]
  const c=document.createElement('canvas');c.width=256;c.height=352;const q=c.getContext('2d'),R=(x,y,w,h,k)=>{q.fillStyle=k;q.fillRect(x,y,w,h)}
  let n=7;const az=()=>(n=n*16807%2147483647)/2147483647
  R(0,0,256,352,'#59636c');R(6,6,244,340,'#6d7780');R(14,96,228,236,'#23292e')
  for(const [x,y] of [[14,14],[242,14],[14,338],[242,338]]){q.fillStyle='#363c42';q.beginPath();q.arc(x,y,5,0,7);q.fill();R(x-4,y-1,8,2,'#9aa4ac')}
  R(24,18,150,30,'#d9a531');q.fillStyle='#1b1a14';q.font='bold 19px sans-serif';q.fillText('PASILLO · C0',32,40)
  for(let f=0;f<2;f++){R(22,112+f*92,212,6,'#8c979f');for(let i=0;i<6;i++){const x=26+i*35,y=122+f*92,mal=g!=='ok'&&g!=='deteriorado'&&f===0&&(i===2||i===3)
   R(x,y,31,62,mal?'#171310':'#cfd4d2');R(x+3,y+3,25,12,mal?'#2a211b':'#eef1ee');R(x+10,y+(mal||i===5&&f?36:22),11,18,mal?'#0c0a09':'#20262b');R(x+12,y+(mal?38:i===5&&f?38:24),7,4,'#c9502f')}}
  q.lineWidth=5;const hilo=(k,a)=>{q.strokeStyle=k;q.beginPath();q.moveTo(a[0],a[1]);q.bezierCurveTo(a[2],a[3],a[4],a[5],a[6],a[7]);q.stroke()}
  hilo('#a8372b',[40,330,44,304,60,300,62,284]);hilo('#2f6f8f',[60,332,66,306,96,304,98,284]);hilo('#d9a531',[82,332,96,310,130,308,132,284])
  if(g==='deteriorado'||g==='averiado'){hilo('#2f6f8f',[150,330,168,300,214,316,206,296]);R(202,288,8,10,'#c98f4a')}
  if(g==='averiado'||g==='destruido'){const m=(x,y,r,o)=>{const d=q.createRadialGradient(x,y,2,x,y,r);d.addColorStop(0,`rgba(8,6,5,${o})`);d.addColorStop(.5,`rgba(20,14,10,${o*.6})`);d.addColorStop(1,'rgba(20,14,10,0)');q.fillStyle=d;q.fillRect(0,0,256,352)}
   m(112,140,g==='destruido'?170:74,.95);if(g==='destruido'){m(150,210,130,.9)
    q.fillStyle='#050404';q.beginPath();for(let i=0;i<=16;i++){const a=i/16*6.283,r=44+az()*34;q[i?'lineTo':'moveTo'](126+Math.cos(a)*r*1.15,168+Math.sin(a)*r)}q.fill()
    hilo('#a8372b',[96,150,120,210,84,230,104,262]);hilo('#d9a531',[140,140,176,190,150,214,172,250]);hilo('#c98f4a',[122,176,130,200,118,214,126,236])
    for(let i=0;i<9;i++)R(84+az()*84,140+az()*60,5+az()*14,3+az()*7,['#7d878e','#33251b','#b98a44'][i%3])}}
  const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=4;return FRENTE[g]=t
 }
 caja.position.set(pp.x,pp.y-.12,pp.z+.03);caja.name='panel_pasillo'
 piloto.scale.set(.5,.62,1)
 piloto.position.set(pp.x,pp.y,pp.z+.07);piloto.name='panel_pasillo_piloto'
 caja.userData.vivo=piloto.userData.vivo=true;scene.add(caja) // vivo: rendimiento (perf.js) no lo funde con las paredes
 if(frente){frente.name='panel_pasillo_frente';frente.userData.vivo=true;frente.material.map=dibujarFrente('ok');scene.add(frente)}
 const luz=new T.PointLight(0xffa040,0,1.6,2);luz.position.set(pp.x,pp.y,pp.z+.15)
 scene.add(piloto,luz);[caja,piloto,frente].forEach(o=>o&&estrenar(o))
 // Anclar el panel a la pared real: rayo desde el punto de trabajo hacia donde mira el PD.
 let anclado=!T.Raycaster,intentos=0
 function anclar(){
  const n=datos.grafo.nodos[sistema.nodo],m=n.mira
  const origen=new T.Vector3(n.x,pp.y,n.z),dir=new T.Vector3(m.x-n.x,0,m.z-n.z).normalize()
  const propios=new Set([caja,piloto])
  const mallas=[];scene.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh&&o.visible&&!propios.has(o))mallas.push(o)})
  const hit=new T.Raycaster(origen,dir,0,1.5).intersectObjects(mallas,false)[0]
  if(!hit)return ++intentos>120
  const p=hit.point.clone().addScaledVector(dir,-.03)
  caja.position.set(p.x,pp.y-.12,p.z)
  const lado=new T.Vector3(-dir.z,0,dir.x);piloto.position.copy(p).addScaledVector(dir,-.032).addScaledVector(lado,.1);piloto.position.y=pp.y+.055
  if(frente){frente.position.set(p.x,pp.y-.12,p.z).addScaledVector(dir,-.0315);frente.rotation.y=Math.atan2(-dir.x,-dir.z)}
  caja.rotation.y=piloto.rotation.y=Math.atan2(dir.x,dir.z)
  luz.position.copy(p).addScaledVector(dir,-.15)
  return true
 }
 let pulso=0,chispa=0,pintado=null
 vistas.push(ev=>{if(ev.tipo!=='sistema')return;if(ev.accion==='resuelto')pulso=1.6;if(ev.accion==='averia'||ev.accion==='agrava')chispa=6;guardar()})
 function pintarPanel(t){
  // recién averiado: seis segundos de tartamudeo que se ven desde medio pasillo; luego, el aviso ámbar de siempre
  const s=colmena.estado.sistemas.panel_pasillo,e=s.estado,m=piloto.material,g=e==='ok'?'ok':s.grado||'averiado'
  if(pintado!==g){pintado=g;if(frente){frente.material.map=dibujarFrente(g);frente.material.needsUpdate=true}caja.material.color?.setHex(COLOR_CAJA[g])}
  if(e!=='ok'){
   // deteriorado: ámbar fijo y flojo · averiado: parpadea · destruido: apagado, con un chispazo suelto · en espera de piezas: dos destellos y pausa
   const on=chispa>0?Math.sin(t*47)*Math.sin(t*31+1)>-.1:e==='espera'?[0,2].includes(Math.floor(t*4)%8):g==='deteriorado'?true:g==='destruido'?Math.sin(t*61)*Math.sin(t*2.3)>.86:Math.floor(t*2.2)%2===0
   m.emissive.setHex(on?0xff8a1c:0x2a1200);luz.color.setHex(0xffa040);luz.intensity=on?(chispa>0?1.3:g==='deteriorado'?.22:.55):0;luz.distance=chispa>0?4.5:1.6
  }else{
   m.emissive.setHex(0x0a1a12);luz.distance=1.6
   luz.color.setHex(0x7fd8ff);luz.intensity=pulso>0?Math.sin(pulso/1.6*Math.PI)*.7:0
  }
 }

 // Puerta de la bahía de droides: Hestia la abre justo a tiempo y la cierra tras el PD.
 const puertas={}
 for(const [id,p] of Object.entries(datos.puertas)){
  const d=doorObjs.find(d=>d.lvl===p.lvl&&Math.abs(d.x-p.x)<.1&&Math.abs(d.z-p.z)<.1)
  if(d)puertas[id]={d,abierta:false,valor:0}
 }
 vistas.push(ev=>{if(ev.tipo==='puerta'&&puertas[ev.id])puertas[ev.id].abierta=ev.accion==='abrir'})
 // Tras el bucle de puertas de la nave, en cada render: no depende de su orden.
 const previo=scene.onBeforeRender
 scene.onBeforeRender=function(...args){
  previo?.apply(this,args)
  for(const p of Object.values(puertas)){
   if(!p.abierta&&p.valor<=0)continue
   p.d.open=p.valor
   p.d.leaf.position.x=p.valor*1.02;p.d.leaf.visible=p.valor<.97
  }
 }

 // Cuerpo del PD: modelo provisional pd_pequeno.glb con sus clips.
 const cuerpos={}
 for(const def of datos.agentes){
  new T.GLTFLoader().loadAsync(def.modelo).then(({scene:s,animations})=>{
   const mix=new T.AnimationMixer(s),acciones=new Map(animations.map(c=>[c.name,mix.clipAction(c)]))
   s.traverse(o=>{if(o.isMesh)o.castShadow=true})
   s.visible=visible;s.userData.vivo=true;scene.add(s);cuerpos[def.id]={s,mix,acciones,actual:null};const a=colmena.estado.agentes[def.id];if(a)s.position.set(a.x,0,a.z)
   // se dibuja una vez aunque no esté en cuadro: así su material se prepara al cargar y no da un tirón la primera vez que aparece
   s.traverse(estrenar)
  }).catch(e=>console.warn('colmena: sin modelo',def.id,e))
 }
 const atento={} // hacia dónde mira cada PD y cuánto le queda
 const clip={reposo:'idle',yendo:'walk',volviendo:'walk',trabajando:'Fixing_Kneeling'}
 function pintarAgente(id,a,dt){
  const c=cuerpos[id];if(!c)return
  const parado=a.camino.length&&c.s.position.distanceTo(new T.Vector3(a.x,0,a.z))<1e-4
  const at=atento[id]&&(atento[id].t-=dt)>0?atento[id]:null
  const nombre=parado||a.pausa>0?'idle':clip[a.estado]||'idle'
  const accion=c.acciones.get(nombre)||c.acciones.get('idle')
  if(accion&&c.actual!==accion){c.actual?.fadeOut(.2);accion.reset().fadeIn(.2).play();c.actual=accion}
  const hacia=at?at:a.estado==='revisando'?a.revisa:a.camino.length?datos.grafo.nodos[a.camino[0]]:a.estado==='trabajando'?datos.grafo.nodos[a.nodo].mira:null
  if(hacia){
   const giro=Math.atan2(hacia.x-a.x,hacia.z-a.z)-c.s.rotation.y
   c.s.rotation.y+=T.MathUtils.clamp(Math.atan2(Math.sin(giro),Math.cos(giro)),-dt*4,dt*4)
  }
  c.s.position.set(a.x,0,a.z)
  c.mix.update(dt)
 }

 // Hestia y Achates ante lo que ocurre a bordo, cada uno según su función.
 // Hestia no tiene oídos ni sitio: los sensores de cada sala le dicen qué ha pasado, y contesta con luz y encargos.
 // Achates es un PD: percibe desde donde está, mira, y se para solo ante una amenaza. No se asusta, no curiosea y no deja su tarea.
 const SU=window.SENDA_SUCESOS
 vistas.push(ev=>{if(ev.tipo==='colmena'&&ev.accion==='percibe')pulso=1.6})
 if(SU){
  addEventListener('senda:evento',e=>{const d=e.detail;if(d.tipo!=='suceso'||d.gen||d.id==='averia'||!d.posicion)return
   const [x,y,z]=d.posicion
   // Un daño de verdad también avería: un golpe pesado contra el panel, o una explosión en el pasillo. Es estado de la nave, no una regla de juego.
   const cerca=Math.hypot(x-pp.x,y-pp.y,z-pp.z);const peor={deteriorado:'averiado',averiado:'destruido',destruido:'destruido'}[colmena.estado.sistemas.panel_pasillo.grado]
   // Un golpe lo deteriora, un disparo lo avería y una explosión encima lo destruye; repetirlo lo empeora un grado.
   const grado=d.id==='explosion'?(cerca<2?'destruido':cerca<5?'averiado':null):cerca<1&&{impacto:peor||'deteriorado',disparo:peor||'averiado'}[d.id];if(grado&&colmena.averia('panel_pasillo',grado))return
   colmena.percibir({tipo:d.id,sala:SU.mapa().sector?.(x,y,z)??null,x,z})})
  SU.poblacion({id:'colmena',
   gente:()=>Object.entries(colmena.estado.agentes).filter(([id])=>cuerpos[id]).map(([id,a])=>({id,x:a.x,y:0,z:a.z,ry:cuerpos[id].s.rotation.y+Math.PI,oficio:'maquina',edad:'adulto',solo:['mirar','observar'],atento:a.estado==='trabajando'?.5:1,ref:id})),
   reaccionar:(id,d,s)=>{const a=colmena.estado.agentes[id],amenaza=SU.TIPOS[s.tipo].clase==='amenaza'
    if(a.estado==='trabajando'&&!amenaza)return
    if(a.camino.length&&!amenaza&&d.r==='mirar')return
    const t=Math.min(amenaza?3:1.6,d.dura);atento[id]={x:d.foco[0],z:d.foco[2],t};if(a.estado!=='reposo')colmena.atender(id,t)}})
 }

 // Luis: recuerda al visitante, reconoce la avería y toma la iniciativa de consultarla.
 // Reutiliza su rutina del comedor (habitantes.js) y sus ojos (material «ojos»).
 const luis=datos.habitantes?.luis?ColmenaA4.crearLuis(mundo,datos.habitantes.luis,colmena):null
 let ojos=null,base=null,brillo=0,pendiente=false,aviso=null
 function mirar(color,segundos=Infinity){
  if(!ojos?.length){
   ojos=[];habitat?.robot?.traverse(o=>{if(o.isMesh&&o.material?.name==='ojos'&&!ojos.includes(o.material))ojos.push(o.material)})
   base??=ojos[0]?.emissive.getHex()
  }
  if(color===null){brillo=0;ojos.forEach(m=>m.emissive.setHex(base));return}
  ojos.forEach(m=>m.emissive.setHex(color));brillo=segundos
 }
 if(luis){
  // La avería es un suceso: el panel chisporrotea donde está y Hestia lo avisa con un pitido en la consola del comedor.
  // Luis solo toma la iniciativa si percibe alguno de los dos; si no, lo sabrá en su siguiente consulta.
  const S=window.SENDA_SUCESOS
  vistas.push(ev=>{
   if(ev.tipo!=='sistema'||!/^(averia|espera)$/.test(ev.accion))return
   if(ev.accion==='espera'){S?S.emitir({tipo:'averia',pos:[5.55,1.1,2.77],sistema:ev.id,sonido:['beep'],fuerza:1.4}):aviso=luis.aviso(ev.id);return}
   if(!S){aviso=luis.aviso(ev.id);return}
   S.emitir({tipo:'averia',pos:[pp.x,pp.y,pp.z],sistema:ev.id,sonido:['fluo']})
   S.emitir({tipo:'averia',pos:[5.55,1.1,2.77],sistema:ev.id,sonido:['beep'],fuerza:1.4})
  })
  if(habitat)S?.poblacion({id:'teseo',
   gente:()=>{const m=habitat?.robot;return m&&habitat.routine?[{id:'luis',x:m.position.x,y:m.position.y,z:m.position.z,ry:m.rotation.y+Math.PI,oficio:'tecnico',edad:'adulto',solo:['mirar','observar','investigar'],atento:1,ref:m}]:[]},
   reaccionar:(m,d,s)=>{
    if(s.sistema){aviso??=luis.aviso(s.sistema);return}
    const f=d.foco;habitat.routine.atender(f[0],f[2],d.r==='mirar'?.9:Math.min(3,d.dura),d.r!=='mirar'&&s.tipo!=='alarma')
    if(s.tipo==='alarma')habitat.routine.encargo('consulta')
    if(d.r!=='mirar'&&!pendiente)mirar(0x39ff8a,Math.min(4,d.dura+1))
   }})
  if(habitat)S?.probar([['💥 Panel destruido',()=>colmena.averia('panel_pasillo','destruido')],['☕ Cae una taza',()=>{const z=window.SENDA_FISICA?.ZONAS.get('comedor'),i=z?.lista.find(i=>i.n==='taza_desconchada');z?.activar().then(ok=>{if(!ok||z.enMano||!i)return;z.devolver(i.o);z.empujar(i.o,{x:.75,y:.12,z:-.1})})}],
   ['⚠️ Avería',()=>colmena.averia('panel_pasillo')],['📦 Golpe en el pasillo',()=>S.emitir({tipo:'impacto',pos:[13,.4,3.65],sonido:['clang']})],...(habitat.choose?[['🚨 Alarma',()=>{habitat.choose(2);setTimeout(()=>habitat.choose(0),14000)}]]:[])])
  addEventListener('senda:evento',e=>{
   const d=e.detail;if(d.tipo!=='habitante'||d.id!=='luis')return
   if(paseo&&d.accion==='paso')window.SFX?.('step',{v:.3,pos:d.posicion})
   if(d.accion==='saludo'){const r=luis.saludo();if(!pendiente)mirar(r.ojos,r.segundos)}
   if(d.accion==='consulta'){
    const r=luis.consulta()
    pendiente=!!r.ojos;aviso=null
    r.ojos?mirar(r.ojos):mirar(null)
    if(r.vistos.length)window.dispatchEvent(new CustomEvent('senda:evento',{detail:{tipo:'conocimiento',id:'luis',accion:'consulta',vistos:r.vistos}}))
   }
  })
 }
 // El panel en el taller: el visitante puede adelantarse a Achates, o poner lo que a él le falta. Las piezas que entran al depósito reabren lo que esperaba.
 const NOMBRE_PIEZA={basico:'un componente básico',funcional:'un componente funcional',raro:'un componente raro'}
 if(TALLER?.sistemas&&!TALLER.sistemas.some(s=>s.id==='panel_pasillo')){
  TALLER.sistemas.push({id:'panel_pasillo',nombre:'Panel del pasillo',x:pp.x,y:pp.y,z:pp.z+.35,
   vista(){const s=colmena.estado.sistemas.panel_pasillo;if(s.estado==='ok')return null;const a=Object.values(colmena.estado.agentes).find(a=>a.tarea==='panel_pasillo')
    return {...caso('panel_pasillo',s),quien:s.estado==='espera'?'Achates ha venido y se ha vuelto: le falta '+NOMBRE_PIEZA[s.falta]+'.'+(luis&&ColmenaA4.sabe(mundo,'luis','panel_pasillo.espera.'+s.incidencia)?' Luis lo ha leído en la consola.':''):a?.estado==='trabajando'?'Achates está con él.':a?'Achates viene de camino.':'Hestia ya lo sabe.'}},
   resuelto:por=>colmena.resuelto('panel_pasillo',por)})
  const reabrir=()=>colmena.suministro((id,s)=>TALLER.hayPara(id,caso(id,s)))
  addEventListener('senda:evento',e=>{if(e.detail.tipo==='taller'&&e.detail.accion==='piezas')reabrir()});reabrir()
 }
 // El jugador en el paso detiene al PD, que espera sin cambiar de tarea.
 const bloqueado=(x,z)=>{const p=eye();return Math.abs(p.y-1.6)<2.6&&Math.hypot(p.x-x,p.z-z)<.45}
 let antes=performance.now(),guardado=0,visible=true,situado=false
 // Durante una escena rodada la colmena se aparta: ni se ve ni avanza, y al acabar sigue donde estaba. La luz se apaga pero no se quita: cambiar el número de luces recompila todos los materiales.
 function mostrar(si){if(visible===si)return;visible=si;luz.intensity=0;for(const o of [caja,frente,piloto,...Object.values(cuerpos).map(c=>c.s)])if(o)o.visible=si;paseo?.mostrar(si)}
 function guardar(){guardado=0;if(situado)mundo.luis=habitat.routine.sitio;try{localStorage.setItem(CLAVE,JSON.stringify(mundo))}catch(e){}} // al momento cuando cambia un sistema: recargar no lo pierde
 function update(){
  const ahora=performance.now(),dt=Math.min(.1,(ahora-antes)/1000);antes=ahora
  if(!visible)return
  colmena.tick(dt,{bloqueado})
  paseo?.update(dt)
  if(!situado&&habitat?.routine){habitat.routine.situar?.(mundo.luis);situado=!!habitat.routine.situar}
  if(!anclado)anclado=anclar()
  pulso=Math.max(0,pulso-dt);chispa=Math.max(0,chispa-dt)
  // Luis cargado tarde: si hay avería que no conoce, el encargo espera a su rutina.
  // El encargo espera a que el comedor haya cargado a Luis.
  if(aviso&&habitat?.routine?.encargo(aviso.ir)){pendiente=true;mirar(aviso.ojos);aviso=null}
  if(brillo>0&&brillo!==Infinity&&(brillo-=dt)<=0)mirar(null)
  const ojo=eye()
  for(const p of Object.values(puertas)){
   const cerca=Math.hypot(ojo.x-p.d.x,ojo.z-p.d.z)<1.7
   p.valor+=((p.abierta||(cerca&&p.valor>0)?1:0)-p.valor)*Math.min(1,dt*4)
   if(p.valor<.01&&!p.abierta&&p.valor>0){p.valor=0;p.d.open=0;p.d.leaf.position.x=0;p.d.leaf.visible=true}
  }
  pintarPanel(ahora/1000)
  for(const [id,a] of Object.entries(colmena.estado.agentes))pintarAgente(id,a,dt)
  if((guardado+=dt)>5)guardar()
 }
 // Lo que se le puede pedir a Luis de cerca, igual que en el brazal de la visita.
 const trato=paseo?{texto:()=>paseo.cerca()?(paseo.routine.follow?'🐾 Luis · volver a su rutina':'🐾 Luis · que me siga'):'',usar(){if(!paseo.cerca())return false;paseo.routine.toggle();guardar();return true},estorba:paseo.estorba}:null
 addEventListener('pagehide',guardar)
 return {update,mostrar,colmena,mundo,trato,habitat,
  luis,get ojos(){return ojos},get aviso(){return aviso},
  sabe:(npc,id)=>ColmenaA4.sabe(mundo,npc,id),recuerda:(npc,id)=>ColmenaA4.recuerda(mundo,npc,id),
  get cuerpos(){return cuerpos},get piloto(){return piloto},get puertas(){return puertas}}
}
window.SENDA_COLMENA={logica:ColmenaA4,datos:COLMENA_DATOS,visita:colmenaVisita,luis:cuerpoLuis,acabados,envejecer,variantes}
})()
