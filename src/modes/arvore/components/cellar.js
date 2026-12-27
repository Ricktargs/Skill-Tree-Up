// =========================================================
// PORÃO DE CASA — fica embaixo do primeiro andar, no mesmo desenho da casa.
// No começo é só um quadrado escuro. O caldeirão ou a forja abrem o alçapão;
// o caldeirão traz as quatro estantes (materiais, essências, plantas e poções), e a forja fica no outro canto.
// =========================================================
import { ANVIL_HITS, CRAFT_IDS, DYE_IDS, ESSENCE_IDS, plainId, shelfOf } from "../lib/garden.js";
import { POTION_IDS, potionItem, starsOf } from "../lib/potions.js";
import { itemSkinPath, skinImg } from "../../../shared/skins.js";
import { softCanvas } from "./artCache.js";
import { BREW } from "./alchemyHouse.js";
import { beam, lamp, post, wall } from "./entrances.js";
import { drawCauldron, paintCauldron } from "./mageTower.js";
import { WOOD } from "./mineEntrance.js";
import { metalOf } from "./itemArt.js";
import { iconGrid } from "./pixelIcons.jsx";
import { BOT, CELLAR, CELLAR_R, CELLAR_TOP, CELLAR_W, CELLAR_X, FLOOR1, IN_W, VH, px, rect, rng } from "./pixelWorld.js";
import { glow, mk, planks } from "./shops.js";

const F = FLOOR1;
const VB = VH + BOT;
const [L, R] = [24, CELLAR_R];
const POT_X = 612;
const FIRE_X = 68; // meio da forja
const ANVIL_X = 133;
// estantes: [x inicial, x final, itens na ordem em que ficam]
const RACKS = [
  [200, 270, [...DYE_IDS.map((id) => `dye:${id}`), ...CRAFT_IDS.map((id) => `craft:${id}`)]],
  [284, 354, ESSENCE_IDS.map((id) => `essence:${id}`)],
  [368, 446, []],
  [460, 540, [3, 2, 1].flatMap((n) => POTION_IDS.map((id) => potionItem(id, n)))]
];
const BOARDS = [CELLAR - 58, CELLAR - 38, CELLAR - 18];
const STEP = 13;
const LAMPS = [133, 277, 361, 453, 556];

/** O quadrado escuro de antes do caldeirão. */
export function buildCellarDark() {
  const { c, g } = mk();
  rect(g, L + 24, CELLAR_TOP, IN_W - 96, CELLAR - CELLAR_TOP, "#17101a");
  rect(g, L + 27, CELLAR_TOP + 3, IN_W - 102, CELLAR - CELLAR_TOP - 6, "#0a070d");
  return c;
}

