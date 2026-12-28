/* =========================================================
   A MATA DA CAÇADA (só o desenho; o mapa vem do lib/hunt.js)
   O chão é pintado aos poucos, pedaço por pedaço, para a tela
   de carregar não travar. Depois fica pronto em uma imagem só;
   a cada quadro só as árvores que tapam alguém são refeitas.
========================================================= */
import { drawCrown, mushroom, paintLand, scatter, shrub, tuft } from "./clearing.js";
import { PAL, rng } from "./pixelWorld.js";
import { putTree } from "./trees.js";
import { drawStump } from "./stumps.js";
import { MAP_H, MAP_W, openAt, trailAt } from "../lib/hunt.js";

const PIECE = 200;
const BIG = ["mangueira", "ipe-roxo", "ipe", "jabuticabeira", "pinheiro-bravo"];
const AREA = (MAP_W * MAP_H) / 3.6e6; // mata maior: mais flores, capim e cogumelos
const soft = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  return { c, g };
};
const shadow = (g, x, y, w) => {
  g.fillStyle = "rgba(14, 16, 36, 0.3)";
  for (let j = -Math.ceil(w * 0.28); j <= w * 0.28; j++) {
    const u = Math.round(Math.sqrt(Math.max(0, 1 - (j / (w * 0.28)) ** 2)) * w);
    g.fillRect(Math.round(x) - u, Math.round(y) + j, u * 2, 1);
  }
};

/**
 * Pinta a mata do mapa `M`. `rest(k)` é chamado entre um pedaço e outro com o quanto
 * já foi (0 a 1) e devolve uma promessa; se ela der `false`, para no meio.
 */
export async function paintForest(M, season, rest) {
  const P = PAL[season] || PAL.verao;
  const { c, g } = soft(MAP_W, MAP_H);
  const pieces = [];
  for (let y = 0; y < MAP_H; y += PIECE) for (let x = 0; x < MAP_W; x += PIECE) pieces.push([x, y, Math.min(PIECE, MAP_W - x), Math.min(PIECE, MAP_H - y)]);
  // onde só tem copa por cima, o chão nem aparece: pinta liso
  const covered = ([x, y, w, h]) => {
    for (let j = 0; j <= h; j += 20) for (let i = 0; i <= w; i += 20) if (openAt(M, x + i, y + j) > -34) return false;
    return true;
  };
  const dark = P.leaf[0];
  let done = 0;
  for (const p of pieces) {
    if (covered(p)) {
      g.fillStyle = dark;
      g.fillRect(...p);
    } else {
      const q = soft(p[2], p[3]);
      paintLand({ createImageData: (w, h) => q.g.createImageData(w, h), putImageData: (d) => q.g.putImageData(d, 0, 0) }, { x: p[0], y: p[1], w: p[2], h: p[3] }, P, { dirtAt: (x, y) => trailAt(M, x, y), wallAt: (x, y) => openAt(M, x, y) + 6, few: 0.5, seed: 61 });
      g.drawImage(q.c, p[0], p[1]);
    }
    done++;
    if ((await rest((done / pieces.length) * 0.75)) === false) return null;
  }

  const r = rng(M.seed + 5);
  const spot = () => [r() * MAP_W, r() * MAP_H];
  const free = (x, y) => trailAt(M, x, y) < -6 && openAt(M, x, y) > 4;
  scatter(g, r, P, Math.round(3000 * AREA), spot, free, ["#f472b6", "#fde047", "#ffffff", "#a78bfa", "#fb923c"]);
  for (let i = 0; i < 15000 * AREA; i++) {
    const [x, y] = spot();
    const d = trailAt(M, x, y);
    if (d < -2 && d > -9 && r() < 0.6) tuft(g, Math.round(x), Math.round(y), P);
  }
  for (let i = 0; i < 260 * AREA; i++) {
    const [x, y] = spot();
    if (free(x, y) && openAt(M, x, y) < 40) mushroom(g, Math.round(x), Math.round(y));
  }
  if ((await rest(0.8)) === false) return null;

  // árvores: [y, x, largura, altura, desenho], de cima para baixo
  const trees = [];
  let row = 0;
  for (let y = -10; y < MAP_H + 90; y += 15) {
    row++;
    for (let x = -20 + (row % 2) * 13; x < MAP_W + 30; x += 26) {
      const X = Math.round(x + (r() - 0.5) * 12);
      const Y = Math.round(y + (r() - 0.5) * 7);
      const n = Math.floor(r() * 32);
      const o = openAt(M, X, Y - 8);
      if (o < -6) trees.push([Y, X, 34, 84, (q, a, b) => drawCrown(q, X - a, Y - b, n, season), true]);
      else if (o < 5 && r() < 0.6) trees.push([Y - 3, X, 22, 30, (q) => shrub(q, X, Y, n, season)]);
    }
  }
  // árvores grandes no lado de cima das clareiras e tocos espalhados
  [...M.main.slice(0, -1), ...M.nooks].forEach((k, i) => {
    for (let n = 0; n < 3; n++) {
      const a = -Math.PI / 2 + (n - 1) * 0.75 + (r() - 0.5) * 0.3;
      let d = k.r;
      while (d > 20 && openAt(M, k.x + Math.cos(a) * d, k.y + (Math.sin(a) * d) / 1.45) < 10) d -= 6;
      const x = Math.round(k.x + Math.cos(a) * d);
      const y = Math.round(k.y + (Math.sin(a) * d) / 1.45);
      const type = BIG[(i + n * 2) % BIG.length];
      if (openAt(M, x, y) < 26 && trailAt(M, x, y) < -14) trees.push([y, x, 60, 142, (q) => { shadow(q, x, y, 20); putTree(q, x, y, type, 3, season); }]);
    }
    const sx = Math.round(k.x + (r() - 0.5) * k.r * 1.3);
    const sy = Math.round(k.y + (r() - 0.5) * k.r * 0.7);
    if (free(sx, sy)) trees.push([sy, sx, 24, 30, (q) => drawStump(q, sx, sy, BIG[i % 5], season)]);
  });
  trees.sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < trees.length; i++) {
    trees[i][4](g, 0, 0);
    if (i % 700 === 699 && (await rest(0.8 + (i / trees.length) * 0.2)) === false) return null;
  }
  return { c, trees };
}

