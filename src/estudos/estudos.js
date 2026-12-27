// =========================================================
// 📚 BIBLIOTECA — Livros e Citações (por perfil)
// • Livros: livros, quadrinhos e artigos com capa e progresso
//   (página 120 de 300) e previsão de quando termina.
// • Citações: frases e trechos marcantes, com a fonte; uma por dia.
// Ctrl+Z / Ctrl+Y: pelo desfazer geral do programa.
// =========================================================
import { useSyncExternalStore } from 'react';
import { readProfileValue, writeProfileValue } from '../atualizacao2_0/ProfileStorage.js';
import { getActiveProfileId, useActiveProfileId } from '../shared/activeProfile.js';
import { tx } from '../i18n/index.jsx';

export const ESTUDOS_KEY = 'orbe-estudos-v1';
// só leitura: livros, quadrinhos e artigos (os antigos "curso/vídeo/outro" viram livro)
export const KINDS = [
  { id: 'livro', icon: '📕', ic: 'book', name: 'Livro', unit: 'páginas' },
  { id: 'quadrinho', icon: '💬', ic: 'comic', name: 'Quadrinho', unit: 'páginas' },
  { id: 'artigo', icon: '📰', ic: 'article', name: 'Artigo', unit: 'páginas' }
];
export const kindOf = (id) => KINDS.find((k) => k.id === id) || KINDS[0];
export const DAY = 86400000;
export const uid = (p) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/* ---------- janela aberta (e em qual aba) ---------- */
let open = false;
let tab = 'biblioteca';
const subs = new Set();
const emit = () => subs.forEach((f) => f());
const sub = (f) => {
  subs.add(f);
  return () => subs.delete(f);
};
export const setEstudosOpen = (v, t) => {
  const next = typeof v === 'function' ? v(open) : Boolean(v);
  if (t) tab = t;
  if (next === open && !t) return;
  open = next;
  emit();
};
export const useEstudosOpen = () => useSyncExternalStore(sub, () => open);
export const getEstudosTab = () => tab;

/* ---------- dados ---------- */
export const emptyEstudos = () => ({ books: [], trails: [], quotes: [], genres: [] });
// gêneros que já vêm prontos (dá para criar os seus no cadastro do livro)
export const DEFAULT_GENRES = ['Romance', 'Fantasia', 'Ficção científica', 'Suspense', 'Terror', 'Aventura', 'Clássico', 'Poesia', 'Biografia', 'História', 'Filosofia', 'Psicologia', 'Autoajuda', 'Educação', 'Ciência', 'Negócios', 'Religião', 'Sociologia', 'Infantil', 'Fábula', 'Mangá', 'HQ'];
/** Todos os gêneros: os prontos, os criados e os que algum livro usa */
export const allGenres = (d) => [...new Set([...DEFAULT_GENRES, ...(d.genres || []), ...d.books.flatMap((b) => b.genres || [])])];
/** Ordena os livros */
export const SORTS = [
  ['az', 'A → Z'],
  ['za', 'Z → A'],
  ['autor', 'Autor A → Z'],
  ['autorZ', 'Autor Z → A'],
  ['recentes', 'Mais recentes'],
  ['antigos', 'Mais antigos'],
  ['lidos', 'Lidos por último'],
  ['progresso', 'Mais perto de terminar']
];
const lastRead = (b) => Math.max(b.createdAt || 0, ...(b.log || []).map((x) => x.at || 0));
export function sortBooks(list, how) {
  const cmp = (a, b) => String(a || '').localeCompare(String(b || ''), 'pt-BR', { sensitivity: 'base' });
  const out = [...list];
  if (how === 'antigos') out.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  else if (how === 'lidos') out.sort((a, b) => lastRead(b) - lastRead(a));
  else if (how === 'az') out.sort((a, b) => cmp(a.title, b.title));
  else if (how === 'za') out.sort((a, b) => cmp(b.title, a.title));
  else if (how === 'autor') out.sort((a, b) => cmp(a.author, b.author) || cmp(a.title, b.title));
  else if (how === 'autorZ') out.sort((a, b) => cmp(b.author, a.author) || cmp(a.title, b.title));
  else if (how === 'progresso') out.sort((a, b) => progressOf(b) - progressOf(a));
  else out.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return out;
}
export const normalizeEstudos = (v) => {
  const o = v && typeof v === 'object' ? v : {};
  return {
    books: Array.isArray(o.books) ? o.books : [],
    trails: Array.isArray(o.trails) ? o.trails : [],
    quotes: Array.isArray(o.quotes) ? o.quotes : [],
    genres: Array.isArray(o.genres) ? o.genres : []
  };
};
export const readEstudos = (pid) => normalizeEstudos(readProfileValue(ESTUDOS_KEY, pid || getActiveProfileId(), null));

