/* =========================================================
   PRAIA: chão de areia, mar com trapiche e as coisas
   da beira do mar. As posições ficam em SCENES.praia (pixelWorld).
========================================================= */
import { softCanvas } from "./artCache.js";
import { lamp, post } from "./entrances.js";
import { STONE, WOOD } from "./mineEntrance.js";
import { GROUND, disc, px, rect, rng } from "./pixelWorld.js";
import { hash } from "./villageTree.js";

const VB = 632; // OUT_VB (fixo aqui: pixelWorld.js também importa este arquivo)
export const SEA_X = 620; // onde a areia encontra o mar (o mar fica do lado esquerdo)
export const PIER = [130, 672]; // trapiche: dá para andar até o fim
const SEA = ["#7fdbe0", "#56c3d6", "#3aa7cb", "#2a8abb", "#2070a5", "#1a588a", "#15446f", "#103358", "#0c2543"];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
// [sombra, escuro, médio, claro, brilho] de cada camada, de cima para baixo
const LAYERS = [["#c79a55", "#dbb36b", "#ecca85", "#f6dca0", "#fff0c4"], ["#a87c42", "#c09353", "#d4a967", "#e2bd7e", "#efd198"], ["#7f5c34", "#967042", "#ac8450", "#bf9862", "#d0ac78"], ["#5d4530", "#6f543a", "#836548", "#967757", "#a98a69"],
  ["#4a3d33", "#5a4b3f", "#6b5a4b", "#7c6a59", "#8f7c69"], ["#332e2e", "#3f3939", "#4c4544", "#5a5250", "#6a615e"]];
const smooth = (x, s) => {
  const i = Math.floor(x);
  const u = (x - i) ** 2 * (3 - 2 * (x - i));
  return hash(i, 0, s) * (1 - u) + hash(i + 1, 0, s) * u;
};
const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
};
const bed = (x) => Math.round(GROUND + 7 + Math.min(350, (SEA_X - x) * 0.3 + Math.max(0, SEA_X - x) ** 2 * 0.00085) + smooth(x / 23, 31) * 9);

