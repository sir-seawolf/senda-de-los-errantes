# Capítulos del blog como aventura (sprint 2 y siguientes)

Generado por `JUEGO_QS/tools/entrega_capitulos.mjs` (fuente: `JUEGO_QS/src/data/capitulos/`). Un JSON por
capítulo, en el formato de `capitulo.schema.json`; el mismo formato servirá para los módulos del juego.

| Archivo | Capítulo | Modo | Recorrido | Tramos | Tiradas | Hitos |
|---|---|---|---|---|---|---|
| `cap_01.json` | Encontrando el camino desde casa | pelicula | ./#hangar | 3 | 0 | `cap01_bitacora` |
| `cap_02.json` | El Zippo I | pelicula | casa.html | 3 | 0 | `cap02_luis_desaparecido` |
| `cap_03.json` | El Zippo II | pelicula | casa.html | 5 | 0 | `cap03_zippo_y_libro`, `cap03_rostro_en_pantalla` |
| `cap_04.json` | Sonríe, esto no es una broma | pelicula | casa.html | 6 | 0 | `cap04_desconexion`, `cap04_la_casa_colonial` |
| `cap_05.json` | La mansión del bosque | mixto | finca.html | 8 | 6 | `cap05_refugio_en_la_finca`, `cap05_cuerpo_para_luis`, `cap05_isthar`, `cap05_luis_se_adelanta` |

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

- **Cap. 2 y 3** pasan en la **casa de campo** cerca de Cuenca. El **4** arranca allí, sigue en la **selva** de Oasis
  (falsas ruinas griegas —las mismas del cap. 7—, tormenta en un tronco hueco, claro, calzada) y termina ante la
  **finca de Totovía**: al acabar lleva a `finca.html`.
- Animaciones de la biblioteca: `LayToIdle` (despertar), `Walk_Loop`, `Idle_Loop`, `Sitting_Idle_Loop`,
  `Idle_TalkingPhone_Loop` (habla con sus hijos), `Crouch_Idle_Loop` (desconexión, tormenta).
- Luis solo aparece en la pantalla del portátil y como voz: no necesita modelo en estos capítulos.

## Capítulo 5 · La mansión del bosque (`finca.html`, modo mixto)

Primer capítulo con tramos **jugables**. Película: la llegada a la mansión (Jardín delantero), la casita de servicio
(Jardín de la casita), el meteoro y el final, con Luis adelantándose. Jugables, con el Hacedor llevado por el
jugador y su ficha del QS:

| Tramo | Sala | Tiradas | Fallo |
|---|---|---|---|
| `cap05_el_taller` | finca · Taller | Electrónica (normal) para la energía; Diseño Hardware (difícil) para el cuerpo DummyBot | días + 1 lote de `componentes_basicos` |
| `cap05_la_capsula` | selva · Cápsula (nueva) | Mecánica (normal) para abrirla; Primeros Auxilios (difícil) para Isthar | 10 minutos por grado |
| `cap05_la_jungla` | selva · Jungla (nueva) | Resistir (difícil) para arrastrarla; Alerta (normal) por las fieras | 1-2 horas por grado |

- Fallar **nunca cambia el canon**. Isthar no despierta (acertar solo la estabiliza), las fieras no atacan y Luis
  acaba con su cuerpo. Cada punto lleva `canon` con lo que pasa en el blog.
- Los hitos van al terminar cada tramo (`alTerminarTramo`), así que se consiguen aunque se falle. El fallo
  solo suma tiempo y recursos, que van al progreso del jugador (sprint 5).
- Personajes nuevos: `totovia` e `isthar` (inconsciente; cuerpo tendido). Luis acaba en un cuerpo DummyBot
  que todavía no tiene modelo.
- **`decorados.json`**: añade `finca` (citas de Mansión, Casita, Taller y Biblioteca para contrastar lo ya
  montado) y dos salas propuestas en `selva`, Cápsula y Jungla, para el bosque del rescate, a casi un día de la finca.
- `enPantalla` corrige solo en pantalla cinco tildes del blog (ayudó, acompañó, llevó, él).
- `siguiente`: capítulo 6, que sigue en `finca.html`.

## Planos al ritmo del texto (`textos[].plano`, caps. 1 a 5)

Cada texto lleva un plano propuesto, y el reproductor cambia de plano en cada frase. El plano sale de lo que dice
la frase:

