// =========================================================
// ORGANIZADOR (P) — aberto ou fechado, em qualquer modo
// =========================================================
import { useSyncExternalStore } from 'react';
import { MOBILE_MQ } from './useFloatingWindow.js';
import { DOCK_KIND, focusDock, isDocked, sendToDock, setDockHandler } from './dockWindows.js';
// 🪟 Organizador solto no desktop (só na janela principal)
const docked = () => !DOCK_KIND && isDocked('organizador');

let open = false;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export const setOrganizadorOpen = (value) => {
  const next = typeof value === 'function' ? value(open) : Boolean(value);
  // solto: abrir = trazer a janela solta para frente
  if (next && docked()) {
    focusDock('organizador');
    return;
  }
  if (next === open) return;
  open = next;
  emit();
};
// tecla O: o Organizador é a Semana e o Mês (Hábitos, Dinheiro… abrem pelos botões deles).
// No celular e no tablet as abas ficam juntas: abre onde parou.
export const toggleOrganizador = () => {
  if (docked() || window.matchMedia(MOBILE_MQ).matches) return setOrganizadorOpen((v) => !v);
  let cur = 'week';
  let cal = 'week';
  try {
    cur = localStorage.getItem('og-tab') || 'week';
    cal = localStorage.getItem('og-cal-tab') === 'month' ? 'month' : 'week';
  } catch {
    /* sem armazenamento */
  }
  if (cur === 'week' || cur === 'month') return setOrganizadorOpen((v) => !v);
  return openOrganizadorAt(cal);
};
export const isOrganizadorOpen = () => open;
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useOrganizadorOpen = () => useSyncExternalStore(subscribe, isOrganizadorOpen);

/** Abre o Organizador já na aba 📝 Hábitos (botão/tecla H). Aberto nos Hábitos: fecha. */
export const toggleHabits = () => {
  if (docked()) return sendToDock('organizador', 'openAt', 'routine');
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
  // solto: a aba (e o dia) vão para a janela solta
  if (docked()) return sendToDock('organizador', 'openAt', tab, day);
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

// pedido da janela principal (Organizador solto): abre aqui na aba/dia
// (sem o "fecha se já estiver nessa aba": a janela solta fecharia e voltaria para o programa)
setDockHandler('openAt', (tab, day) => {
  try {
    localStorage.setItem('og-tab', tab);
  } catch {
    /* sem armazenamento */
  }
  window.dispatchEvent(new CustomEvent('og-set-tab', { detail: { tab } }));
  if (day) {
    if (open) window.dispatchEvent(new CustomEvent('og-set-day', { detail: { day } }));
    else pendingDay = day;
  }
  setOrganizadorOpen(true);
});
