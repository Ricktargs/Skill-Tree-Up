import { afterEach, describe, expect, it, vi } from 'vitest';
import { ALL_ITEMS, HAND_L, INV_SIZE, PACKS, addItem, loadGarden, moveSlot, packLevel, packSize, packSlots, saveGarden, takePot, upgradePack } from './garden.js';

const rich = () => ({ ...loadGarden(), coins: 1e6 });

afterEach(() => vi.unstubAllGlobals());

describe('mochila do José', () => {
  it('6 níveis, cada um mais caro e com mais 10 espaços', () => {
    expect(PACKS.length).toBe(7);
    let g = rich();
    expect(packSlots(g).length).toBe(30);
    for (let lv = 1; lv <= 6; lv++) {
      if (lv > 1) expect(PACKS[lv].coins).toBeGreaterThan(PACKS[lv - 1].coins * 2);
      const r = upgradePack(g);
      expect([r.ok, packLevel(r.g), packSlots(r.g).length, g.coins - r.g.coins]).toEqual([true, lv, packSize(lv), PACKS[lv].coins]);
      g = r.g;
    }
    expect([upgradePack(g).ok, packSize(6), new Set(packSlots(g)).size, packSlots(g).includes(HAND_L)]).toEqual([false, 90, 90, false]);
    expect(upgradePack({ ...loadGarden(), coins: 299 }).ok).toBe(false);
  });
  it('os espaços novos guardam itens, antes das mãos, e continuam depois de salvar', () => {
    const mem = {};
    vi.stubGlobal('localStorage', { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } });
    let g = upgradePack(rich()).g;
    g = { ...g, inv: g.inv.map((_, i) => (i < HAND_L && i !== 9 ? { id: 'ore:pedra', n: 1 } : null)) };
    g = addItem(g, 'ore:ferro', 3).g;
    expect([g.inv[INV_SIZE], g.inv[9], g.inv[HAND_L]]).toEqual([{ id: 'ore:ferro', n: 3 }, null, null]);
    g = moveSlot(g, INV_SIZE, INV_SIZE + 9);
    saveGarden(g);
    const back = loadGarden();
    expect([back.inv.length, back.inv[INV_SIZE + 9], back.pack]).toEqual([INV_SIZE + 10, { id: 'ore:ferro', n: 3 }, 1]);
  });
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
