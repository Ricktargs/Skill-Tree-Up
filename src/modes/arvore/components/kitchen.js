// =========================================================
// COZINHA — o outro lado da árvore, depois da abertura na parede da casa (1º andar).
// Fogão a lenha, bancada com a tábua e a faca, e o pilão. Pintada junto com a casa (houseInterior.js).
// =========================================================
import { barrel, beam, lamp, post, wall } from "./entrances.js";
import { drawItem, iconGrid } from "./pixelIcons.jsx";
import { itemSkinPath, skinImg } from "../../../shared/skins.js";
import { WOOD } from "./mineEntrance.js";
import { BOARD_X, FLOOR1, IN_W, KITCHEN_R, MORTAR_X, disc, px, rect, rng } from "./pixelWorld.js";
import { glow, planks, shelf } from "./shops.js";
import { paintBark } from "./bark.js";

const F = FLOOR1;
const [L, R] = [IN_W, KITCHEN_R];
const TOP = 120; // teto: o piso da biblioteca
const GAP = IN_W - 24; // a abertura, na casca que separa da casa
const FIRE_X = 482;
const STEEL = ["#4b5563", "#8b97a8", "#cfd8e3", "#ffffff"];

export function paintKitchen(g, lights) {
  glow(g, FIRE_X, F - 26, 70, "255, 140, 50", 0.07);
  glow(g, 566, F - 60, 60, "255, 190, 90", 0.045);
  // parede do tronco entre a sala e a cozinha, com a abertura pequena
  paintBark(g, GAP + 2, L, TOP, F - 58);
  [GAP + 1, L - 1].forEach((x) => rect(g, x, TOP, 1, F - 58 - TOP, "#120a06"));
  planks(g, GAP, F - 58, L, F, ["#3a2112", "#55341b", "#6b4425", "#7d5430", "#94683f"], 11, 17);
  g.fillStyle = "rgba(20, 8, 4, 0.35)";
  g.fillRect(GAP, F - 58, L - GAP, 58);
  for (let k = 0; k < 6; k++) { rect(g, GAP, F - 58 + k, 6 - k, 1, WOOD[1]); rect(g, L - 6 + k, F - 58 + k, 6 - k, 1, WOOD[1]); }
  beam(g, GAP - 3, F - 64, L - GAP + 6, 7);
  [GAP - 2, L - 2].forEach((x) => post(g, x, F, 4, 58));

  /* ---- fogão a lenha: pedra, chapa de ferro e a chaminé ---- */
  const X = FIRE_X;
  for (let y = TOP + 2; y < F - 34; y++) {
    const w = 8 + (y > F - 48 ? Math.round((y - (F - 48)) * 1.2) : 0);
    for (let i = -w; i <= w; i++) {
      const row = Math.floor((y - TOP) / 6);
      const seam = (y - TOP) % 6 === 0 || (i + 40 + (row % 2) * 5) % 11 === 0;
      px(g, X + i, y, Math.abs(i) === w ? "#3d2a22" : seam ? "#6d4a38" : i < -w * 0.3 ? "#c08a66" : i > w * 0.5 ? "#85583f" : "#a57152");
    }
  }
  wall(g, X - 27, X + 28, F, () => 30, rng(91));
  rect(g, X - 30, F - 34, 61, 5, "#2b313c");
  rect(g, X - 30, F - 34, 61, 1, "#9ca3af");
  for (let y = F - 24; y < F - 4; y++) { const up = F - 14 - y; const w = up > 0 ? Math.round(Math.sqrt(Math.max(0, 144 - up * up))) : 12; rect(g, X - w - 2, y, w * 2 + 5, 1, "#8d8794"); rect(g, X - w, y, w * 2 + 1, 1, "#1b0e0b"); }
  // panela de cobre e chaleira em cima da chapa
  rect(g, X - 22, F - 46, 19, 11, "#a8512a");
  rect(g, X - 22, F - 46, 5, 11, "#e08a55");
  rect(g, X - 6, F - 46, 3, 11, "#74321a");
  rect(g, X - 24, F - 47, 23, 2, "#f0ab7a");
  rect(g, X - 14, F - 50, 3, 3, "#74321a");
  disc(g, X + 14, F - 41, 6, "#374151");
  rect(g, X + 9, F - 45, 3, 5, "#8b97a8");
  rect(g, X + 13, F - 50, 3, 2, "#1f2937");
  [[20, -44], [22, -45], [23, -47]].forEach(([a, b]) => rect(g, X + a, F + b, 2, 2, "#374151"));
  lights.push({ x: X, y: F - 12, r: 1, glow: 48 });
  // lenha no chão
  [[0, 0], [7, 0], [3, -5]].forEach(([a, b]) => { disc(g, X + 36 + a, F - 4 + b, 3, WOOD[0]); disc(g, X + 36 + a, F - 4 + b, 2, "#d8aa74"); px(g, X + 36 + a, F - 4 + b, WOOD[1]); });

  /* ---- bancada, com a tábua e a faca ---- */
  const T = F - 28;
  const [a, b] = [BOARD_X - 34, BOARD_X + 34];
  rect(g, a + 3, T + 5, b - a - 6, 23, "#241710");
  planks(g, a + 5, T + 14, b - 5, F - 2, WOOD, 6, 53);
  [a + 2, BOARD_X - 2, b - 6].forEach((x) => post(g, x, F, 4, 23));
  rect(g, a, T, b - a, 5, WOOD[3]);
  rect(g, a, T, b - a, 1, "#f0cf9a");
  rect(g, a, T + 4, b - a, 1, WOOD[0]);
  // tábua de corte com a faca em cima
  rect(g, BOARD_X - 17, T - 3, 34, 3, "#e0b070");
  rect(g, BOARD_X - 17, T - 3, 34, 1, "#ffe0a8");
  rect(g, BOARD_X + 17, T - 3, 4, 2, "#b98548");
  rect(g, BOARD_X - 4, T - 6, 14, 3, STEEL[1]);
  rect(g, BOARD_X - 4, T - 6, 14, 1, STEEL[3]);
  rect(g, BOARD_X + 10, T - 6, 7, 2, "#7a2f24");
  // cenourinhas e um tomate esperando
  [[-13, 0], [-10, 1]].forEach(([dx, dy]) => { rect(g, BOARD_X + dx, T - 5 + dy, 5, 2, "#f07a1a"); rect(g, BOARD_X + dx - 2, T - 6 + dy, 2, 2, "#3fa04a"); });
  disc(g, a + 7, T - 4, 3, "#d92c2c");
  px(g, a + 6, T - 5, "#ffb0a0");
  rect(g, a + 7, T - 8, 1, 2, "#2f7d32");
  // prateleira com potes, e panelas e temperos pendurados
  shelf(g, BOARD_X - 34, BOARD_X + 34, 152, 77, [0, 2, 3, 6]);
  rect(g, BOARD_X - 30, 158, 60, 1, "#374151");
  [[-24, "#c06a3a"], [-8, "#6b7280"], [8, "#c06a3a"]].forEach(([dx, col], i) => { rect(g, BOARD_X + dx, 159, 1, 5, "#374151"); disc(g, BOARD_X + dx, 167, 4 - (i === 1), col); px(g, BOARD_X + dx - 2, 165, "#ffe0c0"); });
  for (let k = 0; k < 4; k++) disc(g, BOARD_X + 24 + (k % 2) * 2, 161 + k * 3, 2, k % 2 ? "#f5ead0" : "#e0c9a0"); // trança de alho

  /* ---- pilão de tronco, com a mão de pilão em pé ---- */
  paintMortar(g, MORTAR_X, F);
  barrel(g, R - 20, F);
  // ervas secando
  [MORTAR_X - 8, MORTAR_X + 2, MORTAR_X + 12].forEach((x, i) => { for (let k = 0; k < 14; k++) { const w = Math.round(3 * Math.sin((k / 14) * Math.PI)); rect(g, x - w, 139 + k, w * 2 + 1, 1, ["#3f8f4a", "#b04a6a", "#c9a23a"][i]); if (k % 3 === 0) px(g, x - w + 1, 139 + k, ["#8fd07a", "#f0a0b8", "#ffe28a"][i]); } rect(g, x - 1, 138, 3, 2, "#7a5a34"); });
  rect(g, MORTAR_X - 14, 137, 33, 1, WOOD[1]);
  lamp(g, 531, 140, lights);
  lamp(g, R - 8, 146, lights);
}

