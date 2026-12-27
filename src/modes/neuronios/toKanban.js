// =========================================================
// TRANSFORMAR EM KANBAN (pasta de notas ou nota → quadro)
// Pasta: cada subpasta vira um grupo (coluna) com as notas dela;
//        as notas soltas na pasta ficam num primeiro grupo.
// Nota:  os títulos viram grupos e os itens das listas viram cartões
//        (cada item vira uma nota, guardada numa pasta "‹nota› (Kanban)");
//        checklist: marcados em "Concluídos", o resto em "A fazer";
//        ligações [[ ]] viram cartões das notas que já existem.
// A pasta/nota original não muda.
// =========================================================
import { escapeHtml, plainText } from './store.js';
import { setKanbanOpen } from '../../shared/kanbanPanel.js';
import { setNotesPanelOpen } from '../../shared/notesPanel.js';
import { tx } from '../../i18n/index.jsx';

const PALETTE = ['#447acb', '#a27763', '#c14c8a', '#4f9768', '#d9730d', '#865db0', '#cb912f', '#d44c47', '#8b8b8b'];
const kid = (p) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const group = (name, i) => ({ id: kid('kg'), name: String(tx(name || 'Grupo')).slice(0, 60), color: PALETTE[i % PALETTE.length] });
const NO_ORDER = 1e12;
const ord = (a, b) =>
  (typeof a.pos === 'number' ? a.pos : typeof a.order === 'number' ? a.order : NO_ORDER) - (typeof b.pos === 'number' ? b.pos : typeof b.order === 'number' ? b.order : NO_ORDER) ||
  (a.title || a.name || '').localeCompare(b.title || b.name || '', 'pt-BR');

function show(store, board) {
  store.setBoards((bs) => [board, ...bs]); // o novo aparece primeiro
  // o ✏️ sai da frente para o quadro aparecer
  reveal(board);
}

/** Pasta de notas → quadro. Devolve o quadro criado. */
export function folderToKanban(store, folderId) {
  const { folders, notes } = store;
  const folder = folders.find((f) => f.id === folderId);
  if (!folder) return null;
  const childFolders = (pid) => folders.filter((f) => (f.parentId || null) === pid).sort(ord);
  const notesIn = (fid) => notes.filter((n) => n.folderId === fid).sort(ord);
  const deep = (fid) => [...notesIn(fid), ...childFolders(fid).flatMap((f) => deep(f.id))];
  const subs = childFolders(folderId);
  const groups = [];
  const cards = [];
  if (subs.length) {
    const loose = notesIn(folderId);
    if (loose.length) {
      const g = group(folder.name, 0);
      groups.push(g);
      loose.forEach((n) => cards.push({ noteId: n.id, groupId: g.id }));
    }
    subs.forEach((sf) => {
      const g = { ...group(sf.name, groups.length), color: sf.color || PALETTE[groups.length % PALETTE.length] };
      groups.push(g);
      deep(sf.id).forEach((n) => cards.push({ noteId: n.id, groupId: g.id }));
    });
  } else {
    ['Ideias', 'Esboços', 'Em andamento', 'Concluídos'].forEach((nm, i) => groups.push(group(nm, i)));
    notesIn(folderId).forEach((n) => cards.push({ noteId: n.id, groupId: groups[0].id }));
  }
  const board = { id: kid('kb'), title: folder.name || tx('Quadro'), layout: 'board', groups, cards, sourceFolderId: folderId };
  show(store, board);
  return board;
}

/** Quanto a nota tem de estrutura (para explicar antes de transformar) */
export function describeNote(note, store) {
  const doc = new DOMParser().parseFromString(`<div id="r">${note.content || ''}</div>`, 'text/html');
  const root = doc.getElementById('r');
  return {
    headings: root.querySelectorAll(':scope > h1, :scope > h2, :scope > h3').length,
    items: root.querySelectorAll(':scope > ul > li, :scope > ol > li').length,
    links: new Set([...root.querySelectorAll('a.wikilink[data-id]')].map((a) => a.dataset.id).filter((id) => id !== note.id && (!store || store.byId.has(id)))).size
  };
}

/** Coloca a nota num quadro que já existe (1º grupo) e mostra o quadro. */
export function addNoteToBoard(store, boardId, noteId) {
  const board = (store.boards || []).find((b) => b.id === boardId);
  if (!board) return null;
  if (!(board.cards || []).some((c) => c.noteId === noteId)) {
    store.setBoards((bs) =>
      bs.map((b) => {
        if (b.id !== boardId) return b;
        const groups = b.groups && b.groups.length ? b.groups : [group('Ideias', 0)];
        return { ...b, groups, cards: [...(b.cards || []), { noteId, groupId: groups[0].id }] };
      })
    );
  }
  reveal(board);
  return board;
}

