/* =========================================================
   CASA DO TRACEIRO, O ALQUIMISTA (na árvore da vila, perto da taverna)
   Por fora: cabana torta de tábuas escuras com telhado de ponta caída.
   Por dentro: oca de madeira viva cheia de ervas e plantas, com o
   caldeirão no fundo e a bancadinha onde ele vende ametistas.
========================================================= */
import { beam, greens, lamp, moss, post, vine } from "./entrances.js";
import { paintCauldron } from "./mageTower.js";
import { WOOD } from "./mineEntrance.js";
import { FLOOR1, IN_W, PAL, VH, BOT, disc, px, rect, rng } from "./pixelWorld.js";
import { exitDoor, floor, glow, mk, planks, porthole } from "./shops.js";
import { hash } from "./villageTree.js";

const F = FLOOR1;
const VB = VH + BOT;
const A = 22;
const B = IN_W - 22;
export const HUT_DOOR = { x: 1048, y: 36 };
export const BREW_POT_X = 348; // o caldeirão
const GEM = ["#4a148c", "#7c2fe0", "#a968f7", "#d9b8ff", "#faf3ff"];
const LEAF = ["#1c4a2b", "#2f7a3d", "#55a84c", "#93d168"];
const HERBS = ["#c084fc", "#f472b6", "#fde047", "#e8f5d0", "#fb923c", "#7dd3fc"];

// cristal de ametista em pé, com a face da esquerda clara
function crystal(g, x, base, w, h, lean = 0) {
  for (let j = 0; j < h; j++) {
    const half = Math.min(w, Math.floor((h - j) * 0.8));
    const X = Math.round(x + lean * j);
    for (let i = -half; i <= half; i++) px(g, X + i, base - 1 - j, Math.abs(i) === half ? GEM[0] : i < 0 ? (j > h - w * 2 ? GEM[4] : GEM[3]) : i === 0 ? GEM[2] : GEM[1]);
  }
}
const crystals = (g, x, y) => {
  crystal(g, x - 5, y, 2, 8, -0.2);
  crystal(g, x + 5, y, 2, 7, 0.22);
  crystal(g, x, y, 3, 13);
};

