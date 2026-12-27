import React, { useEffect, useMemo, useState } from 'react';
import { isNeuron, plainText, tagColor } from './store.js';
import { folderPaths } from './Presets.jsx';
import { unlockedWithin, useLocks } from '../../shared/locks.js';
import { tx } from '../../i18n/index.jsx';

// Notas com cadeado só aparecem na busca se foram desbloqueadas há no máximo 3 minutos
const LOCK_WINDOW = 3 * 60 * 1000;
// Todos os cadeados que protegem a nota: dela, das pastas acima, dos quadros do Kanban onde ela é cartão
const locksOf = (n, folders, boards, boardFolders) => {
  const ids = [];
  if (n.lock) ids.push(n.id);
  let cur = n.folderId;
  let guard = 0;
  while (cur && guard++ < 60) {
    const f = folders.find((x) => x.id === cur);
    if (!f) break;
    if (f.lock) ids.push(f.id);
    cur = f.parentId;
  }
  boards.forEach((b) => {
    if (!(b.cards || []).some((c) => c.noteId === n.id)) return;
    if (b.lock) ids.push(b.id);
    const bf = b.folderId && boardFolders.find((f) => f.id === b.folderId);
    if (bf && bf.lock) ids.push(bf.id);
  });
  if (n._locked) ids.push(`enc:${n.id}`);
  return ids;
};

// =========================================================
// BUSCA DOS NEURÔNIOS — ao clicar desce uma lista com notas e
// neurônios encontrados, mais os relacionados (ligados por [[ ]]).
// Neurônio abre no mapa; nota abre no editor de notas (✒️).
// =========================================================

const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

// Texto da nota com espaço entre parágrafos (para o trecho mostrado)
const textOf = (html) => plainText(String(html || '').replace(/></g, '> <'));

const snippetOf = (text, q) => {
  const t = text.replace(/\s+/g, ' ').trim();
  if (!t) return '';
  if (!q) return t.slice(0, 80);
  const i = norm(t).indexOf(q);
  if (i < 0) return t.slice(0, 80);
  const start = Math.max(0, i - 30);
  return `${start > 0 ? '…' : ''}${t.slice(start, i + q.length + 50)}`;
};

