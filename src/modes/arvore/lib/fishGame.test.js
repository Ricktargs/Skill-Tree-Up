import { describe, expect, it } from 'vitest';
import { FISH, FISH_IDS } from './garden.js';
import { BICHOS } from './bichos.js';
import { FISH_RULES, INTRO, LINES, haulOf, angleGap, newFishGame, pullLine, stepFishGame } from './fishGame.js';

const seeded = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
// jogador que mira no meio da rede e erra o tempo por até `slip` segundos (em média)
function play(id, slip, seed) {
  const rand = seeded(seed);
  const G = newFishGame(FISH[id], rand);
  const wobble = () => (rand() + rand() + rand() - 1.5) * 2 * slip;
  let off = wobble();
  let armed = true;
  while (G.phase === 'intro' || G.phase === 'play') {
    stepFishGame(G, 1 / 60);
    const eta = (angleGap(G.net, G.a) * G.dir) / G.rules.speed + off; // tempo até o meio da rede
    if (armed && eta <= 0 && eta > -0.2) {
      pullLine(G);
      off = wobble();
      armed = false;
    } else if (!armed && (eta > 0.25 || eta < -0.25)) armed = true;
  }
  return G.phase === 'win';
}
const rate = (id, slip) => {
  let w = 0;
  for (let i = 1; i <= 400; i++) w += play(id, slip, i * 7919);
  return w / 400;
};

describe('roda da rede (pesca)', () => {
  it('todo peixe tem um jeito próprio', () => {
    expect(Object.keys(FISH_RULES).sort()).toEqual([...FISH_IDS].sort());
  });
  it('quanto mais raro o peixe, mais difícil (e nenhum é impossível)', () => {
    const mid = FISH_IDS.map((id) => rate(id, 0.12));
    for (let i = 1; i < mid.length; i++) expect(mid[i]).toBeLessThanOrEqual(mid[i - 1] + 0.02);
    expect(mid[0]).toBeGreaterThan(0.9);
    expect(mid.at(-1)).toBeLessThan(0.6);
    expect(rate('lua', 0.06)).toBeGreaterThan(0.4);
  });
  it('caranguejo e siri andam rápido, o marisco bem devagar, e cada um vem com o peixe em menos da metade das vezes', () => {
    const met = {};
    const got = {};
    let fish = 0;
    let withHaul = 0;
    for (let s = 1; s <= 600; s++) {
      const id = ['lambari', 'carpa', 'truta', 'pirarucu'][s % 4];
      const G = newFishGame(FISH[id], seeded(s * 7919));
      const [crab, shell] = ['casca', 'marisco'].map((k) => G.walkers.find((c) => BICHOS[c.id].group === k));
      expect(crab.v).toBeGreaterThan(shell.v * 5);
      G.walkers.forEach((c) => (met[c.id] = (met[c.id] || 0) + 1));
      while (G.phase === 'intro' || G.phase === 'play') {
        stepFishGame(G, 1 / 60);
        if (Math.abs(angleGap(G.a, G.net)) < 0.1) pullLine(G);
      }
      if (G.phase !== 'win') continue;
      fish += 1;
      withHaul += haulOf(G).length > 0;
      haulOf(G).forEach((b) => (got[b] = (got[b] || 0) + 1));
    }
    expect(withHaul / fish).toBeGreaterThan(0.08);
    expect(withHaul / fish).toBeLessThan(0.5);
    ['caranguejo', 'siri', 'marisco-creme'].forEach((b) => expect(got[b] / met[b], b).toBeLessThan(0.5));
  });
  it('o aperto que fisgou não conta e apertar sem parar não pesca', () => {
    const G = newFishGame(FISH.lambari, seeded(5));
    stepFishGame(G, 0.1);
    expect(pullLine(G)).toBe(null);
    expect(G.lines).toBe(LINES);
    let wins = 0;
    for (let s = 1; s <= 200; s++) {
      const M = newFishGame(FISH.lambari, seeded(s * 31));
      while (M.phase === 'intro' || M.phase === 'play') {
        stepFishGame(M, 1 / 60);
        pullLine(M);
      }
      wins += M.phase === 'win';
    }
    expect(wins / 200).toBeLessThan(0.05);
  });
  it('dá o mesmo resultado em aparelho rápido e lento', () => {
    const a = newFishGame(FISH.truta, seeded(9));
    const b = newFishGame(FISH.truta, seeded(9));
    for (let i = 0; i < 600; i++) stepFishGame(a, 1 / 120);
    for (let i = 0; i < 100; i++) stepFishGame(b, 1 / 20);
    expect(Math.abs(a.a - b.a)).toBeLessThan(0.05);
  });
  it('no meio da rede vale dois puxões; fora dela arrebenta um fio; sem puxar o peixe cansa e foge', () => {
    const G = newFishGame(FISH.tilapia, seeded(3));
    stepFishGame(G, 0.25);
    while (G.t < INTRO + 0.1) stepFishGame(G, 0.05);
    G.a = G.net;
    expect(pullLine(G)).toBe('perfect');
    expect(G.pulls).toBe(2);
    stepFishGame(G, 0.25);
    stepFishGame(G, 0.25);
    G.a = G.net + 2;
    expect(pullLine(G)).toBe('miss');
    expect(G.lines).toBe(LINES - 1);
    for (let i = 0; i < 400; i++) stepFishGame(G, 0.1);
    expect(G.phase).toBe('lose');
  });
});
