// =========================================================
// ✋ ADEDONHA — sorteia uma letra e corra contra o tempo para
// preencher as 12 categorias com palavras que comecem com ela.
// • 3 modos de tempo (cada um com o seu ranking).
// • Pontos: 10 por resposta (5 se o dicionário não reconhecer a palavra);
//   apertou STOP com tudo preenchido: bônus pelo tempo que sobrou (até 30).
// • 🏆 Ranking por modo, filtrando por semana, mês, ano ou sempre.
// Grátis (não gasta energia) · 🎟️ 1 ticket a cada 30 pontos.
// =========================================================
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { readProfileValue, writeProfileValue } from '../../../atualizacao2_0/ProfileStorage.js';
import { getActiveProfileId } from '../../../shared/activeProfile.js';
import { reward } from '../../../shared/rewards.js';
import { sfx } from '../../arvore/lib/sound.js';
import { setVideogameKeyHandler } from '../../../shared/videogamePanel.js';
import { plain } from './wordlists.js';
import { PeriodHistory } from './PeriodHistory.jsx';
import { tx, getLocale } from '../../../i18n/index.jsx';

const play = (n) => {
  try {
    sfx.play(n);
  } catch {
    /* sem som */
  }
};
const KEY = 'orbe-jogo-adedonha-v1';
// sem K, W, Y, X, Q, Z e H: quase não têm palavras em várias categorias
export const LETTERS = 'ABCDEFGIJLMNOPRSTUV'.split('');
export const CATEGORIES = [
  { id: 'nome', name: 'Nome', proper: true },
  { id: 'cidade', name: 'Cidade/País', proper: true },
  { id: 'cor', name: 'Cor' },
  { id: 'adjetivo', name: 'Adjetivo' },
  { id: 'verbo', name: 'Verbo' },
  { id: 'animal', name: 'Animal' },
  { id: 'planta', name: 'Planta' },
  { id: 'comida', name: 'Comida' },
  { id: 'tv', name: 'TV', proper: true, hint: 'programa, série, filme ou personagem' },
  { id: 'objeto', name: 'Objeto' },
  { id: 'mse', name: 'MSE', hint: 'Minha sogra é…' },
  { id: 'pdc', name: 'PDC', hint: 'Parte do corpo' }
];
export const MODES = [
  { id: 60, icon: '⚡', name: 'Relâmpago', secs: 60 },
  { id: 120, icon: '⏱', name: 'Normal', secs: 120 },
  { id: 180, icon: '🐢', name: 'Tranquilo', secs: 180 }
];
const RANK_PERIODS = [
  { id: 'semana', name: 'Semana' },
  { id: 'mes', name: 'Mês' },
  { id: 'ano', name: 'Ano' },
  { id: 'sempre', name: 'Sempre' }
];
const readSave = () => ({ mode: 120, log: [], ...(readProfileValue(KEY, getActiveProfileId(), {}) || {}) });

// início do período atual (semana começa na segunda)
const periodStart = (id) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (id === 'semana') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  else if (id === 'mes') d.setDate(1);
  else if (id === 'ano') d.setMonth(0, 1);
  else return 0;
  return d.getTime();
};
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;

// confere as respostas (o dicionário em português ajuda a validar)
async function scoreAnswers(letter, answers) {
  const rows = CATEGORIES.map((c) => {
    const raw = String(answers[c.id] || '').trim();
    const p = plain(raw).replace(/[^A-Z ]/g, '').trim();
    if (!raw) return { ...c, raw, pts: 0, why: tx('em branco') };
    if (!p.startsWith(letter)) return { ...c, raw, pts: 0, why: tx('não começa com {letter}', { letter }) };
    if (p.replace(/ /g, '').length < 2) return { ...c, raw, pts: 0, why: tx('muito curta') };
    return { ...c, raw, pts: 10, why: '', check: !c.proper };
  });
  // palavras comuns: o dicionário reconhece? (nomes, cidades e TV valem direto)
  const toCheck = rows.filter((r) => r.check);
  if (toCheck.length) {
    try {
      const { validWords } = await import('../../../shared/spell/spell.js');
      const words = toCheck.map((r) => r.raw.toLowerCase().split(/\s+/)[0]);
      const valid = await Promise.race([validWords(words), new Promise((res) => setTimeout(() => res(null), 4000))]);
      if (valid) {
        const ok = new Set(valid.map((w) => w.toLowerCase()));
        toCheck.forEach((r, i) => {
          if (!ok.has(words[i])) {
            r.pts = 5;
            r.why = tx('o dicionário não conhece (vale meio)');
          }
        });
      }
    } catch {
      /* sem dicionário: vale tudo */
    }
  }
  return rows;
}

