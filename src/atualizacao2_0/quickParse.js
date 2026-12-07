// =========================================================
// ✨ ADIÇÃO INTELIGENTE (Checklists)
// "Pagar conta amanhã às 14h" → título "Pagar conta", prazo amanhã 14:00
// "Academia toda segunda e quarta" → repete seg e qua
// "Beber água todo dia 8x" → diária, 8 vezes por dia
// Entende: hoje, amanhã, depois de amanhã, dias da semana, "dia 15", 25/12,
// "às 14h", "14:30", "em 3 dias", "semana que vem", "todo dia", "toda segunda",
// "todo mês dia 5". O que não for data/hora fica no título.
// =========================================================
const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const plus = (k, n) => {
  const d = fromKey(k);
  d.setDate(d.getDate() + n);
  return keyOf(d);
};
const strip = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const WD = [
  ['domingo', 'dom'],
  ['segunda', 'seg', 'segunda-feira'],
  ['terca', 'ter', 'terca-feira'],
  ['quarta', 'qua', 'quarta-feira'],
  ['quinta', 'qui', 'quinta-feira'],
  ['sexta', 'sex', 'sexta-feira'],
  ['sabado', 'sab']
];
const WD_RE = '(domingo|segunda(?:-feira)?|terca(?:-feira)?|quarta(?:-feira)?|quinta(?:-feira)?|sexta(?:-feira)?|sabado|dom|seg|ter|qua|qui|sex|sab)s?';
const wdIndex = (w) => WD.findIndex((names) => names.includes(w.replace(/s$/, '').replace(/-feira$/, '')) || names.includes(w));

/**
 * Lê o texto e devolve { title, dueDate, dueTime, isRecurring, recurrenceType,
 * recurrenceDays, recurrenceCount, found } — found = algo foi entendido.
 * Trabalha numa cópia sem acentos para achar, e corta do texto original.
 */
