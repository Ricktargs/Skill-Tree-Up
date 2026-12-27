import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import '../arvore/App.css';
import '../arvore/ui.css';
import './neuronios.css';
import './kanban.css';
import { useNeuronios } from './store.js';
import { boardIsHidden, boardLinkId } from './boardLink.js';
import { useUiTheme } from '../../shared/uiTheme.js';
import { setKanbanOpen } from '../../shared/kanbanPanel.js';
import { openNoteInPanel, isNotesPanelOpen } from '../../shared/notesPanel.js';
import { isNewWindowClick, openNoteWindow } from '../../shared/noteWindows.js';
import { raiseWindow } from '../../shared/windowManager.js';
import { putMedia, shrinkImage, useMediaUrl } from '../../shared/mediaStore.js';
import { ask } from '../../shared/Dialog.jsx';
import EmojiPicker from './EmojiPicker.jsx';
import NoteIcon from './NoteIcon.jsx';
import { useIsMobile, useWindowSizes } from '../../shared/useFloatingWindow.js';
import WindowSizes from '../../shared/WindowSizes.jsx';
import { sfx } from '../arvore/lib/sound.js';
import { PresetEditor, createFromPreset, emptyPreset } from './Presets.jsx';
import { askNewLock, askRemoveLock, askUnlock, isClosed, isUnlocked, noteLocker, relockId, relockScope, unlockId, useLocks } from '../../shared/locks.js';
import ToolIcon from '../../shared/ToolIcon.jsx';
import { tx, getLocale } from '../../i18n/index.jsx';

// capa do grupo (coluna): faixa de imagem no topo
function GroupCover({ id }) {
  const url = useMediaUrl(id);
  if (!url) return null;
  return <div className="kb-group-cover" style={{ backgroundImage: `url("${url}")` }} />;
}

// =========================================================
// KANBAN (K) — quadros no estilo do Notion, feitos das suas notas
// Cada quadro tem grupos (colunas coloridas) e cartões. Cartão = nota:
// clicar abre a nota no editor ✏️; a nota pode ter uma foto de capa.
// Arrastar cartões entre grupos, arrastar grupos para mudar a ordem.
// Os dados ficam junto das notas (store dos Neurônios, por perfil).
// =========================================================

// Cores dos grupos (parecidas com as do Notion, ficam bem no claro e no escuro)
const KB_COLORS = [
  ['Cinza', '#8b8b8b'],
  ['Marrom', '#a27763'],
  ['Laranja', '#d9730d'],
  ['Amarelo', '#cb912f'],
  ['Verde', '#4f9768'],
  ['Azul', '#447acb'],
  ['Roxo', '#865db0'],
  ['Rosa', '#c14c8a'],
  ['Vermelho', '#d44c47']
];
const kid = (p) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const DEFAULT_GROUPS = ['Ideias', 'Esboços', 'Em andamento', 'Concluídos'];
const GROUP_COLORS = ['#447acb', '#a27763', '#c14c8a', '#4f9768', '#d9730d', '#865db0', '#cb912f', '#d44c47', '#8b8b8b'];
// preset: { boardTitle, groups: [nome] } (engrenagem do ＋ Novo quadro)
const newBoard = (n, preset = null) => ({
  id: kid('kb'),
  title: (preset && preset.boardTitle && preset.boardTitle.trim()) || (n ? tx('Quadro {v1}', { v1: n + 1 }) : tx('Meu quadro')),
  layout: 'board',
  groups: (preset && preset.groups && preset.groups.length ? preset.groups : DEFAULT_GROUPS).map((name, i) => ({ id: kid('kg'), name: tx(name), color: GROUP_COLORS[i % GROUP_COLORS.length] })),
  cards: []
});

// Dentro do Quadro Digital o Kanban fica com zoom: os menus dele abrem numa
// camada de fora (sem zoom), senão sairiam do lugar e do tamanho
export const KbLayerHost = createContext(null);
function InLayer({ children }) {
  const host = useContext(KbLayerHost);
  return host ? createPortal(children, host) : children;
}

// Janelinha (menu) presa à tela, sem sair pelas bordas
function Pop({ x, y, onClose, children, width = 230 }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ left: x, top: y });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({ left: Math.max(8, Math.min(x, window.innerWidth - r.width - 8)), top: Math.max(8, Math.min(y, window.innerHeight - r.height - 8)) });
  }, [x, y]);
  useEffect(() => {
    const down = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    const key = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    setTimeout(() => window.addEventListener('pointerdown', down), 0);
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('keydown', key, true);
    };
  }, [onClose]);
  return (
    <InLayer>
      <div ref={ref} className="kb-pop" style={{ ...pos, width }} role="menu">
        {children}
      </div>
    </InLayer>
  );
}

// ---------- Filtros de quadros (botão F) ----------
// Lista de filtros com marcar/desmarcar. No quadro: escolhe os filtros dele
// (e cria filtros novos). Embaixo de "Todos": escolhe quais quadros aparecem.
const FilterIcon = () => (
  <span className="kb-f-icon" aria-hidden="true">
    F
  </span>
);
function FilterPop({ x, y, onClose, title, filters, selected, onToggle, onCreate, onDelete, onClear, hint, counts }) {
  const [name, setName] = useState('');
  const create = () => {
    const n = name.trim();
    if (!n) return;
    onCreate(n);
    setName('');
  };
  return (
    <Pop x={x} y={y} onClose={onClose} width={240}>
      <div className="kb-pop-sep">{title}</div>
      {!filters.length && <p className="kb-pop-hint">{tx('Nenhum filtro ainda.')}{onCreate ? tx(' Crie o primeiro aqui embaixo.') : tx(' Crie pelo botão F de um quadro.')}</p>}
      <div className="kb-filter-list">
        {filters.map((f) => {
          const on = selected.includes(f.id);
          return (
            <div key={f.id} className={`kb-filter-item ${on ? 'on' : ''}`}>
              <button type="button" role="menuitemcheckbox" aria-checked={on} onClick={() => onToggle(f.id)}>
                <span className="kb-filter-check">{on ? '✓' : ''}</span>
                <span className="kb-filter-name">{f.name}</span>
                {counts && <small>{counts[f.id] || 0}</small>}
              </button>
              {onDelete && (
                <button type="button" className="kb-filter-del" title={tx('Excluir o filtro “{name}”', { name: f.name })} aria-label={tx('Excluir o filtro {name}', { name: f.name })} onClick={() => onDelete(f)}>
                  ✕
                </button>
              )}
            </div>
          );
        })}
      </div>
      {onCreate && (
        <div className="kb-filter-new">
          <input
            value={name}
            maxLength={40}
            placeholder={tx('Novo filtro…')}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                create();
              }
            }}
          />
          <button type="button" onClick={create} disabled={!name.trim()} title={tx('Criar e colocar neste quadro')}>
            ＋
          </button>
        </div>
      )}
      {onClear && selected.length > 0 && (
        <>
          <div className="kb-pop-line" />
          <button type="button" onClick={onClear}>
            {tx('✕ Mostrar todos os quadros')}
          </button>
        </>
      )}
      {hint && <p className="kb-pop-hint">{hint}</p>}
    </Pop>
  );
}

// ---------- Capa do cartão (com ajuste de posição e altura) ----------
// Ajustando: arrastar a foto escolhe a parte que aparece (object-position)
// e arrastar a borda de baixo muda a altura. Fica salvo na nota
// (coverPos e coverH) e vale também para a capa dentro do ✏️.
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
function CardCover({ url, note, adjusting, onAdjustEnd, onSave, gallery }) {
  const imgRef = useRef(null);
  const boxRef = useRef(null);
  const baseH = gallery ? 150 : 132;
  // enquanto arrasta, mostra o rascunho; ao soltar grava na nota
  const [draft, setDraft] = useState(null); // { pos, h }
  const pos = (draft && draft.pos) || note.coverPos || { x: 50, y: 50 };
  const h = (draft && draft.h) || note.coverH || baseH;
  const setPos = (p) => setDraft((d) => ({ ...(d || {}), pos: p }));
  const setH = (v) => setDraft((d) => ({ ...(d || {}), h: v }));
  const latest = useRef({ pos, h });
  useEffect(() => {
    latest.current = { pos, h };
  });

  const drag = (e, kind) => {
    e.preventDefault();
    e.stopPropagation();
    const img = imgRef.current;
    const box = boxRef.current;
    if (!img || !box) return;
    const sx = e.clientX;
    const sy = e.clientY;
    const start = { ...latest.current.pos };
    const startH = latest.current.h;
    const bw = box.clientWidth;
    const bh = box.clientHeight;
    const nw = img.naturalWidth || bw;
    const nh = img.naturalHeight || bh;
    const k = Math.max(bw / nw, bh / nh);
    const overX = Math.max(1, nw * k - bw);
    const overY = Math.max(1, nh * k - bh);
    let cur = { pos: start, h: startH };
    document.body.classList.add('fw-dragging');
    const move = (ev) => {
      if (kind === 'size') {
        cur = { ...cur, h: clampN(Math.round(startH + ev.clientY - sy), 60, 420) };
        setH(cur.h);
      } else {
        cur = { ...cur, pos: { x: clampN(start.x - ((ev.clientX - sx) / overX) * 100, 0, 100), y: clampN(start.y - ((ev.clientY - sy) / overY) * 100, 0, 100) } };
        setPos(cur.pos);
      }
    };
    const up = () => {
      document.body.classList.remove('fw-dragging');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      onSave({ coverPos: { x: Math.round(cur.pos.x), y: Math.round(cur.pos.y) }, coverH: cur.h });
      setDraft(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <div ref={boxRef} className={`kb-cover-box ${adjusting ? 'adjusting' : ''}`} style={{ height: `calc(${h}px * var(--kb-cover-scale, 1))` }}>
      <img ref={imgRef} className="kb-cover" src={url} alt="" draggable={false} style={{ objectPosition: `${pos.x}% ${pos.y}%` }} />
      {adjusting && (
        <div className="kb-cover-adjust" onPointerDown={(e) => drag(e, 'pos')} onClick={(e) => e.stopPropagation()}>
          <span className="kb-cover-tip">{tx('✥ Arraste para posicionar')}</span>
          <button
            type="button"
            className="kb-cover-done"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onAdjustEnd();
            }}
          >
            {tx('Pronto')}
          </button>
          <button
            type="button"
            className="kb-cover-reset"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              setDraft(null);
              onSave({ coverPos: null, coverH: null });
            }}
            title={tx('Voltar ao centro e à altura normal')}
          >
            ↺
          </button>
          <span className="kb-cover-size" onPointerDown={(e) => drag(e, 'size')} title={tx('Arraste para mudar a altura')} />
        </div>
      )}
    </div>
  );
}

// O que está sendo arrastado agora, visto por TODOS os quadros
// (assim uma página pode ir de um quadro para outro)
const kbDrag = { current: null }; // { kind: 'card' | 'group', id, boardId }

// ---------- Linha da visualização em lista ----------
function ListRow({ note, group, onOpen, onMenu, locked }) {
  if (locked) note = { ...note, title: tx('Nota bloqueada'), emoji: '🔒', icon: null, cover: null, tags: [] };
  return (
    <div
      className="kb-list-row"
      role="row"
      onClick={onOpen}
      onContextMenu={(e) => {
        e.preventDefault();
        onMenu(e.clientX, e.clientY);
      }}
      title={tx('Clique abre a nota · botão direito: mais opções')}
    >
      <span className="kb-list-name">
        <span className="kb-card-ico">
          <NoteIcon note={note} />
        </span>
        <span className="kb-list-title">{note.title || tx('Sem título')}</span>
        {note.cover && <small className="kb-list-cover" title={tx('Tem capa')}>🖼</small>}
      </span>
      <span>
        {group && (
          <span className="kb-pill kb-pill-sm" style={{ '--kb': group.color }}>
            {tx(group.name)}
          </span>
        )}
      </span>
      <span className="kb-list-tags">{(note.tags || []).map((t) => `#${t}`).join(' ')}</span>
      <span className="kb-list-date">{shortDate(note.updatedAt || note.createdAt)}</span>
      <button
        type="button"
        className="kb-list-more"
        onClick={(e) => {
          e.stopPropagation();
          const r = e.currentTarget.getBoundingClientRect();
          onMenu(r.left - 180, r.bottom + 4);
        }}
        aria-label={tx('Mais opções')}
      >
        ⋯
      </button>
    </div>
  );
}

