# Bingo de la casa
PWA para jugar bingo de 75 balotas (5×5) con cartones de papel escaneados.
- `leer.js`: encuentra la cuadrícula en la foto y lee los números en el mismo teléfono (tesseract.js en `lib/`). Ninguna foto sale del celular.
- `app.js`: juego, tablero, figuras y revisión. Todo queda en `localStorage`.
- `crear.js`: genera cartones nuevos y su PDF tamaño carta. Cada cartón sale de su código impreso (mismo código, mismo cartón): no cambiar ese cálculo.
- Reglas: nada se desplaza hacia abajo, íconos de línea a color, permisos por el selector del teléfono.
- Al publicar un cambio: subir `CACHE` en `sw.js` y el `?v=` de `app.js`, `leer.js` y `crear.js`.
