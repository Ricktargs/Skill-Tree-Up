import { describe, expect, it } from "vitest";
import { BENCHES, GRID_OUT, GROUND, LAKES, SCENES, defaultSolid, groveTrees, shopX } from "./pixelWorld.js";
import { FT, bedIndex, farmLayout, farmSolid, isWell } from "./farmWorld.js";
import { FRUIT_OF } from "../lib/garden.js";

const KINDS = Object.keys(SCENES);
const solidAt = (kind, grid, x, y) => grid[Math.floor((y + GRID_OUT.oy) / 4) * GRID_OUT.cols + Math.floor(x / 4)];

describe("lugares da floresta, da praia e da ilha", () => {
  it("todas têm loja, bancos, lago e árvores de várias frutas", () => {
    KINDS.forEach((kind) => {
      expect([shopX(kind), LAKES[kind].x0].every(Number.isFinite), kind).toBe(true);
      expect(BENCHES[kind].length, kind).toBeGreaterThanOrEqual(2);
      expect(new Set(groveTrees(kind).map((q) => FRUIT_OF[q.type])).size, kind).toBeGreaterThanOrEqual(4);
    });
  });
  it("tudo fica em chão firme e ao alcance", () => {
    KINDS.forEach((kind) => {
      const grid = defaultSolid("out", kind);
      const [a, b] = SCENES[kind].bounds;
      const on = [shopX(kind), ...BENCHES[kind], ...groveTrees(kind).map((q) => q.x)];
      on.forEach((x) => {
        expect(x > a && x < b, `${kind} ${x} dentro do mapa`).toBe(true);
        expect(Boolean(solidAt(kind, grid, x, GROUND + 2)), `${kind} ${x} no chão`).toBe(true);
        expect(x < LAKES[kind].x0 || x > LAKES[kind].x1, `${kind} ${x} fora do lago`).toBe(true);
      });
      // de ponta a ponta só o lago abre o chão
      for (let x = a; x < b; x += 4) if (x < LAKES[kind].x0 - 8 || x > LAKES[kind].x1 + 8) expect(Boolean(solidAt(kind, grid, x, GROUND + 2)), `${kind} buraco em ${x}`).toBe(true);
    });
  });
  it("o coqueiro só nasce na praia, e dá coco", () => {
    const has = (kind) => groveTrees(kind).some((q) => q.type === "coqueiro");
    expect(KINDS.filter(has)).toEqual(["praia"]);
    expect(FRUIT_OF.coqueiro).toBe("food:coco");
  });
});

describe("pomar da horta", () => {
  it("cresce com o nível, fecha só o quadradinho do tronco e não fica em cima de nada", () => {
    expect([1, 2, 3].map((lv) => farmLayout(lv).trees.length)).toEqual([26, 40, 58]);
    [1, 2, 3].forEach((lv) =>
      farmLayout(lv).trees.forEach(({ c, r, type }) => {
        expect(FRUIT_OF[type], type).toBeTruthy();
        expect([farmSolid(c, r, lv), farmSolid(c, r + 1, lv), bedIndex(c, r, lv), isWell(c, r, lv)]).toEqual([true, false, -1, false]);
      })
    );
  });
  it("de todo lado de cada tronco dá para chegar andando desde a porteira", () => {
    [1, 2, 3].forEach((lv) => {
      const { start, trees, cols, rows } = farmLayout(lv);
      const seen = new Set();
      const go = [[Math.floor(start.x / FT), Math.floor((start.y - 4) / FT)]];
      while (go.length) {
        const [c, r] = go.pop();
        if (c < 0 || r < 0 || c >= cols || r >= rows || seen.has(`${c},${r}`) || farmSolid(c, r, lv)) continue;
        seen.add(`${c},${r}`);
        go.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]);
      }
      trees.forEach(({ c, r }) => expect(seen.has(`${c},${r + 1}`), `${lv}: ${c},${r}`).toBe(true));
    });
  });
});
