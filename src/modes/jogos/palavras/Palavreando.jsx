// =========================================================
// 🟩 PALAVREANDO — a palavra do dia (5 letras, 6 tentativas)
// 🟩 letra certa no lugar certo · 🟨 a letra existe, em outro lugar ·
// ⬛ a letra não está na palavra. Acentos não importam.
// Uma palavra por dia (a mesma para todo mundo). Acertou: 🎟️ tickets
// (mais rápido = mais tickets). Grátis, não gasta energia.
// =========================================================
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { readProfileValue, writeProfileValue } from '../../../atualizacao2_0/ProfileStorage.js';
import { getActiveProfileId } from '../../../shared/activeProfile.js';
import { reward } from '../../../shared/rewards.js';
import { sfx } from '../../arvore/lib/sound.js';
import { setVideogameKeyHandler } from '../../../shared/videogamePanel.js';
import { ALLOWED, dayKey, plain, wordOfDay } from './wordlists.js';

const play = (n) => {
  try {
    sfx.play(n);
  } catch {
    /* sem som */
  }
};
const KEY = 'orbe-jogo-palavreando-v1';
const TRIES = 6;
const PRIZE = [20, 16, 13, 10, 8, 6];
const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

/** cores de uma tentativa (trata letras repetidas do jeito certo) */
export function scoreGuess(guess, answer) {
  const g = plain(guess).split('');
  const a = plain(answer).split('');
  const res = Array(5).fill('absent');
  const left = {};
  a.forEach((ch, i) => {
    if (g[i] === ch) res[i] = 'correct';
    else left[ch] = (left[ch] || 0) + 1;
  });
  g.forEach((ch, i) => {
    if (res[i] === 'correct') return;
    if (left[ch]) {
      res[i] = 'present';
      left[ch] -= 1;
    }
  });
  return res;
}

const readSave = () => ({ day: '', guesses: [], status: 'playing', stats: { played: 0, won: 0, streak: 0, best: 0, dist: [0, 0, 0, 0, 0, 0], lastWin: '' }, ...(readProfileValue(KEY, getActiveProfileId(), {}) || {}) });

// a palavra existe? (lista própria + corretor em português; se o corretor não responder, aceita)
async function isWord(g) {
  if (ALLOWED.has(g)) return true;
  try {
    const { validWords } = await import('../../../shared/spell/spell.js');
    const r = await Promise.race([validWords([g.toLowerCase()]), new Promise((res) => setTimeout(() => res(null), 3500))]);
    return r === null ? true : r.length > 0;
  } catch {
    return true;
  }
}

