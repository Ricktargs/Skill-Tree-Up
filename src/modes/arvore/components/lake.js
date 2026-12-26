/* =========================================================
   LAGO E PEIXES
   Água em degradê pontilhado com raios de luz, leito de areia e
   pedras, plantas, um baú e um tronco afundados, bolhas e peixes
   desenhados com sombra, escamas e nadadeiras que batem.
========================================================= */
import { stamp } from "./artCache.js";
import { STONE, WOOD } from "./mineEntrance.js";
import { GROUND, LAKE_SURF, disc, lakeBottom, px, rect } from "./pixelWorld.js";
import { hash } from "./villageTree.js";

const WATER = ["#6fd3e0", "#4fbdd8", "#38a1cb", "#2a84b8", "#2069a0", "#195286", "#143f6c", "#0f2e53", "#0b213f"];
const SAND = ["#5f4a2c", "#86693f", "#b08e57", "#d1b277", "#ead199"];
const PLANT = [
  ["#0f4d3a", "#17694a", "#22875a", "#3fae6d"],
  ["#3b5a1c", "#527a24", "#6f9c30", "#9cc64a"],
  ["#6b2145", "#93305c", "#bd4a77", "#e57f9f"]
];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const smooth = (x, s) => {
  const i = Math.floor(x);
  const u = (x - i) ** 2 * (3 - 2 * (x - i));
  return hash(i, 0, s) * (1 - u) + hash(i + 1, 0, s) * u;
};

// planta de folhas largas, ondulando para cima
function weed(g, x, y, h, pal, i, t = 0) {
  const C = PLANT[pal];
  for (let k = 0; k < h; k++) {
    const sway = Math.round(Math.sin(k * 0.22 + i * 1.7 + t) * (0.6 + (k / h) * 2.2));
    const w = k > h - 3 ? 1 : 2;
    rect(g, x + sway, y - k, w, 1, C[k % 4 === 0 ? 2 : 1]);
    if (k > 2 && k % 4 === 1) {
      const s = (k >> 2) % 2 ? 1 : -1;
      const len = 2 + Math.round((1 - k / h) * 3);
      for (let j = 1; j <= len; j++) px(g, x + sway + (s > 0 ? w - 1 + j : -j), y - k - (j >> 1), C[j > len - 2 ? 3 : 2]);
    }
  }
}

