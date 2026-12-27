// =========================================================
// GERENCIADOR DE JANELAS (em todo o programa)
// 1) Qualquer janela (.modal-window) pode ser ARRASTADA pela faixa de
//    cima e ter o TAMANHO mudado pelo canto/bordas. A posição e o tamanho
//    ficam salvos por tipo de janela (Pomodoro, Missões, Temas…).
//    Duplo clique na faixa de cima volta ao lugar e tamanho normais.
// 2) Clicar numa janela a traz para a FRENTE das outras (notas, Kanban,
//    mapa, Pomodoro, Configurações…), mesmo de camadas diferentes.
// No celular/tablet as janelas já ocupam a tela: só o "vir para frente".
// =========================================================
import { MOBILE_MQ } from './useFloatingWindow.js';
import { tx } from '../i18n/index.jsx';
import { canDock, dockOut } from './dockWindows.js';

const WINDOW_SEL = '.modal-window, .nt-window, .np-preset-window, .modal-overlay > .modal-content, .est-window';
// fundos escuros das janelas (clicar neles fecha; em cima de outra janela, traz ela)
const BACKDROP_SEL = '.modal-backdrop, .st-sub-backdrop, .nt-backdrop, .np-preset-backdrop, .modal-overlay, .est-backdrop';
// janelas que já se movem sozinhas (ou não devem se mover)
const SKIP_SEL = '.full-screen-edit, [data-no-wm]';
// janelas soltas das outras camadas que também vêm para frente ao clicar
const FOCUS_SEL = '.modal-window, .nt-window, .np-preset-window, .modal-content, .floating-window, .nr-editor-pane.fw-floating, .np-panel, .kb-root, .pl-root, .og-root, .rt-root, .nr-map-float, .pw-panel, .sanc-panel.sanc-float, .vg-root, .pg-root, .qd-root';
const INTERACTIVE = 'button, input, select, textarea, a, label, [contenteditable="true"], [role="slider"], [role="tab"], [role="button"], .wm-resize, summary';
const BAND = 52; // faixa de cima que arrasta (px)
const MIN_W = 300;
const MIN_H = 200;
const GENERIC = new Set(['modal-window', 'modal-content', 'high-z-window', 'wm-window', 'wm-moved', 'active', 'open', 'is-open', 'th-window-compact', 'skill-win-floating']);

const mobile = () => typeof window !== 'undefined' && window.matchMedia(MOBILE_MQ).matches;
const keyOf = (el) =>
  `wm:${[...el.classList]
    .filter((c) => !GENERIC.has(c))
    .sort()
    .join('.') || 'janela'}`;
const read = (k) => {
  try {
    const v = JSON.parse(localStorage.getItem(k) || 'null');
    return v && typeof v.width === 'number' ? v : null;
  } catch {
    return null;
  }
};
const save = (k, v) => {
  try {
    if (v) localStorage.setItem(k, JSON.stringify(v));
    else localStorage.removeItem(k);
  } catch {
    /* só não lembra */
  }
};
const clampBox = (b) => {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const width = Math.max(MIN_W, Math.min(b.width, W - 8));
  const height = Math.max(MIN_H, Math.min(b.height, H - 8));
  return {
    width,
    height,
    left: Math.max(4, Math.min(b.left, W - Math.min(width, 160))),
    top: Math.max(4, Math.min(b.top, H - 48))
  };
};

// coloca a janela solta na tela (fixa), com !important para vencer o CSS dela
const PROPS = ['position', 'left', 'top', 'width', 'height', 'max-width', 'max-height', 'min-height', 'margin', 'transform'];
function applyBox(el, b) {
  const c = clampBox(b);
  el.style.setProperty('position', 'fixed', 'important');
  el.style.setProperty('left', `${Math.round(c.left)}px`, 'important');
  el.style.setProperty('top', `${Math.round(c.top)}px`, 'important');
  el.style.setProperty('width', `${Math.round(c.width)}px`, 'important');
  el.style.setProperty('height', `${Math.round(c.height)}px`, 'important');
  el.style.setProperty('max-width', 'none', 'important');
  el.style.setProperty('max-height', 'none', 'important');
  el.style.setProperty('min-height', '0', 'important');
  el.style.setProperty('margin', '0', 'important');
  el.style.setProperty('transform', 'none', 'important');
  el.classList.add('wm-moved');
}
function resetBox(el) {
  PROPS.forEach((p) => el.style.removeProperty(p));
  el.classList.remove('wm-moved');
}

