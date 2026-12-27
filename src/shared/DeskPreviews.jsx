// =========================================================
// 🪟 MINI PRÉVIAS DA TELA DE HABILIDADES (só PC e tablet)
// • KanbanMini: o primeiro quadro do Kanban (colunas e alguns cartões)
// • NotesMini: a última nota do editor de notas (título e começo do texto)
// • HabitsMini: os hábitos com as bolinhas da semana (acesas = feito)
// Clicar abre a janela de verdade. Nada bloqueado (🔐) ou oculto (🙈)
// aparece aqui. No celular nada disso é montado.
// =========================================================
import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { tx } from '../i18n/index.jsx';
import { useNeuronios, plainText, noteLockOf } from '../modes/neuronios/store.js';
import { boardIsHidden } from '../modes/neuronios/boardLink.js';
import { setKanbanOpen, useKanbanOpen } from './kanbanPanel.js';
import { openNoteInPanel, setNotesPanelOpen } from './notesPanel.js';
import { openOrganizadorAt, toggleHabits } from './organizadorPanel.js';
import { useActiveProfileId } from './activeProfile.js';
import { addDays, eventsOn, isHidden, startOfWeek, todayKey, useOrganizer } from '../modes/organizador/store.js';
import { isRecurringDueOn, isTaskDone } from '../atualizacao2_0/TaskUpdate.js';
import { dueToday, folderOf, habitDone, inFolder, isDayOff, plannedOn } from '../modes/organizador/habits.js';
import { sfx } from '../modes/arvore/lib/sound.js';
import { TOOL_PATHS } from './ToolIcon.jsx';
import { delayDebt, waitingCheckIn, isToday, openRoutine, setRotinasOpen, statusOf, useRotinas, fmtClock, fmtHours, runOf } from '../rotinas/rotinasStore.js';
import './deskPreviews.css';
import '../rotinas/rotinas.css';
import Emo from './Emo.jsx';
import RtIcon from '../rotinas/RtIcon.jsx';

// o Kanban de verdade, reduzido (carrega só quando aparece)
const KanbanMiniBoards = lazy(() => import('./KanbanMiniBoards.jsx'));

const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

// pasta (de notas) oculta ou com cadeado, subindo pelas pastas de cima
const folderBlocked = (fid, folders) => {
  let cur = fid;
  let guard = 0;
  while (cur && guard++ < 64) {
    const f = folders.find((x) => x.id === cur);
    if (!f) break;
    if (f.hidden || f.lock) return true;
    cur = f.parentId;
  }
  return false;
};

function usePrivacy(store) {
  return useMemo(() => {
    const data = { folders: store.folders, boards: store.boards, boardFolders: store.boardFolders };
    const noteOk = (n) => Boolean(n) && !n.hidden && !noteLockOf(n, data) && !folderBlocked(n.folderId, store.folders);
    const boardOk = (b) => {
      if (!b || b.lock || boardIsHidden(b, { boardFolders: store.boardFolders, folders: store.folders })) return false;
      const bf = b.folderId && store.boardFolders.find((f) => f.id === b.folderId);
      return !(bf && (bf.lock || bf.hidden));
    };
    return { noteOk, boardOk };
  }, [store.folders, store.boards, store.boardFolders]);
}

const readActiveNote = () => {
  try {
    return JSON.parse(localStorage.getItem('nr-notes-active') || 'null');
  } catch {
    return null;
  }
};

// ---------- Kanban ----------
// pasta de quadros aberta por último no Kanban (a mesma que ele guarda)
const readKbFolder = () => {
  try {
    return localStorage.getItem('kb-folder') || 'all';
  } catch {
    return 'all';
  }
};

export function KanbanMini() {
  const store = useNeuronios();
  useKanbanOpen(); // fechou o Kanban: relê a última pasta aberta
  const { boardOk } = usePrivacy(store);
  // a última pasta aberta; com cadeado (ou que sumiu), mostra "Todos"
  const fid = readKbFolder();
  const folder = fid !== 'all' && fid !== 'locked' ? store.boardFolders.find((f) => f.id === fid) : null;
  const useFolder = folder && !folder.lock && !folder.hidden;
  const boards = (useFolder ? store.boards.filter((b) => b.folderId === folder.id && !b.lock) : store.boards.filter(boardOk)).slice(0, 3);
  return (
    <button
      type="button"
      className="dp-card dp-kanban"
      onClick={() => {
        sfx.play('tick');
        setKanbanOpen(true);
      }}
      title={tx('Abrir o Kanban (K)')}
    >
      <span className="dp-head">
        <Icon d={TOOL_PATHS.K} />
        <b>{tx('Kanban')}</b>
        {useFolder ? (
          <small>{folder.name || tx('Pasta')}</small>
        ) : (
          boards.length > 0 && <small>{boards.length === 1 ? boards[0].title : tx('{n} quadros', { n: boards.length })}</small>
        )}
      </span>
      {boards.length ? (
        <Suspense fallback={<span className="dp-kb-real" />}>
          <KanbanMiniBoards store={store} boards={boards} />
        </Suspense>
      ) : (
        <span className="dp-empty">{tx('Nenhum quadro ainda. Clique para criar.')}</span>
      )}
    </button>
  );
}

