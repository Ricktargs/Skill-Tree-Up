import { useIsMobile, useWindowSizes } from '../../shared/useFloatingWindow.js';
import WindowSizes from '../../shared/WindowSizes.jsx';
import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
// Importar / Exportar (PDF, DOCX, EPUB, HTML, TXT): só carrega quando é aberto
const NotesTransfer = lazy(() => import('./NotesTransfer.jsx'));
import '../arvore/App.css';
import '../arvore/ui.css';
import './neuronios.css';
import './notesPanel.css';
import { NeuronEditor } from './Editor.jsx';
import ColorPicker from './ColorPicker.jsx';
import EmojiPicker from './EmojiPicker.jsx';
import { PresetEditor, createFromPreset, emptyPreset, folderPaths } from './Presets.jsx';
import { isNeuron, plainText, tagColor, useNeuronios } from './store.js';
import { hiddenInNotes } from './boardLink.js';
import { organizeReflections } from '../../espelho/espelho.js';
import { useUiTheme } from '../../shared/uiTheme.js';
import { setNotesPanelOpen } from '../../shared/notesPanel.js';
import { ask } from '../../shared/Dialog.jsx';
import { sfx } from '../arvore/lib/sound.js';
import { putMedia, shrinkImage, useMediaUrl } from '../../shared/mediaStore.js';
import { addNoteToBoard, describeNote, folderToKanban, noteToKanban } from './toKanban.js';
import KanbanTarget from './KanbanTarget.jsx';
import { isNewWindowClick, openNoteWindow } from '../../shared/noteWindows.js';
import { currentOpenPage } from '../../shared/openPage.js';
import NoteIcon from './NoteIcon.jsx';
import { askNewLock, askRemoveLock, askUnlock, isClosed, isUnlocked, noteLockerAll, relockId, relockScope, useLocks } from '../../shared/locks.js';
import ToolIcon from '../../shared/ToolIcon.jsx';
import RtIcon from '../../rotinas/RtIcon.jsx';
import useTextZoom from './useTextZoom.jsx';
import { tx } from '../../i18n/index.jsx';

// Imagem ícone da nota (a bolinha redonda, também no cartão do Kanban)
function NoteAvatar({ id, onChange, onRemove, onCover }) {
  const url = useMediaUrl(id);
  if (!url) return null;
  return (
    <div className={`np-avatar ${onCover ? 'on-cover' : ''}`}>
      <button type="button" className="np-avatar-img" onClick={onChange} title={tx('Trocar a imagem ícone')}>
        <img src={url} alt="" draggable={false} />
      </button>
      <button type="button" className="np-avatar-x" onClick={onRemove} title={tx('Remover a imagem ícone')} aria-label={tx('Remover a imagem ícone')}>
        ✕
      </button>
    </div>
  );
}

// Foto de capa da nota (a mesma que aparece no cartão do Kanban)
function NoteCover({ id, pos, onChange, onRemove, onHide, children }) {
  const url = useMediaUrl(id);
  if (!url) return null;
  return (
    <div className="np-cover">
      <img src={url} alt="" draggable={false} style={pos ? { objectPosition: `${pos.x}% ${pos.y}%` } : undefined} />
      {children}
      <div className="np-cover-actions">
        <button type="button" onClick={onChange}>
          <ToolIcon id="image" size={13} /> {tx('Trocar capa')}
        </button>
        <button type="button" onClick={onRemove}>
          <RtIcon name="x" size={12} /> {tx('Remover')}
        </button>
      </div>
      <button type="button" className="np-cover-hide" onClick={onHide} title={tx('Esconder a capa nesta nota')} aria-label={tx('Esconder a capa')}>
        <RtIcon name="chevUp" size={15} />
      </button>
    </div>
  );
}

// =========================================================
// EDITOR DE NOTAS (✏️) — metade esquerda da tela, em qualquer modo
// Lista com pastas e subpastas guardando notas e neurônios.
// Nota nova é só nota (fora do mapa); vira neurônio ao ser ligada
// com [[ ]] ou pelo botão "Transformar em neurônio" no topo dela.
// O editor de texto é o mesmo dos Neurônios.
// =========================================================

const OPEN_KEY = 'nr-notes-open-folders';
const ACTIVE_KEY = 'nr-notes-active';
const PRESETS_OPEN_KEY = 'nr-notes-presets-open';
const VIEW_KEY = 'nr-notes-view'; // 'small' | 'large' | 'full'
const SIDE_KEY = 'nr-notes-side'; // lista de pastas aberta em cada tamanho
const SIDE_W_KEY = 'nr-notes-side-w';
const readJSON = (key, fallback) => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    return v ?? fallback;
  } catch {
    return fallback;
  }
};
const writeJSON = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* só não lembra */
  }
};

// Pasta desenhada (dá para pintar com a cor escolhida)
const FOLDER_DEFAULT = '#e8c26a';
function FolderIcon({ color, open }) {
  const c = color || FOLDER_DEFAULT;
  return (
    <svg className="np-folder-svg" viewBox="0 0 20 16" width="16" height="13" aria-hidden="true">
      <path d="M1.5 3.2c0-.9.7-1.7 1.7-1.7h4.1l1.7 1.9h7.8c.9 0 1.7.8 1.7 1.7v8.2c0 .9-.8 1.7-1.7 1.7H3.2c-1 0-1.7-.8-1.7-1.7z" fill={c} stroke="rgb(0 0 0 / 0.28)" strokeWidth="0.8" />
      {open && <path d="M2.4 6.6h16.2l-1.4 7.2H3.6z" fill="rgb(255 255 255 / 0.28)" />}
    </svg>
  );
}

const byTitle = (a, b) => (a.title || a.name || '').localeCompare(b.title || b.name || '', 'pt-BR');
// Ordem manual (arrastando); o que nunca foi arrastado fica em ordem alfabética no fim
const NO_ORDER = 1e12;
const sortItems = (a, b) =>
  (typeof a.order === 'number' ? a.order : NO_ORDER) - (typeof b.order === 'number' ? b.order : NO_ORDER) || byTitle(a, b);
// Pastas e notas numa lista só, na ordem que a pessoa arrumou ("pos").
// O que nunca foi arrumado: pastas primeiro e depois notas (como antes).
const mixKey = (it) => (typeof it.item.pos === 'number' ? it.item.pos : (it.kind === 'folder' ? 0 : NO_ORDER) + (typeof it.item.order === 'number' ? it.item.order : NO_ORDER / 2));
const sortMixed = (a, b) => mixKey(a) - mixKey(b) || byTitle(a.item, b.item);

