// =========================================================
// 🟦 QUADRO DIGITAL (Q) — tela infinita, simples e limpa
// Desenhar à mão, formas, setas, textos, notinhas e imagens num quadro
// sem fim. Fundo: pontilhado (padrão), grade, linhas ou liso.
// Segue o modo noturno/diurno do programa.
//
// Mover o quadro: arrastar no vazio (ou botão do meio / espaço / ✋)
// Zoom: rodinha do mouse (ou pinça no celular)
// Shift + arrastar no vazio: selecionar vários
// =========================================================
import React, { Suspense, lazy, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSaveLater } from '../../shared/useSaveLater.js';
import { IS_TOUCH } from '../../shared/touch.js';
import { useActiveProfileId } from '../../shared/activeProfile.js';
import WindowSizes from '../../shared/WindowSizes.jsx';
import { normalizeChart, renderChart, setOrient, stretch } from '../../shared/charts/chartCore.js';
import ChartBar from '../../shared/charts/ChartBar.jsx';
import { sourceOf } from '../../shared/charts/chartDates.js';
import { chartName, listCharts, newerChart, stampChart } from '../../shared/charts/chartLinks.js';
const ChartEditor = lazy(() => import('../../shared/charts/ChartEditor.jsx'));
import { useIsMobile, useWindowSizes } from '../../shared/useFloatingWindow.js';
import { useUiTheme, toggleDark } from '../../shared/uiTheme.js';
import { setQuadroOpen, setQuadroKeyHandler } from '../../shared/quadroPanel.js';
import { ask, askText } from '../../shared/Dialog.jsx';
import { useNeuronios } from '../neuronios/store.js';
import { setKanbanOpen } from '../../shared/kanbanPanel.js';
import { setNotesPanelOpen, toggleNotesPanel } from '../../shared/notesPanel.js';
import { raiseWindow } from '../../shared/windowManager.js';
import { addQuadroRef, sendToQuadroRef, showHiddenQuadroRefs, useQuadroRefs } from '../../shared/quadroRefs.js';

// Kanban dentro do quadro: o MESMO quadro do Kanban (mudou aqui, muda lá na hora)
import { KanbanBoard, KbLayerHost } from '../neuronios/Kanban.jsx';
// cortar imagem: o mesmo editor das notas
const ImageStudio = lazy(() => import('../neuronios/ImageStudio.jsx'));
import { sfx } from '../arvore/lib/sound.js';
import './quadro.css';
import { rotinasSheetInner } from '../../rotinas/sheetHtml.js';
import { openRotinasSheet, useRotinas } from '../../rotinas/rotinasStore.js';
import Ic, { iconPath } from './QdIcon.jsx';
import { choose } from '../../shared/Dialog.jsx';
import { tx as trad } from '../../i18n/index.jsx';

