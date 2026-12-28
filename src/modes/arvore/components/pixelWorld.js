/* =========================================================
   SANTUÁRIO EM PIXEL ART — desenhos do mundo
   Tudo é desenhado em "pixels de arte" (1 unidade = 1 pixel do
   desenho, do mesmo tamanho dos pixels do personagem) numa tela
   pequena que depois é ampliada sem borrar.
   - Fora: céu, fundo com profundidade, chão e a Árvore-casa gigante.
   - Dentro do tronco: 2 andares ligados por uma escada.
========================================================= */

export const VH = 240; // altura da tela em pixels de arte
export const GROUND = 196; // onde o chão começa (fora)
export const OUT_W = 4500; // mapa de fora (com o lago grande)
export const TX = 2200; // centro da árvore
export const IN_W = 440;
export const HOUSE_W = 676; // a casa inteira: embaixo a sala e a cozinha, em cima o quarto e a biblioteca
export const KITCHEN_R = 652;
export const BOARD_X = 566; // bancada com a tábua e a faca
export const MORTAR_X = 618;
export const FLOOR1 = 212;
export const FLOOR2 = 120;
export const LADDER_X = 394; // escada entre a sala e a cozinha
export const DOOR_X = 337; // porta no meio da casa
export const SKYLIGHT_X = 337; // claraboia do teto
export const CHEST_X = 291; // baú: embaixo do quadro, à esquerda da porta
export const CLOCK_X = 76;
export const CELLAR = 340; // chão do porão (embaixo da casa)
export const CELLAR_TOP = FLOOR1 + 32;
export const CELLAR_X = 170; // alçapão e escada do porão
export const CELLAR_W = HOUSE_W;
export const CELLAR_R = KITCHEN_R;
export const FAR = 0.3;
export const MID = 0.55;
export const PAD = 172; // espaço acima da tela (copa e céu em telas altas)
export const FAR_PAD = 300; // o fundo de longe sobe mais: a copa da árvore da vila passa do PAD
export const BOT = 152; // parede e chão a mais embaixo, dentro de casa (telas altas)
export const DEEPER = 240; // do lado de fora a terra desce bem mais: a câmera vai até o fim dela
export const OUT_VB = VH + BOT + DEEPER; // fim da terra do lado de fora
const VB = OUT_VB;

export const SCENES = {
  campo: { name: 'Campo', desc: 'Grama e colinas até o horizonte', bounds: [120, 4380] },
  ilha: { name: 'Ilha voadora', desc: 'Três ilhas entre as nuvens, ligadas por pontes de corda', bounds: [60, 4380], islands: [[30, 1160], [1250, 3580], [3680, 4430]], focus: 3700 },
  praia: { name: 'Praia', desc: 'Tudo na areia, com o mar, o trapiche e os coqueiros', bounds: [138, 4380], focus: 760 }
};
export const SCENE_IDS = Object.keys(SCENES);

// limites para andar dentro de casa
export const DECK_Y = 104; // varanda da árvore
export const DECK = [TX + 60, TX + 160];
export const BALCONY_DOOR = TX + 76;
// canteiro (mini horta) à esquerda da casa
export const GARDEN_X = TX - 330;
export const GARDEN_BED_W = 14;
export const GARDEN_GAP = 3;
export const GARDEN_X0 = GARDEN_X - Math.round((4 * GARDEN_BED_W + 3 * GARDEN_GAP) / 2);
export const GARDEN_HALF = 64; // cercado da horta (largura/2)
// lago fundo à direita da árvore
export const LAKE_SURF = GROUND + 4;
export const LAKES = {
  campo: { x0: TX + 218, x1: TX + 998, depth: 150 },
  praia: { x0: TX + 218, x1: TX + 998, depth: 150 },
  ilha: { x0: TX + 218, x1: TX + 918, depth: 130 }
};
export const lakeOf = (kind) => LAKES[kind] || null;
export function lakeBottom(L, x) {
  if (L.bed) return L.bed(x); // o mar da praia (beach.js)
  const mid = (L.x0 + L.x1) / 2;
  const half = (L.x1 - L.x0) / 2;
  const t = (x - mid) / half;
  if (Math.abs(t) >= 1) return GROUND;
  return Math.round(LAKE_SURF + 4 + L.depth * Math.pow(Math.sqrt(1 - t * t), 0.7));
}
// vitórias-régias (posição relativa no lago e tamanho)
export const LILIES = [
  [0.05, 10, true],
  [0.13, 8, false],
  [0.22, 12, false],
  [0.31, 9, true],
  [0.42, 13, false],
  [0.53, 9, false],
  [0.63, 11, true],
  [0.74, 8, false],
  [0.84, 12, false],
  [0.94, 9, true]
];
// área do lago (com folga): sem moitas, pedras ou flores
const inLakeZone = (x) => x > TX + 196 && x < TX + 1010;
export const lilyX = (L, i) => Math.round(L.x0 + (L.x1 - L.x0) * LILIES[i][0]);

// coisas para interagir (E). y = altura do chão onde ficam
export const SPOTS = [
  { id: 'door', where: 'out', x: TX, y: GROUND, w: 40, label: 'Entrar em casa', act: 'enter' },
  { id: 'garden', where: 'out', x: GARDEN_X, y: GROUND, w: 40, label: 'Entrar na horta', act: 'farm' },
  { id: 'deckdoor', where: 'out', x: BALCONY_DOOR, y: DECK_Y, w: 24, label: 'Entrar pela varanda', act: 'deckIn' },
  { id: 'exit', where: 'in', x: DOOR_X, y: FLOOR1, w: 32, label: 'Sair de casa', act: 'exit' },
  { id: 'up', where: 'in', x: LADDER_X, y: FLOOR1, w: 26, label: 'Subir a escada', act: 'up' },
  // porão: só aparece o que já foi comprado (`need`)
  { id: 'cellarDown', where: 'in', x: CELLAR_X, y: FLOOR1, w: 24, label: 'Descer ao porão', act: 'down', to: 'cellarUp', need: 'cellar' },
  // a bigorna com um balde em cima vira "bater" (antes da escada, que fica colada)
  { id: 'anvilHit', where: 'in', x: 146, y: CELLAR, w: 36, label: 'Bater com a marreta', act: 'anvilHit', need: 'anvil' },
  { id: 'cellarUp', where: 'in', x: CELLAR_X, y: CELLAR, w: 24, label: 'Subir para a casa', act: 'up', to: 'cellarDown', need: 'cellar' },
  { id: 'shelfWeeds', where: 'in', x: 407, y: CELLAR, w: 56, up: 100, label: 'Estante de plantas', act: 'cellar', tab: 'matos', need: 'cauldron' },
  { id: 'shelfEssences', where: 'in', x: 319, y: CELLAR, w: 56, up: 100, label: 'Estante de essências', act: 'cellar', tab: 'essencias', need: 'cauldron' },
  { id: 'forge', where: 'in', x: 72, y: CELLAR, w: 84, label: 'Usar a forja', act: 'smelt', need: 'forge' },
  { id: 'anvil', where: 'in', x: 138, y: CELLAR, w: 28, label: 'Usar a bigorna', act: 'anvil', need: 'forge' },
  { id: 'lectern', where: 'in', x: 570, y: CELLAR, w: 28, label: 'Ler os livros', act: 'books', need: 'cauldron' },
  { id: 'brew', where: 'in', x: 618, y: CELLAR, w: 44, label: 'Fazer poções', act: 'cellar', tab: 'fazer', need: 'cauldron' },
  { id: 'shelfPotions', where: 'in', x: 500, y: CELLAR, w: 64, up: 100, label: 'Estante de poções', act: 'cellar', tab: 'pocoes', need: 'cauldron' },
  { id: 'shelfMaterials', where: 'in', x: 235, y: CELLAR, w: 56, up: 100, label: 'Estante de materiais', act: 'cellar', tab: 'materiais', need: 'cauldron' },
  { id: 'chest', where: 'in', x: CHEST_X, y: FLOOR1, w: 40, label: 'Baú (guardar itens)', act: 'chest' },
  { id: 'board', where: 'in', x: BOARD_X, y: FLOOR1, w: 44, label: 'Picar plantas', act: 'cook', tab: 'faca' },
  { id: 'mortar', where: 'in', x: MORTAR_X, y: FLOOR1, w: 30, label: 'Usar o pilão', act: 'cook', tab: 'pilao' },
  { id: 'clock', where: 'in', x: CLOCK_X + 10, y: FLOOR1, w: 24, label: 'Relógio (Pomodoro)', act: 'pomodoro' },
  { id: 'shelf', where: 'in', x: 218, y: FLOOR2, w: 104, label: 'Estante (Notas)', act: 'notes' },
  { id: 'armchair', where: 'in', x: 304, y: FLOOR2, w: 24, label: 'Sentar na poltrona', act: 'sit' },
  { id: 'down', where: 'in', x: LADDER_X, y: FLOOR2, w: 26, label: 'Descer a escada', act: 'down' },
  { id: 'wardrobe', where: 'in', x: 451, y: FLOOR2, w: 40, label: 'Guarda-roupa (editar personagem)', act: 'wardrobe' },
  { id: 'bed', where: 'in', x: 536, y: FLOOR2, w: 72, label: 'Dormir', act: 'sleep' },
  { id: 'deck', where: 'in', x: 636, y: FLOOR2, w: 24, label: 'Ir para a varanda', act: 'deckOut' },
  { id: 'skylight', where: 'in', x: SKYLIGHT_X, y: FLOOR2, w: 22, label: 'Subir pela claraboia (copa)', act: 'toCanopy' }
];

