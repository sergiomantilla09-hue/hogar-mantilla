'use strict';
// Generador de cartones: cada cartón nace de un código corto, y el PDF tamaño carta se arma aquí mismo, sin librerías.
const Crear = (() => {
  const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // sin I, L, O, 0 ni 1, que se confunden al leerlos
  const COL = ['#1f6fd6', '#d62f3f', '#7a3fb5', '#14875a', '#c95a00'], TINTA = '#10272d';
  const HOJA = { w: 612, h: 792, m: 36 };          // carta: 8,5 × 11 pulgadas, en puntos
  const ACOMODO = { 1: [1, 1], 2: [1, 2], 4: [2, 2], 6: [2, 3] };   // cartones por hoja: [columnas, filas]

  function codigo() {
    const b = new Uint32Array(5); crypto.getRandomValues(b);
    return [...b].map(x => ABC[x % ABC.length]).join('');
  }
  // El mismo código da siempre el mismo cartón. No cambiar este cálculo: los cartones ya impresos dependen de él.
  function carton(cod) {
    cod = String(cod).toUpperCase().replace(/[\s-]/g, '');
    if (cod.length !== 5 || [...cod].some(c => !ABC.includes(c))) return null;   // código mal escrito
    let s = 2166136261; for (const c of cod) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
    const azar = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const n = Array(25);
    for (let c = 0; c < 5; c++) {                  // B 1–15, I 16–30, N 31–45, G 46–60, O 61–75
      const b = Array.from({ length: 15 }, (_, i) => c * 15 + i + 1);
      for (let r = 0; r < 5; r++) n[r * 5 + c] = b.splice(Math.floor(azar() * b.length), 1)[0];
    }
    n[12] = 0; return n;
  }
  function lote(k, ya = []) {                      // completa hasta k códigos, todos con cartones distintos
    const r = [...ya], vistos = new Set(r.map(c => carton(c).join()));
    while (r.length < k) { const c = codigo(), t = carton(c).join(); if (!vistos.has(t)) { vistos.add(t); r.push(c); } }
    return r;
  }

  // Dibuja una hoja con un lápiz {caja, raya, texto}; el mismo dibujo sirve para la vista previa y el PDF.
  function hoja(z, cods, pp, desde) {
    const [cs, fs] = ACOMODO[pp], sep = 30, { w, h, m } = HOJA;
    const aw = (w - 2 * m - sep * (cs - 1)) / cs, ah = (h - 2 * m - sep * (fs - 1)) / fs;
    for (let c = 1; c < cs; c++) z.raya(w / 2, 18, w / 2, h - 18, '#9aa9ad', .7, 1);
    for (let f = 1; f < fs; f++) { const y = m + f * (ah + sep) - sep / 2; z.raya(18, y, w - 18, y, '#9aa9ad', .7, 1); }
    cods.forEach((cod, k) => {
      const pie = 20, alto = Math.min((ah - pie) / 5.75, aw / 5), an = Math.min(aw / 5, alto * 1.4), cab = alto * .75, W = an * 5, H = cab + alto * 5;
      const x = m + (k % cs) * (aw + sep) + (aw - W) / 2, y = m + Math.floor(k / cs) * (ah + sep) + (ah - H - pie) / 2;
      const fn = Math.min(alto * .62, an * .58);
      [...'BINGO'].forEach((l, c) => { z.caja(x + c * an, y, an, cab, COL[c]); z.texto(x + (c + .5) * an, y + cab / 2, cab * .8, l, '#ffffff', 1); });
      carton(cod).forEach((n, i) => {
        const cx = x + (i % 5 + .5) * an, cy = y + cab + (Math.floor(i / 5) + .5) * alto;
        z.texto(cx, cy, n ? fn : an * .25, n ? String(n) : 'LIBRE', TINTA, 1);
      });
      for (let i = 1; i < 5; i++) { z.raya(x + i * an, y + cab, x + i * an, y + H, TINTA, 1); z.raya(x, y + cab + i * alto, x + W, y + cab + i * alto, TINTA, 1); }
      for (const v of [y, y + cab, y + H]) z.raya(x - 1, v, x + W + 1, v, TINTA, 2);
      for (const v of [x, x + W]) z.raya(v, y, v, y + H, TINTA, 2);
      z.texto(x, y + H + 14, 11, `Cartón ${desde + k + 1}  ·  Código ${cod}`, TINTA, 0);
    });
  }

  function svg(cods, pp) {
    let s = '';
    hoja({
      caja: (x, y, w, h, c) => s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`,
      raya: (x1, y1, x2, y2, c, g, cortada) => s += `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="${g}" ${cortada ? 'stroke-dasharray="5 4"' : ''}/>`,
      texto: (x, y, t, v, c, centro) => s += `<text x="${x}" y="${y + t * .36}" font-size="${t}" fill="${c}" ${centro ? 'text-anchor="middle"' : ''}>${v}</text>`
    }, cods, pp, 0);
    return `<svg viewBox="0 0 ${HOJA.w} ${HOJA.h}" font-family="Helvetica,Arial,sans-serif" font-weight="700" role="img" aria-label="Vista previa de la primera hoja"><rect width="100%" height="100%" fill="#fff"/>${s}</svg>`;
  }

  // Anchos de Helvetica-Bold (milésimas) de lo que va centrado; las cifras miden todas 556.
  const ANCHO = { B: 722, I: 278, N: 722, G: 778, O: 778, L: 611, R: 722, E: 667 };
  function pdf(cods, pp) {
    const f = v => String(+v.toFixed(2)), Y = y => f(HOJA.h - y), rgb = c => [1, 3, 5].map(i => f(parseInt(c.slice(i, i + 2), 16) / 255)).join(' ');
    const lit = s => '(' + [...s].map(c => /[\\()]/.test(c) ? '\\' + c : c > '~' ? '\\' + c.charCodeAt(0).toString(8).padStart(3, '0') : c).join('') + ')';
    const ob = [], hojas = [];
    for (let i = 0; i < cods.length; i += pp) {
      let s = '';
      hoja({
        caja: (x, y, w, h, c) => s += `${rgb(c)} rg ${f(x)} ${Y(y + h)} ${f(w)} ${f(h)} re f\n`,
        raya: (x1, y1, x2, y2, c, g, cortada) => s += `${rgb(c)} RG ${g} w [${cortada ? '5 4' : ''}] 0 d ${f(x1)} ${Y(y1)} m ${f(x2)} ${Y(y2)} l S\n`,
        texto: (x, y, t, v, c, centro) => { const an = centro ? [...v].reduce((a, l) => a + (ANCHO[l] || 556), 0) * t / 1000 : 0; s += `BT ${rgb(c)} rg /F ${f(t)} Tf ${f(x - an / 2)} ${Y(y + t * .36)} Td ${lit(v)} Tj ET\n`; }
      }, cods.slice(i, i + pp), pp, i);
      hojas.push(s);
    }
    ob.push('<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</PrintScaling/None>>>>');
    ob.push(`<</Type/Pages/Count ${hojas.length}/Kids[${hojas.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}]/MediaBox[0 0 ${HOJA.w} ${HOJA.h}]/Resources<</Font<</F 3 0 R>>>>>>`);
    ob.push('<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>');
    hojas.forEach((s, i) => ob.push(`<</Type/Page/Parent 2 0 R/Contents ${5 + i * 2} 0 R>>`, `<</Length ${s.length}>>\nstream\n${s}endstream`));
    let d = '%PDF-1.4\n'; const pos = ob.map((o, i) => { const p = d.length; d += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; }), xr = d.length;
    d += `xref\n0 ${ob.length + 1}\n0000000000 65535 f \n${pos.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${ob.length + 1}/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`;
    return new Blob([d], { type: 'application/pdf' });   // todo es ASCII: un carácter, un byte
  }

  // En el celular se abre el menú de compartir (Imprimir, Guardar en Archivos, WhatsApp); en el computador se descarga.
  async function entregar(blob, nom) {
    const a = new File([blob], nom, { type: 'application/pdf' });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [a] })) {
      try { await navigator.share({ files: [a] }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = nom; document.body.append(l); l.click(); l.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
  return { carton, lote, svg, pdf, entregar };
})();