// ---------- Editor de notas ----------
export function NotesMini() {
  const store = useNeuronios();
  const { noteOk } = usePrivacy(store);
  const activeId = readActiveNote();
  const note = useMemo(() => {
    const act = activeId && store.byId.get(activeId);
    if (noteOk(act)) return act;
    return [...store.notes].filter(noteOk).sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))[0] || null;
  }, [activeId, store.byId, store.notes, noteOk]);
  const text = useMemo(() => (note ? plainText(String(note.content || '').replace(/<\/(p|div|h\d|li)>|<br\s*\/?>/gi, ' $&')).replace(/\s+/g, ' ').trim().slice(0, 160) : ''), [note]);
  return (
    <button
      type="button"
      className="dp-card dp-notes"
      title={tx('Abrir o editor de notas')}
      onClick={() => {
        sfx.play('tick');
        if (note) openNoteInPanel(note.id);
        else setNotesPanelOpen(true);
      }}
    >
      <span className="dp-head">
        <Icon d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
        <b>{tx('Notas')}</b>
      </span>
      {note ? (
        <span className="dp-note">
          <strong>{note.title || tx('Sem título')}</strong>
          <span>{text || tx('Nota vazia')}</span>
        </span>
      ) : (
        <span className="dp-empty">{tx('Nenhuma nota ainda. Clique para escrever.')}</span>
      )}
    </button>
  );
}

// ---------- Hábitos ----------
// posição escolhida arrastando (fração da tela, para valer em qualquer tamanho)
// e a vista (semana ou mês). Ficam guardadas e entram no Ctrl+Z/Y.
const HB_POS_KEY = 'orbe-hb-pos';
const HB_VIEW_KEY = 'orbe-hb-view';
const HB_ALL_KEY = 'orbe-hb-all'; // true = mostra todos os hábitos (botão direito → Expandir +hábitos)
const readJSON = (k, d) => {
  try {
    const v = JSON.parse(localStorage.getItem(k) || 'null');
    return v === null ? d : v;
  } catch {
    return d;
  }
};
const writeJSON = (k, v) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* só não lembra */
  }
};

/** floating: em Neurônios (fica preso à tela, do lado direito) */
export function HabitsMini({ floating = false }) {
  // Neurônios: mora dentro da página do modo, para as janelinhas dele
  // (Mapa dos neurônios…) e as do topo (Som…) ficarem por cima
  const [host, setHost] = useState(null);
  useEffect(() => {
    if (!floating) return undefined;
    let t = 0;
    const find = () => {
      const el = document.querySelector('.tree-page.nr-page');
      if (el) setHost(el);
      else t = setTimeout(find, 200);
    };
    find();
    return () => clearTimeout(t);
  }, [floating]);
  if (floating) return host ? createPortal(<HabitsCard floating />, host) : null;
  return <HabitsCard />;
}

