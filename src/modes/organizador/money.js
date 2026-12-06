// =========================================================
// 💰 DINHEIRO — tudo preenchido à mão (nada vai para banco nenhum)
// Valores em centavos (inteiros), para a conta nunca "quebrar".
// money.accounts  bancos e carteiras (saldo inicial)
// money.cards     cartões de cada banco: crédito (limite, fechamento,
//                 vencimento → fatura) ou débito (sai na hora do banco)
// money.cats      categorias de saída e de entrada (com limite do mês)
// money.txs       lançamentos: out (saída) · in (entrada) · move (transferência)
//                 · cardpay (pagamento de fatura: sai do banco, não é gasto novo)
//                 Compra no crédito: out com cardId → entra na fatura, não no saldo.
// money.bills     contas fixas do mês (aluguel, internet, salário…)
// money.goals     metas/cofrinhos (quanto falta para juntar)
// =========================================================
import { parseDateKey, toDateKey } from '../../atualizacao2_0/TaskUpdate.js';

const mk = (id, name, emoji, color, type) => ({ id, name, emoji, color, type });
export const DEFAULT_MONEY = {
  accounts: [
    { id: 'a_banco', name: 'Banco', emoji: '🏦', color: '#228be6', initial: 0 },
    { id: 'a_carteira', name: 'Carteira', emoji: '👛', color: '#40c057', initial: 0 }
  ],
  cats: [
    mk('m_mercado', 'Mercado', '🛒', '#40c057', 'out'),
    mk('m_comida', 'Comida', '🍔', '#fd7e14', 'out'),
    mk('m_casa', 'Casa', '🏠', '#228be6', 'out'),
    mk('m_contas', 'Contas', '💡', '#fab005', 'out'),
    mk('m_transporte', 'Transporte', '🚗', '#15aabf', 'out'),
    mk('m_saude', 'Saúde', '💊', '#fa5252', 'out'),
    mk('m_estudos', 'Estudos', '📚', '#4c6ef5', 'out'),
    mk('m_lazer', 'Lazer', '🎮', '#be4bdb', 'out'),
    mk('m_compras', 'Compras', '🛍️', '#e64980', 'out'),
    mk('m_outros', 'Outros', '📦', '#868e96', 'out'),
    mk('m_salario', 'Salário', '💰', '#12b886', 'in'),
    mk('m_extra', 'Renda extra', '💵', '#82c91e', 'in'),
    mk('m_presente', 'Presente', '🎁', '#e64980', 'in'),
    mk('m_rend', 'Rendimentos', '📈', '#20c997', 'in'),
    mk('m_vendas', 'Vendas da loja', '🛍️', '#7950f2', 'in'),
    mk('m_estoque', 'Estoque da loja', '📦', '#fd7e14', 'out')
  ],
  cards: [],
  txs: [],
  bills: [],
  goals: [],
  budgets: {}
};

const arr = (v) => (Array.isArray(v) ? v : []);
// a loja (Fluxo de caixa → Loja) usa estas duas categorias: entram se faltarem
const STORE_CATS = ['m_vendas', 'm_estoque'];
const withStoreCats = (cats) => {
  const miss = DEFAULT_MONEY.cats.filter((c) => STORE_CATS.includes(c.id) && !cats.some((x) => x.id === c.id));
  return miss.length ? [...cats, ...miss] : cats;
};
// 🛍️ LOJA: produtos (catálogo), vendas e entradas de estoque
const normalizeStore = (st) => {
  const r = st && typeof st === 'object' ? st : {};
  return {
    products: arr(r.products),
    sales: arr(r.sales),
    restocks: arr(r.restocks),
    categories: arr(r.categories).length ? r.categories : ['Geral'],
    channels: arr(r.channels).length ? r.channels : ['Loja física', 'Instagram', 'WhatsApp', 'Site', 'Feira', 'Outro']
  };
};
export const normalizeMoney = (m) => {
  const r = m && typeof m === 'object' ? m : {};
  return {
    accounts: Array.isArray(r.accounts) && r.accounts.length ? r.accounts : DEFAULT_MONEY.accounts,
    cats: withStoreCats(Array.isArray(r.cats) ? r.cats : DEFAULT_MONEY.cats),
    store: normalizeStore(r.store),
    cards: arr(r.cards),
    txs: arr(r.txs),
    bills: arr(r.bills),
    goals: arr(r.goals),
    budgets: r.budgets && typeof r.budgets === 'object' ? r.budgets : {}
  };
};

