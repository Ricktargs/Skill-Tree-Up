// =========================================================
// CALENDÁRIO DE FREQUÊNCIA: como foi cada dia da(s) rotina(s)
// Uma rotina: cada dia pintado com o tempo feito ou devendo.
// Várias: uma bolinha por rotina. Clicar no dia mostra os detalhes
// (e dali mesmo dá para justificar uma falta ou um atraso).
// =========================================================
import React, { useMemo, useState } from 'react';
import { getLocale, tx } from '../i18n/index.jsx';
import Emo from '../shared/Emo.jsx';
import RtIcon from './RtIcon.jsx';
import { JUST_REASONS, countDays, dayStatus, indexLog, reasonOf } from './faltas.js';
import { fmtHours, localDay, routineDay, setJust } from './rotinasStore.js';
import { monthKeys } from './rotinasStats.js';
import './rotinas.css';

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
// tipo: [nome, cor, letra]
export const KINDS = {
  done: ['Fez', '#22c55e', ''],
  late: ['Fez com atraso', '#f97316', ''],
  missed: ['Faltou', '#ef4444', ''],
  just: ['Justificado', '#a78bfa', 'J'],
  ferias: ['Férias', '#fbbf24', 'FE'],
  folga: ['Folga', '#7cc8ff', 'F'],
  off: ['Dia de folga marcado', '#94a3b8', 'F'],
  extra: ['Dia extra', '#14b8a6', ''],
  skip: ['Pulou', '#94a3b8', '–'],
  next: ['Dia da rotina', '#64748b', ''],
  blank: ['Sem registro', '#64748b', ''],
  none: ['Não é dia da rotina', 'transparent', '']
};
const LEGEND = ['done', 'late', 'missed', 'folga', 'ferias', 'just', 'extra'];
const shortMin = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 >= 1 ? String(Math.round(m % 60)).padStart(2, '0') : ''}` : `${Math.round(m)}m`);

export default function FreqCal({ routines, log, click = () => {} }) {
  const today = localDay();
  const [base, setBase] = useState(() => ({ y: new Date().getFullYear(), m: new Date().getMonth() }));
  const [sel, setSel] = useState(null);
  const idx = useMemo(() => indexLog(log), [log]);
  const dks = monthKeys(base.y, base.m);
  const sum = useMemo(() => {
    const keys = monthKeys(base.y, base.m);
    return countDays(routines, idx, keys[0], keys[keys.length - 1], routineDay);
  }, [routines, idx, base]);
  const count = { ...sum, folga: sum.folga + sum.off };
  const one = routines.length === 1 ? routines[0] : null;
  const lead = (new Date(base.y, base.m, 1).getDay() + 6) % 7;
  const move = (n) => {
    click();
    setSel(null);
    setBase((b) => {
      const d = new Date(b.y, b.m + n, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  };
  const dayRows = sel ? routines.map((r) => ({ r, s: dayStatus(r, sel, idx, routineDay) })).filter((x) => one || x.s.kind !== 'none') : [];

  return (
    <div className="rt-freq">
      <div className="rt-freq-sum">
        <span>
          <b>{sum.rate === null ? '—' : `${Math.round(sum.rate * 100)}%`}</b>
          <small>{tx('presença no mês')}</small>
        </span>
        <span>
          <b>{sum.min ? fmtHours(sum.min * 60000) : '—'}</b>
          <small>{tx('tempo feito')}</small>
        </span>
        <span>
          <b style={sum.missedMin ? { color: '#ef4444' } : undefined}>{sum.missedMin ? fmtHours(sum.missedMin * 60000) : '—'}</b>
          <small>{tx('horas de falta')}</small>
        </span>
      </div>
      <div className="rt-month-head">
        <button type="button" className="rt-icon-btn" onClick={() => move(-1)} aria-label={tx('Mês anterior')}>
          ‹
        </button>
        <b>
          {tx(MONTHS[base.m])} {base.y}
        </b>
        <button type="button" className="rt-icon-btn" onClick={() => move(1)} aria-label={tx('Próximo mês')}>
          ›
        </button>
      </div>
      <div className="rt-freq-grid">
        {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((w) => (
          <small key={w}>{tx(w)}</small>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`e${i}`} />
        ))}
        {dks.map((dk) => {
          const list = routines.map((r) => ({ r, s: dayStatus(r, dk, idx, routineDay) })).filter((x) => x.s.kind !== 'none');
          const s = one && list.length ? list[0].s : null;
          const kind = s ? s.kind : 'none';
          const mark = s ? KINDS[kind][2] || (s.missed ? `−${shortMin(s.missed)}` : s.min + s.over ? shortMin(s.min + s.over) : '') : '';
          return (
            <button
              key={dk}
              type="button"
              className={`is-${kind} ${dk === today ? 'today' : ''} ${sel === dk ? 'sel' : ''}`}
              style={{ '--k': KINDS[kind][1] }}
              aria-pressed={sel === dk}
              title={one ? tx(KINDS[kind][0]) : list.map((x) => `${x.r.name}: ${tx(KINDS[x.s.kind][0])}`).join('\n')}
              onClick={() => (click(), setSel(sel === dk ? null : dk))}
            >
              <b>{Number(dk.slice(8))}</b>
              {one ? (
                <em>{mark}</em>
              ) : (
                <span className="rt-freq-dots">
                  {list
                    .filter((x) => x.s.kind !== 'next' && x.s.kind !== 'blank')
                    .slice(0, 5)
                    .map((x) => (
                      <i key={x.r.id} style={{ background: KINDS[x.s.kind][1] }} />
                    ))}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="rt-freq-legend">
        {LEGEND.map((k) => (
          <span key={k}>
            <i style={{ background: KINDS[k][1] }} /> {tx(KINDS[k][0])} <b>{count[k]}</b>
          </span>
        ))}
      </p>
      {sel && (
        <div className="rt-freq-day">
          <b>{new Date(`${sel}T12:00`).toLocaleDateString(getLocale(), { weekday: 'long', day: '2-digit', month: 'long' })}</b>
          {!dayRows.length && <p>{tx('Nenhuma rotina neste dia.')}</p>}
          {dayRows.map(({ r, s }) => (
            <div key={r.id}>
              <p>
                <i style={{ background: KINDS[s.kind][1] }} />
                {!one && (
                  <strong>
                    <Emo value={r.emoji} /> {r.name}
                  </strong>
                )}
                <span>
                  {[
                    s.kind === 'just' ? `${tx('Justificado')}: ${tx(reasonOf(s.why).name)}` : tx(KINDS[s.kind][0]),
                    s.min > 0 && tx('rodou {t}', { t: fmtHours(s.min * 60000) }),
                    s.over > 0 && tx('{t} de hora extra', { t: fmtHours(s.over * 60000) }),
                    s.late > 0 && tx('{t} de atraso', { t: fmtHours(s.late * 60000) }),
                    s.missed > 0 && tx('deve {t}', { t: fmtHours(s.missed * 60000) })
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                {s.kind === 'just' && (
                  <button type="button" className="rt-icon-btn" onClick={() => (click(), setJust(r, [sel], null))} title={tx('Tirar a justificativa')} aria-label={tx('Tirar a justificativa')}>
                    <RtIcon name="x" size={12} />
                  </button>
                )}
              </p>
              {(s.kind === 'missed' || s.kind === 'late') && (
                <div className="rt-just-why">
                  <small>{tx('Justificar')}:</small>
                  {JUST_REASONS.map((w) => (
                    <button key={w.id} type="button" onClick={() => (click(), setJust(r, [sel], w.id))}>
                      <RtIcon name={w.icon} size={14} /> {tx(w.name)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
