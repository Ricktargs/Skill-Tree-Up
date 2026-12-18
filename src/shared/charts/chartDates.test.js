import { describe, it, expect } from 'vitest';
import { decodeChart, encodeChart, normalizeChart, renderChart, stretch } from './chartCore.js';
import { addItem, clearDate, copyDate, dateLabel, hiddenItems, inherited, keyFor, monthOfWeek, patchItem, putRows, removeItem, restoreItem, shareItem, sourceOf, toDetails, trimDetails, viewChart, weeksOfMonth } from './chartDates.js';

const A = 'data:image/png;base64,AAAA';
const B = 'data:image/png;base64,BBBB';
const start = (x = {}) => normalizeChart({ type: 'image', items: [{ label: 'X', value: 5, img: A, detail: 'geral' }, { label: 'Y', value: 7 }], ...x });
const at = (m, date) => ({ ...m, date });
const vals = (m, date = m.date) => viewChart(at(m, date)).items.map((i) => [i.label, i.value]);

describe('datas', () => {
  it('semana, mês e ano', () => {
    expect([keyFor('week', new Date(2026, 11, 18)), keyFor('month', new Date(2026, 11, 18)), keyFor('year', new Date(2026, 11, 18))]).toEqual(['2026-W51', '2026-12', '2026']);
    expect(keyFor('week', new Date(2027, 0, 1))).toBe('2026-W53');
    expect(dateLabel('2026-W51')).toBe('14 a 20 dez de 2026');
    expect(dateLabel('2026-12')).toBe('Dezembro de 2026');
    expect(weeksOfMonth('2026-12')).toEqual(['2026-W49', '2026-W50', '2026-W51', '2026-W52', '2026-W53']);
  });
  it('toda semana do ano está em exatamente um mês', () => {
    for (const y of [2024, 2025, 2026, 2027]) {
      const all = [...Array(12)].flatMap((_, i) => weeksOfMonth(`${y}-${String(i + 1).padStart(2, '0')}`));
      expect(new Set(all).size).toBe(all.length);
      expect(all.length).toBeGreaterThanOrEqual(52);
      all.forEach((w) => expect(monthOfWeek(w).startsWith(`${y}-`)).toBe(true));
    }
  });
});

