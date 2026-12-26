// Interfaz: pantallas, ruleta, controles y bucle de dibujo.
{
const T = globalThis.TANQUES, { AN, AL, REGLAS: G, ARMAS, MAPAS, COLORES, ESTILOS, limpia } = T;
const $ = id => document.getElementById(id), TAU = Math.PI * 2, app = $('app'), BARRA = 38;
const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches, tactil = matchMedia('(pointer:coarse)').matches;
const guarda = (k, v) => { try { localStorage.setItem('tanques-' + k, v); } catch {} }, lee = k => { try { return localStorage.getItem('tanques-' + k); } catch { return null; } };
const nodo = (tag, txt, cls) => { const e = document.createElement(tag); if (txt !== undefined) e.textContent = txt; if (cls) e.className = cls; return e; };

// ---------- Horizontal forzado ----------
let W = 0, H = 0, girado = false, dpr = 1, esc = 1, ox = 0, oy = 0;
function coloca() {
  if (document.activeElement?.tagName === 'INPUT' && tactil && W) return; // el teclado encoge la ventana: no girar
  const w = innerWidth, h = innerHeight; girado = h > w; W = Math.max(w, h); H = Math.min(w, h);
  app.style.width = W + 'px'; app.style.height = H + 'px'; app.style.transform = girado ? `translateX(${w}px) rotate(90deg)` : 'none';
  dpr = Math.min(2, devicePixelRatio || 1);
  c.width = W * dpr; c.height = H * dpr; esc = Math.min((W - 16) / AN, (H - BARRA - 6) / AL); ox = (W - AN * esc) / 2; oy = BARRA + (H - BARRA - AL * esc) / 2;
  if (P) preparaFondo(); if (!$('inicio').hidden) desfile();
}
const local = e => girado ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];
function pantallaCompleta() { if (!tactil || document.fullscreenElement) return; try { document.documentElement.requestFullscreen?.()?.then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } catch {} }
addEventListener('resize', () => coloca()); addEventListener('focusout', () => setTimeout(coloca, 250));

const PANT = ['inicio', 'unirse', 'sala', 'ruleta', 'juego'];
function ver(id) { document.activeElement?.blur?.(); for (const p of PANT) $(p).hidden = p !== id; if (id === 'inicio') desfile(); }

// ---------- Estado ----------
let nivel = lee('nivel') || 'normal', red = null, modo = 'solo', P = null, yoId = 0, ultimoMapa = -1, conBots = true, turno = 0;
const c = $('lienzo'), g = c.getContext('2d'), fondo = document.createElement('canvas');
$('nombre').value = lee('nombre') || '';
const miNombre = () => { const n = limpia($('nombre').value) || 'Jugador'; guarda('nombre', n === 'Jugador' ? '' : n); return n; };
const marca = () => document.querySelectorAll('#nivel button').forEach(b => b.setAttribute('aria-pressed', b.dataset.n === nivel));
$('nivel').addEventListener('click', e => { const n = e.target.dataset.n; if (!n) return; nivel = n; marca(); guarda('nivel', n); }); marca();
function desfile() { const d = $('desfile'), w = d.clientWidth; if (!w) return; d.width = w * 2; d.height = 152; const q = d.getContext('2d'), e = Math.min(1.7, w * 2 / 10 / 125);
  ARMAS.forEach((_, i) => { q.save(); q.translate(w * 2 * (i + .42) / 10, 76); q.scale(e, e); T.tanque(q, { x: 0, y: 0, a: 0, h: 0, id: i % 6, arma: i }, '#2a1d3a'); q.restore(); }); }

