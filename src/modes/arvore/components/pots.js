// =========================================================
// POTE E JARDINEIRA (plantas e árvores em qualquer lugar do mapa)
// O pote de barro leva uma planta da horta; a jardineira redonda,
// uma árvore. (x, y) = o chão, no meio do vaso.
// Dentro de casa a árvore cresce menor, para caber no andar.
// =========================================================
import { CROPS, FRUIT_OF, WILD, hasFruit, treeStage } from "../lib/garden.js";
import { softCanvas } from "./artCache.js";
import { drawCrop } from "./farmWorld.js";
import { px, rect } from "./pixelWorld.js";
import { drawSapling } from "./stumps.js";
import { wormSprite } from "./worms.js";
import { PICKED, treeFile, treeSpriteFor } from "./trees.js";
import { hash } from "./villageTree.js";
import { WOOD_H, WOOD_W, woodTree } from "./woodTree.js";
import { SPRITES, seasonImg, skinImg } from "../../../shared/skins.js";

export const POT_SIZE = { pote: [22, 17], jardineira: [48, 20], [WILD]: [18, 0] }; // WILD = mato direto na terra, sem vaso
const OUT = "#24160d";
const CLAY = ["#7a3318", "#9c4523", "#bd5c31", "#d97c48", "#f0a874"];
const PLANK = ["#4b2e14", "#6f4522", "#94602f", "#b57d42", "#d9a868"];
const IRON = ["#2b303b", "#4a5262", "#8b95a7"];
const SOIL = ["#2a170d", "#3d2415", "#5b3820"];
const tone = (u) => (u < -0.72 ? 2 : u < -0.2 ? 4 : u < 0.3 ? 3 : u < 0.72 ? 2 : 1); // luz da esquerda
/** Pinta o vaso vazio com o canto em (0, 0). */
export function drawPotArt(g, kind) {
  const [w, h] = POT_SIZE[kind];
  const mid = (w - 1) / 2;
  if (kind === "pote") {
    // corpo que afina para baixo, com um friso, e a borda larga
    for (let y = 5; y < h; y++) {
      const hw = Math.round(9 - ((y - 5) / (h - 5)) * 3);
      for (let x = -hw; x <= hw; x++) {
        const u = x / hw;
        let k = tone(u) - (y > h - 3 ? 1 : 0) - (y === 5 ? 2 : 0);
        if (y === 10) k = Math.min(4, k + (Math.abs(x) % 3 === 0 ? 1 : -1));
        px(g, Math.round(mid + x), y, Math.abs(x) === hw || y === h - 1 ? OUT : CLAY[Math.max(0, k)]);
      }
    }
    for (let y = 0; y < 5; y++) for (let x = 0; x < w; x++) {
      const edge = x === 0 || x === w - 1 || y === 0 || y === 4;
      if ((x === 0 || x === w - 1) && (y === 0 || y === 4)) continue;
      px(g, x, y, edge ? OUT : y === 1 && x > 2 && x < w - 3 ? SOIL[(x * 5) % 3] : CLAY[Math.min(4, tone((x - mid) / mid) + (y === 2 ? 1 : 0))]);
    }
    return;
  }
  // jardineira: tina redonda de tábuas com dois aros de ferro
  for (let y = 0; y < h; y++) {
    const hw = Math.round(23 - (y / h) * 3);
    for (let x = -hw; x <= hw; x++) {
      const u = x / hw;
      if ((y === 0 || y === h - 1) && Math.abs(x) > hw - 2) continue;
      const hoop = y === 6 || y === 7 || y === 15 || y === 16;
      const seam = Math.round(Math.asin(Math.max(-1, Math.min(1, u))) * 9) !== Math.round(Math.asin(Math.max(-1, Math.min(1, (x - 1) / hw))) * 9);
      let k = tone(u) - (y > h - 4 ? 1 : 0) + (hash(x, y >> 2, 3) > 0.8 ? 1 : 0);
      if (seam) k -= 2;
      let col = PLANK[Math.max(0, Math.min(4, k))];
      if (hoop) col = IRON[y % 2 ? (u < -0.2 && u > -0.6 ? 2 : 1) : u < 0 ? 1 : 0];
      if (y === 1 && Math.abs(x) < hw - 2) col = SOIL[(Math.abs(x) * 7) % 3];
      if (y === 2 && Math.abs(x) < hw - 2) col = SOIL[1];
      px(g, Math.round(mid + x), y, Math.abs(x) === hw || y === 0 || y === h - 1 ? OUT : col);
    }
  }
}
const cache = new Map();
function potImg(kind) {
  const skin = skinImg(kind === "pote" ? SPRITES.pot : SPRITES.planter);
  if (skin) return skin;
  if (!cache.has(kind)) {
    const { c, g } = softCanvas(...POT_SIZE[kind]);
    drawPotArt(g, kind);
    cache.set(kind, c);
  }
  return cache.get(kind);
}
// tamanho de cada fase da árvore dentro de casa
const INSIDE = [0, 0.3, 0.4, 0.52];
// dentro de casa e nos andares da vila a árvore fica menor
const small = (q) => q.where === "in" || Boolean(q.town);
function smallTree(type, stage, season, bare) {
  const key = `${type}|${stage}|${season}|${bare}`;
  if (!cache.has(key)) {
    const file = treeFile(type, bare ? PICKED : stage);
    const skin = seasonImg(file, season);
    if (skin) {
      const { c, g } = softCanvas(WOOD_W, WOOD_H);
      const k = INSIDE[stage] / [0, 0.5, 0.75, 1][stage];
      g.imageSmoothingEnabled = false;
      g.drawImage(skin, (WOOD_W * (1 - k)) / 2, (WOOD_H - 4) * (1 - k), WOOD_W * k, WOOD_H * k);
      cache.set(key, c);
    } else cache.set(key, woodTree(type, season, INSIDE[stage], bare ? "bare" : "all", stage === 3));
  }
  return cache.get(key);
}
/** Onde está a minhoca do vaso: vai e volta em `reach`, parando no meio do caminho e nas pontas. */
export function potWorm(t, reach) {
  // trechos: [segundos, de, até] (de = até: parada)
  const LEGS = [[2.6, -1, 0.2], [1.8, 0.2, 0.2], [1.9, 0.2, 1], [2.6, 1, 1], [3.4, 1, -0.4], [1.4, -0.4, -0.4], [1.5, -0.4, -1], [3, -1, -1]];
  let k = t % LEGS.reduce((n, [d]) => n + d, 0);
  let dir = -1;
  for (const [d, from, to] of LEGS) {
    if (to !== from) dir = Math.sign(to - from);
    if (k <= d) return { x: (from + (to - from) * (k / d)) * reach, dir, walk: to !== from };
    k -= d;
  }
  return { x: -reach, dir, walk: false };
}
/** Desenha um vaso com o que está plantado nele. */
export function drawPot(g, pot, x, season, t, now) {
  const [w, h] = POT_SIZE[pot.kind];
  const y = Math.round(pot.y);
  const top = y - h;
  if (pot.kind === WILD) return drawCrop(g, Math.round(x) - 16, y - 27, pot.plant, t);
  g.fillStyle = "rgba(16, 12, 24, 0.3)";
  g.fillRect(Math.round(x - w / 2) - 2, y - 1, w + 4, 2);
  const b = pot.plant;
  // a planta sai de trás da borda do vaso
  // na jardineira o mato se espalha e enche a tina
  if (b && b.crop && CROPS[b.crop]) (pot.kind === "jardineira" ? [-13, 13, 0] : [0]).forEach((d) => drawCrop(g, Math.round(x) - 16 + d, top - 25, b, t));
  else if (b && b.type) {
    const stage = treeStage(b, now);
    const bare = stage === 3 && Boolean(FRUIT_OF[b.type]) && !hasFruit(b, b.type, now);
    if (stage === 0) drawSapling(g, Math.round(x), top + 4, b.type);
    else {
      const img = small(pot) ? smallTree(b.type, stage, season, bare) : treeSpriteFor(b.type, bare ? PICKED : stage, season);
      // sem a sombra e as folhas do chão: só do tronco para cima
      const H = (img.naturalHeight || img.height) - 7;
      const W = img.naturalWidth || img.width;
      g.drawImage(img, 0, 0, W, H, Math.round(x - W / 2), top + 3 - H, W, H);
    }
  }
  g.drawImage(potImg(pot.kind), Math.round(x - w / 2), top, w, h);
  // a minhoca do húmus passeando na borda
  if (pot.humus > now) {
    const { x: wx, dir, walk } = potWorm(t + (pot.x % 17), pot.kind === "pote" ? 4 : 16);
    g.save();
    g.translate(Math.round(x + wx), top - 5);
    if (dir < 0) g.scale(-1, 1);
    g.drawImage(wormSprite(walk ? Math.floor(t * 3) % 2 : 0), -6, 0);
    g.restore();
  }
  // terra molhada: gotinhas brilhando na borda
  if (b && b.wetUntil > now) (pot.kind === "pote" ? [[-5, 1], [3, 1]] : [[-15, 1], [-4, 1], [9, 1]]).forEach(([a, c], i) => Math.sin(t * 2 + i * 2) > 0 && rect(g, Math.round(x + a), top + c, 2, 1, "#93c5fd"));
}
/** O mouse em (x, y) está em cima deste vaso ou do que cresce nele? */
export function overPot(q, x, y, now) {
  const [w, h] = POT_SIZE[q.kind];
  const up = q.y - y;
  if (up < -2) return false;
  if (up <= h) return Math.abs(x - q.x) <= w / 2 + 1;
  if (!q.plant) return false;
  if (q.plant.crop) return up < h + 27 && Math.abs(x - q.x) < (q.kind === "jardineira" ? 25 : 14);
  const stage = treeStage(q.plant, now);
  const k = small(q) ? INSIDE[stage] : [0, 0.5, 0.75, 1][stage];
  return stage === 0 ? up < h + 18 && Math.abs(x - q.x) < 12 : up < h + WOOD_H * k && Math.abs(x - q.x) < WOOD_W * k * 0.45;
}
/** Os vasos deste lugar, na ordem em que foram postos. */
export function drawPots(g, pots, place, ox, cw, season, t, now) {
  (pots || []).forEach((q) => q.where === place && q.x + ox > -80 && q.x + ox < cw + 80 && drawPot(g, q, Math.round(q.x + ox), season, t, now));
}
