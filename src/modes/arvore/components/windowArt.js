/* =========================================================
   TEXTURAS DAS JANELAS (inventário, baú, lojinha, couraria…)
   A mesma madeira e o mesmo ferro das casas da vila. Cada peça é
   pequena e esticada pelas bordas; 1 quadradinho = 3 px na tela.
   Uma imagem em public/skins/janelas substitui a do código.
========================================================= */
import { WOOD } from "./mineEntrance.js";
import { hash } from "./villageTree.js";
import { hasSkin, skinUrl } from "../../../shared/skins.js";

const INK = "#24160d";
const IRON = ["#1f2329", "#3d4654", "#6b7280", "#aab4c3"];

// moldura: viga com veios e cantoneiras de ferro
function frame(put) {
  const N = 122;
  const B = 8;
  const beam = [INK, "#e8c48c", WOOD[4], WOOD[3], WOOD[3], WOOD[2], WOOD[1], INK];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const d = Math.min(x, y, N - 1 - x, N - 1 - y);
      if (d >= B) continue;
      if (d === 0 && (x === 0 || x === N - 1) && (y === 0 || y === N - 1)) continue;
      const side = d === x || d === N - 1 - x;
      const along = side ? y : x;
      let col = beam[d];
      if (d > 1 && d < 6) {
        const v = hash(along >> 3, d, side ? 5 : 9);
        if (v < 0.2) col = WOOD[2];
        else if (v > 0.88 && d < 4) col = WOOD[4];
      }
      // luz de cima: a viga de baixo e a da direita ficam na sombra
      if (d === 1 && (y === N - 2 || x === N - 2)) col = WOOD[3];
      put(x, y, col);
    }
  [[0, 0, 1, 1], [N - 1, 0, -1, 1], [0, N - 1, 1, -1], [N - 1, N - 1, -1, -1]].forEach(([cx, cy, sx, sy]) => {
    for (let a = 0; a < 13; a++)
      for (let b = 0; b < 13; b++) {
        if (a > 7 && b > 7) continue;
        if (a > 7 && (b < 2 || b > 5)) continue;
        if (b > 7 && (a < 2 || a > 5)) continue;
        if (a + b === 0) continue;
        const x = cx + sx * a;
        const y = cy + sy * b;
        const edge = a === 0 || b === 0 || a === 12 || b === 12 || (a > 6 && b === 7) || (b > 6 && a === 7) || (a > 7 && (b === 2 || b === 5)) || (b > 7 && (a === 2 || a === 5)) || (a === 7 && b === 7);
        put(x, y, edge ? IRON[0] : a === 1 || b === 1 ? IRON[3] : a + b > 10 ? IRON[1] : IRON[2]);
      }
    [[4, 4], [10, 3], [3, 10]].forEach(([a, b]) => {
      put(cx + sx * a, cy + sy * b, "#e6edf7");
      put(cx + sx * (a + 1), cy + sy * b, IRON[0]);
    });
  });
}
// fundo: tábuas deitadas
function boards(put) {
  const T = ["#5d371a", "#7b4a25", "#87532b", "#925c32", "#a0683c"];
  for (let y = 0; y < 52; y++) {
    const row = Math.floor(y / 13);
    const j = y % 13;
    const cut = Math.floor(hash(row, 2, 41) * 96);
    for (let x = 0; x < 96; x++) {
      const grain = hash(x >> 3, y, 43);
      let k = 2 + (hash(row, 1, 44) < 0.4 ? -1 : 0) + (grain < 0.13 ? -1 : grain > 0.9 ? 1 : 0);
      if (j === 0) k = 4;
      if (j === 12 || x === cut) k = 0;
      put(x, y, T[Math.max(0, Math.min(4, k))]);
    }
  }
}
// peça com cantos cortados: `rows(d, y, n)` dá a cor pela distância da borda
const block = (n, col) => (put) => {
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const dx = Math.min(x, n - 1 - x);
      const dy = Math.min(y, n - 1 - y);
      if (dx + dy === 0) continue;
      const c = col(Math.min(dx, dy), x, y, n - 1, dx + dy);
      if (c) put(x, y, c);
    }
};
// área funda onde ficam os quadradinhos
const well = block(16, (d, x, y, m) => (d === 0 ? INK : y === 1 || y === 2 ? "#331e10" : x === 1 ? "#3b2413" : y === m - 1 ? "#6d4524" : "#4a2d17"));
// quadradinho entalhado na madeira
const slot = block(16, (d, x, y, m, k) => (d === 0 || k === 1 ? "#2c1a0e" : y === 1 ? "#946638" : x === 1 ? "#a87848" : y === m - 1 ? "#edcb95" : x === m - 1 ? "#dcb277" : "#cba06a"));
const paper = block(16, (d, x, y, m, k) => (d === 0 || k === 1 ? "#5a3820" : d === 1 ? (y === m - 1 || x === m - 1 ? "#cdb07a" : "#fff7e0") : "#f3e3bd"));
const button = ([hi, base, low]) => block(16, (d, x, y, m, k) => (d === 0 || k === 1 ? INK : y === 1 ? hi : y >= m - 2 ? low : base));

