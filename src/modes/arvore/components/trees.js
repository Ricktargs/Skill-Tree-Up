/* =========================================================
   ÁRVORES (madeireira e a mata em volta da horta)
   6 tipos, em 4 fases mais o toco. A mata do fundo é um desenho
   que se repete para todos os lados.
========================================================= */
import { PAL, disc, px, rect, rng } from "./pixelWorld.js";
import { canopyTile } from "./clearing.js";
import { drawSapling, drawStump } from "./stumps.js";
import { seasonImg, skinImg } from "../../../shared/skins.js";

export const FT = 32; // quadradinho dos mapas vistos de cima
export const TREE_TYPES = ["carvalho", "pinheiro", "betula", "cerejeira", "macieira", "ipe"];

function mk(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  return { c, g };
}

const BARK = ["#3d2412", "#4e2f17", "#6b4423", "#7d5130", "#946238"];
function treeColors(type, P) {
  const snow = Boolean(P.snow);
  switch (type) {
    case "pinheiro":
      return { leaf: ["#0f3b33", "#175345", "#237357", "#3f9a68", "#83cf8e"], bark: BARK };
    case "betula":
      return { leaf: snow ? P.leaf : ["#4d7c0f", "#65a30d", "#84cc16", "#bef264"], bark: ["#57534e", "#a8a29e", "#d6d3d1", "#e7e5e4", "#f5f5f4"] };
    case "cerejeira":
      return { leaf: snow ? P.leaf : ["#be185d", "#db2777", "#f472b6", "#fbcfe8"], bark: BARK };
    case "macieira":
      return { leaf: P.leaf, bark: BARK, fruit: snow ? null : "#dc2626" };
    case "ipe":
      return { leaf: snow ? P.leaf : ["#a16207", "#ca8a04", "#facc15", "#fef08a"], bark: BARK };
    default:
      return { leaf: P.leaf, bark: BARK };
  }
}
// tronco com casca listrada e raízes (como a árvore-casa)
function trunk(g, bx, by, h, w, bark, roots) {
  for (let y = 0; y < h; y++) {
    const hw = Math.round(w / 2 + (y > h - 5 ? (y - (h - 5)) * 0.8 : 0));
    for (let x = -hw; x <= hw; x++) {
      const u = (x + hw) / (2 * hw || 1);
      px(g, bx + x, by - h + y, u < 0.15 ? bark[0] : u < 0.35 ? bark[1] : u < 0.7 ? bark[2] : u < 0.9 ? bark[3] : bark[1]);
    }
  }
  if (roots) {
    rect(g, bx - w - 3, by - 2, 4, 2, bark[1]);
    rect(g, bx + w, by - 2, 4, 2, bark[1]);
  }
}
// copa em bolhas com brilhos (como a árvore-casa, só que menor)
function cloudCrown(g, bx, cy, R, L, r, fruit, P) {
  const blobs = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r() * 0.5;
    blobs.push([bx + Math.cos(a) * R * 0.55, cy + Math.sin(a) * R * 0.35, R * (0.5 + r() * 0.2)]);
  }
  blobs.push([bx, cy - R * 0.2, R * 0.65]);
  blobs.forEach(([x, y, rr]) => disc(g, x, y + 3, rr, L[0]));
  blobs.forEach(([x, y, rr]) => disc(g, x, y, rr - 1.5, L[1]));
  blobs.forEach(([x, y, rr]) => disc(g, x - rr * 0.25, y - rr * 0.3, rr * 0.5, L[2]));
  for (let i = 0; i < R * 6; i++) {
    const b = blobs[Math.floor(r() * blobs.length)];
    const a = r() * Math.PI * 2;
    const d = r() * b[2] * 0.85;
    px(g, b[0] + Math.cos(a) * d, b[1] + Math.sin(a) * d, r() < 0.5 ? L[3] : L[0]);
  }
  if (fruit) for (let i = 0; i < 7; i++) {
    const b = blobs[Math.floor(r() * blobs.length)];
    rect(g, b[0] + (r() - 0.5) * b[2], b[1] + (r() - 0.3) * b[2] * 0.8, 2, 2, fruit);
  }
  if (P.snow) blobs.forEach(([x, y, rr]) => rect(g, x - rr * 0.6, y - rr + 1, rr * 1.2, 2, "#ffffff"));
}

/**
 * Pinheiro: saias de galhos caídos, uma por cima da outra, com pontas soltas.
 * A luz vem da esquerda; embaixo de cada saia fica a sombra da de cima.
 */
