// =========================================================
// PONTE MEDIEVAL SOBRE O LAGO
// Cavaletes de carvalho fincados em pedras no fundo do lago, encontros
// de pedra nas margens, um portal com telhadinho em cada ponta.
// Sobe arredondada nas pontas e segue quase reta no meio.
// Quem pula perto da margem anda por ela; quem não pula entra na água.
// Dois desenhos: o de trás (tábuas, estacas e corrimão do fundo) e o
// da frente (corrimão que passa na frente do personagem).
// =========================================================
import { softCanvas } from "./artCache.js";
import { boulder } from "./entrances.js";
import { STONE } from "./mineEntrance.js";
import { GROUND, LAKE_SURF, lakeBottom, px, rect } from "./pixelWorld.js";
import { hash } from "./villageTree.js";
import { SPRITES, skinImg } from "../../../shared/skins.js";

const OVER = 36; // quanto a ponte avança em cada margem
const RAMP = 160; // comprimento da parte arredondada
const RISE = 38;
const CROWN = 7; // a curva leve do meio
export const NEAR = 70; // até onde o pulo antes da ponte vale
export const spanOf = (L) => [L.x0 - OVER, L.x1 + OVER];
/** Altura do piso da ponte em x. */
export function deckY(L, x) {
  const [a, b] = spanOf(L);
  const d = Math.max(0, Math.min(x - a, b - x));
  const u = Math.min(1, d / RAMP);
  const k = (2 * d) / (b - a);
  return GROUND - RISE * (1 - (1 - u) ** 2) - CROWN * (1 - (1 - k) ** 2);
}

