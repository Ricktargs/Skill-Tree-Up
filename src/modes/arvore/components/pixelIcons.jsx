// =========================================================
// Ícones em pixel art dos itens (desenhos em itemArt.js; peixes = os do lago).
// Uma imagem em public/skins/itens continua tendo prioridade.
// =========================================================
import React from 'react';
import { doubled } from './bigPixels.js';
import { paintItem } from './itemArt.js';
import { fishSprite } from './lake.js';
import { FISH_KIND } from './fishKinds.js';

const EDGE = '#24160d';
// o mesmo peixe que nada no lago, centralizado no quadrado
function fishCells(kind) {
  const c = fishSprite(kind, false, 0);
  const { data, width: w, height: h } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
  let cells = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3] > 40) cells.push([x, y, `rgb(${data[i]}, ${data[i + 1]}, ${data[i + 2]})`]);
    }
  const xs = cells.map((q) => q[0]);
  const ys = cells.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const size = Math.max(24, x1 - x0 + 1, y1 - y0 + 1);
  const ox = Math.floor((size - (x1 - x0 + 1)) / 2) - x0;
  const oy = Math.floor((size - (y1 - y0 + 1)) / 2) - y0;
  return { size, cells: cells.map(([x, y, col]) => [x + ox, y + oy, col]) };
}

// desenho pronto para usar: { size, cells: [x, y, cor] }. A gigante é a colheita dobrada, com contorno
const grids = new Map();
export function iconGrid(id) {
  if (grids.has(id)) return grids.get(id);
  const [kind, name] = String(id).split(':');
  let out = null;
  if (kind === 'fish' && FISH_KIND[name]) out = fishCells(FISH_KIND[name]);
  else {
    const it = paintItem(kind === 'big' ? `crop:${name}` : id);
    if (it) {
      const { n, get } = it;
      const rows = kind === 'big' ? doubled(n, n, get, EDGE) : Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => get(x, y)));
      out = { size: rows.length, cells: rows.flatMap((row, y) => row.map((col, x) => col && [x, y, col]).filter(Boolean)) };
    }
  }
  grids.set(id, out);
  return out;
}
/** Pinta o item num canvas, com cada quadradinho valendo `k` pixels. */
export function drawItem(g, id, k = 1) {
  iconGrid(id).cells.forEach(([x, y, col]) => {
    g.fillStyle = col;
    g.fillRect(x * k, y * k, k, k);
  });
}
const urls = new Map();
export function iconUrl(id) {
  if (!urls.has(id)) {
    const ic = iconGrid(id);
    const c = document.createElement('canvas');
    // ampliado sem borrar, para ficar nítido em qualquer tamanho de quadradinho
    const k = ic.size > 40 ? 2 : 4;
    c.width = c.height = ic.size * k;
    drawItem(c.getContext('2d'), id, k);
    urls.set(id, c.toDataURL('image/png'));
  }
  return urls.get(id);
}

/** Ícone em pixel do item (ou null se não tiver desenho). */
export function PixelIcon({ id, className = '' }) {
  if (!iconGrid(id)) return null;
  return <img className={`pw-px-icon ${String(id).startsWith('big:') ? 'big' : ''} ${className}`} src={iconUrl(id)} alt="" aria-hidden="true" draggable={false} />;
}
export const hasPixelIcon = (id) => Boolean(iconGrid(id));
