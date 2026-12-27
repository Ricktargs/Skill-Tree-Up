/* =========================================================
   A VILA NA ÁRVORE GIGANTE (de perto)
   A mesma árvore que aparece no fundo do campo: tronco enorme,
   galhos segurando plataformas, casas, pontes de corda, escada em
   espiral, cipós, elevador de cesto e cabos com ganchos.
   O mapa (alturas, caminhos) está em villageLayout.js.
========================================================= */
import { softCanvas } from "./artCache.js";
import { barrel, beam, boulder, greens, lamp, moss, post, roof, vine, wall } from "./entrances.js";
import { WOOD } from "./mineEntrance.js";
import { GROUND, PAL, disc, px, rect, rng } from "./pixelWorld.js";
import { cobbles, drawGround } from "./ground.js";
import { drawMageTower } from "./mageTower.js";
import { treeRow } from "./backForest.js";
import { drawIsle } from "./skyIsle.js";
import { BRIDGES, DECKS, FORGE_X, RIDES, SAG, TRUNK_X, VB, VILLAGE_W, VPAD, bridgeY, cableK, rideAt } from "./villageLayout.js";
import { treeTools } from "./villageTree.js";

const ISLE = [14, VILLAGE_W - 14];
const TILES = {
  red: ["#d9593a", "#b43a20", "#7c2415"],
  blue: ["#5b84d8", "#2f59b0", "#1f3a7a"],
  teal: ["#3fa892", "#1f7d6c", "#125047"],
  gold: ["#e0a23c", "#b9771d", "#7a4a12"],
  plum: ["#9c5cc4", "#75389c", "#4d2468"],
  slate: ["#7d8796", "#566071", "#373f4d"],
  straw: ["#ecc766", "#d09e35", "#96701f"]
};

