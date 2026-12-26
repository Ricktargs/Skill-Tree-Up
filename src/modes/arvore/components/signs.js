/* =========================================================
   PLACAS DO CAMPO
   A da vila é um portal de estrada: brasão com a árvore gigante
   e as casinhas, seta grande com o nome e lampião.
========================================================= */
import { beam, boulder, greens, lamp, moss, post, roof, vine, wall } from "./entrances.js";
import { WOOD } from "./mineEntrance.js";
import { disc, px, rect, rng } from "./pixelWorld.js";

const FONT = {
  V: ["X...X", "X...X", "X...X", "X...X", ".X.X.", ".X.X.", "..X.."],
  I: ["XXX", ".X.", ".X.", ".X.", ".X.", ".X.", "XXX"],
  L: ["X...", "X...", "X...", "X...", "X...", "X...", "XXXX"],
  A: [".XXX.", "X...X", "X...X", "XXXXX", "X...X", "X...X", "X...X"]
};
function write(g, x, y, text, col, shadow) {
  let at = x;
  [...text].forEach((ch) => {
    FONT[ch].forEach((row, j) =>
      [...row].forEach((q, i) => {
        if (q !== "X") return;
        px(g, at + i + 1, y + j + 1, shadow);
        px(g, at + i, y + j, col);
      })
    );
    at += FONT[ch][0].length + 2;
  });
}
// a árvore da vila em miniatura, com as casinhas acesas
function emblem(g, x, y, P) {
  const G = greens(P);
  disc(g, x, y, 19, WOOD[0]);
  disc(g, x, y, 18, "#d9a441");
  disc(g, x, y, 16, WOOD[0]);
  disc(g, x, y, 15, "#8fd0f5");
  rect(g, x - 13, y + 8, 27, 1, "#5fa84a");
  for (let j = 9; j < 15; j++) {
    const w = Math.round(Math.sqrt(15 * 15 - j * j));
    rect(g, x - w, y + j, w * 2 + 1, 1, "#4e8f3f");
  }
  rect(g, x - 2, y - 4, 5, 14, WOOD[2]);
  rect(g, x - 2, y - 4, 2, 14, WOOD[3]);
  rect(g, x - 4, y + 8, 9, 2, WOOD[2]);
  rect(g, x - 10, y + 2, 9, 1, WOOD[1]);
  rect(g, x + 3, y, 8, 1, WOOD[1]);
  [[-7, -6, 5], [0, -9, 6], [7, -6, 5], [-3, -5, 4], [4, -4, 4]].forEach(([a, b, R]) => disc(g, x + a, y + b, R, G[0]));
  [[-7, -7, 4], [0, -10, 5], [7, -7, 4]].forEach(([a, b, R]) => disc(g, x + a, y + b, R, G[1]));
  [[-8, -9, 2], [-1, -12, 2], [6, -9, 2]].forEach(([a, b, R]) => disc(g, x + a, y + b, R, G[2]));
  [[-8, 2, "#b43a20"], [8, 0, "#2f59b0"]].forEach(([a, b, col]) => {
    rect(g, x + a - 2, y + b - 4, 5, 4, "#f3e4bf");
    rect(g, x + a, y + b - 3, 1, 2, "#e08a1e");
    rect(g, x + a - 3, y + b - 5, 7, 1, col);
    rect(g, x + a - 2, y + b - 6, 5, 1, col);
    rect(g, x + a - 1, y + b - 7, 3, 1, col);
  });
}

export function drawVillageSign(g, x, ground, P, lights) {
  const r = rng(29);
  [x - 21, x + 14].forEach((a) => {
    post(g, a, ground, 7, 84);
    wall(g, a - 3, a + 9, ground, () => 12, r);
    moss(g, a - 3, a + 9, ground, () => 12, P, r);
  });
  beam(g, x - 27, ground - 55, 55, 4);
  // brasão e telhadinho
  emblem(g, x, ground - 78, P);
  roof(g, x, ground - 88, 35, 17, P, r, ["#d9593a", "#b43a20", "#7c2415"]);
  const top = (X) => 88 + 17 - Math.floor((Math.abs(X - x) / 35) * 17);
  moss(g, x - 31, P.snow ? x + 31 : x - 11, ground, top, P, r);
  // seta grande para a esquerda, com o nome
  const y0 = ground - 52;
  for (let j = 0; j < 17; j++) {
    const tip = 8 - Math.abs(j - 8);
    const edge = j === 0 || j === 16;
    rect(g, x - 26 - tip, y0 + j, 53 + tip, 1, edge ? WOOD[0] : j === 1 ? "#ecc98f" : j === 8 || j === 9 ? WOOD[3] : WOOD[4]);
    px(g, x - 27 - tip, y0 + j, WOOD[0]);
    px(g, x + 27, y0 + j, WOOD[0]);
  }
  [[-22, 3], [-22, 13], [23, 3], [23, 13]].forEach(([a, b]) => rect(g, x + a, y0 + b, 2, 1, "#4b5563"));
  write(g, x - 9, y0 + 5, "VILA", "#3b2110", "#e6bd80");
  // setinha antes do nome
  for (let k = 0; k < 4; k++) rect(g, x - 20 + k, y0 + 8 - k, 1, 1 + k * 2, "#b43a20");
  rect(g, x - 16, y0 + 7, 4, 3, "#b43a20");
  lamp(g, x - 25, ground - 31, lights);
  lamp(g, x + 25, ground - 31, lights);
  vine(g, x + 18, ground - 50, 28, P, 3, "#f472b6");
  vine(g, x - 18, ground - 34, 14, P, 6);
  boulder(g, x + 28, ground, 9, 6, 2);
  boulder(g, x - 30, ground, 7, 5, 0);
}

// plaquinha do lago, com um peixe
export function drawLakeSign(g, x, ground, P) {
  const r = rng(31);
  post(g, x - 2, ground, 5, 36);
  boulder(g, x + 7, ground, 9, 6, 1);
  boulder(g, x - 6, ground, 7, 4, 0);
  for (let j = 0; j < 15; j++) {
    const tip = 7 - Math.abs(j - 7);
    rect(g, x - 16, ground - 37 + j, 30 + tip, 1, j === 0 || j === 14 ? WOOD[0] : j === 1 ? "#ecc98f" : WOOD[j === 7 ? 3 : 4]);
    px(g, x - 17, ground - 37 + j, WOOD[0]);
    px(g, x + 14 + tip, ground - 37 + j, WOOD[0]);
  }
  for (let i = -6; i <= 6; i++) {
    const h = Math.round(3.4 * Math.sqrt(1 - (i / 6.5) ** 2));
    rect(g, x + i, ground - 30 - h, 1, h * 2 + 1, i % 3 ? "#2f7fc1" : "#2566a0");
    px(g, x + i, ground - 30 - h, "#7cc4ee");
  }
  for (let k = 0; k < 4; k++) rect(g, x - 7 - k, ground - 30 - k, 1, k * 2 + 1, "#2566a0");
  px(g, x + 4, ground - 31, "#0b1f33");
  moss(g, x - 15, x + 2, ground, () => 37, P, r);
}
