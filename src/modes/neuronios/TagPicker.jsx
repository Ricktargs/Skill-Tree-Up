// =========================================================
// "+ TAG" (igual ao "Ligações"): abre a lista das tags que já existem,
// coloridas e com quantas notas usam cada uma; clique põe/tira, e dá
// para criar uma tag nova digitando.
// =========================================================
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { tx } from '../../i18n/index.jsx';

const norm = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

export default function TagPicker({ allTags = [], value = [], colorOf, normalize, onAdd, onRemove }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const boxRef = useRef(null);
  const popRef = useRef(null);
  const btnRef = useRef(null);
  const inputRef = useRef(null);
  const [pos, setPos] = useState(null);

  useLayoutEffect(() => {
    if (!open) return undefined;
    const place = () => {
      const r = btnRef.current?.getBoundingClientRect();
      if (!r) return;
      const w = Math.min(300, window.innerWidth - 24);
      const left = Math.max(12, Math.min(r.left, window.innerWidth - w - 12));
      const below = window.innerHeight - r.bottom;
      const up = below < 340 && r.top > below;
      setPos({ left, width: w, ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }) });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    setTimeout(() => inputRef.current?.focus(), 30);
    const down = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target) && !(popRef.current && popRef.current.contains(e.target))) setOpen(false);
    };
    const key = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('keydown', key, true);
    };
  }, [open]);

  const mine = useMemo(() => new Set(value), [value]);
  const list = useMemo(() => {
    const nq = norm(q.trim().replace(/^#/, ''));
    const all = [...allTags];
    // tags desta nota que ninguém mais usa também aparecem
    value.forEach((t) => !all.some((x) => x.tag === t) && all.push({ tag: t, count: 1 }));
    return all
      .filter((x) => !nq || norm(x.tag).includes(nq))
      .sort((a, b) => (mine.has(b.tag) ? 1 : 0) - (mine.has(a.tag) ? 1 : 0) || b.count - a.count || a.tag.localeCompare(b.tag, 'pt-BR'));
  }, [allTags, value, q, mine]);
  const typed = normalize ? normalize(q) : q.trim();
  const exact = typed && list.some((x) => x.tag === typed);
  const toggle = (t) => (mine.has(t) ? onRemove(t) : onAdd(t));
  const create = () => {
    if (!typed) return;
    onAdd(typed);
    setQ('');
  };

  return (
    <span className="nr-links-picker nr-tag-picker" ref={boxRef}>
      <button ref={btnRef} type="button" className={`nr-links-btn ${open ? 'on' : ''}`} onClick={() => setOpen((v) => !v)} title={tx('Adicionar tags (as que já existem ou uma nova)')}>
        # tag
      </button>
      {open &&
        createPortal(
          <div ref={popRef} className="nr-links-pop nr-tag-pop" role="dialog" aria-label={tx('Tags')} style={pos ? { position: 'fixed', ...pos } : { visibility: 'hidden' }}>
            <div className="nr-links-head">
              <input
                ref={inputRef}
                className="nr-links-search"
                placeholder={tx('Buscar ou criar tag…')}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (typed && !exact) create();
                    else if (list[0]) toggle(list[0].tag);
                  }
                }}
              />
            </div>
            {typed && !exact && (
              <button type="button" className="nr-links-create" onClick={create}>
                <span className="nr-links-plus">＋</span>
                {tx('Criar tag')} <span className="nr-tag-chip" style={{ '--tag': colorOf(typed) }}>#{typed}</span>
                <kbd>Enter</kbd>
              </button>
            )}
            <div className="nr-links-list nr-tag-grid">
              {list.length === 0 && <p className="nr-links-empty">{allTags.length ? tx('Nenhuma tag encontrada.') : tx('Nenhuma tag ainda: digite para criar a primeira.')}</p>}
              {list.map((x) => {
                const on = mine.has(x.tag);
                return (
                  <button key={x.tag} type="button" className={`nr-tag-chip ${on ? 'on' : ''}`} style={{ '--tag': colorOf(x.tag) }} onClick={() => toggle(x.tag)} title={on ? tx('Tirar desta nota') : tx('Pôr nesta nota')}>
                    {on && <span className="nr-tag-ok">✓</span>}#{x.tag}
                    <small>{x.count}</small>
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </span>
  );
}