/* ---------- ervas e plantas ---------- */
// maço de ervas secando de cabeça para baixo
function bunch(g, x, y, len, q) {
  const col = HERBS[q % HERBS.length];
  rect(g, x, y, 1, 4, "#c9a56b");
  rect(g, x - 1, y + 4, 3, 2, "#a8743e");
  for (let k = 0; k < len; k++) {
    const w = 1 + Math.round(Math.sin(((k + 2) / (len + 2)) * 2.6) * 4);
    for (let i = -w; i <= w; i++) {
      const n = hash(x + i, k, q + 3);
      if (n < 0.22) continue;
      px(g, x + i, y + 6 + k, k > len * 0.55 && n > 0.66 ? col : LEAF[(q % 2 ? 1 : 0) + (i < 0 ? 1 : 0) + (n > 0.85 ? 1 : 0)]);
    }
  }
}
// vaso de barro com planta: 0 samambaia, 1 flores, 2 cogumelos, 3 babosa, 4 frutinhas
function potted(g, x, y, q, s = 1) {
  const w = s > 1 ? 6 : 4;
  const h = s > 1 ? 9 : 6;
  const top = y - h;
  const leaf = (a, len, c0, c1) => {
    for (let k = 0; k < len; k++) {
      const X = Math.round(x + Math.cos(a) * k);
      const Y = Math.round(top - Math.sin(a) * k + (k / len) ** 2 * len * 0.35 * Math.abs(Math.cos(a)));
      rect(g, X, Y, k < len * 0.7 ? 2 : 1, 1, k % 3 ? c0 : c1);
      if (q === 0 && k % 2) px(g, X, Y - 1, c1);
    }
  };
  if (q === 0) [0.35, 0.8, 1.25, 1.7, 2.2, 2.75].forEach((a) => leaf(a, 11 * s, LEAF[1], LEAF[2]));
  if (q === 1) [0.75, 1.25, 1.75, 2.3].forEach((a, i) => {
    leaf(a, 10 * s, LEAF[1], LEAF[2]);
    const X = Math.round(x + Math.cos(a) * 10 * s);
    const Y = Math.round(top - Math.sin(a) * 10 * s + 1);
    disc(g, X, Y, s > 1 ? 2 : 1, HERBS[(i + x) % 6]);
    px(g, X, Y, "#fff7c2");
  });
  if (q === 2) [[-3, 5, 3], [2, 9, 4], [5, 3, 2]].forEach(([dx, H, R]) => {
    rect(g, x + dx * s, top - H * s, 2, H * s, "#f0e4cf");
    for (let j = 0; j < R; j++) rect(g, x + dx * s - R + (R - j - 1), top - H * s - R + j, 2 + (R - (R - j - 1)) * 2, 1, j ? "#2f9f93" : "#7ff0dc");
    px(g, x + dx * s, top - H * s - 1, "#d8fff6");
  });
  if (q === 3) [0.5, 1, 1.57, 2.1, 2.65].forEach((a) => {
    for (let k = 0; k < 9 * s; k++) rect(g, Math.round(x + Math.cos(a) * k), Math.round(top - Math.sin(a) * k), k < 5 * s ? 3 : k < 8 * s ? 2 : 1, 1, k % 4 === 2 ? "#cfeab0" : "#5b9a63");
  });
  if (q === 4) for (let k = 0; k < 24 * s; k++) {
    const a = hash(k, x, 5) * 6.283;
    const d = Math.sqrt(hash(k, x, 6)) * 6 * s;
    disc(g, Math.round(x + Math.cos(a) * d), Math.round(top - 6 * s + Math.sin(a) * d * 0.8), 1, k % 5 === 0 ? "#8b1e5b" : LEAF[k % 3]);
  }
  for (let j = 0; j < h; j++) {
    const W = Math.round(w - j * 0.25);
    for (let i = -W; i <= W; i++) px(g, x + i, top + j, j < 2 ? (i < 0 ? "#e08a5a" : "#b85f38") : i < -W * 0.3 ? "#cf7446" : i > W * 0.5 ? "#8a4022" : "#b25a33");
  }
  rect(g, x - w, top + 2, w * 2 + 1, 1, "#7a371c");
}
// pote de vidro com erva dentro e tampa de rolha
function jar(g, x, y, q) {
  const col = [["#2f7a3d", "#7cc35c"], ["#7c2fe0", "#d9b8ff"], ["#b45309", "#fbbf24"], ["#9d174d", "#f9a8d4"], ["#0f766e", "#5eead4"]][q % 5];
  rect(g, x, y - 11, 9, 11, "#6f8b8f");
  rect(g, x + 1, y - 10, 7, 9, "#c4dbd9");
  for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) if (j || hash(x + i, j, q) > 0.4) px(g, x + 1 + i, y - 7 + j, hash(x + i, y + j, q + 1) > 0.5 ? col[1] : col[0]);
  rect(g, x + 1, y - 10, 1, 8, "#ffffff");
  rect(g, x + 1, y - 13, 7, 3, "#a8743e");
  rect(g, x + 1, y - 13, 7, 1, "#d1a262");
}
function herbShelf(g, x0, x1, y, seed) {
  rect(g, x0, y, x1 - x0, 4, WOOD[2]);
  rect(g, x0, y, x1 - x0, 1, WOOD[4]);
  rect(g, x0, y + 3, x1 - x0, 1, WOOD[0]);
  g.fillStyle = "rgba(16, 10, 6, 0.35)";
  g.fillRect(x0 + 2, y + 4, x1 - x0 - 4, 3);
  for (let x = x0 + 4, i = 0; x < x1 - 11; x += 14, i++) {
    const n = hash(i, 1, seed);
    if (n < 0.62) jar(g, x, y, Math.floor(hash(i, 2, seed) * 5));
    else potted(g, x + 5, y, Math.floor(hash(i, 3, seed) * 5));
  }
}

