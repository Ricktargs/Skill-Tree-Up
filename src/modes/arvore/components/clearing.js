/* =========================================================
   CLAREIRA (chão e mata da horta e da madeireira, vistos de cima)
   Grama em manchas com tufos, terra batida de borda irregular,
   lajes com musgo e a mata fechada em volta, com as mesmas folhas
   da árvore gigante. É a versão "de fora" do que a mina tem.
========================================================= */
import { LEAVES } from "./treeTones.js";
import { softCanvas } from "./artCache.js";
import { beam, greens, post } from "./entrances.js";
import { STONE } from "./stoneTones.js";
import { PAL, px, rect, shade } from "./pixelWorld.js";
import { rock } from "./rocks.js";
import { drawTreeType } from "./trees.js";
import { hash } from "./villageTree.js";
import { SAND_TONES } from "./clearingScenes.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, k) => {
  const A = parseInt(a.slice(1), 16);
  const B = parseInt(b.slice(1), 16);
  const f = (s) => Math.round(((A >> s) & 255) * (1 - k) + ((B >> s) & 255) * k);
  return `#${((1 << 24) | (f(16) << 16) | (f(8) << 8) | f(0)).toString(16).slice(1)}`;
};
/** Ruído suave de 0 a 1. */
export const noise = (x, y, s, seed) => {
  const X = Math.floor(x / s);
  const Y = Math.floor(y / s);
  const u = x / s - X;
  const v = y / s - Y;
  const a = u * u * (3 - 2 * u);
  const b = v * v * (3 - 2 * v);
  return (hash(X, Y, seed) * (1 - a) + hash(X + 1, Y, seed) * a) * (1 - b) + (hash(X, Y + 1, seed) * (1 - a) + hash(X + 1, Y + 1, seed) * a) * b;
};

/* ---------- chão ---------- */
/** Tons da estação, do escuro ao claro. */
export function landTones(P, scene) {
  const [g0, g1, g2] = P.grass;
  return {
    grass: scene === "praia" ? (P.snow ? SAND_TONES.snow : SAND_TONES.grass) : P.snow ? ["#9fb8c8", "#c1d3df", "#dbe7ee", "#eef5f9", "#ffffff"] : [shade(g1, -0.3), mix(g1, "#3f6b2e", 0.25), mix(g1, g0, 0.55), mix(g0, "#6b9a45", 0.2), mix(g2, "#9ab860", 0.25)],
    dirt: P.snow ? ["#6f6257", "#8d7d6e", "#aa9a88", "#c4b6a4", "#ddd2c4"] : ["#5e4026", "#7b5633", "#966d42", "#ad8353", "#c39b69"]
  };
}
// lajes: cada ponto sabe a que pedra pertence e a distância até a fresta
function slabs(sx, sy, seed) {
  const cells = new Map();
  const cell = (i, j) => {
    const key = i * 4096 + j;
    let q = cells.get(key);
    if (!q) cells.set(key, (q = [(i + 0.5 + (hash(i, j, seed) - 0.5) * 0.75) * sx, (j + 0.5 + (hash(i, j, seed + 1) - 0.5) * 0.75) * sy, hash(i, j, seed + 2)]));
    return q;
  };
  return (x, y) => {
    const I = Math.floor(x / sx);
    const J = Math.floor(y / sy);
    let a = 1e9;
    let b = 1e9;
    let id = null;
    for (let i = I - 1; i <= I + 1; i++)
      for (let j = J - 1; j <= J + 1; j++) {
        const q = cell(i, j);
        const d = Math.hypot(x - q[0], (y - q[1]) * 1.2);
        if (d < a) [b, a, id] = [a, d, q];
        else if (d < b) b = d;
      }
    return [b - a, id];
  };
}
/**
 * Pinta o chão do pedaço `box`.
 * dirtAt / stoneAt (x, y) = quanto o ponto está para dentro da terra / do calçamento (negativo = fora);
 * wallAt (x, y) = distância até a mata, que faz sombra. `few` = lajes soltas na terra (0 a 1).
 */
