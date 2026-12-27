// =========================================================
// 💭 BALÃO DE PENSAMENTO DO HERÓI (humor)
// • Nuvem de vidro com o emoji do humor e bolinhas que "pensam".
// • De tempos em tempos o herói pensa alto: uma frase curta sobre
//   o seu dia (missões que faltam, 💎, saudação…). Passar o mouse
//   também mostra.
// • Clique: menu "Como você está?" com humores prontos (com nome),
//   os últimos usados e a tabela completa de emojis. Escolher solta
//   uma chuvinha do emoji.
// • 💭 Campo rápido no topo: a ideia vai para a pasta 💭 Pensamentos (Notas).
// • 📓 Diário: calendário do humor e o que ele mostra sobre os seus dias.
// =========================================================
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { tx } from '../i18n/index.jsx';
import EmojiTableButton from '../shared/EmojiTableButton.jsx';
import MoodIcon from '../shared/MoodIcon.jsx';
import { useOrbDrag } from '../shared/useOrbDrag.jsx';
import { importPhoto } from '../profiles/ProfilePhoto.jsx';
import { logMood } from './moodLog.js';
import { MoodDiary, ThoughtCapture, ThoughtsView } from './MoodDiary.jsx';
import './ThoughtBubble.css';

const MOODS = [
  ['😄', 'Feliz'],
  ['😎', 'Confiante'],
  ['🔥', 'Focado'],
  ['😤', 'Determinado'],
  ['🤔', 'Pensativo'],
  ['😌', 'Tranquilo'],
  ['🥳', 'Comemorando'],
  ['🤩', 'Animado'],
  ['😴', 'Cansado'],
  ['🥱', 'Com sono'],
  ['😵‍💫', 'Sobrecarregado'],
  ['😢', 'Pra baixo'],
  ['🤒', 'Doente'],
  ['🧘', 'Em paz'],
  ['📚', 'Estudando'],
  ['💪', 'Treinando'],
  ['🎮', 'Jogando'],
  ['☕', 'Precisando de café']
];
const RECENT_KEY = 'orbe-mood-recent-v1';
const readRecent = () => {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 6) : [];
  } catch {
    return [];
  }
};

// frase: texto simples ou { text, icon } (icon = emoji ou imagem só dessa frase)
const pText = (t) => (t && typeof t === 'object' ? t.text || '' : String(t || ''));
const pIcon = (t) => (t && typeof t === 'object' ? t.icon || null : null);