let ver = 0;
const changed = () => {
  ver += 1;
  emit();
  try {
    window.dispatchEvent(new Event('orbe-estudos-changed')); // subtarefas de habilidade ligadas a livros
  } catch {
    /* fora do navegador */
  }
};
// Ctrl+Z / Ctrl+Y: o desfazer geral do programa já guarda esta chave; aqui só redesenha
if (typeof window !== 'undefined') {
  window.addEventListener('rpg-undo-restore', (e) => (e.detail?.keys || []).some((k) => String(k).startsWith(ESTUDOS_KEY)) && changed());
}
export const writeEstudos = (next, pid) => {
  writeProfileValue(ESTUDOS_KEY, pid || getActiveProfileId(), normalizeEstudos(next));
  changed();
};
export const updateEstudos = (fn) => writeEstudos(fn(readEstudos()));
export const useEstudos = () => {
  const pid = useActiveProfileId();
  useSyncExternalStore(sub, () => ver);
  return readEstudos(pid);
};

/* ---------- Biblioteca ---------- */
export const progressOf = (b) => (b.total > 0 ? Math.min(1, (b.done || 0) / b.total) : 0);
export const isFinished = (b) => b.total > 0 && (b.done || 0) >= b.total;

/** Ritmo: quanto anda por dia (últimos 14 dias com registro) e quando termina */
export function paceOf(b, now = Date.now()) {
  const log = (b.log || []).filter((x) => x && x.at > now - 14 * DAY).sort((x, y) => x.at - y.at);
  if (isFinished(b)) return { perDay: 0, daysLeft: 0, finishAt: b.finishedAt || now };
  if (!log.length) return null;
  const first = log[0];
  const startDone = Math.max(0, (first.done || 0) - (first.add || 0));
  const advanced = (b.done || 0) - startDone;
  if (advanced <= 0) return null;
  const span = Math.max(1, Math.ceil((now - first.at) / DAY));
  const perDay = advanced / span;
  const left = Math.max(0, (b.total || 0) - (b.done || 0));
  const daysLeft = Math.ceil(left / perDay);
  return { perDay, daysLeft, finishAt: now + daysLeft * DAY };
}

/** Muda o progresso de um livro. Devolve { book, finishedNow } */
export function setProgress(b, done, now = Date.now()) {
  const d = Math.max(0, Math.min(b.total > 0 ? b.total : Infinity, Math.round(Number(done) || 0)));
  const add = d - (b.done || 0);
  if (!add) return { book: b, finishedNow: false };
  const log = [...(b.log || []), { at: now, done: d, add }].slice(-400);
  const fin = b.total > 0 && d >= b.total;
  return {
    book: { ...b, done: d, log, finishedAt: fin ? b.finishedAt || now : null, startedAt: b.startedAt || now },
    finishedNow: fin && !isFinished(b)
  };
}

/* ---------- Citações ---------- */
const dayIndex = (now = Date.now()) => {
  const d = new Date(now - 4 * 3600000); // o dia do jogo começa às 4h
  return d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate();
};
/** A citação do dia (as favoritas aparecem mais) */
export function quoteOfDay(quotes, now = Date.now()) {
  if (!quotes.length) return null;
  const pool = [...quotes, ...quotes.filter((q) => q.fav)];
  const n = dayIndex(now);
  const h = ((n * 2654435761) >>> 0) % pool.length;
  return pool[h];
}
export const sourceLabel = (q, books) => {
  const b = q.bookId ? books.find((x) => x.id === q.bookId) : null;
  const src = b ? b.title : q.source || '';
  return [src, q.page ? `p. ${q.page}` : ''].filter(Boolean).join(' · ');
};

/* ---------- subtarefa de habilidade ligada a um livro ---------- */
/** link = { bookId, mode: 'pages'|'finish', count, base } → { done, label, title } (base = páginas lidas quando ligou) */
export function bookTaskProgress(link, books) {
  if (!link) return { done: false, label: '', title: '' };
  const b = (books || []).find((x) => x.id === link.bookId);
  if (!b) return { done: false, label: tx('livro apagado'), title: tx('Livro') };
  if (link.mode === 'finish') {
    const fin = isFinished(b);
    return { done: fin, label: fin ? tx('livro terminado') : tx('terminar · {v1}%', { v1: Math.round(progressOf(b) * 100) }), title: b.title };
  }
  const need = Math.max(1, link.count || 1);
  const have = Math.max(0, (b.done || 0) - (link.base || 0));
  return { done: have >= need, label: tx('{have}/{need} pág.', { have: Math.min(have, need), need }), title: b.title };
}
