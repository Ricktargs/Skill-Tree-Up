// horas em texto: 'HH:MM' ↔ minutos do dia
export const toMin = (v) => {
  const x = /^(\d{1,2}):(\d{2})$/.exec(String(v || ''));
  if (!x || Number(x[1]) > 23 || Number(x[2]) > 59) return null;
  return Number(x[1]) * 60 + Number(x[2]);
};
export const hm = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;

/** o que a pessoa digitou: 8 · 08 · 830 · 0830 · 8:30 · 8h · 8h30 → minutos (ou null) */
export function parseTime(text) {
  const s = String(text || '').trim().toLowerCase().replace(/\s+/g, '');
  const sep = /^(\d{1,2})(?:[:h.,](\d{1,2})?)?(?:min|m)?$/.exec(s);
  if (sep) return toMin(`${sep[1]}:${(sep[2] || '00').padStart(2, '0')}`);
  const joined = /^(\d{1,2})(\d{2})$/.exec(s);
  return joined ? toMin(`${joined[1]}:${joined[2]}`) : null;
}

const DAY = 1440;
/**
 * O horário em minutos, contado da meia-noite do dia em que a rotina começa:
 * 22:00 → 02:00 vira { start: 1320, end: 1560 }. null = horário que não vale.
 * Fim antes do começo só vale quando foi escolhido no editor (nightOn).
 */
export const spanOf = (r) => {
  const s = toMin(r && r.start);
  const e = toMin(r && r.end);
  if (s === null || e === null || e === s) return null;
  if (e > s) return { start: s, end: e, len: e - s, night: false };
  return r.nightOn ? { start: s, end: e + DAY, len: e + DAY - s, night: true } : null;
};
/** a hora de uma atividade na mesma conta: 01:00 numa rotina 22:00–02:00 vem depois das 22:00 */
export const clockIn = (r, time) => {
  const t = toMin(time);
  const sp = spanOf(r);
  if (t === null || !sp || !sp.night) return t;
  return t < (sp.start + sp.end - DAY) / 2 ? t + DAY : t;
};
/** mudou o horário no editor: guarda desde que dia a rotina passa da meia-noite (as noites de antes não contam) */
export const withNight = (r, patch, today) => {
  const s = toMin(patch.start ?? r.start);
  const e = toMin(patch.end ?? r.end);
  const night = s !== null && e !== null && e < s;
  const was = spanOf(r);
  return { ...patch, nightOn: night ? (was && was.night ? r.nightOn : today) : null };
};

/** mudou o começo: o fim anda junto, com a mesma duração (pode passar da meia-noite) */
export function moveStart(start, end, next) {
  const a = toMin(start);
  const b = toMin(end);
  const n = toMin(next);
  if (n === null) return {};
  const len = a !== null && b !== null && b !== a ? (b - a + DAY) % DAY : 60;
  return { start: next, end: hm((n + len) % DAY) };
}
