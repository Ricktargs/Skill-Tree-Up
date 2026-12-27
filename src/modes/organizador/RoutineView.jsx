// =========================================================
// 📝 HÁBITOS — hábitos (marque cada dia) e rotinas prontas
// para aplicar na semana (toda semana ou só nesta).
// =========================================================
import React, { useEffect, useMemo, useState } from 'react';
import { BUILTIN_TEMPLATES, WD_SHORT, addDays, blocksOn, catOf, dowOf, fmtDur, fmtMin, giveXp, startOfWeek, tasksOn, todayKey, uid, useTaskLists } from './store.js';
import { TaskChip } from './Editors.jsx';
import HabitsBoard from './HabitsBoard.jsx';
import HabitReport from './HabitReport.jsx';
import { dueToday, habitDone } from './habits.js';
import { bridgeActions, useAppData } from '../../shared/appBridge.js';
import { parseDateKey } from '../../atualizacao2_0/TaskUpdate.js';
import { tx } from '../../i18n/index.jsx';

export default function RoutineView({ data, update, cursor, flash, pid }) {
  const p = data.prefs;
  const ws = startOfWeek(cursor, p.weekStart);
  const week = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const today = todayKey();
  // 📊 relatório (pode vir aberto pela janela de Missões)
  const [report, setReport] = useState(() => {
    try {
      const v = sessionStorage.getItem('og-open-report') === '1';
      sessionStorage.removeItem('og-open-report');
      return v;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    const on = () => {
      setReport(true);
      try {
        sessionStorage.removeItem('og-open-report');
      } catch {
        /* ok */
      }
    };
    window.addEventListener('og-habit-report', on);
    return () => window.removeEventListener('og-habit-report', on);
  }, []);

  const { missions } = useAppData();
  const tasks = useTaskLists();
  const todayTasks = tasksOn(tasks, today);
  const todayBlocks = blocksOn(data, today).sort((a, b) => a.start - b.start);
  const todayPlanned = data.habits.filter((h) => !h.parentId && dueToday(h, today, p.weekStart));
  const todayDone = todayPlanned.filter((h) => habitDone(h, today)).length;

  // ---------- rotinas ----------
  const mDone = missions.filter((m) => m.completed).length;
  const tDone = todayTasks.filter((t) => t.completed).length;
  const bDone = todayBlocks.filter((b) => (b.done || {})[today]).length;
  return (
    <div className="og-routine">
      <section className="og-card og-today-card">
        <div className="og-card-head">
          <h3>{tx('☀️ Hoje')}</h3>
          <small className="og-muted">{tx('Tudo o que tem para hoje, num lugar só')}</small>
        </div>
        <div className="og-today-grid">
          <button type="button" className="og-stat" onClick={() => bridgeActions.openMissions && bridgeActions.openMissions()} title={tx('Abrir a janela de Missões')}>
            <span>🎯</span>
            <b>
              {mDone}/{missions.length}
            </b>
            <small>{tx('Missões')}</small>
          </button>
          <button type="button" className="og-stat" onClick={() => bridgeActions.goToTask && bridgeActions.goToTask(null)}>
            <span>✅</span>
            <b>
              {tDone}/{todayTasks.length}
            </b>
            <small>{tx('Tarefas de hoje')}</small>
          </button>
          <div className="og-stat">
            <span>🗓️</span>
            <b>
              {bDone}/{todayBlocks.length}
            </b>
            <small>{tx('Blocos da rotina')}</small>
          </div>
          <div className="og-stat">
            <span>📝</span>
            <b>
              {todayDone}/{todayPlanned.length}
            </b>
            <small>{tx('Hábitos')}</small>
          </div>
        </div>
        {(todayTasks.length > 0 || todayBlocks.length > 0) && (
          <div className="og-today-list">
            {todayBlocks.map((b) => {
              const cat = catOf(data, b.catId);
              return (
                <span key={b.id} className={`og-today-item ${(b.done || {})[today] ? 'done' : ''}`} style={{ '--c': b.color || (cat ? cat.color : '#868e96') }}>
                  <em>{fmtMin(b.start)}</em> {b.emoji || (cat && cat.emoji)} {b.title}
                </span>
              );
            })}
            {todayTasks.map((t) => (
              <TaskChip key={t.id} t={t} dk={today} />
            ))}
          </div>
        )}
      </section>
      <HabitsBoard data={data} update={update} pid={pid} cursor={cursor} flash={flash} onReport={() => setReport((v) => !v)} reportOpen={report} />
      {report && <HabitReport data={data} cursor={cursor} onClose={() => setReport(false)} />}

    </div>
  );
}
