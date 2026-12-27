/* =========================================================
   TOCO E MUDA da madeireira
   Cada árvore tem o toco dela (casca, cor da madeira por dentro e o
   que caiu no chão) e a muda dela (saplingArt.js).
========================================================= */
import { PAL, px, rect } from "./pixelWorld.js";
import { hash } from "./villageTree.js";
import { paintSapling } from "./saplingArt.js";
import { BARKS, RINGS } from "./treeTones.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const OUT = "#24160d";

/** Tons da casca de cada árvore (escuro → claro). */
export const barkOf = (type) => BARKS[type];

// um toco: casca que abre em raízes, anéis no corte e uma rachadura. W = meia largura, H = altura
function cylinder(g, bx, by, W, H, type, seed) {
  const B = BARKS[type];
  const R = RINGS[type];
  const top = by - H;
  const flare = W / 2;
  for (let y = top; y <= by; y++) {
    const w = W + (y > by - 6 ? Math.round(((y - by + 6) / 6) ** 1.6 * flare) : 0);
    for (let x = -w; x <= w; x++) {
      // vãos entre as raízes
      if (W > 6 && y > by - 2 && [-6, 1, 7].includes(x)) continue;
      const u = x / w;
      const groove = type === "pinheiro-bravo" ? hash((x + (y >> 2)) >> 1, y >> 2, seed) : type === "macieira" ? hash(Math.round(u * 5), y >> 1, seed) : hash(Math.round(u * 9), y >> 2, seed);
      let k = 3 - Math.max(0, u + 0.2) * 2.4 - Math.max(0, -u - 0.75) * 4;
      if (groove < 0.28) k -= 1.2;
      else if (groove > 0.82) k += 0.8;
      px(g, bx + x, y, Math.abs(x) === w || y === by ? OUT : B[clamp(Math.round(k), 0, 4)]);
    }
  }
  const rx = W + 1.4;
  const ry = W * 0.55 + 0.8;
  for (let y = -Math.floor(ry); y <= ry; y++)
    for (let x = -Math.floor(rx); x <= rx; x++) {
      const d = Math.hypot(x / rx, y / ry);
      if (d > 1) continue;
      let c;
      if (d > 0.9) c = OUT;
      else if (d > 0.72) c = x + y * 1.6 < 0 ? B[3] : B[1];
      else c = [R[3], R[1], R[2], R[1], R[2]][clamp(Math.floor(Math.hypot((x + 1) / rx, y / ry) * 6.6), 0, 4)];
      px(g, bx + x, top + y, c);
    }
  if (W > 6) [[1, 0], [2, 1], [3, 1], [4, 2], [5, 2]].forEach(([x, y]) => px(g, bx + x, top + y, R[0]));
}
export function drawStump(g, bx, by, type, season) {
  const P = PAL[season] || PAL.verao;
  const seed = type.length;
  const top = by - 14;
  g.fillStyle = "rgba(20, 24, 10, 0.35)";
  g.fillRect(bx - 13, by, 27, 2);
  // a jabuticabeira tem vários troncos: ficam três tocos juntos
  if (type === "jabuticabeira") [[-6, -3, 4, 10], [6, -2, 4, 8], [0, 0, 5, 12]].forEach(([x, y, w, h], i) => cylinder(g, bx + x, by + y, w, h, type, seed + i));
  else cylinder(g, bx, by, 8, 14, type, seed);
  if (type === "pau-ferro") [[-6, -9, "#7f8f6a"], [1, -7, "#a9805a"], [-3, -4, "#6f7a72"], [4, -9, "#c3a47c"]].forEach(([x, y, c]) => rect(g, bx + x, by + y, 3, 2, c));
  if (type === "macieira") [[-5, -8], [0, -5], [3, -8], [-2, -2]].forEach(([x, y]) => rect(g, bx + x, by + y, 3, 1, BARKS.macieira[4]));
  if (P.snow) {
    // neve pousada no corte
    for (let x = -8; x <= 6; x++) rect(g, bx + x, top - Math.round(4.4 * Math.sqrt(1 - (x / 9) ** 2)) + (type === "jabuticabeira" ? 2 : 0), 1, 3 + (hash(x, 1, seed) < 0.4 ? 1 : 0), x < 0 ? "#ffffff" : "#dbe7ee");
    return;
  }
  // musgo escorrendo (nos de casca lisa, não)
  if (!["pau-ferro", "jabuticabeira", "coqueiro"].includes(type)) for (let x = -9; x <= -2; x++) {
    const y0 = top + Math.round(4.4 * Math.sqrt(Math.max(0, 1 - (x / 9.4) ** 2))) - 1;
    const len = 3 + Math.floor(hash(x, 2, seed) * 5);
    for (let k = 0; k < len; k++) px(g, bx + x, y0 + k, k === 0 ? "#94c45a" : k < len - 1 ? "#5d9140" : "#3b6b2e");
  }
  [-12, -9, 5, 11].forEach((x, i) => { rect(g, bx + x, by - 2 - (i % 2), 1, 4, P.grass[1]); px(g, bx + x + 1, by - 3, P.grass[2]); px(g, bx + x - 1, by - 1, P.grass[0]); });
  // no chão, o que caiu da árvore: pétalas, folhas ou frutinhas
  const FALLEN = { ipe: ["#f2bd1e", "#ffe873"], "ipe-roxo": ["#8f5bd6", "#cdaaf8"], mangueira: ["#d9693f", "#f0a070"], macieira: ["#7cb842", "#c4e58a"], "pau-ferro": ["#86b548", "#c6dc7e"], "pinheiro-bravo": ["#246352", "#86bd8c"], jabuticabeira: ["#1c0f2a", "#9a78bc"], coqueiro: ["#7d4c22", "#dba765"] }[type];
  [[-14, -1], [-10, 1], [9, 1], [13, -2], [4, 2], [-4, 2]].forEach(([x, y], i) => { rect(g, bx + x, by + y, 2, type === "jabuticabeira" ? 2 : 1, FALLEN[0]); px(g, bx + x + (i % 2), by + y, FALLEN[1]); });
  // brotinho na raiz, da cor das folhas dela
  if (type === "mangueira" || type.startsWith("ipe")) [[9, -4], [10, -6], [12, -5]].forEach(([x, y], i) => rect(g, bx + x, by + y, 2, i ? 1 : 3, type === "mangueira" ? ["#6b523c", "#d9693f", "#4f9440"][i] : ["#5c4536", "#69a63c", "#b9d873"][i]));
  // cogumelos na lateral
  else if (type !== "jabuticabeira") [[8, -6], [6, -3]].forEach(([x, y]) => { rect(g, bx + x, by + y, 4, 1, "#f0d3a2"); rect(g, bx + x, by + y + 1, 4, 1, "#a8743e"); });
}

/** Muda plantada: a mesma do item (saplingArt.js), num montinho de terra. */
export function drawSapling(g, bx, by, type) {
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
  paintSapling((x, y, col) => px(q, x, y, col), type, 16, 28);
  const d = q.getImageData(0, 0, 32, 32).data;
  const on = (x, y) => x >= 0 && y >= 0 && x < 32 && y < 32 && d[(y * 32 + x) * 4 + 3] > 0;
  for (let y = 0; y < 27; y++) for (let x = 0; x < 32; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) px(g, bx - 16 + x, by - 34 + y, OUT);
  g.drawImage(c, bx - 16, by - 34);
}
