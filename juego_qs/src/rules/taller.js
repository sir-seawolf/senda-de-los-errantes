/* taller.js — reparar, desmontar y (como propuesta) daño estructural y caídas. Solo cuentas: no guarda, no dibuja y no tira dados por su cuenta.
 * Mismo formato que reglas.js y catalogoEquipo.js: <script src="taller.js"> deja window.SENDA_TALLER; en Node, require()/import.
 * CANON        = escrito en el manual. Cada entrada dice dónde.
 * DECIDIDO     = decisión del autor del 28/12/2026; ya está en el manual (CAP04d §2 y CAP05b §9).
 * EXPERIMENTAL = propuesta para estudiar. Ninguna partida la usa: hace falta que quien llame la pida por su nombre (T.EXPERIMENTAL.…). */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica(); else raiz.SENDA_TALLER = fabrica();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var lim = function (v, a, b) { return Math.max(a, Math.min(b, v)); }, arriba = function (v) { return Math.ceil(v - 1e-9) + 0 || 0; };
  var num = function (v, n) { if (!Number.isFinite(v) || v < 0) throw new RangeError(n + ' no válido'); return v; };

  var CANON = {
    PDE_POR_HORA: 1,                                                      // CAP05b, §1
    ORIGEN: { nuevas: { factor: 1, averia: null }, segunda_mano: { factor: 0.6, averia: null }, chatarra: { factor: 0.3, averia: [10, 20] } }, // CAP05b §9; averia en %
    PIFIA_COSTE: 1.25,                                                    // CAP05b §9: piezas dañadas, +25 % de coste
    LUGAR: { portatil: { mod: -10, soloSimples: true }, campana: { mod: 0 }, gremio: { mod: 10, modMax: 20, alquilerDia: 500 } }, // CAP04d §3
    CHATARRA: [[3, 'inservible'], [6, 'basico'], [8, 'funcional'], [10, 'raro']],  // CAP04d §2, 1d10
    EMERGENCIA: { habilidad: 'mecanica', dado: '1d6', donde: 'una zona de la nave, en combate' },   // CAP05: no usa horas ni coste
    /* Trabajos con fila propia en CAP04d §7: mandan sobre la cuenta por PDE. requisito: valor mínimo de la habilidad.
     * que: 'mejorar' (un objeto sano) o 'fabricar' (sale algo nuevo); sin que, es una reparación. habilidad: la única que admite la fila; sin ella, las de HABILIDAD.
     * grupo: lo que ocupa la mejora (CAP04d, Modificaciones: una por grupo). parte: fracción del precio comercial. da: lo que se obtiene */
    TRABAJOS: {
      arma_rota: { nombre: 'Reparar arma rota', requisito: 40, piezas: 'basico', precio: 50, horas: 1 },
      mira: { nombre: 'Instalar una óptica: mirilla', que: 'mejorar', para: ['arma'], habilidad: 'armeria', grupo: 'optica', pone: 'mirilla', requisito: 50, piezas: 'basico', precio: 100, horas: 4, efecto: { optica: { hasta: 50 } } },   // CAP04d §7, «Instalar una óptica»: Armería 50, básicos, 4 h y precio de catálogo (D30)
      arma_dano: { nombre: 'Aumentar daño de arma (+1)', que: 'mejorar', para: ['arma'], habilidad: 'armeria', grupo: 'dano', pone: '+1 de daño', requisito: 55, piezas: 'funcional', precio: 150, horas: 8, efecto: { dano: 1 } }, // «1 día» = una jornada de 8 h. §5 decía 50; el autor fija 55 (28/12/2026)
      /* Las otras tres ópticas del catálogo (CAP04d, grupo Óptica): la misma fila, cada una con su precio y su efecto */
      teleobjetivo: { nombre: 'Instalar una óptica: teleobjetivo', que: 'mejorar', para: ['arma'], habilidad: 'armeria', grupo: 'optica', pone: 'teleobjetivo', requisito: 50, piezas: 'basico', precio: 200, horas: 4, efecto: { optica: { desde: 50 }, vol: 0.5 } },
      zoom: { nombre: 'Instalar una óptica: zoom inteligente', que: 'mejorar', para: ['arma'], habilidad: 'armeria', grupo: 'optica', pone: 'zoom inteligente', requisito: 50, piezas: 'basico', precio: 1000, horas: 4, efecto: { optica: { hasta: 50, exitos: 1 }, vol: 0.5 } },
      visor: { nombre: 'Instalar una óptica: visor nocturno', que: 'mejorar', para: ['arma'], habilidad: 'armeria', grupo: 'optica', pone: 'visor nocturno', requisito: 50, piezas: 'basico', precio: 500, horas: 4, efecto: { nocturno: true, vol: 0.3 } },
      municion: { nombre: 'Fabricar munición normal (cargador)', que: 'fabricar', tipo: 'arma', habilidad: 'armeria', requisito: 35, piezas: 'basico', parte: 0.5, horas: 0.5, da: { ref: 'gear:cargador', nombre: 'cargador de munición normal', pen: 0 } },
      municion_pen1: { nombre: 'Fabricar munición Pen 1 (cargador)', que: 'fabricar', tipo: 'arma', habilidad: 'armeria', requisito: 45, piezas: 'basico', parte: 0.5, horas: 0.5, da: { ref: 'gear:cargador', nombre: 'cargador de munición Pen 1', pen: 1 } },
      municion_pen2: { nombre: 'Fabricar munición Pen 2 (cargador)', que: 'fabricar', tipo: 'arma', habilidad: 'armeria', requisito: 60, piezas: 'funcional', nt: 5, parte: 0.5, horas: 0.5, da: { ref: 'gear:cargador', nombre: 'cargador de munición Pen 2', pen: 2 } },
      runa: { nombre: 'Inscribir una runa', que: 'inscribir', para: ['arma', 'armadura'], habilidad: 'herrero_runico', requisito: 0, piezas: 'basico', precio: 0 },   // horas y tinta salen de RUNA; el material es la tinta
      blindaje_nave: { nombre: 'Mejorar blindaje de nave (+1)', requisito: 70, piezas: 'raro', precio: 1500, horas: 40 } }, // «1 semana» = un turno de trabajo, no 168 h de reloj
    /* Inscribir una runa básica en un objeto (CAP04b §5). Sin mínimo de habilidad: CAP04d §7 no trae fila para objetos. Lo que cambia de una a otra está en RUNAS */
    RUNA: { horasNivel: 10, tinta: { 1: 1, 2: 5, 3: 25 }, tintero: 100,   // 10 h × nivel; usos por nivel y lo que da una perla pulverizada (CAP04d §5)
      puntosVol: 3, ranuras: { pequena: 1, mediana: 2, grande: 3, especial: 4 },   // CAP04c: 1 volumen = 3 puntos y cada runa ocupa su nivel; CAP04d §5: runas que caben en un arma según su tamaño. Se cumplen las dos
      pv: [[24, 4], [49, 3], [74, 2], [Infinity, 1]], pvNuevo: 4, pdNivel: 1, asaltos: 6, resuena: 3,   // PV por nivel según la habilidad del artesano; quien no resuena, 4; activaciones para resonar
      recarga: 1440, favorita: 10, natural: 20, criticosNatural: 3,
      topeZona: 2, zonas: ['Cabeza', 'Pecho', 'Espalda', 'Brazo derecho', 'Brazo izquierdo', 'Pierna derecha', 'Pierna izquierda'] },   // D34: blindaje rúnico máximo por localización, como Piel de Hierro y Protección (CAP04c); zonas de la tabla de CAP03 que una armadura puede llevar grabadas (INTERPRETA: sin ojos, oídos ni lengua)
    RUNAS: { filo: { nombre: 'Filo', efecto: { 1: '+1 penetración al arma o filo portado', 2: '+2 penetración' } }, impetu: { nombre: 'Ímpetu', efecto: { 1: '+1 daño al primer impacto del asalto', 2: '+2 daño al primer impacto' } },
      resistencia: { nombre: 'Resistencia', efecto: { 1: 'Blindaje 1 en zona inscrita', 2: 'Blindaje 2 en zona inscrita' } }, luz: { nombre: 'Luz', efecto: { 1: 'Ilumina radio corto, luz fría', 2: 'Ilumina radio medio, controlable' } },
      alerta: { nombre: 'Alerta', efecto: { 1: '+10 a Alerta y Vigilar/Rastrear', 2: '+20 a Alerta y Vigilar/Rastrear' } }, paso_ligero: { nombre: 'Paso Ligero', efecto: { 1: '+10 a Movimiento evasivo', 2: '+20 a Movimiento evasivo' } },
      silencio: { nombre: 'Silencio', efecto: { 1: 'El portador no emite sonido al moverse', 2: 'Radio corto de silencio a su alrededor' } }, aguante: { nombre: 'Aguante', efecto: { 1: 'Ignora el penalizador del nivel Herido', 2: 'Ignora penalizadores de Herido y Tullido' } },
      impulso: { nombre: 'Impulso', efecto: { 1: '+10 a una habilidad Atlética elegida al activar', 2: '+20 a esa misma habilidad Atlética' } } },
    HUECOS: { basura: 1, estandar: 2, buena: 3, excepcional: 4 },           // CAP04d, «Calidad y slots de modificación»: cuántas modificaciones admite un arma
    ESTADO_VEHICULO: [[0.25, 'chatarra'], [0.5, 'deteriorado'], [0.75, 'danado'], [1, 'funcional']],   // CAP05b §9: tramos de PDE restante
    /* Lo que COBRA un personaje al vender, en % del precio nuevo. general: CAP04d §5; vehiculo: CAP05b §11; implante: CAP04e (mismos números que vehículo) */
    VENTA: { general: { tienda: [30, 40], perista: [40, 60], tecnostealer: [50, 70], danado: [-20, -10], impecable: 10 },
      vehiculo: { directa: { funcional: [40, 50], danado: [15, 25] }, negro: 1.1, chatarrero: [10, 15] } },
    TURNO: { semanas: 1, actividades: 1 },                                // CAP04d §2: una actividad principal por personaje y semana. Reparar («construir o mejorar») y colocar lo reparado son dos
    ACROBACIAS_25: 0.5 };                                                 // Anexo de Méritos: «Caída Controlada: reduce daño por caída a la mitad»

  var DECIDIDO = {
    /* 50 materiales + 40 mano de obra + 10 margen. Es lo mismo que «60 % piezas + 40 % mano de obra» de CAP05b §9 (el margen va en las piezas) y que «mitad de coste si lo reparan los personajes» */
    REPARTO: { materiales: 0.5, manoObra: 0.4, margen: 0.1 }, VELOCIDAD_POR_EXITO: 0.1,
    HORAS_SEMANA: 40 };                                                   // trabajo efectivo por semana de interludio

  /* Quién repara qué (anexo de Méritos y Habilidades). La primera que tenga la ficha; si ninguna, la base de Tecnológicas */
  var HABILIDAD = { arma: ['armeria', 'mecanica'], armadura: ['artesania', 'mecanica'], servoarmadura: ['ciber_tecnologia'], implante: ['ciber_tecnologia', 'medicina'], droide: ['mecanica', 'ciber_tecnologia'],
    mecanismo: ['mecanica'], vehiculo: ['mecanica'], circuito: ['electronica'], programa: ['programacion'], nave_combate: ['mecanica'], objeto: ['artesania', 'mecanica'] };
  function habilidadPara(tipo, habilidades) {
    var L = HABILIDAD[tipo]; if (!L) throw new RangeError('tipo de trabajo desconocido: ' + tipo); var h = habilidades || {};
    var k = L.filter(function (n) { return Number.isFinite(h[n]); }).sort(function (a, b) { return h[b] - h[a]; })[0];
    if (k) return { habilidad: k, valor: h[k] }; return Number.isFinite(h.tecnologica) ? { habilidad: 'tecnologica', valor: h.tecnologica } : null; }

  /** La habilidad con la que se hace un trabajo: la que nombra su fila o, si no nombra ninguna, la que toque por el tipo de objeto. */
  function habilidadTrabajo(e, habilidades) { var F = CANON.TRABAJOS[e.trabajo], h = habilidades || {}; if (!F || !F.habilidad) return habilidadPara(e.tipo, h);
    return Number.isFinite(h[F.habilidad]) ? { habilidad: F.habilidad, valor: h[F.habilidad] } : Number.isFinite(h.tecnologica) ? { habilidad: 'tecnologica', valor: h.tecnologica } : null; }

  /** 1 éxito por cada 10 % de daño, hacia arriba: cualquier daño menor del 10 % pide 1 (CAP05b §9). */
  function exitosNecesarios(perdidos, total) { num(perdidos, 'daño'); if (!(total > 0) || perdidos > total) throw new RangeError('PDE no válidos'); return arriba(perdidos * 10 / total); }
  /** Minutos de trabajo: PDE ÷ (1 + 0,10 × éxitos adicionales) horas. Al minuto, hacia arriba. No tiene tope: con 10 éxitos más, la mitad del tiempo. */
  function minutos(pde, adicionales) { return arriba(num(pde, 'PDE') / CANON.PDE_POR_HORA * 60 / (1 + DECIDIDO.VELOCIDAD_POR_EXITO * Math.max(0, adicionales || 0))); }
  /** Coste en PC. o: {precio, perdidos, total, propio, origen, pifia, cubierto 0..1 (parte de los materiales que ponen los componentes recuperados)}
   *  El origen y los componentes solo tocan los materiales. Reparar uno mismo quita mano de obra y margen: una rebaja, no dos. */
  function coste(o) {
    num(o.precio, 'precio'); num(o.perdidos, 'daño'); var P = o.precio * o.perdidos / o.total, R = DECIDIDO.REPARTO, or = CANON.ORIGEN[o.origen || 'nuevas']; if (!or) throw new RangeError('origen no válido');
    var m = P * R.materiales * or.factor * (1 - lim(o.cubierto || 0, 0, 1)) * (o.pifia ? CANON.PIFIA_COSTE : 1), ob = o.propio ? 0 : P * R.manoObra, g = o.propio ? 0 : P * R.margen;
    return { presupuesto: arriba(P), materiales: arriba(m), manoObra: arriba(ob), margen: arriba(g), total: arriba(m + ob + g), averia: or.averia }; }

  function chatarra(d10) { if (!(d10 >= 1)) d10 = 1; return CANON.CHATARRA.filter(function (f) { return Math.min(10, d10) <= f[0]; })[0][1]; }
  var ORDEN = { inservible: 0, basico: 1, funcional: 2, raro: 3 };
  /** ¿Sirve esta pieza para lo que pide el trabajo? Misma clase o mejor, familia compatible y NT suficiente. */
  function sirve(pieza, pide) { return !!pieza && (pieza.familia === 'tinta') === !!pide.tinta && (!pide.tinta || pieza.usos === pide.tinta) && !pieza.usada && (!pide.lugar || !pieza.ubicacion || pieza.ubicacion === pide.lugar) && ORDEN[pieza.clase] >= ORDEN[pide.clase] && ORDEN[pieza.clase] > 0 && (!pide.familias || !pieza.familia || pieza.familia === 'varios' || pide.familias.indexOf(pieza.familia) >= 0) && (pide.nt == null || pieza.nt == null || pieza.nt >= pide.nt); }

  // ---------- la ficha de trabajo: diagnosticar → reunir piezas → trabajar → comprobar ----------
  /** d: {id, objeto, tipo, trabajo:'arma_rota'} con fila propia, o {id, objeto, tipo, perdidos, total, precio, clase}. Datos simples: se guarda tal cual en JSON. */
  function encargo(d) {
    var F = d.trabajo ? CANON.TRABAJOS[d.trabajo] : null; if (d.trabajo && !F) throw new RangeError('trabajo desconocido: ' + d.trabajo);
    return { v: 1, id: d.id, objeto: d.objeto, tipo: d.tipo, trabajo: d.trabajo || null, requisito: F ? F.requisito : 0, necesarios: d.necesarios || (F ? 1 : exitosNecesarios(d.perdidos, d.total)), horas: d.horas != null ? d.horas : F ? F.horas : d.perdidos / CANON.PDE_POR_HORA,   // necesarios y horas propios: una obra con meta de escena (el asedio de la torre)
     
      pide: { clase: F ? F.piezas : d.clase || 'basico', n: d.piezas == null ? 1 : d.piezas, familias: d.familias || null, nt: d.nt != null ? d.nt : F && F.nt || null }, precio: !F ? null : F.parte ? arriba(num(d.precioComercial, 'precio comercial') * F.parte) : F.precio, fase: F && F.que ? 'diagnosticado' : 'averiado', piezas: [], exitos: 0, intentos: 0, minutos: 0, historial: [] }; }
  function anotar(e, x) { e.historial.push(x); if (e.historial.length > 30) e.historial.shift(); return e; }
  function diagnosticar(e) { if (e.fase === 'averiado') { e.fase = e.pide.n ? 'diagnosticado' : 'listo'; anotar(e, { que: 'diagnostico' }); } return e; }
  /** Mueve la pieza del inventario al trabajo: está en un sitio o en el otro, nunca en los dos. */
  function ponerPieza(e, inventario, id) {
    var i = inventario.findIndex(function (p) { return p.id === id; }); if (e.fase !== 'diagnosticado' || i < 0 || e.piezas.length >= e.pide.n || !sirve(inventario[i], e.pide)) return false;
    e.piezas.push(inventario.splice(i, 1)[0]); if (e.piezas.length === e.pide.n) e.fase = 'listo'; anotar(e, { que: 'pieza', id: id }); return true; }
  /** Un intento. t: resultado de SENDA_REGLAS.interpretar (o la suma de una tirada colaborativa: {exito, grados, pifia}). Los éxitos se acumulan, como en la tirada extendida de CAP04d §6.
   *  Fallar gasta el tiempo base y nada más; la pifia estropea las piezas (CAP05b §9): hay que buscar otras. */
  function trabajar(e, t, valor) {
    if (e.fase !== 'listo') return { ok: false, motivo: 'faltan piezas o diagnóstico' }; if (valor < e.requisito) return { ok: false, motivo: 'pide ' + e.requisito + ' en la habilidad' };
    e.intentos++; var antes = e.exitos, min;
    if (t.pifia && !t.exito || t.resultado === 'pifia') { min = arriba(e.horas * 60); e.minutos += min; e.piezas = []; e.fase = e.pide.n ? 'diagnosticado' : 'listo'; anotar(e, { que: 'pifia' }); return { ok: true, hecho: false, pifia: true, minutos: min }; }
    if (!t.exito) { min = arriba(e.horas * 60); e.minutos += min; anotar(e, { que: 'fallo' }); return { ok: true, hecho: false, minutos: min }; }
    e.exitos += Math.max(1, t.grados); var extra = Math.max(0, e.exitos - e.necesarios), hecho = e.exitos >= e.necesarios;
    min = hecho ? arriba(e.horas * 60 / (1 + (e.fijo ? 0 : DECIDIDO.VELOCIDAD_POR_EXITO * extra))) : 0; e.minutos += min; if (hecho) e.fase = 'reparado'; anotar(e, { que: 'exito', grados: e.exitos - antes });
    return { ok: true, hecho: hecho, adicionales: extra, minutos: min }; }
  function comprobar(e) { if (e.fase !== 'reparado') return false; e.fase = 'comprobado'; e.piezas.forEach(function (p) { p.usada = e.id; }); anotar(e, { que: 'comprobado' }); return true; }

  // ---------- el depósito: piezas sueltas, fichas abiertas y objetos, en un solo dato que se guarda de una vez ----------
  /** Una pieza está en `piezas` o dentro de una ficha, nunca en los dos sitios ni dos veces. No hay dinero: las piezas no tienen precio aquí. */
  var RESERVA = 2;   // recambios de a bordo con los que se empieza. Dotación de presentación, no una regla
  function deposito(g) {
    if (g && g.v === 2 && Array.isArray(g.piezas) && g.fichas && g.objetos && g.sitios) return g;
    var D = { v: 2, n: 0, piezas: [], fichas: {}, objetos: {}, sitios: {} }, i;
    if (g && g.v === 1 && g.e && g.e.v === 1 && Array.isArray(g.piezas)) { D.n = g.n || 0; D.piezas = g.piezas; D.fichas[g.e.id] = g.e; D.sitios = g.sitios || {}; }   // guardado del banco anterior al 28/12/2026
    for (i = 0; i < RESERVA; i++) guardarPieza(D, { clase: 'basico', nombre: 'recambio de a bordo', familia: 'varios', procedencia: 'dotación del Teseo', estado: 'nuevo', vol: 0.1 });
    return D; }
  function tienePieza(D, id) { return D.piezas.some(function (p) { return p.id === id; }) || Object.keys(D.fichas).some(function (k) { return D.fichas[k].piezas.some(function (p) { return p.id === id; }); }) || Object.keys(D.proyectos || {}).some(function (k) { return D.proyectos[k].e.piezas.some(function (p) { return p.id === id; }); }); }
  /** Entra una pieza nueva. El depósito pone el número: no puede haber dos iguales. */
  /* null: no consta. No se inventa de quién es una pieza ni quién la hizo. */
  function guardarPieza(D, p) { do { D.n++; } while (tienePieza(D, 'p' + D.n)); var q = Object.assign({ nt: null, fabricante: null, calidad: null, titular: null, ubicacion: null }, p, { id: 'p' + D.n }); delete q.usada; D.piezas.push(q); return q; }
  /** Lo que se puso en una ficha y no se llegó a gastar vuelve a estar suelto. Lo gastado, no. */
  function soltar(D, e) { var L = e.fase === 'reparado' || e.fase === 'comprobado' ? [] : e.piezas.filter(function (p) { return !p.usada; }); e.piezas = e.piezas.filter(function (p) { return L.indexOf(p) < 0; }); L.forEach(function (p) { if (p.familia === 'tinta') D.tinta = (D.tinta || 0) + p.usos; else D.piezas.push(p); }); return L.length; }
  /** La ficha de un trabajo: la abierta, o una nueva si es otra avería (`caso` distinto). */
  function ficha(D, clave, d) { var e = D.fichas[clave], caso = d.caso || ''; if (e && (e.caso || '') === caso) return e; if (e) soltar(D, e); e = D.fichas[clave] = encargo(d); e.caso = caso; return e; }
  function primera(D, e) { return D.piezas.filter(function (p) { return sirve(p, e.pide); }).sort(function (a, b) { return ORDEN[a.clase] - ORDEN[b.clase]; })[0] || null; }   // la peor que valga: no se gasta una rara donde basta una básica
  /** Quien repara sin que nadie lo mire (Achates): mismo camino y mismas piezas. Sin pieza no hay reparación. */
  function resolverSolo(D, e) { diagnosticar(e); while (e.fase === 'diagnosticado') { var p = primera(D, e); if (!p) return { ok: false, falta: e.pide.clase }; ponerPieza(e, D.piezas, p.id); }
    if (e.fase === 'listo') trabajar(e, { exito: true, grados: Math.max(1, e.necesarios - e.exitos) }, 100); comprobar(e); return { ok: e.fase === 'comprobado' }; }
  function objeto(D, d) { return D.objetos[d.id] || (D.objetos[d.id] = { id: d.id, pde: d.pde, total: d.total, familia: d.familia || 'varios', vol: d.vol || 0, precio: 0, serie: ++D.n, calidad: d.calidad || null, mods: [] }); }
  function estadoObjeto(o) { return o.desmontado ? 'desmontado' : X.estado(o.pde, o.total); }

  // ---------- proyectos: mejorar algo sano o fabricar algo nuevo ----------
  /** Un proyecto es una ficha de trabajo con su encargo alrededor. Vive en D.proyectos y se guarda con el depósito. Enlaza por identificador, nunca por nombre. */
  var FASE = { averiado: 'borrador', diagnosticado: 'presupuestado', listo: 'reservado', reparado: 'por comprobar', comprobado: 'terminado' };
  function proyectos(D) { return D.proyectos || (D.proyectos = {}); }
  function productos(D) { return D.productos || (D.productos = []); }
  function faseProyecto(p) { return p.cancelado ? 'cancelado' : p.e.fase === 'listo' && p.e.intentos ? 'en trabajo' : FASE[p.e.fase]; }
  function vivo(p) { return !p.cancelado && p.e.fase !== 'comprobado'; }
  function huecos(o) { var n = CANON.HUECOS[o.calidad]; return { total: n || 0, libres: Math.max(0, (n || 0) - (o.mods || []).length) }; }
  /** Por qué no se puede empezar. Lista vacía: se puede. Un arma sin calidad anotada no tiene huecos conocidos y no se modifica. */
  function impedimentos(D, d) { var F = CANON.TRABAJOS[d.trabajo], L = []; if (!F || !F.que) return ['no es una mejora ni una fabricación']; var o = d.objeto ? D.objetos[d.objeto] : null;
    if (F.que === 'inscribir') return impideRuna(D, d, F, o);
    if (F.que === 'fabricar') { if (!(d.precioComercial > 0)) L.push('no consta el precio comercial'); }
    else if (!o || o.desmontado) L.push('no existe ese objeto');
    else { if (F.para.indexOf(o.familia) < 0) L.push('no es de su clase'); if (o.pde < o.total) L.push('antes hay que repararlo'); if (!CANON.HUECOS[o.calidad]) L.push('no consta su calidad'); else if (!huecos(o).libres) L.push('no le quedan huecos');
      if ((o.mods || []).some(function (m) { return m.grupo === F.grupo; })) L.push('ya lleva una modificación de ese grupo');
      if (Object.keys(proyectos(D)).some(function (k) { var p = D.proyectos[k]; return vivo(p) && p.objeto === d.objeto; })) L.push('ya hay un proyecto abierto con él'); }
    if (d.valor != null && d.valor < F.requisito) L.push('pide ' + F.requisito + ' en la habilidad'); return L; }
  /** d: {trabajo, objeto?, precioComercial?, para?, modo?, autor?, titular?, lugar?, valor?, familias?}. Devuelve el proyecto, o null si hay impedimentos. */
  function proyectar(D, d) { if (impedimentos(D, d).length) return null; var F = CANON.TRABAJOS[d.trabajo], id = 'y' + (++D.n), o = d.objeto ? D.objetos[d.objeto] : null;
    var e = encargo({ id: id, objeto: d.objeto || F.da.nombre, tipo: F.tipo || o.familia, trabajo: d.trabajo, precioComercial: d.precioComercial, familias: d.familias, horas: F.que === 'inscribir' ? CANON.RUNA.horasNivel * d.nivel : null }); if (d.lugar) e.pide.lugar = d.lugar;
    if (F.que === 'inscribir') { e.pide.tinta = CANON.RUNA.tinta[d.nivel]; e.fijo = true; }   // los éxitos de más van a la recarga, no al tiempo
    return proyectos(D)[id] = { v: 1, id: id, que: F.que, trabajo: d.trabajo, objeto: d.objeto || null, para: d.para || null, modo: d.modo || null, autor: d.autor || null, titular: d.titular || d.autor || null, lugar: d.lugar || null, presupuesto: { piezas: e.pide.n, clase: e.pide.clase, pc: e.precio, minutos: arriba(e.horas * 60) }, tiradas: [], cancelado: false, resultado: null, e: e, runa: F.que === 'inscribir' ? Object.assign({ runa: d.runa, nivel: d.nivel, valor: d.valor }, d.runa === 'resistencia' ? { zona: d.zona } : {}) : null }; }
  function reservar(D, p, pieza) { return vivo(p) && ponerPieza(p.e, D.piezas, pieza); }
  /** Un intento. La tirada queda anotada: recargar enseña la que salió, no la repite. */
  function avanzar(p, t, valor) { if (!vivo(p)) return { ok: false, motivo: 'el proyecto está cerrado' }; var r = trabajar(p.e, t, valor); if (r.ok) p.tiradas.push({ tirada: t.tirada == null ? null : t.tirada, contra: valor, exito: !!t.exito, grados: t.grados || 0, pifia: !!r.pifia, minutos: r.minutos }); return r; }
  /** Comprobar entrega el resultado, una sola vez: la mejora queda en el mismo objeto, que conserva su identificador; lo fabricado estrena el suyo. */
  function terminar(D, p) { if (p.cancelado || p.resultado || p.e.fase !== 'reparado') return null; var F = CANON.TRABAJOS[p.trabajo], de = p.e.piezas.map(function (q) { return q.id; });
    if (F.que === 'inscribir') return grabar(D, p, de);
    if (F.que === 'mejorar') { var o = D.objetos[p.objeto]; if (!o || o.desmontado) return null; comprobar(p.e); (o.mods = o.mods || []).push({ grupo: F.grupo, nombre: F.pone, trabajo: p.trabajo, proyecto: p.id, autor: p.autor, piezas: de }); p.resultado = p.objeto; return o; }
    comprobar(p.e); var x = Object.assign({}, F.da, { id: 'f' + (++D.n), para: p.para, fabricante: p.autor, calidad: null, titular: p.titular, ubicacion: p.lugar, procedencia: p.id, piezas: de, en: null }); productos(D).push(x); p.resultado = x.id; return x; }
  /** Libera lo reservado. Lo ya gastado no vuelve y lo terminado no se deshace. */
  function cancelar(D, p) { if (!vivo(p) || p.e.fase === 'reparado') return false; soltar(D, p.e); p.cancelado = true; return true; }

  // ---------- runas en objetos (CAP04b §5). Una runa es un dato del objeto, en o.runas: viaja con él ----------
  function zonaRuna(r) { return r.zona || 'Pecho'; }   // las grabadas antes de D34 no llevan zona
  function pvRuna(valor) { return CANON.RUNA.pv.filter(function (f) { return valor <= f[0]; })[0][1]; }
  /** Cuántas runas más caben. Volumen y ranuras se cumplen a la vez; sin tamaño conocido (una armadura) solo cuenta el volumen. */
  function sitioRuna(o) { var L = o.runas || [], usa = L.reduce(function (s, r) { return s + r.nivel; }, 0), n = CANON.RUNA.ranuras[o.tamano]; return { puntos: +((o.vol || 0) * CANON.RUNA.puntosVol).toFixed(2), usados: usa, ranuras: n || null, ocupadas: L.length }; }
  function impideRuna(D, d, F, o) { var L = [], R = CANON.RUNAS[d.runa], s; if (!R || !R.efecto[d.nivel]) return ['no es una runa básica de ese nivel']; if (!o || o.desmontado) return ['no existe ese objeto'];
    if (F.para.indexOf(o.familia) < 0) L.push('ese objeto no sirve de soporte'); if (o.pde < o.total) L.push('antes hay que repararlo');
    s = sitioRuna(o); if (!(s.puntos > 0)) L.push('no consta su volumen'); else if (s.usados + d.nivel > s.puntos) L.push('no le caben más puntos rúnicos'); if (s.ranuras && s.ocupadas >= s.ranuras) L.push('no le quedan ranuras rúnicas');
    if (Object.keys(proyectos(D)).some(function (k) { var p = D.proyectos[k]; return vivo(p) && p.objeto === d.objeto; })) L.push('ya hay un proyecto abierto con él');
    if (d.runa === 'resistencia') { if (o.familia !== 'armadura') L.push('Resistencia se graba en una armadura'); else if (CANON.RUNA.zonas.indexOf(d.zona) < 0) L.push('hay que elegir la zona'); else if ((o.runas || []).some(function (r) { return r.runa === 'resistencia' && zonaRuna(r) === d.zona && r.nivel >= d.nivel; })) L.push('esa zona ya lleva una Resistencia igual o mejor'); }
    if (d.valor != null && !(d.valor > 0)) L.push('pide Herrero Rúnico'); else if (d.conoce != null && d.conoce < d.nivel) L.push('quien inscribe no conoce esa runa a nivel ' + d.nivel); return L; }
  /** Lo que costaría, sin tocar nada: ni tinta, ni horas, ni tirada. valor: Herrero Rúnico de quien inscribe. */
  function previaRuna(d) { var C = CANON.RUNA, R = CANON.RUNAS[d.runa]; return { nombre: R.nombre + ' N' + d.nivel, efecto: R.efecto[d.nivel], tinta: C.tinta[d.nivel], minutos: C.horasNivel * d.nivel * 60, pvDueno: d.valor > 0 ? pvRuna(d.valor) * d.nivel : null, pvNuevo: C.pvNuevo * d.nivel, pd: C.pdNivel * d.nivel, asaltos: C.asaltos }; }
  function pulverizar(D) { return D.tinta = (D.tinta || 0) + CANON.RUNA.tintero; }   // una perla de distorsión → un tintero (CAP04d §5)
  /** Aparta la tinta del tintero para el trabajo. Si se deja, vuelve; la pifia la estropea. */
  function entintar(D, p) { var n = p.e.pide.tinta; if (!vivo(p) || p.e.fase !== 'diagnosticado' || !n || (D.tinta || 0) < n) return false; var q = guardarPieza(D, { clase: 'basico', nombre: 'tinta rúnica', familia: 'tinta', usos: n, procedencia: 'tintero' }); D.tinta -= n; return ponerPieza(p.e, D.piezas, q.id); }
  function grabar(D, p, de) { var o = D.objetos[p.objeto], C = CANON.RUNA, r = p.runa; if (!o || o.desmontado) return null; comprobar(p.e);
    (o.runas = o.runas || []).push({ id: 'r' + (++D.n), runa: r.runa, nivel: r.nivel, pv: pvRuna(r.valor), pd: C.pdNivel * r.nivel, asaltos: C.asaltos, recarga: Math.max(1, Math.round(C.recarga / Math.pow(2, Math.max(0, p.e.exitos - p.e.necesarios)))), artesano: p.autor, propietario: p.titular, cerca: null, lista: 0, hasta: 0, proyecto: p.id, tinta: de }); if (r.zona) o.runas[o.runas.length - 1].zona = r.zona; p.resultado = p.objeto; return o; }
  function resuena(r, quien) { return !!quien && r.propietario === quien; }
  /** Lo que paga este portador. pd: niveles que paga con distorsión almacenada (CAP04b §1 deja combinar las dos vías); el resto, con el cuerpo. */
  function costeRuna(r, quien, pd) { var n = lim(Math.floor(pd || 0), 0, r.nivel); return { pv: (resuena(r, quien) ? r.pv : CANON.RUNA.pvNuevo) * (r.nivel - n), pd: CANON.RUNA.pdNivel * n }; }
  /** Activa. minuto: reloj de la partida. Quien llama comprueba que se puede pagar y lo cobra. A la tercera activación de un mismo portador nuevo, la runa resuena con él y deja de hacerlo con el anterior. */
  function activarRuna(r, d) { if (d.minuto < r.lista) return { ok: false, motivo: 'se está recargando', falta: r.lista - d.minuto }; var c = costeRuna(r, d.quien, d.pd), nueva = false; r.lista = d.minuto + r.recarga; r.hasta = d.minuto + 1; if (d.con) r.con = d.con;   // seis asaltos son menos de un minuto: dura hasta que el reloj se mueva
    if (!resuena(r, d.quien)) { r.cerca = r.cerca && r.cerca.quien === d.quien ? { quien: d.quien, n: r.cerca.n + 1 } : { quien: d.quien, n: 1 }; if (r.cerca.n >= CANON.RUNA.resuena) nueva = resonar(r, d.quien); } return { ok: true, pv: c.pv, pd: c.pd, resuena: nueva }; }
  /** Lo que aportan en combate las runas encendidas de un objeto (CAP04c §1). L: [{runa, nivel}]. Dos iguales no se suman: vale la de más nivel (INTERPRETA). */
  function efectoRunas(L) { var n = function (k) { return (L || []).reduce(function (m, r) { return r.runa === k ? Math.max(m, r.nivel) : m; }, 0); }; return { penetracion: n('filo'), primerImpacto: n('impetu'), evasivo: 10 * n('paso_ligero'), aguante: n('aguante'), luz: n('luz'), silencio: n('silencio'), resistencia: (L || []).reduce(function (o, r) { if (r.runa === 'resistencia') o[zonaRuna(r)] = Math.min(CANON.RUNA.topeZona, Math.max(o[zonaRuna(r)] || 0, r.nivel)); return o; }, {}), alerta: 10 * n('alerta'), impulso: (L || []).reduce(function (o, r) { if (r.runa === 'impulso' && r.con) o[r.con] = Math.max(o[r.con] || 0, 10 * r.nivel); return o; }, {}) }; }
  /** También se consigue con un turno de tiempo muerto dedicado. */
  function resonar(r, quien) { r.propietario = quien; r.cerca = null; return true; }
  /** Metros a los que llega una runa de radio corto o medio. Luz: corto en N1 y medio en N2; Silencio: solo el portador en N1 y corto en N2. */
  function radioRuna(runa, nivel) { var R = X.RADIO_RUNA; return !(nivel > 0) ? 0 : runa === 'luz' ? (nivel > 1 ? R.medio : R.corto) : runa === 'silencio' && nivel > 1 ? R.corto : 0; }
  /** Bono al inscribir una runa que el artesano domina. k: {criticos: {luz: 1}, favoritas: ['luz']}. */
  function bonoRuna(k, runa) { if (!k || (k.favoritas || []).indexOf(runa) < 0) return 0; return (k.criticos || {})[runa] >= CANON.RUNA.criticosNatural ? CANON.RUNA.natural : CANON.RUNA.favorita; }
  /** Anota un crítico. El primero la hace favorita si le queda sitio (INT ÷ 10); cambiar una favorita por otra no está hecho. */
  function criticoRuna(k, runa, INT) { k.criticos = k.criticos || {}; k.favoritas = k.favoritas || []; k.criticos[runa] = (k.criticos[runa] || 0) + 1; if (k.favoritas.indexOf(runa) < 0 && k.favoritas.length < Math.floor((INT || 0) / 10)) k.favoritas.push(runa); return k; }

  /** El arma con lo que lleva montado. Quien no lleva mejoras recibe la misma definición. La óptica no suma daño: solo permite Apuntar, que ya tiene su +1 (CAP03).
   * arma: {danio, penetracion, sistemaPunteria}; mods: [{trabajo}]; pen: la de la munición cargada, que se suma a la del arma (CAP04d, PREDATOR N-5.2). */
  function armaMontada(arma, mods, pen) { if (!arma || !(mods && mods.length) && !pen) return arma; var a = Object.assign({}, arma, { penetracion: (arma.penetracion || 0) + (pen || 0) });
    (mods || []).forEach(function (m) { var F = CANON.TRABAJOS[m.trabajo], e = F && F.efecto; if (!e) return; if (e.dano) a.danio = (a.danio || 0) + e.dano; if (e.optica) a.optica = e.optica; if (e.nocturno) a.nocturno = true; if (e.vol) a.volExtra = (a.volExtra || 0) + e.vol; }); return a; }
  /** ¿Puede Apuntar a esa distancia? Vale el sistema de puntería propio del arma o la óptica montada. A 50 m justos vale la mirilla. Sin distancia conocida (combate sin plano) se entiende cerca. */
  function puedeApuntar(arma, metros) { if (!arma) return false; if (arma.sistemaPunteria === true) return true; var o = arma.optica, m = metros == null ? 0 : metros; return !!o && (o.hasta == null || m <= o.hasta) && (o.desde == null || m > o.desde); }
  /** Éxitos que añade el zoom inteligente al apuntar, dentro de su alcance. */
  function exitosAlApuntar(arma, metros) { var o = arma && arma.optica, m = metros == null ? 0 : metros; return o && o.exitos && (o.hasta == null || m <= o.hasta) ? o.exitos : 0; }
  /** Pone un cargador fabricado en su arma. Está en el arma o suelto, nunca en los dos. El que llevaba vuelve a quedar suelto. */
  function cargar(D, producto, objeto) { var x = productos(D).filter(function (q) { return q.id === producto; })[0], o = D.objetos[objeto]; if (!x || !o || o.desmontado || x.en || x.para && x.para !== objeto || x.ubicacion && o.ubicacion && x.ubicacion !== o.ubicacion) return false;
    D.productos.forEach(function (q) { if (q.en === objeto) q.en = null; }); x.en = objeto; return true; }
  /** Desmontar un objeto del depósito (propuesta experimental): cierra su ficha, devuelve lo que no se había gastado y deja las piezas sueltas. Una vez. */
  function desguazar(D, id, d10) { var o = D.objetos[id], e = D.fichas[id]; if (!o || o.desmontado) return []; Object.keys(D.proyectos || {}).forEach(function (k) { if (D.proyectos[k].objeto === id) cancelar(D, D.proyectos[k]); }); (D.productos || []).forEach(function (q) { if (q.en === id) q.en = null; }); if (e) { soltar(D, e); delete D.fichas[id]; } return X.desmontar(o, d10).map(function (p) { p.serie = o.serie; return guardarPieza(D, p); }); }

  /** Trabajo largo por semanas de interludio. La obra es un dato simple que se guarda: lo hecho no se pierde aunque se deje a medias. */
  function obra(min) { return { minutos: arriba(num(min, 'minutos')), hechos: 0, semanas: 0 }; }
  /** Dedica una semana (o las horas que se digan, nunca más de 40 por persona). Devuelve los minutos que sobran de esa semana. */
  function semana(ob, horas) { var tiene = lim(horas == null ? DECIDIDO.HORAS_SEMANA : num(horas, 'horas'), 0, DECIDIDO.HORAS_SEMANA) * 60, gasta = Math.min(tiene, ob.minutos - ob.hechos); if (gasta > 0) { ob.hechos += gasta; ob.semanas++; } return tiene - gasta; }
  function estadoVehiculo(pde, total) { var k = pde / total; if (!(k > 0)) return 'destruido'; return CANON.ESTADO_VEHICULO.filter(function (e) { return k <= e[0] + 1e-9; })[0][1]; }

  // ---------- PROPUESTAS ----------
  var X = {
    AVISO: 'Propuesta experimental sin validar por el autor: no es una regla del manual.',
    RADIO_RUNA: { corto: 5, medio: 10 },   // metros. CAP04b §5 dice «corto» y «medio» sin cifra
    /* PDE por familia: valores de trabajo del autor. bld: Blindaje propio propuesto frente a un ataque dirigido al objeto (escala de la cobertura, CAP03) */
    PDE: { fragil: 1, cristal: 2, electronica: 3, herramienta: 5, pistola: 8, arma_larga: 12, arma_pesada: 18, armadura_ligera: 10, armadura_media: 15, armadura_pesada: 25, puerta: 15, puerta_metalica: 30 },
    pde: function (familia, propio) { var v = propio != null ? propio : X.PDE[familia]; if (!(v > 0)) throw new RangeError('sin PDE: ' + familia); return v; },
    /* Estados: los tramos de CAP05b §9 llevados a los cuatro de deterioro.js. «Arma dañada: −1 o −2 éxitos» es CAP03; qué estado lleva cada uno, propuesta */
    NOMBRE_ESTADO: { intacto: 'intacto', 'dañado': 'deteriorado', averiado: 'averiado', destruido: 'destruido' },   // como se le dice al jugador; las claves son las de deterioro.js
    estado: function (pde, total) { var k = pde / total; return k <= 0 ? 'destruido' : k <= 0.5 ? 'averiado' : k <= 0.75 ? 'dañado' : 'intacto'; },
    EXITOS_POR_ESTADO: { intacto: 0, 'dañado': -1, averiado: -2, destruido: null },
    /* Resistencia del material: lo que hay que restar al daño base de un arma antes de que muerda. pdeM2: PDE por sección de 1 m² */
    MATERIAL: { vidrio: { resistencia: 0, pde: 2, bld: 0, cm: 1 }, madera: { resistencia: 1, pde: 10, bld: 1, cm: 4 }, chapa: { resistencia: 3, pde: 15, bld: 2, cm: 0.2 }, metal: { resistencia: 5, pde: 30, bld: 3, cm: 1 }, ladrillo: { resistencia: 5, pde: 30, bld: 3, cm: 12 }, hormigon: { resistencia: 8, pde: 60, bld: 3, cm: 15 } },
    /** Una sección según material y espesor. La tabla vale para el espesor `cm`. Los PDE crecen con el espesor y el área; la resistencia, con la raíz del espesor (el doble de grueso no para el doble). */
    seccion: function (o) { var M = X.MATERIAL[o.material]; if (!M) throw new RangeError('material'); var k = lim(num(o.espesor == null ? M.cm : o.espesor, 'espesor') / M.cm, 0.25, 6), a = num(o.area == null ? 1 : o.area, 'área');
      return { resistencia: Math.round(M.resistencia * Math.sqrt(k)), pde: Math.max(1, Math.round(M.pde * k * a)) }; },
    /** Lo que recibe una sección. El Blindaje de la cobertura ya protege a quien está detrás: aquí no se vuelve a restar. Perforar (Pen ≥ Blindaje de la pieza) deja agujero; no destruye. */
    impacto: function (o) { var M = X.MATERIAL[o.material]; if (!M) throw new RangeError('material'); var ex = Math.max(0, o.exitos || 0), q = ex * Math.max(0, num(o.dano, 'daño') - (o.resistencia == null ? M.resistencia : o.resistencia)), pde = o.pde == null ? M.pde : o.pde, r = Math.max(0, pde - q);
      return { pierde: Math.min(pde, q), pde: r, perfora: ex > 0 && (o.pen || 0) >= M.bld, estado: X.estado(r, o.total || M.pde), destruida: r === 0 }; },
    /* Caídas */
    CAIDA_TOPE: 20, SUPERFICIE: { blanda: -1, normal: 0, rigida: 0, peligrosa: 1 },
    dadosCaida: function (altura, g) { var h = num(altura, 'altura') * num(g == null ? 1 : g, 'gravedad'); return lim(arriba((h - 1) / 2), 0, X.CAIDA_TOPE); },
    /** Dados de daño después de Acrobacias (cada éxito quita 1d6), superficie y amortiguación. o: {altura, g, exitos, superficie, amortiguador:'shock_leg'|'paracaidas'|'ala'} */
    caida: function (o) { var a = o.altura, n = X.dadosCaida(a, o.g); if (!n) return { dados: 0, mitad: false }; if (o.amortiguador === 'paracaidas') return { dados: Math.min(1, n), mitad: false };
      if (o.amortiguador === 'shock_leg' && a * (o.g == null ? 1 : o.g) <= 3) return { dados: 0, mitad: false };   // CAP04e: elimina hasta 3 m, mitad en las mayores
      n = Math.max(0, n + (X.SUPERFICIE[o.superficie || 'normal'] || 0) - Math.max(0, o.exitos || 0)); return { dados: n, mitad: n > 0 && (o.amortiguador === 'shock_leg' || o.amortiguador === 'ala') }; },
    /** Dados con daño progresivo (propuesta del autor, 28/12/2026). Tramos que se suman: hasta 10 m, 1d6 cada 2 m o fracción por encima del primero; de 10 a 20, +1d6 por metro iniciado; desde 20, +2d6 por metro iniciado. Sin tope ni muerte automática. */
    dadosCaidaProgresiva: function (altura, g) { var h = num(altura, 'altura') * num(g == null ? 1 : g, 'gravedad'); return arriba(Math.max(0, Math.min(h, 10) - 1) / 2) + arriba(lim(h - 10, 0, 10)) + 2 * arriba(Math.max(0, h - 20)); },
    /** Reparto dado a dado: cada d6 cae en su propia zona (al azar, o piernas alternas si es voluntaria) y lo que va a la misma zona cuenta como un solo impacto. Añadir un dado nunca baja el daño de ninguna zona: a más altura, siempre igual o peor. */
    repartoPorDado: function (dados, o) { var Z = {}; dados.forEach(function (v, i) { var k = o.voluntaria ? 2 - i % 2 : o.localizar(); Z[k] = (Z[k] || 0) + v; }); return Object.keys(Z).map(function (k) { return { d10: +k, dano: Z[k] }; }); },
    /* Precio AL PÚBLICO según el estado, en % del nuevo. No es lo que cobra quien vende: eso son los canales de CANON.VENTA */
    PRECIO_PUBLICO: { nuevo: 1, usado: 0.75, reacondicionado: 0.6, chatarra: 0.45, desguace: 0.05 },
    /** Reparto antiguo: voluntaria → la mitad a cada pierna, como dos impactos. Accidental → una localización al azar por cada 2d6 (la tabla de CAP03). total: suma de los dados. */
    repartoCaida: function (total, o) { if (!total) return []; if (o.voluntaria) { var m = arriba(total / 2); return [{ zona: 'pierna derecha', dano: m }, { zona: 'pierna izquierda', dano: total - m }].filter(function (e) { return e.dano; }); }
      var k = Math.max(1, arriba(o.dados / 2)), L = []; for (var i = 0; i < k; i++) L.push({ d10: o.localizar(), dano: Math.floor(total / k) + (i < total % k ? 1 : 0) }); return L.filter(function (e) { return e.dano; }); },
    /** Piezas que da desmontar un objeto: una tirada de 1d10 por cada 20 % de PDE que le quede (máximo 5, como los cinco componentes de un vehículo). El objeto desaparece. */
    desmontar: function (obj, d10) { if (!obj || obj.desmontado) return []; var n = arriba(lim(obj.pde / obj.total, 0, 1) * 5), L = []; obj.desmontado = true; for (var i = 0; i < n; i++) { var c = chatarra(d10() + (obj.mod || 0)); if (c !== 'inservible') L.push({ id: obj.id + '/' + i, clase: c, familia: obj.familia || 'varios', procedencia: obj.id, nt: obj.nt == null ? null : obj.nt, estado: 'recuperado', vol: +(obj.vol / 5 || 0).toFixed(2), valor: X.valorPieza(obj.precio, c) }); } return L; },
    /* Reciclaje en kg (30/12/2026). Nada de esto está en el manual: masas por componente, materiales y rendimientos son cifras inventadas para probar. Solo la masa total del vehículo es de CAP05b §1.
       MASA_COMPONENTE: parte de la masa (los % de CAP05b §9 son de PRECIO, no de peso). RENDIMIENTO: lo que se aprovecha de un kilo limpio. LIMPIEZA: cómo llega la chatarra. */
    MASA_COMPONENTE: { casco: 0.6, propulsion: 0.2, control: 0.03, energia: 0.07, resto: 0.1 },
    MATERIALES: { casco: { metal: 0.8, polimero: 0.12, vidrio: 0.08 }, propulsion: { metal: 0.85, conductor: 0.1, polimero: 0.05 }, control: { polimero: 0.5, conductor: 0.3, metal: 0.2 }, energia: { conductor: 0.4, metal: 0.4, polimero: 0.2 }, resto: { polimero: 0.6, metal: 0.25, vidrio: 0.15 } },
    RENDIMIENTO: { metal: 0.85, conductor: 0.9, vidrio: 0.75, polimero: 0.7 }, LIMPIEZA: { clasificada: 1, mezclada: 0.85, contaminada: 0.6 },
    rendimiento: function (familia, limpieza) { var r = X.RENDIMIENTO[familia], l = X.LIMPIEZA[limpieza || 'clasificada']; if (!(r > 0 && r <= 1) || !(l > 0 && l <= 1)) throw new RangeError('rendimiento no válido: ' + familia + ', ' + limpieza); return r * l; },
    /** Kilos por familia de un vehículo de `masa` kg, contando solo los componentes que se funden. Lo que se desmonta para usarlo entero no se funde también. */
    kilos: function (masa, componentes) { var S = {}; num(masa, 'masa'); (componentes || Object.keys(X.MASA_COMPONENTE)).forEach(function (c) { var M = X.MATERIALES[c]; if (!M) throw new RangeError('componente'); Object.keys(M).forEach(function (f) { S[f] = (S[f] || 0) + masa * X.MASA_COMPONENTE[c] * M[f]; }); }); return S; },
    /** Funde: lo que entra es lo que sale más la merma. Nunca sale un componente, solo materia preparada. */
    fundir: function (kg, limpieza) { var o = { util: {}, merma: {} }; Object.keys(kg).forEach(function (f) { var e = num(kg[f], 'kg'), u = e * X.rendimiento(f, limpieza); o.util[f] = u; o.merma[f] = e - u; }); return o; },
    /** Qué falta para una pieza, familia por familia: bruto = (neto − preparado) ÷ rendimiento, hacia arriba; falta = bruto − chatarra. Una familia no suple a otra. rend: rendimiento fijo, para pruebas. */
    materiaQueFalta: function (o) { var L = {}; Object.keys(o.neto).forEach(function (f) { var r = o.rend == null ? X.rendimiento(f, o.limpieza) : o.rend; if (!(r > 0 && r <= 1)) throw new RangeError('rendimiento'); var pr = Math.min(num(o.neto[f], 'neto'), (o.preparado || {})[f] || 0), br = arriba((o.neto[f] - pr) / r), ch = Math.min(br, (o.chatarra || {})[f] || 0);
      L[f] = { preparado: pr, bruto: br, usa: ch, falta: br - ch }; }); return L; },
    /* Recuperación (encargo del autor, 30/12/2026): desguazar puede dar beneficio y ser un oficio. El valor sale del precio de CATÁLOGO del objeto, de su estado y de para qué sirve; lo que pagó el personaje no cuenta.
       VENTA_PIEZA: los canales de CAP05b §11 (mínimo y máximo, en parte del precio de la pieza). TARIFA: 10 % de lo recuperado, mínimo 10 PC, a prueba. HORAS_PIEZA, KG_HORA: supuestos para simular, no reglas. */
    CATEGORIAS: { materia: 'materia prima', funcional: 'componente funcional', averiado: 'componente averiado', especial: 'componente especial', incompatible: 'incompatible', residuo: 'residuo' },
    PARTE_PRECIO: { propulsion: 0.4, casco: 0.2, control: 0.15, energia: 0.15, resto: 0.1 },   // CAP05b §9
    VENTA_PIEZA: { funcional: [0.4, 0.5], averiado: [0.15, 0.25], chatarrero: [0.1, 0.15], negro: 1.1 },
    TARIFA: { parte: 0.1, minimo: 10 }, HORAS_PIEZA: 8, KG_HORA: 100,
    /** 1d10 de CAP05b §10 con sus modificadores ya sumados. */
    salvamento: function (d10) { return d10 <= 2 ? 'destruido' : d10 <= 4 ? 'chatarra' : d10 <= 6 ? 'deteriorado' : d10 <= 8 ? 'danado' : d10 === 9 ? 'funcional' : 'intacto'; },
    /** Qué es lo que se ha sacado. p: {estado, especial, familia, nt, grado}. uso (si se sabe para qué se quiere): {familias, nt, grado}. Un vehículo que vuela pide materia de grado aéreo; la terrestre no le vale. */
    clasificar: function (p, uso) { var e = p.estado; if (e === 'residuo') return 'residuo'; if (e === 'materia' || e === 'destruido') return uso && !X.compatible(p, uso) ? 'incompatible' : 'materia'; if (uso && !X.compatible(p, uso)) return 'incompatible'; if (e === 'chatarra') return 'materia'; if (p.especial) return 'especial'; return e === 'funcional' || e === 'intacto' ? 'funcional' : 'averiado'; },
    compatible: function (p, uso) { return !(uso.familias && p.familia && p.familia !== 'varios' && uso.familias.indexOf(p.familia) < 0) && (uso.nt == null || p.nt == null || p.nt >= uso.nt) && ((uso.grado || 0) <= (p.grado || 0)); },
    /** Lo que pagan por una pieza suelta, [mínimo, máximo] en PC. precio: el de catálogo de ESA pieza. Funcional y dañada tienen comprador; el resto, solo chatarrero. Destruida: nada, salvo fundirla. */
    ventaPieza: function (precio, estado, negro) { num(precio, 'precio'); if (estado === 'destruido') return [0, 0]; var V = X.VENTA_PIEZA, k = estado === 'funcional' || estado === 'intacto' ? V.funcional : estado === 'danado' ? V.averiado : V.chatarrero, f = negro && k !== V.chatarrero ? V.negro : 1; return k.map(function (q) { return Math.floor(precio * q * f + 1e-9); }); },
    /** PC de la materia que sale de fundir una pieza: sus materiales (la mitad de su precio) valorados como chatarra (×0,3) y menos la merma. Mejor material o más NT ya están en su precio de catálogo. */
    valorMateria: function (precio, componente, limpieza) { var M = X.MATERIALES[componente], r = 0; if (!M) throw new RangeError('componente'); Object.keys(M).forEach(function (f) { r += M[f] * X.rendimiento(f, limpieza); }); return Math.floor(num(precio, 'precio') * DECIDIDO.REPARTO.materiales * CANON.ORIGEN.chatarra.factor * r + 1e-9); },
    /** Lo que cobra el servicio. No sale a cuenta si se lleva todo lo recuperado: conviene saberlo antes. */
    tarifa: function (valor) { var t = Math.max(X.TARIFA.minimo, arriba(num(valor, 'valor') * X.TARIFA.parte)); return { pc: t, neto: valor - t, compensa: valor > t }; },
    /** PC de materiales de casco que cubre la materia propia en una reparación. Sin tope por el origen: manda la compatibilidad, los kilos que hacen falta y el ×0,3 de la chatarra. */
    cubreMateria: function (o) { if (!X.compatible(o.origen, { grado: o.destino.grado, nt: o.destino.nt })) return 0; var hace = o.destino.masa * X.MASA_COMPONENTE.casco * (o.dano == null ? 1 : o.dano), total = o.destino.precio * X.PARTE_PRECIO.casco * DECIDIDO.REPARTO.materiales * (o.dano == null ? 1 : o.dano); return Math.floor(total * (1 - CANON.ORIGEN.chatarra.factor) * Math.min(1, num(o.kg, 'kg') / hace) + 1e-9); },
    /** Horas y viajes de un desguace: es lo que lo limita. o: {piezas, kg, carga (kg por viaje), horasViaje, manos} */
    trabajoDesguace: function (o) { var v = o.carga > 0 ? arriba(o.kg / o.carga) : 0; return { viajes: v, horas: +((o.piezas * X.HORAS_PIEZA + (o.kgFundir || 0) / X.KG_HORA) / Math.max(1, o.manos || 1) + v * (o.horasViaje || 0)).toFixed(1) }; },
    /** Lo que vale cada pieza (un quinto del objeto) según la tirada de CAP04d §2: básica como chatarra, funcional y rara como pieza que funciona. */
    valorPieza: function (precio, clase) { var V = X.VENTA_PIEZA; return Math.floor((precio || 0) / 5 * (clase === 'raro' ? V.funcional[1] : clase === 'funcional' ? V.funcional[0] : V.chatarrero[0]) + 1e-9); } };

  return { CANON: CANON, DECIDIDO: DECIDIDO, EXPERIMENTAL: X, HABILIDAD: HABILIDAD, habilidadPara: habilidadPara, habilidadTrabajo: habilidadTrabajo, proyectos: proyectos, productos: productos, faseProyecto: faseProyecto, vivo: vivo, huecos: huecos, impedimentos: impedimentos, armaMontada: armaMontada, puedeApuntar: puedeApuntar, exitosAlApuntar: exitosAlApuntar, proyectar: proyectar, reservar: reservar, avanzar: avanzar, terminar: terminar, cancelar: cancelar, cargar: cargar, pvRuna: pvRuna, sitioRuna: sitioRuna, previaRuna: previaRuna, pulverizar: pulverizar, entintar: entintar, costeRuna: costeRuna, activarRuna: activarRuna, efectoRunas: efectoRunas, radioRuna: radioRuna, zonaRuna: zonaRuna, resonar: resonar, resuena: resuena, bonoRuna: bonoRuna, criticoRuna: criticoRuna, exitosNecesarios: exitosNecesarios, minutos: minutos, coste: coste, chatarra: chatarra, sirve: sirve,
    encargo: encargo, diagnosticar: diagnosticar, ponerPieza: ponerPieza, trabajar: trabajar, comprobar: comprobar, deposito: deposito, guardarPieza: guardarPieza, tienePieza: tienePieza, soltar: soltar, ficha: ficha, primera: primera, resolverSolo: resolverSolo, objeto: objeto, estadoObjeto: estadoObjeto, desguazar: desguazar, obra: obra, semana: semana, estadoVehiculo: estadoVehiculo };
});