export function paintLand(g, box, P, { dirtAt, stoneAt, wallAt, few = 0, seed = 1, scene }) {
  const { grass: G, dirt: D } = landTones(P, scene);
  const beach = scene === "praia"; // sem mata em volta: nada de sombra dela nem de musgo
  const img = g.createImageData(box.w, box.h);
  const buf = new Uint32Array(img.data.buffer);
  const inks = new Map();
  const ink = (hex) => {
    let v = inks.get(hex);
    if (v === undefined) {
      const n = parseInt(hex.slice(1), 16);
      inks.set(hex, (v = ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0));
    }
    return v;
  };
  const near = slabs(17, 14, seed + 20);
  const laidAt = (q) => q[2] < 0.94 && stoneAt(q[0], q[1]) > 2;
  // pedra solta na terra: longe do calçamento e da grama, para também caber inteira
  const looseAt = (q) => q[2] < few * (0.4 + noise(q[0], q[1], 58, seed + 4)) && dirtAt(q[0], q[1]) > 18 && (!stoneAt || stoneAt(q[0], q[1]) < -14);
  const MOSS = P.snow || beach ? G[1] : mix(G[1], D[1], 0.35);
  for (let j = 0; j < box.h; j++)
    for (let i = 0; i < box.w; i++) {
      const x = box.x + i;
      const y = box.y + j;
      const s = hash(x, y, seed);
      const ragged = (noise(x, y, 11, seed + 1) - 0.5) * 11 + (hash(x >> 1, y >> 1, seed + 2) - 0.5) * 3;
      const wall = wallAt(x, y) + (noise(x, y, 15, seed + 3) - 0.5) * 20;
      const dim = scene ? 0 : wall < 8 ? 1.5 : wall < 24 ? 0.8 : 0;
      const big = noise(x, y, 58, seed + 4);
      const grain = (s < 0.07 ? -1 : s > 0.94 ? 1 : 0) - dim;
      const inDirt = dirtAt(x, y) + ragged;
      const inStone = stoneAt ? stoneAt(x, y) : -99;
      let col;
      const [gap, q] = inStone > -16 || (inDirt > 0 && few) ? near(x, y) : [0, null];
      // calçamento: a pedra entra inteira ou não entra (nada de laje cortada na beirada)
      const laid = q && inStone > -16 && laidAt(q);
      if (q && gap > 2 && (laid || looseAt(q))) {
        // laje: luz em cima e à esquerda, sombra embaixo
        const C = STONE[[2, 0, 2, 3, 1][Math.floor(q[2] * 53) % 5]];
        const [up] = near(x - 1, y - 2);
        const [dn] = near(x + 1, y + 2);
        let t = (q[2] * 31) % 1 > 0.5 ? 3 : 2;
        if (up <= 2) t = 4;
        if (dn <= 2) t = 1;
        t += (s < 0.09 ? -1 : 0) - (dim > 1 ? 1 : 0);
        col = P.snow && up <= 2 ? G[4] : gap < 5 && noise(x, y, 7, seed + 5) > 0.8 && !P.snow ? MOSS : C[clamp(Math.round(t), 0, 4)];
      } else if (inDirt > 0) {
        let k = 2.2 + (big - 0.5) * 1.8 + (noise(x, y, 8, seed + 7) - 0.5) * 1.5 + grain;
        if (laid) k = Math.min(k - 0.8, near(x - 1, y - 2)[0] > 2 ? 0.4 : 1.4); // terra batida no vão, com a sombra da pedra
        if (inDirt < 2.2) k = 0.4; // sombra da grama na beirada
        else if (inDirt < 6) k -= 0.6;
        col = D[clamp(Math.round(k), 0, 4)];
      } else {
        let k = 2.1 + (big - 0.5) * 2 + (noise(x, y, 12, seed + 8) - 0.5) * 1.5 + grain;
        if (inDirt > -2.2) k = 3.6 - dim; // a grama dobra por cima da terra
        if (laid) k = near(x - 1, y - 2)[0] > 2 ? 0.4 : k - 0.8;
        col = G[clamp(Math.round(k), 0, 4)];
      }
      buf[j * box.w + i] = ink(col);
    }
  g.putImageData(img, box.x, box.y);
}

