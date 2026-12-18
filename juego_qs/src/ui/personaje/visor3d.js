// Visor 3D de la pantalla de equipo: el cuerpo base (assets/3d/cuerpo_hombre|mujer.glb) con su skin, las piezas de su
// armadura modular teñidas con la paleta de la corporación, y el personaje girable. Se registra en visorPersonaje.js y
// sustituye al retrato; si three.js no carga (sin red) o no hay WebGL, se queda el retrato.
//
// Reutiliza lo que ya hay: crearBibliotecaModelos (renderer/modelos.js) para cuerpos y animaciones, ponerSkin y
// vestirPiezas para skins y piezas, y three r128 del mismo CDN que teseo/. Qué se ve lo decide vestuario() (puro).
// La apariencia (piezas ocultas, paleta, skin, cuerpo) es del personaje y no toca sus reglas: la guarda onApariencia().
//
// Un solo estudio para toda la sesión: el inventario rehace su HTML en cada acción y el lienzo se mueve al nuevo hueco
// sin recargar modelos ni perder el giro.
import { registrarVisor, vestuario } from "./visorPersonaje.js";
import { crearBibliotecaModelos, ponerSkin, vestirPiezas } from "../../renderer/modelos.js";

const THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
const EJEMPLOS = "https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/";
const BASE_3D = new URL("../../../assets/3d/", import.meta.url).href;
const APARIENCIA = new URL("../../data/shared/apariencia_equipo.json", import.meta.url).href;

const script = src => new Promise((ok, ko) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => ko(new Error(`no carga ${src}`)); document.head.appendChild(s); });
let preparado = null;
function prepararThree() {
  return preparado ??= (async () => {
    if (!window.THREE) await script(THREE_URL);
    if (!THREE.GLTFLoader) await script(EJEMPLOS + "loaders/GLTFLoader.js");
    if (!THREE.SkeletonUtils) await script(EJEMPLOS + "utils/SkeletonUtils.js");
    const ap = await fetch(APARIENCIA).then(r => r.json());
    return { THREE: window.THREE, ap, biblioteca: crearBibliotecaModelos({ THREE: window.THREE, GLTFLoader: THREE.GLTFLoader, SkeletonUtils: THREE.SkeletonUtils, base: BASE_3D }) };
  })();
}

function hayWebGL() { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; } }

// ---- el estudio: renderer, escena, luces y una figura por cuerpo (se reutiliza al cambiar de personaje) ----
let estudio = null;
function crearEstudio({ THREE, ap, biblioteca }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
  escena.add(new THREE.HemisphereLight(0xcfe8ff, 0x2a2420, 0.9));
  const sol = new THREE.DirectionalLight(0xffffff, 1.1); sol.position.set(1.5, 3, 2.5); escena.add(sol);
  const contra = new THREE.DirectionalLight(0x65b7c7, 0.6); contra.position.set(-2, 2, -2.5); escena.add(contra);
  const suelo = new THREE.Mesh(new THREE.CircleGeometry(0.6, 40), new THREE.MeshBasicMaterial({ color: 0x65b7c7, transparent: true, opacity: 0.12 }));
  suelo.rotation.x = -Math.PI / 2; escena.add(suelo);
  const pivote = new THREE.Group(); escena.add(pivote);
  const figuras = new Map(), texturas = new Map(), armaduras = new Map(), cargador = new THREE.TextureLoader();
  const textura = url => { if (!texturas.has(url)) texturas.set(url, new Promise(ok => cargador.load(BASE_3D + url, t => { t.flipY = false; t.encoding = THREE.sRGBEncoding; ok(t); }, undefined, () => ok(null)))); return texturas.get(url); };
  const armadura = cuerpo => { if (!armaduras.has(cuerpo)) armaduras.set(cuerpo, new Promise((ok, ko) => new THREE.GLTFLoader().load(BASE_3D + cuerpo.replace("cuerpo_", "armadura_") + ".glb", g => ok(g.scene), undefined, ko))); return armaduras.get(cuerpo); };
  async function figura(cuerpo) {
    if (!figuras.has(cuerpo)) figuras.set(cuerpo, (async () => {
      const p = await biblioteca.instanciar(`${cuerpo}.glb`); if (!p) throw new Error(`sin figura para ${cuerpo}`);
      let piezas = null; try { piezas = vestirPiezas(THREE, p.escena, await armadura(cuerpo)); } catch (e) { console.warn("visor 3D: sin armadura modular", e); }
      p.reproducir("idle").catch(() => {});
      return { p, piezas };
    })());
    return figuras.get(cuerpo);
  }
  let giro = 0.35, objetivo = 0.35, actual = null, hueco = null, bucle = 0, ultimo = 0, pedido = 0;
  function encuadrar() { if (!hueco) return; const w = hueco.clientWidth || 1, h = hueco.clientHeight || 1; renderer.setSize(w, h, false); camara.aspect = w / h; camara.updateProjectionMatrix();
    const alto = 1.95, d = alto / 2 / Math.tan(camara.fov * Math.PI / 360) * Math.max(1, 0.62 / camara.aspect); camara.position.set(0, 0.95, d * 1.08); camara.lookAt(0, 0.9, 0); }
  const observador = new ResizeObserver(encuadrar);
  function fotograma(t) { bucle = requestAnimationFrame(fotograma); const dt = Math.min(0.05, (t - (ultimo || t)) / 1000); ultimo = t;
    giro += (objetivo - giro) * (1 - Math.exp(-dt * 10)); pivote.rotation.y = giro; actual?.p.actualizar(dt); renderer.render(escena, camara); }
  return {
    THREE, ap, escena,
    girar(d) { objetivo += d; }, get giro() { return objetivo; },
    poner(contenedor) { hueco = contenedor; contenedor.appendChild(renderer.domElement); observador.disconnect(); observador.observe(contenedor); encuadrar(); if (!bucle) { ultimo = 0; bucle = requestAnimationFrame(fotograma); } },
    quitar() { cancelAnimationFrame(bucle); bucle = 0; observador.disconnect(); renderer.domElement.remove(); hueco = null; },
    /** Viste la figura según vestuario(): cuerpo, skin, piezas visibles y paleta. Devuelve el vestuario aplicado. */
    async vestir(v) {
      const n = ++pedido, f = await figura(v.cuerpo); if (n !== pedido) return v;    // otra petición más nueva ganó
      if (actual !== f) { if (actual) pivote.remove(actual.p.escena); pivote.add(f.p.escena); actual = f; }
      const t = await textura(v.skin); if (t && n === pedido) ponerSkin(f.p.escena, t);
      f.piezas?.ver(v.piezas); f.piezas?.tintar(v.colores);
      return v;
    },
  };
}

