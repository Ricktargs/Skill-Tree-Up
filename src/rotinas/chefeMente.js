// =========================================================
// A MENTE DO CHEFE CÉREBRO (só texto e decisão, sem tela nem gravação)
// Recebe os fatos do dia (chefeFatos.js) e decide O QUE vale dizer.
// Regra de ouro: toda fala traz um número ou uma sugestão de verdade.
// Sem nada útil para dizer, ele fica quieto (devolve null).
//
// Fatos: { name, start, end, leftMin, elapsedMin, workedMin, total, done,
//   pending: [{ id, label, time }], doneLabels, lateMin, avgLate, streak,
//   debtMin, bankMin, stuck: { label, n, of } | null, next: { when, start } | null,
//   pausedMin, nowMin }
// =========================================================
import { tx } from '../i18n/index.jsx';

export const dur = (min) => {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m}min`;
  return `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;
};
const toMin = (hm) => {
  const x = /^(\d{1,2}):(\d{2})$/.exec(hm || '');
  return x ? Number(x[1]) * 60 + Number(x[2]) : null;
};
/** a hora da atividade (at: já na conta da rotina que passa da meia-noite) */
const atOf = (p) => p.at ?? toMin(p.time);
const say = (...parts) => parts.filter(Boolean).join(' ');

/** "A" · "A e B" · "A, B e mais 2" */
export function names(list, max = 2, last = 'e') {
  const l = list.map((x) => (typeof x === 'string' ? x : x.label)).filter(Boolean);
  if (l.length <= 1) return l[0] || '';
  if (l.length <= max) return `${l.slice(0, -1).join(', ')} ${tx(last)} ${l[l.length - 1]}`;
  return tx('{v1} e mais {v2}', { v1: l.slice(0, max).join(', '), v2: l.length - max });
}

/** a próxima atividade que faz sentido: a do horário que já chegou, depois as sem horário */
export function nextUp(f) {
  const timed = f.pending.filter((p) => atOf(p) !== null).sort((a, b) => atOf(a) - atOf(b));
  return timed.find((p) => atOf(p) <= f.nowMin) || f.pending.find((p) => atOf(p) === null) || timed[0] || null;
}
const stuckTip = (f) => (f.stuck ? tx('{v1} ficou de fora em {v2} das últimas {v3} vezes: vale dividir em partes menores ou mudar o horário.', { v1: f.stuck.label, v2: f.stuck.n, v3: f.stuck.of }) : '');

/** ligou sozinha no horário */
export function startText(f) {
  const n = nextUp(f);
  return say(tx('{v1} começou às {v2} e vai até {v3}.', { v1: f.name, v2: f.start, v3: f.end }), n && tx('Primeira da lista: {v1}.', { v1: n.label }), tx('Clique em Começar quando estiver pronto para valer.'));
}

/** cobrança por ainda não ter começado: n = 1, 2, 3 (cada uma diz outra coisa) */
export function nagText(f, n) {
  const first = nextUp(f);
  const late = dur(f.lateMin);
  if (n <= 1) {
    const habit = f.avgLate >= 10 && f.lateMin < f.avgLate ? tx('Seu atraso costuma ser de {v1}: começando já, você fica abaixo disso.', { v1: dur(f.avgLate) }) : '';
    return say(tx('{v1} era às {v2} e já são {v3} de atraso.', { v1: f.name, v2: f.start, v3: late }), first && tx('Comece por {v1}.', { v1: first.label }), habit);
  }
  if (n === 2) return say(tx('{v1} de atraso em {v2}, mas ainda sobram {v3} até as {v4}.', { v1: late, v2: f.name, v3: dur(f.leftMin), v4: f.end }), first && tx('Dá para fazer pelo menos {v1}.', { v1: first.label }));
  return say(tx('Faltam {v1} para {v2} acabar e ela ainda não começou.', { v1: dur(f.leftMin), v2: f.name }), tx('Se hoje não vai dar, pule o dia: assim não conta falta.'));
}

export function pausedText(f) {
  const n = nextUp(f);
  return say(tx('{v1} está pausada há {v2} e termina às {v3}, em {v4}.', { v1: f.name, v2: dur(f.pausedMin), v3: f.end, v4: dur(f.leftMin) }), n && tx('Falta {v1}.', { v1: names(f.pending) }));
}