/* ---------- enfeites do chão ---------- */
/** Tufo de capim: base escura e pontas claras. */
export function tuft(g, x, y, P, big = false) {
  const { grass: G } = landTones(P);
  [[0, 0, 0], [-1, 0, 0], [1, 0, 0], [0, -1, 1], [0, -2, 3], [0, -3, 4], [-2, -1, 1], [-3, -2, 3], [2, -1, 1], [3, -2, 4]].forEach(([a, b, k]) => px(g, x + a, y + b, G[k]));
  if (big) [[-2, 0, 0], [2, 0, 0], [-1, -2, 1], [-2, -3, 1], [-2, -4, 3], [2, -3, 3], [2, -4, 1], [3, -5, 4], [0, -4, 3], [0, -5, 4], [-4, -3, 4], [4, -3, 3]].forEach(([a, b, k]) => px(g, x + a, y + b, G[k]));
}
export function flower(g, x, y, col, P) {
  const L = greens(P);
  rect(g, x, y - 3, 1, 4, L[0]);
  px(g, x - 1, y - 1, L[1]);
  px(g, x + 1, y, L[1]);
  const dark = shade(col, -0.22);
  [[-1, -4, col], [1, -4, dark], [0, -5, col], [0, -3, dark]].forEach(([a, b, c]) => px(g, x + a, y + b, c));
  px(g, x, y - 4, col === "#fde047" ? "#c2570c" : "#fde047");
}
export function mushroom(g, x, y, C = ["#7a1a22", "#c93238", "#f07a6e"]) {
  rect(g, x - 1, y - 4, 3, 5, "#d9cdb8");
  rect(g, x - 1, y - 4, 1, 5, "#fff8e8");
  [[1, 0], [3, 1], [3, 2]].forEach(([w, j]) => rect(g, x - w, y - 7 + j, w * 2 + 1, 1, C[j === 2 ? 0 : 1]));
  px(g, x - 1, y - 6, C[2]);
  px(g, x + 1, y - 6, "#fff4e6");
}
/** Pedra de verdade, pousada no chão. */
export function pebble(g, x, y, w, i) {
  rect(g, x - w / 2, y, w + 1, 1, "rgba(20, 24, 10, 0.4)");
  rock((a, b, c) => px(g, a, b, c), Math.round(x), Math.round(y), w, Math.max(4, Math.round(w * 0.75)), i + 300, STONE[i % 4]);
}
/** Espalha capim, flores, pedrinhas, cogumelos e folhas em `n` pontos onde `free(x, y)` deixa. */
export function scatter(g, r, P, n, spot, free, colors) {
  for (let i = 0; i < n; i++) {
    const [x, y] = spot().map(Math.round);
    if (!free(x, y)) continue;
    const k = r();
    if (P.snow && k > 0.68 && k < 0.8) continue; // sem flores na neve
    if (k < 0.62) tuft(g, x, y, P, k < 0.2);
    else if (k < 0.8 && !P.snow) {
      // as flores nascem em grupinhos da mesma cor
      const col = colors[Math.floor(r() * colors.length)];
      for (let q = 0; q < 2 + r() * 4; q++) flower(g, Math.round(x + (r() - 0.5) * 16), Math.round(y + (r() - 0.5) * 9), col, P);
    } else if (k < 0.89) {
      pebble(g, x, y, 5 + Math.floor(r() * 5), i);
      if (k < 0.84) pebble(g, x + 6, y + 2, 4, i + 1);
    } else if (k < 0.93) {
      mushroom(g, x, y, i % 2 ? undefined : ["#5e3a1c", "#a06a34", "#d29b5c"]);
      if (i % 3) mushroom(g, x + 6, y + 2, i % 2 ? undefined : ["#5e3a1c", "#a06a34", "#d29b5c"]);
    } else if (!P.snow) for (let q = 0; q < 4; q++) {
      const a = Math.round(x + (r() - 0.5) * 18);
      const b = Math.round(y + (r() - 0.5) * 10);
      const C = [["#8a4b1c", "#c9772e"], ["#7a6a1e", "#c2a83c"], ["#5a7a2c", "#94b44a"]][q % 3];
      rect(g, a, b, 3, 1, C[0]);
      rect(g, a, b - 1, 2, 1, C[1]);
    }
  }
}

