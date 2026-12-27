import { expect, it, vi } from 'vitest';
import { createSaver } from './useSaveLater.js';

it('grava só a última mudança; fechar antes do tempo grava na hora, uma vez só', () => {
  vi.useFakeTimers();
  const log = [];
  const s = createSaver(300);
  s.later(() => log.push('a'));
  s.later(() => log.push('b'));
  s.now();
  s.now();
  vi.advanceTimersByTime(1000);
  expect(log).toEqual(['b']);
  s.later(() => log.push('c'));
  expect(s.isWaiting()).toBe(true);
  vi.advanceTimersByTime(301);
  expect(log).toEqual(['b', 'c']);
  vi.useRealTimers();
});
