// =========================================================
// DROPS IDIOMAS: vocabulário em rodadas curtas (inglês e espanhol)
// • Início: idioma, tempo, tema, o que volta hoje e a sua memória.
// • Rodada: desenho, voz, montar, escrever, frases e pares (rodada.js).
// • Palavras: tudo o que você já viu, com a chance de lembrar hoje.
// A memória de cada palavra está em memoria.js; o banco, em banco.js.
// Guarda por perfil: { lang, minutes, sound, voice, en, es, days, history }
// =========================================================
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { readProfileValue, writeProfileValue } from '../../../atualizacao2_0/ProfileStorage.js';
import { getActiveProfileId } from '../../../shared/activeProfile.js';
import { reward } from '../../../shared/rewards.js';
import { setVideogameKeyHandler } from '../../../shared/videogamePanel.js';
import { hasVoice, speak, stopSpeaking } from '../../../shared/tts.js';
import { sfx } from '../../arvore/lib/sound.js';
import { dayNumber } from '../palavras/wordlists.js';
import { globalRedo, globalUndo, useUndoRestore } from '../../../atualizacao2_0/GlobalUndo.js';
import RtIcon from '../../../rotinas/RtIcon.jsx';
import { LANGS, allFolders, bankOf } from './banco.js';
import { BANK_KEY, artOf, normalize } from './pastas.js';
import { Art, Folder, FolderForm } from './Pastas.jsx';
import { isIconUrl } from '../../../shared/Emo.jsx';
import { LEVELS, accuracyOf, forecast, isDue, isHard, levelOf, recall, review, streakDays } from './memoria.js';
import { answer, bare, checkTyped, nextTask, planRound, startRound, withCard } from './rodada.js';
import '../palavras/palavras.css';
import '../palavras/palavras-extra.css';
import './drops.css';
import { tx } from '../../../i18n/index.jsx';

const KEY = 'orbe-jogo-drops-v1';
const PAID_ROUNDS = 3; // rodadas por dia que dão tickets
const MAX_TICKETS = 12;
const play = (n) => {
  try {
    sfx.play(n);
  } catch {
    /* sem som */
  }
};
const readSave = () => ({ lang: 'en', minutes: 5, sound: true, voice: {}, en: {}, es: {}, days: {}, history: [], ...(readProfileValue(KEY, getActiveProfileId(), {}) || {}) });
const clock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
const inDays = (n) => (n <= 0 ? tx('hoje') : n === 1 ? tx('amanhã') : tx('em {n} dias', { n }));

// na rodada, até as instruções são no idioma (o português fica no title)
const UI = {
  en: { newWord: 'New word', newPhrase: 'New phrase', learn: 'Got it', known: 'I know it', pic: 'Which one is it?', word: 'How do you say it?', hear: 'What did you hear?', tf: 'Is it right?', yes: 'Right', no: 'Wrong', build: 'Build the word', type: 'Write the word', order: 'Build the sentence', blind: 'Build what you hear', match: 'Match the pairs', check: 'Check', dunno: "I don't remember", next: 'Continue', ok: 'Great!', near: "Almost! It's", bad: "It's", also: 'also', slow: 'slowly', last: 'last one!' },
  es: { newWord: 'Palabra nueva', newPhrase: 'Frase nueva', learn: 'Entendido', known: 'Ya la sé', pic: '¿Cuál es?', word: '¿Cómo se dice?', hear: '¿Qué escuchaste?', tf: '¿Es correcto?', yes: 'Correcto', no: 'Incorrecto', build: 'Arma la palabra', type: 'Escribe la palabra', order: 'Arma la frase', blind: 'Arma lo que escuchas', match: 'Une las parejas', check: 'Comprobar', dunno: 'No recuerdo', next: 'Continuar', ok: '¡Muy bien!', near: '¡Casi! Es', bad: 'Es', also: 'también', slow: 'despacio', last: '¡última!' }
};
const PT = { newWord: 'Palavra nova', newPhrase: 'Frase nova', learn: 'Entendi', known: 'Já conheço: prove escrevendo e ela só volta daqui a duas semanas', pic: 'Qual é?', word: 'Como se diz?', hear: 'O que você ouviu?', tf: 'Está certo?', build: 'Monte a palavra', type: 'Escreva a palavra', order: 'Monte a frase', blind: 'Monte o que você ouviu', match: 'Ligue os pares', check: 'Conferir', dunno: 'Não lembro', next: 'Continuar (Enter)' };
const Label = ({ lang, k }) => (
  <small className="dr-label" data-k={k} title={tx(PT[k])}>
    {tx(UI[lang][k])}
  </small>
);

/** A tradução só aparece com o mouse parado em cima (ou com um toque) */
function Peek({ pt, onPeek, className = '', children }) {
  const [on, setOn] = useState(false);
  const t = useRef(0);
  useEffect(() => () => clearTimeout(t.current), []);
  const show = () => {
    setOn(true);
    if (onPeek) onPeek();
  };
  return (
    <span
      className={`dr-peek ${className}`}
      onPointerEnter={(e) => {
        // a pequena espera evita mostrar só porque o mouse passou por ali
        if (e.pointerType === 'mouse') t.current = setTimeout(show, 250);
      }}
      onPointerLeave={(e) => {
        clearTimeout(t.current);
        if (e.pointerType === 'mouse') setOn(false);
      }}
      onClick={() => (on ? setOn(false) : show())}
    >
      {children}
      {on && (
        <span className="dr-bubble" role="tooltip">
          {pt}
        </span>
      )}
    </span>
  );
}

