// =========================================================
// DADOS POR DATA: o mesmo gráfico com valores diferentes em cada
// semana, mês ou ano. Nome, cor e foto são do item (valem em todas as
// datas); valor e detalhe são da data. Trocar a foto numa data muda só nela,
// e cada data pode ter itens a mais (it.extra) ou a menos (off).
//   m.date  = data que está na tela ('' = Geral, sem data)
//   m.dates = { '2026-W51' | '2026-12' | '2026': { [id do item]: { v, d, img… } } }
// Mês sem dados próprios soma as semanas dele; ano soma os meses
// (em %, é a média).
// =========================================================
import { tx } from '../../i18n/index.jsx';
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const KINDS = [
  ['week', 'Semana'],
  ['month', 'Mês'],
  ['year', 'Ano']
];

/* Detalhes de um item: lista de { t: título, d: texto }. Gráfico antigo (ou texto
   selecionado) tem um texto só; as linhas "Título: texto" dele viram detalhes com título. */
export const MAX_DETAILS = 20;
export function toDetails(v) {
  if (Array.isArray(v)) return v.filter((x) => x && typeof x === 'object').slice(0, MAX_DETAILS).map((x) => ({ t: String(x.t || '').slice(0, 60), d: String(x.d || '').slice(0, 600) }));
  const out = [];
  String(v || '').slice(0, 2000).split(/\r?\n/).forEach((line) => {
    const m = /^\s*([^:]{1,40}?)\s*:\s+(\S.*)$/.exec(line);
    const last = out[out.length - 1];
    if (m) out.push({ t: m[1], d: m[2].trim() });
    else if (last && !last.t) last.d += `\n${line}`;
    else if (line.trim()) out.push({ t: '', d: line.trim() });
  });
  return out.slice(0, MAX_DETAILS);
}
export const filledDetails = (list) => toDetails(list).filter((x) => x.t.trim() || x.d.trim());
/** tira as caixinhas de detalhe que ficaram vazias (antes de salvar) */
export const trimDetails = (m) => ({
  ...m,
  items: m.items.map((it) => ({ ...it, detail: filledDetails(it.detail) })),
  dates: Object.fromEntries(Object.entries(m.dates).map(([k, recs]) => [k, Object.fromEntries(Object.entries(recs).map(([id, r]) => [id, r.d === undefined ? r : { ...r, d: filledDetails(r.d) }]))]))
});

const pad = (n) => String(n).padStart(2, '0');
const utc = (y, m, d) => new Date(Date.UTC(y, m, d));
const DAY = 86400000;

export const kindOf = (key) => (/^\d{4}-W\d{2}$/.test(key) ? 'week' : /^\d{4}-(0[1-9]|1[0-2])$/.test(key) ? 'month' : /^\d{4}$/.test(key) ? 'year' : '');

/** segunda-feira da semana (chave ISO) */
export function weekStart(key) {
  const [y, w] = key.split('-W').map(Number);
  const jan4 = utc(y, 0, 4);
  return new Date(jan4.getTime() + ((w - 1) * 7 - ((jan4.getUTCDay() + 6) % 7)) * DAY);
}
/** chave da data: dia local → semana, mês ou ano */
export function keyFor(kind, date = new Date()) {
  const [y, m, d] = [date.getFullYear(), date.getMonth(), date.getDate()];
  if (kind === 'year') return String(y);
  if (kind === 'month') return `${y}-${pad(m + 1)}`;
  // semana ISO: a do dia de quinta-feira
  const day = utc(y, m, d);
  const thu = new Date(day.getTime() + (3 - ((day.getUTCDay() + 6) % 7)) * DAY);
  const week = 1 + Math.floor((thu - utc(thu.getUTCFullYear(), 0, 1)) / (7 * DAY));
  return `${thu.getUTCFullYear()}-W${pad(week)}`;
}
/** mês a que a semana pertence (o da quinta-feira: onde está a maior parte dela) */
export function monthOfWeek(key) {
  const thu = new Date(weekStart(key).getTime() + 3 * DAY);
  return `${thu.getUTCFullYear()}-${pad(thu.getUTCMonth() + 1)}`;
}
export function weeksOfMonth(month) {
  const [y, m] = month.split('-').map(Number);
  const out = [];
  for (let d = 1; d <= 31; d += 7) {
    const k = keyFor('week', new Date(y, m - 1, d));
    if (monthOfWeek(k) === month && !out.includes(k)) out.push(k);
  }
  const last = keyFor('week', new Date(y, m, 0));
  if (monthOfWeek(last) === month && !out.includes(last)) out.push(last);
  const first = keyFor('week', new Date(y, m - 1, 4));
  if (!out.includes(first)) out.unshift(first);
  return out.sort();
}

