// Panel común «Registrar»: el mismo para el combate del QS, el táctico y lo que venga. No decide nada por su cuenta:
// el plan sale de rules/reglas.js (planRegistro, vistaRegistro), el botín de rules/catalogoEquipo.js (botinDe) y lo que
// se coge entra en el inventario de gameState (ejecutarRegistro → recogerBotin), donde quepa. Una tirada de Alerta como mucho.
import R from "../rules/reglasComun.js";
import { state, abrirRegistro, planDeRegistro, ejecutarRegistro, obtenerMiembro, miembrosDisponibles, integrantes } from "../gameState.js";
import { valorDeHabilidad } from "../rules/skills.js";
import { mostrarTirada } from "./rollDisplay.js";

const ACCESO_TEXTO = { directo: "Se coge", tirada: "Alerta", no: "No" };
const UBICACION = { mochila: "a la mochila", colgado: "colgado", mano: "en la mano", funda: "a la funda", puesta: "puesto", fondos: "al fondo común" };
const escapar = t => String(t ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

// opciones: { caidoId, ficha, nombre, modo: "calma" | "combate", miembroId, escenaId, onFin(salida) }
// En combate es una acción completa: quien registra es el que actúa y no se elige. onFin recibe el resumen (o null si se cancela).
export function mostrarRegistro({ caidoId, ficha, nombre, modo = "calma", miembroId = state.playerCharacterId, escenaId = null, onFin }) {
  abrirRegistro(caidoId, ficha, nombre);
  const enCombate = modo === "combate";
  let quien = miembroId;
  const overlay = document.createElement("div");
  overlay.className = "inventario-overlay registro-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", `Registrar a ${nombre}`);
  document.body.appendChild(overlay);
  let hecho = null;
  const cerrar = salida => { if (!overlay.isConnected) return; overlay.remove(); onFin?.(salida); };

  function filaPlan(p) {
    const extra = p.acceso === "tirada" ? ` ${p.modificador ? (p.modificador > 0 ? "+" : "") + p.modificador : ""}` : "";
    return `<li class="registro-pieza registro-${p.acceso}"><span>${escapar(p.nombre)}</span><small>${p.acceso === "no" ? escapar(p.motivo ?? "No") : ACCESO_TEXTO[p.acceso] + extra}</small></li>`;
  }

  function renderPlan() {
    const plan = R.vistaRegistro(planDeRegistro(caidoId, quien, modo));
    const companeros = enCombate ? [] : miembrosDisponibles(integrantes().map(m => m.baseId));
    overlay.innerHTML = `<section class="inventario-panel registro-panel">
      <header class="inventario-cabecera"><div><h2>Registrar · ${escapar(nombre)}</h2>
        <p>${enCombate ? "Acción completa, con prisa: lo que está a la vista pide Alerta −20 y lo escondido no se encuentra." : "Con calma: lo que está a la vista se coge; lo escondido pide Alerta."}</p></div>
        <button class="inventario-cerrar" type="button" aria-label="Cerrar"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4 4 16"/></svg></button></header>
      ${companeros.length > 1 ? `<nav class="inventario-miembros" aria-label="Quién registra">${companeros.map(m => `<button type="button" data-quien="${escapar(m.baseId)}" class="${m.baseId === quien ? "activo" : ""}" aria-current="${m.baseId === quien}"><span>${escapar(m.base.nombre)}</span><small>Alerta ${valorDeHabilidad(m.habilidades, "Alerta")?.valor ?? "—"}</small></button>`).join("")}</nav>` : ""}
      <div class="registro-cuerpo">${plan.length ? `<ul class="registro-lista">${plan.map(filaPlan).join("")}</ul>` : '<p class="inventario-vacio">No queda nada que llevarse.</p>'}</div>
      <footer class="inventario-operaciones registro-pie"><div class="inventario-seleccion"><strong>${escapar(obtenerMiembro(quien)?.base?.nombre ?? "")}</strong><span class="instruccion">Lo que no te quepa se queda en el suelo.</span></div>
        <div class="inventario-acciones">${plan.some(p => p.acceso !== "no") ? `<button type="button" data-registrar>${enCombate ? "Registrar · acción completa" : "Registrar"}</button>` : ""}<button type="button" data-cancelar>${plan.length ? "Dejarlo" : "Cerrar"}</button></div></footer>
    </section>`;
    overlay.querySelector(".inventario-cerrar").addEventListener("click", () => cerrar(null));
    overlay.querySelector("[data-cancelar]").addEventListener("click", () => cerrar(null));
    overlay.querySelectorAll("[data-quien]").forEach(b => b.addEventListener("click", () => { quien = b.dataset.quien; renderPlan(); }));
    overlay.querySelector("[data-registrar]")?.addEventListener("click", registrar);
    overlay.querySelector("[data-registrar]")?.focus();
  }

  function registrar() {
    const plan = planDeRegistro(caidoId, quien, modo);
    if (!R.necesitaTirada(plan)) return resumen(ejecutarRegistro(caidoId, quien, modo, null, 0));
    const actor = obtenerMiembro(quien);
    const alerta = valorDeHabilidad(actor?.habilidades ?? {}, "Alerta") ?? { skillId: "Alerta", valor: 0 };
    // La tirada muestra el −20 de la prisa; luego cada pieza aplica su propio modificador sobre la Alerta sin él.
    const mostrada = enCombate ? R.REGISTRO.prisa : 0;
    overlay.hidden = true;
    mostrarTirada({
      actorId: quien, etiquetaHabilidad: "Alerta · registrar", skillId: alerta.skillId, habilidadBase: alerta.valor,
      dificultad: mostrada, dificultadTexto: enCombate ? "Con prisa" : "Buscando con calma", escenaId,
      onResuelto: res => { overlay.hidden = false; resumen(ejecutarRegistro(caidoId, quien, modo, res.tirada, res.habilidadEfectiva - mostrada)); }
    });
  }

  function resumen(s) {
    hecho = s;
    const lineas = [
      ...s.cogidas.map(c => `<li class="registro-pieza registro-directo"><span>${escapar(c.nombre)}</span><small>${UBICACION[c.estado === "guardado" ? "mochila" : c.estado === "en_uso" ? "mano" : c.estado] ?? escapar(c.estado)}</small></li>`),
      ...s.ocultasEncontradas.map(n => `<li class="registro-pieza registro-hallazgo"><span>${escapar(n)}</span><small>Estaba escondido</small></li>`),
      ...s.noCaben.map(c => `<li class="registro-pieza registro-no"><span>${escapar(c.nombre)}</span><small>No cabe · se queda en el suelo</small></li>`),
      ...s.noDisponibles.map(c => `<li class="registro-pieza registro-no"><span>${escapar(c.nombre)}</span><small>${escapar(c.motivo)}</small></li>`)
    ];
    const pasadas = s.pasadas ? `<p class="registro-nota">${enCombate ? `Con las prisas se te ${s.pasadas === 1 ? "pasa una cosa" : `pasan ${s.pasadas} cosas`}. Seguirán ahí después del combate.` : "No encuentras nada más."}</p>` : "";
    overlay.querySelector(".registro-cuerpo").innerHTML = `${lineas.length ? `<ul class="registro-lista">${lineas.join("")}</ul>` : '<p class="inventario-vacio">No te llevas nada.</p>'}${pasadas}`;
    overlay.querySelector(".inventario-acciones").innerHTML = `<button type="button" data-organizar>Organizar equipo</button><button type="button" data-hecho>Hecho</button>`;
    overlay.querySelector("[data-hecho]").addEventListener("click", () => cerrar(s));
    overlay.querySelector("[data-organizar]").addEventListener("click", () => { cerrar(s); import("./inventoryManager.js").then(m => m.mostrarGestorInventario(quien, { enCombate })); });
    overlay.querySelector(".inventario-cerrar").onclick = () => cerrar(s);
    overlay.querySelector("[data-hecho]").focus();
  }

  overlay.addEventListener("keydown", e => { if (e.key === "Escape") cerrar(hecho); });
  renderPlan();
}
