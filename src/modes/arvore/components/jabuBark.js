/* =========================================================
   MADEIRA DA ÁRVORE-CASA: casca lisa de jabuticabeira, cor de
   canela, com manchas claras e veios em pé. Troca só o tronco,
   os galhos e as raízes: a copa é pintada no houseTree.js.
========================================================= */
import { hash } from "./villageTree.js";

export const JABU_BARK = ["#38211a", "#6b432e", "#946544", "#b98660", "#d9ac82", "#f0d0a8"];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (f) => f * f * (3 - 2 * f);
const noise = (x, y, s) => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = ease(x - i);
  const v = ease(y - j);
  return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * v;
};
/** Quanto a casca clareia ou escurece. a = ao longo da madeira, b = em volta dela. */
const bark = (a, b) => {
  const spot = noise(b / 7, a / 10, 51);
  const vein = noise(b / 5, a / 42, 53);
  return (spot > 0.8 ? 0.8 : spot < 0.17 ? -0.8 : 0) + (vein > 0.76 ? -0.75 : vein < 0.22 ? 0.5 : 0) + (noise(b / 19 + 5, a / 30, 52) - 0.5) * 0.7;
};
const tone = (v) => JABU_BARK[clamp(Math.round(v), 0, 5)];

/** Tronco e galhos para usar no lugar dos do treeTools (`dot` = o pincel dele). */
export function jabuWood(dot, ground) {
  const trunk = (y0, y1, halfAt, mid) => {
    for (let y = y0; y < y1; y++) {
      const hw = Math.round(halfAt(y) + Math.sin(y * 0.16) * 0.9);
      const m = Math.round(mid(y));
      for (let dx = -hw; dx <= hw; dx++) {
        const u = dx / hw;
        let v = 3.35 - Math.max(0, u + 0.3) * 2.2 - Math.max(0, -u - 0.72) * 4;
        if (y < y0 + 64) v -= ((y0 + 64 - y) / 64) * 1.1; // sombra da copa
        dot(m + dx, y, Math.abs(dx) >= hw - 1 ? JABU_BARK[0] : tone(v + bark(y, Math.round(Math.asin(clamp(u, -1, 1)) * 100))));
      }
    }
  };
  const limb = ([a, b, d, e], r0, r1, seed = 1) => {
    const len = Math.hypot(e[0] - a[0], e[1] - a[1]) * 2.4;
    const root = e[1] > ground - 10;
    let last = a;
    let along = seed * 57;
    for (let i = 1; i <= len; i++) {
      const t = i / len;
      const m = 1 - t;
      const q = [0, 1].map((n) => m * m * m * a[n] + 3 * m * m * t * b[n] + 3 * m * t * t * d[n] + t * t * t * e[n]);
      const dx = q[0] - last[0];
      const dy = q[1] - last[1];
      const L = Math.hypot(dx, dy) || 1;
      along += L;
      let nx = -dy / L;
      let ny = dx / L;
      if (ny > 0 || (Math.abs(ny) < 0.25 && nx > 0)) {
        nx = -nx;
        ny = -ny;
      }
      // a raiz nasce fininha, saindo do tronco
      const R = (r0 + (r1 - r0) * t) * (root ? Math.min(1, 0.12 + t * 3.4) ** 0.8 : 1);
      for (let o = -R; o <= R; o += 0.5) {
        const u = o / R; // 1 = lado da luz
        dot(q[0] + nx * o, q[1] + ny * o, u < -0.86 ? JABU_BARK[0] : tone(2.5 + u * 1.25 + bark(Math.round(along), Math.round(Math.asin(u) * R * 0.95) + seed * 31)));
      }
      last = q;
    }
  };
  return { trunk, limb };
}
