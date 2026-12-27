// =========================================================
// EXPORTAR NOTAS — TXT, HTML, DOCX, EPUB (e ZIP com as pastas)
// O PDF fica em pdf.js. Todos usam o "plano" (buildPlan): a lista de
// pastas e notas na ordem de leitura, cada nota já convertida em blocos.
// =========================================================
import JSZip from 'jszip';
import { tx } from '../../../i18n/index.jsx';
import { collectScope, formatDate, imageToStandard, noteSections, onWhite, runsText, safeName, stamp, walk } from './model.js';

// ---------- Plano do documento ----------
export function buildPlan(tree, opts) {
  const entries = [];
  walk(tree.nodes, ({ type, folder, note, depth, path }) => {
    if (type === 'folder') entries.push({ kind: 'folder', id: folder.id, title: folder.name || 'Pasta', level: depth + 1, path });
    else
      entries.push({
        kind: 'note',
        id: note.id,
        note,
        title: `${opts.emoji && note.emoji ? `${note.emoji} ` : ''}${note.title || tx('Sem título')}`,
        level: depth + 1,
        path,
        sections: noteSections(note, { pages: opts.pages })
      });
  });
  return {
    title: (opts.title || '').trim() || tree.title,
    author: (opts.author || '').trim(),
    entries,
    noteIds: new Set(entries.filter((e) => e.kind === 'note').map((e) => e.id)),
    pageIds: new Set(entries.flatMap((e) => (e.kind === 'note' ? e.sections.filter((s) => s.pageId).map((s) => s.pageId) : [])))
  };
}
const metaLine = (note) => {
  const parts = [];
  if (note.tags && note.tags.length) parts.push(note.tags.map((t) => `#${t}`).join(' '));
  if (note.createdAt) parts.push(tx('criada em {v1}', { v1: formatDate(note.createdAt) }));
  if (note.updatedAt && note.updatedAt !== note.createdAt) parts.push(tx('editada em {v1}', { v1: formatDate(note.updatedAt) }));
  return parts.join(' · ');
};
export const notesOf = (plan) => plan.entries.filter((e) => e.kind === 'note');
const imgCount = (blocks) => blocks.reduce((n, b) => n + (b.t === 'img' ? 1 : b.t === 'quote' ? imgCount(b.blocks) : b.t === 'list' ? b.items.reduce((m, it) => m + imgCount(it.sub), 0) : 0), 0);

// Mapa que vai escondido no DOCX/EPUB para a importação refazer as pastas
export function orbeManifest(plan, opts, keyOf) {
  return {
    app: 'ORBE-G',
    version: 1,
    meta: Boolean(opts.meta),
    entries: plan.entries.map((e) => ({
      key: keyOf(e),
      kind: e.kind,
      title: e.kind === 'note' ? e.note.title || tx('Sem título') : e.title,
      path: e.path,
      emoji: e.kind === 'note' ? e.note.emoji || null : null,
      tags: e.kind === 'note' ? e.note.tags || [] : []
    }))
  };
}

