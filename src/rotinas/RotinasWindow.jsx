// =========================================================
// ⏱️ JANELA DAS ROTINAS
// Esquerda: as rotinas. Direita: a rotina escolhida — o timer (como o
// Pomodoro, preso ao horário), quando ela acontece e o que faz parte dela.
// =========================================================
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { tx } from '../i18n/index.jsx';
import { ask } from '../shared/Dialog.jsx';
import {
  ITEM_TYPES,
  RT_COLORS,
  TEMPLATES,
  WD,
  answeredToday,
  clearToday,
  logAnswer,
  purgeRoutineLog,
  setRoutineDisabled,
  dayOn,
  itemOn,
  itemsOn,
  itemWhen,
  localDay,
  delayNow,
  delayLoggedToday,
  startOvertime,
  stopOvertime,
  spendOvertimeOnDay,
  spendFolgaDay,
  unuseFolgaDay,
  setFerias,
  setJust,
  giveBackGems,
  missedOf,
  waitingCheckIn,
  delayTodayOf,
  delayBaseOf,
  delayDebt,
  finishRun,
  continueRun,
  extraBank,
  addOvertime,
  payWithExtra,
  startPay,
  stopPay,
  fmtClock,
  fmtHours,
  hmToMin,
  newRoutine,
  pauseRun,
  reactivateToday,
  resumeRun,
  rtUid,
  runOf,
  skipToday,
  startNow,
  routineDay,
  slotsOn,
  statusOf,
  stopRun,
  takeFocusId,
  clearFocusId,
  updateRotinas,
  updateRoutine,
  useRotinas,
  workedMs
} from './rotinasStore.js';
import { itemInfo, itemLinks, openItem, optionsFor, readSources } from './rotinasItems.js';
import { chefeClearRoutine, summonChefe } from './rotinasEngine.js';
import { markHabit } from '../modes/organizador/habits.js';
import { daysFrom, justOf, periods, reasonOf } from './faltas.js';
import AnchoredPop from './AnchoredPop.jsx';
import TimePick from './TimePick.jsx';
import { moveStart, spanOf, withNight } from './timeText.js';
import FreqCal from './FreqCal.jsx';
import ItemsList from './ItemsList.jsx';
import JustPick from './JustPick.jsx';
import ItemsBoard from './ItemsBoard.jsx';
import DiamondIcon from '../shared/DiamondIcon.jsx';
import { useRoutineTimes } from './RoutineTimes.jsx';
import { startLongPressReorder } from '../shared/longPressReorder.js';
import { setOnScreen, useRoutineFloats } from './RoutineFloat.jsx';
import { ChefeSprite, ChefeStats } from './ChefeCerebro.jsx';
import RtIcon from './RtIcon.jsx';

import WindowSizes from '../shared/WindowSizes.jsx';
import { useIsMobile, useWindowSizes } from '../shared/useFloatingWindow.js';
import { useUiTheme } from '../shared/uiTheme.js';
import { raiseWindow } from '../shared/windowManager.js';
import { DOCK_KIND, dockCall } from '../shared/dockWindows.js';
import '../modes/arvore/App.css';
import '../modes/arvore/ui.css';
import './rotinas.css';
import Emo, { IconPickButton, emoText } from '../shared/Emo.jsx';

const LINK_TYPES = ['skill', 'mission', 'habit', 'list', 'task', 'deck', 'note', 'board', 'pomodoro'];
const ASK_EVERY = [0.5, 1, 2, 3, 4];

const STATUS_TEXT = {
  off: 'Hoje não é dia desta rotina',
  waiting: 'Ainda não começou',
  ready: 'No horário: esperando você começar',
  running: 'Rodando',
  paused: 'Pausada',
  skipped: 'Pulada hoje',
  stopped: 'Parada hoje',
  done: 'Concluída hoje',
  missed: 'Passou sem rodar hoje',
  disabled: 'Rotina desativada'
};

const daysText = (days) => {
  const d = [...(days || [])].sort();
  if (d.length === 7) return tx('todo dia');
  if (d.join() === '1,2,3,4,5') return tx('seg a sex');
  if (d.join() === '0,6') return tx('fim de semana');
  return d.map((x) => tx(WD[x]).toLowerCase()).join(', ') || tx('nenhum dia');
};

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export default function RotinasWindow({ pid, onClose, playSound }) {
  const { data, log } = useRotinas();
  const now = useNow(1000);
  // null = a tela inicial (criar rotina / modelos), sempre na lista para voltar
  const [sel, setSel] = useState(() => {
    const f = takeFocusId();
    return f && !String(f).startsWith('__sheet__') ? f : null;
  });
  // o que aparece à direita: null (rotina ou Início) · 'stats' · 'sheet'
  const [pane, setPane] = useState(() => (String(takeFocusId() || '').startsWith('__sheet__') ? 'sheet' : null));
  const [sheetMode, setSheetMode] = useState(() => (String(takeFocusId() || '').endsWith('month') ? 'month' : 'week'));
  const stats = pane === 'stats';
  const setStats = (v) => setPane(v ? 'stats' : null);
  const [menu, setMenu] = useState(null); // { x, y, id } do botão direito na lista
  // excluir (pelo menu do botão direito ou pela lixeira)
  const deleteRoutine = async (x) => {
    click();
    const ok = await ask({ title: tx('Excluir rotina'), message: tx('Excluir “{name}”? (dá para desfazer com Ctrl+Z)', { name: x.name }), yes: tx('Excluir') });
    if (!ok) return;
    chefeClearRoutine(x.id);
    updateRotinas((d) => ({ ...d, routines: d.routines.filter((y) => y.id !== x.id) }));
    purgeRoutineLog(x.id);
    if (sel === x.id) setSel(null);
  };
  const click = () => playSound && playSound('click');
  const close = () => (click(), onClose());
  const r = data.routines.find((x) => x.id === sel) || null;
  const dark = useUiTheme().dark;
  const isMobile = useIsMobile();
  const panelRef = useRef(null);
  const win = useWindowSizes({ windowKey: 'rt-window', viewKey: 'rt-view', isMobile, panelRef, defaultView: 'small', small: { width: 1020, height: 720 }, dockKind: 'rotinas' });
  const { view, winStyle, startWinDrag } = win;
  const changeView = (m) => {
    click();
    win.changeView(m);
  };
  useEffect(() => {
    clearFocusId();
    raiseWindow('.rt-root');
  }, []);
  // aberta de fora (Organizador, calendário…): vai para a rotina pedida e vem para a frente
  useEffect(() => {
    const on = (e) => {
      const id = e.detail && e.detail.id;
      if (!id) return;
      if (String(id).startsWith('__sheet__')) {
        setPane('sheet');
        setSheetMode(String(id).endsWith('month') ? 'month' : 'week');
      } else {
        setPane(null);
        setSel(id);
      }
      raiseWindow('.rt-root');
    };
    window.addEventListener('orbe-rotina-focus', on);
    return () => window.removeEventListener('orbe-rotina-focus', on);
  }, []);

  // o que dá para ligar (relê a cada poucos segundos: hábitos marcados, tarefas…)
  const bucket = Math.floor(now / 4000);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- relê no intervalo
  const src = useMemo(() => readSources(pid), [pid, bucket]);

  const create = (base) => {
    click();
    const nr = newRoutine(base);
    updateRotinas((d) => ({ ...d, routines: [...d.routines, nr] }));
    setSel(nr.id);
  };

  return createPortal(
    <div
      ref={panelRef}
      className={`arvore-root rt-root rt-mode-${isMobile ? 'phone' : view} ${winStyle ? 'rt-floating' : ''} ${dark ? 'dark-mode' : ''}`}
      style={winStyle}
      role="dialog"
      aria-label={tx('Rotinas')}
    >
      <div className="rt-window">
        <header
          className="rt-head"
          onPointerDown={(e) => !e.target.closest('button, input') && startWinDrag(e, 'move')}
          onDoubleClick={(e) => {
            if (isMobile || e.target.closest('button, input')) return;
            changeView(view === 'full' ? win.lastWin.current : 'full');
          }}
        >
          <h3>{tx('Rotinas')}</h3>
          {!isMobile && <WindowSizes view={view} onChange={changeView} fullLabel={tx('Tela cheia')} dockKind="rotinas" />}
          <button type="button" className="nr-window-close" onClick={close} title={tx('Fechar (Esc)')} aria-label={tx('Fechar')}>
            ✕
          </button>
        </header>
        <div className="rt-body">
          <aside className="rt-side">
            <button type="button" className={`rt-side-item rt-side-home ${!r && !pane ? 'on' : ''}`} onClick={() => (click(), setStats(false), setSel(null))}>
              <span className="rt-side-emoji">
                <RtIcon name="plus" size={18} />
              </span>
              <span className="rt-side-text">
                <b>{tx('Início')}</b>
                <small>{tx('criar rotina e modelos')}</small>
              </span>
            </button>
            <button type="button" className={`rt-side-item rt-side-home rt-side-stats ${stats ? 'on' : ''}`} onClick={() => (click(), setStats(true))}>
              <span className="rt-side-emoji">
                <ChefeSprite size={30} />
              </span>
              <span className="rt-side-text">
                <b>{tx('Estatísticas de Rotina')}</b>
                <small>{tx('anotações do Chefe')}</small>
              </span>
            </button>
            <button type="button" className={`rt-side-item rt-side-home ${pane === 'sheet' ? 'on' : ''}`} onClick={() => (click(), setPane('sheet'))}>
              <span className="rt-side-emoji">
                <RtIcon name="table" size={18} />
              </span>
              <span className="rt-side-text">
                <b>{tx('Planilha de Rotinas')}</b>
                <small>{tx('semana e mês em horários')}</small>
              </span>
            </button>
            {data.routines.map((x) => {
              const st = statusOf(x, now);
              const live = st.status === 'running' || st.status === 'paused';
              return (
                <button
                  key={x.id}
                  type="button"
                  className={`rt-side-item ${x.id === sel && !pane ? 'on' : ''} is-${st.status}`}
                  style={{ '--rt': x.color }}
                  onClick={() => (click(), setStats(false), setSel(x.id))}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    click();
                    setMenu({ x: Math.min(e.clientX, window.innerWidth - 230), y: Math.min(e.clientY, window.innerHeight - 150), id: x.id });
                  }}
                >
                  <span className="rt-side-emoji"><Emo value={x.emoji} /></span>
                  <span className="rt-side-text">
                    <b>{x.name}</b>
                    <small>{x.disabled ? (<><RtIcon name="lock" size={11} /> {tx('desativada')}</>) : live ? (<>{st.status === 'paused' ? <RtIcon name="pause" size={11} /> : <i className="rt-live-dot" />} {fmtClock(st.end - now)}</>) : `${x.start}–${x.end} · ${tx(daysText(x.days))}`}</small>
                  </span>
                </button>
              );
            })}
            {/* 🧠 chamar o Chefe agora */}
            <button
              type="button"
              className="rt-side-item rt-side-home rt-side-summon"
              onClick={() => {
                click();
                if (DOCK_KIND) dockCall('summonChefe');
                else summonChefe(pid);
              }}
              title={tx('O Chefe Cérebro aparece agora')}
            >
              <span className="rt-side-emoji">
                <ChefeSprite size={30} mood="ask" />
              </span>
              <span className="rt-side-text">
                <b>{tx('Chamar o Chefe')}</b>
                <small>{tx('ele aparece na hora')}</small>
              </span>
            </button>
          </aside>
          <main className="rt-main">
            {pane === 'sheet' ? (
              <RoutineSheet key={sheetMode} initialScope={sheetMode} routines={data.routines} now={now} click={click} onOpen={(id) => (setPane(null), setSel(id))} />
            ) : stats ? (
              <ChefeStats embedded playSound={playSound} onClose={() => setStats(false)} />
            ) : r ? (
              <RoutineEditor key={r.id} onDelete={deleteRoutine} pid={pid} r={r} now={now} src={src} log={log} prefs={data.prefs} playSound={playSound} onClose={onClose} />
            ) : (
              <div className="rt-empty">
                <ChefeSprite size={96} mood="happy" />
                <h4>{data.routines.length ? tx('Criar outra rotina') : tx('Crie sua primeira rotina')}</h4>
                <p>{tx('Escolha um horário e o que faz parte dela. O timer começa sozinho na hora certa e o Chefe Cérebro supervisiona.')}</p>
                <div className="rt-templates">
                  {TEMPLATES.map((t) => (
                    <button key={t.name} type="button" style={{ '--rt': t.color }} onClick={() => create(t)}>
                      <span><Emo value={t.emoji} /></span>
                      <b>{tx(t.name)}</b>
                      <small>
                        {tx(t.start)}–{tx(t.end)} · {tx(daysText(t.days))}
                      </small>
                    </button>
                  ))}
                </div>
                <button type="button" className="rt-btn" onClick={() => create({})}>
                  <RtIcon name="plus" /> {tx('Em branco')}
                </button>
              </div>
            )}
          </main>
        </div>
      </div>
      {menu && (() => {
        const mr = data.routines.find((x) => x.id === menu.id);
        if (!mr) return null;
        const pick = (fn) => {
          setMenu(null);
          fn();
        };
        return createPortal(
          <>
            <div className="rt-ctx-shield" onPointerDown={() => setMenu(null)} onContextMenu={(e) => (e.preventDefault(), setMenu(null))} />
            <div className="rt-ctx" role="menu" style={{ left: menu.x, top: menu.y }} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setMenu(null))}>
              <button type="button" role="menuitem" onClick={() => pick(() => (click(), setRoutineDisabled(mr, !mr.disabled), chefeClearRoutine(mr.id)))}>
                <RtIcon name={mr.disabled ? 'unlock' : 'lock'} /> {mr.disabled ? tx('Ativar rotina') : tx('Desativar rotina')}
              </button>
              <button type="button" role="menuitem" onClick={() => pick(() => (click(), updateRoutine(mr.id, { notify: mr.notify === false })))}>
                <RtIcon name={mr.notify === false ? 'bell' : 'bellOff'} /> {mr.notify === false ? tx('Ligar notificações da rotina') : tx('Silenciar notificações da rotina')}
              </button>
              <button type="button" role="menuitem" className="danger" onClick={() => pick(() => deleteRoutine(mr))}>
                <RtIcon name="trash" /> {tx('Excluir rotina')}
              </button>
            </div>
          </>,
          document.body
        );
      })()}
      {!isMobile && view !== 'full' && !win.inDock && (
        <>
          <span className="fw-resize br" onPointerDown={(e) => startWinDrag(e, 'br')} title={tx('Arraste para mudar o tamanho')} aria-hidden="true" />
          <span className="fw-resize tr" onPointerDown={(e) => startWinDrag(e, 'tr')} title={tx('Arraste para mudar o tamanho')} aria-hidden="true" />
        </>
      )}
    </div>,
    document.body
  );
}

