/* =========================================================
   FERRAMENTAS DE ÁRVORE GRANDE
   Copa feita de tufos de folhas com luz de cima, galhos grossos
   e tronco com casca. Quem usa: a árvore-casa, a copa e o Jabu.
========================================================= */
import { softCanvas } from "./artCache.js";
const BARK = ["#2b170b", "#3f2512", "#573619", "#714a26", "#8f6236", "#b0814b"];

export const hash = (x, y, s = 0) => {
  let h = Math.imul(x + 374, 374761393) ^ Math.imul(y + 911, 668265263) ^ Math.imul(s + 7, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Quadro próprio com as ferramentas de pintar a árvore (folhas, galhos, tronco). */
export function treeTools(P, W, H, OX, OY, haze, bark = BARK, mix = null) {
  const { c, g } = softCanvas(W, H);
  const img = g.createImageData(W, H);
  const buf = new Uint32Array(img.data.buffer);
  const cache = new Map();
  // a distância puxa as cores para o azul do céu
  const ink = (hex, k = haze) => {
    const key = hex + k;
    if (!cache.has(key)) {
      const n = parseInt(hex.slice(1), 16);
      const mix = (v, t) => Math.round(v + (t - v) * k);
      cache.set(key, ((255 << 24) | (mix(n & 255, 220) << 16) | (mix((n >> 8) & 255, 190) << 8) | mix((n >> 16) & 255, 150)) >>> 0);
    }
    return cache.get(key);
  };
  const dot = (x, y, hex, k) => {
    x = Math.round(x) + OX;
    y = Math.round(y) + OY;
    if (x >= 0 && y >= 0 && x < W && y < H) buf[y * W + x] = ink(hex, k);
  };
  const box = (x, y, w, h, hex, k) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x + i, y + j, hex, k);
  };
  const LEAF = [P.snow ? "#17362a" : null, P.leaf[0], P.leaf[1], P.leaf[2], P.leaf[3]];
  if (!LEAF[0]) {
    const n = parseInt(P.leaf[0].slice(1), 16);
    const d = (v) => Math.round(v * 0.68);
    LEAF[0] = `#${((1 << 24) | (d((n >> 16) & 255) << 16) | (d((n >> 8) & 255) << 8) | d(n & 255)).toString(16).slice(1)}`;
  }

  /* ---------- folhas ---------- */
  // `mix`: cada tufo escolhe a cor pelo lugar dele na copa (a árvore-casa junta mangueira e ipê)
  const clump = (cx, cy, R, light, seed, k) => {
    const L = mix ? mix.pick(cx, cy, hash(Math.round(cx), Math.round(cy), 8)) : LEAF;
    for (let dy = -R - 4; dy <= R + 4; dy++) {
      for (let dx = -R - 4; dx <= R + 4; dx++) {
        const d = Math.hypot(dx, dy * 1.12);
        if (d > R + 4) continue;
        const a = Math.atan2(dy, dx);
        const edge = R * (1 + 0.08 * Math.sin(a * 5 + seed) + 0.05 * Math.sin(a * 9 + seed * 2)) + (hash(Math.floor((cx + dx) / 2), Math.floor((cy + dy) / 2), seed) - 0.5) * 3.4;
        if (d > edge) continue;
        const X = Math.round(cx + dx);
        const Y = Math.round(cy + dy);
        // luz vem de cima e da esquerda; a parte de baixo do tufo fica escura
        let v = 1.75 + (-dx * 0.55 - dy * 1.15) / R + light;
        v += (hash(X >> 1, Y >> 1, 3) - 0.5) * 0.85;
        if (d > edge - 1.6 && dy > 0) v -= 0.8;
        let t = clamp(Math.round(v), 0, 4);
        if (P.snow && t === 4 && dy > -R * 0.25) t = 3;
        dot(X, Y, L[t], k);
      }
    }
  };
  // um lóbulo da copa: tufos de cima para baixo, os de baixo por cima
  const lobe = (cx, cy, rx, ry, seed, k, shade = 0, S = 1) => {
    const list = [];
    const n = Math.round((rx * ry) / 150 / (S * S));
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + seed;
      const q = Math.sqrt((i + 0.5) / n);
      const y = Math.sin(a) * q;
      // embaixo a copa é mais reta
      list.push([cx + Math.cos(a) * q * rx, cy + (y > 0 ? y * 0.62 : y) * ry, (11 + hash(i, seed, 5) * 9) * S, y, Math.cos(a) * q]);
    }
    list.sort((a, b) => a[1] - b[1]);
    list.forEach(([x, y, R, v, u], i) => clump(x, y, Math.round(R), -v * 0.95 - u * 0.4 - 0.15 + shade, seed * 31 + i, k));
  };

  /* ---------- madeira ---------- */
  // galho: curva com luz em cima e sombra embaixo
  const limb = (pts, r0, r1, seed = 1, k) => {
    const [a, b, d, e] = pts;
    const len = Math.hypot(e[0] - a[0], e[1] - a[1]) * 2.4;
    let last = a;
    for (let i = 1; i <= len; i++) {
      const t = i / len;
      const m = 1 - t;
      const q = [0, 1].map((n) => m * m * m * a[n] + 3 * m * m * t * b[n] + 3 * m * t * t * d[n] + t * t * t * e[n]);
      const dx = q[0] - last[0];
      const dy = q[1] - last[1];
      const L = Math.hypot(dx, dy) || 1;
      let nx = -dy / L;
      let ny = dx / L;
      if (ny > 0 || (Math.abs(ny) < 0.25 && nx > 0)) {
        nx = -nx;
        ny = -ny;
      }
      const R = r0 + (r1 - r0) * t;
      for (let o = -R; o <= R; o += 0.5) {
        const u = o / R; // 1 = lado da luz
        let v = 2.2 + u * 1.7 + (Math.sin(o * 1.7 + t * 9 + seed) > 0.72 ? -1 : 0) + (hash(Math.round(q[0] / 3), Math.round(o), seed) - 0.5) * 0.9;
        if (u < -0.82) v = 0;
        dot(q[0] + nx * o, q[1] + ny * o, bark[clamp(Math.round(v), 0, 5)], k);
      }
      last = q;
    }
  };
  const trunk = (y0, y1, halfAt, mid) => {
    for (let y = y0; y < y1; y++) {
      const hw = Math.round(halfAt(y) + Math.sin(y * 0.16) * 0.9);
      const m = mid(y);
      for (let dx = -hw; dx <= hw; dx++) {
        const u = dx / hw;
        const round = Math.asin(clamp(u, -1, 1)); // cilindro
        // veios torcidos
        const vein = Math.sin(round * 8.5 + y * 0.028 + Math.sin(y * 0.05 + round * 2) * 0.9);
        let v = 3.5 - Math.max(0, u + 0.25) * 2.9 - Math.max(0, -u - 0.7) * 4;
        if (vein > 0.8) v -= 1.7;
        else if (vein > 0.55) v += 0.9;
        v += (hash(dx, y >> 2, 9) - 0.5) * 0.8;
        if (y < y0 + 26) v -= (y0 + 26 - y) * 0.035; // sombra da copa
        if (Math.abs(dx) >= hw - 1) v = 0;
        dot(m + dx, y, bark[clamp(Math.round(v), 0, 5)]);
      }
    }
  };
  const knot = (x, y, w, h) => {
    for (let dy = -h - 3; dy <= h + 3; dy++)
      for (let dx = -w - 3; dx <= w + 3; dx++) {
        const d = Math.hypot(dx / (w + 3), dy / (h + 3));
        if (d > 1) continue;
        const inn = Math.hypot(dx / w, dy / h);
        dot(x + dx, y + dy, inn < 0.86 ? (dy > h * 0.2 ? "#ffd98a" : "#f7b84a") : inn < 1.05 ? bark[0] : dy < 0 ? bark[4] : bark[1], inn < 0.86 ? 0.05 : undefined);
      }
    for (let j = -h; j <= h; j++) if (Math.abs(j) < h * 0.9) dot(x, y + j, bark[1]);
    for (let i = -w + 1; i < w; i++) dot(x + i, y, bark[1]);
  };

  const finish = () => {
    g.putImageData(img, 0, 0);
    return c;
  };
  // já tem pintura neste ponto?
  const has = (x, y) => {
    x = Math.round(x) + OX;
    y = Math.round(y) + OY;
    return x >= 0 && y >= 0 && x < W && y < H && buf[y * W + x] !== 0;
  };
  return { buf, has, clump, lobe, limb, trunk, knot, dot, box, LEAF, finish };
}

