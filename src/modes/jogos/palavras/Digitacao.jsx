// =========================================================
// ⌨️ DIGITAÇÃO — digite a frase (ou o texto) sem errar
// Grátis (não gasta energia), joga quantas vezes quiser, dá só 🎟️ tickets.
// • Frases de: Flashcards, Notas, Habilidades ou do ORBE-G.
// • Frases curtas ou textos (umas 8 linhas de frases seguidas).
// • Chegou ao fim, mesmo com erros, passa — ou repita a mesma.
// • ⏱ tempo correndo e 📈 histórico: palavras/min, precisão e erros por
//   dia, semana, mês e ano (para ver a evolução).
// =========================================================
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { readProfileValue, writeProfileValue } from '../../../atualizacao2_0/ProfileStorage.js';
import { getActiveProfileId } from '../../../shared/activeProfile.js';
import { readProfile } from '../../../shared/activity.js';
import { reward } from '../../../shared/rewards.js';
import { sfx } from '../../arvore/lib/sound.js';
import { setVideogameKeyHandler } from '../../../shared/videogamePanel.js';
import { ORBE_PHRASES, plain } from './wordlists.js';
import { PeriodHistory } from './PeriodHistory.jsx';
import { tx } from '../../../i18n/index.jsx';

const play = (n) => {
  try {
    sfx.play(n);
  } catch {
    /* sem som */
  }
};
const KEY = 'orbe-jogo-digitacao-v1';
const SOURCES = [
  { id: 'flash', icon: '🎴', name: 'Flashcards' },
  { id: 'notas', icon: '📝', name: 'Notas' },
  { id: 'habilidades', icon: '🎯', name: 'Habilidades' },
  { id: 'orbe', icon: '✨', name: 'Frases do ORBE-G' }
];
const LENGTHS = [
  { id: 'curtas', icon: '✏️', name: 'Frases curtas' },
  { id: 'textos', icon: '📄', name: 'Textos' }
];

