// =========================================================
// EDITOR DE NOTAS (✏️) — aberto ou fechado, em qualquer modo
// =========================================================
import { useSyncExternalStore } from 'react';
import { raiseWindow } from './windowManager.js';
import { DOCK_KIND, dockCall, focusDock, isDocked, openNoteInDock, routeOpenNote, setDockHandler } from './dockWindows.js';

let open = false;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export const setNotesPanelOpen = (value) => {
  const next = typeof value === 'function' ? value(open) : Boolean(value);
  // 🪟 as Notas estão soltas no desktop: abrir = trazer a janela solta para frente
  if (next && !DOCK_KIND && isDocked('notes')) {
    focusDock('notes');
    return;
  }
  // numa janela solta sem as Notas (Quadro, Kanban…): quem abre é a janela principal
  if (next && DOCK_KIND && DOCK_KIND !== 'notes') {
    dockCall('openNotes');
    return;
  }
  if (next === open) return;
  open = next;
  emit();
};
// Abre o editor de notas já mostrando uma nota (ex.: escolhida na busca dos Neurônios)
export const openNoteInPanel = (id) => {
  // 🪟 Kanban solto → a nota abre nas Notas (soltas ou de dentro do programa)
  if (routeOpenNote(id)) return;
  // 🪟 Notas soltas → a nota abre lá
  if (openNoteInDock(id)) return;
  openHere(id);
};
function openHere(id) {
  try {
    localStorage.setItem('nr-notes-active', JSON.stringify(id));
  } catch {
    /* só não lembra */
  }
  setNotesPanelOpen(true);
  window.dispatchEvent(new CustomEvent('np-open-note', { detail: { id } }));
  // abriu uma nota (pelo Kanban, busca…): a janela das notas vem para a frente
  raiseWindow('.np-panel');
}
// pedido de outra janela (Kanban solto): abre aqui
setDockHandler('openNote', openHere);
export const toggleNotesPanel = () => setNotesPanelOpen((v) => !v);
export const isNotesPanelOpen = () => open;

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useNotesPanelOpen = () => useSyncExternalStore(subscribe, isNotesPanelOpen);
