// =========================================================
// 🛍️ LOJA (Fluxo de caixa → Loja) — administrar uma loja virtual
// • Painel: faturamento, lucro, margem, ticket médio, a receber,
//   vendas por dia, mais vendidos, estoque baixo, formas de pagamento.
// • Produtos: catálogo (emoji, nome, SKU, categoria, custo, preço,
//   margem, estoque, mínimo, vendidos).
// • Vendas: carrinho com vários itens, desconto, frete, cliente, canal,
//   pagamento, conta, pago / a receber.
// • Estoque: entradas (compra de mercadoria) e saídas (vendas).
// Venda paga e compra de estoque entram no Dinheiro e no fluxo de caixa.
// =========================================================
import React, { useMemo, useState } from 'react';
import EmojiTableButton from '../../shared/EmojiTableButton.jsx';
import { ask } from '../../shared/Dialog.jsx';
import { parseDateKey } from '../../atualizacao2_0/TaskUpdate.js';
import Pop from './Pop.jsx';
import { todayKey, uid } from './store.js';
import { PAYMENTS, centsToInput, fmtBRL, parseMoney, saleCost, saleSubtotal, saleTotal, soldQty, stockOf, syncStoreTx } from './money.js';

const SUBS = [
  ['painel', '📊 Painel'],
  ['produtos', '📦 Produtos'],
  ['vendas', '🛒 Vendas'],
  ['estoque', '🏷️ Estoque']
];
const pad = (n) => String(n).padStart(2, '0');
const dShort = (dk) => parseDateKey(dk).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const focusFirst = (el) => {
  if (el && !el.dataset.focused) {
    el.dataset.focused = '1';
    setTimeout(() => el.focus(), 40);
  }
};

