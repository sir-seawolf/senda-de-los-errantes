// Aspecto físico sobre una figura de cuerpo base ya instanciada (renderer/modelos.js): estatura, complexión, peso,
// colores de piel, pelo y ojos, y peinado. Los parámetros salen de src/data/apariencia.js (puro); aquí se aplican.
// THREE se inyecta (r128 en el visor); las funciones de píxeles no lo necesitan y se prueban en Node.
//
// - Estatura: escala uniforme de la figura.
// - Complexión: separa hombros (upperarm) y caderas (thigh) moviendo la posición de reposo de esos huesos; solo
//   posiciones, ninguna escala no uniforme (que cizallaría a los hijos girados). Las animaciones de la biblioteca solo
//   animan la posición de la pelvis, así que estas posiciones se conservan al animar.
// - Peso: el vértice se desplaza por su normal antes del skinning (uniforme compartido); la cabeza y el cuello, menos.
//   Se aplica igual a la armadura y al pelo, que así siguen por fuera del cuerpo en cualquier complexión.
// - Colores: se recolorea la skin (atlas de build_skins.mjs) por color de referencia, conservando el sombreado.

// Zonas del atlas 1024 px, iguales que ATLAS en tools/build_skins.mjs (tests/aspectoFigura.test.mjs lo comprueba
// contra assets/3d/skins/uv_cuerpo.json, que pesa demasiado para cargarlo en la página).
export const ATLAS = { cara: [0, 0, 512, 384], pelo: [512, 0, 1024, 224], cejas: [512, 224, 1024, 256], ojos: [512, 256, 640, 384],
  manos: [640, 256, 1024, 384], torso: [0, 384, 512, 768], brazos: [512, 384, 1024, 640], piernas: [512, 640, 1024, 1024],
  botas: [0, 768, 384, 1024], suelas: [384, 768, 512, 1024] };
const MARGEN = 6;

const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Mediana por canal de los píxeles de un rectángulo (el color «de referencia» de una zona). */
export function medianaZona(data, ancho, [x0, y0, x1, y1]) {
  const c = [[], [], []], m = Math.max(1, Math.round(MARGEN * ancho / 1024)), paso = ancho >= 512 ? 2 : 1;   // margen a escala de la imagen
  for (let y = y0 + m; y < y1 - m; y += paso) for (let x = x0 + m; x < x1 - m; x += paso) {
    const i = (y * ancho + x) * 4; c[0].push(data[i]); c[1].push(data[i + 1]); c[2].push(data[i + 2]);
  }
  return c.map(v => { v.sort((a, b) => a - b); return v[v.length >> 1] ?? 0; });
}

/**
 * Recolorea en `data` (RGBA) los píxeles del rectángulo cercanos a `ref` (distancia RGB < umbral; sin umbral, todos):
 * nuevo × (luminancia del píxel / luminancia de ref). Conserva vetas, sombras y rasgos pintados.
 */
export function recolorearZona(data, ancho, [x0, y0, x1, y1], ref, nuevo, umbral = Infinity, filtro = null) {
  const lr = Math.max(1, luma(...ref)); let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * ancho + x) * 4, r = data[i], g = data[i + 1], b = data[i + 2];
    if (umbral !== Infinity && Math.hypot(r - ref[0], g - ref[1], b - ref[2]) > umbral) continue;
    if (filtro && !filtro(r, g, b)) continue;
    const k = luma(r, g, b) / lr;
    data[i] = Math.min(255, nuevo[0] * k); data[i + 1] = Math.min(255, nuevo[1] * k); data[i + 2] = Math.min(255, nuevo[2] * k); n++;
  }
  return n;
}

/**
 * Aplica piel, pelo y ojos sobre la imagen RGBA de una skin (1024², ImageData.data o equivalente), en el sitio.
 * colores: { piel?, pelo?, ojos? } en #rrggbb; lo que falte se queda como lo pintó la skin.
 */
export function colorearSkin(data, ancho, colores = {}) {
  const escala = ancho / 1024, R = z => ATLAS[z].map(v => Math.round(v * escala));
  if (colores.pelo) {
    const ref = medianaZona(data, ancho, R("pelo")), nuevo = hexRgb(colores.pelo);
    recolorearZona(data, ancho, R("pelo"), ref, nuevo);
    recolorearZona(data, ancho, R("cejas"), medianaZona(data, ancho, R("cejas")), nuevo, 90);
    recolorearZona(data, ancho, R("cara"), ref, nuevo, 40);                 // cuero cabelludo pintado en la cara
  }
  if (colores.piel) {
    const ref = medianaZona(data, ancho, R("manos")), nuevo = hexRgb(colores.piel);
    for (const z of ["cara", "manos", "brazos", "torso"]) recolorearZona(data, ancho, R(z), ref, nuevo, 46);
  }
  if (colores.ojos) {
    // iris: lo que no es esclerótica (clara) ni pupila (negra) dentro de la zona del ojo
    recolorearZona(data, ancho, R("ojos"), [96, 72, 52], hexRgb(colores.ojos), Infinity, (r, g, b) => { const l = luma(r, g, b); return l > 26 && l < 150; });
  }
  return data;
}

