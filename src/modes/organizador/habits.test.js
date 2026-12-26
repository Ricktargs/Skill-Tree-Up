import { describe, expect, it } from 'vitest';
import { awayDays, habitsMissedDays, offKind, dropFolder, folderOf, inFolder, payPairs, rateOf, saveFolder, streakOf, triggerMatches } from './habits.js';

const all = [0, 1, 2, 3, 4, 5, 6];

describe('hábitos: o que completa sozinho', () => {
  it('sem escolher nada, qualquer tarefa ou deck vale', () => {
    const h = { triggers: ['task', 'flashcards'] };
    expect(triggerMatches(h, 'task', { taskId: 't1', listId: 'l1' })).toBe(true);
    expect(triggerMatches(h, 'flashcards', { deckIds: ['d1'] })).toBe(true);
    expect(triggerMatches(h, 'pomodoro')).toBe(false);
  });
  it('só a tarefa, a lista ou o deck escolhido', () => {
    const h = { triggers: ['task', 'flashcards'], onlyTasks: ['t1'], onlyLists: ['l2'], onlyDecks: ['d1'] };
    expect(triggerMatches(h, 'task', { taskId: 't1', listId: 'l1' })).toBe(true);
    expect(triggerMatches(h, 'task', { taskId: 't9', listId: 'l2' })).toBe(true);
    expect(triggerMatches(h, 'task', { taskId: 't9', listId: 'l1' })).toBe(false);
    expect(triggerMatches(h, 'flashcards', { deckIds: ['d2', 'd1'] })).toBe(true);
    expect(triggerMatches(h, 'flashcards', { deckIds: ['d2'] })).toBe(false);
  });
});

describe('hábitos: folga', () => {
  const log = { '2026-12-07': true, '2026-12-08': true, '2026-12-10': true };
  it('segura a sequência sem contar como feito', () => {
    expect(streakOf({ mode: 'days', days: all, log }, '2026-12-10').n).toBe(1);
    expect(streakOf({ mode: 'days', days: all, log, off: { '2026-12-09': true } }, '2026-12-10').n).toBe(3);
  });
  it('marcado na folga conta normalmente', () => {
    expect(streakOf({ mode: 'days', days: all, log: { ...log, '2026-12-09': true }, off: { '2026-12-09': true } }, '2026-12-10').n).toBe(4);
  });
  it('não conta como feito na porcentagem (nem cobra)', () => {
    const h = { mode: 'days', days: all, created: '2026-12-07', log: { '2026-12-07': true } };
    expect(rateOf({ ...h, off: { '2026-12-08': true, '2026-12-09': true } }, '2026-12-10')).toBe(100);
    expect(rateOf({ ...h, off: { '2026-12-08': true } }, '2026-12-10')).toBe(50);
    expect(rateOf({ ...h, log: {}, off: { '2026-12-07': true, '2026-12-08': true, '2026-12-09': true } }, '2026-12-10')).toBe(0);
  });
  it('X por semana: a folga segura a semana, sem somar', () => {
    const days = (m, from, n) => Array.from({ length: n }, (_, i) => `2026-${m}-${String(from + i).padStart(2, '0')}`);
    // semana de 23/11 cheia (7×); semana de 30/11 com 6 feitos
    const log = Object.fromEntries([...days('11', 23, 7), ...days('12', 1, 6)].map((d) => [d, true]));
    const h = { mode: 'times', times: 7, created: '2026-11-23', log };
    expect(streakOf(h, '2026-12-08').n).toBe(0);
    expect(streakOf({ ...h, off: { '2026-11-30': true } }, '2026-12-08').n).toBe(1);
  });
});

describe('hábitos: 💎 de 2 em 2', () => {
  const T = '2026-12-10';
  const mk = (id, gems, done = true) => ({ id, gems, log: done ? { [T]: true } : {} });
  it('um só não paga; o par soma os dois', () => {
    expect(payPairs([mk('a', 3), mk('b', 5, false)], T).gems).toBe(0);
    expect(payPairs([mk('a', 3), mk('b', 5)], T)).toEqual({ gems: 8, pairs: 1, paid: ['a', 'b'] });
  });
  it('sem escolher, dois hábitos rendem 1 💎 (como antes)', () => {
    expect(payPairs([mk('a'), mk('b')], T).gems).toBe(1);
    expect(payPairs([mk('a', 0), mk('b', 0)], T)).toEqual({ gems: 0, pairs: 1, paid: ['a', 'b'] });
  });
  it('quem já pagou não paga de novo, e o terceiro espera o quarto', () => {
    const l = [mk('a', 3), mk('b', 5), mk('c', 10), mk('d', 2)];
    expect(payPairs(l.slice(0, 3), T, ['a', 'b']).gems).toBe(0);
    expect(payPairs(l, T, ['a', 'b']).gems).toBe(12);
  });
  it('o que já estava esperando forma par primeiro', () => {
    expect(payPairs([mk('novo1', 1), mk('novo2', 1), mk('velho', 9)], T, [], ['velho']).paid).toEqual(['velho', 'novo1']);
  });
});

describe('hábitos: pastas', () => {
  const data = { habitFolders: [], habits: [{ id: 'a' }, { id: 'a1', parentId: 'a' }, { id: 'b' }, { id: 'c' }] };
  const ids = (l) => l.map((h) => h.id);
  it('a pasta filtra os hábitos e leva os sub-hábitos junto', () => {
    const d = saveFolder(data, { id: 'f', name: ' Manhã ', emoji: '', picks: ['a', 'c'] });
    expect(folderOf(d.habitFolders, 'f').name).toBe('Manhã');
    expect(ids(inFolder(d.habits, folderOf(d.habitFolders, 'f')))).toEqual(['a', 'a1', 'c']);
    const e = saveFolder(d, { id: 'f', name: 'Noite', emoji: '', picks: ['b'] });
    expect([e.habitFolders.length, ids(inFolder(e.habits, e.habitFolders[0]))]).toEqual([1, ['b']]);
  });
  it('apagar a pasta não apaga hábitos, e sem pasta mostra todos', () => {
    const d = dropFolder(saveFolder(data, { id: 'f', name: 'X', emoji: '', picks: ['a'] }), 'f');
    expect([d.habitFolders, d.habits.length, folderOf(d.habitFolders, 'f')]).toEqual([[], 4, null]);
    expect(inFolder(d.habits, null)).toBe(d.habits);
  });
});

describe('hábitos: férias e justificativa', () => {
  const h = { id: 'a', mode: 'days', days: all, created: '2026-12-01', log: { '2026-12-05': true }, off: { '2026-12-06': 'fe', '2026-12-07': 'fisica', '2026-12-08': true } };
  it('seguram a sequência e saem da porcentagem', () => {
    expect(streakOf(h, '2026-12-09').n).toBe(1);
    expect(rateOf({ ...h, created: '2026-12-05' }, '2026-12-09')).toBe(100);
    expect(['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08'].map((dk) => offKind(h, dk))).toEqual([null, 'fe', 'j', 'f']);
    expect(awayDays([h], 'j')).toEqual([['2026-12-07', 'fisica']]);
  });
  it('lista só os dias sem fazer e sem proteção', () => {
    expect(habitsMissedDays([h], '2026-12-09').map((x) => x.dk)).toEqual(['2026-12-09', '2026-12-04', '2026-12-03', '2026-12-02', '2026-12-01']);
  });
});
