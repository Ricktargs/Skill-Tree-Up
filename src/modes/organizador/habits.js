// =========================================================
// 📝 HÁBITOS — regras (usadas no Organizador e na janela de Missões)
// Cada hábito:
//   name, emoji, color, created
//   mode 'days'  → dias fixos da semana (days: [0..6])
//   mode 'times' → X vezes por semana (times), em qualquer dia
//   goal + unit  → meta com número no dia (ex.: 8 copos, 10 páginas);
//                  sem meta é só "fez / não fez"
//   skillId      → o XP vai para a categoria dessa habilidade
//   time         → lembrete no horário (HH:MM)
//   log {dia: true | número} · freeze {dia: true} (❄️ não quebra a sequência)
//   xp {dia} (XP já dado) · awards {7: true…} (conquistas já pagas)
// Recompensas: 1 XP por dia cumprido · a cada 2 hábitos feitos no dia: soma os 💎 dos dois ·
// todos os hábitos de hoje: +5 💎 (uma vez por dia) · sequência de 7/30/100/365: 1/3/10/25 💎.
// =========================================================
import { getOrganizerRaw, setOrganizerRaw } from '../../shared/organizerData.js';
import { bridgeActions } from '../../shared/appBridge.js';
import { addDays, dowOf, normalize, startOfWeek, todayKey } from './store.js';
import { emoText } from '../../shared/Emo.jsx';
import { tx } from '../../i18n/index.jsx';

export const MILESTONES = [
  { n: 7, gems: 1, icon: '🥉', name: '1 semana' },
  { n: 30, gems: 3, icon: '🥈', name: '1 mês' },
  { n: 100, gems: 10, icon: '🥇', name: '100 dias' },
  { n: 365, gems: 25, icon: '💎', name: '1 ano' }
];
export const FREEZES_PER_MONTH = 2;
export const ALL_DONE_GEMS = 5; // todos os hábitos do dia
// 💎 de cada hábito (h.gems, escolhido no formulário). Sem escolher: ½, ou seja, dois no padrão = 1 💎
export const DEFAULT_HABIT_GEMS = 0.5;
export const MAX_HABIT_GEMS = 100;
export const habitGems = (h) => (h.gems === null || h.gems === undefined || h.gems === '' ? DEFAULT_HABIT_GEMS : Math.max(0, Math.min(MAX_HABIT_GEMS, Math.round(Number(h.gems)) || 0)));
/**
 * Recompensa de 2 em 2: cada par de hábitos feitos hoje (que ainda não pagou) soma os 💎 dos dois.
 * `paid` = ids que já pagaram hoje (desmarcar e marcar de novo não paga outra vez);
 * `before` = ids que já estavam feitos (formam par primeiro, o último marcado completa).
 */
export function payPairs(habits, today, paid = [], before = []) {
  const done = habits.filter((h) => habitDone(h, today) && !paid.includes(h.id));
  const wait = [...done.filter((h) => before.includes(h.id)), ...done.filter((h) => !before.includes(h.id))];
  let gems = 0;
  let pairs = 0;
  const now = [...paid];
  for (let i = 0; i + 1 < wait.length; i += 2) {
    gems += Math.floor(habitGems(wait[i]) + habitGems(wait[i + 1]));
    pairs += 1;
    now.push(wait[i].id, wait[i + 1].id);
  }
  return { gems, pairs, paid: now };
}

