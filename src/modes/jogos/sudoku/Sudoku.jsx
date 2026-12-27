// =========================================================
// SUDOKU: o do dia (mais difícil ao longo da semana) e o livre em 4 níveis.
// Rascunho, desfazer, aviso de erro e dica que explica o porquê (motor.js).
// Guarda por perfil: { check, daily, free, history } · partida =
//   { day, level, puzzle, solution, vals, notes, ms, hints, errs, done }
// =========================================================
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { readProfileValue, writeProfileValue } from '../../../atualizacao2_0/ProfileStorage.js';
import { getActiveProfileId } from '../../../shared/activeProfile.js';
import { reward } from '../../../shared/rewards.js';
import { setVideogameKeyHandler } from '../../../shared/videogamePanel.js';
import { sfx } from '../../arvore/lib/sound.js';
import RtIcon from '../../../rotinas/RtIcon.jsx';
import { dayKey, dayNumber, prevDayKey, seeded, untilNextDay } from '../palavras/wordlists.js';
import { LEVELS, PEERS, boxOf, candidates, colOf, conflicts, dailyLevel, generate, hint as findHint, rowOf } from './motor.js';
import '../palavras/palavras.css';
import '../palavras/palavras-extra.css';
import './sudoku.css';
import { tx } from '../../../i18n/index.jsx';