export default function StoreView({ data, update, cursor, flash }) {
  const money = data.money;
  const store = money.store;
  const today = todayKey();
  const [sub, setSubRaw] = useState(() => {
    try {
      const v = localStorage.getItem('og-store-sub');
      return SUBS.some((x) => x[0] === v) ? v : 'painel';
    } catch {
      return 'painel';
    }
  });
  const setSub = (v) => {
    setSubRaw(v);
    try {
      localStorage.setItem('og-store-sub', v);
    } catch {
      /* ok */
    }
  };
  const [range, setRange] = useState('month'); // month · year
  const [pop, setPop] = useState(null);
  const ym = cursor.slice(0, 7);
  const from = range === 'month' ? `${ym}-01` : `${cursor.slice(0, 4)}-01-01`;
  const to = range === 'month' ? `${ym}-${pad(new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0).getDate())}` : `${cursor.slice(0, 4)}-12-31`;
  const periodName = range === 'month' ? (() => {
    const t = parseDateKey(`${ym}-01`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    return t.charAt(0).toUpperCase() + t.slice(1);
  })() : cursor.slice(0, 4);

  const setMoney = (fn) => update((x) => ({ ...x, money: fn(x.money) }));
  const setStore = (fn) => setMoney((m) => ({ ...m, store: fn(m.store) }));
  const a = (e) => ({ x: e.clientX, y: e.clientY });

  // ---------- salvar ----------
  const saveProduct = (p) => {
    setStore((st) => ({ ...st, products: st.products.some((x) => x.id === p.id) ? st.products.map((x) => (x.id === p.id ? p : x)) : [...st.products, p], categories: p.category && !st.categories.includes(p.category) ? [...st.categories, p.category] : st.categories }));
    setPop(null);
    flash(`Produto “${p.name}” salvo.`);
  };
  const removeProduct = async (p) => {
    const used = store.sales.some((s) => (s.items || []).some((it) => it.productId === p.id)) || store.restocks.some((r) => r.productId === p.id);
    if (!(await ask({ title: `Excluir “${p.name}”?`, message: used ? 'Ele tem vendas ou entradas. Elas continuam no histórico, mas o produto sai do catálogo. Prefere só “desativar”?' : 'Ele sai do catálogo.', yes: 'Excluir', danger: true }))) return;
    setStore((st) => ({ ...st, products: st.products.filter((x) => x.id !== p.id) }));
    setPop(null);
  };
  const saveSale = (sale) => {
    setMoney((m) => {
      const { txs, txId } = syncStoreTx(m, 'sale', sale);
      const s2 = { ...sale, txId };
      return { ...m, txs, store: { ...m.store, sales: m.store.sales.some((x) => x.id === s2.id) ? m.store.sales.map((x) => (x.id === s2.id ? s2 : x)) : [...m.store.sales, s2] } };
    });
    setPop(null);
    flash(`Venda #${sale.n} salva · ${fmtBRL(saleTotal(sale))}${sale.status === 'pago' ? ' (entrou no caixa)' : ' (a receber)'}`);
  };
  const removeSale = async (sale) => {
    if (!(await ask({ title: `Excluir a venda #${sale.n}?`, message: 'O lançamento dela no caixa também sai e o estoque volta.', yes: 'Excluir', danger: true }))) return;
    setMoney((m) => ({ ...m, txs: m.txs.filter((t) => t.id !== sale.txId), store: { ...m.store, sales: m.store.sales.filter((x) => x.id !== sale.id) } }));
    setPop(null);
  };
  const markPaid = (sale) => saveSale({ ...sale, status: 'pago', paidDate: today });
  const saveRestock = (r) => {
    setMoney((m) => {
      const { txs, txId } = syncStoreTx(m, 'restock', r);
      const r2 = { ...r, txId };
      return { ...m, txs, store: { ...m.store, restocks: m.store.restocks.some((x) => x.id === r2.id) ? m.store.restocks.map((x) => (x.id === r2.id ? r2 : x)) : [...m.store.restocks, r2] } };
    });
    setPop(null);
    flash('Entrada de estoque salva.');
  };
  const removeRestock = async (r) => {
    if (!(await ask({ title: 'Excluir esta entrada de estoque?', message: 'O estoque e o lançamento no caixa voltam ao que eram.', yes: 'Excluir', danger: true }))) return;
    setMoney((m) => ({ ...m, txs: m.txs.filter((t) => t.id !== r.txId), store: { ...m.store, restocks: m.store.restocks.filter((x) => x.id !== r.id) } }));
    setPop(null);
  };
  const nextN = store.sales.reduce((n, s) => Math.max(n, s.n || 0), 0) + 1;
  const newSale = (e, productId) =>
    setPop({
      kind: 'sale',
      anchor: a(e),
      isNew: true,
      sale: { id: uid('sale'), n: nextN, date: today, items: [mkItem(store, productId || (store.products.find((x) => x.active !== false) || store.products[0] || {}).id)], discount: 0, shipping: 0, payment: 'pix', channel: store.channels[0], customer: '', accountId: (money.accounts[0] || {}).id, status: 'pago', dueDate: '' }
    });
  const newRestock = (e, productId) => {
    const p = store.products.find((x) => x.id === productId) || store.products[0];
    setPop({ kind: 'restock', anchor: a(e), isNew: true, r: { id: uid('rs'), date: today, productId: p ? p.id : '', qty: 1, unitCost: p ? p.cost || 0 : 0, supplier: '', accountId: (money.accounts[0] || {}).id } });
  };
  const newProduct = (e) => setPop({ kind: 'product', anchor: a(e), isNew: true, p: { id: uid('prod'), name: '', emoji: '📦', sku: '', category: store.categories[0] || 'Geral', cost: 0, price: 0, initial: 0, min: 0, unit: 'un', active: true } });

  // ---------- números do período ----------
  const stats = useMemo(() => {
    const sales = store.sales.filter((s) => s.date >= from && s.date <= to);
    const revenue = sales.reduce((t, s) => t + saleTotal(s), 0);
    const cost = sales.reduce((t, s) => t + saleCost(s), 0);
    const units = sales.reduce((t, s) => t + (s.items || []).reduce((q, it) => q + (Number(it.qty) || 0), 0), 0);
    const pending = store.sales.filter((s) => s.status === 'pendente').reduce((t, s) => t + saleTotal(s), 0);
    const byProd = {};
    sales.forEach((s) =>
      (s.items || []).forEach((it) => {
        const k = it.productId;
        byProd[k] = byProd[k] || { qty: 0, rev: 0, profit: 0 };
        byProd[k].qty += Number(it.qty) || 0;
        byProd[k].rev += (Number(it.qty) || 0) * (Number(it.price) || 0);
        byProd[k].profit += (Number(it.qty) || 0) * ((Number(it.price) || 0) - (Number(it.cost) || 0));
      })
    );
    const top = Object.entries(byProd)
      .map(([id, v]) => ({ p: store.products.find((x) => x.id === id), ...v }))
      .filter((x) => x.p)
      .sort((x, y) => y.rev - x.rev)
      .slice(0, 6);
    const byPay = {};
    const byChannel = {};
    sales.forEach((s) => {
      byPay[s.payment] = (byPay[s.payment] || 0) + saleTotal(s);
      byChannel[s.channel || 'Outro'] = (byChannel[s.channel || 'Outro'] || 0) + saleTotal(s);
    });
    // barras: por dia (mês) ou por mês (ano)
    const bars = [];
    if (range === 'month') {
      const n = Number(to.slice(8));
      for (let d = 1; d <= n; d += 1) {
        const dk = `${ym}-${pad(d)}`;
        bars.push({ k: dk, label: String(d), v: sales.filter((s) => s.date === dk).reduce((t, s) => t + saleTotal(s), 0) });
      }
    } else
      for (let m = 1; m <= 12; m += 1) {
        const k = `${cursor.slice(0, 4)}-${pad(m)}`;
        bars.push({ k, label: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'][m - 1], v: sales.filter((s) => s.date.startsWith(k)).reduce((t, s) => t + saleTotal(s), 0) });
      }
    const low = store.products.filter((p) => p.active !== false && stockOf(store, p) <= (Number(p.min) || 0));
    const stockValue = store.products.reduce((t, p) => t + Math.max(0, stockOf(store, p)) * (Number(p.cost) || 0), 0);
    return { sales, revenue, cost, profit: revenue - cost, units, count: sales.length, ticket: sales.length ? Math.round(revenue / sales.length) : 0, pending, top, byPay, byChannel, bars, low, stockValue };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, from, to, range]);

  const maxBar = Math.max(1, ...stats.bars.map((b) => b.v));

  return (
    <div className="og-store">
      <div className="og-store-bar">
        <div className="og-msubtabs">
          {SUBS.map(([k, n]) => (
            <button key={k} type="button" className={sub === k ? 'on' : ''} onClick={() => setSub(k)}>
              {n}
              {k === 'estoque' && stats.low.length > 0 && <em>{stats.low.length}</em>}
            </button>
          ))}
        </div>
        <div className="og-seg og-store-range">
          <button type="button" className={range === 'month' ? 'on' : ''} onClick={() => setRange('month')}>
            Mês
          </button>
          <button type="button" className={range === 'year' ? 'on' : ''} onClick={() => setRange('year')}>
            Ano
          </button>
        </div>
        <b className="og-store-period">{periodName}</b>
        <span className="og-gap" />
        <button type="button" className="og-btn" onClick={newProduct}>
          ＋ Produto
        </button>
        <button type="button" className="og-btn primary" onClick={(e) => newSale(e)} disabled={!store.products.length} title={store.products.length ? 'Registrar uma venda' : 'Cadastre um produto primeiro'}>
          🛒 Nova venda
        </button>
      </div>

      {!store.products.length && (
        <div className="og-store-empty">
          <span>🛍️</span>
          <b>Monte a sua loja</b>
          <p>Cadastre os produtos (preço, custo e estoque), registre as vendas e as compras de mercadoria. O faturamento entra sozinho no caixa e no banco escolhido.</p>
          <button type="button" className="og-btn primary" onClick={newProduct}>
            ＋ Cadastrar o primeiro produto
          </button>
        </div>
      )}

      {store.products.length > 0 && sub === 'painel' && (
        <>
          <div className="og-mcards og-store-cards">
            <StatCard label="Faturamento" value={fmtBRL(stats.revenue)} tone="pos" />
            <StatCard label="Lucro bruto" value={fmtBRL(stats.profit)} tone={stats.profit < 0 ? 'neg' : 'pos'} sub={stats.revenue ? `margem ${Math.round((stats.profit / stats.revenue) * 100)}%` : ''} />
            <StatCard label="Vendas" value={stats.count} sub={`${stats.units} itens · ticket ${fmtBRL(stats.ticket)}`} />
            <StatCard label="A receber" value={fmtBRL(stats.pending)} tone={stats.pending ? 'warn' : ''} sub="vendas pendentes" />
            <StatCard label="Estoque" value={fmtBRL(stats.stockValue)} sub={`${stats.low.length} com estoque baixo`} tone={stats.low.length ? 'warn' : ''} />
          </div>
          <div className="og-store-chart">
            {stats.bars.map((b) => (
              <div key={b.k} className={`og-hrep-bar ${b.k === today || b.k === today.slice(0, 7) ? 'now' : ''}`} title={`${b.label}: ${fmtBRL(b.v)}`}>
                <i style={{ height: `${b.v ? Math.max(3, (b.v / maxBar) * 100) : 0}%` }} />
                <small>{stats.bars.length > 16 && Number(b.label) % 5 !== 0 && Number(b.label) !== 1 ? '' : b.label}</small>
              </div>
            ))}
          </div>
          <div className="og-store-grid">
            <section className="og-store-box">
              <h4>🏆 Mais vendidos</h4>
              {!stats.top.length && <p className="og-muted">Nenhuma venda no período.</p>}
              {stats.top.map((x, i) => (
                <div key={x.p.id} className="og-store-top">
                  <span className="og-store-rank">{i + 1}</span>
                  <span>
                    {x.p.emoji} {x.p.name}
                  </span>
                  <small>{x.qty} un</small>
                  <b>{fmtBRL(x.rev)}</b>
                </div>
              ))}
            </section>
            <section className="og-store-box">
              <h4>⚠️ Estoque baixo</h4>
              {!stats.low.length && <p className="og-muted">Tudo em dia. 👍</p>}
              {stats.low.map((p) => (
                <div key={p.id} className="og-store-top">
                  <span>
                    {p.emoji} {p.name}
                  </span>
                  <small className="neg">
                    {stockOf(store, p)} {p.unit || 'un'} (mín. {p.min || 0})
                  </small>
                  <button type="button" className="og-btn" onClick={(e) => newRestock(e, p.id)}>
                    ＋ Repor
                  </button>
                </div>
              ))}
            </section>
            <section className="og-store-box">
              <h4>💳 Por pagamento</h4>
              {PAYMENTS.filter(([k]) => stats.byPay[k]).map(([k, n, ic]) => (
                <Mini key={k} label={`${ic} ${n}`} v={stats.byPay[k]} max={stats.revenue} />
              ))}
              {!Object.keys(stats.byPay).length && <p className="og-muted">—</p>}
              <h4 style={{ marginTop: 10 }}>📣 Por canal</h4>
              {Object.entries(stats.byChannel).map(([k, v]) => (
                <Mini key={k} label={k} v={v} max={stats.revenue} />
              ))}
              {!Object.keys(stats.byChannel).length && <p className="og-muted">—</p>}
            </section>
          </div>
        </>
      )}

      {store.products.length > 0 && sub === 'produtos' && <ProductsList store={store} from={from} to={to} onEdit={(e, p) => setPop({ kind: 'product', anchor: a(e), p, isNew: false })} onSell={newSale} onRestock={newRestock} />}

      {store.products.length > 0 && sub === 'vendas' && (
        <div className="og-store-list">
          {!stats.sales.length && <p className="og-muted og-empty">Nenhuma venda em {periodName}. Clique em “🛒 Nova venda”.</p>}
          {[...stats.sales]
            .sort((x, y) => y.date.localeCompare(x.date) || (y.n || 0) - (x.n || 0))
            .map((s) => (
              <div key={s.id} className={`og-sale ${s.status}`}>
                <button type="button" className="og-sale-main" onClick={(e) => setPop({ kind: 'sale', anchor: a(e), sale: s, isNew: false })}>
                  <span className="og-sale-n">#{s.n}</span>
                  <span className="og-sale-txt">
                    <b>
                      {(s.items || [])
                        .map((it) => {
                          const p = store.products.find((x) => x.id === it.productId);
                          return `${it.qty}× ${p ? p.name : '?'}`;
                        })
                        .join(', ') || 'Sem itens'}
                    </b>
                    <small>
                      {dShort(s.date)} · {(PAYMENTS.find((x) => x[0] === s.payment) || [])[1] || s.payment} · {s.channel}
                      {s.customer ? ` · ${s.customer}` : ''}
                    </small>
                  </span>
                  <span className="og-sale-val">
                    <b>{fmtBRL(saleTotal(s))}</b>
                    <small>lucro {fmtBRL(saleTotal(s) - saleCost(s) - (s.shipping || 0))}</small>
                  </span>
                </button>
                {s.status === 'pendente' ? (
                  <button type="button" className="og-btn primary" onClick={() => markPaid(s)} title="Recebi: entra no caixa hoje">
                    Recebi
                  </button>
                ) : (
                  <span className="og-inv-status paga">Pago</span>
                )}
              </div>
            ))}
        </div>
      )}

      {store.products.length > 0 && sub === 'estoque' && (
        <div className="og-store-list">
          <div className="og-store-actions">
            <button type="button" className="og-btn primary" onClick={(e) => newRestock(e)}>
              ＋ Entrada de estoque
            </button>
            <small className="og-muted">Compra de mercadoria: soma no estoque e sai do caixa da conta escolhida.</small>
          </div>
          <div className="og-stock-table">
            <div className="og-stock-row head">
              <span>Produto</span>
              <span>Estoque</span>
              <span>Mínimo</span>
              <span>Valor (custo)</span>
              <span />
            </div>
            {store.products.map((p) => {
              const st = stockOf(store, p);
              return (
                <div key={p.id} className={`og-stock-row ${st <= (Number(p.min) || 0) ? 'low' : ''} ${p.active === false ? 'off' : ''}`}>
                  <span>
                    {p.emoji} {p.name}
                  </span>
                  <b>
                    {st} {p.unit || 'un'}
                  </b>
                  <span>{p.min || 0}</span>
                  <span>{fmtBRL(Math.max(0, st) * (p.cost || 0))}</span>
                  <button type="button" className="og-btn" onClick={(e) => newRestock(e, p.id)}>
                    ＋ Repor
                  </button>
                </div>
              );
            })}
          </div>
          <h4 className="og-msec">Movimentações · {periodName}</h4>
          {(() => {
            const moves = [
              ...store.restocks.filter((r) => r.date >= from && r.date <= to).map((r) => ({ k: `r${r.id}`, date: r.date, r })),
              ...stats.sales.flatMap((s) => (s.items || []).map((it, i) => ({ k: `s${s.id}${i}`, date: s.date, s, it })))
            ].sort((x, y) => y.date.localeCompare(x.date));
            if (!moves.length) return <p className="og-muted">Nada no período.</p>;
            return moves.map((mv) => {
              const p = store.products.find((x) => x.id === (mv.r ? mv.r.productId : mv.it.productId));
              return (
                <button key={mv.k} type="button" className={`og-move ${mv.r ? 'in' : 'out'}`} onClick={(e) => (mv.r ? setPop({ kind: 'restock', anchor: a(e), r: mv.r, isNew: false }) : setPop({ kind: 'sale', anchor: a(e), sale: mv.s, isNew: false }))}>
                  <span className="og-move-q">{mv.r ? `+${mv.r.qty}` : `−${mv.it.qty}`}</span>
                  <span className="og-move-txt">
                    <b>
                      {p ? `${p.emoji} ${p.name}` : 'Produto excluído'}
                    </b>
                    <small>
                      {dShort(mv.date)} · {mv.r ? `entrada${mv.r.supplier ? ` · ${mv.r.supplier}` : ''} · ${fmtBRL((mv.r.qty || 0) * (mv.r.unitCost || 0))}` : `venda #${mv.s.n}`}
                    </small>
                  </span>
                </button>
              );
            });
          })()}
        </div>
      )}

      {pop && pop.kind === 'product' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={380} title={pop.isNew ? 'Novo produto' : 'Editar produto'}>
          <ProductEditor store={store} p={pop.p} isNew={pop.isNew} onSave={saveProduct} onDelete={() => removeProduct(pop.p)} />
        </Pop>
      )}
      {pop && pop.kind === 'sale' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={460} title={pop.isNew ? `Nova venda #${pop.sale.n}` : `Venda #${pop.sale.n}`}>
          <SaleEditor money={money} sale={pop.sale} isNew={pop.isNew} onSave={saveSale} onDelete={() => removeSale(pop.sale)} />
        </Pop>
      )}
      {pop && pop.kind === 'restock' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={340} title={pop.isNew ? 'Entrada de estoque' : 'Editar entrada'}>
          <RestockEditor money={money} r={pop.r} isNew={pop.isNew} onSave={saveRestock} onDelete={() => removeRestock(pop.r)} />
        </Pop>
      )}
    </div>
  );
}

