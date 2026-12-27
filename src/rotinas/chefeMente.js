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
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** "A" · "A e B" · "A, B e mais 2" */
export function names(list, max = 2, last = 'e') {
  const l = list.map((x) => (typeof x === 'string' ? x : x.label)).filter(Boolean);
  if (l.length <= 1) return l[0] || '';
  if (l.length <= max) return `${l.slice(0, -1).join(', ')} ${last} ${l[l.length - 1]}`;
  return `${l.slice(0, max).join(', ')} e mais ${l.length - max}`;
}

/** a próxima atividade que faz sentido: a do horário que já chegou, depois as sem horário */
export function nextUp(f) {
  const timed = f.pending.filter((p) => atOf(p) !== null).sort((a, b) => atOf(a) - atOf(b));
  return timed.find((p) => atOf(p) <= f.nowMin) || f.pending.find((p) => atOf(p) === null) || timed[0] || null;
}
const stuckTip = (f) => (f.stuck ? `${f.stuck.label} ficou de fora em ${f.stuck.n} das últimas ${f.stuck.of} vezes: vale dividir em partes menores ou mudar o horário.` : '');

/** ligou sozinha no horário */
export function startText(f) {
  const n = nextUp(f);
  return say(`${f.name} começou às ${f.start} e vai até ${f.end}.`, n && `Primeira da lista: ${n.label}.`, 'Clique em Começar quando estiver pronto para valer.');
}

/** cobrança por ainda não ter começado: n = 1, 2, 3 (cada uma diz outra coisa) */
export function nagText(f, n) {
  const first = nextUp(f);
  const late = dur(f.lateMin);
  if (n <= 1) {
    const habit = f.avgLate >= 10 && f.lateMin < f.avgLate ? `Seu atraso costuma ser de ${dur(f.avgLate)}: começando já, você fica abaixo disso.` : '';
    return say(`${f.name} era às ${f.start} e já são ${late} de atraso.`, first && `Comece por ${first.label}.`, habit);
  }
  if (n === 2) return say(`${late} de atraso em ${f.name}, mas ainda sobram ${dur(f.leftMin)} até as ${f.end}.`, first && `Dá para fazer pelo menos ${first.label}.`);
  return say(`Faltam ${dur(f.leftMin)} para ${f.name} acabar e ela ainda não começou.`, 'Se hoje não vai dar, pule o dia: assim não conta falta.');
}

export function pausedText(f) {
  const n = nextUp(f);
  return say(`${f.name} está pausada há ${dur(f.pausedMin)} e termina às ${f.end}, em ${dur(f.leftMin)}.`, n && `Falta ${names(f.pending)}.`);
}

/** a pergunta de tempos em tempos (só existe se há atividade pendente) */
export function askText(f) {
  if (!f.pending.length) return null;
  if (f.pending.length === 1) return `Falta só uma em ${f.name}. Você já terminou ${f.pending[0].label}?`;
  const head = f.workedMin >= 10 ? `${dur(f.workedMin)} de ${f.name}, ${f.done} de ${f.total} feitas.` : `${f.done} de ${f.total} feitas em ${f.name}.`;
  return `${head} Terminou ${f.done ? 'mais alguma' : 'alguma'}: ${names(f.pending, 3, 'ou')}?`;
}
/** a rotina acabou e ficou coisa sem marcar */
export function endAskText(f) {
  if (!f.pending.length) return null;
  if (f.pending.length === 1) return `${f.name} terminou com ${f.done} de ${f.total}. Você chegou a fazer ${f.pending[0].label}?`;
  return `${f.name} terminou com ${f.done} de ${f.total} marcadas. Fez alguma destas: ${names(f.pending, 3, 'ou')}?`;
}

/**
 * Dica durante a rotina, ou null (a maior parte do tempo). used = chaves já ditas hoje.
 * { key, text, acts }
 */
export function hintFor(f, used = []) {
  if (!f.total) return null;
  const fresh = (key) => !used.includes(key);
  if (!f.pending.length) {
    if (f.leftMin >= 15 && fresh('all')) return { key: 'all', acts: ['finish'], text: `As ${f.total > 1 ? `${f.total} atividades` : 'atividades'} de ${f.name} estão feitas e ainda faltam ${dur(f.leftMin)}. Concluindo agora, esse tempo vira hora extra.` };
    return null;
  }
  // chegou o horário de uma atividade
  const now = f.pending.find((p) => {
    const t = atOf(p);
    return t !== null && f.nowMin >= t && f.nowMin - t <= 10 && fresh(`item:${p.id}`);
  });
  if (now) return { key: `item:${now.id}`, text: `${now.time}: hora de ${now.label}.` };
  const span = f.leftMin + f.elapsedMin;
  if (f.leftMin <= 30 && f.leftMin >= 8 && span >= 60 && fresh('last')) {
    const n = nextUp(f);
    return { key: 'last', text: say(`Últimos ${dur(f.leftMin)} de ${f.name}.`, f.pending.length === 1 ? `Só falta ${n.label}.` : `Ainda faltam ${names(f.pending)}; se só couber uma, vá de ${n.label}.`) };
  }
  if (span >= 90 && f.elapsedMin >= span / 2 && f.leftMin > 30 && f.done / f.total <= 0.25 && fresh('half')) {
    return { key: 'half', text: say(`Metade do tempo de ${f.name} já foi e ${f.done ? `só ${f.done} de ${f.total} está feita` : 'nada foi marcado ainda'}.`, `Foque em ${nextUp(f).label} agora.`) };
  }
  return null;
}

