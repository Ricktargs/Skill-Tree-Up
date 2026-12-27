/* =========================================================
   CASA NA ÁRVORE POR DENTRO (2 andares)
   Tábuas com veios, base de pedra e móveis no mesmo capricho da
   lojinha e da couraria. As posições seguem os SPOTS de pixelWorld.
========================================================= */
import { barrel, beam, greens, lamp, post, vine, wall } from "./entrances.js";
import { WOOD } from "./mineEntrance.js";
import { LIB_WINDOWS, BOT, CLOCK_X, DOOR_X, SKYLIGHT_X, FLOOR1, FLOOR2, HOUSE_W, KITCHEN_R, LADDER_X, PAL, VH, disc, px, rect, rng, roomEdge } from "./pixelWorld.js";
import { exitDoor, floor, glow, planks, shelf } from "./shops.js";
import { softCanvas } from "./artCache.js";
import { paintBark } from "./bark.js";
import { paintKitchen } from "./kitchen.js";
import { hash } from "./villageTree.js";

const VB = VH + BOT;
const F = FLOOR1;
const F2 = FLOOR2;
const IRON = ["#1f2329", "#374151", "#6b7280", "#aab4c3"];

function chandelier(g, x, y0, y, half, lights) {
  rect(g, x, y0, 1, y - y0, IRON[1]);
  for (let k = 0; k < half; k++) [-1, 1].forEach((s) => px(g, x + s * k, y - 1 - Math.round((half - k) * 0.6), IRON[2]));
  rect(g, x - half - 2, y, half * 2 + 5, 3, WOOD[2]);
  rect(g, x - half - 2, y, half * 2 + 5, 1, WOOD[4]);
  rect(g, x - half - 2, y + 2, half * 2 + 5, 1, WOOD[0]);
  [-half, 0, half].forEach((d) => {
    rect(g, x + d - 1, y - 5, 3, 5, "#f5ead0");
    rect(g, x + d, y - 8, 1, 3, "#fde047");
    px(g, x + d, y - 7, "#fb923c");
    lights.push({ x: x + d, y: y - 7, r: 1, glow: 30 });
  });
}
function ladder(g, x0, x1, top, bottom) {
  for (let y = top + 5; y < bottom - 2; y += 8) {
    rect(g, x0, y, x1 - x0, 3, WOOD[3]);
    rect(g, x0, y, x1 - x0, 1, "#e2bb80");
    rect(g, x0, y + 2, x1 - x0, 1, WOOD[0]);
  }
  [x0 - 3, x1].forEach((x) => {
    rect(g, x, top, 4, bottom - top, WOOD[2]);
    rect(g, x, top, 1, bottom - top, WOOD[4]);
    rect(g, x + 3, top, 1, bottom - top, WOOD[0]);
    for (let y = top + 6; y < bottom; y += 8) px(g, x + 2, y, IRON[1]);
  });
}

