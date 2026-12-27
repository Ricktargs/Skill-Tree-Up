// =========================================================
// ⏰ RELÓGIO (aba do Pomodoro): alarmes por horário
// Cada alarme: hora, nome, dias da semana (nenhum = toca uma vez) e som.
// Toca em qualquer modo do programa, com aviso flutuante (Parar / +5 min).
// Fica guardado no aparelho (vale para todos os perfis).
// =========================================================
import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { tx } from '../i18n/index.jsx';
import { ALARM_SOUNDS, getAlarmRepeatMs, playWebAudioAlarm, soundLabel, useDraggable } from './Update_2.js';
import { FloatShell, FloatMenu, setFloatScale } from '../shared/FloatShell.jsx';
import { canPopout, popOut, popIn, usePopped, usePopoutFeed, themeColors } from '../shared/popouts.js';
import './AlarmClock.css';

const KEY = 'orbe-alarms-v1';
const DAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']; // domingo..sábado
const DAY_NAMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

// ---------- guarda (compartilhada entre a aba e o aviso) ----------
const load = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
let alarms = load();
let ringing = []; // [{ id, label, sound }]
const listeners = new Set();
let version = 0;
const emit = () => {
  version += 1;
  listeners.forEach((l) => l());
};
const persist = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(alarms));
  } catch {
    /* sem espaço */
  }
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const useAlarms = () => {
  useSyncExternalStore(subscribe, () => version);
  return { alarms, ringing };
};
const setAlarms = (fn) => {
  alarms = fn(alarms);
  persist();
  emit();
};
// outro aparelho/aba mudou (ou o desfazer global restaurou)
if (typeof window !== 'undefined') {
  const reload = () => {
    alarms = load();
    emit();
  };
  window.addEventListener('storage', (e) => e.key === KEY && reload());
  window.addEventListener('rpg-undo-restore', reload);
  window.addEventListener('orbe-remote-change', (e) => e.detail && e.detail.key === KEY && reload());
}

