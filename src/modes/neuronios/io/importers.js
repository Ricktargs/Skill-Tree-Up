// =========================================================
// IMPORTAR NOTAS — TXT, MD, HTML, DOCX, EPUB e ZIP (com pastas)
// Cada arquivo vira uma ou mais notas "candidatas":
//   { title, html, folderPath: ['Pasta', 'Subpasta'], emoji?, tags? }
// e no fim elas são criadas nas pastas certas (criando as que faltam).
// =========================================================
import JSZip from 'jszip';
import { cleanHtml, escapeHtml } from '../store.js';
import { tx } from '../../../i18n/index.jsx';

export const IMPORT_EXTS = ['txt', 'md', 'markdown', 'html', 'htm', 'xhtml', 'docx', 'epub', 'zip'];
export const IMPORT_ACCEPT = IMPORT_EXTS.map((e) => `.${e}`).join(',');
const extOf = (name) => (String(name).split('.').pop() || '').toLowerCase();
const baseOf = (name) => String(name).split('/').pop().replace(/\.[^.]+$/, '');

// ---------- Imagens: diminui e guarda dentro da nota ----------
const MAX_SIDE = 1100;
async function shrinkDataUrl(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k));
      c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      let out = c.toDataURL('image/webp', 0.82);
      if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', 0.85);
      resolve(out);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
const blobToDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp' };

// Fotos soltas viram a moldura das notas (com legenda, tamanho…)
function frameImages(root) {
  root.querySelectorAll('img').forEach((img) => {
    if (img.closest('figure')) {
      const f = img.closest('figure');
      f.className = 'nr-fig';
      f.dataset.align = f.dataset.align || 'center';
      if (!f.style.width) f.style.width = '70%';
      return;
    }
    const f = root.ownerDocument.createElement('figure');
    f.className = 'nr-fig';
    f.dataset.align = 'center';
    f.style.width = '70%';
    const alt = img.getAttribute('alt');
    img.replaceWith(f);
    f.appendChild(img);
    if (alt && alt.length > 2 && !/^(imagem|image)$/i.test(alt)) {
      const cap = root.ownerDocument.createElement('figcaption');
      cap.textContent = alt;
      f.appendChild(cap);
    }
  });
}
async function inlineImages(root, resolver) {
  for (const img of [...root.querySelectorAll('img')]) {
    const src = img.getAttribute('src') || '';
    let data = null;
    if (src.startsWith('data:')) data = src;
    else if (resolver) data = await resolver(src);
    if (data) data = (await shrinkDataUrl(data)) || data;
    if (data) img.setAttribute('src', data);
    else if (!/^https?:/i.test(src)) img.remove(); // imagem que não veio junto
  }
}

// HTML qualquer → HTML de nota (limpo)
function normalizeHtml(root) {
  root.querySelectorAll('script,style,link,meta,noscript,iframe,object,embed,form,input,button,nav.toc').forEach((n) => n.remove());
  // checklists vindos de exportação do ORBE-G
  root.querySelectorAll('ul.checklist li').forEach((li) => {
    const box = li.querySelector('.box');
    if (!box) return;
    li.setAttribute('data-checked', box.classList.contains('on') ? 'true' : 'false');
    box.remove();
  });
  root.querySelectorAll('h4,h5,h6').forEach((h) => {
    const n = root.ownerDocument.createElement('h3');
    n.innerHTML = h.innerHTML;
    h.replaceWith(n);
  });
  frameImages(root);
  return cleanHtml(root.innerHTML).trim();
}

// =========================================================
// TXT e Markdown
// =========================================================
function txtToHtml(text) {
  const blocks = text.replace(/\r\n?/g, '\n').split(/\n{2,}/);
  return blocks
    .map((b) => b.trim() ? b : '')
    .filter(Boolean)
    .map((b) => {
      const lines = b.split('\n');
      if (lines.every((l) => /^\s*\[( |x|X)\]\s+/.test(l)))
        return `<ul class="checklist">${lines.map((l) => `<li data-checked="${/\[(x|X)\]/.test(l)}">${escapeHtml(l.replace(/^\s*\[( |x|X)\]\s+/, ''))}</li>`).join('')}</ul>`;
      if (lines.every((l) => /^\s*[-*•]\s+/.test(l))) return `<ul>${lines.map((l) => `<li>${escapeHtml(l.replace(/^\s*[-*•]\s+/, ''))}</li>`).join('')}</ul>`;
      if (lines.every((l) => /^\s*\d+[.)]\s+/.test(l))) return `<ol>${lines.map((l) => `<li>${escapeHtml(l.replace(/^\s*\d+[.)]\s+/, ''))}</li>`).join('')}</ol>`;
      return `<p>${lines.map(escapeHtml).join('<br>')}</p>`;
    })
    .join('');
}

