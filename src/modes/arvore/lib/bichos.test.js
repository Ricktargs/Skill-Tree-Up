import { describe, expect, it } from 'vitest';
import { BICHOS, BICHO_IDS, groupOf, pickBicho } from './bichos.js';
import { FROG_MS, addItem, buyerOf, catOf, catchFrog, frogOut, itemInfo, loadGarden, priceOf, sellItem } from './garden.js';

describe('bichos da água', () => {
  it('5 sapos, 2 rãs, caranguejo, siri e 8 mariscos; o mais raro vale mais no seu grupo', () => {
    expect(groupOf('sapo').filter((id) => id.startsWith('ra-'))).toHaveLength(2);
    expect(groupOf('sapo')).toHaveLength(7);
    expect(groupOf('casca')).toEqual(['caranguejo', 'siri']);
    expect(groupOf('marisco')).toHaveLength(8);
    ['sapo', 'casca', 'marisco'].forEach((k) => {
      const l = groupOf(k).map((id) => BICHOS[id]);
      for (let i = 1; i < l.length; i++) {
        expect(l[i].weight).toBeLessThan(l[i - 1].weight);
        expect(l[i].sell).toBeGreaterThanOrEqual(l[i - 1].sell);
      }
      expect(BICHOS[pickBicho(k, () => 0)].group).toBe(k);
      expect(pickBicho(k, () => 0.999999)).toBe(l.at(-1).id);
    });
  });
  it('vão para a mochila, ficam com os peixes e o Seu Bartolomeu compra', () => {
    BICHO_IDS.forEach((id) => {
      const item = `bicho:${id}`;
      expect(itemInfo(item).name).toBe(BICHOS[id].name);
      expect(catOf(item)).toBe('peixes');
      expect(buyerOf(item)).toBe('bartolomeu');
      const g = addItem(loadGarden(), item, 1).g;
      expect(sellItem(g, item, 1, 'bartolomeu').g.coins).toBe(g.coins + priceOf(item));
    });
  });
  it('pegou o sapo de um lago: outro só aparece depois, e o outro lago não muda', () => {
    const r = catchFrog(loadGarden(), 'campo', 'sapo-cururu', 1000);
    expect(r.ok).toBe(true);
    expect(frogOut(r.g, 'campo', 1000 + FROG_MS - 1)).toBe(false);
    expect(frogOut(r.g, 'campo', 1000 + FROG_MS)).toBe(true);
    expect(frogOut(r.g, 'ilha', 1000)).toBe(true);
    expect(catchFrog(r.g, 'campo', 'ra-pimenta', 2000).ok).toBe(false);
  });
});