export function dateLabel(key, short = false) {
  const kind = kindOf(key);
  if (kind === 'year') return key;
  if (kind === 'month') {
    const [y, m] = key.split('-').map(Number);
    const name = tx(MONTHS[m - 1]);
    return short ? name.slice(0, 3) : tx('{m} de {y}', { m: name.charAt(0).toUpperCase() + name.slice(1), y });
  }
  if (kind === 'week') {
    const a = weekStart(key);
    const b = new Date(a.getTime() + 6 * DAY);
    const mon = (d) => tx(MONTHS[d.getUTCMonth()]).slice(0, 3);
    const range = a.getUTCMonth() === b.getUTCMonth() ? tx('{a} a {b}', { a: a.getUTCDate(), b: `${b.getUTCDate()} ${mon(b)}` }) : tx('{a} a {b}', { a: `${a.getUTCDate()} ${mon(a)}`, b: `${b.getUTCDate()} ${mon(b)}` });
    return short ? range : tx('{m} de {y}', { m: range, y: b.getUTCFullYear() });
  }
  return tx('Geral');
}

/** de onde vêm os dados da data: as próprias ('own'), a soma das partes ('sum') ou nada ('') */
export function sourceOf(m, key) {
  if (!key) return 'own';
  if (m.dates[key]) return 'own';
  return partsOf(m, key).length ? 'sum' : '';
}
function partsOf(m, key) {
  const kind = kindOf(key);
  const all = Object.keys(m.dates);
  if (kind === 'month') return all.filter((k) => kindOf(k) === 'week' && monthOfWeek(k) === key);
  if (kind === 'year') {
    const months = new Set(all.filter((k) => kindOf(k) === 'month' && k.startsWith(`${key}-`)));
    all.forEach((k) => kindOf(k) === 'week' && monthOfWeek(k).startsWith(`${key}-`) && months.add(monthOfWeek(k)));
    return [...months].sort();
  }
  return [];
}

/** o item aparece com estes dados? (extra: item que só existe nas datas em que foi posto) */
const shows = (it, recs) => {
  const r = recs && recs[it.id];
  return it.extra ? Boolean(r) && !r.off : !(r && r.off);
};

/** dados da data: { [id]: { v, d, off } } (ou null, se não tiver nada) */
export function recordsAt(m, key) {
  if (m.dates[key]) return m.dates[key];
  const parts = partsOf(m, key).map((k) => recordsAt(m, k));
  if (!parts.length) return null;
  const mean = /%/.test(m.suffix || '');
  const out = {};
  m.items.forEach((it) => {
    const on = parts.filter((p) => shows(it, p));
    if (!on.length) {
      if (!it.extra) out[it.id] = { v: 0, off: true };
      return;
    }
    const sum = on.reduce((t, p) => t + (p[it.id] ? Number(p[it.id].v) || 0 : 0), 0);
    out[it.id] = { v: +(mean ? sum / on.length : sum).toFixed(6) };
  });
  return out;
}

const PIC = ['img', 'ratio', 'zoom', 'px', 'py'];
const picOf = (x) => Object.fromEntries(PIC.map((k) => [k, x[k]]));

