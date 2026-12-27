// =========================================================
// EMOJI OU ÍCONE ENVIADO DO PC
// Hábitos e rotinas guardam no mesmo campo (emoji) um emoji ou uma
// imagem pequena (data:image…, igual ao ícone das notas).
// • <Emo value=… />: mostra o emoji ou a imagem no tamanho de um emoji
// • emoText(value): para textos (notificação, títulos): imagem vira o fallback
// • <IconPickButton>: o mesmo seletor do "Ícone da nota" (grade, ＋ todos,
//   ícones salvos e "Enviar ícone do PC")
// =========================================================
import React, { Suspense, lazy, useState } from 'react';
import { tx } from '../i18n/index.jsx';
import '../modes/neuronios/NoteIcon.css';

const EmojiPicker = lazy(() => import('../modes/neuronios/EmojiPicker.jsx'));

export const isIconUrl = (v) => typeof v === 'string' && /^(data:image|blob:|https?:|orbe-lsimg:)/.test(v);

export default function Emo({ value, fallback = '' }) {
  if (isIconUrl(value)) return <img className="note-icon-img emo-img" src={value} alt="" draggable={false} />;
  return value || fallback || null;
}

export const emoText = (value, fallback = '') => (isIconUrl(value) ? fallback : value || fallback);

/** Botão que mostra o ícone atual e abre o seletor do "Ícone da nota" */
export function IconPickButton({ value, onChange, className = '', title = tx('Escolher ícone'), fallback = '☺', playSound = null, onReset = null, resetLabel = tx('Padrão'), children = null }) {
  const [at, setAt] = useState(null);
  return (
    <>
      <button
        type="button"
        className={className}
        title={title}
        onClick={(e) => {
          e.stopPropagation();
          if (playSound) playSound('click');
          const r = e.currentTarget.getBoundingClientRect();
          setAt({ x: r.left, y: r.bottom + 6, host: e.currentTarget.closest('.arvore-root') || document.body });
        }}
      >
        {children || <Emo value={value} fallback={fallback} />}
      </button>
      {at && (
        <Suspense fallback={null}>
          <EmojiPicker
            x={at.x}
            y={at.y}
            hostEl={at.host}
            title={title}
            value={value}
            onPick={(em) => {
              onChange(em);
              setAt(null);
            }}
            onIcon={(url) => {
              onChange(url);
              setAt(null);
            }}
            onClose={() => setAt(null)}
            onReset={
              onReset
                ? () => {
                    onReset();
                    setAt(null);
                  }
                : undefined
            }
            resetLabel={resetLabel}
          />
        </Suspense>
      )}
    </>
  );
}