export default function ThoughtBubble({ emoji, onPick, thoughts = [], phrases, setPhrases, playSound }) {
  const btnRef = useRef(null);
  const drag = useOrbDrag('mood');
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const [say, setSay] = useState(null); // frase sendo pensada agora
  const [hover, setHover] = useState(false);
  const [rain, setRain] = useState(null); // { e, key }
  const [recent, setRecent] = useState(readRecent);
  const [view, setView] = useState('moods'); // 'moods' | 'diary' | 'thoughts' | 'phrases'
  const [thoughtsRev, setThoughtsRev] = useState(0);
  const [draft, setDraft] = useState('');
  const cfg = phrases || {};
  const every = Number(cfg.every) >= 0 ? Number(cfg.every) : 16; // segundos (0 = não pensa sozinho)
  const custom = Array.isArray(cfg.custom) ? cfg.custom : [];
  // humores: os seus (editados) ou os de fábrica
  const moods = Array.isArray(cfg.moods) && cfg.moods.length ? cfg.moods : MOODS.map(([e, n]) => [e, tx(n)]);
  const [editMoods, setEditMoods] = useState(false);
  // importar uma imagem como "emoji" do humor (fica pequenina, 96 px)
  const fileRef = useRef(null);
  const importFor = useRef(null); // índice do humor ou 'choose'
  const askImport = (target) => {
    click();
    importFor.current = target;
    if (fileRef.current) fileRef.current.click();
  };
  const onImported = async (file) => {
    if (!file) return;
    try {
      const src = await importPhoto(file, 96);
      const t = importFor.current;
      if (typeof t === 'number') setMoods(moods.map((m, k) => (k === t ? [src, m[1]] : m)));
      else if (t && typeof t === 'object' && typeof t.phrase === 'number') setPhraseIcon(t.phrase, src);
      else choose(src);
    } catch {
      playSound && playSound('error');
    }
  };
  const setMoods = (list) => savePhrases({ moods: list });
  const setPhraseIcon = (i, icon) =>
    savePhrases({ custom: custom.map((x, k) => (k === i ? (icon ? { text: pText(x), icon } : pText(x)) : x)) });
  const setPhraseText = (i, text) => savePhrases({ custom: custom.map((x, k) => (k === i ? (pIcon(x) ? { text, icon: pIcon(x) } : text) : x)) });
  const savePhrases = (patch) => setPhrases && setPhrases((p) => ({ auto: true, every: 16, custom: [], ...(p || {}), ...patch }));
  const idx = useRef(0);
  const click = () => playSound && playSound('click');

  // pensa alto de tempos em tempos (primeira vez depois de 6s)
  const thoughtsKey = thoughts.map((t) => `${pText(t)}${pIcon(t) ? '◆' + pIcon(t).length : ''}`).join('¦');
  useEffect(() => {
    if (!thoughts.length || !every) return undefined;
    let hide;
    const think = () => {
      const t = thoughts[idx.current % thoughts.length];
      idx.current += 1;
      setSay(t);
      clearTimeout(hide);
      hide = setTimeout(() => setSay(null), 5200);
    };
    const first = setTimeout(think, Math.min(6000, every * 1000));
    const loop = setInterval(think, every * 1000);
    return () => {
      clearTimeout(first);
      clearInterval(loop);
      clearTimeout(hide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thoughtsKey, every]);

  const place = () => {
    const r = btnRef.current && btnRef.current.getBoundingClientRect();
    if (!r) return;
    const W = 340;
    const left = Math.max(8, Math.min(window.innerWidth - W - 8, r.right - W + 20));
    const top = Math.min(window.innerHeight - Math.min(560, window.innerHeight - 16) - 8, r.bottom + 10);
    setPos({ left, top: Math.max(8, top) });
  };

  useEffect(() => {
    if (!open) return undefined;
    setView('moods');
    setEditMoods(false);
    place();
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', place);
    };
  }, [open]);

  const choose = (e) => {
    if (!e) return;
    playSound && playSound('train');
    onPick(e);
    // 📓 guarda no diário de humor
    logMood(e, ((moods.find((m) => m[0] === e) || [])[1] || '').slice(0, 30));
    setOpen(false);
    setRain({ e, key: Date.now() });
    setTimeout(() => setRain(null), 1600);
    const next = [e, ...recent.filter((x) => x !== e)].slice(0, 6);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      /* só não lembra */
    }
  };

  const mood = moods.find((m) => m[0] === emoji);
  const sayText = say ? pText(say) : null;
  const shown = hover ? sayText || (mood ? tx(mood[1]) : null) || (thoughts[0] ? pText(thoughts[0]) : null) : sayText;
  // frase com emoji/imagem própria: o balão mostra ela enquanto pensa
  const faceIcon = (say && pIcon(say)) || emoji;
  const host = typeof document !== 'undefined' ? document.getElementById('root') || document.body : null;

  return (
    <>
      <button
        ref={(el) => {
          btnRef.current = el;
          drag.ref.current = el;
        }}
        type="button"
        onPointerDown={drag.props.onPointerDown}
        onClickCapture={drag.props.onClickCapture}
        onDoubleClick={drag.props.onDoubleClick}
        style={drag.props.style}
        className={`tb-wrap ${shown ? 'talking' : ''} ${open ? 'open' : ''} ${drag.dragging ? 'is-dragging' : ''}`}
        onClick={(e) => {
          e.stopPropagation();
          click();
          setOpen((v) => !v);
        }}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        title={tx('Clique para trocar o humor · arraste para mudar de lugar (duplo clique volta)')}
        aria-label={tx('Humor do herói')}
      >
        <span className="tb-dot d1" />
        <span className="tb-dot d2" />
        <span className="tb-dot d3" />
        <span className="tb-cloud">
          <span className="tb-emoji" key={String(faceIcon).slice(-24)}>
            <MoodIcon value={faceIcon} />
          </span>
          <span className="tb-say" aria-live="polite">
            {tx(shown || '')}
          </span>
        </span>
        {rain && (
          <span className="tb-rain" key={rain.key} aria-hidden="true">
            {Array.from({ length: 8 }).map((_, i) => (
              <i key={i} style={{ '--i': i, '--x': `${(i - 3.5) * 14}px` }}>
                <MoodIcon value={rain.e} />
              </i>
            ))}
          </span>
        )}
      </button>

      {open &&
        pos &&
        host &&
        createPortal(
          <div className="tb-backdrop" data-wm-top="" onPointerDown={(e) => e.stopPropagation()} onClick={() => setOpen(false)}>
            <div className="tb-pop" style={{ left: pos.left, top: pos.top }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={tx('Como você está?')}>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(ev) => {
                  const f = ev.target.files && ev.target.files[0];
                  ev.target.value = '';
                  onImported(f);
                }}
              />
              <div className="tb-pop-head">
                <span className="tb-pop-now">
                  <MoodIcon value={emoji} />
                </span>
                <div>
                  <b>{tx('Como você está?')}</b>
                  <small>{mood ? tx('Agora: {m}', { m: tx(mood[1]) }) : tx('Escolha o humor do seu herói')}</small>
                </div>
              </div>
              <ThoughtCapture mood={emoji} playSound={playSound} onSaved={() => setThoughtsRev((r) => r + 1)} />
              <div className="tb-tabs four" role="tablist">
                {[
                  ['moods', tx('Humor')],
                  ['diary', `📓 ${tx('Diário')}`],
                  ['thoughts', `💭 ${tx('Ideias')}`],
                  ['phrases', `✎ ${tx('Frases')}`]
                ].map(([id, label]) => (
                  <button key={id} type="button" role="tab" aria-selected={view === id} className={view === id ? 'on' : ''} onClick={() => (click(), setView(id))}>
                    {tx(label)}
                  </button>
                ))}
              </div>
              {view === 'diary' ? (
                <MoodDiary moods={moods} />
              ) : view === 'thoughts' ? (
                <ThoughtsView rev={thoughtsRev} playSound={playSound} />
              ) : view === 'moods' ? (
                <>
                {recent.length > 0 && (
                  <>
                    <small className="tb-label">{tx('Últimos')}</small>
                    <div className="tb-recent">
                      {recent.map((e) => (
                        <button key={e.slice(-24)} type="button" className={e === emoji ? 'on' : ''} onClick={() => choose(e)}>
                          <MoodIcon value={e} />
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <div className="tb-label-row">
                  <small className="tb-label">{tx('Humores')}</small>
                  <button type="button" className={`tb-edit-btn ${editMoods ? 'on' : ''}`} onClick={() => (click(), setEditMoods((v) => !v))}>
                    {editMoods ? `✓ ${tx('Pronto')}` : `✎ ${tx('Editar')}`}
                  </button>
                </div>
                {editMoods ? (
                  <div className="tb-medit">
                    {moods.map(([e, name], i) => (
                      <div key={i} className="tb-medit-row">
                        <EmojiTableButton
                          className="tb-medit-emoji"
                          label={<MoodIcon value={e} />}
                          playSound={playSound}
                          onPick={(ne) => setMoods(moods.map((m, k) => (k === i ? [ne, m[1]] : m)))}
                        />
                        <button type="button" className="tb-medit-import" title={tx('Importar uma imagem para este humor')} onClick={() => askImport(i)}>
                          ⇪
                        </button>
                        <input value={name} maxLength={22} onChange={(ev) => setMoods(moods.map((m, k) => (k === i ? [m[0], ev.target.value] : m)))} aria-label={tx('Nome do humor')} />
                        <button type="button" title={tx('Apagar')} disabled={moods.length <= 1} onClick={() => (click(), setMoods(moods.filter((_, k) => k !== i)))}>
                          ✕
                        </button>
                      </div>
                    ))}
                    <div className="tb-medit-foot">
                      <button type="button" disabled={moods.length >= 30} onClick={() => (click(), setMoods([...moods, ['🙂', tx('Novo humor')]]))}>
                        ＋ {tx('Novo humor')}
                      </button>
                      <button type="button" onClick={() => (click(), savePhrases({ moods: null }))}>
                        ↺ {tx('Voltar aos de fábrica')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="tb-moods">
                    {moods.map(([e, name], i) => (
                      <button key={`${e.slice(-24)}_${i}`} type="button" className={e === emoji ? 'on' : ''} onClick={() => choose(e)} title={name}>
                        <span>
                          <MoodIcon value={e} />
                        </span>
                        <small>{name}</small>
                      </button>
                    ))}
                  </div>
                )}
                <div className="tb-pop-foot">
                  <EmojiTableButton onPick={choose} playSound={playSound} label={`😀 ${tx('Todos os emojis')}`} />
                  <button type="button" className="emoji-table-btn tb-import-btn" onClick={() => askImport('choose')} title={tx('Usar uma imagem do seu computador ou celular')}>
                    ⇪ {tx('Imagem')}
                  </button>
                </div>
                </>
              ) : (
                <div className="tb-phrases">
                  <label className="tb-switch">
                    <input type="checkbox" checked={cfg.auto !== false} onChange={(e) => (click(), savePhrases({ auto: e.target.checked }))} />
                    <span>
                      <b>{tx('Frases automáticas')}</b>
                      <small>{tx('Saudação, missões que faltam e 💎 guardados')}</small>
                    </span>
                  </label>
                  <div className="tb-every">
                    <small>{tx('Pensa alto')}</small>
                    {[
                      [8, tx('Sempre')],
                      [16, tx('Normal')],
                      [45, tx('Às vezes')],
                      [0, tx('Nunca')]
                    ].map(([v, l]) => (
                      <button key={v} type="button" className={every === v ? 'on' : ''} onClick={() => (click(), savePhrases({ every: v }))}>
                        {tx(l)}
                      </button>
                    ))}
                  </div>
                  <small className="tb-label">{tx('Suas frases')}</small>
                  <div className="tb-plist">
                    {custom.map((t, i) => (
                      <div key={i} className="tb-prow">
                        <EmojiTableButton
                          className={`tb-picon ${pIcon(t) ? 'on' : ''}`}
                          label={pIcon(t) ? <MoodIcon value={pIcon(t)} /> : '☺'}
                          playSound={playSound}
                          onPick={(ne) => setPhraseIcon(i, ne)}
                        />
                        <input value={pText(t)} maxLength={60} onChange={(e) => setPhraseText(i, e.target.value)} aria-label={tx('Frase')} />
                        {pIcon(t) ? (
                          <button type="button" className="tb-picon-x" title={tx('Tirar o emoji desta frase (usa o humor)')} onClick={() => (click(), setPhraseIcon(i, null))}>
                            ○
                          </button>
                        ) : (
                          <button type="button" className="tb-picon-x" title={tx('Usar uma imagem nesta frase')} onClick={() => askImport({ phrase: i })}>
                            ⇪
                          </button>
                        )}
                        <button type="button" title={tx('Apagar')} onClick={() => (click(), savePhrases({ custom: custom.filter((_, k) => k !== i) }))}>
                          ✕
                        </button>
                      </div>
                    ))}
                    {!custom.length && <p className="tb-empty">{tx('Nenhuma frase sua ainda.')}</p>}
                  </div>
                  <form
                    className="tb-prow add"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const t = draft.trim();
                      if (!t) return;
                      click();
                      savePhrases({ custom: [...custom, t.slice(0, 60)] });
                      setDraft('');
                    }}
                  >
                    <input value={draft} maxLength={60} placeholder={tx('Nova frase… (Enter adiciona)')} onChange={(e) => setDraft(e.target.value)} />
                    <button type="submit" disabled={!draft.trim()} title={tx('Adicionar')}>
                      ＋
                    </button>
                  </form>
                  <button
                    type="button"
                    className="tb-test"
                    disabled={!thoughts.length}
                    onClick={() => {
                      click();
                      setOpen(false);
                      const t = thoughts[idx.current % thoughts.length];
                      idx.current += 1;
                      setSay(t);
                      setTimeout(() => setSay(null), 5200);
                    }}
                  >
                    💭 {tx('Testar agora')}
                  </button>
                </div>
              )}
            </div>
          </div>,
          host
        )}
    </>
  );
}
