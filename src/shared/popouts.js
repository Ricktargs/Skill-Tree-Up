// =========================================================
// JANELINHAS SOLTAS NO DESKTOP (app de PC)
// Botão direito no Pomodoro, num timer ou num alarme → "Fixar fora do
// programa": vira uma janelinha do Windows, sempre por cima, que dá para
// arrastar pela área de trabalho e mudar de tamanho.
// O programa continua sendo quem conta o tempo: ele manda o estado para a
// janelinha (usePopoutFeed) e recebe os botões apertados nela.
// =========================================================
import { useEffect, useRef, useSyncExternalStore } from 'react';

const KEY = 'orbe-popouts-v1';
const api = () => (typeof window !== 'undefined' && window.orbeDesktop && window.orbeDesktop.popout) || null;

/** Dá para soltar janelas no desktop? (só no app de PC) */
export const canPopout = () => Boolean(api());

const readList = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
};
let popped = canPopout() ? readList() : [];
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(popped));
  } catch {
    /* só não lembra */
  }
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const snapshot = () => popped;

/** Lista das que estão soltas no desktop */
export const usePoppedList = () => useSyncExternalStore(subscribe, snapshot);

/** Esta janela está solta no desktop? */
export const usePopped = (id) => useSyncExternalStore(subscribe, snapshot).includes(id);

/** Solta no desktop. size: { width, height } da janela no programa */
export function popOut(id, size) {
  const a = api();
  if (!a) return;
  if (!popped.includes(id)) {
    popped = [...popped, id];
    save();
    emit();
  }
  a.open(id, size ? { width: Math.round(size.width), height: Math.round(size.height) } : {});
}

/** Volta para dentro do programa */
export function popIn(id, { alreadyClosed = false } = {}) {
  if (popped.includes(id)) {
    popped = popped.filter((x) => x !== id);
    save();
    emit();
  }
  const a = api();
  if (a && !alreadyClosed) a.close(id);
}

// ---------- Estado e botões de cada janelinha ----------
const feeds = new Map(); // id -> { data, onAction }
const lastSent = new Map(); // id -> JSON enviado

const send = (id) => {
  const a = api();
  const f = feeds.get(id);
  if (!a || !f || !popped.includes(id)) return;
  const json = JSON.stringify(f.data);
  a.send(id, f.data);
  lastSent.set(id, json);
};

if (api()) {
  const a = api();
  a.onAction((id, action) => {
    if (action === 'back') {
      popIn(id);
      return;
    }
    const f = feeds.get(id);
    if (f && f.onAction) f.onAction(action);
  });
  a.onClosed((id) => popIn(id, { alreadyClosed: true }));
  // janelinha acabou de abrir (ou recarregou): manda o estado na hora
  a.onReady((id) => send(id));
  // programa abriu de novo: as janelinhas que estavam soltas voltam
  setTimeout(() => {
    popped.forEach((id) => a.open(id, { quiet: true }));
    // janelinha de algo que não existe mais (timer/alarme apagado): fecha
    setTimeout(() => popped.filter((id) => !feeds.has(id)).forEach((id) => popIn(id)), 6000);
  }, 1500);
  // de tempos em tempos manda de novo (se a janelinha recarregou)
  setInterval(() => popped.forEach((id) => feeds.has(id) && send(id)), 5000);
}

/** Liga um timer/alarme à sua janelinha. data: o que mostrar; onAction(action) */
export function usePopoutFeed(id, active, data, onAction) {
  const actionRef = useRef(onAction);
  actionRef.current = onAction;
  const json = JSON.stringify(data);
  useEffect(() => {
    if (!active || !api()) return undefined;
    feeds.set(id, { data: JSON.parse(json), onAction: (a) => actionRef.current && actionRef.current(a) });
    if (lastSent.get(id) !== json) send(id);
    return undefined;
  }, [id, active, json]);
  useEffect(() => {
    if (!active) return undefined;
    return () => {
      feeds.delete(id);
      lastSent.delete(id);
    };
  }, [id, active]);
}

/** Cores do tema atual (a janelinha fica com a mesma cara) */
export const themeColors = () => {
  try {
    const cs = getComputedStyle(document.documentElement);
    const v = (n, d) => (cs.getPropertyValue(n) || '').trim() || d;
    return { bg: v('--theme-modal-bg', '#121927'), accent: v('--theme-accent', '#38bdf8'), border: v('--theme-border', '#334155') };
  } catch {
    return { bg: '#121927', accent: '#38bdf8', border: '#334155' };
  }
};
