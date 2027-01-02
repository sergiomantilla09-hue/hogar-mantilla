// Bingo en vivo: una sala por partida. Cada sala es un Durable Object que guarda la partida y la reparte a los celulares.
import { DurableObject } from 'cloudflare:workers';

const ORIGENES = ['https://sergiomantilla09-hue.github.io'];
const local = o => /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o || '');
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ', CADUCA = 7 * 864e5, MAXJ = 60, MAXC = 12;
const FIGS = ['linea', 'esq', 'equis', 'ele', 'o', 'cruz', 'te', 'lleno', 'mia'];

export default {
  async fetch(req, env) {
    const o = req.headers.get('Origin'), u = new URL(req.url), sirve = ORIGENES.includes(o) || (env.LOCAL && local(o));
    const cab = { 'Access-Control-Allow-Origin': sirve ? o : ORIGENES[0], 'Access-Control-Allow-Methods': 'POST', Vary: 'Origin' };
    if (!sirve) return new Response('Bingo de la casa', { status: 403 });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cab });
    if (req.method === 'POST' && (u.pathname === '/sala' || u.pathname === '/admin')) {
      // solo el administrador crea partidas; la clave es el secreto CLAVE del Worker
      if (!env.CLAVE || (await req.text()).slice(0, 40) !== env.CLAVE) return new Response('Clave', { status: 403, headers: cab });
      if (u.pathname === '/admin') return new Response('ok', { headers: cab });
      for (let i = 0; i < 20; i++) {
        const cod = [...crypto.getRandomValues(new Uint32Array(4))].map(x => ABC[x % ABC.length]).join(''), dueno = crypto.randomUUID();
        if (await env.SALA.getByName(cod).crear(dueno)) return Response.json({ cod, dueno }, { headers: cab });
      }
      return new Response('Sin salas', { status: 503, headers: cab });
    }
    const m = u.pathname.match(/^\/sala\/([A-Z]{4})$/);
    if (m && req.headers.get('Upgrade') === 'websocket') return env.SALA.getByName(m[1]).fetch(req);
    return new Response('No existe', { status: 404, headers: cab });
  }
};

// --- reglas ---
const F = f => Array.from({ length: 25 }, (_, i) => +f((i / 5) | 0, i % 5));
const MASC = {
  linea: [0, 1, 2, 3, 4].flatMap(k => [F(r => r === k), F((r, c) => c === k)]).concat([F((r, c) => r === c), F((r, c) => r + c === 4)]),
  esq: [F((r, c) => r % 4 === 0 && c % 4 === 0)], equis: [F((r, c) => r === c || r + c === 4)], ele: [F((r, c) => c === 0 || r === 4)],
  o: [F((r, c) => r % 4 === 0 || c % 4 === 0)], cruz: [F((r, c) => r === 2 || c === 2)], te: [F((r, c) => r === 0 || c === 2)], lleno: [F(() => 1)]
};
const gana = (S, n) => (S.fig === 'mia' ? [S.mia] : MASC[S.fig]).some(m => m.every((v, i) => !v || n[i] === 0 || S.sal.includes(n[i])));
const texto = (s, k) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, k);
// 25 números; solo la casilla del centro puede ir libre (0)
const carton = n => Array.isArray(n) && n.length === 25 && n.every((v, i) => Number.isInteger(v) && v <= 75 && (v > 0 || (v === 0 && i === 12)));

