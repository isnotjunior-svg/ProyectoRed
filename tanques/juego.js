// Interfaz: pantallas, ruleta, controles y bucle de dibujo.
{
const T = globalThis.TANQUES, { AN, AL, REGLAS: G, ARMAS, MAPAS, COLORES, ESTILOS, MEJORAS, PERM, COMUN, CAJAS, limpia, sonido } = T;
const $ = id => document.getElementById(id), TAU = Math.PI * 2, app = $('app');
const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches, tactil = matchMedia('(pointer:coarse)').matches;
const guarda = (k, v) => { try { localStorage.setItem('tanques-' + k, v); } catch {} }, lee = k => { try { return localStorage.getItem('tanques-' + k); } catch { return null; } };
const nodo = (tag, txt, cls) => { const e = document.createElement(tag); if (txt !== undefined) e.textContent = txt; if (cls) e.className = cls; return e; };

// ---------- Horizontal forzado ----------
let W = 0, H = 0, girado = false, dpr = 1, esc = 1;
function coloca() {
  if (document.activeElement?.tagName === 'INPUT' && tactil && W) return; // el teclado encoge la ventana: no girar
  const w = innerWidth, h = innerHeight; girado = h > w; W = Math.max(w, h); H = Math.min(w, h);
  app.style.width = W + 'px'; app.style.height = H + 'px'; app.style.transform = girado ? `translateX(${w}px) rotate(90deg)` : 'none';
  dpr = Math.min(2, devicePixelRatio || 1);
  c.width = W * dpr; c.height = H * dpr; esc = Math.sqrt(W * H) / 880; // misma superficie visible en todas las pantallas
}
const local = e => girado ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];
function pantallaCompleta() { if (!tactil || document.fullscreenElement) return; try { document.documentElement.requestFullscreen?.()?.then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } catch {} }
addEventListener('resize', () => coloca()); addEventListener('focusout', () => setTimeout(coloca, 250));

const PANT = ['inicio', 'ajustes', 'unirse', 'sala', 'ruleta', 'juego'];
function ver(id) { document.activeElement?.blur?.(); for (const p of PANT) $(p).hidden = p !== id; sonido.enJuego(id === 'juego'); }

// ---------- Estado ----------
const elige = { nivel: lee('nivel') || 'normal', modo: lee('modo') || 'mejoras' }; let red = null, modo = 'solo', P = null, yoId = 0, ultimoMapa = -1, conBots = true, turno = 0;
const c = $('lienzo'), g = c.getContext('2d');
$('nombre').value = $('nombre2').value = lee('nombre') || '';
for (const [a, b] of [['nombre', 'nombre2'], ['nombre2', 'nombre']]) $(a).addEventListener('input', () => { $(b).value = $(a).value; });
const miNombre = () => { const n = limpia($('nombre').value) || 'Jugador'; guarda('nombre', n === 'Jugador' ? '' : n); return n; };
const TXT_MODO = { mejoras: 'Rompe cajas amarillas y mejora tu tanque.', azar: 'Tu arma cambia con cada baja y cada muerte.' };
function marca() { for (const k of document.querySelectorAll('[data-seg]')) for (const b of k.children) b.setAttribute('aria-pressed', b.dataset.v === elige[k.dataset.seg]); $('t-modo').textContent = TXT_MODO[elige.modo]; }
for (const k of document.querySelectorAll('[data-seg]')) k.addEventListener('click', e => { const v = e.target.dataset.v; if (!v) return; elige[k.dataset.seg] = v; guarda(k.dataset.seg, v); marca(); }); marca();
app.addEventListener('click', e => { if (e.target.closest('button')) sonido.efecto('clic'); });
const ALTAVOZ = '<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z"/>', dibujaSonido = () => { const e = sonido.estado; $('b-musica').textContent = 'Música: ' + (e.musica ? 'sí' : 'no'); $('b-efectos').textContent = 'Efectos: ' + (e.efectos ? 'sí' : 'no'); $('b-son').innerHTML = ALTAVOZ + (e.musica || e.efectos ? '<path d="M15.5 9.5a4 4 0 0 1 0 5M18 7a8 8 0 0 1 0 10"/>' : '<path d="M16 10l5 5M21 10l-5 5"/>') + '</svg>'; };
$('b-musica').addEventListener('click', () => { sonido.pon('musica', !sonido.estado.musica); dibujaSonido(); }); $('b-efectos').addEventListener('click', () => { sonido.pon('efectos', !sonido.estado.efectos); dibujaSonido(); });
$('b-son').addEventListener('click', () => { const v = !(sonido.estado.musica || sonido.estado.efectos); sonido.pon('musica', v); sonido.pon('efectos', v); dibujaSonido(); }); dibujaSonido();
$('ir-ajustes').addEventListener('click', () => ver('ajustes')); $('cerrar-ajustes').addEventListener('click', () => { miNombre(); ver('inicio'); });