export default function Adedonha({ onExit }) {
  const [save, setSave] = useState(readSave);
  const persist = (n) => {
    writeProfileValue(KEY, getActiveProfileId(), n);
    setSave(n);
    window.dispatchEvent(new Event('orbe-activity-changed')); // 🏆 confere as conquistas
  };
  const [phase, setPhase] = useState('menu'); // menu | spin | play | scoring | result
  const [letter, setLetter] = useState('');
  const [answers, setAnswers] = useState({});
  const [endAt, setEndAt] = useState(0);
  const [result, setResult] = useState(null);
  const [showRank, setShowRank] = useState(false);
  const [showHist, setShowHist] = useState(false);
  const [rankMode, setRankMode] = useState(save.mode);
  const [rankPeriod, setRankPeriod] = useState('semana');
  const firstRef = useRef(null);
  const mode = MODES.find((m) => m.id === save.mode) || MODES[1];

  useEffect(() => {
    setVideogameKeyHandler((e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (showRank) setShowRank(false);
        else if (showHist) setShowHist(false);
        else onExit();
      }
      // Enter numa categoria: vai para a próxima (na última, aperta STOP)
      const el = document.activeElement;
      if (e.key === 'Enter' && el && el.closest && el.closest('.ad-grid')) {
        e.preventDefault();
        const inputs = [...el.closest('.ad-grid').querySelectorAll('input')];
        const nx = inputs[inputs.indexOf(el) + 1];
        if (nx) nx.focus();
        else document.querySelector('.ad-stop') && document.querySelector('.ad-stop').click();
      }
      return true;
    });
    return () => setVideogameKeyHandler(null);
  }, [onExit, showRank, showHist]);

  // sorteio da letra (com uma animação curtinha)
  const start = () => {
    play('door');
    setAnswers({});
    setResult(null);
    setPhase('spin');
    let n = 0;
    const final = LETTERS[Math.floor(Math.random() * LETTERS.length)];
    const t = setInterval(() => {
      n += 1;
      setLetter(LETTERS[Math.floor(Math.random() * LETTERS.length)]);
      if (n > 14) {
        clearInterval(t);
        setLetter(final);
        play('coin');
        setEndAt(Date.now() + mode.secs * 1000);
        setPhase('play');
        setTimeout(() => firstRef.current && firstRef.current.focus(), 60);
      }
    }, 70);
  };

  const [, tick] = useState(0);
  useEffect(() => {
    if (phase !== 'play') return undefined;
    const t = setInterval(() => tick((x) => x + 1), 250);
    return () => clearInterval(t);
  }, [phase]);
  const left = phase === 'play' ? Math.max(0, Math.ceil((endAt - Date.now()) / 1000)) : 0;
  const answersRef = useRef(answers);
  answersRef.current = answers;

  const stop = async (byTime = false) => {
    if (phase !== 'play') return;
    setPhase('scoring');
    play(byTime ? 'fail' : 'tick');
    const secsLeft = byTime ? 0 : Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    const rows = await scoreAnswers(letter, answersRef.current);
    const base = rows.reduce((n, r) => n + r.pts, 0);
    const full = rows.every((r) => r.pts > 0);
    // bônus pelo tempo que sobrou (no máximo 30, para não valer mais que as respostas)
    const bonus = full && secsLeft > 0 ? Math.min(30, Math.round(secsLeft / 3)) : 0;
    const total = base + bonus;
    const tickets = Math.floor(total / 30);
    if (tickets) reward({ tickets, reason: `✋ Adedonha (${total} pts)` });
    const entry = { at: Date.now(), mode: save.mode, letter, score: total, filled: rows.filter((r) => r.pts > 0).length, bonus };
    persist({ ...save, log: [entry, ...(save.log || [])].slice(0, 3000) });
    setResult({ rows, base, bonus, total, tickets, full });
    setPhase('result');
    play(tickets ? 'coin' : 'tick');
  };
  // acabou o tempo
  useEffect(() => {
    if (phase === 'play' && left <= 0) stop(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, phase]);

  const ranking = useMemo(() => {
    const from = periodStart(rankPeriod);
    return (save.log || []).filter((r) => r.mode === rankMode && r.at >= from).sort((a, b) => b.score - a.score);
  }, [save.log, rankMode, rankPeriod]);
  const periodTotal = ranking.reduce((n, r) => n + r.score, 0);

  return (
    <div className="pw-game ad">
      <div className="pw-hud">
        <button type="button" className="vg-btn ghost" onClick={onExit}>
          {tx('← Jogos')}
        </button>
        <b className="pw-hud-title">{tx('✋ Adedonha')}</b>
        <span className="pw-hud-stats">
          {phase === 'play' && <span className={`ad-clock ${left <= 10 ? 'hurry' : ''}`}>⏱ {fmt(left)}</span>}
          <span title={tx('Partidas')}>🎮 {(save.log || []).length}</span>
        </span>
        <div className="pw-hud-btns">
          <button type="button" className="pw-chip" onClick={() => (play('tick'), setRankMode(save.mode), setShowRank(true))}>
            {tx('🏆 Ranking')}
          </button>
          <button type="button" className="pw-chip" onClick={() => (play('tick'), setShowHist(true))}>
            {tx('📈 Pontuação')}
          </button>
        </div>
      </div>

      {phase === 'menu' && (
        <div className="ad-menu">
          <p className="pw-sub">{tx('Sorteie uma letra e preencha as 12 categorias com palavras que comecem com ela antes de o tempo acabar. Aperte STOP quando terminar.')}</p>
          <div className="ad-modes">
            {MODES.map((m) => (
              <button key={m.id} type="button" className={`ad-mode ${save.mode === m.id ? 'on' : ''}`} onClick={() => (play('tick'), persist({ ...save, mode: m.id }))}>
                <span>{m.icon}</span>
                <b>{tx(m.name)}</b>
                <small>{fmt(m.secs)}</small>
              </button>
            ))}
          </div>
          <button type="button" className="vg-btn primary ad-go" onClick={start}>
            {tx('🎲 Sortear a letra')}
          </button>
          <p className="pw-foot">{tx('Letras do sorteio:')} {LETTERS.join(' ')} {tx('(sem K, W, Y, X, Q, Z e H)')}</p>
        </div>
      )}

      {(phase === 'spin' || phase === 'play' || phase === 'scoring') && (
        <div className="ad-play">
          <div className={`ad-letter ${phase === 'spin' ? 'spin' : ''}`}>{letter}</div>
          <div className="ad-grid">
            {CATEGORIES.map((c, i) => {
              const v = answers[c.id] || '';
              const bad = v && !plain(v).startsWith(letter);
              return (
                <label key={c.id} className={`ad-field ${bad ? 'bad' : ''} ${v && !bad ? 'ok' : ''}`}>
                  <span>
                    {tx(c.name)} {c.hint && <small>{tx(c.hint)}</small>}
                  </span>
                  <input
                    ref={i === 0 ? firstRef : undefined}
                    value={v}
                    disabled={phase !== 'play'}
                    placeholder={phase === 'play' ? `${letter}…` : ''}
                    maxLength={40}
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    onChange={(e) => setAnswers((a) => ({ ...a, [c.id]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const inputs = [...e.currentTarget.closest('.ad-grid').querySelectorAll('input')];
                        const nx = inputs[inputs.indexOf(e.currentTarget) + 1];
                        if (nx) nx.focus();
                      }
                    }}
                  />
                </label>
              );
            })}
          </div>
          <button type="button" className="ad-stop" disabled={phase !== 'play'} onClick={() => stop(false)}>
            {phase === 'scoring' ? tx('Conferindo…') : tx('✋ STOP!')}
          </button>
        </div>
      )}

      {phase === 'result' && result && (
        <div className="ad-result">
          <div className="ad-total">
            <span className="ad-letter small">{letter}</span>
            <div>
              <b>{result.total} {tx('pontos')}</b>
              <small>
                {result.base} {tx('das respostas')}{result.bonus ? tx(' + {bonus} de bônus pelo tempo', { bonus: result.bonus }) : ''} · 🎟️ +{result.tickets}
              </small>
            </div>
          </div>
          <ul className="ad-rows">
            {result.rows.map((r) => (
              <li key={r.id} className={r.pts === 10 ? 'ok' : r.pts ? 'half' : 'no'}>
                <span>{r.name}</span>
                <b>{r.raw || '—'}</b>
                <em>{r.pts ? `+${r.pts}` : '0'}</em>
                {r.why && <small>{r.why}</small>}
              </li>
            ))}
          </ul>
          <div className="pv-end-btns">
            <button type="button" className="vg-btn" onClick={() => setPhase('menu')}>
              {tx('Trocar o modo')}
            </button>
            <button type="button" className="vg-btn primary" onClick={start}>
              {tx('🎲 Jogar de novo')}
            </button>
          </div>
        </div>
      )}
      <p className="pw-foot">{tx('Grátis · 10 pontos por resposta (5 se o dicionário não reconhecer) · STOP com tudo preenchido: bônus pelo tempo · 🎟️ 1 a cada 30 pontos.')}</p>

      {showRank && (
        <div className="pw-modal" onPointerDown={(e) => e.target === e.currentTarget && setShowRank(false)}>
          <div className="pw-modal-box">
            <header>
              <b>{tx('🏆 Ranking da Adedonha')}</b>
              <button type="button" className="pw-chip" onClick={() => setShowRank(false)}>
                ✕
              </button>
            </header>
            <div className="pw-seg">
              {MODES.map((m) => (
                <button key={m.id} type="button" className={rankMode === m.id ? 'on' : ''} onClick={() => setRankMode(m.id)}>
                  {m.icon} {tx(m.name)}
                </button>
              ))}
            </div>
            <div className="pw-seg small">
              {RANK_PERIODS.map((p) => (
                <button key={p.id} type="button" className={rankPeriod === p.id ? 'on' : ''} onClick={() => setRankPeriod(p.id)}>
                  {tx(p.name)}
                </button>
              ))}
            </div>
            <div className="pw-hist-stats">
              <span>
                <b>{ranking.length}</b> {tx('partidas')}
              </span>
              <span>
                <b>{periodTotal}</b> {tx('pontos no total')}
              </span>
              <span>
                <b>{ranking.length ? Math.round(periodTotal / ranking.length) : 0}</b> {tx('de média')}
              </span>
            </div>
            {ranking.length === 0 ? (
              <p className="pw-sub">{tx('Nenhuma partida neste modo e período.')}</p>
            ) : (
              <ol className="ad-rank">
                {ranking.slice(0, 20).map((r, i) => (
                  <li key={r.at}>
                    <span className="ad-pos">{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}º`}</span>
                    <b>{r.score} {tx('pts')}</b>
                    <span className="ad-letter tiny">{r.letter}</span>
                    <small>
                      {new Date(r.at).toLocaleDateString(getLocale())} · {r.filled}/12
                    </small>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}

      {showHist && (
        <PeriodHistory
          title={tx('📈 Sua pontuação na Adedonha')}
          onClose={() => setShowHist(false)}
          log={save.log || []}
          metrics={[
            { id: 'total', label: tx('pontos no total'), get: (rows) => rows.reduce((n, r) => n + r.score, 0) },
            { id: 'avg', label: tx('média por partida'), get: (rows) => Math.round(rows.reduce((n, r) => n + r.score, 0) / rows.length), better: 'up' },
            { id: 'best', label: tx('melhor partida'), get: (rows) => Math.max(...rows.map((r) => r.score)), better: 'up' },
            { id: 'n', label: tx('partidas'), get: (rows) => rows.length }
          ]}
        />
      )}
    </div>
  );
}
