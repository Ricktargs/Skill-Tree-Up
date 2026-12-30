/* =========================================================
   HORTA E MADEIREIRA NA PRAIA E NA ILHA VOADORA (vistas de cima)
   No lugar da mata fechada, a praia acaba no mar (com um trapiche
   na saída) e a ilha acaba no céu (com a beirada de rocha e uma
   prancha de madeira na saída).
========================================================= */
import { softCanvas } from "./artCache.js";
import { drawCrown, noise, pebble, shrub, tuft } from "./clearing.js";
import { post } from "./entrances.js";
import { WOOD } from "./mineEntrance.js";
import { PAL, px, rect } from "./pixelWorld.js";
import { drawPalm } from "./palmPose.js";
import { palmSprite, treeSpriteFor } from "./trees.js";
import { hash } from "./villageTree.js";

const MW = 384;
const MH = 256;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Cenário que tem fundo próprio na horta e na madeireira ("" = a mata). */
export const ownLand = (scene) => (scene === "praia" || scene === "ilha" ? scene : "");
/** Tons do chão: na praia, areia no lugar da grama. */
export const SAND_TONES = {
  grass: ["#c79a55", "#dcb56e", "#ebc985", "#f4d99c", "#fdeabb"],
  snow: ["#b9c3c6", "#d3dbdc", "#e6ebea", "#f4f7f6", "#ffffff"]
};

/* ---------- o que fica em volta (emenda nos quatro lados) ---------- */
// ruído que emenda: s precisa dividir 384 e 256
const wrap = (x, y, s, seed) => {
  const nx = MW / s;
  const ny = MH / s;
  const X = Math.floor(x / s);
  const Y = Math.floor(y / s);
  const u = x / s - X;
  const v = y / s - Y;
  const a = u * u * (3 - 2 * u);
  const b = v * v * (3 - 2 * v);
  const at = (i, j) => hash(((i % nx) + nx) % nx, ((j % ny) + ny) % ny, seed);
  return (at(X, Y) * (1 - a) + at(X + 1, Y) * a) * (1 - b) + (at(X, Y + 1) * (1 - a) + at(X + 1, Y + 1) * a) * b;
};
const SEA = ["#1c6fa6", "#2380b6", "#2c92c4", "#3aa6d0", "#5cbfdd"];
function seaTile(g) {
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const v = wrap(x, y, 64, 1) * 2.2 + wrap(x, y, 16, 2) * 1.3 + (hash(x >> 1, y >> 1, 3) - 0.5) * 0.5;
    px(g, x, y, SEA[clamp(Math.round(v), 0, 3)]);
  }
  // cristas das ondas: risquinhos curvos
  for (let i = 0; i < 150; i++) {
    const x = Math.floor(hash(i, 1, 4) * MW);
    const y = Math.floor(hash(i, 2, 4) * MH);
    const w = 5 + Math.floor(hash(i, 3, 4) * 10);
    for (let k = 0; k < w; k++) px(g, (x + k) % MW, (y + (k < 2 || k > w - 3 ? 1 : 0)) % MH, i % 4 ? SEA[4] : "#b9eaf3");
  }
}
const SKY = ["#6fb4e2", "#7dbde7", "#8cc8ec"];
function skyTile(g) {
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) px(g, x, y, SKY[clamp(Math.round(wrap(x, y, 64, 5) * 2 + (hash(x >> 1, y >> 1, 6) - 0.5) * 0.5), 0, 2)]);
  // nuvens vistas de cima, em montes de tufos
  const puffs = [];
  for (let n = 0; n < 9; n++) {
    const cx = hash(n, 1, 7) * MW;
    const cy = hash(n, 2, 7) * MH;
    for (let k = 0; k < 9; k++) puffs.push([cx + (hash(n, k, 8) - 0.5) * 84, cy + (hash(n, k, 9) - 0.5) * 34, 8 + hash(n, k, 10) * 13]);
  }
  [["#5a9fd0", 5, 7, 0], ["#c3dcf0", 0, 3, 0], ["#e6f1fa", 0, 0, 1], ["#ffffff", -2, -3, 4]].forEach(([col, dx, dy, less]) => puffs.forEach(([x, y, R]) => {
    const q = R - less;
    for (let j = -Math.ceil(q); j <= q; j++) {
      const w = Math.sqrt(Math.max(0, q * q - j * j));
      for (let i = -Math.round(w); i <= w; i++) px(g, (((Math.round(x + dx + i) % MW) + MW) % MW), (((Math.round(y + dy + j) % MH) + MH) % MH), col);
    }
  }));
}
const tiles = new Map();
/** O mar ou o céu que enche a tela em volta do mapa. */
export function sceneTile(scene) {
  if (!tiles.has(scene)) {
    const { c, g } = softCanvas(MW, MH);
    (scene === "praia" ? seaTile : skyTile)(g);
    tiles.set(scene, c);
  }
  return tiles.get(scene);
}