// ---------- Salas ----------
const AVISOS = { lleno: 'La sala está llena (6 jugadores).', 'peer-unavailable': 'No encuentro la sala. Revisa el código, que tu amigo tenga el juego en pantalla y que los dos tengáis la misma versión.', 'sin-ruta': 'La conexión directa entre los móviles no sale. Pruebo por el servidor intermedio.' };
const enClaude = () => !!window.claude;
const textoError = e => (AVISOS[e.message] && !enClaude() ? AVISOS[e.message] : '') || (enClaude() ? 'Dentro de Claude no se permiten conexiones P2P. Funcionará en la versión de GitHub Pages.' : 'No hay conexión con el servicio de salas. Inténtalo de nuevo. (' + e.message + ')');
function fallo(id, txt) { $(id).textContent = txt; $(id).hidden = !txt; }
let intento = null; // invitado que aun esta conectando
function deja(txt = '') { turno++; intento?.cierra(); intento = null; cancelAnimationFrame(cuadro); red?.cierra(); red = null; P = null; modo = 'solo'; ocupado(false); ver('inicio'); demo(); fallo('error', txt); if (location.hash) history.replaceState(null, '', location.pathname + location.search); }
function ocupado(si) { for (const b of ['solo', 'crear', 'ir-unirse', 'entrar']) $(b).disabled = si; $('crear').textContent = si ? 'Conectando…' : 'Crear sala'; $('entrar').textContent = si ? 'Conectando…' : 'Entrar'; }
function verSala() { $('codigo').textContent = red.codigo; const h = modo === 'host'; $('de-host').hidden = !h; $('espera').textContent = h ? 'No salgas del juego: la sala vive en tu móvil.' : 'El anfitrión girará la ruleta cuando estéis todos. Conexión: ' + (red.via === 'rele' ? 'por servidor.' : 'directa.'); ver('sala'); despierto(); }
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
document.addEventListener('visibilitychange', () => { if (document.hidden) return; red?.vuelve(); if (red || (P && !P.demo)) despierto(); });
addEventListener('pageshow', e => { if (e.persisted) red?.vuelve(); });
// En iOS salir a otra app no dispara pagehide; cerrar o recargar, si
addEventListener('pagehide', e => { if (!e.persisted) red?.cierra(); });
setInterval(() => { if (modo === 'cliente') red?.late(); }, 1000);
const enlace = /^#sala-([a-z]{4})$/i.exec(location.hash);

// ---------- Version ----------
// La version sale del ?v= de los scripts; version.json dice cual es la ultima subida
const { VERSION } = T;
$('version').textContent = 'Versión ' + VERSION;
async function compruebaVersion() {
  if (enClaude() || VERSION === 'local') return;
  try { const v = String((await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json()).version);
    if (v !== VERSION && /^[\d.]+$/.test(v)) { const b = $('version'); b.textContent = `Versión ${VERSION} · Actualizar a ${v}`; b.disabled = false; b.onclick = () => location.replace(location.pathname + '?v=' + v + location.hash); } } catch {}
}
compruebaVersion(); document.addEventListener('visibilitychange', () => { if (!document.hidden && !red && P?.demo) compruebaVersion(); });

// ---------- Ruleta ----------
const minis = MAPAS.map(m => { const k = document.createElement('canvas'); T.plano(k, m, 680); return k; });
const GAJOS = [...MAPAS, ...MAPAS]; // cada mapa sale dos veces en la rueda
function sortea() { let i; do i = Math.random() * MAPAS.length | 0; while (i === ultimoMapa); return i; }
function ronda() { pantallaCompleta(); const i = sortea(); if (modo === 'host') red.ruleta(i); gira(i); }
$('solo').addEventListener('click', () => { fallo('error', ''); modo = 'solo'; ronda(); }); $('girar').addEventListener('click', ronda); $('otra').addEventListener('click', ronda);
function gira(i) {
  ultimoMapa = i; P = null; cancelAnimationFrame(cuadro); ver('ruleta'); i += Math.random() < .5 ? 0 : MAPAS.length; const t = ++turno, k = $('rueda'), q = k.getContext('2d'), seg = TAU / GAJOS.length;
  const fin = TAU * 5 - (i + .25 + Math.random() * .5) * seg, dur = quieto ? 400 : 3800, ini = performance.now(); let visto = -1;
  const rueda = ang => {
    const n = k.clientWidth * dpr, R = n / 2; if (k.width !== n) k.width = k.height = n; q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, n, n); q.translate(R, R); q.scale(R / 200, R / 200);
    T.disco(q, 0, 5, 192, 'rgba(120,70,20,.3)'); T.disco(q, 0, 0, 192, '#2a1d3a');
    q.save(); q.rotate(ang - Math.PI / 2);
    GAJOS.forEach((m, j) => { q.save(); q.rotate(j * seg); q.beginPath(); q.moveTo(0, 0); q.arc(0, 0, 182, 0, seg); q.closePath(); q.fillStyle = m.color; q.fill(); q.lineWidth = 5; q.strokeStyle = '#2a1d3a'; q.stroke();
      q.rotate(seg / 2); q.fillStyle = '#2a1d3a'; q.font = '19px "Lilita One",sans-serif'; q.textAlign = 'right'; q.textBaseline = 'middle'; const p = m.nombre.split(' de '); if (p[1]) { q.fillText(p[0] + ' de', 150, -11); q.fillText(p[1], 150, 11); } else q.fillText(m.nombre, 150, 0); q.restore(); });
    q.restore(); T.disco(q, 0, 0, 30, '#2a1d3a'); T.disco(q, 0, 0, 20, '#fff');
    q.fillStyle = '#ff4d4d'; q.strokeStyle = '#2a1d3a'; q.lineWidth = 6; q.lineJoin = 'round'; q.beginPath(); q.moveTo(-17, -195); q.lineTo(17, -195); q.lineTo(0, -156); q.closePath(); q.stroke(); q.fill();
  };
  const paso = ahora => {
    if (t !== turno) return; const u = Math.min(1, Math.max(0, (ahora - ini) / dur)), ang = fin * (1 - (1 - u) ** 3.2); rueda(ang);
    const j = Math.floor((((-ang) % TAU + TAU) % TAU) / seg) % GAJOS.length;
    if (j !== visto) { visto = j; sonido.efecto('tic'); $('r-nombre').textContent = GAJOS[j].nombre; const s = $('mini'); s.width = 680; s.height = 400; s.getContext('2d').drawImage(minis[j % MAPAS.length], 0, 0); $('ruleta').style.background = GAJOS[j].color; }
    if (u < 1) return requestAnimationFrame(paso);
    if (modo !== 'cliente') setTimeout(() => { if (t !== turno) return;
      const jug = [{ nombre: miNombre(), bot: false }, ...T.NOMBRES.slice(0, G.total - 1).map(nombre => ({ nombre, bot: true }))];
      const id = GAJOS[i].id; empieza(modo === 'host' ? red.empieza(id, elige.nivel, conBots, elige.modo) : new T.Partida(id, elige.nivel, jug, elige.modo), 0); }, 1300);
  };
  requestAnimationFrame(paso);
}

