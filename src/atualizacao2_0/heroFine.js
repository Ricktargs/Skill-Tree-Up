// =========================================================
// ACABAMENTO DO PERSONAGEM: o mesmo desenho e as mesmas cores, em pixel
// art de borda dura. Cada célula vira `n` x `n` pixels (número inteiro) e só
// o canto dos degraus é aparado: nada é alisado, em nenhum zoom.
// Só nos personagens do código: os desenhados à mão ficam como foram feitos.
// =========================================================
import { GRID } from './Hero2D.js';

const COLS = GRID.c1 - GRID.c0 + 1;
/** Linhas da imagem: uma a mais (vazia), para a altura dar um número inteiro de pixels. */
export const FINE_ROWS = GRID.r1 - GRID.r0 + 2;
const OTHER = -1; // célula de outra parte do corpo
// ordem em que as partes são desenhadas (a mesma do Hero2DView)
export const PARTS = ['wings', 'legL', 'legR', 'armL', 'body', 'armR', 'head'];

const known = new Map();
/** Cor "#abc" ou "#aabbcc" → número (nunca 0, que é o vazio). */
function num(color) {
  if (!known.has(color)) {
    const hex = /^#[0-9a-f]{3}$/i.test(color) ? [...color.slice(1)].map((x) => x + x).join('') : String(color).slice(1, 7);
    known.set(color, (parseInt(hex, 16) || 0) + 1);
  }
  return known.get(color);
}

/** A grade de uma parte: número da cor, 0 (vazio) ou OTHER. Ela continua uma célula por baixo da parte que vem na frente: assim não aparece emenda. */
function gridOf(cells, part) {
  const g = new Int32Array(COLS * FINE_ROWS);
  const under = [];
  const me = PARTS.indexOf(part);
  cells.forEach((cell, k) => {
    const [c, r] = k.split(',').map(Number);
    const i = (r - GRID.r0) * COLS + c - GRID.c0;
    g[i] = OTHER;
    for (let v = cell; v; v = v.under) if (v.part === part) {
      g[i] = num(v.color);
      break;
    }
    if (g[i] === OTHER && me >= 0 && PARTS.indexOf(cell.part) > me) under.push(i);
  });
  const more = [];
  under.forEach((i) => {
    const x = i % COLS;
    const from = [i - COLS, x ? i - 1 : -1, x < COLS - 1 ? i + 1 : -1, i + COLS].find((j) => j >= 0 && g[j] > 0);
    if (from !== undefined) more.push([i, g[from]]);
  });
  more.forEach(([i, v]) => (g[i] = v));
  return g;
}

/** Os pixels de uma parte, com `n` (inteiro) por célula: { w, h, data (RGBA) }. `rows` limita às linhas [de, até] da grade. */
export function finePixels(cells, part, rows = null, n = 2) {
  const g = gridOf(cells, part);
  const [w, h] = [COLS * n, FINE_ROWS * n];
  const data = new Uint8ClampedArray(w * h * 4);
  const q = Math.floor(n / 2); // tamanho do canto aparado
  const [from, to] = rows ? [Math.max(0, rows[0] - GRID.r0), rows[1] - GRID.r0] : [0, FINE_ROWS - 1];
  for (let r = from; r <= to; r++) for (let c = 0; c < COLS; c++) {
    const i = r * COLS + c;
    const e = g[i];
    if (e === OTHER) continue;
    const b = r ? g[i - COLS] : 0;
    const d = c ? g[i - 1] : 0;
    const f = c < COLS - 1 ? g[i + 1] : 0;
    const j = r < FINE_ROWS - 1 ? g[i + COLS] : 0;
    // o canto pega a cor dos dois vizinhos quando eles são iguais
    const cut = b !== j && d !== f;
    const corner = (p, v) => (cut && p === v && p !== OTHER ? p : e);
    const [tl, tr, bl, br] = [corner(d, b), corner(f, b), corner(d, j), corner(f, j)];
    if (!(e || tl || tr || bl || br)) continue;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const up = y < q;
      const low = y >= n - q;
      const v = (x < q ? (up ? tl : low ? bl : e) : x >= n - q ? (up ? tr : low ? br : e) : e) - 1;
      if (v < 0) continue;
      const o = ((r * n + y) * w + c * n + x) * 4;
      data[o] = v >> 16;
      data[o + 1] = (v >> 8) & 255;
      data[o + 2] = v & 255;
      data[o + 3] = 255;
    }
  }
  return { w, h, data };
}

const made = new WeakMap(); // células → Map(nome → endereço)
const KEEP = 60; // partes guardadas por personagem: mudando o zoom, as mais antigas saem
function keep(cells, id, build) {
  if (typeof document === 'undefined') return null;
  let list = made.get(cells);
  if (!list) made.set(cells, (list = new Map()));
  if (!list.has(id)) {
    list.set(id, build());
    if (list.size > KEEP) list.delete(list.keys().next().value);
  }
  return list.get(id);
}
function toUrl(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); // vai virar PNG: assim não espera a placa de vídeo
  if (!g) return null;
  paint(g);
  return c.toDataURL();
}
const has = (cells, part) => [...cells.values()].some((cell) => { for (let v = cell; v; v = v.under) if (v.part === part) return true; return false; });

/** Imagem (data URL) de uma parte já acabada; null onde não há tela (testes) ou se a parte não existe. */
export const fineImage = (cells, part, rows = null, n = 2) =>
  keep(cells, `${part}|${rows || ''}|${n}`, () => {
    if (!has(cells, part)) return null;
    const { w, h, data } = finePixels(cells, part, rows, n);
    return toUrl(w, h, (g) => g.putImageData(new ImageData(data, w, h), 0, 0));
  });
/** O mesmo sem o acabamento, com um pixel por célula: os desenhados à mão ficam como foram feitos. */
export const plainImage = (cells, part, rows = null) =>
  keep(cells, `${part}|${rows || ''}|liso`, () => {
    const px = [];
    cells.forEach((cell, k) => {
      const [c, r] = k.split(',').map(Number);
      if (cell.part === part && (!rows || (r >= rows[0] && r <= rows[1]))) px.push([c - GRID.c0, r - GRID.r0, cell.color]);
    });
    return px.length ? toUrl(COLS, FINE_ROWS, (g) => px.forEach(([x, y, color]) => { g.fillStyle = color; g.fillRect(x, y, 1, 1); })) : null;
  });
/** As pálpebras: [{ c, r, color }]. */
export const lidsImage = (lids) => plainImage(new Map(lids.map((l) => [`${l.c},${l.r}`, { part: 'lids', color: l.color }])), 'lids');
