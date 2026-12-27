// =========================================================
// ⏱️ ROTINAS
// Uma rotina (Trabalho, Estudos…) tem dias, horário de início e de fim e
// os itens que fazem parte dela (hábitos, tarefas, flashcards, notas,
// Kanban, Pomodoro ou atividades escritas à mão).
// O timer funciona como o Pomodoro, mas preso ao relógio: começa sozinho
// no horário (se a rotina deixar) e termina no horário do fim. Dá para
// pausar, começar antes, parar e pular o dia.
//
// Dados (por perfil):
//  • orbe-rotinas-v1      → as rotinas e as preferências (entra no Ctrl+Z/Y)
//  • orbe-rotinas-dia-v1  → o estado de hoje (rodando, pausada, pulada…)
//  • orbe-chefe-log-v1    → as respostas dadas ao Chefe Cérebro
// =========================================================
import { bridgeActions } from '../shared/appBridge.js';
import { addDays, isAway, isExcused, missedList, splitDebt, workedOn } from './faltas.js';
import { spanOf, toMin } from './timeText.js';
import { useSyncExternalStore } from 'react';
import { getActiveProfileId, onActiveProfileChange } from '../shared/activeProfile.js';
import { DOCK_KIND, focusDock, isDocked } from '../shared/dockWindows.js';
import { tx } from '../i18n/index.jsx';
import { setRunningRoutinesGetter } from '../shared/activity.js';

export const RT_KEY = 'orbe-rotinas-v1';
export const RT_DAY_KEY = 'orbe-rotinas-dia-v1';
export const CHEFE_LOG_KEY = 'orbe-chefe-log-v1';
const LOG_MAX = 4000;

export const rtUid = (p = 'r') => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const RT_COLORS = ['#7c5cff', '#38bdf8', '#22c55e', '#f59e0b', '#ef4444', '#ec4899', '#14b8a6', '#a3a3a3'];
export const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const ITEM_TYPES = {
  activity: { icon: null, name: 'Atividade' },
  missions: { icon: null, name: 'Missões do dia' },
  mission: { icon: null, name: 'Missão' },
  skill: { icon: null, name: 'Habilidade' },
  habit: { icon: null, name: 'Hábito' },
  list: { icon: null, name: 'Lista de tarefas' },
  task: { icon: null, name: 'Tarefa' },
  deck: { icon: null, name: 'Flashcards' },
  note: { icon: null, name: 'Nota' },
  board: { icon: null, name: 'Kanban' },
  pomodoro: { icon: null, name: 'Pomodoro' }
};

const EMPTY = { routines: [], prefs: { chefe: true, askEveryH: 2 } };

// ---------- armazenamento ----------
const k = (base, pid) => `${base}__${pid}`;
const readJSON = (key, fallback) => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null');
    return v === null ? fallback : v;
  } catch {
    return fallback;
  }
};
const writeJSON = (key, v) => {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* sem espaço: só não guarda */
  }
};

const normalize = (v) => ({
  routines: Array.isArray(v && v.routines) ? v.routines.filter((r) => r && r.id).map(normRoutine) : [],
  prefs: { ...EMPTY.prefs, ...((v && v.prefs) || {}) }
});
const normRoutine = (r) => ({
  emoji: '⏱️',
  color: RT_COLORS[0],
  days: [1, 2, 3, 4, 5],
  start: '08:00',
  end: '12:00',
  auto: true,
  chefe: true,
  countDelay: true,
  ...r,
  items: Array.isArray(r.items) ? r.items.filter((i) => i && i.id) : []
});

let cache = { pid: null, data: EMPTY, day: { date: '', runs: {} }, log: [] };
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const load = (pid) => {
  cache = {
    pid,
    data: normalize(readJSON(k(RT_KEY, pid), EMPTY)),
    day: readJSON(k(RT_DAY_KEY, pid), { date: '', runs: {} }),
    log: readJSON(k(CHEFE_LOG_KEY, pid), [])
  };
  if (!Array.isArray(cache.log)) cache.log = [];
  if (!cache.day || typeof cache.day !== 'object' || !cache.day.runs) cache.day = { date: '', runs: {} };
  // cada rotina guarda o dia dela (a que passa da meia-noite continua no dia em que começou)
  const { date, runs } = cache.day;
  cache.day = { date, runs: Object.fromEntries(Object.entries(runs).filter(([, x]) => x).map(([rid, x]) => [rid, { ...x, day: x.day || date }])) };
};
const ensure = () => {
  const pid = getActiveProfileId();
  if (pid !== cache.pid) load(pid);
  return cache;
};
if (typeof window !== 'undefined') {
  onActiveProfileChange(() => {
    load(getActiveProfileId());
    emit();
  });
  // desfazer/refazer e outras janelas do programa (soltas no desktop)
  const reloadIf = (keys) => {
    const pid = cache.pid;
    if (!pid) return;
    if (keys.some((x) => x === k(RT_KEY, pid) || x === k(RT_DAY_KEY, pid) || x === k(CHEFE_LOG_KEY, pid))) {
      load(pid);
      emit();
    }
  };
  window.addEventListener('rpg-undo-restore', (e) => reloadIf((e.detail && e.detail.keys) || []));
  window.addEventListener('orbe-remote-change', (e) => reloadIf([e.detail && e.detail.key]));
  window.addEventListener('storage', (e) => e.key && reloadIf([e.key]));
}

