/* mundo.js — lo que cambia de una partida a otra: procedencias, visitas a un muelle, lotes de mercancía y trabajos opcionales. MUNDO-01, docs/MUNDO_PERSISTENTE.md.
 * Solo cuentas: no guarda, no dibuja, no cobra. Las tablas son las del manual (tablasMundo.js, generado); el azar, rngConSemilla de reglas.js.
 * En la página es SENDA_VISITAS (SENDA_MUNDO es el cielo de horizonte.js).
 * El mundo es un dato simple: { v, semilla, version, minuto, hallado, cambios, gente, sucesos }. minuto = tiempo de ficción fuera de una aventura: solo pasa si el jugador espera. Lo hallado se fija la primera vez que se ve; después solo se apuntan cambios.
 * PRESENTACION = parámetros de ritmo que el manual no da. No son reglas. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica(require('./reglas.js'), require('./tablasMundo.js'), require('./vehiculos.js'), require('./robots.js')); else raiz.SENDA_VISITAS = fabrica(raiz.SENDA_REGLAS, raiz.SENDA_TABLAS, raiz.SENDA_VEHICULOS, raiz.SENDA_ROBOTICA);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (R, TB, VH, RB) {
  'use strict';
  var VERSION = 1, A = TB.a11;
  var PRESENTACION = {
    ESTANCIA: 2880,      // minutos de ficción que pasa cada visita en el muelle (dos días)
    CALMA: 0.4,          // visitas en las que no pasa nada
    VUELVE: 0.35,        // visitas de alguien que ya se conoce, si puede volver
    LOTE: [1, 3],        // piezas sueltas de excedente por carguero
    /* Cargueros que traen un vehículo para desguace: sale del oficio y de los suministros de origen, no de un cupo al mes (D30) */
    USADAS: [1, 4],      // piezas de vehículo de segunda mano por carguero
    PECIO: { chatarra: 0.9, mineral: 0.35, comercio: 0.3, suministro: 0.15 }, PECIO_ESCASEZ: 0,
    /* Precio de componentes sueltos: los de teseo/tiendas.json, provisionales. El manual no los publica. Los raros no se venden */
    PRECIO: { basico: 50, funcional: 250 },
    /* Demanda de piezas de vehículo en un mismo sitio (D35): absorbe 8 al mes; cada una de más se paga un 10 % menos */
    AMENAZA: ['arana_pecio', 'sabandija_pecio', 'mimic_chatarra', null], // qué ronda un pecio, a partes iguales. El manual no da tabla
    PARTE: 10,           // % de lo que se vende de un pecio que se lleva quien dio la pista. El manual dice «un porcentaje justo»
    COMPRADOR: 0.5,      // visitas en las que vuelve quien compra tecnología recuperada, una vez hecho el trato. La primera vez aparece en cuanto hay un hallazgo que enseñar
    MERCADO: { mes: 8, baja: 0.9, minutosMes: 43200 } };
  var FAMILIAS = ['mecanismo', 'electronica', 'circuito', 'propulsion'];
  /* Oficio de la nave según de dónde viene, y con qué cascos del catálogo (CAP05 §3) puede hacerse. Datos: otro oficio es otra línea */
  var OFICIOS = [
    { id: 'mineral', nombre: 'carga de mineral', de: ['Asentamiento minero', 'Ciudad industrial'], cascos: ['Nave de carga pesada', 'Transporte ligero (clase Teseo)'], lleva: ['basico'] },
    { id: 'suministro', nombre: 'suministro', de: ['Estación de investigación', 'Estación orbital menor', 'Puesto de avanzada', 'Instalación corporativa', 'Ciudad flotante / orbital media'], cascos: ['Transporte ligero (clase Teseo)', 'Lanzadera individual'], lleva: ['basico', 'funcional'] },
    { id: 'comercio', nombre: 'comercio de paso', de: ['Pueblo comercial', 'Ciudad pequeña', 'Puerto o muelle orbital bajo', 'Nodo de tránsito', 'Hub de contrabando', 'Comunidad autónoma', 'Ciudad industrial'], cascos: ['Transporte ligero (clase Teseo)', 'Lanzadera individual'], lleva: ['basico', 'funcional'] },
    { id: 'chatarra', nombre: 'recogida de chatarra', de: ['Ruinas habitadas', 'Asentamiento refugiado', 'Campamento nómada', 'Aldea de subsistencia', 'Fortaleza o bastión'], cascos: ['Transporte ligero (clase Teseo)'], lleva: ['basico'] } ];

  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; }
  /** Azar propio de cada cosa: cambiar una no mueve las demás. */
  function azar(M) { return R.rngConSemilla(hash([M.semilla, M.version].concat([].slice.call(arguments, 1)).join('/'))); }
  var entre = function (r, a, b) { return a + Math.floor(r() * (b - a + 1)); }, elige = function (r, L) { return L[entre(r, 0, L.length - 1)]; };
  var fila = function (T, d) { return T.filter(function (f) { return d >= f.d[0] && d <= f.d[1]; })[0]; };

  function limpiaSemilla(s) { s = String(s == null ? '' : s).trim(); if (!/^[A-Za-z0-9_-]{1,48}$/.test(s)) throw new RangeError('Clave: de 1 a 48 letras, números, guiones o _'); return s; }
  function crear(semilla) { return { v: 1, semilla: limpiaSemilla(semilla), version: VERSION, minuto: 0, hallado: {}, cambios: {}, gente: {}, sucesos: [] }; }
  /** Un guardado que no se entiende no se pisa: se avisa. Uno de otra versión del generador conserva lo que ya halló. */
  function cargar(g) { if (g == null) return null; if (typeof g !== 'object' || g.v !== 1 || !g.semilla || !g.hallado || !g.cambios || !g.gente || !Array.isArray(g.sucesos) || !(g.minuto >= 0)) throw new Error('Guardado del mundo incompatible: no se ha sobrescrito'); limpiaSemilla(g.semilla); return g; }
  function fija(M, id, hacer) { return M.hallado[id] || (M.hallado[id] = hacer()); }
  function suceso(M, id, datos) { if (M.sucesos.some(function (s) { return s.id === id; })) return false; M.sucesos.push(Object.assign({ id: id }, datos)); return true; }

  // ---------- A11: un asentamiento que no es de los emblemáticos ----------
  var EMBLEMATICOS = ['ep9', 'ep7', 'oasis', 'teseo'];
  function asentamiento(M, id, filtro) { if (EMBLEMATICOS.indexOf(id) >= 0) throw new RangeError(id + ' tiene su propia ficha: A11 no lo describe');
    return fija(M, 'lugar:' + id, function () { var r = azar(M, 'lugar', id), t = {}, d20 = function () { return entre(r, 1, 20); };
      var con = function (k, T, vale) { for (var i = 0; i < 400; i++) { var d = d20(), f = fila(T, d); if (vale(f, d)) { t[k] = d; return f; } } throw new Error('A11 sin resultado válido en ' + k); };
      var n = con('nt', A.nt, function (f) { return !filtro || !filtro.nt || f.nt[1] >= filtro.nt; }), nt = entre(r, Math.max(n.nt[0], filtro && filtro.nt || 0), n.nt[1]), cabe = function (f) { return f.ntMin == null || f.ntMin <= nt; };
      var tipo = con('tipo', A.tipo, function (f, d) { return d < 20 && cabe(f); });   // el 20 es «el DJ elige»: aquí no hay DJ, se repite
      var s = d20(); t.suministros = s; if (nt <= 3 && s >= 16) s = entre(r, 13, 15); else if (nt <= 5 && s >= 18) s = entre(r, 15, 17);
      var art = con('artesano', A.artesano, cabe), corp = con('corporacion', A.corporacion, function (f, d) { return d < 20; }), ras = con('rasgo', A.rasgo, function (f, d) { return d < 20; });
      return { id: id, nt: nt, tipo: tipo.nombre, suministros: fila(A.suministros, s), artesano: art.ntMin == null && t.artesano <= 4 ? null : art.nombre, corporacion: corp.nombre, rasgo: ras.texto, tiradas: t, fuente: 'A11, tablas 0–5' }; }); }

  // ---------- visitas al muelle ----------
  var numero = function (minuto) { return Math.floor(Math.max(0, minuto) / PRESENTACION.ESTANCIA); };
  function puedeVolver(M, lugar, n) { return Object.keys(M.gente).filter(function (k) { var g = M.gente[k]; return g.lugar === lugar && g.vista < n - 1 && !g.fuera; }).sort(); }
  /** La visita que hay en ese lugar en ese momento. Sale del reloj de ficción: cerrar el juego o abrir una tienda no trae otra. Al verla queda fijada, con su procedencia y su lote. */
  function visita(M, lugar, minuto) { var n = numero(minuto), id = lugar + ':v' + n; return fija(M, id, function () {
      var r = azar(M, lugar, 'visita', n), ya = puedeVolver(M, lugar, n), nave, quien, L;
      if (ya.length && r() < PRESENTACION.VUELVE) { quien = elige(r, ya); nave = M.gente[quien].nave; }
      var origen = asentamiento(M, nave ? nave.origen : lugar + '-origen-' + n);
      var of = nave ? OFICIOS.filter(function (o) { return o.id === nave.oficio; })[0] : elige(r, OFICIOS.filter(function (o) { return o.de.indexOf(origen.tipo) >= 0; }));
      if (!nave) { L = TB.naves.filter(function (k) { return of.cascos.indexOf(k.nombre) >= 0; }); var c = elige(r, L); nave = { id: id + ':nave', casco: c.nombre, pde: c.pde, carga: c.carga, oficio: of.id, origen: origen.id, importada: origen.nt < 6 }; }   // NT 6–7: naves orbitales. Por debajo, la nave es comprada fuera
      if (!quien) { quien = id + ':piloto'; M.gente[quien] = { id: quien, papel: 'piloto', lugar: lugar, nave: nave, aspecto: entre(azar(M, quien, 'aspecto'), 1, 1e6), profesiones: entre(r, 2, 4), recuerda: [], vista: n, fuera: false }; } else M.gente[quien].vista = n;
      var lote = haceLote(M, id, of, origen), asunto = haceAsunto(M, id, nave, lote);
      return { id: id, lugar: lugar, n: n, llega: n * PRESENTACION.ESTANCIA, sale: (n + 1) * PRESENTACION.ESTANCIA, nave: nave, piloto: quien, origen: origen.id, lote: lote.map(function (x) { return x.id; }), asunto: asunto, version: VERSION }; }); }
  /* CAP04d §2: 1d10 dice qué componente es. Las casillas de «inservible» no se venden: se vuelve a tirar. Con escasez en origen no sobra nada */
  function haceLote(M, id, of, origen) { var r = azar(M, id, 'lote'), L = []; if (/^Escasez/.test(origen.suministros.nombre)) return L; var n = entre(r, PRESENTACION.LOTE[0], PRESENTACION.LOTE[1]);
    for (var i = 0; i < n; i++) { var x = { id: id + ':lote:' + i, clase: elige(r, of.lleva), familia: elige(r, FAMILIAS), nt: origen.nt, procedencia: origen.id, vendedor: 'norton', visita: id }; M.hallado[x.id] = x; L.push(x); } return L; }
  /** El vehículo para desguace que trae esa visita, o null. Se fija al verlo, con las mismas reglas que un vehículo del jugador: quien lo hizo no consta. Una lanzadera no puede traerlo; las demás, solo si cabe en su carga (CAP05 §3). */
  function pecio(M, v) { if (!VH || v.nave.casco === 'Lanzadera individual') return null; var id = v.id + ':pecio', h = M.hallado[id], o = M.hallado['lugar:' + v.origen], r; if (h) return h.nada ? null : h;
    r = azar(M, id); if (r() >= (/^Escasez/.test(o.suministros.nombre) ? PRESENTACION.PECIO_ESCASEZ : PRESENTACION.PECIO[v.nave.oficio])) { M.hallado[id] = { nada: true }; return null; }
    var q, i = 0; do q = VH.pecio(r, { nt: o.nt, semilla: id, procedencia: 'desguace', lugar: v.lugar }); while (v.nave.carga && VH.peso(q) > v.nave.carga * 1000 && ++i < 12); if (i === 12) { M.hallado[id] = { nada: true }; return null; } q.origen = v.origen; q.mundo = id; M.hallado[id] = { id: id, vehiculo: q, precio: VH.precioDesguace(q), vendedor: 'desguace' }; return M.hallado[id]; }
  /** Un vehículo abandonado en un sitio fijo de un lugar. o: {nt, mod, niveles, propulsiones}; mod, el de §10 (−2, pecio antiguo). El mismo mundo da siempre el mismo. */
  function hallazgo(M, lugar, sitio, o) { var id = 'hallazgo:' + lugar + '/' + sitio; o = o || {}; return fija(M, id, function () { var r = azar(M, id), mod = Array.isArray(o.mod) ? elige(r, o.mod) : o.mod, q, i = 0, sirve = function (v) { var S = v.sistemas; return S.casco.pct > 0 && Object.keys(VH.BASE).filter(function (k) { return S[k].pct > 0.25; }).length >= 2; };   // recuperable: con casco y dos sistemas aprovechables; si no, se repite con la misma semilla
    do q = VH.pecio(r, { nt: o.nt, mod: mod, niveles: o.niveles, propulsiones: o.propulsiones, semilla: id, procedencia: 'desguace', lugar: lugar }); while (!sirve(q) && ++i < 80); q.origen = lugar; q.mundo = id; if (mod > 0) q.reciente = true; return { id: id, vehiculo: q }; }); }
  /* Sitios con un vehículo abandonado. El escenario pone dónde está y cómo ha quedado; aquí, qué puede ser. mod de §10: −2 pecio antiguo, +1 reciente. Otro lugar es otra línea */
  var PECIOS = [
    { lugar: 'ruinas', id: 'camino-1', donde: 'junto al camino viejo, en la curva del fondo', sabido: true, mod: -2, niveles: [1, 2], propulsiones: ['terrestre'] },
    { lugar: 'ruinas', id: 'camino-2', donde: 'al este del camino viejo, entre los árboles, antes de volver a la calle', mod: [-2, 1], niveles: [1, 2], propulsiones: ['terrestre', 'aerodeslizador'], nt: 6 },
    { lugar: 'ruinas', id: 'camino-3', donde: 'pasado el fondo del camino viejo, fuera de la pista, hacia el este', mod: [-2, 1], niveles: [1], propulsiones: ['terrestre', 'aerodeslizador', 'av'], nt: 6 } ];
  /* Sitios con un robot parado. Mismo trato que los pecios: el escenario dice dónde está; aquí, qué puede ser */
  var ROBOTS = [
    { lugar: 'ruinas', id: 'robot-1', tipos: ['bot_basico', 'bot_basico', 'droideum_db1'] },
    { lugar: 'ruinas', id: 'robot-2', tipos: ['bot_basico', 'droideum_db1', 'soporte_tecnico'] } ];
  /** El robot abandonado de un sitio. El mismo mundo da siempre el mismo. */
  function robot(M, lugar, sitio, o) { var id = 'hallazgo:' + lugar + '/' + sitio; o = o || ROBOTS.filter(function (q) { return q.lugar === lugar && q.id === sitio; })[0] || {}; return fija(M, id, function () { return { id: id, robot: RB.encontrado(azar(M, id), { tipos: o.tipos, id: id }) }; }); }
  function tomarRobot(M, id, minuto) { var h = M.hallado[id]; if (!h || !h.robot || M.cambios[id]) return null; M.cambios[id] = { en: 'jugador', minuto: minuto }; return h.robot; }
  /* Quien compra tecnología recuperada (arquetipo «Comprador de TecnoStealer», DLC del Mundo Chatarra): paga más a cambio de exclusividad. El trato va en M.trato: {desde, compras, roto}. Nadie dice para quién trabaja */
  /** ¿Está en el muelle en esta visita? trae: si quien juega tiene algo que enseñarle. Si se rompió el trato, no vuelve en un mes (SUPUESTO, el mismo mes que el mercado). */
  function comprador(M, v, trae) { var t = M.trato, id = v.id + ':comprador', h = M.hallado[id]; if (t && t.roto != null && v.llega < t.roto + PRESENTACION.MERCADO.minutosMes) return null; if (!h) { if (!trae && !t) return null; h = M.hallado[id] = { esta: !t || t.roto != null || azar(M, id)() < PRESENTACION.COMPRADOR }; } return h.esta ? { conocido: !!t && t.roto == null } : null; }
  function pactar(M, minuto) { if (M.trato && M.trato.roto == null) return false; M.trato = { desde: minuto, compras: M.trato && M.trato.compras || 0, roto: null }; return true; }
  function enTrato(M) { return !!M.trato && M.trato.roto == null; }
  function romper(M, minuto) { if (!enTrato(M)) return false; M.trato.roto = minuto; return true; }
  function pecioDe(lugar, sitio) { return PECIOS.filter(function (p) { return p.lugar === lugar && p.id === sitio; })[0] || null; }
  /** Pecios que siguen ahí y de los que nadie ha hablado todavía. Los `sabido` los cuenta cualquiera; los demás, quien vive de ello. */
  function sinPista(M, lugar, comun) { return PECIOS.filter(function (p) { var id = 'hallazgo:' + p.lugar + '/' + p.id; return p.lugar === lugar && !!p.sabido === !!comun && !M.cambios[id] && !(M.pistas || {})[id]; }); }
  /** Apunta la pista y fija el pecio. parte: % de lo que se venda de él. */
  function pista(M, p, de, parte, minuto) { var h = hallazgo(M, p.lugar, p.id, p), P = M.pistas || (M.pistas = {}); if (P[h.id] || M.cambios[h.id]) return null; P[h.id] = { de: de, parte: parte || 0, minuto: minuto }; return h; }
  function pistas(M, lugar) { return Object.keys(M.pistas || {}).filter(function (k) { return k.indexOf('hallazgo:' + lugar + '/') === 0; }); }
  /** Lo que se debe a quien dio la pista, de 0 a 1, por algo que salió de ese pecio. */
  function parte(M, procedencia) { var p = (M.pistas || {})[procedencia]; return p ? p.parte / 100 : 0; }
  /** Qué ronda ese pecio: se fija la primera vez que se mira y no vuelve. Lo que le pase se apunta en cambios: {fin:'muerta'} o {vista:true}. */
  function amenaza(M, lugar, sitio) { var id = 'amenaza:' + lugar + '/' + sitio; fija(M, id, function () { var r = azar(M, id); return { id: id, tipo: elige(r, PRESENTACION.AMENAZA), semilla: entre(r, 1, 99999), giro: +(r() * 6.283).toFixed(3) }; }); return Object.assign({ estado: M.cambios[id] || null }, M.hallado[id]); }
  function anotaAmenaza(M, id, que) { return M.cambios[id] = Object.assign({}, M.cambios[id], que); }
  /** Se coge una vez. Devuelve el vehículo para VEHICULOS.adquirir, o null si ya no está. */
  function tomarHallazgo(M, id, minuto) { var h = M.hallado[id]; if (!h || !h.vehiculo || M.cambios[id]) return null; M.cambios[id] = { en: 'jugador', minuto: minuto }; return h.vehiculo; }
  /** Lo que pide hoy: menos a ciegas que si ya se ha mirado bien (D35). */
  function precioPecio(M, p) { var q = M.cambios[p.id + ':visto']; return VH.precioDesguace(p.vehiculo, !!(q && q.exito)); }
  function pecioLibre(M, v) { var p = pecio(M, v); return p && !M.cambios[p.id] ? p : null; }
  /** Se compra uno y una vez. Devuelve el vehículo para VEHICULOS.adquirir; quien llama cobra. */
  function comprarPecio(M, v, minuto) { var p = pecioLibre(M, v); if (!p || minuto >= v.sale) return null; var pc = precioPecio(M, p); M.cambios[p.id] = { en: 'jugador', minuto: minuto }; return Object.assign({}, p, { precio: pc }); }
  /** Piezas de vehículo de segunda mano que Norton tiene con esa visita: de lo que circula por el mundo de origen, con su NT. Con escasez no hay. */
  function usadas(M, v) { if (!VH || M.hallado[v.id + ':usadas']) return VH ? M.hallado[v.id + ':usadas'].map(function (k) { return M.hallado[k]; }) : []; var o = M.hallado['lugar:' + v.origen], r = azar(M, v.id, 'usadas'), n = /^Escasez/.test(o.suministros.nombre) ? 0 : entre(r, PRESENTACION.USADAS[0], PRESENTACION.USADAS[1]), L = [];
    for (var i = 0; i < n; i++) { var id = v.id + ':usada:' + i; M.hallado[id] = Object.assign(VH.usada(azar(M, id), { nt: o.nt }), { id: id, procedencia: v.origen, vendedor: 'norton-vehiculos' }); L.push(id); } M.hallado[v.id + ':usadas'] = L; return usadas(M, v); }
  function comprarUsada(M, id, minuto) { var u = M.hallado[id]; if (!u || u.vendedor !== 'norton-vehiculos' || M.cambios[id]) return null; M.cambios[id] = { en: 'jugador', minuto: minuto }; return u; }
  /** Piezas de más que ya tiene ese mercado. Se vacía solo con el tiempo de ficción. */
  function lleno(M, lugar, minuto) { var q = (M.mercado || {})[lugar], K = PRESENTACION.MERCADO; return q ? Math.max(0, q.n - Math.max(0, minuto - q.minuto) * K.mes / K.minutosMes) : 0; }
  /** Por cuánto se multiplica la venta número i+1 de una tanda. */
  function demanda(M, lugar, minuto, i) { var K = PRESENTACION.MERCADO; return Math.pow(K.baja, Math.max(0, Math.floor(lleno(M, lugar, minuto)) + (i || 0) + 1 - K.mes)); }
  function anotaVenta(M, lugar, minuto, n) { var l = lleno(M, lugar, minuto); (M.mercado || (M.mercado = {}))[lugar] = { n: +(l + n).toFixed(4), minuto: minuto }; }
  function usadasLibres(M, v) { return usadas(M, v).filter(function (u) { return !M.cambios[u.id]; }); }
  /* Un asunto se puede resolver siempre con piezas: o están en el lote, o las trae el jugador, o se dejan pasar. Los objetivos que piden otro lugar no se ofrecen */
  function haceAsunto(M, id, nave, lote) { var r = azar(M, id, 'asunto'); if (r() < PRESENTACION.CALMA) return null; var averia = r() < 0.5, x = lote.length && r() < 0.6 ? elige(r, lote) : null, clase = x ? x.clase : r() < 0.7 ? 'basico' : 'funcional';
    return { id: id + ':asunto', tipo: averia ? 'averia' : 'encargo', pide: { clase: clase, familias: [x ? x.familia : elige(r, FAMILIAS)], n: 1, nt: null }, motivo: averia ? null : elige(r, ['1', '5', '6']), fuente: averia ? 'CAP05b §9' : 'Aventuras Errantes: tabla 4 (5, conseguir), tabla 5 (4, bienes) y tabla 3 (motivo)' }; }

  /** Pasa un rato de ficción: lo que tarda una máquina. Si cruza la salida de la nave, la siguiente visita ya está. */
  function pasar(M, minutos) { if (!(minutos >= 0)) throw new RangeError('minutos'); M.minuto += Math.ceil(minutos); return M.minuto; }
  /** Los minutos trabajados fuera del muelle (el banco del Teseo los suma en su depósito) entran aquí una sola vez: `total` es el acumulado y el mundo recuerda hasta dónde ha contado. Un solo reloj, sin que dos páginas escriban el mismo guardado. */
  function ponerAlDia(M, total) { total = Math.max(0, Math.ceil(total || 0)); var d = Math.max(0, total - (M.fuera || 0)); M.fuera = total; if (d) pasar(M, d); return d; }
  /** Esperar en el muelle hasta la próxima llegada. Con pasar() y ponerAlDia(), lo único que mueve este reloj. */
  function esperar(M) { M.minuto = (numero(M.minuto) + 1) * PRESENTACION.ESTANCIA; return M.minuto; }

  // ---------- lo que hace el jugador ----------
  /** Dónde está una pieza del lote ahora: 'norton', 'jugador', 'piloto', 'gastada' o 'fuera' (la tienda no la conserva: se la llevó otro). */
  function donde(M, pieza) { var c = M.cambios[pieza]; return c ? c.en : M.hallado[pieza] ? 'norton' : null; }
  /** Lo que ofrece Norton: su catálogo de siempre y los excedentes vistos que nadie ha comprado. */
  function oferta(M, lugar) { return { catalogo: TB.norton, excedentes: Object.keys(M.hallado).filter(function (k) { var x = M.hallado[k]; return x.vendedor === 'norton' && k.indexOf(lugar + ':') === 0 && donde(M, k) === 'norton'; }).map(function (k) { return Object.assign({ precio: PRESENTACION.PRECIO[M.hallado[k].clase] }, M.hallado[k]); }) }; }
  /** Compra una unidad. Devuelve la pieza para el depósito del Taller (T.guardarPieza); quien llama cobra antes. */
  function comprar(M, pieza, minuto) { if (donde(M, pieza) !== 'norton') return null; var x = M.hallado[pieza]; M.cambios[pieza] = { en: 'jugador', minuto: minuto }; return { clase: x.clase, familia: x.familia, nt: x.nt, nombre: 'excedente de Norton', procedencia: x.procedencia, estado: 'nuevo', vol: 0.1, mundo: pieza }; }
  function estadoAsunto(M, v, minuto) { if (!v.asunto) return null; var c = M.cambios[v.asunto.id]; if (c) return c.estado; return minuto >= v.sale ? 'pasado' : 'abierto'; }
  /** Aceptar solo apunta: no reserva, no duplica y no obliga. */
  function aceptar(M, v, minuto) { if (estadoAsunto(M, v, minuto) !== 'abierto') return false; M.cambios[v.asunto.id] = { estado: 'aceptado', minuto: minuto }; return true; }
  /** Entrega una pieza del depósito. sirve: la función del Taller. Quien llama la quita del depósito y paga lo que diga `pago`. El piloto lo recuerda. */
  function entregar(M, v, pieza, minuto, sirve) { var e = estadoAsunto(M, v, minuto); if (e !== 'abierto' && e !== 'aceptado') return { ok: false, motivo: 'ya no hace falta' }; if (minuto >= v.sale) return { ok: false, motivo: 'la nave ya ha salido' }; if (!sirve(pieza, v.asunto.pide)) return { ok: false, motivo: 'esa pieza no le sirve' };
    M.cambios[v.asunto.id] = { estado: 'hecho', minuto: minuto }; if (pieza.mundo) M.cambios[pieza.mundo] = { en: 'piloto', minuto: minuto }; M.gente[v.piloto].recuerda.push({ que: 'ayuda', asunto: v.asunto.id, minuto: minuto }); suceso(M, v.asunto.id, { tipo: 'ayuda', minuto: minuto });
    return { ok: true, pago: PRESENTACION.PRECIO[v.asunto.pide.clase] }; }
  function gastar(M, pieza, minuto) { if (donde(M, pieza) !== 'jugador') return false; M.cambios[pieza] = { en: 'gastada', minuto: minuto }; return true; }
  /** Vendida al comercio: no vuelve al escaparate. */
  function vender(M, pieza, minuto) { if (donde(M, pieza) !== 'jugador') return false; M.cambios[pieza] = { en: 'fuera', minuto: minuto }; return true; }
  /** Lo que puede saber el jugador. Sin tiradas, sin rasgo ni presencia de su origen, y sin adelantar nada: el motivo se cuenta si se pregunta. */
  function publico(M, v, minuto) { var o = M.hallado['lugar:' + v.origen], g = M.gente[v.piloto], of = OFICIOS.filter(function (x) { return x.id === v.nave.oficio; })[0]; return { nave: v.nave.casco, oficio: of.nombre, origen: o.tipo, piloto: g.id, conocido: g.recuerda.length > 0, asunto: v.asunto ? { tipo: v.asunto.tipo, pide: v.asunto.pide, estado: estadoAsunto(M, v, minuto) } : null }; }
  /** Diagnóstico del autor: de qué tabla salió cada cosa. Nunca en pantalla de juego. */
  function explica(M, v) { return { semilla: M.semilla, version: v.version, origen: M.hallado['lugar:' + v.origen], asunto: v.asunto, motivo: v.asunto && v.asunto.motivo ? TB.aventuras.motivacion[v.asunto.motivo] : null, nave: v.nave }; }

  return { VERSION: VERSION, PRESENTACION: PRESENTACION, OFICIOS: OFICIOS, crear: crear, cargar: cargar, asentamiento: asentamiento, visita: visita, esperar: esperar, pasar: pasar, ponerAlDia: ponerAlDia, azar: azar, vender: vender, oferta: oferta, pecio: pecio, hallazgo: hallazgo, tomarHallazgo: tomarHallazgo, pecioLibre: pecioLibre, ROBOTS: ROBOTS, robot: robot, tomarRobot: tomarRobot, comprador: comprador, pactar: pactar, enTrato: enTrato, romper: romper, amenaza: amenaza, anotaAmenaza: anotaAmenaza, comprarPecio: comprarPecio, usadasLibres: usadasLibres, comprarUsada: comprarUsada, donde: donde, comprar: comprar, gastar: gastar, aceptar: aceptar, entregar: entregar, estadoAsunto: estadoAsunto, publico: publico, explica: explica, suceso: suceso, demanda: demanda, anotaVenta: anotaVenta, lleno: lleno, precioPecio: precioPecio, PECIOS: PECIOS, pecioDe: pecioDe, sinPista: sinPista, pista: pista, pistas: pistas, parte: parte };
});
