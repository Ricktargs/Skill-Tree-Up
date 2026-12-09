// =========================================================
// 📊 GRÁFICOS — núcleo usado pelas notas e pelo Quadro Digital
// Modelo, estatísticas e o desenho em SVG (texto puro: entra no HTML da
// nota e no SVG do Quadro, e aparece igual em backup e exportação).
//   tipos: pie (pizza) · donut (rosca) · column (colunas) · bar (barras)
// =========================================================

// paleta de categorias (ordem fixa, validada para daltonismo; dá para trocar a cor de cada item)
export const PALETTE = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'];
const EXTRA = ['#64748b', '#94a3b8', '#475569', '#a3a3a3'];
export const colorFor = (i) => (i < PALETTE.length ? PALETTE[i] : EXTRA[(i - PALETTE.length) % EXTRA.length]);

export const TYPES = [
  ['pie', '🥧', 'Pizza'],
  ['donut', '🍩', 'Rosca'],
  ['column', '📊', 'Colunas'],
  ['bar', '📶', 'Barras']
];

export function newChart(type = 'column') {
  return {
    v: 1,
    type,
    title: 'Meu gráfico',
    items: [
      { label: 'Item A', value: 40, color: colorFor(0) },
      { label: 'Item B', value: 25, color: colorFor(1) },
      { label: 'Item C', value: 20, color: colorFor(2) },
      { label: 'Item D', value: 15, color: colorFor(3) }
    ],
    prefix: '',
    suffix: '',
    decimals: 0,
    sort: 'none',
    show: { values: true, percent: true, legend: true, stats: false, grid: true }
  };
}