const snap = () => ensure();
export const useRotinas = () => useSyncExternalStore(subscribe, snap);
export const getRotinas = () => ensure();

export const updateRotinas = (fn) => {
  const c = ensure();
  if (!c.pid) return;
  const data = normalize(fn(c.data));
  cache = { ...c, data };
  writeJSON(k(RT_KEY, c.pid), data);
  emit();
};
export const updateRoutine = (id, patch) =>
  updateRotinas((d) => ({ ...d, routines: d.routines.map((r) => (r.id === id ? { ...r, ...(typeof patch === 'function' ? patch(r) : patch) } : r)) }));

// ---------- estado de hoje ----------
export const localDay = (t = Date.now()) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const NIGHT_GRACE = 180; // depois do fim, o dia da rotina ainda vale até 3 h (fechar as contas, ver o resumo)
/**
 * O dia da rotina neste momento. Quase sempre é o dia do calendário; na que passa
 * da meia-noite, a madrugada ainda é o dia em que ela começou.
 */
export const routineDay = (r, t = Date.now()) => {
  const today = localDay(t);
  const sp = spanOf(r);
  if (!sp || !sp.night) return today;
  const over = sp.end - 1440;
  const d = new Date(t);
  if (d.getHours() * 60 + d.getMinutes() >= over + Math.min(NIGHT_GRACE, Math.floor((sp.start - over) / 2))) return today;
  const prev = addDays(today, -1);
  const run = ensure().day.runs[r.id];
  if (run && run.status && run.day === today) return today;
  if (run && run.status && run.day === prev) return prev;
  // criada (ou passou a virar a noite) só hoje: a noite de ontem não era dela
  if (prev < String(r.nightOn) || (r.createdOn && prev < r.createdOn)) return today;
  return dayOn(r, prev) ? prev : today;
};
const dayOfRid = (rid, t) => {
  const r = ensure().data.routines.find((x) => x.id === rid);
  return r ? routineDay(r, t) : localDay(t);
};
/** minutos de agora na conta da rotina (01:00 da madrugada dela = 25 h) */
export const nowMinOf = (r, t = Date.now()) => {
  const d = new Date(t);
  return d.getHours() * 60 + d.getMinutes() + (routineDay(r, t) < localDay(t) ? 1440 : 0);
};
/** virou o dia com a hora extra (ou o pagamento de atraso) ligada: o cronômetro continua */
const carryRun = (run, day) => {
  if (!run || run.day !== addDays(day, -1)) return null; // de dias atrás: foi esquecido ligado
  if (!run.extraAt && !run.payAt) return null;
  return { day, ...(run.extraAt ? { extraAt: run.extraAt } : {}), ...(run.payAt ? { payAt: run.payAt } : {}) };
};
/** fechou o programa no meio da rotina e só voltou outro dia: anota o tempo dela, como se voltasse no mesmo dia */
export const closeOldDay = () => {
  const c = ensure();
  if (!c.pid) return;
  const old = c.day.runs;
  const closed = [];
  const runs = {};
  Object.entries(old).forEach(([rid, run]) => {
    const r = c.data.routines.find((x) => x.id === rid);
    const day = r ? routineDay(r) : localDay();
    if (run.day >= day) {
      runs[rid] = run;
      return;
    }
    const keep = carryRun(run, day);
    if (keep) runs[rid] = keep;
    closed.push([r, run]);
  });
  if (!closed.length) return;
  const day = { date: localDay(), runs };
  cache = { ...c, day };
  writeJSON(k(RT_DAY_KEY, c.pid), day);
  closed.forEach(([r, run]) => {
    const w = r && windowOn(r, run.day);
    if (!w || !run.startedAt || waitingCheckIn(run) || !['running', 'paused'].includes(run.status)) return;
    const paused = run.status === 'paused' && run.pausedAt ? Math.max(0, w.end - run.pausedAt) : 0;
    const when = { date: run.day, at: w.end, hour: new Date(w.end).getHours() };
    const min = Math.round(Math.max(0, w.end - run.startedAt - (run.pausedMs || 0) - paused) / 60000);
    if (run.status === 'running' && run.segFrom && w.end > run.segFrom) logAnswer({ type: 'seg', rid: r.id, rname: r.name, label: r.name, from: run.segFrom, to: w.end, ...when });
    if (min > 0) logAnswer({ type: 'run', rid: r.id, rname: r.name, label: r.name, workedMin: min, ...when });
  });
  emit();
};
export const runOf = (rid) => {
  const run = ensure().day.runs[rid];
  if (!run) return null;
  const day = dayOfRid(rid);
  return run.day === day ? run : carryRun(run, day);
};
export const setRun = (rid, patch) => {
  const c = ensure();
  if (!c.pid) return;
  const runs = { ...c.day.runs };
  if (patch === null) delete runs[rid];
  else runs[rid] = { ...(runOf(rid) || {}), ...patch, day: dayOfRid(rid) };
  const day = { date: localDay(), runs };
  cache = { ...c, day };
  writeJSON(k(RT_DAY_KEY, c.pid), day);
  emit();
};

