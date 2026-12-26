// =========================================================
// DROPS IDIOMAS: monta a rodada (sem tela nem gravação)
// A fila mistura o que está para esquecer com palavras novas. Cada palavra
// volta alguns desafios depois, num exercício mais difícil; a errada volta
// logo e só sai quando você acerta duas vezes.
// Desafios: intro · pic (palavra → desenho) · word (desenho → palavra) ·
//   hear (ouvir → palavra) · tf (certo ou errado) · build (montar) ·
//   type (escrever) · order (frase) · match (pares)
// =========================================================
import { AGAIN, EASY, GOOD, HARD, isDue, isHard, newQuota, recall } from './memoria.js';

const shuffle = (a, rnd) => {
  const l = [...a];
  for (let i = l.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
};
export const bare = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** distância entre duas palavras (letras trocadas, faltando ou sobrando) */
export function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i];
    for (let j = 1; j <= b.length; j += 1) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
const cut = (s) => bare(s).replace(/^(to|the|a|an|el|la|los|las|un|una) (?=.)/, '');
/** resposta escrita: 'ok' · 'near' (uma letra trocada numa palavra de 5+) · 'no' */
export function checkTyped(item, text) {
  const t = cut(text);
  if (!t) return 'no';
  const all = item.alts.map(cut);
  if (all.includes(t)) return 'ok';
  return all.some((x) => x.length >= 5 && distance(x, t) === 1) ? 'near' : 'no';
}

/** pastas escolhidas: null = todas, um id ou uma lista de ids */
const within = (theme, id) => !theme || (Array.isArray(theme) ? theme.includes(id) : theme === id);

/** palavras na ordem de aprender: por nível, alternando os temas do mesmo nível */
export function newOrder(bank, theme) {
  const out = [];
  const themes = bank.themes.filter((t) => within(theme, t.id));
  // 0 = pastas criadas por você: vêm primeiro
  [0, 1, 2, 3].forEach((lv) => {
    const lists = themes.filter((t) => t.level === lv).map((t) => t.words);
    const max = Math.max(0, ...lists.map((l) => l.length));
    // de 3 em 3 palavras do mesmo tema: dá contexto sem cansar
    for (let i = 0; i < max; i += 3) lists.forEach((l) => out.push(...l.slice(i, i + 3)));
  });
  return out;
}
/** frases de um tema só entram depois de 5 palavras dele */
const readyPhrases = (bank, cards, theme) =>
  bank.themes.filter((t) => within(theme, t.id)).flatMap((t) => (t.words.filter((w) => cards[w.id]).length >= Math.min(5, t.words.length) ? t.phrases.filter((p) => !cards[p.id]) : []));

/** o que a rodada teria agora (mostrado na tela inicial) */
export function planRound({ bank, cards, theme = null, minutes = 5, today, accuracy = null, hardOnly = false }) {
  const has = Object.keys(cards).filter((id) => bank.items.has(id) && within(theme, bank.items.get(id).theme));
  const byRisk = (a, b) => recall(cards[a], today) - recall(cards[b], today);
  if (hardOnly) return { reviews: has.filter((id) => isHard(cards[id])).sort(byRisk), fresh: [], due: 0 };
  const due = has.filter((id) => isDue(cards[id], today)).sort(byRisk);
  const quota = newQuota({ minutes, due: due.length, accuracy });
  const words = newOrder(bank, theme).filter((w) => !cards[w.id]).map((w) => w.id);
  const phrases = readyPhrases(bank, cards, theme).map((p) => p.id);
  // uma frase nova a cada 4 novidades
  const fresh = [];
  while (fresh.length < quota && (words.length || phrases.length)) fresh.push((fresh.length % 4 === 3 && phrases.length) || !words.length ? phrases.shift() : words.shift());
  return { reviews: due, fresh, due: due.length };
}

export function startRound(opts) {
  const { rnd = Math.random, hear = true, bank, cards, theme = null, today, hardOnly = false } = opts;
  const { reviews, fresh } = planRound(opts);
  const list = [];
  const a = [...reviews];
  const b = [...fresh];
  while (a.length || b.length) {
    if (a.length) list.push(a.shift());
    if (a.length) list.push(a.shift());
    if (b.length) list.push(b.shift());
  }
  return {
    // teto de novidades: numa rodada longa, o resto do tempo fixa o que já entrou
    freshLeft: Math.max(4, fresh.length), bank, theme, today, hear, rnd, hardOnly, turn: 0, last: null, cards: { ...cards }, right: [], sinceMatch: 0,
    queue: list.map((id) => entry(id, cards)), used: new Set(list)
  };
}
const entry = (id, cards, again = false) => ({ id, neu: !cards[id], step: 0, need: 1, tried: again, at: 0, open: false });