const val = (h, dk) => {
  const v = (h.log || {})[dk];
  return v === true ? h.goal || 1 : Number(v) || 0;
};
export const habitValue = val;
export const habitDone = (h, dk) => (h.goal ? val(h, dk) >= h.goal : Boolean((h.log || {})[dk]));
export const isFrozen = (h, dk) => Boolean((h.freeze || {})[dk]);
// folga (F na bolinha): segura a sequência como o ❄️, mas sem limite e o dia ainda pode ser marcado
// h.off[dia]: true = folga (F) · 'fe' = férias (FE) · id do motivo = justificativa (J)
export const isDayOff = (h, dk) => Boolean((h.off || {})[dk]);
export const offKind = (h, dk) => {
  const v = (h.off || {})[dk];
  return !v ? null : v === true ? 'f' : v === 'fe' ? 'fe' : 'j';
};
export const OFF_MARK = { f: 'F', fe: 'FE', j: 'J' };
export const OFF_NAME = { f: 'folga', fe: 'férias', j: 'justificado' };
/** O dia está protegido (❄️ ou folga): não fazer não quebra a sequência.
 *  Só isso: NÃO conta como feito (nem nas porcentagens, nem no bônus do dia). */
export const isHeld = (h, dk) => isFrozen(h, dk) || isDayOff(h, dk);
/** Dia protegido e não feito: fica fora das contas (não soma nem cobra) */
export const skippedOn = (h, dk) => isHeld(h, dk) && !habitDone(h, dk);
export const plannedOn = (h, dk) => (h.mode === 'times' ? true : (h.days || []).includes(dowOf(dk)));
export const weekCount = (h, dk, weekStart = 1) => {
  const ws = startOfWeek(dk, weekStart);
  let n = 0;
  for (let i = 0; i < 7; i += 1) if (habitDone(h, addDays(ws, i))) n += 1;
  return n;
};
// X por semana: com folgas, não dá para pedir mais dias do que os que sobraram na semana
const weekGoal = (h, dk, weekStart = 1) => {
  const ws = startOfWeek(dk, weekStart);
  let free = 7;
  for (let i = 0; i < 7; i += 1) if (isDayOff(h, addDays(ws, i))) free -= 1;
  return Math.min(h.times || 1, free);
};
/** Aparece na lista de hoje? (dias fixos: se hoje é dia dele · X por semana: se ainda falta na semana, ou se já fez hoje) */
export const dueToday = (h, dk, weekStart = 1) => (h.mode === 'times' ? habitDone(h, dk) || weekCount(h, dk, weekStart) < (h.times || 1) : plannedOn(h, dk));

/** Sequência atual: dias (dias fixos) ou semanas (X por semana). Hoje ainda não feito não quebra. */
export function streakOf(h, today = todayKey(), weekStart = 1) {
  if (h.mode === 'times') {
    let ws = startOfWeek(today, weekStart);
    let n = 0;
    if (weekCount(h, today, weekStart) >= (h.times || 1)) n += 1;
    for (let i = 0; i < 260; i += 1) {
      ws = addDays(ws, -7);
      if (h.created && addDays(ws, 6) < h.created) break;
      const c = weekCount(h, ws, weekStart);
      if (c >= (h.times || 1)) n += 1;
      else if (c < weekGoal(h, ws, weekStart)) break; // com folgas, cumpriu o que dava: só segura
    }
    return { n, unit: n === 1 ? tx('semana') : tx('semanas') };
  }
  let dk = habitDone(h, today) ? today : addDays(today, -1);
  let n = 0;
  for (let i = 0; i < 1500; i += 1) {
    if (h.created && dk < h.created) break;
    if (plannedOn(h, dk)) {
      if (habitDone(h, dk)) n += 1;
      else if (!isHeld(h, dk)) break;
    }
    dk = addDays(dk, -1);
  }
  return { n, unit: n === 1 ? tx('dia') : tx('dias') };
}
/** Maior sequência (em dias cumpridos seguidos, só para dias fixos; X por semana usa semanas) */
export function bestStreak(h, today = todayKey(), weekStart = 1) {
  const cur = streakOf(h, today, weekStart).n;
  return Math.max(cur, h.best || 0);
}
export function rateOf(h, today = todayKey(), weekStart = 1) {
  if (h.mode === 'times') {
    let hit = 0;
    let tot = 0;
    let ws = startOfWeek(today, weekStart);
    for (let i = 0; i < 4; i += 1) {
      ws = addDays(ws, -7);
      if (h.created && addDays(ws, 6) < h.created) break;
      const c = weekCount(h, ws, weekStart);
      if (c >= (h.times || 1)) hit += 1;
      else if (c >= weekGoal(h, ws, weekStart)) continue; // semana segurada pelas folgas: fora da conta
      tot += 1;
    }
    return tot ? Math.round((hit / tot) * 100) : weekCount(h, today, weekStart) >= (h.times || 1) ? 100 : 0;
  }
  let plan = 0;
  let done = 0;
  for (let i = 0; i < 30; i += 1) {
    const dk = addDays(today, -i);
    if (h.created && dk < h.created) break;
    if (!plannedOn(h, dk)) continue;
    if (i === 0 && !habitDone(h, dk)) continue; // hoje ainda está valendo
    if (skippedOn(h, dk)) continue;
    plan += 1;
    if (habitDone(h, dk)) done += 1;
  }
  return plan ? Math.round((done / plan) * 100) : 0;
}
export const freezesLeft = (h, dk) => FREEZES_PER_MONTH - Object.keys(h.freeze || {}).filter((k) => k.slice(0, 7) === dk.slice(0, 7)).length;