/* ---------- por fora ---------- */
const ROOF = ["#5d6f5c", "#435242", "#2f3b30", "#1b231c"];
export function drawAlchemyHut(g, P, lights) {
  const { x: cx, y } = HUT_DOOR;
  const w = 33;
  const H = 46;
  // chaminé de cobre torta, atrás
  rect(g, cx + 21, y - 84, 5, 34, "#8a4a22");
  rect(g, cx + 21, y - 84, 2, 34, "#d98a4e");
  rect(g, cx + 24, y - 88, 5, 8, "#8a4a22");
  rect(g, cx + 24, y - 88, 2, 8, "#d98a4e");
  rect(g, cx + 22, y - 90, 9, 3, "#5c2f14");
  // parede de tábuas em pé, abrindo para cima
  for (let j = 0; j < H; j++) {
    const half = w - Math.round((j / H) * 4);
    for (let i = -half; i <= half; i++) {
      const plank = Math.floor((i + 80) / 7);
      const n = hash(plank, 1, 7);
      const grain = hash(i, (y - j) >> 2, 9) < 0.12;
      const k = (i + 80) % 7 === 0 || Math.abs(i) === half ? 0 : i > w * 0.5 ? 1 : n < 0.4 ? 1 : 2;
      px(g, cx + i, y - H + j, ["#241a18", "#46332c", "#5f463a", "#785b49"][Math.max(0, k + (grain ? -1 : 0) + ((i + 80) % 7 === 1 && k ? 1 : 0))]);
    }
  }
  beam(g, cx - 33, y - 5, 67, 5);
  // telhado de ponta caída, como um chapéu
  const R = 54;
  for (let j = 0; j < R; j++) {
    const k = j / R;
    const half = Math.round(43 * k ** 1.3) + 1;
    const bend = Math.round((1 - k) ** 3 * -17);
    for (let i = -half; i <= half; i++) {
      const row = j >> 2;
      const u = i / half;
      let q = u < -0.35 ? 0 : u < 0.35 ? 1 : 2;
      if ((i + row * 3 + 900) % 6 === 0 || j % 4 === 3) q += 1;
      px(g, cx + bend + i, y - H - R + 4 + j, Math.abs(i) === half ? ROOF[3] : ROOF[Math.min(3, q)]);
    }
  }
  rect(g, cx - 45, y - H + 4, 91, 3, ROOF[3]);
  rect(g, cx - 44, y - H + 4, 89, 1, ROOF[0]);
  const topAt = (X) => H - 3 + Math.floor((1 - Math.min(1, Math.abs(X - cx) / 43) ** 0.77) * R);
  if (P.snow) moss(g, cx - 38, cx + 38, y, topAt, P, rng(61));
  else moss(g, cx - 38, cx - 12, y, topAt, P, rng(61));
  // cristal na ponta do telhado
  crystal(g, cx - 18, y - H - R + 7, 2, 8, -0.1);
  lights.push({ x: cx - 18, y: y - H - R + 2, r: 1, glow: 16 });
  // porta redonda verde
  for (let j = 0; j < 32; j++) {
    const a = j < 10 ? Math.round(10 * Math.sqrt(1 - ((10 - j) / 10.5) ** 2)) : 10;
    rect(g, cx - a - 1, y - 32 + j, a * 2 + 3, 1, "#1b1210");
    if (j > 1) for (let i = -a + 1; i < a; i++) px(g, cx + i, y - 32 + j, (i + 20) % 5 === 0 ? "#1d4a31" : i > 4 ? "#27613f" : "#34794e");
  }
  [-22, -8].forEach((d) => rect(g, cx - 9, y + d, 12, 2, "#3a3f4b"));
  disc(g, cx + 5, y - 14, 1, "#facc15");
  // janelas com luz verde de poção e floreira
  [-26, 15].forEach((dx) => {
    rect(g, cx + dx - 1, y - 32, 13, 14, "#1b1210");
    rect(g, cx + dx, y - 31, 11, 12, "#a7f3a0");
    rect(g, cx + dx, y - 31, 11, 4, "#e3ffd9");
    rect(g, cx + dx + 5, y - 31, 1, 12, "#46332c");
    rect(g, cx + dx, y - 26, 11, 1, "#46332c");
    lights.push({ x: cx + dx, y: y - 31, w: 11, h: 12, glow: 18 });
    rect(g, cx + dx - 2, y - 17, 15, 3, WOOD[1]);
    for (let k = 0; k < 15; k += 2) {
      rect(g, cx + dx - 2 + k, y - 20 - (k % 4 ? 1 : 0), 2, 3, greens(P)[k % 3]);
      if (!P.snow && k % 4 === 0) px(g, cx + dx - 2 + k, y - 21, HERBS[(k + dx + 30) % 6]);
    }
  });
  // placa com um frasco
  rect(g, cx - 10, y - H + 5, 21, 13, "#1b1210");
  rect(g, cx - 9, y - H + 6, 19, 11, WOOD[3]);
  rect(g, cx - 9, y - H + 6, 19, 1, WOOD[4]);
  disc(g, cx, y - H + 13, 3, "#1f2937");
  disc(g, cx, y - H + 13, 2, "#a855f7");
  rect(g, cx - 1, y - H + 7, 3, 4, "#dbeafe");
  // maços de erva no beiral
  [[-39, 0], [-34, 1], [34, 3], [39, 0]].forEach(([dx, q]) => bunch(g, cx + dx, y - H + 7, 8, q));
  lamp(g, cx + 13, y - 36, lights);
  // vasos na frente
  potted(g, cx - 41, y, 0);
  vine(g, cx - 31, y - H + 8, 28, P, 3, "#c084fc");
  vine(g, cx + 31, y - H + 8, 20, P, 6, "#c084fc");
}
/** Fumacinha verde e roxa saindo da chaminé (por quadro). */
export function drawHutSmoke(g, ox, t) {
  for (let i = 0; i < 6; i++) {
    const k = (t * 0.16 + i / 6) % 1;
    const s = 3 + Math.round(k * 5);
    g.fillStyle = `rgba(${i % 2 ? "134, 239, 172" : "192, 150, 255"}, ${((1 - k) * 0.5).toFixed(2)})`;
    g.fillRect(Math.round(HUT_DOOR.x + 26 + Math.sin(k * 5 + i) * 4 + k * 8 + ox - s / 2), Math.round(HUT_DOOR.y - 92 - k * 34), s, s);
  }
}