// ---------- Trazer para frente ----------
let topZ = 10000;
function bringToFront(win) {
  if (!win || !win.isConnected) return;
  // camadas que já ficam por cima de tudo no CSS (ex.: o (i) das missões aberto
  // sobre a janela de Missões): baixar para o topZ as escondia atrás
  if (win.closest('[data-wm-top]')) return;
  // janela dentro de uma "camada" (o fundo escuro dela): sobe o fundo junto
  const backdrop = win.closest(BACKDROP_SEL);
  const shell = win.closest('#root .app-screen.shell-only');
  topZ += 1;
  // com prioridade: algumas janelas têm camada "sempre por cima" no CSS
  const setZ = (el, z) => el.style.setProperty('z-index', String(z), 'important');
  // Tela principal (modo Habilidades): o z-index que sobrou de quando ela era a
  // "casca" das ferramentas prendia as janelas dela (habilidade, tema,
  // configurações) numa camada ABAIXO das notas/Kanban — abriam atrás e só o
  // fundo borrado aparecia. Sem z-index, a janela compete com as outras direto.
  const screen = !shell && win.closest('#root .app-screen');
  if (screen && screen.style.zIndex) screen.style.removeProperty('z-index');
  if (shell) {
    // a camada das ferramentas (Pomodoro, Tarefas…) passa na frente das notas/Kanban
    setZ(shell, topZ);
    if (backdrop) setZ(backdrop, 200 + (topZ % 100000));
  } else if (backdrop) setZ(backdrop, topZ);
  else setZ(win, topZ);
}

// ---------- Mover e mudar o tamanho ----------
// Depois de arrastar, o "clique" que o navegador solta não pode cair no
// fundo escuro (isso fecharia a janela)
function swallowNextClick() {
  const stop = (ev) => {
    ev.stopPropagation();
    ev.preventDefault();
  };
  window.addEventListener('click', stop, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0);
}

function drag(e, win, mode) {
  e.preventDefault();
  if (mode !== 'move') e.stopPropagation();
  const r = win.getBoundingClientRect();
  const start = { left: r.left, top: r.top, width: r.width, height: r.height };
  const sx = e.clientX;
  const sy = e.clientY;
  const key = keyOf(win);
  let moved = false;
  document.body.classList.add('fw-dragging', mode === 'move' ? 'wm-moving' : 'wm-resizing');
  const move = (ev) => {
    const dx = ev.clientX - sx;
    const dy = ev.clientY - sy;
    if (!moved && Math.abs(dx) + Math.abs(dy) < 3) return;
    moved = true;
    const b = { ...start };
    if (mode === 'move') {
      b.left = start.left + dx;
      b.top = start.top + dy;
    } else {
      if (mode.includes('r')) b.width = start.width + dx;
      if (mode.includes('b')) b.height = start.height + dy;
    }
    applyBox(win, b);
  };
  let last = null;
  const track = (ev) => (last = ev);
  window.addEventListener('pointermove', track);
  const up = (ev) => {
    document.body.classList.remove('fw-dragging', 'wm-moving', 'wm-resizing');
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointermove', track);
    window.removeEventListener('pointerup', up);
    // 🪟 soltou FORA do programa (Tarefas, Flashcards…): vira uma janela do Windows ali
    const p = ev && Number.isFinite(ev.clientX) ? ev : last;
    const kind = win.dataset && win.dataset.dockKind;
    if (moved && mode === 'move' && kind && canDock() && p && (p.clientX < 0 || p.clientY < 0 || p.clientX > window.innerWidth || p.clientY > window.innerHeight)) {
      dockOut(kind, { x: p.screenX - (sx - start.left), y: p.screenY - (sy - start.top), width: start.width, height: start.height });
      return;
    }
    if (moved) {
      swallowNextClick();
      const nr = win.getBoundingClientRect();
      save(key, { left: nr.left, top: nr.top, width: nr.width, height: nr.height });
    }
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}

// prepara uma janela nova: alças de tamanho + posição salva
function setup(win) {
  if (win.dataset.wm) return;
  win.dataset.wm = '1';
  win.classList.add('wm-window');
  // acabou de abrir: aparece na frente das outras janelas
  bringToFront(win);
  if (win.matches(SKIP_SEL) || mobile()) return;
  // as alças de tamanho precisam da janela "posicionada" (só mexe se não estiver)
  if (getComputedStyle(win).position === 'static') win.style.position = 'relative';
  ['r', 'b', 'rb'].forEach((m) => {
    const h = document.createElement('span');
    h.className = `wm-resize wm-${m}`;
    h.setAttribute('aria-hidden', 'true');
    h.title = tx('Arraste para mudar o tamanho');
    h.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      bringToFront(win);
      drag(e, win, m);
    });
    win.appendChild(h);
  });
  const saved = read(keyOf(win));
  if (saved) applyBox(win, saved);
}

