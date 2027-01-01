/* combate.js — SENDA_COMBATE: combate por actuaciones en 3D para las páginas de teseo/.
   Cuatro capas:
     1. nucleo  — reglas puras (CAP03 / A0 / QS), sin DOM ni THREE. Se prueba en Node.
     2. espacio — línea de tiro y cobertura por rayos contra cajas [x0,z0,x1,z1,y0,y1].
     3. iniciar — el controlador: iniciativa, rondas, turno del jugador (menú), IA, eventos de canon y la interfaz.
     4. escena  — poses, pasos, reacciones y cámara de seguimiento comunes a las páginas 3D (asedio, ruinas).
   Depende de SENDA_REGLAS (reglas/reglas.js) para toda tirada. THREE solo hace falta para la interfaz 3D
   (proyectar etiquetas y pintar el círculo de movimiento); sin THREE el combate funciona igual (pruebas).
   Reglas que sigue (fuente):
     - Iniciativa 2d10 como d100 (01–100, el 00 vale 100) + Iniciativa; resto 100 mientras sea positivo (CAP03, A0).
     - Ataque: tirada → éxitos − defensa CC → Blindaje (zona + cobertura) − Pen → + críticos + cadencia → daño × netos
       (CAP03 «Estructura de un ataque»; JUEGO_QS/src/combat/combat.js resolverImpacto).
     - Localización por el dado de unidades (CAP03). Desbordamiento por impacto único (CAP03).
     - PV en tres niveles Sano/Herido/Tullido de capacidad PV base; −10 / −20 (CAP03).
     - Cobertura +1/+2/+3 de Blindaje (CAP03). Movimiento evasivo −10/−20 a los que te disparan (CAP03).
     - Apuntar: acción completa sin moverse, con mira; eliges localización y +1 al daño; Tiro Certero (DM 75) +2 (CAP03).
     - Cadencia: tiro +0, ráfaga (3) +1, cargador (9) +2, solo si impacta (CAP03).
     - Pifias 97/98/99 de armas de fuego y CC (CAP03).
     - IA: decidirAccion de JUEGO_QS/src/tactical/ai/tacticalAI.js (mismo orden), con perfiles narrativos.
     - Suelo canónico (decisión de Miguel): los personajes con canon no pasan de 1 PV y un aliado los cubre.
     - Las heridas se curan al acabar el combate (decisión de Miguel). */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica(raiz);
  else raiz.SENDA_COMBATE = fabrica(raiz);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (G) {
  'use strict';
  var VERSION = '1.9.0'; // 1.9.0: fases y zonas del bestiario, corroer, sujetar, sorpresa y perder el interés
  // Dónde está este archivo: de ahí se carga camera-controls (vendor/), también si la página está en otra carpeta.
  var AQUI = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) || '';
  var AGACHADO = { alto: 0.6, apoyo: 10 }, MEDIKIT_ALCANCE = 2, REUBICAR = 5; // agacharse y reubicarse entre asaltos: propuestas de Miguel (no están en el manual)
  var RODEO = [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.75, -1.75];
  var R = G.SENDA_REGLAS || null;
  function usarReglas(r) { R = r; }
  function reglas() { if (!R) throw new Error('SENDA_COMBATE: falta SENDA_REGLAS (carga reglas/reglas.js antes)'); return R; }
  // Carga y registro de caídos necesitan reglas/catalogoEquipo.js junto a reglas.js: en el navegador se carga solo, al lado.
  if (!G.SENDA_EQUIPO && typeof document !== 'undefined') {
    var tagR = [].slice.call(document.querySelectorAll('script[src]')).find(function (x) { return /reglas\.js(\?|$)/.test(x.getAttribute('src')); });
    if (tagR && !document.querySelector('script[src*="catalogoEquipo.js"]')) { var sE = document.createElement('script'); sE.src = tagR.getAttribute('src').replace(/reglas\.js/, 'catalogoEquipo.js'); document.head.appendChild(sE); }
  }

  // =====================================================================================================
  // 1. NÚCLEO
  // =====================================================================================================
  var LOC = { 0: 'cabeza', 9: 'ojos', 8: 'pecho', 7: 'oidos', 6: 'mandibula', 5: 'espalda', 4: 'brazo_d', 3: 'brazo_i', 2: 'pierna_d', 1: 'pierna_i' };
  var ZONA = { cabeza: 'cabeza', ojos: 'cabeza', oidos: 'cabeza', mandibula: 'cabeza', pecho: 'torso', espalda: 'torso', brazo_d: 'brazos', brazo_i: 'brazos', pierna_d: 'piernas', pierna_i: 'piernas' };
  var NOMBRE_LOC = { cabeza: 'la cabeza', ojos: 'los ojos', oidos: 'un oído', mandibula: 'la mandíbula', pecho: 'el pecho', espalda: 'la espalda', brazo_d: 'el brazo derecho', brazo_i: 'el brazo izquierdo', pierna_d: 'la pierna derecha', pierna_i: 'la pierna izquierda' };
  var LOCALIZACIONES = ['cabeza', 'pecho', 'espalda', 'brazo_d', 'brazo_i', 'pierna_d', 'pierna_i', 'ojos', 'oidos', 'mandibula'];
  var CADENCIA = { tiro: { balas: 1, exitos: 0, nombre: 'tiro a tiro' }, rafaga: { balas: 3, exitos: 1, nombre: 'ráfaga' }, cargador: { balas: 9, exitos: 2, nombre: 'cargador' } };
  var COBERTURA = { ninguna: 0, parcial: 1, solida: 2, total: 3 };
  var NOMBRE_COB = ['sin cobertura', 'cobertura parcial', 'cobertura sólida', 'cobertura total'];
  var NIVELES = ['sano', 'herido', 'tullido', 'muerto'];

  function nombreZona(c, loc) { var k = zonaPropia(c.pv, loc); return k && k.indexOf('pata') === 0 ? 'una pata' : k === 'torso' ? 'el cuerpo' : c.ficha.sinMiembros ? 'el amasijo' : NOMBRE_LOC[loc]; }
  function localizacion(tirada) { return LOC[tirada % 10]; }

  // ---- PV: tres niveles de capacidad PV base (CAP03) ----
  /* Además de los tres niveles, dos formas propias del bestiario (CAP07), para quien las declare en su ficha:
     fases: [{n:'Herida',pv:40},{n:'Quebrada',pv:10}] → una sola reserva, sin penalizadores ni desbordamiento (Sabandija del Pecio).
     zonas: {pv:10,patas:4,inmoviliza:2} → cada parte con los suyos; el daño no pasa de una a otra (Araña del Pecio). Perder la cabeza o el torso la mata. */
  function crearPV(base, o) {
    if (o && o.fases) return { base: o.fases[0].pv, danio: 0, fases: o.fases, tope: o.fases.reduce(function (s, f) { return s + f.pv; }, 0) };
    if (o && o.zonas) { var z = { cabeza: 0, torso: 0 }; for (var i = 1; i <= o.zonas.patas; i++) z['pata_' + i] = 0; return { base: o.zonas.pv, danio: 0, zonas: z, inmoviliza: o.zonas.inmoviliza, tope: o.zonas.pv * (2 + o.zonas.patas) }; }
    if (!(base > 0)) throw new Error('SENDA_COMBATE: PV base no válido'); return { base: base, danio: 0 }; }
  function topePV(pv) { return pv.tope || pv.base * 3; }
  function rotas(pv) { return pv.zonas ? Object.keys(pv.zonas).filter(function (k) { return pv.zonas[k] >= pv.base; }) : []; }
  function patasRotas(pv) { return rotas(pv).filter(function (k) { return k.indexOf('pata') === 0; }).length; }
  var PATA = { brazo_d: 1, brazo_i: 2, pierna_d: 3, pierna_i: 4 };
  function zonaPropia(pv, loc) { if (!pv.zonas) return null; var z = ZONA[loc] || 'torso'; return z === 'cabeza' || z === 'torso' ? z : 'pata_' + PATA[loc]; }
  function nivelPV(pv) { if (pv.tope) return pv.danio >= pv.tope || rotas(pv).some(function (k) { return k === 'cabeza' || k === 'torso'; }) ? 'muerto' : 'sano'; return NIVELES[Math.min(3, Math.floor(pv.danio / pv.base))]; }
  function restoPV(pv) { var n = nivelPV(pv); return n === 'muerto' ? 0 : pv.tope ? pv.tope - pv.danio : pv.base - (pv.danio % pv.base); }
  function textoPV(pv) { var n = nivelPV(pv);
    if (pv.fases && n !== 'muerto') { var d = pv.danio, f = pv.fases.filter(function (x) { if (d < x.pv) return true; d -= x.pv; return false; })[0]; return f.n + ' ' + (f.pv - d) + '/' + f.pv; }
    if (pv.zonas && n !== 'muerto') { var q = patasRotas(pv), t = Object.keys(pv.zonas).length - 2; return (q >= pv.inmoviliza ? 'Inmovilizada' : pv.danio ? 'Tocada' : 'Entera') + ' · cabeza ' + (pv.base - pv.zonas.cabeza) + ' · torso ' + (pv.base - pv.zonas.torso) + ' · patas ' + (t - q) + '/' + t; }
    return n === 'muerto' ? 'Muerto' : (n[0].toUpperCase() + n.slice(1)) + ' ' + restoPV(pv) + '/' + pv.base; }
  /** Aplica el daño final de UN impacto. opciones.suelo: no baja de 1 PV (personajes con canon). */
  function aplicarDanio(pv, danio, loc, opciones) {
    var o = opciones || {}, zona = ZONA[loc] || 'torso', antes = nivelPV(pv);
    if (pv.tope) { var k = zonaPropia(pv, loc), cabe = k ? pv.base - pv.zonas[k] : pv.tope - pv.danio, entra = Math.min(cabe, Math.max(0, danio)), rompe = !!k && entra > 0 && entra >= cabe; if (k) pv.zonas[k] += entra; pv.danio += entra; var fin = nivelPV(pv);
      return { antes: antes, despues: fin, desborda: false, mortal: false, inutiliza: rompe && fin !== 'muerto', zona: k, suelo: false, muerto: fin === 'muerto' }; }
    var umbral = zona === 'torso' ? pv.base * 2 : pv.base, desborda = danio > 0 && danio >= umbral;
    var mortal = desborda && (zona === 'cabeza' || zona === 'torso');
    var nuevo = pv.danio + Math.max(0, danio), tope = pv.base * 3, suelo = false;
    if (mortal) nuevo = tope;
    if (o.suelo && nuevo >= tope) { nuevo = tope - 1; suelo = true; }
    pv.danio = Math.min(tope, nuevo);
    var despues = nivelPV(pv);
    return { antes: antes, despues: despues, desborda: desborda, mortal: mortal && !suelo, inutiliza: desborda && !mortal && (zona === 'brazos' || zona === 'piernas'), suelo: suelo, muerto: despues === 'muerto' };
  }
  function curar(pv, n) { pv.danio = Math.max(0, pv.danio - n); }

  /** Éxitos normales y de crítico de una tirada ya interpretada (el crítico se suma DESPUÉS del Blindaje, CAP03). */
  function exitosDe(res) {
    if (!res.exito) return { normales: 0, critico: 0 };
    var crit = res.critico ? (res.tirada === 0 ? 3 : res.tirada === 1 ? 2 : 1) : 0;
    return { normales: res.grados - crit, critico: crit };
  }

  /** Efecto de una pifia (CAP03, tabla «Pifias en combate»). */
  function efectoPifia(tirada, tipo) {
    if (tipo === 'cc') return tirada === 99 ? { id: 'rotura', texto: 'Regla del 99: el arma se rompe o pierdes el control.' } : tirada === 98 ? { id: 'ventaja', texto: 'Pifia: ventaja clara para el rival.' } : { id: 'desplazada', texto: 'Mal golpe: el arma se te desplaza.' };
    return tirada === 99 ? { id: 'inutilizada', texto: 'Regla del 99: el arma se encasquilla sin arreglo en este combate.' } : tirada === 98 ? { id: 'grave', texto: 'Encasquillamiento grave: hace falta una acción para arreglarlo.' } : { id: 'encasquilla', texto: 'Se encasquilla: una acción menor para arreglarlo.' };
  }

  /**
   * Resuelve un ataque completo (tirada incluida).
   * o: { habilidad, situacionales:[{origen,valor}], fijos, herida, rng, tirada (forzada, opcional),
   *      tipo:'distancia'|'cc', danio, pen, blindaje:{cabeza,torso,brazos,piernas}|número, cobertura (0..3),
   *      cadencia:'tiro'|'rafaga'|'cargador', apuntado:{loc, bono}, exitosDefensa }
   */
  function resolverAtaque(o) {
    var Rg = reglas();
    var h = Rg.habilidadEfectiva({ habilidad: o.habilidad, situacionales: o.situacionales || [], fijos: o.fijos || [], herida: o.herida || 'sano' });
    var tirada = o.tirada != null ? o.tirada : Rg.d100(o.rng);
    var res = Rg.interpretar(tirada, h.efectiva);
    var out = { tirada: res.tirada, tiradaTexto: res.tiradaTexto, efectiva: h.efectiva, desglose: h.desglose, avisos: h.avisos, resultado: res.resultado, exito: res.exito, impacto: false, danio: 0, localizacion: null, netos: 0 };
    if (!res.exito) { if (res.pifia) out.pifia = efectoPifia(res.tirada, o.tipo); return out; }
    var e = exitosDe(res), loc = o.apuntado && o.apuntado.loc ? o.apuntado.loc : localizacion(res.tirada);
    var tr = tronEn(o.tron, loc), bl = (typeof o.blindaje === 'number' ? o.blindaje : ((o.blindaje || {})[ZONA[loc]] || 0)) + tr; if (tr) out.tron = tr;
    var cbv = typeof o.cobertura === 'function' ? o.cobertura(loc) : o.cobertura || 0; // por un boquete, la protección depende de por dónde pase el disparo
    var total = bl + cbv, efectivo = Math.max(0, total - (o.pen || 0));
    var cad = (CADENCIA[o.cadencia || 'tiro'] || CADENCIA.tiro).exitos;
    var netos = Math.max(0, e.normales - Math.max(0, o.exitosDefensa || 0)) - efectivo + e.critico + cad;
    var base = (o.danio || 1) + (o.apuntado ? (o.apuntado.bono || 1) : 0);
    out.localizacion = loc; out.exitos = e.normales; out.exitosCritico = e.critico; out.cadencia = cad; out.blindajeTotal = total; out.blindajeEfectivo = efectivo;
    out.netos = netos; out.impacto = netos > 0; out.danioBase = base; out.danio = netos > 0 ? base * netos : 0;
    return out;
  }

  /** Recubrimiento de Tron de una localización (CAP04d, Catálogo §7): se suma a la armadura. T = { cabeza, torso, brazo_d, brazo_i, pierna_d, pierna_i }. */
  function tronEn(T, loc) { return T && (T[loc] || T[ZONA[loc]]) || 0; }

  /** Cuántos éxitos normales hacen falta para hacer daño (para el desglose antes de disparar). */
  function exitosNecesarios(blindajeTotal, pen, cadencia) { return Math.max(1, Math.max(0, blindajeTotal - (pen || 0)) + 1 - ((CADENCIA[cadencia || 'tiro'] || CADENCIA.tiro).exitos)); }

  /** Orden de las actuaciones de una ronda: valor desc; empate → más Iniciativa; luego el jugador. */
  function ordenar(actuaciones) {
    return actuaciones.slice().sort(function (a, b) { return (b.valor - a.valor) || ((b.ini || 0) - (a.ini || 0)) || ((b.jugador ? 1 : 0) - (a.jugador ? 1 : 0)); });
  }

  /** Movimiento evasivo: una tirada de Esquivar; penalizador para los que te disparan (CAP03). */
  function evasivo(habEsquivar, herida, rng, fijos) {
    var Rg = reglas(), t = Rg.tirar({ habilidad: habEsquivar, herida: herida || 'sano', fijos: fijos || [], rng: rng });
    var pen = t.resultado === 'critico' ? -20 : t.exito ? (t.grados >= 2 ? -20 : -10) : 0;
    return { tirada: t, penalizador: pen };
  }

  // =====================================================================================================
  // 2. ESPACIO
  // =====================================================================================================
  function caja(a) { return Array.isArray(a) ? { x0: a[0], z0: a[1], x1: a[2], z1: a[3], y0: a[4], y1: a[5] } : a; }
  function dentro(p, c, m) { m = m || 0; return p.x > c.x0 - m && p.x < c.x1 + m && p.z > c.z0 - m && p.z < c.z1 + m && p.y > c.y0 - m && p.y < c.y1 + m; }
  /** ¿El segmento p→q atraviesa la caja c? (método de las losas) */
  function cortaCaja(p, q, c) {
    var tmin = 0, tmax = 1, ej = [['x', 'x0', 'x1'], ['y', 'y0', 'y1'], ['z', 'z0', 'z1']];
    for (var i = 0; i < 3; i++) {
      var a = ej[i][0], lo = c[ej[i][1]], hi = c[ej[i][2]], d = q[a] - p[a];
      if (Math.abs(d) < 1e-9) { if (p[a] < lo || p[a] > hi) return false; continue; }
      var t1 = (lo - p[a]) / d, t2 = (hi - p[a]) / d; if (t1 > t2) { var s = t1; t1 = t2; t2 = s; }
      if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) return false;
    }
    return tmax > 0.002 && tmin < 0.998;
  }
  /** Primera caja que tapa el segmento (ignora las que contienen un extremo). */
  function tapa(cajas, p, q, sabe) {
    var mejor = null;
    for (var i = 0; i < cajas.length; i++) { var c = cajas[i]; if (c.transparente || dentro(p, c) || dentro(q, c)) continue; if (cortaCaja(p, q, c)) { if (sabe && c.abre && sabe(c) && c.abre(p, q)) continue; if (!mejor || (c.solidez || 0) > (mejor.solidez || 0)) mejor = c; } }
    return mejor;
  }
  /** Lo primero sólido en la línea p→q y dónde lo toca: {c, t, p}. Respeta los boquetes que se conocen. */
  function primera(cajas, p, q, sabe) {
    var m = null; cajas.forEach(function (c) { if (c.transparente || dentro(p, c) || !cortaCaja(p, q, c) || (sabe && c.abre && sabe(c) && c.abre(p, q))) return;
      var t = 0; [['x', 'x0', 'x1'], ['y', 'y0', 'y1'], ['z', 'z0', 'z1']].forEach(function (e) { var d = q[e[0]] - p[e[0]]; if (Math.abs(d) > 1e-9) t = Math.max(t, Math.min((c[e[1]] - p[e[0]]) / d, (c[e[2]] - p[e[0]]) / d)); });
      if (!m || t < m.t) m = { c: c, t: t }; });
    if (m) m.p = { x: p.x + (q.x - p.x) * m.t, y: p.y + (q.y - p.y) * m.t, z: p.z + (q.z - p.z) * m.t }; return m; }
  var ALTURAS = [0.86, 0.63, 0.29]; // cabeza, torso y piernas, en fracción de la altura del blanco (1,5 / 1,1 / 0,5 m a 1,75 m)
  /**
   * Cobertura del blanco visto desde el ojo del atacante: tres rayos (cabeza, torso, piernas).
   * 0 tapados → ninguna; 1–2 → media (se puede disparar; la cobertura suma Blindaje); 3 → completa (no hay línea de tiro).
   * Solidez: la mayor de las cajas que tapan (parcial 1 · sólida 2 · total 3).
   */
  /* Boquetes (EXPERIMENTAL, aprobado por Miguel el 28/12/26; solo si la escena da cajas con abre(p, q) o rota). Tres cosas distintas:
     ver (del ojo a esa parte del cuerpo), disparar (del cañón a esa parte: el arma va junto al ojo, un poco más baja y por delante, y si no cabe delante se recoge)
     y pasar (eso lo deciden las colisiones: por un boquete no pasa nadie). La localización sale del dado, como siempre: si la línea del cañón a esa parte cabe por la
     abertura, el material que falta no protege; si toca el borde o la pared, cuenta la solidez de la pieza. No hay ningún modificador nuevo. */
  var CUERPO = {}; // puntos de cada parte: [altura en fracción de la estatura, a la izquierda en metros], cada 6 cm, y del centro hacia fuera
  [['cabeza', 0.87, 0.97, -0.07, 0.07], ['pecho', 0.53, 0.82, -0.16, 0.16], ['brazo_d', 0.45, 0.8, -0.28, -0.2], ['brazo_i', 0.45, 0.8, 0.2, 0.28], ['pierna_d', 0.04, 0.5, -0.17, -0.04], ['pierna_i', 0.04, 0.5, 0.04, 0.17]].forEach(function (r) {
    var L = [], ny = Math.max(2, Math.round((r[2] - r[1]) * 1.75 / 0.06)), nx = Math.max(1, Math.round((r[4] - r[3]) / 0.06)), my = (r[1] + r[2]) / 2, mx = (r[3] + r[4]) / 2;
    for (var i = 0; i <= ny; i++) for (var j = 0; j <= nx; j++) L.push([r[1] + (r[2] - r[1]) * i / ny, r[3] + (r[4] - r[3]) * j / nx]);
    CUERPO[r[0]] = L.sort(function (p, q) { return Math.hypot((p[0] - my) * 1.75, p[1] - mx) - Math.hypot((q[0] - my) * 1.75, q[1] - mx); });
  });
  var MISMA = { espalda: 'pecho', ojos: 'cabeza', oidos: 'cabeza', mandibula: 'cabeza' };
  function canon(cajas, ojo, q, sabe) {
    var dx = q.x - ojo.x, dz = q.z - ojo.z, L = Math.hypot(dx, dz) || 1, b = { x: ojo.x + dx / L * 0.45 - dz / L * 0.03, y: ojo.y - 0.06, z: ojo.z + dz / L * 0.45 + dx / L * 0.03 };
    for (var i = 0; i < cajas.length; i++) { var c = cajas[i]; if (c.transparente || dentro(ojo, c)) continue; if ((dentro(b, c, 0.02) || cortaCaja(ojo, b, c)) && !(c.abre && sabe(c) && c.abre(ojo, q))) return { x: ojo.x, y: ojo.y - 0.06, z: ojo.z }; }
    return b;
  }
  function porAberturas(cajas, ojo, pies, alto, sabe) {
    var dx = pies.x - ojo.x, dz = pies.z - ojo.z, L = Math.hypot(dx, dz) || 1, out = { ve: false, abiertas: {}, frena: {} };
    cajas = cajas.filter(function (c) { return !c.transparente && c.x1 > Math.min(ojo.x, pies.x) - 0.6 && c.x0 < Math.max(ojo.x, pies.x) + 0.6 && c.z1 > Math.min(ojo.z, pies.z) - 0.6 && c.z0 < Math.max(ojo.z, pies.z) + 0.6; });
    var ult = null, corta = function (c, p, q) { return !dentro(p, c) && !dentro(q, c) && cortaCaja(p, q, c) && !(c.abre && sabe(c) && c.abre(p, q)); };
    var para = function (p, q) { if (ult && corta(ult, p, q)) return ult; var t = tapa(cajas, p, q, sabe); if (t) ult = t; return t; }; // casi todas las líneas las para la misma pieza: se mira primero
    Object.keys(CUERPO).forEach(function (loc) { CUERPO[loc].forEach(function (k) { if (out.abiertas[loc]) return;
      var q = { x: pies.x - dz / L * k[1], y: pies.y + alto * k[0], z: pies.z + dx / L * k[1] }, v = para(ojo, q); if (v) { out.frena[loc] = out.frena[loc] || v; return; }
      out.ve = true; var b = canon(cajas, ojo, q, sabe), f = para(b, q); if (f) out.frena[loc] = out.frena[loc] || f; else out.abiertas[loc] = { de: b, a: q };
    }); });
    return out;
  }
  function cobertura(cajas, ojo, pies, alto, sabe) {
    var tap = 0, sol = 0, quien = null, rota = false; alto = alto || 1.75;
    for (var i = 0; i < 3; i++) { var q = { x: pies.x, y: pies.y + alto * ALTURAS[i], z: pies.z }, c = tapa(cajas, ojo, q); if (c) { tap++; rota = rota || !!(c.abre || c.rota); if ((c.solidez || 0) >= sol) { sol = c.solidez || 0; quien = c; } } }
    if (sabe && rota) { var ab = porAberturas(cajas, ojo, pies, alto, sabe), L = Object.keys(ab.abiertas);
      if (L.length) return { tapados: tap, visibilidad: 'media', lineaDeTiro: true, solidez: sol, blindaje: sol, pieza: quien, abertura: ab, abiertas: L, blindajeEn: function (loc) { var k = MISMA[loc] || loc; return ab.abiertas[k] ? 0 : ab.frena[k] ? ab.frena[k].solidez || 0 : sol; }, frenaEn: function (loc) { return ab.frena[MISMA[loc] || loc] || quien; }, nombre: 'por un hueco de ' + (quien && quien.nombre || 'la cobertura') + '; a la vista: ' + L.map(function (k) { return NOMBRE_LOC[k]; }).join(', ') };
      if (tap === 3 && ab.ve) return { tapados: 3, visibilidad: 'completa', lineaDeTiro: false, solidez: sol, blindaje: 0, pieza: quien, soloVer: true, nombre: 'lo ves, pero el arma no llega' }; }
    var vis = tap === 0 ? 'ninguna' : tap === 3 ? 'completa' : 'media';
    return { tapados: tap, visibilidad: vis, lineaDeTiro: vis !== 'completa', solidez: sol, blindaje: vis === 'media' ? sol : 0, pieza: quien, nombre: vis === 'media' ? NOMBRE_COB[sol] + (quien && quien.nombre ? ' (' + quien.nombre + ')' : '') : vis === 'completa' ? 'a cubierto del todo' : 'sin cobertura' };
  }
  /** Ajusta solidez y nombre de las cajas con las piezas marcadas a mano (centro de la caja dentro de la pieza). */
  function marcarCajas(cajas, piezas, solidezPorDefecto) {
    var def = COBERTURA[solidezPorDefecto] != null ? COBERTURA[solidezPorDefecto] : 2;
    return cajas.map(function (a) {
      var c = caja(a); c = { x0: c.x0, z0: c.z0, x1: c.x1, z1: c.z1, y0: c.y0, y1: c.y1, solidez: c.solidez != null ? c.solidez : def, nombre: c.nombre };
      var cen = { x: (c.x0 + c.x1) / 2, y: (c.y0 + c.y1) / 2, z: (c.z0 + c.z1) / 2 };
      (piezas || []).forEach(function (p) { if (!p.caja) return; var pc = caja(p.caja); if (dentro(cen, pc, 0.05)) { c.solidez = COBERTURA[p.solidez] != null ? COBERTURA[p.solidez] : c.solidez; c.nombre = p.nombre || c.nombre; if (p.solidez === 'ninguna') c.transparente = true; } });
      return c;
    });
  }
  /** Puestos generados (ruinas): anillo alrededor de cada caja baja; se quedan los que tienen ≥2 rayos tapados respecto a un centro. */
  function generarPuestos(cajas, centro, o) {
    o = o || {}; var paso = o.paso || 1, sep = o.separacion || 0.7, y = o.y || 0, zona = o.zona, out = [], libre = o.libre || function () { return true; };
    cajas.forEach(function (c) {
      if (c.y1 - c.y0 < 0.7 || c.y0 > y + 1.0 || c.transparente) return;
      for (var x = c.x0 - sep; x <= c.x1 + sep + 1e-6; x += paso) for (var z = c.z0 - sep; z <= c.z1 + sep + 1e-6; z += paso) {
        var borde = Math.abs(x - (c.x0 - sep)) < 1e-6 || Math.abs(x - (c.x1 + sep)) < paso - 1e-6 || Math.abs(z - (c.z0 - sep)) < 1e-6 || Math.abs(z - (c.z1 + sep)) < paso - 1e-6;
        if (!borde) continue; if (zona && (x < zona[0] || x > zona[2] || z < zona[1] || z > zona[3])) continue; if (!libre(x, z)) continue;
        var cb = cobertura(cajas, { x: centro.x, y: (centro.y || y) + 1.5, z: centro.z }, { x: x, y: y, z: z });
        if (cb.tapados >= 2) out.push({ x: +x.toFixed(2), z: +z.toFixed(2), y: y, solidez: cb.solidez, nota: 'generado' });
      }
    });
    return out;
  }

  // =====================================================================================================
  // IA (decidirAccion del QS, con perfiles narrativos)
  // =====================================================================================================
  var PERFILES_BASE = {
    cautious: { buscarCobertura: true, evadirSiGraveHerida: true, priorizarDisparoSobreCC: true },
    aggressive: { buscarCobertura: false, evadirSiGraveHerida: false, priorizarDisparoSobreCC: false },
    defensive: { buscarCobertura: true, evadirSiGraveHerida: true, priorizarDisparoSobreCC: true, noAvanza: true }
  };
  function perfilCompleto(p) { p = p || {}; var b = PERFILES_BASE[p.base] || PERFILES_BASE.cautious, o = {}; for (var k in b) o[k] = b[k]; for (var j in p) o[j] = p[j]; return o; }

  /**
   * Decide UNA acción. ctx: { yo, estado:{principal,menor,mov}, enemigos:[{c, dist, cob}], aliados:[c], puestos:[{x,z,score,dist}] }
   * Orden del QS: evadir si Tullido → buscar cobertura → cambiar arma vacía → disparar al más débil → CC → recargar → (avanzar) → fin.
   */
  /** Huida (Miguel, 09/12/26): hacia la cobertura mas cercana que aleje del atacante, en diagonal (20-100 grados respecto a
   *  la linea atacante-yo), nunca en linea recta hacia atras: no hay clip de andar hacia atras y se ve mejor correr de lado. */
  function huidaDiagonal(ctx, mov) {
    var me = ctx.yoPos, am = ctx.amenaza, l = (ctx.puestos || []).filter(function (q) { return q.dist <= mov && q.dist > 0.6; });
    if (!me || !am) return l.sort(function (a, b) { return b.lejania - a.lejania; })[0] || null;
    var ax = me.x - am.x, az = me.z - am.z, al = Math.hypot(ax, az) || 1;
    var o = l.map(function (q) { var mx = q.x - me.x, mz = q.z - me.z, ml = Math.hypot(mx, mz) || 1; return { q: q, cos: (mx * ax + mz * az) / (ml * al), aleja: Math.hypot(q.x - am.x, q.z - am.z) - al }; });
    var diag = o.filter(function (x) { return x.aleja > 0 && x.cos < 0.94 && x.cos > -0.17; }), cub = diag.filter(function (x) { return x.q.score > 0; });
    var el = (cub.length ? cub : diag.length ? diag : o.filter(function (x) { return x.aleja > 0; })).sort(function (a, b) { return a.q.dist - b.q.dist; })[0];
    return el ? el.q : null;
  }
  function decidir(ctx) {
    var yo = ctx.yo, st = ctx.estado, p = perfilCompleto(yo.perfil), arma = yo.armas[yo.armaActiva];
    var nivel = nivelPV(yo.pv);
    if (p.armasNaturales) { var nd = yo.armas.findIndex(function (a) { return a.tipo === 'distancia' && !a.rota && a.balas > 0; }); if (nd >= 0) { arma = yo.armas[nd]; arma._i = nd; } } // no empuña nada: usa la que convenga
    if (p.ilumina && st.principal) { var obj = ctx.enemigos.filter(function (e) { return e.cob.lineaDeTiro; }).sort(function (a, b) { return a.distJugador - b.distJugador; })[0]; return obj ? { tipo: 'iluminar', blanco: obj.c } : { tipo: 'fin' }; }
    if (p.noAtaca) return { tipo: 'fin' };
    if (yo.ficha.esquivar != null && p.evadirSiGraveHerida && nivel === 'tullido' && st.principal && !yo.evasivo && !yo.fijo) {
      return { tipo: 'evasivo', destino: huidaDiagonal(ctx, st.mov) };
    }
    if (p.buscarCobertura && !yo.posicionado && !yo.fijo && st.mov > 0) {
      var mejor = (ctx.puestos || []).filter(function (q) { return q.dist <= st.mov && q.dist > 0.6; }).sort(function (a, b) { return b.score - a.score; })[0];
      if (mejor && mejor.score > (ctx.scoreAqui || 0)) return { tipo: 'mover', destino: mejor, motivo: 'cobertura' };
      yo.posicionado = true;
    }
    if (arma && arma.tipo === 'distancia' && arma.balas <= 0 && st.menor) {
      var otra = yo.armas.findIndex(function (a, i) { return i !== yo.armaActiva && !a.rota && (a.tipo === 'cc' || a.balas > 0); });
      if (otra >= 0) return { tipo: 'cambiar', arma: otra };
    }
    if (arma && arma.encasquillada === 'encasquilla' && st.menor) return { tipo: 'desencasquillar' };
    if (arma && arma.encasquillada === 'grave' && st.principal) return { tipo: 'desencasquillar' };
    function blancoDisparo() {
      if (!st.principal || !arma || arma.tipo !== 'distancia' || arma.rota || arma.encasquillada || arma.balas <= 0) return null;
      var ops = ctx.enemigos.filter(function (e) { return e.cob.lineaDeTiro && e.dist <= (arma.alcance || 60) && !(arma.inmoviliza && (e.c.inmovil > 0 || e.dist < 2)); });
      if (!ops.length) return null;
      var prot = (p.protege || []);
      ops.sort(function (a, b) { return peso(a) - peso(b); });
      function peso(e) { var w = (topePV(e.c.pv) - e.c.pv.danio) + e.dist * 0.3; if ((p.prefiere || []).indexOf(e.c.id) >= 0) w -= 30; if (prot.length && e.amenazaA && prot.indexOf(e.amenazaA) >= 0) w -= 40; return w; }
      var mods = arma.modos || ['tiro'], modo = mods.indexOf('rafaga') >= 0 && arma.balas >= 3 ? 'rafaga' : mods.indexOf('tiro') >= 0 ? 'tiro' : null;
      if (!modo) return null; // el fusil no tiene tiro a tiro (CAP04d): con menos de 3 balas, recarga
      return p.armasNaturales ? { tipo: 'atacar', blanco: ops[0].c, modo: modo, arma: arma._i } : { tipo: 'atacar', blanco: ops[0].c, modo: modo };
    }
    function blancoCC() {
      if (!st.principal) return null; var cc = yo.armas.findIndex(function (a) { return a.tipo === 'cc' && !a.rota; }); if (cc < 0) return null;
      var alc = yo.armas[cc].alcance || 1.8, ops = ctx.enemigos.filter(function (e) { return e.dist <= alc + 0.2; }).sort(function (a, b) { return a.dist - b.dist; });
      return ops.length ? { tipo: 'atacar', blanco: ops[0].c, arma: cc } : null;
    }
    var orden = p.priorizarDisparoSobreCC ? [blancoDisparo, blancoCC] : [blancoCC, blancoDisparo];
    for (var i = 0; i < orden.length; i++) { var d = orden[i](); if (d) return d; }
    if (st.principal && arma && arma.tipo === 'distancia' && !arma.rota && (arma.balas <= 0 || ((arma.modos || ['tiro']).indexOf('tiro') < 0 && arma.balas < 3)) && arma.reservas > 0) return { tipo: 'recargar' };
    if (!p.noAvanza && !yo.fijo && st.mov > 0.5 && ctx.enemigos.length) {
      var cerca = ctx.enemigos.slice().sort(function (a, b) { return a.dist - b.dist; })[0], quiero = p.distancia ? p.distancia[1] : 12;
      if (p.cuerpoACuerpo) quiero = p.cerca || 1.2;
      if (cerca.dist > quiero + 0.5 || !cerca.cob.lineaDeTiro) return { tipo: 'avanzar', hacia: cerca.c, hasta: quiero };
    }
    return { tipo: 'fin' };
  }

  // =====================================================================================================
  // 3. CONTROLADOR
  // =====================================================================================================
  function clonar(o) { return JSON.parse(JSON.stringify(o)); }
  function d2(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); }

  /* Fármacos de combate (reglas/personal.js). Sin ese archivo no hay ninguno y todo queda como estaba. */
  function PE() { return G.SENDA_PERSONAL; }
  function heridaDe(c) { var n = nivelPV(c.pv); n = n === 'muerto' ? 'tullido' : n; return c.sangre ? PE().herida(c.sangre, n) : n; }
  function fijosDe(c, que) { var l = c.sangre ? PE().fijos(c.sangre, que) : []; if (c.ficha.sindrome) l = l.concat([{ origen: 'abstinencia', valor: c.ficha.sindrome }]); return l; }
  function textoSangre(c, ronda) { if (!c.sangre) return ''; var F = PE().CANON.FARMACOS, l = Object.keys(c.sangre.on).map(function (k) { return F[k].nombre + ' ' + PE().quedan(c.sangre, k, ronda); }); if (c.sangre.bajon) l.push('bajón ' + c.sangre.bajon); return l.length ? ' · ' + l.join(' · ') : ''; }

  /** Prepara un combatiente a partir de su ficha de combate. */
  function combatiente(def) {
    var f = def.ficha, c = {
      id: def.id || f.id, nombre: def.nombre || f.nombre, corto: def.corto || f.corto || f.nombre, bando: def.bando, jugador: !!def.jugador, local: def.local !== false, canon: !!def.canon,
      ficha: f, perfil: def.perfil || {}, obj: def.obj || null, pv: crearPV(f.pvBase, f), corroido: {}, inmovil: 0, sorpresa: def.sorpresa || 0, armaActiva: 0, activo: def.activo !== false, muerto: false,
      evasivo: 0, iluminado: 0, saltar: 0, posicionado: false, fijo: !!def.fijo, implanteCd: 0, esquivaTotal: false, municionGastada: 0, color: def.color
    };
    c.armas = (f.armas || []).map(function (a) { var b = clonar(a); if (b.tipo === 'distancia') { b.balas = b.balas != null ? b.balas : (b.cargador || 0); b.reservas = b.reservas != null ? b.reservas : 0; } return b; });
    if (def.arma != null) c.armaActiva = Math.max(0, c.armas.findIndex(function (a) { return a.id === def.arma; }));
    c.cargaTramo = tramoCarga(f);
    return c;
  }
  /** Blindaje que le queda a alguien, zona por zona, después de lo que le han corroído en este combate. */
  function blindajeDe(c) { var b = c.ficha.blindaje || 0, o = {}; ['cabeza', 'torso', 'brazos', 'piernas'].forEach(function (z) { o[z] = Math.max(0, (typeof b === 'number' ? b : b[z] || 0) - (c.corroido[z] || 0)); }); return o; }
  function sinMetal(c) { var b = blindajeDe(c); return c.ficha.blindajeMaterial === 'no_metal' || !(b.cabeza + b.torso + b.brazos + b.piernas); }
  function atrapado(c) { return c.inmovil > 0 || !!(c.pv.zonas && patasRotas(c.pv) >= c.pv.inmoviliza); }
  /** Armas naturales con efecto propio (CAP07). inmoviliza: no hace daño, sujeta. corroe: come Blindaje de la zona alcanzada, 1 por éxito (en lo que no es metal, 1 cada 2). Devuelve la frase, o null. */
  function efectoArma(arma, bl, r) {
    if (!r.impacto) return null;
    if (arma.inmoviliza) { bl.inmovil = Math.max(bl.inmovil, r.netos); return bl.corto + ' queda sin poder moverse ' + r.netos + (r.netos === 1 ? ' asalto' : ' asaltos'); }
    if (arma.corroe) { var z = ZONA[r.localizacion], hay = blindajeDe(bl)[z], n = Math.min(hay, Math.floor(r.netos / (bl.ficha.blindajeMaterial === 'no_metal' ? 2 : 1))); if (n > 0) { bl.corroido[z] = (bl.corroido[z] || 0) + n; return 'el óxido se come ' + n + ' de Blindaje (' + z + ': ' + (hay - n) + ')'; } }
    return null; }
  function habilidadArma(c, arma) { return (arma.pct != null ? arma.pct : ((c.ficha.habilidades || {})[arma.habilidad] || 0)) + (arma.tipo === 'cc' ? penCarga(c, 'Sin Armas') : 0); }

  // ---- Carga y registro de caídos: reglamento común (SENDA_REGLAS + SENDA_EQUIPO de reglas/catalogoEquipo.js) ----
  // Sin catalogoEquipo.js cargado, o sin equipoIds en la ficha, no hay carga que aplicar ni botín que sacar.
  function EQ() { return G.SENDA_EQUIPO || null; }
  // extra: lo recogido en el combate ({ ref, nombre, vol }). Se recalcula al recoger: vale para las acciones siguientes, no para las ya resueltas.
  function tramoCarga(f, extra) { var e = EQ(); return e && f.equipoIds ? e.cargaDeIds(f.equipoIds.concat((extra || []).filter(function (p) { return p.ref; })), f.FUE || (f.atributos || {}).FUE || 0, f.CON || (f.atributos || {}).CON || 0).tramo : 'libre'; }
  function penCarga(c, habilidad) { return c.cargaTramo && c.cargaTramo !== 'libre' ? reglas().penalizadorCarga(habilidad, c.cargaTramo) : 0; }
  var ALCANCE_REGISTRO = 1.6; // 1 m de alcance (CAP02) + el hueco entre cuerpos: el mismo contacto que el CC
  // Lo que se puede sacar de un caído, con la munición que de verdad le queda en el arma y en los cargadores.
  function fichaBotin(b) {
    var f = b.ficha, armas = b.armas.filter(function (x) { return !/^(culata|pu[nñ]os?|sin armas|golpe)/i.test(x.nombre || ''); }), a = armas[0], bl = f.blindaje, zonas = [];
    if (bl && typeof bl === 'object') Object.keys(bl).forEach(function (z) { if (bl[z] > 0) zonas.push(z); });
    return { nombre: b.nombre, arma: a && { nombre: a.nombre, magazineSize: a.cargador }, municion: a && a.tipo === 'distancia' ? { cargador: a.balas || 0, reserva: (a.reservas || 0) * (a.cargador || 0) } : null,
      armaSecundaria: armas[1] && { nombre: armas[1].nombre }, blindaje: typeof bl === 'number' ? bl : bl ? Math.max.apply(null, Object.keys(bl).map(function (z) { return bl[z]; })) : 0, blindajeZonas: zonas,
      creditos: f.creditos, botin: f.botin, oculto: f.oculto, equipoIds: null };
  }

  /* Ganchos de la versión 1.1.0 (opcionales):
     escena.enfocar(c)  → al empezar cualquier actuación (también la del jugador): la escena puede llevar la cámara al que actúa.
     escena.soltar(c)   → al acabar una actuación de la IA.
     op.turnoPropio(api, c, a) → antes de la IA; si devuelve true, esa actuación ya la ha resuelto la escena (p. ej. un cruce por un cable). */
  function iniciar(op) {
    var Rg = reglas(), rng = op.rng || Math.random, E = op.escena || {}, THREE = E.THREE || G.THREE;
    var cajas = E.cajas || [], todos = [], cola = [], ronda = 0, fin = false, pausado = false, reloj = 0, esperas = [], tweens = [], actual = null;
    var objetivo = op.objetivo ? { id: op.objetivo.id, texto: op.objetivo.texto, meta: op.objetivo.meta, progreso: op.objetivo.progreso || 0 } : null;
    var registro = [], hitos = [], turnoJ = null, interfaz = null, oyentes = [];
    var velocidad = op.velocidad || 1;

    // ---- tiempo propio (se para con pausar) ----
    function esperar(s) { return new Promise(function (res) { esperas.push({ t: reloj + s / velocidad, res: res }); }); }
    function tick(dt) {
      if (fin && !tweens.length) { if (interfaz) interfaz.tick(dt); return; }
      if (!pausado) {
        reloj += dt;
        for (var i = esperas.length - 1; i >= 0; i--) if (esperas[i].t <= reloj) { var w = esperas.splice(i, 1)[0]; w.res(); }
        for (var j = tweens.length - 1; j >= 0; j--) { var tw = tweens[j];
          if (tw.paso) { tw.t += dt * velocidad; if (tw.paso(dt * velocidad) || tw.t > 15) { tweens.splice(j, 1); tw.res(); } continue; }
          tw.u = Math.min(1, tw.u + dt * velocidad / tw.dur); tw.fn(tw.u); if (tw.u >= 1) { tweens.splice(j, 1); if (tw.res) tw.res(); } }
      }
      if (turnoJ && turnoJ.c.local) vigilarMovimiento();
      if (interfaz) interfaz.tick(dt);
    }
    function tween(dur, fn) { return new Promise(function (res) { tweens.push({ dur: Math.max(0.01, dur), u: 0, fn: fn, res: res }); }); }

    // ---- posiciones ----
    function pos(c) { if (c.jugador && c.local && E.posJugador) { var p = E.posJugador(); return { x: p.x, y: p.y, z: p.z }; } var o = c.obj && c.obj.position; return o ? { x: o.x, y: o.y + (c.ficha.desfaseY || 0), z: o.z } : { x: 0, y: 0, z: 0 }; }
    function altoDe(c) { return (c.ficha.alto || 1.75) * (c.agachado ? AGACHADO.alto : 1); }
    function ojo(c) { var p = pos(c); p.y += altoDe(c) * 0.86; return p; }
    /* Un boquete solo sirve a quien lo conoce: el jugador lo ve en pantalla; los demás, si lo han tenido a la vista o lo han abierto ellos */
    function sabeDe(c) { return c.jugador && c.local ? function () { return true; } : function (k) { return !k.abre || !!(c.huecos && c.huecos[k.hueco && k.hueco.id]); }; }
    function percibeHuecos(c) { if (c.jugador && c.local) return; var o = null, vistos = {}; cajas.forEach(function (k) { var h = k.hueco; if (!k.abre || !h || vistos[h.id] || (c.huecos && c.huecos[h.id])) return; vistos[h.id] = 1; o = o || ojo(c); var d = Math.hypot(h.x - o.x, h.y - o.y, h.z - o.z); if (d > 40) return;
      var f = Math.max(0, 1 - 0.15 / Math.max(0.15, d)), q = { x: o.x + (h.x - o.x) * f, y: o.y + (h.y - o.y) * f, z: o.z + (h.z - o.z) * f }; if (d < 0.3 || !tapa(cajas, o, q)) { (c.huecos = c.huecos || {})[h.id] = true; emitir('hueco', { id: c.id, hueco: h.id }); } }); }
    function cob(a, b) { return cobertura(cajas, ojo(a), pos(b), altoDe(b), cajas.some(function (k) { return k.abre || k.rota; }) ? sabeDe(a) : null); }
    // Piezas que quedan en un caído (el botín sale de su ficha la primera vez que alguien lo mira).
    function restoRegistro(b) { if (!b.registro) b.registro = EQ() && !b.ficha.criatura ? EQ().botinDe(fichaBotin(b)).map(function (p, i) { p.idx = i; p.fallos = []; return p; }) : []; return b.registro; }
    // Una tirada de Alerta como mucho; cada pieza se compara con su modificador (planRegistro / resolverRegistro, como en el QS).
    function registrar(c, b, modo) {
      var plan = Rg.planRegistro(restoRegistro(b), modo), tir = null;
      if (Rg.necesitaTirada(plan)) tir = Rg.tirar({ habilidad: c.ficha.alerta || 0, herida: herida(c), fijos: fijosDe(c), rng: rng });
      var r = Rg.resolverRegistro(plan, tir ? tir.tirada : null, tir ? tir.efectiva : 0);
      var cogidas = b.registro.filter(function (p) { return r.coger.indexOf(p.idx) >= 0; });
      b.registro = b.registro.filter(function (p) { return r.coger.indexOf(p.idx) < 0; });
      (c.botin = c.botin || []).push.apply(c.botin, cogidas.map(function (p) { return { de: b.id, ref: p.ref, nombre: p.nombre, vol: p.vol, creditos: p.creditos || 0, municion: p.municion || null }; }));
      if (cogidas.length) c.cargaTramo = tramoCarga(c.ficha, c.botin);
      var pasadas = r.pasadas.filter(function (i) { var p = plan.find(function (q) { return q.idx === i; }); return p && p.visibilidad !== 'oculto'; }).length;
      log(c.corto + ' registra a ' + b.nombre + (tir ? ' (Alerta ' + tir.tiradaTexto + ')' : '') + ': ' + (cogidas.length ? cogidas.map(function (p) { return p.nombre; }).join(', ') : 'nada') + (pasadas ? ' · se le pasan ' + pasadas + ' cosas con las prisas' : ''), 'mov');
      emitir('registro', { de: c.id, a: b.id, cogidas: cogidas.length, pasadas: pasadas });
      return { cogidas: cogidas, pasadas: pasadas };
    }
    function vivos(bando) { return todos.filter(function (c) { return c.activo && !c.muerto && (bando == null || c.bando === bando); }); }
    function rivales(c) { return vivos().filter(function (o) { return o.bando !== c.bando && !o.noBlanco; }); }
    var herida = heridaDe;

    function emitir(tipo, datos) { var ev = { tipo: tipo, ronda: ronda, datos: datos || {} }; oyentes.forEach(function (f) { try { f(ev); } catch (e) { } }); if (typeof G.dispatchEvent === 'function' && typeof G.CustomEvent === 'function') G.dispatchEvent(new G.CustomEvent('senda:combate', { detail: ev })); }
    function log(t, cls) { registro.push(t); if (registro.length > 200) registro.shift(); if (interfaz) interfaz.log(t, cls); }
    function decir(t) { if (E.decir) E.decir(t); log(t, 'narra'); }

    // ---- iniciativa (una sola vez al entrar; los refuerzos tiran al llegar) ----
    function tirarIni(c) { c.iniR = Rg.iniciativa((c.ficha.iniciativa || 0) + penCarga(c, 'Iniciativa'), rng); return c.iniR; }
    function construirCola() {
      var l = []; vivos().forEach(function (c) { if (!c.iniR) tirarIni(c); c.iniR.actuaciones.forEach(function (v, k) { l.push({ c: c, valor: v, k: k, ini: c.ficha.iniciativa || 0, jugador: c.jugador }); }); });
      return ordenar(l);
    }

    // ---- API para eventos y escena ----
    var api = {
      get ronda() { return ronda; }, get combatientes() { return todos; }, get objetivo() { return objetivo; }, get actual() { return actual && actual.c; },
      get cajas() { return cajas; }, rng: rng, esperar: esperar, tween: tween, decir: decir, log: log, pos: pos, cobertura: cob, nivel: function (c) { return nivelPV(c.pv); },
      buscar: function (id) { return todos.find(function (c) { return c.id === id; }); },
      // Registro de caídos: 'combate' (acción completa) o 'calma' (la escena, después). Devuelve { cogidas, pasadas }.
      registrar: function (c, b, modo) { return registrar(typeof c === 'string' ? api.buscar(c) : c, typeof b === 'string' ? api.buscar(b) : b, modo || 'calma'); },
      restoRegistro: function (b) { return restoRegistro(typeof b === 'string' ? api.buscar(b) : b); },
      anadir: function (def) { var c = combatiente(def); todos.push(c); tirarIni(c); if (interfaz) interfaz.etiqueta(c); emitir('refuerzo', { id: c.id }); log(c.nombre + ' entra en combate (iniciativa ' + c.iniR.total + ').', 'ini'); return c; },
      retirar: function (c, motivo) { if (typeof c === 'string') c = api.buscar(c); if (!c) return; c.activo = false; if (interfaz) interfaz.quitarEtiqueta(c); emitir('retirada', { id: c.id, motivo: motivo }); },
      progreso: function (n) { if (!objetivo) return 0; objetivo.progreso = Math.max(0, objetivo.progreso + n); if (interfaz) interfaz.objetivo(objetivo); emitir('progreso', { progreso: objetivo.progreso, meta: objetivo.meta }); return objetivo.progreso; },
      hito: function (id, txt) { hitos.push({ id: id, txt: txt }); },
      terminar: function (motivo) { terminar(motivo); },
      pausar: function () { pausado = true; }, reanudar: function () { pausado = false; },
      tirar: function (o) { return Rg.tirar(Object.assign({ rng: rng }, o)); },
      flotar: function (c, txt, cls) { if (interfaz) interfaz.flotar(pos(c), txt, cls); },
      derribar: function (c) { c.muerto = true; c.activo = false; if (E.caer) E.caer(c); if (interfaz) interfaz.quitarEtiqueta(c); }
    };

    /* Agacharse (propuesta para CAP03): tu silueta baja al 60 % para la cobertura; +10 a tus disparos (apoyo estable);
       andas la mitad. Acción menor para agacharte o levantarte; correr te levanta. */
    function sitAgachado(at, bl, tipo) { var l = []; if (tipo !== 'distancia') return l;
      if (at.agachado) l.push({ origen: 'agachado', valor: AGACHADO.apoyo }); return l; }
    function agachar(c, v) { c.agachado = !!v; if (E.agachar) E.agachar(c, c.agachado); }
    function medikitCura(b) { return nivelPV(b.pv) === 'tullido' ? 8 : 15; } // MKB: 15 PV; en Tullido, la mitad (8) — CAP03

    // ---- ataque completo ----
    async function atacar(at, bl, o) {
      o = o || {}; var ai = o.arma != null ? o.arma : at.armaActiva, arma = at.armas[ai], tipo = arma.tipo;
      var cb = tipo === 'cc' ? { blindaje: 0, nombre: 'cuerpo a cuerpo', lineaDeTiro: true } : cob(at, bl);
      var sit = [];
      if (tipo === 'distancia' && bl.evasivo) sit.push({ origen: 'movimiento evasivo', valor: bl.evasivo });
      if (bl.iluminado && at.jugador) sit.push({ origen: 'Becky lo ilumina', valor: 10 });
      sit = sit.concat(sitAgachado(at, bl, tipo)); if (at.sorpresa && ronda === 1) sit.push({ origen: 'sorpresa', valor: at.sorpresa });
      var modo = tipo === 'distancia' ? (o.modo || 'tiro') : null, cad = modo ? CADENCIA[modo] : null;
      if (cad && arma.balas < cad.balas) { modo = 'tiro'; cad = CADENCIA.tiro; }
      var apunt = null;
      if (o.apuntado) { var tc = (at.ficha.habilidades || {}).distancia_media >= 75 && arma.habilidad === 'distancia_media'; apunt = { loc: o.apuntado, bono: tc ? 2 : 1 }; }
      var def = 0, defTxt = '';
      if (tipo === 'cc' && bl.esquivaTotal) { var te = Rg.tirar({ habilidad: bl.ficha.esquivar || 0, herida: herida(bl), fijos: fijosDe(bl, 'atletica'), rng: rng }); defTxt = bl.corto + ' esquiva: ' + te.tiradaTexto + (te.exito ? ' ✓' : ' ✗'); if (te.exito) def = 99; }
      bl.ultimoAtacante = at; var r = resolverAtaque({ habilidad: habilidadArma(at, arma), situacionales: sit, fijos: fijosDe(at, 'combate'), herida: herida(at), rng: rng, tipo: tipo, danio: arma.danio, pen: arma.pen || 0, blindaje: arma.ignoraBlindaje ? 0 : blindajeDe(bl), tron: arma.ignoraBlindaje ? null : bl.ficha.tron, cobertura: cb.blindajeEn || cb.blindaje || 0, cadencia: modo || 'tiro', apuntado: apunt, exitosDefensa: def, tirada: o.tirada });
      if (cb.abertura && r.localizacion) { var kl = MISMA[r.localizacion] || r.localizacion, tr = cb.abertura.abiertas[kl]; r.porHueco = !!tr; if (tr) r.trayecto = tr; cb = { blindaje: cb.blindajeEn(kl), pieza: tr ? null : cb.frenaEn(kl), nombre: tr ? 'pasa por el hueco' : 'da en ' + ((cb.frenaEn(kl) || {}).nombre || 'la cobertura') + ', no en el hueco' }; }
      if (cad) { arma.balas -= cad.balas; at.municionGastada += cad.balas; }
      var pa = pos(at), pb = pos(bl);
      if (E.anim && !at.jugador) { E.anim(at, tipo === 'cc' ? 'guardia' : 'apuntar', { blanco: bl }); await esperar(0.3); }
      if (E.disparo) E.disparo(at, bl, r, tipo); else if (E.efecto) E.efecto(at, bl, r);
      if (E.anim) E.anim(at, tipo === 'cc' ? 'golpe' : 'disparo');
      var cede = E.cobertura && r.exito && !r.impacto && cb.blindaje > 0 && cb.pieza ? E.cobertura(at, bl, r, arma, cb) : null; // experimental: solo si la escena lo pide
      var txt = at.corto + ' → ' + bl.corto + ': ' + r.tiradaTexto + ' contra ' + r.efectiva + '%';
      if (defTxt) txt += ' · ' + defTxt;
      if (r.pifia) {
        txt += ' · ' + r.pifia.texto;
        if (tipo === 'distancia') { if (r.pifia.id === 'inutilizada') arma.rota = true; else arma.encasquillada = r.pifia.id; }
        else if (r.pifia.id === 'rotura') { if (arma.rara) at.saltar = 1; else arma.rota = true; }
      } else if (!r.exito) txt += ' · falla';
      else if (!r.impacto) txt += ' · ' + r.exitos + (r.exitos === 1 ? ' éxito' : ' éxitos') + ', el Blindaje ' + r.blindajeEfectivo + ' (' + cb.nombre + ') lo para';
      var golpe = null, efecto = efectoArma(arma, bl, r); if (arma.inmoviliza && r.impacto) { r.danio = 0; r.sujeta = true; }
      if (r.impacto && r.sujeta) { txt += ' · ' + efecto; if (E.sujeta) E.sujeta(bl, r); }
      else if (r.impacto) {
        golpe = aplicarDanio(bl.pv, r.danio, r.localizacion, { suelo: bl.canon && op.canon && op.canon.suelo !== false });
        if (r.porHueco) txt += ' · por el hueco'; txt += ' · ' + r.netos + ' netos × ' + r.danioBase + ' = ' + r.danio + ' en ' + nombreZona(bl, r.localizacion) + ' → ' + textoPV(bl.pv);
        if (golpe.inutiliza && !golpe.muerto) txt += golpe.zona ? ' (destruida)' : ' (desborda: miembro inutilizado)'; if (efecto) txt += ' · ' + efecto;
        if (E.herido) E.herido(bl, r, golpe);
      }
      log(txt, r.impacto ? 'impacto' : 'fallo'); if (cede) log(cede, 'narra');
      if (interfaz) interfaz.flotar(pb, r.sujeta ? 'sujeto' : r.impacto ? '−' + r.danio : r.pifia ? 'pifia' : r.exito ? 'para' : 'falla', r.impacto ? 'impacto' : 'fallo', r.tiradaTexto);
      emitir('ataque', { de: at.id, a: bl.id, resultado: r, golpe: golpe });
      if (golpe && golpe.muerto) { log(bl.nombre + ' cae.', 'muerte'); api.derribar(bl); emitir('baja', { id: bl.id }); }
      else if (golpe && golpe.suelo) await cubridme(bl, at);
      return r;
    }
    /* EXPERIMENTAL (torre.html?coberturas=1): disparar a propósito a una cobertura. Solo existe si la escena da E.seccion(caja). La tirada es la de siempre; lo que se rompe lo cuenta coberturas.js,
       igual que con un disparo perdido: éxitos × (daño − resistencia). La cadencia no suma. Atravesarla no hiere a quien está detrás: para eso se le dispara a él. */
    function coberturasJugador(c) {
      var arma = c.armas[c.armaActiva]; if (!E.seccion || !arma || arma.tipo !== 'distancia') return []; var o = ojo(c), alc = arma.alcance || 60, sabe = sabeDe(c), L = [], ya = [];
      var h = Rg.habilidadEfectiva({ habilidad: habilidadArma(c, arma), situacionales: sitAgachado(c, null, 'distancia'), fijos: fijosDe(c, 'combate'), herida: herida(c) });
      function mira(q, tras) { var v = primera(cajas, o, q, sabe); if (!v) return; var s = E.seccion(v.c); if (!s) return; var k = ya.indexOf(s.ref); if (k >= 0) { if (tras && L[k].tras.indexOf(tras) < 0) L[k].tras.push(tras); return; } var d = d2(o, v.p); if (d > alc) return; ya.push(s.ref);
        var quita = Math.max(0, arma.danio - s.resistencia), pf = (arma.pen || 0) >= s.bld; L.push({ s: s, caja: v.c, punto: v.p, dist: d, tras: tras ? [tras] : [], efectiva: h.efectiva, quita: quita, perfora: pf, ok: quita > 0 || pf, motivo: 'tu arma no le hace nada' }); }
      rivales(c).forEach(function (b) { var p = pos(b), a = altoDe(b); ALTURAS.forEach(function (f) { mira({ x: p.x, y: p.y + a * f, z: p.z }, b.corto); }); });   // lo que cubre a alguien, primero
      E.secciones().forEach(function (k) { mira({ x: (k.x0 + k.x1) / 2, y: (k.y0 + k.y1) / 2, z: (k.z0 + k.z1) / 2 }); });
      return L.sort(function (a, b) { return (b.ok - a.ok) || ((b.tras.length > 0) - (a.tras.length > 0)) || (a.dist - b.dist); }).filter(function (x, i, T) { return x.tras.length || T.slice(0, i).filter(function (y) { return y.s.id === x.s.id && !y.tras.length; }).length < 2; }).slice(0, 6); }   // de una misma pieza, dos paños como mucho: los más cercanos
    async function atacarCobertura(at, x) {
      var arma = at.armas[at.armaActiva], modo = (arma.modos || ['tiro']).indexOf('tiro') >= 0 ? 'tiro' : 'rafaga', cad = CADENCIA[modo];
      var r = resolverAtaque({ habilidad: habilidadArma(at, arma), situacionales: sitAgachado(at, null, 'distancia'), fijos: fijosDe(at, 'combate'), herida: herida(at), rng: rng, tipo: 'distancia', danio: arma.danio, pen: arma.pen || 0, blindaje: 0, cobertura: 0, cadencia: modo });
      var n = Math.min(arma.balas, cad.balas); arma.balas -= n; at.municionGastada += n; if (E.disparoA) E.disparoA(at, x.punto, r); if (E.anim) E.anim(at, 'disparo');
      var txt = at.corto + ' → ' + x.s.nombre + ': ' + r.tiradaTexto + ' contra ' + r.efectiva + '%', g = null;
      if (r.pifia) { txt += ' · ' + r.pifia.texto; if (r.pifia.id === 'inutilizada') arma.rota = true; else arma.encasquillada = r.pifia.id; }
      else if (!r.exito) txt += ' · falla';
      else { g = E.golpeCobertura(x.caja, r, arma, x.punto); if (g) { txt += ' · ' + (r.exitos + (r.exitosCritico || 0)) + (r.exitos + (r.exitosCritico || 0) === 1 ? ' éxito' : ' éxitos') + ' × ' + x.quita + ' = ' + g.pierde + ' PDE' + (g.perfora ? ' · la atraviesa' : '') + ' → ' + g.pde + '/' + g.total; } }
      log(txt, g && g.pierde ? 'impacto' : 'fallo'); if (g && g.dice) log(g.dice, 'narra'); if (interfaz) interfaz.flotar(x.punto, !g ? 'falla' : g.estado === 'destruido' ? 'cae' : g.pierde ? '−' + g.pierde : 'aguanta', g && g.pierde ? 'impacto' : 'fallo', r.tiradaTexto);
      emitir('cobertura', { de: at.id, seccion: x.s.id, resultado: r, golpe: g }); return g; }
    /** Una cobertura ha caído: quien se protegía con ella se da cuenta y vuelve a buscar sitio en su actuación. */
    function sinCobertura(caja) { return vivos().filter(function (o) { if (o.jugador || o.fijo) return false; var p = pos(o); return p.x > caja.x0 - 1.6 && p.x < caja.x1 + 1.6 && p.z > caja.z0 - 1.6 && p.z < caja.z1 + 1.6 && Math.abs(p.y - caja.y0) < 2.5; }).map(function (o) { o.posicionado = false; if (E.sobresalto) E.sobresalto(o, caja); return o.id; }); }
    async function cubridme(c, atacante) {
      if (c.sangre && c.sangre.on.matadolor) { if (!c.sangre.cae) { c.sangre.cae = true; log(c.corto + ' debería haber caído. El matadolor le mantiene en pie.', 'narra'); } return; }
      if (c.saltar) return; c.saltar = 1; decir(c.jugador ? '«¡Cubridme!» Caes tras lo primero que encuentras: pierdes tu siguiente actuación.' : '«¡Cubridme!» ' + c.nombre + ' cae a cubierto y pierde su siguiente actuación.');
      emitir('suelo', { id: c.id });
      var al = vivos(c.bando).filter(function (o) { return o !== c && !o.jugador && !o.saltar && !(o.perfil || {}).noAtaca; }).map(function (o) { var a = o.armas[o.armaActiva]; return { o: o, ok: a && !a.rota && (a.tipo === 'cc' ? d2(pos(o), pos(atacante)) < 2 : a.balas > 0 && cob(o, atacante).lineaDeTiro) }; }).filter(function (x) { return x.ok; })[0];
      if (al && atacante.activo && !atacante.muerto) { await esperar(0.5); log(al.o.corto + ' se interpone y cubre a ' + c.corto + '.', 'narra'); await atacar(al.o, atacante, { modo: 'rafaga' }); }
    }

    // ---- movimiento animado ----
    async function moverA(c, destino, correr, modo) {
      var a = pos(c), b = { x: destino.x, z: destino.z }, d = d2(a, b); if (d < 0.05 || !c.obj) return 0;
      var y = E.sueloEn ? E.sueloEn(b.x, b.z, a.y) : a.y;
      modo = correr ? 'correr' : c.agachado ? 'agachado' : (modo || 'andar');
      var R = E.mover ? E.mover(c, a, { x: b.x, y: y - (c.ficha.desfaseY || 0), z: b.z }, { modo: modo }) : null;
      if (R && R.paso) { await new Promise(function (res) { tweens.push({ paso: R.paso, t: 0, res: res }); }); if (E.anim) E.anim(c, 'quieto', { modo: modo }); if (E.mirar) E.mirar(c); return d; }
      if (E.anim) E.anim(c, correr ? 'correr' : 'andar');
      // gira hacia el destino durante el primer tramo del paso, sin darse la vuelta de golpe
      var r0 = c.obj.rotation ? c.obj.rotation.y : 0, dr = c.obj.rotation ? Math.atan2(-(b.x - a.x), -(b.z - a.z)) + (c.ficha.giro || 0) - r0 : 0; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
      var x0 = c.obj.position.x, z0 = c.obj.position.z, y0 = c.obj.position.y, y1 = y - (c.ficha.desfaseY || 0);
      await tween(Math.min(1.8, d / (correr ? 7 : 4.5)), function (u) { if (c.obj.rotation) { var g = Math.min(1, u / 0.25); c.obj.rotation.y = r0 + dr * g * g * (3 - 2 * g); } c.obj.position.x = x0 + (b.x - x0) * u; c.obj.position.z = z0 + (b.z - z0) * u; c.obj.position.y = y0 + (y1 - y0) * u; });
      if (E.anim) E.anim(c, 'quieto', { modo: modo }); if (E.mirar) E.mirar(c); return d;
    }
    function caminoLibre(a, b) { if (!E.libre) return true; var n = Math.ceil(d2(a, b) / 0.4); for (var k = 1; k <= n; k++) { var x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n; if (!E.libre(x, z)) return false; } return true; }
    function puestosPara(c, mov) {
      var src = (op.puestos || []).concat(E.puestos ? E.puestos() : []), riv = rivales(c), a = pos(c), ocup = vivos().filter(function (o) { return o !== c; }).map(pos);
      function score(p) { var s = 0; riv.forEach(function (r) { var cb = cobertura(cajas, ojo(r), { x: p.x, y: p.y != null ? p.y : a.y, z: p.z }, c.ficha.alto || 1.75); s += cb.visibilidad === 'media' ? 1 + cb.solidez * 1.5 : cb.visibilidad === 'completa' ? 1 : 0; }); return s / Math.max(1, riv.length); }
      var aqui = score(a);
      var l = src.filter(function (p) { return !ocup.some(function (o) { return d2(o, p) < 1.0; }); }).map(function (p) {
        var dd = d2(a, p), lj = riv.length ? Math.min.apply(null, riv.map(function (r) { return d2(pos(r), p); })) : 0;
        var s = score(p), pf = c.perfil && c.perfil.distancia; if (pf && riv.length) { if (lj < pf[0]) s -= 1.5; if (lj > pf[1]) s -= 1; }
        return { x: p.x, z: p.z, y: p.y, dist: dd, lejania: lj, score: s - dd * 0.02, nota: p.nota };
      }).filter(function (p) { return p.dist <= mov && caminoLibre(a, p); });
      return { lista: l, aqui: aqui };
    }

    // ---- turno de la IA ----
    async function turnoIA(c) {
      var st = { principal: true, menor: true, mov: c.fijo || atrapado(c) ? 0 : (c.ficha.movimiento || 15) }; if (!c.casa) c.casa = pos(c);
      for (var paso = 0; paso < 5 && !fin; paso++) {
        percibeHuecos(c); var riv = rivales(c), me = pos(c), jug = todos.find(function (o) { return o.jugador; });
        var enem = riv.map(function (r) { var pr = pos(r), am = null, md = 1e9; vivos(c.bando).forEach(function (al) { var dd = d2(pos(al), pr); if (dd < md) { md = dd; am = al.id; } }); return { c: r, dist: d2(me, pr), cob: cob(c, r), amenazaA: am, distJugador: jug ? d2(pos(jug), pr) : 0 }; });
        var pu = puestosPara(c, st.mov);
        var amz = c.ultimoAtacante && !c.ultimoAtacante.muerto && c.ultimoAtacante.activo ? pos(c.ultimoAtacante) : (enem.slice().sort(function (a, b) { return a.dist - b.dist; })[0] || {}).c ? pos(enem.slice().sort(function (a, b) { return a.dist - b.dist; })[0].c) : null;
        var d = decidir({ yo: c, estado: st, enemigos: enem, puestos: pu.lista, scoreAqui: pu.aqui, yoPos: me, amenaza: amz });
        if (op.depurar) op.depurar(c, d, enem.map(function (e) { return { id: e.c.id, dist: +e.dist.toFixed(1), vis: e.cob.visibilidad }; }));
        if (d.tipo === 'fin') break;
        if (d.tipo === 'mover') { var m = await moverA(c, d.destino, false, d.motivo === 'cobertura' ? 'cobertura' : 'andar'); st.mov -= m; c.posicionado = true; continue; }
        if (d.tipo === 'avanzar') {
          var pa = pos(c), pb = pos(d.hacia), dd = d2(pa, pb), quiero = Math.min(st.mov, Math.max(0, dd - d.hasta)), dest = null;
          // de frente si se puede; si hay algo en medio, rodeando por el lado que menos se aparte
          for (var rb = 0; rb < RODEO.length && !dest; rb++) for (var f = rb ? Math.min(st.mov, Math.max(2.5, quiero * 0.6)) : quiero, cr = Math.cos(RODEO[rb]), sr = Math.sin(RODEO[rb]), ux = (pb.x - pa.x) / dd, uz = (pb.z - pa.z) / dd; f > (rb ? 1.4 : 0.4); f -= 0.5) { var q = { x: pa.x + (ux * cr - uz * sr) * f, z: pa.z + (ux * sr + uz * cr) * f }; if (caminoLibre(pa, q) && !(c.perfil.territorio && d2(c.casa, q) > c.perfil.territorio)) { dest = q; break; } }
          if (!dest) break; st.mov -= await moverA(c, dest, false, 'andar'); continue;
        }
        if (d.tipo === 'evasivo') { var ev = evasivo((c.ficha.esquivar || 0) + penCarga(c, 'Esquivar'), herida(c), rng, fijosDe(c, 'atletica')); c.evasivo = ev.penalizador; st.principal = false; log(c.corto + ' se mueve de forma imprevisible (Esquivar ' + ev.tirada.tiradaTexto + '): ' + (ev.penalizador ? ev.penalizador + ' a quien le dispare' : 'sin efecto'), 'mov'); if (d.destino) await moverA(c, d.destino, false, 'huir'); break; }
        if (d.tipo === 'cambiar') { c.armaActiva = d.arma; st.menor = false; if (E.arma) E.arma(c, c.armas[c.armaActiva]); log(c.corto + ' cambia a ' + c.armas[d.arma].nombre + '.', 'mov'); continue; }
        if (d.tipo === 'desencasquillar') { var ar = c.armas[c.armaActiva]; if (ar.encasquillada === 'grave') st.principal = false; else st.menor = false; ar.encasquillada = null; log(c.corto + ' desencasquilla su ' + ar.nombre + '.', 'mov'); continue; }
        if (d.tipo === 'recargar') { var aw = c.armas[c.armaActiva]; aw.reservas--; aw.balas = aw.cargador; st.principal = false; if (E.anim) E.anim(c, 'recargar'); log(c.corto + ' recarga.', 'mov'); await esperar(0.8); continue; }
        if (d.tipo === 'iluminar') { d.blanco.iluminado = 10; c.ilumina = d.blanco; st.principal = false; log(c.corto + ' ilumina a ' + d.blanco.corto + ': +10 para tus disparos contra él.', 'mov'); if (E.iluminar) E.iluminar(c, d.blanco); emitir('iluminar', { a: d.blanco.id }); break; }
        if (d.tipo === 'atacar') { if (d.arma != null) c.armaActiva = d.arma; await atacar(c, d.blanco, { modo: d.modo }); st.principal = false; await esperar(0.35); continue; }
        break;
      }
    }

    // ---- turno del jugador ----
    function vigilarMovimiento() {
      if (!E.posJugador) return; var t = turnoJ, p = E.posJugador();
      var d = d2(p, t.ult); if (d < 1e-4) return;
      if (t.movido + d > t.presupuesto + 1e-3) { if (E.colocarJugador) E.colocarJugador(t.ult); return; }
      t.movido += d; t.ult = { x: p.x, y: p.y, z: p.z };
    }
    function turnoJugador(c, a) {
      return new Promise(function (res) {
        var p = pos(c);
        turnoJ = { c: c, a: a, ronda: ronda, principal: true, menor: true, presupuesto: c.inmovil > 0 ? 0 : (c.ficha.movimiento || 15) * (c.agachado ? 0.5 : 1), movido: 0, ult: p, correr: false, apuntando: false, res: res };
        // 1.5.0: PJ de otro jugador (partida compartida). Decide en su navegador; aquí solo se aplica lo que elige.
        if (!c.local) {
          if (!op.turnoRemoto) { autopiloto(c).then(terminarTurnoJugador); return; }
          op.turnoRemoto({ c: c, turno: turnoJ, opciones: function () { return turnoJ && turnoJ.c === c ? opcionesJugador(c) : []; },
            blancos: function (o) { return turnoJ && turnoJ.c === c ? blancosJugador(c, o) : []; }, elegir: elegir, mover: moverRemoto,
            restante: function () { return turnoJ && turnoJ.c === c ? Math.max(0, turnoJ.presupuesto - turnoJ.movido) : 0; } }, api);
          return;
        }
        if (E.bloquearJugador) E.bloquearJugador(false);
        if (op.auto || !interfaz) { autopiloto(c).then(fin1); return; }
        interfaz.menu(turnoJ, opcionesJugador(c));
        function fin1() { terminarTurnoJugador(); }
      });
    }
    /** Entre asaltos (propuesta de Miguel): hasta REUBICAR m de WASD sin gastar acciones; «Listo» para seguir. */
    function reubicar(c) {
      return new Promise(function (res) { if (E.enfocar) E.enfocar(c);
        turnoJ = { c: c, a: { valor: '—' }, ronda: ronda, principal: false, menor: false, presupuesto: c.inmovil > 0 ? 0 : REUBICAR * (c.agachado ? 0.5 : 1), movido: 0, ult: pos(c), correr: false, reubica: true, res: res };
        if (E.bloquearJugador) E.bloquearJugador(false); log('Entre asaltos: puedes reubicarte ' + REUBICAR + ' m.', 'mov'); interfaz.menu(turnoJ, opcionesJugador(c)); });
    }
    function terminarTurnoJugador() { var t = turnoJ; if (!t) return; turnoJ = null; if (t.c.local) { if (E.bloquearJugador) E.bloquearJugador(true); if (interfaz) interfaz.cerrarMenu(); } emitir('finTurno', { id: t.c.id }); t.res(); }
    /** 1.5.0: mueve a un PJ remoto hacia `p` dentro de lo que le queda de movimiento (recorta el tramo si se pasa). */
    async function moverRemoto(p) {
      var t = turnoJ; if (!t || t.c.local || !t.c.obj) return 0; var c = t.c, de = pos(c), d = d2(de, p), queda = t.presupuesto - t.movido; if (d < 0.05 || queda <= 0.05) return 0;
      var k = Math.min(1, queda / d), dest = { x: de.x + (p.x - de.x) * k, z: de.z + (p.z - de.z) * k };
      if (E.libre && !E.libre(dest.x, dest.z)) return 0;
      if (E.anim) E.anim(c, 'andar'); var o = c.obj.position, x0 = o.x, z0 = o.z, rot = c.obj.rotation, r0 = rot ? rot.y : 0, dr = rot ? Math.atan2(-(dest.x - x0), -(dest.z - z0)) + (c.ficha.giro || 0) - r0 : 0; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
      await tween(Math.max(0.3, d * k / 4), function (u) { if (rot) { var g = Math.min(1, u / 0.25); rot.y = r0 + dr * g * g * (3 - 2 * g); } o.x = x0 + (dest.x - x0) * u; o.z = z0 + (dest.z - z0) * u; });
      if (E.anim) E.anim(c, 'quieto'); t.movido += d * k; t.ult = pos(c); emitir('mover', { id: c.id, x: dest.x, z: dest.z }); return d * k;
    }
    async function autopiloto(c) {
      var acc = op.accionesEscena ? op.accionesEscena(api, c) : [];
      var util = acc.filter(function (x) { return x.disponible !== false && x.auto; })[0];
      if (util) { await util.fn(api, c); if (turnoJ) turnoJ.principal = false; return; }
      await turnoIA(c);
    }
    /** Opciones del menú del jugador (la interfaz las pinta; también sirven a las pruebas). */
    function opcionesJugador(c) {
      var t = turnoJ, arma = c.armas[c.armaActiva], o = [];
      if (t.reubica) return [{ id: 'terminar', texto: 'Listo: que empiece el asalto', nota: 'Entre asaltos puedes reubicarte hasta ' + REUBICAR + ' m sin gastar nada (Enter).', ok: true }];
      var dispara = arma && arma.tipo === 'distancia' && !arma.rota && !arma.encasquillada && arma.balas > 0;
      o.push({ id: 'atacar', texto: arma && arma.tipo === 'cc' ? 'Golpear (' + arma.nombre + ')' : 'Disparar (' + (arma ? arma.nombre : '—') + ')', ok: t.principal && !t.correr && (arma && (arma.tipo === 'cc' ? !arma.rota : dispara)) });
      o.push({ id: 'apuntar', texto: 'Apuntar (acción completa, sin moverte)', ok: t.principal && !t.correr && t.movido < 0.05 && dispara && !!arma.mira });
      if (E.seccion && arma && arma.tipo === 'distancia') o.push({ id: 'cobertura', texto: 'Disparar a una cobertura', nota: 'Prueba experimental: la desgastas hasta abrir un hueco. No hiere a quien está detrás.', ok: t.principal && !t.correr && dispara });
      o.push({ id: 'correr', texto: 'Correr (×2, sin atacar)', nota: c.inmovil > 0 ? 'No puedes moverte: ' + c.inmovil + (c.inmovil === 1 ? ' asalto.' : ' asaltos.') : undefined, ok: t.principal && !t.correr && !c.inmovil });
      o.push({ id: 'evasivo', texto: 'Movimiento evasivo (Esquivar)', ok: t.principal && !t.correr && !c.inmovil });
      o.push({ id: 'esquiva', texto: 'Esquiva total (cuerpo a cuerpo)', ok: t.principal && !t.correr });
      if (arma && arma.encasquillada) o.push({ id: 'desencasquillar', texto: 'Desencasquillar (' + (arma.encasquillada === 'grave' ? 'acción' : 'acción menor') + ')', ok: arma.encasquillada === 'grave' ? t.principal : t.menor });
      if (arma && arma.tipo === 'distancia' && !arma.rota && arma.balas < arma.cargador && arma.reservas > 0) o.push({ id: 'recargar', texto: 'Recargar (' + arma.reservas + ' cargadores)', ok: t.principal });
      if (c.armas.length > 1) o.push({ id: 'cambiar', texto: 'Cambiar de arma (acción menor)', ok: t.menor });
      (c.ficha.implantes || []).forEach(function (im) { o.push({ id: 'implante:' + im.id, texto: im.nombre + (c.implanteCd > 0 ? ' (lista en ' + c.implanteCd + ' rondas)' : '') + ' (acción menor)', ok: t.menor && c.implanteCd <= 0 }); });
      o.push({ id: 'agacharse', texto: c.agachado ? 'Levantarte (acción menor)' : 'Agacharte (acción menor)', nota: c.agachado ? 'Vuelves a andar entero.' : 'Silueta baja tras la cobertura · +' + AGACHADO.apoyo + ' a tus disparos · andas la mitad', ok: t.menor && !t.correr });
      var obj = c.ficha.objetos || {};
      if (obj.medikit > 0) {
        var completo = t.principal && t.menor && t.movido < 0.05 && !t.correr;
        var porque = completo ? '' : t.movido >= 0.05 ? 'Ocupa el asalto completo: no puedes haberte movido en esta actuación.' : 'Ocupa el asalto completo: ya has hecho otra cosa en esta actuación.';
        o.push({ id: 'medikit', texto: 'Medikit en ti (te quedan ' + obj.medikit + ')', nota: c.pv.danio <= 0 ? 'No estás herido.' : porque || 'Asalto completo · recuperas ' + medikitCura(c) + ' PV.', ok: completo && c.pv.danio > 0 });
        vivos(c.bando).filter(function (b) { return b !== c && b.pv.danio > 0; }).forEach(function (b) { var dd = d2(pos(b), pos(c)), cerca = dd <= MEDIKIT_ALCANCE;
          o.push({ id: 'medikit:' + b.id, texto: 'Medikit en ' + b.nombre + ' (' + textoPV(b.pv).split(' ')[0] + ')', nota: !cerca ? 'Acércate: está a ' + dd.toFixed(1) + ' m (hace falta tocarle, ' + MEDIKIT_ALCANCE + ' m).' : porque || 'Asalto completo · recupera ' + medikitCura(b) + ' PV.', ok: completo && cerca }); });
      }
      if (PE()) Object.keys(PE().CANON.FARMACOS).forEach(function (k) { if (!(obj[k] > 0)) return; var f = PE().CANON.FARMACOS[k], q = c.sangre ? PE().quedan(c.sangre, k, ronda) : 0, sano = f.cura && c.pv.danio <= 0;
        o.push({ id: 'farmaco:' + k, texto: f.nombre + ' (te quedan ' + obj[k] + ', acción menor)', nota: q ? 'Aún te dura: ' + q + (q === 1 ? ' asalto.' : ' asaltos.') : sano ? 'No estás herido.' : f.efecto, ok: t.menor && !q && !sano }); });
      if (EQ() && Rg.planRegistro) todos.filter(function (b) { return b.bando !== c.bando && (b.muerto || !b.activo) && restoRegistro(b).length; }).forEach(function (b) {
        var dd = d2(pos(b), pos(c)), completo = t.principal && t.menor && t.movido < 0.05 && !t.correr;
        o.push({ id: 'registrar:' + b.id, texto: 'Registrar a ' + b.nombre, nota: dd > ALCANCE_REGISTRO ? 'Acércate: está a ' + dd.toFixed(1) + ' m.' : completo ? 'Acción completa, con prisa: lo que está a la vista pide Alerta −20; lo escondido no se encuentra.' : 'Ocupa la actuación entera.', ok: completo && dd <= ALCANCE_REGISTRO });
      });
      (op.accionesEscena ? op.accionesEscena(api, c) : []).forEach(function (x) { o.push({ id: 'escena:' + x.id, texto: x.texto, ok: t.principal && x.disponible !== false, nota: x.nota, escena: x }); });
      o.push({ id: 'terminar', texto: 'Terminar la actuación', ok: true });
      return o;
    }
    /** Blancos del jugador con su desglose (lo que se ve antes de confirmar). */
    function blancosJugador(c, opciones) {
      var arma = c.armas[c.armaActiva], modo = (opciones && opciones.modo) || 'tiro';
      return rivales(c).map(function (b) {
        var dist = d2(pos(c), pos(b)), cb = arma.tipo === 'cc' ? { lineaDeTiro: dist <= (arma.alcance || 1.8) + 0.2, blindaje: 0, nombre: 'cuerpo a cuerpo', visibilidad: 'ninguna' } : cob(c, b);
        var sit = []; if (arma.tipo === 'distancia' && b.evasivo) sit.push({ origen: 'evasivo', valor: b.evasivo }); if (b.iluminado) sit.push({ origen: 'Becky', valor: 10 }); sit = sit.concat(sitAgachado(c, b, arma.tipo));
        var h = Rg.habilidadEfectiva({ habilidad: habilidadArma(c, arma), situacionales: sit, fijos: fijosDe(c, 'combate'), herida: herida(c) });
        var bz = blindajeDe(b).torso + tronEn(b.ficha.tron, 'torso');
        var alcance = arma.tipo === 'cc' ? (arma.alcance || 1.8) + 0.2 : (arma.alcance || 60);
        var ok = cb.lineaDeTiro && dist <= alcance;
        return { c: b, dist: dist, cob: cb, efectiva: h.efectiva, desglose: h.desglose, sit: sit, blindajeTorso: bz, necesita: exitosNecesarios(bz + (cb.blindaje || 0), arma.pen, arma.tipo === 'cc' ? 'tiro' : modo), ok: ok, motivo: !cb.lineaDeTiro ? (arma.tipo === 'cc' ? 'fuera de alcance' : 'sin línea de tiro') : dist > alcance ? 'fuera de alcance' : '' };
      }).sort(function (x, y) { return (y.ok - x.ok) || (x.dist - y.dist); });
    }
    /** El jugador elige una opción (la interfaz llama aquí; las pruebas también). */
    async function elegir(id, extra) {
      var t = turnoJ; if (!t) return; var c = t.c, arma = c.armas[c.armaActiva]; extra = extra || {};
      if (id === 'terminar') { terminarTurnoJugador(); return; }
      if (id === 'atacar' || id === 'apuntar') {
        if (!extra.blanco) return; t.principal = false; if (id === 'apuntar') { t.presupuesto = t.movido; }
        if (interfaz && c.local) interfaz.cerrarMenu();
        await atacar(c, typeof extra.blanco === 'string' ? api.buscar(extra.blanco) : extra.blanco, { modo: extra.modo, apuntado: id === 'apuntar' ? (extra.loc || 'pecho') : null });
      } else if (id === 'cobertura') {
        var cv = coberturasJugador(c)[extra.i || 0]; if (!cv || !cv.ok || !t.principal || t.correr) return; t.principal = false; if (interfaz && c.local) interfaz.cerrarMenu(); await atacarCobertura(c, cv); await esperar(0.4);
      } else if (id === 'correr') { if (c.agachado) agachar(c, false); t.principal = false; t.correr = true; t.presupuesto = (c.ficha.movimiento || 15) * 2; log('Corres: hasta ' + t.presupuesto + ' m este asalto, sin atacar.', 'mov'); }
      else if (id === 'evasivo') { var ev = evasivo((c.ficha.esquivar || 0) + penCarga(c, 'Esquivar'), herida(c), rng, fijosDe(c, 'atletica')); c.evasivo = ev.penalizador; t.principal = false; log('Movimiento evasivo (Esquivar ' + ev.tirada.tiradaTexto + ' contra ' + ev.tirada.desglose.habilidad + '): ' + (ev.penalizador ? ev.penalizador + ' a quien te dispare hasta tu siguiente actuación' : 'no sale bien'), 'mov'); }
      else if (id === 'esquiva') { c.esquivaTotal = true; t.principal = false; t.presupuesto = t.movido; log('Esquiva total contra el cuerpo a cuerpo hasta tu siguiente actuación.', 'mov'); }
      else if (id === 'desencasquillar') { if (arma.encasquillada === 'grave') t.principal = false; else t.menor = false; arma.encasquillada = null; log('Desencasquillas el arma.', 'mov'); }
      else if (id === 'recargar') { arma.reservas--; arma.balas = arma.cargador; t.principal = false; if (E.anim) E.anim(c, 'recargar'); log('Recargas: ' + arma.balas + ' balas.', 'mov'); }
      else if (id === 'cambiar') { c.armaActiva = (c.armaActiva + 1) % c.armas.length; t.menor = false; if (E.arma) E.arma(c, c.armas[c.armaActiva]); log('Empuñas ' + c.armas[c.armaActiva].nombre + '.', 'mov'); }
      else if (id.indexOf('implante:') === 0) {
        var im = (c.ficha.implantes || []).find(function (x) { return 'implante:' + x.id === id; }); t.menor = false; c.implanteCd = im.recarga || 3;
        var i = cola.indexOf(t.a); cola.splice(i + 1, 0, { c: c, valor: t.a.valor, extra: true, jugador: true }); decir(im.texto || (im.nombre + ': ganas una actuación más ahora mismo.'));
        if (E.implante) E.implante(c, im);
      } else if (id === 'agacharse') { agachar(c, !c.agachado); t.menor = false; var rest = t.presupuesto - t.movido; t.presupuesto = c.inmovil > 0 ? t.movido : t.movido + (c.agachado ? rest / 2 : Math.min(rest * 2, (c.ficha.movimiento || 15) - t.movido)); log(c.agachado ? 'Te agachas.' : 'Te levantas.', 'mov'); }
      else if (id === 'medikit' || id.indexOf('medikit:') === 0) {
        var bm = id === 'medikit' ? c : api.buscar(id.slice(8)); if (!bm) return; var n = medikitCura(bm); curar(bm.pv, n); c.ficha.objetos.medikit--; if (E.usa) E.usa(c, 'medikit'); t.principal = false; t.menor = false; t.presupuesto = t.movido;
        if (E.curar) E.curar(c, bm, n); if (interfaz) interfaz.flotar(pos(bm), '+' + n, 'cura');
        log('Medikit' + (bm === c ? '' : ' en ' + bm.nombre) + ': ' + (bm === c ? 'recuperas ' : 'recupera ') + n + ' PV → ' + textoPV(bm.pv), 'mov'); }
      else if (id.indexOf('farmaco:') === 0) {
        var kf = id.slice(8), ff = PE() && PE().CANON.FARMACOS[kf]; if (!ff || !t.menor || !((c.ficha.objetos || {})[kf] > 0)) return; t.menor = false; c.ficha.objetos[kf]--;
        c.sangre = c.sangre || PE().sangre(); PE().tomar(c.sangre, kf, ronda); if (E.usa) E.usa(c, kf);
        if (ff.cura) { var nf = 1 + Math.floor(rng() * ff.cura); curar(c.pv, nf); if (interfaz) interfaz.flotar(pos(c), '+' + nf, 'cura'); log(ff.nombre + ': recuperas ' + nf + ' PV → ' + textoPV(c.pv), 'mov'); }
        else log(ff.nombre + ': ' + ff.efecto, 'mov'); emitir('farmaco', { id: c.id, farmaco: kf }); }
      else if (id.indexOf('registrar:') === 0) { var bc = api.buscar(id.slice(10)); if (!bc) return; t.principal = false; t.menor = false; t.presupuesto = t.movido; registrar(c, bc, 'combate'); }
      else if (id.indexOf('escena:') === 0) {
        var x = (op.accionesEscena ? op.accionesEscena(api, c) : []).find(function (s) { return 'escena:' + s.id === id; }); if (!x) return; t.principal = false; if (interfaz && c.local) interfaz.cerrarMenu(); await x.fn(api, c);
      }
      if (fin) { terminarTurnoJugador(); return; }
      var restante = t.presupuesto - t.movido;
      if (!t.principal && restante < 0.5) { terminarTurnoJugador(); return; } // con metros por gastar, sigues: muévete y pulsa «Terminar» (Enter)
      if (interfaz && turnoJ && c.local) interfaz.menu(t, opcionesJugador(c));
      if (turnoJ && !c.local) emitir('opciones', { id: c.id });
    }

    // ---- bucle de rondas ----
    /** Al empezar el asalto se pasa lo que se acaba: vuelve la Herida, llega el bajón y cae quien solo aguantaba por el matadolor (si no le han curado entretanto). */
    async function pasanFarmacos() {
      var L = todos.filter(function (c) { return c.sangre && c.activo && !c.muerto; });
      for (var i = 0; i < L.length && !fin; i++) { var c = L[i], F = PE().CANON.FARMACOS, antes = c.sangre.bajon;
        PE().pasar(c.sangre, ronda).forEach(function (k) { log('Se acaba ' + F[k].nombre + ': ' + c.corto + ' vuelve a notar sus heridas' + (c.sangre.bajon < antes ? ' y llega el bajón (' + c.sangre.bajon + ' a todo)' : '') + '.', 'narra'); });
        if (c.sangre.cae && !c.sangre.on.matadolor) { c.sangre.cae = false; if (c.pv.danio >= topePV(c.pv) - 1) await cubridme(c, c.ultimoAtacante); } } }
    async function bucle() {
      vivos().forEach(tirarIni);
      emitir('inicio', { iniciativas: todos.map(function (c) { return { id: c.id, d100: c.iniR.d100, total: c.iniR.total, actuaciones: c.iniR.actuaciones }; }) });
      if (interfaz && !op.auto) await interfaz.cartelIniciativa(todos.filter(function (c) { return c.activo; }));
      while (!fin) {
        ronda++; todos.forEach(function (c) { if (c.implanteCd > 0) c.implanteCd--; });
        log('— Ronda ' + ronda + ' —', 'ronda'); emitir('ronda', { ronda: ronda });
        await pasanFarmacos(); if (fin) break;
        var evs = ((op.canon && op.canon.eventos) || []).filter(function (e) { return e.ronda === ronda; });
        for (var i = 0; i < evs.length && !fin; i++) { await evs[i].fn(api); }
        if (op.alInicioRonda && !fin) await op.alInicioRonda(ronda, api);
        if (fin) break;
        cola = construirCola(); if (interfaz) interfaz.cola(cola, null);
        for (var k = 0; k < cola.length && !fin; k++) {
          var a = cola[k], c = a.c; if (!c.activo || c.muerto) continue;
          actual = a; if (interfaz) interfaz.cola(cola, a);
          c.evasivo = 0; c.esquivaTotal = false; if (c.ilumina) { c.ilumina.iluminado = 0; c.ilumina = null; }
          if (c.saltar > 0) { c.saltar--; log(c.corto + ' no actúa: está a cubierto, recuperándose.', 'mov'); continue; }
          emitir('actuacion', { id: c.id, valor: a.valor });
          if (E.enfocar) E.enfocar(c);
          if (c.jugador) await turnoJugador(c, a); else { if (E.anim) E.anim(c, 'apuntar'); var propio = op.turnoPropio ? await op.turnoPropio(api, c, a) : false; if (!propio && !fin) await turnoIA(c); await esperar(0.3); if (E.soltar) E.soltar(c); }
          if (await comprobarFin()) break;
        }
        actual = null; if (!fin) { pierdenInteres(); if (await comprobarFin()) break; todos.forEach(function (c) { if (c.inmovil > 0 && !--c.inmovil && c.activo) log(c.corto + ' puede volver a moverse.', 'mov'); }); }
        if (op.alFinRonda && !fin) await op.alFinRonda(ronda, api);
        if (!fin && op.reubicar !== false && interfaz && !op.auto) { var jr = todos.find(function (c) { return c.jugador && c.local && c.activo && !c.muerto; }); if (jr) await reubicar(jr); }
        if (op.maxRondas && ronda >= op.maxRondas) terminar('limite');
      }
    }
    /** Quien no pelea por pelear (perfil.suelta: metros a los que pierde a su presa; perfil.soloMetal: se va si ya no queda metal) deja el combate vivo y sin botín. */
    function pierdenInteres() { vivos().forEach(function (c) { var p = c.perfil || {}, R = rivales(c); if (!(p.suelta || p.soloMetal) || !R.length) return; var lejos = p.suelta && R.every(function (r) { return d2(pos(r), pos(c)) > p.suelta; }), nada = p.soloMetal && R.every(sinMetal); if (!lejos && !nada) return; c.ido = true; log(c.nombre + (nada ? ': ya no queda metal que comer. Se va.' : ' deja de seguirte.'), 'mov'); api.retirar(c, nada ? 'sin metal' : 'lejos'); if (E.pierde) E.pierde(c); }); }
    async function comprobarFin() {
      if (fin) return true;
      if (objetivo && objetivo.progreso >= objetivo.meta) { var f = op.alObjetivo; op.alObjetivo = null; if (f) await f(api); if (!fin) terminar('objetivo'); return true; }
      if (op.finSinEnemigos && !vivos().some(function (c) { return c.bando === 'enemigo'; })) { terminar(todos.some(function (c) { return c.ido; }) && !todos.some(function (c) { return c.bando === 'enemigo' && c.muerto; }) ? 'alejado' : 'victoria'); return true; }
      var js = todos.filter(function (c) { return c.jugador; }); if (js.length && js.every(function (c) { return c.muerto; })) { terminar('derrota'); return true; }
      return false;
    }
    function terminar(motivo) {
      if (fin) return; fin = true; turnoJ && terminarTurnoJugador();
      var j = todos.find(function (c) { return c.jugador && c.local; }) || todos.find(function (c) { return c.jugador; }), heridas = {};
      todos.forEach(function (c) { heridas[c.id] = textoPV(c.pv); });
      var mun = todos.filter(function (c) { return c.bando === (j ? j.bando : 'pj'); }).reduce(function (s, c) { return s + (c.jugador ? c.municionGastada : 0); }, 0);
      // Las heridas se curan al acabar el combate (decisión de Miguel): no se guarda PV en la partida.
      todos.forEach(function (c) { if (!c.muerto) { c.pv.danio = 0; if (c.pv.zonas) Object.keys(c.pv.zonas).forEach(function (k) { c.pv.zonas[k] = 0; }); } });
      // botin: lo que cada uno se ha llevado (para el inventario común de quien recibe el resultado); cuerpos: lo que sigue en el suelo.
      var botin = {}, cuerpos = {};
      todos.forEach(function (c) { if (c.botin && c.botin.length) botin[c.id] = c.botin.slice(); if ((c.muerto || !c.activo) && c.registro && c.registro.length) cuerpos[c.id] = c.registro.slice(); });
      var res = { motivo: motivo, rondas: ronda, segundos: ronda * 6, municion: mun, heridasAlFinal: heridas, hitos: hitos.slice(), objetivo: objetivo, botin: botin, cuerpos: cuerpos };
      var A = G.SENDA_AVENTURA;
      if (A && op.guardarEnAventura !== false) {
        try { if (mun > 0 && A.gastar) A.gastar('municion', mun); if (A.tiempo) A.tiempo(Math.max(1, Math.round(ronda * 6 / 60))); hitos.forEach(function (h) { if (A.hito) A.hito(h.id, h.txt); }); } catch (e) { }
      }
      if (E.bloquearJugador) E.bloquearJugador(false);
      if (interfaz) interfaz.cerrar();
      emitir('fin', res); if (op.alTerminar) op.alTerminar(res);
    }

    /** Marcas en pantalla: sitios de acción de escena (con «lugar») y aliados caídos o heridos (si llevas medikit). */
    function marcas() {
      var l = [], j = todos.find(function (c) { return c.jugador && c.local; }); if (!j || fin) return l;
      (op.accionesEscena ? op.accionesEscena(api, j) : []).forEach(function (x) { if (x.lugar) l.push({ id: 'esc:' + x.id, p: x.lugar, icono: x.icono || '◆', texto: x.corto || x.texto, listo: x.disponible !== false }); });
      var mk = (j.ficha.objetos || {}).medikit > 0, pj = pos(j);
      vivos(j.bando).forEach(function (a) { if (a === j || a.noBlanco) return; var n = nivelPV(a.pv); if (!(a.saltar || n === 'tullido' || (mk && a.pv.danio > 0))) return;
        var q = pos(a); q.y += altoDe(a) + 0.95; l.push({ id: 'al:' + a.id, p: q, icono: '✚', texto: a.corto + (a.saltar ? ' · caído' : ' · ' + n), aliado: true, listo: mk && d2(pos(a), pj) <= MEDIKIT_ALCANCE }); });
      return l;
    }

    // ---- interfaz ----
    if (op.ui !== false && typeof document !== 'undefined') interfaz = crearInterfaz({ THREE: THREE, camara: E.camara, api: api, elegir: elegir, blancos: blancosJugador, coberturas: coberturasJugador, senala: E.senala, todos: function () { return todos; }, pos: pos, jugador: function () { return todos.find(function (c) { return c.jugador && c.local; }); }, turno: function () { return turnoJ; }, opciones: function () { return turnoJ ? opcionesJugador(turnoJ.c) : []; }, escena: E, marcas: marcas });

    (op.combatientes || []).forEach(function (d) { var c = combatiente(d); todos.push(c); if (interfaz) interfaz.etiqueta(c); });
    if (E.bloquearJugador) E.bloquearJugador(true);
    todos.forEach(function (c) { if (c.jugador && c.local && E.arma) E.arma(c, c.armas[c.armaActiva]); });
    if (interfaz && objetivo) interfaz.objetivo(objetivo);
    var promesa = bucle().catch(function (e) { log('Error del combate: ' + e.message, 'fallo'); if (G.console) console.error(e); });

    return {
      tick: tick, api: api, elegir: elegir, opciones: function () { return turnoJ ? opcionesJugador(turnoJ.c) : []; }, blancos: function (o) { return turnoJ ? blancosJugador(turnoJ.c, o) : []; }, coberturas: function () { return turnoJ ? coberturasJugador(turnoJ.c) : []; }, sinCobertura: sinCobertura,
      pausar: function () { pausado = true; }, reanudar: function () { pausado = false; }, terminar: terminar, on: function (f) { oyentes.push(f); },
      estado: function () { return { ronda: ronda, fin: fin, actual: actual && actual.c.id, turnoJugador: !!turnoJ, reubica: !!(turnoJ && turnoJ.reubica), objetivo: objetivo, combatientes: todos.map(function (c) { return { id: c.id, bando: c.bando, activo: c.activo, muerto: c.muerto, pv: textoPV(c.pv), nivel: nivelPV(c.pv), ini: c.iniR && c.iniR.actuaciones }; }), registro: registro.slice(-30) }; },
      get terminado() { return promesa; }
    };
  }

  // =====================================================================================================
  // INTERFAZ (DOM + etiquetas proyectadas + círculo de movimiento)
  // =====================================================================================================
  var CSS = 'body.cb-activo #mjBtn,body.cb-activo #mjPan{display:none!important}' +
    '.cb-card{background:rgba(14,18,16,.92);border:1px solid rgba(255,182,72,.35);border-radius:10px;box-shadow:0 4px 18px rgba(0,0,0,.45);color:#eef2f0;font:14px/1.4 Inter,system-ui,sans-serif}' +
    '#cbCola{position:fixed;top:56px;left:50%;transform:translateX(-50%);z-index:31;padding:6px 10px;display:flex;gap:6px;flex-wrap:wrap;max-width:min(760px,94vw);justify-content:center;font-size:13px}' +
    '#cbCola span{padding:2px 7px;border-radius:6px;background:#1c242c;white-space:nowrap}#cbCola span.ya{opacity:.45}#cbCola span.ahora{background:#ffb648;color:#1a1205;font-weight:700}#cbCola span.enemigo{border:1px solid #ff3040}#cbCola span.pj{border:1px solid #5fe0ff}' +
    '#cbPanel{position:fixed;right:12px;bottom:12px;z-index:33;width:min(400px,calc(100vw - 24px));max-height:70vh;overflow:auto;padding:10px 12px}' +
    '#cbPanel h2{margin:0 0 4px;font:700 19px "Barlow Condensed",Inter,sans-serif;color:#ffb648}#cbPanel p{margin:0 0 8px;color:#a9bab0;font-size:13px}' +
    '#cbPanel button{display:flex;width:100%;text-align:left;gap:8px;align-items:center;min-height:40px;margin:3px 0;padding:6px 10px;border-radius:8px;border:1px solid #3a4652;background:#1c242c;color:#eef2f0;font:600 14px Inter,sans-serif;cursor:pointer}' +
    '#cbPanel button:disabled{opacity:.38;cursor:default}#cbPanel button kbd{font:700 12px Inter;background:#33404c;border-radius:4px;padding:1px 6px}#cbPanel button.prim{background:#ffb648;color:#1a1205;border-color:#ffb648}#cbPanel button small{display:block;font-weight:400;color:#a9bab0}#cbPanel button.prim small{color:#3a2a10}' +
    '#cbPanel .fila{display:flex;gap:4px;margin:4px 0}#cbPanel .fila button{justify-content:center;text-align:center}#cbPanel .fila button[aria-pressed=true]{background:#5fe0ff;color:#06222c}' +
    '#cbLog{position:fixed;left:12px;bottom:12px;z-index:31;width:min(430px,calc(100vw - 440px));max-height:30vh;overflow:auto;padding:8px 10px;font-size:12.5px}#cbLog div{margin:2px 0}#cbLog .impacto{color:#ff9a8a}#cbLog .fallo{color:#a9bab0}#cbLog .ronda{color:#ffb648;font-weight:700}#cbLog .narra{color:#cfe8ff;font-style:italic}#cbLog .muerte{color:#ff6a6a;font-weight:700}' +
    '.cbTag{position:fixed;z-index:29;transform:translate(-50%,-100%);pointer-events:none;font:700 12px Inter,sans-serif;padding:1px 6px;border-radius:5px;background:rgba(10,12,14,.75);white-space:nowrap}.cbTag.enemigo{color:#ff8a8a}.cbTag.pj{color:#9fe8ff}.cbTag.sel{outline:2px solid #ffb648}' +
    '.cbFlo{position:fixed;z-index:35;transform:translate(-50%,-100%);pointer-events:none;font:800 20px "Barlow Condensed",Inter,sans-serif;text-shadow:0 2px 6px #000;transition:none}.cbFlo small{display:block;font:600 12px Inter;opacity:.85;text-align:center}.cbFlo.impacto{color:#ff6a5a}.cbFlo.fallo{color:#d0d8dc}' +
    '#cbObj{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:30;padding:6px 14px;font:700 14px Inter,sans-serif}' +
    '#cbIni{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:50;max-width:min(560px,94vw);padding:18px 20px}#cbIni h2{margin:0 0 8px;font:700 24px "Barlow Condensed",Inter,sans-serif;color:#ffb648}#cbIni table{border-collapse:collapse;width:100%;font-size:14px}#cbIni td{padding:3px 6px;border-bottom:1px solid #26303a}#cbIni button{margin-top:12px;font:700 15px Inter;min-height:44px;padding:8px 18px;border-radius:8px;border:0;background:#ffb648;color:#1a1205;cursor:pointer}' +
    '#cbCola:empty,#cbLog:empty{display:none}.cbFlo.cura{color:#7dff9a}' +
    '#cbMovHud{position:fixed;left:50%;bottom:104px;transform:translateX(-50%);z-index:32;padding:4px 16px;text-align:center;font:800 26px "Barlow Condensed",Inter,sans-serif;color:#7dff9a;pointer-events:none}#cbMovHud small{display:block;font:600 11px Inter,sans-serif;color:#a9bab0;text-transform:uppercase;letter-spacing:.06em}#cbMovHud.corre{color:#ffb648}#cbMovHud.agotado{color:#6a7680}' +
    '.cbMarca{position:fixed;z-index:28;transform:translate(-50%,-100%);pointer-events:none;display:flex;flex-direction:column;align-items:center;font:700 12px Inter,sans-serif;color:#ffd9a0;text-shadow:0 1px 4px #000}' +
    '.cbMarca b{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;border:2px solid #ffb648;background:rgba(20,16,8,.8);font-size:16px;line-height:1}.cbMarca.aliado{color:#9fe8ff}.cbMarca.aliado b{border-color:#5fe0ff}' +
    '.cbMarca.listo b{background:#ffb648;color:#1a1205;box-shadow:0 0 12px #ffb648}.cbMarca.aliado.listo b{background:#5fe0ff;box-shadow:0 0 12px #5fe0ff}.cbMarca i{font-style:normal;margin-top:2px;white-space:nowrap;background:rgba(10,12,14,.7);padding:0 5px;border-radius:4px}' +
    '.cbMarca.borde{transform:translate(-50%,-50%)}.cbMarca.borde i{display:none}.cbMarca u{text-decoration:none;position:absolute;font-size:14px}' +
    '@media(max-width:700px){#cbLog{width:calc(100vw - 24px);bottom:auto;top:96px;max-height:18vh}#cbPanel{max-height:52vh}}' +
    // ---- móvil (body.movil, lo pone movil.js: ancho ≤ 820 px o pantalla táctil) ----
    // iniciativa en una tira arriba; acciones en una fila de iconos abajo con su panel breve; mensajes en una línea que se desvanece
    'body.movil #cbLog{display:none}body.movil #cbObj{top:4px;padding:3px 10px;font-size:12px}' +
    'body.movil #cbCola{top:30px;font-size:11px;padding:3px 6px;gap:4px;flex-wrap:nowrap;overflow-x:auto;justify-content:flex-start;max-width:calc(100vw - 12px)}body.movil #cbCola span{padding:1px 5px;flex:0 0 auto}' +
    'body.movil #cbIni.tira{top:4px;left:6px;right:6px;transform:none;max-width:none;padding:6px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}' +
    '#cbIni.tira .chips{display:flex;gap:5px;overflow-x:auto;flex:1 1 0;min-width:0}#cbIni.tira .chip{flex:0 0 auto;margin:0;min-height:36px;padding:3px 8px;border-radius:8px;border:1px solid #3a4652;background:#1c242c;color:#eef2f0;font:700 13px Inter,sans-serif}' +
    '#cbIni.tira .chip.pj{border-color:#5fe0ff}#cbIni.tira .chip.enemigo{border-color:#ff3040}#cbIni.tira .chip[aria-pressed=true]{background:#33404c}#cbIni.tira .chip b{color:#ffb648}' +
    '#cbIni.tira .ir{margin:0;min-height:36px;padding:4px 12px;font-size:13px;flex:0 0 auto}#cbIni.tira .det{flex-basis:100%;font-size:12px;color:#cfe0d8}#cbIni.tira .det:empty{display:none}' +
    'body.movil #cbPanel.barra{left:0;right:0;bottom:0;width:auto;max-height:none;overflow:visible;border-radius:12px 12px 0 0;padding:6px 6px calc(6px + env(safe-area-inset-bottom))}' +
    '#cbPanel.barra .cap{margin:0 2px 4px;font-size:11px;color:#a9bab0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#cbPanel.barra .iconos{display:grid;gap:5px;grid-template-columns:repeat(auto-fill,minmax(54px,1fr))}#cbPanel.barra .iconos button{width:auto;min-height:52px;margin:0;padding:0;justify-content:center;font-size:24px;flex-direction:column;gap:0;line-height:1}' +
    '#cbPanel.barra .iconos button i{font:600 9px Inter,sans-serif;font-style:normal;color:#a9bab0;margin-top:2px}#cbPanel.barra .iconos button[aria-pressed=true]{background:#ffb648;color:#1a1205}#cbPanel.barra .iconos button[aria-pressed=true] i{color:#3a2a10}' +
    '#cbPanel.barra .breve{margin:0 0 6px;padding:8px 10px;border-radius:10px;background:#141a1f;border:1px solid #3a4652;max-height:42vh;overflow:auto}#cbPanel.barra .breve h3{margin:0 0 4px;font:700 15px Inter,sans-serif;color:#ffb648}' +
    '#cbPanel.barra .breve p{margin:0 0 6px;font-size:12.5px}#cbPanel.barra .breve button{min-height:44px}#cbPanel.barra .breve button.sel{outline:2px solid #ffb648}' +
    '#cbLinea{position:fixed;left:8px;right:8px;bottom:84px;z-index:32;text-align:center;font:600 13px Inter,sans-serif;color:#eef2f0;text-shadow:0 1px 4px #000,0 0 2px #000;pointer-events:none;opacity:0;transition:opacity .6s}#cbLinea.ve{opacity:1;transition:none}' +
    '#cbLinea.impacto{color:#ff9a8a}#cbLinea.ronda{color:#ffb648}#cbLinea.muerte{color:#ff6a6a}#cbLinea.narra{color:#cfe8ff;font-style:italic}' +
    'body.movil #cbMovHud{bottom:auto;top:64px;left:auto;right:6px;transform:none;font-size:18px;padding:2px 10px}body.movil .cbTag{font-size:10px;padding:0 4px}body.movil .cbFlo{font-size:16px}' +
    'body.movil .cbMarca{font-size:10px}body.movil .cbMarca b{width:22px;height:22px;font-size:12px;border-width:1.5px}body.movil .cbMarca:not(.listo) i{display:none}';

  function crearInterfaz(o) {
    var d = document, THREE = o.THREE, V = THREE ? new THREE.Vector3() : null, tags = new Map(), flos = [];
    if (!d.getElementById('cbCSS')) { var st = d.createElement('style'); st.id = 'cbCSS'; st.textContent = CSS; d.head.appendChild(st); }
    function el(id, tag) { var e = d.getElementById(id); if (!e) { e = d.createElement(tag || 'div'); e.id = id; e.className = 'cb-card'; d.body.appendChild(e); } return e; }
    d.body.classList.add('cb-activo'); // mientras dura el combate, «Jugar juntos» se oculta: su botón quedaba debajo del panel y no se podía cerrar
    var colaE = el('cbCola'), panel = el('cbPanel'), logE = el('cbLog'), objE = el('cbObj'), movE = el('cbMovHud'); movE.style.display = 'none'; movE.setAttribute('aria-live', 'off');
    panel.style.display = 'none'; panel.setAttribute('role', 'region'); panel.setAttribute('aria-label', 'Tu actuación'); logE.setAttribute('aria-live', 'polite'); objE.style.display = 'none';
    // móvil: movil.js pone la clase «movil» en el body (ancho ≤ 820 px o pantalla táctil)
    function movil() { return d.body.classList.contains('movil'); }
    var lineaE = d.getElementById('cbLinea'); if (!lineaE) { lineaE = d.createElement('div'); lineaE.id = 'cbLinea'; d.body.appendChild(lineaE); }
    if (movil()) { logE.setAttribute('aria-live', 'off'); lineaE.setAttribute('aria-live', 'polite'); }
    // círculo de movimiento (verde: andar; ámbar: correr)
    var anillo = null;
    if (THREE && o.escena.scene) { anillo = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 64), new THREE.MeshBasicMaterial({ color: 0x7dff9a, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })); anillo.rotation.x = -Math.PI / 2; anillo.visible = false; anillo.renderOrder = 5; o.escena.scene.add(anillo); }
    var selec = null, teclas = [];
    function proyectar(p) { if (!THREE || !o.camara) return null; V.set(p.x, p.y, p.z).project(o.camara); if (V.z > 1 || V.z < -1) return null; return { x: (V.x + 1) / 2 * innerWidth, y: (1 - V.y) / 2 * innerHeight }; }
    function etiqueta(c) { if ((c.jugador && c.local) || tags.has(c)) return; var t = d.createElement('div'); t.className = 'cbTag ' + (c.bando === 'enemigo' ? 'enemigo' : 'pj'); d.body.appendChild(t); tags.set(c, t); }
    function quitarEtiqueta(c) { var t = tags.get(c); if (t) { t.remove(); tags.delete(c); } }
    var marcasE = new Map();
    function proyectarBorde(p) { // como proyectar, pero si está fuera de la vista lo pega al borde (y da la flecha)
      V.set(p.x, p.y, p.z).project(o.camara); var x = V.x, y = V.y, detras = V.z > 1; if (detras) { x = -x; y = -y; }
      var dentro = !detras && Math.abs(x) <= 0.95 && Math.abs(y) <= 0.9; if (dentro) return { x: (x + 1) / 2 * innerWidth, y: (1 - y) / 2 * innerHeight, borde: false };
      if (Math.abs(x) < 1e-3 && Math.abs(y) < 1e-3) y = -1; var k = Math.max(Math.abs(x) / 0.9, Math.abs(y) / 0.82); x /= k; y /= k;
      return { x: (x + 1) / 2 * innerWidth, y: (1 - y) / 2 * innerHeight, borde: true, ang: Math.atan2(-y, x) };
    }
    function pintarMarcas() {
      if (!THREE || !o.camara || !o.marcas) return; var l = o.marcas(), vistos = {}, pj = o.escena.posJugador ? o.escena.posJugador() : null;
      l.forEach(function (m) { vistos[m.id] = 1; var e = marcasE.get(m.id); if (!e) { e = d.createElement('div'); e.innerHTML = '<b></b><i></i><u>➤</u>'; d.body.appendChild(e); marcasE.set(m.id, e); }
        var s = proyectarBorde(m.p); e.className = 'cbMarca' + (m.aliado ? ' aliado' : '') + (m.listo ? ' listo' : '') + (s.borde ? ' borde' : '');
        e.children[0].textContent = m.icono; var dist = pj ? Math.hypot(m.p.x - pj.x, m.p.z - pj.z) : null; e.children[1].textContent = m.texto + (dist != null && !m.listo ? ' · ' + Math.round(dist) + ' m' : '');
        e.title = m.texto; e.style.left = s.x + 'px'; e.style.top = s.y + 'px'; var u = e.children[2]; u.style.display = s.borde ? 'block' : 'none'; if (s.borde) { u.style.transform = 'translate(' + Math.cos(s.ang) * 24 + 'px,' + Math.sin(s.ang) * 24 + 'px) rotate(' + s.ang + 'rad)'; } });
      marcasE.forEach(function (e, id) { if (!vistos[id]) { e.remove(); marcasE.delete(id); } });
    }
    function tick(dt) {
      pintarMarcas();
      if (movil()) lineaE.style.bottom = (panel.style.display !== 'none' ? panel.offsetHeight + 8 : 16) + 'px'; // la línea, siempre justo encima de la barra
      tags.forEach(function (t, c) { var p = o.pos(c); p.y += (c.ficha.alto || 1.75) + 0.35; var s = proyectar(p); if (!s || !c.activo) { t.style.display = 'none'; return; } t.style.display = 'block'; t.style.left = s.x + 'px'; t.style.top = s.y + 'px'; var n = nivelPV(c.pv); t.textContent = c.corto + (n !== 'sano' ? ' · ' + n : ''); t.classList.toggle('sel', selec === c); });
      for (var i = flos.length - 1; i >= 0; i--) { var f = flos[i]; f.t += dt; var s = proyectar({ x: f.p.x, y: f.p.y + 2 + f.t * 0.6, z: f.p.z }); if (s) { f.e.style.left = s.x + 'px'; f.e.style.top = s.y + 'px'; f.e.style.display = 'block'; } else f.e.style.display = 'none'; f.e.style.opacity = Math.max(0, 1 - Math.max(0, f.t - 1.2) / 0.6); if (f.t > 1.8) { f.e.remove(); flos.splice(i, 1); } }
      var tj = o.turno(); if (anillo) { if (tj && o.escena.posJugador) { var pj = o.escena.posJugador(), r = Math.max(0.05, tj.presupuesto - tj.movido); anillo.visible = r > 0.3; anillo.position.set(pj.x, pj.y + 0.04, pj.z); anillo.scale.set(r, r, r); anillo.material.color.set(tj.correr ? 0xffb648 : 0x7dff9a); } else anillo.visible = false; }
      if (tj && panel.style.display !== 'none') { var m = d.getElementById('cbMov'); if (m) m.textContent = Math.max(0, tj.presupuesto - tj.movido).toFixed(1) + ' m'; }
      if (tj) { var rest = Math.max(0, tj.presupuesto - tj.movido); movE.style.display = 'block'; movE.className = 'cb-card' + (rest < 0.3 ? ' agotado' : tj.correr ? ' corre' : '');
        movE.innerHTML = '<small>' + (tj.reubica ? 'entre asaltos' : tj.correr ? 'corriendo' : !tj.principal && rest >= 0.3 ? 'te queda para moverte' : 'movimiento') + (tj.c.agachado ? ' · agachado' : '') + '</small>' + rest.toFixed(1).replace('.', ',') + ' m'; }
      else movE.style.display = 'none';
    }
    function flotar(p, txt, cls, sub) { var e = d.createElement('div'); e.className = 'cbFlo ' + (cls || ''); e.innerHTML = esc(txt) + (sub != null ? '<small>' + esc(sub) + '</small>' : ''); e.style.display = 'none'; d.body.appendChild(e); flos.push({ e: e, p: p, t: 0 }); }
    function log(t, cls) { var e = d.createElement('div'); e.className = cls || ''; e.textContent = t; logE.appendChild(e); while (logE.children.length > 40) logE.removeChild(logE.firstChild); logE.scrollTop = logE.scrollHeight;
      if (movil()) { // una línea abajo que se desvanece (la última manda)
        lineaE.textContent = t; lineaE.className = 've ' + (cls || ''); clearTimeout(log.t);
        log.t = setTimeout(function () { lineaE.classList.remove('ve'); }, Math.min(5200, 1800 + t.length * 35)); } }
    function cola(l, a) { colaE.innerHTML = ''; var pasado = true; l.forEach(function (x) { if (x === a) pasado = false; var s = d.createElement('span'); s.className = (x.c.bando === 'enemigo' ? 'enemigo' : 'pj') + (x === a ? ' ahora' : (a && pasado) ? ' ya' : ''); s.textContent = (x.c.jugador ? 'Tú' : x.c.corto) + ' ' + x.valor + (x.extra ? '⚡' : ''); if (!x.c.activo || x.c.muerto) s.style.textDecoration = 'line-through'; colaE.appendChild(s); }); }
    function objetivo(ob) { objE.style.display = 'block'; objE.innerHTML = '<span style="color:#7dff9a">' + esc(ob.texto) + ' ' + Math.min(ob.progreso, ob.meta) + '/' + ob.meta + '</span>'; }
    function cartelIniciativa(lista) {
      if (movil()) return tiraIniciativa(lista);
      return new Promise(function (res) {
        var c = d.createElement('div'); c.id = 'cbIni'; c.className = 'cb-card'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'Iniciativa');
        var filas = lista.slice().sort(function (a, b) { return b.iniR.total - a.iniR.total; }).map(function (x) { var r = x.iniR; return '<tr><td>' + esc(x.jugador ? 'Tú (' + x.nombre + ')' : x.nombre) + '</td><td>' + r.decenas + '|' + r.unidades + ' → ' + esc(r.tiradaTexto) + '</td><td>+ ' + r.iniciativa + ' = <b>' + r.total + '</b></td><td>' + r.actuaciones.join(' · ') + '</td></tr>'; }).join('');
        c.innerHTML = '<h2>Iniciativa</h2><p style="margin:0 0 8px;color:#a9bab0">2d10 leídos como d100 (el 00 vale 100) + Iniciativa. Cada 100 de más es otra actuación. No se vuelve a tirar.</p><table>' + filas + '</table>';
        var b = d.createElement('button'); b.type = 'button'; b.textContent = '¡Al combate!'; b.addEventListener('click', function () { c.remove(); res(); }); c.appendChild(b); d.body.appendChild(c); b.focus();
      });
    }
    // móvil: tira horizontal arriba, «Tú 128·28 · Nadine 150·50…» por orden; el detalle de la tirada al tocar a cada uno
    function tiraIniciativa(lista) {
      return new Promise(function (res) {
        var c = d.createElement('div'); c.id = 'cbIni'; c.className = 'cb-card tira'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'Iniciativa');
        var chips = d.createElement('div'), det = d.createElement('div'); chips.className = 'chips'; det.className = 'det'; det.setAttribute('aria-live', 'polite');
        lista.slice().sort(function (a, b) { return b.iniR.total - a.iniR.total; }).forEach(function (x) {
          var r = x.iniR, b = d.createElement('button'); b.type = 'button'; b.className = 'chip ' + (x.bando === 'enemigo' ? 'enemigo' : 'pj');
          b.innerHTML = esc(x.jugador ? 'Tú' : (x.corto || x.nombre)) + ' <b>' + r.actuaciones.join('·') + '</b>'; b.setAttribute('aria-pressed', 'false');
          b.addEventListener('click', function () { var on = b.getAttribute('aria-pressed') !== 'true'; chips.querySelectorAll('.chip').forEach(function (k) { k.setAttribute('aria-pressed', 'false'); }); b.setAttribute('aria-pressed', String(on));
            det.textContent = on ? (x.jugador ? 'Tú (' + x.nombre + ')' : x.nombre) + ': ' + r.decenas + '|' + r.unidades + ' → ' + r.tiradaTexto + ' + ' + r.iniciativa + ' = ' + r.total + ' · actúa en ' + r.actuaciones.join(' · ') : ''; });
          chips.appendChild(b); });
        var ir = d.createElement('button'); ir.type = 'button'; ir.className = 'ir'; ir.textContent = '¡Al combate!'; ir.addEventListener('click', function () { c.remove(); res(); });
        c.appendChild(chips); c.appendChild(ir); c.appendChild(det); d.body.appendChild(c); ir.focus();
      });
    }
    // móvil: una fila de iconos grandes abajo, solo con lo que puedes hacer ahora; al tocar uno, su panel breve y confirmar
    var ICONO = { apuntar: '⌖', cobertura: '🧱', correr: '🏃', evasivo: '💨', esquiva: '🛡', recargar: '🔁', cambiar: '🔁', desencasquillar: '⚙', terminar: '✔' };
    function iconoDe(x, c) { var a = c.armas[c.armaActiva]; if (x.id === 'atacar') return a && a.tipo === 'cc' ? '⚔' : '🎯'; if (x.id === 'agacharse') return c.agachado ? '⬆' : '⬇';
      if (x.id.indexOf('medikit') === 0) return '✚'; if (x.id.indexOf('implante:') === 0) return '⚡'; if (x.id.indexOf('farmaco:') === 0) return '💉'; if (x.escena) return x.escena.icono || '★'; return ICONO[x.id] || '•'; }
    function cortoDe(x, c) { var a = c.armas[c.armaActiva];
      var m = { atacar: a && a.tipo === 'cc' ? 'Golpear' : 'Disparar', apuntar: 'Apuntar', cobertura: 'Romper', correr: 'Correr', evasivo: 'Evasivo', esquiva: 'Defensa', recargar: 'Recargar', cambiar: 'Arma', desencasquillar: 'Arreglar', terminar: 'Terminar', agacharse: c.agachado ? 'Levantar' : 'Agachar', medikit: 'Curarte' };
      if (m[x.id]) return m[x.id]; if (x.id.indexOf('medikit:') === 0) return (x.texto.replace(/^Medikit en /, '').split(' (')[0]).split(' ')[0]; if (x.id.indexOf('implante:') === 0) return 'Implante';
      if (x.escena) return (x.escena.corto || x.texto).split(' ')[0]; return x.texto.split(' ')[0]; }
    function menuMovil(t, ops) {
      var c = t.c, arma = c.armas[c.armaActiva], abierto = null; teclas = []; selec = null; panel.style.display = 'block'; panel.className = 'cb-card barra'; panel.innerHTML = '';
      var breve = d.createElement('div'); breve.className = 'breve'; breve.style.display = 'none';
      var cap = d.createElement('p'); cap.className = 'cap';
      cap.textContent = (t.reubica ? 'Entre asaltos · reubícate' : 'Tu actuación ' + t.a.valor + (t.a.extra ? ' ⚡' : '')) + ' · ' + textoPV(c.pv).split(' ')[0] + (arma ? ' · ' + arma.nombre + (arma.tipo === 'distancia' ? ' ' + arma.balas + '/' + arma.cargador : '') : '');
      var fila = d.createElement('div'); fila.className = 'iconos'; fila.setAttribute('role', 'toolbar'); fila.setAttribute('aria-label', 'Acciones posibles');
      ops.filter(function (x) { return x.ok; }).forEach(function (x) {
        var b = d.createElement('button'); b.type = 'button'; b.innerHTML = esc(iconoDe(x, c)) + '<i>' + esc(cortoDe(x, c)) + '</i>'; b.title = x.texto; b.setAttribute('aria-label', x.texto); b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', function () {
          if (x.id === 'terminar') { o.elegir('terminar'); return; } // terminar no necesita confirmación
          fila.querySelectorAll('button').forEach(function (k) { k.setAttribute('aria-pressed', 'false'); });
          if (abierto === x.id) { abierto = null; breve.style.display = 'none'; return; } abierto = x.id; b.setAttribute('aria-pressed', 'true'); breve.style.display = 'block'; breve.innerHTML = '';
          if (x.id === 'atacar' || x.id === 'apuntar') { blancosMovil(t, x.id, breve); return; }
          if (x.id === 'cobertura') { listaCoberturas(t, breve); return; }
          var h = d.createElement('h3'); h.textContent = x.texto; breve.appendChild(h); if (x.nota) { var p = d.createElement('p'); p.textContent = x.nota; breve.appendChild(p); }
          var ok = d.createElement('button'); ok.type = 'button'; ok.className = 'prim'; ok.textContent = 'Confirmar'; ok.addEventListener('click', function () { o.elegir(x.id); }); breve.appendChild(ok); ok.focus();
        });
        fila.appendChild(b); });
      panel.appendChild(breve); panel.appendChild(cap); panel.appendChild(fila);
    }
    // coberturas a tiro (prueba experimental): qué son, a quién tapan, cómo están y cuánto les quita cada éxito
    function listaCoberturas(t, caja) {
      var L = o.coberturas(t.c); if (caja) { var h = d.createElement('h3'); h.textContent = 'Disparar a una cobertura'; caja.appendChild(h); }
      if (!L.length) { var p = d.createElement('p'); p.textContent = 'No tienes ninguna a la vista.'; (caja || panel).appendChild(p); }
      L.forEach(function (x, i) { var n = x.s.nombre[0].toUpperCase() + x.s.nombre.slice(1) + (x.tras.length ? ' · cubre a ' + x.tras.join(', ') : ''), sub = x.ok ? Math.round(x.dist) + ' m · ' + x.s.material + ' · ' + x.s.estado + ' (' + x.s.pde + '/' + x.s.total + ') · ' + x.efectiva + '% · ' + (x.quita ? '−' + x.quita + ' por éxito' : 'la atraviesa, no la rompe') : x.motivo, fn = function () { senal(null); o.elegir('cobertura', { i: i }); };
        if (!caja) { var q = boton(n, sub, x.ok, fn, !i); ['mouseenter', 'focus'].forEach(function (e) { q.addEventListener(e, function () { senal(x.punto); }); }); return; } var b = d.createElement('button'); b.type = 'button'; b.disabled = !x.ok; b.innerHTML = '<span>' + esc(n) + '<small>' + esc(sub) + '</small></span>'; b.addEventListener('click', function () { if (b.className === 'sel') { fn(); return; } caja.querySelectorAll('.sel').forEach(function (k) { k.className = ''; }); b.className = 'sel'; b.querySelector('small').textContent = 'Señalada. Toca otra vez para disparar.'; senal(x.punto); }); caja.appendChild(b); });
      if (!caja) { boton('Volver', null, true, function () { senal(null); menu(t, o.opciones ? o.opciones() : []); }); var f = panel.querySelector('button:not(:disabled)'); if (f) f.focus(); } }
    // blancos en móvil: cada uno con porcentaje, cobertura y éxitos necesarios; tocar elige, «Confirmar» dispara
    function blancosMovil(t, modo, caja) {
      var c = t.c, arma = c.armas[c.armaActiva], cad = 'tiro', loc = 'pecho', elegido = null;
      function pintar() {
        caja.innerHTML = ''; var h = d.createElement('h3'); h.textContent = modo === 'apuntar' ? 'Apuntar' : arma.tipo === 'cc' ? 'Golpear' : 'Disparar'; caja.appendChild(h);
        if (arma.tipo === 'distancia' && (arma.modos || []).length > 1) { var fl = d.createElement('div'); fl.className = 'fila'; arma.modos.forEach(function (m) { var b = d.createElement('button'); b.type = 'button'; b.textContent = CADENCIA[m].nombre + (CADENCIA[m].exitos ? ' +' + CADENCIA[m].exitos : ''); b.setAttribute('aria-pressed', String(cad === m)); b.disabled = arma.balas < CADENCIA[m].balas; b.addEventListener('click', function () { cad = m; pintar(); }); fl.appendChild(b); }); caja.appendChild(fl); }
        if (modo === 'apuntar') { var fz = d.createElement('div'); fz.className = 'fila'; ['cabeza', 'pecho', 'brazo_d', 'pierna_d'].forEach(function (l) { var b = d.createElement('button'); b.type = 'button'; b.textContent = NOMBRE_LOC[l].replace(/^(el|la|los|un) /, ''); b.setAttribute('aria-pressed', String(loc === l)); b.addEventListener('click', function () { loc = l; pintar(); }); fz.appendChild(b); }); caja.appendChild(fz); }
        o.blancos(c, { modo: cad }).forEach(function (b) {
          var bt = d.createElement('button'); bt.type = 'button'; bt.disabled = !b.ok; if (elegido === b.c) bt.className = 'sel';
          bt.innerHTML = '<span>' + esc(b.c.nombre) + '<small>' + esc(b.ok ? b.efectiva + '% · ' + b.cob.nombre + (b.cob.blindaje ? ' +' + b.cob.blindaje : '') + ' · ' + b.necesita + (b.necesita === 1 ? ' éxito' : ' éxitos') + ' · ' + Math.round(b.dist) + ' m' : b.motivo) + '</small></span>';
          bt.addEventListener('click', function () { elegido = b.c; selec = b.c; pintar(); }); caja.appendChild(bt); });
        var ok = d.createElement('button'); ok.type = 'button'; ok.className = 'prim'; ok.disabled = !elegido; ok.textContent = elegido ? 'Confirmar contra ' + elegido.corto : 'Elige un blanco';
        ok.addEventListener('click', function () { if (elegido) o.elegir(modo, { blanco: elegido, modo: arma.tipo === 'distancia' ? cad : null, loc: loc }); }); caja.appendChild(ok);
      }
      pintar();
    }
    function boton(txt, sub, ok, fn, prim) { var b = d.createElement('button'); b.type = 'button'; var k = teclas.length < 9 && ok ? teclas.length + 1 : null; b.innerHTML = (k ? '<kbd>' + k + '</kbd>' : '') + '<span>' + esc(txt) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>'; b.disabled = !ok; if (ok) { b.addEventListener('click', fn); if (k) teclas.push(fn); } if (prim) b.className = 'prim'; panel.appendChild(b); return b; }
    function cabecera(t, c) { var a = t.a; panel.innerHTML = '<h2>' + (t.reubica ? 'Entre asaltos · reubícate' : 'Tu actuación · ' + a.valor + (a.extra ? ' ⚡' : '')) + '</h2><p>' + esc(textoPV(c.pv)) + (heridaDe(c) !== 'sano' ? ' (' + (heridaDe(c) === 'herido' ? '−10' : '−20') + ')' : '') + esc(textoSangre(c, t.ronda)) + ' · movimiento <b id="cbMov"></b>' + (t.correr ? ' (corriendo)' : '') + ' · WASD para moverte</p>'; }
    function menu(t, ops) {
      if (movil()) return menuMovil(t, ops);
      var c = t.c; teclas = []; selec = null; panel.style.display = 'block'; panel.className = 'cb-card'; cabecera(t, c);
      var arma = c.armas[c.armaActiva]; if (arma) { var p = d.createElement('p'); p.textContent = 'Arma: ' + arma.nombre + (arma.tipo === 'distancia' ? ' · ' + arma.balas + '/' + arma.cargador + (arma.reservas ? ' (+' + arma.reservas + ')' : '') + (arma.rota ? ' · inutilizada' : arma.encasquillada ? ' · encasquillada' : '') : ' · cuerpo a cuerpo') + ' · daño ' + arma.danio + (arma.pen ? ' Pen ' + arma.pen : ''); panel.appendChild(p); }
      ops.forEach(function (x) {
        if (x.id === 'atacar' || x.id === 'apuntar') boton(x.texto, null, x.ok, function () { blancos(t, x.id); }, x.id === 'atacar');
        else if (x.id === 'cobertura') boton(x.texto, x.nota, x.ok, function () { teclas = []; cabecera(t, c); listaCoberturas(t); });
        else boton(x.texto, x.nota, x.ok, function () { o.elegir(x.id); }, x.id.indexOf('escena:') === 0);
      });
      var f = panel.querySelector('button:not(:disabled)'); if (f) f.focus();
    }
    function blancos(t, modo) {
      var c = t.c, arma = c.armas[c.armaActiva], cad = 'tiro', loc = 'pecho'; teclas = [];
      function pintar() {
        teclas = []; cabecera(t, c);
        var hdr = d.createElement('p'); hdr.textContent = (modo === 'apuntar' ? 'Apuntar: eliges dónde. +' + ((c.ficha.habilidades || {}).distancia_media >= 75 ? 2 : 1) + ' al daño base.' : 'Elige el blanco.') + ' La cobertura suma Blindaje; no te quita porcentaje.'; panel.appendChild(hdr);
        if (arma.tipo === 'distancia' && (arma.modos || []).length > 1) { var fila = d.createElement('div'); fila.className = 'fila'; arma.modos.forEach(function (m) { var b = d.createElement('button'); b.type = 'button'; b.textContent = CADENCIA[m].nombre + (CADENCIA[m].exitos ? ' +' + CADENCIA[m].exitos : ''); b.setAttribute('aria-pressed', String(cad === m)); b.disabled = arma.balas < CADENCIA[m].balas; b.addEventListener('click', function () { cad = m; pintar(); }); fila.appendChild(b); }); panel.appendChild(fila); }
        if (modo === 'apuntar') { var fl = d.createElement('div'); fl.className = 'fila'; fl.style.flexWrap = 'wrap'; ['cabeza', 'pecho', 'brazo_d', 'pierna_d'].forEach(function (l) { var b = d.createElement('button'); b.type = 'button'; b.textContent = NOMBRE_LOC[l].replace(/^(el|la|los|un) /, ''); b.setAttribute('aria-pressed', String(loc === l)); b.addEventListener('click', function () { loc = l; pintar(); }); b.style.flex = '1 1 40%'; fl.appendChild(b); }); panel.appendChild(fl); }
        o.blancos(c, { modo: cad }).forEach(function (b) {
          var sub = b.ok ? Math.round(b.dist) + ' m · ' + b.cob.nombre + (b.cob.blindaje ? ' +' + b.cob.blindaje : '') + ' · ' + b.efectiva + '% (' + b.desglose.habilidad + (b.desglose.herida ? ' ' + b.desglose.herida : '') + (b.desglose.fijos ? ' ' + (b.desglose.fijos > 0 ? '+' : '') + b.desglose.fijos : '') + (b.desglose.mesa ? ' ' + (b.desglose.mesa > 0 ? '+' : '') + b.desglose.mesa : '') + ') · necesitas ' + b.necesita + (b.necesita === 1 ? ' éxito' : ' éxitos') : b.motivo;
          var bt = boton(b.c.nombre + ' · ' + textoPV(b.c.pv).split(' ')[0], sub, b.ok, function () { o.elegir(modo, { blanco: b.c, modo: arma.tipo === 'distancia' ? cad : null, loc: loc }); }, false);
          bt.addEventListener('mouseenter', function () { selec = b.c; }); bt.addEventListener('focus', function () { selec = b.c; });
        });
        boton('Volver', null, true, function () { menu(t, opcionesDe()); });
        var f = panel.querySelector('button:not(:disabled)'); if (f) f.focus();
      }
      function opcionesDe() { return o.opciones ? o.opciones() : []; }
      pintar();
    }
    function senal(p) { if (o.senala) o.senala(p); }
    function cerrarMenu() { senal(null); panel.style.display = 'none'; panel.className = 'cb-card'; teclas = []; selec = null; }
    function cerrar() { cerrarMenu(); d.body.classList.remove('cb-activo'); colaE.remove(); setTimeout(function () { lineaE.remove(); }, 6000); logE.style.opacity = '0.6'; setTimeout(function () { logE.remove(); }, 8000); objE.remove(); movE.remove(); tags.forEach(function (t) { t.remove(); }); tags.clear(); marcasE.forEach(function (e) { e.remove(); }); marcasE.clear(); if (anillo && anillo.parent) anillo.parent.remove(anillo); }
    addEventListener('keydown', function (e) { if (panel.style.display === 'none') return; var n = +e.key; if (n >= 1 && n <= 9 && teclas[n - 1]) { e.preventDefault(); teclas[n - 1](); } else if (e.key === 'Enter' && o.turno() && d.activeElement === d.body) { o.elegir('terminar'); } });
    var I = { tick: tick, flotar: flotar, log: log, cola: cola, objetivo: objetivo, cartelIniciativa: cartelIniciativa, menu: menu, cerrarMenu: cerrarMenu, cerrar: cerrar, etiqueta: etiqueta, quitarEtiqueta: quitarEtiqueta };
    return I;
  }

  // ---- 4. escena 3D común (1.7.0): poses, desplazamiento a pasos, reacciones y cámara que sigue las actuaciones ----
  // Lo comparten asedio.js y ruinas_combate.js, con modelos del rig UAL (Quaternius) que carga SENDA_MODELO. Cada página
  // solo dice qué grupo es el modelo de cada combatiente y cómo gira; las poses y la cámara son las mismas en todas.
  var CLIP = { correr: 'Jog_Fwd_Loop', agachadoAndar: 'Crouch_Fwd_Loop', agachado: 'Crouch_Idle_Loop', guardia: 'Sword_Idle', listo: 'Pistol_Idle_Loop',
    apuntar: 'Pistol_Aim_Neutral', arriba: 'Pistol_Aim_Up', abajo: 'Pistol_Aim_Down', disparo: 'Pistol_Shoot', recargar: 'Pistol_Reload',
    espada: 'Sword_Attack', golpe: 'Melee_Hook', rodar: 'Roll', impacto: 'Hit_Chest', fuerte: 'Hit_Knockback' };
  /** o: { modelo(c) → grupo con el modelo cargado o null; simple(c) → solo trae idle/walk; pos(c); girar(g, yaw, vel); sinGiro(g); velocidad }. */
  function animador(o) {
    var vel = o.velocidad || 1;
    function ANI(g, n) { var M = G.SENDA_MODELO; return M && g && g.userData.modelo && M.anim(g, n); }
    function arma(c) { return c.armas[c.armaActiva] || {}; }
    function simple(c) { return !!(o.simple && o.simple(c)); }
    // pose de reposo: agachado o a cubierto → Crouch_Idle; cuerpo a cuerpo → guardia; si no, arma lista
    function poseQuieto(c) { return simple(c) ? 'idle' : (c.agachado || c._cub || c._suelo || c.saltar) ? CLIP.agachado : (arma(c).tipo === 'cc' ? CLIP.guardia : CLIP.listo); }
    function volver(c, sg) { var g = o.modelo(c); if (!g) return; clearTimeout(g.userData.vuelta); g.userData.vuelta = setTimeout(function () { if (!c.muerto) ANI(g, poseQuieto(c)); }, sg * 1000 / vel); }
    function apunta(c, b) { if (!b) return CLIP.apuntar; var pa = o.pos(c), pb = o.pos(b); o.girar(o.modelo(c), Math.atan2(-(pb.x - pa.x), -(pb.z - pa.z))); // de cara al blanco
      var ang = Math.atan2(pb.y + (b.ficha.alto || 1.75) * 0.6 - (pa.y + 1.4), Math.hypot(pb.x - pa.x, pb.z - pa.z)); return ang > 0.21 ? CLIP.arriba : ang < -0.21 ? CLIP.abajo : CLIP.apuntar; }
    function animar(c, n, op) { var g = o.modelo(c); if (!g) return; clearTimeout(g.userData.vuelta);
      if (simple(c)) { ANI(g, n === 'andar' || n === 'correr' ? 'walk' : 'idle'); return; }
      if (n === 'quieto') { if (op && op.modo) c._cub = op.modo === 'cobertura'; return ANI(g, poseQuieto(c)); }
      if (n === 'andar' || n === 'correr') return ANI(g, c.agachado ? CLIP.agachadoAndar : CLIP.correr);
      if (n === 'apuntar') return ANI(g, arma(c).tipo === 'cc' ? CLIP.guardia : apunta(c, op && op.blanco)); // se levanta de la cobertura para disparar
      if (n === 'guardia') return ANI(g, CLIP.guardia);
      if (n === 'disparo') { ANI(g, CLIP.disparo); return volver(c, 0.8); }
      if (n === 'golpe') { ANI(g, /espada|vibro|katana/.test(arma(c).id || '') ? CLIP.espada : CLIP.golpe); return volver(c, 1.2); }
      if (n === 'recargar') { ANI(g, CLIP.recargar); return volver(c, 1.8); } }
    // moverse con los pasos al ritmo del avance (SENDA_MODELO.ruta): trotando, agachado con Crouch_Fwd; huir de 3 a 6 m rodando (Roll avanza 5,1 m por ciclo)
    function mover(c, a, b, op) { var g = o.modelo(c), M = G.SENDA_MODELO; if (!g || !M || !M.ruta) return null; var L = Math.hypot(b.x - a.x, b.z - a.z), y0 = g.position.y, md = op.modo;
      function yAt(x, z) { return y0 + (b.y - y0) * Math.min(1, Math.hypot(x - a.x, z - a.z) / (L || 1)); }
      if (md === 'huir' && !simple(c) && L >= 3 && L <= 6) { var t = 0, D = 1.467; o.girar(g, Math.atan2(-(b.x - a.x), -(b.z - a.z)), 14); ANI(g, CLIP.rodar);
        return { paso: function (dt) { t = Math.min(D, t + dt); var f = t / D, x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f; g.position.set(x, yAt(x, z), z); return t >= D; } }; }
      if (o.sinGiro) o.sinGiro(g);
      var R = M.ruta(g, [[a.x, a.z], [b.x, b.z]], { anim: simple(c) ? 'walk' : md === 'agachado' ? CLIP.agachadoAndar : CLIP.correr, altura: g.userData.alt,
        alFinal: simple(c) ? 'idle' : (c.agachado || md === 'cobertura') ? CLIP.agachado : poseQuieto(c), y: yAt });
      return R && R.paso ? { paso: R.paso } : null; }
    // el golpe se nota en el cuerpo: a tierra o fuerte, Knockback; si no, Hit_Chest; y vuelve a su pose
    function reaccion(c, r, golpe) { var g = o.modelo(c); if (!g || simple(c) || (golpe && golpe.muerto)) return; clearTimeout(g.userData.vuelta);
      if (golpe && golpe.suelo) { c._suelo = true; ANI(g, CLIP.fuerte); return volver(c, 1.3); }
      var fuerte = (golpe && golpe.inutiliza) || (r && r.netos >= 2); ANI(g, fuerte ? CLIP.fuerte : CLIP.impacto); volver(c, fuerte ? 1.4 : 0.8); }
    return { CLIP: CLIP, poseQuieto: poseQuieto, volver: volver, animar: animar, mover: mover, reaccion: reaccion };
  }
  /** Cámara que sigue al que actúa (detrás y a un lado, mirando a su blanco) y vuelve a tus ojos en tu actuación.
   *  o: { THREE, cam, api() → api del combate, vista() → { yaw, pitch } de la cámara libre, mirarPorDefecto, vel: { pos, mira, entra },
   *       tapaVista(ojo, P) → true si algo que no es cobertura (lonas…) se mete entre el actor y la cámara; solo para colocarla,
   *       scene → para la luz del que actúa, fovSigue → apertura del plano de seguimiento (grados; por defecto 50 o menos) }.
   *  La página fija cada fotograma la cámara en los ojos del jugador y luego llama a tick(dt): la mezcla es suave y no depende de los fps.
   *  1.8.0: el plano de seguimiento lo mueve camera-controls (yomotsu, MIT; vendor/camera-controls.module.js) sobre una cámara
   *  auxiliar: muelle críticamente amortiguado, sin tirones al empezar ni al cambiar de actor. Si no carga, la interpolación de antes.
   *  Del skill threejs-cinematic-scenes (MIT): objetivo algo más largo en el seguimiento que en primera persona y una luz principal
   *  cálida que acompaña al que actúa, con relleno frío; las dos entran y salen con la misma mezcla que la cámara. */
  function camaraSigue(o) {
    var V3 = o.THREE.Vector3, v = o.vel || {}, KP = v.pos || 1.3, KM = v.mira || 1.6, KE = v.entra || 1.2;
    var FOV0 = o.cam.fov, FOVS = Math.min(FOV0 || 50, o.fovSigue || 50);
    var CC = null, aux = null; // camera-controls sobre una cámara auxiliar, sin ratón ni teclado: solo amortigua
    if (typeof document !== 'undefined' && o.THREE.Spherical) {
      var cargar = G.CameraControls ? Promise.resolve(G.CameraControls) : import(new URL('vendor/camera-controls.module.js', AQUI || G.location.href).href).then(function (m) { return m.default; });
      cargar.then(function (Clase) { Clase.install({ THREE: o.THREE }); aux = o.cam.clone(); var c = new Clase(aux); c.smoothTime = v.suave || 1.3; /* medido (19/12): con 1,3 s, salto máximo al cambiar de actor 0,36 m/fotograma frente a 0,62 con la interpolación anterior, misma aceleración */ c.restThreshold = 0.002; CC = c; })
        .catch(function (e) { console.warn('combate: cámara sin camera-controls', e); });
    }
    var LUZ = null; // luz principal del que actúa (sin sombras: barata en móvil y Quest) y relleno frío
    if (o.scene && o.THREE.PointLight && o.luz !== false) {
      LUZ = { k: new o.THREE.PointLight(new o.THREE.Color(1, 0.93, 0.8), 0, 7, 2), f: new o.THREE.PointLight(0x8fb4ff, 0, 6, 2) };
      o.scene.add(LUZ.k); o.scene.add(LUZ.f);
    }
    var on = true; try { on = G.localStorage.getItem('senda_cam_sigue') !== '0'; } catch (e) { }
    var S = { on: on, c: null, k: 0, mira: null, fin: false, P: new V3(), L: new V3(), listo: false };
    S.enfocar = function (c) { S.c = c && !c.jugador ? c : null; S.mira = null; S.hueco = -1; };
    // Dónde ponerse: detrás y a un lado del que actúa; si una pared o una lona se mete entre la cámara y él, más cerca, al otro lado
    // o por encima. Elige cada cuarto de segundo y no cambia de hueco mientras el actual siga libre (sin saltos de un lado a otro).
    var HUECOS = [[5.5, 1.6, 2.8], [5.5, -1.6, 2.8], [4, 1.2, 2.4], [4, -1.2, 2.4], [3.6, 0.6, 5], [2.6, 0.8, 1.9], [2.6, -0.8, 1.9], [1.6, 0.4, 1.7]];
    S.hueco = -1; var revisa = 0;
    function libre(cajas, ojo, P) { for (var i = 0; i < cajas.length; i++) { var q = cajas[i]; if (q.transparente) continue; if (dentro(P, q, 0.25) || (!dentro(ojo, q) && cortaCaja(ojo, P, q))) return false; } return !(o.tapaVista && o.tapaVista(ojo, P)); }
    function sitio(A, d, sd, h) { var D = A.clone().addScaledVector(d, -h[0]).addScaledVector(sd, h[1]); D.y += h[2]; return D; }
    function puesto(cajas, c, A, d, sd, dt) {
      var ojo = { x: A.x, y: A.y + 1.5, z: A.z };
      if (S.hueco >= 0 && (revisa -= dt) > 0) return sitio(A, d, sd, HUECOS[S.hueco]);
      revisa = 0.25;
      if (S.hueco >= 0 && libre(cajas, ojo, sitio(A, d, sd, HUECOS[S.hueco]))) return sitio(A, d, sd, HUECOS[S.hueco]);
      for (var i = 0; i < HUECOS.length; i++) { var P = sitio(A, d, sd, HUECOS[i]); if (libre(cajas, ojo, P)) { S.hueco = i; return P; } }
      S.hueco = -1; // todo tapado (rincón, pasillo): sobre el hombro, cada vez más cerca; nunca dentro del muro
      for (var k = 0.8; k > 0.2; k -= 0.2) { var W = sitio(A, d, sd, [1.6 * k, 0.4 * k, 1.5 + 0.2 * k]); if (libre(cajas, ojo, W)) return W; }
      return sitio(A, d, sd, [0.25, 0, 1.6]); }
    S.alternar = function () { S.on = !S.on; try { G.localStorage.setItem('senda_cam_sigue', S.on ? '1' : '0'); } catch (e) { } return S.on; };
    S.tick = function (dt) {
      var api = o.api(), c = S.c, quiere = api && S.on && c && c.obj && c.obj.visible !== false && !S.fin ? 1 : 0;
      if (quiere) { var A = c.obj.position, M = S.mira;
        if (!M) { var r = api.combatientes.filter(function (x) { return x.bando !== c.bando && x.activo && !x.muerto; }).map(function (x) { return api.pos(x); })
            .sort(function (p, q) { return Math.hypot(p.x - A.x, p.z - A.z) - Math.hypot(q.x - A.x, q.z - A.z); })[0];
          M = r ? new V3(r.x, r.y, r.z) : (o.mirarPorDefecto || new V3(0, 0, 0)); }
        var d = new V3(M.x - A.x, 0, M.z - A.z); if (d.lengthSq() < 0.01) d.set(0, 0, -1); d.normalize(); var sd = new V3(-d.z, 0, d.x);
        var D = puesto(api.cajas || [], c, A, d, sd, dt); var Lk = A.clone().lerp(M, 0.3); Lk.y = A.y + 1 + (M.y - A.y) * 0.3;
        var salto = !S.listo || S.k < 0.02;
        if (CC) { CC.setLookAt(D.x, D.y, D.z, Lk.x, Lk.y, Lk.z, !salto); CC.normalizeRotations(); CC.update(dt); /* sin normalizar, al cruzar ±180° daba la vuelta larga (saltos de 1,7 m) */ S.P.copy(aux.position); CC.getTarget(S.L); S.listo = true; }
        else if (salto) { S.P.copy(D); S.L.copy(Lk); S.listo = true; } else { S.P.lerp(D, 1 - Math.exp(-dt * KP)); S.L.lerp(Lk, 1 - Math.exp(-dt * KM)); }
        if (LUZ) { // por delante y a un lado del actor, a la altura del pecho; el relleno, al otro lado
          LUZ.k.position.copy(A).addScaledVector(d, 1.6).addScaledVector(sd, 1.2); LUZ.k.position.y = A.y + 2.1;
          LUZ.f.position.copy(A).addScaledVector(d, -1.2).addScaledVector(sd, -1.6); LUZ.f.position.y = A.y + 1.4; } }
      S.k += (quiere - S.k) * (1 - Math.exp(-dt * KE));
      if (LUZ) { LUZ.k.intensity = 1.4 * S.k; LUZ.f.intensity = 0.5 * S.k; }
      if (!quiere && S.k < 0.01) { S.k = 0; if (o.cam.fov !== FOV0) { o.cam.fov = FOV0; o.cam.updateProjectionMatrix(); } return 0; }
      var w = o.vista(), P0 = o.cam.position.clone(), L0 = P0.clone().add(new V3(-Math.sin(w.yaw) * Math.cos(w.pitch), Math.sin(w.pitch), -Math.cos(w.yaw) * Math.cos(w.pitch)).multiplyScalar(10)), e = S.k * S.k * (3 - 2 * S.k);
      o.cam.position.lerpVectors(P0, S.P, e); o.cam.lookAt(L0.lerp(S.L, e));
      if (FOV0) { o.cam.fov = FOV0 + (FOVS - FOV0) * e; o.cam.updateProjectionMatrix(); }
      return e; };
    S.camaraControls = function () { return !!CC; };
    return S;
  }

  return {
    VERSION: VERSION, usarReglas: usarReglas,
    nucleo: { huidaDiagonal: huidaDiagonal, LOCALIZACIONES: LOCALIZACIONES, ZONA: ZONA, NOMBRE_LOC: NOMBRE_LOC, CADENCIA: CADENCIA, COBERTURA: COBERTURA, localizacion: localizacion, crearPV: crearPV, topePV: topePV, blindajeDe: blindajeDe, efectoArma: efectoArma, atrapado: atrapado, nivelPV: nivelPV, restoPV: restoPV, textoPV: textoPV, aplicarDanio: aplicarDanio, curar: curar, exitosDe: exitosDe, efectoPifia: efectoPifia, resolverAtaque: resolverAtaque, exitosNecesarios: exitosNecesarios, ordenar: ordenar, evasivo: evasivo, decidir: decidir, perfilCompleto: perfilCompleto, combatiente: combatiente },
    espacio: { caja: caja, cortaCaja: cortaCaja, tapa: tapa, cobertura: cobertura, primera: primera, canon: canon, marcarCajas: marcarCajas, generarPuestos: generarPuestos },
    escena: { CLIP: CLIP, animador: animador, camara: camaraSigue },
    iniciar: iniciar
  };
});