export function buildCellar({ cauldron = true, forge = true } = {}) {
  const { c, g } = softCanvas(CELLAR_W, VB);
  const lights = [];
  // paredes de pedra
  g.save();
  g.beginPath();
  g.rect(L, CELLAR_TOP, R - L, CELLAR - CELLAR_TOP);
  g.clip();
  wall(g, L - 2, R + 2, CELLAR, () => CELLAR - CELLAR_TOP, rng(431));
  g.fillStyle = "rgba(26, 14, 34, 0.42)";
  g.fillRect(L, CELLAR_TOP, R - L, CELLAR - CELLAR_TOP);
  g.fillStyle = "rgba(12, 6, 18, 0.35)";
  g.fillRect(L, CELLAR_TOP, R - L, 14);
  if (cauldron) glow(g, POT_X, CELLAR - 38, 70, "190, 110, 255", 0.06);
  if (forge) glow(g, FIRE_X, CELLAR - 26, 96, "255, 120, 40", 0.07);
  LAMPS.forEach((x) => glow(g, x, CELLAR_TOP + 20, 52, "255, 190, 100", 0.05));
  g.restore();
  beam(g, L, CELLAR_TOP, R - L, 6);
  [L, 547, R - 6].forEach((x) => post(g, x, CELLAR, 6, CELLAR - CELLAR_TOP - 6));
  // chão de tábuas gastas
  planks(g, 0, CELLAR, CELLAR_W, CELLAR + 12, ["#2c1d14", "#463020", "#5b402b", "#6f5038", "#8f6c4e"], 6, 47);
  rect(g, 0, CELLAR, CELLAR_W, 1, "#a98460");
  rect(g, 0, CELLAR + 12, CELLAR_W, 2, "#1c120c");

  // estantes
  if (cauldron) RACKS.forEach(([a, b]) => {
    rect(g, a, CELLAR - 78, b - a, 78, "#241710");
    BOARDS.concat(CELLAR - 2).forEach((y) => {
      rect(g, a, y, b - a, 3, WOOD[2]);
      rect(g, a, y, b - a, 1, WOOD[4]);
      rect(g, a, y + 3, b - a, 2, "#150d08");
    });
    [a - 3, b - 1].forEach((x) => post(g, x, CELLAR, 4, 78));
    beam(g, a - 5, CELLAR - 82, b - a + 10, 5);
  });
  if (cauldron) {
    paintAt(g, () => paintCauldron(g, POT_X, BREW));
    lights.push({ x: POT_X, y: CELLAR - 36, r: 1, glow: 46 });
  }
  if (forge) paintForge(g, lights);
  if (cauldron) paintLectern(g, 570, CELLAR);
  LAMPS.forEach((x) => lamp(g, x, CELLAR_TOP + 9, lights));

  // alçapão aberto no piso da casa: a tampa em pé atrás do buraco
  const [a, b] = [CELLAR_X - 14, CELLAR_X + 14];
  planks(g, a, F - 20, b, F, WOOD, 5, 19);
  rect(g, a, F - 20, b - a, 1, "#e2bb80");
  [a, b - 1].forEach((x) => rect(g, x, F - 20, 1, 20, WOOD[0]));
  [F - 16, F - 6].forEach((y) => { rect(g, a, y, b - a, 2, "#374151"); rect(g, a, y, b - a, 1, "#8b95a5"); });
  rect(g, CELLAR_X - 3, F - 12, 6, 4, "#1f2329");
  rect(g, CELLAR_X - 2, F - 11, 4, 2, WOOD[2]);
  rect(g, a, F, b - a, CELLAR_TOP - F + 6, "#140c0a");
  [a, b - 2].forEach((x) => { rect(g, x, F, 2, CELLAR_TOP - F + 6, WOOD[1]); rect(g, x, F, 1, CELLAR_TOP - F + 6, WOOD[3]); });
  rect(g, a, F, b - a, 1, "#5a3a20");
  // escada
  for (let y = F + 5; y < CELLAR - 2; y += 8) {
    rect(g, CELLAR_X - 7, y, 15, 3, WOOD[3]);
    rect(g, CELLAR_X - 7, y, 15, 1, "#e2bb80");
    rect(g, CELLAR_X - 7, y + 2, 15, 1, WOOD[0]);
  }
  [CELLAR_X - 10, CELLAR_X + 7].forEach((x) => {
    rect(g, x, F + 2, 4, CELLAR - F - 2, WOOD[2]);
    rect(g, x, F + 2, 1, CELLAR - F - 2, WOOD[4]);
    rect(g, x + 3, F + 2, 1, CELLAR - F - 2, WOOD[0]);
  });
  return { c, lights };
}
// forja: corpo de pedra com o arco do fogo, coifa até o teto, monte de carvão e bigorna no toco
function paintForge(g, lights) {
  const X = FIRE_X;
  const B = CELLAR;
  // coifa, que afina até o teto
  for (let y = CELLAR_TOP + 6; y < B - 56; y++) {
    const w = 15 + Math.round(((y - CELLAR_TOP - 6) / 34) ** 2 * 22);
    const row = Math.floor((y - CELLAR_TOP) / 7);
    for (let i = -w; i <= w; i++) {
      const seam = (y - CELLAR_TOP) % 7 === 0 || (i + 60 + (row % 2) * 6) % 13 === 0;
      px(g, X + i, y, Math.abs(i) === w ? "#1d1b22" : seam ? "#2f2b30" : i < -w * 0.3 ? "#7f7a86" : i > w * 0.5 ? "#4a4650" : "#655f6c");
    }
  }
  wall(g, X - 40, X + 40, B, () => 52, rng(77));
  rect(g, X - 43, B - 56, 87, 5, WOOD[1]);
  rect(g, X - 43, B - 56, 87, 1, WOOD[4]);
  // boca do forno
  for (let y = B - 46; y < B - 8; y++) {
    const up = B - 22 - y;
    const w = up > 0 ? Math.round(Math.sqrt(Math.max(0, 24 * 24 - up * up))) : 24;
    rect(g, X - w - 3, y, w * 2 + 7, 1, "#8d8794");
    rect(g, X - w, y, w * 2 + 1, 1, "#17100f");
    if (w > 6) rect(g, X - w + 4, y, w * 2 - 7, 1, up > 8 ? "#241010" : "#3a160d");
  }
  rect(g, X - 27, B - 9, 55, 3, "#374151");
  rect(g, X - 27, B - 9, 55, 1, "#9ca3af");
  lights.push({ x: X, y: B - 11, r: 1, glow: 66 }); // embaixo das chamas
  // carvão
  [[0, 8], [2, 5], [4, 2]].forEach(([y, w]) => { for (let i = -w; i <= w; i++) for (let k = 0; k < 3; k++) px(g, 113 + i, B - 1 - y - k, (i * 7 + y * 3 + k) % 5 === 0 ? "#4b5563" : (i + k + y) % 3 ? "#1b1d24" : "#2b2f3a"); });
  paintAnvil(g, ANVIL_X, B);
}
/** Atril: pé torneado, tampo inclinado e o livro aberto em cima. */
function paintLectern(g, X, B) {
  rect(g, X - 9, B - 3, 19, 3, WOOD[1]);
  rect(g, X - 9, B - 3, 19, 1, WOOD[4]);
  rect(g, X - 6, B - 5, 13, 2, WOOD[2]);
  rect(g, X - 2, B - 27, 5, 22, WOOD[2]);
  rect(g, X - 2, B - 27, 2, 22, WOOD[4]);
  rect(g, X + 2, B - 27, 1, 22, WOOD[0]);
  [B - 20, B - 11].forEach((y) => { rect(g, X - 3, y, 7, 3, WOOD[3]); rect(g, X - 3, y + 2, 7, 1, WOOD[0]); });
  // tampo, com a beirada que segura o livro
  for (let j = 0; j < 9; j++) rect(g, X - 14 + (j >> 2), B - 36 + j, 29 - (j >> 2) * 2, 1, j ? WOOD[2] : WOOD[4]);
  rect(g, X - 14, B - 28, 29, 3, WOOD[3]);
  rect(g, X - 14, B - 28, 29, 1, "#e2bb80");
  rect(g, X - 14, B - 26, 29, 1, WOOD[0]);
  // livro
  rect(g, X - 12, B - 39, 25, 11, "#6b2318");
  for (let i = -11; i <= 11; i++) {
    const up = Math.abs(i) < 2 ? 0 : Math.abs(i) < 7 ? 1 : 0; // as folhas fazem uma curvinha
    rect(g, X + i, B - 39 - up, 1, 10 + up, i === 0 ? "#b59a63" : Math.abs(i) === 11 ? "#cdb07a" : i < 0 ? "#f6e9c6" : "#fff6dc");
  }
  for (let k = 0; k < 3; k++) { rect(g, X - 9, B - 37 + k * 2, 6 - (k % 2), 1, "#9c7f4e"); rect(g, X + 6, B - 37 + k * 2, 4, 1, "#9c7f4e"); }
  rect(g, X + 3, B - 37, 2, 3, "#8b3fd1");
  rect(g, X - 8, B - 31, 3, 2, "#3f9440");
  rect(g, X + 1, B - 30, 2, 6, "#c22f3c"); // fita
}
/** Bigorna em cima do toco, com o pé em `B`. */
export function paintAnvil(g, X, B) {
  const T = B - 15;
  rect(g, X - 10, T, 21, 15, WOOD[1]);
  rect(g, X - 10, T, 5, 15, WOOD[3]);
  rect(g, X - 11, T, 23, 2, WOOD[4]);
  rect(g, X - 9, T - 2, 18, 2, "#1f2937");
  rect(g, X - 5, T - 6, 10, 4, "#2f3948");
  rect(g, X - 12, T - 13, 26, 7, "#1f2937");
  rect(g, X - 18, T - 12, 7, 3, "#1f2937");
  rect(g, X - 11, T - 12, 24, 4, "#5b6778");
  rect(g, X - 17, T - 12, 30, 1, "#b4bfce");
}
export const HIT_MS = 340; // uma marretada
export const ANVIL_AT = { x: ANVIL_X, y: CELLAR - 36, stand: ANVIL_X + 31 }; // onde saem as faíscas e onde o personagem fica
/** Fogo da forja (alto com minério dentro), as fornadas na grade e a marreta na bigorna. */
export function drawForge(g, ox, t, { jobs, hammer, coal, anvil, hitAt = 0 }, now) {
  const X = FIRE_X + ox;
  const B = CELLAR;
  const busy = jobs.some((j) => j.end > now);
  for (let i = -20; i <= 20; i++) {
    const h = Math.round((busy ? 9 + (1 - Math.abs(i) / 21) * 11 : 3) + Math.sin(t * 9 + i * 0.9) * (busy ? 3 : 1) + Math.sin(t * 6 - i * 0.4) * (busy ? 2 : 0.6));
    for (let k = 0; k < h; k++) px(g, X + i, B - 10 - k, k > h - 3 ? "#dc4a12" : k > h * 0.55 ? "#f97316" : k > h * 0.25 ? "#fbbf24" : "#fff3b0");
  }
  // carvão posto na grade: quanto mais, mais cheia
  for (let i = 0; i < Math.min(coal, 22); i++) rect(g, X - 22 + ((i * 7) % 22) * 2, B - 11 - (i % 2), 3, 2, i % 3 ? "#1b1d24" : "#3b4150");
  jobs.slice(0, 3).forEach((j, i) => {
    const ready = j.end <= now;
    drawMini(g, `${ready ? "melt" : "raw"}:${j.id}`, X - 21 + i * 15, B - 9);
    if (ready && Math.sin(t * 5 + i) > -0.3) [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([a, b]) => px(g, X - 15 + i * 15 + a, B - 26 + b, a || b ? "#ffd54a" : "#ffffff"));
  });
  if (busy) for (let i = 0; i < 6; i++) {
    const k = (t * 0.6 + i / 6) % 1;
    px(g, X + Math.sin(i * 2.4 + k * 5) * 14, B - 22 - k * 26, k < 0.5 ? "#fff3b0" : "#f97316");
  }
  if (!hammer) return;
  // balde na bigorna, com um pontinho para cada marretada que falta
  const k = (now - hitAt) / HIT_MS; // 0 = começou a descer; 1 = de volta no alto
  if (anvil) {
    drawMini(g, `melt:${anvil.id}`, ANVIL_X + ox - 6, B - 27 + (k > 0.25 && k < 0.5 ? 1 : 0));
    for (let i = 0; i < ANVIL_HITS; i++) rect(g, ANVIL_X + ox - 6 + i * 5, B - 57, 3, 3, i < anvil.hits ? metalOf(anvil.id)[2] : "#2a1a12");
  }
  if (anvil || k < 1) {
    // marreta erguida; no golpe desce até a boca do balde e volta
    const down = k < 0.25 ? k / 0.25 : k < 1 ? 1 - (k - 0.25) / 0.75 : 0;
    const [x0, y0] = [ANVIL_X + ox + 17, B - 24];
    const a = -1.25 - down * 1.55;
    const at = (d) => [Math.round(x0 + Math.cos(a) * d), Math.round(y0 + Math.sin(a) * d)];
    for (let d = 0; d < 17; d += 0.5) rect(g, ...at(d), 2, 2, d < 3 ? "#7a2f24" : WOOD[3]);
    const [mx, my] = at(18);
    rect(g, mx - 4, my - 4, 9, 8, "#374151");
    rect(g, mx - 3, my - 3, 7, 6, "#8b97a8");
    rect(g, mx - 3, my - 3, 7, 1, "#eef2f7");
    return;
  }
  const [hx, hy] = [ANVIL_X + ox, B - 28];
  rect(g, hx - 2, hy - 2, 17, 2, WOOD[3]);
  rect(g, hx - 2, hy - 2, 17, 1, "#e2bb80");
  rect(g, hx - 9, hy - 8, 8, 8, "#374151");
  rect(g, hx - 8, hy - 8, 6, 6, "#8b97a8");
  rect(g, hx - 8, hy - 8, 6, 1, "#eef2f7");
}
// o caldeirão é desenhado no chão das lojas: aqui, no chão do porão
function paintAt(g, fn) {
  g.save();
  g.translate(0, CELLAR - F);
  fn();
  g.restore();
}
export const drawCellarPot = (g, ox, t) => paintAt(g, () => drawCauldron(g, ox, t, POT_X, BREW));