// =========================================================
// TXT
// =========================================================
function wrapLine(line, width, indent = '') {
  if (!width || line.length + indent.length <= width) return indent + line;
  const words = line.split(' ');
  const out = [];
  let cur = '';
  words.forEach((w) => {
    if ((indent + cur + (cur ? ' ' : '') + w).length > width && cur) {
      out.push(indent + cur);
      cur = w;
    } else cur += (cur ? ' ' : '') + w;
  });
  if (cur) out.push(indent + cur);
  return out.join('\n');
}
function runsToTxt(runs, ctx) {
  return (runs || [])
    .map((r) => {
      if (r.br) return '\n';
      if (r.href && r.href !== r.text && !/^#/.test(r.href)) return `${r.text} (${r.href})`;
      return r.text;
    })
    .join('');
}
function blocksToTxt(blocks, ctx, indent = '') {
  const W = ctx.wrap;
  const out = [];
  const para = (text, ind = indent, first = ind) =>
    text
      .split('\n')
      .map((l, i) => wrapLine(l, W, i === 0 ? first : ind))
      .join('\n');
  blocks.forEach((b) => {
    if (b.t === 'h') {
      const text = runsToTxt(b.runs, ctx);
      const lvl = b.level; // nível dentro da nota (as pastas já aparecem nos separadores)
      if (lvl <= 2) out.push(`${indent}${text.toUpperCase()}\n${indent}${(lvl === 1 ? '=' : '-').repeat(Math.min(text.length, W || 60) || 3)}`);
      else out.push(`${indent}${'#'.repeat(Math.min(6, lvl))} ${text}`);
    } else if (b.t === 'p') out.push(para(runsToTxt(b.runs, ctx)));
    else if (b.t === 'list') {
      const lines = [];
      b.items.forEach((it, i) => {
        const mark = it.checked === true ? '[x] ' : it.checked === false ? '[ ] ' : b.ordered ? `${i + 1}. ` : '• ';
        lines.push(para(runsToTxt(it.runs, ctx), indent + ' '.repeat(mark.length + 2), `${indent}  ${mark}`));
        if (it.sub.length) lines.push(blocksToTxt(it.sub, ctx, `${indent}    `));
      });
      out.push(lines.join('\n'));
    } else if (b.t === 'quote') out.push(blocksToTxt(b.blocks, ctx, '').split('\n').map((l) => `${indent}│ ${l}`).join('\n'));
    else if (b.t === 'code') out.push(b.text.split('\n').map((l) => `${indent}    ${l}`).join('\n'));
    else if (b.t === 'hr') out.push(`${indent}${'—'.repeat(Math.min(W || 40, 40))}`);
    else if (b.t === 'img' && ctx.images) out.push(`${indent}[Imagem${b.caption ? `: ${b.caption}` : ''}]`);
  });
  return out.join('\n\n');
}
export function exportTxt(plan, opts) {
  const o = opts.txt || {};
  const ctx = { wrap: +o.wrap || 0, images: opts.images, offset: 1 };
  const parts = [];
  const single = notesOf(plan).length === 1 && plan.entries.length === 1;
  if (!single) {
    parts.push(`${plan.title.toUpperCase()}\n${'='.repeat(Math.min(plan.title.length, 60))}${plan.author ? `\n${plan.author}` : ''}\n${formatDate(new Date().toISOString())}`);
    if (opts.toc) {
      const toc = plan.entries.map((e) => `${'  '.repeat(e.level - 1)}${e.kind === 'folder' ? '📁 ' : '• '}${e.title}`).join('\n');
      parts.push(`${tx('Sumário').toUpperCase()}\n-------\n${toc}`);
    }
  }
  plan.entries.forEach((e) => {
    if (e.kind === 'folder') {
      const bar = e.level === 1 ? '█' : '▌';
      parts.push(`\n${bar} ${[...e.path, e.title].join(' / ').toUpperCase()}`);
      return;
    }
    const head = `${e.title}\n${'─'.repeat(Math.min(Math.max(e.title.length, 3), ctx.wrap || 70))}`;
    const body = [head];
    if (opts.meta) {
      const m = metaLine(e.note);
      if (m) body.push(m);
    }
    e.sections.forEach((s, i) => {
      if (i > 0) body.push(`\n» ${s.title}`);
      const t = blocksToTxt(s.blocks, { ...ctx, offset: e.level });
      if (t) body.push(t);
    });
    parts.push(body.join('\n\n'));
  });
  let text = `${parts.join('\n\n\n')}\n`;
  if (o.lineEnd === 'crlf') text = text.replace(/\r?\n/g, '\r\n');
  return (o.bom ? '﻿' : '') + text;
}

// =========================================================
// HTML (também usado pelo EPUB, em XHTML)
// =========================================================
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function runsToHtml(runs, ctx) {
  return (runs || [])
    .map((r) => {
      if (r.br) return ctx.xhtml ? '<br/>' : '<br>';
      let h = esc(r.text);
      if (r.code) h = `<code>${h}</code>`;
      if (r.b) h = `<strong>${h}</strong>`;
      if (r.i) h = `<em>${h}</em>`;
      if (r.u) h = `<u>${h}</u>`;
      if (r.s) h = `<s>${h}</s>`;
      const st = [];
      if (r.color) st.push(`color:${r.color.hex}`);
      if (r.bg) st.push(`background-color:${ctx.paper ? onWhite(r.bg) : r.bg.a < 1 ? `rgba(${hexRgb(r.bg.hex)},${r.bg.a})` : r.bg.hex}`);
      if (st.length) h = `<span style="${st.join(';')}">${h}</span>`;
      const href = r.note ? ctx.linkNote(r.note) : r.page ? ctx.linkPage(r.page) : r.href || null;
      if (href) h = `<a href="${esc(href)}"${r.href && !r.href.startsWith('#') ? ' target="_blank" rel="noopener"' : ''}>${h}</a>`;
      return h;
    })
    .join('');
}
const hexRgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
};
export function blocksToHtml(blocks, ctx) {
  const br = ctx.xhtml ? '<hr/>' : '<hr>';
  return blocks
    .map((b) => {
      const al = b.align ? ` style="text-align:${b.align}"` : '';
      if (b.t === 'h') {
        const lvl = Math.min(6, b.level + ctx.offset);
        return `<h${lvl}${al}>${runsToHtml(b.runs, ctx)}</h${lvl}>`;
      }
      if (b.t === 'p') return `<p${al}>${runsToHtml(b.runs, ctx)}</p>`;
      if (b.t === 'list') {
        const check = b.items.some((it) => it.checked !== null);
        const tag = b.ordered && !check ? 'ol' : 'ul';
        const items = b.items
          .map((it) => {
            const box = it.checked === true ? '<span class="box on">☑</span> ' : it.checked === false ? '<span class="box">☐</span> ' : '';
            return `<li${it.checked === true ? ' class="done"' : ''}>${box}${runsToHtml(it.runs, ctx)}${it.sub.length ? blocksToHtml(it.sub, ctx) : ''}</li>`;
          })
          .join('');
        return `<${tag}${check ? ' class="checklist"' : ''}>${items}</${tag}>`;
      }
      if (b.t === 'quote') return `<blockquote>${blocksToHtml(b.blocks, ctx)}</blockquote>`;
      if (b.t === 'code') return `<pre><code>${esc(b.text)}</code></pre>`;
      if (b.t === 'hr') return br;
      if (b.t === 'img') {
        if (!ctx.images) return '';
        const src = ctx.imageSrc ? ctx.imageSrc(b.src) : b.src;
        if (!src) return '';
        const cap = b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : '';
        return `<figure class="img ${b.align || 'center'}" style="width:${b.width}%"><img src="${esc(src)}" alt="${esc(b.caption || 'imagem')}"${ctx.xhtml ? '/' : ''}>${cap}</figure>`;
      }
      return '';
    })
    .join('\n')
    .replace(/<\/figure>\n(?=<figure class="img row")/g, '</figure>'); // fotos lado a lado: sem espaço entre elas, senão a última não cabe
}

