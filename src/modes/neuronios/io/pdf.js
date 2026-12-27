// =========================================================
// EXPORTAR EM PDF (texto de verdade, selecionável — não é "foto")
// Diagramação própria em cima do jsPDF: títulos, parágrafos com
// negrito/itálico/sublinhado/riscado/cores/marca-texto, listas,
// checklists, citações, código, linhas, imagens com legenda,
// capa, sumário com páginas e links, marcadores (painel do leitor)
// com as pastas, e número das páginas.
// =========================================================
import { jsPDF } from 'jspdf';
import { formatDate, imageToStandard, onWhite } from './model.js';
import { tx } from '../../../i18n/index.jsx';
import { notesOf } from './exporters.js';

const MARGINS = { narrow: 36, normal: 56, wide: 85 }; // pt (1,27 / 2 / 3 cm)
const FONTS = { helvetica: 'helvetica', times: 'times' };
const MUTED = '#6b7280';
const TEXT = '#1f2328';
const LINK = '#2563eb';

// As fontes padrão do PDF só têm o alfabeto latino (com acentos).
// O resto vira o mais parecido (aspas, travessão…) ou sai.
const MAP = { '“': '"', '”': '"', '„': '"', '‘': "'", '’': "'", '‚': "'", '–': '-', '—': '—', '…': '...', '•': '·', ' ': ' ', '→': '->', '←': '<-', '✓': 'v', '✔': 'v', '✕': 'x', '✖': 'x', '☐': '[ ]', '☑': '[x]', '☒': '[x]', '€': 'EUR', '™': '(TM)' };
export function pdfSafe(s) {
  return String(s || '')
    .normalize('NFC')
    .replace(/[‘-„–—…• ←→✓-✖☐-☒€™]/g, (c) => MAP[c] ?? '')
    .replace(/—/g, '-')
    .replace(/[^\u0009\u000a -~ -ÿ]/gu, '')
    .replace(/ {2,}/g, ' ');
}

