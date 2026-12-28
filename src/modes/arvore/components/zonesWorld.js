/* =========================================================
   MINA E MADEIREIRA (vista de cima, como a horta)
   Mapas de quadradinhos de 32 px, com a saída embaixo, no meio
   (colunas 14 e 15). O mapa cresce com o nível: 18 × 16 (como a
   horta), 24 × 22 e 30 × 28. A posição de tudo é sempre a do mapa
   maior; os níveis menores mostram só o pedaço perto da saída.
   - Mina: clara onde se anda, escura nas paredes em volta;
     minérios quebram com a picareta e voltam 12 horas depois.
   - Madeireira: clareira cheia de árvores de 6 tipos; o machado
     derruba as adultas (madeira + muda); a muda plantada no toco
     vira árvore em 12 horas, em 4 fases.
========================================================= */
import { softCanvas } from "./artCache.js";
import { treeStage } from "../lib/garden.js";
import { PAL, px, rect, rng } from "./pixelWorld.js";
import { FT, TREE_TYPES } from "./trees.js";
import { beachBits, ownLand, sceneRing, withHead } from "./clearingScenes.js";
import { canopyEdge, canopyFront, drawCrown, fenceRow, paintLand, scatter, shrub, tuft } from "./clearing.js";
import { post, wall } from "./entrances.js";
import { mineShop, paintMine } from "./mineWorld.js";
import { ORE_VARIANTS, oreRock } from "./rocks.js";
import { SPRITES, drawSprite, oreSkinPath, skinImg } from "../../../shared/skins.js";

export { ORE_VARIANTS };
export { ALL_TREES, PICKED, TREE_TYPES, drawWoodTree, treeFile, treeSpriteFor } from "./trees.js";

export const ZONES = ["mine", "woods"];
export const ZCOLS = 30;
export const ZROWS = 28;
const ZW = ZCOLS * FT;
const ZH = ZROWS * FT;
// parte de dentro em cada nível (a borda tem sempre 3 quadradinhos)
const ZONE_IN = [
  { c0: 9, c1: 20, r0: 15, r1: 24 },
  { c0: 6, c1: 23, r0: 9, r1: 24 },
  { c0: 3, c1: 26, r0: 3, r1: 24 }
];
const IN = ZONE_IN[2]; // o mapa maior
export const zoneIn = (level) => ZONE_IN[level - 1] || ZONE_IN[0];
/** Pedaço do mapa que aparece no nível (em pixels). */
export const zoneBox = (level) => {
  const Z = zoneIn(level);
  return { x: (Z.c0 - 3) * FT, y: (Z.r0 - 3) * FT, w: (Z.c1 - Z.c0 + 7) * FT, h: (Z.r1 - Z.r0 + 7) * FT };
};
const within = (Z, c, r) => c >= Z.c0 && c <= Z.c1 && r >= Z.r0 && r <= Z.r1;
export const inZoneLevel = (s, level) => within(zoneIn(level), s.c, s.r);
export const ZONE_SIGN = { c: 16, r: 24 }; // placa do nível, ao lado da saída
export const HUNT_TOTEM = { c: 13, r: 24 }; // totem da caçada, do outro lado da saída (só na madeireira)
const GATE = [14, 15];
export const ZONE_START = { x: 15 * FT, y: 25 * FT - 2 };
export const ZONE_EXIT_Y = 26 * FT - 6;
export const isZoneGate = (c, r) => r > IN.r1 && GATE.includes(c);
const corridor = (c, r) => GATE.includes(c) || r === 13 || (r >= 22 && c >= 12 && c <= 17);