const mkItem = (store, productId) => {
  const p = store.products.find((x) => x.id === productId) || {};
  return { productId, qty: 1, price: p.price || 0, cost: p.cost || 0 };
};
function StatCard({ label, value, sub, tone = '' }) {
  return (
    <div className={`og-mcard ${tone}`}>
      <small>{label}</small>
      <b>{value}</b>
      {sub && <em>{sub}</em>}
    </div>
  );
}
function Mini({ label, v, max }) {
  return (
    <div className="og-hrep-src">
      <span>{label}</span>
      <i style={{ width: `${max ? (v / max) * 100 : 0}%` }} />
      <b>{fmtBRL(v)}</b>
    </div>
  );
}

function ProductsList({ store, from, to, onEdit, onSell, onRestock }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [sort, setSort] = useState('name');
  const list = store.products
    .filter((p) => !cat || p.category === cat)
    .filter((p) => !q.trim() || `${p.name} ${p.sku || ''}`.toLowerCase().includes(q.trim().toLowerCase()))
    .map((p) => ({ p, stock: stockOf(store, p), sold: soldQty(store, p.id, from, to), margin: p.price ? Math.round(((p.price - (p.cost || 0)) / p.price) * 100) : 0 }))
    .sort((x, y) => (sort === 'sold' ? y.sold - x.sold : sort === 'stock' ? x.stock - y.stock : sort === 'margin' ? y.margin - x.margin : x.p.name.localeCompare(y.p.name)));
  return (
    <div className="og-store-list">
      <div className="og-mfilters">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 Buscar por nome ou SKU…" />
        <select value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">Todas as categorias</option>
          {store.categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="name">Ordem: nome</option>
          <option value="sold">Mais vendidos</option>
          <option value="stock">Menor estoque</option>
          <option value="margin">Maior margem</option>
        </select>
      </div>
      <div className="og-prod-grid">
        {list.map(({ p, stock, sold, margin }) => (
          <div key={p.id} className={`og-prod ${p.active === false ? 'off' : ''} ${stock <= (Number(p.min) || 0) ? 'low' : ''}`}>
            <button type="button" className="og-prod-main" onClick={(e) => onEdit(e, p)} title="Editar produto">
              <span className="og-prod-emoji">{p.emoji || '📦'}</span>
              <span className="og-prod-txt">
                <b>{p.name}</b>
                <small>
                  {p.category}
                  {p.sku ? ` · ${p.sku}` : ''}
                  {p.active === false ? ' · desativado' : ''}
                </small>
              </span>
            </button>
            <div className="og-prod-nums">
              <span>
                <small>Preço</small>
                <b>{fmtBRL(p.price)}</b>
              </span>
              <span>
                <small>Custo</small>
                <b>{fmtBRL(p.cost)}</b>
              </span>
              <span>
                <small>Margem</small>
                <b className={margin < 0 ? 'neg' : 'pos'}>{margin}%</b>
              </span>
              <span className="og-prod-stock">
                <small>Estoque</small>
                <b>
                  {stock} {p.unit || 'un'}
                </b>
              </span>
              <span>
                <small>Vendidos</small>
                <b>{sold}</b>
              </span>
            </div>
            <div className="og-prod-btns">
              <button type="button" onClick={(e) => onSell(e, p.id)} disabled={p.active === false}>
                🛒 Vender
              </button>
              <button type="button" onClick={(e) => onRestock(e, p.id)}>
                ＋ Repor
              </button>
            </div>
          </div>
        ))}
        {!list.length && <p className="og-muted">Nada encontrado.</p>}
      </div>
    </div>
  );
}

function ProductEditor({ store, p, isNew, onSave, onDelete }) {
  const [f, setF] = useState({ ...p, costTxt: centsToInput(p.cost), priceTxt: centsToInput(p.price) });
  const set = (x) => setF((v) => ({ ...v, ...x }));
  const cost = parseMoney(f.costTxt) || 0;
  const price = parseMoney(f.priceTxt) || 0;
  const ok = (f.name || '').trim();
  const save = () => {
    if (!ok) return;
    const { costTxt, priceTxt, ...rest } = f;
    onSave({ ...rest, name: f.name.trim(), cost, price, initial: Number(f.initial) || 0, min: Number(f.min) || 0, category: (f.category || 'Geral').trim() });
  };
  return (
    <div className="og-form" onKeyDown={(e) => e.key === 'Enter' && e.target.tagName === 'INPUT' && (e.preventDefault(), save())}>
      <div className="og-row">
        <EmojiTableButton className="og-emoji-btn" label={<span className="og-emoji-now">{f.emoji || '📦'}</span>} onPick={(v) => set({ emoji: v })} />
        <input className="og-title-in" ref={focusFirst} value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Nome do produto" maxLength={60} />
      </div>
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">SKU / código</span>
          <input value={f.sku || ''} onChange={(e) => set({ sku: e.target.value })} placeholder="opcional" maxLength={24} />
        </label>
        <label>
          <span className="og-lbl">Categoria</span>
          <input list="og-store-cats" value={f.category || ''} onChange={(e) => set({ category: e.target.value })} placeholder="Geral" maxLength={30} />
          <datalist id="og-store-cats">
            {store.categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
      </div>
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">Custo (R$)</span>
          <input inputMode="decimal" value={f.costTxt} onChange={(e) => set({ costTxt: e.target.value })} placeholder="0,00" />
        </label>
        <label>
          <span className="og-lbl">Preço de venda (R$)</span>
          <input inputMode="decimal" value={f.priceTxt} onChange={(e) => set({ priceTxt: e.target.value })} placeholder="0,00" />
        </label>
      </div>
      {price > 0 && (
        <p className="og-muted og-card-help">
          Lucro por unidade: <b>{fmtBRL(price - cost)}</b> · margem <b>{Math.round(((price - cost) / price) * 100)}%</b>
          {cost > 0 ? ` · markup ${Math.round(((price - cost) / cost) * 100)}%` : ''}
        </p>
      )}
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">{isNew ? 'Estoque atual' : 'Estoque inicial'}</span>
          <input type="number" min={0} value={f.initial} onChange={(e) => set({ initial: e.target.value })} />
        </label>
        <label>
          <span className="og-lbl">Avisar abaixo de</span>
          <input type="number" min={0} value={f.min} onChange={(e) => set({ min: e.target.value })} />
        </label>
        <label>
          <span className="og-lbl">Unidade</span>
          <select value={f.unit || 'un'} onChange={(e) => set({ unit: e.target.value })}>
            {['un', 'kg', 'g', 'L', 'ml', 'm', 'cx', 'par', 'pct'].map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!isNew && (
        <label className="og-switch">
          <input type="checkbox" checked={f.active !== false} onChange={(e) => set({ active: e.target.checked })} />
          Ativo (aparece para vender)
        </label>
      )}
      <div className="og-actions">
        {!isNew && (
          <button type="button" className="danger" onClick={onDelete}>
            Excluir
          </button>
        )}
        <span className="og-gap" />
        <button type="button" className="primary" onClick={save} disabled={!ok}>
          {isNew ? 'Cadastrar' : 'Salvar'}
        </button>
      </div>
    </div>
  );
}

function SaleEditor({ money, sale, isNew, onSave, onDelete }) {
  const store = money.store;
  const [f, setF] = useState({ ...sale, discountTxt: centsToInput(sale.discount), shippingTxt: centsToInput(sale.shipping) });
  const set = (x) => setF((v) => ({ ...v, ...x }));
  const items = f.items || [];
  const setItem = (i, patch) => set({ items: items.map((it, j) => (j === i ? { ...it, ...patch } : it)) });
  const draft = { ...f, discount: parseMoney(f.discountTxt) || 0, shipping: parseMoney(f.shippingTxt) || 0 };
  const ok = items.length > 0 && items.every((it) => it.productId && Number(it.qty) > 0);
  const save = () => {
    if (!ok) return;
    const { discountTxt, shippingTxt, ...rest } = draft;
    onSave({ ...rest, items: items.map((it) => ({ ...it, qty: Number(it.qty) || 1 })), status: f.payment === 'fiado' ? 'pendente' : f.status });
  };
  const active = store.products.filter((p) => p.active !== false || items.some((it) => it.productId === p.id));
  return (
    <div className="og-form og-sale-form">
      <span className="og-lbl">Itens</span>
      {items.map((it, i) => {
        const p = store.products.find((x) => x.id === it.productId);
        const st = p ? stockOf(store, p) + (isNew ? 0 : Number((sale.items || [])[i] && sale.items[i].productId === it.productId ? sale.items[i].qty : 0)) : 0;
        return (
          <div key={i} className="og-sale-item">
            <select
              value={it.productId}
              onChange={(e) => {
                const np = store.products.find((x) => x.id === e.target.value) || {};
                setItem(i, { productId: e.target.value, price: np.price || 0, cost: np.cost || 0 });
              }}
            >
              {active.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.emoji} {x.name}
                </option>
              ))}
            </select>
            <input type="number" min={1} value={it.qty} onChange={(e) => setItem(i, { qty: e.target.value })} title="Quantidade" />
            <input inputMode="decimal" value={centsToInput(it.price)} onChange={(e) => setItem(i, { price: parseMoney(e.target.value) || 0 })} title="Preço unitário" />
            <b>{fmtBRL((Number(it.qty) || 0) * (it.price || 0))}</b>
            <button type="button" className="og-x" onClick={() => set({ items: items.filter((_, j) => j !== i) })} aria-label="Tirar item">
              ✕
            </button>
            {p && Number(it.qty) > st && <small className="og-sale-warn">Estoque: só {st}</small>}
          </div>
        );
      })}
      <button type="button" className="og-btn og-add-cat" onClick={() => active[0] && set({ items: [...items, mkItem(store, active[0].id)] })}>
        ＋ Adicionar item
      </button>
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">Desconto (R$)</span>
          <input inputMode="decimal" value={f.discountTxt} onChange={(e) => set({ discountTxt: e.target.value })} placeholder="0,00" />
        </label>
        <label>
          <span className="og-lbl">Frete cobrado (R$)</span>
          <input inputMode="decimal" value={f.shippingTxt} onChange={(e) => set({ shippingTxt: e.target.value })} placeholder="0,00" />
        </label>
        <label>
          <span className="og-lbl">Dia</span>
          <input type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} />
        </label>
      </div>
      <div className="og-sale-total">
        <span>Subtotal {fmtBRL(saleSubtotal(draft))}</span>
        <b>Total {fmtBRL(saleTotal(draft))}</b>
        <span>Lucro {fmtBRL(saleTotal(draft) - saleCost(draft) - draft.shipping)}</span>
      </div>
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">Cliente</span>
          <input value={f.customer || ''} onChange={(e) => set({ customer: e.target.value })} placeholder="opcional" maxLength={40} />
        </label>
        <label>
          <span className="og-lbl">Canal</span>
          <select value={f.channel} onChange={(e) => set({ channel: e.target.value })}>
            {store.channels.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>
      <span className="og-lbl">Pagamento</span>
      <div className="og-pay-pick">
        {PAYMENTS.map(([k, n, ic]) => (
          <button key={k} type="button" className={f.payment === k ? 'on' : ''} onClick={() => set({ payment: k, status: k === 'fiado' ? 'pendente' : f.status === 'pendente' && f.payment === 'fiado' ? 'pago' : f.status })}>
            {ic} {n}
          </button>
        ))}
      </div>
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">Entra na conta</span>
          <select value={f.accountId || ''} onChange={(e) => set({ accountId: e.target.value })}>
            {money.accounts.map((x) => (
              <option key={x.id} value={x.id}>
                {x.emoji} {x.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="og-lbl">Situação</span>
          <div className="og-seg">
            <button type="button" className={f.status === 'pago' ? 'on' : ''} onClick={() => set({ status: 'pago' })} disabled={f.payment === 'fiado'}>
              Pago
            </button>
            <button type="button" className={f.status === 'pendente' ? 'on' : ''} onClick={() => set({ status: 'pendente' })}>
              A receber
            </button>
          </div>
        </label>
      </div>
      {f.status === 'pendente' && (
        <label className="og-row og-time">
          <span className="og-lbl">Receber em</span>
          <input type="date" value={f.dueDate || ''} onChange={(e) => set({ dueDate: e.target.value })} />
        </label>
      )}
      <div className="og-actions">
        {!isNew && (
          <button type="button" className="danger" onClick={onDelete}>
            Excluir venda
          </button>
        )}
        <span className="og-gap" />
        <button type="button" className="primary" onClick={save} disabled={!ok}>
          {isNew ? `Registrar ${fmtBRL(saleTotal(draft))}` : 'Salvar'}
        </button>
      </div>
    </div>
  );
}

function RestockEditor({ money, r, isNew, onSave, onDelete }) {
  const store = money.store;
  const [f, setF] = useState({ ...r, costTxt: centsToInput(r.unitCost) });
  const set = (x) => setF((v) => ({ ...v, ...x }));
  const unit = parseMoney(f.costTxt) || 0;
  const ok = f.productId && Number(f.qty) > 0;
  const save = () => {
    if (!ok) return;
    const { costTxt, ...rest } = f;
    onSave({ ...rest, qty: Number(f.qty) || 1, unitCost: unit });
  };
  return (
    <div className="og-form" onKeyDown={(e) => e.key === 'Enter' && e.target.tagName === 'INPUT' && (e.preventDefault(), save())}>
      <span className="og-lbl">Produto</span>
      <select
        value={f.productId}
        onChange={(e) => {
          const p = store.products.find((x) => x.id === e.target.value) || {};
          set({ productId: e.target.value, costTxt: centsToInput(p.cost || 0) });
        }}
      >
        {store.products.map((p) => (
          <option key={p.id} value={p.id}>
            {p.emoji} {p.name} (estoque {stockOf(store, p)})
          </option>
        ))}
      </select>
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">Quantidade</span>
          <input type="number" min={1} value={f.qty} onChange={(e) => set({ qty: e.target.value })} ref={focusFirst} />
        </label>
        <label>
          <span className="og-lbl">Custo unit. (R$)</span>
          <input inputMode="decimal" value={f.costTxt} onChange={(e) => set({ costTxt: e.target.value })} />
        </label>
        <label>
          <span className="og-lbl">Dia</span>
          <input type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} />
        </label>
      </div>
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">Fornecedor</span>
          <input value={f.supplier || ''} onChange={(e) => set({ supplier: e.target.value })} placeholder="opcional" maxLength={40} />
        </label>
        <label>
          <span className="og-lbl">Pago com</span>
          <select value={f.accountId || ''} onChange={(e) => set({ accountId: e.target.value })}>
            <option value="">Não lançar no caixa</option>
            {money.accounts.map((x) => (
              <option key={x.id} value={x.id}>
                {x.emoji} {x.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="og-muted og-card-help">
        Total: <b>{fmtBRL((Number(f.qty) || 0) * unit)}</b>
        {f.accountId ? ' · sai do caixa da conta escolhida' : ''}
      </p>
      <div className="og-actions">
        {!isNew && (
          <button type="button" className="danger" onClick={onDelete}>
            Excluir
          </button>
        )}
        <span className="og-gap" />
        <button type="button" className="primary" onClick={save} disabled={!ok}>
          {isNew ? 'Lançar entrada' : 'Salvar'}
        </button>
      </div>
    </div>
  );
}
