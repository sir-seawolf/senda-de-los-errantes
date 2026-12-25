// Editor de aspecto (creación física de humanos): cuerpo, estatura, peso, complexión, piel, pelo, peinado, ojos y
// ropa, con vista previa de piezas de equipo y acabados corporativos. Monta el mismo visor 3D que la pantalla de
// equipo (visor3d.js, sin sus controles) y guarda solo apariencia (src/data/aparienciaStore.js): nunca toca reglas.
// Los rangos los acotan las reglas del personaje (raza, Grande/Pequeño: src/data/apariencia.js).
import { montarFigura } from "./visorPersonaje.js";
import "./visor3d.js";
import { COMPLEXIONES, PEINADOS, TONOS_PIEL, TONOS_PELO, TONOS_OJOS, reglasDeAspecto, rangosAspecto, rangoPeso, normalizarApariencia } from "../../data/apariencia.js";
import { leerApariencia, guardarApariencia } from "../../data/aparienciaStore.js";

const APARIENCIA = new URL("../../data/shared/apariencia_equipo.json", import.meta.url).href;
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** ¿Tiene creación física en este incremento? Solo humanos (sin raza declarada cuenta como humano, como hasta ahora). */
export function admiteEditorAspecto(personaje) { return reglasDeAspecto(personaje).humano; }

function muestras(nombre, tonos, actual, etiqueta) {
  return `<fieldset class="ea-muestras"><legend>${etiqueta}</legend>
    <button type="button" class="ea-muestra ea-muestra-nada" data-campo="${nombre}" data-valor="" aria-pressed="${!actual}" title="Como venga en la ropa">—</button>
    ${tonos.map(t => `<button type="button" class="ea-muestra" data-campo="${nombre}" data-valor="${t}" aria-pressed="${actual === t}" style="--muestra:${t}" aria-label="${etiqueta} ${t}"></button>`).join("")}
    <label class="ea-libre" title="Otro color"><input type="color" data-campo-libre="${nombre}" value="${actual ?? tonos[Math.floor(tonos.length / 2)]}"><span class="sr-only">Otro color</span></label>
  </fieldset>`;
}

/**
 * Abre el editor sobre la página. personaje: ficha base ({ id, nombre, raza?, tamano?, origen, corporacion? }).
 * onGuardar(apariencia) se llama tras guardar. Devuelve una promesa que se resuelve al cerrar.
 */
