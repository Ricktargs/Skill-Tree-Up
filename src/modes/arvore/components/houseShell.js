/* =========================================================
   A CASA ESCAVADA NA JABUTICABEIRA: paredes na madeira viva da
   própria árvore (a casca é a do jabuBark.js), galhos segurando
   o andar de cima, jabuticabas nascendo por dentro e, embaixo,
   a terra com as raízes. Os móveis ficam no houseInterior.js.
========================================================= */
import { JABU_BARK } from "./jabuBark.js";
import { WOOD } from "./mineEntrance.js";
import { FLOOR1, FLOOR2, HOUSE_W, HOUSE_R, PAL, disc, px, rect } from "./pixelWorld.js";
import { glow, planks } from "./shops.js";
import { hash } from "./villageTree.js";

const F = FLOOR1;
const F2 = FLOOR2;
const W = HOUSE_W;
const R = HOUSE_R;
const TOP = 14;
const HEART = ["#6e4029", "#8d5738", "#a56a47", "#b87c57", "#cb936c", "#dcab84"]; // madeira por dentro
const EARTH = ["#2f1c12", "#442a1a", "#5a3923", "#6e4a2e", "#83593a"];
const HOUSE_WOOD = ["#4a2416", "#74401f", "#985c30", "#bb7c45", "#dfa76a"]; // móveis, no tom da jabuticabeira
const CASK_WOOD = ["#2b150c", "#4a2816", "#6b3d20", "#8a5530", "#b27b4a"]; // barris: mais escuros que a parede

/** Pinta `fn` com outra madeira nos móveis (todos usam a paleta WOOD). */
function withWood(tones, fn) {
  const own = [...WOOD];
  tones.forEach((c, i) => (WOOD[i] = c));
  try {
    return fn();
  } finally {
    own.forEach((c, i) => (WOOD[i] = c));
  }
}
export const inHouseWood = (fn) => withWood(HOUSE_WOOD, fn);
export const inCaskWood = (fn) => withWood(CASK_WOOD, fn);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (f) => f * f * (3 - 2 * f);
const noise = (x, y, s) => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = ease(x - i);
  const v = ease(y - j);
  return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * v;
};
const darker = (hex) => `#${[1, 3, 5].map((k) => Math.round(parseInt(hex.slice(k, k + 2), 16) * 0.68).toString(16).padStart(2, "0")).join("")}`;
const leaves = (P) => [darker(P.leaf[0]), ...P.leaf];

