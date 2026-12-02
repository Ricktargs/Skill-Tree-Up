// =========================================================
// 🏆 CONQUISTAS e 📈 ESTATÍSTICAS — qual janela está aberta (ou nenhuma)
// =========================================================
import { useSyncExternalStore } from 'react';

let open = null; // null | 'conquistas' | 'estatisticas'
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export const setProgressPanel = (kind) => {
  const next = typeof kind === 'function' ? kind(open) : kind || null;
  if (next === open) return;
  open = next;
  emit();
};
export const toggleProgressPanel = (kind) => setProgressPanel((cur) => (cur === kind ? null : kind));
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useProgressPanel = () => useSyncExternalStore(subscribe, () => open);
