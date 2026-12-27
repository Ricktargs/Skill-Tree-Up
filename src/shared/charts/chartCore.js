// =========================================================
// 📊 GRÁFICOS — núcleo usado pelas notas e pelo Quadro Digital
// Modelo, estatísticas e o desenho em SVG (texto puro: entra no HTML da
// nota e no SVG do Quadro, e aparece igual em backup e exportação).
//   tipos: pie (pizza) · donut (rosca) · column (colunas) · bar (barras)
//          image (imagens: um cartão por item, com foto, valor e detalhe)
// =========================================================

import { dateLabel, filledDetails, kindOf, normalizeDates, toDetails, viewChart } from './chartDates.js';
import { tx as trad } from '../../i18n/index.jsx';

// Paletas: as três primeiras são os decks de cores das Habilidades (PRESET_DECKS em
// useGameData.js); "clássica" era a única antes e foi validada para daltonismo.
export const PALETTES = [
  ['pastel', 'Pastel', ['#38bdf8', '#34d399', '#c084fc', '#fb923c', '#f472b6', '#fcd775', '#f8a5a5', '#6ee7d8']],
  ['neon', 'Neon', ['#3b82f6', '#06b6d4', '#a855f7', '#ec4899', '#10b981', '#fcd775', '#f8a5a5', '#6ee7d8']],
  ['rpg', 'Elemental', ['#ef4444', '#0284c7', '#15803d', '#eab308', '#64748b']],
  ['suave', 'Suave', ['#7d9bb8', '#e8a0a0', '#7fa889', '#f2b880', '#b9a3d1', '#a9d8e8', '#e8c5a0', '#b8ddb5']],
  ['classica', 'Clássica', ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948']],
  ['azul', 'Azuis', ['#1d4ed8', '#60a5fa', '#0e7490', '#67e8f9', '#4338ca', '#a5b4fc']],
  ['rosa', 'Rosas', ['#be185d', '#f472b6', '#7e22ce', '#d8b4fe', '#e11d48', '#fda4af']],
  ['verde', 'Verdes', ['#15803d', '#4ade80', '#0f766e', '#5eead4', '#4d7c0f', '#bef264']]
];
const rgb = (hex) => {
  const h = hex.slice(1);
  const f = h.length < 6 ? [...h].map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) || 0);
};
/** cor do item i na paleta (acabou a paleta: recomeça um pouco mais escura) */
export function colorFor(i, palette = 'pastel') {
  const list = (PALETTES.find(([id]) => id === palette) || PALETTES[0])[2];
  const turn = Math.floor(i / list.length);
  const base = list[i % list.length];
  if (!turn) return base;
  const k = turn % 2 ? 0.72 : 0.86;
  return `#${rgb(base).map((c) => Math.round(c * k).toString(16).padStart(2, '0')).join('')}`;
}
// texto em cima da cor: escuro nas claras, branco nas escuras
const inkOn = (hex) => {
  const [r, g, b] = rgb(hex);
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? '#1b1330' : '#fff';
};

export const TYPES = [
  // [id, ícone (RtIcon), nome]
  ['image', 'image', 'Imagens'],
  ['bar', 'bars', 'Barras'],
  ['column', 'columns', 'Colunas'],
  ['pie', 'pie', 'Pizza'],
  ['donut', 'donut', 'Rosca']
];

/* Direção: 'v' (vertical) ou 'h' (horizontal).
   colunas = vertical e barras = horizontal; na pizza e na rosca é a legenda (embaixo ou
   do lado); nas imagens, os cartões (um embaixo do outro ou lado a lado). */
export const orientOf = (m) => (m.type === 'column' ? 'v' : m.type === 'bar' ? 'h' : m.orient === 'v' ? 'v' : 'h');
export const setOrient = (m, o) => ({ ...m, orient: o, type: m.type === 'column' || m.type === 'bar' ? (o === 'v' ? 'column' : 'bar') : m.type });

export function newChart(type = 'column') {
  return {
    v: 1,
    type,
    palette: 'pastel',
    title: trad('Meu gráfico'),
    items: [
      { label: trad('Item A'), value: 40, color: colorFor(0) },
      { label: trad('Item B'), value: 25, color: colorFor(1) },
      { label: trad('Item C'), value: 20, color: colorFor(2) },
      { label: trad('Item D'), value: 15, color: colorFor(3) }
    ],
    prefix: '',
    suffix: '',
    decimals: 0,
    sort: 'none',
    orient: 'h',
    fit: 'cover', // imagens: cover (preenche) · contain (inteira)
    show: { values: true, percent: true, legend: true, stats: false, grid: true }
  };
}

const between = (v, lo, hi, def) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? def : Math.max(lo, Math.min(hi, Number(v))));

