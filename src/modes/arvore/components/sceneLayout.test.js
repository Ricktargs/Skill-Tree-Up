import { describe, expect, it } from "vitest";
import { BENCHES, GRID_OUT, GROUND, LAKES, SCENES, defaultSolid, groveTrees, mineX, millX } from "./pixelWorld.js";
import { FRUIT_OF } from "../lib/garden.js";

const KINDS = Object.keys(SCENES);
const solidAt = (kind, grid, x, y) => grid[Math.floor((y + GRID_OUT.oy) / 4) * GRID_OUT.cols + Math.floor(x / 4)];

describe("lugares da floresta, da praia e da ilha", () => {
  it("todas têm mina, madeireira, bancos, lago e árvores de várias frutas", () => {
    KINDS.forEach((kind) => {
      expect([mineX(kind), millX(kind), LAKES[kind].x0].every(Number.isFinite), kind).toBe(true);
      expect(BENCHES[kind].length, kind).toBe(BENCHES.campo.length);
      expect(new Set(groveTrees(kind).map((q) => FRUIT_OF[q.type])).size, kind).toBeGreaterThanOrEqual(4);
    });
  });
  it("tudo fica em chão firme e ao alcance", () => {
    KINDS.forEach((kind) => {
      const grid = defaultSolid("out", kind);
      const [a, b] = SCENES[kind].bounds;
      const on = [mineX(kind), millX(kind), ...BENCHES[kind], ...groveTrees(kind).map((q) => q.x)];
      on.forEach((x) => {
        expect(x > a && x < b, `${kind} ${x} dentro do mapa`).toBe(true);
        expect(Boolean(solidAt(kind, grid, x, GROUND + 2)), `${kind} ${x} no chão`).toBe(true);
        expect(x < LAKES[kind].x0 || x > LAKES[kind].x1, `${kind} ${x} fora do lago`).toBe(true);
      });
      // de ponta a ponta só o lago (que tem a ponte) abre o chão
      for (let x = a; x < b; x += 4) if (x < LAKES[kind].x0 - 8 || x > LAKES[kind].x1 + 8) expect(Boolean(solidAt(kind, grid, x, GROUND + 2)), `${kind} buraco em ${x}`).toBe(true);
    });
  });
  it("o coqueiro só nasce na praia, e dá coco", () => {
    const has = (kind) => groveTrees(kind).some((q) => q.type === "coqueiro");
    expect(KINDS.filter(has)).toEqual(["praia"]);
    expect(FRUIT_OF.coqueiro).toBe("food:coco");
  });
});
