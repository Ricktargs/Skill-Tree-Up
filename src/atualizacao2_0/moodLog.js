// =========================================================
// 📓 DIÁRIO DE HUMOR
// Cada humor escolhido no balão fica guardado (com data e hora).
// O "humor do dia" é o que ficou mais tempo escolhido.
// Outro aparelho ou um backup restaurado não apagam nada: os registros se juntam (logMerge.js).
// Os cruzamentos comparam os seus dias de cada humor com a média:
// minutos de foco, tarefas feitas e cartas estudadas.
// Fica no perfil (orbe-mood-log-v1) e entra no backup.
// =========================================================
import { readProfileValue, writeProfileValue } from './ProfileStorage.js';
import { getActiveProfileId } from '../shared/activeProfile.js';
import { dailyStats, dayKey } from '../shared/activity.js';
import { tx } from '../i18n/index.jsx';
import { gameNow } from '../shared/gameDay.js';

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
  if (last && now - new Date(last.at).getTime() < 15000) log.pop(); // clique errado, corrigido na hora (15 s)
  const prev = log[log.length - 1];
  // o mesmo humor de novo, no mesmo dia: já está contando desde antes
  if (prev && prev.e === e && dayKey(gameNow(prev.at)) === dayKey(gameNow(now))) {
    if (prev !== last) writeProfileValue(MOOD_LOG_KEY, getActiveProfileId(), log);
    window.dispatchEvent(new Event('orbe-mood-changed'));
    return;
  }
  log.push({ at: new Date(now).toISOString(), e, name: name || '' });
  writeProfileValue(MOOD_LOG_KEY, getActiveProfileId(), log.slice(-CAP));
  window.dispatchEvent(new Event('orbe-mood-changed'));
}

/**
 * { 'aaaa-mm-dd': { e, name, entries: [{ at, e, name, ms }] } }
 * Cada humor vale do momento em que foi escolhido até a próxima troca
 * (ou até o fim do dia do ORBE-G, às 04:00; hoje: até agora).
 * O humor do dia é o que ficou MAIS TEMPO escolhido.
 */
const DAY_MS = 24 * 3600 * 1000;
const dayEnd = (k) => new Date(`${k}T04:00:00`).getTime() + DAY_MS; // 04:00 do dia seguinte
export function moodByDay(log = readMoodLog()) {
  const out = {};
  log.forEach((x) => {
    const k = dayKey(gameNow(x.at));
    (out[k] = out[k] || { entries: [] }).entries.push({ ...x });
  });
  const now = Date.now();
  Object.entries(out).forEach(([k, d]) => {
    d.entries.sort((a, b) => String(a.at).localeCompare(String(b.at)));
    const end = Math.min(dayEnd(k), now);
    const time = new Map();
    d.entries.forEach((x, i) => {
      const from = new Date(x.at).getTime();
      const to = i + 1 < d.entries.length ? new Date(d.entries[i + 1].at).getTime() : Math.max(from, end);
      x.ms = Math.max(0, to - from);
      const t = time.get(x.e) || { ms: 0, name: x.name, last: i };
      time.set(x.e, { ms: t.ms + x.ms, name: x.name || t.name, last: i });
    });
    const [e, best] = [...time.entries()].sort((a, b) => b[1].ms - a[1].ms || b[1].last - a[1].last)[0];
    d.e = e;
    d.name = best.name;
    d.time = Object.fromEntries([...time.entries()].map(([em, v]) => [em, v.ms]));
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
    ['focus', tx('minutos de foco')],
    ['tasks', tx('tarefas')],
    ['flash', tx('cartas estudadas')]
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
        ? tx('Nos dias {v1} você faz {v2} mais {v3}', { v1: tx(g.name || 'assim'), v2: fmtX(best.r), v3: best.label })
        : best.mine === 0
          ? tx('Nos dias {v1} quase não aparecem {v2}', { v1: tx(g.name || 'assim'), v2: best.label })
          : tx('Nos dias {v1} você faz {v2} menos {v3}', { v1: tx(g.name || 'assim'), v2: fmtX(1 / best.r), v3: best.label });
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
    out.push({ e: wdBest.e, text: tx('{v1} aparece mais às {v2}', { v1: tx(g.name || 'Esse humor'), v2: tx(WEEKDAYS[wdBest.wd]) }), score: 0.5 });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 4);
}
