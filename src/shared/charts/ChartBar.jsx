// =========================================================
// BARRINHA EM CIMA DO GRÁFICO (na nota e no Quadro Digital):
// Vertical · Horizontal · Datas · Editar. Na Planilha de Rotinas: Semana · Mês.
// =========================================================
import React, { useEffect, useRef, useState } from 'react';
import { orientOf } from './chartCore.js';
import { dateLabel } from './chartDates.js';
import DatePick from './ChartDates.jsx';
import RtIcon from '../../rotinas/RtIcon.jsx';
import './charts.css';
import { tx } from '../../i18n/index.jsx';

/**
 * sheet: 'week' | 'month' quando é a Planilha de Rotinas (senão, model é o gráfico)
 * inside(node): o mouse foi para dentro do próprio gráfico? (aí a barrinha fica)
 * onHold(true): a janelinha de datas está aberta, não esconder
 */
export default function ChartBar({ model, sheet = null, style, top = 0, busy = false, inside, onTurn, onMode, onDate, onEdit, onClose, onHold, children }) {
  const [dates, setDates] = useState(false);
  const ref = useRef(null);
  const live = useRef({});
  useEffect(() => {
    live.current = { onClose, onHold };
  });
  // janelinha de datas aberta: a barrinha fica; clicar fora ou Esc fecha
  useEffect(() => {
    live.current.onHold(dates);
    if (!dates) return undefined;
    const away = (e) => ref.current && !ref.current.contains(e.target) && live.current.onClose();
    const esc = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setDates(false);
    };
    document.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', esc, true);
    return () => {
      live.current.onHold(false);
      document.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', esc, true);
    };
  }, [dates]);
  const now = sheet ? null : orientOf(model);
  const choice = sheet
    ? [
        ['week', 'table', 'Semana'],
        ['month', 'calendar', 'Mês']
      ]
    : [
        ['v', 'vertical', 'Vertical'],
        ['h', 'horizontal', 'Horizontal']
      ];
  const current = sheet || now;
  return (
    <div
      ref={ref}
      className="nr-chart-bar"
      style={style}
      onMouseDown={(e) => e.preventDefault()}
      onMouseLeave={(e) => {
        if (!dates && !busy && !(e.relatedTarget instanceof Node && inside(e.relatedTarget))) onClose();
      }}
    >
      {choice.map(([id, icon, name]) => (
        <button key={id} type="button" className={current === id ? 'on' : ''} aria-pressed={current === id} onClick={() => current !== id && (sheet ? onMode : onTurn)(id)}>
          <RtIcon name={icon} size={13} /> {name}
        </button>
      ))}
      {!sheet && (
        <>
          <button type="button" className={dates || model.date ? 'on' : ''} aria-haspopup="dialog" aria-expanded={dates} onClick={() => setDates((v) => !v)} title={tx('Ver os dados de uma semana, mês ou ano')}>
            <RtIcon name="calendar" size={13} /> {model.date ? tx(dateLabel(model.date)) : tx('Datas')}
          </button>
          {dates && (
            // abre para baixo; sem espaço embaixo, para cima
            <div className={`nr-chart-dates ${top > window.innerHeight - 330 ? 'is-up' : ''}`} role="dialog" aria-label={tx('Datas do gráfico')}>
              <DatePick m={model} onPick={onDate} />
            </div>
          )}
          <button type="button" onClick={onEdit}>
            <RtIcon name="activity" size={13} /> {tx('Editar')}
          </button>
        </>
      )}
      {children}
    </div>
  );
}
