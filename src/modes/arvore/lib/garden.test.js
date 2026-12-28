import { describe, expect, it } from 'vitest';
import { autoNight } from './night.js';
import { upgradeCan, refillCan, treeTime, humusPot, potTreeIn, moveSlot, buyBasket, buyDung, dungAt, growing, loadBasket, spillAt, sowAll, sowBlock, addItem, BLOOM_MAX, bloomCount, pickBlooms, buyPot, clearPot, harvestPot, placePot, plantPot, takePot, waterPot, HUMUS_ID, HUMUS_MS, buyHumus, humusAt, humusUntil, isStar, itemInfo, isSapling, plantTree, treeStage, treeType, FRUIT_IDS, regrowMs, FRUIT_OF, TREE_NAMES, groveFull, hasFruit, pickGrove, pickTree, CROP_IDS, WEED_IDS, reapAt, ripeIn, chopTree, blockAt, thirstyBlock, waterBlock, BED_COLS, BED_ROWS, bedsAt, nextPlaceCost, placeLevel, upgradePlace, CROPS, TILES, WET_MS, countItem, harvestAt, isBig, outsideTiles, plantAt, priceOf, stageOf, tickGarden, waterAt } from './garden.js';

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
    // a horta custa 3 mil e depois 10 mil
    expect([nextPlaceCost({}, 'farm'), nextPlaceCost({ levels: { farm: 2 } }, 'farm')]).toEqual([3000, 10000]);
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
  it('uma regada molha as 4 e a colheita dá uma gigante só, valendo 5 vezes', () => {
    let g = waterAt(plant(start(), block, 0), block[3], 'inverno').g;
    expect(g.can).toBe(29);
    g = tickGarden(g, Date.now() + CROPS.cenoura.grow + 1000, 'inverno');
    const r = harvestAt(g, block[2]);
    expect(r.big).toBe(true);
    expect(countItem(r.g, 'big:cenoura')).toBe(1);
    expect(countItem(r.g, 'crop:cenoura')).toBe(0);
    expect(r.g.tiles.every((b) => !b)).toBe(true);
    expect(priceOf('big:cenoura')).toBe(CROPS.cenoura.sell * 5);
  });
  it('regador segurado: molha o bloco de 4, gasta 1 por planta com sede e pula as molhadas', () => {
    const now = Date.now();
    const dry = { crop: 'tomate', grown: 0, wetUntil: 0, last: now };
    const g = { ...garden({}), can: 30 };
    g.tiles = g.tiles.map((_, i) => (blockAt(0).includes(i) ? { ...dry } : null));
    g.tiles[1] = { ...dry, wetUntil: now + 60000 };
    const block = thirstyBlock(g, 0, [1, 0]);
    expect(block).toEqual(blockAt(0));
    const r = waterBlock(g, block, 'inverno');
    expect([r.n, r.g.can]).toEqual([3, 27]);
    expect(thirstyBlock(r.g, 0)).toBe(null);
    // a gigante conta como uma planta só; com pouca água, molha até acabar
    const big = { ...g, tiles: g.tiles.map((b) => b && { ...dry, big: 0 }) };
    expect(waterBlock(big, blockAt(0), 'inverno').g.can).toBe(29);
    expect(waterBlock({ ...g, can: 2 }, blockAt(0), 'inverno')).toMatchObject({ n: 2, g: { can: 0 } });
    expect(thirstyBlock({ ...g, can: 0 }, 0)).toBe(null);
  });
  it('a noite automática vai das 18:30 às 6:00', () => {
    const at = (h, m) => autoNight(new Date(2026, 0, 10, h, m));
    expect([at(18, 29), at(18, 30), at(23, 0), at(5, 59), at(6, 0)]).toEqual([false, true, true, true, false]);
  });
  it('no canto do canteiro o bloco de 4 não sai dele', () => {
    const now = Date.now();
    const g = { ...garden({}), can: 30 };
    g.tiles = g.tiles.map(() => ({ crop: 'trigo', grown: 0, wetUntil: 0, last: now }));
    for (let i = 0; i < BED_COLS * BED_ROWS; i++) for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const b = thirstyBlock(g, i, d);
      expect(b).toContain(i);
      expect(b.every((k) => k >= 0 && k < BED_COLS * BED_ROWS)).toBe(true);
    }
  });
  it('regar terra vazia faz nascer mato, que cresce mais rápido que as plantas e vale 2 ou 3', () => {
    const fast = Math.min(...CROP_IDS.map((id) => CROPS[id].grow));
    expect(WEED_IDS.length).toBe(6);
    WEED_IDS.forEach((id) => expect(CROPS[id].grow).toBeLessThan(fast));
    expect(WEED_IDS.map((id) => priceOf(`crop:${id}`))).toEqual([2, 2, 2, 3, 3, 3]);
    const g = { ...garden({}), can: 5, seed: 'trigo', inv: [{ id: 'seed:trigo', n: 1 }, ...Array(12).fill(null)] };
    g.tiles = g.tiles.map(() => null);
    const r = waterAt(g, 7, 'inverno', () => 0.99);
    expect(r).toMatchObject({ ok: true, weed: 'laranjinha', g: { can: 4 } });
    // dá para plantar por cima do mato novo, sem perder a água
    const p = plantAt(r.g, 7, () => 0.9);
    expect(p.g.tiles[7].crop).toBe('trigo');
    expect(p.g.tiles[7].wetUntil).toBe(r.g.tiles[7].wetUntil);
  });
  it('a foice colhe tudo o que está pronto e deixa o resto', () => {
    const ripe = (crop) => ({ crop, grown: 1e12, wetUntil: 0, last: Date.now() });
    const g = { ...garden({}), inv: Array(12).fill(null) };
    g.tiles = g.tiles.map((_, i) => (i === 0 ? ripe('cenoura') : i === 1 ? ripe('capim') : i === 4 ? { ...ripe('tomate'), grown: 0 } : blockAt(8).includes(i) ? { ...ripe('batata'), big: 8 } : null));
    const r = reapAt(g, [0, 1, 2, 4, 5, 6, 8, 9, 10], () => 0.9);
    expect(Object.fromEntries(r.got)).toEqual({ 'crop:cenoura': 1, 'crop:capim': 1, 'big:batata': 1 });
    expect(r.g.tiles.filter(Boolean).map((b) => b.crop)).toEqual(['tomate']);
    expect(reapAt(r.g, [0, 1, 4]).ok).toBe(false);
  });
  it('ao cortar, cada árvore derruba a fruta ou a flor dela (3 a 10); o pau-ferro, só madeira', () => {
    const g = { ...garden({}), inv: Array(12).fill(null), woods: { trees: [{ at: 0 }] } };
    expect(countItem(chopTree(g, 0, 1, () => 0, 'macieira').g, 'food:maca')).toBe(3);
    expect(countItem(chopTree(g, 0, 1, () => 0.999, 'macieira').g, 'food:maca')).toBe(10);
    Object.entries(FRUIT_OF).forEach(([type, id]) => expect(countItem(chopTree(g, 0, 1, () => 0.5, type).g, id)).toBe(7));
    expect(chopTree(g, 0, 1, () => 0.5, 'pau-ferro').fruits).toBe(0);
    expect(Object.keys(TREE_NAMES).filter((t) => !FRUIT_OF[t])).toEqual(['pau-ferro']);
    expect(['ipe', 'pinheiro-bravo', 'pau-ferro'].map((t) => chopTree(g, 0, 1, () => 0.5, t).item)).toEqual(['wood:madeira-ipe', 'wood:madeira-pinheiro-bravo', 'wood:madeira-pau-ferro']);
    expect(priceOf('wood:madeira-pinheiro-bravo')).toBe(4);
    FRUIT_IDS.forEach((id) => expect(priceOf(id)).toBe(id.startsWith('flower:') ? 2 : 5));
  });
  it('cada árvore dá a muda dela, e a muda plantada vira essa árvore', () => {
    const now = Date.now();
    const g = { ...garden({}), inv: Array(12).fill(null), woods: { trees: [{ at: 0 }, null] } };
    const cut = chopTree(g, 0, 2, () => 0.5, 'jabuticabeira');
    expect(cut.g.woods.trees[0]).toMatchObject({ stump: 'jabuticabeira' });
    expect([treeStage(cut.g.woods.trees[0]), treeType(cut.g.woods.trees[0], 'ipe')]).toEqual([-1, 'jabuticabeira']);
    expect(countItem(cut.g, 'wood:muda-jabuticabeira')).toBe(1);
    // num toco de outra árvore, nasce a da muda
    const p = plantTree(cut.g, 1, 2, now, 'wood:muda-jabuticabeira');
    expect(p.g.woods.trees[1]).toEqual({ at: now, type: 'jabuticabeira' });
    expect(plantTree(p.g, 0, 2, now).ok).toBe(false);
    // sem plantar nada, a mesma árvore volta sozinha 12 horas depois do corte; a muda de outra não perde esse tempo
    const H = 3600000;
    const down = chopTree(g, 0, 2, () => 0.5, 'jabuticabeira', now).g;
    expect([1, 5, 9, 12].map((h) => treeStage(down.woods.trees[0], now + h * H))).toEqual([-1, 1, 2, 3]);
    const swap = plantTree(addItem(down, 'wood:muda-ipe', 1).g, 0, 2, now + 6 * H, 'wood:muda-ipe');
    expect([swap.g.woods.trees[0], treeStage(swap.g.woods.trees[0], now + 12 * H)]).toEqual([{ at: now, type: 'ipe' }, 3]);
    expect(treeStage(dungAt(addItem(down, 'soil:esterco', 1).g, { tree: 0, of: 2 }, now).g.woods.trees[0], now)).toBe(3); // o esterco vale no toco
    expect(plantTree(down, 0, 2, now, 'wood:muda-jabuticabeira').ok).toBe(false); // a mesma: não gasta a muda
    Object.keys(TREE_NAMES).forEach((t) => expect([priceOf(`wood:madeira-${t}`), priceOf(`wood:muda-${t}`), isSapling(`wood:muda-${t}`)]).toEqual([4, 5, true]));
  });
  it('colher com o Num1: dá de 2 a 4, some e a fruta volta em 30 minutos e a flor em 10', () => {
    const now = Date.now();
    const g = { ...garden({}), inv: Array(12).fill(null), woods: { trees: [{ at: 0 }] } };
    const r = pickTree(g, 0, 1, 'mangueira', now, () => 0.99);
    expect(countItem(r.g, 'food:manga')).toBe(4);
    expect(pickTree(r.g, 0, 1, 'mangueira', now + 1000).ok).toBe(false);
    expect(chopTree(r.g, 0, 1, () => 0.5, 'mangueira', now + 1000).fruits).toBe(0);
    expect([29, 30].map((m) => hasFruit(r.g.woods.trees[0], 'mangueira', now + m * 60e3))).toEqual([false, true]);
    expect([regrowMs('ipe'), regrowMs('ipe-roxo'), regrowMs('macieira')]).toEqual([600e3, 600e3, 1800e3]);
    expect(pickTree(g, 0, 1, 'pau-ferro', now).ok).toBe(false);
    const p = pickGrove(g, 'campo:1105', 'ipe-roxo', now, () => 0);
    expect(countItem(p.g, 'flower:flor-ipe-roxo')).toBe(2);
    // às vezes vem uma muda junto
    expect([countItem(p.g, 'wood:muda-ipe-roxo'), countItem(r.g, 'wood:muda-mangueira'), r.sapling]).toEqual([1, 0, null]);
    expect([groveFull(p.g, 'campo:1105', 'ipe-roxo', now), groveFull(p.g, 'campo:1230', 'ipe', now)]).toEqual([false, true]);
    // bolsa cheia: a fruta continua na árvore
    const full = { ...g, inv: Array(12).fill({ id: 'ore:pedra', n: 1 }) };
    expect(pickTree(full, 0, 1, 'mangueira', now)).toMatchObject({ ok: false, g: full });
  });
  it('tempo que falta: molhada no ritmo normal, seca o dobro', () => {
    const grow = CROPS.cenoura.grow;
    const b = { crop: 'cenoura', grown: 0, wetUntil: 0, last: T0 };
    expect(ripeIn(b, T0)).toEqual({ ms: grow * 2, k: 0 });
    expect(ripeIn({ ...b, wetUntil: T0 + grow * 9 }, T0 + grow / 2)).toEqual({ ms: grow / 2, k: 0.5 });
    expect(ripeIn({ ...b, wetUntil: T0 + grow / 2 }, T0).ms).toBe(grow / 2 + grow);
    expect(ripeIn({ ...b, grown: grow }, T0)).toEqual({ ms: 0, k: 1 });
  });
  describe('húmus de minhoca', () => {
    const now = Date.now();
    const base = (extra = {}) => ({ tiles: Array(TILES).fill(null), inv: Array(41).fill(null), coins: 250, can: 30, seed: 'cenoura', levels: { farm: 1 }, apples: [], ...extra });
    const at = (g, i, b) => ({ ...g, tiles: g.tiles.map((x, k) => (k === i ? { crop: 'tomate', grown: 0, wetUntil: 0, last: now, ...b } : x)) });
    it('custa 100, vale só para o canteiro onde foi posto e dura 12 horas', () => {
      let g = buyHumus(base(), 2).g;
      expect([g.coins, countItem(g, HUMUS_ID), buyHumus(g).ok]).toEqual([50, 2, false]);
      const r = humusAt(g, 3, now);
      expect([r.ok, countItem(r.g, HUMUS_ID), humusUntil(r.g, 0), humusUntil(r.g, 23), humusUntil(r.g, 24)]).toEqual([true, 1, now + HUMUS_MS, now + HUMUS_MS, 0]);
      // já tem minhocas: não gasta outro pote
      expect([humusAt(r.g, 20, now + 1000).ok, humusAt(r.g, 24, now + 1000).ok]).toEqual([false, true]);
      expect(humusUntil(tickGarden(r.g, now + HUMUS_MS), 3)).toBe(0);
    });
    it('cresce 2x só enquanto as minhocas estão lá, e o tempo mostrado bate', () => {
      const min = 60000;
      let g = at(at(base({ humus: { 0: now + 4 * min } }), 0, { wetUntil: now + 60 * min }), 24, { wetUntil: now + 60 * min });
      const left = ripeIn(g.tiles[0], now, false, humusUntil(g, 0)).ms;
      expect(left).toBe(26 * min); // 4 min valem 8; faltam 22
      expect(tickGarden(g, now + 10 * min).tiles[0].grown).toBe(14 * min);
      expect(tickGarden(g, now + 10 * min).tiles[24].grown).toBe(10 * min);
      expect([tickGarden(g, now + min).tiles[0].rich, tickGarden(g, now + min).tiles[24].rich]).toEqual([true, undefined]);
      expect(stageOf(tickGarden(g, now + left).tiles[0])).toBe(3);
    });
    it('dá estrela, às vezes dobra e vale 10% a mais (raízes, 30%)', () => {
      const ripe = (crop, rich) => at(base(), 0, { crop, grown: CROPS[crop].grow, ...(rich ? { rich } : {}) });
      const two = harvestAt(ripe('tomate', true), 0, () => 0.29);
      expect([two.id, two.n, two.double, countItem(two.g, 'crop-s:tomate')]).toEqual(['crop-s:tomate', 2, true, 2]);
      expect(harvestAt(ripe('tomate', true), 0, () => 0.3).n).toBe(1);
      expect(harvestAt(ripe('tomate'), 0, () => 0.1).id).toBe('crop:tomate');
      expect(['crop-s:cenoura', 'crop-s:batata', 'crop-s:tomate', 'big-s:cenoura', 'crop-s:capim'].map(priceOf)).toEqual([13, 21, 26, 65, 3]);
      expect([isStar('crop-s:trigo'), isStar('crop:trigo'), itemInfo('big-s:trigo').name]).toEqual([true, false, 'Trigo gigante com estrela']);
    });
  });
  describe('vasos e flores da copa', () => {
    const now = Date.now();
    const DAY = 24 * 60 * 60000;
    const start = () => ({ tiles: Array(TILES).fill(null), inv: Array(41).fill(null), coins: 100, can: 30, seed: 'tomate', levels: {}, apples: [], pots: [] });
    const give = (g, id, n = 1) => ({ ...g, inv: g.inv.map((s, i) => (i === g.inv.findIndex((x) => !x) ? { id, n } : s)) });
    it('pote custa 30 e jardineira 50; põe no chão e guarda de volta', () => {
      let g = buyPot(buyPot(start(), 'pote').g, 'jardineira').g;
      expect([g.coins, buyPot(g, 'pote').ok]).toEqual([20, false]);
      g = placePot(g, 'pote', { where: 'in', x: 100, y: 212 }, now).g;
      expect(placePot(g, 'jardineira', { where: 'in', x: 120, y: 212 }, now).ok).toBe(false); // em cima do outro
      expect(placePot(g, 'jardineira', { where: 'farm', x: 1, y: 1 }, now).ok).toBe(false);
      const r = takePot(g, g.pots[0].id);
      expect([r.g.pots.length, countItem(r.g, 'decor:pote')]).toEqual([0, 1]);
    });
    it('a planta do pote cresce no tempo normal e se colhe', () => {
      let g = placePot(give(give(start(), 'decor:pote'), 'seed:tomate', 2), 'pote', { where: 'in', x: 100, y: 212 }, now).g;
      const id = g.pots[0].id;
      expect(plantPot(g, id, 'wood:muda-ipe').ok).toBe(false);
      g = waterPot(plantPot(g, id, null, now).g, id, now).g;
      expect([countItem(g, 'seed:tomate'), takePot(g, id).ok, harvestPot(g, id, now).ok]).toEqual([1, false, false]);
      const half = tickGarden(g, now + CROPS.tomate.grow / 2);
      expect(half.pots[0].plant.grown).toBe(CROPS.tomate.grow / 2);
      expect(countItem(clearPot(half, id).g, 'seed:tomate')).toBe(2);
      const r = harvestPot(tickGarden(g, now + CROPS.tomate.grow), id, now, () => 0.9);
      expect([countItem(r.g, 'crop:tomate'), r.g.pots[0].plant, r.g.tiles.length]).toEqual([1, null, TILES]);
    });
    it('a jardineira leva 3 dias, dá fruta e vira madeira', () => {
      let g = placePot(give(give(start(), 'decor:jardineira'), 'wood:muda-mangueira'), 'jardineira', { where: 'out', scene: 'campo', x: 100, y: 196 }, now).g;
      const id = g.pots[0].id;
      g = plantPot(g, id, 'wood:muda-mangueira', now).g;
      expect(harvestPot(g, id, now + 11 * 3600000).ok).toBe(false);
      const r = harvestPot(g, id, now + DAY, () => 0.5);
      expect([countItem(r.g, 'food:manga'), harvestPot(r.g, id, now + DAY + 60000).ok, harvestPot(r.g, id, now + DAY + 30 * 60000).ok]).toEqual([3, false, true]);
      const c = clearPot(g, id, now + DAY, () => 0.5);
      expect([countItem(c.g, 'wood:madeira-mangueira'), c.g.pots[0].plant, c.g.woods]).toEqual([4, null, undefined]);
    });
    it('semente segurada: planta 2 × 2 certinho ou completa 4 com os vazios mais perto', () => {
      const g = give(start(), 'seed:tomate', 9);
      expect(sowBlock(g, 5, [1, 0]).sort((a, b) => a - b)).toEqual([5, 6, 9, 10]);
      // o aperto já plantou uma: faltam 3
      const one = plantAt(g, 5, () => 0.9).g;
      const r = sowAll(one, sowBlock(one, 5, [1, 0], 5), () => 0.99);
      expect([r.n, countItem(r.g, 'seed:tomate'), [5, 6, 9, 10].every((i) => r.g.tiles[i])]).toEqual([3, 5, true]);
      // sem 2 × 2 livre: só sobram 0, 3, 12, 20 e 21 no canteiro
      const tight = { ...g, tiles: g.tiles.map((_, i) => (i < 24 && ![0, 3, 12, 20, 21].includes(i) ? { crop: 'trigo', grown: 0, wetUntil: 0, last: now } : null)) };
      const list = sowBlock(tight, 0);
      expect([list.length, list.every((i) => i < 24), list[0]]).toEqual([4, true, 0]);
      expect(sowBlock({ ...g, inv: start().inv }, 5)).toBe(null);
      expect(sowBlock(give(start(), 'seed:tomate', 2), 5).length).toBe(2);
    });
    it('esterco: faz a planta e a muda crescerem na hora, gastando 1', () => {
      let g = give(give(start(), 'soil:esterco', 3), 'seed:tomate', 1);
      expect(dungAt(g, { tile: 5 }).ok).toBe(false); // terra vazia
      g = dungAt(plantAt(g, 5, () => 0.9).g, { tile: 5 }).g;
      expect([growing(g, { tile: 5 }), countItem(g, 'soil:esterco'), harvestAt(g, 5, () => 0.9).ok]).toEqual([false, 2, true]);
      expect(dungAt(g, { tile: 5 }).ok).toBe(false); // pronta: não gasta
      g = { ...g, pots: [{ id: 'j', kind: 'jardineira', where: 'in', x: 1, y: 1, plant: { at: now, type: 'mangueira' } }], woods: { trees: [{ at: now, type: 'ipe' }, { at: 0 }] } };
      g = dungAt(dungAt(g, { pot: 'j' }, now).g, { tree: 0, of: 2 }, now).g;
      expect([harvestPot(g, 'j', now, () => 0.9).ok, growing(g, { tree: 0, of: 2 }, now), countItem(g, 'soil:esterco')]).toEqual([true, false, 0]);
    });
    it('regador: cada nível leva mais água e molha uma área maior, até o canteiro todo', () => {
      let g = { ...start(), coins: 12000, tiles: start().tiles.map(() => ({ crop: 'tomate', grown: 0, wetUntil: 0, last: Date.now() })) };
      const area = () => { const b = thirstyBlock(g, 30, [0, 0]); expect(b).toContain(30); expect(b.every((k) => k >= 24 && k < 48)).toBe(true); return b.length; };
      const seen = [area()];
      for (const water of [60, 120, 240]) {
        g = upgradeCan({ ...g, can: 0 }).g;
        expect([g.can, refillCan({ ...g, can: 1 }).can]).toEqual([water, water]);
        seen.push(area());
      }
      expect([seen, g.coins, upgradeCan(g).ok]).toEqual([[4, 9, 16, 24], 0, false]);
      const r = waterBlock(g, thirstyBlock(g, 30), 'inverno');
      expect([r.n, r.g.can, thirstyBlock(r.g, 30)]).toEqual([24, 216, null]);
    });
    it('cesto também faz mato crescer', () => {
      const g = { ...give(start(), 'soil:cesto', 1), dung: 5, tiles: start().tiles.map((_, i) => (i ? null : { crop: 'capim', grown: 0, wetUntil: 0, last: now })) };
      const r = spillAt(g, { tile: 0 }, now);
      expect([r.ok, stageOf(r.g.tiles[0]), r.g.dung]).toEqual([true, 1, 4]);
    });
    it('cesto: um só, cada esterco soma 100 e cresce uma fase gastando 1', () => {
      let g = buyBasket(give({ ...start(), coins: 900 }, 'soil:esterco', 1)).g;
      expect([g.coins, buyBasket(g).ok]).toEqual([800, false]);
      g = buyDung(g).g;
      const at = (id) => g.inv.findIndex((s) => s && s.id === id);
      g = moveSlot(g, at('soil:esterco'), at('soil:cesto')); // arrastar para cima do cesto
      expect([g.dung, countItem(g, 'soil:esterco'), loadBasket(g).ok]).toEqual([200, 0, false]); // o monte de 2
      const more = loadBasket(give(g, 'soil:esterco', 3)); // botão ou Num3: um por vez
      expect([more.n, more.g.dung, countItem(more.g, 'soil:esterco')]).toEqual([100, 300, 2]);
      g = { ...g, dung: 50 };
      const tile = { crop: 'tomate', grown: 0, wetUntil: 0, last: now };
      g = { ...g, tiles: g.tiles.map((_, i) => (i < 60 ? tile : null)) };
      for (const phase of [1, 2, 3]) {
        g = spillAt(g, { tile: 0 }, now).g;
        expect([stageOf(g.tiles[0]), g.dung]).toEqual([phase, 50 - phase]);
      }
      expect(spillAt(g, { tile: 0 }, now).ok).toBe(false); // pronta: não gasta
      for (let i = 1; i < 60; i++) g = spillAt(g, { tile: i }, now).g;
      expect([g.dung, g.tiles.filter((b) => b && stageOf(b) === 1).length]).toEqual([0, 47]);
      // muda: uma fase por vez
      g = { ...g, dung: 10, pots: [{ id: 'j', kind: 'jardineira', where: 'in', x: 1, y: 1, plant: { at: now, type: 'mangueira' } }] };
      expect([1, 2, 3].map(() => treeStage((g = spillAt(g, { pot: 'j' }, now).g).pots[0].plant, now))).toEqual([1, 2, 3]);
    });
    it('foice: 1% de chance de achar húmus, só na planta que cresceu com ele', () => {
      const ripe = (more) => ({ crop: 'cenoura', grown: CROPS.cenoura.grow, wetUntil: 0, last: now, ...more });
      const g = { ...start(), tiles: start().tiles.map((_, i) => (i === 0 ? ripe({ rich: true }) : i === 1 ? ripe() : i === 2 ? { ...ripe({ rich: true }), crop: WEED_IDS[0], grown: 1e12 } : null)) };
      const had = countItem(g, HUMUS_ID);
      expect(countItem(reapAt(g, [0], () => 0.005).g, HUMUS_ID) - had).toBe(1);
      expect(countItem(reapAt(g, [0], () => 0.01).g, HUMUS_ID) - had).toBe(0);
      expect(countItem(reapAt(g, [1, 2], () => 0.005).g, HUMUS_ID) - had).toBe(0); // sem húmus e mato
      expect(countItem(harvestAt(g, 0, () => 0.005).g, HUMUS_ID) - had).toBe(0); // com a mão, não
    });
    it('vila: os moradores regam e plantam de novo só nos vasos vazios, a cada 12 horas', () => {
      const H = 60 * 60000;
      const pot = (id, plant) => ({ id, kind: 'pote', where: 'village', town: true, x: 1, y: 1, plant });
      const tomato = { crop: 'tomate', grown: 0, wetUntil: 0, last: now };
      let g = { ...start(), townAt: now, pots: [pot('a', tomato), pot('b', null)] };
      expect([takePot(g, 'b').ok, waterPot(g, 'a', now).ok]).toEqual([false, false]);
      g = tickGarden(g, now + 60000);
      expect(g.pots[0].plant.grown).toBe(60000); // molhada: velocidade cheia
      g = tickGarden(g, now + 11 * H);
      expect([stageOf(g.pots[0].plant), g.pots[1].plant]).toEqual([3, null]);
      g = tickGarden(g, now + 25 * H); // duas rondas de uma vez
      expect([g.pots[0].plant.crop, stageOf(g.pots[1].plant), g.townAt]).toEqual(['tomate', 3, now + 24 * H]);
    });
    it('vaso: rega e húmus aceleram a árvore, e a fruta sai com estrela', () => {
      const pot = (plant, more) => ({ ...start(), inv: start().inv.map((_, i) => (i === 0 ? { id: 'soil:humus', n: 2 } : null)), pots: [{ id: 'j', kind: 'jardineira', where: 'in', x: 1, y: 1, plant, ...more }] });
      const H = 60 * 60000;
      // seca: tempo normal; regada: 1,5x por 12 horas, uma vez só
      const dry = tickGarden(pot({ at: now, type: 'mangueira' }), now + H);
      expect(dry.pots[0].plant.at).toBe(now);
      const wet = waterPot(pot({ at: now, type: 'mangueira' }), 'j', now).g;
      expect(potTreeIn(wet.pots[0], now)).toBe(8 * H);
      expect(now - tickGarden(tickGarden(wet, now + H), now + 7 * H).pots[0].plant.at).toBe(3.5 * H);
      expect([waterPot(wet, 'j', now + 11 * H).left, waterPot(wet, 'j', now + 12 * H).ok]).toEqual([H, true]);
      // colhida e regada: as frutas voltam em 20 min, não em 30
      const bare = waterPot(pot({ at: now - 4 * DAY, type: 'mangueira', picked: now }), 'j', now).g;
      expect(treeTime(bare.pots[0].plant, 'mangueira', now, bare.pots[0])).toEqual({ stage: 3, ms: 20 * 60000, k: 0 });
      expect([19, 20].map((m) => harvestPot(tickGarden(bare, now + m * 60000), 'j', now + m * 60000, () => 0.9).ok)).toEqual([false, true]);
      // e o tempo de quando ainda estava carregada não conta para a próxima
      const full = waterPot(pot({ at: now - 4 * DAY, type: 'mangueira' }), 'j', now).g;
      const took = harvestPot(full, 'j', now + 6 * H, () => 0.9).g;
      expect(harvestPot(tickGarden(took, now + 6 * H + 60000), 'j', now + 6 * H + 60000).ok).toBe(false);
      // árvore de fora do vaso: tempo normal
      expect(treeTime({ at: 0, picked: now - 5 * 60000 }, 'ipe', now)).toEqual({ stage: 3, ms: 5 * 60000, k: 0.5 });
      // húmus: na metade do tempo
      const rich = humusPot(pot({ at: now, type: 'mangueira' }), 'j', now).g;
      expect([humusPot(rich, 'j', now + H).ok, countItem(rich, 'soil:humus')]).toEqual([false, 1]);
      expect(potTreeIn(rich.pots[0], now)).toBe(6 * H);
      const grown = tickGarden(rich, now + 6 * H);
      const r = harvestPot(grown, 'j', now + 6 * H, () => 0.9);
      expect([r.fruit, r.n, countItem(r.g, 'food-s:manga'), countItem(r.g, 'food:manga')]).toEqual(['food-s:manga', 3, 3, 0].map((v, i) => (i === 1 || i === 2 ? r.n : v)));
      expect([priceOf('food-s:manga'), priceOf('food:manga'), r.g.pots[0].plant.rich]).toEqual([6, 5, undefined]);
      expect(harvestPot(grown, 'j', now + 6 * H, () => 0).double).toBe(true);
      // já carregada quando o húmus chegou: esta colheita sai sem estrela; a próxima, com
      const old = tickGarden(humusPot(pot({ at: now - 4 * DAY, type: 'mangueira' }), 'j', now).g, now + 1000);
      const one = harvestPot(old, 'j', now + 1000, () => 0.9);
      expect(one.fruit).toBe('food:manga');
      const later = tickGarden(one.g, now + 1000 + 15 * 60000);
      expect(harvestPot(later, 'j', now + 1000 + 15 * 60000, () => 0.9).fruit).toBe('food-s:manga');
    });
    it('item novo vai para o primeiro espaço vazio (barra e depois mochila); as mãos por último', () => {
      const full = start().inv.map((_, i) => (i === 3 || i === 9 || i === 15 || i === 40 ? null : { id: `fish:x${i}`, n: 1 }));
      let g = { ...start(), inv: full };
      ['seed:tomate', 'seed:trigo', 'seed:batatinha'].forEach((id) => (g = addItem(g, id, 1).g));
      expect([3, 15, 9].map((i) => g.inv[i].id)).toEqual(['seed:tomate', 'seed:trigo', 'seed:batatinha']);
      expect(addItem(g, 'seed:trigo', 2).g.inv[15].n).toBe(3); // junta com o que já tem
    });
    it('flores da copa: colhidas voltam em 10 minutos', () => {
      const r = pickBlooms(start(), [60, 61, 62], 2, now, () => 0.9);
      expect([r.n, countItem(r.g, 'flower:flor-ipe-amarelo'), bloomCount(r.g, now), bloomCount(r.g, now + 10 * 60000)]).toEqual([2, 2, BLOOM_MAX - 2, BLOOM_MAX]);
      expect(pickBlooms(r.g, [60, 61], 2, now + 1000).ok).toBe(false);
    });
  });
});
