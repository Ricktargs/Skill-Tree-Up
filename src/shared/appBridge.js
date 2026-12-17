// =========================================================
// PONTE DO APP → janelas soltas (Organizador)
// O App publica aqui o que muda pouco (missões do dia, listas de
// tarefas, habilidades). As ações (marcar tarefa, dar XP, Pomodoro…)
// ficam em `actions`, que o App atualiza a cada render sem avisar
// ninguém (assim o Organizador não redesenha a cada segundo).
// =========================================================
import { useSyncExternalStore } from 'react';

let data = { missions: [], taskLists: [], skills: [], decks: [] };
export const bridgeActions = {};
const listeners = new Set();

export const publishAppData = (next) => {
  data = { ...data, ...next };
  listeners.forEach((l) => l());
};
export const setBridgeActions = (obj) => Object.assign(bridgeActions, obj);
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useAppData = () => useSyncExternalStore(subscribe, () => data);
export const getAppData = () => data;
