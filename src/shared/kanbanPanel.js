// =========================================================
// KANBAN (K) — aberto ou fechado (só no modo Neurônios)
// =========================================================
import { useSyncExternalStore } from 'react';
import { DOCK_KIND, focusDock, isDocked } from './dockWindows.js';

let open = false;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export const setKanbanOpen = (value) => {
  const next = typeof value === 'function' ? value(open) : Boolean(value);
  // 🪟 o Kanban está solto no desktop: abrir = trazer a janela solta para frente
  if (next && !DOCK_KIND && isDocked('kanban')) {
    focusDock('kanban');
    return;
  }
  if (next === open) return;
  open = next;
  emit();
};
export const toggleKanban = () => setKanbanOpen((v) => !v);
export const isKanbanOpen = () => open;

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useKanbanOpen = () => useSyncExternalStore(subscribe, isKanbanOpen);
