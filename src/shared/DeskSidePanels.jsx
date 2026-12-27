// =========================================================
// ➡️ PAINÉIS AO LADO DA COLUNA (mesmo padrão da agenda do calendário)
// Setinha ao lado de Tarefas e de Flashcards: abre um painel compacto
// do topo ao fim da coluna. Só um painel aberto por vez (a agenda
// também conta). Clicar fora ou Esc fecha.
// =========================================================
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Emo from './Emo.jsx';
import RotinasTaskSection, { useRotinaTasksToday } from '../rotinas/RotinasTaskSection.jsx';
import RtIcon from '../rotinas/RtIcon.jsx';
import { useHabitsToday } from '../missions/MissionHabits.jsx';
import { changeHabit, habitDone, habitValue } from '../modes/organizador/habits.js';
import '../atualizacao2_0/TaskUpdate.css';
import { tx } from '../i18n/index.jsx';
import { sfx } from '../modes/arvore/lib/sound.js';
import { getDueInfo, isRecurringDueOn, isTaskDone } from '../atualizacao2_0/TaskUpdate.js';

// quem abre avisa os outros (para ficar só um aberto)
export const announceSide = (name) => window.dispatchEvent(new CustomEvent('tl-side-open', { detail: name }));
export function useSideExclusive(name, close) {
  useEffect(() => {
    const on = (e) => e.detail !== name && close();
    window.addEventListener('tl-side-open', on);
    return () => window.removeEventListener('tl-side-open', on);
  }, [name, close]);
}

export function SideArrow({ open, onClick, label, className = '' }) {
  return (
    <button
      type="button"
      className={`tl-side-arrow ${open ? 'is-on' : ''} ${className}`}
      onClick={(e) => {
        e.stopPropagation();
        sfx.play('tick');
        onClick();
      }}
      title={open ? tx('Fechar') : label}
      aria-label={open ? tx('Fechar') : label}
      aria-expanded={open}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={open ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} />
      </svg>
    </button>
  );
}

// moldura: do topo ao fim da coluna, fecha ao clicar fora (menos nas setinhas)
function SidePanel({ onClose, label, children, compact = false, anchor = null }) {
  const ref = useRef(null);
  const wrapRef = useRef(null);
  // compacto: um quadradinho na altura do botão que abriu (não a coluna inteira)
  // (a cada desenho: o tamanho muda ao trocar de grupo) e sempre inteiro na tela,
  // acima da barra dos modos lá embaixo
  useLayoutEffect(() => {
    if (!compact || !anchor || !wrapRef.current || !ref.current) return;
    const btn = document.querySelector(anchor);
    const host = wrapRef.current.offsetParent;
    if (!btn || !host) return;
    const hostTop = host.getBoundingClientRect().top;
    const want = btn.getBoundingClientRect().top - 6;
    const h = ref.current.getBoundingClientRect().height;
    const maxTop = window.innerHeight - 88 - h;
    const top = Math.max(8, Math.min(want, maxTop));
    wrapRef.current.style.top = `${top - hostTop}px`;
  });
  useEffect(() => {
    // compacto (preview de Tarefas): fica fixo até clicar na seta de novo
    if (compact) return undefined;
    const down = (e) => {
      if (ref.current && !ref.current.contains(e.target) && !e.target.closest('.tl-side-arrow, .tl-cal-agenda-btn')) onClose();
    };
    const key = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('keydown', key);
    };
  }, [onClose, compact]);
  return (
    <div ref={wrapRef} className={`tl-side-wrap ${compact ? 'is-compact' : ''}`}>
      <aside ref={ref} className={`tl-agenda ${compact ? 'is-compact dp-card' : ''}`} aria-label={label}>
        {children}
      </aside>
    </div>
  );
}

const Row = ({ color, time, title, done, task, onClick }) => (
  <button type="button" className="ag-row" onClick={onClick}>
    <span className={`ag-item ${done ? 'is-done' : ''}`} style={{ '--c': color }}>
      <i aria-hidden="true" className={task ? 'is-task' : ''} />
      {time && <em>{time}</em>}
      <span>{title}</span>
    </span>
  </button>
);

