import React, { useState, useEffect, useRef } from 'react';
import { tx, getLocale } from '../i18n/index.jsx';
import Emo from '../shared/Emo.jsx';
import RotinasTaskSection, { useRotinaTasksToday } from '../rotinas/RotinasTaskSection.jsx';
import { DockToggle } from '../shared/WindowSizes.jsx';
import './TaskUpdate.css';
import EmojiTableButton from '../shared/EmojiTableButton.jsx';
import { parseQuickTask } from './quickParse.js';
import { useHabitsToday } from '../missions/MissionHabits.jsx';
import { changeHabit, describeFreq, habitDone, habitValue, streakOf } from '../modes/organizador/habits.js';
import { rewardText } from '../modes/organizador/HabitsBoard.jsx';
import {
  toDateKey,
  parseDateKey,
  getDueInfo,
  isTaskDone,
  isCompletedToday,
  isRecurringDueOn,
  recurrenceProgress,
  recurrenceTarget,
  TASK_XP
} from './TaskUpdate.js';

// ícones de traço dos botões da lista (mesma cor dos ícones da tela inicial)
const LIST_ICON = {
  color: 'M12 3a9 9 0 1 0 0 18c1.1 0 1.7-.8 1.7-1.7 0-.5-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.8-1.7 1.7-1.7H17a4 4 0 0 0 4-4c0-4.6-4-8.4-9-8.4zM7.5 11.5h.01M10.5 7.5h.01M15.5 8.5h.01',
  rename: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  trash: 'M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3',
  bell: 'M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0',
  bellOff: 'M8.7 3A6 6 0 0 1 18 8c0 2.6.4 4.5 1 5.9M17 17H3s3-2 3-9c0-.7.1-1.4.4-2M10.3 21a1.94 1.94 0 0 0 3.4 0M2 2l20 20'
};
const ListIcon = ({ name }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={LIST_ICON[name]} />
  </svg>
);

// Nomes dos dias vêm do próprio navegador, no idioma escolhido (0 = domingo)
const weekdayName = (value, style) =>
  new Intl.DateTimeFormat(getLocale(), { weekday: style }).format(new Date(2023, 0, 1 + value)).replace('.', '');
const WEEK_DAYS = [0, 1, 2, 3, 4, 5, 6].map((value) => ({
  value,
  get short() {
    return weekdayName(value, 'narrow');
  },
  get name() {
    return weekdayName(value, 'short');
  }
}));

const SORT_OPTIONS = [
  { value: 'manual', label: 'Ordem manual' },
  { value: 'due', label: 'Prazo' },
  { value: 'az', label: 'A – Z' },
  { value: 'recent', label: 'Mais recentes' }
];

const formatDateTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString(getLocale(), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const formatShortDate = (dateKey) => {
  const d = parseDateKey(dateKey);
  if (!d) return '';
  return d.toLocaleDateString(getLocale(), { day: '2-digit', month: 'short' }).replace('.', '');
};

const addDays = (dateKey, n) => {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + n);
  return toDateKey(d);
};

// Texto do prazo exibido no chip da tarefa
const dueLabel = (task, info) => {
  if (!info) return null;
  const time = task.dueTime ? ` · ${task.dueTime}` : '';
  switch (info.status) {
    case 'overdue':
      return info.diff < 0 ? tx('Atrasada {n}d', { n: Math.abs(info.diff) }) : `${tx('Atrasada')}${time}`;
    case 'today':
      return `${tx('Hoje')}${time}`;
    case 'tomorrow':
      return `${tx('Amanhã')}${time}`;
    default:
      return `${formatShortDate(task.dueDate)}${time}`;
  }
};

// Momento exato do prazo (sem horário = fim do dia)
const dueMoment = (task) => {
  const d = parseDateKey(task.dueDate);
  if (!d) return null;
  if (task.dueTime) {
    const [h, m] = task.dueTime.split(':').map(Number);
    d.setHours(h || 0, m || 0, 0, 0);
  } else d.setHours(23, 59, 59, 999);
  return d;
};

// Quando foi concluída (tarefas antigas não têm completedAt; usa a última modificação)
const completionDate = (task) => {
  const iso = task.completedAt || task.updatedAt;
  const d = iso ? new Date(iso) : null;
  return d && !isNaN(d.getTime()) ? d : null;
};

// Prazo de uma tarefa já concluída: fica "travado" no momento da conclusão
const doneDueChip = (task) => {
  const due = dueMoment(task);
  const at = completionDate(task);
  if (!due || !at) return null;
  const lateMs = at - due;
  if (lateMs <= 0) return { cls: 'ontime', text: `✓ ${tx('No prazo')} · ${formatShortDate(task.dueDate)}` };
  const hours = Math.floor(lateMs / 3600000);
  const days = Math.floor(hours / 24);
  const late = days >= 1 ? `${days}d` : hours >= 1 ? `${hours}h` : `${Math.max(1, Math.round(lateMs / 60000))}min`;
  return { cls: 'late', text: `✓ ${tx('Concluída com {late} de atraso', { late })}` };
};

// Resumo da repetição: "Todo dia", "Seg, Qua, Sex", "Dia 5 e 20"...
const recurrenceLabel = (task) => {
  if (!task.isRecurring) return null;
  const days = task.recurrenceDays || [];
  if (task.recurrenceType === 'weekly') {
    if (days.length === 0 || days.length === 7) return tx('Todo dia');
    return WEEK_DAYS.filter((d) => days.includes(d.value)).map((d) => d.name).join(', ');
  }
  if (task.recurrenceType === 'monthly') {
    if (days.length === 0) return tx('Todo dia');
    const sorted = [...days].sort((a, b) => a - b);
    return tx('Dia {list}', { list: sorted.join(', ') });
  }
  const n = recurrenceTarget(task);
  return n > 1 ? `${tx('Todo dia')} · ${n}x` : tx('Todo dia');
};

// Ordenação "Prazo": atrasadas primeiro, depois por data/hora, sem data no fim
const dueSortValue = (task) => {
  if (!task.dueDate) return Number.MAX_SAFE_INTEGER;
  const d = parseDateKey(task.dueDate);
  if (task.dueTime) {
    const [h, m] = task.dueTime.split(':').map(Number);
    d.setHours(h || 0, m || 0);
  } else d.setHours(23, 59);
  return d.getTime();
};

const sortTasks = (tasks, sort) => {
  const copy = [...tasks];
  if (sort === 'az') return copy.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
  if (sort === 'recent') return copy.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  if (sort === 'due') return copy.sort((a, b) => dueSortValue(a) - dueSortValue(b));
  return copy;
};

