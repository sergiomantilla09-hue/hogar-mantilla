# Bingo de la casa
PWA para jugar bingo de 75 balotas (5×5) con cartones de papel escaneados.
- `leer.js`: encuentra la cuadrícula en la foto y lee los números en el mismo teléfono (tesseract.js en `lib/`). Ninguna foto sale del celular.
- `app.js`: juego, tablero, figuras y revisión. Todo queda en `localStorage`.
- `crear.js`: genera cartones nuevos y su PDF tamaño carta. Cada cartón sale de su código impreso (mismo código, mismo cartón): no cambiar ese cálculo.
- `vivo.js`: partida en vivo. Quien la crea es el dueño y decide quién canta; los demás solo ven sus cartones. Habla con `servidor/` (Cloudflare Worker `bingo-vivo`, una sala por partida, se borra tras 7 días sin uso). Publicar el servidor: `npx wrangler deploy` dentro de `servidor/`.
- Solo el administrador crea partidas y cartones: la clave es el secreto `CLAVE` del Worker (`npx wrangler secret put CLAVE`) y se guarda en cada celular como `E.adm`. Los jugadores agregan cartones por código o escaneando, nunca a mano.
- Reglas: nada se desplaza hacia abajo, íconos de línea a color, permisos por el selector del teléfono.
- Al publicar un cambio: subir `CACHE` en `sw.js` y el `?v=` de `app.js`, `leer.js`, `crear.js` y `vivo.js`.
