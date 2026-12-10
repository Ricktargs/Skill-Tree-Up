// =========================================================
// ORGANIZADOR (P) — aberto ou fechado, em qualquer modo
// =========================================================
import { useSyncExternalStore } from 'react';

let open = false;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export const setOrganizadorOpen = (value) => {
  const next = typeof value === 'function' ? value(open) : Boolean(value);
  if (next === open) return;
  open = next;
  emit();
};
export const toggleOrganizador = () => setOrganizadorOpen((v) => !v);
export const isOrganizadorOpen = () => open;
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useOrganizadorOpen = () => useSyncExternalStore(subscribe, isOrganizadorOpen);

/** Abre o Organizador já na aba 📝 Hábitos (botão/tecla H). Aberto nos Hábitos: fecha. */
export const toggleHabits = () => {
  let cur = '';
  try {
    cur = localStorage.getItem('og-tab') || '';
  } catch {
    /* sem armazenamento */
  }
  if (open && cur === 'routine') return setOrganizadorOpen(false);
  try {
    localStorage.setItem('og-tab', 'routine');
  } catch {
    /* sem armazenamento */
  }
  window.dispatchEvent(new CustomEvent('og-set-tab', { detail: { tab: 'routine' } }));
  setOrganizadorOpen(true);
};
