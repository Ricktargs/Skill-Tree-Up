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
import { gameNow } from '../../shared/gameDay.js';
import { tx as trad, getLocale } from '../../i18n/index.jsx';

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
    mk('m_estoque', 'Estoque da loja', '📦', '#fd7e14', 'out'),
    mk('m_loja', 'Despesas da loja', '🏪', '#f06595', 'out')
  ],
  cards: [],
  txs: [],
  bills: [],
  goals: [],
  budgets: {}
};

const arr = (v) => (Array.isArray(v) ? v : []);
// a loja (Fluxo de caixa → Loja) usa estas duas categorias: entram se faltarem
const STORE_CATS = ['m_vendas', 'm_estoque', 'm_loja'];
const withStoreCats = (cats) => {
  const miss = DEFAULT_MONEY.cats.filter((c) => STORE_CATS.includes(c.id) && !cats.some((x) => x.id === c.id));
  return miss.length ? [...cats, ...miss] : cats;
};
// 🛍️ LOJA: produtos (catálogo), vendas, entradas de estoque, despesas e clientes
export const STORE_EXPENSE_CATS = ['Embalagem', 'Frete / envio', 'Taxas e tarifas', 'Marketing', 'Aluguel', 'Contas', 'Salários', 'Equipamentos', 'Outros'];
const normalizeStore = (st) => {
  const r = st && typeof st === 'object' ? st : {};
  const set = r.settings && typeof r.settings === 'object' ? r.settings : {};
  return {
    products: arr(r.products),
    sales: arr(r.sales),
    restocks: arr(r.restocks),
    expenses: arr(r.expenses),
    customers: arr(r.customers),
    settings: { name: 'Minha loja', emoji: '🏪', accountId: null, goal: 0, ...set, expenseCats: arr(set.expenseCats).length ? set.expenseCats : STORE_EXPENSE_CATS },
    categories: arr(r.categories).length ? r.categories : ['Geral'],
    channels: arr(r.channels).length ? r.channels : ['Loja física', 'Instagram', 'WhatsApp', 'Site', 'Feira', 'Outro']
  };
};
// Antes, o "Saldo atual (Pix)" era o total do banco com o cofrinho dentro
// (e o disponível = Pix − cofrinho). Agora o Pix é só o dinheiro solto
// (igual ao app do banco) e o cofrinho fica à parte. Para o número que a
// pessoa já tinha digitado no Pix continuar o mesmo, cada banco antigo com
// cofrinho ganha uma vez um ajuste com o valor guardado (id fixo: não duplica).
const splitPixFromPiggy = (accounts, txs) => {
  let extra = null;
  const accs = accounts.map((a) => {
    if (!a || a.pixSplit) return a;
    const saved = txs.reduce((t, x) => (x && x.type === 'piggy' && x.accountId === a.id ? t + (x.dir === 'out' ? -x.amount : x.amount) : t), 0);
    const id = `t_pixsplit_${a.id}`;
    if (saved > 0 && !txs.some((x) => x && x.id === id)) {
      extra = extra || [];
      extra.push({ id, type: 'in', amount: saved, note: trad('Cofrinho separado do Pix'), catId: null, accountId: a.id, date: toDateKey(gameNow()), at: 0, adj: true });
    }
    return { ...a, pixSplit: true };
  });
  return { accounts: accs, txs: extra ? [...txs, ...extra] : txs };
};

// 🔁 GASTOS RECORRENTES DO CARTÃO (assinaturas: streaming, academia…)
// card.recurring = [{ id, note, emoji, amount, catId, from: 'AAAA-MM', skip: ['AAAA-MM'] }]
// Cada fatura, desde `from` até a fatura aberta de agora, ganha o lançamento
// sozinho (id fixo: não duplica). Apagar o de um mês só pula aquele mês.
export const recurringTxId = (r, inv) => `t_rec_${r.id}_${inv}`;
function withRecurring(cards, txs) {
  const extra = [];
  const has = new Set(txs.map((t) => t.id));
  const today = toDateKey();
  cards.forEach((card) =>
    arr(card.recurring).forEach((r) => {
      if (!r || !r.id || !r.from || !(r.amount > 0)) return;
      const cur = invoiceOf(card, today);
      const last = r.from > cur ? r.from : cur;
      for (let inv = r.from, n = 0; inv <= last && n < 240; inv = addYm(inv, 1), n += 1) {
        const id = recurringTxId(r, inv);
        if (has.has(id) || (r.skip || []).includes(inv) || (r.until && inv > r.until)) continue;
        extra.push({ id, type: 'out', amount: r.amount, note: r.note || '', emoji: r.emoji || '', catId: r.catId || null, accountId: card.accountId, cardId: card.id, date: invoiceClose(card, inv), at: 0, recId: r.id, recInv: inv });
      }
    })
  );
  return extra.length ? [...txs, ...extra] : txs;
}