/* ---------- por dentro ---------- */
export function buildAlchemy(season) {
  const P = PAL[season];
  const { c, g } = mk();
  const lights = [];
  rect(g, 0, 0, IN_W, VB, "#1a100b");
  // parede de madeira viva: veios em pé que ondulam, com nós
  const BARK = ["#2b1a11", "#3f281a", "#543724", "#6a4830", "#815b3d"];
  const knots = [[286, 66, 9], [142, 92, 7], [398, 118, 8]];
  for (let y = 40; y < F; y++)
    for (let x = A; x < B; x++) {
      let u = x + Math.sin(y * 0.05 + x * 0.03) * 5;
      knots.forEach(([a, b, R]) => {
        const d = Math.hypot(x - a, (y - b) * 0.6);
        if (d < R * 3) u += (x < a ? -1 : 1) * (R * 3 - d) * 0.5;
      });
      const n = Math.sin(u * 0.42) * 0.9 + Math.sin(u * 0.17 + 2) * 0.9 + (hash(x, y >> 2, 3) - 0.5) * 1.1;
      px(g, x, y, BARK[Math.max(0, Math.min(4, Math.round(1.9 + n - (y < 78 ? (78 - y) / 30 : 0))))]);
    }
  knots.forEach(([a, b, R]) => {
    disc(g, a, b, R, BARK[0]);
    disc(g, a, b, R - 2, BARK[2]);
    disc(g, a, b, R - 4, BARK[1]);
  });
  // teto em arco com raízes
  for (let y = 40; y < 86; y++) {
    const d = Math.round(((86 - y) / 46) ** 2 * 74);
    rect(g, A, y, d, 1, "#1a100b");
    rect(g, B - d, y, d, 1, "#1a100b");
    [A + d, B - d - 5].forEach((x) => {
      rect(g, x, y, 5, 1, BARK[3]);
      px(g, x + 1, y, "#a07a55");
      px(g, x, y, BARK[0]);
      px(g, x + 4, y, BARK[0]);
    });
  }
  porthole(g, 112, 122, 16, P, lights);

  // viga com maços de ervas secando
  beam(g, 78, 76, 296, 6);
  [140, 154, 168, 182, 197, 211, 226, 241, 256, 271].forEach((x, i) => bunch(g, x, 82, 11 + ((i * 5) % 7), i));
  [322, 338, 354, 368].forEach((x, i) => bunch(g, x, 82, 10 + ((i * 3) % 6), i + 2));
  vine(g, 88, 82, 14, P, 2, "#c084fc");
  vine(g, 300, 82, 34, P, 4, "#f9a8d4");
  vine(g, 308, 82, 22, P, 7);

  // estante de potes e plantas, atrás da bancada
  rect(g, 180, 110, 106, F - 110, "#2a1a11");
  [128, 152, 176].forEach((y, i) => herbShelf(g, 184, 282, y, 21 + i * 9));
  [178, 282].forEach((x) => post(g, x, F, 6, F - 106));
  beam(g, 173, 104, 118, 6);
  potted(g, 196, 104, 4);
  potted(g, 268, 104, 0);
  crystals(g, 232, 104);
  lights.push({ x: 232, y: 98, r: 1, glow: 22 });

  // receita de pergaminho, entre a janela e a estante
  rect(g, 142, 116, 24, 30, "#8a6a3a");
  rect(g, 143, 117, 22, 28, "#efdfb4");
  [121, 125, 129, 140].forEach((y, i) => rect(g, 146, y, 13 - (i % 2) * 4, 1, "#8a6a3a"));
  crystal(g, 154, 139, 2, 7);
  disc(g, 154, 117, 1, "#dc2626");
  herbShelf(g, 366, 412, 146, 77);
  // brilho do caldeirão
  g.save();
  g.beginPath();
  g.rect(A, 74, B - A, F - 74);
  g.clip();
  glow(g, BREW_POT_X, F - 38, 66, "190, 110, 255", 0.05);
  g.restore();

  exitDoor(g);
  floor(g, ["#2c1d14", "#4a3222", "#614430", "#79573e", "#9c7655"], 31);
  // tapete de musgo
  for (let x = 84; x < 168; x++) {
    const h = 2 + (hash(x, 0, 8) > 0.5 ? 1 : 0);
    rect(g, x, F - h + 1, 1, h, LEAF[1 + (x % 3 === 0 ? 1 : 0)]);
    if (x % 9 === 4) px(g, x, F - h, HERBS[x % 6]);
  }
  // plantas no chão e cogumelos que brilham
  potted(g, 88, F, 3, 2);
  potted(g, 134, F, 1, 2);
  potted(g, 398, F, 0, 2);
  potted(g, 298, F, 2, 1);
  lights.push({ x: 298, y: F - 12, r: 1, glow: 16 });
  paintCauldron(g, BREW_POT_X, BREW);
  lights.push({ x: BREW_POT_X, y: F - 36, r: 1, glow: 52 });
  // lampião pendurado na viga
  rect(g, 124, 82, 1, 8, "#1f2329");
  lamp(g, 124, 91, lights);
  lamp(g, 290, 91, lights);
  return { c, lights };
}
export const BREW = ["#7c2fe0", "#d9b8ff"]; // cor da poção e do brilho dela

