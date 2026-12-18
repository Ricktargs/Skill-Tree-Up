// =========================================================
// ✋ SEGURAR E ARRASTAR dentro da nota
// Aperte e segure (≈0,4 s) numa página (+Pag), ligação, imagem, gráfico,
// vídeo, tabela ou linha: ela "solta" do texto e dá para levar para
// outro lugar da nota. Uma linha mostra onde vai cair. Esc cancela.
// Blocos (imagem, gráfico, tabela…) caem entre parágrafos; páginas e
// ligações caem no meio do texto, onde o cursor estaria.
// =========================================================
import { joinRow, rowTargetAt } from './figRow.js';

const SEL = 'a.pagelink, a.wikilink, figure, .nr-chart, table, hr, iframe, video, img, [contenteditable="false"]';
const HOLD_MS = 380;
const MOVE_TOL = 7;

const isBlock = (el) => /^(FIGURE|TABLE|HR|IFRAME|VIDEO)$/.test(el.tagName) || el.classList.contains('nr-chart') || getComputedStyle(el).display === 'block';
const caretAt = (x, y) => {
  if (document.caretRangeFromPoint) return document.caretRangeFromPoint(x, y);
  const p = document.caretPositionFromPoint && document.caretPositionFromPoint(x, y);
  if (!p) return null;
  const r = document.createRange();
  r.setStart(p.offsetNode, p.offset);
  r.collapse(true);
  return r;
};

