// =========================================================
// 📝 QUADRO DE HÁBITOS (Organizador → aba Hábitos)
// Mesmo formato de antes (semana em bolinhas), agora com:
// • meta com número (ex.: 8 copos) — cada clique soma 1, a bolinha enche;
// • "X vezes por semana" além de dias fixos;
// • habilidade (o XP vai para ela) e lembrete no horário;
// • ❄️ congelar um dia (botão direito, 2 por mês) sem quebrar a sequência;
// • 🔥 sequência, 🏆 recorde, % dos últimos 30 dias, mapa do ano;
// • conquistas de 7/30/100/365 dias, +1 💎 a cada 2 feitos e +5 💎 ao completar todos do dia.
// Os mesmos hábitos aparecem na janela de Missões (aba 📝 Hábitos).
// =========================================================
import React, { useState } from 'react';
import EmojiTableButton from '../../shared/EmojiTableButton.jsx';
import { useAppData } from '../../shared/appBridge.js';
import { ask } from '../../shared/Dialog.jsx';
import { parseDateKey } from '../../atualizacao2_0/TaskUpdate.js';
import { ColorRow, DaysPick } from './Editors.jsx';
import { WD_SHORT, addDays, dowOf, startOfWeek, todayKey, uid } from './store.js';
import { MILESTONES, TRIGGERS, bestStreak, changeHabit, skillIdsOf, describeFreq, dueToday, freezesLeft, groupedHabits, habitDone, habitValue, isFrozen, plannedOn, rateOf, streakOf, toggleFreeze, weekCount } from './habits.js';

export function rewardText(r, name) {
  const parts = [];
  if (r.milestone) parts.push(`${r.milestone.icon} Sequência de ${r.milestone.name} em “${name}”!`);
  if (r.allDone) parts.push('🎉 Todos os hábitos de hoje!');
  else if (r.pairs) parts.push('✌️ Mais 2 hábitos feitos!');
  if (r.gems) parts.push(`+${r.gems} 💎`);
  if (r.xp && !r.gems) parts.push(`✅ “${name}” · +${r.xp} XP`);
  return parts.join(' ');
}

