// =========================================================
// IMPORTAR / EXPORTAR NOTAS — MODELO NEUTRO
// O HTML de cada nota vira uma lista de blocos simples; todos os
// formatos (PDF, DOCX, EPUB, HTML, TXT) são gerados a partir dele,
// então saem iguais entre si.
//
// Bloco:
//   { t: 'h', level 1-6, runs, align }        título
//   { t: 'p', runs, align }                   parágrafo
//   { t: 'list', ordered, items: [{ runs, checked: null|true|false, sub: [blocos] }] }
//   { t: 'quote', blocks }                    citação
//   { t: 'code', text }                       bloco de código
//   { t: 'hr' }                               linha divisória
//   { t: 'img', src, width (10-100), align, caption }
// Trecho (run): { text, b, i, u, s, code, href, note, color, bg } ou { br: true }
//   ou { text: '', fn: 'mensagem do balão' } (nota de rodapé)
// =========================================================
import { pagesIn } from '../store.js';
import { getLocale } from '../../../i18n/index.jsx';

// ---------- Cores (rgb, rgba, nomes) → { hex, a } ----------
let colorCtx = null;
export function parseColor(css) {
  if (!css || css === 'transparent' || css === 'inherit' || css === 'initial') return null;
  if (!colorCtx) colorCtx = document.createElement('canvas').getContext('2d');
  colorCtx.fillStyle = '#000001';
  colorCtx.fillStyle = css;
  const v = colorCtx.fillStyle;
  if (v === '#000001') return null;
  if (v.startsWith('#')) return { hex: v, a: 1 };
  const m = /rgba?\(([^)]+)\)/.exec(v);
  if (!m) return null;
  const [r, g, b, a = 1] = m[1].split(',').map((x) => parseFloat(x));
  if (a === 0) return null;
  const hex = `#${[r, g, b].map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`;
  return { hex, a };
}
// cor com transparência "pintada" sobre o branco (para papel)
export function onWhite(c) {
  if (!c) return null;
  if (c.a >= 1) return c.hex;
  const n = parseInt(c.hex.slice(1), 16);
  const mix = (v) => Math.round(v * c.a + 255 * (1 - c.a));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => mix(v).toString(16).padStart(2, '0')).join('')}`;
}

const BLOCK_TAGS = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'BLOCKQUOTE', 'PRE', 'HR', 'FIGURE', 'TABLE', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'MAIN', 'ASIDE', 'NAV', 'DL']);
const alignOf = (el) => {
  const a = ((el.style && el.style.textAlign) || el.getAttribute('align') || '').toLowerCase();
  return a === 'center' || a === 'right' || a === 'justify' ? a : null;
};
const cleanText = (s) => s.replace(/[​﻿]/g, '');

// ---------- Trechos de texto com estilo ----------
function inlineRuns(node, style, out, onBlock) {
  for (const n of node.childNodes) {
    if (n.nodeType === 3) {
      const text = cleanText(n.nodeValue.replace(/\s+/g, ' '));
      if (text) out.push({ ...style, text });
      continue;
    }
    if (n.nodeType !== 1) continue;
    const tag = n.tagName;
    if (tag === 'BR') {
      out.push({ br: true });
      continue;
    }
    if (tag === 'IMG' || tag === 'FIGURE') {
      onBlock(n); // foto no meio do texto: vira um bloco próprio
      continue;
    }
    if (tag === 'SCRIPT' || tag === 'STYLE') continue;
    const s = { ...style };
    if (tag === 'B' || tag === 'STRONG') s.b = true;
    if (tag === 'I' || tag === 'EM') s.i = true;
    if (tag === 'U' || tag === 'INS') s.u = true;
    if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL') s.s = true;
    if (tag === 'CODE' || tag === 'KBD' || tag === 'SAMP') s.code = true;
    if (tag === 'MARK') s.bg = s.bg || { hex: '#fde68a', a: 1 };
    if (tag === 'FONT' && n.getAttribute('color')) s.color = parseColor(n.getAttribute('color')) || s.color;
    if (n.style) {
      const fw = n.style.fontWeight;
      if (fw === 'bold' || parseInt(fw, 10) >= 600) s.b = true;
      if (n.style.fontStyle === 'italic') s.i = true;
      const deco = `${n.style.textDecoration} ${n.style.textDecorationLine}`;
      if (/underline/.test(deco)) s.u = true;
      if (/line-through/.test(deco)) s.s = true;
      if (n.style.color) s.color = parseColor(n.style.color) || s.color;
      if (n.style.backgroundColor) s.bg = parseColor(n.style.backgroundColor) || s.bg;
    }
    if (tag === 'A') {
      if (n.classList.contains('wikilink') && n.dataset.id) s.note = n.dataset.id;
      else if (n.classList.contains('pagelink') && n.dataset.page) s.page = n.dataset.page;
      else if (n.getAttribute('href') && !/^javascript:/i.test(n.getAttribute('href'))) s.href = n.getAttribute('href');
    }
    if (BLOCK_TAGS.has(tag)) {
      onBlock(n);
      continue;
    }
    inlineRuns(n, s, out, onBlock);
    // 🎈 balão: a mensagem vira nota de rodapé no fim do trecho (no PDF)
    if (n.classList && n.classList.contains('nr-balloon')) {
      const msg = (n.getAttribute('data-msg') || '').trim();
      if (msg) out.push({ text: '', fn: msg });
    }
  }
  return out;
}
// tira espaços sobrando no começo/fim e junta trechos iguais
function tidy(runs) {
  const out = [];
  runs.forEach((r) => {
    const last = out[out.length - 1];
    if (!r.br && last && !last.br && JSON.stringify({ ...last, text: '' }) === JSON.stringify({ ...r, text: '' })) last.text += r.text;
    else out.push({ ...r });
  });
  const blank = (r) => !r.fn && !r.text.trim();
  while (out.length && !out[0].br && blank(out[0])) out.shift();
  while (out.length && (out[out.length - 1].br || blank(out[out.length - 1]))) out.pop();
  if (out.length && !out[0].br) out[0].text = out[0].text.replace(/^\s+/, '');
  if (out.length && !out[out.length - 1].br) out[out.length - 1].text = out[out.length - 1].text.replace(/\s+$/, '');
  return out;
}
export const runsText = (runs) => (runs || []).map((r) => (r.br ? '\n' : r.text)).join('');

// ---------- Blocos ----------
function imgBlock(el) {
  const fig = el.tagName === 'FIGURE' ? el : null;
  const img = fig ? fig.querySelector('img') : el;
  if (!img || !img.getAttribute('src')) return null;
  const w = parseInt((fig || img).style.width, 10);
  const cap = fig && fig.querySelector('figcaption');
  const align = (fig && fig.dataset.align) || 'center';
  return {
    t: 'img',
    src: img.getAttribute('src'),
    width: w > 0 ? Math.min(100, w) : 100,
    align: align.startsWith('wrap-') ? align.slice(5) : align,
    caption: cap ? cleanText(cap.textContent).trim() : ''
  };
}

function listBlock(el) {
  const ordered = el.tagName === 'OL';
  const check = el.classList.contains('checklist');
  const items = [];
  for (const li of el.children) {
    if (li.tagName !== 'LI') continue;
    const sub = [];
    const runs = tidy(
      inlineRuns(li, {}, [], (n) => {
        if (n.tagName === 'UL' || n.tagName === 'OL') sub.push(listBlock(n));
        else sub.push(...blocksOf(n));
      })
    );
    const checked = check || li.hasAttribute('data-checked') ? li.getAttribute('data-checked') === 'true' : null;
    items.push({ runs, checked, sub });
  }
  return { t: 'list', ordered, items };
}

function blocksOf(el) {
  const tag = el.tagName;
  if (/^H[1-6]$/.test(tag)) return [{ t: 'h', level: +tag[1], runs: tidy(inlineRuns(el, {}, [], () => {})), align: alignOf(el) }];
  if (tag === 'UL' || tag === 'OL') return [listBlock(el)];
  if (tag === 'BLOCKQUOTE') return [{ t: 'quote', blocks: containerBlocks(el) }];
  if (tag === 'PRE') return [{ t: 'code', text: cleanText(el.textContent).replace(/\n$/, '') }];
  if (tag === 'HR') return [{ t: 'hr' }];
  if (tag === 'FIGURE' || tag === 'IMG') {
    const b = imgBlock(el);
    return b ? [b] : [];
  }
  if (tag === 'TABLE') {
    // tabela: uma linha por parágrafo, células separadas por " | "
    return [...el.querySelectorAll('tr')].map((tr) => ({
      t: 'p',
      runs: [{ text: [...tr.children].map((c) => cleanText(c.textContent).trim()).join('  |  '), b: tr.querySelector('th') ? true : undefined }]
    }));
  }
  return containerBlocks(el, alignOf(el));
}

// Filhos de um contêiner: texto solto vira parágrafo; blocos ficam como estão
function containerBlocks(el, align = null) {
  const out = [];
  let runs = [];
  const flush = () => {
    const r = tidy(runs);
    if (r.length) out.push({ t: 'p', runs: r, align });
    runs = [];
  };
  const tag = el.tagName;
  // parágrafo: só o texto (as fotos dentro viram blocos depois dele)
  if (tag === 'P') {
    const after = [];
    const r = tidy(inlineRuns(el, {}, [], (n) => after.push(...blocksOf(n))));
    if (r.length) out.push({ t: 'p', runs: r, align: alignOf(el) || align });
    return [...out, ...after];
  }
  for (const n of el.childNodes) {
    if (n.nodeType === 1 && (BLOCK_TAGS.has(n.tagName) || n.tagName === 'IMG')) {
      flush();
      out.push(...blocksOf(n));
    } else if (n.nodeType === 1) {
      inlineRuns({ childNodes: [n] }, {}, runs, (b) => {
        flush();
        out.push(...blocksOf(b));
      });
    } else if (n.nodeType === 3) {
      const text = cleanText(n.nodeValue.replace(/\s+/g, ' '));
      if (text.trim() || runs.length) runs.push({ text });
    }
  }
  flush();
  return out;
}

export function htmlToBlocks(html) {
  const doc = new DOMParser().parseFromString(`<div id="r">${html || ''}</div>`, 'text/html');
  return containerBlocks(doc.getElementById('r'));
}

// ---------- Ordem das pastas e notas (a mesma do ✏️) ----------
const NO_ORDER = 1e12;
const byTitle = (a, b) => (a.title || a.name || '').localeCompare(b.title || b.name || '', 'pt-BR');
const sortItems = (a, b) => (typeof a.order === 'number' ? a.order : NO_ORDER) - (typeof b.order === 'number' ? b.order : NO_ORDER) || byTitle(a, b);
const mixKey = (it) => (typeof it.item.pos === 'number' ? it.item.pos : (it.kind === 'folder' ? 0 : NO_ORDER) + (typeof it.item.order === 'number' ? it.item.order : NO_ORDER / 2));
const sortMixed = (a, b) => mixKey(a) - mixKey(b) || byTitle(a.item, b.item);

/**
 * Árvore do que vai ser exportado.
 * scope: { kind: 'note', id } | { kind: 'folder', id, sub: true } | { kind: 'all' }
 * Devolve { title, nodes } — nodes: [{ type: 'folder', folder, children } | { type: 'note', note }]
 */
export function collectScope(store, scope) {
  const { notes, folders } = store;
  const folderIds = new Set(folders.map((f) => f.id));
  const parentOf = (f) => (f.parentId && folderIds.has(f.parentId) ? f.parentId : null);
  const folderOfNote = (n) => (n.folderId && folderIds.has(n.folderId) ? n.folderId : null);
  const mixed = (pid) =>
    [
      ...folders.filter((f) => parentOf(f) === pid).sort(sortItems).map((item) => ({ kind: 'folder', item })),
      ...notes.filter((n) => folderOfNote(n) === pid).sort(sortItems).map((item) => ({ kind: 'note', item }))
    ].sort(sortMixed);
  const build = (pid, withSub = true) =>
    mixed(pid)
      .map((x) =>
        x.kind === 'note'
          ? { type: 'note', note: x.item }
          : withSub
            ? { type: 'folder', folder: x.item, children: build(x.item.id) }
            : null
      )
      .filter((n) => n && (n.type === 'note' || n.children.length));
  // só a página (+Pag) que está aberta na tela
  if (scope.kind === 'page') {
    const n = store.byId.get(scope.id);
    const pg = n && n.pages && n.pages[scope.pageId];
    if (!pg) return { title: 'Página', nodes: [] };
    const asNote = { ...n, id: `${n.id}__${pg.id}`, title: pg.title || 'Página', content: pg.content || '', pages: null, cover: null };
    return { title: pg.title || 'Página', nodes: [{ type: 'note', note: asNote }] };
  }
  if (scope.kind === 'note') {
    const n = store.byId.get(scope.id);
    return { title: n ? n.title || 'Sem título' : 'Nota', nodes: n ? [{ type: 'note', note: n }] : [] };
  }
  if (scope.kind === 'folder') {
    const f = folders.find((x) => x.id === scope.id);
    return { title: f ? f.name : 'Pasta', nodes: build(scope.id, scope.sub !== false) };
  }
  return { title: 'Minhas notas', nodes: build(null) };
}
export const countNotes = (nodes) => nodes.reduce((n, x) => n + (x.type === 'note' ? 1 : countNotes(x.children)), 0);
export const countFolders = (nodes) => nodes.reduce((n, x) => n + (x.type === 'folder' ? 1 + countFolders(x.children) : 0), 0);

/** Conteúdo completo de uma nota: o texto e as páginas (+Pag) dela, na ordem em que aparecem. */
export function noteSections(note, { pages = true } = {}) {
  const out = [{ title: null, blocks: htmlToBlocks(note.content) }];
  if (!pages || !note.pages) return out;
  const all = note.pages;
  const order = [...pagesIn(note.content), ...Object.keys(all)].filter((id, i, arr) => all[id] && arr.indexOf(id) === i);
  order.forEach((id) => out.push({ title: all[id].title || 'Página', pageId: id, blocks: htmlToBlocks(all[id].content) }));
  return out;
}

/** Percorre a árvore na ordem de leitura: cb({ type, node, depth, path }) */
export function walk(nodes, cb, depth = 0, path = []) {
  nodes.forEach((n) => {
    if (n.type === 'folder') {
      cb({ type: 'folder', folder: n.folder, depth, path });
      walk(n.children, cb, depth + 1, [...path, n.folder.name]);
    } else cb({ type: 'note', note: n.note, depth, path });
  });
}

// ---------- Nomes de arquivo ----------
export const safeName = (s, fallback = 'nota') =>
  (String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || fallback).replace(/\.+$/, '');
export const stamp = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const formatDate = (iso) => {
  try {
    return new Date(iso).toLocaleDateString(getLocale(), { day: '2-digit', month: 'long', year: 'numeric' });
  } catch {
    return '';
  }
};

// ---------- Imagens (data URL / blob) ----------
export async function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
/** Converte qualquer imagem para JPEG ou PNG (os formatos que todo programa aceita). */
export async function imageToStandard(src, { max = 1600, prefer = 'auto' } = {}) {
  const img = await loadImage(src);
  if (!img || !img.naturalWidth) return null;
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * k));
  const h = Math.max(1, Math.round(img.naturalHeight * k));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  // PNG só quando a imagem é PNG (pode ter transparência); o resto vira JPEG
  const png = prefer === 'png' || (prefer === 'auto' && /^data:image\/(png|gif|svg)/.test(src));
  if (!png) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(img, 0, 0, w, h);
  const dataUrl = c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.88);
  return { dataUrl, w, h, type: png ? 'png' : 'jpeg', base64: dataUrl.split(',')[1] };
}
