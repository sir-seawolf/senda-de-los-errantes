# Skins de los cuerpos base

Un cuerpo y un esqueleto, muchas caras gracias a una imagen (como las skins del Counter-Strike de los 90).

- **Cuerpos:** `../cuerpo_hombre.glb` (1,78 m) y `../cuerpo_mujer.glb` (1,68 m). Mismo esqueleto que `anim_teseo.glb`: valen todas sus animaciones.
- **Un material:** `cuerpo_skin`, con una textura. El GLB ya trae `civil.jpg` dentro, así que sin skin sale de civil.
- **Las dos figuras comparten el mismo reparto de la imagen.** Cualquier skin vale para las dos.

## Pintar una skin nueva (sin tocar 3D)

1. Abre `plantilla_uv.png` (1024 × 1024) en cualquier programa de dibujo y pinta en una capa encima.
   - La malla azul es el hombre y la granate es la mujer.
   - Cada zona va rotulada: cara y cuello, pelo, cejas, ojo, manos, torso, brazos, piernas, botas y suelas.
2. Cómo leer la plantilla:
   - **Cara, pelo, torso, piernas y botas** van «desenrolladas»: el frente queda en el centro y la espalda en los dos bordes.
     La línea «dcha.» es el lado derecho del personaje y la línea «izda.», el izquierdo.
   - **Brazos:** el hombro está a la izquierda y la muñeca a la derecha. El frente va en la línea central y la parte de arriba del brazo encima de ella.
   - **Manos:** la muñeca está a la izquierda y los dedos a la derecha.
   - **Ojo:** el círculo es el ojo visto de frente. Los dos ojos usan el mismo dibujo, igual que los dos brazos, las dos piernas y las dos botas.
   - **Guías:** las líneas «cintura» y «rodilla» caen en el mismo sitio en los dos cuerpos.
   - Deja sin pintar el borde oscuro entre zonas, o píntalo del color de la zona vecina.
3. Exporta la imagen en JPG o WebP:
   - 1024 px (o 512 px si pesa mucho);
   - entre 50 y 100 KB.
   Guárdala en esta carpeta y añade la ruta a `skins` en `../indice.json`.

## Usarla en una página

```js
SENDA_MODELO.poner('modelos/cuerpo_hombre.glb', [G], {altura:1.78, skin:'modelos/skins/soldado.jpg'});
SENDA_MODELO.skin(G, 'modelos/skins/civil.jpg');   // cambiarla después, en caliente
```

Cada skin crea un solo material, que comparten todas las figuras que la llevan. Una figura cambia de skin sin afectar a las demás.

En `indice.json`, cada cuerpo lleva su lista de skins:

```json
{"archivo":"cuerpo_mujer.glb","altura":1.68,"skins":["skins/civil.jpg","skins/soldado.jpg"],"plantilla":"skins/plantilla_uv.png"}
```

Las rutas de `skins` son relativas a `modelos/`.

## Skins de ejemplo

| Archivo | Quién |
|---|---|
| `civil.jpg` | Camisa, vaqueros y zapatos (la que va por defecto) |
| `soldado.jpg` | Camuflaje, chaleco portaplacas, rodilleras, guantes y botas |
| `tripulante_teseo.jpg` | Mono azul con ribetes naranjas, parche y cinta «TESEO» |
| `mecanico_contenedores.jpg` | Peto naranja con bandas reflectantes, grasa, guantes y botas de puntera |

Para regenerar los cuerpos, la plantilla y las skins de ejemplo, usa `JUEGO_QS/tools/build_skins.mjs` y `pintar_skins.py`.
