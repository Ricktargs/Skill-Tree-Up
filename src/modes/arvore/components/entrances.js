/* =========================================================
   ENTRADAS DA HORTA E DA MADEIREIRA (vistas de fora)
   O mesmo jeito da entrada da mina: natureza misturada com o
   que as pessoas construíram (pedra, madeira grossa, lampiões).
========================================================= */
import { CUT, JOINT, MORTAR, STONE, WOOD } from "./mineEntrance.js";
import { disc, px, rect, rng } from "./pixelWorld.js";
import { putTree } from "./trees.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const greens = (P) => (P.snow ? ["#c9dbe6", "#e6f0f6", "#ffffff"] : [P.leaf[0], P.leaf[1], P.leaf[2]]);

/* ---------- peças ---------- */
// muro de pedras cortadas; `topAt(x)` diz a altura em cada coluna
export function wall(g, x0, x1, ground, topAt, r) {
  const max = Math.max(topAt(x0), topAt(x1), topAt((x0 + x1) / 2)) + 4;
  for (let up = 0; up < max; ) {
    const h = 5 + Math.floor(r() * 3);
    for (let x = x0 - Math.floor(r() * 6); x < x1; ) {
      const w = 6 + Math.floor(r() * 8);
      const pal = r() < 0.22 ? STONE[Math.floor(r() * 4)] : CUT[Math.floor(r() * CUT.length)];
      const tone = r() < 0.25 ? -1 : 0;
      for (let i = 0; i < w; i++) {
        const X = x + i;
        if (X < x0 || X > x1) continue;
        const top = topAt(X);
        for (let j = 0; j < h; j++) {
          const u = up + j;
          if (u >= top) continue;
          if (X === x0 || X === x1 || u === top - 1) px(g, X, ground - 1 - u, JOINT);
          else if (i === w - 1 || j === h - 1) px(g, X, ground - 1 - u, MORTAR);
          else {
            let k = 2 + tone;
            if (j === h - 2) k = 4 + tone;
            else if (i === 0) k = 3 + tone;
            else if (j === 0 || i === w - 2) k = 1;
            else if (r() < 0.1) k += r() < 0.5 ? 1 : -1;
            px(g, X, ground - 1 - u, pal[clamp(k, 0, 4)]);
          }
        }
      }
      x += w;
    }
    up += h;
  }
}
export function boulder(g, x, ground, w, h, pal) {
  const C = STONE[pal];
  for (let j = 0; j < h; j++) {
    const half = Math.round((w / 2) * Math.sqrt(1 - (j / h) ** 2.6));
    for (let i = -half; i <= half; i++) px(g, x + i, ground - 1 - j, i === -half || i === half || j === h - 1 ? JOINT : j > h - 4 && i < half * 0.4 ? C[4] : i > half * 0.3 ? C[1] : C[2]);
  }
}
// grama, musgo ou neve por cima de alguma coisa
export function moss(g, x0, x1, ground, topAt, P, r) {
  const G = greens(P);
  for (let x = x0; x <= x1; x++) {
    const len = 2 + (r() < 0.35 ? 1 : 0) + (r() < 0.1 ? 3 : 0);
    for (let k = 0; k < len; k++) px(g, x, ground - topAt(x) + k, k === 0 ? G[2] : k < len - 1 ? G[1] : G[0]);
    if (!P.snow && r() < 0.3) px(g, x, ground - topAt(x) - 1, G[1 + (r() < 0.5 ? 1 : 0)]);
  }
}
export function vine(g, x, y, len, P, seed, bloom) {
  const G = greens(P);
  for (let k = 0; k < len; k++) {
    const vx = x + Math.round(Math.sin(k * 0.45 + seed) * 1.2);
    px(g, vx, y + k, G[0]);
    if (k % 3 === 0) px(g, vx + (k % 2 ? 1 : -1), y + k, G[1]);
    if (k % 4 === 1) px(g, vx + (k % 8 === 1 ? 1 : -1), y + k, G[2]);
    if (bloom && !P.snow && k % 6 === 3) rect(g, vx, y + k, 2, 2, bloom);
  }
}
// tronco em pé, redondo
export function post(g, x, ground, w, h) {
  const C = [WOOD[0], WOOD[3], WOOD[4], WOOD[3], WOOD[2], WOOD[1], WOOD[0]];
  for (let i = 0; i < w; i++) rect(g, x + i, ground - h, 1, h, C[Math.round((i / (w - 1)) * 6)]);
  for (let k = 5; k < h - 3; k += 9) rect(g, x + 2 + (k % 2), ground - k, Math.max(1, w - 4), 1, WOOD[1]);
}
// tronco deitado, com a ponta cortada nos dois lados
export function beam(g, x, y, w, h) {
  const C = [WOOD[4], WOOD[3], WOOD[3], WOOD[2], WOOD[1], WOOD[0]];
  for (let j = 0; j < h; j++) rect(g, x, y + j, w, 1, C[Math.min(5, Math.round((j / Math.max(1, h - 1)) * 5))]);
  [x - 1, x + w - 1].forEach((ex) => {
    rect(g, ex, y, 2, h, "#e2bb80");
    rect(g, ex, y + Math.floor(h / 2), 1, 1, WOOD[1]);
  });
}
function logEnd(g, x, y, R) {
  disc(g, x, y, R, WOOD[0]);
  disc(g, x, y, R - 1, "#c99257");
  if (R > 3) disc(g, x, y, R - 2, "#e2bb80");
  if (R > 4) disc(g, x, y, R - 4, "#c99257");
  px(g, x, y, WOOD[1]);
  px(g, x - R + 2, y - 1, "#f0d3a2");
}
export function lamp(g, x, y, lights) {
  rect(g, x, y - 3, 1, 3, "#1f2329");
  rect(g, x - 2, y, 5, 1, "#1f2329");
  rect(g, x - 2, y + 1, 5, 6, "#374151");
  rect(g, x - 1, y + 1, 3, 5, "#fbbf24");
  rect(g, x, y + 2, 1, 3, "#fff3c4");
  rect(g, x - 2, y + 7, 5, 1, "#1f2329");
  if (lights) lights.push({ x, y: y + 4, r: 2, glow: 32 });
}
// telhado de tabuinhas, com beiral
export function roof(g, cx, eaveY, half, h, P, r, cols = [WOOD[3], WOOD[2], WOOD[1]]) {
  for (let j = 0; j < h; j++) {
    const w = Math.round(half * ((j + 2) / (h + 1)));
    const y = eaveY - h + j;
    for (let i = -w; i <= w; i++) {
      const row = Math.floor(j / 3);
      const shade = i > w * 0.45 ? 1 : 0;
      let col = cols[clamp(((i + row * 3 + 900) % 5 === 0 ? 2 : j % 3 === 2 ? 1 + shade : shade) + (r() < 0.07 ? 1 : 0), 0, 2)];
      if (i === -w || i === w || j === h - 1) col = WOOD[0];
      px(g, cx + i, y, col);
    }
  }
}
export function barrel(g, x, ground) {
  rect(g, x, ground - 13, 9, 13, WOOD[0]);
  rect(g, x + 1, ground - 13, 7, 12, WOOD[2]);
  rect(g, x + 2, ground - 13, 2, 12, WOOD[3]);
  rect(g, x, ground - 10, 9, 1, "#9ca3af");
  rect(g, x, ground - 4, 9, 1, "#6b7280");
}