// ---------- valores ----------
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const fmtBRL = (cents) => BRL.format((Number(cents) || 0) / 100);
/** "1.234,56" · "1234.5" · "12" · "R$ 9,90" → centavos (ou null) */
export const parseMoney = (txt) => {
  let s = String(txt || '')
    .replace(/[R$\s]/g, '')
    .replace(/[^\d.,-]/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if ((s.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(s)) s = s.replace(/\./g, '');
  const v = Number(s);
  return Number.isFinite(v) ? Math.round(Math.abs(v) * 100) : null;
};
export const centsToInput = (c) => (c ? (c / 100).toFixed(2).replace('.', ',') : '');

// ---------- contas e mês ----------
export const inMonth = (dk, ym) => Boolean(dk) && dk.slice(0, 7) === ym;
const pad = (n) => String(n).padStart(2, '0');
export const cardOf = (money, id) => money.cards.find((c) => c.id === id) || null;
/** Compra no cartão de crédito? (não mexe no saldo do banco: vai para a fatura) */
export const isCreditTx = (money, t) => {
  if (t.type !== 'out' || !t.cardId) return false;
  const c = cardOf(money, t.cardId);
  return Boolean(c && c.type === 'credit');
};
export const balanceOf = (money, accId, until = null) => {
  const acc = money.accounts.find((a) => a.id === accId);
  let v = acc ? Number(acc.initial) || 0 : 0;
  money.txs.forEach((t) => {
    if (until && t.date > until) return;
    if (t.type === 'in' && t.accountId === accId) v += t.amount;
    else if (t.type === 'out' && t.accountId === accId && !isCreditTx(money, t)) v -= t.amount;
    else if (t.type === 'cardpay' && t.accountId === accId) v -= t.amount;
    else if (t.type === 'move') {
      if (t.accountId === accId) v -= t.amount;
      if (t.toAccountId === accId) v += t.amount;
    }
  });
  return v;
};

// ---------- cartão de crédito e faturas ----------
// Fatura = mês em que ela FECHA ('AAAA-MM'). Compra depois do fechamento
// cai na fatura do mês seguinte. Vencimento: no mesmo mês do fechamento
// se o dia de vencimento for depois do fechamento; senão, no mês seguinte.
export const invoiceOf = (card, dk) => {
  const d = parseDateKey(dk);
  const close = Math.max(1, Number(card.closeDay) || 1);
  const shift = d.getDate() > close ? 1 : 0;
  const c = new Date(d.getFullYear(), d.getMonth() + shift, 1);
  return `${c.getFullYear()}-${pad(c.getMonth() + 1)}`;
};
const addYm = (ym, n) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
export const invoiceDue = (card, inv) => {
  const [y, m] = inv.split('-').map(Number);
  const due = Math.max(1, Number(card.dueDay) || 10);
  const mm = m - 1 + (due <= (Number(card.closeDay) || 1) ? 1 : 0);
  const last = new Date(y, mm + 1, 0).getDate();
  return toDateKey(new Date(y, mm, Math.min(due, last)));
};
export const invoiceClose = (card, inv) => {
  const [y, m] = inv.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return `${inv}-${pad(Math.min(Number(card.closeDay) || 1, last))}`;
};
export const invoiceItems = (money, card, inv) => money.txs.filter((t) => t.type === 'out' && t.cardId === card.id && invoiceOf(card, t.date) === inv);
export const invoiceTotal = (money, card, inv) => invoiceItems(money, card, inv).reduce((s, t) => s + t.amount, 0);
export const invoicePaid = (money, card, inv) => money.txs.filter((t) => t.type === 'cardpay' && t.cardId === card.id && t.invoice === inv).reduce((s, t) => s + t.amount, 0);
/** Faturas que vencem no mês ym (de todos os cartões de crédito) */
export const invoicesDueIn = (money, ym) => {
  const out = [];
  money.cards
    .filter((c) => c.type === 'credit')
    .forEach((card) => {
      [-1, 0, 1].forEach((n) => {
        const inv = addYm(ym, n);
        const due = invoiceDue(card, inv);
        if (!due.startsWith(ym)) return;
        const total = invoiceTotal(money, card, inv);
        const paid = invoicePaid(money, card, inv);
        if (!total && !paid) return;
        out.push({ card, inv, due, close: invoiceClose(card, inv), total, paid, left: Math.max(0, total - paid) });
      });
    });
  return out.sort((a, b) => a.due.localeCompare(b.due));
};
/** Quanto do limite está em uso (compras ainda não pagas) */
export const cardUsed = (money, card) => {
  let v = 0;
  money.txs.forEach((t) => {
    if (t.cardId !== card.id) return;
    if (t.type === 'out') v += t.amount;
    else if (t.type === 'cardpay') v -= t.amount;
  });
  return Math.max(0, v);
};
export const invoicesOn = (money, dk) => invoicesDueIn(money, dk.slice(0, 7)).filter((x) => x.due === dk);
/** "a:<conta>" ou "c:<cartão>" → { accountId, cardId } (o que paga a compra) */
export const decodeSource = (money, v) => {
  if (v && v.startsWith('c:')) {
    const c = cardOf(money, v.slice(2));
    if (c) return { accountId: c.accountId, cardId: c.id };
  }
  return { accountId: v ? v.slice(2) : (money.accounts[0] || {}).id, cardId: null };
};
export const encodeSource = (t) => (t.cardId ? `c:${t.cardId}` : `a:${t.accountId}`);

export const totalBalance = (money, until = null) => money.accounts.reduce((s, a) => s + balanceOf(money, a.id, until), 0);
export const monthTotals = (money, ym) => {
  let inc = 0;
  let out = 0;
  money.txs.forEach((t) => {
    if (!inMonth(t.date, ym)) return;
    if (t.type === 'in') inc += t.amount;
    else if (t.type === 'out') out += t.amount;
  });
  return { inc, out, net: inc - out };
};
export const spendByCat = (money, ym, type = 'out') => {
  const per = {};
  money.txs.forEach((t) => {
    if (t.type !== type || !inMonth(t.date, ym)) return;
    const k = t.catId || '_';
    per[k] = (per[k] || 0) + t.amount;
  });
  return per;
};

// ---------- contas fixas ----------
export const billDue = (bill, ym) => {
  const [y, m] = ym.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return `${ym}-${String(Math.min(Math.max(1, bill.day || 1), last)).padStart(2, '0')}`;
};
export const billActive = (bill, ym) => (!bill.since || ym >= bill.since.slice(0, 7)) && (!bill.until || ym <= bill.until.slice(0, 7));
export const billPaidTx = (money, bill, ym) => money.txs.find((t) => t.billId === bill.id && inMonth(t.date, ym)) || null;
/** Contas fixas que vencem no dia dk (para o calendário do Mês) */
export const billsOn = (money, dk) => {
  const ym = dk.slice(0, 7);
  return money.bills.filter((b) => billActive(b, ym) && billDue(b, ym) === dk).map((b) => ({ bill: b, paid: Boolean(billPaidTx(money, b, ym)) }));
};

export const monthLabel = (ym) => {
  const d = parseDateKey(`${ym}-01`);
  return d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
};
export const csvOfMonth = (money, ym) => {
  const acc = (id) => (money.accounts.find((a) => a.id === id) || {}).name || '';
  const cat = (id) => (money.cats.find((c) => c.id === id) || {}).name || '';
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Data', 'Tipo', 'Descrição', 'Categoria', 'Conta', 'Para a conta', 'Valor']];
  money.txs
    .filter((t) => inMonth(t.date, ym))
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((t) =>
      rows.push([
        parseDateKey(t.date).toLocaleDateString('pt-BR'),
        { in: 'Entrada', out: t.cardId ? 'Saída (cartão)' : 'Saída', move: 'Transferência', cardpay: 'Pagamento de fatura' }[t.type],
        t.note || '',
        cat(t.catId),
        `${acc(t.accountId)}${t.cardId ? ` · ${(money.cards.find((c) => c.id === t.cardId) || {}).name || ''}` : ''}`,
        t.type === 'move' ? acc(t.toAccountId) : '',
        ((t.type === 'out' || t.type === 'cardpay' ? -t.amount : t.amount) / 100).toFixed(2).replace('.', ',')
      ])
    );
  return `﻿${rows.map((r) => r.map(q).join(';')).join('\r\n')}`;
};

// =========================================================
// 📈 FLUXO DE CAIXA (regime de caixa: o que entra e sai das contas)
// • Realizado: entradas, saídas no saldo/Pix/débito e pagamentos de fatura.
//   Compra no crédito só sai do caixa quando a fatura é paga.
// • Previsto (opcional): contas fixas ainda não pagas e faturas em aberto,
//   no dia do vencimento. Atrasadas entram hoje.
// • Transferência entre as suas contas não muda o total (só numa conta).
// =========================================================
const dayBefore = (dk) => {
  const d = parseDateKey(dk);
  return toDateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1));
};
export const startBalance = (money, fromDk, accountId) => (accountId ? balanceOf(money, accountId, dayBefore(fromDk)) : totalBalance(money, dayBefore(fromDk)));
const monthsBetween = (fromDk, toDk) => {
  const out = [];
  let ym = fromDk.slice(0, 7);
  while (ym <= toDk.slice(0, 7)) {
    out.push(ym);
    ym = addYm(ym, 1);
  }
  return out;
};
export function cashEvents(money, fromDk, toDk, { projected = true, accountId = '', today } = {}) {
  const ev = [];
  const inRange = (dk) => dk >= fromDk && dk <= toDk;
  const accOk = (id) => !accountId || id === accountId;
  money.txs.forEach((t) => {
    if (!inRange(t.date)) return;
    if (t.type === 'in' && accOk(t.accountId)) ev.push({ date: t.date, amount: t.amount, label: t.note, catId: t.catId, kind: 'real', tx: t });
    else if (t.type === 'out' && !isCreditTx(money, t) && accOk(t.accountId)) ev.push({ date: t.date, amount: -t.amount, label: t.note, catId: t.catId, kind: 'real', tx: t });
    else if (t.type === 'cardpay' && accOk(t.accountId)) ev.push({ date: t.date, amount: -t.amount, label: t.note || 'Pagamento de fatura', kind: 'real', tx: t, card: true });
    else if (t.type === 'move' && accountId) {
      if (t.accountId === accountId) ev.push({ date: t.date, amount: -t.amount, label: t.note || 'Transferência', kind: 'real', tx: t, move: true });
      if (t.toAccountId === accountId) ev.push({ date: t.date, amount: t.amount, label: t.note || 'Transferência', kind: 'real', tx: t, move: true });
    }
  });
  if (projected && today) {
    // vendas a receber (fiado, boleto, crédito parcelado…): entram no dia combinado
    (money.store ? money.store.sales : []).forEach((sale) => {
      if (sale.status !== 'pendente' || !accOk(sale.accountId)) return;
      const dk = (sale.dueDate || sale.date) < today ? today : sale.dueDate || sale.date;
      if (!inRange(dk)) return;
      ev.push({ date: dk, amount: saleTotal(sale), label: `Venda a receber${sale.customer ? ` · ${sale.customer}` : ''}`, catId: 'm_vendas', kind: 'prev', late: (sale.dueDate || sale.date) < today });
    });
    const place = (due) => (due < today ? today : due);
    monthsBetween(fromDk, toDk).forEach((ym) => {
      money.bills.forEach((b) => {
        if (!billActive(b, ym) || billPaidTx(money, b, ym) || !accOk(b.accountId)) return;
        const dk = place(billDue(b, ym));
        if (!inRange(dk) || (billDue(b, ym) < today && ym !== today.slice(0, 7))) return;
        ev.push({ date: dk, amount: b.type === 'in' ? b.amount : -b.amount, label: b.title, catId: b.catId, kind: 'prev', late: billDue(b, ym) < today });
      });
      invoicesDueIn(money, ym).forEach((x) => {
        if (!x.left || !accOk(x.card.accountId)) return;
        const dk = place(x.due);
        if (!inRange(dk) || (x.due < today && ym !== today.slice(0, 7))) return;
        ev.push({ date: dk, amount: -x.left, label: `Fatura ${x.card.name}`, kind: 'prev', card: true, late: x.due < today });
      });
    });
  }
  return ev.sort((a, b) => a.date.localeCompare(b.date));
}

