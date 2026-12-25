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
| `cap_06.json` | El regreso | mixto | finca.html | 12 | 5 | `cap06_sobrevivir_la_jungla`, `cap06_isthar_sin_memoria`, `cap06_orange`, `cap06_la_nave_estrellada`, `cap06_miguel`, `cap06_cuarto_de_pensar` |
| `cap_07.json` | Ruinas y sombras | mixto | ruinas.html | 25 | 12 | `cap07_la_pergola`, `cap07_polvo_de_tron`, `cap07_las_ruinas`, `cap07_el_bunker`, `cap07_el_aerodeslizador`, `cap07_primera_runa`, `cap07_el_gorila`, `cap07_oasis`, `cap07_miguel_arrestado`, `cap07_mensaje_a_luis` |
| `cap_08.json` | El rescate | mixto | contenedores.html | 16 | 5 | `cap08_nadine`, `cap08_desapariciones`, `cap08_diez_runas`, `cap08_el_espectaculo`, `cap08_miguel_libre`, `cap08_runa_de_ilusion`, `cap08_refugio` |
| `cap_09.json` | El taller del carnicero | mixto | contenedores.html | 18 | 4 | `cap09_el_vendedor_muerto`, `cap09_el_carnicero`, `cap09_kais`, `cap09_papa`, `cap09_el_fuego`, `cap09_la_capsula`, `cap09_fuera_de_oasis` |
| `cap_10.json` | Raíces en Oasis (I) | mixto | finca.html | 19 | 5 | `cap10_la_moto`, `cap10_kais_despierta`, `cap10_beky`, `cap10_sidecar`, `cap10_yara_libre`, `cap10_la_rebelion` |
| `cap_11.json` | Raíces en Oasis (II) | mixto | torre.html | 12 | 3 | `cap11_las_antenas`, `cap11_la_torre`, `cap11_sara`, `cap11_teseo`, `cap11_rodeados` |
| `cap_12.json` | El asedio (I) | mixto | torre.html | 15 | 3 | `cap12_fosforo`, `cap12_miguel`, `cap12_vibroespada`, `cap12_lista` |
| `cap_13.json` | El asedio (II) | mixto | torre.html | 16 | 3 | `cap13_despegue`, `cap13_pilota`, `cap13_bosque`, `cap13_totovia`, `cap13_la_fiesta`, `cap13_juramento` |
| `cap_14.json` | Recepción en las nubes | mixto | palacio.html | 18 | 4 | `cap14_la_gala`, `cap14_la_distraccion`, `cap14_los_presos`, `cap14_la_extraccion`, `cap14_detenidos`, `cap14_la_nave_federal` |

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

## Capítulo 6 · El regreso (`finca.html`, modo mixto)

Película: Luis vuelve con dos ikarús y las parihuelas, Isthar despierta sin memoria, Orange y Flash, las
naves en el cielo, el camino de vuelta con el piloto atado, el casco (es Miguel, el hijo), el cuarto de pensar y
el té del final. Jugables:

| Tramo | Sala | Tiradas | Fallo |
|---|---|---|---|
| `cap06_la_jungla` | selva · Refugio (nueva) | Supervivencia (normal) para el refugio; Alerta (difícil) por la pantera | 2-4 horas por grado |
| `cap06_el_piloto` | selva · Nave estrellada (nueva) | Persuasión (muy difícil) para calmarlo | 1 asalto por grado |
| `cap06_disparo` | selva · Nave estrellada | Distancia Corta (normal), el disparo a la pierna | 1 `municion` por grado |
| `cap06_la_herida` | finca · Cuarto de pensar (nueva) | Primeros Auxilios (normal) para curarle | 30 minutos + 1 `dosis` por grado |

- Fallar **nunca cambia el canon**. La pantera solo se oye. El piloto no se calma, porque acertar solo le hace
  dudar. El disparo le da en la pierna y no es mortal; si se falla, se pierde un disparo y el segundo le da. Miguel
  no reconoce a su padre.
- Personajes nuevos: `miguel_jr` (el piloto; usa `miguel_jr.glb` de la línea de personajes), `orange` y `flash`
  (los ikarús, sin modelo). Isthar ya está despierta y monta a Flash.
- Animaciones de pistola para el enfrentamiento: `Pistol_Aim_Neutral` y `Pistol_Aim_Down`, `Pistol_Shoot` y
  `Hit_Knockback` (el piloto cae). Todas van ya en `anim_teseo.glb`.
- **`decorados.json`**: el decorado `selva` gana dos salas, Refugio y Nave estrellada. `finca` gana cuatro salas de la
  mansión: Dormitorio de Isthar, Vestíbulo, Cuarto de pensar y Salón del té (con la ventana hacia la casita).
  Todas son propuesta y llevan sus citas literales. También hay objetos nuevos, marcados «(cap. 6)».
