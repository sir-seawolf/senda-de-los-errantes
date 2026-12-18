# Entrega para teseo/ · modelos 3D

Generada por `JUEGO_QS/tools/entrega_teseo.mjs`. Detalle completo: `JUEGO_QS/docs/MODELOS_3D_Y_ANIMACIONES.md`.
Todo CC0. Metros, base en y = 0, **mirando a +Z**, izquierda del personaje en +X.

| Archivo | Peso | Notas |
|---|---|---|
| `kais.glb` | 839 KB | 1,38 m · `rigScale` 0.75186 · animaciones `idle`, `walk`, `sit`, `sit_enter`, `sit_exit`, `despertar` |
| `soldado_prueba.glb` | 631 KB | 1,85 m · `rigScale` 1.03486 · animaciones `idle`, `walk`, `Pistol_Idle_Loop`, `Pistol_Aim_Neutral`, `Pistol_Shoot`, `Pistol_Reload`, `Hit_Chest`, `Death01` |
| `civil_hombre_1.glb` | 624 KB | 1.78 m · `rigScale` 0.99927 · animaciones `idle`, `walk`, `sit`, `Idle_Talking_Loop`, `Sitting_Talking_Loop` |
| `civil_hombre_2.glb` | 627 KB | 1.72 m · `rigScale` 0.97944 · animaciones `idle`, `walk`, `sit`, `Idle_Talking_Loop`, `Sitting_Talking_Loop` |
| `civil_mujer_1.glb` | 653 KB | 1.68 m · `rigScale` 0.95823 · animaciones `idle`, `walk`, `sit`, `Idle_Talking_Loop`, `Sitting_Talking_Loop` |
| `civil_mujer_2.glb` | 659 KB | 1.62 m · `rigScale` 0.92301 · animaciones `idle`, `walk`, `sit`, `Idle_Talking_Loop`, `Sitting_Talking_Loop` |
| `anim_teseo.glb` | 1169 KB | Solo esqueleto + animaciones, **a escala de referencia**: multiplicar las pistas `.position` por el `rigScale` de cada modelo (`userData.senda.rigScale` del nodo `<modelo>_root`). |

## Animaciones de `anim_teseo.glb` (nombres fijos de la biblioteca)

| Pediste | Animación |
|---|---|
| walk | `Walk_Loop` |
| run | `Jog_Fwd_Loop` (trote) · `Sprint_Loop` (carrera) |
| sit | `Sitting_Enter` → `Sitting_Idle_Loop` → `Sitting_Exit` |
| talk | `Idle_Talking_Loop` |
| interact | `Interact` |
| cower | **No existe en la biblioteca.** Lo más cercano: `Crouch_Idle_Loop` (agachado en reposo). |
| Hit_Chest · Death01 | `Hit_Chest` · `Death01` (termina tumbado boca arriba) |
| Pistol_* | `Pistol_Idle_Loop` · `Pistol_Aim_Up` · `Pistol_Aim_Neutral` · `Pistol_Aim_Down` · `Pistol_Shoot` · `Pistol_Reload` |
| (reposo) | `Idle_Loop` |

Los sufijos `_Loop` y las poses `Pistol_Aim_*` se repiten en bucle; el resto se reproduce una vez.

## Materiales (para recolorear por bando)

Nombres exactos de material en `soldado_prueba.glb`:

| Material | Qué es |
|---|---|
| `uniforme` | Traje integral (cuerpo). |
| `blindaje` | Casco, peto, espaldar, placa abdominal, hombreras, rodilleras. |
| `ojos` | Visor emisivo (nodo `ojos` → `ojos_visor`). |
| `mecanica` | Guantes, botas, protectores de antebrazo, mentonera. |
| `correaje` | Cinturón, bolsas y pistolera. |
| `arma_metal` | Pistola. |

Cada material es único dentro del archivo: cambiar su `color` (o `emissive` en `ojos`) recolorea todas las piezas que lo usan.
Civiles (`civil_*.glb`): `piel`, `ropa` (parte de arriba), `ropa2` (pantalón), `calzado`, `pelo` (pelo, barba y cejas) e `iris`.
Las cuatro bases: `civil_hombre_1` (pelo con raya, manga larga), `civil_hombre_2` (rapado y barba, manga corta),
`civil_mujer_1` (melena, manga larga), `civil_mujer_2` (moño, manga corta). Con el tinte salen muchas más combinaciones.
Kais: `marfil_desgastado`, `mecanica_grafito`, `metal_expuesto`, `rostro_sintetico`, `pelo_plateado`, `ojos`, `cobre_interno`, `cuero_cinturon`.

