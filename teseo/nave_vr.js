/* nave_vr.js — capa de VR, mando y visita guiada del Teseo. La carga nave.html con ?zona, ?vr, ?test o ?prueba y trabaja sobre window.ship.
   Desde U2 (31/12/2026) este archivo ES la fuente: antes se generaba encadenando JUEGO_QS/TESEO_XR/*.js por sustitución de texto. */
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
// Vista de la colmena en la visita del Teseo. La lógica vive en colmena.mjs
// (empaquetada por piloto.py como ColmenaA4) y avanza aunque el PD no se vea:
// esta capa solo copia posiciones y traduce eventos a los sistemas de la nave.
// Hestia no habla ni tiene cuerpo: se manifiesta en el panel, la luz y la puerta.
function colmenaVisita({datos,eye,habitat=null}){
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
 scene.add(caja)
 if(frente){frente.name='panel_pasillo_frente';frente.userData.vivo=true;scene.add(frente)}
 const luz=new T.PointLight(0xffa040,0,1.6,2);luz.position.set(pp.x,pp.y,pp.z+.15)
 scene.add(piloto,luz)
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
   scene.add(s);cuerpos[def.id]={s,mix,acciones,actual:null}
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
  S?.poblacion({id:'teseo',
   gente:()=>{const m=habitat?.robot;return m&&habitat.routine?[{id:'luis',x:m.position.x,y:m.position.y,z:m.position.z,ry:m.rotation.y+Math.PI,oficio:'tecnico',edad:'adulto',solo:['mirar','observar','investigar'],atento:1,ref:m}]:[]},
   reaccionar:(m,d,s)=>{
    if(s.sistema){aviso??=luis.aviso(s.sistema);return}
    const f=d.foco;habitat.routine.atender(f[0],f[2],d.r==='mirar'?.9:Math.min(3,d.dura),d.r!=='mirar'&&s.tipo!=='alarma')
    if(s.tipo==='alarma')habitat.routine.encargo('consulta')
    if(d.r!=='mirar'&&!pendiente)mirar(0x39ff8a,Math.min(4,d.dura+1))
   }})
  S?.probar([['💥 Panel destruido',()=>colmena.averia('panel_pasillo','destruido')],['☕ Cae una taza',()=>{const z=window.SENDA_FISICA?.ZONAS.get('comedor'),i=z?.lista.find(i=>i.n==='taza_desconchada');z?.activar().then(ok=>{if(!ok||z.enMano||!i)return;z.devolver(i.o);z.empujar(i.o,{x:.75,y:.12,z:-.1})})}],
   ['⚠️ Avería',()=>colmena.averia('panel_pasillo')],['📦 Golpe en el pasillo',()=>S.emitir({tipo:'impacto',pos:[13,.4,3.65],sonido:['clang']})],['🚨 Alarma',()=>{habitat.choose(2);setTimeout(()=>habitat.choose(0),14000)}]])
  addEventListener('senda:evento',e=>{
   const d=e.detail;if(d.tipo!=='habitante'||d.id!=='luis')return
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
 let antes=performance.now(),guardado=0
 function guardar(){guardado=0;try{localStorage.setItem(CLAVE,JSON.stringify(mundo))}catch(e){}} // al momento cuando cambia un sistema: recargar no lo pierde
 function update(){
  const ahora=performance.now(),dt=Math.min(.1,(ahora-antes)/1000);antes=ahora
  colmena.tick(dt,{bloqueado})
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
 return {update,colmena,mundo,
  luis,get ojos(){return ojos},get aviso(){return aviso},
  sabe:(npc,id)=>ColmenaA4.sabe(mundo,npc,id),recuerda:(npc,id)=>ColmenaA4.recuerda(mundo,npc,id),
  get cuerpos(){return cuerpos},get piloto(){return piloto},get puertas(){return puertas}}
}

// Nivel 1. Adaptación local del interior habitable de EP-7.
function estacionEP(vehiculo,embarcar){
 const world=new T.Scene(),grp=new T.Group(),obst=[[]],TS=2,XL=56,HH=22,y0=0
 const {steel,black,gold,texPlate,steelfang}=vehiculo
 const materials=new Map()
 const cm=color=>{
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.72}))
  return materials.get(color)
 }
 const M={frame:cm(0x46535b),haz:gold,steel,glass:cm(0x174c58),dark:black}
 const light=new T.MeshBasicMaterial({color:0x9af8ef})
 const amber=new T.MeshBasicMaterial({color:0xffbc65})
 let cur=null
 function uvScale(g,w,h,d){ const uv=g.attributes.uv, dims=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]]; for(let f=0;f<6;f++){ const [fw,fh]=dims[f]; for(let i=0;i<4;i++){ const k=f*4+i; uv.setXY(k,uv.getX(k)*fw/TS,uv.getY(k)*fh/TS);} } }
function box(x0,z0,x1,z1,y0,y1,mat,o){ const w=Math.max(x1-x0,0.005),h=Math.max(y1-y0,0.005),d=Math.max(z1-z0,0.005); const g=new THREE.BoxGeometry(w,h,d); if(mat.map) uvScale(g,w,h,d);
  const b=new THREE.Mesh(g,mat); b.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2); (cur||grp).add(b); if(o&&o.lvl!=null) obst[o.lvl].push([x0,z0,x1,z1]); return b; }
function wall(axis,at,a0,a1,y0,y1,holes,mat,side){ const T=0.1, o=side*0.05; holes=(holes||[]).filter(h=>h[1]>a0&&h[0]<a1).sort((p,q)=>p[0]-q[0]);
  const seg=(a,b,ya,yb)=>{ if(b-a<0.005||yb-ya<0.005) return; const m=axis==='x'?box(at+o-T/2,a,at+o+T/2,b,ya,yb,mat):box(a,at+o-T/2,b,at+o+T/2,ya,yb,mat); if(mat.map===texPlate){ const uv=m.geometry.attributes.uv, du=Math.floor(Math.abs(Math.sin(at*3.1+a*1.7)*4))*0.25, dv=Math.floor(Math.abs(Math.sin(at*2.3+a*5.9)*2))*0.5; for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)+du,uv.getY(i)+dv); } };
  let c=a0; for(const h of holes){ seg(c,h[0],y0,y1); seg(h[0],h[1],y0,y0+h[2]); seg(h[0],h[1],y0+h[3],y1); c=Math.max(c,h[1]); } seg(c,a1,y0,y1); }
function crate(x,z,y,w,d,h,col,lvl){ const m=cm(col); box(x,z,x+w,z+d,y,y+h,m,lvl!=null?{lvl}:null); const t=0.035;
  [[x,z],[x+w-t,z],[x,z+d-t],[x+w-t,z+d-t]].forEach(([a,b])=>box(a-0.005,b-0.005,a+t+0.005,b+t+0.005,y,y+h,M.frame));
  [y+0.02,y+h-0.05].forEach(yy=>box(x-0.008,z-0.008,x+w+0.008,z+d+0.008,yy,yy+0.035,M.frame));
  if(w>0.7) box(x+w/2-0.02,z-0.01,x+w/2+0.02,z,y,y+h,M.frame); if(d>0.7) box(x-0.01,z+d/2-0.02,x,z+d/2+0.02,y,y+h,M.frame);
  box(x+w*0.15,z-0.012,x+w*0.55,z-0.004,y+h*0.55,y+h*0.75,M.haz); }

 world.background=new T.Color(0x07141c)
 world.add(grp,new T.HemisphereLight(0xfff0d7,0x829ccc,1.12))
 const hang=new T.Group(),hall=new T.Group(),bay=new T.Group()
 grp.add(hang,hall,bay)
 const doors=[{x:42,z:26},{x:48,z:28.5}]
 const labels=[]
 function label(text,x,z,y,back=false){
  const c=document.createElement('canvas');c.width=512;c.height=88
  const g=c.getContext('2d')
  g.fillStyle='#10212a';g.fillRect(0,0,512,88);g.fillStyle='#ffc574';g.fillRect(0,0,9,88)
  g.fillStyle='#c9fff6';g.font='600 42px sans-serif';g.textAlign='center';g.fillText(text,256,58,482)
  const m=new T.MeshBasicMaterial({map:new T.CanvasTexture(c)})
  const o=new T.Mesh(new T.PlaneGeometry(2.4,.41),m)
  o.position.set(x,y,z);if(back)o.rotation.y=Math.PI
  cur.add(o);labels.push(m)
 }
 function lamp(x,z,y,color){
  const l=new T.PointLight(color,1.45,10);l.position.set(x,y,z);grp.add(l)
  box(x-1,z-.06,x+1,z+.06,y+.02,y+.07,amber)
 }
 cur=hang
 for(let x=4;x<XL;x+=6){ const t=new THREE.Mesh(new THREE.TorusGeometry(13,0.28,6,36,Math.PI),M.frame); t.rotation.y=Math.PI/2; t.position.set(x,0.4,13); t.scale.set(1,(HH-0.6)/13,1); hang.add(t);
    const t2=new THREE.Mesh(new THREE.TorusGeometry(12.7,0.08,6,36,Math.PI),M.steel); t2.rotation.y=Math.PI/2; t2.position.set(x,0.4,13); t2.scale.set(1,(HH-0.9)/12.7,1); hang.add(t2); }
  
 box(0,0,56,26,-.08,0,steel)
 box(0,0,56,26,22,22.1,black)
 wall('x',56,0,26,0,22,[],steel,-1)
 wall('x',0,0,26,0,22,[],steel,1)
 cur=hall
 wall('z',26,0,56,0,22,[[41.35,42.65,0,2.2]],steel,-1)
 cur=hang
 // Silueta atracada y campo del exterior, sin duplicar la nave completa.
 box(7,8.5,43,17.5,1,8,cm(0x4a3c30))
 const craft=steelfang(51,6);craft.rotation.y=Math.PI/2;hang.add(craft)
 lamp(47,15,3.8,0xb0deff)
 lamp(49,6,4,0xffdab0);lamp(42,24,3.8,0xffcd92)
 box(46.9,6,47.06,23.5,.001,.012,amber)
 box(42,23.35,47,23.5,.001,.012,amber)
 box(41.92,23.35,42.08,25.9,.001,.012,amber)
 label('01   /   ESTACIÓN',42,25.85,2.54,true)
 label('←   STEELFANG',45,25.85,1.65,true)
 cur=hall
 box(40,26,56,28.5,-.1,0,steel);box(40,26,56,28.5,3.2,3.3,black)
 for(const x of [40,56])wall('x',x,26,28.5,0,3.2,[],steel,1)
 wall('z',28.5,40,56,0,3.2,[[47.35,48.65,0,2.2]],steel,1)
 lamp(45,27,3,0xa6dbff)
 label('HANGAR   /   01',42,26.06,2.55)
 label('ALMACÉN   /   01',48,28.43,2.55,true)
 label('ALMACÉN   ←   6 m',42,28.43,1.6,true)
 // Mismas puertas que el Teseo (contexto.js): modos, guardado y eventos comunes.
 const umbral=d=>Math.abs(head().z-d.z)<.39&&Math.abs(head().x-d.x)<.9
 const puertas=doors.map((d,i)=>puertaInteractiva(i?'ep7.almacen':'ep7.hangar',()=>umbral(d)))
 const abierta=i=>puertas[i].modo==='abierta'
 const carga=estadoInteractivo('ep7.carga',{examinado:false})
 for(const [i,d] of doors.entries()){
  d.open=abierta(i)?1:0
  d.mesh=box(d.x-.66,d.z-.04,d.x+.66,d.z+.04,0,2.21,M.frame)
  d.mesh.position.x+=1.38*d.open
  box(d.x+.78,d.z-.17,d.x+1.04,d.z+.17,1,1.48,black)
  box(d.x+.81,d.z-.18,d.x+1.01,d.z+.18,1.13,1.36,light)
 }
 cur=hall;lamp(48,32,2.95,0xffdfae)
 let loaded=false
 function prepare(){
  if(loaded)return
  cur=bay
  box(40,28.5,56,36,-.08,0,steel);box(40,28.5,56,36,3.2,3.3,black)
  for(const x of [40,56])wall('x',x,28.5,36,0,3.2,[],steel,1)
  wall('z',36,40,56,0,3.2,[],steel,-1)
  label('SALIDA   /   CORREDOR',48,28.64,2.55)

  for(let k=0;k<3;k++){ const x=41+k*5; [0.05,0.95,1.85].forEach(h=>box(x,34.4,x+3.6,35.9,y0+h,y0+h+0.06,M.frame)); [[x,34.4],[x+3.55,34.4],[x,35.85],[x+3.55,35.85]].forEach(([a,b])=>box(a,b,a+0.05,b+0.05,y0,y0+2.5,M.frame)); obst[0].push([x,34.4,x+3.6,35.9]);
    for(let j=0;j<5;j++) crate(x+0.1+j*0.7,34.5,y0+[0.11,1.01,1.91][j%3],0.6,1.2,0.6,[0x5a3e2c,0x3f4d55,0x48513f,0x6a5442,0x343b40][(j+k)%5]); }
  crate(42,30.5,y0,1.6,1.2,1.2,0x6b4a30,0); crate(52,30,y0,1.4,1.4,1.0,0x3f4d55,0); 
  loaded=true
 }
 const place=()=>head().z<26?'Hangar':head().z<28.5?'Corredor':'Almacén'
 const distance=(x,z)=>Math.hypot(head().x-x,head().z-z)
 function valid(x,z){
  if(x<=40.35||x>=55.65||z<.8||z>=35.65)return false
  if(z<22&&x<45.8||Math.abs(x-51)<3.05&&Math.abs(z-6)<3.85)return false
  if(z>28.5&&!loaded)return false
  if(doors.some(d=>Math.abs(z-d.z)<.38&&(d.open<.99||Math.abs(x-d.x)>.39)))return false
  return !obst[0].some(([a,b,c,d])=>x>a-.28&&x<c+.28&&z>b-.28&&z<d+.28)
 }
 let message='',until=0
 function context(){
  if(distance(47.1,6)<1.9)return ['Embarcar',embarcar]
  const i=doors.findIndex(d=>distance(d.x,d.z)<1.78)
  if(i>=0){
   const d=doors[i]
   if(Math.abs(head().z-d.z)<.39)return ['Despeja el umbral',()=>{}]
   return ['Activar · '+(abierta(i)?'cerrar':'abrir')+' · '+(i?'almacén':'hangar'),()=>{
    if(i)prepare()
    const antes=abierta(i),res=puertas[i].orden(antes?'cerrada':'abierta')
    if(abierta(i)===antes){message=res;until=performance.now()+3000;return}
    audioA5.tone(1,[d.x,1,d.z],210,abierta(i)?500:90,.38)
   }]
  }
  if(head().z>28.9&&obst[0].some(([a,b,c,d])=>distance(T.MathUtils.clamp(head().x,a,c),T.MathUtils.clamp(head().z,b,d))<1.6))
   return ['Examinar · carga',()=>{message=fichasA12['ep7.carga'].detalle;until=performance.now()+5000;carga.cambiar('examinar',{examinado:true});audioA5.tone(1,head().toArray(),600,900,.15)}]
  return [place()+' · Plano',()=>{entrada.display(true);mapOpen=true;wrist.visible=true;drawMenu()}]
 }
 function update(dt){
  const p=head()
  if(p.z>23||abierta(1))prepare()
  doors.forEach((d,i)=>{
   if(Math.abs(p.z-d.z)<.4&&!abierta(i))puertas[i].orden('abierta',true)
   d.open=T.MathUtils.clamp(d.open+(abierta(i)?1:-1)*dt*1.65,0,1)
   d.mesh.position.x=d.x+1.38*d.open
  })
  // Las paredes de separación permanecen visibles desde ambos lados.
  hang.visible=p.z<26.4||doors[0].open>0
  bay.visible=p.z>28.1||doors[1].open>0
  if(mapOpen)drawMenu()
 }
 function map(){
  ink.fillStyle='#ffe0a6';ink.fillText('EP-7   /   01   ·   '+place(),18,50)
  ink.strokeStyle='#89cccb';ink.lineWidth=3
  const X=x=>85+(x-40)*18,Z=z=>90+z*16
  for(const [a,b,n] of [[0,26,'Hangar'],[26,28.5,'Corredor'],[28.5,36,'Almacén']]){
   ink.strokeRect(X(40),Z(a),288,(b-a)*16);ink.fillText(n,126,Z(a)+31)
  }
  ink.fillText('Steelfang',X(48),Z(6))
  for(const d of doors){ink.fillStyle=d.open>.99?'#8ff5ad':'#ffb04d';ink.fillRect(X(d.x)-11,Z(d.z)-5,22,10)}
  ink.fillStyle='#ff6969';ink.beginPath();ink.arc(X(head().x),Z(head().z),8,0,7);ink.fill()
  ink.fillText('●  Tú',80,731);textureMenu.needsUpdate=true
 }
 function dispose(){
  const owned=new Set()
  grp.traverse(o=>{if(o.geometry)owned.add(o.geometry);if(o.material&&![steel,black,gold,craft.children[2].material].includes(o.material))owned.add(o.material)})
  for(const m of labels)m.map.dispose()
  owned.forEach(x=>x.dispose())
 }
 return {world,valid,context,update,map,place,dispose,doors,puertas,prepare,bay,hang,notice:()=>performance.now()<until?message:''}
}

function crearSimulador(){
const scene=new T.Scene(),cam=new T.PerspectiveCamera(76,innerWidth/innerHeight,.035,4000)
let parked=true,round=null,token=0
function ctex(w,h,draw,rep){ const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h); const t=new THREE.CanvasTexture(c); if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;} t.anisotropy=8; return t; }
let SEED=7; const rnd=()=>{ SEED=(SEED*16807)%2147483647; return SEED/2147483647; };
function speckle(g,w,h,amp){ const im=g.getImageData(0,0,w,h), d=im.data; for(let i=0;i<d.length;i+=4){ const n=(rnd()-0.5)*amp; d[i]+=n; d[i+1]+=n; d[i+2]+=n; } g.putImageData(im,0,0); }
const FL=[0,4.5,9,13.5,18,22.5,27,31.5,36], CHR=3.2, HH=22, R0=0.28, XL=56, ZC=26, ZR=28.5, ZB=36, NL=FL.length, PW=5;
const OFF=l=>l>=PW;
let fang=null, eth=-2.75, eph=0.12, er=360; const extL=new THREE.DirectionalLight(0xffe6c8,1.1); extL.position.set(-300,260,-200); const extF=new THREE.DirectionalLight(0x9fc4ff,0.45); extF.position.set(300,-100,300); extL.visible=extF.visible=false; scene.add(extL,extF);
const texFang=ctex(1024,256,(g,w,h)=>{ SEED=303; g.fillStyle='#b9b4a2'; g.fillRect(0,0,w,h); speckle(g,w,h,20);
  for(let i=0;i<260;i++){ const x=rnd()*w,y=rnd()*h,a=10+rnd()*70,b=6+rnd()*30, c=rnd(); g.fillStyle=c<0.25?'rgba(60,55,45,.35)':c<0.4?'rgba(140,90,50,.35)':'rgba(255,255,255,.08)'; g.fillRect(x,y,a,b); g.strokeStyle='rgba(30,30,30,.35)'; g.strokeRect(x,y,a,b); }
  for(let i=0;i<w;i+=64){ g.fillStyle='rgba(30,30,30,.4)'; g.fillRect(i,0,2,h); }
  for(let i=0;i<120;i++){ const x=rnd()*w,y=h*0.35+rnd()*h*0.3; g.fillStyle=rnd()<0.18?'#ffd38a':'#2a2e33'; g.fillRect(x,y,4,3); } },true);