// lugares dos minérios (sorteados uma vez; corredores livres)
export const ORE_SPOTS = (() => {
  const r = rng(909);
  const out = [];
  for (let row = IN.r0; row <= IN.r1; row++) {
    for (let col = IN.c0; col <= IN.c1; col++) {
      if (corridor(col, row)) continue;
      if (r() < 0.2 && !out.some((s) => Math.abs(s.c - col) + Math.abs(s.r - row) < 2)) out.push({ c: col, r: row });
    }
  }
  return out;
})();
export const TREE_SPOTS = (() => {
  const r = rng(717);
  const out = [];
  for (let row = IN.r0 + 1; row <= IN.r1; row += 3) {
    for (let col = IN.c0 + 1; col <= IN.c1; col += 3) {
      const c = col + Math.floor(r() * 2);
      const rr = Math.min(IN.r1, row + Math.floor(r() * 2));
      if (corridor(c, rr) || r() < 0.15) continue;
      out.push({ c, r: rr, type: TREE_TYPES[Math.floor(r() * TREE_TYPES.length)] });
    }
  }
  return out;
})();
/** Loja da Rubi no nível da mina (sempre no canto da sala). */
export const rubiShop = (level) => mineShop(zoneIn(level));
/** O minério aparece no nível? (a loja da Rubi e o lugar de comprar ficam livres) */
export const oreInLevel = (s, level) => {
  const M = rubiShop(level);
  return inZoneLevel(s, level) && !(s.c <= M.c1 + 1 && s.r >= M.r0);
};
const spotAt = (list, c, r, level) => (within(zoneIn(level), c, r) ? list.findIndex((s) => s.c === c && s.r === r) : -1);
export const oreAt = (c, r, level) => {
  const i = spotAt(ORE_SPOTS, c, r, level);
  return i >= 0 && oreInLevel(ORE_SPOTS[i], level) ? i : -1;
};
export const treeAt = (c, r, level) => spotAt(TREE_SPOTS, c, r, level);
/** Quantos minérios / árvores cabem no nível. */
export const zoneCount = (zone, level) => (zone === "mine" ? ORE_SPOTS.filter((s) => oreInLevel(s, level)) : TREE_SPOTS.filter((s) => inZoneLevel(s, level))).length;

/** Dá para andar? (minério inteiro e árvore jovem/adulta bloqueiam) */
export function zoneSolid(zone, c, r, ctx) {
  if (r > IN.r1) return !(GATE.includes(c) && r < ZROWS);
  if (!within(zoneIn(ctx.level), c, r)) return true;
  if (c === ZONE_SIGN.c && r === ZONE_SIGN.r) return true;
  if (zone === "mine") {
    const M = rubiShop(ctx.level);
    if (within(M, c, r)) return true;
    const i = oreAt(c, r, ctx.level);
    return i >= 0 && !ctx.mined.includes(i);
  }
  if (c === HUNT_TOTEM.c && r === HUNT_TOTEM.r) return true;
  const i = treeAt(c, r, ctx.level);
  if (i < 0) return false;
  const st = treeStage(ctx.trees[i], ctx.now);
  return st === -1 || st >= 2;
}

function mk(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  return { c, g };
}
/** Recorta o mapa inteiro no pedaço do nível. */
function crop(c, level) {
  const b = zoneBox(level);
  if (b.w === c.width && b.h === c.height) return c;
  const out = softCanvas(b.w, b.h);
  out.g.drawImage(c, -b.x, -b.y);
  return out.c;
}

/* =========================================================
   MINA
========================================================= */
function torchesOf(IN) {
  const list = [];
  for (let c = IN.c0 + 2; c < IN.c1; c += 5) list.push([c + 0.5, IN.r0 - 0.4]);
  for (let r = IN.r0 + 3; r < IN.r1; r += 5) {
    list.push([IN.c0 - 0.4, r]);
    list.push([IN.c1 + 1.4, r]);
  }
  list.push([12.5, IN.r1 + 0.9], [17.5, IN.r1 + 0.9]);
  return list.map(([c, r]) => ({ x: Math.round(c * FT), y: Math.round(r * FT) }));
}

export function buildMine(level = 1) {
  const Z = zoneIn(level);
  const torches = torchesOf(Z);
  const { c, g } = softCanvas(ZW, ZH);
  paintMine(g, ZW, ZH, Z, GATE, torches, zoneBox(level));
  return { c: crop(c, level), torches };
}