/** Pilão de madeira com o pé em `B`; `hit` de 0 a 1 = quanto a mão já desceu (null = parada, encostada).
    `spin` = { a: ângulo da volta, k: força de 0 a 1 }: a mão roda dentro do pilão enquanto bate. */
export function paintMortar(g, X, B, hit = null, spin = null) {
  const T = B - 30;
  if (hit !== null) {
    const { a, k } = spin || { a: 0, k: 0 };
    const y = T - 44 + Math.round(hit * 20 + Math.sin(a) * 2 * k);
    // a ponta de baixo faz a volta na boca e o cabo inclina para o outro lado
    const foot = Math.cos(a) * 6 * k;
    const head = -Math.cos(a) * 9 * k;
    const lit = Math.round(Math.sin(a) * 1.5 * k); // a luz corre pela madeira enquanto gira
    for (let q = 0; q < 44; q++) {
      const x = X + Math.round(head + (foot - head) * (q / 43));
      const w = q < 14 || q >= 30 ? 4 : 2;
      rect(g, x - w, y + q, w * 2 + 1, 1, w === 4 ? WOOD[2] : WOOD[3]);
      rect(g, x - w + Math.max(0, lit + 1), y + q, w === 4 ? 2 : 1, 1, w === 4 ? WOOD[4] : "#e2bb80");
      px(g, x + w, y + q, WOOD[0]);
      if (q === 14 || q === 29) rect(g, x - 4, y + q, 9, 1, WOOD[0]);
    }
  } else for (let k = 0; k < 34; k++) { const x = X + 2 + Math.round(k * 0.35); rect(g, x, T - k, k > 24 ? 6 : 4, 1, WOOD[2]); px(g, x, T - k, WOOD[4]); px(g, x + (k > 24 ? 5 : 3), T - k, WOOD[0]); }
  for (let j = 0; j < 30; j++) {
    const u = j / 29;
    const w = Math.round(u < 0.6 ? 13 - u * u * 18 : 7 + (u - 0.6) * 14);
    for (let i = -w; i <= w; i++) px(g, X + i, T + j, i === -w || i === w ? WOOD[0] : i < -w * 0.45 ? WOOD[4] : i < w * 0.3 ? WOOD[3] : i < w * 0.7 ? WOOD[2] : WOOD[1]);
  }
  [4, 24].forEach((j) => { const u = j / 29; const w = Math.round(u < 0.6 ? 13 - u * u * 18 : 7 + (u - 0.6) * 14); rect(g, X - w, T + j, w * 2 + 1, 1, WOOD[0]); });
  rect(g, X - 13, T, 27, 2, "#e2bb80");
  rect(g, X - 11, T, 23, 1, WOOD[0]);
}

