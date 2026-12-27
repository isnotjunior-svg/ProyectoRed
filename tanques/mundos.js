// Datos del juego: reglas, armas, mejoras y mapas. Sin DOM: sirve igual en navegador y en servidor.
{
const AN = 4080, AL = 2400; // ancho y alto de la arena; la camara muestra unas 1300 x 600 unidades
const VERSION = globalThis.document ? new URL(document.currentScript.src).searchParams.get('v') || 'local' : 'local';

// maximo: personas por sala; total: tanques en la arena contando bots; botin: puntos extra por tumbar al lider
const REGLAS = { meta: 30, baja: 3, muerte: -2, botin: 2, reaparecer: 2.3, previa: 3, escudo: 2.2,
  vida: 100, radio: 26, velocidad: 240, cerca: 110, maximo: 6, total: 10, vistaX: 560, vistaY: 275, lava: 26, entrega: 38 };

// dano, cad (s entre disparos), vel, alc (alcance), n (proyectiles), disp (dispersion en rad), pref (distancia ideal para bots)
const ARMAS = [
  { id: 'canon',    nombre: 'Cañón',         pista: 'Equilibrado',              dano: 34, cad: .5,  vel: 640,  alc: 660,  n: 1, disp: 0,    r: 9,  pref: 330, color: '#ffd23f' },
  { id: 'escopeta', nombre: 'Escopeta',      pista: 'Brutal de cerca',          dano: 11, cad: .85, vel: 720,  alc: 310,  n: 8, disp: .5,   r: 5,  pref: 150, color: '#ff8a3d' },
  { id: 'metra',    nombre: 'Metralleta',    pista: 'Lluvia de balas',          dano: 9,  cad: .1,  vel: 780,  alc: 560,  n: 1, disp: .16,  r: 5,  pref: 300, color: '#ffe98a' },
  { id: 'rebote',   nombre: 'Rebotadora',    pista: 'Rebota 3 veces',           dano: 32, cad: .5,  vel: 580,  alc: 1300, n: 1, disp: 0,    r: 10, pref: 350, rebotes: 3, color: '#4be0a0' },
  { id: 'cohete',   nombre: 'Cohete',        pista: 'Explota en área',          dano: 64, cad: 1.1, vel: 450,  alc: 850,  n: 1, disp: 0,    r: 10, pref: 380, area: 115, color: '#ff5a4d' },
  { id: 'franco',   nombre: 'Francotirador', pista: 'Lento, casi letal',        dano: 75, cad: 1.35,vel: 1500, alc: 950,  n: 1, disp: 0,    r: 6,  pref: 540, color: '#ffffff' },
  { id: 'laser',    nombre: 'Láser',         pista: 'Instantáneo, atraviesa',   dano: 38, cad: .85, vel: 0,    alc: 720,  n: 1, disp: 0,    r: 0,  pref: 420, color: '#ff4fd8' },
  { id: 'fuego',    nombre: 'Lanzallamas',   pista: 'Corto y constante',        dano: 6,  cad: .05, vel: 400,  alc: 285,  n: 1, disp: .4,   r: 13, pref: 130, atraviesa: true, color: '#ff9f1c' },
  { id: 'minas',    nombre: 'Minas',         pista: 'Déjalas y huye',           dano: 95, cad: .8,  vel: 0,    alc: 260,  n: 1, disp: 0,    r: 15, pref: 200, area: 130, color: '#e23b3b' },
  { id: 'guiado',   nombre: 'Misil guiado',  pista: 'Lento: se puede derribar',        dano: 48, cad: 1,   vel: 330,  alc: 850,  n: 1, disp: 0,    r: 9,  pref: 420, area: 80, giro: 3, color: '#8fd3ff' },
  { id: 'comun',    nombre: 'Cañón común',   pista: 'Mejóralo con cajas',       dano: 25, cad: .5,  vel: 660,  alc: 680,  n: 1, disp: 0,    r: 9,  pref: 330, color: '#ffd23f' },
];
const COMUN = ARMAS.length - 1; // las demas son las diez del modo Armas al azar


// Las permanentes se acumulan hasta max; al morir se suelta una. Las temporales duran dur segundos.
const MEJORAS = [
  { id: 'cadencia', nombre: 'Más cadencia',   pista: 'Disparas más rápido',         max: 3, color: '#ffb21a' },
  { id: 'dano',     nombre: 'Más daño',       pista: 'Tus disparos pegan más',      max: 3, color: '#ff5a4d' },
  { id: 'doble',    nombre: 'Doble cañón',    pista: 'Dos balas por disparo',       max: 1, color: '#ff8a3d' },
  { id: 'trasero',  nombre: 'Cañón trasero',  pista: 'También disparas hacia atrás',max: 1, color: '#a15cff' },
  { id: 'minas',    nombre: 'Minas',          pista: 'Usa el botón de mina',        max: 3, color: '#d9304a' },
  { id: 'blindaje', nombre: 'Blindaje',       pista: 'Más vida máxima',             max: 2, color: '#6f86b8' },
  { id: 'motor',    nombre: 'Motor',          pista: 'Te mueves más rápido',        max: 2, color: '#19c2a0' },
  { id: 'rebote',   nombre: 'Balas de goma',  pista: 'Tus balas rebotan',           max: 1, color: '#4be0a0' },
  { id: 'escudo',   nombre: 'Escudo',         pista: 'Absorbe daño',                dur: 14, color: '#35b8ff' },
  { id: 'turbo',    nombre: 'Turbo',          pista: 'Velocidad extra',             dur: 7,  color: '#19c2a0' },
  { id: 'furia',    nombre: 'Furia',          pista: 'Doble cadencia',              dur: 7,  color: '#ff4fd8' },
  { id: 'vida',     nombre: 'Reparación',     pista: 'Recuperas vida',              dur: 0,  color: '#43c463' },
  { id: 'especial', nombre: 'Arma especial',  pista: 'Un arma distinta, por tiempo',dur: 12, color: '#8d63e8' },
];
const PERM = 8, TMP = { escudo: 0, turbo: 1, furia: 2, vida: 3, especial: 4 };
const CAJAS = [ { vida: 170, lado: 64, vuelve: 32 }, { vida: 125, lado: 64, vuelve: 24 }, { vida: 340, lado: 96, vuelve: 0 }, { vida: 30, lado: 52, vuelve: 28 } ]; // marron, amarilla, entrega, barril

// Rectangulos [x,y,ancho,alto]; circulos [x,y,radio]. Se define media arena y la otra media es la misma girada 180 grados.
// muros: paran todo. agua: para tanques. lava: se puede pisar, pero quema. matas: ocultan. zonas: solo color del suelo.
const giro = a => a.length >= 4 && typeof a[3] === 'number' ? [AN - a[0] - a[2], AL - a[1] - a[3], a[2], a[3], ...a.slice(4)] : [AN - a[0], AL - a[1], ...a.slice(2)];
const doble = l => [...new Map(l.flatMap(a => [a, giro(a)]).map(a => [a.join(), a])).values()];
const lejos = (m, x, y) => m.length === 3 ? Math.hypot(x - m[0], y - m[1]) - m[2] : Math.hypot(x - Math.max(m[0], Math.min(m[0] + m[2], x)), y - Math.max(m[1], Math.min(m[1] + m[3], y)));
// Los mapas se escriben sobre 3400 x 2000 y se estiran a AN x AL: muros mas largos con el mismo grosor g, rocas del mismo tamano y mas separadas
const E = AN / 3400, largo = (l, g) => l <= g ? l : (l - g) * E + g;
const estira = (a, g) => a.length === 3 ? [a[0] * E, a[1] * E, a[2]] : [a[0] * E, a[1] * E, largo(a[2], g), largo(a[3], g)];
const entero = a => a.map(v => typeof v === 'number' ? v * E : v);
const ARBOL = 34; // radio de tronco que se dibuja como arbol
const MAPAS = [
  { id: 'bloques', nombre: 'Ciudad de bloques', estilo: 'juguetes', color: '#ffc53d', semilla: 11,
    muros: [[240,220,560,44],[240,220,44,440],[240,616,210,44],[590,616,210,44],[756,220,44,140],[756,500,44,160],[500,264,44,130],
      [260,1240,240,44],[640,1240,260,44],[260,1240,44,180],[260,1560,44,200],[260,1716,640,44],[856,1240,44,160],[856,1540,44,220],[560,1500,44,216],
      [1480,780,140,44],[1480,780,44,140],[1480,1080,44,140],[1480,1176,140,44],
      [1040,300,44,300],[980,860,220,44],[1080,1060,44,180],[1240,1500,300,44],[1300,200,220,44],[560,940,60],[240,900,50],[1100,1800,50],[1380,480,52]],
    matas: [[110,1000,90],[960,120,80],[1160,1420,78],[1570,340,80],[640,1880,80]],
    zonas: [[262,242,516,396,'#f79c8b'],[282,1262,596,476,'#8fc1f5'],[0,960,3400,80,'#d3d6e2'],[1660,0,80,2000,'#d3d6e2'],[1700,1000,330,'#d3d6e2']] },
  { id: 'rio', nombre: 'Río de arena', estilo: 'islas', color: '#25b8cc', semilla: 5,
    muros: [[300,1180,200,44],[660,1180,200,44],[300,1180,44,180],[300,1500,44,200],[300,1656,560,44],[816,1180,44,160],[816,1480,44,220],[580,1420,46],
      [300,300,84],[600,460,52],[1250,300,92],[1200,700,62],[1350,1250,72],[1080,1500,62],[1500,1700,84],[160,960,56],[1450,560,50],[1060,1000,52],[1280,930,170,44]],
    agua: [[900,-40,110,380],[900,480,110,310],[640,690,370,100],[-40,690,540,100],[1700,1000,150]], puentes: [[900,340,110,140],[500,690,140,100]],
    matas: [[700,250,82],[130,500,72],[1150,1200,90],[1000,1850,82],[1600,300,82],[140,1400,72],[1480,960,70]],
    zonas: [[322,1202,516,476,'#e9c98f'],[1700,1000,300,'#cfe3a0']] },
  { id: 'volcan', nombre: 'Bosque de volcanes', estilo: 'volcan', color: '#ff7a59', semilla: 23, arboles: [80,1180,900,1920],
    muros: [[560,520,150],[1700,1000,180],[1060,180,420,50],[1060,180,50,150],[1060,470,50,110],[1060,530,180,50],[1370,530,110,50],[1430,180,50,400],
      [280,260,72],[190,720,62],[760,1000,72],[1300,860,62],[1050,1220,84],[420,1000,52],[1500,1600,70]],
    lava: [[830,560,80],[930,650,70],[1700,1330,100],[1250,1480,90],[1330,1400,60],[380,760,60]],
    matas: [[120,460,84],[860,180,84],[1560,420,80],[980,1500,90],[300,1080,80],[1240,1800,90]],
    zonas: [[560,520,300,'#6d6a60'],[1700,1000,400,'#6d6a60'],[1085,205,370,350,'#7d786b']] },
].map(m => {
  const azar = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(m.semilla * 7919);
  const g = m.estilo === 'volcan' ? 50 : 44;
  m = { ...m, muros: m.muros.map(a => estira(a, g)), lava: (m.lava || []).map(a => estira(a, g)), matas: m.matas.map(a => estira(a, g)), agua: (m.agua || []).map(entero), puentes: (m.puentes || []).map(entero), zonas: m.zonas.map(entero), arboles: m.arboles && entero(m.arboles) };
  const r = { ...m }; for (const k of ['muros', 'agua', 'lava', 'puentes', 'matas', 'zonas']) r[k] = doble(m[k] || []);
  const cerca = (x, y) => Math.min(x, y, AN - x, AL - y, ...[...r.muros, ...r.agua, ...r.lava].map(o => lejos(o, x, y)));
  if (m.arboles) { const [x0, y0, x1, y1] = m.arboles; for (let i = 0, n = 0; i < 900 && n < 17; i++) { const x = Math.round(x0 + azar() * (x1 - x0)), y = Math.round(y0 + azar() * (y1 - y0)); if (cerca(x, y) > 135) { n++; r.muros.push([x, y, ARBOL], giro([x, y, ARBOL])); } } }
  // Salidas, cajas y barriles: repartidos con semilla fija, iguales en todos los moviles
  const pon = (veces, cond, hace) => { for (let i = 0, n = 0; i < 4000 && n < veces; i++) { const x = Math.round(60 + azar() * (AN / 2 - 60)), y = Math.round(60 + azar() * (AL - 120)); if (cond(x, y)) { hace(x, y); n++; } } };
  r.salidas = []; r.cajas = []; const d = (l, x, y) => Math.min(9999, ...l.map(o => Math.hypot((o.x ?? o[0]) - x, (o.y ?? o[1]) - y)));
  const mete = (x, y, tipo) => { r.cajas.push({ x, y, tipo }); const [a, b] = giro([x, y]); r.cajas.push({ x: a, y: b, tipo }); };
  pon(7, (x, y) => cerca(x, y) > 60 && d(r.salidas, x, y) > 520, (x, y) => r.salidas.push([x, y], giro([x, y])));
  const libre = (x, y, sep) => cerca(x, y) > 100 && d(r.salidas, x, y) > 120 && d(r.cajas, x, y) > sep;
  pon(16, (x, y) => libre(x, y, 150) && d(r.cajas.filter(c => c.tipo === 1), x, y) > 290, (x, y) => mete(x, y, 1));
  pon(9, (x, y) => libre(x, y, 170) && libre(x + 64, y, 170), (x, y) => { mete(x, y, 0); mete(x + 64, y, 0); if (azar() < .5 && cerca(x, y + 64) > 90) mete(x, y + 64, 0); });
  pon(4, (x, y) => libre(x, y, 160), (x, y) => mete(x, y, 3));
  return r;
});

globalThis.TANQUES = { AN, AL, REGLAS, ARMAS, COMUN, MEJORAS, PERM, TMP, CAJAS, MAPAS, ARBOL, VERSION };
}
