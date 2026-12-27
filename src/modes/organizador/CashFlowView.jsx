// =========================================================
// 📈 FLUXO DE CAIXA — quanto entra, quanto sai e como fica o saldo
// • Por dia (o mês aberto) ou por mês (o ano todo).
// • Realizado + previsto (contas fixas e faturas que ainda vão vencer).
// • Gráfico do saldo, alerta de saldo negativo e tabela detalhada.
// =========================================================
import React, { useMemo, useState } from 'react';
import { parseDateKey } from '../../atualizacao2_0/TaskUpdate.js';
import { todayKey } from './store.js';
import { cashEvents, fmtBRL, startBalance } from './money.js';
import { tx, getLocale } from '../../i18n/index.jsx';

const pad = (n) => String(n).padStart(2, '0');
const dayBefore = (dk) => {
  const d = parseDateKey(dk);
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const MONTHS_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const short = (c) => {
  const v = Math.abs(c) / 100;
  const s = v >= 1000000 ? `${(v / 1000000).toFixed(1)}M` : v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : `${Math.round(v)}`;
  return `${c < 0 ? '−' : ''}${s.replace('.', ',')}`;
};

export default function CashFlowView({ data, cursor, isMobile, storeMode = false }) {
  const money = data.money;
  const today = todayKey();
  const [mode, setMode] = useState('day'); // day · month
  const [projected, setProjected] = useState(true);
  const [accountId, setAccountId] = useState('');
  const [open, setOpen] = useState(null); // linha aberta (detalhes)
  const [onlyStore, setOnlyStore] = useState(storeMode); // só o que é da loja (vendas, compras, despesas)

  const d0 = parseDateKey(cursor);
  const year = d0.getFullYear();
  const range = useMemo(() => {
    if (mode === 'month') {
      // 12 meses: 2 para trás e 9 para frente do mês aberto
      const a = new Date(year, d0.getMonth() - 2, 1);
      const b = new Date(year, d0.getMonth() + 10, 0);
      return { from: `${a.getFullYear()}-${pad(a.getMonth() + 1)}-01`, to: `${b.getFullYear()}-${pad(b.getMonth() + 1)}-${pad(b.getDate())}` };
    }
    const last = new Date(year, d0.getMonth() + 1, 0).getDate();
    const ym = cursor.slice(0, 7);
    return { from: `${ym}-01`, to: `${ym}-${pad(last)}` };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, cursor]);

  const { rows, start, totals, minRow } = useMemo(() => {
    const all = cashEvents(money, range.from, range.to, { projected, accountId, today });
    const ev = onlyStore ? all.filter((e) => e.store) : all;
    // caixa da loja: tudo o que a loja já movimentou antes do período
    const begin = onlyStore ? cashEvents(money, '0000-01-01', dayBefore(range.from), { projected: false, accountId }).filter((e) => e.store).reduce((t, e) => t + e.amount, 0) : startBalance(money, range.from, accountId);
    const keys = [];
    if (mode === 'month') {
      const [fy, fm] = range.from.split('-').map(Number);
      for (let i = 0; i < 12; i += 1) {
        const d = new Date(fy, fm - 1 + i, 1);
        keys.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
      }
    }
    else {
      const last = Number(range.to.slice(8));
      for (let d = 1; d <= last; d += 1) keys.push(`${range.from.slice(0, 8)}${pad(d)}`);
    }
    const keyOf = (dk) => (mode === 'month' ? dk.slice(0, 7) : dk);
    let bal = begin;
    let tin = 0;
    let tout = 0;
    let min = null;
    const out = keys.map((k) => {
      const items = ev.filter((e) => keyOf(e.date) === k);
      const inc = items.filter((e) => e.amount > 0).reduce((s, e) => s + e.amount, 0);
      const exp = items.filter((e) => e.amount < 0).reduce((s, e) => s - e.amount, 0);
      bal += inc - exp;
      tin += inc;
      tout += exp;
      const future = mode === 'month' ? k > today.slice(0, 7) : k > today;
      const row = { k, items, inc, exp, net: inc - exp, bal, future, prev: items.some((e) => e.kind === 'prev') };
      if (!min || bal < min.bal) min = row;
      return row;
    });
    return { rows: out, start: begin, totals: { inc: tin, exp: tout, end: bal }, minRow: min };
  }, [money, range, projected, accountId, today, mode, year, onlyStore]);

  const label = (k) => {
    if (mode === 'month') return `${tx(MONTHS_SHORT[Number(k.slice(5)) - 1])} ${k.slice(0, 4)}`;
    const d = parseDateKey(k);
    return d.toLocaleDateString(getLocale(), { weekday: 'short', day: '2-digit' });
  };
  const isNow = (k) => (mode === 'month' ? k === today.slice(0, 7) : k === today);
  const shown = mode === 'day' ? rows.filter((r) => r.items.length || isNow(r.k) || r.k === rows[0].k) : rows;

  return (
    <div className="og-cash">
      <div className="og-cash-bar">
        {storeMode && (
          <div className="og-seg">
            <button type="button" className={onlyStore ? 'on' : ''} onClick={() => setOnlyStore(true)} title={tx('Só vendas, compras de estoque e despesas da loja')}>
              {tx('🏪 Só a loja')}
            </button>
            <button type="button" className={!onlyStore ? 'on' : ''} onClick={() => setOnlyStore(false)} title={tx('Todo o dinheiro (loja + pessoal)')}>
              {tx('Tudo')}
            </button>
          </div>
        )}
        <div className="og-seg">
          <button type="button" className={mode === 'day' ? 'on' : ''} onClick={() => setMode('day')}>
            {tx('Por dia')}
          </button>
          <button type="button" className={mode === 'month' ? 'on' : ''} onClick={() => setMode('month')}>
            {tx('12 meses')}
          </button>
        </div>
        <select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
          <option value="">{tx('Todas as contas')}</option>
          {money.accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.emoji} {a.name}
            </option>
          ))}
        </select>
        <label className="og-switch">
          <input type="checkbox" checked={projected} onChange={(e) => setProjected(e.target.checked)} />
          {onlyStore ? tx('Incluir previstos (a receber e a pagar)') : tx('Incluir previstos (contas fixas e faturas)')}
        </label>
      </div>

      <div className="og-mcards">
        <div className="og-mcard">
          <small>{onlyStore ? tx('Caixa da loja no início') : tx('Saldo no início')}</small>
          <b>{fmtBRL(start)}</b>
        </div>
        <div className="og-mcard pos">
          <small>{tx('Entradas')}</small>
          <b>{fmtBRL(totals.inc)}</b>
        </div>
        <div className="og-mcard neg">
          <small>{tx('Saídas')}</small>
          <b>{fmtBRL(totals.exp)}</b>
        </div>
        <div className={`og-mcard ${totals.end < 0 ? 'neg' : 'pos'}`}>
          <small>{tx('Saldo no fim')}{projected ? tx(' (previsto)') : ''}</small>
          <b>{fmtBRL(totals.end)}</b>
        </div>
      </div>

      {minRow && minRow.bal < 0 && (
        <p className="og-cash-alert">
          {tx('⚠️ O saldo fica negativo em')} <b>{mode === 'month' ? label(minRow.k) : parseDateKey(minRow.k).toLocaleDateString(getLocale())}</b> ({fmtBRL(minRow.bal)}{tx('). Vale rever os gastos ou adiantar uma entrada.')}
        </p>
      )}

      <CashChart rows={rows} start={start} label={label} isNow={isNow} mode={mode} />

      <div className="og-cash-table">
        <div className="og-cash-row head">
          <span>{mode === 'month' ? tx('Mês') : tx('Dia')}</span>
          <span>{tx('Entradas')}</span>
          <span>{tx('Saídas')}</span>
          <span>{tx('Resultado')}</span>
          <span>{tx('Saldo')}</span>
        </div>
        {shown.map((r) => (
          <React.Fragment key={r.k}>
            <button type="button" className={`og-cash-row ${r.future ? 'future' : ''} ${isNow(r.k) ? 'now' : ''} ${r.bal < 0 ? 'negbal' : ''}`} onClick={() => setOpen(open === r.k ? null : r.k)} disabled={!r.items.length}>
              <span>
                {label(r.k)}
                {r.prev && <em className="og-prev-tag">{tx('previsto')}</em>}
              </span>
              <span className="pos">{r.inc ? fmtBRL(r.inc) : '—'}</span>
              <span className="neg">{r.exp ? fmtBRL(r.exp) : '—'}</span>
              <span className={r.net < 0 ? 'neg' : r.net > 0 ? 'pos' : ''}>{r.net ? fmtBRL(r.net) : '—'}</span>
              <span className="bal">{fmtBRL(r.bal)}</span>
            </button>
            {open === r.k && (
              <ul className="og-cash-items">
                {r.items.map((e, i) => {
                  const c = e.catId ? money.cats.find((v) => v.id === e.catId) : null;
                  return (
                    <li key={i} className={e.kind === 'prev' ? 'prev' : ''}>
                      <span>{e.card ? '💳' : e.move ? '⇄' : c ? c.emoji : '•'}</span>
                      <span className="og-cash-desc">
                        {e.label || (c ? tx(c.name) : e.amount > 0 ? tx('Entrada') : tx('Saída'))}
                        <small>
                          {mode === 'month' ? `${parseDateKey(e.date).toLocaleDateString(getLocale(), { day: '2-digit', month: '2-digit' })} · ` : ''}
                          {e.kind === 'prev' ? (e.late ? tx('previsto · atrasado') : tx('previsto')) : tx('realizado')}
                        </small>
                      </span>
                      <b className={e.amount < 0 ? 'neg' : 'pos'}>{fmtBRL(e.amount)}</b>
                    </li>
                  );
                })}
              </ul>
            )}
          </React.Fragment>
        ))}
        {mode === 'day' && shown.length <= 2 && !rows.some((r) => r.items.length) && <p className="og-muted og-empty">{onlyStore ? tx('Sem movimento da loja neste mês. Registre vendas, compras e despesas.') : tx('Sem movimento neste mês. Lance entradas e saídas na aba 💰 Dinheiro.')}</p>}
      </div>
      {isMobile && <div style={{ height: 12 }} />}
    </div>
  );
}