/** Fogo das tochas (anima a cada quadro). */
export function drawTorchFlames(g, ox, top, t, torches) {
  torches.forEach((tc, i) => {
    const x = tc.x + ox;
    const y = tc.y + top;
    const f = Math.sin(t * 12 + i * 1.7) > 0 ? 1 : 0;
    if (!drawSprite(g, SPRITES.flame, x, y - 6 - f)) drawFlame(g, x, y - f);
  });
}
export function drawFlame(g, x, y) {
  rect(g, x - 2, y - 6, 5, 5, "#f59e0b");
  rect(g, x - 1, y - 9, 3, 4, "#fbbf24");
  px(g, x, y - 10, "#fde68a");
}

// minério: rocha com o minério dentro, em 4 formatos (desenho guardado)
const oreCache = new Map();
export function oreSprite(type, v = 0) {
  const key = `${type}|${v}`;
  if (!oreCache.has(key)) {
    const { c, g } = mk(FT, FT);
    oreRock((x, y, col) => px(g, x, y, col), type, v);
    oreCache.set(key, c);
  }
  return oreCache.get(key);
}
/** Minério no quadradinho; rachaduras a cada golpe. `v` escolhe o formato. */
export function drawOre(g, x, y, type, hits, shake = 0, v = 0) {
  const img = skinImg(oreSkinPath(type, v)) || skinImg(oreSkinPath(type)) || oreSprite(type, v);
  g.drawImage(img, x + shake, y);
  const cx = x + 16 + shake;
  const cy = y + 20;
  for (let k = 0; k < hits; k++) {
    const a = k * 2.1;
    for (let s = 0; s < 7; s++) px(g, cx + Math.cos(a) * s + (s % 2), cy + Math.sin(a) * s, "#1f1a16");
  }
}

