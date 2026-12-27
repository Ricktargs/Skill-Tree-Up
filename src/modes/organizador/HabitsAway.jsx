// =========================================================
// FE (férias) e J (justificativa) dos hábitos, ao lado da Folga.
// Valem para todos os hábitos do dia: seguram a sequência, não contam
// como feito e ainda dá para marcar.
// =========================================================
import React, { useState } from 'react';
import RtIcon from '../../rotinas/RtIcon.jsx';
import { JUST_REASONS, daysFrom, periods, reasonOf } from '../../rotinas/faltas.js';
import { parseDateKey } from '../../atualizacao2_0/TaskUpdate.js';
import { MONTHS, WD_SHORT, addDays, addMonths, todayKey } from './store.js';
import { awayDays, habitsMissedDays, setAway } from './habits.js';
import { tx } from '../../i18n/index.jsx';

const short = (dk) => `${dk.slice(8)}/${dk.slice(5, 7)}${dk.slice(0, 4) === todayKey().slice(0, 4) ? '' : `/${dk.slice(0, 4)}`}`;
const isDate = (v) => /^2\d{3}-\d{2}-\d{2}$/.test(v);

export function HabitsFerias({ habits, pid, weekStart }) {
  const today = todayKey();
  const [from, setFrom] = useState(today);
  const [n, setN] = useState('7');
  const [month, setMonth] = useState(`${today.slice(0, 7)}-01`);
  const dates = awayDays(habits, 'fe').map(([dk]) => dk);
  const marked = new Set(dates);
  const plan = isDate(from) ? daysFrom(from, Number(n) || 0) : [];
  const first = parseDateKey(month);
  const lead = (first.getDay() - weekStart + 7) % 7;
  const total = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return (
    <div className="og-off-pick is-fe">
      <div className="og-away-cal">
        <div className="og-away-head">
          <button type="button" onClick={() => setMonth(addMonths(month, -1))} aria-label={tx('Mês anterior')}>
            <RtIcon name="left" size={14} />
          </button>
          <b>
            {tx(MONTHS[first.getMonth()])} {first.getFullYear()}
          </b>
          <button type="button" onClick={() => setMonth(addMonths(month, 1))} aria-label={tx('Próximo mês')}>
            <RtIcon name="right" size={14} />
          </button>
        </div>
        <div className="og-away-grid">
          {Array.from({ length: 7 }, (_, i) => (
            <small key={i}>{tx(WD_SHORT[(i + weekStart) % 7])}</small>
          ))}
          {Array.from({ length: lead }, (_, i) => (
            <span key={`e${i}`} />
          ))}
          {Array.from({ length: total }, (_, i) => {
            const dk = addDays(month, i);
            const on = marked.has(dk);
            return (
              <button key={dk} type="button" className={`${on ? 'on' : ''} ${dk === today ? 'today' : ''}`} aria-pressed={on} disabled={!habits.length} onClick={() => setAway(pid, [dk], on ? null : 'fe')} title={on ? tx('Férias (clique para tirar)') : tx('Marcar férias neste dia')}>
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>
      <div className="og-away-side">
      <div className="og-away-row">
        <label>
          {tx('A partir de')}
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          {tx('Quantos dias')}
          <input type="number" min={1} max={366} value={n} onChange={(e) => setN(e.target.value)} />
        </label>
        <button
          type="button"
          className="og-btn primary"
          disabled={!plan.length || !habits.length}
          onClick={() => {
            setAway(pid, plan, 'fe');
            setMonth(`${from.slice(0, 7)}-01`);
          }}
        >
          {plan.length ? tx('Marcar até {v1}', { v1: short(plan[plan.length - 1]) }) : tx('Marcar')}
        </button>
      </div>
      {dates.length > 0 && (
        <div className="og-away-list">
          {periods(dates).map((x) => (
            <span key={x.from}>
              <b className="og-folga-badge is-fe">{tx('FE')}</b>
              {x.n > 1 ? tx('{v1} a {v2} · {n} dias', { v1: short(x.from), v2: short(x.to), n: x.n }) : short(x.from)}
              <button type="button" onClick={() => setAway(pid, daysFrom(x.from, x.n), null)} title={tx('Tirar estas férias')} aria-label={tx('Tirar estas férias')}>
                <RtIcon name="x" size={11} />
              </button>
            </span>
          ))}
        </div>
      )}
      <small>{tx('Nas férias os hábitos não cobram e a sequência fica segura. Vale também para dias que já passaram.')}</small>
      </div>
    </div>
  );
}

export function HabitsJust({ habits, pid }) {
  const today = todayKey();
  const [sel, setSel] = useState([]);
  const missed = habitsMissedDays(habits, today);
  const extra = sel.filter((dk) => !missed.some((x) => x.dk === dk)).map((dk) => ({ dk, n: 0 }));
  const toggle = (dk) => setSel((s) => (s.includes(dk) ? s.filter((x) => x !== dk) : [...s, dk]));
  const done = awayDays(habits, 'j').reverse();
  return (
    <div className="og-off-pick is-j">
      <b>{tx('Escolha o(s) dia(s) e depois o motivo')}</b>
      <div className="og-off-days">
        {[...missed, ...extra].map(({ dk, n }) => (
          <button key={dk} type="button" className={sel.includes(dk) ? 'on' : ''} aria-pressed={sel.includes(dk)} onClick={() => toggle(dk)} title={n ? tx('{n} hábito(s) sem fazer', { n }) : undefined}>
            {tx(WD_SHORT[parseDateKey(dk).getDay()])} {short(dk)}
            {n > 0 && <small>{n} {tx('sem fazer')}</small>}
          </button>
        ))}
        <label className="og-away-other">
          {tx('Outro dia')}
          <input type="date" max={today} value="" onChange={(e) => isDate(e.target.value) && e.target.value <= today && !sel.includes(e.target.value) && toggle(e.target.value)} />
        </label>
      </div>
      <div className="og-away-why">
        {JUST_REASONS.map((w) => (
          <button
            key={w.id}
            type="button"
            disabled={!sel.length || !habits.length}
            title={sel.length ? tx('Justificar {length} dia(s)', { length: sel.length }) : tx('Escolha um dia primeiro')}
            onClick={() => {
              setAway(pid, sel, w.id);
              setSel([]);
            }}
          >
            <RtIcon name={w.icon} size={14} /> {tx(w.name)}
          </button>
        ))}
      </div>
      {done.length > 0 && (
        <div className="og-away-list">
          {done.map(([dk, why]) => (
            <span key={dk}>
              <b className="og-folga-badge is-j">J</b>
              {short(dk)} · {reasonOf(why).name}
              <button type="button" onClick={() => setAway(pid, [dk], null)} title={tx('Tirar a justificativa')} aria-label={tx('Tirar a justificativa')}>
                <RtIcon name="x" size={11} />
              </button>
            </span>
          ))}
        </div>
      )}
      <small>{tx('O dia justificado não quebra a sequência e sai da conta das porcentagens. Não conta como feito.')}</small>
    </div>
  );
}