// ---- controles sobre el lienzo: girar, colores (corporación), piel y piezas a la vista ----
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function controles(ap, v) {
  const nombre = ap.piezas ?? {}, skins = Object.entries(ap.skins ?? {}).filter(([k]) => !k.startsWith("_")), pieles = Object.entries(ap.pieles ?? {});
  return `<div class="visor3d-controles">
      <div class="visor3d-giro"><button type="button" data-girar="-1" aria-label="Girar a la izquierda">⟲</button><button type="button" data-girar="1" aria-label="Girar a la derecha">⟳</button></div>
      <label>Colores <select data-paleta>${skins.map(([k, s]) => `<option value="${esc(k)}" ${k === v.paleta ? "selected" : ""}>${esc(s.nombre ?? k)}</option>`).join("")}</select></label>
      ${pieles.length ? `<label>Piel <select data-piel>${pieles.map(([k, n]) => `<option value="${esc(k)}" ${k === v.skin ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>` : ""}
      ${v.llevadas.length ? `<div class="visor3d-piezas" role="group" aria-label="Piezas a la vista">${v.llevadas.map(p => `<button type="button" data-pieza="${esc(p)}" aria-pressed="${v.piezas.includes(p)}">${esc(nombre[p] ?? p)}</button>`).join("")}</div>` : ""}
    </div>`;
}

function fabrica(contenedor, datos) {
  let vivo = true, d = { ...datos };
  const capa = document.createElement("div"); capa.className = "visor3d"; contenedor.appendChild(capa);
  contenedor.removeAttribute("aria-hidden"); contenedor.setAttribute("role", "group"); contenedor.setAttribute("aria-label", "Figura del personaje");
  let soltar = () => {};
  prepararThree().then(base => {
    if (!vivo) return;
    estudio ??= crearEstudio(base);
    if (/[?&]depurar\b/.test(location.search)) window.__visor3d = estudio;
    const pintar = () => {
      const v = vestuario(d, base.ap);
      capa.innerHTML = `<div class="visor3d-lienzo"></div>` + controles(base.ap, v);
      estudio.poner(capa.querySelector(".visor3d-lienzo"));
      estudio.vestir(v).then(() => { if (vivo) contenedor.classList.add("visor3d-listo"); }).catch(e => console.warn("visor 3D:", e));
      const cambiar = cambios => { d.apariencia = { ...(d.apariencia ?? {}), ...cambios }; d.onApariencia?.(cambios); pintar(); };
      capa.querySelectorAll("[data-girar]").forEach(b => b.addEventListener("click", () => estudio.girar(+b.dataset.girar * Math.PI / 4)));
      capa.querySelector("[data-paleta]")?.addEventListener("change", e => cambiar({ paleta: e.target.value }));
      capa.querySelector("[data-piel]")?.addEventListener("change", e => cambiar({ skin: e.target.value }));
      capa.querySelectorAll("[data-pieza]").forEach(b => b.addEventListener("click", () => {
        const ocultas = new Set(d.apariencia?.ocultas ?? []); ocultas.has(b.dataset.pieza) ? ocultas.delete(b.dataset.pieza) : ocultas.add(b.dataset.pieza);
        cambiar({ ocultas: [...ocultas] }); capa.querySelector(`[data-pieza="${CSS.escape(b.dataset.pieza)}"]`)?.focus();
      }));
    };
    // arrastrar para girar (ratón, táctil o lápiz)
    let x0 = null; const lienzoDe = () => capa.querySelector(".visor3d-lienzo");
    const abajo = e => { if (!e.target.closest(".visor3d-lienzo")) return; x0 = e.clientX; capa.setPointerCapture?.(e.pointerId); };
    const mover = e => { if (x0 == null) return; estudio.girar((e.clientX - x0) / ((lienzoDe()?.clientWidth || 300)) * Math.PI * 1.5); x0 = e.clientX; };
    const arriba = () => { x0 = null; };
    capa.addEventListener("pointerdown", abajo); capa.addEventListener("pointermove", mover); capa.addEventListener("pointerup", arriba); capa.addEventListener("pointercancel", arriba);
    soltar = () => { capa.removeEventListener("pointerdown", abajo); capa.removeEventListener("pointermove", mover); };
    pintar();
  }).catch(e => { console.warn("visor 3D: se queda el retrato", e); capa.remove(); });
  return {
    actualizar(nuevos) { d = { ...d, ...nuevos }; if (estudio && vivo) estudio.vestir(vestuario(d, estudio.ap)); },
    destruir() { vivo = false; soltar(); if (estudio) estudio.quitar(); capa.remove(); },
  };
}

if (typeof window !== "undefined" && typeof document !== "undefined" && hayWebGL()) registrarVisor(fabrica);
