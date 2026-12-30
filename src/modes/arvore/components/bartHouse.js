/* =========================================================
   CASA DO SEU BARTOLOMEU (vista de fora)
   A lojinha: chalé de parede creme, telhado de palha gordinho,
   janela de coração, toldos cor-de-rosa e jardim com cerquinha.
   Fica no chão, na ponta do caminho. Por dentro ela está em shops.js.
========================================================= */
import { barrel, greens, lamp, post, vine, wall } from "./entrances.js";
import { WOOD } from "./mineEntrance.js";
import { disc, px, rect, rng } from "./pixelWorld.js";

const STRAW = ["#7d561a", "#b07f2a", "#d3a03c", "#e8bd58", "#f6db8b"];
const SNOW = ["#9db6cb", "#c5d8e6", "#dfeaf3", "#f1f7fb", "#ffffff"];
const CREAM = ["#c9a880", "#e6cda6", "#f5e3c3", "#fdf3dd"];
const PINK = ["#9d2c5e", "#db5a92", "#f48fb9", "#fbc4da", "#fff3f8"];
const PETALS = ["#f472b6", "#facc15", "#ffffff", "#c084fc", "#fb7185"];

const W = 112; // largura da parede
const H = 50; // altura da parede
const EAVE = 71; // meia largura do telhado
const RH = 56; // altura do telhado

// meia largura do telhado a cada altura (0 = cumeeira, 1 = beiral): redondo em cima e aberto embaixo
const half = (u) => EAVE * (0.8 * Math.sqrt(1 - (1 - Math.min(1, u * 1.04)) ** 2) + 0.2 * u ** 2.4);

const HEART = ["0110110", "1111111", "1111111", "1111111", "0111110", "0011100", "0001000"];
const heart = (g, x, y, col, k = 1) => HEART.forEach((row, j) => [...row].forEach((q, i) => q === "1" && rect(g, x + (i - 3) * k, y + j * k, k, k, col)));

