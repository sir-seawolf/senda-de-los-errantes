# Los recorridos 3D de La Senda — qué hay y cómo está hecho

Manifiesto interno (11-12-2026). Va junto a otros tres documentos, que no repite:
- **`CONTRATO.md`**: lo que otros sistemas pueden usar (viajes.json, eventos, URL). Si algo de aquí choca con él, manda el contrato.
- **`ESTILO.md`**: luz, paleta y materiales de cada mundo, sacados del canon.
- **`props/manifest.json`** y **`modelos/indice.json`**: el catálogo de objetos y figuras, con medidas y licencias.

Publicado en https://sir-seawolf.github.io/senda-de-los-errantes/teseo/ (repo `sir-seawolf/senda-de-los-errantes`, carpeta `teseo/`). Se publica al hacer *push* a `main`.

---

## 1. Principios

1. **Páginas independientes.** Cada recorrido es un único `.html` con su escena dentro. Funciona solo, sin servidor propio y sin compilar nada. Los scripts comunes (`*.js`) añaden cosas, pero si uno falla la página sigue funcionando.
2. **Siempre hay una versión de reserva.** Primero se dibuja todo con formas sencillas (cajas, cilindros). Si el catálogo (`props/*.glb`) o las figuras (`modelos/*.glb`) cargan, sustituyen a esas formas; si no cargan, la escena se queda como estaba.
3. **El canon manda.** Los textos de las películas son literales del blog. Las decisiones canónicas están en `CLAUDE.md` del proyecto. Si algo choca, se avisa a Miguel; no se inventa.
4. **Solo contenido propio o CC0.** Lo que no tenga licencia verificada no se publica (ver §6).
5. **Para todos los públicos y en el móvil.** Controles táctiles, menú plegable, calidad baja automática y textos accesibles.

## 2. Las páginas

| Página | Qué es | Capítulos |
|---|---|---|
| `index.html` | La nave Teseo: exterior, interiores y hangar | — |
| `ep7.html` | EP-7, la persecución | módulo EP-7 |
| `tierra.html` | La casa de campo (Tierra) y la selva de llegada a Oasis | películas 2, 3 y 4 |
| `finca.html` | La finca de Totovía: mansión, casita, taller, jungla, ikarús montables | películas 5 y 6 |
| `ruinas.html` | Antiguo Oasis: calles, coches, fachadas, el templo de las redes, el campamento federal y el búnker | 4 y 7 (incursión con sigilo y combate) |
| `contenedores.html` | Oasis ciudad: el bar sin nombre, calle de tiendas, autocaravana y taller del carnicero | 8 y 9 |
| `torre.html` | La zona de contenedores (la torre) y su asedio | 12 y 13 |
| `viajes.html` | Índice de mundos, destinos y episodios (lee `viajes.json`) | — |

Todas usan **three.js r128** (script clásico desde cdnjs) y cámara en primera persona (WASD, arrastrar para mirar, E o botón naranja para actuar).

## 3. Scripts comunes

| Archivo | Qué hace | Lo usa la página así |
|---|---|---|
| `carga.js` | Pantalla de carga: tapa la escena hasta que dejan de llegar modelos y texturas. Tiene un botón «Entrar ya» y emite el evento `senda-cargada` | Se incluye **antes** de three.js |
| `props.js` | Catálogo de objetos: `SENDA_PROPS.poner(amb,nombre,x,y,z,ry,{par})` e `instancias(amb,nombre,[[x,y,z,ry,esc,rz,rx,color]],par)` (una llamada de dibujo por tipo de objeto) | Tras `load` |
| `modelos.js` | Figuras animadas: `SENDA_MODELO.poner(url,[grupo],{altura,skin})`, `anim(G,nombre)`, `ruta(G,puntos)` (andar sin patinar), `skin(G,jpg)` | Tras `load` |
| `perf.js` | Calidad alta/baja y fusión de mallas estáticas del grupo `grp` | Lo que se mueve o se oculta va en `keep()` o directamente en `scene` |
| `pelicula.js` | Reproduce los capítulos (`capitulos/cap_NN.json`): franjas, subtítulos, voz, planos con normas de rodaje y tramos jugables | La página aporta `window.SENDA_ESCENA` (ver §5) |
| `aventura.js`, `reglas/reglas.js` | Ficha del personaje y tiradas d100 (el mismo motor que el QS) | Tramos jugables |
| `combate.js`, `ruinas_combate.js`, `asedio.js` | Combate por actuaciones: núcleo de reglas (probado en Node), línea de tiro, coberturas | ruinas, torre |
| `vida.js` | Gente con necesidades (sed, charla, inquietud) que se mueve por una red de puntos | contenedores |
| `multi.js` | Jugar juntos (2 a 6), ver §4 | Las siete páginas |
| `tienda.js` + `tiendas.json` | Tiendas, bolsa en Plasti-Créditos (PC) y mochila con objetos que se usan, ver §4 | contenedores |
| `movil.js`, `viaje.js`, `sfx.js`, `estetica.js`, `particulas.js`, `vineta.js` | Menú del móvil, viajes entre zonas, sonidos sintetizados, luz por imagen, partículas, viñeta | Opcionales |
| `sw.js` | Caché: imágenes, modelos y JSON salen al instante de la caché y se actualizan por detrás; los HTML y JS se piden primero a la red | Por eso a veces hace falta **Ctrl+F5** |

