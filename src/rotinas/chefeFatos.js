// =========================================================
// OS FATOS QUE O CHEFE CÉREBRO USA PARA FALAR (lidos na hora)
// =========================================================
import { delayDebt, delayNow, delayTodayOf, dayOn, extraBank, getRotinas, itemOn, localDay, nowMinOf, routineDay, runOf, statusOf, uniqueDelays, windowOf, workedMs } from './rotinasStore.js';
import { readSources } from './rotinasItems.js';
import { dayWork } from './rotinasStats.js';
import { addDays, dayStatus, indexLog } from './faltas.js';
import { tx } from '../i18n/index.jsx';
import { clockIn } from './timeText.js';

const WD = ['no domingo', 'na segunda', 'na terça', 'na quarta', 'na quinta', 'na sexta', 'no sábado'];

/** o próximo dia desta rotina, depois de hoje */
function nextOf(r, today, now) {
  for (let i = 1; i <= 30; i += 1) {
    const dk = addDays(today, i);
    if (dayOn(r, dk)) {
      const wd = new Date(`${dk}T12:00`).getDay();
      return { in: i, start: r.start, when: dk === localDay(now) ? tx('hoje') : i === 1 ? tx('amanhã') : i < 7 ? tx(WD[wd]) : tx('dia {d}', { d: `${dk.slice(8)}/${dk.slice(5, 7)}` }) };
    }
  }
  return null;
}

export function factsOf(r, pid, now = Date.now()) {
  const { log } = getRotinas();
  const today = routineDay(r, now);
  const own = log.filter((a) => a.rid === r.id);
  const idx = indexLog(own);
  const w = windowOf(r, now);
  const run = runOf(r.id);
  const st = statusOf(r, now, run);
  const d = dayWork([r], own, today, { rid: r.id, src: readSources(pid) });
  const items = d.per[0] ? d.per[0].items : [];
  const timeOf = new Map((r.items || []).map((i) => [i.id, i.time || '']));
  const pending = items.filter((i) => !i.done).map((i) => ({ id: i.id, label: i.label || 'atividade', time: timeOf.get(i.id) || '', at: clockIn(r, timeOf.get(i.id)) }));

  // atraso de costume (as últimas 10 vezes, com pelo menos 3)
  const delays = uniqueDelays(own).filter((a) => !a.missed && a.date !== today).slice(-10);
  const avgLate = delays.length >= 3 ? delays.reduce((n, a) => n + (a.delayMin || 0), 0) / delays.length : 0;

  // vezes seguidas sem faltar (contando hoje, se já fez) e a atividade que sempre fica para trás
  let streak = ['running', 'paused', 'done', 'stopped'].includes(st.status) ? 1 : 0;
  const recent = []; // dias em que a rotina rodou e algo foi marcado
  let broken = false;
  for (let i = 1; i <= 60; i += 1) {
    const dk = addDays(today, -i);
    const { kind } = dayStatus(r, dk, idx, today);
    const did = kind === 'done' || kind === 'late';
    if (did && !broken) streak += 1;
    if (kind === 'missed' || kind === 'blank') broken = true;
    if (did && recent.length < 5 && (idx.get(`${r.id}|${dk}`) || []).some((a) => a.ans === 'sim')) recent.push(dk);
    if (broken && recent.length >= 5) break;
  }
  let stuck = null;
  pending.forEach((p) => {
    const it = r.items.find((x) => x.id === p.id);
    const days = recent.filter((dk) => itemOn(r, it, dk) && own.some((a) => a.itemId === p.id && a.date <= dk));
    const n = days.filter((dk) => !(idx.get(`${r.id}|${dk}`) || []).some((a) => a.itemId === p.id && a.ans === 'sim')).length;
    if (days.length >= 4 && n >= 3 && (!stuck || n > stuck.n)) stuck = { label: p.label, n, of: days.length };
  });

  const late = delayTodayOf(r.id, log);
  return {
    name: r.name,
    start: r.start,
    end: r.end,
    nowMin: nowMinOf(r, now),
    leftMin: w ? (w.end - now) / 60000 : 0,
    elapsedMin: w ? (now - w.start) / 60000 : 0,
    workedMin: run ? workedMs(run, now, w ? w.end : Infinity) / 60000 : 0,
    pausedMin: run && run.pausedAt ? (now - run.pausedAt) / 60000 : 0,
    total: items.length,
    done: items.length - pending.length,
    pending,
    lateMin: late ? late.delayMin || 0 : delayNow(r, now),
    avgLate,
    streak,
    stuck,
    debtMin: r.countDelay === false ? 0 : delayDebt(r.id, log).left,
    bankMin: extraBank(r.id, log).left,
    next: nextOf(r, today, now)
  };
}
