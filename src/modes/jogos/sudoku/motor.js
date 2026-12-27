// =========================================================
// SUDOKU: motor (sem tela). Tabuleiro = lista de 81 números (0 = vazia).
// • solve / countSolutions: garantem que cada jogo tem uma única solução
// • step: o próximo passo que uma pessoa conseguiria ver (e o porquê);
//   é ele que mede o nível e que dá as dicas
// • generate: cria o jogo no nível pedido
// =========================================================
import { shuffled } from '../palavras/wordlists.js';
import { tx } from '../../../i18n/index.jsx';

export const LEVELS = {
  facil: { id: 'facil', name: 'Fácil', color: '#51cf66', clues: 40, tier: 1, tickets: 5 },
  medio: { id: 'medio', name: 'Médio', color: '#4dabf7', clues: 32, tier: 2, tickets: 8 },
  dificil: { id: 'dificil', name: 'Difícil', color: '#ffa94d', clues: 26, tier: 3, tickets: 12 },
  expert: { id: 'expert', name: 'Expert', color: '#ff6b6b', clues: 23, tier: 4, tickets: 18 }
};

const range = (n) => Array.from({ length: n }, (_, i) => i);
export const rowOf = (i) => Math.floor(i / 9);
export const colOf = (i) => i % 9;
export const boxOf = (i) => Math.floor(rowOf(i) / 3) * 3 + Math.floor(colOf(i) / 3);
/** 27 grupos: 9 blocos, 9 linhas, 9 colunas */
export const UNITS = [boxOf, rowOf, colOf].flatMap((of) => range(9).map((u) => range(81).filter((i) => of(i) === u)));
const unitName = (u) => (u < 9 ? 'neste bloco' : u < 18 ? 'nesta linha' : 'nesta coluna');
export const PEERS = range(81).map((i) => [...new Set(UNITS.filter((u) => u.includes(i)).flat())].filter((j) => j !== i));

const ALL = 0x1ff;
const bit = (n) => 1 << (n - 1);
const COUNT = range(512).map((m) => range(9).filter((b) => m & (1 << b)).length);
export const digits = (m) => range(9).filter((b) => m & (1 << b)).map((b) => b + 1);
/** o que cabe em cada casa vazia (bits; 0 nas preenchidas) */
export const candidates = (g) => g.map((v, i) => (v ? 0 : ALL & ~PEERS[i].reduce((m, j) => (g[j] ? m | bit(g[j]) : m), 0)));

// procura soluções; para ao achar "limit"
function search(grid, limit, rnd) {
  const g = [...grid];
  const used = [new Array(9).fill(0), new Array(9).fill(0), new Array(9).fill(0)];
  const flip = (i, b) => {
    used[0][rowOf(i)] ^= b;
    used[1][colOf(i)] ^= b;
    used[2][boxOf(i)] ^= b;
  };
  for (let i = 0; i < 81; i += 1) {
    if (!g[i]) continue;
    const b = bit(g[i]);
    if ((used[0][rowOf(i)] | used[1][colOf(i)] | used[2][boxOf(i)]) & b) return { n: 0, first: null };
    flip(i, b);
  }
  let n = 0;
  let first = null;
  const go = () => {
    let at = -1;
    let mask = 0;
    let best = 10;
    for (let i = 0; i < 81; i += 1) {
      if (g[i]) continue;
      const m = ALL & ~(used[0][rowOf(i)] | used[1][colOf(i)] | used[2][boxOf(i)]);
      if (COUNT[m] < best) {
        best = COUNT[m];
        at = i;
        mask = m;
        if (best < 2) break;
      }
    }
    if (at < 0) {
      n += 1;
      if (!first) first = [...g];
      return;
    }
    const ds = digits(mask);
    (rnd ? shuffled(ds, rnd) : ds).forEach((d) => {
      if (n >= limit) return;
      g[at] = d;
      flip(at, bit(d));
      go();
      flip(at, bit(d));
      g[at] = 0;
    });
  };
  go();
  return { n, first };
}
export const solve = (g) => search(g, 1).first;
export const countSolutions = (g, limit = 2) => search(g, limit).n;

const inUnits = UNITS.map((u) => new Set(u));
/** tira candidatos por lógica de grupo; devolve a explicação do que tirou (ou null) */
function reduce(c) {
  // candidatos presos: o número só aparece num pedaço comum a dois grupos
  for (let u = 0; u < 27; u += 1) {
    for (let d = 1; d <= 9; d += 1) {
      const cells = UNITS[u].filter((i) => c[i] & bit(d));
      if (cells.length < 2 || cells.length > 3) continue;
      for (let v = 0; v < 27; v += 1) {
        if (v === u || !cells.every((i) => inUnits[v].has(i))) continue;
        const out = UNITS[v].filter((i) => !inUnits[u].has(i) && c[i] & bit(d));
        if (out.length) {
          out.forEach((i) => (c[i] &= ~bit(d)));
          return tx('O {d} {u} só cabe nestas {length} casas, então ele sai do resto {v4}.', { d, u: tx(unitName(u)), length: cells.length, v4: tx(unitName(v).replace('nest', 'dest')) });
        }
      }
    }
  }
  // pares e trincas à vista
  for (const size of [2, 3]) {
    for (let u = 0; u < 27; u += 1) {
      const open = UNITS[u].filter((i) => c[i]);
      const small = open.filter((i) => COUNT[c[i]] <= size);
      const pick = (from, cells, mask) => {
        if (cells.length === size) {
          const out = open.filter((i) => !cells.includes(i) && c[i] & mask);
          if (!out.length) return null;
          out.forEach((i) => (c[i] &= ~mask));
          return tx('{v1} casas {u} dividem só {v3}, então esses números saem das outras.', { v1: size === 2 ? tx('Duas') : tx('Três'), u: tx(unitName(u)), v3: digits(mask).join(tx(' e ')) });
        }
        for (let k = from; k < small.length; k += 1) {
          const m = mask | c[small[k]];
          if (COUNT[m] > size) continue;
          const r = pick(k + 1, [...cells, small[k]], m);
          if (r) return r;
        }
        return null;
      };
      const r = pick(0, [], 0);
      if (r) return r;
    }
  }
  // pares escondidos: dois números que só cabem nas mesmas duas casas
  for (let u = 0; u < 27; u += 1) {
    for (let a = 1; a <= 8; a += 1) {
      const ca = UNITS[u].filter((i) => c[i] & bit(a));
      if (ca.length !== 2) continue;
      for (let b = a + 1; b <= 9; b += 1) {
        const cb = UNITS[u].filter((i) => c[i] & bit(b));
        const both = bit(a) | bit(b);
        if (cb.length === 2 && cb.every((i) => ca.includes(i)) && ca.some((i) => c[i] & ~both)) {
          ca.forEach((i) => (c[i] &= both));
          return tx('O {a} e o {b} só cabem nas mesmas duas casas {u}, então nada mais entra nelas.', { a, b, u: tx(unitName(u)) });
        }
      }
    }
  }
  return null;
}

