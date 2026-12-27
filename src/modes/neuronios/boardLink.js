import { tx } from '../../i18n/index.jsx';
// =========================================================
// 🔗 QUADRO DO KANBAN ⇄ PASTA DE NOTAS (match total, em tempo real)
// Um quadro ligado a uma pasta de notas tem exatamente as mesmas notas:
//  • nota entrou na pasta (ou numa subpasta)  → vira cartão no quadro
//  • nota saiu da pasta / foi apagada          → sai do quadro
//  • cartão novo no quadro                     → a nota vai para a pasta
//  • cartão tirado do quadro                   → a nota sai da pasta
//  • grupo com o nome de uma subpasta ⇄ a subpasta (mover de um lado
//    move do outro)
// Quadros criados com "Transformar em Kanban" já nascem ligados
// (sourceFolderId). linkFolderId: null desliga.
//
// 🙈 PASTAS DE QUADROS OCULTAS
// Pasta de quadros com hidden: true some do topo do Kanban e de "Todos";
// as notas dos quadros dela (e as pastas de notas ligadas a eles)
// somem do editor de notas.
// =========================================================

const PALETTE = ['#447acb', '#a27763', '#c14c8a', '#4f9768', '#d9730d', '#865db0', '#cb912f', '#d44c47', '#8b8b8b'];
const kid = (p) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const norm = (s) => String(s || '').trim().toLowerCase();

/** Pasta de notas ligada ao quadro (ou null) */
export const boardLinkId = (b) => {
  if (!b) return null;
  if (b.linkFolderId === null) return null;
  return b.linkFolderId || b.sourceFolderId || null;
};

const folderIndex = (folders) => {
  const byId = new Map((folders || []).map((f) => [f.id, f]));
  return byId;
};

// subpasta direta da pasta ligada que contém a pasta fid (null = a própria raiz)
const topOf = (fid, rootId, byId) => {
  let cur = fid;
  let guard = 0;
  while (cur && guard++ < 64) {
    const f = byId.get(cur);
    if (!f) return undefined;
    if ((f.parentId || null) === rootId) return f.id;
    cur = f.parentId || null;
  }
  return undefined;
};

// a nota está dentro da pasta (em qualquer nível)? devolve { top } ou null
const placeOf = (note, rootId, byId) => {
  if (!note || !note.folderId) return null;
  if (note.folderId === rootId) return { top: null };
  const t = topOf(note.folderId, rootId, byId);
  return t === undefined ? null : { top: t };
};

const notesInside = (notes, rootId, byId) => {
  const m = new Map();
  (notes || []).forEach((n) => {
    if (n.hubOf === rootId) return; // o neurônio da própria pasta não vira cartão
    if (n.pageOf) return; // página que "virou neurônio": é parte da nota dona, não vira cartão
    const p = placeOf(n, rootId, byId);
    if (p) m.set(n.id, p);
  });
  return m;
};

const subfoldersOf = (rootId, folders) => (folders || []).filter((f) => (f.parentId || null) === rootId);

// grupo com o nome da subpasta (ou o primeiro grupo "solto")
const groupFor = (board, top, byId, subs) => {
  const groups = board.groups || [];
  if (top) {
    const f = byId.get(top);
    const g = f && groups.find((x) => norm(x.name) === norm(f.name));
    if (g) return g.id;
  }
  const subNames = new Set(subs.map((s) => norm(s.name)));
  const loose = groups.find((g) => !subNames.has(norm(g.name)));
  return (loose || groups[0] || {}).id || null;
};

const subForGroup = (board, groupId, subs) => {
  const g = (board.groups || []).find((x) => x.id === groupId);
  if (!g) return null;
  const s = subs.find((x) => norm(x.name) === norm(g.name));
  return s ? s.id : null;
};

const ensureGroups = (board) => (board.groups && board.groups.length ? board : { ...board, groups: [{ id: kid('kg'), name: tx('Ideias'), color: PALETTE[0] }] });

