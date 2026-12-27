// =========================================================
// ⏱️ TIMER DA ROTINA NA TELA (igual à janelinha do Pomodoro)
// Mostra quanto falta para a rotina acabar. Arrastar: muda de lugar ·
// canto: tamanho · botão direito: fixar fora do programa (app de PC),
// tamanho normal, tirar da tela. Clicar: abre a rotina.
// =========================================================
import React, { useState, useSyncExternalStore } from 'react';
import { tx } from '../i18n/index.jsx';
import { FloatMenu, FloatShell, setFloatScale } from '../shared/FloatShell.jsx';
import { canPopout, popIn, popOut, usePopped, usePopoutFeed, themeColors } from '../shared/popouts.js';
import { useDraggable } from '../atualizacao2_0/Update_2.js';
import '../atualizacao2_0/Update_2.css';
import Emo, { emoText } from '../shared/Emo.jsx';
import RtIcon from './RtIcon.jsx';
import { delayNow, waitingCheckIn, delayDebt, fmtClock, fmtHours, openRoutine, pauseRun, resumeRun, runOf, startNow, statusOf, stopPay, useRotinas } from './rotinasStore.js';

// quais rotinas estão na tela e onde (deste aparelho; fora do Ctrl+Z)
const KEY = 'orbe-rt-floats-v1';
const read = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
};
let floats = read();
const listeners = new Set();
const save = (next) => {
  floats = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(floats));
  } catch {
    /* só não lembra */
  }
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useRoutineFloats = () => useSyncExternalStore(subscribe, () => floats);
export const isOnScreen = (rid) => Boolean(floats[rid]);
export const setOnScreen = (rid, on) => {
  const next = { ...floats };
  if (on) next[rid] = next[rid] || { x: Math.max(16, window.innerWidth - 220), y: 90 + Object.keys(next).length * 86 };
  else {
    delete next[rid];
    popIn(`rt-float-${rid}`);
  }
  save(next);
};
const move = (rid, pos) => save({ ...floats, [rid]: pos });

/** todas as rotinas que estão na tela (vai no App) */
export default function RoutineFloats({ playSound }) {
  const list = useRoutineFloats();
  const { data } = useRotinas();
  // pagando atraso: aparece na tela sozinho enquanto o cronômetro roda
  const paying = data.routines.filter((r) => !list[r.id] && (runOf(r.id) || {}).payAt).map((r) => r.id);
  return [...Object.keys(list), ...paying].map((rid, i) => {
    const r = data.routines.find((x) => x.id === rid);
    if (!r) return null;
    const pos = list[rid] || { x: Math.max(16, window.innerWidth - 220), y: 90 + i * 96 };
    return <RoutineFloat key={rid} r={r} pos={pos} playSound={playSound} temp={!list[rid]} />;
  });
}

