// =========================================================
// NEURÔNIOS — dados (notas, tags e ligações [[ ]])
// Cada neurônio é uma nota em HTML. As ligações entre neurônios
// ficam no próprio texto como <a class="wikilink" data-id="...">.
// =========================================================
import { adoptInNotes, syncInNotes } from '../../shared/charts/chartLinks.js';
import { reconcileAll, syncLinkedBoards } from './boardLink.js';
import { useMemo, useSyncExternalStore } from 'react';
import { sanitizeHtml } from '../arvore/lib/html.js';
import { profileKey, readProfileRaw } from '../../atualizacao2_0/ProfileStorage.js';
import { getActiveProfileId, useActiveProfileId } from '../../shared/activeProfile.js';
import { closeInMemory, hasKey, onKeyAdded, openWithKeys, settle, toMemory, toStorage } from '../../shared/noteCrypto.js';
import { noteLockerAll, onLocksChange, onLockUpgrade } from '../../shared/locks.js';
import { tx } from '../../i18n/index.jsx';

export const STORAGE_KEY = 'neuronios-v1';
export const THEME_KEY = 'eu-sou-arvore-theme'; // mesmo tema da Árvore

// Cores pastel da Árvore, usadas para as tags
export const TAG_COLORS = ['#7d9bb8', '#e8a0a0', '#7fa889', '#f2b880', '#b9a3d1', '#a9d8e8', '#e8c5a0', '#b8ddb5', '#f6e7a1'];

