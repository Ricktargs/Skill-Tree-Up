import { describe, expect, it } from 'vitest';
import { GRID, buildHero2D } from './Hero2D.js';
import { HERO_CLASSES } from './HeroModels.js';

describe('molde da imagem dos personagens', () => {
  it('nenhum personagem passa da borda (senão a imagem exportada sai cortada)', () => {
    HERO_CLASSES.forEach((cls) => {
      const out = [...buildHero2D(cls.id, cls.look).keys()].map((k) => String(k).split(',').map(Number)).filter(([c, r]) => c < GRID.c0 || c > GRID.c1 || r < GRID.r0 || r > GRID.r1);
      expect(out, cls.id).toEqual([]);
    });
  });
});
