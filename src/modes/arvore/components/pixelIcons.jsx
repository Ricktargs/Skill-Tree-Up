// =========================================================
// Ícones em pixel art para os itens que eram só emoji
// (colheitas, peixes, minérios, madeira, maçã, orbe e ferramentas).
// Uma imagem em public/skins/itens continua tendo prioridade.
// Cada letra é uma cor (12 × 12 quadradinhos).
// =========================================================
import React from 'react';

const S = (rows, pal) => ({ rows, pal });
const FISH_ROWS = ['............', '............', '....FFFF....', '..FFFFFFF.T.', '.FeFFsFFFTT.', 'FFFFFsFFFTT.', '.FFFFsFFFTT.', '..FFdFFFF.T.', '....FFFF....', '............'];
const ORE_ROWS = ['............', '............', '....GGGG....', '..GGgGGGG...', '.GGgGCGGGG..', '.GGGCcCGGGd.', '.GGGGCGGGGd.', '.GgGGGGGCGd.', '..GGGGGGGd..', '...ddddd....'];
const ore = (C, c) => S(ORE_ROWS, { G: '#6b7280', g: '#9ca3af', d: '#4b5563', C, c });
const fish = (F, s, d, T) => S(FISH_ROWS, { F, s, d, T, e: '#111827' });

export const PIXEL_ICONS = {
  'crop:cenoura': S(
    ['........GG..', '.......GgG..', '......GGg...', '.....OOO....', '....OoOO....', '...OOoO.....', '...OOOO.....', '..OoOO......', '..OOO.......', '.OOO........', '.OO.........', 'O...........'],
    { O: '#ea580c', o: '#fb923c', G: '#16a34a', g: '#4ade80' }
  ),
  'crop:batata': S(
    ['............', '............', '....PPPP....', '..PPpPPPPP..', '.PPpPPPPPdP.', '.PPPPPdPPPP.', '.PPPPPPPPdP.', '..PPdPPPPP..', '...PPPPPP...', '............'],
    { P: '#b45309', p: '#f59e0b', d: '#7c2d12' }
  ),
  'crop:trigo': S(
    ['......Y.....', '.....YyY....', '......Y.....', '.....YyY....', '......Y.....', '.....YyY....', '......Y.....', '.....YyY....', '......G.....', '......G.....', '......G.....', '......G.....'],
    { Y: '#ca8a04', y: '#facc15', G: '#a16207' }
  ),
  'crop:arroz': S(
    ['............', '............', '...WWWWWW...', '..WWwWWwWW..', '.WWWWWWWWWW.', '.BBBBBBBBBB.', '.BbBBBBBBBB.', '..BBBBBBBB..', '...BBBBBB...', '....DDDD....'],
    { W: '#ffffff', w: '#d1d5db', B: '#2563eb', b: '#60a5fa', D: '#1e3a8a' }
  ),
  'crop:tomate': S(
    ['.....GG.....', '....GgGG....', '..RRRGRRR...', '.RRwRRRRRR..', '.RwRRRRRRR..', '.RRRRRRRRR..', '.RRRRRRRRd..', '..RRRRRRd...', '...RRRRR....'],
    { R: '#dc2626', w: '#fca5a5', d: '#991b1b', G: '#15803d', g: '#4ade80' }
  ),
  'food:maca': S(
    ['.....B......', '.....BGG....', '..RRR.RRR...', '.RRwRRRRRR..', '.RwRRRRRRR..', '.RRRRRRRRR..', '.RRRRRRRRd..', '..RRRRRRd...', '...RR.RR....'],
    { R: '#e11d48', w: '#fda4af', d: '#9f1239', B: '#713f12', G: '#16a34a' }
  ),
  'fish:lambari': fish('#9ca3af', '#cbd5e1', '#6b7280', '#6b7280'),
  'fish:tilapia': fish('#64748b', '#94a3b8', '#475569', '#475569'),
  'fish:carpa': fish('#f59e0b', '#fde68a', '#b45309', '#ea580c'),
  'fish:truta': fish('#60a5fa', '#f472b6', '#2563eb', '#3b82f6'),
  'fish:lua': fish('#fbbf24', '#fff7ae', '#d97706', '#f97316'),
  'ore:pedra': ore('#9ca3af', '#d1d5db'),
  'ore:carvao': ore('#111827', '#374151'),
  'ore:ferro': ore('#e2e8f0', '#ffffff'),
  'ore:cobre': ore('#ea580c', '#fdba74'),
  'ore:ouro': ore('#facc15', '#fef08a'),
  'ore:ametista': ore('#a855f7', '#e9d5ff'),
  'wood:madeira': S(
    ['............', '............', '............', '.BBBBBBBBRR.', 'BbBBBBBBRrrR', 'BBBBbBBBRrRR', 'BBBBBBBBRrrR', '.BBBBBBBBRR.'],
    { B: '#78350f', b: '#92400e', R: '#d6a35c', r: '#a16207' }
  ),
  'orb:casa': S(
    ['....pppp....', '..pPPPPPPp..', '.pPWPPPPPPp.', '.PWPPPPPPPP.', '.PPPPPPPPPP.', '.pPPPPPPPPp.', '..pPPPPPPp..', '...pppppp...', '....GGGG....', '...GGGGGG...'],
    { P: '#a855f7', p: '#7e22ce', W: '#f5d0fe', G: '#a16207' }
  ),
  pick: S(
    ['..DDDDDDDD..', '.DSssssssSD.', 'DSsDDKKDDsSD', 'DSD.DWWD.DSD', 'DD..DWWD..DD', 'D...DWWD...D', '....DWWD....', '....DwWD....', '....DWWD....', '....DWwD....', '....DWWD....', '....DDDD....'],
    { D: '#1f130a', S: '#9ca3af', s: '#e5e7eb', K: '#475569', W: '#a0703d', w: '#6b4423' }
  ),
  axe: S(
    ['......SSS...', '.....SssSS..', '....WSsssS..', '...WWSSssS..', '...W..SSS...', '..WW........', '..W.........', '.WW.........', '.W..........', 'WW..........'],
    { S: '#9ca3af', s: '#e5e7eb', W: '#92400e' }
  ),
  rod: S(
    ['..........L.', '.........L.L', '........L..L', '.......W...L', '......W....L', '.....W.....L', '....W......H', '...W........', '..WW........', '.WW.........'],
    { W: '#92400e', L: '#e5e7eb', H: '#9ca3af' }
  ),
  ring: S(
    ['....BBB.....', '...BbBB.....', '....BB......', '..GGGGGG....', '.GG....GG...', '.G......G...', '.G......G...', '.GG....GG...', '..GGGGGG....'],
    { B: '#a855f7', b: '#f5d0fe', G: '#facc15' }
  )
};

/** Ícone em pixel do item (ou null se não tiver desenho). */
export function PixelIcon({ id, className = '' }) {
  const ic = PIXEL_ICONS[id];
  if (!ic) return null;
  const h = ic.rows.length;
  const pad = Math.floor((12 - h) / 2);
  return (
    <svg className={`pw-px-icon ${className}`} viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
      {ic.rows.flatMap((row, y) => [...row].map((ch, x) => (ic.pal[ch] ? <rect key={`${x}-${y}`} x={x} y={y + pad} width="1.02" height="1.02" fill={ic.pal[ch]} /> : null)))}
    </svg>
  );
}
export const hasPixelIcon = (id) => Boolean(PIXEL_ICONS[id]);
