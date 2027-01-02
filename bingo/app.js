'use strict';
const $ = s => document.querySelector(s), L = 'BINGO', TOPE = 12;
const I = Object.fromEntries(Object.entries({
  cam: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
  img: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5-4 3 2 4-5 5 6"/>',
  lap: '<path d="m4 20 1-5L16 4l4 4L9 19z"/><path d="m14 6 4 4"/>', des: '<path d="M8 5 4 9l4 4"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  nue: '<path d="M20 11a8 8 0 1 0-2 6"/><path d="M20 5v6h-6"/>', car: '<rect x="4" y="7" width="12" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-2"/><path d="M4 12h12M10 7v14"/>',
  bol: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', ok: '<path d="m5 13 4 4L19 7"/>',
  gir: '<path d="M4 11a8 8 0 1 1 2 6"/><path d="M4 5v6h6"/>', bas: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', sig: '<path d="M5 12h14M13 6l6 6-6 6"/>', mas: '<path d="M12 5v14M5 12h14"/>', men: '<path d="M5 12h14"/>',
  viv: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6"/>', com: '<path d="M12 15V3M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>', cod: '<path d="M9 4 7 20M17 4l-2 16M4 9h16M4 15h16"/>',
  imp: '<path d="M7 9V3h10v6M7 18H4v-7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7h-3"/><path d="M7 14h10v7H7z"/>'
}).map(([k, v]) => [k, `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${v}</svg>`]));
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const col = n => Math.floor((n - 1) / 15);

// --- figuras: lista de máscaras; gana la que se complete primero ---
const M = t => [...t.replace(/\s/g, '')].map(Number), fr = (f) => Array.from({ length: 25 }, (_, i) => +f((i / 5) | 0, i % 5));
const FIG = {
  linea: ['Una línea', [...Array(5)].flatMap((_, k) => [fr(r => r === k), fr((r, c) => c === k)]).concat([fr((r, c) => r === c), fr((r, c) => r + c === 4)])],
  esq: ['4 esquinas', [fr((r, c) => r % 4 === 0 && c % 4 === 0)]], equis: ['La X', [fr((r, c) => r === c || r + c === 4)]],
  ele: ['La L', [fr((r, c) => c === 0 || r === 4)]], o: ['La O', [fr((r, c) => r % 4 === 0 || c % 4 === 0)]],
  cruz: ['La cruz', [fr((r, c) => r === 2 || c === 2)]], te: ['La T', [fr((r, c) => r === 0 || c === 2)]], lleno: ['Cartón lleno', [fr(() => 1)]]
};

// --- estado: queda guardado en el celular ---
const LL = 'bingo-casa-v1';
let E = { ct: [], sal: [], volt: [], fig: 'linea', mia: null, auto: false, cant: [] };
try { E = { ...E, ...JSON.parse(localStorage.getItem(LL) || '{}') }; } catch {}
let hist = [];
const guardar = () => { try { localStorage.setItem(LL, JSON.stringify(E)); } catch {} };
const foto = () => { hist.push(JSON.stringify([E.sal, E.volt, E.cant])); if (hist.length > 80) hist.shift(); };
const figura = () => E.fig === 'mia' && E.mia ? ['Mi figura', [E.mia]] : FIG[E.fig] || FIG.linea;
const mini = m => `<span class="mini">${m.map(v => `<i class="${v ? 'x' : ''}"></i>`).join('')}</span>`;
const muestra = k => k === 'linea' ? fr(r => r === 2) : (k === 'mia' ? E.mia || fr(() => 0) : FIG[k][1][0]);
const volteada = n => n === 0 || E.volt.includes(n);
function falta(c) { return Math.min(...figura()[1].map(m => m.reduce((s, v, i) => s + (v && !volteada(c.n[i]) ? 1 : 0), 0))); }

