import React, { useEffect, useState } from 'react';
import { loadGarden, saveGarden } from '../modes/arvore/lib/garden.js';
import { COINS_PER_DIAMOND } from './exchangeUndo.js';
import LedgerWindow from '../shared/LedgerWindow.jsx';
import EmojiTableButton from '../shared/EmojiTableButton.jsx';
import useDragReorder from '../shared/useDragReorder.js';
import { dailyStats, dayKey as actDayKey, isActiveDay, protectDay, readActivity, streaks } from '../shared/activity.js';
import { tx, getLocale } from '../i18n/index.jsx';
import { FloatingEmojis } from '../missions/MissionsPanel.jsx';
import './DiamondHistory.css';
import { addFolgaCredits } from '../rotinas/rotinasStore.js';
import RtIcon from '../rotinas/RtIcon.jsx';

const DP_FLOAT = ['💎', '✨', '🎁', '💠', '⭐', '🪙', '💎', '🌟'];

// =========================================================
// Histórico de diamantes e de missões — ambos leem o mesmo registro
// (diamondLog), salvo no perfil com data, hora e origem de cada ganho.
// =========================================================

const SOURCE_META = {
  mission: { icon: '📜', label: 'Missão' },
  milestone: { icon: '🏔️', label: 'Marco' },
  bonus: { icon: '🎉', label: 'Bônus' },
  manual: { icon: '🛠️', label: 'Ajuste' },
  task: { icon: '✅', label: 'Tarefas' },
  habit: { icon: '📝', label: 'Hábitos' },
  upgrade: { icon: '⬆️', label: 'Upgrade' },
  reward: { icon: '🎁', label: 'Recompensa' },
  streak: { icon: '🛡️', label: 'Sequência' },
  energy: { icon: '⚡', label: 'Energia' },
  exchange: { icon: '🪙', label: 'Troca de moedas' },
  penalty: { icon: '⏱️', label: 'Rotina não feita' }
};

// ---------- 🎁 recompensas pessoais (por perfil): você escreve, escolhe o emoji e o preço ----------
const SHOP_KEY = (pid) => `orbe-reward-shop-v1__${pid || 'profile_default'}`;
const SHOP_START = [
  { id: 'r1', emoji: '📺', name: '1 episódio de série', cost: 2 },
  { id: 'r2', emoji: '🎮', name: '1 hora de jogo', cost: 3 },
  { id: 'r3', emoji: '🍕', name: 'Pedir uma pizza', cost: 10 }
];
const readShop = (pid) => {
  try {
    const v = JSON.parse(localStorage.getItem(SHOP_KEY(pid)) || 'null');
    return Array.isArray(v) ? v : SHOP_START;
  } catch {
    return SHOP_START;
  }
};
const saveShop = (pid, list) => {
  try {
    localStorage.setItem(SHOP_KEY(pid), JSON.stringify(list));
  } catch {
    /* sem espaço */
  }
};
const STREAK_COST = 1; // 🛡️ proteger um dia

const toDayKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const dayLabel = (key) => {
  if (key === 'unknown') return tx('Data não registrada');
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (key === toDayKey(today)) return tx('Hoje');
  if (key === toDayKey(yesterday)) return tx('Ontem');
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(getLocale(), {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: y === today.getFullYear() ? undefined : 'numeric'
  });
};

const timeLabel = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '' : d.toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' });
};

// Agrupa por dia (mais recente primeiro); entradas sem data vão para o fim
const groupByDay = (entries) => {
  const groups = new Map();
  entries.forEach((e) => {
    const d = e.at ? new Date(e.at) : null;
    const key = d && !isNaN(d.getTime()) ? toDayKey(d) : 'unknown';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(e);
  });
  return [...groups.entries()]
    .sort(([a], [b]) => (a === 'unknown' ? 1 : b === 'unknown' ? -1 : b.localeCompare(a)))
    .map(([key, list]) => ({
      key,
      list: [...list].sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0)),
      total: list.reduce((n, e) => n + (e.amount || 0), 0)
    }));
};

const entryTitle = (e) => {
  if (e.source === 'mission') return e.text || tx('Missão concluída');
  if (e.source === 'milestone') return `${e.emoji ? e.emoji + ' ' : ''}${e.text || tx('Marco concluído')}`;
  if (e.source === 'bonus') return tx('Bônus: todas as missões do dia');
  if (e.source === 'task') return tx('Lista completa: {name}', { name: e.label || '' });
  return tx(e.label || 'Ajuste manual');
};

