import { describe, expect, it } from 'vitest';
import { BASKET_FILL, CROPS, CROP_IDS, DUNG, HUMUS_DOUBLE, PREP_IDS, priceOf, prepYield, starId } from './garden.js';

describe('preços que não criam dinheiro do nada', () => {
  it('crescer na hora com o cesto de adubo não dá lucro, nem com húmus', () => {
    const phases = (3 * DUNG.price) / BASKET_FILL; // 3 fases até ficar pronta
    CROP_IDS.forEach((id) => {
      const { seed, drop = [1, 1] } = CROPS[id];
      const n = (drop[0] + drop[1]) / 2;
      const cost = seed + phases;
      expect(n * priceOf(`crop:${id}`), id).toBeLessThan(cost);
      expect(n * (1 + HUMUS_DOUBLE) * priceOf(`crop-s:${id}`), id).toBeLessThan(cost + 1);
    });
  });
  it('plantar e esperar continua dando lucro', () => {
    CROP_IDS.forEach((id) => {
      const { seed, sell, drop = [1, 1] } = CROPS[id];
      expect(((drop[0] + drop[1]) / 2) * sell, id).toBeGreaterThan(seed);
    });
  });
  it('picar para vender nunca vale mais que a planta inteira', () => {
    PREP_IDS.forEach((id) => {
      ['crop', 'big', 'food'].forEach((kind) => {
        const item = `${kind}:${id}`;
        if (kind === 'food' ? CROPS[id] : !CROPS[id]) return;
        [item, starId(item)].forEach((x) => expect(prepYield(x) * priceOf(`prep:${id}`), x).toBeLessThanOrEqual(priceOf(x)));
      });
    });
  });
});