function thatch(g, cx, y, P, r) {
  const C = P.snow ? SNOW : STRAW;
  for (let j = 0; j < RH; j++) {
    const w = Math.round(half(j / (RH - 1)));
    for (let i = -w; i <= w; i++) {
      // feixes de palha em camadas, cada uma com a ponta em ondinhas
      const wave = Math.abs(((i + 700) % 12) - 6) > 3 ? 1 : 0;
      const layer = Math.floor((j + wave) / 11);
      const in_ = (j + wave) % 11;
      let k = in_ === 10 ? 0 : in_ > 7 ? 1 : in_ < 3 ? 3 : 2;
      if (i < -w * 0.25 && k > 0) k++;
      if (i > w * 0.55 && k > 0) k--;
      if ((i * 7 + layer * 5 + 900) % 5 === 0 && k > 1) k--;
      if (r() < 0.05 && k < 4) k++;
      let col = C[Math.max(0, Math.min(4, k))];
      if (i === -w || i === w || j === 0) col = P.snow ? SNOW[0] : "#5e3f12";
      px(g, cx + i, y - RH + j, col);
    }
  }
  // franja do beiral
  for (let i = -EAVE; i <= EAVE; i++) {
    const len = 3 + (Math.abs(((i + 700) % 10) - 5) > 2 ? 0 : 2);
    for (let k = 0; k < len; k++) px(g, cx + i, y + k, k === len - 1 || Math.abs(i) === EAVE ? STRAW[0] : k ? STRAW[2] : STRAW[3]);
  }
  // cumeeira trançada
  for (let i = -20; i <= 20; i++) {
    const y0 = y - RH + 1 + Math.round((i / 20) ** 2 * 4);
    for (let k = 0; k < 6; k++) px(g, cx + i, y0 + k, k === 5 ? STRAW[0] : (i + k * 2 + 60) % 6 < 1 ? STRAW[1] : P.snow && k < 3 ? SNOW[4] : STRAW[k < 2 ? 4 : 3]);
  }
}
// porquinho dourado de cata-vento
function weathervane(g, x, y) {
  rect(g, x, y - 12, 1, 13, "#4b5563");
  rect(g, x - 5, y - 6, 11, 1, "#4b5563");
  px(g, x - 5, y - 7, "#4b5563");
  px(g, x + 5, y - 5, "#4b5563");
  rect(g, x - 5, y - 18, 10, 5, "#f9a8c4");
  rect(g, x - 5, y - 18, 10, 1, "#ffd6e4");
  rect(g, x + 4, y - 19, 4, 5, "#f9a8c4");
  rect(g, x + 7, y - 17, 2, 2, "#ec6f98");
  px(g, x + 5, y - 20, "#ec6f98");
  px(g, x + 6, y - 18, "#3b1626");
  [-4, -2, 1, 3].forEach((d) => px(g, x + d, y - 13, "#d9577f"));
  px(g, x - 6, y - 17, "#ec6f98");
  px(g, x - 7, y - 18, "#ec6f98");
}
function flowerBox(g, x, y, w, P, r) {
  const G = greens(P);
  for (let k = 0; k < w; k++) rect(g, x + k, y - 2 - (k % 3 === 1 ? 1 : 0), 1, 4, G[k % 4 === 0 ? 0 : k % 3 === 1 ? 2 : 1]);
  rect(g, x - 1, y + 1, w + 2, 5, WOOD[0]);
  rect(g, x, y + 1, w, 4, PINK[1]);
  rect(g, x, y + 1, w, 1, PINK[3]);
  if (!P.snow) for (let k = 1; k < w - 1; k += 4) rect(g, x + k, y - 3 - Math.floor(r() * 2), 2, 2, PETALS[Math.floor(r() * PETALS.length)]);
}
// janela com vidro aceso, venezianas de coração, toldinho e floreira
function windowBox(g, x, y, P, lights, r) {
  const w = 18;
  const h = 18;
  [x - 9, x + w + 1].forEach((sx) => {
    rect(g, sx, y - 1, 8, h + 2, PINK[0]);
    rect(g, sx + 1, y, 6, h, PINK[2]);
    rect(g, sx + 1, y, 6, 1, PINK[3]);
    [5, 13].forEach((k) => rect(g, sx + 1, y + k, 6, 1, PINK[1]));
    [[2, 8], [4, 8], [2, 9], [3, 9], [4, 9], [3, 10]].forEach(([a, b]) => px(g, sx + a, y + b, PINK[4]));
  });
  rect(g, x - 1, y - 1, w + 2, h + 2, WOOD[0]);
  rect(g, x, y, w, h, "#ffd873");
  rect(g, x, y, w, 6, "#ffe9a6");
  rect(g, x + 2, y + 9, 5, 1, "#fff6d2");
  // cortininha
  for (let k = 0; k < 6; k++) [x + k, x + w - 1 - k].forEach((X) => rect(g, X, y, 1, 9 - k, k % 2 ? "#ffffff" : "#ffe3ee"));
  rect(g, x + w / 2 - 1, y, 2, h, WOOD[3]);
  rect(g, x, y + 10, w, 1, WOOD[3]);
  lights.push({ x, y, w, h, glow: 20 });
  // toldinho listrado
  for (let k = -3; k < w + 3; k++) {
    const pink = Math.floor((k + 3) / 4) % 2 === 0;
    const len = 6 + ((k + 3) % 4 === 1 || (k + 3) % 4 === 2 ? 1 : 0);
    rect(g, x + k, y - 5, 1, len, pink ? PINK[2] : PINK[4]);
    px(g, x + k, y - 5, pink ? PINK[3] : "#ffffff");
    px(g, x + k, y - 6 + len, pink ? PINK[1] : "#efc3d6");
  }
  flowerBox(g, x - 2, y + h + 1, w + 4, P, r);
}
// porta redonda com argola de focinho
function door(g, x, y, P) {
  for (let j = 0; j < 38; j++) {
    const w = j < 15 ? Math.round(15 * Math.sqrt(1 - ((15 - j) / 15.4) ** 2)) : 15;
    rect(g, x - w, y - 38 + j, w * 2 + 1, 1, WOOD[0]);
    if (j > 0) rect(g, x - w + 1, y - 38 + j, w * 2 - 1, 1, j < 5 ? WOOD[4] : WOOD[3]);
    if (j > 3) {
      const d = j < 15 ? Math.round(11 * Math.sqrt(Math.max(0, 1 - ((15 - j) / 11.4) ** 2))) : 11;
      rect(g, x - d, y - 38 + j, d * 2 + 1, 1, PINK[0]);
      for (let i = -d + 1; i < d; i++) px(g, x + i, y - 38 + j, (i + 60) % 5 === 0 ? PINK[1] : i < -5 ? PINK[3] : PINK[2]);
    }
  }
  [y - 26, y - 6].forEach((Y) => {
    rect(g, x - 10, Y, 7, 2, "#5b6472");
    px(g, x - 3, Y, "#8a94a3");
  });
  // focinho
  disc(g, x, y - 18, 4, "#d9577f");
  disc(g, x, y - 18, 3, "#ffb9cf");
  px(g, x - 1, y - 18, "#8f2f49");
  px(g, x + 1, y - 18, "#8f2f49");
  disc(g, x + 7, y - 14, 1, "#facc15");
  // degrau e tapetinho
  rect(g, x - 18, y - 2, 37, 3, P.snow ? "#e6f0f6" : "#b9ad98");
  rect(g, x - 18, y - 2, 37, 1, P.snow ? "#ffffff" : "#d6ccb8");
  for (let i = -9; i <= 9; i++) px(g, x + i, y - 3, i % 3 ? "#f9a8c4" : "#ffffff");
}
function sign(g, x, y) {
  [-15, 15].forEach((d) => rect(g, x + d, y - 5, 1, 6, "#4b5563"));
  rect(g, x - 24, y, 49, 17, WOOD[0]);
  rect(g, x - 23, y + 1, 47, 15, WOOD[3]);
  rect(g, x - 23, y + 1, 47, 1, "#e2bb80");
  rect(g, x - 23, y + 9, 47, 1, WOOD[2]);
  const [a, b] = [x - 10, y + 8];
  disc(g, a, b, 6, "#c75f7c");
  disc(g, a, b, 5, "#fbb3c6");
  [-5, 3].forEach((d) => rect(g, a + d, b - 7, 3, 3, "#ec7f97"));
  rect(g, a - 2, b, 5, 3, "#ec7f97");
  px(g, a - 1, b + 1, "#8f2f49");
  px(g, a + 1, b + 1, "#8f2f49");
  [-3, 3].forEach((d) => px(g, a + d, b - 2, "#1f1410"));
  disc(g, x + 11, b, 6, "#a16207");
  disc(g, x + 11, b, 5, "#facc15");
  rect(g, x + 10, b - 3, 2, 6, "#ca8a04");
  px(g, x + 8, b - 3, "#fff6c2");
  // lacinho
  [[-4, 0], [3, 0]].forEach(([d]) => rect(g, x + d - 1, y - 3, 4, 4, PINK[1]));
  rect(g, x - 1, y - 2, 3, 3, PINK[3]);
}
function fence(g, x0, x1, ground, P, r) {
  const G = greens(P);
  // flores atrás da cerquinha
  for (let x = x0 + 1; x < x1; x += 3) {
    const h = 11 + Math.floor(r() * 7);
    rect(g, x, ground - h, 1, h, G[0]);
    px(g, x - 1, ground - Math.floor(h / 2), G[1]);
    px(g, x + 1, ground - Math.floor(h / 2) - 2, G[1]);
    if (!P.snow && x % 2 === 0) {
      const c = PETALS[Math.floor(r() * PETALS.length)];
      rect(g, x - 1, ground - h - 1, 3, 1, c);
      rect(g, x, ground - h - 2, 1, 3, c);
      px(g, x, ground - h - 1, c === "#facc15" ? "#b45309" : "#fde047");
    } else rect(g, x - 1, ground - h, 3, 2, G[2]);
  }
  rect(g, x0, ground - 8, x1 - x0, 2, "#e8dccb");
  rect(g, x0, ground - 4, x1 - x0, 1, "#c9b8a2");
  for (let x = x0; x < x1 - 2; x += 5) {
    rect(g, x, ground - 11, 4, 11, "#b9a68f");
    rect(g, x, ground - 11, 3, 11, "#fffaf2");
    px(g, x + 1, ground - 12, "#fffaf2");
    if (P.snow) rect(g, x, ground - 13, 3, 2, "#ffffff");
  }
}
function crate(g, x, ground, dark, light, leaf) {
  for (let k = 0; k < 4; k++) {
    disc(g, x + 3 + k * 4, ground - 12 - (k % 2), 2, dark);
    px(g, x + 2 + k * 4, ground - 13 - (k % 2), light);
    if (leaf) px(g, x + 3 + k * 4, ground - 15 - (k % 2), "#16a34a");
  }
  rect(g, x, ground - 11, 18, 11, WOOD[0]);
  rect(g, x + 1, ground - 10, 16, 3, WOOD[4]);
  rect(g, x + 1, ground - 6, 16, 2, WOOD[3]);
  rect(g, x + 1, ground - 3, 16, 2, WOOD[3]);
}
function flowerPot(g, x, ground, P) {
  const G = greens(P);
  disc(g, x, ground - 13, 5, G[0]);
  disc(g, x - 1, ground - 14, 4, G[1]);
  if (!P.snow) [[-4, -15], [0, -18], [3, -14], [-1, -12]].forEach(([a, b], i) => rect(g, x + a, ground + b, 2, 2, PETALS[i % 2 ? 2 : 0]));
  rect(g, x - 5, ground - 9, 11, 3, "#c96f45");
  rect(g, x - 5, ground - 9, 11, 1, "#e99a6c");
  rect(g, x - 4, ground - 6, 9, 6, "#b45f38");
  rect(g, x - 4, ground - 6, 2, 6, "#dc8757");
}