const cleanPic = (it) => ({
  img: /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(it.img || '') ? it.img : '',
  ratio: Number(it.ratio) > 0 ? Math.max(0.05, Math.min(20, Number(it.ratio))) : 0,
  zoom: between(it.zoom, PIC_ZOOM[0], PIC_ZOOM[1], 1),
  px: between(it.px, 0, 1, 0.5),
  py: between(it.py, 0, 1, 0.5)
});
export function normalizeChart(c) {
  const base = newChart(c && c.type);
  const m = { ...base, ...(c || {}) };
  // gráficos de antes das paletas continuam com as cores que já tinham
  if (!PALETTES.some(([id]) => id === (c ? c.palette : m.palette))) m.palette = 'classica';
  const used = new Set();
  m.items = (Array.isArray(m.items) ? m.items : base.items).map((it, i) => {
    // id: liga o item aos dados dele em cada data
    let id = typeof it.id === 'string' && it.id ? it.id : `i${i}`;
    while (used.has(id)) id = `${id}_`;
    used.add(id);
    return { id, label: String(it.label ?? `Item ${i + 1}`), value: Number(it.value) || 0, color: /^#[0-9a-f]{3,8}$/i.test(it.color || '') ? it.color : colorFor(i, m.palette), detail: toDetails(it.detail), ...cleanPic(it), when: /^\d{4}-\d{2}-\d{2}$/.test(it.when || '') ? it.when : '', ...(it.extra ? { extra: true } : {}) };
  });
  m.dates = normalizeDates(m.dates, m.items, cleanPic);
  m.items = m.items.filter((it) => !it.extra || Object.values(m.dates).some((r) => r[it.id]));
  m.date = kindOf(m.date || '') ? m.date : '';
  m.orient = m.orient === 'v' ? 'v' : 'h';
  // código, nome e hora da última mudança (o mesmo gráfico em várias notas: ver chartLinks.js)
  m.cid = /^[a-z0-9]{6,40}$/i.test(m.cid || '') ? m.cid : '';
  m.name = String(m.name || '').slice(0, 80);
  m.rev = Number(m.rev) || 0;
  m.size = Math.round(between(m.size, 15, 100, 100)); // largura na nota (%)
  m.x = Math.round(between(m.x, 0, 100, 50) * 10) / 10; // posição para os lados (0 esquerda · 50 centro · 100 direita)
  m.z = Math.round(between(m.z, 0.4, 3, 1) * 100) / 100; // tamanho das letras (arrastar o canto na vertical)
  m.row = m.row === true; // ao lado de outro gráfico ou foto, na mesma linha
  m.fit = m.fit === 'contain' ? 'contain' : 'cover';
  m.show = { ...base.show, ...(m.show || {}) };
  // sem escolha guardada: gráfico antigo com estatísticas mostra as de antes; os outros, todas
  const oldStats = !(c && c.stats) && Boolean(c && c.show && c.show.stats);
  m.stats = Object.fromEntries(STATS.map(([id]) => [id, c && c.stats ? c.stats[id] !== false : !oldStats || OLD_STATS.includes(id)]));
  m.decimals = Math.max(0, Math.min(4, Math.round(Number(m.decimals) || 0)));
  if (!TYPES.some(([t]) => t === m.type)) m.type = 'column';
  return m;
}

/* ---------- estatísticas ---------- */
export function chartStats(items) {
  const vals = items.map((i) => Number(i.value) || 0);
  const n = vals.length;
  const total = vals.reduce((a, b) => a + b, 0);
  if (!n) return { n: 0, total: 0, mean: 0, median: 0, min: null, max: null, stdev: 0, range: 0, pct: [] };
  const mean = total / n;
  const sorted = [...vals].sort((a, b) => a - b);
  const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const variance = vals.reduce((a, v) => a + (v - mean) ** 2, 0) / n;
  let iMin = 0;
  let iMax = 0;
  vals.forEach((v, i) => {
    if (v < vals[iMin]) iMin = i;
    if (v > vals[iMax]) iMax = i;
  });
  const abs = vals.reduce((a, v) => a + Math.abs(v), 0) || 1;
  return {
    n,
    total,
    mean,
    median,
    min: { i: iMin, label: items[iMin].label, value: vals[iMin], when: items[iMin].when || '' },
    max: { i: iMax, label: items[iMax].label, value: vals[iMax], when: items[iMax].when || '' },
    stdev: Math.sqrt(variance),
    range: vals[iMax] - vals[iMin],
    pct: vals.map((v) => (Math.abs(v) / abs) * 100)
  };
}

export const formatNum = (m, v) => {
  const d = m.decimals || 0;
  const s = (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  return `${m.prefix || ''}${s}${m.suffix || ''}`;
};
/** Número com decimal só quando precisa (média, mediana, desvio…). */
export const formatSmart = (m, v) => {
  const n = Number(v) || 0;
  const d = Number.isInteger(n) ? m.decimals || 0 : Math.max(m.decimals || 0, Math.abs(n) < 10 ? 2 : 1);
  return formatNum({ ...m, decimals: d }, n);
};
const pctStr = (p) => `${p >= 10 || p === 0 ? Math.round(p) : p.toFixed(1).replace('.', ',')}%`;

/* Informações do gráfico: cada uma liga/desliga em m.stats */
export const STATS = [
  ['total', 'Total', (m, s) => formatNum(m, s.total)],
  ['mean', 'Média', (m, s) => formatSmart(m, s.mean)],
  ['median', 'Mediana', (m, s) => formatSmart(m, s.median)],
  ['min', 'Mínimo', (m, s) => (s.min ? `${formatNum(m, s.min.value)} · ${s.min.label}` : '—')],
  ['max', 'Máximo', (m, s) => (s.max ? `${formatNum(m, s.max.value)} · ${s.max.label}` : '—')],
  ['range', 'Amplitude', (m, s) => formatNum(m, s.range)],
  ['stdev', 'Desvio padrão', (m, s) => formatSmart(m, s.stdev)],
  ['count', 'Itens', (m, s) => String(s.n)]
];
/** nome da estatística; Mínimo e Máximo levam o dia/mês do item, se ele tiver data ("Máximo · 18/12") */
export const statName = (id, name, s) => {
  const day = (id === 'min' && s.min && s.min.when) || (id === 'max' && s.max && s.max.when) || '';
  return day ? `${trad(name)} · ${day.slice(8)}/${day.slice(5, 7)}` : trad(name);
};
const OLD_STATS = ['total', 'mean', 'median', 'max']; // as que apareciam antes de dar para escolher

/* ---------- desenho ---------- */
const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cut = (t, n) => (String(t).length > n ? `${String(t).slice(0, n - 1)}…` : String(t));
const FONT = `font-family="inherit"`;

/** "Título: texto" de cada detalhe */
const detailLines = (it) => filledDetails(it.detail).map((x) => [x.t.trim(), x.d.trim()].filter(Boolean).join(': '));
export const PIC_ZOOM = [0.5, 4];
/** onde a imagem fica dentro do quadro w × h: zoom (1 = justa) e posição (0 = esquerda/topo, 1 = direita/embaixo) */
export function placePicture(it, w, h, fit) {
  const r = it.ratio;
  const wide = fit === 'contain' ? Math.min(w, h * r) : Math.max(w, h * r);
  const iw = wide * it.zoom;
  const ih = iw / r;
  return { iw, ih, ix: (w - iw) * it.px, iy: (h - ih) * it.py };
}
// imagem recortada no quadro, com os cantos arredondados
const picture = (it, x, y, w, h, round, fit = 'cover') => {
  const n = (v) => +v.toFixed(2);
  const about = `<title>${esc(it.label)}${detailLines(it).map((x) => `\n${esc(x)}`).join('')}</title>`;
  const tag = `data-pic="${it.i}" data-w="${n(w)}" data-h="${n(h)}"`;
  // quadro em volta da imagem que está sendo ajustada no editor
  const ring = it.focus ? `<rect x="${x - 3}" y="${y - 3}" width="${w + 6}" height="${h + 6}" rx="${round + 3}" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="6 4"/>` : '';
  // sem a proporção da imagem (ainda não carregou): centralizada
  if (!it.ratio) return `<image ${tag} href="${it.img}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid ${fit === 'contain' ? 'meet' : 'slice'}" style="clip-path:inset(0 round ${round}px)">${about}</image>${ring}`;
  const { iw, ih, ix, iy } = placePicture(it, w, h, fit);
  const clip = [-iy, iw - w + ix, ih - h + iy, -ix].map((v) => `${n(v)}px`).join(' ');
  return `<image ${tag} href="${it.img}" x="${n(x + ix)}" y="${n(y + iy)}" width="${n(iw)}" height="${n(ih)}" preserveAspectRatio="none" style="clip-path:inset(${clip} round ${round}px)">${about}</image>${ring}`;
};

// quebra o texto em linhas que cabem em `width` (o SVG não quebra sozinho)
function wrapText(text, width, size, maxLines) {
  const max = Math.max(6, Math.floor(width / (size * 0.53)));
  const lines = [];
  String(text || '').split(/\r?\n/).forEach((par) => {
    let line = '';
    par.trim().split(/\s+/).forEach((word) => {
      let w = word;
      while (w.length > max) {
        if (line) lines.push(line);
        line = '';
        lines.push(w.slice(0, max));
        w = w.slice(max);
      }
      if (line && line.length + 1 + w.length > max) {
        lines.push(line);
        line = w;
      } else line = line ? `${line} ${w}` : w;
    });
    if (line) lines.push(line);
  });
  if (lines.length <= maxLines) return lines;
  const out = lines.slice(0, maxLines);
  out[maxLines - 1] = `${out[maxLines - 1].slice(0, max - 1)}…`;
  return out;
}

const dayText = (d) => d.split('-').reverse().join('/');
// data do item (se tiver) e os detalhes
// linhas do cartão: { text, bold: quantas letras do começo são do título }
const cardLines = (it, width) => {
  const out = it.when ? [{ text: dayText(it.when), bold: 0 }] : [];
  filledDetails(it.detail).forEach(({ t, d }) => {
    const title = t.trim().replace(/\s+/g, ' ');
    let left = title ? title.length + (d.trim() ? 1 : 0) : 0; // com os dois-pontos
    wrapText(d.trim() ? [title, d.trim()].filter(Boolean).join(': ') : title, width, 12.5, 8).forEach((text) => {
      const bold = Math.min(left, text.length);
      left = Math.max(0, left - text.length - 1);
      out.push({ text, bold });
    });
  });
  return out;
};

/** 🖼 cartões com imagem, valor e detalhe. Devolve { body, bottom } */
function drawImages(m, items, valTxt, W, top, wholeW = W) {
  let body = '';
  const big = Math.max(...items.map((i) => Math.abs(i.value)), 0) || 1;
  // cartão estreito: a letra do valor diminui um pouco antes de cortar o texto
  const snug = (t, w, size) => Math.round(Math.max(9, Math.min(size, w / (Math.max(1, t.length) * 0.55))) * 10) / 10;
  const photo = (it, x, y, w, h) => {
    const back = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${it.color}" fill-opacity="${it.img ? 0.12 : 0.22}"/>`;
    if (it.img) return back + picture(it, x, y, w, h, 12, m.fit);
    return `${back}<text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" dominant-baseline="central" font-size="${Math.min(40, h * 0.4)}" font-weight="800" fill="${it.color}" ${FONT}>${esc((String(it.label).trim()[0] || '?').toUpperCase())}</text>`;
  };
  const meter = (it, x, y, w) =>
    `<rect x="${x}" y="${y}" width="${w}" height="6" rx="3" fill="currentColor" fill-opacity="0.1"/><rect x="${x}" y="${y}" width="${Math.max(6, (Math.abs(it.value) / big) * w)}" height="6" rx="3" fill="${it.color}"/>`;
  const textLines = (lines, x, y) => lines.map((l, i) => `<text x="${x}" y="${y + i * 17}" font-size="12.5" fill="currentColor" ${FONT}>${l.bold ? `<tspan font-weight="800">${esc(l.text.slice(0, l.bold))}</tspan>` : ''}<tspan opacity="0.78">${esc(l.text.slice(l.bold))}</tspan></text>`).join('');
  let y = top;

  if (orientOf(m) === 'v') {
    // um embaixo do outro: foto à esquerda, textos à direita
    const pw = Math.min(132, Math.round(W * 0.3));
    const ph = Math.round(pw * 0.75);
    const tx = 16 + pw + 18;
    const tw = W - 16 - tx;
    items.forEach((it, k) => {
      const vt = valTxt(it);
      const lines = cardLines(it, tw);
      const h = Math.max(ph, 58 + lines.length * 17);
      if (k) body += `<line x1="16" x2="${W - 16}" y1="${y - 8}" y2="${y - 8}" stroke="currentColor" stroke-opacity="0.1"/>`;
      body += photo(it, 16, y, pw, ph);
      body += `<text x="${tx}" y="${y + 18}" font-size="15" font-weight="800" fill="currentColor" ${FONT}>${esc(cut(it.label, Math.max(4, Math.floor((tw - (vt ? vt.length * 8.6 + 10 : 0)) / 8.6))))}</text>`;
      if (vt) body += `<text x="${W - 16}" y="${y + 18}" text-anchor="end" font-size="15" font-weight="800" fill="currentColor" ${FONT}>${esc(vt)}</text>`;
      body += meter(it, tx, y + 30, tw);
      body += textLines(lines, tx, y + 56);
      y += h + 16;
    });
    return { body, bottom: y - 8 };
  }

  // lado a lado: até 4 por linha
  const n = items.length;
  // quantos por linha: decide na largura toda. Gráfico mais estreito mantém a fileira e junta os itens
  const gap = W < wholeW * 0.75 || W < 420 ? 8 : 14;
  const fit = Math.max(1, Math.floor((wholeW - 18) / 118));
  const squeeze = Math.max(1, Math.floor((W - 32 + gap) / (52 + gap)));
  // não coube numa fileira só: divide por igual (9 itens: 5 + 4, e não 8 + 1)
  const even = (max) => (n <= max ? Math.max(1, n) : Math.ceil(n / Math.ceil(n / max)));
  const cols = even(Math.min(fit, squeeze));
  const cw = Math.min(300, (W - 32 - gap * (cols - 1)) / cols);
  const left = (W - (cw * cols + gap * (cols - 1))) / 2;
  const ph = Math.round(cw * 0.72);
  for (let r = 0; r < n; r += cols) {
    const line = items.slice(r, r + cols);
    let rowH = 0;
    line.forEach((it, c) => {
      const x = left + c * (cw + gap);
      const vt = valTxt(it);
      const lines = cardLines(it, cw);
      let ty = y + ph + 20;
      body += photo(it, x, y, cw, ph);
      body += `<text x="${x}" y="${ty}" font-size="14" font-weight="800" fill="currentColor" ${FONT}>${esc(cut(it.label, Math.floor(cw / 8)))}</text>`;
      if (vt) {
        ty += 19;
        body += `<text x="${x}" y="${ty}" font-size="${snug(vt, cw, 13.5)}" font-weight="700" fill="currentColor" opacity="0.9" ${FONT}>${esc(cut(vt, Math.floor(cw / (snug(vt, cw, 13.5) * 0.54))))}</text>`;
      }
      body += meter(it, x, ty + 9, cw);
      body += textLines(lines, x, ty + 33);
      rowH = Math.max(rowH, ty + 18 + lines.length * 17 + (lines.length ? 4 : 0) - y);
    });
    y += rowH + 16;
  }
  return { body, bottom: y - 8 };
}

function orderedItems(m) {
  const list = m.items.map((it, i) => ({ ...it, i }));
  if (m.sort === 'desc') list.sort((a, b) => b.value - a.value);
  if (m.sort === 'asc') list.sort((a, b) => a.value - b.value);
  // pela data do item (quem não tem data fica no fim)
  if (m.sort === 'newest' || m.sort === 'oldest') {
    const dir = m.sort === 'newest' ? -1 : 1;
    list.sort((a, b) => (!a.when || !b.when ? Boolean(b.when) - Boolean(a.when) : dir * a.when.localeCompare(b.when)));
  }
  return list;
}
// passo bonito do eixo (1, 2 ou 5 × 10^n) e o teto em cima dele
function niceStep(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const f = v / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}
function axis(maxV, minV = 0, ticks = 4) {
  const step = niceStep((maxV - minV) / ticks || 1);
  const lo = Math.floor(minV / step) * step;
  const hi = Math.max(lo + step, Math.ceil(maxV / step) * step);
  const list = [];
  for (let v = lo; v <= hi + step / 2; v += step) list.push(+v.toFixed(10));
  return { lo, hi, list };
}
// "teto" bonito para o eixo (1, 2, 2,5 ou 5 × 10^n)
function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const f = v / p;
  const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nf * p;
}
const arc = (cx, cy, r, a0, a1) => {
  const x0 = cx + r * Math.cos(a0);
  const y0 = cy + r * Math.sin(a0);
  const x1 = cx + r * Math.cos(a1);
  const y1 = cy + r * Math.sin(a1);
  return { x0, y0, x1, y1, large: a1 - a0 > Math.PI ? 1 : 0 };
};

/** Desenha o gráfico. Devolve { inner, w, h } (o conteúdo do <svg> e o tamanho). focus: item com a imagem em ajuste */
export function renderChart(model, { focus = -1, zoom = 1, full = zoom } = {}) {
  const m = viewChart(normalizeChart(model)); // os dados da data que está na tela
  const items = orderedItems(m).map((it) => (it.i === focus ? { ...it, focus: true } : it));
  const st = chartStats(m.items);
  // zoom: a largura do desenho encolhe e, esticado na nota, tudo aparece maior (ou menor)
  // full: o mesmo, com o gráfico na largura toda da nota (decide quantos itens vão por linha)
  const widthAt = (z, max) => Math.round(640 / Math.max(0.2, Math.min(max, z || 1)));
  const W = widthAt(zoom, 3.4);
  const wholeW = Math.max(W, widthAt(full, 2.5));
  const when = m.date ? dateLabel(m.date) : '';
  const titleH = m.title || when ? 40 : 12;
  const statList = m.show.stats && st.n ? STATS.filter(([id]) => m.stats[id]) : [];
  const statCols = Math.min(4, Math.max(1, Math.floor((W - 24) / 118)), statList.length) || 1;
  const statsH = statList.length ? Math.ceil(statList.length / statCols) * 46 + 12 : 0;
  let body = '';
  let H = 360;
  const valTxt = (it) => {
    const p = st.pct[it.i];
    const parts = [];
    if (m.show.values) parts.push(formatNum(m, it.value));
    if (m.show.percent) parts.push(m.show.values ? `(${pctStr(p)})` : pctStr(p));
    return parts.join(' ');
  };

  if (m.type === 'image') {
    const d = drawImages(m, items, valTxt, W, titleH + 10, wholeW);
    body += d.body;
    H = Math.max(120, d.bottom + 10) + statsH;
  } else if (m.type === 'pie' || m.type === 'donut') {
    const legend = m.show.legend && items.length > 0;
    const below = legend && (orientOf(m) === 'v' || W < 520); // vertical (ou sem espaço do lado): legenda embaixo
    const legendH = below ? 26 * Math.min(items.length, 12) + 26 : 0;
    H = Math.max(300, legend && !below ? titleH + 26 * Math.min(items.length, 12) + 40 : 0) + legendH + statsH;
    const plotH = H - titleH - statsH - legendH;
    const R = Math.min(130, plotH / 2 - 14, (W - 40) / 2);
    const cx = legend && !below ? 24 + R : W / 2;
    const cy = titleH + plotH / 2;
    const total = items.reduce((a, it) => a + Math.max(0, it.value), 0);
    if (total <= 0) {
      body += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="currentColor" opacity="0.08"/>`;
    } else {
      let a = -Math.PI / 2;
      const gap = items.length > 1 ? 0.012 : 0;
      items.forEach((it) => {
        const v = Math.max(0, it.value);
        if (!v) return;
        const span = (v / total) * Math.PI * 2;
        const a0 = a + gap;
        const a1 = a + span - gap;
        a += span;
        if (span >= Math.PI * 2 - 0.0001) {
          body += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${it.color}"/>`;
        } else {
          const o = arc(cx, cy, R, a0, a1);
          if (m.type === 'donut') {
            const r2 = R * 0.6;
            const n = arc(cx, cy, r2, a0, a1);
            body += `<path d="M${o.x0} ${o.y0}A${R} ${R} 0 ${o.large} 1 ${o.x1} ${o.y1}L${n.x1} ${n.y1}A${r2} ${r2} 0 ${o.large} 0 ${n.x0} ${n.y0}Z" fill="${it.color}"><title>${esc(it.label)}: ${esc(valTxt(it) || formatNum(m, it.value))}</title></path>`;
          } else {
            body += `<path d="M${cx} ${cy}L${o.x0} ${o.y0}A${R} ${R} 0 ${o.large} 1 ${o.x1} ${o.y1}Z" fill="${it.color}"><title>${esc(it.label)}: ${esc(valTxt(it) || formatNum(m, it.value))}</title></path>`;
          }
        }
        // % dentro da fatia (só se couber)
        const mid = a - span / 2;
        const p = st.pct[it.i];
        if (m.show.percent && p >= 6) {
          const rr = m.type === 'donut' ? R * 0.8 : R * 0.64;
          body += `<text x="${cx + rr * Math.cos(mid)}" y="${cy + rr * Math.sin(mid)}" text-anchor="middle" dominant-baseline="central" font-size="13" font-weight="800" fill="${inkOn(it.color)}" ${FONT}>${pctStr(p)}</text>`;
        }
      });
      if (m.type === 'donut') {
        body += `<text x="${cx}" y="${cy - 8}" text-anchor="middle" font-size="12" fill="currentColor" opacity="0.65" ${FONT}>Total</text>`;
        body += `<text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="18" font-weight="800" fill="currentColor" ${FONT}>${esc(formatNum(m, st.total))}</text>`;
      }
    }
    if (legend) {
      const side = W < 480 ? 20 : 70;
      const lx = below ? side : cx + R + 40;
      const rx = below ? W - side : W - 16;
      const top = below ? titleH + plotH + 17 : cy - (Math.min(items.length, 12) * 26) / 2 + 13;
      items.slice(0, 12).forEach((it, k) => {
        const y = top + k * 26;
        if (it.img) body += `<rect x="${lx - 6}" y="${y - 12}" width="24" height="24" rx="7" fill="${it.color}"/>${picture(it, lx - 4, y - 10, 20, 20, 5)}`;
        else body += `<rect x="${lx}" y="${y - 7}" width="14" height="14" rx="4" fill="${it.color}"/>`;
        body += `<text x="${lx + 24}" y="${y}" dominant-baseline="central" font-size="14" fill="currentColor" ${FONT}>${esc(cut(it.label, Math.max(4, Math.min(26, Math.floor((rx - lx - 30 - valTxt(it).length * 7.6) / 7.8)))))}</text>`;
        const vt = valTxt(it);
        if (vt) body += `<text x="${rx}" y="${y}" text-anchor="end" dominant-baseline="central" font-size="13" font-weight="700" fill="currentColor" opacity="0.75" ${FONT}>${esc(vt)}</text>`;
      });
      if (items.length > 12) body += `<text x="${lx}" y="${top + 12 * 26}" font-size="12" fill="currentColor" opacity="0.6" ${FONT}>+${items.length - 12} itens</text>`;
    }
  } else if (m.type === 'column') {
    const pics = items.some((i) => i.img) ? 46 : 0; // fotos embaixo das colunas
    H = Math.max(230, Math.min(360, Math.round(W * 0.5625))) + pics + statsH; // estreito: baixa junto, continua deitado
    const x0 = 60;
    const x1 = W - 16;
    const yTop = titleH + 18;
    const yBot = H - statsH - 44 - pics;
    const ax = axis(Math.max(0, ...items.map((i) => i.value)), Math.min(0, ...items.map((i) => i.value)));
    const lo = ax.lo;
    const maxV = ax.hi;
    const Y = (v) => yBot - ((v - lo) / (maxV - lo)) * (yBot - yTop);
    for (const v of ax.list) {
      const y = Y(v);
      if (m.show.grid) body += `<line x1="${x0}" x2="${x1}" y1="${y}" y2="${y}" stroke="currentColor" stroke-opacity="${v === 0 ? 0.35 : 0.1}" stroke-width="1"/>`;
      body += `<text x="${x0 - 8}" y="${y}" text-anchor="end" dominant-baseline="central" font-size="11" fill="currentColor" opacity="0.6" ${FONT}>${esc(formatSmart(m, v))}</text>`;
    }
    const n = Math.max(1, items.length);
    const band = (x1 - x0) / n;
    const bw = Math.min(64, band * 0.62);
    items.forEach((it, k) => {
      const cx = x0 + band * (k + 0.5);
      const yv = Y(it.value);
      const y0 = Y(0);
      const top = Math.min(yv, y0);
      const h = Math.max(1, Math.abs(y0 - yv));
      const r = Math.min(4, bw / 2, h);
      const x = cx - bw / 2;
      // ponta arredondada só do lado do valor
      const d = it.value >= 0 ? `M${x} ${top + h}V${top + r}Q${x} ${top} ${x + r} ${top}H${x + bw - r}Q${x + bw} ${top} ${x + bw} ${top + r}V${top + h}Z` : `M${x} ${top}V${top + h - r}Q${x} ${top + h} ${x + r} ${top + h}H${x + bw - r}Q${x + bw} ${top + h} ${x + bw} ${top + h - r}V${top}Z`;
      body += `<path d="${d}" fill="${it.color}"><title>${esc(it.label)}: ${esc(formatNum(m, it.value))} (${pctStr(st.pct[it.i])})</title></path>`;
      const vt = valTxt(it);
      if (vt) body += `<text x="${cx}" y="${it.value >= 0 ? top - 7 : top + h + 15}" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor" ${FONT}>${esc(cut(vt, Math.max(4, Math.min(18, Math.floor(band / 6.4)))))}</text>`;
      const ps = Math.min(40, band - 6);
      if (it.img) body += picture(it, cx - ps / 2, yBot + 7, ps, ps, 9);
      body += `<text x="${cx}" y="${yBot + 18 + pics}" text-anchor="middle" font-size="12" fill="currentColor" opacity="0.8" ${FONT}>${esc(cut(it.label, Math.max(4, Math.floor(band / 7.5))))}</text>`;
    });
  } else {
    // barras deitadas
    const rowH = 34;
    // + uma faixa embaixo das barras para o total (no canto direito)
    const totalH = items.length ? 30 : 0;
    H = titleH + 16 + rowH * Math.max(1, items.length) + 16 + totalH + statsH;
    const labelW = Math.min(150, Math.round(W * 0.26));
    const x0 = labelW + 12;
    const x1 = W - 110;
    const maxV = axis(Math.max(0, ...items.map((i) => i.value))).hi;
    const X = (v) => x0 + (Math.max(0, v) / maxV) * (x1 - x0);
    if (m.show.grid)
      for (let t = 1; t <= 4; t++) {
        const x = x0 + ((x1 - x0) * t) / 4;
        body += `<line x1="${x}" x2="${x}" y1="${titleH + 8}" y2="${titleH + 16 + rowH * items.length}" stroke="currentColor" stroke-opacity="0.08"/>`;
      }
    items.forEach((it, k) => {
      const y = titleH + 16 + k * rowH;
      const bh = 20;
      const w = Math.max(2, X(it.value) - x0);
      const r = Math.min(4, bh / 2, w);
      body += `<text x="${labelW}" y="${y + bh / 2}" text-anchor="end" dominant-baseline="central" font-size="13" fill="currentColor" opacity="0.85" ${FONT}>${esc(cut(it.label, Math.max(3, Math.floor((labelW - (it.img ? 44 : 0)) / 6.9))))}</text>`;
      if (it.img) body += picture(it, 10, y - 4, 28, 28, 7);
      body += `<path d="M${x0} ${y}H${x0 + w - r}Q${x0 + w} ${y} ${x0 + w} ${y + r}V${y + bh - r}Q${x0 + w} ${y + bh} ${x0 + w - r} ${y + bh}H${x0}Z" fill="${it.color}"><title>${esc(it.label)}: ${esc(formatNum(m, it.value))} (${pctStr(st.pct[it.i])})</title></path>`;
      const vt = valTxt(it);
      if (vt) body += `<text x="${x0 + w + 8}" y="${y + bh / 2}" dominant-baseline="central" font-size="12" font-weight="700" fill="currentColor" ${FONT}>${esc(vt)}</text>`;
    });
    body += `<line x1="${x0}" x2="${x0}" y1="${titleH + 8}" y2="${titleH + 16 + rowH * items.length}" stroke="currentColor" stroke-opacity="0.3"/>`;
    if (totalH) {
      const ty = titleH + 16 + rowH * items.length + 14;
      body += `<text x="${W - 16}" y="${ty}" text-anchor="end" dominant-baseline="central" ${FONT}><tspan font-size="12" fill="currentColor" opacity="0.65">Total </tspan><tspan font-size="17" font-weight="800" fill="currentColor">${esc(formatNum(m, st.total))}</tspan></text>`;
    }
  }

  let head = '';
  if (m.title) head += `<text x="16" y="26" font-size="18" font-weight="800" fill="currentColor" ${FONT}>${esc(cut(m.title, Math.max(6, Math.floor((W - 32 - (when ? when.length * 7.4 + 14 : 0)) / 10))))}</text>`;
  if (when) head += `<text x="${m.title ? W - 16 : 16}" y="26" text-anchor="${m.title ? 'end' : 'start'}" font-size="13" font-weight="700" fill="currentColor" opacity="0.7" ${FONT}>${esc(when)}</text>`;
  if (statList.length) {
    const y0 = H - statsH;
    const gap = 8;
    const cw = (W - 32 - gap * (statCols - 1)) / statCols;
    statList.forEach(([id, name, value], k) => {
      const x = 16 + (k % statCols) * (cw + gap);
      const y = y0 + 4 + Math.floor(k / statCols) * 46;
      const room = Math.max(8, Math.floor((cw - 20) / 7.4));
      head += `<rect x="${x}" y="${y}" width="${cw}" height="40" rx="9" fill="currentColor" fill-opacity="0.05"/>`;
      head += `<text x="${x + 10}" y="${y + 15}" font-size="10.5" fill="currentColor" opacity="0.6" ${FONT}>${esc(statName(id, name, st))}</text>`;
      head += `<text x="${x + 10}" y="${y + 31}" font-size="13" font-weight="800" fill="currentColor" ${FONT}>${esc(cut(value(m, st), room))}</text>`;
    });
  }
  return { inner: head + body, w: W, h: Math.round(H) };
}

