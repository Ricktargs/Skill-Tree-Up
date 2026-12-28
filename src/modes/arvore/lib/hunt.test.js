import { describe, expect, it } from "vitest";
import { COOLDOWN, LAMP, MAP_W, MOBS, POWERS, POWER_IDS, UPGRADE_IDS, UP_MAX, addMob, bankHunt, buyUpgrade, canStand, clearLine, cleanHunt, depthOf, flowTo, hurtHero, hurtMob, makeForest, newHunt, placeOf, rollCards, setTier, stepHunt, takeCard, topTier, undoUpgrade, upCost, castSkill } from "./hunt.js";

const perks = { life: 120, attack: 18, speed: 1, swing: 1, shot: 1 };
const begin = (more = {}) => newHunt({ perks, seed: 7, ...more });
const still = { x: 0, y: 0 };
const run = (S, s, inp = still) => { for (let i = 0; i < s * 60; i++) stepHunt(S, inp, 1 / 60); };

describe("mapa da mata", () => {
  it.each([1, 11, 21, 31])("em qualquer sorteio dá para ir da entrada até a toca e aos cantos (mapas de %i em diante)", (from) => {
    for (let seed = from; seed < from + 10; seed++) {
      const M = makeForest(seed);
      const D = flowTo(M, M.start);
      for (const c of [...M.main, ...M.nooks]) {
        expect(canStand(M, c.x, c.y)).toBe(true);
        expect(D[Math.floor(c.y / 30) * (MAP_W / 30) + Math.floor(c.x / 30)]).toBeGreaterThanOrEqual(0);
      }
    }
  });
  it("a fundura vai de 0 a 1 e a toca tem nome próprio", () => {
    const M = makeForest(3);
    expect(depthOf(M, M.start)).toBe(0);
    expect(depthOf(M, M.lair)).toBe(1);
    expect(placeOf(M, M.start)).toBe(0);
    expect(placeOf(M, M.lair)).toBe(3);
  });
});

describe("caçada", () => {
  it("os mobs aparecem, chegam perto e machucam quem fica parado", () => {
    const S = begin();
    run(S, 45);
    expect(S.hero.hp).toBeLessThan(S.hero.max);
  });
  it("a lamparina acaba com a caçada e guarda tudo", () => {
    const S = begin();
    S.lamp = 0.5;
    S.got = { raiz: 9, brasa: 4, flor: 1 };
    run(S, 1);
    expect(S.over).toBe("lamparina");
    expect(bankHunt({ hunt: null }, S).g.hunt.ess).toEqual({ raiz: 9, brasa: 4, flor: 1 });
  });
  it("cair perde metade das essências", () => {
    const S = begin();
    S.got = { raiz: 9, brasa: 4, flor: 1 };
    hurtHero(S, 9999);
    expect(S.over).toBe("morte");
    expect(bankHunt({ hunt: null }, S).g.hunt.ess).toEqual({ raiz: 4, brasa: 2, flor: 0 });
  });
  it("o tiro segue o inimigo mais perto e derruba", () => {
    const S = begin();
    S.spawnAt = 999;
    const m = addMob(S, "corca", S.hero.x + 120, S.hero.y);
    m.hp = 20;
    run(S, 3, { x: 0, y: 0, hold: [2] });
    expect(S.kills).toBe(1);
  });
  it("cada tecla tem o tempo de espera dela", () => {
    const S = begin();
    expect(castSkill(S, 5)).toBe(true);
    expect(castSkill(S, 5)).toBe(false);
    expect(S.cd[5]).toBe(COOLDOWN[5]);
    expect(S.hero.shield).toBe(36);
    hurtHero(S, 10);
    expect(S.hero.hp).toBe(S.hero.max);
  });
  it("as raízes prendem e o golpe de perto corta os orbes", () => {
    const S = begin();
    const m = addMob(S, "boi", S.hero.x + 60, S.hero.y);
    S.target = m;
    castSkill(S, 3);
    expect(m.root).toBeGreaterThan(1);
    S.foes.push({ kind: "orbe", x: S.hero.x + 20, y: S.hero.y, t: 0, life: 9, r: 9 });
    castSkill(S, 1);
    expect(S.foes.length).toBe(0);
  });
  it("a esquiva não deixa levar dano", () => {
    const S = begin();
    castSkill(S, 4);
    expect(hurtHero(S, 50)).toBe(false);
    expect(S.hero.hp).toBe(S.hero.max);
  });
  it("subir de nível para o jogo até escolher 1 de 3 poderes", () => {
    const S = begin();
    for (let i = 0; i < 3; i++) hurtMob(S, addMob(S, "boi", S.hero.x + 90, S.hero.y), 9999, S.hero);
    expect(S.level).toBe(2);
    run(S, 0.1);
    expect(new Set(S.cards).size).toBe(3);
    const t = S.t;
    run(S, 1);
    expect(S.t).toBe(t);
    takeCard(S, 1);
    expect(S.cards).toBe(null);
    run(S, 0.1);
    expect(S.t).toBeGreaterThan(t);
  });
  it("nunca oferece um poder que já está no máximo", () => {
    const S = begin();
    POWER_IDS.forEach((id) => (S.pw[id] = POWERS[id].max));
    delete S.pw.ima;
    expect(rollCards(S)).toEqual(["ima"]);
  });
  it("o Cernudo cura quem está machucado", () => {
    const S = begin();
    S.spawnAt = 999;
    const p = S.hero;
    const boi = addMob(S, "boi", p.x + 100, p.y);
    const xama = addMob(S, "cernudo", p.x + 150, p.y);
    boi.hp = 20;
    boi.root = 99;
    boi.wait = 99;
    xama.wait = 0;
    run(S, 2.6);
    expect(boi.hp).toBeGreaterThan(20);
  });
  it("derrubar a Galhada ganha a caçada e abre a mata mais funda", () => {
    const S = begin();
    run(S, 0.1);
    expect(S.boss.st).toBe("sleep");
    hurtMob(S, S.boss, 1e6, S.hero);
    run(S, 5.2);
    expect(S.over).toBe("vitoria");
    expect(S.got.flor).toBe(14);
    const g = bankHunt({ hunt: null }, S).g;
    expect(topTier(g.hunt)).toBe(2);
    expect(setTier(g, 9).g.hunt.tier).toBe(2);
  });
  it("aguenta uma caçada inteira andando sem travar ninguém dentro das árvores", () => {
    const S = begin({ seed: 21 });
    S.hero.max = S.hero.hp = 1e6;
    let k = 0;
    for (let i = 0; i < LAMP * 60 && !S.over; i++) {
      if (S.cards) takeCard(S, 0);
      const goal = S.map.main[Math.min(4, 1 + k)];
      if (Math.hypot(goal.x - S.hero.x, goal.y - S.hero.y) < 60) k++;
      stepHunt(S, { x: Math.sign(goal.x - S.hero.x), y: Math.sign(goal.y - S.hero.y), hold: [1, 2] }, 1 / 60);
      S.ev.length = 0;
      for (const m of S.mobs) if (!Number.isFinite(m.x) || !canStand(S.map, m.x, m.y)) throw new Error(`${m.kind} preso`);
    }
    expect(S.kills).toBeGreaterThan(10);
  });
});

