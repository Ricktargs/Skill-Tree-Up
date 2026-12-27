// =========================================================
// EDITOR DE GRÁFICO (notas e Quadro Digital)
// Prévia ao vivo + dados (nome, valor, cor), tipo, formato e estatísticas.
// =========================================================
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PALETTES, TYPES, chartStats, colorFor, newChart, NEW_PLACE, normalizeChart, orientOf, PIC_ZOOM, placePicture, renderChart, setOrient, statName, STATS } from './chartCore.js';
import { addItem, clearDate, copyDate, dateLabel, datesOf, hiddenItems, inherited, patchItem, putRows, removeItem, trimDetails, MAX_DETAILS, restoreItem, shareItem, sourceOf, viewChart } from './chartDates.js';
import DatePick from './ChartDates.jsx';
import { parseRows } from './chartParse.js';
import { GIF_MAX, chartImage, isGif } from './chartSelection.js';
import RtIcon from '../../rotinas/RtIcon.jsx';
import './charts.css';
import { tx } from '../../i18n/index.jsx';

const UNITS = [
  ['', '', 'Número'],
  ['R$ ', '', 'R$'],
  ['', '%', '%'],
  ['', ' h', 'Horas'],
  ['', ' kg', 'kg'],
  ['custom', '', 'Outro…']
];

