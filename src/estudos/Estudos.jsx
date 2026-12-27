// =========================================================
// 📚 BIBLIOTECA — Livros · Citações
// =========================================================
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { bookDetails, coverUrl, dominantColor, searchAll, shrinkImage, translateText } from './bookSearch.js';
import AppIcon from '../shared/AppIcon.jsx';
import { useAppData } from '../shared/appBridge.js';
import { getActiveProfileId } from '../shared/activeProfile.js';
import { createHabit, habitList, markHabit, missionKey, triggerHabits } from '../modes/organizador/habits.js';
import { tx, getLanguage, getLocale } from '../i18n/index.jsx';
import './estudos.css';
import {
  KINDS,
  SORTS,
  allGenres,
  sortBooks,
  getEstudosTab,
  isFinished,
  kindOf,
  paceOf,
  progressOf,
  quoteOfDay,
  setEstudosOpen,
  setProgress,
  sourceLabel,
  uid,
  updateEstudos,
  useEstudos,
  useEstudosOpen
} from './estudos.js';
import { bridgeActions } from '../shared/appBridge.js';
import { reward } from '../shared/rewards.js';
import { dayKey } from '../shared/activity.js';
import { sfx } from '../modes/arvore/lib/sound.js';
import Emo, { emoText } from '../shared/Emo.jsx';

const play = (n) => {
  try {
    sfx.play(n);
  } catch {
    /* sem som */
  }
};
const skillsList = () => {
  try {
    return (bridgeActions.getSkills && bridgeActions.getSkills()) || [];
  } catch {
    return [];
  }
};
const skillName = (id) => (skillsList().find((s) => s.id === id) || {}).title || '';
const giveXp = (xp, title, skillId) => {
  const sk = skillsList().find((s) => s.id === skillId);
  try {
    if (bridgeActions.grantXp) bridgeActions.grantXp(xp, title, (sk && sk.category) || 'Estudos');
  } catch {
    /* sem XP */
  }
};
const brDate = (t) => new Date(t).toLocaleDateString(getLocale(), { day: '2-digit', month: '2-digit' });
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

function SkillSelect({ value, onChange }) {
  const skills = useMemo(() => skillsList(), []);
  return (
    <select className="est-input" value={value || ''} onChange={(e) => onChange(e.target.value)}>
      <option value="">{tx('Sem habilidade')}</option>
      {skills.map((s) => (
        <option key={s.id} value={s.id}>
          {s.title}
        </option>
      ))}
    </select>
  );
}

/* ==================== 📖 BIBLIOTECA ==================== */
const STEPS = [1, 2, 3, 4, 5, 10, 20, 50];

/** Capa do livro; sem capa: fundo preto com o nome do livro */
function Cover({ b, big = false }) {
  const [broken, setBroken] = useState(false);
  if (b.cover && !broken) return <img className={`est-cover ${big ? 'big' : ''}`} src={b.cover} alt={tx('Capa de {title}', { title: b.title })} onError={() => setBroken(true)} draggable={false} />;
  return (
    <div className={`est-cover none ${big ? 'big' : ''}`} aria-label={tx('Sem capa: {title}', { title: b.title })}>
      <span>{b.title || tx('Sem título')}</span>
      {b.author && <small>{b.author}</small>}
    </div>
  );
}

const VISIBLE_GENRES = 5;
function GenrePick({ genres, value, onChange }) {
  const [novo, setNovo] = useState('');
  const [all, setAll] = useState(false);
  const has = (g) => value.some((x) => x.toLowerCase() === g.toLowerCase());
  const add = () => {
    const g = novo.trim().replace(/\s+/g, ' ');
    if (!g) return;
    const same = genres.find((x) => x.toLowerCase() === g.toLowerCase()) || g;
    if (!has(same)) onChange([...value, same]);
    setNovo('');
  };
  // os escolhidos primeiro; fechado, mostra só 5 (ou os escolhidos, se forem mais)
  const list = [...new Set([...value, ...genres])];
  const shown = all ? list : list.slice(0, Math.max(VISIBLE_GENRES, value.length));
  const hidden = list.length - shown.length;
  return (
    <div className="est-genres-pick">
      <span className="est-total">{tx('Gêneros')}</span>
      <div className="est-chips">
        {shown.map((g) => (
          <button key={g} type="button" className={`est-chip small ${has(g) ? 'on' : ''}`} onClick={() => onChange(has(g) ? value.filter((x) => x.toLowerCase() !== g.toLowerCase()) : [...value, g])}>
            {tx(g)}
          </button>
        ))}
        {(hidden > 0 || all) && (
          <button type="button" className="est-chip small est-more" onClick={() => setAll((v) => !v)} title={all ? tx('Mostrar menos') : tx('Mostrar todos os gêneros')}>
            {all ? '−' : `+${hidden}`}
          </button>
        )}
        {all && (
          <input
            className="est-input est-genre-new"
            placeholder={tx('+ Criar gênero (Enter)')}
            value={novo}
            onChange={(e) => setNovo(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              e.stopPropagation();
              add();
            }}
            onBlur={add}
          />
        )}
      </div>
    </div>
  );
}