- `enPantalla` corrige solo en pantalla «parihüelas» → «parihuelas».
- `siguiente`: capítulo 7 (Ruinas y sombras), en `ruinas.html`.

## Planos al ritmo del texto (`textos[].plano`, caps. 1 a 6)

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
- **Cap. 6:** «Las palabras de Totovía sobre una enorme pantera que acechaba en el bosque»: en el capítulo 5 publicado Totovía no la menciona (solo se oyen «fieras»). Se deja literal.
- **Cap. 6:** «Chocobo» es el nombre de una criatura de Final Fantasy (Square Enix). En el texto del blog se sustituyó por «ikarú» (09/12/2026). Si Orange y Flash llegan a tener modelo, debe ser un ave de diseño propio, sin imitar la de la saga.
- **Cap. 6:** El hijo se llama Miguel, y en el capítulo 3 el narrador también se llama «Miguel» (nombreEnCapitulo). Son personajes distintos: hacedor y miguel_jr.
- **Cap. 6:** El Hacedor aparece ya con «mi propia armadura» y un arma de energía de potencia ajustable que el blog no ha mostrado antes. Se asume que salen del taller de la casita (cap. 5); es una propuesta.
- **Cap. 6:** Los tramos jugables (refugio, el piloto, el disparo y la cura) los lleva el jugador como el Hacedor. Ningún fallo cambia lo que pasa: el piloto no se calma, el disparo le da en la pierna y no es mortal, y Miguel no reconoce a su padre. Calmarlo es muy difícil a propósito: el éxito solo le hace dudar.
- **Cap. 6:** enPantalla corrige solo en pantalla «parihüelas» → «parihuelas». «Racionalicé las provisiones» (por «racioné») se deja literal.
- **Cap. 7:** El pasaje de Oasis salía dos veces en el capítulo publicado; Miguel quitó la segunda copia del MD (24/12) y queda una sola versión, que cierra con «Porque aunque Miguel sabía quién era yo… Pero era mi hijo».
- **Cap. 7:** Nota de canon (Miguel, 09/12/2026): Luis lleva cuerpo de robogato aquí y DummyBot en los caps. 5-6. No es un error: se explica en la historia.
- **Cap. 7:** Nota de canon (Miguel, 09/12/2026): la runa de explosión la aprende del libro que Totovía le deja de su biblioteca para estudiar. No es una de las 9 runas básicas; el punto de tirada usa Herrero Rúnico sin fijar nivel.
- **Cap. 7:** El vehículo se llama «vehiculo aerodeslizador» (párrafo 25) y una línea después «la moto» (párrafo 26). Se deja literal; en el decorado es «aerodeslizador a medio montar».
- **Cap. 7:** El blog dice «unidades militares»; ruinas.html los llama «federales». El personaje es guardia_federal y su nota recoge las dos cosas.
- **Cap. 7:** Las ruinas se ven distintas: el cap. 4 habla de «falsas ruinas griegas» devoradas por la naturaleza; el cap. 7, de edificios recientes con pantallas rotas y cables. Se resuelve con zonas distintas del mismo recorrido (El templo de las redes frente a La tienda de interfaces).
- **Cap. 7:** «Oasis» es a la vez la región (la finca está en Oasis) y «la capital de esta región» (párrafo 5). En pantalla se usa «Oasis, la capital» para la ciudad.
- **Cap. 7:** Las salas de la ciudad (Plataforma de llegada, Niveles comerciales, Puesto del vendedor, Comisaría de barrio, Cafetería) no existen en contenedores.html, que es la zona de la torre de los caps. 8-9. Son propuesta.
- **Cap. 7:** Párrafo 24: «Quizás era la profesión de esta situación nueva vida» parece una frase a medio editar. Se deja literal.
- **Cap. 7:** enPantalla corrige solo en pantalla Necesite → Necesité, sentia → sentía, vehiculo → vehículo y trasporte → transporte. El MD sigue igual.
- **Cap. 7:** Los tramos jugables los lleva el jugador como el Hacedor. Ningún fallo cambia lo que pasa: las patrullas no le descubren, los dos guardias caen sin alarma, saca el botín antes del amanecer, la runa sale, la compra se hace y Miguel es arrestado igual (no hay tirada para impedirlo).
- **Cap. 8:** Las runas de explosión del azúcar y la de ilusión en la piel de Miguel usan Herrero Rúnico y Tatuador Rúnico, sin fijar nivel (no son de las 9 básicas). Son los dos puntos imprescindibles del capítulo: repetirlos cuesta tiempo.
- **Cap. 8:** Párrafo 93: «una sonrisa felin» parece una errata del blog (felina). Se deja literal.
- **Cap. 8:** La casa de Nadine no existía en contenedores.html: se monta como decorado propio (propuesta), con muebles del catálogo.
- **Cap. 8:** Los tramos jugables los lleva el jugador como el Hacedor. Ningún fallo cambia lo que pasa: el furgón se detiene, Luis distrae a los agentes, Miguel sale libre y la runa de ilusión funciona.
- **Cap. 8:** Fuera del capítulo sigue el episodio jugable del rescate (botón «Episodio 1» de la página), que cuenta lo mismo como misión libre.
- **Cap. 9:** El blog llama «la droide» a Kais en este capítulo; el nombre llega en el cap. 10. El personaje es `kais`, con nombre «La droide».
- **Cap. 9:** Los tramos jugables los lleva el jugador como el Hacedor. Ningún fallo cambia lo que pasa: el vendedor ya está muerto, la droide despierta y dice «Papá», el taller arde y salen de Oasis en el camión.
- **Cap. 9:** Fuera del capítulo sigue el episodio jugable del taller (botón «Episodio 2» de la página), que cuenta lo mismo como misión libre.
- **Cap. 10:** El capítulo se reparte entre la finca (taller, jardín, claro) y Oasis (bar, callejón, comisaría, casa de Nadine): el reproductor cambia de página al cambiar de sitio.
- **Cap. 10:** El cuartel de barrio donde está Yara se rueda en la comisaría de barrio del cap. 7 (propuesta). Su interior (la celda del segundo piso) no existe todavía: el tramo jugable es la calle frente al cuartel.
- **Cap. 10:** Beky no tiene cuerpo: es la IA de la moto (propuesta).
- **Cap. 10:** Los tramos jugables los lleva el jugador como el Hacedor. Ningún fallo cambia lo que pasa: el vehículo se diseña, Beky despierta, el cuartel se queda a oscuras y Yara sale sin un disparo.
- **Cap. 11:** Párrafos 46-47: el vehículo aerodeslizador recibe el nombre de Teseo, «por el barco paradójico». Es el origen del nombre de la nave del cap. 1; el decorado usa el vehículo bajo la lona del taller de la torre.
- **Cap. 11:** Marcus, Sara y Samuel no tienen modelo propio: civiles de la línea QS con tinte (propuesta).
- **Cap. 11:** Los tramos jugables los lleva el jugador como el Hacedor. Ningún fallo cambia lo que pasa: la torre se acondiciona, nadie delata a Miguel y el Teseo arranca.
- **Cap. 12:** El capítulo publicado no tiene líneas en blanco entre párrafos: cada línea es un párrafo (porLineas). La última, el índice del blog, se omite.
- **Cap. 12:** El combate del asedio ya existe como modo propio de la torre (torre.html#asedio, combate por actuaciones): al terminar la película se ofrece jugarlo. La película no lo repite.
- **Cap. 12:** Beky usa becky.glb; los soldados, soldado_prueba.glb con tinte corporativo (propuesta). Los edificios vecinos de los cables son las torres más cercanas a este y oeste, como en el asedio.
- **Cap. 12:** La habilidad de la vibroespada (Arma CC Media) es propuesta: una katana recta de cerámica y fibra.
- **Cap. 12:** Los tramos jugables los lleva el jugador como el Hacedor. Ningún fallo cambia lo que pasa: la nave se termina, la escalera cae y el Teseo queda listo.
- **Cap. 13:** Cada línea del capítulo publicado es un párrafo (porLineas), como en el 12.
- **Cap. 13:** El riff del ataque sónico es una pieza original: la canción que cita el capítulo solo aparece en el texto.
- **Cap. 13:** El vuelo se rueda por fuera del Teseo, entre las torres de Oasis; la cabina no existe todavía. El desmayo es un fundido a negro.
- **Cap. 13:** El bosque junto a la mansión es el borde del bosque del claro de aterrizaje de la finca; la nave militar reutiliza el transporte del cap. 7. Sara y Samuel, con tinte de uniforme federal (propuesta).
- **Cap. 13:** Los tramos jugables los lleva el jugador como el Hacedor. Ningún fallo cambia lo que pasa: el Teseo queda escondido y listo para la operación.
- **Cap. 14:** El palacio se rueda en palacio.html: el sector jugable de la ficha de producción (salón de gala con ventanal, vestíbulo, servicio, galería con aseos y custodia de cuatro celdas, dos cotas a 4,2 m). Medidas y distribución, propuesta.
- **Cap. 14:** El regreso, las detenciones y la rampa se ruedan en el claro de la finca. La nave federal es un transporte compacto de cubierta única con rampa de popa (ficha de producción, propuesta); el último tramo termina con la rampa cerrándose.
- **Cap. 14:** Vestuario de gala, camarero y seguridad por tinte sobre los modelos existentes (propuesta). Guardias y federales, soldado_prueba.glb con tinte; prisioneros e invitados, civiles de la línea QS.
- **Cap. 14:** Los tramos jugables los lleva el jugador como el Hacedor. Ningún fallo cambia lo que pasa: las runas revientan las tuberías, los presos salen, el Teseo se los lleva y la rampa federal se cierra.
