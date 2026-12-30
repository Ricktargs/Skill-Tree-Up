/* =========================================================
   ÁRVORE-CASA (de fora): 3 em 1, no estilo da árvore da vila: a copa é
   de mangueira com ipê-amarelo e o tronco, de jabuticabeira
   Mesmos lugares de antes: porta no meio, varanda à direita,
   janelas e galhos; as mangas continuam usando TREE_BLOBS.
========================================================= */
import { beam, greens, lamp, moss, post, roof, vine, wall } from "./entrances.js";
import { BLOOM_MAX } from "../lib/garden.js";
import { jabuWood } from "./jabuBark.js";
import { CUT, WOOD } from "./mineEntrance.js";
import { disc, px, rect, rng } from "./pixelWorld.js";
import { hash, treeTools } from "./villageTree.js";
import { homeMix, mangoPal } from "./woodTree.js";

// até onde vão as folhas em cada coluna (0 = sem folhas ali): as mangas nascem no meio delas
export const FRINGE = [];
/** Onde nascem as florzinhas de ipê: metade embaixo (a vara alcança) e metade no alto da copa. */
export const BLOOMS = [];
function measureBlooms(leaf, width, top, ox) {
  const tuft = [-5, 0, 5].flatMap((dx) => [-5, 0, 5].map((dy) => [dx, dy]));
  [[40, 100], [-top + 8, 24]].forEach(([y0, y1], part) => {
    const got = [];
    for (let k = 0; got.length < BLOOM_MAX / 2 && k < 9000; k++) {
      const x = Math.round(20 + hash(k, part, 61) * (width - 40));
      const y = Math.round(y0 + hash(k, part, 62) * (y1 - y0));
      // longe do tronco e das janelas, no meio das folhas e sem encostar em outra flor
      if (y > 20 && Math.abs(x - width / 2) < 126) continue;
      if (got.some((q) => Math.hypot(q.x + ox - x, q.y - y) < (part ? 24 : 15))) continue;
      if (tuft.every(([dx, dy]) => leaf(x + dx, y + top + dy))) got.push({ x: x - ox, y });
    }
    // primeiro as de baixo; se faltar lugar, o espaço fica vazio
    for (let i = 0; i < BLOOM_MAX / 2; i++) BLOOMS[part * (BLOOM_MAX / 2) + i] = got[i] || null;
  });
}
function measureFringe(c, top, ox, leaves) {
  if (FRINGE.length) return;
  const { data, width, height } = c.getContext("2d").getImageData(0, 0, c.width, c.height);
  const green = new Set(leaves.map((h) => parseInt(h.slice(1), 16)));
  const leaf = (x, y) => {
    const i = (y * width + x) * 4;
    return x >= 0 && x < width && y >= 0 && y < height && green.has((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
  };
  measureBlooms(leaf, width, top, ox);
  const around = [-6, -3, 0, 3, 6].flatMap((dx) => [-6, -2, 2, 6].map((dy) => [dx, dy]));
  for (let x = 0; x < width; x++) {
    let y = top + 104;
    while (y > top && around.filter(([dx, dy]) => leaf(x + dx, y + dy)).length < 18) y--;
    FRINGE[x] = y - top;
  }
}

export function drawHouseTree(g, P, lights, { x: TX, ground, half, blobs, deck, deckY, doorX }) {
  const r = rng(77);
  const W = 1180;
  const TOP = 172;
  const H = TOP + ground + 24;
  const mix = homeMix(P);
  const T = treeTools(mangoPal(P), W, H, W / 2 - TX, TOP, 0, undefined, mix);
  Object.assign(T, jabuWood(T.dot, ground));
  const S = 1.35;
  // folhas do fundo, na sombra
  [[-300, -18, 170, 46], [300, -14, 170, 46], [0, -40, 260, 60], [-140, 18, 120, 34], [150, 14, 120, 34]].forEach(([dx, y, a, b], i) => T.lobe(TX + dx, y, a, b, 61 + i, 0.08, -1.5, S));
  // galhos grossos
  T.limb([[TX - 78, 84], [TX - 150, 30], [TX - 250, 36], [TX - 400, 2]], 30, 8, 2, 0);
  T.limb([[TX + 78, 74], [TX + 160, 26], [TX + 260, 34], [TX + 420, 2]], 30, 8, 3, 0);
  T.limb([[TX - 190, 34], [TX - 230, 20], [TX - 250, -10], [TX - 270, -40]], 14, 6, 6, 0);
  T.limb([[TX + 200, 30], [TX + 240, 14], [TX + 262, -10], [TX + 280, -40]], 14, 6, 7, 0);
  T.trunk(-30, ground + 4, half, (y) => TX + Math.sin(y * 0.02) * 1.5);
  T.limb([[TX - 40, 34], [TX - 60, 0], [TX - 110, -30], [TX - 170, -90]], 34, 12, 4, 0);
  T.limb([[TX + 36, 30], [TX + 56, -4], [TX + 120, -40], [TX + 180, -96]], 32, 12, 5, 0);
  // raízes
  [[-1, 112], [1, 116], [-1, 76], [1, 74]].forEach(([d, x], i) => T.limb([[TX + d * (x - 26), ground - 62], [TX + d * x, ground - 26], [TX + d * (x + 30), ground - 8], [TX + d * (x + 92), ground + 3]], 19, 5, 12 + i, 0));
  // copa: segue os mesmos tufos das mangas e cresce para cima
  [[0, -92, 250, 58], [-220, -70, 170, 50], [226, -72, 170, 50], [-390, -34, 110, 42], [396, -36, 110, 42]].forEach(([dx, y, a, b], i) => T.lobe(TX + dx, y, a, b, 3 + i * 2, 0, 0.15, S));
  [...blobs].sort((a, b) => a[1] - b[1]).forEach(([x, y, rr], i) => T.lobe(x, y - 4, rr * 0.86, rr * 0.8, 23 + i, 0, -0.1, S));
  // ramos cheios de folhas caindo na frente dos galhos: as mangas ficam aqui, ao alcance da vara
  for (let i = 0; i < 9; i++) T.lobe(TX - 452 + i * 41, 34 + ((i * 5) % 3) * 6, 38, 28 + ((i * 7) % 3) * 5, 71 + i, 0, -0.05, S);
  for (let i = 0; i < 5; i++) T.lobe(TX + 146 + i * 38, 32 + ((i * 5) % 3) * 6, 36, 27 + ((i * 7) % 3) * 5, 87 + i, 0, -0.05, S);
  // cipós: cada um nasce na última folha da coluna dele
  for (let i = 0; i < 16; i++) {
    const [bx, by, br] = blobs[(i * 7) % blobs.length];
    const x = Math.round(bx + (((i * 37) % 60) - 30));
    if (Math.abs(x - TX) < 130) continue;
    let y0 = Math.min(104, Math.round(by + br * 1.4));
    while (y0 > -60 && ![0, 2, 4, 7].every((k) => T.has(x - 1, y0 - k) && T.has(x + 1, y0 - k))) y0--;
    if (y0 <= -60) continue;
    y0 -= 4;
    const len = 12 + ((i * 53) % 26);
    for (let k = 0; k < len; k++) {
      const vx = x + Math.round(Math.sin(k * 0.16 + i) * 2);
      T.dot(vx, y0 + k, T.LEAF[1]);
      if (k % 3 === 0) T.dot(vx + (k % 2 ? 1 : -1), y0 + k, T.LEAF[2]);
      if (k % 5 === 1) T.dot(vx + (k % 2 ? -1 : 1), y0 + k, T.LEAF[3]);
    }
  }
  // florada da mangueira na primavera
  const { bloom } = mangoPal(P);
  if (bloom) for (let i = 0; i < 260; i++) {
    const [bx, by, br] = blobs[i % blobs.length];
    T.box(Math.round(bx + (r() - 0.5) * br * 1.6), Math.round(by - 20 + (r() - 0.5) * br * 1.6), 2, 2, bloom, 0);
  }
  const tree = T.finish();
  g.drawImage(tree, TX - W / 2, -TOP);
  measureFringe(tree, TOP, W / 2 - TX, [...T.LEAF, ...mix.green, ...mix.mid, ...mix.gold]);

  /* ---------- varanda ---------- */
  const [d0, d1] = deck;
  for (let k = 0; k < 30; k++) rect(g, d0 + 52 + k, deckY + 34 - k, 4, 4, k % 5 ? WOOD[2] : WOOD[1]);
  rect(g, d0, deckY, d1 - d0, 3, WOOD[4]);
  rect(g, d0, deckY, d1 - d0, 1, "#e2bb80");
  rect(g, d0, deckY + 3, d1 - d0, 4, WOOD[2]);
  rect(g, d0, deckY + 7, d1 - d0, 2, WOOD[0]);
  for (let x = d0 + 8; x < d1; x += 9) rect(g, x, deckY + 1, 1, 6, WOOD[1]);
  for (let x = d0 + 42; x < d1 - 2; x += 12) post(g, x, deckY, 3, 17);
  rect(g, d0 + 42, deckY - 18, d1 - d0 - 42, 2, WOOD[4]);
  rect(g, d0 + 42, deckY - 10, d1 - d0 - 42, 1, WOOD[3]);
  post(g, d1 - 5, deckY, 5, 21);
  const G = greens(P);
  rect(g, d1 - 22, deckY - 8, 12, 8, "#b45309");
  rect(g, d1 - 23, deckY - 9, 14, 3, "#d97706");
  [[-19, -13, 4], [-13, -14, 4], [-16, -18, 4]].forEach(([dx, dy, R]) => disc(g, d1 + dx, deckY + dy, R, G[1]));
  if (!P.snow) [[-20, -15], [-13, -17], [-16, -20], [-11, -13]].forEach(([dx, dy], i) => rect(g, d1 + dx, deckY + dy, 2, 2, ["#f472b6", "#fde047", "#ffffff", "#f87171"][i]));
  for (let x = d0 + 40; x < d1 - 4; x += 15) vine(g, x, deckY + 9, 6 + ((x * 7) % 12), P, x);

  const arch = (cx, base, hw, h, seams) => {
    for (let j = 0; j < h; j++) {
      const at = (R) => (j < R ? Math.round(Math.sqrt(Math.max(0, R * R - (R - j) ** 2))) : R);
      const w = at(hw);
      rect(g, cx - w, base - h + j, w * 2 + 1, 1, WOOD[0]);
      if (j > 1) {
        const q = w - 2;
        for (let i = -q; i <= q; i++) px(g, cx + i, base - h + j, (i + 60) % seams === 0 ? WOOD[1] : i > q * 0.5 ? WOOD[2] : (i + 60) % seams === 1 ? WOOD[4] : WOOD[3]);
      }
    }
  };
  arch(doorX, deckY, 12, 38, 6);
  rect(g, doorX + 6, deckY - 17, 2, 2, "#facc15");

  /* ---------- janelas ---------- */
  const round = (x, y, R) => {
    disc(g, x, y, R + 4, WOOD[0]);
    disc(g, x, y, R + 3, WOOD[4]);
    disc(g, x, y, R + 1, WOOD[1]);
    disc(g, x, y, R, "#28405e");
    disc(g, x - 2, y - 2, R - 3, "#4a7aa8");
    disc(g, x - 3, y - 4, Math.max(1, R - 8), "#a9d4f2");
    rect(g, x - R, y, R * 2 + 1, 2, WOOD[2]);
    rect(g, x, y - R, 2, R * 2 + 1, WOOD[2]);
    lights.push({ x, y, r: R, round: true, glow: R + 12 });
  };
  round(TX - 58, 118, 12);
  round(TX + 6, 74, 9);
  const wx = TX + 40;
  const wy = 128;
  roof(g, wx + 11, wy - 3, 21, 9, P, r);
  rect(g, wx - 3, wy - 3, 28, 30, WOOD[0]);
  rect(g, wx - 2, wy - 2, 26, 28, WOOD[3]);
  rect(g, wx, wy, 22, 24, "#28405e");
  rect(g, wx + 1, wy + 1, 9, 10, "#4a7aa8");
  rect(g, wx + 13, wy + 1, 8, 10, "#3b5f86");
  rect(g, wx + 2, wy + 2, 4, 3, "#a9d4f2");
  rect(g, wx + 11, wy, 1, 24, WOOD[0]);
  rect(g, wx, wy + 11, 22, 1, WOOD[0]);
  lights.push({ x: wx, y: wy, w: 22, h: 24, glow: 20 });
  rect(g, wx - 5, wy + 27, 32, 5, WOOD[1]);
  rect(g, wx - 5, wy + 27, 32, 1, WOOD[4]);
  for (let k = 0; k < 30; k++) px(g, wx - 4 + k, wy + 25 + (k % 2), G[1]);
  for (let k = 0; k < 9; k++) rect(g, wx - 4 + k * 3.4, wy + 23 + (k % 2), 2, 2, P.flower[k % Math.max(1, P.flower.length)] || G[2]);

  /* ---------- porta: arco de pedra, telhadinho e lampiões ---------- */
  for (let j = 0; j < 58; j++) {
    const R = 30;
    const w = j < R ? Math.round(Math.sqrt(R * R - (R - j) ** 2)) : R;
    for (let i = -w; i <= w; i++) {
      const y = ground - 58 + j;
      const a = j < R ? Math.floor((Math.atan2(R - j, i) / Math.PI) * 11) : 20 + Math.floor((j - R) / 7) + (i < 0 ? 0 : 5);
      const a2 = j < R ? Math.floor((Math.atan2(R - j + 1, i - 1) / Math.PI) * 11) : 20 + Math.floor((j - R + 1) / 7) + (i < 0 ? 0 : 5);
      const C = CUT[(((a * 7) % 3) + 3) % 3];
      px(g, TX + i, y, i === -w || i === w || j === 0 ? "#22252d" : a !== a2 ? "#3f3a35" : Math.hypot(i, Math.max(0, R - j)) > 27 ? C[4] : i > 12 ? C[2] : C[3]);
    }
  }
  arch(TX, ground, 22, 51, 7);
  [ground - 37, ground - 14].forEach((y) => {
    rect(g, TX - 20, y, 41, 3, "#374151");
    rect(g, TX - 20, y, 41, 1, "#6b7280");
    [-17, 0, 17].forEach((k) => px(g, TX + k, y + 1, "#d1d5db"));
  });
  disc(g, TX + 12, ground - 24, 3, "#92660a");
  disc(g, TX + 12, ground - 24, 2, "#facc15");
  disc(g, TX, ground - 41, 5, WOOD[0]);
  disc(g, TX, ground - 41, 3, "#28405e");
  lights.push({ x: TX, y: ground - 41, r: 3, round: true, glow: 8 });
  [TX - 40, TX + 34].forEach((x) => post(g, x, ground, 6, 62));
  beam(g, TX - 46, ground - 66, 93, 6);
  roof(g, TX, ground - 65, 54, 17, P, r);
  const top = (X) => 65 + 17 - Math.floor((Math.abs(X - TX) / 54) * 17);
  moss(g, TX - 49, P.snow ? TX + 49 : TX - 16, ground, top, P, r);
  if (!P.snow) moss(g, TX + 26, TX + 49, ground, top, P, r);
  lamp(g, TX - 32, ground - 57, lights);
  lamp(g, TX + 32, ground - 57, lights);
  vine(g, TX - 41, ground - 60, 34, P, 2, "#f472b6");
  vine(g, TX + 41, ground - 60, 26, P, 4, "#f472b6");
  // placa com coração
  rect(g, TX - 11, ground - 65, 23, 12, WOOD[0]);
  rect(g, TX - 10, ground - 64, 21, 10, WOOD[4]);
  [[-3, 2], [-2, 2], [2, 2], [3, 2], [-4, 3], [-3, 3], [-2, 3], [-1, 3], [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [-3, 4], [-2, 4], [-1, 4], [0, 4], [1, 4], [2, 4], [3, 4], [-2, 5], [-1, 5], [0, 5], [1, 5], [2, 5], [-1, 6], [0, 6], [1, 6], [0, 7]].forEach(([a, b]) => px(g, TX + a, ground - 64 + b, "#e11d48"));
  // degraus de pedra
  wall(g, TX - 34, TX + 34, ground + 5, () => 5, r);
  rect(g, TX - 34, ground, 69, 1, CUT[1][4]);
}
