// =========================================================
// REGISTRO DE ATIVIDADES (por perfil) — base das 📈 Estatísticas e 🏆 Conquistas
// Guarda, por dia, o que não aparece no histórico de XP:
//   focus (minutos de foco), pomos (Pomodoros), games (partidas), lists (listas completas)
// Tarefas, níveis e flashcards vêm do histórico de XP (que já existe desde antes).
// Fica no localStorage: entra no backup.
// =========================================================
import { getActiveProfileId } from './activeProfile.js';
import { gameNow } from './gameDay.js';

const keyOf = (pid) => `orbe-activity-v1__${pid || getActiveProfileId() || 'profile_default'}`;
// sem data = hoje no dia do ORBE-G (vira às 04:00)
export const dayKey = (d = gameNow()) => {
  const x = d instanceof Date ? d : new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

export function readActivity(pid) {
  try {
    const v = JSON.parse(localStorage.getItem(keyOf(pid)) || 'null');
    if (v && typeof v === 'object') return { days: v.days || {}, totals: v.totals || {}, unlocked: v.unlocked || {}, protected: v.protected || {}, firstDay: v.firstDay || dayKey(), rt: v.rt || {} };
  } catch {
    /* começa do zero */
  }
  return { days: {}, totals: {}, unlocked: {}, protected: {}, firstDay: dayKey() };
}
export function writeActivity(a, pid) {
  try {
    localStorage.setItem(keyOf(pid), JSON.stringify(a));
  } catch {
    /* sem espaço: só não registra */
  }
  window.dispatchEvent(new Event('orbe-activity-changed'));
}

/** Soma no dia de hoje (e no total). Ex.: logActivity({ focus: 25, pomos: 1 }) */
// ⏱️ quem diz quais rotinas estão rodando (as Rotinas registram isto ao carregar)
let runningRoutines = () => [];
export const setRunningRoutinesGetter = (fn) => {
  runningRoutines = fn;
};
export function logActivity(add) {
  const a = readActivity();
  const k = dayKey();
  const day = { ...(a.days[k] || {}) };
  Object.entries(add).forEach(([f, n]) => {
    day[f] = (day[f] || 0) + n;
    a.totals[f] = (a.totals[f] || 0) + n;
  });
  a.days[k] = day;
  // e também na(s) rotina(s) rodando agora (Estatísticas › filtro por rotina)
  let running = [];
  try {
    running = runningRoutines() || [];
  } catch {
    running = [];
  }
  if (running.length) {
    a.rt = a.rt || {};
    running.forEach((rid) => {
      const rd = (a.rt[rid] = a.rt[rid] || {});
      const d = (rd[k] = { ...(rd[k] || {}) });
      Object.entries(add).forEach(([f, n]) => (d[f] = (d[f] || 0) + n));
    });
  }
  writeActivity(a);
}

/* ---------- histórico de XP do perfil (tarefas, níveis, flashcards) ---------- */
// datas salvas como "dd/mm/aaaa, hh:mm:ss" (pt-BR)
// (com a hora, quando tem: o que foi feito antes das 04:00 conta no dia anterior)
const parseBr = (s) => {
  const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\D+(\d{1,2}):(\d{2}))?/.exec(String(s || ''));
  if (!m) return null;
  return m[4] !== undefined ? gameNow(new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5])) : new Date(+m[3], +m[2] - 1, +m[1]);
};
export function readProfile(pid) {
  try {
    return JSON.parse(localStorage.getItem(`rpg_profile_data_${pid || getActiveProfileId() || 'profile_default'}`) || 'null') || {};
  } catch {
    return {};
  }
}
/** Junta tudo por dia: { 'aaaa-mm-dd': { focus, pomos, games, lists, tasks, levels, flash, xp } } */
// a hora de verdade do registro (sem o "dia do ORBE-G")
const realTimeBr = (s) => {
  const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\D+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(String(s || ''));
  if (!m || m[4] === undefined) return null;
  return new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0)).getTime();
};
/**
 * filter: { rid, segs: [{from, to}] } — só o que aconteceu enquanto a rotina rodava
 * (foco/Pomodoros anotados na rotina; XP, tarefas, níveis, flashcards e diamantes pela hora)
 */