function mdInline(s) {
  let h = escapeHtml(s);
  h = h.replace(/`([^`]+)`/g, '<code>$1</code>');
  h = h.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1">');
  h = h.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  h = h.replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, (m, a, b) => `<strong>${a || b}</strong>`);
  h = h.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  h = h.replace(/(^|\W)_([^_\s][^_]*)_(?=\W|$)/g, '$1<em>$2</em>');
  h = h.replace(/~~([^~]+)~~/g, '<s>$1</s>');
  h = h.replace(/==([^=]+)==/g, '<span style="background-color: rgba(250, 204, 21, 0.45)">$1</span>');
  return h;
}
export function mdToHtml(md) {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let i = 0;
  const listStack = [];
  const closeLists = (toIndent = -1) => {
    while (listStack.length && listStack[listStack.length - 1].indent > toIndent) out.push(`</${listStack.pop().tag}>`);
  };
  while (i < lines.length) {
    const l = lines[i];
    if (/^```/.test(l)) {
      closeLists();
      const code = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
      i += 1;
      out.push(`<pre>${escapeHtml(code.join('\n'))}</pre>`);
      continue;
    }
    const h = /^(#{1,6})\s+(.*)$/.exec(l);
    if (h) {
      closeLists();
      const lvl = Math.min(3, h[1].length);
      out.push(`<h${lvl}>${mdInline(h[2].replace(/\s+#+\s*$/, ''))}</h${lvl}>`);
      i += 1;
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) {
      closeLists();
      out.push('<hr>');
      i += 1;
      continue;
    }
    if (/^>\s?/.test(l)) {
      closeLists();
      const q = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote>${mdToHtml(q.join('\n'))}</blockquote>`);
      continue;
    }
    const li = /^(\s*)([-*+]|\d+[.)])\s+(\[( |x|X)\]\s+)?(.*)$/.exec(l);
    if (li) {
      const indent = li[1].replace(/\t/g, '  ').length;
      const ordered = /\d/.test(li[2]);
      const check = Boolean(li[3]);
      const tag = ordered && !check ? 'ol' : 'ul';
      const top = listStack[listStack.length - 1];
      if (!top || indent > top.indent) {
        out.push(`<${tag}${check ? ' class="checklist"' : ''}>`);
        listStack.push({ tag, indent });
      } else {
        closeLists(indent);
        const cur = listStack[listStack.length - 1];
        if (!cur || cur.tag !== tag) {
          if (cur) out.push(`</${listStack.pop().tag}>`);
          out.push(`<${tag}${check ? ' class="checklist"' : ''}>`);
          listStack.push({ tag, indent });
        }
      }
      out.push(`<li${check ? ` data-checked="${/x/i.test(li[4])}"` : ''}>${mdInline(li[5])}</li>`);
      i += 1;
      continue;
    }
    if (!l.trim()) {
      closeLists();
      i += 1;
      continue;
    }
    closeLists();
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>|\s*([-*+]|\d+[.)])\s)/.test(lines[i])) para.push(lines[i++]);
    out.push(`<p>${para.map(mdInline).join('<br>')}</p>`);
  }
  closeLists();
  return out.join('');
}

// =========================================================
// HTML (entende as exportações do próprio ORBE-G)
// =========================================================
async function fromHtml(text, name, { split, resolver } = {}) {
  const doc = new DOMParser().parseFromString(text, 'text/html');
  await inlineImages(doc.body, resolver);
  // exportação do ORBE-G: cada <article data-orbe-note> é uma nota, com a pasta dela
  const orbe = [...doc.querySelectorAll('article[data-orbe-note]')];
  if (orbe.length) {
    return orbe.map((a) => {
      a.querySelector('.note-title')?.remove();
      a.querySelector('.meta')?.remove();
      a.querySelectorAll('.page-title').forEach((p) => {
        const h = doc.createElement('h2');
        h.textContent = p.textContent.replace(/^📄\s*/, '');
        p.replaceWith(h);
      });
      return {
        title: a.dataset.orbeNote || tx('Nota'),
        emoji: a.dataset.emoji || null,
        tags: a.dataset.tags ? a.dataset.tags.split(',').filter(Boolean) : [],
        folderPath: (a.dataset.folder || '').split(' / ').map((s) => s.trim()).filter(Boolean),
        html: normalizeHtml(a)
      };
    });
  }
  const title = (doc.querySelector('title')?.textContent || doc.querySelector('h1')?.textContent || baseOf(name)).trim();
  if (split) return splitByHeadings(doc.body, title);
  const h1 = doc.body.querySelector('h1');
  if (h1 && h1.textContent.trim() === title) h1.remove();
  return [{ title, html: normalizeHtml(doc.body), folderPath: [] }];
}

// Divide um documento em várias notas: cada Título 1 começa uma nota nova
function splitByHeadings(root, fallbackTitle) {
  const notes = [];
  let cur = { title: fallbackTitle, nodes: [] };
  [...root.childNodes].forEach((n) => {
    if (n.nodeType === 1 && n.tagName === 'H1') {
      if (cur.nodes.some((x) => (x.textContent || '').trim() || (x.querySelector && x.querySelector('img')))) notes.push(cur);
      cur = { title: n.textContent.trim() || fallbackTitle, nodes: [] };
    } else cur.nodes.push(n);
  });
  if (cur.nodes.some((x) => (x.textContent || '').trim() || (x.querySelector && x.querySelector('img')))) notes.push(cur);
  return notes.map((c) => {
    const box = root.ownerDocument.createElement('div');
    c.nodes.forEach((n) => box.appendChild(n));
    return { title: c.title, html: normalizeHtml(box), folderPath: [] };
  });
}

// =========================================================
// DOCX (Word / LibreOffice / Google Docs)
// =========================================================
function fixCaptions(box, root) {
  root.querySelectorAll('figcaption').forEach((cap) => {
    const prev = cap.previousElementSibling;
    const img = prev && prev.tagName === 'P' && prev.querySelector('img');
    if (img && prev.textContent.trim() === '') {
      const f = box.createElement('figure');
      f.appendChild(img);
      f.appendChild(cap);
      prev.replaceWith(f);
    } else {
      const p = box.createElement('p');
      p.innerHTML = cap.innerHTML;
      cap.replaceWith(p);
    }
  });
}
const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
async function fromDocx(buf, name, { split } = {}) {
  const zip = await JSZip.loadAsync(buf);
  const xml = await zip.file('word/document.xml')?.async('string');
  if (!xml) throw new Error(tx('Este DOCX não tem o texto principal.'));
  const parse = (s) => new DOMParser().parseFromString(s, 'application/xml');
  const doc = parse(xml);
  // relações (imagens e links)
  const rels = {};
  const relXml = await zip.file('word/_rels/document.xml.rels')?.async('string');
  if (relXml) parse(relXml).querySelectorAll('Relationship').forEach((r) => (rels[r.getAttribute('Id')] = { target: r.getAttribute('Target'), external: r.getAttribute('TargetMode') === 'External' }));
  // listas numeradas x com marcadores
  const numFmt = {};
  const numXml = await zip.file('word/numbering.xml')?.async('string');
  if (numXml) {
    const nd = parse(numXml);
    const abs = {};
    [...nd.getElementsByTagNameNS(W_NS, 'abstractNum')].forEach((a) => {
      const lvl0 = a.getElementsByTagNameNS(W_NS, 'lvl')[0];
      const fmt = lvl0 && lvl0.getElementsByTagNameNS(W_NS, 'numFmt')[0];
      abs[a.getAttributeNS(W_NS, 'abstractNumId')] = fmt ? fmt.getAttributeNS(W_NS, 'val') : 'bullet';
    });
    [...nd.getElementsByTagNameNS(W_NS, 'num')].forEach((n) => {
      const a = n.getElementsByTagNameNS(W_NS, 'abstractNumId')[0];
      numFmt[n.getAttributeNS(W_NS, 'numId')] = a ? abs[a.getAttributeNS(W_NS, 'val')] : 'bullet';
    });
  }
  // nomes dos estilos (Título 1, Heading1…)
  const styleName = {};
  const stXml = await zip.file('word/styles.xml')?.async('string');
  if (stXml) [...parse(stXml).getElementsByTagNameNS(W_NS, 'style')].forEach((s) => {
    const nm = s.getElementsByTagNameNS(W_NS, 'name')[0];
    styleName[s.getAttributeNS(W_NS, 'styleId')] = nm ? nm.getAttributeNS(W_NS, 'val').toLowerCase() : '';
  });
  const imgCache = {};
  const imageFor = async (rid) => {
    if (imgCache[rid] !== undefined) return imgCache[rid];
    const rel = rels[rid];
    const path = rel && `word/${rel.target.replace(/^\/?word\//, '').replace(/^\.\//, '')}`;
    const f = path && zip.file(path);
    if (!f) return (imgCache[rid] = null);
    const ext = extOf(path);
    const blob = new Blob([await f.async('arraybuffer')], { type: MIME[ext] || 'image/png' });
    return (imgCache[rid] = await shrinkDataUrl(await blobToDataUrl(blob)));
  };
  const tag = (el) => el.localName;
  const valOf = (el, child) => {
    const c = el && el.getElementsByTagNameNS(W_NS, child)[0];
    return c ? c.getAttributeNS(W_NS, 'val') ?? '' : null;
  };
  const runHtml = async (r) => {
    let out = '';
    const rp = r.getElementsByTagNameNS(W_NS, 'rPr')[0];
    for (const c of r.childNodes) {
      if (c.nodeType !== 1) continue;
      if (tag(c) === 't') out += escapeHtml(c.textContent);
      else if (tag(c) === 'tab') out += ' ';
      else if (tag(c) === 'br' || tag(c) === 'cr') out += '<br>';
      else if (tag(c) === 'drawing' || tag(c) === 'pict') {
        const blip = c.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/main', 'blip')[0];
        const rid = blip && blip.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed');
        const data = rid && (await imageFor(rid));
        if (data) out += `<img src="${data}">`;
      }
    }
    if (!out || !rp) return out;
    const on = (n) => {
      const v = valOf(rp, n);
      return v !== null && v !== 'false' && v !== '0';
    };
    if (on('b')) out = `<strong>${out}</strong>`;
    if (on('i')) out = `<em>${out}</em>`;
    if (valOf(rp, 'u') !== null && valOf(rp, 'u') !== 'none') out = `<u>${out}</u>`;
    if (on('strike') || on('dstrike')) out = `<s>${out}</s>`;
    const color = valOf(rp, 'color');
    const shd = rp.getElementsByTagNameNS(W_NS, 'shd')[0];
    const fill = shd && shd.getAttributeNS(W_NS, 'fill');
    const hl = valOf(rp, 'highlight');
    const st = [];
    if (color && /^[0-9a-f]{6}$/i.test(color) && color.toLowerCase() !== '000000') st.push(`color: #${color}`);
    if (fill && /^[0-9a-f]{6}$/i.test(fill) && fill.toLowerCase() !== 'ffffff') st.push(`background-color: #${fill}`);
    else if (hl && hl !== 'none') st.push(`background-color: ${hl === 'yellow' ? 'rgba(250, 204, 21, 0.45)' : hl}`);
    if (st.length) out = `<span style="${st.join('; ')}">${out}</span>`;
    const font = rp.getElementsByTagNameNS(W_NS, 'rFonts')[0];
    if (font && /consolas|courier|mono/i.test(font.getAttributeNS(W_NS, 'ascii') || '')) out = `<code>${out}</code>`;
    return out;
  };
  const paraHtml = async (p) => {
    let out = '';
    for (const c of p.childNodes) {
      if (c.nodeType !== 1) continue;
      if (tag(c) === 'r') out += await runHtml(c);
      else if (tag(c) === 'hyperlink') {
        let inner = '';
        for (const r of c.getElementsByTagNameNS(W_NS, 'r')) inner += await runHtml(r);
        const rid = c.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
        const href = rid && rels[rid] && rels[rid].external ? rels[rid].target : null;
        out += href ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener">${inner}</a>` : inner;
      } else if (tag(c) === 'ins' || tag(c) === 'smartTag' || tag(c) === 'sdt') {
        for (const r of c.getElementsByTagNameNS(W_NS, 'r')) out += await runHtml(r);
      }
    }
    return out;
  };
  // mapa do ORBE-G (exportação feita pelo próprio programa): divide pelas notas
  let manifest = null;
  try {
    const mf = await zip.file('orbe/manifest.json')?.async('string');
    if (mf) manifest = JSON.parse(mf);
  } catch {
    manifest = null;
  }
  const byKey = new Map(((manifest && manifest.entries) || []).map((e) => [e.key, e]));
  const segments = []; // { entry, html: [] }
  let skipMeta = false;
  const body = doc.getElementsByTagNameNS(W_NS, 'body')[0];
  let html = [];
  let list = null; // { tag, numId }
  const closeList = () => {
    if (list) html.push(`</${list.tag === 'ul-check' ? 'ul' : list.tag}>`);
    list = null;
  };
  for (const el of body.childNodes) {
    if (el.nodeType !== 1) continue;
    if (tag(el) === 'tbl') {
      closeList();
      const rows = [...el.getElementsByTagNameNS(W_NS, 'tr')];
      for (const tr of rows) {
        const cells = [];
        for (const tc of tr.getElementsByTagNameNS(W_NS, 'tc')) {
          let t = '';
          for (const p of tc.getElementsByTagNameNS(W_NS, 'p')) t += await paraHtml(p);
          cells.push(t);
        }
        html.push(`<p>${cells.join(' &nbsp;|&nbsp; ')}</p>`);
      }
      continue;
    }
    if (tag(el) !== 'p') continue;
    const pPr = el.getElementsByTagNameNS(W_NS, 'pPr')[0];
    const sid = valOf(pPr, 'pStyle') || '';
    if (manifest) {
      // título de nota/pasta marcado: começa um pedaço novo
      const mark = [...el.getElementsByTagNameNS(W_NS, 'bookmarkStart')].map((b) => b.getAttributeNS(W_NS, 'name')).find((n) => byKey.has(n));
      if (mark) {
        closeList();
        html = [];
        segments.push({ entry: byKey.get(mark), html });
        skipMeta = manifest.meta;
        continue;
      }
      if (!segments.length) continue; // capa e sumário ficam de fora
      if (skipMeta) {
        skipMeta = false;
        if (el.textContent.trim()) continue; // linha de tags e datas
      }
    }
    const sname = styleName[sid] || sid.toLowerCase();
    const inner = await paraHtml(el);
    const numPr = pPr && pPr.getElementsByTagNameNS(W_NS, 'numPr')[0];
    const jc = valOf(pPr, 'jc');
    const align = jc === 'center' ? ' style="text-align: center"' : jc === 'right' || jc === 'end' ? ' style="text-align: right"' : '';
    const hm = /^(heading|título|titulo)\s*(\d)$/.exec(sname) || /^heading(\d)$/i.exec(sid);
    if (numPr) {
      const numId = valOf(numPr, 'numId');
      const fmt = numFmt[numId] || 'bullet';
      const t = fmt === 'bullet' || fmt === 'none' ? 'ul' : 'ol';
      if (!list || list.tag !== t || list.numId !== numId) {
        closeList();
        html.push(`<${t}>`);
        list = { tag: t, numId };
      }
      html.push(`<li>${inner}</li>`);
      continue;
    }
    // checklist exportado pelo ORBE-G ("☐ " / "☑ " no começo)
    const plain = el.textContent || '';
    if (/^[☐☑]\s/.test(plain)) {
      if (!list || list.tag !== 'ul-check') {
        closeList();
        html.push('<ul class="checklist">');
        list = { tag: 'ul-check' };
      }
      html.push(`<li data-checked="${plain.startsWith('☑')}">${inner.replace(/^(<[^>]+>)*[☐☑]\s?/, '$1')}</li>`);
      continue;
    }
    closeList();
    if (/^(toc|sumário|índice)/.test(sname) || sid === 'TOCHeading' || sid === 'TOC1') continue;
    if (hm) {
      const lvl = Math.min(3, +(hm[2] || hm[1]));
      html.push(`<h${lvl}${align}>${inner}</h${lvl}>`);
    } else if (sname === 'title' || sid === 'Title') html.push(`<h1${align}>${inner}</h1>`);
    else if (/quote|citação/.test(sname)) html.push(`<blockquote><p>${inner}</p></blockquote>`);
    else if (sid === 'Code' || /code|código/.test(sname)) html.push(`<pre>${el.textContent.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre>`);
    else if (/caption|legenda/.test(sname)) html.push(`<figcaption>${inner}</figcaption>`);
    else if (inner.trim()) html.push(`<p${align}>${inner}</p>`);
    else if (pPr && pPr.getElementsByTagNameNS(W_NS, 'bottom')[0]) html.push('<hr>');
  }
  closeList();
  // legenda logo depois da imagem vai para dentro da moldura dela
  const finish = (parts) => {
    const box = new DOMParser().parseFromString(`<div id="r">${parts.join('')}</div>`, 'text/html');
    const root = box.getElementById('r');
    fixCaptions(box, root);
    return root;
  };
  if (manifest) {
    return segments
      .filter((sg) => sg.entry.kind === 'note')
      .map((sg) => ({ title: sg.entry.title, emoji: sg.entry.emoji, tags: sg.entry.tags || [], folderPath: sg.entry.path || [], html: normalizeHtml(finish(sg.html)) }));
  }
  const box = new DOMParser().parseFromString(`<div id="r">${html.join('')}</div>`, 'text/html');
  const root = box.getElementById('r');
  fixCaptions(box, root);
  const title = baseOf(name);
  if (split) return splitByHeadings(root, title);
  return [{ title, html: normalizeHtml(root), folderPath: [] }];
}

// =========================================================
// EPUB: cada capítulo vira uma nota, numa pasta com o nome do livro
// =========================================================
async function fromEpub(buf, name) {
  const zip = await JSZip.loadAsync(buf);
  const container = await zip.file('META-INF/container.xml')?.async('string');
  const opfPath = container && /full-path="([^"]+)"/.exec(container)?.[1];
  const opfXml = opfPath && (await zip.file(opfPath)?.async('string'));
  if (!opfXml) throw new Error(tx('EPUB sem o arquivo de conteúdo (OPF).'));
  const opf = new DOMParser().parseFromString(opfXml, 'application/xml');
  const dir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
  const bookTitle = (opf.getElementsByTagName('dc:title')[0]?.textContent || baseOf(name)).trim();
  const items = {};
  [...opf.getElementsByTagName('item')].forEach((it) => (items[it.getAttribute('id')] = { href: it.getAttribute('href'), type: it.getAttribute('media-type'), props: it.getAttribute('properties') || '' }));
  const spine = [...opf.getElementsByTagName('itemref')].map((r) => items[r.getAttribute('idref')]).filter((it) => it && /html/.test(it.type) && !/nav/.test(it.props));
  const resolvePath = (from, rel) => {
    const parts = (from.includes('/') ? from.slice(0, from.lastIndexOf('/') + 1) : '').split('/').filter(Boolean);
    decodeURIComponent(rel.split('#')[0]).split('/').forEach((p) => {
      if (p === '..') parts.pop();
      else if (p && p !== '.') parts.push(p);
    });
    return parts.join('/');
  };
  let manifest = null;
  try {
    const mf = await zip.file(`${dir}orbe.json`)?.async('string');
    if (mf) manifest = JSON.parse(mf);
  } catch {
    manifest = null;
  }
  const byFile = new Map(((manifest && manifest.entries) || []).map((e) => [e.key, e]));
  const notes = [];
  for (const it of spine) {
    const entry = manifest ? byFile.get(it.href) : null;
    if (manifest && (!entry || entry.kind !== 'note')) continue; // capa, sumário e páginas de pasta
    const path = dir + it.href;
    const text = await zip.file(path)?.async('string');
    if (!text) continue;
    const resolver = async (src) => {
      const f = zip.file(resolvePath(path, src));
      if (!f) return null;
      const blob = new Blob([await f.async('arraybuffer')], { type: MIME[extOf(src)] || 'image/jpeg' });
      return blobToDataUrl(blob);
    };
    const doc = new DOMParser().parseFromString(text, /xhtml|xml/.test(it.type) ? 'application/xhtml+xml' : 'text/html');
    const bodyEl = doc.body || doc.getElementsByTagName('body')[0];
    if (!bodyEl) continue;
    const host = new DOMParser().parseFromString('<div id="r"></div>', 'text/html');
    const root = host.getElementById('r');
    root.innerHTML = new XMLSerializer().serializeToString(bodyEl).replace(/^<body[^>]*>|<\/body>$/g, '');
    // capa (só imagem) e páginas vazias ficam de fora
    if (!root.textContent.trim()) continue;
    await inlineImages(root, resolver);
    const h = root.querySelector('h1, h2, h3');
    const title = entry ? entry.title : (h?.textContent || doc.querySelector('title')?.textContent || tx('Capítulo {n}', { n: notes.length + 1 })).replace(/^📁\s*/, '').trim();
    if (h) h.remove();
    if (entry) root.querySelectorAll('.meta').forEach((m) => m.remove());
    const html = normalizeHtml(root);
    if (!entry && !html.replace(/<[^>]+>/g, '').trim() && !/<img/.test(html)) continue;
    notes.push(entry ? { title, html, folderPath: [bookTitle, ...(entry.path || [])], emoji: entry.emoji, tags: entry.tags || [] } : { title, html, folderPath: [bookTitle] });
  }
  return notes;
}

