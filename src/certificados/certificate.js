// =========================================================
// 🎓 CERTIFICADOS DAS HABILIDADES
// Cada habilidade pode ter um certificado (skill.certificate):
//   ligado/desligado, emitir sozinho ao chegar no nível máximo,
//   modelo, orientação, cor, textos, datas e o que mostrar.
// O nome completo e quem assina ficam no perfil (orbe-certificados-v1,
// vai no backup). O desenho é um SVG; dele saem o PNG e o PDF.
// =========================================================
import { readProfileValue, writeProfileValue } from '../atualizacao2_0/ProfileStorage.js';
import { tx, getLocale } from '../i18n/index.jsx';
import { getActiveProfileId } from '../shared/activeProfile.js';

export const CERT_KEY = 'orbe-certificados-v1';

export const TEMPLATES = [
  { id: 'classic', icon: '📜', name: 'Clássico', hint: 'Moldura dourada, estilo diploma' },
  { id: 'modern', icon: '✨', name: 'Moderno', hint: 'Limpo, com a cor da habilidade' },
  { id: 'medieval', icon: '🏰', name: 'Medieval', hint: 'Pergaminho com selo de cera' },
  { id: 'minimal', icon: '◻️', name: 'Minimalista', hint: 'Só o essencial' }
];

export const DEFAULT_TEXT = 'concluiu com dedicação a jornada de {habilidade}, alcançando o nível {nivel} de {max}{periodo}.';

export const defaultCert = () => ({
  enabled: false,
  auto: true,
  template: 'classic',
  orient: 'landscape',
  accent: '',
  title: 'Certificado de Conclusão',
  name: '',
  skillName: '',
  text: '',
  startDate: '',
  endDate: '',
  hours: '',
  emoji: '',
  signer: '',
  signerRole: '',
  show: { stats: true, code: true, seal: true, signature: true, dates: true },
  issuedAt: null,
  code: ''
});

export const certOf = (skill) => {
  const d = defaultCert();
  const c = (skill && skill.certificate) || {};
  return { ...d, ...c, show: { ...d.show, ...(c.show || {}) } };
};

/* ---------- dados do perfil (nome completo, quem assina) ---------- */
export const readCertProfile = (pid) => ({ fullName: '', signer: '', signerRole: '', ...(readProfileValue(CERT_KEY, pid || getActiveProfileId(), {}) || {}) });
export const writeCertProfile = (v, pid) => {
  writeProfileValue(CERT_KEY, pid || getActiveProfileId(), v);
  window.dispatchEvent(new Event('orbe-cert-profile'));
};

