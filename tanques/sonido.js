// Sonido sintetizado con WebAudio: sin archivos. Efectos segun distancia a la camara y musica suave generada.
{
const T = globalThis.TANQUES, lee = k => { try { return localStorage.getItem('tanques-' + k); } catch { return null; } };
let ctx = null, fx, mus, ruido, reloj = null, paso = 0, prox = 0, juego = false, ultimos = {};
const S = { efectos: lee('efectos') !== '0', musica: lee('musica') !== '0' };
function arranca() {
  if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination); fx = ctx.createGain(); mus = ctx.createGain(); fx.connect(comp); mus.connect(comp); fx.gain.value = S.efectos ? .5 : 0; mus.gain.value = S.musica ? .16 : 0;
    ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    prox = ctx.currentTime + .1; reloj = setInterval(compas, 60); }
  if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
}
// El navegador solo permite sonar tras un toque
for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, arranca, { passive: true });
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else ctx.resume().catch(() => {}); });
function salida(vol, pan, t, dur, destino = fx) { const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(destino); } else g.connect(destino); return g; }
function tono(tipo, f0, f1, dur, vol, pan = 0, ret = 0) { const t = ctx.currentTime + ret, o = ctx.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); o.connect(salida(vol, pan, t, dur)); o.start(t); o.stop(t + dur); }
function soplo(f0, f1, dur, vol, pan = 0, tipo = 'lowpass') { const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = ruido; f.type = tipo; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); s.connect(f); f.connect(salida(vol, pan, t, dur)); s.start(t, Math.random() * .5); s.stop(t + dur); }
const DISPARO = {
  comun: (v, p) => { tono('square', 320, 90, .12, .22 * v, p); soplo(2600, 300, .1, .3 * v, p); }, canon: (v, p) => { tono('square', 240, 60, .16, .26 * v, p); soplo(1800, 200, .14, .35 * v, p); },
  escopeta: (v, p) => { soplo(3200, 250, .24, .6 * v, p); tono('triangle', 160, 45, .16, .3 * v, p); }, metra: (v, p) => soplo(4200, 900, .06, .3 * v, p), rebote: (v, p) => tono('sine', 300, 760, .13, .32 * v, p),
  cohete: (v, p) => { soplo(500, 1900, .4, .4 * v, p); }, franco: (v, p) => { soplo(6000, 400, .32, .6 * v, p); tono('sawtooth', 700, 70, .2, .2 * v, p); }, laser: (v, p) => tono('sawtooth', 1500, 180, .22, .2 * v, p),
  fuego: (v, p) => soplo(900, 500, .12, .16 * v, p), minas: () => {}, guiado: (v, p) => { tono('triangle', 380, 820, .28, .22 * v, p); soplo(700, 1600, .3, .22 * v, p); },
};
const EFECTO = {
  boom: (v, p) => { soplo(1300, 60, .55, .9 * v, p); tono('sine', 130, 32, .45, .7 * v, p); }, anula: (v, p) => { tono('square', 1300, 500, .07, .12 * v, p); soplo(5000, 1800, .07, .25 * v, p, 'highpass'); },
  toc: (v, p) => { tono('triangle', 210, 120, .07, .3 * v, p); soplo(1400, 500, .05, .22 * v, p); }, rota: (v, p) => { soplo(2400, 250, .28, .55 * v, p); tono('square', 170, 60, .16, .16 * v, p); }, chispa: (v, p) => soplo(4200, 2200, .05, .12 * v, p, 'bandpass'),
  mina: (v, p) => { tono('sine', 520, 260, .1, .22 * v, p); }, toma: (v, p) => [523, 659, 784].forEach((f, i) => tono('triangle', f, f, .16, .26 * v, p, i * .06)), vida: (v, p) => [440, 660].forEach((f, i) => tono('sine', f, f, .2, .3 * v, p, i * .08)),
  golpe: () => { tono('sawtooth', 150, 70, .12, .22); }, baja: () => [523, 784, 1047].forEach((f, i) => tono('square', f, f, .15, .13, 0, i * .07)), muerte: () => [392, 311, 233, 155].forEach((f, i) => tono('triangle', f, f * .94, .24, .32, 0, i * .13)),
  cuenta: () => tono('square', 440, 440, .12, .12), ya: () => tono('square', 880, 880, .3, .14), clic: () => tono('triangle', 620, 420, .06, .22), tic: () => tono('square', 950, 700, .03, .1), entrega: () => [784, 988, 784, 988].forEach((f, i) => tono('sine', f, f, .16, .2, 0, i * .12)),
  erupcion: () => { soplo(220, 50, 1.5, .8); tono('sine', 55, 30, 1.3, .5); }, victoria: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tono('square', f, f, .28, .14, 0, i * .11)), derrota: () => [440, 392, 330, 262].forEach((f, i) => tono('triangle', f, f, .34, .28, 0, i * .18)),
};
// Volumen y lado segun la distancia al centro de la camara
function donde(x, y, cam) { if (!cam || x === undefined) return [1, 0]; const dx = x - cam.x, dy = y - cam.y, d = Math.hypot(dx, dy); return [Math.max(0, 1 - d / 1000) ** 1.4, Math.max(-.8, Math.min(.8, dx / 750))]; }
function suena(tabla, n, x, y, cam) { if (!ctx || ctx.state !== 'running' || !S.efectos || !tabla[n]) return; const [v, p] = donde(x, y, cam); if (v < .04) return; const t = ctx.currentTime; if (t - (ultimos[n] || 0) < .035) return; ultimos[n] = t; tabla[n](v, p); }