/** o fim: o que foi feito, o que faltou e quando é a próxima */
export function closingText(f) {
  const time = f.workedMin >= 1 ? ` em ${dur(f.workedMin)}` : '';
  const next = f.next ? `Próxima: ${f.next.when}, às ${f.next.start}.` : '';
  if (!f.total) return say(`${f.name} concluída${time}.`, f.streak >= 2 && `${f.streak} vezes seguidas sem faltar.`, next);
  if (!f.pending.length) return say(`${f.name} completa: ${f.total} de ${f.total}${time}.`, f.streak >= 2 ? `São ${f.streak} vezes seguidas sem faltar.` : f.lateMin > 0 ? `Mesmo começando ${dur(f.lateMin)} atrasado.` : '', next);
  if (!f.done) return say(`${f.name} terminou sem nenhuma atividade marcada${f.workedMin >= 1 ? `, com ${dur(f.workedMin)} de timer` : ''}.`, stuckTip(f) || `Na próxima, comece por ${nextUp(f).label}.`, next);
  return say(`${f.name}: ${f.done} de ${f.total}${time}. Ficou faltando ${names(f.pending)}.`, stuckTip(f), next);
}

/** o dia passou sem começar. gems = diamantes perdidos */
export function missedText(f, { owes = 0, gems = 0 } = {}) {
  return say(
    `${f.name} (${f.start}–${f.end}) passou sem começar.`,
    owes > 0 && `Ficou devendo ${dur(owes)}${f.debtMin > owes ? `, ${dur(f.debtMin)} no total` : ''}.`,
    gems > 0 && `Custou ${gems} diamante(s).`,
    owes > 0 || gems > 0 ? 'Teve um motivo? Justifique e nada é cobrado.' : ''
  );
}
/** faltas dos dias com o programa fechado. dates = ['2026-12-22', …] */
export function absentText(f, dates, owes) {
  const d = dates.map((dk) => `${dk.slice(8)}/${dk.slice(5, 7)}`);
  return `Enquanto o programa estava fechado, ${f.name} ficou sem fazer em ${names(d, 4)}: ${dur(owes)} devendo. Teve um motivo? Justifique ${d.length > 1 ? 'os dias' : 'o dia'} e nada é cobrado.`;
}

/** chamou o Chefe na hora: a leitura do momento. status = o da rotina */
export function statusText(f, status) {
  if (status === 'running') {
    if (!f.total) return `${f.name} rodando há ${dur(f.workedMin)}. Faltam ${dur(f.leftMin)}.`;
    if (!f.pending.length) return `Tudo feito em ${f.name} e ainda faltam ${dur(f.leftMin)}. Concluindo agora, esse tempo vira hora extra.`;
  }
  if (status === 'waiting') return say(`A próxima é ${f.name}, às ${f.start}, daqui a ${dur(-f.elapsedMin)}.`, f.pending.length > 0 && `São ${f.pending.length} atividade(s), começando por ${nextUp(f).label}.`, f.debtMin >= 1 && `Você deve ${dur(f.debtMin)} nela${f.bankMin >= 1 ? ` e tem ${dur(f.bankMin)} no banco de horas para abater` : ''}.`);
  return null;
}
/** nada para hoje: usa o tempo livre para apontar a pendência que mais pesa */
export function idleText(list) {
  const owing = [...list].filter((f) => f.debtMin >= 1).sort((a, b) => b.debtMin - a.debtMin)[0];
  const next = list.filter((f) => f.next).sort((a, b) => a.next.in - b.next.in || a.start.localeCompare(b.start))[0];
  return say(
    'Nenhuma rotina agora.',
    owing && (owing.bankMin >= 1 ? `Em ${owing.name} você deve ${dur(owing.debtMin)} e tem ${dur(owing.bankMin)} no banco de horas: dá para abater.` : `Se quiser adiantar, você deve ${dur(owing.debtMin)} em ${owing.name}.`),
    next && `${owing ? 'A próxima é' : cap('a próxima é')} ${next.name}, ${next.next.when} às ${next.next.start}.`
  );
}
