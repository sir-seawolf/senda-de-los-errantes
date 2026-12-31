import { state, integrantes, estadoEquipoDe, establecerEstadoEquipo, comprobarEstadoEquipo, referenciaEquipoDe, transferirEquipo, cargaDe, dejarEnSuelo, establecerApariencia, efectosOficiales } from "../gameState.js";
import R, { EQUIPO } from "../rules/reglasComun.js";
import { montarFigura, equipoVisible } from "./personaje/visorPersonaje.js";
import "./personaje/visor3d.js"; // registra el visor 3D si hay WebGL; si no, se queda el retrato
import { rutaAsset } from "../engine/moduleLoader.js";
import { mostrarTaller } from "./tallerPanel.js";
import { mostrarPiezas } from "./armaduraPanel.js";
import { descripcionMontada, usarCargador } from "../data/tallerPartida.js";
import { guardarApariencia } from "../data/aparienciaStore.js";

let overlayActivo = null;

// Dónde va cada cosa sale de la carga (rules/reglas.js + catalogoEquipo.js): la interfaz no decide ubicaciones.
const SLOT_CONFIG = [
  { id: "puesta", label: "Puesto" },
  { id: "mano", label: "En la mano" },
  { id: "funda", label: "Funda y cinturón" },
  { id: "colgado", label: "Colgado de la mochila" }
];
const ESTADO_LABEL = { equipado: "Equipado", guardado: "En mochila", en_uso: "En la mano", colgado: "Colgado" };
const UBICACION_LABEL = { puesta: "Puesto", mano: "En la mano", funda: "En la funda", espalda: "A la espalda", colgado: "Colgado", mochila: "En la mochila" };
const TRAMO_LABEL = { libre: "Sin penalización", cargado: "Cargado · −20 a las habilidades físicas", excedido: "Por encima de la máxima" };
const fmt = n => String(Math.round(n * 10) / 10).replace(".", ",");

