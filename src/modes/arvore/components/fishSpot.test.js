import { describe, expect, it } from "vitest";
import { SEA_WATER } from "./beach.js";
import { atShore, canFishAt, castDir } from "./fishSpot.js";
import { deckY, spanOf } from "./lakeBridge.js";
import { GROUND, LAKES } from "./pixelWorld.js";

const at = (x, y = GROUND, o = {}) => ({ where: "out", x, y, face: 1, ...o });
describe("onde dá para pescar", () => {
  it("na ponte inteira, nos três cenários", () => {
    Object.values(LAKES).forEach((L) => {
      const [a, b] = spanOf(L);
      for (let x = a; x <= b; x += 5) expect(canFishAt(at(x, deckY(L, x), { bridge: true }), L)).toBe(true);
    });
  });
  it("na margem e no trapiche sim; longe, nadando ou no ar não", () => {
    const L = LAKES.campo;
    expect(canFishAt(at(L.x0 - 60), L)).toBe(true);
    expect(canFishAt(at(L.x1 + 100), L)).toBe(true);
    expect(canFishAt(at(300), SEA_WATER)).toBe(true);
    expect(canFishAt(at(L.x0 - 200), L)).toBe(false);
    expect(canFishAt(at(L.x0 + 200, GROUND, { swim: true }), L)).toBe(false);
    expect(canFishAt(at(L.x0 + 200, GROUND - 40, { air: true }), L)).toBe(false);
    expect(canFishAt(at(300), null)).toBe(false);
  });
  it("no meio da ponte joga para onde olha; perto da margem, para a água", () => {
    const L = LAKES.campo;
    const mid = (L.x0 + L.x1) / 2;
    expect([castDir(at(mid), L), castDir(at(mid, GROUND, { face: -1 }), L)]).toEqual([1, -1]);
    expect([castDir(at(L.x0 + 20, GROUND, { face: -1 }), L), castDir(at(L.x1 - 20), L)]).toEqual([1, -1]);
  });
  it("o regador só enche na beira, não em cima da ponte", () => {
    const L = LAKES.campo;
    expect(atShore(at(L.x0 - 20), L)).toBe(true);
    expect(atShore(at(L.x0 + 300, deckY(L, L.x0 + 300)), L)).toBe(false);
  });
});