// ---------- Salas ----------
const AVISOS = { lleno: 'La sala está llena (6 jugadores).', 'peer-unavailable': 'No encuentro la sala. Revisa el código, que tu amigo tenga el juego en pantalla y que los dos tengáis la misma versión.', 'sin-ruta': 'La conexión directa entre los móviles no sale. Pruebo por el servidor intermedio.' };
const enClaude = () => !!window.claude;
const textoError = e => (AVISOS[e.message] && !enClaude() ? AVISOS[e.message] : '') || (enClaude() ? 'Dentro de Claude no se permiten conexiones P2P. Funcionará en la versión de GitHub Pages.' : 'No hay conexión con el servicio de salas. Inténtalo de nuevo. (' + e.message + ')');
function fallo(id, txt) { $(id).textContent = txt; $(id).hidden = !txt; }
let intento = null; // invitado que aun esta conectando
function deja(txt = '') { turno++; intento?.cierra(); intento = null; cancelAnimationFrame(cuadro); red?.cierra(); red = null; P = null; modo = 'solo'; ocupado(false); ver('inicio'); fallo('error', txt); if (location.hash) history.replaceState(null, '', location.pathname + location.search); }
function ocupado(si) { for (const b of ['solo', 'crear', 'ir-unirse', 'entrar']) $(b).disabled = si; $('crear').textContent = si ? 'Conectando…' : 'Crear sala'; $('entrar').textContent = si ? 'Conectando…' : 'Entrar'; }
function verSala() { $('codigo').textContent = red.codigo; const h = modo === 'host'; $('girar').hidden = $('bots').hidden = !h; $('espera').textContent = h ? 'No salgas del juego: la sala vive en tu móvil.' : 'El anfitrión girará la ruleta cuando estéis todos. Conexión: ' + (red.via === 'rele' ? 'por servidor.' : 'directa.'); ver('sala'); despierto(); }
function lista(nombres) { const u = $('lista'); u.replaceChildren(); for (let i = 0; i < G.maximo; i++) { const li = nodo('li', undefined, nombres[i] ? '' : 'v'), k = nodo('i'); k.style.background = nombres[i] ? COLORES[i] : 'transparent'; li.append(k, nombres[i] || 'Libre'); u.append(li); } }
$('crear').addEventListener('click', async () => { fallo('error', ''); ocupado(true); const r = new T.Anfitrion(miNombre()), t = ++turno;
  try { await r.abre(); if (t !== turno) return r.cierra(); red = r; modo = 'host'; r.alCambiar = lista; lista(r.jugadores.map(j => j.nombre)); verSala(); } catch (e) { fallo('error', textoError(e)); } ocupado(false); });
$('ir-unirse').addEventListener('click', () => { fallo('error2', ''); ver('unirse'); $('clave').focus(); });
$('volver').addEventListener('click', () => deja());
$('f-unirse').addEventListener('submit', async e => { e.preventDefault(); const k = $('clave').value.toUpperCase().trim(); if (k.length !== 4) return fallo('error2', 'El código tiene 4 letras.');
  $('clave').blur(); fallo('error2', ''); ocupado(true); const r = intento = new T.Invitado(miNombre()), t = ++turno;
  r.alEsperar = m => { if (t === turno && !enClaude()) fallo('error2', (AVISOS[m] || 'Sin conexión con el servicio de salas.') + ` Sigo intentándolo… (directa: ${m}, servidor: ${r.rele?.listo() ? 'listo' : 'sin conexión'})`); }; r.alCambiar = lista;
  r.alGirar = i => { red = r; modo = 'cliente'; gira(i); }; r.alEmpezar = p => { red = r; modo = 'cliente'; empieza(p, r.id); };
  r.alCaer = () => { if (red === r) deja('Se ha cerrado la sala o se ha perdido la conexión.'); };
  try { await r.entra(k); if (t !== turno && red !== r) return r.cierra(); intento = null; fallo('error2', ''); red = r; modo = 'cliente'; if (!r.P) verSala(); } catch (x) { if (t === turno) fallo('error2', textoError(x)); } ocupado(false); });
