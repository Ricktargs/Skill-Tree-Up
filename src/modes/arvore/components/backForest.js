/* =========================================================
   FUNDO DO SANTUÁRIO: a mata feita com as mesmas árvores da
   madeireira (mangueira, pinheiro-bravo, pau-ferro, jabuticabeira,
   macieira e os dois ipês) e as montanhas nevadas lá longe.
========================================================= */
import { softCanvas } from "./artCache.js";
import { px, rect, rng } from "./pixelWorld.js";
import { treeSpriteFor } from "./trees.js";
import { hash } from "./villageTree.js";
import { purpleTree } from "./woodTree.js";

// ordem em que aparecem: bastante verde, com as coloridas espalhadas
const MIX = ["mangueira", "pinheiro-bravo", "macieira", "pinheiro-bravo", "jabuticabeira", "mangueira", "pinheiro-bravo", "pau-ferro", "mangueira", "ipe", "pinheiro-bravo", "macieira", "mangueira", "pinheiro-bravo", "ipe-roxo", "pau-ferro", "pinheiro-bravo", "jabuticabeira", "macieira", "mangueira", "pinheiro-bravo", "ipe"];

/** Uma fileira de árvores. stage = tamanho (1 a 3); air = [cor, força] do ar entre a pessoa e a árvore. */
export function treeRow(g, W, base, { P, season, stage, gap, air, seed, floor }) {
  const r = rng(seed);
  const cache = new Map();
  const sprite = (type, st) => {
    const key = `${type}${st}`;
    if (!cache.has(key)) {
      const src = type === "ipe-roxo" ? purpleTree(P) : treeSpriteFor(type, st, season);
      const { c, g: q } = softCanvas(src.width, src.height);
      q.drawImage(src, 0, 0);
      q.globalCompositeOperation = "source-atop";
      q.globalAlpha = air[1];
      q.fillStyle = air[0];
      q.fillRect(0, 0, c.width, c.height);
      cache.set(key, c);
    }
    return cache.get(key);
  };
  // sombra fechada entre os troncos
  const [bottom, dark] = floor;
  for (let x = 0; x < W; x += 2) {
    const top = base - 30 * (stage / 3) - Math.round(hash(x >> 2, seed, 91) * 7);
    rect(g, x, top, 2, bottom - top, dark);
    if (hash(x, seed, 92) < 0.3) px(g, x, top + 3 + Math.round(hash(x, seed, 93) * 12), P.leaf[1]);
  }
  // as de trás um pouco mais altas e as da frente nos vãos
  [0, 1].forEach((layer) => {
    let i = seed + layer * 7;
    for (let x = -30 + layer * gap * 0.5; x < W + 40; i++) {
      let type = MIX[i % MIX.length];
      if (type === "ipe-roxo" && stage < 3) type = "mangueira";
      const img = sprite(type, type === "ipe-roxo" ? 3 : layer && stage > 1 && r() < 0.45 ? stage - 1 : stage);
      g.drawImage(img, Math.round(x - img.width / 2), Math.round(base + 4 + layer * 5 - img.height - (layer ? 0 : r() * 9)));
      x += gap * (0.8 + r() * 0.45);
    }
  });
}

/** Montanhas em pixel: cristas quebradas, luz da esquerda e bastante neve. T = [neve, neve na sombra, rocha, rocha na sombra, risco]. */
export function snowMountains(g, W, base, { high, low, step, T, snow, seed }) {
  const r = rng(seed);
  const list = [];
  for (let x = -80; x < W + 120; x += step * (0.7 + r() * 0.6)) list.push([x, low + r() * (high - low), 0.62 + r() * 0.22, list.length]);
  // as mais altas ficam atrás
  list.sort((a, b) => b[1] - a[1]).forEach(([cx, h, wide, n]) => {
    let ridge = 0;
    let L = 0;
    let R = 0;
    for (let y = 0; y < h; y++) {
      // a crista desce em zigue-zague e as encostas têm degraus de pedra
      ridge += (hash(y >> 3, n, 61) - 0.46) * 1.5;
      L += wide * (0.35 + hash(y >> 2, n, 62) * 1.3);
      R += wide * (0.35 + hash(y >> 2, n, 63) * 1.3);
      const Y = Math.round(base - h + y);
      const mid = cx + ridge;
      for (let x = Math.round(mid - L - ridge * 0.6); x <= mid + R - ridge * 0.6; x++) {
        const lit = x < mid + (hash(y >> 1, n, 64) - 0.5) * 5;
        // a neve escorre em línguas pelas encostas; por baixo, placas de rocha quebradas
        const run = x - cx + (lit ? y * 0.6 : -y * 0.6) + (hash(y >> 2, n, 67) - 0.5) * 5;
        const tongue = hash(Math.round(run / 7), n, 65);
        const grain = hash(Math.round(run / 4), (y >> 3) + n * 40, 66);
        const depth = h * snow * (0.55 + tongue * 0.85) + (hash(x >> 1, y >> 1, 68) - 0.5) * 5;
        const patch = y < h * 0.92 && hash(Math.round(run / 6), (y >> 2) + n * 40, 69) < 0.13;
        let c;
        if (y < depth || patch) c = lit ? (grain > 0.9 && y > 12 ? T[1] : T[0]) : grain > 0.86 ? T[0] : T[1];
        else c = grain > 0.84 ? T[4] : grain < 0.12 ? T[3] : lit ? T[2] : T[3];
        px(g, x, Y, c);
      }
    }
  });
  rect(g, 0, base - 2, W, 40, T[3]);
}
