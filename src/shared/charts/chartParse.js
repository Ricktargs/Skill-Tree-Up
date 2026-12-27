// =========================================================
// TEXTO → GRÁFICO: lê o que a pessoa selecionou na nota (ou colou do
// Excel) e descobre nome, valor, unidade e detalhe de cada item.
//   "Aluguel: R$ 1.200,50 - vence dia 5" · "120 vendas" · "Café 35%"
//   tabelas (colunas separadas por tab) · "A 10, B 20, C 30"
// =========================================================
import { colorFor, newChart } from './chartCore.js';
import { tx } from '../../i18n/index.jsx';

const NUM = /(?:(R\$|US\$|€|£|\$)\s*)?([-−]?(?:\d{1,3}(?:[.,]\d{3})+|\d+)(?:[.,]\d+)?)(?:\s?(mil|milhão|milhões|bilhão|bilhões)(?![\p{L}]))?(?:\s?(%|kg|km|cm|reais|horas|hora|hrs|hs|h|minutos|min|pts|pontos|g|m|l)(?![\p{L}\d]))?/giu;
const SCALE = { mil: 1e3, milhão: 1e6, milhões: 1e6, bilhão: 1e9, bilhões: 1e9 };
const UNIT = { hora: 'h', horas: 'h', hrs: 'h', hs: 'h', minutos: 'min', pontos: 'pts' };

/** "1.200,50" · "1,200.50" · "3.5" · "3,5" → número */
export function readNumber(raw) {
  let s = String(raw || '').replace('−', '-').trim();
  const dot = s.lastIndexOf('.');
  const comma = s.lastIndexOf(',');
  if (dot >= 0 && comma >= 0) s = comma > dot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (comma >= 0) s = (s.match(/,/g) || []).length > 1 ? s.replace(/,/g, '') : s.replace(',', '.');
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); // 1.200 = mil e duzentos
  return Number(s) || 0;
}

