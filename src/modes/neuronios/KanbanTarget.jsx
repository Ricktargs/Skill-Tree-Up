// =========================================================
// NOTA → KANBAN: PARA ONDE VAI?
// Janela pequena com busca: escolhe a pasta do Kanban e o quadro.
//  - "＋ Novo quadro": transforma a nota num quadro novo nessa pasta
//  - um quadro que já existe: a nota entra como cartão no 1º grupo dele
// Quadros e pastas com cadeado fechado não aparecem.
// =========================================================
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { isClosed } from '../../shared/locks.js';
import './KanbanTarget.css';
import ToolIcon from '../../shared/ToolIcon.jsx';
import { tx } from '../../i18n/index.jsx';

const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

export default function KanbanTarget({ store, note, newHint, onPick, onClose }) {
  const folders = (store.boardFolders || []).filter((f) => !isClosed(f));
  const boards = (store.boards || []).filter((b) => !isClosed(b) && !(b.folderId && isClosed((store.boardFolders || []).find((f) => f.id === b.folderId))));
  const [q, setQ] = useState('');
  const [folder, setFolder] = useState(() => {
    try {
      const last = localStorage.getItem('kb-folder');
      return folders.some((f) => f.id === last) ? last : null;
    } catch {
      return null;
    }
  });
  const inputRef = useRef(null);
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

  const nq = norm(q.trim());
  const folderName = (id) => {
    const f = folders.find((x) => x.id === id);
    return f ? `${f.emoji ? `${f.emoji} ` : ''}${f.name}` : tx('Sem pasta');
  };
  const folderChips = useMemo(() => [{ id: null, name: tx('Sem pasta') }, ...folders], [folders]);
  const shownFolders = nq ? folderChips.filter((f) => norm(f.name).includes(nq)) : folderChips;
  // com busca: quadros de todas as pastas que batem; sem busca: os da pasta escolhida
  const shownBoards = nq
    ? boards.filter((b) => norm(b.title).includes(nq) || norm(folderName(b.folderId || null)).includes(nq))
    : boards.filter((b) => (b.folderId || null) === folder);
  const has = (b) => (b.cards || []).some((c) => c.noteId === note.id);

  return createPortal(
    <div className="kbt-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="kbt-win" role="dialog" aria-label={tx('Para onde vai a nota?')}>
        <div className="kbt-head">
          <span className="kbt-logo"><ToolIcon id="K" size={15} /></span>
          <div className="kbt-titles">
            <strong>{tx('Para onde vai a nota?')}</strong>
            <small>“{note.title || tx('Sem título')}”</small>
          </div>
          <button type="button" className="kbt-x" onClick={onClose} aria-label={tx('Fechar')}>
            ✕
          </button>
        </div>
        <input
          ref={inputRef}
          autoFocus
          className="kbt-search"
          placeholder={tx('🔍 Buscar pasta ou quadro…')}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && nq && shownBoards.length === 1) onPick({ type: 'board', boardId: shownBoards[0].id });
          }}
        />
        <div className="kbt-label">{tx('Pasta do Kanban')}</div>
        <div className="kbt-folders">
          {shownFolders.map((f) => (
            <button
              key={f.id || 'none'}
              type="button"
              className={`kbt-folder ${folder === f.id ? 'on' : ''}`}
              onClick={() => {
                setFolder(f.id);
                setQ('');
                if (inputRef.current) inputRef.current.focus();
              }}
            >
              {f.id ? (f.emoji ? `${f.emoji} ` : '📁 ') : ''}
              {f.name}
            </button>
          ))}
          {!shownFolders.length && <small className="kbt-none">{tx('Nenhuma pasta com esse nome.')}</small>}
        </div>
        <div className="kbt-label">{nq ? tx('Quadros encontrados') : tx('Quadro em “{folder}”', { folder: folderName(folder) })}</div>
        <div className="kbt-list">
          {!nq && (
            <button type="button" className="kbt-item kbt-new" onClick={() => onPick({ type: 'new', folderId: folder })}>
              <span className="kbt-ico">＋</span>
              <span className="kbt-text">
                <b>{tx('Novo quadro com esta nota')}</b>
                <small>{newHint || tx('A nota vira um quadro novo nesta pasta.')}</small>
              </span>
            </button>
          )}
          {shownBoards.map((b) => (
            <button key={b.id} type="button" className="kbt-item" onClick={() => onPick({ type: 'board', boardId: b.id })}>
              <span className="kbt-ico"><ToolIcon id="K" size={14} /></span>
              <span className="kbt-text">
                <b>{b.title || tx('Quadro')}</b>
                <small>
                  {nq ? `${folderName(b.folderId || null)} · ` : ''}
                  {has(b) ? tx('a nota já está aqui') : tx('entra em “{v1}”', { v1: ((b.groups || [])[0] || {}).name || tx('Ideias') })}
                </small>
              </span>
            </button>
          ))}
          {nq && !shownBoards.length && <div className="kbt-none">{tx('Nenhum quadro encontrado.')}</div>}
          {!nq && !shownBoards.length && <div className="kbt-none">{tx('Esta pasta ainda não tem quadros.')}</div>}
        </div>
      </div>
    </div>,
    document.body
  );
}
