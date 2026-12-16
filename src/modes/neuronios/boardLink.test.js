import { describe, it, expect } from 'vitest';
import { syncLinkedBoards, reconcileAll } from './boardLink.js';

// quadro ligado à pasta "f1", com uma nota normal já como cartão
const base = () => ({
  folders: [{ id: 'f1', name: 'Projeto', parentId: null }],
  notes: [{ id: 'n1', title: 'Nota', folderId: 'f1', pages: { p1: { id: 'p1', title: 'Página' } } }],
  boards: [{ id: 'b1', title: 'Quadro', linkFolderId: 'f1', groups: [{ id: 'g1', name: 'Ideias' }], cards: [{ noteId: 'n1', groupId: 'g1' }] }]
});

describe('quadro ligado a uma pasta', () => {
  it('nota nova na pasta vira cartão', () => {
    const prev = base();
    const next = { ...prev, notes: [...prev.notes, { id: 'n2', title: 'Outra', folderId: 'f1' }] };
    const out = syncLinkedBoards(prev, next);
    expect(out.boards[0].cards.map((c) => c.noteId)).toEqual(['n1', 'n2']);
  });

  it('página que vira neurônio NÃO vira cartão do quadro', () => {
    const prev = base();
    const mirror = { id: 'm1', title: 'Página', folderId: 'f1', pageOf: { noteId: 'n1', pageId: 'p1' }, links: ['n1'] };
    const next = { ...prev, notes: [...prev.notes, mirror] };
    const out = syncLinkedBoards(prev, next);
    expect(out.boards[0].cards.map((c) => c.noteId)).toEqual(['n1']);
  });

  it('cartões antigos de páginas que viraram neurônio saem ao carregar', () => {
    const d = base();
    d.notes.push({ id: 'm1', title: 'Página', folderId: 'f1', pageOf: { noteId: 'n1', pageId: 'p1' } });
    d.boards[0].cards.push({ noteId: 'm1', groupId: 'g1' });
    const out = reconcileAll(d);
    expect(out.boards[0].cards.map((c) => c.noteId)).toEqual(['n1']);
  });
});
