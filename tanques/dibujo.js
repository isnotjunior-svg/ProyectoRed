// Todo lo que se pinta en canvas: tres estilos de mundo y el tanque.
{
const { AN, AL, ARMAS, MEJORAS, CAJAS, ARBOL } = globalThis.TANQUES;
const TAU = Math.PI * 2;
const COLORES = ['#ff4d4d', '#2f8fff', '#ffc400', '#a15cff', '#ff8a1f', '#19c2a0', '#ff7ac0', '#9ad13b', '#dfe3ee', '#9c6b45'];
const ESTILOS = {
  juguetes: { suelo: '#ffe0a0', fuera: '#e8b85e', trazo: '#2a1d3a', ancho: 7, sombra: 'rgba(120,70,20,.28)', mata: '#4db866', mata2: '#74d488', bloques: ['#ef5b5b', '#3d8bfd', '#35b56a', '#8d63e8'] },
  islas:    { suelo: '#ffe3ae', fuera: '#e9c486', trazo: null, ancho: 0, sombra: 'rgba(150,95,40,.3)', mata: '#2fa866', mata2: '#53c983', agua: '#22b3c9', espuma: '#a9f0ee', bloques: ['#c9765a', '#a95d48'] },
  volcan:   { suelo: '#7fb069', fuera: '#3f6b46', trazo: '#2b2f2a', ancho: 6, sombra: 'rgba(20,40,20,.32)', mata: '#4f9150', mata2: '#6bb067', bloques: ['#8b8a86', '#a3a19b'] },
};
const ruta = (g, m, e = 0, rad = 14) => { g.beginPath(); if (m.length === 3) g.arc(m[0], m[1], m[2] + e, 0, TAU); else g.roundRect(m[0] - e, m[1] - e, m[2] + 2 * e, m[3] + 2 * e, rad + e); };
const disco = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };

const dentroDe = (x, y, v, m) => !v || (x > v[0] - m && x < v[2] + m && y > v[1] - m && y < v[3] + m);
// Relieve de placa de construccion, como patron
let placa = null;
function bultos(g) { if (!placa) { placa = document.createElement('canvas'); placa.width = placa.height = 80; const q = placa.getContext('2d'); disco(q, 42, 45, 23, 'rgba(90,50,10,.13)'); disco(q, 40, 40, 23, 'rgba(255,255,255,.3)'); } const p = g.createPattern(placa, 'repeat'); p.setTransform(new DOMMatrix().scale(.5)); return p; }
// v: rectangulo visible, opcional: se pinta solo lo que cae dentro
function suelo(g, mapa, v) {
  const E = ESTILOS[mapa.estilo], x0 = v ? Math.max(0, v[0]) : 0, y0 = v ? Math.max(0, v[1]) : 0, x1 = v ? Math.min(AN, v[2]) : AN, y1 = v ? Math.min(AL, v[3]) : AL;
  g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); g.fillStyle = E.suelo; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  for (const z of mapa.zonas) { const color = z[z.length - 1]; g.fillStyle = color; g.beginPath(); if (z.length === 4) g.arc(z[0], z[1], z[2], 0, TAU); else g.roundRect(z[0], z[1], z[2], z[3], 10); g.fill(); }
  if (mapa.estilo === 'juguetes') { g.fillStyle = bultos(g); g.fillRect(x0, y0, x1 - x0, y1 - y0); }
  if (mapa.estilo === 'islas') { g.fillStyle = 'rgba(196,134,60,.2)'; for (let i = 0; i < 130; i++) { const x = i * 379 % (AN - 80) + 40, y = i * 613 % (AL - 50) + 25; if (dentroDe(x, y, v, 50)) { g.beginPath(); g.ellipse(x, y, 40, 8, 0, 0, TAU); g.fill(); } } }
  if (mapa.estilo === 'volcan') { for (let i = 0; i < 190; i++) { const x = i * 467 % (AN - 60) + 30, y = i * 911 % (AL - 60) + 30; if (!dentroDe(x, y, v, 40)) continue;
    if (i % 4 === 0) disco(g, x, y, 7 + i % 5, 'rgba(60,70,55,.35)'); else { g.strokeStyle = 'rgba(40,90,45,.45)'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 9, y - 9); g.lineTo(x - 4, y); g.moveTo(x, y - 13); g.lineTo(x, y); g.moveTo(x + 9, y - 9); g.lineTo(x + 4, y); g.stroke(); } } }
  if (mapa.lava.length) {
    for (const [e, c] of [[16, '#4a3d38'], [4, '#c93a1d'], [-8, '#ff6a2b'], [-26, '#ffb13d']]) for (const m of mapa.lava) if (visible(m, v)) { ruta(g, m, e, 40); g.fillStyle = c; g.fill(); }
    const t = performance.now() / 900; for (const m of mapa.lava) if (visible(m, v)) for (let i = 0; i < 3; i++) { const k = (t + i * .37 + m[0]) % 1; disco(g, m[0] + Math.cos(i * 2.4 + m[1]) * m[2] * .45, m[1] + Math.sin(i * 2.4 + m[1]) * m[2] * .45, 3 + k * 11, `rgba(255,236,150,${(1 - k) * .8})`); }
  }
  if (E.agua) {
    for (const m of mapa.agua) if (visible(m, v)) { ruta(g, m, 12, 40); g.fillStyle = E.espuma; g.fill(); }
    for (const m of mapa.agua) if (visible(m, v)) { ruta(g, m, 0, 40); g.fillStyle = E.agua; g.fill(); }
    g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 5; g.lineCap = 'round';
    for (const m of mapa.agua) if (visible(m, v)) { const c = m.length === 3, w = c ? m[2] : m[2], h = c ? m[2] : m[3], X = c ? m[0] - m[2] / 2 : m[0], Y = c ? m[1] - m[2] / 2 : m[1];
      for (let x = X + 40, i = 0; x < X + w - 20; x += 95, i++) for (let y = Y + 35 + i % 2 * 28; y < Y + h - 10; y += 80) { g.beginPath(); g.arc(x, y, 14, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); } }
    for (const [x, y, w, h] of mapa.puentes) if (visible([x, y, w, h], v)) { const tumbado = w > h && h <= 110, [a, b, c, d] = tumbado ? [x + 6, y - 14, w - 12, h + 28] : [x - 14, y + 6, w + 28, h - 12], n = 5; g.fillStyle = '#b9763f'; g.fillRect(a, b, c, d); g.fillStyle = '#d99a5b';
      for (let k = 0; k < n; k++) tumbado ? g.fillRect(a, b + 2 + k * d / n, c, d / n - 4) : g.fillRect(a + 2 + k * c / n, b, c / n - 4, d); }
  }
  g.restore();
}
// Color fijo de cada bloque, para que no cambie al recortar por la camara
const visible = (m, v) => !v || (m.length === 4 ? m[0] < v[2] && m[0] + m[2] > v[0] && m[1] < v[3] && m[1] + m[3] > v[1] : m[0] - m[2] < v[2] && m[0] + m[2] > v[0] && m[1] - m[2] < v[3] && m[1] + m[2] > v[1]);
// v: rectangulo visible [x0,y0,x1,y1], opcional
function muros(g, mapa, v) {
  const E = ESTILOS[mapa.estilo], M = mapa.muros.filter(m => visible(m, v));
  g.fillStyle = E.sombra; for (const m of M) { ruta(g, m.length === 3 ? [m[0] + 9, m[1] + 13, m[2]] : [m[0] + 9, m[1] + 13, m[2], m[3]]); g.fill(); }
  if (E.trazo) { g.fillStyle = E.trazo; for (const m of M) { ruta(g, m, E.ancho); g.fill(); } }
  M.forEach(m => {
    const c = E.bloques[mapa.muros.indexOf(m) % E.bloques.length]; ruta(g, m); g.fillStyle = c; g.fill();
    g.save(); ruta(g, m); g.clip();
    if (mapa.estilo === 'juguetes') {
      const boton = (x, y, r) => { disco(g, x + 2, y + 4, r, 'rgba(0,0,0,.2)'); disco(g, x, y, r, 'rgba(255,255,255,.38)'); };
      if (m.length === 3) { g.fillStyle = 'rgba(255,255,255,.9)'; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(m[0], m[1]); g.arc(m[0], m[1], m[2], k * TAU / 3, k * TAU / 3 + TAU / 6); g.fill(); } disco(g, m[0], m[1], m[2] * .3, '#ffd23f'); }
      else { const nx = Math.max(1, Math.round(m[2] / 45)), ny = Math.max(1, Math.round(m[3] / 45)); for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) boton(m[0] + (a + .5) * m[2] / nx, m[1] + (b + .5) * m[3] / ny, 13); }
    } else if (mapa.estilo === 'islas') {
      g.fillStyle = '#e39a78';
      if (m.length === 3) { g.beginPath(); g.ellipse(m[0] - m[2] * .2, m[1] - m[2] * .28, m[2] * .68, m[2] * .55, -.4, 0, TAU); g.fill(); g.fillStyle = '#f2b896'; g.beginPath(); g.ellipse(m[0] - m[2] * .3, m[1] - m[2] * .42, m[2] * .3, m[2] * .2, -.4, 0, TAU); g.fill(); }
      else { g.beginPath(); g.roundRect(m[0], m[1], m[2], m[3] - 14, 14); g.fill(); g.fillStyle = '#f2b896'; g.fillRect(m[0] + 10, m[1] + 10, m[2] - 20, 9); }
    } else if (m.length === 3 && m[2] > 120) { // volcan
      const R = m[2]; disco(g, m[0], m[1], R, '#6a4a3e'); g.fillStyle = '#7d5a4b'; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(m[0], m[1]); g.arc(m[0], m[1], R, i * TAU / 9, i * TAU / 9 + TAU / 20); g.fill(); }
      disco(g, m[0], m[1], R * .66, '#8f6a58'); disco(g, m[0], m[1], R * .47, '#3d2a26'); disco(g, m[0], m[1], R * .4, '#e8431f'); const k = Math.sin(performance.now() / 500 + m[0]) * .04; disco(g, m[0], m[1], R * (.27 + k), '#ff9a2e'); disco(g, m[0], m[1], R * (.13 + k), '#ffe27a');
    } else if (m[2] !== ARBOL) {
      g.fillStyle = 'rgba(255,255,255,.22)'; if (m.length === 3) { g.beginPath(); g.ellipse(m[0] - m[2] * .2, m[1] - m[2] * .28, m[2] * .66, m[2] * .52, -.4, 0, TAU); g.fill(); g.beginPath(); g.ellipse(m[0] - m[2] * .3, m[1] - m[2] * .42, m[2] * .3, m[2] * .2, -.4, 0, TAU); g.fill(); }
      else { g.beginPath(); g.roundRect(m[0], m[1], m[2], m[3] - 13, 14); g.fill(); g.fillStyle = 'rgba(0,0,0,.13)'; const a = m[2] > m[3]; for (let q = 46; q < (a ? m[2] : m[3]) - 10; q += 58) a ? g.fillRect(m[0] + q, m[1], 5, m[3]) : g.fillRect(m[0], m[1] + q, m[2], 5); }
    }
    g.restore();
  });
  for (const m of M) if (m.length === 3 && m[2] === ARBOL) { const [x, y] = m; disco(g, x + 8, y + 12, 60, 'rgba(20,40,20,.25)');
    for (const [e, c] of [[6, '#23402a'], [0, '#2f7a42']]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + x; g.moveTo(x + Math.cos(a) * 34, y + Math.sin(a) * 34); g.arc(x + Math.cos(a) * 34, y + Math.sin(a) * 34, 22 + e, 0, TAU); } g.moveTo(x, y); g.arc(x, y, 38, 0, TAU); g.fill(); }
    disco(g, x - 10, y - 13, 25, '#46994f'); disco(g, x - 15, y - 20, 12, '#68b862'); }
}
// yo: tanque propio; su mata se vuelve translucida
function matas(g, mapa, yo, v) {
  const E = ESTILOS[mapa.estilo];
  for (const m of mapa.matas) {
    if (!visible([m[0], m[1], m[2] * 1.1], v)) continue;
    const dentro = yo && Math.hypot(yo.x - m[0], yo.y - m[1]) < m[2] + 10; g.globalAlpha = dentro ? .45 : .96;
    const hojas = (e, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 9; i++) { const a = i * TAU / 9, x = m[0] + Math.cos(a) * m[2] * .68, y = m[1] + Math.sin(a) * m[2] * .68; g.moveTo(x + m[2] * .36 + e, y); g.arc(x, y, m[2] * .36 + e, 0, TAU); } g.moveTo(m[0] + m[2] * .75, m[1]); g.arc(m[0], m[1], m[2] * .75, 0, TAU); g.fill(); };
    if (E.trazo) hojas(E.ancho, E.trazo);
    hojas(0, E.mata);
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 1; disco(g, m[0] + Math.cos(a) * m[2] * .42 - 5, m[1] + Math.sin(a) * m[2] * .42 - 7, m[2] * .24, E.mata2); }
  }
  g.globalAlpha = 1;
}

