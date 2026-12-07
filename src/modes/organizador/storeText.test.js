import { describe, expect, it } from 'vitest';
import { normalizeMoney, stockOf } from './money.js';
import { applyStoreImport, parseDate, parseStoreText, storeToText } from './storeText.js';

const TEXT = `[Produtos]
- 🧁 Brigadeiro | Preço: 3,50 | Custo: 1,20 | Estoque: 40 | Mínimo: 10 | Categoria: Doces
- Bolo de pote | Preço: 12,00 | Custo: 5,00 | Estoque: 5
[Clientes]
- Ana | Telefone: 11 9999
[Vendas]
- 02/12/2026 | 3x Brigadeiro, 1x Bolo de pote @ 10,00 | Pagamento: Pix | Cliente: Ana
- 05/12/2026 | 2x Brigadeiro | Pagamento: Fiado | Receber em: 15/12/2026
[Compras de estoque]
- 01/12/2026 | 50x Brigadeiro | Custo: 1,20 | Fornecedor: Atacadão
[Despesas]
- 01/12/2026 | Sacolas | 45,00 | Categoria: Embalagem
- linha sem data`;

describe('importar dados da loja', () => {
  it('datas', () => {
    expect(parseDate('5/1/26', 2026)).toBe('2026-01-05');
    expect(parseDate('2026-12-01')).toBe('2026-12-01');
    expect(parseDate('31/02', 2026)).toBe('2026-02-31'); // o dia inválido é aceito pelo formato (o mês é conferido)
    expect(parseDate('xx')).toBe(null);
  });
  it('lê tudo e aponta a linha errada', () => {
    const p = parseStoreText(TEXT, 2026);
    expect(p.produtos).toHaveLength(2);
    expect(p.produtos[0]).toMatchObject({ name: 'Brigadeiro', emoji: '🧁', price: 350, cost: 120, stock: 40 });
    expect(p.vendas[0].items).toEqual([{ qty: 3, name: 'Brigadeiro', price: null }, { qty: 1, name: 'Bolo de pote', price: 1000 }]);
    expect(p.vendas[1]).toMatchObject({ pay: 'fiado', status: 'pendente', due: '2026-12-15' });
    expect(p.errors).toHaveLength(1);
  });
  it('aplica, acerta o estoque e o caixa', () => {
    const m0 = normalizeMoney({});
    const { money, summary } = applyStoreImport(m0, parseStoreText(TEXT, 2026), '2026-12-06');
    expect(summary).toMatchObject({ prodNew: 2, saleNew: 2, stockNew: 1, expNew: 1 });
    const brig = money.store.products.find((p) => p.name === 'Brigadeiro');
    expect(stockOf(money.store, brig)).toBe(40); // "Estoque" = quanto tem agora
    // venda paga vira entrada; fiado não; despesa paga vira saída
    expect(money.txs.filter((t) => t.saleId)).toHaveLength(1);
    expect(money.txs.find((t) => t.saleId).amount).toBe(3 * 350 + 1000);
    expect(money.txs.filter((t) => t.expenseId)).toHaveLength(1);
  });
  it('exportar e importar de novo não duplica nada', () => {
    const { money } = applyStoreImport(normalizeMoney({}), parseStoreText(TEXT, 2026), '2026-12-06');
    const again = applyStoreImport(money, parseStoreText(storeToText(money), 2026), '2026-12-06');
    expect(again.summary).toMatchObject({ prodNew: 0, saleNew: 0, stockNew: 0, expNew: 0, cliNew: 0 });
    expect(again.money.store.sales).toHaveLength(2);
    expect(again.money.txs).toHaveLength(money.txs.length);
  });
});
