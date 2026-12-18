# Sprint 1 · rol en los recorridos — reglas, ficha y recursos

Generado por `JUEGO_QS/tools/entrega_reglas.mjs`. Fuente de `reglas.js`: `JUEGO_QS/src/rules/reglas.js`.

| Archivo | Qué es |
|---|---|
| `reglas.js` | Motor de tiradas d100 sin dependencias (v1.0.0). |
| `reglas.test.mjs` | Pruebas: `node --test reglas.test.mjs` (Node 22+). |
| `ficha_qs.schema.json` | Esquema JSON (draft 2020-12) del archivo que guarda la ficha del QS. |
| `ficha_qs.ejemplo.json` | Un export real de la ficha, válido contra el esquema. |
| `recursos.json` | Recursos del canon (los ids que acepta `reglas.js`). |

## 1. La ficha del QS tal como se guarda

La ficha es `FICHA_Personaje_Autocalculada_v4_json_preguntas.html` (Kit de Inicio). Su botón «Guardar JSON» escribe
`{ version: 4, state, form, exportedAt }`:

- **`form`** es un **volcado de todos los campos de la página**, `id → valor`, no una ficha semántica.
  Los números van **como texto** (`"45"`) y las casillas como booleano. En el ejemplo hay 364 claves.
- **`state`** es el estado del asistente: `effectiveProfs`, `compras` (implantes, con su coste en Humanidad),
  `armadura`, `runes`, méritos y defectos elegidos, `historia`…

Lo que importa para jugar (lo mismo que lee el importador del juego, `JUEGO_QS/src/data/adapters/characterImport.js`):

| Campo | Qué es |
|---|---|
| `form.personaje`, `form.tipoPersonaje` | Nombre; tipo (Héroe / Madera de Héroe / Predestinado → 1 / 3 / 9 Puntos Épicos). |
| `form["at-Ca"…"at-H"]` | Atributos **totales** (Ca=CAR, A=AGI, P=PER, C=CON, I=INT, F=FUE, V=VOL, H=HAB). |
| `form["sktot-<rama>-<n>"]` | Habilidades **totales**; `n` es la posición en `x-ordenHabilidades` del esquema. |
| `form.dineroFinal`, `form.equipoInicial` | Dinero («12000 PC») y equipo, una pieza por línea. |
| `state.compras[].hum`, `state.effectiveProfs`, `state.armadura` | Humanidad perdida, profesiones (Iniciado → Alma 10), blindaje. |

El resto son bases y repartos intermedios (`ab-`, `af-`, `ap-`, `skb-`, `skapr-`, `skmod-`), casillas de
méritos y defectos (`mer-#`, `def-#`) y **campos de interfaz** de los generadores (`veh*`, `ref*`, `tienda*`,
`pnjTipo`), marcados `[interfaz]` en el esquema: no son del personaje. Las magnitudes derivadas no se guardan;
se recalculan: PV base = ⌈(AGI+CON+FUE)/6⌉, carga = ⌈(FUE+CON)/4⌉, Humanidad = 100 − Σ hum, Alma accesible =
mín(Alma, ⌊Humanidad/10⌋).

El ejemplo se generó con el propio botón de azar de la ficha (por eso el dinero sale negativo y el nombre es de
relleno) y se ha validado con el esquema y con el importador del juego (lo acepta: Salim).

## 2. `reglas.js`

Se carga con `<script src="reglas.js"></script>` → `window.SENDA_REGLAS` (o `require` en Node). Sin DOM, red ni
librerías. Interpreta igual que el motor del juego (`dice.js`); la prueba de paridad recorre las 100 tiradas.

```js
const R = window.SENDA_REGLAS;
const t = R.tirar({
  habilidad: 55,                        // total de la ficha (sktot-…)
  dificultad: 'dificil',                // muy_facil +20 · facil +10 · normal 0 · dificil −10 · muy_dificil −20 (o un número)
  situacionales: [{ origen: 'humo', valor: -10 }],   // mesa: múltiplos de 5, con la dificultad, tope ±20
  fijos: [{ origen: 'mira', valor: 10 }],            // equipo y méritos: sin tope
  herida: 'sano',                       // herido −10 · tullido −20
  puntoEpico: false,                    // +50
  fallo: { modo: 'ambos', tiempo: { cantidad: 10, unidad: 'minutos' }, recursos: [{ recurso: 'componentes_basicos', cantidad: 1 }] },
  rng: R.rngConSemilla(42),             // opcional: tiradas reproducibles
});
// t → { tirada, tiradaTexto, efectiva, exito, grados, critico, pifia, resultado, reglaDel99, desglose, avisos, coste }
```