// ---------- 📋 Tarefas ----------
// Escolhe o grupo (lista de tarefas, Todas ou as Rotinas de hoje) e marca
// como concluído aqui mesmo (com o XP de sempre). O grupo fica lembrado.
const TS_KEY = 'tl-tasks-side-group';
const readGroup = () => {
  try {
    return localStorage.getItem(TS_KEY) || '';
  } catch {
    return '';
  }
};
export function TasksSide({ taskState, onOpen, onClose }) {
  const today = taskState.todayKey;
  const lists = taskState.taskLists || [];
  const rotinas = useRotinaTasksToday();
  const [group, setGroupRaw] = useState(readGroup);
  const [leaving, setLeaving] = useState({}); // tarefas recém-concluídas (somem depois de um instante)
  const [pickOpen, setPickOpen] = useState(false); // lista dos outros grupos aberta
  const setGroup = (g) => {
    sfx.play('tick');
    setGroupRaw(g);
    try {
      localStorage.setItem(TS_KEY, g);
    } catch {
      /* só não lembra */
    }
  };
  const pendingOf = (list) =>
    (list.tasks || []).filter((t) => (t.isRecurring ? isRecurringDueOn(t, today) && !isTaskDone(t, today) : !t.completed) || leaving[t.id]);
  // as visões das Tarefas (Meu dia, Atrasadas, Próximos 7 dias, Rotinas)
  const dueOf = (t) => getDueInfo(t, today);
  const SMARTS = {
    'smart:myday': { name: tx('Meu dia'), f: (t) => (t.isRecurring ? isRecurringDueOn(t, today) : ['today', 'overdue'].includes((dueOf(t) || {}).status)) },
    'smart:overdue': { name: tx('Atrasadas'), f: (t) => !t.isRecurring && (dueOf(t) || {}).status === 'overdue' },
    'smart:week': {
      name: tx('Próximos 7 dias'),
      f: (t) => {
        if (t.isRecurring) return false;
        const i = dueOf(t);
        return Boolean(i && i.diff >= 0 && i.diff <= 7);
      }
    },
    'smart:routines': { name: tx('Rotinas'), f: (t) => t.isRecurring && isRecurringDueOn(t, today) }
  };
  const habits = useHabitsToday();
  const habitsLeft = habits.list.filter((h) => !habitDone(h, habits.today)).length;
  const rotLeft = rotinas.reduce((n, x) => n + x.items.filter((i) => !i.done).length, 0);
  // sempre um grupo só (o escolhido; senão Meu dia)
  // cada rotina de hoje é um grupo próprio ("rt:<id>")
  const rtGroup = (id) => rotinas.find((x) => `rt:${x.r.id}` === id) || null;
  const valid = Boolean(SMARTS[group]) || Boolean(rtGroup(group)) || lists.some((l) => l.id === group);
  const g = valid ? group : 'smart:myday';
  const isRt = g.startsWith('rt:');
  const smart = SMARTS[g] || null;
  const shown = smart ? lists : lists.filter((l) => l.id === g);
  // ordem: atrasadas, hoje, com data, sem data
  const rank = (t) => (t.isRecurring ? 1 : !t.dueDate ? 3 : t.dueDate < today ? 0 : t.dueDate === today ? 1 : 2);
  const items = isRt ? [] : shown.flatMap((l) => pendingOf(l).filter((t) => !smart || smart.f(t) || leaving[t.id]).map((t) => ({ t, l }))).sort((a, b) => rank(a.t) - rank(b.t) || String(a.t.dueDate || '').localeCompare(String(b.t.dueDate || '')));
  const fmt = (dk) => (dk ? `${dk.slice(8)}/${dk.slice(5, 7)}` : '');
  const color = (list) => list.color || 'var(--theme-accent, #38bdf8)';
  const done = (t, l) => {
    const was = leaving[t.id];
    if (was) return;
    sfx.play('train');
    taskState.toggleTask(t.id, l.id);
    setLeaving((x) => ({ ...x, [t.id]: true }));
    setTimeout(() => setLeaving((x) => {
      const n = { ...x };
      delete n[t.id];
      return n;
    }), 900);
  };
  return (
    <SidePanel onClose={onClose} label={tx('Tarefas')} compact anchor=".tl-rect-big .tl-side-arrow:not(.for-flash)">
      {/* o grupo escolhido; clicar mostra os outros para trocar */}
      {(() => {
        const smartN = (id) => lists.reduce((n, l) => n + pendingOf(l).filter((t) => SMARTS[id].f(t) && !leaving[t.id]).length, 0) + (id === 'smart:routines' ? habitsLeft + rotLeft : 0);
        const opts = [
          ...Object.keys(SMARTS).map((id) => ({ id, icon: <RtIcon name={{ 'smart:myday': 'clock', 'smart:overdue': 'alarm', 'smart:week': 'calendar', 'smart:routines': 'undo' }[id]} size={13} />, name: SMARTS[id].name, n: smartN(id) })),
          ...lists.map((l) => ({ id: l.id, icon: l.emoji ? <Emo value={l.emoji} /> : <i className="ts-dot" style={{ '--c': color(l) }} />, name: l.title || tx('Lista'), n: pendingOf(l).filter((t) => !leaving[t.id]).length })),
          ...rotinas.map((x) => ({ id: `rt:${x.r.id}`, icon: <Emo value={x.r.emoji} fallback="⏱" />, name: x.r.name, n: x.items.filter((i) => !i.done).length, sub: tx('rotina') }))
        ];
        const cur = opts.find((o) => o.id === g) || opts[0];
        if (!cur) return null;
        return (
          <div className="ts-group-pick">
            <button type="button" className={`ts-group-cur ${pickOpen ? 'on' : ''}`} onClick={() => (sfx.play('tick'), setPickOpen((v) => !v))} aria-expanded={pickOpen} title={tx('Trocar o grupo')}>
              {cur.icon} <b>{tx(cur.name)}</b> <small>{cur.n}</small>
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={pickOpen ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
              </svg>
            </button>
            {pickOpen && (
              <div className="ts-group-menu" role="listbox">
                {opts
                  .filter((o) => o.id !== cur.id)
                  .map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      role="option"
                      aria-selected={false}
                      onClick={() => {
                        setGroup(o.id);
                        setPickOpen(false);
                      }}
                    >
                      {o.icon} <span>{tx(o.name)}</span> {o.sub && <em className="ts-group-kind">{tx(o.sub)}</em>} <small>{o.n}</small>
                    </button>
                  ))}
                {opts.length === 1 && <small className="ts-group-none">{tx('Só tem este grupo.')}</small>}
              </div>
            )}
          </div>
        );
      })()}
      {g === 'smart:routines' ? (
        <div className="ts-list">
          {/* hábitos de hoje */}
          {habits.list.map((h) => {
            const hd = habitDone(h, habits.today);
            const v = habitValue(h, habits.today);
            return (
              <div key={`h${h.id}`} className={`ts-row ${hd ? 'is-done' : ''}`} style={{ '--c': h.color || '#12b886' }}>
                <button
                  type="button"
                  className="ts-check"
                  onClick={() => {
                    const atGoal = h.goal && v >= h.goal;
                    sfx.play(hd ? 'tick' : 'train');
                    changeHabit(habits.pid, h.id, habits.today, atGoal || (!h.goal && hd) ? { set: 0 } : { delta: 1 });
                  }}
                  title={hd ? tx('Desmarcar') : tx('Feito hoje')}
                >
                  {hd ? '✓' : h.goal && v ? v : ''}
                </button>
                <span className="ts-title">
                  <span>
                    <Emo value={h.emoji} /> {h.name}
                  </span>
                  <small>
                    {tx('hábito')}
                    {h.goal ? ` · ${v}/${h.goal} ${h.unit || ''}` : ''}
                  </small>
                </span>
              </div>
            );
          })}
          {/* tarefas que se repetem hoje */}
          {items.map(({ t, l }) => {
            const isLeaving = Boolean(leaving[t.id]);
            return (
              <div key={`${l.id}${t.id}`} className={`ts-row ${isLeaving ? 'is-done' : ''}`} style={{ '--c': color(l) }}>
                <button type="button" className="ts-check" onClick={() => done(t, l)} title={tx('Concluir')} aria-label={tx('Concluir')}>
                  {isLeaving ? '✓' : ''}
                </button>
                <button type="button" className="ts-title" onClick={onOpen} title={tx('Abrir nas Tarefas')}>
                  <span>{t.title || tx('Tarefa')}</span>
                  <small>
                    {tx('repete')} · {l.title || ''}
                  </small>
                </button>
              </div>
            );
          })}
          {/* checklists das rotinas de hoje */}
          <RotinasTaskSection compact playSound={(n) => sfx.play(n === 'click' ? 'tick' : n)} />
          {!habits.list.length && !items.length && !rotinas.length && <p className="ag-empty">{tx('Nada para hoje aqui.')}</p>}
        </div>
      ) : isRt ? (
        <div className="ts-list">
          <RotinasTaskSection compact onlyRid={g.slice(3)} playSound={(n) => sfx.play(n === 'click' ? 'tick' : n)} />
        </div>
      ) : items.length ? (
        <div className="ts-list">
          {items.map(({ t, l }) => {
            const isLeaving = Boolean(leaving[t.id]);
            const late = !t.isRecurring && t.dueDate && t.dueDate < today;
            return (
              <div key={`${l.id}${t.id}`} className={`ts-row ${isLeaving ? 'is-done' : ''}`} style={{ '--c': late ? '#f87171' : color(l) }}>
                <button type="button" className="ts-check" onClick={() => done(t, l)} title={tx('Concluir')} aria-label={tx('Concluir')}>
                  {isLeaving ? '✓' : ''}
                </button>
                <button type="button" className="ts-title" onClick={onOpen} title={tx('Abrir nas Tarefas')}>
                  <span>{t.title || tx('Tarefa')}</span>
                  <small>
                    {late ? `${tx('atrasada')} · ${fmt(t.dueDate)}` : t.dueDate ? (t.dueDate === today ? tx('hoje') : fmt(t.dueDate)) : t.isRecurring ? tx('repete') : ''}
                    {t.dueTime ? ` ${t.dueTime}` : ''}
                  </small>
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="ag-empty">{tx('Nada pendente aqui. 🎉')}</p>
      )}
      <button type="button" className="ts-open" onClick={onOpen}>
        {tx('Abrir as Tarefas')}
      </button>
    </SidePanel>
  );
}

// ---------- 🎴 Flashcards ----------
export function FlashSide({ flashcards, onOpen, onClose }) {
  const decks = (flashcards.decks || []).map((d) => ({ d, s: flashcards.deckSummary(d.id) }));
  decks.sort((a, b) => b.s.toStudy - a.s.toStudy);
  const st = flashcards.todayStats || {};
  return (
    <SidePanel onClose={onClose} label={tx('Flashcards')}>
      <section className="ag-sec">
        <h4>{tx('Hoje')}</h4>
        <div className="ag-stats">
          <span>
            <b>{flashcards.badgeDue || 0}</b>
            <small>{tx('para estudar')}</small>
          </span>
          <span>
            <b>{st.reviews || 0}</b>
            <small>{tx('revisadas')}</small>
          </span>
          <span>
            <b>{flashcards.streak || 0}</b>
            <small>{tx('dias seguidos')}</small>
          </span>
        </div>
      </section>
      <section className="ag-sec">
        <h4>
          {tx('Decks')} <small>{decks.length}</small>
        </h4>
        {decks.length ? (
          <div className="ag-list">
            {decks.map(({ d, s }) => (
              <button key={d.id} type="button" className="ag-row ag-deck" onClick={onOpen}>
                <span className="ag-deck-name">
                  {d.emoji ? `${d.emoji} ` : ''}
                  {d.name}
                </span>
                <span className="ag-deck-bar" title={tx('{n}% dominado', { n: s.mastery })}>
                  <i style={{ width: `${s.mastery}%` }} />
                </span>
                <em className={s.toStudy ? 'is-due' : ''}>{s.toStudy ? s.toStudy : '✓'}</em>
              </button>
            ))}
          </div>
        ) : (
          <p className="ag-empty">{tx('Nenhum deck ainda.')}</p>
        )}
      </section>
    </SidePanel>
  );
}