## 4. Servidor de salas (`servidor_salas/`)

Es un Cloudflare Worker (`senda-salas`), distinto de `senda-partida`. Usa dos Durable Objects con SQLite, del plan gratuito. **Lo despliega Miguel** con `desplegar.bat`, desde `D:\SendaErrantesDev\servidor_salas\`.

- **`Sala`** (`wss://…/sala/CODIGO`): reparte en directo los mensajes entre 2 y 6 personas y no guarda nada.
  - Mensajes: `hola` (nombre, personaje, página), `pos` (posición, giro, si anda, montura), `chat` y `j` (estado de aventuras compartidas, por ejemplo `predator.html`).
  - Límite de 25 mensajes por segundo. Solo admite el origen `sir-seawolf.github.io` y `localhost`.
- **`Bolsa`** (`/bolsa/CODIGO` de 16 caracteres, GET y PUT): guarda los PC y la mochila de cada jugador.
  - Cada PUT lleva la versión leída. Si otro dispositivo escribió antes, responde 409 y la página se pone al día.
  - Admite 60 escrituras por minuto. No hay cuentas: quien tiene el código tiene la bolsa.
- **En la página:**
  - El botón 👥 solo aparece si `/salud` responde.
  - El botón «Ir» lleva al lado de otro jugador o a su página (`?sala=X&ir=Nombre`).
  - Las figuras remotas usan el personaje elegido, y las de los cuerpos base, su *skin*.
- **Objetos con uso:** la página registra lo que hace cada objeto con `SENDA_TIENDA.alUsar(id, fn)`. Por ahora:
  - el medikit da +15 de vitalidad en el cap. 8;
  - cada lote de componentes sustituye una pieza en el taller del cap. 9.
- Los precios marcados `provisional` en `tiendas.json` están pendientes de validar con el manual.

## 5. Las películas de los capítulos

- **Datos:** `capitulos/cap_NN.json`, que se validan con `capitulo.schema.json` y `validarCapitulo.js`.
  - Cada capítulo tiene tramos (`pelicula` o `jugable`) con textos literales, duración y un plano por frase (`plano.ve`: personaje, objeto o lugar).
  - `decorados.json` recoge los nombres de objetos y lugares que la página debe saber situar.
- **Lo que aporta cada página en `SENDA_ESCENA`:**
  - `preparar(tramo)`: coloca figuras, luz y cámara de partida según una tabla `PRE[idTramo]`.
  - `tick`: rutas, órbitas y efectos.
  - `diana(ve)`: dónde está cada cosa nombrada.
  - `ocluye`: si algo tapa el plano.
  - `camara`, `anim`, `salir` y `alTerminar`.
- **Normas de rodaje (en `pelicula.js`):**
  - plano de situación al empezar;
  - eje de 180°;
  - regla de 30°;
  - ningún plano de menos de 2,5 s;
  - tercios;
  - si el personaje anda, la cámara lo acompaña.
- **Cómo se abre:** `pagina.html#capN` arranca el capítulo N en esa página. Los mixtos preguntan si verlos como película con voz o jugarlos.
- **Cambio de página:** un capítulo puede pasar de una página a otra a mitad, y cada tramo se rueda donde corresponde. Así, el cap. 4 empieza en la casa (`tierra.html`), sigue en las ruinas (`ruinas.html`) y llega por la calzada a la finca (`finca.html`).

## 6. Catálogo, figuras y licencias

