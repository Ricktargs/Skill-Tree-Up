/* =========================================================
   CHÃO DO MAPA (campo, praia, ilha e vila)
   Grama em tufos com franja, terra em camadas onduladas, pedras
   de verdade enterradas, raízes e uns achados lá no fundo.
========================================================= */
import { softCanvas } from "./artCache.js";
import { STONE } from "./mineEntrance.js";
import { hash } from "./villageTree.js";

const SOIL = [
  ["#4a2e1a", "#5a3920", "#6b4527", "#7d5230"], // terra preta, logo abaixo da grama
  ["#6a4224", "#7b4e2b", "#8c5b33", "#9f6b3e"], // terra vermelha
  ["#513524", "#60402b", "#704c34", "#815a3f"], // barro
  ["#3c2f2b", "#483934", "#55443d", "#635048"], // cascalho escuro
  ["#33302f", "#3f3c3b", "#4c4947", "#5b5754"], // rocha
  ["#241f24", "#2e282f", "#39323a", "#463e47"] // rocha funda
];
const OUT = "#2c1d13";
const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
};
const smooth = (x, s) => {
  // ruído suave em 1 dimensão
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i, 0, s) * (1 - u) + hash(i + 1, 0, s) * u;
};
const smooth2 = (x, y, s) => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = (x - i) ** 2 * (3 - 2 * (x - i));
  const v = (y - j) ** 2 * (3 - 2 * (y - j));
  return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * v;
};

