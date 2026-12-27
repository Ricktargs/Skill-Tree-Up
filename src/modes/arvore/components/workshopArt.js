// =========================================================
// DESENHOS DE DENTRO DAS JANELAS DO PORÃO: o fogo da forja, a bigorna e o
// caldeirão. Usam as mesmas peças do cenário, num canvas só delas.
// =========================================================
import { FLOOR1, px, rect } from "./pixelWorld.js";
import { drawCauldron, paintCauldron } from "./mageTower.js";
import { paintAnvil } from "./cellar.js";
import { hash } from "./villageTree.js";

export const FIRE_SIZE = [150, 30];
/** Fogo da fornalha; `power` de 0 (só brasa) a 1 (minério esquentando). */
export function drawFire(g, t, power) {
  const [W, H] = FIRE_SIZE;
  g.clearRect(0, 0, W, H);
  for (let x = 0; x < W; x++) {
    const mid = 1 - Math.abs(x - W / 2) / (W / 2);
    const top = 3 + power * (6 + mid * 9);
    const h = Math.max(1, Math.round(top + Math.sin(t * 8 + x * 0.55) * (1 + power * 2.4) + Math.sin(t * 5.3 - x * 0.23) * (0.6 + power * 2.6)));
    for (let k = 0; k < h; k++) px(g, x, H - 1 - k, k > h - 3 ? "#c93a0c" : k > h * 0.6 ? "#f2701a" : k > h * 0.3 ? "#fdb62a" : "#fff0a8");
  }
  // brasas que sobem
  const n = Math.round(4 + power * 14);
  for (let i = 0; i < n; i++) {
    const k = (t * (0.35 + hash(i, 1, 3) * 0.4) + hash(i, 2, 3)) % 1;
    px(g, Math.round(hash(i, 5, 3) * W + Math.sin(t * 2 + i) * 3), Math.round(H - 6 - k * (H - 6)), k < 0.5 ? "#ffe08a" : "#f2701a");
  }
}

export const ANVIL_SIZE = [70, 31];
export function drawAnvilArt(g) {
  g.clearRect(0, 0, ...ANVIL_SIZE);
  g.save();
  g.translate(0, -1);
  paintAnvil(g, 36, ANVIL_SIZE[1]);
  g.restore();
}

export const BREW_SIZE = [76, 74];
/** Caldeirão fervendo com a cor da poção escolhida. */
export function drawPotArt(g, t, brew) {
  g.clearRect(0, 0, ...BREW_SIZE);
  g.save();
  g.translate(0, BREW_SIZE[1] - 3 - FLOOR1);
  rect(g, 12, FLOOR1, 52, 2, "rgba(10, 4, 18, 0.55)");
  paintCauldron(g, 38, brew);
  drawCauldron(g, 0, t, 38, brew);
  g.restore();
}