// ---------- horário ----------
export const hmToMin = toMin;
const atMin = (min, base = Date.now()) => {
  const d = new Date(base);
  d.setHours(0, 0, 0, 0);
  return d.getTime() + min * 60000;
};
/** o começo e o fim da rotina que começa no dia dk */
export const windowOn = (r, dk) => {
  const sp = spanOf(r);
  if (!sp) return null;
  // ⏳ hora extra usada neste dia: a rotina termina mais cedo (cobriu tudo = folga)
  const end = sp.end - Math.max(0, Math.round(Number((r.shortDates || {})[dk]) || 0));
  if (end <= sp.start) return null;
  const base = new Date(`${dk}T12:00:00`).getTime();
  return { start: atMin(sp.start, base), end: atMin(end, base) };
};
export const windowOf = (r, t = Date.now()) => windowOn(r, routineDay(r, t));
/** a rotina acontece neste dia? (dias da semana + folgas e dias extras marcados no mês) */
export const dayOn = (r, dk) => {
  if (isAway(r, dk)) return false; // folga, férias ou justificado
  if ((r.extraDates || []).includes(dk)) return true;
  const [y, m, d] = dk.split('-').map(Number);
  return (r.days || []).includes(new Date(y, m - 1, d).getDay());
};
export const isToday = (r, t = Date.now()) => dayOn(r, routineDay(r, t));
/**
 * O item da rotina acontece neste dia? Em folga, só se você trouxe no Kanban
 * (freeDates: trabalhar num dia que não é da rotina). Regra da semana (wdays:
 * só nesses dias da semana; sem ela, todo dia da rotina) + ajustes do mês
 * (skipDates: tirou aquele dia · addDates: colocou aquele dia).
 */
export const itemOn = (r, it, dk) => {
  if (!dayOn(r, dk)) return (it.freeDates || []).includes(dk); // fora do dia da rotina: só as que você trouxe
  if ((it.addDates || []).includes(dk)) return true;
  if ((it.skipDates || []).includes(dk)) return false;
  if (!Array.isArray(it.wdays)) return true;
  const [y, m, d] = dk.split('-').map(Number);
  return it.wdays.includes(new Date(y, m - 1, d).getDay());
};
/** os itens de hoje (os que não são de hoje ficam de fora do checklist do dia) */
export const itemsOn = (r, dk = routineDay(r)) => (r.items || []).filter((it) => itemOn(r, it, dk));
const WD_S = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
/** "todo dia" · "seg e qua" · "+2 datas" */
export const itemWhen = (it) => {
  const base = Array.isArray(it.wdays) ? (it.wdays.length ? [1, 2, 3, 4, 5, 6, 0].filter((d) => it.wdays.includes(d)).map((d) => tx(WD_S[d])).join(', ') : tx('só datas escolhidas')) : tx('todo dia da rotina');
  const add = (it.addDates || []).length;
  const skip = (it.skipDates || []).length;
  return [base, add ? tx('+{v1} data(s)', { v1: add }) : '', skip ? tx('−{v1} data(s)', { v1: skip }) : ''].filter(Boolean).join(' · ');
};

/**
 * Como está a rotina agora:
 *  off (não é dia dela) · waiting (antes do horário) · ready (no horário, esperando você começar)
 *  running · paused · skipped (pulada hoje) · stopped (parada hoje) · done (acabou) · missed (passou sem rodar)
 */
export function statusOf(r, now = Date.now(), run = runOf(r.id)) {
  const w = windowOf(r, now);
  if (r.disabled) return { status: 'disabled', ...(w || {}) };
  if (!w) return { status: 'off' };
  const today = isToday(r, now);
  if (run && run.status === 'skipped') return { status: 'skipped', ...w };
  if (run && run.status === 'stopped') return { status: 'stopped', ...w };
  if (run && run.status === 'done') return { status: 'done', ...w };
  if (now >= w.end) return { status: run && run.startedAt ? 'done' : today ? 'missed' : 'off', ...w };
  if (run && (run.status === 'running' || run.status === 'paused')) return { status: run.status, ...w };
  if (!today) return { status: 'off', ...w };
  if (now < w.start) return { status: 'waiting', ...w };
  return { status: r.auto ? 'running' : 'ready', ...w, autoPending: Boolean(r.auto) };
}

/** tempo trabalhado hoje (ms): do começo até agora, sem as pausas */
export const workedMs = (run, now = Date.now(), end = Infinity) => {
  if (!run || !run.startedAt || waitingCheckIn(run)) return 0;
  const stopAt = Math.min(now, end, run.endedAt || Infinity);
  const pausedNow = run.status === 'paused' && run.pausedAt ? Math.max(0, stopAt - run.pausedAt) : 0;
  return Math.max(0, stopAt - run.startedAt - (run.pausedMs || 0) - pausedNow);
};