// ---------- Partida ----------
let cam = { x: 0, y: 0 }, muerte = null, tiro = 0, retAntes = 0, fx = [], antes = 0, resto = 0, temblor = 0, cartaT = 0, cuadro = 0, finT = 0;
// Batalla de bots de fondo en el menu. No es una partida: ni red, ni marcador, ni controles
function demo() {
  P = new T.Partida(MAPAS[Math.random() * MAPAS.length | 0].id, 'normal'); P.demo = true; P.t = 0; P.proxEntrega = 4; for (const t of P.tanques) for (let i = 0; i < 4; i++) t.mej[Math.random() * PERM | 0] = 1;
  yoId = -1; fx = []; muerte = null; resto = 0; finT = 0; sigue = null; cam = { x: AN / 2, y: AL / 2, corte: true }; antes = performance.now(); cancelAnimationFrame(cuadro); cuadro = requestAnimationFrame(bucle);
}
let sigue = null, sigueT = 0, numMinas = 0, cuentaN = 9; const retPrev = new Map();
function empieza(p, id) {
  despierto();
  turno++; P = p; yoId = id; numMinas = 0; fx = []; resto = 0; finT = 0; temblor = 0; muerte = null; mio = ''; firma = ''; antes = performance.now(); $('fin').hidden = $('muerte').hidden = true; $('carta').style.opacity = 0; ver('juego'); suelta(); coloca(); cuentaN = 9; retPrev.clear(); marcador();
  cam = { x: AN / 2, y: AL / 2, corte: true }; presentado = false;
  cancelAnimationFrame(cuadro); cuadro = requestAnimationFrame(bucle);
}
$('salir').addEventListener('click', () => deja()); $('menu').addEventListener('click', () => deja());
// Tarjeta con el dibujo del tanque: presentacion y cambio de arma
let mio = '', firma = '', presentado = false;
function carta(t, titulo, sub, s = 2) { const e = $('carta'); T.retrato(e.querySelector('canvas'), t.id, t.arma, t.mej); e.querySelector('b').textContent = titulo; e.querySelector('small').textContent = sub; e.style.opacity = 1; cartaT = s; }
const orden = () => [...P.tanques].sort((a, b) => b.puntos - a.puntos);
function marcador() {
  const yo = P.tanques[yoId], f = P.tanques.map(t => t.puntos + t.nombre).join() + yoId;
  if (f !== firma) { firma = f;
    const o = orden(), l = o.slice(0, 3); if (yo && !l.includes(yo)) l.push(yo); // los tres primeros y tu
    $('marcador').replaceChildren(...l.map(t => { const s = nodo('span', undefined, t === yo ? 'yo' : ''), i = nodo('i'); i.style.background = COLORES[t.id]; s.append(i, `${o.indexOf(t) + 1}.º ` + (t === yo ? `Tú ${t.puntos}/${G.meta}` : `${t.nombre.slice(0, 9)} ${t.puntos}`)); return s; })); }
  const mina = !!yo && yo.vida > 0 && yo.mej[4] > 0 && !P.ganador; $('b-mina').hidden = !mina; if (mina) { const n = Math.floor(yo.carga); $('b-mina').lastChild.textContent = n; $('b-mina').classList.toggle('sin', n < 1); }
  $('mia').hidden = !yo || yo.vida <= 0 || !!P.ganador; if (!yo || $('mia').hidden) return;
  const cl = yo.arma + '-' + yoId + yo.mej.join(''); if (mio !== cl) { mio = cl; const w = ARMAS[yo.arma]; $('mia').style.setProperty('--mio', COLORES[yoId]); T.retrato($('mia').querySelector('canvas'), yoId, yo.arma, yo.mej); $('m-arma').textContent = w.nombre; $('m-pista').textContent = w.pista; }
  if (yo.ret > retAntes + .3) tiro = performance.now(); retAntes = yo.ret;
  $('carga').firstChild.style.transform = `scaleX(${Math.min(1, (performance.now() - tiro) / 1000 / (ARMAS[yo.arma].cad * (1 - .15 * yo.mej[0]) * (yo.tmp[2] > 0 ? .5 : 1)))})`;
}
// Camara de muerte: quien, con que, cuanto pierdes y con que vuelves
function mueres(s) {
  const yo = P.tanques[yoId], au = P.tanques[s.autor], w = ARMAS[yo.arma]; muerte = { x: s.x, y: s.y, autor: au, t: 0 }; $('carta').style.opacity = 0; $('muerte').hidden = false;
  const arma = ARMAS.findIndex(a => a.nombre === s.con), con = arma >= 0 ? `Con ${s.con}. ` : au ? `Con ${s.con}. ` : ''; $('mu-asesino').hidden = !au;
  if (au) T.retrato($('mu-asesino'), au.id, arma >= 0 ? arma : au.arma, au.mej); $('mu-quien').textContent = au ? 'Te ha eliminado ' + au.nombre : 'Te ha eliminado ' + s.con; $('mu-como').textContent = con + (s.pierde ? `Pierdes ${s.pierde} ${s.pierde === 1 ? 'punto' : 'puntos'}.` : 'No pierdes puntos: estabas a cero.');
  T.retrato($('mu-nueva'), yo.id, yo.arma, yo.mej); const azar = P.modo === 'azar'; $('mu-tit').textContent = azar ? 'Vuelves con' : 'Vuelves así'; const n = yo.mej.reduce((a, b) => a + b, 0);
  $('mu-arma').textContent = azar ? w.nombre : s.suelta >= 0 ? 'Sueltas: ' + MEJORAS[s.suelta].nombre : 'Tanque común'; $('mu-pista').textContent = azar ? w.pista : s.suelta >= 0 ? `Recupérala donde caíste. Conservas ${n}.` : 'Rompe cajas amarillas para mejorar.';
}

