/* =========================================================
   MINA E MADEIREIRA (vista de cima, como a horta)
   Mapas de 30 × 28 quadradinhos de 32 px (3x a área da horta),
   com a saída embaixo, no meio (colunas 14 e 15).
   - Mina: clara onde se anda, escura nas paredes em volta;
     minérios quebram com a picareta e voltam 1 vez por dia.
   - Madeireira: clareira cheia de árvores de 6 tipos; o machado
     derruba as adultas (madeira + muda); a muda plantada no toco
     vira árvore em 3 dias, em 4 fases.
========================================================= */
import { ORES, treeStage } from "../lib/garden.js";
import { PAL, disc, px, rect, rng, shade } from "./pixelWorld.js";
import { FT } from "./farmWorld.js";
import { facetRock } from "./rocks.js";
import { skinImg } from "../../../shared/skins.js";

export const ZONES = ["mine", "woods"];
export const ZCOLS = 30;
export const ZROWS = 28;
export const ZW = ZCOLS * FT;
export const ZH = ZROWS * FT;
export const IN = { c0: 3, c1: 26, r0: 3, r1: 24 }; // parte de dentro
const GATE = [14, 15];
export const ZONE_START = { x: 15 * FT, y: 25 * FT - 2 };
export const ZONE_EXIT_Y = 26 * FT - 6;
export const isZoneGate = (c, r) => r > IN.r1 && GATE.includes(c);
const corridor = (c, r) => GATE.includes(c) || r === 13 || (r >= 22 && c >= 12 && c <= 17);

// lugares dos minérios (sorteados uma vez; corredores livres)
export const ORE_SPOTS = (() => {
  const r = rng(909);
  const out = [];
  for (let row = IN.r0; row <= IN.r1; row++) {
    for (let col = IN.c0; col <= IN.c1; col++) {
      if (corridor(col, row)) continue;
      if (r() < 0.2 && !out.some((s) => Math.abs(s.c - col) + Math.abs(s.r - row) < 2)) out.push({ c: col, r: row });
    }
  }
  return out;
})();
// árvores: 6 tipos
export const TREE_TYPES = ["carvalho", "pinheiro", "betula", "cerejeira", "macieira", "ipe"];
export const TREE_SPOTS = (() => {
  const r = rng(717);
  const out = [];
  for (let row = IN.r0 + 1; row <= IN.r1; row += 3) {
    for (let col = IN.c0 + 1; col <= IN.c1; col += 3) {
      const c = col + Math.floor(r() * 2);
      const rr = Math.min(IN.r1, row + Math.floor(r() * 2));
      if (corridor(c, rr) || r() < 0.15) continue;
      out.push({ c, r: rr, type: TREE_TYPES[Math.floor(r() * TREE_TYPES.length)] });
    }
  }
  return out;
})();
export const oreAt = (c, r) => ORE_SPOTS.findIndex((s) => s.c === c && s.r === r);
export const treeAt = (c, r) => TREE_SPOTS.findIndex((s) => s.c === c && s.r === r);

/** Dá para andar? (minério inteiro e árvore jovem/adulta bloqueiam) */
export function zoneSolid(zone, c, r, ctx) {
  if (r > IN.r1) return !(GATE.includes(c) && r < ZROWS);
  if (c < IN.c0 || c > IN.c1 || r < IN.r0) return true;
  if (zone === "mine") {
    const i = oreAt(c, r);
    return i >= 0 && !ctx.mined.includes(i);
  }
  const i = treeAt(c, r);
  if (i < 0) return false;
  const st = treeStage(ctx.trees[i], ctx.now);
  return st === -1 || st >= 2;
}

function mk(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  return { c, g };
}
const inside = (c, r) => c >= IN.c0 && c <= IN.c1 && r >= IN.r0 && r <= IN.r1;

/* =========================================================
   MINA
========================================================= */
export const MINE_TORCHES = (() => {
  const list = [];
  for (let c = 5; c <= 24; c += 5) list.push([c + 0.5, IN.r0 - 0.4]);
  for (let r = 6; r <= 22; r += 5) {
    list.push([IN.c0 - 0.4, r]);
    list.push([IN.c1 + 1.4, r]);
  }
  list.push([12.5, IN.r1 + 0.9], [17.5, IN.r1 + 0.9]);
  return list.map(([c, r]) => ({ x: Math.round(c * FT), y: Math.round(r * FT) }));
})();