const HTML_THEMES = {
  light: { bg: '#ffffff', fg: '#1f2328', muted: '#6b7280', line: '#e5e7eb', accent: '#2563eb', code: '#f3f4f6', quote: '#4b5563' },
  dark: { bg: '#0f172a', fg: '#e2e8f0', muted: '#94a3b8', line: '#1e293b', accent: '#38bdf8', code: '#1e293b', quote: '#cbd5e1' },
  sepia: { bg: '#f8f1e3', fg: '#3b2f22', muted: '#7c6a55', line: '#e6d9bf', accent: '#9a5b1f', code: '#efe4cc', quote: '#5c4a36' }
};
const FONT_STACK = {
  serif: "Georgia, 'Iowan Old Style', 'Times New Roman', serif",
  sans: "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"
};
export function docCss(theme, font, width) {
  const t = HTML_THEMES[theme] || HTML_THEMES.light;
  const maxw = { narrow: '640px', normal: '780px', wide: '1040px' }[width] || '780px';
  return `
:root{color-scheme:${theme === 'dark' ? 'dark' : 'light'}}
*{box-sizing:border-box}
body{margin:0;background:${t.bg};color:${t.fg};font-family:${FONT_STACK[font] || FONT_STACK.serif};font-size:17px;line-height:1.7}
main{max-width:${maxw};margin:0 auto;padding:48px 24px 80px}
h1,h2,h3,h4,h5,h6{line-height:1.25;margin:1.6em 0 .5em}
h1{font-size:2em}h2{font-size:1.55em}h3{font-size:1.25em}h4,h5,h6{font-size:1.05em}
a{color:${t.accent}}
.doc-head{border-bottom:1px solid ${t.line};padding-bottom:18px;margin-bottom:28px}
.doc-head h1{margin:0 0 6px}.doc-head p{margin:0;color:${t.muted}}
nav.toc{border:1px solid ${t.line};border-radius:12px;padding:14px 22px;margin:0 0 36px}
nav.toc h2{margin:.2em 0 .4em;font-size:1.1em}
nav.toc ul{list-style:none;padding-left:1.1em;margin:0}nav.toc>ul{padding-left:0}
nav.toc li{margin:.2em 0}nav.toc .folder{font-weight:700}
section.folder>.folder-title{color:${t.muted};text-transform:uppercase;letter-spacing:.06em;font-size:.95em;border-bottom:1px solid ${t.line};padding-bottom:.3em}
article.note{margin:0 0 56px}
article.note>.note-title{margin-top:.2em}
.meta{color:${t.muted};font-size:.85em;margin:-.3em 0 1.2em}
.page-title{color:${t.muted}}
blockquote{margin:1em 0;padding:.2em 1.1em;border-left:4px solid ${t.line};color:${t.quote}}
pre{background:${t.code};padding:14px 16px;border-radius:10px;overflow:auto;font-size:.88em;line-height:1.5}
code{font-family:Consolas,'Cascadia Code',Menlo,monospace;background:${t.code};padding:.1em .35em;border-radius:5px;font-size:.9em}
pre code{background:none;padding:0}
ul.checklist{list-style:none;padding-left:.4em}ul.checklist li.done{color:${t.muted};text-decoration:line-through}
.box{display:inline-block;width:1.2em}
hr{border:none;border-top:1px solid ${t.line};margin:2em 0}
figure.img{margin:1.4em auto;max-width:100%}figure.img.left{margin-left:0}figure.img.right{margin-right:0}figure.img.row{display:inline-block;vertical-align:top;box-sizing:border-box;margin:.4em 0;padding:0 4px}
figure.img img{width:100%;height:auto;border-radius:10px;display:block}
figcaption{text-align:center;color:${t.muted};font-size:.88em;font-style:italic;margin-top:.5em}
img{max-width:100%}
@media print{body{background:#fff;color:#000}main{padding:0}article.note{break-before:page}}
`;
}

function htmlTocList(entries, linkFor) {
  // lista aninhada pelas pastas
  let html = '<ul>';
  let lvl = 1;
  entries.forEach((e, i) => {
    while (e.level > lvl) {
      html += '<ul>';
      lvl += 1;
    }
    while (e.level < lvl) {
      html += '</ul></li>';
      lvl -= 1;
    }
    const next = entries[i + 1];
    const label = e.kind === 'folder' ? `<span class="folder">📁 ${esc(e.title)}</span>` : `<a href="${esc(linkFor(e))}">${esc(e.title)}</a>`;
    html += `<li>${label}${next && next.level > e.level ? '' : '</li>'}`;
  });
  while (lvl > 1) {
    html += '</ul></li>';
    lvl -= 1;
  }
  return `${html}</ul>`;
}