/** o gráfico como ele é na data que está na tela */
export function viewChart(m) {
  if (!m.date) return { ...m, items: m.items.filter((it) => !it.extra) };
  const recs = recordsAt(m, m.date) || {};
  return {
    ...m,
    items: m.items
      .filter((it) => shows(it, recs))
      .map((it) => {
        const r = recs[it.id] || {};
        return { ...it, ...(r.img ? picOf(r) : {}), value: Number(r.v) || 0, detail: r.d !== undefined ? r.d : it.detail, ownPic: Boolean(r.img) };
      })
  };
}
/** itens de todas as datas que foram tirados desta */
export const hiddenItems = (m) => {
  const recs = m.date ? recordsAt(m, m.date) : null;
  return recs ? m.items.filter((it) => !it.extra && !shows(it, recs)) : [];
};

const withRecord = (m, id, rec) => {
  const recs = recordsAt(m, m.date) || {};
  return { ...m, dates: { ...m.dates, [m.date]: { ...recs, [id]: { v: 0, ...recs[id], ...rec } } } };
};

/** muda um item na data que está na tela; devolve o modelo novo */
export function patchItem(m, id, patch) {
  const it = m.items.find((x) => x.id === id);
  if (!it) return m;
  const toBase = (x) => ({ ...m, items: m.items.map((y) => (y.id === id ? { ...y, ...x } : y)) });
  if (!m.date) return toBase(patch);
  const own = Boolean((((recordsAt(m, m.date) || {})[id]) || {}).img); // já tem foto só desta data
  const base = {};
  const rec = {};
  Object.entries(patch).forEach(([k, v]) => {
    if (k === 'value') rec.v = v;
    else if (k === 'detail') rec.d = v;
    else if (!PIC.includes(k)) base[k] = v;
    else if (patch.img ? it.img : own) rec[k] = patch.img === '' ? undefined : v; // trocou a foto: só nesta data; tirou: volta a de sempre
    else base[k] = v; // primeira foto do item, ou ajuste da foto de sempre: vale em todas as datas
  });
  if (patch.img === '' && own) PIC.forEach((k) => (rec[k] = undefined));
  const next = Object.keys(base).length ? toBase(base) : m;
  return Object.keys(rec).length ? withRecord(next, id, rec) : next;
}

/**
 * O que o item novo herda dos que já estão na tela: só o que for IGUAL em todos (nome do
 * item, título de cada detalhe e foto). Vem a mesma quantidade de detalhes do último, com
 * o texto em branco; título que muda de um item para outro também vem em branco.
 */
export function inherited(items) {
  const last = items[items.length - 1];
  if (!last) return { detail: [] };
  const name = (t) => String(t || '').trim().toLowerCase();
  const everyone = (t) => items.every((it) => toDetails(it.detail).some((x) => name(x.t) === name(t)));
  const label = items.length > 1 && name(last.label) && items.every((it) => name(it.label) === name(last.label)) ? last.label : '';
  return {
    ...(label ? { label } : {}),
    detail: toDetails(last.detail).map((x) => ({ t: name(x.t) && everyone(x.t) ? x.t : '', d: '' })),
    ...(last.img && items.every((it) => it.img === last.img) ? picOf(last) : {})
  };
}

/** item novo: com uma data na tela, ele é só dela */
export function addItem(m, item) {
  if (!m.date) return { ...m, items: [...m.items, item] };
  return withRecord({ ...m, items: [...m.items, { ...item, extra: true }] }, item.id, { v: item.value, d: item.detail });
}
/** com uma data na tela, tira só dela; no Geral, tira de todas */
export function removeItem(m, id) {
  const gone = (x) => ({ ...x, items: x.items.filter((it) => it.id !== id) });
  if (!m.date) return gone(m);
  const it = m.items.find((x) => x.id === id);
  if (!it) return m;
  if (!it.extra) return withRecord(m, id, { off: true });
  const next = withRecord(m, id, {});
  const recs = { ...next.dates[m.date] };
  delete recs[id];
  next.dates = { ...next.dates, [m.date]: recs };
  return Object.values(next.dates).some((r) => r[id]) ? next : gone(next);
}
export const restoreItem = (m, id) => withRecord(m, id, { off: false });
/** item de uma data só passa a existir em todas */
export const shareItem = (m, id) => ({ ...m, items: m.items.map((it) => (it.id === id ? { ...it, extra: false } : it)) });