/** a pergunta de tempos em tempos (só existe se há atividade pendente) */
export function askText(f) {
  if (!f.pending.length) return null;
  if (f.pending.length === 1) return tx('Falta só uma em {v1}. Você já terminou {v2}?', { v1: f.name, v2: f.pending[0].label });
  const head = f.workedMin >= 10 ? tx('{v1} de {v2}, {v3} de {v4} feitas.', { v1: dur(f.workedMin), v2: f.name, v3: f.done, v4: f.total }) : tx('{v1} de {v2} feitas em {v3}.', { v1: f.done, v2: f.total, v3: f.name });
  return tx('{v1} Terminou {v2}: {v3}?', { v1: head, v2: f.done ? tx('mais alguma') : tx('alguma'), v3: names(f.pending, 3, 'ou') });
}
/** a rotina acabou e ficou coisa sem marcar */
export function endAskText(f) {
  if (!f.pending.length) return null;
  if (f.pending.length === 1) return tx('{v1} terminou com {v2} de {v3}. Você chegou a fazer {v4}?', { v1: f.name, v2: f.done, v3: f.total, v4: f.pending[0].label });
  return tx('{v1} terminou com {v2} de {v3} marcadas. Fez alguma destas: {v4}?', { v1: f.name, v2: f.done, v3: f.total, v4: names(f.pending, 3, 'ou') });
}

/**
 * Dica durante a rotina, ou null (a maior parte do tempo). used = chaves já ditas hoje.
 * { key, text, acts }
 */
export function hintFor(f, used = []) {
  if (!f.total) return null;
  const fresh = (key) => !used.includes(key);
  if (!f.pending.length) {
    if (f.leftMin >= 15 && fresh('all')) return { key: 'all', acts: ['finish'], text: tx('As {v1} de {v2} estão feitas e ainda faltam {v3}. Concluindo agora, esse tempo vira hora extra.', { v1: f.total > 1 ? tx('{v1} atividades', { v1: f.total }) : tx('atividades'), v2: f.name, v3: dur(f.leftMin) }) };
    return null;
  }
  // chegou o horário de uma atividade
  const now = f.pending.find((p) => {
    const t = atOf(p);
    return t !== null && f.nowMin >= t && f.nowMin - t <= 10 && fresh(`item:${p.id}`);
  });
  if (now) return { key: `item:${now.id}`, text: tx('{v1}: hora de {v2}.', { v1: now.time, v2: now.label }) };
  const span = f.leftMin + f.elapsedMin;
  if (f.leftMin <= 30 && f.leftMin >= 8 && span >= 60 && fresh('last')) {
    const n = nextUp(f);
    return { key: 'last', text: say(tx('Últimos {v1} de {v2}.', { v1: dur(f.leftMin), v2: f.name }), f.pending.length === 1 ? tx('Só falta {v1}.', { v1: n.label }) : tx('Ainda faltam {v1}; se só couber uma, vá de {v2}.', { v1: names(f.pending), v2: n.label })) };
  }
  if (span >= 90 && f.elapsedMin >= span / 2 && f.leftMin > 30 && f.done / f.total <= 0.25 && fresh('half')) {
    return { key: 'half', text: say(tx('Metade do tempo de {v1} já foi e {v2}.', { v1: f.name, v2: f.done ? tx('só {v1} de {v2} está feita', { v1: f.done, v2: f.total }) : tx('nada foi marcado ainda') }), tx('Foque em {v1} agora.', { v1: nextUp(f).label })) };
  }
  return null;
}

