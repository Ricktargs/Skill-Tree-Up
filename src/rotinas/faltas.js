// =========================================================
// FALTAS E FÉRIAS DAS ROTINAS (contas puras, sem tela)
// Falta = dia em que a rotina devia acontecer e você nem começou. Fica
// devendo o tempo inteiro dela. Folga, férias e dia pulado não contam.
// =========================================================
const pad = (n) => String(n).padStart(2, '0');
export const addDays = (dk, n) => {
  const [y, m, d] = dk.split('-').map(Number);
  const x = new Date(y, m - 1, d + n, 12);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};

/** o que prova que a rotina foi feita (ou pulada de propósito) naquele dia */
// (só hora extra não apaga a falta: ela vai para o banco, que pode pagar a dívida)
const ACTIVE = new Set(['start', 'run', 'seg', 'skip']);
const isActive = (a) => ACTIVE.has(a.type) || (a.type === 'delay' && !a.missed) || a.ans === 'sim';
const key = (rid, date) => `${rid}|${date}`;

/** dias livres da rotina: folga marcada, folga extra ou férias */
export const isFree = (r, dk) => (r.offDates || []).includes(dk) || (r.feriasDates || []).includes(dk);

/** J: motivos que justificam o dia (não fica devendo nada dele) */
export const JUST_REASONS = [
  { id: 'fisica', name: 'Saúde Física', icon: 'heart' },
  { id: 'mental', name: 'Saúde Mental', icon: 'mind' },
  { id: 'familia', name: 'Família', icon: 'family' },
  { id: 'contratempos', name: 'Contratempos', icon: 'alert' },
  { id: 'maior', name: 'Motivos de Força Maior', icon: 'bolt' }
];
export const reasonOf = (id) => JUST_REASONS.find((x) => x.id === id) || JUST_REASONS[3];
/** justDates: { dia: { why, worked } } · worked = começou atrasado naquele dia (o trabalho dele continua valendo) */
export const justOf = (r, dk) => (r.justDates || {})[dk] || null;
/** a rotina não acontece neste dia? */
export const isAway = (r, dk) => isFree(r, dk) || Boolean(justOf(r, dk) && !justOf(r, dk).worked);
/** nada deste dia é cobrado: nem falta, nem atraso */
export const isExcused = (r, dk) => isFree(r, dk) || Boolean(justOf(r, dk));
/** a rotina teve alguma atividade neste dia? */
export const workedOn = (log, rid, dk) => log.some((a) => a.rid === rid && a.date === dk && a.type !== 'skip' && isActive(a));

/** as faltas anotadas que valem: uma por dia, sem as de dias que viraram folga/férias, foram justificados ou que tiveram atividade */
export function missedList(log, routines) {
  const active = new Set(log.filter(isActive).map((a) => key(a.rid, a.date)));
  const byId = new Map(routines.map((r) => [r.id, r]));
  const seen = new Set();
  return log.filter((a) => {
    if (a.type !== 'delay' || !a.missed) return false;
    const k = key(a.rid, a.date);
    const r = byId.get(a.rid);
    if (seen.has(k) || active.has(k) || (r && isExcused(r, a.date))) return false;
    seen.add(k);
    return true;
  });
}

/**
 * Dias de `from` a `to` em que a rotina faltou com o programa fechado (ainda não anotados).
 * onDay(dk): é dia da rotina? · minutesOn(dk): quanto ela dura nesse dia
 */
export function absentDays(r, log, from, to, onDay, minutesOn) {
  const known = new Set(log.filter((a) => a.rid === r.id && (isActive(a) || (a.type === 'delay' && a.missed))).map((a) => a.date));
  const out = [];
  for (let dk = from, n = 0; dk <= to && n < 400; dk = addDays(dk, 1), n += 1) {
    if (known.has(dk) || !onDay(dk)) continue;
    const min = Math.round(minutesOn(dk));
    if (min > 0) out.push({ date: dk, min });
  }
  return out;
}

/** o que deve: atrasos + faltas. O que já pagou abate primeiro os atrasos e depois as faltas. */
export function splitDebt(late, missed, paid) {
  const left = Math.max(0, late + missed - paid);
  const leftLate = Math.max(0, late - paid);
  return { owed: late + missed, late, missed, paid, left, leftLate, leftMissed: Math.max(0, left - leftLate) };
}

