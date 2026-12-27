// =========================================================
// DATAS DO GRÁFICO: escolher semana, mês ou ano (usada na barrinha do
// gráfico na nota e no editor). Bolinha cheia = tem dados; vazada = soma
// das partes (semanas do mês, meses do ano).
// =========================================================
import React, { useState } from 'react';
import { KINDS, dateLabel, datesOf, keyFor, kindOf, monthOfWeek, sourceOf, weeksOfMonth } from './chartDates.js';
import RtIcon from '../../rotinas/RtIcon.jsx';
import { tx } from '../../i18n/index.jsx';

const MARK = { own: 'tem dados', sum: 'soma das partes', '': 'sem dados' };

export default function DatePick({ m, onPick }) {
  const [kind, setKind] = useState(() => kindOf(m.date) || kindOf(datesOf(m)[0] || '') || 'month');
  // mês que a janelinha está mostrando (a semana usa o mês; o mês usa o ano)
  const [seen, setSeen] = useState(() => {
    const k = m.date || datesOf(m)[0] || '';
    const type = kindOf(k);
    return type === 'week' ? monthOfWeek(k) : type === 'month' ? k : type === 'year' ? `${k}-01` : keyFor('month');
  });
  const [y, mo] = seen.split('-').map(Number);
  const go = (d) => {
    const step = kind === 'week' ? d : kind === 'month' ? d * 12 : d * 108;
    const at = new Date(y, mo - 1 + step, 1);
    if (at.getFullYear() >= 1900 && at.getFullYear() <= 2999) setSeen(keyFor('month', at));
  };
  const years = y - ((y - 4) % 9);
  const keys = kind === 'week' ? weeksOfMonth(seen) : kind === 'month' ? [...Array(12)].map((_, i) => `${y}-${String(i + 1).padStart(2, '0')}`) : [...Array(9)].map((_, i) => String(years + i));
  const head = kind === 'week' ? dateLabel(seen) : kind === 'month' ? String(y) : tx('{a} a {b}', { a: years, b: years + 8 });
  const today = keyFor(kind);
  return (
    <div className="ch-dates">
      <div className="ch-seg ch-dates-kinds" role="group" aria-label={tx('Ver por')}>
        {KINDS.map(([id, name]) => (
          <button key={id} type="button" className={kind === id ? 'on' : ''} aria-pressed={kind === id} onClick={() => setKind(id)}>
            {tx(name)}
          </button>
        ))}
      </div>
      <div className="ch-dates-nav">
        <button type="button" onClick={() => go(-1)} aria-label={tx('Anterior')}>
          <RtIcon name="left" size={14} />
        </button>
        <b>{head}</b>
        <button type="button" onClick={() => go(1)} aria-label={tx('Próximo')}>
          <RtIcon name="right" size={14} />
        </button>
      </div>
      <div className={`ch-dates-grid is-${kind}`}>
        {keys.map((k) => {
          const src = sourceOf(m, k);
          return (
            <button key={k} type="button" className={`${m.date === k ? 'on' : ''} ${src ? `has-${src}` : ''} ${k === today ? 'today' : ''}`} aria-pressed={m.date === k} title={`${dateLabel(k)} (${MARK[src]})`} onClick={() => onPick(k)}>
              <span>{tx(dateLabel(k, true))}</span>
              <i />
            </button>
          );
        })}
      </div>
      <button type="button" className={`ch-dates-all ${m.date ? '' : 'on'}`} aria-pressed={!m.date} onClick={() => onPick('')}>
        {tx('Geral (sem data)')}
      </button>
    </div>
  );
}
