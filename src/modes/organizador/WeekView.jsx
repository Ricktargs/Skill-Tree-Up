// =========================================================
// 📅 SEMANA — grade de horários
// Arraste no vazio para criar · arraste o bloco para mover (até para outro
// dia) · puxe a borda de baixo para mudar a duração · clique para editar
// · ✓ marca como feito naquele dia.
// =========================================================
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { monthShort, WD_SHORT, addDays, blockXp, blocksOn, catOf, colorOf, dowOf, eventsOn, fmtDur, fmtMin, giveXp, isHidden, layoutDay, parseHM, startOfWeek, tasksOn, todayKey, uid } from './store.js';
import { TaskChip } from './Editors.jsx';
import { bridgeActions, useAppData } from '../../shared/appBridge.js';
import { parseDateKey } from '../../atualizacao2_0/TaskUpdate.js';
import { openRoutine, slotsOn, useRotinas } from '../../rotinas/rotinasStore.js';
import Emo from '../../shared/Emo.jsx';
import { sfx } from '../arvore/lib/sound.js';
import { tx } from '../../i18n/index.jsx';

const ROW = { compacta: 34, normal: 50, grande: 70 };

export default function WeekView({ data, update, tasks, cursor, onEditBlock, onEditEvent, onOpenTasks, isMobile }) {
  const rotinas = useRotinas().data; // ⏱️ as Rotinas aparecem na semana
  const p = data.prefs;
  const ws = startOfWeek(cursor, p.weekStart);
  const allDays = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(ws, i)), [ws]);
  const days = allDays.filter((dk) => p.days.includes(dowOf(dk)));
  const rowH = ROW[p.density] || ROW.normal;
  const ppm = rowH / 60;
  const from = p.hourFrom * 60;
  const to = p.hourTo * 60;
  const today = todayKey();
  const [nowMin, setNowMin] = useState(() => new Date().getHours() * 60 + new Date().getMinutes());
  useEffect(() => {
    const t = setInterval(() => setNowMin(new Date().getHours() * 60 + new Date().getMinutes()), 30000);
    return () => clearInterval(t);
  }, []);

  const scrollRef = useRef(null);
  const colsRef = useRef(null);
  // abre perto da hora atual (ou das 8h)
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const inWeek = today >= ws && today < addDays(ws, 7);
    const m = inWeek ? nowMin - 90 : 8 * 60;
    el.scrollTop = Math.max(0, (m - from) * ppm);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ws, p.density, p.hourFrom]);

  // ---------- arrastar ----------
  const [drag, setDrag] = useState(null);
  const dragRef = useRef(null);
  dragRef.current = drag;
  const snap = (m) => Math.round(m / p.snap) * p.snap;
  const slotAt = (x, y, fixedIdx) => {
    const cols = [...colsRef.current.querySelectorAll('.og-col')];
    let idx = fixedIdx;
    if (idx == null) {
      idx = cols.findIndex((c) => {
        const r = c.getBoundingClientRect();
        return x >= r.left && x < r.right;
      });
      if (idx < 0) idx = x < cols[0].getBoundingClientRect().left ? 0 : cols.length - 1;
    }
    const r = cols[idx].getBoundingClientRect();
    return { idx, dk: days[idx], min: from + (y - r.top) / ppm };
  };

  const startCreate = (e, idx) => {
    if (e.button !== 0 || e.target.closest('.og-block')) return;
    e.preventDefault();
    const s = slotAt(e.clientX, e.clientY, idx);
    const a = Math.max(from, Math.floor(s.min / p.snap) * p.snap);
    setDrag({ kind: 'create', idx, dk: s.dk, a, b: a + p.snap, x: e.clientX, y: e.clientY });
  };
  const startMove = (e, it, dk, idx, kind = 'move') => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const s = slotAt(e.clientX, e.clientY, idx);
    setDrag({ kind, id: it.b.id, block: it.b, origDk: dk, dk, idx, start: it.start, end: it.end, off: s.min - it.start, x: e.clientX, y: e.clientY, moved: false });
  };

  useEffect(() => {
    if (!drag) return undefined;
    const move = (e) => {
      const d = dragRef.current;
      if (!d) return;
      const moved = d.moved || Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 4;
      if (d.kind === 'create') {
        const s = slotAt(e.clientX, e.clientY, d.idx);
        setDrag({ ...d, b: Math.max(from, Math.min(to, snap(s.min))), moved });
      } else if (d.kind === 'move') {
        const s = slotAt(e.clientX, e.clientY);
        const dur = d.end - d.start;
        const ns = Math.max(from, Math.min(to - dur, snap(s.min - d.off)));
        setDrag({ ...d, dk: s.dk, idx: s.idx, start: ns, end: ns + dur, moved });
      } else if (d.kind === 'resize') {
        const s = slotAt(e.clientX, e.clientY, d.idx);
        setDrag({ ...d, end: Math.max(d.start + p.snap, Math.min(to, snap(s.min))), moved });
      }
    };
    const up = (e) => {
      const d = dragRef.current;
      setDrag(null);
      if (!d) return;
      const anchor = { x: e.clientX, y: e.clientY };
      if (d.kind === 'create') {
        let lo = Math.min(d.a, d.b);
        let hi = Math.max(d.a, d.b);
        if (!d.moved || hi - lo < p.snap) hi = Math.min(to, lo + 60);
        if (hi <= lo) lo = hi - p.snap;
        onEditBlock({ draft: { id: uid('b'), date: d.dk, start: lo, end: hi, repeat: 'once' }, dk: d.dk, isNew: true }, anchor);
        return;
      }
      if (!d.moved) {
        if (d.kind === 'move') onEditBlock({ draft: d.block, dk: d.origDk, isNew: false }, anchor);
        return;
      }
      // "toda semana" em vários dias: só o dia arrastado muda (vira um bloco
      // próprio, que continua repetindo toda semana); os outros dias ficam iguais.
      update((x) => {
        const b = x.blocks.find((v) => v.id === d.id);
        if (!b) return x;
        const od = dowOf(d.origDk);
        const nd = d.kind === 'resize' ? od : dowOf(d.dk);
        const times = d.kind === 'resize' ? { end: d.end } : { start: d.start, end: d.end };
        let next;
        if (b.repeat !== 'weekly') next = x.blocks.map((v) => (v.id === b.id ? { ...v, ...times, ...(d.kind === 'move' ? { date: d.dk } : {}) } : v));
        else if ((b.days || []).length <= 1) next = x.blocks.map((v) => (v.id === b.id ? { ...v, ...times, days: [nd] } : v));
        else {
          const rest = { ...b, days: b.days.filter((v) => v !== od) };
          const own = { ...b, ...times, id: uid('b'), days: [nd], done: {}, skip: [] };
          next = x.blocks.flatMap((v) => (v.id === b.id ? [rest, own] : [v]));
        }
        return { ...x, blocks: next };
      });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(drag)]);

  const { missions, skills } = useAppData();
  // feito: na primeira vez do dia rende XP (na categoria da habilidade ligada)
  const toggleDone = (b, dk) => {
    const was = Boolean((b.done || {})[dk]);
    const pay = !was && !(b.xp || {})[dk];
    update((x) => ({
      ...x,
      blocks: x.blocks.map((v) => (v.id === b.id ? { ...v, done: { ...(v.done || {}), [dk]: !was }, ...(pay ? { xp: { ...(v.xp || {}), [dk]: true } } : {}) } : v))
    }));
    if (pay) {
      const sk = skills.find((v) => v.id === b.skillId);
      giveXp(blockXp(b), `🗓️ Organizador: ${b.title}`, sk ? sk.category : 'Organizador');
      if (bridgeActions.playSound) bridgeActions.playSound('click');
    }
  };
  const mDone = missions.filter((m) => m.completed).length;
  // tarefa com horário dentro das horas da grade: vai para a grade, na hora dela
  const inGrid = (t) => {
    const m = parseHM(t.dueTime);
    return m != null && m >= from && m < to;
  };

  // ---------- resumo da semana ----------
  const summary = useMemo(() => {
    const per = {};
    let total = 0;
    let done = 0;
    allDays.forEach((dk) =>
      blocksOn(data, dk).forEach((b) => {
        const dur = Math.max(0, b.end - b.start);
        const k = b.catId || '_';
        per[k] = per[k] || { min: 0, done: 0 };
        per[k].min += dur;
        total += dur;
        if ((b.done || {})[dk]) {
          per[k].done += dur;
          done += dur;
        }
      })
    );
    return { per, total, done };
  }, [data, allDays]);

  const hours = [];
  for (let h = p.hourFrom; h < p.hourTo; h += 1) hours.push(h);
  const wsD = parseDateKey(ws);
  const weD = parseDateKey(addDays(ws, 6));

  return (
    <div className={`og-week ${p.side && !isMobile ? 'with-side' : ''}`}>
      <div className="og-week-main" style={{ '--n': days.length }}>
        {/* cabeçalho dos dias + linha de eventos/tarefas */}
        <div className="og-week-head" style={{ '--n': days.length }}>
          <div className="og-gutter" />
          {days.map((dk) => {
            const d = parseDateKey(dk);
            const mins = blocksOn(data, dk).reduce((s, b) => s + Math.max(0, b.end - b.start), 0);
            return (
              <div key={dk} className={`og-dayhead ${dk === today ? 'today' : ''} ${dk < today ? 'past' : ''}`}>
                <span>{tx(WD_SHORT[d.getDay()])}</span>
                <b>{d.getDate()}</b>
                {mins > 0 && <small>{fmtDur(mins)}</small>}
              </div>
            );
          })}
        </div>
        {(p.showEvents || p.showTasks || missions.length > 0) && (
          <div className="og-allday" style={{ '--n': days.length }}>
            <div className="og-gutter">
              <small>{tx('dia todo')}</small>
            </div>
            {days.map((dk) => (
              <div key={dk} className="og-allday-cell" onDoubleClick={(e) => onEditEvent({ draft: { id: uid('e'), date: dk }, isNew: true }, { x: e.clientX, y: e.clientY })}>
                {p.showEvents &&
                  eventsOn(data, dk)
                    .filter((ev) => !isHidden(data, ev))
                    .map((ev) => (
                      <button key={ev.id} type="button" className="og-chip ev" style={{ '--c': colorOf(data, ev) }} onClick={(e) => onEditEvent({ draft: ev, isNew: false }, { x: e.clientX, y: e.clientY })} title={ev.notes || ev.title}>
                        {ev.emoji || (catOf(data, ev.catId) || {}).emoji || '📌'} {ev.time && <em>{ev.time}</em>} {ev.title}
                      </button>
                    ))}
                {dk === today && missions.length > 0 && (
                  <button type="button" className={`og-chip mission ${mDone === missions.length ? 'done' : ''}`} onClick={() => bridgeActions.openMissions && bridgeActions.openMissions()} title={tx('Missões diárias (M)')}>
                    {tx('🎯 Missões')} {mDone}/{missions.length}
                  </button>
                )}
                {p.showTasks &&
                  tasksOn(tasks, dk)
                    .filter((t) => !inGrid(t))
                    .map((t) => <TaskChip key={t.id} t={t} dk={dk} />)}
              </div>
            ))}
          </div>
        )}

        {/* grade */}
        <div className="og-scroll" ref={scrollRef}>
          <div className="og-grid" style={{ '--n': days.length, height: (to - from) * ppm }}>
            <div className="og-gutter og-hours">
              {hours.map((h) => (
                <span key={h} style={{ top: (h * 60 - from) * ppm }}>
                  {String(h).padStart(2, '0')}:00
                </span>
              ))}
            </div>
            <div className="og-cols" ref={colsRef}>
              {days.map((dk, idx) => {
                const items = blocksOn(data, dk)
                  .filter((b) => !isHidden(data, b))
                  .filter((b) => !(drag && drag.kind !== 'create' && b.id === drag.id && dk === drag.origDk))
                  .map((b) => ({ b, start: b.start, end: b.end }));
                if (drag && drag.kind !== 'create' && drag.dk === dk) items.push({ b: drag.block, start: drag.start, end: drag.end, ghost: true });
                // ⏱️ as Rotinas do dia (abrem a janela das Rotinas)
                (rotinas.routines || []).flatMap((r) => slotsOn(r, dk)).forEach((x) => items.push({ b: { id: `rt_${x.r.id}${x.tail ? '_t' : ''}`, title: x.r.name, routine: x.r }, start: x.start, end: x.end }));
                const laid = layoutDay(items);
                return (
                  <div
                    key={dk}
                    className={`og-col ${dk === today ? 'today' : ''} ${dk < today ? 'past' : ''}`}
                    style={{ backgroundSize: `100% ${rowH}px` }}
                    onPointerDown={(e) => startCreate(e, idx)}
                  >
                    {laid.map((it) => {
                      const top = (Math.max(it.start, from) - from) * ppm;
                      const h = (Math.min(it.end, to) - Math.max(it.start, from)) * ppm;
                      if (h <= 0) return null;
                      const b = it.b;
                      if (b.routine) {
                        const short = h < 34;
                        return (
                          <div
                            key={b.id}
                            className={`og-block og-routine ${short ? 'short' : ''}`}
                            style={{ top, height: Math.max(14, h - 2), left: `calc(${(it.lane / it.lanes) * 100}% + 2px)`, width: `calc(${100 / it.lanes}% - 4px)`, '--c': b.routine.color }}
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={() => (sfx.play('tick'), openRoutine(b.routine.id))}
                            title={tx('Rotina: {title} · {start}–{end} (abrir nas Rotinas)', { title: b.title, start: b.routine.start, end: b.routine.end })}
                          >
                            <div className="og-block-in">
                              <b>
                                <span className="og-b-emo">
                                  <Emo value={b.routine.emoji} />
                                </span>{' '}
                                {b.title}
                              </b>
                              {!short && (
                                <small>
                                  {b.routine.start}–{b.routine.end} {tx('· rotina')}
                                </small>
                              )}
                            </div>
                          </div>
                        );
                      }
                      const cat = catOf(data, b.catId);
                      const isDone = Boolean((b.done || {})[dk]);
                      const short = h < 34;
                      return (
                        <div
                          key={b.id + (it.ghost ? '_g' : '')}
                          className={`og-block ${isDone ? 'done' : ''} ${it.ghost ? 'ghost' : ''} ${short ? 'short' : ''}`}
                          style={{ top, height: Math.max(14, h - 2), left: `calc(${(it.lane / it.lanes) * 100}% + 2px)`, width: `calc(${100 / it.lanes}% - 4px)`, '--c': colorOf(data, b) }}
                          onPointerDown={(e) => !e.target.closest('.og-done, .og-resize') && startMove(e, it, dk, idx)}
                          title={`${b.title} · ${fmtMin(it.start)}–${fmtMin(it.end)}${b.repeat === 'weekly' ? ' · toda semana' : ''}${b.notes ? `\n${b.notes}` : ''}`}
                        >
                          <div className="og-block-in">
                            <b>
                              <span className="og-b-emo">{b.emoji || (cat && cat.emoji) || ''}</span> {b.title}
                            </b>
                            {!short && (
                              <small>
                                {fmtMin(it.start)}–{fmtMin(it.end)}
                                {b.repeat === 'weekly' && <span className="og-rep" title={tx('Toda semana')}>↻</span>}
                              </small>
                            )}
                          </div>
                          {!it.ghost && (
                            <button type="button" className={`og-done ${isDone ? 'on' : ''}`} onClick={() => toggleDone(b, dk)} title={isDone ? tx('Desmarcar') : tx('Marcar como feito')} aria-label={tx('Feito')}>
                              ✓
                            </button>
                          )}
                          {!it.ghost && <span className="og-resize" onPointerDown={(e) => startMove(e, it, dk, idx, 'resize')} />}
                        </div>
                      );
                    })}
                    {drag && drag.kind === 'create' && drag.dk === dk && (
                      <div className="og-block ghost new" style={{ top: (Math.min(drag.a, drag.b) - from) * ppm, height: Math.max(p.snap, Math.abs(drag.b - drag.a)) * ppm }}>
                        <div className="og-block-in">
                          <small>
                            {fmtMin(Math.min(drag.a, drag.b))}–{fmtMin(Math.max(drag.a, drag.b, Math.min(drag.a, drag.b) + p.snap))}
                          </small>
                        </div>
                      </div>
                    )}
                    {p.showTasks &&
                      tasksOn(tasks, dk)
                        .filter(inGrid)
                        .map((t) => (
                          <div key={t.id} className="og-task-pin" style={{ top: (parseHM(t.dueTime) - from) * ppm }} onPointerDown={(e) => e.stopPropagation()}>
                            <TaskChip t={t} dk={dk} />
                          </div>
                        ))}
                    {p.showNow && dk === today && nowMin >= from && nowMin <= to && <div className="og-now" style={{ top: (nowMin - from) * ppm }} />}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {p.side && !isMobile && (
        <WeekSide data={data} update={update} ws={ws} summary={summary} label={`${wsD.getDate()} ${monthShort(wsD)} – ${weD.getDate()} ${monthShort(weD)}`} />
      )}
    </div>
  );
}

function WeekSide({ data, update, ws, summary, label }) {
  const goals = data.goals[ws] || [];
  const [txt, setTxt] = useState('');
  const setGoals = (fn) => update((x) => ({ ...x, goals: { ...x.goals, [ws]: fn(x.goals[ws] || []) } }));
  const add = () => {
    const t = txt.trim();
    if (!t) return;
    setGoals((g) => [...g, { id: uid('g'), text: t, done: false }]);
    setTxt('');
  };
  const rows = Object.entries(summary.per)
    .map(([k, v]) => ({ k, ...v, cat: data.cats.find((c) => c.id === k) }))
    .sort((a, b) => b.min - a.min);
  const max = Math.max(1, ...rows.map((r) => r.min));
  const doneGoals = goals.filter((g) => g.done).length;
  return (
    <aside className="og-side">
      <section>
        <h3>
          {tx('🎯 Foco da semana')} <small>{label}</small>
        </h3>
        {goals.length > 0 && (
          <div className="og-goal-bar">
            <span style={{ width: `${(doneGoals / goals.length) * 100}%` }} />
          </div>
        )}
        <ul className="og-goals">
          {goals.map((g) => (
            <li key={g.id} className={g.done ? 'done' : ''}>
              <button type="button" className="og-check" onClick={() => setGoals((l) => l.map((x) => (x.id === g.id ? { ...x, done: !x.done } : x)))} aria-label={tx('Feito')}>
                {g.done ? '✓' : ''}
              </button>
              <span>{g.text}</span>
              <button type="button" className="og-x" onClick={() => setGoals((l) => l.filter((x) => x.id !== g.id))} aria-label={tx('Tirar')}>
                ✕
              </button>
            </li>
          ))}
        </ul>
        <div className="og-goal-add">
          <input value={txt} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} placeholder={tx('Nova meta da semana…')} maxLength={120} />
          <button type="button" onClick={add} disabled={!txt.trim()}>
            ＋
          </button>
        </div>
      </section>
      <section>
        <h3>
          {tx('⏱️ Tempo planejado')} <small>{fmtDur(summary.total)}</small>
        </h3>
        {!rows.length ? (
          <p className="og-muted">{tx('Arraste na grade para criar o primeiro bloco.')}</p>
        ) : (
          <div className="og-bars">
            {rows.map((r) => (
              <div key={r.k} className="og-bar-row" style={{ '--c': r.cat ? r.cat.color : '#868e96' }}>
                <span className="og-bar-name">
                  {r.cat ? `${r.cat.emoji} ${r.cat.name}` : tx('Sem categoria')}
                </span>
                <span className="og-bar">
                  <i style={{ width: `${(r.min / max) * 100}%` }} />
                  <i className="done" style={{ width: `${(r.done / max) * 100}%` }} />
                </span>
                <small>{fmtDur(r.min)}</small>
              </div>
            ))}
            {summary.total > 0 && (
              <p className="og-muted">
                {tx('Feito:')} <b>{fmtDur(summary.done)}</b> ({Math.round((summary.done / summary.total) * 100)}%)
              </p>
            )}
          </div>
        )}
      </section>
    </aside>
  );
}