const newId = () => `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const parsePasted = (text) => parseRows(text).rows;

const Swatches = ({ colors }) => (
  <i className="ch-pal">
    {colors.slice(0, 5).map((c) => (
      <em key={c} style={{ background: c }} />
    ))}
  </i>
);

/** botão que abre uma janelinha (clicar fora ou Esc fecha só ela) */
function PopButton({ label, title, width, popLabel, className = '', children }) {
  const [at, setAt] = useState(null); // onde a janelinha abre (null = fechada)
  useEffect(() => {
    if (!at) return undefined;
    const close = () => setAt(null);
    window.addEventListener('orbe-chart-pop-close', close); // Esc (ver o editor)
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('orbe-chart-pop-close', close);
      window.removeEventListener('resize', close);
    };
  }, [at]);
  return (
    <>
      <button
        type="button"
        className={`ch-btn ch-pop-btn ${className}`}
        aria-haspopup="dialog"
        aria-expanded={Boolean(at)}
        title={title}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const up = r.top > window.innerHeight - r.bottom;
          const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
          const room = (up ? r.top : window.innerHeight - r.bottom) - 14;
          setAt({ left, width: Math.min(width, window.innerWidth - 16), maxHeight: room, ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }) });
        }}
      >
        {label} <RtIcon name={at ? 'up' : 'down'} size={12} />
      </button>
      {at && (
        <>
          <div className="ch-pop-shield" onPointerDown={() => setAt(null)} />
          <div className="ch-pop" role="dialog" aria-label={popLabel} style={at}>
            {children(() => setAt(null))}
          </div>
        </>
      )}
    </>
  );
}

/** a paleta atual; clicar mostra as outras */
function PalettePick({ value, onPick }) {
  const now = PALETTES.find(([id]) => id === value) || PALETTES[0];
  return (
    <PopButton
      width={260}
      popLabel={tx('Cores do gráfico')}
      title={tx('Escolher as cores do gráfico (para mudar só uma, clique no quadradinho do item)')}
      label={
        <>
          <Swatches colors={now[2]} /> {tx(now[1])}
        </>
      }
    >
      {(close) => (
        <div className="ch-pals">
          {PALETTES.map(([id, name, colors]) => (
            <button
              key={id}
              type="button"
              className={id === now[0] ? 'on' : ''}
              aria-pressed={id === now[0]}
              onClick={() => {
                onPick(id);
                close();
              }}
            >
              <Swatches colors={colors} /> {tx(name)}
            </button>
          ))}
        </div>
      )}
    </PopButton>
  );
}

/** gráficos de todas as notas, pelo nome */
function ChartList({ charts, cid, onPick, onSplit }) {
  const [q, setQ] = useState('');
  const term = q.trim().toLowerCase();
  const list = charts.filter((c) => !term || `${c.name} ${c.places.join(' ')}`.toLowerCase().includes(term));
  return (
    <div className="ch-list">
      <input className="ch-in" autoFocus value={q} placeholder={tx('Buscar pelo nome…')} aria-label={tx('Buscar gráfico')} onChange={(e) => setQ(e.target.value)} />
      {list.length === 0 && <small>{charts.length ? tx('Nenhum gráfico com esse nome.') : tx('Nenhum gráfico nas notas ainda.')}</small>}
      {list.map((c) => (
        <button key={c.model.cid || `${c.noteId}:${c.pageId || ''}:${c.index}`} type="button" className={cid && c.model.cid === cid ? 'on' : ''} onClick={() => onPick(c)}>
          <RtIcon name={(TYPES.find(([id]) => id === c.model.type) || TYPES[0])[1]} size={16} />
          <span>
            <b>{c.name}</b>
            <small>{c.places.length > 1 ? tx('{length} notas: {v2}', { length: c.places.length, v2: c.places.join(', ') }) : c.places[0]}</small>
          </span>
        </button>
      ))}
      {onSplit && (
        <button type="button" className="ch-split" onClick={onSplit} title={tx('Este lugar fica com uma cópia só dele; as outras notas não mudam mais junto')}>
          <RtIcon name="cutLink" size={14} /> {tx('Separar este das outras notas')}
        </button>
      )}
    </div>
  );
}

/** quais estatísticas aparecem no gráfico (cada uma com o valor de agora) */
function StatsPick({ m, st, onChange }) {
  const on = (id) => m.show.stats && m.stats[id];
  const count = STATS.filter(([id]) => on(id)).length;
  const apply = (isOn) => {
    const stats = Object.fromEntries(STATS.map(([id]) => [id, isOn(id)]));
    onChange(stats, Object.values(stats).some(Boolean));
  };
  return (
    <PopButton
      width={300}
      popLabel={tx('Estatísticas no gráfico')}
      title={tx('Escolher quais estatísticas aparecem no gráfico')}
      className={count ? 'has' : ''}
      label={
        <>
          <RtIcon name="chart" size={14} /> {tx('Estatísticas no gráfico')} <small className="ch-count">{count ? tx('{count} de {length}', { count: tx(count), length: STATS.length }) : tx('nenhuma')}</small>
        </>
      }
    >
      {() => (
        <div className="ch-stat-list">
          {STATS.map(([id, name, value]) => (
            <button key={id} type="button" role="switch" aria-checked={on(id)} className={`ch-toggle ${on(id) ? 'on' : ''}`} onClick={() => apply((x) => (x === id ? !on(x) : on(x)))}>
              <i />
              <span>{statName(id, name, st)}</span>
              <b>{value(m, st)}</b>
            </button>
          ))}
          <div className="ch-stat-all">
            <button type="button" className="ch-link" disabled={count === STATS.length} onClick={() => apply(() => true)}>
              {tx('Ligar todas')}
            </button>
            <button type="button" className="ch-link" disabled={!count} onClick={() => apply(() => false)}>
              {tx('Desligar todas')}
            </button>
          </div>
        </div>
      )}
    </PopButton>
  );
}

export default function ChartEditor({ initial, isNew = !initial, replaceText = null, sizable = false, charts = null, focusPic = -1, onSave, onCancel, onDelete, playSound }) {
  const [m, setM] = useState(() => normalizeChart(initial || newChart('column')));
  const [paste, setPaste] = useState(null);
  const [swap, setSwap] = useState(Boolean(replaceText && replaceText.on)); // trocar o texto selecionado pelo gráfico
  const [openDetail, setOpenDetail] = useState(() => new Set()); // itens com o campo de detalhes aberto
  const [over, setOver] = useState(null); // item embaixo da imagem arrastada
  const [from, setFrom] = useState(null); // gráfico escolhido em "Meus gráficos"
  const places = (m.cid && charts && (charts.find((c) => c.model.cid === m.cid) || {}).places) || [];
  const [adjust, setAdjust] = useState(focusPic); // item com a imagem sendo ajustada (-1 = nenhum)
  const [gifNote, setGifNote] = useState(false); // GIF grande demais: entrou parado
  const canvasRef = useRef(null);
  const fileRef = useRef(null);
  const fileFor = useRef(0);
  const [unitCustom, setUnitCustom] = useState(() => !UNITS.some(([p, s]) => p === (initial?.prefix || '') && s === (initial?.suffix || '')));
  const click = () => playSound && playSound('click');
  const set = (patch) => setM((x) => ({ ...x, ...patch }));
  const setShow = (k, v) => setM((x) => ({ ...x, show: { ...x.show, [k]: v } }));
  // itens e valores da data que está na tela (Geral = sem data)
  const items = useMemo(() => viewChart(m).items, [m]);
  const idAt = (i) => (items[i] ? items[i].id : null);
  const setItem = (i, patch) => setM((x) => patchItem(x, idAt(i), patch));
  const pickDate = (date) => {
    click();
    setAdjust(-1);
    setOpenDetail(new Set());
    setPaste(null);
    setM((x) => ({ ...x, date }));
  };
  const putImage = async (i, file) => {
    const img = file && (await chartImage(file));
    setGifNote(Boolean(img) && isGif(file) && !isGif(img));
    if (!img) return;
    setItem(i, { img, ratio: 0, zoom: 1, px: 0.5, py: 0.5 });
    setOpenDetail((o) => new Set(o).add(i));
  };
  const imageIn = (dt) => [...((dt && dt.files) || [])].find((f) => /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(f.name));
  const changeValue = (i, v) =>
    setM((x) => ({
      ...patchItem(x, idAt(i), { value: v === '' ? 0 : Number(v) }),
      // veio só de nomes e fotos (valores escondidos): escreveu um número, ele aparece
      show: !x.show.values && !x.show.percent && x.items.every((it) => it.value === 1) ? { ...x.show, values: true } : x.show
    }));
  const toggleDetail = (i) =>
    setOpenDetail((o) => {
      const next = new Set(o);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  const orient = orientOf(m);
  const st = useMemo(() => chartStats(items), [items]);
  const picItem = adjust >= 0 && items[adjust] && items[adjust].img ? items[adjust] : null;
  const preview = useMemo(() => renderChart(m, { focus: adjust }), [m, adjust]);

  // a proporção de cada imagem (para poder mover e dar zoom dentro do quadro)
  useEffect(() => {
    let alive = true;
    items.forEach(({ id, img, ratio }) => {
      if (!img || ratio) return;
      const el = new Image();
      el.onload = () => alive && el.naturalHeight && setM((x) => patchItem(x, id, { ratio: el.naturalWidth / el.naturalHeight }));
      el.src = img;
    });
    return () => {
      alive = false;
    };
  }, [items]);

  // arrastar a imagem no desenho: muda a posição dela dentro do quadro
  const startPicDrag = (e) => {
    const pic = e.target.closest && e.target.closest('[data-pic]');
    if (!pic || e.button !== 0) {
      if (adjust >= 0) setAdjust(-1);
      return;
    }
    e.preventDefault();
    const i = Number(pic.dataset.pic);
    const it = items[i];
    if (i !== adjust) click();
    setAdjust(i);
    if (!it || !it.ratio) return;
    const w = Number(pic.dataset.w);
    const h = Number(pic.dataset.h);
    const { iw, ih } = placePicture(it, w, h, m.type === 'image' ? m.fit : 'cover');
    const scale = preview.w / (e.currentTarget.getBoundingClientRect().width || preview.w);
    const from = { x: e.clientX, y: e.clientY, px: it.px, py: it.py };
    // folga < 1: a imagem encaixa certinho nesse sentido, não tem para onde ir
    const slide = (start, delta, free) => (Math.abs(free) < 1 ? start : Math.max(0, Math.min(1, start + (delta * scale) / free)));
    const move = (ev) => setItem(i, { px: slide(from.px, ev.clientX - from.x, w - iw), py: slide(from.py, ev.clientY - from.y, h - ih) });
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  // rodinha em cima da imagem em ajuste: zoom
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || adjust < 0) return undefined;
    const wheel = (e) => {
      const pic = e.target.closest && e.target.closest('[data-pic]');
      if (!pic || Number(pic.dataset.pic) !== adjust) return;
      e.preventDefault();
      setM((x) => {
        const it = viewChart(x).items[adjust];
        return it ? patchItem(x, it.id, { zoom: Math.max(PIC_ZOOM[0], Math.min(PIC_ZOOM[1], it.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))) }) : x;
      });
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [adjust]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (document.querySelector('.ch-pop')) {
          window.dispatchEvent(new Event('orbe-chart-pop-close')); // fecha só a janelinha aberta (cores, estatísticas)
          return;
        }
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onCancel]);

  const unitKey = unitCustom ? 'custom' : (UNITS.find(([p, s]) => p === m.prefix && s === m.suffix) || UNITS[0]).slice(0, 2).join('|');
  const move = (i, d) => {
    setAdjust(-1);
    const a = idAt(i);
    const b = idAt(i + d);
    if (!a || !b) return;
    // troca com o vizinho que está na tela (pode ter itens de outras datas no meio)
    setM((x) => {
      const list = [...x.items];
      const ia = list.findIndex((it) => it.id === a);
      const ib = list.findIndex((it) => it.id === b);
      [list[ia], list[ib]] = [list[ib], list[ia]];
      return { ...x, items: list };
    });
  };

  return createPortal(
    <div className="ch-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="ch-window" role="dialog" aria-label={tx('Editar gráfico')}>
        <header className="ch-head">
          <span className="ch-icon">
            <RtIcon name="columns" size={18} />
          </span>
          <input className="ch-title" value={m.title} placeholder={tx('Título do gráfico (opcional)')} maxLength={80} onChange={(e) => set({ title: e.target.value })} />
          {charts && (
            <PopButton
              width={300}
              popLabel={tx('Meus gráficos')}
              title={isNew ? tx('Colocar aqui um gráfico que já existe em outra nota (na nota, também dá para escrever [[ e o nome dele)') : tx('Abrir outro gráfico')}
              className="ch-mine"
              label={
                <>
                  <RtIcon name="list" size={14} /> {tx('Meus gráficos')}
                </>
              }
            >
              {(close) => (
                <ChartList
                  charts={charts}
                  cid={m.cid}
                  onSplit={places.length > 1 ? () => (click(), setFrom(null), set({ cid: '', name: '' }), close()) : null}
                  onPick={(c) => {
                    click();
                    setAdjust(-1);
                    setOpenDetail(new Set());
                    setM(normalizeChart({ ...c.model, ...NEW_PLACE }));
                    setFrom(c);
                    close();
                  }}
                />
              )}
            </PopButton>
          )}
          <button type="button" className="ch-x" onClick={onCancel} title={tx('Fechar (Esc)')} aria-label={tx('Fechar')}>
            <RtIcon name="x" />
          </button>
        </header>

        <div className="ch-body">
          {/* prévia */}
          <section className="ch-preview">
            <div className="ch-types" role="tablist">
              {TYPES.map(([id, icon, name]) => (
                <button key={id} type="button" className={m.type === id ? 'on' : ''} onClick={() => (click(), set({ type: id }))}>
                  <RtIcon name={icon} size={16} /> {tx(name)}
                </button>
              ))}
            </div>
            {/* vertical ou horizontal (e, nas imagens, como a foto aparece) */}
            <div className="ch-opts">
              <div className="ch-seg" role="group" aria-label={tx('Direção do gráfico')}>
                {[
                  ['v', 'vertical', 'Vertical'],
                  ['h', 'horizontal', 'Horizontal']
                ].map(([id, icon, name]) => (
                  <button key={id} type="button" className={orient === id ? 'on' : ''} aria-pressed={orient === id} onClick={() => (click(), setM((x) => setOrient(x, id)))}>
                    <RtIcon name={icon} size={14} /> {tx(name)}
                  </button>
                ))}
              </div>
              <PopButton
                width={268}
                popLabel={tx('Datas do gráfico')}
                title={tx('Dados por data: cada semana, mês ou ano com os próprios valores')}
                className={`ch-dates-btn ${m.date ? 'has' : ''}`}
                label={
                  <>
                    <RtIcon name="calendar" size={14} /> {m.date ? tx(dateLabel(m.date)) : tx('Datas')}
                  </>
                }
              >
                {(close) => (
                  <DatePick
                    m={m}
                    onPick={(k) => {
                      pickDate(k);
                      close();
                    }}
                  />
                )}
              </PopButton>
              {m.type === 'image' && (
                <div className="ch-seg" role="group" aria-label={tx('Como a imagem aparece')}>
                  {[
                    ['cover', 'Preencher'],
                    ['contain', 'Imagem inteira']
                  ].map(([id, name]) => (
                    <button key={id} type="button" className={m.fit === id ? 'on' : ''} aria-pressed={m.fit === id} onClick={() => (click(), set({ fit: id }))}>
                      {tx(name)}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="ch-canvas" ref={canvasRef}>
              <svg onPointerDown={startPicDrag} viewBox={`0 0 ${preview.w} ${preview.h}`} width="100%" dangerouslySetInnerHTML={{ __html: preview.inner }} />
            </div>
            {picItem ? (
              <div className="ch-adjust">
                <span>
                  <b>{picItem.label}</b>
                  <small>{tx('Arraste a imagem para mover · rodinha do mouse para o tamanho')}</small>
                </span>
                <input type="range" min={PIC_ZOOM[0]} max={PIC_ZOOM[1]} step="0.05" value={picItem.zoom} aria-label={tx('Tamanho da imagem dentro do quadro')} onChange={(e) => setItem(adjust, { zoom: Number(e.target.value) })} />
                <em>{Math.round(picItem.zoom * 100)}%</em>
                <button type="button" className="ch-btn" onClick={() => (click(), setItem(adjust, { zoom: 1, px: 0.5, py: 0.5 }))}>
                  {tx('Centralizar')}
                </button>
                <button type="button" className="ch-btn primary" onClick={() => (click(), setAdjust(-1))}>
                  {tx('Pronto')}
                </button>
              </div>
            ) : (
              items.some((it) => it.img) && <small className="ch-tip">{tx('Clique numa imagem do gráfico para ajustar a posição e o tamanho dela no quadro.')}</small>
            )}
          </section>

          {/* dados e ajustes */}
          <section className="ch-side">
            <div className="ch-block">
              <header>
                <h4>{m.date ? tx('Dados · {v1}', { v1: tx(dateLabel(m.date)) }) : tx('Dados')}</h4>
                <button type="button" className="ch-link" onClick={() => (click(), setPaste(paste === null ? '' : null))}>
                  {paste === null ? (
                    <>
                      <RtIcon name="paste" size={14} /> {tx('Colar do Excel/Planilhas')}
                    </>
                  ) : (
                    tx('Voltar')
                  )}
                </button>
              </header>
              {m.date && (
                <div className="ch-date-note">
                  <small>
                    {
                      tx({
                        own: 'Valores, detalhes e itens só desta data. As fotos são as mesmas em todas, a não ser que você troque aqui.',
                        sum: 'Soma automática das datas de dentro. Mudou um valor aqui, esta data passa a ter dados próprios.',
                        '': 'Esta data ainda não tem dados: escreva os valores abaixo.'
                      }[sourceOf(m, m.date)])
                    }
                  </small>
                  <span>
                    <select
                      value="-"
                      aria-label={tx('Copiar os dados de outra data')}
                      onChange={(e) => {
                        const from = e.target.value;
                        click();
                        setM((x) => copyDate(x, from));
                      }}
                    >
                      <option value="-" disabled>
                        {tx('Copiar de…')}
                      </option>
                      <option value="">{tx('Geral')}</option>
                      {datesOf(m)
                        .filter((k) => k !== m.date)
                        .map((k) => (
                          <option key={k} value={k}>
                            {tx(dateLabel(k))}
                          </option>
                        ))}
                    </select>
                    {m.dates[m.date] && (
                      <button type="button" className="ch-link danger" onClick={() => (click(), setAdjust(-1), setM((x) => clearDate(x, x.date)))}>
                        <RtIcon name="trash" size={13} /> {tx('Apagar esta data')}
                      </button>
                    )}
                  </span>
                </div>
              )}
              {gifNote && <small className="ch-warn">{tx('Esse GIF tem mais de')} {GIF_MAX / 1048576} {tx('MB, então entrou parado. Com um menor, ele fica animado.')}</small>}
              {paste !== null ? (
                <div className="ch-paste">
                  <textarea autoFocus value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={tx('Uma linha por item:\nVendas Jan\t120\nVendas Fev; 98')} rows={7} />
                  <button
                    type="button"
                    className="ch-btn primary"
                    disabled={!parsePasted(paste).length}
                    onClick={() => {
                      const rows = parsePasted(paste);
                      setM((x) => normalizeChart(putRows(x, rows, (r, i) => ({ id: newId(), label: r.label, value: r.value, detail: r.detail, color: colorFor(i, x.palette) }))));
                      setPaste(null);
                      click();
                    }}
                  >
                    {tx('Usar')} {parsePasted(paste).length} {tx('itens')}
                  </button>
                </div>
              ) : (
                <div className="ch-rows">
                  {items.map((it, i) => (
                    <div
                      key={it.id}
                      className={`ch-item ${over === i ? 'is-over' : ''}`}
                      onDragOver={(e) => {
                        if (![...(e.dataTransfer.items || [])].some((x) => x.kind === 'file')) return;
                        e.preventDefault();
                        setOver(i);
                      }}
                      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setOver(null)}
                      onDrop={(e) => {
                        const f = imageIn(e.dataTransfer);
                        setOver(null);
                        if (!f) return;
                        e.preventDefault();
                        putImage(i, f);
                      }}
                      onPaste={(e) => {
                        const f = imageIn(e.clipboardData);
                        if (!f) return;
                        e.preventDefault();
                        putImage(i, f);
                      }}
                    >
                      <div className="ch-row">
                        <label className="ch-color" style={{ background: it.color }} title={tx('Cor deste item')}>
                          <input type="color" value={it.color} onChange={(e) => setItem(i, { color: e.target.value })} />
                        </label>
                        <button
                          type="button"
                          className={`ch-img ${it.img ? 'has' : ''}`}
                          title={it.img ? tx('Trocar a imagem') : tx('Colocar imagem ou GIF (ou arraste/cole aqui)')}
                          aria-label={it.img ? tx('Trocar a imagem') : tx('Colocar imagem')}
                          onClick={() => {
                            fileFor.current = i;
                            fileRef.current?.click();
                          }}
                        >
                          {it.img ? <img src={it.img} alt="" draggable={false} /> : <RtIcon name="image" size={16} />}
                        </button>
                        <input className="ch-in name" value={it.label} placeholder={tx('Nome')} onChange={(e) => setItem(i, { label: e.target.value })} />
                        <input className="ch-in num" type="number" step="any" value={it.value} onChange={(e) => changeValue(i, e.target.value)} />
                        <span className="ch-pct">{Math.round(st.pct[i] || 0)}%</span>
                        <span className="ch-row-tools">
                          <button type="button" title={tx('Detalhes do item')} aria-label={tx('Detalhes do item')} onClick={() => toggleDetail(i)}>
                            <RtIcon name="note" size={13} />
                          </button>
                          <button type="button" title={tx('Subir')} aria-label={tx('Subir')} onClick={() => move(i, -1)} disabled={i === 0}>
                            <RtIcon name="up" size={13} />
                          </button>
                          <button type="button" title={tx('Descer')} aria-label={tx('Descer')} onClick={() => move(i, 1)} disabled={i === items.length - 1}>
                            <RtIcon name="down" size={13} />
                          </button>
                          <button type="button" title={m.date ? tx('Tirar desta data') : tx('Apagar (de todas as datas)')} aria-label={m.date ? tx('Tirar desta data') : tx('Apagar')} onClick={() => (click(), setOpenDetail(new Set()), setAdjust(-1), setM((x) => removeItem(x, it.id)))}>
                            <RtIcon name="x" size={13} />
                          </button>
                        </span>
                      </div>
                      {it.extra && (
                        <div className="ch-only">
                          <small>{tx('Item só de algumas datas')}</small>
                          <button type="button" className="ch-link" onClick={() => (click(), setM((x) => shareItem(x, it.id)))}>
                            {tx('Colocar em todas')}
                          </button>
                        </div>
                      )}
                      {/* detalhes: título + texto, quantos quiser */}
                      {(it.detail.length ? it.detail : m.type === 'image' || openDetail.has(i) ? [{ t: '', d: '' }] : []).map((x, k) => {
                        const list = it.detail.length ? it.detail : [{ t: '', d: '' }];
                        const put = (patch) => setItem(i, { detail: list.map((y, j) => (j === k ? { ...y, ...patch } : y)) });
                        return (
                          <div key={k} className="ch-detail">
                            <input className="ch-in" value={x.t} maxLength={60} placeholder={tx('Título')} aria-label={tx('Título do detalhe {v1} de {label}', { v1: k + 1, label: it.label })} onChange={(e) => put({ t: e.target.value })} />
                            <textarea className="ch-in" rows={Math.max(1, Math.min(4, x.d.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 22)), 0)))} maxLength={600} value={x.d} placeholder={tx('Detalhe')} aria-label={tx('Detalhe {v1} de {label}', { v1: k + 1, label: it.label })} onChange={(e) => put({ d: e.target.value })} />
                            {it.detail.length > 0 && (
                              <button type="button" className="ch-detail-x" title={tx('Tirar este detalhe')} aria-label={tx('Tirar este detalhe')} onClick={() => (click(), setItem(i, { detail: list.filter((_, j) => j !== k) }))}>
                                <RtIcon name="x" size={12} />
                              </button>
                            )}
                          </div>
                        );
                      })}
                      <div className="ch-item-foot">
                        <button
                          type="button"
                          className="ch-link"
                          disabled={it.detail.length >= MAX_DETAILS}
                          onClick={() => {
                            click();
                            // a caixinha vazia que já está na tela conta como a primeira
                            const shown = it.detail.length ? it.detail : m.type === 'image' || openDetail.has(i) ? [{ t: '', d: '' }] : [];
                            setItem(i, { detail: [...shown, { t: '', d: '' }] });
                          }}
                        >
                          <RtIcon name="plus" size={12} /> {tx('Detalhe')}
                        </button>
                        <label title={tx('Data deste item (para ordenar do mais novo ao mais antigo)')}>
                          <RtIcon name="calendar" size={13} />
                          <input type="date" className="ch-in" value={it.when} aria-label={tx('Data de {label}', { label: it.label })} onChange={(e) => setItem(i, { when: e.target.value })} />
                        </label>
                        {it.img && (
                          <button type="button" className="ch-link" onClick={() => (click(), setItem(i, { img: '' }))}>
                            {it.ownPic ? tx('Voltar à foto de sempre') : tx('Tirar imagem')}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*,.gif"
                    hidden
                    onChange={(e) => {
                      putImage(fileFor.current, e.target.files && e.target.files[0]);
                      e.target.value = '';
                    }}
                  />
                  <button type="button" className="ch-add" onClick={() => (click(), setM((x) => normalizeChart(addItem(x, { id: newId(), label: tx('Item {v1}', { v1: String.fromCharCode(65 + (x.items.length % 26)) }), value: 10, color: colorFor(x.items.length, x.palette), ...inherited(viewChart(x).items) }))))}>
                    <RtIcon name="plus" size={14} /> {m.date ? tx('Adicionar item só nesta data') : tx('Adicionar item')}
                  </button>
                  {hiddenItems(m).length > 0 && (
                    <div className="ch-hidden">
                      <small>{tx('Fora desta data:')}</small>
                      {hiddenItems(m).map((it) => (
                        <button key={it.id} type="button" title={tx('Trazer de volta para esta data')} onClick={() => (click(), setM((x) => restoreItem(x, it.id)))}>
                          <RtIcon name="plus" size={11} /> {it.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="ch-block">
              <h4>{tx('Formato')}</h4>
              <div className="ch-grid2">
                <label>
                  <span>{tx('Unidade')}</span>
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
                        {tx(name)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>{tx('Casas decimais')}</span>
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
                      <span>{tx('Antes do número')}</span>
                      <input className="ch-in" value={m.prefix} maxLength={6} placeholder={tx('ex.: US$ ')} onChange={(e) => set({ prefix: e.target.value })} />
                    </label>
                    <label>
                      <span>{tx('Depois do número')}</span>
                      <input className="ch-in" value={m.suffix} maxLength={10} placeholder={tx('ex.: pts')} onChange={(e) => set({ suffix: e.target.value })} />
                    </label>
                  </>
                )}
                <label>
                  <span>{tx('Ordem')}</span>
                  <select value={m.sort} onChange={(e) => set({ sort: e.target.value })}>
                    <option value="none">{tx('Como na lista')}</option>
                    <option value="desc">{tx('Maior → menor')}</option>
                    <option value="asc">{tx('Menor → maior')}</option>
                    <option value="newest">{tx('Mais novo → mais antigo')}</option>
                    <option value="oldest">{tx('Mais antigo → mais novo')}</option>
                  </select>
                </label>
                <div className="ch-field">
                  <span>{tx('Cores')}</span>
                  <PalettePick
                    value={m.palette}
                    onPick={(id) => {
                      click();
                      set({ palette: id, items: m.items.map((it, i) => ({ ...it, color: colorFor(i, id) })) });
                    }}
                  />
                </div>
              </div>
              <div className="ch-toggles">
                {[
                  ['values', 'Valores'],
                  ['percent', 'Porcentagem'],
                  ['legend', 'Legenda'],
                  ['grid', 'Grade']
                ].map(([k, name]) => (
                  <button key={k} type="button" className={`ch-toggle ${m.show[k] ? 'on' : ''}`} onClick={() => (click(), setShow(k, !m.show[k]))} aria-pressed={m.show[k]}>
                    <i />
                    {tx(name)}
                  </button>
                ))}
              </div>
              {sizable && (
                <label className="ch-size">
                  <span>{tx('Tamanho na nota')}</span>
                  <input type="range" min="25" max="100" step="5" value={m.size} onChange={(e) => set({ size: Number(e.target.value) })} />
                  <b>{m.size}%</b>
                </label>
              )}
              <StatsPick m={m} st={st} onChange={(stats, any) => (click(), setM((x) => ({ ...x, stats, show: { ...x.show, stats: any } })))} />
            </div>
          </section>
        </div>

        <footer className="ch-foot">
          {onDelete && (
            <button type="button" className="ch-btn danger" onClick={onDelete}>
              <RtIcon name="trash" size={14} /> {tx('Apagar gráfico')}
            </button>
          )}
          {replaceText && (
            <button type="button" className={`ch-toggle ${swap ? 'on' : ''}`} aria-pressed={swap} onClick={() => (click(), setSwap((v) => !v))} title={tx('Ligado: o gráfico entra no lugar do que você selecionou. Desligado: entra embaixo.')}>
              <i />
              {tx('Trocar o texto pelo gráfico')}
            </button>
          )}
          <span />
          <button type="button" className="ch-btn" onClick={onCancel}>
            {tx('Cancelar')}
          </button>
          <button type="button" className="ch-btn primary" onClick={() => onSave(normalizeChart(trimDetails(normalizeChart(m))), { swap, from })}>
            {isNew ? tx('Inserir gráfico') : tx('Salvar')}
          </button>
        </footer>
      </div>
    </div>,
    document.body
  );
}
