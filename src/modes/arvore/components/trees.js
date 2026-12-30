/* =========================================================
   ÁRVORES (madeireira e a mata em volta da horta)
   7 árvores do Brasil, em 4 fases mais o toco. A mata do fundo é um desenho
   que se repete para todos os lados.
========================================================= */
import { disc, px, rect, rng } from "./pixelWorld.js";
import { canopyTile, leafCrown } from "./clearing.js";
import { ownLand, sceneTile } from "./clearingScenes.js";
import { barkOf, drawSapling, drawStump } from "./stumps.js";
import { PALM_KINDS, PALM_W, coconutTree } from "./coconutTree.js";
import { WOOD_H, WOOD_W, leavesFor, woodTree } from "./woodTree.js";
import { seasonImg, skinImg } from "../../../shared/skins.js";

export const FT = 32; // quadradinho dos mapas vistos de cima
export const TREE_TYPES = ["mangueira", "pinheiro-bravo", "pau-ferro", "jabuticabeira", "macieira", "ipe", "ipe-roxo"];
/** Todas, contando a que só nasce na praia (na madeireira, só plantando a muda). */
export const ALL_TREES = [...TREE_TYPES, "coqueiro"];
/** O pomar da horta, da esquerda para a direita (abre mais árvores a cada nível). */
export const ORCHARD_TYPES = ["macieira", "ipe", "mangueira", "ipe-roxo", "jabuticabeira", "coqueiro", "macieira", "ipe", "pinheiro-bravo", "ipe-roxo", "mangueira"];
export const PICKED = 4; // fase da árvore adulta sem as frutas (ou flores), logo depois da colheita
/** Imagem de cada fase (-1 toco … 3 adulta, 4 colhida). */
export const treeFile = (type, st) => `plantas/arvore-${type}-${st < 0 ? "toco" : st === PICKED ? "3-colhida" : st}.png`;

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
  return { leaf: leavesFor(type, P).slice(1), bark: type === "pau-ferro" || type === "jabuticabeira" ? barkOf(type) : BARK, fruit: type === "macieira" && !P.snow ? "#dc2626" : null };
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

/** Pinheiro-bravo do fundo: copa alta de folhas finas, afinando para cima. */
function drawPodocarp(g, bx, by, s, C, P, seed) {
  const L = leavesFor("pinheiro-bravo", P);
  const h = Math.round(16 * s);
  trunk(g, bx, by, h + 6, Math.max(1, Math.round(5 * s)), C.bark, s > 0.8);
  [[12, 19, 13], [33, 13, 12], [51, 6, 8]].forEach(([up, rx, ry], n) => {
    const tufts = leafCrown(g, bx, by - h - up * s, rx * s, ry * s, (8.5 - n) * s, L, seed + n);
    tufts.forEach(([x, y, R], i) => {
      if (P.snow && i % 2) return rect(g, Math.round(x - R * 0.6), Math.round(y - R * 0.8), Math.round(R * 1.2), 2, "#ffffff");
      for (let q = 0; q < 2; q++) rect(g, Math.round(x - R * 0.5 + q * R * 0.7), Math.round(y - R * 0.3 + q * 3), 1, Math.max(2, Math.round(3 * s)), L[q ? 0 : 4]);
    });
  });
}

/** Desenha uma árvore (base em bx, by). scale 0.35..1 para as fases. */
export function drawTreeType(g, bx, by, type, P, seed, scale = 1) {
  const C = treeColors(type, P);
  const r = rng(seed);
  const s = scale;
  if (type === "pinheiro-bravo") return drawPodocarp(g, bx, by, s, C, P, seed);
  const slim = type === "pau-ferro";
  const th = Math.round((slim ? 30 : 22) * s) + 2;
  const tw = Math.max(1, Math.round((slim ? 3 : 5) * s));
  trunk(g, bx, by, th, tw, C.bark, s > 0.8);
  const R = Math.round((type.startsWith("ipe") ? 20 : slim ? 17 : 22) * s) + 2;
  cloudCrown(g, bx, by - th - R * 0.45, R, C.leaf, r, C.fruit, P);
}