$('bots').addEventListener('click', () => { conBots = !conBots; $('bots').setAttribute('aria-pressed', conBots); $('bots').textContent = 'Rellenar con bots: ' + (conBots ? 'sí' : 'no'); });
$('dejar').addEventListener('click', () => deja());
$('copiar').addEventListener('click', async () => { const u = location.href.split('#')[0] + '#sala-' + red.codigo;
  if (tactil && navigator.share) { try { await navigator.share({ title: 'Tanques al azar', text: 'Sala ' + red.codigo, url: u }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(u); $('copiar').textContent = 'Copiado'; } catch { $('copiar').textContent = 'Dicta el código'; } setTimeout(() => $('copiar').textContent = 'Invitar', 1800); });
// Pantalla encendida mientras hay sala o partida, y sala renovada al volver de otra app
let bloqueo = null;
async function despierto() { try { if (!bloqueo || bloqueo.released) bloqueo = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (document.hidden) return; red?.vuelve(); if (red || P) despierto(); });
addEventListener('pageshow', e => { if (e.persisted) red?.vuelve(); });
// En iOS salir a otra app no dispara pagehide; cerrar o recargar, si
addEventListener('pagehide', e => { if (!e.persisted) red?.cierra(); });
setInterval(() => { if (modo === 'cliente') red?.late(); }, 1000);
const enlace = /^#sala-([a-z]{4})$/i.exec(location.hash);

// ---------- Version ----------
// La version sale de juego.js?v=; version.json dice cual es la ultima subida
const VERSION = new URL(document.currentScript.src).searchParams.get('v') || 'local';
$('version').textContent = 'Versión ' + VERSION;
async function compruebaVersion() {
  if (enClaude() || VERSION === 'local') return;
  try { const v = String((await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json()).version);
    if (v !== VERSION && /^[\d.]+$/.test(v)) { const b = $('version'); b.textContent = `Versión ${VERSION} · Actualizar a ${v}`; b.disabled = false; b.onclick = () => location.replace(location.pathname + '?v=' + v + location.hash); } } catch {}
}
compruebaVersion(); document.addEventListener('visibilitychange', () => { if (!document.hidden && !red && !P) compruebaVersion(); });

// ---------- Ruleta ----------
const minis = MAPAS.map(m => { const k = document.createElement('canvas'); T.plano(k, m, 720); return k; });
function sortea() { let i; do i = Math.random() * MAPAS.length | 0; while (i === ultimoMapa); return i; }
function ronda() { pantallaCompleta(); const i = sortea(); if (modo === 'host') red.ruleta(i); gira(i); }
$('solo').addEventListener('click', () => { fallo('error', ''); modo = 'solo'; ronda(); }); $('girar').addEventListener('click', ronda); $('otra').addEventListener('click', ronda);
function gira(i) {
  ultimoMapa = i; P = null; cancelAnimationFrame(cuadro); ver('ruleta'); const t = ++turno, k = $('rueda'), q = k.getContext('2d'), seg = TAU / MAPAS.length;
  const fin = TAU * 5 - (i + .25 + Math.random() * .5) * seg, dur = quieto ? 400 : 3800, ini = performance.now(); let visto = -1;
  const rueda = ang => {
    const n = k.clientWidth * dpr, R = n / 2; if (k.width !== n) k.width = k.height = n; q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, n, n); q.translate(R, R); q.scale(R / 200, R / 200);
    T.disco(q, 0, 5, 192, 'rgba(120,70,20,.3)'); T.disco(q, 0, 0, 192, '#2a1d3a');
    q.save(); q.rotate(ang - Math.PI / 2);
    MAPAS.forEach((m, j) => { q.save(); q.rotate(j * seg); q.beginPath(); q.moveTo(0, 0); q.arc(0, 0, 182, 0, seg); q.closePath(); q.fillStyle = m.color; q.fill(); q.lineWidth = 5; q.strokeStyle = '#2a1d3a'; q.stroke();
      q.rotate(seg / 2); q.fillStyle = '#2a1d3a'; q.font = '19px "Lilita One",sans-serif'; q.textAlign = 'right'; q.textBaseline = 'middle'; const p = m.nombre.split(' de '); if (p[1]) { q.fillText(p[0] + ' de', 150, -11); q.fillText(p[1], 150, 11); } else q.fillText(m.nombre, 150, 0); q.restore(); });
    q.restore(); T.disco(q, 0, 0, 30, '#2a1d3a'); T.disco(q, 0, 0, 20, '#fff');
    q.fillStyle = '#ff4d4d'; q.strokeStyle = '#2a1d3a'; q.lineWidth = 6; q.lineJoin = 'round'; q.beginPath(); q.moveTo(-17, -195); q.lineTo(17, -195); q.lineTo(0, -156); q.closePath(); q.stroke(); q.fill();
  };
  const paso = ahora => {
    if (t !== turno) return; const u = Math.min(1, Math.max(0, (ahora - ini) / dur)), ang = fin * (1 - (1 - u) ** 3.2); rueda(ang);
    const j = Math.floor((((-ang) % TAU + TAU) % TAU) / seg) % MAPAS.length;
    if (j !== visto) { visto = j; $('r-nombre').textContent = MAPAS[j].nombre; const s = $('mini'); s.width = 720; s.height = 360; s.getContext('2d').drawImage(minis[j], 0, 0); $('ruleta').style.background = MAPAS[j].color; }
    if (u < 1) return requestAnimationFrame(paso);
    if (modo !== 'cliente') setTimeout(() => { if (t !== turno) return;
      const jug = [{ nombre: miNombre(), bot: false }, ...T.NOMBRES.slice(0, 5).map(nombre => ({ nombre, bot: true }))];
      empieza(modo === 'host' ? red.empieza(MAPAS[i].id, nivel, conBots) : new T.Partida(MAPAS[i].id, nivel, jug), 0); }, 1300);
  };
  requestAnimationFrame(paso);
}

// ---------- Partida ----------
let fx = [], antes = 0, resto = 0, temblor = 0, avisoT = 0, cuadro = 0, finT = 0;
function preparaFondo() { T.arena(fondo, P.mapa, Math.round(AN * esc * dpr)); }
function empieza(p, id) {
  despierto();
  turno++; P = p; yoId = id; fx = []; resto = 0; finT = 0; temblor = 0; antes = performance.now(); $('fin').hidden = true; ver('juego'); suelta(); coloca(); preparaFondo(); marcador();
  if (id < 0) avisa('Partida en curso', 'Entras en la siguiente ronda', 4); else avisa('A por 30 puntos', tactil ? 'Izquierda: mover. Derecha: apuntar y disparar.' : 'WASD para mover, ratón para apuntar y disparar.', 3);
  cancelAnimationFrame(cuadro); cuadro = requestAnimationFrame(bucle);
}
$('salir').addEventListener('click', () => deja()); $('menu').addEventListener('click', () => deja());
function avisa(t, sub, s = 1.8) { $('aviso').replaceChildren(t, nodo('small', sub)); $('aviso').style.opacity = 1; avisoT = s; }
const orden = () => [...P.tanques].sort((a, b) => b.puntos - a.puntos);
let firma = '';
function marcador() {
  const yo = P.tanques[yoId], f = P.tanques.map(t => t.puntos + t.nombre).join() + yo?.arma + yoId; if (f === firma) return; firma = f;
  $('marcador').replaceChildren(...orden().map(t => { const s = nodo('span', undefined, t === yo ? 'yo' : ''), i = nodo('i'); i.style.background = COLORES[t.id]; s.append(i, t === yo ? `Tú ${t.puntos}/${G.meta}` : W > 700 ? `${t.nombre.slice(0, 8)} ${t.puntos}` : t.puntos); return s; }));
  $('arma').textContent = yo ? ARMAS[yo.arma].nombre : 'Mirando';
}

// ---------- Controles ----------
const palos = { izq: null, der: null }, teclas = new Set(), raton = { activo: false, x: 0, y: 0, pulsa: false }, RAD = 46;
function suelta() { palos.izq = palos.der = null; teclas.clear(); raton.pulsa = false; }
c.addEventListener('pointerdown', e => { e.preventDefault(); const [x, y] = local(e);
  if (e.pointerType === 'mouse') { Object.assign(raton, { activo: true, pulsa: true, x, y }); return; }
  raton.activo = false; const l = x < W / 2 ? 'izq' : 'der'; if (palos[l]) return;
  palos[l] = { id: e.pointerId, x, y, dx: 0, dy: 0 }; try { c.setPointerCapture(e.pointerId); } catch {} });
c.addEventListener('pointermove', e => { const [x, y] = local(e);
  if (e.pointerType === 'mouse') { Object.assign(raton, { activo: true, x, y }); return; }
  for (const p of Object.values(palos)) if (p && p.id === e.pointerId) { let dx = x - p.x, dy = y - p.y; const d = Math.hypot(dx, dy);
    if (d > RAD) { p.x += dx * (1 - RAD / d); p.y += dy * (1 - RAD / d); dx *= RAD / d; dy *= RAD / d; } p.dx = dx / RAD; p.dy = dy / RAD; } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerType === 'mouse') raton.pulsa = false; for (const k in palos) if (palos[k]?.id === e.pointerId) palos[k] = null; });
