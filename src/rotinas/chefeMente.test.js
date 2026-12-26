import { describe, it, expect } from 'vitest';
import { absentText, askText, closingText, dur, endAskText, hintFor, idleText, missedText, nagText, names, nextUp } from './chefeMente.js';

const P = (id, label, time = '') => ({ id, label, time });
const base = { name: 'Trabalho', start: '08:00', end: '12:00', nowMin: 600, leftMin: 120, elapsedMin: 120, workedMin: 115, pausedMin: 0, total: 3, done: 1, pending: [P('a', 'E-mails'), P('b', 'Relatório')], lateMin: 0, avgLate: 0, streak: 0, stuck: null, debtMin: 0, bankMin: 0, next: { in: 1, when: 'amanhã', start: '08:00' } };

describe('Chefe Cérebro', () => {
  it('junta nomes e tempos', () => {
    expect([names(['A']), names(['A', 'B']), names(['A', 'B', 'C', 'D']), names(['A', 'B', 'C'], 3, 'ou')]).toEqual(['A', 'A e B', 'A, B e mais 2', 'A, B ou C']);
    expect([dur(5), dur(60), dur(95)]).toEqual(['5min', '1h', '1h35']);
  });
  it('a próxima é a do horário que já chegou; depois as sem horário', () => {
    expect(nextUp({ nowMin: 600, pending: [P('a', 'A'), P('b', 'B', '09:30'), P('c', 'C', '11:00')] }).id).toBe('b');
    expect(nextUp({ nowMin: 500, pending: [P('c', 'C', '11:00'), P('a', 'A')] }).id).toBe('a');
    expect(nextUp({ nowMin: 500, pending: [] })).toBe(null);
  });
  it('cada cobrança diz uma coisa diferente', () => {
    const f = { ...base, lateMin: 7, avgLate: 20 };
    const all = [1, 2, 3].map((n) => nagText(f, n));
    expect(new Set(all).size).toBe(3);
    expect(all[0]).toContain('7min de atraso');
    expect(all[0]).toContain('E-mails');
    expect(nagText({ ...f, lateMin: 30 }, 1)).not.toContain('abaixo disso');
  });
  it('fica quieto quando não tem o que dizer', () => {
    expect(hintFor(base)).toBe(null);
    expect(hintFor({ ...base, total: 0, done: 0, pending: [] })).toBe(null);
    expect(askText({ ...base, pending: [] })).toBe(null);
  });
  it('dá a dica certa na hora certa, uma vez por dia', () => {
    const timed = { ...base, pending: [P('b', 'Relatório', '09:55')] };
    expect(hintFor(timed)).toMatchObject({ key: 'item:b', text: '09:55: hora de Relatório.' });
    expect(hintFor(timed, ['item:b'])).toBe(null);
    expect(hintFor({ ...base, leftMin: 25, elapsedMin: 215 }).key).toBe('last');
    expect(hintFor({ ...base, done: 0 }).key).toBe('half');
    expect(hintFor({ ...base, done: 3, pending: [] })).toMatchObject({ key: 'all', acts: ['finish'] });
  });
  it('pergunta e fecha citando as atividades', () => {
    expect(askText(base)).toBe('1h55 de Trabalho, 1 de 3 feitas. Terminou mais alguma: E-mails ou Relatório?');
    expect(endAskText({ ...base, pending: [P('a', 'E-mails')] })).toContain('Você chegou a fazer E-mails?');
    expect(closingText(base)).toBe('Trabalho: 1 de 3 em 1h55. Ficou faltando E-mails e Relatório. Próxima: amanhã, às 08:00.');
    expect(closingText({ ...base, done: 3, pending: [], streak: 4 })).toContain('4 vezes seguidas sem faltar');
    expect(closingText({ ...base, stuck: { label: 'Relatório', n: 4, of: 5 } })).toContain('4 das últimas 5');
  });
  it('falta e tempo livre', () => {
    expect(missedText({ ...base, debtMin: 480 }, { owes: 240, gems: 2 })).toBe('Trabalho (08:00–12:00) passou sem começar. Ficou devendo 4h, 8h no total. Custou 2 diamante(s). Teve um motivo? Justifique e nada é cobrado.');
    expect(absentText(base, ['2026-12-22', '2026-12-24'], 480)).toContain('22/12 e 24/12: 8h devendo');
    expect(idleText([{ ...base, debtMin: 90, bankMin: 30 }])).toContain('dá para abater');
    expect(idleText([{ ...base }])).toBe('Nenhuma rotina agora. A próxima é Trabalho, amanhã às 08:00.');
  });
});
