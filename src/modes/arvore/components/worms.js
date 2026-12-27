// =========================================================
// MINHOCAS DO HÚMUS (horta vista de cima)
// Cada pote solta 10 minhocas num canteiro. Elas passeiam só
// dentro dele, esticando e encolhendo, por 12 horas.
// =========================================================
import { softCanvas } from "./artCache.js";
import { BED_COLS, BED_COUNT, BED_ROWS, HUMUS_WORMS } from "../lib/garden.js";
import { FT, tileOfIndex } from "./farmWorld.js";
import { px } from "./pixelWorld.js";
import { hash } from "./villageTree.js";
import { SPRITES, skinImg } from "../../../shared/skins.js";

export const WORM_W = 13;
export const WORM_H = 7;
// olhando para a direita: esticada e encolhida (o meio sobe)
const POSES = [
  ["", "", "", ".dmmmssmmmml", "dmllllshhhlhe", ".ddddddddddd"],
  ["", "...dmmmm", "..dmllsshm", ".dmldddsshml", ".dmd...ddmlhe", "..d......ddd"]
];
const COL = { d: "#8a3d4c", m: "#c96a78", l: "#e8929a", h: "#f8bfc0", s: "#f2a65e", e: "#3a1520" };
/** Pinta uma minhoca (pose 0 = esticada, 1 = encolhida) com o canto em (0, 0). */
export function drawWorm(g, pose) {
  POSES[pose].forEach((row, y) => [...row].forEach((ch, x) => COL[ch] && px(g, x, y, COL[ch])));
}
const cache = [];
/** Imagem da minhoca (a da pasta, se tiver). */
export const wormSprite = (pose) => {
  const skin = skinImg(pose ? SPRITES.wormCurl : SPRITES.worm);
  if (skin) return skin;
  if (!cache[pose]) {
    const { c, g } = softCanvas(WORM_W, WORM_H);
    drawWorm(g, pose);
    cache[pose] = c;
  }
  return cache[pose];
};

const LEG = 13; // segundos em cada reta do passeio
const W = BED_COLS * FT;
const H = BED_ROWS * FT;
// ponto `n` do passeio: uma reta deitada, uma em pé, uma deitada…
function stop(seed, n) {
  const col = Math.ceil(n / 2);
  const row = Math.floor(n / 2);
  return [10 + hash(seed, col * 7 + 1) * (W - 20), 9 + hash(seed + 91, row * 5 + 3) * (H - 18)];
}
/** Onde está a minhoca `k` do canteiro `bed` no segundo `t`: { x, y, turn (quartos de volta), pose }. */
export function wormAt(bed, k, t) {
  const seed = bed * 37 + k * 11 + 5;
  const time = t / LEG + hash(seed, 2) * 40;
  const n = Math.floor(time);
  const [ax, ay] = stop(seed, n);
  const [bx, by] = stop(seed, n + 1);
  // anda aos puxões: encolhe parada e avança quando estica
  const steps = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 6));
  const p = (time - n) * steps;
  const f = p - Math.floor(p);
  const go = (Math.floor(p) + Math.max(0, (f - 0.45) / 0.55)) / steps;
  const flat = Math.abs(bx - ax) >= Math.abs(by - ay);
  return { x: ax + (bx - ax) * go, y: ay + (by - ay) * go, turn: flat ? (bx < ax ? 2 : 0) : by < ay ? 3 : 1, pose: f < 0.5 ? 1 : 0 };
}
/** Desenha as minhocas dos canteiros abertos que ainda têm húmus. */
export function drawWorms(g, humus, beds, now, ox, oy, t) {
  for (let b = 0; b < Math.min(beds, BED_COUNT); b++) {
    if (!(humus && humus[b] > now)) continue;
    const q = tileOfIndex(b * BED_COLS * BED_ROWS);
    for (let k = 0; k < HUMUS_WORMS; k++) {
      const w = wormAt(b, k, t);
      const img = wormSprite(w.pose);
      g.save();
      g.translate(Math.round(q.c * FT + ox + w.x), Math.round(q.r * FT + oy + w.y));
      // para a esquerda só espelha; para cima e para baixo, gira
      if (w.turn === 2) g.scale(-1, 1);
      else if (w.turn) g.rotate((w.turn * Math.PI) / 2);
      g.drawImage(img, -Math.floor(WORM_W / 2), -Math.floor(WORM_H / 2), WORM_W, WORM_H);
      g.restore();
    }
  }
}
