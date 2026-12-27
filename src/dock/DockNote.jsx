// =========================================================
// 🪟 UMA NOTA SOLTA NO DESKTOP (#dock=note-<id>)
// A mesma janela extra de nota (Shift + clique), ocupando uma janela do
// Windows: o mesmo editor, as mesmas páginas. Clicar num link troca a nota
// desta janela (Shift + clique: também, aqui é uma janela só).
// =========================================================
import React, { useEffect, useState } from 'react';
import '../modes/arvore/App.css';
import '../modes/arvore/ui.css';
import '../modes/neuronios/neuronios.css';
import '../modes/neuronios/notesPanel.css';
import '../modes/neuronios/noteWindows.css';
import { NeuronEditor } from '../modes/neuronios/Editor.jsx';
import NoteIcon from '../modes/neuronios/NoteIcon.jsx';
import { useNeuronios } from '../modes/neuronios/store.js';
import { useUiTheme } from '../shared/uiTheme.js';
import { noteLocker, useLocks } from '../shared/locks.js';
import WindowSizes from '../shared/WindowSizes.jsx';
import { DOCK_KIND, dockBack } from '../shared/dockWindows.js';
import { sfx } from '../modes/arvore/lib/sound.js';
import { tx } from '../i18n/index.jsx';

export default function DockNote({ id: firstId }) {
  const store = useNeuronios();
  const dark = useUiTheme().dark;
  useLocks();
  const [id, setId] = useState(firstId);
  const note = store.byId.get(id);
  const lockNote = note && note.pageOf ? store.byId.get(note.pageOf.noteId) || note : note;
  const locked = lockNote ? noteLocker(lockNote, store.folders || []) : null;
  useEffect(() => {
    document.title = `${note ? note.title || tx('Sem título') : tx('Nota')} · ORBE-G`;
  }, [note]);

  return (
    <div className={`arvore-root nr-root nw-win nw-dock ${dark ? 'dark-mode' : ''}`} role="dialog" aria-label={note ? note.title || tx('Nota') : tx('Nota')}>
      <div className="nw-head">
        <span className="nw-title">
          {note && !locked && <NoteIcon note={note} />} {note ? (locked ? tx('🔒 Nota bloqueada') : note.title || tx('Sem título')) : tx('Nota apagada')}
        </span>
        <WindowSizes dockKind={DOCK_KIND} />
        <button type="button" className="nw-btn" data-tk="Fechar" title={tx('Voltar para dentro do programa')} aria-label={tx('Fechar')} onClick={dockBack}>
          ✕
        </button>
      </div>
      <div className="nw-body">
        {!note ? (
          <p className="nw-empty">{tx('Esta nota não existe mais.')}</p>
        ) : locked ? (
          <p className="nw-empty">{tx('Esta nota tem senha. Abra no editor de notas do programa para desbloquear.')}</p>
        ) : (
          <NeuronEditor
            key={note.id}
            note={note}
            store={store}
            onOpen={(next) => {
              sfx.play('open');
              setId(next);
            }}
            onDelete={(n) => {
              sfx.play('delete');
              store.deleteNote(n.id);
              dockBack();
            }}
          />
        )}
      </div>
    </div>
  );
}
