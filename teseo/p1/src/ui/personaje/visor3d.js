// Visor 3D del personaje: la pantalla de equipo y el editor de aspecto (editorAspecto.js) usan este mismo estudio.
// El cuerpo base (assets/3d/cuerpo_hombre|mujer.glb) con su skin coloreada (piel, pelo, ojos), su aspecto físico
// (estatura, complexión, peso: renderer/aspectoFigura.js), su peinado (peinados_<cuerpo>.glb), las piezas de su
// armadura modular teñidas con la paleta de la corporación, y la cámara orbital. Se registra en visorPersonaje.js y
// sustituye al retrato; si three.js no carga (sin red) o no hay WebGL, se queda el retrato.
//
// Reutiliza lo que ya hay: crearBibliotecaModelos, ponerSkin y vestirPiezas (renderer/modelos.js), three r128 del
// mismo CDN que teseo/, y camera-controls (yomotsu, MIT, src/vendor/camera-controls) para órbita, zoom y encuadres
// con amortiguación crítica. Luz y metal siguen threejs-cinematic-scenes (MIT): color de la luz principal según la
// altura del sol, relleno frío, contraluz, y metal sin destellos (aspectoFigura.suavizarBrillo). Sin postproceso:
// tiene que ir en móvil y Quest. Qué se ve lo decide vestuario() (puro). La apariencia es del personaje y no toca sus
// reglas: la guarda onApariencia(). Al cambiar, el estudio saca dos imágenes (espalda y retrato) para la exploración
// y el combate táctico (figuraCache.js).
//
// Un solo estudio para toda la sesión: el inventario rehace su HTML en cada acción y el lienzo se mueve al nuevo hueco
// sin recargar modelos ni perder el encuadre.
import { registrarVisor, vestuario } from "./visorPersonaje.js";
import { guardarFigura } from "./figuraCache.js";
import { crearBibliotecaModelos, ponerSkin, vestirPiezas } from "../../renderer/modelos.js";
import { aplicarProporciones, prepararGrosor, suavizarBrillo, componerSkin } from "../../renderer/aspectoFigura.js";

const THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
const EJEMPLOS = "https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/";
const BASE_3D = new URL("../../../../../juego_qs/assets/3d/", import.meta.url).href;
const APARIENCIA = new URL("../../data/shared/apariencia_equipo.json", import.meta.url).href;
const CAMERA_CONTROLS = new URL("../../../../../juego_qs/src/vendor/camera-controls/camera-controls.module.js", import.meta.url).href;
// Los GLB del visor van con EXT_meshopt_compression (tools/comprimir_meshopt.mjs): decodificador de meshoptimizer (MIT).
const MESHOPT = new URL("../../../../../juego_qs/src/vendor/meshoptimizer/meshopt_decoder.module.js", import.meta.url).href;
const PELO_POR_DEFECTO = "#3a2a1e";

const script = src => new Promise((ok, ko) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => ko(new Error(`no carga ${src}`)); document.head.appendChild(s); });
let preparado = null, meshopt = null;
function prepararThree() {
  return preparado ??= (async () => {
    if (!window.THREE) await script(THREE_URL);
    if (!THREE.GLTFLoader) await script(EJEMPLOS + "loaders/GLTFLoader.js");
    if (!THREE.SkeletonUtils) await script(EJEMPLOS + "utils/SkeletonUtils.js");
    const [{ default: CameraControls }, ap, { MeshoptDecoder }] = await Promise.all([import(CAMERA_CONTROLS), fetch(APARIENCIA).then(r => r.json()), import(MESHOPT)]);
    await MeshoptDecoder.ready; meshopt = MeshoptDecoder;
    CameraControls.install({ THREE: window.THREE });
    return { THREE: window.THREE, CameraControls, ap, biblioteca: crearBibliotecaModelos({ THREE: window.THREE, GLTFLoader: THREE.GLTFLoader, SkeletonUtils: THREE.SkeletonUtils, meshoptDecoder: meshopt, base: BASE_3D }) };
  })();
}

function hayWebGL() { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; } }

