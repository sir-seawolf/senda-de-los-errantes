/* personal.js — lo que una persona toma, se implanta o se pone: fármacos de combate, implantes menores y camuflaje (D35). Solo cuentas: no guarda, no dibuja y no tira por su cuenta.
 * Mismo formato que taller.js: <script> deja window.SENDA_PERSONAL; en Node, require()/import.
 * CANON        = escrito en el manual. Cada entrada dice dónde.
 * PRESENTACION = cómo se nota en el escenario 3D. No es una regla ni cambia una tirada. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica(); else raiz.SENDA_PERSONAL = fabrica();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var DIA = 1440;
  var CANON = {
    /* Anexo A7, Farmacopea §1. asaltos: duración; herida: niveles de Herida que tapa (1, el primero; 2, todos); combate: suma a Combate y Atlética; bajon: a todas las tiradas, una escena */
    FARMACOS: {
      suero_rapido: { nombre: 'Suero Rápido', precio: 200, grado: 0, cura: 6, efecto: 'Cura 1d6 PV al momento.' },
      adrenax: { nombre: 'Adrenax', precio: 300, grado: 1, asaltos: 5, herida: 1, combate: 10, bajon: -10, efecto: '+10 a Combate y Atlética y no notas el primer nivel de Herida durante cinco asaltos. Después, −10 a todo el resto de la escena.' },
      matadolor: { nombre: 'Matadolor Skreen', precio: 500, grado: 2, asaltos: 3, herida: 2, efecto: 'No notas ninguna Herida durante tres asaltos. No cura: al acabar vuelven de golpe, y si debías haber caído, caes.' }
    },
    /* Anexo A7, Adicción: usos antes de tirar CON; cada cuánto hace falta una dosis y qué pasa sin ella */
    ADICCION: { 1: { usos: 5, cada: 7 * DIA, pen: -5 }, 2: { usos: 3, cada: 2 * DIA, pen: -10 } },
    /* CAP04e, tabla de implantes. Un implante por función */
    IMPLANTES: {
      night_eye_1: { nombre: 'Ibis Night-Eye Mk1', funcion: 'ojos', precio: 10000, humanidad: 5, parcial: 0, total: -10, efecto: 'Sin penalizador en oscuridad parcial; −10 a oscuras del todo en vez de −30.' },
      audio_amp: { nombre: 'Ibis Audio-Amp', funcion: 'oidos', precio: 8000, humanidad: 5, escucha: 5, efecto: 'Sin penalizador por ruido de fondo y +5 a las tiradas de escucha.' }
    },
    OSCURIDAD_TOTAL: -30,                                                // CAP03
    CAMUFLAJE: { 1: { precio: 3000, sigilo: 5 }, 2: { precio: 8000, sigilo: 10 } },   // CAP03 y CAP04d, tabla de mejoras de armadura
    PRENDA_CAMUFLAJE: ['ligera', 'gabardina'],                           // «Solo en ligeras y gabardina»
    /* CAP04d, Catálogo Norton §7, y CAP04b, «Sublimar la Distorsión»: Blindaje adicional y precio; 100 g por localización y 500 g el torso. Los grados 25 y superiores no los vende un Norton corriente.
       INTERPRETA: la tabla dice «Precio/vol»; aquí la unidad es la de 100 g, que es como se mide el resto del apartado. El manual no da tirada ni horas para aplicarlo: se vende puesto. */
    TRON: { 5: { nombre: 'Tron-5', blindaje: 1, precio: 10000 }, 15: { nombre: 'Tron-15', blindaje: 2, precio: 100000 } },
    PARTES: { cabeza: { nombre: 'Cabeza', unidades: 1 }, torso: { nombre: 'Torso', unidades: 5 }, brazo_d: { nombre: 'Brazo derecho', unidades: 1 }, brazo_i: { nombre: 'Brazo izquierdo', unidades: 1 }, pierna_d: { nombre: 'Pierna derecha', unidades: 1 }, pierna_i: { nombre: 'Pierna izquierda', unidades: 1 } }
  };
  var PRESENTACION = { OIDO: 18, CADA: 9 };   // metros a los que se intenta oír a alguien y segundos entre una tirada y la siguiente

  /** Lo que lleva alguien encima. Se guarda tal cual. */
  function portador(g) { return g && g.v === 1 && Array.isArray(g.implantes) ? g : { v: 1, humanidad: 100, implantes: [], prenda: null, dosis: {} }; }
  function implantar(Q, id) { var I = CANON.IMPLANTES[id]; if (!I) return { ok: false, motivo: 'no es un implante conocido' };
    if (Q.implantes.some(function (k) { return CANON.IMPLANTES[k] && CANON.IMPLANTES[k].funcion === I.funcion; })) return { ok: false, motivo: 'esa función ya la cubre otro implante' };
    if (Q.humanidad - I.humanidad <= 0) return { ok: false, motivo: 'no queda Humanidad para otro implante' };
    Q.implantes.push(id); Q.humanidad -= I.humanidad; return { ok: true, humanidad: Q.humanidad }; }
  function lleva(Q, id) { return Q.implantes.indexOf(id) >= 0; }
  /** Penalizador que queda a oscuras. grado: 'parcial' (con el que diga la escena) o 'total'. */
  function oscuridad(Q, grado, parcial) { var ojo = lleva(Q, 'night_eye_1') ? CANON.IMPLANTES.night_eye_1 : null; return grado === 'total' ? (ojo ? ojo.total : CANON.OSCURIDAD_TOTAL) : ojo ? ojo.parcial : (parcial || 0); }
  function escucha(Q) { return lleva(Q, 'audio_amp') ? CANON.IMPLANTES.audio_amp.escucha : 0; }
  function vestir(Q, prenda) { if (Q.prenda && Q.prenda.tipo === prenda) return { ok: false, motivo: 'ya la llevas puesta' }; Q.prenda = { tipo: prenda, camuflaje: 0 }; return { ok: true }; }
  function camuflar(Q, nivel) { if (!CANON.CAMUFLAJE[nivel]) return { ok: false, motivo: 'no existe ese nivel' }; if (!Q.prenda || CANON.PRENDA_CAMUFLAJE.indexOf(Q.prenda.tipo) < 0) return { ok: false, motivo: 'hace falta una armadura ligera o una gabardina' };
    if (Q.prenda.camuflaje >= nivel) return { ok: false, motivo: 'ya lleva uno igual o mejor' }; Q.prenda.camuflaje = nivel; return { ok: true }; }
  function sigilo(Q) { var c = Q.prenda && CANON.CAMUFLAJE[Q.prenda.camuflaje]; return c ? c.sigilo : 0; }
  /** Recubrimiento de Tron sobre la armadura que se lleva. El grado mejor sustituye al anterior; no se suman. */
  function precioTron(parte, grado) { var p = CANON.PARTES[parte], g = CANON.TRON[grado]; return p && g ? p.unidades * g.precio : null; }
  function recubrir(Q, parte, grado) { if (precioTron(parte, grado) == null) return { ok: false, motivo: 'no existe ese recubrimiento' }; var T = Q.tron || (Q.tron = {}); if ((T[parte] || 0) >= grado) return { ok: false, motivo: 'esa parte ya lleva uno igual o mejor' }; T[parte] = +grado; return { ok: true }; }
  /** Blindaje que añade, por partes: { torso: 1 }. */
  function tron(Q) { var o = {}; Object.keys(Q.tron || {}).forEach(function (k) { if (CANON.PARTES[k] && CANON.TRON[Q.tron[k]]) o[k] = CANON.TRON[Q.tron[k]].blindaje; }); return o; }
  /** Lo que se acorta la distancia a la que te ven: un punto de Sigilo, una centésima. PRESENTACION. */
  function alcance(Q) { return 1 - sigilo(Q) / 100; }

  /* ---- fármacos en combate ---- F es lo que lleva alguien en la sangre: { on: { id: ronda en la que acaba }, bajon } */
  function sangre() { return { on: {}, bajon: 0 }; }
  function tomar(F, id, ronda) { var f = CANON.FARMACOS[id]; if (!f) throw new RangeError('fármaco desconocido: ' + id); if (f.asaltos) F.on[id] = ronda + f.asaltos; return f; }   // el asalto en que se toma ya cuenta
  function quedan(F, id, ronda) { return Math.max(0, (F.on[id] || 0) - ronda); }
  function pasar(F, ronda) { return Object.keys(F.on).filter(function (id) { if (F.on[id] > ronda) return false; delete F.on[id]; F.bajon = Math.min(F.bajon, CANON.FARMACOS[id].bajon || 0); return true; }); }
  /** El nivel de Herida que se nota. El primero es Herido: a quien está Tullido, Adrenax no le quita nada (igual que la runa Aguante N1). */
  function herida(F, nivel) { var n = Object.keys(F.on).reduce(function (m, id) { return Math.max(m, CANON.FARMACOS[id].herida || 0); }, 0); return n >= 2 || n === 1 && nivel === 'herido' ? 'sano' : nivel; }
  /** Modificadores fijos. que: 'combate' y 'atletica' suman lo del estimulante; cualquier otra, solo el bajón. */
  function fijos(F, que) { var L = []; Object.keys(F.on).forEach(function (id) { var f = CANON.FARMACOS[id]; if (f.combate && (que === 'combate' || que === 'atletica')) L.push({ origen: f.nombre, valor: f.combate }); }); if (F.bajon) L.push({ origen: 'bajón', valor: F.bajon }); return L; }

  /* ---- adicción ---- */
  /** Apunta una dosis. tira: hay que tirar CON ahora; con su resultado se llama a resistir(). Si pasa, la cuenta vuelve a empezar. */
  function dosis(Q, id, minuto) { var g = CANON.FARMACOS[id].grado, A = CANON.ADICCION[g]; if (!A) return { tira: false }; var d = Q.dosis[id] || (Q.dosis[id] = { usos: 0, ultima: 0, adicto: false }); d.usos++; d.ultima = minuto; return { tira: !d.adicto && d.usos >= A.usos }; }
  function resistir(Q, id, exito) { var d = Q.dosis[id]; if (!d) return false; if (exito) d.usos = 0; else d.adicto = true; return d.adicto; }
  function sindrome(Q, minuto) { return Object.keys(Q.dosis).reduce(function (p, id) { var d = Q.dosis[id], A = CANON.ADICCION[CANON.FARMACOS[id].grado]; return d.adicto && minuto - d.ultima > A.cada ? Math.min(p, A.pen) : p; }, 0); }

  return { CANON: CANON, PRESENTACION: PRESENTACION, portador: portador, implantar: implantar, lleva: lleva, oscuridad: oscuridad, escucha: escucha, vestir: vestir, camuflar: camuflar, precioTron: precioTron, recubrir: recubrir, tron: tron, sigilo: sigilo, alcance: alcance,
    sangre: sangre, tomar: tomar, quedan: quedan, pasar: pasar, herida: herida, fijos: fijos, dosis: dosis, resistir: resistir, sindrome: sindrome };
});
