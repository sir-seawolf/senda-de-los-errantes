/* catalogoEquipo.js — volumen y tipo de cada objeto de equipo que usan los personajes, para la carga (CAP02, «Carga»).
 * Mismo formato que reglas.js: <script src="catalogoEquipo.js"> deja window.SENDA_EQUIPO; en Node, require().
 * Los volúmenes salen de las tablas del manual a través de SENDA_REGLAS.VOLUMENES cuando hay tipo genérico:
 *   armas (CAP04d), armaduras por zona (CAP03: cabeza 1, torso 5, cuatro extremidades = 10 zonas), equipo (CAP02).
 * `fuente` dice de dónde sale cada cifra. Un id que no esté aquí no rompe nada: objeto() lo da como volumen desconocido.
 * Tipos: armadura (se pone), arma (mano o funda), mochila (espalda; tiene capacidad), objeto, vehiculo (no se carga). */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica(require('./reglas.js'));
  else raiz.SENDA_EQUIPO = fabrica(raiz.SENDA_REGLAS);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (R) {
  'use strict';
  var V = R && R.VOLUMENES, Z = V.armaduraZona;
  var CATALOGO = {
    'armor:ligera': { nombre: 'Armadura ligera (Blindaje 2, torso y cabeza)', tipo: 'armadura', vol: Z.ligera_avanzada * 6, fuente: 'CAP03: Ligera Avanzada 1,5 vol/zona × 6 zonas (torso 5 + cabeza 1)' },
    'armor:media': { nombre: 'Armadura media (Blindaje 3 torso y cabeza, 2 extremidades)', tipo: 'armadura', vol: Z.media * 6 + Z.ligera_avanzada * 4, fuente: 'CAP03: Media 2 × 6 zonas + Ligera Avanzada 1,5 × 4 extremidades' },
    'armor:trajeEspecialista': { nombre: 'Traje de especialista', tipo: 'armadura', vol: 0, fuente: 'CAP03: sin blindaje, volumen 0' },
    'armor:monoEspecialista': { nombre: 'Mono de especialista', tipo: 'armadura', vol: 0, fuente: 'CAP03: sin blindaje, volumen 0' },
    'armor:ropaCivilCalidad': { nombre: 'Ropa civil de calidad', tipo: 'armadura', vol: 0, fuente: 'CAP03: sin blindaje, volumen 0' },
    'armor:chalecoExpedicion': { nombre: 'Chaleco de expedición (Blindaje 1 torso)', tipo: 'armadura', vol: Z.ligera * 5, fuente: 'CAP03: Ligera 1 vol/zona × torso (5 zonas)' },
    'armor:monoTrabajo': { nombre: 'Mono de trabajo', tipo: 'armadura', vol: 0, fuente: 'Sin blindaje, volumen 0' },
    'ranged:subfusil': { nombre: 'Subfusil', tipo: 'arma', vol: V.arma.dist_pequena, fuente: 'CAP04d: arma a distancia pequeña (subfusiles)' },
    'ranged:pistola': { nombre: 'Pistola', tipo: 'arma', vol: V.arma.dist_pequena, fuente: 'CAP04d: arma a distancia pequeña' },
    'ranged:pistolaPequena': { nombre: 'Pistola pequeña', tipo: 'arma', vol: V.arma.dist_pequena, fuente: 'CAP04d: arma a distancia pequeña' },
    'ranged:rifleTranquilizante': { nombre: 'Rifle tranquilizante', tipo: 'arma', vol: V.arma.dist_mediana, fuente: 'CAP04d: arma a distancia mediana (rifle)' },
    'ranged:pistolaDardos': { nombre: 'Pistola de dardos', tipo: 'arma', vol: V.arma.dist_pequena, fuente: 'CAP04d: arma a distancia pequeña' },
    'ranged:fusil': { nombre: 'Fusil', tipo: 'arma', vol: V.arma.dist_mediana, fuente: 'CAP04d: arma a distancia mediana' },
    'ranged:escopeta': { nombre: 'Escopeta', tipo: 'arma', vol: V.arma.dist_mediana, fuente: 'CAP04d: arma a distancia mediana' },
    'ranged:pistolaAturdidora': { nombre: 'Pistola aturdidora', tipo: 'arma', vol: V.arma.dist_pequena, fuente: 'CAP04d: arma a distancia pequeña' },
    'ranged:rifle': { nombre: 'Rifle', tipo: 'arma', vol: V.arma.dist_mediana, fuente: 'CAP04d: arma a distancia mediana' },
    'melee:machete': { nombre: 'Machete', tipo: 'arma', vol: V.arma.cc_corta, fuente: 'CAP04d: CC corta (daño 4)' },
    'melee:cuchilloBota': { nombre: 'Cuchillo de bota', tipo: 'arma', vol: V.arma.cc_corta, fuente: 'CAP04d: CC corta (daño 4)' },
    'melee:cuchillo': { nombre: 'Cuchillo', tipo: 'arma', vol: V.arma.cc_corta, fuente: 'CAP04d: CC corta' },
    'melee:cuchilloCaza': { nombre: 'Cuchillo de caza', tipo: 'arma', vol: V.arma.cc_corta, fuente: 'CAP04d: CC corta' },
    'melee:vibroespada': { nombre: 'Vibroespada', tipo: 'arma', vol: V.arma.cc_media, fuente: 'CAP04d: CC media (espadas)' },
    'gear:mochila': { nombre: 'Mochila pequeña', tipo: 'mochila', vol: V.mochila.pequena.vol, capacidad: V.mochila.pequena.capacidad, fuente: 'CAP02: mochila pequeña, 5 vol de capacidad' },
    'gear:mochilaMedica': { nombre: 'Mochila médica (pequeña)', tipo: 'mochila', vol: V.mochila.pequena.vol, capacidad: V.mochila.pequena.capacidad, fuente: 'CAP02: mochila pequeña' },
    'gear:mochilaMediana': { nombre: 'Mochila mediana', tipo: 'mochila', vol: V.mochila.mediana.vol, capacidad: V.mochila.mediana.capacidad, fuente: 'CAP02: mochila mediana, 15 vol' },
    'gear:mochilaAcampada': { nombre: 'Mochila de acampada', tipo: 'mochila', vol: V.mochila.acampada.vol, capacidad: V.mochila.acampada.capacidad, fuente: 'CAP02: mochila de acampada, 30 vol' },
    'gear:escaner': { nombre: 'Escáner multifunción', tipo: 'objeto', vol: 1, fuente: 'CAP02, equipamiento Tecnológica' },
    'gear:escanerMedico': { nombre: 'Escáner de análisis avanzado', tipo: 'objeto', vol: 1, fuente: 'CAP02, equipamiento Académica' },
    'gear:kitHerramientas': { nombre: 'Kit de herramientas completo', tipo: 'objeto', vol: 3, fuente: 'CAP02, equipamiento Tecnológica' },
    'gear:medikit': { nombre: 'Medikit completo', tipo: 'objeto', vol: 2, fuente: 'CAP02, equipamiento Académica' },
    'gear:botiquin': { nombre: 'Kit de primeros auxilios básico', tipo: 'objeto', vol: 1, fuente: 'CAP02, equipamiento Combatiente' },
    'gear:senueloMecanico': { nombre: 'Señuelo mecánico', tipo: 'objeto', vol: 2, fuente: 'La jaula vacía: equipo del contrato (volumen asignado como un medikit)' },
    'gear:cuerdaAnclajes': { nombre: 'Cuerda y anclajes', tipo: 'objeto', vol: 2, fuente: 'La jaula vacía: equipo del contrato (volumen asignado como un medikit)' },
    'gear:calculadoraDosis': { nombre: 'Calculadora de dosis', tipo: 'objeto', vol: 0.5, fuente: 'Como un comunicador' },
    'gear:botiquinVeterinario': { nombre: 'Botiquín veterinario', tipo: 'objeto', vol: 2, fuente: 'Como el medikit completo (CAP02)' },
    'gear:sedante': { nombre: 'Sedante (1 dosis)', tipo: 'objeto', vol: 0.1, fuente: 'Una dosis, como una carga de munición (CAP04d)' },
    'gear:comunicador': { nombre: 'Comunicador', tipo: 'objeto', vol: 0.5, fuente: 'CAP02' },
    'gear:cargador': { nombre: 'Cargador', tipo: 'objeto', vol: 0.1, fuente: 'CAP04d: munición 0,1 vol por carga; una carga = una descarga completa (un cargador)' },
    'gear:creditos': { nombre: 'Plasti-Créditos', tipo: 'objeto', vol: 0, fuente: 'Dinero: no ocupa' },
    'vehicle:utilitarioUrbano': { nombre: 'Vehículo utilitario urbano', tipo: 'vehiculo', vol: 0, fuente: 'No se carga encima' }
  };
  function objeto(id) { var m = /^armor:blindaje(\d+)$/.exec(id || ''); if (m) return armaduraDeBlindaje(+m[1]); var d = CATALOGO[id]; return d ? Object.assign({ id: id }, d) : { id: id, nombre: id, tipo: 'objeto', vol: null, desconocido: true }; }
  // Dónde va un objeto si nadie ha dicho otra cosa: armadura puesta, mochila a la espalda, armas en la mano o en su funda,
  // vehículos fuera, y el resto dentro de la primera mochila llevada (si cabe) o colgado de ella.
  function ubicacionPorDefecto(def, estado) {
    if (def.tipo === 'vehiculo') return 'aparte';
    if (estado === 'colgado') return 'colgado';
    if (def.tipo === 'armadura') return 'puesta';
    if (def.tipo === 'mochila') return 'espalda';
    if (estado === 'guardado') return 'mochila';
    if (def.tipo === 'arma') return estado === 'equipado' ? 'mano' : 'funda';
    return estado === 'en_uso' ? 'mano' : 'mochila';
  }
  // Reparto de partida de una lista de ids (ficha recién creada, botín recogido de golpe): armadura puesta,
  // mochila a la espalda, armas en su funda, y cada objeto dentro de la primera mochila con hueco; si no cabe, colgado.
  // Devuelve objetos en el formato de SENDA_REGLAS.evaluarCarga.
  function repartir(ids) {
    // ids: ids de catálogo o piezas { ref, nombre?, vol? } (botín recogido: la munición trae su propio volumen).
    var lista = (ids || []).map(function (id, i) {
      var e = typeof id === 'string' ? { ref: id } : id, o = objeto(e.ref);
      if (e.vol != null) o.vol = e.vol; if (e.nombre) o.nombre = e.nombre;
      o.id = e.ref + '#' + i; o.ref = e.ref; return o;
    });
    var mochilas = lista.filter(function (o) { return o.tipo === 'mochila'; });
    var hueco = mochilas.map(function (m) { return m.capacidad || 0; });
    return lista.filter(function (o) { return o.tipo !== 'vehiculo'; }).map(function (o) {
      var r = { id: o.id, ref: o.ref, nombre: o.nombre, vol: o.vol == null ? 0 : o.vol, desconocido: !!o.desconocido };
      if (o.tipo === 'armadura') r.ubicacion = 'puesta';
      else if (o.tipo === 'mochila') { r.ubicacion = 'espalda'; r.capacidad = o.capacidad; }
      else if (o.tipo === 'arma') r.ubicacion = 'funda';
      else {
        var k = hueco.findIndex(function (h) { return h >= r.vol; });
        if (k >= 0) { hueco[k] -= r.vol; r.ubicacion = 'mochila'; r.dentroDe = mochilas[k].id; }
        else if (mochilas.length) { r.ubicacion = 'colgado'; r.dentroDe = mochilas[0].id; }
        else r.ubicacion = 'mano';
      }
      return r;
    });
  }
  // De los estados del inventario del juego a ubicaciones de carga. entradas: [{ id (instancia), ref (id de catálogo), nombre, estado }]
  // estado: 'equipado' (puesto: armadura puesta, arma en su funda, objeto a mano en el cinturón), 'en_uso' (en la mano),
  // 'guardado' (dentro de la mochila; sin mochila, en los bolsillos), 'colgado' (de la mochila, +50 %, a mano).
  // La mochila siempre va a la espalda. Lo guardado entra en la primera mochila con hueco; si ninguna lo tiene, en la primera (y evaluarCarga avisará).
  function aObjetosCarga(entradas) {
    var defs = (entradas || []).map(function (e) { var d = objeto(e.ref); return { e: e, d: d }; });
    var mochilas = defs.filter(function (x) { return x.d.tipo === 'mochila'; });
    var hueco = mochilas.map(function (x) { return x.d.capacidad || 0; });
    return defs.filter(function (x) { return x.d.tipo !== 'vehiculo'; }).map(function (x) {
      var e = x.e, d = x.d, r = { id: e.id, ref: e.ref, nombre: e.nombre || d.nombre, vol: e.vol != null ? e.vol : (d.vol == null ? 0 : d.vol), desconocido: !!d.desconocido, estado: e.estado };
      if (d.tipo === 'mochila') { r.ubicacion = 'espalda'; r.capacidad = d.capacidad; return r; }
      var estado = e.estado;
      if (estado === 'colgado') { if (mochilas.length) { r.ubicacion = 'colgado'; r.dentroDe = mochilas[0].e.id; } else { r.ubicacion = 'colgado'; r.dentroDe = null; } return r; }
      if (estado === 'en_uso') { r.ubicacion = d.tipo === 'armadura' ? 'puesta' : 'mano'; return r; }
      if (estado === 'equipado') { r.ubicacion = d.tipo === 'armadura' ? 'puesta' : 'funda'; return r; }
      if (!mochilas.length) { r.ubicacion = 'funda'; r.bolsillo = true; return r; }
      var k = hueco.findIndex(function (h) { return h >= r.vol; }); if (k < 0) k = 0;
      hueco[k] -= r.vol; r.ubicacion = 'mochila'; r.dentroDe = mochilas[k].e.id; return r;
    });
  }
  // --- Registro de caídos: qué se puede sacar de la ficha de un caído. Solo lo que su ficha declara: armas, blindaje,
  // munición y créditos (`creditos`) u otros objetos (`botin`: [ids o nombres]). Nada inventado.
  function normal(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\(.*?\)/g, '').trim(); }
  var POR_NOMBRE = {}; Object.keys(CATALOGO).forEach(function (id) { POR_NOMBRE[normal(CATALOGO[id].nombre)] = id; });
  function refPorNombre(nombre) {
    var n = normal(nombre); if (POR_NOMBRE[n]) return POR_NOMBRE[n];
    var mejor = null; Object.keys(POR_NOMBRE).forEach(function (k) { if (n.indexOf(k) === 0 && (!mejor || k.length > mejor.length)) mejor = k; });
    return mejor ? POR_NOMBRE[mejor] : null;
  }
  // Blindaje N en unas zonas → una armadura de ese nivel con el volumen por zona de CAP03 (cabeza 1, torso 5, extremidad 1).
  var PESO_ZONA = { cabeza: 1, torso: 5, brazo_izq: 1, brazo_der: 1, pierna_izq: 1, pierna_der: 1, brazos: 2, piernas: 2, extremidades: 4 };
  function armaduraDeBlindaje(n, zonas) {
    var tipo = n <= 1 ? 'ligera' : n === 2 ? 'ligera_avanzada' : n === 3 ? 'media' : n <= 5 ? 'pesada' : 'acorazada';
    var lista = zonas && zonas.length ? zonas : ['torso', 'cabeza'];
    var cuenta = lista.reduce(function (t, z) { return t + (PESO_ZONA[z] || 1); }, 0);
    if (n === 2 && cuenta === 6) return objeto('armor:ligera');
    return { id: 'armor:blindaje' + n, nombre: 'Blindaje ' + n + ' (' + lista.join(', ') + ')', tipo: 'armadura', vol: Z[tipo] * cuenta, fuente: 'CAP03: ' + tipo + ' × ' + cuenta + ' zonas' };
  }
  function piezaDeArma(a) {
    if (!a || !a.nombre || normal(a.nombre) === 'sin arma') return null;
    var ref = a.equipoId || refPorNombre(a.nombre), d = ref ? objeto(ref) : { id: null, nombre: a.nombre, tipo: 'arma', vol: null, desconocido: true };
    return { ref: ref, nombre: a.nombre, tipo: 'arma', vol: d.vol, desconocido: !!d.desconocido, recursos: null };
  }
  function botinDe(ficha) {
    if (!ficha) return [];
    // Misma función para fichas del QS (arma, municion) y actores del táctico o de teseo (armaPrimaria, municion.primaria).
    if (!ficha.arma && ficha.armaPrimaria) ficha = Object.assign({}, ficha, { arma: ficha.armaPrimaria, municion: (ficha.municion && ficha.municion.primaria) || ficha.municion });
    var piezas = [];
    var principal = piezaDeArma(ficha.arma);
    if (principal) {
      var m = ficha.municion || {}, balas = (m.cargador || 0) + (m.reserva || 0);
      principal.visibilidad = 'evidente';
      piezas.push(principal);
      // CAP04d: 0,1 vol por carga, y una carga es una descarga completa (un cargador). El cargador empezado cuenta entero.
      var cargas = ficha.arma.magazineSize > 0 ? Math.ceil(balas / ficha.arma.magazineSize) : 1;
      if (balas > 0) piezas.push({ ref: 'gear:cargador', nombre: 'Munición de ' + ficha.arma.nombre.toLowerCase() + ' (' + cargas + (cargas === 1 ? ' cargador, ' : ' cargadores, ') + balas + ' disparos)', tipo: 'objeto', vol: Math.round(CATALOGO['gear:cargador'].vol * cargas * 10) / 10, visibilidad: 'a_la_vista', municion: { arma: principal.ref, balas: balas, cargas: cargas } });
    }
    [ficha.armaSecundaria, ficha.armaCCEquipo, ficha.armaCC].forEach(function (a) { var p = piezaDeArma(a); if (p && !piezas.some(function (q) { return q.nombre === p.nombre; })) { p.visibilidad = 'a_la_vista'; piezas.push(p); } });
    var b = ficha.armadura && ficha.armadura.nombre ? (ficha.armadura.equipoId ? objeto(ficha.armadura.equipoId) : armaduraDeBlindaje(ficha.armadura.blindaje || 0, ficha.armadura.zonas)) : (ficha.blindaje > 0 ? armaduraDeBlindaje(ficha.blindaje, ficha.blindajeZonas) : null);
    if (b && !b.desconocido) piezas.push({ ref: b.id, nombre: b.nombre, tipo: 'armadura', vol: b.vol, recursos: null, visibilidad: 'evidente', lento: true, dotacion: ficha.corporacion ? { corporacion: ficha.corporacion, revelarConFlag: ficha.revelarConFlag || null } : undefined });
    (ficha.botin || []).forEach(function (x) { var ref = CATALOGO[x] ? x : refPorNombre(x), d = ref ? objeto(ref) : null; piezas.push({ ref: ref, nombre: d ? d.nombre : String(x), tipo: d ? d.tipo : 'objeto', vol: d ? d.vol : null, desconocido: !d, visibilidad: 'a_la_vista' }); });
    // `oculto`: [{ id o nombre, dificultad, nombre? }] — lo que lleva escondido (forro, bota, compartimento): con calma y tirada.
    (ficha.oculto || []).forEach(function (x) { var o = typeof x === 'string' ? { id: x } : x, ref = CATALOGO[o.id] ? o.id : refPorNombre(o.id || o.nombre), d = ref ? objeto(ref) : null;
      piezas.push({ ref: ref, nombre: o.nombre || (d ? d.nombre : String(o.id)), tipo: d ? d.tipo : 'objeto', vol: d ? d.vol : (o.vol != null ? o.vol : null), desconocido: !d && o.vol == null, visibilidad: 'oculto', dificultad: o.dificultad || 0, creditos: o.creditos || 0 }); });
    if (ficha.creditos > 0) piezas.push({ ref: 'gear:creditos', nombre: ficha.creditos + ' PC', tipo: 'creditos', vol: 0, creditos: ficha.creditos, visibilidad: 'a_la_vista' });
    return piezas;
  }
  function cargaDeIds(ids, F, C, op) { var objs = repartir(ids); return Object.assign(R.evaluarCarga(objs, F, C, op), { objetos: objs }); }
  return { CATALOGO: CATALOGO, objeto: objeto, ubicacionPorDefecto: ubicacionPorDefecto, repartir: repartir, cargaDeIds: cargaDeIds, aObjetosCarga: aObjetosCarga, botinDe: botinDe, refPorNombre: refPorNombre, armaduraDeBlindaje: armaduraDeBlindaje };
});
