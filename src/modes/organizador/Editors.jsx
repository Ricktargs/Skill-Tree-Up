// =========================================================
// Editores do Organizador: bloco de horário (semana) e evento (mês)
// =========================================================
import React, { useEffect, useRef, useState } from 'react';
import EmojiTableButton from '../../shared/EmojiTableButton.jsx';
import { COLORS, WD_SHORT, dowOf, fmtDur, fmtMin, openTask, parseHM, taskDoneOn, todayKey, toggleTask } from './store.js';
import { bridgeActions, useAppData } from '../../shared/appBridge.js';
import { tx } from '../../i18n/index.jsx';

// Tarefa (das Tarefas T): ☐ marca (com o XP de sempre) · nome abre a tarefa
export function TaskChip({ t, dk, row = false }) {
  const done = taskDoneOn(t, dk);
  const canToggle = !t.isRecurring || dk === todayKey();
  return (
    <span className={`${row ? 'og-ag-row og-task-row' : 'og-chip'} task ${done ? 'done' : ''}`} title={tx('Tarefa · {listTitle}', { listTitle: t.listTitle })} onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="og-tcheck"
        disabled={!canToggle}
        onClick={() => toggleTask(t)}
        title={canToggle ? (done ? tx('Desmarcar') : tx('Concluir (dá XP)')) : tx('Tarefa que repete: marque no dia')}
        aria-label={tx('Concluir')}
      >
        {done ? '☑' : '☐'}
      </button>
      <button type="button" className="og-ttext" onClick={() => openTask(t)} title={tx('Abrir nas Tarefas')}>
        {row ? (
          <span className="og-ag-txt">
            <b>{t.title}</b>
            <small>
              {t.dueTime || tx('sem hora')} · {t.listTitle}
            </small>
          </span>
        ) : (
          <>
            {t.dueTime && <em>{t.dueTime}</em>} {t.title}
          </>
        )}
      </button>
    </span>
  );
}

export function CatPicker({ cats, value, onChange }) {
  return (
    <div className="og-cats-pick">
      {cats.map((c) => (
        <button key={c.id} type="button" className={value === c.id ? 'on' : ''} style={{ '--c': c.color }} onClick={() => onChange(value === c.id ? null : c.id)}>
          <span>{c.emoji}</span>
          {tx(c.name)}
        </button>
      ))}
    </div>
  );
}

export function ColorRow({ value, onChange, autoLabel = tx('Da categoria') }) {
  return (
    <div className="og-colors">
      <button type="button" className={`og-color-auto ${!value ? 'on' : ''}`} onClick={() => onChange(null)}>
        {autoLabel}
      </button>
      {COLORS.map((c) => (
        <button key={c} type="button" className={value === c ? 'on' : ''} style={{ background: c }} onClick={() => onChange(c)} aria-label={c} />
      ))}
      <label className="og-color-custom" title={tx('Outra cor')}>
        <input type="color" value={value || '#4c6ef5'} onChange={(e) => onChange(e.target.value)} />＋
      </label>
    </div>
  );
}

export function DaysPick({ value, onChange, weekStart = 1 }) {
  const order = Array.from({ length: 7 }, (_, i) => (i + weekStart) % 7);
  return (
    <div className="og-days-pick">
      {order.map((d) => (
        <button key={d} type="button" className={value.includes(d) ? 'on' : ''} onClick={() => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d].sort())}>
          {tx(WD_SHORT[d])}
        </button>
      ))}
    </div>
  );
}

function EmojiField({ value, onChange, fallback }) {
  return (
    <div className="og-emoji-field">
      <EmojiTableButton className="og-emoji-btn" label={<span className="og-emoji-now">{value || fallback || '☺'}</span>} onPick={onChange} />
      {value && (
        <button type="button" className="og-link" onClick={() => onChange(null)}>
          {tx('usar o da categoria')}
        </button>
      )}
    </div>
  );
}

const useAutofocus = () => {
  const ref = useRef(null);
  useEffect(() => {
    const t = setTimeout(() => ref.current && ref.current.focus(), 30);
    return () => clearTimeout(t);
  }, []);
  return ref;
};