const tidy = (t) => String(t || '').replace(/^[\s:;,=|–—\-()[\]→>]+|[\s:;,=|–—\-([→>]+$/g, '').trim();
const noBullet = (l) => l.replace(/^\s*(?:[•·▪◦*☐☑✓✔–—]|-(?=\s)|\[[ x]?\])\s*/i, '').trim();

function numbersIn(text) {
  const out = [];
  for (const m of text.matchAll(NUM)) {
    // número grudado em letra ("H2O", "B12") faz parte do nome
    if (m.index > 0 && /[\p{L}_]/u.test(text[m.index - 1]) && !m[1]) continue;
    const end = m.index + m[0].length;
    if (/[\p{L}]/u.test(text[end] || '') && !m[3] && !m[4]) continue;
    const cur = (m[1] || '').toUpperCase();
    const u = (m[4] || '').toLowerCase();
    out.push({
      at: m.index,
      end,
      value: readNumber(m[2]) * (SCALE[(m[3] || '').toLowerCase()] || 1),
      prefix: cur ? `${cur} ` : u === 'reais' ? 'R$ ' : '',
      suffix: !u || u === 'reais' ? '' : u === '%' ? '%' : ` ${UNIT[u] || u}`
    });
  }
  return out;
}

/** uma linha → { label, value, detail, prefix, suffix } (ou null, se não tiver número) */
function readLine(line) {
  const text = noBullet(line);
  // 1h30 / 2h05: vira horas
  const hm = /^(.*?)(\d+)\s?h\s?(\d{2})(?:min)?\b(.*)$/i.exec(text);
  if (hm && tidy(hm[1])) return { label: tidy(hm[1]), value: Number(hm[2]) + Number(hm[3]) / 60, detail: tidy(hm[4]), prefix: '', suffix: ' h' };
  const nums = numbersIn(text);
  if (!nums.length) return null;
  // depois de "Nome:" ou "Nome =" vem o valor; senão, o último número que tem um nome antes
  const sep = /[:=]\s/.exec(text) || /[:=](?=\s*[-−\d$RU€£])/.exec(text);
  let n = sep && tidy(text.slice(0, sep.index)) ? nums.find((x) => x.at > sep.index) : null;
  if (!n) {
    const named = nums.filter((x) => /\p{L}/u.test(text.slice(0, x.at)));
    // com unidade (R$, %, h…) vale mais que um número solto
    n = named.find((x) => x.prefix || x.suffix) || named[0] || nums[0];
  }
  let label = tidy(text.slice(0, n.at)).replace(/^\d+\s?[.)]\s+/, '');
  let detail = tidy(text.slice(n.end));
  if (!/[\p{L}\d]/u.test(label)) {
    // "120 vendas": o nome vem depois
    label = detail;
    detail = '';
  }
  return { label, value: n.value, detail, prefix: n.prefix, suffix: n.suffix };
}

/** linha de tabela: 1ª célula = nome, 1ª célula com número = valor, o resto = detalhe */
function readCells(cells) {
  const isNum = (c) => {
    const n = numbersIn(c)[0];
    return n && !tidy(c.slice(0, n.at)) && !tidy(c.slice(n.end)) ? n : null;
  };
  const k = cells.findIndex((c, i) => (i > 0 || cells.length === 1) && isNum(c));
  if (k < 0) return null;
  const n = isNum(cells[k]);
  return { label: cells[0], value: n.value, detail: cells.filter((c, i) => i && i !== k && c).join(' · '), prefix: n.prefix, suffix: n.suffix };
}

/** Texto → { title, rows } */
export function parseRows(text) {
  let lines = String(text || '')
    .replace(/[\u200b\ufeff]/g, '')
    .replace(/\u00a0/g, ' ')
    .split(/\r?\n/)
    .filter((l) => l.trim());
  // tudo numa linha só: "A 10, B 20; C 30"
  if (lines.length === 1 && !lines[0].includes('\t')) {
    const parts = lines[0].split(/;\s*|,\s+|\s+\|\s+/).filter((p) => p.trim());
    if (parts.length > 1 && parts.filter((p) => numbersIn(p).length).length > 1) lines = parts;
  }
  const read = lines.map((l) => {
    const cells = l.split(l.includes('\t') ? /\t/ : /;|\s{3,}/).map((c) => c.trim());
    return (cells.length > 1 && readCells(cells)) || readLine(l.replace(/\t/g, ' '));
  });
  const rows = [];
  let title = '';
  read.forEach((r, i) => {
    if (r) rows.push({ ...r, label: r.label || tx('Item {v1}', { v1: rows.length + 1 }) });
    else if (!rows.length) {
      // linha sem número antes dos dados: é o título (cabeçalho de tabela não conta)
      if (!lines[i].includes('\t')) title = tidy(noBullet(lines[i]));
    } else {
      // linha sem número depois de um item: é o detalhe dele
      const last = rows[rows.length - 1];
      last.detail = [last.detail, noBullet(lines[i].replace(/\t/g, ' '))].filter(Boolean).join('\n');
    }
  });
  if (rows.length) return { title, rows };
  // nenhum número: cada linha é um item para a pessoa preencher (repetidas são somadas)
  const count = new Map();
  lines.forEach((l) => {
    const name = tidy(noBullet(l.replace(/\t/g, ' ')));
    if (name) count.set(name, (count.get(name) || 0) + 1);
  });
  return { title: '', rows: [...count].map(([label, value]) => ({ label, value, detail: '', prefix: '', suffix: '' })) };
}

/** um bloco (linhas + imagem, sem linha em branco no meio) → um item */
function readBlock({ lines, img }, i) {
  const texts = lines.map((l) => noBullet(l.replace(/\t/g, ' · '))).filter(Boolean);
  if (!texts.length) return { label: tx('Item {v1}', { v1: i + 1 }), value: 1, detail: '', prefix: '', suffix: '', img, empty: true };
  const first = readLine(texts[0]);
  if (first) return { ...first, label: first.label || tx('Item {v1}', { v1: i + 1 }), detail: [first.detail, ...texts.slice(1)].filter(Boolean).join('\n'), img };
  // nome na 1ª linha; o valor é o primeiro número das outras
  const rest = texts.slice(1);
  const k = rest.findIndex((t) => numbersIn(t).length);
  const val = k < 0 ? null : readLine(rest[k]);
  const alone = k >= 0 && !/\p{L}{3,}/u.test(rest[k].replace(NUM, '')); // "R$ 18": não repete no detalhe
  return {
    label: tidy(texts[0]),
    value: val ? val.value : 1,
    detail: rest.filter((_, j) => !(alone && j === k)).join('\n'),
    prefix: val ? val.prefix : '',
    suffix: val ? val.suffix : '',
    img,
    empty: !val
  };
}

/**
 * Seleção → { title, rows }. parts: [{ text } | { img } | { blank: true }]
 * Sem linha em branco entre eles, texto e imagem são do MESMO item; a linha em branco separa.
 */
export function readParts(parts) {
  const text = parts.map((p) => (p.blank ? '' : p.text || '')).join('\n');
  let groups = [[]];
  parts.forEach((p) => (p.blank ? groups.push([]) : groups[groups.length - 1].push(p)));
  groups = groups.filter((g) => g.length);
  const photos = parts.some((p) => p.img);
  if (!photos) {
    // só texto: um item por linha, a não ser que os blocos tenham nome numa linha e valor/detalhe nas outras
    const blocks = groups.length > 1 && groups.filter((g) => g.length > 1).length >= groups.length / 2 && groups.every((g) => g.slice(1).filter((p) => numbersIn(p.text).length).length <= 1 && g.filter((p) => numbersIn(p.text).length).length <= 1);
    if (!blocks) return parseRows(text);
  }
  let title = '';
  if (groups.length > 1 && groups[0].length === 1 && groups[0][0].text && !numbersIn(groups[0][0].text).length && groups.slice(1).every((g) => g.some((p) => p.img || numbersIn(p.text).length))) title = tidy(groups.shift()[0].text);
  // várias imagens no mesmo bloco (ex.: fotos lado a lado): uma por item
  const blocks = [];
  groups.forEach((g) => {
    const imgFirst = Boolean(g[0].img);
    let cur = null;
    const many = g.filter((p) => p.img).length > 1;
    g.forEach((p) => {
      if (!cur || (many && (imgFirst ? p.img : cur.img && (p.img || g.slice(g.indexOf(p)).some((q) => q.img))))) blocks.push((cur = { lines: [], img: '' }));
      if (p.img) cur.img = cur.img || p.img;
      else cur.lines.push(p.text);
    });
  });
  // todas as fotos soltas e todos os textos soltos, em pares: cada foto é do texto vizinho
  const onlyImg = blocks.filter((b) => b.img && !b.lines.length);
  const onlyText = blocks.filter((b) => !b.img);
  let list = blocks;
  if (onlyImg.length && onlyImg.length === onlyText.length && onlyImg.length * 2 === blocks.length && blocks.every((b, i) => Boolean(b.img) === (i % 2 === (blocks[0].img ? 0 : 1)))) {
    list = onlyImg.map((b, i) => ({ img: b.img, lines: onlyText[i].lines }));
  }
  return { title, rows: list.map(readBlock), photos };
}

/** Texto selecionado → modelo de gráfico pronto para editar (ou null) */
export const chartFromText = (text) => buildChart(parseRows(text));
export const chartFromParts = (parts) => buildChart(readParts(parts));
function buildChart({ title, rows, photos }) {
  if (!rows.length) return null;
  const common = (k) => {
    const first = (rows.find((r) => r[k]) || {})[k] || '';
    return first && rows.filter((r) => r[k] === first).length >= rows.length / 2 ? first : '';
  };
  const prefix = common('prefix');
  const suffix = common('suffix');
  const total = rows.reduce((a, r) => a + r.value, 0);
  const long = rows.some((r) => r.label.length > 16);
  const decimals = Math.min(2, Math.max(...rows.map((r) => (String(+r.value.toFixed(2)).split('.')[1] || '').length)));
  const noValues = rows.every((r) => r.empty); // só nomes e fotos: nada de número inventado na tela
  const base = newChart(photos ? 'image' : suffix === '%' && Math.abs(total - 100) < 1.5 && rows.length > 1 && rows.length <= 8 ? 'donut' : rows.length > 8 || long ? 'bar' : 'column');
  return {
    ...base,
    title: title.slice(0, 80),
    prefix,
    suffix,
    decimals: prefix && decimals ? 2 : decimals,
    show: { ...base.show, values: !noValues, percent: suffix !== '%' && !noValues },
    items: rows.slice(0, 60).map((r, i) => ({ label: r.label.slice(0, 80), value: r.value, detail: r.detail, img: r.img || '', color: colorFor(i) }))
  };
}
