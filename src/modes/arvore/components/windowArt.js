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
export function drawWindowPiece(id, night = false) {
  const [w, h, paint] = PIECES[id];
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  paint((x, y, col) => {
    g.clearRect(x, y, 1, 1);
    g.fillStyle = night ? cold(col) : col;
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
