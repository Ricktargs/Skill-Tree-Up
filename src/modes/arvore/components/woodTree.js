/* =========================================================
   ÁRVORES DE CORTE DA MADEIREIRA (broto, jovem e adulta)
   A mesma copa de tufos da mata do fundo, com o tronco do toco:
   quando a árvore cai, a base que sobra combina com ela.
========================================================= */
import { softCanvas } from "./artCache.js";
import { leafCrown, seasonOf } from "./clearing.js";
import { LEAVES, PETALS, blend } from "./treeTones.js";
import { PAL, px, rect } from "./pixelWorld.js";
import { OUT, barkOf } from "./stumps.js";
import { coconutTree } from "./coconutTree.js";
import { hash } from "./villageTree.js";

export const WOOD_W = 116;
export const WOOD_H = 140;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// jeito de cada uma: folhas, altura do tronco, largura dele e tamanho da copa
const KIND = {
  mangueira: { trunk: 27, w: 8, rx: 30, ry: 20 },
  "pinheiro-bravo": { trunk: 24, w: 6, rx: 20, ry: 17 },
  "pau-ferro": { trunk: 52, w: 5, rx: 30, ry: 12 },
  jabuticabeira: { trunk: 40, w: 4, rx: 27, ry: 16 },
  macieira: { trunk: 30, w: 7, rx: 25, ry: 18 },
  ipe: { trunk: 38, w: 7, rx: 25, ry: 18 },
  "ipe-roxo": { trunk: 38, w: 7, rx: 26, ry: 18 }
};
/** Tons da folhagem na estação (escuro → claro) e os tufos de outra cor. */
const foliage = (type, P) => LEAVES[type][seasonOf(P)];
export const leavesFor = (type, P) => foliage(type, P).leaf;
// pétalas (primavera) ou folhas (outono) caídas em volta do tronco
function fallen(g, bx, by, rx, type, P) {
  const season = seasonOf(P);
  const L = leavesFor(type, P);
  const cols = season === "outono" ? [L[3], L[2], L[4]] : season === "primavera" && PETALS[type] ? [PETALS[type]] : null;
  if (cols) for (let i = 0; i < 15; i++) rect(g, Math.round(bx + (hash(i, 3, 91) - 0.5) * rx * 2.1), by - 1 + (i % 3), 2, 1, cols[i % cols.length]);
}

/** A árvore-casa é uma mangueira com ipê-amarelo: folhas, casca e onde fica cada cor. */
const withSnow = (L, P) => (P.snow ? [...L.slice(0, 4), "#eef5f9"] : L);
export const mangoPal = (P) => ({ ...P, leaf: withSnow(leavesFor("mangueira", P), P).slice(1), bloom: seasonOf(P) === "primavera" && "#f2dca0" });
export const mangoBark = () => ["#231911", ...barkOf("mangueira")];
/** Mistura da copa: manchas douradas de ipê, com um tom do meio na passagem para o verde da mangueira. */
export function homeMix(P) {
  const green = withSnow(leavesFor("mangueira", P), P);
  const gold = withSnow(leavesFor("ipe", P), P);
  const mid = green.map((c, i) => blend(c, gold[i], 0.45));
  const at = (x, y) => 0.5 + 0.5 * Math.sin(x * 0.019 + 0.6 + Math.sin(y * 0.028 + x * 0.004) * 1.3) * Math.cos(y * 0.021 - x * 0.0075);
  // k = sorteio de cada tufo, para as manchas não terem uma borda certinha
  return { green, mid, gold, pick: (x, y, k = 0.5) => { const v = at(x, y) + (k - 0.5) * 0.34; return v > 0.64 ? gold : v > 0.42 ? mid : green; } };
}

