// =========================================================
// 🏪 LOJA E CAIXA — gerenciamento completo de uma loja
// • 📊 Painel: faturamento, lucro líquido, meta do mês, comparação com o
//   período anterior, vendas × despesas, a receber / a pagar, rankings.
// • 🛒 Vender: caixa (PDV) — clica nos produtos, monta o carrinho e finaliza.
// • 🧾 Vendas · 📦 Produtos · 🏷️ Estoque (compras e perdas) · 💸 Despesas
//   · 👥 Clientes · 📈 Fluxo de caixa (só a loja ou tudo).
// • ⇅ Importar / exportar / escrever dados (texto simples ou JSON).
// Venda paga, compra de estoque e despesa paga viram lançamentos no
// Dinheiro (entram no saldo dos bancos e no fluxo de caixa sozinhas).
// =========================================================
import React, { useEffect, useMemo, useRef, useState } from 'react';
import EmojiTableButton from '../../shared/EmojiTableButton.jsx';
import { ask, inform } from '../../shared/Dialog.jsx';
import { saveTextFile } from '../../shared/saveFile.js';
import { parseDateKey } from '../../atualizacao2_0/TaskUpdate.js';
import Pop from './Pop.jsx';
import CashFlowView from './CashFlowView.jsx';
import { todayKey, uid } from './store.js';
import { PAYMENTS, centsToInput, fmtBRL, parseMoney, saleCost, saleSubtotal, saleTotal, soldQty, stockOf, syncStoreTx } from './money.js';
import { applyStoreImport, parseStoreText, storeToText, summaryText } from './storeText.js';

const SUBS = [
  ['painel', '📊', 'Painel'],
  ['pdv', '🛒', 'Vender'],
  ['vendas', '🧾', 'Vendas'],
  ['produtos', '📦', 'Produtos'],
  ['estoque', '🏷️', 'Estoque'],
  ['despesas', '💸', 'Despesas'],
  ['clientes', '👥', 'Clientes'],
  ['caixa', '📈', 'Fluxo de caixa']
];
const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const pad = (n) => String(n).padStart(2, '0');
const dShort = (dk) => (dk ? parseDateKey(dk).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '');
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const focusFirst = (el) => {
  if (el && !el.dataset.focused) {
    el.dataset.focused = '1';
    setTimeout(() => el.focus(), 40);
  }
};
const payOf = (k) => PAYMENTS.find((x) => x[0] === k) || [k, k, '•'];
const pct = (a, b) => (b ? Math.round(((a - b) / Math.abs(b)) * 100) : null);
const itemsText = (store, s) =>
  (s.items || [])
    .map((it) => {
      const p = store.products.find((x) => x.id === it.productId);
      return `${it.qty}× ${p ? p.name : '?'}`;
    })
    .join(', ') || 'Sem itens';

/** números de um período */
function statsOf(store, from, to) {
  const sales = store.sales.filter((s) => s.date >= from && s.date <= to);
  const revenue = sales.reduce((t, s) => t + saleTotal(s), 0);
  const cmv = sales.reduce((t, s) => t + saleCost(s), 0);
  const exps = store.expenses.filter((x) => x.date >= from && x.date <= to);
  const expenses = exps.reduce((t, x) => t + (Number(x.amount) || 0), 0);
  const purchases = store.restocks.filter((r) => !r.loss && r.date >= from && r.date <= to).reduce((t, r) => t + (Number(r.qty) || 0) * (Number(r.unitCost) || 0), 0);
  const units = sales.reduce((t, s) => t + (s.items || []).reduce((q, it) => q + (Number(it.qty) || 0), 0), 0);
  const gross = revenue - cmv;
  const net = gross - expenses;
  return { sales, exps, revenue, cmv, gross, expenses, purchases, net, units, count: sales.length, ticket: sales.length ? Math.round(revenue / sales.length) : 0 };
}

