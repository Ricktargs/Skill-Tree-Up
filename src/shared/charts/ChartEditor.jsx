// =========================================================
// 📊 EDITOR DE GRÁFICO (notas e Quadro Digital)
// Prévia ao vivo + dados (nome, valor, cor), tipo, formato e estatísticas.
// =========================================================
import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { PALETTE, TYPES, chartStats, colorFor, formatNum, formatSmart, newChart, normalizeChart, renderChart } from './chartCore.js';
import './charts.css';

const UNITS = [
  ['', '', 'Número'],
  ['R$ ', '', 'R$'],
  ['', '%', '%'],
  ['', ' h', 'Horas'],
  ['', ' kg', 'kg'],
  ['custom', '', 'Outro…']
];

// "Nome<TAB>valor" ou "Nome; valor" por linha (colado do Excel / Planilhas)
function parsePasted(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const parts = l.split(/\t|;|\s{2,}/);
      if (parts.length < 2) {
        const m = /^(.*?)[\s:,=]+(-?[\d.,]+)\s*$/.exec(l);
        return m ? [m[1], m[2]] : null;
      }
      return [parts[0], parts[parts.length - 1]];
    })
    .filter(Boolean)
    .map(([label, v]) => ({ label: label.trim(), value: Number(String(v).replace(/\./g, '').replace(',', '.')) || 0 }));
}