/* ---------- construções ---------- */
function windowGlow(g, x, y, w, h, lights) {
  rect(g, x - 2, y - 2, w + 4, h + 4, WOOD[0]);
  rect(g, x, y, w, h, "#ffd873");
  rect(g, x, y, w, 2, "#fff2bd");
  rect(g, x + Math.floor(w / 2), y, 1, h, WOOD[1]);
  rect(g, x, y + Math.floor(h / 2), w, 1, WOOD[1]);
  rect(g, x - 3, y + h + 1, w + 6, 2, WOOD[3]);
  lights.push({ x, y, w, h, glow: 18 });
}
function flowerBox(g, x, y, w, P, r) {
  const G = greens(P);
  rect(g, x, y, w, 4, WOOD[1]);
  for (let k = 0; k < w; k += 2) px(g, x + k, y - 1 - (k % 4 ? 1 : 0), G[1]);
  if (!P.snow) for (let k = 1; k < w; k += 3) rect(g, x + k, y - 2 - Math.floor(r() * 2), 2, 2, ["#f472b6", "#facc15", "#f87171", "#ffffff"][Math.floor(r() * 4)]);
}
function door(g, x, y, col = WOOD[2]) {
  for (let j = 0; j < 31; j++) {
    const w = j < 9 ? Math.round(10 * Math.sqrt(1 - ((9 - j) / 9.5) ** 2)) : 10;
    rect(g, x - w - 1, y - 31 + j, w * 2 + 3, 1, WOOD[0]);
    if (j > 1) rect(g, x - w + 1, y - 31 + j, w * 2 - 1, 1, j % 9 === 4 ? "#4b5563" : col);
  }
  [-5, 0, 5].forEach((k) => rect(g, x + k, y - 27, 1, 27, WOOD[1]));
  rect(g, x + 5, y - 14, 2, 2, "#facc15");
}
/** Casa: base de pedra, parede de enxaimel (ou tábuas/pedra), telhado de telhas e chaminé. */
function house(g, cx, y, o, P, lights, r) {
  const w = o.w || 76;
  const h = o.h || 48;
  const x0 = cx - Math.floor(w / 2);
  const x1 = x0 + w;
  // chaminé atrás
  if (o.chimney) wall(g, cx + Math.round(w * 0.24), cx + Math.round(w * 0.24) + 10, y - h, () => 28, r);
  // parede
  if (o.stone) wall(g, x0, x1, y, () => h + 2, r);
  else {
    for (let X = x0; X < x1; X++) {
      const side = X > x0 + w * 0.72;
      if (o.planks) rect(g, X, y - h, 1, h, (X - x0) % 7 === 0 ? WOOD[0] : side ? WOOD[2] : (X - x0) % 7 < 3 ? WOOD[4] : WOOD[3]);
      else rect(g, X, y - h, 1, h, side ? "#cdb78f" : "#ecdcb6");
    }
    if (!o.planks) for (let k = 0; k < w; k++) px(g, x0 + r() * w, y - h + r() * h, "#d8c498");
    post(g, x0 - 2, y, 6, h);
    post(g, x1 - 4, y, 6, h);
    if (!o.planks) {
      [0.33, 0.67].forEach((k) => rect(g, x0 + Math.round(w * k) - 2, y - h, 3, h, WOOD[2]));
      for (let k = 0; k < 14; k++) {
        rect(g, x0 + 4 + k, y - h + 16 - k, 2, 2, WOOD[2]);
        rect(g, x1 - 6 - k, y - h + 16 - k, 2, 2, WOOD[1]);
      }
    }
    wall(g, x0 - 3, x1 + 2, y, (X) => 9 + Math.round(Math.sin(X * 0.4)), r);
  }
  beam(g, x0 - 4, y - h - 1, w + 8, 5);
  // sótão com janelinha redonda e telhado
  const rh = o.rh || Math.round(w * 0.42);
  roof(g, cx, y - h + 1, Math.round(w / 2) + 10, rh, P, r, TILES[o.roof || "red"]);
  const eave = Math.round(w / 2) + 10;
  const topAt = (X) => h - 1 + rh - Math.floor((Math.abs(X - cx) / eave) * rh);
  if (P.snow) moss(g, cx - eave + 3, cx + eave - 3, y, topAt, P, r);
  else {
    moss(g, cx - eave + 3, cx - Math.round(eave * 0.45), y, topAt, P, r);
    if (o.mossy) moss(g, cx + 6, cx + eave - 5, y, topAt, P, r);
  }
  if (rh > 26) {
    disc(g, cx, y - h - Math.round(rh * 0.36), 6, WOOD[0]);
    disc(g, cx, y - h - Math.round(rh * 0.36), 4, "#ffd873");
    rect(g, cx - 4, y - h - Math.round(rh * 0.36), 9, 1, WOOD[0]);
    rect(g, cx, y - h - Math.round(rh * 0.36) - 4, 1, 9, WOOD[0]);
    lights.push({ x: cx, y: y - h - Math.round(rh * 0.36), r: 3, glow: 14 });
  }
  if (o.flag) {
    rect(g, cx, y - h - rh - 16, 2, 18, WOOD[1]);
    for (let k = 0; k < 8; k++) rect(g, cx + 2, y - h - rh - 15 + k, 13 - Math.abs(k - 4) * 2, 1, TILES[o.roof][0]);
  }
  // porta e janelas
  const dx = o.door ?? cx;
  door(g, dx, y, o.doorCol);
  (o.windows || [cx - Math.round(w * 0.32) - 6, cx + Math.round(w * 0.32) - 6]).forEach((wx) => {
    windowGlow(g, wx, y - 32, 12, 12, lights);
    flowerBox(g, wx - 2, y - 17, 16, P, r);
  });
  if (o.lamp !== false) lamp(g, dx + 16, y - 30, lights);
}
// casinha de fada: um cogumelo com porta redonda, janelinha acesa e chaminé torta
function mushroomHouse(g, cx, y, cap, P, lights) {
  const [hi, mid, lo] = cap;
  // chaminé (atrás do chapéu)
  rect(g, cx + 9, y - 49, 5, 14, "#8b7355");
  rect(g, cx + 9, y - 49, 2, 14, "#b59a72");
  rect(g, cx + 8, y - 51, 7, 3, "#6b563e");
  // caule bojudo
  for (let j = 0; j < 25; j++) {
    const w = Math.round(12 + Math.sin((j / 24) * 1.5) * 4);
    rect(g, cx - w, y - 25 + j, w * 2 + 1, 1, "#6e5a41");
    for (let i = -w + 1; i < w; i++) px(g, cx + i, y - 25 + j, i > w * 0.45 ? "#cdb78f" : i < -w * 0.5 ? "#fff6e0" : (i * 7 + j * 3) % 23 === 0 ? "#dcc9a0" : "#f0e0bd");
  }
  // chapéu com pintas, sombra embaixo e contorno
  for (let j = 0; j < 23; j++) {
    const w = Math.round(25 * Math.sqrt(1 - ((22 - j) / 23) ** 2.2));
    const Y = y - 44 + j;
    rect(g, cx - w - 1, Y, w * 2 + 3, 1, lo);
    for (let i = -w; i <= w; i++) {
      const k = i / 25 + j / 30;
      px(g, cx + i, Y, j > 19 ? lo : k < -0.1 && j < 15 ? hi : k > 0.72 ? lo : mid);
    }
  }
  rect(g, cx - 21, y - 21, 43, 2, "#8a7350");
  for (let i = -20; i <= 20; i += 3) px(g, cx + i, y - 21, "#d9c59a");
  [[-14, -31, 3], [-3, -38, 3], [9, -33, 4], [18, -27, 2], [-6, -28, 2]].forEach(([dx, dy, R]) => {
    disc(g, cx + dx, y + dy, R, "#fff4e6");
    rect(g, cx + dx, y + dy + R - 1, R, 1, "#e6cfb4");
  });
  if (P.snow) for (let i = -18; i <= 18; i++) rect(g, cx + i, y - 45 + Math.round((Math.abs(i) / 18) ** 2 * 7), 1, 3 - (Math.abs(i) % 3 === 0 ? 1 : 0), "#ffffff");
  // porta redonda
  for (let j = 0; j < 17; j++) {
    const w = j < 6 ? Math.round(6 * Math.sqrt(1 - ((6 - j) / 6.5) ** 2)) : 6;
    rect(g, cx - 4 - w - 1, y - 17 + j, w * 2 + 3, 1, WOOD[0]);
    if (j) rect(g, cx - 4 - w + 1, y - 17 + j, w * 2 - 1, 1, WOOD[3]);
  }
  rect(g, cx - 4, y - 16, 1, 16, WOOD[1]);
  px(g, cx - 1, y - 7, "#facc15");
  // janelinha
  disc(g, cx + 8, y - 11, 4, WOOD[0]);
  disc(g, cx + 8, y - 11, 3, "#ffd873");
  rect(g, cx + 5, y - 11, 7, 1, WOOD[1]);
  rect(g, cx + 8, y - 14, 1, 7, WOOD[1]);
  lights.push({ x: cx + 8, y: y - 11, r: 2, glow: 16 });
  // florzinhas e um lampião pequeno
  [[-20, hi], [-17, "#fde047"], [16, "#ffffff"], [19, hi]].forEach(([dx, col], i) => {
    rect(g, cx + dx, y - 4 - (i % 2), 1, 5, greens(P)[0]);
    if (!P.snow) { rect(g, cx + dx - 1, y - 5 - (i % 2), 3, 1, col); px(g, cx + dx, y - 6 - (i % 2), col); }
  });
  lamp(g, cx - 14, y - 17, lights);
}
// torre estreita e alta
function tower(g, cx, y, o, P, lights, r) {
  const w = 44;
  wall(g, cx - w / 2, cx + w / 2, y, () => 34, r);
  for (let X = cx - w / 2 + 2; X < cx + w / 2 - 1; X++) rect(g, X, y - 78, 1, 45, X > cx + 10 ? "#cdb78f" : "#ecdcb6");
  beam(g, cx - w / 2 - 3, y - 37, w + 6, 5);
  post(g, cx - w / 2, y - 34, 5, 44);
  post(g, cx + w / 2 - 4, y - 34, 5, 44);
  windowGlow(g, cx - 6, y - 66, 12, 16, lights);
  beam(g, cx - w / 2 - 4, y - 81, w + 8, 5);
  roof(g, cx, y - 78, 34, 46, P, r, TILES[o.roof]);
  const topAt = (X) => 78 + 46 - Math.floor((Math.abs(X - cx) / 34) * 46);
  moss(g, cx - 30, P.snow ? cx + 30 : cx - 14, y, topAt, P, r);
  rect(g, cx, y - 140, 2, 18, WOOD[1]);
  for (let k = 0; k < 8; k++) rect(g, cx + 2, y - 139 + k, 13 - Math.abs(k - 4) * 2, 1, TILES[o.roof][0]);
  door(g, cx, y);
  lamp(g, cx + 17, y - 26, lights);
}
function sign(g, x, y, w, paint) {
  rect(g, x - w / 2 - 1, y - 1, w + 2, 15, WOOD[0]);
  rect(g, x - w / 2, y, w, 13, WOOD[3]);
  rect(g, x - w / 2, y, w, 1, WOOD[4]);
  paint(x, y + 6);
}