export function dailyStats(pid, filter = null) {
  const a = readActivity(pid);
  const out = {};
  const inSegs = (t) => filter && t != null && filter.segs.some((s) => t >= s.from && t <= s.to);
  Object.entries(filter ? (a.rt || {})[filter.rid] || {} : a.days).forEach(([k, v]) => (out[k] = { ...v }));
  const prof = readProfile(pid);
  (prof.xpHistory || []).forEach((e) => {
    if (filter && !inSegs(realTimeBr(e.date))) return;
    const d = parseBr(e.date);
    if (!d) return;
    const k = dayKey(d);
    const o = (out[k] = out[k] || {});
    const t = String(e.title || '');
    o.xp = (o.xp || 0) + (Number(e.amount) || 0);
    if (t.startsWith('✅')) o.tasks = (o.tasks || 0) + 1;
    else if (t.startsWith('Evolução')) o.levels = (o.levels || 0) + 1;
    else if (t.startsWith('🎴')) o.flash = (o.flash || 0) + 1;
    o.cat = o.cat || {};
    const c = e.category || 'Geral';
    o.cat[c] = (o.cat[c] || 0) + (Number(e.amount) || 0);
  });
  // 💎 diamantes ganhos e gastos (registro com data ISO)
  (prof.diamondLog || []).forEach((e) => {
    if (!e || !e.at) return;
    if (filter && !inSegs(new Date(e.at).getTime())) return;
    const k = dayKey(gameNow(e.at));
    const o = (out[k] = out[k] || {});
    const n = Number(e.amount) || 0;
    if (n > 0) o.diamonds = (o.diamonds || 0) + n;
    else o.diamondsSpent = (o.diamondsSpent || 0) - n;
  });
  return out;
}
const activeDay = (o) => o && ((o.focus || 0) > 0 || (o.tasks || 0) > 0 || (o.levels || 0) > 0 || (o.flash || 0) > 0 || (o.lists || 0) > 0);
/** 🛡️ Protege um dia (comprado com diamante): conta para a sequência mesmo sem nada feito. */
export function protectDay(key) {
  const a = readActivity();
  a.protected = { ...(a.protected || {}), [key]: new Date().toISOString() };
  writeActivity(a);
}
export const isActiveDay = (o) => activeDay(o);
/** Sequência de dias seguidos com algo feito (vale até ontem, para não "quebrar" de manhã).
 *  Dias protegidos com 🛡️ contam para a sequência, mas não como "dias ativos". */
export function streaks(days, prot = readActivity().protected || {}) {
  const real = Object.keys(days).filter((k) => activeDay(days[k]));
  const set = new Set([...real, ...Object.keys(prot)]);
  let cur = 0;
  const d = gameNow();
  if (!set.has(dayKey(d))) d.setDate(d.getDate() - 1);
  while (set.has(dayKey(d))) {
    cur += 1;
    d.setDate(d.getDate() - 1);
  }
  // melhor sequência
  const sorted = [...set].sort();
  let best = 0;
  let run = 0;
  let prev = null;
  sorted.forEach((k) => {
    const t = new Date(`${k}T12:00:00`);
    run = prev && Math.round((t - prev) / 86400000) === 1 ? run + 1 : 1;
    prev = t;
    best = Math.max(best, run);
  });
  return { current: cur, best: Math.max(best, cur), activeDays: real.length };
}
/** Totais da vida toda (para as conquistas). */
export function lifetime(pid, filter = null) {
  const days = dailyStats(pid, filter);
  const t = { focus: 0, pomos: 0, games: 0, lists: 0, tasks: 0, levels: 0, flash: 0, xp: 0, diamonds: 0, diamondsSpent: 0 };
  Object.values(days).forEach((o) => Object.keys(t).forEach((f) => (t[f] += o[f] || 0)));
  return { totals: t, days, ...streaks(days) };
}