// --- jugar ---
function ficha(n) {                     // tocar una ficha del cartón la voltea en todos los cartones
  if (!n) return; if (Vivo.on) return Vivo.ficha(n); foto();
  if (E.volt.includes(n)) { E.volt = E.volt.filter(x => x !== n); E.sal = E.sal.filter(x => x !== n); }
  else { E.volt.push(n); if (!E.sal.includes(n)) E.sal.push(n); }
  tras(n);
}
function cantar(n) {                    // marcar en el tablero lo que cantaron
  if (Vivo.on) return Vivo.cantar(n); foto(); const ya = E.sal.includes(n);
  if (ya) { E.sal = E.sal.filter(x => x !== n); E.volt = E.volt.filter(x => x !== n); }
  else { E.sal.push(n); if (E.auto) E.volt.push(n); }
  if (!ya) cerrar('cT'); else tablero();
  tras(n);
}
function tras(n) {
  guardar(); pintar();
  document.querySelectorAll(`.f[data-n="${n}"]`).forEach(e => e.animate?.([{ transform: 'perspective(300px) rotateY(90deg)' }, { transform: 'none' }], { duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 230, easing: 'ease-out' }));
  if (Vivo.on) return Vivo.revisar();
  E.cant = E.cant.filter(id => { const c = E.ct.find(c => c.id === id); return c && falta(c) === 0; });
  const g = E.ct.filter(c => falta(c) === 0 && !E.cant.includes(c.id));
  if (g.length) { E.cant.push(...g.map(c => c.id)); dialogo(`<div class="grande">¡Bingo!</div><h2>${g.map(c => esc(c.nom)).join(' y ')}</h2><p>Completaste: ${figura()[0].toLowerCase()}. Cántalo ya.</p>`, [['Seguir jugando', 'ok', 'p']]); }
  guardar();
}
function pintar() {
  const hay = E.ct.length > 0 || Vivo.on, u = [...E.sal].reverse();
  $('#fig').innerHTML = mini(muestra(E.fig === 'mia' && !E.mia ? 'linea' : E.fig)) + figura()[0];
  $('#vac').hidden = hay; $('#mesa').hidden = !hay; $('#sal').hidden = !hay; $('nav').hidden = !hay; $('#fig').hidden = !hay;
  $('#bDes').disabled = !hist.length;
  $('#ult').innerHTML = u.length ? u.slice(0, 20).map((n, i) => `<span class="bola ${i ? '' : 'g'}" style="--c:var(--c${col(n)})"><span>${i ? '' : `<small>${L[col(n)]}</small>`}${n}</span></span>`).slice(0, Math.max(3, Math.floor(($('#sal').clientWidth - 130) / 40))).join('') + `<b>${u.length} de 75</b>` : '<p>Aquí van quedando las balotas que salen.</p>';
  $('#tab').innerHTML = [0, 1, 2, 3, 4].map(c => `<span class="l" style="--l:color-mix(in srgb,var(--c${c}) 45%,#fff)">${L[c]}</span>` + Array.from({ length: 15 }, (_, i) => { const n = c * 15 + i + 1; return `<span ${E.sal.includes(n) ? `class="x" style="--c:var(--c${c})"` : ''}>${n}</span>`; }).join('')).join('');
  Vivo.pintar(); if (hay) mesa();
}
function medidas(W, H, k) {             // el acomodo que deje las fichas más grandes
  let b = null;
  for (let cs = 1; cs <= k; cs++) {
    const fs = Math.ceil(k / cs), w0 = ((W - 9 * (cs - 1)) / cs - 10 - 12) / 5, alto = (H - 9 * (fs - 1) - 6) / fs - 34 - 15, h = Math.min(alto / 5.55, 96), w = Math.min(w0, h * 1.9, 120), hh = Math.min(h, w * 1.12), s = w * hh * Math.min(1, hh / 34);
    if (w > 0 && hh > 0 && (!b || s > b.s)) b = { s, cs, w, h: hh };
  }
  return b || { cs: 1, w: 30, h: 30 };
}
function grilla(c, o = {}) {
  const f = o.fig;
  return `<div class="gr">${[...L].map((l, i) => `<i style="--c:var(--c${i})">${l}</i>`).join('')}${c.n.map((n, i) => {
    const v = o.edit ? false : volteada(n), s = !o.edit && !v && E.sal.includes(n);
    return `<button class="f ${v ? 'v' : ''} ${s ? 's' : ''} ${f && !f[i] ? 'no' : ''} ${o.duda?.[i] ? 'd' : ''} ${o.act === i ? 'a' : ''}" data-n="${n ?? ''}" data-i="${i}" style="--c:var(--c${i % 5})${n === 0 ? ';font-size:calc(var(--fs)*.55)' : ''}" ${v && n ? 'aria-pressed="true"' : ''}>${n === 0 ? 'Libre' : n ?? ''}</button>`; }).join('')}</div>`;
}
const vars = m => `--w:${m.w}px;--h:${m.h}px;--ch:${m.h * .55}px;--fs:${Math.min(m.h * .62, m.w * .56)}px`;
function mesa() {
  if (!E.ct.length) { $('#mesa').innerHTML = Vivo.sinCarton(); if ($('#pts')) $('#pts').hidden = true; return; }
  const el = $('#mesa'), W = el.clientWidth - 2, H = el.clientHeight, pp = W > 700 ? 6 : 4, N = E.ct.length, x = el.scrollLeft, varias = N > pp;
  const m = medidas(W, H - (varias ? 14 : 0), Math.min(N, pp)), fg = figura()[1], una = fg.length === 1 && E.fig !== 'lleno' ? fg[0] : null;
  let h = '';
  for (let p = 0; p < N; p += pp) h += `<div class="pag ${m.h < 44 ? 'chi' : ''}" style="grid-template-columns:repeat(${Math.min(m.cs, N)},auto);${vars(m)}">${E.ct.slice(p, p + pp).map(c => { const k = falta(c);
    return `<div class="ct ${k ? '' : 'gana'}"><div class="n"><span>${esc(c.nom)}</span><span>${k ? (k === 1 ? '¡1 para ganar!' : 'Faltan ' + c.n.filter(n => !volteada(n)).length) : '¡Bingo!'}</span></div>${grilla(c, { fig: una })}</div>`; }).join('')}</div>`;
  el.innerHTML = h; el.scrollLeft = x;
  let pt = $('#pts'); if (!pt) { pt = document.createElement('div'); pt.id = 'pts'; $('#app').append(pt); el.onscroll = puntos; }
  pt.hidden = !varias; pt.innerHTML = varias ? Array.from({ length: Math.ceil(N / pp) }, () => '<i></i>').join('') : ''; pt.style.top = el.getBoundingClientRect().bottom - 9 + 'px'; puntos();
}
function puntos() { const e = $('#mesa'), k = Math.round(e.scrollLeft / e.clientWidth); [...($('#pts')?.children || [])].forEach((i, j) => i.className = j === k ? 'x' : ''); }

