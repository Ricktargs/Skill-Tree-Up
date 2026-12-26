import { describe, expect, it } from 'vitest';
import { bankOf } from './banco.js';
import { AGAIN, EASY, GOOD, HARD, forecast, isDue, levelOf, newQuota, recall, review, streakDays } from './memoria.js';
import { answer, bare, checkTyped, choicesFor, gradeOf, nextTask, phraseWords, planRound, startRound, tilesFor, withCard } from './rodada.js';
import { EMPTY, dropFolder, saveFolder, saveWord, setOff } from './pastas.js';
import { allFolders } from './banco.js';
import { keepRecords } from '../../../shared/logMerge.js';

const seed = (n) => () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
const T = 20800;

describe('Drops: banco', () => {
  ['en', 'es'].forEach((lang) =>
    it(`${lang}: ids únicos, tudo preenchido e opções suficientes`, () => {
      const b = bankOf(lang);
      const n = b.themes.reduce((s, t) => s + t.words.length + t.phrases.length, 0);
      expect(b.items.size).toBe(n);
      expect(n).toBeGreaterThan(330);
      b.items.forEach((x) => expect(Boolean(x.pt && x.text && x.core && (x.emoji || x.kind === 'p')) && !/[|]/.test(x.text)).toBe(true));
      const r = { bank: b, cards: {}, rnd: seed(3) };
      b.themes.forEach((t) => t.words.forEach((w) => {
        const c = choicesFor(r, w, 4, { emoji: true });
        expect([c.length, new Set(c.map((x) => x.emoji)).size, new Set(c.map((x) => bare(x.text))).size]).toEqual([4, 4, 4]);
      }));
    })
  );
});

describe('Drops: pastas e palavras suas', () => {
  const row = (c, id) => allFolders(c).flatMap((f) => f.rows).find((x) => x.id === id);
  it('editar guarda só o que mudou; voltar ao original não deixa resto', () => {
    const r = row(EMPTY, 'comida.maca');
    const c = saveWord(EMPTY, { ...r, emoji: '🍏 🌳', en: 'green apple/apple' });
    expect(c.edits).toEqual([{ id: 'comida.maca', emoji: '🍏 🌳', en: 'green apple/apple' }]);
    expect([bankOf('en', c).items.get('comida.maca').alts, bankOf('es', c).items.get('comida.maca').text]).toEqual([['green apple', 'apple'], 'la manzana']);
    expect(saveWord(c, { ...row(c, 'comida.maca'), ...r }).edits).toEqual([]);
  });
  it('tirar do jogo e pôr de volta', () => {
    const c = setOff(EMPTY, allFolders(EMPTY).find((f) => f.id === 'cores').rows, true);
    expect(bankOf('en', c).themes.find((t) => t.id === 'cores').words.length).toBe(0);
    expect(setOff(c, allFolders(c).find((f) => f.id === 'cores').rows, false).edits).toEqual([]);
  });
  it('pasta nova: joga com poucas palavras e, ao apagar, devolve as do jogo', () => {
    let [c, id] = saveFolder(EMPTY, { name: 'Oficina', icon: '🔧' });
    c = saveWord(c, { theme: id, kind: 'w', emoji: '', pt: 'martelo', en: 'hammer', es: 'el martillo' });
    c = saveWord(c, { ...row(c, 'comida.maca'), theme: id });
    const bank = bankOf('en', c);
    expect(bank.themes.find((t) => t.id === id).words.map((w) => w.text)).toEqual(['apple', 'hammer']);
    let r = startRound({ bank, cards: {}, theme: id, minutes: 2, today: T, rnd: seed(3) });
    for (let i = 0; i < 40; i += 1) {
      const [r1, t] = nextTask(r);
      expect(t).toBeTruthy();
      if (t.options) expect(t.options.length).toBe(4);
      if (t.kind === 'pic') expect(t.item.emoji).not.toBe('');
      r = t.kind === 'match' ? r1 : answer(r1, t, true)[0];
      if (t.item) r = withCard(r, t.item.id, r.cards[t.item.id] || review(null, GOOD, T));
    }
    c = dropFolder(c, id);
    expect([c, row(c, 'comida.maca').theme]).toEqual([EMPTY, 'comida']);
  });
});

