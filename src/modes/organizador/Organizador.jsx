// =========================================================
// 🗓️ ORGANIZADOR (O) — semana, mês, rotina e dinheiro num lugar só
// • Semana: blocos de horário (arrastar para criar, mover e esticar),
//   eventos e tarefas do dia, foco da semana e tempo por categoria.
// • Mês: calendário com eventos (arrastáveis), tarefas e agenda do dia.
// • Rotina: hábitos com sequência e rotinas prontas para aplicar.
// • Dinheiro: lançamentos, contas, contas fixas, limites e metas.
// • Planilhas: as planilhas de antes, dentro desta mesma janela.
// Tudo personalizável: categorias (nome, emoji, cor), início da semana,
// horas e dias visíveis, ímã, altura, o que aparece.
// Os dados ficam no perfil (orbe-organizador-v1) e vão nos backups.
// =========================================================
import SafeBoundary from '../../shared/SafeBoundary.jsx';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import '../arvore/App.css';
import '../arvore/ui.css';
import './organizador.css';
import WindowSizes from '../../shared/WindowSizes.jsx';
import EmojiTableButton from '../../shared/EmojiTableButton.jsx';
import { useIsMobile, useWindowSizes } from '../../shared/useFloatingWindow.js';
import { useUiTheme } from '../../shared/uiTheme.js';
import { useActiveProfileId } from '../../shared/activeProfile.js';
import { setOrganizadorOpen, takePendingDay } from '../../shared/organizadorPanel.js';
import { raiseWindow } from '../../shared/windowManager.js';
import { runAppAction } from '../../shared/globalContextMenu.js';
import { ask } from '../../shared/Dialog.jsx';
import { sfx } from '../arvore/lib/sound.js';
import { parseDateKey } from '../../atualizacao2_0/TaskUpdate.js';
import Pop from './Pop.jsx';
import { BlockEditor, EventEditor } from './Editors.jsx';
import WeekView from './WeekView.jsx';
import MonthView, { YearView } from './MonthView.jsx';
import RoutineView from './RoutineView.jsx';
import MoneyView from './MoneyView.jsx';
import StoreView from './StoreView.jsx';
import Planilhas from '../planilha/Planilhas.jsx';
import { COLORS, DEFAULT_PREFS, MONTHS, monthShort, WD_SHORT, addDays, addMonths, startOfWeek, todayKey, uid, useOrganizer, useTaskLists } from './store.js';
import ToolIcon from '../../shared/ToolIcon.jsx';
import { tx, getLocale } from '../../i18n/index.jsx';

const TABS = [
  ['week', '📅', 'Semana'],
  ['month', '🗓️', 'Mês'],
  ['routine', '📝', 'Hábitos'],
  ['money', '💰', 'Dinheiro'],
  ['cash', '🏪', 'Loja e caixa'],
  ['sheets', '📊', 'Planilhas']
];
// no PC só Semana e Mês andam juntas; as outras abrem separadas, cada
// uma com o seu botão na tela inicial. No celular e no tablet ficam todas juntas.
const CAL_TABS = TABS.filter(([k]) => k === 'week' || k === 'month');
const readTab = () => {
  try {
    const v = localStorage.getItem('og-tab');
    return TABS.some((t) => t[0] === v) ? v : 'week';
  } catch {
    return 'week';
  }
};