// --- pantallas ---
const abrir = (id, h) => { const e = $('#' + id); e.innerHTML = h; e.hidden = false; return e; }, cerrar = id => { $('#' + id).hidden = true; };
const top_ = (t, id) => `<div class="top"><h2>${t}</h2><button data-x="${id}" aria-label="Cerrar">${I.x}</button></div>`;
document.addEventListener('click', e => { const x = e.target.closest('[data-x]'); if (x) cerrar(x.dataset.x); });
function dialogo(h, bs) {
  return new Promise(ok => { const d = $('#dlg'); d.innerHTML = `<div role="dialog">${h}${bs.map((b, i) => `<button class="bt ${b[2] || ''}" data-r="${i}">${b[1] ? I[b[1]] : ''}${b[0]}</button>`).join('')}</div>`; d.hidden = false;
    d.onclick = e => { const b = e.target.closest('[data-r]'); if (b) { d.hidden = true; ok(+b.dataset.r); } }; });
}
function tablero() {
  const mios = new Set(E.ct.flatMap(c => c.n)), ver = Vivo.on && !Vivo.canta;
  const e = abrir('cT', top_(ver ? 'Balotas que han salido' : Vivo.on ? '¿Qué balota salió?' : '¿Qué balota cantaron?', 'cT') + `<div class="g">${[0, 1, 2, 3, 4].map(c => `<b style="--c:var(--c${c})">${L[c]}</b>` + Array.from({ length: 15 }, (_, i) => { const n = c * 15 + i + 1; return `<button data-b="${n}" class="${E.sal.includes(n) ? 'x' : mios.has(n) ? 'm' : ''}" style="--c:var(--c${c})">${n}</button>`; }).join('')).join('')}</div>
    <div><p class="nota">Con borde amarillo, los que tienes tú.${ver ? '' : ' Toca otra vez uno marcado para quitarlo.'}</p>${Vivo.canta ? `<button class="bt" id="tAz" ${E.sal.length > 74 ? 'disabled' : ''}>${I.bol}Sacar una al azar</button>` : ''}<button class="sw" role="switch" aria-checked="${E.auto}">Voltear solas mis fichas<i></i></button></div>`);
  e.onclick = v => { const b = v.target.closest('[data-b]'); if (b) return cantar(+b.dataset.b); if (v.target.closest('#tAz')) return Vivo.azar();
    if (v.target.closest('.sw')) { E.auto = !E.auto; if (E.auto) { foto(); E.volt = [...new Set([...E.volt, ...E.sal])]; } tablero(); tras(0); } };
}
function figuras() {
  if (Vivo.on && !Vivo.canta) return Vivo.avisar('La figura la elige quien canta.');
  const e = abrir('cF', top_('¿Con qué figura se gana?', 'cF') + `<div class="g">${[...Object.keys(FIG), 'mia'].map(k => `<button data-f="${k}" class="${E.fig === k ? 'x' : ''}">${mini(muestra(k))}${k === 'mia' ? 'Dibujar otra' : FIG[k][0]}</button>`).join('')}</div><p class="nota">Una línea vale horizontal, vertical o diagonal.</p>`);
  e.onclick = v => { const b = v.target.closest('[data-f]'); if (!b) return; if (b.dataset.f === 'mia') return dibujar(); if (Vivo.on) { cerrar('cF'); return Vivo.figura(b.dataset.f); } E.fig = b.dataset.f; E.cant = []; cerrar('cF'); tras(0); };
}
function dibujar() {
  let m = E.mia ? [...E.mia] : fr(() => 0);
  const e = $('#cD'), p = () => { abrir('cD', top_('Dibuja la figura', 'cD') + `<div class="g">${m.map((v, i) => `<button data-d="${i}" class="${v ? 'x' : ''}" aria-label="Casilla ${i + 1}"></button>`).join('')}</div><button class="bt p" id="dOk" ${m.some(Boolean) ? '' : 'disabled'}>${I.ok}Jugar con esta figura</button>`); };
  p(); e.onclick = v => { const b = v.target.closest('[data-d]'); if (b) { m[b.dataset.d] ^= 1; p(); } else if (v.target.closest('#dOk')) { if (Vivo.on) { cerrar('cD'); cerrar('cF'); return Vivo.figura('mia', m); } E.mia = m; E.fig = 'mia'; E.cant = []; cerrar('cD'); cerrar('cF'); tras(0); } };
}
function lista() {
  const lleno = E.ct.length >= TOPE;
  const e = abrir('cL', top_('Mis cartones', 'cL') + `<div class="g">${E.ct.map(c => `<button data-c="${c.id}">${esc(c.nom)}<span>${c.n.map(n => `<em style="font-style:normal">${n || '·'}</em>`).join('')}</span></button>`).join('')}</div>
    <div style="display:grid;gap:9px"><p class="nota">${lleno ? `Van ${TOPE}, que es el máximo. Borra alguno para agregar otro.` : 'Toca un cartón para corregirlo o borrarlo.'}</p><div class="fila"><button class="bt p" data-h="foto" ${lleno ? 'disabled' : ''}>${I.cam}Tomar foto</button><button class="bt" data-h="crear">${I.imp}En PDF</button></div><div class="fila"><button class="bt" data-h="album" ${lleno ? 'disabled' : ''}>${I.img}Mis fotos</button><button class="bt" data-h="mano" ${lleno ? 'disabled' : ''}>${I.lap}A mano</button><button class="bt" data-h="codigo" ${lleno ? 'disabled' : ''}>${I.cod}Código</button></div></div>`);
  e.onclick = v => { const b = v.target.closest('[data-c]'); if (b) { const c = E.ct.find(c => c.id === b.dataset.c); revisar({ id: c.id, nom: c.nom, n: [...c.n], duda: [] }); } };
}

