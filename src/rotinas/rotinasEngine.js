// =========================================================
// ⏱️ MOTOR DAS ROTINAS + 🧠 CHEFE CÉREBRO
// A cada poucos segundos:
//  • começa sozinha a rotina que chegou no horário (se ela deixar)
//  • termina a rotina no horário do fim
//  • o Chefe Cérebro fala quando tem algo útil (chefeMente.js): cobra a que não
//    começou, avisa o horário de uma atividade, sugere o que priorizar e, a
//    cada X horas, pergunta o que ficou pronto (Sim → você marca quais).
//    Tudo vai para as estatísticas dele.
// =========================================================
import { useEffect, useSyncExternalStore } from 'react';
import { markHabit } from '../modes/organizador/habits.js';
import { closeOldDay, closeSeg, delayLoggedToday, localDay, waitingCheckIn, dayOn, itemsOn, answeredToday, getRotinas, nowMinOf, routineDay, windowOn, logAnswer, logRun, onRoutineFinished, routineFinished, runOf, setRun, startNow, statusOf } from './rotinasStore.js';
import { triggerHabits } from '../modes/organizador/habits.js';
import { itemInfo, readSources } from './rotinasItems.js';
import { clockIn } from './timeText.js';
import { emoText } from '../shared/Emo.jsx';
import { absentDays, addDays, isExcused } from './faltas.js';
import { factsOf } from './chefeFatos.js';
import { absentText, askText, endAskText, hintFor, idleText, missedText, nagText, pausedText, startText, statusText } from './chefeMente.js';
import { tx } from '../i18n/index.jsx';
import { bridgeActions } from '../shared/appBridge.js';

// ---------- fila de falas do Chefe ----------
// { id, day, kind: 'say' | 'ask' | 'nag', text, rid, tag?, acts?: ['finish'], just?: [dias] }
let queue = [];
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
export const useChefeQueue = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => queue
  );
let seq = 0;
export const chefeSay = (msg) => {
  // a mesma pergunta não entra duas vezes na fila
  if (msg.kind === 'ask' && queue.some((q) => q.kind === 'ask' && q.rid === msg.rid)) return;
  if (msg.kind === 'nag' && queue.some((q) => q.kind === 'nag' && q.rid === msg.rid)) return;
  // a fala nova sobre o mesmo assunto troca a velha (nada de recado vencido acumulado)
  if (msg.tag) queue = queue.filter((q) => !(q.rid === msg.rid && q.tag === msg.tag));
  const own = msg.rid && getRotinas().data.routines.find((x) => x.id === msg.rid);
  queue = [...queue, { id: ++seq, day: own ? routineDay(own) : localDay(), ...msg }];
  emit();
};
export const chefeDismiss = (id) => {
  queue = queue.filter((q) => q.id !== id);
  emit();
};
export const chefeClearRoutine = (rid) => {
  queue = queue.filter((q) => q.rid !== rid);
  emit();
};

// ---------- memória do Chefe (por aparelho, fora do Ctrl+Z) ----------
const RT_KEY = 'orbe-chefe-rt';
const readRt = () => {
  try {
    return JSON.parse(localStorage.getItem(RT_KEY) || '{}') || {};
  } catch {
    return {};
  }
};
const writeRt = (v) => {
  try {
    localStorage.setItem(RT_KEY, JSON.stringify(v));
  } catch {
    /* só não lembra */
  }
};
const rtOf = (rid) => readRt()[rid] || {};
const setRt = (rid, patch) => {
  const all = readRt();
  all[rid] = { ...(all[rid] || {}), ...patch };
  writeRt(all);
};

const QUIET_MS = 10 * 60000; // depois de falar de uma rotina, espera antes de dar outra dica
const NAG_MAX = 3; // cobranças por dia
const NAG_AFTER_MS = 5 * 60000; // no horário e ainda não começou
const PAUSE_NAG_MS = 20 * 60000; // pausada há muito tempo
const SNOOZE_MS = 30 * 60000;

const notify = (title, body) => {
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification(title, { body, silent: true });
  } catch {
    /* sem notificação do sistema */
  }
};

