// =========================================================
// PARTE DA ROTINA · LISTA: o jeito simples de editar as atividades
// Uma linha por atividade: arrastar, ícone, nome, dias da semana,
// horário e tirar. Enter no nome vai para a próxima.
// =========================================================
import React from 'react';
import { tx } from '../i18n/index.jsx';
import Emo, { IconPickButton } from '../shared/Emo.jsx';
import { startLongPressReorder } from '../shared/longPressReorder.js';
import RtIcon from './RtIcon.jsx';
import TimePick from './TimePick.jsx';
import { itemInfo } from './rotinasItems.js';
import { routineDay } from './rotinasStore.js';

const DAYS = [[1, 'S', 'Segunda'], [2, 'T', 'Terça'], [3, 'Q', 'Quarta'], [4, 'Q', 'Quinta'], [5, 'S', 'Sexta'], [6, 'S', 'Sábado'], [0, 'D', 'Domingo']];

export default function ItemsList({ r, src, click, playSound, onPatch, onRemove, onMove }) {
  if (!r.items.length) return <p className="rt-muted">{tx('Nenhuma atividade ainda. Escreva a primeira embaixo.')}</p>;
  const toggleDay = (it, d) => {
    click();
    const cur = Array.isArray(it.wdays) ? it.wdays : r.days;
    const next = cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d];
    // todos os dias da rotina marcados = volta a ser "todo dia"
    onPatch(it.id, { wdays: r.days.every((x) => next.includes(x)) ? null : next.sort() });
  };
  return (
    <div className="rt-list">
      {r.items.map((it) => {
        const info = itemInfo(it, src, routineDay(r));
        const own = it.type === 'activity'; // escrita à mão: o nome é dela
        return (
          <div key={it.id} className={`rt-list-row ${info.missing ? 'is-missing' : ''}`} data-item-id={it.id}>
            <span
              className="rt-list-grip"
              title={tx('Arraste para mudar a ordem')}
              onPointerDown={(e) =>
                startLongPressReorder(e, {
                  itemSelector: '.rt-list .rt-list-row',
                  ignore: 'button, input',
                  delay: 0,
                  getKey: (el) => el.getAttribute('data-item-id'),
                  onMove
                })
              }
            >
              <RtIcon name="grip" size={14} />
            </span>
            <IconPickButton
              className="rt-list-ico"
              value={info.icon}
              title={tx('Trocar o ícone desta atividade')}
              playSound={playSound}
              onChange={(v) => onPatch(it.id, { emoji: v })}
              onReset={it.emoji ? () => onPatch(it.id, { emoji: null }) : null}
              resetLabel={tx('Ícone original')}
            >
              {info.icon ? <Emo value={info.icon} /> : <RtIcon name={it.type} />}
            </IconPickButton>
            <input
              className="rt-list-name"
              value={own ? it.label : it.name != null ? it.name : info.linkLabel}
              placeholder={own ? tx('Atividade') : info.linkLabel}
              onChange={(e) => onPatch(it.id, own ? { label: e.target.value } : { name: e.target.value })}
              onBlur={(e) => !own && !e.target.value.trim() && onPatch(it.id, { name: null })}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                const next = e.currentTarget.closest('.rt-list-row').nextElementSibling;
                if (next) next.querySelector('.rt-list-name').focus();
                else e.currentTarget.blur();
              }}
              aria-label={tx('Nome da atividade')}
            />
            <span className="rt-list-days">
              {DAYS.map(([d, l, name]) => {
                const off = !r.days.includes(d);
                const on = !off && (!Array.isArray(it.wdays) || it.wdays.includes(d));
                return (
                  <button key={d} type="button" className={on ? 'on' : ''} aria-pressed={on} disabled={off} onClick={() => toggleDay(it, d)} title={off ? `${tx(name)}: ${tx('folga da rotina')}` : tx(name)}>
                    {tx(l)}
                  </button>
                );
              })}
            </span>
            <TimePick className="rt-list-time" optional iconOnly label={tx('Horário da atividade')} value={it.time || ''} onChange={(v) => onPatch(it.id, { time: v })} title={tx('Horário (opcional): o Chefe avisa quando chegar')} />
            <button type="button" className="rt-icon-btn danger" onClick={() => onRemove(it.id)} title={tx('Tirar da rotina')} aria-label={tx('Tirar da rotina')}>
              <RtIcon name="x" size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
