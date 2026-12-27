// =========================================================
// 📜 JANELA DE MISSÕES (nova)
// Três abas: 📅 Diárias (sorteadas das mini missões),
// 📝 Hábitos (os mesmos do Organizador, marcados aqui ou lá) e
// 🏔️ Marcos (missões grandes que você escreve, pagam mais).
// Cartões reorganizáveis com o mouse; diamantes "explodem" ao concluir.
// =========================================================
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getLocale, tx } from '../i18n/index.jsx';
import MissionInfo from '../shared/MissionInfo.jsx';
import EmojiTableButton from '../shared/EmojiTableButton.jsx';
import useDragReorder from '../shared/useDragReorder.js';
import {
  DAILY_DEFAULT_ODDS,
  MILESTONE_DEFAULT_ODDS,
  MILESTONE_PRESETS,
  isRareReward,
  oddsRange,
  sameOdds
} from '../shared/missionOdds.js';
import OddsEditor, { OddsBar, oddsSummary } from './OddsEditor.jsx';
import MissionHabits, { HabitLink, useHabitsToday } from './MissionHabits.jsx';
import './Missions.css';
import { LINE_ICONS, setMissionsBadgeMuted, useMissionsBadgeMuted } from '../shared/missionsBadge.js';

// ícone de traço (mesmo estilo do sino das Notificações)
const LineIcon = ({ d }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
import { gameNow } from '../shared/gameDay.js';

const TAB_KEY = 'orbe-missions-tab';
const DAILY_FLOAT = ['📜', '💎', '✨', '⭐', '🎯', '📅', '🔥', '💎'];
const HABIT_FLOAT = ['📝', '🔥', '💧', '📚', '💪', '🧘', '✨', '💎'];
const MILE_FLOAT = ['🏔️', '🏆', '💎', '🚩', '⭐', '🧗', '✨', '👑'];
export const MILE_EMOJIS = ['🏔️', '🏆', '🚩', '🎓', '📚', '💪', '🧠', '🚀', '💼', '🎸', '🏃', '✍️', '🌍', '💰', '🧘', '👑'];

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hueOf = (s) => {
  let h = 0;
  for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
};
const fmtDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString(getLocale(), { day: '2-digit', month: 'short', year: 'numeric' });
};

// emojis subindo devagar no fundo
export function FloatingEmojis({ set, count = 16 }) {
  const items = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        e: set[i % set.length],
        left: Math.round((i / count) * 100 + (Math.random() * 6 - 3)),
        size: 14 + Math.round(Math.random() * 18),
        dur: 14 + Math.random() * 16,
        delay: -Math.random() * 30,
        drift: Math.round(Math.random() * 60 - 30),
        op: 0.1 + Math.random() * 0.16
      })),
    [set, count]
  );
  // a janela rola: a camada acompanha a parte visível (senão só o topo teria emojis)
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const box = el && el.parentElement;
    if (!box) return undefined;
    const fit = () => {
      el.style.top = `${box.scrollTop}px`;
      el.style.height = `${box.clientHeight}px`;
    };
    fit();
    box.addEventListener('scroll', fit, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    if (ro) ro.observe(box);
    return () => {
      box.removeEventListener('scroll', fit);
      if (ro) ro.disconnect();
    };
  }, []);
  return (
    <div ref={ref} className="ms-float" aria-hidden="true">
      {items.map((it, i) => (
        <span
          key={i}
          style={{
            left: `${it.left}%`,
            fontSize: `${it.size}px`,
            animationDuration: `${it.dur}s`,
            animationDelay: `${it.delay}s`,
            '--drift': `${it.drift}px`,
            '--op': it.op
          }}
        >
          {it.e}
        </span>
      ))}
    </div>
  );
}

function Ring({ done, total, color }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const p = total ? done / total : 0;
  return (
    <svg className="ms-ring" viewBox="0 0 84 84" aria-hidden="true">
      <circle cx="42" cy="42" r={r} className="ms-ring-bg" />
      <circle cx="42" cy="42" r={r} className="ms-ring-fg" style={{ stroke: color, strokeDasharray: c, strokeDashoffset: c * (1 - p) }} />
    </svg>
  );
}

