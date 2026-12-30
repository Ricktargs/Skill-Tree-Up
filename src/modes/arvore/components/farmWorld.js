/* =========================================================
   HORTA (vista de cima)
   Um mapa de quadradinhos de 32 px: cerca de madeira em volta,
   um pomar no alto e dos lados, canteiros de 4 × 6 (mais a cada nível), caminhos,
   poço (enche o regador), a placa do nível e mata fechada do lado de fora.
========================================================= */
import { softCanvas } from "./artCache.js";
import { BED_COLS, BED_ROWS, CROPS, bedsAt, isBig, outsideTiles, stageOf, isWet } from "../lib/garden.js";
import { doubled } from "./bigPixels.js";
import { beachBits, ownLand, sceneRing, withHead } from "./clearingScenes.js";
import { canopyEdge, canopyFront, drawCrown, fenceColumn, fenceRow, noise, paintLand, pebble, scatter, shrub, tuft } from "./clearing.js";
import { beam, lamp, moss, post, roof, wall } from "./entrances.js";
import { paintItem } from "./itemArt.js";
import { STONE } from "./stoneTones.js";
import { FT, ORCHARD_TYPES } from "./trees.js";
import { hash } from "./villageTree.js";
import { GARDEN_X, GROUND, PAL, rng, rect, px, disc } from "./pixelWorld.js";
import { SPRITES, bigSkinPath, cropSkinPath, drawSprite, skinImg } from "../../../shared/skins.js";

// todos os canteiros, na ordem em que abrem (2 no nível 1, 6 no 2, 12 no 3)
const SIDE = 4; // colunas de gramado de cada lado, com árvores
const BEDS = [
  [4, 8], [10, 8],
  [16, 8], [4, 15], [10, 15], [16, 15],
  [22, 8], [22, 15], [4, 22], [10, 22], [16, 22], [22, 22]
].map(([c, r]) => ({ c: c + SIDE, r }));
export { FT } from "./trees.js";
// pomar: [coluna, fileira, para o lado, para baixo], sem fila certa para parecer que nasceram ali
const TOP = [[3, 5, 4, -3], [5, 3, -6, 2], [8, 4, 5, -5], [10, 3, 2, 4], [11, 5, 7, -19], [13, 3, -4, -4], [16, 4, 3, 3], [18, 3, 6, -2], [21, 5, -5, -17], [22, 3, 7, 3], [25, 4, -3, -5], [27, 3, 4, 2], [28, 5, 6, -20], [31, 3, -6, -3], [33, 4, 2, 3]];
const LEFT = [[5, 8, 3, 2], [3, 10, 5, -4], [6, 12, -9, 3], [4, 14, -2, -3], [5, 17, 7, 2], [3, 19, 3, -5], [6, 20, -8, 1], [4, 23, 6, 3], [5, 25, -6, -2], [3, 26, 4, 4], [6, 27, -10, -4], [4, 29, -4, 2], [6, 31, -7, -2]];
const RIGHT = [[3, 7, -4, 3], [1, 9, -5, -2], [4, 11, 10, 1], [2, 13, 3, -4], [1, 16, -3, 3], [3, 18, 6, -3], [2, 20, -6, 2], [4, 22, 9, -2], [1, 24, -4, 4], [3, 25, 3, 0], [2, 27, 7, -3], [4, 28, 8, 4], [1, 30, 4, -2]]; // coluna contada da cerca da direita
// coqueiros a mais, espalhados entre as outras (coluna negativa = contada da cerca da direita)
const PALMS = [[7, 3, 3, 2], [19, 5, -3, -18], [24, 3, 5, -2], [30, 5, -4, -16], [3, 8, -3, 4], [6, 10, -8, -3], [3, 16, 2, 3], [4, 21, 6, 4], [3, 23, -2, 2], [6, 24, -7, 3], [4, 27, -5, 0], [-1, 7, 2, 2], [-4, 9, 9, 3], [-1, 13, 5, -3], [-4, 14, 12, 4], [-4, 19, 8, 0], [-1, 19, 4, 3], [-2, 23, 5, 2], [-4, 26, 10, -4], [-1, 27, 3, 2]];
const tree = (kind, i, c, r, dx, dy) => ({ id: `horta:${kind}${i}`, type: ORCHARD_TYPES[(i * (kind ? 4 : 1) + (kind === "d" ? 7 : 2)) % ORCHARD_TYPES.length], c, r, dx, dy });
/** As árvores de um nível: as do alto que cabem até a cerca e as dos lados até a porteira. */
const orchard = ({ c1, r1 }) => [
  ...TOP.map(([c, r, dx, dy], i) => tree("", i, c, r, dx, dy)).filter((q) => q.c < c1),
  ...LEFT.map(([c, r, dx, dy], i) => tree("e", i, c, r, dx, dy)).filter((q) => q.r < r1 - 1),
  ...RIGHT.map(([c, r, dx, dy], i) => tree("d", i, c1 - c, r, dx, dy)).filter((q) => q.r < r1 - 1),
  ...PALMS.map(([c, r, dx, dy], i) => ({ id: `horta:p${i}`, type: "coqueiro", c: c < 0 ? c1 + c : c, r, dx, dy })).filter((q) => q.c < c1 && q.r < r1 - 1)
];
const LAWN = 6 * FT - 10; // até onde vai o gramado do pomar
// Níveis da horta: o mapa cresce para a direita e para baixo, então os
// canteiros de antes (e o que está plantado neles) ficam no mesmo lugar.
// Embaixo dos canteiros: a passagem, a fileira da placa e a cerca. O poço fica no gramado da direita, no canto de baixo.
const LAYOUTS = [
  { cols: 26, rows: 19, gate: [12, 13] },
  { cols: 32, rows: 26, gate: [12, 13] },
  { cols: 38, rows: 33, gate: [18, 19] }
].map((L, i) => {
  const fence = { c0: 2, c1: L.cols - 3, r0: 2, r1: L.rows - 3 };
  return {
    ...L,
    w: L.cols * FT,
    h: L.rows * FT,
    fence,
    beds: BEDS.slice(0, bedsAt(i + 1)),
    // caminhos entre os canteiros
    paths: [12, 13, 18, 19, 24, 25].filter((c) => c < fence.c1 - 1 - SIDE),
    trees: orchard(fence),
    well: { c: fence.c1 - 3, r: fence.r1 - 2, w: 2, h: 2 },
    crate: { c: 15, r: 6 },
    sign: { c: L.gate[1] + 1, r: fence.r1 - 1 }, // placa do nível
    start: { x: (L.gate[0] + 1) * FT, y: fence.r1 * FT - 2 },
    exitY: (fence.r1 + 1) * FT - 6
  };
});
export const farmLayout = (level) => LAYOUTS[level - 1] || LAYOUTS[0];

/** Índice do quadradinho de terra ou -1. */
export function bedIndex(c, r, level) {
  const { beds } = farmLayout(level);
  for (let b = 0; b < beds.length; b++) {
    const B = beds[b];
    if (c >= B.c && c < B.c + BED_COLS && r >= B.r && r < B.r + BED_ROWS) return b * BED_COLS * BED_ROWS + (r - B.r) * BED_COLS + (c - B.c);
  }
  return -1;
}
export const tileOfIndex = (i) => {
  const b = Math.floor(i / (BED_COLS * BED_ROWS));
  const k = i % (BED_COLS * BED_ROWS);
  return { c: BEDS[b].c + (k % BED_COLS), r: BEDS[b].r + Math.floor(k / BED_COLS) };
};
export const isWell = (c, r, level) => {
  const W = farmLayout(level).well;
  return c >= W.c && c < W.c + W.w && r >= W.r && r < W.r + W.h;
};
export const isGate = (c, r, level) => {
  const L = farmLayout(level);
  return r === L.fence.r1 && L.gate.includes(c);
};
export const isFarmSign = (c, r, level) => {
  const { sign } = farmLayout(level);
  return c === sign.c && r === sign.r;
};

/** A caixa de verduras: mostra ou esconde a lista do que você tem. */
export const isCrate = (c, r, level) => {
  const { crate } = farmLayout(level);
  return c === crate.c && r === crate.r;
};

/** A árvore do pomar com o tronco neste quadradinho, ou null. */
export const farmTree = (c, r, level) => farmLayout(level).trees.find((q) => q.c === c && q.r === r) || null;
/** Onde o tronco pisa, no mapa. */
export const treeFoot = (q) => [(q.c + 0.5) * FT + q.dx, (q.r + 1) * FT - 5 + q.dy];

