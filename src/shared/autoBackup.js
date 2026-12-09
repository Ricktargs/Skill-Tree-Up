// =========================================================
// BACKUP AUTOMÁTICO + LEMBRETE
// - Uma vez por dia (e a cada 6 h com o programa aberto), guarda sozinho
//   uma cópia completa (o mesmo .zip do "Fazer backup"):
//     · no próprio aparelho (IndexedDB "orbe-autobackup", as 3 mais novas);
//     · no app de PC, também como arquivo em Documentos/ORBE-G/Backups
//       automáticos (as 10 mais novas) — sobrevive até a desinstalar o app.
// - Lembra de fazer um backup em arquivo (Drive, pen drive…) quando passa
//   de 7 dias sem fazer.
// =========================================================
// o .zip só carrega na hora da cópia (não pesa na abertura do programa)
const buildBackupZip = async (...a) => (await import('./backupFile.js')).buildBackupZip(...a);

const DB = 'orbe-autobackup';
const STORE = 'snaps';
const KEEP = 3;
const AT_KEY = 'orbe-autobackup-at';
const DONE_KEY = 'orbe-last-backup-at';
const SNOOZE_KEY = 'orbe-backup-remind-snooze';
const EVERY = 20 * 60 * 60 * 1000; // no máximo uma cópia a cada ~20 h

const open = () =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
const tx = async (mode, fn) => {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => {
      db.close();
      resolve(out && 'result' in out ? out.result : out);
    };
    t.onerror = () => {
      db.close();
      reject(t.error);
    };
  });
};

const num = (k) => Number(localStorage.getItem(k)) || 0;

/** Faz a cópia automática (se já passou o tempo, ou se `force`). */
export async function autoSnapshot({ force = false, appVersion = '' } = {}) {
  if (typeof indexedDB === 'undefined') return null;
  if (!force && Date.now() - num(AT_KEY) < EVERY) return null;
  const desktop = typeof window !== 'undefined' && window.orbeDesktop && window.orbeDesktop.autoBackup;
  const { blob } = await buildBackupZip({ appVersion, platform: desktop ? 'desktop-auto' : 'auto' });
  const key = new Date().toISOString();
  await tx('readwrite', (st) => st.put(blob, key));
  // tira as mais velhas
  const keys = await tx('readonly', (st) => st.getAllKeys());
  const old = [...keys].sort().reverse().slice(KEEP);
  if (old.length) await tx('readwrite', (st) => old.forEach((k) => st.delete(k)));
  localStorage.setItem(AT_KEY, String(Date.now()));
  // app de PC: também um arquivo de verdade em Documentos
  if (desktop) {
    try {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      await desktop.save(`ORBE-G-auto-${key.slice(0, 16).replace(/[:T]/g, '-')}.zip`, bytes);
    } catch {
      /* sem pasta: a cópia do aparelho continua valendo */
    }
  }
  return { key, size: blob.size };
}

/** Cópias automáticas guardadas no aparelho (mais nova primeiro). */
export async function listSnapshots() {
  if (typeof indexedDB === 'undefined') return [];
  try {
    const keys = await tx('readonly', (st) => st.getAllKeys());
    const list = [];
    for (const k of [...keys].sort().reverse()) {
      const b = await tx('readonly', (st) => st.get(k));
      list.push({ key: k, date: new Date(k), size: b ? b.size : 0 });
    }
    return list;
  } catch {
    return [];
  }
}
export async function readSnapshot(key) {
  const b = await tx('readonly', (st) => st.get(key));
  return b ? new Uint8Array(await b.arrayBuffer()) : null;
}
export const openDesktopFolder = () => window.orbeDesktop && window.orbeDesktop.autoBackup && window.orbeDesktop.autoBackup.openFolder();
export const hasDesktopFolder = () => Boolean(typeof window !== 'undefined' && window.orbeDesktop && window.orbeDesktop.autoBackup);

/* ---------- lembrete de backup em arquivo ---------- */
export const markBackupDone = () => localStorage.setItem(DONE_KEY, String(Date.now()));
export const lastBackupAt = () => num(DONE_KEY);
export const lastAutoAt = () => num(AT_KEY);
export const daysSince = (t) => (t ? Math.floor((Date.now() - t) / 86400000) : null);
/** Precisa lembrar? (mais de 7 dias sem backup em arquivo e sem adiar) */
export function needsReminder() {
  if (Date.now() < num(SNOOZE_KEY)) return false;
  const last = lastBackupAt();
  if (!last) {
    // primeira vez: só depois de uns dias usando (para não assustar logo de cara)
    const first = num('orbe-first-seen-at') || (localStorage.setItem('orbe-first-seen-at', String(Date.now())), Date.now());
    return Date.now() - first > 3 * 86400000;
  }
  return Date.now() - last > 7 * 86400000;
}
export const snoozeReminder = (days = 3) => localStorage.setItem(SNOOZE_KEY, String(Date.now() + days * 86400000));

/** Liga a cópia automática (30 s depois de abrir e a cada 6 h). */
let installed = false;
export function installAutoBackup(appVersion) {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  const run = () => autoSnapshot({ appVersion }).catch(() => {});
  setTimeout(run, 30000);
  setInterval(run, 6 * 60 * 60 * 1000);
}
