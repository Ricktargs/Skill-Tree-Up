// =========================================================
// ⌨️ DIGITAÇÃO — digite a frase sem errar
// Grátis (não gasta energia), joga quantas vezes quiser, dá só 🎟️ tickets.
// As frases vêm de onde você escolher: Flashcards, Notas, Habilidades ou
// frases do ORBE-G (bom para treinar o que você estuda).
// =========================================================
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { readProfileValue, writeProfileValue } from '../../../atualizacao2_0/ProfileStorage.js';
import { getActiveProfileId } from '../../../shared/activeProfile.js';
import { readProfile } from '../../../shared/activity.js';
import { reward } from '../../../shared/rewards.js';
import { sfx } from '../../arvore/lib/sound.js';
import { setVideogameKeyHandler } from '../../../shared/videogamePanel.js';
import { ORBE_PHRASES, plain } from './wordlists.js';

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

const stripHtml = (html) =>
  String(html || '')
    .replace(/<(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"');
// texto → frases boas para digitar (nem curtas nem enormes)
const sentences = (text) =>
  String(text || '')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .split(/\n+|(?<=[.!?])\s+/)
    .map((s) => s.replace(/\s+/g, ' ').replace(/^[•\-*\d.)\s]+/, '').trim())
    .filter((s) => s.length >= 12 && s.length <= 180 && /[A-Za-zÀ-ú]/.test(s));

function phrasesFrom(source) {
  const pid = getActiveProfileId();
  const out = [];
  try {
    if (source === 'flash') {
      const fc = readProfileValue('rpg_flashcards_v1', pid, {}) || {};
      // as cartas ficam numa lista só (cada uma com o deckId)
      [...(fc.cards || []), ...(fc.decks || []).flatMap((d) => d.cards || [])].forEach((c) => c && out.push(...sentences(c.front), ...sentences(c.back)));
    } else if (source === 'notas') {
      const nr = readProfileValue('neuronios-v1', pid, {}) || {};
      const lockedFolders = new Set((nr.folders || []).filter((f) => f.lock).map((f) => f.id));
      // notas com senha (ou criptografadas) ficam de fora
      (nr.notes || [])
        .filter((n) => !n.lock && !n.enc && !n.hidden && !(n.folderId && lockedFolders.has(n.folderId)))
        .forEach((n) => {
          out.push(...sentences(stripHtml(n.content)));
          Object.values(n.pages || {}).forEach((pg) => out.push(...sentences(stripHtml(pg && pg.content))));
        });
    } else if (source === 'habilidades') {
      (readProfile().skills || []).forEach((s) => {
        Object.values(s.levelDescriptions || {}).forEach((t) => out.push(...sentences(t)));
        Object.values(s.levelInfos || {}).forEach((t) => out.push(...sentences(t)));
        (s.miniMissions || []).forEach((m) => out.push(...sentences(typeof m === 'string' ? m : m && m.text)));
      });
    }
  } catch {
    /* sem dados: usa as frases do ORBE-G */
  }
  return [...new Set(out)];
}

const readSave = () => ({ source: 'orbe', easy: false, best: 0, rounds: 0, ...(readProfileValue(KEY, getActiveProfileId(), {}) || {}) });
const writeSave = (v) => writeProfileValue(KEY, getActiveProfileId(), v);

export default function Digitacao({ onExit }) {
  const [save, setSave] = useState(readSave);
  const update = (patch) =>
    setSave((s) => {
      const n = { ...s, ...patch };
      writeSave(n);
      return n;
    });
  const pool = useMemo(() => {
    const list = save.source === 'orbe' ? ORBE_PHRASES : phrasesFrom(save.source);
    return list.length ? list : ORBE_PHRASES;
  }, [save.source]);
  const usingFallback = save.source !== 'orbe' && pool === ORBE_PHRASES;
  const pick = () => pool[Math.floor(Math.random() * pool.length)];
  const [phrase, setPhrase] = useState(() => pick());
  const [typed, setTyped] = useState('');
  const [errors, setErrors] = useState(0);
  const [keys, setKeys] = useState(0);
  const [start, setStart] = useState(0);
  const [result, setResult] = useState(null);
  const [session, setSession] = useState({ rounds: 0, tickets: 0 });
  const inputRef = useRef(null);

  // teclado pelo "porteiro" do Videogame: Enter = próxima frase, Esc = volta aos jogos
  // (as letras continuam chegando no campo normalmente)
  const resultRef = useRef(null);
  resultRef.current = result;
  useEffect(() => {
    setVideogameKeyHandler((e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onExit();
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
  }, [onExit]);

  // trocou a fonte: frase nova
  useEffect(() => {
    next();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pool]);

  const norm = (s) => (save.easy ? plain(s).toLowerCase() : s);
  const target = norm(phrase);

  function next() {
    let p = pick();
    if (pool.length > 1) for (let i = 0; i < 5 && p === phrase; i += 1) p = pick();
    setPhrase(p);
    setTyped('');
    setErrors(0);
    setKeys(0);
    setStart(0);
    setResult(null);
    setTimeout(() => inputRef.current && inputRef.current.focus(), 30);
  }

  const onChange = (e) => {
    if (result) return;
    const v = e.target.value;
    if (!start) setStart(Date.now());
    // só conta o que acabou de digitar (apagar não conta como erro)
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
    const val = v.slice(0, phrase.length + 5);
    setTyped(val);
    if (norm(val) === target) finish(val);
  };

  function finish(val) {
    const secs = Math.max(1, (Date.now() - (start || Date.now())) / 1000);
    const wpm = Math.round((val.length / 5) / (secs / 60));
    const totalKeys = Math.max(keys + 1, val.length);
    const acc = Math.max(0, Math.round(((totalKeys - errors) / totalKeys) * 100));
    let tickets = 0;
    if (acc >= 90) tickets = Math.max(1, Math.round(phrase.length / 45)) + (errors === 0 ? 1 : 0);
    if (tickets) reward({ tickets, reason: '⌨️ Digitação' });
    play(tickets ? 'coin' : 'tick');
    const best = Math.max(save.best || 0, acc >= 90 ? wpm : 0);
    update({ best, rounds: (save.rounds || 0) + 1 });
    setSession((s) => ({ rounds: s.rounds + 1, tickets: s.tickets + tickets }));
    setResult({ wpm, acc, tickets, record: acc >= 90 && wpm > (save.best || 0) });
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

  return (
    <div className="pw-game dg">
      <div className="pw-hud">
        <button type="button" className="vg-btn ghost" onClick={onExit}>
          ← Jogos
        </button>
        <b className="pw-hud-title">⌨️ Digitação</b>
        <span className="pw-hud-stats">
          <span title="Frases nesta sessão">📝 {session.rounds}</span>
          <span title="Tickets nesta sessão">🎟️ +{session.tickets}</span>
          <span title="Recorde de palavras por minuto">🏆 {save.best || 0} ppm</span>
        </span>
      </div>

      <div className="dg-options">
        <span className="dg-lbl">Frases de:</span>
        {SOURCES.map((s) => (
          <button key={s.id} type="button" className={`dg-src ${save.source === s.id ? 'on' : ''}`} onClick={() => (play('tick'), update({ source: s.id }))}>
            {s.icon} {s.name}
          </button>
        ))}
        <label className="dg-easy" title="Não diferencia acento nem maiúscula">
          <input type="checkbox" checked={save.easy} onChange={(e) => update({ easy: e.target.checked })} /> Sem acento/maiúscula
        </label>
      </div>
      {usingFallback && <p className="dg-note">Ainda não há frases em “{SOURCES.find((s) => s.id === save.source).name}”: usando as frases do ORBE-G.</p>}

      <div className="dg-board" onClick={() => inputRef.current && inputRef.current.focus()}>
        <div className="dg-bar">
          <i style={{ width: `${progress}%` }} />
        </div>
        <p className="dg-phrase" aria-label={phrase}>
          {shown}
        </p>
        <textarea
          ref={inputRef}
          className="dg-input"
          value={typed}
          onChange={onChange}
          onPaste={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (result) next();
            }
          }}
          autoFocus
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          autoComplete="off"
          aria-label="Digite a frase aqui"
          placeholder={start ? '' : 'Comece a digitar…'}
          rows={2}
        />
        <div className="dg-live">
          <span className={errors ? 'bad' : ''}>❌ {errors} erro{errors === 1 ? '' : 's'}</span>
        </div>
      </div>

      {result && (
        <div className="dg-result">
          <div>
            <b>{result.wpm}</b>
            <small>palavras/min</small>
          </div>
          <div>
            <b>{result.acc}%</b>
            <small>precisão</small>
          </div>
          <div>
            <b>🎟️ +{result.tickets}</b>
            <small>{result.tickets ? (result.record ? '🏆 novo recorde!' : 'tickets') : 'acerte 90% para ganhar'}</small>
          </div>
          <button type="button" className="vg-btn primary" onClick={next}>
            Próxima frase (Enter)
          </button>
        </div>
      )}
      <p className="pw-foot">Grátis: jogue quantas vezes quiser. Com 90% de precisão você ganha tickets (+1 se não errar nada).</p>
    </div>
  );
}
