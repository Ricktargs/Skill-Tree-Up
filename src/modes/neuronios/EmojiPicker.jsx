import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { fileToIcon } from './NoteIcon.jsx';
import { tx } from '../../i18n/index.jsx';

// =========================================================
// ESCOLHER EMOJI (ícone das notas no editor de notas)
// ＋ abre TODOS os emojis (com busca). onIcon: deixa enviar uma
// imagem do PC, que vira um ícone pequeno do tamanho de um emoji.
// =========================================================
const AllEmojis = lazy(() => import('../../shared/EmojiPickerPT.jsx'));
const EMOJIS = [
  '📝', '📄', '📒', '📓', '📔', '📕', '📗', '📘', '📙', '📚',
  '🧠', '💡', '⭐', '🌟', '🔥', '✨', '🎯', '📌', '📍', '🔖',
  '✅', '☑️', '❗', '❓', '⚠️', '💬', '🗂️', '🗃️', '📎', '🔗',
  '🧪', '🔬', '💻', '⌨️', '📐', '📊', '📈', '🧮', '🗓️', '⏰',
  '🎵', '🎨', '🎬', '📷', '🎮', '⚽', '🏋️', '🧘', '🍎', '☕',
  '🌱', '🌳', '🌊', '🌙', '☀️', '🌍', '✈️', '🏠', '💼', '💰',
  '❤️', '💜', '💙', '💚', '💛', '🧡', '🙂', '😎', '🤔', '🚀'
];

// Ícones enviados do PC ficam salvos aqui para usar de novo (dá para tirar no ×)
const SAVED_KEY = 'orbe-saved-icons-v1';
const readSaved = () => {
  try {
    const v = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
};
const writeSaved = (list) => {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(list));
  } catch {
    /* sem espaço: só não salva */
  }
};

export default function EmojiPicker({ x, y, value, title = tx('Escolher emoji'), onPick, onReset, onClose, resetLabel = tx('Padrão'), extra = null, onIcon = null, hostEl = null }) {
  const ref = useRef(null);
  const fileRef = useRef(null);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(() => (onIcon ? readSaved() : []));
  const saveIcon = (url) => {
    const next = [url, ...readSaved().filter((x) => x !== url)].slice(0, 48);
    writeSaved(next);
    setSaved(next);
  };
  const removeSaved = (url) => {
    const next = readSaved().filter((x) => x !== url);
    writeSaved(next);
    setSaved(next);
  };
  const sendFile = async (file) => {
    if (!file) return;
    setErr('');
    setBusy(true);
    try {
      const url = await fileToIcon(file);
      saveIcon(url);
      onIcon(url);
    } catch (e) {
      setErr((e && e.message) || tx('Não deu para usar essa imagem.'));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const down = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    const key = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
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
  }, [onClose]);

  const W = all ? 340 : 300;
  const H = all ? 470 : (extra ? 330 : 280) + (onIcon ? 40 : 0) + (onIcon && saved.length ? 34 + Math.ceil(saved.length / 9) * 32 : 0);
  const left = Math.max(8, Math.min(x, window.innerWidth - W));
  const top = Math.max(8, Math.min(y, window.innerHeight - H));
  const host = hostEl || document.querySelector('.np-panel') || document.querySelector('.nr-root') || document.body;

  return createPortal(
    <div ref={ref} className={`nr-color-pop np-emoji-pop ${all ? 'np-emoji-all' : ''}`} style={{ left, top }} role="dialog" aria-label={title}>
      <div className="nr-color-title">
        {all && (
          <button type="button" className="np-emoji-back" onClick={() => setAll(false)} title={tx('Voltar')}>
            ←
          </button>
        )}
        {all ? tx('Todos os emojis') : title}
      </div>
      {all ? (
        <Suspense fallback={<div className="np-emoji-loading">{tx('Carregando emojis…')}</div>}>
          <AllEmojis
            onEmojiClick={(d) => onPick(d.emoji)}
            theme={document.querySelector('.dark-mode, [data-ui-dark="true"]') ? 'dark' : 'light'}
            width="100%"
            height={400}
            lazyLoadEmojis
            previewConfig={{ showPreview: false }}
            autoFocusSearch
          />
        </Suspense>
      ) : (
        <div className="np-emoji-grid">
          {EMOJIS.map((em) => (
            <button key={em} type="button" className={value === em ? 'on' : ''} onClick={() => onPick(em)}>
              {em}
            </button>
          ))}
          <button type="button" className="np-emoji-plus" onClick={() => setAll(true)} title={tx('Qualquer emoji (todos, com busca)')} aria-label={tx('Mais emojis')}>
            ＋
          </button>
        </div>
      )}
      {onIcon && !all && saved.length > 0 && (
        <div className="np-emoji-saved">
          <small>{tx('Ícones salvos')}</small>
          <div className="np-emoji-saved-grid">
            {saved.map((url) => (
              <span key={url} className="np-emoji-saved-item">
                <button type="button" className={value === url ? 'on' : ''} onClick={() => onIcon(url)} title={tx('Usar este ícone')}>
                  <img src={url} alt="" draggable={false} />
                </button>
                <button type="button" className="np-emoji-saved-x" onClick={() => removeSaved(url)} title={tx('Tirar dos salvos')} aria-label={tx('Tirar dos salvos')}>
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
      {onIcon && !all && (
        <div className="np-emoji-upload">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files && e.target.files[0];
              e.target.value = '';
              sendFile(f);
            }}
          />
          <button type="button" className="btn small" disabled={busy} onClick={() => fileRef.current && fileRef.current.click()} title={tx('Qualquer foto vira um ícone do tamanho de um emoji')}>
            {busy ? tx('⏳ Compactando…') : tx('🖼 Enviar ícone do PC')}
          </button>
          {err && <small className="np-emoji-err">{err}</small>}
        </div>
      )}
      {extra && <div className="np-emoji-extra">{extra}</div>}
      {onReset && (
        <div className="nr-color-foot">
          <span />
          <button type="button" className="btn small" onClick={onReset}>
            {resetLabel}
          </button>
        </div>
      )}
    </div>,
    host
  );
}