c.addEventListener('contextmenu', e => e.preventDefault());
const JUEGO = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
addEventListener('keydown', e => { if (P && !P.ganador && JUEGO.includes(e.code)) { e.preventDefault(); teclas.add(e.code); } });
addEventListener('keyup', e => teclas.delete(e.code)); addEventListener('blur', suelta);
function entrada(yo, dt) {
  const k = (...n) => n.some(x => teclas.has(x)) ? 1 : 0; let mx = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), my = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp');
  if (palos.izq) { mx = palos.izq.dx; my = palos.izq.dy; }
  const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  let a = yo.a, fuego = false; const d = palos.der;
  if (d && Math.hypot(d.dx, d.dy) > .25) {
    a = Math.atan2(d.dy, d.dx); fuego = Math.hypot(d.dx, d.dy) > .45;
    let mejor = .17; const base = a; // ayuda de punteria suave, solo tactil
    for (const o of P.tanques) if (o !== yo && o.vida > 0 && P.ve(yo, o)) { const q = T.dif(base, Math.atan2(o.y - yo.y, o.x - yo.x)); if (Math.abs(q) < mejor) { mejor = Math.abs(q); a = base + q * .7; } }
  } else if (raton.activo && !palos.izq) { a = Math.atan2((raton.y - oy) / esc - yo.y, (raton.x - ox) / esc - yo.x); fuego = raton.pulsa || teclas.has('Space'); }
  else { if (l > .2) a = yo.a + T.dif(yo.a, Math.atan2(my, mx)) * Math.min(1, dt * 7); fuego = teclas.has('Space'); }
  return { mx, my, a, fuego };
}