texFang.repeat.set(10,3);
function buildFang(){ fang=new THREE.Group();
  // EP-7 en vertical: corona ancha arriba (los nueve niveles y el hangar) y el colmillo que se estrecha hacia abajo, con una ligera curva
  const TOP=48, TIP=-255, RC=50, OV=0.82, bx=y=>y>=0?0:30*Math.pow(-y/(-TIP),2.2);
  const rad=y=>{ if(y>TOP) return Math.sqrt(Math.max(0,1-Math.pow((y-TOP)/12,2)))*RC*0.96+ (y<TOP+11?0:0);
    if(y>=0) return RC*(1+0.04*Math.sin(Math.PI*y/TOP));
    if(y>-6) return RC+3.5*Math.sin(Math.PI*(-y)/6); // reborde bajo la corona
    const s=(y-TIP)/(-TIP); return Math.max(0.4,RC*0.96*Math.pow(s,0.62)); };
  const YS=[]; for(let y=TOP+12;y>TOP;y-=1.5) YS.push(y); for(let y=TOP;y>=-6;y-=2) YS.push(y); for(let y=-8;y>TIP;y-=6) YS.push(y); YS.push(TIP);
  const Mr=64, pos=[], uv=[], idx=[];
  YS.forEach((y,i)=>{ const r=rad(y), cx=bx(y); for(let j=0;j<=Mr;j++){ const a=j/Mr*Math.PI*2, k=1+0.035*Math.sin(a*5)*(y<0?1:0); pos.push(cx+Math.sin(a)*r*k,y,Math.cos(a)*r*OV*k); uv.push(j/Mr,(y-TIP)/(TOP+12-TIP)); } });
  for(let i=0;i<YS.length-1;i++) for(let j=0;j<Mr;j++){ const ym=(YS[i]+YS[i+1])/2, am=(j+0.5)/Mr*Math.PI*2; if(ym>0&&ym<22.5&&Math.cos(am)<0&&Math.abs(Math.sin(am)*rad(ym))<28.5) continue; // hueco de la boca del hangar
    const a=i*(Mr+1)+j, b=a+Mr+1; idx.push(a,a+1,b,b,a+1,b+1); }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); geo.setIndex(idx); geo.computeVertexNormals();
  texFang.repeat.set(8,9); fang.add(new THREE.Mesh(geo,S(0xffffff,0.55,0.55,{map:texFang,side:THREE.DoubleSide})));
  // costillas oscuras a lo largo del colmillo
  for(let y=-20;y>TIP+30;y-=22){ const r=rad(y), b=new THREE.Mesh(new THREE.TorusGeometry(r*1.012,0.5+r*0.025,8,64),M.frame); b.rotation.x=Math.PI/2; b.scale.set(1,OV,1); b.position.set(bx(y),y,0); fang.add(b); }
  [0,TOP].forEach(y=>{ const b=new THREE.Mesh(new THREE.TorusGeometry(RC*1.04,1.1,8,72),M.frame); b.rotation.x=Math.PI/2; b.scale.set(1,OV,1); b.position.set(0,y,0); fang.add(b); });
  // ventanas de la corona: los cinco niveles de abajo con luz, los cuatro de arriba apagados (alguna luz de emergencia)
  { SEED=77; const lit=new THREE.MeshBasicMaterial({color:0xffd38a}), off=new THREE.MeshBasicMaterial({color:0x22272b}), em=new THREE.MeshBasicMaterial({color:0xff4a3a}), wg=new THREE.BoxGeometry(1.6,1.1,0.4);
    FL.forEach((fy,l)=>{ if(l===0) return; const y=fy+1.8; for(let k=0;k<70;k++){ const a=k/70*Math.PI*2; if(y<24&&Math.abs(Math.sin(a))<0.62&&Math.cos(a)<0) continue; // la boca del hangar
        const pw=!OFF(l), m=pw?(rnd()<0.62?lit:off):(rnd()<0.05?em:off), w=new THREE.Mesh(wg,m), r=rad(y)*1.003; w.position.set(Math.sin(a)*r,y,Math.cos(a)*r*OV); w.lookAt(Math.sin(a)*r*2,y,Math.cos(a)*r*OV*2); fang.add(w); } }); }
  // boca del hangar (56 × 22 m) con su campo de fuerza azul y el Teseo dentro, encendida
  { const zf=-RC*OV*Math.sqrt(1-Math.pow(28/RC,2))-0.5;
    const back=new THREE.Mesh(new THREE.BoxGeometry(56,22,26),new THREE.MeshBasicMaterial({color:0x4a3826,side:THREE.BackSide})); back.position.set(0,11,zf+13); fang.add(back);
    const glow=new THREE.Mesh(new THREE.PlaneGeometry(54,20),new THREE.MeshBasicMaterial({color:0xffd9a0})); glow.position.set(0,12,zf+25.8); glow.material.side=THREE.DoubleSide; fang.add(glow);
    const ship=new THREE.Mesh(new THREE.BoxGeometry(36,7,9),new THREE.MeshBasicMaterial({color:0x4a3c30})); ship.position.set(-3,4.5,zf+13); fang.add(ship);
    const ff=new THREE.Mesh(new THREE.PlaneGeometry(56,22),new THREE.MeshBasicMaterial({color:0x4fb8ff,transparent:true,opacity:0.16,depthWrite:false,side:THREE.DoubleSide})); ff.position.set(0,11,zf); fang.add(ff);
    [[0,22.6,58,1.4],[0,-0.6,58,1.4]].forEach(([x,y,w,h])=>{ const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,3),M.frame); b.position.set(x,y,zf-0.6); fang.add(b); });
    [-28.6,28.6].forEach(x=>{ const b=new THREE.Mesh(new THREE.BoxGeometry(1.4,24,3),M.frame); b.position.set(x,11,zf-0.6); fang.add(b); });
    for(let k=0;k<11;k++){ const l=new THREE.Mesh(new THREE.BoxGeometry(1.2,0.6,0.6),M.amb); l.position.set(-25+k*5,-1.6,zf-2.2); fang.add(l); } }
  // el nombre en el casco, grande, para quien quiera verlo
  { const t=ctex(1024,256,(g,w,h)=>{ g.clearRect(0,0,w,h); g.fillStyle='rgba(235,226,205,.92)'; g.font='900 190px "Barlow Condensed",Inter,sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('EP-7',w/2,h/2+8);
      g.globalCompositeOperation='destination-out'; SEED=5; for(let i=0;i<260;i++){ g.fillStyle=`rgba(0,0,0,${0.3+rnd()*0.7})`; g.fillRect(rnd()*w,rnd()*h,2+rnd()*14,1+rnd()*5); } });
    const nm=new THREE.Mesh(new THREE.CylinderGeometry(RC*1.06,RC*1.06,15,40,1,true,Math.PI-0.55,1.1),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,side:THREE.DoubleSide})); nm.scale.set(1,1,OV); nm.position.set(0,35,0); fang.add(nm); }
  // anillo de mantenimiento con gravedad parcial (el campo de béisbol de Kais), abrazando el colmillo bajo la corona
  { const y=-34, R=rad(y)+20, ring=new THREE.Group(); ring.position.set(bx(y),y,0); fang.add(ring);
    const tor=new THREE.Mesh(new THREE.TorusGeometry(R,2.8,10,80),S(0x9a9484,0.6,0.5,{map:texPlate})); tor.rotation.x=Math.PI/2; ring.add(tor);
    for(let k=0;k<6;k++){ const a=k*Math.PI/3, s=new THREE.Mesh(new THREE.CylinderGeometry(0.9,0.9,20,8),M.frame); s.position.set(Math.cos(a)*(R-10),0,Math.sin(a)*(R-10)); s.rotation.z=Math.PI/2; s.rotation.y=-a; ring.add(s); }
    for(let k=0;k<28;k++){ const a=k*Math.PI/14, l=new THREE.Mesh(new THREE.BoxGeometry(0.9,0.9,0.9),k%4?M.amb:M.green); l.position.set(Math.cos(a)*(R+2.8),0,Math.sin(a)*(R+2.8)); ring.add(l); } }
  { const t=texPlate.clone(); t.needsUpdate=true; t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(28,6); const cap=new THREE.Mesh(new THREE.SphereGeometry(1,64,16,0,Math.PI*2,0,Math.PI/2),S(0x6a665e,0.7,0.6,{map:t})); cap.scale.set(RC*0.962,12.05,RC*0.962*OV); cap.position.y=TOP; fang.add(cap); } // cubierta de chapa de la cúpula: por aquí anduvo Becky
  // antenas y parabólicas sobre la cúpula (nivel 9)
  [[-14,8,26],[10,-12,34],[22,10,20],[-24,-6,16]].forEach(([x,z,hh])=>{ const yb=TOP+10*Math.sqrt(Math.max(0,1-(x*x+z*z)/(RC*RC))), m=new THREE.Mesh(new THREE.CylinderGeometry(0.4,0.6,hh,8),M.steel); m.position.set(x,yb+hh/2,z); fang.add(m); const tip=new THREE.Mesh(new THREE.SphereGeometry(0.8,8,6),M.red); tip.position.set(x,yb+hh,z); fang.add(tip); });
  { const d=new THREE.Mesh(new THREE.SphereGeometry(9,20,8,0,Math.PI*2,0,Math.PI/3),M.white); d.rotation.x=-0.6; d.position.set(-6,TOP+14,-18); fang.add(d); }
  // la punta del colmillo con su luz roja
  { const l=new THREE.Mesh(new THREE.SphereGeometry(1.6,10,8),M.red); l.position.set(bx(TIP),TIP,0); fang.add(l); }
  fang.visible=false; scene.add(fang); }

const ship=new T.Group(),seat=new T.Group()
scene.add(ship)
ship.add(seat)
seat.add(cam)
const S=(color,metalness=.3,roughness=.65,opts={})=>new T.MeshStandardMaterial({color,metalness,roughness,...opts})
const basic=color=>new T.MeshBasicMaterial({color})
const M={frame:S(0x44494e),amb:basic(0xffbe61),green:basic(0x50ffdf),steel:S(0x949eab),white:S(0xeeeeee),red:basic(0xff4521)}
const texPlate=new T.TextureLoader().load('img/tex/metal_plate_diff.jpg')
texPlate.wrapS=texPlate.wrapT=T.RepeatWrapping
buildFang()
fang.visible=extL.visible=extF.visible=true
scene.add(new T.HemisphereLight(0xd0e6ff,0xa39183,.65))
const groups=new Map()
for(const o of fang.children){
 if(!o.isMesh)continue
 if(!groups.has(o.material))groups.set(o.material,[])
 groups.get(o.material).push(o)
}
for(const list of groups.values()){
 const same=list.filter(o=>o.geometry===list[0].geometry)
 if(same.length<10)continue
 const inst=new T.InstancedMesh(same[0].geometry,same[0].material,same.length)
 same.forEach((o,i)=>{o.updateMatrix();inst.setMatrixAt(i,o.matrix);fang.remove(o)})
 fang.add(inst)
}
const stars=[]
for(let i=0;i<7600;i++)stars.push(...new T.Vector3().setFromSphericalCoords(2600,Math.acos(2*Math.random()-1),Math.random()*Math.PI*2).toArray())
scene.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(stars,3)),new T.PointsMaterial({color:0xc2dcff,size:1.55,sizeAttenuation:false})))
const steel=S(0x59626e,.46,.54,{map:texPlate}),black=S(0x16212a),gold=S(0xbe7c34),unit=new T.BoxGeometry()
function box(x,y,z,w,h,d,m=steel,angle=0){
 const o=new T.Mesh(unit,m)
 o.scale.set(w,h,d);o.position.set(x,y,z);o.rotation.z=angle;ship.add(o);return o
}
box(0,-.49,-.91,1.58,.44,.47,black)
box(0,-.3,-.93,1.65,.065,.51,steel)
box(0,-1,0,1.8,.14,2.4)
box(0,0,.68,1.85,1.9,.15)
box(0,.69,0,1.48,.08,1.5)
for(const s of [-1,1]){
 box(.88*s,-.6,0,.19,.95,2.2)
 box(.8*s,.19,-.84,.069,1.13,.1,black,s*.24)
 box(.75*s,.61,0,.1,.1,1.85)
 box(.77*s,-.26,-.1,.19,.13,1.35,black)
 box(.77*s,-.19,-.1,.023,.01,1.25,s>0?M.amb:M.green)
 box(1.65*s,-.69,.2,1.8,.13,1.3,steel,s*.09)
 box(2.42*s,-.6,.2,.13,.14,1.3,gold,s*.09)
 for(let j=0;j<6;j++)box(.63*s,-.42,-.661,.09,.028,.02,j===2?M.amb:black,j*.01).position.y-=j*.043
}
const light=new T.PointLight(0x87ceff,.82,2.6)
light.position.set(0,.22,-.38);ship.add(light)
const screen=document.createElement('canvas')
screen.width=1024;screen.height=256
const g=screen.getContext('2d'),map=new T.CanvasTexture(screen)
const panel=new T.Mesh(new T.PlaneGeometry(1.04,.26),new T.MeshBasicMaterial({map}))
panel.position.set(0,-.444,-.665);ship.add(panel)
const keys=new Set(),vel=new T.Vector3(),delta=new T.Vector3(),clock=new T.Clock()
let session,center=false,turn=false,back=false,prevX=false,warning=false,next=0
function home(){
 ship.position.set(0,-32,-225);ship.rotation.y=Math.PI;vel.setScalar(0)
}
home()
const key=k=>Number(keys.has(k)),axis=x=>Math.abs(x)>.18?x:0
function controls(dt,padB){
 let x=key('KeyD')-key('KeyA'),z=key('KeyS')-key('KeyW'),y=key('KeyR')-key('KeyF'),yaw=key('KeyE')-key('KeyQ'),brake=key('Space'),reset=false,recenter=false
 for(const src of session?.inputSources||[]){
 const pad=src.gamepad
 if(!pad)continue
 const [a,b]=pad.axes.slice(-2)
 if(src.handedness==='left'){x=axis(a);z=axis(b);recenter=pad.buttons[4]?.pressed}
 else if(src.handedness==='right'){yaw=axis(a);y=-axis(b);brake=pad.buttons[4]?.pressed;reset=pad.buttons[5]?.pressed}
 }
 if(padB){
  x+=axis(padB.axes[0]);z+=axis(padB.axes[1]);yaw+=axis(padB.axes[2]);y-=axis(padB.axes[3])
  brake=brake||padB.buttons[2]?.pressed
 }
 if(reset&&!back)home()
 back=reset
 if(recenter&&!prevX)center=true
 prevX=recenter
 if(Math.abs(yaw)<.35)turn=false
 if(!turn&&Math.abs(yaw)>.72){ship.rotation.y-=Math.sign(yaw)*Math.PI/12;turn=true}
 delta.set(x,y,z).clampLength(0,1).multiplyScalar(22).applyQuaternion(ship.quaternion)
 if(brake)vel.setScalar(0)
 else vel.lerp(delta,1-Math.exp(-dt*2.7))
 delta.copy(ship.position).addScaledVector(vel,dt)
 const h=Math.hypot(delta.x,delta.z)
 warning=round?delta.length()>780:h<76&&delta.y>-265&&delta.y<103||delta.length()>780
 if(warning){
  if(h<76&&Math.hypot(ship.position.x,ship.position.z)>=76&&delta.length()<780){
   delta.x*=76.01/h;delta.z*=76.01/h
   ship.position.copy(delta)
  }
  vel.setScalar(0)
 }
 else ship.position.copy(delta)
}
function display(){
 const p=ship.position,v=delta.copy(p).negate().applyAxisAngle(new T.Vector3(0,1,0),-ship.rotation.y)
 g.fillStyle='#061621';g.fillRect(0,0,1024,256)
 g.fillStyle='#ffc170';g.font='bold 31px monospace';g.fillText('STEELFANG    /    '+(parked?'ESTACIONADO':warning?'LÍMITE':'VUELO LIBRE'),32,45)
 g.fillStyle='#9eeeff';g.font='bold 55px monospace';g.fillText(vel.length().toFixed(1)+' m/s',32,127);g.fillText(Math.round(p.distanceTo(new T.Vector3(23,8,-86)))+' m',382,127)
 g.font='28px monospace';g.fillText('VELOCIDAD          A BALIZA',32,168)
 g.fillStyle='#ffc170';g.fillText(destino.landed?'EP-7 · GATILLO D: BAJAR':parked?'GATILLO D: VOLAR   I: BAJAR':destino.hint(),32,226)
 g.strokeStyle='#4c9fae';g.beginPath();g.arc(864,128,100,0,7);g.stroke()
 const a=Math.atan2(v.x,-v.z)
 g.fillText('▲',856,136);g.fillStyle='#7dffdb';g.fillText('EP7',840+74*Math.sin(a),137-74*Math.cos(a));map.needsUpdate=true
}

