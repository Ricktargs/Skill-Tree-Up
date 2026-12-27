// =========================================================
// 🗓️ MÊS — calendário com eventos, tarefas e o tempo planejado
// Clique num dia para ver a agenda dele · duplo clique cria evento
// · arraste o evento para outro dia.
// =========================================================
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { WD_SHORT, addDays, blocksOn, catOf, colorOf, dayLabel, eventsOn, fmtDur, fmtMin, isHidden, startOfMonth, startOfWeek, tasksOn, todayKey, uid } from './store.js';
import { daysBetween, parseDateKey } from '../../atualizacao2_0/TaskUpdate.js';
import { TaskChip } from './Editors.jsx';
import { billsOn, debtsOn, fmtBRL, invoicesOn } from './money.js';
import { bridgeActions, useAppData } from '../../shared/appBridge.js';
import { askText } from '../../shared/Dialog.jsx';
import { openRoutine, routinesOn, useRotinas } from '../../rotinas/rotinasStore.js';
import Emo from '../../shared/Emo.jsx';
import { tx, getLocale } from '../../i18n/index.jsx';

export default function MonthView({ data, update, tasks, cursor, sel, setSel, onEditEvent, onEditBlock, onOpenTasks, onGoWeek, isMobile }) {
  const rotinas = useRotinas().data; // ⏱️ as Rotinas aparecem no mês
  const p = data.prefs;
  const ms = startOfMonth(cursor);
  const gs = startOfWeek(ms, p.weekStart);
  const cells = useMemo(() => Array.from({ length: 42 }, (_, i) => addDays(gs, i)), [gs]);
  const month = ms.slice(0, 7);
  const today = todayKey();
  const [over, setOver] = useState(null);
  // arrastar evento para outro dia (ponteiro: funciona no mouse e no toque)
  const [dragEv, setDragEv] = useState(null);
  const dragRef = useRef(null);
  dragRef.current = dragEv;
  useEffect(() => {
    if (!dragEv) return undefined;
    const cellAt = (e) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const c = el && el.closest('.og-mcell');
      return c ? c.dataset.dk : null;
    };
    const move = (e) => {
      const d = dragRef.current;
      if (!d) return;
      if (!d.moved && Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) < 6) return;
      if (!d.moved) setDragEv({ ...d, moved: true });
      setOver(cellAt(e));
    };
    const up = (e) => {
      const d = dragRef.current;
      setDragEv(null);
      setOver(null);
      if (!d) return;
      if (!d.moved) {
        onEditEvent({ draft: d.ev, isNew: false }, { x: e.clientX, y: e.clientY });
        return;
      }
      const dk = cellAt(e);
      if (dk && dk !== d.from) moveEvent(d.ev.id, d.from, dk);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(dragEv)]);

  // move pela diferença de dias (num evento que repete, a série toda anda junto)
  const moveEvent = (id, fromDk, dk) =>
    update((x) => ({
      ...x,
      events: x.events.map((ev) => {
        if (ev.id !== id) return ev;
        const delta = daysBetween(fromDk, dk);
        return { ...ev, date: addDays(ev.date, delta), ...(ev.end ? { end: addDays(ev.end, delta) } : {}) };
      })
    }));

  const newEvent = (dk, e) => onEditEvent({ draft: { id: uid('e'), date: dk }, isNew: true }, { x: e.clientX, y: e.clientY });

  return (
    <div className={`og-month ${!isMobile ? 'with-side' : ''}`}>
      <div className="og-month-main">
        <div className="og-mhead">
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i}>{tx(WD_SHORT[(i + p.weekStart) % 7])}</span>
          ))}
        </div>
        <div className="og-mgrid">
          {cells.map((dk) => {
            const d = parseDateKey(dk);
            const evs = p.showEvents ? eventsOn(data, dk).filter((ev) => !isHidden(data, ev)) : [];
            const tks = p.showTasks ? tasksOn(tasks, dk) : [];
            const bl = blocksOn(data, dk).filter((b) => !isHidden(data, b));
            const mins = bl.reduce((s, b) => s + Math.max(0, b.end - b.start), 0);
            const cats = [...new Set(bl.map((b) => colorOf(data, b)))].slice(0, 5);
            const bills = [...billsOn(data.money, dk), ...debtsOn(data.money, dk).map((d) => ({ bill: { id: d.id, title: `📕 ${d.title}`, amount: d.amount, type: 'out' }, paid: Boolean(d.paidTxId) }))];
            const invs = invoicesOn(data.money, dk);
            const list = [...routinesOn(rotinas.routines, dk).map((x) => ({ k: 'r', x })), ...evs.map((ev) => ({ k: 'e', ev })), ...invs.map((iv) => ({ k: 'i', iv })), ...bills.map((b) => ({ k: 'b', b })), ...tks.map((t) => ({ k: 't', t }))];
            const MAX = isMobile ? 1 : 3;
            const wkend = d.getDay() === 0 || d.getDay() === 6;
            return (
              <div
                key={dk}
                className={`og-mcell ${dk.slice(0, 7) !== month ? 'out' : ''} ${dk === today ? 'today' : ''} ${dk === sel ? 'sel' : ''} ${wkend ? 'wkend' : ''} ${over === dk ? 'over' : ''}`}
                onClick={() => setSel(dk)}
                onDoubleClick={(e) => newEvent(dk, e)}
                data-dk={dk}
              >
                <div className="og-mday">
                  <b>{d.getDate()}</b>
                  {mins > 0 && (
                    <span className="og-mdots" title={tx('{mins} planejados', { mins: fmtDur(mins) })}>
                      {cats.map((c) => (
                        <i key={c} style={{ background: c }} />
                      ))}
                      <small>{fmtDur(mins)}</small>
                    </span>
                  )}
                </div>
                {list.slice(0, MAX).map((x) =>
                  x.k === 'r' ? (
                    <button
                      key={`rt_${x.x.r.id}`}
                      type="button"
                      className="og-chip ev og-chip-routine"
                      style={{ '--c': x.x.r.color }}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        openRoutine(x.x.r.id);
                      }}
                      onDoubleClick={(e) => e.stopPropagation()}
                      title={tx('Rotina: {name} · {start}–{end}', { name: x.x.r.name, start: x.x.r.start, end: x.x.r.end })}
                    >
                      <Emo value={x.x.r.emoji} /> <em>{x.x.r.start}</em> {x.x.r.name}
                    </button>
                  ) : x.k === 'i' ? (
                    <span key={`${x.iv.card.id}_${x.iv.inv}`} className={`og-chip bill invoice ${x.iv.left === 0 ? 'done' : ''}`} title={tx('Fatura {name} · {v2} (pague na aba 💰 Dinheiro)', { name: x.iv.card.name, v2: fmtBRL(x.iv.total) })}>
                      💳 {x.iv.card.name} <em>{fmtBRL(x.iv.total)}</em>
                    </span>
                  ) : x.k === 'b' ? (
                    <span key={x.b.bill.id} className={`og-chip bill ${x.b.paid ? 'done' : ''} ${x.b.bill.type === 'in' ? 'in' : ''}`} title={tx('Conta fixa · {v1} (marque na aba 💰 Dinheiro)', { v1: fmtBRL(x.b.bill.amount) })}>
                      {x.b.paid ? '✓' : '🧾'} {x.b.bill.title} <em>{fmtBRL(x.b.bill.amount)}</em>
                    </span>
                  ) : x.k === 'e' ? (
                    <button
                      key={x.ev.id}
                      type="button"
                      className={`og-chip ev ${dragEv && dragEv.moved && dragEv.ev.id === x.ev.id ? 'dragging' : ''}`}
                      style={{ '--c': colorOf(data, x.ev) }}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.stopPropagation();
                        setDragEv({ ev: x.ev, from: dk, x: e.clientX, y: e.clientY, moved: false });
                      }}
                      onClick={(e) => e.stopPropagation()}
                      onDoubleClick={(e) => e.stopPropagation()}
                      title={x.ev.notes || x.ev.title}
                    >
                      {x.ev.emoji || (catOf(data, x.ev.catId) || {}).emoji || '📌'} {x.ev.time && <em>{x.ev.time}</em>} {x.ev.title}
                    </button>
                  ) : (
                    <TaskChip key={x.t.id} t={x.t} dk={dk} />
                  )
                )}
                {list.length > MAX && <small className="og-more-n">+{list.length - MAX} {tx('mais')}</small>}
              </div>
            );
          })}
        </div>
      </div>
      {!isMobile && <DayAgenda data={data} tasks={tasks} dk={sel} onEditEvent={onEditEvent} onEditBlock={onEditBlock} onOpenTasks={onOpenTasks} onGoWeek={onGoWeek} newEvent={newEvent} />}
      {isMobile && sel && (
        <div className="og-mobile-agenda">
          <DayAgenda data={data} tasks={tasks} dk={sel} onEditEvent={onEditEvent} onEditBlock={onEditBlock} onOpenTasks={onOpenTasks} onGoWeek={onGoWeek} newEvent={newEvent} />
        </div>
      )}
    </div>
  );
}

