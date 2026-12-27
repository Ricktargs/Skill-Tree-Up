// =========================================================
// ⏱️ ITENS DAS ROTINAS
// O que cada item ligado mostra, se já foi feito hoje e como abre.
// =========================================================
import { readProfileValue } from '../atualizacao2_0/ProfileStorage.js';
import { isTaskDone } from '../atualizacao2_0/TaskUpdate.js';
import { getOrganizerRaw } from '../shared/organizerData.js';
import { normalize, todayKey } from '../modes/organizador/store.js';
import { habitDone } from '../modes/organizador/habits.js';
import { peekNeuronios, plainText } from '../modes/neuronios/store.js';
import { setOrganizadorOpen } from '../shared/organizadorPanel.js';
import { raiseWindow } from '../shared/windowManager.js';

// a janela aberta pelo item vem para a frente da janela das Rotinas (que continua aberta)
const raiseSoon = (sel) => [60, 350, 900].forEach((ms) => setTimeout(() => raiseWindow(sel), ms));
import { openNoteInPanel } from '../shared/notesPanel.js';
import { setKanbanOpen } from '../shared/kanbanPanel.js';
import { ITEM_TYPES } from './rotinasStore.js';
import { bridgeActions, getAppData } from '../shared/appBridge.js';
import { missionKey } from '../modes/organizador/habits.js';
import { tx } from '../i18n/index.jsx';

/** Tudo o que dá para ligar numa rotina (lido na hora, sem hook) */
export function readSources(pid) {
  const og = normalize(getOrganizerRaw(pid));
  const lists = readProfileValue('task_update_lists_v1', pid, []);
  const flash = readProfileValue('rpg_flashcards_v1', pid, { decks: [] });
  const nr = peekNeuronios() || {};
  return {
    habits: (og.habits || []).filter((h) => !h.parentId),
    lists: Array.isArray(lists) ? lists : [],
    decks: (flash && Array.isArray(flash.decks) ? flash.decks : []).filter((d) => d && d.id),
    notes: (nr.notes || []).filter((n) => n && n.id && !n.hidden && !n.lock && !n.pageOf),
    boards: (nr.boards || []).filter((b) => b && b.id && !b.lock && !b.hidden),
    missions: (getAppData().missions || []).filter(Boolean),
    skills: (getAppData().skills || []).filter((x) => x && x.id)
  };
}

const findTask = (lists, id) => {
  for (const l of lists) {
    const t = (l.tasks || []).find((x) => x.id === id);
    if (t) return { t, l };
  }
  return null;
};

/**
 * { icon, label, sub, done } — done: true/false quando o programa sabe dizer
 * (hábito, tarefa, lista), null quando só você sabe (o Chefe pergunta).
 */
/**
 * As ligações da atividade: a principal (o tipo dela) + as extras (item.links).
 * Cada uma: { id, type, ref, primary? }
 */
export const itemLinks = (item) => [
  ...(item.type && item.type !== 'activity' ? [{ id: '__main', type: item.type, ref: item.ref, primary: true }] : []),
  ...(Array.isArray(item.links) ? item.links.filter((l) => l && l.type) : [])
];

/** com o nome e o ícone escolhidos na rotina (a ligação em si não muda) */
export function itemInfo(item, src, day = todayKey()) {
  const base = baseInfo(item, src, day);
  const out = { ...base, linkLabel: base.label };
  if (item.name && String(item.name).trim()) out.label = String(item.name).trim();
  if (item.emoji) out.icon = item.emoji;
  // ligações extras: feito quando alguma delas está feita (hábito, tarefa…)
  if (out.done !== true && Array.isArray(item.links) && item.links.some((l) => baseInfo(l, src, day).done === true)) out.done = true;
  return out;
}

