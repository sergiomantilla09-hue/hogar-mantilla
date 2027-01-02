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

  // Dibuja una hoja con un lápiz {caja, bola, raya, poli, texto}; el mismo dibujo sirve para la vista previa y el PDF.
  const FAMILIA = 'Familia Mantilla', NOCHE = '#0b3d49', ORO = '#ffd23f', CLARO = ['#e6f0fc', '#fce8ea', '#f1e9f9', '#e4f4ed', '#fdeee0'];
  const estrella = (x, y, r) => Array.from({ length: 10 }, (_, i) => { const a = Math.PI * (i / 5 - .5), q = i % 2 ? r * .45 : r; return [x + q * Math.cos(a), y + q * Math.sin(a)]; });
  function hoja(z, cods, pp, desde) {
    const [cs, fs] = ACOMODO[pp], sep = 24, { w, h, m } = HOJA;
    const aw = (w - 2 * m - sep * (cs - 1)) / cs, ah = (h - 2 * m - sep * (fs - 1)) / fs;
    for (let c = 1; c < cs; c++) z.raya(w / 2, 18, w / 2, h - 18, '#9aa9ad', .7, 1);
    for (let f = 1; f < fs; f++) { const y = m + f * (ah + sep) - sep / 2; z.raya(18, y, w - 18, y, '#9aa9ad', .7, 1); }
    // u = alto de una casilla; todo lo demás se mide con ella
    const u = Math.min(ah / 8.35, aw / 5.4), an = Math.min((aw - u * .4) / 5, u * 1.7), W = an * 5 + u * .4, H = u * 8.35;
    cods.forEach((cod, k) => {
      const x = m + (k % cs) * (aw + sep) + (aw - W) / 2, y = m + Math.floor(k / cs) * (ah + sep) + (ah - H) / 2, cx = x + W / 2, gx = x + u * .2;
      z.caja(x, y, W, H, u * .35, NOCHE);
      // confeti: siempre en los mismos sitios, a los lados del nombre
      [[.035, .42], [.075, .72], [.1, .28], [.9, .28], [.925, .72], [.965, .42]].forEach(([a, b], i) => i === 1 || i === 4 ? z.poli(estrella(x + a * W, y + b * u, u * .12), ORO) : z.bola(x + a * W, y + b * u, u * .06, ['#5fa8ff', ORO, '#ff8a95', '#6fdcab'][i % 4]));
      z.texto(cx, y + u * .5, u * .66, FAMILIA, ORO, 1, 1);
      [...'BINGO'].forEach((l, c) => {
        const bx = gx + (c + .5) * an, by = y + u * 1.58, r = u * .56;
        z.bola(bx, by, r, '#ffffff'); z.bola(bx, by, r * .9, COL[c]); z.bola(bx, by, r * .64, '#ffffff'); z.texto(bx, by, r * 1.02, l, COL[c], 1);
        z.bola(bx - r * .5, by - r * .58, r * .1, '#ffffff');
      });
      const gy = y + u * 2.3, g = u * .035;   // entre casillas queda el fondo oscuro: así el lector de fotos encuentra la cuadrícula
      carton(cod).forEach((n, i) => {
        const c = i % 5, a = gx + c * an, b = gy + Math.floor(i / 5) * u;
        z.caja(a + g, b + g, an - 2 * g, u - 2 * g, u * .13, n ? CLARO[c] : ORO);
        if (n) z.texto(a + an / 2, b + u / 2, u * .62, String(n), TINTA, 1);
        else { z.poli(estrella(a + an / 2, b + u * .4, u * .29), COL[1]); z.texto(a + an / 2, b + u * .82, u * .19, 'LIBRE', TINTA, 1); }
      });
      const py = y + u * 7.83;
      z.texto(x + u * .35, py, u * .36, 'Cartón N.º ' + String(desde + k + 1).padStart(3, '0'), '#ffffff', 0);
      z.texto(x + W - u * .35, py, u * .36, 'Código ' + cod, ORO, 2);
    });
  }

  function svg(cods, pp, desde = 0) {
    let s = '';
    hoja({
      caja: (x, y, w, h, r, c) => s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`,
      bola: (x, y, r, c) => s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`,
      poli: (p, c) => s += `<path d="M${p.map(q => q.join(' ')).join('L')}Z" fill="${c}"/>`,
      raya: (x1, y1, x2, y2, c, g, cortada) => s += `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="${g}" ${cortada ? 'stroke-dasharray="5 4"' : ''}/>`,
      texto: (x, y, t, v, c, al, cur) => s += `<text x="${x}" y="${y + t * (cur ? .3 : .36)}" font-size="${t}" fill="${c}" text-anchor="${['start', 'middle', 'end'][al]}" ${cur ? 'font-family="Times New Roman,Times,serif" font-style="italic"' : ''}>${v}</text>`
    }, cods, pp, desde);
    return `<svg viewBox="0 0 ${HOJA.w} ${HOJA.h}" font-family="Helvetica,Arial,sans-serif" font-weight="700" role="img" aria-label="Vista previa de la primera hoja"><rect width="100%" height="100%" fill="#fff"/>${s}</svg>`;
  }

  // Anchos en milésimas de las dos letras del PDF: Helvetica-Bold (las cifras miden 556) y Times-BoldItalic para el nombre.
  const ancho = (l, w) => Object.fromEntries([...l].map((c, i) => [c, w[i]]));
  const ANCHO = ancho('ABCDEFGHIJKLMNOPQRSTUVWXYZ .ºóadgiortn', [722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 365, 611, 556, 611, 611, 278, 611, 389, 333, 611]);
  const CURSIVA = ancho('FamiliaMnt ', [667, 500, 778, 278, 278, 278, 500, 889, 556, 278, 250]);
  function pdf(cods, pp, desde = 0) {
    const f = v => String(+v.toFixed(2)), Y = y => f(HOJA.h - y), rgb = c => [1, 3, 5].map(i => f(parseInt(c.slice(i, i + 2), 16) / 255)).join(' ');
    const lit = s => '(' + [...s].map(c => /[\\()]/.test(c) ? '\\' + c : c > '~' ? '\\' + c.charCodeAt(0).toString(8).padStart(3, '0') : c).join('') + ')';
    const P = (x, y) => `${f(x)} ${Y(y)}`, K = .5523;
    const caja = (x, y, w, h, r, c) => { const q = r * (1 - K), X = x + w, B = y + h; return `${rgb(c)} rg ${P(x + r, y)} m ${P(X - r, y)} l ${P(X - q, y)} ${P(X, y + q)} ${P(X, y + r)} c ${P(X, B - r)} l ${P(X, B - q)} ${P(X - q, B)} ${P(X - r, B)} c ${P(x + r, B)} l ${P(x + q, B)} ${P(x, B - q)} ${P(x, B - r)} c ${P(x, y + r)} l ${P(x, y + q)} ${P(x + q, y)} ${P(x + r, y)} c f\n`; };
    const ob = [], hojas = [];
    for (let i = 0; i < cods.length; i += pp) {
      let s = '';
      hoja({
        caja: (...a) => s += caja(...a),
        bola: (x, y, r, c) => s += caja(x - r, y - r, 2 * r, 2 * r, r, c),
        poli: (p, c) => s += `${rgb(c)} rg ${p.map((q, j) => P(...q) + (j ? ' l' : ' m')).join(' ')} f\n`,
        raya: (x1, y1, x2, y2, c, g, cortada) => s += `${rgb(c)} RG ${g} w [${cortada ? '5 4' : ''}] 0 d ${P(x1, y1)} m ${P(x2, y2)} l S\n`,
        texto: (x, y, t, v, c, al, cur) => { const an = [...v].reduce((a, l) => a + ((cur ? CURSIVA : ANCHO)[l] || 556), 0) * t / 1000; s += `BT ${rgb(c)} rg /${cur ? 'C' : 'F'} ${f(t)} Tf ${P(x - an * al / 2, y + t * (cur ? .3 : .36))} Td ${lit(v)} Tj ET\n`; }
      }, cods.slice(i, i + pp), pp, desde + i);
      hojas.push(s);
    }
    ob.push('<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</PrintScaling/None>>>>');
    ob.push(`<</Type/Pages/Count ${hojas.length}/Kids[${hojas.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}]/MediaBox[0 0 ${HOJA.w} ${HOJA.h}]/Resources<</Font<</F 3 0 R/C 4 0 R>>>>>>`);
    for (const t of ['Helvetica-Bold', 'Times-BoldItalic']) ob.push(`<</Type/Font/Subtype/Type1/BaseFont/${t}/Encoding/WinAnsiEncoding>>`);
    hojas.forEach((s, i) => ob.push(`<</Type/Page/Parent 2 0 R/Contents ${6 + i * 2} 0 R>>`, `<</Length ${s.length}>>\nstream\n${s}endstream`));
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
