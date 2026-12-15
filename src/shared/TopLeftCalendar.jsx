// =========================================================
// 🗓️ CALENDÁRIO DO CANTO SUPERIOR ESQUERDO (só PC e tablet)
// Mini calendário do mês com os botões do Organizador (O) dentro:
// Semana, Mês, Hábitos, Dinheiro, Loja e caixa e Planilhas, cada um
// abrindo o Organizador já na aba certa. Clicar num dia abre o Mês
// com o dia escolhido. Os dias com eventos do Organizador ganham um
// pontinho. O "–" no topo recolhe o calendário (os botões continuam).
// No celular nada disso aparece: lá a tela inicial (MobileHub) cuida.
// =========================================================
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { tx } from '../i18n/index.jsx';
import { useActiveProfileId } from './activeProfile.js';
import { openOrganizadorAt } from './organizadorPanel.js';
import { sfx } from '../modes/arvore/lib/sound.js';
import { MONTHS, addDays, addMonths, startOfWeek, todayKey, useOrganizer, useTaskLists } from '../modes/organizador/store.js';
import CalendarAgenda, { dayItems } from './CalendarAgenda.jsx';
import { announceSide, useSideExclusive } from './DeskSidePanels.jsx';
import { TOOL_PATHS } from './ToolIcon.jsx';
import './topLeftCalendar.css';

const WD_LETTER = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const WD_FULL = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

// as abas do Organizador (mesmos ids de Organizador.jsx)
const TABS = [
  ['week', 'Semana', TOOL_PATHS.O],
  ['month', 'Mês', 'M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM16 3v4M8 3v4M4 11h16M4 16h16M9.3 11v10M14.7 11v10'],
  ['routine', 'Hábitos', 'M10 6h10M10 12h10M10 18h10M4 6l1.2 1.2L7.5 5M4 12l1.2 1.2L7.5 11M4 18l1.2 1.2L7.5 17'],
  ['money', 'Dinheiro', 'M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.6 3 2 3 .9 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6.5v1.5M12 16v1.5'],
  ['cash', 'Lojinha', 'M4 9l1.5-5h13L20 9M4 9h16v1a2.7 2.7 0 0 1-5.3 0 2.7 2.7 0 0 1-5.4 0A2.7 2.7 0 0 1 4 10zM5 12.5V20h14v-7.5M10 20v-4h4v4'],
  ['sheets', 'Planilhas', 'M4 5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 9.5h16M4 15h16M10 4v16']
];

const MIN_KEY = 'orbe-tlcal-min';
const readMin = () => {
  try {
    return localStorage.getItem(MIN_KEY) === '1';
  } catch {
    return false;
  }
};

