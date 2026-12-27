// =========================================================
// 📝 QUADRO DE HÁBITOS (Organizador → aba Hábitos)
// Mesmo formato de antes (semana em bolinhas), agora com:
// • meta com número (ex.: 8 copos) — cada clique soma 1, a bolinha enche;
// • "X vezes por semana" além de dias fixos;
// • habilidade (o XP vai para ela) e lembrete no horário;
// • ❄️ congelar um dia (botão direito, 2 por mês) sem quebrar a sequência;
// • folga num dia (F na bolinha): segura a sequência e ainda dá para marcar;
// • 🔥 sequência, 🏆 recorde, % dos últimos 30 dias, mapa do ano;
// • conquistas de 7/30/100/365 dias, a cada 2 feitos soma os 💎 deles (cada hábito tem o seu valor) e +5 💎 ao completar todos do dia.
// Os mesmos hábitos aparecem na janela de Missões (aba 📝 Hábitos).
// =========================================================
import React, { useEffect, useRef, useState } from 'react';
import EmojiTableButton from '../../shared/EmojiTableButton.jsx';
import { useAppData } from '../../shared/appBridge.js';
import { ask } from '../../shared/Dialog.jsx';
import { parseDateKey } from '../../atualizacao2_0/TaskUpdate.js';
import { ColorRow, DaysPick } from './Editors.jsx';
import { WD_SHORT, addDays, dowOf, startOfWeek, todayKey, uid } from './store.js';
import { readEstudos } from '../../estudos/estudos.js';
import { DEFAULT_HABIT_GEMS, MAX_HABIT_GEMS, MILESTONES, TRIGGERS, bestStreak, changeHabit, skillIdsOf, describeFreq, dueToday, freezesLeft, groupedHabits, habitDone, habitGems, habitValue, isDayOff, offKind, OFF_MARK, OFF_NAME, isFrozen, isHeld, plannedOn, rateOf, skippedOn, streakOf, toggleDayOff, toggleFreeze, weekCount, dropFolder, folderOf, inFolder, saveFolder } from './habits.js';
import { getRotinas } from '../../rotinas/rotinasStore.js';
import RtIcon from '../../rotinas/RtIcon.jsx';
import { reasonOf } from '../../rotinas/faltas.js';
import { HabitsFerias, HabitsJust } from './HabitsAway.jsx';
import Emo, { IconPickButton } from '../../shared/Emo.jsx';
import { tx, getLocale } from '../../i18n/index.jsx';

