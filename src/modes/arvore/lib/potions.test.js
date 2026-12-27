import { expect, it } from 'vitest';
import { PREPS, PREP_IDS, brewNeeds, chopPlant, grindPrep, DYE_IDS, buyFromJose, noRice, toChest, CROP_IDS, ESSENCE_IDS, WEED_IDS, essenceFrom, headStart, plantAt, rollEssence, waterAt, CROPS, addItem, brewPotion, buyCauldron, fromShelf, toShelf, saveGarden, buyPotion, buyWeed, countItem, drinkPotion, itemInfo, loadGarden, priceOf, weedPrice } from './garden.js';
import { BOMB_ID, RECIPE_IDS, POTIONS, POTION_IDS, POTION_ITEMS, POTION_MAX, STAR_MS, brewOdds, rollBrew, POTION_MS, activeFx, withPotions } from './potions.js';

const base = (coins = 0) => ({ ...loadGarden(), inv: Array(20).fill(null), coins, cauldron: true });

it('faz a poção com os picados, a essência e o corante', () => {
  let g = addItem(addItem(base(), 'prep:pitanga', 4).g, 'prep:cana', 2).g;
  expect(brewPotion(g, 'salto').ok).toBe(false); // sem a essência
  g = addItem(g, 'essence:melao', 3).g;
  expect(brewPotion(g, 'salto').ok).toBe(false); // sem o corante
  g = addItem(g, 'dye:verde', 1).g;
  const r = brewPotion(g, 'salto', 10, () => 0.99);
  expect(brewPotion({ ...g, cauldron: false }, 'salto').ok).toBe(false);
  expect(r.ok).toBe(true);
  expect(['potion:salto', 'prep:pitanga', 'prep:cana', 'essence:melao', 'dye:verde'].map((id) => countItem(r.g, id))).toEqual([1, 1, 0, 1, 0]);
  expect(itemInfo('potion:salto').name).toBe('Poção de salto (3 estrelas)');
});

it('toda receita tem de 3 a 5 itens diferentes, e todos existem', () => {
  RECIPE_IDS.forEach((id) => {
    const need = brewNeeds(base(), id);
    expect(need.length, id).toBeGreaterThanOrEqual(3);
    expect(need.length, id).toBeLessThanOrEqual(5);
    need.forEach(([item]) => expect(itemInfo(item).kind, item).not.toBe('other'));
  });
  POTION_IDS.forEach((id) => expect(Object.keys(POTIONS[id].items).some((k) => k.startsWith('prep:')), id).toBe(true));
});

it('cozinha: pica qualquer planta, e o pilão faz corante com os picados', () => {
  expect(PREP_IDS).toEqual([...CROP_IDS, ...WEED_IDS, 'maca', 'manga', 'jabuticaba', 'coco', 'pinho-bravo']);
  expect(new Set(PREP_IDS.map((id) => PREPS[id].dye))).toEqual(new Set(DYE_IDS)); // dá para fazer todas as cores
  let g = addItem(addItem(base(), 'crop:tomate', 5).g, 'crop-s:tomate', 1).g;
  expect(chopPlant(g, 'crop:tomate', 6).ok).toBe(false);
  g = chopPlant(g, 'crop:tomate', 5).g;
  g = chopPlant(g, 'crop-s:tomate', 1).g; // com estrela rende 1 a mais
  expect([countItem(g, 'crop:tomate'), countItem(g, 'prep:tomate')]).toEqual([0, 7]);
  const r = grindPrep(g, 'prep:tomate', 7);
  expect([r.n, countItem(r.g, 'dye:vermelho'), countItem(r.g, 'prep:tomate'), grindPrep(r.g, 'prep:tomate').ok]).toEqual([2, 2, 1, false]);
  expect(chopPlant(addItem(base(), 'big:melao', 1).g, 'big:melao').n).toBe(5);
  expect([chopPlant(addItem(base(), 'ore:ferro', 1).g, 'ore:ferro').ok, grindPrep(addItem(base(), 'crop:tomate', 9).g, 'crop:tomate', 9).ok]).toEqual([false, false]);
});

