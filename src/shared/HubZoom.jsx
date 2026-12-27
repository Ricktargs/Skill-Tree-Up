// =========================================================
// 🔍 ZOOM DO PERSONAGEM E DAS HABILIDADES (tela de Habilidades)
// Clicou no fundo vazio da tela → Ctrl + rodinha aumenta/diminui só o
// painel do personagem e o das habilidades (60% a 160%). O tamanho fica
// guardado. A cada mudança aparece no centro embaixo, por ~1,5 s, um
// aviso com a porcentagem — clicar nele volta ao normal.
// =========================================================
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './hubZoom.css';
import { tx } from '../i18n/index.jsx';

const KEY = 'orbe-hub-zoom';
const MIN = 0.6;
const MAX = 1.6;
const read = () => {
  try {
    const v = Number(localStorage.getItem(KEY));
    return v >= MIN && v <= MAX ? v : 1;
  } catch {
    return 1;
  }
};
// o que NÃO é "fundo vazio": janelas, cartões, botões, campos, menus…
const NOT_BG =
  '.character-panel, .skills-panel, .tl-desk, .dp-card, .modal-backdrop, .modal-window, [role="dialog"], [role="menu"], .np-panel, .kb-root, .og-root, .rt-root, .qd-root, .pomo-float, .chefe-pop, button, a, input, textarea, select, label, [contenteditable="true"]';

export default function HubZoom() {
  const [zoom, setZoomRaw] = useState(read);
  const [shown, setShown] = useState(false);
  const armed = useRef(false);
  const timer = useRef(0);

  // aplica no painel do personagem e no das habilidades (só neles)
  useEffect(() => {
    const host = document.querySelector('.dashboard-container');
    if (host) host.style.setProperty('--hub-zoom', String(zoom));
  });

  useEffect(() => {
    const show = () => {
      setShown(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setShown(false), 1500);
    };
    const set = (fn) =>
      setZoomRaw((z) => {
        const next = Math.round(Math.min(MAX, Math.max(MIN, typeof fn === 'function' ? fn(z) : fn)) * 10) / 10;
        try {
          localStorage.setItem(KEY, String(next));
        } catch {
          /* só não lembra */
        }
        return next;
      });
    // clicou no fundo vazio da tela de Habilidades: o Ctrl + rodinha passa a valer aqui
    const down = (e) => {
      const t = e.target;
      armed.current = t instanceof Element && Boolean(t.closest('.app-screen')) && !t.closest(NOT_BG);
    };
    const wheel = (e) => {
      if (!e.ctrlKey || !e.deltaY || !armed.current) return;
      if (e.target instanceof Element && e.target.closest('.modal-backdrop, .modal-window, [role="dialog"], .np-panel, .kb-root, .og-root, .rt-root, .qd-root')) return;
      e.preventDefault();
      set((z) => z + (e.deltaY < 0 ? 0.1 : -0.1));
      show();
    };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('wheel', wheel, { passive: false, capture: true });
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('wheel', wheel, { capture: true });
      clearTimeout(timer.current);
    };
  }, []);

  if (!shown) return null;
  return createPortal(
    <button
      type="button"
      className="hub-zoom-toast"
      onClick={() => {
        setZoomRaw(1);
        try {
          localStorage.setItem(KEY, '1');
        } catch {
          /* só não lembra */
        }
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setShown(false), 700);
      }}
      title={tx('Clique para voltar ao tamanho normal')}
    >
      <b>{Math.round(zoom * 100)}%</b>
      <span>{zoom === 1 ? tx('tamanho normal') : tx('clique para voltar ao normal')}</span>
    </button>,
    document.body
  );
}
