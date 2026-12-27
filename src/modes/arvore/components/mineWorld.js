/* =========================================================
   MINA POR DENTRO (vista de cima)
   Caverna natural (paredes de rochas de vários tamanhos e cores,
   chão de terra batida com lajes) que as pessoas arrumaram: arco de
   pedra cortada, escoras, trilhos, carrinho e lampiões.
========================================================= */
import { barrel, beam, lamp, post, wall } from "./entrances.js";
import { STONE, WOOD } from "./mineEntrance.js";
import { disc, px, rect, rng } from "./pixelWorld.js";
import { oreRock, rock } from "./rocks.js";
import { FT } from "./trees.js";
import { hash } from "./villageTree.js";

const dark = (C, k) => C.map((h) => {
  const n = parseInt(h.slice(1), 16);
  const f = (v, t) => Math.round(v * k + t * (1 - k) * 0.35);
  return `#${((1 << 24) | (f((n >> 16) & 255, 60) << 16) | (f((n >> 8) & 255, 44) << 8) | f(n & 255, 70)).toString(16).slice(1)}`;
});
// ruído suave de 0 a 1
const noise = (x, y, s, seed) => {
  const X = Math.floor(x / s);
  const Y = Math.floor(y / s);
  const u = x / s - X;
  const v = y / s - Y;
  const a = u * u * (3 - 2 * u);
  const b = v * v * (3 - 2 * v);
  const h = (i, j) => hash(X + i, Y + j, seed);
  return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b;
};

/** Loja da Rubi: escavada no canto de baixo, à esquerda, colada nas duas paredes da sala `Z` (que muda com o nível).
    (x, y) = os pés dela, atrás do balcão; `side` = a ponta aberta do balcão, à direita, onde se compra. */
export const mineShop = (Z) => ({ c0: Z.c0, c1: Z.c0 + 2, r0: Z.r1 - 2, r1: Z.r1, x: (Z.c0 + 3) * FT - 38, y: (Z.r1 + 1) * FT - 12, side: (Z.c0 + 3) * FT });

