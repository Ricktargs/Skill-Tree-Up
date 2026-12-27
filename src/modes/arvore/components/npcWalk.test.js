import { describe, expect, it } from "vitest";
import { GROUND } from "./pixelWorld.js";
import { pathTo, rangeOf, startNpc, stepNpc } from "./npcWalk.js";
import { DECKS } from "./villageLayout.js";
import { NPCS } from "./villageWorld.js";

const rng = (a) => () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646;

describe("passeio dos moradores", () => {
  it("de qualquer andar dá para chegar em qualquer outro", () => {
    ["chao", ...DECKS.map((d) => d.id)].forEach((a) => ["chao", ...DECKS.map((d) => d.id)].forEach((b) => expect(pathTo(a, b), `${a} > ${b}`).not.toBe(null)));
  });
  it("sobem e descem pelos caminhos, sempre pisando num andar, e olham para onde andam", () => {
    NPCS.forEach((n, i) => {
      const rand = rng(i + 7);
      const s = startNpc(n, i, rand);
      const floors = new Set();
      const kinds = new Set();
      let home = 0;
      let wrong = 0; // de costas, pulando ou fora do piso
      for (let k = 0; k < 60 * 60 * 20; k++) {
        const was = s.x;
        stepNpc(n, s, 1 / 20, () => false, rand);
        if (Math.abs(s.x - was) > 0.05 && s.moving) wrong += Math.sign(s.x - was) !== s.dir;
        wrong += Math.abs(s.x - was) >= 8;
        if (s.ride) kinds.add(s.ride.ride ? s.ride.ride.kind : "bridge");
        else {
          wrong += s.y !== (s.floor === "chao" ? GROUND : DECKS.find((d) => d.id === s.floor).y);
          floors.add(s.floor);
          if (s.floor === s.home) home++;
        }
      }
      expect(wrong, n.id).toBe(0);
      if (n.stay) expect([...floors]).toEqual([s.home]);
      else {
        expect(floors.size, n.id).toBeGreaterThan(4);
        expect(kinds.size, n.id).toBeGreaterThan(3);
        expect(home, n.id).toBeGreaterThan(5000);
      }
      expect(rangeOf(n, { ...s, floor: s.home })).toEqual([n.x0, n.x1]);
    });
  });
  it("espera a vez quando o cesto está ocupado", () => {
    const n = { id: "x", x0: 200, x1: 300, speed: 20 };
    const s = { ...startNpc(n, 0), trip: pathTo("chao", "bl").slice(0, 1) };
    const cable = Boolean(s.trip[0].link.ride?.cable);
    expect(cable).toBe(true);
    for (let k = 0; k < 400; k++) stepNpc(n, s, 1 / 20, () => true);
    expect([s.ride, s.floor]).toEqual([null, "chao"]);
    // depois de chegar ele pode passear de novo: basta ter chegado
    for (let k = 0; k < 400 && s.floor !== "bl"; k++) stepNpc(n, s, 1 / 20);
    expect(s.floor).toBe("bl");
  });
});