function useNow(ms) {
  const [now, setNow] = useState(() => Date.now());
  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

function RoutineFloat({ r, pos, playSound, temp = false }) {
  const id = `rt-float-${r.id}`;
  const now = useNow(1000);
  const run = runOf(r.id);
  const st = statusOf(r, now, run);
  const live = st.status === 'running' || st.status === 'paused';
  const total = st.end && st.start ? st.end - st.start : 0;
  const left = live ? st.end - now : st.status === 'waiting' || st.status === 'ready' ? st.end - st.start : 0;
  const progress = live && total ? Math.min(1, Math.max(0, (now - st.start) / total)) : st.status === 'done' ? 1 : 0;
  const click = (n = 'click') => playSound && playSound(n);
  // só pagando (não está "na tela"): arrastar não deixa ela fixa depois
  const [tmpPos, setTmpPos] = useState(pos);
  const where = temp ? tmpPos : pos;
  const { elRef, onPointerDown, movedRef } = useDraggable(where, (p) => (temp ? setTmpPos(p) : move(r.id, p)));
  // ⏳ banco de atraso: devendo e pagando
  const { log } = useRotinas();
  const debt = delayDebt(r.id, log);
  const payAt = run && run.payAt ? run.payAt : null;
  // pagando: o número grande é quanto ainda falta pagar (descendo), e a barra o que já foi pago
  const oweMs = payAt ? Math.max(0, debt.left * 60000 - (now - payAt)) : 0;
  const payProgress = payAt && debt.owed > 0 ? Math.min(1, (debt.paid * 60000 + (now - payAt)) / (debt.owed * 60000)) : 0;
  const [menu, setMenu] = useState(null);
  const popped = usePopped(id);

  const label =
    st.status === 'running'
      ? fmtClock(left)
      : st.status === 'paused'
        ? fmtClock(left)
        : st.status === 'waiting'
          ? `${tx('às')} ${r.start}`
          : st.status === 'ready'
            ? tx('esperando')
            : st.status === 'done'
              ? tx('feita')
              : st.status === 'skipped'
                ? tx('pulada')
                : st.status === 'disabled'
                  ? tx('desativada')
                  : '—';
  const waiting = waitingCheckIn(run);
  const toggle = () => {
    // ligou sozinha: o ▶ é o "comecei agora"
    if (waiting) {
      click('train');
      startNow(r);
      return;
    }
    if (st.status === 'running') {
      click();
      pauseRun(r);
    } else if (st.status === 'paused') {
      click('train');
      resumeRun(r);
    } else if (st.status === 'ready' || st.status === 'waiting') {
      click('train');
      startNow(r);
    }
  };
  // janelinha solta no desktop: a mesma cara da do Pomodoro
  usePopoutFeed(
    id,
    popped,
    {
      kind: 'timer',
      emoji: emoText(r.emoji),
      // pagando atraso: conta o que falta pagar
      title: payAt ? tx('{name} · pagando', { name: r.name }) : r.name,
      state: payAt || st.status === 'running' ? 'running' : 'paused',
      endAt: payAt ? payAt + debt.left * 60000 : st.status === 'running' ? st.end : null,
      remaining: payAt || st.status === 'running' ? null : Math.max(0, Math.round(left / 1000)),
      total: payAt ? Math.round(debt.owed * 60) || 1 : Math.round(total / 1000) || 1,
      theme: themeColors()
    },
    (action) => {
      if (action === 'play' || action === 'pause') toggle();
      else openRoutine(r.id);
    }
  );
  if (popped) return null;

  const canToggle = ['running', 'paused', 'ready', 'waiting'].includes(st.status);
  return (
    <FloatShell
      scaleId={id}
      elRef={elRef}
      position={where}
      zIndex={101}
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
                    label: tx('Fixar fora do programa'),
                    onClick: () => {
                      const b = elRef.current ? elRef.current.getBoundingClientRect() : null;
                      popOut(id, b ? { width: b.width, height: b.height } : null);
                    }
                  }
                ]
              : []),
            { label: tx('Abrir a rotina'), onClick: () => openRoutine(r.id) },
            { label: tx('Tamanho normal'), onClick: () => setFloatScale(id, 1) },
            { label: tx('Tirar da tela'), onClick: () => setOnScreen(r.id, false) }
          ]
        });
      }}
    >
      <FloatMenu menu={menu} onClose={() => setMenu(null)} />
      <div
        className={`pomo-float rt-float ${st.status === 'running' ? 'running' : 'paused'}`}
        style={{ '--rt': r.color }}
        onClick={() => {
          if (movedRef.current) return;
          click();
          openRoutine(r.id);
        }}
        title={tx('Clique para abrir · arraste para mover · botão direito: mais opções')}
      >
        <div className="pomo-float-head">
          <span className="pomo-float-title">
            <Emo value={r.emoji} /> {r.name}
          </span>
          <button
            type="button"
            className="pomo-mini-btn ghost danger"
            title={tx('Tirar da tela (a rotina continua)')}
            onClick={(e) => {
              e.stopPropagation();
              click();
              if (temp) stopPay(r);
              else setOnScreen(r.id, false);
            }}
          >
            <RtIcon name="x" size={12} />
          </button>
        </div>
        <div className="pomo-float-body">
          <span className="pomo-float-time">{payAt ? fmtClock(oweMs) : label}</span>
          {canToggle && (
            <div className="pomo-float-controls" onClick={(e) => e.stopPropagation()}>
              <button type="button" className={`pomo-mini-btn ${st.status === 'running' && !waiting ? '' : 'play'}`} title={waiting ? tx('Comecei agora') : st.status === 'running' ? tx('Pausar') : st.status === 'paused' ? tx('Retomar') : tx('Começar')} onClick={toggle}>
                <RtIcon name={st.status === 'running' && !waiting ? 'pause' : 'play'} size={13} />
              </button>
            </div>
          )}
        </div>
        {waiting && !payAt && (
          <div className="rt-float-debt" onClick={(e) => e.stopPropagation()}>
            <span>
              {tx('esperando você')}
              {r.countDelay !== false && delayNow(r, now) >= 1 ? ` · ${tx('atrasada')} ${fmtHours(delayNow(r, now) * 60000)}` : ''}
            </span>
          </div>
        )}
        {!waiting && (payAt || (r.countDelay !== false && debt.left > 0)) && (
          <div className={`rt-float-debt ${payAt ? 'is-paying' : ''}`} onClick={(e) => e.stopPropagation()}>
            {payAt ? (
              <>
                <span>
                  {tx('pagando')} <b>{fmtClock(now - payAt)}</b>
                  {oweMs > 0 ? ` · ${tx('falta pagar')}` : ` · ${tx('pago!')}`}
                </span>
                <button
                  type="button"
                  className="pomo-mini-btn"
                  title={tx('Parar de pagar')}
                  onClick={() => {
                    click();
                    stopPay(r);
                  }}
                >
                  <RtIcon name="stop" size={11} />
                </button>
              </>
            ) : (
              <span>
                {tx('devendo')} <b>{fmtHours(debt.left * 60000)}</b>
              </span>
            )}
          </div>
        )}
        <div className="pomo-float-bar" style={{ width: `${(payAt ? payProgress : progress) * 100}%`, background: payAt ? '#4ade80' : undefined }} />
      </div>
    </FloatShell>
  );
}