/* ---------- cerca ---------- */
export function fenceRow(g, x0, x1, y, P) {
  const G = greens(P);
  g.fillStyle = "rgba(20, 24, 10, 0.3)";
  g.fillRect(x0, y + 23, x1 - x0, 3);
  beam(g, x0, y + 8, x1 - x0, 4);
  beam(g, x0, y + 16, x1 - x0, 4);
  for (let x = x0 + 13; x < x1; x += 32) {
    post(g, x, y + 24, 7, 22);
    rect(g, x, y + 1, 7, 2, P.snow ? "#ffffff" : "#e2bb80");
    // musgo ou capim no pé do poste
    for (let k = -2; k < 9; k++) if (hash(x + k, y, 5) < 0.7) rect(g, x + k, y + 22 + (hash(x + k, y, 6) < 0.5 ? 1 : 0), 1, 3, G[hash(x + k, y, 7) < 0.4 ? 2 : 1]);
  }
}
export function fenceColumn(g, x, y0, y1, P) {
  [[-3, "#4b2e14"], [-2, "#c08a4c"], [-1, "#94602f"], [0, "#5f3a1b"], [2, "#4b2e14"], [3, "#a8743e"], [4, "#5f3a1b"]].forEach(([d, c]) => rect(g, x + d, y0, 1, y1 - y0, c));
  for (let y = y0 + 24; y <= y1; y += 32) {
    post(g, x - 3, y, 7, 18);
    rect(g, x - 3, y - 18, 7, 2, P.snow ? "#ffffff" : "#e2bb80");
    for (let k = -2; k < 9; k++) if (hash(x + k, y, 5) < 0.6) rect(g, x - 3 + k, y - 1, 1, 2, greens(P)[1]);
  }
}

/* ---------- mata em volta ---------- */
const TW = 76;
const TH = 96;
const KINDS = ["verde", "verde", "musgo", "verde", "azulada", "musgo", "pinheiro-bravo", "azulada", "verde", "pinheiro-bravo", "clara", "musgo", "florida", "verde", "dourada", "azulada"];
/** Nome da estação de uma paleta. */
export const seasonOf = (P) => P.season || (P.snow ? "inverno" : "verao");
export function leavesOf(kind, P) {
  const deep = (L) => [shade(L[0], -0.34), ...L];
  const ipe = { florida: "ipe-roxo", dourada: "ipe" }[kind];
  if (ipe) {
    const L = LEAVES[ipe][seasonOf(P)].leaf;
    return P.snow ? [...L.slice(0, 4), "#eef2f8"] : L;
  }
  if (P.snow) return deep(kind === "azulada" ? P.leaf.map((c, i) => (i < 3 ? mix(c, "#2b5a6b", 0.3) : c)) : P.leaf);
  const tint = { verde: null, musgo: "#6f7f2a", azulada: "#1f5d5a", clara: "#8fae3a" }[kind];
  return deep(tint ? P.leaf.map((c) => mix(c, tint, kind === "clara" ? 0.42 : 0.32)) : P.leaf);
}
/**
 * Copa de tufos de folhas com luz de cima/esquerda. (bx, cy) = meio; rx, ry = tamanho;
 * R0 = tamanho de cada tufo; L = 5 tons; v = sorteio; alt = [tons, chance] de alguns tufos. Devolve os tufos ([x, y, raio]).
 */
