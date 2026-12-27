// =========================================================
// 📊 RELATÓRIO DOS HÁBITOS — semana, mês, ano ou tudo
// • Resumo: % cumprido, dias perfeitos (todas as categorias), check-ins,
//   XP e 💎 dos hábitos, melhor dia da semana.
// • Gráfico: % do dia (semana/mês) ou do mês (ano/tudo).
// • Por hábito: cumprido/planejado, %, melhor sequência no período,
//   total da meta (ex.: 64 copos), ❄️ usados, quantos foram ⚡ automáticos.
// • De onde vieram: à mão, missões, habilidades, tarefas, Pomodoro…
// • Mapa do período e CSV para abrir no Excel/Planilhas.
// =========================================================
import React, { useMemo, useState } from 'react';
import { parseDateKey } from '../../atualizacao2_0/TaskUpdate.js';
import { MONTHS, WD_SHORT, addDays, startOfWeek, todayKey } from './store.js';
import { MILESTONES, groupedHabits, habitDone, habitValue, isDayOff, offKind, OFF_MARK, isFrozen, isHeld, plannedOn, skippedOn } from './habits.js';
import Emo from '../../shared/Emo.jsx';
import { tx, getLocale } from '../../i18n/index.jsx';

const PERIODS = [
  ['week', 'Semana'],
  ['month', 'Mês'],
  ['year', 'Ano'],
  ['all', 'Tudo']
];
const SOURCES = [
  ['🎯', 'Missões'],
  ['⬆️', 'Habilidades'],
  ['✅', 'Tarefas'],
  ['🍅', 'Pomodoro'],
  ['🎴', 'Flashcards'],
  ['↳', 'Subcategorias']
];
const pad = (n) => String(n).padStart(2, '0');

function rangeOf(period, anchor, habits, weekStart) {
  const d = parseDateKey(anchor);
  if (period === 'week') {
    const a = startOfWeek(anchor, weekStart);
    return { from: a, to: addDays(a, 6) };
  }
  if (period === 'month') {
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    return { from: `${anchor.slice(0, 8)}01`, to: `${anchor.slice(0, 8)}${pad(last)}` };
  }
  if (period === 'year') return { from: `${d.getFullYear()}-01-01`, to: `${d.getFullYear()}-12-31` };
  let first = todayKey();
  habits.forEach((h) => {
    if (h.created && h.created < first) first = h.created;
    Object.keys(h.log || {}).forEach((k) => {
      if (k < first) first = k;
    });
  });
  return { from: first, to: todayKey() };
}
const daysBetween = (from, to) => {
  const out = [];
  for (let dk = from; dk <= to && out.length < 4000; dk = addDays(dk, 1)) out.push(dk);
  return out;
};