/** O fogo do fogão e a fumacinha da panela. */
export function drawKitchen(g, ox, t) {
  const X = FIRE_X + ox;
  for (let i = -9; i <= 9; i++) {
    const h = Math.round(4 + (1 - Math.abs(i) / 10) * 5 + Math.sin(t * 9 + i) * 1.6);
    for (let k = 0; k < h; k++) px(g, X + i, F - 5 - k, k > h - 3 ? "#dc4a12" : k > h * 0.5 ? "#f97316" : k > h * 0.25 ? "#fbbf24" : "#fff3b0");
  }
  for (let i = 0; i < 5; i++) {
    const k = (t * 0.35 + i / 5) % 1;
    rect(g, X - 13 + Math.sin(k * 7 + i) * 3, F - 52 - k * 24, 2, 2, `rgba(255, 246, 230, ${(0.5 * (1 - k)).toFixed(2)})`);
  }
}

/* ---------------- a arte da janela ---------------- */
export const COOK_SIZE = [120, 70];
const icon = (g, id, x, y) => {
  const img = skinImg(itemSkinPath(id));
  if (img) return g.drawImage(img, x, y, 24, 24);
  if (!iconGrid(id)) return;
  g.save();
  g.translate(x, y);
  drawItem(g, id, 1);
  g.restore();
};
export const GRIND_MS = 950; // cada clique no pilão: bate 3 vezes dando a volta
/** `hit`: 0 (alto) a 1 (embaixo); `done`: quanto do trabalho já foi feito, de 0 a 1; `ms`: tempo desde o clique. */
export function drawCook(g, t, { tool, id, out, hit, done, ms }) {
  const [W, H] = COOK_SIZE;
  const X = W / 2;
  g.clearRect(0, 0, W, H);
  if (tool === "pilao") {
    const u = ms / GRIND_MS;
    const on = u < 1;
    const beat = on ? Math.abs(Math.sin(u * Math.PI * 3)) : 0;
    // começa e termina a volta de mansinho; o ângulo segue o relógio, então clicar de novo não dá tranco
    const spin = { a: t * 11, k: on ? Math.min(1, u * 6, (1 - u) * 4) : 0 };
    paintMortar(g, X, H - 2, id || on ? (on ? 0.35 + beat * 0.65 : 0) * Math.min(1, on ? (1 - u) * 5 : 1) : null, spin);
    if (id) {
      // o que está sendo pilado aparece na boca, mexendo junto
      g.save();
      g.beginPath();
      g.rect(X - 12, H - 52, 25, 21);
      g.clip();
      icon(g, done > 0.6 ? out : id, X - 12 + Math.round(Math.cos(spin.a + 2) * 2 * spin.k), H - 47 + Math.round(beat * 2));
      g.restore();
    }
    rect(g, X - 13, H - 32, 27, 2, "#e2bb80");
    // farelos voando em volta
    if (on && beat > 0.6) for (let i = 0; i < 7; i++) px(g, X + Math.round(Math.cos(spin.a + i * 0.9) * (10 + i)), H - 36 - ((i * 5 + Math.floor(t * 20)) % 11), i % 2 ? "#ffe9b8" : "#ffffff");
    return;
  }
  // tábua vista meio de cima
  rect(g, X - 44, H - 18, 88, 12, "#a87038");
  rect(g, X - 42, H - 22, 84, 14, "#e0b070");
  rect(g, X - 42, H - 22, 84, 1, "#ffe0a8");
  for (let k = 0; k < 4; k++) rect(g, X - 38 + k * 21, H - 19 + (k % 3) * 3, 15, 1, "#c8935a");
  rect(g, X + 42, H - 18, 9, 6, "#e0b070");
  rect(g, X + 46, H - 16, 3, 2, "#7a4a22");
  if (id) icon(g, done > 0.6 ? out : id, X - 26, H - 38);
  // faca grande: parada ao lado ou descendo
  const [kx, ky] = id ? [X - 2, H - 58 + Math.round(hit * 26)] : [X - 6, H - 26];
  rect(g, kx, ky, 26, 9, STEEL[1]);
  rect(g, kx, ky, 26, 2, STEEL[0]);
  rect(g, kx + 1, ky + 7, 25, 2, STEEL[3]);
  rect(g, kx - 1, ky + 2, 1, 6, STEEL[2]);
  rect(g, kx + 26, ky + 1, 13, 4, "#7a2f24");
  rect(g, kx + 26, ky + 1, 13, 1, "#c0604a");
  [30, 35].forEach((d) => px(g, kx + d, ky + 3, "#f0d9a0"));
  if (id && hit > 0.7) for (let i = 0; i < 6; i++) px(g, X - 28 + i * 6, H - 26 - ((i * 7) % 12), i % 2 ? "#ffffff" : "#ffe9b8");
}
