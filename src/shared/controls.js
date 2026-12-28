// =========================================================
// CONTROLES DO SANTUÁRIO: teclado e controle (Xbox)
// Cada ação tem uma tecla e um botão, e os dois podem ser trocados em
// Configurações › Santuário. O jogo só conhece as teclas de fábrica:
// uma tecla trocada é traduzida aqui, antes de chegar nele.
// =========================================================
import { useSyncExternalStore } from 'react';
import { getMode } from '../modes/modeState.js';

// `as` = segundo botão de outra ação
// `key` = tecla de fábrica · `pad` = botão de fábrica (número do padrão "standard")
export const ACTIONS = [
  { id: 'left', name: 'Andar para a esquerda', key: 'KeyA', pad: -1 },
  { id: 'right', name: 'Andar para a direita', key: 'KeyD', pad: -1 },
  { id: 'up', name: 'Para cima (porta, escada)', key: 'KeyW', pad: -1 },
  { id: 'down', name: 'Para baixo (escada, descer)', key: 'KeyS', pad: -1 }, // andar é no analógico esquerdo
  { id: 'aimLeft', name: 'Mirar para a esquerda', pad: 14 },
  { id: 'aimRight', name: 'Mirar para a direita', pad: 15 },
  { id: 'aimUp', name: 'Mirar para cima', pad: 12 },
  { id: 'aimDown', name: 'Mirar para baixo', pad: 13 },
  { id: 'jump', name: 'Pular e nadar', key: 'Space', pad: 0 },
  { id: 'interact', name: 'Interagir e colher', key: 'Numpad1', pad: 3 },
  { id: 'interact2', name: 'Interagir e colher (outro botão)', as: 'interact', pad: 6 },
  { id: 'attack', name: 'Bater e atirar', key: 'Numpad2', pad: 2 },
  { id: 'use', name: 'Usar o item da mão', key: 'Numpad3', pad: 7 },
  { id: 'run', name: 'Correr', pad: -1 }, // sem botão: dois toques no analógico
  { id: 'prev', name: 'Item anterior da barra', pad: 4 },
  { id: 'next', name: 'Próximo item da barra', pad: 5 },
  { id: 'inventory', name: 'Inventário', key: 'Numpad8', pad: 9 },
  { id: 'skills', name: 'Skills', key: 'Numpad7', pad: 8 },
  { id: 'orb', name: 'Orbe do anel', key: 'Numpad6', pad: 10 },
  { id: 'smash', name: 'Tirar o vaso', key: 'Numpad5', pad: 11, hold: true },
  { id: 'cursor', name: 'Mostrar o cursor', pad: 11 },
  { id: 'leave', name: 'Sair e voltar', pad: 1 }
];
export const ACTION = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));
export const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', '↑', '↓', '←', '→'];
export const HOLD_MS = 500;

const STORE = 'orbe-controles';
// 1 a 0 escolhem o item da barra; as outras são do sistema ou do zoom
const FIXED = /^(Digit\d|Numpad0|Backquote|Escape|Enter|NumpadEnter|Tab|CapsLock|Equal|Minus|NumpadAdd|NumpadSubtract|(Meta|Alt|Control|OS).*|F\d+)$/;
export const keyAllowed = (code) => Boolean(code) && !FIXED.test(code);

/** Confere o que estava guardado: só trocas válidas, e nada de duas ações na mesma tecla. */
export function cleanControls(v) {
  const out = { key: {}, pad: {} };
  if (!v || typeof v !== 'object') return out;
  ACTIONS.forEach((a) => {
    const k = v.key && v.key[a.id];
    if (a.key && typeof k === 'string' && (k === '' || keyAllowed(k)) && k !== a.key) out.key[a.id] = k;
    const p = v.pad && v.pad[a.id];
    if (Number.isInteger(p) && p >= -1 && p < PAD_NAMES.length && p !== a.pad) out.pad[a.id] = p;
  });
  return out;
}
const read = () => {
  try {
    return cleanControls(JSON.parse(localStorage.getItem(STORE)));
  } catch {
    return cleanControls(null);
  }
};
export const keyOf = (id, c = state) => c.key[id] ?? ACTION[id].key ?? '';
export const padOf = (id, c = state) => c.pad[id] ?? ACTION[id].pad;
// "Tirar o vaso" é segurando: pode dividir o botão com o cursor, que é no toque
const together = (a, b) => (a === 'smash' && b === 'cursor') || (a === 'cursor' && b === 'smash');

/** Troca a tecla ou o botão de uma ação. Quem já usava fica com o que ela tinha. */
export function rebind(c, kind, id, to) {
  const of = kind === 'key' ? keyOf : padOf;
  const had = of(id, c);
  if (had === to) return c;
  const mine = { ...c[kind], [id]: to };
  // o botão que ela larga continua com o par dela: quem perdeu o lugar fica sem botão
  const free = kind === 'pad' && ACTIONS.some((a) => together(a.id, id) && of(a.id, c) === had) ? -1 : had;
  ACTIONS.forEach((a) => {
    if (a.id !== id && !(kind === 'pad' && together(a.id, id)) && (kind === 'pad' || a.key) && of(a.id, c) === to) mine[a.id] = free;
  });
  return cleanControls({ ...c, [kind]: mine });
}

