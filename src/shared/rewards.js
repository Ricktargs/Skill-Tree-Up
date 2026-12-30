// =========================================================
// RECOMPENSAS DA ROTINA → 🎟️ TICKETS
// Ser produtivo dá 🎟️ tickets (o Seu Bartolomeu, no Santuário, troca por moedas).
//   Pomodoro concluído ... 1 🎟️ a cada 5 min de foco (até 12)
//   Tarefa concluída ..... 2 🎟️
//   Lista inteira ........ 5 🎟️
//   Nível de habilidade .. 3 🎟️ (uma vez por nível)
//   Flashcards ........... 2 🎟️
// (A ⚡ energia dos jogos saiu do projeto.)
// Tudo fica guardado junto do Santuário (entra no backup).
// =========================================================
import { loadGarden, saveGarden } from '../modes/arvore/lib/garden.js';
import { tx } from '../i18n/index.jsx';
import { logActivity } from './activity.js';

const changed = () => window.dispatchEvent(new Event('orbe-garden-changed'));

/** Dá tickets, com um aviso pequeno na tela. `key` = só uma vez. */
export function reward({ tickets = 0, reason = '', key = null }) {
  if (!(tickets > 0)) return false;
  let g = loadGarden();
  if (key) {
    const done = g.rewarded || {};
    if (done[key]) return false;
    // guarda só as últimas 400 chaves
    const keys = Object.keys(done);
    const next = {};
    keys.slice(-399).forEach((k) => (next[k] = 1));
    next[key] = 1;
    g = { ...g, rewarded: next };
  }
  g = {
    ...g,
    tickets: Math.max(0, (g.tickets || 0) + Math.floor(tickets))
  };
  saveGarden(g);
  changed();
  toast(`🎟️ +${tickets}`, reason);
  return true;
}

export const rewardPomodoro = (focusSeconds, name) => {
  // pausas não contam; menos de 5 min também não
  if (/pausa|descanso|break|intervalo/i.test(String(name || ''))) return;
  const min = Math.floor((focusSeconds || 0) / 60);
  if (min < 5) return;
  logActivity({ focus: min, pomos: 1 });
  reward({ tickets: Math.min(12, Math.floor(min / 5)), reason: tx('Pomodoro de {v1} min', { v1: min }) });
};
export const rewardTask = (title) => reward({ tickets: 2, reason: tx('Tarefa: {v1}', { v1: title || tx('concluída') }) });
export const rewardList = (title) => logActivity({ lists: 1 }) || reward({ tickets: 5, reason: tx('Lista completa: {v1}', { v1: title || '' }) });
export const rewardLevel = (skillId, moduleId, level, title) =>
  reward({ tickets: 3, reason: tx('{v1} · nível {v2}', { v1: title || tx('Habilidade'), v2: level }), key: `lvl:${skillId}:${moduleId || 'default'}:${level}` });
export const rewardFlashcards = (deck) => reward({ tickets: 2, reason: tx('Flashcards: {v1}', { v1: deck || '' }) });

/* ---------- aviso pequeno no canto (some sozinho) ---------- */
let box = null;
function toast(main, reason) {
  if (typeof document === 'undefined' || !main) return;
  if (!box) {
    box = document.createElement('div');
    box.className = 'orbe-reward-box';
    document.body.appendChild(box);
  }
  const el = document.createElement('div');
  el.className = 'orbe-reward';
  const b = document.createElement('b');
  b.textContent = main;
  const s = document.createElement('small');
  s.textContent = reason ? tx('{v1} · troque com o Seu Bartolomeu', { v1: reason }) : tx('troque com o Seu Bartolomeu');
  el.append(b, s);
  box.appendChild(el);
  setTimeout(() => el.classList.add('out'), 3200);
  setTimeout(() => el.remove(), 3700);
}
