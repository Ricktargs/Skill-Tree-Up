import { describe, expect, it } from 'vitest';
import { buildHero2D } from './Hero2D.js';
import { DEFAULT_HERO, getLook, normalizeHero } from './HeroModels.js';
import { fineCells } from './heroFine.js';

describe('acabamento do personagem', () => {
  const hero = normalizeHero(DEFAULT_HERO);
  const cells = buildHero2D('mage', getLook(hero, 'mage'));
  it('todas as partes ficam com o dobro de detalhe e só com cores válidas', () => {
    ['head', 'body', 'armL', 'armR', 'legL', 'legR'].forEach((part) => {
      let n = 0;
      cells.forEach((v) => { for (let q = v; q; q = q.under) if (q.part === part) { n += 1; break; } });
      const fine = fineCells(cells, part);
      expect(fine.size, part).toBeGreaterThan(n * 3.5);
      expect(fine.size, part).toBeLessThanOrEqual(n * 4);
      expect([...fine.values()].filter((c) => !/^#[0-9a-f]{6}$/i.test(c)), part).toEqual([]);
    });
  });
  it('dá para pegar só umas linhas (a mão por cima do cabo)', () => {
    const hand = fineCells(cells, 'armR', [31, 32]);
    expect(hand.size).toBeGreaterThan(0);
    expect(hand.size).toBeLessThan(fineCells(cells, 'armR').size);
  });
});
