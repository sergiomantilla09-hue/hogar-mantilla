(() => {
'use strict';
const $ = s => document.querySelector(s);
const SONGS = window.SONGS;
const songById = Object.fromEntries(SONGS.map(s => [s.id, s]));
const EMOJIS = ['🕯️','🔔','⭐','👼','🎄','🐟','🐑','🫏','🐂','🌟','🎁','🙏','🎶','🥁','🪈','❄️','✨','🏠'];

/* ---------- Pads (configuración guardada) ---------- */
const DEFAULT_PADS = [
  { id: 'gozos', title: 'Ven, ven, ven', sub: 'Gozos al Niño', icon: '🕯️', file: 'audio/gozos.mp3', loop: true },
  ...SONGS.filter(s => s.id !== 'ven').map(s => ({ id: s.id, title: s.title, sub: s.sub, icon: s.icon, song: s.id })),
  ...[1,2,3,4,5,6].map(i => ({ id: 'mio' + i, title: 'Tu villancico', sub: 'Toca ✏️ para cargar', icon: '🎶', song: null }))
];
let pads;
try { pads = JSON.parse(localStorage.getItem('pads.v2')) || DEFAULT_PADS; } catch { pads = DEFAULT_PADS; }
// asegura que pads nuevos de futuras versiones aparezcan
DEFAULT_PADS.forEach(d => { if (!pads.find(p => p.id === d.id)) pads.push(d); });
const savePads = () => { try { localStorage.setItem('pads.v2', JSON.stringify(pads)); } catch {} };

/* ---------- IndexedDB para audios propios ---------- */
const db = new Promise((res, rej) => {
  const r = indexedDB.open('pesebre-audio', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('audio');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const idb = async (mode, fn) => { const d = await db; return new Promise((res, rej) => {
  const tx = d.transaction('audio', mode); const req = fn(tx.objectStore('audio'));
  tx.oncomplete = () => res(req && req.result); tx.onerror = () => rej(tx.error); }); };
const getAudio = id => idb('readonly', s => s.get(id));
const putAudio = (id, blob) => idb('readwrite', s => s.put(blob, id));
const delAudio = id => idb('readwrite', s => s.delete(id));
let hasAudio = new Set();
const refreshHasAudio = () => idb('readonly', s => s.getAllKeys()).then(k => { hasAudio = new Set(k || []); render(); }).catch(()=>{});

/* ---------- Audio engine ---------- */
let ctx, master, songBus, prayerBus, reverb, revSend;
function initAudio() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4;
  master = ctx.createGain(); master.gain.value = 0.9;
  master.connect(comp); comp.connect(ctx.destination);
  reverb = ctx.createConvolver(); reverb.buffer = makeImpulse(3.2, 2.4);
  revSend = ctx.createGain(); revSend.gain.value = 0.55;
  revSend.connect(reverb); reverb.connect(master);
  songBus = ctx.createGain(); songBus.gain.value = $('#songVol').value / 100;
  songBus.connect(master); songBus.connect(revSend);
  prayerBus = ctx.createGain(); prayerBus.gain.value = $('#prayerVol').value / 100;
  prayerBus.connect(master); prayerBus.connect(revSend);
  // desbloqueo iOS: un buffer silencioso
  const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0);
}
function makeImpulse(sec, decay) {
  const rate = ctx.sampleRate, len = rate * sec, buf = ctx.createBuffer(2, len, rate);
  for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
  return buf;
}
const NOTE = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 };
function freq(n) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(n); if (!m) return 0;
  const semi = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12;
  return 440 * Math.pow(2, (semi - 69) / 12);
}
function parse(str) {
  return str.replace(/\|/g, ' ').trim().split(/\s+/).map(t => { const [n, d] = t.split(':'); return { n, d: parseFloat(d) }; });
}

// Una nota del sintetizador
function voice(f, t, dur, timbre, dest, vel = 1) {
  const g = ctx.createGain(); g.connect(dest);
  const oscs = [];
  const osc = (type, fr, gain, detune = 0) => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = fr; o.detune.value = detune;
    const og = ctx.createGain(); og.gain.value = gain; o.connect(og); og.connect(g); oscs.push(o); return o; };
  let end;
  if (timbre === 'campana') {
    osc('sine', f, .55); osc('sine', f * 2, .22); osc('sine', f * 2.76, .12); osc('sine', f * 5.4, .04);
    const tail = Math.max(1.6, dur * 1.6);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.32 * vel, t + .006);
    g.gain.exponentialRampToValueAtTime(.001, t + tail); end = t + tail + .05;
  } else if (timbre === 'pluck') {
    osc('triangle', f, .6); osc('sine', f * 2, .18); osc('sawtooth', f, .04, 7);
    const tail = Math.max(.7, dur * 1.3);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.34 * vel, t + .008);
    g.gain.exponentialRampToValueAtTime(.001, t + tail); end = t + tail + .05;
  } else { // pad suave tipo sinte
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; lp.Q.value = .4;
    g.disconnect(); g.connect(lp); lp.connect(dest);
    osc('triangle', f, .55); osc('sawtooth', f, .09, -7); osc('sawtooth', f, .09, 7); osc('sine', f * 2, .08);
    const rel = .35;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3 * vel, t + .04);
    g.gain.setTargetAtTime(.22 * vel, t + .05, .2);
    g.gain.setValueAtTime(.22 * vel, t + dur * .92);
    g.gain.linearRampToValueAtTime(0, t + dur * .92 + rel); end = t + dur * .92 + rel + .05;
  }
  oscs.forEach(o => { o.start(t); o.stop(end); });
  return oscs;
}

