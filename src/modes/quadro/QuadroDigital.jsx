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
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useActiveProfileId } from '../../shared/activeProfile.js';
import WindowSizes from '../../shared/WindowSizes.jsx';
import { useIsMobile, useWindowSizes } from '../../shared/useFloatingWindow.js';
import { useUiTheme, toggleDark } from '../../shared/uiTheme.js';
import { setQuadroOpen, setQuadroKeyHandler } from '../../shared/quadroPanel.js';
import { ask, askText } from '../../shared/Dialog.jsx';
import { useNeuronios } from '../neuronios/store.js';
import { setKanbanOpen } from '../../shared/kanbanPanel.js';
import { addQuadroRef, sendToQuadroRef, showHiddenQuadroRefs, useQuadroRefs } from '../../shared/quadroRefs.js';

// Kanban dentro do quadro: o MESMO quadro do Kanban (mudou aqui, muda lá na hora)
import { KanbanBoard, KbLayerHost } from '../neuronios/Kanban.jsx';
import { sfx } from '../arvore/lib/sound.js';
import './quadro.css';

export const keyFor = (pid) => `orbe-quadro-v1__${pid || 'default'}`;
const uid = () => `q${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const INKS = ['ink', '#e03131', '#f08c00', '#2f9e44', '#1971c2', '#9c36b5'];
const STICKY = ['#ffec99', '#ffc9c9', '#a5d8ff', '#b2f2bb', '#e5dbff'];
const SIZES = [2, 4, 8];
const BGS = [
  ['dots', 'Pontilhado'],
  ['grid', 'Grade'],
  ['lines', 'Linhas'],
  ['plain', 'Liso']
];
const TOOLS = [
  ['select', '↖', 'Selecionar (V)', 'v'],
  ['hand', '✋', 'Mover o quadro (H)', 'h'],
  ['pen', '✎', 'Caneta (P)', 'p'],
  ['rect', '▭', 'Retângulo (R)', 'r'],
  ['ellipse', '◯', 'Elipse (O)', 'o'],
  ['arrow', '↗', 'Seta (A)', 'a'],
  ['text', 'T', 'Texto (T)', 't'],
  ['sticky', '▤', 'Notinha (N)', 'n'],
  ['eraser', '⌫', 'Borracha (E)', 'e']
];
const FONT = "'Segoe UI', system-ui, sans-serif";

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
const ARROWS = [
  ['straight', '↗', 'Seta reta'],
  ['curve', '⤴', 'Seta curva'],
  ['elbow', '⬏', 'Seta em ângulo (quadrada)']
];

// medir texto (largura das linhas) para a caixa do texto
let measureCtx = null;
const measure = (text, size) => {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  measureCtx.font = `600 ${size}px ${FONT}`;
  const lines = String(text || '').split('\n');
  const w = Math.max(...lines.map((l) => measureCtx.measureText(l || ' ').width));
  return { w: Math.ceil(w + 4), h: Math.ceil(lines.length * size * 1.3) };
};

export const bbox = (it) => {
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
      const len = Math.hypot(it.x2 - it.x1, it.y2 - it.y1) || 1;
      const cx = (it.x1 + it.x2) / 2 + (-(it.y2 - it.y1) / len) * len * 0.14;
      const cy = (it.y1 + it.y2) / 2 + ((it.x2 - it.x1) / len) * len * 0.14;
      x1 = Math.min(x1, cx);
      y1 = Math.min(y1, cy);
      x2 = Math.max(x2, cx);
      y2 = Math.max(y2, cy);
    }
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  if (it.type === 'text') {
    const m = measure(it.text, it.fs || 24);
    return { x: it.x, y: it.y, w: m.w, h: m.h };
  }
  return { x: Math.min(it.x, it.x + it.w), y: Math.min(it.y, it.y + it.h), w: Math.abs(it.w), h: Math.abs(it.h) };
};
const moveItem = (it, dx, dy) => {
  if (it.type === 'pen') return { ...it, points: it.points.map(([x, y]) => [x + dx, y + dy]) };
  if (it.type === 'arrow') return { ...it, x1: it.x1 + dx, y1: it.y1 + dy, x2: it.x2 + dx, y2: it.y2 + dy };
  return { ...it, x: it.x + dx, y: it.y + dy };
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
        const len = Math.hypot(it.x2 - it.x1, it.y2 - it.y1) || 1;
        const cx = (it.x1 + it.x2) / 2 + (-(it.y2 - it.y1) / len) * len * 0.28;
        const cy = (it.y1 + it.y2) / 2 + ((it.x2 - it.x1) / len) * len * 0.28;
        x = (1 - t) * (1 - t) * it.x1 + 2 * (1 - t) * t * cx + t * t * it.x2;
        y = (1 - t) * (1 - t) * it.y1 + 2 * (1 - t) * t * cy + t * t * it.y2;
      } else if (it.shape === 'elbow') {
        const mx = (it.x1 + it.x2) / 2;
        const seg = t < 1 / 3 ? [it.x1 + (mx - it.x1) * t * 3, it.y1] : t < 2 / 3 ? [mx, it.y1 + (it.y2 - it.y1) * (t - 1 / 3) * 3] : [mx + (it.x2 - mx) * (t - 2 / 3) * 3, it.y2];
        [x, y] = seg;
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
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const bend = len * 0.28;
    const cx = mx + (-(y2 - y1) / len) * bend;
    const cy = my + ((x2 - x1) / len) * bend;
    return { d: `M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}`, ang: Math.atan2(y2 - cy, x2 - cx) };
  }
  if (it.shape === 'elbow') {
    if (Math.abs(x2 - x1) < 1) return { d: `M${x1} ${y1} L${x2} ${y2}`, ang: Math.atan2(y2 - y1, x2 - x1) };
    const mx = (x1 + x2) / 2;
    return { d: `M${x1} ${y1} H${mx} V${y2} H${x2}`, ang: x2 > mx ? 0 : Math.PI };
  }
  return { d: `M${x1} ${y1} L${x2} ${y2}`, ang: Math.atan2(y2 - y1, x2 - x1) };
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

const colorOf = (c) => (c === 'ink' || !c ? 'var(--qd-ink)' : c);

export function Item({ it, editing }) {
  const stroke = colorOf(it.color);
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
    const common = { fill: 'transparent', stroke, strokeWidth: it.size || 2, style: { pointerEvents: 'all' } };
    return (
      <g data-id={it.id}>
        {it.type === 'rect' ? <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={6} {...common} /> : <ellipse cx={b.x + b.w / 2} cy={b.y + b.h / 2} rx={b.w / 2} ry={b.h / 2} {...common} />}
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
        <polyline points={`${p1[0]},${p1[1]} ${it.x2},${it.y2} ${p2[0]},${p2[1]}`} />
      </g>
    );
  }
  if (it.type === 'text') {
    if (editing) return null;
    const fs = it.fs || 24;
    return (
      <g data-id={it.id}>
        <rect {...bbox(it)} fill="transparent" />
        <text x={it.x} y={it.y} fill={stroke} fontSize={fs} fontFamily={FONT} fontWeight="600" dominantBaseline="hanging">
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
        <rect x={it.x} y={it.y} width={it.w} height={it.h} rx={4} fill={it.fill || STICKY[0]} className="qd-sticky-bg" />
        {!editing && (
          <foreignObject x={it.x} y={it.y} width={it.w} height={it.h} style={{ pointerEvents: 'none' }}>
            <div className="qd-sticky-text" style={{ fontSize: it.fs || 18 }}>
              {it.text}
            </div>
          </foreignObject>
        )}
      </g>
    );
  }
  if (it.type === 'image') {
    return (
      <g data-id={it.id}>
        <image href={it.src} x={it.x} y={it.y} width={it.w} height={it.h} preserveAspectRatio="none" />
      </g>
    );
  }
  return null;
}

// Kanban dentro do quadro: faz parte do quadro (zoom igual a tudo, sem janela).
// O nome em cima arrasta; o cantinho muda o tamanho quando está selecionado.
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
      <div className="qd-embed-head qd-kb-label" onPointerDown={(e) => e.button !== 2 && onStartMove(e)} title="Arraste para mover · botão direito: camada">
        <span className="qd-embed-k">K</span>
        <span className="qd-embed-name">{board ? board.title || 'Quadro' : 'Quadro do Kanban apagado'}</span>
      </div>
      <div className="qd-kb-body" onPointerDownCapture={dragScroll} title="Shift + rodinha ou Shift + arrastar: rolar o Kanban">
        {board ? (
          <KbLayerHost.Provider value={layerHost}>
            <KanbanBoard board={board} store={nstore} index={boards.indexOf(board)} total={boards.length} boardFolders={nstore.boardFolders || []} />
          </KbLayerHost.Provider>
        ) : (
          <p className="qd-embed-empty">Este quadro não existe mais no Kanban.</p>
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
  const win = useWindowSizes({ windowKey: 'qd-window', viewKey: 'qd-view', isMobile, panelRef, defaultView: 'full', small: { width: 900, height: 620 } });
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
  const [color, setColor] = useState('ink');
  const [size, setSize] = useState(4);
  // caneta / mesa digitalizadora: grossura, pressão e estabilizador (ficam salvos)
  const [pen, setPen] = useState(() => {
    try {
      return { size: 4, pressure: true, stab: 3, ...JSON.parse(localStorage.getItem('orbe-quadro-pen-v1') || '{}') };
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
  const [stickyColor, setStickyColor] = useState(STICKY[0]);
  const [selected, setSelected] = useState([]);
  const [editing, setEditing] = useState(null); // id do texto/notinha sendo editado
  const [draft, setDraft] = useState(null);
  const [marquee, setMarquee] = useState(null);
  const [bgMenu, setBgMenu] = useState(false);
  const [ctx, setCtx] = useState(null); // menu do botão direito: { x, y }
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
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(keyFor(pid), JSON.stringify(syncCurrent()));
      } catch {
        /* sem espaço */
      }
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, view, bg, pid, activeId, boardList]);

  // ---------- quadros: trocar, criar, renomear, apagar ----------
  const openBoard = (id) => {
    const d = syncCurrent();
    const b = d.boards.find((x) => x.id === id);
    if (!b) return;
    setBoardsMenu(false);
    if (id === activeId) return;
    sfx.play('tick');
    past.current = [];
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
    const name = await askText({ title: 'Nome do quadro', value: cur ? cur.name : '', yes: 'Salvar' });
    if (name == null || !String(name).trim()) return;
    setBoardList((l) => l.map((b) => (b.id === id ? { ...b, name: String(name).trim().slice(0, 60) } : b)));
  };
  const deleteQuadro = async (id) => {
    const cur = boardList.find((b) => b.id === id);
    const ok = await ask({ title: `Apagar “${cur ? cur.name : 'quadro'}”?`, message: 'Tudo o que está nele sai junto. Os quadros do Kanban que estavam nele continuam no Kanban.', yes: 'Apagar', danger: true });
    if (!ok) return;
    sfx.play('delete');
    const d = syncCurrent();
    let rest = d.boards.filter((b) => b.id !== id);
    if (!rest.length) rest = [{ id: uid(), name: 'Quadro 1', items: [], view: null, bg: 'dots' }];
    d.boards = rest;
    setBoardList(rest.map(({ id: i, name }) => ({ id: i, name })));
    if (id === activeId) {
      const b = rest[0];
      past.current = [];
      future.current = [];
      setSelected([]);
      setItems(b.items || []);
      setView(b.view || centerView());
      setBg(b.bg || 'dots');
      setActiveId(b.id);
    }
  };

  // ---------- desfazer ----------
  const commit = useCallback((next) => {
    past.current.push(itemsRef.current);
    if (past.current.length > 120) past.current.shift();
    future.current = [];
    setItems(next);
  }, []);
  const undo = () => {
    const prev = past.current.pop();
    if (!prev) return;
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
    commit(itemsRef.current.filter((i) => !ids.includes(i.id)));
    setSelected([]);
  };
  const duplicateSelected = () => {
    if (!selected.length) return;
    const ids = withContents(selected, itemsRef.current);
    const copies = itemsRef.current.filter((i) => ids.includes(i.id)).map((i) => ({ ...moveItem(i, 24, 24), id: uid() }));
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
    const t = TOOLS.find((x) => x[3] === k);
    if (t) {
      e.preventDefault();
      setTool(t[0]);
    }
  };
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
    const g = e.target.closest && e.target.closest('[data-id]');
    return g ? g.getAttribute('data-id') : null;
  };
  const eraseAt = (e) => {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const g = el && el.closest && el.closest('.qd-canvas [data-id]');
    if (!g) return;
    const id = g.getAttribute('data-id');
    setItems((list) => list.filter((i) => i.id !== id));
  };

  const onPointerDown = (e) => {
    if (e.target.closest('.qd-ui') || e.target.closest('.qd-edit') || e.target.closest('.qd-embed')) return;
    setCtx(null);
    if (e.button === 2) return; // botão direito: só o menu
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
    // com caneta: o dedo só anda pelo quadro (a mão apoiada não risca)
    const fingerOnly = e.pointerType === 'touch' && penSeen.current && tool !== 'select';
    const panning = fingerOnly || e.button === 1 || spaceDown || tool === 'hand' || (tool === 'select' && !id && !handle && !e.shiftKey);
    if (panning) {
      drag.current = { kind: 'pan', sx: e.clientX, sy: e.clientY, vx: viewRef.current.x, vy: viewRef.current.y };
      if (tool === 'select' && !id) setSelected([]);
      return;
    }
    if (e.button !== 0) return;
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
    if (tool === 'eraser') {
      drag.current = { kind: 'erase', before: itemsRef.current };
      eraseAt(e);
      return;
    }
    if (tool === 'pen') {
      const isPen = e.pointerType === 'pen';
      const p0 = isPen ? e.pressure || 0.5 : 0.5;
      drag.current = { kind: 'draw', smooth: [wx, wy, p0], isPen };
      setDraft({ id: uid(), type: 'pen', points: [[wx, wy, p0]], color, size: pen.size, pr: isPen && pen.pressure });
      return;
    }
    if (tool === 'rect' || tool === 'ellipse') {
      drag.current = { kind: 'draw' };
      setDraft({ id: uid(), type: tool, x: wx, y: wy, w: 0, h: 0, color, size });
      return;
    }
    if (tool === 'arrow') {
      drag.current = { kind: 'draw' };
      setDraft({ id: uid(), type: 'arrow', shape: arrowShape, x1: wx, y1: wy, x2: wx, y2: wy, color, size });
      return;
    }
    if (tool === 'text') {
      e.preventDefault(); // o clique não rouba o foco da caixa de escrever
      const it = { id: uid(), type: 'text', text: '', x: wx, y: wy - 12, fs: 24, color };
      setItems((list) => [...list, it]);
      past.current.push(itemsRef.current);
      setSelected([it.id]);
      setEditing(it.id);
      setTool('select');
      return;
    }
    if (tool === 'sticky') {
      e.preventDefault();
      const it = { id: uid(), type: 'sticky', text: '', x: wx - 100, y: wy - 80, w: 200, h: 160, fs: 18, fill: stickyColor };
      addItems([it]);
      setEditing(it.id);
      setTool('select');
    }
  };

  const onPointerMove = (e) => {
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
    if (d.kind === 'draw') {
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
    if ((d.kind === 'move' && d.moved) || d.kind === 'resize' || d.kind === 'erase') {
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
      const inside = itemsRef.current.filter((it) => touchesRect(it, m)).map((i) => i.id);
      // Ctrl junto: soma à seleção que já tinha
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
    const b = { id: kid('kb'), title: `Quadro ${(nstore.boards || []).length + 1}`, layout: 'board', groups: DEF.map((name, i) => ({ id: kid('kg'), name, color: COLORS[i] })), cards: [] };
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
  const canResize = sel.length === 1 && ['rect', 'ellipse', 'sticky', 'image', 'text'].includes(sel[0].type);
  const penSel = sel.length > 0 && sel.every((i) => i.type === 'pen');
  const arrowSel = sel.length > 0 && sel.every((i) => i.type === 'arrow');
  const editItem = editing ? items.find((i) => i.id === editing) : null;
  const gs = 24 * view.z;
  const bgStyle =
    bg === 'plain'
      ? {}
      : {
          backgroundSize: bg === 'lines' ? `100% ${gs}px` : `${gs}px ${gs}px`,
          backgroundPosition: `${view.x}px ${view.y}px`
        };
  const selColor = sel.length ? sel[0].color || 'ink' : color;
  const setSelColor = (c) => {
    setColor(c);
    if (sel.length) commit(items.map((i) => (selected.includes(i.id) && i.type !== 'image' && i.type !== 'sticky' ? { ...i, color: c } : i)));
  };
  const showStyle = ['pen', 'rect', 'ellipse', 'arrow', 'text'].includes(tool) || sel.some((i) => !['image', 'sticky', 'kanban'].includes(i.type));
  const showPen = tool === 'pen' || penSel;
  const showArrow = tool === 'arrow' || arrowSel;
  const showSticky = tool === 'sticky' || (sel.length > 0 && sel.every((i) => i.type === 'sticky'));
  const cursor = spaceDown || tool === 'hand' ? 'grab' : tool === 'select' ? 'default' : tool === 'eraser' ? 'cell' : tool === 'text' ? 'text' : 'crosshair';

  return (
    <div
      ref={panelRef}
      className={`qd-root qd-win-${isMobile ? 'phone' : winView} ${winStyle ? 'qd-floating' : ''} ${dark ? 'qd-dark' : 'qd-light'}`}
      style={winStyle}
      role="dialog"
      aria-label="Quadro Digital"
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
            {items.map((it) => (
              <Item key={it.id} it={it} editing={editing === it.id} />
            ))}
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
            {marquee && <rect className="qd-marquee" x={marquee.x} y={marquee.y} width={marquee.w} height={marquee.h} strokeWidth={1 / view.z} />}
          </g>
        </svg>
        <div className="qd-html" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})`, '--qz': view.z }}>
          {items
            .filter((it) => it.type === 'kanban')
            .map((it) => (
              <KanbanItem
                key={it.id}
                it={it}
                nstore={nstore}
                dark={dark}
                selected={selected.includes(it.id)}
                layerHost={layerHost}
                zoom={view.z}
                onStartMove={(e) => startEmbedDrag(e, it, 'move')}
                onStartResize={(e) => startEmbedDrag(e, it, 'resize')}
              />
            ))}
        </div>
        {items.length === 0 && !draft && (
          <div className="qd-empty">
            <b>Quadro Digital</b>
            <span>Escolha uma ferramenta na barra e comece. Duplo clique escreve. Arraste o vazio para andar, rodinha para zoom.</span>
          </div>
        )}
      </div>

      <div ref={setLayerHost} className={`arvore-root nr-root qd-kb-layer ${dark ? 'dark-mode' : ''}`} />

      {ctx && selected.length > 0 && (
        <div className="qd-ui qd-ctx" style={{ left: Math.min(ctx.x, window.innerWidth - 230), top: Math.min(ctx.y, window.innerHeight - 290) }} onContextMenu={(e) => e.preventDefault()}>
          <small>Camada</small>
          <button type="button" onClick={() => (layer('front'), setCtx(null))}>
            ⤒ Trazer para a frente
          </button>
          <button type="button" onClick={() => (layer('up'), setCtx(null))}>
            ↑ Avançar uma camada
          </button>
          <button type="button" onClick={() => (layer('down'), setCtx(null))}>
            ↓ Recuar uma camada
          </button>
          <button type="button" onClick={() => (layer('back'), setCtx(null))}>
            ⤓ Mandar para trás de tudo
          </button>
          <span className="qd-ctx-sep" />
          <button type="button" onClick={() => (pinReference(), setCtx(null))}>
            📌 Nova referência com isto
          </button>
          {allRefs.map((rf, i) => (
            <button key={rf.id} type="button" onClick={() => (sendToRef(rf.id), setCtx(null))}>
              ➜ Mandar para a referência {i + 1}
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
                ↗ Abrir no Kanban
              </button>
            );
          })()}
          <button type="button" onClick={() => (duplicateSelected(), setCtx(null))}>
            ⧉ Duplicar
          </button>
          <button type="button" className="danger" onClick={() => (removeSelected(), setCtx(null))}>
            🗑 Apagar
          </button>
        </div>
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
                  background: editItem.fill
                }
              : {
                  left: view.x + editItem.x * view.z,
                  top: view.y + editItem.y * view.z,
                  fontSize: (editItem.fs || 24) * view.z,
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

      {/* ---------- barra de ferramentas ---------- */}
      <div className="qd-ui qd-toolbar" role="toolbar" aria-label="Ferramentas">
        {TOOLS.map(([id, icon, label]) => (
          <button key={id} type="button" className={`qd-tool ${tool === id ? 'on' : ''}`} title={label} aria-label={label} onClick={() => setTool(id)}>
            {icon}
          </button>
        ))}
        <span className="qd-sep" />
        <button type="button" className="qd-tool" title="Imagem do PC (ou Ctrl+V / arrastar para o quadro)" aria-label="Imagem" onClick={() => fileRef.current && fileRef.current.click()}>
          🖼
        </button>
        <button
          type="button"
          className="qd-tool qd-k"
          title="R · Referência: um quadrinho seu por cima de todo o programa (mesmo com o Quadro fechado). Com algo selecionado, vai uma cópia; sem nada, abre vazio para pôr imagens"
          aria-label="Referência"
          onClick={pinReference}
        >
          R
        </button>
        <div className="qd-k-wrap">
          <button type="button" className={`qd-tool qd-k ${kanbanMenu ? 'on' : ''}`} title="Kanban dentro do quadro (o mesmo do Kanban, muda nos dois)" aria-label="Kanban" onClick={() => setKanbanMenu((v) => !v)}>
            K
          </button>
          {kanbanMenu && (
            <div className="qd-pop qd-k-menu">
              <small>Pôr um quadro do Kanban aqui</small>
              {(nstore.boards || []).map((b) => (
                <button key={b.id} type="button" onClick={() => addKanban(b.id)}>
                  <span className="qd-embed-k">K</span> {b.title || 'Quadro'}
                </button>
              ))}
              <button type="button" className="qd-pop-new" onClick={newKanbanHere}>
                ＋ Novo quadro do Kanban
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

      {(showStyle || showSticky) && (
        <div className="qd-ui qd-style">
          {showStyle &&
            INKS.map((c) => (
              <button key={c} type="button" className={`qd-swatch ${selColor === c ? 'on' : ''}`} style={{ '--sw': colorOf(c) }} title={c === 'ink' ? 'Tinta' : c} onClick={() => setSelColor(c)} />
            ))}
          {showStyle && <span className="qd-sep" />}
          {showArrow &&
            ARROWS.map(([id, icon, label]) => (
              <button
                key={id}
                type="button"
                className={`qd-tool small ${(arrowSel ? sel[0].shape || 'straight' : arrowShape) === id ? 'on' : ''}`}
                title={label}
                onClick={() => {
                  setArrowShape(id);
                  if (arrowSel) commit(items.map((i) => (selected.includes(i.id) ? { ...i, shape: id } : i)));
                }}
              >
                {icon}
              </button>
            ))}
          {showArrow && <span className="qd-sep" />}
          {showPen && (
            <div className="qd-pen-opts">
              <label title="Grossura do traço">
                <span>Grossura</span>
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
              <label title="Deixa o traço mais suave (bom para mesa digitalizadora e para escrever bonito)">
                <span>Estabilizador</span>
                <input type="range" min="0" max="10" value={pen.stab} onChange={(e) => setPen((p) => ({ ...p, stab: Number(e.target.value) }))} />
                <b>{pen.stab}</b>
              </label>
              <button
                type="button"
                className={`qd-chip ${pen.pressure ? 'on' : ''}`}
                title="Com caneta digital, o traço engrossa e afina conforme a força"
                onClick={() => setPen((p) => ({ ...p, pressure: !p.pressure }))}
              >
                ✒ Pressão {pen.pressure ? 'ligada' : 'desligada'}
              </button>
            </div>
          )}
          {showStyle &&
            !showPen &&
            SIZES.map((s) => (
              <button
                key={s}
                type="button"
                className={`qd-size ${size === s ? 'on' : ''}`}
                title={`Espessura ${s}`}
                onClick={() => {
                  setSize(s);
                  if (sel.length) commit(items.map((i) => (selected.includes(i.id) && ['pen', 'rect', 'ellipse', 'arrow'].includes(i.type) ? { ...i, size: s } : i)));
                }}
              >
                <i style={{ height: s + 1 }} />
              </button>
            ))}
          {showSticky &&
            STICKY.map((c) => (
              <button
                key={c}
                type="button"
                className={`qd-swatch sticky ${(sel.length ? sel[0].fill : stickyColor) === c ? 'on' : ''}`}
                style={{ '--sw': c }}
                title="Cor da notinha"
                onClick={() => {
                  setStickyColor(c);
                  if (sel.length) commit(items.map((i) => (selected.includes(i.id) && i.type === 'sticky' ? { ...i, fill: c } : i)));
                }}
              />
            ))}
          {sel.length > 0 && (
            <>
              <span className="qd-sep" />
              <button type="button" className="qd-tool small" title="Duplicar (Ctrl+D)" onClick={duplicateSelected}>
                ⧉
              </button>
              <button type="button" className="qd-tool small danger" title="Apagar (Delete)" onClick={removeSelected}>
                🗑
              </button>
            </>
          )}
        </div>
      )}

      {/* canto de cima: título, fundo, dia/noite, fechar */}
      <div className="qd-ui qd-title" onPointerDown={(e) => startWinDrag(e, 'move')}>
        <button type="button" className="qd-title-btn" onClick={() => setBoardsMenu((v) => !v)} title="Seus quadros">
          <span className="qd-title-name">{(boardList.find((b) => b.id === activeId) || {}).name || 'Quadro'}</span>
          <span className="qd-caret">▾</span>
        </button>
        {boardsMenu && (
          <div className="qd-pop qd-boards">
            <small>Quadro Digital · seus quadros</small>
            {boardList.map((b) => (
              <div key={b.id} className={`qd-board-row ${b.id === activeId ? 'on' : ''}`}>
                <button type="button" className="qd-board-open" onClick={() => openBoard(b.id)} onDoubleClick={() => renameQuadro(b.id)}>
                  {b.name}
                </button>
                <button type="button" className="qd-board-act" title="Renomear" onClick={() => renameQuadro(b.id)}>
                  ✎
                </button>
                <button type="button" className="qd-board-act danger" title="Apagar este quadro" onClick={() => deleteQuadro(b.id)}>
                  🗑
                </button>
              </div>
            ))}
            <button type="button" className="qd-pop-new" onClick={newQuadro}>
              ＋ Novo quadro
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
            fullLabel="Tela cheia"
          />
        )}
        <div className="qd-bg-wrap">
          <button type="button" className="qd-tool" title="Fundo do quadro" aria-label="Fundo do quadro" onClick={() => setBgMenu((v) => !v)}>
            ⠿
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
                  {name}
                </button>
              ))}
              <button
                type="button"
                className="danger"
                onClick={async () => {
                  setBgMenu(false);
                  if (!itemsRef.current.length) return;
                  const ok = await ask({ title: 'Limpar o quadro?', message: 'Tudo o que está nele sai (dá para desfazer com Ctrl+Z).', yes: 'Limpar', danger: true });
                  if (ok) {
                    commit([]);
                    setSelected([]);
                  }
                }}
              >
                🧹 Limpar o quadro
              </button>
            </div>
          )}
        </div>
        <button type="button" className="qd-tool" title={dark ? 'Modo diurno' : 'Modo noturno'} onClick={toggleDark}>
          {dark ? '☀' : '☾'}
        </button>
        <button
          type="button"
          className="qd-tool"
          title="Fechar (Esc)"
          aria-label="Fechar"
          onClick={() => {
            sfx.play('tick');
            setQuadroOpen(false);
          }}
        >
          ✕
        </button>
      </div>
      {!isMobile && winView !== 'full' && (
        <>
          <span className="fw-resize br" onPointerDown={(e) => startWinDrag(e, 'br')} title="Arraste para mudar o tamanho" aria-hidden="true" />
          <span className="fw-resize tr" onPointerDown={(e) => startWinDrag(e, 'tr')} title="Arraste para mudar o tamanho" aria-hidden="true" />
        </>
      )}

      {/* canto de baixo: desfazer e zoom */}
      <div className="qd-ui qd-bottom">
        <button type="button" className="qd-tool small" title="Desfazer (Ctrl+Z)" onClick={undo}>
          ↶
        </button>
        <button type="button" className="qd-tool small" title="Refazer (Ctrl+Y)" onClick={redo}>
          ↷
        </button>
        <span className="qd-sep" />
        <button type="button" className="qd-tool small" title="Diminuir (-)" onClick={() => zoomCenter(1 / 1.2)}>
          −
        </button>
        <button type="button" className="qd-zoom" title="Ver tudo (0)" onClick={fitAll}>
          {Math.round(view.z * 100)}%
        </button>
        <button type="button" className="qd-tool small" title="Aumentar (+)" onClick={() => zoomCenter(1.2)}>
          +
        </button>
      </div>
    </div>
  );
}
