// =========================================================
// 📖 Subtarefa de habilidade ligada a um livro da Biblioteca
// Condição: ler X páginas (contadas a partir de agora) ou terminar
// o livro. A subtarefa só fica concluída quando a condição se cumpre.
// =========================================================
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import AppIcon from '../shared/AppIcon.jsx';
import { bookTaskProgress, readEstudos } from './estudos.js';
import { tx } from '../i18n/index.jsx';

/** Selo pequeno na subtarefa: livro + progresso */
export function BookTaskBadge({ link, onClick }) {
  const st = bookTaskProgress(link, readEstudos().books);
  return (
    <button type="button" className={`bt-badge ${st.done ? 'done' : ''}`} onClick={onClick} title={`${st.title}: ${st.label}`}>
      <AppIcon name="book" size={14} />
      <span>{st.label}</span>
    </button>
  );
}

/** Mini janela por cima de tudo (clicar fora ou Esc fecha) */
function Mini({ onClose, children }) {
  useEffect(() => {
    const k = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [onClose]);
  return createPortal(
    <div className="bt-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bt-win" role="dialog" aria-label={tx('Ligar a um livro')}>
        <div className="bt-title">
          <AppIcon name="book" size={18} /> {tx('Ligar a um livro')}
          <button type="button" className="bt-x" onClick={onClose} aria-label={tx('Fechar')}>
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

/** Mini janela para escolher o livro e a condição */
export default function BookTaskPicker({ value, onChange, onClose }) {
  const books = readEstudos().books;
  const [bookId, setBookId] = useState(value ? value.bookId : (books[0] || {}).id || '');
  const [mode, setMode] = useState(value && value.mode === 'finish' ? 'finish' : 'pages');
  const [count, setCount] = useState(value && value.count ? String(value.count) : '50');
  const book = books.find((b) => b.id === bookId);
  const ok = book && (mode === 'finish' || Number(count) > 0);
  if (!books.length) {
    return (
      <Mini onClose={onClose}>
      <div className="bt-panel">
        <span>{tx('Nenhum livro na Biblioteca ainda. Adicione um pelo botão de livro (B).')}</span>
        <button type="button" className="bt-btn ghost" onClick={onClose}>
          {tx('Fechar')}
        </button>
      </div>
      </Mini>
    );
  }
  return (
    <Mini onClose={onClose}>
    <div className="bt-panel" onKeyDown={(e) => e.stopPropagation()}>
      <label className="bt-row">
        <span>{tx('Livro')}</span>
        <select value={bookId} onChange={(e) => setBookId(e.target.value)}>
          {books.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title}
            </option>
          ))}
        </select>
      </label>
      <div className="bt-modes">
        <label className={mode === 'pages' ? 'on' : ''}>
          <input type="radio" name="bt-mode" checked={mode === 'pages'} onChange={() => setMode('pages')} />
          {tx('Ler')}
          <input className="bt-count" type="number" min="1" value={count} onChange={(e) => setCount(e.target.value)} onFocus={() => setMode('pages')} />
          {tx('páginas')}
        </label>
        <label className={mode === 'finish' ? 'on' : ''}>
          <input type="radio" name="bt-mode" checked={mode === 'finish'} onChange={() => setMode('finish')} />
          {tx('Terminar o livro')}
        </label>
      </div>
      <small className="bt-hint">{tx('A subtarefa só fica concluída quando isso acontecer na Biblioteca')}{mode === 'pages' ? tx(' (contando a partir de agora)') : ''}.</small>
      <div className="bt-actions">
        {value && (
          <button type="button" className="bt-btn ghost" onClick={() => onChange(null)}>
            {tx('Tirar livro')}
          </button>
        )}
        <span style={{ flex: 1 }} />
        <button type="button" className="bt-btn ghost" onClick={onClose}>
          {tx('Cancelar')}
        </button>
        <button
          type="button"
          className="bt-btn"
          disabled={!ok}
          onClick={() =>
            onChange({
              bookId,
              mode,
              count: mode === 'pages' ? Math.max(1, Math.round(Number(count))) : 0,
              // páginas contam a partir de agora (mantém a base se só mudou a quantidade)
              base: value && value.bookId === bookId && value.mode === 'pages' ? value.base || 0 : (book && book.done) || 0
            })
          }
        >
          {tx('Salvar')}
        </button>
      </div>
    </div>
    </Mini>
  );
}