/* ---------- plataformas, pontes e caminhos ---------- */
function drawDeck(g, D, P, lights, r, gaps) {
  const { x0, x1, y } = D;
  // vigas embaixo, tábuas em cima
  for (let x = x0 + 14; x < x1 - 10; x += 34) {
    rect(g, x, y + 9, 5, 6, WOOD[1]);
    rect(g, x, y + 14, 5, 1, WOOD[0]);
  }
  rect(g, x0, y, x1 - x0, 3, WOOD[4]);
  rect(g, x0, y, x1 - x0, 1, "#e2bb80");
  rect(g, x0, y + 3, x1 - x0, 5, WOOD[2]);
  rect(g, x0, y + 8, x1 - x0, 2, WOOD[0]);
  for (let x = x0 + 9; x < x1; x += 10) rect(g, x, y + 1, 1, 7, WOOD[1]);
  [x0, x1 - 2].forEach((x) => rect(g, x, y, 2, 10, WOOD[1]));
  // folhas e lanternas penduradas
  for (let x = x0 + 10; x < x1 - 8; x += 22 + Math.floor(r() * 26)) vine(g, x, y + 9, 6 + Math.floor(r() * 16), P, x);
  for (let x = x0 + 44; x < x1 - 20; x += 120) lamp(g, x, y + 14, lights);
  // corrimão atrás (com aberturas onde tem caminho)
  const open = (x) => gaps.some(([a, b]) => x > a && x < b);
  for (let x = x0 + 2; x < x1 - 2; x += 1) {
    if (open(x)) continue;
    px(g, x, y - 15, "#d8b884");
    px(g, x, y - 14, WOOD[1]);
    px(g, x, y - 8, "#b08a58");
    if ((x - x0) % 18 === 2) {
      rect(g, x, y - 18, 3, 18, WOOD[2]);
      rect(g, x, y - 18, 1, 18, WOOD[4]);
      rect(g, x - 1, y - 19, 5, 2, WOOD[4]);
    }
  }
}
function drawBridge(g, B) {
  for (let x = B.x0; x < B.x1; x++) {
    const y = Math.round(bridgeY(B, x));
    px(g, x, y - 16, "#d8b884");
    px(g, x, y - 15, "#8f7350");
    if ((x - B.x0) % 12 === 6) rect(g, x, y - 15, 1, 15, "#b08a58");
    if ((x - B.x0) % 6 !== 5) {
      rect(g, x, y, 1, 4, Math.floor((x - B.x0) / 6) % 2 ? WOOD[3] : WOOD[4]);
      px(g, x, y + 4, WOOD[0]);
    } else rect(g, x, y + 1, 1, 2, WOOD[0]);
  }
  [B.x0, B.x1 - 4].forEach((x, i) => post(g, x, (i ? B.y1 : B.y0) + 2, 5, 24));
}
function drawStairs(g, [[ax, ay], [bx, by]], lights) {
  const n = Math.round((ay - by) / 8);
  const at = (i) => [ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n];
  // viga e sombra embaixo dos degraus
  for (let x = ax; x <= bx; x++) {
    const y = Math.round(ay + ((by - ay) * (x - ax)) / (bx - ax));
    rect(g, x, y + 4, 1, Math.max(0, Math.min(7, ay - y - 4)), WOOD[1]);
    if (y + 12 < ay) rect(g, x, y + 10, 1, 2, "#24140a");
    rect(g, x, y + 4, 1, 1, WOOD[3]);
  }
  for (let i = 0; i <= n; i++) {
    const [x, y] = at(i);
    rect(g, x - 9, y, 19, 3, WOOD[3]);
    rect(g, x - 9, y, 19, 1, "#e2bb80");
    rect(g, x - 9, y + 3, 19, 1, WOOD[0]);
    if (i % 3 === 0) {
      rect(g, x, y - 19, 2, 19, WOOD[2]);
      rect(g, x, y - 19, 1, 19, WOOD[4]);
    }
    if (i % 6 === 3) lamp(g, x + 1, y - 27, lights);
  }
  for (let x = ax; x <= bx; x++) {
    const y = Math.round(ay + ((by - ay) * (x - ax)) / (bx - ax));
    rect(g, x, y - 20, 1, 2, "#d8b884");
    px(g, x, y - 10, "#a9824f");
  }
}
function drawRope(g, [[x, y0], [, y1]]) {
  rect(g, x - 9, y1 - 14, 2, y0 - y1 + 12, "#c9a26b");
  rect(g, x + 8, y1 - 14, 2, y0 - y1 + 12, "#a8814e");
  for (let y = y1 - 6; y < y0 - 2; y += 7) {
    rect(g, x - 10, y, 21, 2, WOOD[4]);
    rect(g, x - 10, y + 2, 21, 1, WOOD[0]);
  }
  post(g, x - 12, y1 + 2, 5, 22);
  post(g, x + 8, y1 + 2, 5, 22);
}
function drawVineClimb(g, [[x, y0], [, y1]], P) {
  // trança de cipós grossos, com nós para agarrar
  const G = greens(P);
  for (let y = y1 - 8; y < y0; y++) {
    [0, 2.1, 4.2].forEach((ph, i) => {
      const vx = x + Math.round(Math.sin(y * 0.11 + ph) * 5);
      rect(g, vx - 1, y, 3, 1, ["#5b4a22", "#4a6a2c", "#6b5a2a"][i]);
      px(g, vx - 1, y, ["#7d6833", "#6b8f3f", "#8a763c"][i]);
    });
    if (y % 11 === 0) rect(g, x - 7, y, 15, 2, "#7d6833");
  }
  for (let y = y1, i = 0; y < y0; y += 9, i++) {
    const s = i % 2 ? 1 : -1;
    disc(g, x + s * 8, y, 3, G[0]);
    disc(g, x + s * 9, y - 1, 2, G[1]);
    px(g, x + s * 9, y - 2, G[2]);
  }
  beam(g, x - 13, y1 - 12, 27, 5);
  post(g, x - 13, y1 + 2, 4, 14);
  post(g, x + 10, y1 + 2, 4, 14);
}
const CABLE_H = 62; // altura do cabo acima dos pés de quem vai pendurado
function pylon(g, x, y, d) {
  post(g, x, y, 7, 78);
  beam(g, d > 0 ? x : x - 18, y - CABLE_H - 13, 26, 5);
  disc(g, x + 3 + d * 14, y - CABLE_H - 3, 5, "#374151");
  disc(g, x + 3 + d * 14, y - CABLE_H - 3, 3, "#9ca3af");
  disc(g, x + 3 + d * 14, y - CABLE_H - 3, 1, "#1f2937");
}
/** Cabos parados (por trás de tudo que anda). */
function drawCable(g, R) {
  const a = R.pts[R.cable[0]];
  const b = R.pts[R.cable[1]];
  if (R.kind === "lift") {
    const top = b[1] - 96;
    post(g, a[0] - 34, GROUND, 6, GROUND - top);
    beam(g, a[0] - 38, top, 84, 6);
    [a[0] - 6, a[0] + 6].forEach((x) => rect(g, x, top + 6, 1, 4, "#1f2937"));
    disc(g, a[0], top + 10, 5, "#374151");
    disc(g, a[0], top + 10, 3, "#9ca3af");
    for (let k = 0; k < 16; k++) rect(g, a[0] - 28 + k, top + 22 - k, 2, 2, WOOD[2]);
    return;
  }
  const n = Math.abs(b[0] - a[0]);
  let last = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = Math.round(a[0] + (b[0] - a[0]) * t);
    const y = Math.round(a[1] + (b[1] - a[1]) * t + Math.sin(t * Math.PI) * SAG) - CABLE_H;
    const from = last === null ? y : Math.min(last, y);
    rect(g, x, from, 1, Math.abs((last ?? y) - y) + 2, "#1f2937");
    px(g, x, from, "#6b7280");
    last = y;
  }
  // até as roldanas dos postes
  const right = b[0] > a[0] ? 1 : -1;
  [[a, -right], [b, right]].forEach(([p, d]) => {
    rect(g, d > 0 ? p[0] : p[0] - 24, p[1] - CABLE_H, 24, 2, "#1f2937");
  });
}

