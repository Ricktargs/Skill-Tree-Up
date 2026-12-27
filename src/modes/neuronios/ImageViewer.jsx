// =========================================================
// FOTOS DENTRO DAS NOTAS
//  - Duplo clique: abre a foto maior (janela grande, não tela cheia)
//  - Botão direito: copiar a foto para a área de transferência
// =========================================================
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './ImageViewer.css';
import { tx } from '../../i18n/index.jsx';

/** Copia a foto (qualquer formato) como PNG para a área de transferência. */
export async function copyImageToClipboard(src) {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') throw new Error(tx('Este aparelho não deixa copiar imagens.'));
  const toPng = async () => {
    const blob = await (await fetch(src)).blob();
    if (blob.type === 'image/png') return blob;
    const bmp = await createImageBitmap(blob);
    const c = document.createElement('canvas');
    c.width = bmp.width;
    c.height = bmp.height;
    c.getContext('2d').drawImage(bmp, 0, 0);
    return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error(tx('Não deu para copiar.')))), 'image/png'));
  };
  // a promessa direto no ClipboardItem: o Safari exige isso para não perder o "clique"
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': toPng() })]);
}

export function ImageViewer({ src, alt = '', onClose }) {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);
  const copy = async () => {
    try {
      await copyImageToClipboard(src);
      setMsg(tx('✓ Foto copiada'));
    } catch (e) {
      setMsg((e && e.message) || tx('Não deu para copiar.'));
    }
    setTimeout(() => setMsg(''), 1800);
  };
  return createPortal(
    <div className="iv-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="iv-win" role="dialog" aria-label={tx('Foto')}>
        <div className="iv-bar">
          <span className="iv-title">{alt || tx('Foto')}</span>
          {msg && <span className="iv-msg">{msg}</span>}
          <button type="button" onClick={copy} title={tx('Copiar a foto')}>
            {tx('📋 Copiar')}
          </button>
          <button type="button" onClick={onClose} title={tx('Fechar (Esc)')} aria-label={tx('Fechar')}>
            ✕
          </button>
        </div>
        <div className="iv-body" onDoubleClick={onClose}>
          <img src={src} alt={alt} draggable={false} />
        </div>
      </div>
    </div>,
    document.body
  );
}

/** Menu do botão direito em cima da foto. */
export function ImageMenu({ x, y, src, onView, onClose, onCover, onIcon }) {
  const ref = useRef(null);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    const down = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    const key = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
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
  const copy = async () => {
    try {
      await copyImageToClipboard(src);
      setMsg(tx('✓ Copiada'));
      setTimeout(onClose, 700);
    } catch (e) {
      setMsg((e && e.message) || tx('Não deu para copiar.'));
    }
  };
  return createPortal(
    <div ref={ref} className="iv-menu" style={{ left: Math.min(x, window.innerWidth - 200), top: Math.min(y, window.innerHeight - 190) }} role="menu">
      <button type="button" onClick={copy}>
        {tx('📋 Copiar imagem')}
      </button>
      {onCover && (
        <button type="button" onClick={() => (onClose(), onCover(src))}>
          {tx('🖼 Colocar como capa')}
        </button>
      )}
      {onIcon && (
        <button type="button" onClick={() => (onClose(), onIcon(src))}>
          {tx('◉ Colocar como ícone')}
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          onClose();
          onView();
        }}
      >
        {tx('🔍 Ver maior')}
      </button>
      {msg && <div className="iv-menu-msg">{msg}</div>}
    </div>,
    document.body
  );
}
