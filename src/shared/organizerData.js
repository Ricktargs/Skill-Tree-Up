// =========================================================
// DADOS DO ORGANIZADOR, COMPARTILHADOS
// O Organizador (O) e a janela de Missões (aba 📝 Hábitos) leem e
// gravam a MESMA cópia: marcar um hábito num lugar aparece no outro na
// hora, sem um sobrescrever o outro.
// Fica salvo em orbe-organizador-v1__<perfil> (vai nos backups).
// Se alguém gravar direto no localStorage (backup, desfazer), a próxima
// leitura percebe e recarrega.
// =========================================================
import { useEffect, useSyncExternalStore } from 'react';

export const OG_KEY = 'orbe-organizador-v1';
const keyOf = (pid) => `${OG_KEY}__${pid || 'profile_default'}`;
const cache = new Map(); // pid -> { str, val }
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export function getOrganizerRaw(pid) {
  let str = null;
  try {
    str = localStorage.getItem(keyOf(pid));
  } catch {
    /* sem acesso */
  }
  const hit = cache.get(pid);
  if (hit && hit.str === str) return hit.val;
  let val = null;
  try {
    val = str ? JSON.parse(str) : null;
  } catch {
    val = null;
  }
  cache.set(pid, { str, val });
  return val;
}

export function setOrganizerRaw(pid, fn) {
  const cur = getOrganizerRaw(pid);
  const next = typeof fn === 'function' ? fn(cur) : fn;
  if (next === cur) return;
  let str = null;
  try {
    str = JSON.stringify(next);
    localStorage.setItem(keyOf(pid), str);
  } catch {
    /* sem espaço: fica só na memória */
  }
  cache.set(pid, { str, val: next });
  emit();
}

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useOrganizerRaw = (pid) => useSyncExternalStore(subscribe, () => getOrganizerRaw(pid));

/** Avisa quem está usando quando o desfazer global ou outra aba muda os dados */
export function useOrganizerExternalSync(pid) {
  useEffect(() => {
    const onRestore = (e) => {
      const keys = (e.detail && e.detail.keys) || [];
      if (keys.includes(keyOf(pid))) emit();
    };
    const onStorage = (e) => e.key === keyOf(pid) && emit();
    // 🪟 outra janela do programa (Organizador solto no desktop) mudou os dados
    const onRemote = (e) => e.detail && e.detail.key === keyOf(pid) && emit();
    window.addEventListener('rpg-undo-restore', onRestore);
    window.addEventListener('storage', onStorage);
    window.addEventListener('orbe-remote-change', onRemote);
    return () => {
      window.removeEventListener('rpg-undo-restore', onRestore);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('orbe-remote-change', onRemote);
    };
  }, [pid]);
}