export function normalizeChart(c) {
  const base = newChart(c && c.type);
  const m = { ...base, ...(c || {}) };
  m.items = (Array.isArray(m.items) ? m.items : base.items).map((it, i) => ({ label: String(it.label ?? `Item ${i + 1}`), value: Number(it.value) || 0, color: /^#[0-9a-f]{3,8}$/i.test(it.color || '') ? it.color : colorFor(i) }));
  m.show = { ...base.show, ...(m.show || {}) };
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
    min: { i: iMin, label: items[iMin].label, value: vals[iMin] },
    max: { i: iMax, label: items[iMax].label, value: vals[iMax] },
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

/* ---------- desenho ---------- */
const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cut = (t, n) => (String(t).length > n ? `${String(t).slice(0, n - 1)}…` : String(t));
const FONT = `font-family="inherit"`;

function orderedItems(m) {
  const list = m.items.map((it, i) => ({ ...it, i }));
  if (m.sort === 'desc') list.sort((a, b) => b.value - a.value);
  if (m.sort === 'asc') list.sort((a, b) => a.value - b.value);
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

/** Desenha o gráfico. Devolve { inner, w, h } (o conteúdo do <svg> e o tamanho). */
export function renderChart(model) {
  const m = normalizeChart(model);
  const items = orderedItems(m);
  const st = chartStats(m.items);
  const W = 640;
  const titleH = m.title ? 40 : 12;
  const statsH = m.show.stats ? 34 : 0;
  let body = '';
  let H = 360;
  const valTxt = (it) => {
    const p = st.pct[it.i];
    const parts = [];
    if (m.show.values) parts.push(formatNum(m, it.value));
    if (m.show.percent) parts.push(m.show.values ? `(${pctStr(p)})` : pctStr(p));
    return parts.join(' ');
  };

  if (m.type === 'pie' || m.type === 'donut') {
    const legend = m.show.legend && items.length > 0;
    H = Math.max(300, legend ? titleH + 26 * Math.min(items.length, 12) + 40 : 0) + statsH;
    const plotH = H - titleH - statsH;
    const R = Math.min(130, plotH / 2 - 14);
    const cx = legend ? 24 + R : W / 2;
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
          body += `<text x="${cx + rr * Math.cos(mid)}" y="${cy + rr * Math.sin(mid)}" text-anchor="middle" dominant-baseline="central" font-size="13" font-weight="800" fill="#fff" ${FONT}>${pctStr(p)}</text>`;
        }
      });
      if (m.type === 'donut') {
        body += `<text x="${cx}" y="${cy - 8}" text-anchor="middle" font-size="12" fill="currentColor" opacity="0.65" ${FONT}>Total</text>`;
        body += `<text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="18" font-weight="800" fill="currentColor" ${FONT}>${esc(formatNum(m, st.total))}</text>`;
      }
    }
    if (legend) {
      const lx = cx + R + 40;
      const top = cy - (Math.min(items.length, 12) * 26) / 2 + 13;
      items.slice(0, 12).forEach((it, k) => {
        const y = top + k * 26;
        body += `<rect x="${lx}" y="${y - 7}" width="14" height="14" rx="4" fill="${it.color}"/>`;
        body += `<text x="${lx + 22}" y="${y}" dominant-baseline="central" font-size="14" fill="currentColor" ${FONT}>${esc(cut(it.label, 26))}</text>`;
        const vt = valTxt(it);
        if (vt) body += `<text x="${W - 16}" y="${y}" text-anchor="end" dominant-baseline="central" font-size="13" font-weight="700" fill="currentColor" opacity="0.75" ${FONT}>${esc(vt)}</text>`;
      });
      if (items.length > 12) body += `<text x="${lx}" y="${top + 12 * 26}" font-size="12" fill="currentColor" opacity="0.6" ${FONT}>+${items.length - 12} itens</text>`;
    }
  } else if (m.type === 'column') {
    H = 360 + statsH;
    const x0 = 60;
    const x1 = W - 16;
    const yTop = titleH + 18;
    const yBot = H - statsH - 44;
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
      if (vt) body += `<text x="${cx}" y="${it.value >= 0 ? top - 7 : top + h + 15}" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor" ${FONT}>${esc(cut(vt, 18))}</text>`;
      body += `<text x="${cx}" y="${yBot + 18}" text-anchor="middle" font-size="12" fill="currentColor" opacity="0.8" ${FONT}>${esc(cut(it.label, Math.max(4, Math.floor(band / 7.5))))}</text>`;
    });
  } else {
    // barras deitadas
    const rowH = 34;
    // + uma faixa embaixo das barras para o total (no canto direito)
    const totalH = items.length ? 30 : 0;
    H = titleH + 16 + rowH * Math.max(1, items.length) + 16 + totalH + statsH;
    const labelW = 150;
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
      body += `<text x="${labelW}" y="${y + bh / 2}" text-anchor="end" dominant-baseline="central" font-size="13" fill="currentColor" opacity="0.85" ${FONT}>${esc(cut(it.label, 22))}</text>`;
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
  if (m.title) head += `<text x="16" y="26" font-size="18" font-weight="800" fill="currentColor" ${FONT}>${esc(cut(m.title, 60))}</text>`;
  if (m.show.stats && st.n) {
    const y = H - 14;
    const line = `Total ${formatNum(m, st.total)}  ·  Média ${formatSmart(m, st.mean)}  ·  Mediana ${formatSmart(m, st.median)}  ·  Maior: ${cut(st.max.label, 14)} (${pctStr(st.pct[st.max.i])})`;
    head += `<line x1="16" x2="${W - 16}" y1="${y - 18}" y2="${y - 18}" stroke="currentColor" stroke-opacity="0.12"/>`;
    head += `<text x="16" y="${y}" font-size="12" fill="currentColor" opacity="0.7" ${FONT}>${esc(line)}</text>`;
  }
  return { inner: head + body, w: W, h: Math.round(H) };
}

/** O <svg> completo (para as notas). */
export function chartSvg(model) {
  const { inner, w, h } = renderChart(model);
  return `<svg class="orbe-chart-svg" viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc((model && model.title) || 'Gráfico')}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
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
export const chartFigureHtml = (m) => `<figure class="nr-chart" contenteditable="false" data-chart="${encodeChart(m)}">${chartSvg(m)}</figure>`;
