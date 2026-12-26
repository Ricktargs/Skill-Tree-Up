// =========================================================
// DROPS IDIOMAS: a memória de cada palavra (repetição espaçada)
// Mesma conta do FSRS 4.5 (o algoritmo aberto usado no Anki), sem botões de nota:
// a nota sai de como você respondeu (errou, demorou, acertou, acertou escrevendo).
//   s = estabilidade: em quantos dias a chance de lembrar cai para 90%
//   d = dificuldade da palavra para você (1 a 10)
// Carta: { s, d, day, due, n, l, at, mix } · dias = dayNumber (vira às 4h)
//   n revisões · l esquecidas · at última vez (ms) · mix { id: vezes } trocou por
// =========================================================
const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
export const AGAIN = 1;
export const HARD = 2;
export const GOOD = 3;
export const EASY = 4;
const MAX_DAYS = 365;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const round = (v) => Math.round(v * 1000) / 1000;

const d0 = (g) => clamp(W[4] - (g - 3) * W[5], 1, 10);
/** chance de lembrar hoje (0 a 1) */
export const recall = (c, today) => (c ? (1 + ((19 / 81) * Math.max(0, today - c.day)) / c.s) ** -0.5 : 0);

export function review(card, grade, today, at = Date.now()) {
  if (!card) {
    const s = W[grade - 1];
    // palavra nova sempre volta amanhã (a não ser que você já a conhecesse)
    return { s: round(s), d: round(d0(grade)), day: today, due: today + (grade === EASY ? Math.round(s) : 1), n: 1, l: 0, at };
  }
  const r = recall(card, today);
  let s;
  if (grade === AGAIN) s = Math.min(card.s, W[11] * card.d ** -W[12] * ((card.s + 1) ** W[13] - 1) * Math.exp(W[14] * (1 - r)));
  else s = card.s * (1 + Math.exp(W[8]) * (11 - card.d) * card.s ** -W[9] * (Math.exp(W[10] * (1 - r)) - 1) * (grade === HARD ? W[15] : grade === EASY ? W[16] : 1));
  s = clamp(s, 0.1, MAX_DAYS);
  const d = clamp(W[7] * d0(GOOD) + (1 - W[7]) * (card.d - W[6] * (grade - 3)), 1, 10);
  return { ...card, s: round(s), d: round(d), day: today, due: today + clamp(Math.round(s), 1, MAX_DAYS), n: card.n + 1, l: card.l + (grade === AGAIN ? 1 : 0), at };
}

export const isDue = (c, today) => Boolean(c) && c.due <= today;
/** nova → aprendendo → firme (1 semana) → dominada (1 mês) */
export const levelOf = (c) => (!c ? 'nova' : c.s < 7 ? 'aprendendo' : c.s < 30 ? 'firme' : 'dominada');
export const LEVELS = [
  ['aprendendo', 'Aprendendo', '#fcc419'],
  ['firme', 'Firmes', '#4dabf7'],
  ['dominada', 'Dominadas', '#51cf66']
];
export const isHard = (c) => Boolean(c) && (c.l >= 2 || (c.l >= 1 && c.d >= 6.5));

/** Quantas palavras novas cabem na rodada: menos quando há muito para revisar ou você tem errado mais */
export function newQuota({ minutes: m, due, accuracy = null }) {
  const minutes = m || 30; // 0 = sem limite: planeja como meia hora
  const base = { 2: 3, 5: 6, 10: 11, 30: 20 }[minutes] || Math.round(minutes * 1.1);
  if (due > minutes * 6) return 0;
  let n = due > minutes * 3 ? base / 2 : base;
  if (accuracy !== null) n *= accuracy < 0.7 ? 0.5 : accuracy > 0.92 ? 1.3 : 1;
  return Math.max(1, Math.round(n));
}
/** acerto dos últimos 7 dias (null = pouco dado) */
export function accuracyOf(days, lang, today) {
  let ok = 0;
  let all = 0;
  for (let i = 0; i < 7; i += 1) {
    const d = (days || {})[`${lang}:${today - i}`];
    if (d) {
      ok += d.ok || 0;
      all += (d.ok || 0) + (d.no || 0);
    }
  }
  return all >= 20 ? ok / all : null;
}
/** dias seguidos jogando (hoje ainda sem jogar não quebra) */
export function streakDays(days, today) {
  const on = (n) => Object.keys(LANG_IDS).some((l) => ((days || {})[`${l}:${n}`] || {}).ok > 0);
  let k = on(today) ? today : today - 1;
  let n = 0;
  while (on(k)) {
    n += 1;
    k -= 1;
  }
  return n;
}
const LANG_IDS = { en: 1, es: 1 };
/** quantas voltam em cada um dos próximos dias (o que está atrasado entra em hoje) */
export function forecast(cards, today, n = 7) {
  const out = Array(n).fill(0);
  Object.values(cards || {}).forEach((c) => {
    const i = Math.max(0, c.due - today);
    if (i < n) out[i] += 1;
  });
  return out;
}
