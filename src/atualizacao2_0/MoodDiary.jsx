// =========================================================
// 📓 Diário de humor  ·  💭 Pensamentos  (abas do balão do herói)
// =========================================================
import React, { useEffect, useMemo, useState } from 'react';
import MoodIcon from '../shared/MoodIcon.jsx';
import { dailyStats, dayKey } from '../shared/activity.js';
import { openNoteInPanel } from '../shared/notesPanel.js';
import { moodByDay, moodInsights, readMoodLog } from './moodLog.js';
import { addThought, deleteThought, recentThoughts, thoughtTo, thoughtToNeuron } from './thoughts.js';
import { gameNow } from '../shared/gameDay.js';
import { weekLetters, tx } from '../i18n/index.jsx';

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const hhmm = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const brDate = (k) => k.split('-').reverse().join('/');
// "2 h 15 min", "40 min", "agora"
const dur = (ms) => {
  const m = Math.round((ms || 0) / 60000);
  if (m < 1) return 'agora';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
};

/* ---------- 💭 campo rápido (fica no topo do balão) ---------- */
export function ThoughtCapture({ mood, onSaved, playSound }) {
  const [text, setText] = useState('');
  const [ok, setOk] = useState(false);
  const save = () => {
    const t = text.trim();
    if (!t) return;
    addThought(t, mood);
    playSound && playSound('click');
    setText('');
    setOk(true);
    setTimeout(() => setOk(false), 1800);
    onSaved && onSaved();
  };
  return (
    <form
      className={`tb-capture ${ok ? 'ok' : ''}`}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <span aria-hidden="true">💭</span>
      <input
        value={text}
        maxLength={500}
        placeholder={ok ? tx('Anotado em 💭 Pensamentos!') : tx('No que você está pensando?')}
        onChange={(e) => setText(e.target.value)}
        aria-label={tx('Anotar um pensamento')}
      />
      <button type="submit" disabled={!text.trim()} title={tx('Guardar (Enter)')}>
        ↵
      </button>
    </form>
  );
}