// Clique no fundo escuro de uma janela, mas em cima de OUTRA janela que está
// atrás dele (notas, Kanban, outra janela…): essa outra vem para frente e a
// de cima não fecha. Clique no fundo vazio continua fechando, como sempre.
function windowUnder(backdrop, x, y) {
  const stack = document.elementsFromPoint(x, y);
  const i = stack.indexOf(backdrop);
  for (const el of stack.slice(i + 1)) {
    if (backdrop.contains(el)) continue;
    const win = el.closest(FOCUS_SEL);
    if (win && !backdrop.contains(win)) return win;
  }
  return null;
}

function onPointerDown(e) {
  const t = e.target;
  if (!(t instanceof Element)) return;
  // [data-wm-modal]: janela que é um passo de outra (ex.: editor de tarefa sobre as
  // checklists). Clicar fora dela só fecha — antes trazia a janela de trás para a
  // frente e o editor ficava preso atrás dela, aberto e sem dar para usar.
  if (t.matches(BACKDROP_SEL) && !t.matches('[data-wm-modal]')) {
    const under = windowUnder(t, e.clientX, e.clientY);
    if (under) {
      e.preventDefault();
      e.stopPropagation();
      swallowNextClick();
      bringToFront(under);
      return;
    }
  }
  const focusWin = t.closest(FOCUS_SEL);
  if (focusWin) bringToFront(focusWin);
  if (e.button !== 0 || mobile()) return;
  const win = t.closest(WINDOW_SEL);
  if (!win || win.matches(SKIP_SEL) || t.closest(INTERACTIVE)) return;
  const r = win.getBoundingClientRect();
  // só a faixa de cima arrasta (o resto da janela continua para usar)
  if (e.clientY - r.top > BAND) return;
  // texto selecionável dentro da faixa (títulos) também arrasta
  drag(e, win, 'move');
}

function onDoubleClick(e) {
  const t = e.target;
  if (!(t instanceof Element) || mobile()) return;
  const win = t.closest(WINDOW_SEL);
  if (!win || win.matches(SKIP_SEL) || t.closest(INTERACTIVE)) return;
  const r = win.getBoundingClientRect();
  if (e.clientY - r.top > BAND || !win.classList.contains('wm-moved')) return;
  // volta ao lugar e ao tamanho normais
  resetBox(win);
  save(keyOf(win), null);
}

/** Traz para frente a janela que casa com o seletor (ex.: a nota aberta pelo Kanban). */
export function raiseWindow(selector) {
  if (typeof document === 'undefined') return;
  const go = () => bringToFront(document.querySelector(selector));
  requestAnimationFrame(() => requestAnimationFrame(go));
}

let installed = false;
export function installWindowManager() {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  // (Videogame, Progresso e Quadro também: abrir um deles com o Pomodoro aberto o escondia atrás)
  const OTHER = '.np-panel, .kb-root, .pl-root, .og-root, .nr-map-float, .floating-window, .vg-root, .pg-root, .qd-root';
  const scan = (root) => {
    if (!(root instanceof Element)) return;
    if (root.matches(WINDOW_SEL)) setup(root);
    root.querySelectorAll(WINDOW_SEL).forEach(setup);
    // notas, Kanban e mapa: só vêm para frente ao abrir (já se movem sozinhos)
    if (root.matches(OTHER)) bringToFront(root);
    root.querySelectorAll(OTHER).forEach(bringToFront);
    // janela com fundo escuro que não é .modal-window (ex.: Missões): também vem
    // para frente ao abrir — no celular abria ATRÁS da tela inicial
    if (root.matches(BACKDROP_SEL)) bringToFront(root);
    root.querySelectorAll(BACKDROP_SEL).forEach(bringToFront);
  };
  const go = () => {
    scan(document.body);
    new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach(scan))).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('dblclick', onDoubleClick, true);
    // a janela mudou de tamanho da tela: continua dentro dela
    window.addEventListener('resize', () => {
      document.querySelectorAll('.wm-moved').forEach((w) => {
        const r = w.getBoundingClientRect();
        applyBox(w, { left: r.left, top: r.top, width: r.width, height: r.height });
      });
    });
  };
  if (document.body) go();
  else document.addEventListener('DOMContentLoaded', go, { once: true });
}