export default function HabitReport({ data, cursor, onClose }) {
  const ws = data.prefs.weekStart;
  const today = todayKey();
  const [period, setPeriod] = useState('month');
  const [anchor, setAnchor] = useState(cursor || today);
  const { from, to } = rangeOf(period, anchor, data.habits, ws);
  const days = useMemo(() => daysBetween(from, to), [from, to]);
  const past = days.filter((dk) => dk <= today);

  const step = (dir) => {
    const d = parseDateKey(anchor);
    if (period === 'week') setAnchor(addDays(anchor, dir * 7));
    else if (period === 'month') setAnchor(`${new Date(d.getFullYear(), d.getMonth() + dir, 1).getFullYear()}-${pad(new Date(d.getFullYear(), d.getMonth() + dir, 1).getMonth() + 1)}-01`);
    else if (period === 'year') setAnchor(`${d.getFullYear() + dir}-01-01`);
  };
  const label = (() => {
    const a = parseDateKey(from);
    const b = parseDateKey(to);
    if (period === 'week') return `${a.getDate()}/${a.getMonth() + 1} – ${b.getDate()}/${b.getMonth() + 1}/${b.getFullYear()}`;
    if (period === 'month') return `${tx(MONTHS[a.getMonth()])} ${a.getFullYear()}`;
    if (period === 'year') return String(a.getFullYear());
    return tx('Desde {v1}', { v1: a.toLocaleDateString(getLocale()) });
  })();

  const rep = useMemo(() => {
    const rows = groupedHabits(data.habits).map(({ h, depth }) => {
      let planned = 0;
      let done = 0;
      let total = 0;
      let frozen = 0;
      let off = 0;
      let auto = 0;
      let best = 0;
      let run = 0;
      past.forEach((dk) => {
        if (isFrozen(h, dk)) frozen += 1;
        if (isDayOff(h, dk)) off += 1;
        if (h.created && dk < h.created && !habitDone(h, dk)) return;
        const pl = plannedOn(h, dk);
        const dn = habitDone(h, dk);
        if (h.goal) total += habitValue(h, dk);
        if (dn && ((h.src || {})[dk] || []).length) auto += 1;
        if (pl || dn) {
          if (pl && !skippedOn(h, dk)) planned += 1; // folga e ❄️ não cobram
          if (dn) {
            done += 1;
            run += 1;
            best = Math.max(best, run);
          } else if (!isHeld(h, dk)) run = 0;
        }
      });
      if (h.mode === 'times') planned = Math.max(done, Math.round((past.length / 7) * (h.times || 1)));
      // "Feito x/y": y = todos os dias do hábito na semana/mês inteiros (o % é só do que já passou)
      const whole = period === 'week' || period === 'month';
      const span = days.filter((dk) => whole || !h.created || dk >= h.created);
      const goal = Math.max(done, h.mode === 'times' ? Math.round((span.length / 7) * (h.times || 1)) : span.filter((dk) => plannedOn(h, dk)).length);
      const rate = planned ? Math.min(100, Math.round((done / planned) * 100)) : 0;
      const awards = MILESTONES.filter((m) => {
        const at = (h.awards || {})[m.n];
        return at && at.slice(0, 10) >= from && at.slice(0, 10) <= to;
      });
      return { h, depth, planned, goal, done, rate, total, frozen, off, auto, best, awards };
    });
    const cats = data.habits.filter((h) => !h.parentId);
    // % de categorias cumpridas por dia
    const dayPct = (dk) => {
      const list = cats.filter((h) => plannedOn(h, dk) && !(h.created && dk < h.created));
      // dia só de folga/❄️, sem nada feito: fica em branco. Fez algo: conta o que foi feito de verdade
      if (!list.length || list.every((h) => skippedOn(h, dk))) return null;
      return list.filter((h) => habitDone(h, dk)).length / list.length;
    };
    const perfect = past.filter((dk) => dayPct(dk) === 1).length;
    const checkins = rows.reduce((s, r) => s + r.done, 0);
    const xp = data.habits.reduce((s, h) => s + Object.keys(h.xp || {}).filter((k) => k >= from && k <= to).length, 0);
    const bonusDays = Object.keys(data.habitBonus || {}).filter((k) => k >= from && k <= to).length;
    const pairGems = Object.entries(data.habitPairs || {}).filter(([k]) => k >= from && k <= to).reduce((s, [, v]) => s + (Number(v) || 0), 0);
    const gems = bonusDays * 5 + pairGems + rows.reduce((s, r) => s + r.awards.reduce((t, m) => t + m.gems, 0), 0);
    const plannedAll = rows.filter((r) => r.depth === 0).reduce((s, r) => s + r.planned, 0);
    const doneAll = rows.filter((r) => r.depth === 0).reduce((s, r) => s + Math.min(r.done, r.planned || r.done), 0);
    const byWd = [0, 0, 0, 0, 0, 0, 0];
    past.forEach((dk) => data.habits.forEach((h) => habitDone(h, dk) && (byWd[parseDateKey(dk).getDay()] += 1)));
    const bestWd = byWd.some(Boolean) ? byWd.indexOf(Math.max(...byWd)) : null;
    const src = {};
    let manual = 0;
    past.forEach((dk) =>
      data.habits.forEach((h) => {
        if (!habitDone(h, dk)) return;
        const list = (h.src || {})[dk] || [];
        if (!list.length) manual += 1;
        list.forEach((x) => {
          const k = SOURCES.find(([e]) => x.startsWith(e));
          const key = k ? k[1] : 'Outros';
          src[key] = (src[key] || 0) + 1;
        });
      })
    );
    // barras: por dia (semana/mês) ou por mês (ano/tudo)
    let bars;
    if (period === 'week' || period === 'month') bars = days.map((dk) => ({ k: dk, label: period === 'week' ? tx(WD_SHORT[parseDateKey(dk).getDay()]) : String(Number(dk.slice(8))), v: dk <= today ? dayPct(dk) : null }));
    else {
      const months = [...new Set(days.map((dk) => dk.slice(0, 7)))];
      bars = months.map((ym) => {
        const ds = past.filter((dk) => dk.startsWith(ym)).map(dayPct).filter((v) => v != null);
        return { k: ym, label: `${tx(MONTHS[Number(ym.slice(5)) - 1]).slice(0, 3)}${period === 'all' ? `/${ym.slice(2, 4)}` : ''}`, v: ds.length ? ds.reduce((s, v) => s + v, 0) / ds.length : null };
      });
    }
    return { rows, perfect, checkins, xp, gems, rate: plannedAll ? Math.round((doneAll / plannedAll) * 100) : 0, bestWd, manual, src, bars, dayPct };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, from, to, today, period]);

  const exportCsv = () => {
    const head = ['Dia', ...rep.rows.map((r) => `${r.depth ? '↳ ' : ''}${r.h.name}`)];
    const lines = past.map((dk) => [parseDateKey(dk).toLocaleDateString('pt-BR'), ...rep.rows.map((r) => (habitDone(r.h, dk) ? (r.h.goal ? habitValue(r.h, dk) : 1) : isFrozen(r.h, dk) ? '❄' : isDayOff(r.h, dk) ? OFF_MARK[offKind(r.h, dk)] : 0))]);
    const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const csv = `﻿${[head, ...lines].map((l) => l.map(q).join(';')).join('\r\n')}`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `habitos-${period}-${from}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const maxSrc = Math.max(1, rep.manual, ...Object.values(rep.src));
  return (
    <section className="og-card og-hreport">
      <div className="og-card-head">
        <h3>{tx('📊 Relatório dos hábitos')}</h3>
        <div className="og-seg og-hrep-periods">
          {PERIODS.map(([k, n]) => (
            <button key={k} type="button" className={period === k ? 'on' : ''} onClick={() => setPeriod(k)}>
              {tx(n)}
            </button>
          ))}
        </div>
        {period !== 'all' && (
          <div className="og-nav">
            <button type="button" onClick={() => step(-1)} aria-label={tx('Anterior')}>
              ‹
            </button>
            <button type="button" className="og-today" onClick={() => setAnchor(today)}>
              {tx('Hoje')}
            </button>
            <button type="button" onClick={() => step(1)} aria-label={tx('Próximo')}>
              ›
            </button>
          </div>
        )}
        <b className="og-hrep-label">{label}</b>
        <span className="og-gap" />
        <button type="button" className="og-btn" onClick={exportCsv} title={tx('Baixar o período em CSV')}>
          ⭳ CSV
        </button>
        {onClose && (
          <button type="button" className="og-x" onClick={onClose} aria-label={tx('Fechar relatório')}>
            ✕
          </button>
        )}
      </div>

      <div className="og-mcards og-hrep-cards">
        <div className="og-mcard pos">
          <small>{tx('Cumprido')}</small>
          <b>{rep.rate}%</b>
          <em className="good">{tx('das categorias planejadas')}</em>
        </div>
        <div className="og-mcard">
          <small>{tx('Dias perfeitos')}</small>
          <b>{rep.perfect}</b>
          <em>{tx('todas as categorias feitas')}</em>
        </div>
        <div className="og-mcard">
          <small>{tx('Check-ins')}</small>
          <b>{rep.checkins}</b>
          <em>{rep.bestWd != null ? tx('melhor dia: {v1}', { v1: tx(WD_SHORT[rep.bestWd]) }) : tx('sem marcações')}</em>
        </div>
        <div className="og-mcard">
          <small>{tx('Ganhos')}</small>
          <b>
            +{rep.xp} XP · +{rep.gems} 💎
          </b>
          <em>{tx('dos hábitos no período')}</em>
        </div>
      </div>

      <div className="og-hrep-chart">
        {rep.bars.map((b) => (
          <div key={b.k} className={`og-hrep-bar ${b.v == null ? 'empty' : ''} ${b.k === today || b.k === today.slice(0, 7) ? 'now' : ''}`} title={b.v == null ? b.label : `${b.label}: ${Math.round(b.v * 100)}%`}>
            <i style={{ height: `${b.v == null ? 0 : Math.max(3, b.v * 100)}%` }} className={b.v === 1 ? 'full' : ''} />
            <small>{rep.bars.length > 16 && Number(b.label) % 5 !== 0 && Number(b.label) !== 1 && !Number.isNaN(Number(b.label)) ? '' : b.label}</small>
          </div>
        ))}
      </div>

      <div className="og-hrep-grid">
        <div className="og-hrep-table">
          <div className="og-hrep-row head">
            <span>{tx('Hábito')}</span>
            <span title={tx('Feitos / dias do hábito no período inteiro')}>{tx('Feito')}</span>
            <span title={tx('Do que já passou (folga e ❄️ ficam fora da conta)')}>{tx('% até hoje')}</span>
            <span title={tx('Maior sequência no período')}>🔥</span>
            <span title={tx('Feitos automaticamente (missão, habilidade…)')}>⚡</span>
            <span title={tx('Dias congelados')}>❄️</span>
            <span title={tx('Dias de folga, férias e justificados')}>F</span>
          </div>
          {rep.rows.map((r) => (
            <div key={r.h.id} className={`og-hrep-row ${r.depth ? 'sub' : ''}`} style={{ '--c': r.h.color || '#12b886' }}>
              <span className="og-hrep-name">
                {r.depth ? '↳ ' : ''}
                <Emo value={r.h.emoji} /> {r.h.name}
                {r.h.goal ? <small>{` · ${r.total} ${r.h.unit || ''}`}</small> : null}
                {r.awards.length > 0 && <em>{r.awards.map((m) => m.icon).join('')}</em>}
              </span>
              <span>
                {r.done}/{r.goal}
              </span>
              <span className="og-hrep-rate">
                <i style={{ width: `${r.rate}%` }} />
                <b>{r.rate}%</b>
              </span>
              <span>{r.best}</span>
              <span>{r.auto}</span>
              <span>{r.frozen}</span>
              <span>{r.off}</span>
            </div>
          ))}
        </div>
        <div className="og-hrep-side">
          <h4>{tx('De onde vieram')}</h4>
          {[[tx('✋ À mão'), rep.manual], ...SOURCES.map(([e, n]) => [`${e} ${n}`, rep.src[n] || 0])].map(([n, v]) =>
            v ? (
              <div key={n} className="og-hrep-src">
                <span>{tx(n)}</span>
                <i style={{ width: `${(v / maxSrc) * 100}%` }} />
                <b>{tx(v)}</b>
              </div>
            ) : null
          )}
          {!rep.checkins && <p className="og-muted">{tx('Nenhuma marcação no período.')}</p>}
          {(period === 'year' || period === 'all') && (
            <>
              <h4>{tx('Mapa do período')}</h4>
              <div className="og-hrep-heat">
                {past.slice(-371).map((dk) => {
                  const v = rep.dayPct(dk);
                  return <i key={dk} title={`${parseDateKey(dk).toLocaleDateString(getLocale())}${v == null ? '' : ` · ${Math.round(v * 100)}%`}`} style={{ opacity: v == null ? 0.12 : 0.2 + v * 0.8 }} className={v ? 'on' : ''} />;
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