// Coordenadas métricas del exterior. Escena compartida, detalle de estancia local.
function escalaOrbital(){
 const cm=c=>new T.MeshStandardMaterial({color:c}),M={glass:basic(0x295970),frame:steel,dark:black}
 const lip=-50*.82*Math.sqrt(1-(28/50)**2)-.5
 const gate=new T.Vector3(23,8,-86),pad=new T.Vector3(23,1.65,lip+6)
 const p=ship.position,exit=pad.clone().add(new T.Vector3(-3.9,0,0))
 const stats={}
 let zone,craft,route=[],walking=false,landed=false,error='',clockStart
 const near=()=>p.distanceTo(exit)<1.9
 function release(){
  if(zone){
   scene.remove(zone)
   const owned=new Set()
   zone.traverse(o=>{if(o.geometry&&o.geometry!==unit)owned.add(o.geometry)})
   owned.forEach(x=>x.dispose())
   zone=craft=null
  }
 }
 function steelfang(x,z){ const g=new THREE.Group(), add=(geo,m,a,b,c,rx,ry,rz)=>{ const o=new THREE.Mesh(geo,m); o.position.set(a,b,c); o.rotation.set(rx||0,ry||0,rz||0); g.add(o); return o; };
  const F=cm(0x6b6f72), D=cm(0x4b4440), C=cm(0x9a7b3a); add(new THREE.BoxGeometry(4.2,0.9,1.3),F,0,1.1,0,0.05,0,0.04); add(new THREE.ConeGeometry(0.65,1.4,4),F,-2.75,1.1,0,0,Math.PI/4,Math.PI/2);
  add(new THREE.BoxGeometry(1.0,0.5,0.8),M.glass,-1.2,1.65,0); add(new THREE.BoxGeometry(1.05,0.08,0.85),M.frame,-1.2,1.4,0);
  add(new THREE.BoxGeometry(1.6,0.12,2.2),D,0.6,1.0,1.5,0.15,0,0); add(new THREE.BoxGeometry(1.1,0.12,1.4),D,0.9,1.15,-1.1,-0.4,0,0.1);
  [[1.4],[-1.4]].forEach(([zz])=>add(new THREE.CylinderGeometry(0.06,0.06,1.6,8),M.dark,-0.6,0.95,zz*0.75,0,0,Math.PI/2));
  [0.3,-0.3].forEach(zz=>add(new THREE.CylinderGeometry(0.28,0.34,0.7,14),M.dark,2.3,1.15,zz,0,0,Math.PI/2)); add(new THREE.BoxGeometry(0.6,0.05,1.3),C,0.2,1.56,0);
  add(new THREE.BoxGeometry(1.2,0.3,0.05),cm(0x2a2a2a),0.5,1.0,0.66,0,0,0.3); [[-1.5,0.5],[1.5,0.5],[-1.5,-0.5],[1.5,-0.5]].forEach(([a,c])=>add(new THREE.BoxGeometry(0.1,0.65,0.1),M.frame,a,0.33,c));
  g.position.set(x,0,z); g.rotation.y=0.5; return g;}
 function prepare(){
  if(zone)return true
  const start=performance.now()
  try{
   zone=new T.Group()


   craft=steelfang(pad.x,pad.z)
   craft.rotation.y=Math.PI/2
   craft.visible=false;zone.add(craft)
   const lamp=new T.PointLight(0xffdfae,1.65,22)
   lamp.position.set(21,6,pad.z);zone.add(lamp)
   function strip(x,z,w,d,m){
    const o=new T.Mesh(unit,m);o.scale.set(w,.02,d);o.position.set(x,m===steel ? .01 : .031,lip+z);zone.add(o)
   }
   strip(21,12,13.8,23.9,steel)
   for(const side of [-1,1]){
    for(let i=1;i<12;i+=2)strip(23+side*3.4,i,.09,1,gold)
    strip(23+side*3.1,6,.045,7,basicLane)
   }
   for(let i=0;i<6;i++)strip(18,3+i*2,1.1,.18,gold)
   scene.add(zone);error='';stats.prepareMs=performance.now()-start
   return true
  }catch(e){release();error='Fallo de muelle · reintentar o salir';console.warn(e);return false}
 }
 function assist(manual=false){
  if(route.length||landed||!prepare())return false
  if(p.z> -76 && !(manual&&p.distanceTo(gate)<=6)){error='Vuelve al frente · Z ≤ −76';return false}
  if(manual&&(p.distanceTo(gate)>6||vel.length()>5)){error='Acércate a 6 m y frena';return false}
  error='';warning=false;vel.setScalar(0);clockStart=0
  route=[gate,new T.Vector3(23,8,lip-6),new T.Vector3(23,4,lip+6),pad]
  return true
 }
 function step(dt){
  if(!route.length)return false
  clockStart+=dt
  const d=route[0].clone().sub(p),dist=d.length()
  ship.quaternion.rotateTowards(new T.Quaternion(0,1,0,0),dt*1.1)
  vel.copy(d.normalize()).multiplyScalar(Math.min([0,1.5,4,10,22][route.length],dist/Math.max(.001,dt)))
  p.addScaledVector(vel,dt)
  if(p.distanceTo(route[0])<.001){
   p.copy(route.shift())
   if(!route.length){landed=true;vel.setScalar(0);stats.simulatedSeconds=+clockStart.toFixed(2)}
  }
  return true
 }
 // Reanudar un viaje guardado: atracado en el muelle sin repetir el descenso.
 function aterrizar(){
  if(landed)return true
  if(!prepare())return false
  route=[];p.copy(pad);vel.setScalar(0);ship.quaternion.set(0,1,0,0);landed=true
  return true
 }
 function walk(on){
  if(!landed||(!on&&!near()))return false
  walking=on;keys.clear();center=true
  ship.children.forEach(o=>{if(o!==seat)o.visible=!on})
  craft.visible=on;p.copy(on?exit:pad);ship.rotation.set(0,on?-Math.PI/2:Math.PI,0)
  return true
 }
 function stroll(dt,game){
  let x=key('KeyD')-key('KeyA'),z=key('KeyS')-key('KeyW'),yaw=key('KeyE')-key('KeyQ')
  for(const src of session?.inputSources||[]){
   if(!src.gamepad)continue
   const [a,b]=src.gamepad.axes.slice(-2)
   if(src.handedness==='left'){x=axis(a);z=axis(b)}
   else yaw=axis(a)
  }
  if(game){x+=axis(game.axes[0]);z+=axis(game.axes[1]);yaw+=axis(game.axes[2])}
  ship.rotation.y-=yaw*dt*1.35
  delta.set(x,0,z).clampLength(0,1).applyQuaternion(ship.quaternion).multiplyScalar(dt*1.65)
  const safe=(x,z)=>x>16&&x<27.4&&z>lip+.8&&z<lip+20&&(Math.abs(x-pad.x)>3||Math.abs(z-pad.z)>3.8)
  if(safe(p.x+delta.x,p.z))p.x+=delta.x
  if(safe(p.x,p.z+delta.z))p.z+=delta.z
 }
 function reset(){
  if(walking){p.copy(exit);walk(false)}
  route=[];landed=walking=false;error=''
  if(craft)craft.traverse(o=>{if(o.material&&![steel,black,M.glass].includes(o.material))o.material.dispose()})
  release()
 }
 function hint(){
  if(walking)return near()?'EP-7 · Embarcar':'EP-7 · Vuelve a la franja junto al ala'
  if(landed)return 'EP-7 · Desembarcar'
  if(route.length)return 'EP-7 · Descenso guiado · '+Math.round(p.distanceTo(pad))+' m'
  const d=gate.clone().sub(p).applyQuaternion(ship.quaternion.clone().invert())
  return (error?error+' · ':'')+'Baliza '+Math.round(d.length())+' m · '+(d.x<0?'←':'→')+Math.round(Math.abs(d.x))+' '+(d.y<0?'↓':'↑')+Math.round(Math.abs(d.y))+(d.z>0?' detrás':'')
 }
 return {steelfang,prepare,assist,aterrizar,step,walk,stroll,reset,hint,stats,near,get landed(){return landed},get walking(){return walking},get guiding(){return !!route.length}}
}
const basicLane=M.green,destino=escalaOrbital()


async function train(){
 if(round||destino.guiding||destino.landed)return false
 const id=++token
 const {encuentro}=await import('./nave_encuentro.js')
 if(id!==token)return false
 const restore={position:ship.position.clone(),rotation:ship.quaternion.clone(),velocity:vel.clone()}
 round=encuentro({scene,ship,S,sound:name=>audioA5.sim(name)})
 round.restore=restore
 fang.visible=false;next=0;parked=false
 return true
}
function endRound(){
 token++
 if(round){
  ship.position.copy(round.restore.position);ship.quaternion.copy(round.restore.rotation)
  vel.copy(round.restore.velocity);round.dispose();round=null
 }
 fang.visible=true;next=0
}
function park(){
 endRound()
 destino.reset();home();keys.clear();center=true;warning=false;next=0;parked=true
}
function render(time,frame,dt,stopped,xr,padB){
 session=xr
 parked=stopped
 if(!session){
  cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
  seat.position.setScalar(0);seat.quaternion.identity()
  cam.position.setScalar(0);cam.quaternion.identity()
 }else if(center&&frame){
  const pose=frame.getViewerPose(r.xr.getReferenceSpace())
  if(pose){
   const {position:p,orientation:q}=pose.transform
   const dir=new T.Vector3(0,0,-1).applyQuaternion(new T.Quaternion(q.x,q.y,q.z,q.w))
   seat.rotation.y=-Math.atan2(-dir.x,-dir.z)
   seat.position.set(-p.x,-p.y,-p.z).applyQuaternion(seat.quaternion)
   center=false
  }
 }
 if(destino.walking)destino.stroll(dt,padB)
 else if(!parked&&!destino.landed&&!destino.step(dt))controls(dt,padB)
 if(round){round.update(dt);if(keys.has('Enter')||padB?.buttons[7]?.pressed)round.fire()}
 if(time>next){
  if(round){round.draw(g);map.needsUpdate=true}else{
   display()
   if(!destino.landed&&!destino.guiding){g.fillStyle='#92fff1';g.font='19px monospace';g.fillText('Y · Entrenar',804,251)}
  }
  next=time+100
 }
 r.render(scene,cam)
}
return {train,endRound,get round(){return round},steel,black,gold,texPlate,steelfang:destino.steelfang,render,park,home,keys,ship,vel,destino,launch(){parked=false;next=0;destino.prepare()}}
}

// Separar los volúmenes opacos del casco de los elementos que pueden desaparecer.
function portalesVisita(){
 const pboxes=[],frustum=new T.Frustum(),vp=new T.Matrix4()
 const b=new T.Box3()
 const areas=rooms.filter(a=>a.length>=8)
 const graph=[
  ['com','pasL',0],['camA','pasL',1],['camB','pasL',2],
  ['nev','pasL',3],['med','pasL',4],['ban','pasL',5],['dro','pasL',6],
  ['pasL','han',7],['gen','han',8],['mot','han',9],
  ['mando','pasU',10],['comms','pasU',11],['seg','pasU',12],
  ['cap','pasU',13],['obs','pasU',14],['cyb','pasU',15],['pasU','han',16],
  ['com','mando'],['han','pasU'],['han','tun']
 ]
 const tracked=new Set(),hidden=[]
 let signature=''
 const panes=window.ship.ventanas
 const state={visibles:[],descargados:[],cache:[],memoria:[],simulacion:[],ocultos:0}
 function register(){
  scene.updateMatrixWorld(true)
  window.ship.interior.traverse(o=>{
   if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||o.children.length||o.material?.transparent||tracked.has(o)||o===doorObjs[0].leaf)return
   if(o.parent.name==='taza_teseo'||o.parent.name==='termo'||o.parent.name==='vaso')return
   if(!o.geometry?.attributes.position)return
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
   b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)
   const {min:l,max:h}=b
   const z=areas.find(a=>l.x>a[4]+.04&&h.x<a[6]-.04&&l.z>a[5]+.04&&h.z<a[7]-.04&&l.y>=FL[a[3]]-.01&&h.y<(a[0]==='han'?5.58:FL[a[3]]+2.65))
   if(!z)return
   tracked.add(o);pboxes.push([z[0],o])
  })
 }
 register()
 window.vajillaA1?.then(()=>register())
 function restore(){signature='';while(hidden.length)hidden.pop().visible=true}
 let last=-1000
 function update(p){
  if(performance.now()-last>1000){
   last=performance.now()
   state.descargados=performance.getEntriesByType('resource').filter(e=>/\.(glb|gltf)$/.test(e.name)&&e.responseEnd>0&&e.decodedBodySize>0).map(e=>e.name.split('/').pop())
  }
  state.cache=habitat.prepared&&!habitat.failed?['comedor']:[]
  state.memoria=['casco','pasillos','camarotes','hangar',...(habitat.robot?['luis']:[])]
  state.simulacion=habitat.routine?['puertas','luis']:['puertas']
  state.visibles=['todas'];state.ocultos=0
  const area=areas.find(a=>FL[a[3]]===deck&&p.x>=a[4]&&p.x<a[6]&&p.z>=a[5]&&p.z<a[7])
  if(!area||inStair(p.x,p.z)||p.x>17.55&&p.x<20.5||rooms[index][0]==='cab'){restore();return}
  const visible=new Set([area[0]])
  cam.updateMatrixWorld(true)
  frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  // Las ventanas actuales comunican con el exterior, nunca se elimina el casco.
  if(panes.some(a=>a[0]===area[0]))visible.add('exterior')
  let more=true
  while(more){
   more=false
   for(const [a,c,k] of graph){
    if(visible.has(a)===visible.has(c))continue
    const d=doorObjs[k]
    if(d){
     if(!d.open&&d.leaf.visible&&!d.leaf.position.x&&!d.leaf.material.transparent)continue
     const center=new T.Vector3(d.x,FL[d.lvl]+1.08,d.z)
     if(!session&&center.distanceTo(p)>1.65&&!frustum.intersectsSphere(new T.Sphere(center,1.42)))continue
    }
    visible.add(a);visible.add(c);more=true
   }
  }
  const key=[...visible].join('/')+pboxes.length
  if(key!==signature){
   restore()
   signature=key
   for(const [id,o] of pboxes)if(o.visible&&!visible.has(id)){hidden.push(o);o.visible=false}
  }
  state.visibles=[...visible];state.ocultos=hidden.length
 }
 // Cámaras de seguridad: durante su render se ven las piezas ocultas de sus áreas y vuelven a ocultarse
 function mostrar(ids,fn){
  const h=new Set(hidden),on=[]
  for(const [id,o] of pboxes)if(ids.includes(id)&&h.has(o)){o.visible=true;on.push(o)}
  try{fn()}finally{for(const o of on)o.visible=false}
 }
 return {restore,update,state,mostrar}
}

// El banco del hangar en la visita: el mismo encargo de taller.js, visto desde el visor.
// Un cartel sobre el banco y otro en cada sitio por registrar; se apunta, se pulsa el gatillo y los pasos salen en el menú de la muñeca.
// Fuera de VR se usa el cuadro de siempre. Se guarda en el mismo sitio, así que se puede empezar en PC y terminar en VR.
function bancoVisita({libre}){
 if(!window.SENDA_BANCO||typeof BANCO_G==='undefined'||!BANCO_G)return null
 let filas=null,desde=null
 const banco=SENDA_BANCO.crear({grupo:()=>BANCO_G,yo:()=>{const p=head();return [p.x,p.z,deck===0?0:1]},libre,
  pinta(v){
   if(!session)return false
   // Nueve filas: el texto, el paso siguiente y, si hay más de lo que cabe, el resto detrás de «Más opciones».
   const t=partir(v.texto),a=v.acciones,cabe=t.length+a.length+1<=9
   filas=[...t,...(cabe?a:[a[0],['Más opciones…',()=>{filas=[...a,['Volver',()=>banco.usar()],['Cerrar',cerrar]].slice(-9);drawMenu()}]]),['Cerrar',cerrar]]
   if(!bancoXR){bancoXR=true;desde=head();setMenu(true)}else drawMenu()
   return true
  }})
 if(!banco)return null
 // El menú tiene nueve filas de unos 34 caracteres: el texto ocupa las primeras y no hace nada al pulsarlo.
 function partir(t){
  const L=[''];for(const w of t.split(' '))(L[L.length-1]+' '+w).length>34?L.push(w):L[L.length-1]=(L[L.length-1]+' '+w).trim()
  const n=L.slice(0,6);if(L.length>6)n[5]=n[5].slice(0,33)+'…'
  return n.map(x=>[x,()=>{}])
 }
 function cerrar(){filas=null;setMenu(false)}
 const carteles=[]
 function poner(id,x,y,z){
  const c=document.createElement('canvas');c.width=768;c.height=128
  const o=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c)}))
  o.position.set(x,y,z);o.scale.set(.66,.11,1);o.visible=false;o.name='cartel_'+id;scene.add(o);carteles.push({id,o,c,texto:''})
 }
 function escribir(k,texto){
  if(k.texto===texto)return
  k.texto=texto
  const g=k.c.getContext('2d')
  g.fillStyle='#0a2029';g.fillRect(0,0,768,128);g.fillStyle='#ffb648';g.fillRect(0,0,12,128)
  g.fillStyle='#eef7f5';g.font='bold 46px sans-serif';g.textAlign='center';g.fillText(texto,390,80,720)
  k.o.material.map.needsUpdate=true
 }
 poner('banco',banco.BANCO.x,1.36,7.02)
 for(const s of banco.SITIOS)poner(s.id,s.x,1.55,s.z)
 // averías de a bordo: su cartel aparece al registrarse el sistema (colmena_visita.js)
 function averias(){for(const s of SENDA_BANCO.sistemas)if(!carteles.some(k=>k.id===s.id)){poner(s.id,s.x,s.y+.42,s.z+.25);carteles[carteles.length-1].sis=s}}
 const limpio=t=>t.replace(/^[^\p{L}]+/u,'')
 function update(){
  if(BANCO!==banco){BANCO?.cerrar();BANCO=banco} // la página crea el suyo al cargar, con la posición del jugador de escritorio
  averias()
  const p=head(),aqui=banco.sitio(),busca=banco.estado.busca
  for(const k of carteles){
   const buscable=k.sis?!!k.sis.vista():k.id==='banco'||busca&&!banco.estado.sitios[k.id]
   k.o.visible=!!session&&!bancoXR&&libre()&&deck===0&&buscable&&k.o.position.distanceTo(p)<4.5
   if(k.o.visible)escribir(k,aqui===k.id?limpio(banco.texto()):k.sis?'AVERÍA':k.id==='banco'?'BANCO DE TRABAJO':'BUSCAR PIEZAS')
  }
  if(bancoXR&&Math.hypot(p.x-desde.x,p.z-desde.z)>1.2)cerrar() // al alejarse; no al encontrar algo, que hay que poder leerlo
 }
 // Se apunta al cartel o al propio bláster. De lejos no hace nada: hay que acercarse.
 function aim(){
  const aqui=banco.sitio();if(!aqui||!session)return
  ray.camera=cam
  const k=carteles.find(k=>k.id===aqui)
  if(k?.o.visible&&ray.intersectObject(k.o).length||aqui==='banco'&&ray.ray.intersectsBox(new T.Box3().setFromObject(BANCO_G).expandByScalar(.08)))return ()=>banco.usar()
 }
 const api={update,aim,cerrar,filas:()=>filas||[],banco,carteles}
 if(new URLSearchParams(location.search).has('test'))window.testBanco={api,actions,drawMenu,head,ray,wrist,sesion(v){session=v},get menu(){return menuOpen},get abierto(){return bancoXR}}
 return api
}