/** Postes de lampião lá dentro, na beira dos canteiros e no começo dos corredores: { c, r, side }. */
export function farmPosts(level) {
  const { beds, fence, paths } = farmLayout(level);
  const rows = [...new Set(beds.map((B) => B.r))];
  return [
    ...rows.flatMap((r) => [{ c: fence.c0 + SIDE + 1, r: r + 3, side: 1 }, { c: fence.c1 - SIDE - 1, r: r + 3, side: -1 }]),
    ...paths.filter((_, i) => i % 2 === 0).map((c) => ({ c, r: rows[0] - 1, side: 1 }))
  ];
}
/** Onde o poste pisa, no mapa. */
export const postFoot = (q) => [q.c * FT + FT / 2, (q.r + 1) * FT - 6];
/** A parte dos canteiros, que de noite fica toda clara: { x, y, w, h }. */
export function farmYard(level) {
  const { fence } = farmLayout(level);
  const x = (fence.c0 + 1 + SIDE) * FT;
  return { x, y: LAWN, w: (fence.c1 - SIDE) * FT - x, h: fence.r1 * FT - LAWN };
}

/** Dá para andar neste quadradinho? */
export function farmSolid(c, r, level) {
  const { fence: FENCE, gate: GATE, crate: CRATE } = farmLayout(level);
  if (c < FENCE.c0 || c > FENCE.c1 || r < FENCE.r0 || r > FENCE.r1 + 1) return true;
  if (isGate(c, r, level) || r === FENCE.r1 + 1) return !GATE.includes(c);
  if (c === FENCE.c0 || c === FENCE.c1 || r === FENCE.r0 || r === FENCE.r1) return true;
  if (isWell(c, r, level) && isWell(c, r - 1, level)) return true; // só a parte de pedra; por trás dela e pela placa dá para passar
  if ((c === CRATE.c && r === CRATE.r) || farmTree(c, r, level) || farmPosts(level).some((q) => q.c === c && q.r === r)) return true;
  return false;
}

/* ---------------- desenho do mapa ---------------- */
function mk(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  return { c, g };
}
/** O poço sozinho: vai no chão do mapa e, com alguém atrás dele, por cima da pessoa. */
export const WELL_BOX = 40; // folga em volta do desenho
const wells = {};
export function wellArt(season) {
  if (wells[season]) return wells[season];
  const { c, g } = mk(WELL_BOX * 2, WELL_BOX + 66);
  const P = PAL[season] || PAL.verao;
  const r = rng(77);
  const wx = WELL_BOX;
  const wy = WELL_BOX;
  g.fillStyle = "rgba(20, 24, 10, 0.35)";
  g.fillRect(wx - 25, wy + 58, 52, 5);
  const ring = (y) => Math.round(24 * Math.sqrt(1 - ((y - 47) / 15) ** 2));
  for (let y = 34; y <= 60; y++) {
    // parede redonda de pedras, com fiadas desencontradas
    const w = y > 47 ? ring(y) : 24;
    for (let x = -w; x <= w; x++) {
      const row = Math.floor((y - Math.round(Math.sqrt(Math.max(0, 1 - (x / 25) ** 2)) * 7)) / 6);
      const a = Math.asin(Math.max(-1, Math.min(1, x / 25))) * 16 + (row % 2) * 4 + 80;
      const joint = ((y - Math.round(Math.sqrt(Math.max(0, 1 - (x / 25) ** 2)) * 7)) % 6 + 6) % 6 === 0 || Math.floor(a) % 9 === 0;
      const C = STONE[[0, 2, 0, 1][Math.floor(hash(Math.floor(a / 9), row, 83) * 4)]];
      px(g, wx + x, wy + y, Math.abs(x) === w || y === 60 ? "#22252d" : joint ? "#3f3a35" : C[x < -10 ? 3 : x < 9 ? 2 : 1]);
    }
  }
  for (let y = -13; y <= 13; y++)
    for (let x = -25; x <= 25; x++) {
      const d = Math.hypot(x / 25, y / 13);
      const q = Math.hypot(x / 18, y / 8.5);
      if (d > 1) continue;
      const block = Math.floor((Math.atan2(y * 1.9, x) + Math.PI) * 2.4);
      const edge = Math.abs(((Math.atan2(y * 1.9, x) + Math.PI) * 2.4) % 1) < 0.09;
      let col;
      if (q > 1) col = d > 0.95 ? "#22252d" : edge ? "#3f3a35" : STONE[[0, 2, 0, 1][block % 4]][y < -2 ? 3 : 4];
      else if (q > 0.88) col = "#22252d";
      else if (y < -3) col = "#1a2c3f"; // sombra do beiral
      else col = (x * 2 + y * 5 + 200) % 23 < 3 && q < 0.7 ? "#a9dcf0" : y < 1 ? "#23557a" : "#2f7ba6";
      px(g, wx + x, wy + 34 + y, col);
    }
  [wx - 25, wx + 19].forEach((x) => post(g, x, wy + 38, 6, 26));
  beam(g, wx - 22, wy + 16, 45, 4);
  rect(g, wx, wy + 20, 1, 8, "#d9c08a");
  rect(g, wx - 5, wy + 27, 11, 9, "#24160d");
  rect(g, wx - 4, wy + 28, 9, 7, "#8a5a2e");
  rect(g, wx - 4, wy + 28, 3, 7, "#c08a4c");
  rect(g, wx - 5, wy + 31, 11, 1, "#8b95a5");
  roof(g, wx, wy + 14, 34, 20, P, r, ["#a04a30", "#84371f", "#642614"]);
  if (P.snow) moss(g, wx - 30, wx + 30, wy + 14, (x) => 20 - Math.floor((Math.abs(x - wx) / 34) * 20), P, r);
  else moss(g, wx - 30, wx - 14, wy + 14, (x) => 20 - Math.floor((Math.abs(x - wx) / 34) * 20), P, r);
  [-27, 25].forEach((d) => tuft(g, wx + d, wy + 61, P, true));
  return (wells[season] = c);
}
/** Onde ficam os lampiões da horta: { x, y (a chama), glow }. */
export function farmLamps(level) {
  const { gate, fence } = farmLayout(level);
  const low = fence.r1 * FT;
  return [
    ...[gate[0] * FT - 8, (gate[1] + 1) * FT + 8].map((x) => ({ x, y: low - 10, glow: 42 })),
    ...[fence.c0, fence.c1].flatMap((c) => [0.3, 0.65, 1].map((k) => ({ x: c * FT + FT / 2, y: Math.round(fence.r0 * FT + (low - fence.r0 * FT) * k) - 10, glow: 38 })))
  ];
}
export function buildFarm(season, level = 1, scene = "") {
  const own = ownLand(scene);
  const beach = own === "praia";
  const { w: FW, h: FH, fence: FENCE, gate: GATE, beds, well: WELL, crate: CRATE, paths } = farmLayout(level);
  const P = PAL[season] || PAL.verao;
  const r = rng(404);
  const { c, g } = softCanvas(FW, FH);
  // quintal de terra dentro da cerca e o calçamento entre os canteiros
  const X0 = (FENCE.c0 + 1) * FT;
  const X1 = FENCE.c1 * FT;
  const Y0 = (FENCE.r0 + 1) * FT;
  const Y1 = FENCE.r1 * FT;
  const gx0 = GATE[0] * FT + 5;
  const gx1 = (GATE[1] + 1) * FT - 5;
  const strips = paths.filter((_, i) => i % 2 === 0).map((col) => [col * FT + 7, (col + 2) * FT - 7]);
  const inside = (x, y, a, b, t, d) => Math.min(x - a, b - x, y - t, d - y);
  const yard = (x, y) => Math.max(inside(x, y, X0 + SIDE * FT + 4, X1 - SIDE * FT - 4, LAWN, Y1 - 6), inside(x, y, gx0 - 4, gx1 + 4, Y1 - 20, FH + 40));
  const paved = (x, y) => {
    let best = inside(x, y, gx0, gx1, Y1 - 30, FH + 40);
    strips.forEach(([a, b]) => (best = Math.max(best, inside(x, y, a, b, LAWN + 6, Y1 - (a === gx0 + 2 ? -40 : 14)))));
    return best;
  };
  // na praia o quintal é de areia: a terra fica só em volta dos canteiros
  const soil = (x, y) => Math.max(...beds.map((B) => inside(x, y, B.c * FT - 13, (B.c + BED_COLS) * FT + 13, B.r * FT - 14, (B.r + BED_ROWS) * FT + 17)));
  paintLand(g, { x: 0, y: 0, w: FW, h: FH }, P, { scene: own, dirtAt: beach ? soil : yard, stoneAt: paved, wallAt: (x, y) => Math.min(x - 48, FW - 48 - x, y - 58), few: beach ? 0 : 0.12, seed: 71 });

  const onBed = (x, y, m = 8) => beds.some((B) => x > B.c * FT - m && x < (B.c + BED_COLS) * FT + m && y > B.r * FT - m && y < (B.r + BED_ROWS) * FT + m);
  const colors = P.flower.length ? P.flower : ["#ffffff"];
  // gramado em volta: capim e flores; na terra, só capim e pedrinhas perto da cerca
  if (beach) beachBits(g, r, P, Math.round((FW + FH) / 7), () => [X0 + r() * (X1 - X0), Y0 + 14 + r() * (Y1 - Y0 - 10)], (x, y) => !onBed(x, y, 16) && paved(x, y) < -8);
  else scatter(g, r, P, Math.round((FW + FH) / 6), () => [44 + r() * (FW - 88), 62 + r() * (FH - 90)], (x, y) => yard(x, y) < -8 && (x < gx0 - 14 || x > gx1 + 14), colors);
  for (let i = 0; i < FW / 3; i++) {
    const x = Math.round(X0 + r() * (X1 - X0));
    const y = Math.round(Y0 + r() * (Y1 - Y0));
    const d = yard(x, y);
    if (d < 0 || d > 26 || onBed(x, y) || paved(x, y) > -5) continue;
    if (r() < (beach ? 0.25 : 0.8)) tuft(g, x, y, P, r() < 0.3);
    else if (beach && i % 4) continue;
    else pebble(g, x, y, 5 + Math.floor(r() * 4), i);
  }

  /* ---------- canteiros: moldura de troncos e terra fofa em leiras ---------- */
  const LOAM = ["#2c1a0e", "#422815", "#57361d", "#6d4627", "#875b36"];
  beds.forEach((B, b) => {
    const x0 = B.c * FT;
    const y0 = B.r * FT;
    const w = BED_COLS * FT;
    const h = BED_ROWS * FT;
    g.fillStyle = "rgba(20, 12, 4, 0.35)";
    g.fillRect(x0 - 5, y0 + h + 4, w + 11, 3);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        // três leiras por quadradinho, com a crista clara e o sulco escuro
        const wob = Math.round((noise(x + b * 300, y, 9, 81) - 0.5) * 2.4);
        const f = (((y + wob) % 11) + 11) % 11;
        let k = f < 2 ? 3.2 : f < 5 ? 2.4 : f < 8 ? 1.6 : 0.5;
        k += (hash(x >> 1, y >> 1, 82 + b) - 0.5) * 1.5;
        if (x % FT === 0 || y % FT === 0) k -= 1.3; // divisão de leve entre os quadradinhos
        if (y < 3 || x < 2) k -= 1;
        px(g, x0 + x, y0 + y, LOAM[Math.max(0, Math.min(4, Math.round(k)))]);
      }
    beam(g, x0 - 4, y0 - 5, w + 8, 5);
    [x0 - 5, x0 + w].forEach((x) => ["#c99257", "#a8743e", "#8a5a2e", "#6b4423", "#4b2e14"].forEach((col, i) => rect(g, x + i, y0 - 3, 1, h + 6, col)));
    beam(g, x0 - 4, y0 + h, w + 8, 5);
    [[x0 - 6, y0 + 2], [x0 + w - 1, y0 + 2], [x0 - 6, y0 + h + 6], [x0 + w - 1, y0 + h + 6]].forEach(([x, y]) => {
      post(g, x, y, 7, 11);
      rect(g, x, y - 11, 7, 2, P.snow ? "#ffffff" : "#e2bb80");
    });
    // capim nascendo no pé da madeira
    for (let k = 0; k < 7; k++) tuft(g, Math.round(x0 + r() * w), y0 + h + 8, P);
  });

  /* ---------- cerca e porteira ---------- */
  fenceRow(g, FENCE.c0 * FT + 16, (FENCE.c1 + 1) * FT - 16, FENCE.r0 * FT - 2, P);
  [FENCE.c0, FENCE.c1].forEach((col) => fenceColumn(g, col * FT + FT / 2, FENCE.r0 * FT + 18, FENCE.r1 * FT + 22, P));
  fenceRow(g, FENCE.c0 * FT + 16, GATE[0] * FT - 8, FENCE.r1 * FT - 2, P);
  fenceRow(g, (GATE[1] + 1) * FT + 8, (FENCE.c1 + 1) * FT - 16, FENCE.r1 * FT - 2, P);
  [GATE[0] * FT - 13, (GATE[1] + 1) * FT + 3].forEach((x) => {
    const top = () => 27;
    wall(g, x - 1, x + 11, Y1 + 25, top, r);
    rect(g, x - 2, Y1 - 5, 15, 4, "#22252d");
    rect(g, x - 1, Y1 - 5, 13, 2, "#bdc2c9");
    moss(g, x - 1, x + 5, Y1 + 25, () => 29, P, r);
    [-3, 13].forEach((d) => tuft(g, x + d, Y1 + 25, P));
  });

  /* ---------- lampiões: na porteira e na cerca ---------- */
  farmLamps(level).forEach(({ x, y }) => lamp(g, x, y - 4, null));

  /* ---------- poço ---------- */
  g.drawImage(wellArt(season), WELL.c * FT + FT - WELL_BOX, WELL.r * FT - WELL_BOX);

  /* ---------- caixote com a colheita ---------- */
  const cx = CRATE.c * FT + 2;
  const cy = CRATE.r * FT + 8;
  g.fillStyle = "rgba(20, 24, 10, 0.35)";
  g.fillRect(cx - 1, cy + 22, 31, 3);
  ["cenoura", "tomate", "batata"].forEach((id, i) => {
    const it = paintItem(`crop:${id}`, 0.62);
    for (let y = 0; y < it.n; y++) for (let x = 0; x < it.n; x++) if (it.get(x, y)) px(g, cx - 1 + i * 8 + x, cy - 9 + (i % 2) * 2 + y, it.get(x, y));
  });
  rect(g, cx, cy + 3, 28, 20, "#24160d");
  [0, 1, 2].forEach((k) => beam(g, cx + 1, cy + 4 + k * 6, 26, 5));
  [cx, cx + 24].forEach((x) => post(g, x, cy + 23, 5, 21));

  /* ---------- mata em volta ---------- */
  if (own) {
    const box = { x: 0, y: 0, w: FW, h: FH };
    const crowns = sceneRing(g, r, box, [FENCE.c0 * FT, FENCE.r0 * FT, (FENCE.c1 + 1) * FT, Y1], season, own, (GATE[0] + 1) * FT, Y1 + 30);
    return withHead(c, box, crowns);
  }
  const edge = [];
  for (let x = 20; x <= FW - 20; x += 29) edge.push([x + 14, 42 + r() * 4], [x, 58 + r() * 5]);
  for (let y = 80; y < FH - 6; y += 18) edge.push([8, y - 6], [FW - 8, y - 6], [35 + r() * 6, y + r() * 4], [FW - 35 - r() * 6, y + r() * 4]);
  edge.sort((a, b) => a[1] - b[1]).forEach(([x, y]) => drawCrown(g, x, y, Math.floor(r() * 32), season));
  canopyFront(g, 10, FW - 10, FH + 8, season, (GATE[0] + 1) * FT);
  canopyEdge(g, { x: 0, y: 0, w: FW, h: FH }, season, 13);
  // arbustos encostados na cerca, do lado de dentro
  for (let i = 0; i < FENCE.r1 - FENCE.r0 - 2; i += 2) {
    const [x, y] = [X0 + 9 + r() * 4, (FENCE.r0 + 3 + i) * FT + r() * 10];
    shrub(g, x, y, Math.floor(r() * 32), season);
    if (y < Y1 - 6) continue;
    // a cerca de baixo passa na frente do matinho
    g.save();
    g.beginPath();
    g.rect(x - 40, Y1 - 4, 80, 40);
    g.clip();
    fenceRow(g, FENCE.c0 * FT + 16, GATE[0] * FT - 8, Y1 - 2, P);
    g.restore();
  }
  return c;
}

