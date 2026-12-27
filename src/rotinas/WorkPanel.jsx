// =========================================================
// 📊 TRABALHO FEITO (estatísticas do Chefe Cérebro e aba Estatísticas)
// Dia / Semana / Mês, com o calendário do mês: clicar num dia mostra
// como foi aquele dia (cada rotina, o checklist, atraso e tempo rodado).
// Atualiza em tempo real (não espera a rotina terminar).
// =========================================================
import React, { useEffect, useMemo, useState } from 'react';
import { getLocale, weekLetters, tx } from '../i18n/index.jsx';
import { getActiveProfileId } from '../shared/activeProfile.js';
import { localDay } from './rotinasStore.js';
import { readSources } from './rotinasItems.js';
import { reasonOf } from './faltas.js';
import { dayWork, monthKeys, rangeWork, weekKeys } from './rotinasStats.js';
import './rotinas.css';
import './chefe.css';
import RtIcon from './RtIcon.jsx';
import Emo from '../shared/Emo.jsx';

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const pct = (v) => (v === null || v === undefined ? '—' : `${Math.round(v * 100)}%`);
const mins = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${String(Math.round(m % 60)).padStart(2, '0')}` : `${Math.round(m)}min`);
const colorOf = (v) => (v === null ? 'transparent' : v >= 0.8 ? '#22c55e' : v >= 0.5 ? '#eab308' : v > 0 ? '#f97316' : '#ef4444');
const dayName = (dk) => {
  const [y, m, d] = dk.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(getLocale(), { weekday: 'long', day: '2-digit', month: 'long' });
};

export default function WorkPanel({ routines, log, rid = 'all', compact = false, extra = null }) {
  const [scope, setScope] = useState('day'); // day | week | month
  const today = localDay();
  const [sel, setSel] = useState(today);
  const [base, setBase] = useState(() => ({ y: new Date().getFullYear(), m: new Date().getMonth() }));
  // tempo real: relê a cada 15 s (tempo rodando, hábitos marcados…)
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 15000);
    return () => clearInterval(t);
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- relê no intervalo
  const src = useMemo(() => readSources(getActiveProfileId()), [tick, log]);
  const opts = { rid, src };

  const day = useMemo(() => dayWork(routines, log, sel, opts), [routines, log, sel, rid, src]); // eslint-disable-line react-hooks/exhaustive-deps
  const week = useMemo(() => rangeWork(routines, log, weekKeys(today), opts), [routines, log, rid, src, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const monthDays = monthKeys(base.y, base.m);
  const month = useMemo(() => rangeWork(routines, log, monthDays.filter((k) => k <= today), opts), [routines, log, rid, src, base, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const cur = scope === 'day' ? { pct: day.pct, done: day.done, total: day.total, runMin: day.runMin, delay: day.delay, missedN: day.missedN, missedMin: day.missedMin } : scope === 'week' ? week : month;
  const byDay = new Map(month.days.map((d) => [d.dk, d]));
  const lead = (new Date(base.y, base.m, 1).getDay() + 6) % 7;
  const move = (n) =>
    setBase((b) => {
      const d = new Date(b.y, b.m + n, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  return (
    <section className={`cs-card wp ${compact ? 'is-compact' : ''}`}>
      <header className="wp-head">
        <h4><RtIcon name="chart" /> {tx('Trabalho feito')}</h4>
        {extra}
        <div className="cs-seg">
          {[
            ['day', 'Dia'],
            ['week', 'Semana'],
            ['month', 'Mês']
          ].map(([k, l]) => (
            <button key={k} type="button" className={scope === k ? 'on' : ''} onClick={() => setScope(k)}>
              {tx(l)}
            </button>
          ))}
        </div>
      </header>
      <div className="wp-top">
        <div className="wp-ring" style={{ '--p': `${Math.round((cur.pct || 0) * 360)}deg`, '--c': colorOf(cur.pct) }}>
          <b>{pct(cur.pct)}</b>
        </div>
        <div className="wp-nums">
          <b>
            {scope === 'day' ? (sel === today ? tx('Hoje') : dayName(sel)) : scope === 'week' ? tx('Esta semana') : `${tx(MONTHS[base.m])} ${base.y}`}
          </b>
          <span>
            {cur.done}/{cur.total} {tx('itens do checklist feitos')}
          </span>
          <span>
            <RtIcon name="clock" size={12} /> {mins(cur.runMin)} {tx('de rotina')}
            {cur.delay > 0 && <em className="wp-late"> · <RtIcon name="alarm" size={12} /> {mins(cur.delay)} {tx('de atraso')}</em>}
            {cur.missedN > 0 && <em className="wp-late"> · {tx('{n} falta(s): devendo {t}', { n: cur.missedN, t: mins(cur.missedMin) })}</em>}
          </span>
        </div>
      </div>

      {scope === 'week' && (
        <div className="wp-week">
          {week.days.map((d) => (
            <button key={d.dk} type="button" className={sel === d.dk ? 'on' : ''} onClick={() => (setSel(d.dk), setScope('day'))} title={`${dayName(d.dk)} · ${pct(d.pct)}`}>
              <span className="wp-col">
                <i style={{ height: `${Math.max(4, (d.pct || 0) * 100)}%`, background: colorOf(d.pct) }} />
              </span>
              <small>{tx(['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'][(new Date(`${d.dk}T12:00`).getDay() + 6) % 7])}</small>
            </button>
          ))}
        </div>
      )}

      {/* calendário: clicar num dia mostra como foi */}
      {(scope === 'month' || scope === 'day') && (
        <div className="wp-cal">
          <div className="wp-cal-head">
            <button type="button" onClick={() => move(-1)} aria-label={tx('Mês anterior')}>
              ‹
            </button>
            <b>
              {tx(MONTHS[base.m])} {base.y}
            </b>
            <button type="button" onClick={() => move(1)} aria-label={tx('Próximo mês')}>
              ›
            </button>
          </div>
          <div className="wp-cal-grid">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => weekLetters()[d]).map((w, i) => (
              <small key={i}>{w}</small>
            ))}
            {Array.from({ length: lead }, (_, i) => (
              <span key={`e${i}`} />
            ))}
            {monthDays.map((dk) => {
              const d = byDay.get(dk);
              const has = d && d.total > 0;
              return (
                <button
                  key={dk}
                  type="button"
                  disabled={dk > today}
                  className={`${sel === dk ? 'on' : ''} ${dk === today ? 'today' : ''} ${has ? 'has' : ''}`}
                  style={has ? { '--c': colorOf(d.pct) } : undefined}
                  onClick={() => (setSel(dk), setScope('day'))}
                  title={has ? `${pct(d.pct)} · ${d.done}/${d.total}` : ''}
                >
                  {Number(dk.slice(8))}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {scope === 'day' && (
        <div className="wp-day">
          {!day.per.length && !day.away.length && <p className="cs-hint">{tx('Nenhuma rotina com checklist neste dia.')}</p>}
          {day.away.map((x) => (
            <p key={x.r.id} className="wp-away">
              <b className={`rt-folga-badge ${x.kind === 'ferias' ? 'is-fe' : x.kind === 'just' ? 'is-j' : ''}`}>{x.kind === 'ferias' ? tx('FE') : x.kind === 'just' ? 'J' : 'F'}</b>
              <Emo value={x.r.emoji} /> <b>{x.r.name}</b>
              <span>{x.kind === 'ferias' ? tx('de férias') : x.kind === 'just' ? tx(reasonOf(x.why).name) : tx('de folga')}</span>
            </p>
          ))}
          {day.per.map((p) => (
            <div key={p.r.id} className="wp-rt" style={{ '--rt': p.r.color }}>
              <div className="wp-rt-head">
                <span><Emo value={p.r.emoji} /></span>
                <b>{p.r.name}</b>
                <small>
                  {p.runMin > 0 && <><RtIcon name="clock" size={11} /> {mins(p.runMin)}</>}
                  {p.delay > 0 && <em className="wp-late"> · <RtIcon name="alarm" size={11} /> {mins(p.delay)}</em>}
                  {p.missed > 0 && <em className="wp-late"> · {tx('faltou: devendo {t}', { t: mins(p.missed) })}</em>}
                </small>
                <strong style={{ color: colorOf(p.pct) }}>{pct(p.pct)}</strong>
              </div>
              <div className="wp-bar">
                <i style={{ width: `${p.pct * 100}%`, background: colorOf(p.pct) }} />
              </div>
              <ul>
                {p.items.map((i) => (
                  <li key={i.id} className={i.done ? 'yes' : i.no ? 'no' : ''}>
                    <span>{i.done ? <RtIcon name="check" size={11} /> : i.no ? <RtIcon name="x" size={11} /> : '·'}</span> {i.label}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