/* ---------- Reproducción de villancicos ---------- */
let cur = null; // {padId, gain, nodes, start, dur, timer, src}
function stopSong(fade = .7) {
  if (!cur) return;
  const c = cur; cur = null;
  const now = ctx.currentTime;
  c.gain.gain.cancelScheduledValues(now);
  c.gain.gain.setValueAtTime(c.gain.gain.value, now);
  c.gain.gain.linearRampToValueAtTime(0, now + fade);
  clearTimeout(c.timer);
  setTimeout(() => { c.nodes.forEach(n => { try { n.stop(); } catch {} }); try { c.gain.disconnect(); } catch {} }, fade * 1000 + 80);
  setNow(null); render();
}
async function playPad(pad) {
  initAudio();
  if (cur && cur.padId === pad.id) { stopSong(); return; } // tocar el mismo pad lo detiene
  stopSong(.4);
  const gain = ctx.createGain(); gain.connect(songBus);
  const t0 = ctx.currentTime + .08;
  let nodes = [], dur = 0;

  if (hasAudio.has(pad.id) || pad.file) {
    try {
      const blob = hasAudio.has(pad.id) ? await getAudio(pad.id) : await (await fetch(pad.file)).blob();
      const buf = await decode(pad.id, blob);
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = !!pad.loop; src.connect(gain); src.start(t0);
      nodes = [src]; dur = pad.loop ? Infinity : buf.duration;
    } catch (e) { toast('No pude leer ese archivo. Prueba con MP3 o M4A'); return; }
  } else if (pad.song && songById[pad.song]) {
    const s = songById[pad.song], beat = 60 / s.bpm, notes = parse(s.notes);
    const len = notes.reduce((a, x) => a + x.d, 0) * beat;
    let t = t0 + .3;
    for (let r = 0; r < s.reps; r++) {
      for (const x of notes) {
        if (x.n !== 'R') nodes.push(...voice(freq(x.n), t, x.d * beat, s.timbre, gain, r === s.reps - 1 ? 1 : .95));
        t += x.d * beat;
      }
      if (r < s.reps - 1) t += beat; // respiro entre vueltas
    }
    dur = t - t0 + 1.8;
    // colchón armónico suave (raíz + quinta) que acompaña toda la canción
    const rf = freq(s.root);
    [[rf, .10], [rf * 1.5, .05], [rf * 2, .04]].forEach(([f, v]) => {
      const o = ctx.createOscillator(), og = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 500;
      og.gain.setValueAtTime(0, t0); og.gain.linearRampToValueAtTime(v, t0 + 1.5);
      og.gain.setValueAtTime(v, t0 + dur - 2.5); og.gain.linearRampToValueAtTime(0, t0 + dur);
      o.connect(lp); lp.connect(og); og.connect(gain); o.start(t0); o.stop(t0 + dur + .1); nodes.push(o);
    });
  } else {
    toast('Este pad está vacío: toca ✏️ y cárgale un audio');
    return;
  }
  const me = { padId: pad.id, gain, nodes, start: t0, dur, timer: 0 };
  if (isFinite(dur)) me.timer = setTimeout(() => { if (cur === me) { cur = null; setNow(null); render(); } }, (dur + .3) * 1000);
  cur = me;
  setNow(pad); render(); keepAwake();
}
const decoded = new Map();
async function decode(id, blob) {
  const key = id + ':' + blob.size;
  if (decoded.has(key)) return decoded.get(key);
  const ab = await blob.arrayBuffer();
  const buf = await new Promise((res, rej) => { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
  decoded.set(key, buf); return buf;
}

/* ---------- Fondo para orar (generativo) ---------- */
// Acordes lentos y cálidos: Do(add9) – Lam7 – Fa maj7 – Sol sus
const CHORDS = [['C3','G3','D4','E4'],['A2','E3','G3','C4'],['F2','C3','E3','A3'],['G2','D3','C4','D4']];
const PENTA = ['C5','D5','E5','G5','A5','C6','E5','G5'];
let prayer = null;
function startPrayer() {
  initAudio();
  const out = ctx.createGain(); out.gain.value = 0; out.connect(prayerBus);
  const now = ctx.currentTime;
  out.gain.linearRampToValueAtTime(1, now + 4); // entra suave
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = .7; lp.connect(out);
  const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = .07; lfoG.gain.value = 350;
  lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
  const p = { out, lp, lfo, live: [], idx: 0, timers: [] };
  const CH = 9; // segundos por acorde
  const playChord = () => {
    const t = ctx.currentTime, ch = CHORDS[p.idx++ % CHORDS.length];
    ch.forEach(n => {
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + 3.5);
      g.gain.setValueAtTime(.07, t + CH); g.gain.linearRampToValueAtTime(0, t + CH + 4);
      g.connect(lp);
      [-8, 8].forEach(dt => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq(n); o.detune.value = dt;
        o.connect(g); o.start(t); o.stop(t + CH + 4.2); p.live.push(o); });
      const s = ctx.createOscillator(); s.type = 'sine'; s.frequency.value = freq(n) / 2; const sg = ctx.createGain(); sg.gain.value = .6;
      s.connect(sg); sg.connect(g); s.start(t); s.stop(t + CH + 4.2); p.live.push(s);
    });
    if (p.live.length > 120) p.live = p.live.slice(-120); // solo guardamos los recientes
  };
  const bell = () => {
    if (prayer !== p || p.stopping) return;
    const t = ctx.currentTime + .05, n = PENTA[Math.floor(Math.random() * PENTA.length)];
    p.live.push(...voice(freq(n), t, 1.2, 'campana', out, .28));
    p.timers.push(setTimeout(bell, 2500 + Math.random() * 4500));
  };
  playChord();
  p.timers.push(setInterval(playChord, CH * 1000));
  p.timers.push(setTimeout(bell, 3000));
  prayer = p; renderPrayer(); keepAwake();
}
function stopPrayer() {
  const p = prayer; if (!p || p.stopping) return;
  p.stopping = true; renderPrayer();
  const now = ctx.currentTime, FADE = 7; // se apaga de a poquito
  p.out.gain.cancelScheduledValues(now); p.out.gain.setValueAtTime(p.out.gain.value, now);
  p.out.gain.linearRampToValueAtTime(0, now + FADE);
  setTimeout(() => {
    p.timers.forEach(x => { clearTimeout(x); clearInterval(x); });
    p.live.forEach(o => { try { o.stop(); } catch {} }); try { p.lfo.stop(); p.out.disconnect(); } catch {}
    if (prayer === p) prayer = null; renderPrayer();
  }, FADE * 1000 + 200);
}

