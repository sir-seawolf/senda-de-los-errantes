/* robots.js — bots y droides que se encuentran, se identifican, se reparan y se venden. Solo cuentas: no guarda, no dibuja, no cobra y no mueve el reloj. SENDA_ROBOTICA en la página.
 * Un robot recuperado es una pieza más de D.productos (clase «robot»): pesa, se carga, viaja y se identifica con las mismas funciones que una pieza de vehículo (vehiculos.js). Aquí solo está lo suyo.
 * REGLAS: CAP07 §5 (tabla de robots) y «Droideum»: ficha DB-1, estados de daño y Salvamento 1d10. Arreglo: CAP04d §4 (Mecánica o Cibertecnología, herramientas y repuestos), con las cuentas de taller.js.
 * INTERPRETA: la tabla de Salvamento y los estados son los del DB-1; se aplican a los demás en proporción a sus PV. Un PV perdido se arregla como un PDE: una hora.
 * SUPUESTO: el manual solo da el peso del DB-1 (15–25 kg). Los otros dos están a prueba. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica(require('./taller.js')); else raiz.SENDA_ROBOTICA = fabrica(raiz.SENDA_TALLER);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (T) {
  'use strict';
  /* Otro modelo es otra línea. El Droide Enorme no está: no se traslada entero. El de combate espera a tener encuentro propio */
  var TIPOS = {
    bot_basico: { nombre: 'Bot Básico', F: 10, A: 10, P: 10, pv: 20, bld: 0, precio: 5000, kg: [15, 25] },
    droideum_db1: { nombre: 'Droideum DB-1', F: 20, A: 20, P: 30, pv: 20, bld: 1, precio: 10000, kg: [15, 25] },
    soporte_tecnico: { nombre: 'Droide de Soporte Técnico', F: 15, A: 25, P: 30, pv: 40, bld: 0, precio: 25000, kg: [40, 60] } };
  var SALVAMENTO = [[2, 0, 0], [4, 0.1, 0.3], [6, 0.4, 0.6], [8, 0.7, 0.9], [10, 1, 1]];   // 1d10: hasta, PV mínimo y máximo
  var arriba = function (v) { return Math.ceil(v - 1e-9); };
  /** PV que le quedan. */
  function pv(p) { return Math.round(p.pct * TIPOS[p.modelo].pv); }
  /** Estado según los PV: operativo 15–20 de 20, dañado 8–14, crítico 1–7, inactivo 0. */
  function estado(p) { return p.pct >= 0.75 ? 'operativo' : p.pct >= 0.4 ? 'danado' : p.pct > 0 ? 'critico' : 'inactivo'; }
  /** Lo que queda de uno abandonado. r: azar con semilla. o: {tipos, id}. Los destruidos se repiten: de ellos solo queda chatarra y el sitio no sería un hallazgo. */
  function encontrado(r, o) { var L = o.tipos || Object.keys(TIPOS), k = L[Math.floor(r() * L.length)], t = TIPOS[k], f, d; do { d = 1 + Math.floor(r() * 10); f = SALVAMENTO.filter(function (q) { return d <= q[0]; })[0]; } while (!f[2]);
    return { modelo: k, pct: Math.max(1, Math.round((f[1] + (f[2] - f[1]) * r()) * t.pv)) / t.pv, kg: t.kg[0] + Math.round(r() * (t.kg[1] - t.kg[0])), semilla: 1 + Math.floor(r() * 99999), id: o.id || null }; }
  /** Pasa a ser del jugador: una pieza del depósito, sin identificar y donde estaba. */
  function adquirir(D, q, o) { var t = TIPOS[q.modelo], p = { id: 'f' + (++D.n), serie: q.id, nombre: t.nombre, clase: 'robot', modelo: q.modelo, pct: q.pct, averia: null, precio: t.precio, kg: q.kg, origen: 'recuperado', procedencia: q.id, fabricante: null, titular: o.titular || null, ubicacion: o.ubicacion || null, en: null, sabido: 0, semilla: q.semilla, minuto: o.minuto == null ? null : o.minuto }; T.productos(D).push(p); return p; }

  // ---------- arreglo ----------
  /** Formas de arreglarlo uno mismo: [{id, pc, averia}]. Lo improvisado puede averiarse y no se vende como bueno. */
  function opciones(p) { return p.pct >= 1 || p.obra ? [] : ['nuevas', 'chatarra'].map(function (o) { var c = T.coste({ precio: p.precio, perdidos: 1 - p.pct, total: 1, propio: true, origen: o }); return { id: o, pc: c.total, averia: c.averia }; }); }
  /** Pone los repuestos. Quien llama cobra `pc` en el mismo paso. */
  function empezar(p, op) { var o = opciones(p).filter(function (q) { return q.id === op; })[0], t = TIPOS[p.modelo], n = t.pv - pv(p); if (!o || p.en) return null; p.obra = T.diagnosticar(T.encargo({ id: p.id + ':arreglo', objeto: p.id, tipo: 'droide', perdidos: n, total: t.pv, piezas: 0 })); p.obra.como = op; p.obra.pc = o.pc; p.obra.averia = o.averia; p.obra.debe = 0; return o; }
  /** Antes de tocarlo se puede dejar: se devuelve lo pagado. */
  function dejar(p) { var e = p.obra; if (!e || e.intentos) return null; delete p.obra; return { pc: e.pc }; }
  /** Un intento. t: resultado de reglas.interpretar; valor: Mecánica o Cibertecnología, la mejor. La pifia estropea repuestos: +25 %, y hasta reponerlos (saldar) no se sigue. */
  function trabajar(p, t, valor, minuto) { var e = p.obra; if (!e) return { ok: false, motivo: 'faltan los repuestos' }; if (e.debe) return { ok: false, motivo: 'hay que reponer lo estropeado' }; var r = T.trabajar(e, t, valor); if (!r.ok) return r;
    if (r.pifia) { e.debe = arriba(e.pc * (T.CANON.PIFIA_COSTE - 1)); r.debe = e.debe; }
    if (r.hecho) { p.pct = 1; p.averia = e.averia; p.origen = e.como === 'chatarra' ? 'chatarra' : 'restaurada'; delete p.sabido; delete p.obra; p.arreglos = (p.arreglos || []).concat({ como: e.como, por: p.titular, minuto: minuto == null ? null : minuto + r.minutos }).slice(-10); } return r; }
  function saldar(p) { var e = p.obra, pc = e && e.debe || 0; if (pc) { e.debe = 0; e.pc += pc; } return pc; }

  return { TIPOS: TIPOS, SALVAMENTO: SALVAMENTO, pv: pv, estado: estado, encontrado: encontrado, adquirir: adquirir, opciones: opciones, empezar: empezar, dejar: dejar, trabajar: trabajar, saldar: saldar };
});