/* ---------------- placa do nível (horta, mina e madeireira) ---------------- */
export function drawSignBoard(g, x, y) {
  g.fillStyle = "rgba(20, 10, 0, 0.28)";
  g.fillRect(x + 7, y + 28, 19, 3);
  rect(g, x + 14, y + 17, 5, 13, "#4b2e14");
  rect(g, x + 15, y + 17, 2, 13, "#8a5a2e");
  rect(g, x + 2, y + 1, 28, 19, "#3b2412");
  rect(g, x + 3, y + 2, 26, 17, "#a8743e");
  rect(g, x + 3, y + 2, 26, 2, "#c99257");
  rect(g, x + 3, y + 10, 26, 1, "#8a5a2e");
  rect(g, x + 3, y + 17, 26, 2, "#8a5a2e");
  [[4, 4], [27, 4], [4, 15], [27, 15]].forEach(([dx, dy]) => px(g, x + dx, y + dy, "#3b2412"));
  // seta para cima
  for (let k = 0; k < 4; k++) rect(g, x + 15 - k, y + 4 + k, 2 + k * 2, 1, "#fff1c7");
  rect(g, x + 14, y + 8, 4, 3, "#fff1c7");
}
/** Placa com um quadradinho dourado por nível; `ready` = já dá para pagar o próximo. */
export function drawLevelSign(g, x, y, level, t, ready) {
  if (!drawSprite(g, SPRITES.levelSign, x + FT / 2 - 0.5, y + FT / 2 - 0.5)) drawSignBoard(g, x, y);
  for (let k = 0; k < 3; k++) {
    rect(g, x + 8 + k * 6, y + 12, 5, 4, "#3b2412");
    rect(g, x + 9 + k * 6, y + 13, 3, 2, k < level ? "#facc15" : "#7a4a22");
  }
  if (!ready) return;
  const by = y - 9 + Math.round(Math.sin(t * 4));
  for (let k = 0; k < 4; k++) rect(g, x + 15 - k, by + k, 2 + k * 2, 1, "#facc15");
  rect(g, x + 14, by + 4, 4, 3, "#facc15");
}