/* ---------- UI ---------- */
let editing = false, raf = 0;
function render() {
  const g = $('#grid'); g.innerHTML = '';
  pads.forEach((p, i) => {
    const custom = hasAudio.has(p.id), empty = !custom && !p.song && !p.file;
    const b = document.createElement('button');
    b.className = 'pad' + (empty ? ' empty' : '') + (cur && cur.padId === p.id ? ' playing' : '') + (editing ? ' edit' : '');
    b.innerHTML = `<span class="num">${i + 1}</span>${custom ? '<span class="tag">MP3</span>' : ''}
      <div class="ic">${p.icon}</div><div class="nm"></div><div class="sb"></div>`;
    b.querySelector('.nm').textContent = p.title; b.querySelector('.sb').textContent = custom ? 'Tu grabación' : p.sub;
    b.onclick = () => editing ? openSheet(p) : playPad(p);
    g.appendChild(b);
  });
}
function setNow(p) {
  cancelAnimationFrame(raf);
  if (!p) { $('#nowTitle').textContent = 'Toca un pad para empezar'; $('#nowSub').textContent = 'Cada villancico suena hasta el final'; $('#nowBar').style.width = '0';
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none'; return; }
  $('#nowTitle').textContent = '♪ ' + p.title;
  const tick = () => { if (!cur) return; const el = Math.max(0, ctx.currentTime - cur.start);
    $('#nowBar').style.width = isFinite(cur.dur) ? Math.min(100, el / cur.dur * 100) + '%' : '100%';
    $('#nowSub').textContent = isFinite(cur.dur) ? fmt(el) + ' / ' + fmt(cur.dur) : fmt(el) + ' · repitiendo hasta que lo pares';
    raf = requestAnimationFrame(tick); };
  tick();
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: p.title, artist: 'Pesebre Pads', album: 'Novena de Aguinaldos',
      artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
    try { navigator.mediaSession.setActionHandler('stop', () => stopSong()); navigator.mediaSession.setActionHandler('pause', () => stopSong()); } catch {}
  }
}
const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function renderPrayer() {
  const b = $('#prayerBtn');
  b.classList.toggle('on', !!prayer && !prayer.stopping); b.classList.toggle('fading', !!prayer && !!prayer.stopping);
  $('#prayerTitle').textContent = !prayer ? 'Música de fondo' : prayer.stopping ? 'Apagando suavecito…' : 'Sonando · toca para terminar';
  $('#prayerSub').textContent = !prayer ? 'Toca para empezar · al parar se apaga suavecito' : prayer.stopping ? 'Bajando el volumen de a poquito' : 'Acordes tranquilos para la oración';
}
$('#prayerBtn').onclick = () => { if (prayer && !prayer.stopping) stopPrayer(); else if (!prayer) startPrayer(); };
$('#stopBtn').onclick = () => { if (ctx) stopSong(.5); };
$('#songVol').oninput = e => { if (songBus) songBus.gain.setTargetAtTime(e.target.value / 100, ctx.currentTime, .05); };
$('#prayerVol').oninput = e => { if (prayerBus) prayerBus.gain.setTargetAtTime(e.target.value / 100, ctx.currentTime, .1); };
$('#editBtn').onclick = () => { editing = !editing; $('#editBtn').classList.toggle('on', editing);
  toast(editing ? 'Modo edición: toca un pad para cambiarlo' : 'Listo'); render(); };

