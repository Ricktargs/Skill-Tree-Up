// =========================================================
// Ícones das ferramentas (traço, herdam a cor do texto)
// O = calendário da semana (Organizador) · K = colunas (Kanban)
// Q = lousa digital (Quadro) · game / trophy / stats (lado direito da barra)
// Usados na barra de baixo e no topo das janelas de cada ferramenta.
// =========================================================
import React from 'react';

export const TOOL_PATHS = {
  O: 'M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM16 3v4M8 3v4M4 11h16M7.5 14.5h1M11.5 14.5h1M15.5 14.5h1M7.5 17.5h1M11.5 17.5h1',
  K: 'M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 3v18M15 3v18',
  Q: 'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM8 21l2-4M16 21l-2-4M7 9h6M7 12h4M15.5 12.5l2-3',
  game: 'M6 9a4 4 0 0 0-4 4v2a3 3 0 0 0 5.4 1.8L9 15h6l1.6 1.8A3 3 0 0 0 22 15v-2a4 4 0 0 0-4-4zM7 11v3M5.5 12.5h3M15 12h.01M18 12h.01',
  trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M7 6H4',
  stats: 'M4 19h16M4 15l4-4 4 3 6-7M14 7h4v4',
  // extras das notas
  download: 'M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M7 11l5 5 5-5M12 4v12',
  image: 'M15 8h.01M3 6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM3 16l5-5c.9-.9 2.1-.9 3 0l5 5M14 14l1-1c.9-.9 2.1-.9 3 0l3 3',
  avatar: 'M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 10m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M6.2 18.8a4 4 0 0 1 3.8-2.8h4a4 4 0 0 1 3.8 2.8',
  trash: 'M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3',
  link: 'M9 15l6-6M11 6l.5-.5a5 5 0 0 1 7 7l-.5.5M13 18l-.4.5a5 5 0 0 1-7-7l.5-.5',
  tag: 'M7.5 7.5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0M3 6v5.2c0 .5.2 1 .6 1.4l8.7 8.7c.8.8 2 .8 2.8 0l5.2-5.2c.8-.8.8-2 0-2.8L11.6 4.6C11.2 4.2 10.7 4 10.2 4H5a2 2 0 0 0-2 2',
  sword: 'M20 4v5l-9 7l-4 4l-3-3l4-4l7-9zM6.5 11.5l6 6',
  text: 'M4 6h16M4 12h10M4 18h14',
  width: 'M4 12h16M7 9l-3 3 3 3M17 9l3 3-3 3M4 4v16M20 4v16'
};

export default function ToolIcon({ id, size = 17, stroke = 2.2, className = '' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={TOOL_PATHS[id]} />
    </svg>
  );
}
