// =========================================================
// 🏆 CONQUISTAS e 📈 ESTATÍSTICAS
// Conquistas: medalhas com meta, progresso e prêmio em 🎟️ tickets.
// Estatísticas: foco, Pomodoros, tarefas, níveis, flashcards e XP por dia,
// sequência de dias, mapa de atividade e XP por categoria.
// =========================================================
import React, { useEffect, useMemo, useState } from 'react';
import './progresso.css';
import { useProgressPanel, setProgressPanel } from '../../shared/progressPanel.js';
import { GROUPS, ROMAN, TOTAL_TIERS, achievementsState, checkAchievements, tierColor } from './achievements.js';
import { dayKey, lifetime, readProfile } from '../../shared/activity.js';
import { loadGarden } from '../arvore/lib/garden.js';
import { sfx } from '../arvore/lib/sound.js';
import { CertPreview, certContext, downloadCert } from '../../certificados/CertificateEditor.jsx';
import '../../certificados/certificate.css';
import { readProfileValue } from '../../atualizacao2_0/ProfileStorage.js';
import { getActiveProfileId } from '../../shared/activeProfile.js';
import { gameNow } from '../../shared/gameDay.js';
import { OG_KEY, normalize } from '../organizador/store.js';
import { habitDone } from '../organizador/habits.js';
import { readEspelho } from '../../espelho/espelho.js';
import { peekNeuronios } from '../neuronios/store.js';
import { moodByDay } from '../../atualizacao2_0/moodLog.js';
import MoodIcon from '../../shared/MoodIcon.jsx';
import { isFinished, readEstudos } from '../../estudos/estudos.js';
import { segmentsOf, useRotinas } from '../../rotinas/rotinasStore.js';
import RtIcon from '../../rotinas/RtIcon.jsx';
import Emo from '../../shared/Emo.jsx';
import WorkPanel from '../../rotinas/WorkPanel.jsx';
import FreqCal from '../../rotinas/FreqCal.jsx';
import { ChefeSprite, ChefeStats } from '../../rotinas/ChefeCerebro.jsx';
import { tx, getLocale } from '../../i18n/index.jsx';

// Números das partes novas, por dia: hábitos feitos, reflexões do Espelho e ideias (💭)
function extraDays() {
  const out = {};
  const add = (k, f) => {
    const o = (out[k] = out[k] || {});
    o[f] = (o[f] || 0) + 1;
  };
  try {
    const og = normalize(readProfileValue(OG_KEY, getActiveProfileId(), null));
    (og.habits || [])
      .filter((h) => !h.parentId)
      .forEach((h) => Object.keys(h.log || {}).forEach((dk) => habitDone(h, dk) && add(dk, 'habits')));
  } catch {
    /* sem hábitos */
  }
  try {
    Object.keys(readEspelho().days || {}).forEach((dk) => add(dk, 'reflex'));
  } catch {
    /* sem Espelho */
  }
  try {
    (peekNeuronios().notes || []).filter((n) => n.thought && n.createdAt).forEach((n) => add(dayKey(gameNow(n.createdAt)), 'ideas'));
  } catch {
    /* sem notas */
  }
  // 📚 Biblioteca: livros terminados e páginas lidas por dia
  try {
    readEstudos().books.forEach((b) => {
      if (isFinished(b) && b.finishedAt) add(dayKey(gameNow(b.finishedAt)), 'books');
      (b.log || []).forEach((c) => {
        if (!c || !c.at || !c.add) return;
        const k = dayKey(gameNow(c.at));
        const o = (out[k] = out[k] || {});
        o.pages = Math.max(0, (o.pages || 0) + c.add);
      });
    });
  } catch {
    /* sem biblioteca */
  }
  return out;
}

