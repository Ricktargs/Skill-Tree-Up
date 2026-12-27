import React, { Suspense, lazy, useEffect } from 'react';
import './ModeSwitcher.css';
import App from '../App.jsx';
import { MODES, setMode, useMode } from './modeState.js';
import { DialogHost } from '../shared/Dialog.jsx';
import SafeBoundary from '../shared/SafeBoundary.jsx';
import { CloudBanner } from '../shared/cloud/CloudPanel.jsx';
import { useActiveProfileId } from '../shared/activeProfile.js';
import { setNotesPanelOpen, useNotesPanelOpen } from '../shared/notesPanel.js';
import { onDock, startDockWatch, useDocked } from '../shared/dockWindows.js';
import { setKanbanOpen, toggleKanban, useKanbanOpen } from '../shared/kanbanPanel.js';
import { setQuadroOpen, toggleQuadro, useQuadroOpen } from '../shared/quadroPanel.js';
import { setOrganizadorOpen, toggleOrganizador, useOrganizadorOpen } from '../shared/organizadorPanel.js';
import { toggleVideogame, useVideogameOpen } from '../shared/videogamePanel.js';
import { toggleProgressPanel, useProgressPanel } from '../shared/progressPanel.js';
import { closeNoteWindow, noteWindowsList, openNoteWindow, useNoteWindows } from '../shared/noteWindows.js';
import { useQuadroRefs } from '../shared/quadroRefs.js';
import { sfx } from './arvore/lib/sound.js';
import { tx, useLanguage } from '../i18n/index.jsx';
import ToolIcon from '../shared/ToolIcon.jsx';
import { useMobile } from '../shared/MobileHub.jsx';

// A Árvore só carrega quando for aberta (e sai da memória ao trocar de modo)
const ArvoreApp = lazy(() => import('./arvore/App.jsx'));
const NeuroniosApp = lazy(() => import('./neuronios/Neuronios.jsx'));
// Editor de notas (✏️): só carrega quando é aberto
const NotesPanel = lazy(() => import('./neuronios/NotesPanel.jsx'));
// Kanban (K): quadros com as notas, só no modo Neurônios
const KanbanPage = lazy(() => import('./neuronios/Kanban.jsx'));
// Quadro Digital (Q): tela infinita
const QuadroDigital = lazy(() => import('./quadro/QuadroDigital.jsx'));
// Organizador (O): semana, mês, rotina, dinheiro e planilhas
const Organizador = lazy(() => import('./organizador/Organizador.jsx'));
// Jogos (🎮): palavras e estudo
const Videogame = lazy(() => import('./jogos/Videogame.jsx'));
// 🏆 Conquistas e 📈 Estatísticas
const Progresso = lazy(() => import('./progresso/Progresso.jsx'));
// Janelas extras de nota (Shift + clique numa nota)
const NoteWindows = lazy(() => import('./neuronios/NoteWindows.jsx'));
// Referências do Quadro (R): flutuam por todo o programa
const QuadroRefs = lazy(() => import('./quadro/References.jsx'));

const isTyping = (el) =>
  el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);

// 🪟 Notas e Kanban soltos no desktop: ao soltar, a de dentro fecha; ao voltar, abre de novo
onDock('notes', { out: () => setNotesPanelOpen(false), back: () => setNotesPanelOpen(true) });
onDock('kanban', { out: () => setKanbanOpen(false), back: () => setKanbanOpen(true) });
onDock('quadro', { out: () => setQuadroOpen(false), back: () => setQuadroOpen(true) });
onDock('organizador', { out: () => setOrganizadorOpen(false), back: () => setOrganizadorOpen(true) });
onDock('note', {
  out: (id) => noteWindowsList().filter((w) => w.id === id).forEach((w) => closeNoteWindow(w.key)),
  back: (id) => id && openNoteWindow(id)
});
startDockWatch();