function BookForm({ initial, genres = [], onSave, onCancel }) {
  const [f, setF] = useState(() => ({ kind: 'livro', title: '', author: '', total: '', skillId: '', cover: '', description: '', olKey: '', genres: [], color: '', autoColor: '', publisher: '', year: '', ...(initial || {}) }));
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const [found, setFound] = useState([]);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(''); // "Baixando a capa…"
  const [typed, setTyped] = useState(false); // só busca o que a pessoa digitou (não ao editar)
  const [orig, setOrig] = useState(null); // descrição antes de traduzir
  const [trMsg, setTrMsg] = useState('');
  const fileRef = useRef(null);
  const ok = f.title.trim() && Number(f.total) > 0;

  // 🔎 digitou o título: procura na internet (espera parar de digitar)
  useEffect(() => {
    if (!typed || f.kind === 'artigo' || f.title.trim().length < 3) return undefined;
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        setFound(await searchAll(f.title, ctl.signal));
      } catch {
        if (!ctl.signal.aborted) setFound([]);
      } finally {
        if (!ctl.signal.aborted) setSearching(false);
      }
    }, 550);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [f.title, f.kind, typed]);

  const pick = async (r) => {
    play('tick');
    setTyped(false);
    setFound([]);
    set({ title: r.title, author: r.author || f.author, total: r.pages ? String(r.pages) : f.total, olKey: r.source === 'ol' ? r.key : '', publisher: r.publisher || f.publisher, year: r.year ? String(r.year) : f.year, cover: r.coverId ? coverUrl(r.coverId, 'L') : r.cover || '' });
    setBusy(tx('Buscando capa, editora, gêneros e descrição…'));
    let info = null;
    try {
      info = await bookDetails(r);
    } catch {
      info = null;
    }
    if (info) {
      const cover = info.coverSrc ? await shrinkImage(info.coverSrc).catch(() => info.coverSrc) : '';
      const autoColor = cover ? await dominantColor(cover) : '';
      setF((x) => ({
        ...x,
        author: x.author || info.author,
        publisher: info.publisher || x.publisher,
        year: info.year ? String(info.year) : x.year,
        total: x.total || (info.pages ? String(info.pages) : ''),
        cover: cover || x.cover,
        autoColor: cover ? autoColor : x.autoColor,
        description: info.description || x.description,
        // gêneros que a internet conhece já vêm marcados (junto com os que você marcou)
        genres: [...new Set([...(x.genres || []), ...info.genres])]
      }));
    }
    setBusy('');
  };
  const upload = async (file) => {
    if (!file) return;
    setBusy(tx('Preparando a capa…'));
    try {
      const cover = await shrinkImage(file);
      set({ cover, autoColor: await dominantColor(cover) });
    } catch {
      /* imagem inválida */
    }
    setBusy('');
  };
  // 🌐 traduz a descrição para a língua do programa
  const translate = async () => {
    const lang = getLanguage() || 'pt';
    setTrMsg(tx('Traduzindo…'));
    try {
      const r = await translateText(f.description, lang);
      if (!r.text || r.from === lang.split('-')[0]) {
        setTrMsg(tx('Já está nessa língua'));
        setTimeout(() => setTrMsg(''), 2500);
        return;
      }
      setOrig(f.description);
      set({ description: r.text });
      setTrMsg('');
    } catch {
      setTrMsg(tx('Sem internet para traduzir agora'));
      setTimeout(() => setTrMsg(''), 3000);
    }
  };
  const save = () => ok && onSave({ ...f, title: f.title.trim(), author: (f.author || '').trim(), publisher: (f.publisher || '').trim(), year: f.year ? String(f.year).trim() : '', description: (f.description || '').trim(), total: Math.round(Number(f.total)) });
  const border = f.color || f.autoColor || '';

  return (
    <div className="est-form est-book-form" onKeyDown={(e) => e.key === 'Enter' && e.target.tagName === 'INPUT' && !found.length && save()}>
      <div className="est-chips">
        {KINDS.map((k) => (
          <button key={k.id} type="button" className={`est-chip est-kind ${f.kind === k.id ? 'on' : ''}`} onClick={() => set({ kind: k.id })}>
            <AppIcon name={k.ic} size={18} /> {tx(k.name)}
          </button>
        ))}
      </div>
      <div className="est-form-cols">
        <div className="est-form-cover">
          <div className="est-cover-frame" style={border ? { '--book-color': border } : undefined}>
            <Cover b={f} big />
          </div>
          <button type="button" className="est-btn ghost small est-with-ic" onClick={() => fileRef.current && fileRef.current.click()}>
            <AppIcon name="camera" size={18} /> {tx('Enviar capa')}
          </button>
          {f.cover && (
            <button type="button" className="est-link" onClick={() => set({ cover: '', autoColor: '' })}>
              {tx('Tirar capa')}
            </button>
          )}
          <div className="est-color-row">
            <label className="est-color" title={tx('Cor do contorno do livro')} style={{ '--c': border || '#6b7280' }}>
              <input type="color" value={border || '#6b7280'} onChange={(e) => set({ color: e.target.value })} />
            </label>
            <span>{tx('Contorno')}</span>
          </div>
          {f.color && f.autoColor && f.color !== f.autoColor && (
            <button type="button" className="est-link" onClick={() => set({ color: '' })}>
              {tx('Usar cor da capa')}
            </button>
          )}
          <div className="est-form-links">
            <MarkPill b={f} onChange={set} />
          </div>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files && e.target.files[0])} />
        </div>
        <div className="est-form-fields">
          <div className="est-title-wrap">
            <input
              className="est-input"
              autoFocus
              placeholder={f.kind === 'artigo' ? tx('Título do artigo') : tx('Título (busca a capa e o autor sozinho)')}
              value={f.title}
              onChange={(e) => {
                setTyped(true);
                set({ title: e.target.value });
              }}
            />
            {(searching || found.length > 0) && (
              <div className="est-found">
                {searching && !found.length && <div className="est-found-msg">{tx('Procurando…')}</div>}
                {found.map((r) => (
                  <button key={r.key + r.title} type="button" className="est-found-item" onClick={() => pick(r)}>
                    {r.coverId || r.thumb ? (
                      <img src={r.coverId ? coverUrl(r.coverId, 'S') : r.thumb} alt="" />
                    ) : (
                      <span className="est-found-none">
                        <AppIcon name="book" size={18} />
                      </span>
                    )}
                    <span>
                      <b>{r.title}</b>
                      <small>
                        {[r.author, r.year, r.publisher, r.pages ? tx('{v1} págs.', { v1: r.pages }) : ''].filter(Boolean).join(' · ')}
                      </small>
                    </span>
                  </button>
                ))}
                <button type="button" className="est-found-msg est-link" onClick={() => setFound([])}>
                  {tx('Nenhum destes: continuar digitando')}
                </button>
              </div>
            )}
          </div>
          <input className="est-input" placeholder={f.kind === 'quadrinho' ? tx('Autor / desenhista') : tx('Autor')} value={f.author || ''} onChange={(e) => set({ author: e.target.value })} />
          <div className="est-row2">
            <label className="est-total">
              {tx('Editora')}
              <input className="est-input" placeholder={f.kind === 'artigo' ? tx('Revista / site') : tx('Ex.: Paz e Terra')} value={f.publisher || ''} onChange={(e) => set({ publisher: e.target.value })} />
            </label>
            <label className="est-total est-year">
              {tx('Ano')}
              <input className="est-input" type="number" min="0" max="2100" placeholder="1968" value={f.year || ''} onChange={(e) => set({ year: e.target.value })} />
            </label>
          </div>
          <div className="est-row2">
            <label className="est-total">
              {tx('Total de páginas')}
              <input className="est-input" type="number" min="1" placeholder="300" value={f.total} onChange={(e) => set({ total: e.target.value })} />
            </label>
            <label className="est-total">
              {tx('Habilidade')}
              <SkillSelect value={f.skillId} onChange={(v) => set({ skillId: v })} />
            </label>
          </div>
          <GenrePick genres={genres} value={f.genres || []} onChange={(v) => set({ genres: v })} />
          <div className="est-desc-edit">
            <textarea
              className="est-input est-area est-desc-area"
              rows={7}
              placeholder={tx('Descrição (opcional)')}
              value={f.description || ''}
              onChange={(e) => {
                setOrig(null);
                set({ description: e.target.value });
              }}
            />
            {(f.description || '').trim() && (
              <div className="est-desc-acts">
                {trMsg ? (
                  <span className="est-hint">{trMsg}</span>
                ) : orig !== null ? (
                  <button
                    type="button"
                    className="est-link est-with-ic"
                    onClick={() => {
                      set({ description: orig });
                      setOrig(null);
                    }}
                  >
                    <AppIcon name="globe" size={16} /> {tx('Ver original')}
                  </button>
                ) : (
                  <button type="button" className="est-link est-with-ic" onClick={translate}>
                    <AppIcon name="globe" size={16} /> {tx('Traduzir')}
                  </button>
                )}
              </div>
            )}
          </div>
          {busy && <div className="est-hint">{busy}</div>}
        </div>
      </div>
      <div className="est-form-btns">
        <button type="button" className="est-btn ghost" onClick={onCancel}>
          {tx('Cancelar')}
        </button>
        <button type="button" className="est-btn" disabled={!ok} onClick={save}>
          {tx('Salvar')}
        </button>
      </div>
    </div>
  );
}