const PIECES = {
  moldura: [122, 122, frame],
  tabuas: [96, 52, boards],
  fundo: [16, 16, well],
  espaco: [16, 16, slot],
  papel: [16, 16, paper],
  "botao-verde": [16, 16, button(["#a9dd7c", "#5fa647", "#38702f"])],
  "botao-madeira": [16, 16, button(["#eac795", "#c18c56", "#8a5630"])],
  "botao-ouro": [16, 16, button(["#fff0a8", "#f2c64a", "#b57a0c"])]
};
// ---- janelas do porão: cada uma com o seu metal ----
// moldura de metal: [contorno, luz, claro, médio, escuro, sombra] + cantos do jeito da oficina
const metalFrame = (P, corner) => (put) => {
  const N = 122;
  const band = [P[0], P[1], P[2], P[3], P[3], P[4], P[5], P[0]];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const d = Math.min(x, y, N - 1 - x, N - 1 - y);
      if (d >= 8 || (d === 0 && (x === 0 || x === N - 1) && (y === 0 || y === N - 1))) continue;
      const along = d === x || d === N - 1 - x ? y : x;
      let col = band[d];
      const k = (along - 13) % 24; // emenda das chapas e o rebite no meio de cada uma
      if (d > 0 && d < 7 && k === 0) col = P[0];
      else if (d > 1 && d < 6 && k === 1) col = P[2];
      else if ((d === 3 || d === 4) && (k === 12 || k === 13)) col = d === 3 && k === 12 ? "#ffffff" : P[1];
      else if (d === 5 && (k === 12 || k === 13)) col = P[0];
      else if (d > 1 && d < 6 && hash(along, d, 21) < 0.12) col = P[4];
      put(x, y, col);
    }
  [[0, 0, 1, 1], [N - 1, 0, -1, 1], [0, N - 1, 1, -1], [N - 1, N - 1, -1, -1]].forEach(([cx, cy, sx, sy]) => {
    for (let a = 0; a < 13; a++) for (let b = 0; b < 13; b++) {
      const col = corner(a, b, P);
      if (col) put(cx + sx * a, cy + sy * b, col);
    }
  });
};
// forja: chapa quadrada com um parafuso de brasa; bigorna: canto chanfrado; caldeirão: argola redonda
const forgeCorner = (a, b, P) => {
  if (a + b === 0) return null;
  if (a === 0 || b === 0 || a === 12 || b === 12) return P[0];
  const d = Math.hypot(a - 6, b - 6);
  return d < 1.6 ? "#ffe08a" : d < 2.8 ? "#f2701a" : d < 3.8 ? P[0] : a === 1 || b === 1 ? P[1] : a + b > 16 ? P[4] : P[3];
};
const anvilCorner = (a, b, P) => {
  const k = a + b;
  if (k < 1 || k > 15) return null;
  return a === 0 || b === 0 || k === 15 ? P[0] : a === 1 || b === 1 || k === 14 ? P[1] : k > 10 ? P[2] : k === 6 && a === 3 ? "#ffffff" : k === 7 && a > 2 && a < 5 ? P[0] : P[3];
};
const potCorner = (a, b, P) => {
  const d = Math.hypot(a - 6, b - 6);
  if (d > 6.6) return null;
  return d > 5.6 ? P[0] : d > 4.4 ? (a + b < 12 ? P[1] : P[4]) : d > 3.4 ? P[0] : a === 5 && b === 5 ? "#ffffff" : d > 2.2 ? "#6b21a8" : "#b56bff";
};
// fundos: tijolo queimado, aço martelado e pedra roxa com pó de estrela
const bricks = (put) => {
  const T = ["#120b0b", "#241715", "#2e1d19", "#39241d", "#472c22"];
  for (let y = 0; y < 52; y++) for (let x = 0; x < 96; x++) {
    const row = Math.floor(y / 13);
    const u = (x + (row % 2) * 12) % 24;
    const n = Math.floor((x + (row % 2) * 12) / 24) % 4;
    const tone = 1 + Math.floor(hash(row, n, 61) * 3);
    put(x, y, y % 13 === 12 || u === 0 ? T[0] : y % 13 === 0 ? T[Math.min(4, tone + 1)] : T[Math.max(1, Math.min(4, tone + (hash(x, y, 62) < 0.1 ? -1 : 0)))]);
  }
};
const steel = (put) => {
  const T = ["#262e3b", "#2f3948", "#364254", "#415067"];
  for (let y = 0; y < 52; y++) for (let x = 0; x < 96; x++) {
    const v = hash(x >> 4, y, 63);
    let k = v < 0.2 ? 0 : v > 0.86 ? 2 : 1;
    // marcas redondas de marreta
    const [cx, cy] = [(Math.floor(x / 24) + 0.5) * 24 + (Math.floor(y / 26) % 2) * 8 - 4, (Math.floor(y / 26) + 0.5) * 26];
    const d = Math.hypot(x - cx, y - cy);
    if (d < 5) k = d > 3.8 ? (x + y < cx + cy ? 0 : 3) : k === 0 ? 1 : k;
    put(x, y, T[k]);
  }
};
const potion = (put) => {
  const T = ["#170d24", "#21132f", "#29183a", "#331f47"];
  for (let y = 0; y < 52; y++) for (let x = 0; x < 96; x++) {
    const row = Math.floor(y / 17.4);
    const u = (x + row * 13) % 32;
    const v = hash(x, y, 64);
    put(x, y, y % 17 === 16 || u === 0 ? T[0] : y % 17 === 0 ? T[3] : v < 0.12 ? T[1] : v > 0.994 ? "#8b5cf6" : T[2]);
  }
};
const FORGE = ["#0d0d11", "#8d95a3", "#5d6472", "#414753", "#2f343e", "#1f232a"];
const ANVIL = ["#111824", "#dbe5f2", "#a5b4c8", "#7c8ca3", "#5b6a80", "#3c485a"];
const POT = ["#0b0714", "#8a72b8", "#55437a", "#3b2d58", "#2a1f42", "#1b132c"];
const metalSlot = (edge, dark, base, light) => block(16, (d, x, y, m, k) => (d === 0 || k === 1 ? edge : y === 1 || x === 1 ? dark : y === m - 1 || x === m - 1 ? light : base));
const plate = (edge, hi, base, low) => block(16, (d, x, y, m, k) => (d === 0 || k === 1 ? edge : d === 1 ? (y === m - 1 || x === m - 1 ? low : hi) : base));
Object.assign(PIECES, {
  "forja-moldura": [122, 122, metalFrame(FORGE, forgeCorner)],
  "forja-parede": [96, 52, bricks],
  "forja-espaco": [16, 16, metalSlot("#0d0d11", "#1a1b21", "#30343e", "#6b7280")],
  "forja-papel": [16, 16, plate("#0d0d11", "#767f8f", "#454c59", "#2b3039")],
  "forja-botao": [16, 16, button(["#767f8f", "#4c5463", "#2f343e"])],
  "forja-botao-fogo": [16, 16, button(["#ffc069", "#e0671a", "#96390c"])],
  "bigorna-moldura": [122, 122, metalFrame(ANVIL, anvilCorner)],
  "bigorna-parede": [96, 52, steel],
  "bigorna-espaco": [16, 16, metalSlot("#111824", "#3c485a", "#64748b", "#b8c6d9")],
  "bigorna-papel": [16, 16, plate("#111824", "#c3d0e0", "#8495ab", "#5b6a80")],
  "bigorna-botao": [16, 16, button(["#c3d0e0", "#7c8ca3", "#4a586c"])],
  "bigorna-botao-aco": [16, 16, button(["#a9dcff", "#3d8fd0", "#1f5688"])],
  "caldeirao-moldura": [122, 122, metalFrame(POT, potCorner)],
  "caldeirao-parede": [96, 52, potion],
  "caldeirao-espaco": [16, 16, metalSlot("#0b0714", "#1b132c", "#3a2b57", "#7a62a8")],
  "caldeirao-papel": [16, 16, plate("#0b0714", "#7a62a8", "#46356a", "#2a1f42")],
  "caldeirao-botao": [16, 16, button(["#9a80cc", "#5e478c", "#3b2d58"])],
  "caldeirao-botao-pocao": [16, 16, button(["#b8f58a", "#55b340", "#2b6a28"])]
});
// livro do atril: capa de couro com costura e cantos de latão, e a folha de pergaminho
const leather = (put) => {
  const L = ["#1d0d0a", "#a4583a", "#84402a", "#6b3020", "#6b3020", "#5a2719", "#46200f", "#1d0d0a"];
  const G = ["#4a3006", "#fff0a8", "#e8b93c", "#b07d14"];
  for (let y = 0; y < 122; y++) for (let x = 0; x < 122; x++) {
    const d = Math.min(x, y, 121 - x, 121 - y);
    if (d >= 8 || (d === 0 && (x === 0 || x === 121) && (y === 0 || y === 121))) continue;
    const along = d === x || d === 121 - x ? y : x;
    put(x, y, d === 4 && (along - 13) % 6 < 3 ? "#e0b878" : hash(along >> 1, d, 71) < 0.12 && d > 0 && d < 7 ? L[Math.min(6, d + 1)] : L[d]);
  }
  [[0, 0, 1, 1], [121, 0, -1, 1], [0, 121, 1, -1], [121, 121, -1, -1]].forEach(([cx, cy, sx, sy]) => {
    for (let a = 0; a < 13; a++) for (let b = 0; b < 13 - a; b++) if (a + b > 0) put(cx + sx * a, cy + sy * b, a === 0 || b === 0 || a + b === 12 ? G[0] : a === 1 || b === 1 ? G[1] : a === 4 && b === 4 ? G[0] : a + b > 9 ? G[3] : G[2]);
  });
};
const parchment = (put) => {
  for (let y = 0; y < 52; y++) for (let x = 0; x < 96; x++) {
    const v = hash(x, y, 72);
    const w = hash(x >> 3, y >> 2, 73);
    put(x, y, v < 0.015 ? "#e0ca9a" : w < 0.16 ? "#f0dfb6" : w > 0.9 ? "#f8ebcb" : "#f4e6c2");
  }
};
Object.assign(PIECES, {
  "livro-moldura": [122, 122, leather],
  "livro-pagina": [96, 52, parchment],
  "livro-botao": [16, 16, button(["#c07a52", "#84402a", "#4f2415"])]
});
export const WINDOW_PIECES = Object.keys(PIECES);
export const windowSkin = (id, night) => `janelas/${id}${night ? "-noite" : ""}.png`;

