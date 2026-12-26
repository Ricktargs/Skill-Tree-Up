import { describe, it, expect } from 'vitest';
import { hm, moveStart, parseTime } from './timeText.js';

describe('hora digitada', () => {
  it('entende os jeitos comuns de escrever', () => {
    const ok = { 8: '08:00', '08': '08:00', 830: '08:30', '0830': '08:30', 1430: '14:30', '8:30': '08:30', '8h': '08:00', '8h30': '08:30', '14:05': '14:05', 0: '00:00' };
    Object.entries(ok).forEach(([k, v]) => expect(hm(parseTime(k))).toBe(v));
    ['', '25', '1260', 'abc', '99:00', '12345'].forEach((k) => expect(parseTime(k)).toBe(null));
  });
  it('mudar o começo leva o fim junto', () => {
    expect(moveStart('08:00', '12:00', '09:30')).toEqual({ start: '09:30', end: '13:30' });
    expect(moveStart('08:00', '12:00', '22:00')).toEqual({ start: '22:00', end: '23:59' });
    expect(moveStart('12:00', '08:00', '13:00')).toEqual({ start: '13:00', end: '14:00' });
  });
});
