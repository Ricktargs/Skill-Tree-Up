import { afterEach, expect, it, vi } from 'vitest';
import { ALL_ITEMS, INV_SIZE, addItem, loadGarden, packSlots, saveGarden, takePot } from './garden.js';

afterEach(() => vi.unstubAllGlobals());

it('mochila e regador melhorados: o que foi pago volta em moedas e o que não cabe mais vai para o baú, uma vez só', () => {
  const mem = {};
  vi.stubGlobal('localStorage', { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } });
  const g = addItem({ ...loadGarden(), coins: 10 }, 'crop:trigo', 2).g;
  const more = Array(20).fill(null);
  more[3] = { id: 'crop:tomate', n: 4 };
  more[12] = { id: 'tool:rod', n: 1 };
  saveGarden({ ...g, inv: [...g.inv.map((s) => (s?.id === 'tool:rod' ? null : s)), ...more], pack: 2, canLv: 1, can: 60 });
  const back = loadGarden();
  expect([back.inv.length, back.coins, back.can, back.pack, back.canLv]).toEqual([INV_SIZE, 10 + 1200 + 500, 40, undefined, undefined]);
  expect(back.chest).toMatchObject({ 'crop:tomate': 4, 'tool:rod': 1 });
  expect([packSlots.length, new Set(packSlots).size, packSlots.includes(9) || packSlots.includes(40)]).toEqual([30, 30, false]);
  saveGarden(back);
  expect([loadGarden().coins, loadGarden().chest]).toEqual([back.coins, back.chest]);
});

it('o que estava nas mãos vai para a bolsa; com ela cheia, para o baú', () => {
  const mem = {};
  vi.stubGlobal('localStorage', { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } });
  const g = loadGarden();
  const inv = g.inv.map((s, i) => s || (i === 20 ? null : { id: `seed:tomate`, n: 1 }));
  [inv[9], inv[40]] = [{ id: 'crop:trigo', n: 2 }, { id: 'crop:batata', n: 5 }];
  saveGarden({ ...g, inv, orbs: { casa: true }, ring: 'casa' });
  const back = loadGarden();
  expect([back.inv[9], back.inv[40], back.inv[20], back.chest['crop:batata'], back.orbs, back.ring]).toEqual([null, null, { id: 'crop:trigo', n: 2 }, 5, undefined, undefined]);
});

it('o vaso da biblioteca vem uma vez só e pode ser guardado', () => {
  const mem = {};
  vi.stubGlobal('localStorage', { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } });
  const g = loadGarden();
  const pot = g.pots.find((q) => q.id === 'casa');
  expect(pot.plant.crop).toBe('samambaia');
  const empty = { ...g, pots: g.pots.map((q) => (q.id === 'casa' ? { ...q, plant: null } : q)) };
  const r = takePot(empty, 'casa');
  expect([r.ok, r.item]).toEqual([true, 'decor:pote']);
  saveGarden(r.g);
  expect(loadGarden().pots.some((q) => q.id === 'casa')).toBe(false);
});

it('madeira e muda sem árvore não existem mais: as guardadas viram de mangueira e se juntam às que já havia', () => {
  const mem = {};
  vi.stubGlobal('localStorage', { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } });
  const inv = loadGarden().inv.map(() => null);
  [inv[0], inv[1], inv[2]] = [{ id: 'wood:muda', n: 2 }, { id: 'wood:muda-mangueira', n: 3 }, { id: 'wood:madeira', n: 4 }];
  saveGarden({ ...loadGarden(), inv, chest: { 'wood:madeira': 5, 'wood:madeira-mangueira': 1, 'wood:muda': 7 } });
  const g = loadGarden();
  const wood = g.inv.filter((s) => s && s.id.startsWith('wood:'));
  expect(wood).toEqual([{ id: 'wood:muda-mangueira', n: 5 }, { id: 'wood:madeira-mangueira', n: 4 }]);
  expect(Object.fromEntries(Object.entries(g.chest).filter(([id]) => id.startsWith('wood:')))).toEqual({ 'wood:madeira-mangueira': 6, 'wood:muda-mangueira': 7 });
  expect(ALL_ITEMS.filter((id) => id === 'wood:madeira' || id === 'wood:muda')).toEqual([]);
  vi.unstubAllGlobals();
});