/** Primeira ligação (ou ao abrir): junta os dois lados, sem perder nada. */
function reconcile(board, data, byId) {
  const rootId = boardLinkId(board);
  if (!rootId || !byId.has(rootId)) return { board, moves: new Map() };
  const notesById = new Map(data.notes.map((n) => [n.id, n]));
  const subs = subfoldersOf(rootId, data.folders);
  const inside = notesInside(data.notes, rootId, byId);
  let b = ensureGroups(board);
  // (cartões de páginas que viraram neurônio saem: elas moram dentro da nota dona)
  const cards = (b.cards || []).filter((c) => notesById.has(c.noteId) && !notesById.get(c.noteId).pageOf);
  const onBoard = new Set(cards.map((c) => c.noteId));
  const moves = new Map();
  inside.forEach((p, id) => {
    if (!onBoard.has(id)) cards.push({ noteId: id, groupId: groupFor(b, p.top, byId, subs) });
  });
  cards.forEach((c) => {
    if (!inside.has(c.noteId)) moves.set(c.noteId, subForGroup(b, c.groupId, subs) || rootId);
  });
  const changed = cards.length !== (board.cards || []).length || cards.some((c, i) => c !== (board.cards || [])[i]) || b !== board;
  return { board: changed ? { ...b, cards } : board, moves };
}

const applyMoves = (data, moves) => {
  if (!moves.size) return data;
  return { ...data, notes: data.notes.map((n) => (moves.has(n.id) && n.folderId !== moves.get(n.id) ? { ...n, folderId: moves.get(n.id) } : n)) };
};

/** Liga todos os quadros ligados (usado ao carregar os dados). */
export function reconcileAll(data) {
  if (!data || !Array.isArray(data.boards) || !data.boards.some((b) => boardLinkId(b))) return data;
  const byId = folderIndex(data.folders);
  let out = data;
  let boardsChanged = false;
  const moves = new Map();
  const boards = data.boards.map((b) => {
    if (!boardLinkId(b)) return b;
    const r = reconcile(b, out, byId);
    r.moves.forEach((v, k) => moves.set(k, v));
    if (r.board !== b) boardsChanged = true;
    return r.board;
  });
  if (boardsChanged) out = { ...out, boards };
  out = applyMoves(out, moves);
  if (moves.size) {
    // as notas que entraram na pasta também entram nos outros quadros ligados a ela
    const again = out.boards.map((b) => (boardLinkId(b) ? reconcile(b, out, byId).board : b));
    if (again.some((b, i) => b !== out.boards[i])) out = { ...out, boards: again };
  }
  return out;
}