// ---------- ações (gravam na cópia compartilhada e pagam as recompensas) ----------
/** Habilidades ligadas ao hábito (antes era uma só: skillId) */
export const skillIdsOf = (h) => (Array.isArray(h.skillIds) && h.skillIds.length ? h.skillIds : h.skillId ? [h.skillId] : []);
// categorias que recebem o XP (uma por habilidade ligada; sem nenhuma, vai para "Hábitos")
const skillCats = (h) => {
  const all = bridgeActions.getSkills ? bridgeActions.getSkills() : [];
  const cats = skillIdsOf(h)
    .map((id) => all.find((s) => s.id === id))
    .filter(Boolean)
    .map((s) => s.category);
  return cats.length ? cats : ['Hábitos'];
};

/**
 * Muda o valor do hábito no dia: delta +1/−1, set (número/true/false) ou
 * src (marcado sozinho por uma missão, habilidade, tarefa…: soma 1 / marca).
 * Subcategoria cumprida marca também a categoria (e desmarca se só ela tinha marcado).
 * Devolve o que aconteceu (XP, 💎, conquista, todos do dia).
 */
export function changeHabit(pid, id, dk, { delta, set, src } = {}) {
  const result = { xp: 0, gems: 0, milestone: null, allDone: false, paid: [], done: [] };
  setOrganizerRaw(pid, (raw) => {
    const data = normalize(raw);
    const ws = data.prefs.weekStart;
    const habits = [...data.habits];
    const at = (hid) => habits.findIndex((x) => x.id === hid);
    const ti = at(id);
    if (ti < 0) return raw;
    const today = todayKey();
    const before = habits.filter((x) => habitDone(x, today)).map((x) => x.id);

    // marca/desmarca um hábito e paga XP/conquistas na primeira vez do dia
    const setVal = (i, next, { manual, from, addSrc } = {}) => {
      const h = habits[i];
      const wasDone = habitDone(h, dk);
      const log = { ...(h.log || {}) };
      if (!next) delete log[dk];
      else log[dk] = h.goal ? Number(next) || 0 : true;
      const nh = { ...h, log };
      if (manual !== undefined) {
        const mm = { ...(h.manual || {}) };
        if (manual) mm[dk] = true;
        else delete mm[dk];
        nh.manual = mm;
      }
      if (from) nh.autoFrom = { ...(h.autoFrom || {}), [dk]: [...new Set([...((h.autoFrom || {})[dk] || []), from])] };
      if (addSrc) nh.src = { ...(h.src || {}), [dk]: [...new Set([...((h.src || {})[dk] || []), addSrc])].slice(-6) };
      if (habitDone(nh, dk) && (nh.freeze || {})[dk]) {
        const f = { ...nh.freeze };
        delete f[dk];
        nh.freeze = f;
      }
      if (!wasDone && habitDone(nh, dk)) {
        result.done.push(nh.name);
        if (!(h.xp || {})[dk]) {
          nh.xp = { ...(h.xp || {}), [dk]: true };
          result.xp += 1;
          result.paid.push(nh);
        }
        const st = streakOf(nh, today, ws).n;
        nh.best = Math.max(nh.best || 0, st);
        const unitDays = nh.mode !== 'times';
        const reached = MILESTONES.filter((m) => (unitDays ? st >= m.n : st * 7 >= m.n) && !(nh.awards || {})[m.n]);
        if (reached.length) {
          nh.awards = { ...(nh.awards || {}) };
          reached.forEach((m) => {
            nh.awards[m.n] = new Date().toISOString();
            result.gems += m.gems;
          });
          result.milestone = { ...reached[reached.length - 1], habit: nh.name };
        }
      }
      habits[i] = nh;
      return { wasDone, nowDone: habitDone(nh, dk) };
    };

    const h = habits[ti];
    let next;
    if (src) {
      if (habitDone(h, dk) && !h.goal) {
        habits[ti] = { ...h, src: { ...(h.src || {}), [dk]: [...new Set([...((h.src || {})[dk] || []), src])].slice(-6) } };
        return { ...data, habits };
      }
      next = h.goal ? val(h, dk) + 1 : true;
    } else if (set !== undefined) next = set;
    else if (h.goal) next = Math.max(0, Math.min(h.goal * 3, val(h, dk) + (delta || 1)));
    else next = !(h.log || {})[dk];
    const ch = setVal(ti, next, { manual: src ? undefined : Boolean(next), addSrc: src });

    // subcategoria → categoria
    if (h.parentId) {
      const pi = at(h.parentId);
      if (pi >= 0) {
        const p = habits[pi];
        if (!ch.wasDone && ch.nowDone) {
          if (!habitDone(p, dk)) setVal(pi, p.goal ? val(p, dk) + 1 : true, { from: h.id, addSrc: `↳ ${emoText(h.emoji)} ${h.name}`.replace(/\s+/g, ' ').trim() });
          else habits[pi] = { ...p, autoFrom: { ...(p.autoFrom || {}), [dk]: [...new Set([...((p.autoFrom || {})[dk] || []), h.id])] } };
        } else if (ch.wasDone && !ch.nowDone) {
          const from = ((p.autoFrom || {})[dk] || []).filter((x) => x !== h.id);
          const had = ((p.autoFrom || {})[dk] || []).includes(h.id);
          const np = { ...p, autoFrom: { ...(p.autoFrom || {}), [dk]: from } };
          habits[pi] = np;
          if (had && !(p.manual || {})[dk]) {
            if (p.goal) setVal(pi, Math.max(0, val(p, dk) - 1));
            else if (!from.length) setVal(pi, false);
          }
        }
      }
    }

    let bonus = data.habitBonus || {};
    let pairs = data.habitPairs || {}; // 💎 que os pares renderam em cada dia
    let paidMap = data.habitPaid || {}; // { hoje: [ids que já pagaram] }
    if (dk === today) {
      // a cada 2 hábitos feitos hoje (categorias e subcategorias): soma os 💎 dos dois (pago uma vez)
      // (dia que começou na versão antiga: os pares que já pagaram saem da fila)
      const old = paidMap[today] || before.slice(0, (pairs[today] || 0) * 2);
      const r = payPairs(habits, today, old, before);
      if (r.pairs) {
        result.gems += r.gems;
        result.pairs = r.pairs;
        pairs = { ...pairs, [today]: (pairs[today] || 0) + r.gems };
        paidMap = { [today]: r.paid };
      }
      // todos os hábitos de hoje: +5 💎 (uma vez por dia)
      const list = habits.filter((x) => !x.parentId && dueToday(x, today, ws));
      const all = list.length > 0 && list.every((x) => habitDone(x, today));
      if (all && !bonus[today]) {
        bonus = { ...bonus, [today]: true };
        result.gems += ALL_DONE_GEMS;
        result.allDone = true;
      }
    }
    return { ...data, habits, habitBonus: bonus, habitPairs: pairs, habitPaid: paidMap };
  });
  result.paid.forEach((h) => skillCats(h).forEach((cat) => bridgeActions.grantXp && bridgeActions.grantXp(1, `📝 Hábito: ${h.name}`, cat)));
  if (result.gems) {
    const label = result.milestone ? `Sequência de ${result.milestone.name}: ${result.milestone.habit}` : result.allDone ? 'Todos os hábitos do dia' : '2 hábitos feitos no dia';
    bridgeActions.grantDiamonds && bridgeActions.grantDiamonds(result.gems, label);
  }
  if (!src && (result.xp || result.gems)) bridgeActions.playSound && bridgeActions.playSound(result.gems ? 'train' : 'click');
  if (src && result.done.length && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('orbe-habit-auto', { detail: { names: result.done, src, gems: result.gems } }));
  return result;
}

