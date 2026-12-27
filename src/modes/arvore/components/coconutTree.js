/* =========================================================
   COQUEIRO (a árvore da praia, que dá coco)
   Tronco fino, anelado e inclinado; folhas em arco com as
   folhinhas penduradas; os cocos ficam no pé das folhas.
   Mesma tela das outras árvores (woodTree.js chama daqui).
========================================================= */
import { softCanvas } from "./artCache.js";
import { px, rect } from "./pixelWorld.js";
import { BARKS, LEAVES } from "./treeTones.js";
import { hash } from "./villageTree.js";

const OUT = "#24160d";
// folhas: [ângulo de saída, comprimento, quanto cai]; as de trás primeiro
const FRONDS = [[-2.75, 40, 34, 0], [-0.4, 42, 34, 0], [-2.05, 36, 26, 0], [-1.1, 38, 26, 0], [-1.75, 33, 20, 0], [-1.42, 33, 20, 0],
  [3.05, 42, 44, 1], [0.1, 41, 46, 1], [-2.5, 42, 36, 1], [-0.62, 43, 36, 1], [-1.95, 32, 40, 1], [-1.2, 34, 42, 1]];
const COCOS = [[-6, 5], [1, 7], [7, 4], [-2, 11], [5, 11]];

function coco(g, x, y, ripe) {
  const [a, b, c, d] = ripe ? ["#4a2a12", "#7d4c22", "#a86f36", "#dba765"] : ["#3f5a16", "#6f8f26", "#9dbb3a", "#dcec8c"];
  [[-2, 5], [-3, 7], [-3, 7], [-3, 7], [-3, 7], [-2, 5]].forEach(([dx, w], j) => rect(g, x + dx, y - 3 + j, w, 1, OUT));
  [[-1, 3], [-2, 5], [-2, 5], [-1, 3]].forEach(([dx, w], j) => rect(g, x + dx, y - 2 + j, w, 1, j > 1 ? a : b));
  rect(g, x - 2, y - 1, 3, 2, b);
  rect(g, x - 1, y - 2, 2, 2, c);
  px(g, x - 1, y - 1, d);
}
/** part: "all" (com cocos), "bare" (já colhido) ou "fruit" (só os cocos). Base em (W / 2, H - 4). */
export function coconutTree(W, H, season, s, part, loaded) {
  const { c, g } = softCanvas(W, H);
  const B = BARKS.coqueiro;
  const L = LEAVES.coqueiro[season].leaf;
  const bx = W / 2;
  const by = H - 4;
  const h = Math.round(86 * s);
  // o tronco sai inclinado e se endireita
  const at = (k) => bx - 9 * s + 15 * s * Math.sin(k * 1.9) + (1 - k) * 9 * s;
  g.fillStyle = "rgba(20, 24, 10, 0.3)";
  for (let y = -2; y <= 2; y++) g.fillRect(bx - Math.round(24 * s * Math.sqrt(1 - (y / 3) ** 2)), by + y, Math.round(48 * s * Math.sqrt(1 - (y / 3) ** 2)), 1);
  const tx = Math.round(at(1));
  const ty = by - h;
  const frond = ([ang, len, drop, front], i) => {
    const n = len * s;
    for (let q = 0; q <= n; q += 0.5) {
      const f = q / n;
      const x = tx + Math.cos(ang) * q;
      const y = ty + Math.sin(ang) * q * 0.85 + drop * s * f * f;
      // folhinhas penduradas dos dois lados da nervura
      const w = (f < 0.3 ? 0.35 + f * 2.2 : 1.01 - ((f - 0.3) / 0.7) ** 1.6 * 0.72) * 12 * s + 1;
      const step = Math.round(q);
      // elas abrem para os dois lados, apontando para a ponta, e o peso puxa para baixo
      if (q === step && step % 2 === 0) {
        const dir = Math.atan2(Math.sin(ang) * 0.85 * n + 2 * drop * s * f, Math.cos(ang) * n);
        [-1, 1].forEach((d) => {
          const under = Math.cos(dir) * d > 0;
          const m = under ? w : w * 0.7;
          for (let k = 1; k <= m; k += 0.7) {
            const u = k / m;
            const tone = (front ? (u > 0.75 ? 1 : u < 0.35 ? 3 : 2) : u > 0.6 ? 0 : 1) - (under && front ? 1 : 0) + (step % 4 ? 0 : 1);
            const X = Math.round(x + Math.cos(dir + d * 0.95) * k);
            const Y = Math.round(y + Math.sin(dir + d * 0.95) * k + u * u * 3 * s);
            rect(g, X, Y, 1, s > 0.6 && u < 0.7 ? 2 : 1, L[Math.max(0, Math.min(3, tone))]);
          }
        });
      }
      rect(g, Math.round(x), Math.round(y), 1, s > 0.6 ? 2 : 1, L[front ? 4 : 2]);
      if (season === "inverno" && front && step % 3 === 0 && f > 0.15 && f < 0.7) rect(g, Math.round(x), Math.round(y) - 1, 2, 1, "#f4f8fc");
    }
    return i;
  };
  FRONDS.filter((f) => !f[3]).forEach(frond);
  for (let y = 0; y <= h; y++) {
    const k = y / h;
    const w = Math.max(1, Math.round((4.2 - k * 1.7 + (k < 0.09 ? (0.09 - k) * 34 : 0)) * s));
    const x = Math.round(at(k));
    const ring = y % Math.max(3, Math.round(6 * s)) === 0;
    for (let d = -w; d <= w; d++) {
      const u = d / w;
      const t = (u < -0.35 ? 3 : u < 0.25 ? 2 : 1) - (ring ? 1 : 0) + (hash(d, y >> 1, 5) > 0.86 ? 1 : 0) - (k > 0.9 ? 1 : 0);
      px(g, x + d, by - y, Math.abs(d) === w || y === 0 ? OUT : B[Math.max(0, Math.min(4, t))]);
    }
    if (ring && w > 1) rect(g, x - w + 1, by - y - 1, Math.max(1, w), 1, B[4]);
  }
  FRONDS.filter((f) => f[3]).forEach(frond);
  // miolo de onde as folhas saem
  rect(g, tx - 2, ty - 2, 5, 4, L[1]);
  rect(g, tx - 1, ty - 2, 2, 2, L[3]);
  if (part === "bare" || !loaded) return c;
  const out = part === "fruit" ? softCanvas(W, H) : { c, g };
  COCOS.forEach(([x, y], i) => (s >= 0.9 || i % 2 === 0) && coco(out.g, Math.round(tx + x * Math.max(0.7, s)), Math.round(ty + y * Math.max(0.7, s)), i % 2 === 1));
  return out.c;
}