/* ---------------- blocos (colisão em quadradinhos de 4 pixels) ---------------- */
export const TILE = 4;
export const GRID_OUT = { cols: OUT_W / TILE, rows: (PAD + VH + BOT + DEEPER) / TILE, oy: PAD };
export const GRID_IN = { cols: IN_W / TILE, rows: (VH + BOT) / TILE, oy: 0 };
// o porão tem os blocos dele: assim a casa editada no modo desenvolvedor continua igual
export const GRID_CELLAR = { cols: CELLAR_W / TILE, rows: (VH + BOT) / TILE, oy: 0 };
export const CELLAR_BOUNDS = [34, CELLAR_R - 12];
export const inCellar = (p) => p.where === 'in' && p.y > CELLAR_TOP;
// o lado novo também (cozinha embaixo, biblioteca em cima): vale da escada em diante
export const GRID_KITCHEN = { cols: HOUSE_W / TILE, rows: (VH + BOT) / TILE, oy: 0 };
export const inKitchen = (p) => p.where === 'in' && !inCellar(p) && (p.x > 406 || (p.x > 390 && p.y > FLOOR2 + 4));
export const HOUSE_BOUNDS = [34, KITCHEN_R - 12];
export function kitchenSolid() {
  const { cols, rows } = GRID_KITCHEN;
  return Uint8Array.from({ length: cols * rows }, (_, i) => {
    const [x, y] = [(i % cols) * TILE, Math.floor(i / cols) * TILE];
    return y >= FLOOR1 || x >= KITCHEN_R || (y >= FLOOR2 && y < FLOOR2 + 8) ? 1 : 0;
  });
}
export function cellarSolid() {
  const { cols, rows } = GRID_CELLAR;
  return Uint8Array.from({ length: cols * rows }, (_, i) => {
    const [x, y] = [(i % cols) * TILE, Math.floor(i / cols) * TILE];
    return x >= 24 && x < CELLAR_R && y >= CELLAR_TOP && y < CELLAR ? 0 : 1;
  });
}
export function defaultSolid(where, kind) {
  const G = where === 'out' ? GRID_OUT : GRID_IN;
  const grid = new Uint8Array(G.cols * G.rows);
  const row = (y) => Math.floor((y + G.oy) / TILE);
  const fill = (x0, x1, y0, y1) => {
    for (let r = Math.max(0, row(y0)); r < Math.min(G.rows, row(y1)); r++)
      for (let c = Math.max(0, Math.floor(x0 / TILE)); c < Math.min(G.cols, Math.ceil(x1 / TILE)); c++) grid[r * G.cols + c] = 1;
  };
  if (where === 'out') {
    const isles = SCENES[kind] && SCENES[kind].islands;
    if (isles) {
      isles.forEach(([a, b]) => fill(a, b, GROUND, VB));
      for (let i = 1; i < isles.length; i++) fill(isles[i - 1][1], isles[i][0], GROUND, GROUND + 4); // pontes de corda
    } else fill(0, OUT_W, GROUND, VB);
    const L = LAKES[kind];
    if (L) {
      for (let x = L.x0; x < L.x1; x += TILE) {
        const c = Math.floor(x / TILE);
        const bottom = Math.max(lakeBottom(L, x), lakeBottom(L, x + TILE - 1));
        for (let r = row(GROUND); r < Math.min(G.rows, row(bottom)); r++) grid[r * G.cols + c] = 0;
      }
    }
    fill(DECK[0], DECK[1], DECK_Y, DECK_Y + 4);
    fill(DECK[1] - 4, DECK[1], DECK_Y - 16, DECK_Y); // grade no fim da varanda (dá para pular)
  } else {
    fill(0, IN_W, FLOOR1, VH + BOT);
    fill(24, 416, FLOOR2, FLOOR2 + 8);
    fill(0, 24, -40, VH + BOT);
    fill(416, IN_W, -40, VH + BOT);
  }
  return grid;
}

import { softCanvas, stamp } from "./artCache.js";
import { ANIMAL_SKINS, SPRITES, drawSprite, seasonImg, skinImg } from '../../../shared/skins.js';
import { beam, drawGardenEntrance, drawMillEntrance, lamp, post } from './entrances.js';
import { cobbles, drawGround } from './ground.js';
import { purpleTree, woodTree } from './woodTree.js';
import { snowMountains, treeRow } from './backForest.js';
import { drawLakeBack, drawLakeWater, fishSprite, lilyPad } from './lake.js';
import { FISH_KINDS } from './fishKinds.js';
import { NEW_FISH, frogSprite } from './waterSprites.js';
import { paintFish } from './waterLife.js';
import { drawHouseTree } from './houseTree.js';
import { drawLakeSign, drawVillageSign } from './signs.js';
import { boardwalk, drawBeach, drawSand, soilPatch } from './beach.js';
import { drawIsle, drawIsleDecor, skyFar, skyMid } from './skyIsle.js';
import { drawMineEntrance } from './mineEntrance.js';
import { drawMineMountain } from './mineMountain.js';
import { drawVillageTree } from './villageTree.js';
import { PICKED, TREE_TYPES, treeSpriteFor } from './trees.js';

/* ---------------- utilidades ---------------- */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  const r = f(n >> 16);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}
function mk(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return { c, g };
}
export function rect(g, x, y, w, h, col) {
  g.fillStyle = col;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
export function px(g, x, y, col) {
  g.fillStyle = col;
  g.fillRect(Math.round(x), Math.round(y), 1, 1);
}
export function disc(g, cx, cy, r, col) {
  g.fillStyle = col;
  cx = Math.round(cx);
  cy = Math.round(cy);
  r = Math.round(r);
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.round(Math.sqrt(r * r - dy * dy));
    g.fillRect(cx - dx, cy + dy, dx * 2 + 1, 1);
  }
}
function ellipse(g, cx, cy, rx, ry, col) {
  g.fillStyle = col;
  for (let dy = -ry; dy <= ry; dy++) {
    const dx = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))));
    g.fillRect(Math.round(cx - dx), Math.round(cy + dy), dx * 2 + 1, 1);
  }
}
// linha grossa (carimbando discos)
function stroke(g, pts, r0, r1, col) {
  const total = pts.length - 1;
  for (let i = 0; i < total; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let k = 0; k <= n; k++) {
      const t = (i + k / Math.max(1, n)) / total;
      disc(g, x0 + ((x1 - x0) * k) / Math.max(1, n), y0 + ((y1 - y0) * k) / Math.max(1, n), r0 + (r1 - r0) * t, col);
    }
  }
}

/* ---------------- cores por estação ---------------- */
export const PAL = {
  primavera: {
    season: 'primavera',
    leaf: ['#1f5f2e', '#2f7d3a', '#46a046', '#7cc95a'],
    bloom: '#f9a8d4',
    grass: ['#58b947', '#3c8f37', '#8fd86a'],
    hill: ['#a4dc93', '#7cc077'],
    flower: ['#f9a8d4', '#fde047', '#ffffff', '#c084fc']
  },
  verao: {
    season: 'verao',
    leaf: ['#1b5a2c', '#26773a', '#3a9a44', '#6cc457'],
    grass: ['#4eae42', '#357f33', '#82d060'],
    hill: ['#93d38c', '#6db86f'],
    flower: ['#facc15', '#f87171', '#ffffff']
  },
  outono: {
    season: 'outono',
    leaf: ['#7a2e10', '#b4471a', '#de7424', '#f4b23e'],
    grass: ['#a3a03e', '#7d7a2e', '#c7bf58'],
    hill: ['#d4bb72', '#bda25a'],
    flower: ['#f97316', '#facc15']
  },
  inverno: {
    season: 'inverno',
    leaf: ['#244d3a', '#33664c', '#4d8466', '#eef5f9'],
    grass: ['#eef5f9', '#c6d6e0', '#ffffff'],
    hill: ['#e4edf2', '#cddbe4'],
    flower: [],
    snow: true
  }
};
const BARK = ['#3d2412', '#4e2f17', '#6b4423', '#7d5130', '#946238'];
const WOOD = ['#5a3820', '#8a5a2e', '#a8743e', '#c48a52'];

