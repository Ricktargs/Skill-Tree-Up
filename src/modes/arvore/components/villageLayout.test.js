import { describe, expect, it } from "vitest";
import { GROUND, TILE } from "./pixelWorld.js";
import { BRIDGES, DECKS, GRID_VILLAGE, RIDES, cableK, rideAt, rideLength, villageSolid } from "./villageLayout.js";

const grid = villageSolid();
const solid = (x, y) => grid[Math.floor((y + GRID_VILLAGE.oy) / TILE) * GRID_VILLAGE.cols + Math.floor(x / TILE)] === 1;
const free = (x, y) => {
  for (let h = 2; h <= 36; h += 4) for (const dx of [-7, 6]) if (solid(x + dx, y - h)) return false;
  return true;
};

describe("vila na árvore", () => {
  it("todo caminho começa e termina em cima de um piso, com espaço para ficar em pé", () => {
    RIDES.forEach((R) => {
      [R.pts[0], R.pts[R.pts.length - 1]].forEach(([x, y]) => {
        expect(solid(x, y + 1), `${R.id} piso em ${x},${y}`).toBe(true);
        expect(free(x, y), `${R.id} livre em ${x},${y}`).toBe(true);
      });
    });
  });
  it("as pontes não têm degrau maior que 1 bloco", () => {
    BRIDGES.forEach((B) => {
      let last = null;
      for (let x = B.x0 - 2; x <= B.x1 + 2; x += TILE) {
        let y = Math.min(B.y0, B.y1) - 8;
        while (!solid(x, y) && y < GROUND) y += TILE;
        if (last !== null) expect(Math.abs(y - last)).toBeLessThanOrEqual(TILE);
        last = y;
      }
    });
  });
  it("dá para chegar em todos os andares a partir do chão", () => {
    const at = ([x, y]) => (y === GROUND ? "chao" : DECKS.find((d) => d.y === y && x >= d.x0 && x <= d.x1).id);
    const links = [...RIDES.map((R) => [at(R.pts[0]), at(R.pts[R.pts.length - 1])]), ...BRIDGES.map((B) => [at([B.x0, B.y0]), at([B.x1, B.y1])])];
    const seen = new Set(["chao"]);
    for (let i = 0; i < 20; i++) links.forEach(([a, b]) => (seen.has(a) || seen.has(b)) && seen.add(a) && seen.add(b));
    DECKS.forEach((d) => expect(seen.has(d.id), d.id).toBe(true));
  });
  it("o passeio vai de uma ponta à outra e a cabine acompanha", () => {
    RIDES.forEach((R) => {
      const end = rideAt(R, rideLength(R));
      const [x, y] = R.pts[R.pts.length - 1];
      expect(end.x).toBeCloseTo(x);
      expect(end.y).toBeCloseTo(y);
      if (R.cable) {
        expect(cableK(R, 0)).toBe(0);
        expect(cableK(R, rideLength(R))).toBe(1);
      }
    });
  });
});