// par de ganchos de ferro pendurado no poste, esperando alguém pegar
function hooks(g, x, y) {
  rect(g, x - 6, y - 1, 13, 2, WOOD[1]);
  [x - 4, x + 3].forEach((q) => {
    rect(g, q, y - 3, 2, 3, "#9ca3af");
    rect(g, q, y - 4, 4, 1, "#d1d5db");
    rect(g, q + 3, y - 3, 1, 2, "#9ca3af");
    rect(g, q, y + 1, 1, 17, "#9ca3af");
    rect(g, q + 1, y + 1, 1, 17, "#4b5563");
    rect(g, q, y + 12, 2, 6, "#92400e");
  });
}

/* ---------- o que anda: o cesto do elevador ---------- */
function basket(g, x, y, front, topY) {
  const X = Math.round(x);
  const Y = Math.round(y);
  if (front) {
    for (let j = 0; j < 14; j++) for (let i = -16 + Math.floor(j / 6); i <= 16 - Math.floor(j / 6); i++) px(g, X + i, Y - 13 + j, (Math.floor(i / 3) + Math.floor(j / 2)) % 2 ? "#c99257" : "#a8743e");
    rect(g, X - 18, Y - 15, 37, 3, "#e2bb80");
    rect(g, X - 18, Y - 12, 37, 1, WOOD[0]);
    rect(g, X - 14, Y + 1, 29, 1, WOOD[0]);
    return;
  }
  rect(g, X, topY, 1, Math.max(0, Y - 52 - topY), "#d8b884");
  for (let k = 0; k < 38; k++) {
    px(g, X - Math.round(k * 0.45), Y - 52 + k, "#d8b884");
    px(g, X + Math.round(k * 0.45), Y - 52 + k, "#b08a58");
  }
  rect(g, X - 15, Y - 13, 31, 12, "#6b4423");
}
/** Cesto do elevador. `riders` = [{ ride, d, dir }] de quem está nos caminhos; `front` = parte por cima do herói. */
export function drawRides(g, ox, oy, riders, front, t) {
  RIDES.forEach((R) => {
    if (!R.cable) return;
    const riding = riders.find((r) => r.ride === R);
    const [a, b] = [R.pts[R.cable[0]], R.pts[R.cable[1]]];
    if (R.kind === "zip") {
      // faíscas dos ganchos raspando no cabo
      if (!front || !riding) return;
      const at = rideAt(R, riding.d);
      if (!at.onCable) return;
      const fast = riding.dir < 0;
      for (let i = 0; i < (fast ? 7 : 2); i++) {
        const k = (t * 5 + i * 0.37) % 1;
        const s = i % 2 ? 1 : -1;
        px(g, Math.round(at.x + ox + s * (2 + k * 9)), Math.round(at.y + oy - CABLE_H + k * k * 12 - (i % 3)), ["#fff7c2", "#fde047", "#fb923c"][i % 3]);
      }
      return;
    }
    const q = riding ? cableK(R, riding.d) : 0;
    const y = a[1] + (b[1] - a[1]) * q;
    basket(g, a[0] + ox, y + oy, front, b[1] - 82 + oy);
    // contrapeso do outro lado da roldana
    if (!front) {
      const wy = b[1] + (a[1] - b[1]) * q;
      rect(g, a[0] - 22 + ox, b[1] - 82 + oy, 1, wy - b[1] + 60, "#b08a58");
      rect(g, a[0] - 27 + ox, wy - 24 + oy, 11, 14, "#8b7355");
      rect(g, a[0] - 25 + ox, wy - 26 + oy, 7, 3, "#a8906c");
    }
  });
}

