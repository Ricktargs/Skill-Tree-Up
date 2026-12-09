// =========================================================
// 🔎 CAÇA-PALAVRAS DO DIA — um tema por dia, 8 palavras escondidas
// em todas as direções. Arraste de uma ponta à outra (ou toque na
// primeira letra e depois na última). Achou todas: 🎟️ tickets (1x por dia).
// Grátis, não gasta energia.
// =========================================================
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { readProfileValue, writeProfileValue } from '../../../atualizacao2_0/ProfileStorage.js';
import { getActiveProfileId } from '../../../shared/activeProfile.js';
import { reward } from '../../../shared/rewards.js';
import { sfx } from '../../arvore/lib/sound.js';
import { setVideogameKeyHandler } from '../../../shared/videogamePanel.js';
import { dayKey, dayNumber, plain, seeded, shuffled, themeOfDay } from './wordlists.js';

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

/** monta a grade do dia (a mesma para todo mundo) */
export function buildPuzzle(d = new Date()) {
  const theme = themeOfDay(d);
  const rnd = seeded(dayNumber(d) * 7919 + 13);
  const chosen = shuffled(theme.words, rnd)
    .map((w) => ({ show: w, key: plain(w).replace(/[^A-Z]/g, '') }))
    .filter((w) => w.key.length <= SIZE)
    .slice(0, COUNT + 4);
  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(''));
  const placed = [];
  // as mais longas primeiro (cabem melhor)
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

const readSave = () => ({ day: '', found: [], done: false, startedAt: 0, ms: 0, best: 0, streak: 0, lastDay: '', ...(readProfileValue(KEY, getActiveProfileId(), {}) || {}) });

export default function CacaPalavras({ onExit }) {
  const today = dayKey();
  const puzzle = useMemo(() => buildPuzzle(), []);
  const [save, setSave] = useState(() => {
    const s = readSave();
    return s.day === today ? s : { ...s, day: today, found: [], done: false, startedAt: Date.now(), ms: 0 };
  });
  const persist = (n) => {
    writeProfileValue(KEY, getActiveProfileId(), n);
    setSave(n);
  };
  useEffect(() => {
    if (!save.startedAt) persist({ ...save, startedAt: Date.now() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    setVideogameKeyHandler((e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onExit();
      }
      return true;
    });
    return () => setVideogameKeyHandler(null);
  }, [onExit]);

  const [sel, setSel] = useState(null); // { a: [r,c], b: [r,c] }
  const [tapStart, setTapStart] = useState(null);
  const [wrong, setWrong] = useState(false);
  const gridRef = useRef(null);
  const dragging = useRef(false);

  const foundIdx = (key) => save.found.indexOf(key);
  const cellColor = useMemo(() => {
    const m = new Map();
    puzzle.words.forEach((w) => {
      const i = save.found.indexOf(w.key);
      if (i < 0) return;
      w.cells.forEach(([r, c]) => m.set(`${r},${c}`, COLORS[i % COLORS.length]));
    });
    return m;
  }, [puzzle, save.found]);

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
    const found = [...save.found, w.key];
    let next = { ...save, found };
    if (found.length >= puzzle.words.length && !save.done) {
      const ms = Date.now() - (save.startedAt || Date.now());
      const y = new Date();
      y.setDate(y.getDate() - 1);
      next = { ...next, done: true, ms, best: save.best ? Math.min(save.best, ms) : ms, streak: save.lastDay === dayKey(y) ? (save.streak || 0) + 1 : 1, lastDay: today };
      reward({ tickets: PRIZE, reason: `🔎 Caça-palavras: ${puzzle.theme.name}`, key: `caca-${today}` });
      play('coin');
    } else play('open');
    persist(next);
    return true;
  };

  const down = (e) => {
    const rc = cellAt(e.clientX, e.clientY);
    if (!rc || save.done) return;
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
    // tocou numa letra só: guarda como começo (toque na última letra depois)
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

  const fmtTime = (ms) => {
    const s = Math.floor(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const [, tick] = useState(0);
  useEffect(() => {
    if (save.done) return undefined;
    const t = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [save.done]);
  const elapsed = save.done ? save.ms : Date.now() - (save.startedAt || Date.now());

  return (
    <div className="pw-game cp">
      <div className="pw-hud">
        <button type="button" className="vg-btn ghost" onClick={onExit}>
          ← Jogos
        </button>
        <b className="pw-hud-title">
          🔎 Caça-palavras · {puzzle.theme.icon} {puzzle.theme.name}
        </b>
        <span className="pw-hud-stats">
          <span title="Tempo">⏱ {fmtTime(elapsed)}</span>
          <span title="Palavras achadas">
            ✅ {save.found.length}/{puzzle.words.length}
          </span>
        </span>
      </div>
      <p className="pw-sub">Arraste de uma ponta à outra da palavra (ou toque na primeira letra e depois na última). Vale em qualquer direção.</p>
      <div className="cp-body">
        <div ref={gridRef} className={`cp-grid ${wrong ? 'wrong' : ''}`} style={{ '--n': SIZE }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => ((dragging.current = false), setSel(null))}>
          {puzzle.grid.map((row, r) =>
            row.map((ch, c) => {
              const k = `${r},${c}`;
              const col = cellColor.get(k);
              return (
                <span key={k} data-rc={k} className={`cp-cell ${selSet.has(k) ? 'sel' : ''} ${col ? 'found' : ''} ${tapStart && tapStart[0] === r && tapStart[1] === c ? 'start' : ''}`} style={col ? { '--fc': col } : undefined}>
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
                {w.show}
              </li>
            );
          })}
        </ul>
      </div>
      {save.done && (
        <div className="pv-end">
          <p>
            🎉 Achou todas em <b>{fmtTime(save.ms)}</b>! 🎟️ +{PRIZE}
            {save.best ? ` · recorde ${fmtTime(save.best)}` : ''} · 🔥 {save.streak || 1} dia(s) seguidos
          </p>
          <small className="pv-next">Amanhã tem tema novo.</small>
        </div>
      )}
      <p className="pw-foot">Grátis · um caça-palavras por dia · achando todas: 🎟️ +{PRIZE}.</p>
    </div>
  );
}
