import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let R;
const at = (d, h, m = 0) => vi.setSystemTime(new Date(2026, 11, d, h, m));
const r = { id: 'r1', name: 'Trabalho', days: [0, 1, 2, 3, 4, 5, 6], start: '08:00', end: '12:00' };

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  const m = new Map([
    ['rpg_active_profile_id', 'p'],
    ['orbe-rotinas-v1__p', JSON.stringify({ routines: [r] })]
  ]);
  vi.stubGlobal('localStorage', { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) });
  at(10, 8);
  R = await import('./rotinasStore.js');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('virada do dia nas rotinas', () => {
  it('hora extra ligada passa da meia-noite sem sumir', () => {
    at(10, 23);
    R.startOvertime(r);
    at(11, 0, 30);
    R.closeOldDay();
    expect(R.runOf('r1').extraAt).toBeTruthy();
    expect(R.stopOvertime(r)).toBe(90);
    expect(R.extraBank('r1').left).toBe(90);
  });
  it('esquecida ligada há dias: não vira hora extra', () => {
    at(10, 23);
    R.startOvertime(r);
    at(13, 9);
    expect(R.stopOvertime(r)).toBe(0);
  });
  it('fechou no meio e voltou outro dia: o tempo daquele dia fica anotado', () => {
    at(10, 9);
    R.startNow(r);
    at(11, 7);
    R.closeOldDay();
    R.closeOldDay();
    const runs = R.getRotinas().log.filter((a) => a.type === 'run');
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ workedMin: 180, date: '2026-12-10' });
    expect(R.runOf('r1')).toBe(null);
  });
  it('histórico cheio: as horas devidas e o banco de horas não saem', () => {
    const log = [{ type: 'extra', id: 1 }, { type: 'seg', id: 2 }, { type: 'delay', id: 3 }, { type: 'seg', id: 4 }, { type: 'run', id: 5 }];
    expect(R.trimLog(log, 3).map((a) => a.id)).toEqual([1, 3, 5]);
  });
});
