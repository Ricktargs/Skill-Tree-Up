import { describe, expect, it } from "vitest";
import { WALL_HIT, minePath, stepMiner } from "./minerWalk.js";
import { FT } from "./trees.js";
import { ZONE_START, oreInLevel, ORE_SPOTS, rubiShop, zoneIn, zoneSolid } from "./zonesWorld.js";

const rng = (a) => () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646;

describe("mineiros da mina", () => {
  [1, 2, 3].forEach((level) => {
    const solid = (c, r) => zoneSolid("mine", c, r, { level, mined: [] });
    it(`nível ${level}: o Tião bate nas paredes sem atravessar nada`, () => {
      const zone = zoneIn(level);
      const s = {};
      const rand = rng(level + 3);
      let hits = 0;
      let wrong = 0;
      for (let k = 0; k < 20 * 60 * 10; k++) {
        const was = [s.x, s.y];
        if (stepMiner(s, 1 / 20, { zone, solid, rand }) === WALL_HIT) {
          hits++;
          wrong += s.c !== (s.dir === "left" ? zone.c0 : zone.c1);
        }
        wrong += solid(Math.floor(s.x / FT), Math.floor(s.y / FT));
        if (k) wrong += Math.hypot(s.x - was[0], s.y - was[1]) > 3;
      }
      expect(wrong).toBe(0);
      expect(hits).toBeGreaterThan(40);
    });
    it(`nível ${level}: dá para andar da saída até o balcão da Rubi`, () => {
      const M = rubiShop(level);
      const front = [M.c1 + 1, M.r1];
      // colada no canto de baixo, à esquerda, e sem minério embaixo dela
      expect([M.c0, M.r1]).toEqual([zoneIn(level).c0, zoneIn(level).r1]);
      expect(ORE_SPOTS.some((s) => oreInLevel(s, level) && s.c <= M.c1 + 1 && s.r >= M.r0)).toBe(false);
      expect(solid(...front)).toBe(false);
      expect(minePath([Math.floor(ZONE_START.x / FT), 24], front, solid)).not.toBe(null);
      expect(solid(M.c0, M.r1)).toBe(true);
    });
  });
});