// Silueta de cada canon: cada arma se reconoce desde arriba. Mira hacia +x.
const CANON = {
  comun: [[10, -7, 30, 14], [36, -9, 9, 18]],
  canon: [[10, -7, 34, 14], [38, -10, 12, 20]], escopeta: [[8, -15, 30, 12], [8, 3, 30, 12], [32, -17, 9, 34]],
  metra: [[8, -11, 40, 6], [8, -3, 46, 6], [8, 5, 40, 6]], rebote: [[10, -8, 22, 16], ['o', 40, 0, 13]],
  cohete: [[-14, -13, 52, 26], [34, -16, 10, 32]], franco: [[8, -4, 62, 8], [62, -8, 10, 16]],
  laser: [[10, -6, 24, 12], [32, -13, 6, 26], [42, -9, 5, 18], ['o', 52, 0, 6]], fuego: [[8, -6, 24, 12], ['t', 30, 0, 18]],
  minas: [[-46, -13, 26, 26], ['o', -44, 0, 11]], guiado: [[-8, -21, 38, 13], [-8, 8, 38, 13], ['o', 32, -14.5, 7], ['o', 32, 14.5, 7]],
};
function tanque(g, t, trazo) {
  const w = ARMAS[t.arma], c = COLORES[t.id], T = trazo || '#33263f';
  const M = t.mej || [], piezas = [...(w.id === 'comun' && M[2] ? [[10, -17, 30, 12], [10, 5, 30, 12], [36, -19, 8, 16], [36, 3, 8, 16]] : CANON[w.id]), ...(w.id === 'comun' && M[3] ? [[-42, -6, 32, 12], [-46, -8, 8, 16]] : [])];
  g.save(); g.translate(t.x, t.y);
  g.fillStyle = 'rgba(20,10,40,.25)'; g.beginPath(); g.ellipse(5, 9, 30, 28, 0, 0, TAU); g.fill();
  g.save(); g.rotate(t.h); // orugas y casco
  const fase = ((t.rueda || 0) % 12 + 12) % 12;
  for (const y of [-27, 15]) { g.fillStyle = T; g.beginPath(); g.roundRect(-30, y, 60, 12, 5); g.fill(); g.fillStyle = 'rgba(255,255,255,.28)'; for (let x = -26; x < 24; x += 12) g.fillRect(x + fase * .8, y + 3, 4, 6); }
  g.fillStyle = T; g.beginPath(); g.roundRect(-28, -22, 56, 44, 13); g.fill();
  g.fillStyle = c; g.beginPath(); g.roundRect(-23.5, -17.5, 47, 35, 9); g.fill();
  if (M[5]) { g.fillStyle = '#c9d2e6'; for (const x of [-20, 6]) g.fillRect(x, -17.5, 14, 6), g.fillRect(x, 11.5, 14, 6); }
  g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.roundRect(-23.5, 6, 47, 11.5, 8); g.fill();
  g.restore();
  g.rotate(t.a); const k = t.ret || 0; g.translate(-k * 7, 0); g.scale(1 - k * .1, 1 + k * .1); // retroceso con aplastamiento
  const pieza = (p, e) => { g.beginPath(); if (p[0] === 'o') g.arc(p[1], p[2], p[3] + e, 0, TAU); else if (p[0] === 't') { g.moveTo(p[1] - e, -6 - e); g.lineTo(p[1] + p[3] + e, -14 - e); g.lineTo(p[1] + p[3] + e, 14 + e); g.lineTo(p[1] - e, 6 + e); } else g.roundRect(p[0] - e, p[1] - e, p[2] + 2 * e, p[3] + 2 * e, 3 + e); g.fill(); };
  g.fillStyle = T; for (const p of piezas) pieza(p, 4);
  piezas.forEach((p, i) => { g.fillStyle = p[0] === 'o' || (typeof p[0] === 'string') || p[2] < 14 && w.id !== 'escopeta' || i === piezas.length - 1 ? w.color : '#e9e4f2'; pieza(p, 0); });
  // Torreta: cupula achaflanada con escotilla
  const cupula = e => { g.beginPath(); g.moveTo(-17 - e, -9); g.lineTo(-9, -17 - e); g.lineTo(9, -17 - e); g.lineTo(18 + e, -8); g.lineTo(18 + e, 8); g.lineTo(9, 17 + e); g.lineTo(-9, 17 + e); g.lineTo(-17 - e, 9); g.closePath(); g.fill(); };
  g.fillStyle = T; cupula(4); g.fillStyle = c; cupula(0);
  g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.moveTo(-15, -8); g.lineTo(-8, -15); g.lineTo(8, -15); g.lineTo(14, -9); g.closePath(); g.fill();
  disco(g, -4, 1, 8.5, T); disco(g, -4, 1, 5, '#e9e4f2');
  if (t.golpe > 0) { g.globalAlpha = t.golpe * .75; disco(g, 0, 0, 27, '#fff'); g.globalAlpha = 1; }
  g.restore();
  if (t.burbuja > 0) { g.fillStyle = 'rgba(80,190,255,.22)'; g.strokeStyle = '#7fd6ff'; g.lineWidth = 5; g.beginPath(); g.arc(t.x, t.y, 44, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 4; g.beginPath(); g.arc(t.x, t.y, 35, 3.6, 4.5); g.stroke(); }
  if (t.tmp && (t.tmp[1] > 0 || t.tmp[2] > 0)) { g.strokeStyle = t.tmp[2] > 0 ? '#ff4fd8' : '#4df0c8'; g.lineWidth = 5; const q = performance.now() / 160; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(t.x, t.y, 37, q + i * TAU / 3, q + i * TAU / 3 + 1); g.stroke(); } }
  if (t.escudo > 0) { g.strokeStyle = '#fff'; g.lineWidth = 4; g.setLineDash([12, 8]); g.beginPath(); g.arc(t.x, t.y, 39, 0, TAU); g.stroke(); g.setLineDash([]); }
}
function bala(g, b, trazo) {
  const w = b.w, a = Math.atan2(b.vy, b.vx);
  if (w.id === 'fuego') { const k = 1 - b.queda / w.alc; g.globalAlpha = .9 - k * .6; disco(g, b.x, b.y, 9 + k * 17, k < .35 ? '#ffe15a' : k < .7 ? '#ff9f1c' : '#f2542d'); g.globalAlpha = 1; return; }
  g.save(); g.translate(b.x, b.y); g.rotate(a);
  g.globalAlpha = .4; g.fillStyle = w.color; g.beginPath(); g.moveTo(0, -w.r); g.lineTo(-Math.min(70, w.vel * .06), 0); g.lineTo(0, w.r); g.fill(); g.globalAlpha = 1;
  if (w.id === 'cohete' || w.id === 'guiado') { g.fillStyle = trazo || '#33263f'; g.beginPath(); g.roundRect(-17, -10, 34, 20, 9); g.fill(); g.fillStyle = w.color; g.beginPath(); g.roundRect(-13, -6, 26, 12, 6); g.fill(); g.fillStyle = '#fff'; g.fillRect(-4, -6, 6, 12); }
  else { disco(g, 0, 0, w.r + 3, trazo || '#33263f'); disco(g, 0, 0, w.r, w.color); }
  g.restore();
}
function mina(g, m, t) { disco(g, m.x, m.y, 19, '#2a1d3a'); disco(g, m.x, m.y, 14, '#e23b3b'); disco(g, m.x, m.y, 5, m.arma > 0 || t * 3 % 1 < .5 ? '#8c1f2b' : '#fff3a8'); }

