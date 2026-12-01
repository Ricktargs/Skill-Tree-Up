// =========================================================
// PLANILHAS (P) — aberta ou fechada, em qualquer modo
// =========================================================
import { useSyncExternalStore } from 'react';

let open = false;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export const setPlanilhaOpen = (value) => {
  const next = typeof value === 'function' ? value(open) : Boolean(value);
  if (next === open) return;
  open = next;
  emit();
};
export const togglePlanilha = () => setPlanilhaOpen((v) => !v);
export const isPlanilhaOpen = () => open;
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const usePlanilhaOpen = () => useSyncExternalStore(subscribe, isPlanilhaOpen);