const single = (c) => {
  for (let u = 0; u < 27; u += 1) {
    for (let d = 1; d <= 9; d += 1) {
      const cells = UNITS[u].filter((i) => c[i] & bit(d));
      if (cells.length === 1) return { cell: cells[0], digit: d, unit: u, tier: u < 9 ? 1 : 2, why: tx('Olhe as casas vazias {u}: um número só cabe aqui.', { u: tx(unitName(u)) }) };
    }
  }
  const i = c.findIndex((m) => COUNT[m] === 1);
  return i < 0 ? null : { cell: i, digit: digits(c[i])[0], unit: null, tier: 2, why: tx('Conte os números que já estão na linha, na coluna e no bloco desta casa: só sobra um.') };
};
/** próximo passo lógico: { cell, digit, unit, tier, why } ou null (precisaria testar hipóteses) */
export function step(g, maxTier = 3) {
  const c = candidates(g);
  const s = single(c);
  if (s) return s.tier <= maxTier ? s : null;
  if (maxTier < 3) return null;
  const notes = [];
  for (let k = 0; k < 60; k += 1) {
    const r = reduce(c);
    if (!r) return null;
    notes.push(r);
    const x = single(c);
    if (x) return { ...x, tier: 3, why: tx('{v1} Com isso, esta casa fica com um número só.', { v1: notes[notes.length - 1] }) };
  }
  return null;
}
/** técnica mais difícil que o jogo exige (1 a 3; 4 = passa da lógica simples) */
export function rate(grid) {
  let g = [...grid];
  let top = 1;
  while (g.includes(0)) {
    const s = step(g);
    if (!s) return 4;
    top = Math.max(top, s.tier);
    g = g.map((v, i) => (i === s.cell ? s.digit : v));
  }
  return top;
}

/** { puzzle, solution, level }. Mesma semente (rnd) = mesmo jogo */
export function generate(level, rnd = Math.random) {
  const L = LEVELS[level];
  let best = null;
  for (let t = 0; t < 14; t += 1) {
    const solution = search(new Array(81).fill(0), 1, rnd).first;
    const g = [...solution];
    let left = 81;
    // tira em pares simétricos, enquanto o jogo continuar com uma solução e no nível
    for (const i of shuffled(range(41), rnd)) {
      const pair = i === 40 ? [40] : [i, 80 - i];
      if (left - pair.length < L.clues) continue;
      const old = pair.map((p) => g[p]);
      pair.forEach((p) => (g[p] = 0));
      if (countSolutions(g) === 1 && (L.tier > 2 || rate(g) <= L.tier)) left -= pair.length;
      else pair.forEach((p, k) => (g[p] = old[k]));
    }
    const r = rate(g);
    const off = Math.abs(r - L.tier) * 100 + left;
    if (!best || off < best.off) best = { off, puzzle: g, solution, level };
    if (r === L.tier && left <= L.clues + 3) break;
  }
  return { puzzle: best.puzzle, solution: best.solution, level };
}

/** casas que repetem número na linha, coluna ou bloco */
export const conflicts = (g) => new Set(range(81).filter((i) => g[i] && PEERS[i].some((j) => g[j] === g[i])));

/** Dica: primeiro aponta um erro, se houver; senão, o próximo passo lógico */
export function hint(g, solution) {
  const wrong = g.findIndex((v, i) => v && v !== solution[i]);
  if (wrong >= 0) return { cell: wrong, digit: 0, unit: null, why: tx('Antes de seguir: este número está errado.') };
  const s = step(g);
  if (s) return s;
  const c = candidates(g);
  const open = range(81).filter((i) => !g[i]).sort((a, b) => COUNT[c[a]] - COUNT[c[b]]);
  if (!open.length) return null;
  const i = open[0];
  return { cell: i, digit: solution[i], unit: null, why: tx('Aqui cabem {v1}. {v2}', { v1: digits(c[i]).join(tx(' ou ')), v2: COUNT[c[i]] === 2 ? tx('Teste um: se der contradição, é o outro.') : tx('Teste um por vez até sobrar o certo.') }) };
}

/** Nível do Sudoku do dia: fica mais difícil ao longo da semana (domingo = expert) */
export const dailyLevel = (dayNumber) => ['facil', 'facil', 'medio', 'medio', 'dificil', 'dificil', 'expert'][(dayNumber + 3) % 7];