describe('Drops: memória', () => {
  it('acertar afasta cada vez mais; errar traz de volta', () => {
    let c = review(null, HARD, T);
    expect(c.due).toBe(T + 1);
    const gaps = [];
    for (let i = 0; i < 5; i += 1) {
      const day = c.due;
      c = review(c, GOOD, day);
      gaps.push(c.due - day);
    }
    expect(gaps.every((g, i) => !i || g > gaps[i - 1])).toBe(true);
    expect(levelOf(c)).toBe('dominada');
    const bad = review(c, AGAIN, c.due);
    expect(bad.s).toBeLessThan(c.s / 3);
    expect([bad.l, isDue(bad, bad.due)]).toEqual([1, true]);
  });
  it('90% de chance de lembrar no dia de voltar', () => {
    const c = { ...review(null, GOOD, T), s: 10 };
    expect(recall(c, T + 10)).toBeCloseTo(0.9, 5);
    expect(recall(c, T)).toBe(1);
  });
  it('treinar de novo no mesmo dia não infla o intervalo', () => {
    const c = review(null, GOOD, T);
    expect(review(c, GOOD, T).s).toBeCloseTo(c.s, 3);
  });
  it('menos novidades com muita revisão ou muitos erros', () => {
    expect([newQuota({ minutes: 5, due: 0 }), newQuota({ minutes: 5, due: 16 }), newQuota({ minutes: 5, due: 31 }), newQuota({ minutes: 5, due: 0, accuracy: 0.5 })]).toEqual([6, 3, 0, 3]);
  });
  it('sequência e previsão', () => {
    const days = { [`en:${T}`]: { ok: 3 }, [`es:${T - 1}`]: { ok: 1 }, [`en:${T - 3}`]: { ok: 9 } };
    expect([streakDays(days, T), streakDays(days, T + 1), streakDays(days, T + 2)]).toEqual([2, 2, 0]);
    expect(forecast({ a: { due: T - 4 }, b: { due: T + 2 }, c: { due: T + 9 } }, T)).toEqual([1, 0, 1, 0, 0, 0, 0]);
  });
});

