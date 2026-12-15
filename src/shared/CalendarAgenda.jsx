// =========================================================
// 🗓️ AGENDA AO LADO DO CALENDÁRIO (setinha ao lado do mini calendário)
// Um painel compacto que vai do topo do calendário até o fim da coluna,
// com tudo o que o Organizador tem: Hoje, depois a Semana, depois o Mês.
// Eventos, blocos de horário e tarefas com prazo, cada um na sua cor.
// Clicar num dia abre o Organizador nele. Clicar fora ou Esc fecha.
// =========================================================
import React, { useEffect, useRef } from 'react';
import { tx } from '../i18n/index.jsx';
import { openOrganizadorAt } from './organizadorPanel.js';
import { sfx } from '../modes/arvore/lib/sound.js';
import { MONTHS, WD_SHORT, addDays, blocksOn, colorOf, eventsOn, fmtMin, isHidden, parseHM, startOfWeek, tasksOn } from '../modes/organizador/store.js';

/** Tudo o que tem num dia, na ordem do horário. `onlyDated`: sem os blocos que repetem toda semana. */
export function dayItems(data, tasks, dk, onlyDated = false) {
  const out = [];
  blocksOn(data, dk)
    .filter((b) => !isHidden(data, b) && !(onlyDated && b.repeat === 'weekly'))
    .forEach((b) => out.push({ key: `b${b.id}`, min: b.start, time: `${fmtMin(b.start)}–${fmtMin(b.end)}`, title: `${b.emoji ? `${b.emoji} ` : ''}${b.title || ''}`, color: colorOf(data, b) }));
  eventsOn(data, dk)
    .filter((e) => !isHidden(data, e))
    .forEach((e) => {
      const m = parseHM(e.time);
      out.push({ key: `e${e.id}`, min: m === null ? -1 : m, time: e.time || tx('dia todo'), title: `${e.emoji ? `${e.emoji} ` : ''}${e.title || tx('Evento')}`, color: colorOf(data, e) });
    });
  (tasks ? tasksOn(tasks, dk) : [])
    .filter((t) => !(onlyDated && t.isRecurring))
    .forEach((t) => {
      const m = parseHM(t.dueTime);
      out.push({ key: `t${t.listId}${t.id}`, min: m === null ? 2000 : m, time: t.dueTime || '', title: t.title || tx('Tarefa'), color: 'var(--theme-accent, #38bdf8)', task: true, done: Boolean(t.completed) });
    });
  return out.sort((a, b) => a.min - b.min);
}

const Row = ({ it }) => (
  <span className={`ag-item ${it.done ? 'is-done' : ''}`} style={{ '--c': it.color }}>
    <i aria-hidden="true" className={it.task ? 'is-task' : ''} />
    {it.time && <em>{it.time}</em>}
    <span>{it.title}</span>
  </span>
);

export default function CalendarAgenda({ data, tasks, today, weekStart, onClose }) {
  const ref = useRef(null);
  // clicar fora (menos na setinha) ou Esc fecha
  useEffect(() => {
    const down = (e) => {
      if (ref.current && !ref.current.contains(e.target) && !e.target.closest('.tl-cal-agenda-btn')) onClose();
    };
    const key = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('keydown', key);
    };
  }, [onClose]);

  const go = (dk) => {
    sfx.play('tick');
    openOrganizadorAt('month', dk);
  };
  const todayItems = dayItems(data, tasks, today);
  const week = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(today, weekStart), i));
  const d = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0);
  const monthDays = Array.from({ length: d.getDate() }, (_, i) => `${today.slice(0, 8)}${String(i + 1).padStart(2, '0')}`);
  const monthRows = monthDays.map((dk) => [dk, dayItems(data, tasks, dk, true)]).filter(([, its]) => its.length);
  const wd = (dk) => WD_SHORT[new Date(Number(dk.slice(0, 4)), Number(dk.slice(5, 7)) - 1, Number(dk.slice(8))).getDay()];

  return (
    <aside ref={ref} className="tl-agenda" aria-label={tx('Agenda')}>
      <section className="ag-sec">
        <h4>
          {tx('Hoje')} <small>{`${wd(today)}, ${Number(today.slice(8))}`}</small>
        </h4>
        {todayItems.length ? (
          <div className="ag-list">
            {todayItems.map((it) => (
              <button key={it.key} type="button" className="ag-row" onClick={() => go(today)}>
                <Row it={it} />
              </button>
            ))}
          </div>
        ) : (
          <p className="ag-empty">{tx('Nada marcado para hoje.')}</p>
        )}
      </section>

      <section className="ag-sec">
        <h4>{tx('Semana')}</h4>
        <div className="ag-week">
          {week.map((dk) => {
            const its = dayItems(data, tasks, dk);
            return (
              <button key={dk} type="button" className={`ag-day ${dk === today ? 'is-today' : ''}`} onClick={() => go(dk)}>
                <b>
                  {tx(wd(dk))} <span>{Number(dk.slice(8))}</span>
                </b>
                <span className="ag-day-items">
                  {its.length ? its.slice(0, 2).map((it) => <Row key={it.key} it={it} />) : <span className="ag-none">—</span>}
                  {its.length > 2 && <small>+{its.length - 2}</small>}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="ag-sec">
        <h4>{tx(MONTHS[Number(today.slice(5, 7)) - 1])}</h4>
        {monthRows.length ? (
          <div className="ag-list">
            {monthRows.map(([dk, its]) => (
              <button key={dk} type="button" className={`ag-mrow ${dk < today ? 'is-past' : ''} ${dk === today ? 'is-today' : ''}`} onClick={() => go(dk)}>
                <b>{Number(dk.slice(8))}</b>
                <span className="ag-day-items">
                  {its.slice(0, 2).map((it) => (
                    <Row key={it.key} it={{ ...it, time: '' }} />
                  ))}
                  {its.length > 2 && <small>+{its.length - 2}</small>}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="ag-empty">{tx('Nenhum evento neste mês.')}</p>
        )}
      </section>
    </aside>
  );
}