it('vende todos os matos e poções, sem dar lucro na revenda', () => {
  WEED_IDS.forEach((id) => {
    expect(buyWeed(base(100), id, 5).g.coins).toBe(100 - weedPrice(id) * 5);
    expect(POTION_IDS.some((p) => POTIONS[p].items[`prep:${id}`])).toBe(true);
  });
  POTION_IDS.forEach((id) => {
    const weeds = Object.entries(POTIONS[id].items).reduce((s, [w, n]) => s + (WEED_IDS.includes(w.slice(5)) ? weedPrice(w.slice(5)) * n : priceOf(w) * n), 0);
    expect(priceOf(`potion:${id}`)).toBeLessThan(weeds);
  });
  expect(buyPotion(base(79), 'salto').ok).toBe(false);
  expect(buyWeed(base(99), 'trigo').ok).toBe(false);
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
  const p = { hits: 1, attack: 10, speed: 1, swim: 1, jump: 1, extra: 0, gem: 0, fish: 1 };
  expect(withPotions(p, [])).toMatchObject(p);
  expect(withPotions(p, POTION_IDS)).toMatchObject({ speed: 1.4, extra: 0.2, float: true, hits: 0.8, attack: 12 });
  // regeneração: guardada até existir vida para recuperar
  const h = drinkPotion(addItem(base(), 'potion:regeneracao', 1).g, 'regeneracao', 1000);
  expect([h.ok, countItem(h.g, 'potion:regeneracao'), POTIONS.regeneracao.heal]).toEqual([false, 1, 0.3]);
});

it('cada fruta e verdura tem a sua essência', () => {
  expect(ESSENCE_IDS).toEqual([...CROP_IDS, 'maca', 'manga', 'jabuticaba', 'coco', 'pinho-bravo']);
  ESSENCE_IDS.forEach((e) => {
    expect(itemInfo(`essence:${e}`).name).toMatch(/^Essência de /);
    expect(countItem(addItem(base(), `essence:${e}`, 2).g, `essence:${e}`)).toBe(2);
    expect(priceOf(`essence:${e}`)).toBeGreaterThan(0);
  });
  expect(['crop-s:cenoura', 'big:melancia', 'food:maca', 'crop:capim', 'flower:flor-ipe-roxo', 'ore:ouro'].map(essenceFrom)).toEqual(['cenoura', 'melancia', 'maca', null, null, null]);
  expect([rollEssence('crop:trigo', 3, 0.1, () => 0.05), rollEssence('big:trigo', 1, 0.1, () => 0.05), rollEssence('crop:trigo', 3, 0.1, () => 0.5)]).toEqual([3, 4, 0]);
});

it('Botânico faz a planta nascer adiantada', () => {
  const seeds = addItem({ ...base(), seed: 'tomate' }, 'seed:tomate', 2).g;
  const r = headStart(seeds, plantAt(seeds, 0, () => 0.9), 0.1);
  expect(r.g.tiles[0].grown).toBe(CROPS.tomate.grow * 0.1);
  // plantar outra não adianta de novo a primeira; mato que nasce da rega também conta
  const two = headStart(r.g, plantAt(r.g, 1, () => 0.9), 0.1);
  expect([two.g.tiles[0].grown, two.g.tiles[1].grown]).toEqual([CROPS.tomate.grow * 0.1, CROPS.tomate.grow * 0.1]);
  const wet = headStart(two.g, waterAt(two.g, 5, 'verao', () => 0), 0.1);
  expect(wet.g.tiles[5].grown).toBe(CROPS[wet.weed].grow * 0.1);
  expect(headStart(seeds, plantAt(seeds, 0, () => 0.9), 0).g.tiles[0].grown).toBe(0);
});

