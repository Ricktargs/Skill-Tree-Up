// =========================================================
// 🪟 JANELAS SOLTAS NO DESKTOP (app de PC): Notas, Kanban, Quadro Digital,
// Organizador, Tarefas, Flashcards e notas abertas com Shift
// Arrastar a barra de cima do editor de notas ou do Kanban para FORA do
// programa (ou o botão "Soltar no desktop") abre a mesma janela numa janela
// própria do Windows — o mesmo editor, o mesmo Kanban, funcionando igual.
//   • #dock=notes / #dock=kanban: é a janela solta (main.jsx abre só ela)
//   • a janela principal manda as cores do tema (canal "orbe-dock")
//   • os dados vêm do mesmo lugar (lsdb) e as duas janelas se avisam
//   • Kanban solto: abrir uma nota vai para as Notas (soltas ou de dentro)
//   • fechar a janela solta pelo ✕ dela: volta para dentro do programa
// =========================================================
import { useSyncExternalStore } from 'react';
import { onActiveProfileChange } from './activeProfile.js';

const KINDS = ['notes', 'kanban', 'quadro', 'organizador', 'tasks', 'flash', 'rotinas'];
// janela de uma nota só (Shift + clique): note-<id da nota>
const validKind = (k) => KINDS.includes(k) || /^note-[A-Za-z0-9_-]{1,80}$/.test(String(k || ''));
const baseOf = (k) => (String(k).startsWith('note-') ? 'note' : k);
/** Nesta janela: qual janela solta ela é (null = janela principal) */
export const DOCK_KIND = (() => {
  if (typeof location === 'undefined') return null;
  const m = /^#dock=(notes|kanban|quadro|organizador|tasks|flash|rotinas|note-[A-Za-z0-9_-]+)/.exec(location.hash || '');
  return m ? m[1] : null;
})();

const desk = () => (typeof window !== 'undefined' && window.orbeDesktop && window.orbeDesktop.dock) || null;
const testMode = () => {
  try {
    return localStorage.getItem('orbe-dock-test') === '1'; // teste no navegador (window.open)
  } catch {
    return false;
  }
};
/** Dá para soltar no desktop? (app de PC) */
export const canDock = () => !DOCK_KIND && (Boolean(desk()) || testMode());

const chan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('orbe-dock') : null;
const post = (m) => chan && chan.postMessage(m);

/* ---------- janela principal: quais estão soltas ---------- */
let docked = [];
const subs = new Set();
const emit = () => subs.forEach((f) => f());
const setDocked = (kind, on) => {
  const has = docked.includes(kind);
  if (on === has) return;
  docked = on ? [...docked, kind] : docked.filter((k) => k !== kind);
  emit();
};
export const isDocked = (kind) => docked.includes(kind);
export const useDocked = (kind) => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => docked.includes(kind));

// o que fazer ao soltar (fechar a de dentro) e ao voltar (abrir a de dentro) — ModeRoot registra
const backHandlers = {};
const outHandlers = {};
export const onDock = (kind, { out, back }) => {
  outHandlers[kind] = out;
  backHandlers[kind] = back;
};
const browserWins = {};

/** Solta a janela no desktop. at: { x, y, width, height } em pixels da tela */
export function dockOut(kind, at = {}) {
  if (!validKind(kind) || !canDock()) return;
  const out = outHandlers[baseOf(kind)];
  if (out) out(kind.startsWith('note-') ? kind.slice(5) : undefined);
  setDocked(kind, true);
  const opts = {};
  ['x', 'y', 'width', 'height'].forEach((k) => Number.isFinite(at[k]) && (opts[k] = Math.round(at[k])));
  const d = desk();
  if (d) d.open(kind, opts);
  else browserWins[kind] = window.open(`${location.pathname}${location.search}#dock=${kind}`, `orbe-dock-${kind}`, `popup,width=${opts.width || 900},height=${opts.height || 700}`);
  setTimeout(sendTheme, 300);
}
/** Traz a janela solta para frente */
export function focusDock(kind) {
  const d = desk();
  if (d) d.open(kind, {});
  else if (browserWins[kind] && !browserWins[kind].closed) browserWins[kind].focus();
  post({ t: 'focus', kind });
}
// a janela solta foi fechada (pelo ✕ do Windows ou voltou para dentro)
function closedOutside(kind, back) {
  if (!isDocked(kind)) return;
  setDocked(kind, false);
  const h = backHandlers[baseOf(kind)];
  if (back && h) h(kind.startsWith('note-') ? kind.slice(5) : undefined);
}

/* ---------- cores do tema: a principal manda, a solta aplica ---------- */
const THEME_ATTRS = ['class', 'style', 'data-ui-theme', 'data-ui-style', 'data-ui-dark', 'data-ui-light', 'data-ui-brutal', 'data-ui-trio', 'data-nq-theme', 'data-nq-follow'];
function themeSnapshot() {
  const html = document.documentElement;
  const out = {};
  THEME_ATTRS.forEach((a) => (out[a] = html.getAttribute(a)));
  const screen = document.querySelector('.app-screen');
  out.screenStyle = screen ? screen.getAttribute('style') : '';
  return out;
}
function sendTheme() {
  if (DOCK_KIND || !docked.length) return;
  post({ t: 'theme', theme: themeSnapshot() });
}
function applyTheme(th) {
  if (!th) return;
  const html = document.documentElement;
  THEME_ATTRS.forEach((a) => {
    if (a === 'class') return;
    if (th[a] === null || th[a] === undefined) html.removeAttribute(a);
    else html.setAttribute(a, th[a]);
  });
  // classes do tema, mais a nossa
  html.className = `${th.class || ''} orbe-dock orbe-dock-${DOCK_KIND}`.replace(/\b(mh-mobile|mh-hub-open)\b/g, '').trim();
  // as cores que a tela principal põe na .app-screen (--theme-accent…) vão para o <body> daqui
  const vars = String(th.screenStyle || '')
    .split(';')
    .map((x) => x.trim())
    .filter((x) => x.startsWith('--'))
    .join(';');
  document.body.setAttribute('style', vars);
}

