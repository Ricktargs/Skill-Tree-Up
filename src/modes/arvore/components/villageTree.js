/* =========================================================
   ÁRVORE GIGANTE DA VILA (na paisagem de longe)
   Copa feita de tufos de folhas com luz de cima, galhos grossos
   que se abrem do tronco, escada dando a volta nele e casinhas
   em plataformas ligadas por pontes de corda.
   É pintada num quadro próprio e depois colada no fundo.
========================================================= */
import { softCanvas } from "./artCache.js";
const W = 560;
const H = 480;
const OX = 280; // meio do tronco
const OY = 296; // linha y = 0 do mundo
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

function paint(P) {
  const { buf, clump, lobe, limb, trunk, knot, dot, box, LEAF, finish } = treeTools(P, W, H, OX, OY, 0.2);
  const mid = (y) => Math.sin(y * 0.02 + 0.6) * 6;
  const halfAt = (y) => {
    const t = clamp((y + 92) / 264, 0, 1);
    return 33 - Math.sin(t * Math.PI) * 5 + t ** 3.2 * 46 + (t < 0.12 ? (0.12 - t) * 70 : 0);
  };

  /* ---------- construções ---------- */
  const glow = (x, y, w, h) => {
    box(x - 1, y - 1, w + 2, h + 2, "#4b2e14");
    box(x, y, w, h, "#ffd873", 0.05);
    box(x, y, w, 1, "#fff2bd", 0.05);
    if (w > 3) box(x + Math.floor(w / 2), y, 1, h, "#a8743e");
  };
  const lantern = (x, y) => {
    dot(x, y, "#2b170b");
    dot(x, y + 1, "#2b170b");
    box(x - 1, y + 2, 3, 4, "#ffcf5c", 0.05);
    box(x, y + 3, 1, 2, "#fff6d0", 0.02);
    box(x - 1, y + 6, 3, 1, "#4b2e14");
  };
  const deck = (x0, x1, y) => {
    box(x0, y, x1 - x0, 1, "#d3a064");
    box(x0, y + 1, x1 - x0, 2, "#a8743e");
    box(x0, y + 3, x1 - x0, 1, "#4b2e14");
    for (let x = x0 + 3; x < x1; x += 5) box(x, y + 1, 1, 2, "#6b4423");
    for (let x = x0; x < x1; x += 5) box(x, y - 6, 1, 6, "#8a5a2e");
    box(x0, y - 6, x1 - x0, 1, "#c99257");
    box(x0, y - 3, x1 - x0, 1, "#8a5a2e");
  };
  const brace = (x, y, d) => {
    for (let k = 0; k < 13; k++) box(x + d * k, y + 16 - k, 2, 2, k % 4 ? "#6b4423" : "#8a5a2e");
  };
  // kind: 0 telhado de duas águas, 1 domo, 2 torre
  const house = (cx, y, w, col, kind) => {
    const [dark, base, lit] = col;
    const h = kind === 2 ? 27 : 17;
    const x = cx - Math.floor(w / 2);
    box(x, y - h, w, h, "#e6d3aa");
    box(x + Math.floor(w * 0.68), y - h, Math.ceil(w * 0.32), h, "#bfa67b");
    [0, w - 2].forEach((k) => box(x + k, y - h, 2, h, "#6b4423"));
    box(x, y - Math.floor(h / 2) - 1, w, 1, "#8a5a2e");
    box(x, y - 2, w, 2, "#8b8f98");
    // porta redonda e janelas acesas
    box(cx - 3, y - 9, 6, 9, "#4b2e14");
    box(cx - 2, y - 10, 4, 10, "#8a5a2e");
    dot(cx + 1, y - 5, "#ffd873", 0.05);
    if (w > 19) {
      glow(x + 4, y - 9, 4, 4);
      glow(x + w - 8, y - 9, 4, 4);
    }
    if (kind === 2) {
      glow(cx - 2, y - 22, 4, 5);
      box(x, y - 14, w, 1, "#6b4423");
    }
    // telhado de telhas, com beiral e musgo
    const rh = kind === 2 ? 20 : kind === 1 ? 12 : 13;
    const over = 4;
    for (let j = 0; j < rh; j++) {
      const t = (j + 1) / rh;
      const hw = Math.round((w / 2 + over) * (kind === 1 ? Math.sqrt(1 - (1 - t) ** 2) : kind === 2 ? t ** 1.35 : t));
      for (let i = -hw; i <= hw; i++) {
        const row = Math.floor(j / 3);
        let cc = i > hw * 0.35 ? dark : i < -hw * 0.4 && j % 3 === 0 ? lit : base;
        if ((i + row * 2 + 300) % 4 === 0 && j % 3 === 2) cc = dark;
        if (j === rh - 1) cc = "#3b2110";
        if (P.snow ? j < rh * 0.55 && hash(i, j, 4) > 0.12 : j < 4 && hash(cx + i, j, 8) > 0.62) cc = P.snow ? "#ffffff" : P.leaf[2];
        dot(cx + i, y - h - rh + 1 + j, cc);
      }
    }
    if (kind !== 1) {
      box(cx, y - h - rh - 4, 1, 5, "#6b4423");
      if (kind === 2) box(cx + 1, y - h - rh - 4, 5, 3, lit);
    } else {
      box(cx + 5, y - h - rh, 4, 7, "#7f8590");
      box(cx + 4, y - h - rh - 1, 6, 1, "#4b4f58");
    }
  };
  const RED = ["#7c2415", "#b43a20", "#e0653a"];
  const BLUE = ["#1f3a7a", "#2f59b0", "#5f8be0"];
  const TEAL = ["#125047", "#1f7d6c", "#46b39a"];
  const GOLD = ["#7a4a12", "#b9771d", "#e8ab42"];
  const PLUM = ["#4d2468", "#75389c", "#a566cc"];
  const bridge = (x0, y0, x1, y1, sag) => {
    const n = Math.abs(x1 - x0);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = x0 + ((x1 - x0) * i) / n;
      const y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag;
      if (i % 3 !== 2) box(x, y, 1, 2, i % 6 < 3 ? "#a8743e" : "#c99257");
      else dot(x, y + 1, "#4b2e14");
      dot(x, y - 6, "#d8b884");
      if (i % 6 === 0) box(x, y - 5, 1, 5, "#8f7350");
    }
  };
  const garland = (x0, y0, x1, y1, sag) => {
    const n = Math.abs(x1 - x0);
    const cols = ["#ffe28a", "#ffb86b", "#fff3c4"];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = x0 + ((x1 - x0) * i) / n;
      const y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag;
      dot(x, y, "#4b2e14");
      if (i % 7 === 3) box(x, y + 1, 2, 2, cols[(i / 7) % 3 | 0], 0.02);
    }
  };

  /* ---------- montagem, de trás para a frente ---------- */
  // folhagem do fundo, mais escura e azulada
  [[-120, -118, 80, 44], [125, -122, 80, 44], [0, -150, 150, 70], [-60, -90, 60, 24], [62, -92, 60, 24]].forEach(([x, y, a, b], i) => lobe(x, y, a, b, 41 + i, 0.32, -1.5));
  // galhos de baixo, com as casinhas
  limb([[-18, 98], [-60, 86], [-92, 92], [-138, 74]], 12, 4, 6);
  limb([[20, 72], [62, 58], [98, 62], [150, 42]], 12, 4, 7);
  limb([[-16, 26], [-60, 10], [-96, 16], [-150, -6]], 11, 4, 8);
  limb([[16, -4], [54, -20], [88, -14], [132, -34]], 10, 4, 9);
  trunk(-66, 176, halfAt, mid);
  // galhos que sustentam a copa, abrindo do alto do tronco
  limb([[-2, -52], [-2, -100], [4, -140], [2, -200]], 19, 6, 10);
  limb([[-13, -34], [-30, -98], [-105, -98], [-172, -132]], 17, 5, 2);
  limb([[14, -34], [34, -100], [110, -100], [178, -138]], 17, 5, 3);
  limb([[-9, -44], [-20, -130], [-66, -150], [-92, -205]], 16, 5, 4);
  limb([[8, -44], [20, -130], [64, -156], [98, -208]], 16, 5, 5);
  [[-1, 66], [1, 74], [-1, 34], [1, 40]].forEach(([d, x], i) => limb([[d * (x - 24), 112], [d * x, 140], [d * (x + 22), 160], [d * (x + 62), 174]], 13, 4, 12 + i));

  // escada em volta do tronco (só a parte da frente aparece)
  [[112, 62], [52, 6], [-6, -46]].forEach(([ya, yb], n) => {
    const d = n % 2 ? -1 : 1;
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const y = Math.round(ya + (yb - ya) * t);
      const hw = halfAt(y) + 4;
      const x = Math.round(mid(y) + d * (-hw + t * hw * 2));
      box(x - 4, y + 2, 9, 2, "#2b170b");
      box(x - 4, y, 9, 2, "#a8743e");
      box(x - 4, y - 1, 9, 1, "#dbab6d");
      box(x, y - 8, 1, 7, "#6b4423");
      if (i < 14) {
        const y2 = Math.round(ya + ((yb - ya) * (i + 1)) / 14);
        const x2 = mid(y2) + d * (-(halfAt(y2) + 4) + ((i + 1) / 14) * (halfAt(y2) + 4) * 2);
        for (let k = 0; k <= 8; k++) dot(x + ((x2 - x) * k) / 8, y - 8 + ((y2 - y) * k) / 8, "#c99257");
      }
      if (i % 5 === 2) lantern(x, y - 14);
    }
  });
  knot(-9, 76, 5, 6);
  knot(12, 26, 6, 7);
  knot(-10, -18, 5, 6);
  knot(14, 96, 4, 5);

  // vila: plataformas, casas, pontes
  const stage = (x0, x1, y, list) => {
    brace(x0 + 5, y + 3, 1);
    brace(x1 - 6, y + 3, -1);
    list.forEach(([x, w, col, kind]) => house(x, y, w, col, kind));
    deck(x0, x1, y);
  };
  stage(-152, -82, 68, [[-133, 24, RED, 0], [-101, 17, GOLD, 1]]);
  stage(86, 164, 38, [[107, 22, TEAL, 0], [142, 18, PLUM, 2]]);
  stage(-166, -92, -12, [[-147, 17, BLUE, 2], [-115, 24, GOLD, 0]]);
  stage(70, 146, -38, [[91, 18, RED, 1], [122, 22, BLUE, 0]]);
  bridge(-82, 70, -34, 60, 6);
  bridge(86, 40, 32, 52, 6);
  bridge(-92, -10, -33, 2, 7);
  bridge(70, -36, 32, -30, 4);
  garland(-92, -20, -36, -40, 12);
  garland(70, -48, 36, -58, 8);
  [[-120, 74], [128, 46], [-104, -4], [96, -30], [152, 46], [-146, 74]].forEach(([x, y]) => lantern(x, y));

  // a copa, dos tufos de cima para os da frente
  lobe(0, -212, 104, 62, 3, 0.2, 0.15);
  lobe(-92, -186, 82, 52, 5, 0.2, 0.1);
  lobe(94, -190, 84, 52, 7, 0.2, 0);
  lobe(-172, -140, 62, 38, 9, 0.2, 0);
  lobe(176, -144, 62, 38, 11, 0.2, -0.1);
  lobe(-44, -146, 74, 40, 13, 0.2, -0.15);
  lobe(50, -148, 76, 40, 15, 0.2, -0.2);
  lobe(-118, -118, 48, 24, 17, 0.2, -0.2);
  lobe(122, -122, 48, 24, 19, 0.2, -0.3);

  // casinhas aninhadas na copa, com folhas na frente
  [[-62, -150, 20, TEAL, 0], [70, -158, 20, GOLD, 1], [4, -186, 16, RED, 2], [-150, -128, 16, PLUM, 1]].forEach(([x, y, w, col, kind], i) => {
    house(x, y, w, col, kind);
    deck(x - Math.floor(w / 2) - 7, x + Math.floor(w / 2) + 8, y);
    lantern(x + Math.floor(w / 2) + 5, y - 13);
    [-1, 0, 1].forEach((k) => clump(x + k * 15, y + 14 + (k ? 0 : 3), 11, -0.35, i * 9 + k, 0.2));
  });

  // cipós pendurados embaixo da copa
  [[-196, -112, 34], [-178, -106, 20], [-136, -96, 26], [-84, -104, 40], [-70, -106, 24], [-22, -116, 30], [30, -118, 22], [84, -104, 36], [98, -102, 20], [146, -102, 34], [192, -116, 30], [206, -118, 18]].forEach(([x, y, len], i) => {
    for (let k = 0; k < len; k++) {
      const vx = x + Math.round(Math.sin(k * 0.24 + i) * 1.6);
      dot(vx, y + k, LEAF[1]);
      if (k % 3 === 0) dot(vx + (k % 2 ? 1 : -1), y + k, LEAF[2]);
      if (k % 5 === 1) dot(vx + (k % 2 ? -1 : 1), y + k, LEAF[3]);
    }
    if (i % 3 === 0) lantern(x + Math.round(Math.sin(len * 0.24 + i) * 1.6), y + len);
  });
  // flores da primavera e luzinhas na copa
  for (let i = 0; i < 150; i++) {
    const x = Math.round((hash(i, 1, 21) - 0.5) * 440);
    const y = Math.round(-120 - hash(i, 2, 22) * 150);
    const at = buf[(y + OY) * W + x + OX];
    if (!at || !buf[(y - 5 + OY) * W + x + OX]) continue;
    if (i % 5 === 0) dot(x, y, "#fff3b0", 0);
    else if (P.bloom && i % 2) box(x, y, 2, 2, P.bloom, 0.12);
  }
  return finish();
}

const CACHE = new Map();
export function drawVillageTree(g, cx, P) {
  if (!CACHE.has(P)) CACHE.set(P, paint(P));
  g.drawImage(CACHE.get(P), Math.round(cx) - OX, -OY);
}
