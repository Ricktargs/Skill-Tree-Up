// =========================================================
// 🪞 ESPELHO — uma pergunta por dia, escolhida pelo que está
// acontecendo: tarefas atrasadas, habilidade parada, hábito que ficou
// para trás, semana de muito (ou nenhum) foco, habilidade concluída…
// A resposta vira um neurônio com a tag #reflexão, ligado à habilidade.
// O que já foi respondido fica em orbe-espelho-v1 (por perfil, no backup).
// =========================================================
import { useSyncExternalStore } from 'react';
import { readProfileValue, writeProfileValue } from '../atualizacao2_0/ProfileStorage.js';
import { getActiveProfileId } from '../shared/activeProfile.js';
import { readActivity, readProfile, dayKey } from '../shared/activity.js';
import { getDueInfo, isTaskDone, isRecurringDueOn } from '../atualizacao2_0/TaskUpdate.js';
import { OG_KEY, normalize } from '../modes/organizador/store.js';
import { habitDone, isHeld, plannedOn } from '../modes/organizador/habits.js';
import { peekNeuronios } from '../modes/neuronios/store.js';
import { gameNow } from '../shared/gameDay.js';
import { tx } from '../i18n/index.jsx';

export const ESPELHO_KEY = 'orbe-espelho-v1';
export const REFLEXAO_TAG = 'reflexão';

/* ---------- janela aberta ou não ---------- */
let open = false;
const subs = new Set();
const emit = () => subs.forEach((f) => f());
export const setEspelhoOpen = (v) => {
  const next = typeof v === 'function' ? v(open) : Boolean(v);
  if (next === open) return;
  open = next;
  emit();
};
export const useEspelhoOpen = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => open
  );

/* ---------- o que já foi respondido ---------- */
export const readEspelho = (pid) => {
  const v = readProfileValue(ESPELHO_KEY, pid || getActiveProfileId(), {}) || {};
  return { days: v.days || {}, skipped: v.skipped || {} };
};
export const writeEspelho = (v, pid) => {
  writeProfileValue(ESPELHO_KEY, pid || getActiveProfileId(), v);
  window.dispatchEvent(new Event('orbe-espelho-changed'));
};
export const answeredToday = () => Boolean(readEspelho().days[dayKey()]);

