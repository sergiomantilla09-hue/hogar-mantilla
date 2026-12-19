(() => {
'use strict';
const $ = s => document.querySelector(s);

/* ---------- Biblioteca (IndexedDB) ---------- */
const db = new Promise((res, rej) => {
  const r = indexedDB.open('pesebre-audio', 2);
  r.onupgradeneeded = () => {
    const d = r.result;
    if (!d.objectStoreNames.contains('audio')) d.createObjectStore('audio');
    if (!d.objectStoreNames.contains('tracks')) d.createObjectStore('tracks', { keyPath: 'id' });
  };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const tx = async (mode, fn) => { const d = await db; return new Promise((res, rej) => {
  const t = d.transaction('tracks', mode); const req = fn(t.objectStore('tracks'));
  t.oncomplete = () => res(req && req.result); t.onerror = () => rej(t.error); }); };
const allTracks = () => tx('readonly', s => s.getAll());
const putTrack = t => tx('readwrite', s => s.put(t));
const delTrack = id => tx('readwrite', s => s.delete(id));
const clearTracks = () => tx('readwrite', s => s.clear());

// Pad fijo: los gozos (grabación incluida en la app)
const GOZOS = { id: 'gozos', n: 0, title: 'Ven, ven, ven', sub: 'Gozos al Niño', file: 'audio/gozos.mp3', loop: true, icon: '🕯️' };
let tracks = []; // {id, n, title, blob}
const meta = (() => { try { return JSON.parse(localStorage.getItem('meta.v1')) || {}; } catch { return {}; } })();
const saveMeta = () => { try { localStorage.setItem('meta.v1', JSON.stringify(meta)); } catch {} };

function iconFor(t) {
  const s = t.toLowerCase();
  const map = [['campan','🔔'],['cascabel','🔔'],['jingle','🔔'],['bells','🔔'],['noche','⭐'],['paz','⭐'],['holy','⭐'],['pastor','🐑'],['zagal','🐑'],['pece','🐟'],['tambor','🥁'],['reyes','👑'],['borriq','🫏'],['niño','👶'],['nanita','👶'],['jesus','👶'],['virgen','🙏'],['salve','🙏'],['reno','🦌'],['papa noel','🎅'],['nevar','❄️'],['blanca','❄️'],['white','❄️'],['chimenea','🔥'],['juguetes','🎁'],['popurr','🎶'],['potpurri','🎶'],['belen','🌟'],['belén','🌟'],['navidad','🎄'],['christmas','🎄']];
  for (const [k, e] of map) if (s.includes(k)) return e;
  return '🎶';
}
const padList = () => [GOZOS, ...tracks.map(t => ({ ...t, title: meta[t.id]?.title || t.title, icon: iconFor(meta[t.id]?.title || t.title) }))];

/* ---------- Importar ---------- */
const BLOCK = /burrito\s*sabanero|^el burrito$/i; // no lo queremos
function parseName(name) {
  const base = name.replace(/\.[^.]+$/, '');
  const m = /^(\d+)\s*[-.]?\s*(.*)$/.exec(base);
  let title = (m ? m[2] : base).replace(/\(\d+\)/g, '').replace(/\d{3}$/, '').replace(/\s+/g, ' ').replace(/^[\s-]+|[\s-]+$/g, '');
  return { n: m ? +m[1] : 999, title: title ? title[0].toUpperCase() + title.slice(1) : base };
}
async function importFiles(fileList) {
  const all = [...fileList];
  const files = all.filter(f => /^(audio|video\/mp4)/.test(f.type) || /\.(mp3|m4a|mp4|wav|aac|ogg)$/i.test(f.name));
  if (!files.length) { toast(all.length ? 'Esos archivos no son canciones (MP3/M4A)' : 'No llegó ningún archivo, intenta de nuevo', 4000); return; }
  toast(`Recibí ${files.length} canciones, guardando…`, 60000);
  try { await navigator.storage?.persist?.(); } catch {}
  const have = new Set(tracks.map(t => t.name + ':' + t.size));
  const fresh = new Set();
  let done = 0, added = 0, skipped = 0, failed = 0, lastErr = '';
  for (const f of files) {
    done++; toast(`Guardando ${done} de ${files.length}…`, 60000);
    const { n, title } = parseName(f.name);
    if (BLOCK.test(title)) { skipped++; continue; }
    if (have.has(f.name + ':' + f.size)) continue;
    let blob;
    try { // copia real del archivo: Safari en iPhone no deja guardar el archivo del selector tal cual
      blob = new Blob([await f.arrayBuffer()], { type: f.type || 'audio/mpeg' });
    } catch (e) { failed++; lastErr = 'no pude leer ' + f.name; continue; }
    if (n !== 999) for (const old of tracks.filter(x => x.n === n && !fresh.has(x.id))) { try { await delTrack(old.id); } catch {} tracks = tracks.filter(x => x.id !== old.id); }
    const t = { id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), n, title, name: f.name, size: f.size, blob };
    try { await putTrack(t); tracks.push(t); fresh.add(t.id); added++; }
    catch (e) { failed++; lastErr = (e && (e.name + ': ' + e.message)) || 'error'; if (/quota/i.test(lastErr)) break; }
    if (done % 5 === 0) { tracks.sort((a, b) => a.n - b.n || a.title.localeCompare(b.title)); render(); }
  }
  tracks.sort((a, b) => a.n - b.n || a.title.localeCompare(b.title));
  render();
  toast(`Listo: ${added} guardadas` + (skipped ? `, ${skipped} omitidas` : '') + (failed ? `, ${failed} con error (${lastErr})` : ''), failed ? 12000 : 4000);
}

/* ---------- Reproductor ---------- */
const audio = new Audio(); audio.preload = 'auto';
let curPad = null, curURL = null, auto = false, shuffle = false, queue = [], history = [];
const playable = () => padList().filter(p => !p.loop);

function buildQueue(fromId) {
  const ids = playable().map(p => p.id);
  if (shuffle) {
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    queue = ids.filter(id => id !== fromId);
  } else {
    const i = ids.indexOf(fromId); queue = i >= 0 ? ids.slice(i + 1) : ids;
  }
}
async function playPad(p, { fromQueue = false } = {}) {
  if (curPad && curPad.id === p.id && !audio.paused && !fromQueue) { stopAll(); return; }
  if (curURL) { URL.revokeObjectURL(curURL); curURL = null; }
  let src = p.file;
  if (!src) {
    const t = tracks.find(x => x.id === p.id); if (!t) return;
    src = curURL = URL.createObjectURL(t.blob);
  }
  if (curPad && !fromQueue) history.push(curPad.id);
  curPad = p; audio.src = src; audio.loop = !!p.loop; audio.volume = $('#songVol').value / 100;
  if (auto && !fromQueue && !p.loop) buildQueue(p.id);
  try { await audio.play(); } catch (e) { toast('Toca otra vez para reproducir'); }
  setNow(); render(); keepAwake();
}
function stopAll() {
  audio.pause(); audio.removeAttribute('src'); audio.load();
  if (curURL) { URL.revokeObjectURL(curURL); curURL = null; }
  curPad = null; auto = false; queue = []; setNow(); render();
}
function next() {
  if (!playable().length) return;
  if (!queue.length) { if (shuffle) buildQueue(curPad?.id); else { stopAll(); return; } }
  const id = queue.shift(); const p = padList().find(x => x.id === id);
  if (p) playPad(p, { fromQueue: true });
}
function prev() {
  if (audio.currentTime > 4 || !history.length) { audio.currentTime = 0; return; }
  const id = history.pop(); const p = padList().find(x => x.id === id);
  if (p) { if (curPad) queue.unshift(curPad.id); playPad(p, { fromQueue: true }); }
}
audio.addEventListener('ended', () => { if (auto) { if (curPad) history.push(curPad.id); next(); } else { curPad = null; setNow(); render(); } });
audio.addEventListener('timeupdate', () => {
  if (!curPad) return;
  const d = audio.duration || 0, t = audio.currentTime;
  $('#nowBar').style.width = d ? (t / d * 100) + '%' : '0';
  $('#nowSub').textContent = curPad.loop ? fmt(t) + ' · se repite hasta que lo pares' : fmt(t) + ' / ' + fmt(d) + (auto ? (shuffle ? ' · aleatorio' : ' · en orden') : '');
});
audio.addEventListener('pause', renderControls); audio.addEventListener('play', renderControls);
$('#nowBarWrap').onclick = e => { if (!audio.duration || curPad?.loop) return; const r = e.currentTarget.getBoundingClientRect(); audio.currentTime = (e.clientX - r.left) / r.width * audio.duration; };

$('#btnPlay').onclick = () => {
  if (curPad && audio.paused) { audio.play(); return; }
  if (curPad && !audio.paused) { audio.pause(); return; }
  if (!playable().length) { toast('Primero importa los villancicos'); return; }
  auto = true; history = [];
  if (shuffle) { buildQueue(null); next(); } else { const first = playable()[0]; buildQueue(first.id); playPad(first, { fromQueue: true }); }
};
$('#btnShuffle').onclick = () => {
  shuffle = !shuffle; toast(shuffle ? '🔀 Aleatorio activado' : 'En orden');
  if (!curPad && shuffle && playable().length) { auto = true; history = []; buildQueue(null); next(); }
  else if (auto) buildQueue(curPad?.id);
  renderControls();
};
$('#btnNext').onclick = () => { if (!playable().length) return; auto = true; if (curPad) history.push(curPad.id); next(); };
$('#btnPrev').onclick = prev;
$('#stopBtn').onclick = stopAll;
$('#songVol').oninput = e => { audio.volume = e.target.value / 100; };

function renderControls() {
  $('#btnShuffle').classList.toggle('on', shuffle);
  $('#btnPlay').textContent = curPad && !audio.paused ? '⏸' : '▶';
}
function setNow() {
  if (!curPad) { $('#nowTitle').textContent = 'Toca un pad o ▶ para empezar'; $('#nowSub').textContent = '🔀 aleatorio · ⏭ siguiente · ■ parar'; $('#nowBar').style.width = '0'; }
  else $('#nowTitle').textContent = '♪ ' + curPad.title;
  renderControls();
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = curPad ? new MediaMetadata({ title: curPad.title, artist: 'Pesebre Pads', album: 'Novena de Aguinaldos',
      artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] }) : null;
    const h = { play: () => audio.play(), pause: () => audio.pause(), stop: stopAll, nexttrack: () => $('#btnNext').click(), previoustrack: prev };
    for (const k in h) try { navigator.mediaSession.setActionHandler(k, h[k]); } catch {}
  }
}
const fmt = s => isFinite(s) ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : '0:00';

/* ---------- Fondo para orar (generativo, con apagado suave) ---------- */
let ctx, prayerBus, reverb;
function initAudio() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
  prayerBus = ctx.createGain(); prayerBus.gain.value = $('#prayerVol').value / 100; prayerBus.connect(comp);
  reverb = ctx.createConvolver(); const len = ctx.sampleRate * 3.2, b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4); }
  reverb.buffer = b; const send = ctx.createGain(); send.gain.value = .55; prayerBus.connect(send); send.connect(reverb); reverb.connect(comp);
}
const NOTE = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 };
const freq = n => { const m = /^([A-G])(#)?(\d)$/.exec(n); return 440 * Math.pow(2, (NOTE[m[1]] + (m[2] ? 1 : 0) + (+m[3] + 1) * 12 - 69) / 12); };
const CHORDS = [['C3','G3','D4','E4'],['A2','E3','G3','C4'],['F2','C3','E3','A3'],['G2','D3','C4','D4']];
const PENTA = ['C5','D5','E5','G5','A5','C6','E5','G5'];
let prayer = null;
function bellAt(f, t, dest, vel) {
  const g = ctx.createGain(); g.connect(dest);
  [[1,.55],[2,.22],[2.76,.12],[5.4,.04]].forEach(([m, v]) => { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * m; og.gain.value = v; o.connect(og); og.connect(g); o.start(t); o.stop(t + 2.2); });
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.32 * vel, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + 2.1);
}
function startPrayer() {
  initAudio();
  const out = ctx.createGain(); out.gain.value = 0; out.connect(prayerBus);
  out.gain.linearRampToValueAtTime(1, ctx.currentTime + 4);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = .7; lp.connect(out);
  const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = .07; lfoG.gain.value = 350; lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
  const p = { out, lfo, live: [], idx: 0, timers: [] }, CH = 9;
  const chord = () => { const t = ctx.currentTime, ch = CHORDS[p.idx++ % CHORDS.length];
    ch.forEach(n => { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + 3.5); g.gain.setValueAtTime(.07, t + CH); g.gain.linearRampToValueAtTime(0, t + CH + 4); g.connect(lp);
      [-8, 8].forEach(dt => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq(n); o.detune.value = dt; o.connect(g); o.start(t); o.stop(t + CH + 4.2); p.live.push(o); });
      const s = ctx.createOscillator(), sg = ctx.createGain(); s.frequency.value = freq(n) / 2; sg.gain.value = .6; s.connect(sg); sg.connect(g); s.start(t); s.stop(t + CH + 4.2); p.live.push(s); });
    if (p.live.length > 120) p.live = p.live.slice(-120); };
  const bell = () => { if (prayer !== p || p.stopping) return; bellAt(freq(PENTA[Math.floor(Math.random() * PENTA.length)]), ctx.currentTime + .05, out, .28); p.timers.push(setTimeout(bell, 2500 + Math.random() * 4500)); };
  chord(); p.timers.push(setInterval(chord, CH * 1000)); p.timers.push(setTimeout(bell, 3000));
  prayer = p; renderPrayer(); keepAwake();
}
function stopPrayer() {
  const p = prayer; if (!p || p.stopping) return; p.stopping = true; renderPrayer();
  const now = ctx.currentTime, FADE = 7;
  p.out.gain.cancelScheduledValues(now); p.out.gain.setValueAtTime(p.out.gain.value, now); p.out.gain.linearRampToValueAtTime(0, now + FADE);
  setTimeout(() => { p.timers.forEach(x => { clearTimeout(x); clearInterval(x); }); p.live.forEach(o => { try { o.stop(); } catch {} }); try { p.lfo.stop(); p.out.disconnect(); } catch {}
    if (prayer === p) prayer = null; renderPrayer(); }, FADE * 1000 + 200);
}
function renderPrayer() {
  $('#prayerBtn').classList.toggle('on', !!prayer && !prayer.stopping); $('#prayerBtn').classList.toggle('fading', !!prayer?.stopping);
  $('#prayerTitle').textContent = !prayer ? 'Música de fondo' : prayer.stopping ? 'Apagando suavecito…' : 'Sonando · toca para terminar';
  $('#prayerSub').textContent = !prayer ? 'Toca para empezar · al parar se apaga suavecito' : prayer.stopping ? 'Bajando el volumen de a poquito' : 'Acordes tranquilos para la oración';
}
$('#prayerBtn').onclick = () => { if (prayer && !prayer.stopping) stopPrayer(); else if (!prayer) startPrayer(); };
$('#prayerVol').oninput = e => { if (prayerBus) prayerBus.gain.setTargetAtTime(e.target.value / 100, ctx.currentTime, .1); };