- si nombra un objeto, un detalle de ese objeto (el zippo, la cafetera, la cápsula);
- si es una emoción o una voz interior, un primer plano;
- si recorre un lugar, un travelling o un plano general;
- si cuenta lo que ve el narrador, un plano subjetivo.

```json
"plano": { "tipo": "detalle", "ve": { "objeto": "zippo con grabado de Alfa y Omega" }, "quien": "hacedor", "animacion": "Hit_Chest", "propuesta": true }
```

| Campo | Qué es |
|---|---|
| `tipo` | `general` · `medio` · `primer_plano` · `detalle` · `subjetivo` · `travelling`. |
| `ve` | Exactamente uno de estos: `personaje` (un id de `personajes`), `objeto` (de `decorados.json` → `objetos`) o `lugar` (de `decorados.json` → `salas[].nombre`), del decorado del recorrido del tramo. |
| `quien` + `animacion` | Qué hace el personaje durante el plano, con un clip de la biblioteca. Sin ellos se mantiene la animación de `escena`. |
| `propuesta` | Siempre `true`: es puesta en escena y se puede cambiar. |

`validarCapitulo` comprueba que el objeto o la sala existan en el decorado, que el personaje esté declarado y
que la animación esté en la biblioteca. Las animaciones nuevas que piden los planos (`Interact`,
`Consume`, `PickUp_Table`, `Fixing_Kneeling`, `Chest_Open`, `Walk_Carry_Loop`…) ya van en
`anim_teseo.glb`. `decorados.json` añade el decorado `teseo` (Exterior y Mando) para el capítulo 1.

## Pendiente de decisión (canon)

- **Cap. 1:** El capítulo publicado (2022) llama al robo-gato «Pixel»; el canon actual es Robogato («Luis» en lo personal). Decidido (7-12-2026): el texto del dato queda literal y en pantalla se muestra «un robogato llamado Luis» (enPantalla; personaje robogato con nombreEnPantalla «Luis»).
- **Cap. 1:** El texto no nombra la nave. Se asume el Teseo, nave de chatarra y mundo «hoy» de viajes.json; la escena usa el Teseo tal como está en teseo/ (que, según nota_canon_Teseo_Hestia_Becky, ya está dejando de ser chatarra).
- **Cap. 2:** Película sobre un decorado sencillo hasta que haya recorrido (acuerdo con teseo/, 7-12-2026): sin puntos de tirada.
- **Cap. 3:** Película sobre un decorado sencillo hasta que haya recorrido (acuerdo con teseo/, 7-12-2026): sin puntos de tirada.
- **Cap. 3:** El capítulo 2 dice «a más de doce kilómetros de Cuenca» y el 3, «Estamos a 15 kilómetros de la ciudad». Se dejan los dos textos tal cual.
- **Cap. 3:** Aquí el narrador se llama «Miguel» («Calma, Miguel, no es para tanto»); el personaje es `hacedor`, con nombreEnCapitulo «Miguel».
- **Cap. 4:** Película sobre un decorado sencillo hasta que haya recorrido (acuerdo con teseo/, 7-12-2026): sin puntos de tirada.
- **Cap. 5:** Hecho: el capítulo 4 acaba ante «una pequeña casa de estilo colonial inglés que parecía abandonada» y el 5 empieza con «una mansión victoriana que parecía surgir de la nada». Como la casa colonial es la finca (decisión de Miguel), la puesta en escena hace llegar la calzada al Jardín delantero. Propuesta: el cap. 4 vería la casita de servicio o el lateral de la mansión.
- **Cap. 5:** Totovía dice que la cápsula «caía a la Tierra», pero la finca está en Oasis (decisión del 7-12-2026). Se deja literal. ¿Es una forma de hablar de Totovía o un dato que hay que tener en cuenta?
- **Cap. 5:** Los tramos jugables (taller, cápsula, jungla) los lleva el jugador como el Hacedor, con su ficha del QS. Cada fallo solo cuesta tiempo o componentes y nunca cambia lo que pasa en el capítulo: Isthar no despierta y las fieras no atacan. Es una propuesta: se pueden volver película quitando sus puntos de tirada.
- **Cap. 5:** enPantalla corrige solo en pantalla las tildes del blog (ayudó, acompañó, llevó, él). El dato sigue literal. Si se quiere, se puede corregir también el MD del blog.