export function exportHtml(plan, opts, { linkNoteOverride } = {}) {
  const o = opts.html || {};
  const notes = notesOf(plan);
  const single = notes.length === 1 && plan.entries.length === 1;
  const linkNote = linkNoteOverride || ((id) => (plan.noteIds.has(id) ? `#note-${id}` : null));
  const body = [];
  if (!single) {
    body.push(`<header class="doc-head"><h1>${esc(plan.title)}</h1><p>${[plan.author, formatDate(new Date().toISOString())].filter(Boolean).map(esc).join(' · ')}</p></header>`);
    if (opts.toc && plan.entries.length > 1) body.push(`<nav class="toc"><h2>${tx('Sumário')}</h2>${htmlTocList(plan.entries, (e) => `#note-${e.id}`)}</nav>`);
  }
  plan.entries.forEach((e) => {
    if (e.kind === 'folder') {
      const lvl = Math.min(6, e.level);
      body.push(`<section class="folder" data-orbe-folder="${esc([...e.path, e.title].join(' / '))}"><h${lvl} class="folder-title" id="folder-${e.id}">📁 ${esc(e.title)}</h${lvl}></section>`);
      return;
    }
    const lvl = single ? 1 : Math.min(6, e.level);
    const parts = [`<h${lvl} class="note-title">${esc(e.title)}</h${lvl}>`];
    if (opts.meta) {
      const m = metaLine(e.note);
      if (m) parts.push(`<p class="meta">${esc(m)}</p>`);
    }
    e.sections.forEach((s, i) => {
      const ctx = { offset: lvl, images: opts.images, linkNote, linkPage: (id) => (plan.pageIds.has(id) ? `#page-${id}` : null) };
      if (i > 0) parts.push(`<h${Math.min(6, lvl + 1)} class="page-title" id="page-${s.pageId}">📄 ${esc(s.title)}</h${Math.min(6, lvl + 1)}>`);
      parts.push(blocksToHtml(s.blocks, ctx));
    });
    body.push(
      `<article class="note" id="note-${e.id}" data-orbe-note="${esc(e.note.title || '')}" data-folder="${esc(e.path.join(' / '))}"${e.note.emoji ? ` data-emoji="${esc(e.note.emoji)}"` : ''}${e.note.tags && e.note.tags.length ? ` data-tags="${esc(e.note.tags.join(','))}"` : ''}>${parts.join('\n')}</article>`
    );
  });
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="ORBE-G">
${plan.author ? `<meta name="author" content="${esc(plan.author)}">\n` : ''}<title>${esc(single ? notes[0].title : plan.title)}</title>
<style>${docCss(o.theme, o.font, o.width)}</style>
</head>
<body>
<main>
${body.join('\n')}
</main>
</body>
</html>
`;
}

// =========================================================
// DOCX (Word) — gerado à mão (OOXML), sem programa extra
// =========================================================
const xmlEsc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const PAGE = { a4: [11906, 16838], letter: [12240, 15840], a5: [8391, 11906], legal: [12240, 20160] };
const MARGIN = { narrow: 720, normal: 1440, wide: 2160 }; // twips (1,27 / 2,54 / 3,81 cm)
const hex6 = (c) => (c ? c.replace('#', '').toUpperCase() : null);
const bmName = (id) => `n_${String(id).replace(/[^A-Za-z0-9_]/g, '').slice(0, 36)}`;

export async function exportDocx(plan, opts) {
  const o = { size: 'a4', orient: 'portrait', margin: 'normal', font: 'Calibri', fontSize: 11, pageNumbers: true, cover: false, ...(opts.docx || {}) };
  let [pw, ph] = PAGE[o.size] || PAGE.a4;
  if (o.orient === 'landscape') [pw, ph] = [ph, pw];
  const mg = MARGIN[o.margin] || MARGIN.normal;
  const contentW = pw - mg * 2;
  const contentH = ph - mg * 2;
  const rels = [];
  const relId = (type, target, external) => {
    const id = `rId${rels.length + 10}`;
    rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${xmlEsc(target)}"${external ? ' TargetMode="External"' : ''}/>`);
    return id;
  };
  const media = [];
  const nums = []; // listas numeradas (cada uma recomeça do 1)
  let bm = 0;
  let drawId = 1;
  const single = notesOf(plan).length === 1 && plan.entries.length === 1;

  const rPr = (r, extra = '') => {
    const p = [];
    if (r.code) p.push('<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/>');
    if (r.b) p.push('<w:b/>');
    if (r.i) p.push('<w:i/>');
    if (r.s) p.push('<w:strike/>');
    if (r.color) p.push(`<w:color w:val="${hex6(r.color.hex)}"/>`);
    if (r.u || r.link) p.push('<w:u w:val="single"/>');
    if (r.link && !r.color) p.push('<w:color w:val="2563EB"/>');
    if (r.bg) p.push(`<w:shd w:val="clear" w:color="auto" w:fill="${hex6(onWhite(r.bg))}"/>`);
    else if (r.code) p.push('<w:shd w:val="clear" w:color="auto" w:fill="EFEFEF"/>');
    return p.length || extra ? `<w:rPr>${extra}${p.join('')}</w:rPr>` : '';
  };
  const textRun = (text, r = {}) => `<w:r>${rPr(r)}<w:t xml:space="preserve">${xmlEsc(text)}</w:t></w:r>`;
  const runsXml = (runs) =>
    (runs || [])
      .map((r) => {
        if (r.br) return '<w:r><w:br/></w:r>';
        const target = r.note ? (plan.noteIds.has(r.note) ? { anchor: bmName(r.note) } : null) : r.page ? (plan.pageIds.has(r.page) ? { anchor: bmName(r.page) } : null) : r.href ? (r.href.startsWith('#') ? null : { url: r.href }) : null;
        const run = textRun(r.text, { ...r, link: Boolean(target) });
        if (!target) return run;
        if (target.anchor) return `<w:hyperlink w:anchor="${target.anchor}" w:history="1">${run}</w:hyperlink>`;
        return `<w:hyperlink r:id="${relId('hyperlink', target.url, true)}" w:history="1">${run}</w:hyperlink>`;
      })
      .join('');
  const para = (inner, { style, align, numId, ilvl = 0, indent, pageBreak, keepNext, border, spacing } = {}) => {
    const pp = [];
    if (style) pp.push(`<w:pStyle w:val="${style}"/>`);
    if (keepNext) pp.push('<w:keepNext/>');
    if (pageBreak) pp.push('<w:pageBreakBefore/>');
    if (numId) pp.push(`<w:numPr><w:ilvl w:val="${ilvl}"/><w:numId w:val="${numId}"/></w:numPr>`);
    if (border) pp.push('<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="BBBBBB"/></w:pBdr>');
    if (spacing) pp.push(spacing);
    if (indent) pp.push(`<w:ind w:left="${indent}"/>`);
    if (align) pp.push(`<w:jc w:val="${align === 'justify' ? 'both' : align}"/>`);
    return `<w:p>${pp.length ? `<w:pPr>${pp.join('')}</w:pPr>` : ''}${inner}</w:p>`;
  };
  const bookmark = (name) => {
    bm += 1;
    return [`<w:bookmarkStart w:id="${bm}" w:name="${name}"/>`, `<w:bookmarkEnd w:id="${bm}"/>`];
  };

  const imageXml = async (b) => {
    const img = await imageToStandard(b.src, { max: 2000 });
    if (!img) return '';
    const name = `image${media.length + 1}.${img.type === 'png' ? 'png' : 'jpeg'}`;
    media.push({ name, base64: img.base64 });
    const rid = relId('image', `media/${name}`);
    let cx = Math.round(contentW * 635 * (b.width / 100));
    let cy = Math.round((cx * img.h) / img.w);
    const maxCy = Math.round(contentH * 635 * 0.85);
    if (cy > maxCy) {
      cx = Math.round((cx * maxCy) / cy);
      cy = maxCy;
    }
    drawId += 1;
    const drawing = `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${drawId}" name="Imagem ${drawId}" descr="${xmlEsc(b.caption || '')}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${drawId}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
    const out = [para(drawing, { align: !b.align || b.align === 'row' ? 'center' : b.align, keepNext: Boolean(b.caption) })];
    if (b.caption) out.push(para(textRun(b.caption), { style: 'Caption', align: !b.align || b.align === 'row' ? 'center' : b.align }));
    return out.join('');
  };

  const blocksXml = async (blocks, offset, ilvl = 0) => {
    const out = [];
    for (const b of blocks) {
      if (b.t === 'h') out.push(para(runsXml(b.runs), { style: `Heading${Math.min(6, b.level + offset)}`, align: b.align, keepNext: true }));
      else if (b.t === 'p') out.push(para(runsXml(b.runs), { align: b.align }));
      else if (b.t === 'list') {
        const check = b.items.some((it) => it.checked !== null);
        let numId = null;
        if (!check) {
          if (b.ordered) {
            nums.push(nums.length + 3);
            numId = nums[nums.length - 1];
          } else numId = 1;
        }
        for (const it of b.items) {
          if (check) {
            const box = it.checked ? '☑ ' : '☐ ';
            out.push(para(textRun(box) + runsXml(it.checked ? it.runs.map((r) => (r.br ? r : { ...r, s: true, color: r.color || { hex: '#777777', a: 1 } })) : it.runs), { indent: 360 * (ilvl + 1), style: 'ListParagraph' }));
          } else out.push(para(runsXml(it.runs), { style: 'ListParagraph', numId, ilvl }));
          if (it.sub.length) out.push(await blocksXml(it.sub, offset, ilvl + 1));
        }
      } else if (b.t === 'quote') {
        const inner = await blocksXml(b.blocks, offset, ilvl);
        out.push(inner.replace(/<w:p>(<w:pPr>)?/g, (m, has) => (has ? '<w:p><w:pPr><w:pStyle w:val="Quote"/>' : '<w:p><w:pPr><w:pStyle w:val="Quote"/></w:pPr>')).replace(/<w:pStyle w:val="Quote"\/><w:pStyle w:val="[^"]+"\/>/g, '<w:pStyle w:val="Quote"/>'));
      } else if (b.t === 'code') {
        const inner = b.text.split('\n').map((l, i) => `${i ? '<w:r><w:br/></w:r>' : ''}${textRun(l || ' ', { code: true })}`).join('');
        out.push(para(inner, { style: 'Code' }));
      } else if (b.t === 'hr') out.push(para('', { border: true }));
      else if (b.t === 'img' && opts.images) out.push(await imageXml(b));
    }
    return out.join('');
  };

  // ---------- corpo ----------
  const body = [];
  if (o.cover && !single) {
    body.push(para(textRun(plan.title), { style: 'Title', align: 'center', spacing: '<w:spacing w:before="3600"/>' }));
    const sub = [plan.author, formatDate(new Date().toISOString())].filter(Boolean).join(' · ');
    if (sub) body.push(para(textRun(sub), { style: 'Subtitle', align: 'center' }));
  }
  if (opts.toc && plan.entries.length > 1) {
    // Sumário de verdade do Word (com páginas): o Word pergunta para atualizar ao abrir.
    // Enquanto isso mostra a lista com links para cada nota.
    const items = plan.entries.map((e, i) => {
      const run = e.kind === 'folder' ? textRun(`📁 ${e.title}`, { b: true }) : `<w:hyperlink w:anchor="${bmName(e.id)}" w:history="1">${textRun(e.title, { link: true })}</w:hyperlink>`;
      const begin = i === 0 ? '<w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \\o "1-3" \\h \\z \\u </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>' : '';
      const end = i === plan.entries.length - 1 ? '<w:r><w:fldChar w:fldCharType="end"/></w:r>' : '';
      return para(begin + run + end, { indent: 360 * (e.level - 1), style: 'TOC1' });
    });
    body.push(para(textRun(tx('Sumário')), { style: 'TOCHeading', pageBreak: o.cover && !single }));
    body.push(...items);
  }
  let firstNote = true;
  // depois da capa e/ou do sumário, o conteúdo começa numa página nova
  const startBreak = (opts.toc && plan.entries.length > 1) || (o.cover && !single);
  for (const e of plan.entries) {
    const lvl = single ? 1 : Math.min(6, e.level);
    const breakBefore = (!firstNote && opts.pageBreak) || (firstNote && startBreak);
    if (e.kind === 'folder') {
      const [s, en] = bookmark(bmName(e.id));
      body.push(para(`${s}${textRun(`📁 ${e.title}`)}${en}`, { style: `Heading${lvl}`, keepNext: true, pageBreak: breakBefore }));
      firstNote = false;
      continue;
    }
    const [s, en] = bookmark(bmName(e.id));
    body.push(para(`${s}${textRun(e.title)}${en}`, { style: `Heading${lvl}`, keepNext: true, pageBreak: breakBefore }));
    firstNote = false;
    if (opts.meta) {
      const m = metaLine(e.note);
      if (m) body.push(para(textRun(m, { color: { hex: '#777777', a: 1 }, i: true })));
    }
    for (let i = 0; i < e.sections.length; i += 1) {
      const sec = e.sections[i];
      if (i > 0) {
        const [ps, pe] = bookmark(bmName(sec.pageId));
        body.push(para(`${ps}${textRun(`📄 ${sec.title}`)}${pe}`, { style: `Heading${Math.min(6, lvl + 1)}`, keepNext: true }));
      }
      body.push(await blocksXml(sec.blocks, lvl));
    }
  }

  const footerRid = o.pageNumbers ? relId('footer', 'footer1.xml') : null;
  const sect = `<w:sectPr>${footerRid ? `<w:footerReference w:type="default" r:id="${footerRid}"/>` : ''}<w:pgSz w:w="${pw}" w:h="${ph}"${o.orient === 'landscape' ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="${mg}" w:right="${mg}" w:bottom="${mg}" w:left="${mg}" w:header="708" w:footer="708" w:gutter="0"/>${o.cover && !single && footerRid ? '<w:titlePg/>' : ''}</w:sectPr>`;
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document ${NS}><w:body>${body.join('')}${sect}</w:body></w:document>`;

  const font = xmlEsc(o.font);
  const sz = Math.round((+o.fontSize || 11) * 2);
  const hSizes = [2.0, 1.6, 1.35, 1.2, 1.1, 1.0].map((k) => Math.round(sz * k));
  const headingStyles = hSizes
    .map(
      (s, i) =>
        `<w:style w:type="paragraph" w:styleId="Heading${i + 1}"><w:name w:val="heading ${i + 1}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="9"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="${i < 2 ? 360 : 240}" w:after="120"/><w:outlineLvl w:val="${i}"/></w:pPr><w:rPr><w:b/><w:color w:val="${i < 2 ? '1F2937' : '374151'}"/><w:sz w:val="${s}"/><w:szCs w:val="${s}"/></w:rPr></w:style>`
    )
    .join('');
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:eastAsia="${font}" w:cs="${font}"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/><w:lang w:val="pt-BR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="140" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="240"/></w:pPr><w:rPr><w:b/><w:sz w:val="${Math.round(sz * 2.6)}"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:qFormat/><w:rPr><w:color w:val="6B7280"/><w:sz w:val="${Math.round(sz * 1.2)}"/></w:rPr></w:style>
${headingStyles}
<w:style w:type="paragraph" w:styleId="TOCHeading"><w:name w:val="TOC Heading"/><w:basedOn w:val="Heading1"/><w:next w:val="Normal"/><w:pPr><w:outlineLvl w:val="9"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="TOC1"><w:name w:val="toc 1"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="60"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="60"/><w:ind w:left="720"/><w:contextualSpacing/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:pBdr><w:left w:val="single" w:sz="18" w:space="10" w:color="CBD5E1"/></w:pBdr><w:ind w:left="400"/></w:pPr><w:rPr><w:i/><w:color w:val="4B5563"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Code"><w:name w:val="Code"/><w:basedOn w:val="Normal"/><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F3F4F6"/><w:spacing w:after="160" w:line="240" w:lineRule="auto"/><w:ind w:left="120" w:right="120"/></w:pPr><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/><w:sz w:val="${Math.round(sz * 0.85)}"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Caption"><w:name w:val="caption"/><w:basedOn w:val="Normal"/><w:qFormat/><w:rPr><w:i/><w:color w:val="6B7280"/><w:sz w:val="${Math.round(sz * 0.85)}"/></w:rPr></w:style>
<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="2563EB"/><w:u w:val="single"/></w:rPr></w:style>
</w:styles>`;
  const lvlXml = (i, fmt, text, font2) =>
    `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="${text}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${720 + i * 360}" w:hanging="360"/></w:pPr>${font2 ? `<w:rPr><w:rFonts w:ascii="${font2}" w:hAnsi="${font2}" w:hint="default"/></w:rPr>` : ''}</w:lvl>`;
  const bullets = ['•', '◦', '▪'];
  const numberingXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/>${[...Array(9)].map((_, i) => lvlXml(i, 'bullet', bullets[i % 3], 'Arial')).join('')}</w:abstractNum><w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="hybridMultilevel"/>${[...Array(9)].map((_, i) => lvlXml(i, ['decimal', 'lowerLetter', 'lowerRoman'][i % 3], `%${i + 1}.`)).join('')}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>${nums.map((id) => `<w:num w:numId="${id}"><w:abstractNumId w:val="1"/>${[...Array(9)].map((_, i) => `<w:lvlOverride w:ilvl="${i}"><w:startOverride w:val="1"/></w:lvlOverride>`).join('')}</w:num>`).join('')}</w:numbering>`;
  const settingsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${opts.toc && plan.entries.length > 1 ? '<w:updateFields w:val="true"/>' : ''}<w:defaultTabStop w:val="708"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`;
  const footerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:color w:val="888888"/><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:color w:val="888888"/><w:sz w:val="18"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:color w:val="888888"/><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:color w:val="888888"/><w:sz w:val="18"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:color w:val="888888"/><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const coreXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xmlEsc(single ? notesOf(plan)[0].title : plan.title)}</dc:title><dc:creator>${xmlEsc(plan.author || 'ORBE-G')}</dc:creator><dc:language>pt-BR</dc:language><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`;

  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`
  );
  zip.file(
    'word/_rels/document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>${rels.join('')}</Relationships>`
  );
  zip.file('word/document.xml', documentXml);
  zip.file('word/styles.xml', stylesXml);
  zip.file('word/numbering.xml', numberingXml);
  zip.file('word/settings.xml', settingsXml);
  zip.file('word/footer1.xml', footerXml);
  zip.file('docProps/core.xml', coreXml);
  media.forEach((m) => zip.file(`word/media/${m.name}`, m.base64, { base64: true }));
  // mapa das pastas e notas (o Word ignora): ao importar de volta, cada nota volta para a pasta dela
  zip.file('orbe/manifest.json', JSON.stringify(orbeManifest(plan, opts, (e) => bmName(e.id))));
  return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
}

