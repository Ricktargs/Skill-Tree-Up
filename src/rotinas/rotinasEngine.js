// =========================================================
// ⏱️ MOTOR DAS ROTINAS + 🧠 CHEFE CÉREBRO
// A cada poucos segundos:
//  • começa sozinha a rotina que chegou no horário (se ela deixar)
//  • termina a rotina no horário do fim
//  • o Chefe Cérebro aparece de vez em quando: confere se o timer está
//    rodando, cobra quando está parado e, a cada X horas, pergunta se as
//    atividades da rotina foram feitas (Sim / Não). Tudo vai para as
//    estatísticas dele.
// =========================================================
import { useEffect, useSyncExternalStore } from 'react';
import { markHabit } from '../modes/organizador/habits.js';
import { closeSeg, delayLoggedToday, localDay, waitingCheckIn, itemsOn, answeredToday, fmtHours, getRotinas, hmToMin, logAnswer, logRun, onRoutineFinished, routineFinished, runOf, setRun, startNow, statusOf, workedMs } from './rotinasStore.js';
import { triggerHabits } from '../modes/organizador/habits.js';
import { itemInfo, readSources } from './rotinasItems.js';
import { emoText } from '../shared/Emo.jsx';
import { bridgeActions } from '../shared/appBridge.js';

// ---------- fila de falas do Chefe ----------
// { id, kind: 'say' | 'ask' | 'nag', text, rid, item?, ttl? }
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
  if (msg.kind === 'ask' && queue.some((q) => q.kind === 'ask' && q.rid === msg.rid && q.item && msg.item && q.item.id === msg.item.id)) return;
  if (msg.kind === 'nag' && queue.some((q) => q.kind === 'nag' && q.rid === msg.rid)) return;
  queue = [...queue, { id: ++seq, ...msg }];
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

const PEEK_MS = 50 * 60000; // espiadinha enquanto roda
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

const PEEKS = [
  'Tô de olho! Faltam {left} de {name}.',
  'Só passando… {name} segue firme. Faltam {left}.',
  'Bom ritmo! Mais {left} de {name}.',
  'Supervisão do Chefe: o timer de {name} está rodando.'
];

/** Itens que o Chefe pergunta agora (os que você ainda não confirmou hoje) */
export function pendingItems(r, pid, { all = false } = {}) {
  const src = readSources(pid);
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const out = [];
  itemsOn(r).forEach((item) => {
    const info = itemInfo(item, src);
    if (info.missing) return;
    const answers = answeredToday(r.id, item.id);
    if (answers.some((a) => a.ans === 'sim')) return;
    // o programa já sabe que foi feito (hábito marcado, tarefa concluída): anota sozinho
    if (info.done === true) {
      logAnswer({ rid: r.id, rname: r.name, itemId: item.id, label: info.label, type: item.type, ans: 'sim', auto: true });
      return;
    }
    // atividade com horário que ainda não chegou: pergunta depois
    const t = hmToMin(item.time);
    if (!all && t !== null && t > nowMin) return;
    out.push({ item, label: info.label, icon: info.icon });
  });
  return out;
}

export function answerChefe(msg, yes, pid) {
  const r = getRotinas().data.routines.find((x) => x.id === msg.rid);
  if (msg.item) {
    logAnswer({ rid: msg.rid, rname: r ? r.name : '', itemId: msg.item.id, label: msg.label, type: msg.item.type, ans: yes ? 'sim' : 'nao' });
    // hábito ligado: "Sim" já marca o hábito de hoje
    if (yes && msg.item.type === 'habit' && msg.item.ref) markHabit(pid, msg.item.ref, r ? `Rotina: ${r.name}` : 'Rotina');
  }
  chefeDismiss(msg.id);
}

/**
 * Pergunta de UMA atividade por vez (nada de cobrança em sequência): a primeira
 * da lista que ainda não foi perguntada; na próxima vez, a seguinte. Quem já foi
 * perguntado volta para o fim da fila. true = perguntou algo.
 */
const askAbout = (r, pid, opts) => {
  const list = pendingItems(r, pid, opts);
  if (!list.length) return false;
  if (queue.some((q) => q.kind === 'ask' && q.rid === r.id)) return true; // já tem uma esperando resposta
  const asked = rtOf(r.id).asked || {};
  const p = list.slice().sort((a, b) => (asked[a.item.id] || 0) - (asked[b.item.id] || 0))[0];
  setRt(r.id, { asked: { ...asked, [p.item.id]: Date.now() } });
  chefeSay({ kind: 'ask', rid: r.id, item: p.item, label: p.label, icon: p.icon, text: `Você fez “${p.label}”?`, rname: r.name, emoji: r.emoji });
  return true;
};