function trunk(g, bx, by, h, w, type) {
  const B = barkOf(type);
  const seed = type.length;
  const flare = Math.max(2, Math.round(w * 0.7));
  const half = (y) => w + (y > by - flare * 1.6 ? Math.round(((y - by + flare * 1.6) / (flare * 1.6)) ** 1.6 * flare) : 0);
  for (let y = by - h; y <= by; y++) {
    const m = half(y);
    for (let x = -m; x <= m; x++) {
      if (w > 4 && y > by - 2 && [-5, 1, 6].includes(x)) continue; // vãos entre as raízes
      const u = x / m;
      const groove = hash(Math.round(u * 6), y >> 2, seed);
      let k = 3 - Math.max(0, u + 0.2) * 2.4 - Math.max(0, -u - 0.75) * 4;
      if (groove < 0.28) k -= 1.2;
      else if (groove > 0.82) k += 0.8;
      if (y < by - h * 0.62) k -= 1; // sombra da copa
      px(g, bx + x, y, Math.abs(x) === m || y === by ? OUT : B[clamp(Math.round(k), 0, 4)]);
    }
  }
  // pau-ferro: casca lisa que descama em manchas verdes, cinza e cor de canela
  if (type === "pau-ferro") for (let n = 0; n < h / 4; n++) {
    const y = by - 3 - n * 4 - Math.round(hash(n, 1, 7) * 2);
    const x = bx - w + 1 + Math.round(hash(n, 2, 7) * (w * 1.3));
    const c = ["#7f8f6a", "#a9805a", "#6f7a72", "#c3a47c"][Math.floor(hash(n, 3, 7) * 4)];
    rect(g, x, y, Math.max(1, Math.round(w * 0.5)), 2, c);
    px(g, x + 1, y - 1, c);
  }
}
// jabuticabeira: três troncos finos que se abrem desde o chão
const STEMS = [[-2, -17, 3], [2, 16, 3], [0, 1, 4]];
const stemX = ([from, to], k) => from + (to - from) * k ** 1.25 + Math.sin(k * 5 + to) * 1.2;
function stems(g, bx, by, h, s) {
  const B = barkOf("jabuticabeira");
  STEMS.forEach((S) => {
    for (let y = 0; y <= h; y++) {
      const k = y / h;
      const x = bx + stemX(S, k) * s;
      const w = Math.max(1, Math.round((S[2] * (1.15 - k * 0.45) + (y < 4 ? (4 - y) * 0.7 : 0)) * s));
      for (let d = -w; d <= w; d++) {
        const u = d / w;
        const spot = hash(Math.round(x + d) >> 1, y >> 1, 17);
        px(g, Math.round(x + d), by - y, Math.abs(d) === w || y === 0 ? OUT : B[clamp(Math.round((u < -0.3 ? 3 : u < 0.4 ? 2 : 1) + (spot > 0.82 ? 1 : spot < 0.18 ? -1 : 0) - (k > 0.75 ? 1 : 0)), 0, 4)]);
      }
    }
  });
}

/* ---------- frutas e flores: ficam numa parte separada, para sumirem quando são colhidas ---------- */
const FRUIT = {
  macieira(g, x, y) {
    rect(g, x - 1, y - 2, 4, 5, "#7a1a22");
    rect(g, x - 2, y - 1, 6, 3, "#7a1a22");
    rect(g, x - 1, y - 1, 4, 3, "#d63a3f");
    px(g, x - 1, y - 1, "#ff9a94");
    px(g, x + 1, y - 3, "#4b2e14");
  },
  // manga-rosa: verde em cima, laranja e vermelha embaixo, pendurada no cabinho
  mangueira(g, x, y) {
    rect(g, x, y - 5, 1, 3, "#6d7f2e");
    ["01110", "12331", "12341", "15541", "15661", "01661", "00110"].forEach((row, j) => [...row].forEach((c, i) => +c && px(g, x - 2 + i, y - 2 + j, [0, "#6b2413", "#fff0a0", "#e9c440", "#d9a52c", "#f0913a", "#dc4f36"][+c])));
  },
  // jabuticaba: bolinha preta com brilho, grudada no tronco
  jabuticabeira(g, x, y) {
    rect(g, x - 1, y, 3, 1, "#120a1a");
    rect(g, x, y - 1, 1, 3, "#120a1a");
    [[-1, 1], [1, -1], [1, 1]].forEach(([a, b]) => px(g, x + a, y + b, "#2a1838"));
    px(g, x, y, "#2f1c42");
    px(g, x - 1, y - 1, "#a58ac0");
  },
  // pinheiro-bravo: a frutinha roxa com a semente verde na ponta
  "pinheiro-bravo"(g, x, y) {
    rect(g, x - 1, y - 1, 3, 3, "#4a1440");
    rect(g, x - 1, y - 1, 2, 2, "#a03a8c");
    px(g, x - 1, y - 1, "#e79ad4");
    rect(g, x, y + 2, 2, 2, "#5f8f3a");
    px(g, x, y + 2, "#b6dd74");
  }
};
const HANG = {
  macieira: [[-26, 3], [-13, -9], [2, 5], [15, -8], [27, 4], [-5, -21], [12, 13], [-18, 15]],
  mangueira: [[-33, 13], [-21, 5], [-9, 19], [3, 8], [15, 20], [27, 9], [36, 15], [-15, -10], [12, -9]],
  "pinheiro-bravo": [[-19, 14], [-8, 20], [6, 15], [18, 18], [-14, 0], [2, 1], [15, 3], [-7, -14], [8, -13], [0, -28], [-3, -42]]
};
function bloom(g, tufts, petal, core, per) {
  tufts.forEach(([x, y, R], n) => {
    for (let q = 0; q < per; q++) {
      const X = Math.round(x + (hash(n, q, 71) - 0.6) * R * 1.1);
      const Y = Math.round(y + (hash(n, q, 72) - 0.65) * R);
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([a, b]) => px(g, X + a, Y + b, petal));
      px(g, X, Y, core);
    }
  });
}