export const keyFor = (pid) => `orbe-quadro-v1__${pid || 'default'}`;
const uid = () => `q${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const INKS = ['#000000', '#e03131', '#f08c00', '#2f9e44', '#1971c2', '#9c36b5', 'ink'];
// marcador de texto: cores de marca-texto (amarelo é o padrão)
const MARKS = ['#ffd43b', '#69db7c', '#f783ac', '#74c0fc', '#ffa94d', '#b197fc'];
const STICKY = ['#ffec99', '#ffc9c9', '#a5d8ff', '#b2f2bb', '#e5dbff'];
const SIZES = [2, 4, 8];
const BGS = [
  ['dots', 'Pontilhado'],
  ['grid', 'Grade'],
  ['lines', 'Linhas'],
  ['plain', 'Liso']
];
const TOOLS = [
  ['select', 'select', 'Selecionar (V)', 'v'],
  ['hand', 'hand', 'Mover o quadro (H)', 'h'],
  ['pen', 'pen', 'Caneta (C)', 'c'],
  ['marker', 'marker', 'Marcador de texto (M)', 'm'],
  ['lasso', 'lasso', 'Laço: contorne para escolher (L)', 'l'],
  ['rect', 'rect', 'Retângulo (R)', 'r'],
  ['ellipse', 'ellipse', 'Elipse (O)', 'o'],
  ['arrow', 'arrow', 'Seta (A)', 'a'],
  ['text', 'text', 'Texto (T)', 't'],
  ['sticky', 'sticky', 'Notinha (B)', 'b'],
  ['eraser', 'eraser', 'Borracha (E)', 'e']
];
const FONT = "'Segoe UI', system-ui, sans-serif";
// fontes dos textos e notinhas
const FONTS = [
  ['sans', 'Padrão', FONT],
  ['serif', 'Serifa', "Georgia, 'Times New Roman', serif"],
  ['mono', 'Máquina', "Consolas, 'Courier New', monospace"],
  ['hand', 'À mão', "'Segoe Print', 'Comic Sans MS', 'Bradley Hand', cursive"],
  ['round', 'Arredondada', "'Trebuchet MS', 'Arial Rounded MT Bold', 'Varela Round', sans-serif"]
];
const fontOf = (it) => (FONTS.find((f) => f[0] === (it && it.font)) || FONTS[0])[2];
const FILLS = [null, '#ffec99', '#ffc9c9', '#a5d8ff', '#b2f2bb', '#e5dbff', '#ced4da'];

// { boards: [{ id, name, items, view, bg }], activeId }
// (o formato antigo, de um quadro só, vira o "Quadro 1")
export const loadAll = (pid) => {
  let v = null;
  try {
    v = JSON.parse(localStorage.getItem(keyFor(pid)) || 'null');
  } catch {
    v = null;
  }
  if (v && Array.isArray(v.boards) && v.boards.length) {
    const activeId = v.boards.some((b) => b.id === v.activeId) ? v.activeId : v.boards[0].id;
    return { boards: v.boards, activeId };
  }
  const first = { id: uid(), name: 'Quadro 1', items: (v && Array.isArray(v.items) && v.items) || [], view: (v && v.view) || null, bg: (v && v.bg) || 'dots' };
  return { boards: [first], activeId: first.id };
};
const centerView = () => ({ x: window.innerWidth / 2, y: window.innerHeight / 2, z: 1 });
// tipos de caneta
const PEN_KINDS = [
  ['pen', 'pen', 'Caneta'],
  ['brush', 'brush', 'Pincel (afina nas pontas)'],
  ['pencil', 'pencil', 'Lápis'],
  ['dash', 'dash', 'Tracejada'],
  ['dot', 'dot', 'Pontilhada'],
  ['neon', 'neon', 'Neon (brilha)']
];
// formas (o retângulo vira as outras; a elipse é a dela)
const SHAPES = [
  ['rect', 'rect', 'Retângulo'],
  ['round', 'round', 'Retângulo arredondado'],
  ['ellipse', 'ellipse', 'Círculo / elipse'],
  ['triangle', 'triangle', 'Triângulo'],
  ['diamond', 'diamond', 'Losango'],
  ['hexagon', 'hexagon', 'Hexágono'],
  ['star', 'star', 'Estrela'],
  ['heart', 'heart', 'Coração'],
  ['cloud', 'cloud', 'Nuvem / balão']
];
// pontas da seta
const HEADS = [
  ['end', 'endHead', 'Ponta no fim'],
  ['both', 'bothHeads', 'Ponta nos dois lados'],
  ['none', 'line', 'Sem ponta (linha)']
];
// contorno de cada forma dentro da caixa
const shapePath = (kind, b) => {
  const { x, y, w, h } = b;
  const P = (pts) => `M${pts.map((q) => `${q[0]} ${q[1]}`).join(' L')}Z`;
  if (kind === 'triangle') return P([[x + w / 2, y], [x + w, y + h], [x, y + h]]);
  if (kind === 'diamond') return P([[x + w / 2, y], [x + w, y + h / 2], [x + w / 2, y + h], [x, y + h / 2]]);
  if (kind === 'hexagon') return P([[x + w * 0.25, y], [x + w * 0.75, y], [x + w, y + h / 2], [x + w * 0.75, y + h], [x + w * 0.25, y + h], [x, y + h / 2]]);
  if (kind === 'star') {
    const pts = [];
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 0.42 : 1;
      pts.push([x + w / 2 + Math.cos(a) * (w / 2) * r, y + h / 2 + Math.sin(a) * (h / 2) * r + (h * 0.05)]);
    }
    return P(pts);
  }
  if (kind === 'heart') {
    const cx = x + w / 2;
    return `M${cx} ${y + h * 0.28} C${cx} ${y} ${x} ${y} ${x} ${y + h * 0.3} C${x} ${y + h * 0.6} ${cx} ${y + h * 0.8} ${cx} ${y + h} C${cx} ${y + h * 0.8} ${x + w} ${y + h * 0.6} ${x + w} ${y + h * 0.3} C${x + w} ${y} ${cx} ${y} ${cx} ${y + h * 0.28}Z`;
  }
  if (kind === 'cloud') {
    // balão de fala com rabinho
    const r = Math.min(w, h) * 0.18;
    const bh = h * 0.8;
    return `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + bh - r} Q${x + w} ${y + bh} ${x + w - r} ${y + bh} H${x + w * 0.42} L${x + w * 0.22} ${y + h} L${x + w * 0.28} ${y + bh} H${x + r} Q${x} ${y + bh} ${x} ${y + bh - r} V${y + r} Q${x} ${y} ${x + r} ${y}Z`;
  }
  return null;
};
// ponto dentro do laço (polígono)
const inPoly = (x, y, poly) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi) inside = !inside;
  }
  return inside;
};
// cs: quanto vale 1 ponto do desenho no quadro (letras). Mais estreito com o mesmo cs = itens mais juntos
const drawnChart = (it) => {
  const zoom = it.cs ? (640 * it.cs) / it.w : 1;
  return renderChart(it.chart, { zoom, full: Math.min(1, zoom) });
};
// nome de cada coisa na lista de camadas
const LAYER_NAMES = { pen: 'Desenho', rect: 'Forma', ellipse: 'Elipse', arrow: 'Seta', text: 'Texto', sticky: 'Notinha', image: 'Imagem', kanban: 'Kanban', link: 'Ligação', chart: 'Gráfico', rotinas: 'Planilha de Rotinas' };
const layerName = (it) => {
  if (it.name) return it.name;
  if (it.type === 'pen' && it.hl) return trad('Marcador');
  if (it.type === 'rect' && it.kind) {
    const sh = SHAPES.find((x) => x[0] === it.kind);
    if (sh) return sh[2];
  }
  const base = LAYER_NAMES[it.type] || it.type;
  const t = String(it.text || '').trim().split('\n')[0];
  return t ? `${base} · ${t.slice(0, 22)}` : base;
};

const ARROWS = [
  ['straight', 'arrow', 'Seta reta'],
  ['curve', 'curve', 'Seta curva'],
  ['elbow', 'elbow', 'Seta em ângulo (quadrada)']
];

// medir texto (largura das linhas) para a caixa do texto
let measureCtx = null;
const measure = (text, size, font = FONT) => {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  measureCtx.font = `600 ${size}px ${font}`;
  const lines = String(text || '').split('\n');
  const w = Math.max(...lines.map((l) => measureCtx.measureText(l || ' ').width));
  return { w: Math.ceil(w + 4), h: Math.ceil(lines.length * size * 1.3) };
};

// pontas das linhas de ligação (calculadas a cada desenho)
const linkEnds = new Map();
// ponto da borda da caixa b na direção de (tx, ty)
const edgePoint = (b, tx, ty) => {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const dx = tx - cx;
  const dy = ty - cy;
  if (!dx && !dy) return [cx, cy];
  const k = Math.min(Math.abs(dx) > 1e-6 ? b.w / 2 / Math.abs(dx) : Infinity, Math.abs(dy) > 1e-6 ? b.h / 2 / Math.abs(dy) : Infinity);
  return [cx + dx * k, cy + dy * k];
};
export const linkGeom = (link, byId) => {
  const a = byId.get(link.from);
  const b = byId.get(link.to);
  if (!a || !b) return null;
  const A = bbox(a);
  const B = bbox(b);
  const [x1, y1] = edgePoint(A, B.x + B.w / 2, B.y + B.h / 2);
  const [x2, y2] = edgePoint(B, A.x + A.w / 2, A.y + A.h / 2);
  const g = { x1, y1, x2, y2 };
  linkEnds.set(link.id, g);
  return g;
};
export function LinkLine({ link, byId }) {
  const g = linkGeom(link, byId);
  if (!g) return null;
  const stroke = colorOf(link.color);
  const w = link.size || 2;
  return (
    <g data-id={link.id} className="qd-link">
      <line x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} stroke="transparent" strokeWidth={w + 12} />
      <line x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} stroke={stroke} strokeWidth={w} strokeLinecap="round" />
      <circle cx={g.x1} cy={g.y1} r={w + 1.5} fill={stroke} />
      <circle cx={g.x2} cy={g.y2} r={w + 1.5} fill={stroke} />
    </g>
  );
}
const LINKABLE = ['image', 'sticky', 'rect', 'ellipse', 'text', 'chart'];

export const bbox = (it) => {
  if (it.type === 'link') {
    const g = linkEnds.get(it.id);
    return g ? { x: Math.min(g.x1, g.x2), y: Math.min(g.y1, g.y2), w: Math.abs(g.x2 - g.x1), h: Math.abs(g.y2 - g.y1) } : { x: 0, y: 0, w: 0, h: 0 };
  }
  if (it.type === 'pen') {
    let x1 = Infinity;
    let y1 = Infinity;
    let x2 = -Infinity;
    let y2 = -Infinity;
    it.points.forEach(([x, y]) => {
      x1 = Math.min(x1, x);
      y1 = Math.min(y1, y);
      x2 = Math.max(x2, x);
      y2 = Math.max(y2, y);
    });
    const p = (it.size || 2) / 2;
    return { x: x1 - p, y: y1 - p, w: x2 - x1 + p * 2, h: y2 - y1 + p * 2 };
  }
  if (it.type === 'arrow') {
    let x1 = Math.min(it.x1, it.x2);
    let y1 = Math.min(it.y1, it.y2);
    let x2 = Math.max(it.x1, it.x2);
    let y2 = Math.max(it.y1, it.y2);
    if (it.shape === 'curve') {
      // o ponto mais longe da curva fica na metade do caminho até o ponto de controle
      const [qx, qy] = curveControl(it);
      const cx = (it.x1 + it.x2) / 4 + qx / 2;
      const cy = (it.y1 + it.y2) / 4 + qy / 2;
      x1 = Math.min(x1, cx);
      y1 = Math.min(y1, cy);
      x2 = Math.max(x2, cx);
      y2 = Math.max(y2, cy);
    }
    if (it.shape === 'elbow') {
      elbowPoints(it).forEach(([px, py]) => {
        x1 = Math.min(x1, px);
        y1 = Math.min(y1, py);
        x2 = Math.max(x2, px);
        y2 = Math.max(y2, py);
      });
    }
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  if (it.type === 'text') {
    const m = measure(it.text, it.fs || 24, fontOf(it));
    return { x: it.x, y: it.y, w: m.w, h: m.h };
  }
  return { x: Math.min(it.x, it.x + it.w), y: Math.min(it.y, it.y + it.h), w: Math.abs(it.w), h: Math.abs(it.h) };
};
const moveItem = (it, dx, dy) => {
  if (it.type === 'link') return it; // a linha segue as pontas sozinha
  if (it.type === 'pen') return { ...it, points: it.points.map(([x, y]) => [x + dx, y + dy]) };
  if (it.type === 'arrow') return { ...it, x1: it.x1 + dx, y1: it.y1 + dy, x2: it.x2 + dx, y2: it.y2 + dy };
  return { ...it, x: it.x + dx, y: it.y + dy };
};
// Ctrl+T (transformar): aumenta/diminui a partir do ponto (ox, oy)
const scaleItem = (it, ox, oy, k) => {
  const X = (x) => ox + (x - ox) * k;
  const Y = (y) => oy + (y - oy) * k;
  if (it.type === 'link') return it;
  if (it.type === 'pen') return { ...it, points: it.points.map(([x, y, p]) => [X(x), Y(y), p]), size: Math.max(0.5, (it.size || 2) * k) };
  if (it.type === 'arrow') return { ...it, x1: X(it.x1), y1: Y(it.y1), x2: X(it.x2), y2: Y(it.y2), size: Math.max(0.5, (it.size || 2) * k), ...(it.cdx != null ? { cdx: it.cdx * k, cdy: it.cdy * k } : {}), ...(it.mo != null ? { mo: it.mo * k } : {}) };
  const out = { ...it, x: X(it.x), y: Y(it.y) };
  if (it.w != null) out.w = Math.max(4, it.w * k);
  if (it.h != null) out.h = Math.max(4, it.h * k);
  if (it.cs) out.cs = it.cs * k; // gráfico: as letras crescem junto
  if (it.type === 'text') out.fs = clamp((it.fs || 24) * k, 4, 600);
  if (it.type === 'sticky') out.fs = clamp((it.fs || 18) * k, 4, 300);
  if ((it.type === 'rect' || it.type === 'ellipse') && it.size) out.size = Math.max(0.5, it.size * k);
  return out;
};
// Notinha (post-it) é uma moldura: o que está em cima dela (texto, foto,
// desenho) vai junto ao mover, duplicar ou apagar
const withContents = (ids, list) => {
  const out = new Set(ids);
  list.forEach((st, si) => {
    if (st.type !== 'sticky' || !ids.includes(st.id)) return;
    const sb = bbox(st);
    list.forEach((it, i) => {
      if (i <= si || it.type === 'kanban') return;
      const b = bbox(it);
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      if (cx >= sb.x && cx <= sb.x + sb.w && cy >= sb.y && cy <= sb.y + sb.h) out.add(it.id);
    });
  });
  return [...out];
};
// o item encosta no retângulo de seleção? (pelo formato real dele)
const inRect = (x, y, m) => x >= m.x && x <= m.x + m.w && y >= m.y && y <= m.y + m.h;
const touchesRect = (it, m) => {
  const b = bbox(it);
  if (b.x > m.x + m.w || b.x + b.w < m.x || b.y > m.y + m.h || b.y + b.h < m.y) return false;
  if (it.type === 'pen') {
    const pts = it.points;
    for (let i = 0; i < pts.length; i += 1) {
      if (inRect(pts[i][0], pts[i][1], m)) return true;
      // trecho entre dois pontos que atravessa o retângulo
      if (i && segHitsRect(pts[i - 1], pts[i], m)) return true;
    }
    return false;
  }
  if (it.type === 'arrow') {
    const steps = 24;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      let x;
      let y;
      if (it.shape === 'curve') {
        const [cx, cy] = curveControl(it);
        x = (1 - t) * (1 - t) * it.x1 + 2 * (1 - t) * t * cx + t * t * it.x2;
        y = (1 - t) * (1 - t) * it.y1 + 2 * (1 - t) * t * cy + t * t * it.y2;
      } else if (it.shape === 'elbow') {
        const pts = elbowPoints(it);
        const segs = pts.length - 1;
        const k = Math.min(segs - 1, Math.floor(t * segs));
        const u = t * segs - k;
        x = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * u;
        y = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * u;
      } else {
        x = it.x1 + (it.x2 - it.x1) * t;
        y = it.y1 + (it.y2 - it.y1) * t;
      }
      if (inRect(x, y, m)) return true;
    }
    return false;
  }
  return true; // formas, textos, notinhas, imagens, Kanban: a caixa é o tamanho real
};
const segHitsRect = (a, b, m) => {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6);
  for (let i = 1; i < n; i += 1) {
    const t = i / n;
    if (inRect(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, m)) return true;
  }
  return false;
};
const normalize = (it) => (it.w != null && (it.w < 0 || it.h < 0) ? { ...it, x: Math.min(it.x, it.x + it.w), y: Math.min(it.y, it.y + it.h), w: Math.abs(it.w), h: Math.abs(it.h) } : it);

// caminho suave da caneta
const penPath = (pts) => {
  if (!pts.length) return '';
  if (pts.length < 3) return `M${pts[0][0]} ${pts[0][1]} ${pts.map(([x, y]) => `L${x} ${y}`).join(' ')}`;
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i += 1) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[i + 1];
    d += ` Q${x} ${y} ${(x + nx) / 2} ${(y + ny) / 2}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L${last[0]} ${last[1]}`;
};
// passa uma curva suave pelos pontos
const curveThrough = (pts) => {
  let d = '';
  for (let i = 1; i < pts.length - 1; i += 1) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[i + 1];
    d += ` Q${x.toFixed(2)} ${y.toFixed(2)} ${((x + nx) / 2).toFixed(2)} ${((y + ny) / 2).toFixed(2)}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L${last[0].toFixed(2)} ${last[1].toFixed(2)}`;
};
// contorno do traço com a grossura de cada ponto (pressão da caneta)
const pressureOutline = (pts, size) => {
  const r = pts.map((p) => Math.max(0.35, (size / 2) * clamp((p[2] ?? 0.5) * 2, 0.12, 2)));
  if (pts.length === 1) {
    const [x, y] = pts[0];
    return `M${x - r[0]} ${y} a${r[0]} ${r[0]} 0 1 0 ${r[0] * 2} 0 a${r[0]} ${r[0]} 0 1 0 ${-r[0] * 2} 0Z`;
  }
  const L = [];
  const R = [];
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / len;
    const ny = (b[0] - a[0]) / len;
    L.push([pts[i][0] + nx * r[i], pts[i][1] + ny * r[i]]);
    R.push([pts[i][0] - nx * r[i], pts[i][1] - ny * r[i]]);
  }
  const RR = R.reverse();
  const re = r[r.length - 1];
  const rs = r[0];
  return `M${L[0][0].toFixed(2)} ${L[0][1].toFixed(2)}${curveThrough(L)} A${re} ${re} 0 0 1 ${RR[0][0].toFixed(2)} ${RR[0][1].toFixed(2)}${curveThrough(RR)} A${rs} ${rs} 0 0 1 ${L[0][0].toFixed(2)} ${L[0][1].toFixed(2)}Z`;
};
// caminho da seta conforme o formato (reta, curva, em ângulo) + direção da ponta
const arrowGeom = (it) => {
  const { x1, y1, x2, y2 } = it;
  if (it.shape === 'curve') {
    const [cx, cy] = curveControl(it);
    return { d: `M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}`, ang: Math.atan2(y2 - cy, x2 - cx) };
  }
  if (it.shape === 'elbow') {
    const pts = elbowPoints(it);
    const a = pts[pts.length - 2];
    const b = pts[pts.length - 1];
    return { d: `M${pts.map((p) => `${p[0]} ${p[1]}`).join(' L')}`, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  }
  return { d: `M${x1} ${y1} L${x2} ${y2}`, ang: Math.atan2(y2 - y1, x2 - x1) };
};

// escolhe a direção da seta curva / em ângulo (tira o ajuste feito à mão)
const arrowDir = (i, dir) => {
  const { cdx, cdy, mt, mo, ...rest } = i;
  if (i.shape === 'curve') return { ...rest, bend: dir };
  // ângulo: sai para o lado escolhido; se o destino fica do outro lado, dá a volta
  const v = dir === 'up' || dir === 'down';
  const out = { ...rest, orient: v ? 'v' : 'h' };
  const away = 40;
  if (dir === 'right' && i.x2 < i.x1) out.mo = Math.max(i.x1, i.x2) + away - (i.x1 + i.x2) / 2;
  if (dir === 'left' && i.x2 > i.x1) out.mo = Math.min(i.x1, i.x2) - away - (i.x1 + i.x2) / 2;
  if (dir === 'down' && i.y2 < i.y1) out.mo = Math.max(i.y1, i.y2) + away - (i.y1 + i.y2) / 2;
  if (dir === 'up' && i.y2 > i.y1) out.mo = Math.min(i.y1, i.y2) - away - (i.y1 + i.y2) / 2;
  if (out.mo != null) out.mt = 0.5;
  return out;
};
// direção da ponta do começo (para a seta com duas pontas)
const arrowStartAng = (it) => {
  if (it.shape === 'curve') {
    const [cx, cy] = curveControl(it);
    return Math.atan2(cy - it.y1, cx - it.x1);
  }
  if (it.shape === 'elbow') {
    const pts = elbowPoints(it);
    return Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]);
  }
  return Math.atan2(it.y2 - it.y1, it.x2 - it.x1);
};

// Rola o Kanban do quadro: primeiro a lista que estiver embaixo do mouse
// (subir/descer), e quando não dá mais, as colunas para os lados
const scrollKanban = (kbEl, target, dy, dx) => {
  const body = kbEl.querySelector('.qd-kb-body');
  let el = target;
  let vert = null;
  while (el && el !== kbEl) {
    const cs = getComputedStyle(el);
    if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) {
      const canDown = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
      const canUp = el.scrollTop > 0;
      if ((dy > 0 && canDown) || (dy < 0 && canUp)) {
        vert = el;
        break;
      }
    }
    el = el.parentElement;
  }
  const cols = kbEl.querySelector('.kb-columns') || body;
  if (vert) vert.scrollTop += dy;
  else if (cols) cols.scrollLeft += dy;
  if (dx && cols) cols.scrollLeft += dx;
};

// Seta curva: para onde a curva "barriga" (← ↑ → ↓ no teclado; sem escolha: de lado)
const BEND = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
function curveControl(it, k = 0.28) {
  const { x1, y1, x2, y2 } = it;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  if (it.cdx != null) return [mx + it.cdx, my + it.cdy];
  if (it.bend && BEND[it.bend]) return [mx + BEND[it.bend][0] * len * k * 1.4, my + BEND[it.bend][1] * len * k * 1.4];
  return [mx + (-(y2 - y1) / len) * len * k, my + ((x2 - x1) / len) * len * k];
}
// Seta em ângulo: deitada (← →: anda de lado primeiro) ou em pé (↑ ↓: sobe/desce primeiro)
function elbowPoints(it) {
  const { x1, y1, x2, y2 } = it;
  if (it.orient === 'v') {
    if (Math.abs(y2 - y1) < 1 && it.mo == null) return [[x1, y1], [x2, y2]];
    const my = y1 + (y2 - y1) * (it.mt ?? 0.5) + (it.mo || 0);
    return [[x1, y1], [x1, my], [x2, my], [x2, y2]];
  }
  if (Math.abs(x2 - x1) < 1 && it.mo == null) return [[x1, y1], [x2, y2]];
  const mx = x1 + (x2 - x1) * (it.mt ?? 0.5) + (it.mo || 0);
  return [[x1, y1], [mx, y1], [mx, y2], [x2, y2]];
}

const colorOf = (c) => (c === 'ink' || !c ? 'var(--qd-ink)' : c);

// 📋 Planilha de Rotinas no quadro: sempre com as rotinas de agora (duplo clique abre nas Rotinas)
function QdRotinas({ it }) {
  const { data } = useRotinas();
  return (
    <g data-id={it.id}>
      <foreignObject x={it.x} y={it.y} width={Math.max(1, it.w)} height={Math.max(1, it.h)}>
        <div className="qd-rotinas-box" style={{ width: '100%', height: '100%', boxSizing: 'border-box', margin: 0 }} dangerouslySetInnerHTML={{ __html: rotinasSheetInner(it.mode, data.routines) }} />
      </foreignObject>
    </g>
  );
}

// memo: ao mover ou dar zoom, os itens são os mesmos e não precisam ser refeitos
export const Item = memo(function Item({ it, editing }) {
  const stroke = colorOf(it.color);
  if (it.type === 'pen' && it.hl) {
    const d = penPath(it.points);
    return (
      <g data-id={it.id} className="qd-hl">
        <path d={d} fill="none" stroke="transparent" strokeWidth={(it.size || 18) + 8} strokeLinecap="round" strokeLinejoin="round" />
        <path d={d} fill="none" stroke={it.color || MARKS[0]} strokeOpacity={0.45} strokeWidth={it.size || 18} strokeLinecap={it.tip === 'square' ? 'square' : 'round'} strokeLinejoin={it.tip === 'square' ? 'miter' : 'round'} />
      </g>
    );
  }
  if (it.type === 'pen' && it.kind && it.kind !== 'pen') {
    const d = penPath(it.points);
    const w = it.size || 2;
    const hit = <path d={d} fill="none" stroke="transparent" strokeWidth={w + 12} strokeLinecap="round" strokeLinejoin="round" />;
    if (it.kind === 'brush') {
      // pincel: afina no começo e no fim (mesmo com mouse), e segue a força da caneta
      const n = it.points.length;
      const pts = it.points.map((q, i) => {
        const t = n > 1 ? Math.min(1, (i / (n - 1)) * 5, ((n - 1 - i) / (n - 1)) * 5) : 1;
        return [q[0], q[1], (it.pr ? q[2] || 0.5 : 0.5) * (0.25 + 0.75 * t) * 1.5];
      });
      return (
        <g data-id={it.id}>
          {hit}
          <path d={pressureOutline(pts, w)} fill={stroke} stroke="none" />
        </g>
      );
    }
    const extra =
      it.kind === 'pencil'
        ? { strokeOpacity: 0.72, strokeWidth: Math.max(1, w * 0.7), strokeLinecap: 'round' }
        : it.kind === 'dash'
        ? { strokeDasharray: `${w * 3} ${w * 2.2}`, strokeLinecap: 'butt' }
        : it.kind === 'dot'
        ? { strokeDasharray: `0.1 ${w * 2.2}`, strokeLinecap: 'round' }
        : { strokeLinecap: 'round' };
    return (
      <g data-id={it.id}>
        {hit}
        {it.kind === 'neon' && <path d={d} fill="none" stroke={stroke} strokeWidth={w * 3} strokeOpacity={0.25} strokeLinecap="round" strokeLinejoin="round" style={{ filter: `blur(${Math.max(2, w)}px)` }} />}
        <path d={d} fill="none" stroke={stroke} strokeWidth={w} strokeLinejoin="round" {...extra} />
        {it.kind === 'neon' && <path d={d} fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={Math.max(1, w * 0.35)} strokeLinecap="round" strokeLinejoin="round" />}
      </g>
    );
  }
  if (it.type === 'pen') {
    const d = penPath(it.points);
    return (
      <g data-id={it.id}>
        <path d={d} fill="none" stroke="transparent" strokeWidth={(it.size || 2) + 12} strokeLinecap="round" strokeLinejoin="round" />
        {it.pr ? (
          <path d={pressureOutline(it.points, it.size || 2)} fill={stroke} stroke="none" />
        ) : (
          <path d={d} fill="none" stroke={stroke} strokeWidth={it.size || 2} strokeLinecap="round" strokeLinejoin="round" />
        )}
      </g>
    );
  }
  if (it.type === 'rect' || it.type === 'ellipse') {
    const b = bbox(it);
    const common = { fill: it.fill || 'transparent', stroke, strokeWidth: it.size || 2, style: { pointerEvents: 'all' } };
    return (
      <g data-id={it.id}>
        {it.type === 'rect' && shapePath(it.kind, b) ? (
          <path d={shapePath(it.kind, b)} strokeLinejoin="round" {...common} />
        ) : it.type === 'rect' ? (
          <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={it.kind === 'round' ? Math.min(b.w, b.h) * 0.22 : 6} {...common} />
        ) : <ellipse cx={b.x + b.w / 2} cy={b.y + b.h / 2} rx={b.w / 2} ry={b.h / 2} {...common} />}
      </g>
    );
  }
  if (it.type === 'arrow') {
    const { d, ang } = arrowGeom(it);
    const s = 10 + (it.size || 2) * 2;
    const p1 = [it.x2 - s * Math.cos(ang - 0.45), it.y2 - s * Math.sin(ang - 0.45)];
    const p2 = [it.x2 - s * Math.cos(ang + 0.45), it.y2 - s * Math.sin(ang + 0.45)];
    return (
      <g data-id={it.id} stroke={stroke} strokeWidth={it.size || 2} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d={d} stroke="transparent" strokeWidth={(it.size || 2) + 12} />
        <path d={d} />
        {it.head !== 'none' && <polyline points={`${p1[0]},${p1[1]} ${it.x2},${it.y2} ${p2[0]},${p2[1]}`} />}
        {it.head === 'both' && (() => {
          const a0 = arrowStartAng(it);
          const q1 = [it.x1 + s * Math.cos(a0 - 0.45), it.y1 + s * Math.sin(a0 - 0.45)];
          const q2 = [it.x1 + s * Math.cos(a0 + 0.45), it.y1 + s * Math.sin(a0 + 0.45)];
          return <polyline points={`${q1[0]},${q1[1]} ${it.x1},${it.y1} ${q2[0]},${q2[1]}`} />;
        })()}
      </g>
    );
  }
  if (it.type === 'text') {
    if (editing) return null;
    const fs = it.fs || 24;
    return (
      <g data-id={it.id}>
        <rect {...bbox(it)} fill="transparent" />
        <text x={it.x} y={it.y} fill={stroke} fontSize={fs} fontFamily={fontOf(it)} fontWeight="600" dominantBaseline="hanging">
          {String(it.text || '')
            .split('\n')
            .map((l, i) => (
              <tspan key={i} x={it.x} dy={i ? fs * 1.3 : 0}>
                {l || ' '}
              </tspan>
            ))}
        </text>
      </g>
    );
  }
  if (it.type === 'sticky') {
    return (
      <g data-id={it.id}>
        <rect x={it.x} y={it.y} width={it.w} height={it.h} rx={it.round ? Math.min(it.w, it.h) * 0.12 : 4} fill={it.fill || STICKY[0]} className="qd-sticky-bg" />
        {!editing && (
          <foreignObject x={it.x} y={it.y} width={it.w} height={it.h} style={{ pointerEvents: 'none' }}>
            <div className="qd-sticky-text" style={{ fontSize: it.fs || 18, fontFamily: fontOf(it), color: it.tc || undefined }}>
              {it.text}
            </div>
          </foreignObject>
        )}
      </g>
    );
  }
  if (it.type === 'rotinas') return <QdRotinas it={it} />;
  if (it.type === 'chart') {
    const c = drawnChart(it);
    const pad = Math.min(it.w, it.h) * 0.03;
    return (
      <g data-id={it.id}>
        <rect x={it.x} y={it.y} width={it.w} height={it.h} rx={Math.min(18, it.w * 0.03)} className="qd-chart-card" />
        <svg
          x={it.x + pad}
          y={it.y + pad}
          width={Math.max(1, it.w - pad * 2)}
          height={Math.max(1, it.h - pad * 2)}
          viewBox={`0 0 ${c.w} ${c.h}`}
          preserveAspectRatio="xMidYMid meet"
          className="qd-chart"
          dangerouslySetInnerHTML={{ __html: c.inner }}
        />
      </g>
    );
  }
  if (it.type === 'image') {
    // corte redondo: pontas levemente arredondadas
    const r = it.round ? Math.min(Math.abs(it.w), Math.abs(it.h)) * 0.12 : 0;
    const clip = `qc-${it.id}`;
    return (
      <g data-id={it.id}>
        {r > 0 && (
          <defs>
            <clipPath id={clip}>
              <rect x={it.x} y={it.y} width={it.w} height={it.h} rx={r} />
            </clipPath>
          </defs>
        )}
        <image href={it.src} x={it.x} y={it.y} width={it.w} height={it.h} preserveAspectRatio="none" clipPath={r > 0 ? `url(#${clip})` : undefined} />
      </g>
    );
  }
  return null;
});