const stripHtml = (html) =>
  String(html || '')
    .replace(/<(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"');
const tidy = (s) =>
  String(s || '')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...');
// texto → frases boas para digitar
const sentences = (text) =>
  tidy(text)
    .split(/\n+|(?<=[.!?])\s+/)
    .map((s) => s.replace(/\s+/g, ' ').replace(/^[•\-*\d.)\s]+/, '').trim())
    .filter((s) => s.length >= 12 && s.length <= 180 && /[A-Za-zÀ-ú]/.test(s));
// "Textos": frases seguidas até dar umas 8 linhas na tela de quem joga
// (letra de largura fixa, 17 px ≈ 10,2 px por letra; a caixa tem no máximo ~964 px)
const textSize = () => {
  const w = typeof window === 'undefined' ? 964 : Math.min(964, Math.max(260, window.innerWidth - 110));
  const perLine = Math.floor(w / 10.2);
  const target = Math.max(220, Math.min(820, perLine * 8));
  return { min: Math.round(target * 0.9), max: Math.round(target * 1.08) };
};
const blocksOf = (ss) => {
  const { min: TEXT_MIN, max: TEXT_MAX } = textSize();
  const out = [];
  let cur = '';
  ss.forEach((s) => {
    if (cur && cur.length + s.length + 1 > TEXT_MAX) {
      if (cur.length >= TEXT_MIN - 120) out.push(cur);
      cur = '';
    }
    cur = cur ? `${cur} ${s}` : s;
    if (cur.length >= TEXT_MIN) {
      out.push(cur);
      cur = '';
    }
  });
  if (cur.length >= TEXT_MIN - 120) out.push(cur);
  return out;
};

function phrasesFrom(source, length) {
  const pid = getActiveProfileId();
  const texts = [];
  try {
    if (source === 'flash') {
      const fc = readProfileValue('rpg_flashcards_v1', pid, {}) || {};
      [...(fc.cards || []), ...(fc.decks || []).flatMap((d) => d.cards || [])].forEach((c) => c && texts.push(`${tidy(c.front)}${/[.!?]$/.test(c.front || '') ? '' : '.'} ${tidy(c.back)}`));
    } else if (source === 'notas') {
      const nr = readProfileValue('neuronios-v1', pid, {}) || {};
      const lockedFolders = new Set((nr.folders || []).filter((f) => f.lock).map((f) => f.id));
      (nr.notes || [])
        .filter((n) => !n.lock && !n.enc && !n.hidden && !(n.folderId && lockedFolders.has(n.folderId)))
        .forEach((n) => {
          texts.push(stripHtml(n.content));
          Object.values(n.pages || {}).forEach((pg) => texts.push(stripHtml(pg && pg.content)));
        });
    } else if (source === 'habilidades') {
      (readProfile().skills || []).forEach((s) => {
        const parts = [...Object.values(s.levelDescriptions || {}), ...Object.values(s.levelInfos || {}), ...(s.miniMissions || []).map((m) => (typeof m === 'string' ? m : m && m.text))];
        texts.push(parts.filter(Boolean).map((p) => (/[.!?]$/.test(String(p).trim()) ? p : `${p}.`)).join(' '));
      });
    } else {
      // frases do ORBE-G: em "textos", junta várias (embaralhadas, 3 vezes para variar)
      if (length === 'textos') {
        const out = [];
        for (let k = 0; k < 3; k += 1) out.push(...blocksOf([...ORBE_PHRASES].sort(() => Math.random() - 0.5)));
        return out;
      }
      return ORBE_PHRASES;
    }
  } catch {
    /* sem dados */
  }
  // textos: as frases na ordem em que aparecem (notas curtas se juntam com as seguintes)
  const out = length === 'textos' ? blocksOf(texts.flatMap(sentences)) : texts.flatMap(sentences);
  return [...new Set(out)];
}

const readSave = () => ({ source: 'orbe', length: 'curtas', easy: false, best: 0, rounds: 0, log: [], ...(readProfileValue(KEY, getActiveProfileId(), {}) || {}) });
const writeSave = (v) => {
  writeProfileValue(KEY, getActiveProfileId(), v);
  window.dispatchEvent(new Event('orbe-activity-changed')); // 🏆 confere as conquistas
};
const fmtTime = (ms) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export default function Digitacao({ onExit }) {
  const [save, setSave] = useState(readSave);
  const update = (patch) =>
    setSave((s) => {
      const n = typeof patch === 'function' ? patch(s) : { ...s, ...patch };
      writeSave(n);
      return n;
    });
  const pool = useMemo(() => {
    const list = phrasesFrom(save.source, save.length);
    if (list.length) return list;
    return save.length === 'textos' ? phrasesFrom('orbe', 'textos') : ORBE_PHRASES;
  }, [save.source, save.length]);
  const usingFallback = useMemo(() => save.source !== 'orbe' && !phrasesFrom(save.source, save.length).length, [save.source, save.length]);
  const pick = () => pool[Math.floor(Math.random() * pool.length)];
  const [phrase, setPhrase] = useState(() => pick());
  const [typed, setTyped] = useState('');
  const [errors, setErrors] = useState(0);
  const [keys, setKeys] = useState(0);
  const [start, setStart] = useState(0);
  const [result, setResult] = useState(null);
  const [session, setSession] = useState({ rounds: 0, tickets: 0 });
  const [showHist, setShowHist] = useState(false);
  const inputRef = useRef(null);
  const resultRef = useRef(null);
  resultRef.current = result;

  const norm = (s) => (save.easy ? plain(s).toLowerCase() : s);
  const target = norm(phrase);

  function restart(p) {
    setPhrase(p);
    setTyped('');
    setErrors(0);
    setKeys(0);
    setStart(0);
    setResult(null);
    setTimeout(() => inputRef.current && inputRef.current.focus(), 30);
  }
  function next() {
    let p = pick();
    if (pool.length > 1) for (let i = 0; i < 5 && p === phrase; i += 1) p = pick();
    restart(p);
  }
  const repeat = () => {
    play('tick');
    restart(phrase);
  };

  // trocou a fonte ou o tamanho: frase nova
  useEffect(() => {
    next();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pool]);

  // teclado pelo "porteiro" do Videogame: Enter = próxima, Esc = volta
  useEffect(() => {
    setVideogameKeyHandler((e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (showHist) setShowHist(false);
        else onExit();
        return true;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (resultRef.current) next();
      }
      return true;
    });
    return () => setVideogameKeyHandler(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onExit, showHist]);

  // relógio
  const [, tick] = useState(0);
  useEffect(() => {
    if (!start || result) return undefined;
    const t = setInterval(() => tick((x) => x + 1), 250);
    return () => clearInterval(t);
  }, [start, result]);

  const onChange = (e) => {
    if (result) return;
    const v = e.target.value.replace(/\n/g, ' ');
    if (!start) setStart(Date.now());
    if (v.length > typed.length) {
      const added = v.slice(typed.length);
      let errs = 0;
      for (let i = 0; i < added.length; i += 1) {
        const at = typed.length + i;
        if (norm(added[i]) !== target[at]) errs += 1;
      }
      setKeys((k) => k + added.length);
      if (errs) {
        setErrors((x) => x + errs);
        play('tick');
      }
    }
    const val = v.slice(0, phrase.length);
    setTyped(val);
    // chegou ao fim (mesmo com erros): termina a fase
    if (val.length >= phrase.length) finish(val);
  };

  function finish(val) {
    const ms = Math.max(1000, Date.now() - (start || Date.now()));
    let wrongLeft = 0;
    for (let i = 0; i < phrase.length; i += 1) if (norm(val[i] || '') !== target[i]) wrongLeft += 1;
    const wpm = Math.round(val.length / 5 / (ms / 60000));
    const totalKeys = Math.max(keys + 1, val.length);
    const acc = Math.max(0, Math.min(100, Math.round(((totalKeys - errors) / totalKeys) * 100)));
    let tickets = 0;
    if (acc >= 90 && wrongLeft === 0) tickets = Math.max(1, Math.round(phrase.length / 45)) + (errors === 0 ? 1 : 0);
    if (tickets) reward({ tickets, reason: tx('⌨️ Digitação') });
    play(tickets ? 'coin' : wrongLeft ? 'fail' : 'tick');
    const record = acc >= 90 && wrongLeft === 0 && wpm > (save.best || 0);
    update((s) => ({
      ...s,
      best: record ? wpm : s.best || 0,
      rounds: (s.rounds || 0) + 1,
      log: [{ at: Date.now(), wpm, acc, errors, chars: phrase.length, ms, mode: s.length, source: s.source, perfect: errors === 0 }, ...(s.log || [])].slice(0, 3000)
    }));
    setSession((s) => ({ rounds: s.rounds + 1, tickets: s.tickets + tickets }));
    setResult({ wpm, acc, tickets, record, ms, wrongLeft });
  }

  const shown = [...phrase].map((ch, i) => {
    const t = typed[i];
    let cls = '';
    if (t !== undefined) cls = norm(t) === target[i] ? 'ok' : 'err';
    else if (i === typed.length) cls = 'cur';
    return (
      <span key={i} className={`dg-ch ${cls} ${ch === ' ' ? 'sp' : ''}`}>
        {ch}
      </span>
    );
  });
  const progress = Math.min(100, Math.round((typed.length / phrase.length) * 100));
  const elapsed = result ? result.ms : start ? Date.now() - start : 0;

  return (
    <div className="pw-game dg">
      <div className="pw-hud">
        <button type="button" className="vg-btn ghost" onClick={onExit}>
          {tx('← Jogos')}
        </button>
        <b className="pw-hud-title">{tx('⌨️ Digitação')}</b>
        <span className="pw-hud-stats">
          <span title={tx('Tempo desta frase')}>⏱ {fmtTime(elapsed)}</span>
          <span title={tx('Frases nesta sessão')}>📝 {session.rounds}</span>
          <span title={tx('Tickets nesta sessão')}>🎟️ +{session.tickets}</span>
          <span title={tx('Recorde de palavras por minuto')}>🏆 {save.best || 0} {tx('ppm')}</span>
        </span>
        <div className="pw-hud-btns">
          <button type="button" className="pw-chip" onClick={() => (play('tick'), setShowHist(true))}>
            {tx('📈 Histórico')}
          </button>
        </div>
      </div>

      <div className="dg-options">
        <span className="dg-lbl">{tx('Frases de:')}</span>
        {SOURCES.map((s) => (
          <button key={s.id} type="button" className={`dg-src ${save.source === s.id ? 'on' : ''}`} onClick={() => (play('tick'), update({ source: s.id }))}>
            {s.icon} {tx(s.name)}
          </button>
        ))}
      </div>
      <div className="dg-options">
        <span className="dg-lbl">{tx('Tamanho:')}</span>
        {LENGTHS.map((s) => (
          <button key={s.id} type="button" className={`dg-src ${save.length === s.id ? 'on' : ''}`} onClick={() => (play('tick'), update({ length: s.id }))}>
            {s.icon} {tx(s.name)}
          </button>
        ))}
        <label className="dg-easy" title={tx('Não diferencia acento nem maiúscula')}>
          <input type="checkbox" checked={save.easy} onChange={(e) => update({ easy: e.target.checked })} /> {tx('Sem acento/maiúscula')}
        </label>
      </div>
      {usingFallback && <p className="dg-note">{tx('Ainda não há')} {save.length === 'textos' ? tx('textos') : tx('frases')} {tx('em “')}{tx(SOURCES.find((s) => s.id === save.source).name)}{tx('”: usando as do ORBE-G.')}</p>}

      <div className="dg-board" onClick={() => inputRef.current && inputRef.current.focus()}>
        <div className="dg-bar">
          <i style={{ width: `${progress}%` }} />
        </div>
        <p className={`dg-phrase ${save.length === 'textos' ? 'long' : ''}`} aria-label={phrase}>
          {shown}
        </p>
        <textarea
          ref={inputRef}
          className="dg-input"
          value={typed}
          onChange={onChange}
          onPaste={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.preventDefault();
          }}
          autoFocus
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          autoComplete="off"
          aria-label={tx('Digite aqui')}
          rows={2}
        />
        <div className="dg-live">
          <span className={errors ? 'bad' : ''}>❌ {errors} {tx('erro')}{errors === 1 ? '' : 's'}</span>
          {!result && typed.length > 0 && (
            <button type="button" className="pw-chip" onClick={(e) => (e.stopPropagation(), repeat())}>
              {tx('↺ Recomeçar')}
            </button>
          )}
        </div>
      </div>

      {result && (
        <div className="dg-result">
          <div>
            <b>{result.wpm}</b>
            <small>{tx('palavras/min')}</small>
          </div>
          <div>
            <b>{result.acc}%</b>
            <small>{tx('precisão')}</small>
          </div>
          <div>
            <b>{fmtTime(result.ms)}</b>
            <small>{tx('tempo')}</small>
          </div>
          <div>
            <b>🎟️ +{result.tickets}</b>
            <small>{result.tickets ? (result.record ? tx('🏆 novo recorde!') : tx('tickets')) : result.wrongLeft ? tx('{wrongLeft} letra(s) erradas no fim', { wrongLeft: result.wrongLeft }) : tx('acerte 90% para ganhar')}</small>
          </div>
          <div className="dg-result-btns">
            <button type="button" className="vg-btn" onClick={repeat}>
              {tx('↺ Repetir esta')}
            </button>
            <button type="button" className="vg-btn primary" onClick={next}>
              {tx('Próxima (Enter)')}
            </button>
          </div>
        </div>
      )}
      <p className="pw-foot">{tx('Grátis: jogue quanto quiser. Chegou ao fim, passa — mesmo com erros. Tickets: 90% de precisão e sem letras erradas no fim (+1 sem nenhum erro).')}</p>

      {showHist && (
        <PeriodHistory
          title={tx('📈 Sua evolução na Digitação')}
          onClose={() => setShowHist(false)}
          log={save.log || []}
          metrics={[
            { id: 'wpm', label: tx('palavras/min (média)'), get: (rows) => Math.round(rows.reduce((n, r) => n + r.wpm, 0) / rows.length), better: 'up' },
            { id: 'acc', label: tx('precisão média'), get: (rows) => Math.round(rows.reduce((n, r) => n + r.acc, 0) / rows.length), suffix: '%', better: 'up' },
            { id: 'err', label: tx('erros a cada 100 letras'), get: (rows) => Math.round((rows.reduce((n, r) => n + r.errors, 0) / Math.max(1, rows.reduce((n, r) => n + r.chars, 0))) * 1000) / 10, better: 'down' },
            { id: 'n', label: tx('frases'), get: (rows) => rows.length }
          ]}
        />
      )}
    </div>
  );
}