/** Ipê-roxo grande do caminho da vila. part: "all", "bare" (sem flores) ou "fruit" (só as flores). Base em (largura / 2, altura - 4). */
export function purpleTree(P, part = "all") {
  const { c, g } = softCanvas(150, 146);
  const bx = 75;
  const by = 142;
  g.fillStyle = "rgba(16, 14, 30, 0.34)";
  for (let y = -3; y <= 3; y++) {
    const m = Math.round(46 * Math.sqrt(1 - (y / 3.6) ** 2));
    g.fillRect(bx - m, by - 1 + y, m * 2, 1);
  }
  trunk(g, bx, by, 62, 10, "ipe-roxo");
  const { leaf: L, alt } = foliage("ipe-roxo", P);
  const tufts = leafCrown(g, bx, by - 84, 51, 35, 14, L, 5, alt);
  tufts.forEach(([x, y, R]) => {
    if (P.snow && y < by - 82) for (let dx = -Math.round(R * 0.7); dx <= R * 0.7; dx++) rect(g, Math.round(x) + dx, Math.round(y - Math.sqrt(R * R - dx * dx) / 1.12), 1, 2, "#e8e6f5");
  });
  fallen(g, bx, by, 46, "ipe-roxo", P);
  // pétalas caídas na grama
  [[-40, 0], [-22, 2], [30, 1], [44, -1], [18, 2]].forEach(([x, y]) => rect(g, bx + x, by + y - 1, 2, 1, "#8b93dc"));
  if (part === "bare") return c;
  const out = part === "fruit" ? softCanvas(150, 146) : { c, g };
  bloom(out.g, tufts, "#a98be0", "#e4d6ff", 3);
  return out.c;
}

/**
 * Desenha na tela (WOOD_W × WOOD_H) com a base em (WOOD_W / 2, WOOD_H - 4). s = tamanho (1 = adulta).
 * `loaded` = já dá frutas (as pequenas, de vaso, também). part: "all" (com frutas ou flores), "bare" (já colhida) ou "fruit" (só as frutas ou flores).
 */