/* ---------- a árvore ---------- */
function paintTree(P) {
  const T = treeTools(P, VILLAGE_W, VPAD + VB, 0, VPAD, 0);
  const { clump, lobe, limb, trunk, knot, dot, LEAF } = T;
  const S = 1.9;
  const X = TRUNK_X;
  // folhagem do fundo, na sombra
  [[X - 330, -560, 200, 90], [X + 330, -560, 200, 90], [X, -620, 330, 130], [X - 150, -500, 150, 50], [X + 150, -500, 150, 50]].forEach(([x, y, a, b], i) => lobe(x, y, a, b, 41 + i, 0.1, -1.5, S));
  // galhos que seguram cada plataforma
  const arm = (D, r0, seed) => {
    const left = D.x1 < X;
    const s = left ? -1 : 1;
    const near = left ? D.x1 : D.x0;
    const far = left ? D.x0 + 26 : D.x1 - 26;
    limb([[X + s * 70, D.y + 118], [X + s * 160, D.y + 62], [near - s * 30, D.y + 44], [far, D.y + 17]], r0, 6, seed, 0);
    [0.35, 0.72].forEach((k) => {
      const bx = near + (far - near) * k;
      limb([[bx - s * 40, D.y + 38 - k * 12], [bx - s * 16, D.y + 34 - k * 10], [bx, D.y + 24], [bx + s * 8, D.y + 9]], 6, 3, seed + k * 10, 0);
    });
  };
  DECKS.filter((D) => !D.trunk).forEach((D, i) => arm(D, 25 - i * 1.3, 5 + i));
  const half = (y) => {
    const t = Math.max(0, Math.min(1, (y + 520) / 720));
    return 92 - Math.sin(t * Math.PI) * 6 + t ** 4 * 52;
  };
  const mid = (y) => X + Math.sin(y * 0.009 + 0.6) * 9;
  trunk(-505, GROUND + 6, half, mid);
  // galhos da copa, abrindo do alto
  limb([[X - 6, -450], [X - 4, -560], [X + 10, -640], [X + 4, -760]], 46, 14, 10, 0);
  limb([[X - 38, -410], [X - 90, -540], [X - 230, -520], [X - 400, -600]], 40, 12, 2, 0);
  limb([[X + 40, -410], [X + 100, -540], [X + 240, -520], [X + 410, -610]], 40, 12, 3, 0);
  limb([[X - 24, -430], [X - 60, -580], [X - 150, -640], [X - 210, -740]], 36, 11, 4, 0);
  limb([[X + 22, -430], [X + 60, -580], [X + 150, -650], [X + 220, -750]], 36, 11, 5, 0);
  // raízes
  [[-1, 118], [1, 128], [-1, 76], [1, 84]].forEach(([d, x], i) => limb([[X + d * (x - 40), 110], [X + d * x, 160], [X + d * (x + 46), 182], [X + d * (x + 130), GROUND + 4]], 24, 6, 12 + i, 0));
  // janelas acesas no tronco
  [[-34, 4], [40, -38], [-44, -160], [34, -196], [-30, -330], [30, -356], [6, 132]].forEach(([dx, y], i) => knot(X + dx, y, 8 + (i % 2), 10));
  // copa
  lobe(X, -712, 290, 128, 3, 0, 0.15, S);
  lobe(X - 260, -660, 210, 106, 5, 0, 0.1, S);
  lobe(X + 262, -668, 214, 106, 7, 0, 0, S);
  lobe(X - 470, -580, 160, 76, 9, 0, 0, S);
  lobe(X + 474, -586, 164, 76, 11, 0, -0.1, S);
  lobe(X - 190, -590, 160, 60, 13, 0, -0.15, S);
  lobe(X + 200, -596, 160, 60, 15, 0, -0.2, S);
  lobe(X - 340, -540, 120, 44, 17, 0, -0.2, S);
  lobe(X + 350, -546, 120, 44, 19, 0, -0.3, S);
  // tufos nas pontas dos galhos das plataformas
  DECKS.filter((D) => !D.trunk).forEach((D, i) => {
    const out = D.x1 < X ? D.x0 : D.x1;
    const s = D.x1 < X ? -1 : 1;
    [[4, 26, 22], [-26, 32, 18], [22, 20, 15]].forEach(([dx, dy, R], k) => clump(out + s * dx, D.y + dy, R, -0.3, i * 7 + k, 0));
  });
  // cipós compridos caindo da copa
  for (let i = 0; i < 26; i++) {
    const x = 170 + i * 44 + ((i * 37) % 23);
    if (Math.abs(x - X) < 120) continue;
    const y0 = -545 + ((i * 53) % 50);
    const len = 30 + ((i * 71) % 90);
    for (let k = 0; k < len; k++) {
      const vx = x + Math.round(Math.sin(k * 0.12 + i) * 3);
      dot(vx, y0 + k, LEAF[1]);
      dot(vx + 1, y0 + k, LEAF[0]);
      if (k % 4 === 0) [1, 2, 3].forEach((q) => dot(vx + (k % 8 ? q : -q), y0 + k + (q > 1 ? 1 : 0), LEAF[q > 2 ? 3 : 2]));
    }
  }
  return T;
}
// moita de folhas para encostar na frente de uma plataforma
function leafStrip(g, x, y, w, P, seed) {
  const T = treeTools(P, w + 60, 70, 30, 34, 0);
  for (let i = 0; i * 17 < w; i++) T.clump(i * 17, (i % 2) * 6, 15 + ((i * 7 + seed) % 5), -0.1, seed + i, 0);
  g.drawImage(T.finish(), x - 30, y - 34);
}

