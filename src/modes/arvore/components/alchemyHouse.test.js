import { expect, it } from "vitest";
import { BREW_SPOT, SELL_SPOT, newAlchemist, stepAlchemist } from "./alchemyHouse.js";

it("o Traceiro mexe no caldeirão, se assusta e corre até a bancada", () => {
  const s = newAlchemist();
  expect(s.x).toBe(BREW_SPOT);
  const did = [];
  for (let i = 0; i < 60 * 6; i++) {
    const r = stepAlchemist(s, 1 / 60);
    if (r) did.push(r);
  }
  expect(did).toEqual(["toss", "toss", "alert", "ready"]);
  expect(s.mode).toBe("sell");
  expect(s.x).toBe(SELL_SPOT);
});