export function rewardText(r, name) {
  const parts = [];
  if (r.milestone) parts.push(tx('{v1} Sequência de {v2} em “{v3}”!', { v1: r.milestone.icon, v2: tx(r.milestone.name), v3: name }));
  if (r.allDone) parts.push(tx('🎉 Todos os hábitos de hoje!'));
  else if (r.pairs) parts.push(tx('✌️ Mais 2 hábitos feitos!'));
  if (r.gems) parts.push(`+${r.gems} 💎`);
  if (r.xp && !r.gems) parts.push(tx('✅ “{v1}” · +{v2} XP', { v1: name, v2: r.xp }));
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
  // 📁 pasta aberta: a lista mostra só os hábitos dela (o resumo do topo continua com todos)
  const folder = folderOf(data.habitFolders, p.habitFolder);
  const rows = groupedHabits(inFolder(data.habits, folder));
  const [folderEdit, setFolderEdit] = useState(null); // { id, name, emoji, picks, isNew }
  const openFolder = (id) => {
    setFolderEdit(null);
    update((x) => ({ ...x, prefs: { ...x.prefs, habitFolder: id } }));
  };
  const [edit, setEdit] = useState(null);
  const [open, setOpen] = useState(null); // hábito com o mapa aberto
  const [freezeMode, setFreezeMode] = useState(false); // ❄️ clique congela em vez de marcar
  const [offPick, setOffPick] = useState(null); // 'f' folga · 'fe' férias · 'j' justificativa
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
    if (habitDone(h, dk)) return flash(tx('Esse dia já foi feito: não precisa congelar.'));
    if (isDayOff(h, dk)) return flash(tx('Esse dia já é de {v1} ({v2}): a sequência está protegida.', { v1: tx(OFF_NAME[offKind(h, dk)]), v2: OFF_MARK[offKind(h, dk)] }));
    const was = isFrozen(h, dk);
    if (!toggleFreeze(pid, h.id, dk)) flash(tx('Você já usou os 2 ❄️ deste mês em “{name}”.', { name: h.name }));
    else flash(was ? tx('Dia descongelado em “{name}”.', { name: h.name }) : tx('❄️ Dia congelado: a sequência de “{name}” não quebra.', { name: h.name }));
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
  const weekPlanned = mains.reduce((n, h) => n + week.filter((dk) => dk <= today && plannedOn(h, dk) && !skippedOn(h, dk)).length, 0);
  const weekDone = mains.reduce((n, h) => n + week.filter((dk) => dk <= today && plannedOn(h, dk) && habitDone(h, dk)).length, 0);
  const weekPct = weekPlanned ? Math.round((weekDone / weekPlanned) * 100) : 0;
  const topStreak = mains.map((h) => ({ h, s: streakOf(h, today, p.weekStart) })).sort((a, b) => b.s.n - a.s.n)[0];
  const allPct = todayList.length ? (todayDone / todayList.length) * 100 : 0;
  // feito hoje e ainda sem par (falta mais um para pagar os 💎)
  const paidToday = (data.habitPaid || {})[today] || [];
  const waiting = data.habits.filter((h) => habitDone(h, today) && !paidToday.includes(h.id));
  const pairWait = waiting.length === 1 ? waiting[0] : null;
  const offDay = (dk) => {
    const h = data.habits.find((x) => isDayOff(x, dk));
    return h ? offKind(h, dk) : null;
  };
  const pickOff = (dk) => {
    const d = parseDateKey(dk).toLocaleDateString(getLocale(), { weekday: 'long', day: '2-digit', month: '2-digit' });
    flash(toggleDayOff(pid, dk) ? tx('Folga em {d}: as sequências estão seguras.', { d }) : tx('{d}: o dia voltou ao normal.', { d }));
  };
  const cheer = !todayList.length ? tx('Nada marcado para hoje.') : todayDone === todayList.length ? tx('Dia completo! 🎉') : offDay(today) ? tx('Dia de {v1}: marque só se quiser.', { v1: { f: tx('folga'), fe: tx('férias'), j: tx('justificativa') }[offDay(today)] }) : todayDone === 0 ? tx('Bora começar o dia?') : tx('Faltam {v1} para fechar o dia.', { v1: todayList.length - todayDone });
  const saveHabit = () => {
    const name = edit.name.trim();
    if (!name) return;
    const clean = { ...edit, name, goal: edit.useGoal ? Math.max(1, Number(edit.goal) || 1) : null, unit: edit.useGoal ? (edit.unit || '').trim() : '' };
    delete clean.useGoal;
    clean.gems = edit.gems === null || edit.gems === undefined || edit.gems === '' ? null : habitGems(edit);
    if (clean.time && typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
    delete clean.locked;
    clean.skillId = null; // agora é a lista skillIds
    if (clean.parentId === clean.id) clean.parentId = null;
    if (clean.parentId) clean.folders = []; // o sub-hábito acompanha a pasta do principal
    setHabits((l) => {
      const old = l.find((v) => v.id === edit.id);
      if (old) {
        // o que foi marcado enquanto o formulário estava aberto não volta atrás
        ['log', 'src', 'xp', 'manual', 'autoFrom', 'freeze', 'off', 'awards', 'best'].forEach((k) => delete clean[k]);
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
      const item = { ...clean, created: today, log: {}, off: { ...((l[0] || {}).off || {}) } };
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
      const seen = new Set(rows.map((x) => x.h.id)); // com uma pasta aberta, troca com o vizinho que aparece
      const sib = (v) => (v.parentId || null) === (me.parentId || null) && seen.has(v.id);
      let j = i + dir;
      while (j >= 0 && j < l.length && !sib(l[j])) j += dir;
      if (j < 0 || j >= l.length) return l;
      const c = [...l];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });
  const newHabit = (parentId = null) => {
    const parent = parentId ? data.habits.find((v) => v.id === parentId) : null;
    setEdit({ id: uid('h'), name: '', emoji: parent ? parent.emoji : '✨', color: parent ? parent.color : '#12b886', mode: 'days', days: [0, 1, 2, 3, 4, 5, 6], times: 3, useGoal: false, goal: 8, unit: '', gems: null, skillId: null, skillIds: parent ? skillIdsOf(parent) : [], time: '', parentId, triggers: [], folders: folder && !parentId ? [folder.id] : [] });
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
            <b>{tx('Hoje')}</b>
            <small>{cheer}</small>
          </span>
        </div>
        <div className="og-hsum-stat">
          <small>{tx('Esta semana')}</small>
          <b>{weekPct}%</b>
          <i className="og-hsum-bar">
            <em style={{ width: `${weekPct}%` }} />
          </i>
        </div>
        <div className="og-hsum-stat">
          <small>{tx('Maior sequência')}</small>
          <b>🔥 {topStreak ? topStreak.s.n : 0}</b>
          <em>{topStreak && topStreak.s.n ? <><Emo value={topStreak.h.emoji} /> {topStreak.h.name}</> : tx('marque hoje para começar')}</em>
        </div>
        <div className={`og-hsum-stat bonus ${bonusGot ? 'got' : ''}`}>
          <small>{tx('Bônus')}</small>
          <b>{bonusGot ? '+5 💎' : '💎'}</b>
          <em>{bonusGot ? tx('todos de hoje feitos!') : pairWait ? tx('{emoji} {name} espera um par', { emoji: pairWait.emoji, name: pairWait.name }) : tx('de 2 em 2: soma os 💎 · todos = +5')}</em>
        </div>
      </div>

      <div className="og-card-head og-htools">
        <div className="og-seg og-hview">
          <button type="button" className={view === 'week' ? 'on' : ''} onClick={() => setView('week')}>
            {tx('Semana')}
          </button>
          <button type="button" className={view === 'month' ? 'on' : ''} onClick={() => setView('month')}>
            {tx('Mês')}
          </button>
        </div>
        <button
          type="button"
          className={`og-btn og-freeze-btn ${freezeMode ? 'on' : ''}`}
          onClick={() => setFreezeMode((v) => !v)}
          title={tx('Congelar: protege a sequência num dia que não deu (2 por mês em cada hábito)')}
        >
          ❄️ {freezeMode ? tx('Congelando…') : tx('Congelar')}
        </button>
        <span className="og-gap" />
        <button type="button" className={`og-btn og-folga-btn ${offPick === 'f' ? 'on' : ''}`} onClick={() => setOffPick((v) => (v === 'f' ? null : 'f'))} aria-expanded={offPick === 'f'} title={tx('Folga: segura a sequência de todos os hábitos num dia, e ainda dá para marcar')}>
          <b className="og-folga-badge" aria-hidden="true">F</b> {tx('Folga')}
        </button>
        <button type="button" className={`og-btn og-folga-btn is-fe ${offPick === 'fe' ? 'on' : ''}`} onClick={() => setOffPick((v) => (v === 'fe' ? null : 'fe'))} aria-expanded={offPick === 'fe'} title={tx('Férias: vários dias de uma vez, sem quebrar a sequência')}>
          <b className="og-folga-badge is-fe" aria-hidden="true">{tx('FE')}</b> {tx('Férias')}
        </button>
        <button type="button" className={`og-btn og-folga-btn is-j ${offPick === 'j' ? 'on' : ''}`} onClick={() => setOffPick((v) => (v === 'j' ? null : 'j'))} aria-expanded={offPick === 'j'} title={tx('Justificativa: um dia que não deu, com o motivo, sem quebrar a sequência')}>
          <b className="og-folga-badge is-j" aria-hidden="true">J</b> {tx('Justificativa')}
        </button>
        {onReport && (
          <button type="button" className={`og-btn ${reportOpen ? 'on' : ''}`} onClick={onReport} title={tx('Histórico e relatório (semana, mês, ano)')}>
            {tx('📊 Relatório')}
          </button>
        )}
        <button type="button" className="og-btn primary" onClick={() => newHabit(null)}>
          {tx('＋ Hábito')}
        </button>
      </div>
      <div className="og-hfolders" role="group" aria-label={tx('Pastas de hábitos')}>
        <button type="button" className={!folder ? 'on' : ''} aria-pressed={!folder} onClick={() => openFolder(null)}>
          {tx('Todos')} <small>{mains.length}</small>
        </button>
        {data.habitFolders.map((f) => (
          <button key={f.id} type="button" className={folder === f ? 'on' : ''} aria-pressed={folder === f} onClick={() => openFolder(f.id)}>
            {f.emoji ? <Emo value={f.emoji} /> : <RtIcon name="folder" size={13} />} <span>{f.name}</span> <small>{mains.filter((h) => (h.folders || []).includes(f.id)).length}</small>
          </button>
        ))}
        {folder && (
          <button
            type="button"
            className="is-tool"
            aria-expanded={Boolean(folderEdit && !folderEdit.isNew)}
            onClick={() => setFolderEdit((v) => (v && !v.isNew ? null : { ...folder, picks: mains.filter((h) => (h.folders || []).includes(folder.id)).map((h) => h.id) }))}
            title={tx('Nome, ícone e hábitos da pasta “{name}”', { name: folder.name })}
          >
            <RtIcon name="activity" size={13} /> {tx('Editar pasta')}
          </button>
        )}
        <button type="button" className="is-tool" aria-expanded={Boolean(folderEdit && folderEdit.isNew)} onClick={() => setFolderEdit((v) => (v && v.isNew ? null : { id: uid('hf'), name: '', emoji: '', picks: [], isNew: true }))}>
          <RtIcon name="plus" size={13} /> {tx('Pasta')}
        </button>
      </div>
      {folderEdit && (
        <FolderForm
          key={folderEdit.id}
          value={folderEdit}
          onChange={setFolderEdit}
          habits={mains}
          onClose={() => setFolderEdit(null)}
          onSave={() => {
            update((x) => {
              const next = saveFolder(x, folderEdit);
              return { ...next, prefs: { ...next.prefs, habitFolder: folderEdit.id } };
            });
            setFolderEdit(null);
          }}
          onDelete={() => {
            update((x) => dropFolder(x, folderEdit.id));
            setFolderEdit(null);
            flash(tx('Pasta excluída. Os hábitos continuam em Todos.'));
          }}
        />
      )}
      {offPick === 'fe' && <HabitsFerias habits={data.habits} pid={pid} weekStart={p.weekStart} />}
      {offPick === 'j' && <HabitsJust habits={data.habits} pid={pid} />}
      {offPick === 'f' && (
        <div className="og-off-pick">
          <b>{tx('Adicionar folga no dia…')}</b>
          <div className="og-off-days">
            {cols.map((dk) => {
              const d = parseDateKey(dk);
              const on = offDay(dk);
              return (
                <button key={dk} type="button" className={on ? 'on' : ''} aria-pressed={Boolean(on)} disabled={!data.habits.length} onClick={() => pickOff(dk)} title={on ? tx('Tirar ({v1})', { v1: tx(OFF_NAME[on]) }) : tx('Pôr folga neste dia')}>
                  {view === 'week' ? `${tx(WD_SHORT[d.getDay()])} ${d.getDate()}` : d.getDate()}
                  {on && <i>{OFF_MARK[on]}</i>}
                </button>
              );
            })}
          </div>
          <small>{tx('O F aparece em todos os hábitos do dia e só segura a sequência 🔥: não conta como feito. Se fizer algum mesmo assim, é só marcar. Clique de novo para tirar.')}</small>
        </div>
      )}
      {freezeMode && (
        <p className="og-freeze-tip">
          ❄️ <b>{tx('Modo congelar:')}</b> {tx('clique num dia que')} <b>{tx('não deu')}</b> {tx('para proteger a sequência 🔥 (ela não zera). São 2 por mês em cada hábito. Clique de novo num dia congelado para desfazer.')}
        </p>
      )}

      {edit && (
        <HabitForm
          edit={edit}
          setEdit={setEdit}
          onSave={saveHabit}
          weekStart={p.weekStart}
          habits={data.habits}
          folders={data.habitFolders}
          exists={data.habits.some((v) => v.id === edit.id)}
          onDelete={async () => {
            const kids = data.habits.filter((v) => v.parentId === edit.id).length;
            if (!(await ask({ title: tx('Excluir “{v1}”?', { v1: edit.name || tx('hábito') }), message: tx('O histórico e a sequência dele somem junto.{v1}', { v1: kids ? tx(' As {kids} subcategorias viram hábitos soltos.', { kids }) : '' }), yes: tx('Excluir'), danger: true }))) return;
            setHabits((l) => l.filter((v) => v.id !== edit.id).map((v) => (v.parentId === edit.id ? { ...v, parentId: null } : v)));
            setEdit(null);
          }}
        />
      )}

      {!data.habits.length && !edit ? (
        <p className="og-muted">{tx('Crie hábitos (água, leitura, treino…) e marque cada dia. Eles também aparecem na janela de Missões. A sequência 🔥 rende 💎 em 7, 30, 100 e 365 dias.')}</p>
      ) : (
        data.habits.length > 0 && (
          <>
            {!rows.length && <p className="og-muted og-hf-empty">{tx('Nenhum hábito nesta pasta ainda. Clique em “Editar pasta” para escolher.')}</p>}
            <div className={`og-habits ${view}`} style={{ '--n': cols.length }}>
              <div className="og-hrow head">
                <span />
                {cols.map((dk) => {
                  const d = parseDateKey(dk);
                  return (
                    <span key={dk} className={dk === today ? 'today today-col' : ''}>
                      {view === 'week' ? tx(WD_SHORT[d.getDay()]) : tx(WD_SHORT[d.getDay()]).charAt(0)}
                      <b>{d.getDate()}</b>
                    </span>
                  );
                })}
                <span title={tx('Sequência atual')}>🔥</span>
                <span title={tx('Recorde')}>🏆</span>
                <span title={tx('Últimos 30 dias')}>30d</span>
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
                          <button type="button" onClick={() => move(h.id, -1)} aria-label={tx('Subir')}>
                            ▲
                          </button>
                          <button type="button" onClick={() => move(h.id, 1)} aria-label={tx('Descer')}>
                            ▼
                          </button>
                        </span>
                        {depth > 0 && <span className="og-hbranch" aria-hidden="true">↳</span>}
                        <button type="button" className="og-hlabel og-hlabel-v2" onClick={() => setEdit({ ...h, mode: h.mode || 'days', times: h.times || 3, useGoal: Boolean(h.goal), goal: h.goal || 8, unit: h.unit || '', time: h.time || '', triggers: h.triggers || [], parentId: h.parentId || null })} title={tx('Editar')}>
                          <span className="og-hemoji"><Emo value={h.emoji} /></span>
                          <span className="og-hlabel-txt">
                            <span className="og-hlabel-name">
                              {h.name}
                              {(h.triggers || []).length > 0 && <i title={tx('Completa sozinho: {v1}', { v1: TRIGGERS.filter(([k]) => h.triggers.includes(k)).map(([, n]) => n).join(', ') })}>⚡</i>}
                            </span>
                            <small>
                              {tx(describeFreq(h))}
                              {h.goal ? tx(' · meta {goal}{v2}', { goal: h.goal, v2: h.unit ? ` ${h.unit}` : '' }) : ''}
                              {h.time ? ` · ⏰ ${h.time}` : ''}
                              {habitGems(h) !== DEFAULT_HABIT_GEMS ? ` · 💎 ${habitGems(h)}` : ''}
                              {wc != null ? tx(' · {wc}/{v2} na semana', { wc, v2: h.times || 1 }) : ''}
                            </small>
                            {(() => {
                              const pl = week.filter((dk) => plannedOn(h, dk) && !skippedOn(h, dk)).length || 1;
                              const dn = week.filter((dk) => habitDone(h, dk)).length;
                              return (
                                <i className="og-hweekbar" title={tx('Semana: {dn}/{pl}', { dn, pl })}>
                                  <em style={{ width: `${Math.min(100, (dn / pl) * 100)}%` }} />
                                </i>
                              );
                            })()}
                          </span>
                        </button>
                        {depth === 0 && (
                          <button type="button" className="og-hsub-add" onClick={() => newHabit(h.id)} title={tx('Nova subcategoria dentro de “{name}”', { name: h.name })}>
                            ＋
                          </button>
                        )}
                      </span>
                      {cols.map((dk) => {
                        const planned = plannedOn(h, dk);
                        const done = habitDone(h, dk);
                        const v = habitValue(h, dk);
                        const frozen = isFrozen(h, dk);
                        const off = offKind(h, dk);
                        const mark = frozen ? '❄️' : done ? (((h.src || {})[dk] || []).length ? '⚡' : '✓') : h.goal && v > 0 ? v : '';
                        const future = dk > today;
                        const before = h.created && dk < h.created && !done;
                        if (!planned && !done) return <span key={dk} className={`og-hcell ${dk === today ? 'today-col' : ''}`}><i className="og-hoff" /></span>;
                        const pct = h.goal ? Math.min(100, (v / h.goal) * 100) : done ? 100 : 0;
                        return (
                          <span key={dk} className={`og-hcell ${dk === today ? 'today-col' : ''}`}>
                            <button
                              type="button"
                              className={`og-hdot ${freezeMode && !done ? 'can-freeze' : ''} ${done ? 'on' : ''} ${dk === today ? 'today' : ''} ${frozen ? 'frozen' : ''} ${off ? `folga is-${off}` : ''} ${before ? 'before' : ''} ${h.goal && v > 0 && !done ? 'part' : ''}`}
                              style={h.goal && !done && v > 0 ? { '--fill': `${pct}%` } : undefined}
                              disabled={future}
                              onClick={(e) => hit(h, dk, e)}
                              onContextMenu={(e) => rightClick(h, dk, e)}
                              title={tx('{v1}{v2}{v3}{v4}{v5}\nClique: {v6} · botão direito: {v7}❄️ congelar', { v1: parseDateKey(dk).toLocaleDateString(getLocale()), v2: h.goal ? ` · ${v}/${h.goal}${h.unit ? ` ${h.unit}` : ''}` : '', v3: frozen ? tx(' · congelado ❄️') : '', v4: off ? ` · ${OFF_NAME[off]}${off === 'j' ? `: ${reasonOf(h.off[dk]).name}` : ''} (${OFF_MARK[off]})` : '', v5: ((h.src || {})[dk] || []).length ? tx('\nFeito por: {v1}', { v1: (h.src || {})[dk].join(' · ') }) : '', v6: h.goal ? '+1' : tx('marcar'), v7: h.goal ? '−1 / ' : '' })}
                            >
                              {off ? (
                                <>
                                  <b className="og-folga-f">{OFF_MARK[off]}</b>
                                  {mark !== '' && <i className="og-folga-mark">{mark}</i>}
                                </>
                              ) : (
                                mark
                              )}
                            </button>
                          </span>
                        );
                      })}
                      <span className={`og-hstat og-hstreak ${st.n ? 'hot' : ''}`} title={tx('Sequência: {n} {unit}', { n: st.n, unit: st.unit })}>
                        {st.n}
                        {h.mode === 'times' && <small>{tx('sem')}</small>}
                      </span>
                      <span className="og-hstat dim">{bestStreak(h, today, p.weekStart)}</span>
                      <button type="button" className="og-hstat og-hmap-btn" onClick={() => setOpen(open === h.id ? null : h.id)} title={tx('Mapa do ano e conquistas')}>
                        {rateOf(h, today, p.weekStart)}%
                      </button>
                    </div>
                    {open === h.id && <HabitMap h={h} today={today} weekStart={p.weekStart} />}
                  </React.Fragment>
                );
              })}
            </div>
<div className="og-hlegend">
              <span><i className="og-hdot on" style={{ '--c': '#12b886' }}>✓</i> {tx('feito')}</span>
              <span><i className="og-hdot on" style={{ '--c': '#12b886' }}>⚡</i> {tx('feito sozinho (missão, tarefa…)')}</span>
              <span><i className="og-hdot part" style={{ '--c': '#12b886', '--fill': '50%' }} /> {tx('meta pela metade')}</span>
              <span><i className="og-hdot frozen" style={{ '--c': '#74c0fc' }}>❄️</i> {tx('congelado')}</span>
              <span><i className="og-hdot folga" style={{ '--c': '#12b886' }}><b className="og-folga-f">F</b></i> {tx('folga')}</span>
              <span><i className="og-hdot folga is-fe" style={{ '--c': '#12b886' }}><b className="og-folga-f">{tx('FE')}</b></i> {tx('férias')}</span>
              <span><i className="og-hdot folga is-j" style={{ '--c': '#12b886' }}><b className="og-folga-f">J</b></i> {tx('justificado')}</span>
              <span className="og-hlegend-tip">{tx('clique marca · botão direito ❄️ · % abre o mapa do ano · ＋ cria sub-hábito')}</span>
            </div>
          </>
        )
      )}
    </section>
  );
}