export default function StoreView({ data, update, cursor, flash, isMobile }) {
  const money = data.money;
  const store = money.store;
  const set = store.settings;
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
  const [menu, setMenu] = useState(false);
  const [write, setWrite] = useState(null); // texto do "Escrever dados"
  const [pdvCustomer, setPdvCustomer] = useState('');
  const fileRef = useRef(null);

  // ---------- período ----------
  const y = Number(cursor.slice(0, 4));
  const mo = Number(cursor.slice(5, 7));
  const ym = cursor.slice(0, 7);
  const lastDay = (yy, mm) => new Date(yy, mm, 0).getDate();
  const from = range === 'month' ? `${ym}-01` : `${y}-01-01`;
  const to = range === 'month' ? `${ym}-${pad(lastDay(y, mo))}` : `${y}-12-31`;
  const prev = range === 'month' ? (() => {
    const d = new Date(y, mo - 2, 1);
    const k = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    return { from: `${k}-01`, to: `${k}-${pad(lastDay(d.getFullYear(), d.getMonth() + 1))}`, name: cap(d.toLocaleDateString('pt-BR', { month: 'long' })) };
  })() : { from: `${y - 1}-01-01`, to: `${y - 1}-12-31`, name: String(y - 1) };
  const periodName = range === 'month' ? cap(parseDateKey(`${ym}-01`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })) : String(y);

  // ---------- salvar ----------
  const setMoney = (fn) => update((x) => ({ ...x, money: fn(x.money) }));
  const setStore = (fn) => setMoney((m) => ({ ...m, store: fn(m.store) }));
  const a = (e) => ({ x: e.clientX, y: e.clientY });
  const defAcc = set.accountId && money.accounts.some((x) => x.id === set.accountId) ? set.accountId : (money.accounts[0] || {}).id;
  const upsert = (list, item) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]);
  const withTx = (kind, key) => (item) =>
    setMoney((m) => {
      const { txs, txId } = syncStoreTx(m, kind, item);
      return { ...m, txs, store: { ...m.store, [key]: upsert(m.store[key], { ...item, txId }) } };
    });
  const dropTx = (key) => (item) => setMoney((m) => ({ ...m, txs: m.txs.filter((t) => t.id !== item.txId), store: { ...m.store, [key]: m.store[key].filter((x) => x.id !== item.id) } }));

  const saveProduct = (p) => {
    setStore((st) => ({ ...st, products: upsert(st.products, p), categories: p.category && !st.categories.includes(p.category) ? [...st.categories, p.category] : st.categories }));
    setPop(null);
    flash(`Produto “${p.name}” salvo.`);
  };
  const removeProduct = async (p) => {
    const used = store.sales.some((s) => (s.items || []).some((it) => it.productId === p.id)) || store.restocks.some((r) => r.productId === p.id);
    if (!(await ask({ title: `Excluir “${p.name}”?`, message: used ? 'Ele tem vendas ou entradas. Elas continuam no histórico, mas o produto sai do catálogo. Prefere só “desativar”?' : 'Ele sai do catálogo.', yes: 'Excluir', danger: true }))) return;
    setStore((st) => ({ ...st, products: st.products.filter((x) => x.id !== p.id) }));
    setPop(null);
  };
  const saveSale = (sale, msg = true) => {
    const s = { ...sale, channel: sale.channel || store.channels[0] };
    withTx('sale', 'sales')(s);
    if (s.customer && !store.customers.some((c) => norm(c.name) === norm(s.customer))) setStore((st) => ({ ...st, customers: [...st.customers, { id: uid('cli'), name: s.customer.trim(), phone: '', notes: '' }] }));
    setPop(null);
    if (msg) flash(`Venda #${s.n} salva · ${fmtBRL(saleTotal(s))}${s.status === 'pago' ? ' (entrou no caixa)' : ' (a receber)'}`);
  };
  const removeSale = async (sale) => {
    if (!(await ask({ title: `Excluir a venda #${sale.n}?`, message: 'O lançamento dela no caixa também sai e o estoque volta.', yes: 'Excluir', danger: true }))) return;
    dropTx('sales')(sale);
    setPop(null);
  };
  const markPaid = (sale) => saveSale({ ...sale, status: 'pago', paidDate: today });
  const saveRestock = (r) => {
    withTx('restock', 'restocks')(r);
    setPop(null);
    flash(r.loss ? 'Perda / ajuste de estoque salvo.' : 'Compra de estoque salva.');
  };
  const removeRestock = async (r) => {
    if (!(await ask({ title: 'Excluir este movimento de estoque?', message: 'O estoque e o lançamento no caixa voltam ao que eram.', yes: 'Excluir', danger: true }))) return;
    dropTx('restocks')(r);
    setPop(null);
  };
  const saveExpense = (x) => {
    withTx('expense', 'expenses')(x);
    if (x.cat && !set.expenseCats.includes(x.cat)) setStore((st) => ({ ...st, settings: { ...st.settings, expenseCats: [...st.settings.expenseCats, x.cat] } }));
    setPop(null);
    flash(`Despesa “${x.desc}” salva · ${fmtBRL(x.amount)}${x.status === 'pago' ? '' : ' (a pagar)'}`);
  };
  const removeExpense = async (x) => {
    if (!(await ask({ title: `Excluir a despesa “${x.desc}”?`, message: 'O lançamento dela no caixa também sai.', yes: 'Excluir', danger: true }))) return;
    dropTx('expenses')(x);
    setPop(null);
  };
  const markExpPaid = (x) => saveExpense({ ...x, status: 'pago', paidDate: today });
  const saveCustomer = (c, oldName) => {
    setStore((st) => ({
      ...st,
      customers: upsert(st.customers, c),
      sales: oldName && oldName !== c.name ? st.sales.map((s) => (norm(s.customer) === norm(oldName) ? { ...s, customer: c.name } : s)) : st.sales
    }));
    setPop(null);
    flash(`Cliente “${c.name}” salvo.`);
  };
  const removeCustomer = async (c) => {
    if (!(await ask({ title: `Excluir o cliente “${c.name}”?`, message: 'As vendas dele continuam, só sai da lista de clientes.', yes: 'Excluir', danger: true }))) return;
    setStore((st) => ({ ...st, customers: st.customers.filter((x) => x.id !== c.id) }));
    setPop(null);
  };
  const nextN = store.sales.reduce((n, s) => Math.max(n, s.n || 0), 0) + 1;
  const newRestock = (e, productId, loss = false) => {
    const p = store.products.find((x) => x.id === productId) || store.products[0];
    setPop({ kind: 'restock', anchor: a(e), isNew: true, r: { id: uid('rs'), date: today, productId: p ? p.id : '', qty: 1, unitCost: p ? p.cost || 0 : 0, supplier: '', accountId: defAcc, ...(loss ? { loss: true, accountId: '' } : {}) } });
  };
  const newProduct = (e) => setPop({ kind: 'product', anchor: a(e), isNew: true, p: { id: uid('prod'), name: '', emoji: '📦', sku: '', category: store.categories[0] || 'Geral', cost: 0, price: 0, initial: 0, min: 0, unit: 'un', active: true } });
  const newExpense = (e) => setPop({ kind: 'expense', anchor: a(e), isNew: true, x: { id: uid('exp'), date: today, desc: '', amount: 0, cat: set.expenseCats[0], accountId: defAcc, status: 'pago', dueDate: '' } });
  const newCustomer = (e) => setPop({ kind: 'customer', anchor: a(e), isNew: true, c: { id: uid('cli'), name: '', phone: '', notes: '' } });
  const sellTo = (name) => {
    setPdvCustomer(name || '');
    setPop(null);
    setSub('pdv');
  };

  // ---------- importar / exportar ----------
  const doImport = async (text) => {
    const parsed = parseStoreText(text, y);
    const { money: next, summary } = applyStoreImport(money, parsed, today);
    const lines = summaryText(summary);
    if (!lines.length) {
      await inform({ title: 'Nada para importar', message: parsed.errors.length ? `Não achei dados válidos.\n\n${parsed.errors.slice(0, 6).join('\n')}` : 'Não achei produtos, vendas, compras, despesas nem clientes nesse texto.' });
      return false;
    }
    const errs = parsed.errors.length ? `\n\n⚠️ ${parsed.errors.length} linha(s) ignorada(s):\n${parsed.errors.slice(0, 5).join('\n')}${parsed.errors.length > 5 ? '\n…' : ''}` : '';
    if (!(await ask({ title: 'Importar estes dados para a loja?', message: `${lines.join('\n')}${errs}\n\nNada é apagado: o que já existe é atualizado.`, yes: 'Importar' }))) return false;
    setMoney(() => next);
    flash('Dados da loja importados. ✅');
    return true;
  };
  const exportFile = () => {
    const name = (set.name || 'loja').replace(/[^\wÀ-ÿ-]+/g, '_');
    saveTextFile(`${name}_dados.txt`, storeToText(money), { mime: 'text/plain;charset=utf-8', question: 'Onde salvar os dados da loja?' });
  };
  const exportJson = () => {
    const name = (set.name || 'loja').replace(/[^\wÀ-ÿ-]+/g, '_');
    saveTextFile(`${name}_backup.json`, JSON.stringify({ app: 'ORBE-G', kind: 'loja', exportedAt: new Date().toISOString(), store }, null, 2), { mime: 'application/json', question: 'Onde salvar o backup da loja?' });
  };

  // ---------- números ----------
  const st = useMemo(() => statsOf(store, from, to), [store, from, to]);
  const pv = useMemo(() => statsOf(store, prev.from, prev.to), [store, prev.from, prev.to]);
  const low = store.products.filter((p) => p.active !== false && stockOf(store, p) <= (Number(p.min) || 0));
  const receivable = store.sales.filter((s) => s.status === 'pendente');
  const payable = store.expenses.filter((x) => x.status === 'pendente');
  const hasData = store.products.length || store.sales.length || store.expenses.length;

  return (
    <div className="og-store og-shop">
      <div className="og-shop-head">
        <button type="button" className="og-shop-id" onClick={(e) => setPop({ kind: 'settings', anchor: a(e) })} title="Configurar a loja (nome, conta do caixa, meta do mês…)">
          <span className="og-shop-emoji">{set.emoji || '🏪'}</span>
          <span>
            <b>{set.name || 'Minha loja'}</b>
            <small>
              {periodName} · ⚙ configurar
            </small>
          </span>
        </button>
        <span className="og-gap" />
        <div className="og-seg og-store-range">
          <button type="button" className={range === 'month' ? 'on' : ''} onClick={() => setRange('month')}>
            Mês
          </button>
          <button type="button" className={range === 'year' ? 'on' : ''} onClick={() => setRange('year')}>
            Ano
          </button>
        </div>
        <div className="og-shop-data">
          <button type="button" className="og-btn" onClick={() => setMenu((v) => !v)} title="Importar, exportar ou escrever os dados da loja">
            ⇅ Importar / exportar ▾
          </button>
          {menu && (
            <>
              <div className="og-shop-menu-bg" onClick={() => setMenu(false)} />
              <div className="og-shop-menu">
                <button type="button" onClick={() => (setMenu(false), fileRef.current && fileRef.current.click())}>
                  📂 Importar arquivo
                  <small>.txt ou .json</small>
                </button>
                <button type="button" onClick={() => (setMenu(false), exportFile())}>
                  💾 Exportar arquivo
                  <small>texto fácil de editar</small>
                </button>
                <button type="button" onClick={() => (setMenu(false), setWrite(storeToText(money)))}>
                  ✍️ Escrever dados
                  <small>colar ou digitar</small>
                </button>
                <button type="button" onClick={() => (setMenu(false), exportJson())}>
                  🗄️ Backup completo
                  <small>.json com tudo</small>
                </button>
              </div>
            </>
          )}
          <input
            ref={fileRef}
            type="file"
            accept=".txt,.json,.csv,text/plain,application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files && e.target.files[0];
              e.target.value = '';
              if (!f) return;
              const rd = new FileReader();
              rd.onload = () => doImport(String(rd.result || ''));
              rd.readAsText(f);
            }}
          />
        </div>
        <button type="button" className="og-btn primary" onClick={() => sellTo('')}>
          🛒 Nova venda
        </button>
      </div>

      <div className="og-msubtabs og-shop-tabs">
        {SUBS.map(([k, ic, n]) => (
          <button key={k} type="button" className={sub === k ? 'on' : ''} onClick={() => setSub(k)}>
            <span>{ic}</span> {n}
            {k === 'estoque' && low.length > 0 && <em>{low.length}</em>}
            {k === 'vendas' && receivable.length > 0 && <em className="warn">{receivable.length}</em>}
            {k === 'despesas' && payable.length > 0 && <em className="warn">{payable.length}</em>}
          </button>
        ))}
      </div>

      {sub === 'painel' &&
        (hasData ? (
          <Dashboard store={store} st={st} pv={pv} prevName={prev.name} range={range} from={from} to={to} y={y} ym={ym} today={today} low={low} receivable={receivable} payable={payable} periodName={periodName} onRestock={newRestock} onPaid={markPaid} onExpPaid={markExpPaid} onSale={(e, s) => setPop({ kind: 'sale', anchor: a(e), sale: s })} onGoal={(e) => setPop({ kind: 'settings', anchor: a(e) })} />
        ) : (
          <div className="og-store-empty">
            <span>🏪</span>
            <b>Monte a sua loja</b>
            <p>Cadastre os produtos (preço, custo e estoque), venda pelo caixa 🛒, registre compras de mercadoria e despesas. Tudo entra sozinho no Dinheiro e no fluxo de caixa. Já tem os dados em outro lugar? Importe ou cole como texto.</p>
            <div className="og-row">
              <button type="button" className="og-btn primary" onClick={newProduct}>
                ＋ Cadastrar o primeiro produto
              </button>
              <button type="button" className="og-btn" onClick={() => setWrite(storeToText(money))}>
                ✍️ Escrever / colar dados
              </button>
              <button type="button" className="og-btn" onClick={() => fileRef.current && fileRef.current.click()}>
                📂 Importar arquivo
              </button>
            </div>
          </div>
        ))}

      {sub === 'pdv' && <PDV money={money} store={store} defAcc={defAcc} nextN={nextN} today={today} customer={pdvCustomer} setCustomer={setPdvCustomer} onNewProduct={newProduct} onFinish={(s) => saveSale(s)} />}

      {sub === 'vendas' && <SalesList store={store} sales={st.sales} periodName={periodName} onOpen={(e, s) => setPop({ kind: 'sale', anchor: a(e), sale: s })} onPaid={markPaid} />}

      {sub === 'produtos' && <ProductsList store={store} from={from} to={to} onNew={newProduct} onEdit={(e, p) => setPop({ kind: 'product', anchor: a(e), p, isNew: false })} onRestock={newRestock} />}

      {sub === 'estoque' && <StockView store={store} st={st} from={from} to={to} periodName={periodName} onRestock={newRestock} onOpenMove={(e, mv) => (mv.r ? setPop({ kind: 'restock', anchor: a(e), r: mv.r }) : setPop({ kind: 'sale', anchor: a(e), sale: mv.s }))} />}

      {sub === 'despesas' && <ExpensesView store={store} st={st} periodName={periodName} onNew={newExpense} onOpen={(e, x) => setPop({ kind: 'expense', anchor: a(e), x })} onPaid={markExpPaid} />}

      {sub === 'clientes' && <CustomersView store={store} onNew={newCustomer} onOpen={(e, c) => setPop({ kind: 'customer', anchor: a(e), c })} onSell={sellTo} />}

      {sub === 'caixa' && <CashFlowView data={data} cursor={cursor} isMobile={isMobile} storeMode />}

      {pop && pop.kind === 'product' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={380} title={pop.isNew ? 'Novo produto' : 'Editar produto'}>
          <ProductEditor store={store} p={pop.p} isNew={pop.isNew} onSave={saveProduct} onDelete={() => removeProduct(pop.p)} />
        </Pop>
      )}
      {pop && pop.kind === 'sale' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={460} title={`Venda #${pop.sale.n}`}>
          <SaleEditor money={money} sale={pop.sale} onSave={saveSale} onDelete={() => removeSale(pop.sale)} />
        </Pop>
      )}
      {pop && pop.kind === 'restock' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={360} title={pop.isNew ? 'Movimentar estoque' : 'Editar movimento'}>
          <RestockEditor money={money} r={pop.r} isNew={pop.isNew} onSave={saveRestock} onDelete={() => removeRestock(pop.r)} />
        </Pop>
      )}
      {pop && pop.kind === 'expense' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={380} title={pop.isNew ? 'Nova despesa da loja' : 'Editar despesa'}>
          <ExpenseEditor money={money} x={pop.x} isNew={pop.isNew} onSave={saveExpense} onDelete={() => removeExpense(pop.x)} />
        </Pop>
      )}
      {pop && pop.kind === 'customer' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={400} title={pop.isNew ? 'Novo cliente' : pop.c.name}>
          <CustomerEditor store={store} c={pop.c} isNew={pop.isNew} onSave={saveCustomer} onDelete={() => removeCustomer(pop.c)} onSell={sellTo} />
        </Pop>
      )}
      {pop && pop.kind === 'settings' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={380} title="Configurar a loja">
          <StoreSettings
            money={money}
            onSave={(s, channels) => {
              setStore((x) => ({ ...x, settings: { ...x.settings, ...s }, channels: channels.length ? channels : x.channels }));
              setPop(null);
              flash('Loja configurada.');
            }}
          />
        </Pop>
      )}
      {write != null && <WriteModal text={write} onClose={() => setWrite(null)} onSave={async (t) => (await doImport(t)) && setWrite(null)} />}
    </div>
  );
}

