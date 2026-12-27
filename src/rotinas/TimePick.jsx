// =========================================================
// ESCOLHER A HORA (no lugar do relógio do navegador)
// Um botão com a hora; clicando abre: digitar (8, 830, 14:30), as horas
// do dia, os minutos de 5 em 5 e, no fim da rotina, a duração pronta.
// =========================================================
import React, { useState } from 'react';
import { tx } from '../i18n/index.jsx';
import AnchoredPop from './AnchoredPop.jsx';
import RtIcon from './RtIcon.jsx';
import { hm, parseTime, toMin } from './timeText.js';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const DURATIONS = [30, 60, 120, 180, 240, 360, 480];
const durLabel = (m) => (m < 60 ? `${m}min` : `${m / 60}h`);

/**
 * value 'HH:MM' ou '' · onChange('HH:MM' | '')
 * optional: pode ficar sem hora · from: hora do começo (mostra as durações e trava as horas antes dela)
 * iconOnly: sem hora, mostra só o reloginho
 */
export default function TimePick({ value, onChange, label, title, optional = false, from = null, iconOnly = false, className = '' }) {
  const [anchor, setAnchor] = useState(null);
  const [draft, setDraft] = useState(null); // o que está sendo digitado
  const cur = toMin(value);
  const min = from ? toMin(from) : null;
  const allowed = (t) => t !== null && t !== min;
  const close = () => {
    setAnchor(null);
    setDraft(null);
  };
  const pick = (t) => {
    if (!allowed(t)) return;
    setDraft(null);
    onChange(hm(t));
  };
  const h = cur === null ? null : Math.floor(cur / 60);
  const m = cur === null ? null : cur % 60;
  // mudou a hora: mantém os minutos (se ainda valer; senão o primeiro minuto que vale)
  const pickHour = (x) => {
    const same = x * 60 + (m || 0);
    pick(allowed(same) ? same : MINUTES.map((k) => x * 60 + k).find(allowed) ?? null);
  };
  const typed = draft === null ? null : parseTime(draft);
  const bad = draft !== null && draft.trim() !== '' && !allowed(typed);
  const enter = () => {
    if (draft === null) return close();
    if (!draft.trim() && optional) {
      onChange('');
      return close();
    }
    if (bad || typed === null) return undefined;
    onChange(hm(typed));
    return close();
  };
  return (
    <>
      <button
        type="button"
        className={`rt-time ${anchor ? 'is-open' : ''} ${value ? '' : 'is-empty'} ${iconOnly ? 'is-mini' : ''} ${className}`}
        aria-haspopup="dialog"
        aria-expanded={Boolean(anchor)}
        aria-label={`${label}${value ? `: ${value}` : ''}`}
        title={title || label}
        onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}
      >
        {(!iconOnly || !value) && <RtIcon name="clock" size={14} />}
        {value || (iconOnly ? null : tx('Sem hora'))}
      </button>
      {anchor && (
        <AnchoredPop anchor={anchor} className="rt-time-pop" width={286} onClose={close}>
          <div className="rt-time-head">
            <b>{label}</b>
            <input
              autoFocus={typeof matchMedia === 'function' && matchMedia('(hover: hover)').matches}
              className={bad ? 'is-bad' : ''}
              value={draft ?? value ?? ''}
              placeholder="14:30"
              inputMode="numeric"
              maxLength={5}
              aria-label={tx('Digite a hora')}
              aria-invalid={bad}
              onFocus={(e) => e.target.select()}
              onChange={(e) => {
                setDraft(e.target.value);
                // digitou uma hora completa: já vale
                const t = parseTime(e.target.value);
                if (/^\d{2}:?\d{2}$/.test(e.target.value.trim()) && allowed(t)) onChange(hm(t));
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                enter();
              }}
            />
          </div>
          {bad && <p className="rt-time-bad">{typed !== null && min !== null ? tx('Precisa ser diferente de {t}', { t: from }) : tx('Escreva como 8, 830 ou 14:30')}</p>}
          {min !== null && (
            <>
              <p className="rt-time-note">{tx('Antes de {t}: termina no dia seguinte', { t: from })}</p>
              <small>{tx('Duração')}</small>
              <div className="rt-time-durs">
                {DURATIONS.map((d) => (
                  <button key={d} type="button" className={cur === (min + d) % 1440 ? 'on' : ''} onClick={() => (pick((min + d) % 1440), close())}>
                    {durLabel(d)}
                  </button>
                ))}
              </div>
            </>
          )}
          <small>{tx('Hora')}</small>
          <div className="rt-time-grid is-hours">
            {HOURS.map((x) => (
              <button key={x} type="button" className={h === x ? 'on' : ''} disabled={!allowed(x * 60 + 55)} onClick={() => pickHour(x)}>
                {String(x).padStart(2, '0')}
              </button>
            ))}
          </div>
          <small>{tx('Minutos')}</small>
          <div className="rt-time-grid">
            {MINUTES.map((x) => (
              <button key={x} type="button" className={m === x ? 'on' : ''} disabled={h === null || !allowed(h * 60 + x)} onClick={() => (pick(h * 60 + x), close())}>
                {String(x).padStart(2, '0')}
              </button>
            ))}
          </div>
          <div className="rt-time-foot">
            {optional && value ? (
              <button type="button" className="rt-btn" onClick={() => (onChange(''), close())}>
                {tx('Tirar a hora')}
              </button>
            ) : (
              <span />
            )}
            <button type="button" className="rt-btn primary" disabled={bad} onClick={enter}>
              <RtIcon name="check" size={13} /> {tx('Pronto')}
            </button>
          </div>
        </AnchoredPop>
      )}
    </>
  );
}