/** Parte parada do lago: abre o buraco no chão e pinta água, leito e enfeites. */
export function drawLakeBack(g, L, P) {
  const W = L.x1 - L.x0;
  const y0 = GROUND - 4;
  const beds = Array.from({ length: W }, (_, x) => lakeBottom(L, L.x0 + x));
  for (let x = 0; x < W; x++) g.clearRect(L.x0 + x, y0, 1, Math.max(0, beds[x] - y0));
  const span = Math.max(70, L.depth);
  for (let x = 0; x < W; x++) {
    const X = L.x0 + x;
    const b = beds[x];
    const ridge = 5 + smooth(X / 26, 3) * 20 + smooth(X / 9, 4) * 6;
    let run = LAKE_SURF;
    let last = null;
    for (let y = LAKE_SURF; y <= b; y++) {
      const d = y - LAKE_SURF;
      let q = (d / span) * 8.4;
      // raios de luz entrando na diagonal
      const ray = smooth((X + d * 0.55) / 19, 7);
      if (ray > 0.6) q -= (ray - 0.6) * 4.2 * Math.max(0, 1 - d / 110);
      // morros e plantas ao longe, dentro da água
      if (b - y < ridge && d > 14) q += 1.1;
      const n = q + (BAYER[(y & 3) * 4 + (X & 3)] / 16 - 0.5) * 0.9;
      const col = WATER[Math.max(0, Math.min(8, Math.round(n)))];
      if (col !== last || y === b) {
        if (last) rect(g, X, run, 1, y - run, last);
        run = y;
        last = col;
      }
    }
    // leito: areia iluminada em cima, úmida embaixo
    const deep = 5 + Math.round(smooth(X / 11, 9) * 5);
    for (let k = 0; k < deep; k++) {
      const m = k === 0 ? 4 : k === 1 ? 3 : k < deep * 0.6 ? 2 : k < deep - 1 ? 1 : 0;
      const grain = hash(X, k, 12);
      rect(g, X, b + k, 1, 1, SAND[Math.max(0, Math.min(4, m - (grain < 0.14 ? 1 : 0) - (b - LAKE_SURF > 70 ? 1 : 0)))]);
    }
  }
  const at = (k) => Math.round(L.x0 + W * k);
  const stone = (x, rx, ry, pal, floor) => {
    const base = floor ?? lakeBottom(L, x) + 2;
    const C = STONE[pal];
    for (let dy = -ry; dy <= Math.round(ry * 0.5); dy++)
      for (let dx = -rx; dx <= rx; dx++) {
        const d = Math.hypot(dx / rx, dy / ry);
        if (d > 1) continue;
        const u = dx / rx;
        const v = dy / ry;
        const k = v < -0.35 + u * 0.4 ? (u < 0 ? 4 : 3) : u > 0.35 ? 1 : 2;
        px(g, x + dx, base + dy, d > 1 - 1.2 / ry ? "#1d2a33" : C[k]);
        if (v < -0.5 && hash(x + dx, dy, 5) < 0.5) px(g, x + dx, base + dy, PLANT[0][2 + (dx & 1)]);
      }
  };
  // plantas do fundo e pedras
  for (let i = 0; i < W / 13; i++) {
    const x = Math.round(L.x0 + 16 + hash(i, 1, 21) * (W - 32));
    const b = lakeBottom(L, x);
    const room = b - LAKE_SURF - 8;
    if (room > 8) weed(g, x, b, Math.round(6 + hash(i, 2, 21) * Math.min(38, room * 0.65)), hash(i, 3, 21) < 0.6 ? 0 : hash(i, 4, 21) < 0.7 ? 1 : 2, i);
  }
  for (let i = 0; i < W / 26; i++) {
    const x = Math.round(L.x0 + 14 + hash(i, 5, 22) * (W - 28));
    const s = 2 + hash(i, 6, 22) ** 2 * (L.depth > 80 ? 8 : 4);
    stone(x, Math.round(s * 1.5), Math.round(s), i % 4);
    if (s > 5) stone(x + Math.round(s * 1.7), Math.round(s * 0.7), Math.round(s * 0.5), (i + 1) % 4);
  }
  // conchas e estrela
  for (let i = 0; i < W / 70; i++) {
    const x = Math.round(L.x0 + 30 + hash(i, 7, 23) * (W - 60));
    const b = lakeBottom(L, x);
    const c = ["#fbcfe8", "#fef3c7", "#fdba74"][i % 3];
    rect(g, x - 2, b - 1, 5, 2, c);
    rect(g, x - 1, b - 2, 3, 1, "#ffffff");
    px(g, x, b, "#b08968");
  }
  if (L.depth > 80) {
    // baú do tesouro meio enterrado
    const tx = at(0.62);
    const ty = lakeBottom(L, tx) + 2;
    rect(g, tx - 11, ty - 15, 23, 15, WOOD[0]);
    rect(g, tx - 10, ty - 9, 21, 8, WOOD[2]);
    rect(g, tx - 10, ty - 14, 21, 4, WOOD[3]);
    rect(g, tx - 10, ty - 14, 21, 1, WOOD[4]);
    [-7, 6].forEach((k) => rect(g, tx + k, ty - 15, 2, 15, "#a16207"));
    rect(g, tx - 9, ty - 10, 19, 1, "#fde047");
    rect(g, tx - 1, ty - 10, 3, 4, "#facc15");
    [[-14, 0], [14, -1], [16, 0]].forEach(([a, b]) => rect(g, tx + a, ty + b, 2, 1, "#fde047"));
    // tronco afundado com musgo
    const lx = at(0.27);
    for (let k = -26; k <= 26; k++) {
      const y = Math.round(lakeBottom(L, lx + k) - 3 + Math.sin(k * 0.3) * 0.6);
      rect(g, lx + k, y - 5, 1, 9, "#1f1710");
      rect(g, lx + k, y - 4, 1, 7, k % 7 === 0 ? "#3a281a" : "#4d3623");
      rect(g, lx + k, y - 4, 1, 2, k % 9 < 5 ? PLANT[0][2] : "#6a4c31");
    }
    disc(g, lx + 27, lakeBottom(L, lx + 27) - 3, 4, "#1f1710");
    disc(g, lx + 27, lakeBottom(L, lx + 27) - 3, 3, "#8a6440");
    disc(g, lx + 27, lakeBottom(L, lx + 27) - 3, 1, "#5c4029");
  }
  // margens: pedras com musgo e taboas
  [[L.x0 - 5, 12, 7, 0], [L.x0 + 5, 8, 5, 2], [L.x1 + 5, 13, 8, 1], [L.x1 - 5, 8, 5, 0]].forEach(([x, w, h, pal]) => stone(x, Math.round(w * 0.6), Math.round(h * 0.8), pal, GROUND + 1));
  [-12, -7, -2, 3].forEach((dx, i) => {
    [L.x0 + dx, L.x1 - dx].forEach((x, j) => {
      const h = 17 + ((i * 7 + j * 5) % 13);
      const C = P.snow ? ["#5d7463", "#7d9583", "#a9bfae"] : [P.leaf[0], P.leaf[1], P.leaf[2]];
      for (let k = 0; k < h; k++) {
        const lean = Math.round((k / h) ** 2 * (i % 2 ? 2 : -2));
        px(g, x + lean, GROUND + 2 - k, C[1]);
        if (k < h * 0.7) px(g, x + 2 + Math.round((k / h) ** 2 * 5), GROUND + 2 - k, C[2]);
        if (k < h * 0.55) px(g, x - 2 - Math.round((k / h) ** 2 * 5), GROUND + 2 - k, C[0]);
      }
      const e = i % 2 ? 2 : -2;
      if (i % 2 === j) {
        rect(g, x + e - 1, GROUND - 4 - h, 3, 7, "#5b3417");
        rect(g, x + e - 1, GROUND - 4 - h, 1, 7, "#8a5a2e");
        px(g, x + e, GROUND - 5 - h, "#c9a36a");
      }
    });
  });
}