function paintShop(g, Z) {
  const MINE_SHOP = mineShop(Z);
  const x0 = MINE_SHOP.c0 * FT;
  const x1 = (MINE_SHOP.c1 + 1) * FT;
  const y0 = MINE_SHOP.r0 * FT;
  const y1 = (MINE_SHOP.r1 + 1) * FT;
  const X = MINE_SHOP.x;
  const dot = (x, y, c) => px(g, x, y, c);
  rect(g, x0 - 6, y1 - 2, x1 - x0 + 4, 7, "rgba(10, 8, 12, 0.45)");
  // o bloco de rocha: do fundo para a frente
  const r = rng(515);
  rect(g, x0 - 8, y0 + 8, x1 - x0 + 4, y1 - y0 - 12, "#2a2730");
  [[y0 + 24, 0.62], [y0 + 42, 0.74], [y0 + 60, 0.86], [y0 + 78, 0.95], [y1 + 1, 1]].forEach(([by, k], row) => {
    for (let x = x0 - 6; x < x1 - 4; x += 17 + r() * 5) {
      const w = 24 + r() * 8;
      rock(dot, Math.round(Math.min(x1 - w / 2, x)), by, Math.round(w), Math.round(24 + r() * 5), 900 + row * 9 + x, dark(STONE[[0, 1, 0, 2][Math.floor(r() * 4)]], k), { moss: row < 2 && r() < 0.4 ? 0.6 : 0, out: "#17131a" });
    }
  });
  // vão da janela: fundo de tábuas, prateleira com minérios
  const wy = y1 - 50; // topo do balcão = wy + 30
  const top = wy - 6; // o vão é alto e largo para caber o capacete de chifres
  rect(g, X - 31, top - 4, 63, 43, "#17100c");
  for (let i = -27; i <= 27; i++) rect(g, X + i, top, 1, 36, (i + 28) % 7 === 0 ? "#24160d" : (i + 21) % 14 < 7 ? "#4a2f1a" : "#523520");
  rect(g, X - 27, top, 55, 3, "#1d120b");
  [-1, 1].forEach((s) => {
    const a = s < 0 ? X - 27 : X + 17;
    [9, 20].forEach((dy, j) => {
      rect(g, a, wy + dy, 11, 2, WOOD[3]);
      rect(g, a, wy + dy + 2, 11, 1, "#1d120b");
      [["#f0b91f", "#fffbd6"], ["#9b52ec", "#f8edff"], ["#ec7434", "#ffd9b8"], ["#aebdcc", "#ffffff"]].slice(j * 2, j * 2 + 2).forEach(([c, hi], k) => {
        const q = a + 1 + ((k + (s > 0 ? 1 : 0)) % 2) * 5;
        rect(g, q, wy + dy - 4, 4, 4, c);
        px(g, q + 1, wy + dy - 5, c);
        px(g, q + 1, wy + dy - 3, hi);
      });
    });
  });
  // moldura grossa e cortininha
  [X - 33, X + 28].forEach((a) => post(g, a, wy + 31, 6, 44));
  beam(g, X - 37, top - 8, 75, 7);
  for (let i = -27; i <= 27; i++) {
    const c = Math.floor((i + 27) / 6) % 2;
    rect(g, X + i, top - 1, 1, 4 + ((i + 27) % 6 === 0 || (i + 27) % 6 === 5 ? 0 : 1), c ? "#f3e3c2" : "#8f4be0");
    px(g, X + i, top - 1, c ? "#cdb78f" : "#5f28a8");
  }
  // balcão de tábuas com pés de pedra
  rect(g, X - 36, wy + 30, 73, 5, WOOD[4]);
  rect(g, X - 36, wy + 30, 73, 1, "#e2bb80");
  rect(g, X - 36, wy + 34, 73, 1, WOOD[0]);
  for (let i = -32; i <= 32; i++) rect(g, X + i, wy + 35, 1, 13, (i + 36) % 9 === 0 ? WOOD[0] : (i + 36) % 18 < 9 ? WOOD[2] : WOOD[1]);
  rect(g, X - 32, wy + 47, 65, 1, WOOD[0]);
  // picareta de ametista na placa
  rect(g, X - 13, top - 25, 27, 16, WOOD[0]);
  rect(g, X - 12, top - 24, 25, 14, WOOD[3]);
  rect(g, X - 12, top - 24, 25, 1, WOOD[4]);
  for (let k = 0; k < 9; k++) rect(g, X - 5 + k, top - 13 - k, 2, 2, "#4b2e14");
  [[-4, -21], [-2, -22], [0, -22], [2, -21], [4, -19], [5, -17], [6, -15]].forEach(([a, b], i) => rect(g, X + a, top + b, 3, 2, i % 3 ? "#9b52ec" : "#d8b4fe"));
  lamp(g, X - 38, wy + 2);
  lamp(g, X + 37, wy + 2);
}