function baseInfo(item, src, today) {
  const type = ITEM_TYPES[item.type] || ITEM_TYPES.activity;
  const base = { icon: type.icon, label: item.label || tx(type.name), sub: type.name, done: null, missing: false };
  switch (item.type) {
    case 'habit': {
      const h = src.habits.find((x) => x.id === item.ref);
      if (!h) return { ...base, missing: true, sub: tx('hábito apagado') };
      return { ...base, icon: h.emoji || type.icon, label: h.name, done: habitDone(h, today) };
    }
    case 'list': {
      const l = src.lists.find((x) => x.id === item.ref);
      if (!l) return { ...base, missing: true, sub: tx('lista apagada') };
      const tasks = l.tasks || [];
      const done = tasks.filter((t) => isTaskDone(t, today)).length;
      return { ...base, icon: l.emoji || type.icon, label: l.title || tx('Lista'), sub: tx('{done}/{length} concluídas', { done, length: tasks.length }), done: tasks.length > 0 && done === tasks.length };
    }
    case 'task': {
      const f = findTask(src.lists, item.ref);
      if (!f) return { ...base, missing: true, sub: tx('tarefa apagada') };
      return { ...base, label: f.t.title || tx('Tarefa'), sub: f.l.title || tx('Tarefa'), done: isTaskDone(f.t, today) };
    }
    case 'deck': {
      const d = src.decks.find((x) => x.id === item.ref);
      if (!d) return { ...base, missing: true, sub: tx('deck apagado') };
      return { ...base, icon: d.emoji || type.icon, label: d.name || tx('Deck') };
    }
    case 'note': {
      const n = src.notes.find((x) => x.id === item.ref);
      if (!n) return { ...base, missing: true, sub: tx('nota apagada ou trancada') };
      return { ...base, label: n.title || plainText(n.content || '').slice(0, 40) || tx('Nota') };
    }
    case 'board': {
      const b = src.boards.find((x) => x.id === item.ref);
      if (!b) return { ...base, missing: true, sub: tx('quadro apagado ou trancado') };
      return { ...base, label: b.title || b.name || tx('Quadro') };
    }
    case 'pomodoro':
      return { ...base, label: item.label || tx('Pomodoro'), sub: tx('foco com o timer') };
    case 'missions': {
      const ms = src.missions;
      const done = ms.filter((m) => m.completed).length;
      return { ...base, label: tx('Missões do dia'), sub: ms.length ? tx('{done}/{length} concluídas', { done, length: ms.length }) : tx('sem missões hoje'), done: ms.length > 0 && done === ms.length };
    }
    case 'skill': {
      const sk = (src.skills || []).find((x) => x.id === item.ref);
      if (!sk) return { ...base, label: item.label || tx('Habilidade'), sub: tx('habilidade apagada'), missing: !item.label };
      return { ...base, label: sk.title || item.label, sub: sk.category ? tx('Habilidade · {category}', { category: sk.category }) : tx('Habilidade') };
    }
    case 'mission': {
      // missão do dia: pela habilidade + texto (as missões mudam todo dia)
      const m = src.missions.find((x) => missionKey(x) === item.ref);
      if (!m) return { ...base, label: item.label || tx('Missão'), sub: tx('não está nas missões de hoje') };
      return { ...base, label: m.title || m.text || item.label, sub: m.skillName || tx('Missão'), done: Boolean(m.completed) };
    }
    default:
      return { ...base, sub: item.time ? tx('às {time}', { time: item.time }) : tx('atividade') };
  }
}

/** Abre o lugar certo do item */
export function openItem(item) {
  switch (item.type) {
    case 'habit':
      // só abre (o atalho H fecha se já estiver aberto)
      try {
        localStorage.setItem('og-tab', 'routine');
      } catch {
        /* sem armazenamento */
      }
      window.dispatchEvent(new CustomEvent('og-set-tab', { detail: { tab: 'routine' } }));
      setOrganizadorOpen(true);
      raiseSoon('.og-root');
      return true;
    case 'list':
      window.dispatchEvent(new CustomEvent('orbe-open-tasks', { detail: { listId: item.ref } }));
      return true;
    case 'task': {
      window.dispatchEvent(new CustomEvent('orbe-open-tasks', { detail: { taskId: item.ref } }));
      return true;
    }
    case 'deck':
      window.dispatchEvent(new CustomEvent('orbe-open-flash', { detail: { deckId: item.ref } }));
      return true;
    case 'note':
      openNoteInPanel(item.ref);
      raiseSoon('.np-panel');
      return true;
    case 'board':
      setKanbanOpen(true);
      raiseSoon('.kb-root');
      setTimeout(() => {
        const el = document.querySelector(`.kb-board[data-board-id="${item.ref}"]`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 450);
      return true;
    case 'pomodoro':
      // só abre (o atalho P fecha se já estiver aberto)
      window.dispatchEvent(new CustomEvent('orbe-show-pomodoro', { detail: { tab: 'rotina' } }));
      return true;
    case 'skill':
      window.dispatchEvent(new CustomEvent('orbe-open-skill', { detail: { id: item.ref } }));
      return true;
    case 'missions':
    case 'mission':
      if (bridgeActions.openMissions) bridgeActions.openMissions();
      return true;
    default:
      return false;
  }
}

/** Opções do seletor "＋ Ligar" para um tipo */
export function optionsFor(type, src) {
  switch (type) {
    case 'habit':
      return src.habits.map((h) => ({ ref: h.id, icon: h.emoji || null, label: h.name }));
    case 'list':
      return src.lists.map((l) => ({ ref: l.id, icon: l.emoji || null, label: l.title || tx('Lista'), sub: tx('{length} tarefa(s)', { length: (l.tasks || []).length }) }));
    case 'task':
      return src.lists.flatMap((l) =>
        (l.tasks || []).filter((t) => !t.completed || t.isRecurring).map((t) => ({ ref: t.id, icon: null, label: t.title || tx('Tarefa'), sub: l.title || '' }))
      );
    case 'deck':
      return src.decks.map((d) => ({ ref: d.id, icon: d.emoji || null, label: d.name || tx('Deck') }));
    case 'note':
      return src.notes
        .slice()
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
        .map((n) => ({ ref: n.id, icon: null, label: n.title || plainText(n.content || '').slice(0, 40) || tx('Nota') }));
    case 'board':
      return src.boards.map((b) => ({ ref: b.id, icon: null, label: b.title || b.name || tx('Quadro') }));
    case 'skill':
      return (src.skills || []).map((sk) => ({ ref: sk.id, icon: null, label: sk.title || tx('Habilidade'), sub: sk.category || '' }));
    case 'mission':
      return [
        { ref: '__all__', icon: null, label: tx('Missões do dia (todas)'), sub: tx('{length} hoje', { length: src.missions.length }), asType: 'missions' },
        ...src.missions.map((m) => ({ ref: missionKey(m), icon: null, label: m.title || m.text || tx('Missão'), sub: m.skillName || '' }))
      ];
    default:
      return [];
  }
}