/** Todas as faturas que o cartão já teve (com compra ou pagamento) + a atual, da mais nova para a mais antiga */
export function cardInvoices(money, card, today) {
  const set = new Set([invoiceOf(card, today)]);
  money.txs.forEach((t) => {
    if (t.cardId !== card.id) return;
    if (t.type === 'out') set.add(invoiceOf(card, t.date));
    else if (t.type === 'cardpay' && t.invoice) set.add(t.invoice);
  });
  return [...set]
    .sort((a, b) => b.localeCompare(a))
    .map((inv) => {
      const total = invoiceTotal(money, card, inv);
      const paid = invoicePaid(money, card, inv);
      const due = invoiceDue(card, inv);
      const close = invoiceClose(card, inv);
      const left = Math.max(0, total - paid);
      const status = total === 0 ? 'Vazia' : left === 0 ? 'Paga' : close >= today ? 'Aberta' : due < today ? 'Atrasada' : 'Fechada';
      return { inv, total, paid, left, due, close, status };
    });
}
/** Fundo do chip do cartão (cor escolhida) */
export const chipBg = (c) => (c ? `linear-gradient(135deg, ${c}, color-mix(in srgb, ${c} 62%, #000))` : undefined);


// =========================================================
// 🛍️ LOJA — contas da loja (valores em centavos)
// produto: { id, name, emoji, sku, category, cost, price, initial (estoque inicial), min, unit, active }
// venda:   { id, n, date, items: [{ productId, qty, price, cost }], discount, shipping,
//            payment, channel, customer, accountId, status: 'pago' | 'pendente', dueDate, txId }
// entrada de estoque: { id, date, productId, qty, unitCost, supplier, accountId, txId }
// Venda paga e entrada de estoque viram lançamentos no Dinheiro (txId), então
// entram no saldo dos bancos e no fluxo de caixa sozinhas.
// =========================================================
export const saleSubtotal = (s) => (s.items || []).reduce((t, it) => t + (Number(it.qty) || 0) * (Number(it.price) || 0), 0);
export const saleTotal = (s) => Math.max(0, saleSubtotal(s) - (s.discount || 0) + (s.shipping || 0));
export const saleCost = (s) => (s.items || []).reduce((t, it) => t + (Number(it.qty) || 0) * (Number(it.cost) || 0), 0);
export const soldQty = (store, productId, from, to) =>
  store.sales.reduce((t, s) => (from && s.date < from) || (to && s.date > to) ? t : t + (s.items || []).filter((it) => it.productId === productId).reduce((q, it) => q + (Number(it.qty) || 0), 0), 0);
