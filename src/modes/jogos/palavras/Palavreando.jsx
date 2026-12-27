// =========================================================
// 🟩 PALAVREANDO — a palavra do dia (5 letras, 6 tentativas)
// 🟩 letra certa no lugar certo · 🟨 existe em outro lugar · ⬛ não está.
// • Escreva em qualquer ordem: clique num quadrado (ou use Tab, Espaço e as
//   setas) e digite a letra ali.
// • Palavra do dia: vira junto com as Missões (às 4h). Acertou: 🎟️.
// • 🎲 Treino: quantas palavras quiser (não vale tickets).
// • 📜 Histórico de acertos e erros · 📖 Dicionário da palavra (no fim).
// • 💡 Dica: mostra uma letra certa no lugar dela (até 3 por partida).
//   Na palavra do dia, quem usa dica não ganha os 🎟️ daquele dia.
// =========================================================
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { readProfileValue, writeProfileValue } from '../../../atualizacao2_0/ProfileStorage.js';
import { getActiveProfileId } from '../../../shared/activeProfile.js';
import { reward } from '../../../shared/rewards.js';
import { sfx } from '../../arvore/lib/sound.js';
import { setVideogameKeyHandler } from '../../../shared/videogamePanel.js';
import { openDictionary } from '../../../shared/spell/DictionaryWindow.jsx';
import { ask } from '../../../shared/Dialog.jsx';
import { ALLOWED, ANSWERS, brDay, dayKey, plain, prevDayKey, untilNextDay, wordOfDay } from './wordlists.js';
import { tx } from '../../../i18n/index.jsx';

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
const EMPTY = ['', '', '', '', ''];
const MAX_HINTS = 3;
// linha nova já com as letras das dicas no lugar
const rowWith = (hints, word) => EMPTY.map((x, i) => ((hints || []).includes(i) ? plain(word)[i] : ''));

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

const readSave = () => ({
  day: '',
  guesses: [],
  status: 'playing',
  history: [],
  stats: { played: 0, won: 0, streak: 0, best: 0, dist: [0, 0, 0, 0, 0, 0], lastWin: '' },
  ...(readProfileValue(KEY, getActiveProfileId(), {}) || {})
});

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
const randomWord = (not) => {
  let w = ANSWERS[Math.floor(Math.random() * ANSWERS.length)];
  for (let i = 0; i < 6 && plain(w) === plain(not); i += 1) w = ANSWERS[Math.floor(Math.random() * ANSWERS.length)];
  return w;
};

