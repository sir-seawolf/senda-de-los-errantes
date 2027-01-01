/* ajustes.js — las cifras a prueba del juego, en un solo registro y configurables. SENDA_AJUSTES en la página.
 * Aquí NO hay reglas ni copias: cada fila señala dónde vive la cifra en su módulo. Ninguna es canon: son lo que el manual no dice o deja abierto.
 *   poner({id: valor}) cambia la cifra en su módulo, dentro de su margen · valor(id) · cambiados() · volver(id?) devuelve lo publicado
 * En la página se pueden probar con ?ajuste=tarifa_parte:0.15,pecio_parte:20 (solo esa visita) o guardarse en localStorage «senda_ajustes». Nada más las cambia.
 * Cuando Miguel decida una, pasa al manual, se quita de aquí y deja de ser configurable. Explicación y discrepancias: DECISIONES, D37. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica({ taller: require('./taller.js'), vehiculos: require('./vehiculos.js'), fabrica: require('./fabrica.js'), mundo: require('./mundo.js'), robots: require('./robots.js'), personal: require('./personal.js') });
  else raiz.SENDA_AJUSTES = fabrica({ taller: raiz.SENDA_TALLER, vehiculos: raiz.SENDA_VEHICULOS, fabrica: raiz.SENDA_FABRICA, mundo: raiz.SENDA_VISITAS, robots: raiz.SENDA_ROBOTICA, personal: raiz.SENDA_PERSONAL }, raiz);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (M, raiz) {
  'use strict';
  /* [id, módulo, ruta, mínimo, máximo, qué es, qué dice el manual] */
  var FILAS = [
    ['tarifa_parte', 'taller', 'EXPERIMENTAL.TARIFA.parte', 0, 0.5, 'Parte de lo recuperado que cobra el servicio de desguace', 'nada'],
    ['tarifa_minimo', 'taller', 'EXPERIMENTAL.TARIFA.minimo', 0, 100, 'Tarifa mínima del desguace, en PC', 'nada'],
    ['desmontar_horas', 'taller', 'EXPERIMENTAL.HORAS_PIEZA', 1, 40, 'Horas para sacar un sistema de un vehículo', 'nada'],
    ['fundir_kg_hora', 'taller', 'EXPERIMENTAL.KG_HORA', 10, 1000, 'Kilos de chatarra que se funden en una hora', 'nada'],
    ['luz_corto', 'taller', 'EXPERIMENTAL.RADIO_RUNA.corto', 1, 20, 'Radio «corto» de las runas, en metros', 'CAP04b §5: «corto», sin cifra'],
    ['luz_medio', 'taller', 'EXPERIMENTAL.RADIO_RUNA.medio', 2, 40, 'Radio «medio» de las runas, en metros', 'CAP04b §5: «medio», sin cifra'],
    ['rinde_metal', 'taller', 'EXPERIMENTAL.RENDIMIENTO.metal', 0.1, 1, 'Metal que se aprovecha al fundir', 'nada'],
    ['rinde_conductor', 'taller', 'EXPERIMENTAL.RENDIMIENTO.conductor', 0.1, 1, 'Conductor que se aprovecha al fundir', 'nada'],
    ['rinde_vidrio', 'taller', 'EXPERIMENTAL.RENDIMIENTO.vidrio', 0.1, 1, 'Vidrio que se aprovecha al fundir', 'nada'],
    ['rinde_polimero', 'taller', 'EXPERIMENTAL.RENDIMIENTO.polimero', 0.1, 1, 'Polímero que se aprovecha al fundir', 'nada'],
    ['compra_ciego', 'vehiculos', 'SUPUESTO.COMPRA.ciego', 0.05, 1, 'Precio de un vehículo de desguace sin inspeccionar, en parte del nuevo', 'solo los canales de venta de CAP05b §11'],
    ['compra_visto', 'vehiculos', 'SUPUESTO.COMPRA.visto', 0.05, 1, 'Lo mismo, ya inspeccionado', 'solo los canales de venta'],
    ['compra_deteriorado', 'vehiculos', 'SUPUESTO.COMPRA.deteriorado', 0.05, 1, 'Lo mismo, si todo está deteriorado', 'solo los canales de venta'],
    ['compra_usado', 'vehiculos', 'SUPUESTO.COMPRA.usado', 0.05, 1, 'Vehículo usado que funciona entero', 'solo los canales de venta'],
    ['pieza_usada', 'vehiculos', 'SUPUESTO.PIEZA_USADA', 0.05, 1, 'Precio de una pieza de segunda mano, en parte del nuevo', 'nada'],
    ['extra_horas', 'vehiculos', 'SUPUESTO.HORAS_EXTRA', 1, 40, 'Horas para montar un sistema añadido', 'nada'],
    ['revisar_horas', 'vehiculos', 'SUPUESTO.REVISAR_HORAS', 1, 40, 'Horas de la revisión a fondo de una pieza', 'nada'],
    ['identificar_horas', 'vehiculos', 'IDENTIFICAR.horas', 1, 40, 'Horas para averiguar un dato de una pieza', 'nada'],
    ['porte_hueco', 'vehiculos', 'PORTE.hueco', 0, 500, 'Porte: PC por hueco de bodega', 'nada'],
    ['porte_tonelada', 'vehiculos', 'PORTE.tonelada', 0, 500, 'Porte: PC por tonelada', 'nada'],
    ['porte_min', 'vehiculos', 'PORTE.min', 0, 500, 'Porte: mínimo, en PC', 'nada'],
    ['porte_max', 'vehiculos', 'PORTE.max', 100, 5000, 'Porte: máximo, en PC', 'nada'],
    ['imprime_personal', 'fabrica', 'SUPUESTOS.IMPRESORAS.personal.kg', 0.1, 50, 'Impresora personal, kg por hora', 'nada'],
    ['imprime_taller', 'fabrica', 'SUPUESTOS.IMPRESORAS.taller.kg', 0.1, 100, 'Impresora de taller, kg por hora', 'nada'],
    ['imprime_industrial', 'fabrica', 'SUPUESTOS.IMPRESORAS.industrial.kg', 0.1, 500, 'Impresora industrial, kg por hora', 'nada'],
    ['maquina_revision', 'fabrica', 'SUPUESTOS.REVISION', 10, 1000, 'Horas de uso sin revisar que doblan el riesgo de avería', 'nada'],
    ['maquina_arreglo', 'fabrica', 'SUPUESTOS.ARREGLO', 10, 2880, 'Minutos que tarda el servicio en arreglar su máquina', 'nada'],
    ['pecio_parte', 'mundo', 'PRESENTACION.PARTE', 0, 50, 'Porcentaje de la venta para quien dio la pista de un pecio', 'DLC del Mundo Chatarra §11: «un porcentaje justo»'],
    ['mercado_mes', 'mundo', 'PRESENTACION.MERCADO.mes', 1, 100, 'Piezas de vehículo que absorbe un sitio al mes', 'nada'],
    ['mercado_baja', 'mundo', 'PRESENTACION.MERCADO.baja', 0.5, 1, 'Lo que conserva el precio por cada pieza de más', 'nada'],
    ['mercado_plazo', 'mundo', 'PRESENTACION.MERCADO.minutosMes', 1440, 129600, 'Minutos que tarda el mercado en vaciarse y en volver un comprador con quien se rompió el trato', 'nada'],
    ['comprador_vuelve', 'mundo', 'PRESENTACION.COMPRADOR', 0, 1, 'Visitas en las que vuelve quien compra tecnología recuperada', 'nada'],
    ['precio_basico', 'mundo', 'PRESENTACION.PRECIO.basico', 1, 1000, 'Precio de un componente básico, en PC', 'no lo publica'],
    ['precio_funcional', 'mundo', 'PRESENTACION.PRECIO.funcional', 1, 5000, 'Precio de un componente funcional, en PC', 'no lo publica'],
    ['peso_bot_min', 'robots', 'TIPOS.bot_basico.kg.0', 1, 500, 'Bot Básico: peso mínimo, en kg', 'solo el del DB-1'],
    ['peso_bot_max', 'robots', 'TIPOS.bot_basico.kg.1', 1, 500, 'Bot Básico: peso máximo, en kg', 'solo el del DB-1'],
    ['peso_soporte_min', 'robots', 'TIPOS.soporte_tecnico.kg.0', 1, 500, 'Droide de Soporte Técnico: peso mínimo, en kg', 'solo el del DB-1'],
    ['peso_soporte_max', 'robots', 'TIPOS.soporte_tecnico.kg.1', 1, 500, 'Droide de Soporte Técnico: peso máximo, en kg', 'solo el del DB-1'],
    ['oido_metros', 'personal', 'PRESENTACION.OIDO', 1, 100, 'Metros a los que se intenta oír a alguien', 'no da distancia'] ];
  var PARES = [['compra_ciego', 'compra_usado'], ['porte_min', 'porte_max'], ['luz_corto', 'luz_medio'], ['peso_bot_min', 'peso_bot_max'], ['peso_soporte_min', 'peso_soporte_max']];
  function sitio(f) { var o = M[f.modulo], p = f.ruta.split('.'), k = p.pop(); p.forEach(function (q) { o = o && o[q]; }); return o && typeof o[k] === 'number' ? { o: o, k: k } : null; }
  var LISTA = FILAS.map(function (q) { var f = { id: q[0], modulo: q[1], ruta: q[2], min: q[3], max: q[4], que: q[5], manual: q[6] }, s = sitio(f); f.publicado = s ? s.o[s.k] : null; return f; }), POR = {}; LISTA.forEach(function (f) { POR[f.id] = f; });
  /** Valor en uso; null si la página no ha cargado ese módulo. */
  function valor(id) { var s = POR[id] && sitio(POR[id]); return s ? s.o[s.k] : null; }
  /** Cambia varias a la vez, o ninguna: {ok, mal:[id: motivo]}. */
  function poner(C) { var mal = [], v = function (id) { return Object.prototype.hasOwnProperty.call(C, id) ? C[id] : valor(id); };
    Object.keys(C).forEach(function (id) { var f = Object.prototype.hasOwnProperty.call(POR, id) ? POR[id] : null; if (!f) mal.push(id + ': no existe'); else if (typeof C[id] !== 'number' || !isFinite(C[id]) || C[id] < f.min || C[id] > f.max) mal.push(id + ': entre ' + f.min + ' y ' + f.max); });
    if (!mal.length) PARES.forEach(function (p) { if ((p[0] in C || p[1] in C) && v(p[0]) > v(p[1])) mal.push(p[0] + ': no puede pasar de ' + p[1]); });
    if (mal.length) return { ok: false, mal: mal }; Object.keys(C).forEach(function (id) { var s = sitio(POR[id]); if (s) s.o[s.k] = C[id]; }); return { ok: true, mal: [] }; }
  function cambiados() { var o = {}; LISTA.forEach(function (f) { var v = valor(f.id); if (v != null && v !== f.publicado) o[f.id] = v; }); return o; }
  function volver(id) { LISTA.forEach(function (f) { if (id && f.id !== id) return; var s = sitio(f); if (s) s.o[s.k] = f.publicado; }); }
  var A = { LISTA: LISTA, valor: valor, poner: poner, cambiados: cambiados, volver: volver };
  if (raiz && raiz.location) { var G = {}; try { G = JSON.parse(raiz.localStorage.getItem('senda_ajustes') || '{}') || {}; } catch (e) { G = {}; }
    ((/[?&]ajuste=([^&]*)/.exec(raiz.location.search) || [])[1] || '').split(',').forEach(function (p) { var q = p.split(':'); if (q[0] && q[1]) G[q[0]] = +q[1]; });
    Object.keys(G).forEach(function (id) { var o = {}; o[id] = G[id]; var r = poner(o); if (!r.ok && raiz.console) raiz.console.warn('ajustes: ' + r.mal.join('; ')); }); }
  return A;
});
