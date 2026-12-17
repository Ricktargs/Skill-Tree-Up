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
  delayDebt,
  finishRun,
  continueRun,
  extraBank,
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
  statusOf,
  stopRun,
  takeFocusId,
  clearFocusId,
  updateRotinas,
  updateRoutine,
  useRotinas,
  workedMs
} from './rotinasStore.js';
import { itemInfo, openItem, optionsFor, readSources } from './rotinasItems.js';
import { chefeClearRoutine, summonChefe } from './rotinasEngine.js';
import { markHabit } from '../modes/organizador/habits.js';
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
import Emo, { IconPickButton } from '../shared/Emo.jsx';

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
  if (d.length === 7) return 'todo dia';
  if (d.join() === '1,2,3,4,5') return 'seg a sex';
  if (d.join() === '0,6') return 'fim de semana';
  return d.map((x) => WD[x].toLowerCase()).join(', ') || 'nenhum dia';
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
          {!isMobile && <WindowSizes view={view} onChange={changeView} fullLabel="Tela cheia" dockKind="rotinas" />}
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
                        {t.start}–{t.end} · {tx(daysText(t.days))}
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
  const [calView, setCalView] = useState('week'); // 'week' | 'month'
  const [itemsView, setItemsView] = useState('day'); // Parte da rotina: 'day' | 'week' | 'month'
  const todayItems = itemsOn(r);
  const [picker, setPicker] = useState(null); // tipo sendo ligado
  const [q, setQ] = useState('');
  const [newText, setNewText] = useState('');
  const [newTime, setNewTime] = useState('');
  const inputRef = useRef(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- log muda quando o Chefe anota
  const todayAnswers = useMemo(() => new Map((r.items || []).map((i) => [i.id, answeredToday(r.id, i.id)])), [r, log]);

  const s = hmToMin(r.start);
  const e = hmToMin(r.end);
  const badTime = s === null || e === null || e <= s;
  const total = !badTime ? (e - s) * 60000 : 0;
  const live = st.status === 'running' || st.status === 'paused';
  const left = live ? st.end - now : st.status === 'waiting' ? st.start - now : 0;
  const progress = live && total ? Math.min(1, Math.max(0, (now - st.start) / total)) : st.status === 'done' ? 1 : 0;
  const worked = workedMs(run, now, st.end || Infinity);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- log muda quando anota/paga
  const debt = useMemo(() => delayDebt(r.id, log), [r.id, log]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- log muda quando anota/paga
  const bank = useMemo(() => extraBank(r.id, log), [r.id, log]);
  const payingMin = run && run.payAt ? Math.floor((now - run.payAt) / 60000) : 0;

  const addItem = (item) => {
    click();
    upd((x) => ({ items: [...x.items, { id: rtUid('i'), ...item }] }));
  };
  const removeItem = (id) => {
    click();
    upd((x) => ({ items: x.items.filter((i) => i.id !== id) }));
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
              {tx(STATUS_TEXT[st.status] || '')}
              {(live || st.status === 'done' || st.status === 'stopped') && r.countDelay !== false && run && run.delayMin > 0 && (
                <span className="rt-delay-tag">
                  {fmtHours(run.delayMin * 60000)} {tx('de atraso')}
                </span>
              )}
            </b>
            <small>
              {live && `${tx('termina às')} ${r.end}`}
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
      {r.countDelay !== false && (debt.owed > 0 || bank.earned > 0 || (run && run.payAt)) && (
        <section className={`rt-debt ${run && run.payAt ? 'is-paying' : ''}`}>
          <span className="rt-debt-icon"><RtIcon name="hourglass" size={20} /></span>
          <span className="rt-debt-text">
            <b>
              {debt.left > 0 ? `${tx('Devendo')} ${fmtHours(Math.max(0, debt.left - payingMin) * 60000)}` : debt.owed > 0 ? tx('Atrasos pagos!') : tx('Sem atrasos')}
              {run && run.payAt && <em> · {tx('pagando')} {fmtClock(now - run.payAt)}</em>}
            </b>
            <small>
              {debt.owed > 0 ? tx('atrasou {a} no total · já pagou {p}', { a: fmtHours(debt.owed * 60000), p: fmtHours(debt.paid * 60000) }) : tx('nenhum atraso para pagar')}
              {bank.earned > 0 && <span className="rt-extra"> · <RtIcon name="extra" size={12} /> {tx('hora extra')}: {fmtHours(bank.left * 60000)}</span>}
            </small>
          </span>
          {debt.left > 0 && bank.left > 0 && !(run && run.payAt) && (
            <button
              type="button"
              className="rt-btn"
              onClick={() => {
                if (playSound) playSound('success');
                payWithExtra(r);
              }}
              title={tx('Usa a hora extra que você tem para abater o atraso')}
            >
              <RtIcon name="extra" /> {tx('Pagar com hora extra')}
            </button>
          )}
          {run && run.payAt ? (
            <button type="button" className="rt-btn" onClick={() => (click(), stopPay(r))}>
              <RtIcon name="stop" /> {tx('Parar de pagar')}
            </button>
          ) : (
            debt.left > 0 && (
              <button type="button" className="rt-btn primary" onClick={() => (click(), startPay(r))} title={tx('Um cronômetro: o tempo que rodar abate do que você deve')}>
                <RtIcon name="play" /> {tx('Pagar')}
              </button>
            )
          )}
        </section>
      )}

      {/* 🗓️ quando */}
      <section className="rt-section">
        <h4>
          {tx('Quando')}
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
        {calView === 'month' && <MonthCal r={r} upd={upd} click={click} />}
        <div className="rt-times">
          <label>
            <span>{tx('Começa')}</span>
            <input type="time" value={r.start} onChange={(ev) => upd({ start: ev.target.value })} />
          </label>
          <span className="rt-arrow">→</span>
          <label>
            <span>{tx('Termina')}</span>
            <input type="time" value={r.end} onChange={(ev) => upd({ end: ev.target.value })} />
          </label>
          <span className={`rt-dur ${badTime ? 'bad' : ''}`}>{badTime ? tx('o fim precisa ser depois do começo') : fmtHours(total)}</span>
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
          const info = itemInfo(it, src);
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
        {itemsView === 'week' && <ItemsWeek r={r} upd={upd} click={click} src={src} />}
        {itemsView === 'month' && <ItemsMonth r={r} upd={upd} click={click} src={src} />}
        {itemsView === 'day' && (
        <div className="rt-items">
          {r.items.length === 0 && <p className="rt-muted">{tx('Escreva uma atividade ou ligue hábitos, tarefas, flashcards, notas, Kanban e Pomodoro.')}</p>}
          {r.items.map((it, idx) => {
            const info = itemInfo(it, src);
            const ans = todayAnswers.get(it.id) || [];
            const last = ans[ans.length - 1];
            const state = info.done === true || (last && last.ans === 'sim') ? 'yes' : last && last.ans === 'nao' ? 'no' : '';
            const openable = it.type !== 'activity' && !info.missing;
            const notToday = !itemOn(r, it, localDay());
            return (
              <div key={it.id} className={`rt-item ${info.missing ? 'is-missing' : ''} ${state ? `is-${state}` : ''} ${notToday ? 'is-not-today' : ''}`}>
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
                    if (it.type === 'habit' && it.ref) markHabit(pid, it.ref, `Rotina: ${r.name}`);
                  }}
                >
                  {state === 'yes' ? <RtIcon name="check" size={14} /> : null}
                </button>
                <span className="rt-item-icon">{info.icon ? <Emo value={info.icon} /> : <RtIcon name={it.type} />}</span>
                <span className="rt-item-text">
                  {it.type === 'activity' ? (
                    <input className="rt-item-edit" value={it.label} onChange={(ev) => setItem(it.id, { label: ev.target.value })} aria-label={tx('Atividade')} />
                  ) : (
                    <b>{info.label}</b>
                  )}
                  <small>
                    {tx(info.sub)} · <span className="rt-when">{tx(itemWhen(it))}</span>
                    {notToday && <span className="rt-not-today"> · {tx('hoje não')}</span>}
                  </small>
                </span>
                {state === 'yes' && <span className="rt-chip yes"><RtIcon name="check" size={11} /> {tx('feito hoje')}</span>}
                {state === 'no' && <span className="rt-chip no"><RtIcon name="x" size={11} /> {tx('não hoje')}</span>}
                <input className="rt-item-time" type="time" value={it.time || ''} onChange={(ev) => setItem(it.id, { time: ev.target.value })} title={tx('Horário (opcional): o Chefe só pergunta depois dele')} />
                <span className="rt-item-tools">
                  {openable && (
                    <button
                      type="button"
                      className="rt-icon-btn"
                      onClick={() => {
                        click();
                        if (DOCK_KIND) dockCall('openRotinaItem', it);
                        else openItem(it); // a Rotinas continua aberta; a outra janela vem na frente
                      }}
                      title={tx('Abrir')}
                    >
                      <RtIcon name="open" />
                    </button>
                  )}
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
          <input type="time" value={newTime} onChange={(ev) => setNewTime(ev.target.value)} title={tx('Horário (opcional)')} />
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
                  addItem({ type: 'pomodoro', label: 'Pomodoro' });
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
              {h < 1 ? '30 min' : `${h} h`}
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
          return (
            <button
              key={dk}
              type="button"
              className={`${on ? 'on' : ''} ${off ? 'off' : ''} ${extra ? 'extra' : ''} ${dk === today ? 'today' : ''} ${dk < today ? 'past' : ''}`}
              onClick={() => toggle(dk)}
              title={off ? tx('Folga (clique para voltar)') : extra ? tx('Dia extra (clique para tirar)') : on ? tx('Clique para dar folga neste dia') : tx('Clique para incluir este dia')}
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
  const mins = list.flatMap((r) => [hmToMin(r.start), hmToMin(r.end)]);
  const first = mins.length ? Math.floor(Math.min(...mins) / 60) : 8;
  const last = mins.length ? Math.ceil(Math.max(...mins) / 60) : 18;
  const hours = Array.from({ length: Math.max(1, last - first) }, (_, i) => first + i);
  // rotinas que acontecem naquele dia e encostam naquela hora
  const at = (dk, h) =>
    list.filter((r) => {
      if (r.disabled || !dayOn(r, dk)) return false;
      const s = hmToMin(r.start);
      const e = hmToMin(r.end);
      return s < (h + 1) * 60 && e > h * 60;
    });
  const nowMin = new Date(now).getHours() * 60 + new Date(now).getMinutes();
  const weekLabel = `${days[0].n}/${String(monday.getMonth() + 1).padStart(2, '0')} – ${days[6].n}`;
  const totalWeek = (r) => days.filter((d) => !r.disabled && dayOn(r, d.dk)).length * (hmToMin(r.end) - hmToMin(r.start));
  // mês
  const mBase = new Date(base.getFullYear(), base.getMonth() + mOffset, 1);
  const mDays = Array.from({ length: new Date(mBase.getFullYear(), mBase.getMonth() + 1, 0).getDate() }, (_, i) => {
    const d = new Date(mBase.getFullYear(), mBase.getMonth(), i + 1, 12);
    return { dk: localDay(d.getTime()), n: i + 1 };
  });
  const mLead = (mBase.getDay() + 6) % 7;
  const monthLabel = `${tx(MONTH_NAMES[mBase.getMonth()])} ${mBase.getFullYear()}`;
  const totalMonth = (r) => mDays.filter((d) => !r.disabled && dayOn(r, d.dk)).length * (hmToMin(r.end) - hmToMin(r.start));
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
                          {here.map((r) => {
                            const startsHere = Math.floor(hmToMin(r.start) / 60) === h;
                            return (
                              <button key={r.id} type="button" className={`rt-cell ${startsHere ? 'start' : ''}`} style={{ '--rt': r.color }} onClick={() => (click(), onOpen(r.id))} title={`${r.name} · ${r.start}–${r.end}`}>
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
                    <td>{fmtHours((hmToMin(r.end) - hmToMin(r.start)) * 60000)}</td>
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
const badTimeOf = (r) => {
  const s = hmToMin(r.start);
  const e = hmToMin(r.end);
  return s === null || e === null || e <= s;
};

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