function HabitsCard({ floating = false }) {
  const pid = useActiveProfileId();
  const ref = useRef(null);
  const [pos, setPosRaw] = useState(() => readJSON(HB_POS_KEY, null)); // { x, y } em fração da tela
  const [view, setViewRaw] = useState(() => (readJSON(HB_VIEW_KEY, 'week') === 'month' ? 'month' : 'week'));
  const [showAll, setShowAllRaw] = useState(() => readJSON(HB_ALL_KEY, false) === true);
  const setShowAll = (v) => {
    setShowAllRaw(v);
    writeJSON(HB_ALL_KEY, v);
  };
  const [menu, setMenu] = useState(null); // { x, y } do botão direito
  const [, setTick] = useState(0);
  // desfazer/refazer: relê posição e vista
  useEffect(() => {
    const on = (e) => {
      const keys = (e.detail && e.detail.keys) || [];
      if (keys.includes(HB_POS_KEY)) setPosRaw(readJSON(HB_POS_KEY, null));
      if (keys.includes(HB_VIEW_KEY)) setViewRaw(readJSON(HB_VIEW_KEY, 'week') === 'month' ? 'month' : 'week');
      if (keys.includes(HB_ALL_KEY)) setShowAllRaw(readJSON(HB_ALL_KEY, false) === true);
    };
    const onResize = () => setTick((n) => n + 1);
    window.addEventListener('rpg-undo-restore', on);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('rpg-undo-restore', on);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // Habilidades sem posição escolhida: no meio do espaço entre a lista e a borda direita
  useEffect(() => {
    const el = ref.current;
    const panel = el && el.parentElement;
    if (!el || !panel || floating || pos || typeof ResizeObserver === 'undefined') return undefined;
    const place = () => {
      const p = panel.getBoundingClientRect();
      const gap = window.innerWidth - p.right;
      // offsetWidth = tamanho sem o zoom (o zoom cresce a partir do centro)
      el.style.setProperty('--hb-left', `${Math.round(p.width + Math.max(40, (gap - el.offsetWidth) / 2))}px`);
    };
    const ro = new ResizeObserver(place);
    ro.observe(panel);
    ro.observe(el);
    window.addEventListener('resize', place);
    place();
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', place);
    };
  }, [floating, pos]);

  // arrastar pelo topo: fica onde soltar (sempre na metade direita da tela)
  const drag = useRef(null);
  const onPointerDown = (e) => {
    if (e.button !== 0 || e.target.closest('.dp-hb-view')) return;
    const r = ref.current.getBoundingClientRect();
    drag.current = { sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top, w: r.width, h: r.height, moved: false };
    const move = (ev) => {
      const d = drag.current;
      if (!d) return;
      const dx = ev.clientX - d.sx;
      const dy = ev.clientY - d.sy;
      if (!d.moved && Math.hypot(dx, dy) < 5) return;
      d.moved = true;
      document.body.classList.add('fw-dragging');
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const x = Math.min(vw - d.w - 8, Math.max(vw / 2, d.ox + dx));
      const y = Math.min(vh - d.h - 8, Math.max(8, d.oy + dy));
      setPosRaw({ x: x / vw, y: y / vh });
    };
    const up = () => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      document.body.classList.remove('fw-dragging');
      const d = drag.current;
      if (d && d.moved) {
        setPosRaw((p) => {
          writeJSON(HB_POS_KEY, p);
          return p;
        });
        d.justDragged = true;
        setTimeout(() => (drag.current = null), 0);
      } else drag.current = null;
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
  };

  const [data, update] = useOrganizer(pid);
  const weekStart = data.prefs.weekStart === 0 ? 0 : 1;
  const today = todayKey();
  const days =
    view === 'month'
      ? Array.from({ length: new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0).getDate() }, (_, i) => `${today.slice(0, 8)}${String(i + 1).padStart(2, '0')}`)
      : Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(today, weekStart), i));
  // pasta em exibição aqui (botão direito); não muda a que está aberta na janela de Hábitos
  const folder = folderOf(data.habitFolders, data.prefs.habitMiniFolder);
  const habits = inFolder(data.habits, folder).filter((h) => !h.parentId);
  const shown = showAll ? habits : habits.slice(0, 7);
  const placed = Boolean(pos) || floating;
  const style = pos
    ? { position: 'fixed', left: Math.round(pos.x * window.innerWidth), top: Math.round(pos.y * window.innerHeight), translate: 'none' }
    : undefined;
  return (
    <div
      ref={ref}
      role="button"
      tabIndex={0}
      className={`dp-card dp-habits ${placed ? 'is-placed' : ''} ${floating ? 'is-floating' : ''} ${pos ? 'has-pos' : ''} is-${view}`}
      style={style}
      title={tx('Hábitos (H) · arraste para mudar de lugar')}
      onPointerDown={onPointerDown}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        sfx.play('tick');
        setMenu({ x: Math.min(e.clientX, window.innerWidth - 200), y: e.clientY });
      }}
      onClick={() => {
        if (drag.current && drag.current.justDragged) return;
        sfx.play('tick');
        toggleHabits();
      }}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        toggleHabits();
      }}
    >
      <span className="dp-head">
        <Icon d="M10 6h10M10 12h10M10 18h10M4 6l1.2 1.2L7.5 5M4 12l1.2 1.2L7.5 11M4 18l1.2 1.2L7.5 17" />
        <b className="dp-hb-title" title={folder ? folder.name : undefined}>
          {folder && folder.emoji ? <Emo value={folder.emoji} /> : null} {folder ? folder.name : tx('Hábitos')}
        </b>
        <button
          type="button"
          className="dp-hb-view"
          title={view === 'week' ? tx('Ver o mês') : tx('Ver a semana')}
          onClick={(e) => {
            e.stopPropagation();
            sfx.play('tick');
            const next = view === 'week' ? 'month' : 'week';
            setViewRaw(next);
            writeJSON(HB_VIEW_KEY, next);
          }}
        >
          {view === 'week' ? tx('semana') : tx('mês')}
        </button>
      </span>
      {shown.length ? (
        <span className="dp-hb-list">
          {shown.map((h) => (
            <span key={h.id} className="dp-hb-row" style={{ '--h': h.color || 'var(--theme-accent, #7c5cff)' }} title={h.name}>
              <span className="dp-hb-name"><Emo value={h.emoji} fallback="•" /></span>
              <span className="dp-hb-dots" aria-hidden="true">
                {days.map((dk) => {
                  const done = habitDone(h, dk);
                  const cls = done ? 'is-done' : dk > today ? 'is-future' : plannedOn(h, dk) ? 'is-due' : 'is-off';
                  return <i key={dk} className={`${cls} ${dk === today ? 'is-today' : ''}`} />;
                })}
              </span>
            </span>
          ))}
          {habits.length > shown.length && <span className="dp-kb-more">+{habits.length - shown.length}</span>}
        </span>
      ) : (
        <span className="dp-empty">{folder ? tx('Pasta vazia.') : tx('Nenhum hábito ainda. Clique para criar.')}</span>
      )}
      {menu && (
        <HabitsMenu
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          folders={data.habitFolders}
          folder={folder}
          onFolder={(id) => {
            sfx.play('tick');
            update((x) => ({ ...x, prefs: { ...x.prefs, habitMiniFolder: id } }));
            setMenu(null);
          }}
          onNew={() => {
            sfx.play('tick');
            setMenu(null);
            toggleHabits();
          }}
          label={showAll ? tx('Esconder +hábitos') : tx('Expandir +hábitos')}
          disabled={!showAll && habits.length <= 7}
          onPick={() => {
            sfx.play('tick');
            setShowAll(!showAll);
            setMenu(null);
          }}
        />
      )}
    </div>
  );
}