/* ---------- datas ---------- */
const pad = (n) => String(n).padStart(2, '0');
export const isoDay = (d) => (d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : '');
const parseIso = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
};
const parseBr = (s) => {
  const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(s || ''));
  return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null;
};
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const longDate = (d) => (d ? d.toLocaleDateString(getLocale(), { day: 'numeric', month: 'long', year: 'numeric' }) : '—');
export const shortDate = (d) => (d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}` : '—');

/** Quando a habilidade nasceu (o id guarda a hora em que foi criada). */
export function skillStart(skill) {
  const m = /(\d{12,})/.exec(String((skill && skill.id) || ''));
  const t = m ? Number(m[1]) : NaN;
  return Number.isFinite(t) && t > 1e12 ? new Date(t) : null;
}
/** Primeiro nível ganho (pelo histórico de XP) — serve de início quando o id não tem a data. */
export function skillFirstXp(skill, xpHistory) {
  if (!skill) return null;
  const pre = `Evolução: ${skill.title || skill.name || ''} (Nível `;
  let first = null;
  (xpHistory || []).forEach((e) => {
    if (!String(e.title || '').startsWith(pre)) return;
    const d = parseBr(e.date);
    if (d && (!first || d < first)) first = d;
  });
  return first;
}
/** Quando chegou no nível máximo (pelo histórico de XP). */
export function skillEnd(skill, xpHistory) {
  if (!skill) return null;
  const title = skill.title || skill.name || '';
  const max = Number(skill.maxLevel) || 10;
  const hit = (xpHistory || []).find((e) => String(e.title || '') === `Evolução: ${title} (Nível ${max})`);
  return hit ? parseBr(hit.date) : null;
}

/* ---------- números da jornada ---------- */
export function skillStats(skill, { flashDecks = [], flashCards = [] } = {}) {
  if (!skill) return {};
  let tasks = 0;
  Object.values(skill.levelTasks || {}).forEach((arr) => (arr || []).forEach((t) => t && t.done && (tasks += 1)));
  let missions = 0;
  (skill.miniMissions || []).forEach((m) => (missions += Number(m.timesDone) || (m.completed ? 1 : 0)));
  // cartas dos decks ligados à habilidade (as cartas ficam numa lista só, com o deckId)
  const decks = new Set(flashDecks.filter((d) => d && d.skillId === skill.id).map((d) => d.id));
  const cards = flashCards.filter((c) => c && decks.has(c.deckId)).length;
  return { level: Number(skill.level) || 0, max: Number(skill.maxLevel) || 10, tasks, missions, cards };
}

/* ---------- tudo resolvido para desenhar ---------- */
const hash4 = (s) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i += 1) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).toUpperCase().padStart(8, '0').slice(0, 4);
};
const slug = (s) =>
  String(s || 'HAB')
    .normalize('NFD')
    .replace(/[^\p{L}\p{N}]/gu, '')
    .toUpperCase()
    .slice(0, 4) || 'HAB';
export const makeCode = (skill, when = new Date()) => `ORBE-${when.getFullYear()}-${slug(skill.title || skill.name)}-${hash4(`${skill.id}:${when.getTime()}`)}`;

export function resolveCert(skill, { profile = {}, xpHistory = [], flashDecks = [], flashCards = [], preview = false } = {}) {
  const c = certOf(skill);
  const st = skillStats(skill, { flashDecks, flashCards });
  const start = parseIso(c.startDate) || skillStart(skill) || skillFirstXp(skill, xpHistory);
  const end = parseIso(c.endDate) || (c.issuedAt ? new Date(c.issuedAt) : null) || skillEnd(skill, xpHistory) || (st.level >= st.max ? new Date() : null);
  const skillName = c.skillName || skill.title || skill.name || 'Habilidade';
  const name = c.name || profile.fullName || tx('Seu nome completo');
  const vars = {
    nome: name,
    habilidade: skillName,
    nivel: String(st.level),
    max: String(st.max),
    inicio: longDate(start),
    fim: end ? longDate(end) : tx('hoje'),
    horas: c.hours || '',
    // ", de 3 de março de 2026 a 8 de dezembro de 2026" (some quando não há datas)
    periodo: start && end ? tx(', de {v1} a {v2}', { v1: longDate(start), v2: longDate(end) }) : start ? tx(', desde {v1}', { v1: longDate(start) }) : end ? tx(', em {v1}', { v1: longDate(end) }) : ''
  };
  const text = String(tx(c.text || DEFAULT_TEXT)).replace(/\{(\w+)\}/g, (all, k) => (k in vars ? vars[k] : all));
  const stats = [];
  if (st.level) stats.push(`${st.level} ${st.level === 1 ? tx('nível') : tx('níveis')}`);
  if (st.tasks) stats.push(`${st.tasks} ${st.tasks === 1 ? tx('tarefa') : tx('tarefas')}`);
  if (st.missions) stats.push(`${st.missions} ${st.missions === 1 ? tx('missão') : tx('missões')}`);
  if (st.cards) stats.push(tx('{v1} {v2} de estudo', { v1: st.cards, v2: st.cards === 1 ? tx('carta') : tx('cartas') }));
  if (c.hours) stats.push(/\d\s*$/.test(c.hours) ? tx('{v1} h dedicadas', { v1: c.hours }) : c.hours);
  return {
    template: TEMPLATES.some((t) => t.id === c.template) ? c.template : 'classic',
    orient: c.orient === 'portrait' ? 'portrait' : 'landscape',
    accent: c.accent || skill.color || '#3b82f6',
    title: tx(c.title || 'Certificado de Conclusão'),
    name,
    skillName,
    emoji: c.emoji || skill.emoji || '🎓',
    text,
    start,
    end,
    stats,
    code: c.code || (preview ? 'ORBE-PRÉVIA' : makeCode(skill)),
    signer: c.signer || profile.signer || name,
    signerRole: c.signerRole || profile.signerRole || tx('ORBE-G · Reino do Conhecimento'),
    show: c.show,
    draft: preview && !c.issuedAt
  };
}

/* =========================================================
   DESENHO (SVG)
   ========================================================= */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
let measureCtx = null;
const measure = (text, font) => {
  if (typeof document === 'undefined') return text.length * 9;
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  measureCtx.font = font;
  return measureCtx.measureText(text).width;
};
/** Quebra o texto em linhas que cabem em `max` px. */
function wrap(text, font, max, maxLines = 5) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  words.forEach((w) => {
    const t = cur ? `${cur} ${w}` : w;
    if (measure(t, font) <= max || !cur) cur = t;
    else {
      lines.push(cur);
      cur = w;
    }
  });
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const keep = lines.slice(0, maxLines);
    keep[maxLines - 1] = `${keep[maxLines - 1].replace(/\s+\S*$/, '')}…`;
    return keep;
  }
  return lines;
}
/** Diminui a fonte até o texto caber numa linha. */
const fit = (text, family, weight, size, max, min = 14, spacing = 0) => {
  let s = size;
  while (s > min && measure(text, `${weight} ${s}px ${family}`) + spacing * String(text).length > max) s -= 1;
  return s;
};

const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "'Segoe UI', system-ui, -apple-system, Roboto, sans-serif";
const SCRIPT = "'Segoe Script', 'Brush Script MT', 'Lucida Handwriting', cursive";

const mix = (hex, w, t) => {
  const n = (h) => parseInt(h, 16);
  const a = (hex || '#3b82f6').replace('#', '');
  const b = (w || '#ffffff').replace('#', '');
  const ch = (i) => Math.round(n(a.slice(i, i + 2)) * (1 - t) + n(b.slice(i, i + 2)) * t);
  return `rgb(${ch(0)},${ch(2)},${ch(4)})`;
};

function textEl(x, y, s, { size, family = SERIF, weight = 400, fill = '#1f2328', anchor = 'middle', italic = false, spacing = 0, opacity = 1 } = {}) {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${esc(family)}" font-size="${size}" font-weight="${weight}"${italic ? ' font-style="italic"' : ''}${spacing ? ` letter-spacing="${spacing}"` : ''} fill="${fill}"${opacity < 1 ? ` opacity="${opacity}"` : ''}>${esc(s)}</text>`;
}