export default function ChartEditor({ initial, onSave, onCancel, onDelete, playSound }) {
  const [m, setM] = useState(() => normalizeChart(initial || newChart('column')));
  const [paste, setPaste] = useState(null);
  const [unitCustom, setUnitCustom] = useState(() => !UNITS.some(([p, s]) => p === (initial?.prefix || '') && s === (initial?.suffix || '')));
  const click = () => playSound && playSound('click');
  const set = (patch) => setM((x) => ({ ...x, ...patch }));
  const setShow = (k, v) => setM((x) => ({ ...x, show: { ...x.show, [k]: v } }));
  const setItem = (i, patch) => setM((x) => ({ ...x, items: x.items.map((it, k) => (k === i ? { ...it, ...patch } : it)) }));
  const st = useMemo(() => chartStats(m.items), [m.items]);
  const preview = useMemo(() => renderChart(m), [m]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onCancel]);

  const unitKey = unitCustom ? 'custom' : (UNITS.find(([p, s]) => p === m.prefix && s === m.suffix) || UNITS[0]).slice(0, 2).join('|');
  const move = (i, d) =>
    setM((x) => {
      const items = [...x.items];
      const j = i + d;
      if (j < 0 || j >= items.length) return x;
      [items[i], items[j]] = [items[j], items[i]];
      return { ...x, items };
    });

  return createPortal(
    <div className="ch-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="ch-window" role="dialog" aria-label="Editar gráfico">
        <header className="ch-head">
          <span className="ch-icon">📊</span>
          <input className="ch-title" value={m.title} placeholder="Título do gráfico (opcional)" maxLength={80} onChange={(e) => set({ title: e.target.value })} />
          <button type="button" className="ch-x" onClick={onCancel} title="Fechar (Esc)" aria-label="Fechar">
            ✕
          </button>
        </header>

        <div className="ch-body">
          {/* prévia */}
          <section className="ch-preview">
            <div className="ch-types" role="tablist">
              {TYPES.map(([id, icon, name]) => (
                <button key={id} type="button" className={m.type === id ? 'on' : ''} onClick={() => (click(), set({ type: id }))}>
                  <span>{icon}</span> {name}
                </button>
              ))}
            </div>
            <div className="ch-canvas">
              <svg viewBox={`0 0 ${preview.w} ${preview.h}`} width="100%" dangerouslySetInnerHTML={{ __html: preview.inner }} />
            </div>
            <div className="ch-stats">
              {[
                ['Total', formatNum(m, st.total)],
                ['Média', formatSmart(m, st.mean)],
                ['Mediana', formatSmart(m, st.median)],
                ['Mínimo', st.min ? `${formatNum(m, st.min.value)} · ${st.min.label}` : '—'],
                ['Máximo', st.max ? `${formatNum(m, st.max.value)} · ${st.max.label}` : '—'],
                ['Amplitude', formatNum(m, st.range)],
                ['Desvio padrão', formatSmart(m, st.stdev)],
                ['Itens', String(st.n)]
              ].map(([k, v]) => (
                <div key={k} className="ch-stat">
                  <small>{k}</small>
                  <b title={v}>{v}</b>
                </div>
              ))}
            </div>
          </section>

          {/* dados e ajustes */}
          <section className="ch-side">
            <div className="ch-block">
              <header>
                <h4>Dados</h4>
                <button type="button" className="ch-link" onClick={() => (click(), setPaste(paste === null ? '' : null))}>
                  {paste === null ? '📋 Colar do Excel/Planilhas' : 'Voltar'}
                </button>
              </header>
              {paste !== null ? (
                <div className="ch-paste">
                  <textarea autoFocus value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'Uma linha por item:\nVendas Jan\t120\nVendas Fev; 98'} rows={7} />
                  <button
                    type="button"
                    className="ch-btn primary"
                    disabled={!parsePasted(paste).length}
                    onClick={() => {
                      const rows = parsePasted(paste);
                      set({ items: rows.map((r, i) => ({ ...r, color: colorFor(i) })) });
                      setPaste(null);
                      click();
                    }}
                  >
                    Usar {parsePasted(paste).length} itens
                  </button>
                </div>
              ) : (
                <div className="ch-rows">
                  {m.items.map((it, i) => (
                    <div key={i} className="ch-row">
                      <label className="ch-color" style={{ background: it.color }} title="Cor">
                        <input type="color" value={it.color} onChange={(e) => setItem(i, { color: e.target.value })} />
                      </label>
                      <input className="ch-in name" value={it.label} placeholder="Nome" onChange={(e) => setItem(i, { label: e.target.value })} />
                      <input className="ch-in num" type="number" step="any" value={it.value} onChange={(e) => setItem(i, { value: e.target.value === '' ? 0 : Number(e.target.value) })} />
                      <span className="ch-pct">{Math.round(st.pct[i] || 0)}%</span>
                      <span className="ch-row-tools">
                        <button type="button" title="Subir" onClick={() => move(i, -1)} disabled={i === 0}>
                          ↑
                        </button>
                        <button type="button" title="Descer" onClick={() => move(i, 1)} disabled={i === m.items.length - 1}>
                          ↓
                        </button>
                        <button type="button" title="Apagar" onClick={() => (click(), set({ items: m.items.filter((_, k) => k !== i) }))}>
                          ✕
                        </button>
                      </span>
                    </div>
                  ))}
                  <button type="button" className="ch-add" onClick={() => (click(), set({ items: [...m.items, { label: `Item ${String.fromCharCode(65 + (m.items.length % 26))}`, value: 10, color: colorFor(m.items.length) }] }))}>
                    ＋ Adicionar item
                  </button>
                </div>
              )}
            </div>

            <div className="ch-block">
              <h4>Formato</h4>
              <div className="ch-grid2">
                <label>
                  <span>Unidade</span>
                  <select
                    value={unitKey}
                    onChange={(e) => {
                      if (e.target.value === 'custom') {
                        setUnitCustom(true);
                        return;
                      }
                      setUnitCustom(false);
                      const [p, s] = e.target.value.split('|');
                      set({ prefix: p, suffix: s });
                    }}
                  >
                    {UNITS.map(([p, s, name]) => (
                      <option key={name} value={p === 'custom' ? 'custom' : `${p}|${s}`}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Casas decimais</span>
                  <select value={m.decimals} onChange={(e) => set({ decimals: Number(e.target.value) })}>
                    {[0, 1, 2, 3].map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
                {unitCustom && (
                  <>
                    <label>
                      <span>Antes do número</span>
                      <input className="ch-in" value={m.prefix} maxLength={6} placeholder="ex.: US$ " onChange={(e) => set({ prefix: e.target.value })} />
                    </label>
                    <label>
                      <span>Depois do número</span>
                      <input className="ch-in" value={m.suffix} maxLength={10} placeholder="ex.: pts" onChange={(e) => set({ suffix: e.target.value })} />
                    </label>
                  </>
                )}
                <label>
                  <span>Ordem</span>
                  <select value={m.sort} onChange={(e) => set({ sort: e.target.value })}>
                    <option value="none">Como na lista</option>
                    <option value="desc">Maior → menor</option>
                    <option value="asc">Menor → maior</option>
                  </select>
                </label>
                <label>
                  <span>Cores</span>
                  <button type="button" className="ch-btn" onClick={() => (click(), set({ items: m.items.map((it, i) => ({ ...it, color: colorFor(i) })) }))}>
                    <i className="ch-pal">
                      {PALETTE.slice(0, 5).map((c) => (
                        <em key={c} style={{ background: c }} />
                      ))}
                    </i>
                    Padrão
                  </button>
                </label>
              </div>
              <div className="ch-toggles">
                {[
                  ['values', 'Valores'],
                  ['percent', 'Porcentagem'],
                  ['legend', 'Legenda'],
                  ['grid', 'Grade'],
                  ['stats', 'Estatísticas no gráfico']
                ].map(([k, name]) => (
                  <button key={k} type="button" className={`ch-toggle ${m.show[k] ? 'on' : ''}`} onClick={() => (click(), setShow(k, !m.show[k]))} aria-pressed={m.show[k]}>
                    <i />
                    {name}
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>

        <footer className="ch-foot">
          {onDelete && (
            <button type="button" className="ch-btn danger" onClick={onDelete}>
              🗑 Apagar gráfico
            </button>
          )}
          <span />
          <button type="button" className="ch-btn" onClick={onCancel}>
            Cancelar
          </button>
          <button type="button" className="ch-btn primary" onClick={() => onSave(normalizeChart(m))}>
            {initial ? 'Salvar' : 'Inserir gráfico'}
          </button>
        </footer>
      </div>
    </div>,
    document.body
  );
}