// ---------- Musica: cuatro acordes, bajo y punteo pentatonico al azar ----------
const nota = n => 440 * 2 ** ((n - 69) / 12), ACORDES = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 67]], PENTA = [69, 72, 74, 76, 79, 81];
function voz(tipo, n, t, dur, vol, corte = 1400) { const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = tipo; o.frequency.value = nota(n); f.type = 'lowpass'; f.frequency.value = corte; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.4, dur * .25)); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(f); f.connect(g); g.connect(mus); o.start(t); o.stop(t + dur + .05); }
function compas() {
  if (ctx.state !== 'running') return; if (prox < ctx.currentTime - .5) prox = ctx.currentTime + .05;
  while (prox < ctx.currentTime + .25) { const corchea = 60 / (juego ? 104 : 82) / 2, ac = ACORDES[(paso / 16 | 0) % 4], q = paso % 16;
    if (S.musica) { if (q === 0) ac.forEach(n => voz('triangle', n, prox, corchea * 16.5, .16, 900)); if (q % 4 === 0 || (juego && q % 8 === 6)) voz('sine', ac[0] - 12 - (ac[0] > 54 ? 12 : 0), prox, corchea * 2.4, .5, 500);
      if (Math.random() < (juego ? .34 : .26)) voz('triangle', PENTA[Math.random() * PENTA.length | 0], prox, corchea * 2.2, .2, 2400);
      if (juego && q % 2) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = ruido; f.type = 'highpass'; f.frequency.value = 7000; s.connect(f); f.connect(salida(.1, 0, prox, .05, mus)); s.start(prox, 0, .06); } }
    prox += corchea; paso++; }
}
T.sonido = { disparo: (id, x, y, cam) => suena(DISPARO, id, x, y, cam), efecto: (n, x, y, cam) => suena(EFECTO, n, x, y, cam), enJuego: v => { juego = v; }, estado: S, ctx: () => ctx,
  pon(k, v) { S[k] = v; try { localStorage.setItem('tanques-' + k, v ? '1' : '0'); } catch {} if (ctx) (k === 'musica' ? mus : fx).gain.setTargetAtTime(v ? (k === 'musica' ? .16 : .5) : 0, ctx.currentTime, .05); } };
}