/* ---------- Pantalla ---------- */
let editing = false;
function render() {
  const g = $('#grid'); g.innerHTML = '';
  padList().forEach((p, i) => {
    const b = document.createElement('button');
    b.className = 'pad' + (curPad && curPad.id === p.id ? ' playing' : '') + (editing && !p.file ? ' edit' : '');
    b.innerHTML = `<span class="num">${i + 1}</span><div class="ic">${p.icon}</div><div class="nm"></div>${p.sub ? '<div class="sb"></div>' : ''}`;
    b.querySelector('.nm').textContent = p.title; if (p.sub) b.querySelector('.sb').textContent = p.sub;
    b.onclick = () => editing ? (p.file ? toast('Este pad viene incluido') : openSheet(p)) : playPad(p);
    g.appendChild(b);
  });
  $('#importCard').style.display = tracks.length ? 'none' : '';
  $('#libInfo').textContent = tracks.length ? `${tracks.length} villancicos guardados aquí` : '';
}
$('#editBtn').onclick = () => { editing = !editing; $('#editBtn').classList.toggle('on', editing); $('#editTools').style.display = editing ? '' : 'none';
  toast(editing ? 'Toca un villancico para renombrarlo o quitarlo' : 'Listo'); render(); };
const pick = () => $('#importFile').click();
$('#importCard').onclick = pick; $('#importMore').onclick = pick;
$('#importFile').addEventListener('change', e => { const fl = [...e.target.files]; importFiles(fl).finally(() => { e.target.value = ''; }); });
$('#importFile').addEventListener('input', () => {});
$('#clearAll').onclick = async () => { if (!confirm('¿Quitar todos los villancicos de este dispositivo? (Los gozos se quedan)')) return;
  stopAll(); await clearTracks(); tracks = []; render(); toast('Biblioteca vacía'); };

