# Sprint 2 · capítulos del blog como aventura

Generado por `JUEGO_QS/tools/entrega_capitulos.mjs` (fuente: `JUEGO_QS/src/data/capitulos/`). Un JSON por
capítulo, en el formato de `capitulo.schema.json`; el mismo formato servirá para los módulos del juego.

| Archivo | Capítulo | Modo | Recorrido | Tramos | Tiradas | Hitos |
|---|---|---|---|---|---|---|
| `cap_01.json` | Encontrando el camino desde casa | pelicula | ./#hangar | 3 | 0 | `cap01_bitacora` |
| `cap_02.json` | El Zippo I | pelicula | casa.html | 3 | 0 | `cap02_luis_desaparecido` |
| `cap_03.json` | El Zippo II | pelicula | casa.html | 5 | 0 | `cap03_zippo_y_libro`, `cap03_rostro_en_pantalla` |
| `cap_04.json` | Sonríe, esto no es una broma | pelicula | casa.html | 6 | 0 | `cap04_desconexion`, `cap04_la_casa_colonial` |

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
- **`enPantalla`**: `[[frase literal, texto en pantalla], …]`; el reproductor la aplica solo al mostrar o leer; el
  dato sigue literal y el validador exige que la frase exista en algún texto. `personajes[].nombreEnPantalla`: el
  nombre que muestra la interfaz.

`validarCapitulo.js` (sin dependencias) hace las comprobaciones que el esquema no puede: textos literales del blog,
habilidades que existen en la ficha, `fallo` válido para `reglas.js`, referencias entre tramos, puntos e hitos.

## Capítulo 1

Es la presentación del blog: el Hacedor escribe **desde el Teseo, en el presente** (el mundo «hoy» de `viajes.json`),
con el robo-gato. No hay acciones, así que **no tiene puntos de tirada**: no se inventan. Encaja con la decisión del
plan de que el arranque sea una escena que se ve: tres tramos de película (exterior, a bordo en Mando, la invitación)
y un hito al terminar. El capítulo 2 (y hasta el 4) pasa en una casa de campo cerca de Cuenca, sin recorrido 3D todavía.

## Capítulos 2 a 4

Película sobre decorados sencillos hasta que haya recorrido (acuerdo con `teseo/`): **sin puntos de tirada**. Los
textos son los párrafos del blog en orden, troceados en subtítulos de unas 45 palabras como máximo (siempre entre
frases). Los genera `JUEGO_QS/tools/construir_capitulos.mjs` a partir del MD y de un guion de puesta en escena.

- **Cap. 2 y 3** pasan en la **casa de campo** cerca de Cuenca. El **4** arranca allí, sigue en la **selva** (falsas
  ruinas griegas, tormenta en un tronco hueco, claro, calzada) y termina ante una casa colonial: el exterior de la
  **finca**, como propuesta (ver avisos).
- **`decorados.json`**: las salas de `casa_campo` (Dormitorio, Distribuidor, Cocina, Comedor, Despacho y Dormitorio
  de Luis, Buhardilla, Patio, Entrada y exterior) y de `selva` (Ruinas, Tronco hueco, Claro, Calzada), con **citas
  literales** del blog para cada detalle, los objetos que se nombran y el clima. Los ids de recorrido `casa_campo`
  y `selva` (mundo `tierra`) son propuestos: aún no existen en `viajes.json`.
- Animaciones de la biblioteca: `LayToIdle` (despertar), `Walk_Loop`, `Idle_Loop`, `Sitting_Idle_Loop`,
  `Idle_TalkingPhone_Loop` (habla con sus hijos), `Crouch_Idle_Loop` (desconexión, tormenta).
- Luis solo aparece en la pantalla del portátil y como voz: no necesita modelo en estos capítulos.

## Pendiente de decisión (canon)

- **Cap. 1:** El capítulo publicado (2022) llama al robo-gato «Pixel»; el canon actual es Robogato («Luis» en lo personal). Decidido (7-12-2026): el texto del dato queda literal y en pantalla se muestra «un robogato llamado Luis» (enPantalla; personaje robogato con nombreEnPantalla «Luis»).
- **Cap. 1:** El texto no nombra la nave. Se asume el Teseo, nave de chatarra y mundo «hoy» de viajes.json; la escena usa el Teseo tal como está en teseo/ (que, según nota_canon_Teseo_Hestia_Becky, ya está dejando de ser chatarra).
- **Cap. 2:** Película sobre un decorado sencillo hasta que haya recorrido (acuerdo con teseo/, 7-12-2026): sin puntos de tirada. Los recorridos `casa_campo` y `selva` (mundo `tierra`) son ids propuestos: no existen aún en viajes.json.
- **Cap. 3:** Película sobre un decorado sencillo hasta que haya recorrido (acuerdo con teseo/, 7-12-2026): sin puntos de tirada. Los recorridos `casa_campo` y `selva` (mundo `tierra`) son ids propuestos: no existen aún en viajes.json.
- **Cap. 3:** El capítulo 2 dice «a más de doce kilómetros de Cuenca» y el 3, «Estamos a 15 kilómetros de la ciudad». Se dejan los dos textos tal cual.
- **Cap. 3:** Aquí el narrador se llama «Miguel» («Calma, Miguel, no es para tanto»); el personaje es `hacedor`, con nombreEnCapitulo «Miguel».
- **Cap. 4:** Película sobre un decorado sencillo hasta que haya recorrido (acuerdo con teseo/, 7-12-2026): sin puntos de tirada. Los recorridos `casa_campo` y `selva` (mundo `tierra`) son ids propuestos: no existen aún en viajes.json.
- **Cap. 4:** ¿Las falsas ruinas griegas de la selva son las mismas ruinas del capítulo 7 (ruinas.html)? No se asume: van en un decorado «selva» propio.
- **Cap. 4:** La casa colonial inglesa del final parece la de La mansión del bosque (cap. 5, finca.html), y por eso el último tramo usa el exterior de la finca como propuesta. Confirmar.