const entrySubtitle = (e) => {
  if (e.source === 'mission') return e.skillName ? `${e.skillName} · ${tx('Missão diária')}` : tx('Missão diária');
  if (e.source === 'milestone') return tx('Marco conquistado');
  if (e.source === 'bonus') return e.missionsCount ? tx('{n} missões concluídas', { n: e.missionsCount }) : tx('Missões do dia completas');
  if (e.source === 'upgrade') return tx('Upgrade de personagem');
  if (e.source === 'reward') return tx('Recompensa resgatada');
  if (e.source === 'streak') return tx('Sequência protegida');
  if (e.source === 'energy') return tx('Energia cheia');
  if (e.source === 'task') return tx('Todas as tarefas da lista concluídas');
  if (e.source === 'habit') return tx('Hábitos');
  return tx('Painel de ajustes');
};

function HistoryList({ entries, emptyText }) {
  if (entries.length === 0) return <div className="dh-empty">{emptyText}</div>;

  return (
    <div className="dh-list">
      {groupByDay(entries).map((group) => (
        <div key={group.key} className="dh-group">
          <div className="dh-group-head">
            <span>{dayLabel(group.key)}</span>
            <span className={`dh-group-total ${group.total < 0 ? 'neg' : ''}`}>
              {group.total > 0 ? '+' : ''}
              {group.total} 💎
            </span>
          </div>
          {group.list.map((e) => {
            const meta = SOURCE_META[e.source] || SOURCE_META.manual;
            return (
              <div key={e.id} className={`dh-entry ${e.source}`}>
                <span className="dh-entry-icon">{meta.icon}</span>
                <div className="dh-entry-body">
                  <span className="dh-entry-title">{entryTitle(e)}</span>
                  <span className="dh-entry-sub">
                    {entrySubtitle(e)}
                    {e.at && ` · ${timeLabel(e.at)}`}
                  </span>
                </div>
                <span className={`dh-amount ${e.amount < 0 ? 'neg' : ''}`}>
                  {e.amount > 0 ? '+' : ''}
                  {e.amount} 💎
                </span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function HistoryShell({ title, subtitle, onClose, playSound, children }) {
  const close = () => {
    if (playSound) playSound('click');
    onClose();
  };
  return (
    <div className="modal-backdrop high-z-backdrop" onClick={close}>
      <div className="modal-window dh-window high-z-window" onClick={(e) => e.stopPropagation()}>
        <div className="dh-header">
          <div>
            <h3>{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="dh-close" onClick={close} title={tx("Fechar (Esc)")}>
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ---------- Histórico de Diamantes (clicando no contador da tela inicial) ----------
/* =========================================================
   💎 JANELA DOS DIAMANTES
   Em destaque: 🎁 suas recompensas (você cria, escolhe o emoji e o preço).
   Ao lado: 🛡️ proteger a sequência e 🪙 trocar moedas.
   Embaixo, pequenininho: o histórico (dá para abrir quando quiser).
   ========================================================= */
const QUICK_EMOJIS = ['🎁', '📺', '🎬', '🎮', '🍕', '🍔', '🍦', '☕', '🛍️', '😴', '🎧', '📚', '🏖️', '🎉', '🍫', '🚗'];

function RewardEditor({ initial, onSave, onCancel, playSound }) {
  const [emoji, setEmoji] = useState(initial ? initial.emoji : '🎁');
  const [name, setName] = useState(initial ? initial.name : '');
  const [cost, setCost] = useState(initial ? initial.cost : 1);
  // F (folgar): resgatar dá dias de folga extra para as Rotinas
  const [folga, setFolga] = useState(initial && initial.folga ? initial.folga : 0);
  const click = () => playSound && playSound('click');
  const save = () => {
    const n = name.trim();
    if (!n) return;
    onSave({ emoji: (emoji || '🎁').trim().slice(0, 4) || '🎁', name: n.slice(0, 60), cost: Math.max(1, Math.min(999, Math.round(Number(cost) || 1))), folga: Math.max(0, Math.min(30, Math.round(Number(folga) || 0))) });
  };
  return (
    <div className="dp-card dp-editor" onKeyDown={(e) => e.key === 'Enter' && e.target.tagName === 'INPUT' && save()}>
      <div className="dp-editor-top">
        <span className="dp-emoji big">{emoji || '🎁'}</span>
        <div className="dp-editor-fields">
          <input className="dp-input" value={name} autoFocus maxLength={60} placeholder={tx('Qual é a recompensa? (ex.: assistir um filme)')} onChange={(e) => setName(e.target.value)} />
          <div className="dp-cost-row">
            <span>{tx('Preço')}</span>
            <button type="button" className="dp-step" onClick={() => (click(), setCost((c) => Math.max(1, (Number(c) || 1) - 1)))} aria-label={tx('Menos')}>
              −
            </button>
            <input className="dp-input dp-cost" type="number" min="1" max="999" value={cost} onChange={(e) => setCost(e.target.value)} aria-label={tx('Preço em diamantes')} />
            <button type="button" className="dp-step" onClick={() => (click(), setCost((c) => Math.min(999, (Number(c) || 0) + 1)))} aria-label={tx('Mais')}>
              +
            </button>
            <span className="dp-gem-sm">💎</span>
          </div>
          <div className="dp-cost-row dp-folga-row">
            <button
              type="button"
              className={`dp-folga-btn ${folga > 0 ? 'on' : ''}`}
              onClick={() => (click(), setFolga((f) => (f > 0 ? 0 : 1)))}
              title={tx('Folgar: resgatar dá dias de folga extra para as suas Rotinas (o dia não é cobrado)')}
            >
              <b className="dp-folga-badge" aria-hidden="true">F</b> {tx('Folgar')}
            </button>
            {folga > 0 && (
              <>
                <button type="button" className="dp-step" onClick={() => (click(), setFolga((f) => Math.max(1, f - 1)))} aria-label={tx('Menos')}>
                  −
                </button>
                <input className="dp-input dp-cost" type="number" min="1" max="30" value={folga} onChange={(e) => setFolga(Math.max(1, Math.min(30, Math.round(Number(e.target.value)) || 1)))} aria-label={tx('Dias de folga')} />
                <button type="button" className="dp-step" onClick={() => (click(), setFolga((f) => Math.min(30, f + 1)))} aria-label={tx('Mais')}>
                  +
                </button>
                <span className="dp-folga-txt">{folga === 1 ? tx('dia de folga') : tx('dias de folga')}</span>
              </>
            )}
          </div>
        </div>
      </div>
      <div className="dp-emoji-pick" role="listbox" aria-label={tx('Emoji')}>
        {QUICK_EMOJIS.map((e) => (
          <button key={e} type="button" className={emoji === e ? 'on' : ''} onClick={() => (click(), setEmoji(e))}>
            {e}
          </button>
        ))}
        {emoji && !QUICK_EMOJIS.includes(emoji) && (
          <button type="button" className="on" title={tx('Emoji escolhido')}>
            {emoji}
          </button>
        )}
        <EmojiTableButton onPick={setEmoji} playSound={playSound} />
      </div>
      <div className="dp-editor-btns">
        <button type="button" className="dp-btn" onClick={() => (click(), onCancel())}>
          {tx('Cancelar')}
        </button>
        <button type="button" className="dp-btn primary" disabled={!name.trim()} onClick={save}>
          {initial ? tx('Salvar') : tx('Criar recompensa')}
        </button>
      </div>
    </div>
  );
}

function RewardCard({ r, diamonds, stats, onBuy, onEdit, onDelete, playSound, drag }) {
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState(false);
  const can = diamonds >= r.cost;
  const pct = Math.min(1, diamonds / r.cost);
  useEffect(() => {
    if (!confirm) return undefined;
    const t = setTimeout(() => setConfirm(false), 4000);
    return () => clearTimeout(t);
  }, [confirm]);
  const d = drag ? drag.item(r.id) : { className: '' };
  return (
    <div {...d} className={`dp-card dp-reward ${can ? 'can' : ''} ${done ? 'done' : ''} ${d.className}`}>
      <span className="dp-grip" title={tx('Arraste para reorganizar')}>
        ⠿
      </span>
      <div className="dp-reward-tools">
        <button type="button" title={tx('Editar')} onClick={onEdit}>
          ✏️
        </button>
        <button type="button" title={tx('Apagar')} onClick={onDelete}>
          🗑
        </button>
      </div>
      <span className="dp-emoji">{r.emoji}</span>
      <b className="dp-reward-name">{tx(r.name)}</b>
      {r.folga > 0 && (
        <span className="dp-folga-chip" title={tx('Resgatar dá {n} dia(s) de folga extra nas Rotinas', { n: r.folga })}>
          <b className="dp-folga-badge" aria-hidden="true">F</b> {r.folga === 1 ? tx('1 folga') : tx('{n} folgas', { n: r.folga })}
        </span>
      )}
      <span className="dp-price">
        {r.cost} <i>💎</i>
      </span>
      <div className="dp-progress" title={`${Math.min(diamonds, r.cost)} / ${r.cost} 💎`}>
        <div style={{ width: `${pct * 100}%` }} />
      </div>
      <small className="dp-reward-sub">
        {done ? tx('Resgatada! Aproveite 🎉') : can ? tx('Você já pode resgatar') : tx('Faltam {n} 💎', { n: r.cost - diamonds })}
        {stats && stats.n > 0 ? ` · ${tx('resgatada {n}x', { n: stats.n })}` : ''}
      </small>
      <button
        type="button"
        className={`dp-btn primary dp-buy ${confirm ? 'confirm' : ''}`}
        disabled={!can && !done}
        onClick={() => {
          if (done) return;
          if (!confirm) {
            playSound && playSound('click');
            setConfirm(true);
            return;
          }
          setConfirm(false);
          if (onBuy()) {
            setDone(true);
            setTimeout(() => setDone(false), 2600);
          }
        }}
      >
        {done ? `✔ ${tx('Resgatada')}` : confirm ? tx('Confirmar −{n} 💎', { n: r.cost }) : tx('Resgatar')}
      </button>
    </div>
  );
}

function StreakCard({ diamonds, onSpend, playSound }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const on = () => setTick((n) => n + 1);
    window.addEventListener('orbe-activity-changed', on);
    return () => window.removeEventListener('orbe-activity-changed', on);
  }, []);
  const days = dailyStats();
  const prot = readActivity().protected || {};
  const st = streaks(days, prot);
  const today = actDayKey(new Date());
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const yest = actDayKey(y);
  const covered = (k) => isActiveDay(days[k]) || prot[k];
  const protect = (k, label) => {
    if (onSpend && onSpend(STREAK_COST, label, 'streak', { day: k })) {
      protectDay(k);
      playSound && playSound('train');
    } else playSound && playSound('error');
  };
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const k = actDayKey(d);
    return { k, d, active: isActiveDay(days[k]), prot: Boolean(prot[k]) };
  });
  const yNeeds = !covered(yest);
  return (
    <section className="dp-card dp-side dp-streak">
      <header>
        <span className="dp-side-ico">🛡️</span>
        <div>
          <b>{tx('Sequência')}</b>
          <small>{tx('Proteja um dia vazio por {n} 💎', { n: STREAK_COST })}</small>
        </div>
      </header>
      <div className="dp-streak-num">
        <span className="dp-flame">🔥</span>
        <b>{st.current}</b>
        <small>
          {st.current === 1 ? tx('dia seguido') : tx('dias seguidos')} · {tx('melhor')} {st.best}
        </small>
      </div>
      <div className="dp-week">
        {week.map((x) => (
          <div key={x.k} className={`dp-day ${x.active ? 'on' : x.prot ? 'prot' : ''} ${x.k === today ? 'today' : ''}`} title={x.d.toLocaleDateString()}>
            <small>{x.d.toLocaleDateString(getLocale(), { weekday: 'narrow' })}</small>
            <span>{x.active ? '🔥' : x.prot ? '🛡️' : ''}</span>
          </div>
        ))}
      </div>
      {yNeeds && <div className="dp-alert">⚠️ {tx('Ontem ficou vazio: proteja para não perder a sequência')}</div>}
      <div className="dp-side-btns">
        <button type="button" className={`dp-btn ${yNeeds ? 'primary' : ''}`} disabled={!yNeeds || diamonds < STREAK_COST} onClick={() => protect(yest, tx('Dia protegido: ontem'))}>
          🛡️ {tx('Ontem')} · {STREAK_COST} 💎
        </button>
        <button type="button" className="dp-btn" disabled={covered(today) || diamonds < STREAK_COST} onClick={() => protect(today, tx('Dia protegido: hoje'))}>
          📅 {tx('Hoje')} · {STREAK_COST} 💎
        </button>
      </div>
    </section>
  );
}


// 🪙 moedas do Santuário → diamantes (500 = 1)
export { COINS_PER_DIAMOND };
function useCoins() {
  const [n, setN] = useState(() => loadGarden().coins || 0);
  useEffect(() => {
    const on = () => setN(loadGarden().coins || 0);
    window.addEventListener('orbe-garden-changed', on);
    window.addEventListener('focus', on);
    return () => {
      window.removeEventListener('orbe-garden-changed', on);
      window.removeEventListener('focus', on);
    };
  }, []);
  return n;
}
function ExchangeCard({ onExchange, playSound }) {
  const coins = useCoins();
  const can = Math.floor(coins / COINS_PER_DIAMOND);
  const pct = Math.min(100, ((coins % COINS_PER_DIAMOND) / COINS_PER_DIAMOND) * 100);
  const trade = (n) => {
    // lê de novo na hora (o Santuário pode ter mudado as moedas)
    const g = loadGarden();
    const cost = n * COINS_PER_DIAMOND;
    if (!onExchange || n <= 0 || (g.coins || 0) < cost) {
      playSound && playSound('error');
      return;
    }
    saveGarden({ ...g, coins: (g.coins || 0) - cost });
    window.dispatchEvent(new Event('orbe-garden-changed'));
    onExchange(n, tx('{c} moedas do Santuário', { c: cost }));
    playSound && playSound('train');
  };
  return (
    <section className="dp-card dp-side dp-exchange">
      <header>
        <span className="dp-side-ico">🪙</span>
        <div>
          <b>{tx('Trocar moedas')}</b>
          <small>{tx('{n} moedas do Santuário = 1 💎', { n: COINS_PER_DIAMOND })}</small>
        </div>
      </header>
      <div className="dp-energy-num">
        <b>{coins}</b>
        <small>🪙</small>
      </div>
      <div className="dp-exchange-bar" title={tx('Falta {n} moedas para o próximo 💎', { n: COINS_PER_DIAMOND - (coins % COINS_PER_DIAMOND) })}>
        <i style={{ width: `${pct}%` }} />
      </div>
      <small className="dp-exchange-hint">
        {can > 0 ? tx('Dá para trocar por {n} 💎', { n: can }) : tx('Faltam {n} moedas para o próximo 💎', { n: COINS_PER_DIAMOND - coins })}
      </small>
      <div className="dp-exchange-btns">
        <button type="button" className="dp-btn primary" disabled={can < 1} onClick={() => trade(1)}>
          🪙 {COINS_PER_DIAMOND} → 1 💎
        </button>
        <button type="button" className="dp-btn" disabled={can < 2} onClick={() => trade(can)}>
          {tx('Tudo')} {can >= 2 ? `(${can} 💎)` : ''}
        </button>
      </div>
    </section>
  );
}

export function DiamondHistoryModal({ isOpen, onClose, diamondLog = [], diamonds = 0, playSound, onSpend, onExchange, profileId }) {
  const [list, setList] = useState(() => readShop(profileId));
  const [editing, setEditing] = useState(null); // id ou 'new'
  const [histOpen, setHistOpen] = useState(false);
  useEffect(() => setList(readShop(profileId)), [profileId, isOpen]);
  // arrastar para reorganizar as recompensas
  const drag = useDragReorder(
    (a, b) =>
      setList((prev) => {
        const arr = [...prev];
        const from = arr.findIndex((x) => x.id === a);
        const to = arr.findIndex((x) => x.id === b);
        if (from < 0 || to < 0 || from === to) return prev;
        const [it] = arr.splice(from, 1);
        arr.splice(to, 0, it);
        saveShop(profileId, arr);
        return arr;
      }),
    { disabled: editing !== null, onDrop: () => playSound && playSound('click') }
  );
  if (!isOpen) return null;

  const click = () => playSound && playSound('click');
  const close = () => {
    click();
    onClose();
  };
  const put = (next) => {
    setList(next);
    saveShop(profileId, next);
  };
  const todayKey = toDayKey(new Date());
  const earnedToday = diamondLog.filter((e) => e.at && toDayKey(new Date(e.at)) === todayKey && e.amount > 0).reduce((n, e) => n + e.amount, 0);
  const earnedAll = diamondLog.filter((e) => e.amount > 0).reduce((n, e) => n + e.amount, 0);
  const spentAll = diamondLog.filter((e) => e.amount < 0).reduce((n, e) => n - e.amount, 0);
  const rewardsTaken = diamondLog.filter((e) => e.source === 'reward');
  // quantas vezes cada recompensa foi resgatada (pelo nome)
  const statsOf = (r) => ({ n: rewardsTaken.filter((e) => e.reward === r.name || e.label === `${r.emoji} ${r.name}`).length });
  const affordable = list.filter((r) => diamonds >= r.cost).length;
  const logged = diamondLog.reduce((n, e) => n + (e.amount || 0), 0);
  const beforeHistory = diamonds - logged;

  return (
    <div className="modal-backdrop high-z-backdrop dp-backdrop" onClick={close}>
      <div className="dp-window" role="dialog" aria-label={tx('Diamantes')} onClick={(e) => e.stopPropagation()}>
        <FloatingEmojis set={DP_FLOAT} />
        <button type="button" className="dh-close dp-close" onClick={close} title={tx('Fechar (Esc)')}>
          ✕
        </button>

        {/* ---------- saldo ---------- */}
        <div className="dp-hero">
          <div className="dp-gem" aria-hidden="true">
            <span>💎</span>
          </div>
          <div className="dp-balance">
            <small>{tx('Seus diamantes')}</small>
            <b>{diamonds}</b>
            <span>{affordable > 0 ? tx('Dá para resgatar {n} recompensa(s) agora', { n: affordable }) : list.length ? tx('Continue: missões e listas completas dão diamantes') : tx('Crie sua primeira recompensa abaixo')}</span>
          </div>
          <div className="dp-hero-stats">
            <div>
              <b>+{earnedToday}</b>
              <small>{tx('hoje')}</small>
            </div>
            <div>
              <b>{earnedAll}</b>
              <small>{tx('ganhos')}</small>
            </div>
            <div>
              <b>{spentAll}</b>
              <small>{tx('usados')}</small>
            </div>
            <button type="button" className="dp-hist-tile" onClick={() => (click(), setHistOpen(true))} title={tx('Ver o histórico completo')}>
              <b>📜</b>
              <small>
                {tx('Histórico')}
                {diamondLog.length ? ` · ${diamondLog.length}` : ''}
              </small>
            </button>
          </div>
          <div className="dp-earn">
            <small>{tx('Como ganhar')}</small>
            <span>📜 {tx('Missão diária')} +1</span>
            <span>✅ {tx('Lista completa')} +1</span>
            <span>🎉 {tx('Todas as missões do dia')}</span>
            <span>🏔️ {tx('Marco concluído')} +4</span>
          </div>
        </div>

        <div className="dp-main">
          {/* ---------- recompensas (o destaque) ---------- */}
          <section className="dp-rewards">
            <header className="dp-section-head">
              <div>
                <h3>🎁 {tx('Suas recompensas')}</h3>
                <p>{tx('Escreva o que é, escolha o emoji e o preço. Mereceu? Resgate sem culpa.')}</p>
              </div>
              {editing !== 'new' && (
                <button type="button" className="dp-btn primary" onClick={() => (click(), setEditing('new'))}>
                  <RtIcon name="plus" size={15} /> {tx('Nova recompensa')}
                </button>
              )}
            </header>
            <div className="dp-grid" {...drag.container}>
              {editing === 'new' && (
                <RewardEditor
                  playSound={playSound}
                  onCancel={() => setEditing(null)}
                  onSave={(v) => {
                    put([...list, { id: `r${Date.now().toString(36)}`, ...v }]);
                    click();
                    setEditing(null);
                  }}
                />
              )}
              {list.map((r) =>
                editing === r.id ? (
                  <RewardEditor
                    key={r.id}
                    initial={r}
                    playSound={playSound}
                    onCancel={() => setEditing(null)}
                    onSave={(v) => {
                      put(list.map((x) => (x.id === r.id ? { ...x, ...v } : x)));
                      click();
                      setEditing(null);
                    }}
                  />
                ) : (
                  <RewardCard
                    key={r.id}
                    r={r}
                    diamonds={diamonds}
                    stats={statsOf(r)}
                    drag={drag}
                    playSound={playSound}
                    onEdit={() => (click(), setEditing(r.id))}
                    onDelete={() => (click(), put(list.filter((x) => x.id !== r.id)))}
                    onBuy={() => {
                      const ok = onSpend && onSpend(r.cost, `${r.emoji} ${r.name}`, 'reward', { reward: r.name });
                      // F: as folgas ficam pendentes nas Rotinas (usa escolhendo os dias lá)
                      if (ok && r.folga > 0) addFolgaCredits(r.folga);
                      playSound && playSound(ok ? 'train' : 'error');
                      return ok;
                    }}
                  />
                )
              )}
              {!list.length && editing !== 'new' && (
                <button type="button" className="dp-card dp-add" onClick={() => (click(), setEditing('new'))}>
                  <span>➕</span>
                  <b>{tx('Crie sua primeira recompensa')}</b>
                  <small>{tx('Ex.: um filme, um doce, uma tarde livre')}</small>
                </button>
              )}
            </div>
          </section>

          {/* ---------- ao lado: sequência e troca de moedas ---------- */}
          <aside className="dp-aside">
            <StreakCard diamonds={diamonds} onSpend={onSpend} playSound={playSound} />
            <ExchangeCard onExchange={onExchange} playSound={playSound} />
          </aside>
        </div>

        {histOpen && (
          <LedgerWindow
            title={tx('Histórico de diamantes')}
            icon="💎"
            unit="💎"
            accent="#38bdf8"
            playSound={playSound}
            onClose={() => setHistOpen(false)}
            stats={[
              { label: tx('Saldo atual'), value: `${diamonds} 💎`, main: true },
              { label: tx('Ganhos hoje'), value: `+${earnedToday}` },
              { label: tx('Ganhos no total'), value: `+${earnedAll}` },
              { label: tx('Usados'), value: spentAll },
              { label: tx('Recompensas resgatadas'), value: rewardsTaken.length }
            ]}
            entries={diamondLog.map((e) => {
              const meta = SOURCE_META[e.source] || SOURCE_META.manual;
              const d = e.at ? new Date(e.at) : null;
              return { id: e.id, at: d && !isNaN(d.getTime()) ? d : null, amount: e.amount || 0, title: entryTitle(e), sub: entrySubtitle(e), icon: meta.icon, catIcon: meta.icon, cat: tx(meta.label) };
            })}
            footnote={beforeHistory !== 0 ? `${beforeHistory > 0 ? `+${beforeHistory}` : beforeHistory} ${tx('💎 de antes do histórico começar a ser registrado.')}` : null}
          />
        )}
      </div>
    </div>
  );
}

// ---------- Histórico de Missões (📜 na janela de Missões) — mesmo estilo do 💎 ----------
export function MissionHistoryModal({ isOpen, onClose, diamondLog = [], playSound }) {
  if (!isOpen) return null;
  const entries = diamondLog.filter((e) => e.source === 'mission' || e.source === 'bonus' || e.source === 'milestone');
  const missions = entries.filter((e) => e.source === 'mission');
  const miles = entries.filter((e) => e.source === 'milestone');
  const earned = entries.reduce((n, e) => n + (e.amount || 0), 0);
  const todayKey = toDayKey(new Date());
  const today = entries.filter((e) => e.at && toDayKey(new Date(e.at)) === todayKey);
  const activeDays = new Set(missions.filter((e) => e.at).map((e) => toDayKey(new Date(e.at)))).size;
  return (
    <LedgerWindow
      title={tx('Histórico de missões')}
      icon="📜"
      unit="💎"
      accent="#f59e0b"
      playSound={playSound}
      onClose={onClose}
      stats={[
        { label: tx('Diamantes ganhos'), value: `+${earned} 💎`, main: true },
        { label: tx('Hoje'), value: `+${today.reduce((n, e) => n + (e.amount || 0), 0)}` },
        { label: tx('Missões diárias'), value: missions.length },
        { label: tx('Marcos'), value: miles.length },
        { label: tx('Dias com missões'), value: activeDays }
      ]}
      entries={entries.map((e) => {
        const meta = SOURCE_META[e.source] || SOURCE_META.manual;
        const d = e.at ? new Date(e.at) : null;
        return { id: e.id, at: d && !isNaN(d.getTime()) ? d : null, amount: e.amount || 0, title: entryTitle(e), sub: entrySubtitle(e), icon: e.source === 'milestone' && e.emoji ? e.emoji : meta.icon, catIcon: meta.icon, cat: tx(meta.label) };
      })}
    />
  );
}
