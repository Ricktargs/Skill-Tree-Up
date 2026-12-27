// =========================================================
// 🔎 CAÇA-PALAVRAS DO DIA — um tema por dia, 8 palavras escondidas
// em todas as direções. Arraste de uma ponta à outra (ou toque na
// primeira letra e depois na última).
// • Do dia: vira junto com as Missões (às 4h). Achou todas: 🎟️ (1x por dia).
// • 💡 Dica: mostra a primeira letra de uma palavra — no do dia, quem usa
//   dica não ganha os tickets.
// • 🎲 Treino: quantos quiser, com outros temas (sem tickets).
// • 📜 Histórico · 📖 dicionário de cada palavra achada.
// =========================================================
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { readProfileValue, writeProfileValue } from '../../../atualizacao2_0/ProfileStorage.js';
import { getActiveProfileId } from '../../../shared/activeProfile.js';
import { reward } from '../../../shared/rewards.js';
import { sfx } from '../../arvore/lib/sound.js';
import { setVideogameKeyHandler } from '../../../shared/videogamePanel.js';
import { openDictionary } from '../../../shared/spell/DictionaryWindow.jsx';
import { ask } from '../../../shared/Dialog.jsx';
import { THEMES, brDay, dayKey, dayNumber, plain, prevDayKey, seeded, shuffled, themeOfDay, untilNextDay } from './wordlists.js';
import { tx } from '../../../i18n/index.jsx';

const play = (n) => {
  try {
    sfx.play(n);
  } catch {
    /* sem som */
  }
};
const KEY = 'orbe-jogo-caca-v1';
const SIZE = 12;
const COUNT = 8;
const PRIZE = 15;
const DIRS = [
  [0, 1],
  [1, 0],
  [1, 1],
  [-1, 1],
  [0, -1],
  [-1, 0],
  [-1, -1],
  [1, -1]
];
const COLORS = ['#f59f00', '#12b886', '#4c6ef5', '#e64980', '#7950f2', '#fa5252', '#15aabf', '#82c91e'];
// letras de enchimento no jeito do português (mais vogais)
const FILL = 'AAAAEEEEIIIOOOOUUBCCDDFGGHJLLMMNNPPQRRRSSSTTVXZ';

/** monta a grade (do dia: a mesma para todo mundo; treino: aleatória) */
export function buildPuzzle({ theme, seed }) {
  const rnd = seeded(seed);
  const chosen = shuffled(theme.words, rnd)
    .map((w) => ({ show: w, key: plain(w).replace(/[^A-Z]/g, '') }))
    .filter((w) => w.key.length <= SIZE)
    .slice(0, COUNT + 4);
  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(''));
  const placed = [];
  for (const w of [...chosen].sort((a, b) => b.key.length - a.key.length)) {
    if (placed.length >= COUNT) break;
    let ok = false;
    for (let tries = 0; tries < 300 && !ok; tries += 1) {
      const [dr, dc] = DIRS[Math.floor(rnd() * DIRS.length)];
      const r0 = Math.floor(rnd() * SIZE);
      const c0 = Math.floor(rnd() * SIZE);
      const r1 = r0 + dr * (w.key.length - 1);
      const c1 = c0 + dc * (w.key.length - 1);
      if (r1 < 0 || r1 >= SIZE || c1 < 0 || c1 >= SIZE) continue;
      let fits = true;
      for (let i = 0; i < w.key.length; i += 1) {
        const cell = grid[r0 + dr * i][c0 + dc * i];
        if (cell && cell !== w.key[i]) {
          fits = false;
          break;
        }
      }
      if (!fits) continue;
      for (let i = 0; i < w.key.length; i += 1) grid[r0 + dr * i][c0 + dc * i] = w.key[i];
      placed.push({ ...w, cells: Array.from({ length: w.key.length }, (_, i) => [r0 + dr * i, c0 + dc * i]) });
      ok = true;
    }
  }
  for (let r = 0; r < SIZE; r += 1) for (let c = 0; c < SIZE; c += 1) if (!grid[r][c]) grid[r][c] = FILL[Math.floor(rnd() * FILL.length)];
  placed.sort((a, b) => a.key.localeCompare(b.key));
  return { theme, grid, words: placed };
}
const dailyPuzzle = () => buildPuzzle({ theme: themeOfDay(), seed: dayNumber() * 7919 + 13 });