export default function Organizador() {
  const pid = useActiveProfileId();
  const dark = useUiTheme().dark;
  const isMobile = useIsMobile();
  const panelRef = useRef(null);
  const win = useWindowSizes({ windowKey: 'og-window', viewKey: 'og-view', isMobile, panelRef, defaultView: 'large', small: { width: 920, height: 640 }, dockKind: 'organizador' });
  const { view, winStyle, startWinDrag } = win;
  const changeView = (m) => {
    sfx.play('tick');
    win.changeView(m);
  };
  useEffect(() => raiseWindow('.og-root'), []);

  const [data, update] = useOrganizer(pid);
  const tasks = useTaskLists(pid);
  const [tab, setTabRaw] = useState(readTab);
  const isCal = tab === 'week' || tab === 'month';
  const tabs = isMobile ? TABS : isCal ? CAL_TABS : [];
  const winName = tx(isMobile || isCal ? 'Organizador' : TABS.find((t) => t[0] === tab)[2]);
  // botão H (Hábitos) com o Organizador já aberto: troca de aba
  useEffect(() => {
    const on = (e) => e.detail && e.detail.tab && setTabRaw(e.detail.tab);
    window.addEventListener('og-set-tab', on);
    return () => window.removeEventListener('og-set-tab', on);
  }, []);
  useEffect(() => {
    if (!isCal) return;
    try {
      localStorage.setItem('og-cal-tab', tab); // a tecla O volta para a última das duas
    } catch {
      /* só não lembra */
    }
  }, [isCal, tab]);
  const setTab = (t) => {
    sfx.play('tick');
    setTabRaw(t);
    try {
      localStorage.setItem('og-tab', t);
    } catch {
      /* só não lembra */
    }
  };
  // outra janela pediu uma aba (ex.: Missões → "Abrir no Organizador")
  useEffect(() => {
    const on = (e) => e.detail && TABS.some((t) => t[0] === e.detail) && setTabRaw(e.detail);
    window.addEventListener('og-set-tab', on);
    return () => window.removeEventListener('og-set-tab', on);
  }, []);
  // o calendário do canto pode abrir já num dia
  const [startDay] = useState(() => takePendingDay());
  const [cursor, setCursor] = useState(() => startDay || todayKey());
  const [sel, setSel] = useState(() => startDay || todayKey());
  useEffect(() => {
    const on = (e) => {
      const d = e.detail && e.detail.day;
      if (!d) return;
      setCursor(d);
      setSel(d);
    };
    window.addEventListener('og-set-day', on);
    return () => window.removeEventListener('og-set-day', on);
  }, []);
  // calendário: mês (padrão) ou o ano inteiro (12 meses, qualquer ano)
  const [calMode, setCalMode] = useState('month');
  const yearMode = tab === 'month' && calMode === 'year';
  const [pop, setPop] = useState(null); // { kind, anchor, ... }
  const [toast, setToast] = useState(null);
  const toastT = useRef(null);
  const flash = useCallback((text) => {
    setToast(text);
    clearTimeout(toastT.current);
    toastT.current = setTimeout(() => setToast(null), 3200);
  }, []);
  useEffect(() => () => clearTimeout(toastT.current), []);

  const p = data.prefs;
  const setPrefs = (patch) => update((x) => ({ ...x, prefs: { ...x.prefs, ...patch } }));
  const close = () => setOrganizadorOpen(false);
  const openTasks = () => runAppAction('tasks');

  // ---------- navegar ----------
  const step = (dir) => {
    sfx.play('tick');
    if (yearMode) {
      const n = `${Number(cursor.slice(0, 4)) + dir}${cursor.slice(4)}`;
      setCursor(n);
      return;
    }
    if (tab === 'month' || tab === 'money' || tab === 'cash') {
      const n = addMonths(cursor, dir);
      setCursor(n);
      setSel(n);
    } else setCursor((c) => addDays(c, dir * 7));
  };
  const goToday = () => {
    sfx.play('tick');
    setCursor(todayKey());
    setSel(todayKey());
  };
  const ws = startOfWeek(cursor, p.weekStart);
  const period = (() => {
    if (yearMode) return cursor.slice(0, 4);
    if (tab === 'month' || tab === 'money' || tab === 'cash') {
      const d = parseDateKey(cursor);
      return `${tx(MONTHS[d.getMonth()])} ${d.getFullYear()}`;
    }
    const a = parseDateKey(ws);
    const b = parseDateKey(addDays(ws, 6));
    const m = monthShort;
    const en = !/^(pt|es)/.test(getLocale());
    return a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.getDate()} ${en ? tx(MONTHS[a.getMonth()]) : `de ${tx(MONTHS[a.getMonth()]).toLowerCase()}`} ${b.getFullYear()}` : `${a.getDate()} ${m(a)} – ${b.getDate()} ${m(b)} ${b.getFullYear()}`;
  })();
  const isNow = yearMode ? cursor.slice(0, 4) === todayKey().slice(0, 4) : tab === 'month' || tab === 'money' || tab === 'cash' ? cursor.slice(0, 7) === todayKey().slice(0, 7) : ws === startOfWeek(todayKey(), p.weekStart);

  // ---------- editores ----------
  const editBlock = (info, anchor) => setPop({ kind: 'block', anchor, ...info });
  const editEvent = (info, anchor) => setPop({ kind: 'event', anchor, ...info });
  const saveBlock = (b) => {
    update((x) => ({ ...x, blocks: x.blocks.some((v) => v.id === b.id) ? x.blocks.map((v) => (v.id === b.id ? b : v)) : [...x.blocks, b] }));
    sfx.play('tick');
    setPop(null);
  };
  const deleteBlock = (b, dk, scope) => {
    update((x) => ({
      ...x,
      blocks:
        scope === 'one' && b.repeat === 'weekly'
          ? x.blocks.map((v) => (v.id === b.id ? { ...v, skip: [...(v.skip || []), dk] } : v))
          : x.blocks.filter((v) => v.id !== b.id)
    }));
    setPop(null);
    flash(scope === 'one' ? tx('Bloco tirado só deste dia.') : tx('Bloco excluído.'));
  };
  const duplicateBlock = (b, dk) => {
    const copy = { ...b, id: uid('b'), done: {} };
    if (b.repeat !== 'weekly') {
      const dur = b.end - b.start;
      copy.start = Math.min(b.end, 24 * 60 - dur);
      copy.end = copy.start + dur;
    }
    update((x) => ({ ...x, blocks: [...x.blocks, copy] }));
    setPop({ ...pop, draft: copy, dk, isNew: false });
  };
  const saveEvent = (ev) => {
    update((x) => ({ ...x, events: x.events.some((v) => v.id === ev.id) ? x.events.map((v) => (v.id === ev.id ? ev : v)) : [...x.events, ev] }));
    sfx.play('tick');
    setPop(null);
  };
  const deleteEvent = (ev) => {
    update((x) => ({ ...x, events: x.events.filter((v) => v.id !== ev.id) }));
    setPop(null);
    flash(tx('Evento excluído.'));
  };
  const newItem = (e) => {
    const anchor = { x: e.clientX, y: e.clientY };
    if (tab === 'month') return editEvent({ draft: { id: uid('e'), date: sel || cursor }, isNew: true }, anchor);
    const dk = ws <= todayKey() && todayKey() < addDays(ws, 7) ? todayKey() : ws;
    const now = new Date();
    const start = Math.max(p.hourFrom * 60, Math.min((p.hourTo - 1) * 60, (now.getHours() + 1) * 60));
    return editBlock({ draft: { id: uid('b'), date: dk, start, end: start + 60, repeat: 'once' }, dk, isNew: true }, anchor);
  };
  const copyLastWeek = () => {
    const prev = addDays(ws, -7);
    const add = data.blocks
      .filter((b) => b.repeat !== 'weekly' && b.date >= prev && b.date < ws)
      .map((b) => ({ ...b, id: uid('b'), date: addDays(b.date, 7), done: {} }));
    if (add.length) update((x) => ({ ...x, blocks: [...x.blocks, ...add] }));
    setPop(null);
    flash(add.length ? tx('{length} bloco(s) copiados da semana passada.', { length: add.length }) : tx('A semana passada não tem blocos soltos para copiar (os de “toda semana” já aparecem sozinhos).'));
  };

  // ---------- teclado (só com o Organizador na frente) ----------
  const active = useRef(true);
  useEffect(() => {
    const down = (e) => {
      active.current = Boolean(panelRef.current && panelRef.current.contains(e.target));
    };
    window.addEventListener('pointerdown', down, true);
    return () => window.removeEventListener('pointerdown', down, true);
  }, []);
  const keyRef = useRef(null);
  keyRef.current = (e) => {
    if (!active.current || pop || tab === 'sheets' || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (document.querySelector('.modal-backdrop, .emoji-table-backdrop')) return;
    const k = e.key.toLowerCase();
    if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
    else if (k === 'h') goToday();
    else if (/^[1-6]$/.test(k) && tabs[Number(k) - 1]) setTab(tabs[Number(k) - 1][0]);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  useEffect(() => {
    const h = (e) => keyRef.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const legend = (tab === 'week' || tab === 'month') && data.cats.length > 0 && (
    <div className="og-legend">
      {data.cats.map((c) => {
        const off = p.hiddenCats.includes(c.id);
        return (
          <button
            key={c.id}
            type="button"
            className={off ? 'off' : ''}
            style={{ '--c': c.color }}
            onClick={() => setPrefs({ hiddenCats: off ? p.hiddenCats.filter((v) => v !== c.id) : [...p.hiddenCats, c.id] })}
            title={off ? tx('Mostrar') : tx('Esconder')}
          >
            <i />
            {c.emoji} {tx(c.name)}
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      ref={panelRef}
      className={`arvore-root og-root og-mode-${isMobile ? 'phone' : view} ${winStyle ? 'og-floating' : ''} ${dark ? 'dark-mode' : ''}`}
      style={winStyle}
      aria-label={winName}
      onContextMenu={(e) => e.target.closest('input, textarea') || e.preventDefault()}
    >
      <header
        className="og-top"
        onPointerDown={(e) => !e.target.closest('button, input') && startWinDrag(e, 'move')}
        onDoubleClick={(e) => {
          if (isMobile || e.target.closest('button, input')) return;
          changeView(view === 'full' ? win.lastWin.current : 'full');
        }}
      >
        <span className="og-logo"><ToolIcon id="O" size={16} /></span>
        <h1>{winName}</h1>
        {tabs.length > 0 && <nav className="og-tabs" role="tablist">
          {tabs.map(([k, ico, name]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={`${tab === k ? 'on' : ''} ${k === 'money' ? 'og-tab-split' : ''}`} onClick={() => setTab(k)} title={name}>
              <span aria-hidden="true">{ico}</span> <span className="og-tab-name">{tx(name)}</span>
            </button>
          ))}
        </nav>}
        <span className="og-gap" />
        {!isMobile && <WindowSizes view={view} onChange={changeView} fullLabel={tx('Tela cheia')} dockKind="organizador" />}
        <button type="button" className="nr-window-close" onClick={close} title={tx('Fechar (Esc)')} aria-label={tx('Fechar')}>
          ✕
        </button>
      </header>

      {tab !== 'sheets' && (
      <div className="og-toolbar">
        <div className="og-nav">
          <button type="button" onClick={() => step(-1)} title={tx('Anterior (←)')} aria-label={tx('Anterior')}>
            ‹
          </button>
          <button type="button" className={`og-today ${isNow ? 'on' : ''}`} onClick={goToday} title={tx('Voltar para hoje (H)')}>
            {tx('Hoje')}
          </button>
          <button type="button" onClick={() => step(1)} title={tx('Próximo (→)')} aria-label={tx('Próximo')}>
            ›
          </button>
        </div>
        {tab === 'month' ? (
          <button type="button" className="og-period og-period-btn" onClick={() => setCalMode(yearMode ? 'month' : 'year')} title={yearMode ? tx('Voltar para o mês') : tx('Ver o ano inteiro')}>
            {period} <span aria-hidden="true">▾</span>
          </button>
        ) : (
          <h2 className="og-period">{period}</h2>
        )}
        {tab === 'month' && (
          <div className="og-seg og-calmode">
            <button type="button" className={!yearMode ? 'on' : ''} onClick={() => setCalMode('month')}>
              {tx('Mês')}
            </button>
            <button type="button" className={yearMode ? 'on' : ''} onClick={() => setCalMode('year')}>
              {tx('Ano')}
            </button>
          </div>
        )}
        <span className="og-gap" />
        {(tab === 'week' || tab === 'month') && (
          <button type="button" className="og-btn primary" onClick={newItem}>
            ＋ {tab === 'month' ? tx('Evento') : tx('Bloco')}
          </button>
        )}
        {tab === 'week' && (
          <button type="button" className="og-btn" onClick={(e) => setPop({ kind: 'weekmenu', anchor: { x: e.clientX, y: e.clientY } })} title={tx('Mais opções da semana')}>
            ⋯
          </button>
        )}
        {tab !== 'money' && tab !== 'cash' && (
          <>
            <button type="button" className="og-btn" onClick={(e) => setPop({ kind: 'cats', anchor: { x: e.clientX, y: e.clientY } })} title={tx('Categorias (nome, emoji e cor)')}>
              🎨 <span className="og-hide-sm">{tx('Categorias')}</span>
            </button>
            <button type="button" className="og-btn" onClick={(e) => setPop({ kind: 'prefs', anchor: { x: e.clientX, y: e.clientY } })} title={tx('Personalizar')}>
              ⚙ <span className="og-hide-sm">{tx('Personalizar')}</span>
            </button>
          </>
        )}
        {(tab === 'money' || tab === 'cash') && <span className="og-money-note">{tx('🔒 Tudo fica só no app, preenchido por você')}</span>}
      </div>
      )}
      {legend}

      <div className="og-body">
        {/* 🛡️ erro numa aba: só ela mostra o aviso; trocar de aba volta ao normal */}
        <SafeBoundary key={tab} inline name={tx('Esta aba do Organizador')}>
          {tab === 'week' && <WeekView data={data} update={update} tasks={tasks} cursor={cursor} onEditBlock={editBlock} onEditEvent={editEvent} onOpenTasks={openTasks} isMobile={isMobile} />}
          {yearMode && (
            <YearView
              data={data}
              tasks={tasks}
              cursor={cursor}
              onOpenMonth={(ms) => {
                setCursor(ms);
                setSel(ms);
                setCalMode('month');
              }}
              onDayMenu={(dk, anchor) => setPop({ kind: 'yday', anchor, dk })}
            />
          )}
          {tab === 'month' && !yearMode && (
            <MonthView
              data={data}
              update={update}
              tasks={tasks}
              cursor={cursor}
              sel={sel}
              setSel={setSel}
              onEditEvent={editEvent}
              onEditBlock={editBlock}
              onOpenTasks={openTasks}
              onGoWeek={(dk) => {
                setCursor(dk);
                setTab('week');
              }}
              isMobile={isMobile}
            />
          )}
          {tab === 'routine' && <RoutineView data={data} update={update} cursor={cursor} flash={flash} pid={pid} />}
          {tab === 'money' && <MoneyView data={data} update={update} cursor={cursor} flash={flash} isMobile={isMobile} />}
          {tab === 'cash' && <StoreView data={data} update={update} cursor={cursor} flash={flash} isMobile={isMobile} />}
          {tab === 'sheets' && <Planilhas embedded />}
        </SafeBoundary>
      </div>

      {toast && <div className="og-toast">{toast}</div>}

      {pop && pop.kind === 'block' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={340} title={pop.isNew ? tx('Novo bloco') : tx('Editar bloco')}>
          <BlockEditor
            key={pop.draft.id}
            data={data}
            draft={pop.draft}
            dk={pop.dk}
            isNew={pop.isNew}
            onSave={saveBlock}
            onDelete={(scope) => deleteBlock(pop.draft, pop.dk, scope)}
            onDuplicate={() => duplicateBlock(pop.draft, pop.dk)}
            onClose={() => setPop(null)}
          />
        </Pop>
      )}
      {pop && pop.kind === 'event' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={340} title={pop.isNew ? tx('Novo evento') : tx('Editar evento')}>
          <EventEditor key={pop.draft.id} data={data} draft={pop.draft} isNew={pop.isNew} onSave={saveEvent} onDelete={() => deleteEvent(pop.draft)} />
        </Pop>
      )}
      {pop && pop.kind === 'cats' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={360} title={tx('Categorias')}>
          <CatsEditor data={data} update={update} />
        </Pop>
      )}
      {pop && pop.kind === 'prefs' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={340} title={tx('Personalizar')}>
          <PrefsEditor p={p} setPrefs={setPrefs} />
        </Pop>
      )}
      {pop && pop.kind === 'yday' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={240} className="og-menu">
          <div className="og-menu-title">{parseDateKey(pop.dk).toLocaleDateString(getLocale(), { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}</div>
          <button type="button" onClick={() => editEvent({ draft: { id: uid('e'), date: pop.dk }, isNew: true }, pop.anchor)}>
            {tx('＋ Marcar algo neste dia')}
          </button>
          <button
            type="button"
            onClick={() => {
              setCursor(pop.dk);
              setSel(pop.dk);
              setCalMode('month');
              setPop(null);
            }}
          >
            {tx('🗓️ Abrir o mês e a agenda do dia')}
          </button>
        </Pop>
      )}
      {pop && pop.kind === 'weekmenu' && (
        <Pop anchor={pop.anchor} onClose={() => setPop(null)} width={260} className="og-menu">
          <button type="button" onClick={copyLastWeek}>
            {tx('⧉ Copiar blocos da semana passada')}
          </button>
          <button
            type="button"
            onClick={() => {
              setPrefs({ side: !p.side });
              setPop(null);
            }}
          >
            {p.side ? tx('◧ Esconder o painel do lado') : tx('◧ Mostrar o painel do lado')}
          </button>
        </Pop>
      )}

      {!isMobile && view !== 'full' && (
        <>
          <span className="fw-resize br" onPointerDown={(e) => startWinDrag(e, 'br')} title={tx('Arraste para mudar o tamanho')} aria-hidden="true" />
          <span className="fw-resize tr" onPointerDown={(e) => startWinDrag(e, 'tr')} title={tx('Arraste para mudar o tamanho')} aria-hidden="true" />
        </>
      )}
    </div>
  );
}

// ---------- categorias ----------
function CatsEditor({ data, update }) {
  const setCats = (fn) => update((x) => ({ ...x, cats: fn(x.cats) }));
  const patch = (id, v) => setCats((l) => l.map((c) => (c.id === id ? { ...c, ...v } : c)));
  const remove = async (c) => {
    const used = data.blocks.some((b) => b.catId === c.id) || data.events.some((e) => e.catId === c.id);
    if (used && !(await ask({ title: tx('Excluir “{name}”?', { name: c.name }), message: tx('Os blocos e eventos dela continuam, só ficam sem categoria.'), yes: tx('Excluir'), danger: true }))) return;
    setCats((l) => l.filter((v) => v.id !== c.id));
  };
  const move = (i, dir) =>
    setCats((l) => {
      const j = i + dir;
      if (j < 0 || j >= l.length) return l;
      const c = [...l];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });
  return (
    <div className="og-cats-edit">
      {data.cats.map((c, i) => (
        <div key={c.id} className="og-cat-row">
          <span className="og-hmove">
            <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={tx('Subir')}>
              ▲
            </button>
            <button type="button" onClick={() => move(i, 1)} disabled={i === data.cats.length - 1} aria-label={tx('Descer')}>
              ▼
            </button>
          </span>
          <EmojiTableButton className="og-emoji-btn" label={<span className="og-emoji-now">{c.emoji}</span>} onPick={(v) => patch(c.id, { emoji: v })} />
          <input value={c.name} onChange={(e) => patch(c.id, { name: e.target.value })} maxLength={30} />
          <label className="og-swatch" style={{ background: c.color }} title={tx('Cor')}>
            <input type="color" value={c.color} onChange={(e) => patch(c.id, { color: e.target.value })} />
          </label>
          <button type="button" className="og-x" onClick={() => remove(c)} aria-label={tx('Excluir')}>
            ✕
          </button>
        </div>
      ))}
      <button
        type="button"
        className="og-btn og-add-cat"
        onClick={() => setCats((l) => [...l, { id: uid('c'), name: 'Nova categoria', emoji: '🏷️', color: COLORS[l.length % COLORS.length] }])}
      >
        {tx('＋ Nova categoria')}
      </button>
    </div>
  );
}

// ---------- personalizar ----------
function PrefsEditor({ p, setPrefs }) {
  const hours = Array.from({ length: 25 }, (_, i) => i);
  const order = Array.from({ length: 7 }, (_, i) => (i + p.weekStart) % 7);
  return (
    <div className="og-form og-prefs">
      <span className="og-lbl">{tx('A semana começa no')}</span>
      <div className="og-seg">
        <button type="button" className={p.weekStart === 0 ? 'on' : ''} onClick={() => setPrefs({ weekStart: 0 })}>
          {tx('Domingo')}
        </button>
        <button type="button" className={p.weekStart === 1 ? 'on' : ''} onClick={() => setPrefs({ weekStart: 1 })}>
          {tx('Segunda')}
        </button>
      </div>
      <span className="og-lbl">{tx('Dias que aparecem na semana')}</span>
      <div className="og-days-pick">
        {order.map((d) => (
          <button
            key={d}
            type="button"
            className={p.days.includes(d) ? 'on' : ''}
            onClick={() => {
              const next = p.days.includes(d) ? p.days.filter((x) => x !== d) : [...p.days, d].sort();
              if (next.length) setPrefs({ days: next });
            }}
          >
            {tx(WD_SHORT[d])}
          </button>
        ))}
      </div>
      <span className="og-lbl">{tx('Horas na grade')}</span>
      <div className="og-row og-time">
        <select value={p.hourFrom} onChange={(e) => setPrefs({ hourFrom: Math.min(Number(e.target.value), p.hourTo - 1) })}>
          {hours.slice(0, 24).map((h) => (
            <option key={h} value={h}>
              {String(h).padStart(2, '0')}:00
            </option>
          ))}
        </select>
        <span>{tx('até')}</span>
        <select value={p.hourTo} onChange={(e) => setPrefs({ hourTo: Math.max(Number(e.target.value), p.hourFrom + 1) })}>
          {hours.slice(1).map((h) => (
            <option key={h} value={h}>
              {String(h).padStart(2, '0')}:00
            </option>
          ))}
        </select>
      </div>
      <span className="og-lbl">{tx('Ímã ao arrastar')}</span>
      <div className="og-seg four">
        {[5, 15, 30, 60].map((m) => (
          <button key={m} type="button" className={p.snap === m ? 'on' : ''} onClick={() => setPrefs({ snap: m })}>
            {m === 60 ? '1h' : tx('{m}min', { m })}
          </button>
        ))}
      </div>
      <span className="og-lbl">{tx('Altura das horas')}</span>
      <div className="og-seg three">
        {[
          ['compacta', 'Compacta'],
          ['normal', 'Normal'],
          ['grande', 'Grande']
        ].map(([k, n]) => (
          <button key={k} type="button" className={p.density === k ? 'on' : ''} onClick={() => setPrefs({ density: k })}>
            {tx(n)}
          </button>
        ))}
      </div>
      <span className="og-lbl">{tx('Mostrar')}</span>
      {[
        ['showEvents', 'Eventos na semana e no mês'],
        ['showTasks', 'Tarefas com data (das Tarefas T)'],
        ['showNow', 'Linha da hora atual'],
        ['side', 'Painel do lado na semana (foco e tempo)']
      ].map(([k, n]) => (
        <label key={k} className="og-switch">
          <input type="checkbox" checked={Boolean(p[k])} onChange={(e) => setPrefs({ [k]: e.target.checked })} />
          {tx(n)}
        </label>
      ))}
      <button type="button" className="og-link" onClick={() => setPrefs({ ...DEFAULT_PREFS, hiddenCats: p.hiddenCats })}>
        {tx('Voltar ao padrão')}
      </button>
    </div>
  );
}