// gráfico: barras de entrada/saída + linha do saldo
function CashChart({ rows, start, label, isNow, mode }) {
  const W = 760;
  const H = 190;
  const P = { l: 46, r: 10, t: 12, b: 24 };
  const n = rows.length;
  const iw = W - P.l - P.r;
  const ih = H - P.t - P.b;
  const vals = [start, ...rows.map((r) => r.bal), ...rows.map((r) => r.inc), ...rows.map((r) => -r.exp), 0];
  const max = Math.max(...vals);
  const min = Math.min(...vals);
  const span = max - min || 1;
  const y = (v) => P.t + ((max - v) / span) * ih;
  const step = iw / n;
  const bw = Math.max(2, Math.min(18, step * 0.32));
  const x = (i) => P.l + step * i + step / 2;
  const line = rows.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(r.bal).toFixed(1)}`).join(' ');
  const ticks = [max, (max + min) / 2, min];
  const every = mode === 'month' ? 1 : n > 20 ? 5 : 2;
  const nowI = rows.findIndex((r) => isNow(r.k));
  return (
    <div className="og-cash-chart">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={tx('Gráfico do fluxo de caixa')}>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} className="og-ch-grid" />
            <text x={P.l - 6} y={y(t) + 3} textAnchor="end" className="og-ch-tick">
              {short(t)}
            </text>
          </g>
        ))}
        <line x1={P.l} x2={W - P.r} y1={y(0)} y2={y(0)} className="og-ch-zero" />
        {nowI >= 0 && <rect x={x(nowI) - step / 2} y={P.t} width={step} height={ih} className="og-ch-now" />}
        {rows.map((r, i) => (
          <g key={r.k} opacity={r.future ? 0.55 : 1}>
            {r.inc > 0 && <rect x={x(i) - bw - 1} y={y(r.inc)} width={bw} height={Math.max(1, y(0) - y(r.inc))} rx="2" className="og-ch-in" />}
            {r.exp > 0 && <rect x={x(i) + 1} y={y(0)} width={bw} height={Math.max(1, y(-r.exp) - y(0))} rx="2" className="og-ch-out" />}
            {i % every === 0 && (
              <text x={x(i)} y={H - 6} textAnchor="middle" className="og-ch-tick">
                {mode === 'month' ? label(r.k).slice(0, 3) : Number(r.k.slice(8))}
              </text>
            )}
          </g>
        ))}
        <path d={line} className="og-ch-line" fill="none" />
        {rows.map((r, i) => (r.items.length || i === n - 1 ? <circle key={r.k} cx={x(i)} cy={y(r.bal)} r="2.6" className={`og-ch-dot ${r.bal < 0 ? 'neg' : ''}`} /> : null))}
      </svg>
      <div className="og-ch-legend">
        <span>
          <i className="in" /> {tx('Entradas')}
        </span>
        <span>
          <i className="out" /> {tx('Saídas')}
        </span>
        <span>
          <i className="line" /> {tx('Saldo')}
        </span>
      </div>
    </div>
  );
}
