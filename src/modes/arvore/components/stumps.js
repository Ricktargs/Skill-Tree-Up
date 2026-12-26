/* =========================================================
   TOCO E MUDA da madeireira
   O toco tem a casca da árvore que caiu, anéis no corte, raízes e
   musgo. A muda plantada usa as folhas do item do inventário.
========================================================= */
import { PAL, px, rect, shade } from "./pixelWorld.js";
import { hash } from "./villageTree.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const OUT = "#24160d";
const BROWN = ["#3f2512", "#573619", "#744a25", "#946536", "#b58550"];
const BIRCH = ["#6b655f", "#a19a92", "#cfc9c1", "#ebe7e0", "#ffffff"];

export function drawStump(g, bx, by, type, season) {
  const P = PAL[season] || PAL.verao;
  const B = type === "betula" ? BIRCH : type === "pinheiro" ? BROWN.map((c) => shade(c, -0.12)) : BROWN;
  const seed = type.length;
  const top = by - 14;
  g.fillStyle = "rgba(20, 24, 10, 0.35)";
  g.fillRect(bx - 13, by, 27, 2);
  // casca: abre em raízes embaixo
  const half = (y) => 8 + (y > by - 6 ? Math.round(((y - by + 6) / 6) ** 1.6 * 4) : 0);
  for (let y = top; y <= by; y++) {
    const w = half(y);
    for (let x = -w; x <= w; x++) {
      // vãos entre as raízes
      if (y > by - 2 && [-6, 1, 7].includes(x)) continue;
      const u = x / w;
      const groove = hash(Math.round(u * 9), y >> 2, seed);
      let k = 3 - Math.max(0, u + 0.2) * 2.4 - Math.max(0, -u - 0.75) * 4;
      if (groove < 0.28) k -= 1.2;
      else if (groove > 0.82) k += 0.8;
      px(g, bx + x, y, Math.abs(x) === w || y === by ? OUT : B[clamp(Math.round(k), 0, 4)]);
    }
  }
  if (type === "betula") [[-5, -9], [2, -6], [-2, -4], [5, -9]].forEach(([x, y]) => rect(g, bx + x, by + y, 3, 1, "#2b2622"));
  // corte: anéis com a luz da esquerda e uma rachadura
  for (let y = -5; y <= 5; y++)
    for (let x = -9; x <= 9; x++) {
      const d = Math.hypot(x / 9.4, y / 5.2);
      if (d > 1) continue;
      let c;
      if (d > 0.9) c = OUT;
      else if (d > 0.72) c = x + y * 1.6 < 0 ? B[3] : B[1];
      else c = ["#a8743e", "#f3d6a4", "#d9ab6c", "#f3d6a4", "#d9ab6c"][clamp(Math.floor(Math.hypot((x + 1) / 9.4, y / 5.2) * 6.6), 0, 4)];
      px(g, bx + x, top + y, c);
    }
  [[1, 0], [2, 1], [3, 1], [4, 2], [5, 2]].forEach(([x, y]) => px(g, bx + x, top + y, "#8a5a2e"));
  // musgo escorrendo (ou neve em cima)
  if (P.snow) {
    for (let x = -8; x <= 6; x++) rect(g, bx + x, top - Math.round(4.4 * Math.sqrt(1 - (x / 9) ** 2)), 1, 3 + (hash(x, 1, seed) < 0.4 ? 1 : 0), x < 0 ? "#ffffff" : "#dbe7ee");
    return;
  }
  for (let x = -9; x <= -2; x++) {
    const y0 = top + Math.round(4.4 * Math.sqrt(Math.max(0, 1 - (x / 9.4) ** 2))) - 1;
    const len = 3 + Math.floor(hash(x, 2, seed) * 5);
    for (let k = 0; k < len; k++) px(g, bx + x, y0 + k, k === 0 ? "#94c45a" : k < len - 1 ? "#5d9140" : "#3b6b2e");
  }
  // cogumelos no lado e capim no pé
  [[8, -6], [6, -3]].forEach(([x, y]) => { rect(g, bx + x, by + y, 4, 1, "#f0d3a2"); rect(g, bx + x, by + y + 1, 4, 1, "#a8743e"); });
  [-12, -9, 5, 11].forEach((x, i) => { rect(g, bx + x, by - 2 - (i % 2), 1, 4, P.grass[1]); px(g, bx + x + 1, by - 3, P.grass[2]); px(g, bx + x - 1, by - 1, P.grass[0]); });
}

