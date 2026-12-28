import { describe, expect, it } from 'vitest';
import { ORES, PICK_LEVELS, TOOL_LEVELS, addItem, buyOre, buyPick, countItem, oreHits, priceOf, rubiPrice, sellToRubi, toolLevel, upgradeTool } from './garden.js';

const base = (coins, pick = 0) => ({ coins, tools: { pick, axe: 0 }, inv: Array.from({ length: 12 }, () => null) });

describe('picaretas', () => {
  it('a básica quebra em 10 golpes e as mais caras são sempre mais rápidas', () => {
    expect(oreHits(base(0))).toBe(10);
    PICK_LEVELS.slice(1).forEach((p, i) => {
      expect(p.hits).toBeLessThan(PICK_LEVELS[i].hits);
      expect(p.coins).toBeGreaterThan(PICK_LEVELS[i].coins || 0);
    });
    expect(oreHits(base(0), true)).toBe(PICK_LEVELS.at(-1).hits); // o Mineiro
  });
  it('a Rubi vende as 3 melhores por 1000, 3000 e 10000, sem trocar por uma pior', () => {
    expect(PICK_LEVELS.filter((p) => p.shop).map((p) => p.coins)).toEqual([1000, 3000, 10000]);
    const r = buyPick(base(3500), 4);
    expect([r.ok, r.g.coins, toolLevel(r.g, 'pick')]).toEqual([true, 500, 4]);
    expect(buyPick({ ...r.g, coins: 9999 }, 3).ok).toBe(false);
    expect(buyPick(base(999), 3).ok).toBe(false);
    expect(buyPick(base(99999), 1).ok).toBe(false);
  });
  it('a Rubi melhora a picareta só até o ferro; o machado continua até ouro', () => {
    let g = addItem(addItem(base(5000), 'ore:cobre', 10).g, 'ore:ferro', 12).g;
    g = addItem(g, 'ore:ouro', 20).g;
    g = upgradeTool(upgradeTool(g, 'pick').g, 'pick').g;
    expect(toolLevel(g, 'pick')).toBe(2);
    expect(upgradeTool(g, 'pick').ok).toBe(false);
    expect(TOOL_LEVELS.length).toBe(4);
  });
  it('comprar minério da Rubi e revender nunca dá lucro', () => {
    Object.keys(ORES).forEach((id) => expect(rubiPrice(id)).toBeGreaterThan(priceOf(id.includes(':') ? id : `ore:${id}`)));
    // vende por 10% a menos do que vale (ametista, 20%), e comprar para revender nunca dá lucro
    expect(['ferro', 'cobre', 'ouro', 'ametista', 'raw:ametista'].map((id) => [rubiPrice(id), priceOf(id.includes(':') ? id : `ore:${id}`)])).toEqual([[30, 27], [18, 16], [80, 72], [600, 480], [480, 384]]);
    ['ferro', 'cobre', 'ouro', 'ametista'].forEach((id) => expect(rubiPrice(`raw:${id}`) + Math.min(ORES[id].refine, rubiPrice('carvao'))).toBeGreaterThanOrEqual(priceOf(id.includes(':') ? id : `ore:${id}`)));
    expect(countItem(buyOre(base(200), 'raw:ouro', 2).g, 'raw:ouro')).toBe(2);
    const g = buyOre(base(100), 'ferro', 2).g;
    expect([g.coins, countItem(g, 'ore:ferro')]).toEqual([100 - ORES.ferro.price * 2, 2]);
    expect(sellToRubi(g, 'ferro', 2).g.coins).toBe(g.coins + ORES.ferro.sell * 2);
    expect(sellToRubi(g, 'ouro', 1).ok).toBe(false);
  });
});