// Embarque por estación. La sesión y el renderizador pertenecen al recorrido.
function transporte({acceso,crear,alSalir}){
 let perfil='exploracion',vehiculo,prev=0,guard=false
 let station,saved,pending,loading=false
 async function train(){
  if(loading||!['estacionado','pilotaje'].includes(perfil)||vehiculo.destino.guiding||vehiculo.destino.landed)return
  loading=true
  try{
   if(await vehiculo.train()){
    perfil='pilotaje';audioA5.viaje(false);paint()
   }
  }catch(e){console.warn(e);paint();tools.prepend('Encuentro no disponible · reintentar ')}
  finally{loading=false}
 }
 function resume(){
  vehiculo.endRound();vehiculo.keys.clear();audioA5.viaje(true);paint()
 }
 // Precarga en tres etapas, una por fotograma durante el descenso guiado:
 // construir, compilar y calentar (subir texturas con un render diminuto).
 let etapa=0,calor=null
 function precargar(){
  const stats=vehiculo.destino.stats,t=performance.now()
  // Anticipar la luz del rig para compilar exactamente el perfil del paseo.
  const conLuz=fn=>{const preview=fill.clone();pending.world.add(preview);try{fn()}finally{pending.world.remove(preview)}}
  if(!pending){pending=estacionEP(vehiculo,boardAgain);etapa=1;stats.estacionMs=+(performance.now()-t).toFixed(1);return false}
  if(etapa===1){conLuz(()=>r.compile(pending.world,cam));etapa=2;stats.compilarMs=+(performance.now()-t).toFixed(1);return false}
  if(etapa===2){
   if(!r.xr.isPresenting){
    calor??=new T.WebGLRenderTarget(8,8)
    const previo=r.getRenderTarget()
    conLuz(()=>{r.setRenderTarget(calor);r.render(pending.world,cam)})
    r.setRenderTarget(previo)
   }
   etapa=3;stats.calentarMs=+(performance.now()-t).toFixed(1)
  }
  return true
 }
 function preload(){
  while(!precargar());
  return pending
 }
 function restore(){
  pending?.dispose();pending=null;etapa=0
  if(!station)return
  entrada.display(false);setMenu(false);start=null;keys.clear()
  for(const node of [rig,wrist,entrada.brace])if(node)scene.add(node)
  rig.position.copy(saved.p);rig.quaternion.copy(saved.q)
  cam.quaternion.copy(saved.c);cam.position.copy(saved.eye);rig.updateMatrixWorld(true)
  for(const el of saved.disabled)el.disabled=false
  $('a3bar').style.visibility='hidden'
  station.dispose();station=null;audioA5.viaje(true)
 }
 function boardAgain(){
  if(vehiculo.destino.walk(false)){restore();perfil='atracado';paint()}
 }
 function disembark(){
  const t0=performance.now()
  try{station=preload();pending=null;etapa=0}catch(e){pending?.dispose();pending=null;console.warn(e);$('navEP').textContent='Error en el muelle · reintentar o salir';return}
  saved={p:rig.position.clone(),q:rig.quaternion.clone(),c:cam.quaternion.clone(),eye:cam.position.clone(),disabled:[]}
  for(const el of $('xrbar').querySelectorAll('button,select')){
   if(!el.disabled&&!el.closest('fieldset')&&!['comfort','height','stats','options','mapa'].includes(el.id)){saved.disabled.push(el);el.disabled=true}
  }
  vehiculo.destino.walk(true)
  perfil='ep7';keys.clear();start=null
  for(const node of [rig,wrist,entrada.brace])if(node)station.world.add(node)
  rig.position.y-=deck;rig.rotation.set(0,Math.PI,0)
  if(!session)cam.rotation.set(-.08,0,0,'YXZ')
  rig.updateMatrixWorld(true);move(47.1,6);rig.updateMatrixWorld(true)
  $('a3bar').style.visibility='';audioA5.viaje(false);paint()
  vehiculo.destino.stats.desembarcoMs=+(performance.now()-t0).toFixed(1)
 }
 // Viaje guardado: atracado en EP-7 o a pie en la estación. Fin SIM o bajar lo borran.
 const CLAVE='teseo.viaje.1'
 let reanudando=false
 function guardar(){
  if(reanudando)return
  try{
   if(perfil==='ep7'&&station){const p=head();localStorage.setItem(CLAVE,JSON.stringify({v:1,perfil,lugar:station.place(),pos:[+p.x.toFixed(2),+p.z.toFixed(2),+rig.rotation.y.toFixed(3)]}))}
   else if(perfil==='atracado')localStorage.setItem(CLAVE,JSON.stringify({v:1,perfil}))
   else localStorage.removeItem(CLAVE)
  }catch{}
 }
 function reanudar(){
  let v=null
  try{v=JSON.parse(localStorage.getItem(CLAVE))}catch{}
  if(!['atracado','ep7'].includes(v?.perfil)||!enter())return false
  reanudando=true
  try{
   vehiculo.launch();perfil='pilotaje'
   if(!vehiculo.destino.aterrizar()){reanudando=false;park();return false}
   perfil='atracado';paint()
   if(v.perfil==='ep7'){
    disembark()
    if(station&&Array.isArray(v.pos)&&v.pos[1]>23)station.prepare()
    if(station&&Array.isArray(v.pos)&&station.valid(v.pos[0],v.pos[1])){
     move(v.pos[0],v.pos[1]);rig.rotation.y=v.pos[2];rig.updateMatrixWorld(true)
    }
   }
  }finally{reanudando=false}
  guardar()
  return true
 }
 function rows(){
  return [['EP-7 · '+station.place(),()=>{}],['Mapa',()=>mapOpen=true],[station.notice()||station.context()[0],launch],
   ['Giro · '+comfort.selectedOptions[0].text,()=>cycle(comfort)],['Audio',()=>audioMenu=true],
   ['Métricas',()=>$('stats').click()],['Fin simulación',park],['Cerrar',()=>setMenu(false)],['Salir de VR',()=>session?.end()]]
 }
 const tools=document.createElement('div')
 tools.id='cabinaB'
 tools.style.cssText='position:fixed;bottom:12px;left:4%;z-index:100010;color:#ffe4ae;background:#102535ed;padding:9px;font:14px system-ui;max-width:90vw'
 document.body.append(tools)
 tools.hidden=true
 function park(){
  if(!['pilotaje','ep7','atracado'].includes(perfil))return
  restore();vehiculo.park();audioA5.viaje(true)
  perfil='estacionado';paint()
 }
 function leave(force=false){
  if(perfil==='exploracion'||(!force&&perfil!=='estacionado'))return false
  restore();vehiculo.park();vehiculo.keys.clear();perfil='exploracion';tools.hidden=true;guardar()
  $('a3bar').style.visibility='';keys.clear();alSalir()
  return true
 }
 function launch(){
  const d=vehiculo.destino
  if(vehiculo.round){vehiculo.round.fire();return}
  if(perfil==='pilotaje'){if(!loading)d.assist();return}
  if(perfil==='atracado')return disembark()
  if(station)return station.context()[1]()
  if(perfil!=='estacionado')return
  vehiculo.launch();perfil='pilotaje';paint()
 }
 function paint(){
  guardar()
  const parked=perfil==='estacionado'
  tools.replaceChildren(parked?'SIMULADOR · Estacionado · gatillo derecho / izquierdo · ':'SIM · WASD · Q/E giro · R/F altura · Espacio freno · ')
  function add(text,fn){
   const b=document.createElement('button');b.textContent=text
   b.style.cssText='padding:10px;background:#193b46;color:#a6eee4;border:1px solid #649495;touch-action:none'
   tools.append(b);b.onclick=fn;return b
  }
  tools.style.left=station?'max(122px,12%)':'4%'
  if(station){
   tools.replaceChildren();add('Acción',launch).id='epAction'
   add('Mapa',()=>{entrada.display(true);$('mapa').click()});add('Fin SIM',park);return
  }
  if(!parked){
   tools.replaceChildren()
   const info=document.createElement('span');info.id='navEP';tools.append(info)
   if(perfil==='atracado')add('Desembarcar · Intro',launch)
   else if(perfil==='ep7')add('Embarcar · Intro',launch)
   else if(vehiculo.round){
    add('Acción · Intro',launch);add('Volver a vuelo',resume)
   }
   else{add('Entrenar',train);add('Asistencia · Intro',launch);add('Aterrizar · L',()=>vehiculo.destino.assist(true))}
  }
  if(parked){
   add('Entrenar · T',train);add('Iniciar · Intro',launch);add('Bajar · Esc',()=>leave())
  }else{
   if(perfil!=='atracado')for(const [text,code] of [['←','KeyA'],['↑','KeyW'],['↓','KeyS'],['→','KeyD'],['↶','KeyQ'],['↷','KeyE'],['+','KeyR'],['−','KeyF'],['Freno','Space']]){
    const b=add(text,null)
    b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);vehiculo.keys.add(code)}
    b.onlostpointercapture=()=>vehiculo.keys.delete(code)
   }
   add('Fin simulación · Esc',park)
  }
 }
 function enter(){
  if(perfil!=='exploracion'||!acceso()||comedorA1?.active)return false
  try{vehiculo??=crear();vehiculo.park()}catch(e){console.error(e);return false}
  keys.clear();entrada.display(false);setMenu(false)
  old=Array.from(navigator.getGamepads?.()||[]).find(g=>g?.mapping==='standard')?.buttons.map(b=>b.pressed)||[]
  perfil='estacionado';guard=true
  $('a3bar').style.visibility='hidden';tools.hidden=false
  paint();return true
 }
 function keyboard(e){
  if(perfil==='exploracion')return
  if(station){
   if(e.code==='KeyR'){e.stopImmediatePropagation();return}
   if(!['Enter','Escape'].includes(e.code)||e.target.closest?.('#xrbar'))return
  }
  if(station&&e.code==='Escape'&&!$('xrbar').hidden)return
  e.stopImmediatePropagation()
  if(e.type==='keyup')vehiculo.keys.delete(e.code)
  else if(!e.repeat){
   if(e.code==='KeyT')vehiculo.round?resume():train()
   else if(e.code==='Escape'&&vehiculo.round)resume()
   else if(e.code==='Escape')perfil==='estacionado'?leave():park()
   else if(e.code==='Enter')launch()
   else if(e.code==='Home'&&perfil==='pilotaje'&&!vehiculo.destino.guiding)vehiculo.home()
   else if(e.code==='KeyL'&&!vehiculo.round&&!loading&&perfil==='pilotaje')vehiculo.destino.assist(true)
   else if(perfil==='pilotaje'||perfil==='ep7')vehiculo.keys.add(e.code)
  }
 }
 for(const evt of ['keydown','keyup'])window.addEventListener(evt,keyboard,true)
 window.addEventListener('blur',()=>vehiculo?.keys.clear())
 r.xr.addEventListener('sessionend',()=>leave(true))
 for(const c of controllers.map((_,i)=>r.xr.getController(i))){
  c.addEventListener('selectstart',()=>{if(perfil!=='exploracion')guard=false})
  c.addEventListener('select',()=>{
   if(perfil==='exploracion'||guard)return
   if(station&&menuOpen){
    ray.ray.origin.setFromMatrixPosition(c.matrixWorld)
    ray.ray.direction.set(0,0,-1).transformDirection(c.matrixWorld)
    wristHit()?.();drawMenu();return
   }
   if(c.userData.side==='left'&&vehiculo.round){resume();return}
   if(c.userData.side==='left')perfil==='estacionado'?leave():park()
   else launch()
  })
 }
 let old=[],guardY=false,guardado=0
 function tick(t,frame){
  if(perfil==='exploracion'){prev=t;return false}
  const dt=Math.max(0,Math.min(.05,(t-prev)/1000));prev=t
  if(session&&!station){
   const pressed=Array.from(session.inputSources).some(s=>s.handedness==='left'&&s.gamepad?.buttons[5]?.pressed)
   if(pressed&&!guardY)vehiculo.round?resume():train()
   guardY=pressed
  }
  if(station){
   drive(t)
   if(!station)return true
   station.update(dt);audioA5.update(t)
   if(t-guardado>2000){guardado=t;guardar()}
   const btn=$('epAction'),msg=station.notice()||station.context()[0]
   if(btn)btn.hidden=msg.endsWith('Plano')
   if(btn&&btn.textContent!==msg)btn.textContent=msg
   r.render(station.world,cam);sample(t);return true
  }
  const pad=!session&&Array.from(navigator.getGamepads?.()||[]).find(g=>g?.mapping==='standard')
  if(pad){
   const b=pad.buttons.map(x=>x.pressed)
   if(b[3]&&!old[3])vehiculo.round?resume():train()
   else if(b[1]&&!old[1]&&vehiculo.round)resume()
   else if(b[1]&&!old[1])perfil==='estacionado'?leave():park()
   else if(b[0]&&!old[0])launch()
   old=b
  }
  if(perfil==='exploracion')return false
  vehiculo.render(t,frame,dt,perfil==='estacionado'||perfil==='atracado',session,pad)
  if(vehiculo.destino.guiding&&etapa<3&&vehiculo.ship.position.z< -100){
   try{precargar()}catch(e){pending?.dispose();pending=null;etapa=0;console.warn(e);park();return true}
  }
  if(perfil==='pilotaje'&&vehiculo.destino.landed){perfil='atracado';paint()}
  const info=tools.querySelector('#navEP')
  const text=vehiculo.round?.status()||vehiculo.destino.hint()
  if(info&&info.textContent!==text)info.textContent=text
  return true
 }
 return {train,resume,reanudar,rows,get station(){return station},enter,leave,launch,park,tick,get perfil(){return perfil},get vehiculo(){return vehiculo}}
}

function rutaHangar(){
 const near=()=>deck===0&&Math.hypot(head().x-22.1,head().z-3.1)<2.05&&head().z<3.31
 const boarding=transporte({acceso:near,crear:crearSimulador,alSalir(){
  safe.copy(head());anchor=true;calibrate=true;start=null;audioA5.viaje(false)
 }})
 const markers=[]
 function mark(x,y,z,text,w,action){
  const c=document.createElement('canvas');c.width=768;c.height=128
  const g=c.getContext('2d')
  g.fillStyle='#0a2029';g.fillRect(0,0,768,128)
  g.fillStyle='#e7a54a';g.fillRect(0,0,12,128);g.fillRect(756,0,12,128)
  g.fillStyle='#b8f5ed';g.font='bold 54px monospace';g.textAlign='center';g.fillText(text,384,83,720)
  const o=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c)}))
  o.position.set(x,y,z);o.scale.set(w,w/6,1);scene.add(o);markers.push({o,action})
 }
 mark(22.1,1.58,3.22,'STEELFANG · SIM / SUBIR',1.85,()=>{if(boarding.enter())audioA5.viaje(true)})
 mark(17.65,2.24,3.65,'14   HANGAR   ›',1.08)
 mark(17.65,5.14,3.65,'PASARELA  ›  BAJAR',1.08)
 mark(5.8,2.29,3.65,'HANGAR   ›   14',1.05)
 let lastMap=0
 function update(t){
  const p=head()
  if(p.x>=20&&p.x<=26&&p.z>=.3&&p.z<=.9){
   const y=(26-p.x)*FL[1]/6
   rig.position.y+=y-deck;deck=y;rig.updateMatrixWorld(true)
  }else if(deck>0&&deck<FL[1]){
   const y=p.x>=26?0:FL[1]
   rig.position.y+=y-deck;deck=y;rig.updateMatrixWorld(true)
  }
  if(rooms[index][0]!=='cab'){
   const i=rooms.findIndex(a=>a[0]==='han'&&deck===0&&p.x>=18&&p.x<30||a[0]==='pasU'&&deck===FL[1]&&p.x>=18&&p.x<=20||a[4]!=null&&FL[a[3]]===deck&&p.x>=a[4]&&p.x<a[6]&&p.z>=a[5]&&p.z<a[7])
   if(i>=0&&i!==index)index=menu.selectedIndex=i
  }
  for(const {o} of markers)o.visible=Math.abs(o.position.y-p.y)<1.55&&o.position.distanceTo(p)<6
  if(mapOpen&&t-lastMap>250){drawMenu();lastMap=t}
 }
 function aim(){
  for(const {o,action} of markers)if(action&&o.visible&&near()&&ray.intersectObject(o).length)return action
 }
 return {boarding,near,update,aim}
}

// Un agente recorre un grafo de puntos transitables. La ficha aporta clips, límites y reacciones.
function habitante({model,mixer,clips,points,valid,speed=.66,react,animation}){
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
 },get foco(){return foco},get urgent(){return urgent},get state(){return state},get follow(){return follow},toggle(){
  follow=!follow;remaining=0
  if(!follow){next=points.findIndex(q=>clear(q.x,q.z));if(next<0)next=0}
 }}
}
function rutinaComedor(h){
 const points=[{x:4.35,z:1.22,rest:!!h.perch,face:{x:4.35,z:2}},{x:4.86,z:2.6,action:'consulta',face:{x:5.68,z:2.77},wait:2.4},
  {x:4.61,z:1.56},{x:2.64,z:1.54,wait:2},{x:1.26,z:1.54},{x:2.8,z:1.54},{x:4.35,z:1.55,wait:.1}]
 const valid=(x,z)=>x>1&&x<5.13&&z>1.18&&z<3.05&&free(x,z,0)
 return habitante({model:h.robot,mixer:h.mix,clips:h.clips,points,valid,
  animation:{idle:'idle',walk:'walk',enter:'sit_enter',sit:'sit',exit:'sit_exit',look:'idle',turn:'idle'},
  react:(accion,pos)=>window.dispatchEvent(new CustomEvent('senda:evento',{detail:{tipo:'habitante',id:'luis',accion,posicion:pos.toArray()}}))})
}

// Solo mobiliario inmóvil. No tocar puertas, personajes, pantallas ni objetos interactivos.
function zonasVisita(){
 const portal=portalesVisita()
 let usePortal=!new URLSearchParams(location.search).has('sinPortales')
 const buckets=new Map(),lots=[],hidden=[],stats={grupos:0,piezas:0,ocultas:0}
 const base=window.ship.muebles
 scene.updateMatrixWorld(true)
 const seen=new Set()
 function id(g){
  if(g.type!=='BoxGeometry')return g.uuid
  // Las cajas con UV escaladas solo se agrupan si sus dimensiones coinciden.
  return JSON.stringify(g.parameters)
 }
 for(const o of base.children){
  if(!o.isMesh||o.children.length||!o.visible||o.isSkinnedMesh||o.isInstancedMesh||o.userData.a3||
    !o.material?.isMeshStandardMaterial||o.material.transparent||o.material.emissiveMap||
    o.geometry.type!=='BoxGeometry'||o.position.x<6.1||o.position.x>17.9)continue
  const p=o.position
  const key=[Math.floor(p.x/3),p.z<3?0:p.z>4.25?2:1,p.y>2.8,o.material.uuid,id(o.geometry)].join('|')
  if(!buckets.has(key))buckets.set(key,[])
  buckets.get(key).push(o)
 }
 for(const items of buckets.values()){
  if(items.length<4)continue
  const o=items[0],mesh=new T.InstancedMesh(o.geometry,o.material,items.length)
  items.forEach((v,i)=>{mesh.setMatrixAt(i,v.matrix);seen.add(v)})
  base.add(mesh);lots.push([mesh,items]);stats.grupos++;stats.piezas+=items.length
 }
 // Cajas de visibilidad en coordenadas mundiales. Solo se ocultan interiores tras mamparos cerrados.
 const eligible=rooms.filter(a=>['camA','camB','nev','med','ban','dro','seg','comms','cap','obs','cyb'].includes(a[0]))
 const zones=eligible.map(a=>({a,meshes:[],doors:doorObjs.filter(d=>d.lvl===a[3]&&d.x>=a[4]&&d.x<=a[6]&&Math.min(Math.abs(d.z-a[5]),Math.abs(d.z-a[7]))<.01)}))
 const box=new T.Box3()
 scene.traverse(o=>{
  if(!o.isMesh||!o.visible||o.isSkinnedMesh||o.isInstancedMesh||seen.has(o)||o.children.length||o.userData.a3||!o.geometry?.attributes.position)return
  if(o.parent!==base&&o.parent!==window.ship.interior)return
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
  box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)
  const {min:l,max:h}=box
  if(!Number.isFinite(l.x+h.x))return
  const zone=zones.find(({a})=>l.y>=FL[a[3]]-.001&&h.y<FL[a[3]]+2.64&&l.x>a[4]+.08&&h.x<a[6]-.08&&l.z>a[5]+.08&&h.z<a[7]-.08)
  if(zone)zone.meshes.push(o)
 })
 let enabled=!new URLSearchParams(location.search).has('sinZonas')
 function update(){
  if(!enabled||!usePortal)portal.restore()
  const p=head()
  while(hidden.length)hidden.pop().visible=true
  for(const [mesh,items] of lots){
   mesh.visible=enabled
   for(const o of items)o.visible=!enabled
  }
  if(enabled&&!usePortal&&p.x>6.36&&p.x<17.45&&p.z>=3.3&&p.z<=4){
   for(const z of zones){
    if(z.a[3]===rooms[index][3]&&(!z.doors.length||z.doors.some(d=>d.open)))continue
    for(const o of z.meshes)if(o.visible){o.visible=false;hidden.push(o)}
   }
  }
  stats.ocultas=hidden.length
  if(enabled&&usePortal)portal.update(p)
  // cámaras de seguridad del Teseo, después de D11 y antes del render del fotograma
  const cams=window.ship.camaras
  if(cams){cams.envolver=(ids,fn)=>enabled&&usePortal?portal.mostrar(ids,fn):fn();cams.update(window.ship.ren,cam,performance.now()/1000)}
 }
 return {update,stats,portal,portals(v){usePortal=v;update()},set(v){enabled=v;update()}}
}

