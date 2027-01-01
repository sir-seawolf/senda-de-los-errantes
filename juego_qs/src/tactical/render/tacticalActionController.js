// Controlador de acciones tácticas -- extraído de TacticalScene.js
// (Production Integration Phase 6, docs/TACTICAL_PRODUCTION_PHASE6_AUDIT.md
// §5) para que la interfaz DOM responsive (6B) y el futuro renderer
// oblicuo (6C) puedan invocar EXACTAMENTE la misma lógica de acciones
// que hoy vive dentro de TacticalScene, sin duplicar ni una línea de
// reglas. Cero cambios de comportamiento respecto al código que
// sustituye -- misma secuencia de validateIntent()/applyResourceCost()/
// resolveIntent(), mismos mensajes de log, mismas condiciones de
// rechazo. Puramente JS, sin Phaser, sin DOM -- testeable en Node.
//
// PRINCIPIO (Phase 6, "Autoridad y alcance"): este archivo NO decide
// presentación (FX, sprites, HUD) -- solo ejecuta el intent contra el
// Rules Engine real y notifica el resultado vía callbacks. El caller
// (TacticalScene hoy, la UI DOM y el futuro renderer oblicuo mañana)
// decide qué pintar.
import {
  createActivation, movementRemaining, applyResourceCost,
  validateIntent, resolveIntent, avanzarProgreso, costeAccionesPorTamano, cambiarArma,
  resolverEsquivaTotal, resolverMovimientoEvasivo, penalizadorPorNivel, nivelHeridaDe,
  COSTO_MUNICION, modificadorCadencia,
  resolverConsecuenciaPifiaAtaque, estadoArmaInicial, resolveMultiAttack,
  penalizadorOscuridad, cadenciaPorProyectilesRepartidos, penalizadorSeparacionObjetivos, valorCoberturaSpatial
} from "../bridge/qsRulesBridge.js";
import { toQsActor, toQsAttackIntent, efectoRunasActor, blindajeZonasDe, iluminadoPorRuna, armaActivaDe, municionArmaActivaDe } from "../bridge/qsDataAdapter.js";
import { puntoAlcanzable } from "../spatial/terrainZones.js";
import { evaluarProgreso } from "../../rules/progression.js";
import { TALLER } from "../../rules/reglasComun.js";
import { ALCANCE_REGISTRO } from "./tacticalActionCatalog.js";
import { actualizarCargaActor } from "../bridge/playerCharacterAdapter.js";

/**
 * @param {object} opts
 * @param {object} opts.session - TacticalSession real
 * @param {object} opts.adapter - SpatialCombatAdapter real
 * @param {() => number} [opts.rng] - inyectable para tests/Playwright
 * @param {{log?:Function, onAtaqueResuelto?:Function, onRechazo?:Function, onEstadoCambiado?:Function}} [opts.callbacks]
 */
// Separación mínima entre dos actores vivos (encargo de cierre
// vertical, 2026-08-22 -- Hallazgo 6 del playtest real: cruzarse o
// disputar la posición del perseguidor dejaba a dos actores exactamente
// en la misma casilla, y el actor dibujado encima ocultaba por completo
// al otro -- reproducido: mover al PJ sobre un enemigo lo deja
// invisible, tapado bajo el sprite enemigo, sin forma de saber dónde
// está). No existía ningún concepto de ocupación en el core -- se
// añade aquí, en el controlador compartido (mismo código para el
// renderer cenital y el oblicuo, cero duplicación). No es una física
// real: es la garantía mínima "dos actores no pueden ocupar la misma
// posición" que pide el encargo, expresada como el mismo tipo de
// recorte que ya aplica `movementRemaining` -- moverse HACIA un actor
// ocupado se detiene justo antes de tocarlo, nunca lo atraviesa ni lo
// pisa. 0.6m ~ hombro con hombro, coherente con humanos adultos en el
// mismo espacio de combate (menor que coverRadiusMeters=2.2, que es
// cobertura, no ocupación física).
const SEPARACION_MINIMA_METROS = 0.6;

// Recorta `distanciaMax` (a lo largo del rayo origen->destino) para que
// el punto de llegada nunca quede a menos de SEPARACION_MINIMA_METROS
// de otro actor vivo. Geometría estándar rayo-círculo: para cada actor
// bloqueante se calcula el punto de entrada a su círculo de exclusión
// (si el rayo llega a cruzarlo) y se conserva el más restrictivo.
function distanciaClampeadaPorOcupacion(origenX, origenY, dx, dy, distanciaMax, actoresOcupando) {
  if (distanciaMax <= 0) return distanciaMax;
  let limite = distanciaMax;
  for (const c of actoresOcupando) {
    const ocX = c.x - origenX, ocY = c.y - origenY;
    const tc = ocX * dx + ocY * dy; // proyección sobre el rayo (dx,dy ya unitario)
    if (tc <= 0) continue; // el actor queda detrás del movimiento, no bloquea
    const distPerpCuadrado = (ocX * ocX + ocY * ocY) - tc * tc;
    const rCuadrado = SEPARACION_MINIMA_METROS * SEPARACION_MINIMA_METROS;
    if (distPerpCuadrado >= rCuadrado) continue; // el rayo pasa lejos, no entra en la zona de exclusión
    const medioAcorde = Math.sqrt(Math.max(0, rCuadrado - distPerpCuadrado));
    const tEntrada = tc - medioAcorde;
    if (tEntrada < limite) limite = Math.max(0, tEntrada);
  }
  return limite;
}

