// Preparación de una partida nueva: quién juega, cómo se le ve, quién le acompaña y salida. Vale para cualquier módulo que
// declare `companeros` en su module.json. Trabaja aparte: hasta «empezar» no toca la partida guardada.
import { parejaInicial, errorDeReparto } from "../data/grupo.js";

const CSS = `.prep{display:grid;gap:12px;grid-column:1/-1}.prep .fila{display:flex;gap:8px;flex-wrap:wrap}.prep h3{margin:6px 0 0;font-size:17px;color:#cfd8dc}
.prep .rejilla{display:grid;grid-template-columns:repeat(auto-fill,minmax(172px,1fr));gap:8px}
.prep .persona{display:grid;grid-template-columns:52px 1fr;gap:2px 10px;align-items:start;align-content:start;text-align:left;padding:8px;white-space:normal;height:auto;min-height:68px}
.prep .persona img,.prep .persona .sin{grid-row:1/4;width:52px;height:60px;object-fit:cover;object-position:top;border-radius:4px;background:#26323c;display:grid;place-items:center;font-weight:700;margin:0}
.prep .persona small{font-size:13px;line-height:1.3;opacity:.85;font-weight:500}.prep div.persona{border:1px solid rgba(120,150,170,.35);border-radius:5px;background:rgba(24,33,42,.7)}
.prep div.persona.tu{border-color:#ffb648}.prep .persona button{grid-column:2;justify-self:start;font-size:14px;padding:4px 10px;margin-top:4px}
.prep p{margin:0;line-height:1.45}.prep .entrada{font-size:20px;line-height:1.4}.prep .aviso{border-left:3px solid #ffb648;padding:6px 10px;background:rgba(255,182,72,.08)}
.prep .pri{background:#ffb648!important;color:#1a1206!important;border-color:#ffd592!important}.prep .pasos{font-size:13px;opacity:.75}`;

const nodo = (tag, texto, clase) => { const n = document.createElement(tag); if (texto) n.textContent = texto; if (clase) n.className = clase; return n; };

// Lo que el grupo sabe hacer, con sus habilidades reales. Orienta; no exige a nadie ni anticipa la aventura.
const CAMPOS = {
  combate: h => /^(Distancia|Arma CC|Sin Armas)/.test(h),
  técnica: h => /^(Tecnológica|Electrónica|Mecánica|Seguridad|Ciber)/.test(h),
  "atención sanitaria": h => /^(Primeros Auxilios|Diagnóstico|Instrumental)/.test(h),
  "trato con la gente": h => /^(Persuasión|Social|Bajos Fondos|Liderazgo)/.test(h)
};
export function variedadDelGrupo(personas) {
  const mejor = f => Math.max(0, ...personas.flatMap(p => Object.entries(p.habilidades ?? {}).filter(([h]) => f(h)).map(([, v]) => v)));
  const r = Object.entries(CAMPOS).map(([campo, f]) => [campo, mejor(f)]);
  return { fuertes: r.filter(([, v]) => v >= 45).map(([c]) => c), flojos: r.filter(([, v]) => v < 45).map(([c]) => c) };
}

/** Choque concreto entre una ficha propia y el entorno del módulo, o null. No corrige la ficha: ofrece otra. */
export function choqueConElEntorno(pj, entorno) {
  if (!entorno || pj.origen !== "importado") return null;
  if (entorno.soloHumanos && pj.raza && !/^humano/i.test(pj.raza)) return `${pj.nombre} es ${pj.raza}, y en este barrio solo se conoce a humanos.`;
  const p = (entorno.profesionesIncompatibles ?? []).find(x => (pj.rol ?? "").split(" / ").includes(x));
  return p ? `${pj.nombre} tiene la profesión ${p}, y aquí nadie conoce todavía el Mosaico.` : null;
}

/**
 * opciones: { config, candidatos, titulo(h,p), retratoDe(pj), guardado, onContinuar, onEmpezar(id, companeros), onAspecto(pj), onEquipo(pj),
 *             crear: () => void, preseleccion, avisoCreado, extras: [{ t, fn }] }
 * onEmpezar lanza un error si no puede empezar: la partida anterior sigue como estaba.
 */