// ---------- Cartão ----------
// Cor da porcentagem conforme avança: vermelho → amarelo → azul claro →
// azul escuro → verde (100%). No 0 a barrinha fica vazia (escura).
const pctColor = (p) => (p >= 100 ? '#2f9e44' : p >= 75 ? '#1f4fd1' : p >= 50 ? '#4dabf7' : p >= 25 ? '#f2c200' : '#e03131');

// ％ Porcentagem no menu do cartão: liga, arrasta de 0 a 100% e tira
function PctMenu({ note, onChange }) {
  const has = typeof note.progress === 'number';
  const [open, setOpen] = useState(has);
  const val = has ? Math.round(note.progress) : 0;
  if (!open)
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          if (!has) onChange(0);
        }}
      >
        {tx('％ Adicionar porcentagem')}
      </button>
    );
  return (
    <div className="kb-pct-edit" onClick={(e) => e.stopPropagation()}>
      <div className="kb-pct-edit-head">
        <span>{tx('％ Porcentagem')}</span>
        <strong>{val}%</strong>
        <button
          type="button"
          className="kb-pct-x"
          title={tx('Tirar a porcentagem')}
          aria-label={tx('Tirar a porcentagem')}
          onClick={() => {
            onChange(null);
            setOpen(false);
          }}
        >
          ✕
        </button>
      </div>
      <input
        type="range"
        min="0"
        max="100"
        step="1"
        value={val}
        style={{ '--pct': `${val}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={tx('Porcentagem')}
      />
      <div className="kb-pct-quick">
        {[0, 25, 50, 75, 100].map((n) => (
          <button key={n} type="button" className={val === n ? 'on' : ''} onClick={() => onChange(n)}>
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

function Card({ note, color, dragging, dropClass, onOpen, onMenu, onCoverFile, dragProps, gallery, groupName, adjusting, onAdjust, onAdjustEnd, onSaveCover, locked, onIcon, pinned }) {
  // nota com cadeado (dela ou da pasta): sem título nem capa até abrir com a senha
  if (locked) note = { ...note, title: tx('Nota bloqueada'), emoji: '🔒', icon: null, cover: null, avatar: null };
  // clicar direto no ícone troca o emoji (ou manda um ícone do PC)
  const iconBtn = (cls) => (
    <span
      className={`${cls} kb-icon-pick`}
      role="button"
      tabIndex={-1}
      title={locked ? undefined : tx('Trocar o ícone')}
      onClick={(e) => {
        if (locked || !onIcon) return;
        e.stopPropagation();
        const r = e.currentTarget.getBoundingClientRect();
        onIcon(r.left, r.bottom + 6);
      }}
    >
      <NoteIcon note={note} />
    </span>
  );
  const cover = useMediaUrl(note.cover || null);
  const avatar = useMediaUrl(note.avatar || null); // imagem ícone (bolinha)
  // % de progresso: na capa (canto de baixo) ou, sem capa, no canto de cima do título
  const pct = !locked && typeof note.progress === 'number' ? Math.max(0, Math.min(100, Math.round(note.progress))) : null;
  const pctBadge = (where) =>
    pct === null ? null : (
      <span className={`kb-pct ${where} ${pct === 100 ? 'done' : ''}`} style={{ '--pct': `${pct}%`, '--pct-c': pctColor(pct) }} title={tx('{pct}% feito', { pct })}>
        {pct}%
      </span>
    );
  return (
    <div
      className={`kb-card ${dragging ? 'dragging' : ''} ${pinned ? 'is-pinned' : ''} ${pct !== null && !cover && !gallery ? 'has-pct' : ''} ${avatar ? 'has-avatar' : ''} ${dropClass} ${gallery ? 'kb-card-gallery' : ''} ${adjusting ? 'is-adjusting' : ''}`}
      style={{ '--kb': color }}
      onClick={adjusting ? undefined : onOpen}
      onContextMenu={(e) => {
        e.preventDefault();
        onMenu(e.clientX, e.clientY);
      }}
      title={tx('Clique abre a nota · arraste para mover · botão direito: capa e mais')}
      {...dragProps}
      draggable={adjusting ? false : dragProps.draggable}
      onDrop={(e) => {
        // soltar uma foto do computador em cima do cartão: vira a capa
        const file = [...(e.dataTransfer.files || [])].find((f) => /^image\//.test(f.type));
        if (file) {
          e.preventDefault();
          e.stopPropagation();
          onCoverFile(file);
          return;
        }
        if (dragProps.onDrop) dragProps.onDrop(e);
      }}
    >
      {cover ? (
        <div
          onDoubleClick={(e) => {
            e.stopPropagation();
            onAdjust();
          }}
          title={tx('Duplo clique: ajustar a capa')}
          className="kb-cover-wrap"
        >
          <CardCover url={cover} note={note} gallery={gallery} adjusting={adjusting} onAdjustEnd={onAdjustEnd} onSave={onSaveCover} />
          {avatar && !adjusting && <img className="kb-avatar on-cover" src={avatar} alt="" draggable={false} />}
          {!adjusting && pctBadge('on-cover')}
        </div>
      ) : gallery ? (
        <div className="kb-cover kb-cover-empty kb-cover-wrap">
          {avatar ? <img className="kb-avatar big" src={avatar} alt="" draggable={false} /> : iconBtn('kb-cover-ico')}
          {pctBadge('on-cover')}
        </div>
      ) : null}
      <div className="kb-card-body">
        {!cover && avatar && !gallery && <img className="kb-avatar inline" src={avatar} alt="" draggable={false} />}
        {!(gallery && !cover) && iconBtn('kb-card-ico')}
        <span className="kb-card-title">{note.title || tx('Sem título')}</span>
        {!cover && !gallery && pctBadge('on-title')}
        {pinned && (
          <span className="kb-pin" title={tx('Fixada no topo')}>
            📌
          </span>
        )}
      </div>
      {gallery && groupName && (
        <span className="kb-pill kb-pill-sm" style={{ '--kb': color }}>
          {tx(groupName)}
        </span>
      )}
      <button
        type="button"
        className="kb-card-more"
        onClick={(e) => {
          e.stopPropagation();
          const r = e.currentTarget.getBoundingClientRect();
          onMenu(r.left, r.bottom + 4);
        }}
        aria-label={tx('Mais opções')}
      >
        ⋯
      </button>
    </div>
  );
}

// Ordem dos cartões (vale para quadro, galeria e lista)
const SORTS = [
  ['manual', '✋ Do meu jeito (arrastando)'],
  ['az', 'A → Z'],
  ['za', 'Z → A'],
  ['new', 'Mais novas primeiro'],
  ['old', 'Mais antigas primeiro'],
  ['edited', 'Editadas por último primeiro']
];
const SORT_SHORT = { manual: '', az: 'A–Z', za: 'Z–A', new: 'Novas', old: 'Antigas', edited: 'Editadas' };
const sortCardsBy = (mode, cards, byId) => {
  if (!mode || mode === 'manual') return cards;
  const t = (c) => byId.get(c.noteId) || {};
  const cmp = {
    az: (a, b) => (t(a).title || '').localeCompare(t(b).title || '', 'pt-BR', { sensitivity: 'base' }),
    za: (a, b) => (t(b).title || '').localeCompare(t(a).title || '', 'pt-BR', { sensitivity: 'base' }),
    new: (a, b) => String(t(b).createdAt || '').localeCompare(String(t(a).createdAt || '')),
    old: (a, b) => String(t(a).createdAt || '').localeCompare(String(t(b).createdAt || '')),
    edited: (a, b) => String(t(b).updatedAt || '').localeCompare(String(t(a).updatedAt || ''))
  }[mode];
  if (!cmp) return cards;
  // 📌 fixadas: ficam em cima, na ordem em que estão (a ordem escolhida não mexe nelas)
  const pinned = cards.filter((c) => c.pinned);
  return [...pinned, ...cards.filter((c) => !c.pinned).sort(cmp)];
};
const shortDate = (iso) => {
  try {
    return new Date(iso).toLocaleDateString(getLocale(), { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return '';
  }
};

// ---------- Quadro ----------
function Board(props) {
  useLocks();
  // quadro trancado: só o nome e o cadeado até digitar a senha
  if (isClosed(props.board)) return <LockedBoard board={props.board} />;
  return <OpenBoard {...props} />;
}

function LockedBoard({ board }) {
  const open = async () => {
    if (await askUnlock(board, 'o quadro', 'kb')) sfx.play('open');
  };
  return (
    <section className="kb-board kb-board-locked" data-board-id={board.id}>
      <button
        type="button"
        className="kb-locked-card"
        onClick={open}
        onContextMenu={(e) => {
          e.preventDefault();
          open();
        }}
        title={tx('Clique e digite a senha para ver o quadro')}
      >
        <span className="kb-locked-ico" aria-hidden="true">
          🔒
        </span>
        <span className="kb-locked-text">
          <strong>{board.title}</strong>
          <small>{tx('Quadro bloqueado · clique para desbloquear')}</small>
        </span>
      </button>
    </section>
  );
}

function OpenBoard({ board, store, index, total, boardFolders = [], showHidden = false, prevId, nextId }) {
  // ↑ ↓ trocam de lugar com o quadro VISÍVEL de cima/de baixo (na pasta e no filtro abertos);
  // sem a lista visível (Quadro Digital), usa a ordem de todos os quadros
  const upId = prevId !== undefined ? prevId : index > 0 ? store.boards[index - 1]?.id : null;
  const downId = nextId !== undefined ? nextId : index < total - 1 ? store.boards[index + 1]?.id : null;
  const swapWith = (otherId) =>
    otherId &&
    store.setBoards((bs) => {
      const l = [...bs];
      const i = l.findIndex((b) => b.id === board.id);
      const j = l.findIndex((b) => b.id === otherId);
      if (i < 0 || j < 0) return bs;
      [l[i], l[j]] = [l[j], l[i]];
      return l;
    });
  // 🙈 nota ocultada no editor de notas: some do quadro também (o 👁 do topo mostra)
  const visibleNote = (n) => Boolean(n) && (showHidden || !n.hidden);
  const layerHost = useContext(KbLayerHost);
  const { byId } = store;
  const update = (fn) => store.setBoards((bs) => bs.map((b) => (b.id === board.id ? fn(b) : b)));
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [title, setTitle] = useState(null); // renomeando o quadro
  const [adding, setAdding] = useState(null); // { groupId, text }
  const [renamingGroup, setRenamingGroup] = useState(null); // { id, name }
  const [menu, setMenu] = useState(null); // { kind: 'card'|'group'|'board', id, x, y }
  const [adjustId, setAdjustId] = useState(null); // capa sendo ajustada
  const [drag, setDrag] = useState(null); // { kind: 'card'|'group', id }
  const [dropAt, setDropAt] = useState(null); // { groupId, beforeId|null } ou { group: id, side }
  const dragRef = kbDrag;
  const fileRef = useRef(null);
  // terminou um arrastar em qualquer quadro: apaga as marcas de onde ia cair
  useEffect(() => {
    const on = () => {
      setDrag(null);
      setDropAt(null);
    };
    window.addEventListener('kb-drag-end', on);
    return () => window.removeEventListener('kb-drag-end', on);
  }, []);
  const coverFor = useRef(null);

  const groups = board.groups || [];
  const linkedFolder = (() => {
    const id = boardLinkId(board);
    return id ? (store.folders || []).find((f) => f.id === id) || null : null;
  })();
  const q = query.trim().toLowerCase();
  const sortMode = board.sort || 'manual';
  const cardsOf = (gid) =>
    sortCardsBy(
      sortMode,
      (board.cards || []).filter((c) => c.groupId === gid && visibleNote(byId.get(c.noteId)) && (!q || (byId.get(c.noteId).title || '').toLowerCase().includes(q))),
      byId
    );
  const firstGroup = groups[0] && groups[0].id;

  // ---------- Cartões ----------
  // P: presset da página nova deste quadro (o mesmo tipo de presset das notas)
  const pagePreset = board.pagePresetId ? (store.presets || []).find((x) => x.id === board.pagePresetId) || null : null;
  const [presetEdit, setPresetEdit] = useState(null);
  const createCard = (groupId, titleText, open = false) => {
    let n;
    if (pagePreset) {
      n = createFromPreset(store, pagePreset);
      // título escrito na hora vale mais que o do presset
      if (titleText && titleText !== 'Nova página' && titleText !== tx('Nova página')) store.updateNote(n.id, { title: titleText });
    } else n = store.addNote({ isNeuron: false, title: titleText || tx('Nova página') });
    update((b) => ({ ...b, cards: [...(b.cards || []), { noteId: n.id, groupId }] }));
    sfx.play('open');
    if (open) openNoteInPanel(n.id);
    return n;
  };
  const addExisting = (groupId, noteId) => {
    update((b) => ({ ...b, cards: [...(b.cards || []).filter((c) => c.noteId !== noteId), { noteId, groupId }] }));
    sfx.play('drop');
  };
  const moveCard = (noteId, groupId, beforeId, fromBoardId = board.id) => {
    // veio de outro quadro: sai de lá
    if (fromBoardId !== board.id) store.setBoards((bs) => bs.map((b) => (b.id === fromBoardId ? { ...b, cards: (b.cards || []).filter((c) => c.noteId !== noteId) } : b)));
    update((b) => {
      const old = (b.cards || []).find((c) => c.noteId === noteId);
      const rest = (b.cards || []).filter((c) => c.noteId !== noteId);
      const card = old && old.pinned ? { noteId, groupId, pinned: true } : { noteId, groupId };
      let i = beforeId ? rest.findIndex((c) => c.noteId === beforeId) : -1;
      if (i < 0) {
        // no fim do grupo: logo depois do último cartão dele
        let last = -1;
        rest.forEach((c, k) => {
          if (c.groupId === groupId) last = k;
        });
        i = last + 1 || rest.length;
      }
      rest.splice(i, 0, card);
      return { ...b, cards: rest };
    });
    sfx.play('drop');
  };
  const removeCard = (noteId) => update((b) => ({ ...b, cards: (b.cards || []).filter((c) => c.noteId !== noteId) }));
  // field: 'cover' (capa) ou 'avatar' (imagem ícone, a bolinha redonda)
  const setCover = async (noteId, file, field = 'cover') => {
    if (!file) return;
    try {
      const blob = await shrinkImage(file, field === 'avatar' ? 320 : 1100);
      const id = await putMedia(blob);
      store.updateNote(noteId, { [field]: id });
      sfx.play('grow');
    } catch {
      /* sem armazenamento de imagens */
    }
  };
  const pickCover = (noteId, field = 'cover') => {
    coverFor.current = { id: noteId, field };
    fileRef.current?.click();
  };
  // capa do GRUPO (faixa de imagem no topo da coluna)
  const pickGroupCover = (groupId) => {
    coverFor.current = { group: groupId, field: 'cover' };
    fileRef.current?.click();
  };
  const setGroupCover = async (groupId, file) => {
    try {
      const id = await putMedia(await shrinkImage(file, 900));
      updateGroup(groupId, { cover: id });
      sfx.play('grow');
    } catch {
      /* sem armazenamento de imagens */
    }
  };
  const [groupIconPick, setGroupIconPick] = useState(null); // { id, x, y }

  // ---------- Grupos ----------
  const addGroup = () => {
    const used = new Set(groups.map((g) => g.color));
    const color = (KB_COLORS.find(([, c]) => !used.has(c)) || KB_COLORS[0])[1];
    const g = { id: kid('kg'), name: 'Novo grupo', color };
    update((b) => ({ ...b, groups: [...(b.groups || []), g] }));
    setRenamingGroup({ id: g.id, name: g.name });
    sfx.play('folder');
  };
  const updateGroup = (id, fields) => update((b) => ({ ...b, groups: b.groups.map((g) => (g.id === id ? { ...g, ...fields } : g)) }));
  const moveGroup = (id, toIndex) =>
    update((b) => {
      const list = [...b.groups];
      const from = list.findIndex((g) => g.id === id);
      if (from < 0) return b;
      const [g] = list.splice(from, 1);
      list.splice(Math.max(0, Math.min(toIndex, list.length)), 0, g);
      return { ...b, groups: list };
    });
  const removeGroup = async (g) => {
    const count = (board.cards || []).filter((c) => c.groupId === g.id).length;
    const ok = await ask({
      title: tx('Excluir o grupo “{name}”?', { name: g.name }),
      message: count ? tx('Os {count} cartão(ões) dele saem do quadro. As notas continuam guardadas no ✏️.', { count }) : tx('O grupo está vazio.'),
      yes: tx('Excluir grupo'),
      danger: true
    });
    if (!ok) return;
    sfx.play('delete');
    update((b) => ({ ...b, groups: b.groups.filter((x) => x.id !== g.id), cards: (b.cards || []).filter((c) => c.groupId !== g.id) }));
  };

  // ---------- Arrastar ----------
  const endDrag = () => {
    dragRef.current = null;
    setDrag(null);
    setDropAt(null);
    window.dispatchEvent(new Event('kb-drag-end'));
  };
  const cardDrag = (noteId) => ({
    draggable: true,
    onDragStart: (e) => {
      e.stopPropagation();
      dragRef.current = { kind: 'card', id: noteId, boardId: board.id };
      e.dataTransfer.effectAllowed = 'move';
      try {
        e.dataTransfer.setData('text/plain', noteId);
      } catch {
        /* alguns navegadores não aceitam */
      }
      requestAnimationFrame(() => setDrag({ kind: 'card', id: noteId }));
    },
    onDragEnd: endDrag,
    onDragOver: (e) => {
      const d = dragRef.current;
      if (!d || d.kind !== 'card') return;
      e.preventDefault();
      e.stopPropagation();
      const r = e.currentTarget.getBoundingClientRect();
      const card = (board.cards || []).find((c) => c.noteId === noteId);
      if (!card || (d.id === noteId && d.boardId === board.id)) return;
      const list = cardsOf(card.groupId);
      const i = list.findIndex((c) => c.noteId === noteId);
      const before = e.clientY < r.top + r.height / 2 ? noteId : (list[i + 1] || {}).noteId || null;
      setDropAt((cur) => (cur && cur.groupId === card.groupId && cur.beforeId === before ? cur : { groupId: card.groupId, beforeId: before }));
    },
    onDrop: (e) => {
      const d = dragRef.current;
      if (!d || d.kind !== 'card') return;
      e.preventDefault();
      e.stopPropagation();
      if (dropAt) moveCard(d.id, dropAt.groupId, dropAt.beforeId === d.id ? null : dropAt.beforeId, d.boardId);
      endDrag();
    }
  });
  const columnDrop = (gid) => ({
    onDragOver: (e) => {
      const d = dragRef.current;
      if (!d || (d.kind === 'group' && d.boardId !== board.id)) return;
      e.preventDefault();
      if (d.kind === 'card') {
        setDropAt((cur) => (cur && cur.groupId === gid ? cur : { groupId: gid, beforeId: null }));
      } else if (d.kind === 'group' && d.id !== gid && d.boardId === board.id) {
        const r = e.currentTarget.getBoundingClientRect();
        const side = e.clientX < r.left + r.width / 2 ? 'before' : 'after';
        setDropAt((cur) => (cur && cur.group === gid && cur.side === side ? cur : { group: gid, side }));
      }
    },
    onDrop: (e) => {
      const d = dragRef.current;
      if (!d) return;
      e.preventDefault();
      if (d.kind === 'card') moveCard(d.id, gid, dropAt && dropAt.groupId === gid ? dropAt.beforeId : null, d.boardId);
      else if (d.kind === 'group' && d.boardId === board.id && d.id !== gid && dropAt && dropAt.group === gid) {
        const without = groups.filter((g) => g.id !== d.id);
        const i = without.findIndex((g) => g.id === gid);
        moveGroup(d.id, dropAt.side === 'before' ? i : i + 1);
        sfx.play('drop');
      }
      endDrag();
    }
  });
  const groupDrag = (gid) => ({
    draggable: !renamingGroup,
    onDragStart: (e) => {
      dragRef.current = { kind: 'group', id: gid, boardId: board.id };
      e.dataTransfer.effectAllowed = 'move';
      try {
        e.dataTransfer.setData('text/plain', gid);
      } catch {
        /* alguns navegadores não aceitam */
      }
      requestAnimationFrame(() => setDrag({ kind: 'group', id: gid }));
    },
    onDragEnd: endDrag
  });

  // ---------- Notas que já existem (para pôr no quadro) ----------
  const onBoard = useMemo(() => new Set((board.cards || []).map((c) => c.noteId)), [board.cards]);
  const suggestions = (text) => {
    const t = text.trim().toLowerCase();
    if (!t) return [];
    return store.notes.filter((n) => !onBoard.has(n.id) && (n.title || '').toLowerCase().includes(t)).slice(0, 5);
  };

  const renderAdd = (gid) =>
    adding && adding.groupId === gid ? (
      <div className="kb-adding">
        <input
          autoFocus
          className="kb-add-input"
          placeholder={pagePreset ? tx('Título… (Enter vazio: presset “{name}”)', { name: pagePreset.name }) : tx('Título da página… (Enter cria)')}
          value={adding.text}
          onChange={(e) => setAdding({ groupId: gid, text: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (adding.text.trim() || pagePreset) createCard(gid, adding.text.trim(), Boolean(pagePreset));
              setAdding({ groupId: gid, text: '' });
            }
            if (e.key === 'Escape') {
              e.stopPropagation();
              setAdding(null);
            }
          }}
          onBlur={() => setTimeout(() => setAdding((a) => (a && a.groupId === gid && !a.text.trim() ? null : a)), 150)}
        />
        {suggestions(adding.text).length > 0 && (
          <div className="kb-suggest">
            <small>{tx('Notas que já existem:')}</small>
            {suggestions(adding.text).map((n) => (
              <button
                key={n.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  addExisting(gid, n.id);
                  setAdding(null);
                }}
              >
                <NoteIcon note={n} /> {n.title || tx('Sem título')}
              </button>
            ))}
          </div>
        )}
      </div>
    ) : (
      <div className="kb-new-row">
        <button
          type="button"
          className="kb-new-card"
          onClick={() => {
            // com presset: cria a página já escrita do jeito dele e abre na hora
            if (pagePreset) createCard(gid, '', true);
            else setAdding({ groupId: gid, text: '' });
          }}
          title={pagePreset ? tx('Cria a página com o presset “{name}” e já abre', { name: pagePreset.name }) : undefined}
        >
          {tx('＋ Nova página')}
        </button>
        <button
          type="button"
          className={`kb-p-btn ${pagePreset ? 'on' : ''}`}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setMenu({ kind: 'pagePreset', id: board.id, x: r.left - 200, y: r.bottom + 6 });
          }}
          title={pagePreset ? tx('Presset da página nova: {name}', { name: pagePreset.name }) : tx('Pressets de página nova')}
          aria-label={tx('Pressets de página nova')}
        >
          P
        </button>
      </div>
    );

  const groupOf = (noteId) => {
    const c = (board.cards || []).find((x) => x.noteId === noteId);
    return c ? groups.find((g) => g.id === c.groupId) : null;
  };
  const cardProps = (c, g, gallery = false) => {
    const note = byId.get(c.noteId);
    return {

      note,
      color: g ? g.color : '#8b8b8b',
      gallery,
      groupName: g && g.name,
      dragging: drag && drag.kind === 'card' && drag.id === c.noteId && (!kbDrag.current || kbDrag.current.boardId === board.id),
      dropClass: !gallery && dropAt && dropAt.beforeId === c.noteId && drag && drag.id !== c.noteId ? 'drop-before' : '',
      onOpen: (e) => {
        sfx.play('tick');
        // Shift + clique: abre numa janela a mais (a nota aberta continua)
        if (isNewWindowClick(e)) openNoteWindow(c.noteId);
        else openNoteInPanel(c.noteId);
      },
      pinned: Boolean(c.pinned),
      onMenu: (x, y) => setMenu({ kind: 'card', id: c.noteId, x, y }),
      onIcon: (x, y) => setMenu({ kind: 'icon', id: c.noteId, x, y }),
      onCoverFile: (file) => setCover(c.noteId, file),
      adjusting: adjustId === c.noteId,
      onAdjust: () => setAdjustId(c.noteId),
      onAdjustEnd: () => {
        setAdjustId(null);
        sfx.play('tick');
      },
      onSaveCover: (fields) => store.updateNote(c.noteId, fields),
      locked: Boolean(noteLocker(byId.get(c.noteId), store.folders || [])),
      dragProps: gallery ? {} : cardDrag(c.noteId)
    };
  };

  const allCards = sortCardsBy(sortMode, (board.cards || []).filter((c) => visibleNote(byId.get(c.noteId)) && (!q || (byId.get(c.noteId).title || '').toLowerCase().includes(q))), byId);

  // Arrastar o fundo das colunas com o botão esquerdo: anda para os lados
  const panDown = (e) => {
    if (e.button !== 0 || e.pointerType === 'touch') return; // no toque o dedo já rola
    if (e.target.closest('.kb-card, .kb-col-head, button, input, textarea, select, .kb-adding, .kb-suggest')) return;
    const el = e.currentTarget;
    const sx = e.clientX;
    const sl = el.scrollLeft;
    let moved = false;
    const move = (ev) => {
      const dx = ev.clientX - sx;
      if (!moved && Math.abs(dx) < 4) return;
      if (!moved) {
        moved = true;
        el.classList.add('panning');
        document.body.classList.add('fw-dragging');
      }
      el.scrollLeft = sl - dx;
    };
    const up = () => {
      el.classList.remove('panning');
      document.body.classList.remove('fw-dragging');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <section className="kb-board" data-board-id={board.id}>
      <div
        className="kb-board-head"
        onContextMenu={(e) => {
          if (e.target.closest('input, textarea')) return;
          e.preventDefault();
          setMenu({ kind: 'board', id: board.id, x: e.clientX, y: e.clientY });
        }}
      >
        {board.lock && (
          <button
            type="button"
            className="kb-lock-open"
            onClick={() => {
              relockId(board.id);
              sfx.play('tick');
            }}
            title={tx('Quadro com senha (aberto agora) · clique para trancar')}
            aria-label={tx('Trancar o quadro')}
          >
            🔓
          </button>
        )}
        {title !== null ? (
          <input
            className="kb-title-input"
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onFocus={(e) => e.target.select()}
            onBlur={() => {
              update((b) => ({ ...b, title: title.trim() || b.title }));
              setTitle(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape') {
                e.stopPropagation();
                setTitle(null);
              }
            }}
          />
        ) : (
          <h2
            className="kb-title"
            draggable={boardFolders.length > 0}
            onDragStart={(e) => {
              e.dataTransfer.setData('application/x-kb-board', board.id);
              e.dataTransfer.effectAllowed = 'move';
            }}
            onDoubleClick={() => setTitle(board.title)}
            title={boardFolders.length ? tx('Duplo clique para renomear · arraste até uma pasta lá em cima para mover') : tx('Duplo clique para renomear')}
          >
            {board.title}
          </h2>
        )}
        {boardFolders.length > 0 && (
          <button
            type="button"
            className="kb-board-folder"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setMenu({ kind: 'move', id: board.id, x: r.left, y: r.bottom + 6 });
            }}
            title={tx('Mover este quadro para outra pasta')}
          >
            {(() => {
              const f = boardFolders.find((x) => x.id === board.folderId);
              return f ? `${f.emoji ? `${f.emoji} ` : ''}${f.name}` : tx('Sem pasta');
            })()}
            <span aria-hidden="true">▾</span>
          </button>
        )}
        {(() => {
          // 🔗 pasta de notas ligada (match total)
          const lf = linkedFolder;
          if (!lf) return null;
          return (
            <button
              type="button"
              className="kb-board-link"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setMenu({ kind: 'link', id: board.id, x: r.left, y: r.bottom + 6 });
              }}
              title={tx('Ligado à pasta de notas "{name}": o que entra ou sai de um entra ou sai do outro', { name: lf.name })}
            >
              ⇄ {lf.name}
            </button>
          );
        })()}
        {(() => {
          // F: filtros deste quadro
          const mine = (store.boardFilters || []).filter((f) => (board.filterIds || []).includes(f.id));
          return (
            <button
              type="button"
              className={`kb-board-filter ${mine.length ? 'on' : ''}`}
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setMenu({ kind: 'filters', id: board.id, x: r.left, y: r.bottom + 6 });
              }}
              title={mine.length ? tx('Filtros: {v1}', { v1: mine.map((f) => f.name).join(', ') }) : tx('Colocar este quadro em um filtro')}
              aria-label={tx('Filtros do quadro')}
            >
              <FilterIcon />
              {mine.length > 0 && <span className="kb-board-filter-names">{mine.map((f) => f.name).join(' · ')}</span>}
            </button>
          );
        })()}
        <div className="kb-tools">
          {searchOpen && (
            <input
              autoFocus
              className="kb-search"
              placeholder={tx('Buscar neste quadro…')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setQuery('');
                  setSearchOpen(false);
                }
              }}
            />
          )}
          <button type="button" className={`kb-icon ${searchOpen ? 'on' : ''}`} onClick={() => (searchOpen && !query ? setSearchOpen(false) : setSearchOpen(true))} title={tx('Buscar')} aria-label={tx('Buscar')}>
            <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
              <circle cx="8.5" cy="8.5" r="5.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <path d="M12.5 12.5 17 17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
          <button
            type="button"
            className={`kb-icon kb-sort-btn ${sortMode !== 'manual' ? 'on' : ''}`}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setMenu({ kind: 'sort', id: board.id, x: r.left - 120, y: r.bottom + 6 });
            }}
            title={tx('Ordenar os cartões')}
            aria-label={tx('Ordenar os cartões')}
          >
            ⇅{SORT_SHORT[sortMode] && <small>{tx(SORT_SHORT[sortMode])}</small>}
          </button>
          <button type="button" className="kb-icon" onClick={(e) => setMenu({ kind: 'board', id: board.id, x: e.clientX - 200, y: e.clientY + 10 })} title={tx('Opções do quadro')} aria-label={tx('Opções do quadro')}>
            ⋯
          </button>
          <button type="button" className="kb-nova" onClick={() => firstGroup && createCard(firstGroup, tx('Nova página'), true)} disabled={!firstGroup} title={tx('Nova página no primeiro grupo (abre para escrever)')}>
            {tx('Nova')}
          </button>
        </div>
      </div>

      <div className="kb-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={board.layout !== 'gallery'} className={board.layout !== 'gallery' ? 'on' : ''} onClick={() => update((b) => ({ ...b, layout: 'board' }))}>
          <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
            <rect x="2.5" y="3.5" width="4" height="13" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <rect x="8" y="3.5" width="4" height="9" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <rect x="13.5" y="3.5" width="4" height="11" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          {tx('Quadro')}
        </button>
        <button type="button" role="tab" aria-selected={board.layout === 'gallery'} className={board.layout === 'gallery' ? 'on' : ''} onClick={() => update((b) => ({ ...b, layout: 'gallery' }))}>
          <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
            <rect x="2.5" y="2.5" width="6.5" height="6.5" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <rect x="11" y="2.5" width="6.5" height="6.5" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <rect x="2.5" y="11" width="6.5" height="6.5" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <rect x="11" y="11" width="6.5" height="6.5" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          {tx('Galeria')}
        </button>
        <button type="button" role="tab" aria-selected={board.layout === 'list'} className={board.layout === 'list' ? 'on' : ''} onClick={() => update((b) => ({ ...b, layout: 'list' }))}>
          <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
            <path d="M7 5h10M7 10h10M7 15h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="3.5" cy="5" r="1.2" fill="currentColor" />
            <circle cx="3.5" cy="10" r="1.2" fill="currentColor" />
            <circle cx="3.5" cy="15" r="1.2" fill="currentColor" />
          </svg>
          {tx('Lista')}
        </button>
      </div>

      {board.layout === 'list' ? (
        <div className="kb-list" role="table">
          <div className="kb-list-row kb-list-head" role="row">
            <span>{tx('Nome')}</span>
            <span>{tx('Grupo')}</span>
            <span>{tx('Tags')}</span>
            <span>{tx('Editada')}</span>
          </div>
          {allCards.map((c) => {
            const note = byId.get(c.noteId);
            const g = groupOf(c.noteId);
            return (
              <ListRow
                key={c.noteId}
                note={note}
                locked={Boolean(noteLocker(note, store.folders || []))}
                group={g}
                onOpen={(e) => {
                  sfx.play('tick');
                  if (isNewWindowClick(e)) openNoteWindow(c.noteId);
                  else openNoteInPanel(c.noteId);
                }}
                onMenu={(x, y) => setMenu({ kind: 'card', id: c.noteId, x, y })}
              />
            );
          })}
          {!allCards.length && <div className="kb-list-empty">{q ? tx('Nada encontrado.') : tx('Nenhuma página neste quadro ainda.')}</div>}
          {firstGroup && (
            <button type="button" className="kb-new-card kb-list-new" onClick={() => createCard(firstGroup, tx('Nova página'), true)}>
              {tx('＋ Nova página')}
            </button>
          )}
        </div>
      ) : board.layout === 'gallery' ? (
        <div className="kb-gallery">
          {allCards.map((c) => (
            <Card key={c.noteId} {...cardProps(c, groupOf(c.noteId), true)} />
          ))}
          {firstGroup && (
            <button type="button" className="kb-new-card kb-gallery-new" onClick={() => createCard(firstGroup, tx('Nova página'), true)}>
              {tx('＋ Nova página')}
            </button>
          )}
        </div>
      ) : (
        <div className="kb-columns" onPointerDown={panDown} title={tx('Arraste o fundo para andar para os lados')}>
          {groups.map((g) => {
            const list = cardsOf(g.id);
            const gDrop = dropAt && dropAt.group === g.id ? `drop-${dropAt.side}` : '';
            return (
              <div
                key={g.id}
                className={`kb-col ${dropAt && dropAt.groupId === g.id && !dropAt.beforeId ? 'drop-end' : ''} ${gDrop} ${drag && drag.kind === 'group' && drag.id === g.id ? 'dragging' : ''}`}
                style={{ '--kb': g.color }}
                {...columnDrop(g.id)}
              >
                {g.cover && <GroupCover id={g.cover} />}
                <div className="kb-col-head" {...groupDrag(g.id)}>
                  {(g.emoji || g.icon) && <span className="kb-group-icon">{g.icon ? <img src={g.icon} alt="" draggable={false} /> : g.emoji}</span>}
                  {renamingGroup && renamingGroup.id === g.id ? (
                    <input
                      className="kb-group-input"
                      autoFocus
                      value={renamingGroup.name}
                      onChange={(e) => setRenamingGroup({ id: g.id, name: e.target.value })}
                      onFocus={(e) => e.target.select()}
                      onBlur={() => {
                        updateGroup(g.id, { name: renamingGroup.name.trim() || g.name });
                        setRenamingGroup(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                        if (e.key === 'Escape') {
                          e.stopPropagation();
                          setRenamingGroup(null);
                        }
                      }}
                    />
                  ) : (
                    <span className="kb-pill" onDoubleClick={() => setRenamingGroup({ id: g.id, name: g.name })} title={tx('Duplo clique renomeia · arraste para mudar a ordem')}>
                      {tx(g.name)}
                    </span>
                  )}
                  <span className="kb-count">{list.length}</span>
                  <span className="kb-col-actions">
                    <button type="button" onClick={(e) => setMenu({ kind: 'group', id: g.id, x: e.clientX, y: e.clientY + 8 })} title={tx('Opções do grupo')} aria-label={tx('Opções do grupo')}>
                      ⋯
                    </button>
                    <button type="button" onClick={() => (pagePreset ? createCard(g.id, '', true) : setAdding({ groupId: g.id, text: '' }))} title={tx('Nova página neste grupo')} aria-label={tx('Nova página neste grupo')}>
                      ＋
                    </button>
                  </span>
                </div>
                <div className="kb-cards">
                  {list.map((c) => (
                    <Card key={c.noteId} {...cardProps(c, g)} />
                  ))}
                  {renderAdd(g.id)}
                </div>
              </div>
            );
          })}
          <button type="button" className="kb-new-group" onClick={addGroup}>
            {tx('＋ Novo grupo')}
          </button>
        </div>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files && e.target.files[0];
          if (file && coverFor.current && coverFor.current.group) setGroupCover(coverFor.current.group, file);
          else if (file && coverFor.current) setCover(coverFor.current.id, file, coverFor.current.field);
          e.target.value = '';
        }}
      />

      {menu && menu.kind === 'card' && byId.get(menu.id) && (
        <Pop x={menu.x} y={menu.y} onClose={() => setMenu(null)}>
          {(() => {
            const note = byId.get(menu.id);
            const cur = groupOf(menu.id);
            const close = () => setMenu(null);
            return (
              <>
                <button type="button" onClick={() => (openNoteInPanel(note.id), close())}>
                  {tx('✏️ Abrir nota')}
                </button>
                {(() => {
                  const isPinned = Boolean((board.cards || []).find((x) => x.noteId === note.id)?.pinned);
                  return (
                    <button
                      type="button"
                      title={tx('A página fica em cima em qualquer ordem (menos “Do meu jeito”)')}
                      onClick={() => {
                        update((b) => ({ ...b, cards: (b.cards || []).map((x) => (x.noteId === note.id ? { ...x, pinned: !isPinned } : x)) }));
                        sfx.play('tick');
                        close();
                      }}
                    >
                      📌 {isPinned ? tx('Desafixar') : tx('Fixar no topo')}
                    </button>
                  );
                })()}
                <PctMenu note={note} onChange={(v) => store.updateNote(note.id, { progress: v })} />
                <button type="button" onClick={() => (pickCover(note.id), close())}>
                  🖼 {note.cover ? tx('Trocar capa') : tx('Adicionar capa')}
                </button>
                {note.cover && (
                  <button type="button" onClick={() => (setAdjustId(note.id), close())}>
                    {tx('✥ Ajustar capa')} <small>{tx('(posição e altura)')}</small>
                  </button>
                )}
                {note.cover && (
                  <button type="button" onClick={() => (store.updateNote(note.id, { cover: null }), sfx.play('tick'), close())}>
                    {tx('✕ Remover capa')}
                  </button>
                )}
                <button type="button" onClick={() => (pickCover(note.id, 'avatar'), close())}>
                  ◉ {note.avatar ? tx('Trocar imagem ícone') : tx('Imagem ícone da nota')}
                </button>
                {note.avatar && (
                  <button type="button" onClick={() => (store.updateNote(note.id, { avatar: null }), sfx.play('tick'), close())}>
                    {tx('✕ Remover imagem ícone')}
                  </button>
                )}
                <div className="kb-pop-sep">{tx('Mover para')}</div>
                <div className="kb-pop-groups">
                  {groups.map((g) => (
                    <button key={g.id} type="button" className={cur && cur.id === g.id ? 'on' : ''} onClick={() => (moveCard(note.id, g.id, null), close())}>
                      <span className="kb-pill kb-pill-sm" style={{ '--kb': g.color }}>
                        {tx(g.name)}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="kb-pop-line" />
                <button type="button" onClick={() => (removeCard(note.id), sfx.play('tick'), close())}>
                  {tx('↩ Tirar do quadro')} <small>{tx('(a nota continua)')}</small>
                </button>
                <button
                  type="button"
                  className="danger"
                  onClick={async () => {
                    close();
                    const ok = await ask({ title: tx('Excluir a nota “{v1}”?', { v1: note.title || tx('Sem título') }), message: tx('Ela é apagada de vez (sai do quadro e do ✏️).'), yes: tx('Excluir'), danger: true });
                    if (!ok) return;
                    sfx.play('delete');
                    removeCard(note.id);
                    store.deleteNote(note.id);
                  }}
                >
                  {tx('🗑 Excluir nota')}
                </button>
              </>
            );
          })()}
        </Pop>
      )}
      {groupIconPick && (
        <EmojiPicker
          x={groupIconPick.x}
          y={groupIconPick.y}
          title={tx('Ícone do grupo')}
          value={(groups.find((g) => g.id === groupIconPick.id) || {}).emoji}
          onPick={(em) => {
            sfx.play('tick');
            updateGroup(groupIconPick.id, { emoji: em, icon: null });
            setGroupIconPick(null);
          }}
          onIcon={(icon) => {
            sfx.play('tick');
            updateGroup(groupIconPick.id, { icon, emoji: null });
            setGroupIconPick(null);
          }}
          onReset={() => {
            sfx.play('tick');
            updateGroup(groupIconPick.id, { emoji: null, icon: null });
            setGroupIconPick(null);
          }}
          resetLabel={tx('Sem ícone')}
          onClose={() => setGroupIconPick(null)}
        />
      )}
      {menu && menu.kind === 'group' && groups.find((g) => g.id === menu.id) && (
        <Pop x={menu.x} y={menu.y} onClose={() => setMenu(null)}>
          {(() => {
            const g = groups.find((x) => x.id === menu.id);
            const i = groups.indexOf(g);
            const close = () => setMenu(null);
            return (
              <>
                <button type="button" onClick={() => (setRenamingGroup({ id: g.id, name: g.name }), close())}>
                  {tx('✎ Renomear')}
                </button>
                <button type="button" onClick={() => (close(), pickGroupCover(g.id))}>
                  🖼 {g.cover ? tx('Trocar a capa') : tx('Adicionar capa')}
                </button>
                {g.cover && (
                  <button type="button" onClick={() => (updateGroup(g.id, { cover: null }), close())}>
                    {tx('✕ Tirar a capa')}
                  </button>
                )}
                <button type="button" onClick={() => (setGroupIconPick({ id: g.id, x: menu.x, y: menu.y }), close())}>
                  ☺ {g.emoji || g.icon ? tx('Trocar o ícone') : tx('Adicionar ícone')}
                </button>
                <div className="kb-pop-sep">{tx('Cor')}</div>
                <div className="kb-swatches">
                  {KB_COLORS.map(([name, c]) => (
                    <button key={c} type="button" title={tx(name)} aria-label={tx(name)} className={g.color === c ? 'on' : ''} style={{ '--kb': c }} onClick={() => (updateGroup(g.id, { color: c }), sfx.play('tick'))} />
                  ))}
                </div>
                <div className="kb-pop-line" />
                <button type="button" disabled={i === 0} onClick={() => (moveGroup(g.id, i - 1), close())}>
                  {tx('← Mover para a esquerda')}
                </button>
                <button type="button" disabled={i === groups.length - 1} onClick={() => (moveGroup(g.id, i + 1), close())}>
                  {tx('→ Mover para a direita')}
                </button>
                <button type="button" className="danger" onClick={() => (close(), removeGroup(g))}>
                  {tx('🗑 Excluir grupo')}
                </button>
              </>
            );
          })()}
        </Pop>
      )}
      {menu && menu.kind === 'link' && (
        <Pop x={menu.x} y={menu.y} onClose={() => setMenu(null)} width={290}>
          <div className="kb-pop-sep">{tx('Pasta de notas ligada')}</div>
          <p className="kb-pop-hint">{tx('As notas da pasta e os cartões do quadro ficam iguais, em tempo real: incluir, tirar ou mover num lado muda o outro.')}</p>
          <div className="kb-link-list">
            {(() => {
              const fs = store.folders || [];
              const out = [];
              const walk = (pid, depth) =>
                fs
                  .filter((f) => (f.parentId || null) === pid)
                  .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'pt-BR'))
                  .forEach((f) => {
                    out.push({ f, depth });
                    walk(f.id, depth + 1);
                  });
              walk(null, 0);
              if (!out.length) return <p className="kb-pop-hint">{tx('Ainda não há pastas no editor de notas.')}</p>;
              return out.map(({ f, depth }) => (
                <button
                  key={f.id}
                  type="button"
                  className={linkedFolder && linkedFolder.id === f.id ? 'on' : ''}
                  style={{ paddingLeft: 10 + depth * 14 }}
                  onClick={() => {
                    update((b) => ({ ...b, linkFolderId: f.id }));
                    sfx.play('drop');
                    setMenu(null);
                  }}
                >
                  {linkedFolder && linkedFolder.id === f.id ? '● ' : '○ '}
                  {f.emoji ? `${f.emoji} ` : ''}
                  {f.name}
                </button>
              ));
            })()}
          </div>
          {linkedFolder && (
            <>
              <div className="kb-pop-line" />
              <button
                type="button"
                className="danger"
                onClick={() => {
                  update((b) => ({ ...b, linkFolderId: null }));
                  sfx.play('tick');
                  setMenu(null);
                }}
              >
                {tx('✕ Desligar da pasta (nada é apagado)')}
              </button>
            </>
          )}
        </Pop>
      )}
      {menu && menu.kind === 'move' && (
        <Pop x={menu.x} y={menu.y} onClose={() => setMenu(null)} width={220}>
          <div className="kb-pop-sep">{tx('Mover para a pasta')}</div>
          {[{ id: null, name: tx('Sem pasta') }, ...boardFolders].map((f) => (
            <button
              key={f.id || 'none'}
              type="button"
              className={(board.folderId || null) === f.id ? 'on' : ''}
              onClick={() => {
                update((b) => ({ ...b, folderId: f.id }));
                sfx.play('drop');
                setMenu(null);
              }}
            >
              {(board.folderId || null) === f.id ? '● ' : '○ '}
              {f.emoji ? `${f.emoji} ` : ''}
              {tx(f.name)}
            </button>
          ))}
        </Pop>
      )}
      {menu && menu.kind === 'icon' && byId.get(menu.id) && (
        <EmojiPicker
          x={menu.x}
          y={menu.y}
          title={tx('Ícone da nota')}
          hostEl={layerHost || document.querySelector('.kb-root')}
          value={byId.get(menu.id).emoji}
          onPick={(em) => {
            sfx.play('tick');
            store.updateNote(menu.id, { emoji: em, icon: null });
            setMenu(null);
          }}
          onIcon={(icon) => {
            sfx.play('tick');
            store.updateNote(menu.id, { icon, emoji: null });
            setMenu(null);
          }}
          onReset={() => {
            sfx.play('tick');
            store.updateNote(menu.id, { emoji: null, icon: null });
            setMenu(null);
          }}
          resetLabel={tx('Sem ícone')}
          onClose={() => setMenu(null)}
        />
      )}
      {menu && menu.kind === 'pagePreset' && (
        <Pop x={menu.x} y={menu.y} onClose={() => setMenu(null)} width={260}>
          <div className="kb-pop-sep">{tx('Página nova deste quadro')}</div>
          {[{ id: null, name: tx('Página em branco') }, ...(store.presets || [])].map((ps) => (
            <div key={ps.id || 'none'} className={`kb-filter-item ${(board.pagePresetId || null) === ps.id ? 'on' : ''}`}>
              <button
                type="button"
                onClick={() => {
                  update((b) => ({ ...b, pagePresetId: ps.id }));
                  sfx.play('tick');
                  setMenu(null);
                }}
              >
                <span className="kb-filter-check kb-radio">{(board.pagePresetId || null) === ps.id ? '●' : ''}</span>
                <span className="kb-filter-name">
                  {ps.id ? `${ps.emoji || '📋'} ` : '📄 '}
                  {tx(ps.name)}
                </span>
              </button>
              {ps.id && (
                <button type="button" className="kb-filter-del" title={tx('Editar este presset')} onClick={() => (setMenu(null), setPresetEdit(ps))}>
                  ✎
                </button>
              )}
            </div>
          ))}
          <div className="kb-pop-line" />
          <button type="button" onClick={() => (setMenu(null), setPresetEdit({ ...emptyPreset(), title: '', name: tx('Presset de página') }))}>
            {tx('＋ Novo presset (escreva como quer a página)')}
          </button>
          <p className="kb-pop-hint">{tx('O “＋ Nova página” deste quadro cria a página já escrita do jeito do presset e abre na hora.')}</p>
        </Pop>
      )}
      {presetEdit && (
        <InLayer>
        <PresetEditor
          key={presetEdit.id || 'new'}
          preset={presetEdit}
          folders={store.folders || []}
          onClose={() => setPresetEdit(null)}
          onDelete={async (ps) => {
            const ok = await ask({ title: tx('Excluir o presset “{name}”?', { name: ps.name }), yes: tx('Excluir'), danger: true });
            if (!ok) return;
            store.deletePreset(ps.id);
            if (board.pagePresetId === ps.id) update((b) => ({ ...b, pagePresetId: null }));
            setPresetEdit(null);
          }}
          onSave={(ps) => {
            const saved = store.savePreset(ps);
            update((b) => ({ ...b, pagePresetId: saved.id }));
            sfx.play('tick');
            setPresetEdit(null);
          }}
        />
        </InLayer>
      )}
      {menu && menu.kind === 'filters' && (
        <FilterPop
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          title={tx('Filtros deste quadro')}
          filters={store.boardFilters || []}
          selected={board.filterIds || []}
          onToggle={(id) => {
            update((b) => {
              const cur = b.filterIds || [];
              return { ...b, filterIds: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] };
            });
            sfx.play('tick');
          }}
          onCreate={(name) => {
            const old = (store.boardFilters || []).find((f) => f.name.toLowerCase() === name.toLowerCase());
            const f = old || { id: kid('kt'), name };
            if (!old) store.setBoardFilters((fs) => [...fs, f]);
            update((b) => ({ ...b, filterIds: [...new Set([...(b.filterIds || []), f.id])] }));
            sfx.play('drop');
          }}
          hint={tx('Embaixo de “Todos”, o botão F mostra só os quadros dos filtros escolhidos.')}
        />
      )}
      {menu && menu.kind === 'sort' && (
        <Pop x={menu.x} y={menu.y} onClose={() => setMenu(null)} width={250}>
          <div className="kb-pop-sep">{tx('Ordenar os cartões')}</div>
          {SORTS.map(([v, label]) => (
            <button
              key={v}
              type="button"
              className={sortMode === v ? 'on' : ''}
              onClick={() => {
                update((b) => ({ ...b, sort: v }));
                sfx.play('tick');
                setMenu(null);
              }}
            >
              {sortMode === v ? '● ' : '○ '}
              {tx(label)}
            </button>
          ))}
          {sortMode !== 'manual' && <p className="kb-pop-hint">{tx('Arrastar ainda muda o grupo; a ordem segue a escolhida aqui.')}</p>}
        </Pop>
      )}
      {menu && menu.kind === 'board' && (
        <Pop x={menu.x} y={menu.y} onClose={() => setMenu(null)}>
          {boardFolders.length > 0 && (
            <>
              <div className="kb-pop-sep">{tx('Mover para a pasta')}</div>
              <div className="kb-pop-groups">
                {[{ id: null, name: tx('Sem pasta') }, ...boardFolders].map((f) => (
                  <button
                    key={f.id || 'none'}
                    type="button"
                    className={(board.folderId || null) === f.id ? 'on' : ''}
                    onClick={() => {
                      update((b) => ({ ...b, folderId: f.id }));
                      sfx.play('drop');
                      setMenu(null);
                    }}
                  >
                    {f.emoji ? `${f.emoji} ` : ''}
                    {tx(f.name)}
                  </button>
                ))}
              </div>
              <div className="kb-pop-line" />
            </>
          )}
          <button type="button" onClick={() => (setTitle(board.title), setMenu(null))}>
            {tx('✎ Renomear quadro')}
          </button>
          <button
            type="button"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setMenu({ kind: 'link', id: board.id, x: r.left, y: r.top });
            }}
          >
            ⇄ {linkedFolder ? tx('Ligado a "{name}"…', { name: linkedFolder.name }) : tx('Ligar a uma pasta de notas…')}
          </button>
          {!board.lock ? (
            <button
              type="button"
              onClick={async () => {
                setMenu(null);
                const lock = await askNewLock(board, 'o quadro');
                if (!lock) return;
                update((b) => ({ ...b, lock }));
                relockId(board.id);
                sfx.play('tick');
              }}
            >
              {tx('🔒 Bloquear')}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  relockId(board.id);
                  setMenu(null);
                  sfx.play('tick');
                }}
              >
                {tx('🔒 Trancar agora')}
              </button>
              <button
                type="button"
                onClick={async () => {
                  setMenu(null);
                  if (!(await askRemoveLock(board, tx('do quadro')))) return;
                  update((b) => {
                    const copy = { ...b };
                    delete copy.lock;
                    return copy;
                  });
                  sfx.play('tick');
                }}
              >
                {tx('🔓 Tirar o bloqueio')}
              </button>
            </>
          )}
          <button type="button" disabled={!upId} onClick={() => (swapWith(upId), setMenu(null))}>
            {tx('↑ Subir quadro')}
          </button>
          <button type="button" disabled={!downId} onClick={() => (swapWith(downId), setMenu(null))}>
            {tx('↓ Descer quadro')}
          </button>
          <button
            type="button"
            className="danger"
            onClick={async () => {
              setMenu(null);
              const ok = await ask({ title: tx('Excluir o quadro “{title}”?', { title: board.title }), message: tx('As notas dos cartões continuam guardadas no ✏️.'), yes: tx('Excluir quadro'), danger: true });
              if (!ok) return;
              sfx.play('delete');
              store.setBoards((bs) => bs.filter((b) => b.id !== board.id));
            }}
          >
            {tx('🗑 Excluir quadro')}
          </button>
        </Pop>
      )}
    </section>
  );
}

// ---------- Janela do Kanban ----------
// Pequena, Grande ou Tela cheia (igual ao editor de notas ✏️):
// arrastar pelo topo, mudar o tamanho pelos cantos. Em todos os modos.
export default function Kanban() {
  const store = useNeuronios();
  // abriu: vem para a frente das outras janelas
  useEffect(() => raiseWindow('.kb-root'), []);
  const boards = store.boards;
  const dark = useUiTheme().dark;
  useLocks();
  // fechou o Kanban: o que foi desbloqueado nele volta a ficar trancado
  useEffect(() => () => relockScope('kb'), []);
  const isMobile = useIsMobile();
  const panelRef = useRef(null);
  const win = useWindowSizes({ windowKey: 'kb-window', viewKey: 'kb-view', isMobile, panelRef, small: { width: 760, height: 580 }, dockKind: 'kanban' });
  const { view, winStyle, startWinDrag } = win;
  const changeView = (m) => {
    sfx.play('tick');
    win.changeView(m);
  };

  // Esc (fora de um campo, sem janela/menus abertos): sai da tela cheia; senão fecha
  const keysRef = useRef(null);
  useEffect(() => {
    keysRef.current = { view, isMobile, changeView, lastWin: win.lastWin };
  });
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      const el = document.activeElement;
      const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
      if (typing || isNotesPanelOpen() || document.querySelector('.ui-dialog-backdrop, .modal-backdrop, .kb-pop, .nr-color-pop, .iv-backdrop, .iv-menu, .kbt-backdrop, .nr-balloon-pop')) return;
      e.preventDefault();
      const k = keysRef.current;
      if (k.view === 'full' && !k.isMobile) k.changeView(k.lastWin.current);
      else setKanbanOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Pastas de quadros: abas no topo (Todos · pastas · ＋)
  const boardFolders = store.boardFolders || [];
  const [folder, setFolderState] = useState(() => {
    try {
      return localStorage.getItem('kb-folder') || 'all';
    } catch {
      return 'all';
    }
  });
  const setFolder = (v) => {
    setFolderState(v);
    try {
      localStorage.setItem('kb-folder', v);
    } catch {
      /* só não lembra */
    }
  };
  // quadros com senha (deles ou da pasta) não aparecem em "Todos"
  const folderOfBoard = (b) => boardFolders.find((f) => f.id === b.folderId) || null;
  const hasLock = (b) => Boolean(b.lock || (folderOfBoard(b) && folderOfBoard(b).lock));
  // 🙈 pastas ocultas: somem do topo e de "Todos" (e as notas delas, do editor de notas)
  const [showHidden, setShowHidden] = useState(false);
  // oculto também quando a pasta de notas ligada ao quadro foi ocultada nas notas (é a mesma coisa)
  const isHiddenBoard = (b) => boardIsHidden(b, { boardFolders, folders: store.folders || [] });
  const hiddenNotesCount = (store.notes || []).filter((n) => n.hidden).length;
  const hiddenCount = boardFolders.filter((f) => f.hidden).length + boards.filter((b) => isHiddenBoard(b) && !(folderOfBoard(b) && folderOfBoard(b).hidden)).length + hiddenNotesCount;
  // quadros bloqueados sem pasta ficam na aba "🔒 Bloqueados"
  const lockedLoose = boards.filter((b) => b.lock && !folderOfBoard(b));
  const activeFolder = folder === 'all' || boardFolders.some((f) => f.id === folder && (!f.hidden || showHidden)) || (folder === 'locked' && lockedLoose.length) ? folder : 'all';
  const activeFolderObj = boardFolders.find((f) => f.id === activeFolder) || null;
  const folderClosed = isClosed(activeFolderObj);
  const [renamingFolder, setRenamingFolder] = useState(null); // { id, name }
  const [folderMenu, setFolderMenu] = useState(null); // { id, x, y }
  const [folderEmoji, setFolderEmoji] = useState(null); // { id, x, y } — escolhendo o emoji da pasta
  const [dropFolder, setDropFolder] = useState(null); // aba sob o quadro arrastado
  // Filtros (botão F embaixo de "Todos"): mostra só os quadros dos filtros marcados
  const boardFilters = store.boardFilters || [];
  // Cada pasta tem o seu filtro: filtrar uma pasta não mexe nas outras
  const [filtersByFolder, setFiltersByFolder] = useState(() => {
    try {
      const v = JSON.parse(localStorage.getItem('kb-filters-v2') || '{}');
      return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch {
      return {};
    }
  });
  const saveFiltersMap = (fn) =>
    setFiltersByFolder((cur) => {
      const next = fn(cur);
      try {
        localStorage.setItem('kb-filters-v2', JSON.stringify(next));
      } catch {
        /* só não lembra */
      }
      return next;
    });
  const pickedFilters = Array.isArray(filtersByFolder[activeFolder]) ? filtersByFolder[activeFolder] : [];
  const setPickedFilters = (fn, folderKey = activeFolder) =>
    saveFiltersMap((map) => {
      const cur = Array.isArray(map[folderKey]) ? map[folderKey] : [];
      const next = typeof fn === 'function' ? fn(cur) : fn;
      const out = { ...map };
      if (next.length) out[folderKey] = next;
      else delete out[folderKey];
      return out;
    });
  const activeFilters = pickedFilters.filter((id) => boardFilters.some((f) => f.id === id));
  const [filterMenu, setFilterMenu] = useState(null); // { x, y }
  const passFilter = (b) => !activeFilters.length || (b.filterIds || []).some((id) => activeFilters.includes(id));
  const removeFilter = async (f) => {
    const n = boards.filter((b) => (b.filterIds || []).includes(f.id)).length;
    const ok = await ask({
      title: tx('Excluir o filtro “{name}”?', { name: f.name }),
      message: n ? tx('Os {n} quadro(s) dele continuam, só saem deste filtro.', { n }) : tx('Nenhum quadro usa este filtro.'),
      yes: tx('Excluir filtro'),
      danger: true
    });
    if (!ok) return;
    sfx.play('delete');
    store.setBoards((bs) => bs.map((b) => ((b.filterIds || []).includes(f.id) ? { ...b, filterIds: b.filterIds.filter((x) => x !== f.id) } : b)));
    store.setBoardFilters((fs) => fs.filter((x) => x.id !== f.id));
    // sai do filtro de todas as pastas
    saveFiltersMap((map) => Object.fromEntries(Object.entries(map).map(([k, ids]) => [k, (ids || []).filter((x) => x !== f.id)])));
  };
  const inFolder = folderClosed
    ? []
    : boards.filter((b) => (activeFolder === 'all' ? !hasLock(b) && (showHidden || !isHiddenBoard(b)) : activeFolder === 'locked' ? b.lock && !folderOfBoard(b) : b.folderId === activeFolder));
  const shown = inFolder.filter(passFilter);
  // Senha certa na pasta: tudo o que está dentro dela (quadros e notas com
  // cadeado) fica aberto junto. Saiu da pasta: tranca tudo de novo.
  const cascadeRef = useRef(new Map()); // pasta -> ids abertos por ela
  const unlockFolderContents = (f) => {
    const ids = [];
    const open = (id) => {
      if (!isUnlocked(id)) {
        unlockId(id, 'kb');
        ids.push(id);
      }
    };
    boards
      .filter((b) => b.folderId === f.id)
      .forEach((b) => {
        if (b.lock) open(b.id);
        (b.cards || []).forEach((c) => {
          const n = store.byId.get(c.noteId);
          let lk = noteLocker(n, store.folders || []);
          let guard = 0;
          while (lk && guard++ < 20) {
            open(lk.id);
            lk = noteLocker(n, store.folders || []);
          }
        });
      });
    cascadeRef.current.set(f.id, ids);
  };
  const openFolderTab = async (f) => {
    if (!f || !isClosed(f)) return true;
    const ok = await askUnlock(f, 'a pasta', 'kb');
    if (ok) {
      unlockFolderContents(f);
      sfx.play('open');
    }
    return ok;
  };
  useEffect(() => {
    const id = activeFolder;
    return () => {
      // saiu desta pasta: ela e o que foi aberto com ela voltam a trancar
      const ids = cascadeRef.current.get(id);
      if (ids) ids.forEach((x) => relockId(x));
      cascadeRef.current.delete(id);
      const f = (store.boardFolders || []).find((x) => x.id === id);
      if (f && f.lock) relockId(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFolder]);
  useEffect(() => {
    const on = (e) => {
      // abre a pasta do quadro (ou "Todos") e tira os filtros F, para ele aparecer
      const target = (e.detail && e.detail.folderId) || 'all';
      setFolder(target);
      setPickedFilters([], target);
      const id = e.detail && e.detail.id;
      if (!id) return;
      setTimeout(() => {
        const el = document.querySelector(`.kb-board[data-board-id="${id}"]`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          el.classList.add('kb-board-new');
          setTimeout(() => el.classList.remove('kb-board-new'), 1600);
        }
      }, 250);
    };
    window.addEventListener('kb-focus-board', on);
    return () => window.removeEventListener('kb-focus-board', on);
  }, []);
  const addFolder = () => {
    const f = { id: kid('kf'), name: tx('Nova pasta') };
    store.setBoardFolders((fs) => [...fs, f]);
    setFolder(f.id);
    setRenamingFolder({ id: f.id, name: f.name });
    sfx.play('folder');
  };
  const removeFolder = async (f) => {
    const n = boards.filter((b) => b.folderId === f.id).length;
    const ok = await ask({
      title: tx('Excluir a pasta “{name}”?', { name: f.name }),
      message: n ? tx('Os {n} quadro(s) dela continuam, só ficam sem pasta.', { n }) : tx('A pasta está vazia.'),
      yes: tx('Excluir pasta'),
      danger: true
    });
    if (!ok) return;
    sfx.play('delete');
    store.setBoards((bs) => bs.map((b) => (b.folderId === f.id ? { ...b, folderId: null } : b)));
    store.setBoardFolders((fs) => fs.filter((x) => x.id !== f.id));
    if (activeFolder === f.id) setFolder('all');
  };

  // ⚙ Pressets de quadro novo: nome do quadro e o nome de cada grupo
  const boardPresets = store.boardPresets || [];
  const boardPreset = boardPresets.find((x) => x.id === store.boardPresetId) || null;
  const [bpMenu, setBpMenu] = useState(null); // { x, y }
  const [bpEdit, setBpEdit] = useState(null); // { id?, name, boardTitle, groupsText }
  const saveBoardPreset = () => {
    const groups = bpEdit.groupsText
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean)
      .slice(0, 30);
    if (!groups.length) return;
    const ps = { id: bpEdit.id || kid('bp'), name: bpEdit.name.trim() || 'Presset', boardTitle: bpEdit.boardTitle.trim(), groups };
    store.setBoardPresets((list) => (list.some((x) => x.id === ps.id) ? list.map((x) => (x.id === ps.id ? ps : x)) : [...list, ps]));
    store.setBoardPresetId(ps.id);
    sfx.play('tick');
    setBpEdit(null);
  };
  const addBoard = () => {
    const inFolder = boardFolders.some((f) => f.id === activeFolder) ? activeFolder : null;
    store.setBoards((bs) => [...bs, { ...newBoard(bs.length, boardPreset), folderId: inFolder }]);
    sfx.play('grow');
  };

  return (
    <div
      ref={panelRef}
      className={`arvore-root nr-root kb-root kb-mode-${isMobile ? 'phone' : view} ${winStyle ? 'kb-floating' : ''} ${dark ? 'dark-mode' : ''}`}
      style={winStyle}
      aria-label={tx('Kanban')}
    >
      <header
        className="kb-top"
        onPointerDown={(e) => startWinDrag(e, 'move')}
        onDoubleClick={(e) => {
          if (isMobile || e.target.closest('button, input, select, textarea')) return;
          changeView(view === 'full' ? win.lastWin.current : 'full');
        }}
        title={isMobile || view === 'full' ? undefined : tx('Arraste para mover · duplo clique: tela cheia')}
      >
        <span className="kb-logo"><ToolIcon id="K" size={16} /></span>
        <h1>{tx('Kanban')}</h1>
        <span className="kb-top-gap" />
        <button type="button" className="kb-add-board" onClick={addBoard} title={boardPreset ? tx('Novo quadro (presset “{name}”)', { name: boardPreset.name }) : tx('Novo quadro')}>
          ＋ <span>{tx('Novo quadro')}</span>
        </button>
        <button
          type="button"
          className={`kb-icon kb-bp-btn ${boardPreset ? 'on' : ''}`}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setBpMenu({ x: r.left - 220, y: r.bottom + 6 });
          }}
          title={boardPreset ? tx('Presset do quadro novo: {name}', { name: boardPreset.name }) : tx('Pressets do quadro novo')}
          aria-label={tx('Pressets do quadro novo')}
        >
          ⚙
        </button>
        {!isMobile && <WindowSizes view={view} onChange={changeView} fullLabel={tx('Tela cheia')} dockKind="kanban" />}
        <button type="button" className="nr-window-close" onClick={() => setKanbanOpen(false)} title={tx('Fechar (Esc)')} aria-label={tx('Fechar')}>
          ✕
        </button>
      </header>
      {/* Pastas de quadros: linha própria logo abaixo do título */}
      <div className="kb-folder-row">
        <nav className="kb-folders" aria-label={tx('Pastas de quadros')}>
          {[{ id: 'all', name: tx('Todos') }, ...boardFolders.filter((f) => !f.hidden || showHidden), ...(lockedLoose.length ? [{ id: 'locked', name: tx('Bloqueados'), virtual: true }] : [])].map((f) => {
            const real = f.id !== 'all' && f.id !== 'none' && !f.virtual;
            const count = f.id === 'all' ? boards.filter((b) => !hasLock(b) && (showHidden || !isHiddenBoard(b))).length : f.id === 'locked' ? lockedLoose.length : boards.filter((b) => b.folderId === f.id).length;
            if (renamingFolder && renamingFolder.id === f.id)
              return (
                <input
                  key={f.id}
                  className="kb-folder-input"
                  autoFocus
                  value={renamingFolder.name}
                  onChange={(e) => setRenamingFolder({ id: f.id, name: e.target.value })}
                  onFocus={(e) => e.target.select()}
                  onBlur={() => {
                    const name = renamingFolder.name.trim();
                    if (name) store.setBoardFolders((fs) => fs.map((x) => (x.id === f.id ? { ...x, name } : x)));
                    setRenamingFolder(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                    if (e.key === 'Escape') {
                      e.stopPropagation();
                      setRenamingFolder(null);
                    }
                  }}
                />
              );
            return (
              <button
                key={f.id}
                type="button"
                className={`kb-folder ${activeFolder === f.id ? 'on' : ''} ${dropFolder === f.id ? 'drop' : ''} ${f.lock || f.virtual ? 'locked' : ''} ${f.hidden ? 'is-hidden' : ''}`}
                onClick={() => {
                  setFolder(f.id);
                  sfx.play('tick');
                  if (real) openFolderTab(f);
                }}
                onDoubleClick={() => real && setRenamingFolder({ id: f.id, name: f.name })}
                onDragOver={(e) => {
                  if (f.id === 'all' || f.virtual || ![...(e.dataTransfer.types || [])].includes('application/x-kb-board')) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dropFolder !== f.id) setDropFolder(f.id);
                }}
                onDragLeave={() => setDropFolder((d) => (d === f.id ? null : d))}
                onDrop={(e) => {
                  const id = e.dataTransfer.getData('application/x-kb-board');
                  setDropFolder(null);
                  if (!id || f.id === 'all' || f.virtual) return;
                  e.preventDefault();
                  store.setBoards((bs) => bs.map((b) => (b.id === id ? { ...b, folderId: f.id === 'none' ? null : f.id } : b)));
                  sfx.play('drop');
                }}
                onContextMenu={(e) => {
                  if (!real) return;
                  e.preventDefault();
                  setFolderMenu({ id: f.id, x: e.clientX, y: e.clientY });
                }}
                title={real ? tx('Duplo clique renomeia · botão direito: mais opções') : undefined}
              >
                {real && f.emoji ? <span className="kb-folder-emoji">{f.emoji}</span> : null}
                {tx(f.name)}
                <small>{isClosed(f) ? '' : count}</small>
              </button>
            );
          })}
          <button type="button" className="kb-folder kb-folder-add" onClick={addFolder} title={tx('Nova pasta de quadros')} aria-label={tx('Nova pasta de quadros')}>
            ＋
          </button>
        </nav>
        {hiddenCount > 0 && (
          <button
            type="button"
            className={`kb-eye-btn ${showHidden ? 'on' : ''}`}
            onClick={() => {
              sfx.play('tick');
              setShowHidden((v) => !v);
            }}
            title={showHidden ? tx('Esconder de novo o que está oculto ({hiddenCount})', { hiddenCount }) : tx('Mostrar o que está oculto: pastas, quadros e notas ({hiddenCount})', { hiddenCount })}
            aria-label={showHidden ? tx('Esconder as pastas ocultas') : tx('Mostrar as pastas ocultas')}
            aria-pressed={showHidden}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" />
              {!showHidden && <path d="M3 3l18 18" />}
            </svg>
          </button>
        )}
      </div>
      {/* F: filtrar quais quadros aparecem (fica embaixo de "Todos") */}
      <div className="kb-filter-row">
        <button
          type="button"
          className={`kb-filter-btn ${activeFilters.length ? 'on' : ''}`}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setFilterMenu({ x: r.left, y: r.bottom + 6 });
          }}
          title={tx('Filtrar os quadros')}
          aria-label={tx('Filtrar os quadros')}
        >
          <FilterIcon />
          {!activeFilters.length && <span>{tx('Filtrar')}</span>}
        </button>
        {activeFilters.map((id) => {
          const f = boardFilters.find((x) => x.id === id);
          return (
            <button key={id} type="button" className="kb-filter-chip" onClick={() => setPickedFilters((cur) => cur.filter((x) => x !== id))} title={tx('Tirar este filtro')}>
              {f.name} <span aria-hidden="true">✕</span>
            </button>
          );
        })}
      </div>
      {bpMenu && (
        <Pop x={bpMenu.x} y={bpMenu.y} onClose={() => (setBpMenu(null), setBpEdit(null))} width={300}>
          {!bpEdit ? (
            <>
              <div className="kb-pop-sep">{tx('＋ Novo quadro cria')}</div>
              {[{ id: null, name: 'Padrão', groups: DEFAULT_GROUPS }, ...boardPresets].map((ps) => {
                const on = (boardPreset ? boardPreset.id : null) === ps.id;
                return (
                  <div key={ps.id || 'none'} className={`kb-filter-item ${on ? 'on' : ''}`}>
                    <button
                      type="button"
                      onClick={() => {
                        store.setBoardPresetId(ps.id);
                        sfx.play('tick');
                      }}
                    >
                      <span className="kb-filter-check kb-radio">{on ? '●' : ''}</span>
                      <span className="kb-filter-name">
                        <b>{tx(ps.name)}</b>
                        <small className="kb-bp-groups">{ps.groups.map((x) => tx(x)).join(' · ')}</small>
                      </span>
                    </button>
                    {ps.id && (
                      <>
                        <button type="button" className="kb-filter-del" title={tx('Editar')} onClick={() => setBpEdit({ id: ps.id, name: ps.name, boardTitle: ps.boardTitle || '', groupsText: ps.groups.join('\n') })}>
                          ✎
                        </button>
                        <button
                          type="button"
                          className="kb-filter-del"
                          title={tx('Excluir')}
                          onClick={() => {
                            store.setBoardPresets((list) => list.filter((x) => x.id !== ps.id));
                            if (store.boardPresetId === ps.id) store.setBoardPresetId(null);
                            sfx.play('delete');
                          }}
                        >
                          ✕
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
              <div className="kb-pop-line" />
              <button type="button" onClick={() => setBpEdit({ name: 'Meu presset', boardTitle: '', groupsText: DEFAULT_GROUPS.map((x) => tx(x)).join('\n') })}>
                {tx('＋ Novo presset')}
              </button>
            </>
          ) : (
            <div className="kb-bp-form">
              <div className="kb-pop-sep">{bpEdit.id ? tx('Editar presset') : tx('Novo presset')}</div>
              <label>
                <span>{tx('Nome do presset')}</span>
                <input autoFocus value={bpEdit.name} maxLength={40} onChange={(e) => setBpEdit({ ...bpEdit, name: e.target.value })} onFocus={(e) => e.target.select()} />
              </label>
              <label>
                <span>{tx('Nome do quadro (opcional)')}</span>
                <input value={bpEdit.boardTitle} maxLength={60} placeholder={tx('Quadro 2, Quadro 3…')} onChange={(e) => setBpEdit({ ...bpEdit, boardTitle: e.target.value })} />
              </label>
              <label>
                <span>{tx('Grupos (um por linha)')}</span>
                <textarea rows={6} value={bpEdit.groupsText} onChange={(e) => setBpEdit({ ...bpEdit, groupsText: e.target.value })} />
              </label>
              <div className="kb-bp-actions">
                <button type="button" onClick={() => setBpEdit(null)}>
                  {tx('Cancelar')}
                </button>
                <button type="button" className="primary" onClick={saveBoardPreset} disabled={!bpEdit.groupsText.trim()}>
                  {tx('Salvar e usar')}
                </button>
              </div>
            </div>
          )}
        </Pop>
      )}
      {filterMenu && (
        <FilterPop
          x={filterMenu.x}
          y={filterMenu.y}
          onClose={() => setFilterMenu(null)}
          title={tx('Mostrar os quadros com')}
          filters={boardFilters}
          selected={activeFilters}
          counts={Object.fromEntries(boardFilters.map((f) => [f.id, boards.filter((b) => (b.filterIds || []).includes(f.id) && !(hasLock(b) && activeFolder === 'all')).length]))}
          onToggle={(id) => {
            setPickedFilters((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur.filter((x) => boardFilters.some((f) => f.id === x)), id]));
            sfx.play('tick');
          }}
          onDelete={removeFilter}
          onClear={() => (setPickedFilters([]), setFilterMenu(null))}
          hint={tx('Marque um ou mais: aparecem os quadros que têm qualquer um deles.')}
        />
      )}
      <div className="kb-scroll">
        {folderClosed && (
          <div className="kb-empty kb-locked-folder">
            <div className="kb-empty-logo">🔒</div>
            <h2>{tx('A pasta “')}{activeFolderObj.name}{tx('” está bloqueada')}</h2>
            <p>{tx('Digite a senha para ver os quadros dela.')}</p>
            <button type="button" className="btn btn-primary" onClick={() => openFolderTab(activeFolderObj)}>
              {tx('🔓 Desbloquear')}
            </button>
          </div>
        )}
        {shown.map((b, i) => (
          <Board
            key={b.id}
            board={b}
            store={store}
            index={boards.indexOf(b)}
            total={boards.length}
            boardFolders={boardFolders}
            showHidden={showHidden}
            prevId={i > 0 ? shown[i - 1].id : null}
            nextId={i < shown.length - 1 ? shown[i + 1].id : null}
          />
        ))}
        {inFolder.length > 0 && !shown.length && (
          <div className="kb-empty">
            <div className="kb-empty-logo">F</div>
            <h2>{tx('Nenhum quadro com esse filtro aqui')}</h2>
            <p>{tx('Troque os filtros no botão F ou coloque um quadro no filtro pelo F dele.')}</p>
            <button type="button" className="btn btn-primary" onClick={() => setPickedFilters([])}>
              {tx('Mostrar todos os quadros')}
            </button>
          </div>
        )}
        {boards.length > 0 && !inFolder.length && !folderClosed && (
          <div className="kb-empty">
            <div className="kb-empty-logo">📁</div>
            <h2>{activeFolder === 'all' ? tx('Nenhum quadro aberto aqui') : tx('Esta pasta ainda não tem quadros')}</h2>
            <p>{activeFolder === 'all' ? hiddenCount ? tx('Quadros com senha (🔒) ou de pastas ocultas não aparecem em “Todos”.') : tx('Quadros com senha não aparecem em “Todos”: ficam na pasta deles (🔒).') : tx('Crie um quadro aqui ou mova um quadro para cá pelo ⋯ dele.')}</p>
            <button type="button" className="btn btn-primary" onClick={addBoard}>
              ＋ {activeFolder === 'all' ? tx('Novo quadro') : tx('Novo quadro nesta pasta')}
            </button>
          </div>
        )}
        {!boards.length && (
          <div className="kb-empty">
            <div className="kb-empty-logo">K</div>
            <h2>{tx('Organize suas notas em quadros')}</h2>
            <p>{tx('Crie grupos como “Ideias”, “Esboços” e “Concluídos”, arraste os cartões entre eles e coloque fotos de capa.')}</p>
            <button type="button" className="btn btn-primary" onClick={addBoard}>
              {tx('＋ Criar o primeiro quadro')}
            </button>
          </div>
        )}
      </div>
      {folderMenu && boardFolders.find((f) => f.id === folderMenu.id) && (
        <Pop x={folderMenu.x} y={folderMenu.y} onClose={() => setFolderMenu(null)}>
          {(() => {
            const f = boardFolders.find((x) => x.id === folderMenu.id);
            const i = boardFolders.indexOf(f);
            const move = (d) =>
              store.setBoardFolders((fs) => {
                const l = [...fs];
                l.splice(i + d, 0, l.splice(i, 1)[0]);
                return l;
              });
            return (
              <>
                <button type="button" onClick={() => (setRenamingFolder({ id: f.id, name: f.name }), setFolderMenu(null))}>
                  {tx('✎ Renomear')}
                </button>
                <button
                  type="button"
                  title={f.hidden ? tx('Volta a aparecer no topo do Kanban e no editor de notas') : tx('Some do topo do Kanban e de “Todos”; as notas dos quadros dela somem do editor de notas')}
                  onClick={() => {
                    store.setBoardFolders((fs) => fs.map((x) => (x.id === f.id ? { ...x, hidden: !f.hidden } : x)));
                    if (!f.hidden && activeFolder === f.id && !showHidden) setFolder('all');
                    setFolderMenu(null);
                    sfx.play('tick');
                  }}
                >
                  {f.hidden ? tx('◉ Mostrar a pasta') : tx('◌ Ocultar a pasta')}
                </button>
                {!f.lock ? (
                  <button
                    type="button"
                    onClick={async () => {
                      setFolderMenu(null);
                      const lock = await askNewLock(f, 'a pasta');
                      if (!lock) return;
                      store.setBoardFolders((fs) => fs.map((x) => (x.id === f.id ? { ...x, lock } : x)));
                      relockId(f.id);
                      sfx.play('tick');
                    }}
                  >
                    {tx('◈ Bloquear')}
                  </button>
                ) : (
                  <>
                    {isUnlocked(f.id) && (
                      <button
                        type="button"
                        onClick={() => {
                          relockId(f.id);
                          setFolderMenu(null);
                          sfx.play('tick');
                        }}
                      >
                        {tx('◈ Trancar agora')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        setFolderMenu(null);
                        if (!(await askRemoveLock(f, tx('da pasta')))) return;
                        store.setBoardFolders((fs) =>
                          fs.map((x) => {
                            if (x.id !== f.id) return x;
                            const copy = { ...x };
                            delete copy.lock;
                            return copy;
                          })
                        );
                        sfx.play('tick');
                      }}
                    >
                      {tx('◇ Tirar o bloqueio')}
                    </button>
                  </>
                )}
                <button type="button" onClick={() => (setFolderEmoji({ id: f.id, x: folderMenu.x, y: folderMenu.y }), setFolderMenu(null))}>
                  ☺ {f.emoji ? tx('Trocar o emoji') : tx('Colocar um emoji')}
                </button>
                {f.emoji && (
                  <button type="button" onClick={() => (store.setBoardFolders((fs) => fs.map((x) => (x.id === f.id ? { ...x, emoji: null } : x))), setFolderMenu(null))}>
                    {tx('✕ Tirar o emoji')}
                  </button>
                )}
                <button type="button" disabled={i === 0} onClick={() => (move(-1), setFolderMenu(null))}>
                  {tx('← Mover para a esquerda')}
                </button>
                <button type="button" disabled={i === boardFolders.length - 1} onClick={() => (move(1), setFolderMenu(null))}>
                  {tx('→ Mover para a direita')}
                </button>
                <button type="button" className="danger" onClick={() => (setFolderMenu(null), removeFolder(f))}>
                  {tx('✕ Excluir pasta')}
                </button>
              </>
            );
          })()}
        </Pop>
      )}
      {folderEmoji && (
        <EmojiPicker
          x={folderEmoji.x}
          y={folderEmoji.y}
          title={tx('Emoji da pasta')}
          value={(boardFolders.find((f) => f.id === folderEmoji.id) || {}).emoji}
          onPick={(em) => {
            sfx.play('tick');
            store.setBoardFolders((fs) => fs.map((x) => (x.id === folderEmoji.id ? { ...x, emoji: em } : x)));
            setFolderEmoji(null);
          }}
          onReset={() => {
            store.setBoardFolders((fs) => fs.map((x) => (x.id === folderEmoji.id ? { ...x, emoji: null } : x)));
            setFolderEmoji(null);
          }}
          resetLabel={tx('Sem emoji')}
          onClose={() => setFolderEmoji(null)}
        />
      )}
      {!isMobile && view !== 'full' && (
        <>
          <span className="fw-resize br" onPointerDown={(e) => startWinDrag(e, 'br')} title={tx('Arraste para mudar o tamanho')} aria-hidden="true" />
          <span className="fw-resize tr" onPointerDown={(e) => startWinDrag(e, 'tr')} title={tx('Arraste para mudar o tamanho')} aria-hidden="true" />
        </>
      )}
    </div>
  );
}

// Quadro Digital (Q): o mesmo quadro do Kanban dentro da tela infinita
export { Board as KanbanBoard };
