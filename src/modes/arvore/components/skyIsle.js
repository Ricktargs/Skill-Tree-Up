/* =========================================================
   ILHA VOADORA: três ilhas ligadas por pontes de corda, com a
   rocha pontuda por baixo, balão, cristais e uma cachoeira que
   cai no céu. Também as ilhas do fundo e a base da vila.
========================================================= */
import { softCanvas } from "./artCache.js";
import { boulder, post } from "./entrances.js";
import { drawGround } from "./ground.js";
import { STONE, WOOD } from "./mineEntrance.js";
import { GROUND, disc, px, rect, rng } from "./pixelWorld.js";
import { hash } from "./villageTree.js";
import { treeSpriteFor } from "./trees.js";
import { drawVillageTree } from "./villageTree.js";

const VB = 632; // OUT_VB (fixo aqui: pixelWorld.js também importa este arquivo)
const smooth = (x, s) => {
  const i = Math.floor(x);
  const u = (x - i) ** 2 * (3 - 2 * (x - i));
  return hash(i, 0, s) * (1 - u) + hash(i + 1, 0, s) * u;
};
/** Até onde desce a rocha da ilha [a, b] em x: fina nas pontas, funda no meio e cheia de bicos. */
export function isleBottom([a, b], x) {
  const e = Math.min(x - a, b - x);
  if (e < 0) return GROUND;
  const k = Math.min(1, e / ((b - a) / 2)) ** 0.5;
  const spike = 1 - Math.abs(((x + smooth(x / 70, 3) * 40) % 74) / 37 - 1);
  return Math.round(GROUND + 5 + Math.min(VB - GROUND - 8, Math.min(410, 200 + (b - a) * 0.2) * k * (0.72 + smooth(x / 46, 4) * 0.14 + spike * 0.2)));
}
/** Chão de uma ilha, com a sombra de baixo, cipós e raízes no ar. */
export function drawIsle(g, isle, P, seed) {
  const [a, b] = isle;
  const bottom = (x) => isleBottom(isle, x);
  drawGround(g, a, b, P, GROUND, bottom, seed);
  for (let x = a; x < b; x++) {
    const y = bottom(x);
    if (y - GROUND < 8) continue;
    const thick = 7 + smooth(x / 9, 5) * 9;
    for (let k = 1; k < thick && y - k > GROUND + 9; k++) if (k < 3 || (x + k) % 2 === 0 || k < thick * 0.6) px(g, x, y - k, k < 2 ? "#1d1410" : hash(x >> 2, (y - k) >> 1, 6) < 0.3 ? "#4a3a34" : "#352823");
  }
  for (let x = a + 8, i = 0; x < b - 8; x += 13 + hash(i, 1, seed + 7) * 34, i++) {
    const X = Math.round(x);
    const y = bottom(X);
    const len = 8 + hash(i, 2, seed + 7) * 34;
    const vine = i % 3;
    for (let k = -3; k < len; k++) {
      const vx = X + Math.round(Math.sin(k * 0.22 + i) * 1.6);
      px(g, vx, y + k, vine ? P.leaf[k % 5 ? 0 : 1] : "#6b4423");
      if (vine && k % 4 === 1) rect(g, vx + (k % 8 === 1 ? 1 : -2), y + k, 2, 2, P.leaf[k % 8 === 1 ? 2 : 1]);
    }
  }
  // grama escorrendo nas duas pontas
  [[a, 1], [b - 1, -1]].forEach(([x0, d]) => { for (let q = 0; q < 26; q++) for (let k = 0; k < 14 - q * 0.45 + hash(q, d, 8) * 6; k++) px(g, x0 + d * q, GROUND + 2 + k, (P.snow ? ["#cfdfe9", "#a9c1d1"] : [P.grass[0], P.grass[1]])[hash(q >> 1, k, 9) < 0.5 ? 0 : 1]); });
}
/** Ponte de corda entre duas ilhas (o piso fica na altura do chão). */
export function ropeBridge(g, x0, x1) {
  const w = x1 - x0;
  const sag = (x, h) => Math.round(GROUND - h + Math.sin(((x - x0) / w) * Math.PI) * 7);
  [x0 - 7, x1 + 1].forEach((x) => { post(g, x, GROUND + 3, 7, 34); rect(g, x - 1, GROUND - 32, 9, 3, WOOD[4]); });
  for (let x = x0; x < x1; x++) {
    [27, 14].forEach((h) => { px(g, x, sag(x, h), x % 4 < 2 ? "#e2c994" : "#b8965a"); px(g, x, sag(x, h) + 1, "#7d5f34"); });
    if ((x - x0) % 13 === 6) for (let y = sag(x, 27) + 2; y < GROUND; y++) px(g, x, y, y % 3 ? "#b8965a" : "#7d5f34");
    const seam = (x - x0) % 7 === 0;
    ["#e2bb80", WOOD[3], WOOD[2], WOOD[0]].forEach((c, q) => (!seam || q === 3) && px(g, x, GROUND + q, c));
    px(g, x, GROUND + 4, x % 4 < 2 ? "#b8965a" : "#7d5f34");
  }
}
/* ---------- enfeites ---------- */
function balloon(g, x) {
  const cy = GROUND - 104;
  for (let y = -36; y <= 40; y++) {
    const w = y < 8 ? Math.round(34 * Math.sqrt(1 - (y / 37) ** 2 * (y < 0 ? 1 : 0.3))) : Math.round(33 - (y - 8) * 0.82);
    for (let d = -w; d <= w; d++) {
      const a = Math.asin(Math.max(-1, Math.min(1, d / (w + 0.5))));
      const n = Math.floor((a / Math.PI + 0.5) * 7.99);
      const T = [["#9c2f28", "#d8503c", "#f58a68"], ["#c98a1a", "#f4c040", "#ffe89a"], ["#1f6f78", "#2fa0a4", "#86dcd6"]][n % 3];
      px(g, x + d, cy + y, Math.abs(d) === w ? "#2a1712" : T[d < -w * 0.35 && y < 14 ? 2 : d > w * 0.45 ? 0 : 1]);
    }
  }
  [-13, -5, 5, 13].forEach((d) => { for (let k = 0; k < 28; k++) px(g, Math.round(x + d * (0.55 + (k / 28) * 0.25)), cy + 41 + k, "#6b4a2a"); });
  for (let y = 0; y < 18; y++) for (let d = -12; d <= 12; d++) px(g, x + d, cy + 68 + y, Math.abs(d) === 12 || y === 17 ? "#2b1709" : y < 3 ? "#e2bb80" : (Math.floor((d + 12) / 3) + Math.floor(y / 3)) % 2 ? "#a8743e" : "#7d4f26");
  // cordas presas em estacas
  [-1, 1].forEach((s) => { for (let k = 0; k < 24; k++) px(g, x + s * (12 + k), cy + 74 + Math.round(k * 1.2), "#d8b884"); rect(g, x + s * 36 - 1, GROUND - 6, 3, 8, WOOD[2]); });
}
function crystals(g, x, lights) {
  const shard = (cx, y0, h, w, T) => {
    for (let y = 0; y < h; y++) {
      const m = Math.round(w * Math.min(1, (y + 1) / (h * 0.3), (h - y) / (h * 0.35)));
      for (let d = -m; d <= m; d++) px(g, cx + d, y0 - y, Math.abs(d) === m ? T[0] : d < -m * 0.2 ? T[3] : d < m * 0.4 ? T[2] : T[1]);
    }
  };
  const V = ["#3b2a86", "#5b4bc8", "#8f86f0", "#d6d2ff"];
  const C = ["#125a78", "#1f8fb0", "#58cfe4", "#d2fbff"];
  // círculo de pedras em volta
  [[-40, 13, 26, 0], [40, 13, 30, 2], [-24, 10, 14, 1], [25, 10, 13, 3]].forEach(([d, w, h, pal]) => {
    for (let y = 0; y < h; y++) for (let k = -w / 2; k <= w / 2; k++) px(g, Math.round(x + d + k), GROUND - y, Math.abs(k) >= w / 2 - 0.6 || y === h - 1 ? "#1d2a33" : STONE[pal][k < -1 ? 4 : k < 3 ? 3 : 1]);
    rect(g, Math.round(x + d) - 2, GROUND - Math.round(h * 0.6), 4, 1, "#7ff0ff");
    rect(g, Math.round(x + d), GROUND - Math.round(h * 0.6) - 2, 1, 5, "#7ff0ff");
  });
  shard(x - 10, GROUND, 26, 5, V);
  shard(x + 11, GROUND, 20, 4, V);
  shard(x, GROUND, 42, 7, C);
  shard(x, GROUND - 58, 24, 6, C); // este flutua
  [[-19, -52], [18, -62], [-13, -76], [14, -40]].forEach(([d, y], i) => shard(x + d, GROUND + y, 7, 2, i % 2 ? V : C));
  lights.push({ x, y: GROUND - 68, r: 2, glow: 50 }, { x, y: GROUND - 22, r: 2, glow: 36 });
}
// a gruta na parede da última ilha, de onde sai a cachoeira
const CAVE = { back: 62, get y() { return GROUND + 58; }, rx: 25, ry: 18, fall: 11 };
const caveX = (isles) => isles[isles.length - 1][1] - CAVE.back;
function cave(g, isle, P) {
  const cx = isle[1] - CAVE.back;
  const { y: cy, rx, ry } = CAVE;
  // terra molhada em volta e dos dois lados da queda
  for (let y = -ry - 9; y < 70; y++) for (let x = -rx - 11; x <= rx + 11; x++) {
    const near = y < 6 ? (x / (rx + 10)) ** 2 + (y / (ry + 9)) ** 2 : Math.abs(x) / (CAVE.fall + 9 + smooth(y / 7, 12) * 6);
    if (near > 1 || cy + y > isleBottom(isle, cx + x) - 2) continue;
    if ((x + y) % 2 === 0 || near < 0.72) px(g, cx + x, cy + y, hash((cx + x) >> 1, y >> 1, 13) < 0.3 ? "#3d2a20" : "#33231b");
  }
  // o vão: escurece para dentro, com um riacho no fundo
  for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
    const d = (x / rx) ** 2 + (y / ry) ** 2 + (smooth((x + 60) / 6, y > 0 ? 14 : 15) - 0.5) * 0.22;
    if (d > 1) continue;
    let c = d > 0.8 ? "#2a1e1c" : d > 0.52 ? "#1b1417" : "#0e0b10";
    if (y > 5) c = y === 6 ? "#a9e3f2" : y < 10 ? "#2f8fbd" : hash((x + 60) >> 2, y, 16) < 0.2 ? "#a9e3f2" : "#4fb2d6";
    px(g, cx + x, cy + y, c);
  }
  // pedras da borda (embaixo elas abrem espaço para a água)
  for (let i = 0; i < 17; i++) {
    const an = (i / 17) * Math.PI * 2 + 0.2;
    const x = Math.cos(an) * (rx + 2);
    const y = Math.sin(an) * (ry + 2);
    if (y > 6 && Math.abs(x) < CAVE.fall + 7) continue;
    const w = 10 + Math.round(hash(i, 4, 17) * 6);
    const h = 8 + Math.round(hash(i, 5, 17) * 4);
    boulder(g, Math.round(cx + x - w / 2), Math.round(cy + y - h / 2), w, h, i % 3);
  }
  // musgo e cipós pendurados na boca
  for (let i = 0; i < 9; i++) {
    const x = cx - rx + 3 + i * 6;
    const top = cy - Math.round(ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2))) - 5;
    rect(g, x - 2, top, 6, 2, P.leaf[1]);
    rect(g, x - 1, top - 1, 4, 1, P.leaf[2]);
    if (i % 2) for (let k = 0; k < 5 + hash(i, 6, 17) * 9; k++) px(g, x + (k % 5 > 2 ? 1 : 0), top + 2 + k, P.leaf[k % 4 ? 0 : 2]);
  }
}
/** Enfeites da ilha (depois do chão). isles = SCENES.ilha.islands. */
export function drawIsleDecor(g, isles, lights, P) {
  for (let i = 1; i < isles.length; i++) ropeBridge(g, isles[i - 1][1] - 4, isles[i][0] + 4);
  balloon(g, 3880);
  crystals(g, 4082, lights);
  cave(g, isles[isles.length - 1], P);
}
/** A cachoeira que sai da gruta, mexendo. */
export function drawFalls(g, ox, isles, t) {
  const cx = caveX(isles) + ox;
  if (cx < -50 || cx > g.canvas.width + 50) return;
  const y0 = CAVE.y + 9;
  for (let d = -CAVE.fall; d <= CAVE.fall; d++) {
    const edge = Math.abs(d) > CAVE.fall - 2;
    // a água faz uma curva ao passar pela borda e cai
    for (let y = y0 + Math.round((d / CAVE.fall) ** 2 * 3); y < VB; y += 3) {
      const v = hash((d + 40) >> 1, Math.floor((y - t * 130) / 5), 11);
      const lip = y < y0 + 7;
      rect(g, cx + d + Math.round((d / CAVE.fall) * Math.min(3, (y - y0) * 0.02) + Math.sin(y * 0.05 + d) * 0.5), y, 1, 3, v > 0.74 || (lip && v > 0.5) ? "#ffffff" : edge ? "#8fd3ea" : v > 0.4 ? "#a9e3f2" : "#5cbcdc");
    }
  }
  for (let i = 0; i < 12; i++) {
    const k = (t * 0.7 + i / 12) % 1;
    px(g, Math.round(cx + Math.sin(i * 2.4) * (9 + k * 14)), Math.round(y0 + 6 + i * 16 + k * 26), "#dff6fb");
  }
}