// ---------- marcação automática ----------
export const TRIGGERS = [
  ['skill', '⬆️ Subir nível de uma habilidade'],
  ['task', '✅ Concluir uma tarefa'],
  ['pomodoro', '🍅 Terminar um Pomodoro'],
  ['flashcards', '🎴 Estudar flashcards'],
  ['book', '📖 Atribuir livro (ler ou terminar um livro)'],
  ['routine', '⏱️ Concluir rotina']
];
const has = (l) => Array.isArray(l) && l.length > 0;
/**
 * O que aconteceu serve para este hábito? Sem escolher nada, qualquer um vale.
 *   habilidade: skillIds · tarefa: onlyTasks (tarefas) ou onlyLists (listas inteiras) · flashcards: onlyDecks
 */
export function triggerMatches(h, kind, { skillId, taskId, listId, deckIds = [], bookId, event, routineId } = {}) {
  if (!(h.triggers || []).includes(kind)) return false;
  if (kind === 'skill') return !skillIdsOf(h).length || skillIdsOf(h).includes(skillId);
  if (kind === 'task') return (!has(h.onlyTasks) && !has(h.onlyLists)) || (h.onlyTasks || []).includes(taskId) || (h.onlyLists || []).includes(listId);
  if (kind === 'flashcards') return !has(h.onlyDecks) || deckIds.some((d) => h.onlyDecks.includes(d));
  if (kind === 'routine') return !has(h.onlyRoutines) || h.onlyRoutines.includes(routineId);
  // livro: um específico ou todos (sem escolher) · ao ler (avançar páginas) ou ao terminar o livro
  if (kind === 'book') return (h.bookOn === 'finish' ? 'finish' : 'read') === event && (!has(h.onlyBooks) || h.onlyBooks.includes(bookId));
  return true;
}
/** Algo aconteceu no app (kind: skill/task/pomodoro/flashcards): marca os hábitos ligados. */
export function triggerHabits(pid, kind, info = {}) {
  const { label, day } = info; // day: o dia da rotina (a que passa da meia-noite)
  const data = normalize(getOrganizerRaw(pid));
  const today = day || todayKey();
  data.habits
    .filter((h) => triggerMatches(h, kind, info))
    .forEach((h) => {
      if (habitDone(h, today) && !h.goal) return;
      changeHabit(pid, h.id, today, { src: label || kind });
    });
}
export const missionKey = (m) => `${m.skillId}___${String(m.text || '').trim()}`;
export const habitOfMission = (data, m) => (data.missionHabits || {})[missionKey(m)] || null;
/** Missão concluída: marca o hábito ligado a ela (se tiver). */
export function habitFromMission(pid, m) {
  const data = normalize(getOrganizerRaw(pid));
  const id = habitOfMission(data, m);
  if (id && data.habits.some((h) => h.id === id)) changeHabit(pid, id, todayKey(), { src: `🎯 ${m.title || m.text}` });
}
export function linkMission(pid, m, habitId) {
  setOrganizerRaw(pid, (raw) => {
    const data = normalize(raw);
    const map = { ...(data.missionHabits || {}) };
    if (habitId) map[missionKey(m)] = habitId;
    else delete map[missionKey(m)];
    return { ...data, missionHabits: map };
  });
}
/** Hábitos em ordem de exibição: categoria e, logo abaixo, as subcategorias dela */
export function groupedHabits(habits) {
  const top = habits.filter((h) => !h.parentId || !habits.some((p) => p.id === h.parentId));
  return top.flatMap((t) => [{ h: t, depth: 0 }, ...habits.filter((c) => c.parentId === t.id).map((c) => ({ h: c, depth: 1 }))]);
}

