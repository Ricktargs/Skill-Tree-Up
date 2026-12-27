import { useFloatingWindow } from '../../shared/useFloatingWindow.js';
import { IS_TOUCH } from '../../shared/touch.js';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
// Mesmo sistema de design da Árvore (papel, nanquim e aquarela)
import '../arvore/App.css';
import '../arvore/ui.css';
import './neuronios.css';
import Graph from './Graph.jsx';
import EditorPane from './Editor.jsx';
import ColorPicker from './ColorPicker.jsx';
import SearchBox from './SearchBox.jsx';
import { openNoteInPanel } from '../../shared/notesPanel.js';
import { DEFAULT_FORCES, FORCE_LIMITS, glowColor, glowSize, loadForces, richness, saveForces } from './forces.js';
import { isNeuron, plainText, tagColor, useNeuronios } from './store.js';
import { hiddenInNotes } from './boardLink.js';
import { REFLEXAO_TAG } from '../../espelho/espelho.js';
import { useUiTheme } from '../../shared/uiTheme.js';
import { registerModeActions } from '../../shared/modeBridge.js';
// mesmos sons do Santuário (respeitam "Efeitos sonoros" nas Configurações)
import { sfx } from '../arvore/lib/sound.js';
import { noteLockerAll, relockScope, useLocks } from '../../shared/locks.js';
import { tx } from '../../i18n/index.jsx';

const isTyping = (el) =>
  el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);

