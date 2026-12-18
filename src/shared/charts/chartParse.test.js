import { describe, it, expect } from 'vitest';
import { chartFromParts, chartFromText, parseRows, readNumber } from './chartParse.js';
import { decodeChart, encodeChart, placePicture, renderChart, setOrient } from './chartCore.js';

const simple = (t) => parseRows(t).rows.map((r) => [r.label, r.value]);

describe('texto selecionado vira gráfico', () => {
  it('lê números do jeito brasileiro e americano', () => {
    expect(['1.200,50', '1,200.50', '3.5', '3,5', '1.200', '-7', '0.125'].map(readNumber)).toEqual([1200.5, 1200.5, 3.5, 3.5, 1200, -7, 0.125]);
  });
  it('nome e valor em vários formatos', () => {
    expect(simple('Vendas: 120\n- Café 35%\n• Dia 1: 30\n1. Pão - 8\n50 bolos\nMeta 2026 = 90')).toEqual([['Vendas', 120], ['Café', 35], ['Dia 1', 30], ['Pão', 8], ['bolos', 50], ['Meta 2026', 90]]);
  });
  it('lista numa linha só', () => {
    expect(simple('Ana 10, Bia 20, Caio 30')).toEqual([['Ana', 10], ['Bia', 20], ['Caio', 30]]);
  });
  it('tabela com cabeçalho e detalhe', () => {
    const { rows } = parseRows('Produto\tPreço\tOnde\nCafé\tR$ 18,90\tmercado\nArroz\tR$ 25,00\tfeira');
    expect(rows.map((r) => [r.label, r.value, r.detail])).toEqual([['Café', 18.9, 'mercado'], ['Arroz', 25, 'feira']]);
  });
  it('título, unidade e detalhe', () => {
    const m = chartFromText('Gastos do mês\nAluguel: R$ 1.200,50 - vence dia 5\nLuz: R$ 180,00');
    expect([m.title, m.prefix, m.decimals]).toEqual(['Gastos do mês', 'R$ ', 2]);
    expect(m.items[0]).toMatchObject({ label: 'Aluguel', value: 1200.5, detail: 'vence dia 5' });
  });
  it('porcentagens que fecham 100 viram rosca; horas com minutos', () => {
    expect(chartFromText('A 60%\nB 40%').type).toBe('donut');
    expect(simple('Estudo 1h30\nSono: 8h')).toEqual([['Estudo', 1.5], ['Sono', 8]]);
  });
  it('sem números: um item por linha; vazio: nada', () => {
    expect(simple('Maçã\nPera\nMaçã')).toEqual([['Maçã', 2], ['Pera', 1]]);
    expect(chartFromText('  \n ')).toBe(null);
  });
});

