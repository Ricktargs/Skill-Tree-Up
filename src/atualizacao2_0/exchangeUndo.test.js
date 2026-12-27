import { describe, expect, it } from 'vitest';
import { exchangeCoins } from './exchangeUndo.js';

const swap = { id: 'x', source: 'exchange', amount: 2 };
const other = { id: 'h', source: 'habit', amount: 1 };
describe('desfazer a troca de moedas por diamante', () => {
  it('desfazer devolve as moedas; refazer cobra de novo', () => {
    expect(exchangeCoins([swap, other], [other])).toBe(1000);
    expect(exchangeCoins([other], [swap, other])).toBe(-1000);
  });
  it('desfazer outra coisa não mexe nas moedas', () => {
    expect(exchangeCoins([other, swap], [swap])).toBe(0);
    expect(exchangeCoins([swap], [swap])).toBe(0);
    expect(exchangeCoins(undefined, null)).toBe(0);
  });
});
