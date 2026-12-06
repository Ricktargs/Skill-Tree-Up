// =========================================================
// 🫧 BOLINHAS PERTO DO PERSONAGEM: arrastar e deixar onde quiser
// Segure e arraste (mouse ou dedo): a bolinha fica fixa ali e continua
// flutuando. Duplo clique volta para o lugar de sempre.
// A posição fica salva (localStorage → também vai nos backups).
// Usa a propriedade CSS `translate`, que soma com a animação de flutuar.
// =========================================================
import React, { useCallback, useRef, useState } from 'react';

const KEY = 'orbe-hero-orbs-pos-v2'; // v2: novo lugar padrão dos avisos (embaixo à direita)
const readAll = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
};
const saveOne = (id, pos) => {
  try {
    const all = readAll();
    if (pos) all[id] = pos;
    else delete all[id];
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* só não lembra */
  }
};

export function useOrbDrag(id) {
  const [pos, setPos] = useState(() => {
    const p = readAll()[id];
    return p && typeof p.x === 'number' ? p : { x: 0, y: 0 };
  });
  const [dragging, setDragging] = useState(false);
  const ref = useRef(null);
  const moved = useRef(false);
  const posRef = useRef(pos);
  posRef.current = pos;

  const onPointerDown = useCallback(
    (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      const el = ref.current;
      if (!el) return;
      const sx = e.clientX;
      const sy = e.clientY;
      const start = { ...posRef.current };
      const box = el.getBoundingClientRect();
      const area = (el.closest('.character-panel') || document.body).getBoundingClientRect();
      let active = false;
      const move = (ev) => {
        let dx = ev.clientX - sx;
        let dy = ev.clientY - sy;
        if (!active) {
          if (Math.hypot(dx, dy) < 6) return;
          active = true;
          moved.current = true;
          setDragging(true);
        }
        ev.preventDefault();
        // não sai do painel do personagem
        dx = Math.max(area.left - box.left, Math.min(area.right - box.right, dx));
        dy = Math.max(area.top - box.top, Math.min(area.bottom - box.bottom, dy));
        setPos({ x: Math.round(start.x + dx), y: Math.round(start.y + dy) });
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        if (active) {
          setDragging(false);
          saveOne(id, posRef.current);
          // o "clique" que sai do arrasto não abre nada
          setTimeout(() => {
            moved.current = false;
          }, 0);
        }
      };
      window.addEventListener('pointermove', move, { passive: false });
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    },
    [id]
  );

  const onClickCapture = useCallback((e) => {
    if (moved.current) {
      e.stopPropagation();
      e.preventDefault();
      moved.current = false;
    }
  }, []);

  const onDoubleClick = useCallback(
    (e) => {
      if (!posRef.current.x && !posRef.current.y) return;
      e.stopPropagation();
      setPos({ x: 0, y: 0 });
      saveOne(id, null);
    },
    [id]
  );

  return {
    ref,
    dragging,
    props: {
      ref,
      onPointerDown,
      onClickCapture,
      onDoubleClick,
      'data-orb-drag': dragging ? 'on' : undefined,
      style: { translate: `${pos.x}px ${pos.y}px`, touchAction: 'none' }
    }
  };
}

/** Embrulha uma bolinha e deixa ela ser arrastada. */
export function Floaty({ id, children, className = '' }) {
  const d = useOrbDrag(id);
  return (
    <span className={`orb-floaty ${d.dragging ? 'is-dragging' : ''} ${className}`} {...d.props} title={undefined}>
      {children}
    </span>
  );
}
