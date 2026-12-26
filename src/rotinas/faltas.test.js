import { describe, it, expect } from 'vitest';
import { absentDays, addDays, countDays, dayStatus, daysFrom, indexLog, isAway, isExcused, missedList, periods, splitDebt } from './faltas.js';

const falta = (date, rid = 'r') => ({ type: 'delay', missed: true, rid, date, delayMin: 240 });

describe('faltas', () => {
  it('conta uma por dia e ignora folga, férias, dia feito e dia pulado', () => {
    const r = { id: 'r', offDates: ['2026-12-02'], feriasDates: ['2026-12-03'] };
    const log = [falta('2026-12-01'), falta('2026-12-01'), falta('2026-12-02'), falta('2026-12-03'), falta('2026-12-04'), { type: 'run', rid: 'r', date: '2026-12-04' }, falta('2026-12-05'), { type: 'skip', rid: 'r', date: '2026-12-05' }, falta('2026-12-06', 'outra')];
    expect(missedList(log, [r]).map((a) => [a.rid, a.date])).toEqual([['r', '2026-12-01'], ['outra', '2026-12-06']]);
  });
  it('dia justificado não deve nada; se começou atrasado, o trabalho dele continua', () => {
    const r = { id: 'r', justDates: { '2026-12-01': { why: 'familia' }, '2026-12-02': { why: 'mental', worked: true } } };
    expect(missedList([falta('2026-12-01'), falta('2026-12-03')], [r]).map((a) => a.date)).toEqual(['2026-12-03']);
    expect(['2026-12-01', '2026-12-02', '2026-12-03'].map((d) => [isAway(r, d), isExcused(r, d)])).toEqual([[true, true], [false, true], [false, false]]);
  });
  it('acha os dias que passaram com o programa fechado', () => {
    const log = [{ type: 'start', rid: 'r', date: '2026-12-22' }, falta('2026-12-23')];
    const out = absentDays({ id: 'r' }, log, '2026-12-21', '2026-12-25', (dk) => dk !== '2026-12-24', () => 240);
    expect(out).toEqual([{ date: '2026-12-21', min: 240 }, { date: '2026-12-25', min: 240 }]);
    expect(absentDays({ id: 'r' }, [], '2026-12-26', '2026-12-25', () => true, () => 60)).toEqual([]);
  });
  it('o que foi pago abate primeiro o atraso, depois as faltas', () => {
    expect(splitDebt(60, 240, 90)).toMatchObject({ owed: 300, left: 210, leftLate: 0, leftMissed: 210 });
    expect(splitDebt(60, 240, 30)).toMatchObject({ left: 270, leftLate: 30, leftMissed: 240 });
    expect(splitDebt(60, 0, 500)).toMatchObject({ left: 0, leftLate: 0, leftMissed: 0 });
  });
});

describe('férias', () => {
  it('quantidade exata de dias, passando de mês e de ano', () => {
    const d = daysFrom('2026-12-28', 10);
    expect([d.length, d[0], d[9]]).toEqual([10, '2026-12-28', '2027-01-06']);
    expect(daysFrom('2026-12-28', 0)).toEqual([]);
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });
  it('junta os dias seguidos em períodos', () => {
    expect(periods(['2026-12-31', '2027-01-01', '2026-12-10', '2026-12-10'])).toEqual([{ from: '2026-12-10', to: '2026-12-10', n: 1 }, { from: '2026-12-31', to: '2027-01-01', n: 2 }]);
  });
});

describe('frequência', () => {
  const r = { id: 'r', days: [0, 1, 2, 3, 4, 5, 6], createdOn: '2026-12-01', feriasDates: ['2026-12-05'], offDates: ['2026-12-06', '2026-12-07'], folgaDates: ['2026-12-06'], justDates: { '2026-12-08': { why: 'familia' } } };
  const log = [
    { type: 'run', rid: 'r', date: '2026-12-01', workedMin: 200 },
    { type: 'run', rid: 'r', date: '2026-12-02', workedMin: 100 },
    { type: 'delay', rid: 'r', date: '2026-12-02', delayMin: 20 },
    falta('2026-12-03'), falta('2026-12-05'), falta('2026-12-08'),
    { type: 'skip', rid: 'r', date: '2026-12-04' }
  ];
  const idx = indexLog(log);
  it('diz como foi cada dia', () => {
    const kinds = daysFrom('2026-11-30', 12).map((dk) => dayStatus(r, dk, idx, '2026-12-10').kind);
    expect(kinds).toEqual(['none', 'done', 'late', 'missed', 'skip', 'ferias', 'folga', 'off', 'just', 'blank', 'next', 'next']);
  });
  it('trabalhar fora do dia é dia extra; hora extra não apaga a falta', () => {
    const only = { id: 'r', days: [1] }; // só segunda
    const l = indexLog([{ type: 'extra', overtime: true, rid: 'r', date: '2026-12-01', extraMin: 60 }, { ans: 'sim', rid: 'r', date: '2026-12-02' }, falta('2026-12-07'), { type: 'extra', overtime: true, rid: 'r', date: '2026-12-07', extraMin: 30 }]);
    expect(['2026-12-01', '2026-12-02', '2026-12-07'].map((dk) => [dayStatus(only, dk, l, '2026-12-10').kind, dayStatus(only, dk, l, '2026-12-10').over])).toEqual([['extra', 60], ['extra', 0], ['missed', 30]]);
  });
  it('soma o período: só faltas de verdade baixam a presença', () => {
    expect(countDays([r], idx, '2026-12-01', '2026-12-10', '2026-12-10')).toMatchObject({ came: 2, missed: 1, just: 1, ferias: 1, folga: 1, off: 1, min: 300, missedMin: 240, rate: 2 / 3 });
    expect(countDays([r], new Map(), '2026-12-20', '2026-12-21', '2026-12-10').rate).toBe(null);
  });
});
