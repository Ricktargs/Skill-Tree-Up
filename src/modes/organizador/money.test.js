import { describe, expect, it } from 'vitest';
import { todayKey } from './store.js';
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
    const fixed = M.adjustPix(again, 'a1', 50000, todayKey()); // o programa sempre corrige com a data de hoje
    expect(M.pixOf(fixed, 'a1')).toBe(50000);
    expect(M.piggyBalance(fixed, 'a1')).toBe(30000);
  });
});

describe('contas certas (auditoria 6.0.1)', () => {
  const base = {
    accounts: [{ id: 'a', initial: 100000, pixSplit: true }],
    cards: [{ id: 'c', type: 'credit', accountId: 'a', closeDay: 20, dueDay: 28 }],
    bills: [{ id: 'luz', title: 'Luz', amount: 5000, day: 10, accountId: 'a', since: '2026-11-01' }],
    txs: [{ id: 't', type: 'out', amount: 20000, accountId: 'a', cardId: 'c', date: '2026-11-15' }]
  };
  it('fatura e conta fixa atrasadas do mês passado entram hoje na previsão', async () => {
    const M = await import('./money.js');
    const m = M.normalizeMoney(base);
    const ev = M.cashEvents(m, '2026-12-01', '2026-12-31', { today: '2026-12-15' });
    expect(ev.filter((e) => e.late).map((e) => [e.date, e.amount]).sort()).toEqual([['2026-12-15', -20000], ['2026-12-15', -5000], ['2026-12-15', -5000]]);
    // num período que não tem hoje, nada muda
    expect(M.cashEvents(m, '2027-01-01', '2027-01-31', { today: '2026-12-15' })).toHaveLength(1);
  });
  it('conta paga com atraso quita o mês dela', async () => {
    const M = await import('./money.js');
    const m = M.normalizeMoney({ ...base, txs: [{ id: 'p', type: 'out', amount: 5000, accountId: 'a', billId: 'luz', billYm: '2026-11', date: '2026-12-02' }] });
    expect(M.billPaidTx(m, m.bills[0], '2026-11')).toBeTruthy();
    expect(M.billPaidTx(m, m.bills[0], '2026-12')).toBe(null);
  });
  it('corrigir o saldo ignora o que ainda vai acontecer', async () => {
    const M = await import('./money.js');
    const m = M.normalizeMoney({ ...base, txs: [{ id: 'f', type: 'out', amount: 30000, accountId: 'a', date: '2026-12-25' }] });
    expect(M.availableOf(m, 'a', '2026-12-15')).toBe(100000);
    const n = M.adjustPix(m, 'a', 90000, '2026-12-15');
    expect(M.availableOf(n, 'a', '2026-12-15')).toBe(90000);
    expect(M.availableOf(n, 'a')).toBe(60000);
  });
  it('valor no jeito americano e quantidade quebrada', () => {
    expect(parseMoney('1,234.56')).toBe(123456);
    expect(parseMoney('1.234.567,89')).toBe(123456789);
    expect(saleTotal({ items: [{ qty: 0.333, price: 1000 }] })).toBe(333);
  });
});