export default function HabitsBoard({ data, update, pid, cursor, flash, onReport, reportOpen }) {
  const p = data.prefs;
  const ws = startOfWeek(cursor, p.weekStart);
  const week = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const today = todayKey();
  // visão: semana (padrão) ou o mês inteiro
  const view = p.habitView === 'month' ? 'month' : 'week';
  const monthDays = (() => {
    const d = parseDateKey(cursor);
    const n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    return Array.from({ length: n }, (_, i) => `${cursor.slice(0, 8)}${String(i + 1).padStart(2, '0')}`);
  })();
  const cols = view === 'month' ? monthDays : week;
  const setView = (v) => update((x) => ({ ...x, prefs: { ...x.prefs, habitView: v } }));
  const rows = groupedHabits(data.habits);
  const [edit, setEdit] = useState(null);
  const [open, setOpen] = useState(null); // hábito com o mapa aberto
  const [freezeMode, setFreezeMode] = useState(false); // ❄️ clique congela em vez de marcar
  const setHabits = (fn) => update((x) => ({ ...x, habits: fn(x.habits) }));

  // o anel e o bônus contam as categorias (a subcategoria cumprida já marca a categoria)
  const todayList = data.habits.filter((h) => !h.parentId && dueToday(h, today, p.weekStart));
  const todayDone = todayList.filter((h) => habitDone(h, today)).length;
  const bonusGot = Boolean((data.habitBonus || {})[today]);

  const hit = (h, dk, e) => {
    if (freezeMode) return freezeDay(h, dk);
    const r = changeHabit(pid, h.id, dk, { delta: e && e.shiftKey ? -1 : 1, ...(h.goal && habitValue(h, dk) >= h.goal && !(e && e.shiftKey) ? { set: 0 } : {}) });
    const t = rewardText(r, h.name);
    if (t) flash(t);
  };
  const freezeDay = (h, dk) => {
    if (habitDone(h, dk)) return flash('Esse dia já foi feito: não precisa congelar.');
    const was = isFrozen(h, dk);
    if (!toggleFreeze(pid, h.id, dk)) flash(`Você já usou os 2 ❄️ deste mês em “${h.name}”.`);
    else flash(was ? `Dia descongelado em “${h.name}”.` : `❄️ Dia congelado: a sequência de “${h.name}” não quebra.`);
    return undefined;
  };
  const rightClick = (h, dk, e) => {
    e.preventDefault();
    if (h.goal && habitValue(h, dk) > 0) {
      changeHabit(pid, h.id, dk, { delta: -1 });
      return;
    }
    freezeDay(h, dk);
  };
  // números do topo
  const mains = data.habits.filter((h) => !h.parentId);
  const weekPlanned = mains.reduce((n, h) => n + week.filter((dk) => dk <= today && plannedOn(h, dk)).length, 0);
  const weekDone = mains.reduce((n, h) => n + week.filter((dk) => dk <= today && plannedOn(h, dk) && (habitDone(h, dk) || isFrozen(h, dk))).length, 0);
  const weekPct = weekPlanned ? Math.round((weekDone / weekPlanned) * 100) : 0;
  const topStreak = mains.map((h) => ({ h, s: streakOf(h, today, p.weekStart) })).sort((a, b) => b.s.n - a.s.n)[0];
  const allPct = todayList.length ? (todayDone / todayList.length) * 100 : 0;
  const cheer = !todayList.length ? 'Nada marcado para hoje.' : todayDone === todayList.length ? 'Dia completo! 🎉' : todayDone === 0 ? 'Bora começar o dia?' : `Faltam ${todayList.length - todayDone} para fechar o dia.`;
  const saveHabit = () => {
    const name = edit.name.trim();
    if (!name) return;
    const clean = { ...edit, name, goal: edit.useGoal ? Math.max(1, Number(edit.goal) || 1) : null, unit: edit.useGoal ? (edit.unit || '').trim() : '' };
    delete clean.useGoal;
    if (clean.time && typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
    delete clean.locked;
    clean.skillId = null; // agora é a lista skillIds
    if (clean.parentId === clean.id) clean.parentId = null;
    setHabits((l) => {
      const old = l.find((v) => v.id === edit.id);
      if (old) {
        // virou sub-hábito sendo principal com subs: os subs dele viram principais
        let next = clean.parentId && !old.parentId ? l.map((v) => (v.parentId === old.id ? { ...v, parentId: null } : v)) : l;
        const merged = { ...old, ...clean };
        if ((old.parentId || null) === (clean.parentId || null)) return next.map((v) => (v.id === edit.id ? merged : v));
        // mudou de lugar: tira e põe no fim (principal) ou logo depois do novo principal e dos irmãos
        next = next.filter((v) => v.id !== edit.id);
        if (!clean.parentId) return [...next, merged];
        let at = next.findIndex((v) => v.id === clean.parentId);
        while (at + 1 < next.length && next[at + 1].parentId === clean.parentId) at += 1;
        return [...next.slice(0, at + 1), merged, ...next.slice(at + 1)];
      }
      // nova subcategoria entra logo depois da categoria (e das irmãs)
      const item = { ...clean, created: today, log: {} };
      if (!clean.parentId) return [...l, item];
      let at = l.findIndex((v) => v.id === clean.parentId);
      while (at + 1 < l.length && l[at + 1].parentId === clean.parentId) at += 1;
      return [...l.slice(0, at + 1), item, ...l.slice(at + 1)];
    });
    setEdit(null);
  };
  // sobe/desce entre as irmãs (categorias entre categorias, subs dentro da mesma categoria)
  const move = (id, dir) =>
    setHabits((l) => {
      const i = l.findIndex((v) => v.id === id);
      const me = l[i];
      const sib = (v) => (v.parentId || null) === (me.parentId || null);
      let j = i + dir;
      while (j >= 0 && j < l.length && !sib(l[j])) j += dir;
      if (j < 0 || j >= l.length) return l;
      const c = [...l];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });
  const newHabit = (parentId = null) => {
    const parent = parentId ? data.habits.find((v) => v.id === parentId) : null;
    setEdit({ id: uid('h'), name: '', emoji: parent ? parent.emoji : '✨', color: parent ? parent.color : '#12b886', mode: 'days', days: [0, 1, 2, 3, 4, 5, 6], times: 3, useGoal: false, goal: 8, unit: '', skillId: null, skillIds: parent ? skillIdsOf(parent) : [], time: '', parentId, triggers: [] });
  };

  return (
    <section className="og-card og-habits-card">
      {/* topo: o dia de hoje, a semana, a maior sequência e o ❄️ */}
      <div className="og-hsum">
        <div className="og-hsum-today" style={{ '--p': `${allPct}%` }}>
          <span className="og-hsum-ring">
            <b>
              {todayDone}/{todayList.length}
            </b>
          </span>
          <span>
            <b>Hoje</b>
            <small>{cheer}</small>
          </span>
        </div>
        <div className="og-hsum-stat">
          <small>Esta semana</small>
          <b>{weekPct}%</b>
          <i className="og-hsum-bar">
            <em style={{ width: `${weekPct}%` }} />
          </i>
        </div>
        <div className="og-hsum-stat">
          <small>Maior sequência</small>
          <b>🔥 {topStreak ? topStreak.s.n : 0}</b>
          <em>{topStreak && topStreak.s.n ? `${topStreak.h.emoji} ${topStreak.h.name}` : 'marque hoje para começar'}</em>
        </div>
        <div className={`og-hsum-stat bonus ${bonusGot ? 'got' : ''}`}>
          <small>Bônus</small>
          <b>{bonusGot ? '+5 💎' : '💎'}</b>
          <em>{bonusGot ? 'todos de hoje feitos!' : 'a cada 2 = +1 · todos = +5'}</em>
        </div>
      </div>

      <div className="og-card-head og-htools">
        <div className="og-seg og-hview">
          <button type="button" className={view === 'week' ? 'on' : ''} onClick={() => setView('week')}>
            Semana
          </button>
          <button type="button" className={view === 'month' ? 'on' : ''} onClick={() => setView('month')}>
            Mês
          </button>
        </div>
        <button
          type="button"
          className={`og-btn og-freeze-btn ${freezeMode ? 'on' : ''}`}
          onClick={() => setFreezeMode((v) => !v)}
          title="Congelar: protege a sequência num dia que não deu (2 por mês em cada hábito)"
        >
          ❄️ {freezeMode ? 'Congelando…' : 'Congelar'}
        </button>
        <span className="og-gap" />
        {onReport && (
          <button type="button" className={`og-btn ${reportOpen ? 'on' : ''}`} onClick={onReport} title="Histórico e relatório (semana, mês, ano)">
            📊 Relatório
          </button>
        )}
        <button type="button" className="og-btn primary" onClick={() => newHabit(null)}>
          ＋ Hábito
        </button>
      </div>
      {freezeMode && (
        <p className="og-freeze-tip">
          ❄️ <b>Modo congelar:</b> clique num dia que <b>não deu</b> para proteger a sequência 🔥 (ela não zera). São 2 por mês em cada hábito. Clique de novo num dia congelado para desfazer.
        </p>
      )}

      {edit && (
        <HabitForm
          edit={edit}
          setEdit={setEdit}
          onSave={saveHabit}
          weekStart={p.weekStart}
          habits={data.habits}
          exists={data.habits.some((v) => v.id === edit.id)}
          onDelete={async () => {
            const kids = data.habits.filter((v) => v.parentId === edit.id).length;
            if (!(await ask({ title: `Excluir “${edit.name || 'hábito'}”?`, message: `O histórico e a sequência dele somem junto.${kids ? ` As ${kids} subcategorias viram hábitos soltos.` : ''}`, yes: 'Excluir', danger: true }))) return;
            setHabits((l) => l.filter((v) => v.id !== edit.id).map((v) => (v.parentId === edit.id ? { ...v, parentId: null } : v)));
            setEdit(null);
          }}
        />
      )}

      {!data.habits.length && !edit ? (
        <p className="og-muted">Crie hábitos (água, leitura, treino…) e marque cada dia. Eles também aparecem na janela de Missões. A sequência 🔥 rende 💎 em 7, 30, 100 e 365 dias.</p>
      ) : (
        data.habits.length > 0 && (
          <>
            <div className={`og-habits ${view}`} style={{ '--n': cols.length }}>
              <div className="og-hrow head">
                <span />
                {cols.map((dk) => {
                  const d = parseDateKey(dk);
                  return (
                    <span key={dk} className={dk === today ? 'today today-col' : ''}>
                      {view === 'week' ? WD_SHORT[d.getDay()] : WD_SHORT[d.getDay()].charAt(0)}
                      <b>{d.getDate()}</b>
                    </span>
                  );
                })}
                <span title="Sequência atual">🔥</span>
                <span title="Recorde">🏆</span>
                <span title="Últimos 30 dias">30d</span>
              </div>
              {rows.map(({ h, depth }) => {
                const st = streakOf(h, today, p.weekStart);
                const wc = h.mode === 'times' ? weekCount(h, ws, p.weekStart) : null;
                const kids = depth === 0 ? data.habits.filter((v) => v.parentId === h.id).length : 0;
                return (
                  <React.Fragment key={h.id}>
                    <div className={`og-hrow ${depth ? 'sub' : 'cat'} ${kids ? 'has-kids' : ''}`} style={{ '--c': h.color || '#12b886' }}>
                      <span className="og-hname">
                        <span className="og-hmove">
                          <button type="button" onClick={() => move(h.id, -1)} aria-label="Subir">
                            ▲
                          </button>
                          <button type="button" onClick={() => move(h.id, 1)} aria-label="Descer">
                            ▼
                          </button>
                        </span>
                        {depth > 0 && <span className="og-hbranch" aria-hidden="true">↳</span>}
                        <button type="button" className="og-hlabel og-hlabel-v2" onClick={() => setEdit({ ...h, mode: h.mode || 'days', times: h.times || 3, useGoal: Boolean(h.goal), goal: h.goal || 8, unit: h.unit || '', time: h.time || '', triggers: h.triggers || [], parentId: h.parentId || null })} title="Editar">
                          <span className="og-hemoji">{h.emoji}</span>
                          <span className="og-hlabel-txt">
                            <span className="og-hlabel-name">
                              {h.name}
                              {(h.triggers || []).length > 0 && <i title={`Completa sozinho: ${TRIGGERS.filter(([k]) => h.triggers.includes(k)).map(([, n]) => n).join(', ')}`}>⚡</i>}
                            </span>
                            <small>
                              {describeFreq(h)}
                              {h.goal ? ` · meta ${h.goal}${h.unit ? ` ${h.unit}` : ''}` : ''}
                              {h.time ? ` · ⏰ ${h.time}` : ''}
                              {wc != null ? ` · ${wc}/${h.times || 1} na semana` : ''}
                            </small>
                            {(() => {
                              const pl = week.filter((dk) => plannedOn(h, dk)).length || 1;
                              const dn = week.filter((dk) => habitDone(h, dk) || isFrozen(h, dk)).length;
                              return (
                                <i className="og-hweekbar" title={`Semana: ${dn}/${pl}`}>
                                  <em style={{ width: `${Math.min(100, (dn / pl) * 100)}%` }} />
                                </i>
                              );
                            })()}
                          </span>
                        </button>
                        {depth === 0 && (
                          <button type="button" className="og-hsub-add" onClick={() => newHabit(h.id)} title={`Nova subcategoria dentro de “${h.name}”`}>
                            ＋
                          </button>
                        )}
                      </span>
                      {cols.map((dk) => {
                        const planned = plannedOn(h, dk);
                        const done = habitDone(h, dk);
                        const v = habitValue(h, dk);
                        const frozen = isFrozen(h, dk);
                        const future = dk > today;
                        const before = h.created && dk < h.created && !done;
                        if (!planned && !done) return <span key={dk} className={`og-hcell ${dk === today ? 'today-col' : ''}`}><i className="og-hoff" /></span>;
                        const pct = h.goal ? Math.min(100, (v / h.goal) * 100) : done ? 100 : 0;
                        return (
                          <span key={dk} className={`og-hcell ${dk === today ? 'today-col' : ''}`}>
                            <button
                              type="button"
                              className={`og-hdot ${freezeMode && !done ? 'can-freeze' : ''} ${done ? 'on' : ''} ${dk === today ? 'today' : ''} ${frozen ? 'frozen' : ''} ${before ? 'before' : ''} ${h.goal && v > 0 && !done ? 'part' : ''}`}
                              style={h.goal && !done && v > 0 ? { '--fill': `${pct}%` } : undefined}
                              disabled={future}
                              onClick={(e) => hit(h, dk, e)}
                              onContextMenu={(e) => rightClick(h, dk, e)}
                              title={`${parseDateKey(dk).toLocaleDateString('pt-BR')}${h.goal ? ` · ${v}/${h.goal}${h.unit ? ` ${h.unit}` : ''}` : ''}${frozen ? ' · congelado ❄️' : ''}${((h.src || {})[dk] || []).length ? `\nFeito por: ${(h.src || {})[dk].join(' · ')}` : ''}\nClique: ${h.goal ? '+1' : 'marcar'} · botão direito: ${h.goal ? '−1 / ' : ''}❄️ congelar`}
                            >
                              {frozen ? '❄️' : done ? (((h.src || {})[dk] || []).length ? '⚡' : '✓') : h.goal && v > 0 ? v : ''}
                            </button>
                          </span>
                        );
                      })}
                      <span className={`og-hstat og-hstreak ${st.n ? 'hot' : ''}`} title={`Sequência: ${st.n} ${st.unit}`}>
                        {st.n}
                        {h.mode === 'times' && <small>sem</small>}
                      </span>
                      <span className="og-hstat dim">{bestStreak(h, today, p.weekStart)}</span>
                      <button type="button" className="og-hstat og-hmap-btn" onClick={() => setOpen(open === h.id ? null : h.id)} title="Mapa do ano e conquistas">
                        {rateOf(h, today, p.weekStart)}%
                      </button>
                    </div>
                    {open === h.id && <HabitMap h={h} today={today} weekStart={p.weekStart} />}
                  </React.Fragment>
                );
              })}
            </div>
<div className="og-hlegend">
              <span><i className="og-hdot on" style={{ '--c': '#12b886' }}>✓</i> feito</span>
              <span><i className="og-hdot on" style={{ '--c': '#12b886' }}>⚡</i> feito sozinho (missão, tarefa…)</span>
              <span><i className="og-hdot part" style={{ '--c': '#12b886', '--fill': '50%' }} /> meta pela metade</span>
              <span><i className="og-hdot frozen" style={{ '--c': '#74c0fc' }}>❄️</i> congelado</span>
              <span className="og-hlegend-tip">clique marca · botão direito ❄️ · % abre o mapa do ano · ＋ cria sub-hábito</span>
            </div>
          </>
        )
      )}
    </section>
  );
}

function HabitForm({ edit, setEdit, onSave, onDelete, weekStart, exists, habits }) {
  const { skills } = useAppData();
  const set = (patch) => setEdit((h) => ({ ...h, ...patch }));
  const ok = edit.name.trim() && (edit.mode === 'times' || edit.days.length);
  return (
    <div className="og-habit-form" onKeyDown={(e) => e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type === 'text' && onSave()}>
      <div className="og-row">
        <EmojiTableButton className="og-emoji-btn" label={<span className="og-emoji-now">{edit.emoji}</span>} onPick={(v) => set({ emoji: v })} />
        <input autoFocus className="og-title-in" value={edit.name} onChange={(e) => set({ name: e.target.value })} placeholder={edit.parentId ? 'Ex.: Ler tirinha, Estudar Java, Correr…' : 'Ex.: Beber água, Ler, Treinar, Meditar…'} maxLength={60} />
      </div>
      <div className="og-row og-habit-kind">
        <span className="og-lbl" style={{ margin: 0 }}>Tipo</span>
        <div className="og-seg">
          <button type="button" className={!edit.parentId ? 'on' : ''} onClick={() => set({ parentId: null })}>
            Hábito principal
          </button>
          <button
            type="button"
            className={edit.parentId ? 'on' : ''}
            onClick={() => {
              const first = habits.find((v) => !v.parentId && v.id !== edit.id);
              if (first && !edit.parentId) set({ parentId: first.id });
            }}
            disabled={!habits.some((v) => !v.parentId && v.id !== edit.id)}
          >
            Sub-hábito
          </button>
        </div>
        {edit.parentId && (
          <select className="og-skill-sel" style={{ flex: 1 }} value={edit.parentId} onChange={(e) => set({ parentId: e.target.value || null })} title="Dentro de qual hábito">
            {habits
              .filter((v) => !v.parentId && v.id !== edit.id)
              .map((v) => (
                <option key={v.id} value={v.id}>
                  dentro de {v.emoji} {v.name}
                </option>
              ))}
          </select>
        )}
      </div>
      {edit.parentId && habits.some((v) => v.parentId === edit.id) && <p className="og-muted og-habit-warn">Os sub-hábitos de “{edit.name || 'este hábito'}” vão virar hábitos principais.</p>}
      <div className="og-hform-grid">
        <div>
          <span className="og-lbl">Quando</span>
          <div className="og-seg">
            <button type="button" className={edit.mode !== 'times' ? 'on' : ''} onClick={() => set({ mode: 'days' })}>
              Dias fixos
            </button>
            <button type="button" className={edit.mode === 'times' ? 'on' : ''} onClick={() => set({ mode: 'times' })}>
              X vezes por semana
            </button>
          </div>
          {edit.mode === 'times' ? (
            <div className="og-times-pick">
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <button key={n} type="button" className={edit.times === n ? 'on' : ''} onClick={() => set({ times: n })}>
                  {n}×
                </button>
              ))}
            </div>
          ) : (
            <DaysPick value={edit.days} onChange={(v) => set({ days: v })} weekStart={weekStart} />
          )}
        </div>
        <div>
          <span className="og-lbl">Meta do dia</span>
          <div className="og-seg">
            <button type="button" className={!edit.useGoal ? 'on' : ''} onClick={() => set({ useGoal: false })}>
              Fez / não fez
            </button>
            <button type="button" className={edit.useGoal ? 'on' : ''} onClick={() => set({ useGoal: true })}>
              Com número
            </button>
          </div>
          {edit.useGoal && (
            <div className="og-row og-goal-row">
              <input type="number" min={1} max={999} value={edit.goal} onChange={(e) => set({ goal: e.target.value })} />
              <input type="text" value={edit.unit} onChange={(e) => set({ unit: e.target.value })} placeholder="copos, páginas, min…" maxLength={14} />
            </div>
          )}
        </div>
        <div>
          <span className="og-lbl">Habilidades (o XP vai para elas)</span>
          <div className="og-skill-chips">
            {skills.map((sk) => {
              const on = skillIdsOf(edit).includes(sk.id);
              return (
                <button
                  key={sk.id}
                  type="button"
                  className={on ? 'on' : ''}
                  style={{ '--sc': sk.color || '#7950f2' }}
                  onClick={() =>
                    // a partir do estado mais novo: cliques rápidos não se atropelam
                    setEdit((h) => {
                      const cur = skillIdsOf(h);
                      return { ...h, skillId: null, skillIds: cur.includes(sk.id) ? cur.filter((x) => x !== sk.id) : [...cur, sk.id] };
                    })
                  }
                >
                  {on ? '✓ ' : ''}
                  {sk.title}
                </button>
              );
            })}
            {!skills.length && <small className="og-muted">Nenhuma habilidade criada ainda.</small>}
          </div>
        </div>
        <div>
          <span className="og-lbl">Lembrete</span>
          <div className="og-row">
            <input type="time" value={edit.time || ''} onChange={(e) => set({ time: e.target.value })} />
            {edit.time && (
              <button type="button" className="og-link" onClick={() => set({ time: '' })}>
                sem lembrete
              </button>
            )}
          </div>
        </div>
      </div>
      <span className="og-lbl">⚡ Completa sozinho quando…</span>
      <div className="og-triggers">
        {TRIGGERS.map(([k, n]) => (
          <label key={k} className="og-switch">
            <input type="checkbox" checked={(edit.triggers || []).includes(k)} onChange={(e) => set({ triggers: e.target.checked ? [...(edit.triggers || []), k] : (edit.triggers || []).filter((x) => x !== k) })} />
            {n}
            {k === 'skill' && skillIdsOf(edit).length ? ` (só ${skillIdsOf(edit).length > 1 ? 'as habilidades escolhidas' : 'a habilidade escolhida'})` : ''}
          </label>
        ))}
        <small className="og-muted">🎯 Missões: ligue cada missão a um hábito pelo 📝 no cartão da missão (janela de Missões).</small>
      </div>
      <span className="og-lbl">Cor</span>
      <ColorRow value={edit.color} onChange={(v) => set({ color: v || '#12b886' })} autoLabel="Padrão" />
      <div className="og-actions">
        {exists && (
          <button type="button" className="danger" onClick={onDelete}>
            Excluir hábito
          </button>
        )}
        <span className="og-gap" />
        <button type="button" onClick={() => setEdit(null)}>
          Cancelar
        </button>
        <button type="button" className="primary" onClick={onSave} disabled={!ok}>
          Salvar
        </button>
      </div>
    </div>
  );
}