// =========================================================
// 📊 PAINEL
// =========================================================
function Dashboard({ store, st, pv, prevName, range, from, to, y, ym, today, low, receivable, payable, periodName, onRestock, onPaid, onExpPaid, onSale, onGoal }) {
  const set = store.settings;
  const d = (a, b) => {
    const v = pct(a, b);
    if (v == null) return null;
    return <em className={v >= 0 ? 'good' : 'bad'}>{`${v >= 0 ? '▲' : '▼'} ${Math.abs(v)}% vs ${prevName}`}</em>;
  };
  // barras: vendas × despesas por dia (mês) ou por mês (ano)
  const bars = [];
  if (range === 'month') {
    const n = Number(to.slice(8));
    for (let i = 1; i <= n; i += 1) {
      const k = `${ym}-${pad(i)}`;
      bars.push({ k, label: String(i), v: st.sales.filter((s) => s.date === k).reduce((t, s) => t + saleTotal(s), 0), x: st.exps.filter((e) => e.date === k).reduce((t, e) => t + (e.amount || 0), 0) });
    }
  } else
    for (let i = 1; i <= 12; i += 1) {
      const k = `${y}-${pad(i)}`;
      bars.push({ k, label: MONTHS[i - 1], v: st.sales.filter((s) => s.date.startsWith(k)).reduce((t, s) => t + saleTotal(s), 0), x: st.exps.filter((e) => e.date.startsWith(k)).reduce((t, e) => t + (e.amount || 0), 0) });
    }
  const max = Math.max(1, ...bars.map((b) => Math.max(b.v, b.x)));
  // meta do mês
  const goal = range === 'month' ? Number(set.goal) || 0 : (Number(set.goal) || 0) * 12;
  const isNow = range === 'month' ? today.startsWith(ym) : today.startsWith(String(y));
  const elapsed = range === 'month' ? (isNow ? Number(today.slice(8)) : Number(to.slice(8))) : isNow ? Number(today.slice(5, 7)) : 12;
  const total = range === 'month' ? Number(to.slice(8)) : 12;
  const forecast = isNow && elapsed ? Math.round((st.revenue / elapsed) * total) : st.revenue;
  // rankings
  const byProd = {};
  const byPay = {};
  const byChan = {};
  const byCli = {};
  st.sales.forEach((s) => {
    const v = saleTotal(s);
    byPay[s.payment] = (byPay[s.payment] || 0) + v;
    byChan[s.channel || 'Outro'] = (byChan[s.channel || 'Outro'] || 0) + v;
    if (s.customer) byCli[s.customer] = (byCli[s.customer] || 0) + v;
    (s.items || []).forEach((it) => {
      const r = (byProd[it.productId] = byProd[it.productId] || { qty: 0, rev: 0, profit: 0 });
      r.qty += Number(it.qty) || 0;
      r.rev += (Number(it.qty) || 0) * (Number(it.price) || 0);
      r.profit += (Number(it.qty) || 0) * ((Number(it.price) || 0) - (Number(it.cost) || 0));
    });
  });
  const top = Object.entries(byProd)
    .map(([id, v]) => ({ p: store.products.find((x) => x.id === id), ...v }))
    .filter((x) => x.p)
    .sort((a, b) => b.rev - a.rev)
    .slice(0, 6);
  const topCli = Object.entries(byCli)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const upcoming = [...receivable.map((s) => ({ k: `s${s.id}`, due: s.dueDate || s.date, in: true, s, label: `Venda #${s.n}${s.customer ? ` · ${s.customer}` : ''}`, v: saleTotal(s) })), ...payable.map((x) => ({ k: `x${x.id}`, due: x.dueDate || x.date, in: false, x, label: x.desc, v: x.amount }))].sort((a, b) => a.due.localeCompare(b.due)).slice(0, 8);
  const stockValue = store.products.reduce((t, p) => t + Math.max(0, stockOf(store, p)) * (Number(p.cost) || 0), 0);
  const recTotal = receivable.reduce((t, s) => t + saleTotal(s), 0);
  const payTotal = payable.reduce((t, x) => t + (x.amount || 0), 0);
  return (
    <>
      <div className="og-mcards og-shop-cards">
        <StatCard ico="💰" label="Faturamento" value={fmtBRL(st.revenue)} tone="pos" extra={d(st.revenue, pv.revenue)} />
        <StatCard ico="📈" label="Lucro líquido" value={fmtBRL(st.net)} tone={st.net < 0 ? 'neg' : 'pos'} sub={st.revenue ? `margem ${Math.round((st.net / st.revenue) * 100)}% · bruto ${fmtBRL(st.gross)}` : 'vendas − custo − despesas'} />
        <StatCard ico="🧾" label="Vendas" value={st.count} sub={`${st.units} itens · ticket ${fmtBRL(st.ticket)}`} extra={d(st.count, pv.count)} />
        <StatCard ico="💸" label="Despesas" value={fmtBRL(st.expenses)} tone={st.expenses ? 'neg' : ''} sub={st.purchases ? `+ ${fmtBRL(st.purchases)} em mercadoria` : 'aluguel, embalagem, taxas…'} />
        <StatCard ico="📥" label="A receber" value={fmtBRL(recTotal)} tone={recTotal ? 'warn' : ''} sub={`${receivable.length} venda(s) · a pagar ${fmtBRL(payTotal)}`} />
        <StatCard ico="🏷️" label="Estoque" value={fmtBRL(stockValue)} sub={low.length ? `${low.length} com estoque baixo` : 'valor pelo custo'} tone={low.length ? 'warn' : ''} />
      </div>

      <div className="og-shop-goal">
        {goal > 0 ? (
          <>
            <div className="og-shop-goal-top">
              <b>🎯 Meta {range === 'month' ? 'do mês' : 'do ano'}</b>
              <span>
                {fmtBRL(st.revenue)} de {fmtBRL(goal)} · <b>{Math.round((st.revenue / goal) * 100)}%</b>
              </span>
              {isNow && <small>no ritmo atual: {fmtBRL(forecast)} até o fim {range === 'month' ? 'do mês' : 'do ano'}</small>}
              <button type="button" className="og-link" onClick={onGoal}>
                mudar
              </button>
            </div>
            <span className="og-bar">
              <i className="done" style={{ width: `${Math.min(100, (st.revenue / goal) * 100)}%` }} />
              {isNow && forecast > st.revenue && <i className="og-shop-fore" style={{ left: `${Math.min(100, (st.revenue / goal) * 100)}%`, width: `${Math.max(0, Math.min(100, (forecast / goal) * 100) - Math.min(100, (st.revenue / goal) * 100))}%` }} />}
            </span>
          </>
        ) : (
          <button type="button" className="og-link" onClick={onGoal}>
            🎯 Definir uma meta de faturamento do mês
          </button>
        )}
      </div>

      <div className="og-shop-chart">
        <div className="og-shop-chart-head">
          <b>Vendas × despesas · {periodName}</b>
          <span>
            <i className="v" /> Vendas <i className="x" /> Despesas
          </span>
        </div>
        <div className="og-shop-bars">
          {bars.map((b) => (
            <div key={b.k} className={`og-shop-bar ${b.k === today || b.k === today.slice(0, 7) ? 'now' : ''}`} title={`${b.label}: vendas ${fmtBRL(b.v)} · despesas ${fmtBRL(b.x)}`}>
              <span>
                <i className="v" style={{ height: `${b.v ? Math.max(3, (b.v / max) * 100) : 0}%` }} />
                <i className="x" style={{ height: `${b.x ? Math.max(3, (b.x / max) * 100) : 0}%` }} />
              </span>
              <small>{bars.length > 16 && Number(b.label) % 5 !== 0 && Number(b.label) !== 1 ? '' : b.label}</small>
            </div>
          ))}
        </div>
      </div>

      <div className="og-store-grid">
        <section className="og-store-box">
          <h4>📅 A receber e a pagar</h4>
          {!upcoming.length && <p className="og-muted">Nada pendente. 👍</p>}
          {upcoming.map((u) => (
            <div key={u.k} className={`og-shop-due ${u.due < today ? 'late' : ''}`}>
              <span className="og-shop-due-d">{dShort(u.due)}</span>
              <button type="button" className="og-shop-due-t" onClick={(e) => u.s && onSale(e, u.s)}>
                {u.in ? '📥' : '📤'} {u.label}
              </button>
              <b className={u.in ? 'pos' : 'neg'}>{fmtBRL(u.v)}</b>
              <button type="button" className="og-btn" onClick={() => (u.in ? onPaid(u.s) : onExpPaid(u.x))}>
                {u.in ? 'Recebi' : 'Paguei'}
              </button>
            </div>
          ))}
        </section>
        <section className="og-store-box">
          <h4>🏆 Mais vendidos</h4>
          {!top.length && <p className="og-muted">Nenhuma venda no período.</p>}
          {top.map((x, i) => (
            <div key={x.p.id} className="og-store-top">
              <span className="og-store-rank">{i + 1}</span>
              <span>
                {x.p.emoji} {x.p.name}
              </span>
              <small>
                {x.qty} {x.p.unit || 'un'}
              </small>
              <b>{fmtBRL(x.rev)}</b>
            </div>
          ))}
        </section>
        <section className="og-store-box">
          <h4>⚠️ Estoque baixo</h4>
          {!low.length && <p className="og-muted">Tudo em dia. 👍</p>}
          {low.slice(0, 6).map((p) => (
            <div key={p.id} className="og-store-top">
              <span>
                {p.emoji} {p.name}
              </span>
              <small className="neg">
                {stockOf(store, p)} {p.unit || 'un'} (mín. {p.min || 0})
              </small>
              <button type="button" className="og-btn" onClick={(e) => onRestock(e, p.id)}>
                ＋ Repor
              </button>
            </div>
          ))}
        </section>
        <section className="og-store-box">
          <h4>💳 Por pagamento</h4>
          {PAYMENTS.filter(([k]) => byPay[k]).map(([k, n, ic]) => (
            <Mini key={k} label={`${ic} ${n}`} v={byPay[k]} max={st.revenue} />
          ))}
          {!Object.keys(byPay).length && <p className="og-muted">—</p>}
        </section>
        <section className="og-store-box">
          <h4>📣 Por canal</h4>
          {Object.entries(byChan)
            .sort((a, b) => b[1] - a[1])
            .map(([k, v]) => (
              <Mini key={k} label={k} v={v} max={st.revenue} />
            ))}
          {!Object.keys(byChan).length && <p className="og-muted">—</p>}
        </section>
        <section className="og-store-box">
          <h4>👑 Melhores clientes</h4>
          {!topCli.length && <p className="og-muted">Coloque o nome do cliente nas vendas para ver aqui.</p>}
          {topCli.map(([n, v], i) => (
            <div key={n} className="og-store-top">
              <span className="og-store-rank">{i + 1}</span>
              <span>{n}</span>
              <b>{fmtBRL(v)}</b>
            </div>
          ))}
        </section>
      </div>
      <div className="og-shop-dre">
        <h4>📋 Resultado de {periodName}</h4>
        <div>
          <span>Faturamento (vendas)</span>
          <b className="pos">{fmtBRL(st.revenue)}</b>
        </div>
        <div>
          <span>− Custo dos produtos vendidos</span>
          <b className="neg">{fmtBRL(st.cmv)}</b>
        </div>
        <div className="sub">
          <span>= Lucro bruto</span>
          <b>{fmtBRL(st.gross)}</b>
        </div>
        <div>
          <span>− Despesas da loja</span>
          <b className="neg">{fmtBRL(st.expenses)}</b>
        </div>
        <div className="tot">
          <span>= Lucro líquido</span>
          <b className={st.net < 0 ? 'neg' : 'pos'}>{fmtBRL(st.net)}</b>
        </div>
        {pv.revenue > 0 && (
          <small className="og-muted">
            {prevName}: faturou {fmtBRL(pv.revenue)} e lucrou {fmtBRL(pv.net)}.
          </small>
        )}
      </div>
    </>
  );
}