/* ---------- guardado (o Ctrl+Z do programa enxerga esta chave) ---------- */
let state = read();
let padOn = false; // o último comando veio do controle?
let snap = { state, padOn };
const listeners = new Set();
const notify = () => {
  snap = { state, padOn };
  listeners.forEach((l) => l());
};
const save = (next) => {
  state = next;
  try {
    if (Object.keys(next.key).length || Object.keys(next.pad).length) localStorage.setItem(STORE, JSON.stringify(next));
    else localStorage.removeItem(STORE);
  } catch {
    /* vale até fechar */
  }
  notify();
};
export const setBinding = (kind, id, to) => save(rebind(state, kind, id, to));
export const resetControls = () => save(cleanControls(null));
export const isPadOn = () => padOn;
export const setPadOn = (v) => {
  if (padOn === v) return;
  padOn = v;
  document.documentElement.classList.toggle('pad-on', v);
  notify();
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useControls = () => useSyncExternalStore(subscribe, () => snap);

/* ---------- nomes na tela ---------- */
const KEY_NAMES = { Space: 'Espaço', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Shift', ShiftRight: 'Shift dir.', Backspace: 'Backspace', NumpadDecimal: 'Num .', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', Semicolon: 'Ç ;', Comma: ',', Period: '.', Slash: '/', Quote: '~', BracketLeft: '´', BracketRight: '[', Backslash: ']', IntlBackslash: '\\', IntlRo: '/', Insert: 'Insert', Delete: 'Delete', Home: 'Home', End: 'End', PageUp: 'Page Up', PageDown: 'Page Down' };
export const keyName = (code) => (!code ? '—' : KEY_NAMES[code] || code.replace(/^Key/, '').replace(/^Numpad/, 'Num'));
export const padName = (n) => PAD_NAMES[n] || '—';
/** O que a pessoa aperta para fazer a ação, no aparelho que ela está usando. */
export const nameOf = (id) => (padOn && padOf(id) >= 0 ? padName(padOf(id)) : keyName(keyOf(id)));
const BY_NUM = Object.fromEntries(ACTIONS.filter((a) => /^Numpad/.test(a.key || '')).map((a) => [a.key.slice(6), a.id]));
/** Troca "Num1", "Num 3"... de um texto pelo botão ou tecla de agora. */
export const withKeys = (text) => {
  if (typeof text !== 'string' || (!padOn && !Object.keys(state.key).length)) return text;
  return text.replace(/Num ?([1-8])(?!\d)/g, (all, n) => (BY_NUM[n] && (padOn || state.key[BY_NUM[n]] !== undefined) ? nameOf(BY_NUM[n]) : all));
};

/* ---------- teclas de mentira: o jogo recebe a tecla de fábrica ---------- */
const keyFor = (code) => (code === 'Space' ? ' ' : /^Key/.test(code) ? code[3].toLowerCase() : /^(Digit|Numpad)\d$/.test(code) ? code.slice(-1) : code);
export function sendKey(code, down = true, repeat = false, target = document.activeElement || document.body) {
  const e = new KeyboardEvent(down ? 'keydown' : 'keyup', { key: keyFor(code), code, repeat, bubbles: true, cancelable: true });
  e.orbeCtl = true;
  target.dispatchEvent(e);
}

/* ---------- escolher a tecla nova (Configurações) ---------- */
let grab = null; // recebe o próximo código apertado (null = desistiu)
export const grabKey = (fn) => {
  grab = fn;
  return () => {
    if (grab === fn) grab = null;
  };
};
let padBusy = false; // escolhendo um botão novo: o jogo não ouve o controle
export const isPadBusy = () => padBusy;
export const setPadBusy = (v) => (padBusy = v);

const typing = (el) => el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);
const playing = () => getMode() === 'arvore' && document.querySelector('.pw-wrap') && !document.querySelector('.modal-backdrop, .ui-dialog-backdrop, .pwd-editor, .px-window');
if (typeof window !== 'undefined') {
  const held = new Map(); // tecla apertada -> a de fábrica que o jogo recebeu
  // entra antes de todos os outros atalhos: este arquivo carrega antes de o programa montar
  const eat = (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  window.addEventListener('keydown', (e) => {
    if (e.orbeCtl) return;
    if (grab) {
      eat(e);
      if (e.repeat) return;
      const fn = grab;
      if (e.code === 'Escape') {
        grab = null;
        fn(null);
      } else fn(e.code);
      return;
    }
    if (e.isTrusted) setPadOn(false);
    if (!Object.keys(state.key).length || e.ctrlKey || e.metaKey || e.altKey) return;
    if (typing(e.target) || typing(document.activeElement) || !playing()) return;
    const act = ACTIONS.find((a) => a.key && keyOf(a.id) === e.code);
    if (act && act.key !== e.code) {
      eat(e);
      held.set(e.code, act.key);
      sendKey(act.key, true, e.repeat, e.target);
    } else if (!act && ACTIONS.some((a) => a.key === e.code)) eat(e); // a de fábrica foi trocada: não faz mais nada
  }, true);
  window.addEventListener('keyup', (e) => {
    if (e.orbeCtl || !held.has(e.code)) return;
    const code = held.get(e.code);
    held.delete(e.code);
    eat(e);
    sendKey(code, false, false, e.target);
  }, true);
  window.addEventListener('blur', () => held.clear());
  // mexeu no mouse de verdade: volta a mostrar as teclas e o ponteiro
  window.addEventListener('pointermove', (e) => {
    if (padOn && e.isTrusted && (Math.abs(e.movementX) > 2 || Math.abs(e.movementY) > 2)) setPadOn(false);
  }, true);
  const reload = (e) => {
    const keys = e.detail?.keys || [e.key ?? e.detail?.key];
    if (!keys.includes(STORE)) return;
    state = read();
    notify();
  };
  window.addEventListener('rpg-undo-restore', reload);
  window.addEventListener('storage', reload);
  window.addEventListener('orbe-remote-change', reload);
}