// miniatura do item na estante (metade do desenho dele, ou a imagem da pasta)
const minis = new Map();
function drawMini(g, id, x, y) {
  const img = skinImg(itemSkinPath(id));
  if (img) return g.drawImage(img, x, y - 12, 12, 12);
  if (!minis.has(id)) {
    const [kind, name] = id.split(":");
    const { size, cells } = iconGrid(kind === "potion" ? `potion:${name}:0` : id); // sem as estrelas: não cabem
    const at = new Map(cells.map(([a, b, col]) => [b * size + a, col]));
    const out = [];
    for (let b = 0; b < size; b += 2) for (let a = 0; a < size; a += 2) {
      const four = [at.get(b * size + a), at.get(b * size + a + 1), at.get((b + 1) * size + a), at.get((b + 1) * size + a + 1)].filter(Boolean);
      if (four.length > 1) out.push([a / 2, b / 2, four.find((q, i) => four.indexOf(q) !== i) || four[0]]);
    }
    const low = Math.max(...out.map((q) => q[1]));
    minis.set(id, out.map(([a, b, col]) => [a, b - low - 1, col]));
  }
  minis.get(id).forEach(([a, b, col]) => px(g, x + a, y + b, col));
}
/** O que está guardado aparece nas estantes. */
export function drawShelves(g, ox, shelves = {}) {
  const have = new Set(Object.keys(shelves).map((id) => plainId(id)));
  RACKS.forEach(([a, b, all], r) => {
    const per = Math.floor((b - a) / STEP);
    // plantas: matos e picados são muitos, então aparecem os primeiros que você tem
    const items = r ? all : [...have].filter((id) => shelfOf(id) === "matos").sort().slice(0, per * BOARDS.length);
    items.forEach((id, i) => {
      if (!have.has(id)) return;
      const [x, y] = [a + 2 + ox + (i % per) * STEP, BOARDS[Math.floor(i / per)]];
      drawMini(g, id, x, y);
      // estrelas da poção: pontinhos dourados na tábua
      if (id.startsWith("potion:")) for (let k = 0, n = starsOf(id); k < n; k++) rect(g, x + 7 - n * 1.5 + k * 3, y + 1, 2, 2, "#ffcf33");
    });
  });
}
