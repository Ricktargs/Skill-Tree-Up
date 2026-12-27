import { afterEach, expect, it } from 'vitest';
import { SLOT_MS, rainIntervals, setRainMode, weatherAt } from './weather.js';

afterEach(() => setRainMode('auto'));

it('chuva do Layout: chovendo vale em toda estação, sem chuva nunca molha, automática volta ao sorteio', () => {
  const slots = Array.from({ length: 200 }, (_, i) => i * SLOT_MS);
  const auto = slots.map((s) => weatherAt(s, 'primavera').rain);
  expect(new Set(auto).size).toBe(2);
  setRainMode('chuva');
  expect(slots.every((s) => weatherAt(s, 'inverno').rain && !weatherAt(s, 'inverno').snow)).toBe(true);
  expect(rainIntervals(5, 9 * SLOT_MS, 'verao')).toEqual([[5, 9 * SLOT_MS]]);
  setRainMode('sem');
  expect(slots.some((s) => weatherAt(s, 'primavera').rain)).toBe(false);
  expect(rainIntervals(0, 200 * SLOT_MS, 'primavera')).toEqual([]);
  setRainMode('qualquer coisa');
  expect(slots.map((s) => weatherAt(s, 'primavera').rain)).toEqual(auto);
});