export class Sala extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => { this.S = await ctx.storage.get('S'); });
  }
  async crear(dueno) {
    if (this.S) return false;
    this.S = { dueno, cantor: null, sal: [], fig: 'linea', mia: null, ronda: 1, ganan: [], jug: {} };
    await this.guardar(); return true;
  }
  async guardar() { await this.ctx.storage.put('S', this.S); await this.ctx.storage.setAlarm(Date.now() + CADUCA); }
  async alarm() { await this.cerrar(); }          // una semana sin usarse: se borra todo
  async cerrar() {
    for (const w of this.ctx.getWebSockets()) { this.a(w, { t: 'fin' }); try { w.close(1000, 'fin'); } catch {} }
    this.S = undefined; await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll();
  }
  fetch() {
    const [c, s] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(s);
    return new Response(null, { status: 101, webSocket: c });
  }
  a(w, m) { try { w.send(JSON.stringify(m)); } catch {} }
  repartir(menos) {                               // a todos la partida; a nadie los cartones de otro
    const S = this.S; if (!S) return;
    const ws = this.ctx.getWebSockets().filter(w => w !== menos && w.readyState === 1), con = new Set(ws.map(w => w.deserializeAttachment()?.pid));
    const jug = Object.entries(S.jug).map(([pid, j]) => ({ pid, nom: j.nom, k: j.ct.length, con: con.has(pid) }));
    for (const w of ws) { const d = w.deserializeAttachment(); if (d?.pid) this.a(w, { t: 'estado', sal: S.sal, fig: S.fig, mia: S.mia, ronda: S.ronda, ganan: S.ganan, cantor: S.cantor, dueno: d.dueno, jug }); }
  }
  async webSocketMessage(w, msg) {
    if (typeof msg !== 'string' || msg.length > 6000) return;
    let m; try { m = JSON.parse(msg); } catch { return; }
    if (!m || typeof m !== 'object') return;
    const S = this.S; if (!S) { this.a(w, { t: 'noexiste' }); return w.close(1000, 'noexiste'); }
    const poner = j => { if (Array.isArray(m.ct)) j.ct = m.ct.slice(0, MAXC).filter(c => c && carton(c.n)).map(c => ({ nom: texto(c.nom, 24), n: c.n })); };

    if (m.t === 'entrar') {
      const pid = texto(m.pid, 40), key = texto(m.key, 40); if (!pid || !key) return;
      let j = Object.hasOwn(S.jug, pid) ? S.jug[pid] : null;
      if (j && j.key !== key) return w.close(1008, 'clave');
      if (!j) { if (Object.keys(S.jug).length >= MAXJ) { this.a(w, { t: 'llena' }); return w.close(1000, 'llena'); } j = S.jug[pid] = { key, nom: '', ct: [] }; }
      j.nom = texto(m.nom, 20) || 'Jugador'; poner(j);
      const dueno = !!m.dueno && m.dueno === S.dueno;
      if (dueno && m.canto && !S.cantor) S.cantor = pid;
      w.serializeAttachment({ pid, dueno });
      await this.guardar(); return this.repartir();
    }
    const d = w.deserializeAttachment(), j = d && Object.hasOwn(S.jug, d.pid) ? S.jug[d.pid] : null; if (!j) return;
    const canta = S.cantor === d.pid;
    if (m.t === 'cantar' && canta && Number.isInteger(m.n) && m.n > 0 && m.n < 76) {
      const ya = S.sal.includes(m.n); if (ya === !!m.on) return this.repartir();
      if (m.on) S.sal.push(m.n); else S.sal = S.sal.filter(x => x !== m.n);
      if (!m.on) this.repasar();
    } else if (m.t === 'fig' && canta && FIGS.includes(m.fig)) {
      if (m.fig === 'mia') { if (!Array.isArray(m.mia) || m.mia.length !== 25 || !m.mia.some(Boolean)) return; S.mia = m.mia.map(v => v ? 1 : 0); }
      S.fig = m.fig; S.ganan = [];
    } else if (m.t === 'ronda' && canta) { S.sal = []; S.ganan = []; S.ronda++; }
    else if (m.t === 'cantor' && d.dueno && Object.hasOwn(S.jug, m.pid)) S.cantor = m.pid;
    else if (m.t === 'ct') { poner(j); S.ganan = S.ganan.filter(g => g.pid !== d.pid || j.ct[g.i]); this.repasar(); }
    else if (m.t === 'bingo' && Number.isInteger(m.i) && j.ct[m.i] && m.ronda === S.ronda) {
      if (S.ganan.some(g => g.pid === d.pid && g.i === m.i) || !gana(S, j.ct[m.i].n)) return;
      S.ganan.push({ pid: d.pid, i: m.i, nom: j.nom, car: j.ct[m.i].nom });
    } else if (m.t === 'salir') {
      delete S.jug[d.pid]; S.ganan = S.ganan.filter(g => g.pid !== d.pid); if (canta) S.cantor = null;
      w.serializeAttachment(null); w.close(1000, 'salir');
    } else if (m.t === 'fin' && d.dueno) return this.cerrar();
    else return;
    await this.guardar(); this.repartir();
  }
  repasar() { const S = this.S; S.ganan = S.ganan.filter(g => S.jug[g.pid]?.ct[g.i] && gana(S, S.jug[g.pid].ct[g.i].n)); }
  webSocketClose(w) { this.repartir(w); }
  webSocketError(w) { this.repartir(w); }
}