/* ---------- mensagens ---------- */
if (chan) {
  chan.onmessage = (e) => {
    const m = e.data || {};
    if (DOCK_KIND) {
      // janela solta
      if (m.t === 'theme') applyTheme(m.theme);
      else if (m.t === 'focus' && m.kind === DOCK_KIND) window.focus();
      else if (m.t === 'appdata' && dockHandlers.appdata) dockHandlers.appdata(m.data);
      else if (m.t === 'run' && m.kind === DOCK_KIND && dockHandlers[m.name]) {
        dockHandlers[m.name](...(Array.isArray(m.args) ? m.args : []));
        window.focus();
      }
      else if (m.t === 'open-note' && DOCK_KIND === 'notes' && dockHandlers.openNote) {
        dockHandlers.openNote(m.id);
        window.focus();
      } else if (m.t === 'reload') location.reload();
      return;
    }
    // janela principal
    if (m.t === 'hello' && validKind(m.kind)) {
      setDocked(m.kind, true);
      sendTheme();
      if (lastAppData) post({ t: 'appdata', data: lastAppData });
    } else if (m.t === 'back' && validKind(m.kind)) closedOutside(m.kind, true);
    else if (m.t === 'gone' && validKind(m.kind)) closedOutside(m.kind, false);
    else if (m.t === 'call' && callHandlers[m.name]) {
      // XP, diamantes… de uma janela solta (Tarefas, Flashcards): quem aplica é a principal
      try {
        callHandlers[m.name](...(Array.isArray(m.args) ? m.args : []));
      } catch {
        /* segue */
      }
    } else if (m.t === 'open-note' && !isDocked('notes') && dockHandlers.openNote) {
      dockHandlers.openNote(m.id);
      const d = desk();
      if (d && d.focusMain) d.focusMain();
      else window.focus();
    }
  };
}

// ponte janela solta → principal: recompensas e afins (App registra o que cada uma faz)
const callHandlers = {};
export const registerDockCall = (name, fn) => {
  callHandlers[name] = fn;
};
// dados do App (missões, tarefas, habilidades, decks) para as janelas soltas (Organizador…)
let lastAppData = null;
export const shareAppData = (data) => {
  if (DOCK_KIND) return;
  lastAppData = data;
  if (docked.length) post({ t: 'appdata', data });
};

/** Na janela solta: pede para a principal fazer (ex.: dar o XP de uma tarefa) */
export const dockCall = (name, ...args) => post({ t: 'call', name, args });

// handlers desta janela (notesPanel.js registra o "abrir nota")
const dockHandlers = {};
export const setDockHandler = (name, fn) => {
  dockHandlers[name] = fn;
};

/** Janela principal: pede para a janela solta fazer algo (ex.: Organizador abrir numa aba) */
export const sendToDock = (kind, name, ...args) => {
  post({ t: 'run', kind, name, args });
  focusDock(kind);
};

/** Kanban solto: abrir uma nota manda para as Notas (soltas ou de dentro) */
export const routeOpenNote = (id) => {
  // (qualquer janela solta que não seja as próprias Notas: Kanban, Quadro, Organizador…)
  if (!DOCK_KIND || DOCK_KIND === 'notes') return false;
  post({ t: 'open-note', id });
  return true;
};
/** Janela principal com as Notas soltas: a nota abre lá */
export const openNoteInDock = (id) => {
  if (DOCK_KIND || !isDocked('notes')) return false;
  post({ t: 'open-note', id });
  focusDock('notes');
  return true;
};

/** Janela solta: voltar para dentro do programa */
export function dockBack() {
  if (!DOCK_KIND) return;
  post({ t: 'back', kind: DOCK_KIND });
  const d = desk();
  if (d) d.close(DOCK_KIND);
  else window.close();
}

/* ---------- início ---------- */
let started = false;
export function startDockWatch() {
  if (started || typeof window === 'undefined') return;
  started = true;
  if (DOCK_KIND) {
    post({ t: 'hello', kind: DOCK_KIND });
    // fechou a janela solta pelo ✕ do Windows: a de dentro fica fechada
    window.addEventListener('beforeunload', () => post({ t: 'gone', kind: DOCK_KIND }));
    return;
  }
  // principal: o Electron avisa quando a janela solta é fechada
  const d = desk();
  if (d && d.onClosed) d.onClosed((kind) => closedOutside(kind, false));
  // tema mudou (atributos do <html> ou cores da tela): manda de novo
  let t = 0;
  const later = () => {
    clearTimeout(t);
    t = setTimeout(sendTheme, 120);
  };
  new MutationObserver(later).observe(document.documentElement, { attributes: true, attributeFilter: THEME_ATTRS });
  const watchScreen = () => {
    const s = document.querySelector('.app-screen');
    if (s) new MutationObserver(later).observe(s, { attributes: true, attributeFilter: ['style'] });
    else setTimeout(watchScreen, 500);
  };
  watchScreen();
  // trocou de perfil: as janelas soltas recarregam com os dados do novo perfil
  onActiveProfileChange(() => post({ t: 'reload' }));
}

/** Traz a janela principal para frente (app de PC) */
export const focusMainWindow = () => {
  const d = desk();
  if (d && d.focusMain) d.focusMain();
  else window.focus();
};