export function leafCrown(g, bx, cy, rx, ry, R0, L, v, alt = null) {
  const list = [];
  for (let k = 0; k < 13; k++) {
    const a = k * 2.39996 + v;
    const q = Math.sqrt((k + 0.5) / 13);
    const y = Math.sin(a) * q;
    list.push([bx + Math.cos(a) * q * rx, cy + (y > 0 ? y * 0.7 : y) * ry, R0 + (hash(k, v, 41) * 4 * R0) / 9, -y * 0.95 - Math.cos(a) * q * 0.4]);
  }
  list.sort((a, b) => a[1] - b[1]).forEach(([X, Y, R, light], n) => {
    const m = Math.ceil(R) + 2;
    const T = alt && hash(n, v, 43) < alt[1] ? alt[0] : L;
    for (let dy = -m; dy <= m; dy++)
      for (let dx = -m; dx <= m; dx++) {
        const d = Math.hypot(dx, dy * 1.12);
        const x = Math.round(X + dx);
        const y = Math.round(Y + dy);
        const edge = R * (1 + 0.1 * Math.sin(Math.atan2(dy, dx) * 5 + n)) + (hash(x >> 1, y >> 1, n) - 0.5) * 2.6;
        if (d > edge) continue;
        let t = 1.7 + (-dx * 0.55 - dy * 1.15) / R + light + (hash(x >> 1, y >> 1, 3) - 0.5) * 0.85;
        if (d > edge - 1.5 && dy > 0) t -= 0.9;
        px(g, x, y, T[clamp(Math.round(t), 0, 4)]);
      }
  });
  return list;
}
const crowns = new Map();
/** Árvore da mata (só cenário): copa de tufos de folhas. A base fica em (TW / 2, TH - 4). */
function crownTree(i, season) {
  const v = i % 32;
  const key = `${v}|${season}`;
  if (crowns.has(key)) return crowns.get(key);
  const P = PAL[season] || PAL.verao;
  const kind = KINDS[v % KINDS.length];
  const { c, g } = softCanvas(TW, TH);
  const bx = TW / 2;
  const by = TH - 4;
  if (kind === "pinheiro-bravo") drawTreeType(g, bx, by, "pinheiro-bravo", P, v * 31 + 7, 0.95);
  else {
    const L = leavesOf(kind, P);
    for (let y = 0; y < 26; y++) for (let d = -4 - (y > 21 ? y - 21 : 0); d <= 4 + (y > 21 ? y - 21 : 0); d++) px(g, bx + d, by - 25 + y, d < -2 ? "#7d5130" : d < 2 ? "#5b3a1e" : "#36210f");
    leafCrown(g, bx, by - 40, 23 + hash(v, 1, 40) * 4, 18 + hash(v, 2, 40) * 4, 9, L, v);
  }
  crowns.set(key, c);
  return c;
}
export const drawCrown = (g, x, y, i, season) => g.drawImage(crownTree(i, season), Math.round(x - TW / 2), Math.round(y - TH + 4));

/** Arbusto baixo: três tufos de folhas, às vezes com frutinhas. */
export function shrub(g, x, y, i, season) {
  const P = PAL[season] || PAL.verao;
  const L = leavesOf(["verde", "musgo", "azulada", "clara"][i % 4], P);
  x = Math.round(x);
  y = Math.round(y);
  g.fillStyle = "rgba(20, 24, 10, 0.35)";
  g.fillRect(x - 12, y - 1, 25, 3);
  [[-6, -6, 7], [7, -5, 6], [1, -9, 8]].forEach(([cx, cy, R], n) => {
    for (let dy = -R; dy <= R; dy++)
      for (let dx = -R; dx <= R; dx++) {
        const d = Math.hypot(dx, dy * 1.15) + (hash((x + cx + dx) >> 1, (y + cy + dy) >> 1, n) - 0.5) * 2.2;
        if (d > R || cy + dy > 0) continue;
        let t = 1.8 + (-dx * 0.5 - dy * 1.2) / R + (hash((x + dx) >> 1, (y + dy) >> 1, 3) - 0.5) * 0.9;
        if (d > R - 1.3 && dy > 0) t -= 1;
        px(g, x + cx + dx, y + cy + dy, L[clamp(Math.round(t), 0, 4)]);
      }
  });
  if (i % 3 === 0 && !P.snow) [[-7, -7], [0, -12], [6, -5], [2, -5], [-3, -3]].forEach(([a, b]) => { rect(g, x + a, y + b, 2, 2, "#b3243a"); px(g, x + a, y + b, "#ff9a94"); });
}

