/* =========================================================
   MAÇÃS DA COPA E A VARA DE COLHER
   - 20 lugares na copa da árvore-casa (13 à esquerda do tronco,
     7 à direita). Nasce uma maçã a cada 2 horas (garden.js).
   - A vara fica em pé ao lado da árvore; pegue com o 1 e
     incline com ← e → : a cestinha (formato de garrafa) na
     ponta pega as maçãs que encostar.
========================================================= */
import { SPRITES, skinImg } from "../../../shared/skins.js";
import { FRINGE } from "./houseTree.js";
import { GROUND, TREE_BLOBS, TX, px, rect } from "./pixelWorld.js";

export const POLE_X = TX - 150; // onde a vara fica guardada (encostada no tronco)
export const POLE_LEN = 132; // da mão até o fundo da cestinha
export const POLE_MAX_ANG = 1.05; // inclinação máxima (≈ 60°)
export const POLE_REST_ANG = 0.42; // guardada: encostada no tronco
export const POLE_SKIN = "itens/vara-de-macas.png";
const BASKET_H = 10;

// fundo da copa num x (a franjinha de folhas)
const canopyBottom = (x) => {
  let best = -Infinity;
  TREE_BLOBS.forEach(([bx, by, r]) => {
    const dx = x - bx;
    if (Math.abs(dx) < r) best = Math.max(best, by + 7 + Math.sqrt(r * r - dx * dx));
  });
  return best;
};

let spots = null;
/** Os 20 lugares das maçãs (x, y no mundo de fora). */
export function appleSpots() {
  if (spots) return spots;
  if (!TREE_BLOBS.length) return [];
  const xs = [];
  for (let i = 0; i < 13; i++) xs.push(TX - 440 + i * 25);
  for (let i = 0; i < 7; i++) xs.push(TX + 136 + i * 24);
  spots = xs.map((x, i) => {
    // no meio das folhas da ponta da copa, na altura que a cestinha alcança
    const b = FRINGE.length ? FRINGE[x - TX + (FRINGE.length >> 1)] : canopyBottom(x) - 10;
    return { x, y: Math.round(Math.max(40, Math.min(102, b - ((i * 7) % 3) * 4))) };
  });
  return spots;
}

/** Ponta da vara (boca da cestinha) a partir da mão. */
export function poleMouth(bx, by, ang) {
  const tx = bx + Math.sin(ang) * POLE_LEN;
  const ty = by - Math.cos(ang) * POLE_LEN;
  return { tx, ty, mx: tx, my: ty - BASKET_H };
}

// maçã grande (9 x 10) com contorno escuro para aparecer bem no meio das folhas
const APPLE_PX = [
  "....bL...",
  "....bLL..",
  "..ooboo..",
  ".orrrrro.",
  "orwwrrrro",
  "orwrrrrro",
  "orrrrrrdo",
  "orrrrrrdo",
  ".orrrddo.",
  "..ooooo.."
];
const APPLE_COL = { b: "#5a3820", L: "#4ade80", o: "#7f1d1d", r: "#ef4444", w: "#fecaca", d: "#b91c1c" };
function drawApple(g, x, y) {
  const img = skinImg("itens/maca.png");
  if (img) {
    g.drawImage(img, Math.round(x - 5), Math.round(y - 5), 11, 11);
    return;
  }
  APPLE_PX.forEach((row, j) => [...row].forEach((ch, i) => APPLE_COL[ch] && px(g, x - 4 + i, y - 5 + j, APPLE_COL[ch])));
}

/** As maçãs penduradas na copa. */
export function drawApples(g, ox, apples) {
  const list = appleSpots();
  list.forEach((s, i) => {
    if (!apples || !apples[i]) return;
    drawApple(g, s.x + ox, s.y);
  });
}

// cestinha em formato de garrafa (boca para cima)
const BASKET = [
  ".ddd.",
  ".dld.",
  "..l..",
  ".dld.",
  "dllld",
  "lldll",
  "dlldl",
  "lldll",
  "dlllD",
  ".DDD."
];
const BASKET_COL = { d: "#8a5a2e", l: "#d6a85c", D: "#5a3820" };

/** A vara: da base (mão ou chão) até a cestinha. `apple` = mostra uma maçã dentro. */
export function drawPole(g, ox, bx, by, ang, apple = false) {
  const { tx, ty } = poleMouth(bx, by, ang);
  const img = skinImg(POLE_SKIN);
  const stick = skinImg(SPRITES.poleStick);
  if (stick) {
    // cabo em pé na imagem; gira pela ponta de baixo
    g.save();
    g.translate(bx + ox + 1, by);
    g.rotate(ang);
    g.drawImage(stick, -(stick.naturalWidth || stick.width) / 2, -POLE_LEN, stick.naturalWidth || stick.width, POLE_LEN);
    g.restore();
  }
  const steps = stick ? -1 : Math.ceil(POLE_LEN);
  for (let k = 0; k <= steps; k++) {
    const f = k / steps;
    const x = Math.round(bx + (tx - bx) * f + ox);
    const y = Math.round(by + (ty - by) * f);
    px(g, x, y, k % 9 === 0 ? "#5a3820" : "#a8743e");
    px(g, x + 1, y, "#6b4423");
  }
  const x0 = Math.round(tx + ox) - 2;
  const y0 = Math.round(ty) - BASKET_H;
  if (img) {
    g.drawImage(img, x0 - 2, y0 - 1, 9, 12);
  } else BASKET.forEach((row, j) => [...row].forEach((ch, i) => BASKET_COL[ch] && px(g, x0 + i, y0 + j, BASKET_COL[ch])));
  if (apple) {
    rect(g, x0 + 1, y0 - 1, 3, 2, "#dc2626");
    px(g, x0 + 2, y0 - 2, "#3f6212");
  }
}

/** Vara guardada, em pé ao lado da árvore. */
export function drawPoleRest(g, ox) {
  drawPole(g, ox, POLE_X, GROUND, POLE_REST_ANG);
}

/** Desenho para a pasta _originais: o cabo da vara, em pé. */
export function drawStickIcon(g) {
  for (let y = 0; y < POLE_LEN; y++) {
    px(g, 0, y, y % 9 === 0 ? "#5a3820" : "#a8743e");
    px(g, 1, y, "#6b4423");
  }
}
/** Desenho para a pasta _originais (itens/vara-de-macas.png): só a cestinha. */
export function drawBasketIcon(g) {
  BASKET.forEach((row, j) => [...row].forEach((ch, i) => BASKET_COL[ch] && px(g, 2 + i, 1 + j, BASKET_COL[ch])));
}
export const drawAppleIcon = (g) => APPLE_PX.forEach((row, j) => [...row].forEach((ch, i) => APPLE_COL[ch] && px(g, i, j, APPLE_COL[ch])));
