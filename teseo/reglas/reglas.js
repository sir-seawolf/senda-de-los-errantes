/* reglas.js — motor de tiradas d100 de La Senda de los Errantes, sin dependencias.
 *
 * Para los recorridos (teseo/) y cualquier página: se carga con <script src="reglas.js"> y queda en
 * window.SENDA_REGLAS; en Node, require('./reglas.js'). No usa DOM, red ni librerías.
 *
 * Canon que aplica (fuente entre paréntesis):
 *  - Se tira 1d100 (00-99, el 00 cuenta como 0) y se acierta con tirada ≤ Habilidad efectiva (CAP03; QS).
 *  - Grados: acierto = ⌊(efectiva − tirada) / 10⌋ + 1; fallo = −⌈(tirada − efectiva) / 10⌉.
 *  - Crítico: 00, 01, 02 si además aciertan; suman +3, +2, +1 grados. Pifia: 97, 98, 99, siempre fallo.
 *  - Modificadores situacionales de mesa (dificultad incluida): múltiplos de 5, tope ±20 en total.
 *    Los valores fijos de equipo y los méritos no tienen tope (CLAUDE.md, decisiones canónicas).
 *  - Herido −10, Tullido −20 a todas las habilidades (CAP03, Vida y heridas). Punto Épico: +50.
 *  - Regla del 99: con arma de fuego encasquilla, CC estándar rompe, CC raro/rúnica pierde control.
 *  - Iniciativa (CAP03 y A0; decisión de Miguel, 09/12/2026): 2d10 leídos como d100, de 01 a 100 (el 00 vale 100),
 *    + habilidad de Iniciativa; se resta 100 mientras siga siendo positivo y cada valor es una actuación completa.
 * Mismo resultado que JUEGO_QS/src/rules/dice.js (interpretarTirada); tests/reglas.test.mjs lo comprueba.
 *
 * Fallo (decisión del plan de rol en recorridos, 07/12/2026): un fallo NO hace daño por defecto.
 * Cuesta tiempo, recursos o las dos cosas, según declare el punto de tirada; ver costeDelFallo().
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.SENDA_REGLAS = fabrica();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '1.1.0';

  var DIFICULTADES = { muy_facil: 20, facil: 10, normal: 0, dificil: -10, muy_dificil: -20 };
  var PENALIZADOR_HERIDA = { sano: 0, herido: -10, tullido: -20 };
  var BONO_PUNTO_EPICO = 50;
  var TOPE_SITUACIONAL = 20;
  var UNIDADES_TIEMPO = ['asaltos', 'turnos', 'minutos', 'horas', 'dias', 'semanas', 'saltos'];

  // Recursos del canon que un fallo puede consumir (fuentes: ver LEEME de la entrega / recursos.json).
  // Solo se listan los consumibles; Humanidad, Alma, Salud Mental o Deriva son estados del personaje, no
  // costes de un fallo, y no se usan por defecto.
  var RECURSOS = [
    { id: 'pc', nombre: 'Plasti-Créditos (PC)', unidad: 'PC', tipo: 'moneda', fuente: 'CAP00 Introducción, glosario; CAP03, glosario' },
    { id: 'municion', nombre: 'Munición', unidad: 'disparos', tipo: 'consumible', fuente: 'CAP03, selector de munición y fuego repartido; A0' },
    { id: 'cargador', nombre: 'Cargador', unidad: 'cargadores', tipo: 'consumible', fuente: 'CAP03 y A0, tabla de cadencia (cargador = 9 equivalentes)' },
    { id: 'componentes_basicos', nombre: 'Componentes básicos', unidad: 'lotes', tipo: 'material', fuente: 'CAP04d Taller, §2 (tornillos, cables, plásticos)' },
    { id: 'componentes_funcionales', nombre: 'Componentes funcionales', unidad: 'lotes', tipo: 'material', fuente: 'CAP04d Taller, §2 (módulos de arma, piezas de motor)' },
    { id: 'componente_raro', nombre: 'Componente raro / tecnología de los Antiguos', unidad: 'piezas', tipo: 'material', fuente: 'CAP04d Taller, §2' },
    { id: 'raciones', nombre: 'Raciones', unidad: 'persona-semana', tipo: 'consumible', fuente: 'CAP05 Exploración (200 PC por persona y semana)' },
    { id: 'helio3', nombre: 'Helio-3', unidad: 'saltos', tipo: 'combustible', fuente: 'CAP05 Exploración, combustible estándar de los motores de salto' },
    { id: 'pd', nombre: 'Puntos de Distorsión (PD)', unidad: 'PD', tipo: 'energía', fuente: 'CAP04b Escuelas (los costes de distorsión se pagan en PV o PD)' },
    { id: 'perla_blanca', nombre: 'Perla blanca', unidad: 'perlas (100 PD)', tipo: 'energía', fuente: 'CAP04b; CAP05 (combustible de pulsera: 1 perla blanca por salto)' },
    { id: 'perla_negra', nombre: 'Perla negra', unidad: 'perlas (1.000 PD)', tipo: 'energía', fuente: 'CAP04b; CAP05 (10 saltos de pulsera avanzada)' },
    { id: 'tron', nombre: 'Tron', unidad: 'unidades', tipo: 'material', fuente: 'CAP04 / CAP04b (material rúnico; no almacena PD)' },
    { id: 'tinta_runica', nombre: 'Tinta rúnica', unidad: 'usos (N1 1, N2 5, N3 25)', tipo: 'consumible', fuente: 'CAP04d Taller, §5' },
    { id: 'dosis', nombre: 'Dosis de la Farmacopea', unidad: 'dosis', tipo: 'consumible', fuente: 'Anexo Farmacopea del Mosaico' },
    { id: 'medikit', nombre: 'Medikit (orgánico o droide)', unidad: 'usos', tipo: 'consumible', fuente: 'CAP07 Bestiario (Medikit Droide: 300 PC, recupera 15 PV)' },
    { id: 'pde', nombre: 'Puntos de Estructura (PDE) de vehículo', unidad: 'PDE', tipo: 'estructura', fuente: 'CAP05 Exploración / capítulo 10, Vehículos' },
    { id: 'puntos_epicos', nombre: 'Puntos Épicos (PE)', unidad: 'PE', tipo: 'personaje', fuente: 'CAP02; QS (+50 a una tirada)' }
  ];
  var ID_RECURSOS = {};
  for (var r = 0; r < RECURSOS.length; r++) ID_RECURSOS[RECURSOS[r].id] = true;

  function error(msg) { return new Error('SENDA_REGLAS: ' + msg); }
  function entero(v, nombre) {
    if (typeof v !== 'number' || !isFinite(v) || Math.floor(v) !== v) throw error(nombre + ' debe ser un entero (recibido ' + v + ')');
    return v;
  }

  /** Generador con semilla (mulberry32): mismas tiradas en cada ejecución, para pruebas y recorridos reproducibles. */
  function rngConSemilla(semilla) {
    var a = (semilla >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** 1d100 → 0..99 (el 00 se representa como 0). */
  function d100(rng) {
    var x = (rng || Math.random)();
    if (!(x >= 0 && x < 1)) throw error('el generador debe devolver un número en [0, 1)');
    return Math.floor(x * 100);
  }

  /**
   * Habilidad efectiva y su desglose.
   * opciones: { habilidad, dificultad = 'normal' | número, situacionales = [{origen, valor}],
   *             fijos = [{origen, valor}], herida = 'sano'|'herido'|'tullido', puntoEpico = false }
   * Dificultad + situacionales son los modificadores de mesa: múltiplos de 5 y, sumados, con tope ±20.
   * `fijos` (equipo, méritos, implantes) no tienen tope. Herida y Punto Épico se aplican aparte.
   */
  function habilidadEfectiva(opciones) {
    var o = opciones || {};
    var base = entero(o.habilidad, 'habilidad');
    var dif = o.dificultad === undefined ? 'normal' : o.dificultad;
    var valorDif = typeof dif === 'string' ? DIFICULTADES[dif] : dif;
    if (valorDif === undefined) throw error('dificultad desconocida: ' + dif + ' (usa ' + Object.keys(DIFICULTADES).join(', ') + ' o un número)');
    entero(valorDif, 'dificultad');
    var avisos = [];
    var situacional = valorDif;
    var lista = o.situacionales || [];
    for (var i = 0; i < lista.length; i++) situacional += entero(lista[i].valor, 'situacional "' + (lista[i].origen || i) + '"');
    if (situacional % 5 !== 0) throw error('los modificadores de mesa van en múltiplos de 5 (suman ' + situacional + ')');
    var situacionalAplicado = Math.max(-TOPE_SITUACIONAL, Math.min(TOPE_SITUACIONAL, situacional));
    if (situacionalAplicado !== situacional) avisos.push('modificadores de mesa ' + situacional + ' recortados a ' + situacionalAplicado + ' (tope ±20)');
    var fijos = 0, lf = o.fijos || [];
    for (var j = 0; j < lf.length; j++) fijos += entero(lf[j].valor, 'fijo "' + (lf[j].origen || j) + '"');
    var herida = o.herida || 'sano';
    if (!(herida in PENALIZADOR_HERIDA)) throw error('herida desconocida: ' + herida + ' (sano, herido o tullido)');
    var pe = o.puntoEpico ? BONO_PUNTO_EPICO : 0;
    var efectiva = base + situacionalAplicado + fijos + PENALIZADOR_HERIDA[herida] + pe;
    return {
      efectiva: efectiva,
      desglose: { habilidad: base, mesa: situacionalAplicado, fijos: fijos, herida: PENALIZADOR_HERIDA[herida], puntoEpico: pe },
      avisos: avisos
    };
  }

  /**
   * Interpreta un d100 YA tirado contra una Habilidad efectiva (no tira nada). Igual que interpretarTirada()
   * de JUEGO_QS/src/rules/dice.js. `resultado`: 'critico' | 'exito' | 'fallo' | 'pifia'.
   */
  function interpretar(tirada, efectiva) {
    entero(tirada, 'tirada');
    if (tirada < 0 || tirada > 99) throw error('la tirada va de 0 (00) a 99');
    entero(efectiva, 'efectiva');
    var pifia = tirada >= 97;
    var criticoPorNumero = tirada <= 2;
    var exito = false, grados, critico = false;
    if (pifia) {
      grados = tirada > efectiva ? -Math.ceil((tirada - efectiva) / 10) : (tirada === 99 ? -3 : tirada === 98 ? -2 : -1);
    } else if (tirada <= efectiva) {
      exito = true;
      grados = Math.floor((efectiva - tirada) / 10) + 1;
      if (criticoPorNumero) { critico = true; grados += tirada === 0 ? 3 : tirada === 1 ? 2 : 1; }
    } else {
      grados = -Math.ceil((tirada - efectiva) / 10);
    }
    return {
      tirada: tirada,
      tiradaTexto: (tirada < 10 ? '0' : '') + tirada,
      efectiva: efectiva,
      exito: exito,
      grados: grados,
      critico: critico,
      pifia: pifia,
      resultado: critico ? 'critico' : exito ? 'exito' : pifia ? 'pifia' : 'fallo',
      reglaDel99: tirada === 99
    };
  }

  /**
   * Qué cuesta un fallo. NO hace daño por defecto: cuesta tiempo, recursos o ambos.
   * fallo (lo declara el punto de tirada; todo opcional):
   *   { modo: 'tiempo' | 'recursos' | 'ambos'   (por defecto 'tiempo'),
   *     tiempo: { cantidad, unidad }            (por grado de fallo; por defecto 10 minutos),
   *     recursos: [{ recurso, cantidad }]       (por grado de fallo; ids de RECURSOS),
   *     dano: número                            (solo si el punto lo declara expresamente; si no, 0),
   *     escalar: true                           (false = coste fijo, sin multiplicar por grados) }
   * El coste se multiplica por los grados de fallo (mínimo 1) y se dobla en pifia, que además marca
   * `complicacion: true` para que la escena añada un giro. Un acierto (o crítico) no cuesta nada: devuelve null.
   */
  function costeDelFallo(resultado, fallo) {
    if (!resultado || resultado.exito) return null;
    var f = fallo || {};
    var modo = f.modo || 'tiempo';
    if (modo !== 'tiempo' && modo !== 'recursos' && modo !== 'ambos') throw error('modo de fallo desconocido: ' + modo);
    var gradosFallo = Math.max(1, -resultado.grados);
    var factor = (f.escalar === false ? 1 : gradosFallo) * (resultado.pifia ? 2 : 1);
    var tiempo = null;
    if (modo !== 'recursos') {
      var t = f.tiempo || { cantidad: 10, unidad: 'minutos' };
      entero(t.cantidad, 'tiempo.cantidad');
      if (UNIDADES_TIEMPO.indexOf(t.unidad) < 0) throw error('unidad de tiempo desconocida: ' + t.unidad + ' (' + UNIDADES_TIEMPO.join(', ') + ')');
      tiempo = { cantidad: t.cantidad * factor, unidad: t.unidad };
    }
    var recursos = [];
    if (modo !== 'tiempo') {
      var lr = f.recursos || [];
      if (!lr.length) throw error('modo "' + modo + '" sin recursos declarados');
      for (var i = 0; i < lr.length; i++) {
        if (!ID_RECURSOS[lr[i].recurso]) throw error('recurso fuera del canon: ' + lr[i].recurso);
        recursos.push({ recurso: lr[i].recurso, cantidad: entero(lr[i].cantidad, 'cantidad de ' + lr[i].recurso) * factor });
      }
    }
    return {
      modo: modo,
      gradosFallo: gradosFallo,
      tiempo: tiempo,
      recursos: recursos,
      dano: typeof f.dano === 'number' ? f.dano : 0,
      complicacion: resultado.pifia
    };
  }

  /**
   * Tirada completa: habilidad efectiva + d100 + interpretación + coste si falla.
   * opciones: las de habilidadEfectiva(), más `fallo` (ver costeDelFallo) y `rng` (por defecto Math.random).
   */
  function tirar(opciones) {
    var o = opciones || {};
    var h = habilidadEfectiva(o);
    var res = interpretar(d100(o.rng), h.efectiva);
    res.desglose = h.desglose;
    res.avisos = h.avisos;
    res.coste = costeDelFallo(res, o.fallo);
    return res;
  }

  /**
   * Iniciativa (CAP03, A0): 2d10 leídos como d100 → 01..100 (el 00 vale 100), más la habilidad de Iniciativa.
   * Devuelve las posiciones de actuación: el total y lo que queda restando 100 mientras sea positivo.
   * No hay límite de actuaciones y no se vuelve a tirar en todo el combate.
   * → { decenas, unidades, d100, tiradaTexto, iniciativa, total, actuaciones: [total, total−100, …] }
   */
  function iniciativa(valorIniciativa, rng) {
    var ini = entero(valorIniciativa === undefined ? 0 : valorIniciativa, 'iniciativa');
    var dec = Math.floor((rng || Math.random)() * 10), uni = Math.floor((rng || Math.random)() * 10);
    var crudo = dec * 10 + uni, valor = crudo === 0 ? 100 : crudo;
    var total = valor + ini, actuaciones = [];
    for (var resto = total; resto > 0; resto -= 100) actuaciones.push(resto);
    return { decenas: dec, unidades: uni, d100: valor, tiradaTexto: crudo === 0 ? '00 (100)' : (crudo < 10 ? '0' + crudo : String(crudo)),
      iniciativa: ini, total: total, actuaciones: actuaciones };
  }

  return {
    VERSION: VERSION,
    DIFICULTADES: DIFICULTADES,
    PENALIZADOR_HERIDA: PENALIZADOR_HERIDA,
    BONO_PUNTO_EPICO: BONO_PUNTO_EPICO,
    TOPE_SITUACIONAL: TOPE_SITUACIONAL,
    UNIDADES_TIEMPO: UNIDADES_TIEMPO,
    RECURSOS: RECURSOS,
    rngConSemilla: rngConSemilla,
    d100: d100,
    habilidadEfectiva: habilidadEfectiva,
    interpretar: interpretar,
    costeDelFallo: costeDelFallo,
    tirar: tirar,
    iniciativa: iniciativa
  };
});