const MW = 384;
const MH = 256;
const tiles = new Map();
/** A mata que veio pronta do segundo plano (sceneWarm.js). */
export const hasCanopyTile = (season) => tiles.has(season);
export const giveCanopyTile = (season, img) => tiles.has(season) || tiles.set(season, img);
/** Pedaço da mata que emenda nos quatro lados; mais escuro que a clareira. */
export function canopyTile(season) {
  if (tiles.has(season)) return tiles.get(season);
  const P = PAL[season] || PAL.verao;
  const { c, g } = softCanvas(MW, MH);
  rect(g, 0, 0, MW, MH, shade(P.leaf[0], -0.5));
  const list = [];
  for (let row = 0; row < 16; row++)
    for (let col = 0; col < 12; col++) list.push([col * 32 + (row % 2) * 16 + (hash(col, row, 50) - 0.5) * 14, row * 16 + hash(col, row, 51) * 7, Math.floor(hash(col, row, 52) * 32)]);
  [-MH, 0, MH]
    .flatMap((dy) => list.map(([x, y, i]) => [x, y + dy, i]))
    .sort((a, b) => a[1] - b[1])
    .forEach(([x, y, i]) => [-MW, 0, MW].forEach((dx) => y > -8 && y < MH + TH && drawCrown(g, x + dx, y + 40, i, season)));
  g.fillStyle = P.snow ? "rgba(40, 62, 92, 0.3)" : "rgba(8, 28, 34, 0.34)";
  g.fillRect(0, 0, MW, MH);
  tiles.set(season, c);
  return c;
}
/**
 * Junta o mapa com a mata do fundo da tela: na borda entra a mesma mata, com o
 * contorno de folhas irregular, e as copas da beirada vão escurecendo até ela.
 * `box` = pedaço do mapa que aparece.
 */
export function canopyEdge(g, box, season, depth = 16) {
  const { c, g: q } = softCanvas(box.w, box.h);
  const tile = canopyTile(season);
  for (let y = Math.floor(box.y / MH) * MH; y < box.y + box.h; y += MH) for (let x = Math.floor(box.x / MW) * MW; x < box.x + box.w; x += MW) q.drawImage(tile, x - box.x, y - box.y);
  const img = q.getImageData(0, 0, box.w, box.h);
  const D = img.data;
  const [R, G, B, A] = (PAL[season] || PAL.verao).snow ? [40, 62, 92, 78] : [8, 28, 34, 88];
  for (let y = 0; y < box.h; y++)
    for (let x = 0; x < box.w; x++) {
      const d = Math.min(x, box.w - 1 - x, y, box.h - 1 - y);
      const i = (y * box.w + x) * 4;
      if (d > depth + 56) {
        D[i + 3] = 0;
        continue;
      }
      const cut = depth * (0.35 + noise(x, y, 13, 90) * 1.3) + (hash(x >> 1, y >> 1, 91) - 0.5) * 4;
      if (d < cut) continue;
      D[i] = R;
      D[i + 1] = G;
      D[i + 2] = B;
      D[i + 3] = Math.round(A * Math.max(0, 1 - (d - cut) / 40));
    }
  q.putImageData(img, 0, 0);
  g.drawImage(c, box.x, box.y);
}
/** Beirada de baixo: uma fileira de árvores, com vão na saída (`gate` = meio dela). */
export function canopyFront(g, x0, x1, y, season, gate) {
  for (let x = x0, i = 0; x <= x1; x += 19, i++) {
    const X = x + (hash(i, 3, 60) - 0.5) * 8;
    if (Math.abs(X - gate) > 58) drawCrown(g, X, y + hash(i, 4, 60) * 6, Math.floor(hash(i, 5, 60) * 32), season);
  }
}