/* ---------- beirada ---------- */
const FACE = ["#2c2320", "#4a3a34", "#65503f", "#80664c", "#9d8060"];
/** Recorta o chão no contorno da praia ou da ilha e pinta o que vem depois dele. */
function shore(g, box, scene, P) {
  const { c, g: q } = softCanvas(box.w, box.h);
  const tile = sceneTile(scene);
  for (let y = Math.floor(box.y / MH) * MH; y < box.y + box.h; y += MH) for (let x = Math.floor(box.x / MW) * MW; x < box.x + box.w; x += MW) q.drawImage(tile, x - box.x, y - box.y);
  const img = q.getImageData(0, 0, box.w, box.h);
  const D = img.data;
  const inks = {};
  const ink = (h) => inks[h] || (inks[h] = [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)));
  const isle = scene === "ilha";
  const S = P.snow ? SAND_TONES.snow : SAND_TONES.grass;
  // quanto o ponto está para dentro da terra; embaixo a ilha precisa de espaço para a rocha
  const deep = new Float32Array(box.w * box.h);
  for (let y = 0; y < box.h; y++) for (let x = 0; x < box.w; x++) {
    const X = x + box.x;
    const Y = y + box.y;
    const wob = 5 + noise(X, Y, 46, 90) * 17 + (noise(X, Y, 13, 91) - 0.5) * 8;
    const sides = Math.min(x, box.w - 1 - x);
    const ends = Math.min(y, box.h - 1 - y - (isle ? 27 : 4));
    // cantos arredondados
    const R = 60;
    const near = sides < R && ends < R ? R - Math.hypot(R - sides, R - ends) : Math.min(sides, ends);
    deep[y * box.w + x] = near - wob;
  }
  for (let y = 0; y < box.h; y++) for (let x = 0; x < box.w; x++) {
    const i = y * box.w + x;
    const d = deep[i];
    let col = null;
    if (d >= 0) {
      if (isle ? d > 3 : d > 12) {
        D[i * 4 + 3] = 0;
        continue;
      }
      if (isle) col = P.snow ? "#ffffff" : d < 1.4 ? P.grass[1] : P.grass[2];
      else col = d < 7 + noise(x, y, 9, 92) * 5 ? (d < 3 ? S[0] : S[1]) : null;
      if (!col) {
        D[i * 4 + 3] = 0;
        continue;
      }
    } else if (isle) {
      // parede de rocha por baixo da beirada de baixo
      const tall = 16 + Math.round(noise(x + box.x, 5, 9, 93) * 12 + (Math.abs((x % 22) - 11) / 11) * 7);
      let k = 1;
      while (k <= tall && y - k >= 0 && deep[i - k * box.w] < 0) k++;
      if (k <= tall && y - k >= 0) col = k < 4 ? (P.snow ? "#cfdfe9" : P.grass[1]) : k > tall - 2 ? FACE[0] : FACE[clamp(Math.round(3.6 - (k / tall) * 3 + (hash((x + box.x) >> 2, k >> 2, 94) - 0.5) * 2), 0, 4)];
    } else if (d > -3) col = "#ffffff";
    else if (d > -9 - noise(x, y, 11, 95) * 5) col = "#8fe0e4";
    else if (d > -13 && d < -11 && noise(x, y, 14, 96) > 0.45) col = "#dff6fb";
    else if (d > -20) col = "#58c4d8";
    if (!col) continue;
    const [a, b, e] = ink(col);
    D[i * 4] = a;
    D[i * 4 + 1] = b;
    D[i * 4 + 2] = e;
    D[i * 4 + 3] = 255;
  }
  q.putImageData(img, 0, 0);
  g.drawImage(c, box.x, box.y);
}
/** Prancha de madeira que sai da porteira e passa da beirada. */
function deck(g, mid, y0, y1, P) {
  const half = 27;
  g.fillStyle = "rgba(10, 30, 50, 0.3)";
  g.fillRect(mid - half + 5, y0 + 8, half * 2, y1 - y0 - 8);
  for (let y = y0, i = 0; y < y1; y += 8, i++) {
    const k = hash(i, 1, 97) > 0.5 ? 1 : 0;
    const w = Math.round(hash(i, 2, 97) * 3);
    rect(g, mid - half - w, y, half * 2 + w * 2, 8, WOOD[0]);
    rect(g, mid - half - w + 1, y, half * 2 + w * 2 - 2, 7, WOOD[4 - k]);
    rect(g, mid - half - w + 1, y, half * 2 + w * 2 - 2, 1, P.snow ? "#ffffff" : "#e2bb80");
    rect(g, mid - half - w + 1, y + 6, half * 2 + w * 2 - 2, 1, WOOD[2]);
    [-half + 4, half - 5].forEach((d) => rect(g, mid + d, y + 3, 2, 1, "#4b5563"));
  }
  [-half - 3, half - 4].forEach((d) => {
    for (let y = y0 + 6; y < y1 - 8; y++) rect(g, mid + d + 3, y - 12, 2, 1, y % 4 < 2 ? "#e2c994" : "#b8965a");
    for (let y = y0 + 6; y < y1 + 6; y += 26) { post(g, mid + d, Math.min(y, y1 - 1), 7, 18); rect(g, mid + d, Math.min(y, y1 - 1) - 18, 7, 2, P.snow ? "#ffffff" : "#e2bb80"); }
  });
}