/** 📁 Só os hábitos da pasta (com os sub-hábitos deles). Sem pasta, ou pasta apagada: todos. */
export const folderOf = (folders, id) => (id && (folders || []).find((f) => f.id === id)) || null;
export function inFolder(habits, folder) {
  if (!folder) return habits;
  const top = new Set(habits.filter((h) => (h.folders || []).includes(folder.id)).map((h) => h.id));
  return habits.filter((h) => top.has(h.parentId && habits.some((p) => p.id === h.parentId) ? h.parentId : h.id));
}
/** Grava a pasta (nova ou já existente) e quais hábitos principais ficam nela */
export function saveFolder(data, { id, name, emoji, picks }) {
  const folders = data.habitFolders || [];
  const item = { id, name: name.trim().slice(0, 30), emoji: emoji || '' };
  return {
    ...data,
    habitFolders: folders.some((f) => f.id === id) ? folders.map((f) => (f.id === id ? { ...f, ...item } : f)) : [...folders, item],
    habits: data.habits.map((h) => {
      const has = (h.folders || []).includes(id);
      const want = !h.parentId && picks.includes(h.id);
      if (has === want) return h;
      return { ...h, folders: want ? [...(h.folders || []), id] : h.folders.filter((x) => x !== id) };
    })
  };
}
/** Apaga só a pasta: os hábitos continuam */
export const dropFolder = (data, id) => ({
  ...data,
  habitFolders: (data.habitFolders || []).filter((f) => f.id !== id),
  habits: data.habits.map((h) => ((h.folders || []).includes(id) ? { ...h, folders: h.folders.filter((x) => x !== id) } : h))
});

