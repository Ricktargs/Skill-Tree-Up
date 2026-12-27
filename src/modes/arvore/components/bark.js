// Casca do tronco vista por dentro: sulcos compridos em pé, sem emendas alinhadas.
import { px } from "./pixelWorld.js";
import { hash } from "./villageTree.js";

const BARK = ["#170d08", "#24150d", "#301d12", "#3d2618", "#4d311f"];

/** Pinta de x0 a x1 e de y0 a y1; `skip(x, y)` deixa de fora o que não é tronco. */
export function paintBark(g, x0, x1, y0, y1, skip = null) {
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      if (skip && skip(x, y)) continue;
      const X = x + Math.sin(y * 0.045 + x * 0.03) * 3 + Math.sin(y * 0.013) * 5 + 40;
      const s = Math.floor(X / 8);
      const u = X - s * 8;
      // cada tira tem placas de tamanho próprio, com a ponta afinando
      const len = 34 + Math.floor(hash(s, 3, 71) * 40);
      const v = (y + hash(s, 5, 71) * 90) % len;
      const end = Math.min(v, len - v);
      const edge = end < 4 ? 2.6 - end * 0.4 : 1;
      let k = u < edge || u > 8.6 - edge ? 0 : hash(s, Math.floor((y + hash(s, 5, 71) * 90) / len), 73) < 0.5 ? 2 : 1;
      if (k && u < edge + 1.3) k += 2;
      else if (k && hash(x, y >> 3, 74) > 0.86) k += hash(x, y >> 3, 75) > 0.5 ? 1 : -1;
      px(g, x, y, BARK[k]);
    }
}