/** o fim: o que foi feito, o que faltou e quando é a próxima */
export function closingText(f) {
  const time = f.workedMin >= 1 ? tx(' em {v1}', { v1: dur(f.workedMin) }) : '';
  const next = f.next ? tx('Próxima: {v1}, às {v2}.', { v1: f.next.when, v2: f.next.start }) : '';
  if (!f.total) return say(tx('{v1} concluída{v2}.', { v1: f.name, v2: time }), f.streak >= 2 && tx('{v1} vezes seguidas sem faltar.', { v1: f.streak }), next);
  if (!f.pending.length) return say(tx('{v1} completa: {v2} de {v3}{v4}.', { v1: f.name, v2: f.total, v3: f.total, v4: time }), f.streak >= 2 ? tx('São {v1} vezes seguidas sem faltar.', { v1: f.streak }) : f.lateMin > 0 ? tx('Mesmo começando {v1} atrasado.', { v1: dur(f.lateMin) }) : '', next);
  if (!f.done) return say(tx('{v1} terminou sem nenhuma atividade marcada{v2}.', { v1: f.name, v2: f.workedMin >= 1 ? tx(', com {v1} de timer', { v1: dur(f.workedMin) }) : '' }), stuckTip(f) || tx('Na próxima, comece por {v1}.', { v1: nextUp(f).label }), next);
  return say(tx('{v1}: {v2} de {v3}{v4}. Ficou faltando {v5}.', { v1: f.name, v2: f.done, v3: f.total, v4: time, v5: names(f.pending) }), stuckTip(f), next);
}

/** o dia passou sem começar. gems = diamantes perdidos */
export function missedText(f, { owes = 0, gems = 0 } = {}) {
  return say(
    tx('{v1} ({v2}–{v3}) passou sem começar.', { v1: f.name, v2: f.start, v3: f.end }),
    owes > 0 && tx('Ficou devendo {v1}{v2}.', { v1: dur(owes), v2: f.debtMin > owes ? tx(', {v1} no total', { v1: dur(f.debtMin) }) : '' }),
    gems > 0 && tx('Custou {v1} diamante(s).', { v1: gems }),
    owes > 0 || gems > 0 ? tx('Teve um motivo? Justifique e nada é cobrado.') : ''
  );
}
/** faltas dos dias com o programa fechado. dates = ['2026-12-22', …] */
export function absentText(f, dates, owes) {
  const d = dates.map((dk) => `${dk.slice(8)}/${dk.slice(5, 7)}`);
  return tx('Enquanto o programa estava fechado, {v1} ficou sem fazer em {v2}: {v3} devendo. Teve um motivo? Justifique {v4} e nada é cobrado.', { v1: f.name, v2: names(d, 4), v3: dur(owes), v4: d.length > 1 ? tx('os dias') : tx('o dia') });
}

/** chamou o Chefe na hora: a leitura do momento. status = o da rotina */
export function statusText(f, status) {
  if (status === 'running') {
    if (!f.total) return tx('{v1} rodando há {v2}. Faltam {v3}.', { v1: f.name, v2: dur(f.workedMin), v3: dur(f.leftMin) });
    if (!f.pending.length) return tx('Tudo feito em {v1} e ainda faltam {v2}. Concluindo agora, esse tempo vira hora extra.', { v1: f.name, v2: dur(f.leftMin) });
  }
  if (status === 'waiting') return say(tx('A próxima é {v1}, às {v2}, daqui a {v3}.', { v1: f.name, v2: f.start, v3: dur(-f.elapsedMin) }), f.pending.length > 0 && tx('São {v1} atividade(s), começando por {v2}.', { v1: f.pending.length, v2: nextUp(f).label }), f.debtMin >= 1 && tx('Você deve {v1} nela{v2}.', { v1: dur(f.debtMin), v2: f.bankMin >= 1 ? tx(' e tem {v1} no banco de horas para abater', { v1: dur(f.bankMin) }) : '' }));
  return null;
}
/** nada para hoje: usa o tempo livre para apontar a pendência que mais pesa */
export function idleText(list) {
  const owing = [...list].filter((f) => f.debtMin >= 1).sort((a, b) => b.debtMin - a.debtMin)[0];
  const next = list.filter((f) => f.next).sort((a, b) => a.next.in - b.next.in || a.start.localeCompare(b.start))[0];
  return say(
    tx('Nenhuma rotina agora.'),
    owing && (owing.bankMin >= 1 ? tx('Em {v1} você deve {v2} e tem {v3} no banco de horas: dá para abater.', { v1: owing.name, v2: dur(owing.debtMin), v3: dur(owing.bankMin) }) : tx('Se quiser adiantar, você deve {v1} em {v2}.', { v1: dur(owing.debtMin), v2: owing.name })),
    next && tx('{v1} {v2}, {v3} às {v4}.', { v1: tx('A próxima é'), v2: next.name, v3: next.next.when, v4: next.next.start })
  );
}