export default function Drops({ onExit }) {
  const [save, setSave] = useState(readSave);
  const saveRef = useRef(save);
  const [view, setView] = useState('home'); // home · folder · round · end · words
  const [openId, setOpenId] = useState(null); // pasta aberta
  const [editing, setEditing] = useState(false); // engrenagem: clicar numa pasta abre em vez de escolher
  const [custom, setCustom] = useState(() => normalize(readProfileValue(BANK_KEY, getActiveProfileId(), null)));
  const ui = useRef({}); // janelinha aberta por cima: { esc, enter }
  const [round, setRound] = useState(null); // { hardOnly, theme }
  const [result, setResult] = useState(null);
  const today = dayNumber();
  const lang = LANGS[save.lang] ? save.lang : 'en';
  const voiceLang = (save.voice || {})[lang] || LANGS[lang].voices[0][0];

  const persist = useCallback((fn) => {
    const next = { ...saveRef.current, ...fn(saveRef.current) };
    saveRef.current = next;
    writeProfileValue(KEY, getActiveProfileId(), next);
    setSave(next);
  }, []);
  const saveCustom = (next) => {
    writeProfileValue(BANK_KEY, getActiveProfileId(), next);
    setCustom(next);
  };
  useUndoRestore(
    (k) => k.startsWith(BANK_KEY),
    () => setCustom(normalize(readProfileValue(BANK_KEY, getActiveProfileId(), null)))
  );
  // sem voz do idioma, o aparelho leria com sotaque de outro: melhor ficar calado
  const say = useCallback((text, slow = false) => hasVoice(voiceLang) && speak(text, { lang: voiceLang, rate: slow ? 0.6 : 0.95 }), [voiceLang]);
  useEffect(() => () => stopSpeaking(), []);

  const start = (opts = {}) => {
    play('door');
    setRound({ theme: null, hardOnly: false, ...opts });
    setView('round');
  };
  const finish = (r) => {
    stopSpeaking();
    if (!r.ok && !r.no) {
      setView('home');
      return;
    }
    const k = `${lang}:${today}`;
    const doneToday = Object.entries(saveRef.current.days).filter(([d]) => d.endsWith(`:${today}`)).reduce((n, [, d]) => n + (d.r || 0), 0);
    const tickets = doneToday < PAID_ROUNDS ? Math.min(MAX_TICKETS, Math.floor(r.ok / 4)) : 0;
    persist((s) => ({
      days: { ...s.days, [k]: { ...(s.days[k] || {}), r: ((s.days[k] || {}).r || 0) + 1 } },
      history: [{ at: Date.now(), lang, ok: r.ok, no: r.no, fresh: r.fresh.length, pts: r.pts, sec: r.sec }, ...s.history].slice(0, 300)
    }));
    if (tickets) reward({ tickets, reason: `Drops Idiomas (${tx(LANGS[lang].name)})`, key: `drops-${today}-${doneToday}` });
    play(r.ok >= r.no ? 'coin' : 'tick');
    window.dispatchEvent(new Event('orbe-activity-changed'));
    setResult({ ...r, tickets, paidOver: doneToday >= PAID_ROUNDS });
    setView('end');
  };

  // teclado nas telas paradas (a rodada cuida do dela)
  useEffect(() => {
    if (view === 'round') return undefined;
    setVideogameKeyHandler((e) => {
      const typing = e.target && e.target.tagName === 'INPUT';
      // seletor de emoji aberto: o Esc é dele (ele fecha ao clicar fora)
      const picker = document.querySelector('.np-emoji-pop');
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !typing && /^[zy]$/i.test(e.key)) {
        e.preventDefault();
        if (e.key.toLowerCase() === 'y' || e.shiftKey) globalRedo();
        else globalUndo();
        return true;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        if (picker) document.querySelector('.dr').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        else if (ui.current.esc) ui.current.esc();
        else if (view === 'home' && editing) setEditing(false);
        else if (view === 'home') onExit();
        else setView('home');
        return true;
      }
      if (e.key === 'Enter' && typing && !picker && ui.current.enter) {
        e.preventDefault();
        ui.current.enter();
      }
      if (e.key === 'Enter' && !typing && view === 'end') {
        e.preventDefault();
        setView('home');
      }
      return true;
    });
    return () => setVideogameKeyHandler(null);
  }, [view, onExit, editing]);

  const bank = bankOf(lang, custom);
  const folder = view === 'folder' && allFolders(custom).find((f) => f.id === openId);
  const common = { save, lang, today, persist, say, voiceLang, bank };
  return (
    <div className="pw-game dr">
      {view === 'home' && <Home {...common} start={start} onExit={onExit} openWords={() => setView('words')} custom={custom} saveCustom={saveCustom} ui={ui} editing={editing} setEditing={setEditing} openFolder={(id) => (play('tick'), setOpenId(id), setView('folder'))} />}
      {folder && <Folder key={folder.id} {...common} folder={folder} folders={allFolders(custom)} custom={custom} saveCustom={saveCustom} ui={ui} start={start} onBack={() => setView('home')} />}
      {view === 'round' && <Round {...common} opts={round} onFinish={finish} />}
      {view === 'end' && <End {...common} r={result} again={() => start(round)} onHome={() => setView('home')} />}
      {view === 'words' && <Words {...common} onBack={() => setView('home')} />}
    </div>
  );
}