// ---------- Controles ----------
const palos = { izq: null, der: null }, teclas = new Set(), raton = { activo: false, x: 0, y: 0, pulsa: false }, RAD = 46;
function suelta() { palos.izq = palos.der = null; teclas.clear(); raton.pulsa = false; }
c.addEventListener('pointerdown', e => { e.preventDefault(); if (!P || P.demo) return; if (e.button === 2) { numMinas++; return; } const [x, y] = local(e);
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
T.icono((k => { k.width = k.height = 88; return k.getContext('2d'); })($('b-mina').firstChild), 4, 44, 44, 40);
$('b-mina').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); numMinas++; });
addEventListener('keydown', e => { if (P && !P.demo && e.code === 'KeyE' && !e.repeat) numMinas++; if (P && !P.demo && !P.ganador && JUEGO.includes(e.code)) { e.preventDefault(); teclas.add(e.code); } });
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
  } else if (raton.activo && !palos.izq) { a = Math.atan2((raton.y - H / 2) / esc + cam.y - yo.y, (raton.x - W / 2) / esc + cam.x - yo.x); fuego = raton.pulsa || teclas.has('Space'); }
  else { if (l > .2) a = yo.a + T.dif(yo.a, Math.atan2(my, mx)) * Math.min(1, dt * 7); fuego = teclas.has('Space'); }
  return { mx, my, a, fuego, mina: numMinas };
}

