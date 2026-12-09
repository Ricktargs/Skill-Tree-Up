// =========================================================
// 🛡️ VIGIA DO ESPAÇO (localStorage)
// O navegador guarda no máximo ~5 milhões de letras por site. Quase todo
// salvamento do programa ignora erro em silêncio — então, se o espaço
// acabasse, as mudanças deixariam de ser salvas sem ninguém saber.
// Aqui: toda gravação que falhar por falta de espaço vira um aviso, e de
// tempos em tempos confere se o espaço está quase no fim (85%).
// O aviso é o evento 'orbe-storage-warning' { kind: 'full' | 'almost', pct }.
// =========================================================
import { rawGetItem } from './imageStore.js';

export const LS_LIMIT = 5 * 1024 * 1024; // letras (o que o Chrome/Edge/Android aceitam por site)
const ALMOST = 0.85;

export const isQuotaError = (e) =>
  Boolean(e) && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014 || /quota/i.test(String(e.message || '')));

/** Quantas letras o localStorage está usando agora (chave + valor, como o navegador conta). */
export function localStorageChars() {
  let n = 0;
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k === null) continue;
      const v = rawGetItem(k);
      n += k.length + (v ? v.length : 0);
    }
  } catch {
    /* sem acesso */
  }
  return n;
}
export const storageUsage = () => {
  const used = localStorageChars();
  return { used, limit: LS_LIMIT, pct: Math.min(100, Math.round((used / LS_LIMIT) * 100)) };
};

let lastWarn = 0;
const warn = (kind, pct) => {
  // no máximo um aviso a cada 10 minutos
  if (Date.now() - lastWarn < 10 * 60000) return;
  lastWarn = Date.now();
  try {
    window.dispatchEvent(new CustomEvent('orbe-storage-warning', { detail: { kind, pct } }));
  } catch {
    /* sem janela */
  }
};

export function checkStorageUsage() {
  const u = storageUsage();
  // com a guarda nova (IndexedDB) não existe mais o limite de ~5 MB
  if (u.used >= LS_LIMIT * ALMOST && !(typeof window !== 'undefined' && window.__orbeLsdb)) warn('almost', u.pct);
  return u;
}

let installed = false;
export function installStorageGuard() {
  if (installed || typeof window === 'undefined' || !window.localStorage) return;
  installed = true;
  const proto = Object.getPrototypeOf(window.localStorage);
  const set = proto.setItem;
  proto.setItem = function setItem(key, value) {
    try {
      return set.call(this, key, value);
    } catch (e) {
      if (this === window.localStorage && isQuotaError(e)) warn('full', 100);
      throw e; // quem gravou continua sabendo que falhou
    }
  };
  setTimeout(checkStorageUsage, 20000);
  setInterval(checkStorageUsage, 10 * 60000);
}