export function DayAgenda({ data, tasks, dk, onEditEvent, onEditBlock, onOpenTasks, onGoWeek, newEvent }) {
  const { missions } = useAppData(); // hook antes do "return"
  const rotinas = useRotinas().data;
  if (!dk) return null;
  const evs = eventsOn(data, dk);
  const tks = tasksOn(tasks, dk);
  const bl = blocksOn(data, dk).sort((a, b) => a.start - b.start);
  const rts = routinesOn(rotinas.routines, dk);
  const today = todayKey();
  const diff = daysBetween(today, dk);
  const rel = diff === 0 ? tx('Hoje') : diff === 1 ? tx('Amanhã') : diff === -1 ? tx('Ontem') : null;
  const isToday = diff === 0;
  const dayBills = [
    ...invoicesOn(data.money, dk).map((iv) => ({ bill: { id: `${iv.card.id}_${iv.inv}`, title: tx('Fatura {name}', { name: iv.card.name }), amount: iv.total, type: 'out' }, paid: iv.left === 0 })),
    ...billsOn(data.money, dk),
    ...debtsOn(data.money, dk).map((d) => ({ bill: { id: d.id, title: `📕 ${d.title}`, amount: d.amount, type: 'out' }, paid: Boolean(d.paidTxId) }))
  ];
  const empty = !rts.length && !evs.length && !tks.length && !bl.length && !dayBills.length && !(isToday && missions.length);
  const newTask = async () => {
    const title = await askText({ title: tx('Nova tarefa'), message: tx('Vai para as Tarefas com a data de {v1}.', { v1: parseDateKey(dk).toLocaleDateString(getLocale()) }), placeholder: tx('Nome da tarefa'), yes: tx('Criar') });
    if (title && title.trim() && bridgeActions.addTask) bridgeActions.addTask(title.trim(), { dueDate: dk });
  };
  return (
    <aside className="og-side og-agenda">
      <h3 className="og-agenda-title">
        {rel && <em>{rel}</em>}
        {dayLabel(dk)}
      </h3>
      <div className="og-agenda-btns">
        <button type="button" onClick={(e) => newEvent(dk, e)}>
          {tx('＋ Evento')}
        </button>
        {bridgeActions.addTask && (
          <button type="button" onClick={newTask}>
            {tx('＋ Tarefa')}
          </button>
        )}
        <button type="button" onClick={() => onGoWeek(dk)}>
          {tx('Semana →')}
        </button>
      </div>
      {empty && <p className="og-muted">{tx('Nada marcado. Dê dois cliques num dia para criar um evento.')}</p>}
      {evs.length > 0 && (
        <section>
          <h4>{tx('Eventos')}</h4>
          {evs.map((ev) => (
            <button key={ev.id} type="button" className="og-ag-row" style={{ '--c': colorOf(data, ev) }} onClick={(e) => onEditEvent({ draft: ev, isNew: false }, { x: e.clientX, y: e.clientY })}>
              <span className="og-ag-emo">{ev.emoji || (catOf(data, ev.catId) || {}).emoji || '📌'}</span>
              <span className="og-ag-txt">
                <b>{ev.title}</b>
                <small>
                  {ev.time || tx('Dia todo')}
                  {ev.repeat && ev.repeat !== 'none' ? ` · ${{ weekly: tx('toda semana'), monthly: tx('todo mês'), yearly: tx('todo ano') }[ev.repeat]}` : ''}
                  {ev.end ? tx(' · até {v1}', { v1: parseDateKey(ev.end).toLocaleDateString(getLocale()) }) : ''}
                </small>
              </span>
            </button>
          ))}
        </section>
      )}
      {dayBills.length > 0 && (
        <section>
          <h4>{tx('Contas fixas')}</h4>
          {dayBills.map((x) => (
            <span key={x.bill.id} className={`og-ag-row bill ${x.paid ? 'done' : ''}`}>
              <span className="og-ag-emo">{x.paid ? '✓' : '🧾'}</span>
              <span className="og-ag-txt">
                <b>{x.bill.title}</b>
                <small>
                  {fmtBRL(x.bill.amount)} · {x.paid ? (x.bill.type === 'in' ? tx('recebida') : tx('paga')) : x.bill.type === 'in' ? tx('a receber') : tx('a pagar')}
                </small>
              </span>
            </span>
          ))}
        </section>
      )}
      {tks.length > 0 && (
        <section>
          <h4>{tx('Tarefas')}</h4>
          {tks.map((t) => (
            <TaskChip key={t.id} t={t} dk={dk} row />
          ))}
        </section>
      )}
      {isToday && missions.length > 0 && (
        <section>
          <h4>
            {tx('Missões do dia ·')} {missions.filter((m) => m.completed).length}/{missions.length}
          </h4>
          {missions.map((m) => (
            <span key={m.id} className={`og-ag-row og-task-row mission ${m.completed ? 'done' : ''}`}>
              <button
                type="button"
                className="og-tcheck"
                disabled={m.completed}
                onClick={() => bridgeActions.completeMission && bridgeActions.completeMission(m.id)}
                title={m.completed ? tx('Concluída') : tx('Concluir (+{v1} 💎)', { v1: m.rewardDiamonds || 1 })}
              >
                {m.completed ? '☑' : '☐'}
              </button>
              <button type="button" className="og-ttext" onClick={() => bridgeActions.openMissions && bridgeActions.openMissions()}>
                <span className="og-ag-txt">
                  <b>{m.text}</b>
                  <small>
                    {m.skillName} · {m.rewardDiamonds || 1} 💎
                  </small>
                </span>
              </button>
            </span>
          ))}
        </section>
      )}
      {rts.length > 0 && (
        <section>
          <h4>{tx('Rotinas')}</h4>
          {rts.map(({ r }) => (
            <button key={r.id} type="button" className="og-ag-row" style={{ '--c': r.color }} onClick={() => openRoutine(r.id)} title={tx('Abrir nas Rotinas')}>
              <span className="og-ag-emo">
                <Emo value={r.emoji} />
              </span>
              <span className="og-ag-txt">
                <b>{r.name}</b>
                <small>
                  {r.start}–{r.end} · {(r.items || []).length} {tx('item(ns)')}
                </small>
              </span>
            </button>
          ))}
        </section>
      )}
      {bl.length > 0 && (
        <section>
          <h4>{tx('Rotina do dia ·')} {fmtDur(bl.reduce((s, b) => s + b.end - b.start, 0))}</h4>
          {bl.map((b) => {
            const cat = catOf(data, b.catId);
            const done = Boolean((b.done || {})[dk]);
            return (
              <button key={b.id} type="button" className={`og-ag-row ${done ? 'done' : ''}`} style={{ '--c': colorOf(data, b) }} onClick={(e) => onEditBlock({ draft: b, dk, isNew: false }, { x: e.clientX, y: e.clientY })}>
                <span className="og-ag-emo">{b.emoji || (cat && cat.emoji) || '•'}</span>
                <span className="og-ag-txt">
                  <b>{b.title}</b>
                  <small>
                    {fmtMin(b.start)}–{fmtMin(b.end)}
                    {done ? tx(' · feito ✓') : ''}
                  </small>
                </span>
              </button>
            );
          })}
        </section>
      )}
    </aside>
  );
}