export default function ModeRoot() {
  const mode = useMode();
  const { lang } = useLanguage();
  const profileId = useActiveProfileId();
  const notesOpen = useNotesPanelOpen();
  const kanbanOpen = useKanbanOpen();
  // 🪟 soltas no desktop: não aparecem aqui dentro
  const notesDocked = useDocked('notes');
  const kanbanDocked = useDocked('kanban');
  const quadroOpen = useQuadroOpen();
  const organizadorOpen = useOrganizadorOpen();
  const quadroDocked = useDocked('quadro');
  const organizadorDocked = useDocked('organizador');
  const videogameOpen = useVideogameOpen();
  const progressPanel = useProgressPanel();
  const noteWins = useNoteWindows();
  const quadroRefs = useQuadroRefs();

  // Título da aba conforme o projeto aberto
  useEffect(() => {
    const m = MODES.find((x) => x.id === mode);
    if (m) document.title = `${tx(m.title)} · ORBE-G`;
  }, [mode, lang]);

  // Deixa os modos e as janelas já carregados (trocar de modo ou abrir o
  // Kanban/notas não passa pela tela de "carregando", que piscava)
  useEffect(() => {
    const t = setTimeout(() => {
      [() => import('./neuronios/Kanban.jsx'), () => import('./neuronios/NotesPanel.jsx'), () => import('./neuronios/Neuronios.jsx'), () => import('./arvore/App.jsx')].reduce(
        (p, load) => p.then(() => load().catch(() => {})),
        Promise.resolve()
      )
        // e o cenário do Santuário já desenhado, em segundo plano (entrar lá travava)
        .then(() => import('./arvore/components/prewarm.js').then((m) => m.prewarmSanctuary()))
        .catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, []);

  // 🏆 conquistas: confere sozinho quando algo muda (desbloqueia e dá tickets)
  useEffect(() => {
    import('./progresso/achievements.js').then((m) => m.installAchievementWatcher()).catch(() => {});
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
      <SafeBoundary name={tx('O programa')}>
        <App />
      </SafeBoundary>

      {mode === 'arvore' && (
        <SafeBoundary name={tx('A Árvore')}>
          <Suspense fallback={<div className="mode-loading" />}>
            <ArvoreApp key={profileId} />
          </Suspense>
        </SafeBoundary>
      )}

      {mode === 'neuronios' && (
        <SafeBoundary name={tx('Os Neurônios')}>
          <Suspense fallback={<div className="mode-loading" />}>
            <NeuroniosApp key={profileId} />
          </Suspense>
        </SafeBoundary>
      )}

      {kanbanOpen && !kanbanDocked && (
        // sem tela de "carregando" (era ela que piscava branca): a janela aparece em seguida
        <SafeBoundary name={tx('O Kanban')}>
          <Suspense fallback={null}>
            <KanbanPage key={profileId} />
          </Suspense>
        </SafeBoundary>
      )}

      {quadroRefs.length > 0 && (
        <SafeBoundary name={tx('As referências do Quadro')}>
          <Suspense fallback={null}>
            <QuadroRefs key={profileId} />
          </Suspense>
        </SafeBoundary>
      )}

      {noteWins.length > 0 && (
        <SafeBoundary name="As notas soltas">
          <Suspense fallback={null}>
            <NoteWindows key={profileId} />
          </Suspense>
        </SafeBoundary>
      )}

      {organizadorOpen && !organizadorDocked && (
        <SafeBoundary name="O Organizador">
          <Suspense fallback={null}>
            <Organizador key={profileId} />
          </Suspense>
        </SafeBoundary>
      )}

      {quadroOpen && !quadroDocked && (
        <SafeBoundary name="O Quadro Digital">
          <Suspense fallback={null}>
            <QuadroDigital key={profileId} />
          </Suspense>
        </SafeBoundary>
      )}

      {notesOpen && !notesDocked && (
        <SafeBoundary name="As notas">
          <Suspense fallback={null}>
            <NotesPanel key={profileId} />
          </Suspense>
        </SafeBoundary>
      )}

      {videogameOpen && (
        <SafeBoundary name="Os Jogos">
          <Suspense fallback={null}>
            <Videogame key={profileId} />
          </Suspense>
        </SafeBoundary>
      )}

      {progressPanel && (
        <SafeBoundary name="O Progresso">
          <Suspense fallback={null}>
            <Progresso key={profileId} />
          </Suspense>
        </SafeBoundary>
      )}

      <ModeSwitcher mode={mode} kanbanOpen={kanbanOpen} quadroOpen={quadroOpen} organizadorOpen={organizadorOpen} videogameOpen={videogameOpen} progressPanel={progressPanel} />
      <CloudBanner />
      <DialogHost />
    </>
  );
}

function ModeSwitcher({ mode, kanbanOpen, quadroOpen, organizadorOpen, videogameOpen, progressPanel }) {
  useLanguage();
  const mobile = useMobile();
  return (
    <nav className={`mode-switcher on-${mode}`} aria-label={tx('Trocar de projeto')}>
      {/* Ferramentas (em todos os modos): O Organizador · K Kanban · Q Quadro Digital.
          Um grupo próprio à esquerda da barra, com a mesma cara dela;
          a que estiver aberta fica acesa. */}
      <div className="mode-tools" role="group" aria-label={tx('Ferramentas')}>
        {[
          // PC e tablet: o Organizador fica no calendário do canto (Habilidades) e na tecla O.
          // No celular o botão continua (escondido): a tela inicial aperta ele.
          ...(mobile ? [['O', 'Organizador', organizadorOpen, toggleOrganizador, 'mode-planilha']] : []),
          ['K', 'Kanban', kanbanOpen, toggleKanban, 'mode-kanban'],
          ['Q', 'Quadro Digital', quadroOpen, toggleQuadro, 'mode-quadro']
        ].map(([key, name, on, toggle, cls]) => (
          <button
            key={key}
            type="button"
            className={`mode-tool ${cls} ${on ? 'active' : ''}`}
            onClick={() => {
              sfx.play('tick');
              toggle();
            }}
            title={`${tx(name)} (${key})`}
            aria-label={`${tx(name)} (${key})`}
            aria-pressed={on}
          >
            <ToolIcon id={key} />
          </button>
        ))}
      </div>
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
      {/* Do outro lado, ao lado do Santuário: 🎮 Videogame + dois lugares para o que vier */}
      <div className="mode-tools mode-tools-right" role="group" aria-label={tx('Diversão')}>
        <button
          type="button"
          className={`mode-tool mode-videogame ${videogameOpen ? 'active' : ''}`}
          onClick={() => {
            sfx.play('tick');
            toggleVideogame();
          }}
          title={tx('Jogos: palavras e estudo')}
          aria-label={tx('Jogos')}
          aria-pressed={videogameOpen}
        >
          <ToolIcon id="game" />
        </button>
        {[
          ['conquistas', 'trophy', 'Conquistas'],
          ['estatisticas', 'stats', 'Estatísticas']
        ].map(([id, icon, name]) => (
          <button
            key={id}
            type="button"
            className={`mode-tool mode-progress mode-${id} ${progressPanel === id ? 'active' : ''}`}
            onClick={() => {
              sfx.play('tick');
              toggleProgressPanel(id);
            }}
            title={tx(name)}
            aria-label={tx(name)}
            aria-pressed={progressPanel === id}
          >
            <ToolIcon id={icon} />
          </button>
        ))}
      </div>
    </nav>
  );
}
