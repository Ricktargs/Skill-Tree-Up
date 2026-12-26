import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/** Janelinha solta na tela, presa a um botão. Fica fora da linha (que pode estar cinza ou
    cortada pela rolagem) e mede o próprio tamanho para nunca sair da tela. */
export default function AnchoredPop({ anchor, className = '', width = 250, onClose, children }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const place = () => {
      if (!anchor.isConnected) return;
      const b = anchor.getBoundingClientRect();
      const h = el.offsetHeight;
      const w = el.offsetWidth;
      const below = b.bottom + 6;
      const above = b.top - 6 - h;
      const top = below + h <= window.innerHeight - 8 ? below : above >= 8 ? above : window.innerHeight - 8 - h;
      el.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, b.left))}px`;
      el.style.top = `${Math.max(8, top)}px`;
    };
    place();
    const ro = new ResizeObserver(place); // a lista muda de tamanho ao trocar o tipo ou buscar
    ro.observe(el);
    window.addEventListener('resize', place);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', place);
    };
  }, [anchor]);
  useEffect(() => {
    const esc = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      closeRef.current();
    };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  }, []);
  const stop = (e) => e.stopPropagation(); // senão o clique "sobe" para a linha (segurar e arrastar)
  return createPortal(
    <div className="rt-pop-layer" style={{ '--rt': getComputedStyle(anchor).getPropertyValue('--rt') }} onPointerDown={stop} onMouseDown={stop} onClick={stop} onWheel={stop}>
      <div className="rt-ctx-shield" onPointerDown={onClose} />
      <div ref={ref} className={`rt-link-pop is-anchored ${className}`} style={{ width }}>
        {children}
      </div>
    </div>,
    document.body
  );
}