// 📁 nome, ícone e hábitos de uma pasta
function FolderForm({ value, onChange, habits, onSave, onDelete, onClose }) {
  const set = (patch) => onChange({ ...value, ...patch });
  const ok = value.name.trim();
  return (
    <div
      className="og-hf-form"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        } else if (e.key === 'Enter' && e.target.dataset.name && ok) onSave();
      }}
    >
      <div className="og-row">
        <IconPickButton className="og-emoji-btn og-emoji-now" value={value.emoji || '📁'} title={tx('Ícone da pasta')} onChange={(v) => set({ emoji: v })} />
        <input data-name="1" autoFocus={value.isNew} className="og-title-in" value={value.name} onChange={(e) => set({ name: e.target.value })} placeholder={tx('Nome da pasta. Ex.: Manhã, Saúde, Estudos…')} aria-label={tx('Nome da pasta')} maxLength={30} />
      </div>
      <small className="og-muted">{tx('Quais hábitos ficam nela? O mesmo hábito pode estar em mais de uma pasta.')}</small>
      <div className="og-skill-chips">
        {habits.map((h) => {
          const on = value.picks.includes(h.id);
          return (
            <button key={h.id} type="button" className={on ? 'on' : ''} aria-pressed={on} style={{ '--sc': h.color || 'var(--og-a)' }} onClick={() => set({ picks: flip(value.picks, h.id) })}>
              <Emo value={h.emoji} /> {h.name}
            </button>
          );
        })}
        {!habits.length && <small className="og-muted">{tx('Nenhum hábito criado ainda.')}</small>}
      </div>
      <div className="og-actions">
        {!value.isNew && (
          <button type="button" className="danger" onClick={onDelete} title={tx('Os hábitos não são apagados')}>
            {tx('Excluir pasta')}
          </button>
        )}
        <span className="og-gap" />
        <button type="button" onClick={onClose}>
          {tx('Cancelar')}
        </button>
        <button type="button" className="primary" disabled={!ok} onClick={onSave}>
          {tx('Salvar')}
        </button>
      </div>
    </div>
  );
}