// ---------- criar / editar um marco ----------
export function MilestoneEditor({ initial, onSave, onCancel, playSound, compact = false }) {
  const [emoji, setEmoji] = useState(initial ? initial.emoji : '🏔️');
  const [title, setTitle] = useState(initial ? initial.title : '');
  const [desc, setDesc] = useState(initial ? initial.desc || '' : '');
  const [odds, setOdds] = useState(initial ? initial.odds || null : null);
  const [repeat, setRepeat] = useState(initial ? Boolean(initial.repeat) : false);
  const [oddsOpen, setOddsOpen] = useState(false);
  const click = () => playSound && playSound('click');
  const save = () => {
    const t = title.trim();
    if (!t) return;
    onSave({ emoji: (emoji || '🏔️').trim().slice(0, 4) || '🏔️', title: t.slice(0, 90), desc: desc.trim().slice(0, 600), odds, repeat });
  };
  return (
    <div className={`ms-card ms-mile-editor ${compact ? 'compact' : ''}`} onPointerDown={(e) => e.stopPropagation()}>
      <div className="ms-me-top">
        <span className="ms-mile-emoji big">{emoji || '🏔️'}</span>
        <div className="ms-me-fields">
          <input
            className="ms-input"
            value={title}
            autoFocus
            maxLength={90}
            placeholder={tx('Qual é o marco? (ex.: terminar o curso de inglês)')}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && save()}
          />
          <textarea className="ms-input" rows={2} value={desc} maxLength={600} placeholder={tx('Detalhes, etapas ou o porquê (opcional)')} onChange={(e) => setDesc(e.target.value)} />
        </div>
      </div>
      <div className="ms-emoji-pick">
        {MILE_EMOJIS.map((e) => (
          <button key={e} type="button" className={emoji === e ? 'on' : ''} onClick={() => (click(), setEmoji(e))}>
            {e}
          </button>
        ))}
        {emoji && !MILE_EMOJIS.includes(emoji) && (
          <button type="button" className="on" title={tx('Emoji escolhido')}>
            {emoji}
          </button>
        )}
        <EmojiTableButton onPick={setEmoji} playSound={playSound} />
      </div>

      <div className="ms-repeat-pick" role="radiogroup" aria-label={tx('Repetição')}>
        <button type="button" role="radio" aria-checked={!repeat} className={!repeat ? 'on' : ''} onClick={() => (click(), setRepeat(false))}>
          <b>🏆 {tx('Uma vez')}</b>
          <small>{tx('Concluiu, vai para Conquistados')}</small>
        </button>
        <button type="button" role="radio" aria-checked={repeat} className={repeat ? 'on' : ''} onClick={() => (click(), setRepeat(true))}>
          <b>🔁 {tx('Repetir todo dia')}</b>
          <small>{tx('Volta no dia seguinte, na virada das missões')}</small>
        </button>
      </div>

      {oddsOpen ? (
        <OddsEditor
          value={odds}
          fallback={MILESTONE_DEFAULT_ODDS}
          presets={MILESTONE_PRESETS}
          isCustom={!!odds}
          playSound={playSound}
          onCancel={() => setOddsOpen(false)}
          onReset={() => (setOdds(null), setOddsOpen(false))}
          onSave={(o) => {
            setOdds(sameOdds(o, MILESTONE_DEFAULT_ODDS) ? null : o);
            setOddsOpen(false);
          }}
        />
      ) : (
        <button type="button" className="ms-odds-line" onClick={() => (click(), setOddsOpen(true))} title={tx('Personalizar as chances de diamantes')}>
          <span>🎲 {odds ? tx('Chances personalizadas') : tx('Chances padrão')}</span>
          <OddsBar odds={odds} fallback={MILESTONE_DEFAULT_ODDS} compact />
          <small>{oddsSummary(odds, MILESTONE_DEFAULT_ODDS)}</small>
          <i>✏️</i>
        </button>
      )}

      <div className="ms-row-end">
        <button type="button" className="ms-btn" onClick={() => (click(), onCancel())}>
          {tx('Cancelar')}
        </button>
        <button type="button" className="ms-btn primary" disabled={!title.trim()} onClick={save}>
          {initial ? tx('Salvar') : tx('Criar marco')}
        </button>
      </div>
    </div>
  );
}

