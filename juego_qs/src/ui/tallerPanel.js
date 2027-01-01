// tallerPanel.js — el taller desde el inventario. Dibuja y tira; lo que pasa lo decide data/tallerPartida.js.
import { TALLER as T } from "../rules/reglasComun.js";
import * as P from "../data/tallerPartida.js";
import { obtenerMiembro } from "../gameState.js";
import { mostrarTirada } from "./rollDisplay.js";

const EFECTO = {
  mira: "Permite Apuntar hasta 50 m.", teleobjetivo: "Permite Apuntar a más de 50 m.", zoom: "Permite Apuntar hasta 50 m, con +1 éxito al hacerlo.",
  visor: "Quita el −30 de la oscuridad total. En PREDATOR I ningún combate es a oscuras.", arma_dano: "+1 al daño base.", municion: "Un cargador lleno para esta arma."
};
const SIN_EFECTO = "Experimental: se graba, se paga y se recarga, pero su efecto aún no cuenta.", CON_EFECTO = "Experimental. Cuenta en combate mientras está encendida.", EN_ESCENA = "Experimental. Cuenta en las tiradas que hagas antes de que pase el tiempo.";
const PROPIO = { luz: "Experimental. En combate solo cuenta a oscuras: quita el −30 contra quien esté dentro de la luz, y también contra quien la lleva.", silencio: "Experimental. En PREDATOR I nadie se guía por el oído y todavía no cambia nada.", resistencia: "Experimental. En combate se suma a la armadura, solo en esa zona." };
const efectoDe = runa => PROPIO[runa] ?? efectoComun(runa), efectoComun = runa => P.cuentaEnCombate(runa) ? CON_EFECTO : P.tieneEfecto(runa) ? EN_ESCENA : SIN_EFECTO;
const rato = m => m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`;
const nodo = (tipo, texto, clase) => { const e = document.createElement(tipo); if (texto != null) e.textContent = texto; if (clase) e.className = clase; return e; };

export function mostrarTaller(miembroId, inst, alCerrar) {
  const capa = nodo("div", null, "inventario-overlay taller-partida"), caja = nodo("section", null, "inventario-panel"); capa.append(caja); document.body.append(capa);
  capa.setAttribute("role", "dialog"); capa.setAttribute("aria-modal", "true"); capa.setAttribute("aria-label", "Taller");
  let mensaje = "", estado = null, zonaElegida = "Pecho";
  const cerrar = () => { capa.remove(); document.removeEventListener("keydown", tecla, true); alCerrar?.(); };
  const tecla = e => { if (capa.hidden) return; if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cerrar(); } };
  document.addEventListener("keydown", tecla, true);

  function pinta() {
    const m = obtenerMiembro(miembroId), i = m.inventarioInstancias.indexOf(inst), arma = m.inventario[i], esArma = !!m.inventarioRefs[i]?.startsWith("ranged:"), quien = P.armero(), p = P.proyectoDe(inst);
    const cab = nodo("header", null, "inventario-cabecera"), t = nodo("div"); t.append(nodo("h2", `Taller · ${arma}`), nodo("p", `Experimental. ${!quien ? "Nadie puede trabajar" : esArma ? `Trabaja ${quien.nombre}, Armería ${quien.valor}` : "Aquí se inscriben runas"}${quien?.kit ? ", con el kit de herramientas (−10)" : ", sin kit de herramientas"}. Fondos: ${P.fondosTaller()} PC.`));
    const x = nodo("button", "✕", "inventario-cerrar"); x.type = "button"; x.setAttribute("aria-label", "Cerrar el taller"); x.onclick = cerrar; cab.append(t, x);
    const cuerpo = nodo("div", null, "taller-cuerpo"), acciones = nodo("div", null, "inventario-acciones"), boton = (texto, fn) => { const b = nodo("button", texto); b.type = "button"; b.onclick = fn; acciones.append(b); return b; };
    const di = r => { mensaje = r?.ok === false ? `No se puede: ${r.motivo ?? r.motivos.join("; ")}.` : r?.texto ?? ""; pinta(); };
    if (p) {
      cuerpo.append(nodo("h3", `${T.CANON.TRABAJOS[p.trabajo].nombre} · ${T.faseProyecto(p)}`), nodo("p", p.runa ? `${T.previaRuna(p.runa).nombre}${p.runa.zona ? ` · ${p.runa.zona.toLowerCase()}` : ""}: ${T.previaRuna(p.runa).efecto}. ${efectoDe(p.runa.runa)}` : EFECTO[p.trabajo]));
      if (p.tiradas.length) cuerpo.append(nodo("p", `Tiradas: ${p.tiradas.map(q => `${q.tirada} contra ${q.contra}${q.exito ? " ✓" : ""}`).join(" · ")}`));
      if (p.e.fase === "diagnosticado") boton(p.runa ? "Poner más tinta" : "Poner otros materiales", () => di(P.reponer(p)));
      if (p.e.fase === "listo") boton(`Trabajar (${rato(p.presupuesto.minutos)} de juego)`, () => { capa.hidden = true; const d = P.tiradaDe(p);
        mostrarTirada({ ...d, etiquetaHabilidad: T.CANON.TRABAJOS[p.trabajo].nombre, dificultadTexto: "Kit portátil", onResuelto: r => { capa.hidden = false; const y = P.trabajar(p, r); di({ texto: y.hecho ? `Hecho en ${y.minutos} minutos. Falta comprobarlo.` : y.pifia ? p.runa ? "Pifia: la tinta se estropea." : "Pifia: los materiales se estropean." : p.runa ? "No sale. Se pierden las horas; la tinta aguanta." : "No sale. Se pierde el tiempo; los materiales aguantan." }); } }); });
      if (p.e.fase === "reparado") boton("Comprobar y terminar", () => di(P.comprobar(p))); else boton("Dejar el trabajo", () => { P.dejar(p); di({ texto: p.runa ? "Lo dejas. La tinta vuelve al tintero." : "Lo dejas. Los materiales no gastados se guardan para otro trabajo." }); });
    } else {
      const ya = P.descripcionMontada(miembroId, inst); if (ya) cuerpo.append(nodo("p", ya));
      runas(cuerpo, di);
      const lista = nodo("ul", null, "taller-lista");
      for (const k of esArma ? P.TRABAJOS : []) { const F = T.CANON.TRABAJOS[k], no = P.impedimentos(miembroId, inst, k), li = nodo("li"), d = nodo("div"); d.append(nodo("strong", F.nombre), nodo("p", `${EFECTO[k]} Armería ${F.requisito} · ${F.parte ? 10 : F.precio} PC · ${rato(F.horas * 60)}.${F.propuesta ? " Dificultad y horas, propuestas." : ""}`)); if (no.length) d.append(nodo("p", `No se puede: ${no.join("; ")}.`, "taller-no"));
        const b = nodo("button", "Empezar"); b.type = "button"; b.disabled = no.length > 0; b.onclick = () => di(P.empezar(miembroId, inst, k)); li.append(d, b); lista.append(li); }
      if (esArma) cuerpo.append(nodo("h3", "Mejoras y munición"), lista);
    }
    boton("Volver al inventario", cerrar); const aviso = nodo("p", mensaje, "inventario-anuncio taller-aviso"); aviso.setAttribute("aria-live", "polite");
    const pie = nodo("section", null, "inventario-operaciones"); pie.append(aviso, acciones); const alto = caja.querySelector(".taller-cuerpo")?.scrollTop ?? 0, estaba = estado; estado = p?.id ?? "lista"; caja.replaceChildren(cab, cuerpo, pie);
    if (estaba === estado) cuerpo.scrollTop = alto; const foco = [...caja.querySelectorAll(".taller-lista button:not([disabled])")].find(b => { const a = b.getBoundingClientRect(), c = cuerpo.getBoundingClientRect(); return a.top >= c.top && a.bottom <= c.bottom; }); (foco ?? acciones.firstChild).focus({ preventScroll: true });   // no se pierde de vista lo que se acaba de tocar
  }
  // Las runas grabadas, con lo que le cuestan a quien lleva el objeto, y las que se pueden inscribir.
  function runas(cuerpo, di) {
    const m = obtenerMiembro(miembroId), L = P.runasDe(miembroId, inst), lista = nodo("ul", null, "taller-lista taller-runas"), fila = (titulo, textos, clase) => { const li = nodo("li", null, clase), d = nodo("div"); d.append(nodo("strong", titulo), ...textos.filter(Boolean).map(t => t.nodeType ? t : nodo("p", t))); li.append(d); lista.append(li); return li; };
    const b = (texto, fn, no) => { const x = nodo("button", texto); x.type = "button"; x.disabled = !!no; x.onclick = fn; return x; };
    for (const r of L) {
      const li = fila(r.nombre, [`${r.efecto}. ${efectoDe(r.runa)}`, r.suya ? `Resuena con ${m.base.nombre}: ${r.coste.pv} PV o ${r.conPd.pd} PD.` : `Resuena con ${r.dueno ?? "otra persona"}. A ${m.base.nombre} le cuesta ${r.coste.pv} PV o ${r.conPd.pd} PD; lleva ${r.van} de 3 activaciones para hacerla suya.`,
        r.activa ? "Encendida: seis asaltos." : r.falta ? `Se recarga en ${rato(r.falta)}.` : `Lista. Recarga: ${rato(r.recarga)}.`], r.activa ? "taller-runa-activa" : null), bs = nodo("div", null, "taller-doble");
      const con = r.runa === "impulso" ? document.createElement("select") : null; if (con) { con.setAttribute("aria-label", "Habilidad Atlética que refuerza"); for (const h of P.ATLETICAS) con.append(new Option(h)); bs.append(con); }
      bs.append(b(`Activar (${r.coste.pv} PV)`, () => di(P.activarRuna(miembroId, inst, r.id, 0, con?.value)), r.falta)); if (P.pdDe(m) >= r.conPd.pd) bs.append(b(`Activar (${r.conPd.pd} PD)`, () => di(P.activarRuna(miembroId, inst, r.id, r.nivel, con?.value)), r.falta)); li.append(bs);
    }
    for (const { runa, nivel } of P.runasOfrecidas()) {
      const v = P.previaRuna(runa, nivel), no = P.impedimentosRuna(miembroId, inst, runa, nivel, zonaElegida), q = P.herreroRunico(runa, nivel), falta = P.tintaTaller() < v.tinta;
      const li = fila(`Inscribir ${v.nombre}`, [`${v.efecto}. ${q ? `La graba ${q.nombre}, Herrero Rúnico ${q.valor}. ` : ""}${v.tinta} ${v.tinta === 1 ? "uso" : "usos"} de tinta · ${rato(v.minutos)}.`,
        `Al activarla: ${v.pvDueno ? `${m.base.nombre} pagará ${v.pvDueno} PV` : "su dueño, según quien la grabe"}; otra persona, ${v.pvNuevo} PV hasta que resuene. O ${v.pd} PD.`, no.length ? nodo("p", `No se puede: ${no.join("; ")}.`, "taller-no") : null]);
      const zona = runa === "resistencia" ? document.createElement("select") : null;
      if (zona) { zona.setAttribute("aria-label", "Zona de la armadura en la que se graba"); for (const z of P.ZONAS_RUNA) zona.append(new Option(z)); zona.value = zonaElegida; zona.onchange = () => { zonaElegida = zona.value; di({ texto: "" }); }; li.append(zona); }
      li.append(falta && !no.length ? b("Moler una perla", () => di(P.hacerTinta())) : b("Inscribir", () => di(P.empezarRuna(miembroId, inst, runa, nivel, zonaElegida)), no.length));
    }
    cuerpo.append(nodo("h3", "Runas"), nodo("p", `Experimental. Filo, Ímpetu, Paso Ligero, Aguante, Resistencia y, a oscuras, Luz cuentan en combate; se encienden también desde allí. Alerta, Impulso y Aguante, en las tiradas que hagas antes de que pase el tiempo. Silencio aún no tiene efecto aquí.${P.tintaTaller() ? ` Tinta: ${P.tintaTaller()} usos.` : ""}${P.pdDe(m) ? ` ${m.base.nombre} lleva ${P.pdDe(m)} PD en perlas.` : ""}`), lista);
  }
  pinta();
}