## Huesos de las manos (para enganchar taza, paraguas, arma)

Los mismos en los dos modelos (esqueleto `quaternius-ual`):

- Mano derecha: `hand_r` · mano izquierda: `hand_l`. El origen del hueso está en la **muñeca**.
- Para el punto de agarre, usar el centro entre `hand_r` y `middle_01_r` (nudillos), desplazado hacia la palma;
  la pistola del soldado está montada así (nodo `arma`, ocultable).
- Dedos: `index_01_r`…`index_03_r`, `middle_*`, `ring_*`, `pinky_*`, `thumb_01_r`…`thumb_03_r` (`_l` para la izquierda).

## Catálogo de objetos (`props/`)

Un `.glb` por ambientación (`nave`, `clinica`, `oasis`, `ruinas`, `finca`, `armas`) y `manifest.json` con medidas, triángulos,
primitivas y origen de cada objeto. Cada objeto es un nodo de primer nivel con su nombre fijo y transformación
identidad, base centrada en el origen, mirando a +Z.

- Puertas (`puerta_automatica`, `puerta_clinica`): hijos `<nombre>_marco`, `<nombre>_hoja_L`, `<nombre>_hoja_R`.
  Abrir: `hoja_L` hacia −X y `hoja_R` hacia +X, cada una `recorridoM` del manifiesto.
- `camilla`: colchón a 0,82 m del suelo, cabecera hacia −Z.
- Finca, salón del té: `sillon` (0,9 m de ancho, 0,97 m de alto, asiento a 0,45 m), `sofa` (el mismo, 1,55 m) y
  `mesa_te` (Ø 1,1 m, 0,75 m). Tapicería en el material `tapiceria` (granate por defecto; teñir a verde botella
  si se quiere), madera en `madera`, botones del capitoné en `laton`.
- Teseo: `puesto_pilotaje` (el piloto mira a +Z), `consola_mando` (el operador se pone en +Z), pantallas de pared
  `pantalla_radar`, `pantalla_navegacion`, `pantalla_estado`, `pantalla_terminal`, `pantalla_holo` (panel translúcido)
  y emblemas `emblema_teseo` y `emblema_hestia`. Las pantallas son materiales emisivos con imagen
  (`pantalla_*`, `holo`): se pueden animar cambiando su `map`/`emissiveMap` o desplazando `offset`. Además, piezas
  del MegaKit: `ventanal`, `claraboya`, `ventana_suelo`, `luz_pared`, `luz_suelo`, `luz_pequena`, `panel_acceso`,
  `ventilador`, `columna`. La consola y el panel de acceso muestran nuestro terminal en lugar de la marca del kit.
- Cabina de mando (piezas sueltas para la consola que ya tenéis bajo el ventanal): `asiento_piloto` (piloto y
  copiloto; mira a +Z, asiento a 0,5 m), `asiento_auxiliar` (los dos traspuestos, con arnés), monitores de sobremesa
  `monitor_radar`, `monitor_navegacion`, `monitor_estado`, `monitor_terminal` (sustituyen a las cajas) y
  `panel_mandos` (0,9 × 0,3 m, para apoyar sobre la consola entre los monitores).
- Luces y pantallas son emisivas: con bloom en la escena brillan de verdad.
- Tuberías y cables (en `nave` y `clinica`): módulos del MegaKit a escala común; base en y = 0, colocarlos a la altura deseada.
- Armas (`armas.glb`: `pistola`, `revolver`, `rifle`, `francotirador`, `granada`): origen en el agarre, cañón hacia +Z.
  Engancharlas como hijo del hueso `montajeMano.hueso` (`hand_r`) con `posicion × rigScale` del personaje y
  `rotacion` (cuaternión x, y, z, w) del manifiesto. Vale para Kais, el soldado y cualquier cuerpo del mismo
  esqueleto. Si el modelo ya lleva arma propia (nodo `arma` del soldado), ocultarla.
- Colores: los materiales guardan el color en lineal (glTF). Para teñir desde código con three r128, convertir el hex:
  `material.color.setHex(0x2e3236).convertSRGBToLinear()`; sin eso sale bastante más claro de lo pedido.