export default function NotesPanel() {
  const store = useNeuronios();
  // 🙈 ocultas: pastas de quadros ocultas no Kanban (as notas delas) e pastas/notas
  // ocultadas aqui mesmo. Saem da lista e vão para a área "Ocultas" lá embaixo.
  const hiddenKb = useMemo(
    () => hiddenInNotes({ notes: store.notes, folders: store.folders, boards: store.boards, boardFolders: store.boardFolders }),
    [store.notes, store.folders, store.boards, store.boardFolders]
  );
  const [hiddenOpen, setHiddenOpen] = useState(false);
  const [hiddenFolderOpen, setHiddenFolderOpen] = useState(() => new Set());
  // espelhos de páginas (página que virou neurônio) não aparecem como nota solta: a página já está dentro da nota
  const notes = useMemo(() => store.notes.filter((n) => !n.pageOf && !hiddenKb.notes.has(n.id)), [store.notes, hiddenKb]);
  const folders = useMemo(() => (hiddenKb.folders.size ? store.folders.filter((f) => !hiddenKb.folders.has(f.id)) : store.folders), [store.folders, hiddenKb]);
  const dark = useUiTheme().dark;
  useLocks();
  // fechou as notas: o que foi desbloqueado aqui volta a ficar trancado
  useEffect(() => () => relockScope('notes'), []);
  // 🪞 reflexões antigas (neurônios soltos) vão para a pasta "🪞 Reflexões"
  useEffect(() => {
    organizeReflections(store);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [activeId, setActiveId] = useState(() => readJSON(ACTIVE_KEY, null));
  const [openFolders, setOpenFolders] = useState(() => new Set(readJSON(OPEN_KEY, [])));
  const [selectedFolder, setSelectedFolder] = useState(null); // onde entram notas/pastas novas
  const [renaming, setRenaming] = useState(null); // { id, name }
  const [query, setQuery] = useState('');
  const [dropAt, setDropAt] = useState(null); // onde vai cair: { kind, id, where: 'before' | 'after' | 'inside' | 'root' }
  const [draggingId, setDraggingId] = useState(null);
  const [presetsOpen, setPresetsOpen] = useState(() => readJSON(PRESETS_OPEN_KEY, true));
  const [presetEdit, setPresetEdit] = useState(null); // presset aberto na janela
  const [transfer, setTransfer] = useState(null); // { tab, noteId } — janela de importar/exportar
  const hoverOpenRef = useRef({ id: null, timer: null }); // abre a pasta ao segurar o arrasto em cima
  const [menu, setMenu] = useState(null); // botão direito: { kind: 'folder' | 'note', id, x, y }
  const dragRef = useRef(null); // { kind: 'note' | 'folder', id }

  useEffect(() => writeJSON(ACTIVE_KEY, activeId), [activeId]);
  useEffect(() => writeJSON(OPEN_KEY, [...openFolders]), [openFolders]);
  useEffect(() => writeJSON(PRESETS_OPEN_KEY, presetsOpen), [presetsOpen]);

  // Celular: tela cheia; no retrato mostra a lista OU a nota (com "‹ Notas" para voltar)
  const [phoneView, setPhoneView] = useState(() => (readJSON(ACTIVE_KEY, null) ? 'note' : 'list'));

  // ---------- Janela no PC: Pequena, Grande ou Tela cheia ----------
  // Pequena e Grande são janelas soltas (arrastar pelo topo, mudar o tamanho
  // pelos cantos). Tela cheia: só a nota, centralizada, sem distração.
  // A lista de pastas abre e fecha ao lado (lembrada para cada tamanho).
  const isMobile = useIsMobile();
  const panelRef = useRef(null);
  const win = useWindowSizes({ windowKey: 'nr-notes-window', viewKey: VIEW_KEY, isMobile, panelRef, dockKind: 'notes' });
  // 🔍 Ctrl + rodinha: aumenta/diminui o texto da nota
  const textZoom = useTextZoom();
  const { view, lastWin, winStyle, startWinDrag } = win;
  const changeView = (m) => {
    sfx.play('tick');
    win.changeView(m);
  };
  const [sideOpen, setSideOpen] = useState(() => ({ small: false, large: true, full: false, ...readJSON(SIDE_KEY, {}) }));
  const [sideW, setSideW] = useState(() => readJSON(SIDE_W_KEY, 250));
  useEffect(() => writeJSON(SIDE_KEY, sideOpen), [sideOpen]);
  useEffect(() => writeJSON(SIDE_W_KEY, sideW), [sideW]);

  const sideShown = isMobile ? phoneView === 'list' : Boolean(sideOpen[view]);
  const setSide = (open) => setSideOpen((s) => ({ ...s, [view]: typeof open === 'function' ? open(s[view]) : open }));
  const toggleSide = () => {
    if (isMobile) {
      setPhoneView((v) => (v === 'note' ? 'list' : 'note'));
      return;
    }
    sfx.play('tick');
    setSide((v) => !v);
  };
  // Largura da lista: arrastando a borda dela
  const startSideResize = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const sx = e.clientX;
    const base = sideW;
    document.body.classList.add('fw-dragging');
    const move = (ev) => setSideW(Math.max(180, Math.min(460, base + ev.clientX - sx)));
    const up = () => {
      document.body.classList.remove('fw-dragging');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const openNote = (id) => {
    setActiveId(id);
    setPhoneView('note');
    // janela pequena: a lista fica por cima da nota, então sai da frente
    if (!isMobile && view === 'small') setSideOpen((s) => ({ ...s, small: false }));
  };

  // A busca dos Neurônios pode pedir para abrir uma nota aqui
  useEffect(() => {
    const on = (e) => {
      if (!e.detail || !e.detail.id) return;
      setActiveId(e.detail.id);
      setPhoneView('note');
    };
    window.addEventListener('np-open-note', on);
    return () => window.removeEventListener('np-open-note', on);
  }, []);

  // nota oculta também abre (ex.: pelo cartão do Kanban) — antes o painel ficava vazio
  const note = activeId ? store.byId.get(activeId) : null;
  // senha: confere as pastas todas (inclusive as ocultas)
  // senha da nota, da pasta dela ou do quadro do Kanban onde ela está (é a mesma coisa)
  const noteBlocked = note ? noteLockerAll(note, { folders: store.folders || [], boards: store.boards || [], boardFolders: store.boardFolders || [] }) : null;
  const noteHidden = Boolean(note && hiddenKb.notes.has(note.id));
  // pasta da nota para o caminho do topo (inclusive se a pasta estiver oculta)
  const crumbFolderId = note && note.folderId && store.folders.some((f) => f.id === note.folderId) ? note.folderId : null;
  // 🙈 ocultar / mostrar (a mesma coisa vale no Kanban: quadro ligado à pasta some junto)
  const setHidden = (kind, id, on) => {
    sfx.play(on ? 'tick' : 'open');
    if (kind === 'note') store.updateNote(id, { hidden: on || undefined });
    else store.updateFolder(id, { hidden: on || undefined });
  };
  const unhide = (id) => {
    const w = hiddenKb.why.get(id);
    if (!w) return;
    sfx.play('open');
    if (w.kind === 'kb') store.setBoardFolders((fs) => fs.map((x) => (x.id === w.boardFolder.id ? { ...x, hidden: false } : x)));
    else if (store.byId.has(w.id)) store.updateNote(w.id, { hidden: undefined });
    else store.updateFolder(w.id, { hidden: undefined });
  };
  const whyLabel = (id) => {
    const w = hiddenKb.why.get(id);
    return w && w.kind === 'kb' ? `oculta pelo Kanban · pasta “${w.boardFolder.name}”` : 'ocultada aqui nas notas';
  };
  const hiddenTopFolders = store.folders.filter((f) => hiddenKb.folders.has(f.id) && !(f.parentId && hiddenKb.folders.has(f.parentId)));
  const hiddenLooseNotes = store.notes.filter((n) => hiddenKb.notes.has(n.id) && !(n.folderId && hiddenKb.folders.has(n.folderId)));
  const hiddenTotal = hiddenLooseNotes.length + hiddenTopFolders.length;
  const unlockNote = async () => {
    if (!noteBlocked) return;
    const ok = await askUnlock(noteBlocked, noteBlocked === note || noteBlocked.encOnly ? 'a nota' : noteBlocked.cards ? 'o quadro' : 'a pasta', 'notes');
    if (ok) sfx.play('open');
  };
  // Bloquear / trancar / tirar o cadeado (notas e pastas)
  const lockActions = (item, kind, close) => {
    const what = kind === 'note' ? 'a nota' : 'a pasta';
    const of = kind === 'note' ? 'da nota' : 'da pasta';
    const save = (fields) => (kind === 'note' ? store.updateNote(item.id, fields) : store.updateFolder(item.id, fields));
    if (!item.lock)
      return (
        <button
          type="button"
          className="np-folder-neuron-btn np-lock-btn"
          onClick={async () => {
            close();
            const lock = await askNewLock(item, what);
            if (!lock) return;
            save({ lock });
            relockId(item.id);
            sfx.play('tick');
          }}
          title={tx('Pede senha para ver {what}', { what })}
        >
          {tx('🔒 Bloquear')}
        </button>
      );
    return (
      <>
        {isUnlocked(item.id) && (
          <button
            type="button"
            className="np-folder-neuron-btn np-lock-btn"
            onClick={() => {
              relockId(item.id);
              close();
              sfx.play('tick');
            }}
          >
            {tx('🔒 Trancar agora')}
          </button>
        )}
        <button
          type="button"
          className="np-folder-neuron-btn np-lock-btn"
          onClick={async () => {
            close();
            if (!(await askRemoveLock(item, of))) return;
            save({ lock: null });
            sfx.play('tick');
          }}
        >
          {tx('🔓 Tirar o bloqueio')}
        </button>
      </>
    );
  };
  const folderIds = useMemo(() => new Set(folders.map((f) => f.id)), [folders]);
  const folderOf = (n) => (n.folderId && folderIds.has(n.folderId) ? n.folderId : null);

  // Atalhos: Ctrl+\ abre/fecha a lista · Ctrl+Shift+F tela cheia
  // Esc fora do texto: sai da tela cheia; senão fecha o painel
  const keysRef = useRef(null);
  keysRef.current = { view, isMobile, toggleSide, changeView, lastWin };
  useEffect(() => {
    const onKey = (e) => {
      const k = keysRef.current;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !e.shiftKey && !e.altKey && e.key === '\\') {
        e.preventDefault();
        k.toggleSide();
        return;
      }
      if (mod && e.shiftKey && !e.altKey && (e.key === 'F' || e.key === 'f') && !k.isMobile) {
        e.preventDefault();
        e.stopImmediatePropagation();
        k.changeView(k.view === 'full' ? k.lastWin.current : 'full');
        return;
      }
      if (e.key !== 'Escape') return;
      const el = document.activeElement;
      const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
      if (typing || document.querySelector('.ch-backdrop, .nr-chart-dates, .ui-dialog-backdrop, .modal-backdrop, .nr-color-pop, .np-preset-backdrop, .iv-backdrop, .iv-menu, .kbt-backdrop, .nr-balloon-pop')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (k.view === 'full' && !k.isMobile) k.changeView(k.lastWin.current);
      else setNotesPanelOpen(false);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, []);

  const toggleFolder = (id) =>
    setOpenFolders((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const openPath = (folderId) =>
    setOpenFolders((s) => {
      const next = new Set(s);
      let f = folders.find((x) => x.id === folderId);
      while (f) {
        next.add(f.id);
        f = folders.find((x) => x.id === f.parentId);
      }
      return next;
    });

  // A nota aberta sempre fica visível na lista (abre as pastas dela)
  const activeFolder = note ? folderOf(note) : null;
  useEffect(() => {
    if (!activeFolder) return;
    setOpenFolders((s) => {
      const next = new Set(s);
      let f = folders.find((x) => x.id === activeFolder);
      let changed = false;
      while (f) {
        if (!next.has(f.id)) {
          next.add(f.id);
          changed = true;
        }
        f = folders.find((x) => x.id === f.parentId);
      }
      return changed ? next : s;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só quando muda a nota/pasta aberta
  }, [activeId, activeFolder]);

  // ---------- Pressets ----------
  const applyPreset = (preset) => {
    const n = createFromPreset(store, preset);
    sfx.play('open');
    setQuery('');
    if (n.folderId) openPath(n.folderId);
    if (preset.openAfter !== false) openNote(n.id);
  };
  const removePreset = async (preset) => {
    const ok = await ask({
      title: tx('Excluir o presset “{name}”?', { name: preset.name }),
      message: tx('As notas já criadas com ele continuam onde estão.'),
      yes: tx('Excluir presset'),
      danger: true
    });
    if (!ok) return;
    sfx.play('delete');
    store.deletePreset(preset.id);
    setPresetEdit(null);
  };
  const paths = useMemo(() => folderPaths(folders), [folders]);
  const pathOf = (id) => (paths.find((x) => x.id === id) || {}).label || '';

  // ---------- Transformar em Kanban ----------
  const kanbanFromFolder = (f) => {
    sfx.play('grow');
    folderToKanban(store, f.id);
  };
  // Nota → Kanban: pergunta para onde vai (pasta e quadro, com busca)
  const [kbTarget, setKbTarget] = useState(null); // nota escolhendo o destino
  const kanbanFromNote = (n) => {
    sfx.play('open');
    setKbTarget(n);
  };
  const kbNewHint = (n) => {
    const d = describeNote(n, store);
    const parts = [];
    if (d.headings) parts.push(tx('{v1} título(s) viram grupos', { v1: d.headings }));
    if (d.items) parts.push(tx('{v1} item(ns) viram cartões', { v1: d.items }));
    if (d.links) parts.push(tx('{v1} ligação(ões) viram cartões', { v1: d.links }));
    return parts.length ? tx('{v1}. A nota continua como está.', { v1: parts.join(' · ') }) : tx('A nota vira o primeiro cartão de um quadro novo.');
  };
  const onKbTarget = (pick) => {
    const n = kbTarget;
    setKbTarget(null);
    if (!n || !pick) return;
    sfx.play('grow');
    if (pick.type === 'new') noteToKanban(store, n.id, { folderId: pick.folderId });
    else addNoteToBoard(store, pick.boardId, n.id);
  };

  const newNote = () => {
    const n = store.addNote({ isNeuron: false, folderId: selectedFolder, title: tx('Nova nota') });
    if (selectedFolder) openPath(selectedFolder);
    sfx.play('open');
    openNote(n.id);
  };
  const newFolder = () => {
    const f = store.addFolder(tx('Nova pasta'), selectedFolder);
    if (selectedFolder) openPath(selectedFolder);
    sfx.play('folder');
    setRenaming({ id: f.id, name: f.name });
  };
  const removeFolder = async (f) => {
    const ok = await ask({
      title: tx('Excluir a pasta “{name}”?', { name: f.name }),
      message: tx('Nada é apagado: as notas e pastas de dentro sobem um nível.'),
      yes: tx('Excluir pasta'),
      danger: true
    });
    if (!ok) return;
    sfx.play('delete');
    store.deleteFolder(f.id);
    if (selectedFolder === f.id) setSelectedFolder(null);
  };

  // ---------- Arrastar: mover para pastas e mudar a ordem ----------
  // Em cima de uma pasta: borda de cima/baixo = antes/depois, meio = dentro.
  // Em cima de uma nota: metade de cima = antes, de baixo = depois.
  const parentOfFolder = (f) => (f && f.parentId && folderIds.has(f.parentId) ? f.parentId : null);
  const childrenOf = (kind, parentId) =>
    kind === 'folder'
      ? folders.filter((f) => parentOfFolder(f) === (parentId || null)).sort(sortItems)
      : notes.filter((n) => folderOf(n) === (parentId || null)).sort(sortItems);
  // pastas e notas juntas, na ordem arrumada
  const mixedChildren = (parentId) =>
    [...childrenOf('folder', parentId).map((item) => ({ kind: 'folder', item })), ...childrenOf('note', parentId).map((item) => ({ kind: 'note', item }))].sort(sortMixed);
  const renderMixed = (parentId, depth) => mixedChildren(parentId).map((x) => (x.kind === 'folder' ? renderFolder(x.item, depth) : renderNote(x.item, depth)));
  // "folderId" está dentro de "ancestorId" (ou é ela)?
  const isWithin = (folderId, ancestorId) => {
    let cur = folderId;
    let guard = 0;
    while (cur && guard++ < 50) {
      if (cur === ancestorId) return true;
      cur = parentOfFolder(folders.find((f) => f.id === cur));
    }
    return false;
  };

  const stopHoverOpen = () => {
    clearTimeout(hoverOpenRef.current.timer);
    hoverOpenRef.current = { id: null, timer: null };
  };
  const endDrag = () => {
    dragRef.current = null;
    stopHoverOpen();
    setDraggingId(null);
    setDropAt(null);
  };
  const sameDrop = (a, b) => a && b && a.kind === b.kind && a.id === b.id && a.where === b.where;
  const showDrop = (t) => setDropAt((cur) => (sameDrop(cur, t) ? cur : t));

  const targetFor = (e, kind, id) => {
    const d = dragRef.current;
    if (!d) return null;
    const box = e.currentTarget.getBoundingClientRect();
    const r = (e.clientY - box.top) / Math.max(1, box.height);
    let t;
    if (kind === 'folder') {
      // pasta: borda de cima/baixo = antes/depois, meio = dentro (vale para notas também)
      t = { kind, id, where: r < 0.28 ? 'before' : r > 0.72 ? 'after' : 'inside' };
    } else {
      // em cima de uma nota (nota ou pasta arrastada): antes ou depois dela
      if (d.kind === 'note' && d.id === id) return null;
      t = { kind, id, where: r < 0.5 ? 'before' : 'after' };
    }
    // pasta não entra nela mesma nem nas de dentro dela
    if (d.kind === 'folder') {
      const parent = t.where === 'inside' ? t.id : t.where === 'root' ? null : t.kind === 'note' ? folderOf(store.byId.get(t.id) || {}) : parentOfFolder(folders.find((f) => f.id === t.id));
      if ((t.kind === 'folder' && t.id === d.id) || (parent && isWithin(parent, d.id))) return null;
    }
    return t;
  };

  const place = (d, t) => {
    let parent = null;
    if (t.where === 'inside') parent = t.id;
    else if (t.where !== 'root') parent = t.kind === 'folder' ? parentOfFolder(folders.find((f) => f.id === t.id)) : folderOf(store.byId.get(t.id) || {});
    const list = mixedChildren(parent)
      .map((x) => ({ kind: x.kind, id: x.item.id }))
      .filter((x) => !(x.kind === d.kind && x.id === d.id));
    let idx = list.length;
    if (t.where === 'before' || t.where === 'after') {
      const i = list.findIndex((x) => x.kind === t.kind && x.id === t.id);
      if (i >= 0) idx = t.where === 'before' ? i : i + 1;
    }
    list.splice(idx, 0, { kind: d.kind, id: d.id });
    store.arrangeMixed(d.kind, d.id, parent, list);
    if (parent) openPath(parent);
    sfx.play('drop');
  };

  const dragProps = (kind, id) => ({
    draggable: renaming ? renaming.id !== id : true,
    onDragStart: (e) => {
      e.stopPropagation();
      dragRef.current = { kind, id };
      e.dataTransfer.effectAllowed = 'move';
      try {
        e.dataTransfer.setData('text/plain', id);
      } catch {
        /* alguns navegadores não aceitam */
      }
      // deixa o navegador tirar a "foto" da linha antes de apagá-la
      requestAnimationFrame(() => setDraggingId(id));
    },
    onDragEnd: endDrag
  });
  const rowDropProps = (kind, id) => ({
    onDragOver: (e) => {
      if (!dragRef.current) return;
      const t = targetFor(e, kind, id);
      e.stopPropagation();
      if (!t) {
        e.dataTransfer.dropEffect = 'none';
        return;
      }
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      showDrop(t);
      // segurando em cima de uma pasta fechada: ela abre sozinha
      if (kind === 'folder' && t.where === 'inside' && !openFolders.has(id)) {
        if (hoverOpenRef.current.id !== id) {
          stopHoverOpen();
          hoverOpenRef.current = {
            id,
            timer: setTimeout(() => {
              setOpenFolders((s) => new Set(s).add(id));
              sfx.play('tick');
            }, 600)
          };
        }
      } else if (hoverOpenRef.current.id) stopHoverOpen();
    },
    onDrop: (e) => {
      const d = dragRef.current;
      if (!d) return;
      e.preventDefault();
      e.stopPropagation();
      const t = targetFor(e, kind, id);
      if (t) place(d, t);
      endDrag();
    }
  });
  // Pasta vazia (texto "arraste para cá") e espaço livre da lista
  const insideDropProps = (folderId) => ({
    onDragOver: (e) => {
      const d = dragRef.current;
      if (!d) return;
      e.stopPropagation();
      if (d.kind === 'folder' && folderId && isWithin(folderId, d.id)) return;
      e.preventDefault();
      showDrop(folderId ? { kind: 'folder', id: folderId, where: 'inside' } : { kind: 'root', id: null, where: 'root' });
      if (hoverOpenRef.current.id) stopHoverOpen();
    },
    onDrop: (e) => {
      const d = dragRef.current;
      if (!d) return;
      e.preventDefault();
      e.stopPropagation();
      if (!(d.kind === 'folder' && folderId && isWithin(folderId, d.id))) {
        place(d, folderId ? { kind: 'folder', id: folderId, where: 'inside' } : { kind: 'root', id: null, where: 'root' });
      }
      endDrag();
    }
  });
  const dropClass = (kind, id) => {
    if (!dropAt || dropAt.kind !== kind || dropAt.id !== id) return '';
    return dropAt.where === 'inside' ? 'drop' : `drop-${dropAt.where}`;
  };

  // ---------- Itens da lista ----------
  const renderNote = (n, depth) => (
    <button
      key={n.id}
      type="button"
      className={`np-row np-note ${n.id === activeId ? 'active' : ''} ${dropClass('note', n.id)} ${draggingId === n.id ? 'dragging' : ''}`}
      style={{ '--depth': depth }}
      onClick={(e) => {
        sfx.play('tick');
        // Shift + clique: abre numa janela a mais (a nota aberta continua)
        if (isNewWindowClick(e)) {
          openNoteWindow(n.id);
          return;
        }
        openNote(n.id);
        setSelectedFolder(folderOf(n));
      }}
      title={tx('{v1} · botão direito troca o emoji', { v1: isNeuron(n) ? tx('Neurônio (aparece no mapa)') : tx('Nota (não aparece no mapa)') })}
      onContextMenu={(e) => {
        e.preventDefault();
        setMenu({ kind: 'note', id: n.id, x: e.clientX, y: e.clientY });
      }}
      {...dragProps('note', n.id)}
      {...rowDropProps('note', n.id)}
    >
      {n.emoji || n.icon ? (
        <span className="np-ico">
          <NoteIcon note={n} />
        </span>
      ) : isNeuron(n) ? (
        <i className="np-dot" style={{ background: n.color || (n.tags?.[0] ? tagColor(n.tags[0]) : 'var(--foliage)') }} />
      ) : (
        <span className="np-ico">📝</span>
      )}
      <span className="np-label">{n.title || tx('Sem título')}</span>
      {n.lock && (
        <small className="np-lock" title={isClosed(n) ? tx('Bloqueada com senha') : tx('Com senha (aberta agora)')}>
          {isClosed(n) ? '🔒' : '🔓'}
        </small>
      )}
      {isNeuron(n) && <small className="np-kind">🧠</small>}
    </button>
  );

  // pasta dentro de Ocultas (clicar abre; com senha pede a senha)
  const renderHiddenFolder = (f, depth) => {
    const closed = isClosed(f);
    const open = hiddenFolderOpen.has(f.id) && !closed;
    const subs = store.folders.filter((x) => x.parentId === f.id);
    const inside = store.notes.filter((n) => n.folderId === f.id);
    return (
      <div className="np-folder-wrap" key={f.id}>
        <div
          className="np-row np-folder np-hidden-row"
          style={{ '--depth': depth }}
          role="button"
          tabIndex={0}
          onClick={async () => {
            if (closed) {
              if (!(await askUnlock(f, 'a pasta', 'notes'))) return;
              sfx.play('open');
              setHiddenFolderOpen((st) => new Set(st).add(f.id));
              return;
            }
            setHiddenFolderOpen((st) => {
              const n = new Set(st);
              if (n.has(f.id)) n.delete(f.id);
              else n.add(f.id);
              return n;
            });
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            setMenu({ kind: 'folder', id: f.id, x: e.clientX, y: e.clientY });
          }}
          title={whyLabel(f.id)}
        >
          <span className="np-caret">{open ? '▾' : '▸'}</span>
          <FolderIcon color={f.color} open={open} />
          <span className="np-label">{f.name}</span>
          {f.lock && <span className="np-lock">{closed ? '🔒' : '🔓'}</span>}
          {depth === 0 && (
            <button
              type="button"
              className="np-unhide"
              onClick={(e) => {
                e.stopPropagation();
                unhide(f.id);
              }}
              title={tx('Mostrar de novo ({v1})', { v1: whyLabel(f.id) })}
            >
              {tx('👁 Mostrar')}
            </button>
          )}
        </div>
        {open && (
          <div className="np-folder-kids">
            {subs.map((x) => renderHiddenFolder(x, depth + 1))}
            {inside.map((n) => renderNote(n, depth + 1))}
            {!subs.length && !inside.length && (
              <div className="np-empty-folder" style={{ '--depth': depth + 1 }}>
                {tx('Pasta vazia')}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderFolder = (f, depth) => {
    const closed = isClosed(f);
    const isOpen = openFolders.has(f.id) && !closed;
    const subFolders = childrenOf('folder', f.id);
    const inside = childrenOf('note', f.id);
    return (
      <div className="np-folder-wrap" key={f.id}>
        {renaming && renaming.id === f.id ? (
          <input
            className="search-input np-rename"
            style={{ '--depth': depth }}
            autoFocus
            value={renaming.name}
            onChange={(e) => setRenaming({ id: f.id, name: e.target.value })}
            onFocus={(e) => e.target.select()}
            onBlur={() => {
              store.renameFolder(f.id, renaming.name);
              setRenaming(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape') {
                e.stopPropagation();
                setRenaming(null);
              }
            }}
          />
        ) : (
          <div
            className={`np-row np-folder ${selectedFolder === f.id ? 'selected' : ''} ${dropClass('folder', f.id)} ${draggingId === f.id ? 'dragging' : ''}`}
            style={{ '--depth': depth }}
            role="button"
            tabIndex={0}
            onClick={async () => {
              setSelectedFolder(f.id);
              if (closed) {
                if (!(await askUnlock(f, 'a pasta', 'notes'))) return;
                sfx.play('open');
                setOpenFolders((s) => new Set(s).add(f.id));
                return;
              }
              toggleFolder(f.id);
            }}
            onDoubleClick={() => setRenaming({ id: f.id, name: f.name })}
            onContextMenu={(e) => {
              e.preventDefault();
              setMenu({ kind: 'folder', id: f.id, x: e.clientX, y: e.clientY });
            }}
            title={tx('Clique abre · duplo clique renomeia · botão direito: cor e virar neurônio')}
            {...dragProps('folder', f.id)}
            {...rowDropProps('folder', f.id)}
          >
            <span className="np-caret">{isOpen ? '▾' : '▸'}</span>
            <FolderIcon color={f.color} open={isOpen} />
            <span className="np-label">{f.name}</span>
            {f.lock && (
              <span className="np-lock" title={closed ? tx('Bloqueada com senha') : tx('Com senha (aberta agora)')}>
                {closed ? '🔒' : '🔓'}
              </span>
            )}
            {f.neuronId && (
              <span className="np-folder-neuron" title={tx('Esta pasta é um neurônio (aparece no mapa)')}>
                🧠
              </span>
            )}
            <small className="np-count">{closed ? '' : inside.length + subFolders.length || ''}</small>
            <span className="np-folder-actions">
              <button
                type="button"
                title={tx('Transformar em Kanban (cada subpasta vira uma coluna)')}
                onClick={(e) => {
                  e.stopPropagation();
                  kanbanFromFolder(f);
                }}
              >
                <ToolIcon id="K" size={14} />
              </button>
              <button
                type="button"
                title={f.neuronId ? tx('Tirar a pasta do mapa') : tx('Virar neurônio (a pasta aparece no mapa ligada às notas)')}
                onClick={(e) => {
                  e.stopPropagation();
                  if (f.neuronId) store.folderUnNeuron(f.id);
                  else store.folderToNeuron(f.id);
                  sfx.play(f.neuronId ? 'tick' : 'branch');
                }}
              >
                {f.neuronId ? '⊘' : '🧠'}
              </button>
              <button
                type="button"
                title={tx('Renomear')}
                onClick={(e) => {
                  e.stopPropagation();
                  setRenaming({ id: f.id, name: f.name });
                }}
              >
                ✎
              </button>
              <button
                type="button"
                title={tx('Excluir pasta')}
                onClick={(e) => {
                  e.stopPropagation();
                  removeFolder(f);
                }}
              >
                🗑
              </button>
            </span>
          </div>
        )}
        {isOpen && (
          <div className="np-children">
            {renderMixed(f.id, depth + 1)}
            {!subFolders.length && !inside.length && (
              <div className="np-empty-folder" style={{ '--depth': depth + 1 }} {...insideDropProps(f.id)}>
                {tx('Pasta vazia — arraste notas para cá')}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const q = query.trim().toLowerCase();
  const found = q
    ? notes.filter((n) => !noteLockerAll(n, { folders: store.folders || [], boards: store.boards || [], boardFolders: store.boardFolders || [] }) && ((n.title || '').toLowerCase().includes(q) || plainText(n.content).toLowerCase().includes(q))).sort(byTitle)
    : null;
  const rootFolders = childrenOf('folder', null);
  const rootNotes = childrenOf('note', null);
  const presets = store.presets || [];
  const neuronCount = notes.filter(isNeuron).length;

  const moveNoteTo = (target) => {
    if (!note) return;
    const list = mixedChildren(target)
      .map((x) => ({ kind: x.kind, id: x.item.id }))
      .filter((x) => !(x.kind === 'note' && x.id === note.id));
    store.arrangeMixed('note', note.id, target, [{ kind: 'note', id: note.id }, ...list]);
    if (target) openPath(target);
    sfx.play('drop');
  };
  const coverInput = useRef(null);
  const coverField = useRef('cover'); // 'cover' (capa) ou 'avatar' (imagem ícone)
  const pickCover = () => {
    coverField.current = 'cover';
    coverInput.current?.click();
  };
  const pickAvatar = () => {
    coverField.current = 'avatar';
    coverInput.current?.click();
  };
  const setCoverFile = async (file) => {
    if (!note || !file || !/^image\//.test(file.type)) return;
    const field = coverField.current;
    try {
      const id = await putMedia(await shrinkImage(file, field === 'avatar' ? 320 : 1100));
      store.updateNote(note.id, { [field]: id });
      sfx.play('grow');
    } catch {
      /* sem armazenamento de imagens */
    }
  };
  return (
    <aside
      ref={panelRef}
      className={`arvore-root nr-root np-panel np-mode-${isMobile ? 'phone' : view} np-view-${note ? phoneView : 'list'} ${sideShown ? 'np-side-on' : 'np-side-off'} ${winStyle ? 'np-floating' : ''} ${dark ? 'dark-mode' : ''}`}
      style={{ ...(winStyle || {}), '--side-w': `${sideW}px` }}
      aria-label={tx('Editor de notas')}
    >
      <div
        className="np-head"
        onPointerDown={(e) => startWinDrag(e, 'move')}
        onDoubleClick={(e) => {
          if (isMobile || e.target.closest('button, input, select, textarea')) return;
          changeView(view === 'full' ? lastWin.current : 'full');
        }}
        title={isMobile || view === 'full' ? undefined : tx('Arraste para mover · duplo clique: tela cheia')}
      >
        <button
          type="button"
          className={`np-icon-btn np-side-btn ${sideShown ? 'on' : ''}`}
          onClick={toggleSide}
          disabled={isMobile && !note}
          title={sideShown ? tx('Esconder pastas (Ctrl+\\)') : tx('Mostrar pastas (Ctrl+\\)')}
          aria-label={sideShown ? tx('Esconder pastas') : tx('Mostrar pastas')}
        >
          <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
            <rect x="2.5" y="3.5" width="15" height="13" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="M7.5 3.8v12.4" stroke="currentColor" strokeWidth="1.5" />
            {sideShown && <rect x="3.3" y="4.3" width="3.6" height="11.4" rx="1.2" fill="currentColor" opacity="0.35" />}
          </svg>
        </button>

        <div className="np-crumbs">
          {note ? (
            <>
              <label className="np-crumb-folder" title={tx('Mover esta nota para outra pasta')}>
                <FolderIcon color={(store.folders.find((f) => f.id === crumbFolderId) || {}).color} />
                <select className="np-move-select" value={crumbFolderId || ''} onChange={(e) => moveNoteTo(e.target.value || null)}>
                  <option value="">{tx('Sem pasta')}</option>
                  {/* pasta oculta: aparece só para a nota dela */}
                  {crumbFolderId && !paths.some((f) => f.id === crumbFolderId) && store.folders.some((f) => f.id === crumbFolderId) && (
                    <option value={crumbFolderId}>🙈 {(store.folders.find((f) => f.id === crumbFolderId) || {}).name}</option>
                  )}
                  {paths.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>
              <span className="np-crumb-sep">/</span>
              <span className="np-crumb-title">{noteBlocked ? tx('🔒 Bloqueada') : note.title || tx('Sem título')}</span>
            </>
          ) : (
            <>
              <h2>{tx('✏️ Notas')}</h2>
              <small>
                {notes.length - neuronCount} {tx('nota(s) ·')} {neuronCount} {tx('neurônio(s)')}
              </small>
            </>
          )}
        </div>

        {note && !noteBlocked && (
          <button type="button" className="np-icon-btn" onClick={() => kanbanFromNote(note)} title={tx('Transformar em Kanban (títulos viram colunas, itens viram cartões)')} aria-label={tx('Transformar em Kanban')}>
            <ToolIcon id="K" size={16} />
          </button>
        )}
        {note && !noteBlocked && (
          <button type="button" className="np-icon-btn" onClick={() => setTransfer({ tab: 'export', noteId: note.id, pageId: currentOpenPage(note.id) })} title={tx('Exportar esta nota (PDF, Word, EPUB, HTML, TXT)')} aria-label={tx('Exportar esta nota')}>
            <ToolIcon id="download" size={16} />
          </button>
        )}
        {note && !noteBlocked && !note.cover && (
          <button type="button" className="np-icon-btn np-cover-btn" onClick={pickCover} title={tx('Adicionar foto de capa (aparece também no Kanban)')} aria-label={tx('Adicionar capa')}>
            <ToolIcon id="image" size={16} />
          </button>
        )}
        {note && !noteBlocked && !note.avatar && (
          <button type="button" className="np-icon-btn np-avatar-btn" onClick={pickAvatar} title={tx('Imagem ícone da nota (a bolinha redonda na capa e no Kanban)')} aria-label={tx('Imagem ícone da nota')}>
            <ToolIcon id="avatar" size={16} />
          </button>
        )}
        {note && !noteBlocked && (
          <button
            type="button"
            className={`np-kind ${isNeuron(note) ? 'on' : ''}`}
            onClick={() => {
              const to = !isNeuron(note);
              sfx.play(to ? 'grow' : 'tick');
              store.setNeuron(note.id, to);
            }}
            title={
              isNeuron(note)
                ? tx('É um neurônio — aparece no mapa. Clique para deixar só como nota.')
                : tx('Só nota — não aparece no mapa. Clique para transformar em neurônio (ou ligue com [[ ]]).')
            }
          >
            {isNeuron(note) ? '🧠' : '📝'}
            <span className="np-kind-txt"> {isNeuron(note) ? tx('Neurônio') : tx('Só nota')}</span>
          </button>
        )}

        {!isMobile && <WindowSizes view={view} onChange={changeView} fullLabel={tx('Tela cheia — só a nota (Ctrl+Shift+F)')} dockKind="notes" />}
        <button type="button" className="nr-window-close" onClick={() => setNotesPanelOpen(false)} title={tx('Fechar (Esc)')} aria-label={tx('Fechar')}>
          ✕
        </button>
      </div>

      <div className="np-body">
        {/* Lista com pastas (abre e fecha ao lado) */}
        <nav className={`np-side ${sideShown ? 'open' : ''}`} aria-hidden={!sideShown}>
          <div className="np-side-inner">
            <div className="np-side-top">
              <label className="np-search">
                <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
                  <circle cx="8.5" cy="8.5" r="5.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M12.5 12.5 17 17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
                <input placeholder={tx('Buscar notas…')} value={query} onChange={(e) => setQuery(e.target.value)} />
                {query && (
                  <button type="button" onClick={() => setQuery('')} aria-label={tx('Limpar busca')}>
                    ×
                  </button>
                )}
              </label>
              <div className="np-new">
                <button type="button" className="np-new-btn primary" onClick={newNote} title={tx('Nova nota (não aparece no mapa)')}>
                  {tx('＋ Nota')}
                </button>
                <button type="button" className="np-new-btn" onClick={newFolder} title={tx('Nova pasta')}>
                  {tx('＋ Pasta')}
                </button>
              </div>
              <button
                type="button"
                className="np-io-btn"
                onClick={() => setTransfer({ tab: 'export', noteId: note ? note.id : null, pageId: note ? currentOpenPage(note.id) : null })}
                title={tx('Importar arquivos ou exportar notas em PDF, Word, EPUB, HTML ou TXT')}
              >
                {tx('⇅ Importar / Exportar')}
              </button>
              {selectedFolder && folderIds.has(selectedFolder) && !q && (
                <div className="np-where">
                  <span>{tx('Novas vão para')}</span>
                  <b>{folders.find((f) => f.id === selectedFolder)?.name}</b>
                  <button type="button" onClick={() => setSelectedFolder(null)} title={tx('Criar fora das pastas')}>
                    ×
                  </button>
                </div>
              )}
            </div>

            <div
              className={`np-tree ${dropAt && dropAt.where === 'root' ? 'drop' : ''}`}
              {...insideDropProps(null)}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) setDropAt(null);
              }}
              onClick={(e) => {
                if (e.target === e.currentTarget) setSelectedFolder(null);
              }}
            >
              {found ? (
                found.length ? (
                  found.map((n) => renderNote(n, 0))
                ) : (
                  <div className="np-empty-folder">{tx('Nada encontrado.')}</div>
                )
              ) : (
                <>
                  {renderMixed(null, 0)}
                  {!rootFolders.length && !rootNotes.length && <div className="np-empty-folder">{tx('Nenhuma nota ainda.')}</div>}
                </>
              )}
            </div>

            {hiddenTotal > 0 && !found && (
              <div className="np-hidden">
                <button type="button" className="np-presets-toggle np-hidden-toggle" onClick={() => (sfx.play('tick'), setHiddenOpen((v) => !v))} aria-expanded={hiddenOpen} title={tx('Pastas e notas ocultas (aqui ou pelo Kanban)')}>
                  <span className="np-caret">{hiddenOpen ? '▾' : '▸'}</span>
                  <span className="np-label np-hidden-label">
                    <svg className="np-eye-off" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z M12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z M4 20 20 4" />
                    </svg>
                    {tx('Ocultas')}
                  </span>
                  <small className="np-count">{hiddenTotal}</small>
                </button>
                {hiddenOpen && (
                  <div className="np-hidden-list">
                    {hiddenTopFolders.map((f) => renderHiddenFolder(f, 0))}
                    {hiddenLooseNotes.map((n) => (
                      <div className="np-hidden-note" key={n.id}>
                        {renderNote(n, 0)}
                        <button type="button" className="np-unhide" onClick={() => unhide(n.id)} title={tx('Mostrar de novo ({v1})', { v1: whyLabel(n.id) })}>
                          {tx('👁 Mostrar')}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="np-presets">
              <div className="np-presets-head">
                <button type="button" className="np-presets-toggle" onClick={() => setPresetsOpen((v) => !v)} aria-expanded={presetsOpen}>
                  <span className="np-caret">{presetsOpen ? '▾' : '▸'}</span>
                  <span className="np-label">{tx('📋 Pressets')}</span>
                  <small className="np-count">{presets.length || ''}</small>
                </button>
                <button
                  type="button"
                  className="np-presets-add"
                  onClick={() => setPresetEdit({ ...emptyPreset(), folderId: selectedFolder && folderIds.has(selectedFolder) ? selectedFolder : null })}
                  title={tx('Novo presset')}
                  aria-label={tx('Novo presset')}
                >
                  ＋
                </button>
              </div>
              {presetsOpen && (
                <div className="np-presets-list">
                  {presets.map((ps) => (
                    <div className="np-preset-item" key={ps.id}>
                      <button
                        type="button"
                        className="np-preset-use"
                        onClick={() => applyPreset(ps)}
                        title={tx('Criar nota “{name}”{v2}', { name: ps.name, v2: ps.folderId && pathOf(ps.folderId) ? tx(' em {v1}', { v1: pathOf(ps.folderId) }) : '' })}
                      >
                        <span className="np-ico">{ps.emoji || '📋'}</span>
                        <span className="np-label">{ps.name}</span>
                        {ps.folderId && pathOf(ps.folderId) && <small className="np-preset-dest">📁 {pathOf(ps.folderId).split(' / ').pop()}</small>}
                      </button>
                      <button type="button" className="np-preset-edit" onClick={() => setPresetEdit(ps)} title={tx('Editar presset')}>
                        ✎
                      </button>
                    </div>
                  ))}
                  {!presets.length && (
                    <button
                      type="button"
                      className="np-preset-new"
                      onClick={() => setPresetEdit({ ...emptyPreset(), folderId: selectedFolder && folderIds.has(selectedFolder) ? selectedFolder : null })}
                    >
                      {tx('＋ Novo presset')}
                    </button>
                  )}
                </div>
              )}
              <div className="np-stats">
                {notes.length - neuronCount} {tx('nota(s) ·')} {neuronCount} {tx('neurônio(s)')}
              </div>
            </div>
          </div>
          {!isMobile && view !== 'small' && <span className="np-side-resizer" onPointerDown={startSideResize} title={tx('Arraste para mudar a largura')} aria-hidden="true" />}
        </nav>
        {/* janela pequena: a lista fica por cima; clicar fora fecha */}
        {!isMobile && view === 'small' && sideShown && <div className="np-scrim" onClick={() => setSide(false)} />}

        {!isMobile && view !== 'full' && (
          <>
            <span className="fw-resize br" onPointerDown={(e) => startWinDrag(e, 'br')} title={tx('Arraste para mudar o tamanho')} aria-hidden="true" />
          </>
        )}

        {/* Editor (o mesmo dos Neurônios) */}
        <section className="np-editor" ref={textZoom.ref} style={{ '--np-zoom': textZoom.zoom }}>
          {textZoom.toast}
          <input
            ref={coverInput}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              setCoverFile(e.target.files && e.target.files[0]);
              e.target.value = '';
            }}
          />
          {note && noteHidden && (
            <div className="np-hidden-banner">
              {tx('🙈 Esta nota está oculta (')}{whyLabel(note.id)}).
              <button type="button" onClick={() => unhide(note.id)}>
                {tx('Mostrar de novo')}
              </button>
            </div>
          )}
          {note && noteBlocked ? (
            <div className="np-empty np-locked">
              <div className="np-empty-ico">🔒</div>
              <p>
                {noteBlocked === note ? tx('Esta nota está bloqueada.') : noteBlocked.encOnly ? tx('O texto desta nota está criptografado com a senha que ela tinha antes. Digite essa senha para abrir.') : noteBlocked.cards ? tx('Esta nota está no quadro “{v1}” do Kanban, que tem senha.', { v1: noteBlocked.title || tx('Sem nome') }) : tx('Esta nota está na pasta “{name}”, que está bloqueada.', { name: noteBlocked.name })}
                <br />
                {tx('Digite a senha para ver o conteúdo.')}
              </p>
              <div className="np-empty-actions">
                <button type="button" className="btn small btn-primary" onClick={unlockNote}>
                  {tx('🔓 Desbloquear')}
                </button>
              </div>
            </div>
          ) : null}
          {/* capa escondida: uma faixinha com a seta para mostrar (igual à barra de formatação) */}
          {note && !noteBlocked && note.cover && note.coverHidden && (
            <button type="button" className="np-cover-show" onClick={() => (sfx.play('tick'), store.updateNote(note.id, { coverHidden: false }))} title={tx('Mostrar a capa')} aria-label={tx('Mostrar a capa')}>
              <RtIcon name="chevDown" size={14} />
            </button>
          )}
          {note && !noteBlocked && note.cover && !note.coverHidden && (
            <NoteCover
              onHide={() => (sfx.play('tick'), store.updateNote(note.id, { coverHidden: true }))}
              id={note.cover}
              pos={note.coverPos}
              onChange={pickCover}
              onRemove={() => {
                sfx.play('tick');
                store.updateNote(note.id, { cover: null, coverHidden: false });
              }}
            >
              {note.avatar && (
                <NoteAvatar
                  id={note.avatar}
                  onCover
                  onChange={pickAvatar}
                  onRemove={() => {
                    sfx.play('tick');
                    store.updateNote(note.id, { avatar: null });
                  }}
                />
              )}
            </NoteCover>
          )}
          {note && !noteBlocked && (!note.cover || note.coverHidden) && note.avatar && (
            <NoteAvatar
              id={note.avatar}
              onChange={pickAvatar}
              onRemove={() => {
                sfx.play('tick');
                store.updateNote(note.id, { avatar: null });
              }}
            />
          )}
          {note && noteBlocked ? null : note ? (
            <NeuronEditor
              key={note.id}
              note={note}
              store={store}
              onOpen={(id) => {
                sfx.play('open');
                openNote(id);
              }}
              onDelete={(n) => {
                sfx.play('delete');
                store.deleteNote(n.id);
                setActiveId(null);
                setPhoneView('list');
              }}
            />
          ) : (
            <div className="np-empty">
              <div className="np-empty-ico">✏️</div>
              <p>{tx('Escolha uma nota')}{sideShown ? tx(' na lista') : ''} {tx('ou crie uma nova.')}</p>
              <div className="np-empty-actions">
                <button type="button" className="btn small btn-primary" onClick={newNote}>
                  {tx('＋ Nova nota')}
                </button>
                {!sideShown && !isMobile && (
                  <button type="button" className="btn small" onClick={toggleSide}>
                    {tx('Abrir pastas')}
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {transfer && (
        <Suspense fallback={null}>
          <NotesTransfer
            store={store}
            noteId={transfer.noteId}
            pageId={transfer.pageId || null}
            folderId={selectedFolder && folderIds.has(selectedFolder) ? selectedFolder : note ? folderOf(note) : null}
            startTab={transfer.tab}
            onClose={() => setTransfer(null)}
            onOpenNote={(id) => {
              setTransfer(null);
              openNote(id);
            }}
          />
        </Suspense>
      )}
      {presetEdit && (
        <PresetEditor
          key={presetEdit.id || 'new'}
          preset={presetEdit}
          folders={folders}
          onClose={() => setPresetEdit(null)}
          onDelete={removePreset}
          onSave={(ps) => {
            store.savePreset(ps);
            sfx.play('grow');
            setPresetEdit(null);
            setPresetsOpen(true);
          }}
        />
      )}
      {menu && menu.kind === 'folder' && (
        <ColorPicker
          x={menu.x}
          y={menu.y}
          title={tx('Cor da pasta')}
          value={(folders.find((f) => f.id === menu.id) || {}).color || FOLDER_DEFAULT}
          onPick={(c) => {
            sfx.play('tick');
            store.updateFolder(menu.id, { color: c });
          }}
          onReset={() => {
            sfx.play('tick');
            store.updateFolder(menu.id, { color: null });
            setMenu(null);
          }}
          resetLabel={tx('Cor padrão')}
          onClose={() => setMenu(null)}
          extra={(() => {
            const f = store.folders.find((x) => x.id === menu.id);
            const on = Boolean(f && f.neuronId);
            return (
              <>
              {f && lockActions(f, 'folder', () => setMenu(null))}
              {f &&
                (hiddenKb.folders.has(f.id) ? (
                  <button type="button" className="np-folder-neuron-btn" onClick={() => (setMenu(null), unhide(f.id))} title={whyLabel(f.id)}>
                    {tx('👁 Mostrar de novo')}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="np-folder-neuron-btn"
                    onClick={() => (setMenu(null), setHidden('folder', f.id, true))}
                    title={tx('Some da lista (fica em Ocultas, lá embaixo). Se a pasta virou quadro no Kanban, o quadro some junto.')}
                  >
                    {tx('🙈 Ocultar a pasta')}
                  </button>
                ))}
              <button
                type="button"
                className="np-folder-neuron-btn"
                onClick={() => {
                  setMenu(null);
                  if (f) kanbanFromFolder(f);
                }}
                title={tx('Cria um quadro com as notas da pasta (cada subpasta vira uma coluna)')}
              >
                {tx('▦ Transformar em Kanban')}
              </button>
              <button
                type="button"
                className={`np-folder-neuron-btn ${on ? 'on' : ''}`}
                onClick={() => {
                  if (on) store.folderUnNeuron(menu.id);
                  else store.folderToNeuron(menu.id);
                  sfx.play(on ? 'tick' : 'branch');
                  setMenu(null);
                }}
                title={on ? tx('O neurônio da pasta sai do mapa (as notas continuam)') : tx('A pasta aparece no mapa, ligada às notas de dentro')}
              >
                {on ? tx('Tirar a pasta do mapa') : tx('🧠 Virar neurônio')}
              </button>
              </>
            );
          })()}
        />
      )}
      {kbTarget && <KanbanTarget store={store} note={kbTarget} newHint={kbNewHint(kbTarget)} onPick={onKbTarget} onClose={() => setKbTarget(null)} />}
      {menu && menu.kind === 'note' && (
        <EmojiPicker
          x={menu.x}
          y={menu.y}
          title={tx('Emoji da nota')}
          value={(store.byId.get(menu.id) || {}).emoji}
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
          resetLabel={tx('Sem emoji')}
          onClose={() => setMenu(null)}
          extra={
            store.byId.get(menu.id) ? (
              <>
                {lockActions(store.byId.get(menu.id), 'note', () => setMenu(null))}
                {hiddenKb.notes.has(menu.id) ? (
                  <button type="button" className="np-folder-neuron-btn" onClick={() => (setMenu(null), unhide(menu.id))} title={whyLabel(menu.id)}>
                    {tx('👁 Mostrar de novo')}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="np-folder-neuron-btn"
                    onClick={() => (setMenu(null), setHidden('note', menu.id, true))}
                    title={tx('Some da lista (fica em Ocultas, lá embaixo) e do Kanban')}
                  >
                    {tx('🙈 Ocultar a nota')}
                  </button>
                )}
              </>
            ) : null
          }
        />
      )}
    </aside>
  );
}
