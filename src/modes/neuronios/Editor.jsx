import { createPortal } from 'react-dom';
import React, { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { getMediaUrl, putMedia, shrinkImage } from '../../shared/mediaStore.js';
// Estúdio de imagem (cortar, girar, grifar, texto…): só carrega quando é aberto
const ImageStudio = lazy(() => import('./ImageStudio.jsx'));
import { ask, choose } from '../../shared/Dialog.jsx';
import SkillLink from '../../shared/SkillLink.jsx';
import ToolIcon from '../../shared/ToolIcon.jsx';
import { sfx } from '../arvore/lib/sound.js';
import { cleanHtml, escapeHtml, linksIn, peekNeuronios, noteLinks, normalizeTag, pageMirrorOf, pagelinkHtml, pagesIn, plainText, tagColor, wikilinkHtml } from './store.js';
import LinkPicker from './LinkPicker.jsx';
import TagPicker from './TagPicker.jsx';
import { installHoldDrag } from './holdDrag.js';
import { NBSP, insertHtmlAt, pasteHtmlFrom } from '../../shared/pasteText.js';
import ColorPicker from './ColorPicker.jsx';
import EmojiPicker from './EmojiPicker.jsx';
import BalloonLayer from './BalloonLayer.jsx';
import { chartFigureHtml, chartSvg, decodeChart, encodeChart, leftOf, NEW_PLACE, normalizeChart, orientOf, placeOf, setOrient, stretch } from '../../shared/charts/chartCore.js';
import { sourceOf } from '../../shared/charts/chartDates.js';
import ChartBar from '../../shared/charts/ChartBar.jsx';
import { listCharts, newerChart, stampChart } from '../../shared/charts/chartLinks.js';
import { chartFromParts } from '../../shared/charts/chartParse.js';
import { chartImage, selectionParts } from '../../shared/charts/chartSelection.js';
import { refreshRotinasBlocks, rotinasFigureHtml } from '../../rotinas/sheetHtml.js';
import { openRotinasSheet } from '../../rotinas/rotinasStore.js';
import RtIcon from '../../rotinas/RtIcon.jsx';

// lápis arco-íris: dá para entender que ele troca de cor
const PencilIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <defs>
      <linearGradient id="nr-rainbow" gradientUnits="userSpaceOnUse" x1="4" y1="20" x2="20" y2="4">
        {['#ff5c7a', '#ff9f43', '#ffd93d', '#4ade80', '#38bdf8', '#a78bfa'].map((c, i) => (
          <stop key={c} offset={i / 5} style={{ stopColor: c }} />
        ))}
      </linearGradient>
    </defs>
    <path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19zM13.5 7l3.5 3.5" stroke="url(#nr-rainbow)" />
  </svg>
);
const MarkerIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#fcd34d" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 11l8-8 4 4-8 8zM9 11l4 4-3 3H6l-1-1 1-3zM3 21h7" />
  </svg>
);

// "Trocar o texto pelo gráfico": lembra a última escolha
const SWAP_KEY = 'nr-chart-swap';
const readSwap = () => {
  try {
    return JSON.parse(localStorage.getItem(SWAP_KEY)) === true;
  } catch {
    return false;
  }
};
const saveSwap = (v) => {
  try {
    localStorage.setItem(SWAP_KEY, JSON.stringify(Boolean(v)));
  } catch {
    /* só não lembra */
  }
};

const isSheet = (el) => el.classList.contains('nr-rotinas');
/** lugar do bloco na nota (largura, posição para os lados, fileira), lido e escrito no próprio elemento */
const readPlace = (f) => {
  const size = Math.round(parseFloat(f.style.width) || 100);
  const left = parseFloat(f.style.marginLeft);
  return { size, z: Number(f.dataset.z) || 1, x: Number.isFinite(left) && size < 100 ? Math.max(0, Math.min(100, (left / (100 - size)) * 100)) : 50, row: f.dataset.align === 'row' };
};
const writePlace = (f, p) => {
  f.style.width = p.size < 100 ? `${p.size}%` : '';
  f.style.marginLeft = !p.row && p.size < 100 && Math.abs(p.x - 50) > 0.5 ? `${leftOf(p)}%` : '';
  // a planilha encolhe inteira (letras junto), como o gráfico
  if (isSheet(f)) f.style.zoom = p.size < 100 ? String(Math.max(0.35, p.size / 100)) : '';
  if (p.z && Math.abs(p.z - 1) > 0.005) f.dataset.z = String(Math.round(p.z * 100) / 100);
  else delete f.dataset.z;
  if (p.row) f.dataset.align = 'row';
  else delete f.dataset.align;
  if (!f.getAttribute('style')) f.removeAttribute('style');
};

/** barrinha do gráfico/planilha na nota, com os cantos para mudar o tamanho (o lado oposto fica parado, como no Quadro) */
function BlockBar({ bar, onPlace, onHold, ...rest }) {
  const [sizing, setSizing] = useState(false);
  const sheet = isSheet(bar.el);
  const box = bar.el.getBoundingClientRect();
  const foot = Math.min(box.bottom, bar.bottom - 6); // maior que a tela: os cantos ficam no fim da parte visível
  const startSize = (e, side) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const line = bar.el.parentElement.getBoundingClientRect();
    const full = line.width || 1;
    const from = { left: box.left - line.left, width: box.width, height: box.height, x: e.clientX, y: e.clientY };
    let place = readPlace(bar.el);
    const z0 = place.z;
    setSizing(true);
    onHold(true);
    document.body.classList.add('fw-dragging');
    const move = (ev) => {
      const width = Math.max(full * 0.2, Math.min(full, from.width + (ev.clientX - from.x) * side));
      const left = Math.max(0, Math.min(full - width, side > 0 ? from.left : from.left + from.width - width));
      const { z } = stretch({ w: from.width, h: from.height, z: z0 }, 0, ev.clientY - from.y);
      place = { ...place, z: sheet ? 1 : z, size: Math.round((width / full) * 100), x: full - width > 1 ? (left / (full - width)) * 100 : 50 };
      onPlace(place, false);
    };
    const up = () => {
      document.body.classList.remove('fw-dragging');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      setSizing(false);
      onHold(false);
      onPlace(place, true);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  return (
    <ChartBar
      {...rest}
      onHold={onHold}
      busy={sizing}
      model={sheet ? null : decodeChart(bar.el.getAttribute('data-chart')) || normalizeChart()}
      sheet={sheet ? (bar.el.getAttribute('data-rotinas') === 'month' ? 'month' : 'week') : null}
      style={{ right: bar.right, top: bar.top }}
      top={bar.top}
      inside={(node) => bar.el.contains(node)}
    >
      {[1, -1].map((side) => (
        <span key={side} className="nr-fig-handle" style={{ left: side > 0 ? box.right - 10 : box.left - 4, top: foot - 10, cursor: side > 0 ? 'nwse-resize' : 'nesw-resize' }} onPointerDown={(e) => startSize(e, side)} title={tx('Arraste para mudar o tamanho')} />
      ))}
      {sizing && (
        <span className="nr-chart-size" style={{ left: box.left + box.width / 2, top: foot - 34 }}>
          {readPlace(bar.el).size}%
        </span>
      )}
    </ChartBar>
  );
}

// gráficos da nota: redesenha com a versão atual do desenho (ex.: total nas barras)
const drawChart = (f, model = decodeChart(f.getAttribute('data-chart'))) => {
  if (!model) return;
  // Ctrl + rodinha na nota: o gráfico acompanha o tamanho do texto.
  // Nota larga (tela cheia): ganha espaço para os dados, em vez de letras gigantes.
  // Gráfico estreitado (arrastando o canto): as letras ficam do mesmo tamanho e os itens se juntam.
  const zoom = Number(getComputedStyle(f).getPropertyValue('--np-zoom')) || 1;
  const line = Math.max(780, (f.parentElement || f).getBoundingClientRect().width);
  const place = readPlace(f);
  const full = (zoom * place.z * 780) / line;
  f.innerHTML = chartSvg(model, full / (place.size / 100), full);
};
const refreshCharts = (el) => {
  el.querySelectorAll('.nr-chart').forEach((f) => {
    f.setAttribute('contenteditable', 'false');
    const model = decodeChart(f.getAttribute('data-chart'));
    // mudou em outra nota enquanto esta estava trancada: pega a versão mais nova
    const fresh = model && newerChart(model, peekNeuronios().notes);
    if (fresh) f.setAttribute('data-chart', encodeChart(fresh));
    drawChart(f, fresh || model);
  });
  // 📋 Planilha de Rotinas: sempre com as rotinas de agora
  refreshRotinasBlocks(el);
};
import '../../shared/charts/charts.css';
const ChartEditor = lazy(() => import('../../shared/charts/ChartEditor.jsx'));
import NoteIcon, { fileToIcon } from './NoteIcon.jsx';
import { ImageMenu, ImageViewer } from './ImageViewer.jsx';
import { figWidth, isRow, joinRow, neighborPhoto, rowTargetAt } from './figRow.js';
import { askOpenVideo, isVideoUrl, linkifyVideos } from '../../shared/videoLinks.js';
import { isNewWindowClick, openNoteWindow } from '../../shared/noteWindows.js';
import { isImageFile } from '../../shared/dropAnywhere.js';
import { popOpenPage, pushOpenPage } from '../../shared/openPage.js';
import { sanitizeHtml } from '../arvore/lib/html.js';
import { askUnlock, noteLockerAll, useLocks } from '../../shared/locks.js';
import { tx, getLocale } from '../../i18n/index.jsx';

// Cores do marca-texto (a escolhida fica lembrada)
// uma de cada: amarelo, laranja, vermelho, rosa, lilás, azul, ciano, verde, lima, cinza
const HIGHLIGHT_COLORS = ['#fde68a', '#fed7aa', '#fecaca', '#fbcfe8', '#e9d5ff', '#bfdbfe', '#a5f3fc', '#bbf7d0', '#d9f99d', '#e5e7eb'];
const HL_KEY = 'nr-highlight-color';
const HL_ALPHA_KEY = 'nr-highlight-alpha';
const loadHlAlpha = () => {
  try {
    const v = Number(localStorage.getItem(HL_ALPHA_KEY));
    return v >= 0.1 && v <= 1 ? v : 0.45; // mais transparente por padrão
  } catch {
    return 0.45;
  }
};
// #rrggbb + opacidade → rgba(...)
const withAlpha = (hex, a) => {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
  if (!m) return hex;
  return `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${a})`;
};

// Cor do lápis (cor do texto)
const TEXT_COLORS = ['#1f2937', '#64748b', '#dc2626', '#ea580c', '#ca8a04', '#16a34a', '#0d9488', '#2563eb', '#7c3aed', '#db2777', '#f8fafc', '#93c5fd'];
const TEXT_KEY = 'nr-text-color';
const loadTextColor = () => {
  try {
    return localStorage.getItem(TEXT_KEY) || '#2563eb';
  } catch {
    return '#2563eb';
  }
};
const loadHl = () => {
  try {
    return localStorage.getItem(HL_KEY) || HIGHLIGHT_COLORS[0];
  } catch {
    return HIGHLIGHT_COLORS[0];
  }
};

// Imagem → texto (data URL), diminuída para não lotar o espaço do navegador
const MAX_IMG_SIDE = 1100;
const readImage = (file) =>
  new Promise((resolve, reject) => {
    if (!file || !isImageFile(file)) return reject(new Error(tx('não é imagem')));
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const src = reader.result;
      // GIF pequeno fica como está (para manter a animação)
      if (file.type === 'image/gif' && file.size <= 3 * 1024 * 1024) return resolve(src);
      const img = new Image();
      img.onerror = () => reject(new Error(tx('imagem inválida')));
      img.onload = () => {
        const k = Math.min(1, MAX_IMG_SIDE / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * k));
        const h = Math.max(1, Math.round(img.height * k));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        let out = canvas.toDataURL('image/webp', 0.82);
        if (!out.startsWith('data:image/webp')) out = canvas.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.85);
        resolve(out);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });

// =========================================================
// EDITOR DO NEURÔNIO (fica ao lado do mapa)
// Abas · título · tags · barra de formatação · [[ligações]]
// Atalhos de escrita: "# ", "## ", "### ", "- ", "1. ", "> ", "[] "
// +Pag cria uma página dentro do neurônio: um texto dentro do texto,
// que abre numa janela dentro da janela (e pode ter páginas dentro dela)
// =========================================================

const BLOCKS = [
  ['p', 'Parágrafo'],
  ['h1', 'Título 1'],
  ['h2', 'Título 2'],
  ['h3', 'Título 3'],
  ['blockquote', 'Citação'],
  ['pre', 'Bloco de código']
];