// Quando o alarme vai tocar de novo (soneca conta primeiro). null = desligado
export const nextFireAt = (a, now = new Date()) => {
  if (a.snoozeUntil && a.snoozeUntil > now.getTime()) return a.snoozeUntil;
  if (!a.enabled || !/^\d{2}:\d{2}$/.test(a.time || '')) return null;
  const [h, m] = a.time.split(':').map(Number);
  const days = Array.isArray(a.days) ? a.days : [];
  for (let i = 0; i < 8; i += 1) {
    const d = new Date(now);
    d.setDate(d.getDate() + i);
    d.setHours(h, m, 0, 0);
    if (d <= now) continue;
    if (days.length && !days.includes(d.getDay())) continue;
    return d.getTime();
  }
  return null;
};
const fmtLeft = (ms) => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = t % 60;
  const p = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`;
};
const WEEK_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const wakeText = (at) => {
  const d = new Date(at);
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const day = d.toDateString() === today.toDateString() ? '' : d.toDateString() === tomorrow.toDateString() ? ` ${tx('amanhã')}` : ` · ${tx(WEEK_SHORT[d.getDay()])}`;
  return `${tx('desperta às')} ${hm}${day}`;
};

// ---------- Janela na tela contando quanto falta para despertar ----------
function AlarmFloat({ alarm, index, isRinging }) {
  const floatId = `alarm-${alarm.id}`;
  const position = alarm.pos || { x: Math.max(16, window.innerWidth - 230), y: 80 + index * 96 };
  const { elRef, onPointerDown } = useDraggable(position, (pos) => setAlarms((l) => l.map((x) => (x.id === alarm.id ? { ...x, pos } : x))));
  const [, setTick] = useState(0);
  const [menu, setMenu] = useState(null);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const at = nextFireAt(alarm);
  if (!at && !isRinging) return null;
  const hide = () => setAlarms((l) => l.map((x) => (x.id === alarm.id ? { ...x, onScreen: false } : x)));
  return (
    <FloatShell
      scaleId={floatId}
      elRef={elRef}
      position={position}
      zIndex={102}
      onPointerDown={onPointerDown}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setMenu({
          x: e.clientX,
          y: e.clientY,
          items: [
            ...(canPopout()
              ? [
                  {
                    label: `🖥 ${tx('Fixar fora do programa')}`,
                    onClick: () => {
                      const r = elRef.current ? elRef.current.getBoundingClientRect() : null;
                      popOut(floatId, r ? { width: r.width, height: r.height } : null);
                    }
                  }
                ]
              : []),
            { label: `↕ ${tx('Tamanho normal')}`, onClick: () => setFloatScale(floatId, 1) },
            { label: `✕ ${tx('Tirar da tela')}`, onClick: hide }
          ]
        });
      }}
    >
      <FloatMenu menu={menu} onClose={() => setMenu(null)} />
      <div className={`pomo-float alc-float ${isRinging ? 'ringing' : 'running'}`} title={tx('Arraste para mover · botão direito: mais opções')}>
        <div className="pomo-float-head">
          <span className="pomo-float-title">⏰ {alarm.label || tx('Alarme')}</span>
          <button
            type="button"
            className="pomo-mini-btn ghost danger"
            title={tx('Tirar da tela (o alarme continua ligado)')}
            onClick={(e) => {
              e.stopPropagation();
              hide();
            }}
          >
            ✕
          </button>
        </div>
        <span className="pomo-float-time">{isRinging ? tx('🔔 Tocando!') : fmtLeft(at - Date.now())}</span>
        {!isRinging && <small className="alc-float-sub">{wakeText(at)}</small>}
      </div>
    </FloatShell>
  );
}

// Estado de um alarme para a janelinha solta no desktop
function AlarmFeed({ alarm, isRinging }) {
  const id = `alarm-${alarm.id}`;
  const popped = usePopped(id);
  const at = nextFireAt(alarm);
  usePopoutFeed(
    id,
    popped,
    {
      kind: 'alarm',
      title: alarm.label || tx('Alarme'),
      emoji: '⏰',
      state: isRinging ? 'ringing' : 'running',
      endAt: at,
      remaining: at ? null : 0,
      total: 0,
      sub: at ? wakeText(at) : tx('Desligado'),
      ringText: tx('Tocando!'),
      theme: themeColors()
    },
    (action) => {
      if (action === 'stop') stopRinging(alarm.id);
      else if (action === 'snooze') snooze(alarm.id);
    }
  );
  return null;
}

const newId = () => `al_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const pad = (n) => String(n).padStart(2, '0');
const nowHM = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

// ---------- tocar ----------
let soundTimer = null;
const restartSound = () => {
  clearInterval(soundTimer);
  soundTimer = null;
  if (!ringing.length) return;
  const snd = ringing[ringing.length - 1].sound || 'musicbox';
  playWebAudioAlarm(snd);
  soundTimer = setInterval(() => playWebAudioAlarm(snd), getAlarmRepeatMs(snd));
};
const ring = (alarm, late = false) => {
  if (ringing.some((r) => r.id === alarm.id)) return;
  ringing = [...ringing, { id: alarm.id, label: alarm.label || tx('Alarme'), time: alarm.time, sound: alarm.sound || 'musicbox', late }];
  restartSound();
  emit();
  // aviso do sistema (se o programa estiver na bandeja / em outra janela)
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      const n = new Notification(`⏰ ${alarm.time} · ${alarm.label || tx('Alarme')}`, { body: late ? tx('Atrasado: o computador estava dormindo ou desligado.') : tx('ORBE-G — alarme do relógio'), silent: true });
      // app de PC: clicar no aviso abre o programa (ele pode estar só na bandeja)
      n.onclick = () => window.orbeDesktop?.dock?.focusMain?.();
    }
  } catch {
    /* sem notificações */
  }
};
const stopRinging = (id) => {
  ringing = ringing.filter((r) => r.id !== id);
  restartSound();
  emit();
};
const snooze = (id, min = 5) => {
  const r = ringing.find((x) => x.id === id);
  stopRinging(id);
  if (!r) return;
  setAlarms((list) => list.map((a) => (a.id === id ? { ...a, snoozeUntil: Date.now() + min * 60000 } : a)));
};

