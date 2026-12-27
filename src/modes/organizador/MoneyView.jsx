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
import { BankLogo, BankLogoPicker } from './BankLogo.jsx';
import PiggyArt from './PiggyArt.jsx';
import { IS_TOUCH } from '../../shared/touch.js';
import { COLORS, todayKey, uid } from './store.js';
import { cardUsedRaw, debtsOn, installmentTxs, splitAmount, shiftMonths, adjustPix, availableOf, piggyBalance, pixUntil, piggyMoves, cardInvoices, chipBg, balanceOf, billActive, billDue, billPaidTx, cardOf, cardUsed, centsToInput, csvOfMonth, decodeSource, encodeSource, fmtBRL, inMonth, invoiceClose, invoiceDue, invoiceItems, invoiceOf, invoicePaid, invoiceTotal, invoicesDueIn, isCreditTx, monthTotals, parseMoney, spendByCat, totalBalance } from './money.js';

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
      const v = localStorage.getItem('og-money-sub');
      return v === 'cartoes' || v === 'bancos' || v === 'calendario' ? v : 'saldos';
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
  const balance = totalBalance(money, ym === today.slice(0, 7) ? today : monthEnd);

  const catOf = (id) => money.cats.find((c) => c.id === id);
  const accOf = (id) => money.accounts.find((a) => a.id === id);

  // ---------- lançamentos do mês ----------
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return money.txs
      .filter((t) => inMonth(t.date, ym) && t.type !== 'piggy')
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
            📒 Saldos e lançamentos
          </button>
          <button type="button" role="tab" aria-selected={sub === 'cartoes'} className={sub === 'cartoes' ? 'on' : ''} onClick={() => setSub('cartoes')}>
            💳 Cartões e faturas
            {debt > 0 && <em>{fmtBRL(debt)}</em>}
          </button>
          <button type="button" role="tab" aria-selected={sub === 'bancos'} className={sub === 'bancos' ? 'on' : ''} onClick={() => setSub('bancos')}>
            🏦 Bancos e Cofrinhos
          </button>
          <button type="button" role="tab" aria-selected={sub === 'calendario'} className={sub === 'calendario' ? 'on' : ''} onClick={() => setSub('calendario')}>
            📆 Calendário
          </button>
        </div>
        {sub === 'calendario' ? (
          <MoneyCalendar money={money} setMoney={setMoney} ym={ym} today={today} setPop={setPop} flash={flash} />
        ) : sub === 'bancos' ? (
          <BanksView money={money} setMoney={setMoney} ym={ym} today={today} setPop={setPop} flash={flash} />
        ) : sub === 'cartoes' ? (
          <CardsView money={money} setMoney={setMoney} ym={ym} today={today} setPop={setPop} flash={flash} onCalendar={() => setSub('calendario')} />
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
        <QuickAdd
          money={money}
          ym={ym}
          onAdd={(t) => {
            if (Array.isArray(t)) {
              setMoney((m) => ({ ...m, txs: [...m.txs, ...t] }));
              flash(`Compra parcelada em ${t.length}x lançada: cada parcela foi para a fatura do seu mês.`);
              return;
            }
            saveTx(t);
            flash(`${t.type === 'in' ? 'Entrada' : t.type === 'out' ? 'Gasto' : 'Transferência'} de ${fmtBRL(t.amount)} lançado.`);
          }}
        />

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
                    t.type === 'piggy' ? (
                      <button key={t.id} type="button" className="og-tx piggy" style={{ '--c': '#e64980' }} onClick={(e) => setPop({ kind: 'piggy', anchor: anchorOf(e), accId: t.accountId })}>
                        <span className="og-tx-ico">🐷</span>
                        <span className="og-tx-txt">
                          <b>{t.dir === 'out' ? 'Resgate do cofrinho' : 'Guardado no cofrinho'}</b>
                          <small>
                            {(((a || {}).piggies || []).find((pg) => pg.id === t.piggyId) || {}).name || 'Cofrinho'} · {a ? a.name : ''}
                          </small>
                        </span>
                        <span className="og-tx-val">{t.dir === 'out' ? '↑' : '↓'} {fmtBRL(t.amount)}</span>
                      </button>
                    ) :
                    <button key={t.id} type="button" className={`og-tx ${t.type}`} style={{ '--c': t.type === 'move' || t.type === 'cardpay' ? (card ? card.color : '#868e96') : c ? c.color : '#868e96' }} onClick={(e) => setPop({ kind: 'tx', anchor: anchorOf(e), tx: t })}>
                      <span className="og-tx-ico">{t.type === 'move' ? '⇄' : t.type === 'cardpay' ? '💳' : t.emoji || (c ? c.emoji : '•')}</span>
                      <span className="og-tx-txt">
                        <b>{t.adj ? '✎ Ajuste de saldo' : t.note || (t.type === 'move' ? 'Transferência' : t.type === 'cardpay' ? 'Pagamento de fatura' : c ? c.name : 'Sem categoria')}</b>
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
            onDeleteGroup={() => {
              setMoney((m) => ({ ...m, txs: m.txs.filter((x) => !(x.inst && pop.tx.inst && x.inst.g === pop.tx.inst.g)) }));
              setPop(null);
              flash('Todas as parcelas foram excluídas.');
            }}
          />
        </Pop>
      )}
      {pop && pop.kind === 'calday' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={250} className="og-menu">
          <div className="og-menu-title">{parseDateKey(pop.dk).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}</div>
          <button type="button" onClick={() => setPop({ kind: 'cardspend', anchor: pop.anchor, dk: pop.dk })} disabled={!money.cards.some((c) => c.type === 'credit')}>
            💳 Gasto no cartão (cai na fatura)
          </button>
          <button type="button" onClick={() => setPop({ kind: 'debt', anchor: pop.anchor, isNew: true, debt: newDebt(money, pop.dk) })}>
            📕 Dívida / conta a pagar
          </button>
          <button type="button" onClick={() => setPop({ kind: 'bill', anchor: pop.anchor, isNew: true, bill: { id: uid('bill'), title: '', amount: 0, day: Number(pop.dk.slice(8)), type: 'out', catId: 'm_contas', accountId: (money.accounts[0] || {}).id, since: `${pop.dk.slice(0, 7)}-01` } })}>
            🧾 Conta fixa (todo mês)
          </button>
        </Pop>
      )}
      {pop && pop.kind === 'cardspend' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={380} title="💳 Gasto no cartão">
          <CardSpendForm
            money={money}
            dk={pop.dk}
            onSave={(txs) => {
              setMoney((m) => ({ ...m, txs: [...m.txs, ...txs] }));
              setPop(null);
              flash(txs.length > 1 ? `Parcelado em ${txs.length}x nas próximas faturas.` : 'Gasto lançado na fatura.');
            }}
          />
        </Pop>
      )}
      {pop && pop.kind === 'debt' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={380} title={pop.isNew ? '📕 Nova dívida / conta a pagar' : '📕 Dívida'}>
          <DebtEditor
            money={money}
            debt={pop.debt}
            isNew={pop.isNew}
            onSave={(list) => {
              setMoney((m) => ({ ...m, debts: pop.isNew ? [...(m.debts || []), ...list] : (m.debts || []).map((x) => (x.id === list[0].id ? { ...x, ...list[0] } : x)) }));
              setPop(null);
              flash(list.length > 1 ? `Dívida dividida em ${list.length} meses.` : 'Dívida salva.');
            }}
            onDelete={() => {
              setMoney((m) => ({ ...m, txs: m.txs.filter((t) => t.id !== pop.debt.paidTxId), debts: (m.debts || []).filter((x) => x.id !== pop.debt.id) }));
              setPop(null);
            }}
          />
        </Pop>
      )}
      {pop && pop.kind === 'banklogo' && (() => {
        const ac = money.accounts.find((x) => x.id === pop.accId);
        if (!ac) return null;
        return (
          <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={380} title={`Ícone · ${ac.name}`}>
            <BankLogoPicker
              acc={ac}
              onPick={(v) => {
                setMoney((m) => ({ ...m, accounts: m.accounts.map((x) => (x.id === ac.id ? { ...x, ...v } : x)) }));
                setPop(null);
              }}
            />
          </Pop>
        );
      })()}
      {pop && pop.kind === 'piggy' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={400} title={`🐷 Cofrinho · ${(money.accounts.find((x) => x.id === pop.accId) || {}).name || ''}`}>
          <PiggyPanel money={money} setMoney={setMoney} accId={pop.accId} flash={flash} />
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
  const [adding, setAdding] = useState(false);
  const [nf, setNf] = useState({ note: '', amt: '', catId: 'm_compras', parts: 1, perPart: false, emoji: '', rec: false });
  const [editId, setEditId] = useState(null);
  const [ef, setEf] = useState({ note: '', amt: '' });
  if (!card) return null;
  // parcela: ela e as seguintes da mesma compra andam juntas (continua uma por mês)
  const moveTx = (t, delta) => {
    const same = (x) => x.id === t.id || (t.inst && x.inst && x.inst.g === t.inst.g && x.inst.i >= t.inst.i);
    setMoney((m) => ({ ...m, txs: m.txs.map((x) => (same(x) ? { ...x, date: shiftMonths(x.date, delta) } : x)) }));
    const n = t.inst ? t.inst.n - t.inst.i + 1 : 1;
    flash(n > 1 ? `Parcelas ${t.inst.i} a ${t.inst.n} de “${(t.note || 'Compra').replace(/ \(\d+\/\d+\)$/, '')}” foram ${delta > 0 ? 'um mês para frente' : 'um mês para trás'}.` : `“${t.note || 'Compra'}” foi para a fatura ${delta > 0 ? 'seguinte' : 'anterior'}.`);
  };
  const addHere = () => {
    const c = parseMoney(nf.amt) || 0;
    if (c <= 0) return;
    // 🔁 recorrente: entra nesta fatura e em todas as próximas, sozinho
    if (nf.rec) {
      const r = { id: uid('rec'), note: nf.note.trim(), emoji: nf.emoji || '', amount: c, catId: nf.catId, from: inv, skip: [] };
      setMoney((m) => ({ ...m, cards: m.cards.map((cd) => (cd.id === card.id ? { ...cd, recurring: [...(cd.recurring || []), r] } : cd)) }));
      setNf({ note: '', amt: '', catId: nf.catId, parts: 1, perPart: nf.perPart, emoji: '', rec: false });
      setAdding(false);
      flash(`🔁 “${r.note || 'Gasto'}” vai entrar sozinho em toda fatura do ${card.name}.`);
      return;
    }
    // dia do fechamento desta fatura: a compra cai nela
    const base = { id: uid('t'), type: 'out', amount: c, note: nf.note.trim(), ...(nf.emoji ? { emoji: nf.emoji } : {}), catId: nf.catId, accountId: card.accountId, cardId: card.id, date: invoiceClose(card, inv), at: Date.now() };
    const add = nf.parts > 1 ? installmentTxs(base, nf.parts, { perPart: nf.perPart }) : [base];
    setMoney((m) => ({ ...m, txs: [...m.txs, ...add] }));
    setNf({ note: '', amt: '', catId: nf.catId, parts: 1, perPart: nf.perPart, emoji: '', rec: false });
    setAdding(false);
    flash(nf.parts > 1 ? `Parcelado em ${nf.parts}x a partir desta fatura.` : 'Gasto adicionado nesta fatura.');
  };
  const saveEdit = (t) => {
    const c = parseMoney(ef.amt) || 0;
    if (c <= 0) return;
    setMoney((m) => ({ ...m, txs: m.txs.map((x) => (x.id === t.id ? { ...x, amount: c, note: ef.note.trim() } : x)) }));
    setEditId(null);
  };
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
      <div className="og-inv-details">
        <span>
          <small>Compras</small>
          <b>{items.length}</b>
        </span>
        <span>
          <small>Parcelas</small>
          <b>{items.filter((t) => t.inst).length}</b>
        </span>
        <span>
          <small>Melhor dia</small>
          <b>dia {(Math.min(Number(card.closeDay) || 1, 28) % 31) + 1}</b>
        </span>
        <span>
          <small>Limite livre</small>
          <b>{card.limit ? fmtBRL(Math.max(0, card.limit - cardUsed(money, card))) : '—'}</b>
        </span>
      </div>
      {items.length > 0 && (
        <div className="og-inv-cats">
          {Object.entries(items.reduce((o, t) => ({ ...o, [t.catId || '_']: (o[t.catId || '_'] || 0) + t.amount }), {}))
            .sort((x, y) => y[1] - x[1])
            .map(([k, v]) => {
              const c = money.cats.find((x) => x.id === k);
              return (
                <span key={k} style={{ '--c': c ? c.color : '#868e96' }}>
                  {c ? c.emoji : '•'} {c ? c.name : 'Outros'} <b>{fmtBRL(v)}</b>
                </span>
              );
            })}
        </div>
      )}
      <ul className="og-inv-items">
        {!items.length && <li className="og-muted">Nenhuma compra nesta fatura.</li>}
        {items.map((t) => {
          const c = money.cats.find((v) => v.id === t.catId);
          if (editId === t.id)
            return (
              <li key={t.id} className="og-inv-edit">
                <input value={ef.note} onChange={(e) => setEf((x) => ({ ...x, note: e.target.value }))} placeholder="Descrição" />
                <input inputMode="decimal" value={ef.amt} onChange={(e) => setEf((x) => ({ ...x, amt: e.target.value }))} onKeyDown={(e) => e.key === 'Enter' && saveEdit(t)} />
                <button type="button" className="og-btn primary" onClick={() => saveEdit(t)}>
                  OK
                </button>
                <button type="button" className="og-x" onClick={() => setEditId(null)}>
                  ✕
                </button>
              </li>
            );
          return (
            <li key={t.id}>
              <EmojiTableButton
                className="og-inv-emo"
                label={<span>{t.emoji || (c ? c.emoji : '•')}</span>}
                onPick={(v) => setMoney((m) => ({ ...m, txs: m.txs.map((x) => (x.id === t.id ? { ...x, emoji: v } : x)), cards: t.recId ? m.cards.map((cd) => (cd.id === t.cardId ? { ...cd, recurring: (cd.recurring || []).map((r) => (r.id === t.recId ? { ...r, emoji: v } : r)) } : cd)) : m.cards }))}
              />
              <button type="button" className="og-inv-desc" onClick={() => (setEditId(t.id), setEf({ note: t.note || '', amt: centsToInput(t.amount) }))} title="Clique para editar">
                {t.note || (c ? c.name : 'Compra')}
                <small>
                  {parseDateKey(t.date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                  {t.inst ? ` · parcela ${t.inst.i}/${t.inst.n}` : ''}
                  {t.recId ? ' · 🔁 todo mês' : ''}
                </small>
              </button>
              <b>{fmtBRL(t.amount)}</b>
              <span className="og-inv-move">
                <button type="button" onClick={() => moveTx(t, -1)} title="Mandar para a fatura anterior">
                  ‹
                </button>
                <button type="button" onClick={() => moveTx(t, 1)} title="Mandar para a próxima fatura">
                  ›
                </button>
                <button
                  type="button"
                  className="og-x"
                  onClick={() =>
                    setMoney((m) => ({
                      ...m,
                      txs: m.txs.filter((x) => x.id !== t.id),
                      cards: t.recId ? m.cards.map((cd) => (cd.id === t.cardId ? { ...cd, recurring: (cd.recurring || []).map((r) => (r.id === t.recId ? { ...r, skip: [...(r.skip || []), t.recInv] } : r)) } : cd)) : m.cards
                    }))
                  }
                  title={t.recId ? 'Excluir só deste mês (o gasto recorrente continua nos próximos)' : 'Excluir'}
                >
                  ✕
                </button>
              </span>
            </li>
          );
        })}
      </ul>
      {(card.recurring || []).length > 0 && (
        <div className="og-inv-recs">
          <span className="og-lbl">🔁 Recorrentes deste cartão</span>
          {(card.recurring || []).map((r) => {
            const c = money.cats.find((v) => v.id === r.catId);
            return (
              <div key={r.id} className="og-inv-recrow">
                <span>{r.emoji || (c ? c.emoji : '🔁')}</span>
                <b>{r.note || (c ? c.name : 'Gasto')}</b>
                <small>desde {cap(parseDateKey(`${r.from}-01`).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }))}</small>
                <em>{fmtBRL(r.amount)}/mês</em>
                <button
                  type="button"
                  className="og-x"
                  title="Parar de repetir (os meses que já entraram continuam)"
                  onClick={async () => {
                    if (!(await ask({ title: `Parar “${r.note || 'gasto'}”?`, message: 'Ele não entra mais nas próximas faturas. Os meses que já entraram continuam.', yes: 'Parar' }))) return;
                    setMoney((m) => ({ ...m, cards: m.cards.map((cd) => (cd.id === card.id ? { ...cd, recurring: (cd.recurring || []).filter((x) => x.id !== r.id) } : cd)) }));
                    flash(`“${r.note || 'Gasto'}” não vai mais repetir.`);
                  }}
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>
      )}
      {adding ? (
        <div className="og-inv-add">
          <span className="og-lbl">Novo gasto nesta fatura ({cap(parseDateKey(`${inv}-01`).toLocaleDateString('pt-BR', { month: 'long' }))})</span>
          <div className="og-row">
            <EmojiTableButton
              className="og-inv-emo pick"
              label={<span>{nf.emoji || (money.cats.find((c) => c.id === nf.catId) || {}).emoji || '🙂'}</span>}
              onPick={(v) => setNf((x) => ({ ...x, emoji: v }))}
            />
            <input value={nf.note} onChange={(e) => setNf((x) => ({ ...x, note: e.target.value }))} placeholder="Com o quê?" autoFocus style={{ flex: 1 }} />
            <input inputMode="decimal" value={nf.amt} onChange={(e) => setNf((x) => ({ ...x, amt: e.target.value }))} placeholder={nf.parts > 1 && nf.perPart ? 'cada parcela' : 'valor total'} style={{ width: 110 }} onKeyDown={(e) => e.key === 'Enter' && addHere()} />
          </div>
          <div className="og-row">
            <select value={nf.catId} onChange={(e) => setNf((x) => ({ ...x, catId: e.target.value }))} style={{ flex: 1 }}>
              {money.cats
                .filter((c) => c.type === 'out')
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.emoji} {c.name}
                  </option>
                ))}
            </select>
            {!nf.rec && <select value={nf.parts} onChange={(e) => setNf((x) => ({ ...x, parts: Number(e.target.value) }))} title="Parcelas">
              {Array.from({ length: 24 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? 'À vista' : `${n}x`}
                </option>
              ))}
            </select>}
          </div>
          <label className="og-inv-rec">
            <input type="checkbox" checked={nf.rec} onChange={(e) => setNf((x) => ({ ...x, rec: e.target.checked, parts: 1 }))} />
            <span>
              <b>🔁 Gasto recorrente</b>
              <small>Entra sozinho nesta fatura e em todas as próximas (assinaturas, academia…)</small>
            </span>
          </label>
          {!nf.rec && <PartsPreview cents={parseMoney(nf.amt) || 0} parts={nf.parts} perPart={nf.perPart} onPerPart={(v) => setNf((x) => ({ ...x, perPart: v }))} firstYm={inv} />}
          <div className="og-actions">
            <span className="og-gap" />
            <button type="button" onClick={() => setAdding(false)}>
              Cancelar
            </button>
            <button type="button" className="primary" onClick={addHere} disabled={!(parseMoney(nf.amt) > 0)}>
              Adicionar
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="og-btn og-add-cat" onClick={() => setAdding(true)}>
          ＋ Adicionar gasto nesta fatura
        </button>
      )}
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

// ---------- ✎ saldo editável: clique no valor, digite o saldo de verdade, Enter ----------
function BalanceEdit({ value, onSave }) {
  const [edit, setEdit] = useState(null);
  if (edit !== null)
    return (
      <span className="og-bal-edit">
        <span>R$</span>
        <input
          autoFocus
          inputMode="decimal"
          value={edit}
          onChange={(e) => setEdit(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              const neg = edit.trim().startsWith('-');
              const c = parseMoney(edit);
              if (c != null) onSave(neg ? -c : c);
              setEdit(null);
            } else if (e.key === 'Escape') {
              e.stopPropagation();
              setEdit(null);
            }
          }}
          onBlur={() => setEdit(null)}
        />
        <small>Enter salva</small>
      </span>
    );
  return (
    <button type="button" className={`og-bank-bal og-bal-btn ${value < 0 ? 'neg' : ''}`} onClick={() => setEdit((value < 0 ? '-' : '') + centsToInput(Math.abs(value)))} title="Clique para corrigir o saldo (ex.: o saldo do Pix no app do banco)">
      {fmtBRL(value)} <i>✎</i>
    </button>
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
  const addBank = () => setMoney((m) => ({ ...m, accounts: [...m.accounts, { id: uid('a'), name: 'Novo banco', emoji: '🏦', color: COLORS[(m.accounts.length + 2) % COLORS.length], initial: 0, pixSplit: true }] }));
  const a = (e) => ({ x: e.clientX, y: e.clientY });
  return (
    <div className="og-banks-strip" {...drag.container}>
      {money.accounts.map((acc) => {
        const v = balanceOf(money, acc.id, today);
        const cards = money.cards.filter((c) => c.accountId === acc.id);
        return (
          <div key={acc.id} {...drag.item(acc.id)} className={`og-bankcard ${drag.item(acc.id).className}`} style={{ '--c': acc.color }} title="Segure e arraste para mudar a ordem">
            <div className="og-bankcard-top">
              <span className="og-bank-grip" aria-hidden="true">
                ⠿
              </span>
              <button type="button" className="og-bank-logo-btn" onClick={(e) => setPop({ kind: 'banklogo', anchor: a(e), accId: acc.id })} title="Trocar o ícone do banco">
                <BankLogo acc={acc} size={34} />
              </button>
              <input className="og-bank-name" value={acc.name} onChange={(e) => rename(acc.id, e.target.value)} maxLength={30} title="Clique para mudar o nome" aria-label="Nome do banco" />
              <button type="button" className="og-bank-gear" onClick={(e) => setPop({ kind: 'accounts', anchor: a(e), accId: acc.id })} title="Editar banco: saldo inicial, cor e cartões">
                ⚙
              </button>
            </div>
            {(() => {
              const saved = piggyBalance(money, acc.id);
              return (
                <>
                  {/* Pix = dinheiro solto (igual ao app do banco); o cofrinho fica só em “Bancos e Cofrinhos” */}
                  <small className="og-bank-lbl">Saldo atual (Pix / conta)</small>
                  <BalanceEdit value={v - saved} onSave={(c) => setMoney((m) => adjustPix(m, acc.id, c, today))} />
                </>
              );
            })()}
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
  const [parts, setParts] = useState(1);
  const [perPart, setPerPart] = useState(false); // o valor digitado é o de cada parcela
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

  const srcCard = type === 'out' && source.startsWith('c:') ? cardOf(money, source.slice(2)) : null;
  const isCredit = Boolean(srcCard && srcCard.type === 'credit');
  useEffect(() => {
    if (!isCredit) setParts(1);
  }, [isCredit]);
  const cents = parseMoney(amount);
  const ok = cents > 0 && date && (type === 'out' ? source : accountId) && (type !== 'move' || (toAccountId && toAccountId !== accountId));
  const submit = () => {
    if (!ok) return;
    const src = type === 'out' ? decodeSource(money, source) : { accountId, cardId: null };
    const base = { id: uid('t'), type, amount: cents, note: note.trim(), catId: type === 'move' ? null : catId, accountId: src.accountId, ...(src.cardId ? { cardId: src.cardId } : {}), ...(type === 'move' ? { toAccountId } : {}), date, at: Date.now() };
    onAdd(isCredit && parts > 1 ? installmentTxs(base, parts, { perPart }) : base);
    setAmount('');
    setNote('');
    setParts(1);
    if (amountRef.current) amountRef.current.focus();
  };
  const cats = money.cats.filter((c) => c.type === type);
  const cat = money.cats.find((c) => c.id === catId);
  const accName = (id) => (money.accounts.find((a) => a.id === id) || {}).name || '';
  const yesterday = (() => {
    const d = parseDateKey(today);
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();
  // resumo em uma frase (para conferir antes de lançar)
  const parcelInfo = isCredit && parts > 1 && cents > 0 ? installmentTxs({ amount: cents, date, id: 'x', cardId: srcCard.id }, parts, { perPart }) : null;
  const firstInv = isCredit && date ? invoiceOf(srcCard, date) : null;
  const lastInv = parcelInfo ? invoiceOf(srcCard, parcelInfo[parcelInfo.length - 1].date) : firstInv;
  const invName = (inv) => (inv ? parseDateKey(`${inv}-01`).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('.', '') : '');
  const sentence = !cents
    ? 'Preencha o valor para ver o resumo.'
    : type === 'out'
      ? `Gastei ${fmtBRL(parcelInfo ? parcelInfo.reduce((a, t) => a + t.amount, 0) : cents)}${note.trim() ? ` em “${note.trim()}”` : cat ? ` com ${cat.name}` : ''}, ${srcCard ? `no cartão ${srcCard.name}${isCredit ? (parts > 1 ? ` em ${parts}x de ${fmtBRL(parcelInfo[parcelInfo.length - 1].amount)} (faturas de ${invName(firstInv)} até ${invName(lastInv)})` : ` (fatura de ${invName(firstInv)})`) : ' (débito)'}` : `do saldo do ${accName(source.slice(2))}`}.`
      : type === 'in'
        ? `Recebi ${fmtBRL(cents)}${note.trim() ? ` de “${note.trim()}”` : cat ? ` (${cat.name})` : ''} no ${accName(accountId)}.`
        : `Passei ${fmtBRL(cents)} do ${accName(accountId)} para o ${accName(toAccountId)}.`;
  const TYPES2 = [
    ['out', '💸', 'Gastei', 'saiu dinheiro'],
    ['in', '💰', 'Recebi', 'entrou dinheiro'],
    ['move', '⇄', 'Passei entre contas', 'de um banco para outro']
  ];
  return (
    <div
      className={`og-quick2 ${type}`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
          e.preventDefault();
          submit();
        }
      }}
    >
      <div className="og-q-step">
        <span className="og-q-num">1</span>
        <b>O que aconteceu?</b>
      </div>
      <div className="og-q-types">
        {TYPES2.map(([k, ic, n, d]) => (
          <button key={k} type="button" className={type === k ? 'on' : ''} onClick={() => setType(k)}>
            <span>{ic}</span>
            <b>{n}</b>
            <small>{d}</small>
          </button>
        ))}
      </div>

      <div className="og-q-grid">
        <label className="og-q-field">
          <span className="og-q-step">
            <span className="og-q-num">2</span>
            <b>Quanto?</b>
          </span>
          <span className="og-quick-amount">
            <span>R$</span>
            <input ref={amountRef} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" />
          </span>
        </label>
        <label className="og-q-field grow">
          <span className="og-q-step">
            <span className="og-q-num">3</span>
            <b>{type === 'in' ? 'De onde veio?' : type === 'move' ? 'Observação' : 'Com o quê?'}</b>
            <small>(opcional)</small>
          </span>
          <input className="og-q-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={type === 'in' ? 'Ex.: salário, venda, pix do João' : type === 'move' ? 'Ex.: guardar para a viagem' : 'Ex.: mercado, lanche, Uber'} maxLength={80} />
        </label>
        <div className="og-q-field">
          <span className="og-q-step">
            <span className="og-q-num">4</span>
            <b>Quando?</b>
          </span>
          <div className="og-q-when">
            <button type="button" className={date === today ? 'on' : ''} onClick={() => setDate(today)}>
              Hoje
            </button>
            <button type="button" className={date === yesterday ? 'on' : ''} onClick={() => setDate(yesterday)}>
              Ontem
            </button>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
      </div>

      {type !== 'move' && (
        <>
          <div className="og-q-step">
            <span className="og-q-num">5</span>
            <b>Categoria</b>
          </div>
          <div className="og-quick-cats">
            {cats.map((c) => (
              <button key={c.id} type="button" className={catId === c.id ? 'on' : ''} style={{ '--c': c.color }} onClick={() => setCatId(c.id)}>
                {c.emoji} {c.name}
              </button>
            ))}
          </div>
        </>
      )}

      <div className="og-q-step">
        <span className="og-q-num">{type === 'move' ? 5 : 6}</span>
        <b>{type === 'out' ? 'Pagou com' : type === 'in' ? 'Entrou em' : 'De qual conta para qual'}</b>
      </div>
      {type === 'out' ? (
        <div className="og-q-sources">
          {money.accounts.map((a) => (
            <React.Fragment key={a.id}>
              <button type="button" className={source === `a:${a.id}` ? 'on' : ''} style={{ '--c': a.color }} onClick={() => setSource(`a:${a.id}`)}>
                <BankLogo acc={a} size={20} /> {a.name} <small>saldo / Pix</small>
              </button>
              {money.cards
                .filter((c) => c.accountId === a.id)
                .map((c) => (
                  <button key={c.id} type="button" className={`card ${source === `c:${c.id}` ? 'on' : ''}`} style={{ '--c': c.color || a.color }} onClick={() => setSource(`c:${c.id}`)}>
                    💳 {c.name} <small>{c.type === 'credit' ? 'crédito' : 'débito'}</small>
                  </button>
                ))}
            </React.Fragment>
          ))}
        </div>
      ) : type === 'in' ? (
        <div className="og-q-sources">
          {money.accounts.map((a) => (
            <button key={a.id} type="button" className={accountId === a.id ? 'on' : ''} style={{ '--c': a.color }} onClick={() => setAccountId(a.id)}>
              <BankLogo acc={a} size={20} /> {a.name}
            </button>
          ))}
        </div>
      ) : (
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
      )}

      {isCredit && (
        <>
          <div className="og-q-step">
            <span className="og-q-num">7</span>
            <b>Parcelas</b>
            <small>no crédito: cada parcela vai sozinha para a fatura do mês certo</small>
          </div>
          <div className="og-q-parts">
            {[1, 2, 3, 4, 5, 6, 10, 12].map((n) => (
              <button key={n} type="button" className={parts === n ? 'on' : ''} onClick={() => setParts(n)}>
                {n === 1 ? 'À vista' : `${n}x`}
              </button>
            ))}
            <select value={parts} onChange={(e) => setParts(Number(e.target.value))} title="Outra quantidade">
              {Array.from({ length: 24 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}x
                </option>
              ))}
            </select>
            {parcelInfo && <small className="og-q-partinfo">{parts}x de {fmtBRL(parcelInfo[parcelInfo.length - 1].amount)}</small>}
          </div>
          <PartsPreview cents={cents} parts={parts} perPart={perPart} onPerPart={setPerPart} firstYm={firstInv} />
        </>
      )}

      <div className="og-q-foot">
        <p className="og-q-sentence">{sentence}</p>
        <button type="button" className="og-btn primary og-quick-go" onClick={submit} disabled={!ok}>
          {type === 'out' ? '💸 Lançar gasto' : type === 'in' ? '💰 Lançar entrada' : '⇄ Lançar'}
        </button>
      </div>
    </div>
  );
}

// ---------- editar lançamento ----------
function TxEditor({ money, tx, onSave, onDelete, onDeleteGroup }) {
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
      {tx.inst && (
        <p className="og-muted og-card-help">
          💳 Parcela <b>{tx.inst.i}/{tx.inst.n}</b> de uma compra parcelada. As outras parcelas estão nas faturas dos outros meses.
        </p>
      )}
      <div className="og-actions">
        <button type="button" className="danger" onClick={onDelete}>
          {tx.inst ? 'Excluir esta parcela' : 'Excluir'}
        </button>
        {tx.inst && onDeleteGroup && (
          <button type="button" className="danger" onClick={onDeleteGroup}>
            Excluir as {tx.inst.n} parcelas
          </button>
        )}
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
    const tx = { id: uid('t'), type: x.b.type || 'out', amount: x.b.amount, note: x.b.title, catId: x.b.catId, accountId: x.b.accountId || (money.accounts[0] || {}).id, date: x.due > today && ym === today.slice(0, 7) ? today : x.due, billId: x.b.id, billYm: ym, at: Date.now() };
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
        <button type="button" className="og-btn og-add-cat" onClick={() => setMoney((m) => ({ ...m, accounts: [...m.accounts, { id: uid('a'), name: 'Novo banco', emoji: '🏦', color: COLORS[m.accounts.length % COLORS.length], initial: 0, pixSplit: true }] }))}>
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
  // você dita o DISPONÍVEL agora (o que o app do banco mostra); o consumido é a conta
  // limite − disponível. Depois, cada compra e cada pagamento de fatura refaz a conta sozinho.
  const [f, setF] = useState(() => ({ last4: '', limit: 0, closeDay: 3, dueDay: 10, ...card, limitTxt: centsToInput(card.limit || 0), availTxt: card.limit ? centsToInput(Math.max(0, (card.limit || 0) - cardUsed(money, card))) || '0,00' : '' }));
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const limNow = parseMoney(f.limitTxt) || 0;
  const availNow = parseMoney(f.availTxt);
  const usedNow = limNow > 0 ? Math.max(0, limNow - (availNow == null ? limNow : Math.min(availNow, limNow))) : 0;
  const acc = money.accounts.find((a) => a.id === f.accountId);
  const ok = (f.name || '').trim() && f.accountId;
  const day = (v) => Math.min(31, Math.max(1, Number(v) || 1));
  const save = () => {
    if (!ok) return;
    const { limitTxt, availTxt: _avail, usedTxt: _used, ...rest } = f;
    // consumido = limite − disponível: guarda a diferença para o que as compras lançadas somam
    const usedAdj = f.type === 'credit' ? usedNow - cardUsedRaw(money, card) : 0;
    onSave({ ...rest, usedAdj, name: f.name.trim(), limit: parseMoney(limitTxt) || 0, closeDay: day(f.closeDay), dueDay: day(f.dueDay), last4: String(f.last4 || '').replace(/\D/g, '').slice(0, 4) });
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
              <span className="og-lbl">Fecha dia</span>
              <input type="number" min={1} max={31} value={f.closeDay} onChange={(e) => set({ closeDay: e.target.value })} />
            </label>
            <label>
              <span className="og-lbl">Vence dia</span>
              <input type="number" min={1} max={31} value={f.dueDay} onChange={(e) => set({ dueDay: e.target.value })} />
            </label>
          </div>
          <div className="og-row og-time">
            <label>
              <span className="og-lbl">Limite total (R$)</span>
              <input inputMode="decimal" value={f.limitTxt} onChange={(e) => set({ limitTxt: e.target.value })} placeholder="0,00" />
            </label>
            <label>
              <span className="og-lbl">Disponível agora (R$)</span>
              <input inputMode="decimal" value={f.availTxt} onChange={(e) => set({ availTxt: e.target.value })} placeholder={limNow ? centsToInput(limNow) : '0,00'} title="O limite disponível que aparece agora no app do banco — o consumido é calculado sozinho" />
            </label>
          </div>
          {limNow > 0 ? (
            <div className="og-card-limit">
              <span className="og-bar">
                <i className="done" style={{ width: `${Math.min(100, (usedNow / limNow) * 100)}%` }} />
              </span>
              <small>
                Consumido (calculado) <b>{fmtBRL(usedNow)}</b> de {fmtBRL(limNow)} · disponível {fmtBRL(limNow - usedNow)}. Ao pagar a fatura, o consumido diminui sozinho.
              </small>
            </div>
          ) : (
            <small className="og-muted">Coloque o limite total para o app calcular o consumido.</small>
          )}
          {!isNew &&
            (() => {
              const used = usedNow;
              const lim = limNow;
              const today = todayKey();
              const cardNow = { ...card, closeDay: day(f.closeDay), dueDay: day(f.dueDay) };
              const open = cardInvoices(money, cardNow, today).filter((x) => x.left > 0);
              const last = open[0];
              const curInv = invoiceOf(cardNow, today);
              const mName = (inv) => parseDateKey(`${inv}-01`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).replace(/^./, (c) => c.toUpperCase());
              const dm = (dk) => parseDateKey(dk).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
              return (
                <div className="og-card-payoff">
                  <span>
                    <small>Falta para voltar ao limite total</small>
                    <b className={used > 0 ? 'neg' : 'pos'}>{used > 0 ? fmtBRL(used) : 'Nada 🎉'}</b>
                    <em>{lim > 0 ? (used > 0 ? `pagando isso, o limite volta a ${fmtBRL(lim)}` : `limite todo livre (${fmtBRL(lim)})`) : 'defina o limite total acima'}</em>
                  </span>
                  <span>
                    <small>Fatura atual ({mName(curInv)})</small>
                    <b>fecha {dm(invoiceClose(cardNow, curInv))}</b>
                    <em>vence {dm(invoiceDue(cardNow, curInv))}</em>
                  </span>
                  <span>
                    <small>Termina de pagar em</small>
                    <b>{last ? mName(last.inv) : '—'}</b>
                    <em>{last ? `última fatura: ${fmtBRL(last.left)} · vence ${dm(last.due)}${open.length > 1 ? ` · ${open.length} faturas em aberto` : ''}` : 'nenhuma fatura em aberto'}</em>
                  </span>
                </div>
              );
            })()}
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

function CardsView({ money, setMoney, ym: baseYm, today, setPop, flash, onCalendar }) {
  // mês que está sendo visto (setas próprias desta aba)
  const [off, setOff] = useState(0);
  const ymAt = (n) => {
    const [y, m] = baseYm.split('-').map(Number);
    const d = new Date(y, m - 1 + n, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };
  const ym = ymAt(off);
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

      <h4 className="og-msec">Seus cartões · {IS_TOUCH ? 'segure' : 'botão direito'} para editar ou excluir</h4>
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
                      <button type="button" className="og-bigcard-lim" onClick={(e) => setPop({ kind: 'card', anchor: a(e), card, isNew: false })} title="Clique para ditar o limite total e o consumido">
                        Limite {fmtBRL(card.limit)} · consumido {fmtBRL(used)} · <b>livre {fmtBRL(Math.max(0, card.limit - used))}</b> ✎
                      </button>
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

      <div className="og-inv-monthnav">
        <button type="button" onClick={() => setOff((o) => o - 1)} aria-label="Mês anterior">
          ‹
        </button>
        <b>Faturas de {monthName} {ym.slice(0, 4)}</b>
        <button type="button" onClick={() => setOff((o) => o + 1)} aria-label="Próximo mês">
          ›
        </button>
        {off !== 0 && (
          <button type="button" className="og-link" onClick={() => setOff(0)}>
            voltar para o mês atual
          </button>
        )}
      </div>
      {credit.length > 0 && (
        <div className="og-inv-timeline">
          <div className="og-inv-tl-row head">
            <span>Cartão</span>
            {[-1, 0, 1, 2, 3, 4].map((n) => {
              const k = ymAt(off + n);
              return (
                <button key={k} type="button" className={n === 0 ? 'on' : ''} onClick={() => setOff(off + n)}>
                  {cap(parseDateKey(`${k}-01`).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''))}/{k.slice(2, 4)}
                </button>
              );
            })}
          </div>
          {credit.map((c) => (
            <div key={c.id} className="og-inv-tl-row" style={{ '--k': c.color || '#7950f2' }}>
              <span className="og-inv-tl-name">💳 {c.name}</span>
              {[-1, 0, 1, 2, 3, 4].map((n) => {
                const k = ymAt(off + n);
                const x = invoicesDueIn(money, k).find((v) => v.card.id === c.id);
                const st = !x ? '' : x.left === 0 ? 'paga' : x.due < today ? 'atrasada' : x.close >= today ? 'aberta' : 'fechada';
                return (
                  <button key={k} type="button" className={`og-inv-tl-cell ${st} ${n === 0 ? 'now' : ''}`} onClick={(e) => x && setPop({ kind: 'invoice', anchor: a(e), cardId: c.id, inv: x.inv })} disabled={!x} title={x ? `Vence ${parseDateKey(x.due).toLocaleDateString('pt-BR')} · ${st}` : 'Sem fatura'}>
                    {x ? fmtBRL(x.total) : '—'}
                  </button>
                );
              })}
            </div>
          ))}
          <div className="og-inv-tl-row total">
            <span>Total</span>
            {[-1, 0, 1, 2, 3, 4].map((n) => {
              const k = ymAt(off + n);
              return <b key={k}>{fmtBRL(invoicesDueIn(money, k).reduce((t, x) => t + x.total, 0))}</b>;
            })}
          </div>
        </div>
      )}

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

      {onCalendar && (
        <button type="button" className="og-btn og-add-cat" onClick={onCalendar}>
          📆 Ver o calendário grande das faturas e dívidas
        </button>
      )}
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


// ---------- 🐷 cofrinho de um banco ----------
// Cofrinhos podem ter cofrinhos dentro (ex.: Viagem → Passagem, Hotel).
// Clique no cofrinho: abre o detalhe (dinheiro, meta, quanto falta e toda a
// movimentação: guardou, tirou, rendeu). Clique no emoji para trocar.
function PiggyPanel({ money, setMoney, accId, flash }) {
  const acc = money.accounts.find((x) => x.id === accId);
  const [act, setAct] = useState(null); // { id, mode: 'in' | 'out' | 'rend' }
  const [amt, setAmt] = useState('');
  const [edit, setEdit] = useState(null); // cofrinho novo ou editando
  const [open, setOpen] = useState(null); // cofrinho com o detalhe aberto
  const [filter, setFilter] = useState('all');
  const [valEdit, setValEdit] = useState(null); // { id, txt } editando o dinheiro atual
  if (!acc) return null;
  const piggies = acc.piggies || [];
  const kidsOf = (id) => piggies.filter((p) => p.parentId === id);
  const own = (id) => piggyBalance(money, accId, id);
  const total = (id) => own(id) + kidsOf(id).reduce((s, k) => s + total(k.id), 0);
  const saved = piggyBalance(money, accId);
  const avail = availableOf(money, accId, todayKey());
  const today = todayKey();
  const setPiggies = (fn) => setMoney((m) => ({ ...m, accounts: m.accounts.map((x) => (x.id === accId ? { ...x, piggies: fn(x.piggies || []) } : x)) }));
  // 📜 registro de alterações (nome, meta, emoji…) que aparece no histórico
  const logEntry = (text) => ({ at: Date.now(), date: todayKey(), text });
  const withLog = (pg, ...texts) => ({ ...pg, log: [...(pg.log || []), ...texts.map(logEntry)].slice(-200) });
  // ✎ dita o dinheiro atual do cofrinho: lança a diferença como ajuste
  const saveValue = () => {
    if (!valEdit) return;
    const pg = piggies.find((x) => x.id === valEdit.id);
    const pv = own(valEdit.id);
    const nv = Math.max(0, parseMoney(valEdit.txt) || 0);
    const diff = nv - pv;
    setValEdit(null);
    if (!pg || !diff) return;
    // ditar o valor do cofrinho não mexe no Pix: o banco ganha (ou perde) a mesma diferença como ajuste
    setMoney((m) => ({
      ...m,
      txs: [
        ...m.txs,
        { id: uid('t'), type: diff > 0 ? 'in' : 'out', amount: Math.abs(diff), note: `Ajuste do cofrinho: ${pg.name}`, catId: null, accountId: accId, date: today, at: Date.now(), adj: true },
        { id: uid('t'), type: 'piggy', dir: diff > 0 ? 'in' : 'out', amount: Math.abs(diff), note: pg.name, accountId: accId, piggyId: pg.id, date: today, at: Date.now(), adj: true, from: pv, to: nv }
      ]
    }));
    flash(`“${pg.name}” agora tem ${fmtBRL(nv)}.`);
  };
  const cents = parseMoney(amt) || 0;
  const doAct = () => {
    if (!act || cents <= 0) return;
    const pg = piggies.find((x) => x.id === act.id);
    const pv = own(act.id);
    if (act.mode === 'out' && cents > pv) return flash(`No cofrinho “${pg.name}” só tem ${fmtBRL(pv)}.`);
    if (act.mode === 'in' && cents > avail) return flash(`No Pix do ${acc.name} tem ${fmtBRL(avail)}.`);
    const base = { at: Date.now(), date: today, accountId: accId, piggyId: act.id };
    setMoney((m) => {
      const add = [];
      if (act.mode === 'rend') add.push({ ...base, id: uid('t'), type: 'in', amount: cents, catId: 'm_rend', note: `Rendeu: ${pg.name}`, piggyRend: true });
      add.push({ ...base, id: uid('t'), type: 'piggy', dir: act.mode === 'out' ? 'out' : 'in', amount: cents, note: pg.name, ...(act.mode === 'rend' ? { rend: true } : {}) });
      return { ...m, txs: [...m.txs, ...add] };
    });
    flash(act.mode === 'out' ? `Tirado ${fmtBRL(cents)} de “${pg.name}”.` : act.mode === 'rend' ? `“${pg.name}” rendeu ${fmtBRL(cents)}.` : `Guardado ${fmtBRL(cents)} em “${pg.name}”.`);
    setAct(null);
    setAmt('');
  };
  const savePiggy = () => {
    const name = (edit.name || '').trim();
    if (!name) return;
    let item = { ...edit, name, target: parseMoney(edit.targetTxt) || 0 };
    delete item.targetTxt;
    const prev = piggies.find((x) => x.id === item.id);
    if (!prev) item = withLog(item, item.parentId ? `Criado dentro de “${(piggies.find((x) => x.id === item.parentId) || {}).name || ''}”` : 'Cofrinho criado');
    else {
      const ch = [];
      if (prev.name !== item.name) ch.push(`Renomeou: “${prev.name}” → “${item.name}”`);
      if ((prev.target || 0) !== item.target) ch.push(item.target ? `Meta: ${prev.target ? fmtBRL(prev.target) : 'sem meta'} → ${fmtBRL(item.target)}` : 'Tirou a meta');
      if ((prev.emoji || '🐷') !== (item.emoji || '🐷')) ch.push(`Trocou o emoji: ${prev.emoji || '🐷'} → ${item.emoji || '🐷'}`);
      if ((prev.color || '') !== (item.color || '')) ch.push('Trocou a cor');
      if (ch.length) item = withLog(item, ...ch);
    }
    setPiggies((l) => (l.some((x) => x.id === item.id) ? l.map((x) => (x.id === item.id ? item : x)) : [...l, item]));
    if (item.parentId) setOpen(item.parentId);
    setEdit(null);
  };
  const removePiggy = async (pg) => {
    const pv = own(pg.id);
    const kids = kidsOf(pg.id).length;
    if (!(await ask({ title: `Excluir o cofrinho “${pg.name}”?`, message: `${pv ? `Os ${fmtBRL(pv)} guardados nele voltam para o Pix do ${acc.name}.` : 'Ele está vazio.'}${kids ? ` Os ${kids} cofrinhos de dentro ficam soltos.` : ''}`, yes: 'Excluir', danger: true }))) return;
    setMoney((m) => ({
      ...m,
      txs: m.txs.filter((t) => !(t.type === 'piggy' && t.piggyId === pg.id)),
      accounts: m.accounts.map((x) => (x.id === accId ? { ...x, piggies: (x.piggies || []).filter((y) => y.id !== pg.id).map((y) => (y.parentId === pg.id ? { ...y, parentId: pg.parentId || null } : y)) } : x))
    }));
    if (open === pg.id) setOpen(null);
  };
  const newPiggy = (parentId = null) => {
    const parent = parentId ? piggies.find((x) => x.id === parentId) : null;
    setEdit({ id: uid('pig'), name: '', emoji: parent ? parent.emoji || '🐷' : '🐷', color: parent ? parent.color || '#e64980' : '#e64980', targetTxt: '', parentId });
  };
  const movesOf = (id) => money.txs.filter((t) => t.type === 'piggy' && t.accountId === accId && t.piggyId === id).sort((x, y) => y.date.localeCompare(x.date) || (y.at || 0) - (x.at || 0));
  const kindOf = (t) => (t.log ? 'log' : t.adj ? 'adj' : t.dir === 'out' ? 'out' : t.rend ? 'rend' : 'in');
  const KIND = { in: ['＋', 'Guardou'], out: ['−', 'Tirou'], rend: ['📈', 'Rendeu'], adj: ['✎', 'Ajustou o valor'], log: ['📝', 'Alteração'] };
  const FILTERS = { all: () => true, in: (t) => !t.log && t.dir !== 'out', out: (t) => !t.log && t.dir === 'out', edit: (t) => t.log || t.adj };

  const actBar = (pg, pv) =>
    act && act.id === pg.id ? (
      <div className="og-piggy-act">
        <span>{act.mode === 'out' ? '− Tirar' : act.mode === 'rend' ? '📈 Rendeu' : '＋ Guardar'}</span>
        <input inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="0,00" autoFocus onKeyDown={(e) => e.key === 'Enter' && doAct()} />
        <button type="button" className="og-btn primary" onClick={doAct} disabled={cents <= 0}>
          OK
        </button>
        <button type="button" className="og-btn" onClick={() => (setAct(null), setAmt(''))}>
          ✕
        </button>
      </div>
    ) : (
      <div className="og-piggy-btns">
        <button type="button" onClick={() => setAct({ id: pg.id, mode: 'in' })}>
          ＋ Guardar
        </button>
        <button type="button" onClick={() => setAct({ id: pg.id, mode: 'out' })} disabled={pv <= 0}>
          − Tirar
        </button>
        <button type="button" className={open === pg.id ? 'on' : ''} onClick={() => setOpen(open === pg.id ? null : pg.id)} title="Tudo o que entrou, saiu ou mudou neste cofrinho">
          📜 Histórico
        </button>
      </div>
    );

  const row = (pg, depth = 0) => {
    const pv = own(pg.id);
    const tv = total(pg.id);
    const kids = kidsOf(pg.id);
    const pct = pg.target ? Math.min(100, Math.round((tv / pg.target) * 100)) : null;
    const isOpen = open === pg.id;
    const moves = movesOf(pg.id);
    const sum = (k) => moves.filter((t) => kindOf(t) === k).reduce((s, t) => s + t.amount, 0);
    const adjSum = moves.filter((t) => t.adj).reduce((s, t) => s + (t.dir === 'out' ? -t.amount : t.amount), 0);
    const events = [...moves, ...(pg.log || []).map((l, i) => ({ ...l, id: `log${i}`, log: true }))].sort((x, y) => (y.at || 0) - (x.at || 0) || y.date.localeCompare(x.date));
    const shown = events.filter(FILTERS[filter] || FILTERS.all);
    return (
      <div key={pg.id} className={`og-piggy-row ${depth ? 'sub' : ''} ${isOpen ? 'open' : ''}`} style={{ '--pc': pg.color || '#e64980' }}>
        {!depth && (
          <div className="og-piggy-hero" title={pg.target ? `${pct}% da meta` : 'Sem meta: defina uma no ✎ para ver o porquinho enchendo'}>
            <PiggyArt pct={pg.target ? tv / pg.target : tv > 0 ? 0.12 : 0} color={pg.color || '#e64980'} size={92} label={pg.target > 0} />
            <span>
              <b>{fmtBRL(tv)}</b>
              <small>{pg.target ? `meta ${fmtBRL(pg.target)} · faltam ${fmtBRL(Math.max(0, pg.target - tv))}` : 'sem meta'}</small>
            </span>
          </div>
        )}
        <div className="og-piggy-top">
          <EmojiTableButton className="og-piggy-emo" label={<span>{pg.emoji || '🐷'}</span>} onPick={(v) => v !== pg.emoji && setPiggies((l) => l.map((x) => (x.id === pg.id ? { ...withLog(x, `Trocou o emoji: ${pg.emoji || '🐷'} → ${v}`), emoji: v } : x)))} />
          <button type="button" className="og-piggy-name" onClick={() => setOpen(isOpen ? null : pg.id)} title={isOpen ? 'Fechar detalhes' : 'Ver dinheiro, meta e movimentação'}>
            <b>
              {pg.name} <i>{isOpen ? '▴' : '▾'}</i>
            </b>
            <small>
              {fmtBRL(tv)}
              {kids.length ? ` (${kids.length} dentro)` : ''}
              {pg.target ? ` de ${fmtBRL(pg.target)} · ${pct}%${tv >= pg.target ? ' 🎉' : ''}` : ''}
            </small>
          </button>
          {!depth && (
            <button type="button" className="og-x" onClick={() => newPiggy(pg.id)} title="Criar um cofrinho dentro deste">
              ＋
            </button>
          )}
          <button type="button" className="og-x" onClick={() => setEdit({ ...pg, targetTxt: centsToInput(pg.target || 0) })} title="Editar nome, meta e cor">
            ✎
          </button>
          <button type="button" className="og-x" onClick={() => removePiggy(pg)} title="Excluir">
            ✕
          </button>
        </div>
        {pg.target > 0 && (
          <span className="og-bar">
            <i className="done" style={{ width: `${pct}%`, background: 'var(--pc)' }} />
          </span>
        )}
        {actBar(pg, pv)}
        {isOpen && (
          <div className="og-piggy-detail">
            <div className="og-piggy-dnums">
              <span className="og-piggy-cur">
                <small>Dinheiro atual</small>
                {valEdit && valEdit.id === pg.id ? (
                  <span className="og-piggy-valedit">
                    <input inputMode="decimal" value={valEdit.txt} autoFocus onChange={(e) => setValEdit({ id: pg.id, txt: e.target.value })} onKeyDown={(e) => (e.key === 'Enter' ? saveValue() : e.key === 'Escape' && setValEdit(null))} />
                    <button type="button" className="og-btn primary" onClick={saveValue}>
                      OK
                    </button>
                  </span>
                ) : (
                  <button type="button" className="og-piggy-valbtn" onClick={() => setValEdit({ id: pg.id, txt: centsToInput(pv) })} title={kids.length ? 'Editar o dinheiro guardado só neste cofrinho (sem os de dentro)' : 'Editar o dinheiro atual'}>
                    {fmtBRL(tv)} <i>✎</i>
                  </button>
                )}
                {kids.length > 0 && <em>só nele: {fmtBRL(pv)}</em>}
              </span>
              <span>
                <small>Meta</small>
                <b>{pg.target ? fmtBRL(pg.target) : '—'}</b>
                <em>{pg.target ? (tv >= pg.target ? 'meta batida 🎉' : `falta ${fmtBRL(pg.target - tv)}`) : 'sem meta (✎ para pôr)'}</em>
              </span>
              <span>
                <small>Guardou</small>
                <b className="pos">{fmtBRL(sum('in'))}</b>
              </span>
              <span>
                <small>Tirou</small>
                <b className="neg">{fmtBRL(sum('out'))}</b>
              </span>
              {sum('rend') > 0 && (
                <span>
                  <small>Rendeu</small>
                  <b className="pos">{fmtBRL(sum('rend'))}</b>
                </span>
              )}
              {adjSum !== 0 && (
                <span>
                  <small>Ajustes</small>
                  <b className={adjSum < 0 ? 'neg' : 'pos'}>
                    {adjSum < 0 ? '−' : '+'} {fmtBRL(Math.abs(adjSum))}
                  </b>
                </span>
              )}
            </div>
            <div className="og-piggy-histhead">
              <b>📜 Histórico</b>
              <button type="button" className="og-link" onClick={() => setAct({ id: pg.id, mode: 'rend' })} title="Rendimento: entra como renda no banco e fica guardado aqui">
                📈 registrar rendimento
              </button>
            </div>
            <div className="og-piggy-filter">
              {[
                ['all', 'Tudo'],
                ['in', 'Entrou'],
                ['out', 'Saiu'],
                ['edit', 'Alterações']
              ].map(([k, n]) => (
                <button key={k} type="button" className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>
                  {n}
                </button>
              ))}
            </div>
            {!shown.length && <p className="og-muted">Nada{filter === 'all' ? ' por aqui ainda' : ' desse tipo'}.</p>}
            <ul className="og-piggy-hist">
              {shown.map((t) => {
                const k = kindOf(t);
                const when = parseDateKey(t.date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
                if (k === 'log')
                  return (
                    <li key={t.id} className="log">
                      <span>{when}</span>
                      <span>
                        {KIND.log[0]} {t.text}
                      </span>
                    </li>
                  );
                const neg = t.dir === 'out';
                return (
                  <li key={t.id} className={k}>
                    <span>{when}</span>
                    <span>
                      {KIND[k][0]} {KIND[k][1]}
                      {k === 'adj' && t.to != null && <small> ({fmtBRL(t.from)} → {fmtBRL(t.to)})</small>}
                    </span>
                    <b className={neg ? 'neg' : 'pos'}>
                      {neg ? '−' : '+'} {fmtBRL(t.amount)}
                    </b>
                    <button type="button" className="og-x" title="Desfazer este movimento" onClick={() => setMoney((m) => ({ ...m, txs: m.txs.filter((x) => x.id !== t.id && !(k === 'rend' && x.piggyRend && x.piggyId === t.piggyId && x.at === t.at)) }))}>
                      ✕
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {kids.length > 0 && <div className="og-piggy-kids">{kids.map((k) => row(k, depth + 1))}</div>}
      </div>
    );
  };

  const top = piggies.filter((p) => !p.parentId || !piggies.some((x) => x.id === p.parentId));
  return (
    <div className="og-form og-piggy">
      <div className="og-piggy-sum">
        <span>
          <small>Guardado</small>
          <b>{fmtBRL(saved)}</b>
        </span>
        <span>
          <small>Pix / conta</small>
          <b className={avail < 0 ? 'neg' : ''}>{fmtBRL(avail)}</b>
        </span>
        <span>
          <small>Total no banco</small>
          <b>{fmtBRL(saved + avail)}</b>
        </span>
      </div>
      {!piggies.length && !edit && <p className="og-muted">Crie cofrinhos para separar o dinheiro guardado (reserva, viagem, presente…). Dá para ter cofrinhos dentro de cofrinhos. O cofrinho fica separado do Pix: ✎ no valor dele não muda o Pix; “Guardar” e “Tirar” passam dinheiro entre os dois.</p>}
      {top.map((pg) => row(pg))}
      {edit ? (
        <div className="og-piggy-edit">
          {edit.parentId && <small className="og-muted">Dentro de “{(piggies.find((x) => x.id === edit.parentId) || {}).name}”</small>}
          <div className="og-row">
            <EmojiTableButton className="og-emoji-btn" label={<span className="og-emoji-now">{edit.emoji || '🐷'}</span>} onPick={(v) => setEdit((x) => ({ ...x, emoji: v }))} />
            <input className="og-title-in" value={edit.name} onChange={(e) => setEdit((x) => ({ ...x, name: e.target.value }))} placeholder={edit.parentId ? 'Ex.: Passagem, Hotel' : 'Ex.: Reserva, Viagem, Presente'} maxLength={30} autoFocus onKeyDown={(e) => e.key === 'Enter' && savePiggy()} />
          </div>
          <div className="og-row og-time">
            <label>
              <span className="og-lbl">Meta (opcional)</span>
              <input inputMode="decimal" value={edit.targetTxt} onChange={(e) => setEdit((x) => ({ ...x, targetTxt: e.target.value }))} placeholder="0,00" />
            </label>
          </div>
          <div className="og-colors">
            {['#e64980', '#f59f00', '#12b886', '#228be6', '#7950f2', '#fa5252', '#15aabf', '#82c91e'].map((c) => (
              <button key={c} type="button" className={edit.color === c ? 'on' : ''} style={{ background: c }} onClick={() => setEdit((x) => ({ ...x, color: c }))} aria-label={c} />
            ))}
          </div>
          <div className="og-actions">
            <span className="og-gap" />
            <button type="button" onClick={() => setEdit(null)}>
              Cancelar
            </button>
            <button type="button" className="primary" onClick={savePiggy} disabled={!(edit.name || '').trim()}>
              Salvar
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="og-btn og-add-cat" onClick={() => newPiggy(null)}>
          ＋ Novo cofrinho
        </button>
      )}
    </div>
  );
}

// =========================================================
// 🏦 ABA BANCOS — uma página para cada banco
// Saldo atual editável (Pix/conta), disponível, 🐷 cofrinho completo,
// movimento do mês, gráfico do saldo (30 dias), cartões e faturas,
// contas fixas e últimos lançamentos do banco.
// =========================================================
function BanksView({ money, setMoney, ym, today, setPop, flash }) {
  const [sel, setSel] = useState(() => (money.accounts[0] || {}).id);
  const acc = money.accounts.find((x) => x.id === sel) || money.accounts[0];
  const a = (e) => ({ x: e.clientX, y: e.clientY });
  // arrastar para mudar a ordem: bancos/carteiras na lista e cartões dentro do banco
  const move = (list, fromId, toId) => {
    const l = [...list];
    const i = l.findIndex((x) => x.id === fromId);
    const j = l.findIndex((x) => x.id === toId);
    if (i < 0 || j < 0) return list;
    const [it] = l.splice(i, 1);
    l.splice(j, 0, it);
    return l;
  };
  const bankDrag = useDragReorder((f, t) => setMoney((m) => ({ ...m, accounts: move(m.accounts, f, t) })));
  const cardDrag = useDragReorder((f, t) => setMoney((m) => ({ ...m, cards: move(m.cards, f, t) })));
  // o banco usa a cor do cartão dele (o primeiro); sem cartão, a cor do banco
  const colorOfBank = (x) => (money.cards.find((c) => c.accountId === x.id) || {}).color || x.color;
  if (!acc) return null;
  const bal = balanceOf(money, acc.id, today);
  const saved = piggyBalance(money, acc.id);
  const mine = money.txs.filter((t) => t.accountId === acc.id || t.toAccountId === acc.id);
  const monthIn = mine.filter((t) => inMonth(t.date, ym) && !t.adj && ((t.type === 'in' && t.accountId === acc.id) || (t.type === 'move' && t.toAccountId === acc.id))).reduce((s, t) => s + t.amount, 0);
  const monthOut = mine
    .filter((t) => inMonth(t.date, ym) && !t.adj && t.accountId === acc.id && ((t.type === 'out' && !isCreditTx(money, t)) || t.type === 'cardpay' || t.type === 'move'))
    .reduce((s, t) => s + t.amount, 0);
  const cards = money.cards.filter((c) => c.accountId === acc.id);
  const cardDebt = cards.filter((c) => c.type === 'credit').reduce((s, c) => s + cardUsed(money, c), 0);
  const bills = money.bills.filter((b) => b.accountId === acc.id && billActive(b, ym));
  // saldo dos últimos 30 dias
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (29 - i));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const series = days.map((dk) => pixUntil(money, acc.id, dk));
  const max = Math.max(...series, 0);
  const min = Math.min(...series, 0);
  const span = max - min || 1;
  const pts = series.map((v, i) => `${(i / 29) * 100},${100 - ((v - min) / span) * 100}`).join(' ');
  const recent = [...mine].sort((x, y) => y.date.localeCompare(x.date) || (y.at || 0) - (x.at || 0)).slice(0, 12);
  const rename = (name) => setMoney((m) => ({ ...m, accounts: m.accounts.map((x) => (x.id === acc.id ? { ...x, name } : x)) }));

  return (
    <div className="og-banks-view">
      <nav className="og-banks-nav" {...bankDrag.container}>
        <small className="og-banks-hint">⠿ segure e arraste para mudar a ordem</small>
        {money.accounts.map((x) => (
          <div key={x.id} role="button" tabIndex={0} {...bankDrag.item(x.id)} className={`og-banks-item ${x.id === acc.id ? 'on' : ''} ${bankDrag.item(x.id).className}`} style={{ '--c': colorOfBank(x) }} onClick={() => setSel(x.id)} onKeyDown={(e) => e.key === 'Enter' && setSel(x.id)}>
            <BankLogo acc={x} size={30} />
            <span className="og-banks-nav-txt">
              <b>{x.name}</b>
              <small>{fmtBRL(balanceOf(money, x.id, today))}</small>
            </span>
            {piggyBalance(money, x.id) > 0 && <em title="Guardado no cofrinho">🐷</em>}
          </div>
        ))}
        <button
          type="button"
          className="og-banks-nav-new"
          onClick={() => {
            const id = uid('a');
            setMoney((m) => ({ ...m, accounts: [...m.accounts, { id, name: 'Novo banco', emoji: '🏦', color: COLORS[(m.accounts.length + 2) % COLORS.length], initial: 0, pixSplit: true }] }));
            setSel(id);
          }}
        >
          ＋ Novo banco
        </button>
      </nav>

      <div className="og-bank-page" style={{ '--c': colorOfBank(acc) }}>
        <header className="og-bank-page-head">
          <button type="button" className="og-bank-page-logo" onClick={(e) => setPop({ kind: 'banklogo', anchor: a(e), accId: acc.id })} title="Trocar o ícone do banco">
            <BankLogo acc={acc} size={46} />
          </button>
          <input className="og-bank-page-name" value={acc.name} onChange={(e) => rename(e.target.value)} maxLength={30} title="Clique para mudar o nome" />
          <button type="button" className="og-btn" onClick={(e) => setPop({ kind: 'accounts', anchor: a(e), accId: acc.id })}>
            ⚙ Editar banco e cartões
          </button>
        </header>

        <div className="og-bank-page-nums">
          <div className="og-bank-page-big">
            <small>Saldo atual (Pix / conta) · {IS_TOUCH ? 'toque' : 'clique'} para corrigir</small>
            <BalanceEdit value={bal - saved} onSave={(c) => (setMoney((m) => adjustPix(m, acc.id, c, today)), flash('Saldo do Pix corrigido.'))} />
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="og-bank-spark" aria-label="Saldo nos últimos 30 dias">
              <polyline points={pts} fill="none" />
            </svg>
            <small className="og-muted">últimos 30 dias</small>
          </div>
          <div className="og-bank-page-stat">
            <small>Total no banco (Pix + 🐷)</small>
            <b className={bal < 0 ? 'neg' : ''}>{fmtBRL(bal)}</b>
          </div>
          <div className="og-bank-page-stat pig">
            <small>🐷 Guardado</small>
            <b>{fmtBRL(saved)}</b>
          </div>
          <div className="og-bank-page-stat">
            <small>Entrou no mês</small>
            <b className="pos">{fmtBRL(monthIn)}</b>
          </div>
          <div className="og-bank-page-stat">
            <small>Saiu no mês</small>
            <b className="neg">{fmtBRL(monthOut)}</b>
          </div>
          <div className="og-bank-page-stat">
            <small>Dívida nos cartões</small>
            <b className={cardDebt ? 'neg' : ''}>{fmtBRL(cardDebt)}</b>
          </div>
        </div>

        <div className="og-bank-page-grid">
          <section className="og-bank-box og-bank-box-pig">
            <h4>🐷 Cofrinhos</h4>
            <PiggyPanel money={money} setMoney={setMoney} accId={acc.id} flash={flash} />
          </section>

          <div className="og-bank-col">
            <section className="og-bank-box">
              <h4>💳 Cartões deste banco</h4>
              {!cards.length && <p className="og-muted">Nenhum cartão. Adicione em “⚙ Editar banco e cartões”.</p>}
              {cards.length > 1 && <small className="og-banks-hint">⠿ segure e arraste os cartões para mudar a ordem</small>}
              <div className="og-bank-cards-list" {...cardDrag.container}>
              {cards.map((card) => {
                const inv = invoiceOf(card, today);
                const open = card.type === 'credit' ? Math.max(0, invoiceTotal(money, card, inv) - invoicePaid(money, card, inv)) : 0;
                return (
                  <div key={card.id} {...cardDrag.item(card.id)} className={`og-card-drag ${cardDrag.item(card.id).className}`}>
                  <div
                    role="button"
                    tabIndex={0}
                    className={`og-card-mini ${card.type}`}
                    style={{ '--k': card.color || acc.color, '--chip': chipBg(card.chip) }}
                    onClick={(e) => (card.type === 'credit' ? setPop({ kind: 'invoice', anchor: a(e), cardId: card.id, inv }) : setPop({ kind: 'card', anchor: a(e), card, isNew: false }))}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setPop({ kind: 'cardmenu', anchor: a(e), cardId: card.id });
                    }}
                  >
                    <span className="og-card-chip" />
                    <span className="og-card-txt">
                      <b>
                        {card.name} <em>{card.type === 'credit' ? 'crédito' : 'débito'}</em>
                      </b>
                      <small>{card.type === 'credit' ? `Fatura ${fmtBRL(open)} · vence ${parseDateKey(invoiceDue(card, inv)).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}` : 'Sai direto do saldo'}</small>
                    </span>
                  </div>
                  <span className="og-card-grip" aria-hidden="true">⠿</span>
                  </div>
                );
              })}
              </div>
            </section>
            <section className="og-bank-box">
              <h4>🧾 Contas fixas deste banco</h4>
              {!bills.length && <p className="og-muted">Nenhuma conta fixa ligada a este banco.</p>}
              {bills.map((b) => {
                const paid = billPaidTx(money, b, ym);
                return (
                  <div key={b.id} className={`og-bank-line ${paid ? 'done' : ''}`}>
                    <span>
                      {paid ? '✓' : '○'} {b.title} <small>dia {b.day}</small>
                    </span>
                    <b className={b.type === 'in' ? 'pos' : ''}>{fmtBRL(b.amount)}</b>
                  </div>
                );
              })}
            </section>
            <section className="og-bank-box">
              <h4>🕘 Últimos lançamentos</h4>
              {!recent.length && <p className="og-muted">Nada lançado neste banco ainda.</p>}
              {recent.map((t) => {
                const c = money.cats.find((x) => x.id === t.catId);
                const credit = isCreditTx(money, t);
                const sign = t.type === 'piggy' ? (t.dir === 'out' ? '↑' : '↓') : t.type === 'in' || (t.type === 'move' && t.toAccountId === acc.id) ? '+' : credit ? '💳' : '−';
                return (
                  <div key={t.id} className="og-bank-line">
                    <span>
                      <small>{parseDateKey(t.date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</small>{' '}
                      {t.type === 'piggy' ? `🐷 ${t.dir === 'out' ? 'Resgate' : 'Guardado'}` : t.adj ? '✎ Ajuste de saldo' : t.note || (c ? `${c.emoji} ${c.name}` : t.type === 'move' ? 'Transferência' : 'Lançamento')}
                    </span>
                    <b className={sign === '+' ? 'pos' : sign === '−' ? 'neg' : ''}>
                      {sign} {fmtBRL(t.amount)}
                    </b>
                  </div>
                );
              })}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}


// =========================================================
// 📆 CALENDÁRIO DO DINHEIRO — grande e limpo
// Cada dia mostra: 💳 vencimento de fatura (com situação), 🔒 fechamento,
// 🧾 contas fixas, 📕 dívidas / contas a pagar e as compras no crédito.
// Clique num dia para lançar um gasto no cartão (cai na fatura certa)
// ou uma dívida / conta a pagar. Ao lado: resumo do mês e próximos vencimentos.
// =========================================================
function MoneyCalendar({ money, setMoney, ym: baseYm, today, setPop, flash }) {
  const [off, setOff] = useState(0);
  const ymAt = (n) => {
    const [y, m] = baseYm.split('-').map(Number);
    const d = new Date(y, m - 1 + n, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };
  const ym = ymAt(off);
  const [y, m] = ym.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  const shift = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < shift; i += 1) cells.push(null);
  for (let d = 1; d <= last; d += 1) cells.push(`${ym}-${String(d).padStart(2, '0')}`);
  while (cells.length % 7) cells.push(null);
  const credit = money.cards.filter((c) => c.type === 'credit');
  const dues = invoicesDueIn(money, ym);
  const a = (e) => ({ x: e.clientX, y: e.clientY });
  const title = cap(parseDateKey(`${ym}-01`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }));

  // tudo o que vence no mês (para o resumo e a lista ao lado)
  const items = [];
  dues.forEach((x) => items.push({ k: `i${x.card.id}${x.inv}`, date: x.due, kind: 'inv', title: `Fatura ${x.card.name}`, amount: x.total, left: x.left, color: x.card.color || '#7950f2', x }));
  money.bills.filter((b) => billActive(b, ym)).forEach((b) => {
    const paid = billPaidTx(money, b, ym);
    items.push({ k: `b${b.id}`, date: billDue(b, ym), kind: 'bill', title: b.title, amount: b.amount, left: paid ? 0 : b.amount, income: b.type === 'in', b, color: '#fab005' });
  });
  (money.debts || []).filter((d) => inMonth(d.due, ym)).forEach((d) => items.push({ k: `d${d.id}`, date: d.due, kind: 'debt', title: d.title, amount: d.amount, left: d.paidTxId ? 0 : d.amount, d, color: '#f06464' }));
  items.sort((p, q) => p.date.localeCompare(q.date));
  const out = items.filter((i) => !i.income);
  const totalOut = out.reduce((s, i) => s + i.amount, 0);
  const leftOut = out.reduce((s, i) => s + i.left, 0);
  const sum = (k) => out.filter((i) => i.kind === k).reduce((s, i) => s + i.amount, 0);

  const payDebt = (d) =>
    setMoney((mm) => {
      if (d.paidTxId) return { ...mm, txs: mm.txs.filter((t) => t.id !== d.paidTxId), debts: mm.debts.map((x) => (x.id === d.id ? { ...x, paidTxId: null } : x)) };
      const tx = { id: uid('t'), type: 'out', amount: d.amount, note: d.title, catId: d.catId || 'm_contas', accountId: d.accountId || (mm.accounts[0] || {}).id, date: d.due < today ? d.due : today, at: Date.now(), debtId: d.id };
      return { ...mm, txs: [...mm.txs, tx], debts: mm.debts.map((x) => (x.id === d.id ? { ...x, paidTxId: tx.id } : x)) };
    });
  const toggleBill = (b) => {
    const paid = billPaidTx(money, b, ym);
    if (paid) return setMoney((mm) => ({ ...mm, txs: mm.txs.filter((t) => t.id !== paid.id) }));
    const due = billDue(b, ym);
    setMoney((mm) => ({ ...mm, txs: [...mm.txs, { id: uid('t'), type: b.type || 'out', amount: b.amount, note: b.title, catId: b.catId, accountId: b.accountId || (mm.accounts[0] || {}).id, date: due > today && ym === today.slice(0, 7) ? today : due, billId: b.id, billYm: ym, at: Date.now() }] }));
  };
  const toggleInv = (x) => {
    if (x.left === 0) return setMoney((mm) => ({ ...mm, txs: mm.txs.filter((t) => !(t.type === 'cardpay' && t.cardId === x.card.id && t.invoice === x.inv)) }));
    payInvoice(setMoney, money, x.card, x.inv, x.left, today);
    flash(`Fatura do ${x.card.name} paga (${fmtBRL(x.left)}).`);
  };
  const toggleItem = (i) => (i.kind === 'inv' ? toggleInv(i.x) : i.kind === 'bill' ? toggleBill(i.b) : payDebt(i.d));
  const openItem = (i, e) => (i.kind === 'inv' ? setPop({ kind: 'invoice', anchor: a(e), cardId: i.x.card.id, inv: i.x.inv }) : i.kind === 'bill' ? setPop({ kind: 'bill', anchor: a(e), bill: i.b, isNew: false }) : setPop({ kind: 'debt', anchor: a(e), debt: i.d, isNew: false }));

  return (
    <div className="og-mcal-wrap">
      <div className="og-mcal-main">
        <div className="og-inv-monthnav">
          <button type="button" onClick={() => setOff((o) => o - 1)} aria-label="Mês anterior">
            ‹
          </button>
          <b>{title}</b>
          <button type="button" onClick={() => setOff((o) => o + 1)} aria-label="Próximo mês">
            ›
          </button>
          {off !== 0 && (
            <button type="button" className="og-link" onClick={() => setOff(0)}>
              voltar para hoje
            </button>
          )}
          <span className="og-gap" />
          <small className="og-muted">{IS_TOUCH ? 'Toque' : 'Clique'} num dia para lançar</small>
        </div>
        <div className="og-mcal-head">
          {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div className="og-mcal-grid">
          {cells.map((dk, i) => {
            if (!dk) return <div key={i} className="og-mcal-cell empty" />;
            const dayItems = items.filter((x) => x.date === dk);
            const closes = credit.filter((c) => invoiceClose(c, ym) === dk);
            const buys = money.txs.filter((t) => t.date === dk && isCreditTx(money, t)).reduce((s, t) => s + t.amount, 0);
            const wk = (i % 7) >= 5;
            return (
              <div key={dk} role="button" tabIndex={0} className={`og-mcal-cell ${dk === today ? 'today' : ''} ${dk < today ? 'past' : ''} ${wk ? 'wkend' : ''}`} onClick={(e) => setPop({ kind: 'calday', anchor: a(e), dk })}>
                <div className="og-mcal-day">
                  <b>{Number(dk.slice(8))}</b>
                  {buys > 0 && <small title="Compras no crédito neste dia">💳 {fmtBRL(buys)}</small>}
                </div>
                {dayItems.map((x) => {
                  const done = x.left === 0;
                  const late = !done && x.date < today;
                  return (
                    <button
                      key={x.k}
                      type="button"
                      className={`og-mcal-item ${x.kind} ${done ? 'done' : ''} ${late ? 'late' : ''} ${x.income ? 'income' : ''}`}
                      style={{ '--k': x.color }}
                      onClick={(e) => {
                        e.stopPropagation();
                        openItem(x, e);
                      }}
                      title={`${x.title} · ${fmtBRL(x.amount)}${done ? ' · pago' : late ? ' · atrasado' : ''}`}
                    >
                      <span className="og-mcal-ico">{x.kind === 'inv' ? '💳' : x.kind === 'bill' ? '🧾' : '📕'}</span>
                      <span className="og-mcal-txt">{x.title}</span>
                      <b>{fmtBRL(x.amount)}</b>
                    </button>
                  );
                })}
                {closes.map((c) => (
                  <span key={c.id} className="og-mcal-close" style={{ '--k': c.color || '#7950f2' }}>
                    🔒 fecha {c.name}
                  </span>
                ))}
              </div>
            );
          })}
        </div>
        <div className="og-ch-legend">
          <span>💳 fatura</span>
          <span>🧾 conta fixa</span>
          <span>📕 dívida / conta a pagar</span>
          <span>🔒 fechamento</span>
        </div>
      </div>

      <aside className="og-side og-mcal-side">
        <section>
          <h3>
            Resumo de {cap(parseDateKey(`${ym}-01`).toLocaleDateString('pt-BR', { month: 'long' }))}
          </h3>
          <div className="og-mcal-sum">
            <span>
              <small>Comprometido</small>
              <b>{fmtBRL(totalOut)}</b>
            </span>
            <span>
              <small>Falta pagar</small>
              <b className={leftOut ? 'neg' : 'pos'}>{fmtBRL(leftOut)}</b>
            </span>
          </div>
          <div className="og-bars">
            {[
              ['💳 Faturas', sum('inv'), '#7950f2'],
              ['🧾 Contas fixas', sum('bill'), '#fab005'],
              ['📕 Dívidas', sum('debt'), '#f06464']
            ].map(([n, v, c]) => (
              <div key={n} className="og-bar-row" style={{ '--c': c }}>
                <span className="og-bar-name">{n}</span>
                <small>{fmtBRL(v)}</small>
                <span className="og-bar">
                  <i className="done" style={{ width: `${totalOut ? (v / totalOut) * 100 : 0}%` }} />
                </span>
              </div>
            ))}
          </div>
        </section>
        <section>
          <h3>Vencimentos do mês</h3>
          {!items.length && <p className="og-muted">Nada vence neste mês.</p>}
          <ul className="og-bills">
            {items.map((x) => {
              const done = x.left === 0;
              const late = !done && x.date < today;
              return (
                <li key={x.k} className={`${done ? 'paid' : ''} ${late ? 'late' : ''}`}>
                  <button type="button" className="og-check" onClick={() => toggleItem(x)} title={done ? 'Desmarcar' : x.income ? 'Marcar como recebido' : 'Marcar como pago'}>
                    {done ? '✓' : ''}
                  </button>
                  <button type="button" className="og-bill-txt" onClick={(e) => openItem(x, e)}>
                    <b>
                      {x.kind === 'inv' ? '💳' : x.kind === 'bill' ? '🧾' : '📕'} {x.title}
                    </b>
                    <small>
                      dia {Number(x.date.slice(8))}
                      {late ? ' · atrasado' : ''}
                      {x.kind === 'debt' && x.d.who ? ` · ${x.d.who}` : ''}
                    </small>
                  </button>
                  <span className={`og-bill-val ${x.income ? 'pos' : ''}`}>{fmtBRL(x.amount)}</span>
                </li>
              );
            })}
          </ul>
        </section>
        <section>
          <h3>Lançar</h3>
          <div className="og-mcal-quick">
            <button type="button" className="og-btn" onClick={(e) => setPop({ kind: 'cardspend', anchor: a(e), dk: ym === today.slice(0, 7) ? today : `${ym}-01` })} disabled={!credit.length} title={credit.length ? '' : 'Crie um cartão de crédito primeiro'}>
              💳 Gasto no cartão
            </button>
            <button type="button" className="og-btn" onClick={(e) => setPop({ kind: 'debt', anchor: a(e), isNew: true, debt: newDebt(money, ym === today.slice(0, 7) ? today : `${ym}-10`) })}>
              📕 Dívida / conta a pagar
            </button>
          </div>
        </section>
      </aside>
    </div>
  );
}

const newDebt = (money, due) => ({ id: uid('debt'), title: '', amount: 0, due, accountId: (money.accounts[0] || {}).id, catId: 'm_contas', who: '', parts: 1 });

// 📕 dívida / conta a pagar avulsa (pode dividir em vários meses)
function DebtEditor({ money, debt, isNew, onSave, onDelete }) {
  const [f, setF] = useState({ ...debt, amountTxt: centsToInput(debt.amount), parts: debt.parts || 1 });
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const cents = parseMoney(f.amountTxt) || 0;
  const ok = (f.title || '').trim() && cents > 0 && f.due;
  const save = () => {
    if (!ok) return;
    const { amountTxt, parts, ...rest } = f;
    const base = { ...rest, title: f.title.trim(), amount: cents };
    if (!isNew || parts <= 1) return onSave([base]);
    // dividida: uma dívida por mês, o valor total dividido
    const amounts = splitAmount(cents, parts);
    onSave(Array.from({ length: parts }, (_, i) => ({ ...base, id: `${base.id}_${i + 1}`, amount: amounts[i], due: shiftMonths(base.due, i), title: `${base.title} (${i + 1}/${parts})`, group: base.id })));
  };
  return (
    <div className="og-form" onKeyDown={(e) => e.key === 'Enter' && e.target.tagName === 'INPUT' && (e.preventDefault(), save())}>
      <span className="og-lbl">O que é</span>
      <input value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ex.: empréstimo, boleto da escola, conserto" maxLength={60} ref={focusFirst} />
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">{isNew && f.parts > 1 ? 'Valor total (R$)' : 'Valor (R$)'}</span>
          <input inputMode="decimal" value={f.amountTxt} onChange={(e) => set({ amountTxt: e.target.value })} placeholder="0,00" />
        </label>
        <label>
          <span className="og-lbl">{isNew && f.parts > 1 ? '1º vencimento' : 'Vence em'}</span>
          <input type="date" value={f.due} onChange={(e) => set({ due: e.target.value })} />
        </label>
      </div>
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">Para quem (opcional)</span>
          <input value={f.who || ''} onChange={(e) => set({ who: e.target.value })} placeholder="Ex.: João, Banco X" maxLength={40} />
        </label>
        {isNew && (
          <label>
            <span className="og-lbl">Dividir em</span>
            <select value={f.parts} onChange={(e) => set({ parts: Number(e.target.value) })}>
              {Array.from({ length: 24 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? 'Uma vez' : `${n} meses`}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {isNew && f.parts > 1 && cents > 0 && <p className="og-muted og-card-help">{f.parts}x de {fmtBRL(Math.floor(cents / f.parts))}, uma por mês a partir do 1º vencimento.</p>}
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">Sai da conta</span>
          <select value={f.accountId || ''} onChange={(e) => set({ accountId: e.target.value })}>
            {money.accounts.map((x) => (
              <option key={x.id} value={x.id}>
                {x.emoji} {x.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="og-lbl">Categoria</span>
          <select value={f.catId || ''} onChange={(e) => set({ catId: e.target.value })}>
            {money.cats
              .filter((c) => c.type === 'out')
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji} {c.name}
                </option>
              ))}
          </select>
        </label>
      </div>
      <div className="og-actions">
        {!isNew && (
          <button type="button" className="danger" onClick={onDelete}>
            Excluir
          </button>
        )}
        <span className="og-gap" />
        <button type="button" className="primary" onClick={save} disabled={!ok}>
          {isNew ? 'Lançar' : 'Salvar'}
        </button>
      </div>
    </div>
  );
}

// prévia das parcelas: "3x de R$ 300,00 · jan → mar" + escolher se o valor é total ou de cada parcela
function PartsPreview({ cents, parts, perPart, onPerPart, firstYm }) {
  if (!(parts > 1)) return null;
  const amounts = perPart ? Array.from({ length: parts }, () => cents) : splitAmount(cents, parts);
  const total = amounts.reduce((a, b) => a + b, 0);
  const mName = (ym) => parseDateKey(`${ym}-01`).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('.', '');
  const lastYm = firstYm ? shiftMonths(`${firstYm}-01`, parts - 1).slice(0, 7) : null;
  const diff = amounts[0] !== amounts[amounts.length - 1];
  return (
    <div className="og-parts-prev">
      <div className="og-seg">
        <button type="button" className={!perPart ? 'on' : ''} onClick={() => onPerPart(false)}>
          Valor total
        </button>
        <button type="button" className={perPart ? 'on' : ''} onClick={() => onPerPart(true)}>
          Valor de cada parcela
        </button>
      </div>
      {cents > 0 && (
        <small>
          <b>
            {parts}x de {fmtBRL(amounts[amounts.length - 1])}
          </b>
          {diff ? ` (as primeiras ${fmtBRL(amounts[0])})` : ''} · total {fmtBRL(total)}
          {firstYm ? ` · faturas de ${mName(firstYm)} até ${mName(lastYm)}` : ''}
        </small>
      )}
    </div>
  );
}

// 💳 gasto no cartão de crédito a partir do calendário (cai na fatura certa)
function CardSpendForm({ money, dk, onSave }) {
  const credit = money.cards.filter((c) => c.type === 'credit');
  const [f, setF] = useState({ cardId: (credit[0] || {}).id, note: '', amt: '', catId: 'm_compras', parts: 1, date: dk, perPart: false });
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const cents = parseMoney(f.amt) || 0;
  const card = credit.find((c) => c.id === f.cardId);
  const ok = card && cents > 0 && f.date;
  const save = () => {
    if (!ok) return;
    const base = { id: uid('t'), type: 'out', amount: cents, note: f.note.trim(), catId: f.catId, accountId: card.accountId, cardId: card.id, date: f.date, at: Date.now() };
    onSave(f.parts > 1 ? installmentTxs(base, f.parts, { perPart: f.perPart }) : [base]);
  };
  const inv = card && f.date ? invoiceOf(card, f.date) : null;
  return (
    <div className="og-form" onKeyDown={(e) => e.key === 'Enter' && e.target.tagName === 'INPUT' && (e.preventDefault(), save())}>
      <span className="og-lbl">Cartão</span>
      <div className="og-q-sources">
        {credit.map((c) => (
          <button key={c.id} type="button" className={`card ${f.cardId === c.id ? 'on' : ''}`} style={{ '--c': c.color || '#7950f2' }} onClick={() => set({ cardId: c.id })}>
            💳 {c.name}
          </button>
        ))}
      </div>
      <div className="og-row og-time">
        <label style={{ flex: 2 }}>
          <span className="og-lbl">Com o quê?</span>
          <input value={f.note} onChange={(e) => set({ note: e.target.value })} placeholder="Ex.: mercado, roupa" ref={focusFirst} />
        </label>
        <label>
          <span className="og-lbl">{f.parts > 1 ? (f.perPart ? 'Valor de cada parcela' : 'Valor total') : 'Valor (R$)'}</span>
          <input inputMode="decimal" value={f.amt} onChange={(e) => set({ amt: e.target.value })} placeholder="0,00" />
        </label>
      </div>
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">Dia da compra</span>
          <input type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} />
        </label>
        <label>
          <span className="og-lbl">Parcelas</span>
          <select value={f.parts} onChange={(e) => set({ parts: Number(e.target.value) })}>
            {Array.from({ length: 24 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n === 1 ? 'À vista' : `${n}x`}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="og-lbl">Categoria</span>
          <select value={f.catId} onChange={(e) => set({ catId: e.target.value })}>
            {money.cats
              .filter((c) => c.type === 'out')
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji} {c.name}
                </option>
              ))}
          </select>
        </label>
      </div>
      <PartsPreview cents={cents} parts={f.parts} perPart={f.perPart} onPerPart={(v) => set({ perPart: v })} firstYm={inv} />
      {inv && <p className="og-muted og-card-help">Cai na fatura de {parseDateKey(`${inv}-01`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}{f.parts > 1 ? ` e nas ${f.parts - 1} seguintes` : ''}.</p>}
      <div className="og-actions">
        <span className="og-gap" />
        <button type="button" className="primary" onClick={save} disabled={!ok}>
          Lançar
        </button>
      </div>
    </div>
  );
}