// acabou o que estava planejado e ainda há tempo: o resto do que venceu, o que está mais fraco, ou repete
function refill(r) {
  const plan = planRound({ bank: r.bank, cards: r.cards, theme: r.theme, minutes: 2, today: r.today, hardOnly: r.hardOnly });
  const fresh = plan.fresh.filter((id) => !r.used.has(id)).slice(0, r.freshLeft);
  let ids = [...plan.reviews.filter((id) => !r.used.has(id)), ...fresh].slice(0, 3);
  const born = ids.filter((id) => !r.cards[id]).length;
  if (!ids.length) {
    ids = Object.keys(r.cards)
      .filter((id) => !r.used.has(id) && r.bank.items.has(id) && within(r.theme, r.bank.items.get(id).theme) && (!r.hardOnly || isHard(r.cards[id])))
      .sort((a, b) => recall(r.cards[a], r.today) - recall(r.cards[b], r.today) || r.cards[a].s - r.cards[b].s)
      .slice(0, 3);
  }
  const again = !ids.length;
  if (again) ids = shuffle([...r.used].filter((id) => id !== r.last && r.cards[id]), r.rnd).slice(0, 4);
  return { ...r, freshLeft: r.freshLeft - born, used: new Set([...r.used, ...ids]), queue: [...r.queue, ...ids.map((id) => ({ ...entry(id, r.cards, again), at: r.turn }))] };
}