/** Pinta o chão de x0 a x1. `bottom(x)` = até onde vai a terra; `ground` = linha de pisar. */
export function drawGround(g, x0, x1, P, ground, bottom, seed = 1) {
  const UP = 6; // espaço para a grama subir
  const W = Math.ceil(x1 - x0);
  let deep = 0;
  for (let x = 0; x < W; x += 4) deep = Math.max(deep, bottom(x0 + x));
  const H = Math.ceil(deep - ground) + UP;
  if (W < 1 || H < 1) return;
  const { c, g: cg } = softCanvas(W, H);
  const img = cg.createImageData(W, H);
  const buf = new Uint32Array(img.data.buffer);
  const cache = new Map();
  const ink = (h) => cache.get(h) || (cache.set(h, rgb(h)), cache.get(h));
  const floors = Array.from({ length: W }, (_, x) => Math.floor(bottom(x0 + x) - ground));
  // y = 0 é a linha de pisar
  const dot = (x, y, col) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || x >= W || y < -UP || y >= floors[x]) return;
    buf[(y + UP) * W + x] = ink(col);
  };

  /* ---------- camadas de terra ---------- */
  for (let x = 0; x < W; x++) {
    const X = x + x0;
    const L = [15 + smooth(X / 34, seed) * 12, 62 + smooth(X / 60, seed + 1) * 26, 122 + smooth(X / 80, seed + 2) * 30, 212 + smooth(X / 90, seed + 21) * 36, 316 + smooth(X / 110, seed + 22) * 44];
    for (let y = 0; y < floors[x]; y++) {
      const wob = (smooth2(X / 7, y / 5, seed + 3) - 0.5) * 7;
      const n = y + wob < L[0] ? 0 : y + wob < L[1] ? 1 : y + wob < L[2] ? 2 : y + wob < L[3] ? 3 : y + wob < L[4] ? 4 : 5;
      // manchas de luz e sombra, com o grão da terra
      let v = 0.4 + smooth2(X / 22, y / 9, seed + 4) * 2 + (hash(X >> 1, y >> 1, seed + 5) - 0.5) * 1.5;
      const edge = y + wob - (n ? L[n - 1] : -9);
      if (n && edge < 2.4) v -= 1.3; // sombra embaixo de cada camada
      dot(x, y, SOIL[n][Math.max(0, Math.min(3, Math.round(v)))]);
    }
  }

  /* ---------- pedras enterradas ---------- */
  const stone = (cx, cy, rx, ry, pal, s) => {
    const C = STONE[pal];
    for (let dy = -ry - 1; dy <= ry + 1; dy++) {
      for (let dx = -rx - 1; dx <= rx + 1; dx++) {
        const a = Math.atan2(dy, dx);
        const d = Math.hypot(dx / rx, dy / ry) / (1 + 0.1 * Math.sin(a * 3 + s) + 0.07 * Math.sin(a * 5 + s * 2));
        if (d > 1) continue;
        const u = dx / rx;
        const v = dy / ry;
        let k = v < -0.25 + u * 0.35 ? 3 : u > 0.3 + v * 0.2 ? 1 : 2;
        if (k === 3 && u < -0.05) k = 4;
        if (v > 0.6) k = 1;
        if (hash(cx + dx, cy + dy, 6) < 0.06) k = Math.max(0, k - 1);
        dot(cx + dx, cy + dy, d > 1 - 1.3 / Math.min(rx, ry) ? OUT : C[k]);
      }
    }
  };
  const low = Math.max(165, H - 40); // até onde vão as pedras e os achados
  for (let i = 0; i < (W / 15) * (low / 165) ** 0.45; i++) {
    const cx = Math.round(hash(i, 1, seed + 7) * W);
    const q = hash(i, 2, seed + 7);
    const cy = Math.round(17 + q * low);
    const size = 3 + hash(i, 3, seed + 7) ** 2 * (5 + Math.min(1, q * (low / 165)) * 14);
    const rx = Math.round(size * 1.35);
    const ry = Math.round(size);
    if (cy + ry > (floors[Math.max(0, Math.min(W - 1, cx))] || 0) - 3) continue;
    const pal = Math.floor(hash(i, 4, seed + 7) * 4);
    stone(cx, cy, rx, ry, pal, i);
    // pedras grandes vêm com uma ou duas pequenas encostadas
    if (size > 6) {
      stone(cx + rx + 2, cy + Math.round(ry * 0.5), Math.round(rx * 0.45), Math.round(ry * 0.45), (pal + 1) % 4, i + 3);
      if (i % 2) stone(cx - rx - 1, cy + Math.round(ry * 0.6), Math.round(rx * 0.35), Math.round(ry * 0.4), pal, i + 5);
    }
  }
  for (let i = 0; i < (W / 5) * (low / 165); i++) {
    const x = Math.round(hash(i, 5, seed + 8) * W);
    const y = Math.round(10 + hash(i, 6, seed + 8) * (low + 15));
    const C = STONE[i % 4];
    dot(x, y, C[4]);
    dot(x + 1, y, C[3]);
    dot(x, y + 1, C[2]);
    dot(x + 1, y + 1, C[1]);
  }

  /* ---------- raízes finas e achados ---------- */
  for (let i = 0; i < W / 30; i++) {
    let x = hash(i, 7, seed + 9) * W;
    const len = 10 + hash(i, 8, seed + 9) * 34;
    const lean = (hash(i, 9, seed + 9) - 0.5) * 0.9;
    for (let y = 5; y < 5 + len; y++) {
      x += lean + Math.sin(y * 0.3 + i) * 0.4;
      dot(x, y, y < 5 + len * 0.6 ? "#a77a4a" : "#8a6138");
      if (y < 5 + len * 0.35) dot(x + 1, y, "#6b4423");
      if (y % 9 === i % 9) for (let k = 1; k < 5; k++) dot(x + (i % 2 ? k : -k), y + Math.floor(k / 2), "#8a6138");
    }
  }
  const finds = [
    // cristais, osso, moeda antiga e fóssil de concha
    (x, y) => [[-5, 5, "#7c3aed", "#c4b5fd"], [0, 9, "#8b5cf6", "#ddd6fe"], [5, 6, "#6d28d9", "#a78bfa"]].forEach(([dx, h, a, b]) => { for (let j = 0; j < h; j++) { const w = j > h - 3 ? 0 : 1; for (let k = -w; k <= w; k++) dot(x + dx + k, y - j, k < 0 || w === 0 ? b : a); } }),
    (x, y) => { for (let k = 0; k < 9; k++) { dot(x + k, y, "#efe6d2"); dot(x + k, y + 1, "#cbbfa3"); } [[-1, -1], [-1, 2], [9, -1], [9, 2], [0, -1], [0, 2], [8, -1], [8, 2]].forEach(([a, b]) => dot(x + a, y + b, "#efe6d2")); },
    (x, y) => { for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (a * a + b * b < 11) dot(x + a, y + b, a * a + b * b > 6 ? "#a16207" : a + b < 0 ? "#fde047" : "#eab308"); },
    (x, y) => { for (let a = 0; a < 26; a++) { const q = a * 0.5; const rr = 1 + a * 0.24; dot(x + Math.cos(q) * rr, y + Math.sin(q) * rr, a % 3 ? "#d9c9a8" : "#a8957a"); } },
    (x, y) => [[-5, 5, "#0891b2", "#a5f3fc"], [-1, 8, "#06b6d4", "#cffafe"], [4, 6, "#0e7490", "#67e8f9"]].forEach(([dx, h, a, b]) => { for (let j = 0; j < h; j++) { const w = j > h - 3 ? 0 : 1; for (let k = -w; k <= w; k++) dot(x + dx + k, y - j, k < 0 || w === 0 ? b : a); } })
  ];
  for (let i = 0; i < W / 150; i++) finds[i % 5](Math.round((i + 0.2 + hash(i, 10, seed) * 0.6) * 150), Math.round(48 + hash(i, 11, seed) * 100));
  // lá no fundo: mais cristais e fósseis
  if (low > 200) for (let i = 0; i < W / 90; i++) finds[[0, 4, 3, 0, 1, 4][i % 6]](Math.round((i + 0.1 + hash(i, 12, seed) * 0.8) * 90), Math.round(170 + hash(i, 13, seed) * (low - 180)));

  /* ---------- grama ---------- */
  const G = P.snow ? ["#a9c1d1", "#cfdfe9", "#eaf3f8", "#ffffff"] : [P.grass[1], P.grass[0], P.grass[2], P.leaf[3]];
  const dark = P.snow ? "#8aa6b8" : P.leaf[0];
  for (let x = 0; x < W; x++) {
    const X = x + x0;
    // franja: a grama escorre em tufos por cima da terra
    const tuft = smooth(X / 4.2, seed + 12);
    const drip = Math.round(4 + tuft * 5 + (hash(X, 1, seed + 13) < 0.2 ? 2 : 0));
    for (let y = 0; y <= drip; y++) {
      let k = y < 1 ? 2 : y < drip * 0.5 ? 1 : 0;
      if (y > 0 && hash(X >> 1, y, seed + 14) < 0.2) k = Math.min(3, k + 1);
      dot(x, y, y === drip ? dark : G[k]);
    }
    if (drip < floors[x]) dot(x, drip + 1, OUT);
    // folhinhas em pé
    const up = hash(X, 2, seed + 15);
    if (up < 0.42) dot(x, -1, G[up < 0.2 ? 2 : 1]);
    if (up < 0.13) dot(x, -2, G[up < 0.06 ? 3 : 2]);
    if (up < 0.03) {
      dot(x, -3, G[2]);
      dot(x + 1, -4, G[3]);
    }
  }
  cg.putImageData(img, 0, 0);
  g.drawImage(c, x0, ground - UP);
}

/** Calçada de pedras irregulares por cima da grama; nas pontas as pedras vão rareando. */
export function cobbles(g, x0, x1, ground, seed = 1, fade = 70) {
  for (let x = x0, i = 0; x < x1; i++) {
    const w = 6 + Math.floor(hash(i, 20, seed) * 7);
    const near = Math.min(x - x0, x1 - x) / fade;
    if (hash(i, 21, seed) < 0.35 + near) {
      const C = STONE[[0, 2, 0, 1, 2][Math.floor(hash(i, 22, seed) * 5)]];
      const h = 5 + Math.floor(hash(i, 23, seed) * 2);
      for (let dx = 0; dx < w; dx++) {
        const cut = dx === 0 || dx === w - 1 ? 1 : 0;
        for (let dy = cut; dy < h - cut; dy++) {
          const rim = dx === w - 1 || dy === h - 1 - cut;
          g.fillStyle = rim ? "#39322c" : dy < 1 + cut ? C[4] : dx > w * 0.65 ? C[2] : C[3];
          g.fillRect(Math.round(x) + dx, ground + dy, 1, 1);
        }
      }
    }
    x += w;
  }
}