- **`resultado`**: `critico` (00/01/02 que aciertan: +3/+2/+1 grados) · `exito` · `fallo` · `pifia` (97/98/99, siempre falla).
- **`grados`**: acierto ⌊(efectiva − tirada)/10⌋+1; fallo −⌈(tirada − efectiva)/10⌉.
- **`reglaDel99`**: con arma, el 99 encasquilla (fuego), rompe (CC estándar) o hace perder el control (CC rara o rúnica).
- **`avisos`**: p. ej. modificadores de mesa recortados al tope.

### El fallo: tiempo, recursos o ambos; sin daño por defecto

Cada punto de tirada declara su `fallo`. `coste` vale `null` si se acierta; si se falla:

```js
{ modo: 'tiempo' | 'recursos' | 'ambos',
  gradosFallo: 2,                                 // mínimo 1
  tiempo: { cantidad: 20, unidad: 'minutos' },    // o null en modo 'recursos'
  recursos: [{ recurso: 'componentes_basicos', cantidad: 2 }],
  dano: 0,                                        // 0 salvo que el punto declare fallo.dano
  complicacion: false }                           // true en pifia: la escena añade un giro
```

- El coste declarado es **por grado de fallo** (`escalar: false` lo deja fijo) y **se dobla en pifia**.
- Sin `fallo` declarado: 10 minutos por grado.
- Unidades: asaltos, turnos, minutos, horas, dias, semanas, saltos. Recursos: solo los ids de `recursos.json`; uno fuera del canon es un error.

Funciones sueltas: `habilidadEfectiva(opciones)`, `d100(rng)`, `interpretar(tirada, efectiva)` (para re-evaluar una
tirada ya hecha, p. ej. tras gastar un Punto Épico), `costeDelFallo(resultado, fallo)`, `rngConSemilla(n)`.

## 3. Recursos del canon

| id | Recurso | Unidad | Fuente |
|---|---|---|---|
| `pc` | Plasti-Créditos (PC) | PC | CAP00 Introducción, glosario; CAP03, glosario |
| `municion` | Munición | disparos | CAP03, selector de munición y fuego repartido; A0 |
| `cargador` | Cargador | cargadores | CAP03 y A0, tabla de cadencia (cargador = 9 equivalentes) |
| `componentes_basicos` | Componentes básicos | lotes | CAP04d Taller, §2 (tornillos, cables, plásticos) |
| `componentes_funcionales` | Componentes funcionales | lotes | CAP04d Taller, §2 (módulos de arma, piezas de motor) |
| `componente_raro` | Componente raro / tecnología de los Antiguos | piezas | CAP04d Taller, §2 |
| `raciones` | Raciones | persona-semana | CAP05 Exploración (200 PC por persona y semana) |
| `helio3` | Helio-3 | saltos | CAP05 Exploración, combustible estándar de los motores de salto |
| `pd` | Puntos de Distorsión (PD) | PD | CAP04b Escuelas (los costes de distorsión se pagan en PV o PD) |
| `perla_blanca` | Perla blanca | perlas (100 PD) | CAP04b; CAP05 (combustible de pulsera: 1 perla blanca por salto) |
| `perla_negra` | Perla negra | perlas (1.000 PD) | CAP04b; CAP05 (10 saltos de pulsera avanzada) |
| `tron` | Tron | unidades | CAP04 / CAP04b (material rúnico; no almacena PD) |
| `tinta_runica` | Tinta rúnica | usos (N1 1, N2 5, N3 25) | CAP04d Taller, §5 |
| `dosis` | Dosis de la Farmacopea | dosis | Anexo Farmacopea del Mosaico |
| `medikit` | Medikit (orgánico o droide) | usos | CAP07 Bestiario (Medikit Droide: 300 PC, recupera 15 PV) |
| `pde` | Puntos de Estructura (PDE) de vehículo | PDE | CAP05 Exploración / capítulo 10, Vehículos |
| `puntos_epicos` | Puntos Épicos (PE) | PE | CAP02; QS (+50 a una tirada) |

- **No existen baterías ni células de energía** en el canon. Si un recorrido necesita «energía»: perlas/PD para lo
  de Distorsión, Helio-3 para naves, munición/cargadores para armas.
- **Herramientas** no son un consumible: el canon las trata como lugar de trabajo (kit portátil −10, taller de
  campaña 0, taller corporativo +10/+20; CAP04d §3). En `reglas.js` van como modificador `fijo`.
- **PV, Humanidad, Alma, Salud Mental y Deriva** son estados del personaje, no costes de un fallo; no se usan por
  defecto (el daño solo si el punto lo declara).

## Pendiente (sprint 2)

El guion del primer capítulo del blog en datos: tramos predefinidos, puntos de tirada (con su `fallo`) e hitos.