function drawPine(g, bx, by, s, C, P, r) {
  const L = C.leaf;
  const trunkH = Math.round(9 * s) + 2;
  trunk(g, bx, by, trunkH + 3, Math.max(1, Math.round(5 * s)), C.bark, s > 0.8);
  const tiers = s > 0.8 ? 6 : s > 0.55 ? 5 : 3;
  const H = Math.round(76 * s);
  const top = by - trunkH - H;
  const step = H / (tiers + 0.9);
  for (let i = tiers - 1; i >= 0; i--) {
    const y0 = Math.round(top + i * step);
    const len = Math.round(step * (i === 0 ? 1.7 : 1.9));
    const half = (5 + 22 * Math.pow((i + 1) / tiers, 0.9)) * s;
    // cada ponta de galho desce mais que o vão entre elas
    const tip = Math.max(3, Math.round(7 * s));
    const off = Math.floor(r() * tip);
    const w = Math.ceil(half);
    for (let x = -w; x <= w; x++) {
      const u = x / half;
      if (Math.abs(u) > 1) continue;
      const from = Math.round(len * 0.86 * Math.pow(Math.abs(u), 1.25));
      const k = Math.abs(((x + off + w * 4) % tip) - (tip - 1) / 2) / ((tip - 1) / 2 || 1); // 0 = ponta
      const to = Math.round(len - Math.abs(u) * 1.5 * s + (1 - k) * 3 * s - k * 2 * s);
      for (let y = from; y <= to; y++) {
        const v = (y - from) / Math.max(1, to - from);
        let c = u < -0.45 ? 3 : u < 0.2 ? 2 : u < 0.62 ? 1 : 0;
        if (v > 0.72) c -= 1; // barra da saia mais escura
        if (k < 0.35 && v < 0.72 && v > 0.2) c += 1; // costas do galho pegam luz
        if (i > 0 && y < step * 0.98 && Math.abs(u) < 0.62) c -= 1; // sombra da saia de cima
        if (r() < 0.12) c += r() < 0.5 ? 1 : -1; // agulhas
        px(g, bx + x, y0 + y, L[Math.max(0, Math.min(3, c))]);
      }
      if (k < 0.2 && u < 0.35) px(g, bx + x, y0 + to - 1, L[4]);
      // neve pousada em cima dos galhos
      if (P.snow && (k < 0.6 || Math.abs(u) > 0.7)) rect(g, bx + x, y0 + from, 1, Math.max(1, Math.round((k < 0.35 ? 4 : 2) * s)), u < 0.3 ? "#ffffff" : "#d5e4ee");
      else if (P.snow && k < 0.35) rect(g, bx + x, y0 + to - 3, 1, 2, u < 0.3 ? "#ffffff" : "#d5e4ee");
    }
  }
  // broto da ponta
  rect(g, bx, top - 2, 1, 3, P.snow ? "#ffffff" : L[4]);
}

/** Desenha uma árvore (base em bx, by). scale 0.35..1 para as fases. */
export function drawTreeType(g, bx, by, type, P, seed, scale = 1) {
  const C = treeColors(type, P);
  const r = rng(seed);
  const s = scale;
  if (type === "pinheiro") return drawPine(g, bx, by, s, C, P, r);
  const th = Math.round((type === "betula" ? 30 : 22) * s) + 2;
  const tw = Math.max(1, Math.round((type === "betula" ? 3 : 5) * s));
  trunk(g, bx, by, th, tw, C.bark, s > 0.8);
  if (type === "betula") for (let y = 3; y < th - 2; y += 4) rect(g, bx - tw / 2 + (y % 8 ? 1 : -1), by - th + y, 2, 1, "#1c1917");
  const R = Math.round((type === "ipe" || type === "cerejeira" ? 20 : type === "betula" ? 15 : 22) * s) + 2;
  cloudCrown(g, bx, by - th - R * 0.45, R, C.leaf, r, C.fruit, P);
}

// desenho de cada árvore guardado (tipo + fase + estação)
const treeCache = new Map();
const TW = 80;
const TH = 104;
function treeSprite(type, stage, season) {
  const key = `${type}|${stage}|${season}`;
  if (treeCache.has(key)) return treeCache.get(key);
  const P = PAL[season] || PAL.verao;
  const { c, g } = mk(TW, TH);
  const bx = TW / 2;
  const by = TH - 4;
  if (stage < 0) drawStump(g, bx, by, type, season);
  else if (stage === 0) drawSapling(g, bx, by, type, treeColors(type, P).leaf);
  else drawTreeType(g, bx, by, type, P, type.length * 31 + 7, [0, 0.4, 0.65, 1][stage]);
  treeCache.set(key, c);
  return c;
}
/** Desenho pronto de uma árvore (para a pasta _originais). */
export const treeSpriteFor = (type, stage, season = "verao") => treeSprite(type, stage, season);

/**
 * Árvore da madeireira. stage: -1 toco (dá para plantar a muda) · 0 muda · 1 broto ·
 * 2 jovem · 3 adulta. A base fica no fundo do quadradinho.
 */
export function drawWoodTree(g, x, y, stage, season, t, shake = 0, type = "carvalho") {
  const st = Math.max(-1, stage);
  const img =
    seasonImg(`plantas/arvore-${type}-${st < 0 ? "toco" : st}.png`, season) || skinImg(`plantas/arvore-${st < 0 ? "toco" : st}.png`) || treeSprite(type, st, season);
  g.drawImage(img, Math.round(x + FT / 2 - img.width / 2 + shake), Math.round(y + FT - img.height + 2));
}

/* ---------------- mata fechada em volta dos mapas (clearing.js) ---------------- */
/** Enche a tela com a mata (o mapa é desenhado por cima). */
export function drawForest(g, ox, top, cw, ch, season) {
  const img = seasonImg("cenario/mata.png", season) || canopyTile(season);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  for (let y = (((top % h) + h) % h) - h; y < ch; y += h) for (let x = (((ox % w) + w) % w) - w; x < cw; x += w) g.drawImage(img, Math.round(x), Math.round(y));
}
