// =========================================================
// 📝 HÁBITOS NA JANELA DE MISSÕES
// Os mesmos hábitos do Organizador (mesma cópia dos dados), em cartões
// no estilo das missões. Cada categoria (Estudos, Exercícios, Leitura…)
// mostra as subcategorias dela; cumprir uma sub marca a categoria.
// Cada missão diária pode ser ligada a um hábito (📝 no cartão da
// missão): concluir a missão marca o hábito sozinho.
// Recompensas: +1 XP por hábito · a cada 2 feitos: +1 💎 · todos os de hoje: +5 💎 ·
// sequência de 7/30/100/365 dias: 1/3/10/25 💎.
// =========================================================
import React, { useEffect } from 'react';
import { tx } from '../i18n/index.jsx';
import { useActiveProfileId } from '../shared/activeProfile.js';
import { bridgeActions } from '../shared/appBridge.js';
import { addDays, startOfWeek, todayKey, useOrganizer } from '../modes/organizador/store.js';
import { MILESTONES, habitFromNewMission, changeHabit, describeFreq, dueToday, groupedHabits, habitDone, habitOfMission, habitValue, isFrozen, linkMission, plannedOn, streakOf, weekCount } from '../modes/organizador/habits.js';
import { rewardText } from '../modes/organizador/HabitsBoard.jsx';

export function useHabitsToday() {
  const pid = useActiveProfileId();
  const [data, update] = useOrganizer(pid);
  const today = todayKey();
  const ws = data.prefs.weekStart;
  // o anel e o bônus contam as categorias (sub cumprida já marca a categoria)
  const list = data.habits.filter((h) => !h.parentId && dueToday(h, today, ws));
  return { pid, data, update, today, ws, list, done: list.filter((h) => habitDone(h, today)).length, bonus: Boolean((data.habitBonus || {})[today]) };
}

/** 📝 no cartão da missão: escolhe o hábito (categoria ou subcategoria) que ela completa */
export function HabitLink({ m }) {
  const pid = useActiveProfileId();
  const [data] = useOrganizer(pid);
  const cur = habitOfMission(data, m);
  const h = data.habits.find((x) => x.id === cur);
  return (
    <label className={`ms-hlink ${h ? 'on' : ''}`} title={h ? `Ao concluir, marca o hábito “${h.name}”` : tx('Ligar a um hábito ou criar um hábito com esta missão')} onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
      <span>{h ? `${h.emoji} ${h.name}` : '📝'}</span>
      <select
        value={cur || ''}
        onChange={(e) => {
          const v = e.target.value;
          if (v.startsWith('__new')) habitFromNewMission(pid, m, v.slice(6) || null);
          else linkMission(pid, m, v || null);
        }}
        aria-label={tx('Hábito ligado')}
      >
        <option value="">— {tx('Sem hábito')} —</option>
        <optgroup label={tx('Ligar a um hábito que já existe')}>
          {groupedHabits(data.habits).map(({ h: x, depth }) => (
            <option key={x.id} value={x.id}>
              {depth ? '   ↳ ' : ''}
              {x.emoji} {x.name}
            </option>
          ))}
        </optgroup>
        <optgroup label={tx('＋ Criar hábito com esta missão')}>
          <option value="__new:">＋ {tx('Como hábito solto')}</option>
          {data.habits
            .filter((x) => !x.parentId)
            .map((x) => (
              <option key={`n${x.id}`} value={`__new:${x.id}`}>
                ＋ {tx('Dentro de')} {x.emoji} {x.name}
              </option>
            ))}
        </optgroup>
      </select>
    </label>
  );
}

