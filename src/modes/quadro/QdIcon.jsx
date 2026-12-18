// =========================================================
// Ícones do Quadro Digital: traço simples, na cor do texto (o mesmo
// padrão de RtIcon, que atende os nomes que não estão aqui).
// =========================================================
import React from 'react';
import RtIcon from '../../rotinas/RtIcon.jsx';

const P = {
  select: 'M5 3l14 8-6 2-3 6z',
  hand: 'M8 12V5.5a1.5 1.5 0 0 1 3 0V11M11 10.5V4a1.5 1.5 0 0 1 3 0v6.500M14 11V5.500a1.5 1.5 0 0 1 3 0V13M8 12V9.500a1.5 1.5 0 0 0-3 0V14a7 7 0 0 0 7 7h.5a6 6 0 0 0 4.5-6v-2',
  pen: 'M4 20l1-4.500L16 4.500l3.5 3.500L8.5 19zM13.5 7l3.5 3.5',
  marker: 'M9 11l8-8 4 4-8 8zM9 11l4 4-3 3H6l-1-1 1-3zM3 21h7',
  lasso: 'M7 15.500C4.5 14.5 3 12.7 3 10.5 3 7 7 4 12 4s9 3 9 6.5-4 6.5-9 6.500c-.8 0-1.6-.1-2.3-.2M8 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM8 18c0 1.5-.7 2.5-2 3',
  rect: 'M3 6h18v12H3z',
  round: 'M7 5h10a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z',
  ellipse: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16z',
  triangle: 'M12 4l9 16H3z',
  diamond: 'M12 3l9 9-9 9-9-9z',
  hexagon: 'M7.5 4h9L21 12l-4.5 8h-9L3 12z',
  star: 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.400l1.2-6L3.4 9.300l6-.7z',
  heart: 'M12 20C7 16 3 13 3 9a4.5 4.5 0 0 1 9-1.500A4.5 4.5 0 0 1 21 9c0 4-4 7-9 11z',
  cloud: 'M7 18a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 9a4.5 4.5 0 0 1 .5 9z',
  arrow: 'M5 19L19 5M10 5h9v9',
  curve: 'M4 19C4 11 9 7 19 7M14 2.500L19 7l-5 4.5',
  elbow: 'M4 19h9V6M8.5 10L13 5l4.5 5',
  text: 'M5 7V4h14v3M12 4v16M9 20h6',
  sticky: 'M4 4h16v10l-6 6H4zM14 20v-6h6M8 9h8M8 13h3',
  eraser: 'M8 20h12M5 13l8-8a2 2 0 0 1 2.8 0l3.2 3.200a2 2 0 0 1 0 2.800L11 19H8l-3-3a2 2 0 0 1 0-3zM9 9l6 6',
  brush: 'M20 3c-5 2-9 6-11 10l2 2c4-2 8-6 10-11zM9 13c-3 0-4 2-4 4 0 1.5-1 2.5-2 3 4 1 8 0 8-5',
  pencil: 'M4 20l1-4L17 4l3 3L8 19zM5 16l3 3',
  dash: 'M3 12h4M10 12h4M17 12h4',
  dot: 'M4 12h.01M9.3 12h.01M14.7 12h.01M20 12h.01',
  neon: 'M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3',
  endHead: 'M4 12h15M13 6l6 6-6 6',
  bothHeads: 'M3 12h18M8 7l-5 5 5 5M16 7l5 5-5 5',
  line: 'M4 12h16',
  goLeft: 'M20 12H5M11 6l-6 6 6 6',
  swap: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  toFront: 'M4 4h16M12 20V9M7 13l5-5 5 5',
  toBack: 'M4 20h16M12 4v11M7 11l5 5 5-5',
  copy: 'M9 9h11v11H9zM15 9V4H4v11h5',
  corner: 'M4 20v-6A10 10 0 0 1 14 4h6',
  cut: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.5 7.500L20 19M8.5 16.500L20 5',
  pin: 'M9 3h6l-1 7 4 4H6l4-4zM12 14v7',
  send: 'M4 12h14M12 6l6 6-6 6M21 5v14',
  layers: 'M12 3l9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5',
  hand2: 'M3 16c3-6 5-8 6-7s-3 7-1 8 4-7 6-7-1 6 1 6 3-2 6-3',
  tipRound: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z',
  tipSquare: 'M7 7h10v10H7z',
  pressure: 'M4 20l2-7 9-9 5 5-9 9zM6 13l5 5M4 20l5-5',
  broom: 'M19 4l-7 7M9 10l5 5-3 5H5l-1-5zM7 20l1-3',
  sun: 'M12 16.500a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.400M17.6 17.600L19 19M19 5l-1.4 1.400M6.4 17.600L5 19',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  dots: 'M6 6h.01M12 6h.01M18 6h.01M6 12h.01M12 12h.01M18 12h.01M6 18h.01M12 18h.01M18 18h.01',
  minus: 'M5 12h14',
  link: 'M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.7-5.7L12 7M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.7 5.7L12 17',
  refresh: 'M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5'
};
const BOLD = new Set(['dot', 'dots']);

export const iconPath = (name) => P[name];
export default function QdIcon({ n, size = 18 }) {
  if (!P[n]) return <RtIcon name={n} size={size} className="qd-ic" />;
  return (
    <svg className="qd-ic" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={BOLD.has(n) ? 3.2 : 1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[n]} />
    </svg>
  );
}