/** Sequência de dias seguidos com reflexão (hoje conta se já respondeu). */
export function espelhoStreak(days = readEspelho().days) {
  let n = 0;
  const d = gameNow();
  if (!days[dayKey(d)]) d.setDate(d.getDate() - 1);
  while (days[dayKey(d)]) {
    n += 1;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/* ---------- perguntas gerais (quando nada chama atenção) ---------- */
const GENERAL = [
  'O que você aprendeu hoje que não sabia ontem?',
  'Qual pequena vitória de hoje merece ser lembrada?',
  'Se você só pudesse fazer uma coisa amanhã, qual seria — e por quê?',
  'O que você está evitando? O que tem de difícil nisso?',
  'Pelo que você é grato hoje?',
  'O que te deu energia hoje? E o que tirou?',
  'Que conselho o você de um ano atrás daria para o você de hoje?',
  'Qual hábito mais está mudando a sua vida agora?',
  'O que você faria se não tivesse medo de errar?',
  'Como você quer se sentir no fim desta semana? O que ajuda a chegar lá?',
  'Qual habilidade você mais quer dominar este ano? Por quê ela?',
  'O que dá para simplificar na sua rotina?',
  'Quem te ajudou recentemente? Como você pode retribuir?',
  'Se pudesse repetir o dia de hoje, o que faria diferente?',
  'Do que você precisa parar de se cobrar?',
  'O que te deixou curioso nos últimos dias?',
  'Qual foi o melhor momento da sua semana até agora?',
  'O que o seu "eu do futuro" vai agradecer que você fez hoje?'
];

/* ---------- leitura do app (tudo protegido: se falhar, só não usa) ---------- */
const DAY = 86400000;
const parseBr = (s) => {
  const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(s || ''));
  return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null;
};
const safe = (fn, fb) => {
  try {
    return fn();
  } catch {
    return fb;
  }
};

function overdueTasks(pid) {
  const lists = readProfileValue('task_update_lists_v1', pid, []) || [];
  const today = dayKey();
  const now = new Date();
  let n = 0;
  (Array.isArray(lists) ? lists : []).forEach((l) =>
    (l.tasks || []).forEach((t) => {
      if (t.isRecurring) return;
      if (t.completed) return;
      const info = getDueInfo(t, today, now);
      if (info && info.status === 'overdue') n += 1;
    })
  );
  return n;
}
function todayRecurringLeft(pid) {
  const lists = readProfileValue('task_update_lists_v1', pid, []) || [];
  const today = dayKey();
  let n = 0;
  (Array.isArray(lists) ? lists : []).forEach((l) => (l.tasks || []).forEach((t) => t.isRecurring && isRecurringDueOn(t, today) && !isTaskDone(t, today) && (n += 1)));
  return n;
}
function missedHabitYesterday(pid) {
  const og = normalize(readProfileValue(OG_KEY, pid, {}));
  const y = new Date(Date.now() - DAY);
  const yk = dayKey(y);
  return (og.habits || []).find((h) => !h.parentId && h.mode !== 'times' && plannedOn(h, yk) && !habitDone(h, yk) && !isHeld(h, yk) && (!h.created || h.created <= yk)) || null;
}
// última vez que cada habilidade subiu de nível
function lastLevelUps(skills, xpHistory) {
  const last = new Map();
  (xpHistory || []).forEach((e) => {
    const m = /^Evolução: (.+) \(Nível (\d+)\)$/.exec(String(e.title || ''));
    if (!m) return;
    const d = parseBr(e.date);
    if (!d) return;
    const prev = last.get(m[1]);
    if (!prev || d > prev.date) last.set(m[1], { date: d, level: Number(m[2]) });
  });
  return last;
}
const createdAt = (s) => {
  const m = /(\d{12,})/.exec(String(s.id || ''));
  return m ? new Date(Number(m[1])) : null;
};

/**
 * Lista de perguntas de hoje, da mais importante para a menos.
 * Cada uma: { id, text, why, skillIds: [] }
 */
export function questionsForToday(pid = getActiveProfileId()) {
  const out = [];
  const prof = safe(() => readProfile(pid), {});
  const skills = Array.isArray(prof.skills) ? prof.skills : [];
  const name = (s) => s.title || s.name || tx('essa habilidade');
  const now = Date.now();
  const ups = safe(() => lastLevelUps(skills, prof.xpHistory), new Map());

  // 1) muitas tarefas atrasadas
  const late = safe(() => overdueTasks(pid), 0);
  if (late >= 3) out.push({ id: 'late', text: tx('Você tem {late} tarefas atrasadas. O que está te travando de verdade?', { late }), why: tx('{late} tarefas atrasadas', { late }), skillIds: [] });

  // 2) habilidade concluída há pouco
  skills.forEach((s) => {
    const max = Number(s.maxLevel) || 10;
    const u = ups.get(name(s));
    if ((Number(s.level) || 0) >= max && u && u.level >= max && now - u.date.getTime() < 8 * DAY)
      out.push({ id: `done:${s.id}`, text: tx('Você concluiu {s}! O que mudou em você desde o começo dessa jornada?', { s: name(s) }), why: tx('Habilidade concluída nesta semana'), skillIds: [s.id] });
  });

  // 3) hábito que ficou para trás ontem
  const miss = safe(() => missedHabitYesterday(pid), null);
  if (miss) out.push({ id: `habit:${miss.id}`, text: tx('{v1}“{name}” ficou para trás ontem. O que atrapalhou — e o que deixaria mais fácil amanhã?', { v1: miss.emoji ? `${miss.emoji} ` : '', name: miss.name }), why: tx('Hábito de ontem não marcado'), skillIds: [] });

  // 4) habilidade parada há mais de 30 dias
  const stalled = skills
    .filter((s) => (Number(s.level) || 0) < (Number(s.maxLevel) || 10))
    .map((s) => {
      const u = ups.get(name(s));
      const since = u ? u.date : createdAt(s);
      return { s, days: since ? Math.floor((now - since.getTime()) / DAY) : 0 };
    })
    .filter((x) => x.days >= 30)
    .sort((a, b) => b.days - a.days)[0];
  if (stalled) out.push({ id: `stalled:${stalled.s.id}`, text: tx('Faz {days} dias que {v2} não sobe de nível. Ainda quer aprender isso, ou é hora de arquivar sem culpa?', { days: stalled.days, v2: name(stalled.s) }), why: tx('Habilidade parada'), skillIds: [stalled.s.id] });

  // 5) quase concluindo uma habilidade
  const near = skills.find((s) => {
    const max = Number(s.maxLevel) || 10;
    const lv = Number(s.level) || 0;
    return max >= 3 && lv < max && lv >= max - 1;
  });
  if (near) out.push({ id: `near:${near.id}`, text: tx('Falta pouco para concluir {near}. Como você quer usar o que aprendeu?', { near: name(near) }), why: tx('Quase no nível máximo'), skillIds: [near.id] });

  // 6) foco da semana (muito ou nenhum)
  const act = safe(() => readActivity(pid), { days: {} });
  let week = 0;
  let last3 = 0;
  for (let i = 0; i < 7; i += 1) {
    const k = dayKey(new Date(now - i * DAY));
    const f = (act.days[k] && act.days[k].focus) || 0;
    week += f;
    if (i < 3) last3 += f;
  }
  if (week >= 300) out.push({ id: 'focus-high', text: tx('Você focou {v1} horas nesta semana. Do que você mais se orgulha?', { v1: Math.round(week / 60) }), why: tx('Semana de muito foco'), skillIds: [] });
  else if (last3 === 0 && Object.keys(act.days || {}).length > 3)
    out.push({ id: 'focus-none', text: tx('Faz alguns dias sem foco. Do que você está precisando agora: descanso ou um recomeço?'), why: tx('Dias sem Pomodoro'), skillIds: [] });

  // 7) rotinas de hoje ainda abertas (à noite)
  if (new Date().getHours() >= 19) {
    const left = safe(() => todayRecurringLeft(pid), 0);
    if (left >= 2) out.push({ id: 'routine', text: tx('Ainda tem {left} rotinas de hoje em aberto. O que fica para amanhã — e tudo bem?', { left }), why: tx('Rotinas do dia em aberto'), skillIds: [] });
  }

  // gerais, numa ordem que muda a cada dia (mas é a mesma o dia todo)
  const seed = Number(dayKey().replace(/-/g, '')) % GENERAL.length;
  GENERAL.forEach((_, i) => {
    const text = GENERAL[(seed + i * 7) % GENERAL.length];
    if (!out.some((q) => q.text === text)) out.push({ id: `g:${text.slice(0, 24)}`, text, why: '', skillIds: [] });
  });
  return out;
}

/** Habilidades citadas no texto da resposta (pelo nome). */
export function skillsMentioned(text) {
  const prof = safe(() => readProfile(), {});
  const low = String(text || '').toLowerCase();
  return (prof.skills || []).filter((s) => {
    const n = String(s.title || s.name || '').trim().toLowerCase();
    return n.length >= 3 && low.includes(n);
  });
}

/* ---------- 📁 pasta das reflexões (no editor de notas, fora do mapa) ---------- */
export const REFLEXAO_FOLDER = '🪞 Reflexões';
/** Pasta "🪞 Reflexões" (cria se não existir). store = useNeuronios() */
export function reflexaoFolder(store) {
  // lê os dados mais novos (duas chamadas seguidas não criam duas pastas)
  const data = peekNeuronios();
  const all = (data.folders || []).filter((x) => x.reflexoes || x.name === REFLEXAO_FOLDER);
  if (all.length) {
    const main = all[0];
    // pastas repetidas: as notas vão para a primeira e as outras saem
    all.slice(1).forEach((dup) => {
      (data.notes || []).filter((n) => n.folderId === dup.id).forEach((n) => store.updateNote(n.id, { folderId: main.id }));
      store.deleteFolder(dup.id);
    });
    return main;
  }
  const nf = store.addFolder(REFLEXAO_FOLDER);
  store.updateFolder(nf.id, { reflexoes: true, color: '#9775fa' });
  return nf;
}
/** Reflexões antigas (que eram neurônios soltos): vão para a pasta e saem do mapa. */
export function organizeReflections(store) {
  const data = peekNeuronios();
  const f = (data.notes || []).some((n) => (n.tags || []).includes(REFLEXAO_TAG)) || (data.folders || []).filter((x) => x.reflexoes).length > 1 ? reflexaoFolder(store) : null;
  if (!f) return;
  const fresh = peekNeuronios();
  (fresh.notes || [])
    .filter((n) => (n.tags || []).includes(REFLEXAO_TAG) && (n.isNeuron !== false || !n.folderId))
    .forEach((n) => store.updateNote(n.id, { isNeuron: false, keepNote: true, folderId: n.folderId || f.id }));
}