// Síntesis local. Un contexto y un oyente para toda la visita.
function ambienteNave(){
 const names=['Ambiente','Mecanismos','Pasos','Habitantes','Comunicaciones','Alarmas']
 const levels=[.42,.55,.42,.55,.45,.32],flows=[],controls=[]
 const field=document.createElement('fieldset')
 field.innerHTML='<legend>Audio espacial</legend>'
 $('xrbar').append(field)
 let ac,master,muted=false,lastStep,travel=0,alarm=0,profile=-1
 const key='teseo.audio.1'
 try{
  const saved=JSON.parse(localStorage.getItem(key))
  if(saved){muted=!!saved.muted;levels.forEach((v,i)=>{if(Number.isFinite(saved.levels[i]))levels[i]=T.MathUtils.clamp(saved.levels[i],0,1)})}
 }catch{}
 function sync(){
  if(master)master.gain.setTargetAtTime(muted?0:.65,ac.currentTime,.025)
  mute.textContent=muted?'Activar sonido':'Silenciar'
  controls.forEach((el,i)=>{
   el.value=levels[i]
   if(flows[i])flows[i].gain.setTargetAtTime(levels[i],ac.currentTime,.03)
  })
  try{localStorage.setItem(key,JSON.stringify({muted,levels}))}catch{}
 }
 const mute=document.createElement('button')
 field.append(mute)
 mute.onclick=()=>{start();muted=!muted;sync()}
 names.forEach((name,i)=>{
  const l=document.createElement('label'),b=document.createElement('input')
  b.type='range';b.min=0;b.max=1;b.step=.05
  b.oninput=()=>{levels[i]=Number(b.value);sync()}
  controls.push(b);l.append(name,b);field.append(document.createElement('br'),l)
 })
 const pos=(n,p)=>{n.positionX.value=p[0];n.positionY.value=p[1];n.positionZ.value=p[2]}
 // Cada fuente pasa por un paso bajo y una ganancia: lo que le quitan las puertas y paredes del camino (percepcion.js, el mismo que usa Luis para oír).
 const FIJAS=[];let oir=0
 const camino=p=>{const S=window.SENDA_SUCESOS,h=head();return S&&ruta.boarding.perfil!=='ep7'?S.camino(p,[h.x,h.y,h.z]):null}
 function filtrar(f,g,p,k=.12){
  const c=camino(p),t=ac.currentTime
  g.gain.setTargetAtTime(c?Math.pow(c.trans,.8):1,t,k);f.frequency.setTargetAtTime(c?Math.min(c.corte,18000):18000,t,k)
 }
 function source(i,p,fija){
  const node=ac.createPanner(),f=ac.createBiquadFilter(),g=ac.createGain()
  node.panningModel='equalpower';node.refDistance=1.1;node.rolloffFactor=1.45
  pos(node,p);f.frequency.value=18000;node.connect(f);f.connect(g);g.connect(flows[i])
  const c=camino(p);if(c){g.gain.value=Math.pow(c.trans,.8);f.frequency.value=Math.min(c.corte,18000)}
  if(fija)FIJAS.push([f,g,p]);node.fin=()=>{node.disconnect();f.disconnect();g.disconnect()}
  return node
 }
 function tone(i,p,f,to,duration,volume=.11,type='sine'){
  if(!ac||muted||!levels[i]||ac.state!=='running')return
  const pan=source(i,p),o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime
  o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+duration)
  v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(volume,t+.009);v.gain.exponentialRampToValueAtTime(.0001,t+duration)
  o.connect(v);v.connect(pan);o.onended=()=>{pan.fin();o.disconnect();v.disconnect()}
  o.start();o.stop(t+duration+.01)
 }
 function start(){
  if(ac){if(ac.state==='suspended')ac.resume().catch(()=>{});return}
  const C=window.AudioContext||window.webkitAudioContext
  if(!C)return
  ac=new C();master=ac.createGain();master.connect(ac.destination)
  for(const name of names){const b=ac.createGain();b.connect(master);flows.push(b)}
  sync()
  const noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate)
  const data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  for(const [x,y,z,hz,gain] of [[32,1,6,46,.42],[32,1,1,92,.21],[24,2,4,58,.21],[3,2.4,.4,125,.065],[9,2.4,3.6,0,.24],[13,5.2,3.6,0,.24],[2,2.3,5,0,.29],[19,5,2,0,.24],[25,2,.6,87,.09],[22,1,4,113,.12]]){
   const v=ac.createGain();v.gain.value=gain;v.connect(source(0,[x,y,z],true))
   if(hz){const o=ac.createOscillator();o.frequency.value=hz;o.connect(v);o.start()}
   else{const n=ac.createBufferSource(),f=ac.createBiquadFilter();n.buffer=noise;n.loop=true;f.frequency.value=580;n.connect(f);f.connect(v);n.start()}
  }
 }
 for(const evt of ['pointerdown','keydown','touchend'])window.addEventListener(evt,start,{passive:true})
 document.addEventListener('visibilitychange',()=>{if(ac)(document.hidden?ac.suspend():ac.resume()).catch(()=>{})})
 const oldDoors=new Map()
 let aviso=habitat.profile
 function update(time){
  // La alarma se oye por megafonía en toda la nave: Luis va a la consola aunque el jugador tenga el sonido apagado.
  if(aviso!==habitat.profile){aviso=habitat.profile
   if(aviso>=2)window.SENDA_SUCESOS?.emitir({tipo:'alarma',pos:[5.55,2.3,2.77],megafonia:true})}
  if(!ac)return
  const p=head(),dir=cam.getWorldDirection(new T.Vector3()),l=ac.listener
  if(time>oir){oir=time+200;FIJAS.forEach(([f,g,q])=>filtrar(f,g,q))}
  if(l.positionX){
   pos(l,p.toArray());l.forwardX.value=dir.x;l.forwardY.value=dir.y;l.forwardZ.value=dir.z
  }
  const delta=lastStep?Math.hypot(p.x-lastStep.x,p.z-lastStep.z):0
  lastStep=p
  if(delta<.55)travel+=delta
  else travel=0
  if(travel>.67){travel=0;tone(2,[p.x,deck+.1,p.z],148,42,.14,.24,'triangle')}
  if(ruta.boarding.perfil==='ep7')return
  for(const d of doorObjs){
   if(!d.contextual&&oldDoors.has(d)&&d.open!==oldDoors.get(d))tone(1,[d.x,FL[d.lvl]+1,d.z],210,d.open?480:92,.38)
   oldDoors.set(d,d.open)
  }
  if(profile!==habitat.profile){profile=habitat.profile;alarm=0}
  if(profile>=2&&time>alarm){
   const f=profile===2?620:430
   tone(5,[p.x,deck+2.4,p.z],f,f*1.35,.55,.12)
   alarm=time+(profile===2?3600:2200)
  }
 }
 window.addEventListener('senda:evento',({detail:d})=>{
  if(!d)return
  if(d.tipo==='habitante'){
   if(d.accion==='paso')tone(3,d.posicion,270,87,.09,.19,'triangle')
   else tone(3,d.posicion,570,d.accion==='saludo'?1120:780,.26,.14)
  }
  if(d.accion==='puerta')tone(1,[6,1,3.65],310,d.estado.modo==='abierta'?620:155,.26)
  if(d.accion==='depositar'&&d.posicion)tone(1,d.posicion,810,620,.1)
  if(d.accion==='utilizar')tone(1,[3.1,.95,3.8],820,1120,.13)
  if(d.accion==='consulta')tone(1,[5.68,1,2.77],820,1120,.13)
  if(d.tipo==='megafonia')tone(4,d.posicion||head().toArray(),460,680,.48,.12)
 })
 const test=document.createElement('button')
 test.textContent='Probar aviso'
 test.onclick=()=>{start();window.dispatchEvent(new CustomEvent('senda:evento',{detail:{tipo:'megafonia'}}))}
 field.append(test)
 sync()
 return {tone,update,start,sim(name){
  const hz=name==='laser'?840:name==='boom'?85:170
  tone(1,head().toArray(),hz,48,name==='boom'?.45:.14,.12,'triangle')
 },update,start,viaje(activo){if(master)master.gain.setTargetAtTime(activo||muted?0:.65,ac.currentTime,.08)},get ctx(){return ac},get levels(){return levels},get muted(){return muted},
 rows:()=>[[mute.textContent,()=>mute.click()],...names.map((n,i)=>[n+' · '+Math.round(levels[i]*100)+'%',()=>{levels[i]=levels[i]>=1?0:Math.min(1,levels[i]+.2);sync()}]),['Probar aviso',()=>test.click()],['Volver',()=>{audioMenu=false}]]}
}

const presets=[
 ['Normal',0xffb36d,2.1,0x68bcff,1.3,.52,.034],
 ['Nocturno',0xff904d,.7,0x5495ff,.95,.23,.06],
 ['Emergencia',0xff3926,2.55,0xff9834,.56,.27,.078],
 ['Combate',0xff8138,2.25,0x36dbff,1.9,.45,.045]]
const masters={
 acero_pulido:[0xb6b8af,.88,.29],junta_goma:[0x302f2b,.01,.88],
 carcasa_marfil:[0xb6a789,.09,.63],metal_expuesto:[0x96948d,.77,.44],
 mecanica:[0x434851,.68,.57],marcas_rojas:[0xbc4e2c,.32,.6],oxido:[0x9b4421,.14,.86]}
// Las recetas y el shader aged se importan de arte.js en el generador del piloto.
function estancias(){
function aged(src){
 if(variants.has(src))return variants.get(src)
 const m=src.clone(),recipe=masters[src.name]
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
 variants.set(src,m);return m
}

 const variants=new Map()
 const group=new T.Group(),changed=[],cache=new Map(),assets=new T.TextureLoader()
 scene.add(group)
 const finish=new T.MeshStandardMaterial({color:0x587383,roughness:.58,metalness:.55})
 const rubber=assets.load('a3/normalogl.jpg'),rough=assets.load('a3/roughness.jpg')
 for(const t of [rubber,rough]){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2,2)}
 const materials={wall:[0x738b98,.42,.71],wallW:[0x9ca5a3,.36,.78],frame:[0x365568,.63,.4],steel:masters.acero_pulido,
  metal:[0x567485,.55,.49],white:masters.carcasa_marfil,fab:[0x83533b,.04,.8],ceil:[0x728189,.32,.82]}
 const roomMaterials=new Map(Object.keys(materials).map(k=>[metal[k],k]))
 const room=new T.Scene()
 room.background=new T.Color(0x263244)
 for(const s of [-1,1]){
  const panel=new T.Mesh(new T.PlaneGeometry(3,2),new T.MeshBasicMaterial({color:s>0?0xa9dfff:0xffbd76,side:T.DoubleSide}))
  panel.position.set(s*2,1,-1);panel.lookAt(0,0,0);room.add(panel)
 }
 const pm=new T.PMREMGenerator(r),probe=pm.fromScene(room,.06)
 pm.dispose()
 room.children.forEach(o=>{o.geometry.dispose();o.material.dispose()})
 function adapt(o){
  if(!o.isMesh||o.userData.a3)return
  const p=o.getWorldPosition(new T.Vector3())
  if(!(p.x>=0&&p.x<=6&&p.y<2.7&&p.z>=0&&p.z<7.3||p.x>=4&&p.x<18&&p.z>=3&&p.z<=4.3))return
  const src=o.material,k=roomMaterials.get(src)
  if(!src?.isMeshStandardMaterial)return
  o.userData.a3=true
  let m=src
  if(k||o.parent?.parent?.name?.startsWith('taza')){
   if(!cache.has(src)){
    m=src.clone()
    const [color,met,ro]=materials[k]||[0xffedce,.06,.36]
    m.color.setHex(color);m.metalness=met;m.roughness=ro;m.envMap=probe.texture;m.envMapIntensity=.43
    if(k==='fab'){m.normalMap=rubber;m.normalScale.set(.38,.38);m.roughnessMap=rough}
    if(k==='wall'||k==='wallW'){m.normalScale.set(.28,.28);m.roughnessMap=null}
    cache.set(src,m)
   }
   m=cache.get(src)
  }
  changed.push([o,src,m,o.castShadow,o.receiveShadow])
 }
 scene.updateMatrixWorld(true)
 scene.traverse(adapt)
 const sun=new T.SpotLight(0xffbf89,2,5,1.04,.66,1)
 sun.position.set(2.15,2.52,3.43);sun.target.position.set(2.85,.65,3.6)
 sun.castShadow=true;sun.shadow.mapSize.set(512,512);sun.shadow.bias=-.0006;sun.shadow.normalBias=.012
 const rim=new T.PointLight(0x73caff,1,4.7),corridor=new T.PointLight(0xffbf81,1,4)
 rim.position.set(4.95,1.86,1.56)
 group.add(sun,sun.target,rim,corridor)
 const hemi=scene.children.find(o=>o.isHemisphereLight)
 const old=[hemi.intensity,hemi.color.clone(),scene.fog,fill.intensity]
 const shade=document.createElement('canvas');shade.width=shade.height=64
 const ctx=shade.getContext('2d'),g=ctx.createRadialGradient(32,32,1,32,32,32)
 g.addColorStop(0,'rgba(3,10,20,.85)');g.addColorStop(1,'rgba(3,10,20,0)')
 ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
 const shadow=new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false})
 function contact(x,y,z,w,d){
  const q=new T.Mesh(new T.PlaneGeometry(w,d),shadow)
  q.rotation.x=-Math.PI/2;q.position.set(x,y+.005,z);group.add(q)
  return q
 }
 contact(2.8,0,3.65,4.25,3.5)
 for(const z of [2.33,4.98])contact(2.8,0,z,3.8,1.1)
 const contacts=[]
 let profile=-1,robot,mix,clips=[],time=0,zone=false,routine,foot
 const follow=document.createElement('button')
 follow.disabled=true;follow.textContent='Luis · seguir'
 follow.onclick=()=>{routine.toggle();follow.textContent=routine.follow?'Luis · volver a rutina':'Luis · seguir'}
 $('xrbar').append(follow)
 const path=new T.GLTFLoader()
 function apply(i){
  profile=i
  const enabled=i>=0
  group.visible=enabled
  for(const [o,src,m,c,recv] of changed){
   o.material=enabled?m:src
   o.castShadow=enabled?o.position.y<2.36&&!src.transparent:c
   o.receiveShadow=enabled||recv
  }
  r.shadowMap.enabled=enabled&&!session
  if(!enabled){
   hemi.intensity=old[0];hemi.color.copy(old[1]);scene.fog=old[2];fill.intensity=old[3]
   return
  }
  const [,warm,a,cool,b,h,fog]=presets[i]
  sun.color.setHex(warm);sun.intensity=a*1.65
  rim.color.setHex(cool);rim.intensity=b*1.3
  corridor.color.setHex(warm);corridor.intensity=a*.68
  hemi.color.setHex(cool);hemi.intensity=h*.6
  fill.intensity=.23
  scene.fog=new T.FogExp2(new T.Color(cool).multiplyScalar(.095),fog*.72)
 }
 const select=document.createElement('select')
 select.id='ambiente';select.ariaLabel='Iluminación'
 select.add(new Option('Original','-1'))
 presets.forEach(([name],i)=>select.add(new Option(name,i)))
 let chosen=0
 function choose(i){chosen=i;select.value=String(i);apply(zone?i:-1)}
 select.onchange=()=>choose(Number(select.value))
 document.querySelector('#xrbar').append(select)
 let inflight,prepared=false,failed=false
 function prepare(){
 if(inflight)return inflight
 inflight=Promise.allSettled([
  window.vajillaA1?.then(items=>{
   for(const o of items)if(o){
    o.updateMatrixWorld(true);o.traverse(adapt)
    contacts.push([o,contact(0,.78,0,.32,.27)])
   }
   apply(profile)
  }),
  path.loadAsync('a3/estante.gltf').then(({scene:s})=>{
   const box=new T.Box3().setFromObject(s),size=box.getSize(new T.Vector3())
   const holder=new T.Group()
   s.position.sub(box.getCenter(new T.Vector3()))
   holder.scale.set(.92/size.x,.65/size.y,.32/size.z)
   holder.position.set(4.02,1.27,.26)
   finish.envMap=probe.texture;finish.envMapIntensity=.5
   s.traverse(o=>{if(o.isMesh){o.material=finish;o.castShadow=o.receiveShadow=true}})
   holder.add(s);group.add(holder)
  }),
  path.loadAsync('a3/luis.glb').then(async ({scene:s,animations})=>{
   const perch=await window.SENDA_PROPS?.poner('nave','caja_metal',4.35,0,1.02,0,{par:group}).catch(()=>null)
   if(perch)perch.scale.set(.6,.345,.46)
   robot=s;clips=animations
   const box=new T.Box3().setFromObject(s)
   robot.position.set(4.35,-box.min.y,1.52);robot.rotation.y=.07
   robot.traverse(o=>{if(o.isMesh){
    o.material=aged(o.material);o.material.envMap=probe.texture;o.castShadow=o.receiveShadow=true
   }})
   group.add(robot);foot=contact(4.35,0,1.52,.88,.62)
   mix=new T.AnimationMixer(robot);routine=rutinaComedor({robot,mix,clips,perch});follow.disabled=false
  })
 ]).then(results=>{
  failed=results.some(v=>v.status==='rejected')
  prepared=true
  if(failed)console.warn('Comedor disponible con equipamiento básico')
 })
 return inflight
 }
 function update(t){
  const p=head()
  if(deck===0&&p.x<10||deck===FL[1]&&p.x<5)prepare()
  const near=p.x<6.2&&deck===0||p.x>=3.9&&p.x<18.1&&p.z>2.9&&p.z<4.4
  if(near!==zone){zone=near;apply(zone?chosen:-1)}
  if(profile>=0){
   corridor.position.set(Math.max(6.7,Math.min(17,Math.round(p.x/3)*3)),deck+2.25,3.64)
   r.shadowMap.enabled=!session&&p.x<7
   for(const [o,q] of contacts)q.position.copy(o.position).y+=.005
  }
   if(mix){
    const dt=Math.min(.09,(t-time)/1000)
    if(mix.timeScale)routine.tick(dt,p)
    foot.position.x=robot.position.x;foot.position.z=robot.position.z
    mix.update(dt)
    for(const m of variants.values())if(m.name==='ojos')m.emissiveIntensity=.9+.1*Math.sin(t*.002)
   }
  time=t
 }
 choose(0)
 return {choose,update,prepare,get ready(){return prepare()},get prepared(){return prepared},get failed(){return failed},follow,get routine(){return routine},get clips(){return clips},get perch(){return group.getObjectByName('caja_metal')},get robot(){return robot},get profile(){return profile},get count(){return changed.length},get mix(){return mix}}
}