export default function MissionHabits({ playSound, burst, setToast }) {
  const { pid, data, update, today, ws, list, done, bonus } = useHabitsToday();
  const view = data.prefs.habitView === 'month' ? 'month' : 'week';
  const setView = (v) => update((x) => ({ ...x, prefs: { ...x.prefs, habitView: v } }));
  const days = (() => {
    if (view === 'week') return Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(today, ws), i));
    const d = new Date();
    const n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    return Array.from({ length: n }, (_, i) => `${today.slice(0, 8)}${String(i + 1).padStart(2, '0')}`);
  })();
  const kidsOf = (h) => data.habits.filter((x) => x.parentId === h.id);
  const top = data.habits.filter((h) => !h.parentId || !data.habits.some((p) => p.id === h.parentId));
  const todayTop = top.filter((h) => list.includes(h));
  const others = top.filter((h) => !list.includes(h));

  // marcado sozinho (missão, habilidade, tarefa…) enquanto a janela está aberta
  useEffect(() => {
    const on = (e) => {
      const d = e.detail || {};
      setToast({ kind: 'ok', text: `⚡ ${d.names.join(' + ')} ${tx('feito hoje')} (${d.src})${d.gems ? ` · +${d.gems} 💎` : ''}` });
    };
    window.addEventListener('orbe-habit-auto', on);
    return () => window.removeEventListener('orbe-habit-auto', on);
  }, [setToast]);

  const openOrg = () => {
    playSound && playSound('click');
    bridgeActions.openOrganizer && bridgeActions.openOrganizer('routine');
  };
  const hit = (h, el, minus = false) => {
    const atGoal = h.goal && habitValue(h, today) >= h.goal;
    const r = changeHabit(pid, h.id, today, minus ? { delta: -1 } : atGoal ? { set: 0 } : { delta: 1 });
    if (r.gems && el) burst(el, r.gems, Boolean(r.milestone));
    const t = rewardText(r, h.name);
    if (t) setToast({ kind: 'ok', text: t });
  };

  const card = (h) => {
    const isDone = habitDone(h, today);
    const v = habitValue(h, today);
    const st = streakOf(h, today, ws);
    const next = MILESTONES.find((m) => !(h.awards || {})[m.n]);
    const pct = h.goal ? Math.min(100, (v / h.goal) * 100) : isDone ? 100 : 0;
    const kids = kidsOf(h);
    const via = (h.src || {})[today] || [];
    return (
      <div key={h.id} className={`ms-card ms-habit ${isDone ? 'done' : ''}`} style={{ '--hc': h.color || '#12b886', '--hp': `${pct}%` }}>
        <div className="ms-card-top">
          <span className="ms-skill">
            {h.locked ? '🔒 ' : ''}
            {describeFreq(h)}
          </span>
          <span className="ms-hstreak" title={`${tx('Sequência')}: ${st.n} ${st.unit}`}>
            🔥 {st.n}
          </span>
        </div>
        <div className="ms-habit-main">
          <span className="ms-habit-emoji">{h.emoji}</span>
          <div>
            <p className="ms-text">{h.name}</p>
            {h.goal ? (
              <small className="ms-habit-goal">
                {v}/{h.goal} {h.unit}
              </small>
            ) : h.mode === 'times' ? (
              <small className="ms-habit-goal">
                {weekCount(h, today, ws)}/{h.times || 1} {tx('na semana')}
              </small>
            ) : null}
            {via.length > 0 && <small className="ms-habit-via">⚡ {via.join(' · ')}</small>}
          </div>
        </div>
        <div className="ms-habit-bar">
          <i />
        </div>
        <div className={`ms-habit-week ${view}`} style={{ '--n': days.length }}>
          {days.map((dk) => (
            <i key={dk} title={dk.split('-').reverse().slice(0, 2).join('/')} className={`${habitDone(h, dk) ? 'on' : ''} ${isFrozen(h, dk) ? 'fr' : ''} ${dk === today ? 'today' : ''} ${plannedOn(h, dk) ? '' : 'off'}`} />
          ))}
        </div>
        {kids.length > 0 && (
          <ul className="ms-habit-subs">
            {kids.map((k) => {
              const kd = habitDone(k, today);
              const kv = habitValue(k, today);
              return (
                <li key={k.id} className={kd ? 'on' : ''}>
                  <button type="button" onClick={(e) => hit(k, e.currentTarget)} title={kd ? tx('Desmarcar') : tx('Marcar (marca a categoria também)')}>
                    {kd ? '✓' : k.goal && kv ? kv : ''}
                  </button>
                  <span>
                    {k.emoji} {k.name}
                    {k.goal ? (
                      <small>
                        {' '}
                        {kv}/{k.goal} {k.unit}
                      </small>
                    ) : null}
                  </span>
                  <em title={tx('Sequência')}>🔥 {streakOf(k, today, ws).n}</em>
                </li>
              );
            })}
          </ul>
        )}
        {next && (
          <small className="ms-habit-next">
            {next.icon} {tx('Faltam {n} para {name}', { n: Math.max(0, next.n - st.n * (h.mode === 'times' ? 7 : 1)), name: next.name })} · +{next.gems} 💎
          </small>
        )}
        <div className="ms-habit-actions">
          {h.goal && v > 0 && !isDone && (
            <button type="button" className="ms-btn sm" onClick={(e) => hit(h, e.currentTarget, true)} title={tx('Tirar 1')}>
              −1
            </button>
          )}
          <button type="button" className={`ms-complete ${isDone ? 'is-done' : ''}`} onClick={(e) => hit(h, e.currentTarget)}>
            {isDone ? `✓ ${tx('Feito hoje')}` : h.goal ? `+1 ${h.unit || ''}`.trim() : tx('Marcar')}
          </button>
        </div>
      </div>
    );
  };

  return (
    <section className="ms-section" key="habitos">
      <header className="ms-section-head">
        <div>
          <h3>📝 {tx('Hábitos')}</h3>
          <p>{tx('Categorias e subcategorias. Ligue uma missão a um hábito pelo 📝 no cartão da missão: concluir a missão marca o hábito. Estudos se completa sozinho ao subir uma habilidade. A cada 2 hábitos feitos: +1 💎. Todos os de hoje: +5 💎.')}</p>
        </div>
        <div className="ms-habit-tools">
          <div className="ms-hview">
            <button type="button" className={view === 'week' ? 'on' : ''} onClick={() => setView('week')}>
              {tx('Semana')}
            </button>
            <button type="button" className={view === 'month' ? 'on' : ''} onClick={() => setView('month')}>
              {tx('Mês')}
            </button>
          </div>
          <button
            type="button"
            className="ms-btn"
            onClick={() => {
              try {
                sessionStorage.setItem('og-open-report', '1');
              } catch {
                /* ok */
              }
              window.dispatchEvent(new Event('og-habit-report'));
              openOrg();
            }}
            title={tx('Histórico e relatório: semana, mês, ano')}
          >
            📊 {tx('Relatório')}
          </button>
          <button type="button" className="ms-btn" onClick={openOrg} title={tx('Criar e editar hábitos, ver o mapa do ano')}>
            📅 {tx('Abrir no Organizador')}
          </button>
        </div>
      </header>

      {todayTop.length > 0 ? <div className="ms-grid">{todayTop.map(card)}</div> : <p className="ms-hint">{tx('Nenhum hábito para hoje. Bom descanso! 😌')}</p>}
      {list.length > 0 && (
        <div className={`ms-bonus ${bonus ? 'done' : ''}`}>
          <span className="ms-bonus-ico">{bonus ? '🎉' : '⭐'}</span>
          <div className="ms-bonus-body">
            <b>{bonus ? tx('Bônus dos hábitos resgatado: +5 💎') : tx('Bônus dos hábitos: faça todos os de hoje e ganhe +5 💎 (e +1 💎 a cada 2 feitos)')}</b>
            <div className="ms-bonus-steps">
              {list.map((h) => (
                <i key={h.id} className={habitDone(h, today) ? 'on' : ''} />
              ))}
            </div>
          </div>
          <small>
            {done}/{list.length}
          </small>
        </div>
      )}
      {others.length > 0 && (
        <p className="ms-hint">
          {tx('Fora de hoje')}: {others.map((h) => `${h.emoji} ${h.name}`).join(' · ')}
        </p>
      )}
    </section>
  );
}