function escapar(texto) {
  return String(texto).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function inicialesDe(nombre) {
  const partes = String(nombre ?? "").trim().split(/\s+/).filter(Boolean);
  return (partes.length > 1 ? partes[0][0] + partes.at(-1)[0] : partes[0]?.slice(0, 2) || "PJ").toUpperCase();
}

export function categoriaEquipo(referencia) {
  const categoria = referencia?.split(":", 1)[0];
  return ["armor", "ranged", "melee"].includes(categoria) ? categoria : "gear";
}

function inventarioDetallado(miembroId, miembro) {
  const carga = cargaDe(miembroId);
  const porInstancia = new Map((carga?.objetos ?? []).map(o => [o.id, o]));
  return miembro.inventario.map((item, indice) => {
    const instanciaId = miembro.inventarioInstancias?.[indice] ?? `${miembroId}:${indice}`;
    const referencia = referenciaEquipoDe(miembroId, item, indice);
    const obj = porInstancia.get(instanciaId) ?? null;
    return { item, indice, referencia, estado: estadoEquipoDe(miembroId, item, indice), instanciaId, obj, def: EQUIPO.objeto(referencia), cuenta: obj ? R.volumenQueCuenta(obj) : 0 };
  });
}

function itemsDeSlot(items, slotId) {
  return items.filter(item => item.obj?.ubicacion === slotId && item.def.tipo !== "mochila");
}

// Botones según lo que es el objeto: una armadura se pone, un arma va a la mano o a la funda.
function accionesPara(item) {
  if (!item) return [];
  const t = item.def.tipo;
  if (t === "mochila") return [];
  const a = [];
  if (t === "armadura") a.push(["equipado", "Ponérsela"]);
  else { a.push(["en_uso", "A la mano"]); a.push(["equipado", t === "arma" ? "A la funda" : "Al cinturón"]); }
  a.push(["guardado", "Guardar en la mochila"], ["colgado", "Colgar"]);
  return a.filter(([estado]) => estado !== item.estado);
}

function renderItemSeleccionable(item, seleccionado, clase = "") {
  const donde = item.obj ? (item.obj.bolsillo ? "En los bolsillos" : UBICACION_LABEL[item.obj.ubicacion]) : (ESTADO_LABEL[item.estado] ?? item.estado);
  const vol = item.def.desconocido ? "vol. sin catalogar" : `${fmt(item.cuenta)} vol.`;
  return `<button type="button" class="inventario-objeto ${clase} ${seleccionado ? "seleccionado" : ""}" data-instancia="${escapar(item.instanciaId)}" aria-pressed="${seleccionado}">
    <span class="inventario-objeto-nombre">${escapar(item.item)}</span>
    <span class="inventario-objeto-estado">${escapar(donde)} · ${escapar(vol)}</span>
  </button>`;
}

function renderCarga(carga) {
  if (!carga) return "";
  const pct = v => Math.min(100, Math.round(v / carga.maxima * 100));
  return `<div class="inventario-carga inventario-carga-${carga.tramo}" role="group" aria-label="Carga">
    <div class="inventario-carga-cifras"><strong>${fmt(carga.total)}</strong> / ${carga.maxima} vol. <span>${TRAMO_LABEL[carga.tramo]}</span></div>
    <div class="inventario-carga-barra" aria-hidden="true"><i style="transform:scaleX(${pct(carga.total) / 100})"></i><b style="left:${pct(carga.libre)}%"></b></div>
    <small>Libre hasta ${carga.libre} · máxima ordinaria ${carga.maxima}</small>
  </div>`;
}

// opciones: { enCombate, fueraDePartida, onAccion, onCambio(miembroId), onCerrar } — en combate, sacar de la mochila avisa a quien lleva las acciones.
export function mostrarGestorInventario(miembroInicialId = state.playerCharacterId, opciones = {}) {
  overlayActivo?.remove();
  const overlay = document.createElement("div");
  overlay.className = "inventario-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Dotación e inventario del grupo");
  document.body.appendChild(overlay);
  overlayActivo = overlay;
  let miembroId = miembroInicialId;
  let instanciaSeleccionada = null;
  let aviso = "";
  let mensaje = "Elige un objeto para ponértelo, guardarlo, colgarlo, soltarlo o pasarlo a un compañero.";

  let figura = null;
  const cerrar = () => { figura?.destruir(); overlay.remove(); if (overlayActivo === overlay) overlayActivo = null; opciones.onCerrar?.(); };
  const fuera = !!opciones.fueraDePartida;
  if (fuera) mensaje = "Fuera de partida: organiza lo que llevas puesto, a mano, colgado y en la mochila. La carga y las ubicaciones siguen el reglamento.";

  function render() {
    const avisoAhora = aviso; aviso = "";
    const miembros = integrantes().map(m => [m.baseId, m]).filter(([, miembro]) => miembro.estadoDisponibilidad !== "ausente");
    if (!state.partyMembers[miembroId]) miembroId = miembros[0]?.[0];
    const miembro = state.partyMembers[miembroId];
    const items = miembro ? inventarioDetallado(miembroId, miembro) : [];
    const seleccionado = items.find(item => item.instanciaId === instanciaSeleccionada) ?? null;
    if (!seleccionado) instanciaSeleccionada = null;
    const carga = miembro ? cargaDe(miembroId) : null;
    const mochilas = items.filter(item => item.def.tipo === "mochila");
    const dentroDe = id => items.filter(item => item.obj?.ubicacion === "mochila" && item.obj.dentroDe === id);
    const sinCatalogo = items.filter(item => !item.obj && item.def.tipo !== "vehiculo");
    const aparte = items.filter(item => item.def.tipo === "vehiculo");
    const retrato = miembro?.base?.retrato ? new URL(rutaAsset(miembro.base.retrato), document.baseURI).href : "";

    overlay.innerHTML = `
      <section class="inventario-panel">
        <header class="inventario-cabecera">
          <div><h2>${fuera ? "Dotación" : "Dotación del grupo"}</h2><p>${opciones.enCombate ? "En combate: sacar algo de la mochila cuesta una acción." : fuera ? "Fuera de partida: así empezará equipado en la próxima aventura." : "Lo que llevas puesto, a mano, colgado y en la mochila."}</p></div>
          <button class="inventario-cerrar" type="button" aria-label="Cerrar"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4 4 16"/></svg></button>
        </header>
        <nav class="inventario-miembros" aria-label="Personajes">${miembros.map(([id, m]) => `<button type="button" data-miembro="${escapar(id)}" class="${id === miembroId ? "activo" : ""}" aria-current="${id === miembroId ? "true" : "false"}"><span>${escapar(m.base.nombre)}</span><small>${escapar(m.base.rol)}</small></button>`).join("")}</nav>
        <div class="inventario-estacion">
          <section class="inventario-personaje" aria-label="Dotación de ${escapar(miembro?.base?.nombre ?? "personaje")}">
            <div class="inventario-identidad"><strong>${escapar(miembro?.base?.nombre ?? "")}</strong><span>${escapar(miembro?.base?.rol ?? "")}</span></div>
            <div class="inventario-figura" aria-hidden="true"><span>${escapar(inicialesDe(miembro?.base?.nombre))}</span>${retrato ? `<img src="${escapar(retrato)}" alt="">` : ""}</div>
            <div class="inventario-ranuras">
              ${SLOT_CONFIG.map(slot => {
                const asignados = itemsDeSlot(items, slot.id);
                return `<div class="inventario-ranura inventario-ranura-${slot.id}"><span class="inventario-ranura-label">${slot.label}</span>${asignados.length ? asignados.map(item => renderItemSeleccionable(item, item.instanciaId === instanciaSeleccionada, "en-ranura")).join("") : '<span class="inventario-ranura-vacia">Sin asignar</span>'}</div>`;
              }).join("")}
            </div>
          </section>
          <section class="inventario-mochila" aria-label="Carga y mochilas">
            ${renderCarga(carga)}
            <div class="inventario-mochila-lista">
              ${mochilas.length ? mochilas.map(m => {
                const info = carga?.mochilas.find(x => x.id === m.instanciaId);
                const dentro = dentroDe(m.instanciaId);
                return `<div class="inventario-mochila-bloque"><div class="inventario-mochila-titulo"><h3>${escapar(m.item)}</h3><span>${fmt(info?.ocupado ?? 0)} / ${info?.capacidad ?? m.def.capacidad} vol. dentro</span></div>
                  ${renderItemSeleccionable(m, m.instanciaId === instanciaSeleccionada, "es-mochila")}
                  ${dentro.length ? dentro.map(item => renderItemSeleccionable(item, item.instanciaId === instanciaSeleccionada)).join("") : '<p class="inventario-vacio">Vacía.</p>'}</div>`;
              }).join("") : '<p class="inventario-vacio">Sin mochila: lo guardado va en los bolsillos y no se puede colgar nada.</p>'}
              ${sinCatalogo.length ? `<div class="inventario-mochila-bloque"><div class="inventario-mochila-titulo"><h3>Sin catalogar</h3></div>${sinCatalogo.map(item => renderItemSeleccionable(item, item.instanciaId === instanciaSeleccionada)).join("")}</div>` : ""}
              ${aparte.length ? `<div class="inventario-mochila-bloque"><div class="inventario-mochila-titulo"><h3>No se carga encima</h3></div>${aparte.map(item => `<p class="inventario-vacio">${escapar(item.item)}</p>`).join("")}</div>` : ""}
            </div>
          </section>
        </div>
        <section class="inventario-operaciones" aria-label="Operaciones de equipo">
          <div class="inventario-seleccion"><strong>${seleccionado ? escapar(seleccionado.item) : "Ningún objeto seleccionado"}</strong>${avisoAhora ? `<span class="aviso">${escapar(avisoAhora)}</span>` : ""}<span class="${seleccionado ? (seleccionado.referencia ? "vinculado" : "no-vinculado") : "instruccion"}">${seleccionado ? (seleccionado.def.desconocido ? "Sin catalogar · su volumen no cuenta" : `${escapar(seleccionado.def.nombre)} · ${fmt(seleccionado.obj?.vol ?? seleccionado.def.vol ?? 0)} vol.${seleccionado.def.capacidad ? ` · caben ${seleccionado.def.capacidad}` : ""}`) : mensaje}</span></div>
          <div class="inventario-acciones">
            ${accionesPara(seleccionado).map(([estado, texto]) => `<button type="button" data-accion-estado="${estado}">${texto}</button>`).join("")}
            ${seleccionado && !fuera ? `<button type="button" data-soltar>Soltar</button>` : ""}
            ${seleccionado && !fuera && !opciones.enCombate && (categoriaEquipo(seleccionado.referencia) === "ranged" || !efectosOficiales() && (categoriaEquipo(seleccionado.referencia) === "melee" || categoriaEquipo(seleccionado.referencia) === "armor" && seleccionado.def.vol > 0)) ? `<button type="button" data-taller>Taller</button>` : ""}
            ${seleccionado && !fuera && !opciones.enCombate && !efectosOficiales() && categoriaEquipo(seleccionado.referencia) === "armor" && seleccionado.def.vol > 0 ? `<button type="button" data-piezas>Piezas</button>` : ""}
            ${seleccionado && !fuera && !opciones.enCombate && miembro.recursosEquipo?.[seleccionado.instanciaId]?.taller ? `<button type="button" data-cargador>Poner en el arma</button>` : ""}
          </div>
          ${!fuera && (state.registros?.[`suelo:${state.escena ?? "aqui"}`]?.piezas.length ?? 0) ? `<div class="inventario-acciones"><button type="button" data-suelo>Recoger del suelo (${state.registros[`suelo:${state.escena ?? "aqui"}`].piezas.length})</button></div>` : ""}
          ${fuera ? "" : `<div class="inventario-transferencia"><span>Transferir a</span>${miembros.filter(([id]) => id !== miembroId).map(([id, m]) => `<button type="button" data-transferir-a="${escapar(id)}" ${seleccionado ? "" : "disabled"}>${escapar(m.base.nombre)}</button>`).join("") || '<span class="inventario-sin-companeros">Sin compañeros disponibles</span>'}</div>`}
          <div class="inventario-anuncio" aria-live="polite">${escapar(mensaje)}</div>
        </section>
      </section>`;

    // Figura: retrato hoy; visor 3D cuando se registre (ui/personaje/visorPersonaje.js), con lo que lleva a la vista.
    figura?.destruir();
    figura = montarFigura(overlay.querySelector(".inventario-figura"), { miembro, apariencia: miembro?.apariencia ?? miembro?.base?.apariencia ?? null, equipo: equipoVisible(carga?.objetos ?? [], id => miembro?.recursosEquipo?.[id]), corporacion: miembro?.base?.corporacion ?? null, idFigura: miembro?.base?.id ?? null, onApariencia: cambios => { const a = establecerApariencia(miembroId, cambios); if (miembro?.base) guardarApariencia(miembro.base, a); } });
    const imagenRetrato = overlay.querySelector(".inventario-figura img");
    if (imagenRetrato) {
      const retirarImagenRota = () => imagenRetrato.remove();
      imagenRetrato.addEventListener("error", retirarImagenRota, { once: true });
      if (imagenRetrato.complete && imagenRetrato.naturalWidth === 0) retirarImagenRota();
    }

    overlay.querySelector(".inventario-cerrar").addEventListener("click", cerrar);
    overlay.querySelectorAll("[data-miembro]").forEach(btn => btn.addEventListener("click", () => { miembroId = btn.dataset.miembro; instanciaSeleccionada = null; mensaje = `Mostrando la dotación de ${state.partyMembers[miembroId].base.nombre}.`; render(); }));
    overlay.querySelectorAll("[data-instancia]").forEach(btn => btn.addEventListener("click", () => { instanciaSeleccionada = btn.dataset.instancia; mensaje = "Objeto seleccionado."; render(); overlay.querySelector("[data-accion-estado]")?.focus(); }));
    overlay.querySelectorAll("[data-accion-estado]").forEach(btn => btn.addEventListener("click", () => {
      const actual = inventarioDetallado(miembroId, miembro).find(item => item.instanciaId === instanciaSeleccionada);
      if (!actual) return;
      const estado = btn.dataset.accionEstado;
      const prueba = comprobarEstadoEquipo(miembroId, actual.item, estado, actual.indice);
      if (!prueba.ok) { mensaje = aviso = prueba.motivos.join(" "); return render(); }
      const cuestaAccion = R.accionParaSacar(actual.obj, !!opciones.enCombate) && estado !== "guardado";
      establecerEstadoEquipo(miembroId, actual.item, estado, actual.indice);
      opciones.onCambio?.(miembroId);
      if (cuestaAccion) opciones.onAccion?.({ miembroId, item: actual.item, motivo: "sacar de la mochila" });
      mensaje = `${actual.item}: ${btn.textContent.toLocaleLowerCase("es")}.${cuestaAccion ? " Te ha costado una acción." : ""}`;
      if (cuestaAccion) aviso = "Sacarlo de la mochila te ha costado una acción.";
      render();
    }));
    overlay.querySelector("[data-suelo]")?.addEventListener("click", () => {
      const id = `suelo:${state.escena ?? "aqui"}`;
      overlay.hidden = true;
      import("./registroCaidos.js").then(({ mostrarRegistro }) => mostrarRegistro({
        caidoId: id, ficha: null, nombre: "el suelo", modo: opciones.enCombate ? "combate" : "calma", miembroId,
        onFin: () => { overlay.hidden = false; opciones.onCambio?.(miembroId); render(); }
      }));
    });
    overlay.querySelector("[data-taller]")?.addEventListener("click", () => {
      const inst = instanciaSeleccionada; overlay.hidden = true;
      mostrarTaller(miembroId, inst, () => { overlay.hidden = false; mensaje = descripcionMontada(miembroId, inst) || "Objeto seleccionado."; opciones.onCambio?.(miembroId); render(); });
    });
    overlay.querySelector("[data-piezas]")?.addEventListener("click", () => {
      overlay.hidden = true; const volver = () => { overlay.hidden = false; mensaje = "Objeto seleccionado."; opciones.onCambio?.(miembroId); render(); };
      mostrarPiezas(miembroId, instanciaSeleccionada, carga?.objetos ?? [], volver).catch(e => { console.warn("piezas de la armadura:", e); volver(); });
    });
    overlay.querySelector("[data-cargador]")?.addEventListener("click", () => {
      const r = usarCargador(miembroId, instanciaSeleccionada);
      if (r.ok) { instanciaSeleccionada = null; mensaje = `Cargador puesto en ${r.arma}. Lo que tenía dentro pasa a la reserva.`; opciones.onCambio?.(miembroId); } else mensaje = aviso = r.motivo;
      render();
    });
    overlay.querySelector("[data-soltar]")?.addEventListener("click", () => {
      const actual = inventarioDetallado(miembroId, miembro).find(item => item.instanciaId === instanciaSeleccionada);
      if (!actual) return;
      dejarEnSuelo(miembroId, actual.item, actual.indice);
      opciones.onCambio?.(miembroId);
      mensaje = `${actual.item} queda en el suelo. Se puede recoger registrando la zona.`;
      instanciaSeleccionada = null;
      render();
    });
    overlay.querySelectorAll("[data-transferir-a]").forEach(btn => btn.addEventListener("click", () => {
      const actual = inventarioDetallado(miembroId, miembro).find(item => item.instanciaId === instanciaSeleccionada);
      if (!actual) return;
      const destino = btn.dataset.transferirA;
      if (transferirEquipo(miembroId, destino, actual.item, actual.indice)) {
        mensaje = `${actual.item} transferido a ${state.partyMembers[destino].base.nombre}.`;
        opciones.onCambio?.(miembroId); opciones.onCambio?.(destino);
        instanciaSeleccionada = null;
      } else mensaje = aviso = `${state.partyMembers[destino].base.nombre} no puede cargarlo: pasaría de su carga máxima.`;
      render();
    }));
  }

  overlay.addEventListener("pointerdown", event => { if (event.target === overlay) cerrar(); });
  document.addEventListener("keydown", function alTeclado(event) {
    if (!overlay.isConnected) return document.removeEventListener("keydown", alTeclado);
    if (event.key === "Escape") return cerrar();
    if (event.key !== "Tab") return;
    const focos = [...overlay.querySelectorAll("button:not([disabled]), select:not([disabled])")];
    const primero = focos[0], ultimo = focos.at(-1);
    if (event.shiftKey && document.activeElement === primero) { event.preventDefault(); ultimo?.focus(); }
    else if (!event.shiftKey && document.activeElement === ultimo) { event.preventDefault(); primero?.focus(); }
  });
  render();
  overlay.querySelector(".inventario-cerrar")?.focus();
}