// O que foi digitado logo antes do cursor abre a lista de sugestões
const TRIGGERS = {
  page: /\+pag(?:[ \u00a0]([^\n+]{0,40}))?$/i,
  link: /\[\[([^\]\n[]{0,40})$/
};

const timeAgo = (iso) => {
  if (!iso) return '';
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return tx('agora mesmo');
  if (s < 3600) return tx('há {v1} min', { v1: Math.floor(s / 60) });
  if (s < 86400) return tx('há {v1} h', { v1: Math.floor(s / 3600) });
  return new Date(iso).toLocaleDateString(getLocale(), { day: '2-digit', month: 'short', year: 'numeric' });
};

// Bloco (parágrafo, título, item...) onde está o cursor
const currentBlock = (editor) => {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  let node = sel.anchorNode;
  while (node && node !== editor) {
    if (node.nodeType === 1 && /^(P|DIV|H1|H2|H3|LI|BLOCKQUOTE|PRE)$/.test(node.tagName)) return node;
    node = node.parentNode;
  }
  return null;
};

// ---------- Formatos que "grudam" no cursor ----------
// Elemento em volta do cursor que passa no teste (ex.: <code>, marca-texto)
const inlineAncestor = (editor, test) => {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  let node = sel.anchorNode;
  while (node && node !== editor) {
    if (node.nodeType === 1 && test(node)) return node;
    node = node.parentNode;
  }
  return null;
};
const isHighlight = (el) =>
  el.tagName === 'MARK' || Boolean(el.style && el.style.backgroundColor && !/transparent|rgba\(0, 0, 0, 0\)/.test(el.style.backgroundColor));
const isInlineCode = (el) => el.tagName === 'CODE' && !el.closest('pre');
// Põe o cursor logo depois do elemento: o que for digitado já sai sem aquele formato
const caretAfter = (el) => {
  const sel = window.getSelection();
  let next = el.nextSibling;
  if (!next || next.nodeType !== 3) {
    next = document.createTextNode('​');
    el.after(next);
  }
  const r = document.createRange();
  r.setStart(next, next.textContent.startsWith('​') ? 1 : 0);
  r.collapse(true);
  sel.removeAllRanges();
  sel.addRange(r);
};
const unwrap = (el) => {
  const parent = el.parentNode;
  while (el.firstChild) parent.insertBefore(el.firstChild, el);
  parent.removeChild(el);
};
const placeCaret = (node, offset) => {
  const sel = window.getSelection();
  const r = document.createRange();
  r.setStart(node, offset);
  r.collapse(true);
  sel.removeAllRanges();
  sel.addRange(r);
};
// Texto antes/depois do cursor dentro de um elemento
const textAround = (container) => {
  const sel = window.getSelection();
  const r = sel.getRangeAt(0);
  const before = document.createRange();
  before.selectNodeContents(container);
  before.setEnd(r.startContainer, r.startOffset);
  const after = document.createRange();
  after.selectNodeContents(container);
  after.setStart(r.endContainer, r.endOffset);
  // <br> conta como quebra de linha (o Chrome usa <br> dentro do bloco de código)
  const flat = (range) => {
    let out = '';
    const walk = (n) => {
      if (n.nodeType === 3) out += n.data;
      else if (n.nodeName === 'BR') out += '\n';
      else n.childNodes.forEach(walk);
    };
    range.cloneContents().childNodes.forEach(walk);
    return out;
  };
  return { before: flat(before), after: flat(after) };
};

export default function EditorPane({ store, openIds, activeId, onActivate, onCloseTab, onCloseAll, onOpen, onBackToMap, onDelete, fw }) {
  const note = activeId ? store.byId.get(activeId) : null;
  // nota com senha (dela ou de uma pasta): pede a senha antes de mostrar
  useLocks();
  const lockCtx = { folders: store.folders || [], boards: store.boards || [], boardFolders: store.boardFolders || [] };
  // espelho de página: o cadeado que vale é o da nota dona
  const lockNote = note && note.pageOf ? store.byId.get(note.pageOf.noteId) || note : note;
  const blocked = lockNote ? noteLockerAll(lockNote, lockCtx) : null;
  const unlock = async () => {
    if (blocked) await askUnlock(blocked, blocked === lockNote || blocked.encOnly ? 'a nota' : blocked.cards ? 'o quadro' : 'a pasta', 'nr');
  };
  const paneRef = useRef(null);
  // 🪟 arrastar uma aba para FORA da janela: ela vira uma janela própria
  // (dá para ter 2, 3… neurônios abertos lado a lado). Soltar dentro = só um clique.
  const [ghost, setGhost] = useState(null); // { id, title, x, y, out }
  const startTabDrag = (e, id, title) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    e.stopPropagation(); // não arrasta a janela inteira
    const x0 = e.clientX;
    const y0 = e.clientY;
    let moved = false;
    const outside = (x, y) => {
      const r = paneRef.current && paneRef.current.getBoundingClientRect();
      return !r || x < r.left - 12 || x > r.right + 12 || y < r.top - 12 || y > r.bottom + 12;
    };
    const move = (ev) => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return;
      moved = true;
      setGhost({ id, title, x: ev.clientX, y: ev.clientY, out: outside(ev.clientX, ev.clientY) });
    };
    const up = (ev) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setGhost(null);
      if (!moved) return onActivate(id);
      if (outside(ev.clientX, ev.clientY)) {
        sfx.play('open');
        openNoteWindow(id, { x: ev.clientX, y: ev.clientY });
        onCloseTab(id);
      }
      return undefined;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <section ref={paneRef} className={`nr-editor-pane ${fw && fw.floating ? 'fw-floating' : ''}`} style={fw ? fw.style : undefined}>
      {fw && fw.enabled && (
        <>
          <span className="fw-resize br" onPointerDown={(e) => fw.start(e, 'br', paneRef.current)} title={tx('Arraste para mudar o tamanho')} aria-hidden="true" />
          <span className="fw-resize tr" onPointerDown={(e) => fw.start(e, 'tr', paneRef.current)} title={tx('Arraste para mudar o tamanho')} aria-hidden="true" />
        </>
      )}
      <div
        className="nr-tabs"
        role="tablist"
        onPointerDown={fw && fw.enabled ? (e) => fw.start(e, 'move', paneRef.current) : undefined}
        onDoubleClick={fw && fw.enabled ? (e) => !e.target.closest('[role="tab"], button') && fw.reset() : undefined}
        title={fw && fw.enabled ? tx('Arraste aqui para mover a janela · duplo clique volta ao lugar') : undefined}
      >
        {onBackToMap && (
          <button type="button" className="nr-back" onClick={onBackToMap} title={tx('Voltar ao mapa')}>
            {tx('← Mapa')}
          </button>
        )}
        {openIds.map((id) => {
          const n = store.byId.get(id);
          if (!n) return null;
          return (
            <div
              key={id}
              role="tab"
              aria-selected={id === activeId}
              className={`nr-tab ${id === activeId ? 'active' : ''} ${ghost && ghost.id === id ? 'dragging' : ''}`}
              onPointerDown={(e) => startTabDrag(e, id, n.title || tx('Sem título'))}
              onAuxClick={(e) => e.button === 1 && onCloseTab(id)}
              title={noteLockerAll(n.pageOf ? store.byId.get(n.pageOf.noteId) || n : n, lockCtx) ? tx('Bloqueada') : tx('{title} · arraste para fora para abrir numa janela própria', { title: n.title })}
            >
              <i style={{ background: n.color || (n.tags?.[0] ? tagColor(n.tags[0]) : 'var(--foliage)') }} />
              <span>{noteLockerAll(n.pageOf ? store.byId.get(n.pageOf.noteId) || n : n, lockCtx) ? tx('🔒 Bloqueada') : n.title || tx('Sem título')}</span>
              <button
                type="button"
                className="nr-tab-close"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(id);
                }}
                aria-label={tx('Fechar aba')}
              >
                ×
              </button>
            </div>
          );
        })}
        {onCloseAll && (
          <button type="button" className="nr-window-close" onClick={onCloseAll} title={tx('Fechar a janela (volta ao mapa)')} aria-label={tx('Fechar a janela')}>
            ✕
          </button>
        )}
      </div>

      {note && blocked ? (
        <div className="empty nr-empty nr-locked">
          <div style={{ fontSize: 34 }}>🔒</div>
          <p>{blocked === lockNote ? tx('Esta nota está bloqueada.') : blocked.encOnly ? tx('O texto desta nota está criptografado com a senha que ela tinha antes. Digite essa senha para abrir.') : blocked.cards ? tx('Esta nota está no quadro “{v1}” do Kanban, que tem senha.', { v1: blocked.title || tx('Sem nome') }) : tx('Esta nota está na pasta “{name}”, que está bloqueada.', { name: blocked.name })}</p>
          <button type="button" className="btn small btn-primary" onClick={unlock}>
            {tx('🔓 Desbloquear')}
          </button>
        </div>
      ) : note ? (
        <NeuronEditor key={note.id} note={note} store={store} onOpen={onOpen} onDelete={onDelete} />
      ) : (
        <div className="empty nr-empty">{tx('Clique num neurônio do mapa para abrir aqui.')}</div>
      )}
      {ghost &&
        createPortal(
          <div className={`nr-tab-ghost ${ghost.out ? 'out' : ''}`} style={{ left: ghost.x, top: ghost.y }}>
            {ghost.out ? tx('🪟 Soltar: abre numa janela própria') : `↔ ${ghost.title}`}
          </div>,
          document.body
        )}
    </section>
  );
}

// Barra de formatação escondida ou não (vale para todos os editores abertos).
// Começa ESCONDIDA; a faixinha com a setinha pisca até a pessoa clicar
// nela uma vez (só para mostrar que tem coisa ali).
const TOOLBAR_KEY = 'nr-toolbar-hidden-v2';
const TOOLBAR_SEEN_KEY = 'nr-toolbar-hint-seen';
const toolbarHintSeen = () => {
  try {
    return localStorage.getItem(TOOLBAR_SEEN_KEY) === '1';
  } catch {
    return true;
  }
};
function useToolbarHidden() {
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(TOOLBAR_KEY) !== '0';
    } catch {
      return true;
    }
  });
  useEffect(() => {
    const on = (e) => setHidden(Boolean(e.detail));
    window.addEventListener('nr-toolbar-hidden', on);
    return () => window.removeEventListener('nr-toolbar-hidden', on);
  }, []);
  const set = (v) => {
    try {
      localStorage.setItem(TOOLBAR_KEY, v ? '1' : '0');
    } catch {
      /* só não lembra */
    }
    if (!v) {
      try {
        localStorage.setItem(TOOLBAR_SEEN_KEY, '1'); // já descobriu: para de piscar
      } catch {
        /* só não lembra */
      }
    }
    window.dispatchEvent(new CustomEvent('nr-toolbar-hidden', { detail: v }));
  };
  return [hidden, set];
}

// Neurônio que é o espelho de uma página: abre a própria página, dentro da nota dona
export function NeuronEditor(props) {
  const { note, store, onOpen } = props;
  const owner = note && note.pageOf ? store.byId.get(note.pageOf.noteId) : null;
  const pg = owner && owner.pages && owner.pages[note.pageOf.pageId];
  if (owner && owner._locked) return <NeuronEditorBody {...props} note={owner} />; // trancada: pede a senha da nota dona
  if (pg) return <NeuronEditorBody {...props} note={owner} page={pg} depth={0} onClosePage={() => onOpen && onOpen(owner.id)} />;
  return <NeuronEditorBody {...props} />;
}

