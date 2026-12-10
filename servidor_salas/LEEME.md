# senda-salas — servidor para «jugar juntos»

Reparte en directo la posición y los mensajes de 2 a 6 personas que recorren los escenarios del Teseo.
No guarda nada ni usa claves: cada sala es un Durable Object de Cloudflare que vive mientras haya alguien dentro.
Es un Worker aparte del de las campañas (`senda-partida`), que no se toca.

## Desplegar (una vez; lo hace Miguel en su PC)

1. Hace falta Node.js (https://nodejs.org, versión LTS). Comprueba con `node -v`.
2. Doble clic en `desplegar.bat`. La primera vez abre el navegador para entrar en Cloudflare: entras tú y das permiso.
3. Al terminar dice la dirección: debe ser `https://senda-salas.pascualcaballero.workers.dev`.
   Si sale otra, hay que cambiarla en `teseo/multi.js` (primera línea, `SRV`).
4. Comprueba que abre https://senda-salas.pascualcaballero.workers.dev/salud («senda-salas: en marcha»).

Hasta que esté desplegado, las páginas no muestran el botón 👥: comprueban `/salud` antes de enseñarlo.

## Cómo funciona

- `wss://…/sala/CODIGO` (4 a 8 letras o cifras) abre la conexión; a la séptima persona responde «Sala llena».
- Mensajes: `hola` (nombre, personaje, página), `pos` (x, y, z, giro, si anda), `chat` (texto, 200 caracteres).
- Límite de 25 mensajes por segundo por persona; sólo acepta conexiones desde sir-seawolf.github.io (y localhost para pruebas).
- Plan gratuito de Cloudflare: los Durable Objects con SQLite entran en él.
