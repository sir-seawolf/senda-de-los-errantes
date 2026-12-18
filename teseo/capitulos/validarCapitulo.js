// Comprobaciones de un capítulo-aventura (capitulo.schema.json) que el esquema JSON no puede expresar.
// Sin dependencias: lo usan tests/capitulos.test.mjs y tools/entrega_capitulos.mjs.
//
//   validarCapitulo(cap, { textoFuente, habilidades, reglas }) → [errores]
//     textoFuente: el MD del capítulo en el blog (los textos de bitácora, narrador y diálogo deben estar en él, literales).
//     habilidades: Set de nombres de habilidad de la ficha del QS.
//     reglas:      SENDA_REGLAS (reglas.js), para comprobar que cada `fallo` es válido.
//     decorados:   el objeto `decorados` de decorados.json: lo que nombra cada `plano` (objeto, sala) debe existir
//                  en el decorado del recorrido del tramo.
//     animaciones: Set de nombres de la biblioteca; un `plano.animacion` en mayúscula inicial debe estar en él
//                  (las propias del modelo van en minúsculas: idle, walk, sit…).

const VOCES_CANON = new Set(["bitacora", "narrador", "dialogo"]);

// Comillas tipográficas, espacios raros y espacios de ancho cero no deben hacer fallar la comparación literal.
function normalizar(t) {
  return String(t)
    .replace(/[​‌‍﻿]/g, "")
    .replace(/[   ]/g, " ")
    .replace(/[“”«»"]/g, '"').replace(/[‘’']/g, "'")
    .replace(/\s+/g, " ").trim();
}

