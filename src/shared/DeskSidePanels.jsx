// =========================================================
// ➡️ PAINÉIS AO LADO DA COLUNA (mesmo padrão da agenda do calendário)
// Setinha ao lado de Tarefas e de Flashcards: abre um painel compacto
// do topo ao fim da coluna. Só um painel aberto por vez (a agenda
// também conta). Clicar fora ou Esc fecha.
// =========================================================
import React, { useEffect, useRef } from 'react';
import { tx } from '../i18n/index.jsx';
import { sfx } from '../modes/arvore/lib/sound.js';
import { isRecurringDueOn, isTaskDone } from '../atualizacao2_0/TaskUpdate.js';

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
function SidePanel({ onClose, label, children }) {
  const ref = useRef(null);
  useEffect(() => {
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
  }, [onClose]);
  return (
    <div className="tl-side-wrap">
      <aside ref={ref} className="tl-agenda" aria-label={label}>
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
export function TasksSide({ taskState, onOpen, onClose }) {
  const today = taskState.todayKey;
  const groups = { late: [], today: [], next: [], none: [] };
  (taskState.taskLists || []).forEach((list) =>
    (list.tasks || []).forEach((t) => {
      if (t.isRecurring) {
        if (isRecurringDueOn(t, today) && !isTaskDone(t, today)) groups.today.push({ t, list });
        return;
      }
      if (t.completed) return;
      if (!t.dueDate) groups.none.push({ t, list });
      else if (t.dueDate < today) groups.late.push({ t, list });
      else if (t.dueDate === today) groups.today.push({ t, list });
      else groups.next.push({ t, list });
    })
  );
  groups.next.sort((a, b) => String(a.t.dueDate).localeCompare(String(b.t.dueDate)));
  const fmt = (dk) => (dk ? `${dk.slice(8)}/${dk.slice(5, 7)}` : '');
  const color = (list) => list.color || 'var(--theme-accent, #38bdf8)';
  const sec = (key, title, list, withDate) =>
    list.length > 0 && (
      <section className="ag-sec" key={key}>
        <h4>
          {tx(title)} <small>{list.length}</small>
        </h4>
        <div className="ag-list">
          {list.slice(0, 12).map(({ t, list: l }) => (
            <Row key={`${l.id}${t.id}`} color={key === 'late' ? '#f87171' : color(l)} task time={withDate ? fmt(t.dueDate) : t.dueTime || ''} title={t.title || tx('Tarefa')} onClick={onOpen} />
          ))}
          {list.length > 12 && <small className="ag-more">+{list.length - 12}</small>}
        </div>
      </section>
    );
  const empty = !groups.late.length && !groups.today.length && !groups.next.length && !groups.none.length;
  return (
    <SidePanel onClose={onClose} label={tx('Tarefas')}>
      {empty ? (
        <p className="ag-empty">{tx('Nada pendente. 🎉')}</p>
      ) : (
        <>
          {sec('late', 'Atrasadas', groups.late, true)}
          {sec('today', 'Hoje', groups.today, false)}
          {sec('next', 'Próximas', groups.next, true)}
          {sec('none', 'Sem data', groups.none, false)}
        </>
      )}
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
