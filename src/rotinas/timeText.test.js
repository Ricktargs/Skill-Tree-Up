import { describe, it, expect } from 'vitest';
import { clockIn, hm, moveStart, parseTime, spanOf, withNight } from './timeText.js';

describe('hora digitada', () => {
  it('entende os jeitos comuns de escrever', () => {
    const ok = { 8: '08:00', '08': '08:00', 830: '08:30', '0830': '08:30', 1430: '14:30', '8:30': '08:30', '8h': '08:00', '8h30': '08:30', '14:05': '14:05', 0: '00:00' };
    Object.entries(ok).forEach(([k, v]) => expect(hm(parseTime(k))).toBe(v));
    ['', '25', '1260', 'abc', '99:00', '12345'].forEach((k) => expect(parseTime(k)).toBe(null));
  });
  it('mudar o começo leva o fim junto', () => {
    expect(moveStart('08:00', '12:00', '09:30')).toEqual({ start: '09:30', end: '13:30' });
    expect(moveStart('08:00', '12:00', '22:00')).toEqual({ start: '22:00', end: '02:00' });
    expect(moveStart('12:00', '08:00', '13:00')).toEqual({ start: '13:00', end: '09:00' });
  });
});

describe('horário que passa da meia-noite', () => {
  it('só vale quando foi escolhido', () => {
    expect(spanOf({ start: '22:00', end: '02:00' })).toBe(null);
    expect(spanOf({ start: '22:00', end: '02:00', nightOn: '2026-12-01' })).toMatchObject({ start: 1320, end: 1560, len: 240, night: true });
    expect(spanOf({ start: '08:00', end: '08:00', nightOn: '2026-12-01' })).toBe(null);
  });
  it('guarda desde quando vira a noite', () => {
    const r = { start: '22:00', end: '23:00' };
    expect(withNight(r, { end: '02:00' }, 'D1')).toEqual({ end: '02:00', nightOn: 'D1' });
    expect(withNight({ ...r, end: '02:00', nightOn: 'D1' }, { end: '03:00' }, 'D5').nightOn).toBe('D1');
    expect(withNight({ ...r, end: '02:00', nightOn: 'D1' }, { end: '23:30' }, 'D5').nightOn).toBe(null);
  });
  it('a atividade da madrugada vem depois das da noite', () => {
    const r = { start: '22:00', end: '02:00', nightOn: 'D1' };
    expect([clockIn(r, '23:00'), clockIn(r, '01:00'), clockIn(r, '21:50')]).toEqual([1380, 1500, 1310]);
    expect(clockIn({ start: '08:00', end: '12:00' }, '01:00')).toBe(60);
  });
});