export function parseQuickTask(text, todayKey) {
  const out = { title: String(text || '').trim(), dueDate: '', dueTime: '', isRecurring: false, recurrenceType: 'daily', recurrenceDays: [], recurrenceCount: 1, found: false };
  if (!out.title) return out;
  let src = out.title;
  // remove um trecho (mesmas posições: a normalização mantém o tamanho em português comum)
  const cut = (re, fn) => {
    const low = strip(src);
    const m = re.exec(low);
    if (!m) return false;
    if (low.length !== src.length) return false; // segurança: caracteres especiais mudariam as posições
    const ok = fn(m);
    if (ok === false) return false;
    src = `${src.slice(0, m.index)} ${src.slice(m.index + m[0].length)}`;
    out.found = true;
    return true;
  };
  const B = '(?:^|\\s)';
  const E = '(?=\\s|$|[,.!?])';

  // ---- repetição ----
  cut(new RegExp(`${B}(?:todo dia|todos os dias|diariamente|toda dia)${E}`), () => {
    out.isRecurring = true;
    out.recurrenceType = 'daily';
  });
  cut(new RegExp(`${B}(\\d{1,2})\\s?(?:x|vezes)(?: (?:ao|por) dia)?${E}`), (m) => {
    const n = Number(m[1]);
    if (!out.isRecurring || n < 2 || n > 20) return false;
    out.recurrenceCount = n;
  });
  cut(new RegExp(`${B}(?:todo|toda|todos|todas)(?: as| os| a| o)? ${WD_RE}((?:(?:,| e) ${WD_RE})*)${E}`), (m) => {
    const names = [m[1], ...(m[2] || '').split(/,| e /).map((x) => x.trim()).filter(Boolean)];
    const days = [...new Set(names.map(wdIndex).filter((i) => i >= 0))].sort((a, b) => a - b);
    if (!days.length) return false;
    out.isRecurring = true;
    out.recurrenceType = 'weekly';
    out.recurrenceDays = days;
  });
  cut(new RegExp(`${B}(?:toda semana|semanalmente)${E}`), () => {
    out.isRecurring = true;
    out.recurrenceType = 'weekly';
    out.recurrenceDays = [fromKey(todayKey).getDay()];
  });
  cut(new RegExp(`${B}(?:todo mes|mensalmente)(?: (?:no )?dia (\\d{1,2}))?${E}`), (m) => {
    out.isRecurring = true;
    out.recurrenceType = 'monthly';
    out.recurrenceDays = [Math.min(31, Math.max(1, Number(m[1]) || fromKey(todayKey).getDate()))];
  });

  // ---- data (só sem repetição) ----
  if (!out.isRecurring) {
    const setDate = (k) => {
      out.dueDate = k;
    };
    cut(new RegExp(`${B}depois de amanha${E}`), () => setDate(plus(todayKey, 2))) ||
      cut(new RegExp(`${B}amanha${E}`), () => setDate(plus(todayKey, 1))) ||
      cut(new RegExp(`${B}hoje${E}`), () => setDate(todayKey)) ||
      cut(new RegExp(`${B}(?:semana que vem|proxima semana)${E}`), () => setDate(plus(todayKey, 7))) ||
      cut(new RegExp(`${B}em (\\d{1,3}) dias?${E}`), (m) => setDate(plus(todayKey, Number(m[1])))) ||
      cut(new RegExp(`${B}(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?${E}`), (m) => {
        const d = Number(m[1]);
        const mo = Number(m[2]);
        if (d < 1 || d > 31 || mo < 1 || mo > 12) return false;
        const t = fromKey(todayKey);
        let y = m[3] ? Number(m[3]) : t.getFullYear();
        if (y < 100) y += 2000;
        let k = `${y}-${pad(mo)}-${pad(d)}`;
        if (!m[3] && k < todayKey) k = `${y + 1}-${pad(mo)}-${pad(d)}`;
        setDate(k);
      }) ||
      cut(new RegExp(`${B}(?:no |na )?dia (\\d{1,2})${E}`), (m) => {
        const d = Number(m[1]);
        if (d < 1 || d > 31) return false;
        const t = fromKey(todayKey);
        let c = new Date(t.getFullYear(), t.getMonth(), d);
        if (c.getDate() !== d || keyOf(c) < todayKey) c = new Date(t.getFullYear(), t.getMonth() + 1, d);
        setDate(keyOf(c));
      }) ||
      cut(new RegExp(`${B}(?:(?:na|no|nesta|neste|proxima|proximo|essa|esse) )?${WD_RE}${E}`), (m) => {
        const i = wdIndex(m[1]);
        if (i < 0) return false;
        const t = fromKey(todayKey);
        const ahead = (i - t.getDay() + 7) % 7 || 7; // o dia de hoje = semana que vem
        setDate(plus(todayKey, ahead));
      });
  }

  // ---- horário ----
  cut(new RegExp(`${B}(?:as |a |ao |para as |pra )?(\\d{1,2})(?:(?::|h)(\\d{2})|h)${E}`), (m) => {
    const h = Number(m[1]);
    const mi = Number(m[2] || 0);
    if (h > 23 || mi > 59) return false;
    out.dueTime = `${pad(h)}:${pad(mi)}`;
    if (!out.isRecurring && !out.dueDate) out.dueDate = todayKey;
  });
  cut(new RegExp(`${B}(?:ao )?meio-dia${E}`), () => {
    out.dueTime = '12:00';
    if (!out.isRecurring && !out.dueDate) out.dueDate = todayKey;
  });

  // título: tira sobras ("pagar conta  às" → "pagar conta")
  out.title = src
    .replace(/\s+/g, ' ')
    .replace(/\s+(?:às|as|a|no|na|de|em|para|pra|e|,)\s*$/i, '')
    .replace(/^\s*(?:às|as|no|na|de|em)\s+/i, '')
    .trim();
  if (!out.title) {
    // só tinha data ("amanhã 14h"): não entende como título vazio
    return { ...out, title: String(text).trim(), found: false, dueDate: '', dueTime: '', isRecurring: false };
  }
  return out;
}
