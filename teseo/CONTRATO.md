# Contrato público de los recorridos 3D (`teseo/`)

Borrador 4 · 2026-12-06. Nota: en `viajes.json`, `contenedores` cambió solo de nombre visible («el rescate y el taller del carnicero»); su `id` y su `url` siguen igual. La «zona de contenedores» del canon es `torre`. Lo que aquí figura es lo único en lo que otro sistema (el motor narrativo y táctico, `juego_qs`, el lanzador) puede apoyarse. Todo lo demás es interno y puede cambiar sin aviso.

## 1. Garantía de independencia

- Cada recorrido (`index.html` Teseo, `ep7.html`, `finca.html`, `ruinas.html`) funciona solo, abierto por su URL, sin servidor propio, sin el motor del juego y sin ningún listener.
- Los recorridos **no leen** nada de fuera salvo sus propios recursos (`img/`, `audio/`, `three.js` del CDN) y, opcionalmente, `localStorage` propio.
- El bus de eventos (§4) es de solo emisión: si nadie escucha, no pasa nada. Ningún recorrido espera respuesta.
- `window.SENDA`, `window.__T`, `__S`, `__F`, `__R` y los scripts compartidos (`perf.js`, `sfx.js`, `viaje.js`, `sw.js`) son **internos**. No forman parte del contrato.

## 2. `viajes.json`

```json
{
  "nota": "…",
  "mundos": [
    { "id": "oasis", "nombre": "Oasis", "epoca": "caps. 5–13", "texto": "…",
      "destinos": [
        { "id": "ruinas", "tipo": "zona", "nombre": "…", "caps": "7",
          "url": "ruinas.html", "estado": "disponible", "texto": "…" }
      ] }
  ]
}
```

| Campo | Valores | Notas |
|---|---|---|
| `mundos[].id` | texto estable | No se renombra. |
| `destinos[].id` | texto estable, único en todo el archivo | Clave para enlazar desde fuera. |
| `tipo` | `zona` · `episodio` · `juego` | |
| `estado` | `disponible` · `pronto` | Con `pronto`, `url` puede ser `""`. |
| `url` | relativa a `teseo/`, puede llevar hash (§3) | |
| `caps` | texto libre ("5, 6, 10") | Capítulos del blog. |

Compatibilidad: se pueden **añadir** campos y entradas; no se quitan ni se cambia el significado de los existentes. Un consumidor debe ignorar campos que no conozca.

## 3. Hashes públicos (puntos de entrada)

| URL | Efecto |
|---|---|
| `./#hangar` (Teseo) | Aparece en el hangar, junto a la rampa, con efecto de llegada. |
| `ep7.html#llegada` | Entra en EP-7 con efecto de salto. |
| `ep7.html#vuelo` | Arranca directamente el combate de vuelo con Becky. |
| `ep7.html#casco` | Combate de la mecha de Juanda sobre el casco (cap. 47); al terminar vuelve al Teseo. |
| `finca.html#ruinas` | Aparece en el sendero oeste, viniendo de las ruinas. |
| `contenedores.html` | Episodio 1, el rescate (cap. 8). |
| `contenedores.html#taller` | Episodio 2, el taller del carnicero (cap. 9). |
| `torre.html` | La torre de comunicaciones y su suburbio de contenedores (cap. 11). `#asedio`: el episodio del asedio (caps. 12–13). |

Sin hash, cada página arranca en su punto por defecto. Un hash desconocido se ignora. Algunos hashes se borran de la barra tras usarse (`replaceState`); eso no forma parte del contrato.

## 4. Bus de eventos (opcional)

Un único tipo de evento en `window`:

```js
window.addEventListener('senda:evento', e => console.log(e.detail));
```

Estructura mínima de `detail`:

| Campo | Obligatorio | Ejemplo |
|---|---|---|
| `lugar` | sí | `"ruinas"` (= `id` de `viajes.json`) |
| `tipo` | sí | `"zona"` · `"mision"` (más adelante: `"combate"`, `"objeto"`) |
| `id` | sí | `"El campamento federal"` · `"bunker_federal"` |
| otros | no | `resultado`, `vistas`… según el tipo |

Emitidos hoy:

- `{lugar:'ruinas', tipo:'zona', id:<nombre de la zona>}` al entrar en una zona.
- `{lugar:'ruinas', tipo:'mision', id:'bunker_federal', resultado:'limpia'|'cumplida', vistas:<n>}` al salir del búnker con la mochila llena.
- `contenedores.html` (caps. 8–9):
  - `{lugar:'contenedores', tipo:'episodio', id:'rescate'|'taller'}` al empezar cada episodio.
  - `{lugar:'contenedores', tipo:'zona', id:<nombre de la zona>}`.
  - `{lugar:'contenedores', tipo:'mision', id:'rescate', resultado:'cumplida'}` al huir con Miguel.
  - `{lugar:'contenedores', tipo:'personaje', id:'kais', estado:'activada'}` cuando Kais dice «Papá».
  - `{lugar:'contenedores', tipo:'mision', id:'taller', resultado:'cumplida', kais:true}` al desplegar la cápsula hotpoi.