export function drawBartHouse(g, x, ground, P, lights) {
  const r = rng(147);
  const x0 = x - W / 2;
  const x1 = x + W / 2;
  const eaveY = ground - H;
  // chaminé atrás, com vasinho em cima
  wall(g, x + 34, x + 46, eaveY - 12, () => 40, r);
  rect(g, x + 32, eaveY - 54, 17, 4, P.snow ? "#ffffff" : "#d6ccb8");
  rect(g, x + 32, eaveY - 50, 17, 1, "#22252d");
  // parede creme com madeira aparente
  for (let y = eaveY; y < ground; y++)
    for (let X = x0; X < x1; X++) {
      const n = r();
      px(g, X, y, y < eaveY + 8 ? CREAM[0] : n < 0.05 ? CREAM[1] : n > 0.93 ? CREAM[3] : X > x1 - 20 ? CREAM[1] : CREAM[2]);
    }
  [x0 - 2, x0 + 36, x1 - 40, x1 - 3].forEach((X) => post(g, X, ground, 5, H));
  wall(g, x0 - 4, x1 + 3, ground, (X) => 8 + Math.round(Math.sin(X * 0.5)), r);
  thatch(g, x, eaveY + 5, P, r);
  weathervane(g, x, eaveY - RH + 7);
  // janela de coração no sótão
  const hy = eaveY - 39;
  heart(g, x, hy - 3, WOOD[0], 4);
  heart(g, x, hy, PINK[2], 3);
  heart(g, x, hy + 3, "#ffd873", 2);
  rect(g, x, hy + 5, 1, 12, WOOD[2]);
  rect(g, x - 6, hy + 8, 13, 1, WOOD[2]);
  lights.push({ x, y: hy + 9, r: 4, glow: 18 });
  windowBox(g, x0 + 11, ground - 37, P, lights, r);
  windowBox(g, x1 - 29, ground - 37, P, lights, r);
  door(g, x, ground, P);
  // roseira em volta da porta
  [-1, 1].forEach((s) => {
    vine(g, x + s * 17, ground - 32, 30, P, s, PINK[2]);
    for (let k = 0; k < 9; k++) {
      const a = (k / 8) * 1.45;
      const [X, Y] = [Math.round(x + s * Math.cos(a) * 17), Math.round(ground - 27 - Math.sin(a) * 15)];
      disc(g, X, Y, 2, greens(P)[k % 2]);
      if (!P.snow && k % 2 === 0) { rect(g, X - 1, Y - 1, 3, 3, PINK[1]); px(g, X, Y, PINK[4]); }
    }
  });
  sign(g, x, eaveY - 9);
  [x0 + 39, x1 - 39].forEach((X) => lamp(g, X, ground - 36, lights));
  // jardim da frente
  fence(g, x0 - 38, x0 - 5, ground, P, r);
  fence(g, x1 + 6, x1 + 38, ground, P, r);
  crate(g, x0 + 9, ground, "#ea580c", "#fdba74", true);
  crate(g, x1 - 29, ground, "#c81e2b", "#fca5a5", true);
  flowerPot(g, x - 25, ground, P);
  flowerPot(g, x + 25, ground, P);
  barrel(g, x1 - 6, ground);
  // abóboras gordinhas
  [[x0 - 1, 6], [x0 + 6, 4]].forEach(([X, R]) => {
    disc(g, X, ground - R, R, "#b4460f");
    disc(g, X, ground - R, R - 1, "#f58a2b");
    rect(g, X, ground - R * 2 + 1, 1, R * 2 - 2, "#d9651a");
    rect(g, X, ground - R * 2 - 1, 2, 2, "#4d7c0f");
  });
}

/** Fumacinha da chaminé: de vez em quando sai um coração. */
export function drawBartSmoke(g, x, ground, t) {
  for (let i = 0; i < 4; i++) {
    const n = t / 5 + i / 4;
    const k = n % 1;
    const X = Math.round(x + 41 + Math.sin(k * 6 + i) * 4 + k * 12);
    const Y = Math.round(ground - H - 56 - k * 42);
    g.globalAlpha = Math.round((1 - k) * 5) / 6;
    if (i === 1) {
      heart(g, X, Y - 4, "#f48fb9");
      px(g, X - 2, Y - 3, "#ffe3ee");
    } else {
      const R = 2 + Math.floor(k * 4);
      disc(g, X, Y, R, "#dfe5ea");
      disc(g, X - 1, Y - 1, Math.max(1, R - 1), "#ffffff");
    }
  }
  g.globalAlpha = 1;
}