// =========================================================
// 📆 ANO — os 12 meses de uma vez (e de qualquer ano, pelas setas)
// Cada dia mostra pontinhos do que tem (eventos, contas, tarefas).
// Clique no nome do mês para abrir ele · clique num dia: marcar algo
// nele ou abrir a agenda do dia.
// =========================================================
export function YearView({ data, tasks, cursor, onOpenMonth, onDayMenu }) {
  const p = data.prefs;
  const year = Number(cursor.slice(0, 4));
  const today = todayKey();
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
  const totals = useMemo(() => {
    const t = {};
    months.forEach((ym) => {
      const last = new Date(year, Number(ym.slice(5)), 0).getDate();
      for (let d = 1; d <= last; d += 1) {
        const dk = `${ym}-${String(d).padStart(2, '0')}`;
        const ev = eventsOn(data, dk).filter((e) => !isHidden(data, e));
        const bills = billsOn(data.money, dk).length + invoicesOn(data.money, dk).length;
        const tk = p.showTasks ? tasksOn(tasks, dk).length : 0;
        if (ev.length || bills || tk) t[dk] = { ev, bills, tk, color: ev[0] ? colorOf(data, ev[0]) : bills ? '#fab005' : '#868e96' };
      }
    });
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, tasks, year]);
  return (
    <div className="og-year">
      {months.map((ym, mi) => {
        const ms = `${ym}-01`;
        const gs = startOfWeek(ms, p.weekStart);
        const cells = Array.from({ length: 42 }, (_, i) => addDays(gs, i));
        const count = Object.keys(totals).filter((k) => k.startsWith(ym)).reduce((s, k) => s + totals[k].ev.length + totals[k].bills + totals[k].tk, 0);
        return (
          <div key={ym} className={`og-ymonth ${today.startsWith(ym) ? 'now' : ''}`}>
            <button type="button" className="og-ymonth-head" onClick={() => onOpenMonth(ms)} title={tx('Abrir este mês')}>
              <b>{tx(['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'][mi])}</b>
              {count > 0 && <small>{count}</small>}
            </button>
            <div className="og-ymonth-wd">
              {Array.from({ length: 7 }, (_, i) => (
                <span key={i}>{tx(WD_SHORT[(i + p.weekStart) % 7]).charAt(0)}</span>
              ))}
            </div>
            <div className="og-ymonth-grid">
              {cells.map((dk) => {
                const inM = dk.startsWith(ym);
                const t = totals[dk];
                return (
                  <button
                    key={dk}
                    type="button"
                    className={`og-yday ${inM ? '' : 'out'} ${dk === today ? 'today' : ''} ${t && inM ? 'has' : ''}`}
                    style={t && inM ? { '--c': t.color } : undefined}
                    onClick={(e) => inM && onDayMenu(dk, { x: e.clientX, y: e.clientY })}
                    title={inM && t ? [...t.ev.map((e) => e.title), t.bills ? `${t.bills} conta(s)/fatura(s)` : '', t.tk ? `${t.tk} tarefa(s)` : ''].filter(Boolean).join(' · ') : undefined}
                    tabIndex={inM ? 0 : -1}
                  >
                    {inM ? Number(dk.slice(8)) : ''}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