function PopItem({ on, icon, label, sub, onClick }) {
  return (
    <button type="button" className={`est-pop-item ${on ? 'on' : ''}`} onClick={onClick}>
      <span className="est-pop-ic">{on ? '✓' : icon}</span>
      <span>
        {label}
        {sub && <small>{sub}</small>}
      </span>
    </button>
  );
}

/** 🔗 "Marcar": um botão só que abre a missão do dia e o hábito que o livro marca ao ler */
function MarkPill({ b, onChange }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const btnRef = useRef(null);
  const popRef = useRef(null);
  const { missions = [] } = useAppData();
  const pid = getActiveProfileId();
  const habits = habitList(pid);
  const habit = b.habitId ? habits.find((h) => h.id === b.habitId) : null;
  const mission = b.missionKey ? missions.find((m) => missionKey(m) === b.missionKey) : null;
  const missionName = mission ? mission.title || mission.text : b.missionLabel || '';
  const habitName = habit ? `${emoText(habit.emoji, '📝')} ${habit.name}` : b.habitId ? tx('Hábito apagado') : '';
  const count = (missionName ? 1 : 0) + (habitName ? 1 : 0);
  useLayoutEffect(() => {
    if (!open) return undefined;
    const place = () => {
      const r = btnRef.current && btnRef.current.getBoundingClientRect();
      if (!r) return;
      const w = Math.min(310, window.innerWidth - 24);
      const left = Math.max(12, Math.min(r.left, window.innerWidth - w - 12));
      const up = window.innerHeight - r.bottom < 360 && r.top > window.innerHeight - r.bottom;
      setPos({ left, width: w, ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }) });
    };
    place();
    const away = (e) => !btnRef.current?.contains(e.target) && !popRef.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && (e.stopPropagation(), setOpen(false));
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', esc, true);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      document.removeEventListener('keydown', esc, true);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);
  const choose = (patch) => {
    onChange(patch);
    play('tick');
  };
  return (
    <span className="est-pill-wrap">
      <button
        ref={btnRef}
        type="button"
        className={`est-pill ${count ? 'has' : ''} ${open ? 'on' : ''}`}
        onClick={() => setOpen((v) => !v)}
        title={count ? [missionName && `🎯 ${missionName}`, habitName && `📝 ${habitName}`].filter(Boolean).join(' · ') : tx('Ao ler (avançar páginas), concluir uma missão do dia e/ou marcar um hábito')}
      >
        <AppIcon name="chain" size={15} />
        <span className="est-pill-txt">{tx('Marcar')}{count ? ` · ${count}` : ''}</span>
      </button>
      {open &&
        createPortal(
          <div ref={popRef} className="est-pop" style={pos ? { position: 'fixed', ...pos } : { visibility: 'hidden' }} role="dialog" aria-label={tx('Marcar ao ler')}>
            <div className="est-pop-title">{tx('Ao ler este livro, marcar:')}</div>
            <div className="est-pop-list">
              <div className="est-pop-sec">{tx('🎯 Missão do dia')}</div>
              <PopItem on={!b.missionKey} icon="—" label={tx('Nenhuma')} onClick={() => choose({ missionKey: null, missionLabel: null })} />
              {missions.map((m) => (
                <PopItem
                  key={m.id}
                  on={b.missionKey === missionKey(m)}
                  icon="🎯"
                  label={m.title || m.text}
                  sub={[skillName(m.skillId), m.completed ? 'feita hoje' : ''].filter(Boolean).join(' · ')}
                  onClick={() => choose({ missionKey: missionKey(m), missionLabel: m.title || m.text })}
                />
              ))}
              <div className="est-pop-sec">{tx('📝 Hábito')}</div>
              <PopItem on={!b.habitId} icon="—" label={tx('Nenhum')} onClick={() => choose({ habitId: null })} />
              <button
                type="button"
                className="est-pop-item est-pop-new"
                onClick={() => choose({ habitId: createHabit(pid, { name: `Ler ${b.title || 'livro'}`.slice(0, 60), emoji: '📖', color: b.color || b.autoColor || '#7c5cff' }) })}
              >
                <span className="est-pop-ic">＋</span>
                <span>
                  {tx('Criar hábito')} <b>{tx('“Ler')} {(b.title || 'livro').slice(0, 30)}”</b>
                </span>
              </button>
              {habits.map((h) => (
                <PopItem key={h.id} on={b.habitId === h.id} icon={<Emo value={h.emoji} fallback="📝" />} label={h.name} sub={h.parentId ? tx('sub-hábito') : ''} onClick={() => choose({ habitId: h.id })} />
              ))}
            </div>
          </div>,
          document.body
        )}
    </span>
  );
}

