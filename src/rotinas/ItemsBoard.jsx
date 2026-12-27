// =========================================================
// PARTE DA ROTINA EM KANBAN: arrastar cada atividade entre
// (também em dia que não é da rotina, contando ou não como hora extra)
//   Outros dias · A fazer · Em andamento · Concluídas · Não fiz
// Vale para hoje. "Outros dias" tira (ou traz) a atividade só do dia de hoje.
// Mouse: arrasta na hora. Toque: segurar um instante e arrastar.
// =========================================================
import React, { useRef, useState } from 'react';
import { tx } from '../i18n/index.jsx';
import Emo from '../shared/Emo.jsx';
import RtIcon from './RtIcon.jsx';
import TimePick from './TimePick.jsx';
import { itemInfo } from './rotinasItems.js';
import { itemWhen, routineDay } from './rotinasStore.js';

export const COLS = [
  ['off', 'Outros dias', '#94a3b8'],
  ['todo', 'A fazer', '#38bdf8'],
  ['doing', 'Em andamento', '#fbbf24'],
  ['done', 'Concluídas', '#22c55e'],
  ['no', 'Não fiz', '#f87171']
];

const MAX = 5; // atividades à mostra por coluna (a setinha mostra todas)

export default function ItemsBoard({ r, src, dayOff, columnOf, isAuto, onMove, onPatch, onRemove, renderLinks, overtime = null }) {
  const [drag, setDrag] = useState(null); // { id, col, before } — onde vai cair
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(() => new Set()); // colunas mostrando todas
  const root = useRef(null);
  const cards = r.items.map((it) => ({ it, info: itemInfo(it, src, routineDay(r)), col: columnOf(it) }));

  const start = (e, it) => {
    if (e.button !== 0 || isAuto(it) || e.target.closest('button, input, select, a, .rt-links, .rt-pomo-slot')) return;
    const card = e.currentTarget;
    const touch = e.pointerType !== 'mouse';
    const from = { x: e.clientX, y: e.clientY };
    let live = false;
    let drop = null;
    let timer = 0;
    let roll = 0; // rola as colunas quando o cartão encosta na borda (celular)
    let at = from;
    const board = root.current;
    const scroll0 = board.scrollLeft;
    const scrollMax = board.scrollWidth - board.clientWidth;
    const lift = () => {
      live = true;
      roll = setInterval(() => {
        const b = board.getBoundingClientRect();
        const step = at.x > b.right - 36 ? 9 : at.x < b.left + 36 ? -9 : 0;
        const was = board.scrollLeft;
        if (step) board.scrollLeft = Math.max(0, Math.min(scrollMax, was + step));
        if (board.scrollLeft !== was) place(at.x, at.y);
      }, 16);
      card.classList.add('is-moving');
      document.body.classList.add('lp-reordering');
    };
    const place = (x, y) => {
      at = { x, y };
      card.style.transform = `translate(${x - from.x + board.scrollLeft - scroll0}px, ${y - from.y}px) rotate(1.5deg)`;
      const under = document.elementFromPoint(x, y);
      const col = under && under.closest('.rt-kb-col');
      if (!col || !root.current.contains(col)) {
        drop = null;
        setDrag(null);
        return;
      }
      // antes de qual cartão desta coluna?
      const next = [...col.querySelectorAll('.rt-kb-card')].find((c) => {
        const b = c.getBoundingClientRect();
        return c !== card && y < b.top + b.height / 2;
      });
      drop = { id: it.id, col: col.dataset.col, before: next ? next.dataset.id : null };
      setDrag(drop);
      // soltou no fim de uma coluna recolhida: entra antes da última à mostra (senão sumiria entre as escondidas)
      if (!next && col.dataset.more) {
        const shown = [...col.querySelectorAll('.rt-kb-card')].filter((c) => c !== card);
        drop = { ...drop, before: shown.length ? shown[shown.length - 1].dataset.id : null };
      }
    };
    const move = (ev) => {
      const far = Math.hypot(ev.clientX - from.x, ev.clientY - from.y);
      if (!live) {
        if (touch && far > 8) end(); // mexeu antes de segurar: é rolagem
        else if (!touch && far > 5) lift();
        if (!live) return;
      }
      ev.preventDefault();
      place(ev.clientX, ev.clientY);
    };
    const block = (ev) => live && ev.preventDefault();
    const end = () => {
      clearTimeout(timer);
      clearInterval(roll);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('touchmove', block);
      window.removeEventListener('keydown', esc, true);
      card.style.transform = '';
      card.classList.remove('is-moving');
      document.body.classList.remove('lp-reordering');
      setDrag(null);
    };
    const up = () => {
      const to = live ? drop : null;
      end();
      if (to) onMove(it, to.col, to.before);
    };
    const esc = (ev) => {
      if (ev.key !== 'Escape' || !live) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      end();
    };
    if (touch) timer = setTimeout(lift, 280);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', end);
    window.addEventListener('touchmove', block, { passive: false });
    window.addEventListener('keydown', esc, true);
  };

  return (
    <>
    <div className="rt-kb" ref={root}>
      {COLS.map(([col, name, color]) => {
        const list = cards.filter((c) => c.col === col);
        const target = drag && drag.col === col;
        const all = open.has(col);
        const hidden = all ? 0 : Math.max(0, list.length - MAX);
        return (
          <section key={col} className={`rt-kb-col ${target ? 'is-over' : ''}`} data-col={col} data-more={!all && list.length >= MAX ? '1' : undefined} style={{ '--kc': color }}>
            <header>
              <i />
              <b>{tx(name)}</b>
              <small>{list.length}</small>
            </header>
            <div className="rt-kb-cards">
              {(hidden ? list.slice(0, MAX) : list).map(({ it, info }) => {
                const auto = isAuto(it);
                return (
                  <article
                    key={it.id}
                    data-id={it.id}
                    className={`rt-kb-card ${target && drag.before === it.id && drag.id !== it.id ? 'drop-before' : ''} ${auto ? 'is-auto' : ''} ${info.missing ? 'is-missing' : ''}`}
                    onPointerDown={(e) => start(e, it)}
                    title={auto ? tx('Concluída pela ligação (hábito, tarefa…): desmarque lá para mudar') : tx('Arraste para outra coluna')}
                  >
                    <div className="rt-kb-top">
                      <span className="rt-kb-ico">{info.icon ? <Emo value={info.icon} /> : <RtIcon name={it.type} size={14} />}</span>
                      {editing === it.id ? (
                        <input
                          autoFocus
                          defaultValue={info.label}
                          aria-label={tx('Nome da atividade')}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') e.currentTarget.blur();
                            if (e.key === 'Escape') {
                              e.stopPropagation();
                              e.currentTarget.value = info.label;
                              e.currentTarget.blur();
                            }
                          }}
                          onBlur={(e) => {
                            const v = e.currentTarget.value.trim();
                            setEditing(null);
                            if (v === info.label) return;
                            if (it.type !== 'activity') onPatch(it.id, { name: v || null });
                            else if (v) onPatch(it.id, { label: v });
                          }}
                        />
                      ) : (
                        <b onDoubleClick={() => setEditing(it.id)} title={tx('Duas vezes para mudar o nome')}>
                          {info.label || tx('Sem nome')}
                        </b>
                      )}
                      <button type="button" className="rt-kb-x" onClick={() => onRemove(it.id)} title={tx('Tirar da rotina')} aria-label={tx('Tirar da rotina')}>
                        <RtIcon name="x" size={11} />
                      </button>
                    </div>
                    {col === 'off' && <small className="rt-kb-when">{tx(itemWhen(it))}</small>}
                    <div className="rt-kb-foot">
                      {renderLinks(it)}
                      <TimePick optional iconOnly label={tx('Horário da atividade')} value={it.time || ''} onChange={(v) => onPatch(it.id, { time: v })} title={tx('Horário (opcional): o Chefe avisa quando chegar')} />
                    </div>
                  </article>
                );
              })}
              {target && !drag.before && <span className="rt-kb-end" />}
              {!list.length && !target && <p>{col === 'off' ? tx('Solte aqui para tirar de hoje') : tx('Solte aqui')}</p>}
            </div>
            {list.length > MAX && (
              <button
                type="button"
                className="rt-kb-more"
                aria-expanded={all}
                title={all ? tx('Mostrar só {n}', { n: MAX }) : tx('Mostrar todas ({n})', { n: list.length })}
                onClick={() =>
                  setOpen((old) => {
                    const next = new Set(old);
                    if (!next.delete(col)) next.add(col);
                    return next;
                  })
                }
              >
                <RtIcon name={all ? 'chevUp' : 'chevDown'} size={14} /> {all ? tx('Mostrar menos') : tx('+{n}', { n: hidden })}
              </button>
            )}
          </section>
        );
      })}
    </div>
      {(dayOff || overtime) && (
        <div className="rt-kb-off">
          {dayOff && <span>{tx('Hoje não é dia desta rotina, mas você pode trabalhar nela: arraste as atividades de “Outros dias”. Nada é cobrado.')}</span>}
          {overtime}
        </div>
      )}
    </>
  );
}