/* ---------------- céu (desenhado a cada quadro, fixo na tela) ---------------- */
const DAY_SKY = ['#5bb8f5', '#6cc2f7', '#7dcaf8', '#8fd3fa', '#a2dcfb', '#b6e5fc', '#caeefd', '#dcf4fe'];
const NIGHT_SKY = ['#0a0f2c', '#0e1535', '#121b3f', '#17224a', '#1c2a55', '#223260', '#293b6b', '#304476'];
let STARS = null;
export function drawSun(g, x, y) {
  disc(g, x, y, 17, '#fff7c2');
  disc(g, x, y, 13, '#ffe066');
  disc(g, x - 3, y - 3, 5, '#fff3a6');
}
export function drawMoon(g, x, y) {
  disc(g, x, y, 13, '#fef9c3');
  disc(g, x + 5, y - 4, 11, NIGHT_SKY[1]);
}
export function drawSky(g, cw, night, t, h = VH) {
  const bands = night ? NIGHT_SKY : DAY_SKY;
  const top = h - VH; // telas altas: o céu continua para cima
  const bh = Math.ceil(VH / bands.length);
  if (top > 0) rect(g, 0, 0, cw, top + 1, bands[0]);
  g.save();
  g.translate(0, top);
  bands.forEach((col, i) => rect(g, 0, i * bh, cw, bh, col));
  if (night) {
    if (!STARS) {
      const r = rng(7);
      STARS = Array.from({ length: 140 }, () => ({ x: r(), y: r() * 340 - 170, p: r() * 6, big: r() < 0.12 }));
    }
    STARS.forEach((s) => {
      const on = Math.sin(t * 1.6 + s.p) > -0.4;
      const x = Math.round(s.x * cw);
      if (s.y < -top) return;
      if (on) px(g, x, s.y, s.big ? '#ffffff' : '#c7d2fe');
      if (s.big && on) {
        px(g, x - 1, s.y, '#818cf8');
        px(g, x + 1, s.y, '#818cf8');
        px(g, x, s.y - 1, '#818cf8');
        px(g, x, s.y + 1, '#818cf8');
      }
    });
    // lua
    const mx = Math.round(cw * 0.78);
    if (!drawSprite(g, SPRITES.moon, mx, 42)) drawMoon(g, mx, 42);
  } else {
    const sx = Math.round(cw * 0.8);
    if (!drawSprite(g, SPRITES.sun, sx, 40)) drawSun(g, sx, 40);
  }
  g.restore();
}

// nuvens (fixas no céu, andando devagar)
let CLOUDS = null;
export function drawCloud(g, x, y, s, night) {
  const col = night ? ['#3b4a7a', '#4a5a8c'] : ['#e8f4fb', '#ffffff'];
  disc(g, x, y + 4 * s, 10 * s, col[0]);
  disc(g, x + 14 * s, y, 13 * s, col[0]);
  disc(g, x + 30 * s, y + 4 * s, 9 * s, col[0]);
  rect(g, x - 8 * s, y + 6 * s, 46 * s, 8 * s, col[0]);
  disc(g, x + 12 * s, y - 2 * s, 10 * s, col[1]);
  disc(g, x, y + 2 * s, 7 * s, col[1]);
}
// `top` = quanto de céu aparece acima do desenho (telas altas, ou subindo a árvore): lá em cima também tem nuvem
export function drawClouds(g, cw, camX, night, t, top = 0) {
  if (!CLOUDS) {
    const r = rng(21);
    CLOUDS = Array.from({ length: 9 }, () => ({ x: r() * 1400, y: 14 + r() * 80, s: 0.6 + r() * 0.8, v: 2 + r() * 4 }));
    for (let i = 0; i < 30; i++) CLOUDS.push({ x: r() * 1400, y: 4 - i * 24 - r() * 22, s: 0.7 + r() * 0.95, v: 2 + r() * 4 });
  }
  CLOUDS.forEach((c, i) => {
    if (c.y < -top - 34) return;
    const span = cw + 140;
    const x = (((c.x + t * c.v - camX * 0.08) % span) + span) % span - 70;
    // a imagem tem 52 × 30, com o miolo em (25, 14)
    if (!drawSprite(g, night ? SPRITES.cloudNight : SPRITES.cloud, x + 14 * c.s, c.y, { k: c.s })) {
      const m = stamp(`cloud${i}${night}`, 64 * c.s + 4, 44 * c.s + 4, (q) => drawCloud(q, 14 * c.s, 16 * c.s, c.s, night));
      g.drawImage(m, Math.round(x - 14 * c.s), Math.round(c.y - 16 * c.s));
    }
  });
}

/* ---------------- ilhas de fundo ---------------- */
/* ---------------- floresta (fundo) ---------------- */
/* ---------------- cidade lá longe (fundo, à esquerda) ---------------- */
function farCity(g, cx, baseY, P) {
  const wall = '#a9b8cc';
  const wallD = '#93a4bb';
  const roof = '#7e8fab';
  const win = '#fde68a';
  const r = rng(77);
  // muralha
  rect(g, cx - 120, baseY - 16, 240, 16, wallD);
  for (let x = cx - 120; x < cx + 120; x += 6) rect(g, x, baseY - 19, 3, 3, wallD);
  // casinhas atrás da muralha
  for (let i = 0; i < 16; i++) {
    const x = cx - 112 + i * 14 + Math.round(r() * 4);
    const h = 12 + Math.round(r() * 14);
    rect(g, x, baseY - 16 - h, 11, h, wall);
    for (let k = 0; k < 6; k++) rect(g, x + k, baseY - 16 - h - k, 11 - k * 2, 1, roof);
    if (r() < 0.7) px(g, x + 4, baseY - 12 - h + 4, win);
  }
  // castelo no meio
  rect(g, cx - 22, baseY - 62, 44, 46, wall);
  for (let x = cx - 22; x < cx + 22; x += 6) rect(g, x, baseY - 66, 3, 4, wall);
  [[-30, 78], [24, 84], [-4, 98]].forEach(([dx, h]) => {
    const x = cx + dx;
    rect(g, x, baseY - h, 8, h - 16, wallD);
    for (let k = 0; k < 9; k++) rect(g, x - 1 + Math.floor(k / 2), baseY - h - k, 10 - Math.floor(k / 2) * 2, 1, roof);
    px(g, x + 3, baseY - h - 10, '#ef4444');
    px(g, x + 4, baseY - h - 11, '#ef4444');
    px(g, x + 3, baseY - h + 8, win);
  });
  [[-12, 40], [8, 40], [-12, 28], [8, 28]].forEach(([dx, dy]) => px(g, cx + dx, baseY - dy, win));
  if (P.snow) {
    rect(g, cx - 22, baseY - 63, 44, 1, '#ffffff');
    rect(g, cx - 120, baseY - 17, 240, 1, '#ffffff');
  }
}

/* ---------------- fundo distante ---------------- */
const hillA = (x) => 134 + Math.sin(x * 0.011) * 14 + Math.sin(x * 0.027 + 1.3) * 7;
const hillB = (x) => 166 + Math.sin(x * 0.017 + 2) * 9 + Math.sin(x * 0.043) * 4;

// [neve, neve na sombra, rocha, rocha na sombra, risco]
const FAR_ROCK = ['#fbfdff', '#cddbec', '#a9bbd2', '#8a9eb9', '#bccbde'];
const NEAR_ROCK = ['#f3f8fd', '#b9cbdf', '#889db6', '#6b819b', '#9cb0c6'];
export function buildFar(kind, season, tree = true) {
  const P = PAL[season];
  const W = Math.ceil(OUT_W * FAR) + 2000;
  const { c, g } = softCanvas(W, VB + FAR_PAD);
  g.translate(0, FAR_PAD);
  const r = rng(11);
  if (kind === 'campo') {
    // duas cordilheiras nevadas e, na frente, a floresta com as árvores do jogo (mais clara = mais longe)
    snowMountains(g, W, 168, { high: 176, low: 118, step: 128, T: FAR_ROCK, snow: P.snow ? 0.75 : 0.5, seed: 21 });
    snowMountains(g, W, 174, { high: 118, low: 74, step: 92, T: NEAR_ROCK, snow: P.snow ? 0.7 : 0.4, seed: 34 });
    // a árvore gigante da vila aparece atrás da placa "← vila"
    if (tree) drawVillageTree(g, Math.round(1050 + FAR * villageSignX(kind)), P);
    treeRow(g, W, 156, { P, season, stage: 1, gap: 27, air: ['#a9d0e4', 0.42], seed: 3, floor: [VB, shade(P.leaf[1], 0.3)] });
    treeRow(g, W, 180, { P, season, stage: 1, gap: 28, air: ['#a9d0e4', 0.26], seed: 12, floor: [VB, shade(P.leaf[1], 0.14)] });
  } else if (kind === 'ilha') {
    skyFar(g, W, P, season, tree && Math.round(1050 + FAR * villageSignX(kind)));
  } else {
    // mar até o horizonte
    rect(g, 0, 150, W, VB - 150, '#2f7fc1');
    for (let y = 152; y < VB; y += 5) {
      for (let x = Math.floor(r() * 12); x < W; x += 14 + Math.floor(r() * 18)) rect(g, x, y, 3 + Math.floor(r() * 5), 1, '#5aa5dc');
    }
    // do outro lado do mar: montanhas nevadas e uma floresta enorme e densa
    snowMountains(g, W, 150, { high: 158, low: 104, step: 122, T: FAR_ROCK, snow: P.snow ? 0.75 : 0.5, seed: 27 });
    rect(g, 0, 150, W, 40, '#2f7fc1');
    // a árvore da vila nasce na outra margem, atrás da floresta (e não dentro do mar)
    g.save();
    g.translate(0, -46);
    drawVillageTree(g, Math.round(1050 + FAR * villageSignX(kind)), P);
    g.restore();
    treeRow(g, W, 147, { P, season, stage: 1, gap: 27, air: ['#a9d0e4', 0.34], seed: 5, floor: [151, shade(P.leaf[1], 0.2)] });
    // ilhota lá longe
    for (let i = 0; i < 4; i++) {
      const x = 200 + i * 520 + r() * 100;
      ellipse(g, x, 151, 30 + r() * 30, 7, shade(P.hill[1], -0.25));
    }
  }
  return c;
}