/* ---------- peças ---------- */
// tufo de folhas com luz de cima
function clump(g, cx, cy, r, seed, L) {
  for (let y = -r - 2; y <= r + 2; y++) for (let x = -r - 2; x <= r + 2; x++) {
    const edge = r * (1 + 0.1 * Math.sin(Math.atan2(y, x) * 5 + seed)) + (hash((cx + x) >> 1, (cy + y) >> 1, seed) - 0.5) * 3;
    const d = Math.hypot(x, y * 1.1);
    if (d > edge) continue;
    const v = 2 + (-x * 0.6 - y * 1.2) / r + (hash((cx + x) >> 1, (cy + y) >> 1, 3) - 0.5) * 0.9 - (d > edge - 1.5 && y > 0 ? 0.8 : 0);
    px(g, cx + x, cy + y, L[clamp(Math.round(v), 0, 4)]);
  }
}
// galho ou raiz: curva com luz em cima
function limb(g, [a, b, d, e], r0, r1, seed = 1) {
  const n = Math.hypot(e[0] - a[0], e[1] - a[1]) * 2.6;
  let last = a;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const m = 1 - t;
    const q = [0, 1].map((k) => m ** 3 * a[k] + 3 * m * m * t * b[k] + 3 * m * t * t * d[k] + t ** 3 * e[k]);
    const L = Math.hypot(q[0] - last[0], q[1] - last[1]) || 1;
    let nx = -(q[1] - last[1]) / L;
    let ny = (q[0] - last[0]) / L;
    if (ny > 0 || (Math.abs(ny) < 0.25 && nx > 0)) {
      nx = -nx;
      ny = -ny;
    }
    const r = r0 + (r1 - r0) * t;
    for (let o = -r; o <= r; o += 0.5) {
      const u = o / r;
      const spot = noise(i / 26, o / 3 + seed * 9, 51);
      const v = 2.6 + u * 1.3 + (spot > 0.72 ? 0.9 : spot < 0.25 ? -0.9 : 0);
      px(g, Math.round(q[0] + nx * o), Math.round(q[1] + ny * o), JABU_BARK[Math.abs(u) > 0.86 && r > 1.5 ? 0 : clamp(Math.round(v), 0, 5)]);
    }
    last = q;
  }
}
const feet = (g, x, y, i) => [-1, 1].forEach((s) => limb(g, [[x, y - 7], [x + s * 3, y - 3], [x + s * 8, y - 1], [x + s * 13, y]], 3, 1, i));
function berries(g, x, y, n, seed) {
  for (let i = 0; i < n; i++) {
    const a = x + Math.round((hash(i, seed, 1) - 0.5) * n * 2.6);
    const b = y + Math.round((hash(i, seed, 2) - 0.5) * 7);
    disc(g, a, b, 2, "#1d1026");
    rect(g, a - 1, b - 1, 2, 1, "#5b3a72");
    px(g, a - 1, b - 1, "#cdb2e6");
  }
}
function moss(g, y, L) {
  for (let x = 0; x < W; x++) {
    const h = Math.round(noise(x / 6, 0, 8) * 6) - 1;
    for (let k = 0; k <= h; k++) px(g, x, y + k, L[k === 0 ? 4 : k === h ? 1 : hash(x, k, 8) < 0.3 ? 2 : 3]);
  }
}
function fern(g, x, y, L) {
  for (let i = -3; i <= 3; i++) for (let k = 0; k < 11; k++) {
    const X = x + Math.round(i * k * 0.42);
    const Y = y - Math.round(k * (1.15 - Math.abs(i) * 0.16) - (k * k * Math.abs(i)) / 75);
    px(g, X, Y, L[3 - (Math.abs(i) % 2)]);
    if (k % 2 && k > 2) {
      px(g, X, Y - 1, L[4]);
      px(g, X + (i < 0 ? -1 : 1), Y + 1, L[1]);
    }
  }
}
function mushroom(g, x, y, w) {
  rect(g, x - 1, y - 5, 3, 5, "#f1e2c4");
  px(g, x + 1, y - 4, "#c9b48c");
  for (let k = 0; k < 4; k++) {
    const q = w - (3 - k) * 2 + 2;
    if (q > 0) rect(g, x - q, y - 9 + k, q * 2 + 1, 1, k === 3 ? "#8c2a22" : "#cf4a38");
  }
  [x - 2, x + 2].forEach((a) => px(g, a, y - 7, "#fff3e0"));
}
const stone = (g, x, y, r) => {
  disc(g, x, y, r + 1, EARTH[0]);
  disc(g, x, y, r, "#77716e");
  disc(g, x - 1, y - 1, Math.max(1, r - 2), "#a09a94");
};
// terra com pedrinhas e raízes, daqui até o fim do desenho
function earth(g, y0) {
  const bottom = g.canvas.height;
  for (let y = y0; y < bottom; y++) for (let x = 0; x < W; x++) {
    const v = 2.2 - ((y - y0) / (bottom - y0)) * 1.5 + (noise(x / 13, y / 6, 31) - 0.5) * 2.4 + (hash(x >> 1, y >> 1, 31) - 0.5) * 0.8;
    px(g, x, y, EARTH[clamp(Math.round(v), 0, 4)]);
  }
  for (let i = 0; i < 46; i++) stone(g, Math.round(hash(i, 1, 31) * W), y0 + 12 + Math.round(hash(i, 2, 31) * (bottom - y0 - 16)), 2 + Math.floor(hash(i, 3, 31) * 4));
  for (let i = 0; i < 12; i++) {
    const x = 30 + i * 56 + Math.round(hash(i, 4, 31) * 24);
    const s = hash(i, 5, 31) > 0.5 ? 1 : -1;
    const L = 50 + hash(i, 6, 31) * 60;
    limb(g, [[x, y0 - 2], [x + s * 6, y0 + L * 0.4], [x + s * 34, y0 + L * 0.5], [x + s * (30 + L * 0.4), y0 + L]], 6, 1, i);
  }
}

/* ---------- a casa ---------- */
// contorno da toca em cada altura: teto redondo e paredes onduladas
const edge = (y) => {
  const t = clamp((y - TOP) / 68, 0, 1);
  const roof = (1 - Math.sqrt(1 - (1 - t) ** 2.4)) * 190;
  const wave = (s) => (noise(y / 23, s, 5) - 0.5) * 9;
  const waist = Math.exp(-(((y - F2 - 4) / 9) ** 2)) * 5;
  return [Math.round(15 + roof + wave(1) + waist), Math.round(R + 8 - roof + wave(9) - waist)];
};
const KNOTS = [[128, 176, 9], [402, 66, 8], [486, 196, 5], [270, 30, 7]];