// ---------- atraso ----------
/** minutos de atraso agora (no horário e ainda não começou); 0 se não está atrasada */
/** quando a rotina foi criada (as antigas: pela hora guardada no próprio id) */
export const createdAtOf = (r) => {
  if (!r) return 0;
  if (r.createdAt) return r.createdAt;
  const t = parseInt(String(r.id || '').slice(1, -4), 36);
  return Number.isFinite(t) && t > 1.5e12 && t <= Date.now() ? t : 0;
};
/** de quando conta o atraso: o horário de início — ou a hora em que a rotina foi criada, se foi depois */
export const delayBaseOf = (r, w) => Math.max(w.start, createdAtOf(r) || 0);
export const delayNow = (r, now = Date.now()) => {
  const w = windowOf(r, now);
  if (!w || !isToday(r, now) || now < w.start || now >= w.end) return 0;
  const run = runOf(r.id);
  if (run && run.startedAt && !waitingCheckIn(run)) return 0;
  return Math.max(0, Math.floor((now - delayBaseOf(r, w)) / 60000));
};
const DELAY_TOLERANCE_MIN = 1; // 1 minuto de folga

// ---------- ações do timer ----------
/** auto: começou sozinha no horário (aí não é atraso seu) */
/**
 * Começou sozinha no horário, mas você ainda não clicou em Começar: o timer
 * corre, só que o atraso continua contando e o seu tempo de rotina ainda não.
 */
export const waitingCheckIn = (run) => Boolean(run && run.autoStarted && !run.checkedIn && (run.status === 'running' || run.status === 'paused'));
export const startNow = (r, { auto = false } = {}) => {
  const run = runOf(r.id);
  // ligou sozinha no horário: o timer corre, mas espera você clicar em Começar
  if (auto) {
    setRun(r.id, { status: 'running', autoStarted: true, checkedIn: false, startedAt: Date.now(), segFrom: null, pausedAt: null, endedAt: null, pausedMs: 0, delayMin: 0 });
    return;
  }
  markStarted(r);
  // clicou em Começar numa rotina que já tinha ligado sozinha: agora começou de verdade
  if (waitingCheckIn(run)) {
    const late = r.countDelay !== false ? delayNow(r) : 0;
    const today = routineDay(r);
    const already = ensure().log.some((a) => a.type === 'delay' && !a.missed && a.rid === r.id && a.date === today);
    if (late >= DELAY_TOLERANCE_MIN && !already) logAnswer({ type: 'delay', rid: r.id, rname: r.name, label: r.name, delayMin: late });
    setRun(r.id, { status: 'running', checkedIn: true, startedAt: Date.now(), segFrom: Date.now(), pausedAt: null, pausedMs: 0, delayMin: late >= DELAY_TOLERANCE_MIN ? late : 0 });
    return;
  }
  // começou depois do horário (à mão): anota o atraso para o Chefe Cérebro
  const late = !auto && r.countDelay !== false && !(run && run.startedAt) ? delayNow(r) : 0;
  // um atraso por dia: recomeçar no mesmo dia não anota de novo
  const today = routineDay(r);
  const already = ensure().log.some((a) => a.type === 'delay' && !a.missed && a.rid === r.id && a.date === today);
  if (late >= DELAY_TOLERANCE_MIN && !already) logAnswer({ type: 'delay', rid: r.id, rname: r.name, label: r.name, delayMin: late });
  setRun(r.id, {
    status: 'running',
    segFrom: run && run.status === 'running' && run.segFrom ? run.segFrom : Date.now(),
    startedAt: (run && run.startedAt) || Date.now(),
    pausedAt: null,
    endedAt: null,
    pausedMs: (run && run.pausedMs) || 0,
    delayMin: run && run.startedAt ? run.delayMin || 0 : late >= DELAY_TOLERANCE_MIN ? late : 0
  });
};
// ---------- períodos em que a rotina rodou (para filtrar as Estatísticas) ----------
// cada trecho rodando vira { type: 'seg', rid, from, to } (pausar fecha um trecho)
export const closeSeg = (r, run, at = Date.now()) => {
  if (!run || !run.segFrom || at <= run.segFrom) return;
  logAnswer({ type: 'seg', rid: r.id, rname: r.name, label: r.name, from: run.segFrom, to: at });
};
/** os trechos de uma rotina (com o que está rodando agora) */
export const segmentsOf = (rid, log = ensure().log, now = Date.now()) => {
  const segs = log.filter((a) => a.type === 'seg' && a.rid === rid).map((a) => ({ from: a.from, to: a.to }));
  const run = runOf(rid);
  if (run && run.status === 'running' && run.segFrom) segs.push({ from: run.segFrom, to: now });
  return segs;
};
/** quais rotinas estão rodando agora */
export const runningRoutineIds = () => {
  const c = ensure();
  return c.data.routines.filter((r) => (runOf(r.id) || {}).status === 'running').map((r) => r.id);
};

