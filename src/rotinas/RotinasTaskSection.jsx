// =========================================================
// ⏱️ AS ROTINAS DENTRO DAS TAREFAS
// Na aba "Rotinas" das Tarefas: o checklist de hoje de cada rotina (a
// "Parte da rotina"). Marcar aqui marca na rotina (e o contrário).
// =========================================================
import React, { useMemo } from 'react';
import { tx } from '../i18n/index.jsx';
import { getActiveProfileId } from '../shared/activeProfile.js';
import { markHabit } from '../modes/organizador/habits.js';
import Emo from '../shared/Emo.jsx';
import { answeredToday, clearToday, isToday, itemsOn, logAnswer, openRoutine, routineDay, statusOf, useRotinas } from './rotinasStore.js';
import { itemInfo, readSources } from './rotinasItems.js';
import RtIcon from './RtIcon.jsx';

/** itens de hoje das rotinas: [{ r, items: [{ it, info, done }] }] */
export function useRotinaTasksToday() {
  const { data, log } = useRotinas();
  return useMemo(() => {
    const src = readSources(getActiveProfileId());
    return data.routines
      .filter((r) => !r.disabled && isToday(r))
      .map((r) => ({
        r,
        items: itemsOn(r).map((it) => {
          const info = itemInfo(it, src, routineDay(r));
          const ans = answeredToday(r.id, it.id);
          const last = ans[ans.length - 1];
          return { it, info, done: info.done === true || Boolean(last && last.ans === 'sim') };
        })
      }))
      .filter((g) => g.items.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- log muda quando marca
  }, [data, log]);
}

/** onlyRid: só uma rotina (preview de Tarefas: um grupo por vez) */
export default function RotinasTaskSection({ playSound, onlyRid = null, compact = false }) {
  const groups = useRotinaTasksToday().filter((g) => !onlyRid || g.r.id === onlyRid);
  if (!groups.length) return null;
  const toggle = (r, x) => {
    if (x.done) {
      if (playSound) playSound('click');
      clearToday(r.id, x.it.id);
      return;
    }
    if (playSound) playSound('train');
    logAnswer({ rid: r.id, rname: r.name, itemId: x.it.id, label: x.info.label, type: x.it.type, ans: 'sim', checked: true });
    if (x.it.type === 'habit' && x.it.ref) markHabit(getActiveProfileId(), x.it.ref, `Rotina: ${r.name}`, routineDay(r));
  };
  // compacto (preview de Tarefas): linhas iguais às das tarefas, com o nome da rotina embaixo
  if (compact)
    return groups.flatMap(({ r, items }) =>
      items.map((x) => (
        <div key={`${r.id}${x.it.id}`} className={`ts-row ${x.done ? 'is-done' : ''}`} style={{ '--c': r.color }}>
          <button type="button" className="ts-check" disabled={x.info.missing} onClick={() => toggle(r, x)} title={x.done ? tx('Desmarcar') : tx('Feito hoje')}>
            {x.done ? '✓' : ''}
          </button>
          <button type="button" className="ts-title" onClick={() => openRoutine(r.id)} title={tx('Abrir nas Rotinas')}>
            <span>
              {x.info.icon ? <Emo value={x.info.icon} /> : null} {x.info.label}
            </span>
            <small>
              <Emo value={r.emoji} /> {r.name}
              {x.it.time ? ` · ${x.it.time}` : ''}
            </small>
          </button>
        </div>
      ))
    );
  return groups.map(({ r, items }) => {
    const done = items.filter((x) => x.done).length;
    const st = statusOf(r).status;
    return (
      <div key={r.id} className="ck2-section ck2-rotina" style={{ '--ck-list': r.color }}>
        <span className="ck2-section-title">
          <Emo value={r.emoji} /> {r.name} · {done}/{items.length}
          <small className="ck2-rotina-time">
            {r.start}–{r.end}
            {st === 'running' ? ` · ${tx('rodando')}` : st === 'paused' ? ` · ${tx('pausada')}` : ''}
          </small>
          <button type="button" className="ck2-rotina-open" onClick={() => openRoutine(r.id)} title={tx('Abrir nas Rotinas')}>
            <RtIcon name="open" size={13} />
          </button>
        </span>
        {items.map((x) => (
          <div key={x.it.id} className={`ck-task ck2-habit ${x.done ? 'done' : ''}`} style={{ '--ck-list': r.color }}>
            <button type="button" className={`ck-check ${x.done ? 'checked' : ''}`} disabled={x.info.missing} onClick={() => toggle(r, x)} title={x.done ? tx('Desmarcar') : tx('Feito hoje')}>
              {x.done ? '✓' : ''}
            </button>
            <div className="ck-task-body" onClick={() => !x.info.missing && toggle(r, x)}>
              <span className="ck-task-title">
                {x.info.icon ? <Emo value={x.info.icon} /> : <RtIcon name={x.it.type} size={13} />} {x.info.label}
              </span>
              <div className="ck-chips">
                <span className="ck-chip list">{tx('Parte da rotina')}</span>
                {x.it.time && <span className="ck-chip">{x.it.time}</span>}
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  });
}