/** Canvas con la skin coloreada (navegador). Devuelve la imagen original si no hay nada que cambiar. */
export function componerSkin(imagen, colores = {}) {
  if (!colores.piel && !colores.pelo && !colores.ojos) return imagen;
  const c = document.createElement("canvas"); c.width = imagen.width; c.height = imagen.height;
  const ctx = c.getContext("2d"); ctx.drawImage(imagen, 0, 0);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  colorearSkin(img.data, c.width, colores); ctx.putImageData(img, 0, 0);
  return c;
}

// ---- proporciones y grosor sobre la figura (THREE inyectado) ----
// Marcas en WeakSet y no en userData: Material.clone() de r128 copia userData pero no onBeforeCompile, y ponerSkin()
// clona el material del cuerpo; con la marca en userData el clon quedaría marcado y sin parche.
const conGrosor = new WeakSet(), sinDestello = new WeakSet();

/** Estatura y complexión: escala de `raiz` y separación de hombros y caderas en el esqueleto de la figura. */
export function aplicarProporciones(raiz, { escala = 1, hombros = 1, caderas = 1 } = {}) {
  raiz.scale.setScalar(escala);
  raiz.traverse(o => {
    if (!o.isBone) return;
    const k = /^upperarm_[lr]$/.test(o.name) ? hombros : /^thigh_[lr]$/.test(o.name) ? caderas : null;
    if (k === null) return;
    o.userData.reposo ??= o.position.clone();
    o.position.copy(o.userData.reposo).multiplyScalar(k);
  });
}

/**
 * Prepara los materiales de la figura para el grosor (peso). `uniformes` = { uGrosor: {value}, uCuello: {value} } se
 * comparte entre cuerpo, armadura y pelo de la figura. Idempotente: un material ya preparado no se vuelve a tocar.
 */
export function prepararGrosor(raiz, uniformes) {
  raiz.traverse(o => {
    if (!o.isSkinnedMesh || !o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (conGrosor.has(m)) continue;
      conGrosor.add(m);
      const previo = m.onBeforeCompile;
      m.onBeforeCompile = (shader, r) => {
        previo?.call(m, shader, r);
        shader.uniforms.uGrosor = uniformes.uGrosor; shader.uniforms.uCuello = uniformes.uCuello;
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nuniform float uGrosor;\nuniform float uCuello;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed += objectNormal * uGrosor * (1.0 - 0.75 * smoothstep(uCuello - 0.03, uCuello + 0.05, position.y));");
      };
      const clave = m.customProgramCacheKey?.bind(m);
      m.customProgramCacheKey = () => (clave ? clave() : "") + "|grosor";
      m.needsUpdate = true;
    }
  });
}

/**
 * Metal sin destellos quemados (técnica de threejs-cinematic-scenes, «Metal that reads as metal — without glare»,
 * MIT, Michael Heina), adaptada a r128 (geometry.normal / geometry.viewDir): rodilla suave al brillo directo y menos
 * reflejo en la silueta. Para blindaje y mecánica de la armadura.
 */
export function suavizarBrillo(m) {
  if (!m || sinDestello.has(m)) return;
  sinDestello.add(m);
  const previo = m.onBeforeCompile;
  m.onBeforeCompile = (shader, r) => {
    previo?.call(m, shader, r);
    shader.fragmentShader = shader.fragmentShader.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
      float hs = max(reflectedLight.directSpecular.r, max(reflectedLight.directSpecular.g, reflectedLight.directSpecular.b));
      reflectedLight.directSpecular *= 1.0 / (1.0 + hs / 3.2);
      float nv = smoothstep(0.04, 0.30, abs(dot(geometry.normal, geometry.viewDir)));
      reflectedLight.directSpecular *= mix(0.30, 1.0, nv);
      reflectedLight.indirectSpecular *= mix(0.45, 1.0, nv);`);
  };
  const clave = m.customProgramCacheKey?.bind(m);
  m.customProgramCacheKey = () => (clave ? clave() : "") + "|sinDestello";
  m.needsUpdate = true;
}