/* ---------- parte da frente (por cima do herói) ---------- */
function veil(L, night) {
  const key = `${L.x0}|${L.x1}|${L.depth}|${night}`;
  return stamp(`veil${key}`, L.x1 - L.x0, L.depth + 12, (g) => paintVeil(g, L, night));
}
function paintVeil(g, L, night) {
  const grad = g.createLinearGradient(0, 0, 0, L.depth);
  (night ? [[0, "rgba(38, 78, 130, 0.42)"], [1, "rgba(8, 20, 48, 0.58)"]] : [[0, "rgba(80, 185, 215, 0.2)"], [1, "rgba(16, 60, 112, 0.36)"]]).forEach(([k, col]) => grad.addColorStop(k, col));
  g.fillStyle = grad;
  for (let x = 0; x < L.x1 - L.x0; x++) g.fillRect(x, 1, 1, lakeBottom(L, L.x0 + x) - LAKE_SURF - 1);
}
export function drawLakeWater(g, ox, L, t, night) {
  const cw = g.canvas.width;
  const a = Math.max(L.x0, -ox - 2);
  const b = Math.min(L.x1, cw - ox + 2);
  if (a >= b) return;
  g.drawImage(veil(L, night), L.x0 + ox, LAKE_SURF);
  // plantas da frente, balançando com a correnteza
  for (let i = 0; i < 15; i++) {
    const x = Math.round(L.x0 + (L.x1 - L.x0) * (0.05 + i * 0.064 + hash(i, 8, 31) * 0.02));
    if (x < a - 12 || x > b + 12) continue;
    const y = lakeBottom(L, x);
    const room = y - LAKE_SURF - 10;
    if (room > 8) weed(g, x + ox, y + 1, Math.round(Math.min(room * 0.5, 9 + hash(i, 9, 31) * 20)), i % 5 === 3 ? 2 : i % 2, i, t * 1.4);
  }
  // raios de luz que passeiam devagar
  g.save();
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 9; i++) {
    const x = L.x0 + (((i + 0.5) * (L.x1 - L.x0)) / 9) + Math.sin(t * 0.25 + i * 2) * 14;
    if (x < a - 60 || x > b + 60) continue;
    const alpha = (night ? 0.025 : 0.05) * (0.6 + 0.4 * Math.sin(t * 0.8 + i * 1.9));
    const len = Math.min(86, lakeBottom(L, x - 20) - LAKE_SURF - 4);
    const w = 7 + (i % 3) * 5;
    if (len < 2) continue;
    const ray = stamp(`ray${len}|${w}`, len * 0.55 + w + 2, len + 2, (q) => {
      q.fillStyle = "rgb(190, 240, 255)";
      for (let k = 1; k < len; k += 2) q.fillRect(Math.round((len - k) * 0.55), k, w, 2);
    });
    g.globalAlpha = alpha;
    g.drawImage(ray, Math.round(x + ox - len * 0.55), LAKE_SURF);
  }
  g.restore();
  // bolhas subindo
  for (let i = 0; i < 12; i++) {
    const x = Math.round(L.x0 + (L.x1 - L.x0) * (0.08 + hash(i, 10, 33) * 0.84));
    if (x < a || x > b) continue;
    const room = lakeBottom(L, x) - LAKE_SURF - 6;
    if (room < 10) continue;
    const k = (t * (0.1 + (i % 4) * 0.025) + hash(i, 11, 33)) % 1;
    const y = Math.round(LAKE_SURF + 3 + room * (1 - k));
    const X = x + ox + Math.round(Math.sin(t * 2 + i) * 1.5);
    if (i % 3) px(g, X, y, "rgba(225, 250, 255, 0.75)");
    else {
      [[0, -1], [-1, 0], [1, 0], [0, 1]].forEach(([p, q]) => px(g, X + p, y + q, "rgba(200, 240, 255, 0.6)"));
      px(g, X - 1, y - 1, "rgba(255, 255, 255, 0.8)");
    }
  }
  // superfície: linha clara com ondinhas e reflexos logo abaixo
  const S = night ? ["#3b5f96", "#6d8fc4", "#c3d6f5"] : ["#8fdcec", "#c6f1f7", "#ffffff"];
  // a linha sai em pedaços da mesma cor (bem menos trabalho do que ponto por ponto)
  let from = Math.ceil(a);
  let was = null;
  for (let x = Math.ceil(a); x <= b; x++) {
    const w = Math.sin(x * 0.15 + t * 2) + Math.sin(x * 0.06 - t * 1.1);
    const col = x + 1 > b ? null : w > 1.3 ? S[2] : w > 0.2 ? S[1] : S[0];
    if (col !== was) {
      if (was) rect(g, from + ox, LAKE_SURF, x - from, 1, was);
      from = x;
      was = col;
    }
    if (!col) break;
    if (w > 1.1) px(g, x + ox, LAKE_SURF - 1, S[1]);
    const u = Math.sin(x * 0.09 - t * 1.3) + Math.sin(x * 0.21 + t * 0.7);
    if (u > 1.25) px(g, x + ox, LAKE_SURF + 3, S[0]);
    if (u < -1.45) px(g, x + ox, LAKE_SURF + 6, night ? "#34558a" : "#7fd0e6");
  }
}