/* ---------- a vila inteira ---------- */
function well(g, x, P, r) {
  const y = GROUND;
  [x - 17, x + 13].forEach((a) => post(g, a, y, 5, 50));
  wall(g, x - 19, x + 19, y, () => 19, r);
  beam(g, x - 21, y - 21, 43, 4);
  beam(g, x - 18, y - 43, 37, 4);
  rect(g, x, y - 39, 1, 12, "#d8b884");
  rect(g, x - 4, y - 28, 9, 7, WOOD[1]);
  rect(g, x - 4, y - 26, 9, 1, "#9ca3af");
  roof(g, x, y - 48, 28, 16, P, r, TILES.teal);
  moss(g, x - 24, P.snow ? x + 24 : x - 6, y, (X) => 64 - Math.floor((Math.abs(X - x) / 28) * 16), P, r);
}
function stall(g, x, P, lights, r) {
  const y = GROUND;
  [x - 34, x + 29].forEach((a) => post(g, a, y, 5, 50));
  for (let k = -39; k <= 39; k++) {
    const red = Math.floor((k + 80) / 8) % 2 === 0;
    const drop = Math.round((Math.abs(k) / 39) ** 2 * 3);
    rect(g, x + k, y - 58 + drop, 1, 12, red ? "#c93a2b" : "#f5ead2");
    rect(g, x + k, y - 58 + drop, 1, 2, red ? "#e8624c" : "#ffffff");
    if ((k + 80) % 8 > 0 && (k + 80) % 8 < 7) rect(g, x + k, y - 46 + drop, 1, 3, red ? "#992a1e" : "#dccfae");
  }
  rect(g, x - 32, y - 20, 65, 20, WOOD[1]);
  for (let k = 0; k < 65; k += 9) rect(g, x - 32 + k, y - 18, 1, 18, WOOD[0]);
  rect(g, x - 35, y - 23, 71, 4, WOOD[4]);
  rect(g, x - 35, y - 20, 71, 1, WOOD[0]);
  [[-30, "#f97316"], [-13, "#dc2626"], [4, "#eab308"], [20, "#7c3aed"]].forEach(([dx, col]) => {
    rect(g, x + dx, y - 29, 13, 6, WOOD[3]);
    for (let k = 0; k < 4; k++) {
      disc(g, x + dx + 2 + k * 3, y - 30 - (k % 2), 2, col);
      px(g, x + dx + 1 + k * 3, y - 31 - (k % 2), "#fff3c4");
    }
  });
  lamp(g, x - 22, y - 42, lights);
  lamp(g, x + 22, y - 42, lights);
  void r;
  void P;
}
function garland(g, x0, y0, x1, y1, sag, lights) {
  for (let x = x0; x <= x1; x++) {
    const t = (x - x0) / (x1 - x0);
    const y = Math.round(y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag);
    px(g, x, y, "#2b1a0e");
    const k = x - x0;
    if (k % 14 === 7) {
      rect(g, x - 1, y + 1, 3, 4, ["#ffe28a", "#ffb86b", "#fff3c4"][Math.floor(k / 14) % 3]);
      if (k % 28 === 7) lights.push({ x, y: y + 3, r: 1, glow: 12 });
    }
  }
}

