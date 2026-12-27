// =========================================================
// MESMO GRÁFICO EM VÁRIAS NOTAS
// Cada gráfico tem um código (cid) e um nome. Colocar em outra nota copia o
// bloco com o mesmo cid; qualquer mudança é gravada em todos os lugares onde
// ele está. Só o tamanho e a posição na nota (placeOf) são de cada lugar.
//   rev = quando mudou pela última vez (o mais novo vale)
// =========================================================
import { chartFigureHtml, decodeChart, encodeChart, placeOf } from './chartCore.js';
import { tx } from '../../i18n/index.jsx';

const FIGURE = /<figure\b[^>]*\bdata-chart="([^"]*)"[^>]*>[\s\S]*?<\/figure>/g;
// como o cid aparece no texto guardado (procura rápida, sem abrir gráfico por gráfico)
const mark = (cid) => encodeURIComponent(`"cid":"${cid}"`);

export const newCid = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** cada texto com gráficos: a nota e as páginas dela (as trancadas ficam de fora) */
const textsOf = (notes) =>
  notes.flatMap((n) =>
    n._locked
      ? []
      : [{ noteId: n.id, pageId: null, title: n.title || tx('Sem título'), html: n.content || '' }, ...Object.values(n.pages || {}).map((p) => ({ noteId: n.id, pageId: p.id, title: `${n.title || 'Sem título'} / ${p.title || 'Página'}`, html: p.content || '' }))].filter((t) => t.html.includes('data-chart="'))
  );

export const chartName = (m) => (m.name || m.title || 'Gráfico').trim() || 'Gráfico';

/** todos os gráficos das notas, um por cid: [{ model, name, places: [título da nota…], noteId, pageId, index }] */
export function listCharts(notes) {
  const out = [];
  const byCid = new Map();
  textsOf(notes).forEach((t) => {
    [...t.html.matchAll(FIGURE)].forEach((f, index) => {
      const model = decodeChart(f[1]);
      if (!model) return;
      const known = model.cid && byCid.get(model.cid);
      if (known) {
        if (!known.places.includes(t.title)) known.places.push(t.title);
        if (model.rev > known.model.rev) known.model = model;
        return;
      }
      const item = { model, places: [t.title], noteId: t.noteId, pageId: t.pageId, index };
      out.push(item);
      if (model.cid) byCid.set(model.cid, item);
    });
  });
  return out.map((c) => ({ ...c, name: chartName(c.model) }));
}

/** nome que nenhum outro gráfico usa: "Vendas", "Vendas 2"… (quem ainda não tem código não reservou nome) */
export function freeName(want, charts, cid = '') {
  const used = new Set(charts.filter((c) => c.model.cid && c.model.cid !== cid).map((c) => c.name.toLowerCase()));
  const base = String(want || '').trim().slice(0, 70) || 'Gráfico';
  if (!used.has(base.toLowerCase())) return base;
  for (let i = 2; ; i += 1) if (!used.has(`${base} ${i}`.toLowerCase())) return `${base} ${i}`;
}

/** dá código ao gráfico (se ainda não tiver), nome (o título dele) e marca a hora da mudança */
export function stampChart(m, notes) {
  const cid = m.cid || newCid();
  return { ...m, cid, name: freeName(m.title, listCharts(notes), cid), rev: Date.now() };
}

/** troca, num texto, os blocos deste gráfico pelo modelo novo (clean: a limpeza do HTML das notas) */
export function replaceInHtml(html, model, clean = (x) => x) {
  if (!model.cid || !html || !html.includes(mark(model.cid))) return html;
  return html.replace(FIGURE, (whole, data) => {
    if (!data.includes(mark(model.cid))) return whole;
    const old = decodeChart(data);
    if (!old || old.cid !== model.cid) return whole;
    return clean(chartFigureHtml({ ...model, ...placeOf(old) }));
  });
}

/** notas com o gráfico atualizado em todo lugar, menos em `except` ({ noteId, pageId }: o texto que já está sendo salvo) */
export function syncInNotes(notes, model, except, clean, now) {
  return notes.map((n) => {
    if (n._locked) return n;
    const skip = (pageId) => except && except.noteId === n.id && (except.pageId || null) === pageId;
    const content = skip(null) ? n.content : replaceInHtml(n.content, model, clean);
    let pages = n.pages;
    Object.values(n.pages || {}).forEach((p) => {
      const next = skip(p.id) ? p.content : replaceInHtml(p.content, model, clean);
      if (next !== p.content) pages = { ...pages, [p.id]: { ...p, content: next, updatedAt: now } };
    });
    return content === n.content && pages === n.pages ? n : { ...n, content, ...(pages ? { pages } : {}), updatedAt: now };
  });
}

/** gráfico antigo, ainda sem código: grava o código (model) no original, que é o de número c.index do texto dele */
export function adoptInNotes(notes, c, model) {
  const put = (html) => {
    let k = -1;
    return (html || '').replace(FIGURE, (whole, data) => {
      k += 1;
      return k === c.index ? whole.replace(`data-chart="${data}"`, `data-chart="${encodeChart({ ...model, ...placeOf(decodeChart(data) || {}) })}"`) : whole;
    });
  };
  return notes.map((n) => {
    if (n.id !== c.noteId || n._locked) return n;
    if (!c.pageId) return { ...n, content: put(n.content) };
    const p = n.pages && n.pages[c.pageId];
    return p ? { ...n, pages: { ...n.pages, [p.id]: { ...p, content: put(p.content) } } } : n;
  });
}

/** a versão mais nova deste gráfico (ex.: a nota estava trancada quando ele mudou), ou null */
export function newerChart(m, notes) {
  if (!m.cid) return null;
  let best = null;
  textsOf(notes).forEach((t) => {
    if (!t.html.includes(mark(m.cid))) return;
    [...t.html.matchAll(FIGURE)].forEach((f) => {
      if (!f[1].includes(mark(m.cid))) return;
      const c = decodeChart(f[1]);
      if (c && c.cid === m.cid && c.rev > (best || m).rev) best = c;
    });
  });
  return best && { ...best, ...placeOf(m) };
}