// ---------- Efectos y sucesos ----------
function sucesos(lista) {
  const yo = P.tanques[yoId];
  for (const s of lista) {
    if (s.tipo === 'chispa') for (let i = 0; i < 4; i++) fx.push({ t: .25, d: .25, x: s.x, y: s.y, vx: (Math.random() - .5) * 300, vy: (Math.random() - .5) * 300, r: 6, c: s.c });
    if (['boom', 'anula', 'toc', 'rota', 'chispa', 'mina'].includes(s.tipo) && !P.demo) sonido.efecto(s.tipo, s.x, s.y, cam);
    if (s.tipo === 'anula') { fx.push({ t: .22, d: .22, estrella: true, x: s.x, y: s.y }); }
    if (s.tipo === 'toc') { const k = P.cajas.find(k => k.vida > 0 && Math.abs(k.x - s.x) < 62 && Math.abs(k.y - s.y) < 62); if (k) k.tiembla = 1; }
    if (s.tipo === 'rota') for (let i = 0; i < 12; i++) { const a = i * TAU / 12, q = 80 + Math.random() * 220; fx.push({ t: .5, d: .5, x: s.x, y: s.y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, r: 6 + Math.random() * 8, c: ['#a87045', '#ffc21f', '#ffc21f', '#e23b3b'][s.c] }); }
    if (s.tipo === 'toma') { fx.push({ t: .5, d: .5, aro: true, x: s.x, y: s.y }); const t = P.tanques[s.t], M = MEJORAS[s.m]; if (t === yo && t) { sonido.efecto(M.id === 'vida' ? 'vida' : 'toma'); cartaMejora(s.m, yo); } }
    if (s.tipo === 'entrega' && !P.demo) { sonido.efecto('entrega'); if (yo && !muerte) cartaAviso(CAJAS_ICONO, 'Entrega aérea', 'Caja grande con tres mejoras: mira el minimapa.'); }
    if (s.tipo === 'erupcion' && !P.demo) { sonido.efecto('erupcion'); if (Math.hypot(s.x - cam.x, s.y - cam.y) < 900) temblor = 10; }
    if (s.tipo === 'laser' && !P.demo) sonido.disparo('laser', s.x, s.y, cam);
    if (s.tipo === 'boom') { fx.push({ t: .35, d: .35, x: s.x, y: s.y, boom: s.r }); if (!P.demo && Math.hypot(s.x - cam.x, s.y - cam.y) < 550) temblor = Math.max(temblor, 5); }
    if (s.tipo === 'laser') fx.push({ ...s, t: .2, d: .2 });
    if (s.tipo === 'baja') { const v = P.tanques[s.v], au = P.tanques[s.autor]; if (!v) continue;
      for (let i = 0; i < 16; i++) { const a = i * TAU / 16, q = 120 + Math.random() * 260; fx.push({ t: .7, d: .7, x: s.x, y: s.y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, r: 7 + Math.random() * 9, c: i % 3 ? COLORES[v.id] : '#fff' }); }
      if (yo && au === yo && !P.ganador) { sonido.efecto('baja'); if (yo.vida > 0) carta(yo, `+${s.gana} · Has eliminado a ${v.nombre}`, (s.jefe ? '¡Era el líder! Botín extra. ' : '') + (P.modo === 'azar' ? `Nueva arma: ${ARMAS[yo.arma].nombre}. ${ARMAS[yo.arma].pista}.` : s.suelta >= 0 ? `Ha soltado: ${MEJORAS[s.suelta].nombre}.` : `Llevas ${yo.puntos} de ${G.meta}.`), 2.4); temblor = 5; }
      if (yo && v === yo && !P.ganador) { sonido.efecto('muerte'); mueres(s); temblor = 9; }
    }
  }
}
const CAJAS_ICONO = 'caja';
function lienzoCarta() { const k = $('carta').querySelector('canvas'); k.width = 172; k.height = 108; return k.getContext('2d'); }
function cartaMejora(m, t) { const M = MEJORAS[m], n = m < PERM ? t.mej[m] : 0; carta(t, M.nombre + (M.max > 1 ? ` ${n}/${M.max}` : M.dur ? ` ${M.dur} s` : ''), M.id === 'especial' ? `${ARMAS[t.arma].nombre}: ${ARMAS[t.arma].pista}` : M.id === 'minas' && !tactil ? 'Tecla E o clic derecho' : M.pista, 1.8); T.icono(lienzoCarta(), m, 86, 54, 42); }
function cartaAviso(que, titulo, sub) { carta(P.tanques[yoId], titulo, sub, 2.6); const q = lienzoCarta(); q.translate(86, 52); T.caja(q, { x: 0, y: 0, tipo: 2, vida: CAJAS[2].vida }); }
// Los disparos se deducen del retroceso, asi suenan igual en el anfitrion y en los invitados
function oyeDisparos() { for (const t of P.tanques) { const a = retPrev.get(t.id) || 0; if (t.ret > a + .25 && t.vida > 0) sonido.disparo(ARMAS[t.arma].id, t.x, t.y, cam); retPrev.set(t.id, t.ret); } const yo = P.tanques[yoId]; if (yo) { if (yo.golpe > .85 && !(yo.g0 > .85)) sonido.efecto('golpe'); yo.g0 = yo.golpe; } }
function resultados() {
  const yo = P.tanques[yoId], gana = P.ganador === yo, o = orden(); $('fin').className = gana ? '' : 'pierde'; $('muerte').hidden = true; $('carta').style.opacity = 0;
  $('titulo').textContent = gana ? 'Victoria' : yo ? 'Derrota' : 'Fin'; $('fin').hidden = false; sonido.efecto(gana ? 'victoria' : 'derrota'); T.retrato($('f-tanque'), P.ganador.id, P.ganador.arma, P.ganador.mej);
  $('f-quien').textContent = gana ? '¡Has llegado a 30 puntos!' : `Gana ${P.ganador.nombre}.` + (yo ? ` Has quedado ${o.indexOf(yo) + 1}.º con ${yo.puntos} ${yo.puntos === 1 ? 'punto' : 'puntos'}.` : '');
  $('tabla').replaceChildren(...o.map(t => { const r = nodo('tr', undefined, t === yo ? 'yo' : ''), n = nodo('td'), i = nodo('i'); i.style.background = COLORES[t.id]; n.append(i, t === yo ? t.nombre + ' (tú)' : t.nombre); r.append(n, ...[t.bajas, t.muertes, t.puntos].map(v => nodo('td', v))); return r; }));
  $('otra').hidden = modo === 'cliente'; $('fin-espera').hidden = modo !== 'cliente';
}

