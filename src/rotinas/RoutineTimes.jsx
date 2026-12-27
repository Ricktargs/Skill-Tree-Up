// =========================================================
// ⏱️ TEMPOS SALVOS DA ROTINA (aba "Rotina" do Pomodoro)
// Tempos com nome ("Foco 50min", "Bloco longo 1h30"…) para usar ao ligar
// um Pomodoro numa atividade da rotina ("você tem X para finalizar").
// =========================================================
import React, { useState, useSyncExternalStore } from 'react';
import { tx } from '../i18n/index.jsx';
import RtIcon from './RtIcon.jsx';
import { ALARM_SOUNDS, soundLabel } from '../atualizacao2_0/Update_2.js';
import './rotinas.css';

const KEY = 'orbe-rt-times-v1';
const START = [
  { id: 't25', label: 'Foco curto', minutes: 25 },
  { id: 't50', label: 'Foco', minutes: 50 },
  { id: 't90', label: 'Bloco longo', minutes: 90 }
];
const read = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    return Array.isArray(v) ? v.filter((x) => x && x.id && x.minutes > 0) : START;
  } catch {
    return START;
  }
};
// som do alarme dos Pomodoros de rotina ('' = o mesmo do Pomodoro principal)
const ALARM_KEY = 'orbe-rt-alarm-v1';
const readAlarm = () => {
  try {
    const v = JSON.parse(localStorage.getItem(ALARM_KEY) || '""');
    return ALARM_SOUNDS.some((s) => s.value === v) ? v : '';
  } catch {
    return '';
  }
};
let alarm = readAlarm();
export const routineAlarm = () => alarm;
const saveAlarm = (v) => {
  alarm = v;
  try {
    localStorage.setItem(ALARM_KEY, JSON.stringify(v));
  } catch {
    /* só não lembra */
  }
  listeners.forEach((l) => l());
};
let times = read();
const listeners = new Set();
const save = (next) => {
  times = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(times));
  } catch {
    /* só não lembra */
  }
  listeners.forEach((l) => l());
};
if (typeof window !== 'undefined') {
  // desfazer/refazer (Ctrl+Z) e outras janelas
  const reload = (keys) => {
    if (!keys.includes(KEY) && !keys.includes(ALARM_KEY)) return;
    times = read();
    alarm = readAlarm();
    listeners.forEach((l) => l());
  };
  window.addEventListener('rpg-undo-restore', (e) => reload((e.detail && e.detail.keys) || []));
  window.addEventListener('orbe-remote-change', (e) => reload([e.detail && e.detail.key]));
}
export const useRoutineTimes = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => times
  );
const useRoutineAlarm = () =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, routineAlarm);
export const fmtTimeLabel = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m}min`);

/** a aba "Rotina" do Pomodoro */
export default function RoutineTimesTab({ click, mainSound = 'clock', testSound, onAlarm }) {
  const list = useRoutineTimes();
  const sound = useRoutineAlarm();
  const [label, setLabel] = useState('');
  const [h, setH] = useState(0);
  const [m, setM] = useState(30);
  const total = Math.max(0, Math.round(Number(h) || 0) * 60 + Math.round(Number(m) || 0));
  const add = () => {
    if (total <= 0) return;
    if (click) click();
    save([...list, { id: `t${Date.now().toString(36)}`, label: label.trim() || fmtTimeLabel(total), minutes: Math.min(600, total) }]);
    setLabel('');
  };
  const upd = (id, patch) => save(list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  return (
    <div className="rt-times-tab">
      <p className="rt-times-hint">
        {tx('Tempos salvos para as suas rotinas: ao ligar um Pomodoro numa atividade, escolha um deles (“você tem X para finalizar”).')}
      </p>
      {/* som do alarme: vale para todo Pomodoro ligado a uma atividade */}
      <div className="rt-times-alarm">
        <RtIcon name="bell" size={16} />
        <label htmlFor="rt-alarm-sound">{tx('Som do alarme')}</label>
        <select
          id="rt-alarm-sound"
          value={sound}
          onChange={(e) => {
            const v = e.target.value;
            saveAlarm(v);
            if (testSound) testSound(v || mainSound);
            if (onAlarm) onAlarm(v || mainSound);
          }}
        >
          <option value="">{tx('O mesmo do Pomodoro')}</option>
          {ALARM_SOUNDS.map((s) => (
            <option key={s.value} value={s.value}>
              {soundLabel(s.label, tx)}
            </option>
          ))}
        </select>
        <button type="button" className="rt-icon-btn" onClick={() => testSound && testSound(sound || mainSound)} title={tx('Testar som')} aria-label={tx('Testar som')}>
          <RtIcon name="play" />
        </button>
      </div>
      <div className="rt-times-list">
        {list.length === 0 && <p className="rt-muted">{tx('Nenhum tempo salvo ainda.')}</p>}
        {list.map((x) => (
          <div key={x.id} className="rt-times-row">
            <RtIcon name="pomodoro" size={15} />
            <input className="rt-times-name" value={x.label} onChange={(e) => upd(x.id, { label: e.target.value })} aria-label={tx('Nome do tempo')} />
            <input
              className="rt-times-min"
              type="number"
              min={1}
              max={600}
              value={x.minutes}
              onChange={(e) => upd(x.id, { minutes: Math.max(1, Math.min(600, Math.round(Number(e.target.value)) || 1)) })}
              aria-label={tx('Minutos')}
            />
            <small>{tx('min')}</small>
            <em>{fmtTimeLabel(x.minutes)}</em>
            <button
              type="button"
              className="rt-icon-btn danger"
              onClick={() => {
                if (click) click();
                save(list.filter((y) => y.id !== x.id));
              }}
              title={tx('Excluir este tempo')}
            >
              <RtIcon name="trash" />
            </button>
          </div>
        ))}
      </div>
      <form
        className="rt-times-add"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={tx('Nome (ex.: Estudo focado)')} />
        <input type="number" min={0} max={10} value={h} onChange={(e) => setH(e.target.value)} aria-label={tx('Horas')} />
        <small>h</small>
        <input type="number" min={0} max={59} value={m} onChange={(e) => setM(e.target.value)} aria-label={tx('Minutos')} />
        <small>{tx('min')}</small>
        <button type="submit" className="rt-btn primary" disabled={total <= 0}>
          <RtIcon name="plus" /> {tx('Salvar')}
        </button>
      </form>
    </div>
  );
}
