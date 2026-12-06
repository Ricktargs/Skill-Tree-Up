// =========================================================
// 💰 DINHEIRO — lançar rápido, ver para onde vai, não esquecer contas
// • Barra de lançamento: Saída / Entrada / Transferência, valor, o quê,
//   categoria, conta e dia. Enter lança.
// • Resumo do mês: saldo, entradas, saídas e o que sobrou.
// • Lançamentos do mês por dia (clique para editar), com busca e filtros.
// • Ao lado: gastos por categoria (com limite do mês), contas fixas
//   (marcar como paga lança sozinho), metas/cofrinhos e saldo das contas.
// Nada é enviado para banco nenhum: tudo é preenchido por você.
// =========================================================
import React, { useEffect, useMemo, useRef, useState } from 'react';
import EmojiTableButton from '../../shared/EmojiTableButton.jsx';
import useDragReorder from '../../shared/useDragReorder.js';
import { ask, askText } from '../../shared/Dialog.jsx';
import { parseDateKey } from '../../atualizacao2_0/TaskUpdate.js';
import Pop from './Pop.jsx';
import { COLORS, todayKey, uid } from './store.js';
import { cardInvoices, chipBg, balanceOf, billActive, billDue, billPaidTx, cardOf, cardUsed, centsToInput, csvOfMonth, decodeSource, encodeSource, fmtBRL, inMonth, invoiceClose, invoiceDue, invoiceItems, invoiceOf, invoicePaid, invoiceTotal, invoicesDueIn, isCreditTx, monthTotals, parseMoney, spendByCat, totalBalance } from './money.js';

// foco no primeiro campo da janelinha (depois que ela aparece)
const focusFirst = (el) => {
  if (el && !el.dataset.focused) {
    el.dataset.focused = '1';
    setTimeout(() => el.focus(), 40);
  }
};
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const TYPES = [
  ['out', 'Saída', '−'],
  ['in', 'Entrada', '+'],
  ['move', 'Transferência', '⇄']
];

export default function MoneyView({ data, update, cursor, flash, isMobile }) {
  const money = data.money;
  const ym = cursor.slice(0, 7);
  const today = todayKey();
  const setMoney = (fn) => update((x) => ({ ...x, money: fn(x.money) }));
  const [pop, setPop] = useState(null);
  // abas do Dinheiro: 🏦 Saldos (bancos, lançamentos) · 💳 Cartões e faturas
  const [sub, setSubRaw] = useState(() => {
    try {
      return localStorage.getItem('og-money-sub') === 'cartoes' ? 'cartoes' : 'saldos';
    } catch {
      return 'saldos';
    }
  });
  const setSub = (v) => {
    setSubRaw(v);
    try {
      localStorage.setItem('og-money-sub', v);
    } catch {
      /* ok */
    }
  };
  const [q, setQ] = useState('');
  const [fCat, setFCat] = useState('');
  const [fAcc, setFAcc] = useState('');

  const totals = useMemo(() => monthTotals(money, ym), [money, ym]);
  const prevYm = useMemo(() => {
    const d = parseDateKey(`${ym}-01`);
    const p = new Date(d.getFullYear(), d.getMonth() - 1, 1);
    return `${p.getFullYear()}-${String(p.getMonth() + 1).padStart(2, '0')}`;
  }, [ym]);
  const prev = useMemo(() => monthTotals(money, prevYm), [money, prevYm]);
  const monthEnd = useMemo(() => {
    const d = parseDateKey(`${ym}-01`);
    const e = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    return `${ym}-${String(e.getDate()).padStart(2, '0')}`;
  }, [ym]);
  const balance = totalBalance(money, ym === today.slice(0, 7) ? null : monthEnd);

  const catOf = (id) => money.cats.find((c) => c.id === id);
  const accOf = (id) => money.accounts.find((a) => a.id === id);

  // ---------- lançamentos do mês ----------
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return money.txs
      .filter((t) => inMonth(t.date, ym))
      .filter((t) => !fCat || t.catId === fCat)
      .filter((t) => !fAcc || t.accountId === fAcc || t.toAccountId === fAcc)
      .filter((t) => !s || `${t.note || ''} ${(catOf(t.catId) || {}).name || ''}`.toLowerCase().includes(s))
      .sort((a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [money, ym, q, fCat, fAcc]);
  const byDay = useMemo(() => {
    const g = [];
    list.forEach((t) => {
      const last = g[g.length - 1];
      if (last && last.dk === t.date) last.items.push(t);
      else g.push({ dk: t.date, items: [t] });
    });
    return g;
  }, [list]);

  const saveTx = (t) => {
    setMoney((m) => ({ ...m, txs: m.txs.some((v) => v.id === t.id) ? m.txs.map((v) => (v.id === t.id ? t : v)) : [...m.txs, t] }));
  };
  const removeTx = (t) => {
    setMoney((m) => ({ ...m, txs: m.txs.filter((v) => v.id !== t.id) }));
    setPop(null);
    flash('Lançamento excluído.');
  };

  const exportCsv = () => {
    const blob = new Blob([csvOfMonth(money, ym)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dinheiro-${ym}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const anchorOf = (e) => ({ x: e.clientX, y: e.clientY });
  const debt = money.cards.filter((c) => c.type === 'credit').reduce((t, c) => t + cardUsed(money, c), 0);

  return (
    <div className={`og-money ${!isMobile && sub === 'saldos' ? 'with-side' : ''}`}>
      <div className="og-money-main">
        <div className="og-msubtabs" role="tablist">
          <button type="button" role="tab" aria-selected={sub === 'saldos'} className={sub === 'saldos' ? 'on' : ''} onClick={() => setSub('saldos')}>
            🏦 Saldos e lançamentos
          </button>
          <button type="button" role="tab" aria-selected={sub === 'cartoes'} className={sub === 'cartoes' ? 'on' : ''} onClick={() => setSub('cartoes')}>
            💳 Cartões e faturas
            {debt > 0 && <em>{fmtBRL(debt)}</em>}
          </button>
        </div>
        {sub === 'cartoes' ? (
          <CardsView money={money} setMoney={setMoney} ym={ym} today={today} setPop={setPop} flash={flash} />
        ) : (
        <>
        {/* bancos em destaque: nome editável, saldo e cartões de cada um */}
        <BanksStrip money={money} setMoney={setMoney} setPop={setPop} today={today} />

        {/* resumo do mês */}
        <h4 className="og-msec">Resumo de {cap(parseDateKey(`${ym}-01`).toLocaleDateString('pt-BR', { month: 'long' }))}</h4>
        <div className="og-mcards">
          <Card label={ym === today.slice(0, 7) ? 'Saldo agora' : 'Saldo no fim do mês'} value={balance} tone={balance < 0 ? 'neg' : ''} icon="🏦" />
          <Card label="Entradas" value={totals.inc} tone="pos" icon="↓" prev={prev.inc} />
          <Card label="Saídas" value={totals.out} tone="neg" icon="↑" prev={prev.out} invert />
          <Card label="Sobrou no mês" value={totals.net} tone={totals.net < 0 ? 'neg' : 'pos'} icon="=" />
        </div>

        <h4 className="og-msec">Novo lançamento</h4>
        <QuickAdd money={money} ym={ym} onAdd={(t) => (saveTx(t), flash(`${t.type === 'in' ? 'Entrada' : t.type === 'out' ? 'Saída' : 'Transferência'} de ${fmtBRL(t.amount)} lançada.`))} />

        <h4 className="og-msec">Lançamentos do mês</h4>
        <div className="og-mfilters">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 Buscar lançamento…" />
          <select value={fCat} onChange={(e) => setFCat(e.target.value)}>
            <option value="">Todas as categorias</option>
            {money.cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.emoji} {c.name}
              </option>
            ))}
          </select>
          <select value={fAcc} onChange={(e) => setFAcc(e.target.value)}>
            <option value="">Todas as contas</option>
            {money.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.emoji} {a.name}
              </option>
            ))}
          </select>
          <button type="button" className="og-btn" onClick={exportCsv} title="Baixa os lançamentos do mês para abrir no Excel/Planilhas">
            ⭳ CSV
          </button>
        </div>

        <div className="og-txlist">
          {!byDay.length && (
            <p className="og-muted og-empty">
              {money.txs.length ? 'Nenhum lançamento neste mês (ou nos filtros).' : 'Comece lançando um gasto ou uma entrada aqui em cima. É só digitar o valor e apertar Enter.'}
            </p>
          )}
          {byDay.map((g) => {
            const d = parseDateKey(g.dk);
            const dayNet = g.items.reduce((s, t) => s + (t.type === 'in' ? t.amount : t.type === 'out' ? -t.amount : 0), 0);
            return (
              <div key={g.dk} className="og-txday">
                <div className="og-txday-head">
                  <b>{g.dk === today ? 'Hoje' : d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })}</b>
                  <small className={dayNet < 0 ? 'neg' : 'pos'}>{dayNet ? fmtBRL(dayNet) : ''}</small>
                </div>
                {g.items.map((t) => {
                  const c = catOf(t.catId);
                  const a = accOf(t.accountId);
                  const to = accOf(t.toAccountId);
                  const card = t.cardId ? cardOf(money, t.cardId) : null;
                  const credit = isCreditTx(money, t);
                  return (
                    <button key={t.id} type="button" className={`og-tx ${t.type}`} style={{ '--c': t.type === 'move' || t.type === 'cardpay' ? (card ? card.color : '#868e96') : c ? c.color : '#868e96' }} onClick={(e) => setPop({ kind: 'tx', anchor: anchorOf(e), tx: t })}>
                      <span className="og-tx-ico">{t.type === 'move' ? '⇄' : t.type === 'cardpay' ? '💳' : c ? c.emoji : '•'}</span>
                      <span className="og-tx-txt">
                        <b>{t.note || (t.type === 'move' ? 'Transferência' : t.type === 'cardpay' ? 'Pagamento de fatura' : c ? c.name : 'Sem categoria')}</b>
                        <small>
                          {t.type === 'move'
                            ? `${a ? a.name : '?'} → ${to ? to.name : '?'}`
                            : t.type === 'cardpay'
                              ? `Fatura ${card ? card.name : ''} · do ${a ? a.name : ''}`
                              : `${c ? c.name : 'Sem categoria'} · ${card ? `💳 ${card.name}${credit ? ' (crédito)' : ' (débito)'}` : a ? a.name : ''}`}
                          {t.billId ? ' · conta fixa' : ''}
                        </small>
                      </span>
                      <span className="og-tx-val">{t.type === 'out' || t.type === 'cardpay' ? `− ${fmtBRL(t.amount)}` : t.type === 'in' ? `+ ${fmtBRL(t.amount)}` : fmtBRL(t.amount)}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
        </>
        )}
      </div>

      {!isMobile && sub === 'saldos' && <MoneySide money={money} setMoney={setMoney} ym={ym} today={today} flash={flash} setPop={setPop} />}
      {isMobile && sub === 'saldos' && (
        <div className="og-money-mobile-side">
          <MoneySide money={money} setMoney={setMoney} ym={ym} today={today} flash={flash} setPop={setPop} />
        </div>
      )}

      {pop && pop.kind === 'tx' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={340} title="Editar lançamento">
          <TxEditor
            money={money}
            tx={pop.tx}
            onSave={(t) => {
              saveTx(t);
              setPop(null);
            }}
            onDelete={() => removeTx(pop.tx)}
          />
        </Pop>
      )}
      {pop && pop.kind === 'cardmenu' && (() => {
        const card = cardOf(money, pop.cardId);
        if (!card) return null;
        return (
          <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={220} className="og-menu">
            <div className="og-menu-title">💳 {card.name}</div>
            {card.type === 'credit' && (
              <button type="button" onClick={() => setPop({ kind: 'invoice', anchor: pop.anchor, cardId: card.id, inv: invoiceOf(card, today) })}>
                🧾 Ver fatura
              </button>
            )}
            <button type="button" onClick={() => setPop({ kind: 'card', anchor: pop.anchor, card, isNew: false })}>
              ✏️ Editar cartão
            </button>
            <button type="button" className="danger" onClick={async () => (setPop(null), await removeCard(money, setMoney, card, flash))}>
              🗑️ Excluir cartão
            </button>
          </Pop>
        );
      })()}
      {pop && pop.kind === 'card' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={360} title={pop.isNew ? 'Novo cartão' : 'Editar cartão'}>
          <CardEditor
            money={money}
            card={pop.card}
            isNew={pop.isNew}
            onSave={(c) => {
              setMoney((m) => ({ ...m, cards: m.cards.some((v) => v.id === c.id) ? m.cards.map((v) => (v.id === c.id ? c : v)) : [...m.cards, c] }));
              setPop(null);
              flash(pop.isNew ? `Cartão “${c.name}” criado.` : `Cartão “${c.name}” salvo.`);
            }}
            onDelete={async () => {
              setPop(null);
              await removeCard(money, setMoney, pop.card, flash);
            }}
          />
        </Pop>
      )}
      {pop && pop.kind === 'invoice' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={340} title={`Fatura · ${(cardOf(money, pop.cardId) || {}).name || ''}`}>
          <InvoiceView money={money} setMoney={setMoney} cardId={pop.cardId} inv={pop.inv} setInv={(inv) => setPop((pp) => ({ ...pp, inv }))} flash={flash} />
        </Pop>
      )}
      {pop && pop.kind === 'accounts' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={440} title={pop.accId ? 'Editar banco' : 'Bancos e cartões'}>
          <AccountsEditor money={money} setMoney={setMoney} onlyId={pop.accId} onRemoved={() => setPop(null)} />
        </Pop>
      )}
      {pop && pop.kind === 'mcats' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={400} title="Categorias do dinheiro">
          <MoneyCatsEditor money={money} setMoney={setMoney} />
        </Pop>
      )}
      {pop && pop.kind === 'bill' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={340} title={pop.isNew ? 'Nova conta fixa' : 'Editar conta fixa'}>
          <BillEditor
            money={money}
            bill={pop.bill}
            isNew={pop.isNew}
            onSave={(b) => {
              setMoney((m) => ({ ...m, bills: m.bills.some((v) => v.id === b.id) ? m.bills.map((v) => (v.id === b.id ? b : v)) : [...m.bills, b] }));
              setPop(null);
            }}
            onDelete={() => {
              setMoney((m) => ({ ...m, bills: m.bills.filter((v) => v.id !== pop.bill.id) }));
              setPop(null);
            }}
          />
        </Pop>
      )}
      {pop && pop.kind === 'goal' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={320} title={pop.isNew ? 'Nova meta' : 'Editar meta'}>
          <GoalEditor
            goal={pop.goal}
            isNew={pop.isNew}
            onSave={(g) => {
              setMoney((m) => ({ ...m, goals: m.goals.some((v) => v.id === g.id) ? m.goals.map((v) => (v.id === g.id ? g : v)) : [...m.goals, g] }));
              setPop(null);
            }}
            onDelete={() => {
              setMoney((m) => ({ ...m, goals: m.goals.filter((v) => v.id !== pop.goal.id) }));
              setPop(null);
            }}
          />
        </Pop>
      )}
    </div>
  );
}