/** 🧠 Chamar o Chefe na hora: ele aparece com o que fizer sentido agora */
export function summonChefe(pid) {
  const { data } = getRotinas();
  const now = Date.now();
  const list = data.routines.filter((r) => !r.disabled).map((r) => ({ r, st: statusOf(r, now) }));
  let spoke = false;
  // rodando: pergunta das atividades que faltam (ou diz que está tudo em dia)
  list
    .filter((x) => x.st.status === 'running')
    .forEach(({ r, st }) => {
      if (!askAbout(r, pid, { all: true })) chefeSay({ kind: 'say', rid: r.id, text: `Tudo em dia em ${r.name}! Faltam ${fmtHours(st.end - now)} para acabar.`, emoji: r.emoji });
      setRt(r.id, { lastAsk: now, lastPeek: now });
      spoke = true;
    });
  // parada no horário ou pausada: cobra
  list
    .filter((x) => x.st.status === 'ready' || x.st.status === 'paused')
    .forEach(({ r, st }) => {
      const resume = st.status === 'paused';
      chefeSay({ kind: 'nag', rid: r.id, text: resume ? `${r.name} está pausada. Voltamos?` : `${r.name} já devia estar rodando (começou às ${r.start}). Vamos?`, resume, start: !resume, emoji: r.emoji });
      spoke = true;
    });
  if (spoke) return;
  // nada agora: a próxima de hoje (ou um recado)
  const next = list.filter((x) => x.st.status === 'waiting').sort((a, b) => a.st.start - b.st.start)[0];
  if (next) chefeSay({ kind: 'say', rid: next.r.id, text: `Nada rodando agora. A próxima é ${next.r.name}, às ${next.r.start} (daqui a ${fmtHours(next.st.start - now)}).`, emoji: next.r.emoji });
  else if (list.length) chefeSay({ kind: 'say', rid: null, text: 'Nenhuma rotina para agora. Aproveite para descansar ou adiantar algo!' });
  else chefeSay({ kind: 'say', rid: null, text: 'Você ainda não tem rotinas. Crie uma no Início e eu cuido da supervisão.' });
}

/** 💎 não fez a rotina no dia: tira os diamantes escolhidos (uma vez por dia; pular/folga não conta) */
function routineMissed(r, st) {
  const n = Math.round(Number(r.gemsMiss) || 0);
  const day = localDay(st.start);
  if (n <= 0 || rtOf(r.id).penaltyOn === day || !bridgeActions.takeDiamonds) return;
  setRt(r.id, { penaltyOn: day });
  const lost = bridgeActions.takeDiamonds(n, `Rotina não feita: ${r.name}`);
  const got = typeof lost === 'number' ? lost : n;
  chefeSay({
    kind: 'say',
    rid: r.id,
    text: got > 0 ? `${r.name} passou sem ser feita hoje. Perdeu ${got} diamante(s) — amanhã a gente recupera!` : `${r.name} passou sem ser feita hoje (não tinha diamantes para perder). Amanhã a gente recupera!`,
    emoji: r.emoji
  });
}

