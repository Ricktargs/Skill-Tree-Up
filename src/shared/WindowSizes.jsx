import './WindowSizes.css';
import { useEffect, useState } from 'react';
import { DOCK_KIND, canDock, dockBack, dockOut } from './dockWindows.js';
import { tx } from '../i18n/index.jsx';

// =========================================================
// Botões de tamanho da janela: Pequena · Grande · Tela cheia
// (editor de notas ✏️ e Kanban K)
// =========================================================
const ICONS = {
  small: (
    <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
      <rect x="2.5" y="3.5" width="15" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.5" />
      <rect x="10" y="9.5" width="6" height="5.5" rx="1" fill="currentColor" />
    </svg>
  ),
  large: (
    <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
      <rect x="2.5" y="3.5" width="15" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.5" />
      <rect x="4.5" y="5.5" width="11" height="9" rx="1" fill="currentColor" />
    </svg>
  ),
  full: (
    <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
      <path d="M3 7.5V3h4.5M17 7.5V3h-4.5M3 12.5V17h4.5M17 12.5V17h-4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
};

const DOCK_OUT = (
  <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
    <path d="M9 4H4.5A1.5 1.5 0 0 0 3 5.5v10A1.5 1.5 0 0 0 4.5 17h10a1.5 1.5 0 0 0 1.5-1.5V11M12 3h5v5M17 3l-7 7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const DOCK_IN = (
  <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
    <path d="M9 4H4.5A1.5 1.5 0 0 0 3 5.5v10A1.5 1.5 0 0 0 4.5 17h10a1.5 1.5 0 0 0 1.5-1.5V11M17 3l-7 7M10 5v5h5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** dockKind ('notes' | 'kanban'): mostra o botão de soltar no desktop (app de PC) */
export default function WindowSizes({ view, onChange, fullLabel = 'Tela cheia (Ctrl+Shift+F)', dockKind = null }) {
  const labels = { small: 'Janela pequena', large: 'Janela grande', full: fullLabel };
  // 🪟 esta janela está solta no desktop: tela cheia (F11) e voltar para o programa
  if (dockKind && DOCK_KIND === dockKind) return <DockButtons />;
  return (
    <div className="win-sizes" role="group" aria-label={tx('Tamanho da janela')}>
      {dockKind && canDock() && (
        <button
          type="button"
          className="win-size win-dock"
          onClick={(e) => {
            const panel = e.currentTarget.closest('.np-panel, .kb-root, .qd-root, .og-root, .modal-window');
            const r = panel ? panel.getBoundingClientRect() : null;
            dockOut(dockKind, r ? { x: window.screenX + r.left, y: window.screenY + r.top, width: r.width, height: r.height } : {});
          }}
          title={tx('Soltar no desktop (ou arraste a barra de cima para fora do programa)')}
          aria-label={tx('Soltar no desktop')}
        >
          {DOCK_OUT}
        </button>
      )}
      {['small', 'large', 'full'].map((m) => (
        <button key={m} type="button" className={`win-size ${view === m ? 'on' : ''}`} onClick={() => onChange(m)} title={tx(labels[m])} aria-label={tx(labels[m])} aria-pressed={view === m}>
          {ICONS[m]}
        </button>
      ))}
    </div>
  );
}

// janela solta: ⛶ tela cheia (ou F11) e ↩ voltar para dentro do programa
// (no app de PC é a tela cheia da janela do Windows; no navegador, a do navegador)
const deskDock = () => (window.orbeDesktop && window.orbeDesktop.dock) || null;
const isFull = () => Boolean(document.fullscreenElement);
const toggleFull = async (set) => {
  const d = deskDock();
  if (d && d.fullscreen) {
    set(Boolean(await d.fullscreen()));
    return;
  }
  if (isFull()) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen().catch(() => {});
};
function DockButtons() {
  const [full, setFull] = useState(isFull);
  useEffect(() => {
    const d = deskDock();
    if (d && d.isFullscreen) d.isFullscreen().then((v) => setFull(Boolean(v)));
    const on = () => !deskDock() && setFull(isFull());
    const key = (e) => {
      if (e.key !== 'F11') return;
      e.preventDefault();
      toggleFull(setFull);
    };
    document.addEventListener('fullscreenchange', on);
    window.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('fullscreenchange', on);
      window.removeEventListener('keydown', key);
    };
  }, []);
  return (
    <div className="win-sizes" role="group" aria-label={tx('Janela solta')}>
      <button
        type="button"
        className={`win-size ${full ? 'on' : ''}`}
        onClick={() => toggleFull(setFull)}
        title={full ? tx('Sair da tela cheia (F11)') : tx('Tela cheia (F11)')}
        aria-label={full ? tx('Sair da tela cheia') : tx('Tela cheia')}
        aria-pressed={full}
      >
        {ICONS.full}
      </button>
      <button type="button" className="win-size win-dock" onClick={dockBack} title={tx('Voltar para dentro do programa')} aria-label={tx('Voltar para dentro do programa')}>
        {DOCK_IN}
      </button>
    </div>
  );
}

/** Só o botão de soltar no desktop (Tarefas, Flashcards…); na janela solta: tela cheia + voltar */
export function DockToggle({ kind, className = '' }) {
  if (DOCK_KIND === kind) return <DockButtons />;
  if (!canDock()) return null;
  return (
    <button
      type="button"
      className={`win-size win-dock ${className}`}
      onClick={(e) => {
        const panel = e.currentTarget.closest('.modal-window, .np-panel, .kb-root, .qd-root, .og-root');
        const r = panel ? panel.getBoundingClientRect() : null;
        dockOut(kind, r ? { x: window.screenX + r.left, y: window.screenY + r.top, width: r.width, height: r.height } : {});
      }}
      title={tx('Soltar no desktop (ou arraste a janela para fora do programa)')}
      aria-label={tx('Soltar no desktop')}
    >
      {DOCK_OUT}
    </button>
  );
}