// Kanban dentro do quadro: faz parte do quadro (zoom igual a tudo, sem janela).
// O nome em cima arrasta; o cantinho muda o tamanho quando está selecionado.
// ---------- painel de camadas (como nos editores de desenho) ----------
// Em cima = na frente. Olho: mostra/esconde · cadeado: trava no lugar ·
// arrastar a linha: muda a ordem · duas vezes no nome: renomeia.
function LayerThumb({ it }) {
  if (it.type === 'kanban') return <span className="qd-lt-icon"><Ic n="board" /></span>;
  if (it.type === 'link') return <span className="qd-lt-icon"><Ic n="link" /></span>;
  const b = bbox(it);
  const pad = Math.max(4, Math.max(b.w, b.h) * 0.06);
  return (
    <svg viewBox={`${b.x - pad} ${b.y - pad} ${Math.max(1, b.w + pad * 2)} ${Math.max(1, b.h + pad * 2)}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <Item it={it} />
    </svg>
  );
}

function LayersPanel({ items, selected, onClose, onPick, onPatch, onMove, onLayer, onDuplicate, onDelete }) {
  const [drag, setDrag] = useState(null); // id da linha sendo arrastada
  const [drop, setDrop] = useState(null); // { id, above }
  const [renaming, setRenaming] = useState(null);
  const rows = [...items].reverse();
  const has = selected.length > 0;
  return (
    <div className="qd-ui qd-layers" role="dialog" aria-label={trad('Camadas')} onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
      <div className="qd-layers-head">
        <b>{trad('Camadas')}</b>
        <small>{items.length}</small>
        <button type="button" className="qd-layers-x" title={trad('Fechar')} aria-label={trad('Fechar camadas')} onClick={onClose}>
          ×
        </button>
      </div>
      <ol className="qd-layers-list" onDragOver={(e) => e.preventDefault()}>
        {rows.length === 0 && <li className="qd-layers-empty">{trad('O quadro está vazio. Desenhe algo e ele aparece aqui.')}</li>}
        {rows.map((it) => {
          const on = selected.includes(it.id);
          const cls = ['qd-layer', on ? 'on' : '', it.hidden ? 'off' : '', drag === it.id ? 'dragging' : '', drop && drop.id === it.id ? (drop.above ? 'drop-above' : 'drop-below') : ''].join(' ');
          return (
            <li
              key={it.id}
              className={cls}
              draggable={renaming !== it.id}
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'move';
                try {
                  e.dataTransfer.setData('text/plain', it.id);
                } catch {
                  /* nada */
                }
                setDrag(it.id);
              }}
              onDragOver={(e) => {
                if (!drag) return;
                e.preventDefault();
                e.stopPropagation();
                const r = e.currentTarget.getBoundingClientRect();
                const above = e.clientY < r.top + r.height / 2;
                if (!drop || drop.id !== it.id || drop.above !== above) setDrop({ id: it.id, above });
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (drag && drop) onMove(drag, drop.id, drop.above);
                setDrag(null);
                setDrop(null);
              }}
              onDragEnd={() => {
                setDrag(null);
                setDrop(null);
              }}
              onClick={(e) => onPick(it.id, e.shiftKey || e.ctrlKey || e.metaKey)}
            >
              <button
                type="button"
                className={`qd-layer-eye ${it.hidden ? 'off' : ''}`}
                title={it.hidden ? trad('Mostrar') : trad('Esconder')}
                aria-label={it.hidden ? trad('Mostrar') : trad('Esconder')}
                onClick={(e) => {
                  e.stopPropagation();
                  onPatch(it.id, { hidden: !it.hidden });
                }}
              >
                {it.hidden ? (
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c5 0 9 6 9 6a17 17 0 0 1-3 3.4M6.6 6.6C4.3 8.1 3 12 3 12s4 6 9 6c1.6 0 3-.4 4.3-1.1" /></svg>
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12s4-6 9-6 9 6 9 6-4 6-9 6-9-6-9-6z" /><circle cx="12" cy="12" r="2.6" /></svg>
                )}
              </button>
              <span className="qd-layer-thumb">
                <LayerThumb it={it} />
              </span>
              {renaming === it.id ? (
                <input
                  className="qd-layer-name-input"
                  autoFocus
                  defaultValue={layerName(it)}
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') e.currentTarget.blur();
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      setRenaming(null);
                    }
                  }}
                  onBlur={(e) => {
                    const v = e.currentTarget.value.trim();
                    if (renaming) onPatch(it.id, { name: v || undefined });
                    setRenaming(null);
                  }}
                />
              ) : (
                <span className="qd-layer-name" title={trad('Duas vezes para renomear')} onDoubleClick={(e) => (e.stopPropagation(), setRenaming(it.id))}>
                  {trad(layerName(it))}
                </span>
              )}
              <button
                type="button"
                className={`qd-layer-lock ${it.locked ? 'on' : ''}`}
                title={it.locked ? trad('Destravar') : trad('Travar (não mexe pelo quadro)')}
                aria-label={it.locked ? trad('Destravar') : trad('Travar')}
                onClick={(e) => {
                  e.stopPropagation();
                  onPatch(it.id, { locked: !it.locked });
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="5" y="11" width="14" height="10" rx="2" />
                  <path d={it.locked ? 'M8 11V8a4 4 0 0 1 8 0v3' : 'M8 11V8a4 4 0 0 1 7.5-2'} />
                </svg>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="qd-layers-foot">
        <button type="button" disabled={!has} title={trad('Trazer para a frente de tudo')} onClick={() => onLayer('front')}><Ic n="toFront" size={16} /></button>
        <button type="button" disabled={!has} title={trad('Avançar uma camada')} onClick={() => onLayer('up')}><Ic n="up" size={16} /></button>
        <button type="button" disabled={!has} title={trad('Recuar uma camada')} onClick={() => onLayer('down')}><Ic n="down" size={16} /></button>
        <button type="button" disabled={!has} title={trad('Mandar para trás de tudo')} onClick={() => onLayer('back')}><Ic n="toBack" size={16} /></button>
        <span />
        <button type="button" disabled={!has} title={trad('Duplicar')} onClick={onDuplicate}><Ic n="copy" size={16} /></button>
        <button type="button" disabled={!has} title={trad('Apagar')} onClick={onDelete}><Ic n="trash" size={16} /></button>
      </div>
    </div>
  );
}

function KanbanItem({ it, nstore, dark, selected, layerHost, onStartMove, onStartResize, zoom = 1, picked = null }) {
  const dragScroll = (e) => {
    if (!e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const kbEl = e.currentTarget.closest('.qd-embed');
    let lx = e.clientX;
    let ly = e.clientY;
    const target = e.target;
    document.body.classList.add('fw-dragging');
    const move = (ev) => {
      scrollKanban(kbEl, target, -(ev.clientY - ly) / zoom, -(ev.clientX - lx) / zoom);
      lx = ev.clientX;
      ly = ev.clientY;
    };
    const up = () => {
      document.body.classList.remove('fw-dragging');
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
  };
  const board = (nstore.boards || []).find((b) => b.id === it.boardId);
  const boards = nstore.boards || [];
  return (
    <div
      className={`qd-embed qd-kb arvore-root nr-root ${dark ? 'dark-mode' : ''} ${selected ? 'is-selected' : ''} ${picked === true ? 'is-picked' : picked === false ? 'is-unpicked' : ''}`}
      style={{ left: it.x, top: it.y, width: it.w, height: it.h }}
      data-embed={it.id}
    >
      <div className="qd-embed-head qd-kb-label" onPointerDown={(e) => e.button !== 2 && onStartMove(e)} title={trad('Arraste para mover · botão direito: camada')}>
        <span className="qd-embed-k">K</span>
        <span className="qd-embed-name">{board ? board.title || trad('Quadro') : trad('Quadro do Kanban apagado')}</span>
      </div>
      <div className="qd-kb-body" onPointerDownCapture={dragScroll} title={trad('Shift + rodinha ou Shift + arrastar: rolar o Kanban')}>
        {board ? (
          <KbLayerHost.Provider value={layerHost}>
            <KanbanBoard board={board} store={nstore} index={boards.indexOf(board)} total={boards.length} boardFolders={nstore.boardFolders || []} />
          </KbLayerHost.Provider>
        ) : (
          <p className="qd-embed-empty">{trad('Este quadro não existe mais no Kanban.')}</p>
        )}
      </div>
      {selected && <span className="qd-embed-grip" onPointerDown={onStartResize} aria-hidden="true" />}
    </div>
  );
}

export default function QuadroDigital() {
  const pid = useActiveProfileId();
  const dark = useUiTheme().dark;
  const nstore = useNeuronios();
  // janela pequena, grande ou tela cheia (igual ao Kanban); abre em tela cheia
  const isMobile = useIsMobile();
  const panelRef = useRef(null);
  const win = useWindowSizes({ windowKey: 'qd-window', viewKey: 'qd-view', isMobile, panelRef, defaultView: 'full', small: { width: 900, height: 620 }, dockKind: 'quadro' });
  const { view: winView, winStyle, startWinDrag } = win;
  const initial = useMemo(() => loadAll(pid), [pid]);
  const dataRef = useRef(initial); // todos os quadros (os outros ficam guardados aqui)
  const firstBoard = initial.boards.find((b) => b.id === initial.activeId) || initial.boards[0];
  const [activeId, setActiveId] = useState(firstBoard.id);
  const [boardList, setBoardList] = useState(() => initial.boards.map(({ id, name }) => ({ id, name })));
  const [boardsMenu, setBoardsMenu] = useState(false);
  const [kanbanMenu, setKanbanMenu] = useState(false);
  const [items, setItems] = useState(firstBoard.items || []);
  const [view, setView] = useState(() => firstBoard.view || centerView());
  const [bg, setBg] = useState(firstBoard.bg || 'dots');
  const [tool, setTool] = useState('select');
  const [color, setColor] = useState('#000000');
  // marcador de texto: cor e grossura (ficam salvos)
  const [mark, setMark] = useState(() => {
    try {
      return { color: MARKS[0], size: 18, line: false, tip: 'round', ...JSON.parse(localStorage.getItem('orbe-quadro-mark-v1') || '{}') };
    } catch {
      return { color: MARKS[0], size: 18 };
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('orbe-quadro-mark-v1', JSON.stringify(mark));
    } catch {
      /* só não lembra */
    }
  }, [mark]);
  const [size, setSize] = useState(4);
  // caneta / mesa digitalizadora: grossura, pressão e estabilizador (ficam salvos)
  const [pen, setPen] = useState(() => {
    try {
      return { size: 4, pressure: true, stab: 3, kind: 'pen', ...JSON.parse(localStorage.getItem('orbe-quadro-pen-v1') || '{}') };
    } catch {
      return { size: 4, pressure: true, stab: 3 };
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('orbe-quadro-pen-v1', JSON.stringify(pen));
    } catch {
      /* só não lembra */
    }
  }, [pen]);
  const penSeen = useRef(false); // já usou caneta: o dedo só anda/zoom (não risca com a mão)
  const [arrowShape, setArrowShape] = useState('straight');
  const [arrowHead, setArrowHead] = useState('end');
  const [shapeKind, setShapeKind] = useState('rect');
  const [lasso, setLasso] = useState(null); // laço: pontos do contorno
  const [xform, setXform] = useState(false); // Ctrl+T: caixa para arrastar/aumentar tudo o que está escolhido
  const [layersOpen, setLayersOpen] = useState(false); // painel das camadas
  const [textSize, setTextSize] = useState(24); // letra dos textos novos
  const [stickySize, setStickySize] = useState(18); // letra das notinhas novas
  const [font, setFont] = useState('sans');
  const [shapeFill, setShapeFill] = useState(null); // preenchimento das formas novas
  const [stickyColor, setStickyColor] = useState(STICKY[0]);
  const [selected, setSelected] = useState([]);
  const [editing, setEditing] = useState(null); // id do texto/notinha sendo editado
  const [draft, setDraft] = useState(null);
  const [marquee, setMarquee] = useState(null);
  const [bgMenu, setBgMenu] = useState(false);
  const [ctx, setCtx] = useState(null); // menu do botão direito: { x, y }
  const [linking, setLinking] = useState(null); // ligando: { from, x, y } (x,y = onde está o mouse)
  const [studio, setStudio] = useState(null); // cortando a imagem: { id, src }
  const [barId, setBarId] = useState(null); // gráfico/planilha embaixo do mouse: mostra a barrinha
  const barHold = useRef(false); // janelinha de datas aberta
  const [chartEdit, setChartEdit] = useState(null); // 📊 { id (ou null = novo), model }
  const [layerHost, setLayerHost] = useState(null); // camada sem zoom para os menus do Kanban
  const allRefs = useQuadroRefs(); // referências abertas (para "Mandar para a referência")
  const [spaceDown, setSpaceDown] = useState(false);

  const rootRef = useRef(null);
  const fileRef = useRef(null);
  const editRef = useRef(null);
  const drag = useRef(null);
  const pointers = useRef(new Map());
  const past = useRef([]);
  const future = useRef([]);
  const itemsRef = useRef(items);
  const viewRef = useRef(view);
  itemsRef.current = items;
  viewRef.current = view;

  // ---------- guardar ----------
  const syncCurrent = () => {
    const d = dataRef.current;
    d.boards = d.boards.map((b) => {
      const meta = boardList.find((x) => x.id === b.id);
      const base = meta ? { ...b, name: meta.name } : b;
      return b.id === activeId ? { ...base, items: itemsRef.current, view: viewRef.current, bg } : base;
    });
    d.activeId = activeId;
    return d;
  };
  useSaveLater(() => {
    try {
      localStorage.setItem(keyFor(pid), JSON.stringify(syncCurrent()));
    } catch {
      /* sem espaço */
    }
  }, [items, view, bg, pid, activeId, boardList]);

  // ---------- quadros: trocar, criar, renomear, apagar ----------
  const openBoard = (id) => {
    const d = syncCurrent();
    const b = d.boards.find((x) => x.id === id);
    if (!b) return;
    setBoardsMenu(false);
    if (id === activeId) return;
    sfx.play('tick');
    past.current = past.current.filter((p) => p.gone); // quadro apagado continua dando para voltar
    future.current = [];
    setSelected([]);
    setEditing(null);
    setDraft(null);
    setItems(b.items || []);
    setView(b.view || centerView());
    setBg(b.bg || 'dots');
    setActiveId(id);
  };
  const newQuadro = () => {
    const d = syncCurrent();
    let n = d.boards.length + 1;
    while (d.boards.some((b) => b.name === `Quadro ${n}`)) n += 1;
    const b = { id: uid(), name: `Quadro ${n}`, items: [], view: null, bg: 'dots' };
    d.boards = [...d.boards, b];
    setBoardList((l) => [...l, { id: b.id, name: b.name }]);
    openBoard(b.id);
  };
  const renameQuadro = async (id) => {
    const cur = boardList.find((b) => b.id === id);
    const name = await askText({ title: trad('Nome do quadro'), value: cur ? cur.name : '', yes: trad('Salvar') });
    if (name == null || !String(name).trim()) return;
    setBoardList((l) => l.map((b) => (b.id === id ? { ...b, name: String(name).trim().slice(0, 60) } : b)));
  };
  const deleteQuadro = async (id) => {
    const cur = boardList.find((b) => b.id === id);
    const ok = await ask({ title: trad('Apagar “{v1}”?', { v1: cur ? cur.name : trad('quadro') }), message: trad('Tudo o que está nele sai junto. Os quadros do Kanban que estavam nele continuam no Kanban. Dá para voltar com Ctrl+Z enquanto o Quadro Digital estiver aberto.'), yes: trad('Apagar'), danger: true });
    if (!ok) return;
    sfx.play('delete');
    const d = syncCurrent();
    const at = d.boards.findIndex((b) => b.id === id);
    const gone = d.boards[at];
    let rest = d.boards.filter((b) => b.id !== id);
    const filler = rest.length ? null : uid(); // era o único: entra um vazio no lugar
    if (filler) rest = [{ id: filler, name: 'Quadro 1', items: [], view: null, bg: 'dots' }];
    d.boards = rest;
    setBoardList(rest.map(({ id: i, name }) => ({ id: i, name })));
    if (id === activeId) {
      const b = rest[0];
      past.current = past.current.filter((p) => p.gone);
      setSelected([]);
      setItems(b.items || []);
      setView(b.view || centerView());
      setBg(b.bg || 'dots');
      setActiveId(b.id);
    }
    if (gone) past.current.push({ gone, at, filler, wasOpen: id === activeId });
    future.current = [];
  };
  // Ctrl+Z depois de apagar um quadro: ele volta para o mesmo lugar (e abre, se estava aberto)
  const bringBack = ({ gone, at, filler, wasOpen }) => {
    const d = syncCurrent();
    const boards = d.boards.filter((b) => b.id !== filler || (b.items || []).length);
    boards.splice(Math.min(at, boards.length), 0, gone);
    d.boards = boards;
    setBoardList(boards.map(({ id, name }) => ({ id, name })));
    if (wasOpen || !boards.some((b) => b.id === activeId)) openBoard(gone.id);
    else sfx.play('drop');
  };

  // ---------- desfazer ----------
  // ---------- gráficos: os mesmos das notas ----------
  const withChart = (it, chart) => {
    const c = drawnChart({ ...it, chart });
    return { ...it, chart, h: (it.w * c.h) / c.w }; // mantém a largura; a altura acompanha o formato novo
  };
  // mudou numa nota: o do quadro acompanha (também ao abrir o quadro ou trocar de quadro)
  useEffect(() => {
    let changed = false;
    const next = itemsRef.current.map((i) => {
      if (i.type !== 'chart' || !i.chart || !i.chart.cid) return i;
      const fresh = newerChart(normalizeChart(i.chart), nstore.notes);
      if (!fresh) return i;
      changed = true;
      return withChart(i, fresh);
    });
    if (changed) setItems(next);
  }, [nstore.notes, activeId]);
  /** gráficos das notas + os que só estão nos quadros */
  const allCharts = () => {
    const out = listCharts(nstore.notes);
    syncCurrent().boards.forEach((b) =>
      (b.items || []).forEach((i) => {
        if (i.type !== 'chart' || !i.chart || !i.chart.cid) return;
        const place = `Quadro Digital / ${b.name}`;
        const known = out.find((c) => c.model.cid === i.chart.cid);
        if (!known) out.push({ model: normalizeChart(i.chart), name: chartName(i.chart), places: [place], noteId: null, pageId: null, index: 0 });
        else if (!known.places.includes(place)) known.places.push(place);
      })
    );
    return out;
  };
  /** grava o gráfico em todo lugar: neste quadro (item id, se tiver), nos outros e nas notas */
  const spreadChart = (model, id) => {
    const data = syncCurrent();
    data.boards.forEach((b) => {
      if (b.id !== activeId) b.items = (b.items || []).map((i) => (i.type === 'chart' && i.chart && i.chart.cid === model.cid ? withChart(i, model) : i));
    });
    const same = (i) => i.type === 'chart' && (i.id === id || (i.chart && i.chart.cid === model.cid));
    if (itemsRef.current.some(same)) commit(itemsRef.current.map((i) => (same(i) ? withChart(i, model) : i)));
    nstore.syncChart(model, null);
  };
  const turnChart = (it, change) => {
    sfx.play('tick');
    spreadChart(stampChart(change(normalizeChart(it.chart)), nstore.notes), it.id);
  };
  const saveChart = (edited, from) => {
    // gráfico antigo de uma nota, ainda sem código: ele ganha um e os dois andam juntos
    const old = from && !edited.cid && from.noteId ? stampChart(from.model, nstore.notes) : null;
    if (old) nstore.adoptChart(from, old);
    const draft = old ? { ...edited, cid: old.cid } : edited;
    const was = chartEdit.model ? chartEdit.model.cid || '' : '';
    const other = Boolean(chartEdit.id && draft.cid && draft.cid !== was); // abriu outro gráfico: salva nele, e este fica como estava
    const model = stampChart(draft, nstore.notes);
    spreadChart(model, other ? null : chartEdit.id);
    if (!chartEdit.id) {
      const c = renderChart(model);
      const r = rootRef.current.getBoundingClientRect();
      const [wx, wy] = toWorld(r.left + r.width / 2, r.top + r.height / 2);
      const w = 560 / viewRef.current.z;
      const h = (w * c.h) / c.w;
      const it = { id: uid(), type: 'chart', x: wx - w / 2, y: wy - h / 2, w, h, chart: model };
      addItems([it], false);
      setSelected([it.id]);
      setTool('select');
    }
    setChartEdit(null);
    sfx.play('drop');
  };

  const commit = useCallback((next) => {
    past.current.push(itemsRef.current);
    if (past.current.length > 120) past.current.shift();
    future.current = [];
    setItems(next);
  }, []);
  const undo = () => {
    const prev = past.current.pop();
    if (!prev) return;
    if (prev.gone) return bringBack(prev);
    future.current.push(itemsRef.current);
    setItems(prev);
    setSelected([]);
  };
  const redo = () => {
    const nx = future.current.pop();
    if (!nx) return;
    past.current.push(itemsRef.current);
    setItems(nx);
    setSelected([]);
  };

  const capture = (e) => {
    try {
      rootRef.current.setPointerCapture(e.pointerId);
    } catch {
      /* alguns aparelhos não deixam: segue sem prender */
    }
  };
  const toWorld = (cx, cy) => {
    const r = rootRef.current.getBoundingClientRect();
    const v = viewRef.current;
    return [(cx - r.left - v.x) / v.z, (cy - r.top - v.y) / v.z];
  };
  const zoomAt = (cx, cy, factor) => {
    const r = rootRef.current.getBoundingClientRect();
    setView((v) => {
      const z = clamp(v.z * factor, 0.1, 6);
      const px = cx - r.left;
      const py = cy - r.top;
      return { z, x: px - ((px - v.x) * z) / v.z, y: py - ((py - v.y) * z) / v.z };
    });
  };
  const zoomCenter = (factor) => {
    const r = rootRef.current.getBoundingClientRect();
    zoomAt(r.left + r.width / 2, r.top + r.height / 2, factor);
  };
  const fitAll = () => {
    const list = itemsRef.current;
    const r = rootRef.current.getBoundingClientRect();
    if (!list.length) {
      setView({ x: r.width / 2, y: r.height / 2, z: 1 });
      return;
    }
    let x1 = Infinity;
    let y1 = Infinity;
    let x2 = -Infinity;
    let y2 = -Infinity;
    list.forEach((it) => {
      const b = bbox(it);
      x1 = Math.min(x1, b.x);
      y1 = Math.min(y1, b.y);
      x2 = Math.max(x2, b.x + b.w);
      y2 = Math.max(y2, b.y + b.h);
    });
    const z = clamp(Math.min((r.width - 160) / (x2 - x1 || 1), (r.height - 200) / (y2 - y1 || 1)), 0.1, 2);
    setView({ z, x: r.width / 2 - ((x1 + x2) / 2) * z, y: r.height / 2 - ((y1 + y2) / 2) * z });
  };

  // ---------- criar ----------
  const addItems = (list, select = true) => {
    commit([...itemsRef.current, ...list]);
    if (select) setSelected(list.map((i) => i.id));
  };
  const addImageFile = (file, at) => {
    if (!file || !/^image\//.test(file.type)) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // imagem grande: diminui (o quadro fica leve)
        const max = 1400;
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const src = file.type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.86);
        const r = rootRef.current.getBoundingClientRect();
        const [wx, wy] = at || toWorld(r.left + r.width / 2, r.top + r.height / 2);
        const w = Math.min(c.width, 480 / viewRef.current.z);
        const h = (w * c.height) / c.width;
        addItems([{ id: uid(), type: 'image', src, x: wx - w / 2, y: wy - h / 2, w, h }]);
        setTool('select');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  // ---------- apagar / duplicar ----------
  const removeSelected = () => {
    if (!selected.length) return;
    const ids = withContents(selected, itemsRef.current);
    commit(itemsRef.current.filter((i) => !ids.includes(i.id) && !(i.type === 'link' && (ids.includes(i.from) || ids.includes(i.to)))));
    setSelected([]);
  };
  const duplicateSelected = () => {
    if (!selected.length) return;
    const ids = withContents(selected, itemsRef.current);
    const copies = itemsRef.current.filter((i) => ids.includes(i.id) && i.type !== 'link').map((i) => ({ ...moveItem(i, 24, 24), id: uid() }));
    addItems(copies);
  };

  // ---------- texto e notinhas ----------
  const finishEditing = () => {
    const id = editing;
    if (!id) return;
    const el = editRef.current;
    const text = el ? el.value : '';
    setEditing(null);
    const it = itemsRef.current.find((i) => i.id === id);
    if (!it) return;
    if (!text.trim() && it.type === 'text') {
      setItems(itemsRef.current.filter((i) => i.id !== id));
      return;
    }
    if (text !== it.text) commit(itemsRef.current.map((i) => (i.id === id ? { ...i, text } : i)));
  };
  useEffect(() => {
    if (!editing) return undefined;
    const focus = () => {
      const el = editRef.current;
      if (el && document.activeElement !== el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    };
    focus();
    const t = setTimeout(focus, 30);
    return () => clearTimeout(t);
  }, [editing]);

  // ---------- teclado (só do quadro enquanto aberto) ----------
  const keyHandler = (e) => {
    // menu do Kanban dentro do quadro aberto: a tecla é dele
    if (document.querySelector('.kb-pop, .nr-color-pop, .np-emoji-pop, .np-preset-backdrop')) return false;
    const typing = e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT');
    if (typing) {
      if (e.key === 'Escape') {
        e.preventDefault();
        finishEditing();
      }
      return;
    }
    const k = e.key.toLowerCase();
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === 'Escape' && linking) {
      e.preventDefault();
      setLinking(null);
      return;
    }
    const DIRS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    if (DIRS[e.key]) {
      const bendable = itemsRef.current.filter((i) => selected.includes(i.id) && i.type === 'arrow' && (i.shape === 'curve' || i.shape === 'elbow'));
      if (bendable.length) {
        e.preventDefault();
        const dir = DIRS[e.key];
        const ids = bendable.map((i) => i.id);
        commit(itemsRef.current.map((i) => (ids.includes(i.id) ? arrowDir(i, dir) : i)));
        return;
      }
    }
    if (xform && (e.key === 'Escape' || e.key === 'Enter')) {
      e.preventDefault();
      setXform(false);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      if (bgMenu || boardsMenu || kanbanMenu || ctx) {
        setCtx(null);
        setBgMenu(false);
        setBoardsMenu(false);
        setKanbanMenu(false);
      } else if (selected.length) setSelected([]);
      else if (tool !== 'select') setTool('select');
      else setQuadroOpen(false);
      return;
    }
    if (mod && k === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (mod && k === 'y') {
      e.preventDefault();
      redo();
      return;
    }
    if (mod && k === 'a') {
      e.preventDefault();
      setSelected(itemsRef.current.map((i) => i.id));
      return;
    }
    if (mod && k === 'd') {
      e.preventDefault();
      duplicateSelected();
      return;
    }
    // Ctrl+T: transformar (arrastar e aumentar tudo o que está escolhido, ex.: depois do laço)
    if (mod && k === 't') {
      e.preventDefault();
      if (selected.length) setXform((x) => !x);
      return;
    }
    if (mod) return; // Ctrl+V (colar imagem) vai pelo evento "paste"
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      removeSelected();
      return;
    }
    if (e.key === ' ') {
      e.preventDefault();
      setSpaceDown(true);
      return;
    }
    if (e.key === 'Enter' && selected.length === 1) {
      const it = itemsRef.current.find((i) => i.id === selected[0]);
      if (it && (it.type === 'text' || it.type === 'sticky')) {
        e.preventDefault();
        setEditing(it.id);
      }
      return;
    }
    if (e.key === '+' || e.key === '=') return zoomCenter(1.2);
    if (e.key === '-') return zoomCenter(1 / 1.2);
    if (e.key === '0') return fitAll();
    // N: abre/fecha as Notas · P: abre/fecha o Pomodoro (a caneta é C, a notinha é B)
    if (k === 'n') {
      e.preventDefault();
      toggleNotesPanel();
      setTimeout(() => raiseWindow('.np-panel'), 0);
      return;
    }
    if (k === 'p') {
      e.preventDefault();
      window.dispatchEvent(new Event('orbe-open-pomodoro'));
      return;
    }
    const t = TOOLS.find((x) => x[3] === k);
    if (t) {
      e.preventDefault();
      setTool(t[0]);
    }
  };
  useEffect(() => {
    if (!selected.length) setXform(false);
  }, [selected.length]);
  const keyRef = useRef(keyHandler);
  keyRef.current = keyHandler;
  useEffect(() => {
    setQuadroKeyHandler((e) => keyRef.current(e));
    const up = (e) => e.key === ' ' && setSpaceDown(false);
    window.addEventListener('keyup', up);
    return () => {
      setQuadroKeyHandler(null);
      window.removeEventListener('keyup', up);
    };
  }, []);

  // colar imagem (Ctrl+V)
  useEffect(() => {
    const onPaste = (e) => {
      if (editing) return;
      const file = [...(e.clipboardData?.files || [])].find((f) => /^image\//.test(f.type));
      if (file) {
        e.preventDefault();
        addImageFile(file);
        return;
      }
      const text = e.clipboardData?.getData('text/plain');
      if (text && text.trim()) {
        e.preventDefault();
        const r = rootRef.current.getBoundingClientRect();
        const [x, y] = toWorld(r.left + r.width / 2, r.top + r.height / 2);
        addItems([{ id: uid(), type: 'text', text: text.slice(0, 4000), x, y, fs: 24, color }]);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  // zoom pela rodinha (passivo não deixa prevenir: liga direto no elemento)
  useEffect(() => {
    const el = rootRef.current;
    const onWheel = (e) => {
      if (e.target.closest && e.target.closest('.qd-ui')) return;
      // Shift + rodinha em cima do Kanban: rola o Kanban (sem Shift: zoom no quadro)
      const kb = e.shiftKey && e.target.closest && e.target.closest('.qd-embed');
      if (kb) {
        e.preventDefault();
        e.stopPropagation();
        scrollKanban(kb, e.target, (e.deltaY || e.deltaX) / viewRef.current.z, 0);
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      // touchpad com dois dedos (sem Ctrl) arrasta; rodinha/pinça dá zoom
      if (!e.ctrlKey && Math.abs(e.deltaX) > 0 && e.deltaMode === 0) {
        setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
        return;
      }
      zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
    };
    // captura: o quadro ouve antes do Kanban de dentro (senão ele "come" a rodinha)
    el.addEventListener('wheel', onWheel, { passive: false, capture: true });
    return () => el.removeEventListener('wheel', onWheel, { capture: true });
  }, []);

  // ---------- ponteiro ----------
  const hitId = (e) => {
    const g = e.target.closest && e.target.closest('.qd-canvas [data-id]');
    if (!g) return null;
    const id = g.getAttribute('data-id');
    // travada (cadeado nas camadas): não dá para pegar pelo quadro
    const it = itemsRef.current.find((i) => i.id === id);
    return it && it.locked ? null : id;
  };
  const eraseAt = (e) => {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const g = el && el.closest && el.closest('.qd-canvas [data-id]');
    if (!g) return;
    const id = g.getAttribute('data-id');
    setItems((list) => list.filter((i) => i.id !== id || i.locked));
  };

  const onPointerDown = (e) => {
    if (e.target.closest('.qd-ui') || e.target.closest('.qd-edit') || e.target.closest('.qd-embed')) return;
    setCtx(null);
    if (e.button === 2) return; // botão direito: só o menu
    if (linking) {
      const to = hitId(e);
      const target = to && itemsRef.current.find((i) => i.id === to);
      if (target && to !== linking.from && LINKABLE.includes(target.type)) {
        addItems([{ id: uid(), type: 'link', from: linking.from, to, color, size: 2 }], false);
        sfx.play('tick');
      }
      setLinking(null);
      return;
    }
    if (editing) finishEditing();
    setBgMenu(false);
    setBoardsMenu(false);
    setKanbanMenu(false);
    if (e.pointerType === 'pen') penSeen.current = true;
    capture(e);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // dois dedos: pinça (zoom) e arrastar
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      drag.current = { kind: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
      setDraft(null);
      return;
    }
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    const id = hitId(e);
    const handle = e.target.getAttribute && e.target.getAttribute('data-handle');
    // Ctrl+T ativo: os cantos aumentam/diminuem, dentro da caixa arrasta tudo, fora termina
    if (xform && selBox && e.button === 0 && !spaceDown) {
      if (handle && handle.startsWith('xf-')) {
        const ox = handle.includes('w') ? selBox.x2 : selBox.x1;
        const oy = handle.includes('n') ? selBox.y2 : selBox.y1;
        const cx = handle.includes('w') ? selBox.x1 : selBox.x2;
        const cy = handle.includes('n') ? selBox.y1 : selBox.y2;
        drag.current = { kind: 'xscale', ids: withContents(selected, itemsRef.current), ox, oy, cx, cy, before: itemsRef.current };
        return;
      }
      if (wx >= selBox.x1 && wx <= selBox.x2 && wy >= selBox.y1 && wy <= selBox.y2) {
        drag.current = { kind: 'move', ids: withContents(selected, itemsRef.current), sx: wx, sy: wy, lx: wx, ly: wy, before: itemsRef.current, moved: false };
        return;
      }
      setXform(false);
    }
    // com caneta: o dedo só anda pelo quadro (a mão apoiada não risca)
    const fingerOnly = e.pointerType === 'touch' && penSeen.current && tool !== 'select';
    const panning = fingerOnly || e.button === 1 || spaceDown || tool === 'hand' || (tool === 'select' && !id && !handle && !e.shiftKey);
    if (panning) {
      drag.current = { kind: 'pan', sx: e.clientX, sy: e.clientY, vx: viewRef.current.x, vy: viewRef.current.y };
      if (tool === 'select' && !id) setSelected([]);
      return;
    }
    if (e.button !== 0) return;
    if (handle === 'link' && selected.length === 1) {
      setLinking({ from: selected[0], x: wx, y: wy });
      return;
    }
    if (tool === 'select' && handle && /^a[12ce]$/.test(handle) && selected.length === 1) {
      drag.current = { kind: 'aend', which: handle, id: selected[0], before: itemsRef.current };
      return;
    }
    if (tool === 'select') {
      if (handle) {
        const it = itemsRef.current.find((i) => i.id === selected[0]);
        drag.current = { kind: 'resize', id: it.id, start: it, sx: wx, sy: wy, before: itemsRef.current };
        return;
      }
      if (id) {
        let sel = selected;
        if (e.shiftKey) sel = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
        else if (!selected.includes(id)) sel = [id];
        setSelected(sel);
        drag.current = { kind: 'move', ids: withContents(sel, itemsRef.current), sx: wx, sy: wy, lx: wx, ly: wy, before: itemsRef.current, moved: false };
        return;
      }
      drag.current = { kind: 'marquee', sx: wx, sy: wy };
      setMarquee({ x: wx, y: wy, w: 0, h: 0 });
      return;
    }
    if (tool === 'lasso') {
      // em cima do que já está escolhido: arrasta; fora: começa um contorno novo
      if (id && selected.includes(id)) {
        drag.current = { kind: 'move', ids: withContents(selected, itemsRef.current), sx: wx, sy: wy, lx: wx, ly: wy, before: itemsRef.current, moved: false };
        return;
      }
      drag.current = { kind: 'lasso' };
      setLasso([[wx, wy]]);
      return;
    }
    if (tool === 'eraser') {
      drag.current = { kind: 'erase', before: itemsRef.current };
      eraseAt(e);
      return;
    }
    if (tool === 'marker') {
      drag.current = { kind: 'draw', smooth: [wx, wy, 0.5], isPen: false, line: mark.line };
      setDraft({ id: uid(), type: 'pen', hl: true, points: [[wx, wy, 0.5]], color: mark.color, size: mark.size, ...(mark.tip === 'square' ? { tip: 'square' } : {}) });
      return;
    }
    if (tool === 'pen') {
      const isPen = e.pointerType === 'pen';
      const p0 = isPen ? e.pressure || 0.5 : 0.5;
      drag.current = { kind: 'draw', smooth: [wx, wy, p0], isPen };
      setDraft({ id: uid(), type: 'pen', points: [[wx, wy, p0]], color, size: pen.size, pr: isPen && pen.pressure, ...(pen.kind && pen.kind !== 'pen' ? { kind: pen.kind } : {}) });
      return;
    }
    if (tool === 'rect' || tool === 'ellipse') {
      drag.current = { kind: 'draw' };
      setDraft({ id: uid(), type: tool, x: wx, y: wy, w: 0, h: 0, color, size, ...(tool === 'rect' && shapeKind !== 'rect' ? { kind: shapeKind } : {}), ...(shapeFill ? { fill: shapeFill } : {}) });
      return;
    }
    if (tool === 'arrow') {
      drag.current = { kind: 'draw' };
      setDraft({ id: uid(), type: 'arrow', shape: arrowShape, ...(arrowHead !== 'end' ? { head: arrowHead } : {}), x1: wx, y1: wy, x2: wx, y2: wy, color, size });
      return;
    }
    if (tool === 'text') {
      e.preventDefault(); // o clique não rouba o foco da caixa de escrever
      const it = { id: uid(), type: 'text', text: '', x: wx, y: wy - 12, fs: textSize, font, color };
      setItems((list) => [...list, it]);
      past.current.push(itemsRef.current);
      setSelected([it.id]);
      setEditing(it.id);
      setTool('select');
      return;
    }
    if (tool === 'sticky') {
      e.preventDefault();
      const it = { id: uid(), type: 'sticky', text: '', x: wx - 100, y: wy - 80, w: 200, h: 160, fs: stickySize, font, fill: stickyColor };
      addItems([it]);
      setEditing(it.id);
      setTool('select');
    }
  };

  const onPointerMove = (e) => {
    if (linking) {
      const [lx, ly] = toWorld(e.clientX, e.clientY);
      setLinking((l) => (l ? { ...l, x: lx, y: ly } : l));
    }
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const d = drag.current;
    if (!d) return;
    if (d.kind === 'pinch') {
      const pts = [...pointers.current.values()];
      if (pts.length < 2) return;
      const [a, b] = pts;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2;
      setView((v) => ({ ...v, x: v.x + cx - d.cx, y: v.y + cy - d.cy }));
      zoomAt(cx, cy, dist / (d.dist || dist));
      d.dist = dist;
      d.cx = cx;
      d.cy = cy;
      return;
    }
    if (d.kind === 'pan') {
      setView((v) => ({ ...v, x: d.vx + e.clientX - d.sx, y: d.vy + e.clientY - d.sy }));
      return;
    }
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    if (d.kind === 'move') {
      const dx = wx - d.lx;
      const dy = wy - d.ly;
      if (!dx && !dy) return;
      d.lx = wx;
      d.ly = wy;
      d.moved = true;
      setItems((list) => list.map((i) => (d.ids.includes(i.id) ? moveItem(i, dx, dy) : i)));
      return;
    }
    if (d.kind === 'aend') {
      setItems((list) =>
        list.map((i) => {
          if (i.id !== d.id) return i;
          if (d.which === 'a1') return { ...i, x1: wx, y1: wy };
          if (d.which === 'a2') return { ...i, x2: wx, y2: wy };
          if (d.which === 'ac') {
            // a curva passa pelo ponto do mouse
            const mx = (i.x1 + i.x2) / 2;
            const my = (i.y1 + i.y2) / 2;
            const { bend, ...rest } = i;
            return { ...rest, cdx: 2 * (wx - mx), cdy: 2 * (wy - my) };
          }
          // ângulo: arrasta o trecho do meio
          const { mt, ...rest } = i;
          return i.orient === 'v' ? { ...rest, mo: wy - (i.y1 + i.y2) / 2 } : { ...rest, mo: wx - (i.x1 + i.x2) / 2 };
        })
      );
      return;
    }
    if (d.kind === 'xscale') {
      // aumenta igual nos dois sentidos, a partir do canto oposto
      const kx = (wx - d.ox) / (d.cx - d.ox || 1);
      const ky = (wy - d.oy) / (d.cy - d.oy || 1);
      const k = clamp(Math.max(kx, ky), 0.05, 50);
      setItems(d.before.map((i) => (d.ids.includes(i.id) ? scaleItem(i, d.ox, d.oy, k) : i)));
      return;
    }
    if (d.kind === 'resize') {
      const s = d.start;
      const dx = wx - d.sx;
      const dy = wy - d.sy;
      setItems((list) =>
        list.map((i) => {
          if (i.id !== d.id) return i;
          if (s.type === 'text') {
            const b = bbox(s);
            return { ...i, fs: clamp(Math.round((s.fs || 24) * ((b.w + dx) / b.w)), 8, 400) };
          }
          if (s.type === 'chart') {
            // horizontal: junta os itens · vertical: letras · diagonal: tudo por igual
            const z = viewRef.current.z;
            const to = stretch({ w: s.w * z, h: s.h * z, z: 1 }, dx * z, dy * z);
            const w = Math.max(120, to.w / z);
            const cs = Math.max(w / 1600, Math.min(w / 190, (s.cs || s.w / 640) * to.z));
            return withChart({ ...i, w, cs }, i.chart);
          }
          if (s.type === 'image') {
            const w = Math.max(20, s.w + dx);
            return { ...i, w, h: (w * s.h) / s.w };
          }
          return { ...i, w: Math.max(20, s.w + dx), h: Math.max(20, s.h + dy) };
        })
      );
      return;
    }
    if (d.kind === 'marquee') {
      setMarquee({ x: Math.min(d.sx, wx), y: Math.min(d.sy, wy), w: Math.abs(wx - d.sx), h: Math.abs(wy - d.sy) });
      return;
    }
    if (d.kind === 'erase') {
      eraseAt(e);
      return;
    }
    if (d.kind === 'lasso') {
      setLasso((l) => (l ? [...l, [wx, wy]] : l));
      return;
    }
    if (d.kind === 'draw') {
      // marcador em linha reta: só o começo e o fim (Shift: deitada)
      if (draft && draft.type === 'pen' && d.line) {
        setDraft((dr) => (dr ? { ...dr, points: [dr.points[0], [wx, e.shiftKey ? dr.points[0][1] : wy, 0.5]] } : dr));
        return;
      }
      if (draft && draft.type === 'pen') {
        // todos os pontos que a caneta mandou (mais suave em mesa digitalizadora)
        const evs = (e.nativeEvent.getCoalescedEvents && e.nativeEvent.getCoalescedEvents()) || [];
        const list = evs.length ? evs : [e];
        // estabilizador: o traço "persegue" a caneta (0 = direto, 10 = bem suave)
        const k = clamp(pen.stab, 0, 10) * 0.085;
        const add = [];
        list.forEach((ev) => {
          const [x, y] = toWorld(ev.clientX, ev.clientY);
          const pr = d.isPen ? ev.pressure || 0.5 : 0.5;
          const sm = d.smooth;
          sm[0] += (x - sm[0]) * (1 - k);
          sm[1] += (y - sm[1]) * (1 - k);
          sm[2] += (pr - sm[2]) * 0.5;
          add.push([sm[0], sm[1], sm[2]]);
        });
        setDraft((dr) => {
          if (!dr) return dr;
          const pts = [...dr.points];
          add.forEach((pt) => {
            const last = pts[pts.length - 1];
            if (Math.hypot(pt[0] - last[0], pt[1] - last[1]) * viewRef.current.z >= 1.2) pts.push(pt);
          });
          return pts.length === dr.points.length ? dr : { ...dr, points: pts };
        });
        return;
      }
      setDraft((dr) => {
        if (!dr) return dr;
        if (dr.type === 'arrow') return { ...dr, x2: wx, y2: wy };
        let w = wx - dr.x;
        let h = wy - dr.y;
        if (e.shiftKey) {
          const m = Math.max(Math.abs(w), Math.abs(h));
          w = Math.sign(w || 1) * m;
          h = Math.sign(h || 1) * m;
        }
        return { ...dr, w, h };
      });
    }
  };

  const onPointerUp = (e) => {
    pointers.current.delete(e.pointerId);
    const d = drag.current;
    if (!d) return;
    if (d.kind === 'pinch') {
      if (pointers.current.size < 2) drag.current = null;
      return;
    }
    drag.current = null;
    if ((d.kind === 'move' && d.moved) || d.kind === 'resize' || d.kind === 'erase' || d.kind === 'xscale' || d.kind === 'aend') {
      if (d.before !== itemsRef.current) {
        past.current.push(d.before);
        future.current = [];
      }
      return;
    }
    if (d.kind === 'marquee') {
      const m = marquee;
      setMarquee(null);
      if (!m || (m.w < 3 && m.h < 3)) return;
      // pega o que o retângulo ENCOSTA de verdade (traço pelo desenho, não pela caixa)
      const inside = itemsRef.current.filter((it) => !it.hidden && !it.locked && touchesRect(it, m)).map((i) => i.id);
      // Ctrl junto: soma à seleção que já tinha
      setSelected(e.ctrlKey || e.metaKey ? [...new Set([...selected, ...inside])] : inside);
      return;
    }
    if (d.kind === 'lasso') {
      const poly = lasso;
      setLasso(null);
      if (!poly || poly.length < 3) {
        if (!e.ctrlKey && !e.metaKey) setSelected([]);
        return;
      }
      // escolhe o que ficou dentro do contorno (desenhos: a maior parte dos pontos)
      const inside = itemsRef.current
        .filter((it) => {
          if (it.type === 'link' || it.hidden || it.locked) return false;
          if (it.type === 'pen') {
            const n = it.points.filter((q) => inPoly(q[0], q[1], poly)).length;
            return n >= it.points.length / 2;
          }
          const b = bbox(it);
          return inPoly(b.x + b.w / 2, b.y + b.h / 2, poly);
        })
        .map((i) => i.id);
      setSelected(e.ctrlKey || e.metaKey ? [...new Set([...selected, ...inside])] : inside);
      return;
    }
    if (d.kind === 'draw' && draft) {
      const it = normalize(draft);
      setDraft(null);
      const b = bbox(it);
      // clique sem arrastar: forma de tamanho padrão
      if (it.type !== 'pen' && b.w < 4 && b.h < 4) {
        if (it.type === 'arrow') return;
        addItems([{ ...it, x: it.x - 60, y: it.y - 40, w: 120, h: 80 }], false);
        return;
      }
      addItems([it], false);
    }
  };

  // ---------- R: referência (quadrinho seu, por cima de todo o programa) ----------
  // Com algo selecionado: vai uma CÓPIA disso. Sem nada: abre vazia para pôr imagens.
  const pickedItems = () => {
    const ids = withContents(selected, itemsRef.current);
    return itemsRef.current.filter((i) => ids.includes(i.id));
  };
  const sizeFor = (list) => {
    if (!list.length) return { width: 320, height: 240 };
    let x1 = Infinity;
    let y1 = Infinity;
    let x2 = -Infinity;
    let y2 = -Infinity;
    list.forEach((it) => {
      const b = bbox(it);
      x1 = Math.min(x1, b.x);
      y1 = Math.min(y1, b.y);
      x2 = Math.max(x2, b.x + b.w);
      y2 = Math.max(y2, b.y + b.h);
    });
    const ratio = (x2 - x1 || 1) / (y2 - y1 || 1);
    return ratio >= 1 ? { width: 340, height: Math.max(120, 340 / ratio) } : { width: Math.max(140, 300 * ratio), height: 300 };
  };
  const pinReference = () => {
    const list = pickedItems();
    // referências minimizadas (–) voltam; sem nada selecionado, só isso
    const back = showHiddenQuadroRefs();
    if (!back || list.length) addQuadroRef(list, sizeFor(list));
    sfx.play('tick');
  };
  const sendToRef = (refId) => {
    const list = pickedItems();
    if (!list.length) return;
    sendToQuadroRef(refId, list);
    sfx.play('tick');
  };

  // ---------- camadas: o que fica na frente de quê ----------
  const layer = (how) => {
    const ids = withContents(selected, itemsRef.current);
    if (!ids.length) return;
    const list = itemsRef.current;
    const picked = list.filter((i) => ids.includes(i.id));
    const rest = list.filter((i) => !ids.includes(i.id));
    let next;
    if (how === 'front') next = [...rest, ...picked];
    else if (how === 'back') next = [...picked, ...rest];
    else {
      // uma camada: troca de lugar com o vizinho que não está selecionado
      next = [...list];
      const order = how === 'up' ? [...next.keys()].reverse() : [...next.keys()];
      order.forEach((i) => {
        if (!ids.includes(next[i].id)) return;
        const j = how === 'up' ? i + 1 : i - 1;
        if (j < 0 || j >= next.length || ids.includes(next[j].id)) return;
        [next[i], next[j]] = [next[j], next[i]];
      });
    }
    commit(next);
    sfx.play('tick');
  };
  const onContextMenu = (e) => {
    // o menu do mapa dos Neurônios (e outros do programa) não abre por trás do quadro
    e.stopPropagation();
    if (e.target.closest('.qd-ui') || e.target.closest('.qd-edit')) return;
    // dentro do Kanban do quadro: o menu é o dele (só a barra de cima é do quadro)
    if (e.target.closest('.qd-embed') && !e.target.closest('.qd-embed-head')) return;
    e.preventDefault();
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const g = under && under.closest && under.closest('.qd-canvas [data-id], .qd-embed[data-embed]');
    const id = g ? g.getAttribute('data-id') || g.getAttribute('data-embed') : null;
    if (!id) {
      setCtx(null);
      return;
    }
    if (!selected.includes(id)) setSelected([id]);
    setCtx({ x: e.clientX, y: e.clientY });
  };

  const startEmbedDrag = (e, it, kind) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    e.stopPropagation();
    capture(e);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    setSelected([it.id]);
    if (kind === 'move') drag.current = { kind: 'move', ids: [it.id], sx: wx, sy: wy, lx: wx, ly: wy, before: itemsRef.current, moved: false };
    else drag.current = { kind: 'resize', id: it.id, start: it, sx: wx, sy: wy, before: itemsRef.current };
  };
  const addKanban = (boardId) => {
    setKanbanMenu(false);
    const r = rootRef.current.getBoundingClientRect();
    const [cx, cy] = toWorld(r.left + r.width / 2, r.top + r.height / 2);
    const w = Math.min(980, (r.width - 80) / viewRef.current.z);
    const h = Math.min(560, (r.height - 160) / viewRef.current.z);
    addItems([{ id: uid(), type: 'kanban', boardId, x: cx - w / 2, y: cy - h / 2, w, h }]);
    sfx.play('tick');
  };
  const newKanbanHere = () => {
    const DEF = ['Ideias', 'Esboços', 'Em andamento', 'Concluídos'];
    const COLORS = ['#4f7cff', '#a3734f', '#d4508a', '#3f9d5d'];
    const kid = (p) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const b = { id: kid('kb'), title: trad('Quadro {v1}', { v1: (nstore.boards || []).length + 1 }), layout: 'board', groups: DEF.map((name, i) => ({ id: kid('kg'), name, color: COLORS[i] })), cards: [] };
    nstore.setBoards((bs) => [...bs, b]);
    addKanban(b.id);
  };

  const onDoubleClick = (e) => {
    // com o ponteiro "preso" no quadro, o alvo do duplo clique é o quadro todo:
    // procura o item que está embaixo do mouse
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const g = under && under.closest && under.closest('.qd-canvas [data-id]');
    const id = g ? g.getAttribute('data-id') : null;
    const it = id && itemsRef.current.find((i) => i.id === id);
    if (it && (it.type === 'text' || it.type === 'sticky')) {
      setSelected([id]);
      setEditing(id);
      return;
    }
    if (it && it.type === 'chart') {
      setSelected([id]);
      sfx.play('open');
      setChartEdit({ id, model: it.chart });
      return;
    }
    if (it && it.type === 'rotinas') {
      setSelected([id]);
      sfx.play('open');
      openRotinasSheet(it.mode);
      return;
    }
    if (!id && tool === 'select') {
      // duplo clique no vazio: escrever ali
      const [wx, wy] = toWorld(e.clientX, e.clientY);
      const t = { id: uid(), type: 'text', text: '', x: wx, y: wy - 12, fs: 24, color };
      setItems((list) => [...list, t]);
      past.current.push(itemsRef.current);
      setSelected([t.id]);
      setEditing(t.id);
    }
  };

  // ---------- desenho ----------
  // pedaços na ordem das camadas: o Kanban (HTML) fica entre os desenhos certos
  const layerSegs = [[]];
  items.forEach((it) => {
    if (it.type === 'link' || it.hidden) return;
    if (it.type === 'kanban') {
      layerSegs.push({ kanban: it });
      layerSegs.push([]);
    } else layerSegs[layerSegs.length - 1].push(it);
  });
  const sel = items.filter((i) => selected.includes(i.id));
  const selBox = sel.length
    ? sel.reduce(
        (acc, it) => {
          const b = bbox(it);
          return { x1: Math.min(acc.x1, b.x), y1: Math.min(acc.y1, b.y), x2: Math.max(acc.x2, b.x + b.w), y2: Math.max(acc.y2, b.y + b.h) };
        },
        { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity }
      )
    : null;
  const canResize = sel.length === 1 && ['rect', 'ellipse', 'sticky', 'image', 'text', 'chart', 'rotinas'].includes(sel[0].type);
  const penSel = sel.length > 0 && sel.every((i) => i.type === 'pen' && !i.hl);
  const penKindNow = penSel ? sel[0].kind || 'pen' : pen.kind || 'pen';
  const hlSel = sel.length > 0 && sel.every((i) => i.type === 'pen' && i.hl);
  const arrowSel = sel.length > 0 && sel.every((i) => i.type === 'arrow');
  const editItem = editing ? items.find((i) => i.id === editing) : null;
  // espaço do pontilhado/grade: acompanha o zoom, mas fica sempre entre 18 e 36 px
  // (dobra ou divide por 2 para não ficar gigante nem virar uma mancha)
  let gs = 24 * view.z;
  while (gs < 18) gs *= 2;
  while (gs > 36) gs /= 2;
  const bgStyle =
    bg === 'plain'
      ? {}
      : {
          backgroundSize: bg === 'lines' ? `100% ${gs}px` : `${gs}px ${gs}px`,
          backgroundPosition: `${view.x}px ${view.y}px`
        };
  const selColor = sel.length ? sel[0].color || 'ink' : color;
  const markColor = hlSel ? sel[0].color || MARKS[0] : mark.color;
  const markSize = hlSel ? sel[0].size || mark.size : mark.size;
  const markTip = hlSel ? sel[0].tip || 'round' : mark.tip || 'round';
  const setSelColor = (c) => {
    setColor(c);
    if (sel.length) commit(items.map((i) => (selected.includes(i.id) && !['image', 'sticky', 'kanban', 'chart', 'rotinas'].includes(i.type) ? { ...i, color: c } : i)));
  };
  const showStyle = ['pen', 'rect', 'ellipse', 'arrow', 'text'].includes(tool) || sel.some((i) => !['image', 'sticky', 'kanban', 'chart', 'rotinas'].includes(i.type) && !i.hl);
  const showMark = tool === 'marker' || hlSel;
  const setMarkOpt = (patch) => {
    setMark((m) => ({ ...m, ...patch }));
    if (hlSel) commit(items.map((i) => (selected.includes(i.id) ? { ...i, ...patch } : i)));
  };
  const showPen = tool === 'pen' || penSel;
  const showArrow = tool === 'arrow' || arrowSel;
  const showSticky = tool === 'sticky' || (sel.length > 0 && sel.every((i) => i.type === 'sticky'));
  const strokeSel = sel.find((i) => ['rect', 'ellipse', 'arrow', 'link'].includes(i.type)) || null;
  const showStroke = ['rect', 'ellipse', 'arrow'].includes(tool) || Boolean(strokeSel);
  const shapeSel = sel.find((i) => i.type === 'rect' || i.type === 'ellipse') || null;
  const showShapeFill = tool === 'rect' || tool === 'ellipse' || Boolean(shapeSel);
  const stickySel = sel.find((i) => i.type === 'sticky') || null;
  const fontSel = sel.find((i) => i.type === 'text' || i.type === 'sticky') || null;
  const showFont = tool === 'text' || tool === 'sticky' || Boolean(fontSel);
  const setShapeFillAll = (c) => {
    setShapeFill(c);
    if (shapeSel) commit(items.map((i) => (selected.includes(i.id) && (i.type === 'rect' || i.type === 'ellipse') ? { ...i, fill: c || undefined } : i)));
  };
  const setStickyFill = (c) => {
    setStickyColor(c);
    if (stickySel) commit(items.map((i) => (selected.includes(i.id) && i.type === 'sticky' ? { ...i, fill: c } : i)));
  };
  const cursor = spaceDown || tool === 'hand' ? 'grab' : tool === 'select' ? 'default' : tool === 'eraser' ? 'cell' : tool === 'text' ? 'text' : 'crosshair';

  return (
    <div
      ref={panelRef}
      className={`qd-root qd-win-${isMobile ? 'phone' : winView} ${winStyle ? 'qd-floating' : ''} ${dark ? 'qd-dark' : 'qd-light'}`}
      style={winStyle}
      role="dialog"
      aria-label={trad('Quadro Digital')}
    >
      <div
        ref={rootRef}
        className={`qd-canvas qd-bg-${bg}`}
        style={{ ...bgStyle, cursor }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={onDoubleClick}
        onPointerOver={(e) => {
          if (barHold.current || e.pointerType === 'touch') return;
          const g = e.target.closest && e.target.closest('[data-id]');
          const it = g && itemsRef.current.find((i) => i.id === g.getAttribute('data-id'));
          const id = it && ['chart', 'rotinas'].includes(it.type) ? it.id : null;
          if (id || !(e.target.closest && e.target.closest('[data-handle]'))) setBarId(id);
        }}
        onContextMenu={onContextMenu}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = [...(e.dataTransfer.files || [])].find((x) => /^image\//.test(x.type));
          if (f) addImageFile(f, toWorld(e.clientX, e.clientY));
        }}
      >
        <svg className="qd-svg">
          <g transform={`translate(${view.x} ${view.y}) scale(${view.z})`}>
            {(() => {
              const byId = new Map(items.map((i) => [i.id, i]));
              return items.filter((it) => it.type === 'link' && !it.hidden && !(byId.get(it.from) || {}).hidden && !(byId.get(it.to) || {}).hidden).map((it) => <LinkLine key={it.id} link={it} byId={byId} />);
            })()}
            {layerSegs[0].map((it) => (
              <Item key={it.id} it={it} editing={editing === it.id} />
            ))}
          </g>
        </svg>
        {/* Kanbans e desenhos intercalados, na ordem das camadas */}
        {layerSegs.slice(1).map((seg, i) =>
          seg.kanban ? (
            <div key={seg.kanban.id} className="qd-html" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})`, '--qz': view.z }}>
              <KanbanItem
                it={seg.kanban}
                nstore={nstore}
                dark={dark}
                selected={selected.includes(seg.kanban.id)}
                layerHost={layerHost}
                zoom={view.z}
                onStartMove={(e) => startEmbedDrag(e, seg.kanban, 'move')}
                onStartResize={(e) => startEmbedDrag(e, seg.kanban, 'resize')}
              />
            </div>
          ) : (
            <svg key={`seg-${i}`} className="qd-svg qd-chunk">
              <g transform={`translate(${view.x} ${view.y}) scale(${view.z})`}>
                {seg.map((it) => (
                  <Item key={it.id} it={it} editing={editing === it.id} />
                ))}
              </g>
            </svg>
          )
        )}
        {/* por cima de tudo: seleção, alças, o que está sendo desenhado */}
        <svg className="qd-svg qd-chunk qd-over">
          <g transform={`translate(${view.x} ${view.y}) scale(${view.z})`}>
            {linking &&
              (() => {
                const from = items.find((i) => i.id === linking.from);
                if (!from) return null;
                const b = bbox(from);
                return (
                  <line
                    className="qd-link-draft"
                    x1={b.x + b.w / 2}
                    y1={b.y + b.h / 2}
                    x2={linking.x}
                    y2={linking.y}
                    strokeWidth={2 / view.z}
                    strokeDasharray={`${6 / view.z} ${5 / view.z}`}
                    pointerEvents="none"
                  />
                );
              })()}
            {draft && <Item it={normalize(draft)} />}
            {sel.length > 1 &&
              sel.map((it) => {
                const b = bbox(it);
                const m = 3 / view.z;
                return <rect key={`sel-${it.id}`} className="qd-sel-item" x={b.x - m} y={b.y - m} width={b.w + m * 2} height={b.h + m * 2} rx={3 / view.z} strokeWidth={1.2 / view.z} pointerEvents="none" />;
              })}
            {selBox && (
              <g className="qd-selection" pointerEvents="none">
                <rect x={selBox.x1 - 6 / view.z} y={selBox.y1 - 6 / view.z} width={selBox.x2 - selBox.x1 + 12 / view.z} height={selBox.y2 - selBox.y1 + 12 / view.z} strokeWidth={1.5 / view.z} />
              </g>
            )}
            {selBox && sel.length === 1 && LINKABLE.includes(sel[0].type) && !editing && !linking && (
              <g data-handle="link" className="qd-link-btn" transform={`translate(${selBox.x2 + 22 / view.z} ${(selBox.y1 + selBox.y2) / 2}) scale(${1 / view.z})`}>
                <title>{trad('Ligar com uma linha a outro item (clique aqui e depois no outro)')}</title>
                <circle data-handle="link" r="11" />
                <path data-handle="link" d={iconPath('link')} transform="scale(0.6) translate(-12 -12)" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            )}
            {selBox && canResize && !editing && (
              <rect
                data-handle="resize"
                className="qd-handle"
                x={selBox.x2 + 6 / view.z - 6 / view.z}
                y={selBox.y2 + 6 / view.z - 6 / view.z}
                width={12 / view.z}
                height={12 / view.z}
                rx={3 / view.z}
                strokeWidth={1.5 / view.z}
              />
            )}
            {tool === 'select' && !xform && sel.length === 1 && sel[0].type === 'arrow' && !editing &&
              (() => {
                const a = sel[0];
                const r = 6 / view.z;
                const hs = [
                  ['a1', a.x1, a.y1, trad('Começo: arraste para mudar')],
                  ['a2', a.x2, a.y2, trad('Ponta: arraste para mudar o destino')]
                ];
                if (a.shape === 'curve') {
                  const [qx, qy] = curveControl(a);
                  hs.push(['ac', (a.x1 + a.x2) / 4 + qx / 2, (a.y1 + a.y2) / 4 + qy / 2, trad('Arraste para curvar para qualquer lado')]);
                }
                if (a.shape === 'elbow') {
                  const pts = elbowPoints(a);
                  if (pts.length === 4) hs.push(['ae', (pts[1][0] + pts[2][0]) / 2, (pts[1][1] + pts[2][1]) / 2, trad('Arraste para mudar por onde a seta passa')]);
                }
                return hs.map(([h, x, y, title]) => (
                  <circle key={h} data-handle={h} className={`qd-handle qd-ahandle ${h === 'ac' || h === 'ae' ? 'mid' : ''}`} cx={x} cy={y} r={r} strokeWidth={1.5 / view.z}>
                    <title>{trad(title)}</title>
                  </circle>
                ));
              })()}
            {xform && selBox && !editing && (
              <g className="qd-xform">
                <rect className="qd-xform-box" x={selBox.x1} y={selBox.y1} width={selBox.x2 - selBox.x1} height={selBox.y2 - selBox.y1} strokeWidth={1.5 / view.z} />
                {[
                  ['xf-nw', selBox.x1, selBox.y1],
                  ['xf-ne', selBox.x2, selBox.y1],
                  ['xf-sw', selBox.x1, selBox.y2],
                  ['xf-se', selBox.x2, selBox.y2]
                ].map(([h, x, y]) => (
                  <rect key={h} data-handle={h} className={`qd-xform-h ${h}`} x={x - 6 / view.z} y={y - 6 / view.z} width={12 / view.z} height={12 / view.z} strokeWidth={1.5 / view.z} />
                ))}
              </g>
            )}
            {lasso && lasso.length > 1 && <path className="qd-marquee qd-lasso" d={`M${lasso.map((q) => `${q[0]} ${q[1]}`).join(' L')}Z`} strokeWidth={1.2 / view.z} strokeDasharray={`${5 / view.z} ${4 / view.z}`} />}
            {marquee && <rect className="qd-marquee" x={marquee.x} y={marquee.y} width={marquee.w} height={marquee.h} strokeWidth={1 / view.z} />}
          </g>
        </svg>
        {items.length === 0 && !draft && (
          <div className="qd-empty">
            <b>{trad('Quadro Digital')}</b>
            <span>{IS_TOUCH ? trad('Escolha uma ferramenta na barra de baixo e comece. Toque duas vezes para escrever. Arraste com a mão para andar e use dois dedos para o zoom.') : trad('Escolha uma ferramenta na barra e comece. Duplo clique escreve. Arraste o vazio para andar, rodinha para zoom.')}</span>
          </div>
        )}
      </div>

      <div ref={setLayerHost} className={`arvore-root nr-root qd-kb-layer ${dark ? 'dark-mode' : ''}`} />

      {ctx && selected.length > 0 && (
        <div className="qd-ui qd-ctx" style={{ left: Math.min(ctx.x, window.innerWidth - 230), top: Math.min(ctx.y, window.innerHeight - 290) }} onContextMenu={(e) => e.preventDefault()}>
          <small>{trad('Camada')}</small>
          <button type="button" onClick={() => (layer('front'), setCtx(null))}>
            <Ic n="toFront" size={15} /> {trad('Trazer para a frente')}
          </button>
          <button type="button" onClick={() => (layer('up'), setCtx(null))}>
            <Ic n="up" size={15} /> {trad('Avançar uma camada')}
          </button>
          <button type="button" onClick={() => (layer('down'), setCtx(null))}>
            <Ic n="down" size={15} /> {trad('Recuar uma camada')}
          </button>
          <button type="button" onClick={() => (layer('back'), setCtx(null))}>
            <Ic n="toBack" size={15} /> {trad('Mandar para trás de tudo')}
          </button>
          <span className="qd-ctx-sep" />
          {(() => {
            const one = selected.length === 1 ? items.find((i) => i.id === selected[0]) : null;
            if (one && one.type === 'rotinas')
              return (
                <>
                  <button type="button" onClick={() => (commit(itemsRef.current.map((i) => (i.id === one.id ? { ...i, mode: one.mode === 'month' ? 'week' : 'month' } : i))), setCtx(null))}>
                    {one.mode === 'month' ? trad('Ver a semana') : trad('Ver o mês')}
                  </button>
                  <button type="button" onClick={() => (openRotinasSheet(one.mode), setCtx(null))}>
                    {trad('Abrir nas Rotinas')}
                  </button>
                  <span className="qd-ctx-sep" />
                </>
              );
            if (one && one.type === 'chart')
              return (
                <>
                  <button type="button" onClick={() => (setChartEdit({ id: one.id, model: one.chart }), setCtx(null))}>
                    <Ic n="columns" size={15} /> {trad('Editar gráfico')}
                  </button>
                  <span className="qd-ctx-sep" />
                </>
              );
            if (!one || !['image', 'sticky'].includes(one.type)) return null;
            const b = bbox(one);
            return (
              <>
                <button type="button" onClick={() => (setLinking({ from: one.id, x: b.x + b.w, y: b.y + b.h / 2 }), setCtx(null))}>
                  <Ic n="link" size={15} /> {trad('Ligar a outro item')}
                </button>
                <button type="button" onClick={() => (commit(itemsRef.current.map((i) => (i.id === one.id ? { ...i, round: !i.round } : i))), setCtx(null))}>
                  <Ic n="corner" size={15} /> {one.round ? trad('Tirar o corte redondo') : trad('Corte redondo')}
                </button>
                {one.type === 'image' && (
                  <button type="button" onClick={() => (setStudio({ id: one.id, src: one.src }), setCtx(null))}>
                    <Ic n="cut" size={15} /> {trad('Cortar imagem')}
                  </button>
                )}
                <span className="qd-ctx-sep" />
              </>
            );
          })()}
          <button type="button" onClick={() => (pinReference(), setCtx(null))}>
            <Ic n="pin" size={15} /> {trad('Nova referência com isto')}
          </button>
          {allRefs.map((rf, i) => (
            <button key={rf.id} type="button" onClick={() => (sendToRef(rf.id), setCtx(null))}>
              <Ic n="send" size={15} /> {trad('Mandar para a referência')} {i + 1}
            </button>
          ))}
          {(() => {
            const kb = selected.length === 1 ? items.find((i) => i.id === selected[0] && i.type === 'kanban') : null;
            const board = kb && (nstore.boards || []).find((b) => b.id === kb.boardId);
            if (!board) return null;
            return (
              <button
                type="button"
                onClick={() => {
                  setCtx(null);
                  setQuadroOpen(false);
                  setKanbanOpen(true);
                  setTimeout(() => window.dispatchEvent(new CustomEvent('kb-focus-board', { detail: { id: board.id, folderId: board.folderId || null } })), 300);
                }}
              >
                <Ic n="open" size={15} /> {trad('Abrir no Kanban')}
              </button>
            );
          })()}
          <button type="button" onClick={() => (duplicateSelected(), setCtx(null))}>
            <Ic n="copy" size={15} /> {trad('Duplicar')}
          </button>
          <button type="button" className="danger" onClick={() => (removeSelected(), setCtx(null))}>
            <Ic n="trash" size={15} /> {trad('Apagar')}
          </button>
        </div>
      )}

      {linking && (
        <div className="qd-ui qd-link-bar">
          <Ic n="link" size={15} /> {trad('Clique na outra imagem ou notinha para ligar')} <small>{trad('(Esc cancela)')}</small>
        </div>
      )}
      {/* a mesma barrinha do gráfico nas notas: com o mouse em cima ou ele selecionado */}
      {!chartEdit && !ctx && !draft && !marquee && (() => {
        const it = items.find((i) => i.id === barId) || (sel.length === 1 ? sel[0] : null);
        if (!it || !['chart', 'rotinas'].includes(it.type) || it.hidden || it.locked || !rootRef.current) return null;
        const box = rootRef.current.getBoundingClientRect();
        const right = box.left + view.x + (it.x + it.w) * view.z;
        const top = box.top + view.y + it.y * view.z;
        const tall = it.h * view.z > 190 && it.w * view.z > 360; // pequeno na tela: fica em cima dele
        const y = Math.max(box.top + 8, tall ? top + 10 : top - 44);
        if (right < box.left + 120 || top > box.bottom - 40) return null;
        const model = it.type === 'chart' ? normalizeChart(it.chart) : null;
        return (
          <ChartBar
            key={it.id}
            model={model}
            sheet={model ? null : it.mode === 'month' ? 'month' : 'week'}
            style={{ right: Math.max(8, window.innerWidth - right + 10), top: y }}
            top={y}
            inside={() => true}
            onHold={(v) => (barHold.current = v)}
            onClose={() => setBarId(null)}
            onTurn={(o) => turnChart(it, (m) => setOrient(m, o))}
            onMode={(mode) => commit(itemsRef.current.map((i) => (i.id === it.id ? { ...i, mode } : i)))}
            onDate={(date) => {
              if (sourceOf(model, date)) turnChart(it, (m) => ({ ...m, date }));
              else setChartEdit({ id: it.id, model: { ...model, date } }); // data vazia: abre para preencher
            }}
            onEdit={() => {
              sfx.play('open');
              setChartEdit({ id: it.id, model: it.chart });
            }}
          />
        );
      })()}
      {chartEdit && (
        <Suspense fallback={null}>
          <ChartEditor
            initial={chartEdit.model}
            playSound={(n) => sfx.play(n === 'click' ? 'tick' : n)}
            onCancel={() => setChartEdit(null)}
            onDelete={
              chartEdit.id
                ? () => {
                    commit(itemsRef.current.filter((i) => i.id !== chartEdit.id && !(i.type === 'link' && (i.from === chartEdit.id || i.to === chartEdit.id))));
                    setSelected([]);
                    setChartEdit(null);
                    sfx.play('delete');
                  }
                : null
            }
            charts={allCharts()}
            isNew={!chartEdit.id}
            onSave={(model, { from } = {}) => saveChart(model, from)}
          />
        </Suspense>
      )}
      {studio && (
        <Suspense fallback={null}>
          <ImageStudio
            src={studio.src}
            onClose={() => setStudio(null)}
            onSave={(url) => {
              const id = studio.id;
              setStudio(null);
              // mesma largura; a altura segue o novo formato do corte
              const img = new Image();
              img.onload = () => commit(itemsRef.current.map((i) => (i.id === id ? { ...i, src: url, h: (i.w * img.height) / (img.width || 1) } : i)));
              img.src = url;
            }}
          />
        </Suspense>
      )}

      {/* editar texto / notinha */}
      {editItem && (
        <textarea
          ref={editRef}
          className={`qd-edit ${editItem.type}`}
          defaultValue={editItem.text}
          onBlur={finishEditing}
          spellCheck
          style={
            editItem.type === 'sticky'
              ? {
                  left: view.x + editItem.x * view.z,
                  top: view.y + editItem.y * view.z,
                  width: editItem.w * view.z,
                  height: editItem.h * view.z,
                  fontSize: (editItem.fs || 18) * view.z,
                  fontFamily: fontOf(editItem),
                  color: editItem.tc || undefined,
                  background: editItem.fill
                }
              : {
                  left: view.x + editItem.x * view.z,
                  top: view.y + editItem.y * view.z,
                  fontSize: (editItem.fs || 24) * view.z,
                  fontFamily: fontOf(editItem),
                  color: editItem.color === 'ink' || !editItem.color ? undefined : editItem.color,
                  minWidth: 80 * view.z
                }
          }
          onInput={(e) => {
            if (editItem.type !== 'text') return;
            const t = e.target;
            t.style.height = 'auto';
            t.style.height = `${t.scrollHeight}px`;
            t.style.width = 'auto';
            t.style.width = `${t.scrollWidth + 8}px`;
          }}
        />
      )}

      {xform && <div className="qd-ui qd-link-bar qd-xform-bar">{trad('Transformar · arraste para mover · cantos aumentam/diminuem · Enter ou Ctrl+T termina')}</div>}
      {/* ---------- camadas: botão no meio da lateral direita + painel igual aos editores de desenho ---------- */}
      {!layersOpen && (
        <button type="button" className="qd-ui qd-layers-btn" title={trad('Camadas: o que fica na frente de quê')} aria-label={trad('Camadas')} onClick={() => setLayersOpen(true)}>
          <span aria-hidden="true"><Ic n="layers" /></span>
          <small>{trad('Camadas')}</small>
        </button>
      )}
      {layersOpen && (
        <LayersPanel
          items={items}
          selected={selected}
          onClose={() => setLayersOpen(false)}
          onPick={(id, add) => {
            if (editing) finishEditing();
            setTool((t) => (t === 'select' || t === 'lasso' ? t : 'select'));
            setSelected((cur) => (add ? (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]) : [id]));
          }}
          onPatch={(id, patch) => commit(itemsRef.current.map((i) => (i.id === id ? { ...i, ...patch } : i)))}
          onMove={(dragId, targetId, above) => {
            const list = itemsRef.current;
            const ids = withContents(selected.includes(dragId) ? selected : [dragId], list);
            if (ids.includes(targetId)) return;
            const moving = list.filter((i) => ids.includes(i.id));
            const rest = list.filter((i) => !ids.includes(i.id));
            const t = rest.findIndex((i) => i.id === targetId);
            if (t < 0) return;
            // em cima na lista = mais na frente = mais para o fim da lista do quadro
            const at = above ? t + 1 : t;
            commit([...rest.slice(0, at), ...moving, ...rest.slice(at)]);
            if (!selected.includes(dragId)) setSelected([dragId]);
            sfx.play('tick');
          }}
          onLayer={layer}
          onDuplicate={duplicateSelected}
          onDelete={removeSelected}
        />
      )}

      {/* ---------- barra de ferramentas ---------- */}
      <div className="qd-ui qd-toolbar" role="toolbar" aria-label={trad('Ferramentas')}>
        {TOOLS.map(([id, icon, label]) => (
          <button key={id} type="button" className={`qd-tool ${tool === id ? 'on' : ''}`} title={trad(label)} aria-label={trad(label)} onClick={() => setTool(id)}>
            <Ic n={icon} />
          </button>
        ))}
        <span className="qd-sep" />
        <button type="button" className="qd-tool" title={trad('Imagem do PC (ou Ctrl+V / arrastar para o quadro)')} aria-label={trad('Imagem')} onClick={() => fileRef.current && fileRef.current.click()}>
          <Ic n="image" />
        </button>
        <button
          type="button"
          className="qd-tool"
          title={trad('Gráfico (pizza, colunas ou barras) · duplo clique no gráfico para editar')}
          aria-label={trad('Gráfico')}
          onClick={() => {
            sfx.play('open');
            setChartEdit({ id: null, model: null });
          }}
        >
          <Ic n="columns" />
        </button>
        <button
          type="button"
          className="qd-tool"
          title={trad('Planilha de Rotinas (semana ou mês) · duplo clique nela abre as Rotinas')}
          aria-label={trad('Planilha de Rotinas')}
          onClick={async () => {
            const mode = await choose({
              title: trad('Planilha de Rotinas'),
              message: trad('Ela fica no quadro e se atualiza sozinha com as suas rotinas.'),
              options: [
                { value: 'week', label: trad('Semana'), hint: trad('horários × dias da semana') },
                { value: 'month', label: trad('Mês'), hint: trad('o calendário do mês') }
              ]
            });
            if (!mode) return;
            const r = rootRef.current.getBoundingClientRect();
            const [wx, wy] = toWorld(r.left + r.width / 2, r.top + r.height / 2);
            const w = 760 / viewRef.current.z;
            const h = (mode === 'month' ? 560 : 440) / viewRef.current.z;
            const it = { id: uid(), type: 'rotinas', mode, x: wx - w / 2, y: wy - h / 2, w, h };
            addItems([it], false);
            setSelected([it.id]);
            setTool('select');
            sfx.play('drop');
          }}
        >
          <Ic n="table" />
        </button>
        <button
          type="button"
          className="qd-tool qd-k"
          title={trad('R · Referência: um quadrinho seu por cima de todo o programa (mesmo com o Quadro fechado). Com algo selecionado, vai uma cópia; sem nada, abre vazio para pôr imagens')}
          aria-label={trad('Referência')}
          onClick={pinReference}
        >
          <Ic n="pin" />
        </button>
        <button
          type="button"
          className="qd-tool"
          title={trad('Notas (abre o editor de notas por cima do quadro)')}
          aria-label={trad('Notas')}
          onClick={() => {
            setNotesPanelOpen(true);
            raiseWindow('.np-panel');
            sfx.play('tick');
          }}
        >
          <Ic n="note" />
        </button>
        <div className="qd-k-wrap">
          <button type="button" className={`qd-tool qd-k ${kanbanMenu ? 'on' : ''}`} title={trad('Kanban dentro do quadro (o mesmo do Kanban, muda nos dois)')} aria-label={trad('Kanban')} onClick={() => setKanbanMenu((v) => !v)}>
            <Ic n="board" />
          </button>
          {kanbanMenu && (
            <div className="qd-pop qd-k-menu">
              <small>{trad('Pôr um quadro do Kanban aqui')}</small>
              {(nstore.boards || []).map((b) => (
                <button key={b.id} type="button" onClick={() => addKanban(b.id)}>
                  <span className="qd-embed-k">K</span> {b.title || trad('Quadro')}
                </button>
              ))}
              <button type="button" className="qd-pop-new" onClick={newKanbanHere}>
                <Ic n="plus" size={15} /> {trad('Novo quadro do Kanban')}
              </button>
            </div>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files && e.target.files[0];
            e.target.value = '';
            addImageFile(f);
          }}
        />
      </div>

      {(showStyle || showSticky || showMark) && (
        <div className="qd-ui qd-style">
          {/* cor: as prontas + qualquer cor */}
          {showStyle && (
            <div className="qd-opt">
              {INKS.map((c) => (
                <button key={c} type="button" className={`qd-swatch ${selColor === c ? 'on' : ''}`} style={{ '--sw': colorOf(c) }} title={c === 'ink' ? trad('Tinta') : c} onClick={() => setSelColor(c)} />
              ))}
              <label className={`qd-swatch qd-swatch-any ${!INKS.includes(selColor) ? 'on' : ''}`} title={trad('Qualquer cor')} style={{ '--sw': !INKS.includes(selColor) ? selColor : 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }}>
                <input type="color" value={/^#/.test(selColor) ? selColor : '#888888'} onChange={(e) => setSelColor(e.target.value)} />
              </label>
            </div>
          )}
          {/* marcador de texto: cores de marca-texto + qualquer cor + grossura */}
          {showMark && (
            <div className="qd-opt">
              {MARKS.map((c) => (
                <button key={c} type="button" className={`qd-swatch ${markColor === c ? 'on' : ''}`} style={{ '--sw': c }} title={c} onClick={() => setMarkOpt({ color: c })} />
              ))}
              <label className={`qd-swatch qd-swatch-any ${!MARKS.includes(markColor) ? 'on' : ''}`} title={trad('Qualquer cor')} style={{ '--sw': !MARKS.includes(markColor) ? markColor : 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }}>
                <input type="color" value={markColor} onChange={(e) => setMarkOpt({ color: e.target.value })} />
              </label>
            </div>
          )}
          {showMark && <span className="qd-sep" />}
          {showMark && (
            <div className="qd-pen-opts">
              <label title={trad('Grossura do marcador')}>
                <span>{trad('Grossura')}</span>
                <input type="range" min="6" max="60" value={markSize} onChange={(e) => setMarkOpt({ size: Number(e.target.value) })} />
                <b>{markSize}</b>
              </label>
            </div>
          )}
          {showMark && <span className="qd-sep" />}
          {showMark && (
            <div className="qd-opt">
              <button type="button" className={`qd-chip ${!mark.line ? 'on' : ''}`} title={trad('Livre: segue a mão')} onClick={() => setMark((m) => ({ ...m, line: false }))}>
                <Ic n="hand2" size={15} /> {trad('Livre')}
              </button>
              <button type="button" className={`qd-chip ${mark.line ? 'on' : ''}`} title={trad('Linha reta (segure Shift para deixar deitada)')} onClick={() => setMark((m) => ({ ...m, line: true }))}>
                <Ic n="line" size={15} /> {trad('Reta')}
              </button>
              <button type="button" className={`qd-chip ${markTip !== 'square' ? 'on' : ''}`} title={trad('Ponta redonda')} onClick={() => setMarkOpt({ tip: 'round' })}>
                <Ic n="tipRound" size={15} /> {trad('Redonda')}
              </button>
              <button type="button" className={`qd-chip ${markTip === 'square' ? 'on' : ''}`} title={trad('Ponta quadrada (como marca-texto de verdade)')} onClick={() => setMarkOpt({ tip: 'square' })}>
                <Ic n="tipSquare" size={15} /> {trad('Quadrada')}
              </button>
            </div>
          )}
          {showArrow && <span className="qd-sep" />}
          {showArrow &&
            ARROWS.map(([id, icon, label]) => (
              <button
                key={id}
                type="button"
                className={`qd-tool small ${(arrowSel ? sel[0].shape || 'straight' : arrowShape) === id ? 'on' : ''}`}
                title={`${trad(label)}${id !== 'straight' ? trad(' · as setas do teclado viram a direção') : ''}`}
                onClick={() => {
                  setArrowShape(id);
                  if (arrowSel) commit(items.map((i) => (selected.includes(i.id) ? { ...i, shape: id } : i)));
                }}
              >
                <Ic n={icon} />
              </button>
            ))}
          {arrowSel && sel.some((i) => i.shape === 'curve' || i.shape === 'elbow') && <span className="qd-sep" />}
          {arrowSel &&
            sel.some((i) => i.shape === 'curve' || i.shape === 'elbow') &&
            [
              ['up', 'up', 'Para cima'],
              ['down', 'down', 'Para baixo'],
              ['left', 'goLeft', 'Para a esquerda'],
              ['right', 'endHead', 'Para a direita']
            ].map(([dir, icon, label]) => (
              <button
                key={dir}
                type="button"
                className={`qd-tool small ${sel[0].shape === 'curve' && sel[0].bend === dir && sel[0].cdx == null ? 'on' : ''}`}
                title={trad('{label} (curva: para onde ela entorta · ângulo: para onde ela sai)', { label: trad(label) })}
                onClick={() => commit(items.map((i) => (selected.includes(i.id) && i.type === 'arrow' && i.shape !== 'straight' && i.shape ? arrowDir(i, dir) : i)))}
              >
                <Ic n={icon} />
              </button>
            ))}
          {arrowSel && (
            <button
              type="button"
              className="qd-tool small"
              title={trad('Inverter: troca o começo pela ponta')}
              onClick={() =>
                commit(
                  items.map((i) => {
                    if (!selected.includes(i.id) || i.type !== 'arrow') return i;
                    const out = { ...i, x1: i.x2, y1: i.y2, x2: i.x1, y2: i.y1 };
                    if (i.mt != null) out.mt = 1 - i.mt;
                    return out;
                  })
                )
              }
            >
              <Ic n="swap" />
            </button>
          )}
          {showArrow && <span className="qd-sep" />}
          {showArrow &&
            HEADS.map(([id, icon, label]) => (
              <button
                key={id}
                type="button"
                className={`qd-tool small ${(arrowSel ? sel[0].head || 'end' : arrowHead) === id ? 'on' : ''}`}
                title={trad(label)}
                onClick={() => {
                  setArrowHead(id);
                  if (arrowSel) commit(items.map((i) => (selected.includes(i.id) ? { ...i, head: id === 'end' ? undefined : id } : i)));
                }}
              >
                <Ic n={icon} />
              </button>
            ))}
          {showPen && <span className="qd-sep" />}
          {showPen &&
            PEN_KINDS.map(([id, icon, label]) => (
              <button
                key={id}
                type="button"
                className={`qd-tool small ${penKindNow === id ? 'on' : ''}`}
                title={trad(label)}
                onClick={() => {
                  setPen((p) => ({ ...p, kind: id }));
                  if (penSel) commit(items.map((i) => (selected.includes(i.id) ? { ...i, kind: id === 'pen' ? undefined : id } : i)));
                }}
              >
                <Ic n={icon} />
              </button>
            ))}
          {showPen && <span className="qd-sep" />}
          {showPen && (
            <div className="qd-pen-opts">
              <label title={trad('Grossura do traço')}>
                <span>{trad('Grossura')}</span>
                <input
                  type="range"
                  min="1"
                  max="40"
                  value={penSel ? sel[0].size || pen.size : pen.size}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setPen((p) => ({ ...p, size: v }));
                    if (penSel) setItems((list) => list.map((i) => (selected.includes(i.id) ? { ...i, size: v } : i)));
                  }}
                />
                <b>{penSel ? sel[0].size || pen.size : pen.size}</b>
              </label>
              <label title={trad('Deixa o traço mais suave (bom para mesa digitalizadora e para escrever bonito)')}>
                <span>{trad('Estabilizador')}</span>
                <input type="range" min="0" max="10" value={pen.stab} onChange={(e) => setPen((p) => ({ ...p, stab: Number(e.target.value) }))} />
                <b>{pen.stab}</b>
              </label>
              <button
                type="button"
                className={`qd-chip ${pen.pressure ? 'on' : ''}`}
                title={trad('Com caneta digital, o traço engrossa e afina conforme a força')}
                onClick={() => setPen((p) => ({ ...p, pressure: !p.pressure }))}
              >
                <Ic n="pressure" size={15} /> {trad('Pressão')} {pen.pressure ? trad('ligada') : trad('desligada')}
              </button>
            </div>
          )}
          {/* grossura livre: formas, setas e ligações */}
          {showStroke && !showPen && <span className="qd-sep" />}
          {showStroke && !showPen && (
            <div className="qd-pen-opts">
              <label title={trad('Grossura da linha')}>
                <span>{trad('Grossura')}</span>
                <input
                  type="range"
                  min="1"
                  max="40"
                  value={strokeSel ? strokeSel.size || 2 : size}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setSize(v);
                    if (sel.length) setItems((list) => list.map((i) => (selected.includes(i.id) && ['rect', 'ellipse', 'arrow', 'link'].includes(i.type) ? { ...i, size: v } : i)));
                  }}
                />
                <b>{strokeSel ? strokeSel.size || 2 : size}</b>
              </label>
            </div>
          )}
          {/* preenchimento das formas */}
          {showShapeFill && <span className="qd-sep" />}
          {showShapeFill &&
            SHAPES.map(([id, icon, label]) => {
              const now = shapeSel ? (shapeSel.type === 'ellipse' ? 'ellipse' : shapeSel.kind || 'rect') : tool === 'ellipse' ? 'ellipse' : shapeKind;
              return (
                <button
                  key={id}
                  type="button"
                  className={`qd-tool small ${now === id ? 'on' : ''}`}
                  title={trad(label)}
                  onClick={() => {
                    if (id === 'ellipse') setTool((t) => (t === 'rect' ? 'ellipse' : t));
                    else {
                      setShapeKind(id);
                      setTool((t) => (t === 'ellipse' ? 'rect' : t));
                    }
                    if (shapeSel)
                      commit(
                        items.map((i) => {
                          if (!selected.includes(i.id) || (i.type !== 'rect' && i.type !== 'ellipse')) return i;
                          const { kind, ...rest } = i;
                          return id === 'ellipse' ? { ...rest, type: 'ellipse' } : { ...rest, type: 'rect', ...(id !== 'rect' ? { kind: id } : {}) };
                        })
                      );
                  }}
                >
                  <Ic n={icon} />
                </button>
              );
            })}
          {showShapeFill && <span className="qd-sep" />}
          {showShapeFill && (
            <div className="qd-opt" title={trad('Preenchimento')}>
              {FILLS.map((c) => (
                <button
                  key={c || 'none'}
                  type="button"
                  className={`qd-swatch sticky ${c ? '' : 'qd-swatch-none'} ${(shapeSel ? shapeSel.fill || null : shapeFill) === c ? 'on' : ''}`}
                  style={{ '--sw': c || 'transparent' }}
                  title={c ? trad('Preencher com esta cor') : trad('Sem preenchimento')}
                  onClick={() => setShapeFillAll(c)}
                />
              ))}
              <label className="qd-swatch sticky qd-swatch-any" title={trad('Preencher com qualquer cor')} style={{ '--sw': 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }}>
                <input type="color" onChange={(e) => setShapeFillAll(e.target.value)} />
              </label>
            </div>
          )}
          {/* notinha: cor do papel (pronta ou qualquer) */}
          {showSticky && (
            <div className="qd-opt">
              {STICKY.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`qd-swatch sticky ${(stickySel ? stickySel.fill : stickyColor) === c ? 'on' : ''}`}
                  style={{ '--sw': c }}
                  title={trad('Cor da notinha')}
                  onClick={() => setStickyFill(c)}
                />
              ))}
              <label className="qd-swatch sticky qd-swatch-any" title={trad('Notinha de qualquer cor')} style={{ '--sw': 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }}>
                <input type="color" onChange={(e) => setStickyFill(e.target.value)} />
              </label>
              <label className="qd-mini-color" title={trad('Cor da letra da notinha')}>
                <span style={{ color: (stickySel && stickySel.tc) || '#1e1e1e' }}>A</span>
                <input type="color" value={(stickySel && stickySel.tc) || '#1e1e1e'} onChange={(e) => stickySel && commit(items.map((i) => (selected.includes(i.id) && i.type === 'sticky' ? { ...i, tc: e.target.value } : i)))} />
              </label>
            </div>
          )}
          {/* letra: tamanho e fonte (textos e notinhas) */}
          {showFont && <span className="qd-sep" />}
          {showFont && (
            <div className="qd-pen-opts">
              <label title={trad('Tamanho da letra')}>
                <span>{trad('Letra')}</span>
                <input
                  type="range"
                  min="8"
                  max="120"
                  value={fontSel ? fontSel.fs || (fontSel.type === 'sticky' ? 18 : 24) : tool === 'sticky' ? stickySize : textSize}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (tool === 'sticky' || (fontSel && fontSel.type === 'sticky')) setStickySize(v);
                    else setTextSize(v);
                    if (fontSel) setItems((list) => list.map((i) => (selected.includes(i.id) && (i.type === 'text' || i.type === 'sticky') ? { ...i, fs: v } : i)));
                  }}
                />
                <b>{fontSel ? fontSel.fs || (fontSel.type === 'sticky' ? 18 : 24) : tool === 'sticky' ? stickySize : textSize}</b>
              </label>
              <select
                className="qd-font"
                value={fontSel ? fontSel.font || 'sans' : font}
                onChange={(e) => {
                  setFont(e.target.value);
                  if (fontSel) commit(items.map((i) => (selected.includes(i.id) && (i.type === 'text' || i.type === 'sticky') ? { ...i, font: e.target.value } : i)));
                }}
                title={trad('Fonte')}
              >
                {FONTS.map(([id, name, family]) => (
                  <option key={id} value={id} style={{ fontFamily: family }}>
                    {trad(name)}
                  </option>
                ))}
              </select>
            </div>
          )}
          {sel.length > 0 && (
            <>
              <span className="qd-sep" />
              <button type="button" className="qd-tool small" title={trad('Duplicar (Ctrl+D)')} onClick={duplicateSelected}>
                <Ic n="copy" />
              </button>
              <button type="button" className="qd-tool small danger" title={trad('Apagar (Delete)')} onClick={removeSelected}>
                <Ic n="trash" />
              </button>
            </>
          )}
        </div>
      )}

      {/* canto de cima: título, fundo, dia/noite, fechar */}
      <div className="qd-ui qd-title" onPointerDown={(e) => startWinDrag(e, 'move')}>
        <button type="button" className="qd-title-btn" onClick={() => setBoardsMenu((v) => !v)} title={trad('Seus quadros')}>
          <span className="qd-title-name">{(boardList.find((b) => b.id === activeId) || {}).name || trad('Quadro')}</span>
          <span className="qd-caret"><Ic n="chevDown" size={13} /></span>
        </button>
        {boardsMenu && (
          <div className="qd-pop qd-boards">
            <small>{trad('Quadro Digital · seus quadros')}</small>
            {boardList.map((b) => (
              <div key={b.id} className={`qd-board-row ${b.id === activeId ? 'on' : ''}`}>
                <button type="button" className="qd-board-open" onClick={() => openBoard(b.id)} onDoubleClick={() => renameQuadro(b.id)}>
                  {b.name}
                </button>
                <button type="button" className="qd-board-act" title={trad('Renomear')} onClick={() => renameQuadro(b.id)}>
                  <Ic n="pen" />
                </button>
                <button type="button" className="qd-board-act danger" title={trad('Apagar este quadro')} onClick={() => deleteQuadro(b.id)}>
                  <Ic n="trash" />
                </button>
              </div>
            ))}
            <button type="button" className="qd-pop-new" onClick={newQuadro}>
              <Ic n="plus" size={15} /> {trad('Novo quadro')}
            </button>
          </div>
        )}
      </div>
      <div className="qd-ui qd-corner" onPointerDown={(e) => startWinDrag(e, 'move')}>
        {!isMobile && (
          <WindowSizes
            view={winView}
            onChange={(m) => {
              sfx.play('tick');
              win.changeView(m);
            }}
            fullLabel={trad('Tela cheia')}
            dockKind="quadro"
          />
        )}
        <div className="qd-bg-wrap">
          <button type="button" className="qd-tool" title={trad('Fundo do quadro')} aria-label={trad('Fundo do quadro')} onClick={() => setBgMenu((v) => !v)}>
            <Ic n="dots" />
          </button>
          {bgMenu && (
            <div className="qd-bg-menu">
              {BGS.map(([id, name]) => (
                <button
                  key={id}
                  type="button"
                  className={bg === id ? 'on' : ''}
                  onClick={() => {
                    setBg(id);
                    setBgMenu(false);
                  }}
                >
                  <span className={`qd-bg-prev qd-bg-${id}`} />
                  {trad(name)}
                </button>
              ))}
              <button
                type="button"
                className="danger"
                onClick={async () => {
                  setBgMenu(false);
                  if (!itemsRef.current.length) return;
                  const ok = await ask({ title: trad('Limpar o quadro?'), message: trad('Tudo o que está nele sai (dá para desfazer com Ctrl+Z).'), yes: trad('Limpar'), danger: true });
                  if (ok) {
                    commit([]);
                    setSelected([]);
                  }
                }}
              >
                <Ic n="broom" size={15} /> {trad('Limpar o quadro')}
              </button>
            </div>
          )}
        </div>
        <button type="button" className="qd-tool" title={dark ? trad('Modo diurno') : trad('Modo noturno')} onClick={toggleDark}>
          <Ic n={dark ? 'sun' : 'moon'} />
        </button>
        <button
          type="button"
          className="qd-tool"
          title={trad('Fechar (Esc)')}
          aria-label={trad('Fechar')}
          onClick={() => {
            sfx.play('tick');
            setQuadroOpen(false);
          }}
        >
          <Ic n="x" />
        </button>
      </div>
      {!isMobile && winView !== 'full' && (
        <>
          <span className="fw-resize br" onPointerDown={(e) => startWinDrag(e, 'br')} title={trad('Arraste para mudar o tamanho')} aria-hidden="true" />
          <span className="fw-resize tr" onPointerDown={(e) => startWinDrag(e, 'tr')} title={trad('Arraste para mudar o tamanho')} aria-hidden="true" />
        </>
      )}

      {/* canto de baixo: desfazer e zoom */}
      <div className="qd-ui qd-bottom">
        <button type="button" className="qd-tool small" title={trad('Desfazer (Ctrl+Z)')} onClick={undo}>
          <Ic n="undo" />
        </button>
        <button type="button" className="qd-tool small" title={trad('Refazer (Ctrl+Y)')} onClick={redo}>
          <Ic n="redo" />
        </button>
        <span className="qd-sep" />
        <button type="button" className="qd-tool small" title={trad('Diminuir (-)')} onClick={() => zoomCenter(1 / 1.2)}>
          <Ic n="minus" />
        </button>
        <button type="button" className="qd-zoom" title={trad('Ver tudo (0)')} onClick={fitAll}>
          {Math.round(view.z * 100)}%
        </button>
        <button type="button" className="qd-tool small" title={trad('Aumentar (+)')} onClick={() => zoomCenter(1.2)}>
          +
        </button>
      </div>
    </div>
  );
}