export function buildMid(kind, season) {
  const P = PAL[season];
  const W = Math.ceil(OUT_W * MID) + 1900;
  const { c, g } = softCanvas(W, VB + PAD);
  g.translate(0, PAD);
  const r = rng(33);
  if (kind === 'campo') {
    // mata de perto, com as árvores grandes: a fileira de trás mais clara
    treeRow(g, W, 184, { P, season, stage: 3, gap: 56, air: ['#8fc0c4', 0.24], seed: 4, floor: [VB, shade(P.leaf[0], -0.1)] });
    treeRow(g, W, 206, { P, season, stage: 2, gap: 50, air: ['#12301f', 0.16], seed: 9, floor: [VB, shade(P.leaf[0], -0.3)] });
  } else if (kind === 'ilha') {
    skyMid(g, W, P, season);
  } else {
    return null;
  }
  return c;
}

/* ---------------- chão ---------------- */
function groundStrip(g, x0, x1, P, r, bottom = () => VB) {
  drawGround(g, x0, x1, P, GROUND, bottom, 3);
}

function flowers(g, x0, x1, P, r, n) {
  if (!P.flower.length) return;
  for (let i = 0; i < n; i++) {
    const x = Math.round(x0 + r() * (x1 - x0));
    if (Math.abs(x - TX) < 70 || Math.abs(x - GARDEN_X) < 70 || inLakeZone(x)) continue;
    const col = P.flower[Math.floor(r() * P.flower.length)];
    px(g, x, GROUND - 1, P.grass[1]);
    px(g, x, GROUND - 2, P.grass[1]);
    px(g, x, GROUND - 3, col);
    px(g, x - 1, GROUND - 3, col);
    px(g, x + 1, GROUND - 3, col);
    px(g, x, GROUND - 4, col);
    px(g, x, GROUND - 3, '#fde68a');
  }
}

function bush(g, x, P, s = 1) {
  const y = GROUND;
  disc(g, x, y - 6 * s, 9 * s, P.leaf[1]);
  disc(g, x + 10 * s, y - 4 * s, 7 * s, P.leaf[1]);
  disc(g, x - 9 * s, y - 3 * s, 6 * s, P.leaf[1]);
  disc(g, x - 2 * s, y - 9 * s, 6 * s, P.leaf[2]);
  disc(g, x + 8 * s, y - 7 * s, 4 * s, P.leaf[2]);
  px(g, x - 4 * s, y - 12 * s, P.leaf[3]);
  px(g, x - 3 * s, y - 12 * s, P.leaf[3]);
  if (P.snow) {
    rect(g, x - 7 * s, y - 15 * s, 12 * s, 3, '#ffffff');
    rect(g, x + 5 * s, y - 11 * s, 8 * s, 2, '#ffffff');
  }
  if (P.bloom) [[-4, -7], [5, -5], [1, -11], [-8, -2]].forEach(([dx, dy]) => px(g, x + dx * s, y + dy * s, P.bloom));
}

function rock(g, x, s = 1) {
  ellipse(g, x, GROUND - 3 * s, 8 * s, 5 * s, '#8d8378');
  ellipse(g, x - 2 * s, GROUND - 5 * s, 5 * s, 3 * s, '#a59b90');
  px(g, x - 4 * s, GROUND - 7 * s, '#c4bbb1');
}

function mushroom(g, x) {
  rect(g, x - 1, GROUND - 5, 3, 5, '#f5f0e6');
  ellipse(g, x, GROUND - 6, 5, 3, '#dc2626');
  px(g, x - 2, GROUND - 7, '#ffffff');
  px(g, x + 2, GROUND - 6, '#ffffff');
}

function fence(g, x0, n) {
  for (let i = 0; i < n; i++) {
    const x = x0 + i * 12;
    rect(g, x, GROUND - 16, 3, 16, WOOD[1]);
    rect(g, x, GROUND - 17, 3, 1, WOOD[2]);
  }
  rect(g, x0, GROUND - 13, (n - 1) * 12 + 3, 2, WOOD[2]);
  rect(g, x0, GROUND - 7, (n - 1) * 12 + 3, 2, WOOD[2]);
}

function mailbox(g, x) {
  rect(g, x, GROUND - 22, 2, 22, WOOD[0]);
  rect(g, x - 5, GROUND - 30, 12, 8, '#2563eb');
  rect(g, x - 5, GROUND - 31, 12, 1, '#3b82f6');
  rect(g, x + 7, GROUND - 34, 1, 7, '#1f2937');
  rect(g, x + 7, GROUND - 34, 4, 3, '#ef4444');
}

// do lado esquerdo da horta: placa da vila, madeireira e mina
// a mina fica no meio da montanha, no fim do mapa: na praia, os dois ficam do lado direito (o mar é do esquerdo)
const WORKS = { campo: [480, 1403], praia: [4010, 3420], ilha: [600, 1403] };
export const mineX = (kind) => WORKS[kind][0];
export const millX = (kind) => WORKS[kind][1];
export const villageSignX = () => GARDEN_X - GARDEN_HALF - 150; // com folga da horta e da madeireira


// placa de madeira (no lugar da caixa de correio)

function lampPost(g, x, lights) {
  rect(g, x, GROUND - 40, 2, 40, '#374151');
  rect(g, x - 2, GROUND - 2, 6, 2, '#1f2937');
  rect(g, x - 3, GROUND - 48, 8, 8, '#1f2937');
  rect(g, x - 2, GROUND - 47, 6, 6, '#fde68a');
  rect(g, x - 4, GROUND - 49, 10, 2, '#111827');
  lights.push({ x: x + 1, y: GROUND - 44, r: 3, glow: 26 });
}

/* ---------------- canteiro (mini horta) ---------------- */

// água da frente do lago (por cima do herói), vitórias-régias e o sapo
export function drawLakeFront(g, ox, L, t, frog, night) {
  drawLakeWater(g, ox, L, t, night);
  // vitórias-régias (folha redonda com borda levantada)
  LILIES.forEach(([, r, flower], i) => drawLily(g, lilyX(L, i) + ox, LAKE_SURF, r, flower, night));
  // sapo
  if (frog) drawFrog(g, Math.round(frog.x + ox), Math.round(frog.y), frog.air, frog.croak, night, frog.id, frog.face < 0);
}

// desenha uma imagem de skin com o pé (base) em (x, y), centralizada
function skinAt(g, img, x, y, flip = false) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!flip) return g.drawImage(img, Math.round(x - w / 2), Math.round(y - h));
  g.save();
  g.translate(Math.round(x + w / 2), Math.round(y - h));
  g.scale(-1, 1);
  g.drawImage(img, 0, 0);
  g.restore();
}

export function drawLily(g, x, y, r, flower, night = false) {
  const img = skinImg(flower ? ANIMAL_SKINS.lilyFlower : ANIMAL_SKINS.lily);
  if (img) return skinAt(g, img, x, y + 2);
  g.drawImage(stamp(`lily${r}${flower}${night}`, r * 2 + 13, 14, (q) => lilyPad(q, r + 6, 9, r, flower, night)), Math.round(x) - r - 6, y - 9);
}

export function drawFrog(g, x, y, air, croak, night, id, flip = false) {
  const pose = air ? 'jump' : croak ? 'croak' : 'sit';
  const img = skinImg(ANIMAL_SKINS.frog(id, pose)) || (croak && skinImg(ANIMAL_SKINS.frog(id, 'sit')));
  skinAt(g, img || frogSprite(id, pose, night), x, y + 1, flip);
}