// ---- el estudio: renderer, escena, luces, cámara y una figura por cuerpo (se reutiliza al cambiar de personaje) ----
let estudio = null;
function crearEstudio({ THREE, CameraControls, ap, biblioteca }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(28, 1, 0.1, 20);   // objetivo «normal» (24–30°)
  // Luz (threejs-cinematic-scenes): sol de día a ~34° sobre el horizonte, detrás de la cámara a un lado, con el color
  // que da la atmósfera a esa altura (1, 0.93, 0.80); relleno de cielo frío y suelo cálido oscuro; contraluz de la casa.
  escena.add(new THREE.HemisphereLight(0x99abbf, 0x2a2420, 0.85));
  const sol = new THREE.DirectionalLight(new THREE.Color(1, 0.93, 0.8), 1.2); sol.position.set(1.6, 2.2, 2.6); escena.add(sol);
  const contra = new THREE.DirectionalLight(0x65b7c7, 0.6); contra.position.set(-2, 2, -2.5); escena.add(contra);
  const suelo = new THREE.Mesh(new THREE.CircleGeometry(0.6, 40), new THREE.MeshBasicMaterial({ color: 0x65b7c7, transparent: true, opacity: 0.12 }));
  suelo.rotation.x = -Math.PI / 2; escena.add(suelo);
  const pivote = new THREE.Group(); escena.add(pivote);

  // cámara orbital (camera-controls): arrastrar gira, rueda o pellizco acercan; sin desplazamiento lateral
  const controles = new CameraControls(camara, renderer.domElement);
  const A = CameraControls.ACTION;
  Object.assign(controles, { smoothTime: 0.22, draggingSmoothTime: 0.08, minDistance: 0.55, maxDistance: 7, minPolarAngle: Math.PI * 0.28, maxPolarAngle: Math.PI * 0.6, dollyToCursor: false });
  controles.mouseButtons.right = A.NONE; controles.mouseButtons.middle = A.DOLLY; controles.mouseButtons.wheel = A.DOLLY;
  controles.touches.two = A.TOUCH_DOLLY; controles.touches.three = A.NONE;

  const figuras = new Map(), texturas = new Map(), compuestas = new Map(), glbs = new Map(), cargador = new THREE.TextureLoader();
  const textura = url => { if (!texturas.has(url)) texturas.set(url, new Promise(ok => cargador.load(BASE_3D + url, t => { t.flipY = false; t.encoding = THREE.sRGBEncoding; ok(t); }, undefined, () => ok(null)))); return texturas.get(url); };
  // skin + colores de piel, pelo y ojos (pocas combinaciones vivas: se guardan las últimas)
  async function skinColoreada(url, tonos) {
    const base = await textura(url); if (!base || !Object.keys(tonos).length) return base;
    const clave = url + JSON.stringify(tonos);
    if (!compuestas.has(clave)) {
      const t = new THREE.CanvasTexture(componerSkin(base.image, tonos)); t.flipY = false; t.encoding = THREE.sRGBEncoding;
      compuestas.set(clave, t);
      if (compuestas.size > 6) { const [k, viejo] = compuestas.entries().next().value; compuestas.delete(k); viejo.dispose(); }
    }
    return compuestas.get(clave);
  }
  const glb = archivo => { if (!glbs.has(archivo)) glbs.set(archivo, new Promise((ok, ko) => new THREE.GLTFLoader().setMeshoptDecoder(meshopt).load(BASE_3D + archivo, g => ok(g.scene), undefined, ko))); return glbs.get(archivo); };
  async function figura(cuerpo) {
    if (!figuras.has(cuerpo)) figuras.set(cuerpo, (async () => {
      const p = await biblioteca.instanciar(`${cuerpo}.glb`); if (!p) throw new Error(`sin figura para ${cuerpo}`);
      const sufijo = cuerpo.replace("cuerpo_", "");
      let piezas = null, peinados = null;
      try { piezas = vestirPiezas(THREE, p.escena, await glb(`armadura_${sufijo}.glb`)); } catch (e) { console.warn("visor 3D: sin armadura modular", e); }
      try { peinados = vestirPiezas(THREE, p.escena, await glb(`peinados_${sufijo}.glb`)); } catch (e) { console.warn("visor 3D: sin peinados", e); }
      piezas?.grupos.forEach(g => g.traverse(o => { if (o.isMesh && /^(blindaje|mecanica)$/.test(o.material.name)) suavizarBrillo(o.material); }));
      // altura del cuello en reposo (espacio de la malla) para que el grosor no hinche la cabeza
      let cuello = 1.5, cabeza = 1.6, peloBase = [];
      p.escena.traverse(o => {
        if (o.isSkinnedMesh && o.name === "cuerpo") {
          const y = n => { const i = o.skeleton.bones.findIndex(b => b.name === n); return i < 0 ? null : new THREE.Matrix4().copy(o.skeleton.boneInverses[i]).invert().elements[13]; };
          cuello = y("neck_01") ?? cuello; cabeza = (y("Head") ?? cabeza) + 0.08;
        }
        if (o.isSkinnedMesh && /^pelo(_\d+)?$/.test(o.name)) peloBase.push(o);
      });
      const uniformes = { uGrosor: { value: 0 }, uCuello: { value: cuello } };
      p.reproducir("idle").catch(() => {});
      return { p, piezas, peinados, peloBase, uniformes, cabeza };
    })());
    return figuras.get(cuerpo);
  }

  let actual = null, hueco = null, bucle = 0, ultimo = 0, pedido = 0, modo = "cuerpo", escalaActual = 1;
  // Encuadres: cuerpo entero, cara (pelo y ojos) y torso (equipo). Conservan el giro que tenga la cámara.
  function encuadre(nuevo = modo, suave = true) {
    modo = nuevo;
    const e = escalaActual, alto = 1.95 * e, aspecto = camara.aspect || 1;
    const cabeza = (actual?.cabeza ?? 1.6) * e;
    const [ty, d] = modo === "cara" ? [cabeza - 0.05 * e, 1.3 * e] : modo === "torso" ? [1.15 * e, 1.9 * e]
      : [0.92 * e, alto / 2 / Math.tan(camara.fov * Math.PI / 360) * Math.max(1, 0.62 / aspecto) * 1.08];
    const az = controles.azimuthAngle, polar = Math.PI * 0.47;
    controles.setLookAt(Math.sin(az) * Math.sin(polar) * d, ty + Math.cos(polar) * d, Math.cos(az) * Math.sin(polar) * d, 0, ty, 0, suave);
  }
  function encuadrar() { if (!hueco) return; const w = hueco.clientWidth || 1, h = hueco.clientHeight || 1; renderer.setSize(w, h, false); camara.aspect = w / h; camara.updateProjectionMatrix(); encuadre(modo, false); }
  const observador = new ResizeObserver(encuadrar);
  controles.rotateTo(0.35, Math.PI * 0.47, false);
  function fotograma(t) { bucle = requestAnimationFrame(fotograma); const dt = Math.min(0.05, (t - (ultimo || t)) / 1000); ultimo = t;
    controles.update(dt); actual?.p.actualizar(dt); renderer.render(escena, camara); }

  // ---- fotografías para lo que se dibuja en 2D (exploración y táctico) ----
  function foto(posicion, objetivo, fov, ancho, alto) {
    const k = 2, rt = new THREE.WebGLRenderTarget(ancho * k, alto * k); rt.texture.encoding = THREE.sRGBEncoding;
    const cam = new THREE.PerspectiveCamera(fov, ancho / alto, 0.05, 20); cam.position.set(...posicion); cam.lookAt(...objetivo);
    const color = renderer.getClearColor(new THREE.Color()), alfa = renderer.getClearAlpha();
    suelo.visible = false; renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(escena, cam);
    const px = new Uint8Array(ancho * k * alto * k * 4); renderer.readRenderTargetPixels(rt, 0, 0, ancho * k, alto * k, px);
    renderer.setRenderTarget(null); renderer.setClearColor(color, alfa); suelo.visible = true; rt.dispose();
    const grande = document.createElement("canvas"); grande.width = ancho * k; grande.height = alto * k;
    const img = grande.getContext("2d").createImageData(ancho * k, alto * k);
    for (let y = 0; y < alto * k; y++) img.data.set(px.subarray((alto * k - 1 - y) * ancho * k * 4, (alto * k - y) * ancho * k * 4), y * ancho * k * 4);
    grande.getContext("2d").putImageData(img, 0, 0);
    const c = document.createElement("canvas"); c.width = ancho; c.height = alto;
    const ctx = c.getContext("2d"); ctx.imageSmoothingQuality = "high"; ctx.drawImage(grande, 0, 0, ancho, alto);
    const webp = c.toDataURL("image/webp", 0.86);
    return webp.startsWith("data:image/webp") ? webp : c.toDataURL("image/png");
  }

  return {
    THREE, ap, escena, controles,
    girar(d) { controles.rotate(d, 0, true); },
    encuadre,
    poner(contenedor) { hueco = contenedor; contenedor.appendChild(renderer.domElement); observador.disconnect(); observador.observe(contenedor); encuadrar(); if (!bucle) { ultimo = 0; bucle = requestAnimationFrame(fotograma); } },
    quitar() { cancelAnimationFrame(bucle); bucle = 0; observador.disconnect(); renderer.domElement.remove(); hueco = null; },
    /** Viste la figura según vestuario(): cuerpo, aspecto, skin, peinado, piezas visibles y paleta. */
    async vestir(v) {
      const n = ++pedido, f = await figura(v.cuerpo); if (n !== pedido) return v;    // otra petición más nueva ganó
      if (actual !== f) { if (actual) pivote.remove(actual.p.escena); pivote.add(f.p.escena); actual = f; }
      const t = await skinColoreada(v.skin, v.tonos ?? {}); if (n !== pedido) return v;
      if (t) ponerSkin(f.p.escena, t);
      prepararGrosor(f.p.escena, f.uniformes);                                       // tras ponerSkin: clona el material
      const fig = v.figura ?? {};
      aplicarProporciones(f.p.escena, fig); f.uniformes.uGrosor.value = fig.grosor ?? 0;
      if (Math.abs((fig.escala ?? 1) - escalaActual) > 1e-3) { escalaActual = fig.escala ?? 1; encuadre(modo, true); }
      f.piezas?.ver(v.piezas); f.piezas?.tintar(v.colores, v.coloresPieza);
      // peinado: el de serie va en la skin; los demás, piezas. Con casco no se ve pelo (sí la barba).
      const casco = v.piezas.some(p => p.startsWith("casco")), peinado = v.peinado ?? "de_serie";
      f.peloBase.forEach(m => { m.visible = peinado === "de_serie" && !casco; });
      f.peinados?.ver([...(!casco && f.peinados.grupos.has(peinado) ? [peinado] : []), ...(v.barba ? ["barba"] : [])]);
      f.peinados?.tintar({ pelo: v.tonos?.pelo ?? PELO_POR_DEFECTO });
      return v;
    },
    /** Imágenes de la figura vestida, como URL data:: de espaldas (exploración), de frente a tres cuartos y algo
     *  desde arriba (ficha del mapa táctico, que se ve en oblicuo) y retrato (busto). */
    fotografiar() {
      const e = escalaActual, cab = (actual?.cabeza ?? 1.6) * e;
      return {
        espalda: foto([0, 1.0 * e, -4.4 * e], [0, 0.93 * e, 0], 26, 160, 288),
        frente: foto([1.7 * e, 1.7 * e, 3.7 * e], [0, 0.9 * e, 0], 26, 160, 288),
        retrato: foto([0.35 * e, cab + 0.02, 1.1 * e], [0, cab - 0.05 * e, 0], 24, 160, 160),
      };
    },
  };
}