// =========================================================
// LINHA DE TAREFA
// =========================================================
function TaskRow({ task, todayKey, draggable, dragState, onToggle, onEdit, onDelete, onMove, playSound, listTag = null }) {
  // `draggable` = pode reordenar; arrastar para outra lista funciona sempre
  const done = isTaskDone(task, todayKey);
  // Pendente: prazo em relação a agora. Concluída: prazo congelado na conclusão.
  const info = task.isRecurring || done ? null : getDueInfo(task, todayKey);
  const doneChip = !task.isRecurring && done && task.dueDate ? doneDueChip(task) : null;
  const target = recurrenceTarget(task);
  const progress = task.isRecurring ? recurrenceProgress(task, todayKey) : 0;
  const notToday = task.isRecurring && !isRecurringDueOn(task, todayKey) && !done;
  const isDragOver = dragState.overId === task.id && dragState.draggingId !== task.id;

  return (
    <div
      data-task-id={task.id}
      className={`ck-task ${done ? 'done' : ''} ${info?.status === 'overdue' && !done ? 'overdue' : ''} ${notToday ? 'dim' : ''} ${isDragOver ? 'drag-over' : ''}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        try {
          e.dataTransfer.setData('text/plain', task.title);
        } catch (err) {
          // alguns navegadores não aceitam dados no arraste
        }
        dragState.setDraggingId(task.id);
      }}
      onDragOver={(e) => {
        if (!draggable) return;
        e.preventDefault();
        dragState.setOverId(task.id);
      }}
      onDragEnd={() => {
        dragState.setDraggingId(null);
        dragState.setOverId(null);
      }}
      onDrop={(e) => {
        e.preventDefault();
        onMove(dragState.draggingId, task.id);
        dragState.setDraggingId(null);
        dragState.setOverId(null);
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        onEdit(task);
      }}
    >
      <span className="ck-handle" title={draggable ? tx('Arraste para reordenar ou solte numa lista para mover') : tx('Arraste até uma lista para mover')}>⠿</span>

      <button
        type="button"
        className={`ck-check ${done ? 'checked' : ''} ${target > 1 && progress > 0 && !done ? 'partial' : ''}`}
        onClick={() => {
          if (playSound) playSound(done ? 'click' : 'train');
          onToggle(task.id);
        }}
        title={done ? tx("Desmarcar") : target > 1 ? tx('Marcar ({p}/{t} hoje)', { p: progress, t: target }) : tx("Concluir")}
        style={target > 1 && !done ? { '--ck-progress': `${(progress / target) * 360}deg` } : undefined}
      >
        {done ? '✓' : target > 1 && progress > 0 ? progress : ''}
      </button>

      <div className="ck-task-body" onClick={() => onEdit(task)} title={tx("Clique para editar")}>
        <span className="ck-task-title">{task.title}</span>
        {task.description && <span className="ck-task-desc">{task.description}</span>}
        {(info || doneChip || task.isRecurring || listTag) && (
          <div className="ck-chips">
            {listTag && (
              <span className="ck-chip list" style={{ '--ck-list': listTag.color || 'var(--theme-accent, #38bdf8)' }}>
                {listTag.emoji || '📋'} {tx(listTag.title)}
              </span>
            )}
            {info && <span className={`ck-chip due ${info.status}`}>📅 {dueLabel(task, info)}</span>}
            {doneChip && <span className={`ck-chip done-due ${doneChip.cls}`}>{doneChip.text}</span>}
            {task.isRecurring && (
              <span className="ck-chip repeat">
                🔁 {recurrenceLabel(task)}
                {task.dueTime && ` · ${task.dueTime}`}
                {target > 1 && ` · ${progress}/${target}`}
              </span>
            )}
            {notToday && <span className="ck-chip muted">{tx("Não é hoje")}</span>}
          </div>
        )}
      </div>

      {/* Recompensa da tarefa (fica apagada depois de recebida) */}
      <span
        className={`ck-xp ${task.xpGiven === (task.isRecurring ? todayKey : 'once') ? 'got' : ''}`}
        title={tx('Concluir esta tarefa rende {n} XP', { n: TASK_XP })}
      >
        +{TASK_XP} XP
      </span>

      <div className="ck-task-actions">
        <button type="button" className="ck-icon-btn" onClick={() => onEdit(task)} title={tx("Editar")}>
          ✏️
        </button>
        <button
          type="button"
          className="ck-icon-btn danger"
          onClick={() => {
            if (playSound) playSound('delete');
            onDelete(task.id);
          }}
          title={tx("Excluir")}
        >
          🗑
        </button>
      </div>
    </div>
  );
}

// =========================================================
// EDITOR DE TAREFA (criar com detalhes ou editar)
// =========================================================
function TaskEditor({ initial, isNew, todayKey, onSave, onDelete, onClose, playSound, lists = [], listId = null }) {
  const [targetListId, setTargetListId] = useState(listId);
  const [draft, setDraft] = useState(() => ({
    title: '',
    description: '',
    dueDate: '',
    dueTime: '',
    isRecurring: false,
    recurrenceType: 'daily',
    recurrenceCount: 1,
    recurrenceDays: [],
    ...initial
  }));
  const titleRef = useRef(null);

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const set = (fields) => setDraft((d) => ({ ...d, ...fields }));
  const click = () => playSound && playSound('click');

  const save = () => {
    if (!draft.title.trim()) {
      titleRef.current?.focus();
      return;
    }
    if (playSound) playSound('train');
    onSave({
      title: draft.title.trim(),
      description: (draft.description || '').trim(),
      dueDate: draft.isRecurring ? '' : draft.dueDate,
      dueTime: draft.dueTime || '',
      isRecurring: draft.isRecurring,
      recurrenceType: draft.recurrenceType,
      recurrenceCount: Math.max(1, parseInt(draft.recurrenceCount, 10) || 1),
      recurrenceDays: draft.recurrenceType === 'daily' ? [] : draft.recurrenceDays,
      listId: targetListId
    });
  };

  const toggleDay = (value) => {
    click();
    const days = draft.recurrenceDays || [];
    set({ recurrenceDays: days.includes(value) ? days.filter((d) => d !== value) : [...days, value].sort((a, b) => a - b) });
  };

  const setRepeat = (type) => {
    click();
    if (type === 'none') return set({ isRecurring: false });
    const keepDays = draft.isRecurring && draft.recurrenceType === type;
    const today = parseDateKey(todayKey);
    set({
      isRecurring: true,
      recurrenceType: type,
      recurrenceDays: keepDays
        ? draft.recurrenceDays
        : type === 'weekly'
        ? [today.getDay()]
        : type === 'monthly'
        ? [today.getDate()]
        : []
    });
  };

  const repeatMode = draft.isRecurring ? draft.recurrenceType : 'none';
  const dueInfo = !draft.isRecurring && draft.dueDate ? getDueInfo(draft, todayKey) : null;

  const quickDates = [
    { label: tx('Hoje'), value: todayKey },
    { label: tx('Amanhã'), value: addDays(todayKey, 1) },
    { label: tx('Em 1 semana'), value: addDays(todayKey, 7) }
  ];

  return (
    <div className="modal-backdrop ck-editor-backdrop" data-wm-modal onClick={onClose}>
      <div
        className="modal-window ck-editor"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            onClose();
          } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            save();
          }
        }}
      >
        <div className="ck-header">
          <h3>{isNew ? tx("✨ Nova tarefa") : tx("✏️ Editar tarefa")}</h3>
          <button type="button" className="ck-icon-btn close" onClick={onClose} title={tx("Fechar (Esc)")}>
            ✕
          </button>
        </div>

        <div className="ck-editor-body">
          <input
            ref={titleRef}
            className="ck-input ck-title-input"
            type="text"
            placeholder={tx("Nome da tarefa")}
            value={draft.title}
            onChange={(e) => set({ title: e.target.value })}
            onKeyDown={(e) => e.key === 'Enter' && !e.ctrlKey && !e.metaKey && save()}
          />
          <textarea
            className="ck-input"
            rows={9}
            placeholder={tx("Descrição ou notas (opcional)")}
            value={draft.description || ''}
            onChange={(e) => set({ description: e.target.value })}
          />

          {/* Mover para outra lista (também dá para arrastar a tarefa até a lista) */}
          {!isNew && lists.length > 1 && (
            <div className="ck-field">
              <span className="ck-label">{tx('Lista')}</span>
              <select
                className="ck-input"
                value={targetListId || ''}
                onChange={(e) => {
                  click();
                  setTargetListId(e.target.value);
                }}
              >
                {lists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {tx(l.title)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Repetição */}
          <div className="ck-field">
            <span className="ck-label">{tx("Repetir")}</span>
            <div className="ck-segmented">
              {[
                ['none', 'Não'],
                ['daily', 'Diária'],
                ['weekly', 'Semanal'],
                ['monthly', 'Mensal']
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={repeatMode === value ? 'active' : ''}
                  onClick={() => setRepeat(value)}
                >
                  {tx(label)}
                </button>
              ))}
            </div>

            {repeatMode === 'daily' && (
              <div className="ck-inline">
                <span>{tx("Vezes por dia")}</span>
                <div className="ck-stepper">
                  <button type="button" onClick={() => set({ recurrenceCount: Math.max(1, (draft.recurrenceCount || 1) - 1) })}>
                    −
                  </button>
                  <span>{draft.recurrenceCount || 1}</span>
                  <button type="button" onClick={() => set({ recurrenceCount: Math.min(20, (draft.recurrenceCount || 1) + 1) })}>
                    +
                  </button>
                </div>
              </div>
            )}

            {repeatMode === 'weekly' && (
              <div className="ck-weekdays">
                {WEEK_DAYS.map((d) => (
                  <button
                    key={d.value}
                    type="button"
                    className={(draft.recurrenceDays || []).includes(d.value) ? 'active' : ''}
                    onClick={() => toggleDay(d.value)}
                    title={d.name}
                  >
                    {d.short}
                  </button>
                ))}
              </div>
            )}

            {repeatMode === 'monthly' && (
              <div className="ck-monthdays">
                {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                  <button
                    key={day}
                    type="button"
                    className={(draft.recurrenceDays || []).includes(day) ? 'active' : ''}
                    onClick={() => toggleDay(day)}
                  >
                    {day}
                  </button>
                ))}
                <small>{tx("Dias 29–31 caem no último dia em meses mais curtos.")}</small>
              </div>
            )}

            {draft.isRecurring && (
              <small className="ck-hint">
                🔁 {recurrenceLabel({ ...draft, recurrenceCount: draft.recurrenceCount || 1 })}{' '}{tx("— a marcação zera sozinha a cada dia.")}
              </small>
            )}
            {/* Horário também nas tarefas que repetem (aparece no Organizador, na hora certa) */}
            {draft.isRecurring && (
              <div className="ck-date-row ck-repeat-time">
                <span className="ck-label">{tx("Horário (opcional)")}</span>
                <input className="ck-input" type="time" value={draft.dueTime || ''} onChange={(e) => set({ dueTime: e.target.value })} title={tx("Horário (opcional)")} />
                {draft.dueTime && (
                  <button type="button" className="ck-chip pick clear" onClick={() => set({ dueTime: '' })}>
                    {tx("Sem horário")}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Prazo (só para tarefas que não repetem) */}
          {!draft.isRecurring && (
            <div className="ck-field">
              <span className="ck-label">{tx("Prazo")}</span>
              <div className="ck-chips">
                {quickDates.map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    className={`ck-chip pick ${draft.dueDate === q.value ? 'active' : ''}`}
                    onClick={() => {
                      click();
                      set({ dueDate: q.value });
                    }}
                  >
                    {tx(q.label)}
                  </button>
                ))}
                {draft.dueDate && (
                  <button
                    type="button"
                    className="ck-chip pick clear"
                    onClick={() => {
                      click();
                      set({ dueDate: '', dueTime: '' });
                    }}
                  >
                    {tx("Sem prazo")}
                  </button>
                )}
              </div>
              <div className="ck-date-row">
                <input
                  className="ck-input"
                  type="date"
                  value={draft.dueDate || ''}
                  onChange={(e) => set({ dueDate: e.target.value })}
                />
                <input
                  className="ck-input"
                  type="time"
                  value={draft.dueTime || ''}
                  disabled={!draft.dueDate}
                  onChange={(e) => set({ dueTime: e.target.value })}
                  title={draft.dueDate ? tx("Horário (opcional)") : tx("Escolha uma data primeiro")}
                />
              </div>
              {dueInfo && <span className={`ck-due-preview ${dueInfo.status}`}>{dueLabel(draft, dueInfo)}</span>}
            </div>
          )}

          {!isNew && (
            <div className="ck-meta">
              <span>{tx("Criada em")}{' '}{formatDateTime(initial.createdAt)}</span>
              <span>{tx("Modificada em")}{' '}{formatDateTime(initial.updatedAt)}</span>
            </div>
          )}
        </div>

        <div className="ck-editor-footer">
          {!isNew ? (
            <button
              type="button"
              className="ck-btn danger"
              onClick={() => {
                if (playSound) playSound('delete');
                onDelete();
              }}
            >
              {tx("🗑 Excluir")}
            </button>
          ) : (
            <span className="ck-hint">{tx("Ctrl+Enter para salvar")}</span>
          )}
          <div className="ck-footer-actions">
            <button type="button" className="ck-btn ghost" onClick={onClose}>
              {tx("Cancelar")}
            </button>
            <button type="button" className="ck-btn primary" onClick={save} disabled={!draft.title.trim()}>
              {isNew ? tx("Adicionar") : tx("Salvar")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// =========================================================
// MODAL PRINCIPAL — Checklists 2
// Barra lateral: resumo do dia, visões inteligentes (todas as listas juntas)
// e as listas (com emoji e cor). Área principal: a lista ou a visão escolhida.
// =========================================================
const LIST_COLORS = ['#38bdf8', '#7950f2', '#e64980', '#f76707', '#fab005', '#40c057', '#12b886', '#4c6ef5', '#fa5252'];
const SMART = [
  { id: 'myday', icon: '☀️', label: 'Meu dia', hint: 'Tudo o que é para hoje, de todas as listas' },
  { id: 'overdue', icon: '⏰', label: 'Atrasadas', hint: 'O que passou do prazo' },
  { id: 'week', icon: '📅', label: 'Próximos 7 dias', hint: 'O que vence nesta semana' },
  { id: 'routines', icon: '🔁', label: 'Rotinas', hint: 'Hábitos e tarefas que repetem' }
];
// grupos por prazo (ordem "Prazo" e visões inteligentes)
const SECTIONS = [
  ['overdue', '⏰ Atrasadas'],
  ['today', '☀️ Hoje'],
  ['tomorrow', '🌅 Amanhã'],
  ['soon', '📅 Próximos dias'],
  ['later', '🗓 Mais pra frente'],
  ['repeat', '🔁 Rotinas'],
  ['none', '📝 Sem prazo']
];
const sectionOf = (t, todayKey) => {
  if (t.isRecurring) return 'repeat';
  const info = getDueInfo(t, todayKey);
  return info ? info.status : 'none';
};

function CkRing({ pct, size = 64, stroke = 7, children, color }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="ck2-ring" style={{ width: size, height: size, '--ck2-ring': color || 'var(--ck2-accent)' }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="bg" />
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="fg" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, Math.max(0, pct)))} />
      </svg>
      <span className="ck2-ring-in">{children}</span>
    </span>
  );
}

// 🎉 lista completa: chuva de confete (só a parte de cima da tela)
const celebrate = () => {
  import('canvas-confetti')
    .then(({ default: confetti }) => confetti({ particleCount: 110, spread: 75, origin: { y: 0.35 }, zIndex: 100000 }))
    .catch(() => {});
};

export function TaskModal({ taskState, playSound }) {
  const {
    isOpen,
    taskLists,
    activeListId,
    setActiveListId,
    currentList,
    addList,
    renameList,
    updateList,
    removeList,
    moveList,
    addTask,
    toggleTask,
    updateTask,
    removeTask,
    clearCompleted,
    moveTask,
    moveTaskToList,
    undo,
    toast,
    dismissToast,
    view,
    setView,
    todayKey,
    toggleModal
  } = taskState;

  const [quickTitle, setQuickTitle] = useState('');
  const [ignoreParse, setIgnoreParse] = useState(false);
  const [editor, setEditor] = useState(null); // { task, isNew, listId }
  const [isAddingList, setIsAddingList] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');
  const [renamingListId, setRenamingListId] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [draggingId, setDraggingId] = useState(null);
  const [overId, setOverId] = useState(null);
  const [draggingListId, setDraggingListId] = useState(null);
  const [taskDropListId, setTaskDropListId] = useState(null);
  const [smart, setSmart] = useState(null); // visão inteligente aberta (myday | overdue | week | routines)
  const [styleOpen, setStyleOpen] = useState(false);
  const quickRef = useRef(null);
  // 📝 hábitos do Organizador (os mesmos da janela de Missões) aparecem em "Rotinas"
  const habitsToday = useHabitsToday();
  const [habitMsg, setHabitMsg] = useState('');

  // Veio do aviso de tarefas: rola até a tarefa e pisca nela
  const { focusTaskId, setFocusTaskId } = taskState;
  useEffect(() => {
    if (!isOpen || !focusTaskId) return undefined;
    setSmart(null);
    const t = setTimeout(() => {
      const el = document.querySelector(`.ck-task[data-task-id="${focusTaskId}"]`);
      if (el) {
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        el.classList.remove('ck-focus');
        void el.offsetWidth;
        el.classList.add('ck-focus');
        setTimeout(() => el.classList.remove('ck-focus'), 2600);
      }
      setFocusTaskId(null);
    }, 120);
    return () => clearTimeout(t);
  }, [isOpen, focusTaskId, setFocusTaskId]);

  // Esc fecha primeiro o editor (se aberto) e só depois o modal
  const { escapeRef } = taskState;
  useEffect(() => {
    escapeRef.current = editor ? () => setEditor(null) : null;
  }, [editor, escapeRef]);
  const rotinaGroups = useRotinaTasksToday(); // ⏱️ a Parte da rotina de hoje

  if (!isOpen) return null;

  const click = (type = 'click') => playSound && playSound(type);
  const close = () => {
    click();
    toggleModal();
  };

  // ---------- dados de todas as listas ----------
  const all = taskLists.flatMap((l) => l.tasks.map((t) => ({ t, l })));
  const isForToday = (t) => {
    if (t.isRecurring) return isRecurringDueOn(t, todayKey) || isCompletedToday(t, todayKey);
    if (isCompletedToday(t, todayKey)) return true;
    if (t.completed) return false;
    const info = getDueInfo(t, todayKey);
    return info && (info.status === 'today' || info.status === 'overdue');
  };
  const smartFilter = {
    myday: ({ t }) => isForToday(t),
    overdue: ({ t }) => !isTaskDone(t, todayKey) && !t.isRecurring && getDueInfo(t, todayKey)?.status === 'overdue',
    week: ({ t }) => !t.isRecurring && !isTaskDone(t, todayKey) && (() => {
      const i = getDueInfo(t, todayKey);
      return i && i.diff >= 0 && i.diff <= 7;
    })(),
    routines: ({ t }) => t.isRecurring
  };
  const rotinaPending = rotinaGroups.reduce((n, g) => n + g.items.filter((x) => !x.done).length, 0);
  const habitsPending = habitsToday.list.length - habitsToday.done + rotinaPending;
  const smartCount = (id) => all.filter(smartFilter[id]).filter(({ t }) => id === 'routines' || !isTaskDone(t, todayKey)).length + (id === 'routines' ? habitsPending : 0);
  const hitHabit = (h) => {
    const atGoal = h.goal && habitValue(h, habitsToday.today) >= h.goal;
    const done = habitDone(h, habitsToday.today);
    click(done ? 'click' : 'train');
    const r = changeHabit(habitsToday.pid, h.id, habitsToday.today, atGoal || (!h.goal && done) ? { set: 0 } : { delta: 1 });
    const t = rewardText(r, h.name);
    if (t) {
      setHabitMsg(t);
      setTimeout(() => setHabitMsg(''), 3500);
    }
  };
  const dayAll = all.filter(smartFilter.myday);
  const dayDone = dayAll.filter(({ t }) => isTaskDone(t, todayKey)).length;
  const overdueN = smartCount('overdue');
  const todayN = dayAll.length - dayDone;
  const tomorrowN = all.filter(({ t }) => !t.isRecurring && !isTaskDone(t, todayKey) && getDueInfo(t, todayKey)?.status === 'tomorrow').length;

  // ---------- lista aberta ----------
  const tasks = currentList?.tasks || [];
  const doneTasks = tasks.filter((t) => isTaskDone(t, todayKey));
  const pendingTasks = tasks.filter((t) => !isTaskDone(t, todayKey));
  const todayTasks = tasks.filter(isForToday);
  let visible;
  if (view.filter === 'today') visible = todayTasks;
  else if (view.filter === 'all') visible = tasks;
  else visible = pendingTasks;
  visible = sortTasks(visible, view.sort);
  if (view.filter !== 'pending') visible = [...visible.filter((t) => !isTaskDone(t, todayKey)), ...visible.filter((t) => isTaskDone(t, todayKey))];
  const completedSection = view.filter === 'pending' ? sortTasks(doneTasks, view.sort) : [];
  const canDrag = view.sort === 'manual';
  const dragState = { draggingId, overId, setDraggingId, setOverId };
  const noDrag = { draggingId: null, overId: null, setDraggingId, setOverId: () => {} };

  const listStats = (list) => {
    const total = list.tasks.length;
    const done = list.tasks.filter((t) => isTaskDone(t, todayKey)).length;
    return { total, done, pending: total - done };
  };
  const current = currentList ? listStats(currentList) : { total: 0, done: 0, pending: 0 };
  const listColor = (l) => (l && l.color) || 'var(--theme-accent, #38bdf8)';

  // marcar: se for a última pendente da lista, comemora 🎉
  const toggle = (taskId, list) => {
    const l = list || currentList;
    const t = l && l.tasks.find((x) => x.id === taskId);
    if (t && !isTaskDone(t, todayKey) && l.tasks.length > 1) {
      const others = l.tasks.filter((x) => x.id !== taskId);
      const lastOne = others.every((x) => isTaskDone(x, todayKey)) && (!t.isRecurring || recurrenceProgress(t, todayKey) + 1 >= recurrenceTarget(t));
      if (lastOne) celebrate();
    }
    toggleTask(taskId, l ? l.id : undefined);
  };

  // ---------- adição inteligente ----------
  const parsed = parseQuickTask(quickTitle, todayKey);
  const useParse = parsed.found && !ignoreParse;
  const parsedChips = [];
  if (useParse) {
    if (parsed.isRecurring) parsedChips.push(`🔁 ${recurrenceLabel({ ...parsed, isRecurring: true })}`);
    if (parsed.dueDate) {
      const info = getDueInfo(parsed, todayKey);
      parsedChips.push(`📅 ${info ? dueLabel(parsed, info) : formatShortDate(parsed.dueDate)}`);
    } else if (parsed.dueTime) parsedChips.push(`🕒 ${parsed.dueTime}`);
  }
  const quickFields = () => {
    if (!useParse) return {};
    const { title: _title, found: _found, ...rest } = parsed;
    return rest;
  };
  const submitQuickAdd = (e) => {
    e.preventDefault();
    if (!quickTitle.trim() || !currentList) return;
    click('train');
    const title = useParse ? parsed.title : quickTitle;
    addTask(title, quickFields(), currentList.id);
    setQuickTitle('');
    setIgnoreParse(false);
  };
  const openNewWithDetails = () => {
    click();
    setEditor({ task: { title: useParse ? parsed.title : quickTitle, ...quickFields() }, isNew: true, listId: currentList?.id });
    setQuickTitle('');
    setIgnoreParse(false);
  };

  const openList = (id) => {
    if (id !== activeListId || smart) click();
    setSmart(null);
    setStyleOpen(false);
    setActiveListId(id);
  };

  const renderRow = (task, list = null) => (
    <TaskRow
      key={task.id}
      task={task}
      todayKey={todayKey}
      draggable={!list && canDrag}
      dragState={list ? noDrag : dragState}
      playSound={playSound}
      listTag={list ? { title: list.title, emoji: list.emoji, color: list.color } : null}
      onToggle={(id) => toggle(id, list)}
      onEdit={(t) => {
        click();
        if (list) setActiveListId(list.id);
        setEditor({ task: t, isNew: false, listId: list ? list.id : currentList?.id });
      }}
      onDelete={(id) => removeTask(id, list ? list.id : undefined)}
      onMove={moveTask}
    />
  );

  const grouped = (items) => {
    const by = {};
    items.forEach((it) => {
      const k = sectionOf(it.t, todayKey);
      (by[k] = by[k] || []).push(it);
    });
    return SECTIONS.filter(([k]) => by[k] && by[k].length).map(([k, label]) => ({ k, label, items: by[k] }));
  };

  const emptyText =
    view.filter === 'today' ? tx('Nada para hoje nesta lista. 🎉') : view.filter === 'pending' && tasks.length > 0 ? tx('Tudo concluído por aqui! 🎉') : tx('Lista vazia. Digite acima para adicionar a primeira tarefa.');

  const smartView = smart ? SMART.find((x) => x.id === smart) : null;
  const smartItems = smart
    ? all
        .filter(smartFilter[smart])
        .sort((a, b) => Number(isTaskDone(a.t, todayKey)) - Number(isTaskDone(b.t, todayKey)) || dueSortValue(a.t) - dueSortValue(b.t))
    : [];

  return (
    <>
      <div className="modal-backdrop high-z-backdrop" onClick={close}>
        <div className="modal-window ck-window ck2 high-z-window" data-dock-kind="tasks" onClick={(e) => e.stopPropagation()} style={{ '--ck2-accent': smart ? 'var(--theme-accent, #38bdf8)' : listColor(currentList) }}>
          {/* ---------- barra lateral ---------- */}
          <aside className="ck2-side">
            <div className="ck2-brand">
              <h3>{tx('📋 Checklists')}</h3>
              <DockToggle kind="tasks" />
              <button type="button" className="ck-icon-btn close" onClick={close} title={tx('Fechar (T)')}>
                ✕
              </button>
            </div>
            <div className="ck2-daycard">
              <CkRing pct={dayAll.length ? dayDone / dayAll.length : 1} size={58} stroke={6} color="#40c057">
                <b>{dayAll.length ? Math.round((dayDone / dayAll.length) * 100) : 100}%</b>
              </CkRing>
              <div>
                <b>{dayAll.length ? tx('{d} de {t} hoje', { d: dayDone, t: dayAll.length }) : tx('Dia livre! 🎉')}</b>
                <span className="ck2-daychips">
                  {overdueN > 0 && <i className="over">⏰ {overdueN}</i>}
                  {todayN > 0 && <i className="today">☀️ {todayN}</i>}
                  {tomorrowN > 0 && <i>🌅 {tomorrowN}</i>}
                </span>
              </div>
            </div>
            <nav className="ck2-smart">
              {SMART.map((v) => {
                const n = smartCount(v.id);
                return (
                  <button key={v.id} type="button" className={`ck2-nav ${smart === v.id ? 'on' : ''} ${v.id === 'overdue' && n ? 'alert' : ''}`} onClick={() => (click(), setSmart(v.id))} title={tx(v.hint)}>
                    <span>{v.icon}</span> {tx(v.label)}
                    {n > 0 && <em>{n}</em>}
                  </button>
                );
              })}
            </nav>
            <span className="ck2-side-title">{tx('Listas')}</span>
            <div className="ck2-lists">
              {taskLists.map((list) => {
                const stats = listStats(list);
                const active = !smart && list.id === activeListId;
                const isTaskTarget = Boolean(draggingId) && !active;
                return (
                  <div
                    key={list.id}
                    className={`ck2-list ${active ? 'on' : ''} ${isTaskTarget ? 'task-target' : ''} ${isTaskTarget && taskDropListId === list.id ? 'task-drop' : ''}`}
                    style={{ '--ck-list': listColor(list) }}
                    draggable
                    onDragStart={() => setDraggingListId(list.id)}
                    onDragOver={(e) => {
                      if (draggingId && active) return;
                      e.preventDefault();
                      if (draggingId) setTaskDropListId(list.id);
                    }}
                    onDragLeave={() => setTaskDropListId((cur) => (cur === list.id ? null : cur))}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggingId) {
                        if (moveTaskToList(draggingId, list.id)) click('train');
                        setDraggingId(null);
                        setOverId(null);
                        setTaskDropListId(null);
                        return;
                      }
                      moveList(draggingListId, list.id);
                      setDraggingListId(null);
                    }}
                    onDragEnd={() => setDraggingListId(null)}
                    onClick={() => openList(list.id)}
                    title={tx('{p} pendente(s) de {t}', { p: stats.pending, t: stats.total })}
                  >
                    <span className="ck2-list-emo">{list.emoji || '📋'}</span>
                    <span className="ck2-list-name">{tx(list.title)}</span>
                    {stats.pending > 0 ? <em>{stats.pending}</em> : stats.total > 0 ? <small>✓</small> : null}
                    <span className="ck2-list-bar" style={{ width: `${stats.total ? (stats.done / stats.total) * 100 : 0}%` }} />
                  </div>
                );
              })}
            </div>
            {isAddingList ? (
              <form
                className="ck-new-list"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newListTitle.trim()) return;
                  click();
                  addList(newListTitle);
                  setSmart(null);
                  setNewListTitle('');
                  setIsAddingList(false);
                }}
              >
                <input
                  className="ck-input"
                  autoFocus
                  placeholder={tx('Nome da lista')}
                  value={newListTitle}
                  onChange={(e) => setNewListTitle(e.target.value)}
                  onKeyDown={(e) => e.key === 'Escape' && setIsAddingList(false)}
                  onBlur={() => !newListTitle.trim() && setIsAddingList(false)}
                />
              </form>
            ) : (
              <button type="button" className="ck2-addlist" onClick={() => (click(), setIsAddingList(true))}>
                {tx('＋ Nova lista')}
              </button>
            )}
          </aside>

          {/* ---------- área principal ---------- */}
          <section className="ck2-main">
            {smartView ? (
              <>
                <div className="ck2-hero smart">
                  <span className="ck2-hero-emo">{smartView.icon}</span>
                  <div className="ck2-hero-txt">
                    <h4>{tx(smartView.label)}</h4>
                    <small>{tx(smartView.hint)}</small>
                  </div>
                  <span className="ck2-hero-n">
                    <b>{smartItems.filter(({ t }) => !isTaskDone(t, todayKey)).length + (smart === 'routines' ? habitsPending : 0)}</b>
                    <small>{tx('pendentes')}</small>
                  </span>
                </div>
                <div className="ck-tasks ck2-tasks">
                  {/* ⏱️ a Parte da rotina de hoje de cada rotina (marca junto com as Rotinas) */}
                  {smart === 'routines' && <RotinasTaskSection playSound={click} />}
                  {smart === 'routines' && habitsToday.list.length > 0 && (
                    <div className="ck2-section">
                      <span className="ck2-section-title">
                        📝 {tx('Hábitos de hoje')} · {habitsToday.done}/{habitsToday.list.length}
                      </span>
                      {habitMsg && <div className="ck2-habit-msg">{habitMsg}</div>}
                      {habitsToday.list.map((h) => {
                        const isDone = habitDone(h, habitsToday.today);
                        const v = habitValue(h, habitsToday.today);
                        const st = streakOf(h, habitsToday.today, habitsToday.ws);
                        return (
                          <div key={h.id} className={`ck-task ck2-habit ${isDone ? 'done' : ''}`} style={{ '--ck-list': h.color || '#12b886' }}>
                            <button type="button" className={`ck-check ${isDone ? 'checked' : ''}`} onClick={() => hitHabit(h)} title={isDone ? tx('Desmarcar') : tx('Feito hoje')}>
                              {isDone ? '✓' : h.goal && v ? v : ''}
                            </button>
                            <div className="ck-task-body" onClick={() => hitHabit(h)}>
                              <span className="ck-task-title">
                                <Emo value={h.emoji} /> {h.name}
                              </span>
                              <div className="ck-chips">
                                <span className="ck-chip list">📝 {tx('Hábito')}</span>
                                <span className="ck-chip repeat">🔁 {tx(describeFreq(h))}</span>
                                {h.goal ? (
                                  <span className="ck-chip">
                                    {v}/{h.goal} {h.unit || ''}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                            <span className="ck2-habit-streak" title={tx('Sequência')}>
                              🔥 {st.n}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {smart === 'routines' && habitsToday.list.length > 0 && smartItems.length > 0 && <span className="ck2-section-title">🔁 {tx('Tarefas que repetem')}</span>}
                  {!smartItems.length && !(smart === 'routines' && (habitsToday.list.length || rotinaGroups.length)) && <div className="ck2-empty">{smart === 'overdue' ? tx('Nada atrasado. 👏') : smart === 'routines' ? tx('Nenhuma rotina ainda. Ex.: “Beber água todo dia 8x”.') : tx('Nada por aqui. 🎉')}</div>}
                  {smart === 'week'
                    ? grouped(smartItems).map((g) => (
                        <div key={g.k} className="ck2-section">
                          <span className="ck2-section-title">{tx(g.label)}</span>
                          {g.items.map(({ t, l }) => renderRow(t, l))}
                        </div>
                      ))
                    : smartItems.map(({ t, l }) => renderRow(t, l))}
                </div>
              </>
            ) : (
              <>
                <div className="ck2-hero">
                  <EmojiTableButton className="ck2-hero-emo btn" label={<span>{currentList?.emoji || '📋'}</span>} onPick={(v) => (click(), updateList(currentList.id, { emoji: v }))} />
                  <div className="ck2-hero-txt">
                    {renamingListId === currentList?.id ? (
                      <form
                        className="ck-rename"
                        onSubmit={(e) => {
                          e.preventDefault();
                          renameList(currentList.id, renameValue);
                          setRenamingListId(null);
                        }}
                      >
                        <input
                          className="ck-input"
                          autoFocus
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onBlur={() => {
                            renameList(currentList.id, renameValue);
                            setRenamingListId(null);
                          }}
                          onKeyDown={(e) => e.key === 'Escape' && setRenamingListId(null)}
                        />
                      </form>
                    ) : (
                      <h4
                        onDoubleClick={() => {
                          setRenameValue(currentList.title);
                          setRenamingListId(currentList.id);
                        }}
                        title={tx('Clique duas vezes para renomear')}
                      >
                        {tx(currentList?.title)}
                      </h4>
                    )}
                    <small>
                      {tx('{done} de {total} concluída(s)', { done: current.done, total: current.total })}
                      {currentList && currentList.diamondOn === todayKey ? ` · 💎 ${tx('lista completa hoje')}` : ''}
                    </small>
                  </div>
                  <CkRing pct={current.total ? current.done / current.total : 0} size={58} stroke={6}>
                    <b>{current.total ? Math.round((current.done / current.total) * 100) : 0}%</b>
                  </CkRing>
                  <div className="ck2-hero-actions">
                    <button
                      type="button"
                      className={`ck-icon-btn ${currentList && currentList.notifyOff ? 'on' : ''}`}
                      title={currentList && currentList.notifyOff ? tx('Lista silenciada: ligar as notificações') : tx('Silenciar as notificações desta lista')}
                      aria-pressed={Boolean(currentList && currentList.notifyOff)}
                      onClick={() => {
                        click();
                        if (currentList) updateList(currentList.id, { notifyOff: !currentList.notifyOff });
                      }}
                    >
                      <ListIcon name={currentList && currentList.notifyOff ? 'bellOff' : 'bell'} />
                    </button>
                    <button type="button" className={`ck-icon-btn ${styleOpen ? 'on' : ''}`} title={tx('Cor da lista')} onClick={() => (click(), setStyleOpen((v) => !v))}>
                      <ListIcon name="color" />
                    </button>
                    <button
                      type="button"
                      className="ck-icon-btn"
                      title={tx('Renomear lista')}
                      onClick={() => {
                        click();
                        setRenameValue(currentList.title);
                        setRenamingListId(currentList.id);
                      }}
                    >
                      <ListIcon name="rename" />
                    </button>
                    <button
                      type="button"
                      className="ck-icon-btn danger"
                      title={taskLists.length > 1 ? tx('Excluir lista (dá para desfazer)') : tx('Não dá para excluir a única lista')}
                      disabled={taskLists.length <= 1}
                      onClick={() => {
                        click('delete');
                        removeList(currentList.id);
                      }}
                    >
                      <ListIcon name="trash" />
                    </button>
                  </div>
                </div>
                {styleOpen && currentList && (
                  <div className="ck2-colors">
                    <span>{tx('Cor da lista')}</span>
                    <button type="button" className={`auto ${!currentList.color ? 'on' : ''}`} onClick={() => (click(), updateList(currentList.id, { color: null }))}>
                      {tx('Do tema')}
                    </button>
                    {LIST_COLORS.map((c) => (
                      <button key={c} type="button" className={currentList.color === c ? 'on' : ''} style={{ background: c }} onClick={() => (click(), updateList(currentList.id, { color: c }))} aria-label={c} />
                    ))}
                    <label className="ck2-color-custom" title={tx('Outra cor')}>
                      <input type="color" value={currentList.color || '#38bdf8'} onChange={(e) => updateList(currentList.id, { color: e.target.value })} />＋
                    </label>
                  </div>
                )}

                {/* adição rápida inteligente */}
                <form className={`ck2-quick ${useParse ? 'smart' : ''}`} onSubmit={submitQuickAdd}>
                  <span className="ck2-quick-plus">＋</span>
                  <input
                    ref={quickRef}
                    type="text"
                    placeholder={tx('Nova tarefa… ex.: “Pagar conta amanhã às 14h” ou “Academia toda segunda”')}
                    value={quickTitle}
                    onChange={(e) => {
                      setQuickTitle(e.target.value);
                      if (!e.target.value) setIgnoreParse(false);
                    }}
                  />
                  <button type="button" className="ck2-quick-details" onClick={openNewWithDetails} title={tx('Adicionar com prazo, descrição ou repetição')}>
                    {tx('⚙ Detalhes')}
                  </button>
                  <button type="submit" className="ck2-quick-go" disabled={!quickTitle.trim()} title="Enter">
                    ↵
                  </button>
                </form>
                {(useParse || (parsed.found && ignoreParse)) && (
                  <div className="ck2-parse">
                    {useParse ? (
                      <>
                        <span>✨ {tx('Entendi:')}</span>
                        <b>{parsed.title}</b>
                        {parsedChips.map((c) => (
                          <i key={c}>{c}</i>
                        ))}
                        <button type="button" onClick={() => setIgnoreParse(true)} title={tx('Usar o texto do jeito que está')}>
                          {tx('não, é só texto')}
                        </button>
                      </>
                    ) : (
                      <button type="button" onClick={() => setIgnoreParse(false)}>
                        ✨ {tx('Entender data e hora de novo')}
                      </button>
                    )}
                  </div>
                )}

                <div className="ck-toolbar ck2-toolbar">
                  <div className="ck-segmented">
                    {[
                      ['pending', 'Pendentes', pendingTasks.length],
                      ['today', 'Hoje', todayTasks.filter((t) => !isTaskDone(t, todayKey)).length],
                      ['all', 'Todas', tasks.length]
                    ].map(([value, label, count]) => (
                      <button key={value} type="button" className={view.filter === value ? 'active' : ''} onClick={() => (click(), setView((v) => ({ ...v, filter: value })))}>
                        {tx(label)}
                        <span className="ck-seg-count">{tx(count)}</span>
                      </button>
                    ))}
                  </div>
                  <select className="ck-select" value={view.sort} onChange={(e) => (click(), setView((v) => ({ ...v, sort: e.target.value })))} title={tx('Ordenar')}>
                    {SORT_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        ↕ {tx(o.label)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ck-tasks ck2-tasks">
                  {visible.length === 0 ? (
                    <div className="ck2-empty">{tx(emptyText)}</div>
                  ) : view.sort === 'due' ? (
                    grouped(visible.map((t) => ({ t, l: null }))).map((g) => (
                      <div key={g.k} className="ck2-section">
                        <span className="ck2-section-title">{tx(g.label)}</span>
                        {g.items.map(({ t }) => renderRow(t))}
                      </div>
                    ))
                  ) : (
                    visible.map((t) => renderRow(t))
                  )}

                  {completedSection.length > 0 && (
                    <div className="ck-completed">
                      <div className="ck-completed-head">
                        <button type="button" className="ck-completed-toggle" onClick={() => (click(), setView((v) => ({ ...v, showCompleted: !v.showCompleted })))}>
                          <span className={`ck-caret ${view.showCompleted ? 'open' : ''}`}>▸</span>
                          {tx('Concluídas (')}
                          {completedSection.length})
                        </button>
                        {view.showCompleted && completedSection.some((t) => !t.isRecurring) && (
                          <button type="button" className="ck-link-btn" onClick={() => (click('delete'), clearCompleted())} title={tx('Remove as tarefas concluídas que não repetem')}>
                            {tx('Limpar concluídas')}
                          </button>
                        )}
                      </div>
                      {view.showCompleted && completedSection.map((t) => renderRow(t))}
                    </div>
                  )}
                </div>
              </>
            )}
          </section>

          {toast && (
            <div className="ck-toast" key={toast.id}>
              <span>{toast.message}</span>
              <button type="button" onClick={() => (click(), undo())}>
                {tx('Desfazer')}
              </button>
              <button type="button" className="ck-toast-close" onClick={dismissToast} title={tx('Fechar')}>
                ✕
              </button>
            </div>
          )}
        </div>
      </div>

      {editor && (
        <TaskEditor
          initial={editor.task}
          isNew={editor.isNew}
          todayKey={todayKey}
          playSound={playSound}
          lists={taskLists}
          listId={editor.listId || currentList?.id}
          onClose={() => setEditor(null)}
          onSave={({ listId, ...fields }) => {
            const from = editor.listId || currentList?.id;
            if (editor.isNew) addTask(fields.title, fields, listId || from);
            else if (listId && listId !== from) moveTaskToList(editor.task.id, listId, fields);
            else updateTask(editor.task.id, fields, from);
            setEditor(null);
          }}
          onDelete={() => {
            removeTask(editor.task.id, editor.listId);
            setEditor(null);
          }}
        />
      )}
    </>
  );
}

// =========================================================
// ALERTA E BADGE
// =========================================================
export function TaskAlert({ taskState, compact = false }) {
  const { tasksDue, isAlertDismissed, setIsAlertDismissed, goToTask, isOpen } = taskState;
  const { overdueCount, todayCount, tomorrowCount, target } = tasksDue;
  // bolinha: de vez em quando mostra sozinha o aviso, um de cada vez
  // ("1 atrasada" → "2 para hoje" → "1 para amanhã")
  const [peek, setPeek] = useState(-1);
  const peekKey = `${overdueCount}|${todayCount}|${tomorrowCount}`;
  useEffect(() => {
    if (!compact || overdueCount + todayCount + tomorrowCount === 0) return undefined;
    let i = 0;
    let hide;
    const show = () => {
      setPeek(i);
      i += 1;
      clearTimeout(hide);
      hide = setTimeout(() => setPeek(-1), 4200);
    };
    const first = setTimeout(show, 9000);
    const loop = setInterval(show, 22000);
    return () => {
      clearTimeout(first);
      clearInterval(loop);
      clearTimeout(hide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compact, peekKey]);

  if (isOpen || isAlertDismissed || overdueCount + todayCount + tomorrowCount === 0) return null;

  const parts = [];
  if (overdueCount > 0) parts.push(tx(overdueCount > 1 ? '{v1} atrasadas' : '{v1} atrasada', { v1: overdueCount }));
  if (todayCount > 0) parts.push(tx('{v1} para hoje', { v1: todayCount }));
  if (tomorrowCount > 0) parts.push(tx('{v1} para amanhã', { v1: tomorrowCount }));

  // perto do personagem: bolinha flutuante com o número (o texto aparece ao passar o mouse)
  if (compact) {
    const n = overdueCount + todayCount || tomorrowCount;
    const peekText = peek >= 0 && parts.length ? parts[peek % parts.length] : null;
    return (
      <div
        className={`hero-dot task ${overdueCount > 0 ? 'overdue' : todayCount > 0 ? 'today' : 'tomorrow'} ${peekText ? 'peek' : ''}`}
        onClick={() => goToTask(target)}
        title={target ? `${tx('Ir para a tarefa')}: ${target.title}` : tx('Abrir checklists')}
        role="button"
        tabIndex={0}
        aria-label={`${tx('Tarefas')}: ${parts.join(' · ')}`}
      >
        <span className="hero-dot-ico">📋</span>
        <b className="hero-dot-n">{n}</b>
        <span className="hero-dot-label">{peekText || parts.join(' · ')}</span>
        <button
          type="button"
          className="hero-dot-x"
          onClick={(e) => {
            e.stopPropagation();
            setIsAlertDismissed(true);
          }}
          title={tx('Fechar aviso')}
          aria-label={tx('Fechar aviso')}
        >
          ✕
        </button>
      </div>
    );
  }

  return (
    <div className={`ck-alert ${overdueCount > 0 ? 'overdue' : todayCount > 0 ? 'today' : ''}`} onClick={() => goToTask(target)} title={target ? `${tx('Ir para a tarefa')}: ${target.title}` : tx('Abrir checklists')}>
      <span>{tx("📋 Tarefas:")}{' '}{parts.join(' · ')}</span>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsAlertDismissed(true);
        }}
        title={tx("Fechar aviso")}
      >
        ✕
      </button>
    </div>
  );
}

export function TaskBadge({ taskState }) {
  const { overdueCount, todayCount } = taskState.tasksDue;
  const count = overdueCount + todayCount;
  if (count === 0) return null;

  return (
    <span
      className={`subtle-mission-badge ${overdueCount > 0 ? 'ck-badge-overdue' : ''}`}
      title={tx('{v1}{todayCount} para hoje', { v1: overdueCount > 0 ? tx('{overdueCount} atrasada(s), ', { overdueCount }) : '', todayCount })}
    >
      {count}
    </span>
  );
}
