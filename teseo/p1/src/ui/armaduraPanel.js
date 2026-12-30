// armaduraPanel.js — las piezas de una armadura desde el inventario: de dónde viene cada una y cambio con otra armadura del grupo.
// Dibuja y enseña la vista previa; qué se puede cambiar lo decide data/armaduraPiezas.js. Solo aspecto (TALLER-02, experimental).
import * as A from "../data/armaduraPiezas.js";
import { obtenerMiembro } from "../gameState.js";
import { montarFigura, equipoVisible } from "./personaje/visorPersonaje.js";

const APARIENCIA = new URL("../data/shared/apariencia_equipo.json", import.meta.url).href;
const nodo = (tipo, texto, clase) => { const e = document.createElement(tipo); if (texto != null) e.textContent = texto; if (clase) e.className = clase; return e; };

export async function mostrarPiezas(miembroId, inst, objetos, alCerrar) {
  const ap = await fetch(APARIENCIA).then(r => r.json());
  const capa = nodo("div", null, "inventario-overlay taller-partida piezas-armadura"), caja = nodo("section", null, "inventario-panel"); capa.append(caja); document.body.append(capa);
  capa.setAttribute("role", "dialog"); capa.setAttribute("aria-modal", "true"); capa.setAttribute("aria-label", "Piezas de la armadura");
  const m = obtenerMiembro(miembroId), i = m.inventarioInstancias.indexOf(inst), ref = m.inventarioRefs[i];
  let mensaje = "Elige una pieza de otra armadura igual para ver cómo queda.", prueba = null, figura = null;
  const cerrar = () => { figura?.destruir(); capa.remove(); document.removeEventListener("keydown", tecla, true); alCerrar?.(); };
  const tecla = e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (prueba) cancelar(); else cerrar(); } };
  document.addEventListener("keydown", tecla, true);
  // La armadura se enseña puesta aunque vaya en la mochila; la que lleve ahora se quita solo en esta vista. Sin idFigura: no guarda imágenes.
  const equipo = () => [...equipoVisible(objetos).filter(e => !(e.ranura === "cuerpo" && e.ref?.startsWith("armor:"))),
    { instanciaId: inst, ref, nombre: m.inventario[i], ranura: "cuerpo", piezas: prueba ? A.conPieza(m, inst, prueba.pieza, prueba, ap) : A.conPieza(m, inst, null, null, ap) }];
  const cancelar = () => { prueba = null; mensaje = "Vista previa cancelada. No ha cambiado nada."; pinta(); };

  const cab = nodo("header", null, "inventario-cabecera"), t = nodo("div"); t.append(nodo("h2", `Piezas · ${m.inventario[i]}`), nodo("p", "Experimental. Cambia el aspecto, no el blindaje. Las dos armaduras se conservan."));
  const x = nodo("button", "✕", "inventario-cerrar"); x.type = "button"; x.setAttribute("aria-label", "Cerrar las piezas"); x.onclick = cerrar; cab.append(t, x);
  const cuerpo = nodo("div", null, "taller-cuerpo piezas-cuerpo"), hueco = nodo("div", null, "inventario-figura"), lista = nodo("ul", null, "taller-lista"); cuerpo.append(hueco, lista);
  const pie = nodo("section", null, "inventario-operaciones"), aviso = nodo("p", null, "inventario-anuncio"), acciones = nodo("div", null, "inventario-acciones"); aviso.setAttribute("aria-live", "polite"); pie.append(aviso, acciones);
  caja.append(cab, cuerpo, pie);

  function pinta() {
    const boton = (donde, texto, fn, dato) => { const b = nodo("button", texto); b.type = "button"; if (dato) b.dataset.pieza = dato; b.onclick = fn; donde.append(b); return b; };
    lista.replaceChildren(...A.piezasDe(m, inst, ap).map(p => {
      const li = nodo("li"), d = nodo("div"), otras = A.candidatas(miembroId, inst, p.pieza, ap), ver = prueba?.pieza === p.pieza ? prueba : null, ops = nodo("div", null, "piezas-opciones");
      d.append(nodo("strong", p.nombre), nodo("p", A.descripcionPieza(p, ap))); if (ver) d.append(nodo("p", `Probando la de ${ver.dueno}: ${A.descripcionPieza(ver.registro, ap)}`));
      for (const o of otras) { const b = boton(ops, `Probar la de ${o.dueno}`, () => { prueba = { ...o, registro: o }; mensaje = `Así quedaría con la pieza de ${o.armadura} (${o.dueno}). Aún no has cambiado nada.`; pinta(); }, p.pieza); b.title = A.descripcionPieza(o, ap); b.disabled = ver?.inst === o.inst; }
      li.append(d, ops); return li;
    }));
    if (!A.piezasDe(m, inst, ap).some(p => A.candidatas(miembroId, inst, p.pieza, ap).length)) mensaje = "Nadie del grupo lleva otra armadura igual a esta: no hay piezas que cambiar.";
    acciones.replaceChildren();
    if (prueba) { boton(acciones, "Cambiar la pieza", () => { const r = A.cambiarPieza(miembroId, inst, prueba.pieza, prueba.miembroId, prueba.inst, ap); prueba = null; mensaje = r.ok ? r.texto : `No se puede: ${r.motivo}.`; pinta(); }); boton(acciones, "Cancelar", cancelar); }
    boton(acciones, "Volver al inventario", cerrar); aviso.textContent = mensaje; acciones.firstChild.focus({ preventScroll: true });
    if (figura) figura.actualizar({ equipo: equipo() });
    else figura = montarFigura(hueco, { miembro: m, apariencia: m.apariencia ?? m.base?.apariencia ?? null, equipo: equipo(), corporacion: m.base?.corporacion ?? null, controles: false });
  }
  pinta();
}