const flip = (l, id) => ((l || []).includes(id) ? l.filter((x) => x !== id) : [...(l || []), id]);

// Escolher exatamente o que completa o hábito (habilidades, tarefas/listas ou decks)
function TriggerPick({ hint, empty, groups, value, whole = [], onToggle, onWhole, onSplit, onDrop, names = ['escolhida', 'escolhidas'] }) {
  const [q, setQ] = useState('');
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const s = q.trim().toLowerCase();
  const known = new Set(groups.flatMap((g) => [g.id, ...g.items.map((i) => i.id)]));
  const gone = [...value, ...whole].filter((id) => !known.has(id)); // escolhidos que foram apagados
  const shown = groups
    .map((g) => ({ ...g, items: s && !(g.title || '').toLowerCase().includes(s) ? g.items.filter((i) => String(i.label).toLowerCase().includes(s)) : g.items }))
    .filter((g) => g.items.length || (onWhole && !s));
  return (
    <div className="og-trig-pick">
      <small className="og-muted">{hint}</small>
      {(value.length > 0 || whole.length > 0) && (
        <small>
          <b>{tx('Vale:')} {[whole.length ? `${whole.length} ${tx(whole.length > 1 ? 'listas inteiras' : 'lista inteira')}` : '', value.length ? `${value.length} ${tx(value.length > 1 ? names[1] : names[0])}` : ''].filter(Boolean).join(' + ')}</b>
        </small>
      )}
      {total > 12 && <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx('Procurar…')} aria-label={tx('Procurar')} />}
      <div className="og-trig-list">
        {shown.map((g) => {
          const all = whole.includes(g.id);
          return (
            <div key={g.id} className="og-trig-group">
              {onWhole && (
                <label className="og-switch og-trig-list-name">
                  <input type="checkbox" checked={all} onChange={() => onWhole(g.id)} />
                  <b>📋 {g.title}</b> <small>{tx('lista inteira')}</small>
                </label>
              )}
              <div className="og-skill-chips">
                {g.items.map((i) => {
                  const on = all || value.includes(i.id);
                  return (
                    <button key={i.id} type="button" className={on ? 'on' : ''} aria-pressed={on} style={{ '--sc': i.color || 'var(--og-a)' }} onClick={() => (all ? onSplit(g, i.id) : onToggle(i.id))} title={all ? tx('{label} · clique para tirar só esta', { label: i.label }) : i.label}>
                      {on ? '✓ ' : '☐ '}
                      {i.label}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
        {!total && <small className="og-muted">{empty}</small>}
        {total > 0 && s && !shown.length && <small className="og-muted">{tx('Nada com esse nome.')}</small>}
      </div>
      {gone.length > 0 && (
        <small className="og-muted">
          {gone.length} {gone.length > 1 ? tx('escolhidos foram apagados') : tx('escolhido foi apagado')} {tx('do programa.')}{' '}
          <button type="button" className="og-link" onClick={() => onDrop(gone)}>
            {tx('Tirar')}
          </button>
        </small>
      )}
    </div>
  );
}

// 💎 quanto o hábito rende: ½ (padrão), 1, 2 ou um valor à escolha
function GemPick({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const ref = useRef(null);
  const now = value === null || value === undefined || value === '' ? null : value;
  const other = custom || (now !== null && now !== 1 && now !== 2);
  useEffect(() => {
    if (!open) return undefined;
    const down = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const key = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      e.preventDefault();
      setOpen(false);
    };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('keydown', key, true);
    };
  }, [open]);
  const pick = (v) => {
    setCustom(false);
    onChange(v);
    setOpen(false);
  };
  return (
    <span className="og-gem" ref={ref}>
      <button type="button" className={`og-btn og-gem-btn ${open ? 'on' : ''}`} onClick={() => setOpen((v) => !v)} aria-expanded={open} title={tx('Diamantes deste hábito (a cada 2 hábitos feitos no dia, soma os dois)')} aria-label={tx('Diamantes deste hábito: {v1}', { v1: now === null ? '½' : now })}>
        💎 {now === null ? '½' : now}
      </button>
      {open && (
        <span className="og-gem-pop">
          <span className="og-gem-opts">
            {[
              [null, '½'],
              [1, '1'],
              [2, '2']
            ].map(([v, n]) => (
              <button key={n} type="button" className={!other && now === v ? 'on' : ''} onClick={() => pick(v)}>
                {n}
              </button>
            ))}
            <button type="button" className={other ? 'on' : ''} onClick={() => setCustom(true)}>
              {tx('Escolher')}
            </button>
          </span>
          {other && (
            <input
              type="number"
              min={0}
              max={MAX_HABIT_GEMS}
              autoFocus
              value={now === null ? '' : now}
              placeholder={`0 a ${MAX_HABIT_GEMS}`}
              aria-label={tx('Quantos diamantes')}
              onChange={(e) => onChange(e.target.value === '' ? null : Math.max(0, Math.min(MAX_HABIT_GEMS, Math.round(Number(e.target.value)) || 0)))}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), setOpen(false))}
            />
          )}
          <small>{tx('A cada 2 hábitos feitos no dia, você ganha a soma dos 💎 dos dois.')}</small>
        </span>
      )}
    </span>
  );
}

function HabitForm({ edit, setEdit, onSave, onDelete, weekStart, exists, habits, folders = [] }) {
  const { skills, taskLists, decks } = useAppData();
  const set = (patch) => setEdit((h) => ({ ...h, ...patch }));
  const ok = edit.name.trim() && (edit.mode === 'times' || edit.days.length);
  return (
    <div className="og-habit-form" onKeyDown={(e) => e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type === 'text' && onSave()}>
      <div className="og-row">
        <IconPickButton className="og-emoji-btn og-emoji-now" value={edit.emoji} title={tx('Ícone do hábito')} onChange={(v) => set({ emoji: v })} />
        <input autoFocus className="og-title-in" value={edit.name} onChange={(e) => set({ name: e.target.value })} placeholder={edit.parentId ? tx('Ex.: Ler tirinha, Estudar Java, Correr…') : tx('Ex.: Beber água, Ler, Treinar, Meditar…')} maxLength={60} />
      </div>
      <div className="og-row og-habit-kind">
        <span className="og-lbl" style={{ margin: 0 }}>{tx('Tipo')}</span>
        <div className="og-seg">
          <button type="button" className={!edit.parentId ? 'on' : ''} onClick={() => set({ parentId: null })}>
            {tx('Hábito principal')}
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
            {tx('Sub-hábito')}
          </button>
        </div>
        <GemPick value={edit.gems} onChange={(v) => set({ gems: v })} />
        {edit.parentId && (
          <select className="og-skill-sel" style={{ flex: 1 }} value={edit.parentId} onChange={(e) => set({ parentId: e.target.value || null })} title={tx('Dentro de qual hábito')}>
            {habits
              .filter((v) => !v.parentId && v.id !== edit.id)
              .map((v) => (
                <option key={v.id} value={v.id}>
                  {tx('dentro de')} {v.emoji} {v.name}
                </option>
              ))}
          </select>
        )}
      </div>
      {edit.parentId && habits.some((v) => v.parentId === edit.id) && <p className="og-muted og-habit-warn">{tx('Os sub-hábitos de “')}{edit.name || tx('este hábito')}{tx('” vão virar hábitos principais.')}</p>}
      {folders.length > 0 && !edit.parentId && (
        <div className="og-row og-hf-pick">
          <span className="og-lbl" style={{ margin: 0 }}>{tx('Pastas')}</span>
          <div className="og-skill-chips">
            {folders.map((f) => {
              const on = (edit.folders || []).includes(f.id);
              return (
                <button key={f.id} type="button" className={on ? 'on' : ''} aria-pressed={on} style={{ '--sc': 'var(--og-a)' }} onClick={() => set({ folders: flip(edit.folders, f.id) })}>
                  {f.emoji ? <Emo value={f.emoji} /> : null} {f.name}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div className="og-hform-grid">
        <div>
          <span className="og-lbl">{tx('Quando')}</span>
          <div className="og-seg">
            <button type="button" className={edit.mode !== 'times' ? 'on' : ''} onClick={() => set({ mode: 'days' })}>
              {tx('Dias fixos')}
            </button>
            <button type="button" className={edit.mode === 'times' ? 'on' : ''} onClick={() => set({ mode: 'times' })}>
              {tx('X vezes por semana')}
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
          <span className="og-lbl">{tx('Meta do dia')}</span>
          <div className="og-seg">
            <button type="button" className={!edit.useGoal ? 'on' : ''} onClick={() => set({ useGoal: false })}>
              {tx('Fez / não fez')}
            </button>
            <button type="button" className={edit.useGoal ? 'on' : ''} onClick={() => set({ useGoal: true })}>
              {tx('Com número')}
            </button>
          </div>
          {edit.useGoal && (
            <div className="og-row og-goal-row">
              <input type="number" min={1} max={999} value={edit.goal} onChange={(e) => set({ goal: e.target.value })} />
              <input type="text" value={edit.unit} onChange={(e) => set({ unit: e.target.value })} placeholder={tx('copos, páginas, min…')} maxLength={14} />
            </div>
          )}
        </div>
        <div>
          <span className="og-lbl">{tx('Lembrete')}</span>
          <div className="og-row">
            <input type="time" value={edit.time || ''} onChange={(e) => set({ time: e.target.value })} />
            {edit.time && (
              <button type="button" className="og-link" onClick={() => set({ time: '' })}>
                {tx('sem lembrete')}
              </button>
            )}
          </div>
        </div>
      </div>
      <span className="og-lbl">{tx('⚡ Completa sozinho quando…')}</span>
      <div className="og-triggers">
        {TRIGGERS.map(([k, n]) => {
          const on = (edit.triggers || []).includes(k);
          return (
            <React.Fragment key={k}>
              <label className="og-switch">
                <input type="checkbox" checked={on} onChange={(e) => set({ triggers: e.target.checked ? [...(edit.triggers || []), k] : (edit.triggers || []).filter((x) => x !== k) })} />
                {tx(n)}
              </label>
              {/* habilidades já escolhidas continuam à vista: o XP do hábito vai para elas */}
              {k === 'skill' && (on || skillIdsOf(edit).length > 0) && (
                <TriggerPick
                  hint={on ? tx('Quais habilidades? Sem escolher, vale qualquer uma. O XP do hábito vai para as escolhidas.') : tx('O XP deste hábito vai para estas habilidades:')}
                  empty={tx('Nenhuma habilidade criada ainda.')}
                  groups={[{ id: 'sk', items: skills.map((sk) => ({ id: sk.id, label: sk.title, color: sk.color })) }]}
                  names={['habilidade', 'habilidades']}
                  value={skillIdsOf(edit)}
                  onToggle={(id) => setEdit((h) => ({ ...h, skillId: null, skillIds: flip(skillIdsOf(h), id) }))}
                  onDrop={(gone) => setEdit((h) => ({ ...h, skillId: null, skillIds: skillIdsOf(h).filter((x) => !gone.includes(x)) }))}
                />
              )}
              {k === 'task' && on && (
                <TriggerPick
                  hint={tx('Quais tarefas? Sem escolher, vale qualquer uma. Clique nas tarefas que você quer ou marque a lista inteira.')}
                  empty={tx('Nenhuma tarefa no Checklist ainda.')}
                  groups={taskLists.map((l) => ({
                    id: l.id,
                    title: l.title || tx('Lista'),
                    items: (l.tasks || []).filter((t) => t.isRecurring || !t.completed || (edit.onlyTasks || []).includes(t.id)).map((t) => ({ id: t.id, label: `${t.isRecurring ? '🔁 ' : ''}${t.title}` }))
                  }))}
                  value={edit.onlyTasks || []}
                  whole={edit.onlyLists || []}
                  onToggle={(id) => setEdit((h) => ({ ...h, onlyTasks: flip(h.onlyTasks, id) }))}
                  names={['tarefa', 'tarefas']}
                  onWhole={(id) => {
                    // a lista inteira já inclui as tarefas dela
                    const inside = ((taskLists.find((l) => l.id === id) || {}).tasks || []).map((t) => t.id);
                    setEdit((h) => ({ ...h, onlyLists: flip(h.onlyLists, id), onlyTasks: (h.onlyTasks || []).filter((t) => !inside.includes(t)) }));
                  }}
                  onSplit={(g, id) =>
                    // tirar uma tarefa da lista inteira: ficam escolhidas as outras
                    setEdit((h) => ({ ...h, onlyLists: (h.onlyLists || []).filter((x) => x !== g.id), onlyTasks: [...new Set([...(h.onlyTasks || []), ...(taskLists.find((l) => l.id === g.id)?.tasks || []).filter((t) => t.isRecurring || !t.completed).map((t) => t.id)])].filter((x) => x !== id) }))
                  }
                  onDrop={(gone) => setEdit((h) => ({ ...h, onlyTasks: (h.onlyTasks || []).filter((x) => !gone.includes(x)), onlyLists: (h.onlyLists || []).filter((x) => !gone.includes(x)) }))}
                />
              )}
              {k === 'book' && on && (
                <>
                  <div className="og-book-on">
                    <span>{tx('Conta quando:')}</span>
                    {[
                      ['read', 'Ler (avançar páginas)'],
                      ['finish', 'Terminar o livro']
                    ].map(([id, label]) => (
                      <button key={id} type="button" className={(edit.bookOn === 'finish' ? 'finish' : 'read') === id ? 'on' : ''} onClick={() => set({ bookOn: id })}>
                        {tx(label)}
                      </button>
                    ))}
                  </div>
                  <TriggerPick
                    hint={tx('Qual livro? Sem escolher, vale qualquer livro da Biblioteca.')}
                    empty={tx('Nenhum livro na Biblioteca ainda (botão de livro, atalho B).')}
                    groups={[{ id: 'bk', items: readEstudos().books.map((b) => ({ id: b.id, label: `📖 ${b.title}` })) }]}
                    names={['livro', 'livros']}
                    value={edit.onlyBooks || []}
                    onToggle={(id) => setEdit((x) => ({ ...x, onlyBooks: flip(x.onlyBooks, id) }))}
                    onDrop={(gone) => setEdit((x) => ({ ...x, onlyBooks: (x.onlyBooks || []).filter((y) => !gone.includes(y)) }))}
                  />
                </>
              )}
              {k === 'routine' && on && (
                <TriggerPick
                  hint={tx('Qual rotina? Sem escolher, vale concluir qualquer uma (no horário do fim ou no botão ✔ Concluir rotina).')}
                  empty={tx('Nenhuma rotina criada ainda (preview Rotinas, embaixo dos Hábitos).')}
                  groups={[{ id: 'rt', items: getRotinas().data.routines.map((x) => ({ id: x.id, label: `${x.emoji} ${x.name}` })) }]}
                  names={['rotina', 'rotinas']}
                  value={edit.onlyRoutines || []}
                  onToggle={(id) => setEdit((h) => ({ ...h, onlyRoutines: flip(h.onlyRoutines, id) }))}
                  onDrop={(gone) => setEdit((h) => ({ ...h, onlyRoutines: (h.onlyRoutines || []).filter((x) => !gone.includes(x)) }))}
                />
              )}
              {k === 'flashcards' && on && (
                <TriggerPick
                  hint={tx('Quais decks? Sem escolher, vale estudar qualquer um.')}
                  empty={tx('Nenhum deck de flashcards ainda.')}
                  groups={[{ id: 'dk', items: (decks || []).map((d) => ({ id: d.id, label: `${d.emoji || '🎴'} ${d.name}` })) }]}
                  names={['deck', 'decks']}
                  value={edit.onlyDecks || []}
                  onToggle={(id) => setEdit((h) => ({ ...h, onlyDecks: flip(h.onlyDecks, id) }))}
                  onDrop={(gone) => setEdit((h) => ({ ...h, onlyDecks: (h.onlyDecks || []).filter((x) => !gone.includes(x)) }))}
                />
              )}
            </React.Fragment>
          );
        })}
        <small className="og-muted">{tx('🎯 Missões: ligue cada missão a um hábito pelo 📝 no cartão da missão (janela de Missões).')}</small>
      </div>
      <span className="og-lbl">{tx('Cor')}</span>
      <ColorRow value={edit.color} onChange={(v) => set({ color: v || '#12b886' })} autoLabel={tx('Padrão')} />
      <div className="og-actions">
        {exists && (
          <button type="button" className="danger" onClick={onDelete}>
            {tx('Excluir hábito')}
          </button>
        )}
        <span className="og-gap" />
        <button type="button" onClick={() => setEdit(null)}>
          {tx('Cancelar')}
        </button>
        <button type="button" className="primary" onClick={onSave} disabled={!ok}>
          {tx('Salvar')}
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
              const fr = isHeld(h, dk);
              return <i key={dk} className={`${done ? 'on' : ''} ${part ? 'part' : ''} ${fr ? 'fr' : ''} ${dk > today ? 'fut' : ''} ${plannedOn(h, dk) ? '' : 'off'}`} title={`${parseDateKey(dk).toLocaleDateString(getLocale())}${done ? ' ✓' : isDayOff(h, dk) ? ` ${OFF_NAME[offKind(h, dk)]}` : fr ? ' ❄️' : ''}`} />;
            })}
          </div>
        ))}
      </div>
      <div className="og-hmap-side">
        <b>{total}</b>
        <small>{tx('dias cumpridos')}</small>
        <div className="og-awards">
          {MILESTONES.map((m) => {
            const got = (h.awards || {})[m.n];
            return (
              <span key={m.n} className={got ? 'got' : ''} title={got ? tx('Conquistado em {v1}', { v1: new Date(got).toLocaleDateString(getLocale()) }) : tx('Faltam {v1} dias', { v1: Math.max(0, m.n - streakOf(h, today, weekStart).n * (h.mode === 'times' ? 7 : 1)) })}>
                {m.icon} {tx(m.name)} <em>+{tx(m.gems)}💎</em>
              </span>
            );
          })}
        </div>
        <small>{tx('❄️ restantes este mês:')} {freezesLeft(h, today)}</small>
      </div>
    </div>
  );
}