function StatCard({ ico, label, value, sub, tone = '', extra }) {
  return (
    <div className={`og-mcard ${tone}`}>
      {ico && <span className="og-mcard-ico">{ico}</span>}
      <small>{label}</small>
      <b>{value}</b>
      {extra}
      {sub && <span className="og-mcard-sub">{sub}</span>}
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

// =========================================================
// 🛒 CAIXA (PDV)
// =========================================================
const mkItem = (store, productId) => {
  const p = store.products.find((x) => x.id === productId) || {};
  return { productId, qty: 1, price: p.price || 0, cost: p.cost || 0 };
};
function PDV({ money, store, defAcc, nextN, today, customer, setCustomer, onNewProduct, onFinish }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [items, setItems] = useState([]);
  const [discountTxt, setDiscountTxt] = useState('');
  const [shippingTxt, setShippingTxt] = useState('');
  const [payment, setPayment] = useState('pix');
  const [channel, setChannel] = useState(store.channels[0]);
  const [accountId, setAccountId] = useState(defAcc);
  const [status, setStatus] = useState('pago');
  const [dueDate, setDueDate] = useState('');
  const [date, setDate] = useState(today);
  const searchRef = useRef(null);
  useEffect(() => {
    if (!money.accounts.some((x) => x.id === accountId)) setAccountId(defAcc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [money.accounts, defAcc]);
  const list = store.products
    .filter((p) => p.active !== false)
    .filter((p) => !cat || p.category === cat)
    .filter((p) => !q.trim() || norm(`${p.name} ${p.sku || ''}`).includes(norm(q)));
  const usedCats = store.categories.filter((c) => store.products.some((p) => p.active !== false && p.category === c));
  const inCart = (id) => items.reduce((t, it) => t + (it.productId === id ? Number(it.qty) || 0 : 0), 0);
  const add = (p) => {
    setItems((l) => (l.some((it) => it.productId === p.id) ? l.map((it) => (it.productId === p.id ? { ...it, qty: (Number(it.qty) || 0) + 1 } : it)) : [...l, mkItem(store, p.id)]));
  };
  const setItem = (i, patch) => setItems((l) => l.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const draft = { items, discount: parseMoney(discountTxt) || 0, shipping: parseMoney(shippingTxt) || 0 };
  const total = saleTotal(draft);
  const profit = total - saleCost(draft) - draft.shipping;
  const finish = () => {
    if (!items.length) return;
    const st = payment === 'fiado' ? 'pendente' : status;
    onFinish({ id: uid('sale'), n: nextN, date, items: items.map((it) => ({ ...it, qty: Number(it.qty) || 1 })), discount: draft.discount, shipping: draft.shipping, payment, channel, customer: customer.trim(), accountId, status: st, dueDate: st === 'pendente' ? dueDate : '' });
    setItems([]);
    setDiscountTxt('');
    setShippingTxt('');
    setCustomer('');
    setStatus('pago');
    setDueDate('');
    setQ('');
    if (searchRef.current) searchRef.current.focus();
  };
  if (!store.products.length)
    return (
      <div className="og-store-empty">
        <span>🛒</span>
        <b>O caixa precisa de produtos</b>
        <p>Cadastre o que você vende (ou importe a lista) e volte aqui para vender com poucos cliques.</p>
        <button type="button" className="og-btn primary" onClick={onNewProduct}>
          ＋ Cadastrar produto
        </button>
      </div>
    );
  return (
    <div className="og-pdv">
      <div className="og-pdv-left">
        <div className="og-mfilters">
          <input
            ref={searchRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="🔎 Buscar produto ou SKU… (Enter adiciona o primeiro)"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && list[0]) {
                e.preventDefault();
                add(list[0]);
                setQ('');
              }
            }}
          />
        </div>
        {usedCats.length > 1 && (
          <div className="og-pdv-cats">
            <button type="button" className={!cat ? 'on' : ''} onClick={() => setCat('')}>
              Todos
            </button>
            {usedCats.map((c) => (
              <button key={c} type="button" className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>
                {c}
              </button>
            ))}
          </div>
        )}
        <div className="og-pdv-grid">
          {list.map((p) => {
            const stk = stockOf(store, p) - inCart(p.id);
            const n = inCart(p.id);
            return (
              <button key={p.id} type="button" className={`og-pdv-prod ${stk <= 0 ? 'out' : ''} ${n ? 'in' : ''}`} onClick={() => add(p)} title={`Adicionar ${p.name}`}>
                {n > 0 && <em className="og-pdv-n">{n}</em>}
                <span className="og-pdv-emo">{p.emoji || '📦'}</span>
                <b>{p.name}</b>
                <span className="og-pdv-price">{fmtBRL(p.price)}</span>
                <small className={stk <= (Number(p.min) || 0) ? 'low' : ''}>
                  {stk <= 0 ? 'sem estoque' : `${stk} ${p.unit || 'un'}`}
                </small>
              </button>
            );
          })}
          {!list.length && <p className="og-muted">Nada encontrado.</p>}
        </div>
      </div>

      <div className="og-pdv-cart">
        <div className="og-pdv-cart-head">
          <b>🧾 Venda #{nextN}</b>
          {items.length > 0 && (
            <button type="button" className="og-link" onClick={() => setItems([])}>
              limpar
            </button>
          )}
        </div>
        {!items.length && <p className="og-muted og-pdv-hint">Clique nos produtos para montar a venda.</p>}
        <div className="og-pdv-lines">
          {items.map((it, i) => {
            const p = store.products.find((x) => x.id === it.productId) || {};
            const stk = stockOf(store, p);
            return (
              <div key={it.productId} className="og-pdv-line">
                <span className="og-pdv-lname">
                  {p.emoji} {p.name}
                  {Number(it.qty) > stk && <small className="og-sale-warn"> estoque: {stk}</small>}
                </span>
                <span className="og-pdv-qty">
                  <button type="button" onClick={() => (Number(it.qty) <= 1 ? setItems((l) => l.filter((_, j) => j !== i)) : setItem(i, { qty: Number(it.qty) - 1 }))}>
                    −
                  </button>
                  <input type="number" min={1} value={it.qty} onChange={(e) => setItem(i, { qty: e.target.value })} />
                  <button type="button" onClick={() => setItem(i, { qty: (Number(it.qty) || 0) + 1 })}>
                    ＋
                  </button>
                </span>
                <input className="og-pdv-lprice" inputMode="decimal" defaultValue={centsToInput(it.price)} onBlur={(e) => setItem(i, { price: parseMoney(e.target.value) || 0 })} title="Preço unitário (pode mudar só nesta venda)" />
                <b>{fmtBRL((Number(it.qty) || 0) * (it.price || 0))}</b>
              </div>
            );
          })}
        </div>
        <div className="og-row og-time">
          <label>
            <span className="og-lbl">Desconto</span>
            <input inputMode="decimal" value={discountTxt} onChange={(e) => setDiscountTxt(e.target.value)} placeholder="0,00" />
          </label>
          <label>
            <span className="og-lbl">Frete cobrado</span>
            <input inputMode="decimal" value={shippingTxt} onChange={(e) => setShippingTxt(e.target.value)} placeholder="0,00" />
          </label>
        </div>
        <label>
          <span className="og-lbl">Cliente (opcional)</span>
          <input list="og-pdv-clis" value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="Nome do cliente" maxLength={40} />
          <datalist id="og-pdv-clis">
            {store.customers.map((c) => (
              <option key={c.id} value={c.name} />
            ))}
          </datalist>
        </label>
        <span className="og-lbl">Pagamento</span>
        <div className="og-pay-pick">
          {PAYMENTS.map(([k, n, ic]) => (
            <button key={k} type="button" className={payment === k ? 'on' : ''} onClick={() => setPayment(k)}>
              {ic} {n}
            </button>
          ))}
        </div>
        <div className="og-row og-time">
          <label>
            <span className="og-lbl">Canal</span>
            <select value={channel} onChange={(e) => setChannel(e.target.value)}>
              {store.channels.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="og-lbl">Entra na conta</span>
            <select value={accountId || ''} onChange={(e) => setAccountId(e.target.value)}>
              {money.accounts.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.emoji} {x.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="og-row og-time">
          <label>
            <span className="og-lbl">Situação</span>
            <div className="og-seg">
              <button type="button" className={status === 'pago' && payment !== 'fiado' ? 'on' : ''} onClick={() => setStatus('pago')} disabled={payment === 'fiado'}>
                Pago
              </button>
              <button type="button" className={status === 'pendente' || payment === 'fiado' ? 'on' : ''} onClick={() => setStatus('pendente')}>
                A receber
              </button>
            </div>
          </label>
          {status === 'pendente' || payment === 'fiado' ? (
            <label>
              <span className="og-lbl">Receber em</span>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </label>
          ) : (
            <label>
              <span className="og-lbl">Dia da venda</span>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value || today)} />
            </label>
          )}
        </div>
        <div className="og-pdv-total">
          <span>
            Subtotal {fmtBRL(saleSubtotal(draft))}
            {items.length > 0 && <small> · lucro {fmtBRL(profit)}</small>}
          </span>
          <b>{fmtBRL(total)}</b>
        </div>
        <button type="button" className="og-btn primary og-pdv-go" onClick={finish} disabled={!items.length}>
          ✔ Finalizar venda {items.length ? fmtBRL(total) : ''}
        </button>
      </div>
    </div>
  );
}

// =========================================================
// 🧾 VENDAS
// =========================================================
function SalesList({ store, sales, periodName, onOpen, onPaid }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [pay, setPay] = useState('');
  const pend = store.sales.filter((s) => s.status === 'pendente' && !sales.includes(s));
  const list = [...sales, ...(status === 'pendente' ? pend : [])]
    .filter((s) => !status || s.status === status)
    .filter((s) => !pay || s.payment === pay)
    .filter((s) => !q.trim() || norm(`${s.customer || ''} ${itemsText(store, s)} #${s.n}`).includes(norm(q)))
    .sort((x, y) => y.date.localeCompare(x.date) || (y.n || 0) - (x.n || 0));
  const tot = list.reduce((t, s) => t + saleTotal(s), 0);
  return (
    <div className="og-store-list">
      <div className="og-mfilters">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 Cliente, produto ou #número…" />
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Todas</option>
          <option value="pago">Pagas</option>
          <option value="pendente">A receber (todas)</option>
        </select>
        <select value={pay} onChange={(e) => setPay(e.target.value)}>
          <option value="">Qualquer pagamento</option>
          {PAYMENTS.map(([k, n, ic]) => (
            <option key={k} value={k}>
              {ic} {n}
            </option>
          ))}
        </select>
      </div>
      <p className="og-muted og-shop-count">
        {list.length} venda(s) · <b>{fmtBRL(tot)}</b> {status === 'pendente' ? '(todas as pendentes)' : `em ${periodName}`}
      </p>
      {!list.length && <p className="og-muted og-empty">Nenhuma venda aqui. Use “🛒 Vender” para registrar.</p>}
      {list.map((s) => (
        <div key={s.id} className={`og-sale ${s.status}`}>
          <button type="button" className="og-sale-main" onClick={(e) => onOpen(e, s)}>
            <span className="og-sale-n">#{s.n}</span>
            <span className="og-sale-txt">
              <b>{itemsText(store, s)}</b>
              <small>
                {dShort(s.date)} · {payOf(s.payment)[2]} {payOf(s.payment)[1]} · {s.channel}
                {s.customer ? ` · ${s.customer}` : ''}
                {s.status === 'pendente' && s.dueDate ? ` · receber ${dShort(s.dueDate)}` : ''}
              </small>
            </span>
            <span className="og-sale-val">
              <b>{fmtBRL(saleTotal(s))}</b>
              <small>lucro {fmtBRL(saleTotal(s) - saleCost(s) - (s.shipping || 0))}</small>
            </span>
          </button>
          {s.status === 'pendente' ? (
            <button type="button" className="og-btn primary" onClick={() => onPaid(s)} title="Recebi: entra no caixa hoje">
              Recebi
            </button>
          ) : (
            <span className="og-inv-status paga">Pago</span>
          )}
        </div>
      ))}
    </div>
  );
}

// =========================================================
// 📦 PRODUTOS
// =========================================================
function ProductsList({ store, from, to, onNew, onEdit, onRestock }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [sort, setSort] = useState('name');
  const list = store.products
    .filter((p) => !cat || p.category === cat)
    .filter((p) => !q.trim() || norm(`${p.name} ${p.sku || ''}`).includes(norm(q)))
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
        <button type="button" className="og-btn primary" onClick={onNew}>
          ＋ Produto
        </button>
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
              <button type="button" onClick={(e) => onEdit(e, p)}>
                ✎ Editar
              </button>
              <button type="button" onClick={(e) => onRestock(e, p.id)}>
                ＋ Repor
              </button>
            </div>
          </div>
        ))}
        {!list.length && <p className="og-muted">{store.products.length ? 'Nada encontrado.' : 'Nenhum produto ainda. Clique em “＋ Produto” ou importe a lista.'}</p>}
      </div>
    </div>
  );
}