/** Liga o motor (uma vez, na janela principal) */
export function useRotinasEngine(pid, playSound) {
  useEffect(() => {
    if (!pid) return undefined;
    const tick = () => {
      const { data } = getRotinas();
      const now = Date.now();
      const chefeOn = data.prefs.chefe !== false;
      const every = Math.max(0.5, Number(data.prefs.askEveryH) || 2) * 3600000;
      data.routines.forEach((r) => {
        const run = runOf(r.id);
        const st = statusOf(r, now, run);
        const rt = rtOf(r.id);
        const supervise = chefeOn && r.chefe !== false;
        // começou sozinha no horário
        if (st.autoPending) {
          startNow(r, { auto: true });
          setRt(r.id, { lastAsk: now, lastPeek: now, snoozeUntil: 0 });
          if (r.notify !== false) {
            notify(`${emoText(r.emoji) ? `${emoText(r.emoji)} ` : ''}${r.name}`, 'A rotina começou agora. O timer já está rodando.');
            if (playSound) playSound('train');
          }
          if (supervise) chefeSay({ kind: 'say', rid: r.id, text: `Hora de ${r.name}! O timer já ligou. Clique em Começar quando começar de verdade (o atraso conta até lá).`, ttl: 9000, emoji: r.emoji });
          return;
        }
        // chegou no fim
        if (run && waitingCheckIn(run) && now >= st.end) {
          setRun(r.id, { status: 'stopped', endedAt: st.end, pausedAt: null, segFrom: null, notDone: true });
          if (r.countDelay !== false && !delayLoggedToday(r.id)) logAnswer({ type: 'delay', rid: r.id, rname: r.name, label: r.name, delayMin: Math.round((st.end - st.start) / 60000), missed: true });
          routineMissed(r, st);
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
          if (supervise) {
            const worked = workedMs({ ...run, status: 'running', pausedAt: null }, st.end, st.end);
            chefeSay({ kind: 'say', rid: r.id, text: `Fim de ${r.name}! Você rodou ${fmtHours(worked)}. Bora conferir o que foi feito.`, ttl: 9000, emoji: r.emoji });
            // as perguntas e a despedida vêm do "rotina concluída" (abaixo)
          }
          return;
        }
        // passou o horário inteiro sem começar (e ela não começa sozinha): conta como falta
        if (st.status === 'missed' && rt.missedOn !== st.start) {
          setRt(r.id, { missedOn: st.start });
          if (r.countDelay !== false) logAnswer({ type: 'delay', rid: r.id, rname: r.name, label: r.name, delayMin: Math.round((st.end - st.start) / 60000), missed: true });
          routineMissed(r, st);
          return;
        }
        if (!supervise) return;
        // ligou sozinha e você ainda não clicou em Começar: cobra (com soneca), sem perguntar das atividades
        if (st.status === 'running' && waitingCheckIn(run)) {
          if ((rt.snoozeUntil || 0) > now || now - st.start < NAG_AFTER_MS) return;
          setRt(r.id, { snoozeUntil: now + SNOOZE_MS });
          chefeSay({ kind: 'nag', rid: r.id, text: `${r.name} ligou às ${r.start}. Já começou? Clique em Começar quando começar de verdade.`, start: true, emoji: r.emoji });
          return;
        }
        if (st.status === 'running') {
          const startedAt = (run && run.startedAt) || now;
          // a cada X horas: pergunta das atividades
          if (now - (rt.lastAsk || startedAt) >= every) {
            setRt(r.id, { lastAsk: now, lastPeek: now });
            askAbout(r, pid);
            return;
          }
          // de vez em quando: só confere se está rodando
          if (now - (rt.lastPeek || startedAt) >= PEEK_MS) {
            setRt(r.id, { lastPeek: now });
            const text = PEEKS[Math.floor(Math.random() * PEEKS.length)].replace('{name}', r.name).replace('{left}', fmtHours(st.end - now));
            chefeSay({ kind: 'say', rid: r.id, text, ttl: 7000, emoji: r.emoji });
          }
          return;
        }
        // no horário e parada: cobra (com soneca)
        if ((rt.snoozeUntil || 0) > now) return;
        if (st.status === 'ready' && now - st.start >= NAG_AFTER_MS) {
          setRt(r.id, { snoozeUntil: now + SNOOZE_MS });
          chefeSay({ kind: 'nag', rid: r.id, text: `Ei! ${r.name} começou às ${r.start} e o timer ainda está parado. Vamos?`, start: true, emoji: r.emoji });
          return;
        }
        if (st.status === 'paused' && run && run.pausedAt && now - run.pausedAt >= PAUSE_NAG_MS) {
          setRt(r.id, { snoozeUntil: now + SNOOZE_MS });
          chefeSay({ kind: 'nag', rid: r.id, text: `${r.name} está pausada há ${fmtHours(now - run.pausedAt)}. Voltamos?`, resume: true, emoji: r.emoji });
        }
      });
    };
    // ✔ rotina concluída: hábitos com o gatilho "Concluir rotina"
    const offFinish = onRoutineFinished((r) => {
      triggerHabits(pid, 'routine', { routineId: r.id, label: `Rotina: ${r.name}` });
      // 💎 concluiu: os diamantes escolhidos (uma vez por dia)
      const today = localDay();
      const gems = Math.round(Number(r.gemsDone) || 0);
      if (gems > 0 && rtOf(r.id).gemsOn !== today && bridgeActions.grantDiamonds) {
        setRt(r.id, { gemsOn: today });
        bridgeActions.grantDiamonds(gems, `Rotina: ${r.name}`);
      }
      const { data } = getRotinas();
      if (data.prefs.chefe === false || r.chefe === false) return;
      // primeiro o que faltou conferir; por último a despedida (a conta é feita quando ela aparece)
      askAbout(r, pid, { all: true });
      chefeSay({ kind: 'say', rid: r.id, closing: true, text: '', emoji: r.emoji });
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