/* ---------- peixes ---------- */
// contorno, dorso, corpo, luz, barriga · nadadeira
const SPECIES = [
  { len: 17, h: 9, pal: ["#7c2d12", "#ea580c", "#f97316", "#fdba74", "#fff7ed"], fin: "#fb923c", pattern: "koi" },
  { len: 14, h: 8, pal: ["#854d0e", "#d99a08", "#facc15", "#fef08a", "#fffbeb"], fin: "#fde047", pattern: "veil" },
  { len: 20, h: 7, pal: ["#334155", "#64748b", "#a9b8ca", "#dbe5ef", "#ffffff"], fin: "#94a3b8", pattern: "line" },
  { len: 14, h: 10, pal: ["#1e3a8a", "#2563eb", "#4f8ff7", "#93c5fd", "#e0f2fe"], fin: "#facc15", pattern: "bands" },
  { len: 13, h: 7, pal: ["#7f1d1d", "#b91c1c", "#ef4444", "#fca5a5", "#fee2e2"], fin: "#dc2626", pattern: "betta" },
  { len: 17, h: 10, pal: ["#365314", "#5f8f1a", "#8fc02c", "#c6ea6a", "#f7fee7"], fin: "#a3c639", pattern: "dots" }
];
const sprites = new Map();
/** Peixe olhando para a direita. `frame` 0–3 = batida do rabo. */
export function fishSprite(kind, big, frame) {
  const key = `${kind}|${big}|${frame}`;
  if (sprites.has(key)) return sprites.get(key);
  const F = SPECIES[(kind - 1) % SPECIES.length];
  const len = Math.round(F.len * (big ? 1.35 : 1));
  const h = Math.round(F.h * (big ? 1.3 : 1));
  const long = F.pattern === "betta" ? 10 : F.pattern === "veil" ? 8 : 5;
  const c = document.createElement("canvas");
  c.width = len + long + 4;
  c.height = h + 12;
  const g = c.getContext("2d");
  const my = Math.floor(c.height / 2);
  const x0 = long + 2;
  const [out, dark, mid, light, belly] = F.pal;
  const beat = [0, 1, 0, -1][frame];
  const halfAt = (i) => {
    const u = i / len;
    return Math.max(1, (h / 2) * Math.sin(Math.PI * Math.min(1, 0.1 + u * 0.86) ** 1.2) ** 0.72);
  };
  // rabo em leque, dobrando com a batida
  for (let k = 0; k <= long; k++) {
    const spread = 1 + Math.round((k / long) * (F.pattern === "betta" ? 5.5 : h * 0.45));
    const bend = Math.round((k / long) ** 1.5 * beat * 2);
    for (let j = -spread; j <= spread; j++) {
      if (k > long - 2 && Math.abs(j) < spread * 0.4) continue; // recorte no meio
      const rim = Math.abs(j) === spread || k === long;
      px(g, x0 + 1 - k, my + j + bend, rim ? out : (j + k) % 3 === 0 ? dark : F.fin);
    }
  }
  // nadadeira de cima e de baixo
  const top = Math.round(len * 0.32);
  const n = Math.round(len * 0.4);
  for (let k = 0; k < n; k++) {
    const i = top + k;
    const rise = Math.round((F.pattern === "betta" ? 5 : 3.2) * Math.sin(((k + 1) / (n + 1)) * Math.PI * 0.8 + 0.25));
    const y = Math.round(my - halfAt(i));
    for (let q = 0; q <= rise; q++) px(g, x0 + i - Math.floor(q / 2), y - q, q === rise ? out : k % 3 === 0 ? dark : F.fin);
  }
  [0.3, 0.62].forEach((u) => {
    const i = Math.round(len * u);
    const y = Math.round(my + halfAt(i));
    for (let q = 0; q < 3; q++) rect(g, x0 + i - q - 1, y + q, 3 - (q >> 1), 1, q === 2 ? out : F.fin);
  });
  // corpo
  for (let i = 0; i <= len; i++) {
    const half = halfAt(i);
    const a = Math.round(half);
    for (let j = -a; j <= a; j++) {
      const v = j / half;
      let col = v < -0.5 ? dark : v < 0.05 ? mid : v < 0.5 ? light : belly;
      if (v > -0.5 && v < 0.35 && (i + (j & 1)) % 3 === 0 && i < len * 0.72) col = v < 0.05 ? light : mid; // escamas
      if (F.pattern === "koi") {
        const spot = Math.sin(i * 0.62 + 0.6) + Math.cos(j * 0.8 + i * 0.2) * 0.5;
        if (spot < -0.15) col = v < -0.5 ? "#e7d9cb" : v < 0.3 ? "#fffaf3" : "#ffffff";
      }
      if (F.pattern === "line" && j === 0) col = "#475569";
      if (F.pattern === "bands" && [0.3, 0.31, 0.55, 0.56].some((q) => Math.round(len * q) === i)) col = "#1e2f6b";
      if (F.pattern === "dots" && v < 0.1 && i % 4 === 1 && (j & 1) === 0) col = "#3f6212";
      if (Math.abs(j) === a || i === len || i === 0) col = out;
      px(g, x0 + i, my + j, col);
    }
  }
  // guelra, nadadeira do lado, olho e boca
  const gill = Math.round(len * 0.7);
  for (let j = -Math.round(h * 0.2); j <= Math.round(h * 0.22); j++) px(g, x0 + gill - (Math.abs(j) > 1 ? 1 : 0), my + j, dark);
  const flap = frame % 2;
  rect(g, x0 + gill - 5, my + 1 + flap, 4, 1, F.fin);
  rect(g, x0 + gill - 5, my + 2 + flap, 3, 1, out);
  const ex = x0 + Math.round(len * 0.82);
  rect(g, ex - 1, my - 2, 3, 3, "#ffffff");
  rect(g, ex, my - 2, 2, 2, "#0b1220");
  px(g, ex, my - 2, "#ffffff");
  px(g, x0 + len, my + 1, "#3b1d12");
  sprites.set(key, c);
  return c;
}