const Icon = ({ d, size = 15 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

export default function TopLeftCalendar() {
  const pid = useActiveProfileId();
  const [data] = useOrganizer(pid);
  const tasks = useTaskLists();
  // 🗓️ painel da agenda (setinha ao lado do calendário)
  const [agenda, setAgenda] = useState(false);
  const closeAgenda = useCallback(() => setAgenda(false), []);
  useSideExclusive('agenda', closeAgenda);
  const [colH, setColH] = useState(0);
  const weekStart = data.prefs.weekStart === 0 ? 0 : 1;
  const today = todayKey();
  const [month, setMonth] = useState(() => `${today.slice(0, 7)}-01`);
  const [min, setMinRaw] = useState(readMin);
  const setMin = (v) => {
    setMinRaw(v);
    try {
      localStorage.setItem(MIN_KEY, v ? '1' : '0');
    } catch {
      /* só não lembra */
    }
  };

  // altura do canto (botões + calendário): o tablet estreito empurra o conteúdo; no PC vira zoom para caber
  const ref = useRef(null);
  useEffect(() => {
    const box = ref.current && ref.current.parentElement;
    const screen = box && box.closest('.app-screen');
    if (!box || !screen || typeof ResizeObserver === 'undefined') return undefined;
    // PC: a coluna encolhe para caber sempre na tela
    const desk = box.parentElement;
    const fit = () => {
      setColH(box.offsetHeight); // a agenda vai do topo do calendário até o fim da coluna
      // altura do canto todo (botões do topo + coluna), para o tablet estreito
      screen.style.setProperty('--tl-h', `${Math.round((desk || box).offsetHeight)}px`);
      const h = box.offsetHeight; // altura sem o zoom (transform não muda offsetHeight)
      // logo embaixo dos botões do topo; encolhe se passar do fim da tela
      const room = window.innerHeight - box.getBoundingClientRect().top - 16;
      box.style.setProperty('--tl-scale', h > room ? (room / h).toFixed(3) : '1');
    };
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    window.addEventListener('resize', fit);
    fit();
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', fit);
      screen.style.removeProperty('--tl-h');
      box.style.removeProperty('--tl-scale');
    };
  }, []);

  const [y, m] = month.split('-').map(Number);
  const first = startOfWeek(month, weekStart);
  const days = Array.from({ length: 42 }, (_, i) => addDays(first, i));
  // 5 ou 6 semanas: a última linha só aparece se tiver dia do mês
  const rows = days[35].slice(0, 7) === month.slice(0, 7) ? 6 : 5;
  const shown = days.slice(0, rows * 7);
  const step = (dir) => {
    sfx.play('tick');
    setMonth((c) => addMonths(c, dir));
  };
  const isThisMonth = month.slice(0, 7) === today.slice(0, 7);

  return (
    <section ref={ref} className={`tl-cal ${min ? 'is-min' : ''}`} aria-label={tx('Calendário e Organizador')}>
      {/* setinha da agenda: ao lado do calendário, no meio dele */}
      <button
        type="button"
        className={`tl-cal-agenda-btn ${agenda ? 'is-on' : ''}`}
        onClick={() => {
          sfx.play('tick');
          if (!agenda) announceSide('agenda');
          setAgenda((v) => !v);
        }}
        title={agenda ? tx('Fechar a agenda') : tx('Abrir a agenda: hoje, semana e mês')}
        aria-label={agenda ? tx('Fechar a agenda') : tx('Abrir a agenda: hoje, semana e mês')}
        aria-expanded={agenda}
      >
        <Icon d={agenda ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6'} size={18} />
      </button>
      {agenda && (
        <div className="tl-agenda-wrap" style={colH ? { height: colH } : undefined}>
          <CalendarAgenda data={data} tasks={tasks} today={today} weekStart={weekStart} onClose={closeAgenda} />
        </div>
      )}
      <header className="tl-cal-head">
        <button type="button" className="tl-cal-nav" onClick={() => step(-1)} title={tx('Mês anterior')} aria-label={tx('Mês anterior')}>
          <Icon d="M15 6l-6 6 6 6" size={14} />
        </button>
        <button
          type="button"
          className="tl-cal-title"
          title={isThisMonth ? tx('Abrir o mês no Organizador (O)') : tx('Voltar para hoje')}
          onClick={() => {
            sfx.play('tick');
            if (isThisMonth) openOrganizadorAt('month');
            else setMonth(`${today.slice(0, 7)}-01`);
          }}
        >
          {tx(MONTHS[m - 1])} <small>{y}</small>
        </button>
        <button type="button" className="tl-cal-nav" onClick={() => step(1)} title={tx('Próximo mês')} aria-label={tx('Próximo mês')}>
          <Icon d="M9 6l6 6-6 6" size={14} />
        </button>
        <button
          type="button"
          className="tl-cal-nav tl-cal-min"
          onClick={() => {
            sfx.play('tick');
            setMin(!min);
          }}
          title={min ? tx('Mostrar o calendário') : tx('Recolher o calendário')}
          aria-label={min ? tx('Mostrar o calendário') : tx('Recolher o calendário')}
          aria-expanded={!min}
        >
          <Icon d={min ? 'M6 9l6 6 6-6' : 'M6 15l6-6 6 6'} size={14} />
        </button>
      </header>

      {!min && (
        <div className="tl-cal-grid" role="grid">
          {Array.from({ length: 7 }, (_, i) => (i + weekStart) % 7).map((d, i) => (
            <span key={`w${i}`} className={`tl-cal-wd ${d === 0 || d === 6 ? 'is-weekend' : ''}`} title={tx(WD_FULL[d])}>
              {tx(WD_LETTER[d])}
            </span>
          ))}
          {shown.map((dk) => {
            const out = dk.slice(0, 7) !== month.slice(0, 7);
            // bolinhas: o que tem marcado só para esse dia (eventos, blocos do dia, tarefas com prazo), na cor de cada um
            const evs = out ? [] : dayItems(data, tasks, dk, true);
            const isToday = dk === today;
            return (
              <button
                key={dk}
                type="button"
                className={`tl-cal-day ${out ? 'is-out' : ''} ${isToday ? 'is-today' : ''} ${evs.length ? 'has-ev' : ''}`}
                title={evs.length ? `${dk.split('-').reverse().join('/')} · ${evs.map((e) => e.title).join(', ')}` : dk.split('-').reverse().join('/')}
                onClick={() => {
                  sfx.play('tick');
                  openOrganizadorAt('month', dk);
                }}
              >
                {Number(dk.slice(8))}
                {evs.length > 0 && (
                  <i className="tl-cal-dots" aria-hidden="true">
                    {evs.slice(0, 3).map((e, i) => (
                      <b key={i} style={{ background: e.color }} />
                    ))}
                  </i>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="tl-cal-tools" role="group" aria-label={tx('Organizador (O)')}>
        {TABS.map(([id, label, d]) => (
          <button
            key={id}
            type="button"
            className={`tl-cal-tool tl-og-${id}`}
            title={`${tx('Organizador')} · ${tx(label)}`}
            onClick={() => {
              sfx.play('tick');
              openOrganizadorAt(id);
            }}
          >
            <Icon d={d} size={14} />
            <span>{tx(label)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
