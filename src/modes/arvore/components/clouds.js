/* =========================================================
   NUVENS DO CÉU
   5 formatos feitos de tufos redondos (embaixo também: nada de
   base reta), com a luz vindo de cima, à esquerda. São sempre
   desenhadas no tamanho certo, sem esticar.
========================================================= */
import { softCanvas } from "./artCache.js";

// tufos de cada nuvem, de trás para a frente: [meio, altura, raio]
const SHAPES = [
  [[34, 17, 13], [49, 20, 10], [20, 22, 10], [62, 26, 7], [9, 27, 6], [28, 27, 8], [42, 28, 8], [54, 28, 6], [18, 29, 5]],
  [[26, 13, 10], [38, 17, 8], [15, 18, 8], [47, 21, 5], [7, 22, 4], [22, 21, 6], [32, 22, 6], [41, 22, 4]],
  [[30, 22, 11], [52, 16, 14], [70, 21, 11], [16, 27, 8], [84, 27, 8], [7, 31, 5], [94, 31, 5], [26, 31, 7], [40, 31, 9], [57, 32, 9], [73, 31, 8], [86, 32, 5]],
  [[14, 11, 8], [24, 14, 6], [6, 15, 4], [18, 17, 4], [30, 17, 3], [11, 17, 4]],
  [[22, 21, 9], [38, 14, 12], [54, 22, 8], [12, 25, 6], [64, 26, 5], [31, 26, 8], [46, 26, 7], [71, 28, 3], [20, 28, 4], [56, 28, 4]]
];
export const CLOUD_KINDS = SHAPES.length;
export const cloudFile = (kind, night) => `ceu/nuvem${night ? "-noite" : ""}${kind ? `-${kind + 1}` : ""}.png`;
/** Largura e altura de cada formato. */
export const cloudSize = (kind) => [Math.max(...SHAPES[kind].map(([x, , r]) => x + r)) + 2, Math.max(...SHAPES[kind].map(([, y, r]) => y + r)) + 2];
// da sombra de baixo para a luz de cima
const DAY = ["#b9d6ec", "#d3e7f5", "#eaf5fc", "#ffffff"];
const NIGHT = ["#2c3a68", "#38477a", "#46568c", "#5668a0"];

const made = new Map();
export function cloudArt(kind, night) {
  const key = `${kind}${night ? "n" : ""}`;
  if (made.has(key)) return made.get(key);
  const [w, h] = cloudSize(kind);
  const { c, g } = softCanvas(w, h);
  const T = night ? NIGHT : DAY;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const tuft = SHAPES[kind].findLast(([a, b, r]) => (x - a) ** 2 + (y - b) ** 2 <= (r + 0.35) ** 2);
    if (!tuft) continue;
    const [a, b, r] = tuft;
    // cada tufo tem o seu volume; a nuvem inteira escurece para baixo
    const lit = 0.62 - ((x - a) * 0.3 + (y - b) * 0.75) / r - (y / h) * 0.62 + ((x + y) % 2 ? 0.05 : -0.05);
    g.fillStyle = T[lit > 0.42 ? 3 : lit > 0.02 ? 2 : lit > -0.42 ? 1 : 0];
    g.fillRect(x, y, 1, 1);
  }
  made.set(key, c);
  return c;
}