function DailyCard({ m, skill, drag, onComplete, onInfo, playSound }) {
  const odds = skill && skill.miniMissionOdds ? skill.miniMissionOdds[String(m.text).trim()] : null;
  const rare = isRareReward(m.rewardDiamonds || 1, odds, DAILY_DEFAULT_ODDS);
  const d = drag.item(m.id);
  return (
    <div {...d} className={`ms-card ms-daily ${m.completed ? 'done' : ''} ${rare ? 'rare' : ''} ${d.className}`} style={{ '--hue': hueOf(m.skillName) }}>
      {rare && !m.completed && <span className="ms-rare-tag">✨ {tx('Rara')}</span>}
      <div className="ms-card-top">
        <span className="ms-skill" title={m.skillName}>
          {m.skillName}
        </span>
        <span className="ms-grip" title={tx('Arraste para reorganizar')}>
          ⠿
        </span>
      </div>
      <p className="ms-text">{m.text}</p>
      <div className="ms-card-foot">
        <span className={`ms-reward ${rare ? 'rare' : ''}`} title={`🎲 ${oddsSummary(odds, DAILY_DEFAULT_ODDS)}`}>
          +{m.rewardDiamonds || 1} <i>💎</i>
        </span>
        {odds && (
          <span className="ms-chip" title={`${tx('Chances personalizadas')}: ${oddsSummary(odds, DAILY_DEFAULT_ODDS)}`}>
            🎲
          </span>
        )}
        <HabitLink m={m} />
        <span className="ms-info-slot">
          <MissionInfo skill={skill} text={m.text} onSave={onInfo} playSound={playSound} />
        </span>
      </div>
      <button type="button" className={`ms-complete ${m.completed ? 'is-done' : ''}`} disabled={m.completed} onClick={(e) => onComplete(e.currentTarget)}>
        {m.completed ? `✓ ${tx('Concluída')}` : tx('Concluir')}
      </button>
    </div>
  );
}