/** N dias seguidos a partir de um dia */
export const daysFrom = (dk, n) => Array.from({ length: Math.max(0, Math.min(366, Math.round(n) || 0)) }, (_, i) => addDays(dk, i));
/** dias soltos → períodos: [{ from, to, n }] */
export function periods(dates) {
  const out = [];
  [...new Set(dates)].sort().forEach((dk) => {
    const last = out[out.length - 1];
    if (last && addDays(last.to, 1) === dk) {
      last.to = dk;
      last.n += 1;
    } else out.push({ from: dk, to: dk, n: 1 });
  });
  return out;
}

// ---------- frequência: como foi cada dia da rotina ----------
/** o registro do Chefe por rotina e dia (para não reler tudo a cada quadradinho) */
export function indexLog(log) {
  const map = new Map();
  log.forEach((a) => {
    const k = key(a.rid, a.date);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(a);
  });
  return map;
}
const scheduled = (r, dk) => {
  if ((r.extraDates || []).includes(dk)) return true;
  const [y, m, d] = dk.split('-').map(Number);
  return (r.days || []).includes(new Date(y, m - 1, d).getDay());
};
/**
 * Um dia da rotina: { kind, min, late, missed, why }
 * extra trabalhou num dia que não era dela · done fez · late fez com atraso · missed faltou · just justificado · ferias · folga (F) · off (folga marcada)
 * skip pulou · next ainda vem · blank dia da rotina sem registro · none não é dia dela
 * today: o dia de hoje, ou uma função que diz o dia de hoje de cada rotina
 */
export function dayStatus(r, dk, idx, today) {
  const own = idx.get(key(r.id, dk)) || [];
  const min = own.reduce((n, a) => n + (a.type === 'run' ? a.workedMin || 0 : 0), 0);
  const delay = own.find((a) => a.type === 'delay' && !a.missed);
  const miss = own.find((a) => a.type === 'delay' && a.missed);
  const over = own.reduce((n, a) => n + (a.type === 'extra' && a.overtime ? a.extraMin || 0 : 0), 0); // hora extra
  const base = { min, over, late: 0, missed: 0 };
  const just = justOf(r, dk);
  if (just) return { ...base, kind: 'just', why: just.why };
  if ((r.feriasDates || []).includes(dk)) return { ...base, kind: 'ferias' };
  if ((r.folgaDates || []).includes(dk)) return { ...base, kind: 'folga' };
  if ((r.offDates || []).includes(dk)) return { ...base, kind: 'off' };
  const active = own.some((a) => a.type !== 'skip' && isActive(a));
  if ((active || over) && !scheduled(r, dk)) return { ...base, kind: 'extra' };
  if (delay && delay.delayMin > 0) return { ...base, kind: 'late', late: delay.delayMin };
  if (active) return { ...base, kind: 'done' };
  if (own.some((a) => a.type === 'skip')) return { ...base, kind: 'skip' };
  if (miss) return { ...base, kind: 'missed', missed: miss.delayMin || 0 };
  if (!scheduled(r, dk) || (r.createdOn && dk < r.createdOn)) return { ...base, kind: 'none' };
  return { ...base, kind: dk >= (typeof today === 'function' ? today(r) : today) ? 'next' : 'blank' };
}
/** soma de um período: quantos dias de cada tipo, tempo feito e presença (feitos ÷ feitos + faltas) */
export function countDays(routines, idx, from, to, today) {
  const n = { done: 0, late: 0, missed: 0, just: 0, ferias: 0, folga: 0, off: 0, extra: 0, skip: 0, next: 0, blank: 0, none: 0, min: 0, missedMin: 0 };
  for (let dk = from, i = 0; dk <= to && i < 1100; dk = addDays(dk, 1), i += 1) {
    routines.forEach((r) => {
      const s = dayStatus(r, dk, idx, today);
      n[s.kind] += 1;
      n.min += s.min + s.over;
      n.missedMin += s.missed;
    });
  }
  const came = n.done + n.late;
  return { ...n, came, rate: came + n.missed ? came / (came + n.missed) : null };
}