// Destaca o pedaço buscado (ignorando acentos)
function Marked({ text, q }) {
  if (!q) return text;
  const i = norm(text).indexOf(q);
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

export default function SearchBox({ inputRef, query, setQuery, store, onPickNeuron, onPickNote }) {
  const { notes, links, folders } = store;
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(0);
  const q = norm(query.trim());

  const paths = useMemo(() => new Map(folderPaths(folders).map((f) => [f.id, f.label])), [folders]);
  const neighbors = useMemo(() => {
    const m = new Map();
    const add = (a, b) => {
      if (!m.has(a)) m.set(a, new Set());
      m.get(a).add(b);
    };
    links.forEach((l) => {
      add(l.source, l.target);
      add(l.target, l.source);
    });
    return m;
  }, [links]);

  // Índice de busca: título, emoji, tags, pasta, texto da nota e TODAS as páginas
  // (título e texto), legendas e textos alternativos de fotos. Refeito só quando as notas mudam.
  const index = useMemo(
    () =>
      notes
        .filter((n) => !n.pageOf) // espelho de página: a página já é achada dentro da nota
        .map((n) => {
          const pages = Object.values(n.pages || {});
          const alts = (html) => [...String(html || '').matchAll(/\b(?:alt|title|data-caption)="([^"]*)"/g)].map((m) => m[1]).join(' ');
          const body = textOf(n.content);
          const pageTexts = pages.map((pg) => ({ pg, title: pg.title || '', text: textOf(pg.content) }));
          return {
            n,
            title: norm(n.title),
            tags: norm((n.tags || []).join(' ')),
            folder: norm(n.folderId ? paths.get(n.folderId) || '' : ''),
            body,
            bodyN: norm(`${body} ${alts(n.content)}`),
            pageTexts,
            pagesN: norm(pageTexts.map((x) => `${x.title} ${x.text} ${alts(x.pg.content)}`).join(' ')),
            all: ''
          };
        })
        .map((e) => ({ ...e, all: `${e.title} ${norm(e.n.emoji || '')} ${e.tags} ${e.folder} ${e.bodyN} ${e.pagesN}` })),
    [notes, paths]
  );

  // trancadas: some da busca quando passam os 3 minutos (confere de 15 em 15 s com a lista aberta)
  useLocks();
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!open) return undefined;
    const t = setInterval(() => setTick((x) => x + 1), 15000);
    return () => clearInterval(t);
  }, [open]);
  const { boards = [], boardFolders = [] } = store;
  const visible = (n) => locksOf(n, folders || [], boards, boardFolders).every((id) => unlockedWithin(id, LOCK_WINDOW));

  const sections = (() => {
    const recent = (a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    if (!q) return [{ title: tx('Recentes'), items: index.map((e) => e.n).filter(visible).sort(recent).slice(0, 8) }];
    // várias palavras: todas precisam aparecer (em qualquer parte da nota)
    const words = q.split(/\s+/).filter(Boolean);
    const scored = [];
    index.forEach((e) => {
      if (!words.every((w) => e.all.includes(w))) return;
      if (!visible(e.n)) return;
      let score = 5;
      let where = null;
      if (e.title.startsWith(q)) score = 0;
      else if (e.title.includes(q)) score = 1;
      else if (words.every((w) => e.title.includes(w))) score = 2;
      else if (e.tags.includes(q)) score = 3;
      else if (e.bodyN.includes(q)) score = 4;
      if (score >= 4) {
        // achou numa página: mostra qual
        const hit = e.pageTexts.find((x) => norm(`${x.title} ${x.text}`).includes(words[0]));
        if (hit && !e.bodyN.includes(words[0])) where = { page: hit.title || tx('Página sem título'), text: hit.text };
      }
      scored.push([score, { ...e.n, hitPage: where && where.page, hitText: where ? where.text : e.body }]);
    });
    scored.sort((a, b) => a[0] - b[0] || recent(a[1], b[1]));
    const found = scored.slice(0, 60).map(([, n]) => n);
    const foundIds = new Set(scored.map(([, n]) => n.id));
    const related = [];
    const seen = new Set();
    found.slice(0, 5).forEach((n) =>
      (neighbors.get(n.id) || []).forEach((id) => {
        if (foundIds.has(id) || seen.has(id)) return;
        seen.add(id);
        const r = store.byId.get(id);
        if (r && !r.pageOf && visible(r)) related.push({ ...r, via: n.title });
      })
    );
    const out = [{ title: tx('Encontrados ({length})', { length: scored.length }), items: found }];
    if (related.length) out.push({ title: tx('Relacionados'), items: related.slice(0, 6) });
    return out;
  })();

  const flat = sections.flatMap((s) => s.items);
  const current = Math.min(sel, Math.max(0, flat.length - 1));

  const pick = (n) => {
    if (!n) return;
    setOpen(false);
    inputRef.current?.blur();
    if (isNeuron(n)) onPickNeuron(n.id);
    else onPickNote(n.id);
  };

  let idx = -1;
  return (
    <div className="nr-search-wrap">
      <input
        ref={inputRef}
        className="search-input nr-search"
        placeholder={tx('Buscar neurônios e notas…  ( / ou Espaço )')}
        value={query}
        onFocus={() => {
          setOpen(true);
          setSel(0);
        }}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setSel(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setSel((s) => Math.min(flat.length - 1, s + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSel((s) => Math.max(0, s - 1));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            pick(flat[current]);
          }
        }}
        role="combobox"
        aria-expanded={open}
        aria-controls="nr-search-list"
        aria-autocomplete="list"
      />
      {open && (
        <div className="nr-search-drop" id="nr-search-list" role="listbox" onMouseDown={(e) => e.preventDefault()}>
          {flat.length === 0 && <div className="nr-sd-empty">{tx('Nada encontrado para “')}{query.trim()}”.</div>}
          {sections.map((s) =>
            s.items.length ? (
              <div className="nr-sd-section" key={s.title}>
                <div className="nr-sd-title">{s.title}</div>
                {s.items.map((n) => {
                  idx += 1;
                  const i = idx;
                  const neuron = isNeuron(n);
                  const folder = n.folderId && paths.get(n.folderId);
                  const snip = snippetOf(n.hitText != null ? n.hitText : textOf(n.content), q.split(/\s+/)[0] || q);
                  return (
                    <button
                      key={`${s.title}-${n.id}`}
                      type="button"
                      role="option"
                      aria-selected={i === current}
                      className={`nr-sd-item ${i === current ? 'on' : ''}`}
                      onMouseEnter={() => setSel(i)}
                      onClick={() => pick(n)}
                    >
                      <span className="nr-sd-ico">
                        {n.emoji ? (
                          n.emoji
                        ) : neuron ? (
                          <i className="nr-sd-dot" style={{ background: n.color || (n.tags?.[0] ? tagColor(n.tags[0]) : 'var(--foliage)') }} />
                        ) : (
                          '📝'
                        )}
                      </span>
                      <span className="nr-sd-main">
                        <span className="nr-sd-name">
                          <Marked text={n.title || tx('Sem título')} q={norm(n.title).includes(q) ? q : q.split(/\s+/)[0]} />
                        </span>
                        {(snip || folder || n.via || n.hitPage) && (
                          <small className="nr-sd-sub">
                            {n.via ? tx('ligado a “{via}”', { via: n.via }) : n.hitPage ? `📄 ${n.hitPage}` : folder ? `📁 ${folder}` : ''}
                            {(n.via || n.hitPage || folder) && snip ? ' · ' : ''}
                            {snip && <Marked text={snip} q={norm(snip).includes(q) ? q : q.split(/\s+/)[0]} />}
                          </small>
                        )}
                      </span>
                      <span className={`nr-sd-kind ${neuron ? 'is-neuron' : ''}`}>{neuron ? tx('🧠 Neurônio') : tx('📝 Nota')}</span>
                    </button>
                  );
                })}
              </div>
            ) : null
          )}
          <div className="nr-sd-foot">{tx('↑ ↓ escolher · Enter abre · neurônio abre no mapa, nota abre no editor ✒️')}</div>
        </div>
      )}
    </div>
  );
}