/** ❄️ Congela (ou descongela) um dia que não deu: não quebra a sequência. 2 por mês. */
export function toggleFreeze(pid, id, dk) {
  let ok = true;
  setOrganizerRaw(pid, (raw) => {
    const data = normalize(raw);
    return {
      ...data,
      habits: data.habits.map((h) => {
        if (h.id !== id) return h;
        const f = { ...(h.freeze || {}) };
        if (f[dk]) delete f[dk];
        else if (freezesLeft(h, dk) > 0 && !habitDone(h, dk)) f[dk] = true;
        else ok = false;
        return { ...h, freeze: f };
      })
    };
  });
  return ok;
}

/** Põe (ou tira) folga num dia, em todos os hábitos. Devolve true se o dia ficou de folga. */
export function toggleDayOff(pid, dk) {
  let on = false;
  setOrganizerRaw(pid, (raw) => {
    const data = normalize(raw);
    on = !data.habits.some((h) => isDayOff(h, dk));
    return {
      ...data,
      habits: data.habits.map((h) => {
        const off = { ...(h.off || {}) };
        const freeze = { ...(h.freeze || {}) };
        if (on) {
          off[dk] = true;
          delete freeze[dk]; // a folga já protege: devolve o ❄️ do mês
        } else delete off[dk];
        return { ...h, off, freeze };
      })
    };
  });
  return on;
}

