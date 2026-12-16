// =========================================================
// JANELA SOLTA (PC): arrastar pela barra de cima e mudar o tamanho
// pelos cantos (inferior direito e superior direito).
// Posição e tamanho ficam salvos; duplo clique na barra volta ao lugar.
// No celular/tablet (disabled) não faz nada.
// =========================================================
import { useEffect, useRef, useState } from 'react';
import { DOCK_KIND, canDock, dockOut } from './dockWindows.js';

export const MOBILE_MQ =
  '(max-width: 760px), (max-height: 520px) and (orientation: landscape), (pointer: coarse) and (min-width: 761px) and (max-width: 1400px) and (min-height: 521px)';

const read = (key) => {
  try {
    const w = JSON.parse(localStorage.getItem(key));
    return w && typeof w.width === 'number' ? w : null;
  } catch {
    return null;
  }
};

export function useIsMobile() {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(MOBILE_MQ).matches);
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_MQ);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return m;
}

export function useFloatingWindow(storageKey, { disabled = false, minW = 380, minH = 320, onDropOutside = null } = {}) {
  const [win, setWin] = useState(() => read(storageKey));
  useEffect(() => {
    try {
      if (win) localStorage.setItem(storageKey, JSON.stringify(win));
      else localStorage.removeItem(storageKey);
    } catch {
      /* sem armazenamento */
    }
  }, [storageKey, win]);

  const clamp = (w) => {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const width = Math.max(minW, Math.min(w.width, W));
    const height = Math.max(minH, Math.min(w.height, H));
    return { width, height, left: Math.max(0, Math.min(w.left, W - 120)), top: Math.max(0, Math.min(w.top, H - 48)) };
  };

  /** mode: 'move' (barra de cima), 'br' (canto inferior direito), 'tr' (canto superior direito) */
  const start = (e, mode, el) => {
    if (disabled || e.button !== 0 || !el) return;
    if (mode === 'move' && e.target.closest('button, input, select, textarea, a, [role="tab"], [contenteditable="true"]')) return;
    e.preventDefault();
    e.stopPropagation();
    const r = el.getBoundingClientRect();
    const base = { left: r.left, top: r.top, width: r.width, height: r.height };
    const sx = e.clientX;
    const sy = e.clientY;
    let last = null;
    document.body.classList.add('fw-dragging');
    const move = (ev) => {
      last = ev;
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      let next;
      if (mode === 'move') next = { ...base, left: base.left + dx, top: base.top + dy };
      else if (mode === 'br') next = { ...base, width: base.width + dx, height: base.height + dy };
      else {
        // canto de cima: a borda de baixo fica parada
        const h = Math.max(minH, base.height - dy);
        next = { ...base, width: base.width + dx, top: base.top + (base.height - h), height: h };
      }
      setWin(clamp(next));
    };
    const up = (ev) => {
      document.body.classList.remove('fw-dragging');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      // 🪟 soltou a barra FORA do programa: vira uma janela do Windows ali
      const p = ev && Number.isFinite(ev.clientX) ? ev : last;
      if (mode === 'move' && onDropOutside && p && (p.clientX < 0 || p.clientY < 0 || p.clientX > window.innerWidth || p.clientY > window.innerHeight)) {
        onDropOutside({ x: p.screenX - (sx - r.left), y: p.screenY - (sy - r.top), width: r.width, height: r.height });
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const style = !disabled && win ? { ...clamp(win), bottom: 'auto', right: 'auto', maxWidth: 'none', position: 'fixed', margin: 0 } : undefined;
  return { style, floating: Boolean(style), start, reset: () => setWin(null), set: (w) => setWin(clamp(w)) };
}

// =========================================================
// TAMANHOS DA JANELA: Pequena · Grande · Tela cheia
// (editor de notas ✏️ e Kanban K usam o mesmo jeito)
// Pequena e Grande são janelas soltas (arrastar pelo topo, mudar o
// tamanho pelos cantos); Tela cheia ocupa tudo. O tamanho escolhido
// fica salvo; Esc/botão na Tela cheia volta para o tamanho anterior.
// =========================================================
const readView = (key, fallback) => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    return ['small', 'large', 'full'].includes(v) ? v : fallback;
  } catch {
    return fallback;
  }
};

export function useWindowSizes({ windowKey, viewKey, isMobile, panelRef, defaultView = 'large', small = { width: 520, height: 700 }, dockKind = null }) {
  // 🪟 dá para arrastar para fora do programa (Notas e Kanban, no app de PC)
  const dockable = Boolean(dockKind) && !isMobile && canDock();
  const fw = useFloatingWindow(windowKey, { disabled: isMobile, onDropOutside: dockable ? (at) => dockOut(dockKind, at) : null });
  // 🪟 esta é a janela solta: ocupa a janela do Windows inteira, sem arrastar
  const inDock = Boolean(dockKind) && DOCK_KIND === dockKind;
  const [view, setView] = useState(() => (inDock ? 'large' : readView(viewKey, defaultView)));
  const lastWin = useRef(view === 'full' ? 'large' : view); // para onde a Tela cheia volta
  useEffect(() => {
    if (inDock) return;
    try {
      localStorage.setItem(viewKey, JSON.stringify(view));
    } catch {
      /* só não lembra */
    }
  }, [viewKey, view, inDock]);

  const sizeFor = (m) => {
    const W = window.innerWidth;
    const H = window.innerHeight;
    if (m === 'small') {
      const width = Math.min(small.width, W - 32);
      const height = Math.min(small.height, H - 32);
      return { width, height, left: W - width - 24, top: H - height - 24 };
    }
    const left = Math.min(84, Math.round(W * 0.06));
    // embaixo fica livre para a barra dos modos (K · Neurônios · Habilidades · Santuário)
    return { left, top: 16, width: Math.min(1280, W - left - 24), height: H - 16 - 76 };
  };
  const changeView = (m) => {
    if (inDock) return;
    if (m === 'full') {
      if (view !== 'full') lastWin.current = view;
    } else {
      // voltando da Tela cheia para o mesmo tamanho: a janela fica onde estava
      if (!(view === 'full' && m === lastWin.current) || !fw.floating) fw.set(sizeFor(m));
      lastWin.current = m;
    }
    setView(m);
  };
  // Primeira vez (ou sem tamanho salvo): já abre no tamanho escolhido
  useEffect(() => {
    if (!inDock && !isMobile && view !== 'full' && !fw.floating) fw.set(sizeFor(view));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir
  }, [isMobile]);

  const winStyle = inDock
    ? { position: 'fixed', left: 0, top: 0, right: 'auto', bottom: 'auto', width: '100vw', height: '100vh', maxWidth: 'none', margin: 0 }
    : isMobile || view === 'full'
      ? undefined
      : fw.style;
  const startWinDrag = (e, mode) => {
    if (view === 'full' || inDock) return;
    fw.start(e, mode, panelRef.current);
  };
  return { view, changeView, lastWin, winStyle, startWinDrag, fw, inDock, dockable };
}
