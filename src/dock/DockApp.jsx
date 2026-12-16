// =========================================================
// 🪟 JANELA SOLTA DAS NOTAS / DO KANBAN (#dock=notes | #dock=kanban)
// É o MESMO editor de notas e o MESMO Kanban de dentro do programa,
// ocupando uma janela do Windows. Os dados são os mesmos (lsdb, com aviso
// entre as janelas) e as cores vêm da janela principal.
// Fechar pela barra da janela (✕ dela) → volta para dentro do programa.
// =========================================================
import { installErrorLog } from '../shared/SafeBoundary.jsx';
installErrorLog();
import { installGlobalUndo } from '../atualizacao2_0/GlobalUndo.js';
installGlobalUndo();
import { installDialogKeys, DialogHost } from '../shared/Dialog.jsx';
installDialogKeys();
import { installBlockCopy } from '../shared/blockCopy.js';
installBlockCopy();
import { installDropAnywhere } from '../shared/dropAnywhere.js';
installDropAnywhere();
import React, { Suspense, lazy, useEffect } from 'react';
import '../index.css';
import '../App.css';
import '../Responsive.css';
import '../shared/nanquim.generated.css';
import '../shared/nanquim.css';
import '../shared/light.generated.css';
import '../shared/modeThemes.css';
import '../shared/themeFixes.css';
import '../shared/lobbyPolish.css';
import '../shared/padrao.generated.css';
import '../shared/padrao.css';
import '../shared/noBlur.css';
import '../shared/brutal.css';
import '../shared/lightGradient.css';
import './dock.css';
import { installNanquimInline } from '../shared/nanquimInline.js';
installNanquimInline();
import '../shared/uiTheme.js';
import { installGemText } from '../shared/gemText.js';
installGemText();
import { installWindowManager } from '../shared/windowManager.js';
installWindowManager();
import SafeBoundary from '../shared/SafeBoundary.jsx';
import { LanguageProvider } from '../atualizacao2_0/UpIdioma.jsx';
import { useActiveProfileId } from '../shared/activeProfile.js';
import { DOCK_KIND, dockBack, startDockWatch } from '../shared/dockWindows.js';
import { setNotesPanelOpen, useNotesPanelOpen } from '../shared/notesPanel.js';
import { setKanbanOpen, useKanbanOpen } from '../shared/kanbanPanel.js';

const NotesPanel = lazy(() => import('../modes/neuronios/NotesPanel.jsx'));
const Kanban = lazy(() => import('../modes/neuronios/Kanban.jsx'));

startDockWatch();
if (DOCK_KIND === 'notes') setNotesPanelOpen(true);
if (DOCK_KIND === 'kanban') setKanbanOpen(true);
document.documentElement.classList.add('orbe-dock', `orbe-dock-${DOCK_KIND}`);

export default function DockApp() {
  const pid = useActiveProfileId();
  const notesOpen = useNotesPanelOpen();
  const kanbanOpen = useKanbanOpen();
  const open = DOCK_KIND === 'notes' ? notesOpen : kanbanOpen;
  useEffect(() => {
    document.title = `${DOCK_KIND === 'notes' ? 'Notas' : 'Kanban'} · ORBE-G`;
  }, []);
  // o ✕ de dentro da janela (fechar as Notas / o Kanban) = voltar para o programa
  useEffect(() => {
    if (!open) dockBack();
  }, [open]);
  return (
    <LanguageProvider>
      <SafeBoundary name={DOCK_KIND === 'notes' ? 'As notas' : 'O Kanban'}>
        <Suspense fallback={<div className="dock-wait">⏳</div>}>
          {DOCK_KIND === 'notes' && open && <NotesPanel key={pid} />}
          {DOCK_KIND === 'kanban' && open && <Kanban key={pid} />}
        </Suspense>
      </SafeBoundary>
      <DialogHost />
    </LanguageProvider>
  );
}