// ---------- bloco de horário ----------
export function BlockEditor({ data, draft, dk, isNew, onSave, onDelete, onDuplicate, onClose }) {
  const { skills } = useAppData();
  const [f, setF] = useState(() => ({
    title: '',
    catId: null,
    emoji: null,
    color: null,
    notes: '',
    skillId: null,
    ...draft,
    repeat: draft.repeat || 'once',
    days: draft.days && draft.days.length ? draft.days : [dowOf(dk)]
  }));
  const [startTxt, setStartTxt] = useState(fmtMin(f.start));
  const [endTxt, setEndTxt] = useState(fmtMin(Math.min(f.end, 1439)));
  const [delAsk, setDelAsk] = useState(false);
  const titleRef = useAutofocus();
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const cat = data.cats.find((c) => c.id === f.catId);
  const s = parseHM(startTxt);
  const e = parseHM(endTxt);
  const okTime = s != null && e != null && e > s;

  const save = () => {
    if (!okTime) return;
    const out = { ...f, title: f.title.trim() || (cat ? tx(cat.name) : tx('Bloco')), start: s, end: e === 1439 ? 1440 : e };
    if (out.repeat === 'weekly') {
      delete out.date;
      if (!out.days.length) out.days = [dowOf(dk)];
    } else {
      out.date = draft.repeat === 'weekly' || !draft.date ? dk : draft.date;
      delete out.days;
      delete out.skip;
      delete out.since;
    }
    onSave(out);
  };
  const onKey = (ev) => {
    if (ev.key === 'Enter' && !ev.shiftKey && ev.target.tagName !== 'TEXTAREA') {
      ev.preventDefault();
      save();
    }
  };

  return (
    <div className="og-form" onKeyDown={onKey}>
      <div className="og-row">
        <EmojiField value={f.emoji} onChange={(v) => set({ emoji: v })} fallback={cat && cat.emoji} />
        <input ref={titleRef} className="og-title-in" value={f.title} onChange={(ev) => set({ title: ev.target.value })} placeholder={cat ? tx(cat.name) : tx('O que vai fazer?')} maxLength={80} />
      </div>
      <label className="og-lbl">{tx('Categoria')}</label>
      <CatPicker cats={data.cats} value={f.catId} onChange={(v) => set({ catId: v })} />
      <label className="og-lbl">{tx('Horário')}</label>
      <div className="og-row og-time">
        <input type="time" step={300} value={startTxt} onChange={(ev) => setStartTxt(ev.target.value)} />
        <span>{tx('até')}</span>
        <input type="time" step={300} value={endTxt} onChange={(ev) => setEndTxt(ev.target.value)} />
        <small className={okTime ? '' : 'bad'}>{okTime ? fmtDur(e - s) : tx('horário inválido')}</small>
      </div>
      <label className="og-lbl">{tx('Repetir')}</label>
      <div className="og-seg">
        <button type="button" className={f.repeat === 'once' ? 'on' : ''} onClick={() => set({ repeat: 'once' })}>
          {tx('Só neste dia')}
        </button>
        <button type="button" className={f.repeat === 'weekly' ? 'on' : ''} onClick={() => set({ repeat: 'weekly' })}>
          {tx('Toda semana')}
        </button>
      </div>
      {f.repeat === 'weekly' && <DaysPick value={f.days} onChange={(v) => set({ days: v })} weekStart={data.prefs.weekStart} />}
      {skills.length > 0 && (
        <>
          <label className="og-lbl">{tx('Habilidade (o XP vai para ela)')}</label>
          <select className="og-skill-sel" value={f.skillId || ''} onChange={(ev) => set({ skillId: ev.target.value || null })}>
            <option value="">{tx('Nenhuma')}</option>
            {skills.map((sk) => (
              <option key={sk.id} value={sk.id}>
                {sk.title}
              </option>
            ))}
          </select>
        </>
      )}
      <details className="og-more" open={Boolean(f.color || f.notes)}>
        <summary>{tx('Cor e anotações')}</summary>
        <ColorRow value={f.color} onChange={(v) => set({ color: v })} />
        <textarea value={f.notes} onChange={(ev) => set({ notes: ev.target.value })} placeholder={tx('Anotações (opcional)')} rows={3} />
      </details>
      {!isNew && okTime && bridgeActions.focusPomodoro && (
        <button
          type="button"
          className="og-focus-btn"
          onClick={() => {
            bridgeActions.focusPomodoro(Math.min(60, e - s));
            if (onClose) onClose();
          }}
          title={tx('Começa o Pomodoro com a duração do bloco (até 1h por rodada)')}
        >
          {tx('▶ Focar agora · Pomodoro de')} {fmtDur(Math.min(60, e - s))}
        </button>
      )}
      <div className="og-actions">
        {!isNew &&
          (delAsk ? (
            <span className="og-del-ask">
              <button type="button" className="danger" onClick={() => onDelete('one')}>
                {tx('Só neste dia')}
              </button>
              <button type="button" className="danger" onClick={() => onDelete('all')}>
                {tx('Todas as semanas')}
              </button>
            </span>
          ) : (
            <button type="button" className="danger" onClick={() => (draft.repeat === 'weekly' ? setDelAsk(true) : onDelete('all'))}>
              {tx('Excluir')}
            </button>
          ))}
        {!isNew && !delAsk && (
          <button type="button" onClick={onDuplicate}>
            {tx('Duplicar')}
          </button>
        )}
        <span className="og-gap" />
        <button type="button" className="primary" onClick={save} disabled={!okTime}>
          {isNew ? tx('Criar') : tx('Salvar')}
        </button>
      </div>
    </div>
  );
}