// Icono de mejora: ficha de color con un dibujo claro. x,y es el centro y r el medio lado
function icono(g, m, x, y, r) {
  const M = MEJORAS[m]; g.save(); g.translate(x, y); g.scale(r / 20, r / 20);
  g.fillStyle = '#2a1d3a'; g.beginPath(); g.roundRect(-20, -20, 40, 40, 11); g.fill(); g.fillStyle = M.color; g.beginPath(); g.roundRect(-16.5, -16.5, 33, 33, 8); g.fill();
  g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineCap = g.lineJoin = 'round'; const L = (...p) => { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.stroke(); }, R = (...q) => g.fillRect(...q);
  ({ cadencia() { for (const q of [-9, -1, 7]) { g.beginPath(); g.roundRect(q - 2, -9, 6, 18, 3); g.fill(); } },
    dano() { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * TAU / 16, q = i % 2 ? 6 : 13; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); },
    doble() { R(-9, -11, 6, 18); R(3, -11, 6, 18); R(-10, 5, 20, 6); }, trasero() { disco(g, 0, 0, 6, '#fff'); R(-2.5, -13, 5, 26); L([-5, -9], [0, -13], [5, -9]); L([-5, 9], [0, 13], [5, 9]); },
    minas() { disco(g, 0, 0, 8, '#fff'); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .78; L([0, 0], [Math.cos(a) * 12, Math.sin(a) * 12]); } disco(g, 0, 0, 3.5, M.color); },
    blindaje() { g.beginPath(); g.moveTo(0, -12); g.lineTo(11, -7); g.quadraticCurveTo(10, 7, 0, 13); g.quadraticCurveTo(-10, 7, -11, -7); g.fill(); }, motor() { L([-8, -8], [0, 0], [-8, 8]); L([2, -8], [10, 0], [2, 8]); },
    rebote() { L([-11, -8], [-3, 8], [4, -4], [11, 6]); disco(g, 11, 6, 4, '#fff'); }, escudo() { g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.stroke(); disco(g, 0, 0, 4, '#fff'); },
    turbo() { L([-12, -6], [-2, -6]); L([-12, 0], [4, 0]); L([-12, 6], [-2, 6]); L([3, -8], [11, 0], [3, 8]); }, furia() { g.beginPath(); g.moveTo(3, -13); g.lineTo(-8, 2); g.lineTo(-1, 2); g.lineTo(-3, 13); g.lineTo(8, -3); g.lineTo(1, -3); g.fill(); },
    vida() { R(-3.5, -11, 7, 22); R(-11, -3.5, 22, 7); }, especial() { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - TAU / 4, q = i % 2 ? 5.5 : 13; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); } })[M.id](); g.restore();
}
function objeto(g, o) { const y = o.y - 5 - Math.sin(performance.now() / 260 + o.x) * 5; if (o.vida < 4 && performance.now() % 300 < 110) return; g.fillStyle = 'rgba(20,10,40,.3)'; g.beginPath(); g.ellipse(o.x, o.y + 22, 20, 7, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 4; g.beginPath(); g.arc(o.x, y, 32, 0, TAU); g.stroke(); icono(g, o.m, o.x, y, 22); }
// Las cajas se agrietan y se hunden segun la vida que les queda
function caja(g, c) {
  const K = CAJAS[c.tipo], k = c.vida / K.vida, l = K.lado / 2, T = '#2a1d3a', roto = 1 - k; g.save(); g.translate(c.x + (c.tiembla || 0) * Math.sin(performance.now() / 18) * 4, c.y); if (c.tiembla) c.tiembla = Math.max(0, c.tiembla - .08);
  g.fillStyle = 'rgba(30,15,20,.28)'; g.beginPath(); g.roundRect(-l + 7, -l + 11, l * 2, l * 2, 9); g.fill();
  if (c.tipo === 3) { disco(g, 0, 0, l, T); disco(g, 0, 0, l - 5, '#e23b3b'); g.strokeStyle = '#ff8f7d'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, l - 10, 3.4, 4.6); g.stroke(); g.fillStyle = '#ffe15a'; g.beginPath(); g.moveTo(0, -13); g.quadraticCurveTo(13, 2, 6, 10); g.quadraticCurveTo(0, 14, -6, 10); g.quadraticCurveTo(-12, 1, 0, -13); g.fill(); g.restore(); return; }
  const [luz, base, som] = c.tipo ? ['#ffe27a', '#ffc21f', '#d9930b'] : ['#c79263', '#a87045', '#7d4f2e']; g.scale(1 - roto * .07, 1 - roto * .07);
  g.fillStyle = T; g.beginPath(); g.roundRect(-l - 3, -l - 3, l * 2 + 6, l * 2 + 6, 10); g.fill(); g.fillStyle = base; g.beginPath(); g.roundRect(-l + 2, -l + 2, l * 2 - 4, l * 2 - 4, 6); g.fill();
  g.fillStyle = som; g.fillRect(-l + 2, l - 11, l * 2 - 4, 9); g.strokeStyle = som; g.lineWidth = 6; g.strokeRect(-l + 10, -l + 10, l * 2 - 20, l * 2 - 20); g.fillStyle = luz; g.fillRect(-l + 5, -l + 4, l * 2 - 10, 5);
  if (c.tipo === 0) { g.beginPath(); g.moveTo(-l + 13, l - 13); g.lineTo(l - 13, -l + 13); g.stroke(); }
  else { g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - TAU / 4, q = (i % 2 ? .2 : .44) * l * 1.1; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); if (c.tipo === 2) { g.fillStyle = '#ff5a4d'; g.fillRect(-l + 2, -6, l * .42, 12); g.fillRect(l * .58, -6, l * .42 - 2, 12); } }
  const G = [[-.9, -.2, -.35, -.05, -.15, -.5], [.15, .95, .2, .4, .55, .25], [.9, -.55, .45, -.3, .1, -.75], [-.5, .9, -.4, .35, -.8, .15]], n = roto > .75 ? 4 : roto > .5 ? 3 : roto > .25 ? 2 : roto > 0 ? 1 : 0; // grietas
  g.strokeStyle = T; g.lineWidth = 4.5; g.lineJoin = 'round'; for (let i = 0; i < n; i++) { const q = G[i]; g.beginPath(); g.moveTo(q[0] * l, q[1] * l); g.lineTo(q[2] * l, q[3] * l); g.lineTo(q[4] * l, q[5] * l); g.stroke(); }
  if (n > 2) { g.fillStyle = T; g.beginPath(); g.moveTo(l + 3, -l - 3); g.lineTo(l - 17, -l - 3); g.lineTo(l + 3, -l + 19); g.fill(); } g.restore();
}
function roca(g, r) { // sombra que avisa donde cae, y la roca bajando
  const k = Math.min(1, r.t / 1.7); g.fillStyle = 'rgba(200,40,10,.22)'; g.strokeStyle = '#ff4d2e'; g.lineWidth = 5; g.beginPath(); g.arc(r.x, r.y, r.r, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.arc(r.x, r.y, r.r * (1 - k), 0, TAU); g.stroke();
  const y = r.y - k * 620, q = 20 + k * 16; disco(g, r.x, y, q, '#3d2a26'); disco(g, r.x - 3, y - 3, q * .7, '#ff7a2e'); disco(g, r.x - 5, y - 6, q * .35, '#ffe27a'); }
function corona(g, x, y) { g.fillStyle = '#ffd23f'; g.strokeStyle = '#2a1d3a'; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); for (const [a, b] of [[-14, 8], [-17, -8], [-7, 0], [0, -13], [7, 0], [17, -8], [14, 8]]) g.lineTo(x + a, y + b); g.closePath(); g.stroke(); g.fill(); }
function plano(c, mapa, ancho) { c.width = ancho; c.height = ancho * AL / AN; const g = c.getContext('2d'); g.scale(ancho / AN, ancho / AN); suelo(g, mapa); for (const o of mapa.cajas) caja(g, { ...o, vida: CAJAS[o.tipo].vida }); muros(g, mapa); matas(g, mapa, null); }
// Lo que hay mas alla del borde, para que al llegar a una esquina no se vea un vacio
function exterior(g, mapa, v) {
  const E = ESTILOS[mapa.estilo], L = 190;
  for (let i = Math.floor(v[0] / L); i <= v[2] / L; i++) for (let j = Math.floor(v[1] / L); j <= v[3] / L; j++) {
    const h = Math.abs((i * 73856093) ^ (j * 19349663)) % 97, x = i * L + h, y = j * L + (h * 7) % 97; if (x > -60 && x < AN + 60 && y > -60 && y < AL + 60) continue;
    if (mapa.estilo === 'islas') { g.fillStyle = 'rgba(160,100,40,.2)'; g.beginPath(); g.ellipse(x, y, 50, 10, 0, 0, TAU); g.fill(); }
    else if (mapa.estilo === 'volcan') { disco(g, x, y, 46 + h % 24, '#35593b'); disco(g, x - 9, y - 12, 26, '#46734b'); }
    else { g.fillStyle = 'rgba(120,70,20,.13)'; g.beginPath(); g.roundRect(x, y, 60 + h % 40, 34, 9); g.fill(); }
  }
}
const NOMBRE_COLOR = ['rojo', 'azul', 'amarillo', 'morado', 'naranja', 'turquesa', 'rosa', 'lima', 'blanco', 'marrón'];
// Retrato de un tanque para la interfaz
function retrato(c, id, arma, mej) { const n = c.clientWidth * 2 || 160, h = c.clientHeight * 2 || 120; c.width = n; c.height = h; const g = c.getContext('2d'), e = Math.min(n / 125, h / 78); g.translate(n / 2 - (arma === 8 ? -8 : mej?.[3] ? 0 : 12) * e, h / 2); g.scale(e, e); tanque(g, { x: 0, y: 0, a: 0, h: 0, id, arma, mej }, '#2a1d3a'); }
Object.assign(globalThis.TANQUES, { exterior, retrato, NOMBRE_COLOR, COLORES, ESTILOS, suelo, icono, objeto, caja, roca, corona, muros, matas, tanque, bala, mina, plano, disco });
}