function RoutineEditor({ pid, r, now, src, log, prefs, playSound, onClose, onDelete }) {
  const click = () => playSound && playSound('click');
  const upd = (patch) => updateRoutine(r.id, patch);
  const run = runOf(r.id);
  const st = statusOf(r, now, run);
  const rday = routineDay(r, now); // o dia de hoje desta rotina
  const [calView, setCalView] = useState('week'); // 'week' | 'month'
  // 'board' (Kanban) | 'day' | 'week' | 'month' — lembra a última escolha
  const [itemsView, setItemsViewRaw] = useState(() => {
    const v = localStorage.getItem('orbe-rt-items-view');
    return ['board', 'list', 'day', 'week', 'month'].includes(v) ? v : 'board';
  });
  const setItemsView = (v) => {
    setItemsViewRaw(v);
    localStorage.setItem('orbe-rt-items-view', v);
  };
  const [folgaOpen, setFolgaOpen] = useState(null); // null | 'f' | 'fe' | 'j' | 'cal' | 'gems'
  const [bankUse, setBankUse] = useState(false); // escolher o dia para usar o banco de horas
  const credits = Math.max(0, Math.round(Number(prefs.folgaCredits) || 0)); // folgas resgatadas e ainda não usadas
  const onScreen = Boolean(useRoutineFloats()[r.id]); // Parte da rotina: 'day' | 'week' | 'month'
  const todayItems = itemsOn(r);
  const [picker, setPicker] = useState(null); // tipo sendo ligado
  const [q, setQ] = useState('');
  const [newText, setNewText] = useState('');
  const [newTime, setNewTime] = useState('');
  const inputRef = useRef(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- log muda quando o Chefe anota
  const todayAnswers = useMemo(() => new Map((r.items || []).map((i) => [i.id, answeredToday(r.id, i.id)])), [r, log]);

  const span = spanOf(r);
  const badTime = !span;
  const total = span ? span.len * 60000 : 0;
  const live = st.status === 'running' || st.status === 'paused';
  const left = live ? st.end - now : st.status === 'waiting' ? st.start - now : 0;
  const progress = live && total ? Math.min(1, Math.max(0, (now - st.start) / total)) : st.status === 'done' ? 1 : 0;
  const worked = workedMs(run, now, st.end || Infinity);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- log muda quando anota/paga
  const debt = useMemo(() => delayDebt(r.id, log), [r, log]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- log muda quando anota/paga
  const bank = useMemo(() => extraBank(r.id, log), [r.id, log]);
  // no horário e ainda não começou: o atraso está acontecendo agora
  // o atraso de hoje (ajustado: rotina criada depois do horário conta da criação)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- log muda quando anota
  const todayDelay = useMemo(() => delayTodayOf(r.id, log), [r.id, log]);
  const waiting = waitingCheckIn(run); // ligou sozinha e você ainda não clicou em Começar
  const liveLate = (st.status === 'ready' || waiting) && r.countDelay !== false && !delayLoggedToday(r.id, log) ? delayNow(r, now) : 0;
  const payingMin = run && run.payAt ? Math.floor((now - run.payAt) / 60000) : 0;

  const addItem = (item) => {
    click();
    upd((x) => ({ items: [...x.items, { id: rtUid('i'), ...item }] }));
  };
  const removeItem = (id) => {
    click();
    upd((x) => ({ items: x.items.filter((i) => i.id !== id) }));
  };
  // ---------- Kanban da Parte da rotina (hoje) ----------
  const itemState = (it) => {
    const ans = (todayAnswers.get(it.id) || []).filter((a) => a.ans || a.type === 'doing');
    return { done: itemInfo(it, src, rday).done === true, last: ans[ans.length - 1] };
  };
  const columnOf = (it) => {
    if (!itemOn(r, it, rday)) return 'off';
    const { done, last } = itemState(it);
    if (done || (last && last.ans === 'sim')) return 'done';
    if (last && last.ans === 'nao') return 'no';
    return last && last.type === 'doing' ? 'doing' : 'todo';
  };
  const moveCard = (it, col, before) => {
    const today = rday;
    const was = columnOf(it);
    upd((x) => {
      const items = [...x.items];
      const i = items.findIndex((y) => y.id === it.id);
      if (i < 0) return {};
      let [me] = items.splice(i, 1);
      const without = (list) => (list || []).filter((d) => d !== today);
      if (!dayOn(x, today)) {
        // hoje não é dia da rotina: a atividade vem (ou volta) só por hoje
        me = { ...me, freeDates: col === 'off' ? without(me.freeDates) : [...without(me.freeDates), today].sort() };
      } else if (col === 'off' && was !== 'off') {
        me = { ...me, addDates: without(me.addDates) };
        if (itemOn(x, me, today)) me = { ...me, skipDates: [...without(me.skipDates), today].sort() };
      } else if (col !== 'off' && was === 'off') {
        me = { ...me, skipDates: without(me.skipDates) };
        if (!itemOn(x, me, today)) me = { ...me, addDates: [...without(me.addDates), today].sort() };
      }
      const j = before ? items.findIndex((y) => y.id === before) : -1;
      if (j >= 0) items.splice(j, 0, me);
      else if (col === was) items.push(me);
      else items.splice(i, 0, me);
      return { items };
    });
    if (col === was) return;
    if (was !== 'off' || (todayAnswers.get(it.id) || []).length) clearToday(r.id, it.id);
    const note = { rid: r.id, rname: r.name, itemId: it.id, label: itemInfo(it, src, rday).label, type: it.type };
    if (col === 'doing') logAnswer({ ...note, type: 'doing' });
    if (col === 'no') logAnswer({ ...note, ans: 'nao', checked: true });
    if (col === 'done') {
      logAnswer({ ...note, ans: 'sim', checked: true });
      if (it.type === 'habit' && it.ref) markHabit(pid, it.ref, `Rotina: ${r.name}`, rday);
    }
    if (playSound) playSound(col === 'done' ? 'success' : 'drop');
  };
  const setItem = (id, patch) => upd((x) => ({ items: x.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));
  const moveItem = (id, dir) => {
    click();
    upd((x) => {
      const items = [...x.items];
      const i = items.findIndex((it) => it.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= items.length) return {};
      [items[i], items[j]] = [items[j], items[i]];
      return { items };
    });
  };
  const addActivity = () => {
    const label = newText.trim();
    if (!label) return;
    addItem({ type: 'activity', label, time: newTime || '' });
    setNewText('');
    setNewTime('');
    if (inputRef.current) inputRef.current.focus();
  };
  const del = () => onDelete(r);
  const toggleDay = (d) => {
    click();
    upd((x) => ({ days: x.days.includes(d) ? x.days.filter((y) => y !== d) : [...x.days, d].sort() }));
  };

  const options = picker ? optionsFor(picker, src).filter((o) => !q.trim() || `${o.label} ${o.sub || ''}`.toLowerCase().includes(q.trim().toLowerCase())) : [];
  const linked = new Set((r.items || []).map((i) => `${i.type}|${i.ref}`));

  return (
    <div className={`rt-editor ${r.disabled ? 'is-disabled' : ''}`} style={{ '--rt': r.color }}>
      {r.disabled && (
        <section className="rt-disabled-bar">
          <RtIcon name="lock" size={18} />
          <span>
            <b>{tx('Rotina desativada')}</b>
            <small>{tx('Sem timer, sem avisos e sem o Chefe Cérebro até você ativar de novo.')}</small>
          </span>
          <button type="button" className="rt-btn primary" onClick={() => (click(), setRoutineDisabled(r, false))}>
            <RtIcon name="unlock" /> {tx('Ativar rotina')}
          </button>
        </section>
      )}
      {/* nome, emoji e cor */}
      <div className="rt-title-row">
        {/* o mesmo seletor de emojis do resto do programa (todos, com busca) */}
        <IconPickButton className="emoji-table-btn rt-emoji rt-emoji-now" value={r.emoji} title={tx('Ícone da rotina')} playSound={playSound} onChange={(v) => upd({ emoji: v })} />
        <input className="rt-name" value={r.name} onChange={(ev) => upd({ name: ev.target.value })} onBlur={(ev) => !ev.target.value.trim() && upd({ name: tx('Rotina') })} aria-label={tx('Nome da rotina')} />
        <div className="rt-colors">
          {RT_COLORS.map((c) => (
            <button key={c} type="button" className={c === r.color ? 'on' : ''} style={{ background: c }} onClick={() => (click(), upd({ color: c }))} aria-label={c} />
          ))}
        </div>
        <button type="button" className="rt-icon-btn danger" onClick={del} title={tx('Excluir rotina')}>
          <RtIcon name="trash" />
        </button>
      </div>

      {/* ⏱️ o timer */}
      <section className={`rt-timer is-${st.status}`}>
        <div className="rt-timer-main">
          <div className="rt-clock">{live ? fmtClock(left) : st.status === 'waiting' ? fmtClock(left) : st.status === 'done' || st.status === 'stopped' ? fmtHours(worked) : '—'}</div>
          <div className="rt-timer-info">
            <b>
              {st.status === 'off' && justOf(r, rday) ? tx('Justificado hoje: {m}', { m: tx(reasonOf(justOf(r, rday).why).name) }) : st.status === 'off' && (r.feriasDates || []).includes(rday) ? tx('De férias hoje (não conta falta)') : st.status === 'off' && (r.folgaDates || []).includes(rday) ? tx('Folga extra hoje (não cobra nada)') : tx(STATUS_TEXT[st.status] || '')}
              {(live || st.status === 'done' || st.status === 'stopped') && r.countDelay !== false && todayDelay && todayDelay.delayMin > 0 && (
                <span
                  className="rt-delay-tag"
                  title={tx('Era para começar às {s} · começou às {c}', {
                    s: new Date(delayBaseOf(r, st)).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
                    c: new Date(todayDelay.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
                  })}
                >
                  {fmtHours(todayDelay.delayMin * 60000)} {tx('de atraso')}
                </span>
              )}
            </b>
            <small>
              {live && `${tx('termina às')} ${r.end}`}
              {waiting && (
                <span className="rt-late">
                  {' '}
                  · {tx('esperando você começar')}
                  {r.countDelay !== false && delayNow(r, now) >= 1 ? ` · ${tx('atrasada há')} ${fmtHours(delayNow(r, now) * 60000)}` : ''}
                </span>
              )}
              {st.status === 'waiting' && `${tx('começa às')} ${r.start}${r.auto ? ` · ${tx('sozinha')}` : ''}`}
              {(st.status === 'done' || st.status === 'stopped') && tx('tempo rodado hoje')}
              {st.status === 'ready' && `${r.start}–${r.end}`}
              {st.status === 'ready' && r.countDelay !== false && delayNow(r, now) >= 1 && <span className="rt-late"> · {tx('atrasada há')} {fmtHours(delayNow(r, now) * 60000)}</span>}
              {live && worked > 0 && ` · ${tx('rodou')} ${fmtHours(worked)}`}
            </small>
          </div>
        </div>
        <div className="rt-progress">
          <i style={{ width: `${progress * 100}%` }} />
        </div>
        <div className="rt-timer-btns">
          <button
            type="button"
            className={`rt-btn rt-onscreen ${onScreen ? 'on' : ''}`}
            onClick={() => (click(), setOnScreen(r.id, !onScreen))}
            title={onScreen ? tx('Tirar o timer da tela') : tx('Mostrar o timer na tela (igual ao Pomodoro; dá para fixar fora do programa)')}
          >
            <RtIcon name="clock" /> {onScreen ? tx('Na tela') : tx('Timer na tela')}
          </button>
          {/* ⏳ hora extra: um cronômetro; o tempo vai para o banco de horas */}
          {run && run.extraAt ? (
            <button type="button" className="rt-btn rt-overtime on" onClick={() => (click(), stopOvertime(r))} title={tx('Parar e guardar no banco de horas')}>
              <RtIcon name="stop" /> {tx('Parar hora extra')} <b>{fmtClock(now - run.extraAt)}</b>
            </button>
          ) : (
            <button type="button" className="rt-btn rt-overtime" onClick={() => (click(), startOvertime(r))} title={tx('Começa a contar hora extra (vai para o banco de horas: usar num dia ou abater horas devendo)')}>
              <RtIcon name="extra" /> {tx('Fazer hora extra')}
            </button>
          )}
          {waiting && (
            <button type="button" className="rt-btn primary rt-checkin" onClick={() => (click(), startNow(r))} title={tx('O timer ligou sozinho no horário; clique quando você começar de verdade (o atraso conta até aqui)')}>
              <RtIcon name="play" /> {tx('Começar (comecei agora)')}
            </button>
          )}
          {(st.status === 'waiting' || st.status === 'ready' || (st.status === 'off' && !badTime && now < st.end)) && (
            <button type="button" className="rt-btn primary" onClick={() => (click(), startNow(r))}>
              <RtIcon name="play" /> {st.status === 'ready' ? tx('Começar') : tx('Começar agora')}
            </button>
          )}
          {live && (
            <button
              type="button"
              className="rt-btn done"
              onClick={() => {
                if (playSound) playSound('success');
                finishRun(r);
              }}
              title={tx('Termina agora e conta como concluída (marca os hábitos ligados a esta rotina)')}
            >
              <RtIcon name="check" /> {tx('Concluir rotina')}
            </button>
          )}
          {st.status === 'running' && (
            <button type="button" className="rt-btn primary" onClick={() => (click(), pauseRun(r))}>
              <RtIcon name="pause" /> {tx('Pausar')}
            </button>
          )}
          {st.status === 'paused' && (
            <button type="button" className="rt-btn primary" onClick={() => (click(), resumeRun(r))}>
              <RtIcon name="play" /> {tx('Retomar')}
            </button>
          )}
          {live && (
            <button type="button" className="rt-btn" onClick={() => (click(), stopRun(r), chefeClearRoutine(r.id))}>
              <RtIcon name="stop" /> {tx('Parar por hoje')}
            </button>
          )}
          {(st.status === 'waiting' || st.status === 'ready') && (
            <button type="button" className="rt-btn" onClick={() => (click(), skipToday(r), chefeClearRoutine(r.id))} title={tx('Hoje ela não começa sozinha nem o Chefe cobra')}>
              <RtIcon name="skip" /> {tx('Pular hoje')}
            </button>
          )}
          {st.status === 'done' && run && run.finishLogIds && now < (st.end || 0) && (
            <button type="button" className="rt-btn primary" onClick={() => (click(), continueRun(r))} title={tx('Desfaz o Concluir: a rotina volta a rodar (a hora extra sai)')}>
              <RtIcon name="undo" /> {tx('Continuar rotina')}
            </button>
          )}
          {(st.status === 'skipped' || st.status === 'stopped') && now < (st.end || 0) && (
            <button type="button" className="rt-btn" onClick={() => (click(), reactivateToday(r))}>
              <RtIcon name="undo" /> {tx('Reativar hoje')}
            </button>
          )}
        </div>
      </section>

      {/* ⏳ banco de atraso */}
      {/* ⏳ banco de horas (hora extra): usar num dia ou converter em horas devendo */}
      {(bank.earned > 0 || (run && run.extraAt)) && (
        <section className={`rt-bank ${run && run.extraAt ? 'is-on' : ''}`}>
          <span className="rt-debt-icon">
            <RtIcon name="extra" size={20} />
          </span>
          <span className="rt-debt-text">
            <b>
              {tx('Banco de horas')}: {fmtHours(bank.left * 60000)}
              {run && run.extraAt && <em> · {tx('fazendo hora extra')} {fmtClock(now - run.extraAt)}</em>}
            </b>
            <small>{tx('ganhou {g} · já usou {u}', { g: fmtHours(bank.earned * 60000), u: fmtHours(bank.used * 60000) })}</small>
          </span>
          {bank.left >= 1 && (
            <button type="button" className={`rt-btn ${bankUse ? 'on' : ''}`} onClick={() => (click(), setBankUse((v) => !v))} title={tx('Escolha um dia: a rotina termina mais cedo nele (ou vira folga, se cobrir tudo)')}>
              <RtIcon name="calendar" /> {tx('Usar num dia')}
            </button>
          )}
          {debt.left > 0 && bank.left > 0 && !(run && run.payAt) && (
            <button
              type="button"
              className="rt-btn"
              onClick={() => {
                if (playSound) playSound('success');
                payWithExtra(r);
              }}
              title={tx('Usa o banco de horas para abater as horas devendo')}
            >
              <RtIcon name="hourglass" /> {tx('Converter em horas devendo')}
            </button>
          )}
          {bankUse && <BankUsePick r={r} left={bank.left} click={click} onDone={() => setBankUse(false)} />}
        </section>
      )}

      {r.countDelay !== false && (debt.owed > 0 || (run && run.payAt) || liveLate > 0) && (
        <section className={`rt-debt ${run && run.payAt ? 'is-paying' : ''}`}>
          <span className="rt-debt-icon"><RtIcon name="hourglass" size={20} /></span>
          <span className="rt-debt-text">
            <b>
              {debt.left > 0 ? `${tx('Devendo')} ${fmtHours(Math.max(0, debt.left - payingMin) * 60000)}` : debt.owed > 0 ? tx('Tudo pago!') : tx('Sem atrasos')}
              {run && run.payAt && <em> · {tx('pagando')} {fmtClock(now - run.payAt)}</em>}
            </b>
            <small>
              {debt.owed > 0
                ? [debt.late > 0 && tx('atrasou {a}', { a: fmtHours(debt.late * 60000) }), debt.missed > 0 && tx('{n} falta(s): {t}', { n: debt.missedDays, t: fmtHours(debt.missed * 60000) }), tx('já pagou {p}', { p: fmtHours(debt.paid * 60000) })].filter(Boolean).join(' · ')
                : tx('nenhum atraso para pagar')}
              {liveLate > 0 && (
                <span className="rt-live-late">
                  {' '}
                  · {tx('atrasando agora: {t} (entra no devendo quando você clicar em Começar)', { t: fmtHours(liveLate * 60000) })}
                </span>
              )}
            </small>
          </span>
          {run && run.payAt ? (
            <button type="button" className="rt-btn" onClick={() => (click(), stopPay(r))}>
              <RtIcon name="stop" /> {tx('Parar de pagar')}
            </button>
          ) : (
            debt.left > 0 && (
              <button
                type="button"
                className="rt-btn"
                onClick={() => {
                  click();
                  setFolgaOpen('j');
                  setTimeout(() => document.querySelector('.rt-folga-pick')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60);
                }}
                title={tx('Teve motivo? Justifique o dia e ele não fica devendo nada')}
              >
                <b className="rt-folga-badge is-j">J</b> {tx('Justificar')}
              </button>
            )
          )}
          {!(run && run.payAt) && debt.left > 0 && (
            <button type="button" className="rt-btn primary" onClick={() => (click(), startPay(r))} title={tx('Um cronômetro: o tempo que rodar abate do que você deve')}>
              <RtIcon name="play" /> {tx('Pagar')}
            </button>
          )}
        </section>
      )}

      {/* 🗓️ quando */}
      <section className="rt-section">
        <h4>
          {tx('Quando')}
          <span className="rt-folga-btns">
            {[
              ['f', 'F', 'Folga', 'Folga extra, das recompensas dos Diamantes: o dia não é cobrado'],
              ['fe', 'FE', 'Férias', 'Férias desta rotina: quantos dias quiser, sem cobrar nada'],
              ['j', 'J', 'Justificativa', 'Teve motivo? Justifique o dia e ele não fica devendo nada']
            ].map(([k, badge, name, hint]) => (
              <button key={k} type="button" className={`rt-folga-btn is-${k} ${folgaOpen === k ? 'on' : ''}`} aria-expanded={folgaOpen === k} onClick={() => (click(), setFolgaOpen((v) => (v === k ? null : k)))} title={tx(hint)}>
                <b className={`rt-folga-badge is-${k}`} aria-hidden="true">{tx(badge)}</b> {tx(name)}
                {k === 'f' && credits > 0 && <small className="rt-folga-n">{credits}</small>}
              </button>
            ))}
            <button type="button" className={`rt-folga-btn is-cal ${folgaOpen === 'cal' ? 'on' : ''}`} aria-expanded={folgaOpen === 'cal'} onClick={() => (click(), setFolgaOpen((v) => (v === 'cal' ? null : 'cal')))} title={tx('Calendário com os dias feitos, faltas, folgas, férias e justificativas')}>
              <RtIcon name="chart" size={14} /> {tx('Frequência')}
            </button>
            <button type="button" className={`rt-folga-btn is-gems ${folgaOpen === 'gems' ? 'on' : ''}`} aria-expanded={folgaOpen === 'gems'} onClick={() => (click(), setFolgaOpen((v) => (v === 'gems' ? null : 'gems')))} title={tx('Diamantes que esta rotina dá ao concluir ou tira quando não é feita')}>
              <DiamondIcon size={14} animated={false} /> {tx('Diamantes')}
              {r.gemsDone > 0 && <small className="rt-gem-tag">+{r.gemsDone}</small>}
              {r.gemsMiss > 0 && <small className="rt-gem-tag is-minus">−{r.gemsMiss}</small>}
            </button>
          </span>
          <span className="rt-seg">
            <button type="button" className={calView === 'week' ? 'on' : ''} onClick={() => (click(), setCalView('week'))}>
              {tx('Semana')}
            </button>
            <button type="button" className={calView === 'month' ? 'on' : ''} onClick={() => (click(), setCalView('month'))}>
              {tx('Mês')}
            </button>
          </span>
        </h4>
        <div className="rt-days">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <button key={d} type="button" className={r.days.includes(d) ? 'on' : ''} onClick={() => toggleDay(d)}>
              {tx(WD[d])}
            </button>
          ))}
        </div>
        {folgaOpen === 'cal' && <FreqCal routines={[r]} log={log} click={click} />}
        {folgaOpen === 'gems' && (
          <div className="rt-folga-pick rt-gems">
            <GemPick label={tx('Ao concluir, ganha')} hint={tx('no horário do fim ou no “Concluir rotina” (uma vez por dia)')} value={r.gemsDone || 0} onChange={(v) => (click(), upd({ gemsDone: v }))} />
            <GemPick label={tx('Se não fizer, perde')} hint={tx('passou o horário sem clicar em Começar (pular o dia e folga não contam)')} value={r.gemsMiss || 0} onChange={(v) => (click(), upd({ gemsMiss: v }))} danger />
          </div>
        )}
        {['f', 'fe', 'j'].includes(folgaOpen) && <FolgaPick r={r} credits={credits} click={click} tab={folgaOpen} />}
        {calView === 'month' && <MonthCal r={r} upd={upd} click={click} />}
        <div className="rt-times">
          <span className="rt-times-f">
            <small>{tx('Começa')}</small>
            <TimePick label={tx('Começa')} value={r.start} onChange={(v) => upd((x) => withNight(x, moveStart(x.start, x.end, v), localDay()))} title={tx('Hora de começar (o fim anda junto, com a mesma duração)')} />
          </span>
          <span className="rt-arrow">→</span>
          <span className="rt-times-f">
            <small>{tx('Termina')}</small>
            <TimePick label={tx('Termina')} value={r.end} from={r.start} onChange={(v) => upd((x) => withNight(x, { end: v }, localDay()))} title={tx('Hora de terminar')} />
          </span>
          <span className={`rt-dur ${badTime ? 'bad' : ''}`}>{badTime ? tx('escolha de novo a hora de terminar') : tx('{t} por dia', { t: fmtHours(total) })}</span>
          {span && span.night && <span className="rt-night"><RtIcon name="moon" size={12} /> {tx('termina no dia seguinte')}</span>}
        </div>
        <div className="rt-toggles">
          <label className="rt-switch">
            <input type="checkbox" checked={r.auto} onChange={(ev) => (click(), upd({ auto: ev.target.checked }))} />
            <i />
            <span>
              <b>{tx('Começar sozinha no horário')}</b>
              <small>{r.auto ? tx('O timer liga sozinho às {t}', { t: r.start }) : tx('Você começa quando quiser (o Chefe lembra)')}</small>
            </span>
          </label>
          <label className="rt-switch">
            <input type="checkbox" checked={r.countDelay !== false} onChange={(ev) => (click(), upd({ countDelay: ev.target.checked }))} />
            <i />
            <span>
              <b>{tx('Contar atraso')}</b>
              <small>{tx('Começar depois de {t} (ou não começar) vai para as estatísticas do Chefe', { t: r.start })}</small>
            </span>
          </label>
          <label className="rt-switch">
            <input type="checkbox" checked={r.chefe !== false} onChange={(ev) => (click(), upd({ chefe: ev.target.checked }))} />
            <i />
            <span>
              <b>{tx('Chefe Cérebro supervisiona')}</b>
              <small>{tx('Aparece de vez em quando e pergunta das atividades')}</small>
            </span>
          </label>
        </div>
      </section>

      {/* 📊 resumo do trabalho hoje (o checklist da rotina) */}
      {todayItems.length > 0 && (() => {
        const doneN = todayItems.filter((it) => {
          const info = itemInfo(it, src, rday);
          const ans = todayAnswers.get(it.id) || [];
          const last = ans[ans.length - 1];
          return info.done === true || (last && last.ans === 'sim');
        }).length;
        const p = doneN / todayItems.length;
        return (
          <section className="rt-summary">
            <div className="rt-summary-ring" style={{ '--p': `${Math.round(p * 360)}deg` }}>
              <b>{Math.round(p * 100)}%</b>
            </div>
            <span>
              <b>{tx('Resumo do trabalho hoje')}</b>
              <small>
                {doneN}/{todayItems.length} {tx('itens do checklist feitos')}
                {worked > 0 && <> · <RtIcon name="clock" size={12} /> {fmtHours(worked)} {tx('de rotina')}</>}
              </small>
              <span className="rt-summary-bar">
                <i style={{ width: `${p * 100}%` }} />
              </span>
            </span>
          </section>
        );
      })()}

      {/* 🧩 parte da rotina */}
      <section className="rt-section">
        <h4>
          {tx('Parte da rotina')} <small>{r.items.length}</small>
          <span className="rt-seg">
            {[
              ['board', 'Kanban'],
              ['list', 'Lista'],
              ['day', 'Diário'],
              ['week', 'Semana'],
              ['month', 'Mês']
            ].map(([k, l]) => (
              <button key={k} type="button" className={itemsView === k ? 'on' : ''} onClick={() => (click(), setItemsView(k))}>
                {tx(l)}
              </button>
            ))}
          </span>
        </h4>
        {itemsView === 'board' && r.items.length > 0 && (
          <ItemsBoard
            r={r}
            src={src}
            dayOff={!dayOn(r, rday)}
            columnOf={columnOf}
            isAuto={(it) => itemInfo(it, src, rday).done === true}
            onMove={moveCard}
            overtime={(!dayOn(r, rday) || r.items.some((i) => (i.addDates || []).includes(rday))) && <OvertimeBar r={r} run={run} now={now} click={click} />}
            onPatch={setItem}
            onRemove={removeItem}
            renderLinks={(it) => <ItemLinks rid={r.id} it={it} src={src} click={click} onChange={(patch) => setItem(it.id, patch)} />}
          />
        )}
        {itemsView === 'list' && (
          <ItemsList
            r={r}
            src={src}
            click={click}
            playSound={playSound}
            onPatch={setItem}
            onRemove={removeItem}
            onMove={(from, to) => {
              if (playSound) playSound('drop');
              upd((x) => {
                const items = [...x.items];
                const i = items.findIndex((y) => y.id === from);
                const j = items.findIndex((y) => y.id === to);
                if (i < 0 || j < 0) return {};
                const [moved] = items.splice(i, 1);
                items.splice(j, 0, moved);
                return { items };
              });
            }}
          />
        )}
        {itemsView === 'week' && <ItemsWeek r={r} upd={upd} click={click} src={src} />}
        {itemsView === 'month' && <ItemsMonth r={r} upd={upd} click={click} src={src} />}
        {(itemsView === 'day' || (itemsView === 'board' && !r.items.length)) && (
        <div className="rt-items">
          {r.items.length === 0 && <p className="rt-muted">{tx('Escreva uma atividade ou ligue hábitos, tarefas, flashcards, notas, Kanban e Pomodoro.')}</p>}
          {r.items.map((it, idx) => {
            const info = itemInfo(it, src, rday);
            const ans = todayAnswers.get(it.id) || [];
            const last = ans[ans.length - 1];
            const state = info.done === true || (last && last.ans === 'sim') ? 'yes' : last && last.ans === 'nao' ? 'no' : '';
            const notToday = !itemOn(r, it, rday);
            return (
              <div
                key={it.id}
                data-item-id={it.id}
                className={`rt-item ${info.missing ? 'is-missing' : ''} ${state ? `is-${state}` : ''} ${notToday ? 'is-not-today' : ''}`}
                // segurar 1 s (até em cima do nome) e arrastar: muda a atividade de lugar
                onPointerDown={(e) =>
                  startLongPressReorder(e, {
                    itemSelector: '.rt-items .rt-item',
                    ignore: 'button, select, a, .rt-links, .rt-pomo-slot, .np-emoji-pop',
                    getKey: (el) => el.getAttribute('data-item-id'),
                    onLift: () => click(),
                    onMove: (from, to) => {
                      if (playSound) playSound('drop');
                      upd((x) => {
                        const items = [...x.items];
                        const i = items.findIndex((y) => y.id === from);
                        const j = items.findIndex((y) => y.id === to);
                        if (i < 0 || j < 0) return {};
                        const [moved] = items.splice(i, 1);
                        items.splice(j, 0, moved);
                        return { items };
                      });
                    }
                  })
                }
              >
                <button
                  type="button"
                  className={`rt-check ${state === 'yes' ? 'on' : ''}`}
                  role="checkbox"
                  aria-checked={state === 'yes'}
                  disabled={info.missing || (info.done === true && it.type !== 'activity' && it.type !== 'pomodoro' && it.type !== 'deck' && it.type !== 'note' && it.type !== 'board')}
                  title={state === 'yes' ? tx('Feito hoje (clique para desmarcar)') : tx('Marcar como feito hoje')}
                  onClick={() => {
                    if (state === 'yes') {
                      click();
                      clearToday(r.id, it.id);
                      return;
                    }
                    if (playSound) playSound('success');
                    logAnswer({ rid: r.id, rname: r.name, itemId: it.id, label: info.label, type: it.type, ans: 'sim', checked: true });
                    // hábito ligado: marcar aqui já marca o hábito de hoje
                    if (it.type === 'habit' && it.ref) markHabit(pid, it.ref, `Rotina: ${r.name}`, rday);
                  }}
                >
                  {state === 'yes' ? <RtIcon name="check" size={14} /> : null}
                </button>
                {/* ícone: o emoji escolhido (ou o da ligação) */}
                <IconPickButton
                  className="rt-item-icon rt-item-icon-btn"
                  value={info.icon}
                  title={tx('Trocar o ícone desta atividade')}
                  playSound={playSound}
                  onChange={(v) => setItem(it.id, { emoji: v })}
                  onReset={it.emoji ? () => setItem(it.id, { emoji: null }) : null}
                  resetLabel={tx('Ícone original')}
                >
                  {info.icon ? <Emo value={info.icon} /> : <RtIcon name={it.type} />}
                </IconPickButton>
                <span className="rt-item-text">
                  {/* nome: muda só aqui na rotina (a ligação continua com o nome dela) */}
                  {it.type === 'activity' ? (
                    <input className="rt-item-edit" value={it.label} onChange={(ev) => setItem(it.id, { label: ev.target.value })} aria-label={tx('Atividade')} />
                  ) : (
                    <input
                      className="rt-item-edit"
                      value={it.name != null ? it.name : info.linkLabel}
                      placeholder={info.linkLabel}
                      onChange={(ev) => setItem(it.id, { name: ev.target.value })}
                      onBlur={(ev) => !ev.target.value.trim() && setItem(it.id, { name: null })}
                      title={tx('Nome nesta rotina (apague para voltar ao nome original)')}
                      aria-label={tx('Nome da atividade')}
                    />
                  )}
                  <small>
                    {tx(info.sub)} · <span className="rt-when">{tx(itemWhen(it))}</span>
                    {notToday && <span className="rt-not-today"> · {tx('hoje não')}</span>}
                  </small>
                </span>
                {state === 'yes' && <span className="rt-chip yes"><RtIcon name="check" size={11} /> {tx('feito hoje')}</span>}
                {state === 'no' && <span className="rt-chip no"><RtIcon name="x" size={11} /> {tx('não hoje')}</span>}
                <TimePick className="rt-item-time" optional iconOnly label={tx('Horário da atividade')} value={it.time || ''} onChange={(v) => setItem(it.id, { time: v })} title={tx('Horário (opcional): o Chefe avisa quando chegar')} />
                {/* ligações: um quadradinho por ligação (abre · × tira) e o + para ligar mais */}
                <ItemLinks rid={r.id} it={it} src={src} click={click} onChange={(patch) => setItem(it.id, patch)} />
                <span className="rt-item-tools">
                  <button type="button" className="rt-icon-btn" disabled={idx === 0} onClick={() => moveItem(it.id, -1)} title={tx('Subir')}>
                    <RtIcon name="up" />
                  </button>
                  <button type="button" className="rt-icon-btn" disabled={idx === r.items.length - 1} onClick={() => moveItem(it.id, 1)} title={tx('Descer')}>
                    <RtIcon name="down" />
                  </button>
                  <button type="button" className="rt-icon-btn danger" onClick={() => removeItem(it.id)} title={tx('Tirar da rotina')}>
                    <RtIcon name="x" />
                  </button>
                </span>
              </div>
            );
          })}
        </div>
        )}
        <form
          className="rt-add"
          onSubmit={(ev) => {
            ev.preventDefault();
            addActivity();
          }}
        >
          <input ref={inputRef} value={newText} onChange={(ev) => setNewText(ev.target.value)} placeholder={tx('Nova atividade… ex.: Responder os e-mails')} />
          <TimePick optional iconOnly label={tx('Horário da atividade')} value={newTime} onChange={setNewTime} title={tx('Horário (opcional)')} />
          <button type="submit" className="rt-btn primary" disabled={!newText.trim()}>
            <RtIcon name="plus" />
          </button>
        </form>
        <div className="rt-link-row">
          <span>{tx('Ligar:')}</span>
          {LINK_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              className={picker === t ? 'on' : ''}
              onClick={() => {
                if (t === 'pomodoro') {
                  addItem({ type: 'pomodoro', label: tx('Pomodoro') });
                  return;
                }
                click();
                setQ('');
                setPicker(picker === t ? null : t);
              }}
            >
              <RtIcon name={t} size={13} /> {tx(ITEM_TYPES[t].name)}
            </button>
          ))}
        </div>
        {picker && (
          <div className="rt-picker">
            <input autoFocus value={q} onChange={(ev) => setQ(ev.target.value)} placeholder={`${tx('Buscar')} ${tx(ITEM_TYPES[picker].name).toLowerCase()}…`} />
            <div className="rt-picker-list">
              {options.length === 0 && <p className="rt-muted">{tx('Nada para ligar aqui ainda.')}</p>}
              {options.slice(0, 60).map((o) => {
                const has = linked.has(`${picker}|${o.ref}`);
                return (
                  <button key={o.ref} type="button" disabled={has || (o.asType && linked.has(`${o.asType}|undefined`))} onClick={() => addItem(o.asType ? { type: o.asType, label: o.label } : { type: picker, ref: o.ref, label: o.label })}>
                    <span>{o.icon ? <Emo value={o.icon} /> : <RtIcon name={o.asType || picker} />}</span>
                    <b>{o.label}</b>
                    {o.sub && <small>{o.sub}</small>}
                    <em>{has ? tx('ligado') : <RtIcon name="plus" size={13} />}</em>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 🧠 chefe */}
      <section className="rt-section rt-chefe-pref">
        <ChefeSprite size={40} />
        <span>
          <b>{tx('O Chefe Cérebro pergunta a cada')}</b>
          <small>{tx('vale para todas as rotinas, enquanto estiverem rodando')}</small>
        </span>
        <select value={prefs.askEveryH} onChange={(ev) => (click(), updateRotinas((d) => ({ ...d, prefs: { ...d.prefs, askEveryH: Number(ev.target.value) } })))}>
          {ASK_EVERY.map((h) => (
            <option key={h} value={h}>
              {h < 1 ? tx('30 min') : `${h} h`}
            </option>
          ))}
        </select>
      </section>
    </div>
  );
}

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

/** Mês: os dias da rotina (pelos dias da semana) e, clicando, folgas ou dias extras */
function MonthCal({ r, upd, click }) {
  const [base, setBase] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const today = localDay();
  const first = new Date(base.y, base.m, 1);
  const lead = (first.getDay() + 6) % 7; // semana começa na segunda
  const count = new Date(base.y, base.m + 1, 0).getDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  const dkOf = (d) => `${base.y}-${String(base.m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const move = (n) => {
    click();
    setBase((b) => {
      const d = new Date(b.y, b.m + n, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  };
  const toggle = (dk) => {
    click();
    if ((r.feriasDates || []).includes(dk)) {
      setFerias(r, [dk], false); // tira o dia das férias
      return;
    }
    if (justOf(r, dk)) {
      setJust(r, [dk], null);
      return;
    }
    if (!(r.offDates || []).includes(dk)) giveBackGems(r, [dk]);
    const [y, m, d] = dk.split('-').map(Number);
    const weekly = (r.days || []).includes(new Date(y, m - 1, d).getDay());
    if (weekly) {
      const off = r.offDates || [];
      upd({ offDates: off.includes(dk) ? off.filter((x) => x !== dk) : [...off, dk].sort() });
    } else {
      const extra = r.extraDates || [];
      upd({ extraDates: extra.includes(dk) ? extra.filter((x) => x !== dk) : [...extra, dk].sort() });
    }
  };
  const monthOff = (r.offDates || []).filter((x) => x.startsWith(dkOf(1).slice(0, 7))).length;
  const monthExtra = (r.extraDates || []).filter((x) => x.startsWith(dkOf(1).slice(0, 7))).length;
  return (
    <div className="rt-month">
      <div className="rt-month-head">
        <button type="button" className="rt-icon-btn" onClick={() => move(-1)} aria-label={tx('Mês anterior')}>
          ‹
        </button>
        <b>
          {tx(MONTHS[base.m])} {base.y}
        </b>
        <button type="button" className="rt-icon-btn" onClick={() => move(1)} aria-label={tx('Próximo mês')}>
          ›
        </button>
      </div>
      <div className="rt-month-grid">
        {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((w) => (
          <small key={w}>{tx(w)}</small>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const dk = dkOf(d);
          const on = dayOn(r, dk);
          const off = (r.offDates || []).includes(dk);
          const extra = (r.extraDates || []).includes(dk);
          const fe = (r.feriasDates || []).includes(dk);
          const just = justOf(r, dk);
          return (
            <button
              key={dk}
              type="button"
              className={`${on ? 'on' : ''} ${fe ? 'fe' : just ? 'just' : off ? 'off' : ''} ${extra ? 'extra' : ''} ${dk === today ? 'today' : ''} ${dk < today ? 'past' : ''}`}
              onClick={() => toggle(dk)}
              title={fe ? tx('Férias (clique para tirar este dia)') : just ? `J · ${tx(reasonOf(just.why).name)} (${tx('clique para tirar')})` : off ? tx('Folga (clique para voltar)') : extra ? tx('Dia extra (clique para tirar)') : on ? tx('Clique para dar folga neste dia') : tx('Clique para incluir este dia')}
            >
              {d}
            </button>
          );
        })}
      </div>
      <p className="rt-month-legend">
        <span>
          <i className="on" /> {tx('rotina')}
        </span>
        <span>
          <i className="off" /> {tx('folga')} {monthOff ? `(${monthOff})` : ''}
        </span>
        <span>
          <i className="extra" /> {tx('dia extra')} {monthExtra ? `(${monthExtra})` : ''}
        </span>
        <em>{tx('Clique num dia para dar folga ou incluir.')}</em>
      </p>
    </div>
  );
}

const WD_ORDER = [1, 2, 3, 4, 5, 6, 0];
const MONTH_NAMES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const WD_NAMES = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** 📋 Planilha de Rotinas: a semana em horários (linhas) × dias (colunas) */
function RoutineSheet({ routines, now, click, onOpen, initialScope = 'week' }) {
  const [scope, setScope] = useState(initialScope); // 'week' | 'month'
  const [offset, setOffset] = useState(0); // semanas a partir desta
  const [mOffset, setMOffset] = useState(0); // meses a partir deste
  const today = localDay();
  const base = new Date();
  base.setHours(12, 0, 0, 0);
  const monday = new Date(base);
  monday.setDate(base.getDate() - ((base.getDay() + 6) % 7) + offset * 7);
  const days = WD_ORDER.map((_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return { dk: localDay(d.getTime()), wd: d.getDay(), n: d.getDate() };
  });
  const list = routines.filter((r) => !badTimeOf(r));
  const mins = list.flatMap((r) => (spanOf(r).night ? [0, 1440] : [hmToMin(r.start), hmToMin(r.end)]));
  const first = mins.length ? Math.floor(Math.min(...mins) / 60) : 8;
  const last = mins.length ? Math.ceil(Math.max(...mins) / 60) : 18;
  const hours = Array.from({ length: Math.max(1, last - first) }, (_, i) => first + i);
  // rotinas que acontecem naquele dia e encostam naquela hora
  const at = (dk, h) =>
    list.flatMap((r) => slotsOn(r, dk)).filter((x) => x.start < (h + 1) * 60 && x.end > h * 60);
  const nowMin = new Date(now).getHours() * 60 + new Date(now).getMinutes();
  const weekLabel = `${days[0].n}/${String(monday.getMonth() + 1).padStart(2, '0')} – ${days[6].n}`;
  const totalWeek = (r) => days.filter((d) => !r.disabled && dayOn(r, d.dk)).length * spanOf(r).len;
  // mês
  const mBase = new Date(base.getFullYear(), base.getMonth() + mOffset, 1);
  const mDays = Array.from({ length: new Date(mBase.getFullYear(), mBase.getMonth() + 1, 0).getDate() }, (_, i) => {
    const d = new Date(mBase.getFullYear(), mBase.getMonth(), i + 1, 12);
    return { dk: localDay(d.getTime()), n: i + 1 };
  });
  const mLead = (mBase.getDay() + 6) % 7;
  const monthLabel = `${tx(MONTH_NAMES[mBase.getMonth()])} ${mBase.getFullYear()}`;
  const totalMonth = (r) => mDays.filter((d) => !r.disabled && dayOn(r, d.dk)).length * spanOf(r).len;
  const onDay = (dk) => list.filter((r) => !r.disabled && dayOn(r, dk)).sort((a, b) => String(a.start).localeCompare(String(b.start)));
  const isWeek = scope === 'week';

  return (
    <div className="rt-sheet">
      <div className="rt-sheet-head">
        <h4>
          <RtIcon name="table" /> {tx('Planilha de Rotinas')}
        </h4>
        <span className="rt-seg">
          <button type="button" className={isWeek ? 'on' : ''} onClick={() => (click(), setScope('week'))}>
            {tx('Semana')}
          </button>
          <button type="button" className={!isWeek ? 'on' : ''} onClick={() => (click(), setScope('month'))}>
            {tx('Mês')}
          </button>
        </span>
        <div className="rt-sheet-nav">
          <button type="button" className="rt-icon-btn" onClick={() => (click(), isWeek ? setOffset((o) => o - 1) : setMOffset((o) => o - 1))} aria-label={isWeek ? tx('Semana anterior') : tx('Mês anterior')}>
            ‹
          </button>
          <button type="button" className="rt-btn" onClick={() => (click(), isWeek ? setOffset(0) : setMOffset(0))} disabled={isWeek ? offset === 0 : mOffset === 0}>
            {isWeek ? tx('Esta semana') : tx('Este mês')}
          </button>
          <span>{isWeek ? weekLabel : monthLabel}</span>
          <button type="button" className="rt-icon-btn" onClick={() => (click(), isWeek ? setOffset((o) => o + 1) : setMOffset((o) => o + 1))} aria-label={isWeek ? tx('Próxima semana') : tx('Próximo mês')}>
            ›
          </button>
        </div>
      </div>
      {!list.length ? (
        <p className="rt-muted">{tx('Crie uma rotina para ela aparecer aqui.')}</p>
      ) : (
        <>
          {!isWeek && (
            <div className="rt-month-sheet">
              {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((w) => (
                <small key={w}>{tx(w)}</small>
              ))}
              {Array.from({ length: mLead }, (_, i) => (
                <span key={`e${i}`} />
              ))}
              {mDays.map((d) => {
                const rs = onDay(d.dk);
                return (
                  <div key={d.dk} className={`rt-mday ${d.dk === today ? 'today' : ''} ${d.dk < today ? 'past' : ''}`}>
                    <b>{d.n}</b>
                    {rs.map((r) => (
                      <button key={r.id} type="button" className="rt-mcell" style={{ '--rt': r.color }} onClick={() => (click(), onOpen(r.id))} title={`${r.name} · ${r.start}–${r.end}`}>
                        <span><Emo value={r.emoji} /></span> <em>{r.name}</em>
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
          {isWeek && (
          <div className="rt-grid-wrap">
            <table className="rt-grid">
              <thead>
                <tr>
                  <th />
                  {days.map((d) => (
                    <th key={d.dk} className={d.dk === today ? 'today' : ''}>
                      {tx(WD_NAMES[d.wd])} <small>{d.n}</small>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {hours.map((h) => (
                  <tr key={h}>
                    <th>{String(h).padStart(2, '0')}:00</th>
                    {days.map((d) => {
                      const here = at(d.dk, h);
                      const isNow = d.dk === today && nowMin >= h * 60 && nowMin < (h + 1) * 60;
                      return (
                        <td key={d.dk} className={`${d.dk === today ? 'today' : ''} ${isNow ? 'now' : ''}`}>
                          {here.map(({ r, start, tail }) => {
                            const startsHere = !tail && Math.floor(start / 60) === h;
                            return (
                              <button key={`${r.id}${tail ? '-t' : ''}`} type="button" className={`rt-cell ${startsHere ? 'start' : ''}`} style={{ '--rt': r.color }} onClick={() => (click(), onOpen(r.id))} title={`${r.name} · ${r.start}–${r.end}`}>
                                {startsHere ? (
                                  <>
                                    <span><Emo value={r.emoji} /></span> {r.name} <small>{r.start}</small>
                                  </>
                                ) : (
                                  // nas horas seguintes, só o emoji (para saber qual rotina continua ali)
                                  <span className="rt-cell-emoji"><Emo value={r.emoji} /></span>
                                )}
                              </button>
                            );
                          })}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}

          <table className="rt-list-table">
            <thead>
              <tr>
                <th>{tx('Rotina')}</th>
                <th>{tx('Dias')}</th>
                <th>{tx('Início')}</th>
                <th>{tx('Fim')}</th>
                <th>{tx('Duração')}</th>
                <th>{isWeek ? tx('Na semana') : tx('No mês')}</th>
                <th>{tx('Itens')}</th>
              </tr>
            </thead>
            <tbody>
              {list
                .slice()
                .sort((a, b) => String(a.start).localeCompare(String(b.start)))
                .map((r) => (
                  <tr key={r.id} className={r.disabled ? 'is-disabled' : ''} onClick={() => (click(), onOpen(r.id))}>
                    <td>
                      <span className="rt-dot" style={{ background: r.color }} /> <Emo value={r.emoji} /> {r.name}
                      {r.disabled && <small> · {tx('desativada')}</small>}
                    </td>
                    <td>{tx(daysText(r.days))}</td>
                    <td>{r.start}</td>
                    <td>{r.end}</td>
                    <td>{fmtHours(spanOf(r).len * 60000)}</td>
                    <td>{fmtHours((isWeek ? totalWeek(r) : totalMonth(r)) * 60000)}</td>
                    <td>{(r.items || []).length}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
const badTimeOf = (r) => !spanOf(r);

const WD_LABEL = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const itemLabel = (it, src) => itemInfo(it, src).label || it.label || '';

/** Parte da rotina · Semana: em quais dias da semana cada item acontece (folga travada) */
function ItemsWeek({ r, upd, click, src }) {
  if (!r.items.length) return <p className="rt-muted">{tx('Adicione itens embaixo para escolher os dias.')}</p>;
  const toggle = (it, d) => {
    click();
    const cur = Array.isArray(it.wdays) ? it.wdays : r.days.slice();
    const next = cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d];
    // todos os dias da rotina marcados = volta a ser "todo dia"
    const all = r.days.every((x) => next.includes(x));
    upd((x) => ({ items: x.items.map((i) => (i.id === it.id ? { ...i, wdays: all ? null : next.sort() } : i)) }));
  };
  return (
    <div className="rt-iw-wrap">
      <table className="rt-iw">
        <thead>
          <tr>
            <th />
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <th key={d} className={r.days.includes(d) ? '' : 'off'}>
                {tx(WD_LABEL[d])}
                {!r.days.includes(d) && <small>{tx('folga')}</small>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {r.items.map((it) => (
            <tr key={it.id}>
              <th>{itemLabel(it, src)}</th>
              {[1, 2, 3, 4, 5, 6, 0].map((d) => {
                const off = !r.days.includes(d);
                const on = !off && (!Array.isArray(it.wdays) || it.wdays.includes(d));
                return (
                  <td key={d} className={off ? 'off' : ''}>
                    <button type="button" className={`rt-iw-cell ${on ? 'on' : ''}`} disabled={off} onClick={() => toggle(it, d)} title={off ? tx('Dia de folga da rotina') : on ? tx('Tirar deste dia') : tx('Colocar neste dia')}>
                      {on ? <RtIcon name="check" size={13} /> : off ? '—' : ''}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="rt-muted">{tx('Dias de folga da rotina ficam travados. Para datas específicas, use o Mês.')}</p>
    </div>
  );
}

/** Parte da rotina · Mês: escolher um item e clicar nos dias (folga não aceita atividade) */
function ItemsMonth({ r, upd, click, src }) {
  const [pick, setPick] = useState(() => (r.items[0] ? r.items[0].id : null));
  const [base, setBase] = useState(() => ({ y: new Date().getFullYear(), m: new Date().getMonth() }));
  const it = r.items.find((x) => x.id === pick) || r.items[0] || null;
  if (!it) return <p className="rt-muted">{tx('Adicione itens embaixo para escolher os dias.')}</p>;
  const today = localDay();
  const n = new Date(base.y, base.m + 1, 0).getDate();
  const lead = (new Date(base.y, base.m, 1).getDay() + 6) % 7;
  const dks = Array.from({ length: n }, (_, i) => `${base.y}-${String(base.m + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`);
  const move = (k) => {
    click();
    setBase((b) => {
      const d = new Date(b.y, b.m + k, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  };
  const toggle = (dk) => {
    click();
    const on = itemOn(r, it, dk);
    upd((x) => ({
      items: x.items.map((i) => {
        if (i.id !== it.id) return i;
        const add = (i.addDates || []).filter((d) => d !== dk);
        const skip = (i.skipDates || []).filter((d) => d !== dk);
        // a regra da semana sem os ajustes deste dia
        const plain = itemOn(r, { ...i, addDates: [], skipDates: [] }, dk);
        if (on) return { ...i, addDates: add, skipDates: plain ? [...skip, dk].sort() : skip };
        return { ...i, skipDates: skip, addDates: plain ? add : [...add, dk].sort() };
      })
    }));
  };
  const offCount = dks.filter((dk) => !dayOn(r, dk)).length;
  const itemDays = dks.filter((dk) => itemOn(r, it, dk)).length;
  return (
    <div className="rt-im">
      <div className="rt-im-items">
        {r.items.map((x) => (
          <button key={x.id} type="button" className={x.id === it.id ? 'on' : ''} onClick={() => (click(), setPick(x.id))}>
            {itemLabel(x, src)}
          </button>
        ))}
      </div>
      <div className="rt-month-head">
        <button type="button" className="rt-icon-btn" onClick={() => move(-1)} aria-label={tx('Mês anterior')}>
          ‹
        </button>
        <b>
          {tx(MONTH_NAMES[base.m])} {base.y}
        </b>
        <button type="button" className="rt-icon-btn" onClick={() => move(1)} aria-label={tx('Próximo mês')}>
          ›
        </button>
      </div>
      <div className="rt-month-grid">
        {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((w) => (
          <small key={w}>{tx(w)}</small>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`e${i}`} />
        ))}
        {dks.map((dk) => {
          const off = !dayOn(r, dk);
          const on = !off && itemOn(r, it, dk);
          return (
            <button
              key={dk}
              type="button"
              disabled={off}
              className={`${on ? 'on' : ''} ${off ? 'off' : ''} ${dk === today ? 'today' : ''} ${dk < today ? 'past' : ''}`}
              onClick={() => toggle(dk)}
              title={off ? tx('Folga: sem atividade neste dia') : on ? tx('Tirar o item deste dia') : tx('Colocar o item neste dia')}
            >
              {Number(dk.slice(8))}
            </button>
          );
        })}
      </div>
      <p className="rt-month-legend">
        <span>
          <i className="on" /> {tx('com este item')} ({itemDays})
        </span>
        <span>
          <i className="off" /> {tx('folga')} ({offCount})
        </span>
        <em>{tx('Clique num dia para colocar ou tirar o item.')}</em>
      </p>
    </div>
  );
}

const LINKABLE = ['skill', 'mission', 'habit', 'list', 'task', 'deck', 'note', 'board']; // o Pomodoro tem botão próprio

/** Quadradinhos das ligações de uma atividade (combinar várias; abrir; tirar) */
const fmtMinLabel = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m}min`);

/** minutos (1 a 600): dá para apagar tudo e digitar outro número */
function MinutesInput({ value, onChange }) {
  const [draft, setDraft] = useState(null);
  return (
    <input
      type="number"
      min="1"
      max="600"
      value={draft ?? value}
      aria-label={tx('Minutos')}
      onChange={(ev) => {
        const v = ev.target.value;
        const n = Math.round(Number(v));
        const ok = n >= 1 && n <= 600;
        setDraft(ok ? null : v);
        if (ok) onChange(n);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

function ItemLinks({ rid, it, src, click, onChange }) {
  const [open, setOpen] = useState(null); // o botão + em que a janelinha está presa
  const [pomoMin, setPomoMin] = useState(25); // tempo do Pomodoro ao ligar
  const savedTimes = useRoutineTimes(); // aba Rotina do Pomodoro
  const [pomoMenu, setPomoMenu] = useState(null); // { link, anchor } (link null = ainda sem Pomodoro)
  // ⏱️ "você tem X para finalizar": um timer na tela com o nome da atividade
  const startTimer = (l) => {
    const info = itemInfo(it, src);
    const minutes = l.primary ? it.minutes || 25 : l.minutes || 25;
    const detail = { key: `${rid}:${it.id}:${l.id}`, title: info.label, emoji: emoText(info.icon) || '⏱️', seconds: minutes * 60 };
    if (DOCK_KIND) dockCall('rotinaTimer', detail);
    else window.dispatchEvent(new CustomEvent('orbe-rotina-timer', { detail }));
  };
  const setLinkMinutes = (l, m) => {
    const minutes = Math.max(1, Math.min(600, Math.round(Number(m) || 0)));
    if (l.primary) onChange({ minutes });
    else onChange({ links: (it.links || []).map((x) => (x.id === l.id ? { ...x, minutes } : x)) });
  };
  const [type, setType] = useState('skill');
  const [q, setQ] = useState('');
  const links = itemLinks(it);
  const has = new Set(links.map((l) => `${l.type}|${l.ref}`));
  const add = (link) => {
    click();
    if (has.has(`${link.type}|${link.ref}`)) return;
    onChange({ links: [...(it.links || []), { id: rtUid('l'), ...link }] });
    setOpen(null);
    setPomoMenu(null);
  };
  const remove = (l) => {
    click();
    if (l.primary) {
      // tirar a ligação principal: vira uma atividade com o mesmo nome
      const label = itemInfo(it, src).label;
      onChange({ type: 'activity', ref: null, label, name: null });
    } else onChange({ links: (it.links || []).filter((x) => x.id !== l.id) });
  };
  const opts = optionsFor(type, src).filter((o) => !q.trim() || `${o.label} ${o.sub || ''}`.toLowerCase().includes(q.trim().toLowerCase()));
  const pomos = links.filter((l) => l.type === 'pomodoro');
  const chip = (l) => {
    const info = itemInfo({ type: l.type, ref: l.ref }, src);
    return (
      <span key={l.id} className={`rt-link ${info.missing ? 'is-missing' : ''}`} title={`${tx(ITEM_TYPES[l.type] ? ITEM_TYPES[l.type].name : '')}: ${info.label}`}>
        <button
          type="button"
          className="rt-link-open"
          onClick={(e) => {
            click();
            // Pomodoro: o menu "você tem X para finalizar"
            if (l.type === 'pomodoro') {
              setPomoMenu({ link: l, anchor: e.currentTarget });
              return;
            }
            if (DOCK_KIND) dockCall('openRotinaItem', { type: l.type, ref: l.ref });
            else openItem({ type: l.type, ref: l.ref });
          }}
        >
          {info.icon && l.type !== 'pomodoro' ? <Emo value={info.icon} /> : <RtIcon name={l.type} size={13} />}
          {l.type === 'pomodoro' && <em className="rt-link-min">{fmtMinLabel(l.primary ? it.minutes || 25 : l.minutes || 25)}</em>}
        </button>
        <button type="button" className="rt-link-x" onClick={() => remove(l)} title={tx('Tirar esta ligação')} aria-label={tx('Tirar esta ligação')}>
          <RtIcon name="x" size={9} />
        </button>
      </span>
    );
  };
  return (
    <>
    <span
      className="rt-links"
      // muitas ligações: a rodinha anda para o lado
      onWheel={(e) => {
        const el = e.currentTarget;
        if (el.scrollWidth > el.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) el.scrollLeft += e.deltaY;
      }}
    >
      {links.filter((l) => l.type !== 'pomodoro').map(chip)}
      <span className="rt-link-add-wrap">
        <button type="button" className={`rt-link rt-link-add ${open ? 'on' : ''}`} onClick={(e) => {
            const b = e.currentTarget;
            click();
            setQ('');
            setOpen((v) => (v ? null : b));
          }} title={tx('Ligar a uma habilidade, missão, hábito, tarefa…')}>
          <RtIcon name="plus" size={13} />
        </button>
        {open && (
          <AnchoredPop anchor={open} onClose={() => setOpen(null)}>
              <div className="rt-link-pop-types">
                {LINKABLE.map((t) => (
                  <button key={t} type="button" className={type === t ? 'on' : ''} onClick={() => (click(), setType(t), setQ(''))} title={tx(ITEM_TYPES[t].name)}>
                    <RtIcon name={t} size={13} />
                  </button>
                ))}
              </div>
              <b className="rt-link-pop-title">{tx(ITEM_TYPES[type].name)}</b>
              <input autoFocus value={q} onChange={(ev) => setQ(ev.target.value)} placeholder={tx('Buscar…')} />
              <div className="rt-link-pop-list">
                {opts.length === 0 && <small className="rt-muted">{tx('Nada para ligar aqui ainda.')}</small>}
                {opts.slice(0, 40).map((o) => {
                  const already = has.has(`${o.asType || type}|${o.asType ? undefined : o.ref}`);
                  return (
                    <button key={o.ref} type="button" disabled={already} onClick={() => add(o.asType ? { type: o.asType, ref: null } : { type, ref: o.ref })}>
                      <span>{o.icon ? <Emo value={o.icon} /> : <RtIcon name={o.asType || type} size={12} />}</span>
                      <em>{o.label}</em>
                      {already && <small>{tx('ligado')}</small>}
                    </button>
                  );
                })}
              </div>
          </AnchoredPop>
        )}
      </span>
    </span>
    {/* Pomodoro: separado das outras ligações, ao lado do horário */}
    <span className="rt-pomo-slot">
      {pomos.map(chip)}
      {pomos.length === 0 && (
        <button
          type="button"
          className={`rt-link rt-link-add ${pomoMenu ? 'on' : ''}`}
          onClick={(e) => {
            const anchor = e.currentTarget;
            click();
            setPomoMenu((v) => (v ? null : { link: null, anchor }));
          }}
          title={tx('Colocar um Pomodoro nesta atividade')}
          aria-label={tx('Colocar um Pomodoro nesta atividade')}
        >
          <RtIcon name="pomodoro" size={14} />
        </button>
      )}
      {pomoMenu && (() => {
        // sempre a ligação atual (a guardada no clique ficaria com o tempo antigo)
        const l = pomoMenu.link && links.find((x) => x.id === pomoMenu.link.id);
        if (pomoMenu.link && !l) return null;
        const minutes = !l ? pomoMin : l.primary ? it.minutes || 25 : l.minutes || 25;
        const setMin = (m) => (l ? setLinkMinutes(l, m) : setPomoMin(m));
        return (
          <AnchoredPop anchor={pomoMenu.anchor} className="rt-pomo-pop" width={240} onClose={() => setPomoMenu(null)}>
              <b className="rt-link-pop-title">
                <RtIcon name="pomodoro" size={13} /> {tx('Pomodoro desta atividade')}
              </b>
              <div className="rt-pomo-set">
                <span>{tx('Você tem')}</span>
                <MinutesInput value={minutes} onChange={setMin} />
                <span>{tx('min para finalizar')}</span>
              </div>
              {savedTimes.length > 0 && (
                <div className="rt-pomo-saved">
                  {savedTimes.map((x) => (
                    <button key={x.id} type="button" className={Number(minutes) === x.minutes ? 'on' : ''} onClick={() => (click(), setMin(x.minutes))} title={x.label}>
                      {x.label} · {fmtMinLabel(x.minutes)}
                    </button>
                  ))}
                </div>
              )}
              {!l ? (
                <button type="button" className="rt-btn primary" onClick={() => add({ type: 'pomodoro', ref: null, minutes: Math.max(1, Math.min(600, Math.round(Number(pomoMin) || 25))) })}>
                  <RtIcon name="pomodoro" /> {tx('Colocar nesta atividade')}
                </button>
              ) : (
              <>
              <button
                type="button"
                className="rt-btn primary"
                onClick={() => {
                  click();
                  startTimer(l);
                  setPomoMenu(null);
                }}
              >
                <RtIcon name="play" /> {tx('Iniciar ({t})', { t: fmtMinLabel(minutes) })}
              </button>
              <button
                type="button"
                className="rt-btn"
                onClick={() => {
                  click();
                  setPomoMenu(null);
                  if (DOCK_KIND) dockCall('openRotinaItem', { type: 'pomodoro', ref: null });
                  else openItem({ type: 'pomodoro', ref: null });
                }}
              >
                {tx('Abrir o Pomodoro')}
              </button>
              </>
              )}
          </AnchoredPop>
        );
      })()}
    </span>
    </>
  );
}

/** escolher quantos diamantes: 0, 1, 2, 5 ou outro (o "Outro" vira o campo, no mesmo lugar) */
function GemPick({ label, hint, value, onChange, danger = false }) {
  const opts = [0, 1, 2, 5];
  const [custom, setCustom] = useState(!opts.includes(value));
  return (
    <div className={`rt-gem-row ${danger ? 'is-danger' : ''}`}>
      <span className="rt-gem-lbl">
        <b>{label}</b>
        <small>{hint}</small>
      </span>
      <span className="rt-gem-opts">
        {opts.map((v) => (
          <button key={v} type="button" className={!custom && value === v ? 'on' : ''} onClick={() => (setCustom(false), onChange(v))}>
            {v === 0 ? tx('nada') : v}
          </button>
        ))}
        {custom ? (
          <input
            className="on"
            type="number"
            min={0}
            max={100}
            autoFocus
            value={value}
            aria-label={label}
            onChange={(e) => onChange(Math.max(0, Math.min(100, Math.round(Number(e.target.value)) || 0)))}
            onBlur={() => opts.includes(value) && setCustom(false)}
          />
        ) : (
          <button type="button" onClick={() => setCustom(true)} title={tx('Outro valor (até 100)')}>
            {tx('Outro')}
          </button>
        )}
      </span>
    </div>
  );
}

/** 🏖️ Folga extra: escolher em quais dias da rotina usar as folgas resgatadas */
/** hora extra dentro do Kanban: cronômetro ou os minutos que você já fez */
function OvertimeBar({ r, run, now, click }) {
  const [min, setMin] = useState('');
  const on = run && run.extraAt;
  return (
    <span className="rt-kb-extra">
      <button type="button" className={`rt-btn rt-overtime ${on ? 'on' : ''}`} onClick={() => (click(), on ? stopOvertime(r) : startOvertime(r))} title={on ? tx('Parar e guardar no banco de horas') : tx('Liga um cronômetro; o tempo vai para o banco de horas')}>
        <RtIcon name={on ? 'stop' : 'extra'} /> {on ? tx('Parar hora extra') : tx('Contar como hora extra')} {on && <b>{fmtClock(now - run.extraAt)}</b>}
      </button>
      {!on && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            click();
            if (addOvertime(r, min)) setMin('');
          }}
        >
          <label>
            {tx('ou já fiz')} <input type="number" min="1" max="1440" value={min} onChange={(e) => setMin(e.target.value)} aria-label={tx('Minutos de hora extra')} /> {tx('min')}
          </label>
          <button type="submit" className="rt-btn" disabled={!(Number(min) >= 1)}>
            {tx('Guardar')}
          </button>
        </form>
      )}
    </span>
  );
}

function FolgaPick({ r, credits, click, tab }) {
  return (
    <div className="rt-folga-pick">
      {tab === 'f' && <FolgaDays r={r} credits={credits} click={click} />}
      {tab === 'fe' && <FeriasPick r={r} click={click} />}
      {tab === 'j' && <JustPick r={r} click={click} />}
    </div>
  );
}

const shortDay = (dk) => `${dk.slice(8)}/${dk.slice(5, 7)}${dk.slice(0, 4) === localDay().slice(0, 4) ? '' : `/${dk.slice(0, 4)}`}`;

/** FE: férias desta rotina. Quantos dias quiser, em qualquer mês; não acontece e não conta falta */
function FeriasPick({ r, click }) {
  const today = localDay();
  const dates = r.feriasDates || [];
  const marked = new Set(dates);
  const [from, setFrom] = useState(today);
  const [n, setN] = useState('7');
  const [base, setBase] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }));
  const count = Math.max(0, Math.min(366, Math.round(Number(n)) || 0));
  const plan = /^\d{4}-\d{2}-\d{2}$/.test(from) ? daysFrom(from, count) : [];
  const move = (k) => {
    click();
    setBase((b) => {
      const d = new Date(b.y, b.m + k, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  };
  const month = `${base.y}-${String(base.m + 1).padStart(2, '0')}`;
  const lead = (new Date(base.y, base.m, 1).getDay() + 6) % 7;
  const total = new Date(base.y, base.m + 1, 0).getDate();
  const inMonth = dates.filter((dk) => dk.startsWith(month)).length;
  return (
    <div className="rt-ferias">
      <p>{tx('Nos dias de férias esta rotina não acontece, não cobra e não conta falta. Vale também para dias que já passaram.')}</p>
      <div className="rt-ferias-plan">
        <label>
          <span>{tx('A partir de')}</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          <span>{tx('Quantos dias')}</span>
          <input type="number" min="1" max="366" value={n} onChange={(e) => setN(e.target.value)} />
        </label>
        <button
          type="button"
          className="rt-btn primary"
          disabled={!plan.length}
          onClick={() => {
            click();
            setFerias(r, plan, true);
            setBase({ y: Number(from.slice(0, 4)), m: Number(from.slice(5, 7)) - 1 });
          }}
        >
          <RtIcon name="plus" size={13} /> {plan.length ? tx('Marcar até {d}', { d: shortDay(plan[plan.length - 1]) }) : tx('Marcar')}
        </button>
      </div>
      <div className="rt-month">
        <div className="rt-month-head">
          <button type="button" className="rt-icon-btn" onClick={() => move(-1)} aria-label={tx('Mês anterior')}>
            ‹
          </button>
          <b>
            {tx(MONTHS[base.m])} {base.y}
            {inMonth > 0 && <em className="rt-ferias-n"> · {tx('{n} dia(s) de férias', { n: inMonth })}</em>}
          </b>
          <button type="button" className="rt-icon-btn" onClick={() => move(1)} aria-label={tx('Próximo mês')}>
            ›
          </button>
        </div>
        <div className="rt-month-grid">
          {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((w) => (
            <small key={w}>{tx(w)}</small>
          ))}
          {Array.from({ length: lead }, (_, i) => (
            <span key={`e${i}`} />
          ))}
          {Array.from({ length: total }, (_, i) => {
            const dk = `${month}-${String(i + 1).padStart(2, '0')}`;
            const fe = marked.has(dk);
            return (
              <button key={dk} type="button" aria-pressed={fe} className={`${fe ? 'fe' : dayOn(r, dk) ? 'on' : ''} ${dk === today ? 'today' : ''}`} title={fe ? tx('Férias (clique para tirar este dia)') : tx('Clique para marcar férias neste dia')} onClick={() => (click(), setFerias(r, [dk], !fe))}>
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>
      {dates.length > 0 && (
        <div className="rt-ferias-list">
          {periods(dates).map((x) => (
            <span key={x.from}>
              <b className="rt-folga-badge is-fe">{tx('FE')}</b>
              {x.n > 1 ? `${shortDay(x.from)} ${tx('a')} ${shortDay(x.to)}` : shortDay(x.from)} · {tx('{n} dia(s)', { n: x.n })}
              <button type="button" onClick={() => (click(), setFerias(r, daysFrom(x.from, x.n), false))} title={tx('Tirar estas férias')} aria-label={tx('Tirar estas férias')}>
                <RtIcon name="x" size={11} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function FolgaDays({ r, credits, click }) {
  const today = routineDay(r);
  // os próximos 21 dias em que a rotina acontece (ou que já viraram folga extra)
  const days = [];
  for (let i = 0; i < 28 && days.length < 14; i += 1) {
    const d = new Date(`${today}T12:00:00`);
    d.setDate(d.getDate() + i);
    const dk = localDay(d.getTime());
    const extra = (r.folgaDates || []).includes(dk);
    if (extra || dayOn(r, dk)) days.push({ dk, d, extra });
  }
  // dias perdidos (e os que já viraram folga): a folga também apaga a falta
  const limit = localDay(Date.now() - 60 * 86400000);
  const lost = [...new Set([...missedOf().filter((a) => a.rid === r.id).map((a) => a.date), ...(r.folgaDates || [])])]
    .filter((dk) => dk < today && dk >= limit)
    .sort()
    .reverse()
    .slice(0, 14);
  return (
    <div>
      <p>
        {credits > 0
          ? tx('Você tem {n} folga(s) para usar. Escolha o(s) dia(s): a rotina não acontece e não cobra nada.', { n: credits })
          : tx('Nenhuma folga pendente. Ganhe resgatando uma recompensa com “F Folgar” nos Diamantes.')}
      </p>
      <div className="rt-folga-days">
        {days.map(({ dk, d, extra }) => (
          <button
            key={dk}
            type="button"
            className={extra ? 'on' : ''}
            disabled={!extra && credits <= 0}
            onClick={() => {
              click();
              if (extra) unuseFolgaDay(r, dk);
              else spendFolgaDay(r, dk);
            }}
            title={extra ? tx('Folga extra (clique para desfazer e a folga volta)') : tx('Usar uma folga neste dia')}
          >
            <small>{dk === today ? tx('hoje') : tx(WD[d.getDay()])}</small>
            <b>{d.getDate()}</b>
            {extra && <em className="rt-folga-badge">F</em>}
          </button>
        ))}
      </div>
      {lost.length > 0 && (
        <>
          <p className="rt-folga-lost">{tx('Dias perdidos: use uma folga e a falta some.')}</p>
          <div className="rt-folga-days">
            {lost.map((dk) => {
              const used = (r.folgaDates || []).includes(dk);
              return (
                <button key={dk} type="button" className={used ? 'on' : 'is-lost'} disabled={!used && credits <= 0} onClick={() => (click(), used ? unuseFolgaDay(r, dk) : spendFolgaDay(r, dk))} title={used ? tx('Folga extra (clique para desfazer e a folga volta)') : tx('Usar uma folga neste dia')}>
                  <small>{used ? tx('folga') : tx('falta')}</small>
                  <b>{shortDay(dk)}</b>
                  {used && <em className="rt-folga-badge">F</em>}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/** ⏳ usar o banco de horas num dia: a rotina termina mais cedo nele */
function BankUsePick({ r, left, click, onDone }) {
  const [dk, setDk] = useState(null);
  const [min, setMin] = useState(Math.min(60, Math.floor(left)));
  const today = routineDay(r);
  const days = [];
  for (let i = 0; i < 28 && days.length < 14; i += 1) {
    const d = new Date(`${today}T12:00:00`);
    d.setDate(d.getDate() + i);
    const k = localDay(d.getTime());
    if (dayOn(r, k)) days.push({ dk: k, d, short: Math.round(Number((r.shortDates || {})[k]) || 0) });
  }
  const dur = (spanOf(r) || { len: 0 }).len;
  return (
    <div className="rt-bank-pick">
      <p>{tx('Escolha o dia e quanto tempo usar: a rotina termina mais cedo nesse dia (se cobrir tudo, vira folga).')}</p>
      <div className="rt-folga-days">
        {days.map(({ dk: k, d, short }) => (
          <button key={k} type="button" className={dk === k ? 'on' : ''} onClick={() => (click(), setDk(k))} title={short ? tx('Já usa {t} aqui', { t: fmtHours(short * 60000) }) : ''}>
            <small>{k === today ? tx('hoje') : tx(WD[d.getDay()])}</small>
            <b>{d.getDate()}</b>
            {short > 0 && <em className="rt-bank-dot">−{short >= 60 ? `${Math.floor(short / 60)}h` : `${short}m`}</em>}
          </button>
        ))}
      </div>
      <div className="rt-pomo-set">
        <span>{tx('Usar')}</span>
        <input type="number" min={1} max={Math.floor(left)} value={min} onChange={(e) => setMin(Math.max(1, Math.min(Math.floor(left), Math.round(Number(e.target.value)) || 1)))} aria-label={tx('Minutos')} />
        <span>{tx('min')}</span>
        {dur > 0 && min >= dur && <small className="rt-extra">{tx('cobre a rotina inteira: vira folga')}</small>}
        <button
          type="button"
          className="rt-btn primary"
          disabled={!dk}
          onClick={() => {
            click();
            if (spendOvertimeOnDay(r, dk, min) > 0) onDone();
          }}
        >
          {tx('Usar')}
        </button>
      </div>
    </div>
  );
}