// ---------- evento ----------
const REPEATS = [
  ['none', 'Não repete'],
  ['weekly', 'Toda semana'],
  ['monthly', 'Todo mês'],
  ['yearly', 'Todo ano']
];
export function EventEditor({ data, draft, isNew, onSave, onDelete }) {
  const [f, setF] = useState(() => ({ title: '', catId: null, emoji: null, color: null, notes: '', time: '', end: '', repeat: 'none', ...draft }));
  const [asTask, setAsTask] = useState(false);
  const titleRef = useAutofocus();
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const cat = data.cats.find((c) => c.id === f.catId);
  const save = () => {
    if (!f.date) return;
    const out = { ...f, title: f.title.trim() || tx('Evento') };
    if (!out.end || out.end <= out.date || out.repeat !== 'none') delete out.end;
    if (isNew && asTask && bridgeActions.addTask) bridgeActions.addTask(out.title, { dueDate: out.date, dueTime: out.time || '' });
    onSave(out);
  };
  return (
    <div
      className="og-form"
      onKeyDown={(ev) => {
        if (ev.key === 'Enter' && !ev.shiftKey && ev.target.tagName !== 'TEXTAREA') {
          ev.preventDefault();
          save();
        }
      }}
    >
      <div className="og-row">
        <EmojiField value={f.emoji} onChange={(v) => set({ emoji: v })} fallback={cat && cat.emoji} />
        <input ref={titleRef} className="og-title-in" value={f.title} onChange={(ev) => set({ title: ev.target.value })} placeholder={tx('Nome do evento')} maxLength={80} />
      </div>
      <div className="og-row og-time">
        <label>
          <span className="og-lbl">{tx('Dia')}</span>
          <input type="date" value={f.date} onChange={(ev) => set({ date: ev.target.value })} />
        </label>
        <label>
          <span className="og-lbl">{tx('Hora')}</span>
          <input type="time" value={f.time || ''} onChange={(ev) => set({ time: ev.target.value })} />
        </label>
      </div>
      {f.repeat === 'none' && (
        <label className="og-row og-time">
          <span className="og-lbl">{tx('Até (vários dias)')}</span>
          <input type="date" value={f.end || ''} min={f.date} onChange={(ev) => set({ end: ev.target.value })} />
        </label>
      )}
      <label className="og-lbl">{tx('Repetir')}</label>
      <div className="og-seg four">
        {REPEATS.map(([k, n]) => (
          <button key={k} type="button" className={f.repeat === k ? 'on' : ''} onClick={() => set({ repeat: k })}>
            {tx(n)}
          </button>
        ))}
      </div>
      <label className="og-lbl">{tx('Categoria')}</label>
      <CatPicker cats={data.cats} value={f.catId} onChange={(v) => set({ catId: v })} />
      <details className="og-more" open={Boolean(f.color || f.notes)}>
        <summary>{tx('Cor e anotações')}</summary>
        <ColorRow value={f.color} onChange={(v) => set({ color: v })} />
        <textarea value={f.notes} onChange={(ev) => set({ notes: ev.target.value })} placeholder={tx('Anotações (opcional)')} rows={3} />
      </details>
      {isNew && bridgeActions.addTask && (
        <label className="og-switch">
          <input type="checkbox" checked={asTask} onChange={(ev) => setAsTask(ev.target.checked)} />
          {tx('Criar também nas Tarefas (com esta data)')}
        </label>
      )}
      <div className="og-actions">
        {!isNew && (
          <button type="button" className="danger" onClick={onDelete}>
            {tx('Excluir')}
          </button>
        )}
        <span className="og-gap" />
        <button type="button" className="primary" onClick={save} disabled={!f.date}>
          {isNew ? tx('Criar') : tx('Salvar')}
        </button>
      </div>
    </div>
  );
}
