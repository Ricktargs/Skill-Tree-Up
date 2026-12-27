// =========================================================
// ÍCONE DA NOTA: emoji (note.emoji) ou imagem enviada do PC (note.icon,
// já compactada para o tamanho de um emoji).
// =========================================================
import React from 'react';
import './NoteIcon.css';
import { tx } from '../../i18n/index.jsx';

export default function NoteIcon({ note, fallback = '📄' }) {
  if (note && note.icon) return <img className="note-icon-img" src={note.icon} alt="" draggable={false} />;
  return (note && note.emoji) || fallback;
}

export const hasNoteIcon = (n) => Boolean(n && (n.icon || n.emoji));

/** Foto qualquer → ícone quadrado pequeno (96 px, recortado no centro). */
export async function fileToIcon(file, size = 96) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error(tx('Não deu para abrir essa imagem.')));
      i.src = url;
    });
    const w = img.naturalWidth || size;
    const h = img.naturalHeight || size;
    const side = Math.min(w, h);
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
    const webp = c.toDataURL('image/webp', 0.86);
    return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}
