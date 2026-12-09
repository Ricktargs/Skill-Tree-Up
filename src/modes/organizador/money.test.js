import { describe, expect, it } from 'vitest';
import { splitAmount, installmentTxs, invoiceClose, invoiceDue, invoiceOf, parseMoney, shiftMonths, saleTotal, centsToInput } from './money.js';

describe('parcelas', () => {
  it('somam exatamente o total (centavos)', () => {
    for (const [amount, n] of [[10000, 3], [9999, 7], [1, 2], [123457, 12]]) {
      const p = installmentTxs({ id: 't', amount, date: '2026-01-15', note: 'x' }, n);
      expect(p).toHaveLength(n);
      expect(p.reduce((s, x) => s + x.amount, 0)).toBe(amount);
      expect(Math.max(...p.map((x) => x.amount)) - Math.min(...p.map((x) => x.amount))).toBeLessThan(n);
    }
  });
  it('dia 31 vira o último dia dos meses curtos', () => {
    const p = installmentTxs({ id: 't', amount: 300, date: '2026-01-31' }, 3);
    expect(p.map((x) => x.date)).toEqual(['2026-01-31', '2026-02-28', '2026-03-31']);
  });
  it('passa a virada do ano', () => {
    const p = installmentTxs({ id: 't', amount: 300, date: '2026-11-10' }, 3);
    expect(p.map((x) => x.date)).toEqual(['2026-11-10', '2026-12-10', '2027-01-10']);
    expect(p[2].note).toBe('(3/3)');
  });
});

describe('divisão em parcelas', () => {
  it('espalha os centavos (no máx. 1 ¢ de diferença)', () => {
    expect(splitAmount(1000, 12)).toEqual([84, 84, 84, 84, 83, 83, 83, 83, 83, 83, 83, 83]);
    expect(splitAmount(100000, 3)).toEqual([33334, 33333, 33333]);
    expect(splitAmount(90000, 3)).toEqual([30000, 30000, 30000]);
  });
  it('valor de cada parcela: repete o valor (total = valor × n)', () => {
    const p = installmentTxs({ id: 't', amount: 30000, date: '2027-01-03' }, 3, { perPart: true });
    expect(p.map((x) => x.amount)).toEqual([30000, 30000, 30000]);
  });
});

describe('faturas', () => {
  const card = { closeDay: 3, dueDay: 10 };
  it('compra até o fechamento entra na fatura do mês; depois, na seguinte', () => {
    expect(invoiceOf(card, '2026-12-03')).toBe('2026-12');
    expect(invoiceOf(card, '2026-12-04')).toBe('2027-01');
  });
  it('vencimento depois do fechamento é no mesmo mês; antes, no seguinte', () => {
    expect(invoiceDue(card, '2026-12')).toBe('2026-12-10');
    expect(invoiceDue({ closeDay: 25, dueDay: 5 }, '2026-12')).toBe('2027-01-05');
  });
  it('fechamento dia 31 em fevereiro cai no dia 28', () => {
    expect(invoiceClose({ closeDay: 31 }, '2026-02')).toBe('2026-02-28');
    expect(invoiceOf({ closeDay: 31 }, '2026-02-28')).toBe('2026-02');
  });
  it('vencimento dia 31 em mês de 30 dias', () => expect(invoiceDue({ closeDay: 20, dueDay: 31 }, '2026-04')).toBe('2026-04-30'));
  it('mover entre meses', () => {
    expect(shiftMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(shiftMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(shiftMonths('2026-01-15', -1)).toBe('2025-12-15');
  });
});

describe('dinheiro', () => {
  it('lê valores do jeito brasileiro', () => {
    expect(parseMoney('1.234,56')).toBe(123456);
    expect(parseMoney('R$ 9,90')).toBe(990);
    expect(parseMoney('12')).toBe(1200);
    expect(parseMoney('3,5')).toBe(350);
    expect(parseMoney('')).toBe(null);
  });
  it('centavos para o campo', () => expect(centsToInput(123456)).toBe('1234,56'));
  it('venda: subtotal − desconto + frete', () => expect(saleTotal({ items: [{ qty: 3, price: 350 }, { qty: 1, price: 1200 }], discount: 200, shipping: 500 })).toBe(2550));
});

describe('Pix e cofrinho separados', () => {
  it('banco antigo com cofrinho: o Pix continua o número digitado e o cofrinho fica à parte (uma vez só)', async () => {
    const M = await import('./money.js');
    const old = {
      accounts: [{ id: 'a1', name: 'Nu', initial: 0 }],
      txs: [
        { id: 'x1', type: 'in', amount: 100000, accountId: 'a1', date: '2026-12-01', adj: true },
        { id: 'p1', type: 'piggy', dir: 'in', amount: 30000, accountId: 'a1', piggyId: 'g', date: '2026-12-02' }
      ]
    };
    const m = M.normalizeMoney(old);
    expect(M.pixOf(m, 'a1')).toBe(100000);
    expect(M.piggyBalance(m, 'a1')).toBe(30000);
    expect(M.balanceOf(m, 'a1')).toBe(130000);
    const again = M.normalizeMoney(M.normalizeMoney(m));
    expect(again.txs.filter((t) => t.id === 't_pixsplit_a1').length).toBe(1);
    const fixed = M.adjustPix(again, 'a1', 50000, '2026-12-08');
    expect(M.pixOf(fixed, 'a1')).toBe(50000);
    expect(M.piggyBalance(fixed, 'a1')).toBe(30000);
  });
});