/** Casca em volta, paredes escavadas e a moldura viva. */
export function paintShell(g) {
  for (let y = 0; y < F; y++) for (let x = 0; x < W; x++) {
    const spot = noise(x / 9, y / 12, 51);
    const vein = noise(x / 5, y / 44, 53);
    px(g, x, y, JABU_BARK[clamp(Math.round(1.5 + (spot > 0.76 ? 1.3 : spot < 0.2 ? -0.9 : 0) + (vein > 0.74 ? -0.8 : vein < 0.24 ? 0.6 : 0)), 0, 4)]);
  }
  for (let y = TOP; y < F; y++) {
    const [a, b] = edge(y);
    for (let x = a; x < b; x++) {
      // veios compridos em pé, que desviam dos nós
      let X = x + Math.sin(y * 0.03 + x * 0.012) * 7;
      let k = 0;
      KNOTS.forEach(([kx, ky, r]) => {
        const d = Math.hypot(x - kx, (y - ky) * 0.6);
        if (d >= r * 3) return;
        X += (x < kx ? -1 : 1) * (1 - d / (r * 3)) * r;
        if (d < r) k = Math.sin(d * 1.9) > 0.2 ? -1 : 0.4;
      });
      const vein = noise(X / 6, y / 70, 21);
      let v = (y < F2 ? 3.5 : 2.7) + (vein > 0.68 ? -0.9 : vein < 0.3 ? 0.7 : 0) + (noise(X / 2.2, y / 30, 22) > 0.8 ? -0.6 : 0) + k;
      if (y >= F2 && y < F2 + 24) v -= 1 - (y - F2) / 34; // sombra do andar de cima
      if (y > F - 16) v -= (y - F + 16) / 16;
      px(g, x, y, HEART[clamp(Math.round(v), 0, 5)]);
    }
  }
  [100, 276].forEach((x) => glow(g, x, 46, 70, "255, 200, 110", 0.03));
  glow(g, 250, F2 + 26, 62, "255, 190, 90", 0.04);
  // moldura: a madeira viva em volta da toca
  for (let y = TOP; y < F; y++) {
    const [a, b] = edge(y);
    const roof = y > TOP ? Math.min(90, Math.max(0, edge(y - 1)[0] - a)) : 90;
    const T = Math.round(8 + (noise(y / 15, 3, 7) - 0.5) * 3) + roof;
    [[1, a], [-1, b - 1]].forEach(([s, x]) => {
      for (let i = 0; i < T; i++) {
        const v = 3.3 - Math.abs(i / T - 0.4) * 4.2 + (noise(y / 22, i / 2.5, 12) - 0.5) * 1.8;
        px(g, x + s * i, y, JABU_BARK[i === 0 || i === T - 1 ? 0 : clamp(Math.round(v), 1, 5)]);
      }
    });
  }
}
/** Galhos vivos segurando o andar de cima (`xs` = [x, lado do braço]). */
export function paintBranches(g, xs) {
  xs.forEach(([x, s], i) => {
    limb(g, [[x, F + 1], [x + s * 2, F - 40], [x - s * 2, F2 + 36], [x + s * 2, F2 + 14]], 5, 4, i + 2);
    limb(g, [[x, F2 + 38], [x + s * 4, F2 + 26], [x + s * 12, F2 + 18], [x + s * 24, F2 + 14]], 3, 2, i + 5);
    feet(g, x, F, i);
  });
}
/** Assoalho com a terra e as raízes embaixo. */
export function paintGround(g, season) {
  earth(g, F + 20);
  planks(g, 0, F, W, F + 20, ["#5a2f1b", "#84502c", "#a0663a", "#b97d4c", "#dda670"], 10, 29);
  rect(g, 0, F, W, 2, "#e8b983");
  rect(g, 0, F + 2, W, 1, "#5a2f1b");
  rect(g, 0, F + 19, W, 2, "#3a1d10");
  moss(g, F + 21, leaves(PAL[season]));
}
/** Por cima de tudo: galhos do teto com folhas da estação, jabuticabas, cogumelos e samambaias. */
export function paintSprouts(g, season) {
  const L = leaves(PAL[season]);
  limb(g, [[60, 44], [110, 18], [180, 25], [262, 18]], 4, 1.5, 3);
  limb(g, [[468, 46], [418, 18], [368, 23], [300, 18]], 4, 1.5, 4);
  limb(g, [[150, 15], [214, 11], [300, 17], [370, 15]], 6, 6, 8);
  [[84, 31, 8], [138, 21, 8], [186, 22, 8], [242, 18, 7], [448, 31, 8], [382, 21, 8], [316, 18, 7], [62, 40, 7], [470, 42, 7]].forEach(([x, y, r], i) => clump(g, x, y, r, i, L));
  [[156, 30, 4, 11], [424, 30, 4, 13], [30, 96, 6, 3], [496, 72, 5, 4], [126, 178, 5, 2], [432, 142, 5, 7], [394, 60, 6, 8]].forEach((q) => berries(g, ...q));
  mushroom(g, 140, F, 4);
  mushroom(g, 160, F, 3);
  fern(g, 385, F, L);
  fern(g, 36, F, L);
}
