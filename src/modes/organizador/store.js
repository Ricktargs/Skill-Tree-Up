// =========================================================
// 🗓️ ORGANIZADOR — dados (por perfil, vão nos backups)
// cats      categorias (nome, emoji, cor)
// blocks    blocos de horário da semana: "só neste dia" (date) ou
//           "toda semana" (days = dias da semana, skip = dias pulados)
// events    eventos do mês (data, até, hora, repetição)
// habits    hábitos da rotina (dias da semana + marcações)
// goals     foco da semana: { 'AAAA-MM-DD' (início da semana): [{id,text,done}] }
// templates rotinas salvas (blocos de uma semana, para aplicar em outra)
// money     💰 Dinheiro (ver money.js)
// prefs     como a semana aparece (início, horas, dias, ímã, altura…)
// =========================================================
import { useCallback, useMemo } from 'react';
import { setOrganizerRaw, useOrganizerExternalSync, useOrganizerRaw } from '../../shared/organizerData.js';
import { bridgeActions, useAppData } from '../../shared/appBridge.js';
import { normalizeMoney } from './money.js';
import { isRecurringDueOn, parseDateKey, toDateKey } from '../../atualizacao2_0/TaskUpdate.js';
import { getLocale, tx } from '../../i18n/index.jsx';
import { gameNow } from '../../shared/gameDay.js';

export const OG_KEY = 'orbe-organizador-v1';
export const uid = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const DEFAULT_CATS = [
  { id: 'c_estudo', name: 'Estudo', emoji: '📚', color: '#4c6ef5' },
  { id: 'c_trabalho', name: 'Trabalho', emoji: '💼', color: '#f59f00' },
  { id: 'c_treino', name: 'Treino', emoji: '💪', color: '#e8590c' },
  { id: 'c_pessoal', name: 'Pessoal', emoji: '⭐', color: '#12b886' },
  { id: 'c_lazer', name: 'Lazer', emoji: '🎮', color: '#be4bdb' },
  { id: 'c_descanso', name: 'Descanso', emoji: '😴', color: '#15aabf' }
];
export const COLORS = ['#4c6ef5', '#228be6', '#15aabf', '#12b886', '#40c057', '#82c91e', '#fab005', '#f59f00', '#e8590c', '#fa5252', '#e64980', '#be4bdb', '#7950f2', '#868e96'];

export const DEFAULT_PREFS = {
  weekStart: 1, // 0 domingo · 1 segunda
  hourFrom: 6,
  hourTo: 24,
  snap: 15, // minutos do ímã
  density: 'normal', // compacta · normal · grande
  days: [0, 1, 2, 3, 4, 5, 6],
  showTasks: true,
  showEvents: true,
  showNow: true,
  habitView: 'week', // hábitos: semana (padrão) ou mês
  hiddenCats: [],
  side: true
};

const arr = (v) => (Array.isArray(v) ? v : []);

// 📝 3 hábitos que já vêm prontos (dá para mudar e excluir): Estudos, Exercícios e Leitura.
// Estudos se completa sozinho ao subir uma habilidade, estudar flashcards ou terminar um Pomodoro.
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export const FIXED_HABITS = [
  { id: 'h_estudos', name: 'Estudos', emoji: '📚', color: '#4c6ef5', triggers: ['skill', 'flashcards', 'pomodoro'] },
  { id: 'h_exercicios', name: 'Exercícios', emoji: '💪', color: '#e8590c', triggers: [] },
  { id: 'h_leitura', name: 'Leitura', emoji: '📖', color: '#12b886', triggers: [] }
];
// Só entram quando ainda não existe nenhuma lista de hábitos (Organizador novo).
// Depois disso são hábitos normais: dá para excluir, virar sub-hábito etc.
function withFixedHabits(raw) {
  if (Array.isArray(raw)) return raw.map(({ locked: _l, ...h }) => h);
  const today = toDateKey(gameNow());
  return FIXED_HABITS.map((f) => ({ ...f, mode: 'days', days: ALL_DAYS, created: today, log: {} }));
}