// Adaptadores de exploración. El pilotaje vive en su página independiente.
function entradaUniversal(){
 const bar=$('xrbar'),ui=document.createElement('div')
 ui.id='a3bar'
 bar.before(ui)
 const style=document.createElement('style')
 style.textContent=`body>#a3bar{display:flex!important;position:fixed;top:10px;left:10px;z-index:100001;align-items:center;gap:8px;color:#b5eee9;font:12px system-ui}
 #a3bar button,#xrbar button,#xrbar select{background:#122931;color:#a6eee4;border:1px solid #477579;border-radius:4px;padding:8px;cursor:pointer}
 #a3bar button{background:#16353bee;min-height:40px}
 #xrbar{top:58px;max-height:68vh;width:min(380px,86vw);overflow:auto;border:1px solid #558487;border-left:3px solid #65ddd0;border-radius:6px;box-shadow:0 6px 26px #0008}
 #xrbar[hidden]{display:none!important} #xrbar button:focus,#xrbar select:focus{outline:2px solid #ffca91}
 #xrbar button:disabled{opacity:.55} #xrbar fieldset{margin:8px 0;border:1px solid #467079}
 #xrbar input[type=range]{width:115px;vertical-align:middle} #xrbar section{background:#173942}
 #a3bar #joy{position:fixed;bottom:24px;left:20px;touch-action:none;width:92px;height:92px;border-radius:50%;background:#10232b99;font-size:22px}
 #a3bar #joy[hidden]{display:none} #a3bar output{background:#0d2028dd;padding:5px;border-radius:4px}
 @media(max-width:600px){#a3bar output{max-width:48vw;font-size:11px}}
 `
 document.body.append(style)
 ui.innerHTML='<button id="wbtn">◈ Brazal · I</button><output id="device"></output><button hidden id="joy" aria-label="Desplazamiento">✥</button>'
 const settings=document.createElement('fieldset')
 settings.innerHTML='<legend>Exploración · mandos</legend><label>Sensibilidad <input id="sens" type="range" min=".3" max="2" step=".1" value="1"></label><br><label>Zona muerta <input id="dz" type="range" min=".05" max=".45" step=".01" value=".18"></label><br><label><input id="invX" type="checkbox">Invertir X</label> <label><input id="invY" type="checkbox">Invertir Y</label><br><button id="mapa">Mapa</button> <a href="a3/creditos.txt" target="_blank" rel="noopener">Créditos</a>'
 bar.append(settings)
 const key='teseo.entrada.1'
 const options=['sens','dz','invX','invY']
 for(const id of options){
  const el=$(id),prop=el.type==='checkbox'?'checked':'value'
  try{const val=JSON.parse(localStorage.getItem(key+'.'+id));if(val!==null)el[prop]=val}catch{}
  el.oninput=()=>{try{localStorage.setItem(key+'.'+id,JSON.stringify(el[prop]))}catch{}}
 }
 const gain=axis=>Number($('sens').value)*($('inv'+axis).checked?-1:1)
 const axis=v=>Math.sign(v)*Math.max(0,Math.abs(v)-Number($('dz').value))/(1-Number($('dz').value))
 let device='',lastButtons=[],touch=[0,0],stickId=null,armed=true,raise=0,brace,fade
 const labels={key:'WASD / flechas · I',mouse:'Arrastrar · mirar',touch:'Palanca · arrastrar',pad:'Mando · A usar · ☰ brazal',xr:'XR · gatillo y agarre'}
 function input(id){
  if(device===id)return
  device=id;$('device').textContent=labels[id]
  clearTimeout(fade);$('device').hidden=false
  fade=setTimeout(()=>$('device').hidden=true,4200)
  $('joy').hidden=id!=='touch'
 }
 input(matchMedia('(pointer:coarse)').matches?'touch':'key')
 const button=$('wbtn')
 bar.hidden=true
 function display(v){
  if(session){setMenu(v);return}
  bar.hidden=!v;button.textContent=v?'× Cerrar · I':'◈ Brazal · I'
  if(!v){mapOpen=false;wrist.visible=false;document.activeElement?.blur()}
  else bar.scrollTop=0
 }
 button.onclick=()=>display(bar.hidden)
 $('mapa').onclick=()=>{mapOpen=!mapOpen;drawMenu();wrist.visible=mapOpen}
 new MutationObserver(changes=>{if(!session&&changes.some(c=>c.target.tagName==='SECTION'&&!c.target.hidden))display(true)}).observe(bar,{subtree:true,attributes:true,attributeFilter:['hidden']})
 window.addEventListener('keydown',e=>{
  if(session||e.repeat)return
  input('key')
  if(e.code==='KeyI'||e.code==='Escape')display(e.code!=='Escape'&&bar.hidden)
  if(e.code==='KeyF'&&bar.hidden)use()
  if(e.code==='KeyI')e.preventDefault()
  if(e.code.startsWith('Arrow')&&bar.hidden)e.preventDefault()
 })
 window.addEventListener('pointerdown',e=>input(e.pointerType==='touch'?'touch':'mouse'),true)
 const joy=$('joy')
 function steer(e){
  if(stickId!==e.pointerId)return
  const b=joy.getBoundingClientRect()
  touch=[(e.clientX-b.left-46)/38,(b.top+46-e.clientY)/38]
 }
 joy.onpointerdown=e=>{stickId=e.pointerId;joy.setPointerCapture(stickId);steer(e)}
 joy.onpointermove=steer
 joy.onlostpointercapture=()=>{touch=[0,0];stickId=null}
 window.addEventListener('blur',()=>{lastButtons=[];touch=[0,0]})
 function use(){
  if(ruta.boarding.perfil==='ep7')return ruta.boarding.launch()
  ray.setFromCamera({x:0,y:0},cam)
  const item=comedorA1?.pick(ray)
  if(item)contexto?.mostrar(item.id)
  else select(hit())
 }
 function menuStep(step,confirm){
  const buttons=[...bar.querySelectorAll('button:not(:disabled),select,input,a')].filter(b=>b.getClientRects().length)
  if(!buttons.length)return
  const n=buttons.indexOf(document.activeElement)
  const el=buttons[n<0?0:(n+step+buttons.length)%buttons.length]
  el.focus()
  if(confirm){
   if(el.tagName==='SELECT'){el.selectedIndex=(el.selectedIndex+1)%el.options.length;el.dispatchEvent(new Event('change'))}
   else el.click()
  }
 }
 function readPad(g,dt){
  if(!g||!document.hasFocus()){lastButtons=[];return [0,0]}
  const bits=g.buttons.map(b=>b.pressed),down=i=>bits[i]&&!lastButtons[i]
  const [x,z,u,v]=g.axes.slice(0,4).map(axis)
  if(bits.some(Boolean)||x||z||u||v)input('pad')
  if(down(9))display(bar.hidden)
  else if(down(1))display(false)
  else if(!bar.hidden){
   if(down(12)||down(13)||down(0))menuStep(down(12)?-1:down(13)?1:0,down(0))
   if(down(14)||down(15)){
    const el=document.activeElement
    if(el.type==='range'){down(14)?el.stepDown():el.stepUp();el.dispatchEvent(new Event('input'))}
   }
  }else{
   if(down(0))use()
   if(down(2)&&ruta.boarding.perfil!=='ep7'){
    ray.setFromCamera({x:0,y:0},cam)
    const item=comedorA1?.active||comedorA1?.pick(ray)
    if(item){comedorA1.toggle(item.id);display(false)}
   }
   if(comedorA1?.active&&device==='pad')comedorA1.follow()
   cam.rotation.y-=u*dt*2*gain('X')
   cam.rotation.x=T.MathUtils.clamp(cam.rotation.x-v*dt*1.6*gain('Y'),-1.48,1.48)
  }
  lastButtons=bits
  return bar.hidden?[x,-z]:[0,0]
 }
 const ready=new T.GLTFLoader().loadAsync('a3/brazal.gltf').then(({scene:s})=>{
  const center=s.getObjectByName('brazal')
  const origin=center.position.clone(),q=center.quaternion.clone().invert()
  s.children.forEach(o=>{
   o.position.sub(origin).applyQuaternion(q);o.quaternion.premultiply(q)
   o.material=new T.MeshStandardMaterial(o===center?{color:0x684b39,roughness:.65}:{color:0x7affed,emissive:0x21baa8})
  })
  s.scale.setScalar(.52);s.rotation.x=Math.PI/2
  brace=new T.Group();brace.add(s);scene.add(brace);brace.visible=false
 })
 ready.catch(()=>console.warn('Brazal sin malla · se mantiene el panel'))
 function tick(dt){
  const left=[leftHand,otherHand].find(h=>h.visible&&h.userData.side==='left')
  if(brace)brace.visible=false
  if(session){
   input('xr')
   if(left){
    const p=left.getWorldPosition(new T.Vector3()),eye=head()
    const offset=p.clone().sub(eye),front=cam.getWorldDirection(new T.Vector3())
    const raised=offset.y>-.25&&offset.y<.14&&offset.length()<.75&&offset.dot(front)>.22
    if(offset.y<-.38){armed=true;raise=0}
    raise=raised?raise+dt:0
    if(armed&&raise>.45&&!menuOpen&&!comedorA1?.active){armed=false;setMenu(true)}
    if(brace){
     brace.visible=true;brace.quaternion.copy(left.getWorldQuaternion(new T.Quaternion()))
     brace.position.copy(p).add(new T.Vector3(0,0,.135).applyQuaternion(brace.quaternion))
    }
   }
   return [0,0]
  }
  if(!bar.hidden){
   if(brace){
    brace.visible=true;brace.position.copy(cam.localToWorld(new T.Vector3(.105,-.148,-.48)))
    brace.quaternion.copy(cam.getWorldQuaternion(new T.Quaternion())).multiply(new T.Quaternion().setFromEuler(new T.Euler(0,1.24,.23))).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-Math.PI/2))
   }
   if(mapOpen){
    wrist.scale.setScalar(.67)
    wrist.position.copy(cam.localToWorld(new T.Vector3(.15,.024,-.7)))
    wrist.quaternion.copy(cam.getWorldQuaternion(new T.Quaternion()))
   }
  }
  const pad=Array.from(navigator.getGamepads?.()||[]).find(g=>g?.mapping==='standard'&&g.axes.length>=4)
  if(!pad&&device==='pad'){input('key');if(comedorA1?.active)comedorA1.cancelCarry()}
  const [x,z]=readPad(pad,dt)
  return [x+touch[0],z+touch[1]]
 }
 r.xr.addEventListener('sessionend',()=>{display(false);input('key')})
 return {axis,gain,tick,ready,readPad,display,get device(){return device},get brace(){return brace}}
}

// Definiciones independientes de las instancias de Three y del guardado.
const fichasA12={
 taza_teseo:{nombre:'Taza del Teseo',detalle:'Esmalte con el emblema de la nave.',contenidos:[
  {id:'recuerdo.cap07',tipo:'capítulo',titulo:'7 · Ruinas y sombras',url:'https://elpeciodeseawolf.blogspot.com/2025/10/ruinas-y-sombras.html',
   clase:'canonico',fuente:'Blog · cap. 7 «Ruinas y sombras»'}]},
 vaso:{nombre:'Vaso',detalle:'Vaso de la mesa del comedor.'},
 termo:{nombre:'Termo',detalle:'Tapón con cierre. Utilizar alterna entre abierto y cerrado.'},
 consola:{nombre:'Consola del comedor',detalle:'Cubierta inferior · paso del comedor al pasillo.',contenidos:[
  {id:'aventura.predator1',modalidad:'aventura',tipo:'aventura',titulo:'PREDATOR I',url:'p1.html?origen=teseo'},
  {id:'personajes.biblioteca',modalidad:'personajes',tipo:'personajes',titulo:'Mis personajes',url:'../juego_qs/index.html?pantalla=personajes'}]},
 'ep7.carga':{nombre:'Carga del almacén',detalle:'Repuestos, cajas del Vertedero y piezas para la Mecha.'}
}
// Sistema de recuerdos (docs/SISTEMA_RECUERDOS.md): antes de entrar se dice qué es.
// Misma salida y retorno para recuerdos y aventuras; cada modalidad conserva su estado.
// Navegación a otra página del sitio; sustituible en pruebas.
let salirA=url=>location.assign(new URL(url,location.href))
function claseRecuerdo(c){
 if(c.modalidad==='aventura')return 'Aventura experimental · sin efectos oficiales · su progreso se guarda en la propia aventura'
 if(c.modalidad==='personajes')return 'Biblioteca de personajes · crear ficha, aspecto y equipo · solo apariencia, las reglas no cambian'
 if(c.clase==='canonico'&&c.fuente)return 'Acontecimiento canónico · '+c.fuente
 if(c.clase==='alternativo')return 'Experiencia alternativa · tus decisiones no reescriben la historia'
 return 'Clasificación pendiente'
}
const modosA2=['cerrada','abierta','bloqueada','averiada','acceso restringido']
function estadoInteractivo(id,defaults){
 const key='senda.contexto.1.'+id
 const data={...defaults}
 try{
  const saved=JSON.parse(localStorage.getItem(key))
  for(const k in defaults)if(typeof saved?.[k]===typeof defaults[k])data[k]=saved[k]
 }catch{}
 function emitir(accion){
  window.dispatchEvent(new CustomEvent('senda:evento',{detail:{tipo:'interaccion',id,accion,estado:{...data}}}))
 }
 return {data,emitir,cambiar(accion,patch){
  Object.assign(data,patch)
  try{localStorage.setItem(key,JSON.stringify(data))}catch{}
  emitir(accion)
 }}
}
function puertaInteractiva(id,ocupada){
 const s=estadoInteractivo(id,{modo:'cerrada'})
 if(!modosA2.includes(s.data.modo))s.data.modo='cerrada'
 return {get modo(){return s.data.modo},orden(modo,diagnostico=false){
  if(!modosA2.includes(modo))return 'Orden desconocida'
  if(!diagnostico&&(!modosA2.slice(0,2).includes(s.data.modo)||!modosA2.slice(0,2).includes(modo)))return 'Paso denegado · '+s.data.modo
  if(modo!=='abierta'&&ocupada())return 'Umbral ocupado'
  s.cambiar('puerta',{modo})
  return 'Puerta · '+modo
 }}
}
function conectarContexto(api,door,consoleModel){
 const panel=document.createElement('section')
 panel.style.cssText='padding:6px;border-top:1px solid #599;line-height:1.5'
 document.querySelector('#xrbar').prepend(panel)
 const term=estadoInteractivo('comedor.termo',{abierto:false})
 const port=puertaInteractiva('comedor.paso',()=>cerca(.53,.82))
 let focus=null,info='',last=0,progress=0,requested=0,pendiente=null
 function cerca(dx=1.95,dz=1.8){
  const p=head()
  return deck===0&&Math.abs(p.x-door.x)<dx&&Math.abs(p.z-door.z)<dz
 }
 function orden(m,prueba=false){
  info=port.orden(m,prueba)
  render()
 }
 function mostrar(id){
  focus=id;info='';render()
  if(!session)entrada.display(true)
  if(session){contextoXR=true;setMenu(true)}
 }
 function cerrar(){focus=null;info='';pendiente=null;contextoXR=false;render();if(menuOpen)setMenu(false)}
 function choices(){
  if(!focus)return []
  const f=fichasA12[focus]||{nombre:api.nombre?.(focus)||focus,detalle:'Vajilla de la nave.'}
  const say=text=>{info=text;render()}
  const list=[['Examinar',()=>say(f.detalle)]]
  if(focus==='consola'){
   list.push(['Activar · '+(port.modo==='abierta'?'cerrar':'abrir'),()=>orden(port.modo==='abierta'?'cerrada':'abierta')],
    ['Información',()=>say('Cubierta inferior · comedor ↔ pasillo')],
    ['Simular bloqueo',()=>orden('bloqueada',true)],['Simular avería',()=>orden('averiada',true)],
    ['Simular restricción',()=>orden('acceso restringido',true)],['Restablecer',()=>orden('cerrada',true)])
  }else{
   list.push(['Información',()=>say(f.nombre+' · '+(api.active?'en mano':'depositado'))])
   if(focus==='termo')list.push(['Utilizar · '+(term.data.abierto?'cerrar':'abrir'),()=>{
    term.cambiar('utilizar',{abierto:!term.data.abierto});say(term.data.abierto?'Termo abierto':'Termo cerrado')
   }])
   if(!session)list.push([api.active?'Depositar':'Agarrar',()=>{api.toggle(focus);render()}])
  }
  if(pendiente)return [['Entrar · '+pendiente.titulo,()=>entrar(pendiente)],['Cancelar',()=>{pendiente=null;say('')}],['Cerrar panel',cerrar]]
  for(const c of f.contenidos||[])list.push([c.tipo+' '+c.titulo,()=>{pendiente=c;say(claseRecuerdo(c))}])
  return [...list,['Cerrar panel',cerrar]]
 }
 // Entrar en un recuerdo: guardar el punto de retorno y abrir el destino.
 function entrar(c){
  pendiente=null
  const say=text=>{info=text;render()}
  const modalidad=c.modalidad||'recuerdo',aventura=modalidad==='aventura',enSitio=aventura||modalidad==='personajes'
  const evento=accion=>window.dispatchEvent(new CustomEvent('senda:evento',{detail:{tipo:modalidad,id:c.id,accion,clase:aventura?'experimental':c.clase||'pendiente',objeto:focus}}))
  // Recuerdos: web https en otra pestaña. Aventuras: página del propio sitio, misma pestaña.
  const web=c.url&&(enSitio||new URL(c.url,location.href).protocol==='https:')
  if(!web&&!c.texto){evento('ausente');say('Destino no disponible · '+c.titulo);return}
  if(web&&session){say(aventura?'Sal de VR para empezar la aventura':enSitio?'Sal de VR para abrir tus personajes':'Sal de VR para leer en el navegador');return}
  const p=head()
  try{localStorage.setItem('teseo.retorno.1',JSON.stringify({v:1,modalidad,origen:'nave',objeto:focus,[modalidad]:c.id,zona:rooms[index][0],pos:[+p.x.toFixed(2),+p.z.toFixed(2)],rot:+rig.rotation.y.toFixed(3)}))}catch{}
  evento('entrar')
  if(enSitio)salirA(c.url)
  else if(web)window.open(c.url,'_blank','noopener,noreferrer')
  else say(c.texto)
 }
 function title(){return focus==='consola'?'Puerta · '+port.modo:fichasA12[focus]?.nombre||api.nombre?.(focus)||''}
 function render(){
  panel.replaceChildren()
  if(!focus){panel.hidden=true;return}
  panel.hidden=false
  const heading=document.createElement('div')
  heading.textContent=title()+' · '+info
  panel.append(heading)
  for(const [text,fn] of choices()){
   const b=document.createElement('button');b.textContent=text;b.onclick=fn;panel.append(b)
  }
  if(contextoXR)drawMenu()
 }
 function wristRows(){return [[info||title(),()=>{}],...choices()]}
 function target(){
  if(cerca()&&ray.intersectObjects([door.leaf.parent,consoleModel].filter(Boolean),true).length)return ()=>mostrar('consola')
  if(session){
   const item=api.pick(ray)
   if(item)return ()=>mostrar(item.id)
  }
 }
 function update(time){
  if(port.modo!=='abierta'&&cerca(.43,.75)&&progress>.85)orden('abierta',true)
  const dt=Math.max(0,Math.min(.1,(time-last)/1000));last=time
  let opening=port.modo==='abierta'
  if(opening&&!habitat.prepared){
   habitat.prepare()
   requested ||= time
   if(time-requested<4500)opening=false
   else if(!door.userDataFallback){
    door.userDataFallback=true
    info='Paso disponible con equipamiento básico';render()
   }
  }else requested=0
  progress=T.MathUtils.clamp(progress+(opening?1:-1)*dt*1.6,0,1)
  door.leaf.position.x=progress*1.08
  door.leaf.visible=progress<1
  door.open=Number(progress>.96)
  if(focus==='consola'&&!cerca()||focus&&focus!=='consola'&&!api.reachable(focus))cerrar()
  button.hidden=!cerca()
 }
 const button=document.createElement('button')
 button.textContent='Consola · paso';button.onclick=()=>mostrar('consola')
 document.querySelector('#xrbar').append(button)
 const shortcut=document.createElement('button')
 shortcut.textContent='Ir a consola'
 shortcut.onclick=()=>{
  if(session)return
  visit(rooms.findIndex(a=>a[0]==='com'));rig.rotation.set(0,0,0);move(4.85,3.65)
  rig.updateMatrixWorld(true);cam.lookAt(6,1,3.15);mostrar('consola')
 }
 button.after(shortcut)
 // Volver de un recuerdo al mismo lugar, con la ficha del objeto delante.
 if(new URLSearchParams(location.search).get('zona')==='retorno'&&!session){
  try{
   const v=JSON.parse(localStorage.getItem('teseo.retorno.1'))
   const i=rooms.findIndex(a=>a[0]===v?.zona)
   if(i>=0){visit(i);move(v.pos[0],v.pos[1]);rig.rotation.set(0,v.rot,0);rig.updateMatrixWorld(true);if(fichasA12[v.objeto])mostrar(v.objeto)}
  }catch{}
 }
 if(new URLSearchParams(location.search).get('zona')==='comedor'&&!session){
  visit(rooms.findIndex(a=>a[0]==='com'));rig.rotation.set(0,0,0);move(5.04,5.97)
  rig.updateMatrixWorld(true);cam.lookAt(2.4,1,2.55)
 }
 api.onSelect=i=>{if(i&&!session)mostrar(i.id);else if(focus)cerrar()}
 api.refresh=render
 door.contextual=true
 render();update(performance.now())
 return {target,update,wristRows,mostrar,port,door,orden,api,fichas:fichasA12,foco:()=>focus,salir(f){salirA=f}}
}