/** Biblioteca do lado esquerdo do andar de cima: parede de livros, mesa de leitura, mapa e globo. */
const SPINES = [["#7a1f2c", "#c23a4c"], ["#1f3f78", "#3b6fc0"], ["#1c5a34", "#35a24a"], ["#8a5a0c", "#e0a526"], ["#4a2a6b", "#8a5fb5"], ["#5a3820", "#a5713f"], ["#1c5a63", "#3a9aa8"]];
function bookRow(g, x0, x1, y, seed) {
  for (let x = x0, i = 0; x < x1 - 2; i++) {
    const k = hash(i, seed, 21);
    // de vez em quando, um vão com livros deitados ou uma bolinha de vidro
    if (k > 0.9 && x < x1 - 14) {
      [0, 1, 2].forEach((n) => { const [d, m] = SPINES[(i + n * 2 + seed) % 7]; rect(g, x + n, y - 3 - n * 3, 11 - n, 3, m); rect(g, x + n, y - 1 - n * 3, 11 - n, 1, d); rect(g, x + 9, y - 3 - n * 3, 1, 2, "#f5ead0"); });
      x += 13;
      continue;
    }
    const w = 3 + Math.floor(hash(i, seed, 22) * 2);
    const h = 9 + Math.floor(hash(i, seed, 23) * 5);
    const [d, m] = SPINES[Math.floor(hash(i, seed, 24) * 7)];
    rect(g, x, y - h, w, h, m);
    rect(g, x + w - 1, y - h, 1, h, d);
    rect(g, x, y - h + 2, w - 1, 1, "#f3d58a");
    if (h > 11) rect(g, x, y - 3, w - 1, 1, "#f3d58a");
    x += w;
  }
}
function library(g, lights) {
  // coluna que separa a biblioteca do quarto
  post(g, 418, F2, 6, F2 - 26);
  for (let k = 0; k < 13; k++) [[415, -1], [424, 1]].forEach(([x, s]) => rect(g, x + s * k, 38 - k, 3, 3, k % 5 ? WOOD[2] : WOOD[1]));
  // chaminé do fogão, que sobe esquentando o quarto
  for (let y = 22; y < F2; y++) for (let i = -8; i <= 8; i++) {
    const n = Math.floor((y - 22) / 6);
    px(g, 482 + i, y, Math.abs(i) === 8 ? "#3d2a22" : (y - 22) % 6 === 0 || (i + 40 + (n % 2) * 5) % 11 === 0 ? "#6d4a38" : i < -2 ? "#c08a66" : i > 4 ? "#85583f" : "#a57152");
  }
  g.save();
  g.translate(-248, 0);
  // três estantes cheias, uma do lado da outra
  const [a, b] = [406, 526];
  rect(g, a, F2 - 64, b - a, 64, "#2c190d");
  [F2 - 49, F2 - 33, F2 - 17, F2 - 2].forEach((y, r) => {
    [0, 1, 2].forEach((n) => bookRow(g, a + 4 + n * 40, a + 38 + n * 40, y, r * 5 + n * 3 + 2));
    rect(g, a, y, b - a, 2, WOOD[3]);
    rect(g, a, y, b - a, 1, WOOD[4]);
    rect(g, a, y + 2, b - a, 1, "#150d08");
  });
  [a - 2, a + 38, a + 78, b - 2].forEach((x) => post(g, x, F2, 4, 64));
  beam(g, a - 5, F2 - 69, b - a + 10, 6);
  // escadinha encostada
  for (let k = 0; k < 56; k++) { const x = 497 + Math.round(k * 0.22); [0, 11].forEach((d) => { rect(g, x + d, F2 - 1 - k, 3, 1, WOOD[3]); px(g, x + d, F2 - 1 - k, "#e2bb80"); px(g, x + d + 2, F2 - 1 - k, WOOD[0]); }); if (k % 8 === 5) { rect(g, x + 3, F2 - 1 - k, 8, 2, WOOD[4]); rect(g, x + 3, F2 + 1 - k, 8, 1, WOOD[0]); } }
  g.restore();
  g.save();
  g.translate(-468, 0);
  // janelas altas dos dois lados do mapa (o vidro muda de dia e de noite: drawLibraryWindows)
  LIB_WINDOWS.forEach((wx) => {
    const x = wx + 468;
    const y = F2 - 50;
    for (let k = 0; k < 34; k++) { const w = k < 5 ? 5 + k : 9; rect(g, x - w, y - 17 + k, w * 2 + 1, 1, k === 0 ? WOOD[0] : WOOD[3]); px(g, x - w, y - 17 + k, WOOD[0]); px(g, x + w, y - 17 + k, WOOD[0]); if (k) px(g, x - w + 1, y - 17 + k, "#e2bb80"); }
    rect(g, x - 11, y + 17, 23, 3, WOOD[3]);
    rect(g, x - 11, y + 17, 23, 1, "#e2bb80");
    rect(g, x - 10, y + 20, 21, 1, WOOD[0]);
  });
  // mapa antigo na parede, com rolos de madeira
  rect(g, 546, F2 - 64, 44, 28, "#c9a96a");
  rect(g, 547, F2 - 63, 42, 26, "#ecd6a2");
  [[556, 5], [562, 7], [570, 4], [581, 5]].forEach(([x, q], i) => { disc(g, x, F2 - 51 + (i % 2) * 4, q, "#b8925a"); disc(g, x, F2 - 51 + (i % 2) * 4, q - 1, "#a9b873"); });
  for (let k = 0; k < 9; k++) rect(g, 553 + k * 3, F2 - 44 - (k % 3), 2, 1, "#a82c40");
  [[-1, -1], [1, 1], [1, -1], [-1, 1], [0, 0]].forEach(([i, j]) => px(g, 582 + i, F2 - 42 + j, "#a82c40"));
  [F2 - 66, F2 - 37].forEach((y) => { rect(g, 543, y, 50, 3, WOOD[2]); rect(g, 543, y, 50, 1, WOOD[4]); [542, 592].forEach((x) => rect(g, x, y, 2, 3, "#e6ad1c")); });
  // mesa de leitura: livro aberto, pilha, tinteiro com pena e vela
  const T = F2 - 22;
  rect(g, 544, T, 54, 4, WOOD[3]);
  rect(g, 544, T, 54, 1, "#e2bb80");
  rect(g, 544, T + 3, 54, 1, WOOD[0]);
  rect(g, 548, T + 4, 46, 5, WOOD[2]);
  rect(g, 548, T + 8, 46, 1, WOOD[0]);
  [566, 576].forEach((x) => rect(g, x, T + 6, 2, 1, "#fcd94a"));
  [547, 591].forEach((x) => post(g, x, F2, 5, 18));
  [[561, 0], [571, 1]].forEach(([x, s]) => { for (let k = 0; k < 10; k++) { const h = 3 + (s ? k < 3 : k > 6 ? 1 : 0); rect(g, x + k, T - h, 1, h, "#fff7e3"); if (k % 3 !== 1) px(g, x + k, T - 2, "#b59a70"); } });
  rect(g, 560, T - 1, 22, 1, "#7a2433");
  px(g, 571, T - 3, "#b59a70");
  [["#3b6fc0", 11], ["#c23a4c", 9], ["#35a24a", 10]].forEach(([col, w], i) => { rect(g, 547, T - 3 - i * 3, w, 3, col); rect(g, 547, T - 1 - i * 3, w, 1, "rgba(0,0,0,0.3)"); rect(g, 547 + w - 1, T - 3 - i * 3, 1, 2, "#f5ead0"); });
  rect(g, 585, T - 4, 4, 4, "#1f2329");
  for (let k = 0; k < 9; k++) rect(g, 587 + (k >> 2), T - 5 - k, k > 3 ? 2 : 1, 1, "#ffffff");
  rect(g, 593, T - 6, 3, 6, "#f5ead0");
  rect(g, 594, T - 9, 1, 3, "#fde047");
  lights.push({ x: 126, y: T - 8, r: 1, glow: 24 });
  // banquinho com almofada
  rect(g, 562, F2 - 11, 18, 3, "#c23a4c");
  rect(g, 562, F2 - 11, 18, 1, "#f08a94");
  rect(g, 562, F2 - 8, 18, 2, WOOD[2]);
  [564, 575].forEach((x) => post(g, x, F2, 3, 6));
  // globo no pé de madeira
  disc(g, 609, F2 - 24, 8, "#ca8a04");
  disc(g, 609, F2 - 24, 7, "#1f5f99");
  disc(g, 608, F2 - 25, 5, "#4fa9d8");
  [[605, 27, 4, 3], [609, 24, 4, 4], [611, 29, 2, 2]].forEach(([x, y, w, h]) => rect(g, x, F2 - y, w, h, "#6fcf5f"));
  rect(g, 608, F2 - 16, 3, 13, WOOD[2]);
  rect(g, 604, F2 - 3, 11, 3, WOOD[1]);
  rect(g, 604, F2 - 3, 11, 1, WOOD[4]);
  // tapete
  rect(g, 534, F2 - 1, 72, 2, "#28508f");
  for (let x = 538; x < 604; x += 9) rect(g, x, F2 - 1, 5, 1, "#fde68a");
  g.restore();
  chandelier(g, 108, 22, 40, 14, lights);
  chandelier(g, 218, 22, 42, 16, lights);
}