// ---------- início ----------
function Home({ save, lang, today, persist, voiceLang, bank, start, onExit, openWords, custom, saveCustom, ui, openFolder, editing, setEditing }) {
  const [making, setMaking] = useState(false);
  // o que saiu do jogo não conta (o progresso fica guardado)
  const cards = Object.fromEntries(Object.entries(save[lang]).filter(([id]) => bank.items.has(id)));
  const accuracy = accuracyOf(save.days, lang, today);
  // pastas escolhidas para jogar (nenhuma = todas)
  const picks = (save.picks || []).filter((id) => bank.themes.some((t) => t.id === id && t.words.length + t.phrases.length > 0));
  const theme = picks.length ? picks : null;
  const toggle = (id) => {
    play('tick');
    persist(() => ({ picks: picks.includes(id) ? picks.filter((x) => x !== id) : [...picks, id] }));
  };
  const plan = planRound({ bank, cards, theme, minutes: save.minutes, today, accuracy });
  const hard = Object.keys(cards).filter((id) => bank.items.has(id) && isHard(cards[id])).length;
  const count = { nova: 0, aprendendo: 0, firme: 0, dominada: 0 };
  bank.items.forEach((x) => (count[levelOf(cards[x.id])] += 1));
  const seen = bank.items.size - count.nova;
  const days = forecast(cards, today);
  const top = Math.max(1, ...days);
  const [voiceOk, setVoiceOk] = useState(() => hasVoice(voiceLang));
  useEffect(() => {
    // as vozes do navegador chegam um pouco depois
    setVoiceOk(hasVoice(voiceLang));
    const t = setTimeout(() => setVoiceOk(hasVoice(voiceLang)), 900);
    return () => clearTimeout(t);
  }, [voiceLang]);
  const nothing = !plan.reviews.length && !plan.fresh.length;
  return (
    <>
      <div className="pw-hud">
        <button type="button" className="vg-btn ghost" onClick={onExit}>
          <RtIcon name="left" size={14} /> {tx('Jogos')}
        </button>
        <div className="dr-langs" role="group" aria-label={tx('Idioma')}>
          {Object.values(LANGS).map((l) => (
            <button key={l.id} type="button" className={lang === l.id ? 'on' : ''} aria-pressed={lang === l.id} onClick={() => (play('tick'), persist(() => ({ lang: l.id })))}>
              <i>{l.short}</i> {tx(l.name)}
            </button>
          ))}
        </div>
        <span className="pw-hud-stats">
          <span title={tx('Dias seguidos jogando')}>🔥 {streakDays(save.days, today)}</span>
          <span title={tx('Palavras e frases que você já viu neste idioma')}>{seen}/{bank.items.size}</span>
        </span>
      </div>

      <div className="dr-home">
        <section className="dr-play" style={{ '--dc': 'var(--theme-accent, #38bdf8)' }}>
          <div className="dr-play-txt">
            <b>{!theme ? tx('Todas as pastas') : picks.length <= 2 ? picks.map((id) => bank.themes.find((t) => t.id === id)).map((t) => tx(t.name)).join(' + ') : tx('{length} pastas escolhidas', { length: picks.length })}</b>
            <span>
              {nothing
                ? tx('Você já viu tudo daqui. Jogar agora treina o que está mais fraco.')
                : [plan.reviews.length > 0 && tx('{v1} para revisar hoje', { v1: plan.reviews.length }), plan.fresh.length > 0 && `${plan.fresh.length} ${tx(plan.fresh.length === 1 ? 'nova' : 'novas')}`].filter(Boolean).join(' · ')}
            </span>
            {!plan.fresh.length && plan.due > 0 && <small>{tx('Sem palavras novas até a revisão baixar: assim nada se acumula.')}</small>}
          </div>
          <div className="dr-play-act">
            <div className="pw-seg small" role="group" aria-label={tx('Duração')}>
              {[2, 5, 10, 30, 0].map((m) => (
                <button key={m} type="button" className={save.minutes === m ? 'on' : ''} onClick={() => persist(() => ({ minutes: m }))} title={m ? '' : tx('Sem relógio: você termina quando quiser')}>
                  {m ? tx('{m} min', { m }) : tx('Ilimitado')}
                </button>
              ))}
            </div>
            <button type="button" className="dr-go" onClick={() => start({ theme })}>
              <RtIcon name="play" size={16} /> {tx('Jogar')}
            </button>
          </div>
        </section>

        <div className="dr-info">
          <section>
            <header>
              <b>{tx('Sua memória')}</b>
              <button type="button" className="pw-chip" onClick={openWords} disabled={!seen}>
                <RtIcon name="list" size={13} /> {tx('Palavras')}
              </button>
            </header>
            <div className="dr-mem" aria-hidden="true">
              {LEVELS.map(([k, , c]) => (
                <i key={k} style={{ width: `${(count[k] / Math.max(1, bank.items.size)) * 100}%`, background: c }} />
              ))}
            </div>
            <div className="dr-mem-leg">
              {LEVELS.map(([k, n, c]) => (
                <span key={k}>
                  <i style={{ background: c }} /> {tx(n)} <b>{count[k]}</b>
                </span>
              ))}
            </div>
            <button type="button" className="pw-chip" disabled={!hard} onClick={() => start({ hardOnly: true })} title={tx('As que você já esqueceu mais de uma vez')}>
              <RtIcon name="alert" size={13} /> {tx('Treinar difíceis (')}{hard})
            </button>
          </section>
          <section>
            <header>
              <b>{tx('Voltam nos próximos dias')}</b>
            </header>
            <div className="dr-days">
              {days.map((n, i) => (
                <span key={i} title={tx('{n} palavra(s) {i}', { n, i: tx(inDays(i)) })}>
                  <small>{n || ''}</small>
                  <i style={{ height: `${Math.max(3, (n / top) * 44)}px` }} className={n ? '' : 'zero'} />
                  <em>{i === 0 ? tx('hoje') : tx(['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][(new Date().getDay() + i) % 7])}</em>
                </span>
              ))}
            </div>
          </section>
        </div>

        <div className="dr-voice">
          <button type="button" className={`pw-chip ${save.sound ? 'dr-on' : ''}`} aria-pressed={save.sound} onClick={() => persist((s) => ({ sound: !s.sound }))}>
            <RtIcon name="headphones" size={13} /> {tx('Voz')} {save.sound ? tx('ligada') : tx('desligada')}
          </button>
          <div className="pw-seg small" role="group" aria-label={tx('Sotaque')}>
            {LANGS[lang].voices.map(([code, name]) => (
              <button
                key={code}
                type="button"
                className={voiceLang === code ? 'on' : ''}
                onClick={() => {
                  persist((s) => ({ voice: { ...s.voice, [lang]: code } }));
                  speak(lang === 'en' ? 'Hello! Nice to meet you.' : '¡Hola! Mucho gusto.', { lang: code });
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <button type="button" className={`dr-gear ${editing ? 'on' : ''}`} aria-pressed={editing} onClick={() => (play('tick'), setEditing(!editing))} title={editing ? tx('Voltar a escolher pastas') : tx('Configurar as pastas')} aria-label={tx('Configurar as pastas')}>
            <RtIcon name="gear" size={17} />
          </button>
          {!voiceOk && <small>{tx('Este computador não tem voz em')} {tx(LANGS[lang].name).toLowerCase()}{tx(', então o jogo fica sem áudio. Para ter: Configurações do Windows › Hora e idioma › Fala › Adicionar vozes.')}</small>}
        </div>

        <small className="dr-note">{editing ? tx('Clique numa pasta para abrir as configurações dela: nome, palavras, desenhos e o que entra no jogo.') : tx('Clique nas pastas que quer jogar, uma ou várias. Durante o jogo, a tradução aparece com o mouse em cima da palavra ou do desenho (no celular, toque).')}</small>

        <div className={`dr-themes ${editing ? 'editing' : ''}`}>
          {!editing && (
            <button type="button" className={`dr-theme is-all ${!theme ? 'on' : ''}`} aria-pressed={!theme} onClick={() => (play('tick'), persist(() => ({ picks: [] })))}>
              <span className="dr-theme-ico">
                <RtIcon name="folder" size={26} />
              </span>
              <b>{tx('Todas')}</b>
              <small>{tx('jogar com todas as pastas')}</small>
            </button>
          )}
          {allFolders(custom).map((f) => {
            const t = bank.themes.find((x) => x.id === f.id);
            const all = t ? [...t.words, ...t.phrases] : [];
            const got = all.filter((x) => cards[x.id]);
            const due = got.filter((x) => isDue(cards[x.id], today)).length;
            return (
              <button key={f.id} type="button" className={`dr-theme ${f.off ? 'off' : ''} ${!editing && picks.includes(f.id) ? 'on' : ''}`} style={{ '--dc': f.color }} aria-pressed={editing ? undefined : picks.includes(f.id)} disabled={!editing && !all.length} onClick={() => (editing ? openFolder(f.id) : toggle(f.id))} title={editing ? tx('Abrir as configurações') : all.length ? '' : tx('Sem palavras no jogo. Abra pela engrenagem.')}>
                {editing ? (
                  <span className="dr-theme-gear">
                    <RtIcon name="gear" size={13} />
                  </span>
                ) : (
                  picks.includes(f.id) && (
                    <span className="dr-theme-gear on">
                      <RtIcon name="check" size={12} />
                    </span>
                  )
                )}
                {!editing && due > 0 && <em title={tx('Para revisar hoje')}>{due}</em>}
                <span className="dr-theme-ico">
                  <Art v={f.icon} />
                </span>
                <b>{tx(f.name)}</b>
                <small>{f.off ? tx('fora do jogo') : `${got.length}/${all.length}`}</small>
                <i className="dr-theme-bar">
                  <i style={{ width: `${(got.length / Math.max(1, all.length)) * 100}%` }} />
                </i>
              </button>
            );
          })}
          {editing && (
            <button type="button" className="dr-theme is-new" onClick={() => setMaking(true)}>
              <span className="dr-theme-ico">
                <RtIcon name="plus" size={26} />
              </span>
              <b>{tx('Nova pasta')}</b>
              <small>{tx('com as suas palavras')}</small>
            </button>
          )}
        </div>
      </div>
      {making && (
        <FolderForm
          ui={ui}
          value={{ name: '', icon: '📁', color: '#22b8cf' }}
          custom={custom}
          onClose={() => setMaking(false)}
          onSave={(next, id) => {
            saveCustom(next);
            setMaking(false);
            openFolder(id);
          }}
        />
      )}
    </>
  );
}

// ---------- rodada ----------
function Round({ bank, save, lang, today, persist, say, voiceLang, opts, onFinish }) {
  const total = save.minutes * 60;
  const sound = save.sound && hasVoice(voiceLang);
  const [state, setState] = useState(() => {
    const r = startRound({ bank, cards: save[lang], minutes: save.minutes, today, accuracy: accuracyOf(save.days, lang, today), hear: sound, theme: opts.theme, hardOnly: opts.hardOnly });
    const [round, task] = nextTask(r);
    return { round, task };
  });
  const { task } = state;
  const [left, setLeft] = useState(total);
  const [paused, setPaused] = useState(false);
  const [fb, setFb] = useState(null); // { ok, near, given }
  const [score, setScore] = useState({ pts: 0, combo: 0, best: 0 });
  const tally = useRef({ ok: 0, no: 0, pts: 0, best: 0, fresh: [], missed: [] });
  const began = useRef(Date.now());
  const autoT = useRef(0);
  const keys = useRef({}); // teclas do desafio de agora
  const peeked = useRef(false); // olhou a tradução antes de responder
  const peek = useCallback(() => {
    peeked.current = true;
  }, []);

  // o tempo só corre com a janela à vista
  useEffect(() => {
    if (paused) return undefined;
    const t = setInterval(() => !document.hidden && setLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [paused]);

  const end = () => {
    clearTimeout(autoT.current);
    onFinish({ ...tally.current, sec: total ? total - Math.max(0, left) : -left, theme: opts.theme });
  };
  const goNext = (round) => {
    clearTimeout(autoT.current);
    setFb(null);
    if (total && left <= 0) return end();
    const [r, t] = nextTask(round);
    if (!t) return end();
    began.current = Date.now();
    peeked.current = false;
    setState({ round: r, task: t });
    return undefined;
  };
  // timer do avanço automático usa sempre a versão de agora (o tempo pode ter acabado)
  const goRef = useRef(goNext);
  goRef.current = goNext;

  const record = (ok, extra = {}) =>
    persist((s) => {
      const k = `${lang}:${today}`;
      const d = s.days[k] || {};
      return { days: { ...s.days, [k]: { ...d, ok: (d.ok || 0) + (ok ? 1 : 0), no: (d.no || 0) + (ok ? 0 : 1) } }, ...extra };
    });

  /** wrongId: a palavra pela qual você trocou (volta como opção nas próximas vezes) */
  const done = (ok, { near = false, known = false, given = '', wrongId = null } = {}) => {
    if (fb) return;
    const id = task.item.id;
    const [r1, grade] = answer(state.round, task, ok, { ms: Date.now() - began.current, near, known, peeked: peeked.current });
    if (task.kind === 'intro') {
      play('tick');
      goNext(r1);
      return;
    }
    let r = r1;
    const old = r.cards[id];
    let card = grade ? review(old, grade, today) : old;
    if (!ok && wrongId && card) card = { ...card, mix: { ...(card.mix || {}), [wrongId]: ((card.mix || {})[wrongId] || 0) + 1 } };
    if (card !== old) r = withCard(r, id, card);
    record(ok, card !== old ? { [lang]: { ...saveCards(), [id]: card } } : {});
    const t = tally.current;
    if (!old && grade) t.fresh.push(id);
    if (ok) t.ok += 1;
    else {
      t.no += 1;
      if (!t.missed.includes(id)) t.missed.push(id);
    }
    bump(ok);
    play(ok ? 'pop' : 'error');
    if (sound) say(task.item.text);
    setFb({ ok, near, given, round: r });
    if (ok && !near) autoT.current = setTimeout(() => goRef.current(r), task.item.kind === 'p' ? 1900 : 1050);
  };
  const saveCards = () => (readProfileValue(KEY, getActiveProfileId(), {}) || {})[lang] || {};
  const bump = (ok) =>
    setScore((s) => {
      const combo = ok ? s.combo + 1 : 0;
      const pts = s.pts + (ok ? 10 + Math.min(10, combo - 1) : 0);
      const best = Math.max(s.best, combo);
      tally.current.pts = pts;
      tally.current.best = best;
      return { pts, combo, best };
    });
  useEffect(() => () => clearTimeout(autoT.current), []);

  // diz a palavra ao mostrar (menos quando ouvir entregaria a resposta)
  useEffect(() => {
    if (!sound || !task || paused) return;
    if (['intro', 'pic', 'hear'].includes(task.kind) || task.blind) say(task.item.text);
    if (task.kind === 'tf') say(task.shown.text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task]);

  useEffect(() => {
    setVideogameKeyHandler((e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (paused) setPaused(false);
        else setPaused(true);
        return true;
      }
      if (paused || e.ctrlKey || e.metaKey || e.altKey) return true;
      const typing = e.target && e.target.tagName === 'INPUT';
      if (fb) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (!e.repeat) goNext(fb.round);
        }
        return true;
      }
      const k = keys.current;
      if (e.key === 'Enter' && k.enter) {
        e.preventDefault();
        if (!e.repeat) k.enter();
      } else if (!typing && e.key === ' ') {
        e.preventDefault();
        if (k.speak) k.speak();
      } else if (!typing && /^[1-9]$/.test(e.key) && k.num) {
        e.preventDefault();
        k.num(Number(e.key) - 1);
      } else if (!typing && e.key === 'Backspace' && k.back) {
        e.preventDefault();
        k.back();
      } else if (!typing && e.key.length === 1 && k.letter) {
        e.preventDefault();
        k.letter(e.key);
      }
      return true;
    });
    return () => setVideogameKeyHandler(null);
  });

  if (!task) {
    return (
      <div className="dr-empty">
        <p>{tx('Nada para treinar aqui agora.')}</p>
        <button type="button" className="vg-btn primary" onClick={end}>
          {tx('Voltar')}
        </button>
      </div>
    );
  }
  const color = task.item ? state.round.bank.themes.find((t) => t.id === task.item.theme).color : '#4dabf7';
  const props = { task, fb, done, keys, say, sound, lang, peek };
  keys.current = {};
  return (
    <div className="dr-round" style={{ '--dc': color }}>
      <div className="dr-top">
        <button type="button" className="dr-round-btn" onClick={() => setPaused(true)} aria-label={tx('Pausar')} title={tx('Pausar (Esc)')}>
          <RtIcon name="pause" size={16} />
        </button>
        <div className="dr-time" role="timer" aria-label={total ? tx('Faltam {left}', { left: clock(left) }) : tx('Jogando há {v1}', { v1: clock(-left) })}>
          <i style={{ width: `${total ? Math.max(0, left / total) * 100 : 100}%` }} />
        </div>
        <b className="dr-clock">{!total ? clock(-left) : left > 0 ? clock(left) : tx(UI[lang].last)}</b>
        {!total && (
          <button type="button" className="pw-chip" onClick={end}>
            {tx('Terminar')}
          </button>
        )}
        <span className={`dr-pts ${score.combo >= 3 ? 'hot' : ''}`} key={score.pts}>
          {score.pts}
          {score.combo >= 3 && <small>×{score.combo}</small>}
        </span>
      </div>

      <div className="dr-stage" key={task.key}>
        {task.kind === 'intro' && <Intro {...props} />}
        {['pic', 'word', 'hear'].includes(task.kind) && <Choice {...props} />}
        {task.kind === 'tf' && <TrueFalse {...props} />}
        {task.kind === 'build' && <Build {...props} />}
        {task.kind === 'type' && <Type {...props} />}
        {task.kind === 'order' && <Order {...props} />}
        {task.kind === 'match' && (
          <Match
            {...props}
            onHit={(ok) => {
              bump(ok);
              play(ok ? 'pop' : 'error');
            }}
            onEnd={() => (autoT.current = setTimeout(() => goRef.current(state.round), 700))}
          />
        )}
      </div>

      {fb && (
        <div className={`dr-fb ${fb.ok ? 'ok' : 'no'}`} role="status">
          <div>
            <b>
              {fb.near ? tx(UI[lang].near) : fb.ok ? tx(UI[lang].ok) : tx(UI[lang].bad)}{' '}
              <Peek pt={task.item.pt} onPeek={() => clearTimeout(autoT.current)}>
                {task.item.text}
              </Peek>
            </b>
            {task.item.alts.length > 1 && (
              <span>
                {tx(UI[lang].also)}: {task.item.alts.slice(1).join(', ')}
              </span>
            )}
            {!fb.ok && task.item.tip && <small>{task.item.tip}</small>}
          </div>
          <button type="button" className="dr-go" onClick={() => goNext(fb.round)} title={tx(PT.next)}>
            {tx(UI[lang].next)}
          </button>
        </div>
      )}

      {paused && (
        <div className="pw-modal" onPointerDown={(e) => e.target === e.currentTarget && setPaused(false)}>
          <div className="pw-modal-box dr-pause">
            <b>{tx('Rodada pausada')}</b>
            <p>{tx('O que você já respondeu está guardado.')}</p>
            <button type="button" className="vg-btn primary" onClick={() => setPaused(false)}>
              {tx('Continuar')}
            </button>
            <button type="button" className="vg-btn" onClick={end}>
              {tx('Terminar agora')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const Speak = ({ say, text, lang, big = false }) => (
  <span className="dr-speak">
    <button type="button" className={big ? 'big' : ''} onClick={() => say(text)} title={tx('Ouvir (espaço)')} aria-label={tx('Ouvir')}>
      <RtIcon name="headphones" size={big ? 34 : 18} />
    </button>
    <button type="button" className="slow" onClick={() => say(text, true)} title={tx('Ouvir devagar')}>
      {tx(UI[lang].slow)}
    </button>
  </span>
);

// sem desenho, a pergunta precisa do português
const Drawing = ({ item, peek, mid = false }) =>
  item.emoji ? (
    <Peek pt={item.pt} onPeek={peek}>
      <span className={`dr-pic ${mid ? 'mid' : ''}`}>
        <Art v={item.emoji} />
      </span>
    </Peek>
  ) : (
    <strong>{item.pt}</strong>
  );

function Intro({ task, done, keys, say, sound, lang }) {
  const { item } = task;
  keys.current = { enter: () => done(true), speak: () => say(item.text), num: (i) => i < 2 && done(true, { known: i === 1 && item.kind === 'w' }) };
  return (
    <div className="dr-intro">
      <Label lang={lang} k={item.kind === 'p' ? 'newPhrase' : 'newWord'} />
      <span className={`dr-pic ${item.kind === 'p' ? 'small' : ''}`} aria-hidden="true">
        <Art v={item.emoji || item.icon} />
      </span>
      <strong className={item.kind === 'p' ? 'long' : ''}>
        {item.pre && <em>{item.pre}</em>}
        {item.core}
      </strong>
      <span className="dr-pt">{item.pt}</span>
      {item.tip && <small className="dr-tip">{item.tip}</small>}
      {sound && <Speak lang={lang} say={say} text={item.text} />}
      <div className="dr-row">
        <button type="button" className="dr-go" onClick={() => done(true)} title={tx(PT.learn)}>
          {tx(UI[lang].learn)}
        </button>
        {item.kind === 'w' && (
          <button type="button" className="vg-btn" onClick={() => done(true, { known: true })} title={tx(PT.known)}>
            {tx(UI[lang].known)}
          </button>
        )}
      </div>
    </div>
  );
}

function Choice({ task, fb, done, keys, say, sound, lang, peek }) {
  const { item, options, kind } = task;
  const [sel, setSel] = useState(null);
  const pick = (o) => {
    if (fb || !o) return;
    setSel(o.id);
    done(o.id === item.id, { wrongId: o.id === item.id ? null : o.id });
  };
  keys.current = { num: (i) => pick(options[i]), speak: () => kind !== 'word' && sound && say(item.text) };
  return (
    <>
      <div className="dr-ask">
        <Label lang={lang} k={kind} />
        {kind === 'pic' && (
          <Peek pt={item.pt} onPeek={peek}>
            <strong>{item.text}</strong>
          </Peek>
        )}
        {kind === 'word' && (
          <Drawing item={item} peek={peek} />
        )}
        {kind === 'hear' ? <Speak lang={lang} say={say} text={item.text} big /> : kind === 'pic' && sound && <Speak lang={lang} say={say} text={item.text} />}
      </div>
      <div className={`dr-opts ${kind === 'pic' ? 'is-pic' : ''}`}>
        {options.map((o, i) => (
          <button key={o.id} type="button" disabled={Boolean(fb)} className={fb ? (o.id === item.id ? 'ok' : o.id === sel ? 'no' : 'dim') : ''} onClick={() => pick(o)}>
            <kbd>{i + 1}</kbd>
            {kind === 'pic' ? (
              <>
                <span>
                  <Art v={o.emoji} />
                </span>
                {/* depois de responder, cada desenho ganha o nome no idioma */}
                <small className={fb ? '' : 'off'}>{fb ? o.text : '·'}</small>
              </>
            ) : (
              o.text
            )}
          </button>
        ))}
      </div>
    </>
  );
}

function TrueFalse({ task, fb, done, keys, say, sound, lang, peek }) {
  const { item, shown } = task;
  const right = shown.id === item.id;
  const pick = (yes) => !fb && done(yes === right, { wrongId: yes && !right ? shown.id : null });
  keys.current = { num: (i) => i < 2 && pick(i === 0), speak: () => sound && say(shown.text) };
  return (
    <>
      <div className="dr-ask">
        <Label lang={lang} k="tf" />
        <Drawing item={item} peek={peek} mid />
        <Peek pt={shown.pt} onPeek={peek}>
          <strong>{shown.text}</strong>
        </Peek>
      </div>
      <div className="dr-opts two">
        <button type="button" disabled={Boolean(fb)} className={fb ? (right ? 'ok' : 'dim') : ''} onClick={() => pick(true)}>
          <kbd>1</kbd> <RtIcon name="check" size={18} /> {tx(UI[lang].yes)}
        </button>
        <button type="button" disabled={Boolean(fb)} className={fb ? (!right ? 'ok' : 'dim') : ''} onClick={() => pick(false)}>
          <kbd>2</kbd> <RtIcon name="x" size={18} /> {tx(UI[lang].no)}
        </button>
      </div>
    </>
  );
}

// peças que se tocam em ordem (letras de uma palavra ou palavras de uma frase)
function usePieces(tiles, locked) {
  const [used, setUsed] = useState([]);
  return {
    used,
    text: used.map((i) => tiles[i]),
    add: (i) => !locked && i >= 0 && setUsed((u) => (u.includes(i) ? u : [...u, i])),
    back: () => !locked && setUsed((u) => u.slice(0, -1)),
    drop: (i) => !locked && setUsed((u) => u.filter((x) => x !== i))
  };
}

function Build({ task, fb, done, keys, say, sound, lang, peek }) {
  const { item, tiles } = task;
  const p = usePieces(tiles, Boolean(fb));
  const goal = item.core.replace(/\s+/g, '');
  const built = p.text.join('');
  // colocou todas as peças: confere sozinho
  useEffect(() => {
    if (p.used.length === tiles.length && !fb) done(bare(built).replace(/ /g, '') === bare(goal).replace(/ /g, ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.used.length]);
  keys.current = {
    back: p.back,
    letter: (ch) => p.add(tiles.findIndex((t, i) => !p.used.includes(i) && bare(t)[0] === bare(ch))),
    speak: () => {}
  };
  // mostra os espaços do original enquanto monta
  let at = 0;
  const shape = [...item.core].map((c) => (c === ' ' ? ' ' : built[at++] || '·')).join('');
  return (
    <>
      <div className="dr-ask">
        <Label lang={lang} k="build" />
        <Drawing item={item} peek={peek} mid />
      </div>
      <button type="button" className={`dr-built ${fb ? (fb.ok ? 'ok' : 'no') : ''}`} onClick={p.back} title={tx('Toque para tirar a última peça')} aria-label={tx('Montado: {v1}', { v1: built || tx('nada ainda') })}>
        {item.pre && <em>{item.pre}</em>}
        {shape}
      </button>
      <div className="dr-tiles">
        {tiles.map((t, i) => (
          <button key={i} type="button" className={p.used.includes(i) ? 'used' : ''} disabled={Boolean(fb) || p.used.includes(i)} onClick={() => p.add(i)}>
            {t}
          </button>
        ))}
      </div>
      {sound && fb && <Speak lang={lang} say={say} text={item.text} />}
    </>
  );
}

function Type({ task, fb, done, keys, lang, peek }) {
  const { item } = task;
  const [text, setText] = useState('');
  const box = useRef(null);
  useEffect(() => {
    box.current.focus();
  }, []);
  // sem o português, a 1ª letra e o tamanho dizem qual das palavras é
  const clue = [...item.core].map((c, i) => (i === 0 || c === ' ' ? c : '_')).join('\u2009');
  const send = () => {
    if (fb || !text.trim()) return;
    const r = checkTyped(item, text);
    done(r !== 'no', { near: r === 'near', given: text });
  };
  keys.current = { enter: send };
  return (
    <>
      <div className="dr-ask">
        <Label lang={lang} k="type" />
        <Drawing item={item} peek={peek} mid />
      </div>
      <input ref={box} className={`dr-input ${fb ? (fb.ok ? 'ok' : 'no') : ''}`} value={text} readOnly={Boolean(fb)} onChange={(e) => setText(e.target.value)} placeholder={clue} maxLength={60} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} lang={lang} aria-label={tx('Sua resposta')} />
      {!fb && (
        <div className="dr-row">
          <button type="button" className="dr-go" disabled={!text.trim()} onClick={send} title={tx(PT.check)}>
            {tx(UI[lang].check)}
          </button>
          <button type="button" className="vg-btn" onClick={() => done(false)} title={tx(PT.dunno)}>
            {tx(UI[lang].dunno)}
          </button>
        </div>
      )}
    </>
  );
}

function Order({ task, fb, done, keys, say, sound, lang, peek }) {
  const { item, tiles, words, blind } = task;
  const p = usePieces(tiles, Boolean(fb));
  const send = () => !fb && p.used.length && done(bare(p.text.join(' ')) === bare(words.join(' ')));
  keys.current = {
    enter: send,
    back: p.back,
    num: (i) => i < tiles.length && p.add(i),
    speak: () => blind && say(item.text)
  };
  return (
    <>
      <div className="dr-ask">
        <Label lang={lang} k={blind ? 'blind' : 'order'} />
        {blind && <Speak lang={lang} say={say} text={item.text} big />}
        <Peek pt={item.pt} onPeek={peek}>
          <span className="dr-pic small">
            <Art v={item.emoji} />
          </span>
        </Peek>
      </div>
      <div className={`dr-line ${fb ? (fb.ok ? 'ok' : 'no') : ''}`}>
        {p.used.map((i) => (
          <button key={i} type="button" onClick={() => p.drop(i)} title={tx('Tirar')}>
            {tiles[i]}
          </button>
        ))}
      </div>
      <div className="dr-tiles is-words">
        {tiles.map((t, i) => (
          <button key={i} type="button" className={p.used.includes(i) ? 'used' : ''} disabled={Boolean(fb) || p.used.includes(i)} onClick={() => p.add(i)}>
            {t}
          </button>
        ))}
      </div>
      {!fb && (
        <button type="button" className="dr-go" disabled={!p.used.length} onClick={send} title={tx(PT.check)}>
          {tx(UI[lang].check)}
        </button>
      )}
      {fb && sound && <Speak lang={lang} say={say} text={item.text} />}
    </>
  );
}

function Match({ task, say, sound, onHit, onEnd, keys, lang }) {
  const [sel, setSel] = useState({ l: null, r: null });
  const [ok, setOk] = useState([]);
  const [bad, setBad] = useState(null);
  const pick = (side, id) => {
    if (ok.includes(id) || bad) return;
    const next = { ...sel, [side]: sel[side] === id ? null : id };
    if (side === 'r' && next.r && sound) say(task.right.find((x) => x.id === id).text);
    if (!next.l || !next.r) return setSel(next);
    const hit = next.l === next.r;
    onHit(hit);
    if (hit) {
      const all = [...ok, id];
      setOk(all);
      setSel({ l: null, r: null });
      if (all.length === task.items.length) onEnd();
      return undefined;
    }
    setBad(next);
    setSel({ l: null, r: null });
    setTimeout(() => setBad(null), 550);
    return undefined;
  };
  keys.current = { num: (i) => (i < 4 ? pick('l', task.left[i].id) : i < 8 && pick('r', task.right[i - 4].id)) };
  const cls = (side, id) => (ok.includes(id) ? 'ok' : bad && bad[side] === id ? 'no' : sel[side] === id ? 'sel' : '');
  return (
    <>
      <div className="dr-ask">
        <Label lang={lang} k="match" />
      </div>
      <div className="dr-match">
        <div>
          {task.left.map((x, i) => (
            <button key={x.id} type="button" className={cls('l', x.id)} disabled={ok.includes(x.id)} onClick={() => pick('l', x.id)}>
              <kbd>{i + 1}</kbd>
              {x.emoji ? (
                <>
                  <span>
                    <Art v={x.emoji} />
                  </span>
                  <small className="dr-hide">{x.pt}</small>
                </>
              ) : (
                x.pt
              )}
            </button>
          ))}
        </div>
        <div>
          {task.right.map((x, i) => (
            <button key={x.id} type="button" className={cls('r', x.id)} disabled={ok.includes(x.id)} onClick={() => pick('r', x.id)}>
              <kbd>{i + 5}</kbd>
              {x.text}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

// ---------- fim ----------
const toFlash = (lang, items) => window.dispatchEvent(new CustomEvent('orbe-cards-to', { detail: { deck: `Drops ${LANGS[lang].name}`, cards: items.map((x) => ({ front: x.text, back: `${artOf(x.emoji).filter((a) => !isIconUrl(a)).join('')} ${x.pt}`.trim() })) } }));

function SendCards({ lang, items, label }) {
  const [sent, setSent] = useState(false);
  return (
    <button
      type="button"
      className="pw-chip"
      disabled={sent || !items.length}
      onClick={() => {
        play('tick');
        toFlash(lang, items);
        setSent(true);
      }}
      title={tx('Vão para o deck “Drops {name}”. As que já estão lá não repetem.', { name: tx(LANGS[lang].name) })}
    >
      <RtIcon name={sent ? 'check' : 'deck'} size={13} /> {sent ? tx('Enviadas') : label}
    </button>
  );
}

function End({ bank, save, lang, today, say, r, again, onHome }) {
  const cards = save[lang];
  const pct = Math.round((r.ok / Math.max(1, r.ok + r.no)) * 100);
  const list = (ids, name) =>
    ids.length > 0 && (
      <section>
        <b>{tx(name)}</b>
        <div className="dr-end-words">
          {ids.map((id) => {
            const x = bank.items.get(id);
            return (
              <button key={id} type="button" onClick={() => say(x.text)} title={tx('Ouvir')}>
                <span>
                  <Art v={x.emoji || x.icon} />
                </span>
                <span>
                  <b>{x.text}</b>
                  <small>
                    <span className="dr-hide">{x.pt}</span>
                    {cards[id] && tx('volta {v1}', { v1: tx(inDays(cards[id].due - today)) })}
                  </small>
                </span>
              </button>
            );
          })}
        </div>
      </section>
    );
  const fresh = r.fresh.filter((id) => !r.missed.includes(id));
  return (
    <div className="dr-end">
      <h3>{pct >= 90 ? tx('Excelente!') : pct >= 70 ? tx('Muito bem!') : tx('Boa! Errar aqui é o que fixa.')}</h3>
      <div className="pw-hist-stats">
        <span>
          <b>{r.pts}</b> {tx('pontos')}
        </span>
        <span>
          <b>{pct}%</b> {tx('de acerto')}
        </span>
        <span>
          <b>{r.fresh.length}</b> {r.fresh.length === 1 ? tx('nova') : tx('novas')}
        </span>
        <span>
          <b>{r.best}</b> {tx('seguidas')}
        </span>
        <span>
          <b>{r.tickets ? `+${r.tickets}` : 0}</b> {tx('tickets')}
        </span>
      </div>
      {r.paidOver && <small className="dr-note">{tx('As')} {PAID_ROUNDS} {tx('rodadas com tickets de hoje já foram. A memória continua contando.')}</small>}
      {list(r.missed, 'Para reforçar')}
      {list(fresh, 'Novas de hoje')}
      <div className="dr-row">
        <button type="button" className="dr-go" onClick={again}>
          <RtIcon name="play" size={15} /> {tx('Mais uma')}
        </button>
        <button type="button" className="vg-btn" onClick={onHome}>
          {tx('Início')}
        </button>
        {r.missed.length > 0 && <SendCards lang={lang} items={r.missed.map((id) => bank.items.get(id))} label={tx('Mandar as erradas para os Flashcards')} />}
      </div>
    </div>
  );
}

// ---------- palavras ----------
function Words({ bank, save, lang, today, say, onBack }) {
  const cards = save[lang];
  const [tab, setTab] = useState('todas');
  const [q, setQ] = useState('');
  const rows = useMemo(() => {
    const s = bare(q);
    return Object.keys(cards)
      .map((id) => bank.items.get(id))
      .filter((x) => x && (tab === 'todas' || (tab === 'dificeis' ? isHard(cards[x.id]) : levelOf(cards[x.id]) === tab)) && (!s || bare(`${x.alts.join(' ')} ${x.pt}`).includes(s)))
      .sort((a, b) => recall(cards[a.id], today) - recall(cards[b.id], today));
  }, [cards, bank, tab, q, today]);
  return (
    <>
      <div className="pw-hud">
        <button type="button" className="vg-btn ghost" onClick={onBack}>
          <RtIcon name="left" size={14} /> {tx('Voltar')}
        </button>
        <b className="pw-hud-title">{tx('Palavras em')} {tx(LANGS[lang].name).toLowerCase()}</b>
        <input className="dr-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx('Procurar')} aria-label={tx('Procurar palavra')} />
      </div>
      <div className="dr-words">
        <div className="dr-words-top">
          <div className="pw-seg small">
            {[['todas', 'Todas'], ...LEVELS.map(([k, n]) => [k, n]), ['dificeis', 'Difíceis']].map(([k, n]) => (
              <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
                {tx(n)}
              </button>
            ))}
          </div>
          <SendCards key={`${tab}|${q}`} lang={lang} items={rows} label={tx('Mandar {length} para os Flashcards', { length: rows.length })} />
        </div>
        {!rows.length && <p className="pw-sub">{tx('Nada aqui.')}</p>}
        {rows.map((x) => {
          const c = cards[x.id];
          const pct = Math.round(recall(c, today) * 100);
          return (
            <button key={x.id} type="button" className="dr-word" onClick={() => say(x.text)} title={tx('Ouvir')}>
              <span className="dr-word-ico" aria-hidden="true">
                <Art v={x.emoji || x.icon} />
              </span>
              <span className="dr-word-txt">
                <b>{x.text}</b>
                <small className="dr-hide">{x.pt}</small>
              </span>
              <span className="dr-word-mem" title={tx('Chance de você lembrar hoje')}>
                <i>
                  <i style={{ width: `${pct}%`, background: LEVELS.find(([k]) => k === levelOf(c))[2] }} />
                </i>
                <small>
                  {pct}{tx('% · volta')} {tx(inDays(c.due - today))}
                </small>
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
