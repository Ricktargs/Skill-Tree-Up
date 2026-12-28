// =========================================================
// Desenhos dos ícones em pixel art dos itens, sem React (também roda em segundo plano:
// sceneWorker.js). O componente fica no pixelIcons.jsx.
// (as grades ficam em itemArt.js; peixes = os do lago).
// Uma imagem em public/skins/itens continua tendo prioridade.
// =========================================================
import { doubled } from './bigPixels.js';
import { paintItem } from './itemArt.js';
import { fishSprite } from './lake.js';
import { FISH_KIND } from './fishKinds.js';
import { bichoArt } from './waterSprites.js';
import { BICHOS } from '../lib/bichos.js';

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

// caranguejo, siri, mariscos, sapos e rãs: o desenho deles, centralizado
function bichoCells(id) {
  const a = bichoArt(id);
  const size = Math.max(24, a.w, a.h);
  const [ox, oy] = [Math.floor((size - a.w) / 2), Math.floor((size - a.h) / 2)];
  const cells = [];
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (a.get(x, y)) cells.push([x + ox, y + oy, a.get(x, y)]);
  return { size, cells };
}

// desenho pronto para usar: { size, cells: [x, y, cor] }. A gigante é a colheita dobrada, com contorno
const grids = new Map();
export function iconGrid(id) {
  if (grids.has(id)) return grids.get(id);
  const [kind, name] = String(id).split(':');
  let out = null;
  if (kind === 'fish' && FISH_KIND[name]) out = fishCells(FISH_KIND[name]);
  else if (kind === 'bicho' && BICHOS[name]) out = bichoCells(name);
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
/** O ícone numa tela, ampliado sem borrar, para ficar nítido em qualquer tamanho de quadradinho. */
export function drawIcon(id) {
  const ic = iconGrid(id);
  if (!ic) return null;
  const c = document.createElement('canvas');
  const k = ic.size > 40 ? 2 : 4;
  c.width = c.height = ic.size * k;
  drawItem(c.getContext('2d', { willReadFrequently: true }), id, k); // vai virar PNG: assim não espera a placa de vídeo
  return c;
}
export function iconUrl(id) {
  if (!urls.has(id)) urls.set(id, drawIcon(id).toDataURL('image/png'));
  return urls.get(id);
}
export const hasIconUrl = (id) => urls.has(id);
/** Ícones que vieram prontos do segundo plano (sceneWarm.js). */
export const giveIcons = (list) => Object.entries(list).forEach(([id, url]) => urls.has(id) || urls.set(id, url));
