import { describe, expect, it } from "vitest";
import { bridgeBefore, bridgeDrop, bridgeJump, bridgeLand, bridgeWalk, deckY, spanOf } from "./lakeBridge.js";
import { GROUND, LAKES } from "./pixelWorld.js";

const L = LAKES.campo;
const [a, b] = spanOf(L);
const mid = (a + b) / 2;
describe("ponte do lago", () => {
  it("começa no chão, sobe arredondada e fica quase reta no meio", () => {
    expect([deckY(L, a), deckY(L, b)]).toEqual([GROUND, GROUND]);
    const slope = (x) => Math.abs(deckY(L, x + 1) - deckY(L, x));
    expect(slope(a)).toBeGreaterThan(0.4);
    expect(slope(mid - 60)).toBeLessThan(0.03);
  });
  it("sem pular, passa direto; pulando perto da margem, anda por ela", () => {
    const p = { x: a - 20, y: GROUND, vy: 0 };
    p.x = a + 5;
    bridgeBefore(p, L, 0.016);
    expect(Boolean(p.bridge)).toBe(false);
    p.x = a - 20;
    bridgeJump(p, L);
    p.x = a + 5;
    bridgeBefore(p, L, 0.016);
    expect(p.bridge).toBe(true);
    p.x = mid;
    bridgeWalk(p, L);
    expect(p.y).toBeCloseTo(deckY(L, mid));
    p.x = b + 2;
    bridgeWalk(p, L);
    expect([p.bridge, p.y]).toEqual([false, GROUND]);
  });
  it("cai de cima e pousa; duas vezes para baixo atravessa", () => {
    const y = deckY(L, mid);
    const p = { x: mid, y: y + 2, vy: 100 };
    expect(bridgeLand(p, L, y - 3)).toBe(true);
    expect(bridgeDrop(p)).toBe(true);
    const y0 = p.y;
    p.y += 3;
    expect(bridgeLand(p, L, y0)).toBe(false);
    // de baixo para cima (salto na água) não prende
    expect(bridgeLand({ x: mid, y, vy: 50, leap: true }, L, y - 5)).toBe(false);
  });
});
