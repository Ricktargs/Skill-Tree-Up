// =========================================================
// RECOMPENSAS DA ROTINA → JOGO
// Ser produtivo dá 🎟️ tickets (o Alberto troca por moedas) e ⚡ energia
// (cada partida do Videogame gasta 1). Todo dia começa com 3 ⚡ de graça.
//   Pomodoro concluído ... 1 🎟️ a cada 5 min de foco (até 12) + 2 ⚡
//   Tarefa concluída ..... 2 🎟️ + 1 ⚡
//   Lista inteira ........ 5 🎟️ + 1 ⚡
//   Nível de habilidade .. 3 🎟️ + 1 ⚡ (uma vez por nível)
//   Flashcards ........... 2 🎟️ + 1 ⚡
// Tudo fica guardado junto do Santuário (entra no backup).
// =========================================================
import { useEffect, useState } from 'react';
import { loadGarden, saveGarden } from '../modes/arvore/lib/garden.js';
import { logActivity } from './activity.js';
import { gameNow } from './gameDay.js';

export const ENERGY_MAX = 20;
export const ENERGY_DAILY = 3;
const today = () => {
  const d = gameNow(); // vira às 04:00
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

// energia de hoje (todo dia volta a ter pelo menos 3)
const withDaily = (g) => {
  const day = today();
  if (g.energyDay === day) return g;
  return { ...g, energy: Math.max(Number(g.energy) || 0, ENERGY_DAILY), energyDay: day };
};

export function readEnergy() {
  return withDaily(loadGarden()).energy;
}

const changed = () => window.dispatchEvent(new Event('orbe-garden-changed'));

/** ⚡ de agora, atualizando sozinho. */
export function useEnergy() {
  const [n, setN] = useState(() => readEnergy());
  useEffect(() => {
    const on = () => setN(readEnergy());
    window.addEventListener('orbe-garden-changed', on);
    const t = setInterval(on, 60000); // virou o dia: volta a ter 3
    return () => {
      window.removeEventListener('orbe-garden-changed', on);
      clearInterval(t);
    };
  }, []);
  return n;
}

/** Gasta 1 ⚡ para jogar. Devolve false se não tiver energia. */
export function spendEnergy(n = 1) {
  const g = withDaily(loadGarden());
  if ((g.energy || 0) < n) {
    if (g !== loadGarden()) saveGarden(g);
    return false;
  }
  saveGarden({ ...g, energy: g.energy - n });
  changed();
  logActivity({ games: 1 });
  return true;
}

/** ⚡ Enche a energia (comprado com diamante). */
export function refillEnergy() {
  const g = withDaily(loadGarden());
  saveGarden({ ...g, energy: ENERGY_MAX });
  changed();
  toast(`⚡ ${ENERGY_MAX} / ${ENERGY_MAX}`, 'Energia cheia');
}

/** Dá tickets e energia, com um aviso pequeno na tela. `key` = só uma vez. */
export function reward({ tickets = 0, energy = 0, reason = '', key = null }) {
  let g = withDaily(loadGarden());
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
    tickets: Math.max(0, (g.tickets || 0) + Math.floor(tickets)),
    energy: Math.min(ENERGY_MAX, (g.energy || 0) + Math.floor(energy))
  };
  saveGarden(g);
  changed();
  toast(`${tickets ? `🎟️ +${tickets}` : ''}${tickets && energy ? '  ' : ''}${energy ? `⚡ +${energy}` : ''}`, reason);
  return true;
}

export const rewardPomodoro = (focusSeconds, name) => {
  // pausas não contam; menos de 5 min também não
  if (/pausa|descanso|break|intervalo/i.test(String(name || ''))) return;
  const min = Math.floor((focusSeconds || 0) / 60);
  if (min < 5) return;
  logActivity({ focus: min, pomos: 1 });
  reward({ tickets: Math.min(12, Math.floor(min / 5)), energy: 2, reason: `Pomodoro de ${min} min` });
};
export const rewardTask = (title) => reward({ tickets: 2, energy: 1, reason: `Tarefa: ${title || 'concluída'}` });
export const rewardList = (title) => logActivity({ lists: 1 }) || reward({ tickets: 5, energy: 1, reason: `Lista completa: ${title || ''}` });
export const rewardLevel = (skillId, moduleId, level, title) =>
  reward({ tickets: 3, energy: 1, reason: `${title || 'Habilidade'} · nível ${level}`, key: `lvl:${skillId}:${moduleId || 'default'}:${level}` });
export const rewardFlashcards = (deck) => reward({ tickets: 2, energy: 1, reason: `Flashcards: ${deck || ''}` });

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
  s.textContent = reason ? `${reason} · use no 🎮 Videogame` : 'use no 🎮 Videogame';
  el.append(b, s);
  box.appendChild(el);
  setTimeout(() => el.classList.add('out'), 3200);
  setTimeout(() => el.remove(), 3700);
}
