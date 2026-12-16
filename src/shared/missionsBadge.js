// =========================================================
// 🔔 Contador vermelho do botão Missões (tela inicial): ligado ou silenciado
// O sino na janela de Missões liga/desliga. Fica guardado e entra no Ctrl+Z/Y.
// =========================================================
import { useSyncExternalStore } from 'react';

const KEY = 'orbe-missions-badge-muted';
const subs = new Set();
const read = () => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};
export const setMissionsBadgeMuted = (v) => {
  try {
    localStorage.setItem(KEY, v ? '1' : '0');
  } catch {
    /* só não lembra */
  }
  subs.forEach((f) => f());
};
export const useMissionsBadgeMuted = () =>
  useSyncExternalStore((f) => {
    subs.add(f);
    const onUndo = (e) => ((e.detail && e.detail.keys) || []).includes(KEY) && f();
    window.addEventListener('rpg-undo-restore', onUndo);
    return () => {
      subs.delete(f);
      window.removeEventListener('rpg-undo-restore', onUndo);
    };
  }, read);

// ícones de traço (o mesmo desenho do sino das Notificações)
export const LINE_ICONS = {
  bell: 'M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0',
  bellOff: 'M8.7 3A6 6 0 0 1 18 8c0 2.6.4 4.5 1 5.9M17 17H3s3-2 3-9c0-.7.1-1.4.4-2M10.3 21a1.94 1.94 0 0 0 3.4 0M2 2l20 20',
  history: 'M3 12a9 9 0 1 0 2.6-6.4M3 4v5h5M12 7v5l3.2 2',
  pencil: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4'
};