/* ---------- 💭 lista de pensamentos ---------- */
export function ThoughtsView({ rev, playSound }) {
  const [tick, setTick] = useState(0);
  const [flashFor, setFlashFor] = useState(null);
  const [back, setBack] = useState('');
  const [delFor, setDelFor] = useState(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const list = useMemo(() => recentThoughts(40), [rev, tick]);
  const again = () => setTick((t) => t + 1);
  const click = () => playSound && playSound('click');
  const KIND = { task: tx('✅ tarefa'), neuron: tx('🧠 neurônio'), flash: tx('🎴 flashcard') };

  if (!list.length)
    return (
      <p className="tb-empty tb-th-empty">
        {tx('Escreva no campo acima e aperte')} <b>Enter</b>{tx(': a ideia fica guardada na pasta')} <b>{tx('💭 Pensamentos')}</b> {tx('das Notas, sem tirar você do que está fazendo.')}
      </p>
    );
  return (
    <div className="tb-th-list">
      {list.map((t) => (
        <div key={t.id} className={`tb-th ${t.done.length ? 'done' : ''}`}>
          <div className="tb-th-top">
            <span className="tb-th-emoji">{t.emoji ? <MoodIcon value={t.emoji} /> : '💭'}</span>
            <p title={t.text}>{t.text}</p>
          </div>
          <div className="tb-th-meta">
            <small>
              {dayKey(gameNow(t.at)) === dayKey() ? tx('hoje {v1}', { v1: hhmm(t.at) }) : `${brDate(dayKey(gameNow(t.at))).slice(0, 5)} ${hhmm(t.at)}`}
            </small>
            <div className="tb-th-btns">
              <button type="button" title={tx('Virar tarefa (na lista aberta do Checklist)')} disabled={t.done.includes('task')} onClick={() => (click(), thoughtTo('task', t.id, t.text), again())}>
                ✅
              </button>
              <button type="button" title={tx('Virar neurônio (vai para o mapa)')} disabled={t.isNeuron} onClick={() => (click(), thoughtToNeuron(t.id), again())}>
                🧠
              </button>
              <button type="button" title={tx('Virar flashcard')} disabled={t.done.includes('flash')} onClick={() => (click(), setBack(''), setFlashFor(flashFor === t.id ? null : t.id))}>
                🎴
              </button>
              <button type="button" title={tx('Abrir a nota')} onClick={() => (click(), openNoteInPanel(t.id))}>
                📝
              </button>
              {delFor === t.id ? (
                <button type="button" className="tb-th-del" onClick={() => (click(), deleteThought(t.id), setDelFor(null), again())}>
                  {tx('Apagar?')}
                </button>
              ) : (
                <button type="button" title={tx('Apagar')} onClick={() => (click(), setDelFor(t.id))}>
                  ✕
                </button>
              )}
            </div>
          </div>
          {t.done.length > 0 && <small className="tb-th-done">{tx('✓ Virou')} {t.done.map((k) => KIND[k]).join(', ')}</small>}
          {flashFor === t.id && (
            <form
              className="tb-prow tb-th-flash"
              onSubmit={(e) => {
                e.preventDefault();
                if (!back.trim()) return;
                click();
                thoughtTo('flash', t.id, t.text, back.trim());
                setFlashFor(null);
                again();
              }}
            >
              <input autoFocus value={back} maxLength={300} placeholder={tx('Verso da carta (a resposta)…')} onChange={(e) => setBack(e.target.value)} />
              <button type="submit" disabled={!back.trim()} title={tx('Criar a carta no deck 💭 Pensamentos')}>
                ＋
              </button>
            </form>
          )}
        </div>
      ))}
    </div>
  );
}

/* ---------- 📓 calendário do humor + cruzamentos ---------- */
export function MoodDiary({ moods }) {
  const [rev, setRev] = useState(0);
  useEffect(() => {
    const on = () => setRev((r) => r + 1);
    window.addEventListener('orbe-mood-changed', on);
    return () => window.removeEventListener('orbe-mood-changed', on);
  }, []);
  const [month, setMonth] = useState(() => {
    const d = gameNow();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const [sel, setSel] = useState(dayKey());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const log = useMemo(() => readMoodLog(), [rev]);
  const byDay = useMemo(() => moodByDay(log), [log]);
  // relê os números do dia junto com o diário
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stats = useMemo(() => dailyStats(), [log]);
  const insights = useMemo(() => moodInsights(byDay, stats), [byDay, stats]);
  const nameOf = (e, fallback) => (moods.find((m) => m[0] === e) || [])[1] || fallback || '';

  const first = new Date(month.y, month.m, 1);
  const daysIn = new Date(month.y, month.m + 1, 0).getDate();
  const cells = [...Array(first.getDay()).fill(null), ...Array.from({ length: daysIn }, (_, i) => dayKey(new Date(month.y, month.m, i + 1)))];
  const today = dayKey();
  const go = (n) => setMonth(({ y, m }) => ({ y: m + n < 0 ? y - 1 : m + n > 11 ? y + 1 : y, m: (m + n + 12) % 12 }));
  const isNow = month.y === gameNow().getFullYear() && month.m === gameNow().getMonth();

  // humor mais comum do mês
  const monthDays = cells.filter((k) => k && byDay[k]);
  const counts = new Map();
  monthDays.forEach((k) => counts.set(byDay[k].e, (counts.get(byDay[k].e) || 0) + 1));
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);

  const day = byDay[sel];
  const st = stats[sel] || {};

  return (
    <div className="tb-diary">
      <div className="tb-cal-head">
        <button type="button" onClick={() => go(-1)} aria-label={tx('Mês anterior')}>
          ‹
        </button>
        <b>
          {tx(MONTHS[month.m])} {month.y}
        </b>
        <button type="button" onClick={() => go(1)} disabled={isNow} aria-label={tx('Próximo mês')}>
          ›
        </button>
      </div>
      <div className="tb-cal">
        {weekLetters().map((w, i) => (
          <small key={i}>{w}</small>
        ))}
        {cells.map((k, i) =>
          k ? (
            <button
              key={k}
              type="button"
              className={`${byDay[k] ? 'has' : ''} ${k === today ? 'today' : ''} ${k === sel ? 'sel' : ''}`}
              disabled={k > today}
              onClick={() => setSel(k)}
              title={byDay[k] ? `${brDate(k)} · ${nameOf(byDay[k].e, byDay[k].name)}` : brDate(k)}
            >
              {byDay[k] ? <MoodIcon value={byDay[k].e} /> : <i>{Number(k.slice(8))}</i>}
            </button>
          ) : (
            <span key={`x${i}`} />
          )
        )}
      </div>

      <div className="tb-day">
        <b>{sel === today ? tx('Hoje') : brDate(sel)}</b>
        {day ? (
          <>
            {/* linha do tempo do humor no dia: horário, emoji e quanto tempo durou */}
            <ol className="tb-mood-line">
              {day.entries.map((x, i) => (
                <li key={i} className={x.e === day.e ? 'main' : ''} title={nameOf(x.e, x.name)}>
                  <small>{hhmm(x.at)}</small>
                  <span className="tb-ml-dot">
                    <MoodIcon value={x.e} />
                  </span>
                  <span className="tb-ml-name">{nameOf(x.e, x.name)}</span>
                  <em>{dur(x.ms)}</em>
                </li>
              ))}
            </ol>
            <small className="tb-day-main">
              {tx('Humor do dia:')} <MoodIcon value={day.e} /> {nameOf(day.e, day.name)} {tx('· o que ficou mais tempo')}
            </small>
          </>
        ) : (
          <small className="tb-day-none">{sel === today ? tx('Escolha um humor na aba Humor para marcar o dia.') : tx('Nenhum humor marcado neste dia.')}</small>
        )}
        {(st.focus || st.tasks || st.flash) > 0 && (
          <small className="tb-day-stats">
            {st.focus ? tx('⏱ {focus} min de foco', { focus: st.focus }) : ''}
            {st.tasks ? tx(' · ✅ {tasks} tarefa{v2}', { tasks: st.tasks, v2: st.tasks > 1 ? 's' : '' }) : ''}
            {st.flash ? tx(' · 🎴 {flash} carta{v2}', { flash: st.flash, v2: st.flash > 1 ? 's' : '' }) : ''}
          </small>
        )}
      </div>

      {top.length > 0 && (
        <>
          <small className="tb-label">{tx('Mais comum no mês')}</small>
          <div className="tb-top">
            {top.map(([e, n]) => (
              <span key={e.slice(-24)}>
                <MoodIcon value={e} /> {nameOf(e)} <b>{n}</b>
              </span>
            ))}
          </div>
        </>
      )}

      <small className="tb-label">{tx('O que os seus dias mostram')}</small>
      {insights.length ? (
        <ul className="tb-insights">
          {insights.map((x, i) => (
            <li key={i} className={x.up === false ? 'down' : ''}>
              <span className="tb-ins-ic">
                <MoodIcon value={x.e} />
              </span>
              <span>{x.text}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="tb-empty">{tx('Marque seu humor por alguns dias: com 3 dias de um mesmo humor, aparecem aqui comparações com o seu foco, tarefas e estudos.')}</p>
      )}
    </div>
  );
}