export const pauseRun = (r) => {
  const run = runOf(r.id) || {};
  closeSeg(r, run);
  setRun(r.id, { status: 'paused', pausedAt: Date.now(), segFrom: null });
};
export const resumeRun = (r) => {
  const run = runOf(r.id) || {};
  const extra = run.pausedAt ? Date.now() - run.pausedAt : 0;
  setRun(r.id, { status: 'running', pausedAt: null, pausedMs: (run.pausedMs || 0) + extra, segFrom: Date.now() });
};
export const stopRun = (r) => {
  const run = runOf(r.id) || {};
  if (run.status === 'running') closeSeg(r, run);
  const extra = run.status === 'paused' && run.pausedAt ? Date.now() - run.pausedAt : 0;
  const next = { status: 'stopped', endedAt: Date.now(), pausedAt: null, pausedMs: (run.pausedMs || 0) + extra };
  setRun(r.id, next);
  logRun(r, { ...run, ...next });
};
/** anota quanto a rotina rodou hoje (para as estatísticas) */
export const logRun = (r, run) => {
  if (!run || !run.startedAt) return;
  const end = run.endedAt || Date.now();
  const min = Math.round(Math.max(0, end - run.startedAt - (run.pausedMs || 0)) / 60000);
  return min > 0 ? logAnswer({ type: 'run', rid: r.id, rname: r.name, label: r.name, workedMin: min }) : null;
};
/** ✔ Concluir a rotina agora (conta como feita: marca os hábitos ligados a ela) */
export const finishRun = (r) => {
  const run = runOf(r.id) || {};
  const now = Date.now();
  const extra = run.status === 'paused' && run.pausedAt ? now - run.pausedAt : 0;
  const next = { status: 'done', endedAt: now, pausedAt: null, pausedMs: (run.pausedMs || 0) + extra, segFrom: null };
  if (run.status === 'running') closeSeg(r, run, now);
  const ids = [logRun(r, { ...run, ...next })];
  // ➕ concluiu antes da hora: o que faltava vira hora extra
  const w = windowOf(r, now);
  const extraMin = w && now < w.end ? Math.floor((w.end - now) / 60000) : 0;
  if (extraMin > 0) ids.push(logAnswer({ type: 'extra', rid: r.id, rname: r.name, label: r.name, extraMin }));
  setRun(r.id, { ...next, finishLogIds: ids.filter(Boolean) });
  routineFinished(r);
};
/** ↺ voltou atrás no Concluir: a rotina continua (o tempo parado conta como pausa) */
export const continueRun = (r) => {
  const run = runOf(r.id) || {};
  if (run.status !== 'done') return;
  // sai o tempo e a hora extra do Concluir, e o que foi pago com essa hora extra depois dele
  const usedAfter = ensure()
    .log.filter((a) => a.rid === r.id && a.type === 'pay' && a.fromExtra && run.endedAt && a.at >= run.endedAt)
    .map((a) => a.id);
  removeLog([...(run.finishLogIds || []), ...usedAfter]);
  const gap = run.endedAt ? Date.now() - run.endedAt : 0;
  setRun(r.id, { status: 'running', endedAt: null, finishLogIds: null, pausedMs: (run.pausedMs || 0) + gap, segFrom: Date.now() });
};
/** ➕ hora extra: ganha ao concluir antes da hora; dá para usar para pagar atraso */
export const extraBank = (rid, log = ensure().log) => {
  let earned = 0;
  let used = 0;
  log.forEach((a) => {
    if (a.rid !== rid) return;
    if (a.type === 'extra') earned += a.extraMin || 0;
    if (a.type === 'pay' && a.fromExtra) used += a.payMin || 0;
    if (a.type === 'extraUse') used += a.minutes || 0;
  });
  return { earned, used, left: Math.max(0, earned - used) };
};
// ---------- ⏳ fazer hora extra (cronômetro → banco de horas) ----------
export const startOvertime = (r) => setRun(r.id, { extraAt: Date.now() });
export const stopOvertime = (r) => {
  const run = runOf(r.id) || {};
  if (!run.extraAt) return 0;
  const min = Math.min(1440, Math.round(((Date.now() - run.extraAt) / 60000) * 100) / 100);
  setRun(r.id, { extraAt: null });
  if (min > 0) logAnswer({ type: 'extra', rid: r.id, rname: r.name, label: r.name, extraMin: min, overtime: true });
  return min;
};
/** hora extra digitada (já fez, sem ligar o cronômetro) */
export const addOvertime = (r, minutes) => {
  const min = Math.max(0, Math.min(1440, Math.round(Number(minutes) || 0)));
  if (min > 0) logAnswer({ type: 'extra', rid: r.id, rname: r.name, label: r.name, extraMin: min, overtime: true });
  return min;
};
/** usa minutos do banco de horas num dia: a rotina termina mais cedo naquele dia */
export const spendOvertimeOnDay = (r, dk, minutes) => {
  const m = Math.min(Math.round(Number(minutes) || 0), Math.floor(extraBank(r.id).left));
  if (m <= 0) return 0;
  logAnswer({ type: 'extraUse', rid: r.id, rname: r.name, label: r.name, minutes: m, day: dk });
  updateRoutine(r.id, (x) => ({ shortDates: { ...(x.shortDates || {}), [dk]: Math.round(Number((x.shortDates || {})[dk]) || 0) + m } }));
  return m;
};
export const payWithExtra = (r) => {
  const pay = Math.min(delayDebt(r.id).left, extraBank(r.id).left);
  if (pay > 0) logAnswer({ type: 'pay', rid: r.id, rname: r.name, label: r.name, payMin: pay, fromExtra: true });
  return pay;
};
// quem quer saber que uma rotina foi concluída (hábitos com o gatilho "Concluir rotina")
const finishListeners = new Set();
export const onRoutineFinished = (fn) => {
  finishListeners.add(fn);
  return () => finishListeners.delete(fn);
};
export const routineFinished = (r) => finishListeners.forEach((fn) => fn(r));