/* ---------------- plantas (mudam com o tempo) ---------------- */
// x, y = canto do quadradinho já na tela
export function drawSoilState(g, x, y, tile, now, t, raining = false) {
  if (!isWet(tile, now, raining)) return;
  if (!drawSprite(g, SPRITES.wetSoil, x + FT / 2 - 0.5, y + FT / 2 - 0.5)) drawWet(g, x, y);
  if (Math.sin(t * 2 + x * 0.1 + y * 0.07) > 0.5) {
    px(g, x + 8, y + 15, "#93c5fd");
    px(g, x + 22, y + 6, "#93c5fd");
  }
}
export function drawWet(g, x, y) {
  // terra encharcada: mais escura e fria, com brilhos de água nos sulcos
  g.fillStyle = "rgba(10, 10, 26, 0.55)";
  g.fillRect(x + 1, y + 1, FT - 2, FT - 2);
  [[4, 8, 5], [19, 9, 4], [11, 19, 6], [24, 20, 3], [5, 30, 4], [18, 29, 6]].forEach(([a, b, w]) => {
    rect(g, x + a, y + b, w, 1, "#4f7396");
    px(g, x + a + 1, y + b, "#9cc4e2");
  });
}
// folhinha oval (com brilho em cima)
function leaf(g, x, y, w, h, col, hi) {
  for (let r = 0; r < h; r++) {
    const k = 1 - Math.abs((r - (h - 1) / 2) / (h / 2));
    const ww = Math.max(1, Math.round(w * (0.45 + 0.55 * k)));
    rect(g, x + Math.round((w - ww) / 2), y + r, ww, 1, col);
  }
  if (hi) rect(g, x + Math.round(w / 2) - 1, y, Math.max(1, Math.round(w / 3)), 1, hi);
}
function blob(g, x, y, r, col) {
  disc(g, x, y, r, col);
}
// raminho fino (de baixo para cima, curvando)
function stem(g, x, y, h, bend, col, t, k = 0) {
  for (let i = 0; i < h; i++) {
    const f = i / h;
    px(g, x + Math.round(bend * f * f + Math.sin(t * 1.4 + k) * f * 0.8), y - i, col);
  }
  return [x + Math.round(bend + Math.sin(t * 1.4 + k) * 0.8), y - h];
}

// trigo: hastes separadas, cada uma com a sua espiga (grãos em zigue-zague)
// [posição na base, altura, para onde a ponta inclina], de trás para a frente
const WHEAT = {
  1: [[-5, 6, -1], [5, 6, 1], [0, 8, 0]],
  2: [[-4, 17, -1], [4, 17, 1], [-8, 13, -2], [8, 13, 2], [0, 15, 0]],
  3: [[-4, 23, -1], [4, 23, 1], [-8, 18, -2], [8, 18, 2], [0, 20, 0]]
};
function drawWheat(g, cx, by, stage, t, seed) {
  const ripe = stage === 3;
  const C = ripe
    ? { stem: "#b7791f", leaf: "#d69e2e", edge: "#8a4b12", grain: "#eab040", light: "#fbe08a", awn: "#f3cf74" }
    : { stem: "#4d9a2a", leaf: "#6fbf3a", edge: "#3b7a22", grain: "#8fcf4a", light: "#c5ec7e", awn: "#a8dc62" };
  WHEAT[stage].forEach(([dx, h, lean], i) => {
    const wind = Math.round(Math.sin(t * 1.4 + seed * 0.05 + i * 0.8) * 0.7);
    const at = (k) => cx + dx + Math.round((lean + (stage > 1 ? wind : 0)) * (k / h) ** 2);
    for (let k = 0; k < h; k++) px(g, at(k), by - k, C.stem);
    // folha comprida, saindo da haste para um lado
    const side = dx === 0 ? (i % 2 ? 1 : -1) : Math.sign(dx);
    const ly = by - Math.round(h * 0.3);
    px(g, at(3) + side, ly, C.leaf);
    px(g, at(3) + side * 2, ly - 1, C.leaf);
    if (stage > 1) px(g, at(3) + side * 3, ly - 1, C.leaf);
    if (stage === 1) return px(g, at(h), by - h, C.light);
    // espiga: contorno escuro, grãos e a luz vindo da esquerda
    const len = ripe ? 9 : 6;
    const ex = at(h);
    const top = by - h - 1;
    rect(g, ex - 1, top, 3, len, C.edge);
    for (let k = 0; k < len; k++) {
      px(g, ex, top + k, C.grain);
      px(g, ex + (k % 2 ? 1 : -1), top + k, k % 2 ? C.grain : C.light);
    }
    px(g, ex, top - 1, C.light);
    // fiapos da ponta
    if (ripe) {
      px(g, ex - 1, top - 2, C.awn);
      px(g, ex + 1, top - 2, C.awn);
    }
  });
}

export function drawCrop(g, x, y, tile, t) {
  const stage = stageOf(tile);
  const crop = tile.crop;
  // skin da pasta: plantas/<planta>-<fase>.png (32 × 32, ocupa o quadradinho)
  const img = skinImg(cropSkinPath(crop, stage));
  if (img) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    g.drawImage(img, Math.round(x + (FT - w) / 2), Math.round(y + FT - h));
    return;
  }
  drawCropArt(g, x, y, crop, stage, t);
  if (stage === 3 && Math.sin(t * 4 + x + y) > 0.8) {
    px(g, x + 24, y + 5, "#fef08a");
    px(g, x + 24, y + 4, "#ffffff");
    px(g, x + 23, y + 5, "#ffffff");
  }
}
/**
 * Amora-do-mato (Rubus sellowii): hastes avermelhadas e com espinhos que se curvam,
 * folhas de três folíolos serrilhados, flor branca e cachos que vão do verde ao preto.
 */
// folíolo: ponta em cima, dentinhos na borda e a nervura no meio
const LEAFLET = ["..d..", ".dld.", "dlvmd", ".lvm.", "dlvmd", ".dvd."];
const CANES = [[-13, 12], [-6, 22], [6, 23], [13, 13]];
function drawBramble(g, cx, by, stage, t) {
  const k = [0, 0.4, 0.75, 1][stage];
  const canes = stage === 1 ? CANES.slice(1, 3) : CANES;
  const at = ([dx, h], f, i) => [cx + Math.round(dx * k * f ** 1.4 + Math.sin(t * 1.3 + i) * 0.6 * f), by - Math.round(h * k * Math.sin(f * 1.9))];
  canes.forEach((S, i) => {
    for (let q = 0; q <= 26; q++) {
      const [x, y] = at(S, q / 26, i);
      px(g, x, y, q % 3 ? "#8a3f3c" : "#5e2628");
      if (q % 6 === 3) px(g, x + (i % 2 ? 1 : -1), y, "#e0a08e"); // espinho
    }
  });
  // folha: um folíolo grande no meio e dois dos lados
  const trio = (x, y, i) => {
    [["-4,1", LEAFLET], ["2,1", LEAFLET], ["-1,-3", LEAFLET]].forEach(([p, rows], n) => {
      const [a, b] = p.split(",").map(Number);
      rows.forEach((row, v) => [...row].forEach((c, u) => c !== "." && px(g, x + a + u - 1, y + b + v - 2, { d: "#1b4a24", m: i % 2 ? "#2f7234" : "#37803a", l: n === 2 ? "#74b352" : "#569a44", v: "#1f5a2a" }[c])));
    });
  };
  const leaves = stage === 1 ? [0.95] : stage === 2 ? [0.5, 0.8] : [0.42, 0.74];
  canes.forEach((S, i) => leaves.forEach((f, n) => trio(...at(S, f, i), i + n)));
  if (stage === 1) return;
  canes.forEach((S, i) => {
    const [x, y] = at(S, 1, i);
    if (stage === 2) {
      // flor branca de cinco pétalas
      [[-1, 0], [1, 0], [0, -1], [-1, 1], [1, 1]].forEach(([a, b]) => rect(g, x + a, y + b - 1, 1, 1, "#ffffff"));
      px(g, x, y - 1, "#f2cf4a");
      px(g, x, y, "#f6dfe6");
      return;
    }
    // cacho: as pretas são as maduras; a de cima ainda está vermelha ou verde
    [[-2, 1, 1], [2, 0, 1], [0, 4, 1], [0, -3, i % 2 ? 2 : 0]].forEach(([a, b, ripe]) => {
      const T = [["#4f7a24", "#86ac3c", "#d5e59a"], ["#0d0812", "#33203f", "#b59cc8"], ["#7a1424", "#c22f3c", "#ffb0a8"]][ripe];
      rect(g, x + a - 1, y + b - 1, 4, 4, T[0]);
      [[0, 0], [2, 1], [0, 2], [1, -1]].forEach(([u, v]) => px(g, x + a + u, y + b + v, T[1]));
      px(g, x + a, y + b, T[2]);
      px(g, x + a + 2, y + b + 1, T[1]);
    });
  });
}
/** De onde saem as sementinhas dos dentes-de-leão prontos: [x, y] dentro da horta. */
export const puffsInside = (tiles, level) =>
  tiles.flatMap((tile, i) => {
    if (!tile || tile.crop !== "dente-de-leao" || stageOf(tile) < 3 || i >= bedsAt(level) * BED_COLS * BED_ROWS || (isBig(tile) && tile.big !== i)) return [];
    const { c, r } = tileOfIndex(i);
    return [[c * FT + (isBig(tile) ? FT : 17), r * FT + (isBig(tile) ? 10 : 4)]];
  });