// Verifica a cada segundo (funciona com o programa em segundo plano também)
// Se o PC dormiu (ou o programa estava fechado) na hora certa, o alarme toca
// atrasado, até LATE_MS depois.
export const LATE_MS = 30 * 60000;
const minuteKeyOf = (d) => `${d.toDateString()} ${nowHM(d)}`;
/** O horário deste alarme que já chegou e ainda não tocou (Date), ou null. */
export const dueAt = (a, now = new Date()) => {
  if (!a || !a.enabled || !/^\d{2}:\d{2}$/.test(a.time || '')) return null;
  const [h, m] = a.time.split(':').map(Number);
  const at = new Date(now);
  at.setHours(h, m, 0, 0);
  if (at > now) at.setDate(at.getDate() - 1); // 23:55 conferido às 00:05
  if (now - at > LATE_MS) return null;
  const days = Array.isArray(a.days) ? a.days : [];
  if (days.length && !days.includes(at.getDay())) return null;
  if (a.lastFired === minuteKeyOf(at)) return null;
  if ((a.armedAt || 0) > at.getTime()) return null; // criado, mudado ou ligado depois do horário
  return at;
};
let lastCheckedMinute = '';
const check = () => {
  const d = new Date();
  const minuteKey = minuteKeyOf(d);
  const now = Date.now();
  // soneca vencida
  alarms.forEach((a) => {
    if (a.snoozeUntil && now >= a.snoozeUntil) {
      setAlarms((list) => list.map((x) => (x.id === a.id ? { ...x, snoozeUntil: null } : x)));
      ring(a);
    }
  });
  if (minuteKey === lastCheckedMinute) return;
  lastCheckedMinute = minuteKey;
  alarms.forEach((a) => {
    const at = dueAt(a, d);
    if (!at) return;
    const days = Array.isArray(a.days) ? a.days : [];
    // sem dias marcados: toca uma vez e desliga
    setAlarms((list) => list.map((x) => (x.id === a.id ? { ...x, lastFired: minuteKeyOf(at), enabled: days.length ? x.enabled : false } : x)));
    ring(a, d - at >= 60000);
  });
};
let started = false;
const startClock = () => {
  if (started || typeof window === 'undefined') return;
  started = true;
  check();
  setInterval(check, 1000);
};

// =========================================================
// Aviso flutuante (fica montado no App: toca em qualquer modo)
// =========================================================
// alarme apagado com a janelinha solta: fecha ela
const poppedAlarmCleanup = (list) => {
  try {
    const ids = new Set(list.map((a) => `alarm-${a.id}`));
    JSON.parse(localStorage.getItem('orbe-popouts-v1') || '[]')
      .filter((id) => id.startsWith('alarm-') && !ids.has(id))
      .forEach((id) => popIn(id));
  } catch {
    /* nada */
  }
};

function AlarmFloatsLayer({ list, ringingIds }) {
  const shown = list.filter((a) => a.onScreen);
  return (
    <>
      {list.map((a) => (
        <AlarmFeed key={`feed-${a.id}`} alarm={a} isRinging={ringingIds.has(a.id)} />
      ))}
      {shown.map((a, i) => (
        <AlarmFloatSlot key={a.id} alarm={a} index={i} isRinging={ringingIds.has(a.id)} />
      ))}
    </>
  );
}
function AlarmFloatSlot({ alarm, index, isRinging }) {
  const popped = usePopped(`alarm-${alarm.id}`);
  if (popped) return null;
  return <AlarmFloat alarm={alarm} index={index} isRinging={isRinging} />;
}