export function buildInterior(season) {
  const P = PAL[season];
  const { c, g } = softCanvas(HOUSE_W, VB);
  const lights = [];
  // casca grossa do tronco em volta da casa toda
  paintBark(g, 0, HOUSE_W, 0, F, (x, y) => {
    const [a, b] = roomEdge(y);
    return y >= 20 && x >= a && x < b;
  });
  // paredes: tábuas claras em cima, mais quentes embaixo, base de pedra
  g.save();
  g.beginPath();
  for (let y = 20; y < F; y++) {
    const [a, b] = roomEdge(y);
    if (b > a) g.rect(a, y, b - a, 1);
  }
  g.clip();
  planks(g, 22, 20, KITCHEN_R, F2, ["#75471f", "#a26e3a", "#bd8a50", "#cf9f66", "#e3bb84"], 11, 61);
  planks(g, 22, F2, KITCHEN_R, F, ["#683c1b", "#935f31", "#ad7743", "#c18c56", "#d8aa74"], 11, 67);
  wall(g, 22, KITCHEN_R, F, () => 26, rng(610));
  rect(g, 22, F - 30, KITCHEN_R - 22, 5, WOOD[2]);
  rect(g, 22, F - 30, KITCHEN_R - 22, 1, "#e2bb80");
  rect(g, 22, F - 26, KITCHEN_R - 22, 1, WOOD[0]);
  // rodapé de cima
  rect(g, 22, F2 - 6, KITCHEN_R - 22, 6, WOOD[1]);
  rect(g, 22, F2 - 6, KITCHEN_R - 22, 1, WOOD[4]);
  // sombra do piso de cima na parede de baixo
  g.fillStyle = "rgba(30, 12, 4, 0.3)";
  g.fillRect(22, F2, KITCHEN_R - 22, 18);
  g.fillStyle = "rgba(30, 12, 4, 0.16)";
  g.fillRect(22, F2 + 18, KITCHEN_R - 22, 6);
  // luz quente dos lustres
  [108, 218, 560].forEach((x) => glow(g, x, 46, 70, "255, 200, 110", 0.035));
  glow(g, 250, F2 + 26, 62, "255, 190, 90", 0.045);
  g.restore();
  // arco de madeira no teto
  for (let y = 20; y < 74; y++) {
    const [a, b] = roomEdge(y);
    const [a2] = roomEdge(y + 1);
    const w = Math.max(4, Math.min(14, a - a2 + 4));
    [[a, 1], [b - w, -1]].forEach(([x]) => {
      rect(g, x, y, w, 1, WOOD[2]);
      px(g, x, y, WOOD[0]);
      px(g, x + 1, y, WOOD[4]);
      px(g, x + w - 1, y, WOOD[1]);
    });
  }
  {
    const [a, b] = roomEdge(20);
    beam(g, a - 2, 16, b - a + 4, 6);
  }

  paintKitchen(g, lights);

  /* ---- piso do 2º andar ---- */
  const holeA = LADDER_X - 16;
  const holeB = LADDER_X + 16;
  [[22, holeA], [holeB, KITCHEN_R]].forEach(([a, b]) => {
    planks(g, a, F2, b, F2 + 7, WOOD, 7, 83);
    rect(g, a, F2, b - a, 1, "#e8c48c");
    rect(g, a, F2 + 7, b - a, 3, WOOD[0]);
    rect(g, a, F2 + 7, b - a, 1, WOOD[1]);
    for (let x = a + 8; x < b - 6; x += 30) {
      rect(g, x, F2 + 7, 6, 5, WOOD[1]);
      rect(g, x, F2 + 7, 1, 5, WOOD[3]);
      rect(g, x, F2 + 11, 6, 1, WOOD[0]);
    }
  });
  // colunas e mãos-francesas
  [[148, -1], [264, 1], [holeA - 7, -1]].forEach(([x, s]) => {
    post(g, x, F, 6, F - F2 - 10);
    for (let k = 0; k < 13; k++) rect(g, (s > 0 ? x + 6 : x - 3) + s * k, F2 + 23 - k, 3, 3, k % 5 ? WOOD[2] : WOOD[1]);
  });
  ladder(g, LADDER_X - 8, LADDER_X + 9, F2 - 20, F);
  // corrimão em volta do buraco
  [holeA - 4, holeB + 1].forEach((x) => {
    rect(g, x, F2 - 20, 3, 20, WOOD[2]);
    rect(g, x, F2 - 20, 1, 20, WOOD[4]);
    disc(g, x + 1, F2 - 22, 2, WOOD[3]);
    px(g, x, F2 - 23, "#e2bb80");
  });

  /* ---- 1º andar ---- */
  exitDoor(g, DOOR_X);
  floor(g, ["#4a2a14", "#70431f", "#8a5630", "#a06a3e", "#c58f58"], 29, HOUSE_W);
  g.save();
  g.translate(191, 0);
  // quadro com a árvore gigante da vila
  rect(g, 80, 146, 34, 28, WOOD[0]);
  rect(g, 81, 147, 32, 26, "#e6ad1c");
  rect(g, 81, 147, 32, 1, "#fff0a8");
  rect(g, 83, 149, 28, 22, "#a9ddfa");
  rect(g, 83, 149, 28, 7, "#d6f0ff");
  for (let i = 0; i < 28; i++) { const h = 4 + Math.round(Math.sin(i * 0.3) * 1.5); rect(g, 83 + i, 171 - h, 1, h, "#35a24a"); }
  rect(g, 95, 159, 4, 10, WOOD[1]);
  rect(g, 95, 159, 1, 10, WOOD[3]);
  [[97, 155, 5], [91, 158, 3], [103, 158, 3]].forEach(([x, y, R]) => { disc(g, x, y, R, "#1f7a3a"); disc(g, x - 1, y - 1, R - 1, "#6fcf5f"); });
  g.restore();
  // prateleira e panelas de cobre
  shelf(g, 176, 266, 164, 91, [0, 2, 3, 6]);
  // mesa com toalha, caneca, pão e uma vela
  const T = F - 26;
  rect(g, 184, T, 62, 4, WOOD[3]);
  rect(g, 184, T, 62, 1, "#e2bb80");
  rect(g, 184, T + 3, 62, 1, WOOD[0]);
  [188, 237].forEach((x) => post(g, x, F, 5, 22));
  rect(g, 192, F - 9, 46, 2, WOOD[1]);
  for (let i = 0; i < 26; i++) {
    const h = 9 + (i % 6 === 3 ? 2 : i % 6 === 0 ? 0 : 1);
    rect(g, 202 + i, T, 1, h, Math.floor(i / 3) % 2 ? "#fff3e0" : "#c23a4c");
    px(g, 202 + i, T + h, "#7a2433");
  }
  rect(g, 190, T - 8, 7, 8, WOOD[2]);
  rect(g, 190, T - 8, 2, 8, WOOD[4]);
  [T - 6, T - 2].forEach((y) => rect(g, 190, y, 7, 1, IRON[2]));
  rect(g, 197, T - 6, 2, 4, WOOD[1]);
  rect(g, 190, T - 10, 7, 2, "#fff7e3");
  for (let i = -8; i <= 8; i++) { const h = Math.round(5 * Math.sqrt(1 - (i / 8.6) ** 2)); rect(g, 215 + i, T - h, 1, h, i < -2 ? "#e6ab62" : "#c98039"); if (i % 4 === 0 && h > 3) rect(g, 215 + i, T - h, 1, 2, "#f7d9a0"); }
  rect(g, 234, T - 7, 4, 7, "#f5ead0");
  rect(g, 235, T - 10, 2, 3, "#fde047");
  rect(g, 232, T - 1, 8, 1, "#ca8a04");
  lights.push({ x: 235, y: T - 9, r: 1, glow: 24 });
  barrel(g, 252, F);
  // tapete redondo
  rect(g, 178, F - 1, 104, 3, "#7a2433");
  rect(g, 178, F - 1, 104, 1, "#e0606f");
  for (let x = 183; x < 280; x += 9) rect(g, x, F, 5, 1, "#fde68a");
  // baú de tábuas com ferragens de latão
  const cx = 104;
  for (let y = F - 32; y < F; y++) {
    const inset = y < F - 28 ? F - 28 - y : 0;
    for (let x = cx + inset; x < cx + 40 - inset; x++) {
      const lid = y < F - 20;
      const j = (y - (F - 32)) % 6;
      px(g, x, y, y === F - 20 ? "#24160d" : j === 5 ? WOOD[0] : j === 0 || (lid && y < F - 29) ? WOOD[4] : hash(x >> 2, y, 95) < 0.2 ? WOOD[1] : lid ? WOOD[3] : WOOD[2]);
    }
  }
  [cx, cx + 9, cx + 27, cx + 36].forEach((x) => {
    rect(g, x, F - 30, 4, 30, "#9a6a0a");
    rect(g, x, F - 30, 2, 30, "#f0bd35");
    [F - 27, F - 16, F - 5].forEach((y) => px(g, x + 2, y, "#fff3b0"));
  });
  rect(g, cx, F - 2, 40, 2, "#6b4508");
  rect(g, cx + 16, F - 23, 8, 10, "#9a6a0a");
  rect(g, cx + 17, F - 22, 6, 8, "#fcd94a");
  rect(g, cx + 19, F - 19, 2, 3, "#24160d");
  // relógio de pêndulo (o pêndulo mexe no quadro)
  const kx = CLOCK_X;
  rect(g, kx - 1, F - 68, 23, 68, WOOD[0]);
  rect(g, kx, F - 67, 21, 67, WOOD[2]);
  rect(g, kx, F - 67, 2, 67, WOOD[4]);
  rect(g, kx + 19, F - 67, 2, 67, WOOD[1]);
  for (let k = 0; k < 7; k++) rect(g, kx - 3 + k, F - 69 - k, 27 - k * 2, 1, k === 6 ? WOOD[4] : k % 3 ? WOOD[3] : WOOD[1]);
  disc(g, kx + 10, F - 77, 2, "#fcd94a");
  rect(g, kx - 3, F - 6, 27, 6, WOOD[1]);
  rect(g, kx - 3, F - 6, 27, 1, WOOD[4]);
  disc(g, kx + 10, F - 56, 8, "#9a6a0a");
  disc(g, kx + 10, F - 56, 7, "#fcd94a");
  disc(g, kx + 10, F - 56, 6, "#fff8e2");
  for (let k = 0; k < 12; k++) px(g, kx + 10 + Math.cos((k / 6) * Math.PI) * 5, F - 56 + Math.sin((k / 6) * Math.PI) * 5, "#5a3820");
  rect(g, kx + 10, F - 60, 1, 5, "#24160d");
  rect(g, kx + 10, F - 56, 4, 1, "#24160d");
  rect(g, kx + 3, F - 45, 15, 37, "#fcd94a");
  rect(g, kx + 4, F - 44, 13, 35, "#24160d");
  rect(g, kx + 5, F - 43, 11, 33, "#3a2415");
  g.save();
  g.translate(-345, 0);
  // estandarte com a árvore
  rect(g, 378, 148, 34, 3, WOOD[3]);
  rect(g, 378, 148, 34, 1, WOOD[4]);
  [377, 411].forEach((x) => disc(g, x, 149, 2, "#fcd94a"));
  for (let k = 0; k < 40; k++) {
    const cut = k > 31 ? Math.abs(0) + (k - 31) : 0;
    for (let i = 0; i < 26; i++) if (Math.abs(i - 12.5) < 13 - cut * 1.4) px(g, 382 + i, 151 + k, i < 2 || i > 23 ? "#fcd94a" : i % 7 === 3 ? "#8f2437" : i < 9 ? "#c23a4c" : "#a82c40");
  }
  [[395, 162, 6], [390, 166, 4], [400, 166, 4]].forEach(([x, y, R]) => { disc(g, x, y, R, "#1f7a3a"); disc(g, x - 1, y - 1, R - 2, "#6fcf5f"); });
  rect(g, 394, 168, 3, 8, WOOD[4]);
  rect(g, 390, 176, 11, 1, "#fcd94a");
  g.restore();
  chandelier(g, 250, F2 + 10, F2 + 26, 12, lights);
  lamp(g, 126, 158, lights);
  lamp(g, 366, 158, lights);
  vine(g, 27, F2 + 10, 34, P, 3);

  /* ---- 2º andar ---- */
  // cama: cabeceira entalhada, travesseiro e colcha
  const bx = 500;
  [[bx - 1, 40], [bx + 68, 26]].forEach(([x, h]) => {
    post(g, x, F2, 6, h);
    disc(g, x + 2, F2 - h - 2, 3, WOOD[3]);
    disc(g, x + 1, F2 - h - 3, 1, "#e2bb80");
  });
  planks(g, bx + 5, F2 - 36, bx + 12, F2 - 8, WOOD, 7, 44);
  rect(g, bx + 5, F2 - 12, 64, 7, WOOD[2]);
  rect(g, bx + 5, F2 - 12, 64, 1, "#e2bb80");
  rect(g, bx + 5, F2 - 6, 64, 1, WOOD[0]);
  rect(g, bx + 5, F2 - 18, 64, 6, "#f7ecd4");
  rect(g, bx + 5, F2 - 13, 64, 1, "#cdb58a");
  rect(g, bx + 8, F2 - 25, 17, 8, "#d9cbb0");
  rect(g, bx + 8, F2 - 25, 16, 6, "#ffffff");
  // colcha lisa, com a dobra branca e só a sombra do tecido
  for (let i = 0; i < 44; i++)
    for (let j = 0; j < 15; j++) px(g, bx + 25 + i, F2 - 22 + j, i < 3 ? "#f7ecd4" : i === 3 ? "#31465c" : j === 0 ? "#7d98b3" : j === 14 ? "#31465c" : (i + (j >> 2)) % 11 === 0 && j > 3 ? "#466079" : "#567390");
  // escudo e espadas cruzadas na parede
  for (let k = 0; k < 34; k++) [k, 33 - k].forEach((q, i) => {
    const x = bx + 19 + q;
    rect(g, x, F2 - 69 + k, 2, 1, IRON[3]);
    px(g, x + (i ? 0 : 1), F2 - 69 + k, "#f8fbff");
  });
  [bx + 17, bx + 49].forEach((x) => { rect(g, x, F2 - 36, 7, 2, "#e6ad1c"); rect(g, x + 2, F2 - 34, 3, 4, "#7a2f24"); });
  for (let j = 0; j < 22; j++) {
    const w = j < 11 ? 9 : Math.round(9 * Math.sqrt(1 - ((j - 11) / 11.5) ** 2));
    for (let i = -w; i <= w; i++) px(g, bx + 36 + i, F2 - 63 + j, Math.abs(i) >= w - 1 || j < 2 ? (i < 0 ? "#fcd94a" : "#b57a0c") : Math.abs(i) < 2 || Math.abs(j - 9) < 2 ? "#f3e2b8" : i < 0 ? "#3b6fc0" : "#28508f");
  }
  g.save();
  g.translate(257, 0);
  // guarda-roupa de duas portas, com caixas em cima
  rect(g, 172, F2 - 54, 44, 54, WOOD[0]);
  rect(g, 173, F2 - 53, 42, 51, WOOD[2]);
  [[175, 194], [195, 214]].forEach(([a, b]) => {
    planks(g, a, F2 - 50, b, F2 - 5, WOOD, 45, 23 + a);
    [F2 - 48, F2 - 26].forEach((y) => { rect(g, a + 3, y, 13, 18, WOOD[1]); rect(g, a + 4, y + 1, 11, 16, WOOD[3]); rect(g, a + 4, y + 1, 11, 1, WOOD[4]); });
    rect(g, a, F2 - 50, 1, 45, "#e2bb80");
  });
  rect(g, 194, F2 - 50, 1, 45, WOOD[0]);
  [191, 197].forEach((x) => rect(g, x, F2 - 29, 1, 4, "#fcd94a"));
  beam(g, 168, F2 - 58, 52, 5);
  [174, 211].forEach((x) => rect(g, x, F2 - 3, 4, 3, WOOD[0]));
  planks(g, 178, F2 - 68, 198, F2 - 58, ["#4a2a14", "#8a5630", "#a87445", "#c08a55", "#e0b57c"], 5, 9);
  rect(g, 187, F2 - 68, 2, 10, "#c23a4c");
  g.restore();
  g.save();
  g.translate(356, 0);
  // cômoda com espelho redondo
  rect(g, 226, F2 - 22, 28, 22, WOOD[0]);
  rect(g, 227, F2 - 21, 26, 19, WOOD[2]);
  rect(g, 225, F2 - 24, 30, 3, WOOD[4]);
  [F2 - 19, F2 - 10].forEach((y) => { rect(g, 229, y, 22, 7, WOOD[3]); rect(g, 229, y, 22, 1, "#e2bb80"); [234, 245].forEach((x) => rect(g, x, y + 3, 2, 1, "#fcd94a")); });
  disc(g, 240, F2 - 37, 9, WOOD[0]);
  disc(g, 240, F2 - 37, 8, "#e6ad1c");
  disc(g, 240, F2 - 37, 6, "#8fb9cf");
  for (let k = 0; k < 6; k++) rect(g, 237 + k, F2 - 35 - k, 2, 1, "#e6f6ff");
  rect(g, 238, F2 - 28, 5, 4, WOOD[1]);
  g.restore();
  // livros e vela em cima da cômoda
  rect(g, 583, F2 - 27, 8, 3, "#2f5aa0");
  rect(g, 583, F2 - 26, 8, 1, "#f5ead0");
  rect(g, 605, F2 - 30, 3, 6, "#f5ead0");
  rect(g, 606, F2 - 33, 1, 3, "#fde047");
  lights.push({ x: 606, y: F2 - 32, r: 1, glow: 22 });
  // poltrona de leitura embaixo da janela
  rect(g, 291, F2 - 28, 26, 22, "#5a1a26");
  rect(g, 292, F2 - 29, 24, 22, "#a82c40");
  rect(g, 292, F2 - 29, 24, 1, "#e0606f");
  [[298, F2 - 24], [304, F2 - 20], [310, F2 - 24]].forEach(([x, y]) => px(g, x, y, "#fcd94a"));
  rect(g, 293, F2 - 14, 22, 7, "#c23a4c");
  rect(g, 293, F2 - 14, 22, 1, "#f08a94");
  [287, 316].forEach((x) => { rect(g, x, F2 - 19, 5, 15, "#7a2433"); rect(g, x, F2 - 19, 5, 2, "#e0606f"); rect(g, x + 1, F2 - 4, 3, 4, WOOD[1]); });
  // porta da varanda
  const dx = 636;
  for (let j = 0; j < 43; j++) {
    const at = (R) => (j < 14 ? Math.round(Math.sqrt(Math.max(0, R * R - ((14 - j) * (R / 14)) ** 2))) : R);
    const w = at(14);
    rect(g, dx - w, F2 - 43 + j, w * 2 + 1, 1, WOOD[0]);
    if (j > 0) rect(g, dx - w + 1, F2 - 43 + j, w * 2 - 1, 1, WOOD[4]);
    const q = j > 3 ? at(11) : 0;
    if (q) { rect(g, dx - q, F2 - 43 + j, q * 2 + 1, 1, WOOD[0]); for (let i = -q + 1; i < q; i++) px(g, dx + i, F2 - 43 + j, j < 17 ? (i === 0 || j === 11 ? WOOD[1] : j > 13 ? "#6cc070" : "#a9ddfa") : (i + 30) % 5 === 0 ? WOOD[1] : i < 0 ? WOOD[3] : WOOD[2]); }
  }
  disc(g, dx - 6, F2 - 15, 1, "#fcd94a");
  g.save();
  g.translate(SKYLIGHT_X - 366, 0);
  // escada até a claraboia no teto (leva para o topo da copa)
  ladder(g, 358, 375, 42, F2);
  disc(g, 366, 38, 13, WOOD[0]);
  disc(g, 366, 38, 12, WOOD[4]);
  disc(g, 366, 38, 10, WOOD[1]);
  disc(g, 366, 38, 9, "#8fd0f5");
  disc(g, 363, 35, 4, "#d6f0ff");
  rect(g, 357, 38, 19, 1, WOOD[2]);
  rect(g, 366, 29, 1, 19, WOOD[2]);
  g.restore();
  // moldura da janela redonda (o céu dela muda de dia/noite)
  const win = { x: 304, y: F2 - 50, r: 14 };
  disc(g, win.x, win.y, win.r + 5, WOOD[0]);
  disc(g, win.x, win.y, win.r + 4, WOOD[4]);
  disc(g, win.x, win.y, win.r + 2, WOOD[1]);
  rect(g, win.x - 17, win.y + 17, 35, 4, WOOD[3]);
  rect(g, win.x - 17, win.y + 17, 35, 1, "#e2bb80");
  chandelier(g, 560, 22, 42, 16, lights);
  library(g, lights);
  return { c, lights, win };
}
