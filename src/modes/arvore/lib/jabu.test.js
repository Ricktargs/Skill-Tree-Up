import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canStand, makeForest, newHunt, stepHunt } from "./hunt.js";
import { HIGH, NEAR, apart, call, canRide, feed, fly, inAir, leave, newJabu, ride, roomFor, spotNear, stepJabu } from "./jabu.js";
import { COLS, JABU, jabuSkin } from "../components/jabuFrames.js";
import { WHISTLE_ID, addItem, countItem, giveWhistle, itemInfo, loadGarden, priceOf } from "./garden.js";

const STOP = { x: 0, y: 0 };
const run = (J, p, M, s, inp = STOP) => {
  for (let i = 0; i < s * 60; i++) stepJabu(J, p, inp, 1 / 60, M);
};
const begin = (seed = 5) => {
  const M = makeForest(seed);
  return { M, J: newJabu(M), p: { x: M.start.x, y: M.start.y, dir: { x: 1, y: 0 }, face: 1 } };
};
const beside = (J, p) => Object.assign(p, { x: J.x + 60, y: J.y + 10 });

describe("Jabu, o Lobo-da-nuvem", () => {
  it("espera deitado num lugar livre, longe da entrada, em qualquer mata", () => {
    for (let s = 1; s <= 60; s++) {
      const { M, J, p } = begin(s);
      expect(roomFor(M, J.x, J.y)).toBe(true);
      expect(apart(J, p)).toBeGreaterThan(NEAR);
      run(J, p, M, 3);
      expect(J.st).toBe("deitado");
    }
  });
  it("levanta quando o personagem chega, cumprimenta uma vez e deita de novo quando ele vai embora", () => {
    const { M, J, p } = begin();
    const home = { ...p };
    beside(J, p);
    run(J, p, M, 0.2);
    expect(J.st).toBe("levantando");
    run(J, p, M, 3);
    expect([J.st, J.ev]).toEqual(["abanando", ["oi"]]);
    Object.assign(p, home);
    run(J, p, M, 4);
    expect(J.st).toBe("abanando");
    run(J, p, M, 3);
    expect(J.st).toBe("deitado");
  });
  it("só dá para subir de perto e com ele em pé", () => {
    const { M, J, p } = begin();
    expect(ride(J, p)).toBe(false);
    beside(J, p);
    expect(ride(J, p)).toBe(false);
    run(J, p, M, 2);
    expect(canRide(J, p)).toBe(true);
    expect(ride(J, p)).toBe(true);
    run(J, p, M, 1, { x: 1, y: 0 });
    expect([p.x, p.y]).toEqual([J.x, J.y]);
    expect(leave(J, p, M)).toBe(true);
    expect(canStand(M, p.x, p.y)).toBe(true);
  });
  it("no chão anda mais devagar que o personagem e não entra na mata fechada", () => {
    const { M, J, p } = begin();
    beside(J, p);
    run(J, p, M, 2);
    ride(J, p);
    const x = J.x;
    run(J, p, M, 1, { x: 1, y: 0 });
    expect(Math.abs(J.x - x)).toBeLessThan(80);
    for (const inp of [{ x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 1 }]) {
      run(J, p, M, 20, inp);
      expect(canStand(M, J.x, J.y)).toBe(true);
    }
  });
  it("voa por cima das árvores e sempre pousa num lugar livre", () => {
    for (let s = 1; s <= 25; s++) {
      const { M, J, p } = begin(s);
      beside(J, p);
      run(J, p, M, 2);
      ride(J, p);
      expect(fly(J, M)).toBe(true);
      run(J, p, M, 1);
      expect([J.st, J.alt]).toEqual(["voando", HIGH]);
      expect(leave(J, p, M)).toBe(false);
      run(J, p, M, 1 + (s % 6), { x: s % 2 ? 1 : -1, y: s % 3 ? -1 : 1 });
      fly(J, M);
      run(J, p, M, 14);
      expect(inAir(J)).toBe(false);
      expect(roomFor(M, J.x, J.y)).toBe(true);
      expect(leave(J, p, M)).toBe(true);
      expect(canStand(M, p.x, p.y)).toBe(true);
    }
  });
  it("o apito traz ele de qualquer lugar para perto, sem cair em cima do personagem", () => {
    for (let s = 1; s <= 25; s++) {
      const { M, J } = begin(s);
      const c = [M.start, M.lair, ...M.nooks][s % 5];
      const p = { ...spotNear(M, c.x, c.y), dir: { x: 1, y: 0 }, face: 1 };
      expect(call(J, p, M)).toBe(true);
      run(J, p, M, 25);
      expect(J.st).toBe("abanando");
      expect(apart(J, p)).toBeGreaterThan(50);
      expect(apart(J, p)).toBeLessThan(200);
    }
  });
  it("apitar de novo no meio do caminho muda para onde ele vai, e montado o apito não faz nada", () => {
    const { M, J, p } = begin(9);
    call(J, p, M);
    run(J, p, M, 3);
    Object.assign(p, spotNear(M, M.lair.x, M.lair.y));
    call(J, p, M);
    run(J, p, M, 25);
    expect(apart(J, p)).toBeLessThan(200);
    Object.assign(p, { x: J.x + 20, y: J.y });
    expect(ride(J, p)).toBe(true);
    expect(call(J, p, M)).toBe(false);
  });
  it("come jabuticaba só de perto e em pé, uma de cada vez", () => {
    const { M, J, p } = begin();
    expect(feed(J, p)).toBe(false);
    beside(J, p);
    expect(feed(J, p)).toBe(false);
    run(J, p, M, 2);
    expect(feed(J, p)).toBe(true);
    expect(feed(J, p)).toBe(false);
    run(J, p, M, 1.5);
    expect(feed(J, p)).toBe(true);
    ride(J, p);
    run(J, p, M, 3);
    expect(feed(J, p)).toBe(false);
  });
  it("deitado e chamado de perto, só levanta", () => {
    const { M, J, p } = begin();
    beside(J, p);
    call(J, p, M);
    const at = [J.x, J.y];
    run(J, p, M, 3);
    expect([J.x, J.y, J.st]).toEqual([...at, "abanando"]);
  });
  it("o passeio continua igual quando o personagem está a pé", () => {
    const S = newHunt({ perks: { life: 120, attack: 18, speed: 1, swing: 1, shot: 1 }, hunt: null, seed: 3, fight: false });
    const J = newJabu(S.map);
    const x = S.hero.x;
    for (let i = 0; i < 60; i++) {
      stepHunt(S, { x: 1, y: 0, hold: [] }, 1 / 60);
      stepJabu(J, S.hero, { x: 1, y: 0 }, 1 / 60, S.map);
    }
    expect(S.hero.x).toBeGreaterThan(x + 50);
  });
  it("as folhas da pasta têm o tamanho que o jogo espera, com um assento por quadro", () => {
    for (const [id, A] of Object.entries(JABU)) {
      const b = readFileSync(`public/skins/${jabuSkin(id)}`);
      expect([id, b.readUInt32BE(16), b.readUInt32BE(20)]).toEqual([id, A.w * COLS, A.h * Math.ceil(A.n / COLS)]);
      expect(A.seat.length).toBe(A.n);
    }
  });
  it("ele dá um apito só; com a bolsa cheia, vai para o baú", () => {
    const g = giveWhistle(loadGarden()).g;
    expect(countItem(g, WHISTLE_ID)).toBe(1);
    expect(giveWhistle(g).ok).toBe(false);
    expect([itemInfo(WHISTLE_ID).kind, priceOf(WHISTLE_ID)]).toEqual(["whistle", 0]);
    let full = loadGarden();
    full = { ...full, inv: full.inv.map((q) => q || { id: "wood:ipe", n: 1 }) };
    if (!addItem(full, WHISTLE_ID, 1).ok) expect(giveWhistle(full).g.chest[WHISTLE_ID]).toBe(1);
    expect(giveWhistle(giveWhistle(full).g).ok).toBe(false);
  });
});
