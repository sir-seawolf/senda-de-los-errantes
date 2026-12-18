# Figuras GLB opcionales

Las páginas de `teseo/` dibujan sus personajes con figuras sencillas. Si aquí hay un GLB **y figura en `indice.json`**, `modelos.js` lo carga y lo pone en lugar de la figura sencilla. Si no carga en 4 s o falla, la página sigue igual. Ningún recorrido depende de estos archivos.

## Requisitos de cada GLB

- glTF 2.0 binario (`.glb`), sin Draco ni KTX2 por ahora.
- Y arriba, 1 unidad = 1 m, origen en los pies, mirando a +Z (el estándar glTF). `modelos.js` lo gira 180° al colocarlo, porque las figuras de `teseo/` miran a −Z; con `{frente:'-z'}` no lo gira.
- Como máximo 10 000 triángulos; objetivo, 1 MB en total; una sola textura de hasta 1024 px.
- Nodos o materiales con nombre (en minúsculas):
  - `ojos…`: material con emisión; la página lo enciende y lo apaga.
  - `paneles…`: piezas que la página puede ocultar.
- Animaciones con nombre: `idle`, `walk`, `sit`. Opcional: `despertar`. Si falta una, se usa `idle`.

## Alta de un modelo

1. Copiar el archivo aquí (p. ej. `kais.glb`).
2. Añadirlo a `indice.json`: `"modelos": [{"archivo": "kais.glb", "altura": 1.38, "version": 1}]`.
3. Las páginas que lo usan hoy: `contenedores.html` (Kais en el taller y siguiéndote) y `finca.html` (Kais sentada en el salón).

## Pilotos

| Archivo | Personaje | Altura | Estado |
|---|---|---|---|
| `kais.glb` | Kais, droide (caps. 9 en adelante) | 1,35–1,40 m | encargado a la línea de QS |


## Objetos del catálogo (`props/`)
Entregados por la línea QS (CC0, Quaternius + piezas propias): `nave`, `clinica`, `oasis`, `ruinas`, `armas` y `manifest.json`. Se colocan con `props.js` (`SENDA_PROPS.poner`, `puerta`, `enMano`). Detalle en `ENTREGA_QS.md`.
