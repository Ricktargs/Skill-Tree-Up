import { expect, it } from 'vitest';
import { parseBulk } from './Flashcards.js';
import { eventsOn } from '../modes/organizador/store.js';

it('importar cartas: o sinal com espaços em volta vem primeiro', () => {
  expect(parseBulk('std::vector | lista')).toEqual([{ front: 'std::vector', back: 'lista' }]);
  expect(parseBulk('a :: b | c')).toEqual([{ front: 'a', back: 'b | c' }]);
  expect(parseBulk('a|b\nmais\nc::d')).toEqual([{ front: 'a', back: 'b\nmais' }, { front: 'c', back: 'd' }]);
  expect(parseBulk('p1\np2 |\nr1\nr2\n---\nx | y')).toEqual([{ front: 'p1\np2', back: 'r1\nr2' }, { front: 'x', back: 'y' }]);
});
it('evento de 29 de fevereiro aparece todo ano', () => {
  const data = { events: [{ id: 'e', date: '2024-02-29', repeat: 'yearly' }] };
  expect(eventsOn(data, '2026-02-28')).toHaveLength(1);
  expect(eventsOn(data, '2028-02-28')).toHaveLength(0);
  expect(eventsOn(data, '2028-02-29')).toHaveLength(1);
});