function MilestoneCard({ m, drag, onComplete, onEdit, onDelete, playSound }) {
  const [confirm, setConfirm] = useState(false);
  const [delAsk, setDelAsk] = useState(false);
  const rare = isRareReward(m.rewardDiamonds || 4, m.odds, MILESTONE_DEFAULT_ODDS);
  useEffect(() => {
    if (!confirm && !delAsk) return undefined;
    const t = setTimeout(() => (setConfirm(false), setDelAsk(false)), 4000);
    return () => clearTimeout(t);
  }, [confirm, delAsk]);
  const click = () => playSound && playSound('click');
  const d = drag.item(m.id);
  return (
    <div {...d} className={`ms-card ms-mile ${rare && !m.completed ? 'rare' : ''} ${m.completed ? 'done' : ''} ${d.className}`}>
      {rare && !m.completed && <span className="ms-rare-tag">✨ {tx('Sorte grande')}</span>}
      {m.repeat && (
        <span className="ms-repeat-tag" title={tx('Marco repetível: volta todo dia')}>
          {tx('Diário')}
          {m.timesDone ? ` · ${m.timesDone}×` : ''}
        </span>
      )}
      <div className="ms-mile-tools">
        <button type="button" title={tx('Editar')} onClick={() => (click(), onEdit())}>
          ✏️
        </button>
        <button type="button" className={delAsk ? 'danger' : ''} title={delAsk ? tx('Clique de novo para apagar') : tx('Apagar')} onClick={() => (click(), delAsk ? onDelete() : setDelAsk(true))}>
          {delAsk ? '⚠️' : '🗑'}
        </button>
      </div>
      <span className="ms-grip abs" title={tx('Arraste para reorganizar')}>
        ⠿
      </span>
      <span className="ms-mile-emoji">{m.emoji || '🏔️'}</span>
      <b className="ms-mile-title">{m.title}</b>
      {m.desc ? <p className="ms-mile-desc">{m.desc}</p> : null}
      <div className="ms-mile-reward">
        <span className={`ms-reward big ${rare ? 'rare' : ''}`} title={`🎲 ${oddsSummary(m.odds, MILESTONE_DEFAULT_ODDS)}`}>
          +{m.rewardDiamonds || 4} <i>💎</i>
        </span>
        {m.odds && (
          <span className="ms-chip" title={`${tx('Chances personalizadas')}: ${oddsSummary(m.odds, MILESTONE_DEFAULT_ODDS)}`}>
            🎲
          </span>
        )}
        <HabitLink m={{ skillId: 'marco', text: m.id, title: m.title }} />
      </div>
      {m.completed ? (
        <button type="button" className="ms-complete mile is-done" disabled>
          ✓ {tx('Feito hoje · volta amanhã')}
        </button>
      ) : (
      <button
        type="button"
        className={`ms-complete mile ${confirm ? 'confirm' : ''}`}
        onClick={(e) => {
          if (!confirm) {
            click();
            setConfirm(true);
            return;
          }
          setConfirm(false);
          onComplete(e.currentTarget);
        }}
      >
        {confirm ? tx('Confirmar +{n} 💎', { n: m.rewardDiamonds || 4 }) : `🏁 ${tx('Concluir marco')}`}
      </button>
      )}
    </div>
  );
}