/** `box` = pedaço do mapa que aparece no nível (o resto nem é desenhado). */
export function paintMine(g, W, H, IN, gate, torches, box) {
  const img = g.createImageData(W, H);
  const buf = new Uint32Array(img.data.buffer);
  const inks = new Map();
  const BX = box.x + box.w;
  const BY = box.y + box.h;
  const dot = (x, y, hex) => {
    if (x < box.x || y < box.y || x >= BX || y >= BY) return;
    let v = inks.get(hex);
    if (v === undefined) {
      const n = parseInt(hex.slice(1), 16);
      inks.set(hex, (v = ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | ((n >> 16) & 255)) >>> 0));
    }
    buf[y * W + x] = v;
  };
  const r = rng(808);
  const X0 = IN.c0 * FT;
  const X1 = (IN.c1 + 1) * FT;
  const Y0 = IN.r0 * FT;
  const Y1 = (IN.r1 + 1) * FT;
  const GX0 = gate[0] * FT;
  const GX1 = (gate[1] + 1) * FT;
  const open = (x, y) => (x >= X0 && x < X1 && y >= Y0 && y < Y1) || (y >= Y1 && x >= GX0 && x < GX1);

  /* ---------- chão ---------- */
  const DIRT = ["#362c28", "#443832", "#53453b", "#625246", "#746253", "#88745f"];
  const SLAB = [["#3f4148", "#50535b", "#62666f", "#777b84"], ["#4a433d", "#5d544b", "#70665a", "#867a6b"], ["#3d4650", "#4e5964", "#606d79", "#75838f"]];
  const cells = new Map();
  const cell = (i, j) => {
    const key = i * 1000 + j;
    if (!cells.has(key)) cells.set(key, [(i + 0.5 + (hash(i, j, 41) - 0.5) * 0.8) * 19, (j + 0.5 + (hash(i, j, 42) - 0.5) * 0.8) * 15, hash(i, j, 43)]);
    return cells.get(key);
  };
  const near = (x, y) => {
    const I = Math.floor(x / 19);
    const J = Math.floor(y / 15);
    let a = 1e9;
    let b = 1e9;
    let id = null;
    for (let i = I - 1; i <= I + 1; i++)
      for (let j = J - 1; j <= J + 1; j++) {
        const q = cell(i, j);
        const d = Math.hypot(x - q[0], (y - q[1]) * 1.2);
        if (d < a) [b, a, id] = [a, d, q];
        else if (d < b) b = d;
      }
    return [b - a, id];
  };
  for (let y = box.y; y < BY; y++)
    for (let x = box.x; x < BX; x++) {
      if (!open(x, y)) {
        dot(x, y, "#141014");
        continue;
      }
      const big = noise(x, y, 74, 51);
      const s = hash(x, y, 52);
      // perto da parede o chão fica mais escuro
      const wallD = y >= Y1 ? Math.min(x - GX0, GX1 - x) : Math.min(x - X0, X1 - x, y - Y0, Y1 - y);
      const shadeK = wallD < 9 ? 2 : wallD < 18 + noise(x, y, 9, 53) * 14 ? 1 : 0;
      let k = 2.1 + (big - 0.5) * 1.7 + (noise(x, y, 11, 54) - 0.5) * 1.6 - shadeK;
      if (s < 0.08) k -= 1;
      else if (s > 0.94) k += 1;
      let col = DIRT[Math.max(0, Math.min(5, Math.round(k)))];
      // lajes de pedra aparecendo em manchas
      if (big > 0.54) {
        const [gap, q] = near(x, y);
        if (q[2] < 0.35 + (big - 0.54) * 3 && gap > 2.2) {
          const S = SLAB[Math.floor(q[2] * 97) % 3];
          const [up] = near(x - 1, y - 2);
          const [dn] = near(x + 1, y + 2);
          let t = 2 + (s < 0.1 ? -1 : s > 0.93 ? 1 : 0) - shadeK;
          if (up <= 2.2) t = 3 - shadeK;
          if (dn <= 2.2) t = 0;
          col = S[Math.max(0, Math.min(3, t))];
        } else if (q[2] < 0.35 + (big - 0.54) * 3 && gap > 0) col = DIRT[0];
      }
      dot(x, y, col);
    }

  /* ---------- paredes: rochas de vários tamanhos ---------- */
  const list = [];
  const add = (x, by, w, h, k) => x + w > box.x && x - w < BX && by > box.y && by - h < BY && list.push([Math.round(x), Math.round(by), Math.round(w), Math.round(h), k]);
  // fundo escuro, longe da luz
  for (let i = 0; i < 1300; i++) {
    const x = r() * W;
    const y = r() * H;
    const d = Math.max(X0 - x, x - X1, Y0 - y, y - Y1);
    const w = 20 + r() ** 2 * 44;
    const gx = Math.max(GX0 - x, x - GX1);
    if (d < w * 0.5 || (y > Y1 && gx < w * 0.6)) continue;
    add(x, y, w, w * (0.6 + r() * 0.35), Math.max(0.3, 0.62 - d / 170));
  }
  // beirada: contorna a sala sem deixar buraco
  const rim = (len, at) => {
    for (let s = 0; s < len; ) {
      const w = 16 + r() ** 1.5 * 30;
      at(s + w / 2, w);
      s += w * (0.5 + r() * 0.25);
    }
  };
  rim(X1 - X0 + 40, (s, w) => { const h = w * (0.75 + r() * 0.4); add(X0 - 20 + s, Y0 + 2 + r() * 5, w, h, 0.86); add(X0 - 20 + s + 9, Y0 - h * 0.7, w * 1.1, h, 0.66); });
  rim(Y1 - Y0 + 20, (s, w) => { add(X0 - w * 0.34, Y0 + s, w, w * 0.85, 0.82); add(X0 - w * 1.05, Y0 + s + 8, w * 1.1, w * 0.9, 0.6); });
  rim(Y1 - Y0 + 20, (s, w) => { add(X1 + w * 0.34, Y0 + s, w, w * 0.85, 0.82); add(X1 + w * 1.05, Y0 + s + 8, w * 1.1, w * 0.9, 0.6); });
  [[X0 - 20, GX0 - 6], [GX1 + 6, X1 + 20]].forEach(([a, b]) => rim(b - a, (s, w) => { const h = w * 0.8; const x = Math.min(b - w * 0.45, a + s); add(x, Y1 + h * 0.85, w, h, 0.8); add(x + 6 > b - w * 0.6 ? x : x + 6, Y1 + h * 1.6, w, h, 0.58); }));
  [GX0, GX1].forEach((x, i) => rim(H - Y1, (s, w) => add(x + (i ? 1 : -1) * w * 0.42, Y1 + s + 14, w, w * 0.85, 0.7)));
  list.sort((a, b) => a[1] - b[1]);
  list.forEach(([x, by, w, h, k], i) => {
    const pal = STONE[[0, 0, 1, 2, 2, 3][Math.floor(hash(i, 1, 61) * 6)]];
    rock(dot, x, by, w, h, i + 7, dark(pal, k), { moss: k > 0.75 && hash(i, 2, 61) < 0.22 ? 0.6 : 0, out: "#17131a" });
  });
  g.putImageData(img, 0, 0);
  // minério preso na parede, só de enfeite
  const tiny = document.createElement("canvas");
  tiny.width = tiny.height = 32;
  const tg = tiny.getContext("2d");
  const rimRocks = list.filter((q) => q[4] > 0.78 && q[2] > 25);
  rimRocks.forEach(([x, by], i) => {
    if (hash(i, 3, 62) > 0.26) return;
    const T = [["#12161f", "#45506a"], ["#c08d74", "#ffffff"], ["#ec7434", "#ffd9b8"], ["#f0b91f", "#fffbd6"], ["#9b52ec", "#f8edff"]][Math.floor(hash(i, 4, 62) * 5)];
    for (let k = 0; k < 5; k++) {
      const a = x - 7 + Math.floor(hash(i, k, 63) * 13);
      const b = by - 14 + Math.floor(hash(i, k, 64) * 9);
      rect(g, a - 1, b - 1, 4, 4, "#1d1a20");
      rect(g, a, b, 2, 2, T[0]);
      px(g, a, b, T[1]);
    }
  });

  /* ---------- pedrinhas, poças e cogumelos ---------- */
  const gd = (x, y, c) => px(g, x, y, c);
  const free = (x) => x < GX0 - 6 || x > GX1 + 6;
  for (let i = 0; i < 90; i++) {
    const x = X0 + 14 + r() * (X1 - X0 - 28);
    const y = Y0 + 16 + r() * (Y1 - Y0 - 24);
    if (!free(x)) continue;
    const w = 5 + Math.floor(r() * 6);
    rect(g, x - w / 2, y, w + 1, 1, "rgba(15, 10, 12, 0.45)");
    rock(gd, Math.round(x), Math.round(y), w, Math.max(4, w * 0.75), i + 300, STONE[i % 4]);
  }
  for (let i = 0; i < 9; i++) {
    const x = Math.round(X0 + 40 + r() * (X1 - X0 - 80));
    const y = Math.round(Y0 + 40 + r() * (Y1 - Y0 - 80));
    if (!free(x - 16) || !free(x + 16)) continue;
    const R = 9 + Math.floor(r() * 7);
    for (let j = -R; j <= R; j++)
      for (let k = -R * 2; k <= R * 2; k++) {
        const a = Math.atan2(j, k);
        const d = Math.hypot(k / 1.7, j * 1.2) / (R * (0.8 + 0.12 * Math.sin(a * 3 + i) + 0.06 * Math.sin(a * 7)));
        if (d < 1) px(g, x + k, y + j, d > 0.86 ? (j < 0 ? "#231d22" : "#8d7a66") : d > 0.68 ? "#2d4a63" : (j * 3 + k + 90) % 17 < 3 && d < 0.5 ? "#9fd3e8" : "#3d6b88");
      }
  }
  const shroom = (x, y, big, C) => {
    const w = big ? 5 : 3;
    rect(g, x - 1, y - w - 1, 3, w + 1, "#d9cdb8");
    rect(g, x - 1, y - w - 1, 1, w + 1, "#fff8e8");
    for (let j = 0; j < w; j++) { const q = Math.round(w * Math.sqrt(1 - ((w - 1 - j) / w) ** 2)); rect(g, x - q, y - w * 2 + j, q * 2 + 1, 1, j === w - 1 ? C[0] : C[1]); px(g, x - q + 1, y - w * 2 + j, C[2]); }
    px(g, x + 1, y - w * 2 + 1, C[3]);
    px(g, x - 2, y - w - 2, C[3]);
  };
  const CAPS = [["#7a1a22", "#c93238", "#f07a6e", "#fff4e6"], ["#5e3a1c", "#a06a34", "#d29b5c", "#f0d3a2"], ["#14506e", "#2aa7d6", "#8be6ff", "#f0fdff"], ["#4a1f73", "#8f4be0", "#cf9dff", "#f8edff"]];
  for (let i = 0; i < 46; i++) {
    const side = Math.floor(r() * 3);
    const x = Math.round(side === 0 ? X0 + 5 + r() * 14 : side === 1 ? X1 - 5 - r() * 14 : X0 + 20 + r() * (X1 - X0 - 40));
    const y = Math.round(side === 2 ? (r() < 0.5 ? Y0 + 16 : Y1 - 3) : Y0 + 24 + r() * (Y1 - Y0 - 30));
    if (!free(x)) continue;
    const C = CAPS[Math.floor(r() * 4)];
    shroom(x, y, true, C);
    if (r() < 0.6) shroom(x + 7, y + 2, false, C);
  }

  paintShop(g, IN);

  /* ---------- trilhos e carrinho ---------- */
  const mid = GX0 + FT;
  for (let y = Y0 + 34; y < H; y += 9) {
    for (let k = 0; k < 6; k++) px(g, mid - 26 + hash(k, y, 71) * 52, y + 5 + (k % 3), STONE[k % 4][k % 2 ? 1 : 3]);
    rect(g, mid - 23, y, 47, 5, WOOD[0]);
    rect(g, mid - 22, y, 45, 3, WOOD[(y / 9) % 3 < 1 ? 2 : 1]);
    rect(g, mid - 22, y, 45, 1, WOOD[3]);
  }
  [mid - 16, mid + 13].forEach((x) => {
    rect(g, x, Y0 + 32, 4, H, "#2b3038");
    rect(g, x, Y0 + 32, 3, H, "#8b95a5");
    rect(g, x, Y0 + 32, 1, H, "#dbe3ee");
  });
  // batente no fim do trilho
  [mid - 18, mid + 12].forEach((x) => post(g, x, Y0 + 36, 6, 16));
  beam(g, mid - 24, Y0 + 20, 48, 7);
  // carrinho com minérios
  const cy = Math.max(12, IN.r0 + 2) * FT;
  rect(g, mid - 20, cy + 26, 41, 4, "rgba(10, 8, 12, 0.5)");
  ["pedra", "ouro", "cobre", "ametista"].forEach((id, i) => {
    tg.clearRect(0, 0, 32, 32);
    oreRock((x, y, c) => px(tg, x, y, c), id, i % 3);
    g.drawImage(tiny, 0, 0, 32, 29, mid - 21 + i * 8, cy - 10 + (i % 2) * 2, 19, 17);
  });
  for (let j = 0; j < 22; j++) {
    const half = 21 - (j >> 2);
    for (let i = -half; i <= half; i++) px(g, mid + i, cy + 5 + j, Math.abs(i) === half || j === 21 ? "#1a1d24" : j < 3 ? (j === 0 ? "#cdd6e2" : "#8b95a5") : (i + 40) % 13 === 0 ? "#2f3540" : i < -half * 0.4 ? "#6d7889" : i > half * 0.5 ? "#434b59" : "#566071");
  }
  [-15, 0, 15].forEach((d) => { px(g, mid + d, cy + 10, "#cdd6e2"); px(g, mid + d, cy + 22, "#cdd6e2"); });
  [mid - 13, mid + 13].forEach((x) => { disc(g, x, cy + 28, 4, "#1a1d24"); disc(g, x, cy + 28, 2, "#8b95a5"); px(g, x, cy + 28, "#1a1d24"); });

  /* ---------- escoras no fundo e saída de pedra ---------- */
  for (let x = X0 + 3 * FT; x < X1 - FT; x += 6 * FT) {
    if (Math.abs(x + 26 - mid) < 48) continue;
    post(g, x, Y0 + 6, 7, 36);
    post(g, x + 46, Y0 + 6, 7, 36);
    beam(g, x - 5, Y0 - 34, 63, 7);
    for (let k = 0; k < 9; k++) { rect(g, x + 7 + k, Y0 - 19 - k, 3, 2, WOOD[2]); rect(g, x + 43 - k, Y0 - 19 - k, 3, 2, WOOD[2]); }
  }
  barrel(g, X0 + 22, Y0 + 24);
  barrel(g, X0 + 34, Y0 + 27);
  [GX0 - 14, GX1 + 1].forEach((x) => wall(g, x, x + 13, Y1 + 34, () => 40, rng(x)));
  for (let y = Y1 + 8; y < H; y += 8) {
    rect(g, mid - 26, y, 53, 4, WOOD[0]);
    rect(g, mid - 26, y, 53, 3, WOOD[3]);
    rect(g, mid - 26, y, 53, 1, "#e2bb80");
  }
  [mid - 29, mid + 25].forEach((x) => { rect(g, x, Y1 + 2, 5, H, WOOD[2]); rect(g, x, Y1 + 2, 1, H, WOOD[4]); rect(g, x + 4, Y1 + 2, 1, H, WOOD[0]); });
  // suportes de ferro das tochas
  torches.forEach((t) => {
    rect(g, t.x - 2, t.y, 5, 11, WOOD[0]);
    rect(g, t.x - 1, t.y, 3, 10, WOOD[3]);
    rect(g, t.x - 5, t.y - 1, 11, 3, "#1f2329");
    rect(g, t.x - 5, t.y - 1, 11, 1, "#8b95a5");
    rect(g, t.x - 4, t.y + 6, 9, 2, "#374151");
  });
}