/* ---------------- desenho ---------------- */
export const BRIDGE_TOP = GROUND - 112; // y do topo da imagem
const IMG_H = 292; // até o fundo do lago
const STEP = 43; // distância entre os postes
const WOOD = ["#2b1709", "#4f2d13", "#7a4a22", "#a36a35", "#cf9a5a", "#efc890"];
const OUT = "#1d0f06";
const postsOf = (L) => {
  const [a, b] = spanOf(L);
  const n = Math.round((b - a - 12) / STEP);
  return Array.from({ length: n + 1 }, (_, i) => Math.round(a + 6 + ((b - a - 12) * i) / n));
};
const LAMP_EVERY = 5;
const isLamp = (i, n) => i === 0 || i === n - 1 || (i % LAMP_EVERY === 0 && n - 1 - i > 2);
/** Lampiões acesos à noite. */
export const bridgeLights = (L) => postsOf(L).flatMap((x, i, all) => (isLamp(i, all.length) ? [{ x, y: Math.round(deckY(L, x)) - 25, r: 2, glow: 34 }] : []));
// corrimão de vigas grossas com cruzes de madeira entre os postes: `h` = altura, D = escurece (lado de trás)
function rail(g, L, posts, h, D) {
  posts.forEach((x0, i) => {
    const x1 = posts[i + 1];
    if (!x1) return;
    for (let x = x0; x <= x1; x++) {
      const k = (x - x0) / (x1 - x0);
      const y = deckY(L, x);
      [k, 1 - k].forEach((v) => {
        const Y = Math.round(y - 3 - (h - 6) * v);
        px(g, x, Y, WOOD[3 - D]);
        px(g, x, Y + 1, WOOD[1]);
      });
    }
    // roseta de ferro no meio da cruz
    const m = Math.round((x0 + x1) / 2);
    const my = Math.round(deckY(L, m) - 3 - (h - 6) / 2);
    rect(g, m - 1, my - 1, 4, 4, "#1f2430");
    rect(g, m, my, 2, 2, "#7b8798");
  });
  for (let x = posts[0]; x <= posts[posts.length - 1]; x++) {
    const y = Math.round(deckY(L, x));
    const grain = hash(x >> 2, h, 5) > 0.75 ? 1 : 0;
    [[h, OUT], [h - 1, WOOD[5 - D]], [h - 2, WOOD[4 - D - grain]], [h - 3, WOOD[2 - (D ? 1 : 0)]], [h - 4, OUT]].forEach(([d, c]) => px(g, x, y - d, c));
  }
}
function post(g, x, y, h, D, lamp, shield) {
  rect(g, x - 4, y - h, 8, h, OUT);
  rect(g, x - 3, y - h + 1, 6, h - 1, WOOD[3 - D]);
  rect(g, x - 3, y - h + 1, 2, h - 1, WOOD[4 - D]);
  rect(g, x + 2, y - h + 1, 1, h - 1, WOOD[1]);
  // cinta de ferro com rebite e ponta talhada
  rect(g, x - 4, y - h + 5, 8, 3, "#1f2430");
  rect(g, x - 4, y - h + 5, 8, 1, "#5b6779");
  px(g, x - 1, y - h + 6, "#aab6c6");
  [[4, WOOD[4 - D]], [3, WOOD[5 - D]], [2, WOOD[4 - D]], [1, WOOD[5 - D]]].forEach(([w, c], j) => {
    rect(g, x - w - 1, y - h - 1 - j, w * 2 + 2, 1, OUT);
    rect(g, x - w, y - h - 1 - j, w * 2, 1, c);
  });
  if (shield) {
    // brasão da casa: a árvore dourada
    const [a, b] = shield % 2 ? ["#8f2226", "#c93a3a"] : ["#1f4a86", "#3a76c4"];
    [9, 9, 9, 9, 7, 5, 3].forEach((w, j) => { rect(g, x - (w >> 1) - 1, y - h + 7 + j, w + 1, 1, "#1f2430"); rect(g, x - (w >> 1), y - h + 7 + j, w - 1, 1, j < 1 ? "#e8c24a" : b); rect(g, x + (w >> 1) - 2, y - h + 7 + j, 1, 1, a); });
    rect(g, x - 1, y - h + 9, 2, 3, "#f6d860");
  }
  if (!lamp) return;
  // lanterna de ferro no topo do poste
  rect(g, x - 4, y - h - 12, 8, 9, "#1f2430");
  rect(g, x - 3, y - h - 11, 6, 7, "#f59e0b");
  rect(g, x - 2, y - h - 10, 4, 5, "#fde68a");
  rect(g, x - 1, y - h - 11, 1, 7, "#1f2430");
  [[5, 0], [3, 1], [1, 2]].forEach(([w, j]) => rect(g, x - w, y - h - 13 - j, w * 2, 1, j ? "#3b4454" : "#5b6779"));
}
const mixHex = (a, b, k) => {
  const [A, B] = [a, b].map((h) => parseInt(h.slice(1), 16));
  const f = (n) => Math.round(((A >> n) & 255) * (1 - k) + ((B >> n) & 255) * k);
  return `#${((1 << 24) | (f(16) << 16) | (f(8) << 8) | f(0)).toString(16).slice(1)}`;
};
const inkOf = new Map();
// a cor vai ficando azulada conforme afunda
function sunk(col, y) {
  if (y < LAKE_SURF) return col;
  const d = Math.min(9, Math.floor((y - LAKE_SURF) / 18));
  const id = col + d;
  if (!inkOf.has(id)) inkOf.set(id, mixHex(col, d < 4 ? "#2a7cae" : "#123c66", 0.2 + d * 0.045));
  return inkOf.get(id);
}
// tronco fincado, de y0 até o fundo; `back` = o de trás do cavalete, mais escuro
function pile(g, x, w, y0, y1, back) {
  for (let y = y0; y < y1; y++) for (let q = 0; q < w; q++) {
    const u = q / (w - 1);
    let k = u < 0.12 || u > 0.9 ? -1 : u < 0.35 ? 4 : u < 0.65 ? 3 : 2;
    if (k > 0) k -= (hash(x + q, y >> 3, 4) > 0.78 ? 1 : 0) + (back ? 1 : 0);
    px(g, x + q, y, sunk(k < 0 ? OUT : WOOD[Math.max(0, k)], y));
    // limo na linha da água e algas presas lá embaixo
    if (k > 0 && y > LAKE_SURF - 3 && hash(x + q, y, 9) < (y < LAKE_SURF + 9 ? 0.55 : 0.07)) px(g, x + q, y, y % 2 ? "#4d7c3a" : "#3a6a4a");
  }
}
function trestle(g, L, x) {
  const top = Math.round(deckY(L, x)) + 6;
  const [xa, xb] = [x - 15, x + 6]; // tronco de trás e o da frente
  const floor = (X) => lakeBottom(L, Math.max(L.x0 + 2, Math.min(L.x1 - 2, X))) + 3;
  const low = Math.min(floor(xa), floor(xb));
  // travessas e cruzes entre os dois troncos, até o fundo
  const ties = [];
  for (let y = LAKE_SURF - 10; y < low - 12; y += 38) ties.push(y);
  ties.forEach((y, i) => {
    const next = ties[i + 1] ?? low - 6;
    if (next - y > 14) for (let k = 0; k <= 24; k++) [k / 24, 1 - k / 24].forEach((v) => { const Y = Math.round(y + 4 + (next - y - 4) * v); px(g, xa + 3 + k, Y, sunk(WOOD[2], Y)); px(g, xa + 3 + k, Y + 1, sunk(WOOD[1], Y)); px(g, xa + 3 + k, Y + 2, sunk(OUT, Y)); });
  });
  pile(g, xa, 8, top, floor(xa + 4), true);
  pile(g, xb, 11, top, floor(xb + 5), false);
  ties.forEach((y) => {
    [OUT, WOOD[4], WOOD[3], WOOD[2], OUT].forEach((c, j) => { for (let k = -5; k < 38; k++) px(g, xa + k, y + j, sunk(k === -5 || k === 37 ? OUT : c, y + j)); });
    [xa + 3, xb + 5].forEach((X) => rect(g, X, y + 1, 2, 2, sunk("#8b97a8", y)));
  });
  // cinta de ferro logo abaixo do piso
  [[xa - 1, 10], [xb - 1, 13]].forEach(([X, w]) => { rect(g, X, top + 6, w, 4, "#1f2430"); rect(g, X, top + 6, w, 1, "#5b6779"); rect(g, X + (w >> 1), top + 8, 1, 1, "#c3cedb"); });
  // mãos-francesas em curva segurando o piso
  [[xa, -1], [xb + 11, 1]].forEach(([X, d]) => { for (let k = 0; k < 17; k++) { const Y = Math.round(deckY(L, X + d * k)) + 7 + Math.round((1 - Math.sin((k / 17) * Math.PI * 0.5)) * 21); rect(g, X + d * k, Y, 1, 4, WOOD[k < 6 ? 2 : 3]); px(g, X + d * k, Y + 4, OUT); } });
  // pedras amontoadas no pé, onde os troncos entram no leito
  [[xa - 4, 13, 9, 1], [xb + 15, 14, 10, 0], [xa + 12, 17, 12, 2], [xb + 4, 11, 7, 3]].forEach(([X, w, h, pal]) => boulder(g, X, floor(X) + 2, w, h, pal));
}
// encontro de pedra na margem: blocos do chão até o piso
function abutment(g, L, x0, x1) {
  for (let x = x0; x < x1; x++) {
    const y0 = Math.round(deckY(L, x)) + 7;
    for (let y = y0; y < GROUND + 7; y++) {
      const row = Math.floor((y - GROUND + 90) / 7);
      const n = Math.floor((x + (row % 2) * 6) / 12);
      const joint = (y - GROUND + 90) % 7 === 0 || (x + (row % 2) * 6) % 12 === 0;
      const edge = (y - GROUND + 90) % 7 === 1;
      px(g, x, y, joint || x === x0 || x === x1 - 1 ? "#23272e" : STONE[[0, 2, 0, 3][Math.floor(hash(n, row, 31) * 4)]][edge ? 4 : hash(x, y, 32) < 0.15 ? 1 : 2]);
    }
    if (hash(x >> 1, 3, 33) < 0.3) rect(g, x, y0, 1, 2 + Math.round(hash(x, 4, 33) * 4), "#5d8a3a");
  }
}
// portal com telhadinho de tábuas
function portal(g, L, x) {
  const xs = [x - 21, x + 21];
  const top = Math.round(Math.min(...xs.map((X) => deckY(L, X)))) - 62;
  xs.forEach((X) => {
    const y = Math.round(deckY(L, X));
    rect(g, X - 4, top, 8, y - top, OUT);
    rect(g, X - 3, top, 6, y - top, WOOD[2]);
    rect(g, X - 3, top, 2, y - top, WOOD[4]);
    rect(g, X + 2, top, 1, y - top, WOOD[1]);
    [16, y - top - 10].forEach((d) => { rect(g, X - 4, top + d, 8, 3, "#1f2430"); rect(g, X - 4, top + d, 8, 1, "#5b6779"); });
  });
  // viga com arco talhado
  for (let k = -25; k <= 25; k++) {
    const arch = 5 + Math.round((Math.abs(k) / 21) ** 3 * 12);
    if (Math.abs(k) > 17 && Math.abs(k) < 25) { rect(g, x + k, top, 1, 7, WOOD[3]); continue; }
    rect(g, x + k, top, 1, Math.abs(k) === 25 ? 7 : arch + 1, OUT);
    if (Math.abs(k) < 25) { rect(g, x + k, top + 1, 1, arch - 1, WOOD[3]); px(g, x + k, top + 1, WOOD[5]); px(g, x + k, top + arch - 1, WOOD[1]); }
  }
  // telhado de tabuinhas, em duas águas
  for (let j = 0; j < 20; j++) {
    const w = 7 + Math.round(j * 1.35);
    for (let d = -w; d <= w; d++) {
      const row = Math.floor(j / 4);
      const seam = (((d + (row % 2) * 3) % 6) + 6) % 6 === 0;
      const C = ["#3a1a16", "#6b2a20", "#8f3a28", "#b4523a", "#d57a56"];
      px(g, x + d, top - 19 + j, Math.abs(d) === w || j === 0 || j === 19 ? "#1d0f0c" : j % 4 === 3 ? C[0] : seam ? C[1] : C[(d < 0 ? 3 : 2) + (j % 4 === 0 ? 1 : 0) - (hash(Math.floor((d + 60) / 6), row, 34) > 0.7 ? 1 : 0)]);
    }
  }
  rect(g, x - 8, top - 21, 17, 3, OUT);
  rect(g, x - 7, top - 20, 15, 1, WOOD[4]);
}
/** Pinta a ponte (part: "back" | "front") com o canto em (0, 0). */
export function drawBridgeArt(g, L, part) {
  const [a, b] = spanOf(L);
  g.save();
  g.translate(-a, -BRIDGE_TOP);
  const posts = postsOf(L);
  if (part === "front") {
    rail(g, L, posts, 13, 0);
    posts.forEach((x, i) => post(g, x, Math.round(deckY(L, x)) + 4, 18, 0, false, i % 3 === 1 ? 1 + ((i / 3) | 0) : 0));
    g.restore();
    return;
  }
  for (let i = 2; i < posts.length - 2; i += 2) trestle(g, L, posts[i]);
  abutment(g, L, a + 4, L.x0 + 14);
  abutment(g, L, L.x1 - 14, b - 4);
  portal(g, L, a + 36);
  portal(g, L, b - 36);
  rail(g, L, posts, 17, 1);
  posts.forEach((x, i) => post(g, x, Math.round(deckY(L, x)), 20, 1, isLamp(i, posts.length)));
  // piso: pranchões grossos e desiguais, com a viga embaixo
  for (let x = a; x < b; x++) {
    const y = Math.round(deckY(L, x));
    const n = Math.floor((x - a) / 9);
    const seam = (x - a) % 9 === 0;
    const k = hash(n, 2, 7) > 0.55 ? 1 : 0;
    const long = hash(n, 3, 7) > 0.7 ? 1 : 0; // uns pranchões passam da viga
    [OUT, seam ? WOOD[2] : WOOD[5 - k], seam ? WOOD[1] : WOOD[4 - k], seam ? OUT : WOOD[3 - k], seam ? OUT : long ? WOOD[2] : OUT, long && !seam ? OUT : WOOD[3], WOOD[2], WOOD[2], WOOD[1], WOOD[1], OUT].forEach((c, q) => y - 1 + q < GROUND + 3 && px(g, x, y - 1 + q, c));
    if ((x - a) % 9 === 4) px(g, x, y + 1, "#8b97a8"); // cravo de ferro
  }
  g.restore();
}
const cache = new Map();
/** Desenha um dos lados da ponte. `snow` = neve no corrimão e no piso; `night` escurece (só o da frente precisa). */
export function drawBridge(g, ox, L, part, snow, night = false) {
  if (night) {
    const [a] = spanOf(L);
    const id = `noite${a}${snow}${Boolean(skinImg(SPRITES.bridgeFront))}`;
    if (!cache.has(id)) {
      const { c, g: q } = softCanvas(...BRIDGE_SIZE(L));
      q.translate(-a, -BRIDGE_TOP);
      drawBridge(q, 0, L, part, snow);
      q.globalCompositeOperation = "source-atop";
      q.fillStyle = "rgba(22, 26, 74, 0.56)";
      q.fillRect(a, BRIDGE_TOP, ...BRIDGE_SIZE(L));
      cache.set(id, c);
    }
    g.drawImage(cache.get(id), a + ox, BRIDGE_TOP);
    return;
  }
  const [a, b] = spanOf(L);
  const w = b - a;
  const small = w < 800;
  const skin = skinImg(SPRITES[(part === "front" ? "bridgeFront" : "bridge") + (small ? "Small" : "")]);
  const key = `${part}${w}${a}`;
  if (!skin && !cache.has(key)) {
    const { c, g: q } = softCanvas(w, IMG_H);
    drawBridgeArt(q, L, part);
    cache.set(key, c);
  }
  if (skin) g.drawImage(skin, a + ox, skin.naturalHeight === 160 ? GROUND - 80 : BRIDGE_TOP, w, skin.naturalHeight || IMG_H); // 160 = imagem de antes, sem os pilares
  else g.drawImage(cache.get(key), a + ox, BRIDGE_TOP);
  if (!snow) return;
  const sk = `neve${key}`;
  if (!cache.has(sk)) {
    const { c, g: q } = softCanvas(w, IMG_H);
    for (let x = 6; x < w - 6; x++) {
      const y = Math.round(deckY(L, x + a)) - BRIDGE_TOP;
      const thick = 1 + (hash(x >> 2, 5, 3) > 0.45 ? 1 : 0);
      rect(q, x, y - (part === "front" ? 13 : 17) - thick + 1, 1, thick, "#f4f8fc");
      if (part !== "front" && hash(x >> 3, 6, 3) > 0.4) px(q, x, y, "#dfe9f3");
    }
    cache.set(sk, c);
  }
  g.drawImage(cache.get(sk), a + ox, BRIDGE_TOP);
}
export const BRIDGE_SIZE = (L) => [spanOf(L)[1] - spanOf(L)[0], IMG_H];