/* ---------- vitórias-régias e o sapo ---------- */
export function lilyPad(g, x, y, r, flower, night) {
  const C = night ? ["#0f3a24", "#1b5a33", "#2a7a45", "#4b9d63"] : ["#14532d", "#218041", "#37a852", "#8fdc7c"];
  for (let dx = -r; dx <= r; dx++) {
    const h = Math.round(2.4 * Math.sqrt(1 - (dx / (r + 0.5)) ** 2));
    for (let dy = -h; dy <= h; dy++) {
      const cut = dx > r * 0.35 && dx < r * 0.35 + 2 && dy >= 1; // o corte da folha
      if (cut) continue;
      px(g, x + dx, y - 1 + dy, dy === h ? C[0] : dy === -h ? C[3] : (dx * 2 + dy * 3) % 7 === 0 ? C[1] : C[2]);
    }
  }
  // borda levantada e sombra na água
  [-r, r].forEach((d) => rect(g, x + d, y - 3, 1, 3, C[3]));
  rect(g, x - r + 2, y + 2, r * 2 - 3, 1, night ? "rgba(4, 14, 34, 0.5)" : "rgba(12, 60, 100, 0.4)");
  if (!flower) return;
  const F = night ? ["#8a4470", "#b0659a", "#d7a3c8"] : ["#db2777", "#f472b6", "#fce7f3"];
  const fx = x - Math.round(r * 0.35);
  ["....2....", "..1.2.1..", ".1212121.", "012121210", ".0112110.", "..00000.."].forEach((row, j) =>
    [...row].forEach((q, i) => q !== "." && px(g, fx - 4 + i, y - 8 + j, F[+q]))
  );
  rect(g, fx - 1, y - 5, 3, 1, "#fde047");
}
const FROG = {
  sit: ["..ww...ww..", ".wkkgggkkw.", ".gkkgggkkg.", "gLLgggggggd", "gLgmmmmmggd", ".ggbbbbbgg.", "dgGbbbbbGgd", "ddG.GGG.Gdd"],
  croak: ["..ww...ww..", ".wkkgggkkw.", ".gkkgggkkg.", "gLLgggggggd", "gggmmmmmggd", ".gyyyyyyyg.", "dgyyyyyyygd", "ddGyyyyyGdd"],
  jump: ["...ww..ww..", "..wkkggkkw.", "..gkkggkkg.", ".gLLggggggg", "gggggmmmmg.", "GggbbbbbgG.", "G.gGGGGg..G", "GG.......G."]
};
export function frogSprite(g, x, y, air, croak, night) {
  const C = night
    ? { g: "#2f7a45", G: "#1d4d2c", d: "#173f24", L: "#4b9d63", b: "#9fb98a", y: "#c3bd7e", m: "#12301d", w: "#c6d4e4", k: "#0b1220" }
    : { g: "#4cbb4a", G: "#25803a", d: "#1b6430", L: "#a5ea7c", b: "#eaf7c0", y: "#fdf3a0", m: "#1c5a2c", w: "#ffffff", k: "#111827" };
  FROG[air ? "jump" : croak ? "croak" : "sit"].forEach((row, j) => [...row].forEach((q, i) => q !== "." && px(g, x - 5 + i, y - 8 + j, C[q])));
}
