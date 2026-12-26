// Todo lo que se pinta en canvas: tres estilos de mundo y el tanque.
{
const { AN, AL, ARMAS } = globalThis.TANQUES;
const TAU = Math.PI * 2;
const COLORES = ['#ff4d4d', '#2f8fff', '#ffc400', '#a15cff', '#ff8a1f', '#19c2a0'];
const ESTILOS = {
  juguetes: { suelo: '#ffe3a8', dibujo: '#ffd68a', fuera: '#e8b85e', trazo: '#2a1d3a', ancho: 7, sombra: 'rgba(120,70,20,.28)', mata: '#ff9ec4', mata2: '#ffb9d5', bloques: ['#ef5b5b', '#3d8bfd', '#35b56a', '#8d63e8'] },
  islas:    { suelo: '#ffe9bd', dibujo: '#f8dca2', fuera: '#22b3c9', trazo: null, ancho: 0, sombra: 'rgba(150,95,40,.3)', mata: '#2fa866', mata2: '#53c983', agua: '#22b3c9', espuma: '#a9f0ee', bloques: ['#c9765a', '#a95d48'] },
  luna:     { suelo: '#6d6aa8', dibujo: '#625f9c', fuera: '#201d42', trazo: '#201d42', ancho: 6, sombra: 'rgba(20,16,50,.4)', mata: '#c3c4ee', mata2: '#dcdcfa', agua: '#37346a', espuma: '#8d8ac6', bloques: ['#f2efff', '#f2efff'] },
};
const ruta = (g, m, e = 0, rad = 14) => { g.beginPath(); if (m.length === 3) g.arc(m[0], m[1], m[2] + e, 0, TAU); else g.roundRect(m[0] - e, m[1] - e, m[2] + 2 * e, m[3] + 2 * e, rad + e); };
const disco = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };

function suelo(g, mapa) {
  const E = ESTILOS[mapa.estilo];
  g.fillStyle = E.suelo; g.fillRect(0, 0, AN, AL); g.fillStyle = E.dibujo;
  if (mapa.estilo === 'juguetes') for (let i = 0; i < 20; i++) for (let j = 0; j < 12; j++) { if ((i + j) % 2) g.fillRect(i * 120, j * 120, 120, 120); }
  if (mapa.estilo === 'islas') for (let i = 0; i < 70; i++) { const x = i * 379 % (AN - 80) + 40, y = i * 613 % (AL - 50) + 25; g.beginPath(); g.ellipse(x, y, 34, 8, 0, 0, TAU); g.fill(); }
  if (mapa.estilo === 'luna') for (let i = 0; i < 55; i++) { g.beginPath(); g.arc(i * 467 % (AN - 60) + 30, i * 911 % (AL - 60) + 30, 14 + i * 7 % 26, 0, TAU); g.fill(); }
  if (E.agua) {
    g.save(); g.beginPath(); g.rect(0, 0, AN, AL); g.clip();
    for (const m of mapa.agua) { ruta(g, m, 12, 40); g.fillStyle = E.espuma; g.fill(); }
    for (const m of mapa.agua) { ruta(g, m, 0, 40); g.fillStyle = E.agua; g.fill(); }
    if (mapa.estilo === 'islas') {
      g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 5; g.lineCap = 'round';
      for (const m of mapa.agua) { const r = m.length === 3, x = r ? m[0] : m[0] + m[2] / 2, y = r ? m[1] : m[1] + m[3] / 2;
        for (const [a, b] of [[-14, -34], [14, 6], [-10, 44]]) { g.beginPath(); g.arc(x + a, y + b, 14, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); } }
      for (const [x, y, w, h] of mapa.puentes) { g.fillStyle = '#b9763f'; g.fillRect(x - 14, y + 6, w + 28, h - 12); g.fillStyle = '#d99a5b'; const p = (w + 28) / 5; for (let k = 0; k < 5; k++) g.fillRect(x - 12 + k * p, y + 6, p - 4, h - 12); }
    }
    g.restore();
  }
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
    } else if (m.length === 3) {
      disco(g, m[0], m[1], m[2], '#f2efff'); disco(g, m[0], m[1], m[2] * .72, '#ff7d6e'); disco(g, m[0] - m[2] * .2, m[1] - m[2] * .2, m[2] * .3, '#ffb3a6');
    } else if (m[2] > 45 && m[3] > 45) { g.fillStyle = '#4fd1e8'; g.fillRect(m[0] + 14, m[1] + 14, m[2] - 28, m[3] - 28); g.fillStyle = 'rgba(32,29,66,.55)'; for (let x = 0; x < m[2]; x += 30) g.fillRect(m[0] + x, m[1], 4, m[3]); for (let y = 0; y < m[3]; y += 30) g.fillRect(m[0], m[1] + y, m[2], 4); }
    g.restore();
  });
  if (mapa.estilo === 'luna') { g.fillStyle = '#c9c5ea'; for (const m of M) if (m.length === 4 && Math.min(m[2], m[3]) === 36) { if (m[2] === 36) g.fillRect(m[0] + 13, m[1] + 16, 10, m[3] - 32); else g.fillRect(m[0] + 16, m[1] + 13, m[2] - 32, 10); } }
}
// yo: tanque propio; su mata se vuelve translucida
function matas(g, mapa, yo, v) {
  const E = ESTILOS[mapa.estilo];
  for (const m of mapa.matas) {
    if (!visible([m[0], m[1], m[2] * 1.1], v)) continue;
    const dentro = yo && Math.hypot(yo.x - m[0], yo.y - m[1]) < m[2] + 10; g.globalAlpha = dentro ? .45 : .96;
    const hojas = (e, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 9; i++) { const a = i * TAU / 9, x = m[0] + Math.cos(a) * m[2] * .68, y = m[1] + Math.sin(a) * m[2] * .68; g.moveTo(x + m[2] * .36 + e, y); g.arc(x, y, m[2] * .36 + e, 0, TAU); } g.moveTo(m[0] + m[2] * .75, m[1]); g.arc(m[0], m[1], m[2] * .75, 0, TAU); g.fill(); };
    if (E.trazo && mapa.estilo !== 'luna') hojas(E.ancho, E.trazo);
    hojas(0, E.mata);
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 1; disco(g, m[0] + Math.cos(a) * m[2] * .42 - 5, m[1] + Math.sin(a) * m[2] * .42 - 7, m[2] * .24, E.mata2); }
  }
  g.globalAlpha = 1;
}