/* ---------- madeireira ---------- */
export function drawMillEntrance(g, x, ground, P, lights) {
  const r = rng(63);
  // mata fechada atrás, em duas filas
  for (let i = 0; i < 11; i++) putTree(g, x - 104 + i * 20 + (r() - 0.5) * 8, ground - 4, "pinheiro-bravo", r() < 0.5 ? 2 : 1, P.season);
  ["mangueira", "ipe", "jabuticabeira", "ipe-roxo", "pau-ferro", "mangueira", "ipe", "jabuticabeira"].forEach((kind, i) => putTree(g, x - 98 + i * 28 + (r() - 0.5) * 6, ground, kind, r() < 0.4 ? 2 : 1, P.season));
  // túnel de folhas: a trilha some no escuro da mata
  for (let y = 0; y < 48; y++) {
    const w = y < 16 ? Math.round(17 * Math.sqrt(1 - ((16 - y) / 16) ** 2)) : 17;
    rect(g, x - w, ground - 48 + y, w * 2 + 1, 1, y < 12 ? "#0d2015" : y < 24 ? "#122a1b" : "#183522");
  }
  for (let i = 0; i < 4; i++) {
    const tx = x - 13 + i * 8;
    rect(g, tx, ground - 42, 2, 30 - (i % 2) * 5, i % 2 ? "#0a1810" : "#26422a");
  }
  disc(g, x + 1, ground - 26, 5, "#2f5a35");
  disc(g, x + 1, ground - 26, 3, "#5f8f4a");
  for (let y = 0; y < 18; y++) {
    const w = 3 + Math.round((y / 18) ** 1.4 * 14);
    rect(g, x - w, ground - 18 + y, w * 2 + 1, 1, y < 6 ? "#3b2f1c" : y < 12 ? "#6b4f2e" : "#94703f");
    if (y % 4 === 1) px(g, x - w + 3 + ((y * 7) % (w * 2)), ground - 18 + y, "#c9a26b");
  }

  // mureta de pedra com cerca de troncos por cima
  const base = (X) => 9 + Math.round(Math.sin(X * 0.21) * 1.5);
  [[x - 92, x - 24], [x + 24, x + 92]].forEach(([a, b]) => {
    for (let fx = a + 3; fx < b - 2; fx += 13) post(g, fx, ground, 5, 25 + ((fx * 7) % 3));
    beam(g, a - 1, ground - 21, b - a + 2, 4);
    beam(g, a - 1, ground - 14, b - a + 2, 4);
    wall(g, a, b, ground, base, r);
    moss(g, a, b, ground, base, P, r);
  });

  // galpão da serra, à esquerda
  const s = x - 62;
  rect(g, s - 21, ground - 31, 43, 31, WOOD[0]);
  for (let y = 0; y < 5; y++) beam(g, s - 21, ground - 31 + y * 5, 43, 5);
  wall(g, s - 22, s + 22, ground, () => 8, r);
  rect(g, s - 13, ground - 23, 26, 16, "#1c120b");
  rect(g, s - 14, ground - 24, 28, 2, WOOD[4]);
  disc(g, s, ground - 9, 8, "#6b7280"); // serra circular
  disc(g, s, ground - 9, 7, "#cbd5e1");
  disc(g, s - 1, ground - 10, 4, "#e5e7eb");
  disc(g, s, ground - 9, 1, "#4b5563");
  for (let k = 0; k < 12; k++) px(g, s + Math.cos((k / 12) * Math.PI) * 9, ground - 9 - Math.sin((k / 12) * Math.PI) * 9, "#94a3b8");
  rect(g, s - 17, ground - 9, 35, 9, WOOD[1]);
  rect(g, s - 18, ground - 9, 37, 2, WOOD[4]);
  for (let k = 0; k < 6; k++) rect(g, s - 16 + k * 6, ground - 7, 1, 7, WOOD[0]);
  beam(g, s + 4, ground - 14, 13, 5);
  // chaminé de pedra e telhado
  wall(g, s + 9, s + 16, ground - 38, () => 17, r);
  roof(g, s, ground - 29, 28, 17, P, r);
  const roofTop = (X) => 29 + 17 - Math.floor((Math.abs(X - s) / 28) * 17);
  moss(g, s - 22, s - 4, ground, roofTop, P, r);
  if (P.snow) moss(g, s - 4, s + 24, ground, roofTop, P, r);
  lamp(g, s - 18, ground - 27, lights);

  // portal: pilares de pedra, troncos grossos e telhadinho
  [x - 23, x + 16].forEach((px0) => {
    post(g, px0, ground, 8, 58);
    wall(g, px0 - 3, px0 + 10, ground, () => 17, r);
    moss(g, px0 - 3, px0 + 10, ground, () => 17, P, r);
  });
  beam(g, x - 31, ground - 58, 63, 7);
  beam(g, x - 27, ground - 49, 55, 4);
  for (let k = 0; k < 7; k++) {
    // mãos francesas
    rect(g, x - 15 + k, ground - 44 - k + 6, 2, 2, WOOD[2]);
    rect(g, x + 14 - k, ground - 44 - k + 6, 2, 2, WOOD[1]);
  }
  roof(g, x, ground - 58, 38, 15, P, r);
  const gateTop = (X) => 58 + 15 - Math.floor((Math.abs(X - x) / 38) * 15);
  moss(g, x + 6, x + 34, ground, gateTop, P, r);
  moss(g, x - 34, P.snow ? x + 6 : x - 22, ground, gateTop, P, r);
  // placa com os machados cruzados
  rect(g, x - 14, ground - 57, 29, 15, WOOD[0]);
  rect(g, x - 13, ground - 56, 27, 13, WOOD[2]);
  rect(g, x - 13, ground - 56, 27, 1, WOOD[4]);
  rect(g, x - 13, ground - 50, 27, 1, WOOD[1]);
  for (let k = 0; k < 9; k++) {
    rect(g, x - 5 + k, ground - 45 - k, 2, 1, "#ecc98f");
    rect(g, x + 4 - k, ground - 45 - k, 2, 1, WOOD[0]);
  }
  [[3, 1], [-7, -1]].forEach(([dx, d]) => {
    rect(g, x + dx, ground - 55, 5, 4, "#cbd5e1");
    rect(g, x + (d > 0 ? dx + 5 : dx - 1), ground - 56, 1, 6, "#f1f5f9");
    rect(g, x + dx, ground - 51, 5, 1, "#6b7280");
  });
  lamp(g, x - 27, ground - 47, lights);
  lamp(g, x + 28, ground - 47, lights);
  vine(g, x + 21, ground - 50, 26, P, 1);
  vine(g, x + 24, ground - 50, 14, P, 3);
  vine(g, x - 22, ground - 50, 18, P, 5);

  // pilha de toras, toco com machado, barril e pedras
  const lx = x + 58;
  [[0, 0], [11, 0], [22, 0], [33, 0], [5, -9], [16, -9], [27, -9], [11, -18], [22, -18], [16, -27]].forEach(([dx, dy], i) => logEnd(g, lx + dx, ground - 6 + dy, i % 4 === 1 ? 5 : 6));
  post(g, lx - 9, ground, 3, 17);
  post(g, lx + 40, ground, 3, 17);
  const tx = x + 38;
  rect(g, tx - 6, ground - 9, 13, 9, WOOD[1]);
  rect(g, tx - 6, ground - 9, 3, 9, WOOD[2]);
  rect(g, tx - 8, ground - 2, 17, 2, WOOD[0]);
  rect(g, tx - 6, ground - 11, 13, 3, "#e2bb80");
  rect(g, tx - 3, ground - 10, 7, 1, "#c99257");
  for (let k = 0; k < 11; k++) rect(g, tx + 1 + Math.floor(k * 0.6), ground - 12 - k, 2, 1, k % 4 ? "#d6a85c" : "#ecc98f");
  rect(g, tx - 2, ground - 14, 6, 4, "#94a3b8");
  rect(g, tx - 3, ground - 14, 2, 5, "#e5e7eb");
  barrel(g, x - 36, ground);
  [[-94, 11, 8, 1], [-101, 7, 5, 0], [103, 10, 7, 3], [96, 7, 5, 0]].forEach(([dx, w, h, pal]) => boulder(g, x + dx, ground, w, h, pal));
}