export function buildMine() {
  const r = rng(808);
  const { c, g } = mk(ZW, ZH);
  // parede de rocha em volta (escura, cheia de pedras)
  rect(g, 0, 0, ZW, ZH, "#120f0c");
  for (let i = 0; i < 420; i++) {
    const x = r() * ZW;
    const y = r() * ZH;
    const col = Math.floor(x / FT);
    const row = Math.floor(y / FT);
    if (inside(col, row) || (row > IN.r1 && GATE.includes(col))) continue;
    facetRock(g, x, y, 18 + r() * 26, 14 + r() * 20, i + 1, "escura");
  }
  // chão da caverna
  for (let row = IN.r0; row < ZROWS; row++) {
    for (let col = IN.c0; col <= IN.c1; col++) {
      if (row > IN.r1 && !GATE.includes(col)) continue;
      const x = col * FT;
      const y = row * FT;
      rect(g, x, y, FT, FT, (col + row) % 2 ? "#5a4c40" : "#564839");
      for (let k = 0; k < 16; k++) px(g, x + r() * FT, y + r() * FT, r() < 0.5 ? "#4a3e34" : "#6b5b4d");
      if (r() < 0.2) disc(g, x + 6 + r() * 20, y + 6 + r() * 20, 2, "#6f6052");
    }
  }
  // poças e pedrinhas
  for (let i = 0; i < 14; i++) {
    const x = (IN.c0 + 1 + r() * (IN.c1 - IN.c0 - 1)) * FT;
    const y = (IN.r0 + 1 + r() * (IN.r1 - IN.r0 - 1)) * FT;
    if (r() < 0.4) {
      disc(g, x, y, 6 + r() * 5, "#3b4a5a");
      disc(g, x - 2, y - 1, 3, "#55708a");
    } else facetRock(g, x, y, 8, 6, i + 90);
  }
  // cogumelos: vermelhos, marrons e uns azuis que brilham no escuro
  const shroom = (x, y, kind) => {
    const cap = kind === 0 ? "#dc2626" : kind === 1 ? "#a16207" : "#38bdf8";
    rect(g, x - 1, y - 4, 2, 4, "#f5f0e6");
    rect(g, x - 4, y - 7, 8, 3, cap);
    rect(g, x - 3, y - 8, 6, 1, cap);
    if (kind === 0) {
      px(g, x - 2, y - 7, "#ffffff");
      px(g, x + 2, y - 6, "#ffffff");
    }
    if (kind === 2) {
      px(g, x - 3, y - 8, "#e0f2fe");
      px(g, x + 1, y - 7, "#e0f2fe");
    }
  };
  for (let i = 0; i < 70; i++) {
    const nearWall = r() < 0.65;
    const col = nearWall ? (r() < 0.5 ? IN.c0 : IN.c1) : IN.c0 + Math.floor(r() * (IN.c1 - IN.c0 + 1));
    const row = nearWall ? IN.r0 + Math.floor(r() * (IN.r1 - IN.r0 + 1)) : r() < 0.5 ? IN.r0 : IN.r1;
    if (GATE.includes(col)) continue;
    const x = col * FT + 6 + r() * 20;
    const y = row * FT + 10 + r() * 18;
    const kind = r() < 0.45 ? 0 : r() < 0.6 ? 1 : 2;
    shroom(x, y, kind);
    if (r() < 0.5) shroom(x + 5 + r() * 4, y + 2, kind);
  }
  // borda da parede (sombra)
  for (let col = IN.c0; col <= IN.c1; col++) rect(g, col * FT, IN.r0 * FT, FT, 5, "#2a221d");
  for (let row = IN.r0; row <= IN.r1; row++) {
    rect(g, IN.c0 * FT, row * FT, 4, FT, "#2a221d");
    rect(g, (IN.c1 + 1) * FT - 4, row * FT, 4, FT, "#2a221d");
  }
  // escoras de madeira
  for (let col = 6; col <= 24; col += 6) {
    rect(g, col * FT + 12, IN.r0 * FT - 22, 8, 22, "#5a3820");
    rect(g, col * FT + 13, IN.r0 * FT - 22, 2, 22, "#8a5a2e");
  }
  // trilhos no corredor do meio
  for (let y = 4 * FT; y < ZH; y += 6) rect(g, 14 * FT + 10, y, 44, 3, "#5a3820");
  rect(g, 14 * FT + 16, 4 * FT, 2, ZH - 4 * FT, "#9ca3af");
  rect(g, 14 * FT + 46, 4 * FT, 2, ZH - 4 * FT, "#9ca3af");
  // carrinho parado
  const cy = 12 * FT;
  rect(g, 14 * FT + 12, cy + 4, 40, 22, "#4b5563");
  rect(g, 14 * FT + 12, cy + 4, 40, 3, "#9ca3af");
  rect(g, 14 * FT + 16, cy + 9, 32, 12, "#1f2937");
  [["#9ca3af", 20], ["#ea580c", 28], ["#facc15", 36]].forEach(([col, dx]) => disc(g, 14 * FT + dx, cy + 14, 3, col));
  // suportes das tochas
  MINE_TORCHES.forEach((t) => {
    rect(g, t.x - 2, t.y, 4, 8, "#5a3820");
    rect(g, t.x - 4, t.y - 1, 8, 2, "#374151");
  });
  // saída: escada de corda subindo
  for (let y = (IN.r1 + 1) * FT; y < ZH; y += 7) rect(g, 14 * FT + 6, y, 52, 2, "#a8743e");
  rect(g, 14 * FT + 6, (IN.r1 + 1) * FT, 2, ZH, "#8a5a2e");
  rect(g, 16 * FT - 8, (IN.r1 + 1) * FT, 2, ZH, "#8a5a2e");
  return { c, torches: MINE_TORCHES };
}