// ---------- Dibujo ----------
function barraVida(t, propio) { const w = propio ? 64 : 54, max = P.vidaMax(t); g.fillStyle = 'rgba(29,20,48,.8)'; g.fillRect(t.x - w / 2, t.y - 55, w, 11); g.fillStyle = propio ? '#fff' : COLORES[t.id]; g.fillRect(t.x - w / 2 + 2.5, t.y - 52.5, (w - 5) * Math.min(1, t.vida / max), 6); if (t.burbuja > 0) { g.fillStyle = '#4cc4ff'; g.fillRect(t.x - w / 2 + 2.5, t.y - 45.5, (w - 5) * t.burbuja / 90, 3); } }
// Siempre centrada en el tanque, tambien en los bordes del mapa, para que nunca quede bajo los dedos
function mueveCamara(dt) {
  if (P.demo) { // sigue a un tanque, dejandolo a la derecha del panel del menu
    if (!sigue || (sigueT -= dt) <= 0 || sigue.vida <= 0) { sigue = P.tanques.filter(t => t.vida > 0).sort((a, b) => Math.hypot(a.x - cam.x, a.y - cam.y) - Math.hypot(b.x - cam.x, b.y - cam.y))[Math.random() * 3 | 0] || P.tanques[0]; sigueT = 9; }
    const q = cam.corte ? 1 : 1 - Math.exp(-dt * 1.1); cam.corte = false; cam.x += (sigue.x - W * .2 / esc - cam.x) * q; cam.y += (sigue.y - cam.y) * q; return; }
  const yo = P.tanques[yoId]; let x, y, k = 5;
  if (P.ganador) { x = P.ganador.x; y = P.ganador.y; k = 4; }
  else if (muerte) { muerte.t += dt; const a = muerte.autor; if (muerte.t < .45 || !a) { x = muerte.x; y = muerte.y; } else { x = a.x; y = a.y; k = 6; } if (yo && yo.vida > 0) { muerte = null; $('muerte').hidden = true; cam.corte = true; } }
  if (!P.ganador && !muerte) { const o = yo || P.tanques[0]; x = o.x + Math.cos(o.a) * 45 + o.vx * .12; y = o.y + Math.sin(o.a) * 30 + o.vy * .1; }
  if (cam.corte && (modo !== 'cliente' || P.real)) { cam.x = x; cam.y = y; cam.corte = false; if (yo) fx.push({ t: .7, d: .7, aro: true, x: yo.x, y: yo.y }); }
  const q = 1 - Math.exp(-dt * k); cam.x += (x - cam.x) * q; cam.y += (y - cam.y) * q; // suave, igual a cualquier fps
}
function minimapa() {
  const w = Math.min(160, W * .18), h = w * AL / AN, x = W - w - Math.max(10, W * .02), y = 43, e = w / AN; g.globalAlpha = .82; g.fillStyle = '#1d1430'; g.beginPath(); g.roundRect(x - 3, y - 3, w + 6, h + 6, 6); g.fill(); g.drawImage(minis[MAPAS.indexOf(P.mapa)], x, y, w, h); g.globalAlpha = 1;
  const yo = P.tanques[yoId]; for (const k of P.cajas) if (k.tipo === 2 && k.vida > 0) { const q = 6 + Math.sin(performance.now() / 200) * 1.5; g.fillStyle = '#1d1430'; g.fillRect(x + k.x * e - q, y + k.y * e - q, q * 2, q * 2); g.fillStyle = '#ffd23f'; g.fillRect(x + k.x * e - q + 2, y + k.y * e - q + 2, q * 2 - 4, q * 2 - 4); }
  for (const t of P.tanques) if (t.vida > 0 && t !== yo && !(yo && P.oculto(yo, t))) { T.disco(g, x + t.x * e, y + t.y * e, 4.5, '#1d1430'); T.disco(g, x + t.x * e, y + t.y * e, 3.2, COLORES[t.id]); }
  if (yo && yo.vida > 0) { T.disco(g, x + yo.x * e, y + yo.y * e, 6.5, '#1d1430'); T.disco(g, x + yo.x * e, y + yo.y * e, 5, '#fff'); T.disco(g, x + yo.x * e, y + yo.y * e, 3, COLORES[yo.id]); }
}
function dibuja(dt) {
  const yo = P.tanques[yoId], m = P.mapa, E = ESTILOS[m.estilo], vivo = yo && yo.vida > 0; mueveCamara(dt);
  temblor = quieto ? 0 : Math.max(0, temblor - dt * 30); const tx = (Math.random() - .5) * temblor, ty = (Math.random() - .5) * temblor;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = E.fuera; g.fillRect(0, 0, c.width, c.height);
  const e = esc * dpr, mw = W / 2 / esc + 30, mh = H / 2 / esc + 30, v = [cam.x - mw, cam.y - mh, cam.x + mw, cam.y + mh], cerca = t => t.x > v[0] - 60 && t.x < v[2] + 60 && t.y > v[1] - 60 && t.y < v[3] + 60;
  g.setTransform(e, 0, 0, e, c.width / 2 - cam.x * e + tx * dpr, c.height / 2 - cam.y * e + ty * dpr);
  T.exterior(g, m, v); g.fillStyle = E.trazo ? '#2a1d3a' : '#c9965c'; g.beginPath(); g.roundRect(-14, -14, AN + 28, AL + 28, 20); g.fill();
  T.suelo(g, m, v);
  g.save(); g.beginPath(); g.rect(0, 0, AN, AL); g.clip();
  for (const x of P.minas) if (cerca(x)) T.mina(g, x, P.t);
  for (const k of P.cajas) if (k.vida > 0 && cerca(k)) T.caja(g, k);
  for (const o of P.objetos) if (cerca(o)) T.objeto(g, o);
  if (vivo) { g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(yo.x, yo.y, 42, 0, TAU); g.stroke(); g.strokeStyle = COLORES[yo.id]; g.lineWidth = 4; g.stroke(); }
  const vistos = P.tanques.filter(t => t.vida > 0 && cerca(t) && (t === yo || !yo || muerte || P.ganador || !P.oculto(yo, t)));
  for (const t of vistos) T.tanque(g, t, E.trazo);
  if (muerte && muerte.autor?.vida > 0) { const a = muerte.autor, r = 48 + Math.sin(P.t * 8) * 4; g.strokeStyle = '#ff4d4d'; g.lineWidth = 7; g.beginPath(); g.arc(a.x, a.y, r, 0, TAU); g.stroke(); }
  if (muerte) { g.strokeStyle = '#ff4d4d'; g.lineWidth = 9; g.lineCap = 'round'; const { x, y } = muerte; g.beginPath(); g.moveTo(x - 20, y - 20); g.lineTo(x + 20, y + 20); g.moveTo(x + 20, y - 20); g.lineTo(x - 20, y + 20); g.stroke(); }
  for (const b of P.balas) if (cerca(b)) T.bala(g, b, E.trazo);
  T.muros(g, m, v); T.matas(g, m, vivo ? yo : null, v); for (const q of P.rocas) T.roca(g, q); efectos(); g.restore();
  // Nombres y vida por encima de todo; el propio se marca con una flecha
  g.textAlign = 'center'; g.font = '800 19px Nunito,sans-serif'; g.lineJoin = 'round';
  const jefe = P.lider();
  for (const t of vistos) { barraVida(t, t === yo); if (P.demo) continue; if (t === jefe) T.corona(g, t.x, t.y - (t === yo ? 106 : 92)); if (t === yo) { const y = t.y - 74 + (quieto ? 0 : Math.sin(performance.now() / 180) * 4); g.fillStyle = '#fff'; g.strokeStyle = '#1d1430'; g.lineWidth = 6; g.beginPath(); g.moveTo(t.x - 14, y - 14); g.lineTo(t.x + 14, y - 14); g.lineTo(t.x, y + 4); g.closePath(); g.stroke(); g.fill(); }
    else { g.strokeStyle = '#1d1430'; g.lineWidth = 5; g.fillStyle = '#fff'; g.strokeText(t.nombre, t.x, t.y - 63); g.fillText(t.nombre, t.x, t.y - 63); } }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (P.demo) return;
  if (vivo && !P.ganador) mejoras(yo);
  if (!muerte && !P.ganador) minimapa();
  if (tactil && !raton.activo && yo && !muerte && !P.ganador) for (const [n, x] of [['izq', 84], ['der', W - 84]]) { const p = palos[n], X = p ? p.x : x, Y = p ? p.y : H - 80;
    g.globalAlpha = p ? .55 : .35; g.lineWidth = 4; g.strokeStyle = '#fff'; g.beginPath(); g.arc(X, Y, RAD, 0, TAU); g.stroke(); T.disco(g, X + (p ? p.dx * RAD : 0), Y + (p ? p.dy * RAD : 0), 21, n === 'der' ? '#ff4d4d' : '#fff'); g.globalAlpha = 1; }
  if (P.t < 0) { g.fillStyle = '#fff'; g.strokeStyle = '#1d1430'; g.lineWidth = 10; g.font = '84px "Lilita One",sans-serif'; const n = Math.min(3, Math.ceil(-P.t)); g.strokeText(n, W / 2, H * .75); g.fillText(n, W / 2, H * .75); }
}
// Fila de mejoras sobre la ficha del arma: niveles en puntos, temporales con cuenta atras
function mejoras(t) {
  const l = [...t.mej.flatMap((n, i) => n ? [[i, n]] : []), ...t.tmp.flatMap((s, i) => s > 0 ? [[PERM + i, s]] : [])], p = 33; let x = W / 2 - (l.length - 1) * p / 2; const y = H - 98;
  g.textAlign = 'center'; g.font = '15px "Lilita One",sans-serif'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = '#1d1430'; g.fillStyle = '#fff';
  for (const [m, n] of l) { T.icono(g, m, x, y, 14); g.fillStyle = '#fff'; if (m >= PERM) { g.strokeText(Math.ceil(n), x + 11, y + 17); g.fillText(Math.ceil(n), x + 11, y + 17); } else if (MEJORAS[m].max > 1) for (let i = 0; i < n; i++) { T.disco(g, x - (n - 1) * 4 + i * 8, y + 16, 4, '#1d1430'); T.disco(g, x - (n - 1) * 4 + i * 8, y + 16, 2.7, '#fff'); } x += p; }
}
function efectos() {
  for (const f of fx) { const k = f.t / f.d; g.globalAlpha = Math.min(1, k * 1.6);
    if (f.aro) { g.strokeStyle = '#fff'; g.lineWidth = 8 * k; g.beginPath(); g.arc(f.x, f.y, 40 + (1 - k) * 130, 0, TAU); g.stroke(); }
    else if (f.estrella) { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12, q = (i % 2 ? 9 : 27) * (1.2 - k * .5); g.lineTo(f.x + Math.cos(a) * q, f.y + Math.sin(a) * q); } g.fill(); }
    else if (f.boom) { T.disco(g, f.x, f.y, f.boom * (1.1 - k * .6), '#ff8a3d'); T.disco(g, f.x, f.y, f.boom * (1 - k * .4) * k, '#fff3a8'); }
    else if (f.tipo === 'laser') { g.lineCap = 'round'; for (const [w, col] of [[20, '#ff4fd8'], [8, '#fff']]) { g.lineWidth = w * k; g.strokeStyle = col; g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(f.x2, f.y2); g.stroke(); } }
    else T.disco(g, f.x, f.y, f.r * k, f.c); }
  g.globalAlpha = 1;
}
function bucle(ahora) {
  if (!P) return; cuadro = requestAnimationFrame(bucle);
  if (modo === 'cliente' && !P.demo) yoId = red.id;
  const dt = Math.min(.1, Math.max(0, (ahora - antes) / 1000)), yo = P.tanques[yoId], real = !P.demo, ent = real && modo === 'host' ? red.entradas : {}; antes = ahora; resto += dt;
  if (P.demo && quieto) resto = 0; while (resto >= 1 / 60) { if (yo) ent[yoId] = entrada(yo, 1 / 60); P.paso(1 / 60, ent); resto -= 1 / 60; for (const t of P.tanques) t.rueda = (t.rueda || 0) + Math.hypot(t.vx, t.vy) / 60; }
  if (modo === 'cliente' && yo && ent[yoId]) red.envia(ent[yoId]);
  const nuevos = P.sucesos.splice(0); if (real && modo === 'host') red.emite(P, nuevos); sucesos(nuevos); if (real) { marcador(); oyeDisparos(); const q = Math.ceil(-P.t); if (q !== cuentaN && q <= 3 && q >= 0 && cuentaN !== 0) { cuentaN = q; sonido.efecto(q ? 'cuenta' : 'ya'); } }
  if (real && modo === 'cliente' && performance.now() - red.visto > 2500 && !P.ganador) { if (yo) carta(yo, 'Sin señal', 'Esperando al anfitrión…', .5); }
  for (const f of fx) { f.t -= dt; if (f.vx !== undefined) { f.x += f.vx * dt; f.y += f.vy * dt; } } fx = fx.filter(f => f.t > 0);
  if (real && !presentado && (modo !== 'cliente' || P.real)) { presentado = true;
    if (yo) carta(yo, 'Eres el tanque ' + T.NOMBRE_COLOR[yo.id], P.t < 0 ? `${P.modo === 'azar' ? `Empiezas con ${ARMAS[yo.arma].nombre}.` : 'Rompe cajas amarillas para mejorar.'} ${tactil ? 'Izquierda: mover. Derecha: disparar.' : 'WASD para mover, ratón para disparar.'}` : 'Has entrado en una partida en curso.', 3.4);
    else { const o = P.tanques[0]; carta(o, 'Partida en curso', 'Entras en la siguiente ronda.', 4); } }
  if (cartaT > 0 && (cartaT -= dt) <= 0) $('carta').style.opacity = 0;
  if (muerte && yo) $('mu-reloj').style.transform = `scaleX(${Math.max(0, Math.min(1, yo.espera / G.reaparecer))})`;
  if (P.ganador && !finT) { finT = 1.6; suelta(); $('muerte').hidden = true; muerte = null; }
  if (finT > 0 && (finT -= dt) <= 0) { finT = -1; if (P.demo) return demo(); resultados(); }
  dibuja(dt);
}
T.actual = () => P && !P.demo ? P : null; T.escena = () => P; T.red = () => red;
coloca(); ver('inicio'); demo();
if (enlace) { $('clave').value = enlace[1].toUpperCase(); ver('unirse'); }
}