- `finca.html`: `{lugar:'finca', tipo:'zona', id:<zona>}`.
- `torre.html` (cap. 11, la zona de contenedores):
  - `{lugar:'torre', tipo:'zona', id:<zona>, altura:<m>}`.
  - `{lugar:'torre', tipo:'personaje', id:'becky', estado:'a-medio-convertir'}`.
  - `{lugar:'torre', tipo:'vehiculo', id:'teseo', estado:'encendido'}` cuando se arranca el vehículo del taller.
  - Con `#asedio`: `{lugar:'torre', tipo:'combate', id:'asedio', fase:'inicio'|'escalera-cortada'|'despegue'|'fin'|'derrota'}` y `{lugar:'torre', tipo:'vehiculo', id:'teseo', estado:'despegue'}`.
- `finca.html#despertar`: llegada tras el asedio (cap. 13), en el claro junto al bosque.
- `ep7.html`:
  - `{lugar:'ep7', tipo:'zona', id:<sala>, nivel:<n>}`.
  - `{lugar:'ep7', tipo:'combate', id:'cap47-vuelo'|'cap47-casco', fase:'inicio'}` y, al terminar, `fase:'fin', resultado:'victoria'|'derrota', puntos:<n>`. Los `id` coinciden con los de `viajes.json`.
  - `{lugar:'ep7', tipo:'personaje', id:'becky', estado:'moto'|'mecha'}` al empezar a transformarse (`estado` es la forma a la que pasa).
- `index.html` (Teseo):
  - `{lugar:'teseo', tipo:'zona', id:<sala>, cubierta:<n>}`.
  - `{lugar:'teseo', tipo:'combate', id:'caza'|'teseo', fase:'inicio'}` y `fase:'fin', resultado, puntos`.
  - `{lugar:'teseo', tipo:'personaje', id:'mecha-juanda', estado:'a-bordo'|'fuera'}`.

Una zona se emite solo cuando cambia de nombre (no por cada habitación con el mismo nombre ni por cada recarga del panel).

Cómo llega el evento a un motor que carga el recorrido en un `iframe`:

- **Mismo origen** (motor y recorrido servidos desde el mismo dominio): el padre puede escuchar directamente en la ventana del iframe, `iframe.contentWindow.addEventListener('senda:evento', …)`, una vez cargado. No hace falta nada en el recorrido.
- **Orígenes distintos**: el padre no puede tocar la ventana del iframe. Hará falta un pequeño relé dentro del recorrido que, solo si está dentro de un iframe (`window.parent !== window`), reenvíe cada `senda:evento` con `parent.postMessage({senda:detail}, '*')`; el padre filtra por `event.origin`. **No está implementado todavía**; cuando se añada, será opcional y no cambiará nada al abrir el recorrido suelto.

## 5. Política de compatibilidad

- **Añadir** (destinos, campos, hashes, tipos de evento): libre, se anota aquí.
- **Cambiar o quitar** algo de este documento: se coordina antes entre las dos líneas de trabajo y se mantiene el alias antiguo al menos una versión.
- Las propuestas de la línea de integración se hacen como comentario o PR sobre este archivo, no editándolo directamente hasta acordarlo.
- Pruebas: cada recorrido tiene las suyas (Playwright, ganchos `__T`/`__S`/`__F`/`__R`, internos). Las de integración prueban solo lo que figura aquí.

## 6. Figuras GLB (entrega de la línea de QS)

- Formato, escala, nombres de nodos y animaciones: `modelos/LEEME.md`.
- Entrega: el archivo en `teseo/modelos/` y su alta en `modelos/indice.json` (añadir, no reescribir). Una página solo pide los GLB que figuran en el índice.
- Orientación: el GLB mira a +Z (estándar glTF); `teseo/` lo gira 180° al colocarlo. Nodos `ojos` y `paneles` (el grupo entero se llama exactamente `paneles`). Si se usan animaciones de la biblioteca compartida de QS, sus pistas de posición se escalan por `userData.senda.rigScale` del modelo.
- Son siempre opcionales: si un GLB falta, tarda más de 4 s o falla, la página usa su figura sencilla y no muestra errores.
- `modelos.js` es interno de los recorridos; la integración en cada escena la hace la línea de los recorridos.
