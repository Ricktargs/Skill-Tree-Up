// =========================================================
// ✨ JANELA DO XP GERAL (no mesmo estilo da janela dos diamantes)
// Nível, patente, barra até o próximo nível, ganhos de hoje / 7 dias,
// XP por categoria e últimos ganhos. Dentro dela: 📜 Histórico (janela
// própria) e 📊 Níveis (tabela de patentes).
// =========================================================
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { tx, getLocale } from '../i18n/index.jsx';
import LedgerWindow from './LedgerWindow.jsx';
import './XpPanel.css';

// "dd/mm/aaaa, hh:mm:ss" (como é salvo) → Date
const parseBr = (str) => {
  const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[^\d]+(\d{1,2}):(\d{2}))?/.exec(String(str || ''));
  return m ? new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 12), +(m[5] || 0)) : null;
};
const iconOf = (t) => (t.startsWith('✅') ? '✅' : t.startsWith('Evolução') ? '⬆️' : t.startsWith('🎴') ? '🎴' : /transfer/i.test(t) ? '✉️' : '✨');
const subOf = (t) => (t.startsWith('✅') ? 'Tarefa' : t.startsWith('🎴') ? 'Flashcards' : t.startsWith('Evolução') ? 'Nível de habilidade' : '');
const fmt = (n) => (n >= 10000 ? `${(n / 1000).toFixed(1).replace('.0', '')} mil` : String(n));

export default function XpPanel({ open, onClose, playSound, xpHistory = [], totalXp = 0, playerLevel = 1, rank = '', progress = 0, needed = 1, onOpenLevels }) {
  const [hist, setHist] = useState(false);
  const entries = useMemo(
    () =>
      (xpHistory || []).map((it, i) => {
        const t = String(it.title || '');
        return {
          id: it.id || `x${i}`,
          at: parseBr(it.date),
          amount: Number(it.amount) || 0,
          title: t.replace(/^✅ Tarefa: /, '').replace(/^🎴 Flashcards: /, ''),
          sub: tx(subOf(t)),
          icon: iconOf(t),
          cat: it.category || tx('Geral')
        };
      }),
    [xpHistory]
  );
  if (!open) return null;
  const click = () => playSound && playSound('click');
  const close = () => (click(), onClose());
  const today = new Date().toDateString();
  const weekAgo = Date.now() - 7 * 86400000;
  const xpToday = entries.filter((e) => e.at && e.at.toDateString() === today).reduce((n, e) => n + e.amount, 0);
  const xpWeek = entries.filter((e) => e.at && e.at.getTime() >= weekAgo).reduce((n, e) => n + e.amount, 0);
  const pct = Math.min(1, progress / Math.max(1, needed));
  const cats = {};
  entries.forEach((e) => (cats[e.cat] = (cats[e.cat] || 0) + e.amount));
  const catList = Object.entries(cats)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const catMax = Math.max(1, ...catList.map((c) => c[1]));
  const recent = [...entries].sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 6);

  return createPortal(
    <div className="modal-backdrop high-z-backdrop xpp-backdrop" onClick={close}>
      <div className="xpp-window" role="dialog" aria-label={tx('XP Geral')} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="dh-close xpp-close" onClick={close} title={tx('Fechar (Esc)')}>
          ✕
        </button>

        <div className="xpp-hero">
          <div className="xpp-orb" aria-hidden="true">
            <span>✨</span>
          </div>
          <div className="xpp-level">
            <small>{tx('XP Geral')}</small>
            <b>
              {tx('Nível')} {playerLevel}
            </b>
            <span>{tx(rank)}</span>
          </div>
          <div className="xpp-tiles">
            <div className="xpp-tile">
              <b>+{fmt(xpToday)}</b>
              <small>{tx('hoje')}</small>
            </div>
            <div className="xpp-tile">
              <b>+{fmt(xpWeek)}</b>
              <small>{tx('7 dias')}</small>
            </div>
            <div className="xpp-tile">
              <b>{fmt(totalXp)}</b>
              <small>{tx('XP total')}</small>
            </div>
            <button type="button" className="xpp-tile xpp-tile-btn" onClick={() => (click(), setHist(true))} title={tx('Ver o histórico completo')}>
              <b>📜</b>
              <small>{tx('Histórico')}</small>
            </button>
            <button
              type="button"
              className="xpp-tile xpp-tile-btn"
              onClick={() => {
                click();
                onOpenLevels && onOpenLevels();
              }}
              title={tx('Ver tabela de patentes e pontuação')}
            >
              <b>📊</b>
              <small>{tx('Níveis')}</small>
            </button>
          </div>
          <div className="xpp-progress">
            <div className="xpp-progress-labels">
              <span>
                {tx('Rumo ao nível')} {playerLevel + 1}
              </span>
              <b>
                {fmt(progress)} / {fmt(needed)} XP
              </b>
            </div>
            <div className="xpp-bar">
              <div style={{ width: `${pct * 100}%` }} />
            </div>
            <small>{tx('Faltam {n} XP', { n: fmt(Math.max(0, needed - progress)) })}</small>
          </div>
        </div>

        <div className="xpp-grid">
          <section className="xpp-card">
            <h4>🗂️ {tx('XP por categoria')}</h4>
            {!catList.length && <p className="xpp-empty">{tx('Ainda sem XP. Evolua habilidades, conclua tarefas e estude flashcards.')}</p>}
            <div className="xpp-cats">
              {catList.map(([c, v]) => (
                <div key={c} className="xpp-cat">
                  <span>{c}</span>
                  <b>+{fmt(v)}</b>
                  <i>
                    <em style={{ width: `${(v / catMax) * 100}%` }} />
                  </i>
                </div>
              ))}
            </div>
          </section>
          <section className="xpp-card">
            <header>
              <h4>🕒 {tx('Últimos ganhos')}</h4>
              {entries.length > 0 && (
                <button type="button" className="xpp-link" onClick={() => (click(), setHist(true))}>
                  {tx('ver tudo')} →
                </button>
              )}
            </header>
            {!recent.length && <p className="xpp-empty">{tx('Nada por aqui ainda.')}</p>}
            <div className="xpp-recent">
              {recent.map((e) => (
                <div key={e.id} className="xpp-row">
                  <span className="xpp-row-ico">{e.icon}</span>
                  <span className="xpp-row-text">
                    <b>{e.title}</b>
                    <small>{[e.cat, e.at ? e.at.toLocaleDateString(getLocale(), { day: '2-digit', month: 'short' }) : ''].filter(Boolean).join(' · ')}</small>
                  </span>
                  <span className="xpp-amt">+{fmt(e.amount)}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {hist && (
          <LedgerWindow
            title={tx('Histórico de XP')}
            icon="✨"
            unit="XP"
            accent="#34d399"
            playSound={playSound}
            onClose={() => setHist(false)}
            stats={[
              { label: tx('XP total da conta'), value: fmt(totalXp), main: true },
              { label: tx('Nível atual'), value: `${tx('Lvl')} ${playerLevel}` },
              { label: tx('Hoje'), value: `+${fmt(xpToday)}` },
              { label: tx('Últimos 7 dias'), value: `+${fmt(xpWeek)}` }
            ]}
            entries={entries}
          />
        )}
      </div>
    </div>,
    document.body
  );
}
