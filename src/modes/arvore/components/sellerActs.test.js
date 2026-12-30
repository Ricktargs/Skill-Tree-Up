import { expect, it } from "vitest";
import { ACTS, newAct, nextAct, stepAct } from "./sellerActs.js";

const run = (s, secs) => {
  const did = [];
  for (let i = 0; i < 60 * secs; i++) {
    const r = stepAct(s, 1 / 60);
    if (r) did.push(r);
  }
  return did;
};
it("come, vê você, engole tudo e pula para trás do balcão", () => {
  const s = newAct("eat", 260);
  expect(run(s, 9).filter((q) => q !== "bite")).toEqual(["alert", "gulp", "jump", "land", "ready"]);
  expect([s.mode, s.x, s.up]).toEqual(["sell", 260, 0]);
});
it("faz malabarismo, se assusta e pega o último na boca", () => {
  expect(run(newAct("juggle", 260), 8).filter((q) => q !== "throw")).toEqual(["alert", "drop", "drop", "catch", "ready"]);
});
it("cochila no balcão e acorda no lugar dele", () => {
  const s = newAct("nap", 260);
  expect(run(s, 8)).toEqual(["alert", "ready"]);
  expect([s.mode, s.up]).toEqual(["sell", 0]);
});
it("se você chamar, ele vê na hora", () => {
  ACTS.forEach((kind) => {
    const s = newAct(kind, 260);
    s.seen = true;
    expect(stepAct(s, 1 / 60)).toBe("alert");
  });
});
it("a primeira cena é a do lanche e nunca repete a última", () => {
  expect(nextAct(null)).toBe("eat");
  ACTS.forEach((k) => [0, 0.5, 0.99].forEach((r) => expect(nextAct(k, () => r)).not.toBe(k)));
});
