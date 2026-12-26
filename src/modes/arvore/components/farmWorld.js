/* =========================================================
   HORTA (vista de cima)
   Um mapa de quadradinhos de 32 px: cerca de madeira em volta,
   canteiros de 4 × 6 (mais a cada nível), caminhos, poço (enche
   o regador), a placa do nível e mata fechada do lado de fora.
========================================================= */
import { softCanvas } from "./artCache.js";
import { BED_COLS, BED_ROWS, CROPS, bedsAt, isBig, outsideTiles, stageOf, isWet } from "../lib/garden.js";
import { doubled } from "./bigPixels.js";
import { canopyEdge, canopyFront, drawCrown, fenceColumn, fenceRow, noise, paintLand, pebble, scatter, shrub, tuft } from "./clearing.js";
import { beam, moss, post, roof, wall } from "./entrances.js";
import { paintItem } from "./itemArt.js";
import { STONE } from "./stoneTones.js";
import { FT } from "./trees.js";
import { hash } from "./villageTree.js";
import { GARDEN_X, GROUND, PAL, rng, rect, px, disc } from "./pixelWorld.js";
import { SPRITES, bigSkinPath, cropSkinPath, drawSprite, skinImg } from "../../../shared/skins.js";

// todos os canteiros, na ordem em que abrem (2 no nível 1, 6 no 2, 12 no 3)
const BEDS = [
  [4, 5], [10, 5],
  [16, 5], [4, 12], [10, 12], [16, 12],
  [22, 5], [22, 12], [4, 19], [10, 19], [16, 19], [22, 19]
].map(([c, r]) => ({ c, r }));
export { FT } from "./trees.js";
// Níveis da horta: o mapa cresce para a direita e para baixo, então os
// canteiros de antes (e o que está plantado neles) ficam no mesmo lugar.
const LAYOUTS = [
  { cols: 18, rows: 16, gate: [8, 9], well: 13 },
  { cols: 24, rows: 22, gate: [8, 9], well: 19 },
  { cols: 30, rows: 29, gate: [14, 15], well: 25 }
].map((L, i) => {
  const fence = { c0: 2, c1: L.cols - 3, r0: 2, r1: L.rows - 3 };
  return {
    ...L,
    w: L.cols * FT,
    h: L.rows * FT,
    fence,
    beds: BEDS.slice(0, bedsAt(i + 1)),
    // caminhos entre os canteiros
    paths: [8, 9, 14, 15, 20, 21].filter((c) => c < fence.c1 - 1),
    well: { c: L.well, r: 3, w: 2, h: 2 },
    crate: { c: 11, r: 3 },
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

/** Dá para andar neste quadradinho? */
export function farmSolid(c, r, level) {
  const { fence: FENCE, gate: GATE, crate: CRATE } = farmLayout(level);
  if (c < FENCE.c0 || c > FENCE.c1 || r < FENCE.r0 || r > FENCE.r1 + 1) return true;
  if (isGate(c, r, level) || r === FENCE.r1 + 1) return !GATE.includes(c);
  if (c === FENCE.c0 || c === FENCE.c1 || r === FENCE.r0 || r === FENCE.r1) return true;
  if (isWell(c, r, level) || isFarmSign(c, r, level)) return true;
  if (c === CRATE.c && r === CRATE.r) return true;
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
export function buildFarm(season, level = 1) {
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
  const yard = (x, y) => Math.max(inside(x, y, X0 + 4, X1 - 4, Y0 + 2, Y1 - 6), inside(x, y, gx0 - 4, gx1 + 4, Y1 - 20, FH + 40));
  const paved = (x, y) => {
    let best = inside(x, y, gx0, gx1, Y1 - 30, FH + 40);
    strips.forEach(([a, b]) => (best = Math.max(best, inside(x, y, a, b, Y0 + 8, Y1 - (a === gx0 + 2 ? -40 : 14)))));
    return best;
  };
  paintLand(g, { x: 0, y: 0, w: FW, h: FH }, P, { dirtAt: yard, stoneAt: paved, wallAt: (x, y) => Math.min(x - 48, FW - 48 - x, y - 58), few: 0.12, seed: 71 });

  const onBed = (x, y, m = 8) => beds.some((B) => x > B.c * FT - m && x < (B.c + BED_COLS) * FT + m && y > B.r * FT - m && y < (B.r + BED_ROWS) * FT + m);
  const colors = P.flower.length ? P.flower : ["#ffffff"];
  // gramado em volta: capim e flores; na terra, só capim e pedrinhas perto da cerca
  scatter(g, r, P, Math.round((FW + FH) / 6), () => [44 + r() * (FW - 88), 62 + r() * (FH - 90)], (x, y) => yard(x, y) < -8 && (x < gx0 - 14 || x > gx1 + 14), colors);
  for (let i = 0; i < FW / 3; i++) {
    const x = Math.round(X0 + r() * (X1 - X0));
    const y = Math.round(Y0 + r() * (Y1 - Y0));
    const d = yard(x, y);
    if (d < 0 || d > 26 || onBed(x, y) || paved(x, y) > -5) continue;
    if (r() < 0.8) tuft(g, x, y, P, r() < 0.3);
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

  /* ---------- poço ---------- */
  const wx = WELL.c * FT + FT;
  const wy = WELL.r * FT;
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
  [wx - 25, wx + 19].forEach((x) => post(g, x, wy + 38, 6, 38));
  beam(g, wx - 22, wy + 7, 45, 4);
  rect(g, wx, wy + 11, 1, 13, "#d9c08a");
  rect(g, wx - 5, wy + 23, 11, 9, "#24160d");
  rect(g, wx - 4, wy + 24, 9, 7, "#8a5a2e");
  rect(g, wx - 4, wy + 24, 3, 7, "#c08a4c");
  rect(g, wx - 5, wy + 27, 11, 1, "#8b95a5");
  roof(g, wx, wy + 5, 34, 20, P, r, ["#a04a30", "#84371f", "#642614"]);
  if (P.snow) moss(g, wx - 30, wx + 30, wy + 5, (x) => 20 - Math.floor((Math.abs(x - wx) / 34) * 20), P, r);
  else moss(g, wx - 30, wx - 14, wy + 5, (x) => 20 - Math.floor((Math.abs(x - wx) / 34) * 20), P, r);
  [-27, 25].forEach((d) => tuft(g, wx + d, wy + 61, P, true));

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
  const edge = [];
  for (let x = 20; x <= FW - 20; x += 29) edge.push([x + 14, 42 + r() * 4], [x, 58 + r() * 5]);
  for (let y = 80; y < FH - 6; y += 18) edge.push([8, y - 6], [FW - 8, y - 6], [35 + r() * 6, y + r() * 4], [FW - 35 - r() * 6, y + r() * 4]);
  edge.sort((a, b) => a[1] - b[1]).forEach(([x, y]) => drawCrown(g, x, y, Math.floor(r() * 32), season));
  canopyFront(g, 10, FW - 10, FH + 8, season, (GATE[0] + 1) * FT);
  canopyEdge(g, { x: 0, y: 0, w: FW, h: FH }, season, 13);
  // arbustos encostados na cerca, do lado de dentro
  for (let i = 0; i < FENCE.r1 - FENCE.r0 - 2; i += 2) shrub(g, X0 + 9 + r() * 4, (FENCE.r0 + 3 + i) * FT + r() * 10, Math.floor(r() * 32), season);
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
function drawCropArt(g, x, y, crop, stage, t) {
  const cx = x + 16;
  const by = y + 27;
  // sombrinha no chão
  if (stage > 0) {
    g.fillStyle = "rgba(40, 20, 5, 0.25)";
    g.fillRect(cx - (stage === 3 ? 10 : 6), by - 1, stage === 3 ? 21 : 13, 3);
  }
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

  if (crop === "cenoura") {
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
  } else if (crop === "arroz") {
    const h = stage === 1 ? 6 : stage === 2 ? 14 : 19;
    const n = stage === 1 ? 4 : 9;
    for (let i = 0; i < n; i++) {
      const bend = (i - (n - 1) / 2) * 2.2;
      const [tx0, ty0] = stem(g, cx, by - 1, h - (i % 2) * 3, bend, i % 2 ? "#22c55e" : "#16a34a", t, i);
      px(g, tx0, ty0, "#86efac");
      if (stage === 3 && i % 2 === 0) {
        // cacho de grãos pendurado
        const dir = bend >= 0 ? 1 : -1;
        for (let k = 0; k < 6; k++) {
          px(g, tx0 + dir * Math.round(k * 0.6), ty0 + k, k % 2 ? "#fde68a" : "#fef3c7");
          px(g, tx0 + dir * (Math.round(k * 0.6) + 1), ty0 + k + 1, "#e7d38a");
        }
      }
    }
    // água rasa do arrozal
    rect(g, cx - 8, by, 17, 2, "rgba(96, 165, 250, 0.45)");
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
export function bigCropSprite(crop, stage) {
  const key = `${crop}|${stage}`;
  if (bigCache.has(key)) return bigCache.get(key);
  const small = mk(FT, FT);
  drawCropArt(small.g, 0, 0, crop, stage, 0);
  const d = small.g.getImageData(0, 0, FT, FT).data;
  const at = (x, y) => {
    const i = (y * FT + x) * 4;
    return x < 0 || y < 0 || x >= FT || y >= FT || d[i + 3] < 255 ? null : `rgb(${d[i]}, ${d[i + 1]}, ${d[i + 2]})`;
  };
  const big = mk(FT * 2, FT * 2);
  doubled(FT, FT, at, "#2b1a0c").forEach((row, y) => row.forEach((col, x) => col && px(big.g, x, y, col)));
  bigCache.set(key, big.c);
  return big.c;
}
/** A gigante no bloco de 4 quadradinhos (x, y = canto de cima à esquerda). */
export function drawBigCrop(g, x, y, tile, t) {
  const stage = stageOf(tile);
  const img = skinImg(bigSkinPath(tile.crop, stage)) || bigCropSprite(tile.crop, stage);
  if (stage > 0) {
    g.fillStyle = "rgba(40, 20, 5, 0.3)";
    g.fillRect(x + 12, y + 52, 40, 5);
  }
  g.drawImage(img, Math.round(x + FT - (img.naturalWidth || img.width) / 2), Math.round(y + FT * 2 - (img.naturalHeight || img.height)));
  if (stage < 3) return;
  // pronta: brilhos dourados em volta
  [[8, 14], [54, 22], [14, 38], [48, 8]].forEach(([a, b], i) => {
    if (Math.sin(t * 3 + i * 1.7) < 0.55) return;
    px(g, x + a, y + b, "#ffffff");
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([c, d]) => px(g, x + a + c, y + b + d, "#fef08a"));
  });
}
/** As plantas nos dois canteiros da horta vista de fora, no mesmo tamanho de dentro. */
export function drawOutsidePlants(g, ox, tiles, level, now, t, raining) {
  outsideTiles(tiles, level).forEach((list, b) => {
    const x0 = GARDEN_X + (b ? 10 : -58) + ox;
    const units = list.reduce((a, tile) => a + (isBig(tile) ? 2 : 1), 0);
    let at = (3 - units) / 2;
    list.forEach((tile) => {
      const w = isBig(tile) ? 2 : 1;
      const cx = Math.round(x0 + (at + w / 2) * 16);
      at += w;
      if (isWet(tile, now, raining)) rect(g, cx - 6 * w, GROUND - 5, 12 * w, 3, "#3a2412");
      if (w === 2) drawBigCrop(g, cx - FT, GROUND - 4 - 59, tile, t);
      else drawCrop(g, cx - FT / 2, GROUND - 4 - 30, tile, t);
    });
  });
}

export const cropName = (tile) => (tile ? CROPS[tile.crop].name : "");
