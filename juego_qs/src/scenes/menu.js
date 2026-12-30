import { state, iniciarPartida, cambiarEscena, cargar, hayPartidaGuardada, borrarGuardado, prepararDotacionFueraDePartida } from "../gameState.js";
import { guardarDotacion } from "../data/dotacionStore.js";
import { manifiestoActivo, rutaDeManifiesto, rutaAsset } from "../engine/moduleLoader.js";
import { normalizeCharacter, desdeExportFichaAutocalculada } from "../data/adapters/characterImport.js";
import { listarPersonajesImportados, guardarPersonajeImportado, eliminarPersonajeImportado, renombrarPersonajeImportado, serializarPersonajeImportado } from "../data/characterVault.js";
import { conApariencia } from "../data/aparienciaStore.js";
import { puedeIniciarAventura } from "../data/continuidad.js";
import { leerFondo, moverFondo } from "../data/fondoComun.js";
import { aplicarInterludio, puedeHacerInterludio } from "../data/interludio.js";
import { reglasDeAspecto } from "../data/apariencia.js";
import { figuraDe } from "../ui/personaje/figuraCache.js";

const personajesCachePorModulo = new Map();

function escaparHtml(texto) {
  return String(texto ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function inicialesDe(nombre) {
  const partes = String(nombre ?? "").trim().split(/\s+/).filter(Boolean);
  return (partes.length > 1 ? partes[0][0] + partes.at(-1)[0] : partes[0]?.slice(0, 2) || "PJ").toUpperCase();
}

async function cargarPersonajes() {
  const ruta = rutaDeManifiesto("characters");
  if (personajesCachePorModulo.has(ruta)) return personajesCachePorModulo.get(ruta);
  const res = await fetch(ruta);
  const data = await res.json();
  personajesCachePorModulo.set(ruta, data.pregenerados);
  return data.pregenerados;
}

// Lo que trae de su última aventura (src/data/continuidad.js): heridas, Puntos Épicos y aventuras jugadas.
function textoContinuidad(p) {
  const c = p.continuidad, n = p.niveles ?? {};
  const v = c.vidaActual; // mismos tramos que nivelHeridaDe (CAP03): Sano, Herido, Tullido
  const herido = v.sano === 0 && v.herido === 0 && v.tullido < n.tullido ? "Tullido" : v.sano === 0 ? "Herido" : "Sano";
  return `${c.aventuras} aventura${c.aventuras === 1 ? "" : "s"} · ${herido} · PE ${c.puntosEpicos}/${p.puntosEpicos}`;
}

// Fondo común (src/data/fondoComun.js): solo aparece cuando un grupo ya ha cerrado alguna aventura oficial.
// Cada reparto o aportación es un movimiento explícito; nada se reparte solo.
function panelFondo(importados) {
  const fondo = leerFondo();
  const vivos = importados.filter(p => p.continuidad && !p.fallecido);
  if (!fondo.movimientos.length || !vivos.length) return "";
  return `<form class="fondo-comun" id="form-fondo" onsubmit="return false">
      <div><strong>Fondo común del grupo</strong> <span>${fondo.saldo} PC</span></div>
      <label>Personaje <select name="personaje">${vivos.map(p => `<option value="${escaparHtml(p.id)}">${escaparHtml(p.nombre)}</option>`).join("")}</select></label>
      <label>Importe <input name="importe" type="number" min="1" step="1" required></label>
      <button type="button" data-fondo="repartir">Repartir</button><button type="button" data-fondo="aportar">Aportar</button>
      <p id="estado-fondo" role="status" aria-live="polite"></p>
    </form>`;
}

export function montarMenu(container) {
  const manifest = manifiestoActivo();
  const wrap = document.createElement("div");
  wrap.className = "menu-screen";
  const continuarDisponible = hayPartidaGuardada();
  // Entradas de desarrollo (encargo de calibración, 2026-08-22): campo
  // genérico del module.json, mismo patrón que "theme"/"music" -- este
  // archivo no conoce ningún id de escena por nombre, solo pinta lo que el
  // manifiesto declare. Ningún módulo sin devEntryPoints ve nada distinto.
  const entradasDev = manifest.devEntryPoints || [];
  wrap.innerHTML = `
    <div class="menu-titulo">LA SENDA DE LOS ERRANTES</div>
    <div class="menu-subtitulo">${manifest.title}${manifest.subtitle ? " — " + manifest.subtitle : ""}</div>
    <div class="menu-botones">
      <button class="btn-menu" id="btn-nueva">Nueva partida</button>
      <button class="btn-menu" id="btn-continuar" ${continuarDisponible ? "" : "disabled"}>Continuar partida</button>
      <button class="btn-menu" id="btn-como">Cómo jugar</button>
      <button class="btn-menu" id="btn-creditos">Créditos / prototipo</button>
      <button class="btn-menu" id="btn-borrar" ${continuarDisponible ? "" : "disabled"}>Borrar partida</button>
    </div>
    ${entradasDev.length ? `
    <details class="menu-dev-entradas">
      <summary>Herramientas de desarrollo</summary>
      <div class="menu-dev-lista">
        ${entradasDev.map(e => `<button class="btn-menu btn-menu-dev" data-dev-scene="${e.id}" title="${e.nota || ""}">${e.label}</button>`).join("")}
      </div>
    </details>` : ""}
    <p class="volver-modulos"><a href="#" id="link-cambiar-modulo">&larr; Cambiar de módulo</a></p>
  `;
  container.appendChild(wrap);

  wrap.querySelector("#btn-nueva").addEventListener("click", () => montarSeleccion(container));
  wrap.querySelector("#btn-continuar").addEventListener("click", () => {
    if (cargar()) return; // cargar() ya dispara la navegación a la escena guardada
  });
  wrap.querySelector("#btn-como").addEventListener("click", () => montarComoJugar(container));
  wrap.querySelector("#btn-creditos").addEventListener("click", () => montarCreditos(container));
  wrap.querySelector("#btn-borrar").addEventListener("click", () => {
    borrarGuardado();
    montarMenu(replace(container));
  });
  wrap.querySelector("#link-cambiar-modulo").addEventListener("click", (e) => {
    e.preventDefault();
    cambiarEscena("module_select");
  });
  // Entrada directa a la biblioteca de personajes (main.js, ?pantalla=personajes): una sola vez por carga.
  if (globalThis.__sendaPantalla === "personajes") { delete globalThis.__sendaPantalla; montarSeleccion(container); }
  wrap.querySelectorAll(".btn-menu-dev").forEach(btn => {
    btn.addEventListener("click", async () => {
      // Una entrada de desarrollo debe poder abrirse sin pasar antes por la
      // selección de personaje real -- si no hay ya un personaje activo EN
      // MEMORIA (no solo guardado en disco, para no pisar una partida en
      // curso sin guardar), arranca con el primer pregenerado solo para
      // tener un actor con el que probar la escena.
      if (!state.playerCharacterId) {
        const personajes = await cargarPersonajes();
        iniciarPartida(conApariencia(personajes), personajes[0].id);
      }
      cambiarEscena(btn.dataset.devScene);
    });
  });
}

async function montarSeleccion(container, aviso = "") {
  const pregenerados = await cargarPersonajes();
  const importados = listarPersonajesImportados();
  let personajes = [...pregenerados, ...importados.filter(p => !pregenerados.some(base => base.id === p.id))];
  const permiteImportar = manifiestoActivo().allowImportedCharacters === true;
  const wrap = document.createElement("div");
  wrap.className = "menu-screen";
  wrap.innerHTML = `
    <div class="menu-subtitulo">ELEGIR PERSONAJE</div>
    <p class="seleccion-intro">Elige un agente del módulo o continúa con un personaje importado.</p>
    ${permiteImportar ? `
    <div class="importar-personaje">
      <div class="importar-copy"><strong>Tu biblioteca</strong><span>Importa una ficha JSON. Se conservará en este navegador junto con sus mejoras.</span></div>
      <a class="btn-menu btn-importar btn-crear-ficha" href="../ficha_v4.html" target="_blank" rel="noopener" title="Rellena la ficha, pulsa «Guardar JSON» e impórtalo aquí">Crear ficha nueva</a>
      <label class="btn-menu btn-importar" for="input-importar-personaje">Importar JSON</label>
      <input id="input-importar-personaje" type="file" accept="application/json,.json" hidden>
      <p id="estado-importacion" role="status" aria-live="polite"></p>
      <div class="importar-confirmacion" id="confirmar-sustitucion" hidden>
        <span></span>
        <div><button class="btn-menu" id="btn-confirmar-sustitucion" type="button">Sustituir</button><button class="btn-menu" id="btn-cancelar-sustitucion" type="button">Cancelar</button></div>
      </div>
    </div>` : ""}
    <div class="seleccion-grid">
      ${personajes.map(p => `
        <article class="card-pj-wrap${p.fallecido ? " card-pj-fallecido" : ""}">
        <button class="card-pj" type="button" data-id="${escaparHtml(p.id)}" ${p.fallecido ? `disabled aria-label="${escaparHtml(p.nombre)} ha fallecido"` : `aria-label="Jugar con ${escaparHtml(p.nombre)}"`}>
          <span class="cp-retrato" aria-hidden="true"><span class="cp-retrato-iniciales">${escaparHtml(inicialesDe(p.nombre))}</span>${(() => { const r = figuraDe(p.id)?.retrato ?? (p.retrato ? rutaAsset(p.retrato) : ""); return r ? `<img src="${escaparHtml(r)}" alt="">` : ""; })()}</span>
          <span class="cp-identidad"><span class="cp-nombre">${escaparHtml(p.nombre)}</span>${p.origen === "importado" ? `<span class="cp-origen">Guardado</span>` : ""}</span>
          <span class="cp-rol">${escaparHtml(p.rol)}</span>
          ${p.fortaleza ? `<span class="cp-fortaleza">${escaparHtml(p.fortaleza)}</span>` : ""}
          ${p.fallecido ? `<span class="cp-fallecido">Fallecido${p.fallecido.modulo ? ` · ${escaparHtml(p.fallecido.modulo)}` : ""}</span>` : p.continuidad ? `<span class="cp-continuidad">${escaparHtml(textoContinuidad(p))}</span>` : ""}
        </button>
        ${reglasDeAspecto(p).humano || (!p.fallecido && p.equipo?.length) ? `<div class="acciones-pj acciones-aspecto">${reglasDeAspecto(p).humano ? `<button type="button" data-aspecto-id="${escaparHtml(p.id)}" aria-label="Aspecto de ${escaparHtml(p.nombre)}">Aspecto</button>` : ""}${!p.fallecido && p.equipo?.length ? `<button type="button" data-equipo-id="${escaparHtml(p.id)}" aria-label="Equipo de ${escaparHtml(p.nombre)}">Equipo</button>` : ""}</div>` : ""}
        ${p.origen === "importado" ? `<div class="acciones-pj">
          <button type="button" data-export-id="${escaparHtml(p.id)}">Exportar</button>
          <button type="button" data-rename-id="${escaparHtml(p.id)}">Renombrar</button>
          <button class="btn-eliminar-pj" type="button" data-delete-id="${escaparHtml(p.id)}" data-delete-name="${escaparHtml(p.nombre)}" aria-label="Eliminar a ${escaparHtml(p.nombre)} de la biblioteca">Eliminar</button>
        </div>
        ${puedeHacerInterludio(p) ? `<details class="interludio-pj"><summary>Interludio (tiempo muerto)</summary>
          <form data-interludio-form="${escaparHtml(p.id)}">
            <label>Actividad <select name="actividad"><option value="recuperar">Recuperar heridas</option><option value="entrenar">Entrenamiento colectivo (1 semana)</option></select></label>
            <label>Semanas <input name="semanas" type="number" min="1" max="52" value="1"></label>
            <label><input name="atencionMedica" type="checkbox"> Con atención médica</label>
            <label>Habilidad <select name="habilidad">${Object.keys(p.habilidades ?? {}).sort().map(h => `<option>${escaparHtml(h)}</option>`).join("")}</select></label>
            <label>Programa <input name="programa" maxlength="80" placeholder="Curso, instructor o contenido"></label>
            <label><input name="mundoDespertado" type="checkbox"> En un mundo despertado (coste de vida)</label>
            <label>Alojamiento por semana (PC, lo fija el lugar; básico 100–500) <input name="alojamientoSemana" type="number" min="0" placeholder="Según el mundo"></label>
            <button type="submit">Pasar el tiempo</button>
            <p class="interludio-estado" role="status" aria-live="polite"></p>
          </form></details>` : ""}
        <form class="renombrar-pj" data-rename-form="${escaparHtml(p.id)}" hidden>
          <label>Nombre nuevo<input name="nombre" value="${escaparHtml(p.nombre)}" maxlength="80" required></label>
          <button type="submit">Guardar</button><button type="button" data-cancel-rename>Cancelar</button>
        </form>` : ""}
        </article>`).join("")}
    </div>
    ${panelFondo(importados)}
    <button class="btn-menu" id="btn-volver" style="width:320px;margin-top:10px">Volver</button>
  `;
  container.innerHTML = "";
  container.appendChild(wrap);

  wrap.querySelectorAll(".cp-retrato img").forEach(img => {
    const retirarImagenRota = () => img.remove();
    img.addEventListener("error", retirarImagenRota, { once: true });
    if (img.complete && img.naturalWidth === 0) retirarImagenRota();
  });

  wrap.querySelectorAll("[data-equipo-id]").forEach(btn => btn.addEventListener("click", async () => {
    const base = conApariencia(personajes).find(p => p.id === btn.dataset.equipoId);
    if (!base) return;
    const { mostrarGestorInventario } = await import("../ui/inventoryManager.js");
    const gestion = prepararDotacionFueraDePartida(base);
    mostrarGestorInventario(base.id, { fueraDePartida: true, onCambio: () => guardarDotacion(base.id, gestion.miembro), onCerrar: () => { gestion.terminar(); btn.focus(); } });
  }));
  wrap.querySelectorAll(".card-pj").forEach(card => {
    card.addEventListener("click", () => {
      if (!puedeIniciarAventura(personajes.find(p => p.id === card.dataset.id))) return;
      iniciarPartida(conApariencia(personajes), card.dataset.id);
      cambiarEscena(manifiestoActivo().startScene);
    });
  });
  wrap.querySelectorAll(".btn-eliminar-pj").forEach(btn => {
    btn.addEventListener("click", () => {
      const nombre = btn.dataset.deleteName || "este personaje";
      if (!globalThis.confirm(`¿Eliminar a ${nombre} de la biblioteca? Esta acción no borra una partida ya guardada.`)) return;
      if (!eliminarPersonajeImportado(btn.dataset.deleteId)) {
        estadoImportacion.textContent = "No se pudo eliminar el personaje. Revisa el almacenamiento local.";
        return;
      }
      montarSeleccion(container);
    });
  });
  // Creación física (editor de aspecto, solo apariencia): se carga al abrirlo, no con el menú.
  wrap.querySelectorAll("[data-aspecto-id]").forEach(btn => {
    btn.addEventListener("click", async () => {
      const personaje = personajes.find(p => p.id === btn.dataset.aspectoId);
      if (!personaje) return;
      const { abrirEditorAspecto } = await import("../ui/personaje/editorAspecto.js");
      const guardada = await abrirEditorAspecto(personaje);
      if (guardada) montarSeleccion(container);
    });
  });
  wrap.querySelectorAll("[data-export-id]").forEach(btn => {
    btn.addEventListener("click", () => {
      const contenido = serializarPersonajeImportado(btn.dataset.exportId);
      if (!contenido) {
        estadoImportacion.textContent = "No se pudo preparar la exportación.";
        return;
      }
      const enlace = document.createElement("a");
      enlace.href = URL.createObjectURL(new Blob([contenido], { type: "application/json" }));
      enlace.download = `${btn.dataset.exportId}.json`;
      enlace.click();
      URL.revokeObjectURL(enlace.href);
      estadoImportacion.textContent = "Ficha exportada con sus mejoras actuales.";
    });
  });
  wrap.querySelectorAll("[data-rename-id]").forEach(btn => {
    btn.addEventListener("click", () => {
      const formulario = wrap.querySelector(`[data-rename-form="${CSS.escape(btn.dataset.renameId)}"]`);
      formulario.hidden = false;
      formulario.elements.nombre.focus();
      formulario.elements.nombre.select();
    });
  });
  wrap.querySelectorAll(".renombrar-pj").forEach(formulario => {
    formulario.querySelector("[data-cancel-rename]").addEventListener("click", () => { formulario.hidden = true; });
    formulario.addEventListener("submit", event => {
      event.preventDefault();
      const nombre = String(new FormData(formulario).get("nombre") ?? "").trim();
      if (!renombrarPersonajeImportado(formulario.dataset.renameForm, nombre)) {
        estadoImportacion.textContent = "No se pudo renombrar. Usa un nombre de hasta 80 caracteres.";
        return;
      }
      montarSeleccion(container);
    });
  });
  // Interludio (src/data/interludio.js): un turno de tiempo muerto por semana y una actividad (CAP04d §2).
  wrap.querySelectorAll("[data-interludio-form]").forEach(formulario => {
    formulario.addEventListener("submit", event => {
      event.preventDefault();
      const d = new FormData(formulario);
      const r = aplicarInterludio(formulario.dataset.interludioForm, { actividad: d.get("actividad"), semanas: +d.get("semanas"), atencionMedica: d.get("atencionMedica") === "on",
        habilidad: d.get("habilidad"), programa: d.get("programa"), lugar: { mundoDespertado: d.get("mundoDespertado") === "on", alojamientoSemana: d.get("alojamientoSemana") || null } });
      if (r.ok) montarSeleccion(container);
      else formulario.querySelector(".interludio-estado").textContent = `No se pudo: ${r.motivo}.`;
    });
  });
  const formFondo = wrap.querySelector("#form-fondo");
  formFondo?.addEventListener("click", event => {
    const boton = event.target.closest("[data-fondo]");
    if (!boton) return;
    const datos = new FormData(formFondo), importe = Math.abs(Math.round(+datos.get("importe") || 0));
    const r = moverFondo(String(datos.get("personaje")), boton.dataset.fondo === "repartir" ? importe : -importe);
    if (r.ok) montarSeleccion(container);
    else wrap.querySelector("#estado-fondo").textContent = `No se pudo: ${r.motivo}.`;
  });
  const inputImportar = wrap.querySelector("#input-importar-personaje");
  const estadoImportacion = wrap.querySelector("#estado-importacion");
  const confirmarSustitucion = wrap.querySelector("#confirmar-sustitucion");
  if (aviso && estadoImportacion) { estadoImportacion.textContent = aviso; estadoImportacion.dataset.ok = "1"; }
  let importadoPendiente = null;
  // Desde «Mis personajes» (launcher del Teseo) importar solo guarda: después se personaliza, se equipa y se elige aventura.
  const soloBiblioteca = new URLSearchParams(window.location.search).get("pantalla") === "personajes";

  function limpiarSustitucion() {
    importadoPendiente = null;
    if (confirmarSustitucion) confirmarSustitucion.hidden = true;
    if (inputImportar) inputImportar.value = "";
  }

  function jugarConImportado(importado) {
    if (!guardarPersonajeImportado(importado)) throw new Error("El navegador no permitió guardar la ficha. Revisa el almacenamiento local e inténtalo de nuevo.");
    if (soloBiblioteca) {
      montarSeleccion(replace(container), `${importado.nombre} ya está en tu biblioteca. Ajusta su aspecto y su equipo; te espera en la próxima aventura.`);
      return;
    }
    personajes = [...personajes.filter(personaje => personaje.id !== importado.id), importado];
    iniciarPartida(conApariencia(personajes), importado.id);
    cambiarEscena(manifiestoActivo().startScene);
  }

  inputImportar?.addEventListener("change", async (event) => {
    const archivo = event.target.files?.[0];
    if (!archivo) return;
    delete estadoImportacion.dataset.ok;
    limpiarSustitucion();
    try {
      const importado = normalizarArchivoPersonaje(JSON.parse(await archivo.text()));
      // El id sale del nombre: si coincide con el de un personaje del módulo (el generador aleatorio puede dar «Bishop»),
      // se guarda con otro. Es estable, así que volver a importar la misma ficha sigue ofreciendo sustituirla.
      while (pregenerados.some(personaje => personaje.id === importado.id)) importado.id += "_propio";
      if (importados.some(personaje => personaje.id === importado.id)) {
        importadoPendiente = importado;
        confirmarSustitucion.querySelector("span").textContent = `Ya existe ${importado.nombre} en la biblioteca. ¿Quieres sustituir su ficha guardada?`;
        confirmarSustitucion.hidden = false;
        estadoImportacion.textContent = "Confirma la sustitución para continuar.";
        return;
      }
      jugarConImportado(importado);
    } catch (error) {
      const detalles = error.detalles?.length ? ` ${error.detalles.join(" ")}` : "";
      estadoImportacion.textContent = `No se pudo importar el personaje: ${error.message}${detalles}`;
      event.target.value = "";
    }
  });
  wrap.querySelector("#btn-confirmar-sustitucion")?.addEventListener("click", () => {
    if (!importadoPendiente) return;
    try {
      jugarConImportado(importadoPendiente);
    } catch (error) {
      estadoImportacion.textContent = `No se pudo sustituir el personaje: ${error.message}`;
      limpiarSustitucion();
    }
  });
  wrap.querySelector("#btn-cancelar-sustitucion")?.addEventListener("click", () => {
    estadoImportacion.textContent = "Sustitución cancelada. La ficha guardada no ha cambiado.";
    limpiarSustitucion();
  });
  wrap.querySelector("#btn-volver").addEventListener("click", () => montarMenu(replace(container)));
}

export function normalizarArchivoPersonaje(datos) {
  if (datos?.form && datos?.state && datos?.version !== undefined) {
    return normalizeCharacter(desdeExportFichaAutocalculada(datos));
  }
  return normalizeCharacter(datos);
}

function montarComoJugar(container) {
  const wrap = document.createElement("div");
  wrap.className = "menu-screen";
  wrap.innerHTML = `
    <div class="menu-subtitulo">CÓMO JUGAR</div>
    <div style="max-width:560px;text-align:left;line-height:1.6;font-size:.9em">
      <p>Cuando una acción es incierta, el juego tira un <strong>d100</strong>: si el resultado
      queda igual o por debajo de tu <strong>Habilidad efectiva</strong>, tienes éxito. Cuanta más
      diferencia, más <strong>éxitos</strong> consigues.</p>
      <p><strong>00, 01, 02</strong> son siempre crítico. <strong>97, 98, 99</strong> son siempre pifia.
      Un crítico o una pifia también pueden hacer que la habilidad usada mejore permanentemente.</p>
      <p>Antes de tirar puedes gastar un <strong>Punto Épico</strong> para sumar +50 a tu Habilidad
      efectiva — resérvalos para el momento que de verdad importa.</p>
      <p>Cuando una acción lo permite, puedes <strong>delegarla</strong> en otro miembro del grupo
      presente en la escena: el juego te muestra su habilidad efectiva antes de elegir.</p>
      <p>Usa los verbos <strong>MIRAR, COGER, USAR, HABLAR, MOVERSE</strong> para interactuar con la
      escena. Cuando aparezcan perseguidores tendrás que elegir entre <strong>HUIR, LUCHAR o
      ESCONDERTE</strong>.</p>
    </div>
    <button class="btn-menu" id="btn-volver" style="width:320px;margin-top:16px">Volver</button>
  `;
  container.innerHTML = "";
  container.appendChild(wrap);
  wrap.querySelector("#btn-volver").addEventListener("click", () => montarMenu(replace(container)));
}

function montarCreditos(container) {
  const manifest = manifiestoActivo();
  const wrap = document.createElement("div");
  wrap.className = "menu-screen";
  wrap.innerHTML = `
    <div class="menu-subtitulo">CRÉDITOS / PROTOTIPO</div>
    <div style="max-width:560px;text-align:left;line-height:1.6;font-size:.9em">
      ${(manifest.credits || []).map(p => `<p>${p}</p>`).join("")}
      <p>Motor de escenas data-driven, común a todos los módulos — ver
      <code>docs/MODULE_ARCHITECTURE.md</code>, <code>docs/SCENE_SCHEMA.md</code> y
      <code>docs/PARTY_SYSTEM.md</code>.</p>
    </div>
    <button class="btn-menu" id="btn-volver" style="width:320px;margin-top:16px">Volver</button>
  `;
  container.innerHTML = "";
  container.appendChild(wrap);
  wrap.querySelector("#btn-volver").addEventListener("click", () => montarMenu(replace(container)));
}

function replace(container) {
  container.innerHTML = "";
  return container;
}