export function abrirEditorAspecto(personaje, { onGuardar } = {}) {
  return new Promise(resolve => {
    const reglas = reglasDeAspecto(personaje), previo = document.activeElement;
    const guardada = leerApariencia(personaje);
    let borrador = { ...guardada }, prueba = { piezas: [] }, ap = null, figura = null;
    const overlay = document.createElement("div");
    overlay.className = "editor-aspecto"; overlay.setAttribute("role", "dialog"); overlay.setAttribute("aria-modal", "true"); overlay.setAttribute("aria-labelledby", "ea-titulo");
    document.body.appendChild(overlay);

    // sin cuerpo guardado, el de su ficha (apariencia_equipo.json): el mismo que dibuja el visor (vestuario())
    const cuerpo = () => borrador.cuerpo ?? ap?.personajes?.[personaje.id]?.cuerpo ?? "cuerpo_hombre";
    const nota = () => {
      const r = rangosAspecto(reglas, cuerpo()).altura;
      return reglas.tamano ? `${reglas.tamano} (mérito de tu ficha): estatura entre ${r.min} y ${r.max} cm.` : `Estatura humana corriente: ${r.min}–${r.max} cm. Ser Grande o Pequeño es un mérito de la ficha, no de este aspecto.`;
    };
    function formulario() {
      const r = rangosAspecto(reglas, cuerpo()).altura, altura = borrador.altura ?? r.defecto, p = rangoPeso(altura), peso = borrador.peso ?? p.defecto;
      const pieles = Object.entries(ap?.pieles ?? {}), paletas = Object.entries(ap?.skins ?? {}).filter(([k]) => !k.startsWith("_")), piezas = Object.entries(ap?.piezas ?? {});
      return `
        <fieldset class="ea-cuerpo"><legend>Cuerpo</legend>
          <label><input type="radio" name="cuerpo" value="cuerpo_hombre" ${cuerpo() === "cuerpo_hombre" ? "checked" : ""}> Masculino</label>
          <label><input type="radio" name="cuerpo" value="cuerpo_mujer" ${cuerpo() === "cuerpo_mujer" ? "checked" : ""}> Femenino</label>
        </fieldset>
        <label class="ea-rango">Estatura <input type="range" name="altura" min="${r.min}" max="${r.max}" step="1" value="${altura}"><output>${altura} cm</output></label>
        <label class="ea-rango">Peso <input type="range" name="peso" min="${p.min}" max="${p.max}" step="1" value="${peso}"><output>${peso} kg</output></label>
        <label>Complexión <select name="complexion">${Object.entries(COMPLEXIONES).map(([k, c]) => `<option value="${k}" ${k === (borrador.complexion ?? "media") ? "selected" : ""}>${c.nombre}</option>`).join("")}</select></label>
        <p class="ea-nota">${esc(nota())}</p>
        ${muestras("piel", TONOS_PIEL, borrador.piel, "Piel")}
        ${muestras("pelo", TONOS_PELO, borrador.pelo, "Pelo")}
        <label>Peinado <select name="peinado">${Object.entries(PEINADOS).map(([k, n]) => `<option value="${k}" ${k === (borrador.peinado ?? "de_serie") ? "selected" : ""}>${n}</option>`).join("")}</select></label>
        <label class="ea-check"><input type="checkbox" name="barba" ${borrador.barba ? "checked" : ""}> Barba</label>
        ${muestras("ojos", TONOS_OJOS, borrador.ojos, "Ojos")}
        ${pieles.length ? `<label>Ropa <select name="skin">${pieles.map(([k, n]) => `<option value="${esc(k)}" ${k === borrador.skin ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>` : ""}
        <fieldset class="ea-equipo"><legend>Probar equipo <small>(solo vista previa; lo que lleves lo decide el inventario)</small></legend>
          <div class="ea-chips">${piezas.map(([k, n]) => `<button type="button" data-probar="${esc(k)}" aria-pressed="${prueba.piezas.includes(k)}">${esc(n)}</button>`).join("")}</div>
          <label>Acabado <select name="paleta">${paletas.map(([k, s]) => `<option value="${esc(k)}" ${k === (borrador.paleta ?? personaje.corporacion?.toLowerCase?.() ?? "ninguna") ? "selected" : ""}>${esc(s.nombre ?? k)}</option>`).join("")}</select></label>
        </fieldset>`;
    }
    overlay.innerHTML = `<div class="ea-panel">
        <header><h2 id="ea-titulo">Aspecto de ${esc(personaje.nombre ?? "tu personaje")}</h2><p>Solo cómo se ve: sus reglas no cambian.</p></header>
        <div class="ea-cuerpo-vista">
          <div class="ea-figura inventario-figura"></div>
          <div class="ea-encuadres" role="group" aria-label="Encuadre">
            <button type="button" data-encuadre="cuerpo">Cuerpo</button><button type="button" data-encuadre="torso">Equipo</button><button type="button" data-encuadre="cara">Cara</button>
          </div>
        </div>
        <form class="ea-form" novalidate></form>
        <footer><button type="button" data-accion="restablecer">Restablecer</button><button type="button" data-accion="cancelar">Cancelar</button><button type="button" class="ea-guardar" data-accion="guardar">Guardar aspecto</button></footer>
      </div>`;
    const form = overlay.querySelector(".ea-form");
    const vestir = () => figura?.actualizar({ apariencia: borrador, prueba });
    const repintar = () => { form.innerHTML = formulario(); };
    const cerrar = valor => { figura?.destruir(); overlay.remove(); document.removeEventListener("keydown", teclas); previo?.focus?.(); resolve(valor); };
    const teclas = e => { if (e.key === "Escape") cerrar(null); };
    document.addEventListener("keydown", teclas);

    form.addEventListener("input", e => {
      const t = e.target;
      if (t.name === "altura" || t.name === "peso") {
        borrador[t.name] = +t.value; t.nextElementSibling.textContent = `${t.value} ${t.name === "altura" ? "cm" : "kg"}`;
        if (t.name === "altura") { const p = rangoPeso(+t.value), w = form.elements.peso; w.min = p.min; w.max = p.max;
          if (borrador.peso !== undefined) { borrador.peso = Math.min(p.max, Math.max(p.min, borrador.peso)); w.value = borrador.peso; w.nextElementSibling.textContent = `${borrador.peso} kg`; } }
        vestir();
      } else if (t.dataset.campoLibre) { borrador[t.dataset.campoLibre] = t.value; vestir(); }
    });
    form.addEventListener("change", e => {
      const t = e.target;
      if (t.name === "cuerpo") { borrador.cuerpo = t.value; delete borrador.altura; delete borrador.peso; repintar(); }
      else if (t.name === "barba") borrador.barba = t.checked;
      else if (["complexion", "peinado", "skin", "paleta"].includes(t.name)) borrador[t.name] = t.value;
      else if (t.dataset.campoLibre) { borrador[t.dataset.campoLibre] = t.value; repintar(); }
      else return;
      vestir();
    });
    form.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.campo) { if (b.dataset.valor) borrador[b.dataset.campo] = b.dataset.valor; else delete borrador[b.dataset.campo]; }
      else if (b.dataset.probar) { const s = new Set(prueba.piezas); s.has(b.dataset.probar) ? s.delete(b.dataset.probar) : s.add(b.dataset.probar); prueba = { piezas: [...s] }; if (s.size) figura?.encuadre?.("cuerpo"); }
      else return;
      const foco = b.dataset.campo ? `[data-campo="${b.dataset.campo}"][data-valor="${b.dataset.valor}"]` : `[data-probar="${b.dataset.probar}"]`;
      repintar(); form.querySelector(foco)?.focus(); vestir();
    });
    overlay.querySelector(".ea-encuadres").addEventListener("click", e => { const m = e.target.closest("[data-encuadre]")?.dataset.encuadre; if (m) figura?.encuadre?.(m); });
    overlay.querySelector("footer").addEventListener("click", async e => {
      const accion = e.target.closest("[data-accion]")?.dataset.accion;
      if (accion === "cancelar") cerrar(null);
      else if (accion === "restablecer") { borrador = { ...guardada }; prueba = { piezas: [] }; repintar(); vestir(); }
      else if (accion === "guardar") {
        e.target.disabled = true;
        const limpia = normalizarApariencia(borrador, reglas);
        borrador = limpia; prueba = null;
        try { await figura?.fijar?.(); } catch (err) { console.warn("editor de aspecto: sin imágenes", err); }
        const ok = guardarApariencia(personaje, limpia);
        if (!ok) { e.target.disabled = false; overlay.querySelector("header p").textContent = "No se pudo guardar en este navegador (almacenamiento local)."; return; }
        onGuardar?.(ok); cerrar(ok);
      }
    });

    fetch(APARIENCIA).then(r => r.json()).catch(() => ({})).then(datos => {
      ap = datos; repintar();
      figura = montarFigura(overlay.querySelector(".ea-figura"), { miembro: { id: personaje.id }, apariencia: borrador, equipo: [], corporacion: personaje.corporacion ?? null, prueba, controles: false, idFigura: personaje.id });
      form.querySelector("input, select, button")?.focus();
    });
  });
}
