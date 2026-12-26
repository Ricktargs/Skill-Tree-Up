// =========================================================
// Ícones das Rotinas e do Chefe Cérebro: traço simples, na cor do texto
// (nada de emoji colorido nos botões).
// =========================================================
import React from 'react';

const P = {
  plus: 'M12 5v14M5 12h14',
  play: 'M8 5.5v13l10.5-6.5z',
  pause: 'M8.5 5.5v13M15.5 5.5v13',
  stop: 'M7 7h10v10H7z',
  skip: 'M6 6l8 6-8 6zM17.5 6v12',
  gear: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM10.3 3h3.4l.5 2.5 1.9.8 2.1-1.4 2.4 2.4-1.4 2.1.8 1.9 2.5.5v3.4l-2.5.5-.8 1.9 1.4 2.1-2.4 2.4-2.1-1.4-1.9.8-.5 2.5h-3.4l-.5-2.5-1.9-.8-2.1 1.4-2.4-2.4 1.4-2.1-.8-1.9L1.5 13.7v-3.4l2.5-.5.8-1.9-1.4-2.1 2.4-2.4 2.1 1.4 1.9-.8z',
  pencil: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  eraser: 'M8 19l-5-5 9-9 7 7-7 7zM8 19h12M8 9l7 7',
  bulb: 'M9 18h6M10 21h4M8.5 15a6 6 0 1 1 7 0c-.6.5-.9 1-.9 2h-5.200c0-1-.3-1.500-.9-2z',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  x: 'M6 6l12 12M18 6L6 18',
  open: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  hourglass: 'M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9',
  alarm: 'M12 20a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM12 10v3l2 1.5M4 5l3-2.5M20 5l-3-2.5',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  extra: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v8M8 12h8',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  link: 'M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.7-5.7L12 7M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.7 5.7L12 17',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  chevUp: 'M5 15l7-7 7 7',
  chevDown: 'M5 9l7 7 7-7',
  cutLink: 'M9 7H7a5 5 0 0 0 0 10h2M15 7h2a5 5 0 0 1 0 10h-2M12 4v3M12 17v3',
  // gráficos
  pie: 'M11 4a8.5 8.5 0 1 0 9 9h-9zM15 3v6h6a6 6 0 0 0-6-6z',
  donut: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 3v5M15.5 14l4 3',
  columns: 'M4 20v-8h4v8M10 20V4h4v16M16 20v-5h4v5M2 20h20',
  bars: 'M4 4h8v4H4M4 10h16v4H4M4 16h5v4H4M4 2v20',
  image: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M16 9h.01',
  paste: 'M8 5H5v16h14V5h-3M8 3h8v4H8zM9 12h6M9 16h4',
  vertical: 'M5 3h14v7H5zM5 14h14v7H5z',
  horizontal: 'M3 5h7v14H3zM14 5h7v14h-7z',
  // músicas e sons de teclado
  tree: 'M12 3l5 7h-3l4 6H6l4-6H7zM12 16v5',
  cup: 'M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h2a2 2 0 0 1 0 5h-2M9 3v3M12.5 3v3',
  headphones: 'M4 15v-3a8 8 0 0 1 16 0v3M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z',
  cabin: 'M3 12l9-7 9 7M6 10v10h12V10M10 20v-5h4v5M5 3v2M19 3v2',
  sword: 'M20 4l-11 11M20 4h-4l-9 9M20 4v4l-9 9M5 13l6 6M8 16l-4 4',
  moon: 'M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z',
  switch: 'M4 4h16v16H4zM12 8v8M8 12h8',
  keycap: 'M6 5h12l3 14H3zM8 8h8l1 7H7z',
  marimba: 'M4 4v16M9 6v12M14 7.5v9M19 9v6M2 9l20 2M2 15l20-2',
  pebble: 'M3 16c0-3 3-5 6-5s5 2 5 5-2 4-5.5 4S3 19 3 16zM12 10c0-3 2-5 5-5s4 2 4 5-2 4-4 4',
  drop: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z',
  kalimba: 'M5 8h14v12H5zM8 4v9M12 3v12M16 4v9',
  // justificativas
  heart: 'M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z',
  mind: 'M9 20v-3H7a2 2 0 0 1-2-2v-2l-1.5-.8L5 9.5A7 7 0 1 1 16 15.6V20M9.5 9.5a2.3 2.3 0 1 1 3.2 2.1c-.6.3-.9.7-.9 1.4',
  family: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 12a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6zM2.5 20c0-4 2.3-6 5.5-6s5.5 2 5.5 6M15 14.6c3.6-.8 6.500 1.200 6.500 5.400',
  alert: 'M12 4l9 16H3zM12 10v4.500M12 17.200h.01',
  bolt: 'M13 3L5 13.500h6L10.500 21 19 10.500h-6z',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  // tipos de item
  activity: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3',
  habit: 'M10 6h10M10 12h10M10 18h10M4 6l1.2 1.2L7.5 5M4 12l1.2 1.2L7.5 11M4 18l1.2 1.2L7.5 17',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  task: 'M4 4h16v16H4zM8 12l3 3 5-6',
  deck: 'M7 4h11a1 1 0 0 1 1 1v13M4 7h11a1 1 0 0 1 1 1v12H5a1 1 0 0 1-1-1z',
  note: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
  board: 'M4 4h5v16H4zM10 4h5v10h-5zM16 4h4v7h-4z',
  pomodoro: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 1.5M10 2h4M12 2v3',
  missions: 'M7 4h10a2 2 0 0 1 2 2v1h-3v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1h3V6a2 2 0 0 1 .6-1.4zM10 9h4M10 12h4M10 15h3',
  table: 'M3 5h18v14H3zM3 10h18M3 15h18M9 5v14M15 5v14',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  unlock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 6.8-1.2',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0',
  bellOff: 'M6 16V11a6 6 0 0 1 9.5-4.9M18 11v5l1.5 2H8M10 20a2 2 0 0 0 4 0M4 4l16 16',
  skill: 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z',
  mission: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01'
};
const FILLED = new Set(['play']);

export default function RtIcon({ name, size = 15, className = '' }) {
  const d = P[name] || P.activity;
  return (
    <svg className={`rt-ic ${className}`} width={size} height={size} viewBox="0 0 24 24" fill={FILLED.has(name) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
