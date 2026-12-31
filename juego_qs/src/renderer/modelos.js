// Modelos 3D animados y biblioteca de animaciones compartida (docs/MODELOS_3D_Y_ANIMACIONES.md).
//
// Independiente de Phaser y de la versión de three.js: quien lo usa inyecta THREE, GLTFLoader y,
// si lo tiene, SkeletonUtils. Así funciona en el juego, en el visor de tools/ y en node --test.
//
// Todos los personajes comparten el esqueleto humanoide de Quaternius (RIG_ID). Las animaciones de
// assets/3d/anim/ están a escala de referencia; cada modelo guarda su escala en userData.senda.rigScale
// y adaptarClip() ajusta las pistas de posición (la pelvis) a su estatura. Las rotaciones no dependen del tamaño.
//
// Contrato sin SkeletonUtils (compartido con teseo/modelos.js): el primer uso de un modelo recibe la
// escena original; los siguientes reciben null y quien llama dibuja su figura sencilla.

export const RIG_ID = 'quaternius-ual';
const NOMBRES_EN_BUCLE = /_Loop$|^(idle|walk|sit)$/;

/** Escala del esqueleto guardada en el modelo (extras glTF → userData). 1 si no la declara. */
export function escalaDelModelo(raiz) {
  let escala = null;
  raiz?.traverse?.(o => { const s = o.userData?.senda?.rigScale; if (escala === null && typeof s === 'number' && s > 0) escala = s; });
  return escala ?? 1;
}

/** Aplica convenciones de presentación que glTF no representa de forma estándar. */
export function aplicarEstadoInicial(raiz) {
  raiz?.traverse?.(o => {
    if (o.userData?.senda?.ocultoPorDefecto === true) o.visible = false;
  });
  return raiz;
}

/** Copia del clip con las pistas de posición multiplicadas por `escala`. El original no se toca. */
export function adaptarClip(clip, escala) {
  if (!(escala > 0)) throw new Error(`escala no válida: ${escala}`);
  if (escala === 1) return clip;
  const copia = clip.clone();
  copia.name = clip.name;
  for (const pista of copia.tracks) {
    if (!pista.name.endsWith('.position')) continue;
    pista.values = Float32Array.from(pista.values, v => v * escala);
  }
  return copia;
}

/**
 * @param {object} deps
 * @param {object} deps.THREE            three.js (necesita AnimationMixer y LoopOnce/LoopRepeat)
 * @param {Function} deps.GLTFLoader     clase GLTFLoader de la misma versión de three
 * @param {object} [deps.SkeletonUtils]  con clone(); sin él rige el contrato de figura sencilla
 * @param {object} [deps.meshoptDecoder] MeshoptDecoder para GLB con EXT_meshopt_compression
 * @param {string} [deps.base]           URL base de assets/3d/ (termina en /)
 * @param {Function} [deps.leerJson]     url → Promise<objeto>; por defecto fetch()
 */