// =========================================================
// Um arquivo qualquer → notas candidatas
// =========================================================
export async function readImportFile(file, opts = {}) {
  const ext = extOf(file.name);
  if (ext === 'txt') return [{ title: baseOf(file.name), html: txtToHtml(await file.text()), folderPath: [] }];
  if (ext === 'md' || ext === 'markdown') {
    const md = await file.text();
    const box = new DOMParser().parseFromString(`<div id="r">${mdToHtml(md)}</div>`, 'text/html').getElementById('r');
    const first = box.firstElementChild;
    let title = baseOf(file.name);
    if (!opts.split && first && first.tagName === 'H1') {
      title = first.textContent.trim() || title;
      first.remove();
    }
    if (opts.split) return splitByHeadings(box, title);
    await inlineImages(box);
    return [{ title, html: normalizeHtml(box), folderPath: [] }];
  }
  if (ext === 'html' || ext === 'htm' || ext === 'xhtml') return fromHtml(await file.text(), file.name, opts);
  if (ext === 'docx') return fromDocx(await file.arrayBuffer(), file.name, opts);
  if (ext === 'epub') return fromEpub(await file.arrayBuffer(), file.name);
  if (ext === 'zip') {
    // ZIP com pastas: cada pasta vira pasta, cada arquivo vira nota(s)
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const out = [];
    const entries = Object.values(zip.files).filter((f) => !f.dir && IMPORT_EXTS.includes(extOf(f.name)) && extOf(f.name) !== 'zip' && !/^(__MACOSX|\.)/.test(f.name) && !/(^|\/)índice\.html$/i.test(f.name));
    entries.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    for (const f of entries) {
      const parts = f.name.split('/');
      const folders = parts.slice(0, -1);
      const blob = await f.async('blob');
      const inner = new File([blob], parts[parts.length - 1]);
      try {
        const notes = await readImportFile(inner, opts);
        notes.forEach((n) => out.push({ ...n, folderPath: [...folders, ...(n.folderPath || [])] }));
      } catch {
        /* arquivo do ZIP que não deu para ler: pula */
      }
    }
    return out;
  }
  throw new Error(tx('O formato .{ext} não é aceito.', { ext }));
}

/** Cria as notas no store, nas pastas certas (cria as pastas que faltam). */
export function createImported(store, notes, { baseFolderId = null, asNeuron = false } = {}) {
  const folderCache = new Map();
  const findOrCreate = (parentId, name) => {
    const key = `${parentId || ''}/${name.toLowerCase()}`;
    if (folderCache.has(key)) return folderCache.get(key);
    const existing = (store.folders || []).find((f) => (f.parentId || null) === (parentId || null) && (f.name || '').toLowerCase() === name.toLowerCase());
    const id = existing ? existing.id : store.addFolder(name, parentId).id;
    folderCache.set(key, id);
    return id;
  };
  const created = [];
  notes.forEach((n) => {
    let folderId = baseFolderId;
    (n.folderPath || []).forEach((p) => {
      folderId = findOrCreate(folderId, p);
    });
    const note = store.addNote({
      isNeuron: asNeuron,
      title: n.title || tx('Nota importada'),
      content: n.html || '',
      folderId,
      tags: n.tags || [],
      emoji: n.emoji || null
    });
    created.push(note);
  });
  return created;
}
