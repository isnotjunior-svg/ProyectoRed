// Datos del juego: reglas, armas y los tres mapas. Sin DOM: sirve igual en navegador y en servidor.
{
const AN = 1440, AL = 720; // ancho y alto de la arena: cabe entera en pantalla horizontal

const REGLAS = { meta: 30, baja: 3, muerte: -2, reaparecer: 2.5, escudo: 1.5,
  vida: 100, radio: 26, velocidad: 215, cerca: 110, maximo: 6 };

// dano, cad (s entre disparos), vel, alc (alcance), n (proyectiles), disp (dispersion en rad), pref (distancia ideal para bots)
const ARMAS = [
  { id: 'canon',    nombre: 'Cañón',         pista: 'Equilibrado',              dano: 34, cad: .5,  vel: 640,  alc: 660,  n: 1, disp: 0,    r: 9,  pref: 330, color: '#ffd23f' },
  { id: 'escopeta', nombre: 'Escopeta',      pista: 'Brutal de cerca',          dano: 13, cad: .85, vel: 720,  alc: 310,  n: 8, disp: .5,   r: 5,  pref: 150, color: '#ff8a3d' },
  { id: 'metra',    nombre: 'Metralleta',    pista: 'Lluvia de balas',          dano: 9,  cad: .1,  vel: 780,  alc: 560,  n: 1, disp: .16,  r: 5,  pref: 300, color: '#ffe98a' },
  { id: 'rebote',   nombre: 'Rebotadora',    pista: 'Rebota 3 veces',           dano: 32, cad: .5,  vel: 580,  alc: 1300, n: 1, disp: 0,    r: 10, pref: 350, rebotes: 3, color: '#4be0a0' },
  { id: 'cohete',   nombre: 'Cohete',        pista: 'Explota en área',          dano: 58, cad: 1.1, vel: 480,  alc: 850,  n: 1, disp: 0,    r: 10, pref: 380, area: 115, color: '#ff5a4d' },
  { id: 'franco',   nombre: 'Francotirador', pista: 'Lento, casi letal',        dano: 80, cad: 1.35,vel: 1500, alc: 1200, n: 1, disp: 0,    r: 6,  pref: 540, color: '#ffffff' },
  { id: 'laser',    nombre: 'Láser',         pista: 'Instantáneo, atraviesa',   dano: 42, cad: .85, vel: 0,    alc: 720,  n: 1, disp: 0,    r: 0,  pref: 420, color: '#ff4fd8' },
  { id: 'fuego',    nombre: 'Lanzallamas',   pista: 'Corto y constante',        dano: 5,  cad: .05, vel: 400,  alc: 240,  n: 1, disp: .4,   r: 13, pref: 130, atraviesa: true, color: '#ff9f1c' },
  { id: 'minas',    nombre: 'Minas',         pista: 'Déjalas y huye',           dano: 90, cad: .8,  vel: 0,    alc: 260,  n: 1, disp: 0,    r: 15, pref: 200, area: 110, color: '#e23b3b' },
  { id: 'guiado',   nombre: 'Misil guiado',  pista: 'Persigue al rival',        dano: 40, cad: 1,   vel: 390,  alc: 1000, n: 1, disp: 0,    r: 9,  pref: 420, area: 60, giro: 3, color: '#8fd3ff' },
];

// Rectangulos [x,y,ancho,alto]; circulos [x,y,radio]; salidas [x,y]. Todo se refleja en los dos ejes.
const espX = a => a.length === 4 ? [AN - a[0] - a[2], a[1], a[2], a[3]] : [AN - a[0], ...a.slice(1)];
const espY = a => a.length === 4 ? [a[0], AL - a[1] - a[3], a[2], a[3]] : [a[0], AL - a[1], ...a.slice(2)];
const espejo = l => [...new Map(l.flatMap(a => [a, espX(a), espY(a), espX(espY(a))]).map(a => [a.join(), a])).values()];

// muros: paran todo. agua: para tanques, deja pasar balas. matas: ocultan a quien esta dentro.
const MAPAS = [
  { id: 'cuarto', nombre: 'Cuarto de juguetes', estilo: 'juguetes', color: '#ffc53d',
    muros: [[560,220,110,44],[560,220,44,80],[220,130,44,150],[400,360,42],[400,110,40],[698,0,44,110]],
    agua: [], matas: [[95,360,74],[560,62,60]], salidas: [[70,70],[320,360],[640,60]] },
  { id: 'rio', nombre: 'Archipiélago', estilo: 'islas', color: '#25b8cc',
    muros: [[210,200,52],[330,360,44],[640,220,160,44]],
    agua: [[430,-40,90,170],[430,250,90,220]], puentes: [[430,130,90,120]],
    matas: [[610,90,60],[95,360,74]], salidas: [[70,70],[600,360],[330,60]] },
  { id: 'base', nombre: 'Base lunar', estilo: 'luna', color: '#8f86e0',
    muros: [[462,-20,36,140],[462,240,36,240],[-20,342,190,36],[290,342,208,36],[498,342,162,36],[230,180,40],[720,180,40]],
    agua: [], matas: [[370,70,58]], salidas: [[70,70],[590,70]] },
  { id: 'fabrica', nombre: 'Fábrica de bloques', estilo: 'juguetes', color: '#ff7a59',
    muros: [[180,160,160,44],[180,160,44,124],[470,0,44,170],[470,300,44,120],[620,200,200,44],[720,360,34]],
    agua: [], matas: [[300,360,66],[600,62,56]], salidas: [[70,70],[560,360],[720,60]] },
  { id: 'arrecife', nombre: 'Arrecife', estilo: 'islas', color: '#4fc98a',
    muros: [[550,360,40],[720,110,44],[180,360,50],[170,110,90,44]],
    agua: [[720,360,120],[360,180,80]], matas: [[540,110,62],[330,360,62]], salidas: [[70,70],[450,360],[620,50]] },
  { id: 'crateres', nombre: 'Cráteres', estilo: 'luna', color: '#e58ad0',
    muros: [[720,110,46],[540,345,80,30],[120,360,40]],
    agua: [[300,360,70],[500,170,62],[720,360,90],[180,130,50]], matas: [[340,80,54]], salidas: [[60,60],[430,360],[620,50]] },
].map(m => ({ puentes: [], ...m, ...Object.fromEntries(['muros', 'agua', 'puentes', 'matas', 'salidas'].map(k => [k, espejo(m[k] || [])])) }));

globalThis.TANQUES = { AN, AL, REGLAS, ARMAS, MAPAS };
}
