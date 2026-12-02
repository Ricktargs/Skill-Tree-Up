// =========================================================
// VIDEOGAME (🎮) — aberto ou fechado, em qualquer modo.
// Com ele aberto, o teclado é só dele (setas, espaço…), para os jogos
// não abrirem atalhos do programa por trás.
// =========================================================
import { useSyncExternalStore } from 'react';

let open = false;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export const setVideogameOpen = (value) => {
  const next = typeof value === 'function' ? value(open) : Boolean(value);
  if (next === open) return;
  open = next;
  emit();
};
export const toggleVideogame = () => setVideogameOpen((v) => !v);
export const isVideogameOpen = () => open;
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useVideogameOpen = () => useSyncExternalStore(subscribe, isVideogameOpen);

let gameKeys = null;
/** O jogo aberto registra aqui quem cuida do teclado (devolve true quando usou a tecla) */
export const setVideogameKeyHandler = (fn) => {
  gameKeys = fn;
};

let gate = false;
export function installVideogameKeyGate() {
  if (gate || typeof window === 'undefined') return;
  gate = true;
  window.addEventListener(
    'keydown',
    (e) => {
      if (!open) return;
      // diálogo (confirmar, avisos) aberto por cima: o teclado é dele
      if (document.querySelector('.ui-dialog-backdrop')) return;
      // Alt+1/2/3 (trocar de modo) continua valendo
      if (e.altKey && !e.ctrlKey && /^[1-3]$/.test(e.key)) return;
      const used = gameKeys ? gameKeys(e) : false;
      // Esc que o jogo não usou (está no menu): fecha o Videogame
      if (!used && e.key === 'Escape') {
        e.preventDefault();
        setVideogameOpen(false);
      }
      e.stopImmediatePropagation();
    },
    true
  );
}
