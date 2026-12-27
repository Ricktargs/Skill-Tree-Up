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
import { canDock, dockOut } from '../../shared/dockWindows.js';
import { tx } from '../../i18n/index.jsx';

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
    let last = null;
    document.body.classList.add('fw-dragging');
    const move = (ev) => {
      last = ev;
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
    const up = (ev) => {
      document.body.classList.remove('fw-dragging');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      // 🪟 soltou a barra FORA do programa: a nota vira uma janela do Windows ali
      const p = ev && Number.isFinite(ev.clientX) ? ev : last;
      if (mode === 'move' && note && canDock() && p && (p.clientX < 0 || p.clientY < 0 || p.clientX > window.innerWidth || p.clientY > window.innerHeight)) {
        dockOut(`note-${note.id}`, { x: p.screenX - (sx - base.left), y: p.screenY - (sy - base.top), width: base.width, height: base.height });
      }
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
      aria-label={note ? note.title || tx('Nota') : tx('Nota')}
    >
      <div className="nw-head" onPointerDown={(e) => drag(e, 'move')}>
        <span className="nw-title">
          {note && !locked && <NoteIcon note={note} />} {note ? (locked ? tx('🔒 Nota bloqueada') : note.title || tx('Sem título')) : tx('Nota apagada')}
        </span>
        {note && canDock() && (
          <button
            type="button"
            className="nw-btn"
            title={tx('Soltar no desktop (ou arraste a barra para fora do programa)')}
            aria-label={tx('Soltar no desktop')}
            onClick={() => {
              sfx.play('open');
              dockOut(`note-${note.id}`, { x: window.screenX + win.left, y: window.screenY + win.top, width: win.width, height: win.height });
            }}
          >
            <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
              <path d="M9 4H4.5A1.5 1.5 0 0 0 3 5.5v10A1.5 1.5 0 0 0 4.5 17h10a1.5 1.5 0 0 0 1.5-1.5V11M12 3h5v5M17 3l-7 7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
        {note && (
          <button
            type="button"
            className="nw-btn"
            title={tx('Abrir no editor de notas')}
            onClick={() => {
              sfx.play('open');
              openNoteInPanel(note.id);
              closeNoteWindow(win.key);
            }}
          >
            ↗
          </button>
        )}
        <button type="button" className="nw-btn" data-tk="Fechar" title={tx('Fechar esta janela')} aria-label={tx('Fechar')} onClick={close}>
          ✕
        </button>
      </div>
      <div className="nw-body">
        {!note ? (
          <p className="nw-empty">{tx('Esta nota não existe mais.')}</p>
        ) : locked ? (
          <p className="nw-empty">{tx('Esta nota tem senha. Abra no editor de notas (↗) para desbloquear.')}</p>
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