function NeuronEditorBody({ note, store, onOpen, onDelete, page = null, onClosePage, depth = 0, freshTitle = false }) {
  // Numa página (+Pag), o texto editado é o da página; o "dono" continua sendo o neurônio
  const doc = page || note;
  const pages = note.pages || {};
  const update = (fields) => (page ? store.updatePage(note.id, page.id, fields) : store.updateNote(note.id, fields));
  const [openPage, setOpenPage] = useState(null);
  // avisa qual página está aberta na tela (o Exportar pode exportar só ela)
  useEffect(() => {
    if (!openPage) return undefined;
    pushOpenPage(note.id, openPage);
    return () => popOpenPage(note.id, openPage);
  }, [note.id, openPage]);
  // rodapé compacto: qual lista está aberta (páginas / mencionado / liga para)
  const [footTab, setFootTab] = useState(null);
  const toggleFoot = (t) => {
    sfx.play('tick');
    setFootTab((cur) => (cur === t ? null : t));
  };
  const [freshPage, setFreshPage] = useState(null); // página recém-criada: título vazio até escrever
  // Esta página acabou de ser criada: título vazio e com o cursor nele.
  // Saiu sem escrever: volta o nome que estava ("Nova página").
  const [fresh, setFresh] = useState(Boolean(page && freshTitle));
  const titleRef = useRef(null);
  useEffect(() => {
    if (!fresh) return undefined;
    const t = setTimeout(() => titleRef.current && titleRef.current.focus(), 30);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [toolbarHidden, setToolbarHidden] = useToolbarHidden();
  const editorRef = useRef(null);
  const saveTimer = useRef(null);
  const [, setTagDraft] = useState('');
  const [block, setBlock] = useState('p');
  const [active, setActive] = useState({});
  const [suggest, setSuggest] = useState(null); // { query, x, y, index }
  const [linkBox, setLinkBox] = useState(null); // { url, range }
  const [hlColor, setHlColor] = useState(loadHl);
  const [hlPick, setHlPick] = useState(null); // { x, y } — cores do marca-texto
  const [hlAlpha, setHlAlpha] = useState(loadHlAlpha);
  const [textColor, setTextColor] = useState(loadTextColor);
  const [textPick, setTextPick] = useState(null); // { x, y } — cor do lápis
  const [fig, setFig] = useState(null); // foto selecionada: { el, x, y, w }
  const figMovingRef = useRef(false); // rolagem feita pelo ↑ ↓ não fecha a barra
  const [studio, setStudio] = useState(null); // { el: figure, src } — foto aberta no estúdio
  const [figDrop, setFigDrop] = useState(null); // linha de onde a foto arrastada vai cair
  const [colorPick, setColorPick] = useState(null); // { kind: 'note' | 'tag', tag?, x, y }
  const [emojiPick, setEmojiPick] = useState(null); // { x, y } — emoji da nota
  const imageInputRef = useRef(null);
  const [imgView, setImgView] = useState(null); // { src, alt } — foto aberta maior
  const [imgMenu, setImgMenu] = useState(null); // { x, y, src, alt } — botão direito na foto
  const savedRangeRef = useRef(null);
  const [chartEdit, setChartEdit] = useState(null); // gráfico aberto: { el: figura (ou null = novo), model, range: seleção que virou gráfico }
  const [chartBar, setChartBar] = useState(null); // barrinha em cima do gráfico: { el, right, top }
  const chartHold = useRef(false); // janelinha de datas aberta: a barrinha não some
  const [, setTick] = useState(0);

  // Carrega o texto uma vez por neurônio (preserva o cursor ao digitar)
  useLayoutEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    el.innerHTML = sanitizeHtml(doc.content);
    // Ligações mostram o título atual do neurônio citado
    el.querySelectorAll('a.wikilink').forEach((a) => {
      a.setAttribute('contenteditable', 'false');
      const target = store.byId.get(a.dataset.id);
      if (target) a.textContent = target.title || tx('Sem título');
      a.classList.toggle('broken', !target);
    });
    syncPagelinks(el);
    linkifyVideos(el, { force: true }); // endereço de vídeo vira link
    refreshCharts(el);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.id, store.rev]);

  // O mesmo texto aberto em outro lugar (mapa e editor de notas): quando ele muda
  // lá e este editor não está sendo usado, atualiza aqui também
  useEffect(() => {
    const el = editorRef.current;
    if (!el || saveTimer.current || el.contains(document.activeElement)) return;
    if (cleanHtml(el.innerHTML) === (doc.content || '')) return;
    el.innerHTML = sanitizeHtml(doc.content);
    el.querySelectorAll('a.wikilink').forEach((a) => {
      a.setAttribute('contenteditable', 'false');
      const target = store.byId.get(a.dataset.id);
      if (target) a.textContent = target.title || tx('Sem título');
      a.classList.toggle('broken', !target);
    });
    linkifyVideos(el, { force: true });
    refreshCharts(el);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.content]);

  // Marcas +Pag: nome atual da página; as que viraram neurônio ([[ ]]) viram ligação
  const syncPagelinks = (el) => {
    let changed = false;
    el.querySelectorAll('a.pagelink').forEach((a) => {
      a.setAttribute('contenteditable', 'false');
      const pid = a.dataset.page;
      const promotedTo = note.promoted && note.promoted[pid];
      const target = promotedTo && store.byId.get(promotedTo);
      if (!pages[pid] && target) {
        a.outerHTML = wikilinkHtml(target);
        changed = true;
        return;
      }
      if (!pages[pid]) {
        // página excluída: a marca sai do texto
        a.remove();
        changed = true;
        return;
      }
      a.textContent = pages[pid].title || tx('Página sem título');
    });
    return changed;
  };
  const pagesKey = Object.values(pages)
    .map((p) => `${p.id}:${p.title}`)
    .join('|');
  // Enter cria parágrafos de verdade (e não <div>), para os formatos saberem onde termina cada linha
  useEffect(() => {
    try {
      document.execCommand('defaultParagraphSeparator', false, 'p');
    } catch {
      /* navegador sem suporte */
    }
  }, []);
  useEffect(() => {
    const el = editorRef.current;
    if (el && syncPagelinks(el)) save();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagesKey]);

  // Página aberta: o cursor vai direto para o texto dela
  useEffect(() => {
    if (!page || fresh) return undefined; // página nova: o cursor vai para o título
    const t = setTimeout(() => {
      const el = editorRef.current;
      if (!el) return;
      el.focus();
      const r = document.createRange();
      r.selectNodeContents(el);
      r.collapse(false);
      const s = window.getSelection();
      s.removeAllRanges();
      s.addRange(r);
    }, 40);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // "Editado há X" se atualiza sozinho
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, []);

  // Salva ao sair (não perde o que estava pendente)
  useEffect(
    () => () => {
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
        const el = editorRef.current;
        if (el) update({ content: cleanHtml(el.innerHTML) });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Ctrl+Z / Ctrl+Y global: o que foi digitado e ainda não gravou vai já
  useEffect(() => {
    const flush = () => {
      if (!saveTimer.current) return;
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
      const el = editorRef.current;
      if (el) update({ content: cleanHtml(el.innerHTML) });
    };
    window.addEventListener('orbe-flush-saves', flush);
    return () => window.removeEventListener('orbe-flush-saves', flush);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = () => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveTimer.current = null;
      const el = editorRef.current;
      if (el) update({ content: cleanHtml(el.innerHTML) });
    }, 350);
  };

  // ✋ segurar e arrastar páginas, ligações, imagens, gráficos… dentro da nota
  const saveRef = useRef(save);
  saveRef.current = save;
  const savePlacesRef = useRef(save); // arrastou algo: guarda também o lugar dos gráficos
  useEffect(() => {
    savePlacesRef.current = saveMoved;
  });
  useEffect(() => installHoldDrag(editorRef.current, { onDone: () => savePlacesRef.current() }), [doc.id]);

  const refreshState = () => {
    const el = editorRef.current;
    const b = el && currentBlock(el);
    // Dentro de citação/bloco de código, o formato é o do bloco de fora
    const outer = b && b.closest('blockquote, pre');
    const tag = outer && el.contains(outer) ? outer.tagName.toLowerCase() : b ? b.tagName.toLowerCase() : 'p';
    setBlock(BLOCKS.some(([v]) => v === tag) ? tag : 'p');
    const q = (c) => {
      try {
        return document.queryCommandState(c);
      } catch (e) {
        return false;
      }
    };
    setActive({
      bold: q('bold'),
      italic: q('italic'),
      underline: q('underline'),
      strikeThrough: q('strikeThrough'),
      insertUnorderedList: q('insertUnorderedList') && !(b && b.closest('ul.checklist')),
      insertOrderedList: q('insertOrderedList'),
      highlight: Boolean(el && inlineAncestor(el, isHighlight)),
      code: Boolean(el && inlineAncestor(el, isInlineCode)),
      checklist: Boolean(b && b.closest('ul.checklist'))
    });
  };

  const exec = (cmd, value = null) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
    refreshState();
    save();
  };

  // Tira o cursor de dentro de uma citação/bloco de código (a linha atual vira parágrafo)
  const leaveContainer = (container) => {
    const p = document.createElement('p');
    p.appendChild(document.createElement('br'));
    container.after(p);
    placeCaret(p, 0);
  };

  const formatBlock = (tag) => {
    const el = editorRef.current;
    el?.focus();
    const b = currentBlock(el);
    const outer = b && b.closest('blockquote, pre');
    const current = outer && el.contains(outer) ? outer.tagName.toLowerCase() : b ? b.tagName.toLowerCase() : 'p';
    // Clicar de novo no mesmo formato volta para parágrafo
    const target = current === tag ? 'p' : tag;
    if (outer && el.contains(outer) && target !== current) {
      // Sair da citação/código: antes o "Parágrafo" ficava preso dentro dela
      const text = outer.innerText.replace(/\n+$/, '');
      const lines = text.split('\n');
      const frag = document.createDocumentFragment();
      let last = null;
      lines.forEach((line) => {
        const node = document.createElement(target === 'blockquote' || target === 'pre' ? 'p' : target);
        if (line) node.textContent = line;
        else node.appendChild(document.createElement('br'));
        frag.appendChild(node);
        last = node;
      });
      outer.replaceWith(frag);
      if (last) placeCaret(last, last.childNodes.length);
      if (target === 'blockquote' || target === 'pre') document.execCommand('formatBlock', false, `<${target}>`);
    } else {
      document.execCommand('formatBlock', false, `<${target}>`);
    }
    refreshState();
    save();
  };

  // Marca-texto liga e desliga (antes só aplicava de novo)
  const toggleHighlight = () => {
    const el = editorRef.current;
    el?.focus();
    const sel = window.getSelection();
    const mark = inlineAncestor(el, isHighlight);
    if (mark) {
      if (sel && sel.isCollapsed) caretAfter(mark);
      else document.execCommand('hiliteColor', false, 'transparent');
    } else {
      document.execCommand('hiliteColor', false, withAlpha(hlColor, hlAlpha));
    }
    refreshState();
    save();
  };

  // Volta a seleção guardada (o seletor de cor/opacidade tira o foco do texto)
  const restoreRange = () => {
    const el = editorRef.current;
    el?.focus();
    const sel = window.getSelection();
    if (savedRangeRef.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
    return sel;
  };

  // ---------- Cor do lápis (texto) ----------
  const paintText = (c) => {
    const sel = restoreRange();
    if (!sel || sel.rangeCount === 0) return;
    document.execCommand('styleWithCSS', false, true);
    document.execCommand('foreColor', false, c);
    document.execCommand('styleWithCSS', false, false);
    if (sel.rangeCount) savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    refreshState();
    save();
  };
  const pickTextColor = (c) => {
    setTextColor(c);
    try {
      localStorage.setItem(TEXT_KEY, c);
    } catch {
      /* só não lembra */
    }
    paintText(c);
  };
  // Tira a cor do texto selecionado (volta a cor normal do tema)
  const clearTextColor = () => {
    const sel = restoreRange();
    const el = editorRef.current;
    if (!sel || sel.rangeCount === 0 || !el) return;
    const range = sel.getRangeAt(0);
    const inside = (n) => range.intersectsNode(n) || n.contains(range.startContainer);
    el.querySelectorAll('font[color], [style*="color"]').forEach((n) => {
      if (!inside(n)) return;
      if (n.tagName === 'FONT') n.removeAttribute('color');
      if (n.style) n.style.color = '';
      if (n.getAttribute('style') === '') n.removeAttribute('style');
      if ((n.tagName === 'FONT' || n.tagName === 'SPAN') && !n.attributes.length) unwrap(n);
    });
    refreshState();
    save();
  };

  // Nova cor do marca-texto: vale para o próximo uso e já pinta o que estiver selecionado
  const pickHighlight = (c, alpha = hlAlpha) => {
    setHlColor(c);
    setHlAlpha(alpha);
    try {
      localStorage.setItem(HL_KEY, c);
      localStorage.setItem(HL_ALPHA_KEY, String(alpha));
    } catch {
      /* só não lembra */
    }
    const el = editorRef.current;
    const sel = restoreRange();
    const paint = withAlpha(c, alpha);
    if (sel && sel.rangeCount && !sel.isCollapsed) {
      document.execCommand('hiliteColor', false, paint);
      // guarda a seleção nova: mexer na opacidade depois repinta o mesmo trecho
      if (sel.rangeCount) savedRangeRef.current = sel.getRangeAt(0).cloneRange();
      save();
    } else {
      const mark = inlineAncestor(el, isHighlight);
      if (mark) {
        mark.style.backgroundColor = paint;
        save();
      }
    }
    refreshState();
  };

  // ---------- Gráfico ----------
  const openChart = async () => {
    const el = editorRef.current;
    const sel = window.getSelection();
    const range = sel && sel.rangeCount && !sel.isCollapsed && el && el.contains(sel.getRangeAt(0).commonAncestorContainer) ? sel.getRangeAt(0).cloneRange() : null;
    if (!range) {
      setChartEdit({ el: null, model: null });
      return;
    }
    // texto e fotos selecionados: já abre o gráfico montado com eles
    const parts = await Promise.all(selectionParts(range).map(async (p) => (p.img ? { img: await chartImage(p.img) } : p)));
    const model = chartFromParts(parts.filter((p) => p.blank || p.text || p.img));
    setChartEdit({ el: null, model, range: model ? range : null });
  };
  // gráfico antigo, ainda sem código: o original ganha um, para todos andarem juntos
  const adoptChart = (c) => {
    if (c.model.cid) return c.model;
    const model = stampChart(c.model, peekNeuronios().notes);
    const own = c.noteId === note.id && (c.pageId || null) === (page ? page.id : null);
    const src = peekNeuronios().notes.find((n) => n.id === c.noteId);
    const el = own ? editorRef.current : document.createElement('div');
    if (!own) el.innerHTML = sanitizeHtml(c.pageId ? src?.pages?.[c.pageId]?.content : src?.content);
    const f = el.querySelectorAll('[data-chart]')[c.index];
    if (!f) return model;
    f.setAttribute('data-chart', encodeChart(model));
    if (own) save();
    else if (c.pageId) store.updatePage(c.noteId, c.pageId, { content: cleanHtml(el.innerHTML) });
    else store.updateNote(c.noteId, { content: cleanHtml(el.innerHTML) });
    return model;
  };
  // põe nesta nota um gráfico que já existe em outra: fica o mesmo nos dois lugares
  const placeChart = (c) => {
    insertBlockHtml(chartFigureHtml({ ...adoptChart(c), ...NEW_PLACE }));
    editorRef.current?.querySelectorAll('.nr-chart').forEach((f) => drawChart(f));
    sfx.play('drop');
  };
  // tira o trecho selecionado e devolve uma marca (parágrafo vazio) no lugar dele
  const cutForChart = (range) => {
    const el = editorRef.current;
    const top = (n, off) => {
      let x = n === el ? el.childNodes[Math.min(off, el.childNodes.length - 1)] : n;
      while (x && x.parentNode !== el) x = x.parentNode;
      return x;
    };
    const first = top(range.startContainer, range.startOffset);
    const last = top(range.endContainer, range.endOffset);
    range.deleteContents();
    const mark = document.createElement('p');
    if (first && first.parentNode === el) first.after(mark);
    else if (last && last.parentNode === el) last.before(mark);
    else el.appendChild(mark);
    const empty = (x) => x && x.parentNode === el && !x.textContent.replace(/[\u00a0\u200b]/g, ' ').trim() && !(x.nodeType === 1 && (x.matches('img, hr, .nr-chart') || x.querySelector('img, svg, hr')));
    [...new Set([first, last])].forEach((x) => empty(x) && x.remove());
    return mark;
  };
  useEffect(() => {
    if (!chartBar) return undefined;
    const close = (e) => {
      if (e.target instanceof Element && e.target.closest('.nr-chart-bar')) return;
      setChartBar(null);
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [chartBar]);
  useEffect(() => {
    const redraw = () => {
      setChartBar(null);
      editorRef.current?.querySelectorAll('.nr-chart').forEach((f) => drawChart(f));
    };
    window.addEventListener('orbe-note-zoom', redraw);
    // a janela da nota mudou de largura
    let width = 0;
    let frame = 0;
    const ro = new ResizeObserver(([entry]) => {
      const now = Math.round(entry.contentRect.width);
      if (Math.abs(now - width) < 4) return;
      const first = !width;
      width = now;
      if (first) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(redraw);
    });
    if (editorRef.current) ro.observe(editorRef.current);
    return () => {
      window.removeEventListener('orbe-note-zoom', redraw);
      ro.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
  const showChartBar = (el) => {
    const r = el.getBoundingClientRect();
    const box = (el.closest('.nr-page-window, .np-editor, .nw-body, .nr-editor-pane') || el).getBoundingClientRect();
    setChartBar({ el, right: window.innerWidth - r.right + 8, top: Math.max(r.top, box.top) + 8, bottom: box.bottom });
  };
  const turnChart = (o) => {
    const f = chartBar && chartBar.el;
    const model = f && f.isConnected && decodeChart(f.getAttribute('data-chart'));
    if (!model || orientOf(model) === o) return;
    redrawChart(f, setOrient(model, o));
  };
  // gráfico em mais de um lugar: muda aqui, nas outras notas e nas páginas, tudo de uma vez
  const shareChart = (model) => {
    if (!model.cid) return;
    editorRef.current?.querySelectorAll('.nr-chart').forEach((x) => {
      const old = decodeChart(x.getAttribute('data-chart'));
      if (!old || old.cid !== model.cid || old.rev === model.rev) return;
      const mine = { ...model, ...placeOf(old) };
      x.setAttribute('data-chart', encodeChart(mine));
      drawChart(x, mine);
    });
    store.syncChart(model, { noteId: note.id, pageId: page ? page.id : null });
  };
  const redrawChart = (f, change, share = true) => {
    const next = share && change.cid ? { ...change, rev: Date.now() } : change;
    f.setAttribute('data-chart', encodeChart(next));
    drawChart(f, next);
    if (share) shareChart(next);
    sfx.play('tick');
    save();
    showChartBar(f);
  };
  // o lugar (tamanho, posição, fileira) é só desta nota: guarda nos dados do gráfico sem avisar as outras
  const syncPlaces = () => {
    editorRef.current?.querySelectorAll('.nr-chart, .nr-rotinas').forEach((f) => {
      const place = readPlace(f);
      writePlace(f, place);
      const model = isSheet(f) ? null : decodeChart(f.getAttribute('data-chart'));
      if (model && (model.size !== place.size || Math.abs(model.x - place.x) > 0.2 || model.row !== place.row || Math.abs(model.z - place.z) > 0.005)) {
        f.setAttribute('data-chart', encodeChart({ ...model, ...place }));
        drawChart(f);
      }
    });
  };
  const saveMoved = () => {
    syncPlaces();
    save();
  };
  const placeBlock = (place, done) => {
    const f = chartBar && chartBar.el;
    if (!f || !f.isConnected) return;
    writePlace(f, place);
    if (!isSheet(f)) drawChart(f); // os itens se juntam (ou se afastam) enquanto arrasta
    if (done) saveMoved();
    showChartBar(f);
  };
  /**
   * Arrastar o gráfico (ou a planilha) com o mouse, como no Quadro: ele vai junto com o
   * mouse. Para os lados muda a posição na linha; para cima/baixo, entre os parágrafos;
   * no lado de outro gráfico ou foto, ficam lado a lado. Esc cancela.
   */
  const startBlockDrag = (e) => {
    if (e.button !== 0 || e.pointerType !== 'mouse') return;
    const f = e.target.closest && e.target.closest('.nr-chart, .nr-rotinas');
    const root = editorRef.current;
    if (!f || !root || f.parentNode !== root) return;
    const line = root.getBoundingClientRect();
    const box = f.getBoundingClientRect();
    const from = { x: e.clientX, y: e.clientY };
    let moving = false;
    let side = null;
    let target = null;
    const css = getComputedStyle(root);
    const pad = parseFloat(css.paddingLeft) || 0;
    const full = line.width - pad - (parseFloat(css.paddingRight) || 0);
    const move = (ev) => {
      const dx = ev.clientX - from.x;
      const dy = ev.clientY - from.y;
      if (!moving) {
        if (Math.abs(dx) + Math.abs(dy) < 6) return;
        moving = true;
        setChartBar(null);
        chartHold.current = true;
        f.classList.add('nr-block-moving');
        document.body.classList.add('fw-dragging');
      }
      ev.preventDefault();
      const z = Number(f.style.zoom) || 1;
      const k = (Number(css.getPropertyValue('--np-zoom')) || 1) * z; // dentro do zoom, 1px da tela vale menos
      f.style.transform = `translate(${dx / k}px, ${dy / k}px)`;
      side = rowTargetAt(root, ev.clientX, ev.clientY, f);
      target = null;
      if (side) {
        setFigDrop({ y: side.line.top + 2, left: side.line.left, width: 4, height: side.line.height });
        return;
      }
      // ainda na altura de onde estava: só anda para os lados
      if (ev.clientY < box.top || ev.clientY > box.bottom) target = blockAt(ev.clientY, f);
      const same = target && (target.where === 'before' ? f.nextElementSibling === target.el : f.previousElementSibling === target.el);
      if (same) target = null;
      setFigDrop(target ? { y: target.y, left: line.left, width: line.width } : null);
      const scroller = root.closest('.nr-editor');
      const sr = scroller && scroller.getBoundingClientRect();
      if (sr && ev.clientY < sr.top + 40) scroller.scrollTop -= 14;
      else if (sr && ev.clientY > sr.bottom - 40) scroller.scrollTop += 14;
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('keydown', esc, true);
      f.style.transform = '';
      if (!f.getAttribute('style')) f.removeAttribute('style');
      f.classList.remove('nr-block-moving');
      document.body.classList.remove('fw-dragging');
      chartHold.current = false;
      setFigDrop(null);
    };
    const up = (ev) => {
      end();
      if (!moving) return;
      // o clique que vem depois de soltar não pode abrir o editor
      const stop = (c) => {
        c.preventDefault();
        c.stopPropagation();
      };
      window.addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0);
      if (side) joinRow(f, side.el, side.side);
      else {
        const place = readPlace(f);
        const stays = place.row && !target; // mexeu pouco dentro da fileira: continua nela
        if (target && target.where === 'before') target.el.before(f);
        else if (target) target.el.after(f);
        if (!stays) {
          const free = full - box.width;
          const left = Math.max(0, Math.min(free, box.left - line.left - pad + (ev.clientX - from.x)));
          // perto do meio ou das pontas: encaixa
          const x = free < 2 ? 50 : Math.abs(left - free / 2) < 14 ? 50 : left < 10 ? 0 : free - left < 10 ? 100 : (left / free) * 100;
          writePlace(f, { ...place, x, row: false });
        }
      }
      sfx.play('drop');
      saveMoved();
    };
    const esc = (k) => {
      if (k.key !== 'Escape' || !moving) return;
      k.preventDefault();
      k.stopImmediatePropagation();
      end();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', end);
    window.addEventListener('keydown', esc, true);
  };
  const sheetMode = (mode) => {
    const f = chartBar && chartBar.el;
    if (!f || !f.isConnected) return;
    f.setAttribute('data-rotinas', mode);
    refreshRotinasBlocks(editorRef.current);
    sfx.play('tick');
    save();
    showChartBar(f);
  };
  // escolheu uma data: mostra os dados dela; sem dados ainda, abre o editor para escrever
  const dateChart = (date) => {
    const f = chartBar && chartBar.el;
    const model = f && f.isConnected && decodeChart(f.getAttribute('data-chart'));
    if (!model) return;
    if (sourceOf(model, date)) {
      redrawChart(f, { ...model, date });
      return;
    }
    sfx.play('open');
    setChartEdit({ el: f, model: { ...model, date } });
    setChartBar(null);
  };

  // ---------- Imagens ----------
  const rememberRange = () => {
    const sel = window.getSelection();
    const el = editorRef.current;
    if (sel && sel.rangeCount && el && el.contains(sel.anchorNode)) savedRangeRef.current = sel.getRangeAt(0).cloneRange();
  };
  // Move a imagem (com a moldura) para antes/depois do parágrafo onde foi solta
  const dragImgRef = useRef(null);
  const moveImage = (node, x, y) => {
    const el = editorRef.current;
    if (!el || !node || !el.contains(node)) return;
    const side = rowTargetAt(el, x, y, node); // solta no lado de outra foto: ficam lado a lado
    if (side) {
      joinRow(node, side.el, side.side);
      sfx.play('drop');
      saveMoved();
      return;
    }
    let block = document.elementFromPoint(x, y);
    while (block && block.parentNode && block.parentNode !== el) block = block.parentNode;
    if (!block || block === el || block.parentNode !== el || block === node || node.contains(block)) return;
    const r = block.getBoundingClientRect();
    const before = y < r.top + r.height / 2;
    // a moldura deixa um parágrafo vazio para trás: tira junto
    const after = node.nextSibling;
    el.insertBefore(node, before ? block : block.nextSibling);
    if (after && after !== node && after.nodeType === 1 && after.tagName === 'P' && !after.textContent.trim() && !after.querySelector('img, a') && after.parentNode === el && after.previousSibling !== node && after !== el.lastElementChild) {
      after.remove();
    }
    sfx.play('drop');
    save();
  };

  // Foto nova segue a de cima: mesmo tamanho e mesma posição (só olha para esta nota)
  const figStyleAbove = () => {
    const el = editorRef.current;
    const sel = window.getSelection();
    const figs = el ? [...el.querySelectorAll('figure.nr-fig')] : [];
    const range = sel && sel.rangeCount && el && el.contains(sel.anchorNode) ? sel.getRangeAt(0) : null;
    const above = range ? figs.filter((f) => range.comparePoint(f.parentNode, [...f.parentNode.childNodes].indexOf(f)) < 0) : figs;
    const last = above[above.length - 1];
    const width = parseFloat(last?.style.width);
    // fileira: a foto nova entra colada na última (se entre ela e o cursor só há linhas vazias)
    let after = null;
    if (isRow(last)) {
      let block = range ? range.startContainer : null;
      while (block && block.parentNode && block.parentNode !== el) block = block.parentNode;
      let n = last.nextSibling;
      const empty = (x) => !x.textContent.trim() && !(x.nodeType === 1 && (x.matches('img, hr, table, figure') || x.querySelector('img, a, svg, table')));
      while (n && n !== block && empty(n)) n = n.nextSibling;
      if (!range || block === el || (n && n === block && empty(n))) after = last;
    }
    return {
      after,
      align: ['left', 'center', 'right', 'wrap-left', 'wrap-right', 'row'].includes(last?.dataset.align) ? last.dataset.align : 'center',
      width: width >= 10 && width <= 100 ? width : 70
    };
  };

  const insertImages = async (files) => {
    const list = [...(files || [])].filter(isImageFile);
    if (!list.length) return;
    const el = editorRef.current;
    el?.focus();
    const sel = window.getSelection();
    if (savedRangeRef.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
    for (const file of list) {
      try {
        const src = await readImage(file);
        const { align, width, after } = figStyleAbove();
        if (after) {
          const f = after.cloneNode(false); // mesma moldura: tamanho e posição
          delete f.dataset.orig;
          const img = document.createElement('img');
          img.src = src;
          img.alt = file.name || 'imagem';
          f.appendChild(img);
          after.after(f);
          continue;
        }
        // Foto numa moldura: dá para pôr legenda, centralizar, mudar o tamanho e mover
        document.execCommand(
          'insertHTML',
          false,
          `<figure class="nr-fig" data-align="${align}" style="width: ${width}%"><img src="${src}" alt="${escapeHtml(file.name || 'imagem')}"></figure><p><br></p>`
        );
      } catch {
        /* arquivo que não é imagem: ignora */
      }
    }
    savedRangeRef.current = null;
    sfx.play('drop');
    save();
  };

  // Código na linha: liga e desliga. Sem texto selecionado, já começa a escrever dentro dele.
  const inlineCode = () => {
    const el = editorRef.current;
    el?.focus();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const code = inlineAncestor(el, isInlineCode);
    if (code) {
      if (sel.isCollapsed) caretAfter(code);
      else unwrap(code);
      refreshState();
      save();
      return;
    }
    const text = sel.toString();
    document.execCommand('insertHTML', false, `<code data-new="1">${text ? escapeHtml(text) : '​'}</code>`);
    const fresh = el.querySelector('code[data-new]');
    if (fresh) {
      fresh.removeAttribute('data-new');
      if (text) caretAfter(fresh);
      else placeCaret(fresh.firstChild || fresh, fresh.firstChild ? fresh.firstChild.textContent.length : 0);
    }
    refreshState();
    save();
  };

  const toggleChecklist = () => {
    editorRef.current?.focus();
    const b = currentBlock(editorRef.current);
    const list = b && b.closest('ul');
    if (list && list.classList.contains('checklist')) {
      // Desligar volta para texto normal (antes virava uma lista comum)
      list.classList.remove('checklist');
      list.querySelectorAll('li').forEach((li) => li.removeAttribute('data-checked'));
      document.execCommand('insertUnorderedList');
    } else {
      if (!list) document.execCommand('insertUnorderedList');
      const b2 = currentBlock(editorRef.current);
      const ul = b2 && b2.closest('ul');
      if (ul) {
        ul.classList.add('checklist');
        ul.querySelectorAll('li').forEach((li) => li.getAttribute('data-checked') || li.setAttribute('data-checked', 'false'));
      }
    }
    refreshState();
    save();
  };

  // ---------- [[ ligações ]] ----------
  const matches = useMemo(() => {
    if (!suggest) return [];
    const q = suggest.query.trim().toLowerCase();
    const has = (t) => !q || (t || '').toLowerCase().includes(q);
    // páginas deste neurônio (menos a que está aberta)
    const pageItems = Object.values(pages)
      .filter((p) => p.id !== page?.id && has(p.title))
      .map((p) => ({ ...p, kind: 'page' }));
    if (suggest.kind === 'page') return pageItems.slice(0, 8);
    const neurons = store.notes.filter((n) => n.id !== note.id && has(n.title)).slice(0, 8);
    // [[ numa página: ela vira neurônio
    // gráficos de qualquer nota, pelo nome
    const charts = q
      ? listCharts(store.notes)
          .filter((c) => has(c.name))
          .slice(0, 5)
          .map((c) => ({ ...c, kind: 'chart', id: c.model.cid || `${c.noteId}:${c.pageId || ''}:${c.index}`, title: c.name }))
      : [];
    return [...neurons, ...pageItems.slice(0, 4), ...charts];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggest, store.notes, note.id, pagesKey, page?.id]);

  const detectSuggest = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return setSuggest(null);
    const node = sel.anchorNode;
    if (!node || node.nodeType !== 3) return setSuggest(null);
    const before = node.textContent.slice(0, sel.anchorOffset);
    const kind = TRIGGERS.page.test(before) ? 'page' : TRIGGERS.link.test(before) ? 'link' : null;
    if (!kind) return setSuggest(null);
    const m = before.match(TRIGGERS[kind]);
    const query = m[1] || '';
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    const host = editorRef.current.closest('.nr-editor').getBoundingClientRect();
    // Perto do fim do painel, a lista abre para cima
    const up = rect.bottom + 260 > host.bottom;
    setSuggest((s) => ({
      kind,
      query,
      x: Math.min(rect.left - host.left, host.width - 240),
      y: up ? rect.top - host.top - 4 : rect.bottom - host.top + 4,
      up,
      index: s && s.query === query && s.kind === kind ? s.index : 0
    }));
    return undefined;
  };

  // +Pag: a 1ª opção é CRIAR uma página nova; depois vêm as que já existem.
  // [[ ]]: primeiro os neurônios, "criar" no fim.
  const createFirst = suggest && suggest.kind === 'page';
  const suggestAt = (i) => (createFirst ? (i === 0 ? null : matches[i - 1] || null) : matches[i] || null);
  const chooseSuggestion = (target) => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !suggest) return;
    const node = sel.anchorNode;
    const offset = sel.anchorOffset;
    const before = node.textContent.slice(0, offset);
    const m = before.match(TRIGGERS[suggest.kind]);
    if (!m) return;
    const query = (m[1] || '').trim();
    const range = document.createRange();
    range.setStart(node, offset - m[0].length);
    range.setEnd(node, offset);
    sel.removeAllRanges();
    sel.addRange(range);

    if (suggest.kind === 'page') {
      // +Pag: página nova (ou uma que já existe) e abre ela por cima
      const pg = target || store.addPage(note.id, { title: query || tx('Nova página') });
      document.execCommand('insertHTML', false, `${pagelinkHtml(pg)}&nbsp;`);
      setSuggest(null);
      save();
      sfx.play('folder');
      // página nova sem nome: o título abre vazio, pronto para escrever
      setFreshPage(!target && !query ? pg.id : null);
      setOpenPage(pg.id);
      return;
    }

    if (target && target.kind === 'chart') {
      document.execCommand('delete');
      rememberRange();
      setSuggest(null);
      placeChart(target);
      return;
    }

    let linked = target;
    if (target && target.kind === 'page') {
      // [[ numa página: ela sai daqui de dentro e vira um neurônio no mapa
      linked = store.promotePage(note.id, target.id);
      if (editorRef.current) {
        editorRef.current.querySelectorAll(`a.pagelink[data-page="${target.id}"]`).forEach((a) => {
          a.outerHTML = wikilinkHtml(linked);
        });
      }
      if (openPage === target.id) setOpenPage(null);
    }
    if (!linked) linked = store.addNote({ title: query || tx('Novo neurônio'), tags: [] });
    document.execCommand('insertHTML', false, `${wikilinkHtml(linked)}&nbsp;`);
    sfx.play('branch');
    setSuggest(null);
    save();
  };

  const startLink = () => {
    const sel = window.getSelection();
    const range = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
    setLinkBox({ url: 'https://', range });
  };

  const applyLink = () => {
    if (!linkBox) return;
    const url = linkBox.url.trim();
    editorRef.current?.focus();
    const sel = window.getSelection();
    if (linkBox.range) {
      sel.removeAllRanges();
      sel.addRange(linkBox.range);
    }
    if (url && !/^javascript:/i.test(url)) {
      if (sel.isCollapsed) document.execCommand('insertHTML', false, `<a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(url)}</a>`);
      else document.execCommand('createLink', false, url);
      editorRef.current.querySelectorAll('a[href]:not(.wikilink)').forEach((a) => {
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener');
      });
    }
    setLinkBox(null);
    save();
  };

  // ---------- Teclas dentro do editor ----------
  const onKeyDown = (e) => {
    if (suggest) {
      const total = matches.length + 1;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const d = e.key === 'ArrowDown' ? 1 : -1;
        setSuggest((s) => ({ ...s, index: (s.index + d + total) % total }));
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        chooseSuggestion(suggestAt(suggest.index));
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setSuggest(null);
        return;
      }
    }

    // Enter na legenda da foto: vai para a linha de baixo da foto
    if (e.key === 'Enter' && !e.shiftKey) {
      const cap = inlineAncestor(editorRef.current, (n) => n.tagName === 'FIGCAPTION');
      if (cap) {
        e.preventDefault();
        const f = cap.closest('figure');
        let next = f.nextElementSibling;
        if (!next || next.tagName !== 'P') {
          next = document.createElement('p');
          next.appendChild(document.createElement('br'));
          f.after(next);
        }
        placeCaret(next, 0);
        setFig(null);
        save();
        return;
      }
    }

    // Esc dentro de código/marca-texto: para de escrever com esse formato
    if (e.key === 'Escape') {
      const el = editorRef.current;
      const sticky = inlineAncestor(el, isInlineCode) || inlineAncestor(el, isHighlight);
      const sel = window.getSelection();
      if (sticky && sel && sel.isCollapsed) {
        e.preventDefault();
        e.stopPropagation();
        caretAfter(sticky);
        refreshState();
        return;
      }
    }

    // Enter numa linha vazia de citação ou bloco de código: sai dele (como nas listas)
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const el = editorRef.current;
      const b = currentBlock(el);
      const outer = b && b.closest('blockquote, pre');
      const sel = window.getSelection();
      if (outer && el.contains(outer) && sel && sel.isCollapsed && b === outer && !outer.textContent.replace(/[​\n]/g, '').trim()) {
        // Citação/código vazio (o Chrome cria um novo a cada Enter): vira parágrafo normal
        e.preventDefault();
        const p = document.createElement('p');
        p.appendChild(document.createElement('br'));
        outer.replaceWith(p);
        placeCaret(p, 0);
        refreshState();
        save();
        return;
      }
      if (outer && el.contains(outer) && sel && sel.isCollapsed) {
        const { before, after } = textAround(outer);
        const lineBefore = before.split('\n').pop().replace(/​/g, '');
        const lineAfter = after.split('\n')[0].replace(/​/g, '');
        const childEmpty = b !== outer && !b.textContent.replace(/​/g, '').trim();
        const atEnd = !after.replace(/[\n​]/g, '').length;
        if (atEnd && (childEmpty || (!lineBefore && !lineAfter && before.length > 0))) {
          e.preventDefault();
          if (childEmpty) b.remove();
          else {
            // tira a linha vazia do fim
            const last = outer.lastChild;
            if (last && last.nodeType === 1 && last.tagName === 'BR') last.remove();
            else if (last && last.nodeType === 3) last.textContent = last.textContent.replace(/\n$/, '');
            if (outer.lastChild && outer.lastChild.nodeType === 1 && outer.lastChild.tagName === 'BR' && outer.childNodes.length > 1) outer.lastChild.remove();
          }
          leaveContainer(outer);
          refreshState();
          save();
          return;
        }
      }
    }

    if (e.key === 'Escape' && page && onClosePage) {
      e.preventDefault();
      e.stopPropagation();
      onClosePage();
      return;
    }

    const mod = e.ctrlKey || e.metaKey;
    if (mod && !e.shiftKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      startLink();
      return;
    }
    if (mod && e.key === 'Enter') {
      // Ctrl+Enter marca/desmarca a caixa do item
      const li = currentBlock(editorRef.current);
      if (li && li.tagName === 'LI' && li.parentElement.classList.contains('checklist')) {
        e.preventDefault();
        li.setAttribute('data-checked', li.getAttribute('data-checked') === 'true' ? 'false' : 'true');
        save();
      }
      return;
    }


    if (e.key === 'Enter' && !mod) {
      // Item novo de checklist começa desmarcado
      setTimeout(() => {
        const li = currentBlock(editorRef.current);
        if (li && li.tagName === 'LI' && li.parentElement.classList.contains('checklist') && !li.textContent.trim()) {
          li.setAttribute('data-checked', 'false');
        }
      }, 0);
    }
  };

  // Atalhos estilo Markdown no começo da linha: "# ", "## ", "- ", "1. ", "> ", "[] "
  const markdownShortcut = () => {
    const sel = window.getSelection();
    const node = sel && sel.anchorNode;
    if (!node || node.nodeType !== 3 || !sel.isCollapsed) return false;
    const typed = node.textContent.slice(0, sel.anchorOffset).replace(/\u00a0/g, ' ');
    if (!typed.endsWith(' ')) return false;
    const before = typed.slice(0, -1);
    const b = currentBlock(editorRef.current);
    const blockText = (b ? b.textContent : node.textContent).replace(/\u00a0/g, ' ');
    if (!blockText.startsWith(typed)) return false;
    const map = { '#': 'h1', '##': 'h2', '###': 'h3', '>': 'blockquote', '```': 'pre' };
    const kind = map[before]
      ? 'block'
      : ['-', '*'].includes(before)
      ? 'ul'
      : before === '1.'
      ? 'ol'
      : ['[]', '[ ]'].includes(before)
      ? 'check'
      : null;
    if (!kind) return false;
    const range = document.createRange();
    range.setStart(node, 0);
    range.setEnd(node, sel.anchorOffset);
    sel.removeAllRanges();
    sel.addRange(range);
    document.execCommand('delete');
    // Dentro de uma lista, o título/citação sai da lista primeiro
    const inList = currentBlock(editorRef.current)?.tagName === 'LI';
    if (kind === 'block') {
      if (inList) document.execCommand('outdent');
      document.execCommand('formatBlock', false, `<${map[before]}>`);
    } else if (kind === 'ul') {
      if (!inList) document.execCommand('insertUnorderedList');
    } else if (kind === 'ol') {
      if (inList) document.execCommand('outdent');
      document.execCommand('insertOrderedList');
    } else toggleChecklist();
    refreshState();
    return true;
  };

  // "--" numa linha vazia vira linha divisória na hora. Um terceiro "-" logo em seguida
  // desfaz: some a linha e ficam só os traços escritos.
  const dashRef = useRef(null); // a linha divisória que acabou de nascer
  const dashLine = () => {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || !sel.isCollapsed || !sel.anchorNode || !el.contains(sel.anchorNode)) return;
    const b = currentBlock(el) || (sel.anchorNode.nodeType === 3 && sel.anchorNode.parentNode === el ? sel.anchorNode : null); // 1ª linha de uma nota vazia: texto solto
    if (!b || b.parentNode !== el || (b.nodeType === 1 && !/^(P|DIV)$/.test(b.tagName))) return;
    const text = b.textContent.replace(/\u200b/g, '');
    const hr = dashRef.current;
    dashRef.current = null;
    if (text === '-' && hr && hr.isConnected && b.previousSibling === hr) {
      hr.remove();
      b.textContent = '---';
      placeCaret(b.firstChild || b, 3);
      return;
    }
    if (text !== '--') return;
    const line = document.createElement('hr');
    const next = document.createElement('p');
    next.appendChild(document.createElement('br'));
    b.replaceWith(line, next);
    placeCaret(next, 0);
    dashRef.current = line;
  };

  // ---------- Foto selecionada (barra de opções em cima dela) ----------
  const figOf = (img) => {
    let f = img.closest('figure');
    if (!f) {
      // fotos antigas (sem moldura) ganham uma
      f = document.createElement('figure');
      f.className = 'nr-fig';
      f.dataset.align = 'center';
      f.style.width = '70%';
      img.replaceWith(f);
      f.appendChild(img);
    }
    return f;
  };
  // A barra da foto some ao rolar (senão ficaria solta na tela)
  useEffect(() => {
    if (!fig) return undefined;
    const close = () => {
      if (!figMovingRef.current) setFig(null);
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [fig]);
  const placeFig = (f) => {
    const r = f.getBoundingClientRect();
    setFig({ el: f, x: r.left + r.width / 2, y: r.top, bottom: r.bottom });
  };
  // ---------- Estúdio: salvar a foto editada (o original fica guardado) ----------
  const dataUrlToBlob = async (url) => (await fetch(url)).blob();
  const blobToDataUrl = (blob) =>
    new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.readAsDataURL(blob);
    });
  const saveEdited = async (f, dataUrl) => {
    const img = f && f.querySelector('img');
    if (!img) return;
    // primeira edição: guarda a foto original no depósito de mídia (vai no backup)
    if (!f.dataset.orig) {
      try {
        f.dataset.orig = await putMedia(await dataUrlToBlob(img.src));
      } catch {
        /* sem depósito: só não dá para voltar ao original */
      }
    }
    img.src = dataUrl;
    sfx.play('grow');
    save();
    requestAnimationFrame(() => f.isConnected && placeFig(f));
  };
  const restoreOriginal = async (f) => {
    const img = f.querySelector('img');
    const id = f.dataset.orig;
    if (!img || !id) return;
    try {
      const url = await getMediaUrl(id);
      if (!url) return;
      img.src = await blobToDataUrl(await dataUrlToBlob(url));
      delete f.dataset.orig;
      sfx.play('tick');
      save();
      requestAnimationFrame(() => f.isConnected && placeFig(f));
    } catch {
      /* original não encontrado */
    }
  };

  // ---------- Mudar o tamanho arrastando o canto da foto ----------
  const startFigResize = (e, side) => {
    if (!fig) return;
    e.preventDefault();
    e.stopPropagation();
    const f = fig.el;
    const parentW = (f.parentElement || editorRef.current).getBoundingClientRect().width || 1;
    const startW = f.getBoundingClientRect().width;
    const sx = e.clientX;
    figMovingRef.current = true;
    document.body.classList.add('fw-dragging');
    const move = (ev) => {
      const dx = (ev.clientX - sx) * (side === 'left' ? -1 : 1) * (f.dataset.align === 'center' ? 2 : 1);
      const pct = Math.round(Math.max(10, Math.min(100, ((startW + dx) / parentW) * 100)));
      f.style.width = `${pct}%`;
      placeFig(f);
    };
    const up = () => {
      document.body.classList.remove('fw-dragging');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      figMovingRef.current = false;
      save();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  // ---------- Mover a foto arrastando (⠿) para outro ponto do texto ----------
  const blockAt = (y, except = fig?.el) => {
    const root = editorRef.current;
    if (!root) return null;
    const kids = [...root.children].filter((k) => k !== except);
    if (!kids.length) return null;
    for (const k of kids) {
      const r = k.getBoundingClientRect();
      if (y < r.top + r.height / 2) return { el: k, where: 'before', y: r.top };
    }
    const last = kids[kids.length - 1];
    return { el: last, where: 'after', y: last.getBoundingClientRect().bottom };
  };
  const startFigMove = (e) => {
    if (!fig) return;
    e.preventDefault();
    e.stopPropagation();
    const f = fig.el;
    const box = editorRef.current.getBoundingClientRect();
    figMovingRef.current = true;
    f.classList.add('nr-fig-moving');
    document.body.classList.add('fw-dragging');
    let target = null;
    let side = null; // lado de outra foto: ficam na mesma linha
    const move = (ev) => {
      side = rowTargetAt(editorRef.current, ev.clientX, ev.clientY, f);
      if (side) {
        setFigDrop({ y: side.line.top + 2, left: side.line.left, width: 4, height: side.line.height });
        return;
      }
      target = blockAt(ev.clientY);
      setFigDrop(target ? { y: target.y, left: box.left, width: box.width } : null);
    };
    const up = () => {
      document.body.classList.remove('fw-dragging');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      f.classList.remove('nr-fig-moving');
      setFigDrop(null);
      figMovingRef.current = false;
      if (side) {
        joinRow(f, side.el, side.side);
        sfx.play('drop');
        saveMoved();
      } else if (target && target.el !== f) {
        if (target.where === 'before') target.el.before(f);
        else target.el.after(f);
        sfx.play('drop');
        save();
      }
      requestAnimationFrame(() => f.isConnected && placeFig(f));
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const figAction = (action, value) => {
    if (!fig) return;
    const f = fig.el;
    if (action === 'align' && value === 'row') {
      // junta com a foto de cima; sem foto em cima, com a de baixo
      const prev = neighborPhoto(f, 'previousSibling');
      const next = prev ? null : neighborPhoto(f, 'nextSibling');
      if (prev) joinRow(f, prev, 'right');
      else if (next) joinRow(f, next, 'left');
      else {
        // sozinha: já deixa espaço para a próxima foto entrar ao lado
        f.dataset.align = 'row';
        if (figWidth(f) > 50) f.style.width = '50%';
      }
    } else if (action === 'align') f.dataset.align = value;
    else if (action === 'size') {
      f.style.width = `${Math.max(15, Math.min(100, value))}%`;
    } else if (action === 'grow') {
      const now = parseInt(f.style.width, 10) || 70;
      f.style.width = `${Math.max(15, Math.min(100, now + value))}%`;
    } else if (action === 'caption') {
      let cap = f.querySelector('figcaption');
      if (cap) cap.remove();
      else {
        cap = document.createElement('figcaption');
        cap.textContent = tx('Escreva uma legenda');
        f.appendChild(cap);
        // já seleciona o texto para trocar
        const r = document.createRange();
        r.selectNodeContents(cap);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(r);
      }
    } else if (action === 'up' || action === 'down') {
      const sib = action === 'up' ? f.previousElementSibling : f.nextElementSibling;
      if (sib) {
        if (action === 'up') sib.before(f);
        else sib.after(f);
      }
    } else if (action === 'delete') {
      f.remove();
      setFig(null);
      sfx.play('delete');
      save();
      return;
    } else if (action === 'edit') {
      const img = f.querySelector('img');
      if (img) setStudio({ el: f, src: img.src });
      return;
    } else if (action === 'original') {
      restoreOriginal(f);
      return;
    }
    sfx.play('tick');
    saveMoved();
    if (action === 'up' || action === 'down') {
      // rola até a foto e a barra vai junto (a rolagem fecha a barra, então reabre depois)
      figMovingRef.current = true;
      f.scrollIntoView({ block: 'nearest' });
      setTimeout(() => {
        figMovingRef.current = false;
        placeFig(f);
      }, 150);
    } else requestAnimationFrame(() => placeFig(f));
  };

  // bloco (gráfico, planilha…) onde o cursor estava: fora de parágrafo, com uma linha vazia depois
  const insertBlockHtml = (html) => {
    const el = editorRef.current;
    if (!el) return;
    const tpl = document.createElement('template');
    tpl.innerHTML = `${html}<p><br></p>`;
    const frag = tpl.content;
    const last = frag.lastChild;
    let range = savedRangeRef.current;
    if (!range || !el.contains(range.startContainer)) {
      range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
    }
    let block = range.startContainer;
    while (block && block.parentNode && block.parentNode !== el) block = block.parentNode;
    if (block && block !== el && block.parentNode === el) el.insertBefore(frag, block.nextSibling);
    else range.insertNode(frag);
    const sel = window.getSelection();
    const r2 = document.createRange();
    r2.setStart(last, 0);
    r2.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r2);
    savedRangeRef.current = null;
    save();
  };

  const onEditorClick = (e) => {
    // 📋 Planilha de Rotinas na nota: abre a Planilha nas Rotinas
    const sheet = e.target.closest && e.target.closest('.nr-rotinas');
    if (sheet && editorRef.current?.contains(sheet)) {
      e.preventDefault();
      sfx.play('open');
      openRotinasSheet(sheet.getAttribute('data-rotinas') === 'month' ? 'month' : 'week');
      return;
    }
    const chart = e.target.closest && e.target.closest('.nr-chart');
    if (chart && editorRef.current?.contains(chart)) {
      e.preventDefault();
      setFig(null);
      sfx.play('open');
      // clicou numa imagem do gráfico: já abre ajustando ela
      const pic = e.target.closest('[data-pic]');
      setChartEdit({ el: chart, model: decodeChart(chart.getAttribute('data-chart')), pic: pic ? Number(pic.getAttribute('data-pic')) : -1 });
      return;
    }
    const img = e.target.closest('img');
    if (img && editorRef.current?.contains(img)) {
      const f = figOf(img);
      placeFig(f);
      return;
    }
    if (!e.target.closest('figure')) setFig(null);
    const pl = e.target.closest('a.pagelink');
    if (pl) {
      e.preventDefault();
      if (pages[pl.dataset.page]) {
        sfx.play('open');
        setOpenPage(pl.dataset.page);
      }
      return;
    }
    const wl = e.target.closest('a.wikilink');
    if (wl) {
      e.preventDefault();
      if (!store.byId.has(wl.dataset.id)) return;
      // Shift + clique: abre numa janela a mais (esta nota continua aberta)
      if (isNewWindowClick(e)) openNoteWindow(wl.dataset.id);
      else onOpen(wl.dataset.id, e.ctrlKey || e.metaKey);
      return;
    }
    const a = e.target.closest('a[href]');
    // link de vídeo: pergunta se abre no navegador (Ctrl+clique abre direto)
    if (a && !(e.ctrlKey || e.metaKey) && (a.classList.contains('nr-video-link') || isVideoUrl(a.getAttribute('href') || ''))) {
      e.preventDefault();
      askOpenVideo(a.href);
      return;
    }
    if (a && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      window.open(a.href, '_blank', 'noopener');
      return;
    }
    // Caixinha do checklist (clique à esquerda do item)
    const li = e.target.closest('ul.checklist > li');
    if (li) {
      const r = li.getBoundingClientRect();
      if (e.clientX - r.left < 24) {
        e.preventDefault();
        li.setAttribute('data-checked', li.getAttribute('data-checked') === 'true' ? 'false' : 'true');
        save();
      }
    }
    refreshState();
  };

  const onPaste = (e) => {
    // Imagem copiada (print, foto...): entra como imagem. Word/Excel/OneNote
    // também mandam uma "foto" do texto copiado: com texto junto, vale o texto
    const imgs = [...(e.clipboardData.files || [])].filter((f) => /^image\//.test(f.type));
    const hasText = Boolean((e.clipboardData.getData('text/plain') || '').trim());
    if (imgs.length && !hasText) {
      e.preventDefault();
      rememberRange();
      insertImages(imgs);
      return;
    }
    e.preventDefault();
    // texto puro (linhas, espaços, tabs exatos) ou HTML com formatação de verdade
    const html = pasteHtmlFrom(e.clipboardData);
    if (html) insertHtmlAt(editorRef.current, html);
    linkifyVideos(editorRef.current, { force: true }); // colou link de vídeo: já vira link
    save();
  };

  // ---------- Tags ----------
  const addTag = (raw) => {
    const t = normalizeTag(raw);
    if (!t || (doc.tags || []).includes(t)) return setTagDraft('');
    update({ tags: [...(doc.tags || []), t] });
    sfx.play('tick');
    setTagDraft('');
    return undefined;
  };
  const removeTag = (t) => {
    sfx.play('tick');
    update({ tags: (doc.tags || []).filter((x) => x !== t) });
  };

  // ---------- Rodapé ----------
  const text = plainText(doc.content);
  const words = text ? text.split(/\s+/).length : 0;
  // na nota: todas as páginas; numa página: as páginas que estão dentro dela
  const pageList = page ? [...new Set(pagesIn(doc.content || ''))].map((id) => pages[id]).filter(Boolean) : Object.values(pages);
  // Excluir uma página (as páginas dentro dela vão junto)
  const removePage = async (pg) => {
    const inner = pagesIn(pg.content).filter((pid) => pages[pid]).length;
    const ok = await ask({
      icon: '📄',
      title: tx('Excluir a página “{v1}”?', { v1: pg.title || tx('Página sem título') }),
      message: inner ? tx('As {inner} página(s) dentro dela também saem.', { inner }) : tx('O texto dela será apagado.'),
      yes: tx('Excluir'),
      no: tx('Cancelar'),
      danger: true
    });
    if (!ok) return;
    if (page && page.id === pg.id && onClosePage) onClosePage();
    if (openPage === pg.id) setOpenPage(null);
    store.deletePage(note.id, pg.id);
    sfx.play('delete');
  };
  const outgoing = [...new Set(noteLinks(note))].filter((id) => store.byId.has(id) && id !== note.id);
  // ---------- Ligações (botão): ficam guardadas na nota, sem escrever no texto ----------
  const hidden = Array.isArray(note.links) ? note.links : [];
  const linkedNow = new Set([...linksIn(doc.content || ''), ...hidden].filter((id) => store.byId.has(id) && id !== note.id));
  const pageItems = page ? [] : Object.values(pages).map((p) => ({ id: p.id, title: p.title || tx('Página sem título'), kind: 'page' }));
  const toggleLink = (t) => {
    if (!t) return;
    // página +Pag: sai daqui de dentro e vira neurônio ligado a este
    if (t.kind === 'page') {
      const neuron = store.promotePage(note.id, t.id);
      if (!neuron) return;
      const el = editorRef.current;
      if (el) {
        el.querySelectorAll(`a.pagelink[data-page="${t.id}"]`).forEach((a) => {
          a.outerHTML = wikilinkHtml(neuron);
        });
        update({ content: cleanHtml(el.innerHTML) });
      }
      if (openPage === t.id) setOpenPage(null);
      store.updateNote(note.id, { links: [...new Set([...hidden, neuron.id])] });
      sfx.play('branch');
      return;
    }
    const el = editorRef.current;
    const inText = el ? el.querySelectorAll(`a.wikilink[data-id="${t.id}"]`) : [];
    if (linkedNow.has(t.id)) {
      // desligar: some do texto (se estava escrito) e das ligações guardadas
      if (inText.length) {
        inText.forEach((a) => {
          const nx = a.nextSibling;
          if (nx && nx.nodeType === 3 && nx.nodeValue.startsWith(NBSP)) nx.nodeValue = nx.nodeValue.slice(1);
          const parent = a.parentNode;
          a.remove();
          if (parent && parent !== el && parent.tagName === 'P' && !parent.textContent.replace(/\u00a0/g, ' ').trim() && !parent.querySelector('img, a')) parent.remove();
        });
        update({ content: cleanHtml(el.innerHTML) });
      }
      if (hidden.includes(t.id)) store.updateNote(note.id, { links: hidden.filter((id) => id !== t.id) });
      sfx.play('tick');
    } else {
      // ligar: só guarda a ligação (nada escrito no texto)
      store.updateNote(note.id, { links: [...hidden, t.id] });
      sfx.play('branch');
    }
  };
  const incoming = [...(store.backlinks.get(note.id) || [])];

  return (
    <div className={`nr-editor ${page ? 'is-page' : ''}`}>
      {page && (
        <div className="nr-page-bar">
          <span>
            {tx('📄 Página dentro de “')}{note.title || tx('Sem título')}”
          </span>
          <span className="nr-page-actions">
            {pageMirrorOf(store.notes, note.id, page.id) ? (
              <button
                type="button"
                className="nr-page-neuron on"
                onClick={() => {
                  store.pageOffMap(note.id, page.id);
                  sfx.play('tick');
                }}
                title={tx('Esta página também está no mapa dos neurônios. Clique para tirar ela do mapa (ela continua aqui)')}
              >
                {tx('🧠 No mapa ✓')}
              </button>
            ) : (
              <button
                type="button"
                className="nr-page-neuron"
                onClick={() => {
                  if (store.pageToMap(note.id, page.id)) sfx.play('branch');
                }}
                title={tx('Aparece no mapa dos neurônios e continua sendo uma página aqui dentro')}
              >
                {tx('🧠 Virar neurônio')}
              </button>
            )}
            <button type="button" className="nr-page-delete" onClick={() => removePage(page)} title={tx('Excluir esta página')}>
              {tx('🗑 Excluir')}
            </button>
            <button type="button" className="nr-page-close" onClick={onClosePage} title={tx('Fechar página (Esc)')} aria-label={tx('Fechar página')}>
              ×
            </button>
          </span>
        </div>
      )}
      <div className="nr-note-head">
        <div className="nr-icon-line">
        {!page && (
          <button
            type="button"
            className="nr-color-btn"
            style={{ background: note.color || (note.tags?.[0] ? tagColor(note.tags[0]) : 'var(--foliage)') }}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setColorPick({ kind: 'note', x: r.left, y: r.bottom + 6 });
            }}
            title={tx('Cor do neurônio')}
            aria-label={tx('Cor do neurônio')}
          />
        )}
        <button
          type="button"
          className={`nr-emoji-btn ${doc.emoji || doc.icon ? 'has' : ''}`}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setEmojiPick({ x: r.left, y: r.bottom + 6 });
          }}
          title={page ? tx('Emoji da página') : tx('Emoji da nota (aparece na lista, no Kanban e no mapa)')}
          aria-label={page ? tx('Escolher emoji da página') : tx('Escolher emoji da nota')}
        >
          <NoteIcon note={doc} fallback={page ? '📄' : '☺'} />
        </button>
        {!page && (
          <button
            type="button"
            className="nr-del-ghost"
            onClick={async () => {
              const ok = await ask({
                title: tx('Excluir este neurônio?'),
                message: tx('“{v1}” será apagado. As ligações para ele ficam marcadas como quebradas.', { v1: note.title || tx('Sem título') }),
                yes: tx('Excluir'),
                danger: true
              });
              if (ok) onDelete(note);
            }}
            title={tx('Excluir')}
            aria-label={tx('Excluir')}
          >
            <ToolIcon id="trash" size={15} />
          </button>
        )}
        </div>
        <input
          ref={titleRef}
          className="title-input nr-title"
          value={fresh ? '' : doc.title}
          placeholder={page ? (fresh ? tx('Escreva o título da página…') : tx('Título da página')) : tx('Título do neurônio')}
          maxLength={120}
          onChange={(e) => {
            const v = e.target.value;
            if (fresh) {
              if (!v) return;
              setFresh(false);
            }
            update({ title: v });
          }}
          onBlur={() => fresh && setFresh(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              editorRef.current?.focus();
            }
          }}
        />
      </div>

      {/* Propriedades (estilo Notion): Tags · Habilidade · Ligações, uma por linha */}
      <div className="nr-props">
      <div className="nr-prop">
        <span className="nr-prop-k">
          <ToolIcon id="tag" size={14} stroke={2} /> {tx('Tags')}
        </span>
      <div className="nr-prop-v nr-tags-line">
        {(doc.tags || []).map((t) => (
          <span key={t} className="nr-tag" style={{ '--tag': tagColor(t) }}>
            <button
              type="button"
              className="nr-tag-name"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setColorPick({ kind: 'tag', tag: t, x: r.left, y: r.bottom + 6 });
              }}
              title={tx('Mudar a cor desta tag')}
            >
              #{t}
            </button>
            <button type="button" onClick={() => removeTag(t)} aria-label={tx('Remover tag {t}', { t })}>
              ×
            </button>
          </span>
        ))}
        <TagPicker allTags={store.tags} value={doc.tags || []} colorOf={tagColor} normalize={normalizeTag} onAdd={addTag} onRemove={removeTag} />
      </div>
      </div>
      <div className="nr-prop">
        <span className="nr-prop-k">
          <ToolIcon id="sword" size={14} stroke={2} /> {tx('Habilidade')}
        </span>
        <div className="nr-prop-v">
        <SkillLink
          compact
          value={doc.skillId || null}
          onChange={(skillId) => {
            sfx.play(skillId ? 'branch' : 'tick');
            update({ skillId: skillId || null });
          }}
        />
        </div>
      </div>
      <div className="nr-prop">
        <span className="nr-prop-k">
          <ToolIcon id="link" size={14} stroke={2} /> {tx('Ligações')}
        </span>
        <div className="nr-prop-v">
        {/* Ligações com qualquer nota ou neurônio (o mesmo que [[ ]]) */}
        <LinkPicker
          notes={store.notes}
          pages={pageItems}
          folders={store.folders || []}
          selfId={note.id}
          linkedIds={linkedNow}
          onToggle={toggleLink}
          onCreate={(title) => toggleLink(store.addNote({ title, tags: [] }))}
        />
        </div>
      </div>
      </div>

      {/* Barra de formatação */}
      <div className={`editor-wrap nr-editor-wrap ${toolbarHidden ? 'nr-bar-hidden' : ''}`}>
        <div className="toolbar nr-toolbar" onMouseDown={(e) => e.target.closest('button') && e.preventDefault()}>
          <select className="tool" value={block} onChange={(e) => formatBlock(e.target.value)} title={tx('Estilo do bloco')}>
            {BLOCKS.map(([v, label]) => (
              <option key={v} value={v}>
                {tx(label)}
              </option>
            ))}
          </select>
          <span className="toolbar-sep" />
          <button type="button" className={`tool ${active.bold ? 'active' : ''}`} onClick={() => exec('bold')} title={tx('Negrito (Ctrl+B)')}>
            <b>N</b>
          </button>
          <button type="button" className={`tool ${active.italic ? 'active' : ''}`} onClick={() => exec('italic')} title={tx('Itálico (Ctrl+I)')}>
            <i>I</i>
          </button>
          <button type="button" className={`tool ${active.underline ? 'active' : ''}`} onClick={() => exec('underline')} title={tx('Sublinhado (Ctrl+U)')}>
            <u>S</u>
          </button>
          <button type="button" className={`tool ${active.strikeThrough ? 'active' : ''}`} onClick={() => exec('strikeThrough')} title={tx('Riscado')}>
            <s>R</s>
          </button>
          <button
            type="button"
            className="tool"
            onClick={() => {
              rememberRange();
              paintText(textColor);
            }}
            title={tx('Cor do lápis (cor do texto)')}
          >
            <span className="nr-hl-icon">
              <PencilIcon />
              <i style={{ background: textColor }} />
            </span>
          </button>
          <button
            type="button"
            className="tool nr-hl-more"
            onClick={(e) => {
              rememberRange();
              const r = e.currentTarget.getBoundingClientRect();
              setTextPick({ x: r.left - 60, y: r.bottom + 6 });
            }}
            title={tx('Escolher a cor do lápis')}
            aria-label={tx('Escolher a cor do lápis')}
          >
            ▾
          </button>
          <button type="button" className={`tool ${active.highlight ? 'active' : ''}`} onClick={toggleHighlight} title={tx('Marca-texto (clique de novo ou Esc para parar)')}>
            <span className="nr-hl-icon">
              <MarkerIcon />
              <i style={{ background: withAlpha(hlColor, Math.max(0.35, hlAlpha)) }} />
            </span>
          </button>
          <button
            type="button"
            className="tool nr-hl-more"
            onClick={(e) => {
              rememberRange();
              const r = e.currentTarget.getBoundingClientRect();
              setHlPick({ x: r.left - 60, y: r.bottom + 6 });
            }}
            title={tx('Cor do marca-texto')}
            aria-label={tx('Cor do marca-texto')}
          >
            ▾
          </button>
          <button type="button" className={`tool ${active.code ? 'active' : ''}`} onClick={inlineCode} title={tx('Código (clique de novo ou Esc para parar)')}>
            {'</>'}
          </button>
          <span className="toolbar-sep" />
          <button type="button" className={`tool ${active.insertUnorderedList ? 'active' : ''}`} onClick={() => exec('insertUnorderedList')} title={tx('Lista')}>
            • ≡
          </button>
          <button type="button" className={`tool ${active.insertOrderedList ? 'active' : ''}`} onClick={() => exec('insertOrderedList')} title={tx('Lista numerada')}>
            1.≡
          </button>
          <button type="button" className={`tool ${active.checklist ? 'active' : ''}`} onClick={toggleChecklist} title={tx('Lista de tarefas')}>
            ☑
          </button>
          <span className="toolbar-sep" />
          <button type="button" className="tool" onClick={startLink} title={tx('Link (Ctrl+K)')}>
            <RtIcon name="link" size={15} />
          </button>
          <button
            type="button"
            className="tool"
            onClick={() => {
              exec('insertText', '[[');
              setTimeout(detectSuggest, 0);
            }}
            title={tx('Ligar a outro neurônio ([[)')}
          >
            [[ ]]
          </button>
          <button
            type="button"
            className="tool"
            onClick={() => {
              rememberRange();
              imageInputRef.current?.click();
            }}
            title={tx('Inserir imagem (também dá para colar ou arrastar)')}
          >
            <RtIcon name="image" size={15} />
          </button>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              insertImages(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            className="tool"
            onClick={() => {
              rememberRange();
              sfx.play('open');
              openChart();
            }}
            title={tx('Gráfico (selecione textos e imagens da nota antes para já transformar em gráfico)')}
            aria-label={tx('Gráfico')}
          >
            <RtIcon name="columns" size={16} />
          </button>
          <button
            type="button"
            className="tool"
            onClick={async () => {
              rememberRange();
              const mode = await choose({
                title: tx('Planilha de Rotinas'),
                message: tx('Ela fica na nota e se atualiza sozinha com as suas rotinas.'),
                options: [
                  { value: 'week', label: tx('Semana'), hint: tx('horários × dias da semana') },
                  { value: 'month', label: tx('Mês'), hint: tx('o calendário do mês') }
                ]
              });
              if (!mode) return;
              insertBlockHtml(rotinasFigureHtml(mode));
              sfx.play('drop');
            }}
            title={tx('Planilha de Rotinas (semana ou mês)')}
          >
            <RtIcon name="table" size={15} />
          </button>
          <button type="button" className="tool" onClick={() => exec('insertHorizontalRule')} title={tx('Linha divisória')}>
            ―
          </button>
          <span className="toolbar-sep" />
          <button type="button" className="tool" onClick={() => exec('justifyLeft')} title={tx('Alinhar à esquerda')}>
            ⫷
          </button>
          <button type="button" className="tool" onClick={() => exec('justifyCenter')} title={tx('Centralizar')}>
            ≡
          </button>
          <button type="button" className="tool" onClick={() => exec('removeFormat')} title={tx('Limpar formatação')}>
            ⌫
          </button>
          <button type="button" className="nr-bar-toggle" onClick={() => setToolbarHidden(true)} title={tx('Esconder a barra de formatação')} aria-label={tx('Esconder a barra de formatação')}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path d="M3.5 10l4.5-4.5 4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
        {toolbarHidden && (
          <button type="button" className={`nr-bar-show ${toolbarHintSeen() ? "" : "nr-bar-blink"}`} onClick={() => setToolbarHidden(false)} title={tx('Mostrar a barra de formatação')} aria-label={tx('Mostrar a barra de formatação')}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path d="M3.5 6l4.5 4.5 4.5-4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}

        {chartBar && !chartEdit && chartBar.el.isConnected && (
          <BlockBar
            bar={chartBar}
            onTurn={turnChart}
            onDate={dateChart}
            onPlace={placeBlock}
            onMode={sheetMode}
            onHold={(v) => (chartHold.current = v)}
            onClose={() => setChartBar(null)}
            onEdit={() => {
              sfx.play('open');
              setChartEdit({ el: chartBar.el, model: decodeChart(chartBar.el.getAttribute('data-chart')) });
              setChartBar(null);
            }}
          />
        )}
        {chartEdit && (
          <Suspense fallback={null}>
            <ChartEditor
              initial={chartEdit.model}
              isNew={!chartEdit.el}
              sizable
              focusPic={chartEdit.pic ?? -1}
              replaceText={chartEdit.range ? { on: readSwap() } : null}
              playSound={(n) => sfx.play(n === 'click' ? 'tick' : n)}
              onCancel={() => setChartEdit(null)}
              onDelete={
                chartEdit.el
                  ? () => {
                      const f = chartEdit.el;
                      const next = f.nextSibling;
                      f.remove();
                      // tira o parágrafo vazio que ficou depois dele
                      if (next && next.nodeType === 1 && next.tagName === 'P' && !next.textContent.trim() && !next.querySelector('img, a, svg')) next.remove();
                      setChartEdit(null);
                      sfx.play('delete');
                      save();
                    }
                  : null
              }
              charts={listCharts(store.notes)}
              onSave={(edited, { swap, from } = {}) => {
                const known = from && !edited.cid ? adoptChart(from) : null;
                const draft = known ? { ...edited, cid: known.cid, name: edited.name || known.name } : edited;
                const model = stampChart(draft, peekNeuronios().notes);
                const was = chartEdit.model ? chartEdit.model.cid : '';
                const html = chartFigureHtml(model);
                if (chartEdit.range) saveSwap(swap);
                const tpl = document.createElement('template');
                if (chartEdit.el && draft.cid && draft.cid !== was) {
                  // abriu outro gráfico pelo "Meus gráficos": salva nele, e o desta nota fica como estava
                } else if (chartEdit.el && chartEdit.el.isConnected) {
                  tpl.innerHTML = html;
                  chartEdit.el.replaceWith(tpl.content.firstChild);
                } else {
                  // novo: onde o cursor estava (ou no fim da nota)
                  const el = editorRef.current;
                  tpl.innerHTML = `${html}<p><br></p>`;
                  const frag = tpl.content;
                  const last = frag.lastChild;
                  let range = savedRangeRef.current;
                  let mark = null;
                  if (chartEdit.range && el.contains(chartEdit.range.startContainer)) {
                    range = chartEdit.range.cloneRange();
                    if (swap) {
                      mark = cutForChart(range);
                      range = document.createRange();
                      range.selectNodeContents(mark);
                    }
                    range.collapse(false); // sem trocar: entra embaixo do trecho selecionado
                  }
                  if (!range || !el.contains(range.startContainer)) {
                    range = document.createRange();
                    range.selectNodeContents(el);
                    range.collapse(false);
                  }
                  // não deixa o gráfico dentro de um parágrafo: vai logo depois do bloco
                  let block = range.startContainer;
                  while (block && block.parentNode && block.parentNode !== el) block = block.parentNode;
                  if (block && block !== el && block.parentNode === el) {
                    el.insertBefore(frag, block.nextSibling);
                  } else range.insertNode(frag);
                  if (mark) mark.remove();
                  const sel = window.getSelection();
                  const r2 = document.createRange();
                  r2.setStart(last, 0);
                  r2.collapse(true);
                  sel.removeAllRanges();
                  sel.addRange(r2);
                  savedRangeRef.current = null;
                }
                editorRef.current?.querySelectorAll('.nr-chart').forEach((f) => drawChart(f));
                shareChart(model);
                setChartEdit(null);
                sfx.play('drop');
                save();
              }}
            />
          </Suspense>
        )}
        {hlPick && (
          <ColorPicker
            x={hlPick.x}
            y={hlPick.y}
            title={tx('Cor do marca-texto')}
            value={hlColor}
            colors={HIGHLIGHT_COLORS}
            alpha={hlAlpha}
            onPick={(c) => pickHighlight(c, hlAlpha)}
            extra={
              <label className="nr-alpha">
                <span>
                  {tx('Opacidade')} <b>{Math.round(hlAlpha * 100)}%</b>
                </span>
                <input
                  type="range"
                  min="0.1"
                  max="1"
                  step="0.05"
                  value={hlAlpha}
                  onChange={(e) => pickHighlight(hlColor, Number(e.target.value))}
                />
              </label>
            }
            onClose={() => setHlPick(null)}
          />
        )}
        {textPick && (
          <ColorPicker
            x={textPick.x}
            y={textPick.y}
            title={tx('Cor do lápis')}
            value={textColor}
            colors={TEXT_COLORS}
            onPick={(c) => pickTextColor(c)}
            onReset={() => {
              clearTextColor();
              setTextPick(null);
            }}
            resetLabel={tx('Cor normal')}
            onClose={() => setTextPick(null)}
          />
        )}
        {fig && fig.el.isConnected && (
          <>
            <div
              className="nr-fig-bar"
              style={{ left: Math.max(8, Math.min(fig.x - 260, window.innerWidth - 528)), top: Math.max(8, fig.y - 46) }}
              onMouseDown={(e) => e.preventDefault()}
            >
              <button type="button" className="nr-fig-grip" title={tx('Arraste para mover a foto para outro lugar do texto')} onPointerDown={startFigMove}>
                ⠿
              </button>
              <span className="nr-fig-sep" />
              <button type="button" title={tx('Alinhar à esquerda')} className={fig.el.dataset.align === 'left' ? 'on' : ''} onClick={() => figAction('align', 'left')}>
                ⫷
              </button>
              <button type="button" title={tx('Centralizar')} className={fig.el.dataset.align === 'center' ? 'on' : ''} onClick={() => figAction('align', 'center')}>
                ≡
              </button>
              <button type="button" title={tx('Alinhar à direita')} className={fig.el.dataset.align === 'right' ? 'on' : ''} onClick={() => figAction('align', 'right')}>
                ⫸
              </button>
              <button type="button" title={tx('Texto ao lado (foto à esquerda)')} className={fig.el.dataset.align === 'wrap-left' ? 'on' : ''} onClick={() => figAction('align', 'wrap-left')}>
                ▧≡
              </button>
              <button type="button" title={tx('Texto ao lado (foto à direita)')} className={fig.el.dataset.align === 'wrap-right' ? 'on' : ''} onClick={() => figAction('align', 'wrap-right')}>
                ≡▨
              </button>
              <button type="button" title={tx('Fotos lado a lado: junta com a foto vizinha na mesma linha (ou arraste a foto para o lado de outra)')} aria-label={tx('Fotos lado a lado')} className={fig.el.dataset.align === 'row' ? 'on' : ''} onClick={() => figAction('align', 'row')}>
                <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
                  <path d="M2.5 5H9v10H2.5zM11 5h6.5v10H11z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                </svg>
              </button>
              <span className="nr-fig-sep" />
              <button type="button" title={tx('Diminuir')} onClick={() => figAction('grow', -10)}>
                −
              </button>
              <span className="nr-fig-size" title={tx('Arraste os cantos da foto para mudar o tamanho')}>
                {parseInt(fig.el.style.width, 10) || 70}%
              </span>
              <button type="button" title={tx('Aumentar')} onClick={() => figAction('grow', 10)}>
                ＋
              </button>
              <span className="nr-fig-sep" />
              <button type="button" title={tx('Legenda')} className={fig.el.querySelector('figcaption') ? 'on' : ''} onClick={() => figAction('caption')}>
                💬
              </button>
              <button type="button" title={tx('Editar: cortar, girar, grifar, escrever, ajustar cores')} className="nr-fig-edit" onClick={() => figAction('edit')}>
                {tx('✎ Editar')}
              </button>
              {fig.el.dataset.orig && (
                <button type="button" title={tx('Voltar à foto original (desfaz as edições)')} onClick={() => figAction('original')}>
                  ↺
                </button>
              )}
              <span className="nr-fig-sep" />
              <button type="button" title={tx('Excluir a foto')} className="danger" onClick={() => figAction('delete')}>
                🗑
              </button>
            </div>
            {/* cantos para mudar o tamanho arrastando */}
            {(() => {
              const r = fig.el.getBoundingClientRect();
              const img = fig.el.querySelector('img');
              const ir = img ? img.getBoundingClientRect() : r;
              return (
                <>
                  <span className="nr-fig-handle" style={{ left: ir.right - 7, top: ir.bottom - 7 }} onPointerDown={(e) => startFigResize(e, 'right')} title={tx('Arraste para mudar o tamanho')} />
                  <span className="nr-fig-handle" style={{ left: ir.left - 7, top: ir.bottom - 7 }} onPointerDown={(e) => startFigResize(e, 'left')} title={tx('Arraste para mudar o tamanho')} />
                  <span className="nr-fig-outline" style={{ left: ir.left, top: ir.top, width: ir.width, height: ir.height }} />
                </>
              );
            })()}
          </>
        )}
        {figDrop && <div className="nr-fig-drop" style={{ top: figDrop.y - 2, left: figDrop.left, width: figDrop.width, height: figDrop.height }} />}
        {studio && (
          <Suspense fallback={null}>
            <ImageStudio
              src={studio.src}
              onClose={() => setStudio(null)}
              onSave={(url) => {
                const f = studio.el;
                setStudio(null);
                if (f && f.isConnected) saveEdited(f, url);
              }}
            />
          </Suspense>
        )}
        {colorPick && (
          <ColorPicker
            x={colorPick.x}
            y={colorPick.y}
            title={colorPick.kind === 'tag' ? tx('Cor da tag #{tag}', { tag: colorPick.tag }) : tx('Cor do neurônio')}
            value={colorPick.kind === 'tag' ? tagColor(colorPick.tag) : note.color}
            onPick={(c) => {
              sfx.play('tick');
              if (colorPick.kind === 'tag') store.setTagColor(colorPick.tag, c);
              else store.updateNote(note.id, { color: c });
            }}
            onReset={
              colorPick.kind === 'tag'
                ? () => {
                    sfx.play('tick');
                    store.setTagColor(colorPick.tag, null);
                    setColorPick(null);
                  }
                : () => {
                    sfx.play('tick');
                    store.updateNote(note.id, { color: null });
                    setColorPick(null);
                  }
            }
            resetLabel={colorPick.kind === 'tag' ? tx('Cor automática') : tx('Cor da tag')}
            onClose={() => setColorPick(null)}
          />
        )}
        {imgView && <ImageViewer src={imgView.src} alt={imgView.alt} onClose={() => setImgView(null)} />}
        {imgMenu && (
          <ImageMenu
            x={imgMenu.x}
            y={imgMenu.y}
            src={imgMenu.src}
            onView={() => setImgView({ src: imgMenu.src, alt: imgMenu.alt })}
            onClose={() => setImgMenu(null)}
            onCover={async (src) => {
              // a foto vira a capa da nota (aparece também no Kanban)
              try {
                const blob = await (await fetch(src)).blob();
                const id = await putMedia(await shrinkImage(blob, 1100));
                store.updateNote(note.id, { cover: id });
                sfx.play('grow');
              } catch {
                /* não deu para ler a foto */
              }
            }}
            onIcon={async (src) => {
              // a foto vira o ícone (em cima do título, na lista e no Kanban)
              try {
                const blob = await (await fetch(src)).blob();
                update({ icon: await fileToIcon(blob), emoji: null });
                sfx.play('grow');
              } catch {
                /* não deu para ler a foto */
              }
            }}
          />
        )}
        {emojiPick && (
          <EmojiPicker
            x={emojiPick.x}
            y={emojiPick.y}
            title={page ? tx('Emoji da página') : tx('Emoji da nota')}
            value={doc.emoji}
            onPick={(em) => {
              sfx.play('tick');
              update({ emoji: em, icon: null });
              setEmojiPick(null);
            }}
            onIcon={(icon) => {
              sfx.play('tick');
              update({ icon, emoji: null });
              setEmojiPick(null);
            }}
            onReset={() => {
              sfx.play('tick');
              update({ emoji: null, icon: null });
              setEmojiPick(null);
            }}
            resetLabel={tx('Sem emoji')}
            onClose={() => setEmojiPick(null)}
          />
        )}

        {linkBox && (
          <div className="nr-linkbox">
            <input
              className="search-input"
              autoFocus
              value={linkBox.url}
              onChange={(e) => setLinkBox((l) => ({ ...l, url: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') applyLink();
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setLinkBox(null);
                }
              }}
            />
            <button type="button" className="btn small btn-primary" onClick={applyLink}>
              {tx('Aplicar')}
            </button>
            <button type="button" className="btn small" onClick={() => setLinkBox(null)}>
              {tx('Cancelar')}
            </button>
          </div>
        )}

        <div
          ref={editorRef}
          className="editor nr-text"
          contentEditable
          suppressContentEditableWarning
          spellCheck
          data-placeholder={page ? tx('Escreva a página… use +Pag para outra página dentro dela') : tx('Escreva aqui… use [[ para ligar a outro neurônio, +Pag para criar uma página')}
          onInput={(e) => {
            const ne = e.nativeEvent;
            if (ne && ne.inputType === 'insertText' && ne.data && ne.data.endsWith(' ')) markdownShortcut();
            if (ne && /^insert(Text|CompositionText)$/.test(ne.inputType) && ne.data && ne.data.endsWith('-')) dashLine();
            else dashRef.current = null; // escreveu outra coisa: a linha divisória fica
            // terminou de digitar um endereço de vídeo (espaço ou Enter): vira link
            if (ne && ((ne.inputType === 'insertText' && ne.data && /\s$/.test(ne.data)) || ne.inputType === 'insertParagraph')) linkifyVideos(editorRef.current);
            save();
            detectSuggest();
          }}
          onKeyDown={onKeyDown}
          onKeyUp={refreshState}
          onMouseUp={refreshState}
          onDoubleClick={(e) => {
            // duplo clique na foto: abre maior
            const img = e.target && e.target.tagName === 'IMG' ? e.target : null;
            if (!img) return;
            e.preventDefault();
            setFig(null);
            setImgView({ src: img.src, alt: img.alt || '' });
          }}
          onContextMenu={(e) => {
            // botão direito na foto: copiar
            const img = e.target && e.target.tagName === 'IMG' ? e.target : null;
            if (!img) return;
            e.preventDefault();
            setImgMenu({ x: e.clientX, y: e.clientY, src: img.src, alt: img.alt || '' });
          }}
          onMouseOver={(e) => {
            const c = e.target.closest && e.target.closest('.nr-chart, .nr-rotinas');
            if (c && !chartHold.current && (!chartBar || chartBar.el !== c)) showChartBar(c);
          }}
          onMouseOut={(e) => {
            if (!chartBar || chartHold.current) return;
            const to = e.relatedTarget;
            if (to && to.closest && (chartBar.el.contains(to) || to.closest('.nr-chart-bar'))) return;
            setChartBar(null);
          }}
          onPointerDown={startBlockDrag}
          onClick={onEditorClick}
          onPaste={onPaste}
          onDragStart={(e) => {
            // arrastar uma imagem que já está no texto: é mover, não copiar
            const t = e.target;
            if (t && t.closest && t.closest('.nr-chart, .nr-rotinas')) {
              e.preventDefault(); // gráfico: o arraste é o nosso
              return;
            }
            const fig = t && t.closest ? t.closest('figure') : null;
            dragImgRef.current = fig && editorRef.current.contains(fig) ? fig : t && t.tagName === 'IMG' ? t : null;
          }}
          onDragEnd={() => {
            dragImgRef.current = null;
          }}
          onDragOver={(e) => {
            if (dragImgRef.current || [...(e.dataTransfer.items || [])].some((it) => it.kind === 'file')) e.preventDefault();
          }}
          onDrop={(e) => {
            if (dragImgRef.current) {
              e.preventDefault();
              moveImage(dragImgRef.current, e.clientX, e.clientY);
              dragImgRef.current = null;
              return;
            }
            // imagem (mesmo as que o Windows manda sem tipo, ex.: .webp)
            const files = [...(e.dataTransfer.files || [])].filter(isImageFile);
            if (!files.length) return;
            e.preventDefault();
            // coloca o cursor onde a imagem foi solta
            const pos = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null;
            if (pos) savedRangeRef.current = pos;
            insertImages(files);
          }}
          onBlur={() => {
            setTimeout(() => setSuggest(null), 150);
            // endereço de vídeo que ficou sem virar link: vira ao sair do texto
            if (linkifyVideos(editorRef.current, { force: true })) save();
          }}
        />
        <BalloonLayer editorRef={editorRef} onChange={save} />

      </div>

      {suggest && (
          <div className="menu nr-suggest" style={{ left: Math.max(8, suggest.x), top: suggest.y, transform: suggest.up ? 'translateY(-100%)' : undefined }}>
            {(() => {
              const createBtn = (idx) => (
                <button
                  key="__create"
                  type="button"
                  className={`${suggest.index === idx ? 'active' : ''} nr-suggest-create`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    chooseSuggestion(null);
                  }}
                >
                  {suggest.kind === 'page'
                    ? tx('＋ Criar nova página{v1}', { v1: suggest.query.trim() ? ` “${suggest.query.trim()}”` : '' })
                    : tx('＋ Criar “{v1}”', { v1: suggest.query.trim() || tx('Novo neurônio') })}
                </button>
              );
              const items = matches.map((n, i) => {
                const idx = createFirst ? i + 1 : i;
                return (
                  <button
                    key={`${n.kind || 'n'}-${n.id}`}
                    type="button"
                    className={`${idx === suggest.index ? 'active' : ''} ${n.kind === 'page' ? 'is-page' : ''}`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      chooseSuggestion(n);
                    }}
                    title={n.kind === 'page' && suggest.kind === 'link' ? tx('Ligar com [[ ]] transforma esta página num neurônio') : undefined}
                  >
                    {n.kind === 'chart' ? <span className="nr-suggest-page"><RtIcon name="columns" size={13} /></span> : n.kind === 'page' ? <span className="nr-suggest-page">{n.emoji || '📄'}</span> : <i style={{ background: n.color || (n.tags?.[0] ? tagColor(n.tags[0]) : 'var(--foliage)') }} />}
                    {n.title}
                    {n.kind === 'page' && suggest.kind === 'link' && <small> {tx('· vira neurônio')}</small>}
                    {n.kind === 'chart' && <small> {tx('· gráfico de “')}{n.places[0]}”</small>}
                  </button>
                );
              });
              if (!createFirst) return [...items, createBtn(matches.length)];
              return [createBtn(0), ...(items.length ? [<div key="__sep" className="nr-suggest-sep">{tx('Páginas que já existem')}</div>] : []), ...items];
            })()}
          </div>
        )}

      {/* Ligações e dados: uma linha só; clicar abre a lista daquele item */}
      <div className="nr-footer nr-footer-compact">
        <div className="nr-foot-bar">
          {pageList.length > 0 && (
            <button type="button" className={`nr-foot-tab ${footTab === 'pages' ? 'on' : ''}`} onClick={() => toggleFoot('pages')} title={tx('Páginas desta nota')}>
              {tx('📄 Páginas')} <b>{pageList.length}</b>
            </button>
          )}
          {incoming.length > 0 && (
            <button type="button" className={`nr-foot-tab ${footTab === 'in' ? 'on' : ''}`} onClick={() => toggleFoot('in')} title={tx('Notas que citam esta')}>
              {tx('← Mencionado em')} <b>{incoming.length}</b>
            </button>
          )}
          {outgoing.length > 0 && (
            <button type="button" className={`nr-foot-tab ${footTab === 'out' ? 'on' : ''}`} onClick={() => toggleFoot('out')} title={tx('Notas que esta cita')}>
              {tx('→ Liga para')} <b>{outgoing.length}</b>
            </button>
          )}
          <span className="nr-meta small muted">
            {words} {words === 1 ? tx('palavra') : tx('palavras')} · {text.length} {tx('caracteres · editado')} {tx(timeAgo(doc.updatedAt))}
          </span>
        </div>
        {footTab === 'pages' && pageList.length > 0 && (
          <div className="nr-links nr-foot-list">
            {pageList.map((p) => (
              <span key={p.id} className="nr-link-chip is-page nr-page-chip">
                <button
                  type="button"
                  onClick={() => {
                    sfx.play('open');
                    setOpenPage(p.id);
                  }}
                  title={tx('Abrir a página')}
                >
                  {p.icon ? <NoteIcon note={p} /> : p.emoji || '📄'} {p.title || tx('Página sem título')}
                </button>
                <button type="button" className="nr-page-chip-x" onClick={() => removePage(p)} title={tx('Excluir a página')} aria-label={tx('Excluir a página')}>
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
        {footTab === 'in' && incoming.length > 0 && (
          <div className="nr-links nr-foot-list">
            {incoming.map((id) => (
              <button key={id} type="button" className="nr-link-chip" onClick={(e) => (isNewWindowClick(e) ? openNoteWindow(id) : onOpen(id, e.ctrlKey || e.metaKey))}>
                ← {store.byId.get(id)?.title}
              </button>
            ))}
          </div>
        )}
        {footTab === 'out' && outgoing.length > 0 && (
          <div className="nr-links nr-foot-list">
            {outgoing.map((id) => (
              <button key={id} type="button" className="nr-link-chip" onClick={(e) => (isNewWindowClick(e) ? openNoteWindow(id) : onOpen(id, e.ctrlKey || e.metaKey))}>
                → {store.byId.get(id)?.title}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Página aberta: uma janela dentro desta janela */}
      {openPage && pages[openPage] && (
        <div className="nr-page-window" style={{ '--depth': depth + 1 }}>
          <NeuronEditor
            key={openPage}
            note={note}
            store={store}
            onOpen={onOpen}
            onDelete={onDelete}
            page={pages[openPage]}
            depth={depth + 1}
            freshTitle={freshPage === openPage}
            onClosePage={() => {
              sfx.play('close');
              setOpenPage(null);
              setFreshPage(null);
              setTimeout(() => editorRef.current?.focus(), 0);
            }}
          />
        </div>
      )}
    </div>
  );
}
