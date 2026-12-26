// Simulacion pura (sin DOM ni dibujo). paso(dt, entrada) avanza la partida.
{
const { AN, AL, REGLAS: G, ARMAS, MAPAS } = globalThis.TANQUES;
const TAU = Math.PI * 2, C = 40, N = AN / C, F = AL / C; // rejilla de caminos: N columnas, F filas
const azar = (a, b) => a + Math.random() * (b - a);
const dif = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const lim = (v, a, b) => Math.max(a, Math.min(b, v));

// Distancia del rayo (dx,dy unitario) hasta el primer muro o el borde
function rayo(muros, x, y, dx, dy, max) {
  let t = max;
  if (dx > 0) t = Math.min(t, (AN - x) / dx); else if (dx < 0) t = Math.min(t, -x / dx);
  if (dy > 0) t = Math.min(t, (AL - y) / dy); else if (dy < 0) t = Math.min(t, -y / dy);
  for (const m of muros) {
    if (m.length === 3) {
      const ox = m[0] - x, oy = m[1] - y, p = ox * dx + oy * dy, q = ox * ox + oy * oy - p * p, r2 = m[2] * m[2];
      if (p > 0 && q < r2) t = Math.min(t, Math.max(0, p - Math.sqrt(r2 - q)));
    } else {
      let a = -Infinity, b = Infinity;
      if (dx) { const u = (m[0] - x) / dx, v = (m[0] + m[2] - x) / dx; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); }
      else if (x < m[0] || x > m[0] + m[2]) continue;
      if (dy) { const u = (m[1] - y) / dy, v = (m[1] + m[3] - y) / dy; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); }
      else if (y < m[1] || y > m[1] + m[3]) continue;
      if (b >= Math.max(a, 0)) t = Math.min(t, Math.max(a, 0));
    }
  }
  return t;
}
// Vector que saca a un circulo de un obstaculo, o null
function choque(m, x, y, r) {
  if (m.length === 3) {
    const dx = x - m[0], dy = y - m[1], d = Math.hypot(dx, dy) || .01, s = m[2] + r - d;
    return s > 0 ? [dx / d * s, dy / d * s] : null;
  }
  const px = lim(x, m[0], m[0] + m[2]), py = lim(y, m[1], m[1] + m[3]), dx = x - px, dy = y - py, d = Math.hypot(dx, dy);
  if (d >= r) return null;
  if (d > 0) return [dx / d * (r - d), dy / d * (r - d)];
  const l = x - m[0], R = m[0] + m[2] - x, a = y - m[1], b = m[1] + m[3] - y, k = Math.min(l, R, a, b);
  return k === l ? [-l - r, 0] : k === R ? [R + r, 0] : k === a ? [0, -a - r] : [0, b + r];
}

const NIVEL = { facil: { err: .2, reac: .75, gira: 3 }, normal: { err: .11, reac: .42, gira: 4.5 }, dificil: { err: .045, reac: .2, gira: 7 } };
const NOMBRES = ['Tuerca', 'Chispa', 'Bollo', 'Remache', 'Pólvora', 'Bujía'];
const QUIETO = { mx: 0, my: 0, a: null, fuego: false };