// desenho de cada árvore guardado (tipo + fase + estação)
const treeCache = new Map();
function treeSprite(type, stage, season) {
  const key = `${type}|${stage}|${season}`;
  if (treeCache.has(key)) return treeCache.get(key);
  if (stage > 0) {
    const tree = woodTree(type, season, [0, 0.5, 0.75, 1, 1][stage], stage === PICKED ? "bare" : "all");
    treeCache.set(key, tree);
    return tree;
  }
  const { c, g } = mk(WOOD_W, WOOD_H);
  const bx = WOOD_W / 2;
  const by = WOOD_H - 4;
  if (stage < 0) drawStump(g, bx, by, type, season);
  else drawSapling(g, bx, by, type);
  treeCache.set(key, c);
  return c;
}
/** Árvores (todas as espécies e fases) que ainda não foram desenhadas nesta estação: [[tipo, fase]…] */
export const missingTrees = (season) => ALL_TREES.flatMap((type) => [-1, 0, 1, 2, 3, PICKED].filter((st) => !treeCache.has(`${type}|${st}|${season}`)).map((st) => [type, st]));
/** Árvore que veio pronta do segundo plano (sceneWarm.js). */
export const giveTree = (type, stage, season, img) => treeCache.has(`${type}|${stage}|${season}`) || treeCache.set(`${type}|${stage}|${season}`, img);
/** Desenho pronto de uma árvore (para a pasta _originais). */
export const treeSpriteFor = (type, stage, season = "verao") => treeSprite(type, stage, season);

/** Coqueiro adulto num dos jeitos (cada número cai num). part: "bare" (sem cocos) ou "fruit" (só os cocos). */
export const PALMS = PALM_KINDS.length;
export const palmFile = (kind, part) => `plantas/${part === "fruit" ? "frutas-coqueiro" : "arvore-coqueiro-3-colhida"}-${kind + 1}.png`;
export function palmSprite(seed, part, season = "verao") {
  const kind = ((Math.round(seed) % PALMS) + PALMS) % PALMS;
  const own = seasonImg(palmFile(kind, part), season);
  if (own) return own;
  const key = `palm${kind}|${part}|${season}`;
  if (!treeCache.has(key)) treeCache.set(key, coconutTree(PALM_W, WOOD_H, LEAF_SEASONS.includes(season) ? season : "verao", 1, part, true, kind));
  return treeCache.get(key);
}
const LEAF_SEASONS = ["primavera", "verao", "outono", "inverno"];

/** Árvore nova plantada em pé no cenário, com a base em (x, base). */
export function putTree(g, x, base, type, stage, season) {
  const img = treeSprite(type, stage, season);
  g.drawImage(img, Math.round(x - img.width / 2), Math.round(base + 4 - img.height));
}

/**
 * Árvore da madeireira. stage: -1 toco (dá para plantar a muda) · 0 muda · 1 broto ·
 * 2 jovem · 3 adulta · 4 adulta já colhida. A base fica no fundo do quadradinho.
 */
export function drawWoodTree(g, x, y, stage, season, t, shake = 0, type = "mangueira") {
  const st = Math.max(-1, stage);
  const img =
    seasonImg(treeFile(type, st), season) || skinImg(`plantas/arvore-${st < 0 ? "toco" : Math.min(3, st)}.png`) || treeSprite(type, st, season);
  g.drawImage(img, Math.round(x + FT / 2 - img.width / 2 + shake), Math.round(y + FT - img.height + 2));
}

/* ---------------- mata fechada em volta dos mapas (clearing.js) ---------------- */
/** Enche a tela com a mata (o mapa é desenhado por cima). */
export function drawForest(g, ox, top, cw, ch, season, scene = "") {
  const own = ownLand(scene); // na praia é o mar; na ilha voadora, o céu
  const img = own ? skinImg(`cenario/mata-${own}.png`) || sceneTile(own) : seasonImg("cenario/mata.png", season) || canopyTile(season);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  for (let y = (((top % h) + h) % h) - h; y < ch; y += h) for (let x = (((ox % w) + w) % w) - w; x < cw; x += w) g.drawImage(img, Math.round(x), Math.round(y));
}