/* =========================================================
   MADEIREIRA
========================================================= */
export function buildWoods(season, level = 1, scene = "") {
  const own = ownLand(scene);
  const beach = own === "praia";
  // na praia o chão é areia, com um pouco de terra embaixo de cada árvore
  const spots = TREE_SPOTS.filter((s) => inZoneLevel(s, level)).map((s) => [s.c * FT + FT / 2, s.r * FT + FT - 5]);
  const soil = (x, y) => spots.reduce((m, [a, b]) => (Math.abs(x - a) > 40 || Math.abs(y - b) > 24 ? m : Math.max(m, 24 - Math.hypot(x - a, (y - b) * 1.9))), -40);
  const IN = zoneIn(level);
  const P = PAL[season] || PAL.verao;
  const r = rng(515);
  const box = zoneBox(level);
  const { c, g } = softCanvas(ZW, ZH);
  const X0 = IN.c0 * FT;
  const X1 = (IN.c1 + 1) * FT;
  const Y0 = IN.r0 * FT;
  const Y1 = (IN.r1 + 1) * FT;
  const mid = 15 * FT;
  // trilha da porteira até o meio (e uma atravessando, quando o mapa é grande)
  const topY = Math.max(12, IN.r0 + 1) * FT;
  const cross = IN.r0 < 13;
  const trail = (x, y) => {
    const a = Math.min(25 - Math.abs(x - mid - Math.sin(y * 0.03) * 7), y - topY);
    const b = cross ? Math.min(14 - Math.abs(y - 13 * FT - 17 - Math.sin(x * 0.03) * 5), x - X0 - 18, X1 - 18 - x) : -99;
    // roda de terra pisada no encontro das trilhas
    const hub = 44 - Math.hypot(x - mid, (y - Math.max(topY + 20, 13 * FT + 17)) * 1.4);
    return Math.max(a, b, hub);
  };
  paintLand(g, box, P, {
    scene: own,
    dirtAt: beach ? soil : trail,
    stoneAt: beach ? (x, y) => trail(x, y) - 8 : undefined,
    wallAt: (x, y) => (y > Y1 + 16 ? 40 : Math.min(x - X0 + 4, X1 + 4 - x, y - Y0 + 6)),
    few: beach ? 0 : 0.5,
    seed: 61
  });
  const spot = () => [X0 + r() * (X1 - X0), Y0 + 6 + r() * (Y1 - Y0 - 8)];
  if (beach) beachBits(g, r, P, Math.round(((X1 - X0) * (Y1 - Y0)) / 1500), spot, (x, y) => trail(x, y) < -8 && soil(x, y) < -4);
  else scatter(g, r, P, Math.round(((X1 - X0) * (Y1 - Y0)) / 900), spot, (x, y) => trail(x, y) < -8, ["#f472b6", "#fde047", "#ffffff", "#a78bfa", "#fb923c", "#8ec5ff"]);
  // capim abraçando a beirada da trilha
  for (let i = 0; i < 1500; i++) {
    const [x, y] = spot();
    const d = trail(x, y);
    if (d < -3 && d > -9 && r() < (beach ? 0.05 : 0.6)) tuft(g, Math.round(x), Math.round(y), P);
  }
  if (beach) spots.forEach(([x, y]) => { for (let k = 0; k < 6; k++) tuft(g, Math.round(x + (r() - 0.5) * 42), Math.round(y + 3 + r() * 8), P, k === 0); });
  // mata fechada em volta (na praia, coqueiros e o mar; na ilha, o céu)
  const crowns = own ? sceneRing(g, r, box, [X0, Y0, X1, Y1], season, own, mid, Y1 + 34) : null;
  const ring = [];
  [[-88, 0], [-60, 14], [-34, 21], [-4, 0]].forEach(([dy, off], k) => { for (let x = X0 - 90 + off; x < X1 + 90; x += 31) ring.push([x + (r() - 0.5) * 10, Y0 + 2 + dy + r() * 8, k]); });
  for (let y = Y0 + 20; y < Y1 + 60; y += 19) [[X0 - 74, 9], [X1 + 74, 9], [X0 - 44, 0], [X1 + 44, 0], [X0 - 16, 9], [X1 + 16, 9]].forEach(([x, dy]) => ring.push([x + (r() - 0.5) * 9, y + dy + r() * 5, 1]));
  if (!own) ring.sort((a, b) => a[1] - b[1]).forEach(([x, y]) => drawCrown(g, x, y, Math.floor(r() * 32), season));
  // arbustos na beirada, quebrando a linha das copas
  for (let i = 0; !own && i < (IN.c1 - IN.c0) * 1.2; i++) {
    const side = i % 3;
    const x = side === 0 ? X0 + 8 + r() * 8 : side === 1 ? X1 - 8 - r() * 8 : X0 + 20 + r() * (X1 - X0 - 40);
    const y = side === 2 ? Y0 + 16 + r() * 6 : Y0 + 40 + r() * (Y1 - Y0 - 60);
    if (trail(x, y) < -20) shrub(g, x, y, Math.floor(r() * 32), season);
  }
  // cerca embaixo, com a porteira aberta entre dois troncos grossos
  fenceRow(g, X0 - 12, GATE[0] * FT - 6, Y1 + 2, P);
  fenceRow(g, (GATE[1] + 1) * FT + 6, X1 + 12, Y1 + 2, P);
  [GATE[0] * FT - 12, (GATE[1] + 1) * FT + 2].forEach((x) => {
    post(g, x, Y1 + 28, 11, 36);
    rect(g, x, Y1 - 9, 11, 3, "#e2bb80");
    wall(g, x - 2, x + 12, Y1 + 30, () => 10, r);
  });
  if (!own) {
    canopyFront(g, X0 - 90, X1 + 90, ZH - 4, season, mid);
    canopyEdge(g, box, season);
  }
  return { c: crowns ? withHead(crop(c, level), box, crowns) : crop(c, level) };
}