export function normalize(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const prefs = { ...DEFAULT_PREFS, ...(r.prefs || {}) };
  if (!arr(prefs.days).length) prefs.days = DEFAULT_PREFS.days;
  if (prefs.hourTo <= prefs.hourFrom) prefs.hourTo = Math.min(24, prefs.hourFrom + 1);
  return {
    v: 1,
    cats: Array.isArray(r.cats) ? r.cats : DEFAULT_CATS,
    blocks: arr(r.blocks),
    events: arr(r.events),
    habits: withFixedHabits(r.habits),
    habitFolders: arr(r.habitFolders), // pastas (filtro): { id, name, emoji }; o hábito guarda em h.folders
    missionHabits: r.missionHabits && typeof r.missionHabits === 'object' ? r.missionHabits : {},
    goals: r.goals && typeof r.goals === 'object' ? r.goals : {},
    templates: arr(r.templates),
    money: normalizeMoney(r.money),
    habitBonus: r.habitBonus && typeof r.habitBonus === 'object' ? r.habitBonus : {},
    habitPairs: r.habitPairs && typeof r.habitPairs === 'object' ? r.habitPairs : {},
    habitPaid: r.habitPaid && typeof r.habitPaid === 'object' ? r.habitPaid : {},
    prefs
  };
}

/** Dados do Organizador do perfil + função para mudar (fn recebe os dados e devolve os novos). */
// A mesma cópia é usada pela janela de Missões (aba 📝 Hábitos): ver shared/organizerData.js
export function useOrganizer(pid) {
  const raw = useOrganizerRaw(pid);
  useOrganizerExternalSync(pid);
  const data = useMemo(() => normalize(raw), [raw]);
  const update = useCallback((fn) => setOrganizerRaw(pid, (r) => fn(normalize(r))), [pid]);
  return [data, update];
}

