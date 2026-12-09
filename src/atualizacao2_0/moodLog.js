// =========================================================
// 📓 DIÁRIO DE HUMOR
// Cada humor escolhido no balão fica guardado (com data e hora).
// O "humor do dia" é o que você mais escolheu naquele dia (empate: o último).
// Os cruzamentos comparam os seus dias de cada humor com a média:
// minutos de foco, tarefas feitas e cartas estudadas.
// Fica no perfil (orbe-mood-log-v1) e entra no backup.
// =========================================================
import { readProfileValue, writeProfileValue } from './ProfileStorage.js';
import { getActiveProfileId } from '../shared/activeProfile.js';
import { dailyStats, dayKey } from '../shared/activity.js';

export const MOOD_LOG_KEY = 'orbe-mood-log-v1';
const CAP = 4000;

export function readMoodLog(pid) {
  const v = readProfileValue(MOOD_LOG_KEY, pid || getActiveProfileId(), []);
  return Array.isArray(v) ? v.filter((x) => x && x.at && x.e) : [];
}

/** Guarda um humor escolhido agora. */
export function logMood(e, name) {
  if (!e) return;
  const log = readMoodLog();
  const last = log[log.length - 1];
  const now = Date.now();
  // trocou de ideia em menos de 2 minutos: vale só o último
  if (last && now - new Date(last.at).getTime() < 120000) log.pop();
  log.push({ at: new Date(now).toISOString(), e, name: name || '' });
  writeProfileValue(MOOD_LOG_KEY, getActiveProfileId(), log.slice(-CAP));
  window.dispatchEvent(new Event('orbe-mood-changed'));
}

/** { 'aaaa-mm-dd': { e, name, entries: [...] } } */
export function moodByDay(log = readMoodLog()) {
  const out = {};
  log.forEach((x) => {
    const k = dayKey(new Date(x.at));
    (out[k] = out[k] || { entries: [] }).entries.push(x);
  });
  Object.values(out).forEach((d) => {
    const count = new Map();
    d.entries.forEach((x, i) => count.set(x.e, { n: ((count.get(x.e) || {}).n || 0) + 1, last: i, name: x.name }));
    const [e, best] = [...count.entries()].sort((a, b) => b[1].n - a[1].n || b[1].last - a[1].last)[0];
    d.e = e;
    d.name = best.name;
  });
  return out;
}

const WEEKDAYS = ['domingos', 'segundas', 'terças', 'quartas', 'quintas', 'sextas', 'sábados'];
const fmtX = (r) => `${(Math.round(r * 10) / 10).toString().replace('.', ',')}×`;

/**
 * Frases sobre os seus dias: "Nos dias 🔥 Focado você faz 2,5× mais minutos de foco".
 * Precisa de pelo menos 3 dias com aquele humor para falar algo.
 */
export function moodInsights(byDay = moodByDay(), stats = dailyStats()) {
  const days = Object.keys(byDay);
  if (days.length < 4) return [];
  const metrics = [
    ['focus', 'minutos de foco'],
    ['tasks', 'tarefas'],
    ['flash', 'cartas estudadas']
  ];
  const avg = (list, f) => list.reduce((n, k) => n + ((stats[k] && stats[k][f]) || 0), 0) / (list.length || 1);
  const groups = new Map();
  days.forEach((k) => {
    const d = byDay[k];
    const g = groups.get(d.e) || { e: d.e, name: d.name, days: [] };
    g.days.push(k);
    groups.set(d.e, g);
  });
  const out = [];
  groups.forEach((g) => {
    if (g.days.length < 3) return;
    let best = null;
    metrics.forEach(([f, label]) => {
      const all = avg(days, f);
      if (all <= 0) return;
      const mine = avg(g.days, f);
      const r = mine / all;
      const score = Math.abs(Math.log(r || 0.01));
      if ((r >= 1.3 || r <= 0.7) && (!best || score > best.score)) best = { f, label, r, score, mine };
    });
    if (!best) return;
    const text =
      best.r >= 1.3
        ? `Nos dias ${g.name || 'assim'} você faz ${fmtX(best.r)} mais ${best.label}`
        : best.mine === 0
          ? `Nos dias ${g.name || 'assim'} quase não aparecem ${best.label}`
          : `Nos dias ${g.name || 'assim'} você faz ${fmtX(1 / best.r)} menos ${best.label}`;
    out.push({ e: g.e, text, score: best.score, up: best.r >= 1.3 });
  });
  // dia da semana em que um humor aparece mais
  const byWd = new Map();
  days.forEach((k) => {
    const wd = new Date(`${k}T12:00:00`).getDay();
    const e = byDay[k].e;
    const key = `${e}|${wd}`;
    byWd.set(key, (byWd.get(key) || 0) + 1);
  });
  const total = new Map();
  days.forEach((k) => total.set(byDay[k].e, (total.get(byDay[k].e) || 0) + 1));
  let wdBest = null;
  byWd.forEach((n, key) => {
    const [e, wd] = key.split('|');
    const share = n / total.get(e);
    if (n >= 2 && total.get(e) >= 3 && share >= 0.4 && (!wdBest || share > wdBest.share)) wdBest = { e, wd: Number(wd), share, n };
  });
  if (wdBest) {
    const g = groups.get(wdBest.e);
    out.push({ e: wdBest.e, text: `${g.name || 'Esse humor'} aparece mais às ${WEEKDAYS[wdBest.wd]}`, score: 0.5 });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 4);
}