- **Origen:** la biblioteca de Miguel en `D:\SendaErrantesDev\biblioteca_3d\` (con `indice.csv`).
- **Paso a la web:** con gltf-transform:
  1. se juntan las piezas en un `.glb` por ambientación, cada una como nodo con nombre;
  2. `dedup`, `prune`, `weld` y `quantize`;
  3. texturas a 512 px.

  Si llegan en OBJ (como el templo), primero se convierten con `obj2gltf`.
- **Packs publicados** (todos CC0, créditos en `props/CREDITS.txt`):

  | Pack | Contenido |
  |---|---|
  | `nave`, `clinica`, `finca`, `oasis`, `ruinas`, `armas`, `ep7` | Línea QS, con sus propios créditos |
  | `naturaleza` | Quaternius Stylized Nature |
  | `vehiculos` | Quaternius Car Pack |
  | `ciudad`, `fachadas` | Quaternius Downtown City |
  | `templo` | Fertile Soil Productions, Modular Temple |
- **Arreglos que hacen falta en las piezas de Downtown:** quitar `COLOR_0`/`COLOR_1` (dejaban los bordillos en rojo) y los mapas normal/ORM, y poner `metallic` a 0 (si no, salen negras).
- **Pendientes de licencia** (no se publican hasta verificarla):
  - PSX Style Cars (GGBot);
  - los `.rar` de diner, taberna, gasolinera, Classic 64, 6twelve y Setor 87;
  - lo de `JUEGO_QS/assets` sin el sí de Miguel.
- **Figuras** (`modelos/`):
  - Todas comparten la biblioteca de animaciones `anim_teseo.glb`.
  - Miran a −z dentro de su grupo.
  - Los cuerpos base `cuerpo_hombre` y `cuerpo_mujer` aceptan *skins* JPG sobre `modelos/skins/plantilla_uv.png` (el estilo Counter-Strike; Isthar las pinta).
- **Texturas:** de ambientCG y Poly Haven, CC0. Los créditos están en `img/tex/LEEME.md`. Los grafitis y carteles son de producción propia.

## 7. Reglas técnicas que ya nos han mordido

- **Profundidad logarítmica** (`logarithmicDepthBuffer`): `polygonOffset` no funciona. Dos superficies solapadas necesitan **al menos 2 cm** de separación real (suelos, grafitis, losas).
- **Fusión de `perf.js`:** lo que se anima, se mueve o se oculta no puede ir en `grp`, porque se funde con lo estático. Va en `scene` o en `keep()`. Así se rompieron los ikarús del cap. 6.
- **Tintes en r128:** dos `InstancedMesh` del mismo material, uno con color por instancia y otro sin él, rompen el programa de sombreado. Por eso `props.js` clona el material cuando hay tinte.
- **Orden de los scripts:** `tienda.js`, `props.js` y `modelos.js` se cargan **después** del script de la escena. Lo que los use al arrancar va dentro de `addEventListener('load', …)`.
- **Animaciones:** `LayToIdle` ya empieza boca arriba. `congelar` negativo cuenta desde el final del clip.
- **Los modelos tardan:** `modelos.js` se rinde a los 4 s. En las pruebas se sube a 60 s temporalmente y se deshace antes de publicar.

## 8. Cómo se prueba y se publica

- **Pruebas:**
  - Se usa Playwright con Chromium por software (swiftshader) sobre copias `t_*.html` que cargan three.js en local. Solo esas copias llevan ganchos para mover la cámara (`__C.set`, `__RR`, `__TT`, `__FF`…).
  - Se mira cada cambio en capturas: en general, de cerca y sin errores de consola.
  - El servidor de salas se prueba con Miniflare antes de que Miguel lo despliegue.
- **Publicación:**
  1. Antes de cada commit se borran las copias `t_*.html` y `three.min.js`.
  2. El commit va con las líneas de coautoría.
  3. `git rebase` sobre `origin/main` y `push`.
- **Quién hace qué:**
  - Claude (aquí) integra, prueba y publica.
  - Claude VS trabaja en el mismo repo como «sir-seawolf» (brazaletes, EP-7, *skins*).
  - GPT Code, cuando tiene créditos.
  - Miguel decide el canon y despliega el Worker.
- **Seguridad:**
  - La ADMIN_KEY nunca pasa por ningún agente.
  - No se despliega nada sin el sí de Miguel en el momento.
  - No se publica nada que sitúe la casa real.
  - Para borrar en el PC de Miguel, siempre con su permiso.

## 9. Hecho (resumen)

- **Tierra:**
  - casa de campo con exterior natural (texturas de hierba, caminos curvos, cielo, sierra);
  - ermita visitable;
  - río con puente;
  - parpadeos corregidos.
- **Finca:**
  - unos 280 árboles del catálogo;
  - ikarús con patas articuladas y montables (tecla E);
  - casco del piloto en el cap. 6.
- **Ruinas:**
  - calles del catálogo con líneas borradas, pasos de cebra, tapas y bolardos;
  - 12 coches abandonados;
  - fachadas con huecos en la torre caída;
  - el templo de las redes con columnas, losas rotas y muros caídos;
  - linternas federales corregidas.
- **Oasis ciudad:**
  - bar vestido con botellas, vasos, barriles y carteles;
  - grafitis en los bajos;
  - cinco tiendas con compra.
- **En todas las páginas:**
  - pantalla de carga;
  - jugar juntos con «Ir», monturas y chat;
  - bolsa compartida entre dispositivos.
- **Isthar:** gafas y ojos marrones.
- **Cap. 4 en tres páginas:** casa (`tierra`), templo, tronco hueco y claro (`ruinas`), calzada hasta la mansión (`finca`), que enlaza con el cap. 5.

## 10. Pendiente

- Mecha y caza del hangar del Teseo (a mano: no hay CC0 que sirva).
- El horno de la casa, que parpadea: falta captura.
- Marcar «en uso» en `indice.csv`.
- Precios provisionales de `tiendas.json`.
- Columnas griegas redondas, si Miguel las prefiere a las del pack.
- Lista de Claude VS:
  - ritmo del Teseo;
  - agacharse visual frente al de las reglas;
  - el Predator antiguo;
  - revisión del parche de armas del Quickstart.
