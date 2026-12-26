/* =========================================================
   ROCHAS NATURAIS (mesmas cores e luz da entrada da mina)
   Cada `seed` dá um formato, facetas e manchas diferentes. Os
   minérios nascem dentro da rocha: veios, pepitas ou cristais.
   `dot(x, y, cor)` é quem pinta (canvas ou memória).
========================================================= */
import { JOINT, STONE } from "./mineEntrance.js";
import { hash } from "./villageTree.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const MOSS = ["#2f5a2c", "#4b8a3a", "#7fbf55"];

/** Rocha com a base em (cx, by). `C` = 5 tons, do escuro ao claro. */
export function rock(dot, cx, by, w, h, seed, C, { moss = 0, out = JOINT } = {}) {
  const q = (k) => hash(k, seed, 17);
  const cy = by - h / 2;
  const n = 5 + Math.floor(q(1) * 4);
  // facetas: cada uma pega a luz de um jeito
  const F = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 6.283 + q(i + 10);
    const d = i === 0 ? 0 : 0.45 + q(i + 20) * 0.35;
    const u = Math.cos(a) * d;
    const v = Math.sin(a) * d;
    return [u, v, 2 - u * 1.1 - v * 1.9 + (q(i + 30) - 0.5) * 1.1];
  });
  const edge = (a) => 0.9 + 0.09 * Math.sin(a * 3 + q(2) * 6) + 0.07 * Math.sin(a * 5 + q(3) * 6) + 0.03 * Math.sin(a * 9 + q(4) * 6);
  const inside = (x, y) => {
    const u = (x - cx) / (w / 2);
    const v = (y - cy) / (h / 2);
    if (y > by) return false;
    return Math.hypot(u, v > 0 ? v * 0.86 : v) < edge(Math.atan2(v, u));
  };
  const faceAt = (x, y) => {
    const u = (x - cx) / (w / 2);
    const v = (y - cy) / (h / 2);
    let best = 0;
    let bd = 9;
    for (let i = 0; i < n; i++) {
      const a = u - F[i][0];
      const b = v - F[i][1];
      const d = a * a + b * b;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  };
  for (let y = Math.floor(cy - h * 0.62); y <= by; y++)
    for (let x = Math.floor(cx - w * 0.62); x <= cx + w * 0.62; x++) {
      if (!inside(x, y)) continue;
      if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) {
        dot(x, y, out);
        continue;
      }
      const f = faceAt(x, y);
      let k = Math.round(F[f][2]);
      if (faceAt(x + 1, y) !== f || faceAt(x, y + 1) !== f) k -= 1;
      else if (faceAt(x - 1, y) !== f || faceAt(x, y - 1) !== f) k += 1;
      const s = hash(x, y, seed);
      if (s < 0.07) k -= 1;
      else if (s > 0.94) k += 1;
      let col = C[clamp(k, 0, 4)];
      if (moss) {
        const top = !inside(x, y - 3 - Math.floor(hash(x >> 1, 1, seed) * 4));
        if (top && hash(x >> 2, 2, seed) < moss) col = MOSS[inside(x, y - 2) ? (s < 0.5 ? 0 : 1) : 2];
      }
      dot(x, y, col);
    }
  return inside;
}