/* ---------------- a Árvore-casa gigante ---------------- */
const trunkHalf = (y) => {
  // larga embaixo, afina subindo e alarga um pouco ao abrir os galhos
  if (y > 176) return 104 + ((y - 176) / 20) ** 2 * 46;
  if (y > 70) return 92 + ((y - 70) / 106) * 12;
  return 92 + ((70 - y) / 70) * 18;
};

// bolhas de folhas da copa (as mangas nascem nelas)
export const TREE_BLOBS = [];
// tufos da copa (as mangas nascem neles)
function treeBlobs(r) {
  const blobs = TREE_BLOBS;
  blobs.length = 0;
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    const x = TX - 470 + t * 940 + (r() - 0.5) * 40;
    const edge = Math.abs(t - 0.5) * 2;
    const y = -24 + edge * edge * 60 + r() * 22;
    const rad = 46 + r() * 26 - edge * 14;
    blobs.push([x, y, rad]);
  }
  return blobs;
}
function drawTree(g, P, lights, newTree) {
  if (newTree) {
    treeBlobs(rng(99));
    drawHouseTree(g, P, lights, { x: TX, ground: GROUND, half: trunkHalf, blobs: TREE_BLOBS, deck: DECK, deckY: DECK_Y, doorX: BALCONY_DOOR });
    return;
  }
  const r = rng(99);
  // raízes saindo do chão
  [
    [-150, 10, 34, 7],
    [-122, 6, 26, 9],
    [128, 8, 30, 8],
    [158, 12, 26, 6],
    [-176, 14, 18, 4],
    [186, 14, 16, 4]
  ].forEach(([dx, dy, rx, ry]) => {
    ellipse(g, TX + dx, GROUND - 2 + dy * 0.2, rx, ry, BARK[2]);
    ellipse(g, TX + dx - 2, GROUND - 4 + dy * 0.2, rx - 6, Math.max(2, ry - 3), BARK[3]);
  });
  // tronco
  for (let y = -10; y < GROUND + 2; y++) {
    const hw = Math.round(trunkHalf(y));
    for (let x = -hw; x <= hw; x++) {
      const u = (x + hw) / (2 * hw);
      const col = u < 0.06 ? BARK[0] : u < 0.18 ? BARK[1] : u < 0.36 ? BARK[3] : u < 0.48 ? BARK[4] : u < 0.8 ? BARK[3] : u < 0.93 ? BARK[2] : BARK[1];
      px(g, TX + x, y, col);
    }
  }
  // sulcos da casca
  for (let i = 0; i < 34; i++) {
    const u = r();
    let y = -10 + r() * 180;
    const len = 18 + r() * 50;
    let wob = 0;
    for (let k = 0; k < len && y < GROUND; k++, y++) {
      const hw = trunkHalf(y);
      wob += (r() - 0.5) * 0.6;
      const x = TX - hw + 6 + u * (2 * hw - 12) + wob;
      px(g, x, y, BARK[0]);
      if (r() < 0.3) px(g, x + 1, y, BARK[1]);
    }
  }
  // nós da madeira
  [[TX - 60, 166], [TX + 70, 30], [TX - 30, 12], [TX + 52, 176]].forEach(([x, y]) => {
    ellipse(g, x, y, 5, 4, BARK[1]);
    ellipse(g, x, y, 3, 2, BARK[0]);
    px(g, x - 1, y - 1, BARK[4]);
  });

  // galhões indo para a copa
  stroke(g, [[TX - 70, 40], [TX - 170, 6], [TX - 290, -8]], 16, 7, BARK[2]);
  stroke(g, [[TX - 72, 36], [TX - 170, 2], [TX - 288, -12]], 10, 4, BARK[3]);
  stroke(g, [[TX + 70, 30], [TX + 190, 0], [TX + 320, 2]], 15, 6, BARK[2]);
  stroke(g, [[TX + 72, 26], [TX + 190, -4], [TX + 318, -2]], 9, 3, BARK[3]);

  // copa gigante (vai além do topo da tela)
  const blobs = treeBlobs(r);
  blobs.forEach(([x, y, rr]) => disc(g, x, y + 7, rr, P.leaf[0]));
  blobs.forEach(([x, y, rr]) => disc(g, x, y, rr - 3, P.leaf[1]));
  blobs.forEach(([x, y, rr]) => disc(g, x - rr * 0.22, y - rr * 0.25, rr * 0.55, P.leaf[2]));
  // brilhos e textura de folhas
  for (let i = 0; i < 700; i++) {
    const b = blobs[Math.floor(r() * blobs.length)];
    const a = r() * Math.PI * 2;
    const d = r() * b[2] * 0.9;
    const x = b[0] + Math.cos(a) * d;
    const y = b[1] + Math.sin(a) * d;
    const v = r();
    if (v < 0.35) px(g, x, y, P.leaf[3]);
    else if (v < 0.6) px(g, x, y, P.leaf[0]);
    else if (P.bloom && v < 0.75) {
      px(g, x, y, P.bloom);
      px(g, x + 1, y, P.bloom);
    }
  }
  // franjinha de folhas embaixo
  blobs.forEach(([x, y, rr]) => {
    for (let k = -rr; k < rr; k += 5 + Math.floor(r() * 5)) {
      const by = y + 7 + Math.sqrt(Math.max(0, rr * rr - k * k));
      rect(g, x + k, by, 2, 2 + Math.floor(r() * 3), P.leaf[0]);
    }
  });
  if (P.snow) {
    blobs.forEach(([x, y, rr]) => {
      for (let k = -rr * 0.8; k < rr * 0.8; k++) {
        const ty = y - Math.sqrt(Math.max(0, rr * rr * 0.92 - k * k));
        rect(g, x + k, ty, 1, 3 + (Math.abs(k) % 3 === 0 ? 1 : 0), '#f4f9fc');
      }
    });
  }

  // varanda do lado direito (dá para andar nela, entrando pela porta de cima)
  const [d0, d1] = DECK;
  rect(g, d0, DECK_Y, d1 - d0, 5, WOOD[1]);
  rect(g, d0, DECK_Y, d1 - d0, 1, WOOD[3]);
  for (let x = d0 + 3; x < d1; x += 9) rect(g, x, DECK_Y + 1, 1, 4, WOOD[0]);
  for (let k = d0 + 44; k <= d1 - 4; k += 8) rect(g, k, DECK_Y - 16, 2, 16, WOOD[2]);
  rect(g, d0 + 42, DECK_Y - 17, d1 - d0 - 42, 2, WOOD[2]);
  rect(g, d1 - 4, DECK_Y - 17, 4, 17, WOOD[1]);
  // mão-francesa por baixo
  for (let k = 0; k < 22; k++) rect(g, d0 + 70 + k, DECK_Y + 5 + k, 3, 2, WOOD[0]);
  // vasinho na varanda
  rect(g, d1 - 16, DECK_Y - 8, 8, 8, '#c2410c');
  disc(g, d1 - 12, DECK_Y - 11, 4, P.leaf[2]);
  // porta de cima (da casa para a varanda)
  {
    const cx = BALCONY_DOOR;
    const w = 10;
    const top = DECK_Y - 36;
    for (let y = top - 2; y < DECK_Y; y++) {
      const ar = y < top + w ? Math.round(Math.sqrt(Math.max(0, (w + 2) ** 2 - (top + w - y) ** 2))) : w + 2;
      rect(g, cx - ar, y, ar * 2 + 1, 1, WOOD[0]);
    }
    for (let y = top; y < DECK_Y; y++) {
      const ar = y < top + w ? Math.round(Math.sqrt(Math.max(0, w ** 2 - (top + w - y) ** 2))) : w;
      for (let x = -ar; x <= ar; x++) px(g, cx + x, y, (x + w) % 6 === 0 ? WOOD[1] : WOOD[3]);
    }
    disc(g, cx + 6, DECK_Y - 16, 1, '#facc15');
  }

  // janelas (de dia: vidro; de noite acendem)
  const winRound = (x, y, rr) => {
    disc(g, x, y, rr + 3, WOOD[0]);
    disc(g, x, y, rr + 1, WOOD[1]);
    disc(g, x, y, rr, '#28405e');
    disc(g, x - 2, y - 2, rr - 3, '#3b5f86');
    px(g, x - rr + 3, y - 2, '#9cc9f0');
    px(g, x - rr + 4, y - 3, '#9cc9f0');
    rect(g, x - rr, y, rr * 2 + 1, 1, WOOD[0]);
    rect(g, x, y - rr, 1, rr * 2 + 1, WOOD[0]);
    lights.push({ x, y, r: rr, round: true, glow: rr + 12 });
  };
  winRound(TX - 56, 118, 12);
  winRound(TX + 14, 52, 9);
  // janela quadrada com floreira
  const wx = TX + 40;
  const wy = 128;
  rect(g, wx - 3, wy - 3, 28, 30, WOOD[0]);
  rect(g, wx - 1, wy - 1, 24, 26, WOOD[1]);
  rect(g, wx, wy, 22, 24, '#28405e');
  rect(g, wx + 1, wy + 1, 9, 10, '#3b5f86');
  rect(g, wx + 11, wy, 1, 24, WOOD[0]);
  rect(g, wx, wy + 11, 22, 1, WOOD[0]);
  px(g, wx + 2, wy + 2, '#9cc9f0');
  px(g, wx + 3, wy + 2, '#9cc9f0');
  lights.push({ x: wx, y: wy, w: 22, h: 24, glow: 20 });
  rect(g, wx - 4, wy + 25, 30, 4, WOOD[2]);
  for (let k = 0; k < 6; k++) disc(g, wx - 1 + k * 5, wy + 23, 2, P.flower[k % Math.max(1, P.flower.length)] || P.leaf[2]);

  // porta em arco
  const dw = 20;
  const dTop = GROUND - 50;
  for (let y = dTop - 3; y < GROUND; y++) {
    const ar = y < dTop + dw ? Math.round(Math.sqrt(Math.max(0, (dw + 3) ** 2 - (dTop + dw - y) ** 2))) : dw + 3;
    rect(g, TX - ar, y, ar * 2 + 1, 1, WOOD[0]);
  }
  for (let y = dTop; y < GROUND; y++) {
    const ar = y < dTop + dw ? Math.round(Math.sqrt(Math.max(0, dw ** 2 - (dTop + dw - y) ** 2))) : dw;
    for (let x = -ar; x <= ar; x++) {
      const seam = (x + dw) % 7 === 0;
      px(g, TX + x, y, seam ? WOOD[1] : x < -ar + 3 ? WOOD[2] : WOOD[3]);
    }
  }
  rect(g, TX - dw, GROUND - 36, dw * 2 + 1, 2, WOOD[0]);
  rect(g, TX - dw, GROUND - 14, dw * 2 + 1, 2, WOOD[0]);
  disc(g, TX + 11, GROUND - 24, 2, '#facc15');
  px(g, TX + 10, GROUND - 25, '#fef08a');
  // janelinha da porta
  disc(g, TX, dTop + 10, 4, WOOD[0]);
  disc(g, TX, dTop + 10, 3, '#28405e');
  lights.push({ x: TX, y: dTop + 10, r: 3, round: true, glow: 8 });
  // degrau de pedra
  rect(g, TX - 28, GROUND, 57, 3, '#9ca3af');
  rect(g, TX - 28, GROUND, 57, 1, '#d1d5db');
  rect(g, TX - 24, GROUND + 3, 49, 2, '#6b7280');
  // lanterna pendurada ao lado da porta
  const lx = TX - 38;
  rect(g, lx, GROUND - 66, 10, 2, '#1f2937');
  rect(g, lx + 8, GROUND - 66, 2, 6, '#1f2937');
  rect(g, lx + 5, GROUND - 60, 8, 9, '#1f2937');
  rect(g, lx + 6, GROUND - 59, 6, 7, '#fde68a');
  lights.push({ x: lx + 9, y: GROUND - 55, r: 3, glow: 30 });
  // plaquinha com coração
  rect(g, TX + 32, GROUND - 44, 20, 13, WOOD[1]);
  rect(g, TX + 33, GROUND - 43, 18, 11, WOOD[2]);
  [[39, -40], [40, -40], [43, -40], [44, -40], [38, -39], [39, -39], [40, -39], [41, -39], [42, -39], [43, -39], [44, -39], [45, -39], [39, -38], [40, -38], [41, -38], [42, -38], [43, -38], [44, -38], [40, -37], [41, -37], [42, -37], [43, -37], [41, -36], [42, -36]].forEach(([x, y]) =>
    px(g, TX + x, GROUND + y, '#e11d48')
  );
  rect(g, TX + 41, GROUND - 31, 2, 31, WOOD[0]);
}

