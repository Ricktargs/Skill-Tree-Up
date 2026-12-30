/* =========================================================
   PLACA DO LAGO
========================================================= */
import { boulder, moss, post } from "./entrances.js";
import { WOOD } from "./mineEntrance.js";
import { px, rect, rng } from "./pixelWorld.js";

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