/** O mar como lugar de pesca (mesmos campos de um lago, com o fundo dele). */
export const SEA_WATER = { x0: 4, x1: SEA_X, bed, sea: true };
/** Areia de x0 a x1: ondinhas do vento em cima e areia cada vez mais úmida e compacta embaixo. */
export function drawSand(g, x0, x1, P) {
  const W = x1 - x0;
  const H = VB - GROUND + 3;
  const { c, g: q } = softCanvas(W, H);
  const img = q.createImageData(W, H);
  const buf = new Uint32Array(img.data.buffer);
  const T = LAYERS.map((l) => l.map(rgb));
  const snow = ["#d7e4ec", "#f2f7fa"].map(rgb);
  for (let x = 0; x < W; x++) {
    const X = x + x0;
    const edge = [18 + smooth(X / 40, 1) * 12, 64 + smooth(X / 66, 2) * 26, 132 + smooth(X / 90, 3) * 30, 220 + smooth(X / 90, 22) * 36, 322 + smooth(X / 100, 23) * 40];
    for (let y = 0; y < H - 3; y++) {
      const n = y < edge[0] ? 0 : y < edge[1] ? 1 : y < edge[2] ? 2 : y < edge[3] ? 3 : y < edge[4] ? 4 : 5;
      // listras deitadas, bem de leve, como areia assentada em camadas
      const band = Math.sin(y * 0.55 + smooth(X / 30, 5) * 7 + n) * 0.55;
      let v = 2 + band + (hash(X, y, 6) - 0.5) * 1.5 - (n && y - edge[n - 1] < 2 ? 1.2 : 0);
      if (y === 0) v = 3.4;
      if (y === 1) v = 2.8;
      buf[(y + 3) * W + x] = T[n][Math.max(0, Math.min(4, Math.round(v)))];
    }
    // montinhos do vento na superfície
    const up = Math.round(smooth(X / 13, 8) * 1.7);
    for (let k = 1; k <= up; k++) buf[(3 - k) * W + x] = P.snow ? snow[1] : T[0][k === up ? 4 : 3];
    if (P.snow) for (let y = 0; y < 2 + smooth(X / 6, 9) * 3; y++) buf[(y + 3) * W + x] = snow[hash(X, y, 10) < 0.2 ? 0 : 1];
  }
  q.putImageData(img, 0, 0);
  // conchas, pedrinhas e um osso de peixe enterrados
  for (let i = 0; i < W / 12; i++) {
    const x = Math.round(hash(i, 1, 41) * (W - 8));
    const y = Math.round(16 + hash(i, 2, 41) * 395);
    const k = Math.floor(hash(i, 3, 41) * 5);
    if (k < 2) {
      const C = [["#b9657c", "#f2a9bd", "#ffdbe5"], ["#a98a5a", "#efe0b8", "#fffbe8"]][k];
      rect(q, x, y, 5, 3, C[0]);
      rect(q, x + 1, y - 1, 3, 3, C[1]);
      px(q, x + 1, y, C[2]);
      px(q, x + 3, y, C[2]);
    } else if (k < 4) {
      const C = STONE[k];
      disc(q, x + 3, y, 3 + (i % 3), C[1]);
      disc(q, x + 2, y - 1, 2 + (i % 3), C[3]);
    } else if (i % 3 === 0) {
      rect(q, x, y, 12, 1, "#f5ecd8");
      [2, 5, 8].forEach((d) => rect(q, x + d, y - 2, 1, 5, "#e2d4b4"));
      rect(q, x - 2, y - 1, 3, 3, "#f5ecd8");
      rect(q, x + 12, y - 2, 1, 5, "#f5ecd8");
    }
  }
  g.drawImage(c, x0, GROUND - 3);
}
/** Um pouco de terra com grama embaixo das árvores que não são da praia. */
export function soilPatch(g, x, half, P) {
  const S = ["#4a2e1a", "#5a3920", "#6b4527", "#7d5230"];
  const G = P.snow ? ["#a9c1d1", "#cfdfe9", "#ffffff"] : [P.grass[1], P.grass[0], P.grass[2]];
  for (let d = -half; d <= half; d++) {
    const X = Math.round(x + d);
    const k = Math.sqrt(Math.max(0, 1 - (d / half) ** 2));
    const deep = Math.round(k * 15 + smooth(X / 5, 12) * 4 - 2);
    for (let y = 0; y < deep; y++) px(g, X, GROUND + y, S[Math.max(0, Math.min(3, Math.floor(hash(X >> 1, y >> 1, 13) * 3 + (y < deep - 3 ? 0.4 : 1.2))))]);
    if (deep < 3) continue;
    const tuft = Math.round(2 + smooth(X / 3.4, 14) * 3 * k);
    for (let y = 0; y < tuft; y++) px(g, X, GROUND + y, G[y === 0 ? 2 : y < tuft - 1 ? 1 : 0]);
    if (hash(X, 1, 15) < 0.4 * k) px(g, X, GROUND - 1, G[1]);
    if (hash(X, 1, 15) < 0.14 * k) px(g, X, GROUND - 2, G[2]);
  }
}
/** Capim da praia: tufos finos dobrados pelo vento. */
function duneGrass(g, x, P, seed) {
  const C = P.snow ? ["#8ea79a", "#c8d8d0"] : ["#8a9a3c", "#c3c85e"];
  for (let i = 0; i < 9; i++) {
    const h = 6 + hash(i, seed, 16) * 9;
    const lean = (i - 4) * 0.5 + 2;
    for (let k = 0; k < h; k++) px(g, Math.round(x + i - 4 + lean * (k / h) ** 1.6 * 2), GROUND - k, C[k > h * 0.55 ? 1 : 0]);
  }
}
/* ---------- mar e trapiche ---------- */
function sea(g) {
  for (let x = 0; x < SEA_X; x++) {
    const b = bed(x);
    for (let y = GROUND - 3; y < b; y++) {
      if (y < GROUND + 5) {
        g.clearRect(x, y, 1, 1);
        continue;
      }
      const d = y - GROUND - 5;
      const ray = smooth((x + d * 0.5) / 21, 17);
      const n = (d / 340) * 8.6 - (ray > 0.62 ? (ray - 0.62) * 4 * Math.max(0, 1 - d / 200) : 0) + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.9;
      px(g, x, y, SEA[Math.max(0, Math.min(8, Math.round(n)))]);
    }
    rect(g, x, b, 1, 2, "#f6dca0");
  }
  // corais, algas e pedras no fundo
  for (let i = 0; i < 40; i++) {
    const x = Math.round(8 + hash(i, 1, 18) * 500);
    const b = bed(x);
    const C = [["#a8324f", "#e8607c", "#ffa9b8"], ["#c2661c", "#f39a3c", "#ffd08a"], ["#6b3fa0", "#a26fdc", "#dcc0ff"], ["#17694a", "#2f9a62", "#7fd69a"]][i % 4];
    const h = 5 + Math.round(hash(i, 2, 18) * 12);
    if (b - h < GROUND + 14) continue;
    for (let a = -2; a <= 2; a++) for (let k = 0; k < h - Math.abs(a) * 2; k++) rect(g, Math.round(x + a * (1 + k * 0.22) + Math.sin(k * 0.5 + i) * 0.7), b - k, 2, 1, C[k > h - 4 ? 2 : a < 0 ? 1 : 0]);
    if (i % 3 === 0) {
      disc(g, x + 12, b, 5, STONE[i % 4][1]);
      disc(g, x + 11, b - 1, 3, STONE[i % 4][3]);
    }
  }
}
function pier(g, lights, P) {
  const [a, b] = PIER;
  for (let x = a + 12; x < b - 40; x += 46) {
    const y1 = Math.min(VB, bed(x) + 2);
    for (let y = GROUND + 4; y < y1; y++) {
      const wet = y > GROUND + 5;
      [WOOD[0], WOOD[wet ? 2 : 3], WOOD[wet ? 2 : 4], WOOD[1], WOOD[1], WOOD[0]].forEach((c, k) => px(g, x + k, y, c));
      if (wet && y < GROUND + 16 && hash(x, y, 19) > 0.45) rect(g, x + (y % 4), y, 2, 1, "#4d7c3a");
    }
  }
  // corrimão de corda atrás
  const posts = [];
  for (let x = a + 4; x <= b - 26; x += 46) posts.push(x);
  posts.forEach((x, i) => {
    post(g, x, GROUND, 5, 21);
    rect(g, x - 1, GROUND - 22, 7, 2, WOOD[4]);
    const next = posts[i + 1];
    if (next) for (let k = 5; k < next - x; k++) [17, 9].forEach((h) => {
      const y = Math.round(GROUND - h + Math.sin((k / (next - x)) * Math.PI) * 4);
      px(g, x + k, y, k % 4 < 2 ? "#e2c994" : "#b8965a");
      px(g, x + k, y + 1, "#7d5f34");
    });
    if (i % 4 === 1) {
      rect(g, x + 1, GROUND - 44, 3, 24, WOOD[1]);
      rect(g, x + 1, GROUND - 44, 12, 2, WOOD[2]);
      lamp(g, x + 11, GROUND - 39, lights);
    }
  });
  // tábuas
  for (let x = a; x < b; x++) {
    const n = Math.floor((x - a) / 9);
    const seam = (x - a) % 9 === 0;
    const k = hash(n, 1, 20) > 0.6 ? 1 : 0;
    [P.snow ? "#f4f8fc" : seam ? WOOD[1] : "#e2bb80", seam ? WOOD[0] : WOOD[4 - k], seam ? WOOD[0] : WOOD[3 - k], WOOD[1], WOOD[0]].forEach((c, q) => px(g, x, GROUND + q, c));
    if ((x - a) % 9 === 4) px(g, x, GROUND + 1, "#5b6474");
  }
}
/** Calçadão de tábuas soltas por cima da areia. */
export function boardwalk(g, x0, x1) {
  for (let x = x0, i = 0; x < x1; i++) {
    const w = 8 + Math.floor(hash(i, 1, 21) * 4);
    const dy = hash(i, 2, 21) < 0.25 ? 1 : 0;
    rect(g, x, GROUND + dy, w, 4, WOOD[0]);
    rect(g, x + 1, GROUND + dy, w - 2, 3, WOOD[hash(i, 3, 21) < 0.5 ? 3 : 4]);
    rect(g, x + 1, GROUND + dy, w - 2, 1, "#e2bb80");
    px(g, x + 2, GROUND + dy + 1, "#5b6474");
    x += w + (hash(i, 4, 21) < 0.2 ? 3 : 1);
  }
}
/* ---------- coisas da praia ---------- */
function starfish(g, x, y, c, l) {
  [[0, -3], [0, -2], [-1, -1], [0, -1], [1, -1], [-3, 0], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [3, 0], [-1, 1], [1, 1], [-2, 2], [2, 2]].forEach(([a, b]) => px(g, x + a, y + b, c));
  px(g, x, y, l);
  px(g, x, y - 1, l);
}
function crab(g, x) {
  const y = GROUND - 1;
  rect(g, x - 4, y - 5, 9, 5, "#8f1f1c");
  rect(g, x - 3, y - 5, 7, 3, "#e2493a");
  rect(g, x - 2, y - 5, 3, 1, "#ff9a80");
  [-3, 3].forEach((d) => { rect(g, x + d, y - 8, 1, 3, "#8f1f1c"); px(g, x + d, y - 8, "#fff"); });
  [-7, 6].forEach((d) => { rect(g, x + d, y - 8, 3, 3, "#e2493a"); px(g, x + d + 1, y - 8, "#8f1f1c"); });
  [-6, -5, 5, 6].forEach((d) => rect(g, x + d, y - 2, 1, 3, "#8f1f1c"));
}
/** Mar, trapiche e tudo o que fica na areia (atrás das árvores). */
export function drawBeach(g, P, lights) {
  const r = rng(303);
  sea(g);
  pier(g, lights, P);
  // areia molhada na beira
  for (let x = SEA_X; x < SEA_X + 46; x++) for (let y = 0; y < 5 - (x - SEA_X) / 11; y++) px(g, x, GROUND + y + (x < PIER[1] ? 5 : 0), y ? "#c39a5c" : "#d8b476");
  boardwalk(g, PIER[1], 1716);
  crab(g, 1100);
  [[700, "#fb923c", "#ffd9a8"], [1018, "#f472b6", "#ffd6ea"], [3560, "#fb923c", "#ffd9a8"]].forEach(([x, c, l]) => starfish(g, x, GROUND + 9, c, l));
  for (let x = 700, i = 0; x < 4400; x += 34 + r() * 80, i++) if (!(x > 1990 && x < 3240)) duneGrass(g, Math.round(x), P, i);
}

/* ---------- o que se mexe ---------- */
/** Ondas e espuma na areia. */
export function drawWaves(g, ox, t) {
  for (let x = 0; x < SEA_X; x++) {
    const sx = x + ox;
    if (sx < -2 || sx > g.canvas.width + 2) continue;
    const w = Math.sin(x * 0.12 + t * 2.2) + Math.sin(x * 0.05 - t * 1.3);
    rect(g, sx, GROUND + 5, 1, 2, w > 0.4 ? "#dff6fb" : "#a5e6ea");
    if (w > 1.1) px(g, sx, GROUND + 4 + (x > PIER[0] && x < PIER[1] ? 1 : 0), "#ffffff");
  }
  const foam = SEA_X - 2 + Math.round(Math.sin(t * 1.2) * 9);
  for (let k = 0; k < 20; k++) rect(g, foam + k + ox, GROUND + 5 + (k % 3 === 0 ? 1 : 0), 1, 1 + (k % 2), "#ffffff");
}
