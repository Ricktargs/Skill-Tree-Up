// =========================================================
// ✏️ EDITOR DE MISSÕES (novo)
// 📅 Diárias: mini missões de cada habilidade — escrever, priorizar,
//    apagar, descritivo (i) e 🎲 chances de diamantes de cada uma.
// 🏔️ Marcos: criar, editar, chances, reorganizar.
// =========================================================
import React, { useEffect, useMemo, useState } from 'react';
import { tx } from './i18n/index.jsx';
import MissionInfo from './shared/MissionInfo.jsx';
import useDragReorder from './shared/useDragReorder.js';
import { DAILY_DEFAULT_ODDS, DAILY_PRESETS, MILESTONE_DEFAULT_ODDS, oddsRange, sameOdds } from './shared/missionOdds.js';
import OddsEditor, { OddsBar, oddsSummary } from './missions/OddsEditor.jsx';
import { FloatingEmojis, MilestoneEditor } from './missions/MissionsPanel.jsx';
import './missions/Missions.css';

const FLOAT = ['✏️', '📜', '🎲', '💎', '⭐', '🏔️', '✨'];
const hueOf = (s) => {
  let h = 0;
  for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
};

function OddsChip({ odds, fallback, onClick, open }) {
  return (
    <button
      type="button"
      className={`me-odds-chip ${odds ? 'custom' : ''}`}
      onClick={onClick}
      title={`${odds ? tx('Chances personalizadas') : tx('Chances padrão')}: ${oddsSummary(odds, fallback)}`}
      aria-expanded={open}
    >
      🎲 <OddsBar odds={odds} fallback={fallback} compact /> {oddsRange(odds, fallback)} 💎
    </button>
  );
}

function MiniRow({ skill, text, index, prio, onTogglePrio, onRename, onInfo, onOdds, onDelete, playSound }) {
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState(text);
  const [oddsOpen, setOddsOpen] = useState(false);
  const [delAsk, setDelAsk] = useState(false);
  const odds = skill.miniMissionOdds ? skill.miniMissionOdds[String(text).trim()] : null;
  const click = () => playSound && playSound('click');
  useEffect(() => {
    if (!delAsk) return undefined;
    const t = setTimeout(() => setDelAsk(false), 3500);
    return () => clearTimeout(t);
  }, [delAsk]);
  const commit = () => {
    const v = draft.trim();
    if (v && v !== text) onRename(v);
    setEdit(false);
  };
  return (
    <div className={`me-row ${prio ? 'prio' : ''} ${oddsOpen ? 'open' : ''}`}>
      <div className="me-row-main">
        <button type="button" className={`me-icon ${prio ? 'on' : ''}`} onClick={() => (click(), onTogglePrio())} title={prio ? tx('Priorizada: aparece todos os dias') : tx('Priorizar: aparecer todos os dias')}>
          {prio ? '★' : '☆'}
        </button>
        {edit ? (
          <input
            className="ms-input me-row-input"
            value={draft}
            autoFocus
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit();
              if (e.key === 'Escape') {
                e.stopPropagation();
                setDraft(text);
                setEdit(false);
              }
            }}
          />
        ) : (
          <span className="me-row-text" onClick={() => (setDraft(text), setEdit(true))} title={tx('Clique para editar o texto')}>
            {text}
          </span>
        )}
        <OddsChip odds={odds} fallback={DAILY_DEFAULT_ODDS} open={oddsOpen} onClick={() => (click(), setOddsOpen((v) => !v))} />
        <MissionInfo skill={skill} text={text} onSave={onInfo} playSound={playSound} />
        <button type="button" className={`me-icon ${delAsk ? 'danger' : ''}`} title={delAsk ? tx('Clique de novo para apagar') : tx('Apagar mini missão')} onClick={() => (click(), delAsk ? onDelete(index) : setDelAsk(true))}>
          {delAsk ? '⚠️' : '🗑'}
        </button>
      </div>
      {oddsOpen && (
        <OddsEditor
          value={odds}
          fallback={DAILY_DEFAULT_ODDS}
          presets={DAILY_PRESETS}
          isCustom={!!odds}
          playSound={playSound}
          onCancel={() => setOddsOpen(false)}
          onReset={() => (onOdds(null), setOddsOpen(false))}
          onSave={(o) => {
            onOdds(sameOdds(o, DAILY_DEFAULT_ODDS) ? null : o);
            setOddsOpen(false);
          }}
        />
      )}
    </div>
  );
}