/** O mesmo do lado de fora: em cima do canteiro onde o dente-de-leão aparece. */
export const puffsOutside = (tiles, level) => (puffsInside(tiles, level).length ? outsideTiles(tiles, level).flatMap((list, b) => (list.some((x) => x.crop === "dente-de-leao" && stageOf(x) === 3) ? [[GARDEN_X + (b ? 55 : -55), GROUND - 34]] : [])) : []);
/** Semente de dente-de-leão: o paraquedas de fiapos brancos com a sementinha na outra ponta, virado para qualquer lado. */
const PUFF = [[-3, -3, 0], [-2, -5, 0], [0, -6, 0], [2, -5, 0], [3, -3, 0], [-1, -4, 1], [1, -4, 1], [0, -4, 1], [0, -3, 1], [0, -2, 1], [0, -1, 2], [0, 0, 2], [0, 1, 3], [0, 2, 3]];
const PUFF_COL = ["#ffffff", "#e6ecf2", "#cfd6de", "#6e5636"];
export function drawPuff(g, x, y, ang) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  PUFF.forEach(([a, b, k]) => px(g, Math.round(x + a * c - (b + 2) * s), Math.round(y + a * s + (b + 2) * c), PUFF_COL[k]));
}
/* matos: 3 só de folha e 3 com frutinhas (a amora-do-mato, a vermelha e a laranja) */
const BERRY = {
  pitanga: { leaf: ["#1d4d1f", "#2f7d32", "#74b84a"], fruit: ["#8f1420", "#dc2626", "#fecaca"], raw: "#b9cf6b" },
  laranjinha: { leaf: ["#2b5a1a", "#4a8a28", "#94c840"], fruit: ["#b4480c", "#f97316", "#fed7aa"], raw: "#cfd97a" }
};
// onde ficam as bolinhas de cada pé
const BERRY_AT = {
  pitanga: [[-8, -7], [-6, -15], [0, -11], [5, -18], [8, -10]],
  laranjinha: [[-9, -12], [-3, -8], [-2, -18], [5, -13], [9, -8]]
};
function drawWeed(g, cx, by, crop, stage, t) {
  if (stage === 0) {
    // brotinhos furando a terra molhada
    [[-5, 0], [0, -1], [5, 0]].forEach(([dx, dy], i) => {
      rect(g, cx + dx, by - 4 + dy, 2, 5, "#3f8a34");
      rect(g, cx + dx - 2, by - 6 + dy, 2, 2, "#8fd05a");
      rect(g, cx + dx + 2, by - (i % 2 ? 7 : 5) + dy, 2, 2, "#6fbf4a");
    });
    return;
  }
  if (crop === "capim") {
    const h = [0, 7, 14, 21][stage];
    const n = [0, 4, 7, 11][stage];
    for (let i = 0; i < n; i++) {
      const u = i - (n - 1) / 2;
      const hh = h - ((i * 5) % 4) - Math.round(Math.abs(u) * 0.7);
      const x0 = cx + Math.round(u * 1.2);
      const col = ["#2f7d32", "#4a9a3a", "#256b2b"][i % 3];
      stem(g, x0, by, hh, u * 1.6, col, t, i);
      stem(g, x0 + 1, by, Math.max(2, hh - 5), u * 1.3, "#1d5a26", t, i);
      const [ax, ay] = stem(g, x0, by, hh, u * 1.6, col, t, i);
      px(g, ax, ay, "#a5d86a");
      // penacho de sementes
      if (stage === 3 && i % 3 === 1) for (let k = 0; k < 6; k++) {
        px(g, ax, ay - k, "#c9a25a");
        px(g, ax + (k % 2 ? 1 : -1), ay - k, "#ecd9a0");
      }
    }
  } else if (crop === "dente-de-leao") {
    // roseta de folhas dentadas rente ao chão
    const w = [0, 5, 9, 12][stage];
    [-1, 1].forEach((d) => {
      for (let i = 0; i <= w; i++) {
        const y = by - Math.round(Math.sin((i / w) * 2.4) * (2 + stage * 1.6));
        rect(g, cx + d * i, y - 1, 1, 3, i % 3 === 2 ? "#2f7d32" : "#4a9a3a");
        if (i % 3 === 1) px(g, cx + d * i, y - 2, "#8fd05a");
      }
    });
    leaf(g, cx - 3, by - 3 - stage * 2, 6, 3 + stage * 2, "#3a8a34", "#8fd05a");
    if (stage > 1) {
      const heads = stage === 2 ? [[-4, 11, -1, 0], [4, 9, 1, 0]] : [[-6, 15, -2, 1], [1, 20, 0, 2], [7, 14, 2, 1]];
      heads.forEach(([dx, h, bend, kind], i) => {
        const [x, y] = stem(g, cx + Math.round(dx * 0.5), by - 3, h, bend + dx * 0.5, "#7fae4a", t, i);
        if (kind === 0) rect(g, x - 1, y - 2, 3, 3, "#d9b21a");
        else if (kind === 1) {
          disc(g, x, y - 1, 3, "#d9930e");
          disc(g, x, y - 2, 2, "#facc15");
          px(g, x, y - 2, "#fff3a0");
        } else {
          // pompom de sementes
          disc(g, x, y - 2, 4, "#cfd6de");
          disc(g, x - 1, y - 3, 3, "#ffffff");
          px(g, x, y - 1, "#8a7a5a");
        }
      });
    }
  } else if (crop === "samambaia") {
    const n = [0, 3, 5, 7][stage];
    const h = [0, 7, 13, 19][stage];
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) / Math.max(1, (n - 1) / 2);
      const reach = u * (4 + stage * 3.4);
      const hh = h * (1 - Math.abs(u) * 0.35);
      const sway = Math.sin(t * 1.4 + i) * 0.7;
      const steps = Math.round(hh + Math.abs(reach));
      for (let k = 0; k <= steps; k++) {
        const f = k / steps;
        const x = Math.round(cx + reach * f + sway * f);
        const y = Math.round(by - Math.sin(f * 2.1) * hh * 1.05);
        px(g, x, y, "#1d5a26");
        if (k % 2 && f > 0.15) {
          // folíolos dos dois lados, menores na ponta
          const L = Math.max(1, Math.round((1 - f) * (1 + stage)));
          for (let q = 1; q <= L; q++) {
            px(g, x - q, y - (q > 1 ? 1 : 0), q === L ? "#8fd05a" : "#3f9a44");
            px(g, x + q, y + (q > 1 ? 1 : 0), q === L ? "#5cb850" : "#2f7d32");
          }
        }
      }
    }
  } else if (crop === "amora") drawBramble(g, cx, by, stage, t);
  else {
    const B = BERRY[crop];
    const tall = [0, 7, 15, 21][stage];
    const n = [0, 3, 8, 13][stage];
    stem(g, cx, by, tall, 0, "#6b4a25", t, 1);
    if (stage > 1) [-1, 1].forEach((d) => stem(g, cx, by - 3, tall - 5, d * (3 + stage * 1.6), "#6b4a25", t, 1 + d));
    for (let i = 0; i < n; i++) {
      const f = (i + 0.7) / n;
      const wide = Math.sin(Math.min(1, f * 1.15) * 2.6) * (3 + stage * 2.7);
      const x = cx + Math.round(Math.sin(i * 2.4) * wide + Math.sin(t * 1.4 + i) * 0.5);
      const y = by - 3 - Math.round(f * tall);
      leaf(g, x - 3, y - 2, 7, crop === "laranjinha" ? 4 : 5, i % 3 ? B.leaf[1] : B.leaf[0], B.leaf[2]);
    }
    if (stage === 1) return;
    BERRY_AT[crop].forEach(([dx, dy]) => {
      if (stage === 2) return rect(g, cx + Math.round(dx * 0.75), by + Math.round(dy * 0.75), 2, 2, B.raw);
      const x = cx + dx;
      const y = by + dy;
      disc(g, x, y, 2, B.fruit[0]);
      rect(g, x - 1, y - 1, 2, 2, B.fruit[1]);
      px(g, x - 1, y - 1, B.fruit[2]);
    });
  }
}
/* ---------- rasteiras: melão, jerimum e melancia ---------- */
const RIND = {
  batatinha: ["#8a5a2a", "#b8843f", "#d9ab62", "#edcb8c", "#fbe8bf"],
  melao: ["#a8740f", "#d9a31c", "#f3c93a", "#fbe272", "#fff7c4"],
  jerimum: ["#8f3a0c", "#c25712", "#e8791f", "#f79f45", "#fdd09a"],
  melancia: ["#123f1f", "#1f6a2f", "#3f9440", "#86c464", "#d3efa8"]
};
/** A fruta deitada na terra, com gomos (jerimum), listras (melancia) ou riscos (melão). */
function gourd(g, cx, cy, rx, ry, crop) {
  const R = RIND[crop];
  for (let y = -ry; y <= ry; y++) {
    const w = rx * Math.sqrt(Math.max(0, 1 - (y / (ry + 0.4)) ** 2));
    for (let x = -Math.round(w); x <= Math.round(w); x++) {
      const u = x / (w || 1); // posição em volta da fruta, para as riscas acompanharem a curva
      const a = Math.asin(Math.max(-1, Math.min(1, u)));
      let v = 2.3 - (x / rx) * 0.9 - (y / ry) * 1.3;
      if (crop === "jerimum") v += Math.abs(Math.sin(a * 3.5)) < 0.3 ? -1.4 : 0.2;
      else if (crop === "melao") v += Math.abs(Math.sin(a * 4)) < 0.24 ? -0.8 : 0;
      let k = Math.max(0, Math.min(4, Math.round(v)));
      if (crop === "melancia") k = Math.sin(a * 6 + Math.sin(y * 1.7) * 0.7) > 0.1 ? Math.min(1, k) : Math.max(2, k);
      px(g, cx + x, cy + y, R[k]);
    }
  }
  rect(g, cx - Math.round(rx * 0.5), cy - Math.round(ry * 0.6), 2, 1, R[4]);
}
const dots = (g, x, y, list, col) => list.forEach(([a, b]) => px(g, x + a, y + b, col));
const line = (g, x0, y0, x1, y1, col, bow = 0) => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) px(g, Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n - Math.sin((i / n) * Math.PI) * bow), col);
};
/** Melão: moita baixa de folhas redondinhas e claras; dá dois de uma vez. */
function drawMelon(g, cx, by, stage, sw) {
  const [dark, mid, light] = ["#3b7a26", "#69a838", "#b9de72"];
  const round = (x, y, r) => {
    for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) {
      const d = Math.hypot(u, v);
      if (d > r + 0.3 || (u === 0 && v === r)) continue;
      px(g, x + u, y + v, d > r - 0.8 ? dark : u + v < -1 ? light : mid);
    }
    px(g, x, y, dark);
  };
  if (stage === 1) {
    // duas folhinhas gordas abrindo
    line(g, cx, by, cx, by - 4, light);
    [[-3, -5], [3, -5]].forEach(([x, y]) => { rect(g, cx + x - 2, by + y - 1, 5, 3, mid); rect(g, cx + x - 1, by + y - 2, 3, 1, light); rect(g, cx + x - 1, by + y + 1, 3, 1, dark); });
    return;
  }
  const at = stage === 2 ? [[-8, -4, 3], [8, -4, 3], [-4, -8, 3], [5, -8, 3], [0, -4, 3]] : [[-11, -7, 3], [11, -8, 3], [-6, -11, 3], [6, -12, 3], [0, -13, 4]];
  at.forEach(([x, y, r], i) => round(cx + x, by + y + Math.round(sw(i) * 0.4), r));
  if (stage === 2) {
    // florzinhas miúdas e um melãozinho ainda verde
    [[-7, -8], [4, -12], [10, -7]].forEach(([x, y]) => { dots(g, cx + x, by + y, [[-1, 0], [1, 0], [0, -1], [0, 1]], "#ffe35a"); px(g, cx + x, by + y, "#e29a12"); });
    disc(g, cx - 1, by - 1, 3, "#5f9a34");
    rect(g, cx - 2, by - 3, 2, 1, "#d5ec9c");
    return;
  }
  gourd(g, cx + 7, by - 4, 6, 4, "melao");
  gourd(g, cx - 4, by - 3, 8, 5, "melao");
  rect(g, cx - 4, by - 10, 2, 3, dark);
  dots(g, cx - 12, by, [[-1, 0], [-2, -1], [-2, -2], [-1, -2]], light);
}
/** Jerimum: poucas folhas manchadas de claro, em cima de cabos altos, e a florzona laranja. */
function drawPumpkin(g, cx, by, stage, sw) {
  const [dark, mid, light] = ["#14502c", "#2a7a3c", "#8ccb7a"];
  const umbrella = (x, y, r) => {
    for (let v = -r; v <= Math.round(r * 0.8); v++) for (let u = -r - 2; u <= r + 2; u++) {
      const a = Math.atan2(v, u);
      const edge = r * (1.12 + 0.16 * Math.cos(a * 5 - 1.57));
      const d = Math.hypot(u * 0.86, v * 1.15);
      if (d > edge) continue;
      const vein = (u === 0 && v < 2) || (Math.abs(u) === Math.abs(v) && v < 1);
      px(g, x + u, y + v, d > edge - 1.1 ? dark : vein ? "#4fa053" : hash2(x + u, y + v) < 0.13 ? light : v < 0 ? mid : "#1f6633");
    }
  };
  const bloom = (x, y) => {
    // trombeta aberta de cinco pontas
    dots(g, x, y, [[-3, -2], [0, -4], [3, -2], [-2, 1], [2, 1]], "#ffc13a");
    rect(g, x - 2, y - 2, 5, 3, "#fb9a1e");
    rect(g, x - 1, y - 3, 3, 1, "#ffc13a");
    rect(g, x - 1, y - 1, 3, 1, "#c85a0c");
    line(g, x, y + 2, x, y + 4, mid);
  };
  if (stage === 1) {
    line(g, cx - 1, by, cx - 2, by - 8, "#6aa850");
    umbrella(cx - 2, by - 9, 2);
    line(g, cx + 1, by, cx + 5, by - 4, "#6aa850");
    rect(g, cx + 4, by - 6, 4, 2, mid);
    return;
  }
  const at = stage === 2 ? [[-7, -9, 3], [7, -10, 3], [0, -14, 3]] : [[-8, -14, 3], [8, -15, 3], [1, -18, 3]];
  at.forEach(([x, y], i) => { const w = Math.round(sw(i) * 0.6); line(g, cx + Math.sign(x) * 2, by - 1, cx + x + w, by + y, "#6aa850", 1); line(g, cx + Math.sign(x) * 2 + 1, by - 1, cx + x + w + 1, by + y, "#3f7d36", 1); });
  at.forEach(([x, y, r], i) => umbrella(cx + x + Math.round(sw(i) * 0.6), by + y, r));
  if (stage === 2) {
    bloom(cx - 1, by - 6);
    disc(g, cx + 8, by - 2, 2, "#5f8f34");
    px(g, cx + 7, by - 3, "#c4dc8a");
    return;
  }
  gourd(g, cx, by - 5, 11, 7, "jerimum");
  rect(g, cx, by - 14, 3, 3, "#6f7d2e");
  px(g, cx + 3, by - 15, "#a5b45a");
  bloom(cx + 12, by - 6);
}
/** Melancia: rama que corre rente ao chão, com folhas azuladas e bem recortadas; não cresce para cima. */
function drawMelancia(g, cx, by, stage, sw) {
  const [dark, mid, light] = ["#21563f", "#3d8060", "#93c7a2"];
  // folha em três pontas recortadas, virada para `d`
  const cut = (x, y, d) => {
    dots(g, x, y, [[0, 0], [d, 0], [2 * d, -1], [3 * d, -1], [4 * d, -2], [d, -2], [d, -3], [2 * d, -4], [2 * d, 1], [3 * d, 2], [0, -1]], mid);
    dots(g, x, y, [[5 * d, -2], [4 * d, -1], [2 * d, 0], [3 * d, 1], [4 * d, 2], [0, 1], [2 * d, -3]], dark);
    dots(g, x, y, [[3 * d, -2], [d, -1], [d, -4], [3 * d, -4], [0, -3], [4 * d, -3]], light);
  };
  const vine = "#6fae5a";
  if (stage === 1) {
    line(g, cx - 5, by, cx + 5, by - 1, vine, 3);
    cut(cx + 4, by - 2, 1);
    cut(cx - 4, by - 2, -1);
    return;
  }
  // a rama em onda, de um lado ao outro do quadradinho
  for (let x = -13; x <= 13; x++) { const y = by - 1 - Math.round(Math.sin(x * 0.5) * 1.5); px(g, cx + x, y, vine); px(g, cx + x, y + 1, dark); }
  const leaves = stage === 2 ? [[-10, -4, -1], [-6, -3, 1], [1, -5, -1], [4, -4, 1], [9, -3, 1]] : [[-10, -3, -1], [-9, -9, -1], [9, -3, 1], [9, -9, 1]];
  leaves.forEach(([x, y, d], i) => cut(cx + x, by + y + Math.round(sw(i) * 0.4), d));
  if (stage === 2) {
    // flor amarelo-clara e a melancia bebê, já listrada
    [[-3, -8], [11, -8]].forEach(([x, y]) => { dots(g, cx + x, by + y, [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]], "#fff08a"); px(g, cx + x, by + y, "#d9a51c"); });
    gourd(g, cx + 1, by - 1, 4, 3, "melancia");
    return;
  }
  gourd(g, cx, by - 6, 11, 8, "melancia");
  // a ponta da rama passa por cima da fruta e termina num caracol
  line(g, cx - 11, by - 8, cx + 1, by - 14, vine, 2);
  dots(g, cx + 1, by - 14, [[1, -1], [2, -1], [3, 0], [3, 1], [2, 2], [1, 1]], vine);
  cut(cx - 3, by - 15, -1);
}
const hash2 = (x, y) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v); };
/** Batata: moita de folhas miúdas com florzinhas brancas; pronta, as batatas aparecem na terra. */
function drawPotato(g, cx, by, stage, sw) {
  const [dark, mid, light] = stage === 3 ? ["#4a6b22", "#7d9c36", "#bccf6a"] : ["#23602e", "#469143", "#94cf6c"];
  // raminho com as folhas aos pares e uma maior na ponta
  const sprig = (dx, h, i) => {
    const top = [cx + dx + Math.round(sw(i) * 0.6), by - 1 - h];
    line(g, cx + Math.round(dx * 0.25), by - 1, top[0], top[1], dark, 1);
    const pair = (x, y) => { rect(g, x - 4, y, 3, 2, mid); rect(g, x + 2, y, 3, 2, mid); rect(g, x - 4, y, 2, 1, light); rect(g, x + 2, y, 2, 1, light); px(g, x - 2, y + 1, dark); px(g, x + 2, y + 1, dark); };
    if (h > 7) pair(Math.round(cx + dx * 0.65), by - 1 - Math.round(h * 0.5));
    rect(g, top[0] - 2, top[1] - 2, 5, 3, mid);
    rect(g, top[0] - 1, top[1] - 3, 3, 1, light);
    rect(g, top[0] - 2, top[1] - 2, 2, 1, light);
    rect(g, top[0] - 1, top[1] + 1, 3, 1, dark);
    return top;
  };
  if (stage === 1) return [[-4, 5], [4, 5], [0, 7]].forEach(([dx, h], i) => sprig(dx, h, i));
  // o montinho de terra em volta do pé
  rect(g, cx - 11, by - 1, 23, 3, "#5e381a");
  rect(g, cx - 9, by - 2, 19, 1, "#7a4a24");
  const tops = (stage === 2 ? [[-9, 8], [9, 8], [-5, 13], [6, 13], [0, 17]] : [[-11, 8], [11, 8], [-6, 13], [6, 12], [0, 16]]).map(([dx, h], i) => sprig(dx, h, i));
  if (stage === 2) {
    [tops[2], tops[4], tops[3]].forEach(([x, y]) => { dots(g, x, y - 4, [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1]], "#f6f1ff"); dots(g, x, y - 4, [[-1, 1], [1, 1]], "#c9b8ea"); px(g, x, y - 4, "#f4b81e"); });
    return;
  }
  [[-8, -1, 5, 3], [8, -1, 5, 3], [0, 0, 6, 4]].forEach(([x, y, rx, ry], i) => {
    gourd(g, cx + x, by + y, rx, ry, "batatinha");
    dots(g, cx + x, by + y, i === 2 ? [[-3, 1], [1, -1], [3, 1]] : [[-1, 0], [2, 1]], "#8a5a2a");
  });
}
/* cana-de-açúcar: colmos em gomos, com as folhas compridas caindo para os lados */
function drawCane(g, cx, by, stage, sw) {
  const [dark, mid, light] = ["#1f6b2a", "#3f9a3c", "#93d467"];
  const blade = (x, y, d, len, k) => {
    for (let i = 0; i <= len; i++) {
      const u = i / len;
      const lx = Math.round(x + d * i * 0.85);
      const ly = Math.round(y - Math.sin(u * 2.5) * len * 0.5 + sw(k) * u * 0.8);
      px(g, lx, ly, i < 2 ? dark : u > 0.75 ? light : mid);
      if (u < 0.7) px(g, lx, ly + 1, dark);
    }
  };
  if (stage === 1) return [[-3, -1, 5], [0, 1, 6], [3, 1, 5], [0, -1, 7]].forEach(([dx, d, len], i) => blade(cx + dx, by - 2, d, len, i));
  const ripe = stage === 3;
  const S = ripe ? ["#6d5a1a", "#b9a236", "#dccb5c", "#f6eea0"] : ["#2a6b2a", "#5aa03c", "#8cc858", "#c8ec90"];
  (ripe ? [[-8, 15], [8, 16], [-3, 20], [4, 19]] : [[-5, 9], [5, 10], [0, 13]]).forEach(([dx, h], i) => {
    const lean = Math.sign(dx) * (ripe ? 1 : 0);
    const at = (k) => cx + dx + Math.round((lean * k) / h);
    for (let k = 0; k < h; k++) {
      const joint = k % 5 === 4;
      const x = at(k);
      px(g, x - 1, by - 1 - k, joint ? S[0] : S[3]);
      px(g, x, by - 1 - k, joint ? S[0] : S[2]);
      px(g, x + 1, by - 1 - k, joint ? S[0] : S[1]);
    }
    const x = at(h);
    const y = by - 1 - h;
    [[-1, 6], [1, 6], [dx < 0 ? -1 : 1, 8]].forEach(([d, len], j) => blade(x, y + j, d, ripe ? len : len - 1, i + j));
    line(g, x, y, x + (dx < 0 ? -1 : 1), y - 3, light, 1);
  });
  rect(g, cx - 9, by - 1, 19, 2, "#5e381a");
}
const VINES = { cana: drawCane, melao: drawMelon, jerimum: drawPumpkin, melancia: drawMelancia };
function drawCropArt(g, x, y, crop, stage, t) {
  const cx = x + 16;
  const by = y + 27;
  // sombrinha no chão
  if (stage > 0) {
    g.fillStyle = "rgba(40, 20, 5, 0.25)";
    g.fillRect(cx - (stage === 3 ? 10 : 6), by - 1, stage === 3 ? 21 : 13, 3);
  }
  if (CROPS[crop].weed) return drawWeed(g, cx, by, crop, stage, t);
  if (stage === 0) {
    rect(g, cx - 6, by - 3, 13, 4, "#5e381a");
    rect(g, cx - 5, by - 4, 11, 1, "#7a4a24");
    [[-3, -3], [0, -4], [3, -3]].forEach(([dx, dy]) => {
      px(g, cx + dx, by + dy, "#e8cf98");
      px(g, cx + dx + 1, by + dy, "#c4a072");
    });
    return;
  }
  const sw = (k) => Math.sin(t * 1.5 + x * 0.07 + y * 0.05 + k);

  if (VINES[crop]) VINES[crop](g, cx, by, stage, sw);
  else if (crop === "cenoura") {
    const h = stage === 1 ? 5 : stage === 2 ? 13 : 19;
    const n = stage === 1 ? 2 : stage === 2 ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const bend = (i - (n - 1) / 2) * (stage === 3 ? 3.2 : 2.4);
      const hh = h - (i % 2) * 3;
      const [tx0, ty0] = stem(g, cx, by - 2, hh, bend, "#16a34a", t, i);
      // folhas rendadas ao longo do raminho
      for (let k = 3; k < hh; k += 3) {
        const f = k / hh;
        const xx = cx + Math.round(bend * f * f);
        px(g, xx - 1, by - 2 - k, "#4ade80");
        px(g, xx + 1, by - 3 - k, "#4ade80");
        if (stage > 1) px(g, xx - 2, by - 3 - k, "#86efac");
      }
      px(g, tx0, ty0, "#86efac");
    }
    if (stage === 3) {
      // cenoura aparecendo
      rect(g, cx - 5, by - 3, 11, 5, "#f97316");
      rect(g, cx - 4, by + 2, 9, 2, "#ea580c");
      rect(g, cx - 4, by - 3, 9, 1, "#fdba74");
      px(g, cx - 2, by, "#c2410c");
      px(g, cx + 2, by - 1, "#c2410c");
    }
  } else if (crop === "batata") {
    const spread = stage === 1 ? 4 : stage === 2 ? 10 : 14;
    const leaves = stage === 1 ? 2 : stage === 2 ? 5 : 9;
    for (let i = 0; i < leaves; i++) {
      const a = (i / leaves) * Math.PI - Math.PI;
      const r = spread * (0.5 + 0.5 * ((i * 37) % 10) / 10);
      const lx = cx + Math.round(Math.cos(a) * r) - 3;
      const ly = by - 4 + Math.round(Math.sin(a) * r * 0.75) - (stage === 3 ? 4 : 2) + Math.round(sw(i) * 0.6);
      leaf(g, lx, ly, stage === 1 ? 4 : 7, stage === 1 ? 3 : 6, i % 2 ? "#15803d" : "#166534", "#22c55e");
      px(g, lx + 3, ly + 5, "#9d174d");
    }
    if (stage === 3) {
      [[-7, 0], [4, 1]].forEach(([dx, dy]) => {
        rect(g, cx + dx, by - 2 + dy, 7, 4, "#be185d");
        rect(g, cx + dx + 1, by - 2 + dy, 5, 1, "#f472b6");
        px(g, cx + dx + 2, by + dy, "#831843");
      });
    }
  } else if (crop === "trigo") {
    drawWheat(g, cx, by, stage, t, x);
  } else if (crop === "batatinha") {
    drawPotato(g, cx, by, stage, sw);
  } else if (crop === "tomate") {
    const h = stage === 1 ? 7 : stage === 2 ? 17 : 24;
    // estaca de madeira
    rect(g, cx + 4, by - h - 2, 2, h + 2, "#8a5a2e");
    rect(g, cx + 4, by - h - 2, 2, 1, "#a8743e");
    const leaves = stage === 1 ? 2 : stage === 2 ? 6 : 9;
    for (let i = 0; i < leaves; i++) {
      const ly = by - 3 - Math.round((i / leaves) * h);
      const lx = cx + (i % 2 ? 1 : -7) + Math.round(sw(i) * 0.6);
      leaf(g, lx, ly - 3, 7, 5, i % 3 ? "#16a34a" : "#15803d", "#4ade80");
    }
    stem(g, cx, by - 1, h, 0, "#166534", t, 1);
    if (stage === 2) {
      [[-4, -8], [3, -12], [-2, -14]].forEach(([dx, dy]) => {
        px(g, cx + dx, by + dy, "#facc15");
        px(g, cx + dx + 1, by + dy, "#fde047");
      });
    }
    if (stage === 3) {
      [[-5, -6], [3, -9], [-3, -14], [4, -17], [-6, -19]].forEach(([dx, dy]) => {
        blob(g, cx + dx, by + dy, 2, "#dc2626");
        px(g, cx + dx - 1, by + dy - 1, "#fca5a5");
        px(g, cx + dx, by + dy - 3, "#16a34a");
      });
    }
  }
}

