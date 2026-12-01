// =========================================================
// MOLDURA DAS JANELINHAS FLUTUANTES (Pomodoro, timers, alarmes)
// - Arrastar o cantinho de baixo à direita: aumenta/diminui do tamanho que quiser
// - Botão direito: menu (fixar fora do programa, tamanho normal, …)
// O tamanho de cada janelinha fica salvo.
// =========================================================
import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { tx } from '../i18n/index.jsx';
import './FloatShell.css';

const KEY = 'orbe-float-scales-v1';
const MIN = 0.6;
const MAX = 3.5;
const read = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
};
let scales = read();
const listeners = new Set();
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const snapshot = () => scales;
export const setFloatScale = (id, v) => {
  const next = { ...scales };
  if (v == null || Math.abs(v - 1) < 0.02) delete next[id];
  else next[id] = Math.round(Math.min(MAX, Math.max(MIN, v)) * 100) / 100;
  scales = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(scales));
  } catch {
    /* só não lembra */
  }
  listeners.forEach((l) => l());
};
export const useFloatScale = (id) => {
  const all = useSyncExternalStore(subscribe, snapshot);
  return all[id] || 1;
};

/** Menu do botão direito das janelinhas. items: [{ label, onClick, danger? }] */
export function FloatMenu({ menu, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!menu) return undefined;
    const down = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    const key = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    const t = setTimeout(() => window.addEventListener('pointerdown', down, true), 0);
    window.addEventListener('keydown', key, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('keydown', key, true);
    };
  }, [menu, onClose]);
  if (!menu) return null;
  const W = 240;
  const H = menu.items.length * 36 + 12;
  const left = Math.max(6, Math.min(menu.x, window.innerWidth - W - 6));
  const top = Math.max(6, Math.min(menu.y, window.innerHeight - H - 6));
  return createPortal(
    <div ref={ref} className="pomo-context-menu float-menu" style={{ left, top }} role="menu">
      {menu.items.map((it) => (
        <button
          key={it.label}
          type="button"
          role="menuitem"
          className={it.danger ? 'danger' : ''}
          onClick={() => {
            onClose();
            it.onClick();
          }}
        >
          {it.label}
        </button>
      ))}
    </div>,
    document.body
  );
}

/**
 * Janelinha flutuante com tamanho ajustável.
 * elRef/position/onPointerDown: do useDraggable. scaleId: onde o tamanho fica salvo.
 */
export function FloatShell({ scaleId, elRef, position, zIndex = 100, onPointerDown, onContextMenu, children }) {
  const scale = useFloatScale(scaleId);
  const [live, setLive] = useState(null); // tamanho enquanto arrasta o canto
  const s = live ?? scale;
  const startResize = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const box = elRef.current ? elRef.current.getBoundingClientRect() : { width: 160, height: 70 };
    const start = { x: e.clientX, y: e.clientY, w: box.width, h: box.height, s: scale };
    let cur = scale;
    const move = (ev) => {
      // o lado que mais cresceu manda (segue o mouse na diagonal)
      const fw = (start.w + ev.clientX - start.x) / start.w;
      const fh = (start.h + ev.clientY - start.y) / start.h;
      cur = Math.min(MAX, Math.max(MIN, start.s * Math.max(fw, fh)));
      setLive(cur);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      setLive(null);
      setFloatScale(scaleId, cur);
      // cresceu para fora da tela: o arrastar (useDraggable) traz de volta para dentro
      requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  return (
    <div
      ref={elRef}
      className="float-shell"
      style={{ left: `${position.x}px`, top: `${position.y}px`, zIndex, '--float-scale': s }}
      onPointerDown={onPointerDown}
      onContextMenu={onContextMenu}
    >
      {children}
      <span
        className="float-grip"
        onPointerDown={startResize}
        onDoubleClick={(e) => {
          e.stopPropagation();
          setFloatScale(scaleId, 1);
        }}
        onClick={(e) => e.stopPropagation()}
        title={tx('Arraste para aumentar ou diminuir · duplo clique: tamanho normal')}
        aria-label={tx('Mudar o tamanho')}
      />
    </div>
  );
}
