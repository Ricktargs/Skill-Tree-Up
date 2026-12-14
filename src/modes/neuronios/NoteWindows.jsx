// =========================================================
// JANELAS EXTRAS DE NOTA (Shift + clique) — ver shared/noteWindows.js
// =========================================================
import React from 'react';
import '../arvore/App.css';
import '../arvore/ui.css';
import './neuronios.css';
import './notesPanel.css';
import './noteWindows.css';
import { NeuronEditor } from './Editor.jsx';
import NoteIcon from './NoteIcon.jsx';
import { useNeuronios } from './store.js';
import { useUiTheme } from '../../shared/uiTheme.js';
import { closeNoteWindow, isNewWindowClick, openNoteWindow, updateNoteWindow, useNoteWindows } from '../../shared/noteWindows.js';
import { openNoteInPanel } from '../../shared/notesPanel.js';
import { noteLocker, useLocks } from '../../shared/locks.js';
import { sfx } from '../arvore/lib/sound.js';

function NoteWindow({ win, store, dark }) {
  const note = store.byId.get(win.id);
  const lockNote = note && note.pageOf ? store.byId.get(note.pageOf.noteId) || note : note; // espelho de página: vale o cadeado da dona
  const locked = lockNote ? noteLocker(lockNote, store.folders || []) : null;

  const drag = (e, mode) => {
    if (e.button !== 0) return;
    if (mode === 'move' && e.target.closest('button, input, textarea, [contenteditable="true"]')) return;
    e.preventDefault();
    const sx = e.clientX;
    const sy = e.clientY;
    const base = { ...win };
    document.body.classList.add('fw-dragging');
    const move = (ev) => {
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      const W = window.innerWidth;
      const H = window.innerHeight;
      if (mode === 'move') {
        updateNoteWindow(win.key, {
          left: Math.max(-base.width + 120, Math.min(W - 120, base.left + dx)),
          top: Math.max(0, Math.min(H - 48, base.top + dy))
        });
      } else {
        updateNoteWindow(win.key, { width: Math.max(320, Math.min(W, base.width + dx)), height: Math.max(260, Math.min(H, base.height + dy)) });
      }
    };
    const up = () => {
      document.body.classList.remove('fw-dragging');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const close = () => {
    sfx.play('tick');
    closeNoteWindow(win.key);
  };

  return (
    <div
      className={`arvore-root nr-root floating-window nw-win ${dark ? 'dark-mode' : ''}`}
      data-key={win.key}
      style={{ left: win.left, top: win.top, width: win.width, height: win.height }}
      role="dialog"
      aria-label={note ? note.title || 'Nota' : 'Nota'}
    >
      <div className="nw-head" onPointerDown={(e) => drag(e, 'move')}>
        <span className="nw-title">
          {note && !locked && <NoteIcon note={note} />} {note ? (locked ? '🔒 Nota bloqueada' : note.title || 'Sem título') : 'Nota apagada'}
        </span>
        {note && (
          <button
            type="button"
            className="nw-btn"
            title="Abrir no editor de notas"
            onClick={() => {
              sfx.play('open');
              openNoteInPanel(note.id);
              closeNoteWindow(win.key);
            }}
          >
            ↗
          </button>
        )}
        <button type="button" className="nw-btn" title="Fechar esta janela" aria-label="Fechar" onClick={close}>
          ✕
        </button>
      </div>
      <div className="nw-body">
        {!note ? (
          <p className="nw-empty">Esta nota não existe mais.</p>
        ) : locked ? (
          <p className="nw-empty">Esta nota tem senha. Abra no editor de notas (↗) para desbloquear.</p>
        ) : (
          <NeuronEditor
            key={note.id}
            note={note}
            store={store}
            onOpen={(id, _ctrl, ev) => {
              sfx.play('open');
              // Shift + clique num link: outra janela; clique normal: troca a nota desta janela
              if (isNewWindowClick(ev)) openNoteWindow(id);
              else updateNoteWindow(win.key, { id });
            }}
            onDelete={(n) => {
              sfx.play('delete');
              store.deleteNote(n.id);
              closeNoteWindow(win.key);
            }}
          />
        )}
      </div>
      <span className="nw-resize" onPointerDown={(e) => drag(e, 'resize')} aria-hidden="true" />
    </div>
  );
}

export default function NoteWindows() {
  const wins = useNoteWindows();
  const store = useNeuronios();
  const dark = useUiTheme().dark;
  useLocks();
  if (!wins.length) return null;
  return wins.map((w) => <NoteWindow key={w.key} win={w} store={store} dark={dark} />);
}
