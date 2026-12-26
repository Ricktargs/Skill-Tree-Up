import { describe, expect, it } from 'vitest';
import { BED_COLS, BED_ROWS, bedsAt, nextPlaceCost, placeLevel, upgradePlace, CROPS, TILES, WET_MS, countItem, harvestAt, isBig, outsideTiles, plantAt, priceOf, stageOf, tickGarden, waterAt } from './garden.js';

const T0 = Date.UTC(2026, 0, 10, 12);
const garden = (b, i = 0) => {
  const tiles = Array.from({ length: TILES }, () => null);
  tiles[i] = { crop: 'tomate', grown: 0, wetUntil: 0, last: T0, ...b };
  return { tiles, apples: [], appleAt: T0 + 1e12 };
};
// "inverno" não tem chuva: o resultado depende só da rega
const after = (b, ms) => tickGarden(garden(b), T0 + ms, 'inverno').tiles[0];

describe('horta', () => {
  it('uma rega basta para qualquer planta ficar pronta no tempo dela', () => {
    for (const crop of Object.keys(CROPS)) expect(stageOf(after({ crop, wetUntil: T0 + WET_MS }, CROPS[crop].grow))).toBe(3);
  });
  it('na terra seca cresce na metade da velocidade e nunca para', () => {
    const { grow } = CROPS.tomate;
    expect(after({}, grow).grown).toBe(grow / 2);
    expect(stageOf(after({}, grow * 2))).toBe(3);
  });
  it('de segundo em segundo dá o mesmo que de uma vez só', () => {
    let g = garden({ wetUntil: T0 + 60000 });
    for (let s = 1; s <= 180; s++) g = tickGarden(g, T0 + s * 1000, 'inverno');
    expect(g.tiles[0].grown).toBeCloseTo(after({ wetUntil: T0 + 60000 }, 180000).grown);
  });
  it('plantar em qualquer quadradinho aparece na horta vista de fora', () => {
    const per = BED_COLS * BED_ROWS;
    for (const level of [1, 2, 3]) {
      for (let i = 0; i < bedsAt(level) * per; i++) {
        const out = outsideTiles(garden({}, i).tiles, level);
        expect(out.map((l) => l.length)).toEqual(Math.floor(i / per) % 2 ? [0, 1] : [1, 0]);
      }
    }
  });
  it('níveis: 500 moedas para o 2, 3000 para o 3, cada lugar separado', () => {
    let g = { coins: 3499 };
    expect(placeLevel(g, 'mine')).toBe(1);
    g = upgradePlace(g, 'mine').g;
    expect([g.coins, placeLevel(g, 'mine'), placeLevel(g, 'farm')]).toEqual([2999, 2, 1]);
    expect(upgradePlace(g, 'mine').ok).toBe(false);
    g = upgradePlace({ ...g, coins: 3000 }, 'mine').g;
    expect([g.coins, placeLevel(g, 'mine'), nextPlaceCost(g, 'mine')]).toEqual([0, 3, null]);
    expect(upgradePlace({ ...g, coins: 9999 }, 'mine').ok).toBe(false);
  });
  it('trigo dá de 2 a 4 por colheita; as outras, 1', () => {
    const ripe = (crop) => ({ ...garden({ crop, grown: CROPS[crop].grow }), inv: Array(30).fill(null) });
    const got = [0, 0.4, 0.99].map((r) => countItem(harvestAt(ripe('trigo'), 0, () => r).g, 'crop:trigo'));
    expect(got).toEqual([2, 3, 4]);
    expect(harvestAt(ripe('tomate'), 0, () => 0.99).n).toBe(1);
  });
});

describe('plantas gigantes', () => {
  const start = (crop = 'cenoura') => ({ tiles: Array(TILES).fill(null), inv: [{ id: `seed:${crop}`, n: TILES }, ...Array(29).fill(null)], seed: crop, can: 30, apples: [], appleAt: Date.now() });
  const plant = (g, list, r) => list.reduce((a, i) => plantAt(a, i, () => r).g, g);
  const block = [0, 1, BED_COLS, BED_COLS + 1];

  it('4 iguais em 2 × 2 viram uma gigante quando o sorteio dá certo', () => {
    for (const crop of Object.keys(CROPS)) {
      const g = plant(start(crop), block, 0.29);
      expect(block.every((i) => g.tiles[i].big === 0)).toBe(true);
    }
    expect(plant(start(), block, 0.3).tiles.some(isBig)).toBe(false);
  });
  it('não vale com plantas diferentes nem passando de um canteiro ou linha para outro', () => {
    let g = plant(start(), block.slice(0, 3), 0);
    g = plant({ ...g, seed: 'trigo', inv: [{ id: 'seed:trigo', n: 9 }, ...Array(29).fill(null)] }, [block[3]], 0);
    expect(g.tiles.some(isBig)).toBe(false);
    expect(plant(start(), [3, 4, 7, 8], 0).tiles.some(isBig)).toBe(false);
    expect(plant(start(), [20, 21, 24, 25], 0).tiles.some(isBig)).toBe(false);
  });
  it('cada quadradinho entra em um sorteio só', () => {
    let rolls = 0;
    let g = start();
    for (let i = 0; i < TILES; i++) g = plantAt(g, i, () => ((rolls += 1), 0.9)).g;
    expect(rolls).toBe(TILES / 4);
  });
  it('uma regada molha as 4 e a colheita dá uma gigante só, valendo 10 vezes', () => {
    let g = waterAt(plant(start(), block, 0), block[3], 'inverno').g;
    expect(g.can).toBe(29);
    g = tickGarden(g, Date.now() + CROPS.cenoura.grow + 1000, 'inverno');
    const r = harvestAt(g, block[2]);
    expect(r.big).toBe(true);
    expect(countItem(r.g, 'big:cenoura')).toBe(1);
    expect(countItem(r.g, 'crop:cenoura')).toBe(0);
    expect(r.g.tiles.every((b) => !b)).toBe(true);
    expect(priceOf('big:cenoura')).toBe(CROPS.cenoura.sell * 10);
  });
});