// ---------- Rotinas (embaixo dos Hábitos) ----------
// Um quadradinho separado, logo embaixo do dos Hábitos: acompanha o lugar e o
// tamanho dele (inclusive quando ele é arrastado). As rotinas de hoje, em ordem
// de horário: a que está rodando mostra quanto falta.
// só um cartão das Rotinas por vez (a tela de Habilidades e o Neurônios montam um cada)
let rtMiniOwner = null;
const rtMiniWait = new Set();
export function RotinasMini() {
  const [place, setPlace] = useState(null);
  const [me] = useState(() => ({}));
  const [isOwner, setIsOwner] = useState(false);
  useEffect(() => {
    const claim = () => {
      if (!rtMiniOwner) rtMiniOwner = me;
      setIsOwner(rtMiniOwner === me);
    };
    rtMiniWait.add(claim);
    claim();
    return () => {
      rtMiniWait.delete(claim);
      if (rtMiniOwner === me) {
        rtMiniOwner = null;
        rtMiniWait.forEach((fn) => fn());
      }
    };
  }, [me]);
  useEffect(() => {
    if (!isOwner) return undefined;
    let last = '';
    let raf = 0;
    // a cada quadro: lê onde o Hábitos está e move o cartão das Rotinas junto,
    // direto no estilo (sem redesenhar) — fica colado nele, sem travar
    const follow = () => {
      // o Hábitos que está à vista (no Neurônios o da tela de Habilidades fica escondido)
      const hb = [...document.querySelectorAll('.dp-habits')].find((e) => e.offsetWidth > 0 && e.getClientRects().length > 0);
      if (!hb || !hb.parentElement) {
        if (last) setPlace(null);
        last = '';
        return;
      }
      const card = document.querySelector('.dp-rotinas');
      // Hábitos no meio da página (telas menores): guarda espaço embaixo dele para as Rotinas
      if (card && !document.body.classList.contains('fw-dragging')) {
        const inFlow = !/^(absolute|fixed)$/.test(getComputedStyle(hb).position);
        const room = inFlow ? `${Math.round(card.getBoundingClientRect().height + 24)}px` : '';
        if (hb.style.marginBottom !== room) hb.style.marginBottom = room;
      }
      const r = hb.getBoundingClientRect();
      // tamanho na tela ÷ tamanho real = o zoom/escala que o Hábitos tem
      const scale = hb.offsetWidth ? r.width / hb.offsetWidth : 1;
      const next = { left: r.left, top: r.bottom + 10 * scale, width: hb.offsetWidth, scale: Math.round(scale * 1000) / 1000 };
      // flutuando (Neurônios): o cartão fica na mesma camada do Hábitos
      next.floating = hb.classList.contains('is-floating');
      const key = `${Math.round(next.left * 2)}|${Math.round(next.top * 2)}|${next.width}|${next.scale}|${next.floating}`;
      if (key === last) return;
      if (!last || !card || !last.endsWith(String(next.floating))) {
        last = key;
        setPlace(next); // primeira vez: monta o cartão
        return;
      }
      last = key;
      card.style.left = `${next.left}px`;
      card.style.top = `${next.top}px`;
      card.style.width = `${next.width}px`;
      card.style.scale = String(next.scale);
    };
    // a cada quadro (fluido ao arrastar) + de reserva a cada meio segundo
    // (com a janela escondida/minimizada os quadros param)
    const loop = () => {
      follow();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    follow();
    const backup = setInterval(follow, 500);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(backup);
      const hb = document.querySelector('.dp-habits');
      if (hb) hb.style.marginBottom = '';
    };
  }, [isOwner]);
  if (!place || !isOwner) return null;
  // fica na tela do app (pega as cores do tema), fora do lugar dos Hábitos (que tem zoom)
  const floatHost = place.floating ? document.querySelector('.tree-page.nr-page') : null;
  return createPortal(<RotinasCard place={place} />, floatHost || document.querySelector('.app-screen') || document.body);
}