export function validarCapitulo(cap, { textoFuente, habilidades, reglas, decorados, animaciones } = {}) {
  const errores = [];
  const err = m => errores.push(m);
  const tramos = new Map(), personajes = new Set((cap.personajes ?? []).map(p => p.id)), puntos = new Map();

  for (const t of cap.tramos ?? []) {
    if (tramos.has(t.id)) err(`tramo duplicado: ${t.id}`);
    tramos.set(t.id, t);
  }
  for (const t of cap.tramos ?? []) {
    if (t.siguiente && !tramos.has(t.siguiente)) err(`tramo ${t.id}: siguiente «${t.siguiente}» no existe`);
    if (t.lugar?.recorrido !== cap.recorrido?.destino && !t.lugar?.recorrido) err(`tramo ${t.id}: sin recorrido`);
    for (const e of t.escena ?? []) if (!personajes.has(e.quien)) err(`tramo ${t.id}: personaje «${e.quien}» no declarado`);
    for (const x of t.textos ?? []) {
      if (x.quien && !personajes.has(x.quien)) err(`tramo ${t.id}: texto de «${x.quien}», personaje no declarado`);
      if (textoFuente !== undefined && VOCES_CANON.has(x.voz) && !normalizar(textoFuente).includes(normalizar(x.texto)))
        err(`tramo ${t.id}: texto de ${x.voz} que no está literal en el capítulo: «${x.texto.slice(0, 60)}…»`);
    }
    for (const [i, x] of (t.textos ?? []).entries()) {
      const pl = x.plano; if (!pl) continue;
      const donde = `tramo ${t.id}, texto ${i}: plano`;
      if (pl.propuesta !== true) err(`${donde} sin propuesta: true`);
      if (pl.ve?.personaje !== undefined && !personajes.has(pl.ve.personaje)) err(`${donde}: personaje «${pl.ve.personaje}» no declarado`);
      if (pl.quien !== undefined && !personajes.has(pl.quien)) err(`${donde}: quien «${pl.quien}» no declarado`);
      if ((pl.quien === undefined) !== (pl.animacion === undefined)) err(`${donde}: quien y animacion van juntos`);
      if (animaciones && /^[A-Z]/.test(pl.animacion ?? "") && !animaciones.has(pl.animacion)) err(`${donde}: animación «${pl.animacion}» no está en la biblioteca`);
      if (decorados && (pl.ve?.objeto !== undefined || pl.ve?.lugar !== undefined)) {
        const d = decorados[t.lugar?.recorrido];
        if (!d) err(`${donde}: el recorrido «${t.lugar?.recorrido}» no tiene decorado en decorados.json`);
        else if (pl.ve.objeto !== undefined && !(d.objetos ?? []).includes(pl.ve.objeto)) err(`${donde}: objeto «${pl.ve.objeto}» no está en el decorado ${t.lugar.recorrido}`);
        else if (pl.ve.lugar !== undefined && !(d.salas ?? []).some(s => s.nombre === pl.ve.lugar)) err(`${donde}: sala «${pl.ve.lugar}» no está en el decorado ${t.lugar.recorrido}`);
      }
    }
    if (t.duracionS !== undefined) for (const x of t.textos ?? [])
      if (x.en !== undefined && x.dur !== undefined && x.en + x.dur > t.duracionS + 0.001) err(`tramo ${t.id}: un texto termina después del tramo (${x.en}+${x.dur} > ${t.duracionS})`);
  }

  for (const p of cap.puntosDeTirada ?? []) {
    if (puntos.has(p.id)) err(`punto de tirada duplicado: ${p.id}`);
    puntos.set(p.id, p);
    if (!tramos.has(p.tramo)) err(`punto ${p.id}: tramo «${p.tramo}» no existe`);
    if (tramos.get(p.tramo)?.tipo === "pelicula") err(`punto ${p.id}: está en un tramo de película (no se juega)`);
    if (p.quien && !personajes.has(p.quien)) err(`punto ${p.id}: personaje «${p.quien}» no declarado`);
    if (habilidades && !habilidades.has(p.habilidad)) err(`punto ${p.id}: habilidad «${p.habilidad}» no está en la ficha del QS`);
    for (const k of ["siExito", "siFallo"]) if (p[k]?.siguiente && !tramos.has(p[k].siguiente)) err(`punto ${p.id}: ${k}.siguiente «${p[k].siguiente}» no existe`);
    if (reglas) {
      try {
        reglas.habilidadEfectiva({ habilidad: 50, dificultad: p.dificultad, situacionales: p.situacionales, fijos: p.fijos });
        reglas.costeDelFallo({ exito: false, grados: -1, pifia: false }, p.fallo);
      } catch (e) { err(`punto ${p.id}: ${e.message}`); }
    }
  }

  // enPantalla: sustituciones de presentación; la frase original debe existir en algún texto del capítulo.
  const textosCapitulo = (cap.tramos ?? []).flatMap(t => (t.textos ?? []).map(x => normalizar(x.texto)));
  for (const par of cap.enPantalla ?? []) {
    const [frase, enPantalla] = Array.isArray(par) ? par : [];
    if (typeof frase !== "string" || !frase.trim() || typeof enPantalla !== "string") { err(`enPantalla: cada entrada es [frase, texto en pantalla]`); continue; }
    if (!textosCapitulo.some(t => t.includes(normalizar(frase)))) err(`enPantalla: «${frase}» no aparece en ningún texto del capítulo`);
  }

  const hitos = new Set();
  for (const h of cap.hitos ?? []) {
    if (hitos.has(h.id)) err(`hito duplicado: ${h.id}`);
    hitos.add(h.id);
    if (!h.id.startsWith(`cap${String(cap.capitulo).padStart(2, "0")}_`)) err(`hito ${h.id}: el prefijo no es el del capítulo`);
    if (h.cuando?.alTerminarTramo && !tramos.has(h.cuando.alTerminarTramo)) err(`hito ${h.id}: tramo «${h.cuando.alTerminarTramo}» no existe`);
    if (h.cuando?.alAcertar && !puntos.has(h.cuando.alAcertar)) err(`hito ${h.id}: punto «${h.cuando.alAcertar}» no existe`);
  }
  for (const p of cap.puntosDeTirada ?? []) if (p.siExito?.hito && !hitos.has(p.siExito.hito)) err(`punto ${p.id}: hito «${p.siExito.hito}» no existe`);
  return errores;
}