// conteúdo centralizado (clássico, medieval e minimalista)
function centered(cert, W, H, pal) {
  const portrait = H > W;
  const cx = W / 2;
  const inner = W - (portrait ? 150 : 240);
  let out = '';
  let y = portrait ? 250 : 150;
  out += textEl(cx, y, pal.emoji ? cert.emoji : '', { size: portrait ? 60 : 46, family: SANS });
  y += portrait ? 110 : 70;
  const tSize = fit(cert.title.toUpperCase(), pal.titleFamily, 700, portrait ? 40 : 44, inner - 40, 14, pal.spacing || 0);
  out += textEl(cx, y, cert.title.toUpperCase(), { size: tSize, family: pal.titleFamily, weight: 700, fill: pal.title, spacing: pal.spacing });
  y += portrait ? 90 : 56;
  out += textEl(cx, y, tx('Certificamos que'), { size: 19, family: pal.bodyFamily, fill: pal.muted, italic: true });
  y += portrait ? 100 : 66;
  const nSize = fit(cert.name, pal.nameFamily, 700, portrait ? 52 : 56, inner, 22);
  out += textEl(cx, y, cert.name, { size: nSize, family: pal.nameFamily, weight: 700, fill: pal.name, italic: pal.nameItalic });
  out += `<line x1="${cx - Math.min(inner, 520) / 2}" x2="${cx + Math.min(inner, 520) / 2}" y1="${y + 18}" y2="${y + 18}" stroke="${pal.line}" stroke-width="1.5"/>`;
  y += portrait ? 100 : 62;
  const bodyFont = `400 21px ${pal.bodyFamily}`;
  wrap(cert.text, bodyFont, Math.min(inner, 760), portrait ? 6 : 4).forEach((ln) => {
    out += textEl(cx, y, ln, { size: 21, family: pal.bodyFamily, fill: pal.body });
    y += portrait ? 34 : 31;
  });
  if (cert.show.stats && cert.stats.length) {
    y += portrait ? 26 : 10;
    out += textEl(cx, y, cert.stats.join('  ·  '), { size: 16, family: SANS, weight: 600, fill: pal.accentText, spacing: 0.4 });
  }
  return out;
}

