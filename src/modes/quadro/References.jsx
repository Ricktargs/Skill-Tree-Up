// =========================================================
// REFERÊNCIAS (botão R do Quadro Digital) — ver shared/quadroRefs.js
// Cada referência é um quadrinho próprio, por cima de todo o programa.
// Você escolhe o que entra: imagens (🖼, soltar do PC, Ctrl+V com o mouse
// em cima) ou cópias de partes do Quadro.
//   Arrastar (sem Shift): move a janela inteira · bordas e cantos: tamanho
//   Shift + arrastar uma imagem: move ela · quadradinho: aumenta/diminui
//   Shift + arrastar o vazio: anda · Shift + rodinha: zoom · duplo clique: encaixa
//   Botão direito: trocar imagem, frente/trás, tirar
// =========================================================
import Ic from './QdIcon.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { Item, bbox } from './QuadroDigital.jsx';
import { KanbanBoard, KbLayerHost } from '../neuronios/Kanban.jsx';
import { useNeuronios } from '../neuronios/store.js';
import { useUiTheme } from '../../shared/uiTheme.js';
import { newRefItemId, removeQuadroRef, updateQuadroRef, useQuadroRefs } from '../../shared/quadroRefs.js';
import './quadro.css';
import { tx } from '../../i18n/index.jsx';

const isImg = (f) => Boolean(f) && (/^image\//.test(f.type || '') || /\.(png|jpe?g|gif|webp|bmp|avif|svg)$/i.test(f.name || ''));
const fileToImage = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error(tx('imagem inválida')));
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const keepPng = /png|gif|svg|webp/i.test(file.type || file.name);
        resolve({ src: keepPng ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.88), w: c.width, h: c.height });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
const moveIt = (it, dx, dy) => {
  if (it.type === 'pen') return { ...it, points: it.points.map(([x, y, p]) => [x + dx, y + dy, p]) };
  if (it.type === 'arrow') return { ...it, x1: it.x1 + dx, y1: it.y1 + dy, x2: it.x2 + dx, y2: it.y2 + dy };
  return { ...it, x: it.x + dx, y: it.y + dy };
};
const boundsOf = (items) => {
  let x1 = Infinity;
  let y1 = Infinity;
  let x2 = -Infinity;
  let y2 = -Infinity;
  items.forEach((it) => {
    const b = bbox(it);
    x1 = Math.min(x1, b.x);
    y1 = Math.min(y1, b.y);
    x2 = Math.max(x2, b.x + b.w);
    y2 = Math.max(y2, b.y + b.h);
  });
  return items.length ? { x1, y1, x2, y2 } : null;
};
const fitView = (items, w, h) => {
  const b = boundsOf(items);
  if (!b) return { x: w / 2, y: h / 2, z: 1 };
  const pad = 14;
  const z = Math.min((w - pad * 2) / (b.x2 - b.x1 || 1), (h - pad * 2) / (b.y2 - b.y1 || 1), 4);
  return { z, x: w / 2 - ((b.x1 + b.x2) / 2) * z, y: h / 2 - ((b.y1 + b.y2) / 2) * z };
};

