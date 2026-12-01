// =========================================================
// KANBAN (K) — aberto ou fechado (só no modo Neurônios)
// =========================================================
import { useSyncExternalStore } from 'react';

let open = false;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export const setKanbanOpen = (value) => {
  const next = typeof value === 'function' ? value(open) : Boolean(value);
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