function footer(cert, W, H, pal, { left = 120, right = W - 120, base = H - 120, codeX = W / 2 } = {}) {
  let out = '';
  const portrait = H > W;
  const colW = portrait ? 230 : 260;
  if (cert.show.dates) {
    const lx = left + colW / 2;
    out += textEl(lx, base - 12, cert.end ? longDate(cert.end) : longDate(new Date()), { size: 17, family: pal.bodyFamily, fill: pal.body });
    out += `<line x1="${left}" x2="${left + colW}" y1="${base}" y2="${base}" stroke="${pal.line}" stroke-width="1.2"/>`;
    out += textEl(lx, base + 22, cert.start ? tx('Início: {v1}', { v1: shortDate(cert.start) }) : tx('Data de conclusão'), { size: 13, family: SANS, fill: pal.muted });
  }
  if (cert.show.signature) {
    const rx = right - colW / 2;
    out += textEl(rx, base - 12, cert.signer, { size: fit(cert.signer, SCRIPT, 400, 30, colW, 16), family: SCRIPT, fill: pal.sign });
    out += `<line x1="${right - colW}" x2="${right}" y1="${base}" y2="${base}" stroke="${pal.line}" stroke-width="1.2"/>`;
    out += textEl(rx, base + 22, cert.signerRole, { size: fit(cert.signerRole, SANS, 400, 13, colW, 10), family: SANS, fill: pal.muted });
  }
  if (cert.show.code) out += textEl(codeX, H - (portrait ? 62 : 52), tx('Registro {v1}', { v1: cert.code }), { size: 12, family: 'Consolas, monospace', fill: pal.muted, spacing: 1 });
  return out;
}

function seal(cx, cy, r, color, emoji, kind) {
  if (kind === 'wax') {
    return `<g><circle cx="${cx}" cy="${cy}" r="${r}" fill="#9b1c1c"/><circle cx="${cx}" cy="${cy}" r="${r * 0.78}" fill="none" stroke="#c53030" stroke-width="3"/><circle cx="${cx - r * 0.25}" cy="${cy - r * 0.3}" r="${r * 0.18}" fill="#fff" opacity="0.12"/>${textEl(cx, cy + r * 0.32, emoji, { size: r * 0.85, family: SANS })}</g>`;
  }
  let pts = '';
  const n = 24;
  for (let i = 0; i < n * 2; i += 1) {
    const a = (Math.PI * i) / n;
    const rr = i % 2 ? r : r * 0.9;
    pts += `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)} `;
  }
  return `<g><polygon points="${pts}" fill="${color}"/><circle cx="${cx}" cy="${cy}" r="${r * 0.74}" fill="none" stroke="#fff" stroke-opacity="0.7" stroke-width="2"/>${textEl(cx, cy + r * 0.3, emoji, { size: r * 0.8, family: SANS })}</g>`;
}

function draftMark(W, H) {
  return `<g opacity="0.1" transform="rotate(-24 ${W / 2} ${H / 2})">${textEl(W / 2, H / 2 + 40, tx('PRÉVIA · EM ANDAMENTO'), { size: Math.round(Math.min(W, H) / 13), family: SANS, weight: 900, fill: '#000' })}</g>`;
}