export function installHoldDrag(root, { onDone } = {}) {
  if (!root) return () => {};
  let timer = null;
  let start = null;
  let drag = null; // { el, block, ghost, line, target }
  let swallowClick = false;

  const pick = (t) => {
    let el = t && t.closest ? t.closest(SEL) : null;
    if (!el || el === root || !root.contains(el)) return null;
    // imagem dentro da figura: leva a figura inteira; célula de tabela: só pela borda (senão atrapalha editar)
    const fig = el.tagName === 'IMG' && el.closest('figure');
    if (fig && root.contains(fig)) el = fig;
    if (el.tagName === 'TABLE' && t.closest('td, th')) return null;
    // o que está dentro de um bloco "não editável" (ex.: o desenho do gráfico): leva o bloco
    const outer = el.parentElement && el.parentElement.closest('[contenteditable="false"], .nr-chart, figure');
    if (outer && root.contains(outer)) el = outer;
    return el;
  };

  const cleanup = () => {
    clearTimeout(timer);
    timer = null;
    start = null;
    if (drag) {
      drag.el.classList.remove('nr-hold-dragging');
      drag.ghost.remove();
      drag.line.remove();
      document.body.classList.remove('nr-hold-drag');
    }
    drag = null;
    window.removeEventListener('pointermove', move, true);
    window.removeEventListener('pointerup', up, true);
    window.removeEventListener('pointercancel', cancel, true);
    window.removeEventListener('keydown', key, true);
  };

  const begin = () => {
    if (!start) return;
    const { el } = start;
    const r = el.getBoundingClientRect();
    const ghost = el.cloneNode(true);
    ghost.className = `${el.className || ''} nr-hold-ghost`;
    ghost.removeAttribute('id');
    Object.assign(ghost.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${Math.min(r.width, 320)}px`, maxHeight: '180px', overflow: 'hidden', pointerEvents: 'none', zIndex: 2147483000, margin: 0 });
    const line = document.createElement('div');
    line.className = 'nr-hold-line';
    document.body.append(ghost, line);
    el.classList.add('nr-hold-dragging');
    document.body.classList.add('nr-hold-drag');
    drag = { el, block: isBlock(el), ghost, line, dx: start.x - r.left, dy: start.y - r.top, target: null };
    try {
      window.getSelection().removeAllRanges();
    } catch {
      /* ok */
    }
    if (navigator.vibrate) navigator.vibrate(12);
    place(start.x, start.y);
  };

  // onde vai cair
  const place = (x, y) => {
    const { ghost, line, el, block } = drag;
    ghost.style.left = `${x - Math.min(drag.dx, 160)}px`;
    ghost.style.top = `${y - Math.min(drag.dy, 60)}px`;
    const box = root.getBoundingClientRect();
    const side = block ? rowTargetAt(root, x, y, el) : null;
    if (side) {
      // no lado de outra foto: ficam lado a lado
      Object.assign(line.style, { left: `${side.line.left}px`, top: `${side.line.top}px`, width: '4px', height: `${side.line.height}px` });
      drag.target = { side };
    } else if (block) {
      const kids = [...root.children].filter((c) => c !== el);
      let before = null;
      for (const c of kids) {
        const cr = c.getBoundingClientRect();
        if (y < cr.top + cr.height / 2) {
          before = c;
          break;
        }
      }
      const ref = before ? before.getBoundingClientRect().top - 2 : kids.length ? kids[kids.length - 1].getBoundingClientRect().bottom + 2 : box.top + 4;
      Object.assign(line.style, { left: `${box.left}px`, top: `${ref}px`, width: `${box.width}px`, height: '3px' });
      drag.target = { before };
    } else {
      const range = caretAt(x, y);
      if (!range || !root.contains(range.startContainer) || el.contains(range.startContainer)) {
        line.style.width = '0px';
        drag.target = null;
        return;
      }
      const rr = range.getClientRects()[0] || (range.startContainer.nodeType === 1 ? range.startContainer.getBoundingClientRect() : null);
      if (rr) Object.assign(line.style, { left: `${rr.left - 1}px`, top: `${rr.top}px`, width: '3px', height: `${Math.max(16, rr.height)}px` });
      drag.target = { range };
    }
  };

  const drop = () => {
    const { el, block, target } = drag;
    if (!target) return false;
    const oldParent = el.parentElement;
    if (target.side) joinRow(el, target.side.el, target.side.side);
    else if (block) {
      if (target.before === el) return false;
      root.insertBefore(el, target.before);
    } else {
      target.range.insertNode(el);
      // um espaço depois, para continuar escrevendo
      if (!el.nextSibling || (el.nextSibling.nodeType === 3 && !/^\s/.test(el.nextSibling.textContent))) el.after(document.createTextNode(' '));
    }
    // o parágrafo de onde saiu ficou vazio: some
    if (oldParent && oldParent !== root && root.contains(oldParent) && /^(P|DIV)$/.test(oldParent.tagName) && !oldParent.textContent.trim() && !oldParent.querySelector('img, figure, .nr-chart, a, iframe, video, table, hr')) oldParent.remove();
    return true;
  };

  const move = (e) => {
    if (!start) return;
    if (!drag) {
      if (Math.abs(e.clientX - start.x) + Math.abs(e.clientY - start.y) > MOVE_TOL) cleanup(); // mexeu antes: é clique/seleção normal
      return;
    }
    e.preventDefault();
    place(e.clientX, e.clientY);
    // perto da borda: rola a nota
    const scroller = root.closest('.nr-editor') || root;
    const sr = scroller.getBoundingClientRect();
    if (e.clientY < sr.top + 40) scroller.scrollTop -= 14;
    else if (e.clientY > sr.bottom - 40) scroller.scrollTop += 14;
  };
  const up = (e) => {
    if (drag) {
      e.preventDefault();
      swallowClick = true;
      const moved = drop();
      cleanup();
      if (moved && onDone) onDone();
      return;
    }
    cleanup();
  };
  const cancel = () => cleanup();
  const key = (e) => {
    if (e.key === 'Escape' && drag) {
      e.preventDefault();
      e.stopPropagation();
      cleanup();
    }
  };

  const down = (e) => {
    if (e.button !== 0 || drag) return;
    // gráfico e planilha com o mouse: arrastam na hora, sem segurar (ver Editor.jsx)
    if (e.pointerType === 'mouse' && e.target.closest && e.target.closest('.nr-chart, .nr-rotinas')) return;
    const el = pick(e.target);
    if (!el) return;
    start = { x: e.clientX, y: e.clientY, el };
    timer = setTimeout(begin, HOLD_MS);
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', cancel, true);
    window.addEventListener('keydown', key, true);
  };
  // enquanto arrasta: nada de arrastar nativo, menu do toque ou clique no fim
  const noNative = (e) => {
    if (drag) e.preventDefault();
  };
  const click = (e) => {
    if (!swallowClick) return;
    swallowClick = false;
    e.preventDefault();
    e.stopPropagation();
  };
  root.addEventListener('pointerdown', down);
  root.addEventListener('dragstart', noNative, true);
  root.addEventListener('contextmenu', noNative, true);
  root.addEventListener('click', click, true);
  return () => {
    cleanup();
    root.removeEventListener('pointerdown', down);
    root.removeEventListener('dragstart', noNative, true);
    root.removeEventListener('contextmenu', noNative, true);
    root.removeEventListener('click', click, true);
  };
}