export function woodTree(type, season, s, part = "all", loaded = s >= 0.9) {
  if (type === "coqueiro") return coconutTree(WOOD_W, WOOD_H, PAL[season] ? season : "verao", s, part, loaded);
  const P = PAL[season] || PAL.verao;
  const K = KIND[type];
  const { c, g } = softCanvas(WOOD_W, WOOD_H);
  const bx = WOOD_W / 2;
  const by = WOOD_H - 4;
  const seed = type.length * 3 + 2;
  const { leaf: L, alt } = foliage(type, P);
  const k = s * 1.25; // 25% maior que as da mata
  const h = Math.round(K.trunk * s);
  const w = Math.max(1, Math.round(K.w * s));
  const ry = K.ry * k;
  const cy = by - h - ry * 0.72;
  g.fillStyle = "rgba(20, 24, 10, 0.32)";
  for (let y = -3; y <= 3; y++) {
    const m = Math.round(K.rx * k * 0.85 * Math.sqrt(1 - (y / 3.6) ** 2));
    g.fillRect(bx - m, by - 1 + y, m * 2, 1);
  }
  if (s > 0.7) fallen(g, bx, by, K.rx * k, type, P);
  if (type === "jabuticabeira") stems(g, bx, by, Math.round(h + ry * 0.7), s);
  else {
    trunk(g, bx, by, Math.round(h + ry * 0.7), w, type);
    // dois galhos entrando na copa (no pau-ferro eles abrem mais, como um guarda-sol)
    const reach = type === "pau-ferro" ? 17 : 9;
    if (s > 0.55) [[-1, 0.92], [1, 0.8]].forEach(([d, at]) => {
      for (let q = 0; q < reach * s; q++) rect(g, bx + d * (w + q) - (d < 0 ? 1 : 0), Math.round(by - h * at - q * 0.9), 2, 3, barkOf(type)[d < 0 ? 2 : 1]);
    });
  }
  let tufts = leafCrown(g, bx, cy, K.rx * k, ry, (type === "pau-ferro" ? 7.5 : 9) * k, L, seed, alt);
  if (type === "pinheiro-bravo") {
    // copa alta, que vai afinando para cima, com folhas finas e compridas
    tufts = [...tufts, ...leafCrown(g, bx, cy - 23 * k, 13 * k, 13 * k, 8 * k, L, seed + 1), ...leafCrown(g, bx, cy - 41 * k, 5 * k, 8 * k, 6 * k, L, seed + 2)];
    tufts.forEach(([x, y, R], n) => {
      for (let q = 0; q < 5; q++) {
        const X = Math.round(x + (hash(n, q, 61) - 0.55) * R * 1.4);
        const Y = Math.round(y + (hash(n, q, 62) - 0.6) * R * 1.2);
        const d = hash(n, q, 63) < 0.5 ? 1 : -1;
        for (let i = 0; i < 4; i++) px(g, X + i * d, Y + i, L[i < 2 ? 4 : 3]);
        px(g, X, Y + 1, L[0]);
      }
    });
  }
  // pau-ferro: folhinhas miúdas e uns cachinhos amarelos
  if (type === "pau-ferro" && !P.snow) tufts.forEach(([x, y, R], n) => {
    for (let q = 0; q < 7; q++) rect(g, Math.round(x + (hash(n, q, 51) - 0.5) * R * 1.7), Math.round(y + (hash(n, q, 52) - 0.5) * R * 1.4), 2, 1, L[q % 3 ? 0 : 4]);
    if (n % (seasonOf(P) === "primavera" ? 1 : 3) === 0 && s > 0.9 && seasonOf(P) !== "outono") [[0, 0], [1, 0], [0, 1], [2, 1]].forEach(([a, b]) => px(g, Math.round(x) + a, Math.round(y - R * 0.5) + b, "#ffd84a"));
  });
  // florada da primavera (enfeite: não se colhe): cachos na mangueira e flores brancas nos galhos da jabuticabeira
  if (seasonOf(P) === "primavera" && s > 0.7) {
    if (type === "mangueira") tufts.forEach(([x, y, R], n) => n % 2 && [[0, 0], [-1, 1], [1, 1], [0, 2], [-2, 3], [2, 3], [0, 4]].forEach(([a, b]) => px(g, Math.round(x + a), Math.round(y - R * 0.6 + b), b % 2 ? "#e6b98c" : PETALS.mangueira)));
    if (type === "jabuticabeira") STEMS.forEach((S, n) => { for (let y = 8; y < h; y += 4) px(g, Math.round(bx + stemX(S, y / Math.round(h + ry * 0.7)) + (hash(y, n, 95) - 0.5) * 6), by - y, "#ffffff"); });
  }
  if (P.snow) {
    // neve pousada em cima dos tufos
    tufts.filter(([, y]) => y < cy + 2).forEach(([x, y, R]) => {
      for (let dx = -Math.round(R * 0.7); dx <= R * 0.7; dx++) {
        const top = Math.round(y - Math.sqrt(R * R - dx * dx) / 1.12);
        rect(g, Math.round(x) + dx, top, 1, 2 + Math.round(hash(Math.round(x) + dx, 1, 4) * 1.6), dx < R * 0.2 ? "#ffffff" : "#dbe7ee");
      }
    });
  }
  if (part === "bare" || !loaded) return c;
  const out = part === "fruit" ? softCanvas(WOOD_W, WOOD_H) : { c, g };
  if (HANG[type]) HANG[type].forEach(([x, y], n) => (s >= 0.9 || n % 2 === 0) && FRUIT[type](out.g, Math.round(bx + x * s), Math.round(cy + y * s)));
  else if (type === "jabuticabeira") {
    // cachos espalhados pelos troncos, como na árvore de verdade
    STEMS.forEach((S, n) => {
      for (let y = 5; y < h * 0.98; y += 3) {
        const side = hash(y, n, 81);
        if (side < 0.32) continue;
        FRUIT[type](out.g, Math.round(bx + stemX(S, y / Math.round(h + ry * 0.7)) + (side - 0.55) * 7), by - y);
      }
    });
  } else if (type === "ipe") bloom(out.g, tufts, "#fff3b0", "#c2670c", 2);
  else if (type === "ipe-roxo") bloom(out.g, tufts, "#a98be0", "#e4d6ff", 2);
  return out.c;
}
