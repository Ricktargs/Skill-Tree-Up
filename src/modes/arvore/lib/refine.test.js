import { expect, it } from 'vitest';
import { cancelMelt, hitAnvil, putAnvil, addCoal, takeCoal, ORES, ORE_ITEMS, RAW_IDS, addItem, countItem, itemInfo, loadGarden, buyForge, buyHammer, hasCellar, meltRoom, mineOre, minedItem, startMelt, takeMelt, MELT_MS, oreIn, oreBack, priceOf, refineOre, sellToRubi } from './garden.js';

const base = (coins) => ({ ...loadGarden(), inv: Array(20).fill(null), coins });

it('sai da mina bruto, menos a pedra e o carvão', () => {
  expect(RAW_IDS.sort()).toEqual(['ametista', 'cobre', 'ferro', 'ouro']);
  expect([minedItem('pedra'), minedItem('carvao'), minedItem('ouro')]).toEqual(['ore:pedra', 'ore:carvao', 'raw:ouro']);
  const type = oreIn(base(0), 0);
  expect(countItem(mineOre(base(0), 0).g, minedItem(type))).toBe(1);
  expect([itemInfo('raw:ferro').name, itemInfo('ore:ferro').name]).toEqual(['Minério bruto de ferro', 'Minério de ferro']);
});

it('refina por poucas moedas e sempre compensa', () => {
  const g = addItem(base(10), 'raw:ferro', 3).g;
  const r = refineOre(g, 'ferro', 2);
  expect([r.ok, r.g.coins, countItem(r.g, 'raw:ferro'), countItem(r.g, 'ore:ferro')]).toEqual([true, 2, 1, 2]);
  expect(refineOre(r.g, 'ferro', 1).ok).toBe(false); // sem moedas
  expect(refineOre(g, 'ferro', 4).ok).toBe(false); // não tem 4
  expect(refineOre(g, 'pedra', 1).ok).toBe(false);
  RAW_IDS.forEach((id) => {
    expect(ORES[id].sell - ORES[id].refine).toBeGreaterThan(priceOf(`raw:${id}`));
    expect(priceOf(`raw:${id}`)).toBeLessThan(priceOf(`ore:${id}`));
  });
  expect(sellToRubi(g, 'raw:ferro', 3).g.coins).toBe(10 + 3 * priceOf('raw:ferro'));
  ORE_ITEMS.forEach((id) => expect(priceOf(id)).toBeGreaterThan(0));
});

it('forja: ferro + moedas, marreta à parte, carvão para cada minério e tempo pela raridade', () => {
  let g = { ...addItem(base(500), 'ore:ferro', 40).g, forge: false, hammer: false, melt: [] };
  expect(hasCellar(g)).toBe(false);
  expect(buyForge(g).msg).toBe('Precisa de 100 pedras');
  g = buyForge(addItem(g, 'ore:pedra', 100).g).g;
  expect([hasCellar(g), g.coins, countItem(g, 'ore:ferro'), buyForge(g).ok]).toEqual([true, 400, 0, false]);
  g = addItem(addItem(g, 'raw:ouro', 12).g, 'ore:carvao', 5).g;
  expect(startMelt(g, 'ouro', 1, 0).msg).toBe('Falta carvão na forja'); // o carvão entra à mão
  g = addCoal({ ...g, chest: { 'ore:carvao': 20 } }, 24).g; // bolsa e baú
  expect([g.coal, countItem(g, 'ore:carvao'), g.chest['ore:carvao'], meltRoom(g, 'ouro')]).toEqual([24, 0, 1, 12]);
  for (let i = 0; i < 5; i++) g = startMelt(g, 'ouro', 1, i * 6000).g; // sem limite de fornadas
  g = startMelt(startMelt(g, 'ouro', 6, 90000).g, 'ouro', 1, 91000).g; // em seguida: a mesma fornada
  expect([countItem(g, 'raw:ouro'), g.coal, g.melt.length]).toEqual([0, 12, 6]);
  expect(takeMelt(g, 0, MELT_MS.ouro - 1).ok).toBe(false);
  g = takeMelt(g, 0, MELT_MS.ouro).g;
  expect([countItem(g, 'melt:ouro'), g.melt.length]).toEqual([1, 5]);
  g = takeMelt(g, null, MELT_MS.ouro + 30000).g; // todos os prontos de uma vez
  expect([countItem(g, 'melt:ouro'), g.melt.map((j) => j.n)]).toEqual([5, [7]]);
  // na bigorna, com a marreta: os baldes viram minério no terceiro golpe
  expect(putAnvil(g, 'ouro').ok).toBe(false); // sem marreta
  g = putAnvil({ ...buyHammer(g).g, chest: { 'melt:ouro': 2 } }, 'ouro').g;
  expect([g.coins, countItem(g, 'melt:ouro'), g.anvil, putAnvil(g, 'ouro').ok]).toEqual([0, 0, { id: 'ouro', n: 7, hits: 0 }, false]);
  g = hitAnvil(hitAnvil(g).g).g;
  expect([g.anvil.hits, countItem(g, 'ore:ouro')]).toEqual([2, 0]);
  const end = hitAnvil(g);
  expect([end.done, end.g.anvil, countItem(end.g, 'ore:ouro'), hitAnvil(end.g).ok]).toEqual([true, null, 7, false]);
  g = end.g;
  g = startMelt(addItem(g, 'raw:ferro', 2).g, 'ferro', 2, 0).g;
  g = cancelMelt(g, g.melt.length - 1, 5).g; // desistiu: minério e carvão voltam
  expect([countItem(g, 'raw:ferro'), g.coal, countItem(takeCoal(g, 1).g, 'ore:carvao')]).toEqual([2, 12, 1]);
  g = takeCoal(g).g;
  expect([g.coal, countItem(g, 'ore:carvao')]).toEqual([0, 12]);
  const min = RAW_IDS.map((id) => MELT_MS[id] / 60000);
  expect([Math.min(...min), Math.max(...min)]).toEqual([3, 10]);
});

it('cada minério volta 12 horas depois de quebrado, e outro pode nascer no lugar', () => {
  const now = Date.now();
  const H = 3600000;
  const g = mineOre(base(0), 3, now).g;
  expect([mineOre(g, 3, now + 11 * H).ok, oreBack(g, 3, now + 11 * H), oreBack(g, 4, now)]).toEqual([false, H, 0]);
  expect([oreBack(g, 3, now + 12 * H), mineOre(g, 3, now + 12 * H).ok]).toEqual([0, true]);
});
