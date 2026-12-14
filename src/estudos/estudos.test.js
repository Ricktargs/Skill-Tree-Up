import { describe, expect, it } from 'vitest';
import { DAY, paceOf, quoteOfDay, setProgress } from './estudos.js';

const T0 = Date.UTC(2026, 11, 1, 15);

describe('biblioteca', () => {
  it('progresso não passa do total e registra o avanço', () => {
    const b = { id: 'b', total: 300, done: 0 };
    const { book, finishedNow } = setProgress(b, 120, T0);
    expect(book.done).toBe(120);
    expect(book.log).toEqual([{ at: T0, done: 120, add: 120 }]);
    expect(finishedNow).toBe(false);
    const end = setProgress(book, 999, T0 + DAY);
    expect(end.book.done).toBe(300);
    expect(end.finishedNow).toBe(true);
    expect(setProgress(end.book, 300).book).toBe(end.book); // sem mudança
  });
  it('ritmo: páginas por dia e quando termina', () => {
    let b = { id: 'b', total: 300, done: 0 };
    b = setProgress(b, 30, T0).book;
    b = setProgress(b, 60, T0 + 2 * DAY).book;
    const p = paceOf(b, T0 + 3 * DAY);
    expect(p.perDay).toBe(20); // 60 páginas em 3 dias
    expect(p.daysLeft).toBe(12); // faltam 240
    expect(paceOf({ total: 10, done: 0, log: [] })).toBe(null);
  });
});

describe('citações', () => {
  it('citação do dia é a mesma o dia todo', () => {
    const qs = [{ id: 1 }, { id: 2 }, { id: 3 }];
    expect(quoteOfDay(qs, T0)).toBe(quoteOfDay(qs, T0 + 3600000));
    expect(quoteOfDay([], T0)).toBe(null);
  });
});

describe('gêneros pela internet', async () => {
  const { genresFromSubjects } = await import('./bookSearch.js');
  it('assuntos da Open Library viram gêneros', () => {
    expect(genresFromSubjects(['Popular education', 'Education, Philosophy', 'Critical pedagogy', 'Philosophy'])).toEqual(['Educação', 'Filosofia']);
    expect(genresFromSubjects(['Fantasy fiction', 'Dragons', 'Middle Earth (Imaginary place)'])).toEqual(['Fantasia']);
    expect(genresFromSubjects([])).toEqual([]);
  });
});

describe('subtarefa e hábito com livro', async () => {
  const { bookTaskProgress } = await import('./estudos.js');
  const { triggerMatches } = await import('../modes/organizador/habits.js');
  it('páginas contam a partir de quando ligou; terminar exige o livro todo', () => {
    const books = [{ id: 'b', total: 100, done: 50 }];
    expect(bookTaskProgress({ bookId: 'b', mode: 'pages', count: 30, base: 30 }, books)).toMatchObject({ done: false, label: '20/30 pág.' });
    expect(bookTaskProgress({ bookId: 'b', mode: 'pages', count: 20, base: 30 }, books).done).toBe(true);
    expect(bookTaskProgress({ bookId: 'b', mode: 'finish' }, books)).toMatchObject({ done: false, label: 'terminar · 50%' });
    expect(bookTaskProgress({ bookId: 'x', mode: 'finish' }, books).done).toBe(false);
  });
  it('hábito: livro específico ou todos, ao ler ou ao terminar', () => {
    const h = { triggers: ['book'], onlyBooks: ['b'], bookOn: 'read' };
    expect(triggerMatches(h, 'book', { bookId: 'b', event: 'read' })).toBe(true);
    expect(triggerMatches(h, 'book', { bookId: 'c', event: 'read' })).toBe(false);
    expect(triggerMatches(h, 'book', { bookId: 'b', event: 'finish' })).toBe(false);
    expect(triggerMatches({ triggers: ['book'], bookOn: 'finish' }, 'book', { bookId: 'z', event: 'finish' })).toBe(true);
  });
});
