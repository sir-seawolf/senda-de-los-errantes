# Sprint 2 · capítulos del blog como aventura

Generado por `JUEGO_QS/tools/entrega_capitulos.mjs` (fuente: `JUEGO_QS/src/data/capitulos/`). Un JSON por
capítulo, en el formato de `capitulo.schema.json`; el mismo formato servirá para los módulos del juego.

| Archivo | Capítulo | Modo | Recorrido | Tramos | Tiradas | Hitos |
|---|---|---|---|---|---|---|
| `cap_01.json` | Encontrando el camino desde casa | pelicula | ./#hangar | 3 | 0 | `cap01_bitacora` |

## El formato, en corto

- **`tramos`**: en orden. `tipo: "pelicula"` se ve sin jugar (cámara, personajes, textos con su segundo de entrada
  `en` y su duración `dur`); `tipo: "jugable"` deja mover y puede llevar puntos de tirada. `siguiente` cambia el orden.
- **`textos`**: `voz` = `bitacora` | `narrador` | `dialogo` (texto **literal del blog**, comprobado) ·
  `pantalla` | `rotulo` (textos de interfaz o letreros).
- **`propuesta: true`** en lugar, cámara, escena o sonido: es **puesta en escena, no canon**. Cambiadla libremente;
  el texto del capítulo no se toca.
- **`escena`**: `quien` + `animacion` (nombres de la biblioteca: `Sitting_Idle_Loop`… o los propios del modelo: `idle`…).
- **`puntosDeTirada`**: `habilidad` (nombre de la ficha del QS), `dificultad`, `situacionales`, `fijos` y **`fallo`**,
  que se pasan tal cual a `SENDA_AVENTURA.tirada(habilidad, {...})` / `SENDA_REGLAS.tirar`. `siExito` / `siFallo`
  dan texto, tramo siguiente e hito. `canon` recuerda qué pasa en el capítulo publicado.
- **`hitos`**: `id` con prefijo `capNN_`; `cuando` = `{ alTerminarTramo }` o `{ alAcertar }` → `SENDA_AVENTURA.hito(id, texto)`.
- **`tiempoAventura`**: tiempo que consume el capítulo sin fallos (los fallos suman el suyo).

`validarCapitulo.js` (sin dependencias) hace las comprobaciones que el esquema no puede: textos literales del blog,
habilidades que existen en la ficha, `fallo` válido para `reglas.js`, referencias entre tramos, puntos e hitos.

## Capítulo 1

Es la presentación del blog: el Hacedor escribe **desde el Teseo, en el presente** (el mundo «hoy» de `viajes.json`),
con el robo-gato. No hay acciones, así que **no tiene puntos de tirada**: no se inventan. Encaja con la decisión del
plan de que el arranque sea una escena que se ve: tres tramos de película (exterior, a bordo en Mando, la invitación)
y un hito al terminar. El capítulo 2 (y hasta el 4) pasa en una casa de campo cerca de Cuenca, sin recorrido 3D todavía.

## Pendiente de decisión (canon)

- **Cap. 1:** El capítulo publicado (2022) llama al robo-gato «Pixel»; el canon actual es Robogato («Luis» en lo personal). Los datos dejan el texto tal cual y el personaje con id `robogato`: falta decidir si en pantalla se muestra «Pixel» (fiel al texto) o se unifica.
- **Cap. 1:** El texto no nombra la nave. Se asume el Teseo, nave de chatarra y mundo «hoy» de viajes.json; la escena usa el Teseo tal como está en teseo/ (que, según nota_canon_Teseo_Hestia_Becky, ya está dejando de ser chatarra).
