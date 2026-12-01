import './WindowSizes.css';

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

export default function WindowSizes({ view, onChange, fullLabel = 'Tela cheia (Ctrl+Shift+F)' }) {
  const labels = { small: 'Janela pequena', large: 'Janela grande', full: fullLabel };
  return (
    <div className="win-sizes" role="group" aria-label="Tamanho da janela">
      {['small', 'large', 'full'].map((m) => (
        <button key={m} type="button" className={`win-size ${view === m ? 'on' : ''}`} onClick={() => onChange(m)} title={labels[m]} aria-label={labels[m]} aria-pressed={view === m}>
          {ICONS[m]}
        </button>
      ))}
    </div>
  );
}