/** Itens que o Chefe pergunta agora (os que você ainda não confirmou hoje) */
export function pendingItems(r, pid, { all = false } = {}) {
  const src = readSources(pid);
  const day = routineDay(r);
  const nowMin = nowMinOf(r);
  const out = [];
  itemsOn(r).forEach((item) => {
    const info = itemInfo(item, src, day);
    if (info.missing) return;
    const answers = answeredToday(r.id, item.id);
    if (answers.some((a) => a.ans === 'sim')) return;
    // o programa já sabe que foi feito (hábito marcado, tarefa concluída): anota sozinho
    if (info.done === true) {
      logAnswer({ rid: r.id, rname: r.name, itemId: item.id, label: info.label, type: item.type, ans: 'sim', auto: true });
      return;
    }
    // atividade com horário que ainda não chegou: pergunta depois
    const t = clockIn(r, item.time);
    if (!all && t !== null && t > nowMin) return;
    out.push({ item, label: info.label, icon: info.icon });
  });
  return out;
}

/** Você marcou as atividades concluídas: anota cada uma (o hábito ligado também é marcado) */
export function answerChefe(msg, done, pid) {
  const r = getRotinas().data.routines.find((x) => x.id === msg.rid);
  done.forEach(({ item, label }) => {
    logAnswer({ rid: msg.rid, rname: r ? r.name : '', itemId: item.id, label, type: item.type, ans: 'sim' });
    if (item.type === 'habit' && item.ref) markHabit(pid, item.ref, r ? `Rotina: ${r.name}` : 'Rotina', r ? routineDay(r) : undefined);
  });
  chefeDismiss(msg.id);
}

/**
 * Uma pergunta só, sem apontar nenhuma atividade: "Você concluiu alguma atividade?".
 * Quem responde Sim escolhe quais, na ordem que quiser. true = tem algo para perguntar.
 */
const askAbout = (r, pid, { end = false, ...opts } = {}) => {
  if (!pendingItems(r, pid, opts).length) return false;
  const f = factsOf(r, pid);
  const text = end ? endAskText(f) : askText(f);
  if (!text) return false;
  chefeSay({ kind: 'ask', rid: r.id, text, rname: r.name, emoji: r.emoji });
  return true;
};

/** 🧠 Chamar o Chefe na hora: ele aparece com a leitura do momento */
export function summonChefe(pid) {
  const { data } = getRotinas();
  const now = Date.now();
  const list = data.routines.filter((r) => !r.disabled).map((r) => ({ r, st: statusOf(r, now) }));
  let spoke = false;
  list.forEach(({ r, st }) => {
    const f = factsOf(r, pid, now);
    if (st.status === 'running' && waitingCheckIn(runOf(r.id))) chefeSay({ kind: 'nag', rid: r.id, text: f.lateMin >= 1 ? nagText(f, 1) : startText(f), start: true, emoji: r.emoji });
    else if (st.status === 'running') {
      if (!askAbout(r, pid, { all: true })) chefeSay({ kind: 'say', tag: 'status', rid: r.id, text: statusText(f, 'running'), acts: f.total && !f.pending.length ? ['finish'] : [], emoji: r.emoji });
      setRt(r.id, { lastAsk: now, lastTalk: now });
    } else if (st.status === 'ready') chefeSay({ kind: 'nag', rid: r.id, text: nagText(f, 1), start: true, emoji: r.emoji });
    else if (st.status === 'paused') chefeSay({ kind: 'nag', rid: r.id, text: pausedText(f), resume: true, emoji: r.emoji });
    else return;
    spoke = true;
  });
  if (spoke) return;
  // nada agora: a próxima de hoje; sem ela, o que mais pesa
  const next = list.filter((x) => x.st.status === 'waiting').sort((a, b) => a.st.start - b.st.start)[0];
  if (next) chefeSay({ kind: 'say', tag: 'status', rid: next.r.id, text: statusText(factsOf(next.r, pid, now), 'waiting'), emoji: next.r.emoji });
  else if (list.length) chefeSay({ kind: 'say', tag: 'status', rid: null, text: idleText(list.map((x) => factsOf(x.r, pid, now))) });
  else chefeSay({ kind: 'say', tag: 'status', rid: null, text: tx('Você ainda não tem rotinas. Crie uma no Início, com horário e atividades, e eu acompanho.') });
}