export const stockOf = (store, p) => {
  let v = Number(p.initial) || 0;
  store.restocks.forEach((r) => r.productId === p.id && (v += Number(r.qty) || 0));
  return v - soldQty(store, p.id);
};
export const PAYMENTS = [
  ['pix', 'Pix', '⚡'],
  ['dinheiro', 'Dinheiro', '💵'],
  ['debito', 'Débito', '💳'],
  ['credito', 'Crédito', '💳'],
  ['boleto', 'Boleto', '🧾'],
  ['fiado', 'Fiado / a receber', '📒']
];
/** Lança (ou atualiza) o lançamento do Dinheiro ligado a uma venda paga / entrada de estoque */
export function syncStoreTx(money, kind, item) {
  let txs = money.txs.filter((t) => !(item.txId && t.id === item.txId));
  let txId = null;
  if (kind === 'sale' && item.status === 'pago' && saleTotal(item) > 0) {
    txId = item.txId || `t_sale_${item.id}`;
    txs = [...txs, { id: txId, type: 'in', amount: saleTotal(item), note: `Venda #${item.n}${item.customer ? ` · ${item.customer}` : ''}`, catId: 'm_vendas', accountId: item.accountId, date: item.paidDate || item.date, at: Date.now(), saleId: item.id }];
  }
  if (kind === 'restock' && item.accountId && (Number(item.qty) || 0) * (Number(item.unitCost) || 0) > 0) {
    txId = item.txId || `t_rs_${item.id}`;
    const prod = money.store.products.find((p) => p.id === item.productId);
    txs = [...txs, { id: txId, type: 'out', amount: (Number(item.qty) || 0) * (Number(item.unitCost) || 0), note: `Estoque: ${item.qty}× ${prod ? prod.name : 'produto'}${item.supplier ? ` · ${item.supplier}` : ''}`, catId: 'm_estoque', accountId: item.accountId, date: item.date, at: Date.now(), restockId: item.id }];
  }
  return { txs, txId };
}