// ---------- Efectos y sucesos ----------
function sucesos(lista) {
  const yo = P.tanques[yoId];
  for (const s of lista) {
    if (s.tipo === 'chispa') for (let i = 0; i < 4; i++) fx.push({ t: .25, d: .25, x: s.x, y: s.y, vx: (Math.random() - .5) * 300, vy: (Math.random() - .5) * 300, r: 6, c: s.c });
    if (s.tipo === 'boom') { fx.push({ t: .35, d: .35, x: s.x, y: s.y, boom: s.r }); temblor = Math.max(temblor, 4); }
    if (s.tipo === 'laser') fx.push({ ...s, t: .2, d: .2 });
    if (s.tipo === 'baja') { const v = P.tanques[s.v], au = P.tanques[s.autor]; if (!v || !au) continue;
      for (let i = 0; i < 16; i++) { const a = i * TAU / 16, q = 120 + Math.random() * 260; fx.push({ t: .7, d: .7, x: s.x, y: s.y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, r: 7 + Math.random() * 9, c: i % 3 ? COLORES[v.id] : '#fff' }); }
      if (au === yo) { avisa('+3 · ' + ARMAS[yo.arma].nombre, 'Has eliminado a ' + v.nombre); temblor = 5; }
      if (v === yo) { avisa('−2 · ' + ARMAS[yo.arma].nombre, au.nombre + ' te eliminó con ' + s.con, 2.5); temblor = 9; }
    }
  }
}
function resultados() {
  const yo = P.tanques[yoId]; $('titulo').textContent = P.ganador === yo ? '¡Has ganado!' : 'Gana ' + P.ganador.nombre;
  $('tabla').replaceChildren(...orden().map(t => { const r = nodo('tr', undefined, t === yo ? 'yo' : ''); r.append(...[t.nombre, t.bajas, t.muertes, t.puntos].map(v => nodo('td', v))); return r; }));
  $('otra').hidden = modo === 'cliente'; $('fin-espera').hidden = modo !== 'cliente'; $('fin').hidden = false;
}