function RefWindow({ r, nstore, dark, layerHost }) {
  const rootRef = useRef(null);
  const fileRef = useRef(null);
  const replaceId = useRef(null);
  const hoverRef = useRef(false);
  const [sel, setSel] = useState(null); // item escolhido dentro da referência
  const [menu, setMenu] = useState(null);
  const [dropping, setDropping] = useState(false);
  const items = r.items || [];
  const view = r.view || fitView(items, r.w, r.h);
  const set = (patch) => updateQuadroRef(r.id, patch);
  const setItems = (fn) => updateQuadroRef(r.id, (cur) => ({ items: fn(cur.items || []), view: cur.view || view }));

  const toLocal = (cx, cy) => {
    const rect = rootRef.current.getBoundingClientRect();
    return [(cx - rect.left - view.x) / view.z, (cy - rect.top - view.y) / view.z];
  };

  // ---------- imagens ----------
  const addImages = async (files, at = null) => {
    const list = [...(files || [])].filter(isImg);
    if (!list.length) return;
    const rect = rootRef.current.getBoundingClientRect();
    let [cx, cy] = at || toLocal(rect.left + r.w / 2, rect.top + r.h / 2);
    const added = [];
    for (const f of list) {
      try {
        const im = await fileToImage(f);
        const w = Math.min(im.w, (r.w * 0.8) / view.z);
        const h = (w * im.h) / im.w;
        added.push({ id: newRefItemId(), type: 'image', src: im.src, x: cx - w / 2, y: cy - h / 2, w, h });
        cx += w * 0.15;
        cy += h * 0.15;
      } catch {
        /* não deu para ler */
      }
    }
    if (!added.length) return;
    // referência vazia: encaixa na imagem
    if (!items.length) updateQuadroRef(r.id, { items: added, view: null });
    else setItems((l) => [...l, ...added]);
    setSel(added[added.length - 1].id);
  };
  const replaceImage = async (id, file) => {
    if (!isImg(file)) return;
    try {
      const im = await fileToImage(file);
      setItems((l) => l.map((it) => (it.id === id ? { ...it, src: im.src, h: (it.w * im.h) / im.w } : it)));
    } catch {
      /* não deu para ler */
    }
  };
  const pickFiles = (id = null) => {
    replaceId.current = id;
    if (fileRef.current) fileRef.current.click();
  };

  // Ctrl+V com o mouse em cima · Delete tira o escolhido
  useEffect(() => {
    const onPaste = (e) => {
      if (!hoverRef.current) return;
      const files = [...((e.clipboardData && e.clipboardData.files) || [])].filter(isImg);
      if (!files.length) return;
      e.preventDefault();
      e.stopPropagation();
      addImages(files);
    };
    const onKey = (e) => {
      if (!hoverRef.current || !sel) return;
      const el = document.activeElement;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setItems((l) => l.filter((i) => i.id !== sel));
        setSel(null);
      }
    };
    window.addEventListener('paste', onPaste, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('paste', onPaste, true);
      window.removeEventListener('keydown', onKey, true);
    };
  });

  // ---------- arrastar: janela, tamanho, andar dentro, mover/aumentar item ----------
  const startDrag = (e, mode, extra = null) => {
    e.preventDefault();
    e.stopPropagation();
    const sx = e.clientX;
    const sy = e.clientY;
    const base = { ...r, view };
    document.body.classList.add('fw-dragging');
    const move = (ev) => {
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      if (mode === 'window') {
        set({ x: Math.max(-base.w + 60, Math.min(window.innerWidth - 60, base.x + dx)), y: Math.max(0, Math.min(window.innerHeight - 40, base.y + dy)) });
      } else if (mode === 'pan') {
        set({ view: { ...base.view, x: base.view.x + dx, y: base.view.y + dy } });
      } else if (mode.startsWith('size-')) {
        const d = mode.slice(5);
        let { x, y, w, h } = base;
        if (d.includes('e')) w = Math.max(120, base.w + dx);
        if (d.includes('s')) h = Math.max(90, base.h + dy);
        if (d.includes('w')) {
          w = Math.max(120, base.w - dx);
          x = base.x + base.w - w;
        }
        if (d.includes('n')) {
          h = Math.max(90, base.h - dy);
          y = base.y + base.h - h;
        }
        // o conteúdo fica parado na tela enquanto a janela cresce para cima/esquerda
        set({ x, y, w, h, view: { ...base.view, x: base.view.x - (x - base.x), y: base.view.y - (y - base.y) } });
      } else if (mode === 'item') {
        const it0 = extra;
        updateQuadroRef(r.id, (cur) => ({ items: (cur.items || []).map((i) => (i.id === it0.id ? moveIt(it0, dx / base.view.z, dy / base.view.z) : i)), view: base.view }));
      } else if (mode === 'itemsize') {
        const it0 = extra;
        const w = Math.max(16, it0.w + dx / base.view.z);
        const h = it0.type === 'image' ? (w * it0.h) / it0.w : Math.max(16, it0.h + dy / base.view.z);
        updateQuadroRef(r.id, (cur) => ({ items: (cur.items || []).map((i) => (i.id === it0.id ? { ...i, w, h } : i)), view: base.view }));
      }
    };
    const up = () => {
      document.body.classList.remove('fw-dragging');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const itemUnder = (e) => {
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const g = under && under.closest && under.closest('.qd-ref [data-rid]');
    return g ? items.find((i) => i.id === g.getAttribute('data-rid')) : null;
  };

  const selItem = sel ? items.find((i) => i.id === sel) : null;
  const selBox = selItem ? bbox(selItem) : null;
  const canSize = selItem && ['image', 'rect', 'ellipse', 'sticky'].includes(selItem.type);

  return (
    <div
      ref={rootRef}
      className={`qd-ref qd-root ${dark ? 'qd-dark' : 'qd-light'} ${dropping ? 'is-dropping' : ''}`}
      style={{ left: r.x, top: r.y, width: r.w, height: r.h }}
      onPointerEnter={() => (hoverRef.current = true)}
      onPointerLeave={() => (hoverRef.current = false)}
      onPointerDown={(e) => {
        setMenu(null);
        if (e.target.closest('button, .qd-ref-menu, .qd-ref-edge, .qd-ref-size, .qd-kb-body')) return;
        if (e.button === 1) return startDrag(e, 'pan');
        if (e.button !== 0) return;
        // sem Shift: arrastar move a janela inteira (mesmo em cima de uma imagem)
        if (!e.shiftKey) return startDrag(e, 'window');
        // com Shift: mexe no que está dentro (imagem ou anda pelo vazio)
        const it = itemUnder(e);
        if (it) {
          setSel(it.id);
          return startDrag(e, 'item', it);
        }
        setSel(null);
        startDrag(e, 'pan');
      }}
      onDoubleClick={(e) => {
        if (itemUnder(e) || e.target.closest('.qd-kb-body, button')) return;
        set({ view: null });
      }}
      onWheel={(e) => {
        // zoom dentro só com Shift + rodinha
        if (!e.shiftKey || e.target.closest('.qd-kb-body')) return;
        const rect = rootRef.current.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;
        const delta = e.deltaY || e.deltaX; // com Shift o Windows manda a rodinha "de lado"
        const z = Math.max(0.05, Math.min(20, view.z * Math.exp(-delta * 0.0015)));
        set({ view: { z, x: cx - ((cx - view.x) * z) / view.z, y: cy - ((cy - view.y) * z) / view.z } });
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const it = itemUnder(e);
        if (it) setSel(it.id);
        const rect = rootRef.current.getBoundingClientRect();
        setMenu({ it, x: e.clientX - rect.left, y: e.clientY - rect.top });
      }}
      onDragOver={(e) => {
        if ([...(e.dataTransfer.types || [])].includes('Files')) {
          e.preventDefault();
          setDropping(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setDropping(false);
      }}
      onDrop={(e) => {
        setDropping(false);
        const files = [...(e.dataTransfer.files || [])].filter(isImg);
        if (!files.length) return;
        e.preventDefault();
        e.stopPropagation();
        addImages(files, toLocal(e.clientX, e.clientY));
      }}
    >
      <div className="qd-ref-stage" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
        <svg className="qd-ref-svg" width="1" height="1" style={{ overflow: 'visible' }}>
          {items
            .filter((it) => it.type !== 'kanban')
            .map((it) => (
              <g key={it.id} data-rid={it.id}>
                <Item it={it} />
              </g>
            ))}
        </svg>
        {items
          .filter((it) => it.type === 'kanban')
          .map((it) => {
            const kb = (nstore.boards || []).find((b) => b.id === it.boardId);
            return (
              <div key={it.id} data-rid={it.id} className={`qd-embed qd-kb qd-ref-kb arvore-root nr-root ${dark ? 'dark-mode' : ''}`} style={{ left: it.x, top: it.y, width: it.w, height: it.h }}>
                <div className="qd-kb-body">
                  {kb && (
                    <KbLayerHost.Provider value={layerHost}>
                      <KanbanBoard board={kb} store={nstore} index={(nstore.boards || []).indexOf(kb)} total={(nstore.boards || []).length} boardFolders={nstore.boardFolders || []} />
                    </KbLayerHost.Provider>
                  )}
                </div>
              </div>
            );
          })}
      </div>

      {/* item escolhido: contorno + quadradinho para aumentar/diminuir */}
      {selBox && (
        <div className="qd-ref-sel" style={{ left: view.x + selBox.x * view.z - 3, top: view.y + selBox.y * view.z - 3, width: selBox.w * view.z + 6, height: selBox.h * view.z + 6 }}>
          {canSize && <span className="qd-ref-size" onPointerDown={(e) => startDrag(e, 'itemsize', selItem)} />}
        </div>
      )}

      {!items.length && (
        <button type="button" className="qd-ref-empty" onClick={() => pickFiles()}>
          <Ic n="image" size={15} /><span>{tx('Solte imagens aqui, cole com Ctrl+V ou clique para escolher')}</span>
        </button>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files || [])];
          e.target.value = '';
          if (replaceId.current) replaceImage(replaceId.current, files[0]);
          else addImages(files);
          replaceId.current = null;
        }}
      />

      {menu && (
        <div className="qd-ref-menu" style={{ left: Math.max(4, Math.min(menu.x, r.w - 196)), top: Math.max(4, Math.min(menu.y, r.h - 190)) }} onPointerDown={(e) => e.stopPropagation()}>
          {menu.it && menu.it.type === 'image' && (
            <button type="button" onClick={() => (setMenu(null), pickFiles(menu.it.id))}>
              <Ic n="refresh" size={15} /> {tx('Trocar esta imagem')}
            </button>
          )}
          <button type="button" onClick={() => (setMenu(null), pickFiles())}>
            <Ic n="image" size={15} /> {tx('Pôr imagens')}
          </button>
          {menu.it && (
            <>
              <button type="button" onClick={() => (setMenu(null), setItems((l) => [...l.filter((i) => i.id !== menu.it.id), l.find((i) => i.id === menu.it.id)]))}>
                {tx('⤒ Trazer para a frente')}
              </button>
              <button type="button" onClick={() => (setMenu(null), setItems((l) => [l.find((i) => i.id === menu.it.id), ...l.filter((i) => i.id !== menu.it.id)]))}>
                {tx('⤓ Mandar para trás')}
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => {
                  setMenu(null);
                  setItems((l) => l.filter((i) => i.id !== menu.it.id));
                  setSel(null);
                }}
              >
                <Ic n="trash" size={15} /> {tx('Tirar da referência')}
              </button>
            </>
          )}
          {!menu.it && items.length > 0 && (
            <button type="button" onClick={() => (setMenu(null), set({ view: null }))}>
              {tx('⤢ Encaixar tudo')}
            </button>
          )}
        </div>
      )}

      <div className="qd-ref-btns">
        {selItem && selItem.type === 'image' && (
          <button type="button" title={tx('Trocar a imagem escolhida')} onClick={() => pickFiles(selItem.id)}>
            <Ic n="refresh" size={15} />
          </button>
        )}
        <button type="button" title={tx('Pôr imagens (ou solte do PC / Ctrl+V com o mouse em cima)')} onClick={() => pickFiles()}>
          <Ic n="image" size={15} />
        </button>
        <button type="button" title={tx('Encaixar tudo')} onClick={() => set({ view: null })}>
          ⤢
        </button>
        <button type="button" title={tx('Minimizar (some até você clicar em R no Quadro Digital)')} onClick={() => set({ hidden: true })}>
          –
        </button>
        <button type="button" title={tx('Fechar a referência (apaga)')} onClick={() => removeQuadroRef(r.id)}>
          <Ic n="x" size={15} />
        </button>
      </div>
      {['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map((d) => (
        <span key={d} className={`qd-ref-edge ${d}`} onPointerDown={(e) => startDrag(e, `size-${d}`)} aria-hidden="true" />
      ))}
      <span className="qd-ref-grip" aria-hidden="true" />
    </div>
  );
}

export default function References() {
  const refs = useQuadroRefs();
  const dark = useUiTheme().dark;
  const nstore = useNeuronios();
  const [layerHost, setLayerHost] = useState(null);
  return (
    <>
      <div ref={setLayerHost} className={`arvore-root nr-root qd-kb-layer qd-ref-layer ${dark ? 'dark-mode' : ''}`} />
      {refs.filter((r) => !r.hidden).map((r) => (
        <RefWindow key={r.id} r={r} nstore={nstore} dark={dark} layerHost={layerHost} />
      ))}
    </>
  );
}