function payInvoice(setMoney, money, card, inv, amount, today) {
  const due = invoiceDue(card, inv);
  const tx = { id: uid('t'), type: 'cardpay', amount, cardId: card.id, invoice: inv, accountId: card.accountId, note: `Fatura ${card.name}`, date: due < today ? due : today, at: Date.now() };
  setMoney((m) => ({ ...m, txs: [...m.txs, tx] }));
}

// fatura de um cartão: compras, total, pagar
function InvoiceView({ money, setMoney, cardId, inv, setInv, flash }) {
  const card = cardOf(money, cardId);
  if (!card) return null;
  const today = todayKey();
  const items = invoiceItems(money, card, inv).sort((x, y) => y.date.localeCompare(x.date));
  const total = items.reduce((s, t) => s + t.amount, 0);
  const paid = invoicePaid(money, card, inv);
  const left = Math.max(0, total - paid);
  const close = invoiceClose(card, inv);
  const due = invoiceDue(card, inv);
  const step = (n) => {
    const [y, m] = inv.split('-').map(Number);
    const d = new Date(y, m - 1 + n, 1);
    setInv(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };
  const status = left === 0 && total > 0 ? 'Paga' : close >= today ? 'Aberta' : due < today ? 'Atrasada' : 'Fechada';
  const all = cardInvoices(money, card, today);
  const allTotal = all.reduce((t, x) => t + x.total, 0);
  return (
    <div className="og-form og-invoice">
      <div className="og-inv-all">
        <span className="og-lbl">
          Todas as faturas · {all.filter((x) => x.total).length} com valor · {fmtBRL(allTotal)}
        </span>
        <div className="og-inv-chips">
          {all.map((x) => (
            <button key={x.inv} type="button" className={`og-inv-chip ${x.inv === inv ? 'on' : ''} ${x.status.toLowerCase()}`} onClick={() => setInv(x.inv)} title={`${x.status} · vence ${parseDateKey(x.due).toLocaleDateString('pt-BR')}`}>
              <b>{cap(parseDateKey(`${x.inv}-01`).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''))}/{x.inv.slice(2, 4)}</b>
              <small>{fmtBRL(x.total)}</small>
              <em>{x.status === 'Paga' ? '✓' : x.status === 'Atrasada' ? '!' : x.status === 'Aberta' ? '•' : ''}</em>
            </button>
          ))}
        </div>
      </div>
      <div className="og-inv-nav">
        <button type="button" onClick={() => step(-1)} aria-label="Fatura anterior">
          ‹
        </button>
        <span>
          <b>{cap(parseDateKey(`${inv}-01`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }))}</b>
          <small>
            fecha {parseDateKey(close).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} · vence {parseDateKey(due).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
          </small>
        </span>
        <button type="button" onClick={() => step(1)} aria-label="Próxima fatura">
          ›
        </button>
      </div>
      <div className="og-inv-total">
        <b>{fmtBRL(total)}</b>
        <em className={`og-inv-status ${status.toLowerCase()}`}>{status}</em>
      </div>
      {paid > 0 && left > 0 && <small className="og-muted">Pago {fmtBRL(paid)} · falta {fmtBRL(left)}</small>}
      <ul className="og-inv-items">
        {!items.length && <li className="og-muted">Nenhuma compra nesta fatura.</li>}
        {items.map((t) => {
          const c = money.cats.find((v) => v.id === t.catId);
          return (
            <li key={t.id}>
              <span>{c ? c.emoji : '•'}</span>
              <span className="og-inv-desc">
                {t.note || (c ? c.name : 'Compra')}
                <small>{parseDateKey(t.date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</small>
              </span>
              <b>{fmtBRL(t.amount)}</b>
            </li>
          );
        })}
      </ul>
      <div className="og-actions">
        {paid > 0 && (
          <button type="button" onClick={() => setMoney((m) => ({ ...m, txs: m.txs.filter((t) => !(t.type === 'cardpay' && t.cardId === card.id && t.invoice === inv)) }))}>
            Desfazer pagamento
          </button>
        )}
        <span className="og-gap" />
        {left > 0 && (
          <button
            type="button"
            className="primary"
            onClick={() => {
              payInvoice(setMoney, money, card, inv, left, today);
              flash(`Fatura do ${card.name} paga (${fmtBRL(left)}).`);
            }}
          >
            Pagar {fmtBRL(left)}
          </button>
        )}
      </div>
    </div>
  );
}

function Card({ label, value, tone, icon, prev, invert }) {
  let diff = null;
  if (prev != null && prev > 0) {
    const pct = Math.round(((value - prev) / prev) * 100);
    if (pct !== 0) diff = { pct, good: invert ? pct < 0 : pct > 0 };
  }
  return (
    <div className={`og-mcard ${tone || ''}`}>
      <span className="og-mcard-ico">{icon}</span>
      <small>{label}</small>
      <b>{fmtBRL(value)}</b>
      {diff && (
        <em className={diff.good ? 'good' : 'bad'}>
          {diff.pct > 0 ? '▲' : '▼'} {Math.abs(diff.pct)}% vs. mês passado
        </em>
      )}
    </div>
  );
}

// ---------- bancos em destaque (topo do Dinheiro) ----------
function BanksStrip({ money, setMoney, setPop, today }) {
  const rename = (id, name) => setMoney((m) => ({ ...m, accounts: m.accounts.map((x) => (x.id === id ? { ...x, name } : x)) }));
  const setEmoji = (id, emoji) => setMoney((m) => ({ ...m, accounts: m.accounts.map((x) => (x.id === id ? { ...x, emoji } : x)) }));
  const addCard = (acc, type) =>
    setMoney((m) => ({
      ...m,
      cards: [...m.cards, { id: uid('card'), accountId: acc.id, name: `${acc.name} ${type === 'credit' ? 'Crédito' : 'Débito'}`, type, color: acc.color, limit: 0, closeDay: 3, dueDay: 10 }]
    }));
  // arrastar o quadrado do banco para mudar a ordem (segure em qualquer parte que não seja botão/campo)
  const drag = useDragReorder((fromId, toId) =>
    setMoney((m) => {
      const l = [...m.accounts];
      const i = l.findIndex((x) => x.id === fromId);
      const j = l.findIndex((x) => x.id === toId);
      if (i < 0 || j < 0) return m;
      const [it] = l.splice(i, 1);
      l.splice(j, 0, it);
      return { ...m, accounts: l };
    })
  );
  const addBank = () => setMoney((m) => ({ ...m, accounts: [...m.accounts, { id: uid('a'), name: 'Novo banco', emoji: '🏦', color: COLORS[(m.accounts.length + 2) % COLORS.length], initial: 0 }] }));
  const a = (e) => ({ x: e.clientX, y: e.clientY });
  return (
    <div className="og-banks-strip" {...drag.container}>
      {money.accounts.map((acc) => {
        const v = balanceOf(money, acc.id);
        const cards = money.cards.filter((c) => c.accountId === acc.id);
        return (
          <div key={acc.id} {...drag.item(acc.id)} className={`og-bankcard ${drag.item(acc.id).className}`} style={{ '--c': acc.color }} title="Segure e arraste para mudar a ordem">
            <div className="og-bankcard-top">
              <span className="og-bank-grip" aria-hidden="true">
                ⠿
              </span>
              <EmojiTableButton className="og-bank-emoji" label={<span>{acc.emoji}</span>} onPick={(e) => setEmoji(acc.id, e)} />
              <input className="og-bank-name" value={acc.name} onChange={(e) => rename(acc.id, e.target.value)} maxLength={30} title="Clique para mudar o nome" aria-label="Nome do banco" />
              <button type="button" className="og-bank-gear" onClick={(e) => setPop({ kind: 'accounts', anchor: a(e), accId: acc.id })} title="Editar banco: saldo inicial, cor e cartões">
                ⚙
              </button>
            </div>
            <small className="og-bank-lbl">Saldo</small>
            <b className={`og-bank-bal ${v < 0 ? 'neg' : ''}`}>{fmtBRL(v)}</b>
            <div className="og-bank-cards">
              {cards.map((card) => {
                const inv = invoiceOf(card, today);
                const open = card.type === 'credit' ? Math.max(0, invoiceTotal(money, card, inv) - invoicePaid(money, card, inv)) : 0;
                const used = card.type === 'credit' ? cardUsed(money, card) : 0;
                return (
                  <button
                    key={card.id}
                    type="button"
                    className={`og-card-mini ${card.type}`}
                    style={{ '--k': card.color || acc.color, '--chip': chipBg(card.chip) }}
                    onClick={(e) => (card.type === 'credit' ? setPop({ kind: 'invoice', anchor: a(e), cardId: card.id, inv }) : setPop({ kind: 'card', anchor: a(e), card, isNew: false }))}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setPop({ kind: 'cardmenu', anchor: a(e), cardId: card.id });
                    }}
                    title={`${card.type === 'credit' ? 'Clique: ver a fatura' : 'Clique: editar'} · botão direito: editar ou excluir`}
                  >
                    <span className="og-card-chip" />
                    <span className="og-card-txt">
                      <b>
                        {card.name} <em>{card.type === 'credit' ? 'crédito' : 'débito'}</em>
                      </b>
                      {card.type === 'credit' ? (
                        <small>
                          Fatura {fmtBRL(open)} · vence {parseDateKey(invoiceDue(card, inv)).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                        </small>
                      ) : (
                        <small>Sai direto do saldo</small>
                      )}
                      {card.type === 'credit' && card.limit > 0 && (
                        <span className="og-bar" title={`Limite usado: ${fmtBRL(used)} de ${fmtBRL(card.limit)}`}>
                          <i className="done" style={{ width: `${Math.min(100, (used / card.limit) * 100)}%` }} />
                        </span>
                      )}
                      {card.type === 'credit' && card.limit > 0 && <small>Disponível {fmtBRL(Math.max(0, card.limit - used))}</small>}
                    </span>
                  </button>
                );
              })}
              <div className="og-bank-add">
                <button type="button" onClick={() => addCard(acc, 'credit')} title="Adicionar cartão de crédito a este banco">
                  ＋ Crédito
                </button>
                <button type="button" onClick={() => addCard(acc, 'debit')} title="Adicionar cartão de débito a este banco">
                  ＋ Débito
                </button>
              </div>
            </div>
          </div>
        );
      })}
      <button type="button" className="og-bankcard og-bankcard-new" onClick={addBank}>
        <span>＋</span>
        Novo banco ou carteira
      </button>
    </div>
  );
}

// ---------- de onde sai: banco (saldo/Pix) ou um cartão dele ----------
function SourceSelect({ money, value, onChange, className = '' }) {
  return (
    <select className={className} value={value || ''} onChange={(e) => onChange(e.target.value)} title="Pagou com">
      {money.accounts.map((a) => {
        const cards = money.cards.filter((c) => c.accountId === a.id);
        return (
          <optgroup key={a.id} label={`${a.emoji} ${a.name}`}>
            <option value={`a:${a.id}`}>
              {a.emoji} {a.name} · saldo/Pix
            </option>
            {cards.map((c) => (
              <option key={c.id} value={`c:${c.id}`}>
                💳 {c.name} · {c.type === 'credit' ? 'crédito' : 'débito'}
              </option>
            ))}
          </optgroup>
        );
      })}
    </select>
  );
}

// ---------- barra de lançamento rápido ----------
function QuickAdd({ money, ym, onAdd }) {
  const today = todayKey();
  const firstOf = (type) => (money.cats.find((c) => c.type === type) || {}).id || null;
  const [type, setType] = useState('out');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [catId, setCatId] = useState(() => firstOf('out'));
  const [accountId, setAccountId] = useState(() => (money.accounts[0] || {}).id);
  const [source, setSource] = useState(() => `a:${(money.accounts[0] || {}).id}`);
  const [toAccountId, setToAccountId] = useState(() => (money.accounts[1] || money.accounts[0] || {}).id);
  const [date, setDate] = useState(inMonth(today, ym) ? today : `${ym}-01`);
  const amountRef = useRef(null);
  useEffect(() => setDate(inMonth(today, ym) ? today : `${ym}-01`), [ym, today]);
  useEffect(() => {
    const c = money.cats.find((x) => x.id === catId);
    if (type !== 'move' && (!c || c.type !== type)) setCatId(firstOf(type));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, money.cats]);
  useEffect(() => {
    if (!money.accounts.some((a) => a.id === accountId)) setAccountId((money.accounts[0] || {}).id);
    const okSrc = source.startsWith('c:') ? money.cards.some((c) => `c:${c.id}` === source) : money.accounts.some((a) => `a:${a.id}` === source);
    if (!okSrc) setSource(`a:${(money.accounts[0] || {}).id}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [money.accounts, money.cards]);

  const cents = parseMoney(amount);
  const ok = cents > 0 && date && (type === 'out' ? source : accountId) && (type !== 'move' || (toAccountId && toAccountId !== accountId));
  const submit = () => {
    if (!ok) return;
    const src = type === 'out' ? decodeSource(money, source) : { accountId, cardId: null };
    onAdd({ id: uid('t'), type, amount: cents, note: note.trim(), catId: type === 'move' ? null : catId, accountId: src.accountId, ...(src.cardId ? { cardId: src.cardId } : {}), ...(type === 'move' ? { toAccountId } : {}), date, at: Date.now() });
    setAmount('');
    setNote('');
    if (amountRef.current) amountRef.current.focus();
  };
  const cats = money.cats.filter((c) => c.type === type);
  return (
    <div
      className={`og-quick ${type}`}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submit();
        }
      }}
    >
      <div className="og-quick-row">
        <div className="og-seg og-quick-type">
          {TYPES.map(([k, n, s]) => (
            <button key={k} type="button" className={type === k ? 'on' : ''} onClick={() => setType(k)}>
              <span aria-hidden="true">{s}</span> {n}
            </button>
          ))}
        </div>
        <label className="og-quick-amount">
          <span>R$</span>
          <input ref={amountRef} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" />
        </label>
        <input className="og-quick-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={type === 'in' ? 'De onde veio? (opcional)' : type === 'move' ? 'Observação (opcional)' : 'Com o quê? (opcional)'} maxLength={80} />
        <input className="og-quick-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <button type="button" className="og-btn primary og-quick-go" onClick={submit} disabled={!ok}>
          Lançar
        </button>
      </div>
      <div className="og-quick-row">
        {type === 'move' ? (
          <div className="og-quick-move">
            <select value={accountId || ''} onChange={(e) => setAccountId(e.target.value)}>
              {money.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.emoji} {a.name}
                </option>
              ))}
            </select>
            <span>→</span>
            <select value={toAccountId || ''} onChange={(e) => setToAccountId(e.target.value)}>
              {money.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.emoji} {a.name}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <>
            <div className="og-quick-cats">
              {cats.map((c) => (
                <button key={c.id} type="button" className={catId === c.id ? 'on' : ''} style={{ '--c': c.color }} onClick={() => setCatId(c.id)}>
                  {c.emoji} {c.name}
                </button>
              ))}
            </div>
            {type === 'out' ? (
              <SourceSelect money={money} value={source} onChange={setSource} className="og-quick-acc" />
            ) : (
              <select className="og-quick-acc" value={accountId || ''} onChange={(e) => setAccountId(e.target.value)} title="Em qual conta entrou">
                {money.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.emoji} {a.name}
                  </option>
                ))}
              </select>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ---------- editar lançamento ----------
function TxEditor({ money, tx, onSave, onDelete }) {
  const [f, setF] = useState({ ...tx, amountTxt: centsToInput(tx.amount) });
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const cents = parseMoney(f.amountTxt);
  const save = () => {
    if (!(cents > 0)) return;
    const { amountTxt, ...rest } = f;
    const out = { ...rest, amount: cents, note: (f.note || '').trim() };
    if (out.type !== 'out' && out.type !== 'cardpay') delete out.cardId;
    onSave(out);
  };
  if (f.type === 'cardpay')
    return (
      <div className="og-form">
        <p className="og-muted">
          Pagamento da fatura de <b>{(cardOf(money, f.cardId) || {}).name || 'cartão'}</b>. Para desfazer, desmarque a fatura em “Faturas”.
        </p>
        <div className="og-row og-time">
          <label>
            <span className="og-lbl">Valor (R$)</span>
            <input inputMode="decimal" value={f.amountTxt} onChange={(e) => set({ amountTxt: e.target.value })} />
          </label>
          <label>
            <span className="og-lbl">Dia</span>
            <input type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} />
          </label>
        </div>
        <div className="og-actions">
          <button type="button" className="danger" onClick={onDelete}>
            Excluir
          </button>
          <span className="og-gap" />
          <button type="button" className="primary" onClick={save} disabled={!(cents > 0)}>
            Salvar
          </button>
        </div>
      </div>
    );
  return (
    <div className="og-form" onKeyDown={(e) => e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && (e.preventDefault(), save())}>
      <div className="og-seg og-seg-3">
        {TYPES.map(([k, n]) => (
          <button key={k} type="button" className={f.type === k ? 'on' : ''} onClick={() => set({ type: k, catId: k === 'move' ? null : (money.cats.find((c) => c.type === k) || {}).id })}>
            {n}
          </button>
        ))}
      </div>
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">Valor (R$)</span>
          <input inputMode="decimal" value={f.amountTxt} onChange={(e) => set({ amountTxt: e.target.value })} ref={focusFirst} />
        </label>
        <label>
          <span className="og-lbl">Dia</span>
          <input type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} />
        </label>
      </div>
      <span className="og-lbl">Descrição</span>
      <input value={f.note || ''} onChange={(e) => set({ note: e.target.value })} maxLength={80} />
      {f.type !== 'move' && (
        <>
          <span className="og-lbl">Categoria</span>
          <div className="og-cats-pick">
            {money.cats
              .filter((c) => c.type === f.type)
              .map((c) => (
                <button key={c.id} type="button" className={f.catId === c.id ? 'on' : ''} style={{ '--c': c.color }} onClick={() => set({ catId: c.id })}>
                  <span>{c.emoji}</span>
                  {c.name}
                </button>
              ))}
          </div>
        </>
      )}
      <span className="og-lbl">{f.type === 'move' ? 'De → para' : f.type === 'out' ? 'Pagou com' : 'Conta'}</span>
      <div className="og-row">
        {f.type === 'out' ? (
          <SourceSelect money={money} value={encodeSource(f)} onChange={(v) => set({ ...decodeSource(money, v) })} className="og-flex1" />
        ) : (
        <select value={f.accountId || ''} onChange={(e) => set({ accountId: e.target.value })} style={{ flex: 1 }}>
          {money.accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.emoji} {a.name}
            </option>
          ))}
        </select>
        )}
        {f.type === 'move' && (
          <select value={f.toAccountId || ''} onChange={(e) => set({ toAccountId: e.target.value })} style={{ flex: 1 }}>
            {money.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.emoji} {a.name}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="og-actions">
        <button type="button" className="danger" onClick={onDelete}>
          Excluir
        </button>
        <span className="og-gap" />
        <button type="button" className="primary" onClick={save} disabled={!(cents > 0)}>
          Salvar
        </button>
      </div>
    </div>
  );
}

// ---------- lado: categorias, contas fixas, metas, contas ----------
function MoneySide({ money, setMoney, ym, today, flash, setPop }) {
  const per = spendByCat(money, ym, 'out');
  const rows = money.cats
    .filter((c) => c.type === 'out' && (per[c.id] || c.limit))
    .map((c) => ({ c, v: per[c.id] || 0 }))
    .sort((a, b) => b.v - a.v);
  if (per._) rows.push({ c: { id: '_', name: 'Sem categoria', emoji: '•', color: '#868e96' }, v: per._ });
  const max = Math.max(1, ...rows.map((r) => Math.max(r.v, r.c.limit || 0)));
  const totalOut = rows.reduce((s, r) => s + r.v, 0);

  const bills = money.bills.filter((b) => billActive(b, ym)).map((b) => ({ b, due: billDue(b, ym), paid: billPaidTx(money, b, ym) })).sort((a, b) => a.due.localeCompare(b.due));
  const toPay = bills.filter((x) => !x.paid && x.b.type !== 'in').reduce((s, x) => s + x.b.amount, 0);
  const togglePaid = (x) => {
    if (x.paid) {
      setMoney((m) => ({ ...m, txs: m.txs.filter((t) => t.id !== x.paid.id) }));
      return;
    }
    const tx = { id: uid('t'), type: x.b.type || 'out', amount: x.b.amount, note: x.b.title, catId: x.b.catId, accountId: x.b.accountId || (money.accounts[0] || {}).id, date: x.due > today && ym === today.slice(0, 7) ? today : x.due, billId: x.b.id, at: Date.now() };
    setMoney((m) => ({ ...m, txs: [...m.txs, tx] }));
    flash(`“${x.b.title}” marcada como ${x.b.type === 'in' ? 'recebida' : 'paga'} (${fmtBRL(x.b.amount)}).`);
  };
  const moveGoal = async (g, dir) => {
    const v = await askText({ title: dir > 0 ? `Guardar em “${g.name}”` : `Tirar de “${g.name}”`, message: 'Quanto? (ex.: 50 ou 12,90)', placeholder: '0,00', yes: dir > 0 ? 'Guardar' : 'Tirar' });
    const c = parseMoney(v);
    if (!c) return;
    setMoney((m) => ({ ...m, goals: m.goals.map((x) => (x.id === g.id ? { ...x, saved: Math.max(0, (x.saved || 0) + dir * c) } : x)) }));
  };
  const a = (e) => ({ x: e.clientX, y: e.clientY });
  const invoices = invoicesDueIn(money, ym);
  const toggleInvoice = (x) => {
    if (x.left === 0) {
      setMoney((m) => ({ ...m, txs: m.txs.filter((t) => !(t.type === 'cardpay' && t.cardId === x.card.id && t.invoice === x.inv)) }));
      return;
    }
    payInvoice(setMoney, money, x.card, x.inv, x.left, today);
    flash(`Fatura do ${x.card.name} paga (${fmtBRL(x.left)}).`);
  };

  return (
    <aside className="og-side og-money-side">
      <section>
        <h3>
          📊 Gastos por categoria <small>{fmtBRL(totalOut)}</small>
        </h3>
        {!rows.length ? (
          <p className="og-muted">Os gastos do mês aparecem aqui, separados por categoria.</p>
        ) : (
          <div className="og-bars">
            {rows.map(({ c, v }) => {
              const over = c.limit && v > c.limit;
              return (
                <div key={c.id} className={`og-bar-row ${over ? 'over' : ''}`} style={{ '--c': c.color }}>
                  <span className="og-bar-name">
                    {c.emoji} {c.name}
                  </span>
                  <small>
                    {fmtBRL(v)}
                    {c.limit ? ` / ${fmtBRL(c.limit)}` : ''}
                  </small>
                  <span className="og-bar">
                    <i className="done" style={{ width: `${Math.min(100, (v / (c.limit || max)) * 100)}%` }} />
                  </span>
                  {over && <em className="og-over">Passou {fmtBRL(v - c.limit)} do limite</em>}
                </div>
              );
            })}
          </div>
        )}
        <button type="button" className="og-link" onClick={(e) => setPop({ kind: 'mcats', anchor: a(e) })}>
          Editar categorias e limites do mês
        </button>
      </section>

      <section>
        <h3>
          🧾 Contas fixas <small>{toPay ? `falta ${fmtBRL(toPay)}` : bills.length ? 'tudo em dia' : ''}</small>
        </h3>
        {!bills.length && <p className="og-muted">Aluguel, internet, assinatura, salário… cadastre uma vez e marque todo mês.</p>}
        <ul className="og-bills">
          {bills.map((x) => {
            const late = !x.paid && x.due < today;
            const c = money.cats.find((v) => v.id === x.b.catId);
            return (
              <li key={x.b.id} className={`${x.paid ? 'paid' : ''} ${late ? 'late' : ''}`}>
                <button type="button" className="og-check" onClick={() => togglePaid(x)} title={x.paid ? 'Desmarcar' : x.b.type === 'in' ? 'Marcar como recebida' : 'Marcar como paga'}>
                  {x.paid ? '✓' : ''}
                </button>
                <button type="button" className="og-bill-txt" onClick={(e) => setPop({ kind: 'bill', anchor: a(e), bill: x.b, isNew: false })}>
                  <b>
                    {c ? c.emoji : '🧾'} {x.b.title}
                  </b>
                  <small>
                    dia {parseDateKey(x.due).getDate()} {late ? '· atrasada' : ''}
                  </small>
                </button>
                <span className={`og-bill-val ${x.b.type === 'in' ? 'pos' : ''}`}>{fmtBRL(x.b.amount)}</span>
              </li>
            );
          })}
        </ul>
        <button type="button" className="og-link" onClick={(e) => setPop({ kind: 'bill', anchor: a(e), isNew: true, bill: { id: uid('bill'), title: '', amount: 0, day: Math.min(28, new Date().getDate()), type: 'out', catId: 'm_contas', accountId: (money.accounts[0] || {}).id, since: `${ym}-01` } })}>
          ＋ Conta fixa
        </button>
      </section>

      <section>
        <h3>🎯 Metas</h3>
        {!money.goals.length && <p className="og-muted">Junte para uma viagem, um curso, uma reserva… e veja quanto falta.</p>}
        <div className="og-goals-money">
          {money.goals.map((g) => {
            const pct = g.target ? Math.min(100, Math.round(((g.saved || 0) / g.target) * 100)) : 0;
            return (
              <div key={g.id} className="og-mgoal" style={{ '--c': g.color || '#12b886' }}>
                <button type="button" className="og-mgoal-head" onClick={(e) => setPop({ kind: 'goal', anchor: a(e), goal: g, isNew: false })}>
                  <span>{g.emoji}</span>
                  <b>{g.name}</b>
                  <small>{pct}%</small>
                </button>
                <span className="og-bar">
                  <i className="done" style={{ width: `${pct}%` }} />
                </span>
                <div className="og-mgoal-foot">
                  <small>
                    {fmtBRL(g.saved || 0)} de {fmtBRL(g.target)}
                    {g.saved < g.target ? ` · faltam ${fmtBRL(g.target - (g.saved || 0))}` : ' · conseguiu! 🎉'}
                  </small>
                  <button type="button" onClick={() => moveGoal(g, -1)} title="Tirar">
                    −
                  </button>
                  <button type="button" onClick={() => moveGoal(g, 1)} title="Guardar">
                    ＋
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <button type="button" className="og-link" onClick={(e) => setPop({ kind: 'goal', anchor: a(e), isNew: true, goal: { id: uid('goal'), name: '', emoji: '🎯', target: 0, saved: 0, color: '#12b886' } })}>
          ＋ Nova meta
        </button>
      </section>


    </aside>
  );
}

// ---------- editores ----------
function AccountsEditor({ money, setMoney, onlyId, onRemoved }) {
  const patch = (id, v) => setMoney((m) => ({ ...m, accounts: m.accounts.map((x) => (x.id === id ? { ...x, ...v } : x)) }));
  const patchCard = (id, v) => setMoney((m) => ({ ...m, cards: m.cards.map((x) => (x.id === id ? { ...x, ...v } : x)) }));
  const remove = async (acc) => {
    if (money.accounts.length <= 1) return;
    const used = money.txs.some((t) => t.accountId === acc.id || t.toAccountId === acc.id);
    if (used && !(await ask({ title: `Excluir “${acc.name}”?`, message: 'Os lançamentos e os cartões dele também serão apagados.', yes: 'Excluir', danger: true }))) return;
    const cardIds = money.cards.filter((c) => c.accountId === acc.id).map((c) => c.id);
    if (onRemoved && onlyId) onRemoved();
    setMoney((m) => ({
      ...m,
      accounts: m.accounts.filter((x) => x.id !== acc.id),
      cards: m.cards.filter((c) => c.accountId !== acc.id),
      txs: m.txs.filter((t) => t.accountId !== acc.id && t.toAccountId !== acc.id && !cardIds.includes(t.cardId))
    }));
  };
  const removeCard = async (card) => {
    const used = money.txs.some((t) => t.cardId === card.id);
    if (used && !(await ask({ title: `Excluir o cartão “${card.name}”?`, message: 'As compras dele continuam, como se tivessem saído direto do banco. Os pagamentos de fatura dele são apagados.', yes: 'Excluir', danger: true }))) return;
    setMoney((m) => ({
      ...m,
      cards: m.cards.filter((c) => c.id !== card.id),
      txs: m.txs.filter((t) => !(t.type === 'cardpay' && t.cardId === card.id)).map((t) => (t.cardId === card.id ? { ...t, cardId: null } : t))
    }));
  };
  const addCard = (acc, type) =>
    setMoney((m) => ({
      ...m,
      cards: [...m.cards, { id: uid('card'), accountId: acc.id, name: `${acc.name} ${type === 'credit' ? 'Crédito' : 'Débito'}`, type, color: acc.color, limit: 0, closeDay: 3, dueDay: 10 }]
    }));
  return (
    <div className="og-cats-edit og-banks-edit">
      <p className="og-muted">Saldo inicial = quanto tinha no banco quando começou a usar. Cartão de crédito: o gasto vai para a fatura; débito: sai na hora do saldo.</p>
      {money.accounts.filter((acc) => !onlyId || acc.id === onlyId).map((acc) => (
        <div key={acc.id} className="og-bank-edit" style={{ '--c': acc.color }}>
          <div className="og-cat-row">
            <EmojiTableButton className="og-emoji-btn" label={<span className="og-emoji-now">{acc.emoji}</span>} onPick={(v) => patch(acc.id, { emoji: v })} />
            <input value={acc.name} onChange={(e) => patch(acc.id, { name: e.target.value })} maxLength={30} placeholder="Nome do banco" title="Nome do banco" />
            <MoneyInput value={acc.initial || 0} onChange={(v) => patch(acc.id, { initial: v })} allowNeg title="Saldo inicial" placeholder="saldo inicial" />
            <label className="og-swatch" style={{ background: acc.color }} title="Cor">
              <input type="color" value={acc.color} onChange={(e) => patch(acc.id, { color: e.target.value })} />
            </label>
            <button type="button" className="og-x" onClick={() => remove(acc)} disabled={money.accounts.length <= 1} aria-label="Excluir banco">
              ✕
            </button>
          </div>
          {money.cards
            .filter((c) => c.accountId === acc.id)
            .map((card) => (
              <div key={card.id} className="og-card-edit">
                <div className="og-cat-row">
                  <span className="og-card-ico">💳</span>
                  <input value={card.name} onChange={(e) => patchCard(card.id, { name: e.target.value })} maxLength={30} />
                  <select value={card.type} onChange={(e) => patchCard(card.id, { type: e.target.value })}>
                    <option value="credit">Crédito</option>
                    <option value="debit">Débito</option>
                  </select>
                  <button type="button" className="og-x" onClick={() => removeCard(card)} aria-label="Excluir cartão">
                    ✕
                  </button>
                </div>
                {card.type === 'credit' && (
                  <div className="og-card-fields">
                    <label>
                      Limite
                      <MoneyInput value={card.limit || 0} onChange={(v) => patchCard(card.id, { limit: v })} title="Limite" />
                    </label>
                    <label>
                      Fecha dia
                      <input type="number" min={1} max={31} value={card.closeDay} onChange={(e) => patchCard(card.id, { closeDay: Math.min(31, Math.max(1, Number(e.target.value) || 1)) })} />
                    </label>
                    <label>
                      Vence dia
                      <input type="number" min={1} max={31} value={card.dueDay} onChange={(e) => patchCard(card.id, { dueDay: Math.min(31, Math.max(1, Number(e.target.value) || 1)) })} />
                    </label>
                  </div>
                )}
              </div>
            ))}
          <div className="og-card-add">
            <button type="button" onClick={() => addCard(acc, 'credit')}>
              ＋ Cartão de crédito
            </button>
            <button type="button" onClick={() => addCard(acc, 'debit')}>
              ＋ Cartão de débito
            </button>
          </div>
        </div>
      ))}
      {!onlyId && (
        <button type="button" className="og-btn og-add-cat" onClick={() => setMoney((m) => ({ ...m, accounts: [...m.accounts, { id: uid('a'), name: 'Novo banco', emoji: '🏦', color: COLORS[m.accounts.length % COLORS.length], initial: 0 }] }))}>
          ＋ Novo banco ou carteira
        </button>
      )}
    </div>
  );
}

function MoneyInput({ value, onChange, allowNeg = false, title, placeholder = '0,00' }) {
  const [txt, setTxt] = useState(() => (value ? (value < 0 ? '-' : '') + centsToInput(Math.abs(value)) : ''));
  return (
    <input
      className="og-money-in"
      inputMode="decimal"
      title={title}
      value={txt}
      placeholder={placeholder}
      onChange={(e) => {
        setTxt(e.target.value);
        const neg = allowNeg && e.target.value.trim().startsWith('-');
        const c = parseMoney(e.target.value) || 0;
        onChange(neg ? -c : c);
      }}
    />
  );
}

function MoneyCatsEditor({ money, setMoney }) {
  const [tab, setTab] = useState('out');
  const patch = (id, v) => setMoney((m) => ({ ...m, cats: m.cats.map((x) => (x.id === id ? { ...x, ...v } : x)) }));
  const remove = async (c) => {
    const used = money.txs.some((t) => t.catId === c.id);
    if (used && !(await ask({ title: `Excluir “${c.name}”?`, message: 'Os lançamentos dela continuam, só ficam sem categoria.', yes: 'Excluir', danger: true }))) return;
    setMoney((m) => ({ ...m, cats: m.cats.filter((x) => x.id !== c.id) }));
  };
  return (
    <div className="og-cats-edit">
      <div className="og-seg">
        <button type="button" className={tab === 'out' ? 'on' : ''} onClick={() => setTab('out')}>
          Saídas
        </button>
        <button type="button" className={tab === 'in' ? 'on' : ''} onClick={() => setTab('in')}>
          Entradas
        </button>
      </div>
      {tab === 'out' && <p className="og-muted">Limite do mês (opcional): avisa quando passar.</p>}
      {money.cats
        .filter((c) => c.type === tab)
        .map((c) => (
          <div key={c.id} className="og-cat-row">
            <EmojiTableButton className="og-emoji-btn" label={<span className="og-emoji-now">{c.emoji}</span>} onPick={(v) => patch(c.id, { emoji: v })} />
            <input value={c.name} onChange={(e) => patch(c.id, { name: e.target.value })} maxLength={30} />
            {tab === 'out' && <MoneyInput value={c.limit || 0} onChange={(v) => patch(c.id, { limit: v || null })} title="Limite do mês" placeholder="limite" />}
            <label className="og-swatch" style={{ background: c.color }} title="Cor">
              <input type="color" value={c.color} onChange={(e) => patch(c.id, { color: e.target.value })} />
            </label>
            <button type="button" className="og-x" onClick={() => remove(c)} aria-label="Excluir">
              ✕
            </button>
          </div>
        ))}
      <button type="button" className="og-btn og-add-cat" onClick={() => setMoney((m) => ({ ...m, cats: [...m.cats, { id: uid('m'), name: 'Nova categoria', emoji: '🏷️', color: COLORS[m.cats.length % COLORS.length], type: tab }] }))}>
        ＋ Nova categoria
      </button>
    </div>
  );
}

function BillEditor({ money, bill, isNew, onSave, onDelete }) {
  const [f, setF] = useState({ ...bill, amountTxt: centsToInput(bill.amount) });
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const cents = parseMoney(f.amountTxt);
  const ok = f.title.trim() && cents > 0;
  const save = () => {
    if (!ok) return;
    const { amountTxt, ...rest } = f;
    onSave({ ...rest, title: f.title.trim(), amount: cents, day: Math.min(31, Math.max(1, Number(f.day) || 1)) });
  };
  return (
    <div className="og-form" onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), save())}>
      <div className="og-seg">
        <button type="button" className={f.type !== 'in' ? 'on' : ''} onClick={() => set({ type: 'out', catId: 'm_contas' })}>
          Pagar
        </button>
        <button type="button" className={f.type === 'in' ? 'on' : ''} onClick={() => set({ type: 'in', catId: (money.cats.find((c) => c.type === 'in') || {}).id })}>
          Receber
        </button>
      </div>
      <span className="og-lbl">Nome</span>
      <input value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ex.: Aluguel, Internet, Salário" maxLength={60} ref={focusFirst} />
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">Valor (R$)</span>
          <input inputMode="decimal" value={f.amountTxt} onChange={(e) => set({ amountTxt: e.target.value })} placeholder="0,00" />
        </label>
        <label>
          <span className="og-lbl">Todo dia</span>
          <input type="number" min={1} max={31} value={f.day} onChange={(e) => set({ day: e.target.value })} />
        </label>
      </div>
      <span className="og-lbl">Categoria</span>
      <div className="og-cats-pick">
        {money.cats
          .filter((c) => c.type === (f.type === 'in' ? 'in' : 'out'))
          .map((c) => (
            <button key={c.id} type="button" className={f.catId === c.id ? 'on' : ''} style={{ '--c': c.color }} onClick={() => set({ catId: c.id })}>
              <span>{c.emoji}</span>
              {c.name}
            </button>
          ))}
      </div>
      <span className="og-lbl">Conta</span>
      <select value={f.accountId || ''} onChange={(e) => set({ accountId: e.target.value })}>
        {money.accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.emoji} {a.name}
          </option>
        ))}
      </select>
      <div className="og-actions">
        {!isNew && (
          <button type="button" className="danger" onClick={onDelete}>
            Excluir
          </button>
        )}
        <span className="og-gap" />
        <button type="button" className="primary" onClick={save} disabled={!ok}>
          {isNew ? 'Criar' : 'Salvar'}
        </button>
      </div>
    </div>
  );
}

function GoalEditor({ goal, isNew, onSave, onDelete }) {
  const [f, setF] = useState({ ...goal, targetTxt: centsToInput(goal.target), savedTxt: centsToInput(goal.saved) });
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const target = parseMoney(f.targetTxt);
  const ok = f.name.trim() && target > 0;
  const save = () => {
    if (!ok) return;
    const { targetTxt, savedTxt, ...rest } = f;
    onSave({ ...rest, name: f.name.trim(), target, saved: parseMoney(savedTxt) || 0 });
  };
  return (
    <div className="og-form" onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), save())}>
      <div className="og-row">
        <EmojiTableButton className="og-emoji-btn" label={<span className="og-emoji-now">{f.emoji}</span>} onPick={(v) => set({ emoji: v })} />
        <input className="og-title-in" value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ex.: Viagem, Reserva, Notebook" maxLength={40} ref={focusFirst} />
      </div>
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">Quanto quer juntar</span>
          <input inputMode="decimal" value={f.targetTxt} onChange={(e) => set({ targetTxt: e.target.value })} placeholder="0,00" />
        </label>
        <label>
          <span className="og-lbl">Já tem</span>
          <input inputMode="decimal" value={f.savedTxt} onChange={(e) => set({ savedTxt: e.target.value })} placeholder="0,00" />
        </label>
      </div>
      <div className="og-colors">
        {COLORS.map((c) => (
          <button key={c} type="button" className={f.color === c ? 'on' : ''} style={{ background: c }} onClick={() => set({ color: c })} aria-label={c} />
        ))}
      </div>
      <div className="og-actions">
        {!isNew && (
          <button type="button" className="danger" onClick={onDelete}>
            Excluir
          </button>
        )}
        <span className="og-gap" />
        <button type="button" className="primary" onClick={save} disabled={!ok}>
          {isNew ? 'Criar' : 'Salvar'}
        </button>
      </div>
    </div>
  );
}

// ---------- 💳 cartões: excluir, editor, aba e calendário das faturas ----------
async function removeCard(money, setMoney, card, flash) {
  const used = money.txs.some((t) => t.cardId === card.id);
  const ok = await ask({
    title: `Excluir o cartão “${card.name}”?`,
    message: used ? 'As compras dele continuam, como se tivessem saído direto do banco. Os pagamentos de fatura dele são apagados.' : 'Ele ainda não tem compras.',
    yes: 'Excluir',
    danger: true
  });
  if (!ok) return;
  setMoney((m) => ({
    ...m,
    cards: m.cards.filter((c) => c.id !== card.id),
    txs: m.txs.filter((t) => !(t.type === 'cardpay' && t.cardId === card.id)).map((t) => (t.cardId === card.id ? { ...t, cardId: null } : t))
  }));
  if (flash) flash(`Cartão “${card.name}” excluído.`);
}

const CHIP_COLORS = [
  ['#c0c6cf', 'Prata'],
  ['#f2b8a8', 'Rosê'],
  ['#2b2b2b', 'Preto'],
  ['#ffffff', 'Branco'],
  ['#7ee0c3', 'Verde-água'],
  ['#9ec5ff', 'Azul'],
  ['#d0a3ff', 'Lilás'],
  ['#ff8787', 'Vermelho']
];
const CARD_COLORS = ['#7950f2', '#ae3ec9', '#e64980', '#f03e3e', '#f76707', '#f59f00', '#37b24d', '#0ca678', '#1098ad', '#1c7ed6', '#4263eb', '#495057', '#212529'];

function CardEditor({ money, card, isNew, onSave, onDelete }) {
  const [f, setF] = useState({ last4: '', limit: 0, closeDay: 3, dueDay: 10, ...card, limitTxt: centsToInput(card.limit || 0) });
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const acc = money.accounts.find((a) => a.id === f.accountId);
  const ok = (f.name || '').trim() && f.accountId;
  const day = (v) => Math.min(31, Math.max(1, Number(v) || 1));
  const save = () => {
    if (!ok) return;
    const { limitTxt, ...rest } = f;
    onSave({ ...rest, name: f.name.trim(), limit: parseMoney(limitTxt) || 0, closeDay: day(f.closeDay), dueDay: day(f.dueDay), last4: String(f.last4 || '').replace(/\D/g, '').slice(0, 4) });
  };
  return (
    <div className="og-form" onKeyDown={(e) => e.key === 'Enter' && e.target.tagName === 'INPUT' && (e.preventDefault(), save())}>
      <div className="og-card-preview" style={{ '--k': f.color || (acc ? acc.color : '#7950f2'), '--chip': chipBg(f.chip) }}>
        <span className="og-card-chip" />
        <b>{f.name || 'Nome do cartão'}</b>
        <small>
          {acc ? `${acc.emoji} ${acc.name}` : ''} · {f.type === 'credit' ? 'Crédito' : 'Débito'}
        </small>
        <em>•••• {String(f.last4 || '').padStart(4, '•')}</em>
      </div>
      <div className="og-row og-time">
        <label style={{ flex: 2 }}>
          <span className="og-lbl">Nome</span>
          <input value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ex.: Nubank Roxinho" maxLength={30} ref={focusFirst} />
        </label>
        <label style={{ flex: 1 }}>
          <span className="og-lbl">Final</span>
          <input inputMode="numeric" value={f.last4} onChange={(e) => set({ last4: e.target.value.replace(/\D/g, '').slice(0, 4) })} placeholder="1234" />
        </label>
      </div>
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">Banco</span>
          <select value={f.accountId || ''} onChange={(e) => set({ accountId: e.target.value })}>
            {money.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.emoji} {a.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="og-lbl">Tipo</span>
          <div className="og-seg">
            <button type="button" className={f.type === 'credit' ? 'on' : ''} onClick={() => set({ type: 'credit' })}>
              Crédito
            </button>
            <button type="button" className={f.type === 'debit' ? 'on' : ''} onClick={() => set({ type: 'debit' })}>
              Débito
            </button>
          </div>
        </label>
      </div>
      {f.type === 'credit' ? (
        <>
          <div className="og-row og-time">
            <label>
              <span className="og-lbl">Limite (R$)</span>
              <input inputMode="decimal" value={f.limitTxt} onChange={(e) => set({ limitTxt: e.target.value })} placeholder="0,00" />
            </label>
            <label>
              <span className="og-lbl">Fecha dia</span>
              <input type="number" min={1} max={31} value={f.closeDay} onChange={(e) => set({ closeDay: e.target.value })} />
            </label>
            <label>
              <span className="og-lbl">Vence dia</span>
              <input type="number" min={1} max={31} value={f.dueDay} onChange={(e) => set({ dueDay: e.target.value })} />
            </label>
          </div>
          <p className="og-muted og-card-help">
            ⭐ Melhor dia para comprar: <b>dia {(day(f.closeDay) % 31) + 1}</b> (logo depois do fechamento, a compra só é paga na fatura seguinte). Compras até o dia {day(f.closeDay)} entram na fatura que vence dia {day(f.dueDay)}.
          </p>
        </>
      ) : (
        <p className="og-muted og-card-help">Débito: o gasto sai na hora do saldo do banco escolhido.</p>
      )}
      <span className="og-lbl">Cor do chip (ícone)</span>
      <div className="og-colors">
        <button type="button" className={`og-color-auto ${!f.chip ? 'on' : ''}`} onClick={() => set({ chip: null })}>
          Dourado
        </button>
        {CHIP_COLORS.map(([c, n]) => (
          <button key={c} type="button" className={f.chip === c ? 'on' : ''} style={{ background: chipBg(c) }} onClick={() => set({ chip: c })} aria-label={n} title={n} />
        ))}
        <label className="og-color-custom" title="Outra cor">
          <input type="color" value={f.chip || '#f4d27a'} onChange={(e) => set({ chip: e.target.value })} />＋
        </label>
      </div>
      <span className="og-lbl">Cor do cartão</span>
      <div className="og-colors">
        {CARD_COLORS.map((c) => (
          <button key={c} type="button" className={f.color === c ? 'on' : ''} style={{ background: c }} onClick={() => set({ color: c })} aria-label={c} />
        ))}
        <label className="og-color-custom" title="Outra cor">
          <input type="color" value={f.color || '#7950f2'} onChange={(e) => set({ color: e.target.value })} />＋
        </label>
      </div>
      <div className="og-actions">
        {!isNew && (
          <button type="button" className="danger" onClick={onDelete}>
            Excluir cartão
          </button>
        )}
        <span className="og-gap" />
        <button type="button" className="primary" onClick={save} disabled={!ok}>
          {isNew ? 'Criar cartão' : 'Salvar'}
        </button>
      </div>
    </div>
  );
}

function CardsView({ money, setMoney, ym, today, setPop, flash }) {
  const a = (e) => ({ x: e.clientX, y: e.clientY });
  const credit = money.cards.filter((c) => c.type === 'credit');
  const debt = credit.reduce((t, c) => t + cardUsed(money, c), 0);
  const limit = credit.reduce((t, c) => t + (c.limit || 0), 0);
  const invoices = invoicesDueIn(money, ym);
  const dueMonth = invoices.reduce((t, x) => t + x.left, 0);
  const monthName = cap(parseDateKey(`${ym}-01`).toLocaleDateString('pt-BR', { month: 'long' }));
  const newCard = (e) =>
    setPop({ kind: 'card', anchor: a(e), isNew: true, card: { id: uid('card'), accountId: (money.accounts[0] || {}).id, name: '', type: 'credit', color: '#7950f2', limit: 0, closeDay: 3, dueDay: 10, last4: '' } });
  const toggleInvoice = (x) => {
    if (x.left === 0) {
      setMoney((m) => ({ ...m, txs: m.txs.filter((t) => !(t.type === 'cardpay' && t.cardId === x.card.id && t.invoice === x.inv)) }));
      return;
    }
    payInvoice(setMoney, money, x.card, x.inv, x.left, today);
    flash(`Fatura do ${x.card.name} paga (${fmtBRL(x.left)}).`);
  };
  const menu = (e, card) => {
    e.preventDefault();
    setPop({ kind: 'cardmenu', anchor: a(e), cardId: card.id });
  };
  return (
    <div className="og-cards-view">
      <div className="og-mcards">
        <Card label="Dívida nos cartões" value={debt} tone={debt ? 'neg' : ''} icon="💳" />
        <Card label={`Faturas de ${monthName}`} value={dueMonth} tone={dueMonth ? 'neg' : 'pos'} icon="🧾" />
        <Card label="Limite disponível" value={Math.max(0, limit - debt)} tone="pos" icon="✓" />
        <div className="og-mcard">
          <small>Cartões</small>
          <b>
            {money.cards.length} <span className="og-mcard-sub">({credit.length} crédito)</span>
          </b>
        </div>
      </div>

      <h4 className="og-msec">Seus cartões · botão direito para editar ou excluir</h4>
      <div className="og-bigcards">
        {money.cards.map((card) => {
          const acc = money.accounts.find((x) => x.id === card.accountId);
          const inv = invoiceOf(card, today);
          const open = card.type === 'credit' ? Math.max(0, invoiceTotal(money, card, inv) - invoicePaid(money, card, inv)) : 0;
          const used = card.type === 'credit' ? cardUsed(money, card) : 0;
          return (
            <div key={card.id} className={`og-bigcard ${card.type}`} style={{ '--k': card.color || (acc ? acc.color : '#7950f2'), '--chip': chipBg(card.chip) }} onContextMenu={(e) => menu(e, card)}>
              <div className="og-bigcard-top">
                <span className="og-card-chip" />
                <span className="og-bigcard-type">{card.type === 'credit' ? 'Crédito' : 'Débito'}</span>
                <button type="button" className="og-bigcard-more" onClick={(e) => menu(e, card)} aria-label="Opções do cartão">
                  ⋯
                </button>
              </div>
              <b className="og-bigcard-name">{card.name}</b>
              <small className="og-bigcard-bank">
                {acc ? `${acc.emoji} ${acc.name}` : 'Sem banco'} · •••• {card.last4 || '••••'}
              </small>
              {card.type === 'credit' ? (
                <>
                  <div className="og-bigcard-inv">
                    <span>
                      Fatura atual <b>{fmtBRL(open)}</b>
                    </span>
                    <span>
                      fecha dia {card.closeDay} · vence dia {card.dueDay}
                    </span>
                  </div>
                  {card.limit > 0 && (
                    <>
                      <span className="og-bar">
                        <i className="done" style={{ width: `${Math.min(100, (used / card.limit) * 100)}%` }} />
                      </span>
                      <small className="og-bigcard-lim">
                        Usado {fmtBRL(used)} de {fmtBRL(card.limit)} · disponível {fmtBRL(Math.max(0, card.limit - used))}
                      </small>
                    </>
                  )}
                </>
              ) : (
                <div className="og-bigcard-inv">
                  <span>Sai direto do saldo de {acc ? acc.name : 'banco'}</span>
                </div>
              )}
              <div className="og-bigcard-btns">
                {card.type === 'credit' && (
                  <button type="button" onClick={(e) => setPop({ kind: 'invoice', anchor: a(e), cardId: card.id, inv })}>
                    🧾 Fatura
                  </button>
                )}
                <button type="button" onClick={(e) => setPop({ kind: 'card', anchor: a(e), card, isNew: false })}>
                  ✏️ Editar
                </button>
              </div>
            </div>
          );
        })}
        <button type="button" className="og-bigcard og-bigcard-new" onClick={newCard}>
          <span>＋</span>
          Novo cartão
        </button>
      </div>

      <h4 className="og-msec">Faturas que vencem em {monthName}</h4>
      {!invoices.length ? (
        <p className="og-muted">{credit.length ? 'Nenhuma fatura com valor vence neste mês.' : 'Crie um cartão de crédito para acompanhar as faturas.'}</p>
      ) : (
        <div className="og-invlist">
          {invoices.map((x) => {
            const paid = x.left === 0;
            const late = !paid && x.due < today;
            const status = paid ? 'Paga' : x.close >= today ? 'Aberta' : late ? 'Atrasada' : 'Fechada';
            return (
              <div key={`${x.card.id}_${x.inv}`} className={`og-invrow ${paid ? 'paid' : ''} ${late ? 'late' : ''}`} style={{ '--k': x.card.color || '#7950f2' }}>
                <span className="og-invrow-dot" />
                <button type="button" className="og-invrow-txt" onClick={(e) => setPop({ kind: 'invoice', anchor: a(e), cardId: x.card.id, inv: x.inv })}>
                  <b>{x.card.name}</b>
                  <small>
                    fecha {parseDateKey(x.close).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} · vence {parseDateKey(x.due).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                  </small>
                </button>
                <em className={`og-inv-status ${status.toLowerCase()}`}>{status}</em>
                <b className="og-invrow-val">{fmtBRL(x.total)}</b>
                <button type="button" className={`og-btn ${paid ? '' : 'primary'}`} onClick={() => toggleInvoice(x)}>
                  {paid ? 'Desfazer' : `Pagar ${fmtBRL(x.left)}`}
                </button>
              </div>
            );
          })}
        </div>
      )}

      <h4 className="og-msec">Calendário das faturas · {monthName}</h4>
      <InvoiceCalendar money={money} ym={ym} today={today} onOpen={(cardId, inv, e) => setPop({ kind: 'invoice', anchor: a(e), cardId, inv })} />
    </div>
  );
}

// calendário só dos cartões: fechamentos 🔒, vencimentos 💳, melhor dia ⭐ e compras no crédito
function InvoiceCalendar({ money, ym, today, onOpen }) {
  const [y, m] = ym.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const startShift = (first.getDay() + 6) % 7; // semana começa na segunda
  const last = new Date(y, m, 0).getDate();
  const cells = [];
  for (let i = 0; i < startShift; i += 1) cells.push(null);
  for (let d = 1; d <= last; d += 1) cells.push(`${ym}-${String(d).padStart(2, '0')}`);
  while (cells.length % 7) cells.push(null);
  const credit = money.cards.filter((c) => c.type === 'credit');
  const dues = invoicesDueIn(money, ym);
  return (
    <div className="og-invcal">
      <div className="og-invcal-head">
        {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="og-invcal-grid">
        {cells.map((dk, i) => {
          if (!dk) return <div key={i} className="og-invcal-cell empty" />;
          const closes = credit.filter((c) => invoiceClose(c, ym) === dk);
          const best = credit.filter((c) => {
            const cd = Math.min(Number(c.closeDay) || 1, last);
            return cd < last && Number(dk.slice(8)) === cd + 1;
          });
          const due = dues.filter((x) => x.due === dk);
          // vencimento sem valor ainda: mostra só o dia (para planejar)
          const prevYm = `${new Date(y, m - 2, 1).getFullYear()}-${String(new Date(y, m - 2, 1).getMonth() + 1).padStart(2, '0')}`;
          const plainDue = credit.filter((c) => !due.some((x) => x.card.id === c.id) && [prevYm, ym].some((iv) => invoiceDue(c, iv) === dk));
          const buys = money.txs.filter((t) => t.date === dk && isCreditTx(money, t)).reduce((s, t) => s + t.amount, 0);
          return (
            <div key={dk} className={`og-invcal-cell ${dk === today ? 'today' : ''}`}>
              <b>{Number(dk.slice(8))}</b>
              {due.map((x) => (
                <button key={x.card.id} type="button" className={`og-invcal-chip due ${x.left === 0 ? 'paid' : dk < today ? 'late' : ''}`} style={{ '--k': x.card.color || '#7950f2' }} onClick={(e) => onOpen(x.card.id, x.inv, e)} title="Vencimento da fatura">
                  💳 {x.card.name} <em>{fmtBRL(x.total)}</em>
                </button>
              ))}
              {plainDue.map((c) => (
                <span key={`d${c.id}`} className="og-invcal-chip due" style={{ '--k': c.color || '#7950f2' }} title="Vencimento da fatura (sem compras ainda)">
                  💳 vence {c.name}
                </span>
              ))}
              {closes.map((c) => (
                <span key={c.id} className="og-invcal-chip close" style={{ '--k': c.color || '#7950f2' }} title="Fechamento da fatura">
                  🔒 fecha {c.name}
                </span>
              ))}
              {best.map((c) => (
                <span key={c.id} className="og-invcal-chip best" style={{ '--k': c.color || '#7950f2' }} title="Melhor dia para comprar">
                  ⭐ melhor dia {c.name}
                </span>
              ))}
              {buys > 0 && <small className="og-invcal-buys">compras {fmtBRL(buys)}</small>}
            </div>
          );
        })}
      </div>
      <div className="og-ch-legend">
        <span>💳 vencimento</span>
        <span>🔒 fechamento</span>
        <span>⭐ melhor dia para comprar</span>
      </div>
    </div>
  );
}
