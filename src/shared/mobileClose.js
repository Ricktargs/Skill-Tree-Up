// =========================================================
// ✕ ÚNICO NO CELULAR (Android e telas de toque)
// Todas as janelas fecham pelo MESMO botão: um ✕ redondo no centro,
// embaixo da tela. Ele fecha a janela que está por cima (aperta o
// botão "Fechar" dela). Os ✕ de cada janela ficam escondidos.
// No PC nada muda.
// =========================================================
import { IS_TOUCH } from './touch.js';
import { tx } from '../i18n/index.jsx';
import './mobileClose.css';

// botões "fechar janela" que não têm o rótulo "Fechar"
const CLOSE_CLASSES = ['close-popup-btn', 'close-modal-x-btn', 'dh-close', 'st-close', 'hack-close-btn', 'upd-x', 'px-x', 'od-x', 'ob-x', 'nr-window-close', 'window-close', 'nr-map-float-x', 'sanc-float-x', 'kbt-x', 'bt-x', 'ch-x', 'rn-x', 'stk-lx'];
const CLOSE_SEL = [...CLOSE_CLASSES.map((c) => `button.${c}`), 'button.th-icon-btn.close', 'button.pomo-icon-btn.close', 'button.ck-icon-btn.close'].join(',');
// "Fechar…" que não fecha a janela inteira (página, aba, item…)
const NOT_WINDOW = /\baba\b|refer|\btab\b|pestaña|scheda|aviso|notice/i;
const LABEL = /^(fechar|close|cerrar|chiudi|关闭|閉じる)/i;
const DOCK_ID = 'mx-dock';

const labelOf = (b) => (b.getAttribute('aria-label') || b.getAttribute('title') || '').trim();
const isClose = (b) => {
  if (b.id === DOCK_ID || b.closest('[data-mx-skip]')) return false;
  if (b.matches(CLOSE_SEL)) return true;
  const l = labelOf(b);
  return LABEL.test(l) && !NOT_WINDOW.test(l);
};

