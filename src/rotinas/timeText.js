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

/** mudou o começo: o fim anda junto, com a mesma duração (sem passar da meia-noite) */
export function moveStart(start, end, next) {
  const a = toMin(start);
  const b = toMin(end);
  const n = toMin(next);
  if (n === null) return {};
  const len = a !== null && b !== null && b > a ? b - a : 60;
  return { start: next, end: hm(Math.min(1439, n + len)) };
}