/** 🔗 no cartão: o botão Marcar e o que já está ligado */
function BookLinks({ b, save }) {
  const { missions = [] } = useAppData();
  const habit = b.habitId ? habitList(getActiveProfileId()).find((h) => h.id === b.habitId) : null;
  const mission = b.missionKey ? missions.find((m) => missionKey(m) === b.missionKey) : null;
  const missionName = mission ? mission.title || mission.text : b.missionLabel || '';
  return (
    <div className="est-links">
      <MarkPill b={b} onChange={save} />
      {missionName && <span className="est-link-chip">🎯 {missionName}</span>}
      {b.habitId && <span className="est-link-chip">{habit ? <><Emo value={habit.emoji} fallback="📝" /> {habit.name}</> : tx('Hábito apagado')}</span>}
    </div>
  );
}

function BookCard({ b, onEdit, onQuote, demo = false }) {
  const k = kindOf(b.kind);
  const pct = Math.round(progressOf(b) * 100);
  const pace = demo ? b.demoPace : paceOf(b);
  const done = isFinished(b);
  const step = b.step || 1;
  const [draft, setDraft] = useState(null); // o que está sendo digitado no número
  const { missions = [] } = useAppData();
  const val = draft ?? String(b.done || 0);
  const save = (patch) => updateEstudos((d) => ({ ...d, books: d.books.map((x) => (x.id === b.id ? { ...x, ...patch } : x)) }));
  const border = b.color || b.autoColor || '';
  // livros antigos com capa e sem cor: descobre a cor predominante uma vez
  useEffect(() => {
    if (demo || !b.cover || b.autoColor !== undefined) return;
    let alive = true;
    dominantColor(b.cover).then((c) => alive && updateEstudos((d) => ({ ...d, books: d.books.map((x) => (x.id === b.id ? { ...x, autoColor: c } : x)) })));
    return () => {
      alive = false;
    };
  }, [b.id, b.cover, b.autoColor, demo]);
  const commit = (n) => {
    setDraft(null);
    if (demo) return;
    const { book, finishedNow } = setProgress(b, n);
    if (book === b) return;
    updateEstudos((d) => ({ ...d, books: d.books.map((x) => (x.id === b.id ? book : x)) }));
    if (book.done > (b.done || 0)) {
      // 🔗 leu hoje: conclui a missão e marca o hábito ligados
      const m = b.missionKey ? missions.find((x) => missionKey(x) === b.missionKey && !x.completed) : null;
      try {
        triggerHabits(getActiveProfileId(), 'book', { bookId: b.id, event: 'read', label: tx('📖 Leu {title}', { title: b.title }) });
        if (m && bridgeActions.completeMission) bridgeActions.completeMission(m.id);
        if (b.habitId) markHabit(getActiveProfileId(), b.habitId, `📖 ${b.title}`);
      } catch {
        /* segue */
      }
    }
    if (finishedNow) {
      try {
        triggerHabits(getActiveProfileId(), 'book', { bookId: b.id, event: 'finish', label: tx('📖 Terminou: {title}', { title: b.title }) });
      } catch {
        /* segue */
      }
      play('success');
      reward({ tickets: 10, reason: `${k.icon} Terminou: ${b.title}`, key: `est-fim:${b.id}` });
      giveXp(40, `${k.icon} Terminou: ${b.title}`, b.skillId);
    } else if (book.done > (b.done || 0)) {
      play('tick');
      reward({ tickets: 1, reason: tx('{v1} Avançou em {v2}', { v1: k.icon, v2: b.title }), key: `est:${b.id}:${dayKey()}` });
    } else play('tick');
  };
  return (
    <div className={`est-book ${done ? 'done' : ''} ${demo ? 'demo' : ''} ${border ? 'has-color' : ''}`} style={border ? { '--book-color': border } : undefined}>
      <div className="est-book-cover">
        <Cover b={b} />
        {done && <span className="est-trophy-badge">🏆</span>}
      </div>
      <div className="est-book-main">
        <div className="est-book-top">
          <b className="est-book-title">{b.title}</b>
          {demo ? (
            <span className="est-demo-tag">{tx('Exemplo')}</span>
          ) : (
            <div className="est-book-acts">
              <label className="est-ic est-color-ic" title={tx('Cor do contorno')} style={{ '--c': border || '#6b7280' }}>
                <input type="color" value={border || '#6b7280'} onChange={(e) => save({ color: e.target.value })} />
              </label>
              <button type="button" className="est-ic" title={tx('Guardar uma citação deste livro')} onClick={onQuote}>
                <AppIcon name="knot" size={20} />
              </button>
              <button type="button" className="est-ic" title={tx('Editar')} onClick={onEdit}>
                <AppIcon name="pencil" size={20} />
              </button>
              <button
                type="button"
                className="est-ic"
                title={tx('Apagar (Ctrl+Z desfaz)')}
                onClick={() => {
                  play('remove');
                  updateEstudos((d) => ({ ...d, books: d.books.filter((x) => x.id !== b.id) }));
                }}
              >
                <AppIcon name="trash" size={20} />
              </button>
            </div>
          )}
        </div>
        <div className="est-book-sub">
          {[b.author, b.year, k.name, b.skillId && skillName(b.skillId) && `⚔️ ${skillName(b.skillId)}`].filter(Boolean).join(' · ')}
        </div>
        {(b.genres || []).length > 0 && (
          <div className="est-book-genres">
            {b.genres.map((g) => (
              <span key={g}>{tx(g)}</span>
            ))}
          </div>
        )}
        <div className="est-bar" title={`${pct}%`}>
          <i style={{ width: `${pct}%` }} />
        </div>
        <div className="est-book-prog">
          <button type="button" className="est-step" onClick={() => commit((b.done || 0) - step)} disabled={!b.done} title={tx('Voltar {step}', { step })}>
            −{step > 1 ? step : ''}
          </button>
          <input
            className="est-num"
            type="number"
            min="0"
            max={b.total}
            value={val}
            readOnly={demo}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={(e) => commit(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            aria-label={tx('Páginas lidas')}
          />
          <button type="button" className="est-step plus" onClick={() => commit((b.done || 0) + step)} disabled={done} title={tx('Avançar {step}', { step })}>
            +{step > 1 ? step : ''}
          </button>
          <span className="est-of">
            / {b.total} {tx(k.unit)} · <b>{pct}%</b>
          </span>
          <label className="est-stepper" title={tx('Quantas páginas cada clique passa')}>
            {tx('de')}
            <select value={step} disabled={demo} onChange={(e) => save({ step: Number(e.target.value) })}>
              {STEPS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            {tx('em')} {step}
          </label>
        </div>
        <div className="est-pace">
          {done
            ? tx('Concluído em {v1} 🎉', { v1: b.finishedAt ? new Date(b.finishedAt).toLocaleDateString(getLocale()) : '' })
            : pace
              ? tx('≈ {v1} {unit}/dia · termina em {v3} ({v4})', { v1: pace.perDay >= 10 ? Math.round(pace.perDay) : pace.perDay.toFixed(1).replace('.', ','), unit: k.unit, v3: plural(pace.daysLeft, 'dia', 'dias'), v4: brDate(pace.finishAt) })
              : tx('Avance um pouco para ver quando termina no seu ritmo')}
        </div>
        {!demo && <BookLinks b={b} save={save} />}
      </div>
    </div>
  );
}

const DEMO_BOOK = {
  id: 'demo',
  kind: 'livro',
  title: 'O Pequeno Príncipe',
  author: 'Antoine de Saint-Exupéry',
  description: 'Um piloto cai no deserto e conhece um pequeno príncipe vindo de outro planeta. Uma história sobre amizade, amor e o que é essencial.',
  total: 96,
  done: 40,
  genres: ['Clássico', 'Fantasia'],
  step: 2,
  demoPace: { perDay: 8, daysLeft: 7, finishAt: Date.UTC(2030, 0, 8, 12) }
};

function Biblioteca({ data, onQuote }) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [show, setShow] = useState('todos');
  const [sort, setSort] = useState(() => localStorage.getItem('est-sort') || 'az');
  const [genre, setGenre] = useState([]);
  const [allG, setAllG] = useState(false); // mostra todos os gêneros (senão só os 5 mais usados)
  const [q, setQ] = useState('');
  const genres = allGenres(data);
  const reading = data.books.filter((b) => !isFinished(b));
  const finished = data.books.filter(isFinished);
  const gCount = (g) => data.books.filter((b) => (b.genres || []).includes(g)).length;
  // os mais usados primeiro; empate em ordem alfabética
  const used = [...new Set(data.books.flatMap((b) => b.genres || []))].sort((a, b) => gCount(b) - gCount(a) || a.localeCompare(b, 'pt-BR'));
  const GENRES_SHOWN = 5;
  const shownGenres = allG ? used : [...used.slice(0, GENRES_SHOWN), ...used.slice(GENRES_SHOWN).filter((g) => genre.includes(g))];
  const hiddenCount = used.length - shownGenres.length;
  const base = show === 'lendo' ? reading : show === 'fim' ? finished : data.books;
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const words = norm(q).split(/\s+/).filter(Boolean);
  const matchQ = (b) => {
    if (!words.length) return true;
    const hay = norm([b.title, b.author, b.publisher, b.year, b.description, kindOf(b.kind).name, ...(b.genres || [])].join(' '));
    return words.every((w) => hay.includes(w));
  };
  const list = sortBooks((genre.length ? base.filter((b) => (b.genres || []).some((g) => genre.includes(g))) : base).filter(matchQ), sort);
  // gênero novo criado no cadastro: guarda para aparecer nas próximas vezes
  const withGenres = (d, f) => ({ ...d, genres: [...new Set([...(d.genres || []), ...(f.genres || []).filter((g) => !allGenres({ ...d, books: [] }).includes(g))])] });
  return (
    <>
      {data.books.length > 0 && (
        <div className="est-bar-top">
          <input className="est-input est-search" placeholder={tx('Buscar nos livros…')} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && q && (e.stopPropagation(), setQ(''))} />
        </div>
      )}
      <div className="est-bar-top">
        <div className="est-seg">
          <button type="button" className={show === 'todos' ? 'on' : ''} onClick={() => setShow('todos')}>
            {tx('Todos')} <small>{data.books.length}</small>
          </button>
          <button type="button" className={show === 'lendo' ? 'on' : ''} onClick={() => setShow('lendo')}>
            {tx('Em andamento')} <small>{reading.length}</small>
          </button>
          <button type="button" className={show === 'fim' ? 'on' : ''} onClick={() => setShow('fim')}>
            {tx('Concluídos')} <small>{finished.length}</small>
          </button>
        </div>
        <select
          className="est-sort"
          value={sort}
          title={tx('Ordenar')}
          onChange={(e) => {
            setSort(e.target.value);
            try {
              localStorage.setItem('est-sort', e.target.value);
            } catch {
              /* ok */
            }
          }}
        >
          {SORTS.map(([id, name]) => (
            <option key={id} value={id}>
              {tx(name)}
            </option>
          ))}
        </select>
        {!adding && (
          <button type="button" className="est-btn" onClick={() => setAdding(true)}>
            {tx('+ Adicionar')}
          </button>
        )}
      </div>
      {used.length > 0 && (
        <div className="est-chips est-genre-filter" role="group" aria-label={tx('Filtrar por gênero')}>
          <button type="button" className={`est-chip small ${genre.length ? '' : 'on'}`} onClick={() => setGenre([])}>
            {tx('Todos os gêneros')}
          </button>
          {shownGenres.map((g) => (
            <button key={g} type="button" className={`est-chip small ${genre.includes(g) ? 'on' : ''}`} onClick={() => setGenre((v) => (v.includes(g) ? v.filter((x) => x !== g) : [...v, g]))}>
              {tx(g)} <small>{gCount(g)}</small>
            </button>
          ))}
          {used.length > GENRES_SHOWN && (
            <button type="button" className="est-chip small est-genre-more" onClick={() => setAllG((v) => !v)} aria-expanded={allG} title={allG ? tx('Mostrar menos gêneros') : tx('Mostrar todos os gêneros')}>
              {allG ? tx('Menos ▴') : `+${hiddenCount} ▾`}
            </button>
          )}
        </div>
      )}
      {adding && (
        <BookForm
          genres={genres}
          onCancel={() => setAdding(false)}
          onSave={(f) => {
            play('save');
            updateEstudos((d) => ({ ...withGenres(d, f), books: [{ id: uid('bk'), ...f, done: 0, step: 1, log: [], createdAt: Date.now() }, ...d.books] }));
            setAdding(false);
            if (show === 'fim') setShow('todos');
          }}
        />
      )}
      {list.length === 0 && !adding && data.books.length > 0 && <p className="est-hint est-center">{words.length ? tx('Nenhum livro encontrado.') : tx('Nenhum livro com esse filtro.')}</p>}
      {list.length === 0 && !adding && !data.books.length && (
        <div className="est-empty">
          {show !== 'fim' ? (
            <>
              <p>{tx('Adicione um livro, quadrinho ou artigo. Ao digitar o título, a capa, o autor e a descrição vêm sozinhos da internet. Veja como fica:')}</p>
              <div className="est-demo">
                <BookCard b={DEMO_BOOK} demo />
              </div>
            </>
          ) : (
            <p>{tx('Nada concluído ainda. Termine um e ele aparece aqui como troféu 🏆')}</p>
          )}
        </div>
      )}
      <div className="est-list">
        {list.map((b) =>
          editing === b.id ? (
            <BookForm
              key={b.id}
              initial={{ kind: kindOf(b.kind).id, title: b.title, author: b.author || '', total: String(b.total), skillId: b.skillId || '', cover: b.cover || '', description: b.description || '', olKey: b.olKey || '', genres: b.genres || [], missionKey: b.missionKey || null, missionLabel: b.missionLabel || null, habitId: b.habitId || null, color: b.color || '', autoColor: b.autoColor || '', publisher: b.publisher || '', year: b.year || '' }}
              genres={genres}
              onCancel={() => setEditing(null)}
              onSave={(f) => {
                updateEstudos((d) => ({ ...withGenres(d, f), books: d.books.map((x) => (x.id === b.id ? { ...x, ...f, done: Math.min(x.done || 0, f.total) } : x)) }));
                setEditing(null);
              }}
            />
          ) : (
            <BookCard key={b.id} b={b} onEdit={() => setEditing(b.id)} onQuote={() => onQuote(b.id)} />
          )
        )}
      </div>
    </>
  );
}

/* ==================== CITAÇÕES ==================== */
function QuoteForm({ books, bookId, onSave, onCancel }) {
  const [f, setF] = useState({ text: '', bookId: bookId || '', source: '', page: '' });
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const ok = f.text.trim();
  return (
    <div className="est-form">
      <textarea className="est-input est-area" autoFocus rows={3} placeholder={tx('A frase ou o trecho que marcou você…')} value={f.text} onChange={(e) => set({ text: e.target.value })} />
      <div className="est-row2">
        <select className="est-input" value={f.bookId} onChange={(e) => set({ bookId: e.target.value })}>
          <option value="">{tx('Outra fonte…')}</option>
          {books.map((b) => (
            <option key={b.id} value={b.id}>
              {kindOf(b.kind).icon} {b.title}
            </option>
          ))}
        </select>
        {f.bookId ? null : <input className="est-input" placeholder={tx('Fonte (livro, aula, pessoa…)')} value={f.source} onChange={(e) => set({ source: e.target.value })} />}
        <input className="est-input est-page" placeholder={tx('Página')} value={f.page} onChange={(e) => set({ page: e.target.value })} />
      </div>
      <div className="est-form-btns">
        <button type="button" className="est-btn ghost" onClick={onCancel}>
          {tx('Cancelar')}
        </button>
        <button type="button" className="est-btn" disabled={!ok} onClick={() => onSave({ ...f, text: f.text.trim(), source: f.bookId ? '' : f.source.trim(), page: f.page.trim() })}>
          {tx('Guardar')}
        </button>
      </div>
    </div>
  );
}

function Destaques({ data, quoteFor, clearQuoteFor }) {
  const [adding, setAdding] = useState(Boolean(quoteFor));
  const [q, setQ] = useState('');
  const [onlyFav, setOnlyFav] = useState(false);
  const today = quoteOfDay(data.quotes);
  const list = data.quotes
    .filter((x) => !onlyFav || x.fav)
    .filter((x) => !q.trim() || `${x.text} ${sourceLabel(x, data.books)}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => b.at - a.at);
  return (
    <>
      {today && !adding && (
        <figure className="est-today">
          <small>{tx('Citação do dia')}</small>
          <blockquote>{today.text}</blockquote>
          {sourceLabel(today, data.books) && <figcaption>— {sourceLabel(today, data.books)}</figcaption>}
        </figure>
      )}
      <div className="est-bar-top">
        <input className="est-input est-search" placeholder={tx('Buscar nas citações…')} value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className={`est-chip ${onlyFav ? 'on' : ''}`} onClick={() => setOnlyFav((v) => !v)} title={tx('Só os favoritos')}>
          ⭐
        </button>
        {!adding && (
          <button type="button" className="est-btn" onClick={() => setAdding(true)}>
            {tx('+ Citação')}
          </button>
        )}
      </div>
      {adding && (
        <QuoteForm
          books={data.books}
          bookId={quoteFor}
          onCancel={() => {
            setAdding(false);
            clearQuoteFor();
          }}
          onSave={(f) => {
            play('save');
            updateEstudos((d) => ({ ...d, quotes: [{ id: uid('qt'), ...f, at: Date.now(), fav: false }, ...d.quotes] }));
            setAdding(false);
            clearQuoteFor();
          }}
        />
      )}
      {data.quotes.length === 0 && !adding && (
        <div className="est-empty">
          <p>{tx('Guarde frases e trechos marcantes de livros, quadrinhos e artigos. Uma delas aparece aqui como citação do dia. Veja como fica:')}</p>
          <div className="est-demo">
            <div className="est-quote">
              <p>{tx('“Só se vê bem com o coração. O essencial é invisível aos olhos.”')}</p>
              <div className="est-quote-foot">
                <span>{tx('O Pequeno Príncipe · p. 72')}</span>
                <span className="est-demo-tag">{tx('Exemplo')}</span>
              </div>
            </div>
          </div>
        </div>
      )}
      <div className="est-list">
        {list.map((x) => (
          <div key={x.id} className="est-quote">
            <p>“{x.text}”</p>
            <div className="est-quote-foot">
              <span>{sourceLabel(x, data.books) || tx('Sem fonte')} · {new Date(x.at).toLocaleDateString(getLocale())}</span>
              <button
                type="button"
                className={`est-ic ${x.fav ? 'fav' : ''}`}
                title={x.fav ? tx('Tirar dos favoritos') : tx('Favoritar (aparece mais como citação do dia)')}
                onClick={() => updateEstudos((d) => ({ ...d, quotes: d.quotes.map((y) => (y.id === x.id ? { ...y, fav: !y.fav } : y)) }))}
              >
                {x.fav ? '⭐' : '☆'}
              </button>
              <button
                type="button"
                className="est-ic"
                title={tx('Copiar')}
                onClick={() => {
                  try {
                    navigator.clipboard.writeText(`“${x.text}”${sourceLabel(x, data.books) ? ` — ${sourceLabel(x, data.books)}` : ''}`);
                    play('tick');
                  } catch {
                    /* sem área de transferência */
                  }
                }}
              >
                📋
              </button>
              <button
                type="button"
                className="est-ic"
                title={tx('Apagar (Ctrl+Z desfaz)')}
                onClick={() => {
                  play('remove');
                  updateEstudos((d) => ({ ...d, quotes: d.quotes.filter((y) => y.id !== x.id) }));
                }}
              >
                🗑️
              </button>
            </div>
          </div>
        ))}
        {data.quotes.length > 0 && list.length === 0 && <p className="est-hint">{tx('Nenhuma citação encontrada.')}</p>}
      </div>
    </>
  );
}

/* ==================== JANELA ==================== */
const TABS = [
  ['biblioteca', 'Livros'],
  ['destaques', 'Citações']
];

function EstudosWindow() {
  const data = useEstudos();
  const [tab, setTab] = useState(getEstudosTab);
  const [quoteFor, setQuoteFor] = useState(null);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setEstudosOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  const reading = data.books.filter((b) => !isFinished(b)).length;
  return (
    <div className="est-backdrop" onPointerDown={(e) => e.target === e.currentTarget && setEstudosOpen(false)}>
      <div className="est-window" role="dialog" aria-label={tx('Biblioteca')}>
        <header className="est-top">
          <span className="est-title">{tx('📚 Biblioteca')}</span>
          <nav className="est-tabs">
            {TABS.map(([id, name]) => (
              <button
                key={id}
                type="button"
                className={tab === id ? 'on' : ''}
                onClick={() => {
                  play('tick');
                  setTab(id);
                  setEstudosOpen(true, id);
                }}
              >
                {tx(name)}
                {id === 'biblioteca' && reading > 0 && <small>{reading}</small>}
                {id === 'destaques' && data.quotes.length > 0 && <small>{data.quotes.length}</small>}
              </button>
            ))}
          </nav>
          <button type="button" className="est-close nr-window-close" onClick={() => setEstudosOpen(false)} title={tx('Fechar (Esc)')} aria-label={tx('Fechar')}>
            ✕
          </button>
        </header>
        <div className="est-body">
          {tab === 'biblioteca' && (
            <Biblioteca
              data={data}
              onQuote={(id) => {
                setQuoteFor(id);
                setTab('destaques');
              }}
            />
          )}
          {tab === 'destaques' && <Destaques data={data} quoteFor={quoteFor} clearQuoteFor={() => setQuoteFor(null)} />}
        </div>
      </div>
    </div>
  );
}

export default function Estudos() {
  const open = useEstudosOpen();
  return open ? <EstudosWindow /> : null;
}
