/* =========================================================
   LOJINHA DO SEU BARTOLOMEU (por dentro)
   A couraria do José, com as mesmas peças, fica em leatherShop.js
   Fundo (`buildShop`) e balcões que passam na
   frente do vendedor (`...Front`). O vendedor fica em x = 260.
========================================================= */
import { softCanvas } from "./artCache.js";
import { barrel, beam, greens, post, vine, wall } from "./entrances.js";
import { CUT, WOOD } from "./mineEntrance.js";
import { FLOOR1, IN_W, PAL, VH, BOT, disc, px, rect, rng } from "./pixelWorld.js";
import { hash } from "./villageTree.js";

const VB = VH + BOT;
const F = FLOOR1;
const A = 22; // parede esquerda e direita
const B = IN_W - 22;
export const mk = () => {
  return softCanvas(IN_W, VB);
};
// tábuas deitadas com veios e nós
export function planks(g, x0, y0, x1, y1, tones, size, seed) {
  for (let y = y0; y < y1; y++) {
    const row = Math.floor((y - y0) / size);
    const j = (y - y0) % size;
    for (let x = x0; x < x1; x++) {
      const board = Math.floor((x + hash(row, 0, seed) * 60) / 58);
      const base = 2 + (hash(row, board, seed) < 0.35 ? -1 : hash(row, board, seed) > 0.8 ? 1 : 0);
      const grain = hash(x >> 3, y, seed + 1);
      let k = base + (grain < 0.16 ? -1 : grain > 0.9 ? 1 : 0);
      if (j === 0) k = base + 1;
      if (j === size - 1 || Math.floor((x + 1 + hash(row, 0, seed) * 60) / 58) !== board) k = 0;
      px(g, x, y, tones[Math.max(0, Math.min(4, k))]);
    }
    if (j === size >> 1 && hash(row, 5, seed) < 0.7) {
      const x = Math.round(x0 + hash(row, 6, seed) * (x1 - x0 - 8)) + 3;
      rect(g, x, y - 1, 4, 3, tones[1]);
      rect(g, x + 1, y, 2, 1, tones[0]);
    }
  }
}
// brilho em degraus (sem borrão)
export function glow(g, x, y, R, col, a) {
  g.save();
  g.globalCompositeOperation = "lighter";
  g.fillStyle = `rgba(${col}, ${a})`;
  for (let k = 4; k >= 1; k--) {
    g.beginPath();
    g.arc(x, y, (R * k) / 4, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}
export function floor(g, tones, seed, W = IN_W) {
  planks(g, 0, F, W, F + 30, tones, 10, seed);
  rect(g, 0, F, W, 2, tones[4]);
  rect(g, 0, F + 2, W, 1, tones[0]);
  // alicerce de pedra embaixo do assoalho
  wall(g, -2, W + 2, VB, () => VB - F - 30, rng(seed));
  g.fillStyle = "rgba(18, 10, 22, 0.45)";
  g.fillRect(0, F + 30, W, VB);
  rect(g, 0, F + 30, W, 3, tones[0]);
}
export function exitDoor(g, x = 50) {
  for (let j = 0; j < 58; j++) {
    const R = 22;
    const w = j < R ? Math.round(Math.sqrt(R * R - (R - j) ** 2)) : R;
    for (let i = -w; i <= w; i++) {
      const id = j < R ? Math.floor((Math.atan2(R - j, i) / Math.PI) * 9) : 20 + Math.floor((j - R) / 7) + (i < 0 ? 0 : 6);
      const C = CUT[id % 3];
      const rim = i === -w || i === w || j === 0;
      px(g, x + i, F - 58 + j, rim ? "#22252d" : (j < R ? i * 3 + j : j - R) % 7 === 0 ? "#3f3a35" : i < 0 ? C[3] : C[2]);
    }
  }
  for (let j = 0; j < 51; j++) {
    const R = 15;
    const w = j < R ? Math.round(Math.sqrt(R * R - (R - j) ** 2)) : R;
    rect(g, x - w, F - 51 + j, w * 2 + 1, 1, WOOD[0]);
    if (j > 1) for (let i = -w + 2; i <= w - 2; i++) px(g, x + i, F - 51 + j, (i + 60) % 6 === 0 ? WOOD[1] : i > 5 ? WOOD[2] : (i + 60) % 6 === 1 ? WOOD[4] : WOOD[3]);
  }
  [F - 36, F - 13].forEach((y) => {
    rect(g, x - 13, y, 27, 3, "#374151");
    rect(g, x - 13, y, 27, 1, "#6b7280");
  });
  disc(g, x + 8, F - 24, 2, "#facc15");
  rect(g, x - 20, F, 41, 2, CUT[1][3]);
}
// janela redonda com o campo lá fora
export function porthole(g, x, y, R, P, lights) {
  disc(g, x, y, R + 5, WOOD[0]);
  disc(g, x, y, R + 4, WOOD[4]);
  disc(g, x, y, R + 2, WOOD[1]);
  for (let j = -R; j <= R; j++) {
    const w = Math.round(Math.sqrt(R * R - j * j));
    for (let i = -w; i <= w; i++) {
      const hill = 3 + Math.round(Math.sin((x + i) * 0.22) * 3);
      px(g, x + i, y + j, j > hill + 5 ? greens(P)[0] : j > hill ? greens(P)[1] : j < -R * 0.4 ? "#7cc8f5" : "#a9ddfa");
    }
  }
  rect(g, x - 6, y - 7, 8, 2, "#ffffff");
  rect(g, x - 4, y - 9, 5, 2, "#ffffff");
  rect(g, x - R, y - 1, R * 2 + 1, 2, WOOD[2]);
  rect(g, x - 1, y - R, 2, R * 2 + 1, WOOD[2]);
  lights.push({ x, y, r: 1, glow: 10 });
}
function chandelier(g, x, y, lights) {
  rect(g, x, 46, 1, y - 46, "#1f2329");
  rect(g, x - 17, y, 35, 3, WOOD[2]);
  rect(g, x - 17, y, 35, 1, WOOD[4]);
  rect(g, x - 17, y + 3, 35, 1, WOOD[0]);
  for (let k = 0; k < 14; k++) [-1, 1].forEach((s) => px(g, x + s * (2 + k), y - 14 + k, "#4b5563"));
  [-14, 0, 14].forEach((d) => {
    rect(g, x + d - 1, y - 6, 3, 6, "#f5ead0");
    px(g, x + d - 1, y - 6, "#ffffff");
    rect(g, x + d, y - 9, 1, 3, "#fde047");
    px(g, x + d, y - 8, "#fb923c");
    lights.push({ x: x + d, y: y - 8, r: 1, glow: 34 });
  });
}

/* ---------- mercadorias ---------- */
const GOODS = [
  // pote de geleia
  (g, x, y, q) => {
    const c = [["#9f1239", "#e11d48", "#fda4af"], ["#a16207", "#eab308", "#fef08a"], ["#15803d", "#4ade80", "#dcfce7"], ["#6b21a8", "#a855f7", "#e9d5ff"]][q % 4];
    rect(g, x, y - 11, 10, 11, c[0]);
    rect(g, x + 1, y - 10, 8, 9, c[1]);
    rect(g, x + 2, y - 9, 1, 6, c[2]);
    rect(g, x + 3, y - 7, 5, 4, "#fff7e0");
    rect(g, x + 5, y - 6, 1, 2, c[0]);
    rect(g, x, y - 14, 10, 3, "#e9d7b5");
    rect(g, x, y - 12, 10, 1, "#c2a070");
  },
  // saco de sementes
  (g, x, y, q) => {
    rect(g, x, y - 10, 12, 10, "#8f7146");
    rect(g, x + 1, y - 10, 9, 9, "#d9c39a");
    rect(g, x + 1, y - 10, 3, 8, "#efdfbd");
    rect(g, x + 2, y - 12, 8, 2, "#a8514a");
    rect(g, x + 3, y - 15, 6, 3, "#d9c39a");
    disc(g, x + 6, y - 5, 2, ["#f97316", "#dc2626", "#eab308", "#16a34a"][q % 4]);
    px(g, x + 6, y - 8, "#15803d");
  },
  // garrafa de poção
  (g, x, y, q) => {
    const c = [["#1d4ed8", "#60a5fa"], ["#047857", "#34d399"], ["#be185d", "#f472b6"]][q % 3];
    disc(g, x + 5, y - 5, 5, "#1f2937");
    disc(g, x + 5, y - 5, 4, c[0]);
    rect(g, x + 2, y - 5, 6, 3, c[1]);
    px(g, x + 3, y - 7, "#ffffff");
    rect(g, x + 4, y - 14, 3, 5, "#cfe3ea");
    rect(g, x + 4, y - 16, 3, 2, "#8a5a2e");
  },
  // queijo
  (g, x, y) => {
    rect(g, x, y - 8, 14, 8, "#b45309");
    rect(g, x + 1, y - 7, 12, 6, "#facc15");
    rect(g, x + 1, y - 7, 12, 1, "#fef08a");
    [[3, 4], [8, 3], [10, 5]].forEach(([a, b]) => rect(g, x + a, y - b, 2, 1, "#ca8a04"));
  },
  // caixote de verduras
  (g, x, y, q) => {
    const c = [["#ea580c", "#fb923c"], ["#b91c1c", "#f87171"], ["#4d7c0f", "#a3e635"]][q % 3];
    for (let k = 0; k < 4; k++) {
      disc(g, x + 2 + k * 3, y - 8, 2, c[0]);
      px(g, x + 1 + k * 3, y - 9, c[1]);
      px(g, x + 2 + k * 3, y - 11, "#16a34a");
    }
    rect(g, x, y - 7, 14, 7, WOOD[1]);
    rect(g, x, y - 7, 14, 3, WOOD[3]);
    rect(g, x, y - 3, 14, 2, WOOD[2]);
  },
  // livros
  (g, x, y, q) => [[0, 12, "#b43a20"], [3, 10, "#2f59b0"], [6, 13, "#1f7a4d"], [9, 11, "#a16207"]].forEach(([a, h, c], i) => {
    rect(g, x + a, y - h, 3, h, c);
    rect(g, x + a, y - h + 2 + ((q + i) % 3), 3, 1, "#f5e6c8");
    rect(g, x + a, y - h, 1, h, "rgba(255,255,255,0.18)");
  }),
  // pão na cesta
  (g, x, y) => {
    [0, 4, 8].forEach((k) => {
      rect(g, x + k, y - 13 + (k % 3), 4, 9, "#c27a35");
      rect(g, x + k + 1, y - 13 + (k % 3), 1, 6, "#efb56c");
    });
    for (let j = 0; j < 7; j++) for (let i = 0; i < 13; i++) px(g, x + i, y - 7 + j, (Math.floor(i / 2) + j) % 2 ? "#a8743e" : "#d1a262");
  }
];
export function shelf(g, x0, x1, y, seed, only) {
  rect(g, x0, y, x1 - x0, 4, WOOD[2]);
  rect(g, x0, y, x1 - x0, 1, WOOD[4]);
  rect(g, x0, y + 3, x1 - x0, 1, WOOD[0]);
  g.fillStyle = "rgba(30, 14, 6, 0.3)";
  g.fillRect(x0 + 2, y + 4, x1 - x0 - 2, 3);
  for (let x = x0 + 8; x < x1; x += 46) for (let k = 0; k < 6; k++) rect(g, x, y + 4 + k, 6 - k, 1, WOOD[1]);
  for (let x = x0 + 4, i = 0; x < x1 - 13; x += 16, i++) {
    const list = only || [0, 1, 2, 3, 4, 5, 6];
    GOODS[list[Math.floor(hash(i, 1, seed) * list.length)]](g, x, y, Math.floor(hash(i, 2, seed) * 12));
  }
}

/* ---------------- lojinha ---------------- */
export function buildShop(season) {
  const P = PAL[season];
  const { c, g } = mk();
  const r = rng(909);
  const lights = [];
  rect(g, 0, 0, IN_W, VB, "#2a180d");
  // parede de tábuas claras e rodapé almofadado
  planks(g, A, 40, B, F, ["#7a4a25", "#a56f3e", "#c08a52", "#cf9c63", "#e0b57c"], 12, 5);
  for (let x = A; x < B; x += 24) {
    const cut = (w) => Math.max(0, Math.min(w, B - x - 2)); // o último painel acaba na parede
    rect(g, x, F - 34, Math.min(24, B - x), 34, "#5f3719");
    rect(g, x + 2, F - 30, cut(20), 26, "#7d4c26");
    rect(g, x + 4, F - 28, cut(16), 22, "#925c31");
    rect(g, x + 4, F - 28, cut(16), 1, "#4a2a12");
    rect(g, x + 4, F - 7, cut(16), 1, "#bd8350");
  }
  rect(g, A, F - 38, B - A, 4, WOOD[3]);
  rect(g, A, F - 38, B - A, 1, WOOD[4]);
  rect(g, A, F - 34, B - A, 1, WOOD[0]);
  // cantos do teto arredondados como o telhado de palha
  for (let y = 40; y < 78; y++) {
    const d = Math.round(((78 - y) / 38) ** 2 * 60);
    rect(g, A, y, d, 1, "#2a180d");
    rect(g, B - d, y, d, 1, "#2a180d");
    [A + d, B - d - 4].forEach((x) => {
      rect(g, x, y, 4, 1, WOOD[2]);
      px(g, x, y, WOOD[0]);
      px(g, x + 1, y, WOOD[4]);
    });
  }
  porthole(g, 110, 118, 17, P, lights);
  // cortina cor-de-rosa
  [-1, 1].forEach((s) => {
    for (let k = 0; k < 42; k++) {
      const w = 9 - Math.round(Math.sin((k / 42) * Math.PI) * 4);
      for (let i = 0; i < w; i++) px(g, 110 + s * (25 - i), 94 + k, i === w - 1 ? "#9d2c5e" : i % 3 === 0 ? "#f9a8c9" : "#e76a9d");
    }
  });
  rect(g, 82, 92, 57, 3, WOOD[1]);
  rect(g, 82, 92, 57, 1, WOOD[4]);
  // estante grande, toldo listrado e placa do porquinho
  rect(g, 190, 78, 218, F - 78 - 34, "#6a3f1f");
  for (let x = 196; x < 404; x += 13) rect(g, x, 78, 1, F - 112, "#59341a");
  g.fillStyle = "rgba(30, 12, 4, 0.28)";
  g.fillRect(190, 78, 218, 14);
  [112, 142, 172].forEach((y, i) => shelf(g, 194, 404, y, 40 + i * 7));
  [188, 404].forEach((x) => post(g, x, F, 6, F - 76));
  for (let x = 184; x < 414; x++) {
    const pink = Math.floor((x - 184) / 10) % 2 === 0;
    const e = (x - 184) % 10;
    const h = 15 + (e > 0 && e < 9 ? 2 : 0) + (e > 2 && e < 7 ? 1 : 0);
    rect(g, x, 68, 1, h, pink ? "#ec5f97" : "#fff3f7");
    rect(g, x, 68, 1, 3, pink ? "#f9a8c9" : "#ffffff");
    rect(g, x, 68 + h - 2, 1, 2, pink ? "#b83a70" : "#f3c4d6");
  }
  beam(g, 180, 63, 238, 6);
  // placa
  rect(g, 277, 46, 44, 24, WOOD[0]);
  rect(g, 278, 47, 42, 22, WOOD[3]);
  rect(g, 278, 47, 42, 1, WOOD[4]);
  disc(g, 291, 58, 7, "#f9a8b8");
  rect(g, 285, 50, 3, 3, "#ec7f97");
  rect(g, 294, 50, 3, 3, "#ec7f97");
  rect(g, 288, 58, 7, 4, "#ec7f97");
  px(g, 290, 60, "#8f2f49");
  px(g, 293, 60, "#8f2f49");
  px(g, 287, 56, "#1f1410");
  px(g, 295, 56, "#1f1410");
  disc(g, 309, 58, 6, "#a16207");
  disc(g, 309, 58, 5, "#facc15");
  rect(g, 308, 55, 2, 6, "#ca8a04");
  // ervas, alho e linguiça pendurados na viga
  beam(g, 66, 78, 116, 5);
  [[146, 0], [158, 1], [170, 2]].forEach(([x, k]) => {
    rect(g, x, 83, 1, 5, "#6b4a2b");
    if (k === 0) for (let i = 0; i < 14; i++) rect(g, x - Math.round(3 * Math.sin((i / 14) * Math.PI)), 88 + i, 1 + Math.round(6 * Math.sin((i / 14) * Math.PI)), 1, i % 3 ? "#3f8f4a" : "#6cc070");
    if (k === 1) for (let i = 0; i < 4; i++) [-2, 2].forEach((d) => { disc(g, x + d, 90 + i * 5, 2, "#e9dfd0"); px(g, x + d, 89 + i * 5, "#ffffff"); });
    if (k === 2) for (let i = 0; i < 4; i++) { rect(g, x - 2, 88 + i * 5, 5, 4, "#a33d2c"); rect(g, x - 2, 88 + i * 5, 2, 3, "#d9694f"); }
  });
  vine(g, 72, 82, 26, P, 3);
  vine(g, 176, 82, 18, P, 8);
  exitDoor(g);
  floor(g, ["#4a2a14", "#70431f", "#8a5630", "#a06a3e", "#c58f58"], 13);
  // tapete
  rect(g, 86, F - 1, 84, 3, "#9d2c5e");
  rect(g, 86, F - 1, 84, 1, "#f08ab4");
  for (let x = 90; x < 168; x += 8) rect(g, x, F, 4, 1, "#fde68a");
  // chão: barril de maçãs, abóbora e sacos
  barrel(g, 84, F);
  for (let k = 0; k < 3; k++) { disc(g, 86 + k * 2, F - 14 - (k % 2) * 2, 2, "#c81e2b"); px(g, 85 + k * 2, F - 15 - (k % 2) * 2, "#fca5a5"); }
  [[340, 0], [364, 2], [388, 1]].forEach(([x, q]) => {
    rect(g, x - 1, F - 17, 22, 17, WOOD[0]);
    rect(g, x, F - 16, 20, 4, WOOD[3]);
    rect(g, x, F - 11, 20, 4, WOOD[3]);
    rect(g, x, F - 6, 20, 5, WOOD[2]);
    const C = [["#c2410c", "#fb923c"], ["#4d7c0f", "#a3e635"], ["#a16207", "#fde047"]][q];
    for (let k = 0; k < 5; k++) { disc(g, x + 2 + k * 4, F - 18, 2, C[0]); px(g, x + 1 + k * 4, F - 19, C[1]); }
  });
  chandelier(g, 146, 64, lights);
  void r;
  return { c, lights };
}
export function buildShopFront() {
  const { c, g } = mk();
  const x = 176;
  rect(g, x - 1, F - 29, 152, 29, WOOD[0]);
  for (let k = 0; k < 6; k++) {
    const a = x + 1 + k * 25;
    rect(g, a, F - 27, 24, 26, WOOD[2]);
    rect(g, a + 3, F - 24, 18, 20, WOOD[1]);
    rect(g, a + 4, F - 23, 16, 18, WOOD[3]);
    rect(g, a + 4, F - 23, 16, 1, WOOD[0]);
    rect(g, a + 4, F - 6, 16, 1, WOOD[4]);
    disc(g, a + 12, F - 14, 3, k % 2 ? "#e76a9d" : "#facc15");
    disc(g, a + 12, F - 14, 1, k % 2 ? "#ffd3e3" : "#a16207");
  }
  rect(g, x - 5, F - 33, 160, 5, WOOD[3]);
  rect(g, x - 5, F - 33, 160, 1, "#e2bb80");
  rect(g, x - 5, F - 29, 160, 1, WOOD[0]);
  // toalha listrada caindo na frente
  for (let i = 0; i < 40; i++) {
    const pink = Math.floor(i / 5) % 2 === 0;
    const h = 11 + (i % 5 === 2 ? 2 : i % 5 === 0 ? 0 : 1);
    rect(g, x + 64 + i, F - 33, 1, h, pink ? "#ec5f97" : "#fff3f7");
    px(g, x + 64 + i, F - 33 + h, pink ? "#b83a70" : "#e7b3c8");
  }
  const T = F - 33;
  // cofrinho de porco
  disc(g, x + 10, T - 6, 6, "#c75f7c");
  disc(g, x + 10, T - 6, 5, "#f39ab0");
  rect(g, x + 14, T - 7, 4, 4, "#e47d97");
  px(g, x + 15, T - 5, "#7f2740");
  px(g, x + 12, T - 8, "#1f1410");
  rect(g, x + 8, T - 12, 4, 1, "#7f2740");
  rect(g, x + 6, T - 1, 2, 1, "#c75f7c");
  rect(g, x + 13, T - 1, 2, 1, "#c75f7c");
  // pilhas de moedas
  [[26, 4], [33, 6], [40, 3]].forEach(([a, n]) => { for (let k = 0; k < n; k++) { rect(g, x + a, T - 2 - k * 2, 6, 2, "#ca8a04"); rect(g, x + a, T - 2 - k * 2, 6, 1, "#fde047"); } });
  // balança de latão
  rect(g, x + 116, T - 3, 16, 3, "#92660a");
  rect(g, x + 123, T - 20, 2, 18, "#d4a017");
  rect(g, x + 111, T - 20, 26, 2, "#facc15");
  [111, 133].forEach((a, i) => {
    rect(g, x + a + 1, T - 18, 1, 6 + i * 2, "#92660a");
    rect(g, x + a - 3, T - 12 + i * 2, 9, 2, "#facc15");
  });
  disc(g, x + 112, T - 14, 2, "#c81e2b");
  // campainha
  disc(g, x + 145, T - 3, 4, "#92660a");
  disc(g, x + 145, T - 3, 3, "#fde047");
  rect(g, x + 140, T - 2, 11, 2, WOOD[1]);
  px(g, x + 145, T - 8, "#92660a");
  return c;
}