/** Fogo das tochas (anima a cada quadro). */
export function drawTorchFlames(g, ox, top, t) {
  MINE_TORCHES.forEach((tc, i) => {
    const x = tc.x + ox;
    const y = tc.y + top;
    const f = Math.sin(t * 12 + i * 1.7) > 0 ? 1 : 0;
    rect(g, x - 2, y - 6 - f, 5, 5, "#f59e0b");
    rect(g, x - 1, y - 9 - f, 3, 4, "#fbbf24");
    px(g, x, y - 10 - f, "#fde68a");
  });
}

// minério: rocha facetada com pedaços do minério (desenho guardado por tipo)
const oreCache = new Map();
function oreSprite(type) {
  if (oreCache.has(type)) return oreCache.get(type);
  const O = ORES[type] || ORES.pedra;
  const { c, g } = mk(FT, FT);
  facetRock(g, 16, 30, 28, 24, type.length * 17 + type.charCodeAt(0));
  if (type === "ametista") {
    [[-6, 14], [1, 18], [7, 13]].forEach(([dx, h]) => {
      for (let y = 0; y < h; y++) {
        const w = Math.max(1, Math.round(3 - Math.max(0, y - h + 4) * 0.8));
        rect(g, 16 + dx - w, 26 - y, w * 2, 1, y > h - 3 ? "#e9d5ff" : y % 4 === 0 ? "#7e22ce" : "#a855f7");
      }
      rect(g, 16 + dx - 1, 26 - h + 2, 1, h - 4, "#d8b4fe");
    });
  } else if (type !== "pedra") {
    [[-7, -14], [3, -17], [-2, -9], [6, -8], [-9, -6]].forEach(([dx, dy], k) => {
      const vx = 16 + dx;
      const vy = 30 + dy;
      rect(g, vx - 1, vy - 1, 6, 5, "#2f333b");
      rect(g, vx, vy, 4, 3, O.color);
      rect(g, vx, vy, 2, 1, shade(O.color, 0.5));
      if (k === 0 && (type === "ouro" || type === "ferro")) px(g, vx + 4, vy - 2, "#ffffff");
    });
  }
  oreCache.set(type, c);
  return c;
}
/** Minério no quadradinho; rachaduras a cada golpe. */
export function drawOre(g, x, y, type, hits, shake = 0) {
  const img = skinImg(`animais/minerio-${type}.png`) || oreSprite(type);
  g.drawImage(img, x + shake, y);
  const cx = x + 16 + shake;
  const cy = y + 20;
  for (let k = 0; k < hits; k++) {
    const a = k * 2.1;
    for (let s = 0; s < 7; s++) px(g, cx + Math.cos(a) * s + (s % 2), cy + Math.sin(a) * s, "#1f1a16");
  }
}

