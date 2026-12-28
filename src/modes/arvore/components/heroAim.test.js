import { describe, expect, it } from "vitest";
import { aimAt, aimGap, aiming, sideShot } from "./heroAim.js";

const hero = (o = {}) => ({ x: 100, face: 1, fdir: "down", ...o });
describe("mira das setas do controle", () => {
  it("vista de cima: vira para as quatro direções e soltar mantém a mira", () => {
    const p = hero();
    const go = (x, y) => (aimAt(p, x, y, true), p.fdir);
    expect([go(1, 0), go(0, -1), go(-1, 0), go(0, 1)]).toEqual(["right", "up", "left", "down"]);
    expect(aiming(p, true)).toBe(true);
    expect([go(0, 0), aiming(p, true), p.face]).toEqual(["down", false, -1]);
  });
  it("duas setas juntas não ficam trocando", () => {
    const p = hero({ fdir: "up" });
    aimAt(p, 1, -1, true);
    expect(p.fdir).toBe("up");
    p.fdir = "right";
    aimAt(p, 1, -1, true);
    expect(p.fdir).toBe("right");
  });
  it("de lado: vira o corpo, e o tiro sai reto, para o alto ou na diagonal", () => {
    const p = hero();
    aimAt(p, -1, 0, false);
    expect([p.face, sideShot(p)]).toEqual([-1, [-1, 0]]);
    aimAt(p, 0, -1, false);
    expect(sideShot(p)).toEqual([0, -1]);
    aimAt(p, 1, -1, false);
    expect(sideShot(p)[0]).toBeCloseTo(0.707);
    aimAt(p, 0, 1, false);
    expect(sideShot(p)).toEqual([1, 0]); // no chão não atira para baixo
    expect(sideShot({ ...p, air: true })).toEqual([0, 1]);
  });
  it("nadando ou ocupado não vira", () => {
    const p = hero({ swim: true });
    aimAt(p, -1, 0, false);
    expect([p.face, aiming(p, false)]).toEqual([1, false]);
    const q = hero({ busy: true });
    aimAt(q, -1, 0, true);
    expect(q.fdir).toBe("down");
  });
  it("entre dois vasos ganha o do lado da mira; sem mira, o mais perto", () => {
    const p = hero();
    expect(aimGap(p, 95)).toBeLessThan(aimGap(p, 115));
    aimAt(p, 1, 0, false);
    expect(aimGap(p, 95)).toBeGreaterThan(aimGap(p, 115));
  });
});
