// Balão preso na tela (editores e menus do Organizador).
// Fecha ao clicar fora ou no Esc (o Esc fecha só ele, não a janela).
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { tx } from '../../i18n/index.jsx';

export default function Pop({ anchor, onClose, children, width = 300, className = '', title }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ left: anchor.x, top: anchor.y, visibility: 'hidden' });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    // cresceu (abriu "Toda semana", "Cor e anotações"…): continua dentro da tela
    const place = () => {
      const r = el.getBoundingClientRect();
      const W = window.innerWidth;
      const H = window.innerHeight;
      let left = anchor.x + 10;
      if (left + r.width > W - 8) left = anchor.x - r.width - 10;
      const top = Math.max(8, Math.min(anchor.y - 20, H - r.height - 8));
      setPos({ left: Math.max(8, Math.min(left, W - r.width - 8)), top });
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => ro.disconnect();
  }, [anchor.x, anchor.y]);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const down = (e) => {
      const t = e.target;
      if (ref.current && ref.current.contains(t)) return;
      if (t && t.closest && t.closest('[data-wm-top], .og-pop')) return; // tabela de emojis, outro balão
      closeRef.current();
    };
    const key = (e) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('.emoji-table-pop, .ept-root')) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      closeRef.current();
    };
    const t = setTimeout(() => window.addEventListener('pointerdown', down, true), 0);
    window.addEventListener('keydown', key, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('keydown', key, true);
    };
  }, []);
  return (
    <div ref={ref} className={`og-pop ${className}`} style={{ ...pos, width }} role="dialog" aria-label={title}>
      {title && (
        <div className="og-pop-head">
          <b>{title}</b>
          <button type="button" className="og-x" onClick={onClose} aria-label={tx('Fechar')}>
            ✕
          </button>
        </div>
      )}
      {children}
    </div>
  );
}