const fmtMin = (m) => {
  const h = Math.floor(m / 60);
  const r = Math.round(m % 60);
  return h ? `${h}h${r ? ` ${r}min` : ''}` : `${r}min`;
};
const fmtNum = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)} mil` : String(Math.round(n)));
const click = () => {
  try {
    sfx.play('tick');
  } catch {
    /* sem som */
  }
};

// atualiza quando algo muda (atividade, Santuário)
function useTick() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const on = () => setN((x) => x + 1);
    window.addEventListener('orbe-activity-changed', on);
    window.addEventListener('orbe-garden-changed', on);
    return () => {
      window.removeEventListener('orbe-activity-changed', on);
      window.removeEventListener('orbe-garden-changed', on);
    };
  }, []);
  return n;
}

// dica que segue o mouse (gráficos e mapa)
function useTip() {
  const [tip, setTip] = useState(null);
  const bind = (text) => ({
    onMouseEnter: (e) => setTip({ x: e.clientX, y: e.clientY, text }),
    onMouseMove: (e) => setTip({ x: e.clientX, y: e.clientY, text }),
    onMouseLeave: () => setTip(null),
    onFocus: (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      setTip({ x: r.left + r.width / 2, y: r.top, text });
    },
    onBlur: () => setTip(null),
    tabIndex: 0,
    'aria-label': text
  });
  const el = tip ? (
    <div className="pg-tip" style={{ left: tip.x, top: tip.y }}>
      {tip.text}
    </div>
  ) : null;
  return [bind, el];
}

/* ====================== 🏆 CONQUISTAS ====================== */
// estrelas do nível: ★ alcançado, ☆ falta
function Stars({ a }) {
  return (
    <span className="pg-stars" aria-label={tx('nível {reached} de {length}', { reached: a.reached, length: a.tiers.length })}>
      {a.tiers.map((t) => (
        <i key={t.i} className={t.at ? 'on' : ''} title={`${ROMAN[t.i]} · ${t.at ? 'desbloqueado' : 'falta'} · 🎟️ +${t.tickets}`}>
          {t.at ? '★' : '☆'}
        </i>
      ))}
    </span>
  );
}
function Medal({ a, small }) {
  const tier = tierColor(a.reached, a.tiers.length);
  return (
    <span className={`pg-medal tier-${tier} ${a.reached ? 'on' : ''} ${small ? 'small' : ''}`} aria-hidden="true">
      <span>{a.icon}</span>
      {a.reached > 0 ? <em>{ROMAN[a.reached - 1]}</em> : <i>🔒</i>}
    </span>
  );
}
function Conquistas() {
  const tick = useTick();
  const [filter, setFilter] = useState('todas');
  useEffect(() => {
    checkAchievements();
  }, []);
  const { list } = useMemo(() => achievementsState(), [tick]);
  const tiersDone = list.reduce((n, a) => n + a.reached, 0);
  const earned = list.reduce((n, a) => n + a.tiers.filter((t) => t.at).reduce((m, t) => m + t.tickets, 0), 0);
  const complete = list.filter((a) => a.complete).length;
  const almost = list
    .filter((a) => a.next && a.pct > 0)
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 3);
  const shown = list.filter((a) => (filter === 'todas' ? true : filter === 'feitas' ? a.reached > 0 : filter === 'faltam' ? !a.complete : a.group === filter));
  return (
    <>
      <div className="pg-summary">
        <div className="pg-summary-main">
          <b>
            {tiersDone} <small>{tx('de')} {TOTAL_TIERS} {tx('níveis')}</small>
          </b>
          <span>
            {complete} {tx('de')} {list.length} {tx('conquistas completas')}
          </span>
          <div className="pg-bar big">
            <div style={{ width: `${(tiersDone / TOTAL_TIERS) * 100}%` }} />
          </div>
        </div>
        <div className="pg-summary-side">
          <span>🎟️ {fmtNum(earned)}</span>
          <small>{tx('tickets ganhos com conquistas')}</small>
        </div>
      </div>

      {almost.length > 0 && (
        <section className="pg-section">
          <h4>{tx('✨ Quase lá')}</h4>
          <div className="pg-almost">
            {almost.map((a) => (
              <div key={a.id} className="pg-almost-item">
                <Medal a={a} small />
                <div>
                  <b>
                    {tx(a.name)} {ROMAN[a.next.i]}
                  </b>
                  <small>{a.nextDesc}</small>
                  <div className="pg-bar">
                    <div style={{ width: `${a.pct * 100}%` }} />
                  </div>
                  <small className="pg-val">
                    {a.progressText} · 🎟️ +{a.next.tickets}
                  </small>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="pg-chips" role="tablist">
        {[['todas', '', tx('Todas')], ['feitas', '🏅', tx('Com nível')], ['faltam', '🔒', tx('Faltam')], ...GROUPS].map(([id, icon, name]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={filter === id}
            className={`pg-chip ${filter === id ? 'on' : ''}`}
            onClick={() => {
              click();
              setFilter(id);
            }}
          >
            {icon} {tx(name)}
          </button>
        ))}
      </div>

      <div className="pg-grid">
        {shown.map((a) => (
          <div key={a.id} className={`pg-ach ${a.reached ? 'on' : ''} ${a.complete ? 'complete' : ''} tier-${tierColor(a.reached, a.tiers.length)}`}>
            <Medal a={a} />
            <b>
              {tx(a.name)}
              {a.reached > 0 ? ` ${ROMAN[a.reached - 1]}` : ''}
            </b>
            <Stars a={a} />
            <small>{a.complete ? tx('Completa! {nextDesc}', { nextDesc: a.nextDesc }) : tx('Próximo ({v1}): {nextDesc}', { v1: ROMAN[a.next.i], nextDesc: a.nextDesc })}</small>
            {a.complete ? (
              <span className="pg-ach-done">🏅 {new Date(a.lastAt).toLocaleDateString()}</span>
            ) : (
              <>
                <div className="pg-bar">
                  <div style={{ width: `${a.pct * 100}%` }} />
                </div>
                <span className="pg-val">{a.progressText}</span>
              </>
            )}
            {!a.complete && <span className="pg-ach-prize">🎟️ +{a.next.tickets}</span>}
          </div>
        ))}
      </div>
    </>
  );
}

/* ====================== 📈 ESTATÍSTICAS ====================== */
const PERIODS = [
  [7, '7 dias'],
  [14, '14 dias'],
  [30, '30 dias'],
  [90, '90 dias'],
  [182, '182 dias'],
  ['all', 'Tudo']
];
function lastDays(n, from = new Date()) {
  const out = [];
  const d = new Date(from);
  d.setHours(12, 0, 0, 0);
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d);
    x.setDate(d.getDate() - i);
    out.push(x);
  }
  return out;
}
const sumOver = (days, list, f) => list.reduce((n, d) => n + ((days[dayKey(d)] || {})[f] || 0), 0);
const WEEK = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

function Bars({ days, list, field, title, unit, bind }) {
  // períodos longos: soma por semana (mais de 60 dias) ou por mês (mais de 400)
  const size = list.length > 400 ? 30 : list.length > 60 ? 7 : 1;
  const buckets = [];
  for (let end = list.length; end > 0; end -= size) buckets.unshift(list.slice(Math.max(0, end - size), end));
  const vals = buckets.map((b) => b.reduce((n, d) => n + ((days[dayKey(d)] || {})[field] || 0), 0));
  const max = Math.max(1, ...vals);
  const total = vals.reduce((a, b) => a + b, 0);
  const labelEvery = buckets.length > 14 ? Math.ceil(buckets.length / 7) : 1;
  const per = size === 30 ? tx('por mês') : size === 7 ? tx('por semana') : tx('por dia');
  const short = (d) => (size === 30 ? d.toLocaleDateString(getLocale(), { month: 'short', year: '2-digit' }) : `${d.getDate()}/${d.getMonth() + 1}`);
  return (
    <section className="pg-card pg-chart">
      <header>
        <h4>{title.replace(tx('por dia'), per)}</h4>
        <span>{unit === 'min' ? fmtMin(total) : `${fmtNum(total)} ${unit}`} {tx('no período')}</span>
      </header>
      <div className="pg-bars" role="img" aria-label={`${title}: ${total} ${unit}`}>
        {buckets.map((b, i) => {
          const v = vals[i];
          const d = b[0];
          const when =
            size === 1
              ? d.toLocaleDateString(getLocale(), { weekday: 'short', day: '2-digit', month: '2-digit' })
              : `${d.toLocaleDateString(getLocale(), { day: '2-digit', month: '2-digit' })} – ${b[b.length - 1].toLocaleDateString(undefined, { day: '2-digit', month: '2-digit' })}`;
          const text = `${when} · ${unit === 'min' ? fmtMin(v) : `${v} ${unit}`}`;
          return (
            <div key={i} className="pg-bar-col" {...bind(text)}>
              <div className={`pg-bar-v ${v ? '' : 'zero'}`} style={{ height: `${v ? Math.max(4, (v / max) * 100) : 0}%` }} />
              <small>{i % labelEvery === 0 || i === buckets.length - 1 ? (size === 1 && buckets.length <= 7 ? tx(WEEK[d.getDay()]) : short(d)) : ''}</small>
            </div>
          );
        })}
      </div>
      <div className="pg-axis">
        <span>{tx('máx.')} {unit === 'min' ? fmtMin(max) : max}</span>
      </div>
    </section>
  );
}

function Heatmap({ days, bind, field = null, label = '' }) {
  // últimas 17 semanas, colunas = semanas, linhas = dias (dom → sáb)
  const end = new Date();
  end.setHours(12, 0, 0, 0);
  const start = new Date(end);
  start.setDate(end.getDate() - 7 * 16 - end.getDay());
  const cols = [];
  for (let w = 0; w < 17; w++) {
    const col = [];
    for (let k = 0; k < 7; k++) {
      const d = new Date(start);
      d.setDate(start.getDate() + w * 7 + k);
      col.push(d);
    }
    cols.push(col);
  }
  // um número escolhido: a cor segue só ele (mais forte = mais perto do maior dia)
  const fmax = field ? Math.max(1, ...cols.flat().map((d) => (days[dayKey(d)] || {})[field] || 0)) : 1;
  const score = (o) => (!o ? 0 : field ? o[field] || 0 : (o.focus || 0) / 25 + (o.tasks || 0) + (o.levels || 0) * 2 + (o.flash || 0) + (o.lists || 0));
  const step = (s) => (s <= 0 ? 0 : field ? Math.min(4, Math.max(1, Math.ceil((s / fmax) * 4))) : s < 2 ? 1 : s < 4 ? 2 : s < 7 ? 3 : 4);
  return (
    <section className="pg-card">
      <header>
        <h4>🗓️ {field ? tx('Mapa: {label}', { label }) : tx('Mapa de atividade')}</h4>
        <span>{tx('últimas 17 semanas')}</span>
      </header>
      <div className="pg-heat">
        <div className="pg-heat-days">
          {['', 'seg', '', 'qua', '', 'sex', ''].map((t, i) => (
            <small key={i}>{t && tx(t)}</small>
          ))}
        </div>
        {cols.map((col, w) => (
          <div key={w} className="pg-heat-col">
            {col.map((d) => {
              const future = d > end;
              const o = days[dayKey(d)];
              const lv = step(score(o));
              const text = field
                ? `${d.toLocaleDateString()} · ${field === 'focus' ? fmtMin((o || {}).focus || 0) : `${(o || {})[field] || 0}`} ${field === 'focus' ? '' : label.replace(/^\S+\s/, '').toLowerCase()}`
                : `${d.toLocaleDateString()} · ${o ? [o.focus ? fmtMin(o.focus) + tx(' de foco') : '', o.tasks ? tx('{v1} tarefa(s)', { v1: o.tasks }) : '', o.levels ? tx('{v1} nível(is)', { v1: o.levels }) : '', o.flash ? tx('{v1} flashcards', { v1: o.flash }) : ''].filter(Boolean).join(' · ') || tx('nada') : tx('nada')}`;
              return <i key={dayKey(d)} className={`pg-heat-cell l${lv} ${future ? 'future' : ''}`} {...(future ? {} : bind(text))} />;
            })}
          </div>
        ))}
      </div>
      <div className="pg-heat-legend">
        <small>{tx('menos')}</small>
        {[0, 1, 2, 3, 4].map((l) => (
          <i key={l} className={`pg-heat-cell l${l}`} />
        ))}
        <small>{tx('mais')}</small>
      </div>
    </section>
  );
}

function Estatisticas() {
  const tick = useTick();
  const [period, setPeriod] = useState(7);
  // clicou num número: os gráficos de baixo mostram só ele (clicar de novo volta ao normal)
  const [focusField, setFocusField] = useState(null);
  const [bind, tipEl] = useTip();
  // ⏱️ filtro por rotina: só o que aconteceu enquanto ela estava rodando
  const rot = useRotinas();
  const [rtSel, setRtSel] = useState('all');
  const rtR = rtSel === 'all' ? null : rot.data.routines.find((x) => x.id === rtSel) || null;
  const life = useMemo(
    () => (rtR ? lifetime(undefined, { rid: rtR.id, segs: segmentsOf(rtR.id, rot.log) }) : lifetime()),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rotinas mudam junto
    [tick, rtR, rot]
  );
  const g = useMemo(() => loadGarden(), [tick]);
  // junta as partes novas (hábitos, Espelho, ideias) aos números de cada dia
  // (com uma rotina escolhida: o tempo dela e os itens do checklist feitos)
  const days = useMemo(() => {
    const d = { ...life.days };
    if (rtR) {
      segmentsOf(rtR.id, rot.log).forEach((sg) => {
        const k = dayKey(gameNow(sg.from));
        const o = (d[k] = { ...(d[k] || {}) });
        o.rtmin = (o.rtmin || 0) + Math.max(0, (sg.to - sg.from) / 60000);
      });
      rot.log
        .filter((a) => a.rid === rtR.id && a.ans === 'sim' && a.itemId)
        .forEach((a) => {
          const k = dayKey(gameNow(a.at));
          const o = (d[k] = { ...(d[k] || {}) });
          o.rtitems = (o.rtitems || 0) + 1;
        });
      return d;
    }
    const ex = extraDays();
    Object.entries(ex).forEach(([k, v]) => (d[k] = { ...(d[k] || {}), ...v }));
    return d;
  }, [life, rtR, rot]);
  const moods = useMemo(() => moodByDay(), [tick]);
  // "Tudo": do primeiro dia com algo registrado até hoje
  const firstKey = Object.keys(days).sort()[0];
  const allN = firstKey ? Math.max(7, Math.round((Date.now() - new Date(`${firstKey}T12:00:00`)) / 86400000) + 1) : 7;
  const n = period === 'all' ? allN : period;
  const list = lastDays(n);
  const prev = period === 'all' ? [] : lastDays(n, new Date(Date.now() - n * 86400000));
  const KPIS = rtR
    ? [
        ['rtmin', <RtIcon key="i" name="clock" size={13} />, tx('Tempo de rotina'), (v) => fmtMin(Math.round(v))],
        ['rtitems', <RtIcon key="i" name="check" size={13} />, tx('Itens do checklist'), fmtNum],
        ['focus', '⏱️', tx('Foco'), (v) => fmtMin(v)],
        ['pomos', '🍅', tx('Pomodoros'), fmtNum],
        ['tasks', '✅', tx('Tarefas'), fmtNum],
        ['levels', '⬆️', tx('Níveis'), fmtNum],
        ['flash', '🎴', tx('Flashcards'), fmtNum],
        ['xp', '✨', tx('XP ganho'), fmtNum],
        ['diamonds', '💎', tx('Diamantes'), fmtNum]
      ]
    : [
    ['focus', '⏱️', tx('Foco'), (v) => fmtMin(v)],
    ['pomos', '🍅', tx('Pomodoros'), fmtNum],
    ['tasks', '✅', tx('Tarefas'), fmtNum],
    ['levels', '⬆️', tx('Níveis'), fmtNum],
    ['flash', '🎴', tx('Flashcards'), fmtNum],
    ['xp', '✨', tx('XP ganho'), fmtNum],
    ['diamonds', '💎', tx('Diamantes'), fmtNum],
    ['habits', '📝', tx('Hábitos feitos'), fmtNum],
    ['reflex', '🪞', tx('Reflexões'), fmtNum],
    ['ideas', '💭', tx('Ideias anotadas'), fmtNum],
    ['books', '📚', tx('Livros lidos'), fmtNum],
    ['pages', '📖', tx('Páginas lidas'), fmtNum]
  ];
  const focusKpi = KPIS.find((k) => k[0] === focusField) || null;
  // humor mais comum no período (o "humor do dia" de cada dia)
  const moodCount = new Map();
  list.forEach((d) => {
    const m = moods[dayKey(d)];
    if (m) moodCount.set(m.e, { n: ((moodCount.get(m.e) || {}).n || 0) + 1, name: m.name });
  });
  const topMood = [...moodCount.entries()].sort((a, b) => b[1].n - a[1].n)[0];
  // XP por categoria no período
  const cats = {};
  list.forEach((d) => {
    const o = days[dayKey(d)];
    if (o && o.cat) Object.entries(o.cat).forEach(([c, v]) => (cats[c] = (cats[c] || 0) + v));
  });
  const catList = Object.entries(cats)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  const catMax = Math.max(1, ...catList.map((c) => c[1]));
  const empty = !Object.keys(days).length;
  return (
    <>
      {tipEl}
      <div className="pg-chips" role="tablist">
        {PERIODS.map(([n, name]) => (
          <button
            key={n}
            type="button"
            role="tab"
            aria-selected={period === n}
            className={`pg-chip ${period === n ? 'on' : ''}`}
            onClick={() => {
              click();
              setPeriod(n);
            }}
          >
            {tx(name)}
          </button>
        ))}
      </div>
      {rot.data.routines.length > 0 && (
        <div className="pg-chips pg-rt-chips" role="tablist" aria-label={tx('Filtrar por rotina')}>
          <span className="pg-rt-lbl">{tx('Rotina:')}</span>
          {[{ id: 'all', name: tx('Todas'), emoji: null }, ...rot.data.routines].map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={rtSel === x.id}
              className={`pg-chip ${rtSel === x.id ? 'on' : ''}`}
              onClick={() => {
                click();
                setRtSel(x.id);
                setFocusField(null);
              }}
            >
              {x.emoji ? <Emo value={x.emoji} /> : null} {tx(x.name)}
            </button>
          ))}
        </div>
      )}
      {rtR && <p className="pg-rt-note">{tx('Mostrando só o que aconteceu enquanto')} <b>{rtR.name}</b> {tx('estava rodando (conta a partir desta versão).')}</p>}
      {empty && <p className="pg-empty">{tx('Os números aparecem conforme você usa: termine Pomodoros, tarefas, níveis e flashcards.')}</p>}

      <div className="pg-kpis">
        {KPIS.map(([f, icon, name, fmt]) => {
          const v = sumOver(days, list, f);
          const p = sumOver(days, prev, f);
          const diff = p ? Math.round(((v - p) / p) * 100) : null;
          return (
            <div
              key={f}
              className={`pg-kpi pg-kpi-click ${focusField === f ? 'on' : ''}`}
              role="button"
              tabIndex={0}
              title={focusField === f ? tx('Voltar aos gráficos normais') : tx('Ver os gráficos só de {v1}', { v1: name.toLowerCase() })}
              onClick={() => {
                click();
                setFocusField((x) => (x === f ? null : f));
              }}
              onKeyDown={(e) => e.key === 'Enter' && setFocusField((x) => (x === f ? null : f))}
            >
              <small>
                {icon} {tx(name)}
              </small>
              <b>{fmt(v)}</b>
              <span className={`pg-delta ${diff === null ? '' : diff >= 0 ? 'up' : 'down'}`}>
                {period === 'all' ? (v ? tx('desde o começo') : '—') : diff === null ? (v ? tx('novo no período') : '—') : tx('{v1} {diff}% vs. antes', { v1: diff >= 0 ? '▲' : '▼', diff: Math.abs(diff) })}
              </span>
            </div>
          );
        })}
        {!rtR && (
        <div className="pg-kpi">
          <small>{tx('😊 Humor mais comum')}</small>
          <b>{topMood ? <MoodIcon value={topMood[0]} /> : '—'}</b>
          <span className="pg-delta">{topMood ? `${tx(topMood[1].name || '')} · ${topMood[1].n} ${topMood[1].n === 1 ? tx('dia') : tx('dias')}` : tx('marque no balão do herói')}</span>
        </div>
        )}
        {!rtR && (
        <div className="pg-kpi streak">
          <small>{tx('🔥 Sequência')}</small>
          <b>
            {life.current} {life.current === 1 ? tx('dia') : tx('dias')}
          </b>
          <span className="pg-delta">{tx('melhor:')} {life.best} · {life.activeDays} {tx('dias ativos')}</span>
        </div>
        )}
      </div>

      {focusKpi ? (
        <>
          <div className="pg-focus-note">
            {tx('Mostrando só')} <b>{focusKpi[1]} {focusKpi[2]}</b>
            <button type="button" onClick={() => setFocusField(null)}>
              {tx('✕ Ver tudo')}
            </button>
          </div>
          <Bars days={days} list={list} field={focusKpi[0]} title={tx('{v1} {v2} por dia', { v1: focusKpi[1], v2: focusKpi[2] })} unit={focusKpi[0] === 'focus' ? tx('min') : focusKpi[2].toLowerCase()} bind={bind} />
          <Heatmap days={days} bind={bind} field={focusKpi[0]} label={`${focusKpi[1]} ${focusKpi[2]}`} />
        </>
      ) : (
        <>
          <div className="pg-two">
            {rtR ? <Bars days={days} list={list} field="rtmin" title={tx('Tempo de {name} por dia', { name: rtR.name })} unit={tx('min')} bind={bind} /> : <Bars days={days} list={list} field="focus" title={tx('⏱️ Minutos de foco por dia')} unit={tx('min')} bind={bind} />}
            <Bars days={days} list={list} field="tasks" title={tx('✅ Tarefas por dia')} unit={tx('tarefas')} bind={bind} />
          </div>
          <Heatmap days={days} bind={bind} />
        </>
      )}

      <RotinasStats rid={rtR ? rtR.id : 'all'} />

      <div className="pg-two">
        <section className="pg-card">
          <header>
            <h4>{tx('✨ XP por categoria')}</h4>
            <span>{tx('no período')}</span>
          </header>
          {!catList.length && <p className="pg-empty small">{tx('Sem XP neste período.')}</p>}
          <div className="pg-hbars">
            {catList.map(([c, v]) => (
              <div key={c} className="pg-hbar" {...bind(`${tx(c)} · ${fmtNum(v)} XP`)}>
                <span className="pg-hbar-name">{tx(c)}</span>
                <div className="pg-hbar-track">
                  <div style={{ width: `${(v / catMax) * 100}%` }} />
                </div>
                <span className="pg-hbar-val">{fmtNum(v)}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="pg-card">
          <header>
            <h4>{tx('🎒 Agora')}</h4>
            <span>{tx('sua bolsa')}</span>
          </header>
          <div className="pg-now">
            <div>
              <small>{tx('🎟️ Tickets')}</small>
              <b>{fmtNum(g.tickets || 0)}</b>
            </div>
            <div>
              <small>{tx('🪙 Moedas')}</small>
              <b>{fmtNum(g.coins || 0)}</b>
            </div>
            <div>
              <small>{tx('💎 Diamantes')}</small>
              <b>{fmtNum(Number(readProfile().diamonds) || 0)}</b>
              <span className="pg-delta">{fmtNum(life.totals.diamonds)} {tx('ganhos ·')} {fmtNum(life.totals.diamondsSpent)} {tx('gastos')}</span>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

/* ====================== ⏱️ rotinas (as mesmas do Chefe Cérebro) ====================== */
function RotinasStats({ rid = 'all' }) {
  const { data, log } = useRotinas();
  const [chefe, setChefe] = useState(false);
  if (!data.routines.length) return null;
  return (
    <div className="pg-rotinas">
      <WorkPanel
        routines={data.routines}
        log={log}
        rid={rid}
        extra={
          <button type="button" className="pg-chefe-btn" onClick={() => (click(), setChefe(true))} title={tx('Todas as estatísticas do Chefe Cérebro')}>
            <ChefeSprite size={26} /> {tx('Chefe Cérebro')}
          </button>
        }
      />
      <section className="cs-card">
        <h4>{tx('Frequência')}</h4>
        <FreqCal routines={rid === 'all' ? data.routines : data.routines.filter((r) => r.id === rid)} log={log} click={() => click()} />
      </section>
      {chefe && <ChefeStats onClose={() => setChefe(false)} playSound={() => click()} />}
    </div>
  );
}

/* ====================== 🎓 certificados ====================== */
function Certificados() {
  const [rev, setRev] = useState(0);
  const [busy, setBusy] = useState('');
  useEffect(() => {
    const on = () => setTimeout(() => setRev((r) => r + 1), 80);
    window.addEventListener('orbe-cert-changed', on);
    window.addEventListener('orbe-cert-profile', on);
    return () => {
      window.removeEventListener('orbe-cert-changed', on);
      window.removeEventListener('orbe-cert-profile', on);
    };
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- rev: relê depois de editar
  const { skills, ctx } = useMemo(() => ({ skills: readProfile().skills || [], ctx: certContext() }), [rev]);
  const issued = skills.filter((s) => s.certificate && s.certificate.issuedAt).sort((a, b) => String(b.certificate.issuedAt).localeCompare(String(a.certificate.issuedAt)));
  const pending = skills.filter((s) => s.certificate && s.certificate.enabled && !s.certificate.issuedAt);
  const edit = (s) => {
    click();
    window.dispatchEvent(new CustomEvent('orbe-open-certificate', { detail: { skillId: s.id } }));
  };
  const down = async (s, kind) => {
    setBusy(`${s.id}:${kind}`);
    try {
      await downloadCert(s, ctx, kind);
    } finally {
      setBusy('');
    }
  };
  return (
    <div className="pg-certs">
      {issued.length ? (
        <div className="cert-list">
          {issued.map((s) => (
            <div key={s.id} className="cert-card">
              <div role="button" tabIndex={0} onClick={() => edit(s)} onKeyDown={(e) => e.key === 'Enter' && edit(s)} title={tx('Abrir e personalizar')}>
                <CertPreview skill={s} ctx={ctx} preview={false} />
              </div>
              <b>{s.title || s.name}</b>
              <small>
                {tx('Emitido em')} {new Date(s.certificate.issuedAt).toLocaleDateString(getLocale())} · {s.certificate.code}
              </small>
              <div className="cert-card-actions">
                <button type="button" className="cert-btn" disabled={Boolean(busy)} onClick={() => down(s, 'pdf')}>
                  {busy === `${s.id}:pdf` ? '⏳' : '📄'} PDF
                </button>
                <button type="button" className="cert-btn" disabled={Boolean(busy)} onClick={() => down(s, 'png')}>
                  {busy === `${s.id}:png` ? '⏳' : '🖼️'} {tx('Imagem')}
                </button>
                <button type="button" className="cert-btn" onClick={() => edit(s)}>
                  {tx('✏️ Editar')}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="cert-empty">
          <b>🎓</b>
          {tx('Nenhum certificado ainda. Na configuração de uma habilidade (⚙), ligue o')} <b style={{ display: 'inline', fontSize: 'inherit' }}>{tx('Certificado')}</b>{tx(': ao chegar no nível máximo ele é emitido sozinho — e você pode personalizar tudo.')}
        </div>
      )}
      {pending.length > 0 && (
        <div className="cert-pending">
          <h4>{tx('⏳ A caminho')}</h4>
          {pending.map((s) => {
            const pct = Math.min(100, Math.round(((Number(s.level) || 0) / (Number(s.maxLevel) || 10)) * 100));
            return (
              <div key={s.id} className="cert-prow">
                <span>
                  {s.title || s.name} {tx('· nível')} {s.level || 0}/{s.maxLevel || 10}
                </span>
                <div className="cert-bar">
                  <i style={{ width: `${pct}%` }} />
                </div>
                <button type="button" className="cert-btn" onClick={() => edit(s)}>
                  {tx('Prévia')}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ====================== janela ====================== */
export default function Progresso() {
  const kind = useProgressPanel();
  if (!kind) return null;
  const isAch = kind === 'conquistas';
  const isCert = kind === 'certificados';
  return (
    <div className="pg-root" role="dialog" aria-label={isCert ? tx('Certificados') : isAch ? tx('Conquistas') : tx('Estatísticas')} onPointerDown={(e) => e.target === e.currentTarget && setProgressPanel(null)}>
      <div className="pg-win">
        <header className="pg-top">
          <span className="pg-title">{isCert ? tx('🎓 Certificados') : isAch ? tx('🏆 Conquistas') : tx('📈 Estatísticas')}</span>
          <div className="pg-switch">
            <button type="button" className={isAch ? 'on' : ''} onClick={() => (click(), setProgressPanel('conquistas'))}>
              {tx('🏆 Conquistas')}
            </button>
            <button type="button" className={!isAch && !isCert ? 'on' : ''} onClick={() => (click(), setProgressPanel('estatisticas'))}>
              {tx('📈 Estatísticas')}
            </button>
            <button type="button" className={isCert ? 'on' : ''} onClick={() => (click(), setProgressPanel('certificados'))}>
              {tx('🎓 Certificados')}
            </button>
          </div>
          <button type="button" className="pg-close nr-window-close" title={tx('Fechar (Esc)')} aria-label={tx('Fechar')} onClick={() => setProgressPanel(null)}>
            ✕
          </button>
        </header>
        <div className="pg-body">{isCert ? <Certificados /> : isAch ? <Conquistas /> : <Estatisticas />}</div>
      </div>
    </div>
  );
}
