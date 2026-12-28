import { describe, expect, it } from 'vitest';
import { HERO_CLASSES, RACES, addChar, currentChar, normalizeHero, patchChar, removeChar } from './HeroModels.js';
import { RACE_TRAITS, SKILL_MAX, hitsWith, investedIn, levelOf, mainSkill, perksOf, raised, skillsOf, upgradeCost } from './heroSkills.js';
import { settled } from './heroGems.js';
import { addItem, blockAt, plantAt, setGardener, waterAt, buyOre, countItem, loadGarden, stockOf } from '../modes/arvore/lib/garden.js';

const GEM = 'ore:ametista';
describe('skills dos personagens', () => {
  it('todo personagem tem 8 skills; elfo e fada têm vantagem em Botânico, e mago em Alquimia', () => {
    HERO_CLASSES.forEach((c) => expect(new Set(skillsOf({ cls: c.id }).map((s) => s.id)).size).toBe(8));
    RACES.forEach((r) => {
      const { up, down } = RACE_TRAITS[r.id];
      expect(new Set([...up, ...down].filter(mainSkill)).size).toBe(['elf', 'fairy'].includes(r.id) ? 5 : 4);
    });
    expect(['velocidade', 'forca', 'coleta', 'voo'].map((id) => levelOf({ cls: 'fairy' }, id))).toEqual([4, 1, 4, 1]);
    HERO_CLASSES.forEach((c) => {
      expect(levelOf({ cls: c.id }, 'botanico'), c.id).toBe(['elf', 'fairy'].includes(c.race) ? 4 : c.race === 'miner' ? 1 : 2);
      expect(levelOf({ cls: c.id }, 'alquimia'), c.id).toBe(c.skill === 'mage' ? 4 : 2);
    });
    expect(investedIn({ cls: 'wizard' })).toBe(0);
  });

  it('melhorar soma 1 nível até o 10 e conta as ametistas', () => {
    let c = { cls: 'fairy' };
    while (upgradeCost(levelOf(c, 'voo')) !== null) c = { ...c, up: raised(c, 'voo') };
    expect([levelOf(c, 'voo'), perksOf(c).wings, investedIn(c)]).toEqual([SKILL_MAX, 19, 25]);
    expect(levelOf({ cls: 'fairy', up: { voo: 99 } }, 'voo')).toBe(SKILL_MAX);
  });

  it('sem melhorias, a fada voa como antes e o golpe nunca passa de 2 para menos', () => {
    expect(perksOf({ cls: 'fairy' }).wings).toBe(10);
    expect(hitsWith(2, perksOf({ cls: 'miner', up: { forca: 9 } }))).toBe(2);
    expect(hitsWith(10, perksOf({ cls: 'miner', up: { forca: 9 } }))).toBe(6);
  });

  it('a conta de ametistas cobra, devolve ao desfazer ou excluir e nunca fica negativa', () => {
    const h0 = addChar(normalizeHero({}), { id: 'n', cls: 'elf', g: 'f' });
    const h1 = patchChar(h0, { up: raised(currentChar(h0), 'forca') });
    const g0 = addItem(loadGarden(), GEM, 3).g;
    const g1 = settled(g0, h1);
    expect([stockOf(g1, GEM), g1.skillGems]).toEqual([2, 1]);
    expect(settled(g1, h1)).toBe(g1);
    expect(stockOf(settled(g1, h0), GEM)).toBe(3);
    expect(stockOf(settled(g1, removeChar(h1, 'n')), GEM)).toBe(3);
    expect([stockOf(settled(loadGarden(), h1), GEM), settled(loadGarden(), h1).skillGems]).toEqual([0, 0]);
    // só no baú também vale
    const chest = { ...loadGarden(), chest: { [GEM]: 2 } };
    expect(settled(chest, h1).chest[GEM]).toBe(1);
  });

  it('1 ametista custa 600 moedas', () => {
    const r = buyOre({ ...loadGarden(), coins: 1200 }, 'ametista', 2);
    expect([r.g.coins, countItem(r.g, GEM), buyOre(r.g, 'ametista', 1).ok]).toEqual([0, 2, false]);
  });
});

it('a chance de essência sobe com a Coleta, e o mago tem um pouco mais', () => {
  const at = (cls, coleta) => perksOf({ cls, up: { coleta } }).essence;
  expect(at('warrior', 5)).toBeGreaterThan(at('warrior', 0));
  expect(at('wizard', 3) - at('warrior', 3)).toBeCloseTo(0.04);
  expect(at('warrior', 99)).toBeCloseTo(0.25);
});

it('o Botânico soma na horta sem mexer na Coleta, e cada nível melhora tudo', () => {
  const at = (botanico) => perksOf({ cls: 'warrior', up: { botanico } });
  const [low, high] = [at(0), at(99)];
  ['cropExtra', 'cropEssence', 'giant', 'thrift', 'sprout'].forEach((k) => expect(high[k], k).toBeGreaterThan(low[k]));
  expect([high.extra, high.essence]).toEqual([low.extra, low.essence]);
  expect([high.cropExtra, high.cropEssence, high.giant, high.thrift, high.sprout].map((v) => Math.round(v * 100))).toEqual([30, 15, 20, 50, 40]);
});

it('com o Botânico, mais plantas viram gigantes e a rega pode não gastar água', () => {
  const block = blockAt(0);
  const grow = () => block.reduce((r, i) => ({ ...plantAt(r.g, i, () => 0.4) }), { g: { ...addItem(loadGarden(), 'seed:cenoura', 4).g, seed: 'cenoura' } });
  expect(grow().big).toBe(false);
  setGardener({ giant: 0.2, thrift: 1 });
  const r = grow();
  expect(r.big).toBe(true);
  expect(waterAt(r.g, 0, 'verao').g.can).toBe(r.g.can);
  setGardener();
  expect(waterAt(r.g, 0, 'verao').g.can).toBe(r.g.can - 1);
});