// ---------- ⏳ banco de atraso: o que você deve e o que já pagou ----------
/**
 * Os atrasos de verdade: no máximo UM por rotina por dia (o do primeiro começo).
 * Antes, parar → reativar → começar de novo anotava o atraso outra vez e o
 * "devendo" dobrava; os repetidos que já estavam salvos ficam de fora aqui.
 */
/** o atraso de hoje já foi anotado? (só conta uma vez por dia) */
export const delayLoggedToday = (rid, log = ensure().log) => {
  const today = dayOfRid(rid);
  return log.some((a) => a.type === 'delay' && !a.missed && a.rid === rid && a.date === today);
};
export const uniqueDelays = (log) => {
  const seen = new Set();
  const routines = ensure().data.routines;
  return log
    .filter((a) => {
      if (a.type !== 'delay') return false;
      const own = routines.find((x) => x.id === a.rid);
      if (own && isExcused(own, a.date)) return false; // folga, férias ou justificado: não cobra
      const k = `${a.rid}|${a.date}|${a.missed ? 'm' : 'd'}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .map((a) => {
      // criada no mesmo dia, depois do horário: o atraso conta da criação (não do início)
      const created = createdAtOf(routines.find((x) => x.id === a.rid));
      if (a.missed || !created || !a.at || localDay(created) !== a.date) return a;
      const fair = Math.max(0, Math.floor((a.at - created) / 60000));
      return fair < (a.delayMin || 0) ? { ...a, delayMin: fair } : a;
    });
};
/** o atraso de hoje de uma rotina (já ajustado), ou null */
export const delayTodayOf = (rid, log = ensure().log) => uniqueDelays(log).find((a) => a.rid === rid && !a.missed && a.date === dayOfRid(rid)) || null;
/** as faltas que valem (dia inteiro sem começar), das rotinas que existem */
export const missedOf = (log = ensure().log) => missedList(log, ensure().data.routines);
/** o que a rotina deve: atrasos + faltas, menos o que já pagou (left; leftLate e leftMissed separam) */
export const delayDebt = (rid, log = ensure().log) => {
  let owed = 0;
  let paid = 0;
  let missed = 0;
  let missedDays = 0;
  uniqueDelays(log).forEach((a) => {
    if (a.rid === rid && !a.missed) owed += a.delayMin || 0;
  });
  missedOf(log).forEach((a) => {
    if (a.rid !== rid) return;
    missed += a.delayMin || 0;
    missedDays += 1;
  });
  log.forEach((a) => {
    if (a.rid === rid && a.type === 'pay') paid += a.payMin || 0;
  });
  return { ...splitDebt(owed, missed, paid), missedDays };
};
export const startPay = (r) => setRun(r.id, { payAt: Date.now() });
export const stopPay = (r) => {
  const run = runOf(r.id) || {};
  if (!run.payAt) return;
  // conta os segundos também (antes só minutos inteiros: 1min50s virava 1min)
  const min = Math.round(((Date.now() - run.payAt) / 60000) * 100) / 100;
  setRun(r.id, { payAt: null });
  const left = delayDebt(r.id).left;
  const pay = Math.min(left, min);
  if (pay > 0) logAnswer({ type: 'pay', rid: r.id, rname: r.name, label: r.name, payMin: pay });
};
/** 🔒 desativar / ativar a rotina (desativada: sem timer, sem Chefe, cinza na lista) */
export const setRoutineDisabled = (r, on) => {
  if (on) {
    const run = runOf(r.id);
    if (run && (run.status === 'running' || run.status === 'paused')) stopRun(r);
    if (run && run.payAt) stopPay(r);
  }
  updateRoutine(r.id, on ? { disabled: true, disabledOn: localDay() } : { disabled: false, disabledOn: null });
};
export const skipToday = (r) => {
  setRun(r.id, { status: 'skipped' });
  logAnswer({ type: 'skip', rid: r.id, rname: r.name, label: r.name }); // pulou de propósito: não é falta
};
export const reactivateToday = (r) => {
  const today = routineDay(r);
  setRun(r.id, null);
  removeLog(ensure().log.filter((a) => a.type === 'skip' && a.rid === r.id && a.date === today).map((a) => a.id));
};
/** anota que a rotina começou hoje (fechou o programa antes do fim? mesmo assim não é falta) */
const markStarted = (r) => {
  const today = routineDay(r);
  if (!ensure().log.some((a) => a.type === 'start' && a.rid === r.id && a.date === today)) logAnswer({ type: 'start', rid: r.id, rname: r.name, label: r.name });
};
// ---------- férias: dias escolhidos em que a rotina não acontece nem conta falta ----------
export const setFerias = (r, dks, on = true) => {
  updateRoutine(r.id, (x) => {
    const list = new Set(x.feriasDates || []);
    dks.forEach((dk) => (on ? list.add(dk) : list.delete(dk)));
    return { feriasDates: [...list].sort() };
  });
  if (on) giveBackGems(r, dks);
};
// ---------- J: justificar dias (saúde, família…). O dia não deve nada ----------
/** why = id do motivo; null tira a justificativa */
export const setJust = (r, dks, why) => {
  const { log } = ensure();
  updateRoutine(r.id, (x) => {
    const map = { ...(x.justDates || {}) };
    dks.forEach((dk) => {
      if (why) map[dk] = { why, ...(workedOn(log, r.id, dk) ? { worked: true } : {}) };
      else delete map[dk];
    });
    return { justDates: map };
  });
  if (why) giveBackGems(r, dks);
};
/** o dia perdido virou folga, férias ou justificado: devolve os diamantes que ele tirou */
export const giveBackGems = (r, dks) => {
  const hits = ensure().log.filter((a) => a.type === 'gemsLost' && a.rid === r.id && dks.includes(a.date));
  if (!hits.length || !bridgeActions.grantDiamonds) return;
  bridgeActions.grantDiamonds(hits.reduce((n, a) => n + (a.gems || 0), 0), `Devolvido: ${r.name}`);
  removeLog(hits.map((a) => a.id));
};

// ---------- Chefe Cérebro: respostas ----------
// horas devidas, pagas e extras são somadas a partir destas linhas: elas nunca saem
const LEDGER = ['delay', 'pay', 'extra', 'extraUse', 'gemsLost'];
/** passou do limite: saem as anotações mais antigas que não mexem no banco de horas */
export const trimLog = (log, max = LOG_MAX) => {
  let extra = log.length - max;
  if (extra <= 0) return log;
  return log.filter((a) => {
    if (extra <= 0 || LEDGER.includes(a.type)) return true;
    extra -= 1;
    return false;
  });
};
export const logAnswer = (entry) => {
  const c = ensure();
  if (!c.pid) return;
  const at = Date.now();
  const d = new Date(at);
  const item = { id: rtUid('a'), at, date: entry.rid ? dayOfRid(entry.rid, at) : localDay(at), hour: d.getHours(), ...entry };
  const log = trimLog([...c.log, item]);
  cache = { ...c, log };
  writeJSON(k(CHEFE_LOG_KEY, c.pid), log);
  emit();
  return item.id;
};
/** tira anotações (ex.: "Continuar rotina" desfaz o tempo e a hora extra do Concluir) */
export const removeLog = (ids) => {
  const c = ensure();
  if (!c.pid || !ids || !ids.length) return;
  const log = c.log.filter((a) => !ids.includes(a.id));
  cache = { ...c, log };
  writeJSON(k(CHEFE_LOG_KEY, c.pid), log);
  emit();
};
/** apaga tudo o que o Chefe anotou de uma rotina (ao excluir a rotina) */
export const purgeRoutineLog = (rid) => {
  const c = ensure();
  if (!c.pid) return;
  const log = c.log.filter((a) => a.rid !== rid);
  if (log.length === c.log.length) return;
  cache = { ...c, log };
  writeJSON(k(CHEFE_LOG_KEY, c.pid), log);
  emit();
};
/** tira as respostas de hoje de um item (desmarcar o quadradinho) */
export const clearToday = (rid, itemId) => {
  const c = ensure();
  if (!c.pid) return;
  const today = dayOfRid(rid);
  const log = c.log.filter((a) => !(a.rid === rid && a.itemId === itemId && a.date === today));
  cache = { ...c, log };
  writeJSON(k(CHEFE_LOG_KEY, c.pid), log);
  emit();
};
export const answeredToday = (rid, itemId) => {
  const today = dayOfRid(rid);
  return ensure().log.filter((a) => a.rid === rid && a.itemId === itemId && a.date === today);
};

// ---------- janela aberta ----------
let open = false;
let focusId = null;
const openListeners = new Set();
export const setRotinasOpen = (v, id = null) => {
  const next = typeof v === 'function' ? v(open) : v;
  // 🪟 solta no desktop: abrir = trazer a janela solta para frente
  if (next && !DOCK_KIND && isDocked('rotinas')) {
    focusDock('rotinas');
    return;
  }
  open = next;
  if (id) focusId = id;
  openListeners.forEach((l) => l());
};
// lê sem apagar (o React pode chamar a inicialização duas vezes); quem abriu apaga depois
export const takeFocusId = () => focusId;
export const clearFocusId = () => {
  focusId = null;
};
export const useRotinasOpen = () =>
  useSyncExternalStore(
    (l) => {
      openListeners.add(l);
      return () => openListeners.delete(l);
    },
    () => open
  );

// ---------- textos ----------
export const fmtClock = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};
export const fmtHours = (ms) => {
  const min = Math.round(ms / 60000);
  if (min < 60) return `${min}min`;
  return `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`;
};

export const TEMPLATES = [
  { name: 'Trabalho', emoji: '💼', color: '#38bdf8', days: [1, 2, 3, 4, 5], start: '08:00', end: '12:00' },
  { name: 'Estudos', emoji: '📚', color: '#7c5cff', days: [1, 2, 3, 4, 5], start: '19:00', end: '21:00' },
  { name: 'Treino', emoji: '🏋️', color: '#22c55e', days: [1, 3, 5], start: '06:30', end: '07:30' },
  { name: 'Noite', emoji: '🌙', color: '#ec4899', days: [0, 1, 2, 3, 4, 5, 6], start: '22:00', end: '23:00' }
];
export const newRoutine = (base = {}) => normRoutine({ id: rtUid('r'), name: 'Nova rotina', createdOn: localDay(), createdAt: Date.now(), ...base });

/** ⏱️ as rotinas que começam num dia: { r, start, end } em minutos (fim acima de 1440 = passa da meia-noite) */
export const routinesOn = (routines, dk) =>
  (routines || [])
    .filter((r) => !r.disabled && dayOn(r, dk))
    .map((r) => ({ r, ...spanOf(r) }))
    .filter((x) => x.len)
    .sort((a, b) => a.start - b.start);
/** os pedaços da rotina dentro do dia dk: o que começa nele e a madrugada da que veio de ontem (tail) */
export const slotsOn = (r, dk) => {
  const sp = spanOf(r);
  if (!sp || r.disabled) return [];
  const out = [];
  if (sp.night && dayOn(r, addDays(dk, -1))) out.push({ r, start: 0, end: sp.end - 1440, tail: true });
  if (dayOn(r, dk)) out.push({ r, start: sp.start, end: Math.min(1440, sp.end), tail: false });
  return out.filter((x) => x.end > x.start);
};
/** abre a janela das Rotinas já na Planilha (semana ou mês) */
export const openRotinasSheet = (mode = 'week') => {
  setRotinasOpen(true, `__sheet__${mode}`);
  window.dispatchEvent(new CustomEvent('orbe-rotina-focus', { detail: { id: `__sheet__${mode}` } }));
};
/** abre a janela das Rotinas já nesta rotina (e traz para a frente) */
export const openRoutine = (id) => {
  setRotinasOpen(true, id);
  window.dispatchEvent(new CustomEvent('orbe-rotina-focus', { detail: { id } }));
};

// foco e Pomodoros anotam também a rotina que estava rodando
setRunningRoutinesGetter(() => runningRoutineIds());

// ---------- 🏖️ folga extra (resgatada nas recompensas dos Diamantes) ----------
// fica pendente; ao usar num dia da rotina, aquele dia vira folga (sem cobrar nada)
export const folgaCredits = () => Math.max(0, Math.round(Number(ensure().data.prefs.folgaCredits) || 0));
export const addFolgaCredits = (n) => {
  const add = Math.max(0, Math.round(Number(n) || 0));
  if (!add) return;
  updateRotinas((d) => ({ ...d, prefs: { ...d.prefs, folgaCredits: Math.max(0, Math.round(Number(d.prefs.folgaCredits) || 0)) + add } }));
};
/** usa uma folga num dia da rotina (hoje, depois ou um dia perdido). true = usou */
export const spendFolgaDay = (r, dk) => {
  if (folgaCredits() <= 0 || !dayOn(r, dk)) return false;
  if (dk < routineDay(r) && !missedOf().some((a) => a.rid === r.id && a.date === dk)) return false;
  updateRotinas((d) => ({
    ...d,
    prefs: { ...d.prefs, folgaCredits: Math.max(0, folgaCredits() - 1) },
    routines: d.routines.map((x) => (x.id === r.id ? { ...x, offDates: [...(x.offDates || []), dk].sort(), folgaDates: [...(x.folgaDates || []), dk].sort() } : x))
  }));
  giveBackGems(r, [dk]);
  return true;
};
/** desfaz a folga extra de um dia (a folga volta a ficar pendente) */
export const unuseFolgaDay = (r, dk) => {
  if (!(r.folgaDates || []).includes(dk)) return false;
  updateRotinas((d) => ({
    ...d,
    prefs: { ...d.prefs, folgaCredits: folgaCredits() + 1 },
    routines: d.routines.map((x) => (x.id === r.id ? { ...x, offDates: (x.offDates || []).filter((y) => y !== dk), folgaDates: (x.folgaDates || []).filter((y) => y !== dk) } : x))
  }));
  return true;
};