// Silueta de cada canon: cada arma se reconoce desde arriba. Mira hacia +x.
const CANON = {
  canon: [[10, -7, 34, 14], [38, -10, 12, 20]], escopeta: [[8, -15, 30, 12], [8, 3, 30, 12], [32, -17, 9, 34]],
  metra: [[8, -11, 40, 6], [8, -3, 46, 6], [8, 5, 40, 6]], rebote: [[10, -8, 22, 16], ['o', 40, 0, 13]],
  cohete: [[-14, -13, 52, 26], [34, -16, 10, 32]], franco: [[8, -4, 62, 8], [62, -8, 10, 16]],
  laser: [[10, -6, 24, 12], [32, -13, 6, 26], [42, -9, 5, 18], ['o', 52, 0, 6]], fuego: [[8, -6, 24, 12], ['t', 30, 0, 18]],
  minas: [[-46, -13, 26, 26], ['o', -44, 0, 11]], guiado: [[-8, -21, 38, 13], [-8, 8, 38, 13], ['o', 32, -14.5, 7], ['o', 32, 14.5, 7]],
};
function tanque(g, t, trazo) {
  const w = ARMAS[t.arma], c = COLORES[t.id], T = trazo || '#33263f';
  g.save(); g.translate(t.x, t.y);
  g.fillStyle = 'rgba(20,10,40,.25)'; g.beginPath(); g.ellipse(5, 9, 30, 28, 0, 0, TAU); g.fill();
  g.save(); g.rotate(t.h); // orugas y casco
  const fase = ((t.rueda || 0) % 12 + 12) % 12;
  for (const y of [-27, 15]) { g.fillStyle = T; g.beginPath(); g.roundRect(-30, y, 60, 12, 5); g.fill(); g.fillStyle = 'rgba(255,255,255,.28)'; for (let x = -26; x < 24; x += 12) g.fillRect(x + fase * .8, y + 3, 4, 6); }
  g.fillStyle = T; g.beginPath(); g.roundRect(-28, -22, 56, 44, 13); g.fill();
  g.fillStyle = c; g.beginPath(); g.roundRect(-23.5, -17.5, 47, 35, 9); g.fill();
  g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.roundRect(-23.5, 6, 47, 11.5, 8); g.fill();
  g.restore();
  g.rotate(t.a); const k = t.ret || 0; g.translate(-k * 7, 0); g.scale(1 - k * .1, 1 + k * .1); // retroceso con aplastamiento
  const pieza = (p, e) => { g.beginPath(); if (p[0] === 'o') g.arc(p[1], p[2], p[3] + e, 0, TAU); else if (p[0] === 't') { g.moveTo(p[1] - e, -6 - e); g.lineTo(p[1] + p[3] + e, -14 - e); g.lineTo(p[1] + p[3] + e, 14 + e); g.lineTo(p[1] - e, 6 + e); } else g.roundRect(p[0] - e, p[1] - e, p[2] + 2 * e, p[3] + 2 * e, 3 + e); g.fill(); };
  g.fillStyle = T; for (const p of CANON[w.id]) pieza(p, 4);
  CANON[w.id].forEach((p, i) => { g.fillStyle = i === CANON[w.id].length - 1 || p[0] === 'o' ? w.color : '#e9e4f2'; pieza(p, 0); });
  // Torreta: cupula achaflanada con escotilla
  const cupula = e => { g.beginPath(); g.moveTo(-17 - e, -9); g.lineTo(-9, -17 - e); g.lineTo(9, -17 - e); g.lineTo(18 + e, -8); g.lineTo(18 + e, 8); g.lineTo(9, 17 + e); g.lineTo(-9, 17 + e); g.lineTo(-17 - e, 9); g.closePath(); g.fill(); };
  g.fillStyle = T; cupula(4); g.fillStyle = c; cupula(0);
  g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.moveTo(-15, -8); g.lineTo(-8, -15); g.lineTo(8, -15); g.lineTo(14, -9); g.closePath(); g.fill();
  disco(g, -4, 1, 8.5, T); disco(g, -4, 1, 5, '#e9e4f2');
  if (t.golpe > 0) { g.globalAlpha = t.golpe * .75; disco(g, 0, 0, 27, '#fff'); g.globalAlpha = 1; }
  g.restore();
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

// Suelo en un canvas aparte: fondo de la partida (solo cambia al cambiar de mapa) y base de las miniaturas
function arena(c, mapa, ancho) { c.width = ancho; c.height = ancho * AL / AN; const g = c.getContext('2d'); g.scale(ancho / AN, ancho / AN); suelo(g, mapa); return g; }
function plano(c, mapa, ancho) { const g = arena(c, mapa, ancho); muros(g, mapa); matas(g, mapa, null); }
// Lo que hay mas alla del borde, para que al llegar a una esquina no se vea un vacio
function exterior(g, mapa, v) {
  const E = ESTILOS[mapa.estilo], L = 190;
  for (let i = Math.floor(v[0] / L); i <= v[2] / L; i++) for (let j = Math.floor(v[1] / L); j <= v[3] / L; j++) {
    const h = Math.abs((i * 73856093) ^ (j * 19349663)) % 97, x = i * L + h, y = j * L + (h * 7) % 97; if (x > -60 && x < AN + 60 && y > -60 && y < AL + 60) continue;
    if (mapa.estilo === 'islas') { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, 18, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
    else if (mapa.estilo === 'luna') disco(g, x, y, 2 + h % 5, h % 4 ? '#6d6aa8' : '#f2efff');
    else { g.fillStyle = 'rgba(120,70,20,.13)'; g.beginPath(); g.roundRect(x, y, 60 + h % 40, 34, 9); g.fill(); }
  }
}
const NOMBRE_COLOR = ['rojo', 'azul', 'amarillo', 'morado', 'naranja', 'verde'];
// Retrato de un tanque para la interfaz
function retrato(c, id, arma, giro = 0) { const n = c.clientWidth * 2 || 160, h = c.clientHeight * 2 || 120; c.width = n; c.height = h; const g = c.getContext('2d'), e = Math.min(n / 125, h / 78); g.translate(n / 2 - (arma === 8 ? -8 : 14) * e, h / 2); g.scale(e, e); tanque(g, { x: 0, y: 0, a: giro, h: giro, id, arma }, '#2a1d3a'); }
Object.assign(globalThis.TANQUES, { exterior, retrato, NOMBRE_COLOR, COLORES, ESTILOS, arena, muros, matas, tanque, bala, mina, plano, disco });
}