function RotinasCard({ place }) {
  const { data } = useRotinas();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    // pagando atraso: a cada segundo (senão a contagem pulava de 5 em 5)
    const paying = data.routines.some((r) => (runOf(r.id) || {}).payAt);
    const t = setInterval(() => setNow(Date.now()), paying ? 1000 : 5000);
    return () => clearInterval(t);
  }, [data]);
  const list = data.routines
    .map((r) => ({ r, st: statusOf(r, now), pay: (runOf(r.id) || {}).payAt || null }))
    .filter(({ r, st, pay }) => !r.disabled && (isToday(r, now) || st.status === 'running' || st.status === 'paused' || pay))
    .sort((a, b) => String(a.r.start).localeCompare(String(b.r.start)));
  const open = (id = null) => {
    sfx.play('tick');
    if (id) openRoutine(id);
    else setRotinasOpen(true);
  };
  const label = ({ r, st, pay }) => {
    // ⏳ pagando atraso: aparece aqui enquanto o cronômetro roda
    if (pay) {
      // o mesmo do timer da tela: quanto falta pagar, descendo
      const left = Math.max(0, delayDebt(r.id).left * 60000 - (now - pay));
      return (
        <span className="dp-rt-pay" title={tx('Pagando atraso · falta {t}', { t: fmtClock(left) })}>
          <RtIcon name="hourglass" size={11} /> {fmtClock(left)}
        </span>
      );
    }
    if (st.status === 'running') return `${fmtHours(st.end - now)}`;
    if (st.status === 'paused') return tx('pausada');
    if (st.status === 'skipped') return tx('pulada');
    if (st.status === 'done') return tx('feita');
    return r.start;
  };
  return (
    <div
      role="button"
      tabIndex={0}
      className="dp-card dp-rotinas"
      style={{ position: 'fixed', left: place.left, top: place.top, width: place.width, scale: String(place.scale) }}
      title={tx('Rotinas: horários com timer e o Chefe Cérebro')}
      onClick={(e) => {
        e.stopPropagation();
        open();
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        open();
      }}
    >
      <span className="dp-head">
        <Icon d="M21 12a9 9 0 1 1-3-6.7M21 4v5h-5M12 7v5l3 2" />
        <b>{tx('Rotinas')}</b>
      </span>
      {list.length ? (
        <span className="dp-rt-list">
          {list.slice(0, 4).map(({ r, st, pay }) => (
            <span
              key={r.id}
              className={`dp-rt-row is-${st.status} ${(runOf(r.id) || {}).payAt ? 'is-paying' : ''}`}
              style={{ '--rt': r.color }}
              onClick={(e) => {
                e.stopPropagation();
                open(r.id);
              }}
            >
              <span><Emo value={r.emoji} /></span>
              <b>{r.name}</b>
              <small>{label({ r, st, pay })}</small>
              {(st.status === 'running' || st.status === 'paused') && (
                <span className="dp-rt-bar">
                  <i style={{ width: `${Math.min(100, Math.max(0, ((now - st.start) / (st.end - st.start)) * 100))}%` }} />
                </span>
              )}
            </span>
          ))}
          {list.length > 4 && <span className="dp-kb-more">+{list.length - 4}</span>}
        </span>
      ) : (
        <span className="dp-empty">{data.routines.length ? tx('Nenhuma rotina hoje.') : tx('Crie uma rotina: horário, timer e o Chefe Cérebro.')}</span>
      )}
    </div>
  );
}