export function crearBibliotecaModelos({ THREE, GLTFLoader, SkeletonUtils = null, base = 'assets/3d/', leerJson = null, meshoptDecoder = null }) {
  const loader = new GLTFLoader();
  if (meshoptDecoder && loader.setMeshoptDecoder) loader.setMeshoptDecoder(meshoptDecoder);
  const cargarGltf = url => new Promise((resolve, reject) => loader.load(base + url, resolve, undefined, reject));
  const json = leerJson ?? (url => fetch(base + url).then(r => { if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`); return r.json(); }));
  const modelos = new Map();     // url → Promise<gltf>
  const usados = new Set();      // url de modelos ya entregados sin SkeletonUtils
  const paquetes = new Map();    // nombre → Promise<AnimationClip[]> (escala de referencia)
  let manifiesto = null;

  const leerManifiesto = () => (manifiesto ??= json('anim/manifest.json'));

  /** Clips de un paquete de assets/3d/anim/, a escala de referencia (cacheados). */
  function paquete(nombre) {
    if (!paquetes.has(nombre)) paquetes.set(nombre, leerManifiesto().then(m => {
      const p = m.paquetes?.[nombre];
      if (!p) throw new Error(`paquete de animación desconocido: ${nombre}`);
      return cargarGltf(`anim/${p.archivo}`).then(g => g.animations);
    }));
    return paquetes.get(nombre);
  }

  /** Paquete que contiene la animación `nombreClip`, según el manifiesto. */
  async function paqueteDe(nombreClip) {
    const m = await leerManifiesto();
    for (const [nombre, p] of Object.entries(m.paquetes ?? {})) if (p.clips.some(c => c.nombre === nombreClip)) return nombre;
    return null;
  }

  /**
   * Instancia independiente de un personaje (p. ej. 'kais.glb'), o null según el contrato sin SkeletonUtils.
   * Devuelve { escena, mixer, escala, clips, reproducir(nombre, opciones), usarPaquete(nombre), actualizar(dt) }.
   */
  async function instanciar(url) {
    if (!modelos.has(url)) modelos.set(url, cargarGltf(url));
    const gltf = await modelos.get(url);
    let escena;
    if (SkeletonUtils) escena = SkeletonUtils.clone(gltf.scene);
    else { if (usados.has(url)) return null; usados.add(url); escena = gltf.scene; }
    aplicarEstadoInicial(escena);

    const escala = escalaDelModelo(escena);
    const mixer = new THREE.AnimationMixer(escena);
    const clips = new Map(gltf.animations.map(c => [c.name, c]));
    const enBucle = new Map();
    let actual = null;

    const personaje = {
      escena, mixer, escala, clips,
      /** Añade (adaptadas a este personaje) las animaciones de un paquete de la biblioteca. */
      async usarPaquete(nombre) {
        const [lista, m] = await Promise.all([paquete(nombre), leerManifiesto()]);
        const info = new Map(m.paquetes[nombre].clips.map(c => [c.nombre, c]));
        for (const clip of lista) { clips.set(clip.name, adaptarClip(clip, escala)); enBucle.set(clip.name, Boolean(info.get(clip.name)?.bucle)); }
        return [...info.keys()];
      },
      /** Reproduce con fundido. Si la animación no está cargada, carga su paquete primero. */
      async reproducir(nombre, { fundido = 0.25, bucle = null } = {}) {
        if (!clips.has(nombre)) { const p = await paqueteDe(nombre); if (p) await personaje.usarPaquete(p); }
        const clip = clips.get(nombre);
        if (!clip) throw new Error(`animación desconocida: ${nombre}`);
        const accion = mixer.clipAction(clip);
        const repetir = bucle ?? enBucle.get(nombre) ?? NOMBRES_EN_BUCLE.test(nombre);
        accion.setLoop(repetir ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
        accion.clampWhenFinished = !repetir;
        accion.reset().fadeIn(fundido).play();
        if (actual && actual !== accion) actual.fadeOut(fundido);
        actual = accion;
        return accion;
      },
      actualizar(dt) { mixer.update(dt); },
    };
    return personaje;
  }

  return { instanciar, paquete, paqueteDe, manifiesto: leerManifiesto };
}

// ---- Skins y armadura modular (assets/3d/skins/, armadura_<cuerpo>.glb: tools/build_armadura_modular.mjs) ----

/** Pone la imagen `textura` (THREE.Texture) en los materiales «cuerpo_skin» de esta figura sin tocar a las demás. */
export function ponerSkin(escena, textura) {
  escena?.traverse?.(o => {
    if (!o.isMesh || !o.material || o.material.name !== 'cuerpo_skin') return;
    if (!o.userData.skinPropia) { o.material = o.material.clone(); o.userData.skinPropia = true; }
    o.material.map = textura; o.material.needsUpdate = true;
  });
}

/**
 * Engancha al esqueleto de un cuerpo ya instanciado las piezas de su armadura modular (mismo esqueleto, huesos por
 * nombre). La geometría se comparte; cada figura lleva sus propios materiales para poder teñirlos.
 * Devuelve { grupos: Map(nombre → Group), ver(nombres), tintar(paleta) }.
 */
export function vestirPiezas(THREE, escenaCuerpo, escenaArmadura) {
  let cuerpo = null; escenaCuerpo.traverse(o => { if (!cuerpo && o.isSkinnedMesh && o.name === 'cuerpo') cuerpo = o; });
  if (!cuerpo) throw new Error('el cuerpo no tiene malla «cuerpo»');
  const porNombre = new Map(cuerpo.skeleton.bones.map(b => [b.name, b]));
  const raiz = cuerpo.parent, grupos = new Map(), materiales = new Map(), propios = new Map();
  escenaArmadura.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const nombreGrupo = o.parent?.name; if (!nombreGrupo) return;
    if (!grupos.has(nombreGrupo)) { const g = new THREE.Group(); g.name = nombreGrupo; g.visible = false; raiz.add(g); grupos.set(nombreGrupo, g); }
    const huesos = o.skeleton.bones.map(b => { const h = porNombre.get(b.name); if (!h) throw new Error(`hueso ${b.name} no está en el cuerpo`); return h; });
    if (!materiales.has(o.material.name)) materiales.set(o.material.name, o.material.clone());
    const m = new THREE.SkinnedMesh(o.geometry, materiales.get(o.material.name)); m.name = o.name; m.frustumCulled = false;
    grupos.get(nombreGrupo).add(m);
    m.bind(new THREE.Skeleton(huesos, o.skeleton.boneInverses), cuerpo.bindMatrix);
  });
  return {
    grupos,
    ver(nombres) { const s = new Set(nombres); grupos.forEach((g, n) => { g.visible = s.has(n); }); },
    /** paleta: { blindaje: '#rrggbb', mecanica, correaje, visor } por nombre de material; lo que falte no cambia. */
    // Los #rrggbb son sRGB y three r128 trabaja en lineal (outputEncoding sRGB): sin convertir, los oscuros salían grises.
    // porGrupo: { nombre de pieza: paleta }: esas piezas estrenan material propio; las demás siguen compartiéndolo.
    tintar(paleta = {}, porGrupo = {}) {
      const tenir = (mat, n, p) => { if (p[n]) mat.color.set(p[n]).convertSRGBToLinear(); if (n === 'visor' && p.visor) mat.emissive.set(p.visor).convertSRGBToLinear(); };
      materiales.forEach((mat, n) => tenir(mat, n, paleta));
      grupos.forEach((g, grupo) => g.children.forEach(m => {
        const n = m.material.name, p = porGrupo[grupo]; if (!p) { m.material = materiales.get(n); return; }
        const clave = grupo + '|' + n; if (!propios.has(clave)) propios.set(clave, materiales.get(n).clone());
        m.material = propios.get(clave); tenir(m.material, n, { ...paleta, ...p });
      }));
    },
  };
}
