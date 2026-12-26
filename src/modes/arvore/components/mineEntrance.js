/* =========================================================
   ENTRADA DA MINA (vista de fora)
   Uma encosta de pedra natural, com grama em cima, onde as
   pessoas construíram um portal: blocos cortados que vão se
   misturando com a rocha, arco de pedra, escoras e lampiões.
========================================================= */
import { disc, px, rect, rng } from "./pixelWorld.js";
import { STONE } from "./stoneTones.js";
import { drawTreeType } from "./trees.js";

export { STONE };
export const CUT = [
  ["#5b5248", "#7d7263", "#9d917e", "#b9ad98", "#d6ccb8"],
  ["#565450", "#767470", "#969490", "#b2b0ab", "#d0cec8"],
  ["#5e4f41", "#80705c", "#a08e76", "#bcab91", "#d8cab0"]
];
export const JOINT = "#22252d";
export const MORTAR = "#3f3a35";
export const WOOD = ["#4b2e14", "#6b4423", "#8a5a2e", "#a8743e", "#c99257"];
const L = -82;
const R = 84;

export function drawMineEntrance(g, x, ground, P, lights) {
  const r = rng(77);
  const at = (dx, up, col) => px(g, x + dx, ground - 1 - up, col);
  const box = (dx, up, w, h, col) => rect(g, x + dx, ground - up, w, h, col);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- silhueta da encosta: morros e degraus ---------- */
  const bumps = [[-60, 40, 20], [-34, 68, 23], [2, 84, 30], [36, 70, 22], [62, 44, 21]];
  const top = [];
  for (let dx = L; dx <= R; dx++) {
    let h = 0;
    bumps.forEach(([cx, hh, w], i) => {
      const u = Math.abs(dx - cx) / w;
      if (u < 1.25) h = Math.max(h, hh * (1 - 0.34 * u ** 2.2) - (u > 1 ? (u - 1) * 130 : 0) + Math.sin(dx * 0.55 + i) * 1.1);
    });
    const fall = Math.min((dx - L) / 9, (R - dx) / 9, 1);
    top[dx] = Math.round(h * Math.sqrt(Math.max(0, fall)));
  }
  const solid = (dx, up) => dx >= L && dx <= R && up >= 0 && up < top[dx];

  /* ---------- rocha natural: pedras de tamanhos e tons diferentes ---------- */
  const cells = [];
  for (let up = 4; up < 92; up += 13) {
    for (let dx = L; dx <= R + 8; dx += 17) {
      const big = 0.75 + r() * 0.75;
      cells.push({
        x: dx + (r() - 0.5) * 13 + (Math.round(up / 13) % 2) * 8,
        y: up + (r() - 0.5) * 9,
        w: 10 * big,
        h: 7.5 * big,
        pal: STONE[r() < 0.45 ? 0 : r() < 0.45 ? 1 : r() < 0.6 ? 2 : 3],
        tilt: (r() - 0.5) * 0.9,
        lift: Math.round(r() * 1.4 - 0.7)
      });
    }
  }
  const nearest = (dx, up) => {
    let a = null;
    let da = 1e9;
    let db = 1e9;
    for (const c of cells) {
      const d = Math.hypot((dx - c.x) / c.w, (up - c.y) / c.h);
      if (d < da) {
        db = da;
        da = d;
        a = c;
      } else if (d < db) db = d;
    }
    return { c: a, d: da, gap: db - da };
  };
  for (let dx = L; dx <= R; dx++) {
    for (let up = 0; up < top[dx]; up++) {
      if (!solid(dx - 1, up) || !solid(dx + 1, up) || !solid(dx, up + 1)) {
        at(dx, up, JOINT);
        continue;
      }
      const { c, d, gap } = nearest(dx, up);
      if (gap < 0.13) {
        at(dx, up, JOINT);
        continue;
      }
      // faces: a de cima clara, a da esquerda média, a da direita escura
      const u = (dx - c.x) / c.w;
      const v = (up - c.y) / c.h;
      let k = v > 0.25 + u * c.tilt ? 3 : u > 0.2 + v * 0.35 ? 1 : 2;
      if (k === 3 && u < -0.1 && gap < 0.42) k = 4;
      if (v < -0.55) k -= 1;
      if (d > 0.35 && gap < 0.24 && k < 3) k -= 1;
      k += c.lift;
      if (dx > 58 && k > 0) k -= 1; // o lado direito da encosta fica na sombra
      if (r() < 0.05) k += r() < 0.5 ? 1 : -1;
      at(dx, up, c.pal[clamp(k, 0, 4)]);
    }
  }

  /* ---------- muro de blocos cortados, encaixado na rocha ---------- */
  let up0 = 0;
  while (up0 < 56) {
    const h = 6 + Math.floor(r() * 4);
    // cada fiada termina num ponto diferente: o muro "entra" na rocha
    const reach = up0 < 34 ? 37 : 34 - (up0 - 34) * 0.55;
    const a = -Math.round(reach + r() * 13);
    const b = Math.round(reach + r() * 13);
    for (let dx = a; dx < b; ) {
      const w = Math.min(b - dx, 7 + Math.floor(r() * 9));
      const pal = CUT[Math.floor(r() * CUT.length)];
      const tone = r() < 0.25 ? -1 : 0;
      const hole = r() < 0.06; // um bloco que caiu: aparece a rocha
      if (w > 3 && !hole) {
        for (let i = 0; i < w; i++) {
          for (let j = 0; j < h; j++) {
            if (!solid(dx + i, up0 + j + 1)) continue;
            const corner = (i === 0 || i === w - 2) && (j === 0 || j === h - 2) && r() < 0.6;
            let k = 2 + tone;
            if (i === w - 1 || j === h - 1 || corner) k = -1;
            else if (j === h - 2) k = 4 + tone;
            else if (i === 0) k = 3 + tone;
            else if (j === 0 || i === w - 2) k = 1;
            else if (r() < 0.1) k += r() < 0.5 ? 1 : -1;
            at(dx + i, up0 + j, k < 0 ? MORTAR : pal[clamp(k, 0, 4)]);
          }
        }
      }
      dx += w;
    }
    up0 += h;
  }

  /* ---------- arco de pedra ---------- */
  const HALF = 15;
  const SPRING = 22; // onde o arco começa
  const RING = 8;
  for (let dx = -HALF - RING - 1; dx <= HALF + RING + 1; dx++) {
    for (let up = 0; up < SPRING + HALF + RING + 2; up++) {
      const dy = up - SPRING;
      const dist = dy <= 0 ? Math.abs(dx) : Math.hypot(dx, dy);
      if (dist < HALF + 0.5) {
        // boca da mina: mais clara perto de quem olha
        at(dx, up, dist > HALF - 1.5 ? "#050302" : up < 3 ? "#241811" : dist > HALF - 5 ? "#120b07" : "#0b0604");
        continue;
      }
      if (dist > HALF + RING + 0.5) continue;
      if (dist > HALF + RING - 0.5) {
        at(dx, up, JOINT);
        continue;
      }
      let block;
      let seam;
      if (dy <= 0) {
        block = Math.floor(up / 7) + (dx < 0 ? 0 : 7);
        seam = up % 7 === 6;
      } else {
        const ang = (Math.atan2(dy, dx) / Math.PI) * 9;
        block = 20 + Math.floor(ang);
        seam = ang - Math.floor(ang) < 0.17;
      }
      if (seam) {
        at(dx, up, MORTAR);
        continue;
      }
      const pal = CUT[(block * 7) % CUT.length];
      const depth = dist - HALF;
      let k = depth < 2 ? 1 : depth > RING - 2.5 ? 4 : 3;
      if (dx > 6 && k > 1) k -= 1;
      if (r() < 0.07) k -= 1;
      at(dx, up, pal[clamp(k, 0, 4)]);
    }
  }
  // pedra do topo do arco, maior
  for (let j = 0; j < 12; j++) {
    const w = 3 + Math.floor(j / 3);
    for (let i = -w; i <= w; i++) at(i, SPRING + HALF - 1 + j, i === -w || i === w || j === 0 || j === 11 ? JOINT : j === 10 ? CUT[0][4] : i < 0 ? CUT[0][3] : CUT[0][2]);
  }

  /* ---------- madeira por dentro e trilhos ---------- */
  [-13, 10].forEach((dx) => {
    box(dx, 25, 4, 25, WOOD[1]);
    box(dx, 25, 1, 25, WOOD[3]);
    box(dx + 3, 25, 1, 25, WOOD[0]);
  });
  box(-14, 28, 29, 4, WOOD[2]);
  box(-14, 28, 29, 1, WOOD[4]);
  box(-14, 25, 29, 1, WOOD[0]);
  // luz fraca de um lampião lá no fundo
  disc(g, x + 1, ground - 15, 4, "#2b190b");
  disc(g, x + 1, ground - 15, 2, "#6b3d12");
  px(g, x + 1, ground - 15, "#f6b445");
  for (let k = 0; k < 3; k++) box(-8 + k, 2 + k * 3, 17 - k * 2, 1, WOOD[k ? 0 : 1]);
  for (let k = 0; k < 9; k++) {
    at(-7 + Math.floor(k / 2), k, k < 5 ? "#8b929c" : "#4a4f58");
    at(7 - Math.floor(k / 2), k, k < 5 ? "#8b929c" : "#4a4f58");
  }

  /* ---------- placa com a picareta ---------- */
  box(-13, 64, 27, 13, WOOD[0]);
  box(-12, 63, 25, 11, WOOD[2]);
  box(-12, 63, 25, 1, WOOD[4]);
  box(-12, 58, 25, 1, WOOD[1]);
  [[-11, 61], [11, 61], [-11, 54], [11, 54]].forEach(([dx, up]) => px(g, x + dx, ground - up, "#d1d5db"));
  for (let k = 0; k < 7; k++) {
    box(-4 + k, 54 + k, 2, 1, WOOD[0]);
    px(g, x - 4 + k, ground - 55 - k, "#ecc98f");
  }
  [[-3, 61], [-2, 62], [-1, 62], [0, 62], [1, 62], [2, 61], [3, 61], [4, 60], [5, 59], [5, 58], [5, 57]].forEach(([dx, up]) => {
    px(g, x + dx, ground - up, "#e5e7eb");
    px(g, x + dx, ground - up + 1, "#6b7280");
  });

  /* ---------- lampiões de ferro no muro ---------- */
  [-29, 29].forEach((dx) => {
    const s = Math.sign(dx);
    box(dx - (s > 0 ? 3 : 0), 37, 4, 1, "#1f2329");
    box(dx, 37, 1, 3, "#1f2329");
    box(dx - 2, 34, 5, 1, "#1f2329");
    box(dx - 2, 33, 5, 6, "#374151");
    box(dx - 1, 33, 3, 5, "#fbbf24");
    box(dx, 32, 1, 3, "#fff3c4");
    box(dx - 2, 27, 5, 1, "#1f2329");
    lights.push({ x: x + dx, y: ground - 30, r: 2, glow: 34 });
  });

  /* ---------- grama (ou neve) em cima e pendurada ---------- */
  const G = P.snow ? ["#c9dbe6", "#e6f0f6", "#ffffff"] : [P.leaf[0], P.leaf[1], P.leaf[2]];
  const cap = (dx, h, len) => {
    for (let k = 0; k < len; k++) at(dx, h - k, k === 0 ? G[2] : k < len - 1 ? G[1] : G[0]);
  };
  for (let dx = L + 3; dx <= R - 3; dx++) {
    const h = top[dx];
    const steep = Math.abs(top[dx + 1] - top[dx - 1]);
    if (h < 14 || steep > 5) continue;
    cap(dx, h, 3 + (r() < 0.35 ? 2 : 0) + (r() < 0.08 ? 5 : 0));
    if (!P.snow && r() < 0.3) at(dx, h + 1, G[1 + (r() < 0.5 ? 1 : 0)]);
  }
  // tufos nas frestas e trepadeiras descendo pelo muro
  cells.forEach((c) => {
    const dx = Math.round(c.x);
    const up = Math.round(c.y + c.h * 0.8);
    if (r() > 0.3 || Math.abs(dx) < 44 || !solid(dx, up + 4)) return;
    for (let i = -3; i <= 3; i++) if (r() < 0.8) cap(dx + i, up - Math.abs(i % 2), 1 + (r() < 0.4 ? 1 : 0));
  });
  [[-37, 50, 24], [-33, 54, 13], [25, 56, 15], [38, 48, 26], [41, 47, 14]].forEach(([dx, up, len], i) => {
    for (let k = 0; k < len; k++) {
      const vx = dx + Math.round(Math.sin(k * 0.45 + i) * 1.2);
      at(vx, up - k, G[0]);
      if (k % 3 === 0) at(vx + (k % 2 ? 1 : -1), up - k, G[1]);
      if (k % 4 === 1) at(vx + (k % 8 === 1 ? 1 : -1), up - k, G[2]);
    }
  });

  /* ---------- árvores e arbustos no alto ---------- */
  drawTreeType(g, x - 38, ground - top[-38] + 3, "pinheiro", P, 7, 0.42);
  drawTreeType(g, x + 34, ground - top[34] + 3, "pinheiro", P, 9, 0.5);
  drawTreeType(g, x + 45, ground - top[45] + 4, "pinheiro", P, 12, 0.34);

  /* ---------- pedras soltas no pé da encosta ---------- */
  [[-79, 9, 7, 2], [-70, 13, 9, 0], [-54, 9, 6, 1], [71, 11, 9, 0], [82, 8, 6, 2]].forEach(([dx, w, h, pal]) => {
    const C = STONE[pal];
    for (let j = 0; j < h; j++) {
      const half = Math.round((w / 2) * Math.sqrt(1 - (j / h) ** 2.6));
      for (let i = -half; i <= half; i++) at(dx + i, j, i === -half || i === half || j === h - 1 ? JOINT : j > h - 4 && i < half * 0.4 ? C[4] : i > half * 0.3 ? C[1] : C[2]);
    }
  });

  /* ---------- coisas de quem trabalha aqui ---------- */
  // caixote e barril à esquerda
  box(-51, 12, 13, 12, WOOD[0]);
  box(-50, 11, 11, 10, WOOD[3]);
  for (let k = 0; k < 9; k++) px(g, x - 49 + k, ground - 10 + k, WOOD[1]);
  box(-50, 11, 11, 1, WOOD[4]);
  box(-50, 2, 11, 1, WOOD[1]);
  box(-37, 13, 9, 13, WOOD[0]);
  box(-36, 13, 7, 12, WOOD[2]);
  box(-35, 13, 2, 12, WOOD[3]);
  box(-37, 10, 9, 1, "#9ca3af");
  box(-37, 4, 9, 1, "#6b7280");
  // trilho para fora e carrinho cheio à direita
  for (let dx = 20; dx < 68; dx += 5) box(dx, 1, 3, 1, WOOD[0]);
  box(18, 2, 51, 1, "#8b929c");
  const cx = 45;
  [[-6, 15, 1], [-2, 17, 4], [2, 15, 2], [5, 16, 0]].forEach(([dx, up, kind]) => {
    const col = ["#ea580c", "#facc15", "#94a3b8", "#a855f7", "#64748b"][kind];
    disc(g, x + cx + dx, ground - up + 1, 2, JOINT);
    disc(g, x + cx + dx, ground - up + 1, 1, col);
  });
  for (let j = 0; j < 9; j++) {
    const half = 7 + Math.floor((8 - j) / 3);
    box(cx - half, 14 - j, half * 2 + 1, 1, j === 0 ? "#aab1bb" : j === 8 ? "#1f2329" : "#4b5563");
    box(cx - half, 14 - j, 2, 1, j === 0 ? "#d1d5db" : "#6b7280");
    box(cx + half - 1, 14 - j, 2, 1, "#303742");
  }
  box(cx - 1, 13, 1, 7, "#303742");
  [-5, 5].forEach((dx) => {
    disc(g, x + cx + dx, ground - 5, 3, "#14171c");
    px(g, x + cx + dx, ground - 5, "#9ca3af");
  });
}
