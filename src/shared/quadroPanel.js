// =========================================================
// QUADRO DIGITAL (Q) — aberto ou fechado + teclado só dele
// Com o quadro aberto, as teclas (V, P, R, T, Delete, Ctrl+Z…) são do quadro:
// os atalhos do resto do programa (R abre o Pomodoro, Ctrl+Z geral…) ficam
// de fora. O "porteiro" é instalado antes de tudo no boot.jsx.
// =========================================================
import { useSyncExternalStore } from 'react';
import { DOCK_KIND, focusDock, isDocked } from './dockWindows.js';

let open = false;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export const setQuadroOpen = (value) => {
  const next = typeof value === 'function' ? value(open) : Boolean(value);
  // 🪟 o Quadro está solto no desktop: abrir = trazer a janela solta para frente
  if (next && !DOCK_KIND && isDocked('quadro')) {
    focusDock('quadro');
    return;
  }
  if (next === open) return;
  open = next;
  emit();
};
export const toggleQuadro = () => setQuadroOpen((v) => !v);
export const isQuadroOpen = () => open;
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useQuadroOpen = () => useSyncExternalStore(subscribe, isQuadroOpen);

let boardKeys = null;
/** O quadro registra aqui quem cuida do teclado */
export const setQuadroKeyHandler = (fn) => {
  boardKeys = fn;
};

let gate = false;
export function installQuadroKeyGate() {
  if (gate || typeof window === 'undefined') return;
  gate = true;
  window.addEventListener(
    'keydown',
    (e) => {
      if (!open || !boardKeys) return;
      // diálogo (confirmar, avisos) aberto por cima: o teclado é dele
      if (document.querySelector('.ui-dialog-backdrop')) return;
      // Alt+1/2/3 (trocar de modo) continua valendo
      if (e.altKey && !e.ctrlKey && /^[1-3]$/.test(e.key)) return;
      // digitando dentro do Kanban do quadro: a tecla segue normal
      if (e.target && e.target.closest && e.target.closest('.qd-embed, .qd-kb-layer')) return;
      // editor de imagem (cortar) aberto: o teclado é dele
      if (document.querySelector('.is-backdrop, .ch-backdrop')) return; // editor de imagem ou de gráfico aberto: o teclado é dele
      // tecla numa janela de fora do quadro (nota aberta por cima, Kanban, Planilha…): segue normal
      const t = e.target;
      if (t && t !== document.body && t !== document.documentElement && t.closest && !t.closest('.qd-root')) return;
      // Esc com outra janela por cima do quadro: fecha a de cima, não o quadro
      if (e.key === 'Escape') {
        const q = document.querySelector('.qd-root:not(.qd-ref)');
        const zq = q ? parseInt(getComputedStyle(q).zIndex, 10) || 0 : 0;
        const above = [...document.querySelectorAll('.np-panel, .nw-win, .pl-root, .kb-root, .modal-backdrop')].some((w) => (parseInt(getComputedStyle(w).zIndex, 10) || 0) > zq);
        if (above) return;
      }
      if (boardKeys(e) === false) return;
      e.stopImmediatePropagation();
    },
    true
  );
}
