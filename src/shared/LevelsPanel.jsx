// =========================================================
// 📊 NÍVEIS E PATENTES (no mesmo estilo das janelas novas)
// Topo: nível, patente, barra até o próximo nível e até a próxima patente.
// Embaixo: a trilha das patentes (conquistadas, atual e as que faltam).
// =========================================================
import React from 'react';
import { createPortal } from 'react-dom';
import { tx } from '../i18n/index.jsx';
import './LevelsPanel.css';

export const RANKS = [
  { level: 1, rank: 'Aprendiz I' },
  { level: 40, rank: 'Aprendiz II' },
  { level: 80, rank: 'Aprendiz III' },
  { level: 120, rank: 'Intermediário I' },
  { level: 160, rank: 'Intermediário II' },
  { level: 200, rank: 'Intermediário III' },
  { level: 240, rank: 'Especialista I' },
  { level: 280, rank: 'Especialista II' },
  { level: 320, rank: 'Especialista III' },
  { level: 360, rank: 'Mestre I' },
  { level: 400, rank: 'Mestre II' },
  { level: 440, rank: 'Mestre III' },
  { level: 500, rank: 'Mago Supremo' } // nível máximo
];
// emblema e cor de cada família de patente
const FAMILY = [
  ['Aprendiz', '🌱', '#4ade80'],
  ['Intermediário', '⚔️', '#38bdf8'],
  ['Especialista', '🛡️', '#a78bfa'],
  ['Mestre', '👑', '#f59e0b'],
  ['Mago', '🔮', '#f472b6']
];
const famOf = (rank) => FAMILY.find(([f]) => rank.startsWith(f)) || FAMILY[0];
const fmt = (n) => Math.round(n).toLocaleString();

export default function LevelsPanel({ open, onClose, playSound, playerLevel = 1, progress = 0, needed = 1, xpFor }) {
  if (!open) return null;
  const close = () => {
    playSound && playSound('click');
    onClose();
  };
  // XP acumulado para chegar no nível L
  const cum = (L) => {
    let n = 0;
    for (let i = 1; i < L; i++) n += xpFor(i);
    return n;
  };
  const curIdx = RANKS.reduce((k, r, i) => (playerLevel >= r.level ? i : k), 0);
  const cur = RANKS[curIdx];
  const next = RANKS[curIdx + 1] || null;
  const [, curIcon, curColor] = famOf(cur.rank);
  const myXp = cum(playerLevel) + progress;
  const toNextRankXp = next ? Math.max(0, cum(next.level) - myXp) : 0;
  const rankPct = next ? Math.min(1, (playerLevel - cur.level) / (next.level - cur.level)) : 1;
  const pct = Math.min(1, progress / Math.max(1, needed));

  return createPortal(
    <div className="modal-backdrop high-z-backdrop lv-backdrop" onClick={close}>
      <div className="lv-window" style={{ '--lv-a': curColor }} role="dialog" aria-label={tx('Níveis e patentes')} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="dh-close lv-close" onClick={close} title={tx('Fechar (Esc)')}>
          ✕
        </button>

        <div className="lv-hero">
          <div className="lv-emblem" aria-hidden="true">
            <span>{curIcon}</span>
          </div>
          <div className="lv-now">
            <small>{tx('Sua patente')}</small>
            <b>{tx(cur.rank)}</b>
            <span>
              {tx('Nível')} {playerLevel} · {fmt(myXp)} XP {tx('no total')}
            </span>
          </div>
          <div className="lv-bars">
            <div className="lv-bar-row">
              <span>
                {tx('Até o nível')} {playerLevel + 1}
              </span>
              <b>
                {fmt(progress)} / {fmt(needed)} XP
              </b>
            </div>
            <div className="lv-bar">
              <div style={{ width: `${pct * 100}%` }} />
            </div>
            {next ? (
              <>
                <div className="lv-bar-row">
                  <span>
                    {tx('Até')} {tx(next.rank)}
                  </span>
                  <b>
                    {next.level - playerLevel} {tx('níveis')} · {fmt(toNextRankXp)} XP
                  </b>
                </div>
                <div className="lv-bar thin">
                  <div style={{ width: `${rankPct * 100}%` }} />
                </div>
              </>
            ) : (
              <small className="lv-max">{tx('Você chegou na patente máxima!')} 🔮</small>
            )}
          </div>
        </div>

        <div className="lv-trail-head">
          <h4>🗺️ {tx('Trilha das patentes')}</h4>
          <small>{tx('A patente muda a cada 40 níveis. Cada nível pede um pouco mais de XP que o anterior.')}</small>
        </div>
        <div className="lv-trail">
          {RANKS.map((r, i) => {
            const [, icon, color] = famOf(r.rank);
            const state = i < curIdx ? 'done' : i === curIdx ? 'cur' : 'lock';
            return (
              <div key={r.level} className={`lv-step ${state}`} style={{ '--c': color }}>
                <span className="lv-dot">{state === 'done' ? '✓' : icon}</span>
                <div className="lv-step-text">
                  <b>{tx(r.rank)}</b>
                  <small>
                    {tx('Nível')} {tx(r.level)} · {fmt(cum(r.level))} XP
                  </small>
                </div>
                {state === 'cur' && <span className="lv-tag">{tx('Você está aqui')}</span>}
                {state === 'lock' && <span className="lv-lock">🔒</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>,
    document.body
  );
}