/** Desenha uma árvore. Arbusto, árvore grande e toco viram carimbo na primeira vez (pintar de novo a cada quadro pesa). */
export function drawTree(g, q, ox, oy) {
  if (q[5] === true) return void q[4](g, ox, oy); // copa: já é um carimbo
  if (!q[5]) {
    const [y, x, w, h, paint] = q;
    const { c, g: s } = soft(w * 2 + 8, h + 16);
    s.translate(w + 4 - x, h + 4 - y);
    paint(s);
    q[5] = c;
  }
  g.drawImage(q[5], q[1] - q[2] - 4 - ox, q[0] - q[3] - 4 - oy);
}

/** As árvores que passam por dentro da caixa (x0, y0, x1, y1), com o pé abaixo de `from`. */
export function treesIn(trees, x0, y0, x1, y1, from) {
  let lo = 0;
  let hi = trees.length;
  const top = Math.max(from, y0);
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (trees[m][0] <= top) lo = m + 1;
    else hi = m;
  }
  const out = [];
  for (let i = lo; i < trees.length && trees[i][0] < y1 + 145; i++) {
    const [y, x, w, h] = trees[i];
    if (y - h < y1 && x - w < x1 && x + w > x0) out.push(trees[i]);
  }
  return out;
}

/** Miniatura do mapa, 1 pixel para cada `K`. */
export const MINI = 48;
export function miniMap(M) {
  const w = Math.ceil(MAP_W / MINI);
  const h = Math.ceil(MAP_H / MINI);
  const { c, g } = soft(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i * MINI + MINI / 2;
    const y = j * MINI + MINI / 2;
    if (openAt(M, x, y) < 0) continue;
    g.fillStyle = trailAt(M, x, y) > -6 ? "#a8734a" : (i * 7 + j * 5) % 9 < 2 ? "#4c8a42" : "#5a9a4c";
    g.fillRect(i, j, 1, 1);
  }
  return c;
}