/* =========================================================
   MADEIREIRA: 6 tipos de árvore (inspiradas na árvore-casa)
========================================================= */
const BARK = ["#3d2412", "#4e2f17", "#6b4423", "#7d5130", "#946238"];
function treeColors(type, P) {
  const snow = Boolean(P.snow);
  switch (type) {
    case "pinheiro":
      return { leaf: ["#14532d", "#166534", "#15803d", "#22c55e"], bark: BARK };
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

/** Desenha uma árvore (base em bx, by). scale 0.35..1 para as fases. */
function drawTreeType(g, bx, by, type, P, seed, scale = 1) {
  const C = treeColors(type, P);
  const r = rng(seed);
  const s = scale;
  if (type === "pinheiro") {
    trunk(g, bx, by, Math.round(10 * s) + 2, Math.max(1, Math.round(3 * s)), C.bark, s > 0.8);
    const h = Math.round(56 * s);
    for (let y = 0; y < h; y++) {
      const k = y / h;
      const half = Math.round((4 + 20 * k) * s * (1 - ((y % Math.max(4, Math.round(12 * s))) / 14) * 0.3));
      const col = k < 0.25 ? C.leaf[2] : y % 5 === 0 ? C.leaf[0] : C.leaf[1];
      rect(g, bx - half, by - 8 * s - h + y, half * 2 + 1, 1, col);
      if (r() < 0.25) px(g, bx - half + 1, by - 8 * s - h + y, C.leaf[3]);
    }
    if (P.snow) for (let y = 0; y < h; y += 9) rect(g, bx - (4 + 20 * (y / h)) * s, by - 8 * s - h + y, (8 + 40 * (y / h)) * s, 2, "#ffffff");
    return;
  }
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
  if (stage < 0) {
    rect(g, bx - 8, by - 6, 16, 7, "#6b4423");
    rect(g, bx - 8, by - 8, 16, 3, "#c48a52");
    rect(g, bx - 5, by - 7, 10, 1, "#a8743e");
    px(g, bx, by - 7, "#8a5a2e");
  } else if (stage === 0) {
    const C = treeColors(type, P);
    rect(g, bx - 5, by - 1, 11, 3, "#7a4b26");
    rect(g, bx, by - 8, 1, 8, "#4d7c0f");
    rect(g, bx - 4, by - 9, 4, 2, C.leaf[2]);
    rect(g, bx + 1, by - 11, 4, 2, C.leaf[1]);
  } else drawTreeType(g, bx, by, type, P, type.length * 31 + 7, [0, 0.4, 0.65, 1][stage]);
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
    skinImg(`plantas/arvore-${type}-${st < 0 ? "toco" : st}.png`) || skinImg(`plantas/arvore-${st < 0 ? "toco" : st}.png`) || treeSprite(type, st, season);
  g.drawImage(img, Math.round(x + FT / 2 - img.width / 2 + shake), Math.round(y + FT - img.height + 2));
}

export function buildWoods(season) {
  const P = PAL[season] || PAL.verao;
  const r = rng(515);
  const winter = Boolean(P.snow);
  const { c, g } = mk(ZW, ZH);
  const grassA = winter ? "#e6eef3" : season === "outono" ? "#9fa84a" : "#5fae47";
  const grassB = winter ? "#ffffff" : season === "outono" ? "#b7b85a" : "#79c157";
  rect(g, 0, 0, ZW, ZH, grassA);
  for (let i = 0; i < 7000; i++) px(g, r() * ZW, r() * ZH, r() < 0.5 ? grassB : shade(grassA, -0.12));
  // trilha de terra da porteira até o meio, e uma atravessando
  for (let y = 12 * FT; y < ZH; y++) {
    const w = 48 + Math.sin(y * 0.05) * 5;
    rect(g, 15 * FT - w / 2, y, w, 1, winter ? "#d7c9b4" : "#b98a55");
  }
  for (let x = IN.c0 * FT; x < (IN.c1 + 1) * FT; x++) rect(g, x, 13 * FT + 8 + Math.sin(x * 0.04) * 3, 1, 18, winter ? "#d7c9b4" : "#b98a55");
  // tufos de mato e canteirinhos de flores
  for (let i = 0; i < 420; i++) {
    const x = (IN.c0 + r() * (IN.c1 - IN.c0 + 1)) * FT;
    const y = (IN.r0 + r() * (IN.r1 - IN.r0 + 1)) * FT;
    const dk = winter ? "#cbd5e1" : shade(grassA, -0.3);
    const lt = winter ? "#ffffff" : shade(grassA, 0.18);
    px(g, x, y, dk);
    px(g, x - 2, y - 2, dk);
    px(g, x - 1, y - 1, dk);
    px(g, x + 2, y - 3, lt);
    px(g, x + 1, y - 1, dk);
    px(g, x, y - 3, lt);
  }
  const FLOWER = ["#f472b6", "#facc15", "#ffffff", "#a78bfa", "#fb923c", "#60a5fa", "#ef4444"];
  for (let i = 0; i < 150; i++) {
    const cx = (IN.c0 + r() * (IN.c1 - IN.c0 + 1)) * FT;
    const cy = (IN.r0 + r() * (IN.r1 - IN.r0 + 1)) * FT;
    const col = winter ? "#e2e8f0" : FLOWER[Math.floor(r() * FLOWER.length)];
    const n = 2 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const fx = cx + (r() - 0.5) * 12;
      const fy = cy + (r() - 0.5) * 8;
      rect(g, fx, fy + 2, 1, 3, "#3f7a33");
      px(g, fx - 1, fy, col);
      px(g, fx + 1, fy, col);
      px(g, fx, fy - 1, col);
      px(g, fx, fy + 1, col);
      px(g, fx, fy, "#fde68a");
    }
  }
  // folhas, flores e galhos no chão
  for (let i = 0; i < 220; i++) {
    const x = (IN.c0 + r() * (IN.c1 - IN.c0 + 1)) * FT;
    const y = (IN.r0 + r() * (IN.r1 - IN.r0 + 1)) * FT;
    if (r() < 0.5) rect(g, x, y, 2, 2, P.bloom || ["#fde68a", "#f9a8d4", "#ffffff"][Math.floor(r() * 3)]);
    else rect(g, x, y, 6, 1, "#6b4423");
  }
  // mata fechada em volta: o fundo lotado de árvores de todos os tipos
  const ring = [];
  for (let row = -1; row < ZROWS + 2; row++) {
    for (let col = -1; col < ZCOLS + 1; col++) {
      if (inside(col, row) || (row > IN.r1 && GATE.includes(col) && row < ZROWS)) continue;
      ring.push([col, row]);
      ring.push([col + 0.5, row + 0.5]);
    }
  }
  ring.sort((a, b) => a[1] - b[1]);
  ring.forEach(([col, row], i) => {
    const type = TREE_TYPES[Math.floor(r() * TREE_TYPES.length)];
    drawTreeType(g, col * FT + 16 + (r() - 0.5) * 12, row * FT + 30, type, P, i + 1000, 0.85 + r() * 0.3);
  });
  // cerca embaixo com a porteira aberta
  for (let col = IN.c0 - 1; col <= IN.c1 + 1; col++) {
    if (GATE.includes(col)) continue;
    const x = col * FT;
    const y = (IN.r1 + 1) * FT + 8;
    rect(g, x + 2, y - 4, 4, 20, "#8a5a2e");
    rect(g, x + 26, y - 4, 4, 20, "#8a5a2e");
    rect(g, x, y + 2, FT, 3, "#a8743e");
    rect(g, x, y + 10, FT, 3, "#a8743e");
  }
  // placa com machado na entrada
  const sx = 16 * FT + 8;
  const sy = IN.r1 * FT + 10;
  rect(g, sx + 8, sy + 8, 3, 16, "#5a3820");
  rect(g, sx, sy, 20, 10, "#a8743e");
  rect(g, sx + 4, sy + 3, 8, 1, "#5a3820");
  rect(g, sx + 12, sy + 2, 4, 4, "#cbd5e1");
  return { c };
}
