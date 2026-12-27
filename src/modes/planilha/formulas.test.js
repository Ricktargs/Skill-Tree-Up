import { describe, expect, it } from 'vitest';
import { addr, makeEvaluator, parseAddr, parseInput, remapFormula } from './formulas.js';

const calc = (formula, cells = {}) => {
  const all = { ...cells, Z1: formula };
  return makeEvaluator((r, c) => all[addr(r, c)])(0, parseAddr('Z1').c);
};

describe('contas das planilhas', () => {
  it.each([
    ['=RESTO(-3;2)', 1],
    ['=ARRED(1,005;2)', 1.01],
    ['=ARRED(-2,5;0)', -3],
    ['=ARREDONDAR.PARA.CIMA(0,07;2)', 0.07],
    ['=ARREDONDAR.PARA.BAIXO(0,29;2)', 0.29],
    ['=DIREITA("abc";0)', ''],
    ['=DIREITA("abc")', 'c'],
    ['=10*1,5', 15],
    ['=SOMA(1,5)', 6],
    ['=SOMA(1,5;1)', 2.5]
  ])('%s', (f, v) => expect(calc(f)).toBe(v));
  it('erro aparece como erro, não como célula vazia', () => {
    expect(calc('=ARRED("x";1)').error).toBe('#VALOR!');
    expect(calc('=0^-1').error).toBe('#NÚM!');
  });
  it('corrente de 5000 linhas e círculo comprido', () => {
    const cells = { A1: '1' };
    for (let i = 2; i <= 5000; i += 1) cells[`A${i}`] = `=A${i - 1}+1`;
    expect(calc('=A5000', cells)).toBe(5000);
    cells.A1 = '=A5000';
    expect(calc('=A5000', cells).error).toBe('#CIRC!');
  });
  it('data que não existe fica como texto', () => {
    expect(parseInput('31/02/2024').kind).toBe('text');
    expect(parseInput('29/02/2024').fmt).toBe('date');
  });
  it('excluir linhas encolhe o intervalo', () => {
    const f = '=SOMA(A1:A10)+B5';
    expect(remapFormula(f, 'row', 9, -1)).toBe('=SOMA(A1:A9)+B5');
    expect(remapFormula(f, 'row', 0, -1)).toBe('=SOMA(A1:A9)+B4');
    expect(remapFormula(f, 'row', 4, -1)).toBe('=SOMA(A1:A9)+#REF!');
    expect(remapFormula('=SOMA(A3:A4)', 'row', 2, -2)).toBe('=SOMA(#REF!)');
    expect(remapFormula('=SOMA($A$10:A1)', 'row', 9, -1)).toBe('=SOMA($A$9:A1)');
    expect(remapFormula('=SOMA(A1:C1)', 'col', 2, -1)).toBe('=SOMA(A1:B1)');
  });
});
