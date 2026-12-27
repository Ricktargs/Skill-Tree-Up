/* =========================================================
   MUDA DE CADA ÁRVORE
   O mesmo desenho serve para o item da bolsa (itemArt.js) e para a
   muda plantada na madeireira (stumps.js). `set(x, y, cor)` pinta um
   quadradinho; (bx, by) é onde o caule sai da terra. Altura: ~19.
========================================================= */
import { BARKS } from "./treeTones.js";

/** Folha: `wide` = largura em relação ao comprimento. T = [nervura, sombra, luz]. */
function leaf(set, x, y, len, ang, wide, T) {
  for (let i = 0; i <= len; i += 0.5) {
    const w = Math.sin(Math.min(1, i / len) * Math.PI) * len * wide;
    for (let q = -w; q <= w; q += 0.5) set(Math.round(x + Math.cos(ang) * i - Math.sin(ang) * q), Math.round(y + Math.sin(ang) * i + Math.cos(ang) * q), Math.abs(q) < 0.4 ? T[0] : q < 0 ? T[2] : T[1]);
  }
}
const both = (fn) => [-1, 1].forEach(fn);
const side = (d, a) => (d > 0 ? a : Math.PI - a); // o mesmo ângulo, espelhado
function stem(set, bx, by, h, B, bend = 0) {
  for (let k = 0; k <= h; k++) {
    const x = bx + Math.round(bend * (k / h) ** 1.4);
    set(x, by - k, B[3]);
    if (k < h * 0.75) set(x + 1, by - k, B[1]);
  }
  return [bx + bend, by - h];
}
function flower(set, x, y, petal, light, core) {
  [[-1, -1], [0, -2], [1, -1], [2, 0], [1, 1], [0, 2], [-1, 1], [-2, 0], [0, -1], [-1, 0], [1, 0], [0, 1]].forEach(([a, b]) => set(x + a, y + b, a + b < 0 ? light : petal));
  set(x, y, core);
}
// folha de ipê: cinco folíolos abertos como uma mão
function palm(set, x, y, ang, T) {
  [-1.15, -0.55, 0, 0.55, 1.15].forEach((d, i) => leaf(set, x, y, [4, 5.5, 6.5, 5.5, 4][i], ang + d, 0.2, T));
}
const ART = {
  // o coco deitado que brotou: folhas compridas saindo dele
  coqueiro(set, bx, by) {
    const T = ["#d6f08e", "#2a742f", "#5cab44"];
    both((d) => { leaf(set, bx, by - 5, 11, side(d, -0.5), 0.13, T); leaf(set, bx, by - 6, 13, side(d, -1.0), 0.12, T); });
    leaf(set, bx, by - 5, 14, -1.57, 0.13, T);
    for (let y = -4; y <= 3; y++) for (let x = -6; x <= 6; x++) {
      const d = Math.hypot(x / 6.3, y / 4.2);
      if (d <= 1) set(bx + x, by - 3 + y, d > 0.82 ? "#4a2a12" : y < -1 && x < 2 ? "#c98f52" : (x + y * 2 + 20) % 5 === 0 ? "#6b3f1c" : "#94602f");
    }
  },
  // folhas compridas e caídas; as novas nascem avermelhadas
  mangueira(set, bx, by, B) {
    const T = ["#8cc060", "#1d4d27", "#3f8238"];
    stem(set, bx, by, 13, B);
    both((d) => { leaf(set, bx, by - 6, 9, side(d, 0.35), 0.17, T); leaf(set, bx, by - 10, 10, side(d, 0.12), 0.17, T); });
    both((d) => leaf(set, bx, by - 12, 8, side(d, -0.75), 0.17, ["#ffc9a0", "#a8432c", "#d9693f"]));
    leaf(set, bx, by - 12, 8, -1.57, 0.16, ["#ffc9a0", "#a8432c", "#e07a48"]);
  },
  // folhinhas finas dos dois lados, como uma pena
  "pinheiro-bravo"(set, bx, by, B) {
    stem(set, bx, by, 16, B);
    for (let k = 3; k <= 17; k++) both((d) => {
      const n = Math.round(8 - Math.abs(k - 6) * 0.55);
      if (k % 2) for (let i = 1; i <= n; i++) set(bx + d * i, by - k - Math.round(i * 0.45), i > n - 2 ? "#86bd8c" : i % 2 ? "#246352" : "#15453a");
    });
    [[0, -17], [0, -18], [0, -19], [-1, -17], [1, -17]].forEach(([a, b]) => set(bx + a, by + b, "#86bd8c"));
  },
  // galhinhos abertos com folíolos miúdos em pares
  "pau-ferro"(set, bx, by, B) {
    stem(set, bx, by, 15, B);
    [[6, -0.35, 9], [10, -0.6, 9], [14, -1.05, 6]].forEach(([up, a, n]) => both((d) => {
      for (let i = 1; i <= n; i++) {
        const x = Math.round(bx + d * Math.cos(a) * i);
        const y = Math.round(by - up + Math.sin(a) * i);
        set(x, y, "#3a6a26");
        if (i % 3 === 0) { [[0, -2, "#c6dc7e"], [1, -2, "#86b548"], [0, 2, "#5a8e34"], [1, 2, "#5a8e34"], [0, -1, "#86b548"], [0, 1, "#5a8e34"]].forEach(([u, v, c]) => set(x + u, y + v, c)); }
      }
    }));
    leaf(set, bx, by - 14, 5, -1.57, 0.3, ["#c6dc7e", "#5a8e34", "#86b548"]);
  },
  // já nasce com vários caules; folhas pequenas, as de cima rosadas
  jabuticabeira(set, bx, by, B) {
    [[-6, 13], [6, 12], [0, 15]].forEach(([bend, h], n) => {
      stem(set, bx, by, h, B, bend);
      for (let k = 5; k <= h; k += 3) both((d) => leaf(set, bx + bend * (k / h) ** 1.4, by - k, 4.5, side(d, -0.45), 0.3, k > h - 3 ? ["#ffd6cc", "#c4705c", "#e89a84"] : ["#a9d071", "#28592a", n === 1 ? "#42803a" : "#559440"]));
      leaf(set, bx + bend, by - h, 4, -1.57, 0.3, ["#ffd6cc", "#c4705c", "#e89a84"]);
    });
  },
  // folhas ovais e largas, com a florzinha branca
  macieira(set, bx, by, B) {
    const T = ["#d3ee9a", "#4d8a2c", "#7cb842"];
    stem(set, bx, by, 13, B);
    both((d) => { leaf(set, bx, by - 5, 8, side(d, -0.25), 0.36, T); leaf(set, bx, by - 9, 8, side(d, -0.75), 0.36, T); });
    flower(set, bx, by - 15, "#f7b8c8", "#ffffff", "#f2cf4a");
  },
  ipe(set, bx, by, B) {
    const T = ["#b9d873", "#3f7a2c", "#69a63c"];
    stem(set, bx, by, 14, B);
    both((d) => palm(set, bx + d * 2, by - 7, side(d, -0.25), T));
    flower(set, bx, by - 15, "#f2bd1e", "#ffe873", "#c2670c");
    flower(set, bx + 5, by - 13, "#f2bd1e", "#ffe873", "#c2670c");
  },
  "ipe-roxo"(set, bx, by, B) {
    const T = ["#9ac08a", "#24543a", "#3f7a50"];
    stem(set, bx, by, 14, B);
    both((d) => palm(set, bx + d * 2, by - 7, side(d, -0.25), T));
    flower(set, bx, by - 15, "#8f5bd6", "#cdaaf8", "#ffd84a");
    flower(set, bx - 5, by - 13, "#8f5bd6", "#cdaaf8", "#ffd84a");
  }
};
export const paintSapling = (set, type, bx, by) => ART[type](set, bx, by, BARKS[type]);
