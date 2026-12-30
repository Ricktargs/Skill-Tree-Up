/* =========================================================
   LAMPIÕES E A LUZ DA NOITE
   A noite é um mapa de luz: tudo fica azulado, e em volta de cada
   lampião o cenário volta às cores do dia, bem quentinho.
========================================================= */
import { SPRITES, skinImg } from "../../../shared/skins.js";
import { lamp } from "./entrances.js";
import { WOOD } from "./mineEntrance.js";
import { rect } from "./pixelWorld.js";

export const NIGHT = "#8d97d2"; // cor que multiplica o cenário lá fora
export const NIGHT_IN = "#b9afd8"; // dentro de casa

const buffers = {};
export function buffer(name, w, h) {
  let c = buffers[name];
  if (!c) c = buffers[name] = document.createElement("canvas");
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  return c;
}
const R = 96;
const halos = new Map();
function halo(rgb) {
  if (halos.has(rgb)) return halos.get(rgb);
  const c = document.createElement("canvas");
  c.width = c.height = R * 2;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(R, R, 0, R, R, R);
  [[0, 1], [0.2, 0.86], [0.45, 0.5], [0.7, 0.18], [1, 0]].forEach(([k, a]) => grad.addColorStop(k, `rgba(${rgb}, ${a})`));
  g.fillStyle = grad;
  g.fillRect(0, 0, R * 2, R * 2);
  halos.set(rgb, c);
  return c;
}
/** Soma no mapa `m` a luz de cada lampião: [{ x, y, glow }] já na posição da tela. */
export function addLight(m, lights) {
  m.globalCompositeOperation = "lighter";
  m.globalAlpha = 1;
  lights.forEach(({ x, y, glow }) => {
    const r = Math.round(glow * 2.7);
    m.drawImage(halo("126, 96, 30"), Math.round(x) - r, Math.round(y) - r, r * 2, r * 2);
  });
}
/** O brilho em volta da chama, por cima da noite. */
export function shine(g, lights) {
  g.save();
  g.globalCompositeOperation = "lighter";
  lights.forEach(({ x, y, glow }) => {
    const r = Math.round(glow * 0.9);
    g.drawImage(halo("92, 58, 14"), Math.round(x) - r, Math.round(y) - r, r * 2, r * 2);
  });
  g.restore();
}

/* ---------------- os lampiões ---------------- */
/** Poste de madeira com o lampião pendurado num braço. */
export function lampPost(g, x, ground, lights, side = 1) {
  const T = [WOOD[0], WOOD[3], WOOD[2], WOOD[0]];
  T.forEach((col, i) => rect(g, x + i - 1, ground - 50, 1, 50, col));
  for (let k = 7; k < 46; k += 11) rect(g, x, ground - k, 2, 1, WOOD[1]);
  rect(g, x - 2, ground - 52, 6, 2, WOOD[1]);
  // braço e mão-francesa
  const ax = side > 0 ? x + 3 : x - 9;
  rect(g, ax, ground - 47, 8, 2, WOOD[2]);
  rect(g, ax, ground - 45, 8, 1, WOOD[0]);
  [0, 1, 2, 3].forEach((k) => rect(g, side > 0 ? x + 3 + k : x - 2 - k, ground - 41 - k, 1, 2, WOOD[1]));
  rect(g, x - 2, ground - 2, 6, 2, WOOD[0]);
  lamp(g, side > 0 ? x + 9 : x - 8, ground - 41, null);
  lights.push({ x: side > 0 ? x + 9 : x - 8, y: ground - 37, r: 2, glow: 40 });
}
// o mesmo poste, solto numa figura: na horta ele passa na frente ou atrás do personagem
export const POST_FOOT = [14, 54]; // onde o pé dele fica na figura
const posts = {};
export function postSprite(side) {
  const own = skinImg(SPRITES.lampPost);
  if (own && side > 0) return own;
  const key = own ? "espelho" : side;
  if (posts[key]) return posts[key];
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 58;
  const g = c.getContext("2d");
  if (own) {
    // a imagem da pasta, virada para o outro lado, com o pé no mesmo lugar
    g.imageSmoothingEnabled = false;
    g.translate(POST_FOOT[0] * 2 + 1, 0);
    g.scale(-1, 1);
    g.drawImage(own, 0, 0, 32, 58);
  } else lampPost(g, POST_FOOT[0], POST_FOOT[1], [], side);
  return (posts[key] = c);
}
/** Lampião pendurado por uma corrente (na copa da casa-árvore). */
export function hangLamp(g, x, y, chain, lights) {
  for (let k = 0; k < chain; k++) rect(g, x, y - 3 - k, 1, 1, k % 3 ? "#1f2329" : "#6b7280");
  lamp(g, x, y, null);
  lights.push({ x, y: y + 4, r: 2, glow: 40 });
}
// onde ficam os postes: nos vãos entre as árvores, os bancos e as portas
const POSTS = {
  campo: [1045, 1290, 1490, 1604, 2022, 2392, 3230, 3412, 3560, 3690, 3820, 3955],
  praia: [790, 905, 1168, 1326, 1488, 1604, 2022, 2392, 3228, 3322, 3520, 3725],
  ilha: [1318, 1490, 1604, 2022, 2392, 3165, 3288, 3445, 3560, 3712, 3822]
};
export const lampPosts = (kind) => POSTS[kind] || [];
