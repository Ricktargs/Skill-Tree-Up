/* Mata de perto (atrás da casa), com as mesmas folhas da árvore gigante. */
import { rng } from "./pixelWorld.js";
import { hash, treeTools } from "./villageTree.js";

export function drawMidForest(g, W, top, bottom, P) {
  const T = treeTools(P, W, top + bottom, 0, top, 0);
  const r = rng(33);
  // duas fileiras: a de trás mais clara (longe), a da frente mais escura
  [[182, 108, 0.3, 0.1], [204, 84, 0.13, -0.5]].forEach(([base, h, haze, shade], row) => {
    for (let y = base - 34; y < bottom; y++)
      for (let x = 0; x < W; x++) if (y > base - 30 + hash(x >> 2, row, 91) * 8) T.dot(x, y, T.LEAF[hash(x >> 1, y >> 1, 92 + row) < 0.16 ? 1 : 0], haze);
    let i = 0;
    for (let x = -20; x < W + 30; i++) {
      const th = h * (0.72 + r() * 0.5);
      if (r() < 0.3) {
        // pinheiro: saias de folhas, mais claras à esquerda
        const w = th * 0.27;
        for (let j = 0; j < th; j++) {
          const k = j / th;
          const tier = (j % 13) / 13;
          const half = Math.round(w * (0.06 + 0.94 * k) * (0.62 + 0.38 * tier)) + (hash(j, i, 93) > 0.6 ? 1 : 0);
          for (let d = -half; d <= half; d++) {
            const v = 1.7 - (d / Math.max(1, half)) * 0.8 - tier * 1.5 + 0.5 + shade + (hash((x + d) >> 1, j >> 1, 94) - 0.5);
            T.dot(x + d, base - th + j, T.LEAF[Math.max(0, Math.min(P.snow && tier < 0.25 ? 4 : 3, Math.round(P.snow && tier < 0.25 ? v + 1 : v)))], haze);
          }
        }
        x += w * (1.5 + r() * 0.8);
      } else {
        const w = th * 0.44;
        for (let k = 0; k < th * 0.4; k++) for (let d = -3; d <= 3; d++) T.dot(x + d, base - k, d < -1 ? "#6b4a2b" : d > 1 ? "#3a2415" : "#523820", haze);
        T.lobe(x, base - th * 0.52, w, th * 0.4, i * 3 + row * 50, haze, shade, 1.35);
        x += w * (1.25 + r() * 0.6);
      }
    }
  });
  g.drawImage(T.finish(), 0, -top);
}