// planta gigante (64 × 64), guardada pronta por planta e fase
const bigCache = new Map();
// recorta a sobra em volta do desenho (linhas de cores; null = vazio)
function trim(rows) {
  const ys = rows.flatMap((row, y) => (row.some(Boolean) ? [y] : []));
  const xs = rows[0].flatMap((_, x) => (rows.some((row) => row[x]) ? [x] : []));
  return rows.slice(ys[0], ys[ys.length - 1] + 1).map((row) => row.slice(xs[0], xs[xs.length - 1] + 1));
}
const readRows = (img) => {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const { g } = mk(w, h);
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, w, h).data;
  return Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (d[(y * w + x) * 4 + 3] < 255 ? null : `rgb(${d[(y * w + x) * 4]}, ${d[(y * w + x) * 4 + 1]}, ${d[(y * w + x) * 4 + 2]})`)));
};
// o desenho dobrado, só com a planta (sem sombra nem sobra)
function bigRows(crop, stage, edge) {
  const small = mk(FT, FT);
  drawCropArt(small.g, 0, 0, crop, stage, 0);
  const src = readRows(small.c);
  const at = (x, y) => (src[y - 1] && src[y - 1][x - 1]) || null; // 1 de folga em volta, para o contorno caber
  return trim(doubled(FT + 2, FT + 2, at, edge));
}
const paintRows = (g, rows, x0, y0) => rows.forEach((row, y) => row.forEach((col, x) => col && px(g, x0 + x, y0 + y, col)));
/** Desenho da gigante, bem no meio dos 64 × 64 dos 4 quadradinhos. */
export function bigCropSprite(crop, stage) {
  const key = `${crop}|${stage}`;
  if (bigCache.has(key)) return bigCache.get(key);
  const rows = bigRows(crop, stage, "#2b1a0c");
  const big = mk(FT * 2, FT * 2);
  const y0 = Math.round((FT * 2 - rows.length) / 2);
  paintRows(big.g, rows, Math.round((FT * 2 - rows[0].length) / 2), y0);
  big.c.foot = y0 + rows.length; // onde ela toca o chão (para a sombra)
  bigCache.set(key, big.c);
  return big.c;
}
// a mesma gigante no canteiro de fora: encolhe até caber entre o pilar e o portão
function outsideBig(crop, stage, maxW, maxH) {
  const own = skinImg(bigSkinPath(crop, stage));
  const key = `${own ? own.src || "skin" : ""}|${crop}|${stage}|${maxW}`;
  if (bigCache.has(key)) return bigCache.get(key);
  const src = own ? trim(readRows(own)) : bigRows(crop, stage);
  const k = Math.min(1, (maxW - 2) / src[0].length, (maxH - 2) / src.length);
  const w = Math.round(src[0].length * k);
  const h = Math.round(src.length * k);
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? null : src[Math.floor((y + 0.5) / k)]?.[Math.floor((x + 0.5) / k)] || null);
  const out = mk(w + 2, h + 2);
  for (let y = -1; y <= h; y++)
    for (let x = -1; x <= w; x++) {
      const col = at(x, y) || (!own && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) ? "#2b1a0c" : null);
      if (col) px(out.g, x + 1, y + 1, col);
    }
  bigCache.set(key, out.c);
  return out.c;
}
const sparkle = (g, spots, t) =>
  spots.forEach(([x, y], i) => {
    if (Math.sin(t * 3 + i * 1.7) < 0.55) return;
    px(g, x, y, "#ffffff");
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([c, d]) => px(g, x + c, y + d, "#fef08a"));
  });