/** não fez a rotina no dia: tira os diamantes escolhidos (uma vez por dia) e o Chefe conta o que custou */
function routineMissed(r, st, pid, supervise) {
  const n = Math.round(Number(r.gemsMiss) || 0);
  const day = localDay(st.start); // o dia em que ela começou
  if (isExcused(r, day)) return; // folga, férias ou justificado
  let gems = 0;
  if (n > 0 && rtOf(r.id).penaltyOn !== day && bridgeActions.takeDiamonds) {
    setRt(r.id, { penaltyOn: day });
    const lost = bridgeActions.takeDiamonds(n, `Rotina não feita: ${r.name}`);
    gems = typeof lost === 'number' ? lost : n;
    if (gems > 0) logAnswer({ type: 'gemsLost', rid: r.id, rname: r.name, label: r.name, gems, date: day }); // para devolver se o dia for justificado
  }
  const owes = r.countDelay !== false ? Math.round((st.end - st.start) / 60000) : 0;
  if (!gems && (!supervise || !owes)) return;
  chefeClearRoutine(r.id); // as cobranças para começar não valem mais
  chefeSay({ kind: 'say', tag: 'missed', mood: 'calm', rid: r.id, text: missedText(factsOf(r, pid), { owes, gems }), just: [day], emoji: r.emoji });
}

/**
 * Dias que passaram com o programa fechado: a rotina que não foi nem começada vira falta.
 * Só conta daqui para a frente (faltaTo = até que dia já foi conferido neste aparelho).
 */
function countAbsences(r, supervise, pid) {
  const yesterday = addDays(routineDay(r), -1);
  const { faltaTo } = rtOf(r.id);
  if (faltaTo && faltaTo >= yesterday) return;
  setRt(r.id, { faltaTo: yesterday });
  if (!faltaTo || r.disabled || r.countDelay === false) return;
  const noon = (dk) => new Date(`${dk}T12:00:00`).getTime();
  const created = r.createdOn && r.createdOn > faltaTo ? addDays(r.createdOn, 1) : addDays(faltaTo, 1);
  const days = absentDays(r, getRotinas().log, created, yesterday, (dk) => dayOn(r, dk), (dk) => {
    const w = windowOn(r, dk);
    return w ? (w.end - w.start) / 60000 : 0;
  });
  days.forEach((d) => logAnswer({ type: 'delay', rid: r.id, rname: r.name, label: r.name, delayMin: d.min, missed: true, closed: true, date: d.date, at: noon(d.date) }));
  const total = days.reduce((n, d) => n + d.min, 0);
  if (days.length && supervise) chefeSay({ kind: 'say', tag: 'absent', mood: 'calm', rid: r.id, text: absentText(factsOf(r, pid), days.map((d) => d.date), total), just: days.map((d) => d.date), emoji: r.emoji });
}