// =========================================================
// EPUB 3 (com sumário NCX para leitores antigos)
// =========================================================
async function makeCover(title, author, theme) {
  const c = document.createElement('canvas');
  c.width = 1600;
  c.height = 2400;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 1600, 2400);
  const pal = theme === 'sepia' ? ['#8a5a2b', '#3b2412'] : theme === 'dark' ? ['#0f172a', '#1e3a8a'] : ['#1e3a8a', '#0e7490'];
  grad.addColorStop(0, pal[0]);
  grad.addColorStop(1, pal[1]);
  g.fillStyle = grad;
  g.fillRect(0, 0, 1600, 2400);
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 6;
  g.strokeRect(90, 90, 1420, 2220);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  // título quebrado em linhas
  let size = 150;
  g.font = `700 ${size}px Georgia, serif`;
  const words = String(title || 'Notas').split(/\s+/);
  const lines = [];
  let cur = '';
  words.forEach((w) => {
    const t = cur ? `${cur} ${w}` : w;
    if (g.measureText(t).width > 1250 && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  });
  if (cur) lines.push(cur);
  if (lines.length > 5) {
    size = 110;
    g.font = `700 ${size}px Georgia, serif`;
  }
  const startY = 1000 - (lines.length * size * 1.2) / 2;
  lines.slice(0, 7).forEach((l, i) => g.fillText(l, 800, startY + i * size * 1.2));
  g.font = '400 70px Georgia, serif';
  g.fillStyle = 'rgba(255,255,255,0.85)';
  if (author) g.fillText(author, 800, 1900);
  g.font = '600 46px system-ui, sans-serif';
  g.fillText('ORBE-G', 800, 2200);
  return c.toDataURL('image/jpeg', 0.9).split(',')[1];
}