// ---------- datas ----------
// dia do ORBE-G: vira às 04:00
export const todayKey = () => toDateKey(gameNow());
export const addDays = (dk, n) => {
  const d = parseDateKey(dk);
  return toDateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
};
export const dowOf = (dk) => parseDateKey(dk).getDay();
export const startOfWeek = (dk, weekStart = 1) => addDays(dk, -((dowOf(dk) - weekStart + 7) % 7));
export const startOfMonth = (dk) => `${dk.slice(0, 7)}-01`;
export const addMonths = (dk, n) => {
  const d = parseDateKey(dk);
  return toDateKey(new Date(d.getFullYear(), d.getMonth() + n, 1));
};
export const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const WD_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export const fmtMin = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const parseHM = (s) => {
  const [h, m] = String(s || '').split(':').map(Number);
  return Number.isFinite(h) ? h * 60 + (m || 0) : null;
};
export const fmtDur = (min) => {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h && m ? `${h}h${String(m).padStart(2, '0')}` : h ? `${h}h` : `${m}min`;
};
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** "dez" · "Dec" · "dic": mês curto dentro de uma data, no idioma atual */
export const monthShort = (d) => {
  const s = tx(MONTHS[d.getMonth()]).slice(0, 3);
  return /^(pt|es)/.test(getLocale()) ? s.toLowerCase() : s;
};
export const dayLabel = (dk) => {
  const d = parseDateKey(dk);
  if (!getLocale().startsWith('pt')) return capital(d.toLocaleDateString(getLocale(), { weekday: 'long', day: 'numeric', month: 'long' }));
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()].toLowerCase()}`;
};

// ---------- o que acontece num dia ----------
export const blocksOn = (data, dk) => {
  const d = dowOf(dk);
  return data.blocks.filter((b) =>
    b.repeat === 'weekly' ? arr(b.days).includes(d) && !arr(b.skip).includes(dk) && (!b.since || dk >= b.since) && (!b.until || dk <= b.until) : b.date === dk
  );
};
export const eventsOn = (data, dk) => {
  const d = parseDateKey(dk);
  return data.events.filter((e) => {
    if (!e.date || dk < e.date) return false;
    const s = parseDateKey(e.date);
    if (e.repeat === 'weekly') return s.getDay() === d.getDay();
    if (e.repeat === 'monthly') {
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      return Math.min(s.getDate(), last) === d.getDate();
    }
    if (e.repeat === 'yearly') {
      // 29 de fevereiro: nos anos sem ele, cai no dia 28
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      return s.getMonth() === d.getMonth() && Math.min(s.getDate(), last) === d.getDate();
    }
    return dk <= (e.end && e.end > e.date ? e.end : e.date);
  });
};
export const catOf = (data, id) => data.cats.find((c) => c.id === id) || null;
export const colorOf = (data, item) => item.color || (catOf(data, item.catId) || {}).color || '#868e96';
export const isHidden = (data, item) => Boolean(item.catId && data.prefs.hiddenCats.includes(item.catId));

// ---------- ligação com o resto do app (Tarefas, Missões, XP, Pomodoro) ----------
// As listas vêm ao vivo do App (appBridge); marcar uma tarefa aqui dá o
// mesmo XP/diamante que nas Tarefas.
export function useTaskLists() {
  const { taskLists } = useAppData();
  return useMemo(() => arr(taskLists).flatMap((l) => arr(l.tasks).map((t) => ({ ...t, listId: l.id, listTitle: l.title }))), [taskLists]);
}
export const toggleTask = (t) => bridgeActions.toggleTask && bridgeActions.toggleTask(t.id, t.listId);
export const openTask = (t) => bridgeActions.goToTask && bridgeActions.goToTask(t ? { listId: t.listId, taskId: t.id } : null);
export const taskDoneOn = (t, dk) => (t.isRecurring ? t.lastCompletedDate === dk && t.completed : Boolean(t.completed));

// XP do Organizador: blocos feitos (1 XP a cada 30 min, mínimo 1) e hábitos (1 XP).
// Só a primeira vez por dia: desmarcar e marcar de novo não dá mais.
export const blockXp = (b) => Math.max(1, Math.round((b.end - b.start) / 30));
export const giveXp = (xp, title, category) => bridgeActions.grantXp && bridgeActions.grantXp(xp, title, category || 'Organizador');

// tarefas do dia: com prazo nesse dia, ou que repetem nesse dia
// (as diárias só aparecem se tiverem horário, para não lotar a semana)
export const tasksOn = (tasks, dk) =>
  tasks.filter((t) => (t.isRecurring ? (t.recurrenceType !== 'daily' || t.dueTime) && isRecurringDueOn(t, dk) : t.dueDate === dk));

// ---------- blocos lado a lado quando se cruzam ----------
export function layoutDay(items) {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const out = [];
  let group = [];
  let groupEnd = -1;
  const flush = () => {
    const lanes = [];
    group.forEach((it) => {
      let i = lanes.findIndex((end) => end <= it.start);
      if (i < 0) {
        i = lanes.length;
        lanes.push(0);
      }
      lanes[i] = it.end;
      it.lane = i;
    });
    group.forEach((it) => {
      it.lanes = lanes.length;
    });
    out.push(...group);
    group = [];
  };
  sorted.forEach((it) => {
    if (group.length && it.start >= groupEnd) {
      flush();
      groupEnd = -1;
    }
    group.push(it);
    groupEnd = Math.max(groupEnd, it.end);
  });
  if (group.length) flush();
  return out;
}

// ---------- rotinas prontas ----------
const wk = (days, start, end, title, catId) => ({ title, catId, days, start, end });
export const BUILTIN_TEMPLATES = [
  {
    id: 'tpl_estudos',
    name: 'Semana de estudos',
    emoji: '📚',
    desc: 'Estudo de manhã, revisão à noite, sábado leve',
    items: [wk([1, 2, 3, 4, 5], 8 * 60, 10 * 60, 'Estudo focado', 'c_estudo'), wk([1, 2, 3, 4, 5], 20 * 60, 21 * 60, 'Revisão', 'c_estudo'), wk([6], 9 * 60, 11 * 60, 'Simulado', 'c_estudo'), wk([0, 6], 15 * 60, 17 * 60, 'Livre', 'c_lazer')]
  },
  {
    id: 'tpl_trabalho',
    name: 'Trabalho 9h às 18h',
    emoji: '💼',
    desc: 'Expediente, almoço e treino depois',
    items: [wk([1, 2, 3, 4, 5], 9 * 60, 12 * 60, 'Trabalho', 'c_trabalho'), wk([1, 2, 3, 4, 5], 12 * 60, 13 * 60, 'Almoço', 'c_descanso'), wk([1, 2, 3, 4, 5], 13 * 60, 18 * 60, 'Trabalho', 'c_trabalho'), wk([1, 3, 5], 19 * 60, 20 * 60, 'Treino', 'c_treino')]
  },
  {
    id: 'tpl_equilibrio',
    name: 'Rotina equilibrada',
    emoji: '⚖️',
    desc: 'Manhã de foco, treino, tempo pessoal e descanso',
    items: [wk([1, 2, 3, 4, 5], 7 * 60, 7 * 60 + 30, 'Manhã tranquila', 'c_pessoal'), wk([1, 2, 3, 4, 5], 8 * 60, 12 * 60, 'Bloco de foco', 'c_trabalho'), wk([2, 4, 6], 18 * 60, 19 * 60, 'Treino', 'c_treino'), wk([0, 1, 2, 3, 4, 5, 6], 22 * 60 + 30, 23 * 60, 'Desligar telas', 'c_descanso')]
  }
];