export default function Palavreando({ onExit }) {
  const today = dayKey();
  const answer = useMemo(() => wordOfDay(), []);
  const [save, setSave] = useState(() => {
    const s = readSave();
    return s.day === today ? s : { ...s, day: today, guesses: [], status: 'playing' };
  });
  const [cur, setCur] = useState('');
  const [msg, setMsg] = useState('');
  const [shake, setShake] = useState(false);
  const [checking, setChecking] = useState(false);
  const persist = (n) => {
    writeProfileValue(KEY, getActiveProfileId(), n);
    setSave(n);
  };
  const scores = useMemo(() => save.guesses.map((g) => scoreGuess(g, answer)), [save.guesses, answer]);
  // cor de cada tecla (a melhor informação que já se tem dela)
  const keyState = useMemo(() => {
    const k = {};
    const rank = { absent: 1, present: 2, correct: 3 };
    save.guesses.forEach((g, gi) =>
      plain(g)
        .split('')
        .forEach((ch, i) => {
          const s = scores[gi][i];
          if (!k[ch] || rank[s] > rank[k[ch]]) k[ch] = s;
        })
    );
    return k;
  }, [save.guesses, scores]);

  const flash = (t) => {
    setMsg(t);
    setShake(true);
    setTimeout(() => setShake(false), 450);
    setTimeout(() => setMsg((m) => (m === t ? '' : m)), 2200);
  };

  const submit = useCallback(async () => {
    if (save.status !== 'playing' || checking) return;
    const g = plain(cur);
    if (g.length < 5) return flash('A palavra tem 5 letras');
    setChecking(true);
    const ok = await isWord(g);
    setChecking(false);
    if (!ok) {
      play('error');
      return flash('Palavra não reconhecida');
    }
    const guesses = [...save.guesses, g];
    const won = g === plain(answer);
    const lost = !won && guesses.length >= TRIES;
    let next = { ...save, guesses, status: won ? 'won' : lost ? 'lost' : 'playing' };
    if (won || lost) {
      const st = { ...save.stats, dist: [...(save.stats.dist || [0, 0, 0, 0, 0, 0])] };
      st.played += 1;
      if (won) {
        st.won += 1;
        st.dist[guesses.length - 1] += 1;
        const y = new Date();
        y.setDate(y.getDate() - 1);
        st.streak = st.lastWin === dayKey(y) ? st.streak + 1 : 1;
        st.best = Math.max(st.best, st.streak);
        st.lastWin = today;
        reward({ tickets: PRIZE[guesses.length - 1], reason: `🟩 Palavreando (${guesses.length}/6)`, key: `palavreando-${today}` });
        play('coin');
      } else {
        st.streak = 0;
        play('fail');
      }
      next = { ...next, stats: st };
    } else play('tick');
    persist(next);
    setCur('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur, save, answer, checking]);

  const type = useCallback(
    (k) => {
      if (save.status !== 'playing') return;
      if (k === 'ENTER') return submit();
      if (k === 'BACK') return setCur((c) => c.slice(0, -1));
      const ch = plain(k);
      if (/^[A-Z]$/.test(ch)) setCur((c) => (c.length < 5 ? c + ch : c));
      return undefined;
    },
    [save.status, submit]
  );

  // teclado do computador (pelo "porteiro" do Videogame; Esc volta aos jogos)
  useEffect(() => {
    setVideogameKeyHandler((e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onExit();
        return true;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return true;
      if (e.key === 'Enter') {
        e.preventDefault();
        type('ENTER');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        type('BACK');
      } else if (e.key.length === 1 && /\p{L}/u.test(e.key)) type(e.key);
      return true;
    });
    return () => setVideogameKeyHandler(null);
  }, [type, onExit]);

  // tempo até a próxima palavra
  const [, tick] = useState(0);
  useEffect(() => {
    if (save.status === 'playing') return undefined;
    const t = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [save.status]);
  const until = () => {
    const n = new Date();
    const m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
    const s = Math.max(0, Math.floor((m - n) / 1000));
    return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };

  const rows = [];
  for (let r = 0; r < TRIES; r += 1) {
    const g = save.guesses[r];
    const isCur = !g && r === save.guesses.length && save.status === 'playing';
    const letters = g ? g.split('') : isCur ? cur.split('') : [];
    rows.push(
      <div key={r} className={`pv-row ${isCur && shake ? 'shake' : ''}`}>
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i} className={`pv-cell ${g ? scores[r][i] : letters[i] ? 'filled' : ''}`} style={g ? { animationDelay: `${i * 0.12}s` } : undefined}>
            {letters[i] || ''}
          </span>
        ))}
      </div>
    );
  }
  const st = save.stats;
  const done = save.status !== 'playing';
  return (
    <div className="pw-game pv">
      <div className="pw-hud">
        <button type="button" className="vg-btn ghost" onClick={onExit}>
          ← Jogos
        </button>
        <b className="pw-hud-title">🟩 Palavreando</b>
        <span className="pw-hud-stats">
          <span title="Dias seguidos acertando">🔥 {st.streak}</span>
          <span title="Acertos">🏆 {st.won}/{st.played}</span>
        </span>
      </div>
      <p className="pw-sub">A palavra do dia tem 5 letras. Você tem 6 tentativas — acento não importa.</p>
      <div className="pv-msg" aria-live="polite">
        {checking ? 'Conferindo…' : msg}
      </div>
      <div className="pv-grid">{rows}</div>

      {done ? (
        <div className="pv-end">
          {save.status === 'won' ? (
            <p>
              🎉 Acertou em <b>{save.guesses.length}</b>/6! <span className="pv-ans">{answer.toUpperCase()}</span> · 🎟️ +{PRIZE[save.guesses.length - 1]}
            </p>
          ) : (
            <p>
              A palavra era <span className="pv-ans">{answer.toUpperCase()}</span>. Amanhã tem outra!
            </p>
          )}
          <div className="pv-dist">
            {(st.dist || []).map((n, i) => (
              <div key={i} className={save.status === 'won' && save.guesses.length === i + 1 ? 'me' : ''}>
                <small>{i + 1}</small>
                <i style={{ width: `${Math.max(6, (n / Math.max(1, ...(st.dist || [1]))) * 100)}%` }}>{n}</i>
              </div>
            ))}
          </div>
          <small className="pv-next">Próxima palavra em {until()}</small>
        </div>
      ) : (
        <div className="pv-keys">
          {ROWS.map((row, ri) => (
            <div key={ri} className="pv-krow">
              {ri === 2 && (
                <button type="button" className="pv-key wide" onClick={() => type('ENTER')}>
                  Enter
                </button>
              )}
              {row.split('').map((k) => (
                <button key={k} type="button" className={`pv-key ${keyState[k] || ''}`} onClick={() => type(k)}>
                  {k}
                </button>
              ))}
              {ri === 2 && (
                <button type="button" className="pv-key wide" onClick={() => type('BACK')} aria-label="Apagar">
                  ⌫
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <p className="pw-foot">Grátis · uma palavra por dia · acertando você ganha de 6 a 20 🎟️ (quanto antes, mais).</p>
    </div>
  );
}