export default function MissionsPanel({
  isOpen,
  onClose,
  playSound,
  skills = [],
  dailyMissions = [],
  dailyMissionsQuota = 5,
  dailyRefreshesLeft = 0,
  refreshDailyMissions,
  completeMission,
  setMiniMissionInfo,
  reorderDailyMissions,
  diamondLog = [],
  milestones = [],
  addMilestone,
  updateMilestone,
  deleteMilestone,
  completeMilestone,
  reopenMilestone,
  reorderMilestones,
  onOpenEditor,
  onOpenHistory
}) {
  // 🔔 contador vermelho do botão Missões (tela inicial): ligado ou silenciado
  const badgeMuted = useMissionsBadgeMuted();
  const [tab, setTab] = useState(() => {
    try {
      const v = localStorage.getItem(TAB_KEY);
      return v === 'marcos' || v === 'habitos' ? v : 'daily';
    } catch {
      return 'daily';
    }
  });
  const [editing, setEditing] = useState(null); // id ou 'new'
  const [bursts, setBursts] = useState([]);
  const [toast, setToast] = useState(null);
  const [showDone, setShowDone] = useState(false);
  const [askReopen, setAskReopen] = useState(null);
  const winRef = useRef(null);
  const habits = useHabitsToday();

  const dailyDrag = useDragReorder((a, b) => reorderDailyMissions && reorderDailyMissions(a, b), { onDrop: () => playSound && playSound('click') });
  const mileDrag = useDragReorder((a, b) => reorderMilestones && reorderMilestones(a, b), { onDrop: () => playSound && playSound('click') });

  useEffect(() => {
    try {
      localStorage.setItem(TAB_KEY, tab);
    } catch {
      /* ok */
    }
  }, [tab]);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!isOpen) setEditing(null);
  }, [isOpen]);

  if (!isOpen) return null;

  const click = () => playSound && playSound('click');
  const close = () => (click(), onClose());

  const burst = (el, amount, big = false) => {
    const win = winRef.current;
    if (!win || !el) return;
    const wr = win.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const id = `${Date.now()}_${Math.random()}`;
    const x = r.left - wr.left + r.width / 2;
    const y = r.top - wr.top + win.scrollTop + r.height / 2;
    const n = big ? 22 : 12;
    const parts = Array.from({ length: n }, (_, i) => {
      const ang = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const dist = (big ? 90 : 60) + Math.random() * (big ? 90 : 50);
      return { e: i % 3 === 0 ? '✨' : '💎', dx: Math.cos(ang) * dist, dy: Math.sin(ang) * dist - 30, rot: Math.round(Math.random() * 360 - 180), s: 0.7 + Math.random() * 0.7 };
    });
    setBursts((b) => [...b, { id, x, y, parts, amount }]);
    setTimeout(() => setBursts((b) => b.filter((z) => z.id !== id)), 1500);
  };

  // ---------- números ----------
  const todayKey = dayKey(gameNow());
  const doneDaily = dailyMissions.filter((m) => m.completed).length;
  const totalDaily = dailyMissions.length;
  const allDone = totalDaily > 0 && doneDaily === totalDaily;
  const pendingMiles = milestones.filter((m) => !m.completed);
  // repetíveis ficam sempre na grade (mostram "feito hoje"); os únicos concluídos vão para "Conquistados"
  const gridMiles = milestones.filter((m) => !m.completed || m.repeat);
  const doneMilesCount = milestones.filter((m) => m.completed).length;
  const doneMiles = milestones.filter((m) => m.completed && !m.repeat).sort((a, b) => String(b.completedAt || '').localeCompare(String(a.completedAt || '')));
  const missionGems = (e) => e.source === 'mission' || e.source === 'bonus' || e.source === 'milestone';
  const gemsToday = diamondLog.filter((e) => missionGems(e) && e.at && dayKey(gameNow(e.at)) === todayKey).reduce((n, e) => n + (e.amount || 0), 0);
  const gemsAll = diamondLog.filter(missionGems).reduce((n, e) => n + (e.amount || 0), 0);
  const pendingDailyGems = dailyMissions.filter((m) => !m.completed).reduce((n, m) => n + (m.rewardDiamonds || 1), 0) + (allDone ? 0 : totalDaily ? 1 : 0);
  const pendingMileGems = pendingMiles.reduce((n, m) => n + (m.rewardDiamonds || 4), 0);
  const isDaily = tab === 'daily';
  const isHabits = tab === 'habitos';
  const missionGemsH = (e) => e.source === 'habit';
  const habitGemsToday = diamondLog.filter((e) => missionGemsH(e) && e.at && dayKey(gameNow(e.at)) === todayKey).reduce((n, e) => n + (e.amount || 0), 0);
  const tabIdx = isDaily ? 0 : isHabits ? 1 : 2;

  const doRefresh = () => {
    if (dailyRefreshesLeft <= 0) {
      playSound && playSound('error');
      setToast({ kind: 'warn', text: tx('Você já usou os 2 sorteios de hoje.') });
      return;
    }
    const res = refreshDailyMissions ? refreshDailyMissions() : { success: false };
    if (res && res.success) {
      playSound && playSound('train');
      setToast({ kind: 'ok', text: tx('Novas missões sorteadas! 🎲') });
    } else {
      playSound && playSound('error');
      setToast({ kind: 'warn', text: res && res.reason === 'limit_reached' ? tx('Você já usou os 2 sorteios de hoje.') : tx('Nada para sortear agora.') });
    }
  };

  return (
    <div className="modal-backdrop high-z-backdrop ms-backdrop" onClick={close}>
      <div ref={winRef} className={`ms-window ${isDaily ? 'tab-daily' : isHabits ? 'tab-habitos' : 'tab-marcos'}`} role="dialog" aria-label={tx('Missões')} onClick={(e) => e.stopPropagation()}>
        <FloatingEmojis key={`float-${tab}`} set={isDaily ? DAILY_FLOAT : isHabits ? HABIT_FLOAT : MILE_FLOAT} />
        <button type="button" className="dh-close ms-close" onClick={close} title={tx('Fechar (Esc)')}>
          ✕
        </button>

        {/* ---------- topo ---------- */}
        <div className="ms-hero">
          <div className="ms-hero-icon">
            <Ring done={isDaily ? doneDaily : isHabits ? habits.done : doneMilesCount} total={isDaily ? totalDaily : isHabits ? habits.list.length : milestones.length} color="var(--ms-a)" />
            <span>{isDaily ? (allDone ? '🎉' : '📜') : isHabits ? (habits.bonus ? '🎉' : '📝') : '🏔️'}</span>
          </div>
          <div className="ms-hero-text">
            <small>{isDaily ? tx('Missões de hoje') : isHabits ? tx('Hábitos de hoje') : tx('Seus marcos')}</small>
            <b>
              {isDaily ? doneDaily : isHabits ? habits.done : doneMilesCount}
              <em>/{isDaily ? totalDaily : isHabits ? habits.list.length : milestones.length}</em>
            </b>
            <span>
              {isHabits
                ? habits.bonus
                  ? tx('Todos os hábitos de hoje feitos! 🎉')
                  : habits.list.length
                    ? tx('A cada 2 feitos: a soma dos 💎 deles · todos os de hoje +5 💎')
                    : tx('Crie hábitos e acompanhe a sequência 🔥')
                : isDaily
                ? allDone
                  ? tx('Tudo feito hoje! Bônus garantido 🎉')
                  : totalDaily
                    ? tx('Ainda dá para ganhar {n} 💎 hoje', { n: pendingDailyGems })
                    : tx('Adicione mini missões nas suas habilidades')
                : pendingMiles.length
                  ? tx('{n} 💎 esperando por você nos marcos', { n: pendingMileGems })
                  : tx('Crie um marco: um objetivo grande que vale mais')}
            </span>
          </div>
          <div className="ms-hero-stats">
            <div>
              <b>+{gemsToday + habitGemsToday}</b>
              <small>{tx('hoje')}</small>
            </div>
            <div>
              <b>{gemsAll}</b>
              <small>{tx('ganhos')}</small>
            </div>
            <button type="button" className="ms-tile" onClick={() => (click(), onOpenHistory && onOpenHistory())} title={tx('Ver o histórico das missões')}>
              <b><LineIcon d={LINE_ICONS.history} /></b>
              <small>{tx('Histórico')}</small>
            </button>
            {/* 🔔 contador vermelho do botão Missões na tela inicial: ligado ou silenciado */}
            <button
              type="button"
              className={`ms-tile ms-bell ${badgeMuted ? 'is-muted' : ''}`}
              onClick={() => (click(), setMissionsBadgeMuted(!badgeMuted))}
              title={badgeMuted ? tx('Contador da tela inicial silenciado: clique para mostrar') : tx('Silenciar o contador vermelho da tela inicial')}
              aria-pressed={badgeMuted}
            >
              <b><LineIcon d={badgeMuted ? LINE_ICONS.bellOff : LINE_ICONS.bell} /></b>
              <small>{badgeMuted ? tx('Silenciado') : tx('Aviso')}</small>
            </button>
            <button type="button" className="ms-tile" onClick={() => (click(), onOpenEditor && onOpenEditor(tab))} title={tx('Editar missões, marcos e chances')}>
              <b><LineIcon d={LINE_ICONS.pencil} /></b>
              <small>{tx('Editor')}</small>
            </button>
          </div>
        </div>

        {/* ---------- abas ---------- */}
        <div className="ms-tabs" role="tablist">
          <span className="ms-tabs-pill" style={{ transform: `translateX(${tabIdx * 100}%)` }} />
          <button type="button" role="tab" aria-selected={isDaily} className={isDaily ? 'on' : ''} onClick={() => (click(), setTab('daily'), setEditing(null))}>
            📅 {tx('Diárias')} <i>{doneDaily}/{totalDaily}</i>
          </button>
          <button type="button" role="tab" aria-selected={isHabits} className={isHabits ? 'on' : ''} onClick={() => (click(), setTab('habitos'), setEditing(null))}>
            📝 {tx('Hábitos')} <i>{habits.done}/{habits.list.length}</i>
          </button>
          <button type="button" role="tab" aria-selected={tab === 'marcos'} className={tab === 'marcos' ? 'on' : ''} onClick={() => (click(), setTab('marcos'), setEditing(null))}>
            🏔️ {tx('Marcos')} <i>{pendingMiles.length}</i>
          </button>
        </div>

        {isHabits ? (
          <MissionHabits playSound={playSound} burst={burst} setToast={setToast} />
        ) : isDaily ? (
          <section className="ms-section" key="daily">
            <header className="ms-section-head">
              <div>
                <h3>📅 {tx('Diárias')}</h3>
                <p>{tx('Até {n} missões por dia, sorteadas das mini missões das suas habilidades. Conclua todas para ganhar +1 💎 de bônus.', { n: dailyMissionsQuota })}</p>
              </div>
              <button type="button" className="ms-btn" disabled={dailyRefreshesLeft <= 0} onClick={doRefresh} title={tx('Troca as missões não concluídas')}>
                🎲 {tx('Sortear novas')} <i className="ms-count">{dailyRefreshesLeft}/2</i>
              </button>
            </header>

            {totalDaily === 0 ? (
              <div className="ms-empty">
                <span>✉️</span>
                <b>{tx('Nenhuma missão disponível')}</b>
                <small>{tx('Adicione mini missões no Editor ou no envelope ✉️ de cada habilidade.')}</small>
                <button type="button" className="ms-btn primary" onClick={() => (click(), onOpenEditor && onOpenEditor('daily'))}>
                  ✏️ {tx('Abrir o editor')}
                </button>
              </div>
            ) : (
              <div className="ms-grid" {...dailyDrag.container}>
                {dailyMissions.map((m) => (
                  <DailyCard
                    key={m.id}
                    m={m}
                    skill={skills.find((s) => s.id === m.skillId)}
                    drag={dailyDrag}
                    playSound={playSound}
                    onInfo={(info) => setMiniMissionInfo && setMiniMissionInfo(m.skillId, m.text, info)}
                    onComplete={(el) => {
                      if (m.completed) return;
                      playSound && playSound('train');
                      const willFinish = dailyMissions.every((x) => x.completed || x.id === m.id);
                      burst(el, (m.rewardDiamonds || 1) + (willFinish ? 1 : 0), willFinish);
                      completeMission(m.id);
                      if (willFinish) setToast({ kind: 'ok', text: tx('Todas concluídas! +1 💎 de bônus 🎉') });
                    }}
                  />
                ))}
              </div>
            )}

            {totalDaily > 0 && (
              <div className={`ms-bonus ${allDone ? 'done' : ''}`}>
                <span className="ms-bonus-ico">{allDone ? '🎉' : '⭐'}</span>
                <div className="ms-bonus-body">
                  <b>{allDone ? tx('Bônus do dia resgatado: +1 💎') : tx('Bônus do dia: conclua todas e ganhe +1 💎')}</b>
                  <div className="ms-bonus-steps">
                    {dailyMissions.map((m) => (
                      <i key={m.id} className={m.completed ? 'on' : ''} />
                    ))}
                  </div>
                </div>
                <small>
                  {doneDaily}/{totalDaily}
                </small>
              </div>
            )}
            {totalDaily > 1 && <p className="ms-hint">⠿ {tx('Segure e arraste um cartão para mudar a ordem.')}</p>}
          </section>
        ) : (
          <section className="ms-section" key="marcos">
            <header className="ms-section-head">
              <div>
                <h3>🏔️ {tx('Marcos')}</h3>
                <p>
                  {tx('Objetivos grandes que você escreve. Pagam {r} 💎, com chance pequena de vir {top} 💎.', {
                    r: oddsRange([MILESTONE_DEFAULT_ODDS[0], MILESTONE_DEFAULT_ODDS[1]], MILESTONE_DEFAULT_ODDS),
                    top: MILESTONE_DEFAULT_ODDS[MILESTONE_DEFAULT_ODDS.length - 1].d
                  })}
                </p>
              </div>
              {editing !== 'new' && (
                <button type="button" className="ms-btn primary" onClick={() => (click(), setEditing('new'))}>
                  ➕ {tx('Novo marco')}
                </button>
              )}
            </header>

            <div className="ms-grid mile" {...mileDrag.container}>
              {editing === 'new' && (
                <MilestoneEditor
                  playSound={playSound}
                  onCancel={() => setEditing(null)}
                  onSave={(v) => {
                    addMilestone && addMilestone(v);
                    playSound && playSound('train');
                    setEditing(null);
                  }}
                />
              )}
              {gridMiles.map((m) =>
                editing === m.id ? (
                  <MilestoneEditor
                    key={m.id}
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
                  <MilestoneCard
                    key={m.id}
                    m={m}
                    drag={mileDrag}
                    playSound={playSound}
                    onEdit={() => setEditing(m.id)}
                    onDelete={() => deleteMilestone && deleteMilestone(m.id)}
                    onComplete={(el) => {
                      playSound && playSound('train');
                      burst(el, m.rewardDiamonds || 4, true);
                      completeMilestone && completeMilestone(m.id);
                      setToast({
                        kind: 'ok',
                        text: m.repeat
                          ? tx('Marco do dia feito! +{n} 💎 · volta amanhã 🔁', { n: m.rewardDiamonds || 4 })
                          : tx('Marco conquistado! +{n} 💎 🏆', { n: m.rewardDiamonds || 4 })
                      });
                    }}
                  />
                )
              )}
              {!gridMiles.length && editing !== 'new' && (
                <button type="button" className="ms-card ms-add" onClick={() => (click(), setEditing('new'))}>
                  <span>🏔️</span>
                  <b>{doneMiles.length ? tx('Todos os marcos conquistados!') : tx('Crie seu primeiro marco')}</b>
                  <small>{tx('Ex.: ler 12 livros no ano, correr 5 km, terminar um projeto')}</small>
                </button>
              )}
            </div>

            {doneMiles.length > 0 && (
              <div className="ms-done">
                <button type="button" className="ms-done-toggle" onClick={() => (click(), setShowDone((v) => !v))}>
                  🏆 {tx('Conquistados')} <i>{doneMiles.length}</i>
                  <small>+{doneMiles.reduce((n, m) => n + (m.rewardDiamonds || 0), 0)} 💎</small>
                  <span>{showDone ? '▴' : '▾'}</span>
                </button>
                {showDone && (
                  <div className="ms-done-list">
                    {doneMiles.map((m) => (
                      <div key={m.id} className="ms-done-row">
                        <span className="ms-done-emoji">{m.emoji}</span>
                        <div>
                          <b>{m.title}</b>
                          <small>
                            {fmtDate(m.completedAt)} · +{m.rewardDiamonds} 💎
                          </small>
                        </div>
                        <button
                          type="button"
                          className={`ms-btn sm ${askReopen === m.id ? 'confirm' : ''}`}
                          title={tx('Fazer de novo (novo sorteio de diamantes)')}
                          onClick={() => {
                            click();
                            if (askReopen !== m.id) return setAskReopen(m.id);
                            setAskReopen(null);
                            reopenMilestone && reopenMilestone(m.id);
                          }}
                        >
                          {askReopen === m.id ? tx('Confirmar') : `↺ ${tx('Refazer')}`}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            {gridMiles.length > 1 && <p className="ms-hint">⠿ {tx('Segure e arraste um cartão para mudar a ordem.')}</p>}
          </section>
        )}

        {bursts.map((b) => (
          <div key={b.id} className="ms-burst" style={{ left: b.x, top: b.y }} aria-hidden="true">
            {b.parts.map((p, i) => (
              <span key={i} style={{ '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, '--rot': `${p.rot}deg`, '--s': p.s }}>
                {p.e}
              </span>
            ))}
            <b className="ms-burst-amt">+{b.amount} 💎</b>
          </div>
        ))}
        {toast && <div className={`ms-toast ${toast.kind}`}>{toast.text}</div>}
      </div>
    </div>
  );
}
