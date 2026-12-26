/* =========================================================
   AUMENTAR DESENHO EM PIXELS (plantas gigantes)
   Dobra o tamanho sem virar "blocão": cada pixel vira 4 e os
   cantos seguem as diagonais (Scale2x). Depois ganha contorno.
   `at(x, y)` devolve a cor ou null.
========================================================= */
export function doubled(w, h, at, edge) {
  const W = w * 2;
  const H = h * 2;
  const out = Array.from({ length: H }, () => Array(W).fill(null));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const E = at(x, y);
      const B = at(x, y - 1);
      const D = at(x - 1, y);
      const F = at(x + 1, y);
      const G = at(x, y + 1);
      const mix = B !== G && D !== F;
      out[y * 2][x * 2] = mix && D === B ? D : E;
      out[y * 2][x * 2 + 1] = mix && B === F ? F : E;
      out[y * 2 + 1][x * 2] = mix && D === G ? D : E;
      out[y * 2 + 1][x * 2 + 1] = mix && G === F ? F : E;
    }
  }
  if (!edge) return out;
  const near = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => out[y + b] && out[y + b][x + a]);
  return out.map((row, y) => row.map((col, x) => col || (near(x, y) ? edge : null)));
}
