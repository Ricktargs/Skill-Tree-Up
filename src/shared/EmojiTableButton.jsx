// =========================================================
// 😀 BOTÃO "TODOS OS EMOJIS"
// Abre a tabela completa de emojis em português (categorias e
// busca) num balão por cima de tudo. Usado nos Marcos e nas
// recompensas de diamantes.
// =========================================================
import React, { Suspense, lazy, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { tx } from '../i18n/index.jsx';
import './EmojiTableButton.css';

const EmojiPickerPT = lazy(() => import('./EmojiPickerPT.jsx'));

export default function EmojiTableButton({ onPick, playSound, className = '', label }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const key = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [open]);

  const dark = typeof document !== 'undefined' && document.documentElement.getAttribute('data-ui-dark') !== 'false';
  const host = typeof document !== 'undefined' ? document.getElementById('root') || document.body : null;

  return (
    <>
      <button
        type="button"
        className={`emoji-table-btn ${className}`}
        title={tx('Escolher entre todos os emojis')}
        onClick={(e) => {
          e.stopPropagation();
          if (playSound) playSound('click');
          setOpen(true);
        }}
      >
        {label || (
          <>
            <span className="etb-ico" aria-hidden="true">😀</span>
            <span className="etb-txt">{tx('Todos')}</span>
          </>
        )}
      </button>
      {open &&
        host &&
        createPortal(
          <div
            className="emoji-table-backdrop"
            data-wm-top=""
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
            }}
          >
            <div className="emoji-table-pop" onClick={(e) => e.stopPropagation()}>
              <div className="emoji-table-head">
                <b>😀 {tx('Escolha um emoji')}</b>
                <button type="button" onClick={() => setOpen(false)} aria-label={tx('Fechar')}>
                  ✕
                </button>
              </div>
              <Suspense fallback={<div className="emoji-table-loading">{tx('Carregando emojis…')}</div>}>
                <EmojiPickerPT
                  theme={dark ? 'dark' : 'light'}
                  width="100%"
                  height={420}
                  lazyLoadEmojis
                  onEmojiClick={(d) => {
                    if (playSound) playSound('click');
                    onPick(d.emoji);
                    setOpen(false);
                  }}
                />
              </Suspense>
            </div>
          </div>,
          host
        )}
    </>
  );
}