/* ---------------- monta o mundo de fora ---------------- */
// árvore-casa no estilo novo (false volta para a antiga)
export const NEW_HOUSE_TREE = true;

export function buildWorld(kind, season, newTree = NEW_HOUSE_TREE) {
  const P = PAL[season];
  const { c, g } = softCanvas(OUT_W, VB + PAD);
  g.translate(0, PAD);
  const r = rng(5);
  const lights = [];
  const sc = SCENES[kind];

  if (kind === 'ilha') {
    sc.islands.forEach((isle, i) => drawIsle(g, isle, P, 3 + i * 11));
    drawIsleDecor(g, sc.islands, lights, P);
    const [, main, last] = sc.islands;
    flowers(g, main[0] + 60, main[1] - 20, P, r, 130);
    flowers(g, last[0] + 14, last[1] - 60, P, r, 50);
    [[1284, 0.8], [3190, 0.9], [3560, 0.8], [3704, 0.8], [4378, 0.7]].forEach(([x, k]) => bush(g, x, P, k));
    [[3300, 1], [3440, 0.8], [3930, 0.8], [4250, 1.1]].forEach(([x, k]) => rock(g, x, k));
    mushroom(g, TX - 230);
    mushroom(g, TX - 222);
    jabutis(g, season);
    drawGardenEntrance(g, GARDEN_X, GARDEN_HALF, GROUND, P, lights);
    groves(g, kind, season);
  } else if (kind === 'praia') {
    // tudo é areia; só embaixo das árvores que não são coqueiro tem um pouco de terra
    drawSand(g, 0, OUT_W, P);
    drawBeach(g, P, lights);
    [[TX, 132], [GARDEN_X, 76], [JABUTI_X[0] + 25, 58], [millX(kind), 122], [mineX(kind), 560], [purpleX(kind), 40]].forEach(([x, w]) => soilPatch(g, x, w, P));
    groveTrees(kind).forEach((q) => q.type !== 'coqueiro' && !q.big && soilPatch(g, q.x, 28, P));
    [[1180, 0.8], [3300, 0.7], [1990, 0.8]].forEach(([x, k]) => rock(g, x, k));
    jabutis(g, season);
    drawGardenEntrance(g, GARDEN_X, GARDEN_HALF, GROUND, P, lights);
    groves(g, kind, season);
  } else {
    groundStrip(g, 0, OUT_W, P, r);
    const rightEnd = OUT_W - 40;
    const works = (x) => x < mineX(kind) + 550 || (x > millX(kind) - 120 && x < villageSignX(kind) + 60); // montanha da mina e madeireira
    flowers(g, 40, rightEnd, P, r, 270);
    for (let i = 0; i < 26; i++) {
      const x = 60 + r() * (rightEnd - 120);
      if (Math.abs(x - TX) < 260 || Math.abs(x - GARDEN_X) < 90 || inLakeZone(x) || works(x)) continue;
      bush(g, x, P, 0.8 + r() * 0.5);
    }
    for (let i = 0; i < 16; i++) {
      const x = 80 + r() * (rightEnd - 160);
      if (Math.abs(x - TX) < 240 || Math.abs(x - GARDEN_X) < 80 || inLakeZone(x) || works(x)) continue;
      rock(g, x, 0.7 + r() * 0.6);
    }
    mushroom(g, TX - 240);
    mushroom(g, TX - 232);
    jabutis(g, season);
    drawGardenEntrance(g, GARDEN_X, GARDEN_HALF, GROUND, P, lights);
    groves(g, kind, season);
  }
  // caminho de terra saindo da placa "← vila" (a árvore gigante fica lá no fundo)
  drawMineMountain(g, mineX(kind), GROUND, P, season, sc.islands ? sc.islands[0][0] + 14 : null);
  villagePath(g, kind);
  benches(g, kind, P, lights);
  drawLakeSign(g, TX + 152, GROUND, P);
  drawMillEntrance(g, millX(kind), GROUND, P, lights);
  drawMineEntrance(g, mineX(kind), GROUND, P, lights);
  // ipê-roxo grande perto da placa da vila
  const purple = purpleTree(P, 'bare');
  g.drawImage(purple, Math.round(purpleX(kind) - purple.width / 2), GROUND + 4 - purple.height);
  const LK = LAKES[kind];
  if (LK) drawLakeBack(g, LK, P);
  // o pé da casa-árvore entra na terra: a grama (ou areia) volta por cima das raízes, menos na soleira da porta
  const turf = softCanvas(700, 10).c;
  turf.getContext('2d').drawImage(c, TX - 350, PAD + GROUND - 2, 700, 10, 0, 0, 700, 10);
  drawTree(g, P, lights, newTree);
  [[0, 314], [386, 314]].forEach(([x, w]) => g.drawImage(turf, x, 0, w, 10, TX - 350 + x, GROUND - 2, w, 10));
  // na frente da copa, para aparecer inteira
  drawVillageSign(g, villageSignX(kind), GROUND, P, lights);
  return { c, lights };
}