const hexRgb = (hex) => {
  const n = parseInt((hex || '#000000').slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

export async function exportPdf(plan, opts) {
  const o = { size: 'a4', orient: 'portrait', margin: 'normal', font: 'helvetica', fontSize: 11, cover: true, pageNumbers: true, ...(opts.pdf || {}) };
  const doc = new jsPDF({ unit: 'pt', format: o.size, orientation: o.orient === 'landscape' ? 'landscape' : 'portrait', compress: true });
  const PW = doc.internal.pageSize.getWidth();
  const PH = doc.internal.pageSize.getHeight();
  const M = MARGINS[o.margin] || MARGINS.normal;
  const W = PW - M * 2;
  const BOTTOM = PH - M - (o.pageNumbers ? 14 : 0);
  const base = Math.max(8, Math.min(16, +o.fontSize || 11));
  const FONT = FONTS[o.font] || 'helvetica';
  const LH = 1.45;
  const single = notesOf(plan).length === 1 && plan.entries.length === 1;
  doc.setProperties({ title: pdfSafe(single ? notesOf(plan)[0].title : plan.title), author: pdfSafe(plan.author || ''), creator: 'ORBE-G', subject: 'Notas' });
  if (doc.setLanguage) doc.setLanguage('pt-BR');

  let y = M;
  const notePos = new Map(); // id da nota/página → { page, y }
  const pendingLinks = []; // links internos para resolver no fim
  const outline = []; // marcadores: { title, level, page }
  const page = () => doc.internal.getCurrentPageInfo().pageNumber;
  let bodyOnPage = false; // a página atual já tem texto de nota (não só títulos de pasta)?
  // ---------- Notas de rodapé (🎈 balões das notas) ----------
  // A mensagem do balão vai para o pé da página onde ele aparece, com um
  // número pequeno no texto. Mensagem muito longa: começa no pé da página e
  // continua inteira em "Notas", no fim do documento.
  const FN_SIZE = base * 0.8;
  const FN_LH = FN_SIZE * 1.32;
  const FN_SEP = base * 1.1; // espaço da linha separadora
  let fnCount = 0;
  let fnReserve = 0; // altura reservada no pé desta página
  let pageNotes = []; // [{ num, lines }]
  const endNotes = []; // [{ num, msg }]
  const bottom = () => BOTTOM - fnReserve;
  const fnLines = (num, msg) => {
    doc.setFont(FONT, 'normal');
    doc.setFontSize(FN_SIZE);
    let lines = doc.splitTextToSize(pdfSafe(`${num}. ${msg}`), W);
    const max = Math.max(3, Math.floor(((BOTTOM - M) * 0.35) / FN_LH));
    if (lines.length > max) {
      lines = [...lines.slice(0, max - 1), tx('(continua em "Notas", no fim do documento)')];
      endNotes.push({ num, msg });
    }
    return lines;
  };
  const flushNotes = () => {
    if (!pageNotes.length) return;
    let fy = BOTTOM - fnReserve + FN_SEP * 0.55;
    doc.setDrawColor(156, 163, 175);
    doc.setLineWidth(0.6);
    doc.line(M, fy, M + Math.min(W, 140), fy);
    fy += FN_SEP * 0.45;
    doc.setFont(FONT, 'normal');
    doc.setFontSize(FN_SIZE);
    doc.setTextColor(...hexRgb('#374151'));
    pageNotes.forEach((n) => {
      n.lines.forEach((l) => {
        doc.text(l, M, fy + FN_SIZE);
        fy += FN_LH;
      });
    });
    doc.setTextColor(...hexRgb(TEXT));
    pageNotes = [];
    fnReserve = 0;
  };
  const newPage = () => {
    flushNotes();
    doc.addPage();
    y = M;
    bodyOnPage = false;
  };
  const ensure = (h) => {
    if (y + h > bottom()) newPage();
  };

  // ---------- Fonte de cada trecho ----------
  const styleOf = (r) => (r.b && r.i ? 'bolditalic' : r.b ? 'bold' : r.i ? 'italic' : 'normal');
  const setRunFont = (r, size) => {
    doc.setFont(r.code ? 'courier' : FONT, styleOf(r));
    doc.setFontSize(r.code ? size * 0.92 : size);
  };

  // ---------- Quebra de linhas com estilos ----------
  function layoutRuns(runs, size, maxW) {
    const lines = [[]];
    let lw = 0;
    const push = (seg) => {
      lines[lines.length - 1].push(seg);
      lw += seg.w;
    };
    const newLine = () => {
      // tira o espaço do fim da linha
      const cur = lines[lines.length - 1];
      while (cur.length && !cur[cur.length - 1].text.trim()) cur.pop();
      lines.push([]);
      lw = 0;
    };
    (runs || []).forEach((r) => {
      if (r.br) return newLine();
      if (r.fn) {
        fnCount += 1;
        const label = String(fnCount);
        doc.setFont(FONT, 'bold');
        doc.setFontSize(size * 0.62);
        const w = doc.getTextWidth(label) + 1;
        if (lw + w > maxW && lw > 0) newLine();
        push({ text: label, r, w, fn: { num: fnCount, msg: r.fn } });
        return undefined;
      }
      setRunFont(r, size);
      const tokens = pdfSafe(r.text).split(/(\s+)/).filter(Boolean);
      tokens.forEach((tok) => {
        const isSpace = !tok.trim();
        const text = isSpace ? ' ' : tok;
        if (isSpace && lw === 0) return; // não começa linha com espaço
        let w = doc.getTextWidth(text);
        if (!isSpace && lw + w > maxW && lw > 0) newLine();
        if (!isSpace && w > maxW) {
          // palavra maior que a linha: quebra por letras
          let chunk = '';
          for (const ch of text) {
            const cw = doc.getTextWidth(chunk + ch);
            if (lw + cw > maxW && chunk) {
              push({ text: chunk, r, w: doc.getTextWidth(chunk) });
              newLine();
              setRunFont(r, size);
              chunk = ch;
            } else chunk += ch;
          }
          if (chunk) push({ text: chunk, r, w: doc.getTextWidth(chunk) });
          return;
        }
        w = doc.getTextWidth(text);
        push({ text, r, w });
      });
    });
    const last = lines[lines.length - 1];
    while (last.length && !last[last.length - 1].text.trim()) last.pop();
    return lines.filter((l, i) => l.length || i < lines.length - 1);
  }

  function drawRuns(runs, { size = base, x = M, width = W, align = 'left', color = TEXT, after = base * 0.55, quote = 0, firstLineHook } = {}) {
    const lines = layoutRuns(runs, size, width);
    const lh = size * LH;
    lines.forEach((segs, li) => {
      const fns = segs.filter((sg) => sg.fn);
      if (fns.length) {
        // a linha e as notas dela têm que caber juntas nesta página
        const notes = fns.map((sg) => ({ num: sg.fn.num, lines: fnLines(sg.fn.num, sg.fn.msg) }));
        const need = notes.reduce((n, x) => n + x.lines.length * FN_LH, 0) + (pageNotes.length ? 0 : FN_SEP);
        ensure(lh + need);
        if (!pageNotes.length) fnReserve += FN_SEP;
        notes.forEach((x) => {
          pageNotes.push(x);
          fnReserve += x.lines.length * FN_LH;
        });
      } else ensure(lh);
      if (li === 0 && firstLineHook) firstLineHook(y, lh);
      const total = segs.reduce((n, s) => n + s.w, 0);
      let cx = align === 'center' ? x + (width - total) / 2 : align === 'right' ? x + width - total : x;
      const baseline = y + size * 1.05;
      if (quote) {
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(2.2);
        for (let q = 0; q < quote; q += 1) doc.line(M + q * 14 + 2, y - 1, M + q * 14 + 2, y + lh + 1);
      }
      segs.forEach((s) => {
        const r = s.r;
        if (s.fn) {
          // número da nota de rodapé, pequeno e para cima
          doc.setFont(FONT, 'bold');
          doc.setFontSize(size * 0.62);
          doc.setTextColor(...hexRgb(LINK));
          doc.text(s.text, cx + 0.5, baseline - size * 0.38);
          cx += s.w;
          return;
        }
        setRunFont(r, size);
        if (r.bg || r.code) {
          doc.setFillColor(...hexRgb(r.bg ? onWhite(r.bg) : '#eef0f3'));
          doc.rect(cx - 0.5, y + size * 0.12, s.w + 1, size * 1.18, 'F');
        }
        const linked = r.href || r.note || r.page;
        doc.setTextColor(...hexRgb(r.color ? r.color.hex : linked ? LINK : color));
        doc.text(s.text, cx, baseline);
        if (r.u || linked) {
          doc.setDrawColor(...hexRgb(r.color ? r.color.hex : linked ? LINK : color));
          doc.setLineWidth(size * 0.05);
          doc.line(cx, baseline + size * 0.12, cx + s.w, baseline + size * 0.12);
        }
        if (r.s) {
          doc.setDrawColor(...hexRgb(r.color ? r.color.hex : color));
          doc.setLineWidth(size * 0.06);
          doc.line(cx, baseline - size * 0.3, cx + s.w, baseline - size * 0.3);
        }
        if (r.href && !r.href.startsWith('#')) doc.link(cx, y, s.w, lh, { url: r.href });
        else if (r.note && plan.noteIds.has(r.note)) pendingLinks.push({ page: page(), x: cx, y, w: s.w, h: lh, target: r.note });
        else if (r.page && plan.pageIds.has(r.page)) pendingLinks.push({ page: page(), x: cx, y, w: s.w, h: lh, target: r.page });
        cx += s.w;
      });
      y += lh;
    });
    y += after;
    doc.setTextColor(...hexRgb(TEXT));
  }

  const HS = [1.9, 1.5, 1.25, 1.12, 1.02, 1.0];
  function heading(runs, level, { color = TEXT, align = 'left', anchor, outlineTitle, before } = {}) {
    const size = base * HS[Math.min(5, level - 1)];
    const space = before ?? (level <= 2 ? base * 1.1 : base * 0.7);
    // título nunca fica sozinho no pé da página
    if (y + space + size * LH * 2.4 > bottom()) newPage();
    else if (y > M + 1) y += space;
    if (anchor) notePos.set(anchor, { page: page(), y: Math.max(0, y - 6) });
    if (outlineTitle) outline.push({ title: outlineTitle, level, page: page() });
    drawRuns(runs.map((r) => (r.br ? r : { ...r, b: true })), { size, color, align, after: base * 0.45 });
  }

  // ---------- Desenhos auxiliares ----------
  const bullet = (bx, by, size, depth) => {
    doc.setFillColor(...hexRgb('#4b5563'));
    doc.setDrawColor(...hexRgb('#4b5563'));
    const r = size * 0.16;
    if (depth % 2 === 0) doc.circle(bx, by, r, 'F');
    else {
      doc.setLineWidth(0.8);
      doc.circle(bx, by, r, 'S');
    }
  };
  const checkbox = (bx, by, size, on) => {
    const s = size * 0.78;
    doc.setLineWidth(0.9);
    doc.setDrawColor(...hexRgb(on ? '#16a34a' : '#6b7280'));
    if (on) {
      doc.setFillColor(...hexRgb('#16a34a'));
      doc.roundedRect(bx, by - s * 0.82, s, s, 1.5, 1.5, 'F');
      doc.setDrawColor(255, 255, 255);
      doc.setLineWidth(1.3);
      doc.line(bx + s * 0.2, by - s * 0.38, bx + s * 0.42, by - s * 0.15);
      doc.line(bx + s * 0.42, by - s * 0.15, bx + s * 0.82, by - s * 0.65);
    } else doc.roundedRect(bx, by - s * 0.82, s, s, 1.5, 1.5, 'S');
  };

  async function image(b, x0, width0) {
    if (!opts.images) return;
    const img = await imageToStandard(b.src, { max: 1800 });
    if (!img) return;
    let w = width0 * (b.width / 100);
    let h = (w * img.h) / img.w;
    const maxH = bottom() - M - (b.caption ? base * 2 : 0);
    if (h > maxH) {
      w = (w * maxH) / h;
      h = maxH;
    }
    ensure(h + (b.caption ? base * 2 : 0) + 4);
    const x = b.align === 'left' ? x0 : b.align === 'right' ? x0 + width0 - w : x0 + (width0 - w) / 2;
    y += 4;
    doc.addImage(img.dataUrl, img.type === 'png' ? 'PNG' : 'JPEG', x, y, w, h, undefined, 'FAST');
    y += h + 4;
    if (b.caption) drawRuns([{ text: b.caption, i: true }], { size: base * 0.85, color: MUTED, align: 'center', x: x0, width: width0, after: base * 0.6 });
    else y += base * 0.5;
  }

  async function blocks(list, { offset = 0, x = M, width = W, depth = 0, quote = 0 } = {}) {
    for (const b of list) {
      bodyOnPage = true;
      if (b.t === 'h') heading(b.runs, Math.min(6, b.level + offset), { align: b.align || 'left' });
      else if (b.t === 'p') drawRuns(b.runs, { x, width, align: b.align || 'left', quote, color: quote ? '#4b5563' : TEXT });
      else if (b.t === 'list') {
        const check = b.items.some((it) => it.checked !== null);
        let n = 0;
        for (const it of b.items) {
          n += 1;
          const ind = 18;
          const runs = it.checked === true ? it.runs.map((r) => (r.br ? r : { ...r, s: true, color: r.color || { hex: '#6b7280', a: 1 } })) : it.runs;
          drawRuns(runs.length ? runs : [{ text: ' ' }], {
            x: x + ind,
            width: width - ind,
            quote,
            after: base * 0.25,
            firstLineHook: (ly, lh) => {
              const mid = ly + lh * 0.5;
              if (check) checkbox(x + 2, ly + base * 1.1, base, it.checked === true);
              else if (b.ordered) {
                doc.setFont(FONT, 'normal');
                doc.setFontSize(base);
                doc.setTextColor(...hexRgb('#4b5563'));
                const label = `${n}.`;
                doc.text(label, x + ind - 5 - doc.getTextWidth(label), ly + base * 1.05);
              } else bullet(x + 7, mid - base * 0.05, base, depth);
            }
          });
          if (it.sub.length) await blocks(it.sub, { offset, x: x + ind, width: width - ind, depth: depth + 1, quote });
        }
        y += base * 0.35;
      } else if (b.t === 'quote') {
        await blocks(b.blocks, { offset, x: x + 14, width: width - 14, depth, quote: quote + 1 });
      } else if (b.t === 'code') {
        const size = base * 0.88;
        const lh = size * 1.35;
        doc.setFont('courier', 'normal');
        doc.setFontSize(size);
        const maxChars = Math.max(10, Math.floor((width - 16) / doc.getTextWidth('M')));
        const lines = [];
        pdfSafe(b.text)
          .split('\n')
          .forEach((l) => {
            if (!l.length) lines.push('');
            for (let i = 0; i < l.length; i += maxChars) lines.push(l.slice(i, i + maxChars));
          });
        y += 2;
        lines.forEach((l, i) => {
          ensure(lh);
          doc.setFillColor(243, 244, 246);
          doc.rect(x, y - (i === 0 ? 4 : 0), width, lh + (i === 0 ? 4 : 0) + (i === lines.length - 1 ? 4 : 0), 'F');
          doc.setFont('courier', 'normal');
          doc.setFontSize(size);
          doc.setTextColor(...hexRgb('#111827'));
          doc.text(l, x + 8, y + size * 1.02);
          y += lh;
        });
        y += base * 0.8;
      } else if (b.t === 'hr') {
        ensure(base);
        y += base * 0.4;
        doc.setDrawColor(209, 213, 219);
        doc.setLineWidth(0.8);
        doc.line(x, y, x + width, y);
        y += base * 0.8;
      } else if (b.t === 'img') await image(b, x, width);
    }
  }

  // ---------- Capa ----------
  let firstContentPage = 1;
  if (o.cover && !single) {
    doc.setFillColor(...hexRgb('#1e3a8a'));
    doc.rect(0, 0, PW, PH * 0.42, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont(FONT, 'bold');
    doc.setFontSize(base * 2.9);
    const titleLines = doc.splitTextToSize(pdfSafe(plan.title), W);
    doc.text(titleLines, PW / 2, PH * 0.42 - M - (titleLines.length - 1) * base * 3.2, { align: 'center' });
    doc.setTextColor(...hexRgb(MUTED));
    doc.setFont(FONT, 'normal');
    doc.setFontSize(base * 1.2);
    const sub = [plan.author, formatDate(new Date().toISOString())].filter(Boolean).map(pdfSafe).join('  ·  ');
    doc.text(sub, PW / 2, PH * 0.42 + base * 3, { align: 'center' });
    const nNotes = notesOf(plan).length;
    const nFolders = plan.entries.length - nNotes;
    doc.setFontSize(base * 0.95);
    doc.text(`${nNotes} nota(s)${nFolders ? ` em ${nFolders} pasta(s)` : ''}`, PW / 2, PH * 0.42 + base * 5, { align: 'center' });
    doc.text('ORBE-G', PW / 2, PH - M, { align: 'center' });
    newPage();
    firstContentPage = 2;
  }

  // ---------- Sumário: reserva as páginas (o conteúdo vem depois) ----------
  const tocEntries = opts.toc && plan.entries.length > 1 ? plan.entries : [];
  const tocLH = base * 1.7;
  const tocFirstCap = Math.floor((BOTTOM - M - base * 4) / tocLH);
  const tocCap = Math.floor((BOTTOM - M) / tocLH);
  const tocPages = tocEntries.length ? 1 + Math.max(0, Math.ceil((tocEntries.length - tocFirstCap) / tocCap)) : 0;
  const tocStart = page();
  for (let i = 0; i < tocPages; i += 1) newPage();

  // ---------- Conteúdo ----------
  let first = true;
  for (const e of plan.entries) {
    const lvl = single ? 1 : Math.min(6, e.level);
    // nota nova começa em página nova — mas só se a página já tiver texto
    // (os títulos das pastas ficam junto da primeira nota delas)
    if (!first && opts.pageBreak && bodyOnPage && (e.kind === 'note' || lvl === 1)) newPage();
    first = false;
    if (e.kind === 'folder') {
      if (e.path.length) {
        doc.setFont(FONT, 'normal');
        doc.setFontSize(base * 0.8);
        doc.setTextColor(...hexRgb(MUTED));
        ensure(base * 6);
        y += base * 0.8;
        doc.text(pdfSafe(e.path.join(' / ')).toUpperCase(), M, y + base * 0.8);
        y += base * 0.6;
      }
      heading([{ text: e.title }], lvl, { color: '#1e3a8a', anchor: e.id, outlineTitle: e.title, before: e.path.length ? 0 : undefined });
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.8);
      doc.line(M, y - base * 0.3, M + W, y - base * 0.3);
      y += base * 0.4;
      continue;
    }
    heading([{ text: e.title }], lvl, { anchor: e.id, outlineTitle: e.title });
    if (opts.meta) {
      const parts = [];
      if (e.note.tags && e.note.tags.length) parts.push(e.note.tags.map((t) => `#${t}`).join(' '));
      if (e.note.updatedAt) parts.push(tx('editada em {v1}', { v1: formatDate(e.note.updatedAt) }));
      if (parts.length) drawRuns([{ text: parts.join('  ·  '), i: true }], { size: base * 0.82, color: MUTED, after: base * 0.6 });
    }
    for (let i = 0; i < e.sections.length; i += 1) {
      const s = e.sections[i];
      if (i > 0) heading([{ text: `${tx('Página')}: ${s.title}` }], Math.min(6, lvl + 1), { color: '#374151', anchor: s.pageId, outlineTitle: s.title });
      await blocks(s.blocks, { offset: lvl });
    }
  }

  // ---------- Notas longas: inteiras no fim ----------
  if (endNotes.length) {
    heading([{ text: tx('Notas') }], 1, { anchor: '__notas', outlineTitle: tx('Notas') });
    endNotes.forEach((n) => {
      const runs = [{ text: `${n.num}. `, b: true }];
      n.msg.split('\n').forEach((line, i) => {
        if (i) runs.push({ br: true });
        runs.push({ text: line });
      });
      drawRuns(runs, { size: base * 0.92, after: base * 0.7 });
    });
  }
  flushNotes(); // notas da última página

  // ---------- Sumário (agora que as páginas são conhecidas) ----------
  if (tocPages) {
    let tp = tocStart;
    doc.setPage(tp);
    let ty = M;
    doc.setFont(FONT, 'bold');
    doc.setFontSize(base * 1.7);
    doc.setTextColor(...hexRgb(TEXT));
    doc.text(tx('Sumário'), M, ty + base * 1.7);
    ty += base * 4;
    tocEntries.forEach((e) => {
      if (ty + tocLH > BOTTOM) {
        tp += 1;
        doc.setPage(tp);
        ty = M;
      }
      const pos = notePos.get(e.id);
      const num = pos ? String(pos.page) : '';
      const ind = (e.level - 1) * 14;
      doc.setFont(FONT, e.kind === 'folder' ? 'bold' : 'normal');
      doc.setFontSize(base);
      doc.setTextColor(...hexRgb(e.kind === 'folder' ? '#1e3a8a' : TEXT));
      const label = pdfSafe(e.title);
      const maxLabel = W - ind - 40;
      const shown = doc.getTextWidth(label) > maxLabel ? `${doc.splitTextToSize(label, maxLabel - 10)[0]}...` : label;
      doc.text(shown, M + ind, ty + base);
      // pontinhos até o número da página
      const startDots = M + ind + doc.getTextWidth(shown) + 4;
      doc.setFont(FONT, 'normal');
      doc.setTextColor(...hexRgb('#9ca3af'));
      const numW = doc.getTextWidth(num);
      let dots = '';
      while (startDots + doc.getTextWidth(`${dots}.`) < M + W - numW - 6) dots += '.';
      doc.text(dots, startDots, ty + base);
      doc.setTextColor(...hexRgb(TEXT));
      doc.text(num, M + W - numW, ty + base);
      if (pos) doc.link(M + ind, ty - 2, W - ind, tocLH, { pageNumber: pos.page });
      ty += tocLH;
    });
  }

  // ---------- Links entre notas ----------
  pendingLinks.forEach((l) => {
    const pos = notePos.get(l.target);
    if (!pos) return;
    doc.setPage(l.page);
    doc.link(l.x, l.y, l.w, l.h, { pageNumber: pos.page });
  });

  // ---------- Marcadores (painel lateral do leitor de PDF) ----------
  if (doc.outline && outline.length) {
    const stack = [];
    outline.forEach((it) => {
      while (stack.length && stack[stack.length - 1].level >= it.level) stack.pop();
      const parent = stack.length ? stack[stack.length - 1].node : null;
      const node = doc.outline.add(parent, pdfSafe(it.title) || '-', { pageNumber: it.page });
      stack.push({ level: it.level, node });
    });
  }

  // ---------- Número das páginas ----------
  const total = doc.getNumberOfPages();
  if (o.pageNumbers) {
    for (let p = firstContentPage; p <= total; p += 1) {
      doc.setPage(p);
      doc.setFont(FONT, 'normal');
      doc.setFontSize(base * 0.78);
      doc.setTextColor(...hexRgb('#9ca3af'));
      doc.text(`${p} / ${total}`, PW / 2, PH - M / 2 - 2, { align: 'center' });
    }
  }
  return doc.output('blob');
}
