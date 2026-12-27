/* =========================================================
   MONTANHA DA MINA (fim do mapa, lado esquerdo)
   Rocha grande com neve no alto, pinheiros-bravos na encosta e
   no pé. A entrada da mina (mineEntrance.js) fica no meio.
========================================================= */
import { px, rng } from "./pixelWorld.js";
import { CRACK, ROCK } from "./stoneTones.js";
import { PICKED, treeSpriteFor } from "./trees.js";
import { hash } from "./villageTree.js";

const SNOW = ["#ffffff", "#e6eef8", "#c3d2e6", "#9fb3cf"];
// [distância do meio, altura, inclinação da esquerda, inclinação da direita]
const PEAKS = [
  [-320, 268, 0.6, 0.85],
  [-20, 352, 0.84, 0.84],
  [262, 246, 0.86, 0.8],
  [430, 132, 0.7, 1.02]
];
const MAIN = 1;
const MOUNTAIN_HALF = 565;

/** x = meio da montanha (onde fica a entrada); ground = chão. */
// `from`: na ilha voadora, onde a ilha começa; a encosta desce até o chão ali, sem corte reto
export function drawMineMountain(g, x, ground, P, season, from = null) {
  const r = rng(431);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // degraus: a encosta não é uma reta, é feita de paredões e patamares
  const smooth = (v, n) => {
    const i = Math.floor(v);
    return hash(i, n, 11) * (1 - (v - i)) + hash(i + 1, n, 11) * (v - i) - 0.5;
  };
  const wob = (dx, n) => smooth(dx / 19, n) * 22 + (hash(dx >> 2, n, 12) - 0.5) * 5;
  const cliff = (dx) => (from === null ? 9999 : (dx + x - from) * 1.35 + wob(dx, 8) * clamp((dx + x - from) / 30, 0, 1));
  const peakAt = (dx, [cx, h, a, b], n) => Math.min(cliff(dx), h - Math.abs(dx - cx) * (dx < cx ? a : b) + wob(dx, n) * Math.min(1, Math.abs(dx - cx) / 14));
  const top = {};
  const owner = {};
  for (let dx = -MOUNTAIN_HALF; dx <= MOUNTAIN_HALF; dx++) {
    let best = -1;
    PEAKS.forEach((p, n) => {
      const h = peakAt(dx, p, n);
      if (h > best) {
        best = h;
        owner[dx] = n;
      }
    });
    top[dx] = Math.round(best);
  }
  // lascas compridas de rocha, deitadas para o lado que a encosta desce (procuradas só nas casas vizinhas)
  const facet = (u, v, W, H, n) => {
    const ci = Math.floor(u / W);
    const cj = Math.floor(v / H);
    let a = null;
    let da = 1e9;
    let db = 1e9;
    for (let i = ci - 1; i <= ci + 1; i++)
      for (let j = cj - 1; j <= cj + 1; j++) {
        const x0 = (i + 0.1 + hash(i, j, n) * 0.8) * W;
        const y0 = (j + 0.1 + hash(i, j, n + 1) * 0.8) * H;
        const d = Math.abs(u - x0) / W + Math.abs(v - y0) / H;
        if (d < da) {
          db = da;
          da = d;
          a = { u: (u - x0) / W, v: (v - y0) / H, tone: hash(i, j, n + 2), id: i * 31 + j };
        } else if (d < db) db = d;
      }
    return { ...a, gap: db - da };
  };
  for (let dx = -MOUNTAIN_HALF; dx <= MOUNTAIN_HALF; dx++) {
    // o pico do meio fica na frente e cobre o pé dos outros
    const front = Math.round(peakAt(dx, PEAKS[MAIN], MAIN));
    for (let up = 0; up < top[dx]; up++) {
      const n = up < front ? MAIN : owner[dx];
      const [cx, H] = PEAKS[n];
      const deep = (n === MAIN ? front : top[dx]) - up;
      // a crista desce em zigue-zague: um lado na luz, o outro na sombra
      const ridge = cx + (hash(up >> 3, n, 31) - 0.5) * 8 + Math.sin(up / 23 + n) * 14 + (H - up) * 0.12;
      const lit = dx < ridge;
      const lean = lit ? -0.62 : 0.62;
      const run = dx + up * lean;
      const big = facet(run, up, 34, 62, 60 + n * 7); // paredões
      const small = facet(run, up, 11, 23, 90 + n * 7); // lascas
      // tom do paredão + a lasca: face da luz, face da sombra e fenda
      let k = lit ? 3 : 1;
      if (big.tone > 0.7) k += 1;
      else if (big.tone < 0.3) k -= 1;
      if (small.tone > 0.72) k += 1;
      else if (small.tone < 0.24) k -= 1;
      if (small.u > 0.24) k -= 1;
      if (big.gap < 0.1 && big.v < 0.2) k -= 2;
      if (hash(dx, up, 41) < 0.05) k += hash(dx, up, 42) < 0.5 ? 1 : -1;
      let col = k < 0 ? CRACK : ROCK[clamp(k, 0, 4)];
      // neve no alto, escorrendo em línguas pelas fendas
      const line = (P.snow ? 50 : 128 + H * 0.14) + (small.tone - 0.5) * 34 + (big.tone - 0.5) * 34;
      const white = up > line || (up > 78 && small.tone > 0.8 && small.v > 0.05);
      if (white) col = lit ? (small.u > 0.26 || big.gap < 0.06 ? SNOW[2] : SNOW[hash(dx >> 1, up >> 1, 52) < 0.08 ? 1 : 0]) : small.u > 0.2 ? SNOW[3] : SNOW[2];
      if (deep <= 1) col = n === MAIN && top[dx] > front + 1 ? ROCK[0] : white ? (lit ? SNOW[1] : SNOW[3]) : CRACK;
      px(g, x + dx, ground - 1 - up, col);
    }
  }
  // pinheiros-bravos subindo a encosta e no pé, deixando a entrada livre
  [[-190, 44, 1], [-330, 62, 1], [-372, 40, 1], [128, 44, 1], [196, 58, 1], [300, 46, 1], [352, 30, 1],
    [-452, 0, 3], [-404, 0, 2], [-356, 0, 3], [-300, 0, 2], [-262, 0, 3], [-216, 0, 2], [-164, 0, 3], [-118, 0, 2],
    [126, 0, 2], [172, 0, 3], [226, 0, 2], [276, 0, 3], [330, 0, 2], [436, 0, 3], [484, 0, 2], [530, 0, 3]].forEach(([dx, up, stage]) => {
    if (from !== null && (x + dx < from + 26 || up > cliff(dx) - 14)) return; // sem chão embaixo
    const img = treeSpriteFor("pinheiro-bravo", stage === 3 ? PICKED : stage, season);
    g.drawImage(img, Math.round(x + dx - img.width / 2 + (r() - 0.5) * 6), ground + 4 - up - img.height);
  });
}