// um passo de sincronização: compara antes (prev) e depois (next)
function syncPass(prev, next) {
  const boards = next.boards || [];
  if (!boards.some((b) => boardLinkId(b))) return next;
  const byIdN = folderIndex(next.folders);
  const byIdP = prev.folders === next.folders ? byIdN : folderIndex(prev.folders);
  const prevBoards = new Map((prev.boards || []).map((b) => [b.id, b]));
  const notesN = new Map(next.notes.map((n) => [n.id, n]));
  const moves = new Map();
  let boardsChanged = false;

  const outBoards = boards.map((b) => {
    const rootId = boardLinkId(b);
    if (!rootId || !byIdN.has(rootId)) return b;
    const pb = prevBoards.get(b.id);
    // ligação nova (ou quadro novo): junta tudo
    if (!pb || boardLinkId(pb) !== rootId) {
      const r = reconcile(b, next, byIdN);
      r.moves.forEach((v, k) => moves.set(k, v));
      if (r.board !== b) boardsChanged = true;
      return r.board;
    }
    if (pb === b && prev.notes === next.notes && prev.folders === next.folders) return b;

    const subs = subfoldersOf(rootId, next.folders);
    const inP = notesInside(prev.notes, rootId, byIdP);
    const inN = notesInside(next.notes, rootId, byIdN);
    const cardsP = new Map((pb.cards || []).map((c) => [c.noteId, c]));
    let board = ensureGroups(b);
    let cards = [...(board.cards || [])];
    const cardsN = new Map(cards.map((c) => [c.noteId, c]));
    let touched = board !== b;

    // nota entrou na pasta → cartão
    inN.forEach((p, id) => {
      if (!inP.has(id) && !cardsN.has(id)) {
        const c = { noteId: id, groupId: groupFor(board, p.top, byIdN, subs) };
        cards.push(c);
        cardsN.set(id, c);
        touched = true;
      }
    });
    // nota saiu da pasta (ou foi apagada) → sai do quadro
    inP.forEach((_, id) => {
      if (!inN.has(id) && cardsN.has(id) && cardsP.has(id)) {
        cards = cards.filter((c) => c.noteId !== id);
        cardsN.delete(id);
        touched = true;
      }
    });
    // cartão de nota que não existe mais (ou de página que virou neurônio)
    if (cards.some((c) => !notesN.has(c.noteId) || notesN.get(c.noteId).pageOf)) {
      cards = cards.filter((c) => notesN.has(c.noteId) && !notesN.get(c.noteId).pageOf);
      touched = true;
    }
    cardsN.forEach((_, id) => {
      if (!notesN.has(id) || notesN.get(id).pageOf) cardsN.delete(id);
    });
    // cartão novo → nota vai para a pasta
    cardsN.forEach((c, id) => {
      if (!cardsP.has(id) && !inN.has(id) && notesN.has(id)) moves.set(id, subForGroup(board, c.groupId, subs) || rootId);
    });
    // cartão tirado do quadro → nota sai da pasta
    cardsP.forEach((_, id) => {
      if (!cardsN.has(id) && inN.has(id) && inP.has(id)) {
        const root = byIdN.get(rootId);
        moves.set(id, (root && root.parentId) || null);
      }
    });
    // grupo ⇄ subpasta
    cards = cards.map((c) => {
      const pc = cardsP.get(c.noteId);
      const pn = inN.get(c.noteId);
      const pp = inP.get(c.noteId);
      if (!pc || !pn || !pp || moves.has(c.noteId)) return c;
      const groupMoved = pc.groupId !== c.groupId;
      const folderMoved = pp.top !== pn.top;
      if (groupMoved && !folderMoved) {
        const target = subForGroup(board, c.groupId, subs);
        const note = notesN.get(c.noteId);
        if (target && target !== pn.top) moves.set(c.noteId, target);
        else if (!target && pn.top && subForGroup(board, pc.groupId, subs) === pn.top && note) moves.set(c.noteId, rootId);
        return c;
      }
      if (folderMoved && !groupMoved) {
        const g = groupFor(board, pn.top, byIdN, subs);
        const curSub = subForGroup(board, c.groupId, subs);
        if (g && g !== c.groupId && (pn.top ? true : Boolean(curSub))) {
          touched = true;
          return { ...c, groupId: g };
        }
      }
      return c;
    });
    if (!touched) return b;
    boardsChanged = true;
    return { ...board, cards };
  });

  let out = boardsChanged ? { ...next, boards: outBoards } : next;
  out = applyMoves(out, moves);
  return out;
}

/** Chamado a cada mudança dos dados (store.setData). */
export function syncLinkedBoards(prev, next) {
  if (!prev || !next || prev === next) return next;
  if (prev.notes === next.notes && prev.boards === next.boards && prev.folders === next.folders) return next;
  let p = prev;
  let n = next;
  for (let i = 0; i < 3; i += 1) {
    const r = syncPass(p, n);
    if (r === n) break;
    p = n;
    n = r;
  }
  return n;
}

