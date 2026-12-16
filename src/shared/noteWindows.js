// =========================================================
// JANELAS EXTRAS DE NOTA (Shift + clique numa nota)
// Abre a nota numa janela a mais, sem fechar a nota/página que já está
// aberta. Dá para abrir várias; cada uma arrasta pelo topo e muda de
// tamanho pelo canto.
// =========================================================
import { useSyncExternalStore } from 'react';
import { raiseWindow } from './windowManager.js';

let wins = []; // [{ key, id, left, top, width, height }]
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const snapshot = () => wins;
export const useNoteWindows = () => useSyncExternalStore(subscribe, snapshot);
/** As janelas abertas agora (fora do React) */
export const noteWindowsList = () => wins;

let seq = 0;
/** Abre a nota numa janela extra (se já estiver aberta numa, traz ela para frente) */
export function openNoteWindow(id, at = null) {
  if (!id) return;
  const found = wins.find((w) => w.id === id);
  if (found) {
    raiseWindow(`.nw-win[data-key="${found.key}"]`);
    return;
  }
  const n = wins.length;
  const W = window.innerWidth;
  const H = window.innerHeight;
  const width = Math.min(560, W - 40);
  const height = Math.min(640, H - 60);
  seq += 1;
  wins = [
    ...wins,
    {
      key: `nw${seq}`,
      id,
      width,
      height,
      // solta pela aba arrastada: a janela nasce onde o mouse soltou
      left: at ? Math.max(10, Math.min(W - width - 10, at.x - 60)) : Math.max(10, Math.min(W - width - 10, W - width - 40 - n * 28)),
      top: at ? Math.max(10, Math.min(H - height - 10, at.y - 18)) : Math.max(10, Math.min(H - height - 10, 40 + n * 28))
    }
  ];
  emit();
  raiseWindow(`.nw-win[data-key="nw${seq}"]`);
}
export function closeNoteWindow(key) {
  wins = wins.filter((w) => w.key !== key);
  emit();
}
export function updateNoteWindow(key, patch) {
  wins = wins.map((w) => (w.key === key ? { ...w, ...patch } : w));
  emit();
}

/** Shift + clique abre numa janela extra; clique normal faz o de sempre */
export const isNewWindowClick = (e) => Boolean(e && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey);