it('Alquimia: erra cada vez menos, e no nível 10 nunca', () => {
  for (let n = 1; n <= 10; n++) {
    const o = brewOdds(n);
    expect(o.fail + o[1] + o[2] + o[3]).toBeCloseTo(1);
    if (n > 1) expect(o.fail).toBeLessThan(brewOdds(n - 1).fail);
    if (n > 1) expect(o[3]).toBeGreaterThan(brewOdds(n - 1)[3]);
  }
  expect([brewOdds(10).fail, rollBrew(10, () => 0), rollBrew(10, () => 0.99), rollBrew(1, () => 0.1), rollBrew(1, () => 0.5)]).toEqual([0, 2, 3, 0, 1]);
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

it('caldeirão: custa ferro e moedas, usa as estantes e, se errar, perde os ingredientes', () => {
  let g = addItem({ ...base(500), cauldron: false }, 'ore:ferro', 9).g;
  expect(buyCauldron(g).ok).toBe(false);
  g = addItem(g, 'ore:ferro', 1).g;
  expect(buyCauldron(g).msg).toBe('Precisa de 25 pedras');
  g = buyCauldron({ ...g, chest: { ...g.chest, 'ore:pedra': 25 } }).g; // do baú também vale
  expect([g.cauldron, g.coins, countItem(g, 'ore:ferro'), buyCauldron(g).ok]).toEqual([true, 0, 0, false]);
  [['prep:pitanga', 6], ['prep:cana', 4], ['essence:melao', 4], ['dye:verde', 2]].forEach(([id, n]) => { g = toShelf(addItem(g, id, n).g, id).g; });
  expect(toShelf(addItem(g, 'ore:ferro', 1).g, 'ore:ferro').ok).toBe(false);
  expect([g.shelves['prep:pitanga'], countItem(g, 'prep:pitanga')]).toEqual([6, 0]);
  const bad = brewPotion(g, 'salto', 1, () => 0);
  expect([bad.ok, bad.stars, bad.g.shelves['prep:pitanga'], countItem(bad.g, 'potion:salto')]).toEqual([true, 0, 3, 0]);
  const good = brewPotion(bad.g, 'salto', 1, () => 0.5);
  expect([good.stars, countItem(good.g, 'potion:salto:1'), good.g.shelves]).toEqual([1, 1, {}]);
  const kept = toShelf(good.g, 'potion:salto:1').g;
  const box = new Map();
  globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: (k) => box.delete(k) };
  saveGarden(kept);
  expect([loadGarden().cauldron, loadGarden().shelves]).toEqual([true, { 'potion:salto:1': 1 }]);
  delete globalThis.localStorage;
  expect(countItem(fromShelf(kept, 'potion:salto:1').g, 'potion:salto:1')).toBe(1);
});

it('arroz plantado ou guardado vira batata', () => {
  const g = noRice({ tiles: [{ crop: 'arroz' }], inv: [{ id: 'seed:arroz', n: 2 }], shelves: { 'essence:arroz': 3 } });
  expect(g).toEqual({ tiles: [{ crop: 'batatinha' }], inv: [{ id: 'seed:batatinha', n: 2 }], shelves: { 'essence:batatinha': 3 } });
});

it('o baú não tem limite e vale como bolsa no caldeirão e na estante', () => {
  let g = { ...loadGarden(), inv: Array(20).fill(null), cauldron: true, shelves: { 'prep:samambaia': 1 }, chest: { 'prep:samambaia': 4, 'crop:samambaia': 9000, 'essence:trigo': 2, 'essence:jabuticaba': 2, 'dye:amarelo': 1, 'dye:laranja': 1 } };
  const r = brewPotion(g, 'sorte', 10, () => 0.99);
  expect([r.g.brewed, brewPotion(g, 'sorte', 1, () => 0).g.brewed]).toEqual([{ sorte: 3 }, g.brewed]); // o livro só marca o que deu certo
  expect([r.ok, r.stars, r.g.chest]).toEqual([true, 3, { 'prep:samambaia': 2, 'crop:samambaia': 9000 }]);
  g = toShelf({ ...g, inv: [{ id: 'crop:samambaia', n: 5 }] }, 'crop:samambaia').g;
  expect([g.shelves['crop:samambaia'], g.chest['crop:samambaia'], g.inv[0]]).toEqual([9005, undefined, null]);
  expect(toChest({ ...g, inv: [{ id: 'crop:amora', n: 5000 }], chest: { 'ore:pedra': 9999 } }, 0).n).toBe(5000);
});

it('toda poção leva 1 ou 2 corantes, e o José vende todos', () => {
  const n = POTION_IDS.map((id) => POTIONS[id].dyes.length);
  expect([Math.min(...n), Math.max(...n)]).toEqual([1, 2]);
  POTION_IDS.flatMap((id) => POTIONS[id].dyes).forEach((d) => expect(DYE_IDS).toContain(d));
  const r = buyFromJose(base(100), 'dye:azul', 2);
  expect([r.g.coins, countItem(r.g, 'dye:azul'), itemInfo('dye:azul').name]).toEqual([76, 2, 'Corante azul']);
  expect([buyFromJose(base(7), 'craft:papel').ok, buyFromJose(base(999), 'crop:cenoura').ok]).toEqual([false, false]);
});

it('o caldeirão faz de 1 a 3 saquinhos de bombas, e tudo fica salvo', () => {
  let g = base();
  [['ore:carvao', 3], ['craft:papel', 1], ['craft:polvora', 2], ['essence:cana', 2], ['dye:preto', 1]].forEach(([id, n]) => (g = addItem(g, id, n).g));
  const r = brewPotion(g, 'bomba', 10, () => 0.99);
  expect([r.stars, countItem(r.g, BOMB_ID), countItem(r.g, 'ore:carvao'), r.g.brewed.bomba]).toEqual([3, 3, 0, 3]);
  const box = new Map();
  globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: (k) => box.delete(k) };
  saveGarden(addItem(r.g, 'craft:tinteiro', 1).g);
  expect([countItem(loadGarden(), BOMB_ID), countItem(loadGarden(), 'craft:tinteiro'), loadGarden().brewed.bomba]).toEqual([3, 1, 3]);
  delete globalThis.localStorage;
});
