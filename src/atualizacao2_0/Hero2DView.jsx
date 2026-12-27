// =========================================================
// Desenho de um personagem 2D a partir das células (usado pelo herói e
// pelo criador de pixel art). Cada parte vira um <g> para poder animar.
// =========================================================
import React, { useMemo } from 'react';
import { GRID, toRects } from './Hero2D.js';
import { fineImage } from './heroFine.js';

const PARTS = ['wings', 'legL', 'legR', 'armL', 'body', 'armR', 'head'];
const RAISED = ['legL', 'legR', 'body', 'head', 'armL', 'armR', 'wings']; // de costas, as asas ficam por cima

// 👁️ piscar: acha os olhos (pupila em c16/c24 e o branco ao lado, linhas 9–16)
// e monta uma "pálpebra" da cor da pele com um risco embaixo (olho fechado).
// Ela só aparece um instante a cada 7,5 s (CSS .h2d-blink).
function blinkRects(cells) {
  const at = (c, r) => cells.get(`${c},${r}`);
  const skinCell = at(21, 13) || at(21, 12) || at(21, 14);
  if (!skinCell) return [];
  const skin = skinCell.color;
  const out = [];
  [
    [12, 19, 16],
    [23, 30, 24]
  ].forEach(([c0, c1, pc]) => {
    // a pupila: a primeira célula escura da coluna da pupila
    let pupil = null;
    for (let r = 9; r <= 16 && !pupil; r += 1) {
      const v = at(pc, r);
      if (v && v.part === 'head' && v.color !== skin) pupil = v.color;
    }
    if (!pupil) return;
    const eyeCells = [];
    for (let r = 9; r <= 16; r += 1)
      for (let c = c0; c <= c1; c += 1) {
        const v = at(c, r);
        if (!v || v.part !== 'head' || v.color === skin) continue;
        const col = String(v.color).toLowerCase();
        // pupila, sombra dela e o branco do olho (não pega contorno nem cabelo)
        if (col === String(pupil).toLowerCase() || col === '#fbfbfb' || (c >= pc && c <= pc + 2)) eyeCells.push([c, r]);
      }
    if (!eyeCells.length) return;
    const bottom = Math.max(...eyeCells.map(([, r]) => r));
    eyeCells.forEach(([c, r]) => out.push({ c, r, color: r === bottom ? '#0b0b0d' : skin }));
  });
  return out;
}

// `extra`: desenho a mais na mão direita (item segurado no Santuário), em coordenadas da grade
// `extraL`: o mesmo, na mão esquerda
// `back`: de costas (não pisca)
// `raised`: braços por cima da cabeça no desenho (pendurado nos ganchos do cabo)
// `fine`: com o acabamento do heroFine.js (personagens montados pelo código)
export function CellsSvg({ cells, extra = null, extraL = null, raised = false, back = false, fine = false }) {
  const rects = useMemo(() => toRects(cells), [cells]);
  const weapon = useMemo(() => rects.filter((rc) => rc.part === 'item'), [rects]);
  const holding = extra || weapon.length > 0;
  const lids = useMemo(() => (back ? [] : blinkRects(cells)), [cells, back]);
  const w = GRID.c1 - GRID.c0 + 1;
  const h = GRID.r1 - GRID.r0 + 1;
  // uma parte do corpo: a imagem com acabamento ou, sem ela, os quadradinhos
  const paint = (part, rows = null) => {
    const src = fine ? fineImage(cells, part, rows) : null;
    if (src) return <image href={src} x={GRID.c0} y={GRID.r0} width={w} height={h} style={{ imageRendering: 'pixelated' }} />;
    return rects.filter((rc) => rc.part === part && (!rows || (rc.r >= rows[0] && rc.r <= rows[1]))).map((rc, i) => <rect key={i} x={rc.c} y={rc.r} width={rc.w} height={1.02} fill={rc.color} />);
  };
  return (
    <svg className="h2d-svg" viewBox={`${GRID.c0} ${GRID.r0} ${w} ${h}`} shapeRendering="crispEdges" aria-hidden="true">
      {(raised ? RAISED : PARTS).map((part) => (
        <g key={part} className={`h2d-${part}`}>
          {paint(part)}
          {part === 'head' && lids.length > 0 && (
            <g className="h2d-blink">
              {lids.map((l) => (
                <rect key={`${l.c},${l.r}`} x={l.c} y={l.r} width={1.02} height={1.02} fill={l.color} />
              ))}
            </g>
          )}
        </g>
      ))}
      {holding && (
        <g className="h2d-armR h2d-held">
          {weapon.length > 0 && paint('item')}
          {extra}
        </g>
      )}
      {extraL && <g className="h2d-armL h2d-held">{extraL}</g>}
      {extraL && !raised && (
        <g className="h2d-armL h2d-grip">
          {paint('armL', [31, 32])}
        </g>
      )}
      {/* a mão por cima do cabo: parece que está segurando de verdade */}
      {holding && !raised && (
        <g className="h2d-armR h2d-grip">
          {paint('armR', [31, 32])}
        </g>
      )}
    </svg>
  );
}