// a "janela" do botão: o primeiro antepassado fixo (a janela ou o fundo dela)
function windowOf(btn) {
  let el = btn.parentElement;
  while (el && el !== document.body) {
    const pos = getComputedStyle(el).position;
    if (pos === 'fixed') return el;
    el = el.parentElement;
  }
  return btn.parentElement;
}
const visible = (el) => Boolean(el && el.isConnected && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');

let dock = null;
// a janela de cima: no meio dela, o que aparece é ela mesma (não outra na frente)
function topClose() {
  const btns = [...document.querySelectorAll('button[data-mx]')].filter((b) => visible(b.parentElement));
  if (!btns.length) return null;
  let best = null;
  dock.style.pointerEvents = 'none';
  for (const b of btns) {
    const win = windowOf(b);
    if (!visible(win)) continue;
    const r = win.getBoundingClientRect();
    const x = Math.max(1, Math.min(window.innerWidth - 2, r.left + r.width / 2));
    const y = Math.max(1, Math.min(window.innerHeight - 2, r.top + Math.min(r.height / 2, 120)));
    const hit = document.elementFromPoint(x, y);
    if (hit && win.contains(hit)) best = { b, win }; // empate: a última no documento (a mais nova)
  }
  dock.style.pointerEvents = '';
  if (best) return best;
  const b = btns[btns.length - 1];
  return { b, win: windowOf(b) };
}

let raf = 0;
let marked = new Set();
// ligado no celular/Android e também quando a tela está no layout de celular
// (ex.: janela do PC bem estreita) — o mesmo critério da tela inicial do celular
const NARROW = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(max-width: 760px), (max-height: 520px) and (orientation: landscape)') : null;
const active = () => IS_TOUCH || Boolean(NARROW && NARROW.matches);

function refresh() {
  raf = 0;
  const on0 = active();
  document.documentElement.classList.toggle('mx-dock-on', on0);
  if (!on0) {
    if (!dock.hidden) dock.hidden = true;
    marked.forEach((w) => w.classList.remove('mx-win'));
    marked = new Set();
    return;
  }
  document.querySelectorAll('button:not([data-mx])').forEach((b) => isClose(b) && b.setAttribute('data-mx', ''));
  const t = topClose();
  const on = Boolean(t);
  if (dock.hidden === on) dock.hidden = !on;
  // janelas que vão até o fim da tela ganham espaço embaixo para o ✕ não cobrir
  // o conteúdo (as janelinhas pequenas, no meio da tela, ficam como estão)
  // O espaço vai para o que ROLA embaixo do ✕ (dá para rolar o fim do
  // conteúdo para cima dele); se nada rola ali, a própria janela encolhe.
  const now = new Set();
  if (t) {
    const H = window.innerHeight;
    const W = window.innerWidth;
    dock.style.pointerEvents = 'none';
    // o que está embaixo do ✕ (no meio e um pouco para os lados)
    for (const x of [W / 2, W / 2 - 60, W / 2 + 60]) {
      let el = document.elementFromPoint(x, H - 40);
      if (!el || !t.win.contains(el)) continue;
      let target = null;
      for (let e = el; e && e !== t.win.parentElement; e = e.parentElement) {
        const oy = getComputedStyle(e).overflowY;
        if ((oy === 'auto' || oy === 'scroll') && (e.scrollHeight > e.clientHeight + 1 || e.classList.contains('mx-win'))) {
          target = e;
          break;
        }
      }
      if (!target) {
        const r = t.win.getBoundingClientRect();
        const pad = t.win.classList.contains('mx-win') ? 78 : 0;
        if (r.bottom >= H - 70 && r.height - pad > H * 0.5) target = t.win;
      }
      if (target) {
        // rodapé preso embaixo (Cancelar/Salvar): o espaço vai nele, não na área
        // que rola (senão o texto aparecia por baixo do rodapé)
        const foot = [...target.children].find((c) => {
          const cs = getComputedStyle(c);
          return cs.position === 'sticky' && parseFloat(cs.bottom) <= 0 && c.getBoundingClientRect().bottom >= H - 160;
        });
        now.add(foot || target);
      }
    }
    dock.style.pointerEvents = '';
  }
  marked.forEach((w) => !now.has(w) && w.classList.contains('mx-win') && w.classList.remove('mx-win'));
  now.forEach((w) => !w.classList.contains('mx-win') && w.classList.add('mx-win'));
  marked = now;
}
const schedule = () => {
  if (!raf && dock) raf = setTimeout(refresh, 50);
};

function onDock(e) {
  e.preventDefault();
  e.stopPropagation();
  const t = topClose();
  if (t) {
    // subjanela com "Fechar tudo" (ex.: seções das Configurações): o ✕ só volta
    // um passo, como o "Voltar" dela
    const back = /tudo|\ball\b|todo|everything|tutto|全/i.test(labelOf(t.b)) && [...t.b.parentElement.querySelectorAll('button')].find((x) => x !== t.b && /^(voltar|back|volver|indietro|返回|戻)/i.test(x.getAttribute('aria-label') || x.getAttribute('title') || ''));
    (back || t.b).click();
  }
  setTimeout(schedule, 60);
}

let installed = false;
export function installMobileClose() {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  const go = () => {
    dock = document.createElement('button');
    dock.type = 'button';
    dock.id = DOCK_ID;
    dock.hidden = true;
    dock.setAttribute('aria-label', tx('Fechar'));
    dock.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
    dock.addEventListener('click', onDock);
    // o toque no ✕ não conta como "clicar fora" (isso fecharia duas janelas de uma vez)
    ['pointerdown', 'mousedown', 'touchstart'].forEach((ev) =>
      window.addEventListener(
        ev,
        (e) => {
          if (e.target === dock || (e.target instanceof Node && dock.contains(e.target))) e.stopImmediatePropagation();
        },
        { capture: true, passive: ev === 'touchstart' }
      )
    );
    document.body.appendChild(dock);
    // só reage a janelas abrindo/fechando (não às próprias mudanças do ✕)
    new MutationObserver((muts) => {
      const strip = (s) => String(s || '').replace(/\bmx-win\b/g, '').replace(/\s+/g, ' ').trim();
      const own = (m) => m.target === dock || (m.type === 'attributes' && m.attributeName === 'class' && strip(m.oldValue) === strip(m.target.getAttribute('class')));
      if (active() && muts.some((m) => !own(m))) schedule();
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['class', 'hidden', 'open'] });
    window.addEventListener('resize', schedule);
    if (NARROW) NARROW.addEventListener('change', schedule);
    // janelas que entram deslizando: confere de novo quando param
    document.addEventListener('animationend', schedule, true);
    document.addEventListener('transitionend', schedule, true);
    schedule();
  };
  if (document.body) go();
  else document.addEventListener('DOMContentLoaded', go, { once: true });
}