/* ---------- enfeites ---------- */
function shell(g, x, y, i) {
  const C = [["#b9657c", "#f2a9bd", "#ffdbe5"], ["#a98a5a", "#efe0b8", "#fffbe8"], ["#8b6fb8", "#cdb6ee", "#f1e6ff"]][i % 3];
  rect(g, x - 2, y - 2, 6, 3, C[0]);
  rect(g, x - 1, y - 4, 4, 4, C[1]);
  [0, 2].forEach((d) => rect(g, x - 1 + d, y - 4, 1, 3, C[2]));
}
function star(g, x, y, i) {
  const [c, l] = [["#d9622b", "#ffb27a"], ["#d14a7c", "#ffb0d0"]][i % 2];
  [[0, -4], [0, -3], [-1, -2], [0, -2], [1, -2], [-4, -1], [-3, -1], [-2, -1], [-1, -1], [1, -1], [2, -1], [3, -1], [4, -1], [-2, 0], [-1, 0], [1, 0], [2, 0], [-3, 1], [-2, 1], [2, 1], [3, 1], [-3, 2], [3, 2]].forEach(([a, b]) => px(g, x + a, y + b, c));
  [[0, -1], [0, 0], [0, -2]].forEach(([a, b]) => px(g, x + a, y + b, l));
}
function crystal(g, x, y, i) {
  const [a, b, c, d] = [["#125a78", "#1f8fb0", "#58cfe4", "#d2fbff"], ["#3b2a86", "#5b4bc8", "#8f86f0", "#d6d2ff"]][i % 2];
  rect(g, x - 7, y, 15, 2, "rgba(20, 24, 10, 0.35)");
  [[-4, 10, 2], [4, 8, 2], [0, 17, 3]].forEach(([dx, h, w]) => { for (let k = 0; k < h; k++) { const m = Math.min(w, h - k); for (let q = -m; q <= m; q++) px(g, x + dx + q, y - k, Math.abs(q) === m ? a : q < 0 ? d : k % 5 === 0 ? c : b); } });
}
/** Conchas, estrelas-do-mar, capim da duna e pedrinhas na areia. */
export function beachBits(g, r, P, n, spot, free) {
  for (let i = 0; i < n; i++) {
    const [x, y] = spot().map(Math.round);
    if (!free(x, y)) continue;
    const k = r();
    if (k < 0.3) tuft(g, x, y, P, k < 0.12);
    else if (k < 0.55) shell(g, x, y, i);
    else if (k < 0.68) star(g, x, y, i);
    else if (k < 0.85) pebble(g, x, y, 4 + Math.floor(r() * 5), i);
    else for (let q = 0; q < 8; q++) px(g, x + Math.round((r() - 0.5) * 16), y + Math.round((r() - 0.5) * 7), P.snow ? "#ffffff" : q % 2 ? "#fff3cf" : "#c79a55");
  }
}
/**
 * Beirada, saída e árvores em volta do mapa. `box` = pedaço que aparece; `land` = [x0, y0, x1, y1] da parte de
 * dentro (as árvores ficam fora dela); `gate` = meio da saída; `deckY` = de onde a prancha sai.
 */
