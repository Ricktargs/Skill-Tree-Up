// =========================================================
// ACABAMENTO DO PERSONAGEM: o mesmo desenho e as mesmas cores, com o
// dobro de pixels. Cada célula vira 2 x 2 e os degraus ficam mais finos.
// Só nos personagens do código: os desenhados à mão ficam como foram feitos.
// =========================================================
import { GRID } from './Hero2D.js';

const W = (GRID.c1 - GRID.c0 + 1) * 2;
const H = (GRID.r1 - GRID.r0 + 1) * 2;
const full = (c) => (/^#[0-9a-f]{3}$/i.test(c) ? `#${[...c.slice(1)].map((x) => x + x).join('')}` : c);

/** Meias-células de uma parte: Map(y * W + x → cor). `rows` limita às linhas [de, até] da grade. */
export function fineCells(cells, part, rows = null) {
  const own = new Map();
  cells.forEach((cell, k) => {
    for (let v = cell; v; v = v.under) if (v.part === part) {
      const [c, r] = k.split(',').map(Number);
      own.set(r * 1000 + c, full(v.color));
      break;
    }
  });
  const big = new Map();
  const at = (c, r) => own.get(r * 1000 + c) || (cells.has(`${c},${r}`) ? 'outra' : '');
  own.forEach((e, k) => {
    const r = Math.round(k / 1000);
    if (rows && (r < rows[0] || r > rows[1])) return;
    const c = k - r * 1000;
    const [b, d, f, h] = [at(c, r - 1), at(c - 1, r), at(c + 1, r), at(c, r + 1)];
    const cut = b !== h && d !== f;
    const X = (c - GRID.c0) * 2;
    const Y = (r - GRID.r0) * 2;
    [[0, 0, d, b], [1, 0, f, b], [0, 1, d, h], [1, 1, f, h]].forEach(([i, j, p, q]) => {
      const col = cut && p === q && p !== 'outra' ? p : e;
      if (col) big.set((Y + j) * W + X + i, col);
    });
  });
  return big;
}

const made = new WeakMap();
/** Imagem (data URL) de uma parte já acabada; null onde não há tela (testes) ou se a parte não existe. */
export function fineImage(cells, part, rows = null) {
  if (typeof document === 'undefined') return null;
  let list = made.get(cells);
  if (!list) made.set(cells, (list = {}));
  const id = part + (rows ? rows.join('-') : '');
  if (id in list) return list[id];
  const px = fineCells(cells, part, rows);
  if (!px.size) return (list[id] = null);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }); // vai virar PNG: assim não espera a placa de vídeo
  if (!g) return (list[id] = null);
  px.forEach((col, k) => {
    g.fillStyle = col;
    g.fillRect(k % W, Math.floor(k / W), 1, 1);
  });
  return (list[id] = c.toDataURL());
}
