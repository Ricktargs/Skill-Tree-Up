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
    NPCS.filter((n) => !n.flies).forEach((n, i) => {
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
  it("as fadas passam metade do tempo no andar e metade voando pela vila toda", () => {
    const fairies = NPCS.filter((n) => n.flies);
    expect(fairies.map((n) => n.id)).toEqual(["florina", "melissa", "zefiro"]);
    fairies.forEach((n, i) => {
      const rand = rng(i + 3);
      const s = startNpc(n, i, rand);
      const box = [1e9, -1e9, 1e9, -1e9];
      const floors = new Set();
      let air = 0;
      let still = 0;
      let wrong = 0;
      const N = 60 * 60 * 20;
      for (let k = 0; k < N; k++) {
        const { x, y } = s;
        const was = s.air;
        stepNpc(n, s, 1 / 20, () => false, rand);
        wrong += Math.hypot(s.x - x, s.y - y) > 6 || Boolean(s.ride) || !Number.isFinite(s.x + s.y);
        if (s.air) {
          air++;
          still += s.air.hover > 0;
          box[0] = Math.min(box[0], s.x); box[1] = Math.max(box[1], s.x); box[2] = Math.min(box[2], s.y); box[3] = Math.max(box[3], s.y);
        } else {
          if (was) floors.add(s.floor);
          wrong += s.y !== (s.floor === "chao" ? GROUND : DECKS.find((d) => d.id === s.floor).y);
        }
      }
      expect(wrong, n.id).toBe(0);
      expect(air / N).toBeGreaterThan(0.45);
      expect(air / N).toBeLessThan(0.55);
      expect(still / air).toBeGreaterThan(0.05);
      expect(floors.size).toBeGreaterThan(6);
      expect([box[0] < 160, box[1] > 1360, box[2] < -640, box[3] > 100]).toEqual([true, true, true, true]);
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
