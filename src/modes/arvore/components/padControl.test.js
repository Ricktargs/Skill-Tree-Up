import { describe, expect, it } from "vitest";
import { edgePull, flick, nextSpot, stick } from "./padControl.js";

describe("controle de Xbox", () => {
  it("a folga do analógico não anda, e no fundo chega em 1", () => {
    expect(stick(0.1, -0.12)).toEqual({ x: 0, y: 0 });
    expect(stick(1, 0).x).toBeCloseTo(1);
    const d = stick(0.8, 0.8);
    expect(Math.hypot(d.x, d.y)).toBeCloseTo(1);
  });
  it("dois toques no analógico para o mesmo lado correm até soltar", () => {
    const run = (...steps) => {
      const F = { out: false, run: false, t: -1e9, x: 0, y: 0 };
      return steps.map(([x, y, t]) => flick(F, x, y, t));
    };
    expect(run([1, 0, 0], [0, 0, 100], [1, 0, 200], [0.8, 0.2, 900], [0, 0, 950], [1, 0, 1900])).toEqual([false, false, true, true, false, false]);
    expect(run([1, 0, 0], [0, 0, 100], [-1, 0, 200])).toEqual([false, false, false]);
    expect(run([1, 0, 0], [0, 0, 100], [1, 0, 600])).toEqual([false, false, false]);
  });
  it("na beirada da lista ela rola, no meio fica parada", () => {
    expect(edgePull(200, 100, 400)).toBe(0);
    expect(edgePull(400, 100, 400)).toBe(1);
    expect(edgePull(100, 100, 400)).toBe(-1);
    expect(edgePull(377, 100, 400)).toBeCloseTo(0.5);
    expect(edgePull(900, 100, 400)).toBe(1);
  });
  it("as setas pulam para o botão alinhado naquela direção", () => {
    const list = [{ id: "perto-torto", x: 40, y: 60 }, { id: "alinhado", x: 90, y: 2 }, { id: "atras", x: -50, y: 0 }];
    expect(nextSpot({ x: 0, y: 0 }, list, 1, 0).id).toBe("alinhado");
    expect(nextSpot({ x: 0, y: 0 }, list, -1, 0).id).toBe("atras");
    expect(nextSpot({ x: 0, y: 0 }, list, 0, -1)).toBe(null);
  });
});