export const normalizeMoney = (m) => {
  const r = m && typeof m === 'object' ? m : {};
  const split = splitPixFromPiggy(Array.isArray(r.accounts) && r.accounts.length ? r.accounts : DEFAULT_MONEY.accounts, arr(r.txs));
  const cards = arr(r.cards);
  return {
    accounts: split.accounts,
    cats: withStoreCats(Array.isArray(r.cats) ? r.cats : DEFAULT_MONEY.cats),
    store: normalizeStore(r.store),
    cards,
    debts: arr(r.debts),
    txs: withRecurring(cards, split.txs),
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
  // com os dois sinais, o último é o decimal: "1.234,56" e "1,234.56"
  if (s.includes(',') && s.lastIndexOf('.') > s.lastIndexOf(',')) s = s.replace(/,/g, '');
  else if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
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
/** Quanto do limite está em uso pelas compras lançadas (sem o ajuste manual) */
export const cardUsedRaw = (money, card) => {
  let v = 0;
  money.txs.forEach((t) => {
    if (t.cardId !== card.id) return;
    if (t.type === 'out') v += t.amount;
    else if (t.type === 'cardpay') v -= t.amount;
  });
  return v;
};
/** Consumido do limite: compras não pagas + ajuste que você ditou no cartão (usedAdj) */
export const cardUsed = (money, card) => Math.max(0, cardUsedRaw(money, card) + (Number(card.usedAdj) || 0));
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
    if (!inMonth(t.date, ym) || t.adj) return; // ajuste de saldo não é entrada/gasto do mês
    if (t.type === 'in') inc += t.amount;
    else if (t.type === 'out') out += t.amount;
  });
  return { inc, out, net: inc - out };
};
export const spendByCat = (money, ym, type = 'out') => {
  const per = {};
  money.txs.forEach((t) => {
    if (t.type !== type || !inMonth(t.date, ym) || t.adj) return;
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
export const billPaidTx = (money, bill, ym) => money.txs.find((t) => t.billId === bill.id && (t.billYm ? t.billYm === ym : inMonth(t.date, ym))) || null; // billYm: o mês que ela quita, mesmo paga depois
/** Contas fixas que vencem no dia dk (para o calendário do Mês) */
export const billsOn = (money, dk) => {
  const ym = dk.slice(0, 7);
  return money.bills.filter((b) => billActive(b, ym) && billDue(b, ym) === dk).map((b) => ({ bill: b, paid: Boolean(billPaidTx(money, b, ym)) }));
};

export const monthLabel = (ym) => {
  const d = parseDateKey(`${ym}-01`);
  return d.toLocaleDateString(getLocale(), { month: 'long', year: 'numeric' });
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
        { in: 'Entrada', out: t.cardId ? 'Saída (cartão)' : 'Saída', move: 'Transferência', cardpay: 'Pagamento de fatura', piggy: t.dir === 'out' ? 'Resgate do cofrinho' : 'Guardado no cofrinho' }[t.type],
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
const LATE_MONTHS = 12; // até quantos meses atrás procura contas e faturas atrasadas
export function cashEvents(money, fromDk, toDk, { projected = true, accountId = '', today } = {}) {
  const ev = [];
  const inRange = (dk) => dk >= fromDk && dk <= toDk;
  const accOk = (id) => !accountId || id === accountId;
  money.txs.forEach((t) => {
    if (!inRange(t.date)) return;
    const store = Boolean(t.saleId || t.restockId || t.expenseId);
    if (t.type === 'in' && accOk(t.accountId)) ev.push({ date: t.date, amount: t.amount, label: t.note, catId: t.catId, kind: 'real', tx: t, store });
    else if (t.type === 'out' && !isCreditTx(money, t) && accOk(t.accountId)) ev.push({ date: t.date, amount: -t.amount, label: t.note, catId: t.catId, kind: 'real', tx: t, store });
    else if (t.type === 'cardpay' && accOk(t.accountId)) ev.push({ date: t.date, amount: -t.amount, label: t.note || trad('Pagamento de fatura'), kind: 'real', tx: t, card: true });
    else if (t.type === 'move' && accountId) {
      if (t.accountId === accountId) ev.push({ date: t.date, amount: -t.amount, label: t.note || trad('Transferência'), kind: 'real', tx: t, move: true });
      if (t.toAccountId === accountId) ev.push({ date: t.date, amount: t.amount, label: t.note || trad('Transferência'), kind: 'real', tx: t, move: true });
    }
  });
  if (projected && today) {
    // dívidas / contas a pagar ainda não pagas
    (money.debts || []).forEach((d) => {
      if (d.paidTxId || !accOk(d.accountId)) return;
      const dk = d.due < today ? today : d.due;
      if (!inRange(dk)) return;
      ev.push({ date: dk, amount: -d.amount, label: d.title, catId: d.catId, kind: 'prev', late: d.due < today });
    });
    // vendas a receber (fiado, boleto, crédito parcelado…): entram no dia combinado
    (money.store ? money.store.sales : []).forEach((sale) => {
      if (sale.status !== 'pendente' || !accOk(sale.accountId)) return;
      const dk = (sale.dueDate || sale.date) < today ? today : sale.dueDate || sale.date;
      if (!inRange(dk)) return;
      ev.push({ date: dk, amount: saleTotal(sale), label: trad('Venda #{n} a receber{v2}', { n: sale.n, v2: sale.customer ? ` · ${sale.customer}` : '' }), catId: 'm_vendas', kind: 'prev', late: (sale.dueDate || sale.date) < today, store: true });
    });
    // despesas da loja ainda não pagas
    (money.store ? money.store.expenses : []).forEach((x) => {
      if (x.status !== 'pendente' || !accOk(x.accountId)) return;
      const due = x.dueDate || x.date;
      const dk = due < today ? today : due;
      if (!inRange(dk)) return;
      ev.push({ date: dk, amount: -(Number(x.amount) || 0), label: trad('{v1} (a pagar)', { v1: x.desc || trad('Despesa da loja') }), catId: 'm_loja', kind: 'prev', late: due < today, store: true });
    });
    const place = (due) => (due < today ? today : due);
    // o que venceu em meses anteriores e não foi pago continua devendo: entra hoje
    if (inRange(today)) {
      const cur = today.slice(0, 7);
      for (let n = 1; n <= LATE_MONTHS; n += 1) {
        const ym = addYm(cur, -n);
        money.bills.forEach((b) => {
          // (só contas com data de início: nas antigas não dá para saber desde quando valem)
          if (!b.since || !billActive(b, ym) || billPaidTx(money, b, ym) || !accOk(b.accountId)) return;
          ev.push({ date: today, amount: b.type === 'in' ? b.amount : -b.amount, label: `${b.title} (${ym.slice(5)}/${ym.slice(0, 4)})`, catId: b.catId, kind: 'prev', late: true });
        });
        invoicesDueIn(money, ym).forEach((x) => {
          if (x.left && accOk(x.card.accountId)) ev.push({ date: today, amount: -x.left, label: trad('Fatura {name} ({v2}/{v3})', { name: x.card.name, v2: ym.slice(5), v3: ym.slice(0, 4) }), kind: 'prev', card: true, late: true });
        });
      }
    }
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
        ev.push({ date: dk, amount: -x.left, label: trad('Fatura {name}', { name: x.card.name }), kind: 'prev', card: true, late: x.due < today });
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
export const saleSubtotal = (s) => (s.items || []).reduce((t, it) => t + Math.round((Number(it.qty) || 0) * (Number(it.price) || 0)), 0);
export const saleTotal = (s) => Math.max(0, saleSubtotal(s) - (s.discount || 0) + (s.shipping || 0));
export const saleCost = (s) => (s.items || []).reduce((t, it) => t + Math.round((Number(it.qty) || 0) * (Number(it.cost) || 0)), 0);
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
    txs = [...txs, { id: txId, type: 'in', amount: saleTotal(item), note: trad('Venda #{n}{v2}', { n: item.n, v2: item.customer ? ` · ${item.customer}` : '' }), catId: 'm_vendas', accountId: item.accountId, date: item.paidDate || item.date, at: Date.now(), saleId: item.id }];
  }
  if (kind === 'restock' && !item.loss && item.accountId && (Number(item.qty) || 0) * (Number(item.unitCost) || 0) > 0) {
    txId = item.txId || `t_rs_${item.id}`;
    const prod = money.store.products.find((p) => p.id === item.productId);
    txs = [...txs, { id: txId, type: 'out', amount: Math.round((Number(item.qty) || 0) * (Number(item.unitCost) || 0)), note: trad('Estoque: {qty}× {v2}{v3}', { qty: item.qty, v2: prod ? prod.name : trad('produto'), v3: item.supplier ? ` · ${item.supplier}` : '' }), catId: 'm_estoque', accountId: item.accountId, date: item.date, at: Date.now(), restockId: item.id }];
  }
  if (kind === 'expense' && item.status === 'pago' && item.accountId && (Number(item.amount) || 0) > 0) {
    txId = item.txId || `t_exp_${item.id}`;
    txs = [...txs, { id: txId, type: 'out', amount: Number(item.amount) || 0, note: `${item.desc || 'Despesa da loja'}${item.cat ? ` · ${item.cat}` : ''}`, catId: 'm_loja', accountId: item.accountId, date: item.paidDate || item.date, at: Date.now(), expenseId: item.id }];
  }
  return { txs, txId };
}

// =========================================================
// 🐷 COFRINHO (dentro de cada banco)
// account.piggies: [{ id, name, emoji, color, target }]
// Movimentos: tx { type: 'piggy', dir: 'in' (guardar) | 'out' (resgatar),
//   accountId, piggyId, amount, date }. O dinheiro continua no banco
//   (não muda o saldo nem o fluxo de caixa); só fica separado do disponível.
// "Rendeu": entrada (Rendimentos) no banco + guardado no cofrinho.
// =========================================================
export const piggyBalance = (money, accId, piggyId = null) =>
  money.txs.reduce((t, x) => (x.type === 'piggy' && x.accountId === accId && (!piggyId || x.piggyId === piggyId) ? t + (x.dir === 'out' ? -x.amount : x.amount) : t), 0);
/** 💸 Saldo do Pix/conta: o dinheiro solto do banco (sem o cofrinho). */
export const availableOf = (money, accId, until = null) => balanceOf(money, accId, until) - piggyBalance(money, accId);
export const pixOf = availableOf;
/** Pix num dia (para o gráfico): total até o dia menos o guardado até o dia. */
export const pixUntil = (money, accId, until) =>
  balanceOf(money, accId, until) - money.txs.reduce((t, x) => (x.type === 'piggy' && x.accountId === accId && x.date <= until ? t + (x.dir === 'out' ? -x.amount : x.amount) : t), 0);
/** ✎ Corrige só o Pix (o que está no app do banco); o cofrinho não muda. */
export const adjustPix = (money, accId, newCents, date) => adjustBalance(money, accId, newCents + piggyBalance(money, accId), date);
export const piggyMoves = (money, accId, piggyId) =>
  money.txs.filter((x) => (x.type === 'piggy' || x.piggyRend) && x.accountId === accId && (!piggyId || x.piggyId === piggyId)).sort((a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0));

/**
 * ✎ Corrige o saldo atual do banco (ex.: o saldo do Pix/conta no app do banco).
 * Lança a diferença como "Ajuste de saldo" (fica no histórico, não conta como
 * entrada nem gasto do mês).
 */
export function adjustBalance(money, accId, newCents, date) {
  const diff = newCents - balanceOf(money, accId, date); // o saldo de hoje, sem os lançamentos futuros
  if (!diff) return money;
  const tx = { id: `t_adj_${Date.now().toString(36)}`, type: diff > 0 ? 'in' : 'out', amount: Math.abs(diff), note: trad('Ajuste de saldo'), catId: null, accountId: accId, date, at: Date.now(), adj: true };
  return { ...money, txs: [...money.txs, tx] };
}

/**
 * 💳 Compra parcelada no crédito: divide em n lançamentos, um por mês
 * (mesmo dia, ou o último do mês), cada um cai sozinho na fatura certa.
 * inst = { g (grupo), i (parcela), n (total) }
 */
/** Divide o total em n partes de centavos: as primeiras levam 1 centavo a mais (no máx. 1 ¢ de diferença) */
export function splitAmount(total, n) {
  const parts = Math.max(1, Math.round(n) || 1);
  const cents = Math.max(0, Math.round(total) || 0);
  const each = Math.floor(cents / parts);
  const rest = cents - each * parts;
  return Array.from({ length: parts }, (_, i) => each + (i < rest ? 1 : 0));
}
/** Parcelas de uma compra. perPart = o valor digitado é o de CADA parcela (não o total). */
export function installmentTxs(base, n, { perPart = false } = {}) {
  const g = `ig${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const amounts = perPart ? Array.from({ length: n }, () => base.amount) : splitAmount(base.amount, n);
  const d0 = parseDateKey(base.date);
  return Array.from({ length: n }, (_, i) => {
    const y = d0.getFullYear();
    const m = d0.getMonth() + i;
    const last = new Date(y, m + 1, 0).getDate();
    const dk = toDateKey(new Date(y, m, Math.min(d0.getDate(), last)));
    const label = (base.note || '').trim();
    return { ...base, id: `${base.id}_${i + 1}`, amount: amounts[i], date: dk, inst: { g, i: i + 1, n }, note: `${label}${label ? ' ' : ''}(${i + 1}/${n})` };
  });
}
/** Muda um lançamento de cartão para a fatura de outro mês (±1, ±2…) */
export function shiftMonths(dk, delta) {
  const d = parseDateKey(dk);
  const y = d.getFullYear();
  const m = d.getMonth() + delta;
  const last = new Date(y, m + 1, 0).getDate();
  return toDateKey(new Date(y, m, Math.min(d.getDate(), last)));
}

/** 📕 Dívidas / contas a pagar avulsas que vencem no dia dk */
export const debtsOn = (money, dk) => (money.debts || []).filter((d) => d.due === dk);