// A1. Coordenadas en metros. Las instancias registradas conservan el pivote inferior.
function objetosA1(zone,bounds,surfaces){
 const items=[],fixed=[],hands=[leftHand,otherHand],canvas=r.domElement
 const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0))
 const [xmin,xmax,zmin,zmax,ceiling]=bounds
 const key=(window.SENDA_CLAVE||String)('senda.a1.1.'+zone)
 let active=null,owner=null,selected=null
 // Fisicas compartidas (teseo/fisica.js): cuando la zona esta lista, ella decide apoyos, choques y caidas.
 const fis=()=>{const z=window.SENDA_FISICA?.ZONAS.get(zone);return z?.estado===2?z:null}
 const grip={rel:new T.Quaternion(),q:new T.Quaternion(),p:new T.Vector3(),v:new T.Vector3(),t:0},upright=new T.Euler()
 const label=document.createElement('output')
 const store=document.createElement('button')
 store.textContent='Guardar en su sitio'
 store.hidden=true
 document.querySelector(lab?'aside':'#xrbar').append(label,store)
 const ring=new T.Mesh(new T.RingGeometry(.08,.088,32),new T.MeshBasicMaterial({color:0x5effcd,side:T.DoubleSide}))
 scene.add(ring);ring.rotation.x=-Math.PI/2;ring.visible=false
 const inside=(p,d=0)=>Number.isFinite(p.x+p.y+p.z)&&p.x>=xmin+d&&p.x<=xmax-d&&p.z>=zmin+d&&p.z<=zmax-d&&p.y>=-.2&&p.y<=ceiling
 function support(p,d,drop){
  let y=0
  for(const [a,b,c,e,h] of surfaces)
   if(p.x>a-d&&p.x<b+d&&p.z>c-d&&p.z<e+d){
    if(drop&&(p.x<a+d||p.x>b-d||p.z<c+d||p.z>e-d))return null
    y=Math.max(y,h)
   }
  return y
 }
 function persist(){
  if(fis())return
  try{localStorage.setItem(key,JSON.stringify(Object.fromEntries(items.map(i=>[i.id,i.object.position.toArray()]))))}
  catch{label.textContent='Sin guardado local'}
 }
 function place(i,p,drop){
  const {radius:d,height:h,object}=i,z=fis()
  if(z){if(z.enMano?.o!==object)return false;z.llevar(p);return true}
  if(!inside(p,d))return false
  const y=support(p,d,drop)
  if(y===null)return false
  const base=drop?y:Math.min(ceiling-h,Math.max(y,p.y))
  for(const b of fixed)if(base<b.max.y&&base+h>b.min.y&&p.x>b.min.x-d&&p.x<b.max.x+d&&p.z>b.min.z-d&&p.z<b.max.z+d)return false
  for(const j of items)if(j!==i){
   const q=j.object.position
   if(Math.hypot(p.x-q.x,p.z-q.z)<d+j.radius&&base<q.y+j.height&&base+h>q.y)return false
   // Reservar el hueco de retorno de cada objeto.
   if(Math.hypot(p.x-j.home.x,p.z-j.home.z)<d+j.radius)return false
  }
  object.position.set(p.x,base,p.z)
  return true
 }
 function selectItem(i){
  selected=i;store.hidden=!i
  label.textContent=i?' · '+i.text+' ':''
  api.onSelect?.(i)
 }
 function clear(a,b){
  if(!inside(a)||!inside(b))return false
  const line=new T.Line3(a,b)
  const probe=new T.Ray(a,b.clone().sub(a).normalize())
  if(!fis())for(const box of fixed){
   const hit=probe.intersectBox(box,new T.Vector3())
   if(hit&&a.distanceTo(hit)<line.distance()-.005)return false
  }
  for(const [x,X,z,Z,y] of surfaces){
   const box=new T.Box3(new T.Vector3(x,0,z),new T.Vector3(X,y-.002,Z))
   const hit=probe.intersectBox(box,new T.Vector3())
   if(hit&&a.distanceTo(hit)<line.distance()-.005)return false
  }
  return true
 }
 function take(i,who,p){
  if(!i||active||menuOpen||!inside(head())||head().distanceTo(i.object.position)>2.35||
     p.distanceTo(i.object.position)>.235)return false
  const center=i.object.position.clone();center.y+=i.height/2
  if(!clear(head(),center)||!clear(p,center))return false
  const z=fis()
  if(z){
   if(!z.coger(i.object))return false
   if(who.isObject3D){
    upright.setFromQuaternion(i.object.quaternion,'YXZ');upright.x=upright.z=0
    grip.rel.copy(who.getWorldQuaternion(grip.q)).invert().multiply(new T.Quaternion().setFromEuler(upright))
    grip.v.set(0,0,0);grip.t=0
   }
  }
  active=i;owner=who;selectItem(i)
  notify(i,'agarrar')
  return true
 }
 function release(who,recover=false){
  if(!active||owner!==who)return false
  if(fis()){
   const i=active,launch=!recover&&who.isObject3D&&grip.v.length()>.5
   active=owner=null
   fis().soltar(launch?grip.v:undefined)
   api.refresh?.();return true
  }
  if(recover||!place(active,active.object.position,true))active.object.position.copy(active.home)
  const i=active
  active=owner=null;persist();notify(i,recover?'recuperar':'depositar');api.refresh?.();return true
 }
 function notify(i,accion){
  window.dispatchEvent(new CustomEvent('senda:evento',{detail:{tipo:'interaccion',id:zone+'.'+i.id,accion,posicion:i.object.position.toArray()}}))
 }
 function reset(){
  active=owner=null
  if(fis())fis().devolver()
  else for(const i of items)i.object.position.copy(i.home)
  selectItem(null);persist()
 }
 store.onclick=()=>{if(selected&&!active){if(fis())return fis().devolver(selected.object);selected.object.position.copy(selected.home);persist()}}
 function register(object,config){
  const i={id:object.name,text:object.name,home:object.position.clone(),...config,object}
  items.push(i)
  return i
 }
 function restore(){
  if(window.SENDA_FISICA&&zone==='comedor')return
  try{
   const data=JSON.parse(localStorage.getItem(key))
   for(const i of items){
    const a=data?.[i.id]
    if(Array.isArray(a)&&a.length===3&&a.every(Number.isFinite))place(i,new T.Vector3(...a),true)
   }
  }catch{}
 }
 function nearest(p){
  let best=null,dist=.235
  for(const i of items){
   const d=i.object.position.distanceTo(p)
   if(d<dist){dist=d;best=i}
  }
  return best
 }
 for(const [n,g] of hands.entries()){
  const source=r.xr.getController(n)
  source.addEventListener('squeezestart',()=>{
   if(!session||!g.visible||ruta.boarding.perfil!=='exploracion')return
   const p=g.getWorldPosition(new T.Vector3())
   if(inside(p))take(nearest(p),g,p)
  })
  source.addEventListener('squeezeend',()=>release(g))
  source.addEventListener('disconnected',()=>release(g,true))
 }
 function recover(){release(owner,true)}
 r.xr.addEventListener('sessionend',recover)
 window.addEventListener('blur',recover)
 window.addEventListener('keydown',e=>{if(e.code==='KeyR')reset()})
 function project(e){
  const b=canvas.getBoundingClientRect()
  ray.setFromCamera({x:2*(e.clientX-b.left)/b.width-1,y:1-2*(e.clientY-b.top)/b.height},cam)
 }
 canvas.addEventListener('pointerdown',e=>{
  if(owner==='carry'){release(owner);e.stopImmediatePropagation();return}
  if(fis())return // raton y dedo: SENDA_FISICA.manos
  if(ruta.boarding.perfil!=='exploracion'||session||!e.isPrimary||e.button!==0||active||!inside(head()))return
  project(e)
  const hit=ray.intersectObjects(items.map(i=>i.object),true)[0]
  if(!hit){selectItem(null);return}
  const i=items.find(i=>i.object.getObjectById(hit.object.id))
  if(take(i,e.pointerId,i.object.position)){
   plane.constant=-i.object.position.y
   e.stopImmediatePropagation();canvas.setPointerCapture(e.pointerId)
  }
 },true)
 canvas.addEventListener('pointermove',e=>{
  if(owner!==e.pointerId&&owner!=='carry')return
  project(e)
  const p=ray.ray.intersectPlane(plane,new T.Vector3())
  if(p&&head().distanceTo(p)<2.35){p.y+=.12;place(active,p,false)}
  e.stopImmediatePropagation()
 },true)
 for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
  if(release(e.pointerId,event!=='pointerup'))e.stopImmediatePropagation()
 },true)
 let known=0,clock=0
 function physics(now){
  const z=window.SENDA_FISICA?.ZONAS.get(zone);if(!z)return
  if(session)z.tic&&SENDA_FISICA.tic(Math.min(.1,Math.max(0,(now-clock)/1000)))
  clock=now
  if(z.estado===2&&known!==z.lista.length){
   known=z.lista.length
   for(const i of z.lista)if(!items.some(j=>j.object===i.o))register(i.o,{id:i.id,text:i.texto,home:i.casa.p,radius:Math.max(i.s.x,i.s.z)/2,height:i.s.y})
  }
 }
 function update(){
  const now=performance.now(),step=Math.max(.001,(now-clock)/1000)
  physics(now)
  if(active&&(!inside(head())||menuOpen||head().distanceTo(active.object.position)>2.5))recover()
  if(active&&typeof owner!=='number'&&owner!=='carry'){
   const p=owner.localToWorld(new T.Vector3(-.05,-.05,-.035))
   if(!owner.visible||!inside(p))recover()
   else if(fis()){
    // La velocidad de la mano, suavizada: es la que hereda el objeto al soltarlo.
    if(grip.t)grip.v.lerp(p.clone().sub(grip.p).divideScalar(step),Math.min(1,step*22))
    grip.p.copy(p);grip.t=now
    fis().llevar(p,owner.getWorldQuaternion(grip.q).multiply(grip.rel))
   }else place(active,p,false)
  }
  let focus=active
  if(!focus&&session)for(const g of hands)if(g.visible){
   focus=nearest(g.getWorldPosition(new T.Vector3()))
   if(focus)break
  }
  ring.visible=!!focus
  if(focus){ring.position.copy(focus.object.position);ring.position.y+=.004}
 }
 function reachable(id){
  const i=items.find(i=>i.id===id)
  return i&&inside(head())&&head().distanceTo(i.object.position)<2.35
 }
 function pick(ray){
  const h=ray.intersectObjects(items.map(i=>i.object),true)[0]
  return h&&items.find(i=>i.object.getObjectById(h.object.id)&&reachable(i.id)&&clear(head(),h.point))
 }
 function toggle(id){
  if(owner==='carry')return release(owner)
  const i=items.find(i=>i.id===id)
  if(i&&take(i,'carry',i.object.position))plane.constant=-i.object.position.y
 }
 function follow(){
  if(owner!=='carry')return
  const p=head().addScaledVector(cam.getWorldDirection(new T.Vector3()),1.2)
  place(active,p,false)
 }
 if(window.SENDA_FISICA&&zone==='comedor'){
  SENDA_FISICA.quien=()=>{const p=head();return [p.x,p.z,deck]}
  r.xr.addEventListener('sessionstart',()=>SENDA_FISICA.externo(true))
  r.xr.addEventListener('sessionend',()=>SENDA_FISICA.externo(false))
 }
 const api={nombre:id=>items.find(i=>i.id===id)?.text,register,restore,update,reset,reachable,pick,toggle,follow,cancelCarry:()=>release('carry',true),get active(){return active},block:o=>fixed.push(new T.Box3().setFromObject(o))}
 if(new URLSearchParams(location.search).has('test'))
  window.testA1={items,take,release,place,reset,head,cam,rig,nearest,update,hands,clear,get active(){return active}}
 return api
}
function manipulable(object,config){
 const api=objetosA1('lab',[-2.5,2.5,-1.52,1.52,2.66],config.surfaces)
 api.register(object,{...config,id:'taza_teseo',text:'Taza del Teseo · esmalte con emblema'})
 api.restore()
 return api
}
function iniciarComedor(objects){
 const api=objetosA1('comedor',[.1,5.9,.1,7.2,2.66],[
  [1.6,4,2.7,4.6,.78],[1.6,4,2.15,2.5,.45],[1.6,4,4.8,5.15,.45]])
 const specs={taza_teseo:[.078,.11,'Taza del Teseo · emblema de la nave'],
  vaso:[.046,.12,'Vaso del comedor'],termo:[.053,.285,'Termo del comedor']}
 for(const object of objects){
  if(!object)continue
  if(!Object.hasOwn(specs,object.name)){api.block(object);continue}
  const [radius,height,text]=specs[object.name]
  api.register(object,{radius,height,text})
 }
 api.restore()
 const mesa=document.createElement('button')
 mesa.textContent='Mesa · A1'
 mesa.onclick=()=>{
  if(session)return
  visit(rooms.findIndex(a=>a[0]==='com'))
  rig.rotation.set(0,0,0)
  move(1,3)
  rig.updateMatrixWorld(true)
  cam.lookAt(2,.8,3)
 }
 document.querySelector('#xrbar').append(mesa)
 return api
}

const T=THREE,{ren:r,scene,cam,ROOMS,FL,free,doorObjs,lights,inStair}=window.ship
// Meshopt (paso 2): personajes y catalogos van comprimidos; todo GLTFLoader del recorrido espera al decodificador
{
 const dec=import('./vendor/meshopt_decoder.module.js').then(m=>m.MeshoptDecoder.ready.then(()=>m.MeshoptDecoder)).catch(()=>null)
 const L=T.GLTFLoader.prototype,load=L.load
 L.load=function(...a){
  if(this.meshoptDecoder)return load.apply(this,a)
  dec.then(d=>{if(d&&!this.meshoptDecoder)this.setMeshoptDecoder(d);load.apply(this,a)})
 }
}
const btn=document.querySelector('#xrbar button'),msg=document.querySelector('#xrbar span'),failures=[]
const rig=new T.Group()
scene.add(rig)
rig.add(cam)
r.xr.enabled=true
r.xr.setFramebufferScaleFactor(.75)
r.setPixelRatio(1)
cam.far=45
cam.updateProjectionMatrix()
const resize=()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
const mixer=null,light=()=>{}
let active=true,deck=0,index=0,held=false
function dispose(root){
 root.traverse(o=>{o.geometry?.dispose();for(const m of [].concat(o.material||[])){
 for(const t of Object.values(m))if(t?.isTexture)t.dispose()
 m.dispose()
 }})
}
const rooms=[...ROOMS,['han',14,'Hangar',0,18,1.6,30,7.3]]
rooms.push(['cab',0,'Cabina de Juanda · visita',0])
const menu=document.querySelector('#rooms')
rooms.forEach(a=>menu.add(new Option(a[2])))
function reset(){
 deck=0
 rig.position.set(0,0,0)
 rig.rotation.set(0,0,0)
 cam.position.set(0,1.74,0)
 cam.rotation.set(-.12,0,0,'YXZ')
 visit(index)
}

// El seguimiento físico también desplaza la cámara entre teletransportes.
const safe=new T.Vector3()
let anchor=false, firstPose=true
const originalMove=move, originalNavigate=navigate, originalHit=hit
move=function(x,z){
 originalMove(x,z)
 safe.set(x,deck,z)
 anchor=true
}
function clearPath(a,b){
 if(ruta.boarding.station)return ruta.boarding.station.valid(b.x,b.z)
 const length=Math.hypot(b.x-a.x,b.z-a.z)
 if(!Number.isFinite(length)||length>8)return false
 const steps=Math.max(1,Math.ceil(length/.045))
 const level=rooms[index][3]
 for(let i=1;i<=steps;i++){
  const x=a.x+(b.x-a.x)*i/steps,z=a.z+(b.z-a.z)*i/steps
  if(level===0&&habitat?.perch&&Math.abs(x-4.35)<.39&&Math.abs(z-1.02)<.32)return false
  if(level===0&&habitat?.profile>=0&&habitat.robot&&Math.hypot(x-habitat.robot.position.x,z-habitat.robot.position.z)<.44)return false
  if(level===0&&Math.abs(x-5.68)<.45&&Math.abs(z-2.77)<.5)return false
  if(inStair(x,z)){
   if(length>.48||a.z<.3||a.z>.9||a.x<20&&level===0||a.x>26&&level===1)return false
   continue
  }
  if(inStair(a.x,a.z)&&(x>=20&&x<=26||length>.48))return false
  if(!free(x,z,x>26&&inStair(a.x,a.z)?0:x<20&&inStair(a.x,a.z)?1:level))return false
  if(doorObjs.some(d=>d.lvl===level&&!d.open&&Math.hypot(x-d.x,z-d.z)<.34))return false
 }
 return true
}
hit=function(){
 const result=originalHit()
 return result&&clearPath(head(),point)?result:undefined
}
r.xr.addEventListener('sessionstart',()=>{firstPose=true})
navigate=function(){
 if(r.xr.isPresenting&&anchor&&rooms[index][0]!=='cab'){
  if(firstPose){
   originalMove(safe.x,safe.z)
   firstPose=false
  }else{
   const p=head()
   if(clearPath(safe,p))safe.copy(p)
   else originalMove(safe.x,safe.z)
  }
  rig.updateMatrixWorld(true)
 }
 originalNavigate()
}

const ray=new T.Raycaster(), point=new T.Vector3(), axis=new T.Vector3(0,1,0)
function head(){
 return cam.getWorldPosition(new T.Vector3())
}
function move(x,z){
 const p=head()
 rig.position.x+=x-p.x
 rig.position.z+=z-p.z
}
function turn(sign){
 const angle=sign*Number(document.querySelector("#comfort").value)*Math.PI/180
 const p=head()
 rig.rotateY(angle)
 rig.updateMatrixWorld(true)
 // En XR la cámara estéreo se actualiza al renderizar. Girar el origen alrededor de la cabeza.
 rig.position.sub(p).applyAxisAngle(axis,angle).add(p)
}
function visit(i){
 const chosen=(i+rooms.length)%rooms.length
 const [, ,name,l,a,b,c,d]=rooms[chosen]
 if(rooms[chosen][0]==='cab'){
 const eye=window.ship.MECHEYE.getWorldPosition(new T.Vector3())
 index=menu.selectedIndex=chosen
 rig.position.y+=eye.y-1.74-deck
 deck=eye.y-1.74
 rig.rotation.y=Math.PI/2
 cam.rotation.y=0
 move(eye.x,eye.z)
 rig.updateMatrixWorld(true)
 return
}
let best=Infinity,dest
 for(let x=a+.35;x<c-.3;x+=.22)for(let z=b+.35;z<d-.3;z+=.22){
 const cost=Math.hypot(x-(a+c)/2,z-(b+d)/2)
 if(cost<best&&!inStair(x,z)&&free(x,z,l)){best=cost;dest=[x,z]}
 }
 if(!dest){msg.textContent='Sin espacio libre en '+name;menu.selectedIndex=index;return}
 index=menu.selectedIndex=chosen
 rig.position.y+=FL[l]-deck
 deck=FL[l]
 move(...dest)
 rig.updateMatrixWorld(true)
}
menu.onchange=()=>visit(menu.selectedIndex)
function hit(){
 if(rooms[index][0]==='cab')return
 const dir=ray.ray.direction
 if(dir.y>-.06)return
 const distance=(deck-ray.ray.origin.y)/dir.y
 if(distance<0||distance>6)return
 ray.ray.at(distance,point)
 const start=head()
 for(let n=1;n<=40;n++){
 const x=start.x+(point.x-start.x)*n/40,z=start.z+(point.z-start.z)*n/40
 if(inStair(x,z)||!free(x,z,rooms[index][3]))return
 }
 return 'floor'
}
const plate=new T.TextureLoader().load('img/tex/metal_plate_nor.jpg')
plate.wrapS=plate.wrapT=T.RepeatWrapping
plate.repeat.set(2,2)
const metal=window.ship.M
metal.wallW.normalMap=plate
metal.wallW.normalScale.set(.38,.38)
metal.wall.normalScale.set(.65,.65)
metal.floor.normalScale.set(.55,.55)
const fill=new T.PointLight(0x86caff,.46,4)
rig.add(fill)
fill.position.set(.5,2.1,.4)
let last=new T.Vector3(100,100,100)
function navigate(){
 let step=0
 if(session)for(const src of session.inputSources){
 const b=src.gamepad?.buttons
 if(src.handedness==='right'&&b?.[5]?.pressed)step=1
 if(src.handedness==='left'&&b?.[4]?.pressed)step=-1
 if(src.handedness==="left"&&b?.[5]?.pressed)step=2
 }
 if(step&&!held&&!menuOpen){
 if(step===2)changeDeck()
 else visit(index+step)
}
 held=!!step
 const p=head()
 if(last.distanceToSquared(p)<.04)return
 last.copy(p)
 doorObjs.forEach(d=>{
 if(d.contextual)return
 const open=d.lvl===rooms[index][3]&&Math.hypot(p.x-d.x,p.z-d.z)<1.9
 d.open=Number(open)
 d.leaf.visible=!open
 })
 const score=v=>v.position.distanceToSquared(p)+(p.x<18&&Math.abs(v.position.y-p.y)>2?80:0)
 lights.sort((a,b)=>score(a)-score(b))
 lights.forEach((v,i)=>v.visible=i<3)
}
reset()