/* ---------------- arvoredos e bancos nas partes novas do mapa ---------------- */
const GROVES = {
  campo: [1105, 1230, 3340, 3605, 3890, 4140, 4350],
  // [x, árvore]: na praia elas ficam sozinhas; os coqueiros vêm com mais dois atrás
  praia: [[702, 'coqueiro'], [1000, 'coqueiro'], [1072, 'coqueiro'], [1130, 'macieira'], [1206, 'ipe'], [1284, 'mangueira'], [1366, 'pinheiro-bravo'], [1448, 'jabuticabeira'], [3276, 'coqueiro']],
  ilha: [[3225, 'macieira'], [3490, 'ipe'], [3752, 'mangueira'], [4176, 'pinheiro-bravo'], [4318, 'jabuticabeira']]
};
const grovesOf = (kind) => GROVES[kind].map((q, i) => (Array.isArray(q) ? q : [q, TREE_TYPES[(i * 3 + 1) % 7]]));
export const BENCHES = { campo: [860, 1168, 3475, 4018], praia: [176, 1036, 1246, 3630], ilha: [930, 3360, 3985, 4246] };
// as duas jabuticabeiras entre a placa da vila e a horta
const JABUTI_X = [1729, 1780];
const purpleX = (kind) => (kind === 'praia' ? 1540 : 1548);
/** Árvores do caminho que dão fruta ou flor: a da frente de cada arvoredo e o ipê-roxo grande. */
export const groveTrees = (kind) => [
  ...grovesOf(kind).map(([x, type]) => ({ id: `${kind}:${x}`, x, type })),
  ...JABUTI_X.map((x) => ({ id: `${kind}:jabuti${x}`, x, type: 'jabuticabeira' })),
  { id: `${kind}:roxo`, x: purpleX(kind), type: 'ipe-roxo', big: true }
];
const groveCache = new Map();
export function groveSprite({ type, big }, season = 'verao') {
  const key = `${big ? 'big' : type}|${season}`;
  if (!groveCache.has(key)) groveCache.set(key, big ? purpleTree(PAL[season] || PAL.verao, 'fruit') : woodTree(type, season, 1, 'fruit'));
  return groveCache.get(key);
}
/** O mesmo, vindo pronto do segundo plano (sceneWarm.js). */
export const missingGroves = (kind, season) => groveTrees(kind).filter(({ type, big }, i, all) => all.findIndex((q) => q.type === type && q.big === big) === i && !groveCache.has(`${big ? 'big' : type}|${season}`));
export const giveGrove = ({ type, big }, season, img) => {
  const key = `${big ? 'big' : type}|${season}`;
  if (!groveCache.has(key)) groveCache.set(key, img);
};
/** Só as frutas (ou flores) dessa árvore, para desenhar por cima do mundo quando ela está carregada. */
export function groveFruit(g, tree, season, ox) {
  const img = seasonImg(`plantas/frutas-${tree.type}${tree.big ? '-grande' : ''}.png`, season) || groveSprite(tree, season);
  g.drawImage(img, Math.round(tree.x - img.width / 2) + ox, GROUND + 4 - img.height);
}
function groves(g, kind, season) {
  // 3 árvores por arvoredo: todas as de trás primeiro (sem frutas: só a da frente dá para colher)
  const put = (type, x, stage) => {
    const img = treeSpriteFor(type, stage, season);
    g.drawImage(img, Math.round(x - img.width / 2), GROUND + 4 - img.height);
  };
  const list = grovesOf(kind);
  list.forEach(([x, type], i) => {
    if (type === 'coqueiro') [[-27, 2], [30, i % 2 ? 1 : PICKED]].forEach(([dx, st]) => put(type, x + dx, st));
    else if (kind !== 'praia') [[-34, 0], [36, 4]].forEach(([dx, k]) => put(TREE_TYPES[(i * 3 + k) % 7], x + dx, (i + k) % 2 ? 2 : PICKED));
  });
  list.forEach(([x, type]) => put(type, x, PICKED));
}
function jabutis(g, season) {
  JABUTI_X.forEach((x) => {
    const img = treeSpriteFor('jabuticabeira', PICKED, season);
    g.drawImage(img, Math.round(x - img.width / 2), GROUND + 4 - img.height);
  });
}
function benches(g, kind, P, lights) {
  BENCHES[kind].forEach((x) => {
    [x - 17, x + 13].forEach((a) => rect(g, a, GROUND - 9, 4, 9, WOOD[1]));
    beam(g, x - 22, GROUND - 12, 44, 4);
    beam(g, x - 22, GROUND - 23, 44, 4);
    [x - 18, x + 15].forEach((a) => rect(g, a, GROUND - 22, 3, 12, WOOD[1]));
    post(g, x + 30, GROUND, 5, 46);
    rect(g, x + 24, GROUND - 45, 12, 3, WOOD[2]);
    lamp(g, x + 25, GROUND - 34, lights);
    if (P.snow) rect(g, x - 22, GROUND - 24, 44, 1, '#ffffff');
  });
}

/* ---------------- caminho até a vila ---------------- */
function villagePath(g, kind) {
  const vx = villageSignX(kind);
  if (kind === 'praia') boardwalk(g, 3246, mineX(kind) + 70); // do lago até a mina (do mar até a vila: beach.js)
  else if (kind === 'ilha') {
    cobbles(g, mineX(kind) - 70, 1150, GROUND, 4, 40);
    cobbles(g, 1262, vx + 60, GROUND, 5, 40);
  } else cobbles(g, mineX(kind) - 70, vx + 60, GROUND, 4, 60);
}

/* ---------------- a árvore gigante da vila, lá no fundo (atrás das florestas) ---------------- */
// Fica na paisagem de longe, atrás da placa "← vila": enorme, azulada pela distância,
// com galhos cheios de casinhas acesas, escadas e lanternas.

/* ---------------- peças medievais ---------------- */
/* ---------------- dentro do tronco ---------------- */
// largura da sala em cada altura (o teto é arredondado como o tronco)
export const roomEdge = (y) => {
  const L = 22;
  if (y > 70) return [L, KITCHEN_R];
  const d = Math.round(((70 - y) / 50) ** 2 * 120);
  return [L + d, KITCHEN_R - d];
};

// vidro das janelas da biblioteca (13 × 29, em volta de x, y)
export const LIB_WINDOWS = [62, 138];
export function drawTallWindow(g, x, y, night, t) {
  for (let k = 0; k < 29; k++) {
    const w = k < 4 ? 3 + k : 6;
    rect(g, x - w, y - 14 + k, w * 2 + 1, 1, night ? (k < 12 ? '#101a3e' : k < 22 ? '#1b2a5c' : '#14301f') : k < 10 ? '#7cc8ff' : k < 22 ? '#a9ddfa' : '#4f9a45');
  }
  if (night) [[-3, -8], [3, -5], [-4, 1], [4, 4]].forEach(([a, b], i) => Math.sin(t * 2 + i + x) > -0.3 && px(g, x + a, y + b, '#ffffff'));
  else { rect(g, x - 4, y - 6, 6, 2, '#ffffff'); rect(g, x - 2, y - 8, 4, 2, '#ffffff'); rect(g, x + 1, y + 2, 5, 2, '#ffffff'); }
  for (let k = -5; k < 6; k += 2) rect(g, x + k, y + 7 - (Math.abs(k) % 3), 2, 3, night ? '#1f4a2c' : '#6fbf52');
  rect(g, x, y - 14, 1, 29, '#3b2a1a');
  [-5, 5].forEach((d) => rect(g, x - 6, y + d, 13, 1, '#3b2a1a'));
}
const drawLibraryWindows = (g, ox, night, t) => LIB_WINDOWS.forEach((x) => drawSprite(g, night ? SPRITES.tallWindowNight : SPRITES.tallWindowDay, x + ox, FLOOR2 - 50) || drawTallWindow(g, x + ox, FLOOR2 - 50, night, t));

// janela do 2º andar (desenhada a cada quadro)
export function drawRoomWindow(g, win, ox, night, t) {
  drawLibraryWindows(g, ox, night, t);
  const { x, y, r } = win;
  if (drawSprite(g, night ? SPRITES.windowNight : SPRITES.windowDay, x + ox, y)) return;
  disc(g, x + ox, y, r, night ? '#16204a' : '#7cc8ff');
  if (night) {
    [[-6, -5], [4, -8], [7, 3], [-3, 6], [-9, 1]].forEach(([dx, dy], i) => {
      if (Math.sin(t * 2 + i) > -0.3) px(g, x + ox + dx, y + dy, '#ffffff');
    });
    disc(g, x + ox + 4, y - 3, 4, '#fef9c3');
    disc(g, x + ox + 6, y - 4, 3, '#16204a');
  } else {
    disc(g, x + ox - 4, y + 2, 4, '#ffffff');
    disc(g, x + ox + 1, y + 1, 5, '#ffffff');
    disc(g, x + ox - 6, y - 7, 3, '#fff7c2');
  }
  // vidro em losangos (chumbo)
  for (let k = -r; k <= r; k++) {
    for (let d = -r * 2; d <= r * 2; d += 7) {
      const a = k + d;
      if (Math.hypot(k, a) < r) px(g, x + ox + k, y + a, '#3b2a1a');
      const b2 = -k + d;
      if (Math.hypot(k, b2) < r) px(g, x + ox + k, y + b2, '#3b2a1a');
    }
  }
}

