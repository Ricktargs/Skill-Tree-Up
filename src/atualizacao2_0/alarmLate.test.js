import { describe, expect, it } from 'vitest';
import { dueAt } from './AlarmClock.jsx';

const at = (d, h, m, s = 0) => new Date(2026, 11, d, h, m, s); // 28/12/2026 = segunda
const a = (x = {}) => ({ id: 'a', enabled: true, time: '07:00', days: [], ...x });

describe('alarme atrasado (PC dormindo ou desligado na hora)', () => {
  it('toca na hora e até 30 minutos depois; antes e muito depois, não', () => {
    expect(dueAt(a(), at(28, 6, 59, 59))).toBe(null);
    expect(dueAt(a(), at(28, 7, 0))).toEqual(at(28, 7, 0));
    expect(dueAt(a(), at(28, 7, 29))).toEqual(at(28, 7, 0));
    expect(dueAt(a(), at(28, 7, 31))).toBe(null);
  });
  it('não toca duas vezes, nem desligado', () => {
    expect(dueAt(a({ lastFired: `${at(28, 7, 0).toDateString()} 07:00` }), at(28, 7, 5))).toBe(null);
    expect(dueAt(a({ enabled: false }), at(28, 7, 5))).toBe(null);
  });
  it('criado, mudado ou ligado depois do horário: vale só no próximo dia', () => {
    expect(dueAt(a({ armedAt: +at(28, 7, 2) }), at(28, 7, 5))).toBe(null);
    expect(dueAt(a({ armedAt: +at(28, 7, 2) }), at(29, 7, 0))).toEqual(at(29, 7, 0));
  });
  it('dia da semana é o do horário, mesmo passando da meia-noite', () => {
    expect(dueAt(a({ time: '23:55', days: [1] }), at(29, 0, 5))).toEqual(at(28, 23, 55));
    expect(dueAt(a({ time: '23:55', days: [2] }), at(29, 0, 5))).toBe(null);
  });
});