export default function Palavreando({ onExit }) {
  const today = dayKey();
  const daily = useMemo(() => wordOfDay(), []);
  const [save, setSave] = useState(() => {
    const s = readSave();
    return s.day === today ? s : { ...s, day: today, guesses: [], status: 'playing', hints: [], hintUsed: false };
  });
  // treino: { word, guesses, status } (não vale tickets)
  const [practice, setPractice] = useState(null);
  // letras da linha e posição do cursor: guardadas também numa ref, para
  // várias teclas seguidas (digitação rápida) usarem sempre o valor de agora
  const [slots, setSlotsState] = useState(EMPTY);
  const [cursor, setCursorState] = useState(0);
  const slotsRef = useRef(EMPTY);
  const cursorRef = useRef(0);
  const setSlots = (v) => {
    slotsRef.current = typeof v === 'function' ? v(slotsRef.current) : v;
    setSlotsState(slotsRef.current);
  };
  const setCursor = (v) => {
    cursorRef.current = typeof v === 'function' ? v(cursorRef.current) : v;
    setCursorState(cursorRef.current);
  };
  const [msg, setMsg] = useState('');
  const [shake, setShake] = useState(false);
  const [checking, setChecking] = useState(false);
  const [showHist, setShowHist] = useState(false);

  const game = practice || { word: daily, guesses: save.guesses, status: save.status, hints: save.hints || [] };
  const hints = game.hints || [];
  const answer = game.word;
  const persist = (n) => {
    writeProfileValue(KEY, getActiveProfileId(), n);
    setSave(n);
    window.dispatchEvent(new Event('orbe-activity-changed')); // 🏆 confere as conquistas
  };
  const scores = useMemo(() => game.guesses.map((g) => scoreGuess(g, answer)), [game.guesses, answer]);
  const keyState = useMemo(() => {
    const k = {};
    const rank = { absent: 1, present: 2, correct: 3 };
    game.guesses.forEach((g, gi) =>
      plain(g)
        .split('')
        .forEach((ch, i) => {
          const s = scores[gi][i];
          if (!k[ch] || rank[s] > rank[k[ch]]) k[ch] = s;
        })
    );
    return k;
  }, [game.guesses, scores]);

  const flash = (t) => {
    setMsg(t);
    setShake(true);
    setTimeout(() => setShake(false), 450);
    setTimeout(() => setMsg((m) => (m === t ? '' : m)), 2200);
  };
  // linha nova: as letras das dicas já vêm no lugar; o cursor vai para o primeiro vazio
  const resetRow = (h = hints, word = answer) => {
    const row = rowWith(h, word);
    setSlots(row);
    setCursor(Math.max(0, row.findIndex((x) => !x)));
  };
  // abriu o jogo do dia com dicas já usadas: elas aparecem na linha
  useEffect(() => {
    if (hints.length && game.status === 'playing') resetRow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const addHistory = (s, entry) => ({ ...s, history: [entry, ...(s.history || [])].slice(0, 400) });

  const submit = useCallback(async () => {
    if (game.status !== 'playing' || checking) return;
    if (slotsRef.current.some((x) => !x)) return flash(tx('Preencha as 5 letras'));
    const g = slotsRef.current.join('');
    setChecking(true);
    const ok = await isWord(g);
    setChecking(false);
    if (!ok) {
      play('error');
      return flash(tx('Palavra não reconhecida'));
    }
    const guesses = [...game.guesses, g];
    const won = g === plain(answer);
    const lost = !won && guesses.length >= TRIES;
    const status = won ? 'won' : lost ? 'lost' : 'playing';
    resetRow();
    const entry = { day: today, at: Date.now(), word: answer, tries: guesses.length, won, mode: practice ? 'treino' : 'dia', ...(hints.length ? { hint: true } : {}) };
    if (practice) {
      setPractice({ ...practice, guesses, status });
      if (won || lost) {
        persist(addHistory(save, entry));
        play(won ? 'coin' : 'fail');
      } else play('tick');
      return undefined;
    }
    let next = { ...save, guesses, status };
    if (won || lost) {
      const st = { ...save.stats, dist: [...(save.stats.dist || [0, 0, 0, 0, 0, 0])] };
      st.played += 1;
      if (won) {
        st.won += 1;
        st.dist[guesses.length - 1] += 1;
        st.streak = st.lastWin === prevDayKey(today) ? st.streak + 1 : 1;
        st.best = Math.max(st.best, st.streak);
        st.lastWin = today;
        if (!save.hintUsed) reward({ tickets: PRIZE[guesses.length - 1], reason: `🟩 Palavreando (${guesses.length}/6)`, key: `palavreando-${today}` });
        play('coin');
      } else {
        st.streak = 0;
        play('fail');
      }
      next = addHistory({ ...next, stats: st }, entry);
    } else play('tick');
    persist(next);
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots, save, practice, answer, checking, game]);

  // digitar / apagar / andar entre os quadrados (dá para preencher fora da ordem)
  const typeLetter = (ch) => {
    const cur = cursorRef.current;
    const n = [...slotsRef.current];
    n[cur] = ch;
    // vai para o próximo quadrado vazio (à frente; se não tiver, o primeiro vazio)
    let nx = n.findIndex((x, i) => i > cur && !x);
    if (nx < 0) nx = n.findIndex((x) => !x);
    setSlots(n);
    setCursor(nx < 0 ? Math.min(4, cur + 1) : nx);
  };
  const backspace = () => {
    const cur = cursorRef.current;
    const n = [...slotsRef.current];
    if (n[cur]) {
      n[cur] = '';
      setSlots(n);
      return;
    }
    const prev = Math.max(0, cur - 1);
    n[prev] = '';
    setSlots(n);
    setCursor(prev);
  };
  const type = useCallback(
    (k) => {
      if (game.status !== 'playing') return undefined;
      if (k === 'ENTER') return submit();
      if (k === 'BACK') return backspace();
      if (k === 'NEXT') return setCursor((c) => (c + 1) % 5);
      if (k === 'PREV') return setCursor((c) => (c + 4) % 5);
      const ch = plain(k);
      if (/^[A-Z]$/.test(ch)) typeLetter(ch);
      return undefined;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game.status, submit, cursor]
  );

  // teclado do computador (pelo "porteiro" do Videogame; Esc volta aos jogos)
  useEffect(() => {
    setVideogameKeyHandler((e) => {
      if (showHist) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setShowHist(false);
        }
        return true;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        onExit();
        return true;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return true;
      if (e.key === 'Enter') {
        e.preventDefault();
        type('ENTER');
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        type('BACK');
      } else if ((e.key === 'Tab' && !e.shiftKey) || e.key === ' ' || e.key === 'ArrowRight') {
        e.preventDefault();
        type('NEXT');
      } else if ((e.key === 'Tab' && e.shiftKey) || e.key === 'ArrowLeft') {
        e.preventDefault();
        type('PREV');
      } else if (e.key.length === 1 && /\p{L}/u.test(e.key)) type(e.key);
      return true;
    });
    return () => setVideogameKeyHandler(null);
  }, [type, onExit, showHist]);

  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const newPractice = () => {
    play('door');
    const word = randomWord(daily);
    resetRow([], word);
    setPractice({ word, guesses: [], status: 'playing', hints: [] });
  };
  const backToDaily = () => {
    play('tick');
    resetRow(save.hints || [], daily);
    setPractice(null);
  };

  // 💡 dica: uma letra certa no lugar dela (uma que você ainda não descobriu)
  const giveHint = async () => {
    if (game.status !== 'playing' || checking) return;
    const known = new Set();
    scores.forEach((row) => row.forEach((sc, i) => sc === 'correct' && known.add(i)));
    const free = [0, 1, 2, 3, 4].filter((i) => !known.has(i) && !hints.includes(i));
    if (hints.length >= MAX_HINTS) return flash(tx('Já usou as {MAX_HINTS} dicas desta palavra', { MAX_HINTS }));
    if (!free.length) return flash(tx('Você já sabe todas as letras!'));
    if (!practice && !save.hintUsed) {
      const ok = await ask({
        icon: '💡',
        title: tx('Usar uma dica?'),
        message: tx('Na palavra do dia, quem usa dica não ganha os 🎟️ de hoje (a sequência de dias continua valendo). As outras dicas de hoje ficam liberadas.'),
        yes: tx('Usar a dica')
      });
      if (!ok) return;
    }
    const pos = free[Math.floor(Math.random() * free.length)];
    const next = [...hints, pos];
    play('tick');
    if (practice) setPractice({ ...practice, hints: next });
    else persist({ ...save, hints: next, hintUsed: true });
    // põe a letra na linha de agora (sem apagar o que você já escreveu nos outros quadrados)
    const row = [...slotsRef.current];
    row[pos] = plain(answer)[pos];
    setSlots(row);
    const empty = row.findIndex((x) => !x);
    if (empty >= 0) setCursor(empty);
  };

  const rows = [];
  for (let r = 0; r < TRIES; r += 1) {
    const g = game.guesses[r];
    const isCur = !g && r === game.guesses.length && game.status === 'playing';
    rows.push(
      <div key={r} className={`pv-row ${isCur && shake ? 'shake' : ''}`}>
        {Array.from({ length: 5 }, (_, i) => {
          const letter = g ? g[i] : isCur ? slots[i] : '';
          const cls = g ? scores[r][i] : `${letter ? 'filled' : ''} ${isCur && i === cursor ? 'cursor' : ''} ${isCur ? 'editable' : ''} ${isCur && hints.includes(i) && letter === plain(answer)[i] ? 'hinted' : ''}`;
          return (
            <span
              key={i}
              className={`pv-cell ${cls}`}
              style={g ? { animationDelay: `${i * 0.12}s` } : undefined}
              onClick={isCur ? () => setCursor(i) : undefined}
              role={isCur ? 'button' : undefined}
              aria-label={isCur ? tx('Letra {v1}', { v1: i + 1 }) : undefined}
            >
              {letter || ''}
            </span>
          );
        })}
      </div>
    );
  }
  const st = save.stats;
  const done = game.status !== 'playing';
  const hist = save.history || [];

  return (
    <div className="pw-game pv">
      <div className="pw-hud">
        <button type="button" className="vg-btn ghost" onClick={onExit}>
          {tx('← Jogos')}
        </button>
        <b className="pw-hud-title">{tx('🟩 Palavreando')} {practice && <em className="pw-tag">{tx('treino')}</em>}</b>
        <span className="pw-hud-stats">
          <span title={tx('Dias seguidos acertando a palavra do dia')}>🔥 {st.streak}</span>
          <span title={tx('Palavras do dia acertadas')}>🏆 {st.won}/{st.played}</span>
        </span>
        <div className="pw-hud-btns">
          <button type="button" className="pw-chip" onClick={() => (play('tick'), setShowHist(true))} title={tx('Acertos e erros')}>
            {tx('📜 Histórico')}
          </button>
          <button
            type="button"
            className="pw-chip"
            onClick={giveHint}
            disabled={done || hints.length >= MAX_HINTS}
            title={practice ? tx('Mostra uma letra certa no lugar dela') : tx('Mostra uma letra certa no lugar dela (na palavra do dia, perde os 🎟️ de hoje)')}
          >
            {tx('💡 Dica')}{hints.length ? ` ${hints.length}/${MAX_HINTS}` : ''}
          </button>
          {practice ? (
            <button type="button" className="pw-chip" onClick={backToDaily}>
              {tx('📅 Palavra do dia')}
            </button>
          ) : (
            <button type="button" className="pw-chip" onClick={newPractice} title={tx('Jogar outras palavras (não vale tickets)')}>
              {tx('🎲 Treinar')}
            </button>
          )}
        </div>
      </div>
      <div className="pv-msg" aria-live="polite">
        {checking ? tx('Conferindo…') : msg}
      </div>
      <div className="pv-grid">{rows}</div>

      {done ? (
        <div className="pv-end">
          {game.status === 'won' ? (
            <p>
              {tx('🎉 Acertou em')} <b>{game.guesses.length}</b>/6! <span className="pv-ans">{answer.toUpperCase()}</span>
              {!practice && <> · 🎟️ +{PRIZE[game.guesses.length - 1]}</>}
            </p>
          ) : (
            <p>
              {tx('A palavra era')} <span className="pv-ans">{answer.toUpperCase()}</span>.
            </p>
          )}
          <div className="pv-end-btns">
            <button type="button" className="vg-btn" onClick={() => openDictionary(answer)}>
              {tx('📖 Dicionário: “')}{answer}”
            </button>
            <button type="button" className="vg-btn primary" onClick={newPractice}>
              🎲 {practice ? tx('Outra palavra') : tx('Treinar outras palavras')}
            </button>
          </div>
          {!practice && (
            <>
              <div className="pv-dist">
                {(st.dist || []).map((n, i) => (
                  <div key={i} className={game.status === 'won' && game.guesses.length === i + 1 ? 'me' : ''}>
                    <small>{i + 1}</small>
                    <i style={{ width: `${Math.max(6, (n / Math.max(1, ...(st.dist || [1]))) * 100)}%` }}>{n}</i>
                  </div>
                ))}
              </div>
              <small className="pv-next">{tx('Próxima palavra do dia em')} {untilNextDay()} {tx('(vira junto com as Missões)')}</small>
            </>
          )}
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
                <button type="button" className="pv-key wide" onClick={() => type('BACK')} aria-label={tx('Apagar')}>
                  ⌫
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <p className="pw-foot">{tx('Grátis · palavra do dia: de 6 a 20 🎟️ (quanto antes, mais) · treino à vontade (sem tickets).')}</p>

      {showHist && (
        <div className="pw-modal" onPointerDown={(e) => e.target === e.currentTarget && setShowHist(false)}>
          <div className="pw-modal-box">
            <header>
              <b>{tx('📜 Histórico do Palavreando')}</b>
              <button type="button" className="pw-chip" onClick={() => setShowHist(false)}>
                ✕
              </button>
            </header>
            <div className="pw-hist-stats">
              <span>
                <b>{hist.filter((h) => h.won).length}</b> {tx('acertos')}
              </span>
              <span>
                <b>{hist.filter((h) => !h.won).length}</b> {tx('erros')}
              </span>
              <span>
                <b>{st.best}</b> {tx('melhor sequência 🔥')}
              </span>
            </div>
            {hist.length === 0 ? (
              <p className="pw-sub">{tx('Nenhuma partida ainda.')}</p>
            ) : (
              <ul className="pw-hist">
                {hist.map((h, i) => (
                  <li key={i} className={h.won ? 'won' : 'lost'}>
                    <span className="pw-hist-day">{brDay(h.day)}</span>
                    <span className={`pw-tag ${h.mode === 'treino' ? '' : 'day'}`}>{h.mode === 'treino' ? tx('treino') : tx('do dia')}</span>
                    <b className="pw-hist-word">{h.word.toUpperCase()}</b>
                    <span>{h.won ? `✅ ${h.tries}/6` : tx('❌ não acertou')}</span>
                    <button type="button" className="pw-chip" onClick={() => openDictionary(h.word)} title={tx('Ver no dicionário')}>
                      📖
                    </button>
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
