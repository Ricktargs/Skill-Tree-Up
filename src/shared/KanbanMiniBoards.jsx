// =========================================================
// Kanban em miniatura: os MESMOS quadros da janela do Kanban (K),
// desenhados em tamanho normal e reduzidos com zoom. Só para olhar:
// nada aqui recebe clique (o cartão de fora abre a janela de verdade).
// Carregado sob demanda (o Kanban é pesado).
// =========================================================
import React, { useEffect, useRef, useState } from 'react';
import { KanbanBoard } from '../modes/neuronios/Kanban.jsx';
import { useUiTheme } from './uiTheme.js';

export const MINI_SCALE = 0.34;
const MAX_H = 104; // px na tela (o resto some num degradê)

export default function KanbanMiniBoards({ store, boards }) {
  const dark = useUiTheme().dark;
  const all = store.boards || [];
  const zoomRef = useRef(null);
  const [h, setH] = useState(MAX_H);
  // a caixa acompanha a altura dos quadros reduzidos (até MAX_H)
  useEffect(() => {
    const el = zoomRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => setH(Math.min(MAX_H, Math.ceil(el.offsetHeight * MINI_SCALE))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <span className={`dp-kb-real arvore-root nr-root ${dark ? 'dark-mode' : ''} ${h >= MAX_H ? 'is-cut' : ''}`} style={{ height: h }} aria-hidden="true" inert="">
      <span ref={zoomRef} className="dp-kb-zoom" style={{ transform: `scale(${MINI_SCALE})`, width: `${100 / MINI_SCALE}%` }}>
        {boards.map((b) => (
          <KanbanBoard key={b.id} board={b} store={store} index={all.indexOf(b)} total={all.length} boardFolders={store.boardFolders || []} />
        ))}
      </span>
    </span>
  );
}
