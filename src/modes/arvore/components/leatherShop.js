/* =========================================================
   COURARIA DO JOSÉ (por dentro) e as peças de couro que
   também aparecem na fachada, na vila
========================================================= */
import { barrel, beam, lamp, post } from "./entrances.js";
import { WOOD } from "./mineEntrance.js";
import { BOT, FLOOR1, IN_W, PAL, VH, disc, px, rect } from "./pixelWorld.js";
import { iconGrid } from "./pixelIcons.jsx";
import { exitDoor, floor, mk, planks, porthole } from "./shops.js";
import { hash } from "./villageTree.js";

const VB = VH + BOT;
const F = FLOOR1;
const A = 22;
const B = IN_W - 22;
// couros: contorno, sombra, meio, luz, brilho
export const HIDES = [
  ["#4a2413", "#8a4a26", "#b06a3a", "#cf8d56", "#ecb981"],
  ["#2b150c", "#5a2f18", "#7c4524", "#9c6036", "#c48a58"],
  ["#5a3a1c", "#a87c44", "#cda066", "#e6c48e", "#f8e3b8"],
  ["#3a0f12", "#7a2420", "#a33a2e", "#c85c48", "#e99078"],
  ["#14261a", "#2c5136", "#3f7048", "#5e9462", "#93c08c"]
];
/** Mochila com a base em `y`; `k` = tamanho (1 = 16 × 18). */
export function drawPack(g, x, y, C, k = 1) {
  const R = (a, b, w, h, c) => rect(g, Math.round(x + a * k), Math.round(y + b * k), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)), c);
  R(5, -19, 6, 4, C[0]);
  R(6, -18, 4, 3, C[1]);
  R(0, -16, 16, 16, C[0]);
  R(1, -15, 14, 14, C[2]);
  R(12, -15, 3, 14, C[1]);
  R(1, -8, 14, 1, C[0]);
  R(1, -15, 14, 7, C[3]);
  R(1, -15, 14, 1, C[4]);
  R(4, -6, 8, 5, C[0]);
  R(5, -5, 6, 3, C[3]);
  R(7, -10, 2, 4, "#f5cf52");
}
/** Rolo de couro em pé, com a espiral em cima. */
export function drawRoll(g, x, y, C) {
  rect(g, x, y - 16, 7, 16, C[0]);
  rect(g, x + 1, y - 15, 5, 15, C[2]);
  rect(g, x + 1, y - 15, 2, 15, C[3]);
  rect(g, x + 1, y - 15, 5, 2, C[4]);
  px(g, x + 3, y - 14, C[0]);
  rect(g, x, y - 8, 7, 1, "#e9d9b0");
}
// pele inteira: larga nas patas, estreita na barriga, com o pescoço em cima
function pelt(g, cx, y, w, h, C) {
  for (let j = 0; j < h; j++) {
    const t = j / (h - 1);
    const half = Math.round((w / 2) * (0.7 + 0.3 * Math.abs(Math.cos(t * Math.PI)) ** 1.4));
    const neck = j < 3 ? Math.round(w * 0.16) : 0;
    for (let i = -half; i <= half; i++) {
      if (j < 3 && Math.abs(i) > neck && Math.abs(i) < half - Math.round(w * 0.16)) continue;
      const rim = Math.abs(i) === half || j === 0 || j === h - 1;
      const v = hash((cx + i) >> 2, (y + j) >> 1, 91);
      px(g, cx + i, y + j, rim ? C[0] : i < -half * 0.55 ? C[3] : i > half * 0.6 ? C[1] : v < 0.12 ? C[1] : v > 0.9 ? C[3] : C[2]);
    }
  }
}
/** Moldura de madeira com uma pele esticada por cordas; `y` = chão. */
export function drawFrame(g, cx, y, w, h, C) {
  const x0 = cx - Math.round(w / 2), y0 = y - h;
  [x0, x0 + w - 3].forEach((x) => { rect(g, x, y0 - 3, 3, h + 8, WOOD[1]); rect(g, x, y0 - 3, 1, h + 8, WOOD[4]); });
  [y0, y - 4].forEach((v) => { rect(g, x0 - 3, v, w + 6, 3, WOOD[2]); rect(g, x0 - 3, v, w + 6, 1, WOOD[4]); });
  pelt(g, cx, y0 + 6, w - 13, h - 14, C);
  for (let k = 0; k < 4; k++) {
    const v = y0 + 8 + Math.round((k * (h - 19)) / 3);
    const reach = k === 0 || k === 3 ? 4 : 7;
    rect(g, x0 + 3, v, reach, 1, "#e9d9b0");
    rect(g, x0 + w - 3 - reach, v, reach, 1, "#e9d9b0");
  }
}
export function buildTannery(season) {
  const P = PAL[season];
  const { c, g } = mk();
  const lights = [];
  rect(g, 0, 0, IN_W, VB, "#1a1210");
  planks(g, A, 44, B, F, ["#33200f", "#54361f", "#6b472b", "#7f5735", "#9d7046"], 11, 61);
  [A, 104, 180, B - 7].forEach((x) => post(g, x, F, 7, F - 44));
  beam(g, A - 4, 44, B - A + 8, 8);
  [[111, 1], [180, -1], [29, 1]].forEach(([x, s]) => { for (let k = 0; k < 20; k++) rect(g, x + s * k, 72 - k, 3, 3, k % 6 ? WOOD[2] : WOOD[1]); });
  porthole(g, 66, 112, 14, P, lights);

  // painel com as ferramentas de couro
  rect(g, 116, 84, 60, 66, WOOD[0]);
  planks(g, 118, 86, 174, 148, WOOD, 9, 77);
  const steel = (x, y, w, h) => { rect(g, x, y, w, h, "#4b5563"); rect(g, x, y, w, Math.max(1, h - 1), "#aab4c3"); rect(g, x, y, w, 1, "#f1f5f9"); };
  const grip = (x, y, w, h) => { rect(g, x, y, w, h, "#3a1e10"); rect(g, x, y, Math.max(1, w - 1), h - 1, "#9c5a30"); rect(g, x, y, 1, h - 1, "#d19a5c"); };
  // faca meia-lua
  for (let j = 0; j < 7; j++) { const w = 8 - Math.round((j * j) / 7); steel(127 - w, 104 + j, w * 2, 1); }
  grip(125, 92, 4, 12);
  // sovela
  grip(143, 92, 5, 10); steel(145, 102, 1, 13);
  // tesoura
  for (let k = 0; k < 14; k++) { steel(157 + (k >> 2), 92 + k, 2, 1); steel(165 - (k >> 2), 92 + k, 2, 1); }
  [[156, 109], [167, 109]].forEach(([x, y]) => { disc(g, x, y, 4, "#8f2b22"); disc(g, x, y, 2, WOOD[2]); });
  // carretéis de linha na prateleirinha
  rect(g, 120, 140, 52, 3, WOOD[0]);
  rect(g, 120, 140, 52, 1, WOOD[4]);
  ["#c8382f", "#e9d9b0", "#3f7cb8", "#e6ad1c", "#4e8a55"].forEach((col, k) => {
    const x = 122 + k * 10;
    rect(g, x, 129, 7, 11, WOOD[1]);
    rect(g, x, 131, 7, 7, col);
    for (let q = 0; q < 3; q++) rect(g, x, 132 + q * 2, 7, 1, "rgba(30, 12, 6, 0.35)");
  });

  // estante atrás do José, com o que ele vende: mochilas, regadores e materiais de livro, pólvora e corantes
  const GOODS = [
    null,
    ["can:1", "can:2", "can:3", "craft:capa", "dye:amarelo"],
    ["craft:papel", "craft:tinteiro", "craft:polvora", "dye:vermelho", "dye:azul"]
  ];
  [96, 124, 152].forEach((y, s) => {
    rect(g, 196, y, 108, 4, WOOD[2]);
    rect(g, 196, y, 108, 1, WOOD[4]);
    rect(g, 196, y + 3, 108, 1, WOOD[0]);
    for (let i = 0; i < 5; i++) {
      if (!GOODS[s]) { drawPack(g, 200 + i * 21, y, HIDES[i]); continue; }
      const { cells } = iconGrid(GOODS[s][i]);
      const xs = cells.map((q) => q[0]);
      const low = Math.max(...cells.map((q) => q[1]));
      const x0 = 208 + i * 21 - Math.round((Math.min(...xs) + Math.max(...xs)) / 2);
      cells.forEach(([a, b, col]) => px(g, x0 + a, y - 1 - low + b, col));
    }
  });
  [190, 304].forEach((x) => post(g, x, F, 5, F - 78));
  beam(g, 184, 74, 131, 5);

  // peles penduradas na viga e a grande, esticada na moldura
  [[328, 26, 34, 2], [402, 24, 30, 3]].forEach(([x, w, h, k]) => {
    rect(g, x - 1, 52, 2, 6, "#e9d9b0");
    pelt(g, x, 57, w, h, HIDES[k]);
  });
  drawFrame(g, 364, F - 6, 84, 76, HIDES[0]);

  lamp(g, 92, 92, lights);
  lamp(g, 184, 96, lights);
  lamp(g, 366, 76, lights);
  exitDoor(g);
  floor(g, ["#2b1c14", "#46301f", "#5c402a", "#6f5036", "#94704c"], 17);
  // tinas de tingir e rolos em pé
  [[84, "#a33a2e", "#ef8a70"], [108, "#c98a1c", "#ffd873"], [132, "#2f5f94", "#8fc0ee"]].forEach(([x, col, hi]) => {
    barrel(g, x, F);
    rect(g, x - 1, F - 15, 11, 3, WOOD[0]);
    rect(g, x, F - 15, 9, 2, col);
    rect(g, x + 1, F - 15, 4, 1, hi);
  });
  [[156, 2], [164, 0], [172, 1]].forEach(([x, k]) => drawRoll(g, x, F, HIDES[k]));
  return { c, lights };
}
/** Bancada, na frente do José: a mochila que ele está costurando. */
export function buildTanneryFront() {
  const { c, g } = mk();
  const x = 176;
  const T = F - 33;
  planks(g, x, T + 6, x + 150, F, WOOD, 9, 44);
  // painéis de couro com tachinhas
  [[9, 3], [57, 1], [105, 3]].forEach(([a, k]) => {
    rect(g, x + a, T + 9, 37, 20, HIDES[k][0]);
    rect(g, x + a + 1, T + 10, 35, 18, HIDES[k][2]);
    rect(g, x + a + 1, T + 10, 35, 1, HIDES[k][3]);
    for (let q = 0; q < 5; q++) [T + 12, T + 25].forEach((y) => { rect(g, x + a + 3 + q * 7, y, 2, 2, "#8a5a10"); px(g, x + a + 3 + q * 7, y, "#ffe58a"); });
  });
  rect(g, x - 5, T, 160, 6, WOOD[2]);
  rect(g, x - 5, T, 160, 1, WOOD[4]);
  rect(g, x - 5, T + 5, 160, 1, WOOD[0]);
  // retalho, mochila em obra, agulha com linha
  rect(g, x + 98, T - 2, 38, 2, HIDES[2][1]);
  rect(g, x + 100, T - 3, 33, 2, HIDES[2][3]);
  drawPack(g, x + 108, T - 2, HIDES[1]);
  for (let k = 0; k < 5; k++) px(g, x + 124 + k, T - 12 - k, "#f8fafc");
  for (let k = 0; k < 9; k++) px(g, x + 129 + k, T - 16 + Math.round(Math.sin(k * 0.7) * 2) + k, "#e9d9b0");
  // carretel, régua e martelinho
  rect(g, x + 14, T - 9, 8, 9, WOOD[1]);
  rect(g, x + 14, T - 7, 8, 5, "#c8382f");
  rect(g, x + 14, T - 5, 8, 1, "#8f2b22");
  rect(g, x + 28, T - 2, 24, 2, "#e6c48e");
  for (let k = 0; k < 6; k++) px(g, x + 30 + k * 4, T - 2, WOOD[0]);
  drawRoll(g, x + 60, T, HIDES[0]);
  return c;
}