let editPad = null;
function openSheet(p) { editPad = p; $('#shName').value = p.title; $('#sheet').classList.add('show'); }
const closeSheet = () => $('#sheet').classList.remove('show');
$('#shCancel').onclick = closeSheet; $('#sheet').onclick = e => { if (e.target.id === 'sheet') closeSheet(); };
$('#shSave').onclick = () => { const v = $('#shName').value.trim(); if (v) { meta[editPad.id] = { ...(meta[editPad.id] || {}), title: v }; saveMeta(); } closeSheet(); render(); };
$('#shDelete').onclick = async () => { if (curPad?.id === editPad.id) stopAll(); await delTrack(editPad.id); tracks = tracks.filter(t => t.id !== editPad.id); closeSheet(); render(); toast('Quitado'); };

let toastT;
function toast(m, ms = 2400) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }
let wake = null;
async function keepAwake() { try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.onrelease = () => wake = null; } } catch {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (curPad || prayer)) keepAwake(); });

(function snow() {
  const c = $('#snow'), x = c.getContext('2d'); let W, H; const fl = [];
  const size = () => { W = c.width = innerWidth * devicePixelRatio; H = c.height = innerHeight * devicePixelRatio; }; size(); addEventListener('resize', size);
  for (let i = 0; i < 70; i++) fl.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.8 + .5, s: Math.random() * .3 + .15, w: Math.random() * 6 });
  const step = () => { x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(255,255,255,.75)';
    fl.forEach(f => { f.y += f.s / 400; f.w += .01; if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); } x.beginPath(); x.arc((f.x + Math.sin(f.w) * .01) * W, f.y * H, f.r * devicePixelRatio, 0, 7); x.fill(); });
    requestAnimationFrame(step); };
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) step();
})();

allTracks().then(t => { tracks = (t || []).sort((a, b) => a.n - b.n || a.title.localeCompare(b.title)); render(); }).catch(() => render());
render(); setNow(); renderPrayer();
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
window.__dbg = { get cur() { return curPad; }, get queue() { return queue; }, get auto() { return auto; }, audio, importFiles };
})();