export function crearControladorAcciones({ session, adapter, rng = Math.random, callbacks = {}, cadenciaData = {}, terrainZones = [], terrainConfig = {}, cargaDe = null, iluminacion = null, pagarRuna = null }) {
  const s = session;
  const log = callbacks.log ?? (() => {});
  const onAtaqueResuelto = callbacks.onAtaqueResuelto ?? (() => {});
  const onRechazo = callbacks.onRechazo ?? (() => {});
  const onEstadoCambiado = callbacks.onEstadoCambiado ?? (() => {});

  // A oscuras: -30 para los dos bandos, salvo con visor nocturno en el arma con que se dispara o si al blanco le da la luz de una runa.
  const oscuridadDe = (actor, cc, targetId) => penalizadorOscuridad({ iluminacion, iluminado: !!iluminacion && iluminadoPorRuna(s, adapter, targetId), conEquipo: !cc && armaActivaDe(actor)?.nocturno });

  // Heridas: -10 herido, -20 tullido a todas las habilidades (CAP03), salvo Aguante encendida. Los enemigos del QS no tienen niveles.
  const heridaDe = actor => penalizadorPorNivel(nivelHeridaDe(actor), efectoRunasActor(actor, "puesto", s.round).aguante);

  // Ímpetu: el daño de más es del primer impacto del asalto. Se gasta al acertar.
  function sumarImpetu(actor, uso, result) {
    const extra = result.impacto ? efectoRunasActor(actor, uso, s.round).primerImpacto : 0;
    if (extra) actor.impetuAsalto = s.round;
    return extra * (result.exitosNetos ?? 0);
  }

  function estadoArmaDe(actor, cc = false) {
    actor.armaEstado ||= {};
    const clave = cc ? "cc" : (actor.armaActiva ?? "primaria");
    actor.armaEstado[clave] ||= estadoArmaInicial();
    return { clave, estado: actor.armaEstado[clave] };
  }

  function moverA(xMetros, yMetros) {
    const actorId = s.currentActorId;
    let activation = s.activations.get(actorId);
    const validacion = validateIntent(toQsActor(s.configDe(actorId)), { type: "MOVE" }, activation);
    if (!validacion.valid) { log(`MOVE rechazado: ${validacion.reasons.join(", ")}`); return { ok: false, reasons: validacion.reasons }; }

    const pos = adapter.posicionDe(actorId);
    const distanciaSolicitada = Math.hypot(xMetros - pos.x, yMetros - pos.y);
    const restante = movementRemaining(activation);
    const alcance = puntoAlcanzable(pos, { x: xMetros, y: yMetros }, restante, terrainZones, terrainConfig);
    let distanciaReal = Math.hypot(alcance.x - pos.x, alcance.y - pos.y);

    if (distanciaReal > 0 && distanciaSolicitada > 0) {
      const dx = (xMetros - pos.x) / distanciaSolicitada, dy = (yMetros - pos.y) / distanciaSolicitada;
      const otrosVivos = [...s.vivos(s.party), ...s.vivos(s.enemies)].filter(a => a.id !== actorId);
      const posicionesOcupadas = otrosVivos.map(a => s.positions[a.id]);
      distanciaReal = distanciaClampeadaPorOcupacion(pos.x, pos.y, dx, dy, distanciaReal, posicionesOcupadas);
    }
    if (distanciaReal <= 0) {
      const motivo = distanciaSolicitada > 0 && Math.min(distanciaSolicitada, restante) > 0 ? "POSITION_OCCUPIED" : "NO_MOVEMENT_REMAINING";
      log(`${actorId}: ${motivo === "POSITION_OCCUPIED" ? "posición ocupada por otro actor." : "sin movimiento restante."}`);
      return { ok: false, reasons: [motivo] };
    }

    const t = distanciaSolicitada > 0 ? distanciaReal / distanciaSolicitada : 0;
    const nuevoX = pos.x + (xMetros - pos.x) * t, nuevoY = pos.y + (yMetros - pos.y) * t;
    const costeMovimiento = puntoAlcanzable(pos, { x: nuevoX, y: nuevoY }, Number.POSITIVE_INFINITY, terrainZones, terrainConfig).coste;

    ({ activation } = applyResourceCost(activation, { type: "MOVE", distance: costeMovimiento }));
    s.activations.set(actorId, activation);
    adapter.moverActor(actorId, nuevoX, nuevoY);
    s.moverActor(actorId, nuevoX, nuevoY);
    log(`${actorId}: MOVE ${distanciaReal.toFixed(1)}m (coste ${costeMovimiento.toFixed(1)}m) -> movementRemaining=${movementRemaining(activation).toFixed(1)}m.`);
    onEstadoCambiado();
    return { ok: true, x: nuevoX, y: nuevoY, distance: distanciaReal, movementCost: costeMovimiento };
  }

  function atacar(targetId, { cc = false, modoFuego = "tiroATiro", apuntando = false, tiroCertero = false, localizacionElegida } = {}) {
    const actorId = s.currentActorId;
    const atacanteConfig = s.configDe(actorId), objetivoConfig = s.configDe(targetId);
    if ((!cc && armaActivaDe(atacanteConfig).noDisponible) || (cc && atacanteConfig.armaCC?.noDisponible)) {
      const reasons = [cc ? "NO_MELEE_WEAPON" : "NO_RANGED_WEAPON"];
      onRechazo({ attacker: actorId, target: targetId, reasons });
      return { ok: false, reasons };
    }
    let activation = s.activations.get(actorId);
    const qsActor = toQsActor(atacanteConfig);
    const spatialContext = cc ? null : adapter.getCover(actorId, targetId);
    const modoReal = cc ? "tiroATiro" : modoFuego;
    const cadenciaBonus = cc ? 0 : modificadorCadencia(modoReal, cadenciaData);
    const intentBase = toQsAttackIntent(atacanteConfig, objetivoConfig, { cc, modoFuego: modoReal, cadenciaBonus, asalto: s.round });
    intentBase.dificultad = oscuridadDe(atacanteConfig, cc, targetId) + heridaDe(atacanteConfig);
    if (!cc && apuntando) {
      intentBase.apuntando = true;
      intentBase.tiroCertero = tiroCertero;
      intentBase.localizacionElegida = localizacionElegida;
      const metros = adapter.getDistance?.(actorId, targetId);
      intentBase.tieneSistemaPunteria = TALLER.puedeApuntar(armaActivaDe(atacanteConfig), metros);
      intentBase.exitosPunteria = TALLER.exitosAlApuntar(armaActivaDe(atacanteConfig), metros);
      intentBase.distanciaMediaActor = atacanteConfig.habilidadDisparoId === "Distancia Media" ? atacanteConfig.habilidadDisparo : 0;
    }
    const armaRuntime = estadoArmaDe(atacanteConfig, cc);
    intentBase.armaJammed = armaRuntime.estado.jammed;
    intentBase.armaBroken = armaRuntime.estado.broken;
    if (cc && objetivoConfig.exitosDefensaPendiente) intentBase.exitosDefensa = objetivoConfig.exitosDefensaPendiente;

    const validacion = validateIntent(qsActor, intentBase, activation, spatialContext);
    if (!validacion.valid) {
      log(`ATTACK${cc ? " (CC)" : ""} rechazado (${actorId} -> ${targetId}): ${validacion.reasons.join(", ")}.`);
      onRechazo({ attacker: actorId, target: targetId, reasons: validacion.reasons });
      return { ok: false, reasons: validacion.reasons };
    }

    ({ activation } = applyResourceCost(activation, intentBase));
    s.activations.set(actorId, activation);
    if (!cc) municionArmaActivaDe(atacanteConfig).cargador -= COSTO_MUNICION[intentBase.type];

    const { result, events } = resolveIntent(qsActor, { id: targetId }, intentBase, { rng }, spatialContext);

    let consecuenciaPifia = null;
    if (result.esPifia) {
      const resuelta = resolverConsecuenciaPifiaAtaque({
        tirada: result.tirada, cc, estadoArma: armaRuntime.estado,
        materialArma: cc ? atacanteConfig.armaCC?.material : armaActivaDe(atacanteConfig)?.material
      });
      atacanteConfig.armaEstado[armaRuntime.clave] = resuelta.estadoArma;
      consecuenciaPifia = resuelta.consecuencia;
      events.push({ type: "WEAPON_FUMBLE_APPLIED", actorId, consecuencia: consecuenciaPifia });
    }

    let progreso = null;
    if (s.esParty(actorId)) {
      const skillId = cc ? atacanteConfig.habilidadCCId : atacanteConfig.habilidadDisparoId;
      const evaluado = skillId ? evaluarProgreso(result) : null;
      if (evaluado) {
        const campo = cc ? "habilidadCC" : "habilidadDisparo";
        const anterior = atacanteConfig[campo];
        atacanteConfig[campo] += evaluado.incremento;
        progreso = { actorId, skillId, anterior, nuevo: atacanteConfig[campo], tirada: result.tirada, esCritico: result.esCritico, esPifia: result.esPifia, ...evaluado };
        s.progresion ||= [];
        s.progresion.push(progreso);
        events.push({ type: "SKILL_PROGRESSED", ...progreso });
      }
    }

    let danioFinal = result.danioFinal, impacto = result.impacto;
    if (cc && objetivoConfig.esquivaTotalActiva) {
      danioFinal = 0; impacto = false;
      objetivoConfig.esquivaTotalActiva = false;
      events.push({ type: "DODGE_TOTAL_CANCELLED_DAMAGE", targetId });
    }
    if (cc && objetivoConfig.exitosDefensaPendiente) objetivoConfig.exitosDefensaPendiente = 0;

    if (impacto) sumarImpetu(atacanteConfig, cc ? "cc" : "distancia", result); // el daño ya iba en el intent: aquí solo se gasta
    let downOcurrido = false;
    if (impacto) downOcurrido = s.aplicarDanioLocal(targetId, danioFinal);

    const detalle = {
      attacker: actorId, target: targetId, rechazado: false,
      tirada: result.tiradaTexto, exito: result.exito, esCritico: result.esCritico, esPifia: result.esPifia,
      impacto, danioFinal, localizacion: result.localizacion, blindajeRunico: result.blindajeRunico ?? 0, downOcurrido, cobertura: spatialContext?.level ?? null,
      modoFuego: modoReal, municionConsumida: cc ? 0 : COSTO_MUNICION[intentBase.type],
      apuntando, tiroCertero, localizacionElegida: apuntando ? localizacionElegida : null,
      consecuenciaPifia,
      progreso
    };
    if (detalle.blindajeRunico) log(`La runa de Resistencia de ${objetivoConfig.nombre ?? targetId} se enciende en ${result.localizacion.toLowerCase()}: blindaje +${detalle.blindajeRunico}.`);
    log(`ATTACK${cc ? " CC" : ""} (${actorId} -> ${targetId}${spatialContext ? `, cobertura=${spatialContext.level}` : ""}): tirada=${result.tiradaTexto} ${result.exito ? "éxito" : "fallo"}${result.esCritico ? " CRIT" : ""}${result.esPifia ? " PIFIA" : ""} · ${impacto ? `impacto en ${result.localizacion}, daño=${danioFinal}${downOcurrido ? " -- ¡ABAJO!" : ""}` : "sin impacto"}. Eventos: ${events.map(e => e.type).join(", ")}.`);
    onAtaqueResuelto(detalle);
    onEstadoCambiado();
    const terminado = s.comprobarFinDeCombate();
    return { ok: true, ...detalle, terminado };
  }

  // Ataque múltiple CC canónico (CAP03:1044-1051). La interfaz ofrece
  // inicialmente dos golpes equilibrados contra el objetivo seleccionado,
  // pero esta API acepta objetivos y repartos explícitos para que otros
  // módulos/renderers puedan construir decisiones más ricas sin tocar reglas.
  function ataqueMultipleCC(targetIds, allocations = null) {
    const actorId = s.currentActorId;
    const atacanteConfig = s.configDe(actorId);
    const objetivos = Array.isArray(targetIds) ? targetIds : [targetIds, targetIds];
    if (atacanteConfig.armaCC?.noDisponible) {
      const reasons = ["NO_MELEE_WEAPON"];
      onRechazo({ attacker: actorId, targets: objetivos, reasons });
      return { ok: false, reasons };
    }

    const habilidadTotal = atacanteConfig.habilidadCC ?? 0;
    const reparto = allocations ?? [Math.ceil(habilidadTotal / 2), Math.floor(habilidadTotal / 2)];
    const attacks = objetivos.map((targetId, i) => ({ targetId, skillAllocation: reparto[i] }));
    const intent = { type: "MULTI_ATTACK", habilidadTotal, attacks };
    let activation = s.activations.get(actorId);
    const validacion = validateIntent(toQsActor(atacanteConfig), intent, activation);
    if (!validacion.valid) {
      onRechazo({ attacker: actorId, targets: objetivos, reasons: validacion.reasons });
      return { ok: false, reasons: validacion.reasons };
    }

    const armaRuntime = estadoArmaDe(atacanteConfig, true);
    if (armaRuntime.estado.broken) {
      const reasons = ["WEAPON_BROKEN"];
      onRechazo({ attacker: actorId, targets: objetivos, reasons });
      return { ok: false, reasons };
    }

    const parts = objetivos.map((targetId, i) => {
      const objetivo = s.configDe(targetId);
      return {
        targetId,
        habilidadAsignada: reparto[i],
        dificultad: oscuridadDe(atacanteConfig, true, targetId) + heridaDe(atacanteConfig),
        penetracion: efectoRunasActor(atacanteConfig, "cc", s.round).penetracion,
        blindajeObjetivo: objetivo.blindaje, blindajeZonas: blindajeZonasDe(objetivo, s.round),
        danioBase: atacanteConfig.armaCC.danioBase,
        exitosDefensa: objetivo.exitosDefensaPendiente ?? 0
      };
    });
    ({ activation } = applyResourceCost(activation, intent));
    s.activations.set(actorId, activation);
    const { results, events } = resolveMultiAttack(toQsActor(atacanteConfig), parts, { rng });

    const detalles = results.map(result => {
      const objetivo = s.configDe(result.targetId);
      let impacto = result.impacto;
      let danioFinal = result.danioFinal;
      if (objetivo.esquivaTotalActiva) {
        impacto = false;
        danioFinal = 0;
        objetivo.esquivaTotalActiva = false;
      }
      if (objetivo.exitosDefensaPendiente) objetivo.exitosDefensaPendiente = 0;
      if (impacto) danioFinal += sumarImpetu(atacanteConfig, "cc", result);
      const downOcurrido = impacto ? s.aplicarDanioLocal(result.targetId, danioFinal) : false;

      let consecuenciaPifia = null;
      if (result.esPifia) {
        const resuelta = resolverConsecuenciaPifiaAtaque({
          tirada: result.tirada, cc: true, estadoArma: atacanteConfig.armaEstado[armaRuntime.clave],
          materialArma: atacanteConfig.armaCC?.material
        });
        atacanteConfig.armaEstado[armaRuntime.clave] = resuelta.estadoArma;
        consecuenciaPifia = resuelta.consecuencia;
      }

      let progreso = null;
      if (s.esParty(actorId) && atacanteConfig.habilidadCCId) {
        const evaluado = evaluarProgreso(result);
        if (evaluado) {
          const anterior = atacanteConfig.habilidadCC;
          atacanteConfig.habilidadCC += evaluado.incremento;
          progreso = { actorId, skillId: atacanteConfig.habilidadCCId, anterior, nuevo: atacanteConfig.habilidadCC, tirada: result.tirada, esCritico: result.esCritico, esPifia: result.esPifia, ...evaluado };
          s.progresion ||= [];
          s.progresion.push(progreso);
        }
      }
      const detalle = { attacker: actorId, target: result.targetId, tirada: result.tiradaTexto, exito: result.exito, esCritico: result.esCritico, esPifia: result.esPifia, impacto, danioFinal, localizacion: result.localizacion, blindajeRunico: result.blindajeRunico ?? 0, downOcurrido, consecuenciaPifia, progreso };
      onAtaqueResuelto(detalle);
      return detalle;
    });

    log(`MULTI_ATTACK CC (${actorId}): ${detalles.map(d => `${d.target} ${d.impacto ? `${d.danioFinal} daño` : "sin impacto"}`).join(" · ")}. Eventos: ${events.map(e => e.type).join(", ")}.`);
    onEstadoCambiado();
    const terminado = s.comprobarFinDeCombate();
    return { ok: true, resultados: detalles, reparto, terminado };
  }

  // Fuego repartido canónico (CAP03:1067-1137). La API admite cualquier
  // reparto válido; la UI inicial elige dos objetivos, divide la habilidad
  // de forma equilibrada y asigna un proyectil a cada uno.
  function fuegoRepartido(targetIds, allocations = null, proyectiles = null) {
    const actorId = s.currentActorId;
    const atacanteConfig = s.configDe(actorId);
    const objetivos = [...new Set(Array.isArray(targetIds) ? targetIds : [targetIds])];
    if (objetivos.length < 2) return { ok: false, reasons: ["SPREAD_FIRE_NEEDS_MULTIPLE_TARGETS"] };
    if (armaActivaDe(atacanteConfig).noDisponible) return { ok: false, reasons: ["NO_RANGED_WEAPON"] };

    const armaRuntime = estadoArmaDe(atacanteConfig, false);
    if (armaRuntime.estado.broken) return { ok: false, reasons: ["WEAPON_BROKEN"] };
    if (armaRuntime.estado.jammed) return { ok: false, reasons: ["WEAPON_JAMMED"] };

    const distanciaMedia = atacanteConfig.habilidadDisparoId === "Distancia Media" ? atacanteConfig.habilidadDisparo : 0;
    const reparto = allocations ?? objetivos.map((_, i) => Math.floor(distanciaMedia / objetivos.length) + (i < distanciaMedia % objetivos.length ? 1 : 0));
    const balas = proyectiles ?? objetivos.map(() => 1);
    const targets = objetivos.map((targetId, i) => ({ targetId, skillAllocation: reparto[i], proyectiles: balas[i] }));
    const intent = { type: "SPREAD_FIRE", distanciaMedia, targets };
    let activation = s.activations.get(actorId);
    const contexts = objetivos.map(targetId => adapter.getCover(actorId, targetId));
    if (contexts.some(context => context.canAttack === false)) {
      const reasons = ["TARGET_FULLY_COVERED"];
      onRechazo({ attacker: actorId, targets: objetivos, reasons });
      return { ok: false, reasons };
    }
    const validacion = validateIntent(toQsActor(atacanteConfig), intent, activation);
    if (!validacion.valid) {
      onRechazo({ attacker: actorId, targets: objetivos, reasons: validacion.reasons });
      return { ok: false, reasons: validacion.reasons };
    }

    const arma = armaActivaDe(atacanteConfig);
    const principalId = objetivos[0];
    const parts = objetivos.map((targetId, i) => ({
      targetId,
      habilidadAsignada: reparto[i],
      dificultad: (i === 0 ? 0 : penalizadorSeparacionObjetivos(adapter.getDistance(principalId, targetId))) + oscuridadDe(atacanteConfig, false, targetId) + heridaDe(atacanteConfig),
      penetracion: (arma.penetracion ?? 0) + (municionArmaActivaDe(atacanteConfig)?.pen ?? 0) + efectoRunasActor(atacanteConfig, "distancia", s.round).penetracion,
      blindajeObjetivo: s.configDe(targetId).blindaje, blindajeZonas: blindajeZonasDe(s.configDe(targetId), s.round),
      coberturaObjetivo: valorCoberturaSpatial(contexts[i]),
      cadenciaBonus: cadenciaPorProyectilesRepartidos(balas[i]),
      danioBase: arma.danioBase
    }));
    ({ activation } = applyResourceCost(activation, intent));
    s.activations.set(actorId, activation);
    const municionConsumida = balas.reduce((total, n) => total + n, 0);
    municionArmaActivaDe(atacanteConfig).cargador -= municionConsumida;
    const { results, events } = resolveMultiAttack(toQsActor(atacanteConfig), parts, { rng });

    const detalles = results.map((result, i) => {
      result.danioFinal += sumarImpetu(atacanteConfig, "distancia", result);
      const downOcurrido = result.impacto ? s.aplicarDanioLocal(result.targetId, result.danioFinal) : false;
      let consecuenciaPifia = null;
      if (result.esPifia) {
        const resuelta = resolverConsecuenciaPifiaAtaque({
          tirada: result.tirada, cc: false, estadoArma: atacanteConfig.armaEstado[armaRuntime.clave], materialArma: arma.material
        });
        atacanteConfig.armaEstado[armaRuntime.clave] = resuelta.estadoArma;
        consecuenciaPifia = resuelta.consecuencia;
      }
      let progreso = null;
      if (s.esParty(actorId) && atacanteConfig.habilidadDisparoId) {
        const evaluado = evaluarProgreso(result);
        if (evaluado) {
          const anterior = atacanteConfig.habilidadDisparo;
          atacanteConfig.habilidadDisparo += evaluado.incremento;
          progreso = { actorId, skillId: atacanteConfig.habilidadDisparoId, anterior, nuevo: atacanteConfig.habilidadDisparo, tirada: result.tirada, esCritico: result.esCritico, esPifia: result.esPifia, ...evaluado };
          s.progresion ||= [];
          s.progresion.push(progreso);
        }
      }
      const detalle = {
        attacker: actorId, target: result.targetId, tirada: result.tiradaTexto, exito: result.exito,
        esCritico: result.esCritico, esPifia: result.esPifia, impacto: result.impacto,
        danioFinal: result.danioFinal, localizacion: result.localizacion, blindajeRunico: result.blindajeRunico ?? 0, downOcurrido,
        cobertura: contexts[i].level, proyectiles: balas[i], consecuenciaPifia, progreso
      };
      onAtaqueResuelto(detalle);
      return detalle;
    });
    log(`SPREAD_FIRE (${actorId}): ${detalles.map(d => `${d.target} ${d.impacto ? `${d.danioFinal} daño` : "sin impacto"}`).join(" · ")}. Eventos: ${events.map(e => e.type).join(", ")}.`);
    onEstadoCambiado();
    const terminado = s.comprobarFinDeCombate();
    return { ok: true, resultados: detalles, reparto, proyectiles: balas, municionConsumida, terminado };
  }

  function recargar() {
    const actorId = s.currentActorId;
    const actor = s.configDe(actorId);
    let activation = s.activations.get(actorId);
    const qsActor = toQsActor(actor);
    const validacion = validateIntent(qsActor, { type: "RELOAD" }, activation);
    if (!validacion.valid) { log(`RELOAD rechazado: ${validacion.reasons.join(", ")}.`); return { ok: false, reasons: validacion.reasons }; }

    ({ activation } = applyResourceCost(activation, { type: "RELOAD" }));
    s.activations.set(actorId, activation);

    const arma = armaActivaDe(actor);
    const municion = municionArmaActivaDe(actor);
    const progreso = avanzarProgreso(actor.recargaProgreso, costeAccionesPorTamano(arma.tamano));
    let resultado;
    if (progreso.completo) {
      const magSize = arma.tamano === "grande" ? 2 : arma.tamano === "mediana" ? 6 : 8;
      const hueco = Math.max(0, magSize - municion.cargador);
      const transferido = Math.min(hueco, municion.reserva);
      municion.cargador += transferido;
      municion.reserva -= transferido;
      if (transferido) delete municion.pen; // la reserva es munición normal
      actor.recargaProgreso = null;
      resultado = { completo: true };
      log(`${actorId}: recarga completa (${progreso.progress}/${progreso.required} acciones) -- cargador=${municion.cargador}, reserva=${municion.reserva}.`);
    } else {
      actor.recargaProgreso = progreso;
      resultado = { completo: false, progreso };
      log(`${actorId}: recarga en progreso (${progreso.progress}/${progreso.required} acciones) -- continúa en una próxima actuación.`);
    }
    onEstadoCambiado();
    return { ok: true, ...resultado };
  }

  function desencasquillar() {
    const actorId = s.currentActorId;
    const actor = s.configDe(actorId);
    const armaRuntime = estadoArmaDe(actor, false);
    let activation = s.activations.get(actorId);
    const validacion = validateIntent(toQsActor(actor), { type: "CLEAR_JAM", armaJammed: armaRuntime.estado.jammed }, activation);
    if (!validacion.valid) return { ok: false, reasons: validacion.reasons };
    ({ activation } = applyResourceCost(activation, { type: "CLEAR_JAM" }));
    s.activations.set(actorId, activation);
    armaRuntime.estado.jammed = false;
    log(`${actorId}: arma desencasquillada.`);
    onEstadoCambiado();
    return { ok: true };
  }

  function cambiarArmaActiva() {
    const actorId = s.currentActorId;
    const actor = s.configDe(actorId);
    let activation = s.activations.get(actorId);
    if (!cambiarArma(activation.minorActionAvailable)) { log(`CHANGE_WEAPON rechazado: sin acción menor disponible.`); return { ok: false, reasons: ["MINOR_ACTION_SPENT"] }; }
    if (!actor.armaSecundaria) { log(`${actorId}: no tiene arma secundaria.`); return { ok: false, reasons: ["NO_SECONDARY_WEAPON"] }; }

    ({ activation } = applyResourceCost(activation, { type: "CHANGE_WEAPON" }));
    s.activations.set(actorId, activation);
    actor.armaActiva = actor.armaActiva === "primaria" ? "secundaria" : "primaria";
    log(`${actorId}: cambia a ${armaActivaDe(actor).nombre}.`);
    onEstadoCambiado();
    return { ok: true, armaActiva: actor.armaActiva };
  }

  // Guard de habilidadEsquivar ausente (Phase 3.5/5) -- ver
  // docs/TACTICAL_PRODUCTION_PHASE5_AUDIT.md. Idéntico al que ya existía
  // inline en TacticalScene.
  function evadir() {
    const actorId = s.currentActorId;
    const actor = s.configDe(actorId);
    if (typeof actor.habilidadEsquivar !== "number") { log(`${actorId}: no dispone de esquiva.`); return { ok: false, reasons: ["NO_DODGE_CAPABILITY"] }; }
    let activation = s.activations.get(actorId);
    const validacion = validateIntent(toQsActor(actor), { type: "EVASIVE_MOVEMENT" }, activation);
    if (!validacion.valid) { log(`EVASIVE_MOVEMENT rechazado: ${validacion.reasons.join(", ")}.`); return { ok: false, reasons: validacion.reasons }; }

    const resultado = resolverMovimientoEvasivo({ habilidadEsquivar: actor.habilidadEsquivar, dificultad: heridaDe(actor) + efectoRunasActor(actor, "puesto", s.round).evasivo, rng });
    actor.efectoEvasivo = { penalizadorAtacantes: resultado.penalizadorAtacantes };
    ({ activation } = applyResourceCost(activation, { type: "EVASIVE_MOVEMENT" }));
    s.activations.set(actorId, activation);
    log(`${actorId}: movimiento evasivo (tirada=${resultado.tiradaTexto}) -- penalizador a atacantes a distancia: ${resultado.penalizadorAtacantes}.`);
    onEstadoCambiado();
    return { ok: true, ...resultado };
  }

  function defender() {
    const actorId = s.currentActorId;
    const actor = s.configDe(actorId);
    if (typeof actor.habilidadEsquivar !== "number") { log(`${actorId}: no dispone de esquiva.`); return { ok: false, reasons: ["NO_DODGE_CAPABILITY"] }; }
    let activation = s.activations.get(actorId);
    const validacion = validateIntent(toQsActor(actor), { type: "DODGE_TOTAL", cc: true }, activation);
    if (!validacion.valid) { log(`DODGE_TOTAL rechazado: ${validacion.reasons.join(", ")}.`); return { ok: false, reasons: validacion.reasons }; }

    const resultado = resolverEsquivaTotal({ habilidadEsquivar: actor.habilidadEsquivar, dificultad: heridaDe(actor), rng });
    actor.esquivaTotalActiva = resultado.cancelaDanioCC;
    ({ activation } = applyResourceCost(activation, { type: "DODGE_TOTAL", cc: true }));
    s.activations.set(actorId, activation);
    log(`${actorId}: esquiva total (tirada=${resultado.tiradaTexto}) -- ${resultado.cancelaDanioCC ? "cancelará el próximo golpe CC recibido" : "no logró activarse"}.`);
    onEstadoCambiado();
    return { ok: true, ...resultado };
  }

  // Encender una runa del equipo. El manual no dice qué acción cuesta: aquí, la menor (REPARACION §12, por confirmar).
  // Cobra la partida (pagarRuna), con las heridas de este combate, y devuelve cómo queda.
  function encenderRuna(runaId, pd = 0) {
    const actorId = s.currentActorId, actor = s.configDe(actorId);
    const runa = actor.runas?.find(r => r.id === runaId);
    let activation = s.activations.get(actorId);
    if (!runa || runa.falta || !pagarRuna || !s.esParty(actorId)) return { ok: false, reasons: ["RUNE_NOT_READY"] };
    if (activation.minorActionAvailable === false) return { ok: false, reasons: ["MINOR_ACTION_SPENT"] };
    const pago = pagarRuna(actorId, runa.inst, runaId, pd, { ...actor.vidaActual });
    if (!pago.ok) { log(`${actor.nombre ?? actorId} no puede encender la runa: ${pago.motivo}.`); return { ok: false, reasons: ["RUNE_NOT_READY"], motivo: pago.motivo }; }
    ({ activation } = applyResourceCost(activation, { type: "CHANGE_WEAPON" })); // mismo coste: una acción menor
    s.activations.set(actorId, activation);
    actor.vidaActual = { ...pago.vidaActual }; actor.pdRunas = pago.pd;
    runa.falta = 1; runa.activa = true;
    (actor.runasEncendidas ||= {})[runaId] = s.round + runa.asaltos - 1;
    log(pago.texto);
    onEstadoCambiado();
    return { ok: true };
  }

  function terminarActuacion() {
    const actorId = s.currentActorId;
    let activation = s.activations.get(actorId);
    ({ activation } = applyResourceCost(activation, { type: "END_ACTIVATION" }));
    s.activations.set(actorId, activation);
    log(`${actorId}: termina la actuación.`);
    return { ok: true };
  }

  // Registrar a un caído: gasta la acción completa. Qué se encuentra lo resuelve el panel común (ui/registroCaidos.js).
  function registrar(caidoId) {
    const actorId = s.currentActorId;
    let activation = s.activations.get(actorId);
    const caido = s.configDe(caidoId);
    const motivos = [];
    if (!s.esParty(actorId)) motivos.push("NOT_PARTY");
    if (!caido || caido.estadoDisponibilidad === "disponible") motivos.push("TARGET_NOT_DOWN");
    else if (adapter.getDistance(actorId, caidoId) > ALCANCE_REGISTRO) motivos.push("SEARCH_TOO_FAR");
    if (!activation.mainActionAvailable || activation.minorActionAvailable === false || activation.movementSpent > 0) motivos.push("SEARCH_NEEDS_FULL_ACTION");
    if (motivos.length) { log(`SEARCH rechazado: ${motivos.join(", ")}.`); return { ok: false, reasons: motivos }; }
    ({ activation } = applyResourceCost(activation, { type: "SEARCH" }));
    s.activations.set(actorId, activation);
    log(`${actorId}: registra a ${caidoId} (acción completa).`);
    onEstadoCambiado();
    return { ok: true, caido };
  }

  // La carga del miembro cambió (inventario, registro): nuevos valores para lo que haga a partir de ahora.
  function actualizarCarga(miembroId) {
    const actor = s.configDe(miembroId);
    if (!actor || !s.esParty(miembroId) || !cargaDe) return null;
    actualizarCargaActor(actor, cargaDe(miembroId));
    log(`${miembroId}: carga ${actor.carga?.tramo ?? "libre"} (${actor.carga?.total ?? 0} vol).`);
    onEstadoCambiado();
    return actor.carga;
  }

  // Sacar algo de la mochila en combate: una acción (la principal de la actuación).
  function sacarDeMochila() {
    const actorId = s.currentActorId;
    let activation = s.activations.get(actorId);
    if (!activation?.mainActionAvailable) return { ok: false, reasons: ["MAIN_ACTION_SPENT"] };
    ({ activation } = applyResourceCost(activation, { type: "DRAW_ITEM" }));
    s.activations.set(actorId, activation);
    log(`${actorId}: saca algo de la mochila (acción).`);
    onEstadoCambiado();
    return { ok: true };
  }

  return { encenderRuna, moverA, atacar, ataqueMultipleCC, fuegoRepartido, recargar, desencasquillar, cambiarArma: cambiarArmaActiva, evadir, defender, terminarActuacion, registrar, sacarDeMochila, actualizarCarga };
}

export { createActivation };