/* ---------------- quem anda por ela ---------------- */
// p.bridge = está em cima · p.wantBridge = pulou perto da margem · p.bridgeOff = segundos atravessando para cair
/** Antes de andar: entra na ponte se pulou antes; sai dela na ponta. */
export function bridgeBefore(p, L, dt) {
  if (!L || p.climb || p.busy) {
    p.bridge = false;
    p.wantBridge = false;
    return;
  }
  const [a, b] = spanOf(L);
  p.bridgeOff = Math.max(0, (p.bridgeOff || 0) - dt);
  if (p.swim || p.x < a - NEAR || p.x > b + NEAR) p.wantBridge = false;
  if (!p.bridge && p.wantBridge && !p.air && p.x >= a && p.x <= b && Math.abs(p.y - deckY(L, p.x)) <= 6) p.bridge = true;
}
/** Depois de andar para o lado: o pé acompanha a curva; na ponta, volta para o chão. */
export function bridgeWalk(p, L) {
  if (!p.bridge) return;
  const [a, b] = spanOf(L);
  if (p.x < a || p.x > b) {
    p.bridge = false;
    p.wantBridge = false;
    p.y = GROUND;
  } else p.y = deckY(L, p.x);
  p.vy = 0;
}
/** Pulou: perto da margem, passa a valer a ponte. */
export function bridgeJump(p, L) {
  p.bridge = false;
  const [a, b] = L ? spanOf(L) : [0, 0];
  p.wantBridge = Boolean(L) && p.x >= a - NEAR && p.x <= b + NEAR;
}
/** Caindo de cima: pousa no piso. Devolve true se pousou. */
export function bridgeLand(p, L, y0) {
  if (!L || p.bridge || p.bridgeOff > 0 || p.leap || p.swim || p.vy < 0) return false;
  const [a, b] = spanOf(L);
  if (p.x < a || p.x > b) return false;
  const y = deckY(L, p.x);
  if (y0 > y + 4 || p.y < y) return false;
  p.y = y;
  p.vy = 0;
  p.bridge = true;
  p.wantBridge = true;
  return true;
}
/** Duas vezes para baixo: atravessa o piso e cai no lago. */
export function bridgeDrop(p) {
  if (!p.bridge) return false;
  p.bridge = false;
  p.wantBridge = false;
  p.bridgeOff = 0.4;
  p.y += 6;
  p.vy = 60;
  return true;
}