// de noite a madeira esfria, como o resto do mapa
const NIGHT_PAPER = { "#f3e3bd": "#b9b3cf", "#fff7e0": "#d5d0e8", "#cdb07a": "#8d86aa" };
const cold = (hex) => {
  if (NIGHT_PAPER[hex]) return NIGHT_PAPER[hex];
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return `rgb(${Math.round(r * 0.58)}, ${Math.round(g * 0.6)}, ${Math.round(b * 0.72 + 22)})`;
};
// metal e couro só escurecem um pouco: azulados, perderiam a cor deles
const dusk = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[16, 8, 0].map((k) => Math.round(((n >> k) & 255) * 0.86)).join(", ")})`;
};
export function drawWindowPiece(id, night = false) {
  const [w, h, paint] = PIECES[id];
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  paint((x, y, col) => {
    g.clearRect(x, y, 1, 1);
    g.fillStyle = !night ? col : /^(forja|bigorna|caldeirao|livro)-/.test(id) ? dusk(col) : cold(col);
    g.fillRect(x, y, 1, 1);
  });
  return c;
}

const vars = {};
const urls = new Map(); // peças já viradas em imagem: "moldura|false" → PNG
const pieceUrl = (id, night) => {
  const k = `${id}|${Boolean(night)}`;
  if (!urls.has(k)) urls.set(k, drawWindowPiece(id, night).toDataURL("image/png"));
  return urls.get(k);
};
const ownPiece = (id, night) => [windowSkin(id, night), windowSkin(id, false)].find(hasSkin);
/** Peças que o segundo plano ainda pode adiantar (sceneWarm.js): [[peça, noite]…] */
export const missingPieces = () => [false, true].flatMap((n) => WINDOW_PIECES.filter((id) => !ownPiece(id, n) && !urls.has(`${id}|${n}`)).map((id) => [id, n]));
export const givePieces = (list) => Object.entries(list).forEach(([k, url]) => urls.has(k) || urls.set(k, url));
/** Variáveis de CSS com as texturas (--pw-ui-moldura, --pw-ui-espaco…). */
export function windowVars(night) {
  if (!vars[night])
    vars[night] = Object.fromEntries(
      WINDOW_PIECES.map((id) => {
        const own = ownPiece(id, night);
        return [`--pw-ui-${id}`, `url("${own ? skinUrl(own) : pieceUrl(id, night)}")`];
      })
    );
  return vars[night];
}