const links=[]
function stair(id,x,z,title,to,spots){
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=128
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#10212b';ctx.fillRect(0,0,512,128)
 ctx.strokeStyle='#ffbe68';ctx.lineWidth=10;ctx.strokeRect(0,0,512,128)
 ctx.fillStyle='#ffe2ad';ctx.font='bold 49px sans-serif';ctx.textAlign='center'
 ctx.fillText(title,256,82)
 const sign=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas)}))
 sign.scale.set(.86,.215,1)
 sign.position.set(x,FL[rooms.find(a=>a[0]===id)[3]]+1.08,z)
 scene.add(sign)
 links.push({id,to,spots,sign})
}
const ladder=[[2.8,6],[2.6,5.6],[3,5.4],[2.2,6.2],[2.4,5]]
stair('mando',3.48,6.55,'↓ COMEDOR','com',ladder)
stair('com',3.55,6.65,'↑ MANDO','mando',ladder)
stair('pasU',19.95,.74,'↓ HANGAR','han',[[26.55,.7],[26.8,1],[26.4,1.7],[26.2,2]])
stair('han',26.05,.74,'↑ PASARELA','pasU',[[19.45,.75],[19.4,1.35],[19.4,2.4]])
function showLinks(){
 const p=head()
 for(const {id,sign} of links){
 const near=id==='pasU'?p.x>17.85&&p.x<20.25:id==='han'?p.x>25.4&&p.x<30:p.x<4.2
 sign.visible=near&&rooms[index][0]!=='cab'&&FL[rooms.find(a=>a[0]===id)[3]]===deck&&p.distanceTo(sign.position)<4.4
 }
}
function climb(link){
 const dest=rooms.findIndex(a=>a[0]===link.to),level=rooms[dest][3]
 const spot=link.spots.find(([x,z])=>free(x,z,level)&&!inStair(x,z))
 if(!spot)return visit(dest)
 index=menu.selectedIndex=dest
 rig.position.y+=FL[level]-deck
 deck=FL[level]
 move(...spot)
 rig.updateMatrixWorld(true)
 showLinks()
}
const previousHit=hit
hit=function(){
 ray.camera=cam
 const action=ruta.aim()||bancoA6?.aim()||contexto?.target();if(action)return action
 for(const link of links){
 if(link.sign.visible&&ray.intersectObject(link.sign).length)return link
 }
 return previousHit()
}


function select(target){
 if(typeof target==="function")return target()
 if(target==="floor"&&!tele.checked)return
 if(target?.spots)return climb(target)
 if(target==='light')light()
 if(target==='floor')move(point.x,point.z)
}
const controllers=[0,1].map(i=>{
 const c=r.xr.getController(i)
 rig.add(c)
 const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,0,-1)]),new T.LineBasicMaterial({color:0x72efff}))
 c.add(line)
 const ring=new T.Mesh(new T.RingGeometry(.105,.13,24),new T.MeshBasicMaterial({color:0x72efff,side:T.DoubleSide}))
 ring.rotation.x=-Math.PI/2
 ring.visible=false
 scene.add(ring)
 function aim(){
 ray.ray.origin.setFromMatrixPosition(c.matrixWorld)
 ray.ray.direction.set(0,0,-1).transformDirection(c.matrixWorld)
 return wristHit()||hit()
 }
 c.addEventListener('select',()=>{if(ruta.boarding.perfil==='exploracion')select(aim())})
 c.addEventListener('connected',e=>c.userData.side=e.data.handedness)
 return ()=>{
 const dest=session&&c.visible&&aim()
 ring.visible=tele.checked&&dest==='floor'
 if(ring.visible)ring.position.copy(point).setY(deck+.008)
 line.material.color.setHex(dest?.spots?0xffbe68:0x72efff)
 line.scale.z=dest?.spots?ray.ray.origin.distanceTo(dest.sign.position):ring.visible?ray.ray.origin.distanceTo(point):.45
 }
})
let session,latched=false,calibrate=false,buttonHeld=false
const heightSelect=document.querySelector('#height')
function adjustHeight(frame){
 if(!session||!frame||frame.session!==session)return
 const pressed=Array.from(session.inputSources).some(src=>
   src.handedness==='right'&&src.gamepad?.mapping==='xr-standard'&&src.gamepad.buttons[4]?.pressed)
 if(pressed&&!buttonHeld)calibrate=true
 buttonHeld=pressed
 if(!calibrate)return
 const pose=frame.getViewerPose(r.xr.getReferenceSpace())
 if(!pose)return
 const y=pose.transform.position.y
 const target=Number(heightSelect.value)
 rig.position.y=deck+(target?target-y:0)
 rig.updateMatrixWorld(true)
 calibrate=false
 msg.textContent='Altura inicial del visor '+y.toFixed(2)+' m'
}
function inputs(){
 controllers.forEach(update=>update())
 if(!session)return

}
let start
r.domElement.onpointerdown=e=>{if(!session&&(ruta.boarding.station||ruta.boarding.perfil==="exploracion")){start=[e.clientX,e.clientY,cam.rotation.y,cam.rotation.x];r.domElement.setPointerCapture(e.pointerId)}}
r.domElement.onpointermove=e=>{
 if(start&&!session){
 cam.rotation.y=start[2]+(start[0]-e.clientX)*.004*entrada.gain("X")
 cam.rotation.x=T.MathUtils.clamp(start[3]+(start[1]-e.clientY)*.004*entrada.gain("Y"),-1.48,1.48)
 }}
r.domElement.onpointerup=e=>{
 if(!ruta.boarding.station&&start&&!session&&Math.hypot(start[0]-e.clientX,start[1]-e.clientY)<5){
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},cam)
 select(hit())
 }
 start=null
}
window.onkeydown=e=>{if(!session)({q:()=>turn(1),e:()=>turn(-1),l:light})[e.key.toLowerCase()]?.()}
async function detect(){
 try{
 const ok=await navigator.xr?.isSessionSupported('immersive-vr')
 btn.disabled=!ok
 if(!failures.length)msg.textContent=ok?'VR disponible':'Vista de escritorio · VR no disponible'
 }catch{msg.textContent='No se pudo consultar WebXR'}
}
detect()
btn.onclick=async()=>{
 if(session)return session.end()
 btn.disabled=true
 try{
 session=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']})
 session.addEventListener('end',()=>{
 // al salir de VR: donde estabas y mirando adonde mirabas (sin alabeo, cabeceo acotado), a la altura de escritorio
 const p=head(),q=new T.Euler().setFromQuaternion(cam.getWorldQuaternion(new T.Quaternion()),'YXZ'),d0=deck
 session=null
 reset()
 cam.matrixAutoUpdate=true
 if(Math.abs(deck-d0)<.05&&!inStair(p.x,p.z)&&free(p.x,p.z,rooms[index][3]))move(p.x,p.z)
 cam.rotation.set(T.MathUtils.clamp(q.x,-.6,.6),q.y-rig.rotation.y,0,'YXZ')
 latched=false
 btn.textContent='Entrar en VR'
 btn.disabled=false
 requestAnimationFrame(resize)
 },{once:true})
 reset()
 cam.position.setScalar(0)
 cam.rotation.set(0,0,0)
 calibrate=true
 buttonHeld=false
 await r.xr.setSession(session)
 btn.textContent='Salir de VR'
 }catch(e){
 await session?.end().catch(()=>{})
 msg.textContent='VR · '+e.name
 }finally{btn.disabled=false}
}
function changeDeck(){
 if(ruta.boarding.perfil!=='exploracion')return
 showLinks()
 const nearby=links.find(link=>link.sign.visible)
 if(nearby)return climb(nearby)
 visit(rooms.findIndex(a=>a[0]===(rooms[index][3]?'pasL':'pasU')))
}
document.querySelector('#deck').onclick=changeDeck
r.domElement.onpointercancel=()=>{start=null}
window.addEventListener('keydown',e=>{
 if(session||e.repeat||e.target.matches('select,input'))return
 if(e.code==='KeyC')changeDeck()
 if(e.code==='KeyM')toggleStats()
})
const out=document.querySelector('#report'),button=document.querySelector('#stats')
const chart=document.createElement('canvas')
chart.width=768;chart.height=112
const pen=chart.getContext('2d'),texture=new T.CanvasTexture(chart)
const hud=new T.Mesh(new T.PlaneGeometry(.76,.111),new T.MeshBasicMaterial({map:texture,depthTest:false,depthWrite:false}))
hud.renderOrder=9999
hud.position.set(0,-.29,-1.15)
cam.add(hud)
hud.visible=false
let enabled=false,prev=0,frames=[]
function toggleStats(){
 enabled=!enabled
 button.textContent=enabled?'Ocultar métricas':'Métricas'
 prev=0;frames=[];out.textContent=''
 hud.visible=false
}
button.onclick=toggleStats
for(const event of ['sessionstart','sessionend'])r.xr.addEventListener(event,()=>{prev=0;frames=[];hud.visible=false})
function sample(time){
 if(!enabled)return
 if(prev&&time>prev)frames.push(time-prev)
 prev=time
 if(frames.length<2||frames.reduce((a,b)=>a+b,0)<1000)return
 const ms=frames.reduce((a,b)=>a+b,0)/frames.length
 const p95=frames.sort((a,b)=>a-b)[Math.ceil(.95*frames.length)-1]
 frames=[]
 const {render,memory}=r.info
 const lines=[(1000/ms).toFixed(1)+' FPS   '+ms.toFixed(1)+' ms   p95 '+p95.toFixed(1)+' ms',
 render.calls+' llamadas · '+render.triangles+' tris · '+memory.textures+' tex · '+memory.geometries+' geo']
 out.textContent=lines.join(' · ')
 pen.fillStyle='#061521';pen.fillRect(0,0,768,112)
 pen.fillStyle='#9af5de';pen.font='25px monospace'
 lines.forEach((s,i)=>pen.fillText(s,15,40+i*46,738))
 texture.needsUpdate=true
 hud.visible=r.xr.isPresenting
}
if(location.search==='?prueba'){
 toggleStats()
 window.addEventListener('load',()=>{
 const results=[]
 for(const link of links){
 visit(rooms.findIndex(a=>a[0]===link.id))
 const v=link.sign.position
 move(v.x+(link.id==='han'?1:-1),v.z)
 rig.updateMatrixWorld(true)
 showLinks()
 link.sign.updateMatrixWorld()
 ray.set(head(),v.clone().sub(head()).normalize())
 const target=hit()
 const before=head().y
 select(target)
 results.push([link.to,target===link,rooms[index][0]===link.to,free(head().x,head().z,rooms[index][3]),Math.abs(Math.abs(head().y-before)-2.9)<.001])
 }
 console.log('ESCALERAS '+JSON.stringify(results))
 reset()
 })
}

const lab=false
const $=id=>document.getElementById(id)
const comfort=$('comfort'),tele=$('tele')
comfort.add(new Option('Continuo','-1'))
const config='senda.piloto.1'
try{
 const saved=JSON.parse(localStorage.getItem(config))
 if(saved){
 comfort.value=saved.turn
 heightSelect.value=saved.height
 tele.checked=saved.tele
 }
}catch{}
function save(){
 try{localStorage.setItem(config,JSON.stringify({turn:comfort.value,height:heightSelect.value,tele:tele.checked}))}catch{}
 calibrate=true
 drawMenu()
}
for(const el of [comfort,tele,heightSelect])el.addEventListener('change',save)
function cycle(el){el.selectedIndex=(el.selectedIndex+1)%el.options.length;save()}
const leftHand=r.xr.getControllerGrip(0),otherHand=r.xr.getControllerGrip(1)
for(const hand of [leftHand,otherHand]){
 rig.add(hand)
 hand.addEventListener('connected',e=>hand.userData.side=e.data.handedness)
}
const pad=document.createElement('canvas')
pad.width=512;pad.height=768
const ink=pad.getContext('2d'),textureMenu=new T.CanvasTexture(pad)
const wrist=new T.Mesh(new T.PlaneGeometry(.31,.465),new T.MeshBasicMaterial({map:textureMenu,side:T.DoubleSide,depthTest:false,depthWrite:false}))
wrist.renderOrder=9998
scene.add(wrist)
wrist.visible=false
let menuOpen=false,pressed=false,before=0,mapOpen=false
let contextoXR=false,bancoXR=false,audioMenu=false,extraMenu=false
function actions(){
 if(ruta.boarding.station&&!audioMenu)return ruta.boarding.rows()
 if(contextoXR)return contexto.wristRows()
 if(bancoXR)return bancoA6.filas()
 if(audioMenu)return audioA5.rows()
 if(extraMenu)return [['Audio',()=>{audioA5.start();audioMenu=true}],[habitat.follow.textContent,()=>habitat.follow.click()],['Métricas',()=>$('stats').click()],['Volver',()=>{extraMenu=false}]]
 return [
 ['Giro · '+comfort.selectedOptions[0].text,()=>cycle(comfort)],
 [heightSelect.value==='0'?'De pie · real':'Sentado · '+heightSelect.value+' m',()=>cycle(heightSelect)],
 ['Salto · '+(tele.checked?'sí':'no'),()=>{tele.checked=!tele.checked;save()}],
 ...(lab?['mode','env','clip'].map(id=>[$(id).textContent,()=>$(id).click()]):[
 ['Mapa · '+rooms[index][2],()=>{mapOpen=true}],
 ['Cambiar cubierta',changeDeck],
 ['Luz · '+$('ambiente').selectedOptions[0].text,()=>{const el=$('ambiente');el.selectedIndex=(el.selectedIndex+1)%5;el.onchange()}]]),
 ['Audio · Luis · métricas',()=>{extraMenu=true}],
 ['Cerrar menú',()=>setMenu(false)],
 ['Salir de VR',()=>session?.end()]
 ]
}
function drawMenu(){
 ink.fillStyle='#102330';ink.fillRect(0,0,512,768)
 ink.font='bold 30px sans-serif'
 if(mapOpen){
  if(ruta.boarding.station)return ruta.boarding.station.map()
  const p=head()
  ink.fillStyle='#ffcb86'
  ink.fillText(deck?'Cubierta superior':'Cubierta inferior',20,48)
  ink.strokeStyle='#9af5e2'
  for(const [,n,,l,x,z,u,v] of rooms){
   if(FL[l]!==deck||x===undefined)continue
   ink.strokeRect(26+z*60,78+x*18,(v-z)*60,(u-x)*18)
   if(n)ink.fillText(String(n),28+z*60,108+x*18)
  }
  ink.fillStyle='#ff775a';ink.beginPath();ink.arc(26+p.z*60,78+p.x*18,10,0,Math.PI*2);ink.fill()
  ink.fillText('7 Comedor · 14 Hangar · SIM',20,740)
  textureMenu.needsUpdate=true
  return
 }
 actions().forEach(([name],i)=>{
 ink.fillStyle=i===8?'#ffc18a':'#a4f3e7'
 ink.fillText(name,22,54+i*768/9,470)
 ink.fillRect(20,79+i*768/9,470,1)
 })
 textureMenu.needsUpdate=true
}
function setMenu(v){if(!v)contextoXR=bancoXR=audioMenu=extraMenu=false;menuOpen=v;mapOpen=false;wrist.visible=v;drawMenu()}
$('options').onclick=()=>{cycle(comfort)}
$('options').textContent='Cambiar giro'
function wristHit(){
 if(!menuOpen)return
 if(mapOpen)return ()=>{mapOpen=false;drawMenu()}
 const h=ray.intersectObject(wrist)[0]
 if(!h)return ()=>{}
 const action=actions()[Math.min(8,Math.floor((1-h.uv.y)*9))]?.[1]||(()=>{})
 return ()=>{action();drawMenu()}
}
r.xr.addEventListener('sessionend',()=>setMenu(false))
const keys=new Set()
window.addEventListener('keydown',e=>{if(!e.target.matches('input,select'))keys.add(e.code)})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',()=>keys.clear())
const stick=v=>entrada.axis(v)
const dir=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(0,1,0)
function drive(time){
 const dt=Math.max(0,Math.min(.05,(time-before)/1000))
 before=time
 let x=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),z=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),yaw=0,push=false
 const axes=entrada.tick(dt)
 x+=axes[0]+Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))
 z+=axes[1]+Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown'))
 if(session)for(const src of session.inputSources){
 const g=src.gamepad
 if(!g)continue
 if(src.handedness==='left'){x=stick(g.axes[2]||0);z=-stick(g.axes[3]||0)}
 if(src.handedness==='right'){yaw=stick(g.axes[2]||0)*Math.sign(entrada.gain("X"));push=g.buttons[3]?.pressed}
 }
 if(push&&!pressed)setMenu(!menuOpen)
 pressed=push
 if(menuOpen){
 const hand=[leftHand,otherHand].find(h=>h.visible&&h.userData.side==='left')
 if(hand)(entrada.brace||hand).getWorldPosition(wrist.position)
 else wrist.position.copy(head()).addScaledVector(cam.getWorldDirection(dir),.7)
 wrist.position.y+=.19;wrist.scale.setScalar(.68)
 wrist.lookAt(head());wrist.updateMatrixWorld()
 return
 }
 if(comfort.value==='-1'&&yaw){
 const p=head(),angle=-yaw*dt*.87*Math.abs(entrada.gain("X"))
 rig.rotateY(angle);rig.position.sub(p).applyAxisAngle(up,angle).add(p)
 rig.updateMatrixWorld(true)
 }else if(Number(comfort.value)>0){
 if(Math.abs(yaw)<.3)latched=false
 if(!latched&&Math.abs(yaw)>.7){turn(-Math.sign(yaw));latched=true}
 }
 if(!(x||z)||(!lab&&rooms[index][0]==='cab'))return
 cam.getWorldDirection(dir);dir.y=0;dir.normalize()
 right.crossVectors(dir,up)
 dir.multiplyScalar(z).addScaledVector(right,x).clampLength(0,1).multiplyScalar(dt*1.35)
 const p=head()
 for(const k of ['x','z']){
 const next=p.clone();next[k]+=dir[k]
 if(lab?Math.abs(next.x)<2.13&&next.z>-.22&&next.z<1.17:clearPath(p,next))p.copy(next)
 }
 move(p.x,p.z);rig.updateMatrixWorld(true)
}


let comedorA1,contexto
function conectarMesa(){window.vajillaA1?.then(async objects=>{
 comedorA1=iniciarComedor(objects)
 const door=doorObjs.find(d=>d.lvl===0&&d.x===6&&d.z===3.65)
 if(!door)return
 const model=await SENDA_PROPS.poner('nave','consola',5.68,0,2.77,-Math.PI/2,{par:scene})
 contexto=conectarContexto(comedorA1,door,model)
 if(location.search.includes('test'))window.testContexto={...contexto,clearPath}
})}
if(window.vajillaA1)conectarMesa()
else window.addEventListener('load',conectarMesa,{once:true})
const habitat=estancias(),entrada=entradaUniversal(),audioA5=ambienteNave(),zonas=zonasVisita(),ruta=rutaHangar(),bancoA6=bancoVisita({libre:()=>ruta.boarding.perfil==="exploracion"})
if(new URLSearchParams(location.search).has('test'))window.testA3={habitat,entrada,r,scene,cam,rig,visit,rooms,move,zonas,audioA5,ruta,clearPath,links,climb,head,showLinks}
const entryPoint=new URLSearchParams(location.search).get('zona')
if(entryPoint==='hangar'||entryPoint==='entrenamiento'||entryPoint==='continuar'){
 visit(rooms.findIndex(a=>a[0]==='han'));move(22.1,2.4);rig.rotation.y=Math.PI;rig.updateMatrixWorld(true)
}
if(entryPoint==='entrenamiento'&&ruta.boarding.enter())ruta.boarding.train()
if(entryPoint==='ajustes')entrada.display(true)
if(entryPoint==='continuar')ruta.boarding.reanudar()
const colmenaA4=colmenaVisita({datos:COLMENA_DATOS,eye:()=>head(),habitat})
if(new URLSearchParams(location.search).has('test'))window.testColmena=colmenaA4
const clock=new T.Clock()
r.setAnimationLoop((time,frame)=>{
 if(ruta.boarding.tick(time,frame))return
 adjustHeight(frame)
 mixer?.update(Math.min(clock.getDelta(),.06))
 navigate()
 showLinks()
 drive(time)
 ruta.update(time)
 bancoA6?.update()
 habitat.update(time)
 colmenaA4.update()
 zonas.update()
 audioA5.update(time)
 comedorA1?.update()
 contexto?.update(time)
 inputs()
 r.render(scene,cam)
 sample(time)
})
window.addEventListener('pagehide',e=>{
 if(e.persisted)return
 active=false
 session?.end()
 r.setAnimationLoop(null)
 mixer?.stopAllAction()
 dispose(scene)
 r.dispose()
})