// menuzinho do botão direito do Hábitos (fica no <body>: o quadradinho tem zoom)
function HabitsMenu({ x, y, label, disabled, onPick, onClose, folders, folder, onFolder, onNew }) {
  const box = useRef(null);
  // perto do fim da tela: sobe para caber inteiro
  useLayoutEffect(() => {
    const el = box.current;
    el.style.top = `${Math.max(8, Math.min(y, window.innerHeight - el.offsetHeight - 8))}px`;
    el.style.left = `${Math.max(8, Math.min(x, window.innerWidth - el.offsetWidth - 8))}px`;
  }, [x, y]);
  useEffect(() => {
    const down = (e) => !e.target.closest('.dp-hb-menu') && onClose();
    const key = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('keydown', key);
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('keydown', key);
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);
  return createPortal(
    <div ref={box} className="dp-hb-menu" role="menu" style={{ left: x, top: y }} onClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}>
      <button type="button" role="menuitem" disabled={disabled} onClick={onPick} title={disabled ? tx('Todos os hábitos já aparecem') : undefined}>
        {label}
      </button>
      <small>{tx('Pasta em exibição')}</small>
      <div className="dp-hb-folders">
        {folders.length > 0 &&
          [{ id: null, name: tx('Todos os hábitos') }, ...folders].map((f) => {
            const on = (folder ? folder.id : null) === f.id;
            return (
              <button key={f.id || 'all'} type="button" role="menuitemradio" aria-checked={on} className={on ? 'on' : ''} onClick={() => onFolder(f.id)}>
                {f.emoji ? <Emo value={f.emoji} /> : <RtIcon name={f.id ? 'folder' : 'list'} size={13} />}
                <span>{tx(f.name)}</span>
                {on && <RtIcon name="check" size={13} />}
              </button>
            );
          })}
        {!folders.length && (
          <button type="button" role="menuitem" onClick={onNew}>
            <RtIcon name="plus" size={13} />
            <span>{tx('Criar pasta em Hábitos')}</span>
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}

// ---------- 🔔 Notificações de hoje ----------
// O que tem para fazer hoje, num lugar só: missões, tarefas (atrasadas e de
// hoje), eventos do Organizador, hábitos que faltam, cartas para estudar e a
// pergunta do Espelho. Cada linha abre o lugar certo. Clicar na caixa abre a
// janela com tudo. O sino cortado silencia (a prévia esconde a lista e mostra
// "Silenciado"); vale para a prévia e a janela, e entra no Ctrl+Z/Y.
const MUTE_KEY = 'orbe-notif-muted';
const muteSubs = new Set();
const readMuted = () => {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
};
const setMuted = (v) => {
  try {
    localStorage.setItem(MUTE_KEY, v ? '1' : '0');
  } catch {
    /* só não lembra */
  }
  muteSubs.forEach((f) => f());
};
const useMuted = () =>
  useSyncExternalStore((f) => {
    muteSubs.add(f);
    // desfazer/refazer (Ctrl+Z/Y) muda o valor guardado: relê
    const onUndo = (e) => {
      const keys = (e.detail && e.detail.keys) || [];
      if (keys.includes(MUTE_KEY)) f();
    };
    window.addEventListener('rpg-undo-restore', onUndo);
    return () => {
      muteSubs.delete(f);
      window.removeEventListener('rpg-undo-restore', onUndo);
    };
  }, readMuted);

const BELL = 'M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0';
const BELL_OFF = 'M8.7 3A6 6 0 0 1 18 8c0 2.6.4 4.5 1 5.9M17 17H3s3-2 3-9c0-.7.1-1.4.4-2M10.3 21a1.94 1.94 0 0 0 3.4 0M2 2l20 20';

function MuteButton({ muted }) {
  return (
    <span
      role="button"
      tabIndex={0}
      className={`dp-notif-mute ${muted ? 'is-muted' : ''}`}
      title={muted ? tx('Ligar as notificações') : tx('Silenciar as notificações')}
      aria-label={muted ? tx('Ligar as notificações') : tx('Silenciar as notificações')}
      aria-pressed={muted}
      onClick={(e) => {
        e.stopPropagation();
        sfx.play('tick');
        setMuted(!muted);
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        setMuted(!muted);
      }}
    >
      <Icon d={muted ? BELL_OFF : BELL} />
    </span>
  );
}

// tudo o que vale para hoje, em grupos (a janela mostra todos; a prévia, um resumo)
function useNotifGroups({ missionsLeft = 0, taskState, flashDue = 0, espelhoPending = false, onMissions, onTasks, onFlash, onEspelho }) {
  const pid = useActiveProfileId();
  const [data] = useOrganizer(pid);
  const weekStart = data.prefs.weekStart === 0 ? 0 : 1;
  const today = todayKey();
  const lists = (taskState && taskState.taskLists) || [];
  const tasks = [];
  lists.forEach((list) =>
    (list.notifyOff ? [] : list.tasks || []).forEach((t) => {
      if (t.isRecurring) {
        if (isRecurringDueOn(t, today) && !isTaskDone(t, today)) tasks.push({ t, late: false });
        return;
      }
      if (t.completed || !t.dueDate || t.dueDate > today) return;
      tasks.push({ t, late: t.dueDate < today });
    })
  );
  tasks.sort((a, b) => Number(b.late) - Number(a.late));
  const habits = data.habits.filter((h) => !h.parentId && dueToday(h, today, weekStart) && !habitDone(h, today) && !isDayOff(h, today));
  const events = eventsOn(data, today)
    .filter((e) => !isHidden(data, e))
    .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
  const openDay = () => openOrganizadorAt('month', today);
  // ⏱️ Rotinas: rodando, esperando você, pausada, a próxima de hoje e atraso devendo
  const rot = useRotinas();
  const [nowT, setNowT] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowT(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const rtRows = [];
  rot.data.routines
    .filter((r) => !r.disabled && r.notify !== false)
    .forEach((r) => {
      const st = statusOf(r, nowT);
      const run = runOf(r.id) || {};
      const icon = <Emo value={r.emoji} fallback="⏱️" />;
      const open = () => openRoutine(r.id);
      if (run.payAt) rtRows.push({ key: `rp${r.id}`, icon, text: tx('{n}: pagando atraso', { n: r.name }), sub: fmtClock(nowT - run.payAt), onClick: open });
      if (st.status === 'running' && waitingCheckIn(run)) rtRows.push({ key: `rr${r.id}`, icon, text: tx('{n} já começou', { n: r.name }), sub: tx('esperando você'), late: true, onClick: open });
      else if (st.status === 'running') rtRows.push({ key: `rr${r.id}`, icon, text: tx('{n} rodando', { n: r.name }), sub: tx('faltam {t}', { t: fmtHours(st.end - nowT) }), onClick: open });
      else if (st.status === 'paused') rtRows.push({ key: `rr${r.id}`, icon, text: tx('{n} pausada', { n: r.name }), sub: tx('até {t}', { t: r.end }), late: true, onClick: open });
      else if (st.status === 'ready') rtRows.push({ key: `rr${r.id}`, icon, text: tx('{n} já começou', { n: r.name }), sub: tx('esperando você'), late: true, onClick: open });
      else if (st.status === 'waiting') rtRows.push({ key: `rr${r.id}`, icon, text: r.name, sub: tx('hoje às {t}', { t: r.start }), onClick: open });
      const debt = delayDebt(r.id, rot.log);
      if (r.countDelay !== false && debt.left > 0 && !run.payAt) rtRows.push({ key: `rd${r.id}`, icon, text: tx('{n}: devendo {t}', { n: r.name, t: fmtHours(debt.left * 60000) }), late: true, onClick: open });
    });

  const groups = [];
  if (rtRows.length) groups.push({ key: 'r', title: tx('Rotinas'), rows: rtRows });
  if (missionsLeft > 0) groups.push({ key: 'm', title: tx('Missões'), rows: [{ key: 'm', icon: '📜', text: tx('{n} missão(ões) para concluir', { n: missionsLeft }), onClick: onMissions }] });
  if (tasks.length)
    groups.push({
      key: 't',
      title: tx('Tarefas'),
      rows: tasks.map(({ t, late }) => ({ key: `t${t.id}`, icon: late ? '⏰' : '📋', text: t.title || tx('Tarefa'), sub: late ? tx('atrasada') : tx('hoje'), late, onClick: onTasks }))
    });
  if (events.length)
    groups.push({
      key: 'e',
      title: tx('Agenda de hoje'),
      rows: events.map((e) => ({ key: `e${e.id}`, icon: e.emoji || '🗓️', text: e.title || tx('Evento'), sub: e.time || tx('dia todo'), onClick: openDay }))
    });
  if (habits.length)
    groups.push({
      key: 'h',
      title: tx('Hábitos que faltam'),
      summary: { key: 'h', icon: '📝', text: tx('{n} hábito(s) para hoje', { n: habits.length }), sub: habits.slice(0, 2).map((h) => h.name).join(', '), onClick: toggleHabits },
      rows: habits.map((h) => ({ key: `h${h.id}`, icon: <Emo value={h.emoji} fallback="📝" />, text: h.name, onClick: toggleHabits }))
    });
  if (flashDue > 0) groups.push({ key: 'f', title: tx('Flashcards'), rows: [{ key: 'f', icon: '🎴', text: tx('{n} carta(s) para estudar', { n: flashDue }), onClick: onFlash }] });
  if (espelhoPending) groups.push({ key: 'p', title: tx('Espelho'), rows: [{ key: 'p', icon: '🪞', text: tx('A pergunta do dia está esperando'), onClick: onEspelho }] });
  return groups;
}

function NotifRow({ r, onDone }) {
  return (
    <button
      type="button"
      className={`dp-notif-row ${r.late ? 'is-late' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        sfx.play('tick');
        if (onDone) onDone();
        if (r.onClick) r.onClick();
      }}
    >
      <i aria-hidden="true">{r.icon}</i>
      <span>{r.text}</span>
      {r.sub && <small>{r.sub}</small>}
    </button>
  );
}

function NotificationsWindow({ groups, muted, onClose }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  const total = groups.reduce((n, g) => n + g.rows.length, 0);
  return createPortal(
    <div className="modal-backdrop high-z-backdrop" onClick={onClose}>
      <div className={`modal-window dp-notif-win ${muted ? 'is-muted' : ''}`} role="dialog" aria-label={tx('Notificações')} onClick={(e) => e.stopPropagation()}>
        <header className="dp-notif-win-head">
          <Icon d={muted ? BELL_OFF : BELL} />
          <h3>{tx('Notificações')}</h3>
          <small>{muted ? tx('silenciadas') : tx('{n} para hoje', { n: total })}</small>
          <MuteButton muted={muted} />
          <button type="button" className="dp-notif-close" onClick={onClose} title={tx('Fechar (Esc)')} aria-label={tx('Fechar (Esc)')}>
            ✕
          </button>
        </header>
        <div className="dp-notif-win-body">
          {groups.length ? (
            groups.map((g) => (
              <section key={g.key} className="dp-notif-group">
                <h4>
                  {tx(g.title)} <em>{g.rows.length}</em>
                </h4>
                {g.rows.map((r) => (
                  <NotifRow key={r.key} r={r} onDone={onClose} />
                ))}
              </section>
            ))
          ) : (
            <p className="dp-empty">{tx('Tudo em dia por hoje! 🎉')}</p>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

export function NotificationsMini(props) {
  const groups = useNotifGroups(props);
  const muted = useMuted();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  // prévia: um resumo (até 3 tarefas e 3 eventos; os hábitos numa linha só)
  const rows = [];
  groups.forEach((g) => {
    if (g.summary) rows.push(g.summary);
    else if (g.key === 't' || g.key === 'e') {
      rows.push(...g.rows.slice(0, 3));
      if (g.rows.length > 3) rows.push({ key: `${g.key}more`, icon: g.rows[0].icon, text: tx('+{n} mais', { n: g.rows.length - 3 }), onClick: g.rows[0].onClick });
    } else rows.push(...g.rows);
  });
  return (
    <>
      <section
        className={`dp-card dp-notif ${muted ? 'is-muted' : ''}`}
        aria-label={tx('Notificações')}
        role="button"
        tabIndex={0}
        title={tx('Abrir as notificações')}
        onClick={() => {
          sfx.play('tick');
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
          e.preventDefault();
          setOpen(true);
        }}
      >
        <span className="dp-head">
          <Icon d={muted ? BELL_OFF : BELL} />
          <b>{tx('Notificações')}</b>
          {!muted && rows.length > 0 && <em className="dp-notif-count">{rows.length}</em>}
          <small>{muted ? tx('silenciadas') : tx('hoje')}</small>
          <MuteButton muted={muted} />
        </span>
        {muted ? (
          <span className="dp-notif-silenced">{tx('Silenciado')}</span>
        ) : rows.length ? (
          <>
            {/* até 5 à vista; o resto rola com a rodinha (sem barra) */}
            <span className={`dp-notif-list ${rows.length > 5 ? 'is-scroll' : ''}`} onWheel={(e) => rows.length > 5 && e.stopPropagation()}>
              {rows.map((r) => (
                <NotifRow key={r.key} r={r} />
              ))}
            </span>
            {rows.length > 5 && <span className="dp-notif-more">{tx('+{n} notificações', { n: rows.length - 5 })}</span>}
          </>
        ) : (
          <span className="dp-empty">{tx('Tudo em dia por hoje! 🎉')}</span>
        )}
      </section>
      {open && <NotificationsWindow groups={groups} muted={muted} onClose={close} />}
    </>
  );
}