function AddMini({ onAdd, playSound }) {
  const [v, setV] = useState('');
  const add = () => {
    const t = v.trim();
    if (!t) return;
    onAdd(t);
    playSound && playSound('click');
    setV('');
  };
  return (
    <div className="me-add">
      <input className="ms-input" value={v} placeholder={tx('Nova mini missão…')} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
      <button type="button" className="ms-btn sm" disabled={!v.trim()} onClick={add}>
        ➕ {tx('Adicionar')}
      </button>
    </div>
  );
}

function MileRow({ m, drag, onEdit, onDelete, playSound }) {
  const [delAsk, setDelAsk] = useState(false);
  const click = () => playSound && playSound('click');
  useEffect(() => {
    if (!delAsk) return undefined;
    const t = setTimeout(() => setDelAsk(false), 3500);
    return () => clearTimeout(t);
  }, [delAsk]);
  const d = drag.item(m.id);
  return (
    <div {...d} className={`ms-card me-row ${d.className}`}>
      <div className="me-mile-row">
        <span className="ms-grip" style={{ opacity: 0.8 }}>
          ⠿
        </span>
        <span className="ms-done-emoji">{m.emoji}</span>
        <div>
          <b>{m.title}</b>
          <small>
            {m.repeat ? `${tx('Diário')} · ` : ''}
            {m.completed ? `${m.repeat ? '✓' : '🏆'} ${m.repeat ? tx('Feito hoje') : tx('Conquistado')} · +${m.rewardDiamonds} 💎` : `${tx('Vale')} +${m.rewardDiamonds} 💎 · 🎲 ${oddsSummary(m.odds, MILESTONE_DEFAULT_ODDS)}`}
          </small>
        </div>
        {m.odds && <span className="od-tag">{tx('personalizado')}</span>}
        <button type="button" className="me-icon" title={tx('Editar')} onClick={() => (click(), onEdit())}>
          ✏️
        </button>
        <button type="button" className={`me-icon ${delAsk ? 'danger' : ''}`} title={delAsk ? tx('Clique de novo para apagar') : tx('Apagar')} onClick={() => (click(), delAsk ? onDelete() : setDelAsk(true))}>
          {delAsk ? '⚠️' : '🗑'}
        </button>
      </div>
    </div>
  );
}

