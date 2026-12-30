import { describe, expect, it } from 'vitest';
import { BASKET_FILL, CROPS, FRUIT_IDS, WEED_IDS, CROP_IDS, DUNG, HUMUS_DOUBLE, priceOf, sellItem, addItem, loadGarden, catOf, ALL_ITEMS } from './garden.js';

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
  it('planta da horta vale mais que fruta, e fruta mais que mato', () => {
    const [plant, fruit, weed] = [CROP_IDS.map((id) => `crop:${id}`), FRUIT_IDS.filter((id) => id.startsWith('food:')), WEED_IDS.map((id) => `crop:${id}`)].map((ids) => ids.map(priceOf));
    expect(Math.min(...plant)).toBeGreaterThan(Math.max(...fruit));
    expect(Math.min(...fruit)).toBeGreaterThan(Math.max(...weed));
  });
  it('nenhuma planta rende muito mais que as outras por minuto', () => {
    const rate = CROP_IDS.map((id) => {
      const { seed, sell, grow, drop = [1, 1] } = CROPS[id];
      return (((drop[0] + drop[1]) / 2) * sell - seed) / (grow / 60000);
    });
    expect(Math.max(...rate) / Math.min(...rate)).toBeLessThan(2);
  });
  it('o Seu Bartolomeu compra tudo que não é ferramenta, pelo preço cheio', () => {
    const free = ALL_ITEMS.filter((id) => !(priceOf(id) > 0));
    expect(free.filter((id) => !/^(tool|jabu|soil|decor):/.test(id))).toEqual([]);
    ['crop:tomate', 'fish:carpa', 'food:manga', 'wood:muda-ipe', 'potion:salto'].forEach((id) => {
      const g = addItem({ ...loadGarden(), coins: 0 }, id, 2).g;
      expect(sellItem(g, id, 2).g.coins, id).toBe(priceOf(id) * 2);
    });
  });
  it('categorias do baú: ferramentas são só ferramentas', () => {
    expect(ALL_ITEMS.filter((id) => catOf(id) === 'ferramentas').every((id) => id.startsWith('tool:'))).toBe(true);
    expect([catOf('tool:seed'), catOf('decor:pote'), catOf('soil:cesto')]).toEqual(['sementes', 'itens', 'itens']);
  });
});