const KEY = 'orbe-jogo-sudoku-v1';
const PAID_FREE = 3; // jogos livres por dia que dão tickets
const play = (n) => {
  try {
    sfx.play(n);
  } catch {
    /* sem som */
  }
};
const readSave = () => ({ check: true, daily: null, free: null, history: [], ...(readProfileValue(KEY, getActiveProfileId(), {}) || {}) });
const clock = (ms) => {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  return `${h ? `${h}:` : ''}${h ? String(Math.floor((s % 3600) / 60)).padStart(2, '0') : Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const newGame = (level, rnd, day = null) => {
  const g = generate(level, rnd);
  return { day, level, puzzle: g.puzzle, solution: g.solution, vals: g.puzzle, notes: new Array(81).fill(0), ms: 0, hints: 0, errs: 0, done: false };
};
const bestOf = (history, level) => history.filter((h) => h.level === level && !h.hints).reduce((b, h) => (!b || h.ms < b ? h.ms : b), 0);
const streakOf = (history, today) => {
  const days = new Set(history.map((h) => h.day).filter(Boolean));
  let k = days.has(today) ? today : prevDayKey(today);
  let n = 0;
  while (days.has(k)) {
    n += 1;
    k = prevDayKey(k);
  }
  return n;
};

export default function Sudoku({ onExit }) {
  const [save, setSave] = useState(readSave);
  const ref = useRef(save);
  const [mode, setMode] = useState(null); // null = menu · 'daily' · 'free'
  const persist = useCallback((patch) => {
    ref.current = { ...ref.current, ...patch };
    writeProfileValue(KEY, getActiveProfileId(), ref.current);
    setSave(ref.current);
  }, []);
  const today = dayKey();

  useEffect(() => {
    if (mode) return undefined;
    setVideogameKeyHandler((e) => {
      if (e.key !== 'Escape') return true;
      e.preventDefault();
      onExit();
      return true;
    });
    return () => setVideogameKeyHandler(null);
  }, [mode, onExit]);

  const openDaily = () => {
    play('door');
    if (!save.daily || save.daily.day !== today) persist({ daily: newGame(dailyLevel(dayNumber()), seeded(dayNumber() * 7919 + 13), today) });
    setMode('daily');
  };
  const openFree = (level) => {
    play('door');
    if (level) persist({ free: newGame(level, Math.random) });
    setMode('free');
  };
  const finish = (g) => {
    const L = LEVELS[g.level];
    const paidToday = save.history.filter((h) => !h.day && dayKey(new Date(h.at)) === today).length;
    const tickets = g.day || paidToday < PAID_FREE ? Math.max(1, L.tickets - g.hints * 2) + (g.day ? 5 : 0) : 0;
    const before = bestOf(save.history, g.level);
    const at = Date.now();
    persist({ history: [{ at, level: g.level, ms: g.ms, hints: g.hints, errs: g.errs, ...(g.day ? { day: g.day } : {}) }, ...ref.current.history].slice(0, 500) });
    if (tickets) reward({ tickets, reason: g.day ? tx('Sudoku do dia') : `Sudoku ${tx(L.name).toLowerCase()}`, key: g.day ? `sudoku-${g.day}` : `sudoku-${at}` });
    play('coin');
    window.dispatchEvent(new Event('orbe-activity-changed'));
    return { tickets, record: !g.hints && (!before || g.ms < before) };
  };

  if (mode && save[mode])
    return (
      <div className="pw-game sd">
        <Board key={mode + save[mode].puzzle.join('')} game={save[mode]} check={save.check} setCheck={(check) => persist({ check })} onSave={(g) => persist({ [mode]: g })} onFinish={finish} onBack={() => setMode(null)} onNew={() => openFree(save[mode].level)} />
      </div>
    );
  const daily = save.daily && save.daily.day === today ? save.daily : null;
  const dl = LEVELS[dailyLevel(dayNumber())];
  const free = save.free && !save.free.done ? save.free : null;
  const filled = (g) => Math.round((g.vals.filter((v, i) => v && !g.puzzle[i]).length / g.puzzle.filter((v) => !v).length) * 100);
  return (
    <div className="pw-game sd">
      <div className="pw-hud">
        <button type="button" className="vg-btn ghost" onClick={onExit}>
          <RtIcon name="left" size={14} /> {tx('Jogos')}
        </button>
        <b className="pw-hud-title">{tx('Sudoku')}</b>
        <span className="pw-hud-stats">
          <span title={tx('Dias seguidos fazendo o Sudoku do dia')}>🔥 {streakOf(save.history, today)}</span>
          <span>
            {save.history.length} {save.history.length === 1 ? tx('resolvido') : tx('resolvidos')}
          </span>
        </span>
      </div>
      <div className="sd-menu">
        <section className="sd-day" style={{ '--sc': dl.color }}>
          <div>
            <b>{tx('Sudoku do dia')}</b>
            <span>
              {tx(dl.name)}
              {daily && daily.done ? tx(' · resolvido em {v1}', { v1: clock(daily.ms) }) : daily && daily.ms > 0 ? tx(' · {daily}% em {v2}', { daily: filled(daily), v2: clock(daily.ms) }) : tx(' · fica mais difícil até domingo')}
            </span>
            {daily && daily.done && <small>{tx('O próximo chega em')} {untilNextDay().slice(0, 5)} h</small>}
          </div>
          <button type="button" className="sd-go" onClick={openDaily}>
            {daily && daily.done ? tx('Ver') : daily && daily.ms > 0 ? tx('Continuar') : tx('Jogar')}
          </button>
        </section>
        {free && (
          <section className="sd-day" style={{ '--sc': LEVELS[free.level].color }}>
            <div>
              <b>{tx('Continuar o')} {LEVELS[free.level].name.toLowerCase()}</b>
              <span>
                {filled(free)}{tx('% em')} {clock(free.ms)}
              </span>
            </div>
            <button type="button" className="sd-go" onClick={() => openFree()}>
              {tx('Continuar')}
            </button>
          </section>
        )}
        <b className="sd-sub">{tx('Novo jogo')}</b>
        <div className="sd-levels">
          {Object.values(LEVELS).map((l) => {
            const n = save.history.filter((h) => h.level === l.id).length;
            const best = bestOf(save.history, l.id);
            return (
              <button key={l.id} type="button" style={{ '--sc': l.color }} onClick={() => openFree(l.id)} title={free ? tx('O jogo em andamento é trocado por este') : ''}>
                <b>{tx(l.name)}</b>
                <small>{best ? tx('melhor {best}', { best: clock(best) }) : tx('sem tempo ainda')}</small>
                <small>
                  {n} {n === 1 ? tx('resolvido') : tx('resolvidos')} · {tx(l.tickets)} {tx('tickets')}
                </small>
              </button>
            );
          })}
        </div>
        <small className="pw-foot">{tx('Cada jogo tem uma única solução e não precisa de chute até o Difícil. Cada dica usada tira 2 tickets. O melhor tempo só conta sem dica.')}</small>
      </div>
    </div>
  );
}

function Board({ game, check, setCheck, onSave, onFinish, onBack, onNew }) {
  const [g, setG] = useState(game);
  const now = useRef(g);
  const [sel, setSel] = useState(() => game.puzzle.indexOf(0));
  const [pen, setPen] = useState(false); // rascunho
  const [paused, setPaused] = useState(false);
  const [tip, setTip] = useState(null);
  const [win, setWin] = useState(null);
  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);
  const L = LEVELS[g.level];
  const stop = paused || g.done;
  const saveRef = useRef(onSave);
  saveRef.current = onSave;

  const put = (next) => {
    now.current = next;
    setG(next);
  };
  const store = (next) => {
    put(next);
    saveRef.current(next);
  };
  // relógio: só com a janela à vista; grava de vez em quando e ao sair
  useEffect(() => {
    if (stop) return undefined;
    const t = setInterval(() => {
      if (document.hidden) return;
      const n = { ...now.current, ms: now.current.ms + 1000 };
      now.current = n;
      setG(n);
      if (n.ms % 10000 === 0) saveRef.current(n);
    }, 1000);
    return () => clearInterval(t);
  }, [stop]);
  const back = () => {
    if (!g.done) saveRef.current(now.current);
    onBack();
  };

  const bad = conflicts(g.vals);
  const isWrong = (i) => Boolean(g.vals[i]) && !g.puzzle[i] && (check ? g.vals[i] !== g.solution[i] : bad.has(i));
  const left = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => 9 - g.vals.filter((v) => v === d).length);

  const commit = (vals, notes, extra = {}) => {
    const cur = now.current;
    setPast((p) => [...p, { vals: cur.vals, notes: cur.notes }].slice(-200));
    setFuture([]);
    setTip(null);
    let next = { ...cur, vals, notes, ...extra };
    if (vals.every((v, i) => v === cur.solution[i])) {
      next = { ...next, done: true };
      store(next);
      setSel(-1);
      setWin(onFinish(next));
      return;
    }
    store(next);
  };
  const setDigit = (i, d, extra) => {
    const cur = now.current;
    const vals = cur.vals.map((v, j) => (j === i ? d : v));
    // o número colocado sai do rascunho da linha, da coluna e do bloco
    const notes = cur.notes.map((m, j) => (j === i ? 0 : PEERS[i].includes(j) ? m & ~(1 << (d - 1)) : m));
    commit(vals, notes, extra);
  };
  const enter = (d, asNote = pen) => {
    if (stop || sel < 0 || g.puzzle[sel]) return;
    if (asNote) {
      if (g.vals[sel]) return;
      play('tick');
      commit(g.vals, g.notes.map((m, j) => (j === sel ? m ^ (1 << (d - 1)) : m)));
      return;
    }
    if (g.vals[sel] === d) {
      erase();
      return;
    }
    const wrong = check && d !== g.solution[sel];
    play(wrong ? 'error' : 'pop');
    setDigit(sel, d, wrong ? { errs: g.errs + 1 } : {});
  };
  const erase = () => {
    if (stop || sel < 0 || g.puzzle[sel] || (!g.vals[sel] && !g.notes[sel])) return;
    play('tick');
    commit(g.vals.map((v, j) => (j === sel ? 0 : v)), g.notes.map((m, j) => (j === sel ? 0 : m)));
  };
  const travel = (from, setFrom, setTo) => {
    if (stop || !from.length) return;
    const cur = now.current;
    const s = from[from.length - 1];
    setFrom(from.slice(0, -1));
    setTo((l) => [...l, { vals: cur.vals, notes: cur.notes }]);
    setTip(null);
    store({ ...cur, ...s });
  };
  const undo = () => travel(past, setPast, setFuture);
  const redo = () => travel(future, setFuture, setPast);
  const fillNotes = () => {
    if (stop) return;
    play('tick');
    commit(g.vals, candidates(g.vals));
  };
  // 1º toque: mostra onde e por quê · 2º: coloca o número
  const askHint = () => {
    if (stop) return;
    if (tip) {
      play('tick');
      if (tip.digit) setDigit(tip.cell, tip.digit);
      else commit(g.vals.map((v, j) => (j === tip.cell ? 0 : v)), g.notes);
      return;
    }
    const h = findHint(g.vals, g.solution);
    if (!h) return;
    setSel(h.cell);
    setTip(h);
    store({ ...now.current, hints: now.current.hints + 1 });
  };

  useEffect(() => {
    setVideogameKeyHandler((e) => {
      const k = e.key.toLowerCase();
      const eat = (fn) => {
        e.preventDefault();
        fn();
        return true;
      };
      if (e.key === 'Escape') return eat(() => (paused ? setPaused(false) : tip ? setTip(null) : back()));
      if (e.ctrlKey || e.metaKey) {
        if (k === 'z') eat(e.shiftKey ? redo : undo);
        else if (k === 'y') eat(redo);
        return true;
      }
      if (e.altKey) return true;
      const code = /^(?:Digit|Numpad)([0-9])$/.exec(e.code || '');
      const d = code ? Number(code[1]) : /^[0-9]$/.test(e.key) ? Number(e.key) : null;
      // teclado numérico com NumLock desligado manda setas: aí vale a seta
      const move = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (move) return eat(() => setSel((s) => (s < 0 ? 40 : Math.abs(move) === 9 ? (s + move + 81) % 81 : rowOf(s) * 9 + ((colOf(s) + move + 9) % 9))));
      if (d !== null) return eat(() => (d ? enter(d, pen !== e.shiftKey) : erase()));
      if (e.key === 'Backspace' || e.key === 'Delete') return eat(erase);
      if (k === 'n') return eat(() => setPen(!pen));
      if (k === 'h') return eat(askHint);
      if (k === 'p' || e.key === ' ') return eat(() => !g.done && setPaused(!paused));
      return true;
    });
    return () => setVideogameKeyHandler(null);
  });

  const v = sel >= 0 ? g.vals[sel] : 0;
  const tipUnit = tip && tip.unit !== null && tip.unit !== undefined ? (i) => [boxOf, rowOf, colOf][Math.floor(tip.unit / 9)](i) === tip.unit % 9 : () => false;
  return (
    <>
      <div className="pw-hud">
        <button type="button" className="vg-btn ghost" onClick={back}>
          <RtIcon name="left" size={14} /> {tx('Sudoku')}
        </button>
        <b className="pw-hud-title">{g.day ? tx('Do dia') : tx('Livre')}</b>
        <em className="pw-tag" style={{ color: L.color }}>
          {tx(L.name)}
        </em>
        <span className="pw-hud-stats">
          {check && <span title={tx('Erros')}>{tx('Erros')} {g.errs}</span>}
          <span title={tx('Tempo')}>{clock(g.ms)}</span>
          {!g.done && (
            <button type="button" className="sd-pause" onClick={() => setPaused(true)} aria-label={tx('Pausar')} title={tx('Pausar (P)')}>
              <RtIcon name="pause" size={14} />
            </button>
          )}
        </span>
      </div>
      <div className="sd-play" style={{ '--sc': L.color }}>
        <div className={`sd-board ${g.done ? 'done' : ''}`} role="grid" aria-label={tx('Tabuleiro')}>
          {g.vals.map((n, i) => {
            const near = sel >= 0 && i !== sel && (rowOf(i) === rowOf(sel) || colOf(i) === colOf(sel) || boxOf(i) === boxOf(sel));
            const cls = [g.puzzle[i] ? 'fix' : '', i === sel ? 'sel' : near ? 'near' : '', v && n === v && i !== sel ? 'same' : '', isWrong(i) || (bad.has(i) && !g.puzzle[i]) ? 'bad' : '', tip && tip.cell === i ? 'tip' : tipUnit(i) ? 'tip-unit' : '', colOf(i) % 3 === 2 && colOf(i) < 8 ? 'br' : '', rowOf(i) % 3 === 2 && rowOf(i) < 8 ? 'bb' : ''].filter(Boolean).join(' ');
            return (
              <button key={i} type="button" role="gridcell" tabIndex={-1} className={cls} style={g.done ? { animationDelay: `${(rowOf(i) + colOf(i)) * 35}ms` } : undefined} onClick={() => setSel(i)} aria-label={tx('Linha {v1}, coluna {v2}: {v3}', { v1: rowOf(i) + 1, v2: colOf(i) + 1, v3: n || tx('vazia') })}>
                {paused ? '' : n || (g.notes[i] ? <i className="sd-notes">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => <u key={d} className={v === d ? 'on' : ''}>{g.notes[i] & (1 << (d - 1)) ? d : ''}</u>)}</i> : '')}
              </button>
            );
          })}
        </div>
        <div className="sd-side">
          <div className="sd-pad">
            {left.map((n, k) => (
              <button key={k} type="button" className={`${v === k + 1 ? 'on' : ''} ${pen ? 'pen' : ''}`} disabled={stop || n <= 0} onClick={() => enter(k + 1)} aria-label={tx('Número {v1}, faltam {v2}', { v1: k + 1, v2: Math.max(0, n) })}>
                {k + 1}
                <small>{Math.max(0, n)}</small>
              </button>
            ))}
          </div>
          <div className="sd-tools">
            <button type="button" className={pen ? 'on' : ''} aria-pressed={pen} disabled={stop} onClick={() => setPen(!pen)} title={tx('Rascunho (N ou Shift + número)')}>
              <RtIcon name="pencil" size={17} /> {tx('Rascunho')}
            </button>
            <button type="button" disabled={stop} onClick={erase} title={tx('Apagar (Backspace)')}>
              <RtIcon name="eraser" size={17} /> {tx('Apagar')}
            </button>
            <button type="button" disabled={stop || !past.length} onClick={undo} title={tx('Desfazer (Ctrl+Z)')}>
              <RtIcon name="undo" size={17} /> {tx('Desfazer')}
            </button>
            <button type="button" disabled={stop || !future.length} onClick={redo} title={tx('Refazer (Ctrl+Y)')}>
              <RtIcon name="redo" size={17} /> {tx('Refazer')}
            </button>
            <button type="button" disabled={stop} onClick={fillNotes} title={tx('Escreve no rascunho tudo o que cabe em cada casa')}>
              <RtIcon name="list" size={17} /> {tx('Preencher')}
            </button>
            <button type="button" disabled={stop} onClick={askHint} title={tx('Dica (H): tira 2 tickets')}>
              <RtIcon name="bulb" size={17} /> {tx('Dica')}
            </button>
          </div>
          {tip && (
            <div className="sd-tip" role="status">
              <span>{tip.why}</span>
              <button type="button" className="sd-go" onClick={askHint}>
                {tip.digit ? tx('Colocar o número') : tx('Apagar o errado')}
              </button>
            </div>
          )}
          {!tip && !g.done && !g.vals.includes(0) && <div className="sd-tip">{tx('Tabuleiro cheio, mas há número errado. Procure os repetidos ou peça uma dica.')}</div>}
          <label className="sd-check">
            <input type="checkbox" checked={check} onChange={(e) => (setCheck(e.target.checked), e.target.blur())} /> {tx('Avisar erros na hora')}
          </label>
          {g.done && !win && (
            <button type="button" className="sd-go" onClick={g.day ? onBack : onNew}>
              {g.day ? tx('Voltar') : tx('Novo jogo')}
            </button>
          )}
        </div>
      </div>
      {paused && (
        <div className="pw-modal" onPointerDown={(e) => e.target === e.currentTarget && setPaused(false)}>
          <div className="pw-modal-box sd-box">
            <b>{tx('Pausado')}</b>
            <p>{clock(g.ms)} {tx('até aqui. Seu jogo fica guardado.')}</p>
            <button type="button" className="vg-btn primary" onClick={() => setPaused(false)}>
              {tx('Continuar')}
            </button>
            <button type="button" className="vg-btn" onClick={back}>
              {tx('Sair')}
            </button>
          </div>
        </div>
      )}
      {win && (
        <div className="pw-modal" onPointerDown={(e) => e.target === e.currentTarget && setWin(null)}>
          <div className="pw-modal-box sd-box">
            <b>{win.record ? tx('Novo recorde!') : tx('Resolvido!')}</b>
            <div className="pw-hist-stats">
              <span>
                <b>{clock(g.ms)}</b> {L.name.toLowerCase()}
              </span>
              <span>
                <b>{g.hints}</b> {g.hints === 1 ? tx('dica') : tx('dicas')}
              </span>
              <span>
                <b>{win.tickets ? `+${win.tickets}` : 0}</b> {tx('tickets')}
              </span>
            </div>
            {!win.tickets && <p>{tx('Os')} {PAID_FREE} {tx('jogos livres com tickets de hoje já foram.')}</p>}
            {!g.day && (
              <button type="button" className="vg-btn primary" onClick={onNew}>
                {tx('Outro')} {L.name.toLowerCase()}
              </button>
            )}
            <button type="button" className="vg-btn" onClick={onBack}>
              {tx('Voltar ao menu')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