export function AlarmClockHost() {
  const { ringing: list, alarms: all } = useAlarms();
  useEffect(() => startClock(), []);
  useEffect(() => poppedAlarmCleanup(all), [all]);
  const floats = <AlarmFloatsLayer list={all} ringingIds={new Set(list.map((r) => r.id))} />;
  if (!list.length) return floats;
  return (
    <>
      {floats}
      {createPortal(
    <div className="alc-ringing" role="alertdialog" aria-label={tx('Alarme tocando')}>
      {list.map((r) => (
        <div key={r.id} className="alc-ring-card">
          <span className="alc-ring-bell" aria-hidden="true">
            ⏰
          </span>
          <div className="alc-ring-text">
            <b>{r.late ? tx('Atrasado: {h}', { h: r.time }) : r.time}</b>
            <span>{r.label}</span>
          </div>
          <button type="button" className="alc-btn ghost" onClick={() => snooze(r.id)}>
            +5 min
          </button>
          <button type="button" className="alc-btn primary" onClick={() => stopRinging(r.id)}>
            {tx('Parar')}
          </button>
        </div>
      ))}
    </div>,
    document.body
      )}
    </>
  );
}

// =========================================================
// Aba "Relógio" dentro do Pomodoro
// =========================================================
export function ClockTab({ click }) {
  const { alarms: list } = useAlarms();
  const [now, setNow] = useState(() => new Date());
  const [draft, setDraft] = useState(null); // alarme sendo criado/editado
  const timeRef = useRef(null);
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (draft) setTimeout(() => timeRef.current?.focus(), 30);
  }, [draft && draft.id]);

  const sorted = [...list].sort((a, b) => a.time.localeCompare(b.time));
  const openNew = () => {
    click();
    const d = new Date(Date.now() + 60 * 60000);
    setDraft({ id: null, time: `${pad(d.getHours())}:00`, label: '', days: [], sound: 'musicbox' });
    // pede permissão para avisar fora do programa (uma vez)
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission();
    } catch {
      /* sem notificações */
    }
  };
  const save = () => {
    if (!draft || !/^\d{2}:\d{2}$/.test(draft.time)) return;
    click('train');
    if (draft.id) setAlarms((l) => l.map((a) => (a.id === draft.id ? { ...a, ...draft, enabled: true, lastFired: null, armedAt: Date.now() } : a)));
    else setAlarms((l) => [...l, { ...draft, id: newId(), enabled: true, armedAt: Date.now() }]);
    setDraft(null);
  };
  const daysText = (days) => {
    if (!days || !days.length) return tx('Uma vez');
    if (days.length === 7) return tx('Todos os dias');
    const s = [...days].sort();
    if (s.join() === '1,2,3,4,5') return tx('Dias úteis');
    if (s.join() === '0,6') return tx('Fim de semana');
    return s.map((d) => tx(DAY_NAMES[d]).slice(0, 3)).join(', ');
  };

  return (
    <div className="alc-tab">
      <div className="alc-now">
        <span className="alc-now-time">
          {pad(now.getHours())}:{pad(now.getMinutes())}
          <small>:{pad(now.getSeconds())}</small>
        </span>
        <span className="alc-now-date">{now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
      </div>

      {draft ? (
        <div className="alc-editor">
          <div className="alc-editor-row">
            <input ref={timeRef} className="alc-time-input" type="time" value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} />
            <input
              className="alc-label-input"
              type="text"
              maxLength={40}
              placeholder={tx('Nome do alarme (ex: Remédio)')}
              value={draft.label}
              onChange={(e) => setDraft({ ...draft, label: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && save()}
            />
          </div>
          <div className="alc-days" role="group" aria-label={tx('Repetir nos dias')}>
            {DAYS.map((d, i) => (
              <button
                key={i}
                type="button"
                title={tx(DAY_NAMES[i])}
                className={`alc-day ${draft.days.includes(i) ? 'on' : ''}`}
                onClick={() => setDraft({ ...draft, days: draft.days.includes(i) ? draft.days.filter((x) => x !== i) : [...draft.days, i] })}
              >
                {d}
              </button>
            ))}
            <small>{daysText(draft.days)}</small>
          </div>
          <div className="alc-editor-row">
            <select className="alc-sound" value={draft.sound} onChange={(e) => setDraft({ ...draft, sound: e.target.value })}>
              {ALARM_SOUNDS.map((o) => (
                <option key={o.value} value={o.value}>
                  {soundLabel(o.label, tx)}
                </option>
              ))}
            </select>
            <button type="button" className="alc-btn ghost" onClick={() => playWebAudioAlarm(draft.sound)} title={tx('Ouvir')}>
              ▶
            </button>
          </div>
          <label className="alc-onscreen">
            <input type="checkbox" checked={Boolean(draft.onScreen)} onChange={(e) => setDraft({ ...draft, onScreen: e.target.checked })} />
            <span>📌 {tx('Mostrar na tela quanto falta para despertar')}</span>
          </label>
          <div className="alc-editor-row end">
            <button type="button" className="alc-btn ghost" onClick={() => { click(); setDraft(null); }}>
              {tx('Cancelar')}
            </button>
            <button type="button" className="alc-btn primary" onClick={save}>
              {tx('Salvar alarme')}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="alc-add" onClick={openNew}>
          ＋ {tx('Novo alarme')}
        </button>
      )}

      {sorted.length === 0 && !draft && <p className="alc-empty">{tx('Nenhum alarme ainda. Crie um para tocar num horário.')}</p>}

      <div className="alc-list">
        {sorted.map((a) => (
          <div key={a.id} className={`alc-item ${a.enabled ? '' : 'off'}`}>
            <button type="button" className="alc-item-main" onClick={() => { click(); setDraft({ ...a, days: a.days || [] }); }} title={tx('Editar')}>
              <span className="alc-item-time">{a.time}</span>
              <span className="alc-item-info">
                <b>{a.label || tx('Alarme')}</b>
                <small>
                  {daysText(a.days)}
                  {a.snoozeUntil ? ` · ${tx('soneca')} ${nowHM(new Date(a.snoozeUntil))}` : ''}
                  {nextFireAt(a) ? ` · ${tx('falta')} ${fmtLeft(nextFireAt(a) - now.getTime())}` : ''}
                </small>
              </span>
            </button>
            <button
              type="button"
              className={`alc-pin ${a.onScreen ? 'on' : ''}`}
              title={a.onScreen ? tx('Tirar da tela') : tx('Mostrar na tela quanto falta para despertar')}
              onClick={() => {
                click();
                setAlarms((l) => l.map((x) => (x.id === a.id ? { ...x, onScreen: !x.onScreen } : x)));
              }}
            >
              📌
            </button>
            <label className="alc-switch" title={a.enabled ? tx('Desligar') : tx('Ligar')}>
              <input
                type="checkbox"
                checked={Boolean(a.enabled)}
                onChange={() => {
                  click();
                  setAlarms((l) => l.map((x) => (x.id === a.id ? { ...x, enabled: !x.enabled, lastFired: null, snoozeUntil: null, armedAt: Date.now() } : x)));
                }}
              />
              <span />
            </label>
            <button
              type="button"
              className="alc-del"
              title={tx('Excluir alarme')}
              onClick={() => {
                click('delete');
                setAlarms((l) => l.filter((x) => x.id !== a.id));
              }}
            >
              🗑
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export const useAlarmCount = () => useAlarms().alarms.filter((a) => a.enabled).length;
export const useAlarmRinging = () => useAlarms().ringing.length > 0;