/** `isle`: a vila da ilha voadora (o chão é uma ilha, com o céu dos lados). */
export function buildVillage(season, isle = false) {
  const P = PAL[season];
  const r = rng(808);
  const lights = [];
  const { c, g } = softCanvas(VILLAGE_W, VPAD + VB);
  g.translate(0, VPAD);
  // bosque atrás (na ilha, só até perto das pontas)
  g.save();
  if (isle) {
    g.beginPath();
    g.rect(ISLE[0] + 26, -VPAD, ISLE[1] - ISLE[0] - 52, VPAD + VB);
    g.clip();
  }
  treeRow(g, VILLAGE_W, GROUND - 14, { P, season, stage: 2, gap: 54, air: ["#8fc0c4", 0.3], seed: 6, floor: [GROUND + 4, P.leaf[0]] });
  treeRow(g, VILLAGE_W, GROUND - 3, { P, season, stage: 1, gap: 38, air: ["#12301f", 0.18], seed: 15, floor: [GROUND + 4, P.leaf[0]] });
  g.restore();
  g.drawImage(paintTree(P).finish(), 0, -VPAD);
  if (isle) drawIsle(g, ISLE, P, 9);
  else drawGround(g, 0, VILLAGE_W, P, GROUND, () => VB, 9);
  cobbles(g, 60, isle ? ISLE[1] - 16 : VILLAGE_W, GROUND, 7, 40);

  // caminhos (atrás das casas)
  RIDES.forEach((R) => R.cable && drawCable(g, R));
  const gapsFor = (D) => [
    ...RIDES.flatMap((R) => [R.pts[0], R.pts[R.pts.length - 1]].filter(([x, y]) => y === D.y && x > D.x0 - 20 && x < D.x1 + 20).map(([x]) => [x - 17, x + 17])),
    ...BRIDGES.flatMap((B) => [[B.x0, B.y0], [B.x1, B.y1]].filter(([, y]) => y === D.y).map(([x]) => [x - 8, x + 8]))
  ];
  DECKS.forEach((D) => drawDeck(g, D, P, lights, r, gapsFor(D)));
  BRIDGES.forEach((B) => drawBridge(g, B));

  // casas
  house(g, 176, 68, { w: 84, roof: "red", chimney: true, mossy: true }, P, lights, r);
  // lojinha do Seu Bartolomeu: teto de palha, toldo rosa e placa de porquinho
  house(g, 432, 68, { w: 96, h: 52, roof: "straw", planks: true, chimney: true, lamp: false }, P, lights, r);
  for (let k = -54; k <= 54; k++) {
    const pink = Math.floor((k + 80) / 8) % 2 === 0;
    rect(g, 432 + k, 68 - 51, 1, 10, pink ? "#f472b6" : "#fff1f7");
    rect(g, 432 + k, 68 - 51, 1, 2, pink ? "#f9a8d4" : "#ffffff");
    if ((k + 80) % 8 > 0 && (k + 80) % 8 < 7) rect(g, 432 + k, 68 - 41, 1, 2, pink ? "#db2777" : "#fbcfe8");
  }
  sign(g, 432, 0, 44, (x, y) => {
    disc(g, x - 9, y, 5, "#f9a8d4");
    rect(g, x - 11, y, 5, 3, "#f472b6");
    px(g, x - 10, y + 1, "#9d174d");
    px(g, x - 8, y + 1, "#9d174d");
    px(g, x - 12, y - 2, "#111827");
    px(g, x - 6, y - 2, "#111827");
    disc(g, x + 9, y, 5, "#eab308");
    disc(g, x + 9, y, 3, "#fde047");
  });
  [[374, "#f97316"], [476, "#dc2626"]].forEach(([x, col]) => {
    rect(g, x, 58, 14, 10, WOOD[1]);
    rect(g, x + 1, 59, 12, 3, WOOD[4]);
    rect(g, x + 1, 63, 12, 3, WOOD[3]);
    for (let k = 0; k < 4; k++) disc(g, x + 2 + k * 3, 57, 2, col);
  });
  // taverna, com caneca na placa
  house(g, 1180, 36, { w: 120, h: 54, roof: "plum", chimney: true, windows: [1132, 1152, 1204, 1222] }, P, lights, r);
  sign(g, 1180, 36 - 72, 34, (x, y) => {
    rect(g, x - 5, y - 4, 9, 9, "#facc15");
    rect(g, x - 5, y - 5, 9, 3, "#ffffff");
    rect(g, x + 4, y - 2, 3, 5, "#facc15");
  });
  barrel(g, 1256, 36);
  barrel(g, 1267, 36);
  barrel(g, 1261, 23);
  house(g, 190, -92, { w: 80, roof: "teal", mossy: true }, P, lights, r);
  tower(g, 1130, -120, { roof: "blue" }, P, lights, r);
  house(g, 1206, -120, { w: 62, h: 42, roof: "gold", windows: [1182, 1218] }, P, lights, r);
  house(g, 456, -248, { w: 72, h: 44, roof: "blue", flag: true }, P, lights, r);
  house(g, 1050, -276, { w: 92, roof: "red", chimney: true, flag: true }, P, lights, r);
  tower(g, 176, -336, { roof: "red" }, P, lights, r);
  // casinhas das fadas
  mushroomHouse(g, 772, -244, ["#ff8f7a", "#dc3f3a", "#8f1d24"], P, lights);
  mushroomHouse(g, 772, -84, ["#ffd873", "#e39a26", "#94580f"], P, lights);
  mushroomHouse(g, 772, 60, ["#8fb8ff", "#4a76d9", "#254291"], P, lights);
  // mirante: luneta e sino
  post(g, 700, -420, 4, 24);
  for (let k = 0; k < 20; k++) rect(g, 692 + k, -446 - Math.floor(k * 0.6), 3, 4, k > 15 ? "#fde68a" : "#b45309");
  // ninho no alto da copa
  drawMageTower(g, 700, -560, P, lights, r);

  // escadas, cordas e cipós
  RIDES.forEach((R) => {
    if (R.kind === "stairs") drawStairs(g, R.pts, lights);
    else if (R.kind === "rope") drawRope(g, R.pts);
    else if (R.kind === "vine") drawVineClimb(g, R.pts, P);
    else if (R.kind === "zip") {
      const [a, b] = [R.pts[R.cable[0]], R.pts[R.cable[1]]];
      const right = b[0] > a[0] ? 1 : -1;
      pylon(g, a[0] - right * 34, a[1], right);
      pylon(g, b[0] + right * 34 - 6, b[1], -right);
      hooks(g, a[0] - right * 22, a[1] - 40);
      hooks(g, b[0] + right * 22, b[1] - 40);
    }
  });

  // no chão: poço, feira, ferraria e a saída
  well(g, 480, P, r);
  stall(g, 930, P, lights, r);
  house(g, FORGE_X, GROUND, { w: 108, h: 54, stone: true, roof: "slate", chimney: true, door: FORGE_X + 14, windows: [] }, P, lights, r);
  rect(g, FORGE_X - 44, GROUND - 33, 36, 22, "#1f2937");
  rect(g, FORGE_X - 41, GROUND - 30, 30, 16, "#ea580c");
  rect(g, FORGE_X - 37, GROUND - 25, 22, 11, "#fbbf24");
  rect(g, FORGE_X - 32, GROUND - 20, 12, 6, "#fef08a");
  lights.push({ x: FORGE_X - 26, y: GROUND - 22, r: 3, glow: 40 });
  sign(g, FORGE_X - 26, GROUND - 53, 32, (x, y) => {
    rect(g, x - 9, y, 14, 3, "#374151");
    rect(g, x - 5, y + 3, 7, 3, "#374151");
    rect(g, x + 5, y - 4, 2, 7, WOOD[0]);
    rect(g, x + 2, y - 5, 8, 3, "#cbd5e1");
  });
  rect(g, FORGE_X + 62, GROUND - 12, 18, 5, "#4b5563");
  rect(g, FORGE_X + 62, GROUND - 12, 18, 1, "#9ca3af");
  rect(g, FORGE_X + 67, GROUND - 7, 8, 7, "#1f2937");
  barrel(g, FORGE_X - 68, GROUND);
  [[150, 1], [560, 0], [860, 2], [1010, 0], [1290, 1]].forEach(([x, pal]) => boulder(g, x, GROUND, 12, 8, pal));
  [250, 560, 860, 1030, 1330].forEach((x) => {
    post(g, x, GROUND, 4, 46);
    rect(g, x + 2, GROUND - 46, 9, 2, "#1f2329");
    lamp(g, x + 9, GROUND - 41, lights);
  });
  // portal de saída para casa, com plaquinha
  const ex = VILLAGE_W - 60;
  [ex - 27, ex + 20].forEach((a) => {
    post(g, a, GROUND, 8, 62);
    wall(g, a - 3, a + 10, GROUND, () => 15, r);
    moss(g, a - 3, a + 10, GROUND, () => 15, P, r);
  });
  beam(g, ex - 34, GROUND - 64, 69, 7);
  sign(g, ex, GROUND - 56, 38, (x, y) => {
    rect(g, x - 12, y - 1, 9, 6, "#efe4c8");
    for (let k = 0; k < 5; k++) rect(g, x - 8 - k, y - 6 + k, 1 + k * 2, 1, "#b43a20");
    rect(g, x + 2, y, 8, 2, WOOD[0]);
    rect(g, x + 8, y - 2, 2, 6, WOOD[0]);
    rect(g, x + 10, y - 1, 2, 4, WOOD[0]);
  });
  vine(g, ex - 18, GROUND - 57, 24, P, 2);
  vine(g, ex + 17, GROUND - 57, 16, P, 5);

  // folhas na frente das beiradas e luzinhas entre os andares
  leafStrip(g, 640, -545, 60, P, 3);
  leafStrip(g, 752, -543, 46, P, 8);
  leafStrip(g, 108, -320, 40, P, 5);
  // varais de luz: cada ponta amarrada em um poste fincado na plataforma
  const string = (x0, floor0, h0, x1, floor1, h1, sag) => {
    [[x0, floor0, h0], [x1, floor1, h1]].forEach(([x, f, h]) => {
      post(g, x - 2, f, 4, h + 3);
      rect(g, x - 3, f - h - 4, 6, 2, WOOD[4]);
      rect(g, x - 3, f - 3, 6, 3, WOOD[1]);
    });
    garland(g, x0, floor0 - h0, x1, floor1 - h1, sag, lights);
  };
  string(508, 68, 50, 588, 60, 50, 9);
  string(476, -92, 50, 596, -84, 50, 16);
  string(516, -248, 50, 604, -244, 50, 12);
  string(606, -420, 50, 846, -420, 50, 16);
  string(860, -420, 50, 1000, -276, 54, 18);
  if (P.snow) for (let x = isle ? ISLE[0] : 0; x < (isle ? ISLE[1] : VILLAGE_W); x += 2) px(g, x, GROUND, "#ffffff");
  return { c, lights };
}
