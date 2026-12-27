// =========================================================
// 🧠 CHEFE CÉREBRO
// • ChefeSprite: o Orbe com mãos (desenhado aqui, na cor do tema)
// • ChefeOverlay: aparece no canto da tela para supervisionar a rotina
//   e perguntar se você concluiu alguma atividade (Sim → quais)
// • ChefeStats: as estatísticas de tudo o que foi respondido
// =========================================================
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { getLocale, tx } from '../i18n/index.jsx';
import { answerChefe, chefeDismiss, pendingItems, useChefeQueue } from './rotinasEngine.js';
import { JUST_REASONS, countDays, indexLog, reasonOf } from './faltas.js';
import { factsOf } from './chefeFatos.js';
import { closingText } from './chefeMente.js';
import FreqCal from './FreqCal.jsx';
import { delayDebt, finishRun, setJust, skipToday, delayLoggedToday, delayNow, missedOf, runOf, waitingCheckIn, getRotinas, localDay, routineDay, resumeRun, startNow, statusOf, uniqueDelays, useRotinas } from './rotinasStore.js';
import WorkPanel from './WorkPanel.jsx';
import RtIcon from './RtIcon.jsx';
import Emo from '../shared/Emo.jsx';
import './chefe.css';

const fmtMinutes = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${String(Math.round(m % 60)).padStart(2, '0')}` : `${Math.round(m)}min`);

/** O cérebro com o orbe orbitando e as mãos (prancheta e lápis). mood: 'calm' | 'ask' | 'angry' | 'happy' */
export function ChefeSprite({ size = 96, mood = 'calm', className = '' }) {
  const orbit = 'M12 0 A48 14 0 1 0 108 0 A48 14 0 1 0 12 0';
  const dur = mood === 'ask' ? '2.4s' : mood === 'angry' ? '1.6s' : '4s';
  return (
    <svg className={`chefe-sprite is-${mood} ${className}`} width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <radialGradient id="chefe-brain" cx="40%" cy="30%" r="75%">
          <stop offset="0" style={{ stopColor: '#ffe4f1' }} />
          <stop offset="0.45" style={{ stopColor: '#f9a8d4' }} />
          <stop offset="1" style={{ stopColor: '#db2777' }} />
        </radialGradient>
        <radialGradient id="chefe-orb" cx="35%" cy="30%" r="70%">
          {/* as cores do orbe do ícone do ORBE-G */}
          <stop offset="0" style={{ stopColor: '#ede9fe' }} />
          <stop offset="0.35" style={{ stopColor: '#a78bfa' }} />
          <stop offset="0.75" style={{ stopColor: '#8b5cf6' }} />
          <stop offset="1" style={{ stopColor: '#5b3bb5' }} />
        </radialGradient>
      </defs>
      {/* órbita (atrás do cérebro) com o orbe passando por trás */}
      <g transform="translate(0 54) rotate(-14 60 0)">
        <path className="chefe-ring" d="M12 0 A48 14 0 0 1 108 0" fill="none" strokeWidth="2.2" strokeDasharray="3 4" />
        <circle r="5" fill="url(#chefe-orb)" className="chefe-orb is-back">
          <animateMotion dur={dur} repeatCount="indefinite" path={orbit} />
          <animate attributeName="opacity" values="0;1" keyTimes="0;0.5" calcMode="discrete" dur={dur} repeatCount="indefinite" />
        </circle>
      </g>
      {/* o cérebro */}
      <g className="chefe-body">
        <path
          d="M34 60 C24 60 22 46 30 42 C28 32 38 26 46 29 C50 22 62 22 66 28 C74 23 86 28 86 37 C95 39 97 52 90 57 C93 66 84 74 76 71 C72 78 60 79 56 73 C48 78 36 74 38 66 C33 66 31 62 34 60 Z"
          fill="url(#chefe-brain)"
          stroke="#9d174d"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <g fill="none" stroke="#9d174d" strokeWidth="1.8" strokeLinecap="round" opacity="0.75">
          <path d="M61 27 C57 40 64 52 58 73" />
          <path d="M40 40 C47 42 46 49 39 52" />
          <path d="M48 31 C53 36 49 40 54 43" />
          <path d="M73 30 C68 36 73 40 68 45" />
          <path d="M81 44 C74 46 77 52 84 54" />
          <path d="M44 60 C50 58 52 64 47 68" />
          <path d="M71 58 C66 62 70 67 76 66" />
        </g>
        <ellipse cx="44" cy="36" rx="7" ry="3.5" fill="#fff" opacity="0.45" transform="rotate(-25 44 36)" />
      </g>
      {/* órbita (na frente) com o orbe passando pela frente */}
      <g transform="translate(0 54) rotate(-14 60 0)">
        <path className="chefe-ring" d="M108 0 A48 14 0 0 1 12 0" fill="none" strokeWidth="2.2" strokeDasharray="3 4" />
        <circle r="6" fill="url(#chefe-orb)" className="chefe-orb">
          <animateMotion dur={dur} repeatCount="indefinite" path={orbit} />
          <animate attributeName="opacity" values="1;0" keyTimes="0;0.5" calcMode="discrete" dur={dur} repeatCount="indefinite" />
        </circle>
      </g>
      {/* mão esquerda: segura a prancheta */}
      <g className="chefe-hand chefe-hand-l">
        <rect x="2" y="74" width="20" height="25" rx="3" fill="#f5efe0" stroke="#1e1b2e" strokeWidth="2" />
        <rect x="8" y="71" width="8" height="5" rx="1.5" fill="#94a3b8" stroke="#1e1b2e" strokeWidth="1.5" />
        <path d="M6 83 h12 M6 88 h12 M6 93 h8" stroke="#64748b" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="20" cy="86" r="7.5" fill="#fff" stroke="#1e1b2e" strokeWidth="2" />
        <path d="M14 82 q-3 -1 -3 3" fill="none" stroke="#1e1b2e" strokeWidth="1.6" strokeLinecap="round" />
      </g>
      {/* mão direita: segura o lápis (anotando) */}
      <g className="chefe-hand chefe-hand-r">
        <g transform="rotate(32 100 86)">
          <rect x="97" y="62" width="7" height="26" rx="1.5" fill="#fbbf24" stroke="#1e1b2e" strokeWidth="1.6" />
          <rect x="97" y="58" width="7" height="6" rx="1.5" fill="#f472b6" stroke="#1e1b2e" strokeWidth="1.6" />
          <path d="M97 88 L100.5 97 L104 88 Z" fill="#fde7c4" stroke="#1e1b2e" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M99.6 94.5 L100.5 97 L101.4 94.5 Z" fill="#1e1b2e" />
        </g>
        <ellipse cx="101" cy="84" rx="9" ry="8" fill="#fff" stroke="#1e1b2e" strokeWidth="2" />
        <path d="M94 80 q4 -3 9 -1 M95 85 q5 -2 10 0" fill="none" stroke="#1e1b2e" strokeWidth="1.5" strokeLinecap="round" />
        <ellipse cx="94.5" cy="87" rx="3.6" ry="3" fill="#fff" stroke="#1e1b2e" strokeWidth="1.6" />
      </g>
    </svg>
  );
}

const moodOf = (m) => (!m ? 'calm' : m.kind === 'ask' ? 'ask' : m.kind === 'nag' ? 'angry' : m.mood || 'happy');

/** O Chefe aparecendo no canto da tela (uma fala por vez) */
export function ChefeOverlay({ pid, playSound }) {
  const queue = useChefeQueue();
  const rot = useRotinas();
  // cobrança que não vale mais (a rotina já começou, voltou, foi pulada…): sai da fila
  useEffect(() => {
    queue.forEach((q) => {
      // recado de outro dia ou dica de uma rotina que já parou: não vale mais
      const own = rot.data.routines.find((x) => x.id === q.rid);
      if ((q.rid && !own) || (q.day && q.day !== (own ? routineDay(own) : localDay()) && !q.just) || (q.tag === 'hint' && own && statusOf(own).status !== 'running')) return chefeDismiss(q.id);
      if (q.kind !== 'nag') return undefined;
      const rr = rot.data.routines.find((x) => x.id === q.rid);
      const st = rr ? statusOf(rr).status : 'off';
      const waiting = rr && st === 'running' && waitingCheckIn(runOf(rr.id));
      if (q.resume ? st !== 'paused' : st !== 'ready' && !waiting) chefeDismiss(q.id);
      return undefined;
    });
  }, [queue, rot]);
  const msg = queue[0] || null;
  const asks = queue.filter((q) => q.kind === 'ask').length;
  const [leaving, setLeaving] = useState(false);
  const [list, setList] = useState(null); // respondeu Sim: as atividades de hoje que faltam
  const [picked, setPicked] = useState(() => new Set());
  useEffect(() => {
    if (!msg) return undefined;
    setLeaving(false);
    setList(null);
    setPicked(new Set());
    if (playSound) playSound('tick');
    // ele só sai quando você responde (nada de sumir sozinho)
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- uma vez por fala
  }, [msg && msg.id]);
  if (!msg || typeof document === 'undefined') return null;
  const r = getRotinas().data.routines.find((x) => x.id === msg.rid);
  const close = () => {
    setLeaving(true);
    setTimeout(() => chefeDismiss(msg.id), 200);
  };
  const click = () => playSound && playSound('click');
  const picking = msg.kind === 'ask' && list;
  return createPortal(
    <div className={`chefe-pop ${leaving ? 'is-leaving' : ''} is-${msg.kind}`} role="dialog" aria-label={tx('Chefe Cérebro')} data-no-wm="">
      <ChefeSprite size={92} mood={moodOf(msg)} className="chefe-pop-sprite" />
      <div className="chefe-bubble">
        <div className="chefe-bubble-head">
          <b>{tx('Chefe Cérebro')}</b>
          {r && (
            <small>
              <Emo value={r.emoji} /> {r.name}
            </small>
          )}
        </div>
        <p>{msg.closing && r ? closingText(factsOf(r, pid)) : picking ? tx('Quais você concluiu?') : msg.text}</p>
        {/* falta: dá para justificar aqui mesmo */}
        {msg.just && r && (
          <div className="chefe-just">
            {JUST_REASONS.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  click();
                  setJust(r, msg.just, w.id);
                  close();
                }}
              >
                <RtIcon name={w.icon} size={13} /> {tx(w.name)}
              </button>
            ))}
          </div>
        )}
        {msg.kind === 'say' && (
          <div className="chefe-actions">
            {msg.acts && msg.acts.includes('finish') && r && (
              <button
                type="button"
                className="chefe-yes"
                onClick={() => {
                  if (playSound) playSound('success');
                  chefeDismiss(msg.id);
                  finishRun(r);
                }}
              >
                <RtIcon name="check" /> {tx('Concluir agora')}
              </button>
            )}
            <button type="button" className={(msg.acts && msg.acts.length) || msg.just ? 'chefe-later' : 'chefe-yes'} onClick={() => (click(), close())}>
              {msg.just ? tx('Não teve motivo') : msg.acts && msg.acts.length ? tx('Continuar') : tx('Entendi')}
            </button>
          </div>
        )}
        {picking && (
          <>
            <div className="chefe-picks">
              {list.map(({ item, label, icon }) => {
                const on = picked.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    className={on ? 'on' : ''}
                    onClick={() => {
                      click();
                      setPicked((old) => {
                        const next = new Set(old);
                        if (on) next.delete(item.id);
                        else next.add(item.id);
                        return next;
                      });
                    }}
                  >
                    <i>{on && <RtIcon name="check" size={12} />}</i>
                    <span>{icon ? <Emo value={icon} /> : <RtIcon name={item.type} size={14} />}</span>
                    <em>{label}</em>
                  </button>
                );
              })}
            </div>
            <div className="chefe-actions">
              <button
                type="button"
                className="chefe-yes"
                disabled={!picked.size}
                onClick={() => {
                  if (playSound) playSound('success');
                  answerChefe(msg, list.filter((x) => picked.has(x.item.id)), pid);
                }}
              >
                <RtIcon name="check" /> {picked.size > 1 ? tx('Concluí {n}', { n: picked.size }) : tx('Concluí')}
              </button>
              <button type="button" className="chefe-later" onClick={() => (click(), setList(null), setPicked(new Set()))}>
                {tx('Voltar')}
              </button>
            </div>
          </>
        )}
        {msg.kind === 'ask' && !picking && (
          <div className="chefe-actions">
            <button
              type="button"
              className="chefe-yes"
              onClick={() => {
                click();
                const todo = r ? pendingItems(r, pid, { all: true }) : [];
                if (todo.length === 1) {
                  // só faltava uma: o Sim já marca
                  if (playSound) playSound('success');
                  answerChefe(msg, todo, pid);
                } else if (todo.length) setList(todo);
                else close(); // já estava tudo marcado
              }}
            >
              <RtIcon name="check" /> {tx('Sim')}
            </button>
            <button
              type="button"
              className="chefe-no"
              onClick={() => {
                click();
                close();
              }}
            >
              <RtIcon name="x" /> {tx('Não')}
            </button>
            {asks > 1 && <span className="chefe-count">{tx('+{n} pergunta(s)', { n: asks - 1 })}</span>}
          </div>
        )}
        {msg.kind === 'nag' && r && (
          <div className="chefe-actions">
            <button
              type="button"
              className="chefe-yes"
              onClick={() => {
                click();
                if (msg.resume) resumeRun(r);
                else startNow(r);
                chefeDismiss(msg.id);
              }}
            >
              <RtIcon name="play" /> {msg.resume ? tx('Retomar') : tx('Começar')}
            </button>
            <button type="button" className="chefe-later" onClick={() => (click(), close())}>
              {msg.resume ? tx('Agora não') : tx('Lembrar depois')}
            </button>
            {msg.skip && (
              <button type="button" className="chefe-later" onClick={() => (click(), skipToday(r), chefeDismiss(msg.id))}>
                {tx('Pular hoje')}
              </button>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

// ---------- estatísticas ----------
const DIFF = [
  { max: 0.25, label: 'Fácil', color: '#22c55e' },
  { max: 0.5, label: 'Médio', color: '#eab308' },
  { max: 0.75, label: 'Difícil', color: '#f97316' },
  { max: 1.01, label: 'Muito difícil', color: '#ef4444' }
];
const diffOf = (v) => DIFF.find((d) => v < d.max) || DIFF[3];
const pct = (v) => `${Math.round(v * 100)}%`;
const PERIODS = [
  [7, '7 dias'],
  [30, '30 dias'],
  [0, 'Tudo']
];

/** embedded: dentro da janela das Rotinas (troca o conteúdo, sem abrir outra janela) */
export function ChefeStats({ onClose, playSound, embedded = false }) {
  const { data, log: allLog } = useRotinas();
  // só as rotinas que existem (as excluídas não aparecem mais)
  const log = useMemo(() => {
    const ids = new Set(data.routines.map((x) => x.id));
    return allLog.filter((a) => ids.has(a.rid));
  }, [allLog, data.routines]);
  const [rid, setRid] = useState('all');
  const [days, setDays] = useState(30);
  const click = () => playSound && playSound('click');
  const close = () => (click(), onClose());

  const answers = useMemo(() => {
    const since = days ? localDay(Date.now() - (days - 1) * 86400000) : '';
    return log.filter((a) => (a.ans === 'sim' || a.ans === 'nao') && (rid === 'all' || a.rid === rid) && (!since || a.date >= since));
  }, [log, rid, days]);

  const stats = useMemo(() => {
    const yes = answers.filter((a) => a.ans === 'sim').length;
    // por atividade
    const by = new Map();
    answers.forEach((a) => {
      const key = `${a.rid}|${a.itemId}`;
      const o = by.get(key) || { key, label: a.label, rname: a.rname, sim: 0, nao: 0, hours: new Map() };
      o.label = a.label || o.label;
      o[a.ans] += 1;
      if (a.ans === 'nao') o.hours.set(a.hour, (o.hours.get(a.hour) || 0) + 1);
      by.set(key, o);
    });
    const acts = [...by.values()]
      .map((o) => {
        const worst = [...o.hours.entries()].sort((a, b) => b[1] - a[1])[0];
        return { ...o, n: o.sim + o.nao, diff: o.nao / Math.max(1, o.sim + o.nao), worstHour: worst ? worst[0] : null };
      })
      .sort((a, b) => b.diff - a.diff || b.n - a.n);
    // por horário
    const hours = Array.from({ length: 24 }, (_, h) => ({ h, sim: 0, nao: 0 }));
    answers.forEach((a) => {
      if (Number.isInteger(a.hour)) hours[a.hour][a.ans] += 1;
    });
    const used = hours.filter((x) => x.sim + x.nao > 0);
    const hMin = used.length ? Math.max(0, used[0].h - 1) : 8;
    const hMax = used.length ? Math.min(23, used[used.length - 1].h + 1) : 18;
    const hourRows = hours.slice(hMin, hMax + 1);
    const hourMax = Math.max(1, ...hourRows.map((x) => x.sim + x.nao));
    const rated = used.filter((x) => x.sim + x.nao >= 2).map((x) => ({ ...x, rate: x.sim / (x.sim + x.nao) }));
    const best = rated.slice().sort((a, b) => b.rate - a.rate)[0] || null;
    const worst = rated.slice().sort((a, b) => a.rate - b.rate)[0] || null;
    // últimas 8 semanas
    const weeks = Array.from({ length: 8 }, (_, i) => {
      const end = Date.now() - (7 - i) * 7 * 86400000;
      const from = localDay(end - 6 * 86400000);
      const to = localDay(end);
      const list = log.filter((a) => (a.ans === 'sim' || a.ans === 'nao') && (rid === 'all' || a.rid === rid) && a.date >= from && a.date <= to);
      const s = list.filter((a) => a.ans === 'sim').length;
      return { from, n: list.length, rate: list.length ? s / list.length : null };
    });
    return { yes, total: answers.length, acts, hourRows, hourMax, best, worst, weeks };
  }, [answers, log, rid]);

  const hard = stats.acts.find((a) => a.n >= 1 && a.diff > 0) || null;
  // atrasando agora: no horário e ainda sem clicar em Começar (atualiza a cada 30 s)
  const [tickNow, setTickNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setTickNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const liveLate = data.routines
    .filter((r) => !r.disabled && r.countDelay !== false && (rid === 'all' || r.id === rid) && (statusOf(r, tickNow).status === 'ready' || waitingCheckIn(runOf(r.id))) && !delayLoggedToday(r.id, allLog))
    .map((r) => ({ r, min: delayNow(r, tickNow) }))
    .filter((x) => x.min >= 1);
  // ⏰ atrasos (rotinas com "Contar atraso")
  const delays = useMemo(() => {
    const since = days ? localDay(Date.now() - (days - 1) * 86400000) : '';
    const list = uniqueDelays(log).filter((x) => !x.missed && (rid === 'all' || x.rid === rid) && (!since || x.date >= since));
    const late = list;
    const avg = late.length ? late.reduce((n, x) => n + (x.delayMin || 0), 0) / late.length : 0;
    const max = late.reduce((m, x) => Math.max(m, x.delayMin || 0), 0);
    const by = new Map();
    list.forEach((x) => {
      const o = by.get(x.rid) || { rid: x.rid, name: x.rname || x.label, n: 0, sum: 0 };
      o.n += 1;
      o.sum += x.delayMin || 0;
      by.set(x.rid, o);
    });
    const rows = [...by.values()].map((o) => ({ ...o, avg: o.n ? o.sum / o.n : 0 })).sort((a, b) => b.avg - a.avg);
    const rowMax = Math.max(1, ...rows.map((o) => o.avg));
    const paid = log.filter((x) => x.type === 'pay' && (rid === 'all' || x.rid === rid)).reduce((n, x) => n + (x.payMin || 0), 0);
    const extraEarned = log.filter((x) => x.type === 'extra' && (rid === 'all' || x.rid === rid)).reduce((n, x) => n + (x.extraMin || 0), 0);
    const extraUsed = log.filter((x) => x.type === 'pay' && x.fromExtra && (rid === 'all' || x.rid === rid)).reduce((n, x) => n + (x.payMin || 0), 0);
    return { list, late, avg, max, rows, rowMax, paid, left: data.routines.filter((r) => rid === 'all' || r.id === rid).reduce((n, r) => n + delayDebt(r.id, log).leftLate, 0), extraLeft: Math.max(0, extraEarned - extraUsed) };
  }, [log, rid, days, data.routines]);
  // faltas: dias em que a rotina nem começou (cada uma deve o tempo inteiro dela)
  const absences = useMemo(() => {
    const since = days ? localDay(Date.now() - (days - 1) * 86400000) : '';
    const mine = missedOf(log).filter((x) => rid === 'all' || x.rid === rid);
    const list = mine.filter((x) => !since || x.date >= since).sort((a, b) => b.date.localeCompare(a.date));
    const rows = data.routines
      .filter((r) => rid === 'all' || r.id === rid)
      .map((r) => {
        const own = list.filter((x) => x.rid === r.id);
        return { r, n: own.length, min: own.reduce((n, x) => n + (x.delayMin || 0), 0), dates: own.map((x) => x.date), left: delayDebt(r.id, log).leftMissed };
      })
      .filter((o) => o.n || o.left)
      .sort((a, b) => b.left - a.left || b.min - a.min);
    // J: dias justificados no período, por motivo
    const why = new Map();
    data.routines
      .filter((r) => rid === 'all' || r.id === rid)
      .forEach((r) => Object.entries(r.justDates || {}).forEach(([dk, j]) => (!since || dk >= since) && dk <= localDay() && why.set(j.why, (why.get(j.why) || 0) + 1)));
    return { why: [...why].sort((a, b) => b[1] - a[1]), n: list.length, min: list.reduce((n, x) => n + (x.delayMin || 0), 0), rows, left: rows.reduce((n, o) => n + o.left, 0), rowMax: Math.max(1, ...rows.map((o) => o.left)) };
  }, [log, rid, days, data.routines]);
  // frequência do período: dias feitos, faltas, folgas, férias e justificados
  const shown = useMemo(() => data.routines.filter((r) => rid === 'all' || r.id === rid), [data.routines, rid]);
  const freq = useMemo(() => {
    const today = localDay();
    const first = log.reduce((m, a) => (a.date && a.date < m ? a.date : m), today);
    return countDays(shown, indexLog(log), days ? localDay(Date.now() - (days - 1) * 86400000) : first, today, routineDay);
  }, [shown, log, days]);
  const mins = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${String(Math.round(m % 60)).padStart(2, '0')}` : `${Math.round(m)}min`);
  const recent = answers.slice(-30).reverse();
  const time = (t) => new Date(t).toLocaleString(getLocale(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

  // linha das semanas
  const W = 520;
  const H = 120;
  const pts = stats.weeks.map((w, i) => (w.rate === null ? null : [20 + (i * (W - 40)) / 7, H - 18 - w.rate * (H - 36)]));
  const path = pts
    .filter(Boolean)
    .map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
    .join(' ');

  const content = (
      <>
        <header className="cs-head">
          <ChefeSprite size={56} mood={stats.total && stats.yes / stats.total >= 0.6 ? 'happy' : stats.total ? 'angry' : 'calm'} />
          <div className="cs-title">
            <h3>{embedded ? tx('Estatísticas de Rotina') : tx('Chefe Cérebro')}</h3>
            <small>{tx('Tudo o que você respondeu sobre as suas rotinas')}</small>
          </div>
          {!embedded && (
            <button type="button" className="dh-close cs-close" onClick={close} title={tx('Fechar (Esc)')}>
              ✕
            </button>
          )}
        </header>

        <div className="cs-tools">
          <div className="cs-chips">
            <button type="button" className={rid === 'all' ? 'on' : ''} onClick={() => (click(), setRid('all'))}>
              {tx('Todas')}
            </button>
            {data.routines.map((r) => (
              <button key={r.id} type="button" className={rid === r.id ? 'on' : ''} onClick={() => (click(), setRid(r.id))}>
                <Emo value={r.emoji} /> {r.name}
              </button>
            ))}
          </div>
          <div className="cs-seg">
            {PERIODS.map(([v, l]) => (
              <button key={v} type="button" className={days === v ? 'on' : ''} onClick={() => (click(), setDays(v))}>
                {tx(l)}
              </button>
            ))}
          </div>
        </div>

        <div className="cs-body">
        {data.routines.length > 0 && <WorkPanel routines={data.routines} log={log} rid={rid} />}
        {shown.length > 0 && (
          <section className="cs-card">
            <h4><RtIcon name="calendar" /> {tx('Frequência')}</h4>
            <div className="cs-kpis cs-kpis-sm">
              {[
                [freq.rate === null ? '—' : pct(freq.rate), 'presença no período'],
                [freq.came, 'dias feitos'],
                [freq.missed, 'faltas'],
                [freq.folga + freq.off, 'folgas'],
                [freq.ferias, 'dias de férias'],
                [freq.just, 'dias justificados']
              ].map(([v, l]) => (
                <div key={l} className="cs-kpi">
                  <b>{tx(v)}</b>
                  <small>{tx(l)}</small>
                </div>
              ))}
            </div>
            <FreqCal routines={shown} log={log} click={click} />
          </section>
        )}
        {!stats.total && !delays.list.length && !absences.rows.length ? (
          <div className="cs-empty">
            <ChefeSprite size={110} mood="ask" />
            <p>{tx('Ainda não tenho nada anotado aqui. Quando uma rotina estiver rodando, eu apareço de vez em quando para perguntar se as atividades foram feitas.')}</p>
          </div>
        ) : (
          <>
            {stats.total > 0 && (
            <div className="cs-kpis">
              <div className="cs-kpi main">
                <b>{pct(stats.yes / stats.total)}</b>
                <small>{tx('cumprido')}</small>
              </div>
              <div className="cs-kpi">
                <b>{stats.total}</b>
                <small>{tx('respostas')}</small>
              </div>
              <div className="cs-kpi">
                <b>{hard ? hard.label : '—'}</b>
                <small>{tx('mais difícil')}</small>
              </div>
              <div className="cs-kpi">
                <b>{stats.best ? `${String(stats.best.h).padStart(2, '0')}h` : '—'}</b>
                <small>{tx('melhor horário')}</small>
              </div>
              <div className="cs-kpi">
                <b>{stats.worst && stats.worst !== stats.best ? `${String(stats.worst.h).padStart(2, '0')}h` : '—'}</b>
                <small>{tx('horário mais difícil')}</small>
              </div>
            </div>
            )}

            {(delays.list.length > 0 || liveLate.length > 0 || data.routines.length > 0) && (
              <section className="cs-card">
                <h4><RtIcon name="alarm" /> {tx('Atrasos')}</h4>
                <p className="cs-hint">{tx('O atraso conta do horário de início até você clicar em Começar (nas rotinas com “Contar atraso” e sem “Começar sozinha”).')}</p>
                {liveLate.map(({ r, min }) => (
                  <div key={r.id} className="cs-live-late">
                    <Emo value={r.emoji} /> <b>{r.name}</b> {tx('está atrasando agora:')} <em>{fmtMinutes(min)}</em>
                  </div>
                ))}
                <div className="cs-kpis cs-kpis-sm">
                  <div className="cs-kpi">
                    <b>{delays.late.length}</b>
                    <small>{tx('vezes atrasado')}</small>
                  </div>
                  <div className="cs-kpi">
                    <b>{delays.late.length ? mins(delays.avg) : '—'}</b>
                    <small>{tx('atraso médio')}</small>
                  </div>
                  <div className="cs-kpi">
                    <b>{delays.late.length ? mins(delays.max) : '—'}</b>
                    <small>{tx('maior atraso')}</small>
                  </div>
                  <div className="cs-kpi">
                    <b style={{ color: delays.left ? '#f87171' : '#4ade80' }}>{delays.left ? mins(delays.left) : <RtIcon name="check" size={18} />}</b>
                    <small>{tx('devendo (já pagou {p})', { p: mins(delays.paid) })}</small>
                  </div>
                  <div className="cs-kpi">
                    <b style={{ color: '#4ade80' }}>{delays.extraLeft ? `+${mins(delays.extraLeft)}` : '—'}</b>
                    <small>{tx('hora extra guardada')}</small>
                  </div>
                </div>
                <div className="cs-acts">
                  {delays.rows.map((o) => (
                    <div key={o.rid} className="cs-act">
                      <span className="cs-act-name">
                        <b>{o.name}</b>
                        <small>
                          {o.n} {tx('atraso(s)')}
                        </small>
                      </span>
                      <span className="cs-bar">
                        <i style={{ width: `${Math.max(4, (o.avg / delays.rowMax) * 100)}%`, background: '#fb923c' }} />
                      </span>
                      <span className="cs-tag" style={{ color: '#fb923c', borderColor: '#fb923c' }}>
                        {o.n ? `${tx('média')} ${mins(o.avg)}` : tx('só faltas')}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {data.routines.length > 0 && (
              <section className="cs-card">
                <h4><RtIcon name="hourglass" /> {tx('Rotinas devendo')}</h4>
                <p className="cs-hint">{tx('Cada falta (dia em que a rotina nem começou) deve o tempo inteiro dela. Folga, férias, dia pulado e dia justificado não contam. Para pagar, use o “Pagar” na rotina.')}</p>
                <div className="cs-kpis cs-kpis-sm">
                  <div className="cs-kpi">
                    <b>{absences.n}</b>
                    <small>{tx('faltas no período')}</small>
                  </div>
                  <div className="cs-kpi">
                    <b>{absences.min ? mins(absences.min) : '—'}</b>
                    <small>{tx('horas faltadas no período')}</small>
                  </div>
                  <div className="cs-kpi">
                    <b style={{ color: absences.left ? '#f87171' : '#4ade80' }}>{absences.left ? mins(absences.left) : <RtIcon name="check" size={18} />}</b>
                    <small>{tx('devendo por faltas (total)')}</small>
                  </div>
                </div>
                {absences.why.length > 0 && (
                  <p className="cs-just">
                    <b className="rt-folga-badge is-j">J</b> {tx('Dias justificados')}:
                    {absences.why.map(([id, n]) => (
                      <span key={id}>
                        <RtIcon name={reasonOf(id).icon} size={13} /> {tx(reasonOf(id).name)} <b>{n}</b>
                      </span>
                    ))}
                  </p>
                )}
                <div className="cs-acts">
                  {absences.rows.map((o) => (
                    <div key={o.r.id} className="cs-act">
                      <span className="cs-act-name">
                        <b><Emo value={o.r.emoji} /> {o.r.name}</b>
                        <small>
                          {o.n} {tx('falta(s)')}
                          {o.dates.length > 0 && ` · ${o.dates.slice(0, 5).map((dk) => `${dk.slice(8)}/${dk.slice(5, 7)}`).join(', ')}${o.dates.length > 5 ? '…' : ''}`}
                        </small>
                      </span>
                      <span className="cs-bar">
                        <i style={{ width: `${o.left ? Math.max(4, (o.left / absences.rowMax) * 100) : 0}%`, background: '#f87171' }} />
                      </span>
                      <span className="cs-tag" style={o.left ? { color: '#f87171', borderColor: '#f87171' } : { color: '#4ade80', borderColor: '#4ade80' }}>
                        {o.left ? tx('deve {t}', { t: mins(o.left) }) : tx('pago')}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="cs-card">
              <h4>{tx('Dificuldade por atividade')}</h4>
              <p className="cs-hint">{tx('Quanto mais “Não”, mais difícil. O horário é quando você mais disse “Não”.')}</p>
              <div className="cs-acts">
                {stats.acts.slice(0, 12).map((a) => {
                  const d = diffOf(a.diff);
                  return (
                    <div key={a.key} className="cs-act" title={tx('{sim} sim · {nao} não', { sim: a.sim, nao: a.nao })}>
                      <span className="cs-act-name">
                        <b>{a.label}</b>
                        <small>
                          {rid === 'all' ? `${a.rname} · ` : ''}
                          {a.n} {tx('resp.')}
                          {a.worstHour !== null ? ` · ${tx('trava às')} ${String(a.worstHour).padStart(2, '0')}h` : ''}
                        </small>
                      </span>
                      <span className="cs-bar">
                        <i style={{ width: `${Math.max(4, a.diff * 100)}%`, background: d.color }} />
                      </span>
                      <span className="cs-tag" style={{ color: d.color, borderColor: d.color }}>
                        {tx(d.label)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="cs-grid">
              <section className="cs-card">
                <h4>{tx('Por horário')}</h4>
                <div className="cs-hours">
                  {stats.hourRows.map((x) => {
                    const n = x.sim + x.nao;
                    return (
                      <div key={x.h} className="cs-hour" title={tx('{v1}h · {sim} sim · {nao} não', { v1: String(x.h).padStart(2, '0'), sim: x.sim, nao: x.nao })}>
                        <span className="cs-hour-col">
                          <i className="no" style={{ height: `${(x.nao / stats.hourMax) * 100}%` }} />
                          <i className="yes" style={{ height: `${(x.sim / stats.hourMax) * 100}%` }} />
                        </span>
                        <small className={n ? '' : 'dim'}>{x.h}</small>
                      </div>
                    );
                  })}
                </div>
                <div className="cs-legend">
                  <span>
                    <i className="yes" /> {tx('Sim')}
                  </span>
                  <span>
                    <i className="no" /> {tx('Não')}
                  </span>
                </div>
              </section>
              <section className="cs-card">
                <h4>{tx('Últimas 8 semanas')}</h4>
                <div className="cs-line-wrap">
                  <svg className="cs-line" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
                    {[0, 0.5, 1].map((v) => (
                      <line key={v} x1="14" x2={W - 14} y1={H - 18 - v * (H - 36)} y2={H - 18 - v * (H - 36)} className="cs-grid-line" />
                    ))}
                    {path && <path d={path} className="cs-line-path" />}
                  </svg>
                  {/* bolinhas por cima (no SVG esticado elas ficariam ovais) */}
                  {pts.map((p, i) => p && <i key={i} className="cs-line-dot" style={{ left: `${(p[0] / W) * 100}%`, top: `${(p[1] / H) * 100}%` }} />)}
                </div>
                <div className="cs-weeks">
                  {stats.weeks.map((w) => (
                    <small key={w.from}>{w.rate === null ? '—' : pct(w.rate)}</small>
                  ))}
                </div>
              </section>
            </div>

            <section className="cs-card">
              <h4>{tx('Respostas recentes')}</h4>
              <div className="cs-recent">
                {recent.map((a) => (
                  <div key={a.id} className="cs-rec">
                    <span className={`cs-ans ${a.ans}`}>{a.ans === 'sim' ? <RtIcon name="check" size={12} /> : <RtIcon name="x" size={12} />}</span>
                    <b>{a.label}</b>
                    <small>
                      {a.rname}
                      {a.auto ? ` · ${tx('automático')}` : ''}
                    </small>
                    <time>{time(a.at)}</time>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
        </div>
      </>
  );
  if (embedded) return <div className="cs-embed">{content}</div>;
  return createPortal(
    <div className="modal-backdrop high-z-backdrop cs-backdrop" onClick={close}>
      <div className="modal-window high-z-window cs-window" role="dialog" aria-label={tx('Chefe Cérebro')} onClick={(e) => e.stopPropagation()}>
        {content}
      </div>
    </div>,
    document.body
  );
}
