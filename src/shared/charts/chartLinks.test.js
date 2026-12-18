import { describe, it, expect } from 'vitest';
import { chartFigureHtml, decodeChart, newChart } from './chartCore.js';
import { listCharts, newerChart, replaceInHtml, stampChart, syncInNotes } from './chartLinks.js';

const fig = (m) => `<p>antes</p>${chartFigureHtml(m)}<p>depois</p>`;
const models = (html) => [...html.matchAll(/data-chart="([^"]*)"/g)].map((x) => decodeChart(x[1]));

describe('mesmo gráfico em várias notas', () => {
  const a = stampChart({ ...newChart('bar'), title: 'Vendas' }, []);
  const notes = [
    { id: 'n1', title: 'Um', content: fig({ ...a, size: 60 }) },
    { id: 'n2', title: 'Dois', content: '<p>x</p>', pages: { p1: { id: 'p1', title: 'Pág', content: fig(a) } } },
    { id: 'n3', title: 'Três', content: fig({ ...newChart('pie'), title: 'Vendas' }) },
    { id: 'n4', title: 'Trancada', _locked: true, content: '' }
  ];
  it('lista uma vez cada gráfico, com os lugares onde está', () => {
    expect(listCharts(notes).map((c) => [c.name, c.places])).toEqual([['Vendas', ['Um', 'Dois / Pág']], ['Vendas', ['Três']]]);
  });
  it('gera nomes que não se repetem e mantém o que já tem', () => {
    expect(stampChart({ ...newChart('pie'), title: 'Vendas' }, notes.slice(0, 2)).name).toBe('Vendas 2');
    expect(stampChart({ ...newChart('pie'), title: 'Só' }, [{ id: 'x', title: 'X', content: fig({ ...newChart('pie'), title: 'Só' }) }]).name).toBe('Só');
    const again = stampChart(a, notes.slice(0, 2));
    expect([again.name, again.cid]).toEqual(['Vendas', a.cid]);
    expect(stampChart({ ...a, title: 'Compras' }, notes).name).toBe('Compras'); // o nome segue o título
  });
  it('a mudança vai para todos os lugares, e cada um mantém o seu tamanho', () => {
    const next = { ...a, title: 'Novo título', rev: a.rev + 1 };
    const out = syncInNotes(notes, next, null, (x) => x, 'agora');
    expect(models(out[0].content)[0]).toMatchObject({ title: 'Novo título', size: 60 });
    expect(out[0].content).toContain('width: 60%');
    expect(out[0].content.startsWith('<p>antes</p>') && out[0].content.endsWith('<p>depois</p>')).toBe(true);
    expect(models(out[1].pages.p1.content)[0]).toMatchObject({ title: 'Novo título', size: 100 });
    expect(out[2]).toBe(notes[2]); // outro gráfico: não mexe
    expect(out[3]).toBe(notes[3]);
  });
  it('posição e fileira também são de cada lugar', () => {
    const here = [{ id: 'n', title: 'N', content: fig({ ...a, size: 40, x: 100 }) + fig({ ...a, size: 49, row: true }) }];
    const out = syncInNotes(here, { ...a, title: 'Novo' }, null, (x) => x, 'agora')[0].content;
    expect(models(out).map((m) => [m.title, m.size, m.x, m.row])).toEqual([['Novo', 40, 100, false], ['Novo', 49, 50, true]]);
    expect(out).toContain('style="width: 40%; margin-left: 60%"');
    expect(out).toContain('data-align="row" style="width: 49%"');
  });
  it('não mexe no texto que já está sendo salvo', () => {
    const out = syncInNotes(notes, { ...a, title: 'Z' }, { noteId: 'n2', pageId: 'p1' }, (x) => x, 'agora');
    expect(out[1]).toBe(notes[1]);
    expect(models(out[0].content)[0].title).toBe('Z');
  });
  it('acha a versão mais nova e ignora gráfico sem código', () => {
    const out = syncInNotes(notes, { ...a, title: 'Z', rev: a.rev + 5 }, { noteId: 'n1', pageId: null }, (x) => x, 'agora');
    expect(newerChart(models(out[0].content)[0], out)).toMatchObject({ title: 'Z', size: 60 });
    expect(newerChart(a, notes)).toBe(null);
    expect(replaceInHtml(notes[2].content, { ...newChart('pie') })).toBe(notes[2].content);
  });
});