/** A gigante no bloco de 4 quadradinhos (x, y = canto de cima à esquerda). */
export function drawBigCrop(g, x, y, tile, t) {
  const stage = stageOf(tile);
  const img = skinImg(bigSkinPath(tile.crop, stage)) || bigCropSprite(tile.crop, stage);
  if (stage > 0) {
    g.fillStyle = "rgba(40, 20, 5, 0.3)";
    g.fillRect(x + 12, y + Math.min(58, (img.foot || 56) - 3), 40, 5);
  }
  g.drawImage(img, Math.round(x + FT - (img.naturalWidth || img.width) / 2), Math.round(y + FT - (img.naturalHeight || img.height) / 2));
  // pronta: brilhos dourados em volta
  if (stage === 3) sparkle(g, [[x + 8, y + 14], [x + 54, y + 22], [x + 14, y + 38], [x + 48, y + 8]], t);
}
/** As plantas nos dois canteiros da horta vista de fora, sem passar do portão nem dos pilares. */
export function drawOutsidePlants(g, ox, tiles, level, now, t, raining) {
  const ROOM = 84; // espaço livre de cada canteiro
  const COLS = 4; // plantas por fileira (a gigante ocupa 2)
  const size = (tile) => (isBig(tile) ? 2 : 1);
  const units = (row) => row.reduce((a, tile) => a + size(tile), 0);
  outsideTiles(tiles, level).forEach((list, b) => {
    const x0 = GARDEN_X + (b ? 14 : -98) + ox;
    // poucas: todas na fileira da frente; muitas: as gigantes vão para o canteiro alto, atrás
    const front = [];
    const back = [];
    const all = units(list) > COLS;
    [...list.filter(isBig), ...list.filter((tile) => !isBig(tile))].forEach((tile) => (all && units(back) + size(tile) <= COLS ? back : front).push(tile));
    [[back, 9], [front, 0]].forEach(([row, up]) => {
      const base = GROUND - 4 - up;
      let at = (COLS - units(row)) / 2;
      row.forEach((tile, i) => {
        const w = size(tile);
        const mid = x0 + ((at + w / 2) * ROOM) / COLS + (w === 1 ? [-2, 2, -1, 1][i % 4] : 0);
        at += w;
        const wet = isWet(tile, now, raining);
        if (w === 2) {
          const img = outsideBig(tile.crop, stageOf(tile), 42, 42);
          const cx = Math.round(mid);
          if (wet) rect(g, cx - 12, base - 1, 24, 3, "#3a2412");
          g.drawImage(img, Math.round(cx - img.width / 2), base - img.height + 1);
          if (stageOf(tile) === 3) sparkle(g, [[cx - 14, base - 30], [cx + 13, base - 24], [cx - 9, base - 12]], t);
          return;
        }
        const cx = Math.round(mid);
        if (wet) rect(g, cx - 6, base - 1, 12, 3, "#3a2412");
        drawCrop(g, cx - FT / 2, base - 30, tile, t);
      });
    });
  });
}

export const cropName = (tile) => (tile ? CROPS[tile.crop].name : "");
