import React, { Suspense, lazy, useEffect } from 'react';
import './ModeSwitcher.css';
import App from '../App.jsx';
import { MODES, setMode, useMode } from './modeState.js';
import { DialogHost } from '../shared/Dialog.jsx';
import { useActiveProfileId } from '../shared/activeProfile.js';
import { useNotesPanelOpen } from '../shared/notesPanel.js';
import { toggleKanban, useKanbanOpen } from '../shared/kanbanPanel.js';
import { toggleQuadro, useQuadroOpen } from '../shared/quadroPanel.js';
import { togglePlanilha, usePlanilhaOpen } from '../shared/planilhaPanel.js';
import { useNoteWindows } from '../shared/noteWindows.js';
import { useQuadroRefs } from '../shared/quadroRefs.js';
import { sfx } from './arvore/lib/sound.js';
import { tx, useLanguage } from '../i18n/index.jsx';

// A Árvore só carrega quando for aberta (e sai da memória ao trocar de modo)
const ArvoreApp = lazy(() => import('./arvore/App.jsx'));
const NeuroniosApp = lazy(() => import('./neuronios/Neuronios.jsx'));
// Editor de notas (✏️): só carrega quando é aberto
const NotesPanel = lazy(() => import('./neuronios/NotesPanel.jsx'));
// Kanban (K): quadros com as notas, só no modo Neurônios
const KanbanPage = lazy(() => import('./neuronios/Kanban.jsx'));
// Quadro Digital (Q): tela infinita
const QuadroDigital = lazy(() => import('./quadro/QuadroDigital.jsx'));
// Planilhas (P): parecida com o Google Planilhas
const Planilhas = lazy(() => import('./planilha/Planilhas.jsx'));
// Janelas extras de nota (Shift + clique numa nota)
const NoteWindows = lazy(() => import('./neuronios/NoteWindows.jsx'));
// Referências do Quadro (R): flutuam por todo o programa
const QuadroRefs = lazy(() => import('./quadro/References.jsx'));

const isTyping = (el) =>
  el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);

export default function ModeRoot() {
  const mode = useMode();
  const profileId = useActiveProfileId();
  const notesOpen = useNotesPanelOpen();
  const kanbanOpen = useKanbanOpen();
  const quadroOpen = useQuadroOpen();
  const planilhaOpen = usePlanilhaOpen();
  const noteWins = useNoteWindows();
  const quadroRefs = useQuadroRefs();

  // Título da aba conforme o projeto aberto
  useEffect(() => {
    const m = MODES.find((x) => x.id === mode);
    if (m) document.title = `${m.title} · ORBE-G`;
  }, [mode]);

  // Deixa os modos e as janelas já carregados (trocar de modo ou abrir o
  // Kanban/notas não passa pela tela de "carregando", que piscava)
  useEffect(() => {
    const t = setTimeout(() => {
      [() => import('./neuronios/Kanban.jsx'), () => import('./neuronios/NotesPanel.jsx'), () => import('./neuronios/Neuronios.jsx'), () => import('./arvore/App.jsx')].reduce(
        (p, load) => p.then(() => load().catch(() => {})),
        Promise.resolve()
      );
    }, 1500);
    return () => clearTimeout(t);
  }, []);

  // Alt+1 / Alt+2 / Alt+3 trocam de modo (Neurônios, Habilidades, Santuário)
  useEffect(() => {
    const onKey = (e) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || isTyping(document.activeElement)) return;
      const index = ['1', '2', '3'].indexOf(e.key);
      if (index < 0) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setMode(MODES[index].id);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, []);

  return (
    <>
      {/* As Habilidades são a "casca" do programa: fora do modo delas,
          só as ferramentas (Perfil, Pomodoro, Tarefas, Flashcards,
          Configurações e noturno) ficam por cima da Árvore/Neurônios */}
      <App />

      {mode === 'arvore' && (
        <Suspense fallback={<div className="mode-loading" />}>
          <ArvoreApp key={profileId} />
        </Suspense>
      )}

      {mode === 'neuronios' && (
        <Suspense fallback={<div className="mode-loading" />}>
          <NeuroniosApp key={profileId} />
        </Suspense>
      )}

      {kanbanOpen && (
        // sem tela de "carregando" (era ela que piscava branca): a janela aparece em seguida
        <Suspense fallback={null}>
          <KanbanPage key={profileId} />
        </Suspense>
      )}

      {quadroRefs.length > 0 && (
        <Suspense fallback={null}>
          <QuadroRefs key={profileId} />
        </Suspense>
      )}

      {noteWins.length > 0 && (
        <Suspense fallback={null}>
          <NoteWindows key={profileId} />
        </Suspense>
      )}

      {planilhaOpen && (
        <Suspense fallback={null}>
          <Planilhas key={profileId} />
        </Suspense>
      )}

      {quadroOpen && (
        <Suspense fallback={null}>
          <QuadroDigital key={profileId} />
        </Suspense>
      )}

      {notesOpen && (
        <Suspense fallback={null}>
          <NotesPanel key={profileId} />
        </Suspense>
      )}

      <ModeSwitcher mode={mode} kanbanOpen={kanbanOpen} />
      <DialogHost />
    </>
  );
}

function ModeSwitcher({ mode, kanbanOpen }) {
  useLanguage();
  return (
    <nav className={`mode-switcher on-${mode}`} aria-label="Trocar de projeto">
      {/* K: Kanban (em todos os modos), solto à esquerda da barra */}
      <button
        type="button"
        className={`mode-btn mode-kanban ${kanbanOpen ? 'active' : ''}`}
        onClick={() => {
          sfx.play('tick');
          toggleKanban();
        }}
        title={`${tx('Kanban')} (K)`}
        aria-label={`${tx('Kanban')} (K)`}
        aria-pressed={kanbanOpen}
      >
        K
      </button>
      {/* Q: Quadro Digital (tela infinita), saindo do canto do K */}
      <button
        type="button"
        className="mode-quadro"
        onClick={() => {
          sfx.play('tick');
          toggleQuadro();
        }}
        title={`${tx('Quadro Digital')} (Q)`}
        aria-label={tx('Quadro Digital')}
      >
        Q
      </button>
      {/* P: Planilhas, saindo do canto de baixo do K */}
      <button
        type="button"
        className="mode-planilha"
        onClick={() => {
          sfx.play('tick');
          togglePlanilha();
        }}
        title={`${tx('Planilhas')} (P)`}
        aria-label={tx('Planilhas')}
      >
        P
      </button>
      {MODES.map((m, i) => (
        <button
          key={m.id}
          type="button"
          className={`mode-btn ${mode === m.id ? 'active' : ''}`}
          aria-pressed={mode === m.id}
          onClick={() => setMode(m.id)}
          title={`${tx(m.name)} (Alt+${i + 1})`}
        >
          {tx(m.name)}
        </button>
      ))}
    </nav>
  );
}