describe('gráfico com dados por data', () => {
  it('cada data tem os seus valores; a foto continua', () => {
    const m = patchItem(at(start(), '2026-W51'), 'i0', { value: 10 });
    expect(vals(m, '')).toEqual([['X', 5], ['Y', 7]]);
    expect(vals(m)).toEqual([['X', 10], ['Y', 0]]);
    expect(viewChart(m).items[0]).toMatchObject({ img: A, detail: [{ t: '', d: 'geral' }] });
  });
  it('mês soma as semanas e ano soma os meses; % faz a média', () => {
    let m = patchItem(at(start(), '2026-W50'), 'i0', { value: 10 });
    m = patchItem(at(m, '2026-W51'), 'i0', { value: 20 });
    m = patchItem(at(m, '2026-11'), 'i0', { value: 5 });
    expect(vals(m, '2026-12')[0][1]).toBe(30);
    expect(vals(m, '2026')[0][1]).toBe(35);
    expect(vals({ ...m, suffix: '%' }, '2026-12')[0][1]).toBe(15);
    expect([sourceOf(m, '2026-12'), sourceOf(m, '2026-W51'), sourceOf(m, '2025')]).toEqual(['sum', 'own', '']);
    const own = patchItem(at(m, '2026-12'), 'i1', { value: 3 });
    expect(vals(own)).toEqual([['X', 30], ['Y', 3]]);
    expect(vals(clearDate(own, '2026-12'))[0][1]).toBe(30);
  });
  it('trocar a foto numa data muda só nela; ajustar a de sempre vale em todas', () => {
    let m = patchItem(at(start(), '2026-12'), 'i0', { img: B, ratio: 0, zoom: 1, px: 0.5, py: 0.5 });
    expect(viewChart(m).items[0].img).toBe(B);
    expect(viewChart(at(m, '')).items[0].img).toBe(A);
    m = patchItem(m, 'i0', { zoom: 2 });
    expect([viewChart(m).items[0].zoom, viewChart(at(m, '')).items[0].zoom]).toEqual([2, 1]);
    m = patchItem(m, 'i0', { img: '' });
    expect(viewChart(m).items[0].img).toBe(A);
    expect(viewChart(at(patchItem(m, 'i0', { zoom: 3 }), '')).items[0].zoom).toBe(3);
    // item que ainda não tinha foto: a primeira vale em todas
    expect(viewChart(at(patchItem(m, 'i1', { img: B }), '')).items[1].img).toBe(B);
  });
  it('itens a mais ou a menos em cada data', () => {
    let m = addItem(at(start(), '2026-W51'), { id: 'n', label: 'Novo', value: 9, detail: '', color: '#ff0000' });
    expect(vals(m)).toEqual([['X', 0], ['Y', 0], ['Novo', 9]]);
    expect(vals(m, '')).toHaveLength(2);
    expect(vals(m, '2026-W50')).toHaveLength(2);
    expect(vals(m, '2026-12')).toHaveLength(3); // a soma do mês mostra o item da semana
    expect(vals(shareItem(m, 'n'), '2026-W50')).toHaveLength(3);
    m = removeItem(m, 'i1');
    expect(vals(m).map((x) => x[0])).toEqual(['X', 'Novo']);
    expect(hiddenItems(m).map((x) => x.label)).toEqual(['Y']);
    expect(vals(m, '')).toHaveLength(2);
    expect(vals(restoreItem(m, 'i1'))).toHaveLength(3);
    m = removeItem(m, 'n');
    expect(m.items).toHaveLength(2);
    expect(removeItem(at(m, ''), 'i0').items).toHaveLength(1);
  });
  it('copiar de outra data e colar linhas', () => {
    let m = addItem(at(patchItem(at(start(), '2026-11'), 'i0', { value: 4 }), '2026-11'), { id: 'n', label: 'Novo', value: 9, detail: '' });
    m = copyDate(at(m, '2026-12'), '2026-11');
    expect(vals(m)).toEqual([['X', 4], ['Y', 0], ['Novo', 9]]);
    m = putRows(m, [{ label: 'y', value: 2, detail: '' }, { label: 'Z', value: 8, detail: '' }], (r) => ({ id: 'z', label: r.label }));
    expect(vals(m)).toEqual([['Y', 2], ['Z', 8]]);
    expect(vals(m, '')).toEqual([['X', 5], ['Y', 7]]);
  });
  it('vários detalhes com título, e cada data com os seus', () => {
    const list = [{ t: 'Cor', d: 'azul' }, { t: 'Loja', d: 'a da esquina, perto da praça central da cidade' }, { t: '', d: '' }];
    let m = patchItem(at(start(), ''), 'i0', { detail: list });
    m = patchItem(at(m, '2026-12'), 'i0', { detail: [{ t: 'Cor', d: 'verde' }] });
    const back = decodeChart(encodeChart(trimDetails(m)));
    expect(viewChart(at(back, '')).items[0].detail).toEqual(list.slice(0, 2));
    expect(viewChart(back).items[0].detail).toEqual([{ t: 'Cor', d: 'verde' }]);
    const { inner } = renderChart(at(back, ''));
    expect(inner).toContain('<tspan font-weight="800">Cor:</tspan><tspan opacity="0.78"> azul</tspan>');
    expect(inner).toContain('>Loja:</tspan>');
  });
  it('texto antigo: linhas "Título: texto" viram detalhes com título', () => {
    expect(toDetails('Cor: azul\nTamanho: M')).toEqual([{ t: 'Cor', d: 'azul' }, { t: 'Tamanho', d: 'M' }]);
    expect(toDetails('um texto\nem duas linhas')).toEqual([{ t: '', d: 'um texto\nem duas linhas' }]);
    expect(toDetails('')).toEqual([]);
    expect(toDetails('às 10:30 e https://x.com')).toEqual([{ t: '', d: 'às 10:30 e https://x.com' }]);
  });
  it('item novo: copia só o que é igual em todos (nome, títulos e foto)', () => {
    const pic = (img) => ({ img, ratio: 1.5, zoom: 2, px: 0.1, py: 0.9 });
    const d = (...t) => t.map((x) => ({ t: x, d: 'texto' }));
    expect(inherited([{ ...pic(A), label: 'Camisa', detail: d('Loja', 'Cor') }, { ...pic(A), label: 'Camisa', detail: d('Cor', 'Loja') }])).toEqual({ label: 'Camisa', detail: [{ t: 'Cor', d: '' }, { t: 'Loja', d: '' }], ...pic(A) });
    // diferentes: vem a mesma quantidade de detalhes, com o título em branco
    expect(inherited([{ ...pic(A), label: 'A', detail: d('Cor', 'Tamanho') }, { ...pic(B), label: 'B', detail: d('Cor', 'Peso') }])).toEqual({ detail: [{ t: 'Cor', d: '' }, { t: '', d: '' }] });
    expect(inherited([{ ...pic(A), label: 'A', detail: [] }, { ...pic(''), label: 'B', detail: d('Cor') }])).toEqual({ detail: [{ t: '', d: '' }] });
    expect(inherited([{ label: 'Item A', detail: d('Cor') }])).toEqual({ detail: [{ t: 'Cor', d: '' }] });
    expect(inherited([])).toEqual({ detail: [] });
  });
  it('ordem pela data do item: mais novo primeiro, sem data no fim', () => {
    const items = [{ label: 'Velho', value: 1, when: '2025-01-02' }, { label: 'Sem', value: 2, when: 'x' }, { label: 'Novo', value: 3, when: '2026-12-18' }];
    const order = (sort) => ['Velho', 'Sem', 'Novo'].sort((a, b) => { const t = renderChart({ type: 'image', title: '', sort, items }).inner; return t.indexOf(`>${a}<`) - t.indexOf(`>${b}<`); });
    expect(order('newest')).toEqual(['Novo', 'Velho', 'Sem']);
    expect(order('oldest')).toEqual(['Velho', 'Novo', 'Sem']);
    expect(renderChart({ type: 'image', items }).inner).toContain('18/12/2026');
  });
  it('zoom da nota: desenha em todos os tipos e tamanhos sem sair da largura', () => {
    const items = ['Aluguel da casa', 'Mercado', 'Luz', 'Internet', 'Outros'].map((label, i) => ({ label, value: 1234 * (i + 1), detail: 'um detalhe comprido para quebrar a linha', img: i % 2 ? '' : A, ratio: 1.4 }));
    for (const type of ['image', 'bar', 'column', 'pie', 'donut']) {
      for (const orient of ['v', 'h']) {
        for (const zoom of [0.3, 0.6, 1, 1.6, 2.5]) {
          const { inner, w, h } = renderChart({ type, orient, title: 'Gastos do mês de dezembro', prefix: 'R$ ', items, show: { stats: true } }, { zoom });
          expect(w).toBe(Math.round(640 / zoom));
          expect(h).toBeGreaterThan(50);
          expect(inner).not.toMatch(/NaN|undefined|Infinity/);
          for (const r of inner.matchAll(/<rect x="([-\d.]+)"[^>]*? width="([-\d.]+)"/g)) {
            expect(Number(r[2])).toBeGreaterThanOrEqual(0);
            expect(Number(r[1]) + Number(r[2])).toBeLessThanOrEqual(w + 1);
          }
        }
      }
    }
  });
  it('canto do gráfico: diagonal aumenta tudo por igual, horizontal só junta os itens', () => {
    expect(stretch({ w: 400, h: 200, z: 1 }, -150, 4)).toEqual({ w: 250, z: 1 });
    const both = stretch({ w: 400, h: 200, z: 1 }, 400, 210);
    expect([both.w, both.z]).toEqual([800, 2]);
  });
  it('Mínimo e Máximo mostram o dia/mês do item que tem data', () => {
    const items = [{ label: 'A', value: 1 }, { label: 'B', value: 9, when: '2026-12-18' }];
    const { inner } = renderChart({ type: 'bar', items, show: { stats: true }, stats: {} });
    expect(inner).toContain('>Máximo · 18/12</text>');
    expect(inner).toContain('>Mínimo</text>');
  });
  it('estreitar junta os itens e mantém a fileira', () => {
    const items = [...Array(8)].map((_, i) => ({ label: `Item ${i}`, value: i + 1 }));
    const rows = (inner) => new Set([...inner.matchAll(/<rect x="[^"]*" y="([^"]*)"[^>]* rx="12"/g)].map((m) => m[1])).size;
    const whole = renderChart({ type: 'image', items }, { zoom: 0.5, full: 0.5 });
    const half = renderChart({ type: 'image', items }, { zoom: 1, full: 0.5 });
    expect([rows(whole.inner), rows(half.inner)]).toEqual([1, 1]);
    expect(half.h).toBeLessThan(whole.h);
    const column = (zoom) => renderChart({ type: 'column', items }, { zoom, full: 1 });
    expect(column(2).h).toBeLessThan(column(1).h);
  });
  it('salva, abre de novo e desenha a data escolhida', () => {
    const m = addItem(at(patchItem(at(start({ title: 'Vendas' }), '2026-W51'), 'i0', { value: 10 }), '2026-W51'), { id: 'n', label: 'Novo', value: 9, detail: '' });
    const back = decodeChart(encodeChart(m));
    expect(vals(back)).toEqual(vals(m));
    expect(renderChart(back).inner).toContain('14 a 20 dez de 2026');
    expect(renderChart(back).inner).toContain('Novo');
    expect(renderChart(at(back, '')).inner).not.toContain('Novo');
    expect(renderChart(at(back, '')).inner).not.toContain('dez de 2026');
  });
});