// hoja de edición
let editPad = null, editIcon = '', pendingBlob = undefined;
function openSheet(p) {
  editPad = p; editIcon = p.icon; pendingBlob = undefined;
  $('#shTitle').textContent = 'Editar pad'; $('#shName').value = p.title; $('#shLoop').checked = !!p.loop;
  $('#shAudioInfo').textContent = hasAudio.has(p.id) ? 'Audio: tu grabación cargada ✅' : (p.file ? 'Audio: grabación incluida' : p.song ? 'Audio: melodía sintetizada' : 'Audio: vacío');
  const em = $('#shEmojis'); em.innerHTML = '';
  EMOJIS.forEach(e => { const b = document.createElement('button'); b.textContent = e; if (e === editIcon) b.className = 'sel';
    b.onclick = () => { editIcon = e; [...em.children].forEach(c => c.className = ''); b.className = 'sel'; }; em.appendChild(b); });
  $('#sheet').classList.add('show');
}
const closeSheet = () => $('#sheet').classList.remove('show');
$('#shCancel').onclick = closeSheet;
$('#sheet').onclick = e => { if (e.target.id === 'sheet') closeSheet(); };
$('#shLoad').onclick = () => $('#shFile').click();
$('#shFile').onchange = e => { const f = e.target.files[0]; if (!f) return; pendingBlob = f;
  $('#shAudioInfo').textContent = 'Audio nuevo: ' + f.name;
  if (/^(Tu villancico)$/.test($('#shName').value)) $('#shName').value = f.name.replace(/\.[^.]+$/, '').slice(0, 40);
  e.target.value = ''; };