// --- crear cartones para imprimir ---
// La numeración sigue después del último PDF descargado (E.num), para que no haya dos cartones con el mismo número.
let G = { pp: 4, ho: 1, cods: [], desde: null }, TH = 50;
function crear() {
  const e = $('#cG'), p = () => {
    const k = G.pp * G.ho; G.cods = Crear.lote(k, G.cods); G.desde ??= E.num || 0;
    abrir('cG', top_('Cartones en PDF', 'cG') + `<div id="hoj">${Crear.svg(G.cods.slice(0, G.pp), G.pp, G.desde)}</div>
      <div class="op"><span>¿Cuántas hojas?</span><div class="seg">${[1, 4, 8, 10].map(v => `<button data-p="${v}" aria-label="${v} hojas" aria-pressed="${G.ho === v}">${v}</button>`).join('')}</div>
      <span class="tot">${G.ho} × ${G.pp} = <b>${k} cartones</b></span><div class="seg"><button data-o="-1" aria-label="Una hoja menos" ${G.ho < 2 ? 'disabled' : ''}>${I.men}</button><b aria-live="polite">${G.ho}</b><button data-o="1" aria-label="Una hoja más" ${G.ho >= TH ? 'disabled' : ''}>${I.mas}</button></div></div>
      <div class="num"><p class="nota">Todos distintos, numerados del ${G.desde + 1} al ${G.desde + k}. Tamaño carta.</p>${G.desde ? '<button class="bt" id="gU">Empezar en 1</button>' : ''}</div>
      <div class="fila"><button class="bt" id="gO">${I.nue}Otros</button><button class="bt p" id="gP" style="flex:1.8">${I.imp}Descargar PDF</button></div>`);
  };
  p();
  e.onclick = v => {
    const a = v.target.closest('[data-p]'), o = v.target.closest('[data-o]');
    if (a) { G.ho = +a.dataset.p; p(); } else if (o) { G.ho = Math.max(1, Math.min(TH, G.ho + +o.dataset.o)); p(); }
    else if (v.target.closest('#gO')) { G.cods = []; G.desde = null; p(); }
    else if (v.target.closest('#gU')) { G.desde = 0; p(); }
    else if (v.target.closest('#gP')) { const k = G.pp * G.ho; E.num = G.desde + k; guardar(); Crear.entregar(Crear.pdf(G.cods.slice(0, k), G.pp, G.desde), `bingo-familia-mantilla-${G.desde + 1}-a-${G.desde + k}.pdf`); }
  };
}