class Partida {
  // jugadores: [{ nombre, bot }], en orden de id
  constructor(idMapa, nivel = 'normal', jugadores = NOMBRES.map(nombre => ({ nombre, bot: true }))) {
    this.mapa = MAPAS.find(m => m.id === idMapa) || MAPAS[0];
    this.nivel = NIVEL[nivel] || NIVEL.normal;
    this.solidos = [...this.mapa.muros, ...this.mapa.agua];
    this.t = -G.previa; this.balas = []; this.minas = []; this.sucesos = []; this.ganador = null;
    this.libre = Array.from({ length: N * F }, (_, i) => { const x = (i % N + .5) * C, y = ((i / N | 0) + .5) * C;
      return !this.solidos.some(m => choque(m, x, y, G.radio + 2)); });
    this.tanques = [];
    jugadores.forEach(({ nombre, bot }, id) => {
      const t = { id, nombre, bot, puntos: 0, bajas: 0, muertes: 0, arma: Math.random() * ARMAS.length | 0,
        x: 0, y: 0, vx: 0, vy: 0, a: 0, h: 0, vida: 0, cd: 0, espera: 0, escudo: 0, golpe: 0, ret: 0, visto: 0, mal: 9,
        ia: { piensa: 0, meta: null, lado: 1, blanco: null, desde: 0, fase: azar(0, 9), dir: [0, 0] } };
      this.aparece(t); this.tanques.push(t);
    });
  }
  aparece(t) {
    const vivos = this.tanques.filter(o => o !== t && o.vida > 0);
    const op = this.mapa.salidas.map(s => [Math.min(9999, ...vivos.map(o => Math.hypot(o.x - s[0], o.y - s[1]))) + azar(0, 150), s]).sort((a, b) => b[0] - a[0]);
    const [x, y] = op[0][1];
    Object.assign(t, { x, y, vx: 0, vy: 0, vida: G.vida, escudo: G.escudo, cd: .3, a: Math.atan2(AL / 2 - y, AN / 2 - x), mal: 9 });
    t.h = t.a; t.ia.meta = null; t.ia.blanco = null;
  }
  // Nunca repite el arma que se acaba de tener
  cambiaArma(t) { t.arma = (t.arma + 1 + (Math.random() * (ARMAS.length - 1) | 0)) % ARMAS.length; t.cd = Math.max(t.cd, .3); }
  enMata(t) { return this.mapa.matas.some(m => Math.hypot(t.x - m[0], t.y - m[1]) < m[2] - 6); }
  // Todo el mapa es visible; solo ocultan las matas, si no estas cerca y no acaba de disparar
  oculto(a, b) { return b.visto <= 0 && this.enMata(b) && Math.hypot(b.x - a.x, b.y - a.y) > G.cerca; }
  tiro(a, b) { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); return !d || rayo(this.mapa.muros, a.x, a.y, dx / d, dy / d, d) >= d - 1; }
  ve(a, b) { return !this.oculto(a, b) && this.tiro(a, b); }
  dana(v, dano, autor) {
    if (v.vida <= 0 || v.escudo > 0 || this.ganador) return;
    v.vida -= dano; v.golpe = 1; v.mal = 0;
    if (v.bot && !v.ia.blanco) v.ia.meta = [autor.x, autor.y], v.ia.girar = Math.atan2(autor.y - v.y, autor.x - v.x), v.ia.giroT = .8;
    if (v.vida > 0) return;
    v.vida = 0; v.muertes++; const pierde = Math.min(v.puntos, -G.muerte); v.espera = G.reaparecer; v.puntos = Math.max(0, v.puntos + G.muerte);
    autor.bajas++; autor.puntos = Math.min(G.meta, autor.puntos + G.baja);
    const con = ARMAS[autor.arma].nombre;
    this.cambiaArma(v); this.cambiaArma(autor);
    this.sucesos.push({ tipo: 'baja', x: v.x, y: v.y, v: v.id, autor: autor.id, con, pierde });
    if (autor.puntos >= G.meta) { this.ganador = autor; this.sucesos.push({ tipo: 'fin' }); }
  }
  explota(x, y, w, autor) {
    this.sucesos.push({ tipo: 'boom', x, y, r: w.area });
    for (const o of this.tanques) if (o !== autor && o.vida > 0) {
      const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy);
      if (d < w.area + G.radio && (d < 40 || rayo(this.mapa.muros, x, y, dx / d, dy / d, d) >= d - G.radio))
        this.dana(o, w.dano * (1 - .5 * Math.max(0, d - G.radio) / w.area), autor);
    }
  }
  dispara(t) {
    const w = ARMAS[t.arma]; t.cd = w.cad; t.ret = 1; t.visto = 1; t.escudo = 0;
    const cx = Math.cos(t.a), cy = Math.sin(t.a), boca = rayo(this.mapa.muros, t.x, t.y, cx, cy, 44);
    const x = t.x + cx * Math.max(0, boca - 6), y = t.y + cy * Math.max(0, boca - 6);
    if (w.id === 'minas') {
      const mias = this.minas.filter(m => m.autor === t); if (mias.length > 3) mias[0].vida = 0;
      this.minas.push({ x: t.x, y: t.y, w, autor: t, arma: .6, vida: 25 }); return;
    }
    if (w.id === 'laser') {
      const l = rayo(this.mapa.muros, t.x, t.y, cx, cy, w.alc);
      this.sucesos.push({ tipo: 'laser', x, y, x2: t.x + cx * l, y2: t.y + cy * l });
      for (const o of this.tanques) if (o !== t && o.vida > 0) { const p = (o.x - t.x) * cx + (o.y - t.y) * cy;
        if (p > 0 && p < l + 10 && Math.abs((o.x - t.x) * cy - (o.y - t.y) * cx) < G.radio + 5) this.dana(o, w.dano, t); }
      return;
    }
    for (let i = 0; i < w.n; i++) {
      const a = t.a + (w.n > 1 ? (i / (w.n - 1) - .5) * w.disp : 0) + azar(-.5, .5) * (w.n > 1 ? .08 : w.disp), v = w.vel * (w.n > 1 ? azar(.88, 1.08) : 1);
      this.balas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w, autor: t, queda: w.alc, reb: w.rebotes || 0, dados: w.atraviesa ? new Set() : null });
    }
  }
  // Primer paso del camino mas corto hacia la meta (BFS en rejilla)
  camino(t, mx, my) {
    const celda = (x, y) => lim(y / C | 0, 0, F - 1) * N + lim(x / C | 0, 0, N - 1);
    const ini = celda(t.x, t.y), fin = celda(mx, my);
    if (ini === fin) return [mx - t.x, my - t.y];
    const dist = new Int16Array(N * F).fill(-1), cola = [fin]; dist[fin] = 0;
    for (let i = 0; i < cola.length && dist[ini] < 0; i++) { const c = cola[i], x = c % N, y = c / N | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy, k = Y * N + X;
        if (X >= 0 && Y >= 0 && X < N && Y < F && dist[k] < 0 && (this.libre[k] || k === ini)) { dist[k] = dist[c] + 1; cola.push(k); } } }
    if (dist[ini] < 0) return null;
    let c = ini;
    for (let p = 0; p < 2 && c !== fin; p++) { const x = c % N, y = c / N | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy, k = Y * N + X;
        if (X >= 0 && Y >= 0 && X < N && Y < F && dist[k] === dist[c] - 1) { c = k; break; } }
      if (p === 0) t.ia.prox = c; }
    const k = t.ia.prox; return [(k % N + .5) * C - t.x, ((k / N | 0) + .5) * C - t.y];
  }
  piensaBot(t, dt) {
    const q = t.ia, w = ARMAS[t.arma]; q.piensa -= dt; q.giroT = (q.giroT || 0) - dt;
    if (q.piensa <= 0) {
      q.piensa = .15;
      const v = this.tanques.filter(o => o !== t && o.vida > 0 && o.escudo <= 0 && Math.abs(o.x - t.x) < G.vistaX && Math.abs(o.y - t.y) < G.vistaY && this.ve(t, o)).sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0] || null;
      if (v !== q.blanco) { if (v && !q.blanco) q.desde = this.t; q.blanco = v; }
      if (v) q.meta = [v.x, v.y];
      if (!q.meta || Math.hypot(q.meta[0] - t.x, q.meta[1] - t.y) < 60) { // sin rival a la vista: suele ir hacia el mas cercano, y si no, de paseo
        const o = this.tanques.filter(o => o !== t && o.vida > 0).sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0];
        q.meta = o && Math.random() < .6 ? [o.x, o.y] : this.mapa.salidas[Math.random() * this.mapa.salidas.length | 0].slice(); }
      if (Math.random() < .06) q.lado *= -1;
      const d = v ? Math.hypot(v.x - t.x, v.y - t.y) : 0;
      if (v && d < w.pref * 1.15) { const ux = (v.x - t.x) / d, uy = (v.y - t.y) / d, k = d < w.pref * .65 ? -1 : 0; q.dir = [-uy * q.lado + ux * k, ux * q.lado + uy * k]; }
      else { q.dir = this.camino(t, ...q.meta) || [0, 0]; if (!q.dir[0] && !q.dir[1]) q.meta = null; }
      if (Math.hypot(t.x - (q.ux ?? 0), t.y - (q.uy ?? 0)) < 8) { q.atasco = (q.atasco || 0) + 1; if (q.atasco > 3) { q.lado *= -1; if (!v) q.meta = null; q.atasco = 0; } } else q.atasco = 0;
      q.ux = t.x; q.uy = t.y;
    }
    const b = q.blanco && q.blanco.vida > 0 ? q.blanco : null, L = Math.hypot(...q.dir) || 1;
    const e = { mx: q.dir[0] / L, my: q.dir[1] / L, a: t.a, fuego: false };
    let quiere, d = 0;
    if (b) { d = Math.hypot(b.x - t.x, b.y - t.y); const tv = w.vel ? d / w.vel * .8 : 0;
      quiere = Math.atan2(b.y + b.vy * tv - t.y, b.x + b.vx * tv - t.x) + Math.sin(this.t * 2.3 + q.fase) * this.nivel.err; }
    else quiere = q.giroT > 0 ? q.girar : Math.atan2(q.dir[1], q.dir[0]) + Math.sin(this.t * 1.4 + q.fase) * .5;
    const g = dif(t.a, quiere); e.a = t.a + lim(g, -this.nivel.gira * dt, this.nivel.gira * dt);
    if (b && this.t - q.desde > this.nivel.reac && d < w.alc && Math.abs(g) < .2) e.fuego = true;
    return e;
  }
  // Mueve un tanque y lo saca de los obstaculos. Lo usa tambien el cliente para predecir el suyo.
  mueve(t, e, dt) {
    const k = Math.min(1, dt * 12);
    t.vx += (e.mx * G.velocidad - t.vx) * k; t.vy += (e.my * G.velocidad - t.vy) * k;
    t.x += t.vx * dt; t.y += t.vy * dt; if (e.a !== null) t.a = e.a;
    if (Math.hypot(t.vx, t.vy) > 20) t.h += dif(t.h, Math.atan2(t.vy, t.vx)) * Math.min(1, dt * 10);
  }
  encaja(t) {
    for (let i = 0; i < 2; i++) for (const m of this.solidos) { const p = choque(m, t.x, t.y, G.radio); if (p) { t.x += p[0]; t.y += p[1]; } }
    t.x = lim(t.x, G.radio, AN - G.radio); t.y = lim(t.y, G.radio, AL - G.radio);
  }
  // entradas[id] = { mx, my, a, fuego }
  paso(dt, entradas = {}) {
    if (this.ganador) return;
    this.t += dt; if (this.t < 0) return; // cuenta atras: todos quietos
    for (const t of this.tanques) {
      t.golpe = Math.max(0, t.golpe - dt * 6); t.ret = Math.max(0, t.ret - dt * 7); t.visto -= dt; t.cd -= dt;
      if (t.vida <= 0) { t.espera -= dt; if (t.espera <= 0) this.aparece(t); continue; }
      t.escudo -= dt; t.mal += dt; if (t.mal > 4) t.vida = Math.min(G.vida, t.vida + 14 * dt);
      const e = t.bot ? this.piensaBot(t, dt) : entradas[t.id] || QUIETO; this.mueve(t, e, dt);
      if (e.fuego && t.cd <= 0) this.dispara(t);
    }
    const vivos = this.tanques.filter(t => t.vida > 0);
    for (const t of vivos) {
      for (const o of vivos) if (o.id > t.id) { const p = choque([o.x, o.y, G.radio], t.x, t.y, G.radio); if (p) { t.x += p[0] / 2; t.y += p[1] / 2; o.x -= p[0] / 2; o.y -= p[1] / 2; } }
    }
    for (const t of vivos) this.encaja(t);
    for (const b of this.balas) this.mueveBala(b, dt);
    this.balas = this.balas.filter(b => b.queda > 0);
    for (const m of this.minas) { m.arma -= dt; m.vida -= dt;
      if (m.arma <= 0 && m.vida > 0 && vivos.some(o => o !== m.autor && o.vida > 0 && o.escudo <= 0 && Math.hypot(o.x - m.x, o.y - m.y) < 58)) { m.vida = 0; this.explota(m.x, m.y, m.w, m.autor); } }
    this.minas = this.minas.filter(m => m.vida > 0);
  }
  mueveBala(b, dt) {
    const w = b.w;
    if (w.giro) { const a = Math.atan2(b.vy, b.vx); let mejor = null, md = 420;
      for (const o of this.tanques) if (o !== b.autor && o.vida > 0 && o.escudo <= 0) { const d = Math.hypot(o.x - b.x, o.y - b.y); if (d < md && Math.abs(dif(a, Math.atan2(o.y - b.y, o.x - b.x))) < 1.1) { md = d; mejor = o; } }
      if (mejor) { const n = a + lim(dif(a, Math.atan2(mejor.y - b.y, mejor.x - b.x)), -w.giro * dt, w.giro * dt); b.vx = Math.cos(n) * w.vel; b.vy = Math.sin(n) * w.vel; } }
    const px = b.x, py = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.queda -= Math.hypot(b.vx, b.vy) * dt;
    const r = Math.min(w.r, 8);
    let eje = null;
    if (b.x < r || b.x > AN - r) eje = [b.x < r ? 1 : -1, 0]; else if (b.y < r || b.y > AL - r) eje = [0, b.y < r ? 1 : -1];
    else for (const m of this.mapa.muros) { const p = choque(m, b.x, b.y, r); if (p) { const l = Math.hypot(...p) || 1; eje = [p[0] / l, p[1] / l]; break; } }
    if (eje) {
      if (b.reb-- > 0) { const k = b.vx * eje[0] + b.vy * eje[1]; if (k < 0) { b.vx -= 2 * k * eje[0]; b.vy -= 2 * k * eje[1]; } b.x = px; b.y = py; this.sucesos.push({ tipo: 'chispa', x: px, y: py, c: w.color }); }
      else { b.queda = 0; if (w.area) this.explota(px, py, w, b.autor); else if (!b.dados) this.sucesos.push({ tipo: 'chispa', x: px, y: py, c: w.color }); }
      return;
    }
    for (const o of this.tanques) if (o !== b.autor && o.vida > 0 && Math.hypot(o.x - b.x, o.y - b.y) < G.radio + w.r) {
      if (b.dados) { if (!b.dados.has(o)) { b.dados.add(o); this.dana(o, w.dano, b.autor); } continue; }
      b.queda = 0; if (w.area) this.explota(b.x, b.y, w, b.autor); else { this.dana(o, w.dano, b.autor); this.sucesos.push({ tipo: 'chispa', x: b.x, y: b.y, c: w.color }); }
      return;
    }
    if (b.queda <= 0 && w.area) this.explota(b.x, b.y, w, b.autor);
  }
}
Object.assign(globalThis.TANQUES, { Partida, NOMBRES, dif, lim, choque });
}