// mapa do ano (26 semanas) + conquistas
function HabitMap({ h, today, weekStart }) {
  const end = startOfWeek(today, weekStart);
  const start = addDays(end, -25 * 7);
  const cols = Array.from({ length: 26 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)));
  const total = Object.keys(h.log || {}).filter((dk) => habitDone(h, dk)).length;
  return (
    <div className="og-hmap" style={{ '--c': h.color || '#12b886' }}>
      <div className="og-hmap-grid">
        {cols.map((col, i) => (
          <div key={i} className="og-hmap-col">
            {col.map((dk) => {
              const done = habitDone(h, dk);
              const part = h.goal && !done && habitValue(h, dk) > 0;
              const fr = isFrozen(h, dk);
              return <i key={dk} className={`${done ? 'on' : ''} ${part ? 'part' : ''} ${fr ? 'fr' : ''} ${dk > today ? 'fut' : ''} ${plannedOn(h, dk) ? '' : 'off'}`} title={`${parseDateKey(dk).toLocaleDateString('pt-BR')}${done ? ' ✓' : fr ? ' ❄️' : ''}`} />;
            })}
          </div>
        ))}
      </div>
      <div className="og-hmap-side">
        <b>{total}</b>
        <small>dias cumpridos</small>
        <div className="og-awards">
          {MILESTONES.map((m) => {
            const got = (h.awards || {})[m.n];
            return (
              <span key={m.n} className={got ? 'got' : ''} title={got ? `Conquistado em ${new Date(got).toLocaleDateString('pt-BR')}` : `Faltam ${Math.max(0, m.n - streakOf(h, today, weekStart).n * (h.mode === 'times' ? 7 : 1))} dias`}>
                {m.icon} {m.name} <em>+{m.gems}💎</em>
              </span>
            );
          })}
        </div>
        <small>❄️ restantes este mês: {freezesLeft(h, today)}</small>
      </div>
    </div>
  );
}