// --- agregar: foto → encuadre → lectura → revisión ---
let F = null;                           // foto en curso
document.addEventListener('click', e => { const h = e.target.closest('[data-h]')?.dataset.h; if (h === 'foto') $('#fFoto').click(); if (h === 'album') $('#fAlb').click(); if (h === 'crear') crear(); if (h === 'codigo') Vivo.porCodigo(); if (h === 'vivo') Vivo.abrir(); if (h === 'mano') { F = null; revisar({ n: Array(25).fill(null).map((_, i) => i === 12 ? 0 : null), duda: [] }); } });
for (const id of ['#fFoto', '#fAlb']) $(id).onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  Leer.preparar().catch(() => {});      // se va calentando mientras él encuadra
  const u = URL.createObjectURL(f), im = new Image(); im.src = u;
  try { await im.decode(); } catch { await dialogo('<h2>No pude abrir esa foto</h2><p>Prueba con otra o tómala de nuevo.</p>', [['Entendido', 'ok', 'p']]); return; }
  const k = Math.min(1, 2200 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
  nuevaFoto(c);
};
const centro = c => { const l = Math.min(c.width, c.height) * .8, x = (c.width - l) / 2, y = (c.height - l) / 2; return [{ x, y }, { x: x + l, y }, { x: x + l, y: y + l }, { x, y: y + l }]; };
function nuevaFoto(c) { let q = []; try { q = Leer.buscar(c); } catch {} F = { c, qs: q, k: 0 }; encuadre(); }
function encuadre() {
  const { c, qs, k } = F, hallado = k < qs.length; let q = (hallado ? qs[k] : centro(c)).map(p => ({ ...p }));
  const e = abrir('cE', top_(hallado ? (qs.length > 1 ? `Cartón ${k + 1} de ${qs.length} en la foto` : 'Encontré el cartón') : 'Encuadra el cartón', 'cE') +
    `<p class="nota">${hallado ? 'Mira que las rayas amarillas caigan sobre las casillas, sin las letras B I N G O. Si no, arrastra las esquinas.' : 'Arrastra las esquinas hasta las 25 casillas de números, sin las letras B I N G O.'}</p>
    <div id="mar"></div><div class="fila"><button class="bt" id="eG">${I.gir}Girar</button><button class="bt p" id="eL" style="flex:2">${I.ok}Leer números</button></div>`);
  const mar = $('#mar'), W = mar.clientWidth, H = mar.clientHeight, z = Math.min((W - 24) / c.width, (H - 24) / c.height), w = c.width * z, h = c.height * z, ps = `left:${(W - w) / 2}px;top:${(H - h) / 2}px;width:${w}px;height:${h}px`;
  const v = document.createElement('canvas'), d = Math.min(2, devicePixelRatio || 1); v.width = w * d; v.height = h * d; v.style.cssText = ps; v.getContext('2d').drawImage(c, 0, 0, v.width, v.height);
  mar.append(v); mar.insertAdjacentHTML('beforeend', `<svg style="${ps}" viewBox="0 0 ${w} ${h}"><path stroke-width="1.5"/><path stroke-width="3"/>${'<circle r="13"/>'.repeat(4)}</svg>`);
  const [a, b] = mar.querySelectorAll('path'), cs = mar.querySelectorAll('circle');
  const raya = () => { const P = Leer.homo(q), t = (u, v) => { const p = P(u, v); return `${p.x * z} ${p.y * z}`; }; let s = ''; for (let i = 1; i < 5; i++) s += `M${t(i / 5, 0)}L${t(i / 5, 1)}M${t(0, i / 5)}L${t(1, i / 5)}`; a.setAttribute('d', s); b.setAttribute('d', `M${t(0, 0)}L${t(1, 0)}L${t(1, 1)}L${t(0, 1)}Z`); q.forEach((p, i) => { cs[i].setAttribute('cx', p.x * z); cs[i].setAttribute('cy', p.y * z); }); };
  raya(); let g = null;
  // se arrastra la esquina más cercana; no hace falta taparla con el dedo
  mar.onpointerdown = ev => { const r = mar.querySelector('svg').getBoundingClientRect(), x = (ev.clientX - r.left) / z, y = (ev.clientY - r.top) / z; let i = 0, m = 1e12; q.forEach((p, j) => { const s = (p.x - x) ** 2 + (p.y - y) ** 2; if (s < m) { m = s; i = j; } }); g = { i, x: ev.clientX, y: ev.clientY, p: { ...q[i] } }; mar.setPointerCapture(ev.pointerId); };
  mar.onpointermove = ev => { if (!g) return; q[g.i] = { x: Math.max(0, Math.min(c.width, g.p.x + (ev.clientX - g.x) / z)), y: Math.max(0, Math.min(c.height, g.p.y + (ev.clientY - g.y) / z)) }; raya(); };
  mar.onpointerup = mar.onpointercancel = () => g = null;
  $('#eG').onclick = () => { const n = document.createElement('canvas'); n.width = c.height; n.height = c.width; const x = n.getContext('2d'); x.translate(n.width, 0); x.rotate(Math.PI / 2); x.drawImage(c, 0, 0); nuevaFoto(n); };
  $('#eL').onclick = async () => {
    const d = $('#dlg'); d.onclick = null; d.innerHTML = '<div><h2>Leyendo los números</h2><p>La primera vez tarda un poco más.</p><div id="esp"><i></i></div></div>'; d.hidden = false;
    try { const r = await Leer.numeros(c, q, i => { const b = $('#esp i'); if (b) b.style.width = i / 24 * 100 + '%'; }); d.hidden = true; revisar({ ...r, rec: Leer.enderezar(c, q) }); }
    catch { d.hidden = true; if (await dialogo('<h2>No se pudo cargar el lector</h2><p>La primera lectura necesita internet. Después funciona sin conexión.</p>', [['Intentar otra vez', 'gir', 'p'], ['Escribirlo a mano', 'lap']])) revisar({ n: Array(25).fill(null).map((_, i) => i === 12 ? 0 : null), duda: [], rec: Leer.enderezar(c, q) }); else $('#eL')?.click(); }
  };
}
const nombre = () => { let k = 1; while (E.ct.some(c => c.nom === 'Cartón ' + k)) k++; return 'Cartón ' + k; };
function revisar(R) {
  R.nom ||= nombre(); const e = $('#cR');
  let act = R.n.findIndex((n, i) => n === null || R.duda[i]); if (act < 0) act = null;
  const sigue = i => { for (let k = 1; k <= 25; k++) { const j = (i + k) % 25; if (R.n[j] === null || R.duda[j]) return j; } return null; };
  function p() {
    const pend = R.n.filter((n, i) => n === null || R.duda[i]).length, c = act === null ? 0 : act % 5;
    abrir('cR', `<div class="top"><h2>${esc(R.nom)}</h2>${R.id ? `<button id="rB" aria-label="Borrar cartón">${I.bas}</button>` : ''}<button id="rX" aria-label="Cerrar">${I.x}</button></div><div id="rv"></div>
      <div id="tec">${act === null ? `<p class="nota">${R.rec ? 'Compáralo con la foto de arriba. ' : ''}Si un número está mal, tócalo y elige el correcto.</p>` : Array.from({ length: 15 }, (_, i) => { const n = c * 15 + i + 1; return `<button data-k="${n}" class="${R.n.includes(n) && R.n[act] !== n ? 'u' : ''}" style="--c:var(--c${c})">${n}</button>`; }).join('') + (act === 12 ? '<button class="li" data-k="0">Libre</button>' : '')}</div>
      <button class="bt p" id="rO" ${pend ? 'disabled' : ''}>${pend ? `Falta revisar ${pend}` : I.ok + (F && !R.id && F.k + 1 < F.qs.length ? 'Guardar y leer el siguiente' : 'Guardar cartón')}</button>`);
    const rv = $('#rv'), H = rv.clientHeight, m = medidas(rv.clientWidth, R.rec ? H * .56 + 20 : H + 20, 1);
    rv.innerHTML = `<div class="ct" style="${vars(m)}">${grilla(R, { edit: 1, duda: R.duda, act })}</div>`; if (R.rec) rv.prepend(R.rec);
  }
  p();
  e.onclick = async v => {
    const f = v.target.closest('.f'), k = v.target.closest('[data-k]');
    if (f) { act = +f.dataset.i === act ? null : +f.dataset.i; p(); }
    else if (k) { const n = +k.dataset.k, j = R.n.indexOf(n); if (j >= 0 && j !== act) R.n[j] = null; R.n[act] = n; R.duda[act] = false; act = sigue(act); p(); }
    else if (v.target.closest('#rX')) { cerrar('cR'); if (!R.id) { cerrar('cE'); } }
    else if (v.target.closest('#rB')) { if (await dialogo(`<h2>¿Borrar ${esc(R.nom)}?</h2>`, [['Borrar', 'bas', 'p'], ['Dejarlo', '']]) === 0) { E.ct = E.ct.filter(c => c.id !== R.id); cerrar('cR'); E.ct.length ? lista() : cerrar('cL'); tras(0); } }
    else if (v.target.closest('#rO') && !R.n.includes(null)) {
      if (R.id) { const c = E.ct.find(c => c.id === R.id); if (c.n.join() !== R.n.join()) delete c.cod; c.n = R.n; }
      else E.ct.push({ id: Date.now().toString(36), nom: R.nom, n: R.n });
      navigator.storage?.persist?.(); cerrar('cR'); cerrar('cE');
      if (R.id) lista(); else cerrar('cL');
      const mas = F && !R.id && E.ct.length < TOPE && ++F.k < F.qs.length;
      if (!mas && !R.id) F = null;
      if (mas) encuadre();
      tras(0);
    }
  };
}

