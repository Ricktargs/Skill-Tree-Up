import { describe, expect, it } from 'vitest';
import { LEVELS, UNITS, conflicts, countSolutions, dailyLevel, generate, hint, rate, solve, step } from './motor.js';
import { seeded } from '../palavras/wordlists.js';

const parse = (s) => [...s].map(Number);
const KNOWN = parse('530070000600195000098000060800060003400803001700020006060000280000419005000080079');

describe('Sudoku', () => {
  it('resolve um jogo conhecido e só acha uma solução', () => {
    expect(solve(KNOWN).join('')).toBe('534678912672195348198342567859761423426853791713924856961537284287419635345286179');
    expect(countSolutions(KNOWN)).toBe(1);
    expect(countSolutions(new Array(81).fill(0))).toBe(2);
    expect(solve([5, 5, ...new Array(79).fill(0)])).toBe(null);
  });
  Object.keys(LEVELS).forEach((level) =>
    it(`${level}: solução única, válida e no nível`, () => {
      for (let s = 1; s <= 4; s += 1) {
        const { puzzle, solution } = generate(level, seeded(s * 77));
        expect(countSolutions(puzzle)).toBe(1);
        expect(UNITS.every((u) => new Set(u.map((i) => solution[i])).size === 9)).toBe(true);
        expect(puzzle.every((v, i) => !v || v === solution[i])).toBe(true);
        const r = rate(puzzle);
        if (LEVELS[level].tier <= 2) expect(r).toBeLessThanOrEqual(LEVELS[level].tier);
        else expect(r).toBe(LEVELS[level].tier);
      }
    }, 60000)
  );
  it('a mesma semente dá o mesmo jogo', () => {
    expect(generate('medio', seeded(9))).toEqual(generate('medio', seeded(9)));
  });
  it('todo passo lógico e toda dica batem com a solução', () => {
    ['dificil', 'expert'].forEach((l) => {
      const { puzzle, solution } = generate(l, seeded(5));
      let g = [...puzzle];
      while (g.includes(0)) {
        const s = step(g);
        if (s) expect(s.digit).toBe(solution[s.cell]);
        const h = hint(g, solution);
        expect(h.digit).toBe(solution[h.cell]);
        g = g.map((v, i) => (i === h.cell ? h.digit : v));
      }
      expect(g).toEqual(solution);
    });
  }, 60000);
  it('aponta o erro antes de dar dica e marca repetidos', () => {
    const g = [...KNOWN];
    g[2] = 5;
    expect(hint(g, solve(KNOWN))).toMatchObject({ cell: 2, digit: 0 });
    expect([...conflicts(g)]).toEqual([0, 2]);
  });
  it('semana: segunda fácil, domingo expert', () => {
    const mon = Math.floor(Date.UTC(2026, 11, 28) / 86400000);
    expect([dailyLevel(mon), dailyLevel(mon + 6)]).toEqual(['facil', 'expert']);
  });
});