/**
 * Canto arrastado (dx, dy na tela) a partir de { w, h, z }: na horizontal os itens se juntam ou
 * se afastam; na vertical as letras mudam; na diagonal cresce tudo por igual (como uma foto).
 */
export function stretch({ w, h, z }, dx, dy) {
  const steady = (d) => (Math.abs(d) < 10 ? 0 : d - Math.sign(d) * 10); // a mão treme: pouquinho não conta
  return { w: w + dx, z: Math.max(0.4, Math.min(3, z * Math.max(0.3, (h + steady(dy)) / h))) };
}

/** O <svg> completo (para as notas). */
export function chartSvg(model, zoom = 1, full = zoom) {
  const { inner, w, h } = renderChart(model, { zoom, full });
  return `<svg class="orbe-chart-svg" viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc((model && model.title) || trad('Gráfico'))}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
}

/* ---------- guardar no HTML da nota ---------- */
export const encodeChart = (m) => encodeURIComponent(JSON.stringify(normalizeChart(m)));
export function decodeChart(s) {
  try {
    return normalizeChart(JSON.parse(decodeURIComponent(s || '')));
  } catch {
    return null;
  }
}
/** onde e de que tamanho o gráfico fica: é de cada lugar, não muda junto nas outras notas */
export const placeOf = (m) => ({ size: m.size ?? 100, x: m.x ?? 50, z: m.z ?? 1, row: m.row === true });
export const NEW_PLACE = { size: 100, x: 50, z: 1, row: false };
/** margem esquerda (%) para a posição x, com a largura size */
export const leftOf = ({ size, x }) => Math.round((100 - size) * x) / 100;
const placeAttrs = (m) => {
  const p = placeOf(m);
  const css = [p.size < 100 ? `width: ${Math.max(15, Math.round(p.size))}%` : '', !p.row && p.size < 100 && p.x !== 50 ? `margin-left: ${leftOf(p)}%` : ''].filter(Boolean).join('; ');
  return `${p.row ? ' data-align="row"' : ''}${p.z !== 1 ? ` data-z="${p.z}"` : ''}${css ? ` style="${css}"` : ''}`;
};
export const chartFigureHtml = (m) => `<figure class="nr-chart" contenteditable="false"${placeAttrs(m)} data-chart="${encodeChart(m)}">${chartSvg(m)}</figure>`;