// --- botones fijos ---
const pon = (s, i, t, k) => { const b = $(s); b.innerHTML = I[i] + t; if (k) b.style.setProperty('--k', k); };
pon('#bDes', 'des', 'Deshacer', '#8fd3ff'); pon('#bNue', 'nue', 'Nueva', '#ff9d8a'); pon('#bCar', 'car', 'Cartones', '#9be6b4'); pon('#bCan', 'bol', 'Cantar');
pon('#vac [data-h=foto]', 'cam', 'Tomar foto'); pon('#vac [data-h=album]', 'img', 'Mis fotos'); pon('#vac [data-h=mano]', 'lap', 'A mano'); pon('#vac [data-h=codigo]', 'cod', 'Con código'); pon('#vac [data-h=crear]', 'imp', 'En PDF'); pon('#vac [data-h=vivo]', 'viv', 'Jugar en vivo con la familia');
$('#dibg').innerHTML = Array.from({ length: 30 }, (_, i) => { const r = (i / 5) | 0, c = i % 5, x = 46 + c * 19.6, y = 32 + r * 19.6, on = [6, 12, 18, 24, 29, 9].includes(i); return `<rect x="${x}" y="${y}" width="17" height="17" rx="3" fill="${!r || on ? ['#1f6fd6', '#d62f3f', '#7a3fb5', '#14875a', '#c95a00'][c] : '#e3ecee'}"/>` + (r ? '' : `<text x="${x + 8.5}" y="${y + 13}" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">${L[c]}</text>`); }).join('');
$('#mesa').onclick = e => { const f = e.target.closest('.f'); if (f) ficha(+f.dataset.n); };
$('#sal').onclick = $('#bCan').onclick = tablero; $('#bCar').onclick = lista; $('#fig').onclick = figuras;
$('#bViv').onclick = () => Vivo.abrir();
$('#bDes').onclick = () => { if (Vivo.on) return Vivo.deshacer(); if (!hist.length) return; [E.sal, E.volt, E.cant] = JSON.parse(hist.pop()); guardar(); pintar(); };
$('#bNue').onclick = async () => { if (Vivo.on) return Vivo.nueva(); const r = await dialogo('<h2>¿Empezar otra ronda?</h2><p>Se quitan las balotas y las fichas quedan otra vez boca arriba.</p>', [['Con los mismos cartones', 'nue', 'p'], ['Con cartones nuevos', 'car'], ['Seguir en esta', '']]);
  if (r > 1) return; if (r === 1) E.ct = []; E.sal = []; E.volt = []; E.cant = []; hist = []; guardar(); pintar(); };
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(pintar, 80); });
// la pantalla no se apaga durante el juego
const luz = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => {}); };
document.addEventListener('visibilitychange', luz); document.addEventListener('pointerdown', luz, { once: true });
Vivo.iniciar(); pintar();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