/** Liga o motor (uma vez, na janela principal) */
export function useRotinasEngine(pid, playSound) {
  useEffect(() => {
    if (!pid) return undefined;
    const tick = () => {
      closeOldDay();
      const { data } = getRotinas();
      const now = Date.now();
      const chefeOn = data.prefs.chefe !== false;
      const every = Math.max(0.5, Number(data.prefs.askEveryH) || 2) * 3600000;
      data.routines.forEach((r) => {
        const run = runOf(r.id);
        const st = statusOf(r, now, run);
        const rt = rtOf(r.id);
        const today = routineDay(r, now);
        const supervise = chefeOn && r.chefe !== false;
        countAbsences(r, supervise, pid);
        // começou sozinha no horário
        if (st.autoPending) {
          startNow(r, { auto: true });
          setRt(r.id, { lastAsk: now, lastTalk: now, snoozeUntil: now + SNOOZE_MS });
          if (r.notify !== false) {
            notify(`${emoText(r.emoji) ? `${emoText(r.emoji)} ` : ''}${r.name}`, tx('A rotina começou agora. O timer já está rodando.'));
            if (playSound) playSound('train');
          }
          if (supervise) chefeSay({ kind: 'nag', rid: r.id, text: startText(factsOf(r, pid, now)), start: true, emoji: r.emoji });
          return;
        }
        // chegou no fim
        if (run && waitingCheckIn(run) && now >= st.end) {
          setRun(r.id, { status: 'stopped', endedAt: st.end, pausedAt: null, segFrom: null, notDone: true });
          if (r.countDelay !== false && !delayLoggedToday(r.id)) logAnswer({ type: 'delay', rid: r.id, rname: r.name, label: r.name, delayMin: Math.round((st.end - st.start) / 60000), missed: true });
          routineMissed(r, st, pid, supervise);
          return;
        }
        if (run && (run.status === 'running' || run.status === 'paused') && now >= st.end) {
          const extra = run.status === 'paused' && run.pausedAt ? st.end - run.pausedAt : 0;
          if (run.status === 'running') closeSeg(r, run, st.end);
          setRun(r.id, { status: 'done', endedAt: st.end, pausedAt: null, segFrom: null, pausedMs: (run.pausedMs || 0) + Math.max(0, extra) });
          logRun(r, { ...run, endedAt: st.end, pausedMs: (run.pausedMs || 0) + Math.max(0, extra) });
          routineFinished(r);
          if (r.notify !== false) {
            notify(`${emoText(r.emoji) ? `${emoText(r.emoji)} ` : ''}${r.name}`, 'A rotina terminou.');
            if (playSound) playSound('success');
          }
          // a conferida e o resumo do dia vêm do "rotina concluída" (abaixo)
          return;
        }
        // passou o horário inteiro sem começar (e ela não começa sozinha): conta como falta
        if (st.status === 'missed' && rt.missedOn !== st.start) {
          setRt(r.id, { missedOn: st.start });
          if (r.countDelay !== false) logAnswer({ type: 'delay', rid: r.id, rname: r.name, label: r.name, delayMin: Math.round((st.end - st.start) / 60000), missed: true });
          routineMissed(r, st, pid, supervise);
          return;
        }
        if (!supervise) return;
        // no horário e sem começar: até 3 cobranças por dia, cada uma com outra informação
        if (st.status === 'ready' || (st.status === 'running' && waitingCheckIn(run))) {
          if ((rt.snoozeUntil || 0) > now || now - st.start < NAG_AFTER_MS) return;
          const n = rt.nagOn === today ? (rt.nagN || 0) + 1 : 1;
          if (n > NAG_MAX) return;
          setRt(r.id, { snoozeUntil: now + SNOOZE_MS * n, nagOn: today, nagN: n });
          chefeSay({ kind: 'nag', rid: r.id, text: nagText(factsOf(r, pid, now), n), start: true, skip: n > 1 && st.status === 'ready', emoji: r.emoji });
          return;
        }
        if (st.status === 'running') {
          const startedAt = (run && run.startedAt) || now;
          // a cada X horas: pergunta das atividades
          if (now - Math.max(rt.lastAsk || 0, startedAt) >= every) {
            setRt(r.id, { lastAsk: now, lastTalk: now });
            askAbout(r, pid);
            return;
          }
          // uma dica, só quando tem o que dizer (cada uma, uma vez por dia)
          if (now - Math.max(rt.lastHint || 0, startedAt) < 60000) return;
          setRt(r.id, { lastHint: now }); // confere uma vez por minuto
          const used = rt.hintOn === today ? rt.hints || [] : [];
          const hint = hintFor(factsOf(r, pid, now), used);
          if (!hint || (!hint.key.startsWith('item:') && now - Math.max(rt.lastTalk || 0, startedAt) < QUIET_MS)) return;
          setRt(r.id, { lastTalk: now, hintOn: today, hints: [...used, hint.key] });
          chefeSay({ kind: 'say', tag: 'hint', rid: r.id, text: hint.text, acts: hint.acts, emoji: r.emoji });
          return;
        }
        if (st.status === 'paused' && run && run.pausedAt && now - run.pausedAt >= PAUSE_NAG_MS && (rt.snoozeUntil || 0) <= now) {
          setRt(r.id, { snoozeUntil: now + SNOOZE_MS });
          chefeSay({ kind: 'nag', rid: r.id, text: pausedText(factsOf(r, pid, now)), resume: true, emoji: r.emoji });
        }
      });
    };
    // ✔ rotina concluída: hábitos com o gatilho "Concluir rotina"
    const offFinish = onRoutineFinished((r) => {
      triggerHabits(pid, 'routine', { routineId: r.id, label: `Rotina: ${r.name}`, day: routineDay(r) });
      // 💎 concluiu: os diamantes escolhidos (uma vez por dia)
      const today = routineDay(r);
      const gems = Math.round(Number(r.gemsDone) || 0);
      if (gems > 0 && rtOf(r.id).gemsOn !== today && bridgeActions.grantDiamonds) {
        setRt(r.id, { gemsOn: today });
        bridgeActions.grantDiamonds(gems, `Rotina: ${r.name}`);
      }
      const { data } = getRotinas();
      if (data.prefs.chefe === false || r.chefe === false) return;
      // primeiro o que faltou conferir; por último a despedida (a conta é feita quando ela aparece)
      chefeClearRoutine(r.id);
      askAbout(r, pid, { all: true, end: true });
      chefeSay({ kind: 'say', tag: 'closing', rid: r.id, closing: true, text: '', emoji: r.emoji });
    });
    const first = setTimeout(tick, 1500);
    const t = setInterval(tick, 5000);
    return () => {
      offFinish();
      clearTimeout(first);
      clearInterval(t);
    };
  }, [pid, playSound]);
}
