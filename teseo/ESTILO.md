# Dirección visual de los recorridos

Resumen operativo para las escenas 3D. **La autoridad es el canon del proyecto**; esto solo lo traduce a luz, paleta y materiales. Si algo choca, manda el canon.

Fuentes (en `SENDA_ERRANTES/`):
- `06_MODULOS/DLC_Oasis.md` (§0 «Cinco imágenes», §3, §7, §11–13)
- `03_LORE_Y_REFERENCIAS/LORE_Identidad_Visual_Corporaciones_DEFINITIVO.md` (Mort, Chafry, TecnoStealer)
- `03_LORE_Y_REFERENCIAS/LORE_Gramaticas_Esteticas_Culturales_DEFINITIVO.md` (marco ideario / gramática / variantes)
- `06_MODULOS/DLC_Tesela_MundoChatarra.md` (§0–2) y `06_MODULOS/MODULO_La_Persecucion_EP7_BORRADOR.md` (EP-7)

Regla del canon que aplica aquí: las imágenes ya aprobadas mandan como precedente; una gramática se superpone al lugar, no lo borra.

## Por mundo

| Lugar | Luz y atmósfera | Paleta | Materiales y gestos |
|---|---|---|---|
| **Oasis, ciudad** (contenedores) | Noche, lluvia fina, niebla en los niveles bajos; neón difuminado en halos; charcos que reflejan neón | Violeta oscuro de base; magenta, cian y ámbar como neón; verde de farmacia | Torres apiladas, pasarelas, generadores, capas de carteles (desaparecidos, trabajo, transporte) |
| **Oasis, selva y ruinas** | Tormentas, verde húmedo; ruinas de la Red Única: pantallas rotas, cables, carteles corroídos; trampillas a búnkeres mejor conservados | Verdes, hormigón manchado; luz fría de búnker | Falsas ruinas clásicas (columnas, calzada de piedra artificial) aún sin poner |
| **Finca de Totovía** | Claro en la selva, luz cálida de casa habitada | Madera, piedra, pizarra, verde | El Corredor de Oasis es el nombre canónico de las aves de monta |
| **Federales** | — | Uniformidad, siluetas limpias, autoridad institucional | Equipo NT6 local, nada que parezca de fuera |
| **EP-7** | Estación médica de más de cien años reconvertida en hangar; huele a metal recalentado y a comida de comedor | Acero frío, blanco clínico envejecido | Forma de colmillo de lobo; puerta de entrada al Vertedero |
| **Vertedero (Mundo Chatarra)** | Penumbra constante, cielo gris, tormentas de óxido al atardecer | Óxido, gris; islas de luz cálida en talleres y bares | «Un taller impecable en medio del óxido» |
| **TecnoStealer** (fragata, Steelfang) | Discreción | Negro, gris, plata, paneles miméticos; cobre o latón solo como acento funcional | Modularidad y kintsugi industrial: reparaciones visibles con acabado de taller, nunca chatarra |
| **Mort** | Iluminación dura y funcional | Gris oscuro y fucsia en uniforme; rojo oscuro y marfil sucio en relieves y propaganda | Brutalismo: hormigón, acero ennegrecido, cascos de calavera, placas y números de serie |
| **Chafry** | Luz integrada, sin sombras duras | Verde botella y blanco sobre negro lacado, marfil y latón | Art déco arqueotecnológico, simetría y verticalidad; «la calma es la advertencia» |

Sin gramática visual decidida todavía (no inventar): Serpent, Primus, Workhouse, el Teseo como nave.

## Cómo se aplica (técnica, `estetica.js`)

- **Luz por imagen** con la paleta del lugar: lo mate recibe poca; lo metálico o mojado, mucha.
- **Resplandor** solo en neón, pantallas y motores; solo en calidad alta y sin pantalla táctil.
- **Sombras de contacto** falsas bajo personajes y objetos.
- **Piloto:** `contenedores.html`. Las demás escenas se pasan una a una.
