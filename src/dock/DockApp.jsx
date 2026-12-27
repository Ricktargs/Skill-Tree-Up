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
import { installUndoKeys } from './undoKeys.js';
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
import { tx } from '../i18n/index.jsx';
import { useActiveProfileId } from '../shared/activeProfile.js';
import { DOCK_KIND, dockBack, startDockWatch } from '../shared/dockWindows.js';
import { setNotesPanelOpen, useNotesPanelOpen } from '../shared/notesPanel.js';
import { setKanbanOpen, useKanbanOpen } from '../shared/kanbanPanel.js';
import { installQuadroKeyGate, setQuadroOpen, useQuadroOpen } from '../shared/quadroPanel.js';
import { setOrganizadorOpen, useOrganizadorOpen } from '../shared/organizadorPanel.js';
import { publishAppData, setBridgeActions } from '../shared/appBridge.js';
import { setRotinasOpen, useRotinasOpen } from '../rotinas/rotinasStore.js';
import { dockCall, setDockHandler } from '../shared/dockWindows.js';

const NotesPanel = lazy(() => import('../modes/neuronios/NotesPanel.jsx'));
const DockNote = lazy(() => import('./DockNote.jsx'));
const QuadroDigital = lazy(() => import('../modes/quadro/QuadroDigital.jsx'));
const Organizador = lazy(() => import('../modes/organizador/Organizador.jsx'));
const DockTasks = lazy(() => import('./DockModals.jsx').then((m) => ({ default: m.DockTasks })));
const DockFlash = lazy(() => import('./DockModals.jsx').then((m) => ({ default: m.DockFlash })));
const RotinasWindow = lazy(() => import('../rotinas/RotinasWindow.jsx'));

// 🌉 ponte com a janela principal: os dados do App chegam por aqui e as ações
// (marcar tarefa, dar XP, abrir missões…) vão para lá
setDockHandler('appdata', (d) => d && publishAppData(d));
const BRIDGE = ['toggleTask', 'addTask', 'goToTask', 'completeMission', 'openMissions', 'grantXp', 'grantDiamonds', 'focusPomodoro'];
setBridgeActions(Object.fromEntries(BRIDGE.map((n) => [n, (...a) => (dockCall('bridge', n, ...a), true)])));
setBridgeActions({
  playSound: () => {},
  getSkills: () => []
});
// P (Pomodoro) dentro do Quadro solto: abre na janela principal
window.addEventListener('orbe-open-pomodoro', () => dockCall('openPomodoro'));
const Kanban = lazy(() => import('../modes/neuronios/Kanban.jsx'));

startDockWatch();
if (DOCK_KIND !== 'quadro') installUndoKeys(); // (o Quadro tem o desfazer dele)
if (DOCK_KIND === 'notes') setNotesPanelOpen(true);
if (DOCK_KIND === 'kanban') setKanbanOpen(true);
if (DOCK_KIND === 'quadro') {
  installQuadroKeyGate(); // com o quadro, o teclado é dele
  setQuadroOpen(true);
}
if (DOCK_KIND === 'organizador') setOrganizadorOpen(true);
if (DOCK_KIND === 'rotinas') setRotinasOpen(true);
document.documentElement.classList.add('orbe-dock', `orbe-dock-${DOCK_KIND}`);

export default function DockApp() {
  const pid = useActiveProfileId();
  const notesOpen = useNotesPanelOpen();
  const kanbanOpen = useKanbanOpen();
  const quadroOpen = useQuadroOpen();
  const organizadorOpen = useOrganizadorOpen();
  const rotinasOpen = useRotinasOpen();
  const isNote = String(DOCK_KIND).startsWith('note-');
  // Tarefas e Flashcards cuidam do próprio "fechou → volta" (DockModals.jsx)
  const open =
    isNote || DOCK_KIND === 'tasks' || DOCK_KIND === 'flash'
      ? true
      : { notes: notesOpen, kanban: kanbanOpen, quadro: quadroOpen, organizador: organizadorOpen, rotinas: rotinasOpen }[DOCK_KIND];
  const NAMES = { notes: 'Notas', kanban: 'Kanban', quadro: 'Quadro Digital', organizador: 'Organizador', tasks: 'Tarefas', flash: 'Flashcards', rotinas: 'Rotinas' };
  useEffect(() => {
    if (!isNote) document.title = `${tx(NAMES[DOCK_KIND])} · ORBE-G`;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir
  }, [isNote]);
  // o ✕ de dentro da janela (fechar as Notas / o Kanban) = voltar para o programa
  useEffect(() => {
    if (!open) dockBack();
  }, [open]);
  return (
    <LanguageProvider>
      <SafeBoundary name={isNote ? 'A nota' : NAMES[DOCK_KIND] || 'A janela'}>
        <Suspense fallback={<div className="dock-wait">⏳</div>}>
          {DOCK_KIND === 'notes' && open && <NotesPanel key={pid} />}
          {DOCK_KIND === 'kanban' && open && <Kanban key={pid} />}
          {isNote && <DockNote key={pid} id={DOCK_KIND.slice(5)} />}
          {DOCK_KIND === 'quadro' && open && <QuadroDigital key={pid} />}
          {DOCK_KIND === 'organizador' && open && <Organizador key={pid} />}
          {DOCK_KIND === 'tasks' && <DockTasks key={pid} />}
          {DOCK_KIND === 'flash' && <DockFlash key={pid} />}
          {DOCK_KIND === 'rotinas' && open && <RotinasWindow key={pid} pid={pid} playSound={() => {}} onClose={() => setRotinasOpen(false)} />}
        </Suspense>
      </SafeBoundary>
      <DialogHost />
    </LanguageProvider>
  );
}
