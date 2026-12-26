// Multijugador P2P: el movil del anfitrion simula la partida; los demas le mandan sus controles
// y reciben el estado. PeerJS solo presenta a los moviles entre si, el juego viaja directo por WebRTC.
{
const T = globalThis.TANQUES, { ARMAS, REGLAS: G, Partida, lim, dif } = T;
const PREFIJO = 'tanques-azar-1-', LETRAS = 'BCDFGHJKLMNPRSTVWXZ', r0 = Math.round;
const num = (v, a, b) => Number.isFinite(v) ? lim(v, a, b) : 0;
const limpia = s => String(s ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 12);

let cargando = null;
const carga = () => cargando ||= new Promise((ok, mal) => { if (globalThis.Peer) return ok(); const s = document.createElement('script'); s.src = 'peerjs.min.js'; s.onload = ok; s.onerror = () => { cargando = null; mal(new Error('red')); }; document.head.append(s); });
const nuevoPeer = id => new Promise((ok, mal) => {
  const p = new Peer(id, T.PEER || {}), fin = setTimeout(() => { p.destroy(); mal(new Error('red')); }, 12000);
  // Este manejador solo vale para el arranque: despues, un corte de red no debe destruir la sala
  const mala = e => { clearTimeout(fin); p.destroy(); mal(new Error(e.type || 'red')); };
  p.once('error', mala); p.once('open', () => { clearTimeout(fin); p.off('error', mala); ok(p); });
});

// ---------- Anfitrion ----------
class Anfitrion {
  constructor(nombre) { this.jugadores = [{ nombre, con: null }]; this.entradas = {}; this.P = null; this.n = 0; this.q = 0; this.alCambiar = () => {}; this.alCaer = () => {}; }
  async abre() {
    await carga();
    for (let i = 0; ; i++) {
      this.codigo = Array.from({ length: 4 }, () => LETRAS[Math.random() * LETRAS.length | 0]).join('');
      try { this.peer = await nuevoPeer(PREFIJO + this.codigo); break; } catch (e) { if (e.message !== 'unavailable-id' || i > 4) throw e; }
    }
    if (this.cerrado) return this.peer.destroy();
    this.peer.on('connection', c => this.llega(c));
    this.peer.on('disconnected', () => setTimeout(() => this.revive(), 500));
    this.peer.on('error', () => {});
    this.reloj = setInterval(() => this.revive(), 4000);
  }
  // Vuelve a registrar la sala con el mismo codigo; las conexiones ya abiertas no se tocan
  revive() { const p = this.peer; if (p && !this.cerrado && !p.destroyed && p.disconnected) p.reconnect(); }
  // Al volver de otra app el socket puede estar muerto sin que el navegador avise: se renueva siempre
  vuelve() { const p = this.peer; if (!p || p.destroyed) return; if (p.disconnected) this.revive(); else p.disconnect(); }
  llega(c) {
    c.on('open', () => {
      // Con partida en marcha ocupa el puesto de un bot; si no hay, espera a la siguiente
      if (this.jugadores.length >= G.maximo) { c.send({ k: 'lleno' }); return setTimeout(() => c.close(), 500); }
      const j = { nombre: limpia(c.metadata?.nombre) || 'Invitado', con: c, id: -1, sucesos: [], visto: performance.now() }; this.jugadores.push(j);
      c.on('data', d => this.recibe(j, d)); c.on('close', () => this.fuera(j)); c.on('error', () => this.fuera(j));
      if (this.P && !this.P.ganador) { const t = this.P.tanques.find(t => t.bot); if (t) { t.bot = false; t.nombre = j.nombre; j.id = t.id; } this.anuncia(); }
      this.sala();
    });
  }
  fuera(j) {
    const i = this.jugadores.indexOf(j); if (i < 0) return; this.jugadores.splice(i, 1); delete this.entradas[j.id];
    const t = this.P?.tanques[j.id]; if (t) { t.bot = true; if (this.P && !this.P.ganador) this.anuncia(); }
    try { j.con.close(); } catch {} this.sala();
  }
  recibe(j, d) {
    j.visto = performance.now(); if (!d || typeof d !== 'object') return;
    if (d.k === 'e' && j.id >= 0 && d.q > (j.q || 0)) { j.q = d.q; const l = Math.max(1, Math.hypot(num(d.x, -1, 1), num(d.y, -1, 1)));
      this.entradas[j.id] = { mx: num(d.x, -1, 1) / l, my: num(d.y, -1, 1) / l, a: num(d.a, -1e4, 1e4), fuego: d.f === 1 }; }
    if (d.k === 'adios') this.fuera(j);
  }
  manda(j, d) { if (j.con?.open) try { j.con.send({ ...d, q: ++this.q }); } catch {} }
  todos(f) { for (const j of this.jugadores) if (j.con) this.manda(j, f(j)); }
  sala() { const nombres = this.jugadores.map(j => j.nombre); this.todos(j => ({ k: 'sala', nombres, tu: this.jugadores.indexOf(j) })); this.alCambiar(nombres); }
  ruleta(i) { this.P = null; this.todos(() => ({ k: 'ruleta', i })); }
  anuncia() { const nombres = this.P.tanques.map(t => t.nombre); this.todos(j => ({ k: 'empieza', n: this.n, mapa: this.P.mapa.id, nombres, tu: j.id })); }
  empieza(idMapa, nivel, bots) {
    const lista = this.jugadores.map((j, i) => { j.id = i; j.sucesos = []; return { nombre: j.nombre, bot: false }; });
    if (bots || lista.length < 2) for (const nombre of T.NOMBRES) if (lista.length < G.maximo) lista.push({ nombre, bot: true });
    this.entradas = {}; this.n++; this.P = new Partida(idMapa, nivel, lista); this.anuncia(); return this.P;
  }
  // Un estado cada 1/30 s; los sucesos se acumulan por jugador para no perder ninguno
  emite(P, sucesos) {
    const ahora = performance.now();
    for (const j of [...this.jugadores]) if (j.con) { j.sucesos.push(...sucesos); if (ahora - j.visto > 6000) this.fuera(j); }
    if (ahora - (this.ult || 0) < 32 && !P.ganador) return; this.ult = ahora;
    const e = { k: 's', n: this.n, t: r0(P.t * 100) / 100, g: P.ganador ? P.ganador.id : -1,
      T: P.tanques.map(t => [r0(t.x), r0(t.y), r0(t.vx), r0(t.vy), r0(t.a * 100), r0(t.h * 100), Math.ceil(t.vida), t.arma, t.puntos, t.bajas, t.muertes, r0(t.espera * 10), (t.escudo > 0 ? 1 : 0) + (t.visto > 0 ? 2 : 0), r0(t.ret * 10), r0(t.golpe * 10)]),
      B: P.balas.map(b => [r0(b.x), r0(b.y), r0(b.vx), r0(b.vy), ARMAS.indexOf(b.w), b.autor.id, r0(b.queda)]),
      M: P.minas.map(m => [r0(m.x), r0(m.y), m.autor.id, m.arma > 0 ? 1 : 0]) };
    for (const j of this.jugadores) if (j.con && (j.con.dataChannel?.bufferedAmount || 0) < 40000) { this.manda(j, { ...e, E: j.sucesos.splice(0, 60) }); }
  }
  cierra() { this.cerrado = true; clearInterval(this.reloj); this.todos(() => ({ k: 'cierre' })); const p = this.peer; setTimeout(() => p?.destroy(), 300); }
}

// ---------- Invitado ----------
// Copia de la partida que se alimenta de los estados del anfitrion. Predice solo el tanque propio.
class Espejo extends Partida {
  constructor(idMapa, nombres) { super(idMapa, 'normal', nombres.map(nombre => ({ nombre, bot: false }))); this.real = null; }
  aplica(d) {
    this.t = d.t; this.edad = 0;
    d.T.forEach((v, i) => { const t = this.tanques[i]; if (!t) return; const antes = t.vida;
      t.rx = v[0]; t.ry = v[1]; t.rvx = v[2]; t.rvy = v[3]; t.ra = v[4] / 100; t.rh = v[5] / 100; t.vida = v[6]; t.arma = v[7]; t.puntos = v[8]; t.bajas = v[9]; t.muertes = v[10]; t.espera = v[11] / 10;
      t.escudo = v[12] & 1; t.visto = v[12] & 2 ? 1 : 0; t.ret = v[13] / 10; t.golpe = v[14] / 10;
      if (!this.real || (antes <= 0 && t.vida > 0) || Math.hypot(t.x - t.rx, t.y - t.ry) > 180) { t.x = t.rx; t.y = t.ry; t.a = t.ra; t.h = t.rh; } });
    this.real = true;
    this.balas = d.B.map(b => ({ x: b[0], y: b[1], vx: b[2], vy: b[3], w: ARMAS[b[4]], autor: this.tanques[b[5]], queda: b[6] }));
    this.minas = d.M.map(m => ({ x: m[0], y: m[1], autor: this.tanques[m[2]], arma: m[3] }));
    if (d.g >= 0) this.ganador = this.tanques[d.g];
  }
  paso(dt, entradas) {
    if (!this.real || this.ganador) return; this.edad += dt; this.t += dt;
    const e = Math.min(this.edad, .15), k = Math.min(1, dt * 14);
    for (const t of this.tanques) {
      if (t.vida <= 0) { t.espera = Math.max(0, t.espera - dt); continue; }
      const mio = entradas[t.id], px = t.rx + t.rvx * e, py = t.ry + t.rvy * e;
      if (mio) { this.mueve(t, mio, dt); this.encaja(t); const d = Math.hypot(px - t.x, py - t.y), q = Math.hypot(mio.mx, mio.my) < .1 ? .12 : d > 60 ? .1 : .01; t.x += (px - t.x) * q; t.y += (py - t.y) * q; }
      else { t.x += (px - t.x) * k; t.y += (py - t.y) * k; t.vx = t.rvx; t.vy = t.rvy; t.a += dif(t.a, t.ra) * k; t.h += dif(t.h, t.rh) * k; }
    }
    for (const b of this.balas) { b.x += b.vx * dt; b.y += b.vy * dt; }
  }
}
class Invitado {
  constructor(nombre) { this.nombre = nombre; this.q = 0; this.uq = {}; this.P = null; this.id = -1; this.visto = 0; for (const k of ['alCambiar', 'alGirar', 'alEmpezar', 'alCaer', 'alEsperar']) this[k] = () => {}; }
  // El anfitrion puede estar un momento en otra app (iOS congela la pagina): se insiste durante 90 s
  async entra(codigo) {
    this.codigo = codigo; const tope = performance.now() + 90000;
    for (let i = 1; ; i++) {
      try {
        await carga(); if (!this.peer || this.peer.destroyed || this.peer.disconnected) { this.peer?.destroy(); this.peer = await nuevoPeer(undefined); this.peer.on('error', () => {}); }
        if (this.cerrado) throw new Error('cancelado');
        return await this.intento(codigo);
      } catch (e) {
        if (this.cerrado) { this.peer?.destroy(); throw new Error('cancelado'); }
        if (e.message === 'lleno' || performance.now() > tope || (e.message === 'red' && i > 2)) { this.cierra(); throw e; }
        this.alEsperar(e.message); await new Promise(ok => setTimeout(ok, 1000));
      }
    }
  }
  intento(codigo) {
    return new Promise((ok, mal) => {
      const con = this.peer.connect(PREFIJO + codigo, { reliable: false, serialization: 'json', metadata: { nombre: this.nombre } }); let dentro = false;
      if (!con) return mal(new Error('red'));
      const falla = m => { if (dentro) return; clearTimeout(fin); this.peer.off('error', alError); mal(new Error(m)); try { con.close(); } catch {} };
      const alError = e => falla(e.type), fin = setTimeout(() => falla('sin-ruta'), 12000);
      this.peer.on('error', alError);
      con.on('error', () => falla('sin-ruta'));
      con.on('data', d => {
        if (d?.k === 'lleno') return falla('lleno');
        if (!dentro) { if (this.cerrado) return falla('cancelado'); dentro = true; clearTimeout(fin); this.peer.off('error', alError); this.con = con; ok(); }
        this.recibe(d);
      });
      con.on('close', () => { if (dentro) this.cae(); else falla('sin-ruta'); });
    });
  }
  cae() { if (!this.cerrado) { this.cierra(); this.alCaer(); } }
  recibe(d) {
    if (!d || typeof d !== 'object') return; this.visto = performance.now();
    if (d.k === 's') { // los sucesos cuentan aunque el estado llegue desordenado
      if (!this.P || d.n !== this.n) return; this.P.sucesos.push(...d.E); if (d.q > (this.uq.s || 0)) { this.uq.s = d.q; this.P.aplica(d); } return; }
    if (d.q <= (this.uq[d.k] || 0)) return; this.uq[d.k] = d.q;
    if (d.k === 'sala') { this.nombres = d.nombres.map(limpia); this.tu = d.tu; this.alCambiar(this.nombres); }
    if (d.k === 'ruleta') { this.P = null; this.alGirar(d.i); }
    if (d.k === 'empieza') { this.id = d.tu;
      if (this.P && this.n === d.n) { this.P.tanques.forEach((t, i) => t.nombre = limpia(d.nombres[i])); return; }
      this.n = d.n; this.P = new Espejo(d.mapa, d.nombres.map(limpia)); this.alEmpezar(this.P); }
    if (d.k === 'cierre') this.cae();
  }
  envia(e) { const t = performance.now(); if (t - (this.ult || 0) < 32 || !this.con?.open) return; this.ult = t; this.con.send({ k: 'e', q: ++this.q, x: r0(e.mx * 100) / 100, y: r0(e.my * 100) / 100, a: r0(e.a * 1000) / 1000, f: e.fuego ? 1 : 0 }); }
  late() { const t = performance.now(); if (t - (this.ult || 0) > 2000 && this.con?.open) { this.ult = t; this.con.send({ k: 'vivo' }); } }
  cierra() { this.cerrado = true; try { if (this.con?.open) this.con.send({ k: 'adios' }); } catch {} const p = this.peer; setTimeout(() => p?.destroy(), 300); }
}
Object.assign(T, { Anfitrion, Invitado, limpia, LETRAS });
}