// ---- controles sobre el lienzo (pantalla de equipo): girar, colores (corporación), ropa y piezas a la vista ----
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function controles(ap, v) {
  const nombre = ap.piezas ?? {}, skins = Object.entries(ap.skins ?? {}).filter(([k]) => !k.startsWith("_")), pieles = Object.entries(ap.pieles ?? {});
  return `<div class="visor3d-controles">
      <div class="visor3d-giro"><button type="button" data-girar="-1" aria-label="Girar a la izquierda">⟲</button><button type="button" data-girar="1" aria-label="Girar a la derecha">⟳</button></div>
      <label>Colores <select data-paleta>${skins.map(([k, s]) => `<option value="${esc(k)}" ${k === v.paleta ? "selected" : ""}>${esc(s.nombre ?? k)}</option>`).join("")}</select></label>
      ${pieles.length ? `<label>Ropa <select data-piel>${pieles.map(([k, n]) => `<option value="${esc(k)}" ${k === v.skin ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>` : ""}
      ${v.llevadas.length ? `<div class="visor3d-piezas" role="group" aria-label="Piezas a la vista">${v.llevadas.map(p => `<button type="button" data-pieza="${esc(p)}" aria-pressed="${v.piezas.includes(p)}">${esc(nombre[p] ?? p)}</button>`).join("")}</div>` : ""}
    </div>`;
}

// datos: los de vestuario() y además idFigura (id del personaje para guardar sus imágenes; sin él no se guardan),
// controles: false (el editor de aspecto pone los suyos) y onApariencia(cambios).
function fabrica(contenedor, datos) {
  let vivo = true, d = { ...datos }, tFoto = 0;
  const capa = document.createElement("div"); capa.className = "visor3d"; contenedor.appendChild(capa);
  contenedor.removeAttribute("aria-hidden"); contenedor.setAttribute("role", "group"); contenedor.setAttribute("aria-label", "Figura del personaje");
  const listo = prepararThree().then(base => { estudio ??= crearEstudio(base); return base; });
  // tras vestir sin vista previa: guarda espalda y retrato para exploración y táctico (agrupado: una por ráfaga)
  const programarFoto = v => {
    if (!d.idFigura || d.prueba) return;
    clearTimeout(tFoto); tFoto = setTimeout(() => { if (vivo) guardarSiCambio(v); }, 700);
  };
  const guardarSiCambio = v => {
    const firma = JSON.stringify({ c: v.cuerpo, s: v.skin, p: v.piezas, pa: v.paleta, f: v.figura, t: v.tonos, pe: v.peinado, b: v.barba, ...(Object.keys(v.coloresPieza ?? {}).length ? { cp: v.coloresPieza } : {}) });
    try { guardarFigura(d.idFigura, { firma, ...estudio.fotografiar() }); } catch (e) { console.warn("visor 3D: sin imágenes de la figura", e); }
  };
  const vestir = () => { const v = vestuario(d, estudio.ap); return estudio.vestir(v).then(r => { programarFoto(r); return r; }); };
  listo.then(base => {
    if (!vivo) return;
    if (/[?&]depurar\b/.test(location.search)) window.__visor3d = estudio;
    const pintar = () => {
      const v = vestuario(d, base.ap);
      capa.innerHTML = `<div class="visor3d-lienzo"></div>` + (d.controles === false ? "" : controles(base.ap, v));
      estudio.poner(capa.querySelector(".visor3d-lienzo"));
      vestir().then(() => { if (vivo) contenedor.classList.add("visor3d-listo"); }).catch(e => console.warn("visor 3D:", e));
      const cambiar = cambios => { d.apariencia = { ...(d.apariencia ?? {}), ...cambios }; d.onApariencia?.(cambios); pintar(); };
      capa.querySelectorAll("[data-girar]").forEach(b => b.addEventListener("click", () => estudio.girar(+b.dataset.girar * Math.PI / 4)));
      capa.querySelector("[data-paleta]")?.addEventListener("change", e => cambiar({ paleta: e.target.value }));
      capa.querySelector("[data-piel]")?.addEventListener("change", e => cambiar({ skin: e.target.value }));
      capa.querySelectorAll("[data-pieza]").forEach(b => b.addEventListener("click", () => {
        const ocultas = new Set(d.apariencia?.ocultas ?? []); ocultas.has(b.dataset.pieza) ? ocultas.delete(b.dataset.pieza) : ocultas.add(b.dataset.pieza);
        cambiar({ ocultas: [...ocultas] }); capa.querySelector(`[data-pieza="${CSS.escape(b.dataset.pieza)}"]`)?.focus();
      }));
    };
    pintar();
  }).catch(e => { console.warn("visor 3D: se queda el retrato", e); capa.remove(); });
  return {
    actualizar(nuevos) { d = { ...d, ...nuevos }; if (estudio && vivo) return vestir(); return Promise.resolve(null); },
    encuadre(m) { estudio?.encuadre(m, true); },
    /** Viste sin vista previa y guarda ya las imágenes (el editor, al guardar). */
    async fijar() { await listo; d = { ...d, prueba: null }; clearTimeout(tFoto); const v = await vestir(); clearTimeout(tFoto); if (d.idFigura) guardarSiCambio(v); return v; },
    destruir() { vivo = false; clearTimeout(tFoto); if (estudio) estudio.quitar(); capa.remove(); },
  };
}

if (typeof window !== "undefined" && typeof document !== "undefined" && hayWebGL()) registrarVisor(fabrica);
