// Simulacion pura (sin DOM ni dibujo). paso(dt, entrada) avanza la partida.
{
const { AN, AL, REGLAS: G, ARMAS, COMUN, MEJORAS, PERM, TMP, CAJAS, MAPAS } = globalThis.TANQUES;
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

// err: punteria; reac: segundos hasta disparar; gira: rad/s; rafaga: parte del tiempo que dispara; acoso: bots a la vez contra una misma persona; tope: mejoras permanentes que acumula
const NIVEL = { facil: { err: .24, reac: .9, gira: 2.8, rafaga: .6, acoso: 1, tope: 4, ajusta: 1 }, normal: { err: .13, reac: .5, gira: 4.2, rafaga: .85, acoso: 1, tope: 7, ajusta: 1 }, dificil: { err: .085, reac: .35, gira: 5.5, rafaga: 1, acoso: 2, tope: 10, ajusta: 0 } };
const NOMBRES = ['Tuerca', 'Chispa', 'Bollo', 'Remache', 'Pólvora', 'Bujía', 'Cascabel', 'Trasto', 'Mecha', 'Bulón'];
const QUIETO = { mx: 0, my: 0, a: null, fuego: false };
const enZona = (l, x, y, r = 0) => l.some(m => m.length === 3 ? Math.hypot(x - m[0], y - m[1]) < m[2] + r : x > m[0] - r && x < m[0] + m[2] + r && y > m[1] - r && y < m[1] + m[3] + r);

class Partida {
  // jugadores: [{ nombre, bot }], en orden de id. modo: 'mejoras' o 'azar' (el arma cambia con cada baja o muerte)
  constructor(idMapa, nivel = 'normal', jugadores = NOMBRES.slice(0, G.total).map(nombre => ({ nombre, bot: true })), modo = 'mejoras') {
    this.mapa = MAPAS.find(m => m.id === idMapa) || MAPAS[0]; this.modo = modo;
    this.nivel = NIVEL[nivel] || NIVEL.normal;
    this.t = -G.previa; this.balas = []; this.minas = []; this.objetos = []; this.rocas = []; this.sucesos = []; this.ganador = null;
    this.proxEntrega = G.entrega * .6; this.proxErupcion = 14;
    this.cajas = this.mapa.cajas.map(c => ({ ...c, vida: CAJAS[c.tipo].vida, espera: 0 }));
    this.recalcula(); this.tanques = [];
    jugadores.forEach(({ nombre, bot }, id) => {
      const t = { id, nombre, bot, puntos: 0, bajas: 0, muertes: 0, arma: modo === 'azar' ? Math.random() * COMUN | 0 : COMUN, mej: Array(PERM).fill(0), tmp: [0, 0, 0, 0, 0], burbuja: 0, carga: 0,
        x: 0, y: 0, vx: 0, vy: 0, a: 0, h: 0, vida: 0, cd: 0, espera: 0, escudo: 0, golpe: 0, ret: 0, visto: 0, mal: 9,
        ia: { piensa: 0, meta: null, lado: 1, blanco: null, desde: 0, fase: azar(0, 9), dir: [0, 0], mina: 0 } };
      this.aparece(t); this.tanques.push(t);
    });
  }
  // Tras romperse o volver una caja: obstaculos y rejilla de caminos
  recalcula() {
    const cajas = this.cajas.filter(c => c.vida > 0).map(c => { const l = CAJAS[c.tipo].lado, a = [c.x - l / 2, c.y - l / 2, l, l]; a.caja = c; return a; });
    this.paredes = [...this.mapa.muros, ...cajas]; this.solidos = [...this.paredes, ...this.mapa.agua];
    this.fijas ||= Array.from({ length: N * F }, (_, i) => { const x = (i % N + .5) * C, y = ((i / N | 0) + .5) * C; return ![...this.mapa.muros, ...this.mapa.agua].some(m => choque(m, x, y, G.radio + 2)) && !enZona(this.mapa.lava, x, y, 24); });
    this.libre = this.fijas.slice();
    for (const m of cajas) for (let j = Math.max(0, (m[1] - 30) / C | 0); j <= Math.min(F - 1, (m[1] + m[3] + 30) / C | 0); j++) for (let i = Math.max(0, (m[0] - 30) / C | 0); i <= Math.min(N - 1, (m[0] + m[2] + 30) / C | 0); i++) if (choque(m, (i + .5) * C, (j + .5) * C, G.radio + 2)) this.libre[j * N + i] = false;
  }
  recarga(t) { return ARMAS[t.arma].cad * (1 - .1 * t.mej[0]) * (t.tmp[TMP.furia] > 0 ? .6 : 1); }
  vidaMax(t) { return G.vida + 25 * t.mej[5]; }
  lider() { const o = [...this.tanques].sort((a, b) => b.puntos - a.puntos); return o[0]?.puntos >= 6 && o[0].puntos > (o[1]?.puntos ?? 0) ? o[0] : null; }
  aparece(t) {
    const vivos = this.tanques.filter(o => o !== t && o.vida > 0);
    const op = this.mapa.salidas.map(s => [Math.min(9999, ...vivos.map(o => Math.hypot(o.x - s[0], o.y - s[1]))) + azar(0, 150), s]).sort((a, b) => b[0] - a[0]);
    const [x, y] = op[0][1];
    // Remontada: quien vuelve lejos del primero y con menos mejoras que la media recibe una
    const suma = o => o.mej.reduce((a, b) => a + b, 0), otros = this.tanques.filter(o => o !== t);
    if (t.muertes && this.modo !== 'azar' && Math.max(...otros.map(o => o.puntos)) - t.puntos >= 6 && suma(t) < Math.max(1, otros.reduce((a, o) => a + suma(o), 0) / otros.length)) {
      const l = t.mej.flatMap((n, i) => n < MEJORAS[i].max ? [i] : []), m = l[Math.random() * l.length | 0]; t.mej[m]++; if (m === 4) t.carga = 1; this.sucesos.push({ tipo: 'toma', t: t.id, m, x, y }); }
    Object.assign(t, { x, y, vx: 0, vy: 0, vida: this.vidaMax(t), escudo: G.escudo, tmp: [0, 0, 0, 0, 0], burbuja: 0, cd: .3, a: Math.atan2(AL / 2 - y, AN / 2 - x), mal: 9 });
    t.h = t.a; t.ia.meta = null; t.ia.blanco = null;
  }
  // Nunca repite el arma que se acaba de tener
  cambiaArma(t) { t.arma = (t.arma + 1 + (Math.random() * (COMUN - 1) | 0)) % COMUN; t.cd = Math.max(t.cd, .3); }
  enMata(t) { return this.mapa.matas.some(m => Math.hypot(t.x - m[0], t.y - m[1]) < m[2] - 6); }
  // Todo el mapa es visible; solo ocultan las matas, si no estas cerca y no acaba de disparar
  oculto(a, b) { return b.visto <= 0 && this.enMata(b) && Math.hypot(b.x - a.x, b.y - a.y) > G.cerca; }
  tiro(a, b) { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); return !d || rayo(this.paredes, a.x, a.y, dx / d, dy / d, d) >= d - 1; }
  ve(a, b) { return !this.oculto(a, b) && this.tiro(a, b); }
  // autor puede ser null (lava, erupcion): entonces cuenta para quien le dano hace poco, si lo hay
  dana(v, dano, autor, con) {
    if (v.vida <= 0 || v.escudo > 0 || this.ganador) return;
    v.mal = 0; if (autor && autor !== v) v.ultimo = { autor, t: this.t };
    if (v.burbuja > 0) { const q = Math.min(v.burbuja, dano); v.burbuja -= q; dano -= q; if (v.burbuja <= 0) v.tmp[TMP.escudo] = 0; if (dano <= 0) return; }
    v.vida -= dano; v.golpe = 1;
    if (autor && v.bot && !v.ia.blanco) v.ia.meta = [autor.x, autor.y], v.ia.girar = Math.atan2(autor.y - v.y, autor.x - v.x), v.ia.giroT = .8;
    if (v.vida > 0) return;
    if (!autor && v.ultimo && this.t - v.ultimo.t < 4) autor = v.ultimo.autor;
    const jefe = this.lider() === v, gana = autor ? G.baja + (jefe ? G.botin : 0) : 0, pierde = Math.min(v.puntos, -G.muerte); let suelta = -1;
    con ||= ARMAS[autor.arma].nombre;
    v.vida = 0; v.muertes++; v.espera = G.reaparecer; v.puntos -= pierde; v.ultimo = null; v.tmp = [0, 0, 0, 0, 0]; v.burbuja = 0;
    if (autor) { autor.bajas++; autor.puntos = Math.min(G.meta, autor.puntos + gana); }
    if (this.modo === 'azar') { this.cambiaArma(v); if (autor) this.cambiaArma(autor); }
    else { v.arma = COMUN; const tiene = v.mej.flatMap((n, i) => n ? [i] : []); if (tiene.length) { suelta = tiene[Math.random() * tiene.length | 0]; v.mej[suelta]--; this.suelta(v.x, v.y, suelta); } }
    this.sucesos.push({ tipo: 'baja', x: v.x, y: v.y, v: v.id, autor: autor ? autor.id : -1, con, pierde, gana, jefe, suelta });
    if (autor && autor.puntos >= G.meta) { this.ganador = autor; this.sucesos.push({ tipo: 'fin' }); }
  }
  suelta(x, y, m) { if (enZona(this.mapa.lava, x, y)) return; this.objetos.push({ x, y, m, vida: 22 }); if (this.objetos.length > 40) this.objetos.shift(); }
  // Que sale de una caja: algo que a quien la rompe todavia le sirva
  premio(t) {
    const perm = this.modo === 'azar' ? [] : MEJORAS.flatMap((m, i) => i < PERM && (!t || t.mej[i] < m.max) ? [i] : []);
    const temp = this.modo === 'azar' ? [8, 9, 10, 11] : [8, 9, 10, 11, 12], l = perm.length && Math.random() < .64 ? perm : temp; return l[Math.random() * l.length | 0];
  }
  golpeaCaja(c, dano, autor) {
    if (c.vida <= 0) return; c.vida -= dano; if (c.vida > 0) return; c.vida = 0; c.espera = CAJAS[c.tipo].vuelve; this.recalcula();
    this.sucesos.push({ tipo: 'rota', x: c.x, y: c.y, c: c.tipo });
    if (c.tipo === 1) this.suelta(c.x, c.y, this.premio(autor));
    if (c.tipo === 2) { for (let i = 0; i < 3; i++) this.suelta(c.x + Math.cos(i * 2.1) * 46, c.y + Math.sin(i * 2.1) * 46, this.premio(autor)); this.cajas = this.cajas.filter(o => o !== c); }
    if (c.tipo === 3) this.explota(c.x, c.y, { area: 165, dano: 70 }, autor, 'un barril', true);
  }
  recoge(t, o) {
    const m = MEJORAS[o.m];
    if (o.m < PERM) { if (t.mej[o.m] >= m.max || (t.bot && t.mej.reduce((a, b) => a + b, 0) >= this.nivel.tope)) return false; t.mej[o.m]++; if (m.id === 'blindaje') t.vida += 25; if (m.id === 'minas') t.carga = Math.max(t.carga, 1); }
    else { if (m.id === 'vida') { if (t.vida >= this.vidaMax(t)) return false; t.vida = Math.min(this.vidaMax(t), t.vida + 60); } else t.tmp[TMP[m.id]] = m.dur;
      if (m.id === 'escudo') t.burbuja = 90; if (m.id === 'especial') { let a; do a = Math.random() * COMUN | 0; while (ARMAS[a].id === 'minas' || a === t.arma || a === 0); t.arma = a; t.cd = .2; } }
    this.sucesos.push({ tipo: 'toma', t: t.id, m: o.m, x: o.x, y: o.y }); return true;
  }
  // todos: hiere tambien al autor (barriles)
  explota(x, y, w, autor, con, todos) {
    this.sucesos.push({ tipo: 'boom', x, y, r: w.area });
    for (const o of this.tanques) if ((todos || o !== autor) && o.vida > 0) {
      const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy);
      if (d < w.area + G.radio && (d < 40 || rayo(this.mapa.muros, x, y, dx / d, dy / d, d) >= d - G.radio))
        this.dana(o, w.dano * (1 - .5 * Math.max(0, d - G.radio) / w.area), o === autor ? null : autor, con || w.nombre);
    }
    for (const c of [...this.cajas]) if (c.vida > 0 && Math.hypot(c.x - x, c.y - y) < w.area + 30) this.golpeaCaja(c, w.dano, autor);
    for (const m of this.minas) if (m.vida > 0 && Math.hypot(m.x - x, m.y - y) < w.area) { m.vida = 0; this.explota(m.x, m.y, m.w, m.autor); }
  }
  poneMina(t) {
    const w = ARMAS[8], tope = this.modo === 'azar' ? 4 : 2 * t.mej[4], mias = this.minas.filter(m => m.autor === t && m.vida > 0); if (mias.length >= tope) mias[0].vida = 0;
    this.minas.push({ x: t.x, y: t.y, w, autor: t, arma: .5, vida: 30 }); this.sucesos.push({ tipo: 'mina', x: t.x, y: t.y });
  }
  dispara(t) {
    const w = ARMAS[t.arma], comun = t.arma === COMUN, fza = 1 + .12 * t.mej[1]; t.cd = this.recarga(t); t.ret = 1; t.visto = 1; t.escudo = 0;
    if (w.id === 'minas') return this.poneMina(t);
    if (w.id === 'laser') {
      const cx = Math.cos(t.a), cy = Math.sin(t.a), l = rayo(this.paredes, t.x, t.y, cx, cy, w.alc), x2 = t.x + cx * l, y2 = t.y + cy * l, q = Math.min(l, 40);
      this.sucesos.push({ tipo: 'laser', x: t.x + cx * q, y: t.y + cy * q, x2, y2 });
      for (const o of this.tanques) if (o !== t && o.vida > 0) { const p = (o.x - t.x) * cx + (o.y - t.y) * cy;
        if (p > 0 && p < l + 10 && Math.abs((o.x - t.x) * cy - (o.y - t.y) * cx) < G.radio + 5) this.dana(o, w.dano * fza, t); }
      const m = this.paredes.find(m => m.caja && choque(m, x2, y2, 4)); if (m) this.golpeaCaja(m.caja, w.dano * fza, t);
      return;
    }
    const lanza = (base, lado, k) => {
      const cx = Math.cos(base), cy = Math.sin(base), d = Math.max(0, rayo(this.paredes, t.x, t.y, cx, cy, 44) - 6), x = t.x + cx * d - cy * lado, y = t.y + cy * d + cx * lado;
      for (let i = 0; i < w.n; i++) {
        const a = base + (w.n > 1 ? (i / (w.n - 1) - .5) * w.disp : 0) + azar(-.5, .5) * (w.n > 1 ? .08 : w.disp), v = w.vel * (w.n > 1 ? azar(.88, 1.08) : 1);
        this.balas.push({ x, y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w, autor: t, queda: w.alc, dano: w.dano * fza * k, reb: (w.rebotes || 0) + (comun ? 2 * t.mej[7] : 0), dados: w.atraviesa ? new Set() : null });
      }
    };
    if (comun && t.mej[2]) { lanza(t.a, -10, .62); lanza(t.a, 10, .62); } else lanza(t.a, 0, 1);
    if (comun && t.mej[3]) lanza(t.a + Math.PI, 0, .8);
  }
  // Las balas se cruzan sin tocarse. Solo cohetes y misiles se derriban, y estallan a nombre de quien los derriba
  chocan() {
    const B = this.balas, muere = (b, por) => { b.queda = 0; b.hecho = true; if (b.w.area) this.explota(b.x, b.y, b.w, por, `un ${b.w.nombre.toLowerCase()} derribado`); };
    for (let i = 0; i < B.length; i++) { const a = B[i]; if (a.queda <= 0) continue;
      for (let j = i + 1; j < B.length; j++) { const b = B[j]; if (b.queda <= 0 || a.autor === b.autor || Math.abs(a.x - b.x) > 70 || Math.abs(a.y - b.y) > 70) continue;
        if (!a.w.area && !b.w.area) continue;
        // Distancia minima entre ambos durante este paso, para que las rapidas no se atraviesen
        const x = a.px - b.px, y = a.py - b.py, vx = a.x - a.px - b.x + b.px, vy = a.y - a.py - b.y + b.py, v2 = vx * vx + vy * vy, u = v2 ? lim(-(x * vx + y * vy) / v2, 0, 1) : 0;
        if (Math.hypot(x + vx * u, y + vy * u) > a.w.r + b.w.r + 7) continue;
        this.sucesos.push({ tipo: 'anula', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        if (a.w.id !== 'fuego') muere(a, b.autor); if (b.w.id !== 'fuego') muere(b, a.autor);
        if (a.queda <= 0) break; } }
    for (const m of this.minas) if (m.vida > 0) for (const b of B) if (b.queda > 0 && b.autor !== m.autor && Math.hypot(b.x - m.x, b.y - m.y) < 20 + b.w.r) { m.vida = 0; if (!b.dados) b.queda = 0; b.hecho = true; this.explota(m.x, m.y, m.w, b.autor, 'una mina'); break; }
  }
  // Primer paso del camino mas corto hacia la meta (BFS en rejilla)
  camino(t, mx, my) {
    const celda = (x, y) => lim(y / C | 0, 0, F - 1) * N + lim(x / C | 0, 0, N - 1);
    const ini = celda(t.x, t.y), fin = celda(mx, my);
    if (ini === fin) return [mx - t.x, my - t.y];
    // Junto a la salida y a la meta se admiten celdas ajustadas (la meta puede ser una caja)
    const pasa = (X, Y) => this.libre[Y * N + X] || Math.abs(X - fin % N) + Math.abs(Y - (fin / N | 0)) < 3 || Math.abs(X - ini % N) + Math.abs(Y - (ini / N | 0)) < 2;
    const dist = new Int16Array(N * F).fill(-1), cola = [fin]; dist[fin] = 0;
    for (let i = 0; i < cola.length && dist[ini] < 0; i++) { const c = cola[i], x = c % N, y = c / N | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy, k = Y * N + X;
        if (X >= 0 && Y >= 0 && X < N && Y < F && dist[k] < 0 && pasa(X, Y)) { dist[k] = dist[c] + 1; cola.push(k); } } }
    if (dist[ini] < 0) return null;
    let c = ini;
    for (let p = 0; p < 2 && c !== fin; p++) { const x = c % N, y = c / N | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy, k = Y * N + X;
        if (X >= 0 && Y >= 0 && X < N && Y < F && dist[k] === dist[c] - 1) { c = k; break; } }
      if (p === 0) t.ia.prox = c; }
    const k = t.ia.prox; return [(k % N + .5) * C - t.x, ((k / N | 0) + .5) * C - t.y];
  }
  // Los bots apuntan peor a una persona que va perdiendo y algo mejor a la que va ganando
  ajuste(o) {
    if (o.bot || !this.nivel.ajusta) return 1;
    const mejor = Math.max(...this.tanques.filter(x => x !== o).map(x => x.puntos)); return 1 + lim((mejor - o.puntos) / 12, -.3, .8);
  }
  piensaBot(t, dt) {
    const q = t.ia, w = ARMAS[t.arma]; q.piensa -= dt; q.giroT = (q.giroT || 0) - dt;
    if (q.piensa <= 0) {
      q.piensa = .15;
      q.caja = null;
      // Contra una persona no se juntan mas bots que acoso, salvo el que ella este atacando
      const lleno = o => !o.bot && !(t.ultimo?.autor === o && this.t - t.ultimo.t < 3) && this.tanques.filter(x => x !== t && x.bot && x.vida > 0 && x.ia.blanco === o).length >= this.nivel.acoso;
      const v = this.tanques.filter(o => o !== t && o.vida > 0 && o.escudo <= 0 && !lleno(o) && Math.abs(o.x - t.x) < G.vistaX && Math.abs(o.y - t.y) < G.vistaY && this.ve(t, o)).sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0] || null;
      if (v !== q.blanco) { if (v && !q.blanco) q.desde = this.t; q.blanco = v; }
      if (v) q.meta = [v.x, v.y];
      else {
        // Sin rival a la vista: recoger lo que haya cerca o ir a por una caja amarilla
        const util = o => o.m >= PERM ? o.m !== 11 || t.vida < this.vidaMax(t) - 20 : t.mej[o.m] < MEJORAS[o.m].max && t.mej.reduce((a, b) => a + b, 0) < this.nivel.tope, dd = o => Math.hypot(o.x - t.x, o.y - t.y);
        const ob = this.objetos.filter(o => dd(o) < 520 && util(o)).sort((a, b) => dd(a) - dd(b))[0];
        const cj = ob ? null : this.cajas.filter(c => (c.tipo === 1 || c.tipo === 2) && c.vida > 0 && dd(c) < (c.tipo === 2 ? 1500 : 620)).sort((a, b) => dd(a) - dd(b))[0];
        if (ob) q.meta = [ob.x, ob.y];
        else if (cj) { q.meta = [cj.x, cj.y]; const d = dd(cj); if (d < 330 && rayo(this.paredes, t.x, t.y, (cj.x - t.x) / d, (cj.y - t.y) / d, d) > d - 75) q.caja = cj; }
      }
      if (!q.meta || Math.hypot(q.meta[0] - t.x, q.meta[1] - t.y) < 34) { // sin rival a la vista: suele ir hacia el mas cercano, y si no, de paseo
        const o = this.tanques.filter(o => o !== t && o.vida > 0).sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0];
        q.meta = o && Math.random() < .6 ? [o.x, o.y] : this.mapa.salidas[Math.random() * this.mapa.salidas.length | 0].slice(); }
      if (Math.random() < .06) q.lado *= -1;
      const d = v ? Math.hypot(v.x - t.x, v.y - t.y) : 0;
      if (v && d < w.pref * 1.15) { const ux = (v.x - t.x) / d, uy = (v.y - t.y) / d, k = d < w.pref * .65 ? -1 : 0; q.dir = [-uy * q.lado + ux * k, ux * q.lado + uy * k]; }
      else if (q.caja && Math.hypot(q.caja.x - t.x, q.caja.y - t.y) < 210) q.dir = [0, 0];
      else { q.dir = this.camino(t, ...q.meta) || [0, 0]; if (!q.dir[0] && !q.dir[1]) q.meta = null; }
      if (!q.caja && Math.hypot(t.x - (q.ux ?? 0), t.y - (q.uy ?? 0)) < 8) { q.atasco = (q.atasco || 0) + 1; if (q.atasco > 3) { q.lado *= -1; if (!v) q.meta = null; q.atasco = 0; } } else q.atasco = 0;
      q.ux = t.x; q.uy = t.y;
    }
    const b = q.blanco && q.blanco.vida > 0 ? q.blanco : null, L = Math.hypot(...q.dir) || 1;
    const e = { mx: q.dir[0] / L, my: q.dir[1] / L, a: t.a, fuego: false };
    // No pisar lava ni quedarse bajo una roca que cae
    if (enZona(this.mapa.lava, t.x + e.mx * 60, t.y + e.my * 60, 8)) { const c = this.mapa.lava.reduce((a, m) => Math.hypot(m[0] - t.x, m[1] - t.y) < Math.hypot(a[0] - t.x, a[1] - t.y) ? m : a), d = Math.hypot(t.x - c[0], t.y - c[1]) || 1; e.mx = (t.x - c[0]) / d; e.my = (t.y - c[1]) / d; q.lado *= -1; }
    const roca = this.rocas.find(r => Math.hypot(r.x - t.x, r.y - t.y) < r.r + 20); if (roca) { const d = Math.hypot(t.x - roca.x, t.y - roca.y) || 1; e.mx = (t.x - roca.x) / d; e.my = (t.y - roca.y) / d; }
    let quiere, d = 0;
    if (b) { d = Math.hypot(b.x - t.x, b.y - t.y); const tv = w.vel ? d / w.vel * .8 : 0;
      quiere = Math.atan2(b.y + b.vy * tv - t.y, b.x + b.vx * tv - t.x) + Math.sin(this.t * 2.3 + q.fase) * this.nivel.err * this.ajuste(b); }
    else if (q.caja && q.caja.vida > 0) quiere = Math.atan2(q.caja.y - t.y, q.caja.x - t.x);
    else quiere = q.giroT > 0 ? q.girar : Math.atan2(q.dir[1], q.dir[0]) + Math.sin(this.t * 1.4 + q.fase) * .5;
    const g = dif(t.a, quiere); e.a = t.a + lim(g, -this.nivel.gira * dt, this.nivel.gira * dt);
    if (b && this.t - q.desde > this.nivel.reac && d < w.alc && Math.abs(g) < .2 && (this.t / 1.7 + q.fase) % 1 < this.nivel.rafaga) e.fuego = true;
    if (!b && q.caja && q.caja.vida > 0 && Math.abs(g) < .1 && ARMAS[t.arma].id !== 'minas') e.fuego = true;
    if (t.mej[4] && t.carga >= 1 && ((b && d < 260) || Math.random() < dt * .05)) q.mina++;
    e.mina = q.mina;
    return e;
  }
  // Mueve un tanque y lo saca de los obstaculos. Lo usa tambien el cliente para predecir el suyo.
  mueve(t, e, dt) {
    const k = Math.min(1, dt * 12), vel = G.velocidad * (1 + .1 * t.mej[6]) * (t.tmp[TMP.turbo] > 0 ? 1.4 : 1);
    t.vx += (e.mx * vel - t.vx) * k; t.vy += (e.my * vel - t.vy) * k;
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
    this.mundo(dt);
    for (const t of this.tanques) {
      t.golpe = Math.max(0, t.golpe - dt * 6); t.ret = Math.max(0, t.ret - dt * 7); t.visto -= dt; t.cd -= dt;
      if (t.vida <= 0) { t.espera -= dt; if (t.espera <= 0) this.aparece(t); continue; }
      t.escudo -= dt; t.mal += dt; if (t.mal > 5) t.vida = Math.min(this.vidaMax(t), t.vida + 10 * dt);
      for (let i = 0; i < 5; i++) if (t.tmp[i] > 0 && (t.tmp[i] -= dt) <= 0) { t.tmp[i] = 0; if (i === TMP.escudo) t.burbuja = 0; if (i === TMP.especial && this.modo !== 'azar') t.arma = COMUN; }
      if (t.mej[4]) t.carga = Math.min(t.mej[4], t.carga + dt / 5);
      const e = t.bot ? this.piensaBot(t, dt) : entradas[t.id] || QUIETO; this.mueve(t, e, dt);
      if (e.fuego && t.cd <= 0) this.dispara(t);
      if (e.mina !== undefined) { if (t.nm !== undefined && e.mina !== t.nm && t.mej[4] && t.carga >= 1) { t.carga--; t.escudo = 0; this.poneMina(t); } t.nm = e.mina; }
      if (enZona(this.mapa.lava, t.x, t.y)) this.dana(t, G.lava * dt, null, 'la lava');
    }
    const vivos = this.tanques.filter(t => t.vida > 0);
    for (const t of vivos) {
      for (const o of vivos) if (o.id > t.id) { const p = choque([o.x, o.y, G.radio], t.x, t.y, G.radio); if (p) { t.x += p[0] / 2; t.y += p[1] / 2; o.x -= p[0] / 2; o.y -= p[1] / 2; } }
    }
    for (const t of vivos) this.encaja(t);
    for (const t of vivos) if (t.vida > 0) this.objetos = this.objetos.filter(o => !(Math.hypot(o.x - t.x, o.y - t.y) < G.radio + 24 && this.recoge(t, o)));
    for (const b of this.balas) this.mueveBala(b, dt);
    this.chocan();
    this.balas = this.balas.filter(b => b.queda > 0);
    for (const m of this.minas) { m.arma -= dt; m.vida -= dt;
      if (m.arma <= 0 && m.vida > 0 && vivos.some(o => o !== m.autor && o.vida > 0 && o.escudo <= 0 && Math.hypot(o.x - m.x, o.y - m.y) < 58)) { m.vida = 0; this.explota(m.x, m.y, m.w, m.autor); } }
    this.minas = this.minas.filter(m => m.vida > 0);
  }
  // Cajas que vuelven, entregas aereas y erupciones
  mundo(dt) {
    for (const o of this.objetos) o.vida -= dt; this.objetos = this.objetos.filter(o => o.vida > 0);
    let cambia = false;
    for (const c of this.cajas) if (c.vida <= 0 && (c.espera -= dt) <= 0) { if (this.tanques.some(t => t.vida > 0 && Math.hypot(t.x - c.x, t.y - c.y) < 90)) c.espera = 2; else { c.vida = CAJAS[c.tipo].vida; cambia = true; } }
    if ((this.proxEntrega -= dt) <= 0) { this.proxEntrega = G.entrega;
      if (!this.cajas.some(c => c.tipo === 2)) for (let i = 0; i < 60; i++) { const x = azar(AN * .2, AN * .8), y = azar(AL * .2, AL * .8); if (this.solidos.some(m => choque(m, x, y, 100)) || enZona(this.mapa.lava, x, y, 90) || this.tanques.some(t => Math.hypot(t.x - x, t.y - y) < 130)) continue;
        this.cajas.push({ x: Math.round(x), y: Math.round(y), tipo: 2, vida: CAJAS[2].vida, espera: 0 }); cambia = true; this.sucesos.push({ tipo: 'entrega', x, y }); break; } }
    if (cambia) this.recalcula();
    if (this.mapa.estilo === 'volcan' && (this.proxErupcion -= dt) <= 0) { this.proxErupcion = azar(16, 24); const vs = this.mapa.muros.filter(m => m.length === 3 && m[2] > 120), v = vs[Math.random() * vs.length | 0]; this.sucesos.push({ tipo: 'erupcion', x: v[0], y: v[1] });
      for (let i = 0; i < 9; i++) { const a = azar(0, TAU), d = v[2] + azar(80, 480); this.rocas.push({ x: Math.round(lim(v[0] + Math.cos(a) * d, 40, AN - 40)), y: Math.round(lim(v[1] + Math.sin(a) * d, 40, AL - 40)), ox: v[0], oy: v[1], r: 85, t: 1.7 + i * .14 }); } }
    for (const r of this.rocas) if ((r.t -= dt) <= 0) this.explota(r.x, r.y, { area: r.r, dano: 45 }, null, 'una erupción'); this.rocas = this.rocas.filter(r => r.t > 0);
  }
  mueveBala(b, dt) {
    const w = b.w;
    if (w.giro) { const a = Math.atan2(b.vy, b.vx); let mejor = null, md = 420;
      for (const o of this.tanques) if (o !== b.autor && o.vida > 0 && o.escudo <= 0) { const d = Math.hypot(o.x - b.x, o.y - b.y); if (d < md && Math.abs(dif(a, Math.atan2(o.y - b.y, o.x - b.x))) < 1.1) { md = d; mejor = o; } }
      if (mejor) { const n = a + lim(dif(a, Math.atan2(mejor.y - b.y, mejor.x - b.x)), -w.giro * dt, w.giro * dt); b.vx = Math.cos(n) * w.vel; b.vy = Math.sin(n) * w.vel; } }
    const px = b.px = b.x, py = b.py = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.queda -= Math.hypot(b.vx, b.vy) * dt;
    const r = Math.min(w.r, 8);
    let eje = null;
    if (b.x < r || b.x > AN - r) eje = [b.x < r ? 1 : -1, 0]; else if (b.y < r || b.y > AL - r) eje = [0, b.y < r ? 1 : -1];
    else for (const m of this.paredes) { const p = choque(m, b.x, b.y, r); if (p) { if (m.caja) { this.golpeaCaja(m.caja, w.area ? 1 : b.dano, b.autor); if (!w.area) this.sucesos.push({ tipo: 'toc', x: b.x, y: b.y }); } const l = Math.hypot(...p) || 1; eje = [p[0] / l, p[1] / l]; break; } }
    if (eje) {
      if (b.reb-- > 0) { const k = b.vx * eje[0] + b.vy * eje[1]; if (k < 0) { b.vx -= 2 * k * eje[0]; b.vy -= 2 * k * eje[1]; } b.x = px; b.y = py; this.sucesos.push({ tipo: 'chispa', x: px, y: py, c: w.color }); }
      else { b.queda = 0; if (w.area) this.explota(px, py, w, b.autor); else if (!b.dados) this.sucesos.push({ tipo: 'chispa', x: px, y: py, c: w.color }); }
      return;
    }
    for (const o of this.tanques) if (o !== b.autor && o.vida > 0 && Math.hypot(o.x - b.x, o.y - b.y) < G.radio + w.r) {
      if (b.dados) { if (!b.dados.has(o)) { b.dados.add(o); this.dana(o, b.dano, b.autor); } continue; }
      b.queda = 0; if (w.area) this.explota(b.x, b.y, w, b.autor); else { this.dana(o, b.dano, b.autor); this.sucesos.push({ tipo: 'chispa', x: b.x, y: b.y, c: w.color }); }
      return;
    }
    if (b.queda <= 0 && w.area && !b.hecho) this.explota(b.x, b.y, w, b.autor);
  }
}
Object.assign(globalThis.TANQUES, { Partida, NOMBRES, enZona, dif, lim, choque });
}
