// Plan B cuando dos moviles no logran hablarse directamente: los mismos mensajes, a traves de
// servidores MQTT publicos y gratuitos. Cliente MQTT 3.1.1 minimo (QoS 0) sobre WebSocket.
{
const T = globalThis.TANQUES, enc = new TextEncoder(), dec = new TextDecoder();
T.RELES = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const RAIZ = 'tanques-azar-' + T.VERSION + '/', azar = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');
const texto = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const paquete = (tipo, cuerpo) => { const n = []; let l = cuerpo.length; do { let b = l % 128; l = l / 128 | 0; if (l) b |= 128; n.push(b); } while (l); const u = new Uint8Array(1 + n.length + cuerpo.length); u[0] = tipo; u.set(n, 1); u.set(cuerpo, 1 + n.length); return u; };

class Mqtt {
  constructor(url, tema, alMensaje, alListo = () => {}) { Object.assign(this, { url, tema, alMensaje, alListo, listo: false }); this.abre(); this.reloj = setInterval(() => { if (this.listo) this.crudo(paquete(0xC0, [])); }, 20000); }
  abre() {
    if (this.cerrado) return; this.listo = false; let buf = new Uint8Array(0), ws;
    try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch { return; }
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => ws.send(paquete(0x10, [...texto('MQTT'), 4, 2, 0, 60, ...texto('ta' + azar())]));
    ws.onmessage = e => { if (ws !== this.ws) return; const m = new Uint8Array(e.data), j = new Uint8Array(buf.length + m.length); j.set(buf); j.set(m, buf.length); buf = j;
      for (;;) { let l = 0, k = 1, mul = 1, b; do { if (k >= buf.length) return; b = buf[k++]; l += (b & 127) * mul; mul *= 128; } while (b & 128); if (buf.length < k + l) return;
        const tipo = buf[0] >> 4, c = buf.slice(k, k + l); buf = buf.slice(k + l);
        if (tipo === 2) { if (c[1] !== 0) return ws.close(); ws.send(paquete(0x82, [0, 1, ...texto(this.tema), 0])); }
        if (tipo === 9 && c[2] !== 128) { this.listo = true; this.alListo(); }
        if (tipo === 3) { const t = (c[0] << 8) + c[1]; let d; try { d = JSON.parse(dec.decode(c.slice(2 + t))); } catch { continue; } this.alMensaje(d); } } };
    ws.onclose = () => { if (ws === this.ws) { this.listo = false; setTimeout(() => { if (ws === this.ws) this.abre(); }, 1500); } };
  }
  crudo(p) { if (this.ws?.readyState === 1) this.ws.send(p); }
  publica(tema, d) { if (this.listo) this.crudo(paquete(0x30, [...texto(tema), ...enc.encode(JSON.stringify(d))])); }
  // Tras volver de otra app el socket puede estar muerto: se abre otro
  renueva() { const v = this.ws; this.abre(); try { v?.close(); } catch {} }
  cierra() { this.cerrado = true; this.listo = false; clearInterval(this.reloj); const v = this.ws; this.ws = null; setTimeout(() => { try { v?.close(); } catch {} }, 200); }
}

// Misma forma que una conexion de PeerJS: open, send, close, on
class Tubo {
  constructor(mq, tema, sobre) { Object.assign(this, { mq, tema, sobre, oyentes: {}, open: true, rele: true }); }
  get dataChannel() { return { bufferedAmount: this.mq.ws?.bufferedAmount || 0 }; }
  on(k, f) { (this.oyentes[k] ||= []).push(f); }
  emite(k, d) { for (const f of this.oyentes[k] || []) f(d); }
  send(d) { if (this.open) this.mq.publica(this.tema, this.sobre(d)); }
  close() { if (this.open) { this.open = false; this.emite('close'); } }
}

// Anfitrion: escucha en todos los reles; alLlegar(tubo) por cada invitado nuevo
T.releAnfitrion = (codigo, alLlegar) => {
  const tubos = new Map();
  const mqs = T.RELES.map(url => { const mq = new Mqtt(url, RAIZ + codigo + '/h', m => {
    if (!m || typeof m.de !== 'string' || !/^[0-9a-f]{16}$/.test(m.de) || !m.d) return; let t = tubos.get(m.de);
    if (m.d.k === 'hola') { if (t?.open) return t.mq === mq ? t.emite('repite') : undefined; if (tubos.size > 60) tubos.clear();
      t = new Tubo(mq, RAIZ + codigo + '/' + m.de, d => d); t.metadata = { nombre: m.d.nombre, yo: m.de }; tubos.set(m.de, t); alLlegar(t); t.emite('open'); return; }
    if (t?.open && t.mq === mq) t.emite('data', m.d); }); return mq; });
  return { listo: () => mqs.some(m => m.listo), renueva: () => mqs.forEach(m => m.renueva()), cierra: () => mqs.forEach(m => m.cierra()) };
};
// Invitado: saluda por todos los reles hasta que alguno conteste
T.releInvitado = (codigo, yo, nombre, alConectar) => {
  let elegido = null; const tubos = [];
  const mqs = T.RELES.map(url => { const mq = new Mqtt(url, RAIZ + codigo + '/' + yo, d => { if (!elegido) { elegido = tubo; alConectar(tubo, d); mqs.forEach(m => m !== mq && m.cierra()); } else if (elegido === tubo) tubo.emite('data', d); }, () => saluda());
    const tubo = new Tubo(mq, RAIZ + codigo + '/h', d => ({ de: yo, d })); tubos.push(tubo); return mq; });
  const saluda = () => { if (!elegido) for (const t of tubos) t.send({ k: 'hola', nombre }); }, reloj = setInterval(saluda, 1500);
  return { listo: () => mqs.some(m => m.listo), renueva: () => mqs.forEach(m => !m.cerrado && m.renueva()), cierra: () => { clearInterval(reloj); mqs.forEach(m => m.cierra()); } };
};
T.idAzar = azar;
}