/** Folga em cima do mapa, para as copas da fileira de trás aparecerem inteiras. */
export const RING_HEAD = 64;
/** Junta a folga ao desenho pronto (`c` = o pedaço `box` do mapa) e pinta nela só o alto das copas. */
export function withHead(c, box, crowns) {
  const { c: out, g } = softCanvas(c.width, c.height + RING_HEAD);
  g.drawImage(c, 0, RING_HEAD);
  g.beginPath();
  g.rect(0, 0, out.width, RING_HEAD);
  g.clip();
  g.translate(-box.x, RING_HEAD - box.y);
  crowns.forEach((draw) => draw(g));
  return out;
}
/** Árvores e enfeites em volta; devolve as árvores altas, para o withHead. */
export function sceneRing(g, r, box, land, season, scene, gate, deckY) {
  const P = PAL[season] || PAL.verao;
  const beach = scene === "praia";
  shore(g, box, scene, P);
  deck(g, gate, deckY, box.y + box.h - 5, P);
  const [x0, y0, x1, y1] = land;
  const gapX = x0 - box.x;
  const gapY = y0 - box.y;
  const list = [];
  const add = (x, y, small) => list.push([x + (r() - 0.5) * 8, y + (r() - 0.5) * 5, small]);
  // em cima: fileira folgada; dos lados: alternadas; embaixo: só arbustos baixos, para não tapar a cerca
  for (let x = x0 + 4; x < x1; x += beach ? 58 : 44) add(x, y0 - gapY * 0.12, false);
  for (let y = y0 + 34, i = 0; y < y1 - 6; y += beach ? 54 : 38, i++) [box.x + gapX * 0.62, box.x + box.w - gapX * 0.62].forEach((x) => add(x + (i % 2 ? 6 : -6), y, i % 3 === 2));
  const crowns = [];
  const tall = (draw) => { draw(g); crowns.push(draw); };
  list.sort((a, b) => a[1] - b[1]).forEach(([x, y, small], i) => {
    x = Math.round(x);
    y = Math.round(y);
    if (beach) {
      const img = small ? treeSpriteFor("coqueiro", 2, season) : palmSprite(i * 5 + 1, "bare", season);
      tall((q) => (small ? q.drawImage(img, x - Math.round(img.width / 2), y - img.height + 4) : drawPalm(q, img, x, y)));
    } else if (small) crystal(g, x, y, i);
    else {
      const n = Math.floor(r() * 32);
      tall((q) => drawCrown(q, x, y, n, season));
    }
  });
  for (let x = x0 + 8, i = 0; x < x1; x += 46, i++) if (Math.abs(x - gate) > 52) {
    const y = Math.round(y1 + 34 + r() * 5);
    if (beach) [star, shell, tuft][i % 3](g, Math.round(x), y, i % 3 === 2 ? P : i, true);
    else if (i % 3 === 1) crystal(g, Math.round(x), y, i);
    else shrub(g, x, y, Math.floor(r() * 32), season);
  }
  return crowns;
}