/** palavras parecidas ou que você já trocou por esta vêm primeiro nas opções */
export function choicesFor(r, item, n, { emoji = false, drawn = false } = {}) {
  const theme = r.bank.themes.find((t) => t.id === item.theme);
  const mix = (r.cards[item.id] || {}).mix || {};
  const me = cut(item.text);
  const score = (w) => {
    const x = cut(w.text);
    return (mix[w.id] || 0) * 4 + (x[0] === me[0] ? 0.6 : 0) + (Math.abs(x.length - me.length) <= 1 ? 0.4 : 0) + r.rnd() * 1.6;
  };
  const same = (a, b) => a.pt === b.pt || a.alts.some((x) => b.alts.some((y) => cut(x) === cut(y))) || (emoji && a.emoji && a.emoji === b.emoji);
  const pool = [...theme.words, ...Object.keys(mix).map((id) => r.bank.items.get(id)).filter((w) => w && w.kind === 'w' && w.theme !== item.theme)];
  const out = [item];
  const add = (list) =>
    list
      .filter((w) => w.id !== item.id && (!drawn || w.emoji))
      .map((w) => [score(w), w])
      .sort((a, b) => b[0] - a[0])
      .forEach(([, w]) => out.length < n && !out.some((o) => same(o, w)) && out.push(w));
  add(pool);
  // pasta pequena: completa com palavras das outras
  if (out.length < n) add(r.bank.themes.filter((t) => t.id !== item.theme).flatMap((t) => t.words));
  return shuffle(out, r.rnd);
}
/** letras (ou pedacinhos, nas palavras compridas) para montar */
export function tilesFor(core, rnd = Math.random) {
  const s = core.replace(/\s+/g, '');
  const size = s.length <= 7 ? 1 : s.length <= 14 ? 2 : Math.max(3, Math.ceil(s.length / 8));
  const parts = s.match(new RegExp(`.{1,${size}}`, 'gu')) || [];
  let mixed = shuffle(parts, rnd);
  for (let i = 0; i < 8 && parts.length > 1 && mixed.join('') === s; i += 1) mixed = shuffle(parts, rnd);
  return mixed;
}
export const phraseWords = (text) => {
  const w = text.replace(/[¿?¡!.,]/g, '').split(/\s+/).filter(Boolean);
  // a maiúscula do começo entregaria a primeira palavra
  if (w[0] && !/^I('|$)/.test(w[0])) w[0] = w[0][0].toLowerCase() + w[0].slice(1);
  return w;
};

const pickKind = (r, e, item) => {
  const k = kindFor(r, e, item);
  return k === 'pic' && !item.emoji ? (r.hear ? 'hear' : 'word') : k; // palavra sem desenho
};
const kindFor = (r, e, item) => {
  const any = (l) => l[Math.floor(r.rnd() * l.length)];
  const ear = (k) => (r.hear ? 'hear' : k);
  if (e.neu && e.step === 0) return 'intro';
  if (item.kind === 'p') return 'order';
  if (e.known) return 'type';
  if (e.neu) return e.step === 1 ? 'pic' : e.step === 2 ? any(['word', ear('word'), 'tf']) : 'build';
  if (e.step > 0) return e.step === 1 ? any(['word', 'tf']) : 'build'; // errou antes nesta rodada
  const c = r.cards[item.id];
  if (e.tried) return any(['build', 'type', ear('word')]);
  if (c.s < 4) return any(['word', 'pic', ear('word')]);
  if (c.s < 14) return any([ear('build'), 'build', 'word']);
  return any(['type', 'type', 'build', ear('type')]);
};

/** próximo desafio: devolve [rodada, desafio] (desafio null = não há nada para treinar) */
export function nextTask(r0) {
  let r = r0;
  // pares: um respiro com as palavras que você acabou de acertar
  if (r.sinceMatch >= 8) {
    const l = [];
    shuffle(r.right, r.rnd).forEach((id) => {
      const w = r.bank.items.get(id);
      if (w.kind === 'w' && l.length < 4 && !l.some((x) => x.pt === w.pt || (x.emoji && x.emoji === w.emoji) || cut(x.text) === cut(w.text))) l.push(w);
    });
    if (l.length === 4) return [{ ...r, sinceMatch: 0, turn: r.turn + 1 }, { key: `m${r.turn}`, kind: 'match', items: l, left: shuffle(l, r.rnd), right: shuffle(l, r.rnd) }];
  }
  const learning = () => r.queue.filter((e) => e.neu && e.open).length;
  const ready = () => {
    const l = r.queue.filter((e) => e.at <= r.turn && e.id !== r.last);
    const open = l.filter((e) => e.open).sort((a, b) => a.at - b.at)[0];
    return open || l.find((e) => !e.neu || learning() < 4);
  };
  let e = ready();
  if (!e && r.queue.length < 3) {
    r = refill(r);
    e = ready();
  }
  if (!e) e = [...r.queue].sort((a, b) => a.at - b.at).find((x) => x.id !== r.last) || r.queue[0];
  if (!e) return [r, null];
  const item = r.bank.items.get(e.id);
  const kind = pickKind(r, e, item);
  const task = { key: `${e.id}@${r.turn}`, kind, item, neu: e.neu };
  if (kind === 'pic') task.options = choicesFor(r, item, 4, { emoji: true, drawn: true });
  if (kind === 'word' || kind === 'hear') task.options = choicesFor(r, item, 4, { emoji: true });
  if (kind === 'tf') {
    const other = choicesFor(r, item, 2, { emoji: true }).find((x) => x.id !== item.id);
    task.shown = r.rnd() < 0.5 || !other ? item : other;
  }
  if (kind === 'build') task.tiles = tilesFor(item.core, r.rnd);
  if (kind === 'order') {
    const words = phraseWords(item.text);
    const theme = r.bank.themes.find((t) => t.id === item.theme);
    const have = new Set(words.map(bare));
    const extra = shuffle([...new Set(theme.phrases.filter((p) => p.id !== item.id).flatMap((p) => phraseWords(p.text)))].filter((w) => !have.has(bare(w))), r.rnd).slice(0, words.length > 5 ? 1 : 2);
    task.words = words;
    task.tiles = shuffle([...words, ...extra], r.rnd);
    task.blind = r.hear; // com voz, a frase vem só pelo ouvido
  }
  return [{ ...r, last: e.id }, task];
}

const SLOW = { type: 20000, build: 20000, order: 40000 };
/** nota da memória a partir da resposta */
export const gradeOf = (task, ok, { ms = 0, near = false, known = false, peeked = false } = {}) => {
  if (!ok) return AGAIN;
  if (peeked) return HARD; // olhou a tradução: lembrou com ajuda
  if (known) return near ? GOOD : EASY;
  if (near || task.neu || ms > (SLOW[task.kind] || 10000)) return HARD;
  return task.kind === 'type' && ms < 5000 ? EASY : GOOD;
};

/**
 * Respondeu. Devolve [rodada, nota]: a nota só vem na primeira tentativa de cada
 * palavra na rodada (é ela que mede a memória); o resto é treino.
 */
export function answer(r, task, ok, info = {}) {
  const e = r.queue.find((x) => x.id === task.item.id);
  const rest = r.queue.filter((x) => x !== e);
  const turn = r.turn + 1;
  const base = { ...r, turn };
  if (task.kind === 'intro') {
    // já conhecia: prova escrevendo agora; se não, volta daqui a pouco
    return [{ ...base, last: info.known ? null : r.last, queue: [...rest, { ...e, open: true, step: 1, need: task.item.kind === 'p' ? 2 : 3, known: Boolean(info.known), at: info.known ? turn : turn + 1 }] }, null];
  }
  const grade = e.tried ? null : gradeOf(task, ok, { ...info, known: e.known });
  const right = ok ? [...new Set([...r.right, e.id])] : r.right;
  const sinceMatch = r.sinceMatch + 1;
  let next = null;
  if (!ok) next = { ...e, tried: true, open: true, known: false, step: 1, need: 2, at: turn + 2, miss: true };
  else if (e.known || (e.neu ? e.step >= e.need : e.miss ? e.step >= e.need : true)) next = null;
  else next = { ...e, tried: true, step: e.step + 1, at: turn + 3 };
  return [{ ...base, right, sinceMatch, queue: next ? [...rest, next] : rest }, grade];
}
/** a carta mudou (depois da nota): a rodada passa a usar a nova */
export const withCard = (r, id, card) => ({ ...r, cards: { ...r.cards, [id]: card } });