/** O que fica escondido do editor de notas por causa das pastas de quadros ocultas. */
export function hiddenFromNotes(data) {
  const hiddenFolders = new Set((data.boardFolders || []).filter((f) => f.hidden).map((f) => f.id));
  const empty = { notes: new Set(), folders: new Set() };
  if (!hiddenFolders.size) return empty;
  const boards = data.boards || [];
  const hiddenBoards = boards.filter((b) => b.folderId && hiddenFolders.has(b.folderId));
  if (!hiddenBoards.length) return empty;
  const visibleBoards = boards.filter((b) => !(b.folderId && hiddenFolders.has(b.folderId)));
  const visibleNotes = new Set(visibleBoards.flatMap((b) => (b.cards || []).map((c) => c.noteId)));
  const visibleLinks = new Set(visibleBoards.map(boardLinkId).filter(Boolean));
  const notes = new Set();
  const folders = new Set();
  const all = data.folders || [];
  const addTree = (id) => {
    if (folders.has(id)) return;
    folders.add(id);
    all.filter((f) => f.parentId === id).forEach((f) => addTree(f.id));
  };
  hiddenBoards.forEach((b) => {
    (b.cards || []).forEach((c) => {
      if (!visibleNotes.has(c.noteId)) notes.add(c.noteId);
    });
    const link = boardLinkId(b);
    if (link && !visibleLinks.has(link)) addTree(link);
  });
  (data.notes || []).forEach((n) => {
    if (n.folderId && folders.has(n.folderId) && !visibleNotes.has(n.id)) notes.add(n.id);
  });
  return { notes, folders };
}

/**
 * 🙈 TUDO o que fica oculto no editor de notas, por um dos dois caminhos
 * (é a mesma coisa dos dois lados):
 *  • pasta de quadros oculta no Kanban → as notas dos quadros dela (e as pastas ligadas)
 *  • pasta ou nota ocultada no próprio editor de notas (hidden: true) → ela e o que tem dentro
 * why: id → { kind: 'kb', boardFolder } | { kind: 'own', id } (quem ocultou, para "Mostrar de novo")
 */
export function hiddenInNotes(data) {
  const kb = hiddenFromNotes(data);
  const notes = new Set(kb.notes);
  const folders = new Set(kb.folders);
  const why = new Map();
  // de qual pasta de quadros veio cada item escondido pelo Kanban
  const hiddenBf = new Map((data.boardFolders || []).filter((f) => f.hidden).map((f) => [f.id, f]));
  (data.boards || []).forEach((b) => {
    const bf = b.folderId && hiddenBf.get(b.folderId);
    if (!bf) return;
    (b.cards || []).forEach((c) => kb.notes.has(c.noteId) && !why.has(c.noteId) && why.set(c.noteId, { kind: 'kb', boardFolder: bf }));
    const link = boardLinkId(b);
    if (link && kb.folders.has(link) && !why.has(link)) why.set(link, { kind: 'kb', boardFolder: bf });
  });
  // ocultadas no editor de notas (com tudo o que estiver dentro)
  const all = data.folders || [];
  const addTree = (id, src) => {
    if (folders.has(id) && why.has(id)) return;
    folders.add(id);
    if (!why.has(id)) why.set(id, src);
    all.filter((f) => f.parentId === id).forEach((f) => addTree(f.id, src));
  };
  all.filter((f) => f.hidden).forEach((f) => addTree(f.id, { kind: 'own', id: f.id }));
  (data.notes || []).forEach((n) => {
    if (n.hidden) {
      notes.add(n.id);
      if (!why.has(n.id)) why.set(n.id, { kind: 'own', id: n.id });
    } else if (n.folderId && folders.has(n.folderId) && !notes.has(n.id)) {
      notes.add(n.id);
      if (!why.has(n.id)) why.set(n.id, why.get(n.folderId) || { kind: 'own', id: n.folderId });
    }
  });
  return { notes, folders, why };
}

/** Quadro oculto? (pasta de quadros oculta OU pasta de notas ligada a ele ocultada nas notas) */
export function boardIsHidden(board, data) {
  const bf = (data.boardFolders || []).find((f) => f.id === board.folderId);
  if (bf && bf.hidden) return true;
  const link = boardLinkId(board);
  if (!link) return false;
  const byId = new Map((data.folders || []).map((f) => [f.id, f]));
  let cur = link;
  let guard = 0;
  while (cur && guard++ < 64) {
    const f = byId.get(cur);
    if (!f) return false;
    if (f.hidden) return true;
    cur = f.parentId || null;
  }
  return false;
}
