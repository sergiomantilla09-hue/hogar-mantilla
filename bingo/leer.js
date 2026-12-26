/* Lectura del cartón: encontrar la cuadrícula en la foto y leer cada número. Todo pasa en el teléfono. */
const Leer = (() => {
  // --- geometría ---
  // homografía del cuadrado unidad a q=[tl,tr,br,bl]
  function homo(q) {
    const [a, b, c, d] = q, dx1 = b.x - c.x, dx2 = d.x - c.x, dx3 = a.x - b.x + c.x - d.x,
      dy1 = b.y - c.y, dy2 = d.y - c.y, dy3 = a.y - b.y + c.y - d.y, det = dx1 * dy2 - dx2 * dy1 || 1e-9,
      g = (dx3 * dy2 - dx2 * dy3) / det, h = (dx1 * dy3 - dx3 * dy1) / det;
    return (u, v) => {
      const w = g * u + h * v + 1;
      return { x: ((b.x - a.x + g * b.x) * u + (d.x - a.x + h * d.x) * v + a.x) / w,
               y: ((b.y - a.y + g * b.y) * u + (d.y - a.y + h * d.y) * v + a.y) / w };
    };
  }
  function gris(cv) {
    const { width: w, height: h } = cv, d = cv.getContext('2d').getImageData(0, 0, w, h).data, g = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8;
    return { g, w, h };
  }
  function bil(im, x, y) {
    x = Math.max(0, Math.min(im.w - 1.001, x)); y = Math.max(0, Math.min(im.h - 1.001, y));
    const i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * im.w + i, g = im.g;
    return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + im.w] * (1 - a) + g[k + im.w + 1] * a) * b;
  }
  // componentes conectados (8 vecinos)
  function comps(m, w, h, cuatro) {
    const lab = new Int32Array(w * h), out = [], st = [];
    for (let s = 0; s < m.length; s++) {
      if (!m[s] || lab[s]) continue;
      const id = out.length + 1, c = { id, n: 0, x0: w, x1: 0, y0: h, y1: 0, e: [[1e9], [-1e9], [-1e9], [1e9]] };
      lab[s] = id; st.push(s);
      while (st.length) {
        const p = st.pop(), x = p % w, y = (p / w) | 0; c.n++;
        if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
        if (x + y < c.e[0][0]) c.e[0] = [x + y, x, y]; if (x - y > c.e[1][0]) c.e[1] = [x - y, x, y];
        if (x + y > c.e[2][0]) c.e[2] = [x + y, x, y]; if (x - y < c.e[3][0]) c.e[3] = [x - y, x, y];
        for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
          if (cuatro && i && j) continue;
          const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
          const q = Y * w + X; if (m[q] && !lab[q]) { lab[q] = id; st.push(q); }
        }
      }
      out.push(c);
    }
    return { lab, out };
  }

  // seis rayas seguidas a igual distancia = 5 casillas
  const seisRayas = (p, n) => rayas(p, n, .8) || rayas(p, n, .55);
  function rayas(p, n, th) {
    const pk = []; let ini = -1;
    for (let i = 0; i <= n; i++) {
      const on = i < n && p[i] > th;
      if (on && ini < 0) ini = i;
      if (!on && ini >= 0) { pk.push(ini > 0 && i - ini > 9 ? i - 3 : (ini + i - 1) / 2); ini = -1; }
    }
    let best = null;
    for (let a = 0; a < pk.length; a++) for (let b = a + 1; b < pk.length; b++) {
      const s = pk[b] - pk[a]; if (s < n * .06) continue;
      const run = [pk[a], pk[b]];
      while (run.length < 6) {
        const t = run[run.length - 1] + s, m = pk.find(x => Math.abs(x - t) < s * .14); if (m === undefined) break; run.push(m);
      }
      // de haber varias, la más grande y, en empate, la de más abajo (arriba va BINGO)
      if (run.length === 6 && (!best || s > best.s * 1.12 || (s > best.s * .88 && run[5] > best.b))) best = { a: run[0], b: run[5], s: (run[5] - run[1]) / 4 };
    }
    // un encabezado de color engorda la primera raya: se recalcula con el paso medio
    if (best) best.a = Math.max(0, best.b - 5 * best.s);
    return best;
  }

  // homografía por mínimos cuadrados: pares [u, v, x, y]
  function ajustar(P) {
    const A = Array.from({ length: 8 }, () => new Float64Array(9));
    for (const [u, v, x, y] of P) for (const f of [[u, v, 1, 0, 0, 0, -u * x, -v * x, x], [0, 0, 0, u, v, 1, -u * y, -v * y, y]])
      for (let i = 0; i < 8; i++) for (let j = 0; j < 9; j++) A[i][j] += f[i] * f[j];
    for (let i = 0; i < 8; i++) {
      let p = i; for (let k = i + 1; k < 8; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k;
      [A[i], A[p]] = [A[p], A[i]]; if (Math.abs(A[i][i]) < 1e-9) return null;
      for (let k = 0; k < 8; k++) if (k !== i) { const f = A[k][i] / A[i][i]; for (let j = i; j < 9; j++) A[k][j] -= f * A[i][j]; }
    }
    const t = A.map((f, i) => f[8] / f[i]);
    return (u, v) => { const z = t[6] * u + t[7] * v + 1; return { x: (t[0] * u + t[1] * v + t[2]) / z, y: (t[3] * u + t[4] * v + t[5]) / z }; };
  }
  // las casillas mismas: manchas claras del mismo tamaño puestas en 5 x 5. Sirve con marcos gruesos.
  function porCasillas(m, w, h) {
    const inv = m.map(v => 1 - v), cs = comps(inv, w, h, true).out.map(c => ({ w: c.x1 - c.x0 + 1, h: c.y1 - c.y0 + 1, x: (c.x0 + c.x1) / 2, y: (c.y0 + c.y1) / 2, n: c.n }))
      .filter(c => c.w > w * .022 && c.w < w * .24 && c.h > h * .015 && c.h < h * .24 && c.w / c.h > .5 && c.w / c.h < 2.2 && c.n > c.w * c.h * .3), res = [];
    for (const s of cs) {
      if (s.u) continue;
      const g = [s]; s.u = 1; s.f = s.c = 0;
      for (let k = 0; k < g.length; k++) { const a = g[k];
        for (const b of cs) { if (b.u || Math.abs(b.w / a.w - 1) > .25 || Math.abs(b.h / a.h - 1) > .25) continue;
          const dx = (b.x - a.x) / a.w, dy = (b.y - a.y) / a.h, ix = Math.round(dx), iy = Math.round(dy);
          if (Math.abs(ix) + Math.abs(iy) !== 1 || Math.abs(dx - ix) > .28 || Math.abs(dy - iy) > .28) continue;
          b.u = 1; b.f = a.f + iy; b.c = a.c + ix; g.push(b); } }
      if (g.length < 15) continue;
      const c0 = Math.min(...g.map(c => c.c)), c1 = Math.max(...g.map(c => c.c)), f0 = Math.min(...g.map(c => c.f)), f1 = Math.max(...g.map(c => c.f));
      if (c1 - c0 !== 4 || f1 - f0 < 4 || f1 - f0 > 6) continue;
      let P = g.filter(c => c.f > f1 - 5).map(c => [(c.c - c0 + .5) / 5, (c.f - f1 + 4.5) / 5, c.x, c.y]); if (P.length < 14) continue;
      let H = ajustar(P); if (!H) continue;
      const err = p => { const q = H(p[0], p[1]); return Math.hypot(q.x - p[2], q.y - p[3]); }, Q = P.filter(p => err(p) < s.w * .08); if (Q.length >= 12) H = ajustar(Q) || H;
      res.push([H(0, 0), H(1, 0), H(1, 1), H(0, 1)]);
    }
    return res;
  }

  // si el cartón salió lejos, las rayas finas se pierden al achicar: segundo intento con más detalle
  const buscar = cv => { const q = buscarA(cv, 1100); return q.length || Math.max(cv.width, cv.height) < 1300 ? q : buscarA(cv, 2200); };
  function buscarA(cv, lado) {
    const k = Math.min(1, lado / Math.max(cv.width, cv.height)), t = document.createElement('canvas');
    t.width = Math.round(cv.width * k); t.height = Math.round(cv.height * k);
    t.getContext('2d').drawImage(cv, 0, 0, t.width, t.height);
    const { g, w, h } = gris(t), I = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) for (let x = 0, s = 0; x < w; x++) { s += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; }
    const r = Math.max(8, Math.round(Math.min(w, h) / 40)), res = [];
    for (const signo of [1, -1]) {           // rayas oscuras; si no hay, rayas claras
      const m = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const a = Math.max(0, x - r), b = Math.min(w, x + r + 1), c = Math.max(0, y - r), d = Math.min(h, y + r + 1), W = w + 1;
        const med = (I[d * W + b] - I[c * W + b] - I[d * W + a] + I[c * W + a]) / ((b - a) * (d - c));
        m[y * w + x] = signo * (med - g[y * w + x]) > 9 ? 1 : 0;
      }
      for (const q of porCasillas(m, w, h)) res.push(q.map(p => ({ x: p.x / k, y: p.y / k })));
      if (res.length) break;
      const { lab, out } = comps(m, w, h);
      for (const c of out) {
        if (c.x1 - c.x0 < w * .14 || c.y1 - c.y0 < h * .1) continue;
        const q = c.e.map(e => ({ x: e[1], y: e[2] })), H = homo(q), n = 300, px = new Float32Array(n), py = new Float32Array(n);
        const hit = (u, v) => { const p = H(u, v), X = Math.round(p.x), Y = Math.round(p.y);
          for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const a = X + i, b = Y + j; if (a >= 0 && b >= 0 && a < w && b < h && lab[b * w + a] === c.id) return 1; } return 0; };
        for (let i = 0; i < n; i++) for (let j = 0; j < 100; j++) { px[i] += hit(i / (n - 1), .3 + .7 * j / 99) / 100; py[i] += hit(j / 99, i / (n - 1)) / 100; }
        const X = seisRayas(px, n), Y = seisRayas(py, n); if (!X || !Y) continue;
        const z = n - 1;
        res.push([[X.a, Y.a], [X.b, Y.a], [X.b, Y.b], [X.a, Y.b]].map(([u, v]) => { const p = H(u / z, v / z); return { x: p.x / k, y: p.y / k }; }));
      }
      if (res.length) break;
    }
    const alto = q => q[3].y - q[0].y;
    return res.sort((a, b) => Math.abs(a[0].y - b[0].y) < alto(a) * .5 ? a[0].x - b[0].x : a[0].y - b[0].y);
  }

  // --- una casilla: aislar los dígitos y dejarlos negros sobre blanco ---
  const S = 112;
  function casilla(im, H, f, c) {
    const v = new Uint8Array(S * S), hist = new Uint32Array(256);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const p = H((c + .03 + .94 * (x + .5) / S) / 5, (f + .03 + .94 * (y + .5) / S) / 5); const t = bil(im, p.x, p.y) | 0; v[y * S + x] = t; hist[t]++;
    }
    // Otsu
    let sum = 0, sB = 0, wB = 0, mx = -1, th = 128; for (let i = 0; i < 256; i++) sum += i * hist[i];
    for (let i = 0; i < 256; i++) { wB += hist[i]; if (!wB) continue; const wF = S * S - wB; if (!wF) break; sB += i * hist[i];
      const d = sB / wB - (sum - sB) / wF, q = wB * wF * d * d; if (q > mx) { mx = q; th = i; } }
    let osc = 0; for (const p of v) if (p <= th) osc++;
    const inv = osc > S * S * .55, m = new Uint8Array(S * S);
    for (let i = 0; i < m.length; i++) m[i] = (v[i] <= th) !== inv ? 1 : 0;
    // quitar los restos de raya del borde, para que no se peguen a un dígito que la toca
    const B = S * .13 | 0, lleno = f => { let n = 0; for (let t = 0; t < S; t++) if (f(t)) n++; return n > S * .8; };
    for (const [ini, paso] of [[0, 1], [S - 1, -1]]) for (const vert of [true, false]) {
      let hasta = -1;
      for (let d = 0; d < B; d++) { const e = ini + paso * d, o = d ? e - paso : e; if (lleno(t => vert ? m[t * S + e] || m[t * S + o] : m[e * S + t] || m[o * S + t])) hasta = d; }
      for (let d = 0; d <= hasta; d++) for (let t = 0; t < S; t++) { const e = ini + paso * d; m[vert ? t * S + e : e * S + t] = 0; }
    }
    const { lab, out } = comps(m, S, S);
    let ok = out.filter(k => { const h = k.y1 - k.y0 + 1, w = k.x1 - k.x0 + 1;
      return h > S * .2 && h < S * .93 && w < S * .85 && k.n > 40 && !(w < S * .09 && (k.x0 < 2 || k.x1 > S - 3)) && !(k.y0 < 1 && k.y1 > S - 2); });
    if (!ok.length) return null;
    const hm = Math.max(...ok.map(k => k.y1 - k.y0)); ok = ok.filter(k => k.y1 - k.y0 > hm * .6);
    const x0 = Math.min(...ok.map(k => k.x0)), x1 = Math.max(...ok.map(k => k.x1)), y0 = Math.min(...ok.map(k => k.y0)), y1 = Math.max(...ok.map(k => k.y1));
    const ids = new Set(ok.map(k => k.id)), W = x1 - x0 + 1, A = y1 - y0 + 1, a = document.createElement('canvas'); a.width = W + 4; a.height = A + 4;
    const cx = a.getContext('2d'), d = cx.createImageData(W + 4, A + 4); d.data.fill(255);
    let lo = 255, hi = 0; for (const p of v) { if (p < lo) lo = p; if (p > hi) hi = p; }
    for (let y = -2; y < A + 2; y++) for (let x = -2; x < W + 2; x++) {
      const X = x + x0, Y = y + y0; let cerca = 0;
      for (let j = -1; j < 2 && !cerca; j++) for (let i = -1; i < 2; i++) { const p = X + i, q = Y + j; if (p >= 0 && q >= 0 && p < S && q < S && ids.has(lab[q * S + p])) { cerca = 1; break; } }
      if (!cerca || X < 0 || Y < 0 || X >= S || Y >= S) continue;
      let t = (v[Y * S + X] - lo) / (hi - lo || 1); if (inv) t = 1 - t; t = Math.max(0, Math.min(1, (t - .15) / .7)) * 255;
      const o = ((y + 2) * (W + 4) + x + 2) * 4; d.data[o] = d.data[o + 1] = d.data[o + 2] = t;
    }
    cx.putImageData(d, 0, 0);
    const z = 44 / A, r = document.createElement('canvas'); r.width = Math.round((W + 4) * z) + 48; r.height = 92;
    const rx = r.getContext('2d'); rx.fillStyle = '#fff'; rx.fillRect(0, 0, r.width, 92); rx.imageSmoothingQuality = 'high'; rx.drawImage(a, 24, 22, (W + 4) * z, (A + 4) * z);
    return r;
  }

  let motor = null;
  function preparar() {
    return motor ||= (async () => {
      if (!window.Tesseract) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/tesseract.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
      const b = new URL('lib/', location.href).href;
      const w = await Tesseract.createWorker('eng', 1, { workerPath: b + 'worker.min.js', corePath: b, langPath: b, workerBlobURL: false, gzip: true });
      await w.setParameters({ tessedit_char_whitelist: '0123456789', tessedit_pageseg_mode: '8' });
      return w;
    })().catch(e => { motor = null; throw e; });
  }

  async function numeros(cv, q, avance) {
    const w = await preparar(), im = gris(cv), H = homo(q), n = Array(25).fill(null), duda = Array(25).fill(false);
    for (let i = 0; i < 25; i++) {
      avance?.(i);
      if (i === 12) { n[i] = 0; continue; }
      const c = i % 5, enCol = x => x > c * 15 && x <= c * 15 + 15, z = casilla(im, H, (i / 5) | 0, c);
      if (!z) { duda[i] = true; continue; }
      let best = null;
      for (const psm of ['8', '7', '13']) {   // si no cuadra con la columna, se intenta de otra manera
        await w.setParameters({ tessedit_pageseg_mode: psm });
        const r = (await w.recognize(z)).data, v = +r.text.replace(/\D/g, '');
        if (enCol(v) && (!best || r.confidence > best.k)) best = { v, k: r.confidence };
        if (best && best.k > 75) break;
      }
      if (best) { n[i] = best.v; duda[i] = best.k < 60; } else duda[i] = true;
    }
    n.forEach((v, i) => { if (v && n.indexOf(v) !== n.lastIndexOf(v)) duda[i] = true; });
    return { n, duda };
  }

  function enderezar(cv, q, T = 420) {
    const H = homo(q), s = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height), o = document.createElement('canvas'); o.width = o.height = T;
    const x = o.getContext('2d'), d = x.createImageData(T, T);
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
      const p = H(i / T, j / T), X = Math.max(0, Math.min(cv.width - 1, p.x | 0)), Y = Math.max(0, Math.min(cv.height - 1, p.y | 0)), a = (Y * cv.width + X) * 4, b = (j * T + i) * 4;
      d.data[b] = s.data[a]; d.data[b + 1] = s.data[a + 1]; d.data[b + 2] = s.data[a + 2]; d.data[b + 3] = 255;
    }
    x.putImageData(d, 0, 0); return o;
  }
  return { homo, buscar, numeros, enderezar, preparar };
})();