/** A bancadinha, que passa na frente do Traceiro. */
export function buildAlchemyFront() {
  const { c, g } = mk();
  const x = 178;
  const w = 74;
  planks(g, x, F - 27, x + w, F, ["#241a18", "#46332c", "#5f463a", "#785b49", "#93735e"], 9, 4);
  [x - 1, x + w - 5].forEach((q) => post(g, q, F, 6, 28));
  rect(g, x - 5, F - 32, w + 10, 5, WOOD[3]);
  rect(g, x - 5, F - 32, w + 10, 1, "#e2bb80");
  rect(g, x - 5, F - 28, w + 10, 1, WOOD[0]);
  // toalhinha verde com um cristal bordado
  for (let i = 0; i < 26; i++) rect(g, x + 24 + i, F - 32, 1, 13 + (i % 4 === 1 || i % 4 === 2 ? 2 : 0), i === 0 || i === 25 ? "#1d4a31" : "#34794e");
  crystal(g, x + 37, F - 20, 2, 8);
  const T = F - 32;
  // ametistas, pilão e frasco (o meio fica livre para ver o rosto dele)
  crystals(g, x + 8, T);
  rect(g, x + 57, T - 6, 10, 6, "#8b8f9a");
  rect(g, x + 56, T - 7, 12, 2, "#c3c8d2");
  for (let k = 0; k < 7; k++) rect(g, x + 62 + (k >> 1), T - 8 - k, 2, 1, "#c99257");
  rect(g, x + 58, T - 8, 4, 1, LEAF[2]);
  return { c, g }.c;
}

