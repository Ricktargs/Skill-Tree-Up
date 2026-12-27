// =========================================================
// REFERÊNCIAS (botão R do Quadro Digital)
// Quadrinhos soltos por cima de TODO o programa (mesmo com o Quadro
// fechado). Cada um tem o SEU conteúdo — você escolhe o que entra:
// imagens do PC (soltar, Ctrl+V, botão 🖼) ou cópias de partes do Quadro
// (R ou botão direito → "Mandar para a referência").
// Ficam salvos por perfil.
// =========================================================
import { useSyncExternalStore } from 'react';
import { createSaver, flushOnLeave } from './useSaveLater.js';

const KEY = 'orbe-quadro-refs-v1';
const pidNow = () => {
  try {
    return localStorage.getItem('rpg_active_profile_id') || 'default';
  } catch {
    return 'default';
  }
};
const readAll = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
};
let all = readAll();
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const saver = createSaver(250);
const save = () =>
  saver.later(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch {
      /* sem espaço */
    }
  });
flushOnLeave(saver.now);
// o Quadro solto (outra janela) mexeu nas referências: pega as dele, para não gravar por cima
if (typeof window !== 'undefined') {
  window.addEventListener('orbe-remote-change', (e) => {
    if (!e.detail || e.detail.key !== KEY || saver.isWaiting()) return;
    all = readAll();
    emit();
  });
}
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const EMPTY = [];
const snapshot = () => all[pidNow()] || EMPTY;
export const useQuadroRefs = () => useSyncExternalStore(subscribe, snapshot);
export const getQuadroRefs = () => all[pidNow()] || EMPTY;

const setList = (fn) => {
  const pid = pidNow();
  all = { ...all, [pid]: fn(all[pid] || []) };
  save();
  emit();
};

export const newRefItemId = () => `ri${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// copia itens do Quadro (com ids novos): a referência fica com a cópia dela
export const copyItems = (items) => items.map((it) => ({ ...JSON.parse(JSON.stringify(it)), id: newRefItemId() }));

/** Cria uma referência nova (vazia ou com estes itens). Devolve o id. */
export function addQuadroRef(items = [], size = {}) {
  const n = getQuadroRefs().length;
  const w = Math.round(size.width || 320);
  const h = Math.round(size.height || 240);
  const id = `rf${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  setList((l) => [
    ...l,
    {
      id,
      items: copyItems(items),
      x: Math.max(8, window.innerWidth - w - 24 - n * 26),
      y: Math.max(8, 90 + n * 26),
      w,
      h,
      view: null // null = encaixa tudo na primeira vez
    }
  ]);
  return id;
}
/** Põe cópias de itens numa referência que já existe */
export function sendToQuadroRef(refId, items) {
  setList((l) =>
    l.map((r) => {
      if (r.id !== refId) return r;
      // ao lado do que já tem
      let maxX = 0;
      (r.items || []).forEach((it) => {
        const right = it.type === 'pen' ? Math.max(...it.points.map((p) => p[0])) : it.type === 'arrow' ? Math.max(it.x1, it.x2) : (it.x || 0) + (it.w || 0);
        maxX = Math.max(maxX, right);
      });
      let minX = Infinity;
      items.forEach((it) => {
        const left = it.type === 'pen' ? Math.min(...it.points.map((p) => p[0])) : it.type === 'arrow' ? Math.min(it.x1, it.x2) : it.x || 0;
        minX = Math.min(minX, left);
      });
      const dx = (r.items || []).length ? maxX + 40 - minX : 0;
      const moved = copyItems(items).map((it) => {
        if (it.type === 'pen') return { ...it, points: it.points.map(([x, y, p]) => [x + dx, y, p]) };
        if (it.type === 'arrow') return { ...it, x1: it.x1 + dx, x2: it.x2 + dx };
        return { ...it, x: (it.x || 0) + dx };
      });
      return { ...r, items: [...(r.items || []), ...moved], view: null };
    })
  );
}
export const updateQuadroRef = (id, patch) => setList((l) => l.map((r) => (r.id === id ? { ...r, ...(typeof patch === 'function' ? patch(r) : patch) } : r)));
// "–": esconde até clicar em R de novo. Devolve quantas voltaram.
export const showHiddenQuadroRefs = () => {
  const n = getQuadroRefs().filter((r) => r.hidden).length;
  if (n) setList((l) => l.map((r) => (r.hidden ? { ...r, hidden: false } : r)));
  return n;
};
export const removeQuadroRef = (id) => setList((l) => l.filter((r) => r.id !== id));