/** Marca (ou tira, com null) os dias em todos os hábitos: true folga · 'fe' férias · motivo da justificativa */
export function setAway(pid, dks, value) {
  setOrganizerRaw(pid, (raw) => {
    const data = normalize(raw);
    return {
      ...data,
      habits: data.habits.map((h) => {
        const off = { ...(h.off || {}) };
        const freeze = { ...(h.freeze || {}) };
        dks.forEach((dk) => {
          if (value) {
            off[dk] = value;
            delete freeze[dk]; // o dia já está protegido: devolve o ❄️ do mês
          } else delete off[dk];
        });
        return { ...h, off, freeze };
      })
    };
  });
}
/** Dias marcados de um tipo ('f' | 'fe' | 'j'), em ordem: [[dia, valor]] */
export function awayDays(habits, kind) {
  const m = new Map();
  habits.forEach((h) => Object.keys(h.off || {}).forEach((dk) => offKind(h, dk) === kind && m.set(dk, h.off[dk])));
  return [...m].sort((a, b) => a[0].localeCompare(b[0]));
}
/** Dias recentes com hábito de dia fixo sem fazer (e sem proteção): [{ dk, n }], do mais novo */
export function habitsMissedDays(habits, today = todayKey(), back = 21) {
  const out = [];
  for (let i = 0; i <= back; i += 1) {
    const dk = addDays(today, -i);
    const n = habits.filter((h) => !h.parentId && h.mode !== 'times' && (!h.created || dk >= h.created) && plannedOn(h, dk) && !habitDone(h, dk) && !isHeld(h, dk)).length;
    if (n) out.push({ dk, n });
  }
  return out;
}

export const describeFreq = (h) => {
  const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  if (h.mode === 'times') return tx('{v1}× por semana', { v1: h.times || 1 });
  const d = h.days || [];
  if (d.length === 7) return tx('Todo dia');
  if (d.length === 5 && [1, 2, 3, 4, 5].every((x) => d.includes(x))) return tx('Dias úteis');
  return d.map((x) => tx(WD[x])).join(', ');
};

/** Cria um hábito a partir da missão (solto ou dentro de uma categoria) e já liga os dois */
export function habitFromNewMission(pid, m, parentId = null) {
  const id = `h${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  setOrganizerRaw(pid, (raw) => {
    const data = normalize(raw);
    const parent = parentId ? data.habits.find((h) => h.id === parentId) : null;
    const name = String(m.title || m.text || 'Hábito').trim().slice(0, 60);
    const item = { id, name, emoji: parent ? parent.emoji : '🎯', color: parent ? parent.color : '#12b886', mode: 'days', days: [0, 1, 2, 3, 4, 5, 6], parentId: parent ? parent.id : null, triggers: [], created: todayKey(), log: {} };
    const list = [...data.habits];
    if (parent) {
      let at = list.findIndex((h) => h.id === parent.id);
      while (at + 1 < list.length && list[at + 1].parentId === parent.id) at += 1;
      list.splice(at + 1, 0, item);
    } else list.push(item);
    return { ...data, habits: list, missionHabits: { ...(data.missionHabits || {}), [missionKey(m)]: id } };
  });
  return id;
}

/* ---------- 📚 Biblioteca: livro ligado a um hábito ---------- */
export const habitList = (pid) => normalize(getOrganizerRaw(pid)).habits.map((x) => ({ id: x.id, name: x.name, emoji: x.emoji, parentId: x.parentId || null }));
/** Cria um hábito novo (todo dia, sem marcação automática) e devolve o id */
export function createHabit(pid, { name, emoji = '📖', color = '#7c5cff' }) {
  const id = `h${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  setOrganizerRaw(pid, (raw) => {
    const data = normalize(raw);
    const item = { id, name: String(name || 'Hábito').trim().slice(0, 60), emoji, color, mode: 'days', days: [0, 1, 2, 3, 4, 5, 6], parentId: null, triggers: [], created: todayKey(), log: {} };
    return { ...data, habits: [...data.habits, item] };
  });
  return id;
}
/** Marca o hábito hoje (se ainda não estiver feito). true = marcou */
export function markHabit(pid, id, label, today = todayKey()) {
  const h = normalize(getOrganizerRaw(pid)).habits.find((x) => x.id === id);
  if (!h || (habitDone(h, today) && !h.goal)) return false;
  changeHabit(pid, id, today, { src: label });
  return true;
}