export function renderCertSvg(cert) {
  const portrait = cert.orient === 'portrait';
  const W = portrait ? 794 : 1123;
  const H = portrait ? 1123 : 794;
  const A = cert.accent;
  let body = '';
  if (cert.template === 'modern') {
    const band = portrait ? 0 : 300;
    const top = portrait ? 260 : 0;
    body += `<rect width="${W}" height="${H}" fill="#ffffff"/>`;
    body += portrait ? `<rect width="${W}" height="${top}" fill="${A}"/>` : `<rect width="${band}" height="${H}" fill="${A}"/>`;
    body += `<rect ${portrait ? `y="${top - 8}" width="${W}" height="8"` : `x="${band - 8}" width="8" height="${H}"`} fill="#000" opacity="0.12"/>`;
    const ex = portrait ? W / 2 : band / 2;
    const ey = portrait ? 140 : H / 2 - 30;
    body += textEl(ex, ey, cert.emoji, { size: portrait ? 90 : 110, family: SANS });
    body += textEl(ex, ey + (portrait ? 72 : 96), tx('CERTIFICADO'), { size: 22, family: SANS, weight: 800, fill: '#ffffff', spacing: 5 });
    const x0 = portrait ? 80 : band + 70;
    const maxW = W - x0 - 70;
    let y = portrait ? top + 110 : 170;
    body += textEl(x0, y, cert.title, { size: fit(cert.title, SANS, 800, 40, maxW), family: SANS, weight: 800, fill: '#111827', anchor: 'start' });
    y += 30;
    body += `<rect x="${x0}" y="${y}" width="70" height="5" rx="2.5" fill="${A}"/>`;
    y += 66;
    body += textEl(x0, y, tx('Este certificado é concedido a'), { size: 17, family: SANS, fill: '#6b7280', anchor: 'start' });
    y += 60;
    body += textEl(x0, y, cert.name, { size: fit(cert.name, SANS, 800, 50, maxW, 22), family: SANS, weight: 800, fill: mix(A, '#000000', 0.25), anchor: 'start' });
    y += 54;
    wrap(cert.text, `400 20px ${SANS}`, maxW, portrait ? 6 : 4).forEach((ln) => {
      body += textEl(x0, y, ln, { size: 20, family: SANS, fill: '#374151', anchor: 'start' });
      y += 30;
    });
    if (cert.show.stats && cert.stats.length) {
      y += 16;
      let x = x0;
      cert.stats.forEach((s) => {
        const w = measure(s, `700 14px ${SANS}`) + 26;
        if (x + w > W - 60) {
          x = x0;
          y += 40;
        }
        body += `<rect x="${x}" y="${y - 22}" width="${w}" height="32" rx="16" fill="${mix(A, '#ffffff', 0.86)}"/>`;
        body += textEl(x + w / 2, y - 1, s, { size: 14, family: SANS, weight: 700, fill: mix(A, '#000000', 0.35) });
        x += w + 10;
      });
    }
    const pal = { bodyFamily: SANS, body: '#1f2937', muted: '#6b7280', line: '#d1d5db', sign: '#111827' };
    body += footer(cert, W, H, pal, { left: x0, right: W - 60, base: H - 110, codeX: (x0 + W - 60) / 2 });
    if (cert.show.seal) body += seal(W - 110, portrait ? top + 90 : 110, 48, A, '🏅');
  } else if (cert.template === 'medieval') {
    body += `<defs><radialGradient id="pg" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#f7ead0"/><stop offset="0.7" stop-color="#ecd3a3"/><stop offset="1" stop-color="#c9a46a"/></radialGradient></defs>`;
    body += `<rect width="${W}" height="${H}" fill="url(#pg)"/>`;
    body += `<rect x="34" y="34" width="${W - 68}" height="${H - 68}" fill="none" stroke="#6b3f1d" stroke-width="3"/>`;
    body += `<rect x="46" y="46" width="${W - 92}" height="${H - 92}" fill="none" stroke="#6b3f1d" stroke-width="1.2" stroke-dasharray="2 6" stroke-linecap="round"/>`;
    [
      [60, 60],
      [W - 60, 60],
      [60, H - 60],
      [W - 60, H - 60]
    ].forEach(([x, y]) => (body += textEl(x, y + 9, '❦', { size: 26, family: SERIF, fill: '#6b3f1d' })));
    const pal = { emoji: true, titleFamily: SERIF, bodyFamily: SERIF, nameFamily: SERIF, nameItalic: true, title: '#5a2e0e', name: '#3b1d08', body: '#4a2c14', muted: '#7a5532', line: '#7a5532', accentText: '#6b3f1d', sign: '#3b1d08', spacing: 4 };
    body += centered({ ...cert, title: cert.title === tx('Certificado de Conclusão') ? tx('Pergaminho de Maestria') : cert.title }, W, H, pal);
    body += footer(cert, W, H, pal);
    if (cert.show.seal) body += seal(W / 2, H - 150, 46, '#9b1c1c', cert.emoji, 'wax');
  } else if (cert.template === 'minimal') {
    body += `<rect width="${W}" height="${H}" fill="#ffffff"/>`;
    body += `<rect x="0" y="0" width="${W}" height="10" fill="${A}"/>`;
    const pal = { emoji: false, titleFamily: SANS, bodyFamily: SANS, nameFamily: SANS, title: '#111827', name: '#111827', body: '#374151', muted: '#9ca3af', line: '#e5e7eb', accentText: mix(A, '#000000', 0.2), sign: '#111827', spacing: 6 };
    body += centered(cert, W, H, pal);
    body += footer(cert, W, H, pal);
    if (cert.show.seal) body += `<circle cx="${W / 2}" cy="${H - 140}" r="9" fill="${A}"/>`;
  } else {
    // clássico
    const gold = '#b8860b';
    body += `<rect width="${W}" height="${H}" fill="#fbf7ec"/>`;
    body += `<rect x="26" y="26" width="${W - 52}" height="${H - 52}" fill="none" stroke="${gold}" stroke-width="6"/>`;
    body += `<rect x="40" y="40" width="${W - 80}" height="${H - 80}" fill="none" stroke="${gold}" stroke-width="1.5"/>`;
    body += `<rect x="48" y="48" width="${W - 96}" height="${H - 96}" fill="none" stroke="${A}" stroke-opacity="0.45" stroke-width="1"/>`;
    [
      [40, 40, 1, 1],
      [W - 40, 40, -1, 1],
      [40, H - 40, 1, -1],
      [W - 40, H - 40, -1, -1]
    ].forEach(([x, y, sx, sy]) => {
      body += `<path d="M${x} ${y + sy * 70}V${y}H${x + sx * 70}" fill="none" stroke="${gold}" stroke-width="4"/>`;
      body += `<circle cx="${x + sx * 16}" cy="${y + sy * 16}" r="6" fill="${gold}"/>`;
    });
    const pal = { emoji: true, titleFamily: SERIF, bodyFamily: SERIF, nameFamily: SERIF, nameItalic: true, title: '#8a6508', name: mix(A, '#000000', 0.35), body: '#33302a', muted: '#7c7464', line: '#c9b98a', accentText: mix(A, '#000000', 0.3), sign: '#1f2937', spacing: 5 };
    body += centered(cert, W, H, pal);
    body += footer(cert, W, H, pal);
    if (cert.show.seal) body += seal(W / 2, H - 150, 46, gold, '🏆');
  }
  if (cert.draft) body += draftMark(W, H);
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${body}</svg>`, W, H };
}

/* =========================================================
   EXPORTAR (PNG e PDF)
   ========================================================= */
export async function certToCanvas(cert, scale = 2) {
  const { svg, W, H } = renderCertSvg(cert);
  const img = new Image();
  img.decoding = 'async';
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const cv = document.createElement('canvas');
  cv.width = W * scale;
  cv.height = H * scale;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.drawImage(img, 0, 0, cv.width, cv.height);
  return cv;
}

export const certFileName = (cert, ext) =>
  `Certificado - ${String(cert.skillName || 'Habilidade')
    .replace(/[\\/:*?"<>|]+/g, '')
    .trim()}.${ext}`;

export async function certPngBlob(cert) {
  const cv = await certToCanvas(cert, 2);
  return new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
}

export async function certPdfBlob(cert) {
  const { jsPDF } = await import('jspdf');
  const cv = await certToCanvas(cert, 2);
  const portrait = cert.orient === 'portrait';
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: portrait ? 'portrait' : 'landscape', compress: true });
  const PW = doc.internal.pageSize.getWidth();
  const PH = doc.internal.pageSize.getHeight();
  doc.addImage(cv.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, PW, PH);
  doc.setProperties({ title: `${cert.title} — ${cert.skillName}`, author: cert.name, creator: 'ORBE-G' });
  return doc.output('blob');
}

/** Marca o certificado como emitido (data e código ficam guardados). */
export function issueCert(skill, when = new Date()) {
  const c = certOf(skill);
  return { ...skill, certificate: { ...c, enabled: true, issuedAt: c.issuedAt || when.toISOString(), code: c.code || makeCode(skill, when), endDate: c.endDate || isoDay(when) } };
}
