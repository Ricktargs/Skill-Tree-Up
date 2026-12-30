import { expect, it } from "vitest";
import { drawPalm, palmShift, palmWind } from "./palmPose.js";

it("com vento, o pé não sai do lugar e nenhuma fileira some", () => {
  for (let t = 0; t < 20; t++) {
    expect(palmShift(0, 1, t)).toBe(0);
    const rows = [];
    drawPalm({ drawImage: (_, sx, sy, w, n, dx, dy) => { for (let k = 0; k < n; k++) rows.push(dy + k); } }, { width: 116, height: 140 }, 50, 100, 1, t);
    expect(rows.sort((a, b) => a - b)).toEqual(Array.from({ length: 140 }, (_, k) => k - 36));
  }
});
it("o vento é raro", () => {
  const n = Array.from({ length: 20000 }, (_, i) => palmWind(i)).filter((v) => v > 0.05).length / 20000;
  expect(n).toBeGreaterThan(0.02);
  expect(n).toBeLessThan(0.14);
});
