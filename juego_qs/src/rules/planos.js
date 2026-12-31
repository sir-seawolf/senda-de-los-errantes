/* planos.js — diseñar una pieza: medidas, encaje en su hueco, masa y material que falta. Solo cuentas: no dibuja ni guarda por su cuenta.
 * Los planos viven en el depósito del Taller (D.planos), junto a piezas y proyectos: no hay otro inventario. El faltante es T.EXPERIMENTAL.materiaQueFalta (REPARACION §11.4).
 * PROPUESTA. El manual da masa, plazas y huecos de un vehículo, no las medidas de su carrocería: los huecos, anclajes, holguras y la masa de los soportes son de este archivo.
 * Las densidades son las reales de cada material. Forma, perfil y acabado no dan protección, velocidad ni capacidad.
 * Otro vehículo u otro hueco se añade en DESTINOS, sin programar. Diseñar y guardar no cuesta nada. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica(require('./taller.js')); else raiz.SENDA_PLANOS = fabrica(raiz.SENDA_TALLER);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (T) {
  'use strict';
  /* x hacia delante, y hacia arriba. Medidas del hueco y posiciones en cm desde su centro, vistas desde fuera por el lado derecho; el izquierdo es su reflejo.
     forma y situación, en metros, solo para dibujar: cuerpo [x,y,z,largo,alto,ancho], ruedas [x,y,z,radio,grosor] */
  var DESTINOS = {
    ligera_n1: { nombre: 'Base ligera N1', masa: 500, nt: null,
      forma: { cuerpo: [[0, 0.62, 0, 2.9, 0.5, 1.36], [-0.15, 1.12, 0, 1.3, 0.5, 1.16]], ruedas: [[0.98, 0.34, 0.72, 0.34, 0.24], [-0.98, 0.34, 0.72, 0.34, 0.24], [0.98, 0.34, -0.72, 0.34, 0.24], [-0.98, 0.34, -0.72, 0.34, 0.24]] },
      puntos: { costado: { nombre: 'Costado', lados: true, en: [-0.2, 0.64, 0.68], ancho: 90, alto: 45, fondo: 3, soporte: 'grapa', anclajes: [[-38, 17], [38, 17], [38, -17], [-8, -17]], estorbos: [{ nombre: 'el paso de rueda', x: -45, y: -22.5, ancho: 20, alto: 12 }] },
        motor: { nombre: 'Cubierta del motor', arriba: true, en: [1.0, 0.87, 0], ancho: 80, alto: 100, fondo: 4, soporte: 'perno', anclajes: [[-35, 45], [35, 45], [-35, 0], [35, 0], [-35, -45], [35, -45]], estorbos: [] } } },
    media_n2: { nombre: 'Base media N2', masa: 1500, nt: null,
      forma: { cuerpo: [[0, 0.85, 0, 4.6, 0.8, 1.8], [-0.35, 1.6, 0, 3.1, 0.75, 1.66]], ruedas: [[1.5, 0.42, 0.93, 0.42, 0.28], [-1.5, 0.42, 0.93, 0.42, 0.28], [1.5, 0.42, -0.93, 0.42, 0.28], [-1.5, 0.42, -0.93, 0.42, 0.28]] },
      puntos: { puerta: { nombre: 'Puerta de carga', lados: true, en: [-0.3, 0.98, 0.9], ancho: 120, alto: 70, fondo: 5, soporte: 'perno', anclajes: [[-54, 29], [22, 29], [54, -29], [-54, -29], [0, -29], [54, 0]], estorbos: [{ nombre: 'la bisagra', x: 48, y: 25, ancho: 12, alto: 10 }] } } } };
  /* familia: la del reciclaje. densidad en kg/m³. mm: grosores que se ofrecen */
  var MATERIALES = { acero: { nombre: 'Chapa de acero', familia: 'metal', densidad: 7850, mm: [0.8, 3] }, aluminio: { nombre: 'Aluminio', familia: 'metal', densidad: 2700, mm: [1, 5] }, policarbonato: { nombre: 'Policarbonato', familia: 'polimero', densidad: 1200, mm: [2, 8] } };
  /* alto: lo que separa el panel del bastidor (cm). kg: por unidad, supuesto */
  var SOPORTES = { grapa: { nombre: 'Grapa', alto: 1.5, kg: 0.1, familia: 'metal' }, perno: { nombre: 'Perno con casquillo', alto: 3, kg: 0.2, familia: 'metal' } };
  var PERFILES = { liso: 'Liso', nervado: 'Nervado', plegado: 'Con pliegue' }, ACABADOS = { crudo: 'Sin pintar', gris: 'Gris taller', arena: 'Arena', rojo: 'Rojo óxido', azul: 'Azul muelle' }, ESQUINAS = { tras_abajo: 'Atrás, abajo', del_abajo: 'Delante, abajo', tras_arriba: 'Atrás, arriba', del_arriba: 'Delante, arriba' };
  var LIMITE = { ancho: [20, 200], alto: [15, 150], recorte: [0, 60], cantidad: [1, 8] }, HOLGURA = { min: 0.2, max: 0.8 }, BORDE = 2, REVISIONES = 20, CAMPOS = ['nombre', 'destino', 'punto', 'lado', 'ancho', 'alto', 'grosor', 'recorte', 'esquina', 'material', 'soporte', 'perfil', 'acabado', 'cantidad'];

  var entre = function (v, r, n) { v = Number(v); return Number.isFinite(v) ? Math.max(r[0], Math.min(r[1], v)) : n; }, uno = function (v, o, n) { return Object.prototype.hasOwnProperty.call(o, v) ? v : n || Object.keys(o)[0]; }, dec = function (v, n) { return +v.toFixed(n); };
  /** El plano con todo en su sitio: lo que falte o no exista toma un valor válido. No corrige lo que no encaja: eso lo dice encaje(). */
  function limpio(d) { d = d || {}; var de = uno(d.destino, DESTINOS), P = DESTINOS[de].puntos, pu = uno(d.punto, P), H = P[pu], m = uno(d.material, MATERIALES), M = MATERIALES[m];
    return { nombre: String(d.nombre || '').trim().slice(0, 40) || H.nombre, destino: de, punto: pu, lado: H.lados && d.lado === 'izquierdo' ? 'izquierdo' : H.lados ? 'derecho' : 'unico', ancho: dec(entre(d.ancho, LIMITE.ancho, H.ancho), 1), alto: dec(entre(d.alto, LIMITE.alto, H.alto), 1), grosor: dec(entre(d.grosor, M.mm, M.mm[0]), 1), recorte: dec(entre(d.recorte, LIMITE.recorte, 0), 1),
      esquina: uno(d.esquina, ESQUINAS), material: m, soporte: uno(d.soporte, SOPORTES), perfil: uno(d.perfil, PERFILES), acabado: uno(d.acabado, ACABADOS), cantidad: Math.round(entre(d.cantidad, LIMITE.cantidad, 1)) }; }
  /** El hueco tal como se ve desde fuera por ese lado. */
  function hueco(p) { var H = DESTINOS[p.destino].puntos[p.punto], s = p.lado === 'izquierdo' ? -1 : 1; return { ancho: H.ancho, alto: H.alto, fondo: H.fondo, soporte: H.soporte, anclajes: H.anclajes.map(function (a) { return [a[0] * s, a[1]]; }), estorbos: H.estorbos.map(function (e) { return { nombre: e.nombre, x: s > 0 ? e.x : -e.x - e.ancho, y: e.y, ancho: e.ancho, alto: e.alto }; }) }; }
  /** Contorno de la chapa, en cm y en orden. «Delante» es siempre el morro: visto desde la izquierda queda al otro lado. */
  function contorno(p) { var a = p.ancho / 2, b = p.alto / 2, c = Math.min(p.recorte, p.ancho - 1, p.alto - 1), sx = (p.esquina.indexOf('del') === 0 ? 1 : -1) * (p.lado === 'izquierdo' ? -1 : 1), sy = p.esquina.indexOf('arriba') > 0 ? 1 : -1;
    if (!(c > 0)) return [[-a, -b], [a, -b], [a, b], [-a, b]]; var L = [[sx * (a - c), sy * b], [sx * a, sy * (b - c)], [sx * a, -sy * b], [-sx * a, -sy * b], [-sx * a, sy * b]]; return superficie(L) < 0 ? L.reverse() : L; }
  function superficie(L) { var s = 0; L.forEach(function (q, i) { var r = L[(i + 1) % L.length]; s += q[0] * r[1] - r[0] * q[1]; }); return s / 2; }
  /** Distancia con signo de un punto al borde de un contorno convexo: positiva, dentro. */
  function dentro(L, x, y) { return Math.min.apply(null, L.map(function (q, i) { var r = L[(i + 1) % L.length], dx = r[0] - q[0], dy = r[1] - q[1]; return (dx * (y - q[1]) - dy * (x - q[0])) / Math.hypot(dx, dy); })); }
  /** Parte de la chapa que cae encima de un rectángulo, en cm². */
  function pisa(L, e) { [[0, 1, e.x], [0, -1, e.x + e.ancho], [1, 1, e.y], [1, -1, e.y + e.alto]].forEach(function (k) { var S = []; L.forEach(function (q, i) { var r = L[(i + 1) % L.length], a = (q[k[0]] - k[2]) * k[1], b = (r[k[0]] - k[2]) * k[1]; if (a >= 0) S.push(q); if (a * b < 0) { var t = a / (a - b); S.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]); } }); L = S; }); return L.length > 2 ? Math.abs(superficie(L)) : 0; }

  /** ¿Encaja? fallos: [{id, texto}]; sin fallos, encaja. anclajes y estorbos llevan su estado, para pintarlos. */
  function encaje(p) { var H = hueco(p), L = contorno(p), F = [], falla = function (id, t) { F.push({ id: id, texto: t }); }, cm = function (v) { return String(dec(v, 1)).replace('.', ','); };
    [['ancho', 'de ancho'], ['alto', 'de alto']].forEach(function (k) { var h = dec((H[k[0]] - p[k[0]]) / 2, 2); if (h < HOLGURA.min) falla(k[0], h < 0 ? 'Sobran ' + cm(-h * 2) + ' cm ' + k[1] + '.' : 'Va demasiado justo ' + k[1] + ': deja al menos ' + cm(HOLGURA.min) + ' cm por lado.'); else if (h > HOLGURA.max) falla(k[0], 'Queda suelto: ' + cm(h) + ' cm de hueco por lado ' + k[1] + '; el máximo es ' + cm(HOLGURA.max) + '.'); });
    var fondo = p.grosor / 10 + SOPORTES[p.soporte].alto; if (fondo > H.fondo + 1e-9) falla('fondo', 'Sobresale: panel y soporte suman ' + cm(fondo) + ' cm y el hueco tiene ' + cm(H.fondo) + '.');
    if (p.soporte !== H.soporte) falla('soporte', 'El bastidor pide ' + SOPORTES[H.soporte].nombre.toLowerCase() + ', no ' + SOPORTES[p.soporte].nombre.toLowerCase() + '.');
    var A = H.anclajes.map(function (a) { return { x: a[0], y: a[1], bien: dentro(L, a[0], a[1]) >= BORDE - 1e-9 }; }), mal = A.filter(function (a) { return !a.bien; }).length; if (mal) falla('anclajes', mal === 1 ? 'Un anclaje se queda sin chapa.' : mal + ' anclajes se quedan sin chapa.');
    var E = H.estorbos.map(function (e) { return Object.assign({}, e, { choca: pisa(L, e) > 0.01 }); }); E.forEach(function (e) { if (e.choca) falla('estorbo', 'Choca con ' + e.nombre + ': recorta esa esquina.'); });
    return { bien: !F.length, fallos: F, anclajes: A, estorbos: E, contorno: L, hueco: H }; }
  /** Masa de UNA pieza con sus soportes, en kg y por familia. */
  function masa(p) { var M = MATERIALES[p.material], S = SOPORTES[p.soporte], n = DESTINOS[p.destino].puntos[p.punto].anclajes.length, chapa = Math.abs(superficie(contorno(p))) / 1e4 * p.grosor / 1000 * M.densidad, k = {}; k[M.familia] = chapa; k[S.familia] = (k[S.familia] || 0) + n * S.kg; return { chapa: chapa, soportes: n * S.kg, nSoportes: n, total: chapa + n * S.kg, familias: k }; }
  /** Lo que ya hay y vale tal cual: una pieza hecha o recuperada, sin montar, que encaja en ese mismo hueco. Cada una cuenta una vez. */
  function sirven(D, p) { return (D.productos || []).filter(function (q) { if (!q.panel || q.en) return false; var x = limpio(q.panel); return x.destino === p.destino && x.punto === p.punto && x.lado === p.lado && encaje(x).bien; }); }
  /** Lista de material para todas las piezas del plano. Descuenta las que ya valen, la materia preparada y la chatarra; cada familia por separado. rend: solo para pruebas. */
  function presupuesto(D, p, rend) { var S = sirven(D, p).slice(0, p.cantidad), n = p.cantidad - S.length, m = masa(p), neto = {}, A = D.materia || {}; Object.keys(m.familias).forEach(function (f) { neto[f] = dec(m.familias[f] * n, 6); });
    return { piezas: p.cantidad, reutiliza: S.map(function (q) { return q.id; }), fabricar: n, neto: neto, familias: T.EXPERIMENTAL.materiaQueFalta({ neto: neto, preparado: A.preparada, chatarra: A.chatarra, rend: rend }), provisional: true }; }

  function planos(D) { return D.planos || (D.planos = []); }
  function plano(D, id) { return (D.planos || []).filter(function (q) { return q.id === id; })[0] || null; }
  var foto = function (p) { var o = {}; CAMPOS.forEach(function (k) { o[k] = p[k]; }); return o; }, igual = function (a, b) { return CAMPOS.every(function (k) { return a[k] === b[k]; }); };
  /** Guarda. Con id conocido, otra revisión del mismo plano (la anterior se conserva); sin cambios, no hace nada. Se puede guardar algo que aún no encaja. */
  function guardar(D, d, id) { var p = limpio(d), v = id && plano(D, id); if (v) { if (igual(v, p)) return v; v.revisiones.push(Object.assign({ rev: v.rev }, foto(v))); if (v.revisiones.length > REVISIONES) v.revisiones.shift(); Object.assign(v, p); v.rev++; return v; } v = Object.assign({ id: 'k' + (++D.n), rev: 1, revisiones: [] }, p); planos(D).push(v); return v; }
  function borrar(D, id) { var L = planos(D), i = L.findIndex(function (q) { return q.id === id; }); if (i < 0) return false; L.splice(i, 1); return true; }
  /** Medidas que caben en el hueco con la holgura media, como partida. No resuelve estorbos ni soportes: eso se diseña. */
  function medir(d) { var p = limpio(d), H = hueco(p), h = HOLGURA.min + HOLGURA.max; return Object.assign({}, p, { ancho: H.ancho - h, alto: H.alto - h }); }

  return { DESTINOS: DESTINOS, MATERIALES: MATERIALES, SOPORTES: SOPORTES, PERFILES: PERFILES, ACABADOS: ACABADOS, ESQUINAS: ESQUINAS, LIMITE: LIMITE, HOLGURA: HOLGURA, limpio: limpio, hueco: hueco, contorno: contorno, encaje: encaje, masa: masa, sirven: sirven, presupuesto: presupuesto, planos: planos, plano: plano, guardar: guardar, borrar: borrar, medir: medir, igual: igual };
});