export async function exportEpub(plan, opts) {
  const o = { font: 'serif', cover: 'auto', theme: 'light', ...(opts.epub || {}) };
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`
  );
  const manifest = [];
  const spine = [];
  const images = new Map(); // src → caminho
  let imgN = 0;
  const fileOf = (e) => `${e.kind === 'folder' ? 'secao' : 'nota'}-${String(e.id).replace(/[^A-Za-z0-9_-]/g, '')}.xhtml`;
  // as imagens precisam existir antes de montar o XHTML
  for (const e of notesOf(plan)) {
    for (const s of e.sections) {
      const scan = async (blocks) => {
        for (const b of blocks) {
          if (b.t === 'img' && opts.images && !images.has(b.src)) {
            const img = await imageToStandard(b.src, { max: 1400 });
            if (img) {
              imgN += 1;
              const name = `images/img-${imgN}.${img.type === 'png' ? 'png' : 'jpg'}`;
              zip.file(`OEBPS/${name}`, img.base64, { base64: true });
              manifest.push(`<item id="img${imgN}" href="${name}" media-type="image/${img.type === 'png' ? 'png' : 'jpeg'}"/>`);
              images.set(b.src, name);
            }
          }
          if (b.t === 'quote') await scan(b.blocks);
          if (b.t === 'list') for (const it of b.items) await scan(it.sub);
        }
      };
      await scan(s.blocks);
    }
  }
  const xhtml = (title, body) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="pt-BR" lang="pt-BR">
<head><meta charset="utf-8"/><title>${esc(title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>
<body>${body}</body>
</html>`;
  const noteHref = (id) => (plan.noteIds.has(id) ? `nota-${String(id).replace(/[^A-Za-z0-9_-]/g, '')}.xhtml` : null);
  const pageOwner = new Map();
  notesOf(plan).forEach((e) => e.sections.forEach((s) => s.pageId && pageOwner.set(s.pageId, e.id)));

  // capa
  let coverItem = '';
  if (o.cover !== 'none') {
    const first = notesOf(plan).find((e) => e.note.cover);
    zip.file('OEBPS/images/capa.jpg', await makeCover(plan.title, plan.author, o.theme), { base64: true });
    manifest.push('<item id="cover-image" href="images/capa.jpg" media-type="image/jpeg" properties="cover-image"/>');
    zip.file('OEBPS/capa.xhtml', xhtml(plan.title, '<section epub:type="cover" class="cover"><img src="images/capa.jpg" alt="Capa"/></section>'));
    manifest.push('<item id="capa" href="capa.xhtml" media-type="application/xhtml+xml"/>');
    spine.push('<itemref idref="capa" linear="yes"/>');
    coverItem = '<meta name="cover" content="cover-image"/>';
    void first;
  }

  let n = 0;
  for (const e of plan.entries) {
    n += 1;
    const file = fileOf(e);
    let body;
    if (e.kind === 'folder') {
      body = `<section class="divisor" epub:type="part"><p class="caminho">${esc(e.path.join(' / '))}</p><h1>📁 ${esc(e.title)}</h1></section>`;
    } else {
      const parts = [`<h1>${esc(e.title)}</h1>`];
      if (opts.meta) {
        const m = metaLine(e.note);
        if (m) parts.push(`<p class="meta">${esc(m)}</p>`);
      }
      e.sections.forEach((s, i) => {
        if (i > 0) parts.push(`<h2 id="page-${esc(s.pageId)}">📄 ${esc(s.title)}</h2>`);
        parts.push(
          blocksToHtml(s.blocks, {
            xhtml: true,
            offset: 1,
            images: opts.images,
            imageSrc: (src) => images.get(src) || null,
            linkNote: noteHref,
            linkPage: (pid) => (pageOwner.has(pid) ? `${noteHref(pageOwner.get(pid))}#page-${pid}` : null)
          })
        );
      });
      body = `<section epub:type="chapter">${parts.join('\n')}</section>`;
    }
    zip.file(`OEBPS/${file}`, xhtml(e.title, body));
    manifest.push(`<item id="c${n}" href="${file}" media-type="application/xhtml+xml"/>`);
    spine.push(`<itemref idref="c${n}"/>`);
  }

  // sumário (nav) aninhado pelas pastas
  const navList = (() => {
    let html = '<ol>';
    let lvl = 1;
    plan.entries.forEach((e, i) => {
      while (e.level > lvl) {
        html += '<ol>';
        lvl += 1;
      }
      while (e.level < lvl) {
        html += '</ol></li>';
        lvl -= 1;
      }
      const next = plan.entries[i + 1];
      html += `<li><a href="${fileOf(e)}">${esc(e.kind === 'folder' ? `📁 ${e.title}` : e.title)}</a>${next && next.level > e.level ? '' : '</li>'}`;
    });
    while (lvl > 1) {
      html += '</ol></li>';
      lvl -= 1;
    }
    return `${html}</ol>`;
  })();
  zip.file('OEBPS/orbe.json', JSON.stringify(orbeManifest(plan, opts, (e) => fileOf(e))));
  zip.file('OEBPS/nav.xhtml', xhtml(tx('Sumário'), `<nav epub:type="toc" id="toc"><h1>${tx('Sumário')}</h1>${navList}</nav>`));
  manifest.push('<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>');
  if (opts.toc) spine.splice(o.cover !== 'none' ? 1 : 0, 0, '<itemref idref="nav"/>');

  // NCX (leitores antigos)
  let play = 0;
  const ncxPoints = (() => {
    let xml = '';
    const stack = [];
    plan.entries.forEach((e) => {
      while (stack.length && stack[stack.length - 1] >= e.level) {
        xml += '</navPoint>';
        stack.pop();
      }
      play += 1;
      xml += `<navPoint id="p${play}" playOrder="${play}"><navLabel><text>${esc(e.title)}</text></navLabel><content src="${fileOf(e)}"/>`;
      stack.push(e.level);
    });
    while (stack.pop()) xml += '</navPoint>';
    return xml;
  })();
  const uuid = (crypto.randomUUID && crypto.randomUUID()) || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  zip.file(
    'OEBPS/toc.ncx',
    `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="urn:uuid:${uuid}"/></head><docTitle><text>${esc(plan.title)}</text></docTitle><navMap>${ncxPoints}</navMap></ncx>`
  );
  manifest.push('<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>');

  const t = HTML_THEMES[o.theme] || HTML_THEMES.light;
  zip.file(
    'OEBPS/style.css',
    `body{font-family:${FONT_STACK[o.font] || FONT_STACK.serif};line-height:1.6;margin:0 4%}
h1{font-size:1.6em;margin:1.2em 0 .5em;line-height:1.25}h2{font-size:1.3em}h3{font-size:1.15em}h4,h5,h6{font-size:1em}
p{margin:0 0 .8em;text-indent:0}
.meta{color:#777;font-size:.85em}
.divisor{text-align:center;margin-top:30%}.divisor .caminho{color:#888;font-size:.85em}
blockquote{margin:1em 0;padding-left:1em;border-left:3px solid #ccc;color:#555}
pre{white-space:pre-wrap;font-family:monospace;font-size:.85em;background:#f3f3f3;padding:.8em}
code{font-family:monospace}
ul.checklist{list-style:none;padding-left:.5em}ul.checklist li.done{color:#888;text-decoration:line-through}
figure.img{margin:1em auto;text-align:center}figure.img.row{display:inline-block;vertical-align:top;box-sizing:border-box;margin:.4em 0;padding:0 4px}figure.img img{max-width:100%;height:auto}
figcaption{font-size:.85em;color:#666;font-style:italic}
.cover{text-align:center;margin:0;padding:0}.cover img{max-width:100%;max-height:100vh}
nav ol{list-style:none;padding-left:1em}
a{color:${t.accent}}`
  );
  manifest.push('<item id="css" href="style.css" media-type="text/css"/>');

  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="pt-BR">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">urn:uuid:${uuid}</dc:identifier><dc:title>${esc(plan.title)}</dc:title><dc:language>pt-BR</dc:language>${plan.author ? `<dc:creator>${esc(plan.author)}</dc:creator>` : ''}<dc:publisher>ORBE-G</dc:publisher><meta property="dcterms:modified">${now}</meta>${coverItem}</metadata>
<manifest>${manifest.join('')}</manifest>
<spine toc="ncx">${spine.join('')}</spine>
</package>`
  );
  return zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip', compression: 'DEFLATE' });
}

// =========================================================
// Um arquivo por nota, dentro de um ZIP com as mesmas pastas
// =========================================================
export async function exportZip(tree, opts, renderOne, ext) {
  const zip = new JSZip();
  const used = new Set();
  const paths = new Map(); // noteId → caminho no ZIP
  walk(tree.nodes, ({ type, note, path }) => {
    if (type !== 'note') return;
    const dir = path.map((p) => safeName(p, 'pasta')).join('/');
    let base = safeName(`${opts.emoji && note.emoji ? `${note.emoji} ` : ''}${note.title}`, 'nota');
    let full = `${dir ? `${dir}/` : ''}${base}.${ext}`;
    let i = 2;
    while (used.has(full.toLowerCase())) {
      full = `${dir ? `${dir}/` : ''}${base} (${i}).${ext}`;
      i += 1;
    }
    used.add(full.toLowerCase());
    paths.set(note.id, full);
  });
  const rel = (from, to) => {
    const a = from.split('/').slice(0, -1);
    const b = to.split('/');
    let i = 0;
    while (i < a.length && i < b.length - 1 && a[i] === b[i]) i += 1;
    return `${'../'.repeat(a.length - i)}${b.slice(i).map(encodeURIComponent).join('/')}`;
  };
  for (const [id, full] of paths) {
    const note = tree.byId.get(id);
    const one = { title: note.title || 'Nota', nodes: [{ type: 'note', note }] };
    const data = await renderOne(one, { linkNote: (target) => (paths.has(target) ? rel(full, paths.get(target)) : null) });
    zip.file(full, data);
  }
  if (ext === 'html') {
    // índice com tudo, para navegar pelo navegador
    const plan = buildPlan(tree, opts);
    const items = plan.entries
      .map((e) => `<li style="margin-left:${(e.level - 1) * 1.2}em">${e.kind === 'folder' ? `<strong>📁 ${esc(e.title)}</strong>` : `<a href="${esc(paths.get(e.id).split('/').map(encodeURIComponent).join('/'))}">${esc(e.title)}</a>`}</li>`)
      .join('');
    zip.file('índice.html', `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(plan.title)}</title><style>${docCss(opts.html?.theme, opts.html?.font, 'normal')} ul{list-style:none;padding:0}</style></head><body><main><h1>${esc(plan.title)}</h1><ul>${items}</ul></main></body></html>`);
  }
  return zip.generateAsync({ type: 'blob', mimeType: 'application/zip', compression: 'DEFLATE' });
}

// =========================================================
// Ponto de entrada: exporta e devolve { blob, fileName }
// =========================================================
export const FORMATS = {
  pdf: { label: 'PDF', ext: 'pdf', mime: 'application/pdf' },
  docx: { label: 'Word (DOCX)', ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  epub: { label: 'EPUB (livro)', ext: 'epub', mime: 'application/epub+zip' },
  html: { label: 'HTML (página)', ext: 'html', mime: 'text/html' },
  txt: { label: 'Texto (TXT)', ext: 'txt', mime: 'text/plain' }
};

export async function exportNotes(store, scope, opts) {
  const tree = { ...collectScope(store, scope), byId: store.byId };
  const fmt = FORMATS[opts.format];
  const render = async (t, extra = {}) => {
    const plan = buildPlan(t, opts);
    if (opts.format === 'txt') return new Blob([exportTxt(plan, opts)], { type: 'text/plain;charset=utf-8' });
    if (opts.format === 'html') return new Blob([exportHtml(plan, opts, { linkNoteOverride: extra.linkNote })], { type: 'text/html;charset=utf-8' });
    if (opts.format === 'docx') return exportDocx(plan, opts);
    if (opts.format === 'epub') return exportEpub(plan, opts);
    const { exportPdf } = await import('./pdf.js');
    return exportPdf(plan, opts);
  };
  const baseName = safeName((opts.title || '').trim() || tree.title, 'notas');
  if (opts.mode === 'zip' && scope.kind !== 'note') {
    const blob = await exportZip(tree, opts, render, fmt.ext);
    return { blob, fileName: `${baseName} (${fmt.ext.toUpperCase()}) ${stamp()}.zip` };
  }
  const blob = await render(tree);
  return { blob, fileName: `${baseName}.${fmt.ext}` };
}

export { imgCount, runsText };