/* ---------- horta ---------- */
export function drawGardenEntrance(g, x, half, ground, P, lights) {
  const r = rng(91);
  const x0 = x - half;
  const x1 = x + half;
  const G = greens(P);
  // pomar atrás do muro
  [["mangueira", -46, 0.8], ["ipe-roxo", 47, 0.78], ["ipe", -66, 0.6], ["jabuticabeira", 68, 0.62], ["pau-ferro", -26, 0.66], ["pau-ferro", 27, 0.62]].forEach(([kind, dx]) => putTree(g, x + dx, ground - 2, kind, 1, P.season));
  // muro de pedra baixo, irregular, com roseira
  const top = (X) => 21 + Math.round(Math.sin(X * 0.13) * 1.6 + Math.sin(X * 0.31));
  [[x0 - 2, x - 9], [x + 9, x1 + 2]].forEach(([a, b]) => {
    wall(g, a, b, ground, top, r);
    moss(g, a, b, ground, top, P, r);
  });
  [[-58, 13, "#f472b6"], [-44, 8, null], [-27, 12, "#f472b6"], [22, 9, null], [38, 13, "#fca5a5"], [55, 9, "#fca5a5"]].forEach(([dx, len, bloom], i) => vine(g, x + dx, ground - top(x + dx) + 2, len, P, i, bloom));
  // pilares nas pontas, com lampião em cima
  [x0 - 5, x1 - 4].forEach((a) => {
    wall(g, a, a + 9, ground, () => 29, r);
    rect(g, a - 1, ground - 31, 12, 3, JOINT);
    rect(g, a, ground - 31, 10, 2, CUT[0][4]);
    lamp(g, a + 5, ground - 39, lights);
    rect(g, a + 5, ground - 42, 1, 3, P.snow ? "#ffffff" : "#1f2329");
  });
  // pela porteira dá para ver os canteiros lá dentro
  for (let y = 0; y < 30; y++) rect(g, x - 8, ground - 30 + y, 17, 1, y < 9 ? P.leaf[0] : y < 13 ? P.leaf[1] : "#8a5a32");
  for (let k = 0; k < 4; k++) {
    const y = ground - 16 + k * 4;
    [-1, 1].forEach((d) => {
      const near = 2 + k;
      rect(g, d < 0 ? x - 8 : x + near, y, 8 - near + 1, 2, "#4a2c17");
      for (let i = near; i < 8; i += 2) px(g, x + d * i, y - 1, G[1 + (i % 4 ? 1 : 0)]);
    });
  }
  for (let y = 0; y < 17; y++) rect(g, x - 1 - Math.floor(y / 4), ground - 17 + y, 3 + Math.floor(y / 4) * 2, 1, y % 5 ? "#e0b87a" : "#cda163");
  // portal de madeira com parreira
  [x - 13, x + 8].forEach((a) => {
    post(g, a, ground, 6, 47);
    wall(g, a - 2, a + 7, ground, () => 11, r);
  });
  beam(g, x - 22, ground - 47, 45, 5);
  for (let k = -20; k <= 18; k += 6) rect(g, x + k, ground - 51, 3, 5, k % 4 ? WOOD[3] : WOOD[2]);
  beam(g, x - 24, ground - 54, 49, 4);
  for (let i = 0; i < 26; i++) {
    const lx = x - 24 + i * 2;
    const R = 2 + Math.floor(r() * 3);
    const y = ground - 53 - Math.round(Math.sin((i / 25) * Math.PI) * 4 + r() * 2);
    rect(g, lx - 1, y, 3, ground - 52 - y, G[0]);
    disc(g, lx, y, R, G[i % 3 === 0 ? 0 : 1]);
  }
  for (let i = 0; i < 22; i++) disc(g, x - 22 + i * 2 + r() * 2, ground - 55 - Math.round(Math.sin((i / 21) * Math.PI) * 5 + r() * 2), 1, G[2]);
  if (!P.snow)
    [[-21, "#7c3aed"], [-16, "#6d28d9"], [15, "#7c3aed"], [21, "#6d28d9"]].forEach(([dx, col], i) => {
      const y = ground - 50 + (i % 2) * 2;
      [[0, 0], [2, 0], [4, 0], [1, 2], [3, 2], [2, 4]].forEach(([a, b]) => rect(g, x + dx + a - 2, y + b, 2, 2, col));
      px(g, x + dx - 1, y, "#c4b5fd");
      px(g, x + dx + 1, y + 2, "#c4b5fd");
    });
  // placa pendurada com a cenoura
  rect(g, x - 7, ground - 43, 1, 3, "#1f2329");
  rect(g, x + 7, ground - 43, 1, 3, "#1f2329");
  rect(g, x - 11, ground - 41, 23, 11, WOOD[0]);
  rect(g, x - 10, ground - 40, 21, 9, WOOD[3]);
  rect(g, x - 10, ground - 40, 21, 1, WOOD[4]);
  rect(g, x - 10, ground - 36, 21, 1, WOOD[2]);
  for (let k = 0; k < 9; k++) {
    const h = k < 4 ? 4 : k < 6 ? 3 : k < 8 ? 2 : 1;
    rect(g, x - 3 + k, ground - 36 - Math.floor(h / 2), 1, h, k % 3 === 1 ? "#c2410c" : "#f97316");
  }
  [[-4, -36], [-5, -37], [-6, -38], [-5, -35], [-6, -34], [-6, -36], [-7, -36]].forEach(([dx, dy]) => px(g, x + dx, ground + dy, "#15803d"));
  // dois canteiros de madeira com pedrinhas na frente
  [[x - 58, x - 10], [x + 10, x + 58]].forEach(([a, b]) => {
    rect(g, a - 1, ground - 7, b - a + 2, 7, WOOD[0]);
    rect(g, a, ground - 6, b - a, 3, "#4a2c17");
    for (let X = a + 1; X < b - 1; X++) if (r() < 0.3) px(g, X, ground - 6 + Math.floor(r() * 2), r() < 0.5 ? "#7a4f2a" : "#2f1a0c");
    rect(g, a, ground - 4, b - a, 1, WOOD[4]);
    rect(g, a, ground - 3, b - a, 2, WOOD[3]);
    for (let X = a + 12; X < b - 4; X += 12) rect(g, X, ground - 4, 1, 3, WOOD[1]);
    [a - 1, b - 1].forEach((X) => rect(g, X, ground - 8, 2, 8, WOOD[2]));
  });
  // regador, caixote de legumes e saco de sementes
  const wx = x0 - 20;
  rect(g, wx, ground - 8, 9, 8, "#475569");
  rect(g, wx + 1, ground - 7, 7, 6, "#7c8b99");
  rect(g, wx + 1, ground - 7, 2, 6, "#b6c2cd");
  for (let k = 0; k < 5; k++) px(g, wx - 1 - k, ground - 4 - k, "#7c8b99");
  rect(g, wx - 7, ground - 10, 3, 2, "#b6c2cd");
  rect(g, wx + 2, ground - 11, 5, 1, "#475569");
  px(g, wx + 1, ground - 10, "#475569");
  px(g, wx + 7, ground - 10, "#475569");
  const bx = x1 + 9;
  [["#ef4444", 2], ["#f97316", 6], ["#facc15", 10], ["#ef4444", 13]].forEach(([col, dx], i) => {
    disc(g, bx + dx, ground - 10, 2, col);
    px(g, bx + dx, ground - 13, "#15803d");
    if (i % 2) px(g, bx + dx - 1, ground - 11, "#fff3c4");
  });
  rect(g, bx, ground - 10, 16, 10, WOOD[0]);
  [0, 3, 6].forEach((k) => rect(g, bx + 1, ground - 9 + k, 14, 2, WOOD[k === 0 ? 4 : 3]));
  disc(g, bx + 23, ground - 5, 5, "#a8825a");
  rect(g, bx + 19, ground - 8, 8, 8, "#c4a072");
  rect(g, bx + 20, ground - 11, 6, 3, "#c4a072");
  rect(g, bx + 20, ground - 9, 6, 1, "#7c5a34");
  rect(g, bx + 21, ground - 6, 4, 3, "#4d9a3f");
}