/* ---------- ilhas do fundo ---------- */
/** Ilha ao longe com as árvores do jogo. `air` = [cor, força] da distância; `tree` põe a árvore da vila em cima. */
export function farIsle(g, x, y, w, { P, season, air, seed, stage = 1, village = false }) {
  const up = village ? 480 : 130;
  const h = up + Math.round(w * 0.62) + 40;
  const { c, g: q } = softCanvas(w + 90, h);
  const cx = Math.round(w / 2) + 45;
  const half = w / 2;
  const R = ["#4a3a34", "#65503f", "#80664c", "#9d8060"];
  if (village) {
    q.save();
    q.translate(0, up - 196);
    drawVillageTree(q, cx, P);
    q.restore();
  }
  const trees = Math.max(2, Math.round(w / (stage === 1 ? 26 : 44)));
  const TYPES = ["mangueira", "pinheiro-bravo", "macieira", "jabuticabeira", "ipe", "pinheiro-bravo"];
  for (let i = 0; i < trees; i++) {
    const img = treeSpriteFor(TYPES[(i * 5 + seed) % 6], stage, season);
    const tx = cx - half * 0.8 + (i / Math.max(1, trees - 1)) * half * 1.6;
    q.drawImage(img, Math.round(tx - img.width / 2), up + 6 - img.height + (i % 2));
  }
  for (let d = -half; d <= half; d++) {
    const k = Math.max(0, 1 - Math.abs(d / half));
    const spike = 1 - Math.abs(((d + seed * 13 + 900) % 26) / 13 - 1);
    const deep = Math.round(w * (village ? 0.36 : 0.5) * k ** 0.62 * (0.68 + smooth((d + seed * 50) / 15, seed) * 0.2 + spike * 0.22)) + 4;
    for (let j = 0; j < deep; j++) {
      const f = hash((d + j * 0.4) >> 3, j >> 3, seed);
      const n = j < 5 ? -1 : Math.max(0, Math.min(3, Math.round(2.5 - d / half - (j / deep) * 1.6 + (f - 0.5) * 2)));
      px(q, cx + d, up + 2 + j, n < 0 ? (P.snow ? "#eaf3f8" : P.grass[j < 2 ? 2 : j < 4 ? 0 : 1]) : j > deep - 2 ? "#2c2320" : R[n]);
    }
  }
  q.globalCompositeOperation = "source-atop";
  q.globalAlpha = air[1];
  q.fillStyle = air[0];
  q.fillRect(0, 0, c.width, c.height);
  g.drawImage(c, Math.round(x - cx), Math.round(y - up - 2));
}
/** Mar de nuvens fofas lá embaixo: cada fileira tem a luz em cima e a sombra na base. */
function cloudSea(g, W, y, rows, seed, size) {
  const r = rng(seed);
  rows.forEach(([lit, body, dark], n) => {
    const base = y + n * size * 0.95;
    const puffs = [];
    for (let x = -20; x < W + 40; x += size * (0.6 + r() * 0.7)) puffs.push([Math.round(x), Math.round(base + r() * size * 0.7), Math.round(size * (0.45 + r() * 0.6))]);
    puffs.forEach(([x, cy, R]) => disc(g, x, cy, R, lit));
    puffs.forEach(([x, cy, R]) => disc(g, x + 1, cy + 3, R - 1, body));
    puffs.forEach(([x, cy, R]) => R > size * 0.7 && disc(g, x + Math.round(R * 0.4), cy + Math.round(R * 0.7), Math.round(R * 0.6), dark));
    rect(g, 0, Math.round(base + size), W, Math.max(0, VB - Math.round(base + size)), body);
  });
}
export function skyFar(g, W, P, season, villageX) {
  const r = rng(11);
  const near = (x, d) => villageX && Math.abs(x - villageX) < d;
  for (let i = 0, x = 40; x < W; i++, x += 105 + r() * 85) if (!near(x, 240)) farIsle(g, Math.round(x), Math.round(48 + r() * 92), Math.round(54 + r() * 62), { P, season, air: ["#b4d6ee", 0.5], seed: i + 2, stage: 1 });
  // mais ilhas por baixo, que aparecem nos vãos das pontes
  for (let i = 0, x = 90; x < W; i++, x += 74 + r() * 70) farIsle(g, Math.round(x), Math.round(226 + ((i * 97) % 260) + r() * 20), Math.round(50 + r() * 50), { P, season, air: ["#b4d6ee", 0.58], seed: i + 40, stage: 1 });
  // a vila: a árvore gigante numa ilha só dela
  if (villageX) farIsle(g, villageX, 142, 340, { P, season, air: ["#b4d6ee", 0.14], seed: 5, stage: 1, village: true });
  cloudSea(g, W, 540, [["#c3dcf0", "#aecde6", "#9dc0dd"], ["#dcebf7", "#c8deef", "#b5d1e8"], ["#f2f8fd", "#dfecf7", "#cbe0f0"]], 14, 21);
}
export function skyMid(g, W, P, season) {
  const r = rng(33);
  for (let i = 0, x = 90; x < W; i++, x += 330 + r() * 210) farIsle(g, Math.round(x), Math.round(122 + r() * 58), Math.round(130 + r() * 110), { P, season, air: ["#a9d0e4", 0.2], seed: i + 21, stage: 2 });
  for (let i = 0, x = 260; x < W; i++, x += 380 + r() * 260) farIsle(g, Math.round(x), Math.round(350 + r() * 110), Math.round(90 + r() * 90), { P, season, air: ["#a9d0e4", 0.3], seed: i + 61, stage: 1 });
  cloudSea(g, W, 582, [["#ffffff", "#e6f1fa", "#d3e5f3"], ["#ffffff", "#f4f9fd", "#e0edf7"]], 25, 24);
}