describe('Drops: rodada', () => {
  const bank = bankOf('en');
  // joga n desafios; right(task) decide se acerta
  const playN = (r, n, right = () => true) => {
    const log = [];
    let cards = r.cards;
    for (let i = 0; i < n; i += 1) {
      const [r1, t] = nextTask(r);
      r = r1;
      if (!t) break;
      log.push(t);
      if (t.kind === 'match') continue;
      const ok = right(t);
      const [r2, g] = answer(r, t, ok, { ms: 3000 });
      r = r2;
      if (g) {
        cards = { ...cards, [t.item.id]: review(cards[t.item.id], g, T) };
        r = withCard(r, t.item.id, cards[t.item.id]);
      }
    }
    return { r, log, cards };
  };
  it('palavra nova: conhece, depois treina cada vez mais difícil', () => {
    const { log, cards } = playN(startRound({ bank, cards: {}, minutes: 5, today: T, rnd: seed(7) }), 26);
    const kinds = log.filter((t) => t.item && t.item.id === 'basico.ola').map((t) => t.kind);
    expect([kinds[0], kinds[1], kinds[3]]).toEqual(['intro', 'pic', 'build']);
    expect(cards['basico.ola'].due).toBe(T + 1);
    expect(log.some((t) => t.kind === 'match')).toBe(true);
    log.forEach((t, i) => i && t.item && log[i - 1].item && expect(t.item.id).not.toBe(log[i - 1].item.id));
  });
  it('dura o tempo que for: nunca fica sem desafio', () => {
    const { log } = playN(startRound({ bank, cards: {}, minutes: 2, theme: 'cores', today: T, rnd: seed(5) }), 300, () => true);
    expect(log.length).toBe(300);
  });
  it('a errada volta logo e precisa de dois acertos', () => {
    const card = { s: 2, d: 5, day: T - 3, due: T - 1, n: 2, l: 0, at: 1 };
    let first = true;
    const { log, cards } = playN(startRound({ bank, cards: { 'comida.maca': card, 'comida.uva': card }, minutes: 5, today: T, rnd: seed(9) }), 14, (t) => {
      if (t.item.id !== 'comida.maca' || !first) return true;
      first = false;
      return false;
    });
    expect(log.filter((t) => t.item && t.item.id === 'comida.maca').length).toBe(3);
    expect(cards['comida.maca'].l).toBe(1);
  });
  it('o que está mais perto de esquecer vem primeiro', () => {
    const mk = (s) => ({ s, d: 5, day: T - 10, due: T - 1, n: 2, l: 0, at: 1 });
    expect(planRound({ bank, cards: { 'comida.uva': mk(9), 'comida.maca': mk(2) }, minutes: 5, today: T }).reviews).toEqual(['comida.maca', 'comida.uva']);
  });
  it('já conhecia: prova na hora e vai para longe', () => {
    let r = startRound({ bank, cards: {}, minutes: 5, today: T, rnd: seed(2) });
    let t;
    [r, t] = nextTask(r);
    [r] = answer(r, t, true, { known: true });
    const [r2, t2] = nextTask(r);
    expect([t2.item.id, t2.kind]).toEqual([t.item.id, 'type']);
    expect(answer(r2, t2, true)[1]).toBe(EASY);
  });
  it('as trocas que você já fez voltam como opção', () => {
    const r = { bank, cards: { 'comida.maca': { mix: { 'animais.lobo': 3 } } }, rnd: seed(4) };
    expect(choicesFor(r, bank.items.get('comida.maca'), 4).map((x) => x.id)).toContain('animais.lobo');
  });
  it('escrever: aceita sinônimo, sem artigo, sem acento e um deslize', () => {
    const es = bankOf('es').items;
    expect(['la manzana', 'manzana', 'MANZANA', 'mansana', 'pera'].map((x) => checkTyped(es.get('comida.maca'), x))).toEqual(['ok', 'ok', 'ok', 'near', 'no']);
    expect([checkTyped(bank.items.get('verbos.comer'), 'eat'), checkTyped(bank.items.get('basico.tchau'), 'bye'), checkTyped(bank.items.get('animais.gato'), 'cap')]).toEqual(['ok', 'ok', 'no']);
  });
  it('várias pastas juntas: só entra o que é delas', () => {
    const { log } = playN(startRound({ bank, cards: {}, minutes: 5, theme: ['cores', 'animais'], today: T, rnd: seed(8) }), 60);
    expect([...new Set(log.filter((t) => t.item).map((t) => t.item.theme))].sort()).toEqual(['animais', 'cores']);
  });
  it('sem limite de tempo não despeja palavras novas sem parar', () => {
    const { log, cards } = playN(startRound({ bank, cards: {}, minutes: 0, today: T, rnd: seed(8) }), 600);
    expect(log.length).toBe(600);
    expect(Object.keys(cards).length).toBeLessThanOrEqual(40);
  });
  it('olhar a tradução conta como lembrar com ajuda', () => {
    expect([gradeOf({ kind: 'word' }, true, { ms: 900 }), gradeOf({ kind: 'word' }, true, { ms: 900, peeked: true }), gradeOf({ kind: 'word' }, false, { peeked: true })]).toEqual([GOOD, HARD, AGAIN]);
  });
  it('peças e frases', () => {
    expect(tilesFor('apple', seed(1)).sort().join('')).toBe('aelpp');
    expect(tilesFor('traffic light', seed(1)).length).toBe(6);
    expect(phraseWords('¿Cómo te llamas?')).toEqual(['cómo', 'te', 'llamas']);
    expect(phraseWords("I don't understand")[0]).toBe('I');
  });
});

it('Drops: dois aparelhos se juntam palavra por palavra', () => {
  const c = (at) => ({ s: 1, at });
  const a = JSON.stringify({ en: { x: c(5), y: c(1) }, days: { 'en:1': { ok: 9 } }, lang: 'es' });
  const b = JSON.stringify({ en: { x: c(2), z: c(3) }, days: { 'en:1': { ok: 4 }, 'en:2': { ok: 1 } }, lang: 'en' });
  expect(JSON.parse(keepRecords('orbe-jogo-drops-v1__p', a, b))).toEqual({ en: { x: c(5), y: c(1), z: c(3) }, days: { 'en:1': { ok: 9 }, 'en:2': { ok: 1 } }, lang: 'en' });
});
