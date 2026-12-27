// =========================================================
// 📊 TRABALHO FEITO NAS ROTINAS (em tempo real)
// Quanto do checklist de cada rotina foi feito num dia, numa semana ou num
// mês. Hoje conta também o que o programa já sabe (hábito marcado, tarefa
// concluída, missão feita) e o tempo que está rodando agora.
// =========================================================
import { dayOn, delayNow, missedOf, routineDay, waitingCheckIn, itemOn, localDay, runOf, statusOf, uniqueDelays, windowOf, workedMs } from './rotinasStore.js';
import { itemInfo } from './rotinasItems.js';
import { dayStatus, indexLog } from './faltas.js';

const ymd = (d) => localDay(d.getTime());
export const addDaysKey = (dk, n) => {
  const [y, m, d] = dk.split('-').map(Number);
  return ymd(new Date(y, m - 1, d + n));
};

/** O trabalho de um dia: por rotina e no total */
export function dayWork(routines, log, dk, { rid = 'all', src = null } = {}) {
  const today = localDay();
  const list = routines.filter((r) => (rid === 'all' || r.id === rid) && (r.items || []).length && (dayOn(r, dk) || r.items.some((it) => itemOn(r, it, dk))) && dk <= today && dk >= String(r.createdOn || '0000') && !(r.disabled && dk >= String(r.disabledOn || '0000')));
  const dayLog = log.filter((a) => a.date === dk);
  // faltas do dia (também das rotinas sem checklist)
  const absent = missedOf(dayLog).filter((a) => rid === 'all' || a.rid === rid);
  // rotinas livres neste dia: folga, férias ou justificadas
  const idx = indexLog(dayLog);
  const away = routines
    .filter((r) => rid === 'all' || r.id === rid)
    .map((r) => ({ r, ...dayStatus(r, dk, idx, routineDay) }))
    .filter((x) => ['folga', 'off', 'ferias', 'just'].includes(x.kind));
  const per = list.map((r) => {
    const live = dk === routineDay(r); // o dia de hoje desta rotina
    const items = r.items.filter((it) => itemOn(r, it, dk)).map((it) => {
      const ans = dayLog.filter((a) => a.rid === r.id && a.itemId === it.id && (a.ans === 'sim' || a.ans === 'nao'));
      const last = ans[ans.length - 1];
      let done = Boolean(last && last.ans === 'sim');
      let label = (last && last.label) || it.label || '';
      // hoje: o que o programa já sabe (hábito marcado, tarefa concluída…)
      if (live && src) {
        const info = itemInfo(it, src, dk);
        label = info.label;
        if (info.done === true) done = true;
      }
      return { id: it.id, label, done, no: Boolean(last && last.ans === 'nao') };
    });
    const doneN = items.filter((i) => i.done).length;
    let delay = uniqueDelays(dayLog).filter((a) => a.rid === r.id).reduce((n, a) => n + (a.missed ? 0 : a.delayMin || 0), 0);
    // hoje, no horário e sem começar: o atraso de agora (ao vivo)
    if (live && !delay && r.countDelay !== false && (statusOf(r).status === 'ready' || waitingCheckIn(runOf(r.id)))) delay = delayNow(r);
    const falta = absent.find((a) => a.rid === r.id);
    const missed = falta ? falta.delayMin || 0 : 0;
    let runMin = dayLog.filter((a) => a.rid === r.id && a.type === 'run').reduce((n, a) => n + (a.workedMin || 0), 0);
    // rodando agora: o tempo de hoje entra na hora
    if (live) {
      const run = runOf(r.id);
      if (run && (run.status === 'running' || run.status === 'paused')) {
        const w = windowOf(r);
        runMin += Math.round(workedMs(run, Date.now(), w ? w.end : Infinity) / 60000);
      }
    }
    return { r, items, total: items.length, done: doneN, pct: items.length ? doneN / items.length : 0, delay, missed, runMin };
  });
  const total = per.reduce((n, p) => n + p.total, 0);
  const done = per.reduce((n, p) => n + p.done, 0);
  return { dk, per, away, total, done, pct: total ? done / total : null, runMin: per.reduce((n, p) => n + p.runMin, 0), delay: per.reduce((n, p) => n + p.delay, 0), missedN: absent.length, missedMin: absent.reduce((n, a) => n + (a.delayMin || 0), 0) };
}

/** Vários dias juntos (semana, mês) */
export function rangeWork(routines, log, dks, opts) {
  const days = dks.map((dk) => dayWork(routines, log, dk, opts));
  const total = days.reduce((n, d) => n + d.total, 0);
  const done = days.reduce((n, d) => n + d.done, 0);
  return { days, total, done, pct: total ? done / total : null, runMin: days.reduce((n, d) => n + d.runMin, 0), delay: days.reduce((n, d) => n + d.delay, 0), missedN: days.reduce((n, d) => n + d.missedN, 0), missedMin: days.reduce((n, d) => n + d.missedMin, 0) };
}

export const weekKeys = (dk = localDay()) => {
  const [y, m, d] = dk.split('-').map(Number);
  const dow = (new Date(y, m - 1, d).getDay() + 6) % 7; // segunda = 0
  return Array.from({ length: 7 }, (_, i) => addDaysKey(dk, i - dow)).filter((k) => k <= localDay());
};
export const monthKeys = (y, m) => {
  const n = new Date(y, m + 1, 0).getDate();
  return Array.from({ length: n }, (_, i) => `${y}-${String(m + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`);
};
