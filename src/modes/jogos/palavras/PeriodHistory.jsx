// =========================================================
// 📈 HISTÓRICO POR PERÍODO (Digitação, Adedonha…)
// Agrupa as partidas por dia, semana, mês ou ano e mostra a evolução
// de cada medida, com a seta de melhora/piora em relação ao período anterior.
// log: [{ at, ... }] · metrics: [{ id, label, get(rows), suffix, better: 'up'|'down' }]
// =========================================================
import React, { useMemo, useState } from 'react';
import { tx } from '../../../i18n/index.jsx';

export const PERIODS = [
  { id: 'dia', name: 'Dias' },
  { id: 'semana', name: 'Semanas' },
  { id: 'mes', name: 'Meses' },
  { id: 'ano', name: 'Anos' }
];
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const pad = (n) => String(n).padStart(2, '0');

/** chave e nome do período de uma data */
export function periodOf(ts, kind) {
  const d = new Date(ts);
  if (kind === 'ano') return { key: `${d.getFullYear()}`, label: `${d.getFullYear()}` };
  if (kind === 'mes') return { key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, label: `${tx(MONTHS[d.getMonth()])}/${d.getFullYear()}` };
  if (kind === 'semana') {
    // semana começando na segunda
    const s = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
    const e = new Date(s);
    e.setDate(e.getDate() + 6);
    return { key: `${s.getFullYear()}-${pad(s.getMonth() + 1)}-${pad(s.getDate())}`, label: `${pad(s.getDate())}/${pad(s.getMonth() + 1)} a ${pad(e.getDate())}/${pad(e.getMonth() + 1)}` };
  }
  return { key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, label: `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}` };
}
/** agrupa o registro por período (mais novo primeiro) */
export function groupByPeriod(log, kind) {
  const m = new Map();
  (log || []).forEach((r) => {
    if (!r || !r.at) return;
    const p = periodOf(r.at, kind);
    if (!m.has(p.key)) m.set(p.key, { ...p, rows: [] });
    m.get(p.key).rows.push(r);
  });
  return [...m.values()].sort((a, b) => b.key.localeCompare(a.key));
}

export function PeriodHistory({ title, log, metrics, onClose, extra = null }) {
  const [kind, setKind] = useState('dia');
  const groups = useMemo(() => groupByPeriod(log, kind), [log, kind]);
  const main = metrics[0];
  const values = groups.map((g) => metrics.map((m) => m.get(g.rows)));
  const maxMain = Math.max(1, ...values.map((v) => v[0] || 0));
  return (
    <div className="pw-modal" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pw-modal-box wide">
        <header>
          <b>{title}</b>
          <button type="button" className="pw-chip" onClick={onClose}>
            ✕
          </button>
        </header>
        <div className="pw-seg">
          {PERIODS.map((p) => (
            <button key={p.id} type="button" className={kind === p.id ? 'on' : ''} onClick={() => setKind(p.id)}>
              {tx(p.name)}
            </button>
          ))}
        </div>
        {extra}
        {groups.length === 0 ? (
          <p className="pw-sub">{tx('Jogue algumas vezes para ver a sua evolução aqui.')}</p>
        ) : (
          <div className="pw-period-list">
            {groups.map((g, gi) => {
              const prev = values[gi + 1];
              return (
                <div key={g.key} className="pw-period">
                  <div className="pw-period-head">
                    <b>{g.label}</b>
                    <div className="pw-period-bar" title={`${main.label}: ${values[gi][0]}`}>
                      <i style={{ width: `${Math.max(4, ((values[gi][0] || 0) / maxMain) * 100)}%` }} />
                    </div>
                  </div>
                  <div className="pw-period-vals">
                    {metrics.map((m, mi) => {
                      const v = values[gi][mi];
                      const p = prev ? prev[mi] : null;
                      let trend = '';
                      if (p != null && m.better && v !== p) {
                        const good = m.better === 'up' ? v > p : v < p;
                        trend = good ? 'good' : 'bad';
                      }
                      return (
                        <span key={m.id} className={trend}>
                          <b>
                            {v}
                            {m.suffix || ''}
                            {trend && <em>{trend === 'good' ? ' ▲' : ' ▼'}</em>}
                          </b>
                          <small>{m.label}</small>
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <p className="pw-foot">{tx('▲ melhorou · ▼ piorou (em relação ao período anterior)')}</p>
      </div>
    </div>
  );
}
