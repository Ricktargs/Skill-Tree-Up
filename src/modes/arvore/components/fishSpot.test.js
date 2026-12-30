import { describe, expect, it } from "vitest";
import { SEA_WATER } from "./beach.js";
import { atShore, canFishAt, castDir } from "./fishSpot.js";
import { GROUND, LAKES } from "./pixelWorld.js";

const at = (x, y = GROUND, o = {}) => ({ where: "out", x, y, face: 1, ...o });
describe("onde dá para pescar", () => {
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
  it("em cima da água joga para onde olha; perto da margem, para a água", () => {
    const L = LAKES.campo;
    const mid = (L.x0 + L.x1) / 2;
    expect([castDir(at(mid), L), castDir(at(mid, GROUND, { face: -1 }), L)]).toEqual([1, -1]);
    expect([castDir(at(L.x0 + 20, GROUND, { face: -1 }), L), castDir(at(L.x1 - 20), L)]).toEqual([1, -1]);
  });
  it("o regador só enche na beira, não do alto", () => {
    const L = LAKES.campo;
    expect(atShore(at(L.x0 - 20), L)).toBe(true);
    expect(atShore(at(L.x0 + 300, GROUND - 45), L)).toBe(false);
  });
});
