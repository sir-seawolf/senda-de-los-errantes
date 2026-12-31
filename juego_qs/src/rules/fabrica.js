/* fabrica.js — reciclar piezas en kilos y fabricar un plano con replicador e impresora. Solo cuentas: no guarda, no dibuja, no cobra y no mueve el reloj; devuelve los minutos.
 * Todo vive en el depósito del Taller: D.materia (kilos), D.ordenes, D.maquinas y el resultado en D.productos.
 * EXPERIMENTAL (REPARACION §11.4). El manual no da kilos por componente ni ritmos de máquina: los SUPUESTOS son de este archivo, para probar, y cada uno se cambia en su línea.
 * El tiempo lo pone el reloj de quien llama: alDia() pone al día la orden mientras el personaje hace otra cosa; siguiente() espera al próximo suceso.
 * Las averías salen del desgaste de la máquina, no de las órdenes: partir o juntar trabajo no cambia nada (D30).
 * El replicador prepara la materia; la impresora solo trabaja con el replicador en marcha. Una avería guarda la fase y lo hecho: al seguir no se gasta otra vez. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica(require('./taller.js'), require('./planos.js'), require('./reglas.js')); else raiz.SENDA_FABRICA = fabrica(raiz.SENDA_TALLER, raiz.SENDA_PLANOS, raiz.SENDA_REGLAS);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (T, P, R) {
  'use strict';
  var X = T.EXPERIMENTAL, SUPUESTOS = {
    KG_PIEZA: { circuito: 0.5, electronica: 1.5, varios: 4, mecanismo: 5, propulsion: 10 },   // kilos de un componente suelto, según lo que es
    DE: { mecanismo: 'propulsion', propulsion: 'propulsion', electronica: 'control', circuito: 'control', varios: 'resto' },   // de qué está hecho: tabla MATERIALES de §11.4
    /* kg por hora (D30). horas: las que trabaja de media entre averías, revisada y en buen estado */
    IMPRESORAS: { personal: { nombre: 'personal', kg: 1, horas: 50 }, taller: { nombre: 'de taller', kg: 5, horas: 100 }, industrial: { nombre: 'industrial', kg: 25, horas: 200 } },
    LUGAR: { ep9: 'industrial' },   // qué impresora hay en cada sitio; si no consta, personal
    REVISION: 100,      // horas de uso sin revisar que doblan el riesgo
    MATERIAL: { metal: 1, conductor: 1, polimero: 0.8, vidrio: 1.3 },   // cuánto castiga la máquina cada familia
    DETERIORO: 0.1,     // estado que pierde en cada avería; una revisión se lo devuelve
    REVISAR: 60,        // minutos de una revisión
    ARREGLO: 240 };     // minutos que tarda el servicio en arreglarlo. La máquina es suya: no se cobra
  var g = function (v) { return Math.round(v * 1000) / 1000; }, mas = function (o, f, v) { o[f] = g((o[f] || 0) + v); if (o[f] < 0.0005) delete o[f]; };
  function materia(D) { var M = D.materia || (D.materia = {}); M.preparada = M.preparada || {}; M.chatarra = M.chatarra || {}; return M; }

  /** Kilos por familia de una pieza suelta, o null si no se recicla (la tinta, o algo que no se sabe de qué es). */
  function kilosDe(p) { var c = SUPUESTOS.DE[p.familia], k = {}; if (!c) return null; Object.keys(X.MATERIALES[c]).forEach(function (f) { k[f] = g(X.MATERIALES[c][f] * SUPUESTOS.KG_PIEZA[p.familia]); }); return k; }
  /** Convierte una pieza LIBRE del depósito en chatarra clasificada. No tiene vuelta. Lo reservado o montado no está en D.piezas y no se puede tocar. */
  function reciclar(D, id) { var i = D.piezas.findIndex(function (p) { return p.id === id; }), k = i >= 0 && kilosDe(D.piezas[i]); if (!k) return null; var p = D.piezas.splice(i, 1)[0], M = materia(D); Object.keys(k).forEach(function (f) { mas(M.chatarra, f, k[f]); }); return { pieza: p, kg: k }; }

  function ordenes(D) { return D.ordenes || (D.ordenes = {}); }
  function viva(D, lugar) { var L = D.ordenes || {}; return Object.keys(L).map(function (k) { return L[k]; }).filter(function (o) { return o.lugar === lugar && (o.fase === 'preparar' || o.fase === 'imprimir'); })[0] || null; }
  /** La máquina de un sitio. uso: minutos desde la última revisión; riesgo: desgaste acumulado; aguante: a cuánto se rompe. El aguante sale de la semilla y queda guardado: recargar no lo cambia. */
  function maquina(D, lugar, semilla) { var L = D.maquinas || (D.maquinas = {}), m = L[lugar] || (L[lugar] = { replicador: 'listo' });
    if (m.aguante == null) { m.semilla = m.semilla || String(semilla || Math.random()); m.clase = m.clase || SUPUESTOS.LUGAR[lugar] || 'personal'; m.averias = m.averias || 0; m.estado = m.estado || 1; m.riesgo = 0; if (m.uso == null) m.uso = SUPUESTOS.LUGAR[lugar] ? Math.floor(dado(m.semilla + '/uso') * SUPUESTOS.REVISION * 60) : 0; m.aguante = -Math.log(1 - dado(m.semilla + '/' + m.averias)); } return m; }
  function dado(s) { var h = 2166136261, i; for (i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return R.rngConSemilla(h >>> 0)(); }   // rngConSemilla solo admite números
  var ritmo = function (m) { return SUPUESTOS.IMPRESORAS[m.clase]; };
  /** Desgaste por minuto sin contar el uso: máquina, estado y material. */
  function dureza(m, o) { var k = 0, t = 0; Object.keys(o.reserva).forEach(function (f) { k += o.reserva[f].neto; t += o.reserva[f].neto * SUPUESTOS.MATERIAL[f]; }); return (k ? t / k : 1) * (2 - m.estado) / (ritmo(m).horas * 60); }
  /** Desgaste de n minutos seguidos: crece con el uso desde la última revisión. Solo depende del total trabajado. */
  function desgaste(m, o, n) { var U = SUPUESTOS.REVISION * 60; return dureza(m, o) * (n + (2 * m.uso * n + n * n) / (2 * U)); }
  /** Minutos que le quedan antes de romperse con este trabajo. */
  function aguanta(m, o) { var U = SUPUESTOS.REVISION * 60, c = Math.max(0, m.aguante - m.riesgo) / dureza(m, o), b = 1 + m.uso / U; return U * (Math.sqrt(b * b + 2 * c / U) - b); }
  /** Cómo está, para enseñarlo: {clase, kg, horas desde la revisión, pide: toca revisarla}. */
  function comoEsta(D, lugar) { var m = maquina(D, lugar); return { clase: ritmo(m).nombre, kg: ritmo(m).kg, horas: Math.floor(m.uso / 60), pide: m.uso >= SUPUESTOS.REVISION * 60, averias: m.averias }; }
  /** Revisarla: solo parada y sin orden. Devuelve los minutos, o 0 si no se puede. */
  function revisar(D, lugar) { var m = maquina(D, lugar); if (m.replicador !== 'listo' || viva(D, lugar)) return 0; m.uso = 0; m.estado = 1; return SUPUESTOS.REVISAR; }
  /** Por qué no se puede fabricar ya. [{id, texto?, familia?, falta?}]; vacío: se puede. */
  function impide(D, plano, lugar) { var L = [], p = P.limpio(plano), b; if (!P.encaje(p).bien) L.push({ id: 'encaje' }); if (viva(D, lugar)) L.push({ id: 'ocupada' }); if (maquina(D, lugar).replicador !== 'listo') L.push({ id: 'averia' }); b = P.presupuesto(D, p); if (!b.fabricar) L.push({ id: 'hecho' }); Object.keys(b.familias).forEach(function (f) { if (b.familias[f].falta > 0) L.push({ id: 'falta', familia: f, falta: b.familias[f].falta }); }); return L; }
  /** Abre la orden y aparta su material: nadie más puede usarlo. falla: {fase, parte 0–1} o null; la decide quien llama, una vez, y queda guardada. */
  function empezar(D, id, d) { var v = P.plano(D, id); if (!v || impide(D, v, d.lugar).length) return null; var p = P.limpio(v), b = P.presupuesto(D, p), M = materia(D), R = {}, bruto = 0, neto = 0, KG = ritmo(maquina(D, d.lugar)).kg; Object.keys(b.familias).forEach(function (f) { var q = b.familias[f], n = g(b.neto[f]); R[f] = { neto: n, preparada: g(q.preparado), bruto: q.bruto }; bruto += q.bruto; neto += n; mas(M.preparada, f, -q.preparado); mas(M.chatarra, f, -q.usa); });
    var o = { v: 1, id: 'o' + (++D.n), lugar: d.lugar, plano: v.id, rev: v.rev, panel: p, n: b.fabricar, reserva: R, minutos: { preparar: Math.ceil(bruto / X.KG_HORA * 60), imprimir: Math.max(1, Math.ceil(neto / KG * 60)) }, exacto: { preparar: bruto / X.KG_HORA * 60, imprimir: neto / KG * 60 }, fase: bruto > 0 ? 'preparar' : 'imprimir', hecho: 0, falla: d.falla || null, minuto: d.minuto == null ? null : d.minuto, resultado: [], visto: d.minuto == null ? null : d.minuto }; return ordenes(D)[o.id] = o; }
  var parte = function (o) { return o.hecho / o.minutos[o.fase]; }, util = function (o, f) { return o.reserva[f].bruto * X.rendimiento(f); };
  function entrega(D, o, n) { for (var i = 0; i < n; i++) { var q = { id: 'f' + (++D.n), nombre: o.panel.nombre, clase: 'panel', familia: 'carroceria', panel: Object.assign({}, o.panel, { cantidad: 1 }), kg: g(P.masa(o.panel).total), procedencia: o.id, ubicacion: o.lugar, fabricante: null, calidad: null, titular: null, en: null }; T.productos(D).push(q); o.resultado.push(q.id); } }
  /** Trabaja hasta acabar la fase, los minutos que se den o la avería. {ok, minutos, fin: fase acabada|null, averia}. */
  function avanzar(D, o, min) { if (!o || o.fase !== 'preparar' && o.fase !== 'imprimir') return { ok: false, motivo: 'cerrada' }; var m = maquina(D, o.lugar); if (m.replicador !== 'listo') return { ok: false, motivo: 'averia' }; var total = o.minutos[o.fase], x = o.falla, rompe = x && !x.hecha && x.fase === o.fase && total > 1, tope = rompe ? Math.max(o.hecho, Math.min(total - 1, Math.max(1, Math.round(total * x.parte)))) : total, paso = Math.max(0, Math.min(min == null ? tope : min, tope - o.hecho)), f = o.fase;
    var e = o.exacto ? o.exacto[f] / total : 1, queda = aguanta(m, o) / (e || 1), gasta = queda <= paso; if (gasta) paso = Math.max(1, Math.ceil(queda)); o.hecho += paso; m.riesgo += desgaste(m, o, paso * e); m.uso += paso * e;
    if (gasta && !rompe && o.hecho < total) { parar(m); return { ok: true, minutos: paso, fin: null, averia: true }; }
    if (o.hecho < tope) return { ok: true, minutos: paso, fin: null, averia: false }; if (rompe) { x.hecha = true; m.replicador = 'averiado'; return { ok: true, minutos: paso, fin: null, averia: true }; }
    if (f === 'preparar') { Object.keys(o.reserva).forEach(function (k) { var q = o.reserva[k], sobra = util(o, k) - (q.neto - q.preparada); if (q.bruto > 0 && sobra > 0) mas(materia(D).preparada, k, sobra); }); o.fase = 'imprimir'; o.hecho = 0; } else { entrega(D, o, o.n); o.fase = 'lista'; } if (gasta) parar(m); return { ok: true, minutos: paso, fin: f, averia: gasta }; }
  function parar(m) { m.replicador = 'averiado'; m.averias++; m.estado = Math.max(0.5, m.estado - SUPUESTOS.DETERIORO); m.aguante = null; }
  function arreglar(D, lugar) { var m = maquina(D, lugar); if (m.replicador === 'listo') return 0; m.replicador = 'listo'; m.arregla = null; return SUPUESTOS.ARREGLO; }
  /** Trabaja sola hasta el minuto «ahora», con sus averías y arreglos. Devuelve lo que ha pasado: [{que: 'preparar'|'imprimir'|'averia'|'arreglo', minuto, panel}]. */
  function alDia(D, lugar, ahora) { var S = [], m = maquina(D, lugar), o, t, r; for (;;) { o = viva(D, lugar); if (o && o.visto == null) o.visto = ahora; t = o ? o.visto : ahora;
      if (m.replicador !== 'listo') { if (m.arregla == null) m.arregla = t + SUPUESTOS.ARREGLO; if (m.arregla > ahora) { if (o) o.visto = ahora; return S; } t = Math.max(t, m.arregla); arreglar(D, lugar); if (o) o.visto = t; S.push({ que: 'arreglo', minuto: t }); continue; }
      if (!o || t >= ahora) return S; r = avanzar(D, o, ahora - t); if (!r.ok) return S; o.visto = t += r.minutos; if (r.averia) m.arregla = t + SUPUESTOS.ARREGLO; if (r.fin) S.push({ que: r.fin, minuto: t, panel: o.panel, n: o.n }); if (r.averia) S.push({ que: 'averia', minuto: t }); } }
  /** Esperar junto a ella hasta lo próximo que pase: fin de fase, avería o arreglo. {ok, minutos, fase, de, a, fin, averia, panel} o {arreglo, minutos}. */
  function siguiente(D, lugar, ahora) { var m = maquina(D, lugar), o = viva(D, lugar), n, f, de, r; if (m.replicador !== 'listo') { n = Math.max(0, m.arregla == null ? SUPUESTOS.ARREGLO : m.arregla - ahora); arreglar(D, lugar); if (o) o.visto = ahora + n; return { arreglo: 1, minutos: n }; } if (!o) return null;
    f = o.fase; de = o.hecho / o.minutos[f]; r = avanzar(D, o); o.visto = ahora + r.minutos; if (r.averia) m.arregla = o.visto + SUPUESTOS.ARREGLO; r.fase = f; r.de = de; r.a = r.fin ? 1 : o.hecho / o.minutos[f]; r.panel = o.panel; return r; }
  /** Para la orden. Lo que no ha entrado vuelve como estaba; lo ya preparado, preparado; las piezas acabadas se entregan; la que estaba a medias se pierde. */
  function cancelar(D, o) { if (!o || o.fase !== 'preparar' && o.fase !== 'imprimir') return null; var M = materia(D), k = parte(o), hechas = o.fase === 'imprimir' ? Math.floor(k * o.n + 1e-9) : 0, merma = {};
    Object.keys(o.reserva).forEach(function (f) { var q = o.reserva[f]; if (o.fase === 'preparar') { mas(M.chatarra, f, q.bruto * (1 - k)); mas(M.preparada, f, q.preparada + util(o, f) * k); } else { mas(M.preparada, f, q.neto * (1 - k)); merma[f] = g(q.neto * (k - hechas / o.n)); } }); entrega(D, o, hechas); o.fase = 'cancelada'; return { hechas: hechas, merma: merma }; }

  /** Montar en un bastidor: un hueco, una pieza; una pieza, un sitio. */
  function sitio(lugar, p) { return [lugar, p.destino, p.punto, p.lado].join('/'); }
  function producto(D, id) { return (D.productos || []).filter(function (q) { return q.id === id && q.panel; })[0] || null; }
  function montado(D, s) { return (D.productos || []).filter(function (q) { return q.en === s; })[0] || null; }
  function montar(D, id, lugar) { var q = producto(D, id), s = q && sitio(lugar, q.panel); if (!q || q.en || montado(D, s) || !P.encaje(P.limpio(q.panel)).bien) return false; q.en = s; return true; }
  function desmontar(D, id) { var q = producto(D, id); if (!q || !q.en) return false; q.en = null; return true; }

  return { SUPUESTOS: SUPUESTOS, materia: materia, kilosDe: kilosDe, reciclar: reciclar, ordenes: ordenes, viva: viva, maquina: maquina, impide: impide, empezar: empezar, avanzar: avanzar, arreglar: arreglar, alDia: alDia, siguiente: siguiente, revisar: revisar, comoEsta: comoEsta, cancelar: cancelar, sitio: sitio, producto: producto, montado: montado, montar: montar, desmontar: desmontar };
});