// pêndulo do relógio
export function drawPendulum(g, ox, t) {
  const kx = CLOCK_X + ox;
  const a = Math.sin(t * 3.2) * 0.35;
  const top = FLOOR1 - 44;
  const img = skinImg(SPRITES.pendulum);
  if (img) {
    // gira em volta do meio da borda de cima
    g.save();
    g.translate(kx + 10.5, top);
    g.rotate(-a);
    g.drawImage(img, -(img.naturalWidth || img.width) / 2, 0);
    g.restore();
    return;
  }
  for (let k = 0; k < 24; k++) px(g, kx + 10 + Math.sin(a) * k, top + Math.cos(a) * k, '#d4a017');
  disc(g, kx + 10 + Math.sin(a) * 26, top + Math.cos(a) * 26, 3, '#facc15');
}

// luzes de noite: o mundo escurece e as janelas/lanternas acendem
export function drawNight(g, cw, lights, ox, inside, top = 0) {
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = inside ? '#8a80b8' : '#5866a8';
  g.fillRect(0, -top, cw, VB + top);
  g.globalCompositeOperation = 'lighter';
  lights.forEach((l) => {
    const x = l.x + ox;
    if (x < -80 || x > cw + 80 || l.y + top < -80 || l.y + top > g.canvas.height + 80) return;
    for (let k = 3; k >= 1; k--) {
      g.fillStyle = `rgba(255, 196, 90, ${0.07})`;
      g.beginPath();
      g.arc(l.round || l.w ? x + (l.w || 0) / 2 : x, l.y + (l.h || 0) / 2, (l.glow * k) / 3, 0, Math.PI * 2);
      g.fill();
    }
  });
  g.restore();
  lights.forEach((l) => {
    const x = l.x + ox;
    if (x < -40 || x > cw + 40 || l.y + top < -40 || l.y + top > g.canvas.height + 40) return;
    if (l.w) {
      rect(g, x, l.y, l.w, l.h, '#ffd76a');
      rect(g, x + 1, l.y + 1, l.w / 2 - 2, l.h / 2 - 2, '#fff1b0');
      rect(g, x + l.w / 2, l.y, 1, l.h, '#8a5a2e');
      rect(g, x, l.y + l.h / 2, l.w, 1, '#8a5a2e');
    } else if (l.round && l.r > 4) {
      disc(g, x, l.y, l.r, '#ffd76a');
      disc(g, x - 2, l.y - 2, l.r - 4, '#fff1b0');
      rect(g, x - l.r, l.y, l.r * 2 + 1, 1, '#8a5a2e');
      rect(g, x, l.y - l.r, 1, l.r * 2 + 1, '#8a5a2e');
    } else {
      disc(g, x, l.y, l.r, '#fff1b0');
    }
  });
}

/* ---------------- modo desenvolvedor: camadas editadas ---------------- */
// rec = { overlay: canvas (pixels pintados), erase: canvas (pixels apagados) }
export function composeLayer(base, rec) {
  if (!base || !rec) return base;
  const { c, g } = mk(base.width, base.height);
  g.drawImage(base, 0, 0);
  if (rec.erase) {
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(rec.erase, 0, 0);
    g.globalCompositeOperation = 'source-over';
  }
  if (rec.overlay) g.drawImage(rec.overlay, 0, 0);
  return c;
}
export const makeCanvas = (w, h) => mk(w, h);

/* ---------------- peixes do lago ---------------- */
export const FISH_COLORS = [
  ['#f97316', '#fdba74'],
  ['#facc15', '#fef08a'],
  ['#cbd5e1', '#f1f5f9'],
  ['#60a5fa', '#bfdbfe'],
  ['#ef4444', '#fecaca'],
  ['#a3e635', '#d9f99d']
];
// espécies do lago numa ordem sorteada: cada visita mostra peixes diferentes (no mar nadam só as 6 primeiras)
export const lakeKinds = () => Array.from({ length: FISH_KINDS }, (_, i) => [Math.random(), i + 1]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
const bodies = new Map();
const bodyOf = (kind) => {
  if (kind <= FISH_COLORS.length) return { w: 24, up: 9, down: 7 };
  if (!bodies.has(kind)) {
    const a = paintFish(NEW_FISH[kind - FISH_COLORS.length - 1]);
    bodies.set(kind, { w: Math.max(24, a.w), up: Math.max(9, Math.ceil(a.h / 2) + 2), down: Math.max(7, Math.ceil(a.h / 2)) });
  }
  return bodies.get(kind);
};
export function makeFish(L, n = 9, kinds = FISH_COLORS.map((_, i) => i + 1)) {
  const r = rng(321);
  return Array.from({ length: n }, (_, i) => {
    const x = L.x0 + 44 + r() * (L.x1 - L.x0 - 88);
    const maxY = Math.min(lakeBottom(L, x - 24), lakeBottom(L, x + 24)) - 6;
    return {
      kind: kinds[i % kinds.length],
      body: bodyOf(kinds[i % kinds.length]),
      x,
      y: LAKE_SURF + 10 + r() * Math.max(4, maxY - LAKE_SURF - 14),
      dir: r() < 0.5 ? -1 : 1,
      speed: 8 + r() * 14,
      big: r() < 0.3,
      ph: r() * 6,
      jump: null,
      nextJump: 6 + r() * 20
    };
  });
}
// vira no lugar: o focinho passa para o outro lado do corpo
function turnFish(f) {
  f.x -= f.dir * (f.body.w - 4);
  f.dir *= -1;
}
// nadam de um lado para o outro e às vezes pulam para fora da água
export function updateFish(list, L, dt, t) {
  list.forEach((f) => {
    if (f.jump) {
      const k = (t - f.jump.t0) / 0.9;
      f.x += f.dir * 30 * dt;
      f.y = LAKE_SURF + 4 - Math.sin(Math.PI * Math.min(1, k)) * 26;
      if (k >= 1) {
        f.jump = null;
        f.y = LAKE_SURF + 10;
        f.nextJump = t + 10 + Math.random() * 25;
      }
      return;
    }
    f.x += f.dir * f.speed * dt;
    f.y += Math.sin(t * 1.3 + f.ph) * 3 * dt;
    // o corpo inteiro longe do barranco (x é o focinho)
    const bottom = Math.min(lakeBottom(L, f.x), lakeBottom(L, f.x - f.dir * f.body.w)) - f.body.down;
    if (f.y > bottom) f.y = bottom;
    if (f.y < LAKE_SURF + f.body.up) f.y = LAKE_SURF + f.body.up;
    if ((f.x < L.x0 + 34 && f.dir < 0) || (f.x > L.x1 - 34 && f.dir > 0) || lakeBottom(L, f.x + f.dir * 8) - LAKE_SURF < f.body.up + f.body.down + 2) turnFish(f);
    if (f.x > L.x0 + 70 && f.x < L.x1 - 70 && Math.random() < dt * 0.05) turnFish(f);
    if (t > f.nextJump && f.y < LAKE_SURF + 40) f.jump = { t0: t };
  });
}
export function drawFish(g, ox, list) {
  list.forEach((f) => {
    const x = Math.round(f.x + ox);
    const y = Math.round(f.y);
    const d = f.dir;
    // skin: o peixe da imagem olha para a direita (vira sozinho)
    const img = skinImg(ANIMAL_SKINS.fish(f.kind || 1));
    if (img) {
      const h = img.naturalHeight || img.height;
      const w = img.naturalWidth || img.width;
      skinAt(g, img, d > 0 ? x - w / 2 : x + w / 2, y + h / 2, d < 0);
      return;
    }
    const sp = fishSprite(f.kind || 1, f.big, Math.floor((f.ph * 3 + performance.now() / (f.jump ? 60 : 150)) % 4));
    skinAt(g, sp, d > 0 ? x - sp.width / 2 : x + sp.width / 2, y + sp.height / 2, d < 0);
  });
}

/** Estrelinha que sai da varinha da Fada, com o centro em (x, y). */
export function drawStarShot(g, x, y) {
  ["...o...", "...y...", ".oyyyo.", "oyywyyo", ".oyyyo.", "...y...", "...o..."].forEach((row, j) => [...row].forEach((ch, i) => ch !== "." && px(g, x + i - 3, y + j - 3, { o: "#f59e0b", y: "#fde047", w: "#ffffff" }[ch])));
}
