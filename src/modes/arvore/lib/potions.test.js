import { expect, it } from 'vitest';
import { noRice, toChest, goneCoins, CROPS, addItem, countItem, drinkPotion, itemInfo, loadGarden, priceOf } from './garden.js';
import { BOMB_ID, POTIONS, POTION_IDS, POTION_ITEMS, POTION_MAX, STAR_MS, POTION_MS, activeFx, hitsWith, perksWith } from './potions.js';

const base = (coins = 0) => ({ ...loadGarden(), inv: Array(20).fill(null), coins });



it('picados, corantes, essências, minérios e skills viram moedas, e só eles', () => {
  const v = { inv: [null, { id: 'prep:tomate', n: 3 }, { id: 'crop:tomate', n: 4 }], chest: { 'essence:tomate': 2, 'dye:azul': 5, 'potion:salto': 1 } };
  const sell = CROPS.tomate.sell;
  expect(goneCoins(v)).toBe(3 * Math.max(1, Math.floor(sell * 0.5)) + 2 * Math.round(sell * 1.5) + 5 * 6);
  expect(goneCoins({ inv: [{ id: 'crop:tomate', n: 9 }], chest: {} })).toBe(0);
  expect(goneCoins({})).toBe(0);
  expect(goneCoins({ inv: [{ id: 'ore:ferro', n: 2 }, { id: 'raw:ouro', n: 1 }], chest: { 'ore:ametista': 3 }, skillGems: 4 })).toBe(2 * 27 + 57 + 7 * 600);
});

it('poções e bombas que sobraram ainda têm nome e preço de venda', () => {
  POTION_ITEMS.forEach((id) => expect(priceOf(id), id).toBeGreaterThan(0));
  expect([itemInfo('potion:salto').name, priceOf(BOMB_ID) > 0]).toEqual(['Poção de salto (3 estrelas)', true]);
  const g = { ...base(), chest: { 'wood:madeira-ipe': 9999 }, inv: [{ id: 'crop:amora', n: 5000 }] };
  expect(toChest(g, 0).n).toBe(5000); // o baú não tem limite
});

it('beber liga o efeito, soma tempo até o máximo e acaba sozinho', () => {
  let g = addItem(base(), 'potion:sorte', 6).g;
  g = drinkPotion(g, 'sorte', 1000).g;
  expect(g.fx.sorte).toBe(1000 + POTION_MS);
  for (let i = 0; i < 3; i++) g = drinkPotion(g, 'sorte', 1000).g;
  expect(g.fx.sorte).toBe(1000 + POTION_MAX);
  const r = drinkPotion(g, 'sorte', 1000);
  expect([r.ok, countItem(r.g, 'potion:sorte')]).toEqual([false, 3]);
  expect(activeFx(g.fx, 1001 + POTION_MAX)).toEqual({});
  expect(perksWith([])).toEqual({ speed: 1, swim: 1, jump: 1, leap: 1, wings: 10, extra: 0, fish: 1, hits: 1, float: false });
  expect(perksWith(POTION_IDS)).toMatchObject({ speed: 1.4, extra: 0.2, float: true, hits: 0.8 });
  expect([hitsWith(10, perksWith(['forca'])), hitsWith(2, perksWith(['forca']))]).toEqual([8, 2]);
  // regeneração: guardada até existir vida para recuperar
  const h = drinkPotion(addItem(base(), 'potion:regeneracao', 1).g, 'regeneracao', 1000);
  expect([h.ok, countItem(h.g, 'potion:regeneracao'), POTIONS.regeneracao.heal]).toEqual([false, 1, 0.3]);
});



it('as estrelas dizem quanto a poção dura: 3, 6 e 10 minutos', () => {
  [[1, 'potion:salto:1', 3], [2, 'potion:salto:2', 6], [3, 'potion:salto', 10]].forEach(([n, item, min]) => {
    const g = addItem(base(), item, 1).g;
    const r = drinkPotion(g, 'salto', 1000, n);
    expect([STAR_MS[n], r.g.fx.salto, countItem(r.g, item)]).toEqual([min * 60000, 1000 + min * 60000, 0]);
  });
  expect(priceOf('potion:salto:1')).toBeLessThan(priceOf('potion:salto'));
  expect(new Set(POTION_ITEMS).size).toBe(18);
});


it('arroz plantado ou guardado vira batata', () => {
  const g = noRice({ tiles: [{ crop: 'arroz' }], inv: [{ id: 'seed:arroz', n: 2 }], shelves: { 'essence:arroz': 3 } });
  expect(g).toEqual({ tiles: [{ crop: 'batatinha' }], inv: [{ id: 'seed:batatinha', n: 2 }], shelves: { 'essence:batatinha': 3 } });
});



