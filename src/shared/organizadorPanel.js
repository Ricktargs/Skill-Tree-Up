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

// Dia pedido de fora (calendário do canto): o Organizador lê ao abrir
// (takePendingDay) ou recebe pelo evento og-set-day se já estiver aberto.
let pendingDay = null;
export const takePendingDay = () => {
  const d = pendingDay;
  pendingDay = null;
  return d;
};

/** Abre o Organizador na aba pedida (e no dia, se vier). Já aberto na mesma aba e sem dia: fecha. */
export const openOrganizadorAt = (tab, day = null) => {
  let cur = '';
  try {
    cur = localStorage.getItem('og-tab') || '';
  } catch {
    /* sem armazenamento */
  }
  if (open && cur === tab && !day) return setOrganizadorOpen(false);
  try {
    localStorage.setItem('og-tab', tab);
  } catch {
    /* sem armazenamento */
  }
  window.dispatchEvent(new CustomEvent('og-set-tab', { detail: { tab } }));
  if (day) {
    pendingDay = day;
    if (open) window.dispatchEvent(new CustomEvent('og-set-day', { detail: { day: takePendingDay() } }));
  }
  setOrganizadorOpen(true);
};
