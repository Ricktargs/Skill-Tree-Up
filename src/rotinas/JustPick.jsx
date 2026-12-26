// =========================================================
// J: JUSTIFICATIVA. Escolha o(s) dia(s) e o motivo: o dia não deve nada
// =========================================================
import React, { useState } from 'react';
import { tx } from '../i18n/index.jsx';
import RtIcon from './RtIcon.jsx';
import { JUST_REASONS, reasonOf } from './faltas.js';
import { fmtHours, getRotinas, localDay, missedOf, setJust, uniqueDelays } from './rotinasStore.js';

const short = (dk) => `${dk.slice(8)}/${dk.slice(5, 7)}${dk.slice(0, 4) === localDay().slice(0, 4) ? '' : `/${dk.slice(0, 4)}`}`;

export default function JustPick({ r, click }) {
  const today = localDay();
  const { log } = getRotinas();
  const [sel, setSel] = useState([]);
  // os dias que devem alguma coisa: faltas e atrasos
  const owing = new Map();
  uniqueDelays(log).forEach((a) => a.rid === r.id && !a.missed && a.delayMin > 0 && owing.set(a.date, { dk: a.date, min: a.delayMin, late: true }));
  missedOf(log).forEach((a) => a.rid === r.id && owing.set(a.date, { dk: a.date, min: a.delayMin || 0 }));
  const days = [...owing.values()].sort((a, b) => b.dk.localeCompare(a.dk)).slice(0, 21);
  sel.forEach((dk) => !owing.has(dk) && days.push({ dk, min: 0 }));
  const done = Object.entries(r.justDates || {}).sort((a, b) => b[0].localeCompare(a[0]));
  const toggle = (dk) => {
    click();
    setSel((s) => (s.includes(dk) ? s.filter((x) => x !== dk) : [...s, dk]));
  };
  return (
    <div className="rt-just">
      <p>{tx('Escolha o(s) dia(s) e depois o motivo. O dia justificado não fica devendo nada.')}</p>
      <div className="rt-folga-days">
        {days.map((x) => (
          <button key={x.dk} type="button" className={sel.includes(x.dk) ? 'on is-j' : ''} aria-pressed={sel.includes(x.dk)} onClick={() => toggle(x.dk)}>
            <small>{x.dk === today ? tx('hoje') : x.late ? tx('atraso') : x.min ? tx('falta') : tx('dia')}</small>
            <b>{short(x.dk)}</b>
            {x.min > 0 && <small>{fmtHours(x.min * 60000)}</small>}
          </button>
        ))}
        <label className="rt-just-date">
          <small>{days.length ? tx('Outro dia') : tx('Escolha o dia')}</small>
          <input type="date" value="" onChange={(e) => /^2\d{3}-/.test(e.target.value) && !sel.includes(e.target.value) && toggle(e.target.value)} />
        </label>
      </div>
      <div className="rt-just-why">
        {JUST_REASONS.map((w) => (
          <button
            key={w.id}
            type="button"
            disabled={!sel.length}
            title={sel.length ? tx('Justificar {n} dia(s)', { n: sel.length }) : tx('Escolha um dia primeiro')}
            onClick={() => {
              click();
              setJust(r, sel, w.id);
              setSel([]);
            }}
          >
            <RtIcon name={w.icon} size={15} /> {tx(w.name)}
          </button>
        ))}
      </div>
      {done.length > 0 && (
        <div className="rt-ferias-list is-j">
          {done.map(([dk, j]) => (
            <span key={dk}>
              <b className="rt-folga-badge is-j">J</b>
              {short(dk)} · {tx(reasonOf(j.why).name)}
              <button type="button" onClick={() => (click(), setJust(r, [dk], null))} title={tx('Tirar a justificativa')} aria-label={tx('Tirar a justificativa')}>
                <RtIcon name="x" size={11} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
