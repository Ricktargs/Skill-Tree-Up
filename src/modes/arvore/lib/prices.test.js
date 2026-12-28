import { describe, expect, it } from 'vitest';
import { BASKET_FILL, CROPS, CROP_IDS, DUNG, HUMUS_DOUBLE, PREP_IDS, priceOf, prepYield, starId, buyerOf, offerOf, sellItem, addItem, loadGarden, catOf, ALL_ITEMS } from './garden.js';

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
  it('nenhuma planta rende muito mais que as outras por minuto', () => {
    const rate = CROP_IDS.map((id) => {
      const { seed, sell, grow, drop = [1, 1] } = CROPS[id];
      return (((drop[0] + drop[1]) / 2) * sell - seed) / (grow / 60000);
    });
    expect(Math.max(...rate) / Math.min(...rate)).toBeLessThan(2);
  });
  it('cada vendedor paga mais no que é da área dele', () => {
    const who = { 'crop:tomate': 'bartolomeu', 'fish:carpa': 'bartolomeu', 'food:manga': 'bartolomeu', 'raw:ouro': 'rubi', 'ore:ametista': 'rubi', 'crop:capim': 'traceiro', 'essence:tomate': 'traceiro', 'potion:salto': 'traceiro', 'prep:cenoura': 'traceiro', 'wood:madeira-ipe': 'jose', 'wood:muda-ipe': 'jose' };
    Object.entries(who).forEach(([id, w]) => {
      expect(buyerOf(id), id).toBe(w);
      expect(offerOf(id, w), id).toBe(priceOf(id));
      if (w !== 'bartolomeu') expect(offerOf(id, 'bartolomeu'), id).toBeLessThan(priceOf(id));
    });
    const g = addItem({ ...loadGarden(), coins: 0 }, 'ore:ouro', 1).g;
    expect([sellItem(g, 'ore:ouro', 1, 'rubi').g.coins, sellItem(g, 'ore:ouro', 1, 'bartolomeu').g.coins]).toEqual([72, 57]);
  });
  it('categorias do baú: ferramentas são só ferramentas', () => {
    expect(ALL_ITEMS.filter((id) => catOf(id) === 'ferramentas').every((id) => id.startsWith('tool:'))).toBe(true);
    expect([catOf('tool:seed'), catOf('decor:pote'), catOf('soil:cesto')]).toEqual(['sementes', 'itens', 'itens']);
  });
});
