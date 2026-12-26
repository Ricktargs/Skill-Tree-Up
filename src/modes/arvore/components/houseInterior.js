/* =========================================================
   CASA NA ÁRVORE POR DENTRO (2 andares)
   Tábuas com veios, base de pedra e móveis no mesmo capricho da
   lojinha e da ferraria. As posições seguem os SPOTS de pixelWorld.
========================================================= */
import { barrel, beam, greens, lamp, post, vine, wall } from "./entrances.js";
import { WOOD } from "./mineEntrance.js";
import { BOT, FLOOR1, FLOOR2, IN_W, LADDER_X, PAL, VH, disc, px, rect, rng, roomEdge } from "./pixelWorld.js";
import { exitDoor, floor, glow, mk, planks, shelf } from "./shops.js";
import { hash } from "./villageTree.js";

const VB = VH + BOT;
const F = FLOOR1;
const F2 = FLOOR2;
const BARK = ["#1c100a", "#2a190f", "#3a2415", "#4d311c", "#644225"];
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

export function buildInterior(season) {
  const P = PAL[season];
  const { c, g } = mk();
  const lights = [];
  // casca grossa do tronco em volta da sala
  for (let y = 0; y < VB; y++)
    for (let x = 0; x < IN_W; x++) {
      const [a, b] = roomEdge(y);
      if (y >= 20 && y < F && x >= a && x < b) continue;
      const s = Math.floor((x + Math.sin(y * 0.05 + x * 0.02) * 4) / 5);
      const k = hash(s, y >> 4, 71);
      px(g, x, y, BARK[k < 0.3 ? 0 : k < 0.7 ? 1 : hash(x, y >> 2, 72) > 0.8 ? 3 : 2]);
    }
  // paredes: tábuas claras em cima, mais quentes embaixo, base de pedra
  g.save();
  g.beginPath();
  for (let y = 20; y < F; y++) {
    const [a, b] = roomEdge(y);
    if (b > a) g.rect(a, y, b - a, 1);
  }
  g.clip();
  planks(g, 22, 20, IN_W - 22, F2, ["#75471f", "#a26e3a", "#bd8a50", "#cf9f66", "#e3bb84"], 11, 61);
  planks(g, 22, F2, IN_W - 22, F, ["#683c1b", "#935f31", "#ad7743", "#c18c56", "#d8aa74"], 11, 67);
  wall(g, 22, IN_W - 22, F, () => 26, rng(610));
  rect(g, 22, F - 30, IN_W - 44, 5, WOOD[2]);
  rect(g, 22, F - 30, IN_W - 44, 1, "#e2bb80");
  rect(g, 22, F - 26, IN_W - 44, 1, WOOD[0]);
  // rodapé de cima
  rect(g, 22, F2 - 6, IN_W - 44, 6, WOOD[1]);
  rect(g, 22, F2 - 6, IN_W - 44, 1, WOOD[4]);
  // sombra do piso de cima na parede de baixo
  g.fillStyle = "rgba(30, 12, 4, 0.3)";
  g.fillRect(22, F2, IN_W - 44, 18);
  g.fillStyle = "rgba(30, 12, 4, 0.16)";
  g.fillRect(22, F2 + 18, IN_W - 44, 6);
  // luz quente dos lustres
  glow(g, 262, 46, 70, "255, 200, 110", 0.035);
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

  /* ---- piso do 2º andar ---- */
  const holeA = LADDER_X - 16;
  const holeB = LADDER_X + 16;
  [[22, holeA], [holeB, IN_W - 22]].forEach(([a, b]) => {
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
  [[holeA - 7, -1], [holeB + 1, 1], [272, -1]].forEach(([x, s]) => {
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
  exitDoor(g);
  floor(g, ["#4a2a14", "#70431f", "#8a5630", "#a06a3e", "#c58f58"], 29);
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
  // prateleira da cozinha e panelas de cobre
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
  const cx = 288;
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
  const kx = 344;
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
  chandelier(g, 250, F2 + 10, F2 + 26, 12, lights);
  lamp(g, 126, 158, lights);
  lamp(g, 334, 150, lights);
  vine(g, 27, F2 + 10, 34, P, 3);
  vine(g, 414, F2 + 10, 20, P, 6);

  /* ---- 2º andar ---- */
  // estante de livros
  rect(g, 52, F2 - 62, 58, 62, "#4a2a14");
  [F2 - 43, F2 - 23, F2 - 3].forEach((y, i) => shelf(g, 55, 107, y, 30 + i * 9, i === 1 ? [5, 2, 5] : i === 2 ? [5, 1] : [5]));
  [49, 107].forEach((x) => post(g, x, F2, 5, 62));
  beam(g, 45, F2 - 67, 71, 6);
  // globo e livros em cima
  disc(g, 74, F2 - 75, 5, "#1f5f99");
  disc(g, 73, F2 - 76, 3, "#4fa9d8");
  rect(g, 72, F2 - 76, 3, 3, "#6fcf5f");
  rect(g, 70, F2 - 69, 9, 2, "#ca8a04");
  // cama: cabeceira entalhada, travesseiro e colcha
  const bx = 178;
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
    rect(g, x, F2 - 77 + k, 2, 1, IRON[3]);
    px(g, x + (i ? 0 : 1), F2 - 77 + k, "#f8fbff");
  });
  [bx + 17, bx + 49].forEach((x) => { rect(g, x, F2 - 44, 7, 2, "#e6ad1c"); rect(g, x + 2, F2 - 42, 3, 4, "#7a2f24"); });
  for (let j = 0; j < 22; j++) {
    const w = j < 11 ? 9 : Math.round(9 * Math.sqrt(1 - ((j - 11) / 11.5) ** 2));
    for (let i = -w; i <= w; i++) px(g, bx + 36 + i, F2 - 71 + j, Math.abs(i) >= w - 1 || j < 2 ? (i < 0 ? "#fcd94a" : "#b57a0c") : Math.abs(i) < 2 || Math.abs(j - 9) < 2 ? "#f3e2b8" : i < 0 ? "#3b6fc0" : "#28508f");
  }
  // vaso com planta
  const G = greens(P);
  for (let j = 0; j < 12; j++) rect(g, 267 + (j >> 2), F2 - 12 + j, 13 - (j >> 2) * 2, 1, j < 3 ? "#e08a5b" : "#b5603a");
  rect(g, 267, F2 - 12, 2, 10, "#f0ab82");
  [[273, 21, 7], [268, 25, 5], [279, 24, 5], [273, 30, 5]].forEach(([x, y, R]) => { disc(g, x, F2 - y, R, G[0]); disc(g, x - 1, F2 - y - 1, R - 2, G[1]); disc(g, x - 2, F2 - y - 2, Math.max(1, R - 4), G[2]); });
  // ervas secando
  rect(g, 256, 66, 34, 1, WOOD[1]);
  [260, 268, 276, 284].forEach((x, i) => { for (let k = 0; k < 11; k++) { const w = Math.round(2.4 * Math.sin((k / 11) * Math.PI)); rect(g, x - w, 67 + k, w * 2 + 1, 1, i % 2 ? (k % 3 ? "#8a5fb5" : "#c9a2ea") : k % 3 ? "#3f8f4a" : "#8fd07a"); } rect(g, x - 1, 68, 3, 1, "#e6ad1c"); });
  // mesinha de cabeceira com vela e livro
  rect(g, 330, F2 - 17, 22, 3, WOOD[3]);
  rect(g, 330, F2 - 17, 22, 1, "#e2bb80");
  [332, 347].forEach((x) => rect(g, x, F2 - 14, 3, 14, WOOD[1]));
  rect(g, 334, F2 - 12, 13, 7, WOOD[2]);
  rect(g, 340, F2 - 9, 2, 1, "#fcd94a");
  rect(g, 332, F2 - 20, 9, 3, "#2f5aa0");
  rect(g, 332, F2 - 19, 9, 1, "#f5ead0");
  rect(g, 344, F2 - 24, 4, 7, "#f5ead0");
  rect(g, 345, F2 - 27, 2, 3, "#fde047");
  lights.push({ x: 346, y: F2 - 26, r: 1, glow: 22 });
  // porta da varanda
  const dx = 404;
  for (let j = 0; j < 43; j++) {
    const at = (R) => (j < 14 ? Math.round(Math.sqrt(Math.max(0, R * R - ((14 - j) * (R / 14)) ** 2))) : R);
    const w = at(14);
    rect(g, dx - w, F2 - 43 + j, w * 2 + 1, 1, WOOD[0]);
    if (j > 0) rect(g, dx - w + 1, F2 - 43 + j, w * 2 - 1, 1, WOOD[4]);
    const q = j > 3 ? at(11) : 0;
    if (q) { rect(g, dx - q, F2 - 43 + j, q * 2 + 1, 1, WOOD[0]); for (let i = -q + 1; i < q; i++) px(g, dx + i, F2 - 43 + j, j < 17 ? (i === 0 || j === 11 ? WOOD[1] : j > 13 ? "#6cc070" : "#a9ddfa") : (i + 30) % 5 === 0 ? WOOD[1] : i < 0 ? WOOD[3] : WOOD[2]); }
  }
  disc(g, dx - 6, F2 - 15, 1, "#fcd94a");
  // escada até a claraboia no teto (leva para o topo da copa)
  ladder(g, 358, 375, 42, F2);
  disc(g, 366, 38, 13, WOOD[0]);
  disc(g, 366, 38, 12, WOOD[4]);
  disc(g, 366, 38, 10, WOOD[1]);
  disc(g, 366, 38, 9, "#8fd0f5");
  disc(g, 363, 35, 4, "#d6f0ff");
  rect(g, 357, 38, 19, 1, WOOD[2]);
  rect(g, 366, 29, 1, 19, WOOD[2]);
  // moldura da janela redonda (o céu dela muda de dia/noite)
  const win = { x: 314, y: F2 - 50, r: 14 };
  disc(g, win.x, win.y, win.r + 5, WOOD[0]);
  disc(g, win.x, win.y, win.r + 4, WOOD[4]);
  disc(g, win.x, win.y, win.r + 2, WOOD[1]);
  rect(g, win.x - 17, win.y + 17, 35, 4, WOOD[3]);
  rect(g, win.x - 17, win.y + 17, 35, 1, "#e2bb80");
  chandelier(g, 262, 22, 44, 16, lights);
  return { c, lights, win };
}