export function montarPreparacion(host, o) {
  if (!document.getElementById("prep-css")) { const s = nodo("style", CSS); s.id = "prep-css"; document.head.append(s); }
  const textos = o.config.textos ?? {}, vida = o.config.club ?? {};
  let candidatos = o.candidatos(), pj = null, pareja = [];
  const de = id => candidatos.find(c => c.id === id);
  const propios = () => candidatos.filter(c => c.origen === "importado"), delModulo = () => candidatos.filter(c => c.origen !== "importado");

  function pantalla(h, p, paso) {
    o.titulo(h, p);
    host.replaceChildren();
    const caja = nodo("div", "", "prep");
    if (paso) caja.append(nodo("div", `Paso ${paso} de 4`, "pasos"));
    host.append(caja);
    return caja;
  }
  const boton = (par, t, fn, clase) => { const b = nodo("button", t, clase); b.type = "button"; b.addEventListener("click", fn); par.append(b); return b; };
  function persona(par, p, { fn = null, detalle, tu = false } = {}) {
    const n = nodo(fn ? "button" : "div", "", "persona" + (tu ? " tu" : ""));
    if (fn) { n.type = "button"; n.addEventListener("click", fn); }
    n.dataset.pj = p.id;
    const src = o.retratoDe(p), sin = nodo("span", p.nombre.slice(0, 2).toUpperCase(), "sin");
    if (src) { const i = nodo("img"); i.alt = ""; i.onerror = () => i.replaceWith(sin); i.src = src; n.append(i); } else n.append(sin);
    n.append(nodo("b", tu ? `${p.nombre} · tú` : p.nombre), nodo("small", detalle ?? p.rol));
    par.append(n);
    return n;
  }
  const foco = () => host.querySelector(".pri, button")?.focus({ preventScroll: true });

  function portada() {
    const c = pantalla(textos.titulo ?? "", textos.entrada ?? "");
    c.append(nodo("p", textos.nota ?? "", "pasos"));
    const g = o.guardado;
    if (g) {
      boton(c, "Continuar", o.onContinuar, "pri");
      c.append(nodo("p", `${g.protagonista}${g.grupo.length ? " con " + g.grupo.join(" y ") : ""} · ${g.lugar}`));
    }
    boton(c, "Nueva partida", quien, g ? "" : "pri");
    if (o.extras?.length) { const f = nodo("div", "", "fila"); for (const e of o.extras) boton(f, e.t, e.fn); c.append(f); }
    foco();
  }

  function quien() {
    candidatos = o.candidatos();
    const c = pantalla("¿Con quién vas a jugar?", "", 1);
    const mios = propios();
    if (mios.length) { c.append(nodo("h3", "Mi personaje")); const r = nodo("div", "", "rejilla"); for (const p of mios) persona(r, p, { fn: () => elegir(p.id) }); c.append(r); }
    if (o.crear) { c.append(nodo("h3", mios.length ? "Otro personaje" : "Tu propio personaje")); boton(c, "Crear personaje", o.crear, mios.length ? "" : "pri"); }
    c.append(nodo("h3", "Elegir un pregenerado"));
    const r = nodo("div", "", "rejilla"); for (const p of delModulo()) persona(r, p, { fn: () => elegir(p.id) }); c.append(r);
    boton(c, "Volver", portada);
    host.querySelector("button")?.focus({ preventScroll: true });
  }

  function elegir(id) {
    pj = de(id);
    pareja = parejaInicial(o.config, id, candidatos);
    const choque = choqueConElEntorno(pj, o.config.entorno);
    if (!choque) return aspecto();
    const c = pantalla(pj.nombre, "Este personaje no encaja en esta aventura", 1);
    c.append(nodo("p", choque, "aviso"), nodo("p", "Su ficha es válida y no ha cambiado. Elige otro personaje para esta aventura."));
    boton(c, "Elegir otro", quien, "pri"); foco();
  }

  function aspecto(aviso) {
    pj = de(pj.id);
    const c = pantalla(pj.nombre, "Aspecto y equipo", 2);
    if (aviso) c.append(nodo("p", aviso, "aviso"));
    persona(c, pj, { detalle: pj.rol, tu: true });
    if (pj.origen === "importado") c.append(nodo("p", textos.propio ?? ""));
    const f = nodo("div", "", "fila");
    const volver = async fn => { await fn(pj); candidatos = o.candidatos(); aspecto(); };
    if (o.onAspecto) boton(f, "Cambiar aspecto", () => volver(o.onAspecto));
    if (o.onEquipo) boton(f, "Organizar equipo", () => volver(o.onEquipo));
    if (f.children.length) c.append(f);
    boton(c, "Seguir", () => companeros(), "pri"); boton(c, "Elegir otro personaje", quien); foco();
  }

  function companeros() {
    const c = pantalla("Tus compañeros esta tarde", textos.companeros ?? "", 3);
    const r = nodo("div", "", "rejilla");
    persona(r, pj, { tu: true, detalle: vida[pj.id] ?? pj.rol });
    pareja.forEach((id, i) => {
      const p = de(id), t = persona(r, p, { detalle: vida[id] ?? p.rol });
      if (p.fortaleza) t.append(nodo("small", `Se le da bien: ${p.fortaleza}.`));
      if (delModulo().some(x => x.id !== pj.id && !pareja.includes(x.id))) boton(t, "Cambiar compañero", () => cambiar(i));
    });
    c.append(r);
    const v = variedadDelGrupo([pj, ...pareja.map(de)]);
    if (v.fuertes.length) c.append(nodo("p", `Entre los ${pareja.length + 1} domináis: ${v.fuertes.join(", ")}.${v.flojos.length ? ` Vais más justos en: ${v.flojos.join(", ")}.` : ""}`));
    boton(c, "Seguir", salida, "pri"); boton(c, "Volver", () => aspecto()); foco();
  }

  function cambiar(i) {
    const c = pantalla(`¿Quién viene en lugar de ${de(pareja[i]).nombre}?`, "", 3), r = nodo("div", "", "rejilla");
    for (const p of delModulo().filter(x => x.id !== pj.id && !pareja.includes(x.id))) persona(r, p, { detalle: vida[p.id] ?? p.rol, fn: () => { pareja[i] = p.id; companeros(); } });
    c.append(r); boton(c, "Dejarlo como estaba", companeros); host.querySelector("button")?.focus({ preventScroll: true });
  }

  function salida() {
    const c = pantalla(textos.salidaTitulo ?? "Empezar", "", 4), r = nodo("div", "", "rejilla");
    [pj, ...pareja.map(de)].forEach(p => persona(r, p, { tu: p === pj, detalle: p.rol }));
    c.append(nodo("p", textos.entrada ?? "", "entrada"), r);
    const g = o.guardado;
    if (g) c.append(nodo("p", `Empezar sustituye la partida de ${g.protagonista} (${g.lugar}).`, "aviso"));
    const fallo = nodo("p", "", "aviso"); fallo.hidden = true; fallo.setAttribute("role", "alert");
    c.append(fallo);
    boton(c, textos.salir ?? "Empezar", () => {
      try {
        const error = errorDeReparto(o.config, pj.id, pareja, candidatos);
        if (error) throw new Error(error);
        o.onEmpezar(pj.id, [...pareja]);
      } catch (e) { fallo.hidden = false; fallo.textContent = `No se ha podido empezar: ${e.message}${g ? " Tu partida anterior sigue guardada." : ""}`; }
    }, "pri").dataset.salir = "1";
    boton(c, g ? "Conservar la partida anterior" : "Volver", g ? portada : companeros); foco();
  }

  if (o.preseleccion && de(o.preseleccion)) { elegir(o.preseleccion); if (o.avisoCreado && host.querySelector(".prep .persona.tu")) aspecto(o.avisoCreado); }
  else portada();
}