function reveal(board) {
  try {
    localStorage.setItem('kb-folder', board.folderId || 'all');
  } catch {
    /* só não lembra */
  }
  setNotesPanelOpen(false);
  setKanbanOpen(true);
  window.dispatchEvent(new CustomEvent('kb-focus-board', { detail: { id: board.id, folderId: board.folderId || null } }));
}

/** Nota → quadro. Devolve o quadro criado. opts.folderId: pasta do Kanban. */
export function noteToKanban(store, noteId, opts = {}) {
  const note = store.byId.get(noteId);
  if (!note) return null;
  const doc = new DOMParser().parseFromString(`<div id="r">${note.content || ''}</div>`, 'text/html');
  const root = doc.getElementById('r');
  const groups = [];
  const cards = [];
  const used = new Set();
  let itemsFolder = null;
  const folderForItems = () => {
    if (!itemsFolder) itemsFolder = store.addFolder(`${note.title || 'Nota'} (Kanban)`, note.folderId || null).id;
    return itemsFolder;
  };
  const hasHeadings = root.querySelector(':scope > h1, :scope > h2, :scope > h3');
  let current = null;
  const ensureGroup = (name) => {
    if (!current) {
      current = group(name, groups.length);
      groups.push(current);
    }
    return current;
  };
  const addCard = (noteIdToAdd, g) => {
    if (used.has(noteIdToAdd)) return;
    used.add(noteIdToAdd);
    cards.push({ noteId: noteIdToAdd, groupId: g.id });
  };
  // checklist sem títulos: "A fazer" e "Concluídos"
  let todo = null;
  let done = null;
  const itemToNote = (li) => {
    const sub = [...li.children].filter((c) => c.tagName === 'UL' || c.tagName === 'OL');
    sub.forEach((s) => s.remove());
    const text = plainText(li.innerHTML).trim();
    if (!text && !sub.length) return null;
    const title = text.split('\n')[0].slice(0, 120) || 'Item';
    const content = sub.length ? sub.map((s) => s.outerHTML).join('') : text.length > 120 ? `<p>${escapeHtml(text)}</p>` : '';
    return store.addNote({ isNeuron: false, title, content, folderId: folderForItems() });
  };
  [...root.children].forEach((el) => {
    const tag = el.tagName;
    if (/^H[1-3]$/.test(tag)) {
      current = group(el.textContent.trim() || 'Grupo', groups.length);
      groups.push(current);
      return;
    }
    if (tag === 'UL' || tag === 'OL') {
      const checklist = el.classList.contains('checklist');
      [...el.children].forEach((li) => {
        if (li.tagName !== 'LI') return;
        let g;
        if (checklist && !hasHeadings) {
          if (li.getAttribute('data-checked') === 'true') {
            if (!done) groups.push((done = group('Concluídos', 3)));
            g = done;
          } else {
            if (!todo) groups.unshift((todo = group('A fazer', 0)));
            g = todo;
          }
        } else g = ensureGroup('Itens');
        // item que é só uma ligação [[ ]]: usa a nota que já existe
        const links = [...li.querySelectorAll('a.wikilink[data-id]')].filter((a) => store.byId.has(a.dataset.id));
        if (links.length === 1 && plainText(li.innerHTML).trim() === links[0].textContent.trim()) addCard(links[0].dataset.id, g);
        else {
          const n = itemToNote(li);
          if (n) addCard(n.id, g);
        }
      });
      return;
    }
    // ligações [[ ]] no texto: cartões das notas que já existem
    el.querySelectorAll('a.wikilink[data-id]').forEach((a) => {
      if (store.byId.has(a.dataset.id) && a.dataset.id !== note.id) addCard(a.dataset.id, ensureGroup('Ligações'));
    });
  });
  if (!cards.length) {
    // nota sem listas nem ligações: quadro padrão com ela mesma no primeiro grupo
    groups.length = 0;
    ['Ideias', 'Esboços', 'Em andamento', 'Concluídos'].forEach((nm, i) => groups.push(group(nm, i)));
    cards.push({ noteId: note.id, groupId: groups[0].id });
  }
  // grupos vazios (título sem itens) continuam: viram colunas para preencher
  const board = { id: kid('kb'), title: note.title || tx('Quadro'), layout: 'board', groups, cards, sourceNoteId: note.id, folderId: opts.folderId || null };
  show(store, board);
  return board;
}
