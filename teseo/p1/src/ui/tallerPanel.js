// tallerPanel.js — el taller desde el inventario. Dibuja y tira; lo que pasa lo decide data/tallerPartida.js.
import { TALLER as T } from "../rules/reglasComun.js";
import * as P from "../data/tallerPartida.js";
import { obtenerMiembro } from "../gameState.js";
import { mostrarTirada } from "./rollDisplay.js";

const EFECTO = {
  mira: "Permite Apuntar hasta 50 m.", teleobjetivo: "Permite Apuntar a más de 50 m.", zoom: "Permite Apuntar hasta 50 m, con +1 éxito al hacerlo.",
  visor: "Quita el penalizador por oscuridad. Aún no se nota: los combates de esta aventura no aplican oscuridad.", arma_dano: "+1 al daño base.", municion: "Un cargador lleno para esta arma."
};
const rato = m => m < 60 ? `${m} min` : `${m / 60} h`;
const nodo = (tipo, texto, clase) => { const e = document.createElement(tipo); if (texto != null) e.textContent = texto; if (clase) e.className = clase; return e; };

export function mostrarTaller(miembroId, inst, alCerrar) {
  const capa = nodo("div", null, "inventario-overlay taller-partida"), caja = nodo("section", null, "inventario-panel"); capa.append(caja); document.body.append(capa);
  capa.setAttribute("role", "dialog"); capa.setAttribute("aria-modal", "true"); capa.setAttribute("aria-label", "Taller");
  let mensaje = "";
  const cerrar = () => { capa.remove(); document.removeEventListener("keydown", tecla, true); alCerrar?.(); };
  const tecla = e => { if (capa.hidden) return; if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cerrar(); } };
  document.addEventListener("keydown", tecla, true);

  function pinta() {
    const m = obtenerMiembro(miembroId), arma = m.inventario[m.inventarioInstancias.indexOf(inst)], quien = P.armero(), p = P.proyectoDe(inst);
    const cab = nodo("header", null, "inventario-cabecera"), t = nodo("div"); t.append(nodo("h2", `Taller · ${arma}`), nodo("p", `Experimental. ${quien ? `Trabaja ${quien.nombre}, Armería ${quien.valor}` : "Nadie puede trabajar"}${quien?.kit ? ", con el kit de herramientas (−10)" : ", sin kit de herramientas"}. Fondos: ${P.fondosTaller()} PC.`));
    const x = nodo("button", "✕", "inventario-cerrar"); x.type = "button"; x.setAttribute("aria-label", "Cerrar el taller"); x.onclick = cerrar; cab.append(t, x);
    const cuerpo = nodo("div", null, "taller-cuerpo"), acciones = nodo("div", null, "inventario-acciones"), boton = (texto, fn) => { const b = nodo("button", texto); b.type = "button"; b.onclick = fn; acciones.append(b); return b; };
    const di = r => { mensaje = r?.ok === false ? `No se puede: ${r.motivo ?? r.motivos.join("; ")}.` : r?.texto ?? ""; pinta(); };
    if (p) {
      cuerpo.append(nodo("h3", `${T.CANON.TRABAJOS[p.trabajo].nombre} · ${T.faseProyecto(p)}`), nodo("p", EFECTO[p.trabajo]));
      if (p.tiradas.length) cuerpo.append(nodo("p", `Tiradas: ${p.tiradas.map(q => `${q.tirada} contra ${q.contra}${q.exito ? " ✓" : ""}`).join(" · ")}`));
      if (p.e.fase === "diagnosticado") boton("Poner otros materiales", () => di(P.reponer(p)));
      if (p.e.fase === "listo") boton(`Trabajar (${rato(p.presupuesto.minutos)} de juego)`, () => { capa.hidden = true; const d = P.tiradaDe(p);
        mostrarTirada({ ...d, etiquetaHabilidad: T.CANON.TRABAJOS[p.trabajo].nombre, dificultadTexto: "Kit portátil", onResuelto: r => { capa.hidden = false; const y = P.trabajar(p, r); di({ texto: y.hecho ? `Hecho en ${y.minutos} minutos. Falta comprobarlo.` : y.pifia ? "Pifia: los materiales se estropean." : "No sale. Se pierde el tiempo; los materiales aguantan." }); } }); });
      if (p.e.fase === "reparado") boton("Comprobar y terminar", () => di(P.comprobar(p))); else boton("Dejar el trabajo", () => { P.dejar(p); di({ texto: "Lo dejas. Los materiales no gastados se guardan para otro trabajo." }); });
    } else {
      const ya = P.descripcionMontada(miembroId, inst); if (ya) cuerpo.append(nodo("p", ya));
      const lista = nodo("ul", null, "taller-lista");
      for (const k of P.TRABAJOS) { const F = T.CANON.TRABAJOS[k], no = P.impedimentos(miembroId, inst, k), li = nodo("li"), d = nodo("div"); d.append(nodo("strong", F.nombre), nodo("p", `${EFECTO[k]} Armería ${F.requisito} · ${F.parte ? 10 : F.precio} PC · ${rato(F.horas * 60)}.${F.propuesta ? " Dificultad y horas, propuestas." : ""}`)); if (no.length) d.append(nodo("p", `No se puede: ${no.join("; ")}.`, "taller-no"));
        const b = nodo("button", "Empezar"); b.type = "button"; b.disabled = no.length > 0; b.onclick = () => di(P.empezar(miembroId, inst, k)); li.append(d, b); lista.append(li); }
      cuerpo.append(lista);
    }
    boton("Volver al inventario", cerrar); const aviso = nodo("p", mensaje, "inventario-anuncio"); aviso.setAttribute("aria-live", "polite");
    const pie = nodo("section", null, "inventario-operaciones"); pie.append(aviso, acciones); caja.replaceChildren(cab, cuerpo, pie); (caja.querySelector(".taller-lista button:not([disabled])") ?? acciones.firstChild).focus();
  }
  pinta();
}