/* ---------- minérios ---------- */
// tons: contorno, escuro, meio, claro, brilho
const GEM = {
  carvao: ["#07090d", "#12161f", "#232a39", "#45506a", "#8796b8"],
  ferro: ["#4a3229", "#8f5a44", "#c08d74", "#e6cdbd", "#ffffff"],
  cobre: ["#5c2410", "#b14a1c", "#ec7434", "#ffb07a", "#ffe6cf"],
  ouro: ["#6b4306", "#b87f0c", "#f0b91f", "#ffe063", "#fffbd6"],
  ametista: ["#32105f", "#6a27b8", "#9b52ec", "#cf9dff", "#f8edff"]
};
function nugget(dot, cx, cy, r, T, seed) {
  for (let y = -r - 1; y <= r + 1; y++)
    for (let x = -r - 1; x <= r + 1; x++) {
      const d = Math.abs(x) * 0.8 + Math.abs(y) + (hash(x, y, seed) - 0.5) * 0.7;
      if (d > r + 0.9) continue;
      const l = -x * 0.8 - y;
      dot(cx + x, cy + y, d > r - 0.1 ? T[0] : l > r * 0.55 ? T[3] : l < -r * 0.4 ? T[1] : T[2]);
    }
  dot(cx - 1, cy - 1, T[4]);
}
// cristal em pé: ponta em cima, lado esquerdo claro
function crystal(dot, x, base, w, h, lean, T) {
  for (let j = 0; j < h; j++) {
    const half = Math.min(w, Math.floor((h - j) * 0.7));
    const X = Math.round(x + lean * j);
    for (let i = -half; i <= half; i++) dot(X + i, base - j, Math.abs(i) === half ? T[0] : i < 0 ? (j > h - w * 2 ? T[4] : T[3]) : i === 0 ? T[2] : T[1]);
  }
}
// veio: risca a rocha em diagonal, engrossando e afinando
function vein(dot, inside, cx, cy, len, slope, T, seed) {
  for (let i = -len; i <= len; i++) {
    const y = cy + i * slope + Math.sin(i * 0.7 + seed) * 1.6;
    const t = 1 + Math.round(hash(i >> 1, seed, 5) * 1.6);
    for (let k = -1; k <= t; k++) {
      const X = Math.round(cx + i);
      const Y = Math.round(y + k);
      if (inside(X, Y) && inside(X, Y + 2) && inside(X + 1, Y) && inside(X - 1, Y)) dot(X, Y, k === -1 || k === t ? T[k < 0 ? 3 : 0] : hash(X, Y, seed) > 0.7 ? T[4] : T[2]);
    }
  }
}
export const ORE_VARIANTS = 4;
/** Rocha da mina, 32 × 32. `v` = 0 a 3: grande, dupla, alta ou baixa com pedrinhas. */
export function oreRock(dot, type, v) {
  const seed = type.charCodeAt(0) * 7 + type.length * 31 + v * 53;
  const C = STONE[type === "pedra" ? [2, 0, 3, 1][v] : type === "carvao" ? [1, 0, 1, 0][v] : type === "ferro" ? [2, 0, 2, 1][v] : [0, 1, 2, 0][v]];
  const D = STONE[[1, 2, 0, 3][v]];
  const m = type === "pedra" ? 0.55 : v === 1 ? 0.35 : 0;
  // sombra no chão
  for (let x = 3; x < 31; x++) for (let y = 29; y < 32; y++) if (((x - 17) / 14) ** 2 + ((y - 29.5) / 2.6) ** 2 < 1) dot(x, y, "rgba(12, 8, 10, 0.4)");
  const parts = [
    [[16, 30, 29, 24]],
    [[20, 28, 21, 23], [10, 30, 18, 15]],
    [[12, 30, 19, 28], [23, 30, 15, 14]],
    [[17, 30, 27, 17], [6, 30, 10, 7], [27, 31, 9, 6]]
  ][v];
  const zones = parts.map(([x, by, w, h], i) => [rock(dot, x, by, w, h, seed + i * 9, i % 2 ? D : C, { moss: m }), x, by, w, h]);
  const T = GEM[type];
  if (!T) return;
  const [inside, x, by, w, h] = zones[0];
  const cy = by - h / 2;
  if (type === "ametista") {
    const list = [[[-7, 12, -0.12], [0, 19, 0], [7, 13, 0.14]], [[-3, 15, -0.1], [4, 18, 0.12]], [[-3, 14, -0.15], [3, 18, 0.05]], [[-8, 10, -0.2], [-1, 16, -0.05], [6, 12, 0.18]]][v];
    list.forEach(([dx, hh, lean], i) => crystal(dot, x + dx, by - 5 - (i % 2) * 2, i % 2 ? 3 : 2, hh, lean, T));
    if (zones[1]) crystal(dot, zones[1][1], zones[1][2] - 3, 2, 8, 0.1, T);
    return;
  }
  if (type === "carvao" || (type === "ouro" && v % 2 === 0)) {
    vein(dot, inside, x, cy + 1, w / 2, v % 2 ? 0.55 : -0.5, T, seed % 13);
    if (type === "carvao") vein(dot, inside, x + 2, cy + 6, w / 3, v % 2 ? 0.4 : -0.35, T, seed % 7);
  }
  zones.forEach(([, zx, zby, zw, zh], z) => {
    const count = z ? 1 : type === "ouro" ? 3 : 4;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * 6.283 + hash(i, seed, 3) * 1.4;
      const d = z ? 0 : 0.24 + hash(i, seed, 4) * 0.12;
      nugget(dot, Math.round(zx + Math.cos(a) * zw * d), Math.round(zby - zh * 0.48 + Math.sin(a) * zh * d), z || zw < 20 ? 2 : 2 + (hash(i, seed, 6) > 0.5 ? 1 : 0), T, seed + i);
    }
  });
  if (type === "cobre") [[-4, 2], [5, -3], [2, 6]].forEach(([a, b]) => { // azinhavre
    dot(Math.round(x + a), Math.round(cy + b), "#3fb39b");
    dot(Math.round(x + a) + 1, Math.round(cy + b), "#2a8a7a");
  });
}
