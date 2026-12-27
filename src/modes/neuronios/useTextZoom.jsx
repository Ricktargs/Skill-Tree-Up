// =========================================================
// 🔍 ZOOM DO TEXTO DAS NOTAS (Ctrl + rodinha do mouse)
// Aumenta ou diminui só o texto da nota (60% a 250%). O tamanho fica
// guardado. A cada mudança aparece, no centro embaixo, um aviso com a
// porcentagem por ~1,5 s — clicar nele volta para 100%.
// =========================================================
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { tx } from '../../i18n/index.jsx';

const KEY = 'np-text-zoom';
const MIN = 0.6;
const MAX = 2.5;
const read = () => {
  try {
    const v = Number(localStorage.getItem(KEY));
    return v >= MIN && v <= MAX ? v : 1;
  } catch {
    return 1;
  }
};

export default function useTextZoom() {
  const [zoom, setZoomRaw] = useState(read);
  const [shown, setShown] = useState(false);
  const timer = useRef(0);
  const ref = useRef(null);
  const show = () => {
    setShown(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setShown(false), 1500);
  };
  const setZoom = useCallback((fn) => {
    setZoomRaw((z) => {
      const next = Math.round(Math.min(MAX, Math.max(MIN, typeof fn === 'function' ? fn(z) : fn)) * 10) / 10;
      try {
        localStorage.setItem(KEY, String(next));
      } catch {
        /* só não lembra */
      }
      return next;
    });
  }, []);
  // Ctrl + rodinha em cima da nota (o navegador não dá zoom na página toda)
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      if (!e.ctrlKey || !e.deltaY) return;
      e.preventDefault();
      setZoom((z) => z + (e.deltaY < 0 ? 0.1 : -0.1));
      show();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });
  useEffect(() => () => clearTimeout(timer.current), []);
  // os gráficos da nota se redesenham no tamanho novo (ver Editor.jsx)
  useEffect(() => {
    window.dispatchEvent(new Event('orbe-note-zoom'));
  }, [zoom]);

  // no <body>: o aviso fica no centro embaixo da tela (a janela das notas pode estar em qualquer lugar)
  const toast = shown ? createPortal(
    <button
      type="button"
      className="np-zoom-toast"
      onClick={() => {
        setZoom(1);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setShown(false), 700);
      }}
      title={tx('Clique para voltar para 100%')}
    >
      <b>{Math.round(zoom * 100)}%</b>
      <span>{zoom === 1 ? tx('tamanho normal') : tx('clique para redefinir')}</span>
    </button>,
    document.body
  ) : null;

  return { ref, zoom, toast };
}
