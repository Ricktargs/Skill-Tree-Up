import { describe, expect, it } from "vitest";
import { newHop, pressHop, stepHop } from "./hop.js";

const perks = { jump: 1, leap: 1, wings: 9, float: false };
const run = (h, s, p = perks, fairy = false) => {
  let top = 0;
  for (let i = 0; i < s * 60; i++) {
    stepHop(h, 1 / 60, p, fairy);
    top = Math.max(top, h.z);
  }
  return top;
};
describe("pulo na mata", () => {
  it("sobe, desce e pula de novo só depois de pousar", () => {
    const h = newHop();
    pressHop(h);
    expect(stepHop(h, 1 / 60, perks)).toBe("jump");
    run(h, 0.1);
    pressHop(h);
    expect(stepHop(h, 1 / 60, perks)).toBe(null);
    expect(run(h, 1)).toBeGreaterThan(12);
    expect(h.z).toBe(0);
  });
  it("a fada segura para decolar, bate as asas e plana", () => {
    const h = newHop();
    pressHop(h);
    expect(run(h, 0.3, perks, true)).toBe(0);
    expect(run(h, 0.5, perks, true)).toBeGreaterThan(5);
    pressHop(h);
    expect(run(h, 0.3, perks, true)).toBeGreaterThan(20);
    h.held = false;
    run(h, 5, perks, true);
    expect(h.z).toBe(0);
  });
  it("com a poção de flutuação, segurar deixa quase parado no ar", () => {
    const h = newHop();
    pressHop(h);
    run(h, 1, { ...perks, float: true });
    expect(h.z).toBeGreaterThan(8);
    h.held = false;
    run(h, 1, { ...perks, float: true });
    expect(h.z).toBe(0);
  });
});