/** linhas coladas/lidas viram os dados da data na tela; itens com o mesmo nome são reaproveitados */
export function putRows(m, rows, makeItem) {
  const free = [...m.items];
  const name = (t) => String(t).trim().toLowerCase();
  const take = (label) => {
    const i = free.findIndex((it) => name(it.label) === name(label) && (m.date || !it.extra));
    return i < 0 ? null : free.splice(i, 1)[0];
  };
  if (!m.date) {
    const items = rows.map((r, i) => ({ ...(take(r.label) || makeItem(r, i)), value: r.value, ...(r.detail ? { detail: r.detail } : {}) }));
    return { ...m, items: [...items, ...free.filter((it) => it.extra)] };
  }
  const recs = {};
  const added = [];
  rows.forEach((r, i) => {
    const it = take(r.label) || makeItem(r, m.items.length + i);
    if (!m.items.includes(it)) added.push({ ...it, extra: true });
    recs[it.id] = { ...((m.dates[m.date] || {})[it.id] || {}), v: r.value, ...(r.detail ? { d: r.detail } : {}), off: false };
  });
  free.forEach((it) => !it.extra && (recs[it.id] = { v: 0, off: true }));
  return { ...m, items: [...m.items, ...added], dates: { ...m.dates, [m.date]: recs } };
}

/** apaga os dados da data (volta para a soma das partes, se tiver) */
export function clearDate(m, key) {
  const dates = { ...m.dates };
  delete dates[key];
  return { ...m, dates };
}

/** datas com dados próprios, da mais nova para a mais antiga (para "copiar de…") */
const orderOf = (k) => (kindOf(k) === 'week' ? weekStart(k).getTime() : kindOf(k) === 'month' ? Date.UTC(Number(k.slice(0, 4)), Number(k.slice(5)) - 1, 1) : Date.UTC(Number(k), 0, 1));
export const datesOf = (m, kind) =>
  Object.keys(m.dates)
    .filter((k) => !kind || kindOf(k) === kind)
    .sort((a, b) => orderOf(b) - orderOf(a));

/** copia os dados (valores, detalhes e quais itens) de outra data para esta; '' = Geral */
export function copyDate(m, from) {
  const src = from ? recordsAt(m, from) : Object.fromEntries(m.items.filter((it) => !it.extra).map((it) => [it.id, { v: it.value, d: it.detail }]));
  if (!src || !m.date) return m;
  const mine = m.dates[m.date] || {};
  return {
    ...m,
    dates: {
      ...m.dates,
      [m.date]: Object.fromEntries(
        Object.entries(src).map(([id, r]) => [id, { v: r.v || 0, off: Boolean(r.off), ...(r.d !== undefined ? { d: r.d } : {}), ...(mine[id] && mine[id].img ? picOf(mine[id]) : {}) }])
      )
    }
  };
}

/** confere o que veio guardado (cleanPic: a mesma conferência das fotos dos itens) */
export function normalizeDates(dates, items, cleanPic) {
  const ids = new Set(items.map((it) => it.id));
  const out = {};
  Object.entries(dates && typeof dates === 'object' ? dates : {}).forEach(([key, recs]) => {
    if (!kindOf(key) || !recs || typeof recs !== 'object') return;
    out[key] = Object.fromEntries(
      Object.entries(recs)
        .filter(([id, r]) => ids.has(id) && r && typeof r === 'object')
        .map(([id, r]) => {
          const pic = r.img ? cleanPic(r) : null;
          return [id, { v: Number(r.v) || 0, ...(r.off ? { off: true } : {}), ...(r.d !== undefined ? { d: toDetails(r.d) } : {}), ...(pic && pic.img ? pic : {}) }];
        })
    );
  });
  return out;
}