// folha com nervura, do mesmo jeito dos itens
function leaf(g, x, y, len, ang, L) {
  for (let i = 0; i <= len; i += 0.5) {
    const w = Math.sin((i / len) * Math.PI) * len * 0.3;
    for (let q = -w; q <= w; q += 0.5) px(g, Math.round(x + Math.cos(ang) * i - Math.sin(ang) * q), Math.round(y + Math.sin(ang) * i + Math.cos(ang) * q), Math.abs(q) < 0.4 ? L[0] : q < 0 ? L[2] : L[1]);
  }
}
/** `L` = tons de folha da árvore (escuro → claro). */
export function drawSapling(g, bx, by, type, L) {
  g.fillStyle = "rgba(20, 24, 10, 0.3)";
  g.fillRect(bx - 11, by, 23, 2);
  // montinho de terra fofa
  const S = ["#3a2212", "#5e3a1c", "#7d5230", "#a1724a"];
  for (let y = -6; y <= 0; y++) {
    const w = Math.round(11 * Math.sqrt(1 - (y / 6.6) ** 2));
    for (let x = -w; x <= w; x++) {
      const k = 1.7 - x * 0.07 - y * 0.16 - 0.4 + (hash(x >> 1, y, 8) - 0.5) * 1.6;
      px(g, bx + x, by + y, Math.abs(x) === w || y === 0 ? OUT : S[clamp(Math.round(k), 0, 3)]);
    }
  }
  // desenha numa tela à parte para contornar a planta
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 32;
  const q = c.getContext("2d", { willReadFrequently: true });
  if (type === "pinheiro") {
    rect(q, 15, 22, 2, 8, "#744a25");
    [[4, 3, 6], [9, 5, 7], [15, 7, 8]].forEach(([y0, w, h]) => {
      for (let y = 0; y < h; y++) {
        const a = Math.round((w * (y + 1)) / h);
        for (let x = -a; x <= a; x++) if (y < h - 1 || (x + 20) % 3) px(q, 16 + x, y0 + y, L[clamp((x < -a * 0.3 ? 3 : x < a * 0.35 ? 2 : 1) - (y > h - 3 ? 1 : 0), 0, 3)]);
      }
    });
  } else {
    for (let k = 0; k < 17; k++) {
      const x = 15 + Math.round(Math.sin(k * 0.16));
      px(q, x, 29 - k, "#94602f");
      px(q, x + 1, 29 - k, "#573619");
    }
    const T = [L[1], L[2], L[3]];
    [[16, 22, 8, -0.35], [16, 21, 8, -2.8], [16, 16, 9, -0.75], [16, 16, 9, -2.4], [16, 14, 9, -1.55]].forEach(([x, y, n, a]) => leaf(q, x, y, n, a, T));
    [[19, 12], [12, 11], [15, 7]].forEach(([x, y]) => px(q, x, y, L[3]));
  }
  const d = q.getImageData(0, 0, 32, 32).data;
  const on = (x, y) => x >= 0 && y >= 0 && x < 32 && y < 32 && d[(y * 32 + x) * 4 + 3] > 0;
  for (let y = 0; y < 27; y++) for (let x = 0; x < 32; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) px(g, bx - 16 + x, by - 34 + y, OUT);
  g.drawImage(c, bx - 16, by - 34);
}