export const uid = () => `n_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const hash = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
};
// Cores escolhidas pela pessoa para cada tag (guardadas em view.tagColors)
let TAG_OVERRIDES = {};
// Copia idempotente das cores salvas: tagColor() é usada em vários lugares fora do hook
const syncTagOverrides = (colors) => {
  TAG_OVERRIDES = colors || {};
};
export const tagColor = (tag) => TAG_OVERRIDES[tag] || TAG_COLORS[hash(String(tag || '')) % TAG_COLORS.length];

export const normalizeTag = (t) =>
  String(t || '')
    .trim()
    .replace(/^#+/, '')
    .replace(/\s+/g, '-')
    .toLowerCase()
    .slice(0, 40);

// Ids de neurônios citados no texto
export const linksIn = (html) => {
  const out = new Set();
  const re = /data-id="([^"]+)"/g;
  let m;
  while ((m = re.exec(html || ''))) out.add(m[1]);
  return [...out];
};

export const plainText = (html) => {
  if (!html) return '';
  // documento à parte: ler o texto não pode carregar imagem nem rodar nada da nota
  const div = new DOMParser().parseFromString(html, 'text/html').body;
  // gráfico (📊): só um marcador, sem os números do desenho
  div.querySelectorAll('svg').forEach((s) => s.replaceWith(' 📊 '));
  return (div.textContent || '').replace(/\s+/g, ' ').trim();
};

export const escapeHtml = (s) =>
  String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const wikilinkHtml = (note) =>
  `<a class="wikilink" data-id="${escapeHtml(note.id)}" contenteditable="false">${escapeHtml(note.title || 'Sem título')}</a>`;

// +Pag: página de texto dentro de um neurônio (não aparece no mapa)
export const pagelinkHtml = (page) =>
  `<a class="pagelink" data-page="${escapeHtml(page.id)}" contenteditable="false">${escapeHtml(page.title || 'Página sem título')}</a>`;

// Ids de páginas citadas num texto
export const pagesIn = (html) => {
  const out = new Set();
  const re = /data-page="([^"]+)"/g;
  let m;
  while ((m = re.exec(html || ''))) out.add(m[1]);
  return [...out];
};

// Texto do neurônio + das páginas dele (as ligações [[ ]] das páginas contam no mapa)
export const fullContent = (note) =>
  [note.content || '', ...Object.values(note.pages || {}).map((p) => p.content || '')].join('\n');

// Mantém as ligações e checklists, remove o perigoso
// GIF dentro de um gráfico já está guardado nos dados dele (data-chart): não repete no
// desenho salvo, que é refeito ao abrir a nota (dobraria o peso)
export const cleanHtml = (html) => sanitizeHtml(html).replace(/(<image\b[^>]*?\shref=")data:image\/gif;base64,[^"]*"/g, '$1"');
// Todas as ligações de uma nota: as do texto ([[ ]]) + as do botão Ligações
// (que ficam guardadas na nota, sem aparecer escritas no texto)
export const noteLinks = (n) => [...linksIn(fullContent(n)), ...((n && Array.isArray(n.links) && n.links) || [])];

// ---------- Neurônios de exemplo (primeira vez) ----------
const starter = () => {
  const now = new Date().toISOString();
  const ids = { boas: uid(), calma: uid() };
  const link = (id, title) => `<a class="wikilink" data-id="${id}" contenteditable="false">${title}</a>`;
  const n = (id, title, tags, content, x, y) => ({ id, title, tags, content, createdAt: now, updatedAt: now, x, y });
  return [
    n(
      ids.boas,
      'Bem-vindo aos Neurônios',
      ['inicio'],
      `<h2>Seu mapa de ideias</h2><p>Cada bolinha do mapa é um <b>neurônio</b>: uma nota que pode se ligar a outras.</p><ul><li>Aperte <b>Shift+N</b> (ou dê dois cliques no mapa) para criar um novo.</li><li>Digite <code>[[</code> no texto para ligar um neurônio a outro. As ligações viram fios no mapa.</li><li>Adicione tags embaixo do título e use os filtros no topo do mapa.</li></ul><p>Comece por aqui: ${link(ids.calma, 'Acalmar a mente')}</p>`,
      0,
      0
    ),
    n(
      ids.calma,
      'Acalmar a mente',
      ['mente'],
      `<h3>Tire os pensamentos da cabeça</h3><p>Quando a mente estiver cheia, escreva. Crie um neurônio de texto para cada pensamento que estiver girando aí dentro: uma preocupação, uma ideia, algo para lembrar.</p><ul class="checklist"><li data-checked="false">Criar um neurônio com o que está me preocupando</li><li data-checked="false">Criar um neurônio com uma ideia que não sai da cabeça</li><li data-checked="false">Ligar os dois com <code>[[</code></li></ul><blockquote>Colocar no papel já deixa a mente mais leve.</blockquote><p>Volte para ${link(ids.boas, 'Bem-vindo aos Neurônios')}.</p>`,
      170,
      -40
    )
  ];
};

// Cada perfil tem os próprios neurônios ("neuronios-v1__<perfil>")
const load = (pid) => {
  try {
    const raw = readProfileRaw(STORAGE_KEY, pid);
    if (!raw) return { notes: starter(), folders: [], view: {} };
    const v = JSON.parse(raw);
    return reconcileAll({
      // 🔐 notas criptografadas chegam trancadas (sem o texto) até a senha ser digitada
      notes: Array.isArray(v.notes) ? toMemory(v.notes.filter((n) => n && n.id)) : [],
      folders: Array.isArray(v.folders) ? v.folders.filter((f) => f && f.id) : [],
      presets: Array.isArray(v.presets) ? v.presets.filter((p) => p && p.id) : [],
      boards: Array.isArray(v.boards) ? v.boards.filter((b) => b && b.id) : [],
      boardFolders: Array.isArray(v.boardFolders) ? v.boardFolders.filter((f) => f && f.id) : [],
      boardFilters: Array.isArray(v.boardFilters) ? v.boardFilters.filter((f) => f && f.id) : [],
      boardPresets: Array.isArray(v.boardPresets) ? v.boardPresets.filter((p) => p && p.id) : [],
      boardPresetId: typeof v.boardPresetId === 'string' ? v.boardPresetId : null,
      view: v.view && typeof v.view === 'object' ? v.view : {}
    });
  } catch (e) {
    return { notes: starter(), folders: [], view: {} };
  }
};

// Neurônio = aparece no mapa. Notas do editor geral só viram neurônio
// se forem ligadas com [[ ]] (ou pelo botão "Transformar em neurônio").
export const isNeuron = (n) => n && n.isNeuron !== false;

// Quem foi ligado com [[ ]] vira neurônio sozinho (menos quem pediu para ficar só como nota)
const autoPromote = (data) => {
  const waiting = data.notes.filter((n) => n.isNeuron === false && !n.keepNote);
  if (!waiting.length) return data;
  const ids = new Set(data.notes.map((n) => n.id));
  const linked = new Set();
  data.notes.forEach((n) => {
    if (n.pageOf) return; // espelho de página não transforma a nota dona em neurônio
    noteLinks(n).forEach((t) => {
      if (!ids.has(t) || t === n.id) return;
      linked.add(t);
      linked.add(n.id);
    });
  });
  if (!waiting.some((n) => linked.has(n.id))) return data;
  return { ...data, notes: data.notes.map((n) => (n.isNeuron === false && !n.keepNote && linked.has(n.id) ? { ...n, isNeuron: true } : n)) };
};

// =========================================================
// STORE COMPARTILHADO
// O mapa (modo Neurônios) e o editor de notas (✏️, em qualquer modo) usam
// os MESMOS dados ao mesmo tempo: uma mudança num aparece no outro na hora.
// =========================================================
const shared = { pid: null, state: null, rev: 0, saveTimer: null };
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const ensureLoaded = (pid) => {
  if (shared.state && shared.pid === pid) return;
  // trocou de perfil: grava o que faltava do anterior e carrega o novo
  if (shared.saveTimer && shared.state) flushSave();
  shared.pid = pid;
  shared.state = { data: load(pid), saveError: false, rev: shared.rev };
  setTimeout(() => openAvailable().catch(() => {}), 0);
};
const getSnapshot = () => {
  ensureLoaded(getActiveProfileId());
  return shared.state;
};
/** Os dados mais novos (fora do React, sem esperar redesenhar). */
export const peekNeuronios = () => getSnapshot().data;

const flushSave = () => {
  clearTimeout(shared.saveTimer);
  shared.saveTimer = null;
  if (!shared.state) return;
  let saveError = false;
  try {
    const data = shared.state.data;
    // 🔐 notas protegidas (senha delas, da pasta ou do quadro) vão criptografadas
    const notes = toStorage(data.notes, (n) => lockOwner(n, data), scheduleSave);
    localStorage.setItem(profileKey(STORAGE_KEY, shared.pid), JSON.stringify({ ...data, notes }));
  } catch (e) {
    saveError = true;
  }
  if (saveError !== shared.state.saveError) {
    shared.state = { ...shared.state, saveError };
    emit();
  }
};

const scheduleSave = () => {
  clearTimeout(shared.saveTimer);
  shared.saveTimer = setTimeout(flushSave, 300);
};

// 🪟 outra janela do programa (Notas ou Kanban soltos no desktop) salvou as
// notas: recarrega daqui também, para uma janela não apagar o que a outra fez.
// (Se esta janela tem algo para salvar agora, o dela vale: salva por cima.)
if (typeof window !== 'undefined') {
  const onRemote = (key) => {
    if (!shared.state || !shared.pid || key !== profileKey(STORAGE_KEY, shared.pid)) return;
    if (shared.saveTimer) return;
    shared.state = { ...shared.state, data: load(shared.pid) };
    emit();
  };
  window.addEventListener('orbe-remote-change', (e) => onRemote(e.detail && e.detail.key));
  window.addEventListener('storage', (e) => onRemote(e.key));
}

// 🔐 cadeado que protege a nota agora (aberto ou não): o dela, o de uma pasta
// acima dela, o de um quadro do Kanban onde ela é cartão ou o da pasta do quadro
const lockOwner = (note, data) => {
  if (note.lock) return note.lock;
  const folders = data.folders || [];
  let cur = note.folderId;
  let guard = 0;
  while (cur && guard++ < 64) {
    const f = folders.find((x) => x.id === cur);
    if (!f) break;
    if (f.lock) return f.lock;
    cur = f.parentId;
  }
  for (const b of data.boards || []) {
    if (!(b.cards || []).some((c) => c.noteId === note.id)) continue;
    if (b.lock) return b.lock;
    const bf = b.folderId && (data.boardFolders || []).find((f) => f.id === b.folderId);
    if (bf && bf.lock) return bf.lock;
  }
  return null;
};
/** Os mesmos dados com o cadeado `oldHash` trocado por `lock` (ou os mesmos, se não houver). */
export const upgradeLocks = (data, oldHash, lock) => {
  const has = (x) => Boolean(x && x.lock && x.lock.hash === oldHash);
  const out = { ...data };
  let changed = false;
  ['notes', 'folders', 'boards', 'boardFolders'].forEach((k) => {
    if (!(data[k] || []).some(has)) return;
    out[k] = data[k].map((x) => (has(x) ? { ...x, lock } : x));
    changed = true;
  });
  return changed ? out : data;
};
/** Cadeado que protege a nota (dela, de pasta acima, de quadro onde é cartão) ou null. */
export const noteLockOf = (note, data) => (note ? lockOwner(note, data) : null);
const replaceNotes = (notes) => {
  if (!shared.state || notes === shared.state.data.notes) return;
  shared.state = { ...shared.state, data: { ...shared.state.data, notes } };
  emit();
};
// digitou uma senha: abre (só na memória) as notas que ela tranca
// abre só se nenhum cadeado de verdade (nota, pasta, quadro) estiver fechado agora
const lockCtx = (data) => ({ folders: data.folders || [], boards: data.boards || [], boardFolders: data.boardFolders || [] });
const canOpenNow = (data) => (n) => {
  const { _locked, ...plain } = n;
  const by = noteLockerAll(plain, lockCtx(data));
  return !by || by.encOnly;
};
const openAvailable = async () => {
  if (!shared.state) return;
  const before = shared.state.data.notes;
  const opened = await openWithKeys(before, canOpenNow(shared.state.data));
  if (!shared.state) return undefined;
  if (opened !== before) {
    if (shared.state.data.notes !== before) return openAvailable(); // mudou no meio: refaz
    replaceNotes(opened);
  }
  // grava: notas antigas com senha (ainda em texto aberto) são criptografadas agora,
  // e se o cadeado mudou, criptografa de novo com o novo
  scheduleSave();
  return undefined;
};
// trancou de novo: grava o que faltava (criptografado) e tira o texto da memória
let closing = false;
const closeLocked = async () => {
  if (!shared.state || closing) return;
  closing = true;
  try {
    if (shared.saveTimer) flushSave();
    await settle();
    if (shared.saveTimer) flushSave();
    const data = shared.state.data;
    const ctx = lockCtx(data);
    replaceNotes(closeInMemory(data.notes, (n) => !noteLockerAll(n, ctx)));
  } finally {
    closing = false;
  }
  // destravou algo (ou tirou um cadeado): abre o que puder
  await openAvailable();
};
if (typeof window !== 'undefined') {
  onKeyAdded(() => {
    openAvailable().catch(() => {});
  });
  onLocksChange(() => {
    closeLocked().catch(() => {});
  });
  // cadeado antigo (conferência fraca) acabou de ser aberto: troca pelo novo, com a mesma
  // senha. O texto é criptografado de novo sozinho, como ao trocar a senha.
  onLockUpgrade((oldHash, lock) => {
    const { data } = getSnapshot();
    const next = upgradeLocks(data, oldHash, lock);
    if (next !== data) setData(next);
  });
}

// Ctrl+Z / Ctrl+Y global: grava já o que estava esperando
if (typeof window !== 'undefined') {
  window.addEventListener('orbe-flush-saves', () => {
    if (shared.saveTimer) flushSave();
  });
}

// Atualiza os dados (com um pequeno atraso para gravar, como antes)
// Pasta que virou neurônio: o neurônio dela tem o nome da pasta e uma
// lista de ligações com as notas que estão dentro (atualiza sozinha)
const HUB_LIST_RE = /<ul class="nr-hub-list"[^>]*>[\s\S]*?<\/ul>/;
const syncFolderHubs = (data) => {
  const hubs = (data.folders || []).filter((f) => f.neuronId);
  if (!hubs.length) return data;
  let notes = data.notes;
  let folders = data.folders;
  let changed = false;
  hubs.forEach((f) => {
    const hub = notes.find((n) => n.id === f.neuronId);
    if (!hub) {
      folders = folders.map((x) => (x.id === f.id ? { ...x, neuronId: null } : x));
      changed = true;
      return;
    }
    const inside = notes.filter((n) => n.folderId === f.id && n.id !== hub.id);
    const list = `<ul class="nr-hub-list">${inside.map((n) => `<li>${wikilinkHtml(n)}</li>`).join('') || '<li>(pasta vazia)</li>'}</ul>`;
    const content = HUB_LIST_RE.test(hub.content || '') ? hub.content.replace(HUB_LIST_RE, list) : `${hub.content || ''}${list}`;
    const title = f.name || hub.title;
    if (content !== hub.content || title !== hub.title) {
      notes = notes.map((n) => (n.id === hub.id ? { ...n, content, title } : n));
      changed = true;
    }
  });
  return changed ? { ...data, notes, folders } : data;
};

// Página que virou neurônio (sem sair de dentro da nota): no mapa fica um
// neurônio-espelho com o nome e o emoji da página. Abrir ele abre a página.
// Se a página (ou a nota dona) for excluída, o espelho sai do mapa junto.
const syncPageMirrors = (data) => {
  if (!data.notes.some((n) => n.pageOf)) return data;
  const byId = new Map(data.notes.map((n) => [n.id, n]));
  let changed = false;
  const notes = [];
  data.notes.forEach((n) => {
    if (!n.pageOf) return notes.push(n);
    const owner = byId.get(n.pageOf.noteId);
    if (owner && owner._locked) return notes.push(n); // trancada: não dá para ver as páginas agora
    const pg = owner && owner.pages && owner.pages[n.pageOf.pageId];
    if (!pg) {
      changed = true;
      return undefined;
    }
    const title = pg.title || 'Página sem título';
    if (n.title !== title || (n.emoji || null) !== (pg.emoji || null)) {
      changed = true;
      return notes.push({ ...n, title, emoji: pg.emoji || undefined });
    }
    return notes.push(n);
  });
  return changed ? { ...data, notes } : data;
};
export const pageMirrorOf = (notes, noteId, pageId) => (notes || []).find((n) => n.pageOf && n.pageOf.noteId === noteId && n.pageOf.pageId === pageId) || null;

const setData = (fn) => {
  const cur = getSnapshot();
  const next = typeof fn === 'function' ? fn(cur.data) : fn;
  if (!next || next === cur.data) return;
  shared.state = { ...cur, data: syncPageMirrors(autoPromote(syncFolderHubs(syncLinkedBoards(cur.data, next)))) };
  emit();
  scheduleSave();
  // tirou um cadeado (ou moveu a nota para fora da pasta trancada): o texto volta a abrir
  if (shared.state.data.notes.some((n) => n._locked && n.enc && hasKey(n.enc.lock))) setTimeout(() => openAvailable().catch(() => {}), 0);
};

// Ctrl+Z / Ctrl+Y global devolveu os neurônios: recarrega e avisa os editores abertos
if (typeof window !== 'undefined') {
  window.addEventListener('rpg-undo-restore', (e) => {
    const keys = (e.detail && e.detail.keys) || [];
    if (!shared.pid || !keys.includes(profileKey(STORAGE_KEY, shared.pid))) return;
    clearTimeout(shared.saveTimer);
    shared.saveTimer = null;
    shared.rev += 1;
    shared.state = { data: load(shared.pid), saveError: false, rev: shared.rev };
    emit();
    openAvailable().catch(() => {});
  });
  // Antes de fechar, grava o que ainda estava esperando
  window.addEventListener('beforeunload', () => {
    if (shared.saveTimer) flushSave();
  });
}

const nowIso = () => new Date().toISOString();
const randomColor = () => TAG_COLORS[Math.floor(Math.random() * TAG_COLORS.length)];

// ---------- Ações (iguais para quem usar o store) ----------
const actions = {
  addNote: (fields = {}) => {
    const now = nowIso();
    const asNeuron = fields.isNeuron !== false;
    const note = {
      id: uid(),
      title: (fields.title || '').trim() || (asNeuron ? tx('Novo neurônio') : tx('Nova nota')),
      tags: fields.tags || [],
      content: fields.content || '',
      // Cada neurônio novo nasce com uma cor aleatória da paleta
      color: fields.color || randomColor(),
      createdAt: now,
      updatedAt: now,
      x: fields.x,
      y: fields.y,
      ...(asNeuron ? {} : { isNeuron: false }),
      ...(fields.folderId ? { folderId: fields.folderId } : {}),
      ...(fields.emoji ? { emoji: fields.emoji } : {}),
      ...(fields.presetId ? { presetId: fields.presetId } : {}),
      ...(typeof fields.order === 'number' ? { order: fields.order } : {})
    };
    setData((d) => ({ ...d, notes: [...d.notes, note] }));
    return note;
  },

  updateNote: (id, fields) =>
    setData((d) => ({
      ...d,
      notes: d.notes.map((n) => (n.id === id ? { ...n, ...fields, updatedAt: nowIso() } : n))
    })),

  /** o mesmo gráfico em outras notas e páginas: todas ficam com a versão nova */
  syncChart: (model, except) => setData((d) => {
    const notes = syncInNotes(d.notes, model, except, cleanHtml, nowIso());
    return notes.every((n, i) => n === d.notes[i]) ? d : { ...d, notes };
  }),

  adoptChart: (c, model) => setData((d) => ({ ...d, notes: adoptInNotes(d.notes, c, model) })),

  // Neurônio ↔ só nota
  setNeuron: (id, on) =>
    setData((d) => ({
      ...d,
      notes: d.notes.map((n) => {
        if (n.id !== id) return n;
        const copy = { ...n, updatedAt: nowIso() };
        if (on) {
          delete copy.isNeuron;
          delete copy.keepNote;
        } else {
          copy.isNeuron = false;
          copy.keepNote = true;
        }
        return copy;
      })
    })),

  // Posições do mapa (sem mexer na data de edição)
  savePositions: (positions) =>
    setData((d) => ({
      ...d,
      notes: d.notes.map((n) => (positions[n.id] ? { ...n, x: positions[n.id].x, y: positions[n.id].y } : n))
    })),

  deleteNote: (id) => {
    const removed = getSnapshot().data.notes.find((n) => n.id === id) || null;
    setData((d) => ({ ...d, notes: d.notes.filter((n) => n.id !== id) }));
    return removed;
  },

  // ---------- Páginas (+Pag) ----------
  addPage: (noteId, fields = {}) => {
    const now = nowIso();
    const page = {
      id: `pg_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      title: (fields.title || '').trim() || tx('Nova página'),
      content: fields.content || '',
      createdAt: now,
      updatedAt: now
    };
    setData((d) => ({
      ...d,
      notes: d.notes.map((n) => (n.id === noteId ? { ...n, pages: { ...(n.pages || {}), [page.id]: page }, updatedAt: now } : n))
    }));
    return page;
  },

  updatePage: (noteId, pageId, fields) => {
    const now = nowIso();
    setData((d) => ({
      ...d,
      notes: d.notes.map((n) => {
        if (n.id !== noteId || !n.pages || !n.pages[pageId]) return n;
        return { ...n, updatedAt: now, pages: { ...n.pages, [pageId]: { ...n.pages[pageId], ...fields, updatedAt: now } } };
      })
    }));
  },

  /** Exclui uma página (e as páginas que estão dentro dela) e tira as marcas +Pag do texto. */
  deletePage: (noteId, pageId) => {
    const owner = getSnapshot().data.notes.find((n) => n.id === noteId);
    if (!owner || !owner.pages || !owner.pages[pageId]) return;
    const gone = new Set([pageId]);
    const walk = (html) =>
      pagesIn(html).forEach((pid) => {
        if (gone.has(pid) || !owner.pages[pid]) return;
        gone.add(pid);
        walk(owner.pages[pid].content);
      });
    walk(owner.pages[pageId].content);
    const strip = (html) =>
      [...gone].reduce((h, pid) => h.replace(new RegExp(`<a\\b[^>]*data-page="${pid}"[^>]*>[\\s\\S]*?</a>(&nbsp;)?`, 'g'), ''), html || '');
    const now = nowIso();
    setData((d) => ({
      ...d,
      notes: d.notes.map((n) => {
        if (n.id !== noteId) return n;
        const pages = {};
        Object.values(n.pages || {}).forEach((p) => {
          if (!gone.has(p.id)) pages[p.id] = { ...p, content: strip(p.content) };
        });
        return { ...n, content: strip(n.content), pages, updatedAt: now };
      })
    }));
  },

  /**
   * Ligar uma página com [[ ]]: ela vira um neurônio de verdade (aparece no
   * mapa). Leva junto as páginas que estão dentro dela, e as marcas +Pag que
   * apontavam para ela viram ligações [[ ]].
   */
  promotePage: (noteId, pageId) => {
    const owner = getSnapshot().data.notes.find((n) => n.id === noteId);
    const page = owner && owner.pages && owner.pages[pageId];
    if (!page) return null;
    const moved = new Set();
    const walk = (html) =>
      pagesIn(html).forEach((pid) => {
        if (pid === pageId || moved.has(pid) || !owner.pages[pid]) return;
        moved.add(pid);
        walk(owner.pages[pid].content);
      });
    walk(page.content);
    const now = nowIso();
    const neuron = {
      id: uid(),
      title: page.title || tx('Nova página'),
      tags: [],
      content: page.content || '',
      pages: Object.fromEntries([...moved].map((pid) => [pid, owner.pages[pid]])),
      color: randomColor(),
      createdAt: page.createdAt || now,
      updatedAt: now,
      x: typeof owner.x === 'number' ? owner.x + 90 : undefined,
      y: typeof owner.y === 'number' ? owner.y + 40 : undefined,
      ...(owner.folderId ? { folderId: owner.folderId } : {})
    };
    const re = new RegExp(`<a\\b[^>]*data-page="${pageId}"[^>]*>[\\s\\S]*?</a>`, 'g');
    const swap = (html) => (html || '').replace(re, wikilinkHtml(neuron));
    setData((d) => ({
      ...d,
      notes: [
        ...d.notes.map((n) => {
          if (n.id !== noteId) return n;
          const pages = {};
          Object.values(n.pages || {}).forEach((p) => {
            if (p.id === pageId || moved.has(p.id)) return;
            pages[p.id] = { ...p, content: swap(p.content) };
          });
          return { ...n, content: swap(n.content), pages, promoted: { ...(n.promoted || {}), [pageId]: neuron.id }, updatedAt: now };
        }),
        neuron
      ]
    }));
    return neuron;
  },

  /**
   * Botão "Virar neurônio" da página: ela CONTINUA sendo página dentro da nota,
   * e ganha um neurônio no mapa (ligado à nota dona). Abrir o neurônio abre a página.
   */
  pageToMap: (noteId, pageId) => {
    const d0 = getSnapshot().data;
    const owner = d0.notes.find((n) => n.id === noteId);
    const page = owner && owner.pages && owner.pages[pageId];
    if (!page) return null;
    const had = pageMirrorOf(d0.notes, noteId, pageId);
    if (had) return had;
    const now = nowIso();
    const mirror = {
      id: uid(),
      title: page.title || tx('Página sem título'),
      tags: [],
      content: '',
      links: [noteId],
      pageOf: { noteId, pageId },
      color: randomColor(),
      createdAt: now,
      updatedAt: now,
      x: typeof owner.x === 'number' ? owner.x + 90 : undefined,
      y: typeof owner.y === 'number' ? owner.y + 40 : undefined,
      ...(page.emoji ? { emoji: page.emoji } : {}),
      ...(owner.folderId ? { folderId: owner.folderId } : {})
    };
    setData((d) => ({ ...d, notes: [...d.notes, mirror] }));
    return mirror;
  },
  /** Tira a página do mapa (ela continua dentro da nota). */
  pageOffMap: (noteId, pageId) =>
    setData((d) => ({ ...d, notes: d.notes.filter((n) => !(n.pageOf && n.pageOf.noteId === noteId && n.pageOf.pageId === pageId)) })),

  // Exclui vários de uma vez (seleção no mapa); devolve os excluídos
  deleteNotes: (ids) => {
    const set = new Set(ids);
    const removed = getSnapshot().data.notes.filter((n) => set.has(n.id));
    setData((d) => ({ ...d, notes: d.notes.filter((n) => !set.has(n.id)) }));
    return removed;
  },

  restoreNotes: (list) => {
    if (!list || !list.length) return;
    setData((d) => {
      const have = new Set(d.notes.map((n) => n.id));
      return { ...d, notes: [...d.notes, ...list.filter((n) => !have.has(n.id))] };
    });
  },

  restoreNote: (note) => {
    if (!note) return;
    setData((d) => (d.notes.some((n) => n.id === note.id) ? d : { ...d, notes: [...d.notes, note] }));
  },

  setView: (fields) => setData((d) => ({ ...d, view: { ...d.view, ...fields } })),

  // Cor de uma tag (null volta para a cor automática)
  setTagColor: (tag, color) =>
    setData((d) => {
      const tagColors = { ...((d.view && d.view.tagColors) || {}) };
      if (color) tagColors[tag] = color;
      else delete tagColors[tag];
      return { ...d, view: { ...d.view, tagColors } };
    }),

  // ---------- Pastas do editor de notas (com hierarquia) ----------
  addFolder: (name, parentId = null) => {
    const folder = { id: `fd_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: (name || '').trim() || 'Nova pasta', parentId: parentId || null, createdAt: nowIso() };
    setData((d) => ({ ...d, folders: [...(d.folders || []), folder] }));
    return folder;
  },
  /** Pasta vira neurônio: aparece no mapa ligada às notas de dentro. */
  folderToNeuron: (id) => {
    const folder = (getSnapshot().data.folders || []).find((f) => f.id === id);
    if (!folder) return null;
    const existing = folder.neuronId && getSnapshot().data.notes.find((n) => n.id === folder.neuronId);
    if (existing) return existing;
    const now = nowIso();
    const hub = {
      id: uid(),
      title: folder.name || tx('Pasta'),
      tags: [],
      content: `<p>Neurônio da pasta <b>${escapeHtml(folder.name || 'Pasta')}</b>. As notas dela:</p><ul class="nr-hub-list"></ul><p><br></p>`,
      color: randomColor(),
      emoji: folder.emoji || '📁',
      folderId: folder.id,
      hubOf: folder.id,
      createdAt: now,
      updatedAt: now
    };
    setData((d) => ({
      ...d,
      notes: [...d.notes, hub],
      folders: (d.folders || []).map((f) => (f.id === id ? { ...f, neuronId: hub.id } : f))
    }));
    return hub;
  },
  /** Desfaz: tira o neurônio da pasta (as notas continuam). */
  folderUnNeuron: (id) =>
    setData((d) => {
      const folder = (d.folders || []).find((f) => f.id === id);
      if (!folder || !folder.neuronId) return d;
      return {
        ...d,
        notes: d.notes.filter((n) => n.id !== folder.neuronId),
        folders: d.folders.map((f) => (f.id === id ? { ...f, neuronId: null } : f))
      };
    }),
  renameFolder: (id, name) => {
    const clean = String(name || '').trim();
    if (!clean) return;
    setData((d) => ({ ...d, folders: (d.folders || []).map((f) => (f.id === id ? { ...f, name: clean.slice(0, 60) } : f)) }));
  },
  // Excluir a pasta não apaga nada: o que estava dentro sobe um nível
  deleteFolder: (id) =>
    setData((d) => {
      const folder = (d.folders || []).find((f) => f.id === id);
      if (!folder) return d;
      const up = folder.parentId || null;
      return {
        ...d,
        folders: (d.folders || []).filter((f) => f.id !== id).map((f) => (f.parentId === id ? { ...f, parentId: up } : f)),
        notes: d.notes.map((n) => (n.folderId === id ? { ...n, folderId: up } : n))
      };
    }),
  // Mover pasta para dentro de outra (sem deixar entrar nela mesma)
  moveFolder: (id, parentId) =>
    setData((d) => {
      const folders = d.folders || [];
      let p = parentId;
      while (p) {
        if (p === id) return d;
        p = (folders.find((f) => f.id === p) || {}).parentId;
      }
      return { ...d, folders: folders.map((f) => (f.id === id ? { ...f, parentId: parentId || null } : f)) };
    }),
  // Cor da pasta (e outros campos)
  updateFolder: (id, fields) =>
    setData((d) => ({ ...d, folders: (d.folders || []).map((f) => (f.id === id ? { ...f, ...fields } : f)) })),
  moveNote: (id, folderId) =>
    setData((d) => ({ ...d, notes: d.notes.map((n) => (n.id === id ? { ...n, folderId: folderId || null } : n)) })),

  // Arrastar: coloca a nota/pasta "id" dentro de "parentId" e grava a ordem
  // de todos os irmãos (orderedIds já vem na ordem final, com o próprio id).
  // Pastas e notas misturadas numa ordem só ("pos"), dentro da mesma pasta.
  // items = [{ kind, id }] já na ordem nova; o movido vai para parentId
  arrangeMixed: (kind, id, parentId, items) =>
    setData((d) => {
      const folders = d.folders || [];
      if (kind === 'folder') {
        let p = parentId;
        while (p) {
          if (p === id) return d; // não entra nela mesma
          p = (folders.find((f) => f.id === p) || {}).parentId;
        }
      }
      const pos = new Map(items.map((x, i) => [`${x.kind}:${x.id}`, i * 10]));
      return {
        ...d,
        folders: folders.map((f) => {
          const k = `folder:${f.id}`;
          if (kind === 'folder' && f.id === id) return { ...f, parentId: parentId || null, pos: pos.get(k) };
          return pos.has(k) ? { ...f, pos: pos.get(k) } : f;
        }),
        notes: d.notes.map((n) => {
          const k = `note:${n.id}`;
          if (kind === 'note' && n.id === id) return { ...n, folderId: parentId || null, pos: pos.get(k) };
          return pos.has(k) ? { ...n, pos: pos.get(k) } : n;
        })
      };
    }),

  arrange: (kind, id, parentId, orderedIds) =>
    setData((d) => {
      const pos = new Map(orderedIds.map((x, i) => [x, i * 10]));
      if (kind === 'folder') {
        const folders = d.folders || [];
        let p = parentId;
        while (p) {
          if (p === id) return d; // não entra nela mesma
          p = (folders.find((f) => f.id === p) || {}).parentId;
        }
        return {
          ...d,
          folders: folders.map((f) => {
            if (f.id === id) return { ...f, parentId: parentId || null, order: pos.get(f.id) };
            return pos.has(f.id) ? { ...f, order: pos.get(f.id) } : f;
          })
        };
      }
      return {
        ...d,
        notes: d.notes.map((n) => {
          if (n.id === id) return { ...n, folderId: parentId || null, order: pos.get(n.id) };
          return pos.has(n.id) ? { ...n, order: pos.get(n.id) } : n;
        })
      };
    }),

  // ---------- Pressets: modelos de nota com pasta, título e texto prontos ----------
  savePreset: (preset) => {
    const p = { ...preset, id: preset.id || `ps_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}` };
    setData((d) => {
      const list = d.presets || [];
      const has = list.some((x) => x.id === p.id);
      return { ...d, presets: has ? list.map((x) => (x.id === p.id ? p : x)) : [...list, p] };
    });
    return p;
  },
  deletePreset: (id) => setData((d) => ({ ...d, presets: (d.presets || []).filter((x) => x.id !== id) })),

  // ---------- Kanban: quadros com grupos (colunas) e cartões (= notas) ----------
  // boards: [{ id, title, layout: 'board' | 'gallery', groups: [{ id, name, color }],
  //            cards: [{ noteId, groupId }] (a ordem da lista é a ordem na coluna) }]
  setBoards: (fn) => setData((d) => ({ ...d, boards: fn(d.boards || []) })),
  // Pastas de quadros (abas no topo do Kanban): [{ id, name }]; o quadro guarda folderId
  setBoardFolders: (fn) => setData((d) => ({ ...d, boardFolders: fn(d.boardFolders || []) })),
  // Filtros de quadros (botão F): [{ id, name }]; o quadro guarda filterIds: [id]
  setBoardFilters: (fn) => setData((d) => ({ ...d, boardFilters: fn(d.boardFilters || []) })),
  // Pressets de quadro novo (engrenagem do ＋ Novo quadro): [{ id, name, boardTitle, groups: [nome] }]
  setBoardPresets: (fn) => setData((d) => ({ ...d, boardPresets: fn(d.boardPresets || []) })),
  setBoardPresetId: (id) => setData((d) => ({ ...d, boardPresetId: id || null }))
};
/** As mesmas ações, para quem está fora do React (ex.: 💭 balão de pensamentos). */
export const neuroniosActions = actions;

// =========================================================
// HOOK (mesma interface de antes, agora com dados compartilhados)
// =========================================================
export function useNeuronios() {
  useActiveProfileId(); // trocar de perfil carrega os dados dele
  const state = useSyncExternalStore(subscribe, getSnapshot);
  const { data } = state;

  const notes = data.notes;
  // tagColor() lê as cores escolhidas para as tags
  syncTagOverrides(data.view && data.view.tagColors);
  const byId = useMemo(() => new Map(notes.map((n) => [n.id, n])), [notes]);

  // Tags com contagem
  const tags = useMemo(() => {
    const count = new Map();
    notes.forEach((n) => (n.tags || []).forEach((t) => count.set(t, (count.get(t) || 0) + 1)));
    return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([tag, n]) => ({ tag, count: n }));
  }, [notes]);

  // Ligações (sem repetir A-B / B-A) e quem cita cada neurônio
  const { links, backlinks } = useMemo(() => {
    const seen = new Set();
    const list = [];
    const back = new Map();
    notes.forEach((n) => {
      noteLinks(n).forEach((target) => {
        if (!byId.has(target) || target === n.id) return;
        if (!back.has(target)) back.set(target, new Set());
        back.get(target).add(n.id);
        const key = [n.id, target].sort().join('|');
        if (seen.has(key)) return;
        seen.add(key);
        list.push({ source: n.id, target });
      });
    });
    return { links: list, backlinks: back };
  }, [notes, byId]);

  return {
    notes,
    byId,
    tags,
    links,
    backlinks,
    folders: data.folders || [],
    presets: data.presets || [],
    boards: data.boards || [],
    boardFolders: data.boardFolders || [],
    boardFilters: data.boardFilters || [],
    boardPresets: data.boardPresets || [],
    boardPresetId: data.boardPresetId || null,
    view: data.view,
    rev: state.rev,
    saveError: state.saveError,
    ...actions
  };
}