$('#shClear').onclick = () => { pendingBlob = null; $('#shAudioInfo').textContent = editPad.song ? 'Volverá a la melodía sintetizada' : 'Quedará vacío'; };
$('#shSave').onclick = async () => {
  const p = editPad; p.title = $('#shName').value.trim() || p.title; p.icon = editIcon; p.loop = $('#shLoop').checked;
  if (p.title !== 'Tu villancico' && p.sub === 'Toca ✏️ para cargar') p.sub = '';
  try {
    if (pendingBlob) { await putAudio(p.id, pendingBlob); hasAudio.add(p.id); }
    else if (pendingBlob === null) { await delAudio(p.id); hasAudio.delete(p.id); }
  } catch { toast('No se pudo guardar el audio'); }
  if (cur && cur.padId === p.id) stopSong();
  savePads(); closeSheet(); render(); toast('Guardado');
};

let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200); }

// pantalla encendida mientras suena
let wake = null;
async function keepAwake() { try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.onrelease = () => wake = null; } } catch {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (cur || prayer)) keepAwake(); });

/* ---------- Nieve ---------- */
(function snow() {
  const c = $('#snow'), x = c.getContext('2d'); let W, H, flakes = [];
  const size = () => { W = c.width = innerWidth * devicePixelRatio; H = c.height = innerHeight * devicePixelRatio; };
  size(); addEventListener('resize', size);
  for (let i = 0; i < 70; i++) flakes.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.8 + .5, s: Math.random() * .3 + .15, w: Math.random() * 6 });
  const step = () => { x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(255,255,255,.75)';
    flakes.forEach(f => { f.y += f.s / 400; f.w += .01; if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); }
      x.beginPath(); x.arc((f.x + Math.sin(f.w) * .01) * W, f.y * H, f.r * devicePixelRatio, 0, 7); x.fill(); });
    requestAnimationFrame(step); };
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) step();
})();

render(); renderPrayer(); refreshHasAudio();
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
window.__dbg = { playPad: id => playPad(pads.find(p => p.id === id)), stopSong, startPrayer, stopPrayer, get cur() { return cur; }, get prayer() { return prayer; } };
})();
