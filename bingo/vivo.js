'use strict';
// Partida en vivo: uno canta y a todos se les actualiza. E.vivo guarda en qué partida está este celular.
const Vivo = (() => {
  const URLS = location.hostname === 'localhost' ? 'http://localhost:8787' : 'https://bingo-vivo.sergiomantilla09.workers.dev';
  let ws = null, listo = false, espera = 0, tRe = 0, tPong = 0, enviado = '', tAvi = 0, form = null;
  const V = () => E.vivo, R = () => E.vivo?.R, canta = () => !!R() && R().cantor === V().pid;
  const quien = pid => R()?.jug.find(j => j.pid === pid)?.nom;
  const azar = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  const enlace = () => `${location.origin}${location.pathname}?sala=${V().cod}`;
  const bola = n => `<span class="bola" style="--c:var(--c${col(n)})"><span><small>${L[col(n)]}</small>${n}</span></span>`;
  const nuevos = (cods, ya = []) => cods.map((cod, i) => ({ id: Date.now().toString(36) + i, nom: 'Cartón ' + (ya.length + i + 1), n: Crear.carton(cod), cod }));
  const cartas = () => E.ct.map(c => ({ nom: c.nom, n: c.n }));

  function mostrar(h, ms) {
    const a = $('#avi'); a.innerHTML = h; clearTimeout(tAvi); tAvi = setTimeout(() => a.innerHTML = '', ms);
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches) a.firstElementChild?.animate?.([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: .7 }, { transform: 'none' }], { duration: 280, easing: 'ease-out' });
  }
  const avisar = t => mostrar(`<p>${esc(t)}</p>`, 2200);

  // --- conexión: si se cae (celular bloqueado, mala señal) vuelve sola y se pone al día ---
  function mandar(m) { if (!listo) { avisar('Sin conexión. Estoy volviendo a conectar.'); conectar(); return false; } ws.send(JSON.stringify(m)); return true; }
  function soltar() { clearTimeout(tRe); clearTimeout(tPong); if (ws) { ws.onopen = ws.onclose = ws.onmessage = null; try { ws.close(); } catch {} } ws = null; listo = false; }
  function reintentar() { soltar(); if (!V()) return; pintarBoton(); tRe = setTimeout(conectar, Math.min(8000, 500 * 2 ** espera++)); }
  function conectar() {
    if (!V() || (ws && ws.readyState === 0)) return; soltar();
    const w = ws = new WebSocket(`${URLS.replace('http', 'ws')}/sala/${V().cod}`), v = V();
    tPong = setTimeout(reintentar, 10000);
    w.onopen = () => { enviado = JSON.stringify(cartas()); w.send(JSON.stringify({ t: 'entrar', pid: v.pid, key: v.key, nom: v.nom, dueno: v.dueno, canto: v.canto, ct: cartas() })); };
    w.onclose = reintentar;
    w.onmessage = e => {
      clearTimeout(tPong); if (e.data === 'pong') return;
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'estado') { espera = 0; listo = true; recibir(m); }
      else if (m.t === 'noexiste' || m.t === 'fin' || m.t === 'llena') {
        const c = v.cod; dejar();
        dialogo(m.t === 'fin' ? '<h2>La partida terminó</h2><p>La cerró quien la creó.</p>' : m.t === 'llena' ? '<h2>La partida está llena</h2>' : `<h2>No encontré la partida ${esc(c)}</h2><p>Revisa el código, o pide el enlace otra vez.</p>`, [['Entendido', 'ok', 'p']]);
      }
    };
  }
  function latir() { if (!V()) return; if (!ws || ws.readyState > 1) return conectar(); if (!listo) return; clearTimeout(tPong); try { ws.send('ping'); } catch {} tPong = setTimeout(reintentar, 5000); }
  setInterval(() => { if (document.visibilityState === 'visible') latir(); }, 20000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') latir(); });
  addEventListener('online', () => { if (V()) conectar(); });

  function recibir(m) {
    const a = R(), v = V(); delete m.t; v.R = m; delete v.canto;
    if (a && a.ronda !== m.ronda) { E.volt = []; cerrarGanador(); avisar('Empezó otra ronda'); }
    E.sal = m.sal; E.fig = m.fig; if (m.mia) E.mia = m.mia;
    E.volt = E.auto ? [...m.sal] : E.volt.filter(n => m.sal.includes(n));
    const u = m.sal.at(-1), nueva = a && a.ronda === m.ronda && m.sal.length > a.sal.length ? u : 0;
    if (a && a.cantor !== m.cantor && m.cantor === v.pid) avisar('Ahora cantas tú');
    if (nueva) mostrar(bola(nueva), 1700);
    tras(nueva || 0);
    if (!$('#cT').hidden) tablero(); if (!$('#cV').hidden && !form) panel();
    const g = a ? m.ganan.filter(x => !(a.ronda === m.ronda ? a.ganan : []).some(y => y.pid === x.pid && y.i === x.i)) : [];
    if (g.length) ganador(g);
  }
  function ganador(g) {
    const mio = g.filter(x => x.pid === V().pid), f = figura()[0].toLowerCase();
    dialogo(`<div class="grande" data-gana>¡Bingo!</div>` + (mio.length ? `<h2>¡Ganaste con ${mio.map(x => esc(x.car)).join(' y ')}!</h2><p>Completaste: ${f}. Ya le avisé a toda la familia.</p>`
      : `<h2>${[...new Set(g.map(x => x.nom))].map(esc).join(' y ')}</h2><p>Completó: ${f}.</p>`), [['Seguir', 'ok', 'p']]);
  }
  function cerrarGanador() { if ($('#dlg [data-gana]')) $('#dlg').hidden = true; }
  // después de cada cambio: mandar los cartones si cambiaron y reclamar el bingo
  function revisar() {
    if (!listo) return guardar();
    const c = JSON.stringify(cartas()); if (c !== enviado) { enviado = c; ws.send(`{"t":"ct","ct":${c}}`); }
    E.ct.forEach((c, i) => { if (E.sal.length && falta(c) === 0 && !R().ganan.some(g => g.pid === V().pid && g.i === i)) ws.send(JSON.stringify({ t: 'bingo', i, ronda: R().ronda })); });
    guardar();
  }

  // --- entrar y salir ---
  const JUEGO = ['ct', 'sal', 'volt', 'cant', 'fig', 'mia', 'auto'];
  function entrar(cod, nom, ct, mas = {}) {
    if (V()) salirYa();
    E.solo = Object.fromEntries(JUEGO.map(k => [k, E[k]]));   // el juego propio vuelve al salir
    Object.assign(E, { ct, sal: [], volt: [], cant: [], auto: true, nom, vivo: { cod, nom, pid: azar().slice(0, 12), key: azar(), ...mas } });
    hist = []; espera = 0; guardar(); conectar();
  }
  function dejar() { soltar(); if (E.solo) Object.assign(E, E.solo); delete E.solo; delete E.vivo; hist = []; form = null; cerrar('cV'); cerrar('cT'); cerrar('cF'); cerrar('cD'); limpiarURL(); guardar(); pintar(); }
  function salirYa() { if (listo) ws.send(JSON.stringify({ t: V().dueno ? 'fin' : 'salir' })); dejar(); }
  const limpiarURL = () => { if (location.search) history.replaceState(null, '', location.pathname); };

  // --- pantallas ---
  function inicio() {
    form = { paso: 'inicio' };
    const e = abrir('cV', top_('Jugar en vivo', 'cV') + `<p class="nota">Uno canta las balotas y a toda la familia se le marcan en su celular. Cada quien ve solo sus cartones.</p>
      ${E.adm ? `<button class="bt p" id="vC">${I.mas}Crear una partida</button>` : ''}
      <label>${E.adm ? 'O entra' : 'Entra'} a una con su código<input class="tx cod" id="vK" maxlength="4" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="ABCD"></label>
      <p class="err" role="alert"></p><button class="bt ${E.adm ? '' : 'p'}" id="vE">${I.sig}Entrar</button>
      ${E.adm ? `<div class="cam">¿Vas a repartir cartones impresos?<button class="bt" data-h="crear">${I.imp}Descargar cartones en PDF</button></div>` : `<button class="bt sut" data-h="admin">${I.lla}Soy el administrador</button>`}`);
    e.className = 'capa';
    e.onclick = v => { if (v.target.closest('#vC')) return datos({ crear: true }); if (v.target.closest('#vE')) { const c = $('#vK').value.trim().toUpperCase(); if (!/^[A-Z]{4}$/.test(c)) return err('El código de la partida tiene 4 letras.'); datos({ cod: c }); } };
  }
  const err = t => { const p = $('#cV .err'); if (p) p.textContent = t; };
  // o: {crear} | {cod} | {cambiar}
  function datos(o) {
    const mios = (V() ? E.solo?.ct : E.ct) || [], f = form = { canto: true, k: !o.cambiar && mios.length ? 'mios' : E.adm ? '2' : 'cod', nom: E.nom || '', c1: '', c2: '', ...o };
    const seg = (n, ops) => `<div class="seg">${ops.map(([k, t]) => `<button data-${n}="${k}" aria-pressed="${String(f[n]) === k}">${t}</button>`).join('')}</div>`;
    const lee = () => { for (const k of ['nom', 'c1', 'c2']) { const x = $('#v_' + k); if (x) f[k] = x.value; } };
    const p = () => {
      const ops = [...(E.adm ? [['1', '1 nuevo'], ['2', '2 nuevos']] : []), ['cod', E.adm ? 'Impreso' : 'Con código'], ...(mios.length ? [['mios', mios.length === 1 ? 'El mío' : `Los míos (${mios.length})`]] : []), ...(f.crear || canta() ? [['0', 'Ninguno']] : [])];
      const e = abrir('cV', top_(f.crear ? 'Crear partida' : f.cambiar ? 'Cambiar cartones' : 'Entrar a la partida ' + esc(f.cod), 'cV') +
        (f.cambiar ? '' : `<label>Tu nombre<input class="tx" id="v_nom" maxlength="20" autocomplete="given-name" value="${esc(f.nom)}"></label>`) +
        (f.crear ? `<div class="cam">¿Quién canta las balotas?${seg('canto', [['true', 'Yo canto'], ['false', 'Otra persona']])}</div>${f.canto ? '' : '<p class="nota">Cuando esa persona entre, tócala en la lista para que cante. Siempre puedes volver a cantar tú.</p>'}` : '') +
        (ops.length > 1 ? `<div class="cam">¿Con qué cartones juegas?${seg('k', ops)}</div>` : '') +
        (f.k === 'cod' ? `<label>Código que sale debajo de cada cartón<div class="fila">${['c1', 'c2'].map((k, i) => `<input class="tx cod" id="v_${k}" maxlength="6" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" aria-label="Código del cartón ${i + 1}" placeholder="${i ? 'Si hay 2' : 'K7M2Q'}" value="${esc(f[k])}">`).join('')}</div></label>${f.cambiar ? '' : '<p class="nota">¿Prefieres escanearlo? Deja esto vacío, entra y tómale la foto.</p>'}` : '') +
        `<p class="err" role="alert"></p><button class="bt p" id="vO">${I.ok}${f.crear ? 'Crear partida' : f.cambiar ? 'Usar estos' : 'Entrar a jugar'}</button>`);
      e.className = 'capa';
    };
    p();
    $('#cV').onclick = async v => {
      const b = v.target.closest('.seg button');
      if (b) { lee(); if (b.dataset.canto) f.canto = b.dataset.canto === 'true'; if (b.dataset.k) f.k = b.dataset.k; return p(); }
      if (!v.target.closest('#vO')) return;
      err(''); lee(); const nom = f.nom.trim(); if (!f.cambiar && !nom) { err('Escribe tu nombre para que la familia sepa quién eres.'); return $('#v_nom').focus(); }
      let ct;
      if (f.k === 'mios') ct = mios.map(c => ({ ...c }));
      else if (f.k === 'cod') {
        const cs = [...new Set([f.c1, f.c2].map(c => c.trim().toUpperCase().replace(/[\s-]/g, '')).filter(Boolean))], mal = cs.find(c => !Crear.carton(c));
        if (!cs.length && f.cambiar) return err('Escribe el código del cartón.'); if (mal) return err(`El código ${mal} no es de un cartón. Revísalo.`);
        ct = nuevos(cs);
      } else ct = nuevos(Crear.lote(+f.k));
      if (f.cambiar) { E.ct = ct; form = null; cerrar('cV'); return tras(0); }
      if (!f.crear) { entrar(f.cod, nom, ct); form = null; cerrar('cV'); return pintar(); }
      const o = $('#vO'); o.disabled = true;
      try { const r = await fetch(URLS + '/sala', { method: 'POST', body: E.adm }); if (r.status === 403) { o.disabled = false; return err('La clave de administrador cambió. Sal y escríbela otra vez.'); } if (!r.ok) throw 0; const s = await r.json(); entrar(s.cod, nom, ct, { dueno: s.dueno, canto: f.canto }); form = null; panel(); pintar(); }
      catch { o.disabled = false; err('No pude crear la partida. Revisa tu internet e intenta otra vez.'); }
    };
  }
  function panel() {
    form = null; const r = R(), v = V(), yo = canta(), jug = r?.jug || [];
    const e = abrir('cV', top_('Partida en vivo', 'cV') + `<div class="cla">Código de la partida<b>${esc(v.cod)}</b></div>
      <button class="bt viv" id="vS">${I.com}Invitar a la familia</button>
      <div id="jug">${jug.map(j => `<button data-j="${esc(j.pid)}" class="${j.pid === r.cantor ? 'can' : ''} ${j.con ? '' : 'no'}" ${v.dueno && j.pid !== r.cantor ? '' : 'disabled'}>${esc(j.nom)}${j.pid === v.pid ? ' (tú)' : ''}<span class="k">${j.pid === r.cantor ? 'canta' : j.con ? (j.k === 1 ? '1 cartón' : j.k ? j.k + ' cartones' : 'sin cartón') : 'desconectado'}</span></button>`).join('') || '<p class="nota">Conectando…</p>'}</div>
      <div style="display:grid;gap:9px">${v.dueno ? `<p class="nota">${yo ? 'Cantas tú. Toca a alguien si quieres que cante esa persona.' : r?.cantor ? `Canta ${esc(quien(r.cantor) || '')}.` : 'Nadie está cantando todavía. Toca a quien va a cantar.'}</p>${yo ? '' : `<button class="bt" id="vY">${I.bol}Cantar yo</button>`}` : ''}
      <div class="fila tres">${E.adm ? `<button class="bt" data-h="crear">${I.imp}Cartones en PDF</button>` : ''}<button class="bt" id="vM">${I.car}Cambiar los míos</button><button class="bt" id="vX">${I.x}${v.dueno ? 'Terminar' : 'Salir'}</button></div>
      <button class="bt p" data-x="cV">${I.sig}Ir a jugar</button></div>`);
    e.className = 'capa sala';
    e.onclick = async ev => {
      const j = ev.target.closest('[data-j]'), t = s => ev.target.closest(s);
      if (t('#vS')) return invitar();
      if (t('#vY')) return mandar({ t: 'cantor', pid: v.pid });
      if (t('#vM')) return E.sal.length ? avisar('Podrás cambiarlos cuando empiece otra ronda.') : datos({ cambiar: true });
      if (j) { const n = quien(j.dataset.j); if (await dialogo(`<h2>¿Que cante ${esc(n)}?</h2><p>Tú podrás volver a cantar cuando quieras.</p>`, [['Sí, que cante', 'bol', 'p'], ['No', '']]) === 0) mandar({ t: 'cantor', pid: j.dataset.j }); return; }
      if (t('#vX') && await dialogo(v.dueno ? '<h2>¿Terminar la partida?</h2><p>Se cierra para toda la familia.</p>' : '<h2>¿Salir de la partida?</h2><p>Dejas de ver lo que cantan.</p>', [[v.dueno ? 'Terminar' : 'Salir', 'x', 'p'], ['Seguir jugando', '']]) === 0) {
        if (v.dueno && !listo) return avisar('Sin conexión. Intenta otra vez en un momento.'); salirYa();
      }
    };
  }
  async function invitar() {
    const url = enlace(), text = `Vamos a jugar bingo. Entra aquí (código ${V().cod}):`;
    if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(`${text} ${url}`); avisar('Enlace copiado. Pégalo en el chat de la familia.'); } catch { dialogo(`<h2>Comparte este enlace</h2><p style="user-select:text;-webkit-user-select:text;word-break:break-all">${esc(url)}</p>`, [['Listo', 'ok', 'p']]); }
  }
  async function porCodigo() {                    // cargar un cartón impreso, en vivo o no
    const r = dialogo('<h2>Cartón impreso</h2><p>Escribe el código que sale debajo del cartón.</p><input class="tx cod" id="pC" maxlength="6" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" aria-label="Código del cartón" placeholder="K7M2Q">', [['Agregar cartón', 'ok', 'p'], ['Cancelar', '']]), x = $('#pC');
    x.focus(); if (await r !== 0) return;
    const n = Crear.carton(x.value); if (!n) return avisar('Ese código no es de un cartón. Revísalo.');
    if (E.ct.some(c => c.n.join() === n.join())) return avisar('Ese cartón ya lo tienes.');
    E.ct.push({ id: Date.now().toString(36), nom: nombre(), n, cod: x.value.trim().toUpperCase().replace(/[\s-]/g, '') }); cerrar('cL'); tras(0);
  }

  // con teclado (computador o celular), Enter hace lo mismo que el botón de la pantalla
  document.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing || !e.target.matches?.('input.tx')) return; e.preventDefault(); (e.target.closest('#dlg')?.querySelector('[data-r="0"]') || $('#vO') || $('#vE'))?.click(); });

  // --- administrador: el único que crea partidas y cartones. La clave la comprueba el servidor ---
  async function verificar(k) {                   // 1 sí, 0 no, 2 sin conexión
    try { const r = await fetch(URLS + '/admin', { method: 'POST', body: k }); if (r.status === 403) return 0; if (!r.ok) return 2; E.adm = k; guardar(); pintar(); if (!$('#cV').hidden) V() ? panel() : inicio(); return 1; } catch { return 2; }
  }
  async function admin() {
    const r = dialogo('<h2>Administrador</h2><p>Escribe la clave para crear partidas y cartones en este celular o computador.</p><input class="tx cod" id="aC" maxlength="12" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" aria-label="Clave de administrador">', [['Entrar', 'ok', 'p'], ['Cancelar', '']]), x = $('#aC');
    x.focus(); if (await r !== 0) return;
    const s = await verificar(x.value.trim().toUpperCase()); avisar(s === 1 ? 'Listo: eres el administrador.' : s ? 'No pude comprobar la clave. Revisa tu internet.' : 'Esa clave no es.');
  }

  // --- lo que cambia en la pantalla de juego ---
  function pintarBoton() {
    const b = $('#bViv'), v = V(); b.className = 'bt' + (v ? ' on' + (listo ? '' : ' off') : '');
    b.innerHTML = v ? (listo ? `${esc(v.cod)} · ${R().jug.filter(j => j.con).length}` : 'Conectando') : I.viv + 'En vivo';
    b.setAttribute('aria-label', v ? 'Partida en vivo ' + v.cod : 'Jugar en vivo');
  }
  function pintar_() {
    const v = !!V(), c = canta(); pintarBoton();
    $('#vac [data-h=crear]').hidden = !E.adm; $('#vac [data-h=admin]').hidden = !!E.adm;
    $('nav').className = v && !c ? 've' : ''; if (v) $('#bDes').disabled = !E.sal.length;
    $('#bCan').innerHTML = I.bol + (v && !c ? 'Ver balotas' : 'Cantar');
    if (!E.ct.length && !v) $('#bViv').hidden = true; else $('#bViv').hidden = false;
  }
  function sinCarton() {
    const u = E.sal.at(-1), c = canta();
    return `<div class="sinc">${u ? bola(u) : ''}<p>${c ? (u ? 'La última que cantaste.' : 'Toca Cantar cuando salga la primera balota.') : 'Agrega tu cartón para jugar.'}</p>${c ? '' : `<button class="bt p" data-h="foto">${I.cam}Escanear cartón</button><button class="bt" data-h="codigo">${I.cod}Escribir su código</button>`}</div>`;
  }
  return {
    get on() { return !!V(); }, get canta() { return canta(); }, avisar, revisar, porCodigo, sinCarton, pintar: pintar_,
    abrir: () => V() ? panel() : inicio(),
    ficha(n) {
      if (!E.sal.includes(n)) return avisar('Ese número todavía no ha salido.'); if (E.auto) return;
      E.volt = E.volt.includes(n) ? E.volt.filter(x => x !== n) : [...E.volt, n]; tras(n);
    },
    cantar(n) { if (!canta()) return; const on = !E.sal.includes(n); if (mandar({ t: 'cantar', n, on }) && on) cerrar('cT'); },
    azar() { const q = Array.from({ length: 75 }, (_, i) => i + 1).filter(n => !E.sal.includes(n)); if (q.length) this.cantar(q[crypto.getRandomValues(new Uint32Array(1))[0] % q.length]); },
    deshacer() { const u = E.sal.at(-1); if (canta() && u) mandar({ t: 'cantar', n: u, on: false }); },
    figura: (fig, mia) => mandar({ t: 'fig', fig, mia }),
    async nueva() { if (canta() && await dialogo('<h2>¿Empezar otra ronda?</h2><p>A toda la familia se le quitan las balotas. Cada quien sigue con sus cartones.</p>', [['Empezar otra', 'nue', 'p'], ['Seguir en esta', '']]) === 0) mandar({ t: 'ronda' }); },
    admin, siAdmin: f => E.adm ? f() : admin(),
    iniciar() {
      const k = location.hash.match(/^#admin=(\w+)$/)?.[1];   // enlace privado del administrador
      if (k) { history.replaceState(null, '', location.pathname + location.search); verificar(k).then(r => r === 1 ? avisar('Listo: eres el administrador.') : avisar(r ? 'No pude comprobar la clave. Revisa tu internet.' : 'Esa clave de administrador no sirve.')); }
      const c = new URLSearchParams(location.search).get('sala')?.toUpperCase();
      if (V() && (!c || c === V().cod)) { if (c) limpiarURL(); return conectar(); }
      if (c && /^[A-Z]{4}$/.test(c)) { if (V()) conectar(); datos({ cod: c }); }
    }
  };
})();
