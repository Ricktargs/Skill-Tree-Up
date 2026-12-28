import { afterEach, describe, expect, it, vi } from 'vitest';
import { CROPS, TILES, WET_MS, WILD_MAX, countItem, growing, harvestAt, harvestPot, humusAt, humusPot, loadGarden, placePot, plantAt, reapAt, saveGarden, setWeed, tickGarden, waterPot, weedOf } from './garden.js';

const now = Date.UTC(2026, 0, 10, 12);
const start = (n = 5) => ({
  tiles: Array(TILES).fill(null), can: 30, seed: 'cenoura', apples: [], appleAt: now + 1e12,
  inv: [{ id: 'crop:capim', n }, { id: 'crop-s:samambaia', n: 1 }, { id: 'seed:cenoura', n: 3 }, { id: 'decor:pote', n: 1 }, ...Array(20).fill(null)],
  pots: [{ id: 'p', kind: 'pote', where: 'in', x: 0, y: 0, plant: null }, { id: 'j', kind: 'jardineira', where: 'in', x: 200, y: 0, plant: null }]
});
const soil = (x, more = {}) => ({ where: 'out', scene: 'campo', x, y: 196, ...more });

describe('matos assentados', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('só os matos servem, com ou sem estrela', () => {
    expect(['crop:capim', 'crop-s:samambaia', 'crop:cenoura', 'big:capim', 'seed:trigo', undefined].map(weedOf)).toEqual(['capim', 'samambaia', null, null, null, null]);
    expect(setWeed(start(), 'seed:cenoura', { pot: 'p' }, now).ok).toBe(false);
  });
  it('vão no pote, na jardineira, no canteiro e no chão, e voltam iguais', () => {
    let g = setWeed(start(), 'crop:capim', { pot: 'p' }, now).g;
    g = setWeed(g, 'crop-s:samambaia', { pot: 'j' }, now).g;
    g = setWeed(g, 'crop:capim', { tile: 4 }, now).g;
    g = setWeed(g, 'crop:capim', soil(50), now).g;
    expect([countItem(g, 'crop:capim'), countItem(g, 'crop-s:samambaia'), g.pots.length]).toEqual([2, 0, 3]);
    expect([setWeed(g, 'crop:capim', { pot: 'p' }, now).ok, setWeed(g, 'crop:capim', { tile: 4 }, now).ok, setWeed(g, 'crop:capim', soil(55), now).ok, plantAt(g, 4).ok]).toEqual([false, false, false, false]);
    // o tempo não muda nada neles
    g = tickGarden(g, now + 9 * WET_MS);
    expect([growing(g, { pot: 'p' }), growing(g, { tile: 4 }), waterPot(g, 'p').ok]).toEqual([false, false, false]);
    // sorteio no máximo de sorte: mesmo assim volta 1 só
    const wild = g.pots[2].id;
    const a = harvestPot(g, wild, now, () => 0);
    expect([a.set, a.n, a.id, a.g.pots.length]).toEqual([true, 1, 'crop:capim', 2]);
    const b = harvestPot(a.g, 'j', now, () => 0);
    expect([b.id, b.n, b.g.pots.find((q) => q.id === 'j').plant]).toEqual(['crop-s:samambaia', 1, null]);
    const c = harvestAt(harvestPot(b.g, 'p', now, () => 0).g, 4, () => 0).g;
    expect([countItem(c, 'crop:capim'), countItem(c, 'crop-s:samambaia')]).toEqual([5, 1]);
  });
  it('a foice devolve os assentados sem contar como colheita', () => {
    let g = setWeed(start(), 'crop:capim', { tile: 0 }, now).g;
    g.tiles[1] = { crop: 'pitanga', grown: CROPS.pitanga.grow, wetUntil: 0, last: now };
    const r = reapAt(g, [0, 1], () => 0.99);
    expect([r.got, r.grown]).toEqual([[['crop:capim', 1], ['crop:pitanga', 1]], [['crop:pitanga', 1]]]);
  });
  it('no chão: só onde tem terra, com limite', () => {
    let g = start(WILD_MAX + 5);
    expect(['in', 'canopy', 'mine'].map((where) => setWeed(g, 'crop:capim', { where, x: 0, y: 0 }, now).ok)).toEqual([false, false, false]);
    g = placePot(g, 'pote', soil(0), now).g;
    expect(setWeed(g, 'crop:capim', soil(10), now).ok).toBe(true); // perto de um vaso pode
    for (let i = 0; i < WILD_MAX; i++) g = setWeed(g, 'crop:capim', soil(100 + i * 12), now).g;
    expect([g.pots.length, new Set(g.pots.map((q) => q.id)).size]).toEqual([WILD_MAX + 3, WILD_MAX + 3]);
    expect(setWeed(g, 'crop:capim', soil(-90), now).ok).toBe(false);
    expect(placePot({ ...g, inv: [{ id: 'decor:pote', n: 1 }] }, 'pote', soil(-60), now).ok).toBe(true);
  });
  it('o húmus dá estrela aos matos: no chão (e nos vizinhos), no vaso e no canteiro', () => {
    let g = { ...start(), inv: [{ id: 'crop:capim', n: 9 }, { id: 'soil:humus', n: 3 }, ...Array(20).fill(null)] };
    [0, 30, 45, 200].forEach((x) => (g = setWeed(g, 'crop:capim', soil(x), now).g));
    g = setWeed(g, 'crop:capim', { pot: 'p' }, now).g;
    g = setWeed(g, 'crop:capim', { tile: 4 }, now).g;
    const at = (o, x) => o.pots.find((q) => q.kind === 'terra' && q.x === x);
    const r = humusPot(g, at(g, 0).id, now);
    expect([r.ok, r.wild, [0, 30, 45, 200].map((x) => Boolean(at(r.g, x).plant.rich)), countItem(r.g, 'soil:humus')]).toEqual([true, 3, [true, true, true, false], 2]);
    const again = humusPot(r.g, at(r.g, 0).id, now);
    expect([again.ok, countItem(again.g, 'soil:humus')]).toEqual([false, 2]); // não gasta à toa
    expect(harvestPot(r.g, at(r.g, 0).id, now).g.inv.some((s) => s && s.id === 'crop-s:capim')).toBe(true);
    expect(humusPot(r.g, 'p', now).g.pots.find((q) => q.id === 'p').plant.rich).toBe(true);
    const bed = humusAt(r.g, 0, now).g;
    expect(bed.tiles[4].rich).toBe(true);
    expect(setWeed(bed, 'crop:capim', { tile: 5 }, now).g.tiles[5].rich).toBe(true); // terra que já tem minhocas
  });
  it('salva e abre de novo, também na jardineira e nos vasos da vila', () => {
    const mem = {};
    vi.stubGlobal('localStorage', { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } });
    let g = { ...loadGarden(), inv: start().inv };
    const town = g.pots.find((q) => q.town && q.kind === 'jardineira');
    g = { ...g, pots: [...start().pots, ...g.pots.map((q) => (q === town ? { ...q, plant: null } : q))] };
    [{ pot: 'j' }, { pot: town.id }, { tile: 2 }, soil(50)].forEach((at) => (g = setWeed(g, 'crop:capim', at).g));
    saveGarden(g);
    const back = loadGarden();
    const plants = [back.pots.find((q) => q.id === 'j').plant, back.pots.find((q) => q.id === town.id).plant, back.tiles[2], back.pots.find((q) => q.kind === 'terra').plant];
    expect(plants.map((b) => b && b.crop && b.set)).toEqual([true, true, true, true]);
  });
});