describe("melhorias", () => {
  it("cobram as essências certas e param no nível 5", () => {
    let g = { hunt: { ess: { raiz: 9000, brasa: 9000, flor: 9000 }, up: {} } };
    UPGRADE_IDS.forEach((id) => {
      for (let n = 0; n < UP_MAX; n++) {
        const cost = upCost(g.hunt, id);
        const r = buyUpgrade(g, id);
        expect(r.ok).toBe(true);
        Object.entries(cost).forEach(([e, k]) => expect(r.g.hunt.ess[e]).toBe(g.hunt.ess[e] - k));
        expect(undoUpgrade(r.g, id).g.hunt).toEqual(cleanHunt(g.hunt));
        g = r.g;
      }
      expect(buyUpgrade(g, id).ok).toBe(false);
      expect(buyUpgrade(g, id).g).toBe(g);
    });
  });
  it("sem essência não compra, e dados estragados viram zero", () => {
    expect(buyUpgrade({}, "vida").ok).toBe(false);
    expect(cleanHunt({ ess: { raiz: "x", flor: -4 }, up: { vida: 99, nada: 3 }, wins: NaN, tier: 40 })).toEqual({ ess: { raiz: 0, brasa: 0, flor: 0 }, up: { vida: 5 }, wins: 0, runs: 0, best: 0, tier: 1 });
  });
  it("a vida melhorada entra na caçada", () => {
    expect(begin({ hunt: { up: { vida: 2 } } }).hero.max).toBe(150);
    expect(Object.keys(MOBS)).toHaveLength(4);
    const M = makeForest(5);
    expect(clearLine(M, M.start, { x: M.start.x + 60, y: M.start.y })).toBe(true);
  });
});

describe("passeio (sem combate)", () => {
  it("anda pela mata sem mobs, sem golpes e sem a lamparina acabar", () => {
    const S = begin({ fight: false });
    const x = S.hero.x;
    for (let i = 0; i < 60 * 240; i++) stepHunt(S, { x: i < 60 ? 1 : 0, y: 0, hold: [1, 2] }, 1 / 60);
    expect(S.hero.x).toBeGreaterThan(x + 50);
    expect([S.mobs.length, S.shots.length, S.zones.length]).toEqual([0, 0, 0]);
    expect(S.over).toBe(null);
    expect(S.lamp).toBe(S.lampMax);
  });
});
