// =========================================================
// Seletor de emojis completo, carregado só quando abre
// (a tabela de emojis é grande: não precisa vir na abertura do programa)
// =========================================================
import React, { Suspense, lazy } from 'react';
import { tx } from '../i18n/index.jsx';

const Picker = lazy(() => import('./EmojiPickerPT.jsx'));

export default function EmojiPickerLazy(props) {
  const w = typeof props.width === 'number' ? props.width : 320;
  const h = typeof props.height === 'number' ? props.height : 400;
  return (
    <Suspense
      fallback={
        <div style={{ width: w, maxWidth: '100%', height: h, display: 'grid', placeItems: 'center', borderRadius: 12, background: 'var(--theme-modal-bg, #121927)', color: 'var(--tx3, #94a3b8)', fontSize: 13 }}>
          {tx('Carregando emojis…')}
        </div>
      }
    >
      <Picker {...props} />
    </Suspense>
  );
}
