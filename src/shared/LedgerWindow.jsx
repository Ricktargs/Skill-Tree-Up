// =========================================================
// JANELA DE HISTÓRICO (limpa e detalhada) — usada pelo 💎 e pelo XP
// Resumo · busca · período · categorias · mini gráfico dos 14 dias ·
// totais por categoria · lista agrupada por dia (com o total de cada dia).
// entries: [{ id, at: Date|null, amount, title, sub, icon, cat }]
// =========================================================
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { tx, getLocale } from '../i18n/index.jsx';
import './LedgerWindow.css';

const dk = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const PERIODS = [
  ['today', 'Hoje'],
  [7, '7 dias'],
  [30, '30 dias'],
  ['all', 'Tudo']
];
const fmtN = (n) => (Math.abs(n) >= 10000 ? `${(n / 1000).toFixed(0)} mil` : String(Math.round(n)));

export default function LedgerWindow({ title, icon, unit, accent = '#38bdf8', stats = [], entries = [], onClose, playSound, footnote = null, extra = null }) {
  const [q, setQ] = useState('');
  const [period, setPeriod] = useState('all');
  const [cat, setCat] = useState('all');
  const click = () => playSound && playSound('click');
  const close = () => (click(), onClose());

  const cats = useMemo(() => {
    const m = new Map();
    entries.forEach((e) => {
      const c = e.cat || tx('Outros');
      const o = m.get(c) || { name: c, icon: e.catIcon || e.icon, n: 0, sum: 0 };
      o.n += 1;
      o.sum += e.amount || 0;
      m.set(c, o);
    });
    return [...m.values()].sort((a, b) => Math.abs(b.sum) - Math.abs(a.sum));
  }, [entries]);

  const now = new Date();
  const since = period === 'today' ? dk(now) : period === 'all' ? null : dk(new Date(Date.now() - (period - 1) * 86400000));
  const term = q.trim().toLowerCase();
  const shown = entries.filter((e) => {
    if (cat !== 'all' && (e.cat || tx('Outros')) !== cat) return false;
    if (since && (!e.at || dk(e.at) < since)) return false;
    if (term && !`${e.title} ${e.sub || ''} ${e.cat || ''}`.toLowerCase().includes(term)) return false;
    return true;
  });
  const plus = shown.filter((e) => e.amount > 0).reduce((n, e) => n + e.amount, 0);
  const minus = shown.filter((e) => e.amount < 0).reduce((n, e) => n - e.amount, 0);

  // agrupado por dia
  const groups = useMemo(() => {
    const m = new Map();
    shown.forEach((e) => {
      const k = e.at ? dk(e.at) : 'unknown';
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(e);
    });
    return [...m.entries()]
      .sort(([a], [b]) => (a === 'unknown' ? 1 : b === 'unknown' ? -1 : b.localeCompare(a)))
      .map(([k, list]) => ({ k, list: list.sort((a, b) => (b.at || 0) - (a.at || 0)), total: list.reduce((n, e) => n + (e.amount || 0), 0) }));
  }, [shown]);
  const dayName = (k) => {
    if (k === 'unknown') return tx('Sem data');
    const y = new Date(Date.now() - 86400000);
    if (k === dk(now)) return tx('Hoje');
    if (k === dk(y)) return tx('Ontem');
    const [a, b, c] = k.split('-').map(Number);
    return new Date(a, b - 1, c).toLocaleDateString(getLocale(), { weekday: 'long', day: '2-digit', month: 'short', year: a === now.getFullYear() ? undefined : 'numeric' });
  };

  // mini gráfico: ganho de cada um dos últimos 14 dias (respeita a categoria)
  const spark = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() - (13 - i) * 86400000);
    const k = dk(d);
    const v = entries.filter((e) => e.at && dk(e.at) === k && e.amount > 0 && (cat === 'all' || (e.cat || tx('Outros')) === cat)).reduce((n, e) => n + e.amount, 0);
    return { d, v };
  });
  const sparkMax = Math.max(1, ...spark.map((s) => s.v));
  const time = (d) => (d ? d.toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' }) : '');

  return createPortal(
    <div className="modal-backdrop high-z-backdrop lg-backdrop" onClick={close}>
      <div className="lg-window" style={{ '--lg-a': accent }} role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header className="lg-head">
          <span className="lg-icon">{icon}</span>
          <div className="lg-title">
            <h3>{title}</h3>
            <small>
              {entries.length} {tx('registros')}
            </small>
          </div>
          <button type="button" className="dh-close lg-close" onClick={close} title={tx('Fechar (Esc)')}>
            ✕
          </button>
        </header>

        <div className="lg-stats">
          {stats.map((s) => (
            <div key={s.label} className={`lg-stat ${s.main ? 'main' : ''}`}>
              <b>{s.value}</b>
              <small>{s.label}</small>
            </div>
          ))}
        </div>
        {extra}

        <div className="lg-tools">
          <input className="lg-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`🔎 ${tx('Buscar no histórico')}`} />
          <div className="lg-seg" role="tablist">
            {PERIODS.map(([v, l]) => (
              <button key={v} type="button" className={period === v ? 'on' : ''} onClick={() => (click(), setPeriod(v))}>
                {tx(l)}
              </button>
            ))}
          </div>
        </div>

        <div className="lg-body">
          <div className="lg-list">
            <div className="lg-filters">
              <button type="button" className={cat === 'all' ? 'on' : ''} onClick={() => (click(), setCat('all'))}>
                {tx('Tudo')}
              </button>
              {cats.map((c) => (
                <button key={c.name} type="button" className={cat === c.name ? 'on' : ''} onClick={() => (click(), setCat(c.name))}>
                  {c.icon} {c.name} <i>{c.n}</i>
                </button>
              ))}
            </div>
            <div className="lg-period-sum">
              <span className="pos">
                +{fmtN(plus)} {unit}
              </span>
              {minus > 0 && (
                <span className="neg">
                  −{fmtN(minus)} {unit}
                </span>
              )}
              <small>
                {shown.length} {tx('no filtro')}
              </small>
            </div>
            {!groups.length && <div className="lg-empty">{tx('Nada por aqui com esse filtro.')}</div>}
            {groups.map((g) => (
              <div key={g.k} className="lg-day">
                <div className="lg-day-head">
                  <span>{dayName(g.k)}</span>
                  <b className={g.total < 0 ? 'neg' : ''}>
                    {g.total > 0 ? '+' : ''}
                    {fmtN(g.total)} {unit}
                  </b>
                </div>
                {g.list.map((e) => (
                  <div key={e.id} className="lg-row">
                    <span className="lg-row-ico">{e.icon}</span>
                    <span className="lg-row-text">
                      <b>{e.title}</b>
                      <small>
                        {[e.sub, e.cat, time(e.at)].filter(Boolean).join(' · ')}
                      </small>
                    </span>
                    <span className={`lg-amt ${e.amount < 0 ? 'neg' : ''}`}>
                      {e.amount > 0 ? '+' : ''}
                      {fmtN(e.amount)} {unit}
                    </span>
                  </div>
                ))}
              </div>
            ))}
            {footnote && <div className="lg-foot">{footnote}</div>}
          </div>

          <aside className="lg-side">
            <section>
              <h4>{tx('Últimos 14 dias')}</h4>
              <div className="lg-spark">
                {spark.map((s, i) => (
                  <div key={i} className="lg-spark-col" title={`${s.d.toLocaleDateString()} · +${s.v} ${unit}`}>
                    <div style={{ height: `${s.v ? Math.max(6, (s.v / sparkMax) * 100) : 0}%` }} />
                  </div>
                ))}
              </div>
              <div className="lg-spark-axis">
                <small>{spark[0].d.toLocaleDateString(getLocale(), { day: '2-digit', month: '2-digit' })}</small>
                <small>{tx('hoje')}</small>
              </div>
            </section>
            <section>
              <h4>{tx('Por categoria')}</h4>
              <div className="lg-cats">
                {cats.slice(0, 8).map((c) => (
                  <button key={c.name} type="button" className={`lg-cat ${cat === c.name ? 'on' : ''}`} onClick={() => (click(), setCat(cat === c.name ? 'all' : c.name))}>
                    <span className="lg-cat-name">
                      {c.icon} {c.name}
                    </span>
                    <span className={`lg-cat-sum ${c.sum < 0 ? 'neg' : ''}`}>
                      {c.sum > 0 ? '+' : ''}
                      {fmtN(c.sum)}
                    </span>
                    <span className="lg-cat-bar">
                      <i style={{ width: `${(Math.abs(c.sum) / Math.max(1, ...cats.map((x) => Math.abs(x.sum)))) * 100}%` }} />
                    </span>
                  </button>
                ))}
                {!cats.length && <small className="lg-muted">{tx('Sem registros ainda.')}</small>}
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>,
    document.body
  );
}