/** Erva voando da mão dele até o caldeirão; `k` de 0 a 1. */
export function drawToss(g, ox, k, i) {
  if (k <= 0 || k >= 1) return;
  const from = BREW_POT_X - 28;
  const x = Math.round(from + (BREW_POT_X - 3 - from) * k + ox);
  const y = Math.round(F - 24 - Math.sin(k * Math.PI) * 26 - k * 12);
  rect(g, x - 1, y - 2, 3, 4, LEAF[2]);
  px(g, x + 1, y - 3, LEAF[3]);
  rect(g, x, y - 1, 2, 2, HERBS[i % HERBS.length]);
}
/** O susto: um "!" de pixels em cima da cabeça. `k` = segundos desde que apareceu. */
export function drawAlert(g, x, y, k) {
  const up = Math.round(Math.max(0, 1 - k * 6) * 6 - Math.max(0, Math.sin(Math.min(1, k * 4) * Math.PI)) * 4);
  const X = Math.round(x);
  const Y = Math.round(y) + up;
  rect(g, X - 4, Y - 18, 8, 19, "#24160d");
  rect(g, X - 3, Y - 17, 6, 11, "#facc15");
  rect(g, X - 3, Y - 17, 2, 11, "#fff3a3");
  rect(g, X - 2, Y - 6, 4, 1, "#24160d");
  rect(g, X - 3, Y - 4, 6, 4, "#facc15");
  rect(g, X - 3, Y - 4, 2, 4, "#fff3a3");
}

/* ---------- o que ele faz ---------- */
export const BREW_SPOT = BREW_POT_X - 34; // onde mexe a poção
export const SELL_SPOT = 216; // atrás da bancada
const BREW_TIME = 2.4;
const ALERT_TIME = 0.8;
const TOSS = 1.2;
export const newAlchemist = () => ({ mode: "brew", x: BREW_SPOT, dir: 1, moving: false, t: 0, tosses: 0 });
/** Mexe no caldeirão, toma um susto ao ver você e corre para a bancada. Devolve "toss", "alert" ou "ready" na hora em que acontece. */
export function stepAlchemist(s, dt) {
  s.t += dt;
  s.moving = false;
  if (s.mode === "brew") {
    if (s.t >= BREW_TIME) {
      s.mode = "alert";
      s.t = 0;
      s.dir = -1;
      return "alert";
    }
    if (s.t >= 0.3 + s.tosses * TOSS) {
      s.tosses++;
      return "toss";
    }
  } else if (s.mode === "alert") {
    if (s.t >= ALERT_TIME) s.mode = "run";
  } else if (s.mode === "run") {
    s.dir = -1;
    s.moving = true;
    s.x -= 105 * dt;
    if (s.x <= SELL_SPOT) {
      s.x = SELL_SPOT;
      s.mode = "sell";
      s.moving = false;
      return "ready";
    }
  }
  return null;
}
/** Quanto a última erva jogada já voou (0 a 1). */
export const tossK = (s) => (s.mode === "brew" && s.tosses ? (s.t - 0.3 - (s.tosses - 1) * TOSS - 0.15) / 0.55 : 0);
