// Datos del juego: reglas, armas y los tres mapas. Sin DOM: sirve igual en navegador y en servidor.
{
const AN = 2400, AL = 1400; // ancho y alto de la arena; la camara muestra unas 1300 x 600 unidades
const VERSION = globalThis.document ? new URL(document.currentScript.src).searchParams.get('v') || 'local' : 'local';

const REGLAS = { meta: 30, baja: 3, muerte: -2, reaparecer: 2.3, previa: 3, escudo: 1.5,
  vida: 100, radio: 26, velocidad: 240, cerca: 110, maximo: 6,
  vistaX: 660, vistaY: 340 } // hasta donde ven los bots: lo mismo que cabe en una pantalla;

// dano, cad (s entre disparos), vel, alc (alcance), n (proyectiles), disp (dispersion en rad), pref (distancia ideal para bots)
const ARMAS = [
  { id: 'canon',    nombre: 'Cañón',         pista: 'Equilibrado',              dano: 34, cad: .5,  vel: 640,  alc: 660,  n: 1, disp: 0,    r: 9,  pref: 330, color: '#ffd23f' },
  { id: 'escopeta', nombre: 'Escopeta',      pista: 'Brutal de cerca',          dano: 13, cad: .85, vel: 720,  alc: 310,  n: 8, disp: .5,   r: 5,  pref: 150, color: '#ff8a3d' },
  { id: 'metra',    nombre: 'Metralleta',    pista: 'Lluvia de balas',          dano: 9,  cad: .1,  vel: 780,  alc: 560,  n: 1, disp: .16,  r: 5,  pref: 300, color: '#ffe98a' },
  { id: 'rebote',   nombre: 'Rebotadora',    pista: 'Rebota 3 veces',           dano: 32, cad: .5,  vel: 580,  alc: 1300, n: 1, disp: 0,    r: 10, pref: 350, rebotes: 3, color: '#4be0a0' },
  { id: 'cohete',   nombre: 'Cohete',        pista: 'Explota en área',          dano: 58, cad: 1.1, vel: 480,  alc: 850,  n: 1, disp: 0,    r: 10, pref: 380, area: 115, color: '#ff5a4d' },
  { id: 'franco',   nombre: 'Francotirador', pista: 'Lento, casi letal',        dano: 80, cad: 1.35,vel: 1500, alc: 950,  n: 1, disp: 0,    r: 6,  pref: 540, color: '#ffffff' },
  { id: 'laser',    nombre: 'Láser',         pista: 'Instantáneo, atraviesa',   dano: 42, cad: .85, vel: 0,    alc: 720,  n: 1, disp: 0,    r: 0,  pref: 420, color: '#ff4fd8' },
  { id: 'fuego',    nombre: 'Lanzallamas',   pista: 'Corto y constante',        dano: 5,  cad: .05, vel: 400,  alc: 240,  n: 1, disp: .4,   r: 13, pref: 130, atraviesa: true, color: '#ff9f1c' },
  { id: 'minas',    nombre: 'Minas',         pista: 'Déjalas y huye',           dano: 90, cad: .8,  vel: 0,    alc: 260,  n: 1, disp: 0,    r: 15, pref: 200, area: 110, color: '#e23b3b' },
  { id: 'guiado',   nombre: 'Misil guiado',  pista: 'Persigue al rival',        dano: 40, cad: 1,   vel: 390,  alc: 850,  n: 1, disp: 0,    r: 9,  pref: 420, area: 60, giro: 3, color: '#8fd3ff' },
];

// Rectangulos [x,y,ancho,alto]; circulos [x,y,radio]; salidas [x,y]. Todo se refleja en los dos ejes.
const espX = a => a.length === 4 ? [AN - a[0] - a[2], a[1], a[2], a[3]] : [AN - a[0], ...a.slice(1)];
const espY = a => a.length === 4 ? [a[0], AL - a[1] - a[3], a[2], a[3]] : [a[0], AL - a[1], ...a.slice(2)];
const espejo = l => [...new Map(l.flatMap(a => [a, espX(a), espY(a), espX(espY(a))]).map(a => [a.join(), a])).values()];

// muros: paran todo. agua: para tanques, deja pasar balas. matas: ocultan a quien esta dentro.
const MAPAS = [
  { id: 'cuarto', nombre: 'Cuarto de juguetes', estilo: 'juguetes', color: '#ffc53d',
    muros: [[1040,500,100,44],[1040,500,44,110],[330,260,44,220],[330,260,160,44],[760,180,220,44],[620,420,44,180],[420,640,48],[860,640,46],[760,330,44],[180,520,42],[1178,0,44,170],[560,60,42]],
    matas: [[180,700,84],[1040,120,70],[900,430,72],[90,330,60]], salidas: [[90,90],[1200,700],[500,560],[1040,340],[90,600]] },
  { id: 'rio', nombre: 'Archipiélago', estilo: 'islas', color: '#25b8cc',
    muros: [[1080,480,240,44],[1010,640,44,120],[330,260,62],[180,480,50],[480,560,58],[520,130,44],[920,300,54],[960,110,42],[400,700,44]],
    agua: [[700,-40,100,220],[700,320,100,310],[1200,230,90]], puentes: [[700,180,100,140],[700,630,100,140]],
    matas: [[90,700,80],[600,420,62],[900,560,64],[1070,380,58]], salidas: [[90,90],[1200,700],[250,600],[880,200],[600,250]] },
  { id: 'base', nombre: 'Base lunar', estilo: 'luna', color: '#8f86e0',
    muros: [[782,-20,36,174],[782,294,36,336],[-20,448,341,36],[461,448,659,36],[260,180,50],[560,300,46],[1080,180,46],[950,250,60,60],[420,700,52],[180,580,120,50],[1080,610,40]],
    agua: [[960,700,50],[420,90,44]], matas: [[680,90,62],[640,600,66],[90,330,60],[1200,330,64]], salidas: [[90,90],[90,700],[1200,90],[1200,700],[690,220]] },
  { id: 'fabrica', nombre: 'Fábrica de bloques', estilo: 'juguetes', color: '#ff7a59',
    muros: [[200,200,300,44],[200,200,44,200],[640,0,44,260],[640,420,44,200],[860,300,240,44],[860,300,44,180],[380,560,180,44],[1000,600,44,200],[1178,100,44,130],[820,700,44],[380,360,44]],
    matas: [[550,340,64],[960,160,70],[110,560,64],[1200,470,70]], salidas: [[90,90],[300,700],[1200,700],[780,120],[780,600]] },
  { id: 'arrecife', nombre: 'Arrecife', estilo: 'islas', color: '#4fc98a',
    muros: [[1200,380,50],[960,440,52],[560,700,56],[200,640,50],[180,190,140,44],[620,90,44],[1080,150,240,44],[620,430,44]],
    agua: [[1200,700,170],[420,380,120],[800,220,90],[760,600,80]], matas: [[1000,260,66],[560,560,62],[940,620,58],[120,400,66]], salidas: [[90,90],[90,640],[1200,60],[960,560],[640,300]] },
  { id: 'crateres', nombre: 'Cráteres', estilo: 'luna', color: '#e58ad0',
    muros: [[600,150,50],[960,700,46],[460,500,110,50],[980,280,44],[140,420,44]],
    agua: [[400,300,100],[820,180,84],[1200,700,140],[700,560,100],[200,620,70],[1200,330,80],[1000,480,50]],
    matas: [[570,380,66],[1000,100,66],[250,120,60],[860,390,60]], salidas: [[70,70],[420,700],[1200,520],[1200,120],[860,640]] },
].map(m => ({ puentes: [], ...m, ...Object.fromEntries(['muros', 'agua', 'puentes', 'matas', 'salidas'].map(k => [k, espejo(m[k] || [])])) }));

globalThis.TANQUES = { AN, AL, REGLAS, ARMAS, MAPAS, VERSION };
}
