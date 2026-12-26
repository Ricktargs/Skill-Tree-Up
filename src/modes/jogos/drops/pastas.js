// =========================================================
// DROPS IDIOMAS: o que você mudou no banco de palavras
// Guarda (por perfil, chave própria: Ctrl+Z vale) listas com id:
//   folders [{ id, name, icon, color }]          pastas suas
//   looks   [{ id, name, icon, color, off }]     mudanças nas pastas do jogo
//   words   [{ id, theme, kind, emoji, pt, en, es, off }]   palavras suas
//   edits   [{ id, …só o que mudou, off }]       mudanças nas palavras do jogo
// "emoji" aceita até 3 desenhos separados por espaço: emoji ou imagem (data:…).
// =========================================================
export const BANK_KEY = 'orbe-drops-banco-v1';
export const EMPTY = { folders: [], looks: [], words: [], edits: [] };
export const MAX_ART = 3;
const uid = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const artOf = (v) => String(v || '').split(' ').filter(Boolean).slice(0, MAX_ART);
export const normalize = (v) => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, v && Array.isArray(v[k]) ? v[k].filter((x) => x && x.id) : []]));

const FIELDS = ['emoji', 'pt', 'en', 'es', 'theme'];
// só o que ficou diferente do original
const diff = (base, now, fields) => {
  const out = {};
  fields.forEach((f) => {
    if (now[f] !== undefined && now[f] !== base[f]) out[f] = now[f];
  });
  if (now.off) out.off = true;
  return out;
};
const put = (list, id, rec) => {
  const rest = list.filter((x) => x.id !== id);
  return Object.keys(rec).length ? [...rest, { id, ...rec }] : rest;
};
const clean = (w) => ({ ...w, ...Object.fromEntries(['pt', 'en', 'es'].map((f) => [f, String(w[f] || '').replace(/\|/g, ' ').replace(/\s+/g, ' ').trim()])) });

/** cria (sem id) ou muda uma palavra. row = linha de allRows (traz base quando é do jogo) */
export function saveWord(c, row) {
  const w = clean(row);
  if (w.base) return { ...c, edits: put(c.edits, w.id, diff(w.base, w, FIELDS)) };
  const rec = { id: w.id || uid('u.'), theme: w.theme, kind: w.kind === 'p' ? 'p' : 'w', emoji: w.emoji || '', pt: w.pt, en: w.en, es: w.es, ...(w.off ? { off: true } : {}) };
  return { ...c, words: w.id ? c.words.map((x) => (x.id === w.id ? rec : x)) : [...c.words, rec] };
}
export const setOff = (c, rows, off) => rows.reduce((acc, r) => saveWord(acc, { ...r, off }), c);
export const dropWord = (c, id) => ({ ...c, words: c.words.filter((x) => x.id !== id), edits: c.edits.filter((x) => x.id !== id) });

/** cria (sem id) ou muda uma pasta. Devolve [banco, id] */
export function saveFolder(c, f) {
  const name = String(f.name || '').trim();
  if (f.base) return [{ ...c, looks: put(c.looks, f.id, diff(f.base, { ...f, name }, ['name', 'icon', 'color'])) }, f.id];
  const id = f.id || uid('p.');
  const rec = { id, name, icon: f.icon || '📁', color: f.color || '#22b8cf', ...(f.off ? { off: true } : {}) };
  return [{ ...c, folders: f.id ? c.folders.map((x) => (x.id === id ? rec : x)) : [...c.folders, rec] }, id];
}
/** apaga a pasta com as palavras criadas nela (as do jogo que foram levadas para lá voltam) */
export const dropFolder = (c, id) => ({
  ...c,
  folders: c.folders.filter((x) => x.id !== id),
  words: c.words.filter((x) => x.theme !== id),
  edits: c.edits.map((e) => (e.theme === id ? (({ theme: _t, ...rest }) => rest)(e) : e)).filter((e) => Object.keys(e).length > 1)
});