export function EditMissionsModal({
  isOpen,
  onClose,
  initialTab = 'daily',
  skills = [],
  dailyMissionsQuota,
  setDailyMissionsQuota,
  prioritizedMissions = [],
  togglePrioritizeMission,
  updateMiniMissionText,
  setMiniMissionInfo,
  setMiniMissionOdds,
  addMiniMissionToSkill,
  deleteMiniMissionFromSkill,
  milestones = [],
  addMilestone,
  updateMilestone,
  deleteMilestone,
  reorderMilestones,
  playSound
}) {
  const [tab, setTab] = useState(initialTab);
  const [q, setQ] = useState('');
  const [openSkills, setOpenSkills] = useState({});
  const [editing, setEditing] = useState(null);
  const drag = useDragReorder((a, b) => reorderMilestones && reorderMilestones(a, b), { disabled: !!editing });

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setEditing(null);
    }
  }, [isOpen, initialTab]);

  const term = q.trim().toLowerCase();
  const groups = useMemo(
    () =>
      skills
        .map((s) => {
          const list = (s.miniMissions || []).map((t, i) => ({ t, i })).filter((x) => x.t && x.t.trim());
          const name = s.title || s.name || '';
          const shown = term ? list.filter((x) => x.t.toLowerCase().includes(term) || name.toLowerCase().includes(term)) : list;
          return { s, name, list, shown };
        })
        .filter((g) => (term ? g.shown.length > 0 || g.name.toLowerCase().includes(term) : true)),
    [skills, term]
  );

  if (!isOpen) return null;

  const click = () => playSound && playSound('click');
  const close = () => (click(), onClose());
  const total = groups.reduce((n, g) => n + g.list.length, 0);
  const customCount = skills.reduce((n, s) => n + Object.keys(s.miniMissionOdds || {}).length, 0);
  const prioCount = (prioritizedMissions || []).length;
  const isPrio = (sid, t) => {
    const k1 = `${sid}___${t.trim()}`;
    const k2 = `${sid}_${t.trim()}`;
    return (prioritizedMissions || []).some((k) => k === k1 || k === k2);
  };
  const isOpenGroup = (g) => (term ? true : openSkills[g.s.id] !== undefined ? openSkills[g.s.id] : g.list.length > 0 && groups.length <= 6);
  const isDaily = tab === 'daily';

  return (
    <div className="modal-backdrop high-z-backdrop ms-backdrop" onClick={close}>
      <div className={`me-window ${isDaily ? 'tab-daily' : 'tab-marcos'}`} role="dialog" aria-label={tx('Editor de missões')} onClick={(e) => e.stopPropagation()}>
        <FloatingEmojis set={FLOAT} count={12} />
        <button type="button" className="dh-close ms-close" onClick={close} title={tx('Fechar (Esc)')}>
          ✕
        </button>

        <div className="me-head">
          <span className="me-head-ico">✏️</span>
          <div>
            <h2>{tx('Editor de missões')}</h2>
            <p>
              {isDaily
                ? tx('{n} mini missões · {p} priorizadas · {c} com chances personalizadas', { n: total, p: prioCount, c: customCount })
                : tx('{n} marcos · arraste para reorganizar', { n: milestones.length })}
            </p>
          </div>
        </div>

        <div className="ms-tabs" role="tablist">
          <span className="ms-tabs-pill" style={{ transform: isDaily ? 'translateX(0)' : 'translateX(100%)' }} />
          <button type="button" className={isDaily ? 'on' : ''} onClick={() => (click(), setTab('daily'))}>
            📅 {tx('Diárias')} <i>{total}</i>
          </button>
          <button type="button" className={!isDaily ? 'on' : ''} onClick={() => (click(), setTab('marcos'))}>
            🏔️ {tx('Marcos')} <i>{milestones.length}</i>
          </button>
        </div>

        {isDaily ? (
          <section className="ms-section" key="d">
            <div className="me-bar">
              <input className="ms-input me-search" value={q} placeholder={`🔎 ${tx('Buscar missão ou habilidade…')}`} onChange={(e) => setQ(e.target.value)} />
              <div className="me-quota" title={tx('Quantas missões são sorteadas por dia')}>
                {tx('Por dia')}
                <button type="button" className="me-step" disabled={dailyMissionsQuota <= 1} onClick={() => (click(), setDailyMissionsQuota(Math.max(1, dailyMissionsQuota - 1)))}>
                  −
                </button>
                <b>{dailyMissionsQuota}</b>
                <button type="button" className="me-step" disabled={dailyMissionsQuota >= 20} onClick={() => (click(), setDailyMissionsQuota(Math.min(20, dailyMissionsQuota + 1)))}>
                  +
                </button>
              </div>
            </div>

            <div className="me-default">
              <span>
                🎲 <b>{tx('Padrão das diárias')}</b>
              </span>
              <OddsBar odds={null} fallback={DAILY_DEFAULT_ODDS} compact />
              <small>{oddsSummary(null, DAILY_DEFAULT_ODDS)}</small>
            </div>
            <p className="ms-hint" style={{ textAlign: 'left' }}>
              {tx('Toque no 🎲 de uma missão para mudar as chances dela. ★ prioriza (aparece todo dia). Clique no texto para editar.')}
            </p>

            {groups.length === 0 && <div className="me-empty">{term ? tx('Nada encontrado.') : tx('Crie habilidades para adicionar mini missões.')}</div>}
            {groups.map((g) => {
              const open = isOpenGroup(g);
              return (
                <div key={g.s.id} className="me-skill" style={{ '--hue': hueOf(g.name) }}>
                  <button type="button" className="me-skill-head" onClick={() => (click(), setOpenSkills((o) => ({ ...o, [g.s.id]: !open })))}>
                    <b>{g.name}</b>
                    <small>
                      {g.list.length} {g.list.length === 1 ? tx('missão') : tx('missões')}
                    </small>
                    <i>{open ? '▴' : '▾'}</i>
                  </button>
                  {open && (
                    <div className="me-list">
                      {g.shown.map(({ t, i }) => (
                        <MiniRow
                          key={`${g.s.id}_${i}_${t}`}
                          skill={g.s}
                          text={t}
                          index={i}
                          prio={isPrio(g.s.id, t)}
                          playSound={playSound}
                          onTogglePrio={() => togglePrioritizeMission(g.s.id, t)}
                          onRename={(v) => updateMiniMissionText(g.s.id, t, v)}
                          onInfo={(info) => setMiniMissionInfo(g.s.id, t, info)}
                          onOdds={(o) => setMiniMissionOdds && setMiniMissionOdds(g.s.id, t, o)}
                          onDelete={(idx) => deleteMiniMissionFromSkill && deleteMiniMissionFromSkill(g.s.id, idx)}
                        />
                      ))}
                      {addMiniMissionToSkill && <AddMini playSound={playSound} onAdd={(t) => addMiniMissionToSkill(g.s.id, t)} />}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        ) : (
          <section className="ms-section" key="m">
            <header className="ms-section-head">
              <div>
                <h3>🏔️ {tx('Marcos')}</h3>
                <p>{tx('Padrão: {s}. Cada marco pode ter as próprias chances.', { s: oddsSummary(null, MILESTONE_DEFAULT_ODDS) })}</p>
              </div>
              {editing !== 'new' && (
                <button type="button" className="ms-btn primary" onClick={() => (click(), setEditing('new'))}>
                  ➕ {tx('Novo marco')}
                </button>
              )}
            </header>
            {editing === 'new' && (
              <MilestoneEditor
                compact
                playSound={playSound}
                onCancel={() => setEditing(null)}
                onSave={(v) => {
                  addMilestone && addMilestone(v);
                  playSound && playSound('train');
                  setEditing(null);
                }}
              />
            )}
            <div className="me-list" style={{ padding: 0 }} {...drag.container}>
              {milestones.map((m) =>
                editing === m.id ? (
                  <MilestoneEditor
                    key={m.id}
                    compact
                    initial={m}
                    playSound={playSound}
                    onCancel={() => setEditing(null)}
                    onSave={(v) => {
                      const patch = { emoji: v.emoji, title: v.title, desc: v.desc, repeat: v.repeat };
                      if (!sameOdds(v.odds || [], m.odds || []) || !!v.odds !== !!m.odds) patch.odds = v.odds;
                      updateMilestone && updateMilestone(m.id, patch);
                      click();
                      setEditing(null);
                    }}
                  />
                ) : (
                  <MileRow key={m.id} m={m} drag={drag} playSound={playSound} onEdit={() => setEditing(m.id)} onDelete={() => deleteMilestone && deleteMilestone(m.id)} />
                )
              )}
              {!milestones.length && editing !== 'new' && <div className="me-empty">{tx('Nenhum marco ainda. Crie o primeiro!')}</div>}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

export default EditMissionsModal;