// ---------- Dibujo ----------
function barraVida(t, propio) { const w = propio ? 64 : 54; g.fillStyle = 'rgba(29,20,48,.8)'; g.fillRect(t.x - w / 2, t.y - 55, w, 11); g.fillStyle = propio ? '#fff' : COLORES[t.id]; g.fillRect(t.x - w / 2 + 2.5, t.y - 52.5, (w - 5) * t.vida / G.vida, 6); }
function dibuja(dt) {
  const yo = P.tanques[yoId], m = P.mapa, E = ESTILOS[m.estilo], vivo = yo && yo.vida > 0;
  temblor = quieto ? 0 : Math.max(0, temblor - dt * 30); const tx = (Math.random() - .5) * temblor, ty = (Math.random() - .5) * temblor;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = E.fuera; g.fillRect(0, 0, c.width, c.height);
  const e = esc * dpr; g.setTransform(e, 0, 0, e, (ox + tx) * dpr, (oy + ty) * dpr);
  g.fillStyle = E.trazo || '#c9965c'; g.beginPath(); g.roundRect(-9, -9, AN + 18, AL + 18, 14); g.fill();
  g.drawImage(fondo, 0, 0, AN, AL);
  g.save(); g.beginPath(); g.rect(0, 0, AN, AL); g.clip();
  for (const x of P.minas) T.mina(g, x, P.t);
  if (vivo) { g.strokeStyle = '#fff'; g.globalAlpha = .75; g.lineWidth = 5; g.beginPath(); g.arc(yo.x, yo.y, 41, 0, TAU); g.stroke(); g.globalAlpha = 1; }
  for (const t of P.tanques) if (t.vida > 0 && !(yo && t !== yo && P.oculto(yo, t))) { T.tanque(g, t, E.trazo); if (t === yo ? t.vida < G.vida : true) barraVida(t, t === yo); }
  for (const b of P.balas) T.bala(g, b, E.trazo);
  T.muros(g, m); T.matas(g, m, vivo ? yo : null); efectos(); g.restore();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (tactil && !raton.activo && yo && !P.ganador) for (const [n, x] of [['izq', 78], ['der', W - 78]]) { const p = palos[n], X = p ? p.x : x, Y = p ? p.y : H - 78;
    g.globalAlpha = p ? .55 : .35; g.lineWidth = 4; g.strokeStyle = '#fff'; g.beginPath(); g.arc(X, Y, RAD, 0, TAU); g.stroke(); T.disco(g, X + (p ? p.dx * RAD : 0), Y + (p ? p.dy * RAD : 0), 21, n === 'der' ? '#ff4d4d' : '#fff'); g.globalAlpha = 1; }
  if (yo && !vivo && !P.ganador) { g.fillStyle = '#fff'; g.strokeStyle = '#1d1430'; g.lineWidth = 8; g.lineJoin = 'round'; g.font = '64px "Lilita One",sans-serif'; g.textAlign = 'center'; const n = Math.ceil(yo.espera) || 1; g.strokeText(n, W / 2, H / 2 + 30); g.fillText(n, W / 2, H / 2 + 30); }
}
function efectos() {
  for (const f of fx) { const k = f.t / f.d; g.globalAlpha = Math.min(1, k * 1.6);
    if (f.boom) { T.disco(g, f.x, f.y, f.boom * (1.1 - k * .6), '#ff8a3d'); T.disco(g, f.x, f.y, f.boom * (1 - k * .4) * k, '#fff3a8'); }
    else if (f.tipo === 'laser') { g.lineCap = 'round'; for (const [w, col] of [[20, '#ff4fd8'], [8, '#fff']]) { g.lineWidth = w * k; g.strokeStyle = col; g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(f.x2, f.y2); g.stroke(); } }
    else T.disco(g, f.x, f.y, f.r * k, f.c); }
  g.globalAlpha = 1;
}
function bucle(ahora) {
  if (!P) return; cuadro = requestAnimationFrame(bucle);
  if (modo === 'cliente') yoId = red.id;
  const dt = Math.min(.1, Math.max(0, (ahora - antes) / 1000)), yo = P.tanques[yoId], ent = modo === 'host' ? red.entradas : {}; antes = ahora; resto += dt;
  while (resto >= 1 / 60) { if (yo) ent[yoId] = entrada(yo, 1 / 60); P.paso(1 / 60, ent); resto -= 1 / 60; for (const t of P.tanques) t.rueda = (t.rueda || 0) + Math.hypot(t.vx, t.vy) / 60; }
  if (modo === 'cliente' && yo && ent[yoId]) red.envia(ent[yoId]);
  const nuevos = P.sucesos.splice(0); if (modo === 'host') red.emite(P, nuevos); sucesos(nuevos); marcador();
  if (modo === 'cliente' && performance.now() - red.visto > 2500 && !P.ganador) avisa('Sin señal', 'Esperando al anfitrión…', .5);
  for (const f of fx) { f.t -= dt; if (f.vx !== undefined) { f.x += f.vx * dt; f.y += f.vy * dt; } } fx = fx.filter(f => f.t > 0);
  if (avisoT > 0 && (avisoT -= dt) <= 0) $('aviso').style.opacity = 0;
  if (P.ganador && !finT) { finT = 1.1; suelta(); }
  if (finT > 0 && (finT -= dt) <= 0) { finT = -1; resultados(); }
  dibuja(dt);
}
T.actual = () => P; T.red = () => red;
coloca(); ver('inicio'); document.fonts?.ready.then(coloca);
if (enlace) { $('clave').value = enlace[1].toUpperCase(); ver('unirse'); }
}