// células numa linha reta (horizontal, vertical ou diagonal) entre a e b
const lineBetween = (a, b) => {
  const dr = Math.sign(b[0] - a[0]);
  const dc = Math.sign(b[1] - a[1]);
  const lr = Math.abs(b[0] - a[0]);
  const lc = Math.abs(b[1] - a[1]);
  if (!(lr === 0 || lc === 0 || lr === lc)) return null;
  const n = Math.max(lr, lc);
  return Array.from({ length: n + 1 }, (_, i) => [a[0] + dr * i, a[1] + dc * i]);
};

const readSave = () => ({ day: '', found: [], done: false, startedAt: 0, ms: 0, best: 0, streak: 0, lastDay: '', hintUsed: false, history: [], ...(readProfileValue(KEY, getActiveProfileId(), {}) || {}) });
const fmtTime = (ms) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export default function CacaPalavras({ onExit }) {
  const today = dayKey();
  const [save, setSave] = useState(() => {
    const s = readSave();
    return s.day === today ? s : { ...s, day: today, found: [], done: false, startedAt: 0, ms: 0, hintUsed: false };
  });
  // treino: { puzzle, found, done, startedAt, ms, hints }
  const [practice, setPractice] = useState(null);
  const daily = useMemo(() => dailyPuzzle(), []);
  const puzzle = practice ? practice.puzzle : daily;
  const state = practice || save;
  const persist = (n) => {
    writeProfileValue(KEY, getActiveProfileId(), n);
    setSave(n);
    window.dispatchEvent(new Event('orbe-activity-changed')); // 🏆 confere as conquistas
  };
  useEffect(() => {
    if (!save.startedAt) persist({ ...save, startedAt: Date.now() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [showHist, setShowHist] = useState(false);
  useEffect(() => {
    setVideogameKeyHandler((e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (showHist) setShowHist(false);
        else onExit();
      }
      return true;
    });
    return () => setVideogameKeyHandler(null);
  }, [onExit, showHist]);

  const [sel, setSel] = useState(null); // { a: [r,c], b: [r,c] }
  const [tapStart, setTapStart] = useState(null);
  const [wrong, setWrong] = useState(false);
  const [hint, setHint] = useState(null); // [r,c] piscando
  const gridRef = useRef(null);
  const dragging = useRef(false);

  const foundIdx = (key) => state.found.indexOf(key);
  const cellColor = useMemo(() => {
    const m = new Map();
    puzzle.words.forEach((w) => {
      const i = state.found.indexOf(w.key);
      if (i < 0) return;
      w.cells.forEach(([r, c]) => m.set(`${r},${c}`, COLORS[i % COLORS.length]));
    });
    return m;
  }, [puzzle, state.found]);

  const selCells = useMemo(() => {
    if (!sel || !sel.b) return sel && sel.a ? [sel.a] : [];
    return lineBetween(sel.a, sel.b) || [sel.a];
  }, [sel]);
  const selSet = new Set(selCells.map(([r, c]) => `${r},${c}`));

  const cellAt = (x, y) => {
    const el = document.elementFromPoint(x, y);
    const cell = el && el.closest && el.closest('[data-rc]');
    if (!cell || !gridRef.current || !gridRef.current.contains(cell)) return null;
    return cell.getAttribute('data-rc').split(',').map(Number);
  };

  const finishGame = (st) => {
    const ms = Date.now() - (st.startedAt || Date.now());
    const entry = { day: today, at: Date.now(), theme: puzzle.theme.name, icon: puzzle.theme.icon, ms, hint: practice ? (st.hints || 0) > 0 : st.hintUsed, mode: practice ? 'treino' : 'dia' };
    return { ms, entry };
  };

  const check = (a, b) => {
    const line = lineBetween(a, b);
    if (!line || line.length < 2) return false;
    const txt = line.map(([r, c]) => puzzle.grid[r][c]).join('');
    const rev = [...txt].reverse().join('');
    const w = puzzle.words.find((x) => foundIdx(x.key) < 0 && (x.key === txt || x.key === rev));
    if (!w) {
      setWrong(true);
      setTimeout(() => setWrong(false), 350);
      play('tick');
      return false;
    }
    const found = [...state.found, w.key];
    const all = found.length >= puzzle.words.length;
    setHint(null);
    if (practice) {
      let np = { ...practice, found };
      if (all) {
        const { ms, entry } = finishGame(practice);
        np = { ...np, done: true, ms };
        persist({ ...save, history: [entry, ...(save.history || [])].slice(0, 400) });
        play('coin');
      } else play('open');
      setPractice(np);
      return true;
    }
    let next = { ...save, found };
    if (all && !save.done) {
      const { ms, entry } = finishGame(save);
      next = {
        ...next,
        done: true,
        ms,
        best: save.hintUsed ? save.best : save.best ? Math.min(save.best, ms) : ms,
        streak: save.lastDay === prevDayKey(today) ? (save.streak || 0) + 1 : 1,
        lastDay: today,
        history: [entry, ...(save.history || [])].slice(0, 400)
      };
      if (!save.hintUsed) reward({ tickets: PRIZE, reason: `🔎 ${tx('Caça-palavras')}: ${tx(puzzle.theme.name)}`, key: `caca-${today}` });
      play('coin');
    } else play('open');
    persist(next);
    return true;
  };

  // 💡 dica: pisca a primeira letra de uma palavra que falta
  const giveHint = async () => {
    if (state.done) return;
    if (!practice && !save.hintUsed) {
      const ok = await ask({
        icon: '💡',
        title: tx('Usar uma dica?'),
        message: tx('No caça-palavras do dia, quem usa dica não ganha os {PRIZE} 🎟️ de hoje. As dicas seguintes de hoje ficam liberadas.', { PRIZE }),
        yes: tx('Usar a dica')
      });
      if (!ok) return;
      persist({ ...save, hintUsed: true });
    }
    if (practice) setPractice({ ...practice, hints: (practice.hints || 0) + 1 });
    const left = puzzle.words.filter((w) => foundIdx(w.key) < 0);
    const w = left[Math.floor(Math.random() * left.length)];
    if (!w) return;
    play('tick');
    setHint(w.cells[0]);
    setTimeout(() => setHint((h) => (h === w.cells[0] ? null : h)), 4000);
  };

  const down = (e) => {
    const rc = cellAt(e.clientX, e.clientY);
    if (!rc || state.done) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ok */
    }
    dragging.current = true;
    setSel({ a: tapStart || rc, b: tapStart ? rc : null });
  };
  const move = (e) => {
    if (!dragging.current) return;
    const rc = cellAt(e.clientX, e.clientY);
    if (rc) setSel((s) => (s ? { ...s, b: rc } : s));
  };
  const up = (e) => {
    if (!dragging.current) return;
    dragging.current = false;
    const rc = cellAt(e.clientX, e.clientY) || (sel && sel.b);
    const a = sel && sel.a;
    if (!a) return;
    if (!rc || (rc[0] === a[0] && rc[1] === a[1])) {
      if (tapStart && !(tapStart[0] === a[0] && tapStart[1] === a[1])) {
        check(tapStart, a);
        setTapStart(null);
        setSel(null);
      } else {
        setTapStart(a);
        setSel({ a, b: null });
      }
      return;
    }
    check(a, rc);
    setTapStart(null);
    setSel(null);
  };

  const newPractice = () => {
    play('door');
    const theme = THEMES[Math.floor(Math.random() * THEMES.length)];
    setPractice({ puzzle: buildPuzzle({ theme, seed: Math.floor(Math.random() * 1e9) }), found: [], done: false, startedAt: Date.now(), ms: 0, hints: 0 });
    setSel(null);
    setTapStart(null);
    setHint(null);
  };

  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const elapsed = state.done ? state.ms : Date.now() - (state.startedAt || Date.now());
  const hist = save.history || [];

  return (
    <div className="pw-game cp">
      <div className="pw-hud">
        <button type="button" className="vg-btn ghost" onClick={onExit}>
          {tx('← Jogos')}
        </button>
        <b className="pw-hud-title">
          {tx('🔎 Caça-palavras ·')} {puzzle.theme.icon} {tx(puzzle.theme.name)} {practice && <em className="pw-tag">{tx('treino')}</em>}
        </b>
        <span className="pw-hud-stats">
          <span title={tx('Tempo')}>⏱ {fmtTime(elapsed)}</span>
          <span title={tx('Palavras achadas')}>
            ✅ {state.found.length}/{puzzle.words.length}
          </span>
          {!practice && <span title={tx('Dias seguidos completando')}>🔥 {save.streak || 0}</span>}
        </span>
        <div className="pw-hud-btns">
          <button type="button" className="pw-chip" onClick={giveHint} disabled={state.done} title={practice ? tx('Mostra a primeira letra de uma palavra') : tx('Mostra a primeira letra de uma palavra (no do dia, perde os {PRIZE} 🎟️)', { PRIZE })}>
            {tx('💡 Dica')}
          </button>
          <button type="button" className="pw-chip" onClick={() => (play('tick'), setShowHist(true))}>
            {tx('📜 Histórico')}
          </button>
          {practice ? (
            <button type="button" className="pw-chip" onClick={() => (play('tick'), setPractice(null))}>
              {tx('📅 Do dia')}
            </button>
          ) : (
            <button type="button" className="pw-chip" onClick={newPractice} title={tx('Outros temas (não vale tickets)')}>
              {tx('🎲 Treinar')}
            </button>
          )}
        </div>
      </div>
      <div className="cp-body">
        <div ref={gridRef} className={`cp-grid ${wrong ? 'wrong' : ''}`} style={{ '--n': SIZE }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => ((dragging.current = false), setSel(null))}>
          {puzzle.grid.map((row, r) =>
            row.map((ch, c) => {
              const k = `${r},${c}`;
              const col = cellColor.get(k);
              const isHint = hint && hint[0] === r && hint[1] === c;
              return (
                <span key={k} data-rc={k} className={`cp-cell ${selSet.has(k) ? 'sel' : ''} ${col ? 'found' : ''} ${tapStart && tapStart[0] === r && tapStart[1] === c ? 'start' : ''} ${isHint ? 'hint' : ''}`} style={col ? { '--fc': col } : undefined}>
                  {ch}
                </span>
              );
            })
          )}
        </div>
        <ul className="cp-words">
          {puzzle.words.map((w) => {
            const i = foundIdx(w.key);
            return (
              <li key={w.key} className={i >= 0 ? 'done' : ''} style={i >= 0 ? { '--fc': COLORS[i % COLORS.length] } : undefined}>
                <span>{w.show}</span>
                {i >= 0 && (
                  <button type="button" className="cp-dict" onClick={() => openDictionary(w.show)} title={tx('Dicionário: {show}', { show: w.show })}>
                    📖
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      {state.done && (
        <div className="pv-end">
          <p>
            {tx('🎉 Achou todas em')} <b>{fmtTime(state.ms)}</b>!{' '}
            {practice ? tx('(treino)') : save.hintUsed ? tx('(com dica: sem tickets)') : `🎟️ +${PRIZE}`}
            {!practice && save.best ? tx(' · recorde {v1}', { v1: fmtTime(save.best) }) : ''}
          </p>
          <div className="pv-end-btns">
            <button type="button" className="vg-btn primary" onClick={newPractice}>
              🎲 {practice ? tx('Outro caça-palavras') : tx('Treinar com outro tema')}
            </button>
          </div>
          {!practice && <small className="pv-next">{tx('Novo caça-palavras do dia em')} {untilNextDay()} {tx('(vira junto com as Missões)')}</small>}
        </div>
      )}
      <p className="pw-foot">{tx('Grátis · do dia: achando todas sem dica, 🎟️ +')}{PRIZE} {tx('· treino à vontade (sem tickets) · 📖 nas palavras achadas abre o dicionário.')}</p>

      {showHist && (
        <div className="pw-modal" onPointerDown={(e) => e.target === e.currentTarget && setShowHist(false)}>
          <div className="pw-modal-box">
            <header>
              <b>{tx('📜 Histórico do Caça-palavras')}</b>
              <button type="button" className="pw-chip" onClick={() => setShowHist(false)}>
                ✕
              </button>
            </header>
            <div className="pw-hist-stats">
              <span>
                <b>{hist.length}</b> {tx('completados')}
              </span>
              <span>
                <b>{hist.filter((h) => !h.hint).length}</b> {tx('sem dica')}
              </span>
              <span>
                <b>{save.best ? fmtTime(save.best) : '—'}</b> {tx('recorde do dia')}
              </span>
            </div>
            {hist.length === 0 ? (
              <p className="pw-sub">{tx('Nenhum completado ainda.')}</p>
            ) : (
              <ul className="pw-hist">
                {hist.map((h, i) => (
                  <li key={i} className="won">
                    <span className="pw-hist-day">{brDay(h.day)}</span>
                    <span className={`pw-tag ${h.mode === 'treino' ? '' : 'day'}`}>{h.mode === 'treino' ? tx('treino') : tx('do dia')}</span>
                    <b className="pw-hist-word">
                      {h.icon} {tx(h.theme)}
                    </b>
                    <span>
                      ⏱ {fmtTime(h.ms)} {h.hint ? '· 💡' : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
