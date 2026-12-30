// Ayudas de reglas en el momento de usarlas: cada una sale la primera vez y todas se pueden quitar. No tiran, no gastan nada y
// no cambian ninguna decisión. Se recuerda en este navegador, fuera de la partida: no es estado del juego.
const CLAVE = "la_senda_ayudas_v1";
const TEXTOS = {
  ejecutor: () => "Elige quién lo intenta. Tirará un d100 y lo conseguirá si saca su objetivo o menos. El objetivo ya incluye la dificultad y su estado.",
  ayudantes: () => "Quien ayuda también tira. Se cuentan los éxitos y los fallos de todos.",
  tirada: ({ nombre, objetivo }) => `${nombre} lo consigue si el dado saca ${objetivo} o menos. El dado se tira una sola vez.`
};
function leer() { try { const d = JSON.parse(globalThis.localStorage?.getItem(CLAVE) || "{}"); return { ocultas: !!d.ocultas, vistas: Array.isArray(d.vistas) ? d.vistas : [] }; } catch { return { ocultas: true, vistas: [] }; } }
function escribir(d) { try { globalThis.localStorage?.setItem(CLAVE, JSON.stringify(d)); } catch { /* sin almacenamiento: se repetirá */ } }

/** Pone la ayuda `clave` en la tarjeta del diálogo, si toca. */
export function ponerAyuda(overlay, clave, datos = {}) {
  const d = leer(), tarjeta = overlay.querySelector?.(".roll-card");
  if (!tarjeta || d.ocultas || d.vistas.includes(clave)) return;
  escribir({ ...d, vistas: [...d.vistas, clave] });
  const caja = document.createElement("div"), texto = document.createElement("p"), quitar = document.createElement("button");
  caja.className = "ayuda-regla"; caja.setAttribute("role", "note");
  texto.textContent = TEXTOS[clave](datos);
  quitar.type = "button"; quitar.textContent = "No mostrar más ayudas";
  quitar.addEventListener("click", () => { escribir({ ...leer(), ocultas: true }); caja.remove(); });
  caja.style.cssText = "margin:8px 0;padding:8px 10px;border-left:3px solid #6fd3ff;background:rgba(111,211,255,.09);font-size:.9em;line-height:1.4";
  texto.style.margin = "0 0 6px"; quitar.style.cssText = "font-size:.85em;padding:4px 8px;display:inline-block;width:auto;margin:0";
  caja.append(texto, quitar);
  tarjeta.children[0]?.after(caja);
}
export function reiniciarAyudas() { escribir({ ocultas: false, vistas: [] }); }