function ProductEditor({ store, p, isNew, onSave, onDelete }) {
  const [f, setF] = useState({ ...p, costTxt: centsToInput(p.cost), priceTxt: centsToInput(p.price), stockTxt: String(isNew ? p.initial || 0 : stockOf(store, p)) });
  const set = (x) => setF((v) => ({ ...v, ...x }));
  const cost = parseMoney(f.costTxt) || 0;
  const price = parseMoney(f.priceTxt) || 0;
  const ok = (f.name || '').trim();
  const save = () => {
    if (!ok) return;
    const { costTxt, priceTxt, stockTxt, ...rest } = f;
    // "Estoque agora": acerta o estoque inicial para bater com o número digitado
    const want = Number(String(stockTxt).replace(',', '.')) || 0;
    const initial = isNew ? want : (Number(p.initial) || 0) + (want - stockOf(store, p));
    onSave({ ...rest, name: f.name.trim(), cost, price, initial, min: Number(f.min) || 0, category: (f.category || 'Geral').trim() });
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
          <span className="og-lbl">Estoque agora</span>
          <input type="number" value={f.stockTxt} onChange={(e) => set({ stockTxt: e.target.value })} title="Quanto você tem agora. Vendas e compras mexem nele sozinhas." />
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
          Ativo (aparece no caixa para vender)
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

function SaleEditor({ money, sale, onSave, onDelete }) {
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
    onSave({ ...rest, items: items.map((it) => ({ ...it, qty: Number(it.qty) || 1 })), status: f.payment === 'fiado' && f.status !== 'pago' ? 'pendente' : f.status });
  };
  const active = store.products.filter((p) => p.active !== false || items.some((it) => it.productId === p.id));
  return (
    <div className="og-form og-sale-form">
      <span className="og-lbl">Itens</span>
      {items.map((it, i) => (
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
          <input inputMode="decimal" defaultValue={centsToInput(it.price)} onBlur={(e) => setItem(i, { price: parseMoney(e.target.value) || 0 })} title="Preço unitário" />
          <b>{fmtBRL((Number(it.qty) || 0) * (it.price || 0))}</b>
          <button type="button" className="og-x" onClick={() => set({ items: items.filter((_, j) => j !== i) })} aria-label="Tirar item">
            ✕
          </button>
        </div>
      ))}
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
          <input list="og-sale-clis" value={f.customer || ''} onChange={(e) => set({ customer: e.target.value })} placeholder="opcional" maxLength={40} />
          <datalist id="og-sale-clis">
            {store.customers.map((c) => (
              <option key={c.id} value={c.name} />
            ))}
          </datalist>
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
          <button key={k} type="button" className={f.payment === k ? 'on' : ''} onClick={() => set({ payment: k, status: k === 'fiado' ? 'pendente' : f.status })}>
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
            <button type="button" className={f.status === 'pago' ? 'on' : ''} onClick={() => set({ status: 'pago' })}>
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
        <button type="button" className="danger" onClick={onDelete}>
          Excluir venda
        </button>
        <span className="og-gap" />
        <button type="button" className="primary" onClick={save} disabled={!ok}>
          Salvar
        </button>
      </div>
    </div>
  );
}

// =========================================================
// 🏷️ ESTOQUE
// =========================================================
function StockView({ store, st, from, to, periodName, onRestock, onOpenMove }) {
  const [q, setQ] = useState('');
  const prods = store.products.filter((p) => !q.trim() || norm(p.name).includes(norm(q)));
  const totalUnits = store.products.reduce((t, p) => t + Math.max(0, stockOf(store, p)), 0);
  const value = store.products.reduce((t, p) => t + Math.max(0, stockOf(store, p)) * (p.cost || 0), 0);
  const sellValue = store.products.reduce((t, p) => t + Math.max(0, stockOf(store, p)) * (p.price || 0), 0);
  const restocks = store.restocks.filter((r) => r.date >= from && r.date <= to);
  const bySup = {};
  restocks
    .filter((r) => !r.loss)
    .forEach((r) => {
      const k = r.supplier || 'Sem fornecedor';
      bySup[k] = (bySup[k] || 0) + (Number(r.qty) || 0) * (Number(r.unitCost) || 0);
    });
  const moves = [...restocks.map((r) => ({ k: `r${r.id}`, date: r.date, r })), ...st.sales.flatMap((s) => (s.items || []).map((it, i) => ({ k: `s${s.id}${i}`, date: s.date, s, it })))].sort((x, y) => y.date.localeCompare(x.date));
  return (
    <div className="og-store-list">
      <div className="og-mcards og-shop-cards three">
        <StatCard ico="📦" label="Itens em estoque" value={totalUnits} sub={`${store.products.length} produtos`} />
        <StatCard ico="🏷️" label="Valor (custo)" value={fmtBRL(value)} />
        <StatCard ico="💰" label="Valor de venda" value={fmtBRL(sellValue)} tone="pos" sub={`lucro possível ${fmtBRL(sellValue - value)}`} />
      </div>
      <div className="og-store-actions">
        <button type="button" className="og-btn primary" onClick={(e) => onRestock(e)} disabled={!store.products.length}>
          ＋ Compra de mercadoria
        </button>
        <button type="button" className="og-btn" onClick={(e) => onRestock(e, null, true)} disabled={!store.products.length}>
          − Perda / ajuste
        </button>
        <span className="og-gap" />
        <input className="og-shop-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 Produto…" />
      </div>
      <div className="og-stock-table">
        <div className="og-stock-row head">
          <span>Produto</span>
          <span>Estoque</span>
          <span>Mínimo</span>
          <span>Valor (custo)</span>
          <span />
        </div>
        {prods.map((p) => {
          const s = stockOf(store, p);
          const lim = Number(p.min) || 0;
          return (
            <div key={p.id} className={`og-stock-row ${s <= lim ? 'low' : ''} ${p.active === false ? 'off' : ''}`}>
              <span>
                {p.emoji} {p.name}
              </span>
              <b>
                {s} {p.unit || 'un'}
                {s <= lim && <small className="og-shop-lowtag">{s <= 0 ? 'acabou' : 'baixo'}</small>}
              </b>
              <span>{lim}</span>
              <span>{fmtBRL(Math.max(0, s) * (p.cost || 0))}</span>
              <button type="button" className="og-btn" onClick={(e) => onRestock(e, p.id)}>
                ＋ Repor
              </button>
            </div>
          );
        })}
        {!prods.length && <p className="og-muted og-empty">Nenhum produto.</p>}
      </div>
      {Object.keys(bySup).length > 0 && (
        <section className="og-store-box">
          <h4>🚚 Compras por fornecedor · {periodName}</h4>
          {Object.entries(bySup)
            .sort((x, y) => y[1] - x[1])
            .map(([k, v]) => (
              <Mini key={k} label={k} v={v} max={Math.max(...Object.values(bySup))} />
            ))}
        </section>
      )}
      <h4 className="og-msec">Movimentações · {periodName}</h4>
      {!moves.length && <p className="og-muted">Nada no período.</p>}
      {moves.map((mv) => {
        const p = store.products.find((x) => x.id === (mv.r ? mv.r.productId : mv.it.productId));
        const q2 = mv.r ? Number(mv.r.qty) : -Number(mv.it.qty);
        return (
          <button key={mv.k} type="button" className={`og-move ${q2 >= 0 ? 'in' : 'out'}`} onClick={(e) => onOpenMove(e, mv)}>
            <span className="og-move-q">{q2 >= 0 ? `+${q2}` : `−${Math.abs(q2)}`}</span>
            <span className="og-move-txt">
              <b>{p ? `${p.emoji} ${p.name}` : 'Produto excluído'}</b>
              <small>
                {dShort(mv.date)} · {mv.r ? (mv.r.loss ? `perda / ajuste${mv.r.note ? ` · ${mv.r.note}` : ''}` : `compra${mv.r.supplier ? ` · ${mv.r.supplier}` : ''} · ${fmtBRL((mv.r.qty || 0) * (mv.r.unitCost || 0))}`) : `venda #${mv.s.n}`}
              </small>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function RestockEditor({ money, r, isNew, onSave, onDelete }) {
  const store = money.store;
  const [f, setF] = useState({ ...r, qty: Math.abs(Number(r.qty) || 1), costTxt: centsToInput(r.unitCost) });
  const set = (x) => setF((v) => ({ ...v, ...x }));
  const unit = parseMoney(f.costTxt) || 0;
  const ok = f.productId && Number(f.qty) > 0;
  const save = () => {
    if (!ok) return;
    const { costTxt, ...rest } = f;
    const q = Number(f.qty) || 1;
    onSave(f.loss ? { ...rest, qty: -q, unitCost: 0, accountId: '', supplier: '', loss: true } : { ...rest, qty: q, unitCost: unit, loss: undefined });
  };
  return (
    <div className="og-form" onKeyDown={(e) => e.key === 'Enter' && e.target.tagName === 'INPUT' && (e.preventDefault(), save())}>
      <div className="og-seg">
        <button type="button" className={!f.loss ? 'on' : ''} onClick={() => set({ loss: false })}>
          ＋ Compra de mercadoria
        </button>
        <button type="button" className={f.loss ? 'on' : ''} onClick={() => set({ loss: true })}>
          − Perda / ajuste
        </button>
      </div>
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
          <span className="og-lbl">{f.loss ? 'Quantas saíram' : 'Quantidade'}</span>
          <input type="number" min={1} value={f.qty} onChange={(e) => set({ qty: e.target.value })} ref={focusFirst} />
        </label>
        {!f.loss && (
          <label>
            <span className="og-lbl">Custo unit. (R$)</span>
            <input inputMode="decimal" value={f.costTxt} onChange={(e) => set({ costTxt: e.target.value })} />
          </label>
        )}
        <label>
          <span className="og-lbl">Dia</span>
          <input type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} />
        </label>
      </div>
      {f.loss ? (
        <label>
          <span className="og-lbl">Motivo</span>
          <input value={f.note || ''} onChange={(e) => set({ note: e.target.value })} placeholder="Ex.: quebrou, venceu, brinde, contagem" maxLength={60} />
        </label>
      ) : (
        <div className="og-row og-time">
          <label>
            <span className="og-lbl">Fornecedor</span>
            <input
              list="og-store-sups"
              value={f.supplier || ''}
              onChange={(e) => set({ supplier: e.target.value })}
              placeholder="opcional"
              maxLength={40}
            />
            <datalist id="og-store-sups">
              {[...new Set(store.restocks.map((x) => x.supplier).filter(Boolean))].map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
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
      )}
      <p className="og-muted og-card-help">
        {f.loss ? (
          <>
            Tira <b>{Number(f.qty) || 0}</b> do estoque, sem mexer no caixa.
          </>
        ) : (
          <>
            Total: <b>{fmtBRL((Number(f.qty) || 0) * unit)}</b>
            {f.accountId ? ' · sai do caixa da conta escolhida' : ''}
          </>
        )}
      </p>
      <div className="og-actions">
        {!isNew && (
          <button type="button" className="danger" onClick={onDelete}>
            Excluir
          </button>
        )}
        <span className="og-gap" />
        <button type="button" className="primary" onClick={save} disabled={!ok}>
          {isNew ? (f.loss ? 'Tirar do estoque' : 'Lançar compra') : 'Salvar'}
        </button>
      </div>
    </div>
  );
}

// =========================================================
// 💸 DESPESAS
// =========================================================
function ExpensesView({ store, st, periodName, onNew, onOpen, onPaid }) {
  const [cat, setCat] = useState('');
  const pendAll = store.expenses.filter((x) => x.status === 'pendente');
  const list = st.exps.filter((x) => !cat || x.cat === cat).sort((a, b) => b.date.localeCompare(a.date));
  const byCat = {};
  st.exps.forEach((x) => (byCat[x.cat || 'Outros'] = (byCat[x.cat || 'Outros'] || 0) + (x.amount || 0)));
  const maxCat = Math.max(1, ...Object.values(byCat));
  return (
    <div className="og-store-list">
      <div className="og-mcards og-shop-cards three">
        <StatCard ico="💸" label={`Despesas · ${periodName}`} value={fmtBRL(st.expenses)} tone={st.expenses ? 'neg' : ''} sub={st.revenue ? `${Math.round((st.expenses / st.revenue) * 100)}% do faturamento` : ''} />
        <StatCard ico="📤" label="A pagar" value={fmtBRL(pendAll.reduce((t, x) => t + (x.amount || 0), 0))} tone={pendAll.length ? 'warn' : ''} sub={`${pendAll.length} conta(s)`} />
        <StatCard ico="📦" label="Mercadoria comprada" value={fmtBRL(st.purchases)} sub="na aba 🏷️ Estoque" />
      </div>
      <div className="og-store-actions">
        <button type="button" className="og-btn primary" onClick={onNew}>
          ＋ Nova despesa
        </button>
        <small className="og-muted">Aluguel, embalagem, taxas da maquininha, anúncios… Saem do caixa e entram no lucro líquido.</small>
      </div>
      {Object.keys(byCat).length > 0 && (
        <section className="og-store-box">
          <h4>Por categoria</h4>
          {Object.entries(byCat)
            .sort((a, b) => b[1] - a[1])
            .map(([k, v]) => (
              <button key={k} type="button" className={`og-shop-catrow ${cat === k ? 'on' : ''}`} onClick={() => setCat(cat === k ? '' : k)}>
                <Mini label={k} v={v} max={maxCat} />
              </button>
            ))}
        </section>
      )}
      {pendAll.some((x) => !st.exps.includes(x)) && (
        <p className="og-muted">
          Também há contas a pagar de outros meses: {pendAll
            .filter((x) => !st.exps.includes(x))
            .map((x) => `${x.desc} (${dShort(x.dueDate || x.date)})`)
            .join(', ')}
          .
        </p>
      )}
      {!list.length && <p className="og-muted og-empty">Nenhuma despesa {cat ? `de “${cat}” ` : ''}em {periodName}.</p>}
      {list.map((x) => (
        <div key={x.id} className={`og-sale ${x.status}`}>
          <button type="button" className="og-sale-main" onClick={(e) => onOpen(e, x)}>
            <span className="og-sale-n">{dShort(x.date)}</span>
            <span className="og-sale-txt">
              <b>{x.desc}</b>
              <small>
                {x.cat}
                {x.status === 'pendente' && x.dueDate ? ` · vence ${dShort(x.dueDate)}` : ''}
              </small>
            </span>
            <span className="og-sale-val">
              <b className="neg">− {fmtBRL(x.amount)}</b>
            </span>
          </button>
          {x.status === 'pendente' ? (
            <button type="button" className="og-btn primary" onClick={() => onPaid(x)} title="Paguei: sai do caixa hoje">
              Paguei
            </button>
          ) : (
            <span className="og-inv-status paga">Pago</span>
          )}
        </div>
      ))}
    </div>
  );
}

function ExpenseEditor({ money, x, isNew, onSave, onDelete }) {
  const cats = money.store.settings.expenseCats;
  const [f, setF] = useState({ ...x, amountTxt: centsToInput(x.amount) });
  const set = (v) => setF((o) => ({ ...o, ...v }));
  const amount = parseMoney(f.amountTxt) || 0;
  const ok = (f.desc || '').trim() && amount > 0;
  const save = () => {
    if (!ok) return;
    const { amountTxt, ...rest } = f;
    onSave({ ...rest, desc: f.desc.trim(), amount });
  };
  return (
    <div className="og-form" onKeyDown={(e) => e.key === 'Enter' && e.target.tagName === 'INPUT' && (e.preventDefault(), save())}>
      <div className="og-row og-time">
        <label style={{ flex: 2 }}>
          <span className="og-lbl">O que foi</span>
          <input ref={focusFirst} value={f.desc} onChange={(e) => set({ desc: e.target.value })} placeholder="Ex.: sacolas, anúncio, aluguel" maxLength={60} />
        </label>
        <label>
          <span className="og-lbl">Valor (R$)</span>
          <input inputMode="decimal" value={f.amountTxt} onChange={(e) => set({ amountTxt: e.target.value })} placeholder="0,00" />
        </label>
      </div>
      <span className="og-lbl">Categoria</span>
      <div className="og-pay-pick">
        {cats.map((c) => (
          <button key={c} type="button" className={f.cat === c ? 'on' : ''} onClick={() => set({ cat: c })}>
            {c}
          </button>
        ))}
      </div>
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">Dia</span>
          <input type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} />
        </label>
        <label>
          <span className="og-lbl">Sai da conta</span>
          <select value={f.accountId || ''} onChange={(e) => set({ accountId: e.target.value })}>
            {money.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.emoji} {a.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">Situação</span>
          <div className="og-seg">
            <button type="button" className={f.status === 'pago' ? 'on' : ''} onClick={() => set({ status: 'pago' })}>
              Pago
            </button>
            <button type="button" className={f.status === 'pendente' ? 'on' : ''} onClick={() => set({ status: 'pendente' })}>
              A pagar
            </button>
          </div>
        </label>
        {f.status === 'pendente' && (
          <label>
            <span className="og-lbl">Vence em</span>
            <input type="date" value={f.dueDate || ''} onChange={(e) => set({ dueDate: e.target.value })} />
          </label>
        )}
      </div>
      <div className="og-actions">
        {!isNew && (
          <button type="button" className="danger" onClick={onDelete}>
            Excluir
          </button>
        )}
        <span className="og-gap" />
        <button type="button" className="primary" onClick={save} disabled={!ok}>
          {isNew ? `Lançar ${amount ? fmtBRL(amount) : ''}` : 'Salvar'}
        </button>
      </div>
    </div>
  );
}

// =========================================================
// 👥 CLIENTES
// =========================================================
function customerRows(store) {
  const map = new Map();
  store.customers.forEach((c) => map.set(norm(c.name), { c, count: 0, total: 0, last: '', pend: 0 }));
  store.sales.forEach((s) => {
    if (!s.customer) return;
    const k = norm(s.customer);
    if (!map.has(k)) map.set(k, { c: { id: `tmp_${k}`, name: s.customer, phone: '', notes: '', tmp: true }, count: 0, total: 0, last: '', pend: 0 });
    const r = map.get(k);
    r.count += 1;
    r.total += saleTotal(s);
    if (s.date > r.last) r.last = s.date;
    if (s.status === 'pendente') r.pend += saleTotal(s);
  });
  return [...map.values()];
}
function CustomersView({ store, onNew, onOpen, onSell }) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('total');
  const rows = customerRows(store)
    .filter((r) => !q.trim() || norm(`${r.c.name} ${r.c.phone || ''}`).includes(norm(q)))
    .sort((a, b) => (sort === 'name' ? a.c.name.localeCompare(b.c.name) : sort === 'last' ? b.last.localeCompare(a.last) : sort === 'pend' ? b.pend - a.pend : b.total - a.total));
  return (
    <div className="og-store-list">
      <div className="og-mfilters">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 Nome ou telefone…" />
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="total">Quem mais comprou</option>
          <option value="last">Compra mais recente</option>
          <option value="pend">Quem deve (a receber)</option>
          <option value="name">Nome</option>
        </select>
        <button type="button" className="og-btn primary" onClick={onNew}>
          ＋ Cliente
        </button>
      </div>
      {!rows.length && <p className="og-muted og-empty">Nenhum cliente ainda. Eles aparecem sozinhos quando você põe o nome na venda.</p>}
      <div className="og-cli-grid">
        {rows.map((r) => (
          <div key={r.c.id} className={`og-cli ${r.pend ? 'owes' : ''}`}>
            <button type="button" className="og-cli-main" onClick={(e) => onOpen(e, r.c)}>
              <span className="og-cli-av">{r.c.name.trim().charAt(0).toUpperCase()}</span>
              <span className="og-prod-txt">
                <b>{r.c.name}</b>
                <small>{r.c.phone || (r.last ? `última compra ${dShort(r.last)}` : 'sem compras ainda')}</small>
              </span>
            </button>
            <div className="og-prod-nums three">
              <span>
                <small>Compras</small>
                <b>{r.count}</b>
              </span>
              <span>
                <small>Total</small>
                <b className="pos">{fmtBRL(r.total)}</b>
              </span>
              <span>
                <small>Deve</small>
                <b className={r.pend ? 'neg' : ''}>{r.pend ? fmtBRL(r.pend) : '—'}</b>
              </span>
            </div>
            <div className="og-prod-btns">
              <button type="button" onClick={() => onSell(r.c.name)}>
                🛒 Vender
              </button>
              <button type="button" onClick={(e) => onOpen(e, r.c)}>
                ✎ Ficha
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CustomerEditor({ store, c, isNew, onSave, onDelete, onSell }) {
  const [f, setF] = useState({ ...c });
  const set = (v) => setF((o) => ({ ...o, ...v }));
  const ok = (f.name || '').trim();
  const sales = store.sales.filter((s) => s.customer && norm(s.customer) === norm(c.name)).sort((a, b) => b.date.localeCompare(a.date));
  const total = sales.reduce((t, s) => t + saleTotal(s), 0);
  const save = () => {
    if (!ok) return;
    const { tmp, ...rest } = f;
    onSave({ ...rest, id: tmp ? uid('cli') : rest.id, name: f.name.trim() }, isNew ? null : c.name);
  };
  return (
    <div className="og-form" onKeyDown={(e) => e.key === 'Enter' && e.target.tagName === 'INPUT' && (e.preventDefault(), save())}>
      <label>
        <span className="og-lbl">Nome</span>
        <input ref={isNew ? focusFirst : undefined} value={f.name} onChange={(e) => set({ name: e.target.value })} maxLength={40} />
      </label>
      <label>
        <span className="og-lbl">Telefone / WhatsApp</span>
        <input value={f.phone || ''} onChange={(e) => set({ phone: e.target.value })} placeholder="opcional" maxLength={30} />
      </label>
      <label>
        <span className="og-lbl">Anotações</span>
        <textarea rows={2} value={f.notes || ''} onChange={(e) => set({ notes: e.target.value })} placeholder="Ex.: endereço, preferências, tamanho…" maxLength={300} />
      </label>
      {!isNew && (
        <>
          <span className="og-lbl">
            Compras ({sales.length}) · {fmtBRL(total)}
          </span>
          <div className="og-cli-hist">
            {!sales.length && <p className="og-muted">Nenhuma compra ainda.</p>}
            {sales.slice(0, 30).map((s) => (
              <div key={s.id} className={s.status}>
                <span>{dShort(s.date)}</span>
                <span>
                  #{s.n} · {itemsText(store, s)}
                </span>
                <b className={s.status === 'pendente' ? 'neg' : 'pos'}>{fmtBRL(saleTotal(s))}</b>
              </div>
            ))}
          </div>
        </>
      )}
      <div className="og-actions">
        {!isNew && !c.tmp && (
          <button type="button" className="danger" onClick={onDelete}>
            Excluir
          </button>
        )}
        {!isNew && (
          <button type="button" onClick={() => onSell(c.name)}>
            🛒 Nova venda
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

// =========================================================
// ⚙ CONFIGURAR · ✍️ ESCREVER DADOS
// =========================================================
function StoreSettings({ money, onSave }) {
  const s = money.store.settings;
  const [f, setF] = useState({ name: s.name || 'Minha loja', emoji: s.emoji || '🏪', accountId: s.accountId || '', goalTxt: centsToInput(s.goal || 0), channels: money.store.channels.join(', '), expenseCats: s.expenseCats.join(', ') });
  const set = (v) => setF((o) => ({ ...o, ...v }));
  const list = (t) => [...new Set(String(t).split(',').map((x) => x.trim()).filter(Boolean))];
  const save = () => onSave({ name: f.name.trim() || 'Minha loja', emoji: f.emoji, accountId: f.accountId || null, goal: parseMoney(f.goalTxt) || 0, expenseCats: list(f.expenseCats).length ? list(f.expenseCats) : s.expenseCats }, list(f.channels));
  return (
    <div className="og-form" onKeyDown={(e) => e.key === 'Enter' && e.target.tagName === 'INPUT' && (e.preventDefault(), save())}>
      <div className="og-row">
        <EmojiTableButton className="og-emoji-btn" label={<span className="og-emoji-now">{f.emoji}</span>} onPick={(v) => set({ emoji: v })} />
        <input className="og-title-in" value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Nome da loja" maxLength={40} />
      </div>
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">Conta do caixa (padrão)</span>
          <select value={f.accountId} onChange={(e) => set({ accountId: e.target.value })}>
            <option value="">A primeira conta</option>
            {money.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.emoji} {a.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="og-lbl">Meta de faturamento do mês</span>
          <input inputMode="decimal" value={f.goalTxt} onChange={(e) => set({ goalTxt: e.target.value })} placeholder="0,00" />
        </label>
      </div>
      <label>
        <span className="og-lbl">Canais de venda (separe por vírgula)</span>
        <input value={f.channels} onChange={(e) => set({ channels: e.target.value })} />
      </label>
      <label>
        <span className="og-lbl">Categorias de despesa (separe por vírgula)</span>
        <input value={f.expenseCats} onChange={(e) => set({ expenseCats: e.target.value })} />
      </label>
      <div className="og-actions">
        <span className="og-gap" />
        <button type="button" className="primary" onClick={save}>
          Salvar
        </button>
      </div>
    </div>
  );
}

const WRITE_HELP = `[Produtos]
- 🧁 Brigadeiro | Preço: 3,50 | Custo: 1,20 | Estoque: 40 | Mínimo: 10 | Categoria: Doces
[Clientes]
- Ana Souza | Telefone: 11 99999-0000
[Vendas]
- 06/12/2026 | 3x Brigadeiro, 1x Bolo @ 12,00 | Pagamento: Pix | Cliente: Ana Souza | Situação: Pago
[Compras de estoque]
- 05/12/2026 | 50x Brigadeiro | Custo: 1,20 | Fornecedor: Atacadão
[Despesas]
- 01/12/2026 | Sacolas | 45,00 | Categoria: Embalagem | Situação: A pagar`;
function WriteModal({ text, onClose, onSave }) {
  const [t, setT] = useState(text);
  const [help, setHelp] = useState(false);
  return (
    <div
      className="og-shop-modal-bg"
      data-wm-top
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="og-shop-modal" role="dialog" aria-label="Escrever dados da loja">
        <div className="og-shop-modal-head">
          <b>✍️ Escrever / colar dados da loja</b>
          <button type="button" className="og-x" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </div>
        <p className="og-muted">
          Edite, apague linhas ou cole novas. Ao salvar, nada é apagado da loja: o que já existe é atualizado e o que é novo é adicionado.{' '}
          <button type="button" className="og-link" onClick={() => setHelp((v) => !v)}>
            {help ? 'esconder exemplo' : 'ver exemplo'}
          </button>
        </p>
        {help && <pre className="og-shop-help">{WRITE_HELP}</pre>}
        <textarea autoFocus value={t} onChange={(e) => setT(e.target.value)} spellCheck={false} placeholder={WRITE_HELP} />
        <div className="og-actions">
          <button type="button" onClick={onClose}>
            Cancelar
          </button>
          <span className="og-gap" />
          <button type="button" className="primary" onClick={() => onSave(t)}>
            Salvar dados
          </button>
        </div>
      </div>
    </div>
  );
}