describe('imagens e direção', () => {
  const img = 'data:image/webp;base64,AAAA';
  const model = { type: 'image', items: [{ label: 'A <b>', value: 3, img, detail: 'linha 1\nlinha "2"' }, { label: 'B', value: 1, img: 'javascript:x' }] };
  it('guarda imagem e detalhe, e recusa endereço que não é imagem', () => {
    const m = decodeChart(encodeChart(model));
    expect(m.items.map((i) => i.img)).toEqual([img, '']);
    expect(m.items[0].detail).toEqual([{ t: '', d: 'linha 1\nlinha "2"' }]);
  });
  it('posição e zoom da imagem mudam só a imagem, não o quadro', () => {
    const base = { ratio: 2, zoom: 1, px: 0.5, py: 0.5 };
    expect(placePicture(base, 100, 100, 'cover')).toEqual({ iw: 200, ih: 100, ix: -50, iy: 0 });
    expect(placePicture({ ...base, px: 0 }, 100, 100, 'cover').ix).toBeCloseTo(0);
    expect(placePicture(base, 100, 100, 'contain')).toEqual({ iw: 100, ih: 50, ix: 0, iy: 25 });
    const draw = (x) => renderChart({ type: 'image', items: [{ label: 'A', value: 1, img, ratio: 2, ...x }] });
    const a = draw({});
    const b2 = draw({ zoom: 99, px: -3 });
    expect([b2.w, b2.h]).toEqual([a.w, a.h]);
    expect(b2.inner).not.toBe(a.inner);
    expect(decodeChart(encodeChart({ items: [{ label: 'A', value: 1, img, zoom: 99, px: -3, py: null }] })).items[0]).toMatchObject({ zoom: 4, px: 0, py: 0.5 });
  });
  it('cada informação liga e desliga sozinha', () => {
    const items = [{ label: 'A', value: 10 }, { label: 'B', value: 30 }];
    const draw = (x) => renderChart({ type: 'bar', items, ...x });
    expect(draw({ show: { stats: true }, stats: { median: false } }).inner).not.toContain('Mediana');
    expect(draw({ show: { stats: true }, stats: { median: false } }).inner).toContain('Desvio padrão');
    expect(draw({ show: { stats: false }, stats: {} }).inner).not.toContain('Média');
    // gráfico salvo antes de dar para escolher: as mesmas quatro
    expect(Object.entries(decodeChart(encodeURIComponent(JSON.stringify({ items, show: { stats: true } }))).stats).filter(([, on]) => on).map(([k]) => k)).toEqual(['total', 'mean', 'median', 'max']);
    const none = Object.fromEntries(['total', 'mean', 'median', 'min', 'max', 'range', 'stdev', 'count'].map((k) => [k, false]));
    expect(draw({ show: { stats: true }, stats: none }).h).toBe(draw({ show: { stats: false } }).h);
  });
  it('vertical e horizontal em todos os tipos', () => {
    expect(setOrient({ type: 'bar' }, 'v').type).toBe('column');
    expect(setOrient({ type: 'column' }, 'h').type).toBe('bar');
    for (const type of ['pie', 'donut', 'image']) {
      const h = renderChart(setOrient({ ...model, type }, 'h'));
      const v = renderChart(setOrient({ ...model, type }, 'v'));
      expect(h.inner).not.toBe(v.inner);
      expect(h.inner + v.inner).not.toMatch(/NaN|undefined|<b>/);
      expect(v.inner).toContain(img);
    }
  });
});

describe('texto com imagens: a linha em branco separa os itens', () => {
  const I = (n) => ({ img: `data:image/png;base64,${n}` });
  const T = (text) => ({ text });
  const B = { blank: true };
  const pick = (parts) => chartFromParts(parts).items.map((i) => [i.label, i.value, i.img.slice(-1), i.detail]);
  it('texto e imagem colados são do mesmo item', () => {
    const parts = [T('Minhas compras'), B, T('Café: R$ 18'), I('A'), T('bem forte'), B, B, I('B'), T('Arroz'), T('R$ 25'), T('da feira')];
    expect(pick(parts)).toEqual([['Café', 18, 'A', 'bem forte'], ['Arroz', 25, 'B', 'da feira']]);
    expect(chartFromParts(parts)).toMatchObject({ type: 'image', title: 'Minhas compras', prefix: 'R$ ' });
  });
  it('título vale mesmo com item sem imagem', () => {
    expect(chartFromParts([T('Lista'), B, T('A 1'), I('A'), B, T('B 2')])).toMatchObject({ title: 'Lista', items: [{ label: 'A' }, { label: 'B' }] });
  });
  it('item sem imagem continua sendo um item', () => {
    expect(pick([T('A 1'), I('A'), B, T('B 2'), B, T('C 3'), I('C')])).toEqual([['A', 1, 'A', ''], ['B', 2, '', ''], ['C', 3, 'C', '']]);
  });
  it('fotos vizinhas sem texto: uma por item, sem valor inventado na tela', () => {
    expect(pick([I('A'), I('B')]).map((x) => x[2])).toEqual(['A', 'B']);
    expect(chartFromParts([I('A'), I('B')]).show.values).toBe(false);
  });
  it('foto e texto sempre separados por linha: formam pares', () => {
    expect(pick([I('A'), B, T('Um 1'), B, I('B'), B, T('Dois 2')])).toEqual([['Um', 1, 'A', ''], ['Dois', 2, 'B', '']]);
  });
  it('só texto: blocos viram itens; lista com linhas em branco continua por linha', () => {
    expect(pick([T('Café'), T('R$ 18'), T('forte'), B, T('Arroz'), T('R$ 25')])).toEqual([['Café', 18, '', 'forte'], ['Arroz', 25, '', '']]);
    expect(pick([T('A: 10'), T('B: 20'), B, T('C: 30')]).map((x) => x[1])).toEqual([10, 20, 30]);
  });
});
