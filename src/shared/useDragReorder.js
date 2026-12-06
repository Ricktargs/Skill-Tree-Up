// =========================================================
// ARRASTAR PARA REORGANIZAR (mouse e toque)
// Mouse: segure e arraste (começa depois de mexer ~6px).
// Toque: segure ~0,35s e arraste.
// O cartão segue o ponteiro e a ordem muda ao passar por cima de outro.
// Uso:
//   const drag = useDragReorder((fromId, toId) => ..., { disabled })
//   <div {...drag.container}> {items.map(i => <div {...drag.item(i.id)} />)} </div>
// Botões, campos e .no-drag dentro do cartão não iniciam o arrasto.
// =========================================================
import { useEffect, useRef, useState } from 'react';

const SKIP = 'button, input, textarea, select, a, label, [contenteditable="true"], .no-drag';

export default function useDragReorder(onMove, { disabled = false, onDrop } = {}) {
  const [dragId, setDragId] = useState(null);
  const st = useRef(null);
  const moveRef = useRef(onMove);
  moveRef.current = onMove;
  const dropRef = useRef(onDrop);
  dropRef.current = onDrop;
  const containerRef = useRef(null);
  const suppressClick = useRef(false);

  const place = () => {
    const s = st.current;
    if (!s || !s.active || !containerRef.current) return;
    const el = containerRef.current.querySelector(`[data-drag-id="${CSS.escape(String(s.id))}"]`);
    if (!el) return;
    el.style.transform = 'none';
    const r = el.getBoundingClientRect();
    el.style.transform = `translate(${s.x - s.offX - r.left}px, ${s.y - s.offY - r.top}px) scale(1.03) rotate(-0.6deg)`;
  };

  // depois que a ordem muda, o cartão continua debaixo do ponteiro
  useEffect(() => {
    if (dragId) requestAnimationFrame(place);
  });

  const end = () => {
    const s = st.current;
    st.current = null;
    clearTimeout(s && s.timer);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', end);
    window.removeEventListener('pointercancel', end);
    window.removeEventListener('touchmove', blockTouch);
    if (s && s.active) {
      const el = containerRef.current && containerRef.current.querySelector(`[data-drag-id="${CSS.escape(String(s.id))}"]`);
      if (el) el.style.transform = '';
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false), 0);
      setDragId(null);
      if (dropRef.current) dropRef.current(s.id);
    }
  };

  const blockTouch = (e) => {
    if (st.current && st.current.active && e.cancelable) e.preventDefault();
  };

  const start = () => {
    const s = st.current;
    if (!s || s.active) return;
    s.active = true;
    setDragId(s.id);
    place();
  };

  function onPointerMove(e) {
    const s = st.current;
    if (!s) return;
    s.x = e.clientX;
    s.y = e.clientY;
    const dist = Math.hypot(s.x - s.sx, s.y - s.sy);
    if (!s.active) {
      if (s.touch) {
        if (dist > 10) end(); // rolou a tela: não é arrasto
        return;
      }
      if (dist < 6) return;
      start();
    }
    place();
    const under = document.elementFromPoint(s.x, s.y);
    const target = under && under.closest('[data-drag-id]');
    if (target && containerRef.current && containerRef.current.contains(target)) {
      const toId = target.getAttribute('data-drag-id');
      if (toId && toId !== String(s.id)) moveRef.current(s.id, toId);
    }
  }

  const onPointerDown = (id) => (e) => {
    if (disabled || st.current) return;
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest(SKIP)) return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const touch = e.pointerType === 'touch' || e.pointerType === 'pen';
    st.current = { id, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, offX: e.clientX - r.left, offY: e.clientY - r.top, active: false, touch };
    if (touch) st.current.timer = setTimeout(start, 350);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    window.addEventListener('touchmove', blockTouch, { passive: false });
  };

  useEffect(() => () => end(), []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    dragId,
    container: {
      ref: containerRef,
      onClickCapture: (e) => {
        if (suppressClick.current) {
          e.stopPropagation();
          e.preventDefault();
        }
      }
    },
    item: (id) => ({
      'data-drag-id': id,
      onPointerDown: onPointerDown(id),
      className: dragId === id ? 'is-dragging' : dragId ? 'drag-peer' : '',
      onContextMenu: (e) => {
        if (st.current && st.current.touch) e.preventDefault();
      }
    })
  };
}