// 🏷️ faixa de tags que desliza: setas ◀ ▶ quando não cabe, roda do mouse anda
// para o lado e dá para arrastar com o mouse (no toque, o dedo já desliza)
function TagScroller({ children }) {
  const wrapRef = useRef(null);
  const [edge, setEdge] = useState({ left: false, right: false });
  const listOf = () => wrapRef.current && wrapRef.current.querySelector('.nr-tag-filter');
  const update = () => {
    const el = listOf();
    if (!el) return;
    const left = el.scrollLeft > 2;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    // só muda o estado se mudou de verdade (senão redesenha sem parar)
    setEdge((e) => (e.left === left && e.right === right ? e : { left, right }));
  };
  // tags mudaram (filtro, nova tag): recalcula as setas
  useEffect(() => {
    update();
  });
  useEffect(() => {
    const el = listOf();
    if (!el) return undefined;
    update();
    const onWheel = (e) => {
      if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    // arrastar com o mouse (sem disparar o clique na tag se arrastou)
    let drag = null;
    const down = (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      drag = { x: e.clientX, sl: el.scrollLeft, moved: false };
    };
    const move = (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 5) return;
      drag.moved = true;
      el.scrollLeft = drag.sl - dx;
      el.classList.add('dragging');
    };
    const up = () => {
      if (drag && drag.moved) {
        const stop = (ev) => {
          ev.stopPropagation();
          ev.preventDefault();
        };
        el.addEventListener('click', stop, { capture: true, once: true });
        setTimeout(() => el.removeEventListener('click', stop, { capture: true }), 0);
      }
      drag = null;
      el.classList.remove('dragging');
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('scroll', update, { passive: true });
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('scroll', update);
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const nudge = (dir) => {
    const el = listOf();
    if (el) el.scrollBy({ left: dir * Math.max(160, el.clientWidth * 0.7), behavior: 'smooth' });
  };
  return (
    <div ref={wrapRef} className={`nr-tags-row ${edge.left ? 'can-left' : ''} ${edge.right ? 'can-right' : ''}`}>
      <button type="button" className="nr-tags-arrow left" onClick={() => nudge(-1)} aria-label={tx('Tags anteriores')} tabIndex={edge.left ? 0 : -1}>
        ‹
      </button>
      {children}
      <button type="button" className="nr-tags-arrow right" onClick={() => nudge(1)} aria-label={tx('Mais tags')} tabIndex={edge.right ? 0 : -1}>
        ›
      </button>
    </div>
  );
}

const useNarrow = () => {
  const [narrow, setNarrow] = useState(() => window.innerWidth < 760);
  useEffect(() => {
    const on = () => setNarrow(window.innerWidth < 760);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return narrow;
};

export default function Neuronios() {
  const store = useNeuronios();
  const { notes, links, view, setView } = store;
  // notas com senha: no mapa aparecem só como 🔒 até desbloquear
  const lockVer = useLocks();
  useEffect(() => () => relockScope('nr'), []);
  // Modo noturno é o mesmo dos três modos (botão 🌙 das ferramentas)
  const dark = useUiTheme().dark;
  const [openIds, setOpenIds] = useState(() => (Array.isArray(view.openIds) ? view.openIds : []));
  const [activeId, setActiveId] = useState(() => view.activeId || null);
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState(null);
  const [tagPick, setTagPick] = useState(null); // { tag, x, y } — cor de uma tag
  // Janela "Mapa dos neurônios": forças do mapa (botão de cima ou L)
  const [forces, setForces] = useState(loadForces);
  const [mapOpen, setMapOpen] = useState(false);
  // aberto pelo botão de cima (ícone de lista) ou pela tecla L
  useEffect(() => {
    const toggle = () => {
      sfx.play('tick');
      setMapOpen((v) => !v);
    };
    window.addEventListener('orbe-neuron-map', toggle);
    return () => window.removeEventListener('orbe-neuron-map', toggle);
  }, []);
  const mapRef = useRef(null);
  const mapWin = useFloatingWindow('nr-map-window', { disabled: false, minW: 240, minH: 120 });
  useEffect(() => {
    if (!mapOpen) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape' || isTyping(document.activeElement)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setMapOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [mapOpen]);
  useEffect(() => saveForces(forces), [forces]);
  const [split, setSplit] = useState(() => (typeof view.split === 'number' ? view.split : 0.5));
  // celular e tablet (toque): o neurônio aberto vira uma página inteira (o mapa volta pelo ←).
  // No PC com mouse — mesmo com a janela estreita — continua a janela de sempre,
  // igual à de uma nota (mover pela barra das abas, tamanho pelos cantos).
  const narrow = useNarrow() || IS_TOUCH;
  const editorWin = useFloatingWindow('nr-neuron-window', { disabled: narrow });
  const splitRef = useRef(null);
  const searchRef = useRef(null);

  const selectedTags = useMemo(() => view.tags || [], [view.tags]);
  const matchAll = Boolean(view.matchAll);
  const tagNodes = Boolean(view.tagNodes);
  const hideOrphans = Boolean(view.hideOrphans);

  // Opções do mapa aparecem nas Configurações padrão
  useEffect(
    () => registerModeActions('neuronios', { tagNodes, hideOrphans, setView, createNeuron: () => createNeuronRef.current() }),
    [tagNodes, hideOrphans, setView]
  );

  // Abas abertas sobrevivem a trocar de modo/recarregar
  useEffect(() => {
    const valid = openIds.filter((id) => store.byId.has(id));
    if (valid.length !== openIds.length) setOpenIds(valid);
    if (activeId && !store.byId.has(activeId)) setActiveId(valid[valid.length - 1] || null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.byId]);
  useEffect(() => {
    const t = setTimeout(() => setView({ openIds, activeId, split }), 400);
    return () => clearTimeout(t);
  }, [openIds, activeId, split, setView]);

  // ---------- Abrir / fechar ----------
  const open = useCallback((id, newTab = true) => {
    sfx.play('open');
    setOpenIds((ids) => {
      if (ids.includes(id)) return ids;
      if (!newTab && ids.length > 0) {
        // Substitui a aba ativa (como o Obsidian sem Ctrl)
        return ids.map((x) => (x === activeIdRef.current ? id : x));
      }
      return [...ids, id].slice(-10);
    });
    setActiveId(id);
  }, []);
  const activeIdRef = useRef(activeId);
  useEffect(() => {
    activeIdRef.current = activeId;
  });

  const closeTab = useCallback((id) => {
    sfx.play('close');
    setOpenIds((ids) => {
      const i = ids.indexOf(id);
      const next = ids.filter((x) => x !== id);
      if (activeIdRef.current === id) setActiveId(next[Math.min(i, next.length - 1)] || null);
      return next;
    });
  }, []);

  // X do canto da janela: fecha todas as abas e volta ao mapa
  const closeAll = useCallback(() => {
    sfx.play('close');
    setOpenIds([]);
    setActiveId(null);
  }, []);

  const createNeuronRef = useRef(() => {});
  const createNeuron = useCallback(
    (fields = {}) => {
      const tagsFromFilter = selectedTags.length ? [...selectedTags] : [];
      const note = store.addNote({ tags: tagsFromFilter, ...fields });
      sfx.play('grow');
      open(note.id, true);
      // Foca no título para já digitar o nome
      setTimeout(() => {
        const input = document.querySelector('.nr-title');
        if (input) {
          input.focus();
          input.select();
        }
      }, 60);
      return note;
    },
    [store, open, selectedTags]
  );
  useEffect(() => {
    createNeuronRef.current = createNeuron;
  });

  const deleteNeuron = useCallback(
    (note) => {
      store.deleteNote(note.id);
      sfx.play('delete');
      closeTab(note.id);
      setToast({ text: tx('“{title}” excluído', { title: note.title }), note, id: Date.now() });
    },
    [store, closeTab]
  );

  // Delete com neurônios selecionados no mapa
  const deleteMany = useCallback(
    (ids) => {
      const notesById = new Map(notes.map((n) => [n.id, n]));
      const list = ids.map((id) => notesById.get(id)).filter(Boolean);
      if (!list.length) return;
      store.deleteNotes(list.map((n) => n.id));
      sfx.play('delete');
      list.forEach((n) => closeTab(n.id));
      setToast({
        text: list.length === 1 ? tx('“{title}” excluído', { title: list[0].title }) : tx('{length} neurônios excluídos', { length: list.length }),
        notes: list,
        id: Date.now()
      });
    },
    [notes, store, closeTab]
  );

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  // ---------- Filtros ----------
  const toggleTag = (tag) => {
    sfx.play('tick');
    const next = selectedTags.includes(tag) ? selectedTags.filter((t) => t !== tag) : [...selectedTags, tag];
    setView({ tags: next });
  };

  // 🙈 o que não aparece no mapa: notas ocultas (nas notas ou pelo Kanban) e reflexões
  const mapHidden = useMemo(
    () => hiddenInNotes({ notes, folders: store.folders || [], boards: store.boards || [], boardFolders: store.boardFolders || [] }).notes,
    [notes, store.folders, store.boards, store.boardFolders]
  );
  // 👁 "Mostrar notas": só para ver — todas as notas aparecem no mapa como se fossem neurônios
  // (nada muda nelas; sai ao clicar de novo ou ao recarregar). Ocultas (🙈) continuam fora.
  const [showNotes, setShowNotes] = useState(false);
  const onMap = (n) => !mapHidden.has(n.id) && (showNotes || (isNeuron(n) && !(n.tags || []).includes(REFLEXAO_TAG)));
  const allNotesCount = useMemo(() => notes.filter((n) => !mapHidden.has(n.id)).length, [notes, mapHidden]);
  // tags do topo: só as dos neurônios que aparecem no mapa
  const mapTags = useMemo(() => {
    const count = new Map();
    notes.forEach((n) => onMap(n) && (n.tags || []).forEach((t) => count.set(t, (count.get(t) || 0) + 1)));
    return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([tag, c]) => ({ tag, count: c }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes, mapHidden, showNotes]);

  const graph = useMemo(() => {
    // Notas do editor geral que ainda não são neurônios ficam fora do mapa,
    // e também as ocultas (🙈) e as reflexões do 🪞 Espelho
    let visible = notes.filter(onMap);
    if (selectedTags.length) {
      visible = visible.filter((n) =>
        matchAll ? selectedTags.every((t) => (n.tags || []).includes(t)) : selectedTags.some((t) => (n.tags || []).includes(t))
      );
    }
    const ids = new Set(visible.map((n) => n.id));
    let noteLinks = links.filter((l) => ids.has(l.source) && ids.has(l.target));
    if (hideOrphans) {
      const linked = new Set(noteLinks.flatMap((l) => [l.source, l.target]));
      visible = visible.filter((n) => linked.has(n.id) || n.id === activeId);
    }
    const degreeOf = new Map();
    links.forEach((l) => {
      degreeOf.set(l.source, (degreeOf.get(l.source) || 0) + 1);
      degreeOf.set(l.target, (degreeOf.get(l.target) || 0) + 1);
    });
    const nodes = visible.map((n) => {
      const base = n.color || (n.tags && n.tags[0] ? tagColor(n.tags[0]) : 'var(--foliage)');
      const html = n.content || '';
      const pagesHtml = Object.values(n.pages || {})
        .map((pg) => pg.content || '')
        .join(' ');
      const words = (plainText(html) + ' ' + plainText(pagesHtml)).split(/\s+/).filter(Boolean).length;
      const t = richness({
        words,
        links: degreeOf.get(n.id) || 0,
        pages: Object.keys(n.pages || {}).length,
        images: ((html + pagesHtml).match(/<img\b/gi) || []).length
      });
      const locked = noteLockerAll(n.pageOf ? store.byId.get(n.pageOf.noteId) || n : n, { folders: store.folders || [], boards: store.boards || [], boardFolders: store.boardFolders || [] });
      return {
        id: n.id,
        // nota que não é neurônio (só aparece no "Mostrar notas"): marquinha 📝 no nome
        label: `${showNotes && !isNeuron(n) ? '📝 ' : ''}${locked ? '🔒' : n.title || tx('Sem título')}`,
        color: glowColor(base, t),
        glow: glowSize(t),
        x: n.x,
        y: n.y
      };
    });
    if (tagNodes) {
      const used = new Set();
      visible.forEach((n) => (n.tags || []).forEach((t) => used.add(t)));
      used.forEach((t) => nodes.push({ id: `tag:${t}`, kind: 'tag', label: `#${t}`, color: tagColor(t) }));
      visible.forEach((n) =>
        (n.tags || []).forEach((t) => noteLinks.push({ source: n.id, target: `tag:${t}`, kind: 'tag', distance: 70 }))
      );
    }
    noteLinks = noteLinks.map((l) => ({ ...l }));
    return { nodes, links: noteLinks };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as cores das tags mudam o desenho
  }, [notes, links, selectedTags, matchAll, tagNodes, hideOrphans, activeId, store.view.tagColors, lockVer, store.folders, store.boards, store.boardFolders, mapHidden, showNotes]);

  // Busca: destaca os neurônios encontrados (os outros ficam claros)
  const highlightIds = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return new Set(
      notes
        .filter((n) => !noteLockerAll(n, { folders: store.folders || [], boards: store.boards || [], boardFolders: store.boardFolders || [] }))
        .filter((n) => (n.title || '').toLowerCase().includes(q) || plainText(n.content).toLowerCase().includes(q) || (n.tags || []).some((t) => t.includes(q)))
        .map((n) => n.id)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- lockVer: abrir/trancar muda o resultado
  }, [query, notes, lockVer, store.folders, store.boards, store.boardFolders]);

  // ---------- Teclado (só quando este modo está aberto) ----------
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (e.defaultPrevented) return;
        // Esc com o seletor de cor aberto só fecha o seletor
        if (document.querySelector('.nr-color-pop')) return;
        if (isTyping(document.activeElement)) return document.activeElement.blur();
        if (activeIdRef.current) return closeTab(activeIdRef.current);
        return undefined;
      }
      if (isTyping(document.activeElement) || e.ctrlKey || e.metaKey || e.altKey) return undefined;
      // Shift+N: novo neurônio (só N abre as notas, em qualquer modo)
      if (e.key.toLowerCase() === 'n' && e.shiftKey) {
        e.preventDefault();
        createNeuron();
      } else if (e.key === '/' || e.key === ' ') {
        // "/" ou Espaço: buscar neurônio
        e.preventDefault();
        searchRef.current?.focus();
      }
      return undefined;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [createNeuron, closeTab]);

  // ---------- Divisória arrastável ----------
  const startResize = (e) => {
    e.preventDefault();
    const box = splitRef.current.getBoundingClientRect();
    const move = (ev) => setSplit(Math.min(0.75, Math.max(0.25, (box.right - ev.clientX) / box.width)));
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const editorOpen = openIds.length > 0;
  const showEditor = editorOpen && (!narrow || activeId);

  return (
    <div className={`arvore-root nr-root ${dark ? 'dark-mode' : ''}`}>
      <main className="tree-page nr-page">
        <header className="top-bar">
          {/* Configurações, noturno e ferramentas ficam nos botões padrão do programa */}
          <div className="top-left" />

          <div className="top-center">
            <h1>{tx('NEURÔNIOS')}</h1>
            <div className="nr-stats">
              {showNotes ? tx('{allNotesCount} {v2} no total · ', { allNotesCount, v2: allNotesCount === 1 ? tx('nota') : tx('notas') }) : ''}
              {notes.filter(isNeuron).length} {notes.filter(isNeuron).length === 1 ? tx('neurônio') : tx('neurônios')} · {links.length} {links.length === 1 ? tx('ligação') : tx('ligações')}
            </div>
          </div>

          <div className="top-right" />
        </header>

        {mapOpen && (
          <div
            ref={mapRef}
            className="nr-map-float"
            style={mapWin.style ? { ...mapWin.style, height: 'auto' } : undefined}
            role="dialog"
            aria-label={tx('Mapa dos neurônios')}
          >
            <div
              className="nr-map-float-bar"
              onPointerDown={(e) => mapWin.start(e, 'move', mapRef.current)}
              onDoubleClick={() => mapWin.reset()}
              title={tx('Arraste para mover · duplo clique volta ao lugar')}
            >
              <span>{tx('🧠 Mapa dos neurônios')}</span>
              <button type="button" className="nr-map-float-x" onClick={() => setMapOpen(false)} title={tx('Fechar (Esc)')} aria-label={tx('Fechar')}>
                ✕
              </button>
            </div>
              <div className="nr-forces-panel nr-forces-body">
                {[
                  ['center', 'Força central', 'Puxa os neurônios soltos para o meio'],
                  ['repel', 'Força de repulsão', 'Quanto os neurônios se empurram'],
                  ['link', 'Força das ligações', 'Quanto as ligações puxam os ligados'],
                  ['distance', 'Distância das ligações', 'Tamanho de cada fio']
                ].map(([k, label, hint]) => {
                  const [min, max, stepV] = FORCE_LIMITS[k];
                  return (
                    <label key={k} className="nr-force" title={tx(hint)}>
                      <span>{tx(label)}</span>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={stepV}
                        value={forces[k]}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setForces((f) => ({ ...f, [k]: v }));
                        }}
                      />
                    </label>
                  );
                })}
                <button
                  type="button"
                  className="btn small"
                  onClick={() => {
                    sfx.play('tick');
                    setForces({ ...DEFAULT_FORCES });
                  }}
                >
                  {tx('↺ Restaurar padrão')}
                </button>
              </div>
            <p className="nr-map-float-tip">
              <kbd>Shift</kbd>+<kbd>N</kbd> {tx('novo neurônio · dois cliques no mapa também criam')}
              <br />
              <kbd>V</kbd> {tx('faz variar os neurônios (rearruma o mapa)')}
            </p>
          </div>
        )}

        {store.saveError && <div className="storage-warning">{tx('⚠️ O navegador recusou salvar (espaço cheio). Exporte um backup no ⚙️.')}</div>}

        {/* Busca + filtro de tags */}
        <div className="nr-filters">
          <div className="nr-search-line">
          <SearchBox
            inputRef={searchRef}
            query={query}
            setQuery={setQuery}
            store={store}
            onPickNeuron={(id) => open(id, true)}
            onPickNote={(id) => {
              sfx.play('open');
              openNoteInPanel(id);
            }}
          />
          <button
            type="button"
            className={`nr-show-notes ${showNotes ? 'on' : ''}`}
            aria-pressed={showNotes}
            onClick={() => {
              sfx.play('tick');
              setShowNotes((v) => !v);
            }}
            title={showNotes ? tx('Voltar a mostrar só os neurônios') : tx('Ver todas as notas no mapa, como se fossem neurônios (só para ver: nada muda nelas)')}
          >
            {showNotes ? tx('{allNotesCount} {v2} · Esconder', { allNotesCount, v2: allNotesCount === 1 ? tx('nota') : tx('notas') }) : tx('Mostrar notas')}
          </button>
          </div>
          <TagScroller>
          <div className="nr-tag-filter" role="group" aria-label={tx('Filtrar por tags')}>
            {mapTags.length === 0 && <span className="muted small">{tx('Sem tags ainda')}</span>}
            {mapTags.map(({ tag, count }) => (
              <button
                key={tag}
                type="button"
                className={`nr-filter-chip ${selectedTags.includes(tag) ? 'on' : ''}`}
                style={{ '--tag': tagColor(tag) }}
                onClick={() => toggleTag(tag)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setTagPick({ tag, x: e.clientX, y: e.clientY });
                }}
                title={tx('Clique para filtrar · botão direito para mudar a cor')}
              >
                #{tag} <small>{count}</small>
              </button>
            ))}
          </div>
          </TagScroller>
          {selectedTags.length > 1 && (
            <button type="button" className="btn small" onClick={() => setView({ matchAll: !matchAll })} title={tx('Como combinar as tags')}>
              {matchAll ? tx('Todas as tags') : tx('Qualquer tag')}
            </button>
          )}
          {selectedTags.length > 0 && (
            <button type="button" className="btn small dashed" onClick={() => setView({ tags: [] })}>
              {tx('Limpar filtro')}
            </button>
          )}
        </div>

        <div
          ref={splitRef}
          className={`nr-split ${showEditor ? 'with-editor' : ''} ${narrow ? 'narrow' : ''} ${editorWin.floating ? 'editor-floating' : ''}`}
          style={showEditor && !narrow ? { '--nr-editor': `${Math.round(split * 100)}%` } : undefined}
        >
          {!(narrow && showEditor) && (
            <Graph
              nodes={graph.nodes}
              links={graph.links}
              activeId={activeId}
              openIds={openIds}
              highlightIds={highlightIds}
              resizeKey={`${showEditor}-${split}-${editorWin.floating}`}
              onOpen={(id, newTab) => {
                if (id.startsWith('tag:')) return toggleTag(id.slice(4));
                return open(id, newTab || !activeId);
              }}
              onCreateAt={(x, y) => createNeuron({ x, y })}
              onSettle={store.savePositions}
              onDeleteMany={deleteMany}
              forces={forces}
            />
          )}

          {showEditor && !narrow && !editorWin.floating && <div className="nr-resizer" onPointerDown={startResize} title={tx('Arraste para redimensionar')} />}

          {showEditor && (
            <EditorPane
              store={store}
              openIds={openIds}
              activeId={activeId}
              onActivate={setActiveId}
              onCloseTab={closeTab}
              onCloseAll={closeAll}
              onOpen={(id, newTab) => open(id, newTab)}
              onDelete={deleteNeuron}
              onBackToMap={narrow ? () => setActiveId(null) : null}
              fw={{ ...editorWin, enabled: !narrow }}
            />
          )}
        </div>

        {graph.nodes.length === 0 && !showEditor && (
          <div className="nr-empty-map">
            {notes.length === 0 ? tx('Nenhum neurônio ainda. Aperte Shift+N ou dê dois cliques no mapa.') : tx('Nenhum neurônio com esse filtro.')}
          </div>
        )}

        {tagPick && (
          <ColorPicker
            x={tagPick.x}
            y={tagPick.y}
            title={tx('Cor da tag #{tag}', { tag: tagPick.tag })}
            value={tagColor(tagPick.tag)}
            onPick={(c) => {
              sfx.play('tick');
              store.setTagColor(tagPick.tag, c);
            }}
            onReset={() => {
              sfx.play('tick');
              store.setTagColor(tagPick.tag, null);
              setTagPick(null);
            }}
            resetLabel={tx('Cor automática')}
            onClose={() => setTagPick(null)}
          />
        )}

        {toast && (
          <div className="nr-toast" key={toast.id}>
            <span>{toast.text}</span>
            {toast.notes && (
              <button
                type="button"
                className="link-button"
                onClick={() => {
                  store.restoreNotes(toast.notes);
                  sfx.play('save');
                  setToast(null);
                }}
              >
                {tx('Desfazer')}
              </button>
            )}
            {toast.note && (
              <button
                type="button"
                className="link-button"
                onClick={() => {
                  store.restoreNote(toast.note);
                  sfx.play('save');
                  open(toast.note.id, true);
                  setToast(null);
                }}
              >
                {tx('Desfazer')}
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
