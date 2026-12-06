// =========================================================
// 🎲 EDITOR DE CHANCES DE DIAMANTES
// Faixas { d: diamantes, w: peso }. A % de cada uma é w / soma.
// Barra colorida mostra a divisão; "média" é o valor esperado.
// =========================================================
import React, { useState } from 'react';
import { tx } from '../i18n/index.jsx';
import { expectedDiamonds, fmtPct, oddsBreakdown } from '../shared/missionOdds.js';

const COLORS = ['#38bdf8', '#a78bfa', '#34d399', '#f472b6', '#facc15', '#fb923c', '#f87171', '#22d3ee'];

export function OddsBar({ odds, fallback, compact = false }) {
  const list = oddsBreakdown(odds, fallback);
  return (
    <div className={`od-bar ${compact ? 'compact' : ''}`} aria-hidden="true">
      {list.map((o, i) => (
        <span key={`${o.d}_${i}`} style={{ flexGrow: Math.max(o.pct, 0.0001), background: COLORS[i % COLORS.length] }} title={`${o.d} 💎 · ${fmtPct(o.pct)}`}>
          {!compact && o.pct >= 9 ? `${o.d}💎 ${fmtPct(o.pct)}` : ''}
        </span>
      ))}
    </div>
  );
}

// Resumo curto: "1💎 49% · 2💎 49% · 5💎 2%"
export function oddsSummary(odds, fallback) {
  return oddsBreakdown(odds, fallback)
    .map((o) => `${o.d}💎 ${fmtPct(o.pct)}`)
    .join(' · ');
}

export default function OddsEditor({ value, fallback, presets = [], onSave, onCancel, onReset, isCustom, playSound }) {
  const start = oddsBreakdown(value, fallback);
  const total0 = start.reduce((s, o) => s + o.w, 0) || 1;
  // edita em porcentagem (mais fácil de entender)
  const [rows, setRows] = useState(() => start.map((o) => ({ d: o.d, p: Math.round((o.w / total0) * 1000) / 10 })));
  const click = () => playSound && playSound('click');
  const sum = rows.reduce((s, r) => s + (Number(r.p) || 0), 0);
  const valid = rows.filter((r) => Number(r.d) > 0 && Number(r.p) > 0);
  const asOdds = valid.map((r) => ({ d: Math.round(Number(r.d)), w: Number(r.p) }));
  const set = (i, k, v) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const off = Math.abs(sum - 100) > 0.05;

  const balance = () => {
    // ajusta a faixa mais provável para fechar 100%
    if (!rows.length) return;
    click();
    let big = 0;
    rows.forEach((r, i) => {
      if ((Number(r.p) || 0) > (Number(rows[big].p) || 0)) big = i;
    });
    const rest = rows.reduce((s, r, i) => (i === big ? s : s + (Number(r.p) || 0)), 0);
    set(big, 'p', Math.max(0, Math.round((100 - rest) * 10) / 10));
  };

  return (
    <div className="od-editor" onPointerDown={(e) => e.stopPropagation()}>
      <div className="od-head">
        <b>🎲 {tx('Chances de diamantes')}</b>
        {isCustom ? <span className="od-tag">{tx('personalizado')}</span> : <span className="od-tag muted">{tx('padrão')}</span>}
      </div>

      {presets.length > 0 && (
        <div className="od-presets">
          {presets.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => {
                click();
                const t = p.odds.reduce((s, o) => s + o.w, 0) || 1;
                setRows(p.odds.map((o) => ({ d: o.d, p: Math.round((o.w / t) * 1000) / 10 })));
              }}
            >
              {p.icon} {tx(p.name)}
            </button>
          ))}
        </div>
      )}

      <div className="od-rows">
        {rows.map((r, i) => (
          <div className="od-row" key={i}>
            <i className="od-dot" style={{ background: COLORS[i % COLORS.length] }} />
            <label className="od-field">
              <input type="number" min="1" max="999" value={r.d} onChange={(e) => set(i, 'd', e.target.value)} aria-label={tx('Diamantes')} />
              <span>💎</span>
            </label>
            <input
              className="od-range"
              type="range"
              min="0"
              max="100"
              step="0.5"
              value={Number(r.p) || 0}
              onChange={(e) => set(i, 'p', Number(e.target.value))}
              style={{ '--od-c': COLORS[i % COLORS.length] }}
              aria-label={tx('Chance')}
            />
            <label className="od-field pct">
              <input type="number" min="0" max="100" step="0.5" value={r.p} onChange={(e) => set(i, 'p', e.target.value)} aria-label={tx('Chance em %')} />
              <span>%</span>
            </label>
            <button type="button" className="od-x" title={tx('Remover faixa')} disabled={rows.length <= 1} onClick={() => (click(), setRows((rs) => rs.filter((_, j) => j !== i)))}>
              ✕
            </button>
          </div>
        ))}
      </div>

      <div className="od-tools">
        <button
          type="button"
          className="od-link"
          disabled={rows.length >= 8}
          onClick={() => {
            click();
            const maxD = rows.reduce((m, r) => Math.max(m, Number(r.d) || 0), 0);
            setRows((rs) => [...rs, { d: maxD + 1, p: 5 }]);
          }}
        >
          ➕ {tx('Faixa')}
        </button>
        <span className={`od-sum ${off ? 'off' : ''}`}>
          {tx('Total')}: {fmtPct(sum)}
          {off && (
            <button type="button" className="od-link" onClick={balance}>
              {tx('Ajustar para 100%')}
            </button>
          )}
        </span>
      </div>

      {asOdds.length > 0 && (
        <>
          <OddsBar odds={asOdds} fallback={fallback} />
          <small className="od-avg">
            {tx('Média por conclusão')}: <b>≈ {expectedDiamonds(asOdds, fallback).toFixed(2).replace('.', ',')} 💎</b>
            {off ? ` · ${tx('as % são proporcionais entre si')}` : ''}
          </small>
        </>
      )}

      <div className="od-btns">
        {isCustom && onReset && (
          <button type="button" className="ms-btn ghost" onClick={() => (click(), onReset())}>
            ↺ {tx('Voltar ao padrão')}
          </button>
        )}
        <span style={{ flex: 1 }} />
        <button type="button" className="ms-btn" onClick={() => (click(), onCancel())}>
          {tx('Cancelar')}
        </button>
        <button type="button" className="ms-btn primary" disabled={!asOdds.length} onClick={() => (click(), onSave(asOdds))}>
          {tx('Salvar chances')}
        </button>
      </div>
    </div>
  );
}
