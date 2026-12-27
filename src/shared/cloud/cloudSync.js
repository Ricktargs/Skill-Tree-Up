// =========================================================
// ☁️ SINCRONIZAÇÃO COM O GOOGLE DRIVE (grátis, no Drive do próprio usuário)
//
// Tudo o que o programa guarda vira "pedacinhos" (unidades):
//   ls:<chave>            um texto inteiro do localStorage
//   lo:<chave> + lf:<chave>␁<campo>   chaves que são objetos JSON viram um
//                         pedacinho por campo (ex.: no Organizador, mexer na
//                         loja no PC e nas tarefas no celular não briga)
//   mb:<id>               arquivo dos flashcards (foto/áudio, IndexedDB)
//   ix:<banco>␁<gaveta>␁<chave>   registros da Árvore (IndexedDB)
// Cada pedacinho tem um "carimbo" (hash) e a hora em que mudou.
//
// Na nuvem (pasta escondida do app):
//   orbe-state.json.gz    todos os pedacinhos (texto comprimido, pequeno)
//   img-<id> · blob-<id>  fotos e áudios, cada um enviado UMA vez só
//   orbe-snap-AAAA-MM-DD.json.gz   cópia do dia (as 14 mais novas)
//
// Sincronizar = comparar aparelho × nuvem × última sincronização:
//   só mudou aqui → envia · só mudou lá → traz · mudou nos dois → o mais novo vence.
// Com o programa aberto, o que chega de outro aparelho fica esperando um
// "Atualizar" (gravar por baixo do programa aberto poderia desfazer coisas);
// ao abrir o programa, chega sozinho.
// =========================================================
import { getImageById, imageIdsIn, putImagesById, rawGetItem, rawSetItem, flushImageStore } from '../imageStore.js';
import { cloudAccount, cloudHasFreshToken, cloudPlatform, cloudSignIn, cloudSignOut, cloudToken, preloadCloudAuth, setCloudAccount } from './cloudAuth.js';
import { decideBlocks, decideUnit, isCounterField, isFreshDevice, isIdListValue } from './cloudMerge.js';
import { MEDIA_DEL_KEY, RECOVER_KEY } from '../rescue.js';
import { isLogKey } from '../logMerge.js';
import { driveAbout, driveDelete, driveList, driveMeta, driveRead, driveWrite, gunzip, gzip } from './drive.js';
import { tx } from '../../i18n/index.jsx';

const STATE = 'orbe-state.json.gz';
const SNAP = 'orbe-snap-';
const IMG = 'img-';
const BLOB = 'blob-';
const CLOCK = 'orbe-clock';
const META_KEY = 'orbe-sync-meta';
const MTIME_KEY = 'orbe-sync-mtime';
// 💾 restaurou um backup: na próxima sincronização a nuvem fica igual a este
// aparelho (senão a nuvem "mais nova" traria de volta o que o backup desfez)
export const PUSH_DEVICE_KEY = 'orbe-sync-push-device';
const SEP = '\u0001';
const KEEP_SNAPS = 14;
const TOMB_DAYS = 60;
// coisas deste aparelho (não viajam): a própria nuvem, cópias locais, abas abertas…
const LOCAL_ONLY = [/^orbe-sync/, /^orbe-cloud/, /^orbe-autobackup/, /^orbe-last-backup/, /^orbe-backup-remind/, /^orbe-corrompido/, /^orbe-media-trash/, /^og-/, /^rpg_active_profile_id$/, /^orbe-error-log$/];
export const isLocalOnly = (k) => LOCAL_ONLY.some((r) => r.test(k));
// gavetas do IndexedDB que são só deste aparelho: o histórico diário da Árvore
// (uma cópia inteira por dia, ~1 MB cada) — não precisa viajar
const SKIP_STORES = new Set(['revisions']);
const skipId = (id) => id.startsWith('ix:') && SKIP_STORES.has(id.split(SEP)[1]);

// hash curto e rápido (cyrb53)
const hash = (s) => {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i += 1) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(36) + (h1 >>> 0).toString(36) + s.length.toString(36);
};
const readJson = (k, def) => {
  try {
    return JSON.parse(localStorage.getItem(k)) || def;
  } catch {
    return def;
  }
};
const writeMeta = (m) => localStorage.setItem(META_KEY, JSON.stringify(m));
const readMeta = () => readJson(META_KEY, {});

// ---------- estado (para a tela) ----------
let status = { state: 'off', lastSync: readMeta().lastSync || 0, pending: 0, error: '', busy: false };
const listeners = new Set();
export const onCloud = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const cloudStatus = () => status;
const setStatus = (p) => {
  status = { ...status, ...p };
  listeners.forEach((fn) => {
    try {
      fn(status);
    } catch {
      /* ok */
    }
  });
};

// ---------- a hora certa (a do Google) ----------
// O relógio do aparelho pode estar errado; então as horas que vão para a nuvem
// (e decidem quem mudou por último) usam a diferença para o relógio do Google.
let clockOff = 0;
let clockAt = null; // [Date.now(), performance.now()] da última medida
const serverNow = () => Date.now() + clockOff;
const noteClock = (modifiedTime, before, after) => {
  const t = Date.parse(modifiedTime || '');
  if (!Number.isFinite(t)) return;
  const off = Math.round(t - (before + after) / 2);
  clockOff = Math.abs(off) < 5000 ? 0 : off; // poucos segundos é só a demora da internet
};
async function measureClock(token, byName) {
  // mede ao abrir, a cada 6 h e quando alguém acerta o relógio com o programa aberto
  if (clockAt) {
    const dt = Date.now() - clockAt[0];
    if (dt < 6 * 36e5 && Math.abs(dt - (performance.now() - clockAt[1])) < 30000) return;
  }
  const f = byName.get(CLOCK);
  const before = Date.now();
  const mono = performance.now();
  try {
    const w = await driveWrite(token, { id: f && f.id, name: CLOCK, mime: 'text/plain', data: new TextEncoder().encode(String(before)) });
    noteClock(w && w.modifiedTime, before, before + (performance.now() - mono));
    clockAt = [Date.now(), performance.now()];
  } catch {
    /* fica com a última medida */
  }
}

// ---------- quando cada chave mudou (vigia o localStorage) ----------
let mtimes = {};
let suppress = 0;
let mtimeTimer = null;
let pushTimer = null;
let installed = false;
let booting = true;
const touch = (key) => {
  if (suppress || key == null || isLocalOnly(key)) return;
  mtimes[key] = Date.now();
  if (!mtimeTimer)
    mtimeTimer = setTimeout(() => {
      mtimeTimer = null;
      localStorage.setItem(MTIME_KEY, JSON.stringify(mtimes));
    }, 800);
  schedulePush();
};
let firstPending = 0;
export function schedulePush(delay = 4000) {
  if (!cloudAccount() || booting) return;
  const now = Date.now();
  if (!firstPending) firstPending = now;
  // espera você parar de mexer, mas nunca mais de 30 s (algo salvando sem parar não trava o envio)
  const wait = Math.max(0, Math.min(delay, firstPending + 30000 - now));
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    firstPending = 0;
    syncNow().catch(() => {});
  }, wait);
}
export function installCloudSync() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  mtimes = readJson(MTIME_KEY, {});
  const proto = Object.getPrototypeOf(window.localStorage);
  const set = proto.setItem;
  const rem = proto.removeItem;
  const clr = proto.clear;
  proto.setItem = function setItem(k, v) {
    if (this !== window.localStorage) return set.call(this, k, v);
    // só conta como mudança se o texto mudou (telas que regravam o mesmo valor ao abrir não valem)
    const before = rawGetItem(k);
    const r = set.call(this, k, v);
    if (rawGetItem(k) !== before) touch(String(k));
    return r;
  };
  proto.removeItem = function removeItem(k) {
    const r = rem.call(this, k);
    if (this === window.localStorage) touch(String(k));
    return r;
  };
  proto.clear = function clear() {
    if (this === window.localStorage) {
      const now = Date.now();
      for (let i = 0; i < this.length; i += 1) {
        const k = this.key(i);
        if (k != null && !isLocalOnly(k)) mtimes[k] = now;
      }
    }
    return clr.call(this);
  };
  // 🪟 mudança feita numa janela solta (Notas, Kanban…): elas não têm a nuvem, então esta janela anota e envia
  window.addEventListener('orbe-remote-change', (e) => e.detail && touch(e.detail.key));
  if (cloudAccount()) setStatus({ state: 'idle' });
}

// ---------- o que este aparelho tem ----------
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const idbNames = async () => {
  if (typeof indexedDB === 'undefined') return [];
  let names = ['orbe-media'];
  try {
    if (indexedDB.databases) names = (await indexedDB.databases()).map((d) => d.name).filter(Boolean);
  } catch {
    /* ok */
  }
  return names.filter((n) => n === 'orbe-media' || n.startsWith('eu-sou-arvore'));
};
const openDb = (name, create) =>
  new Promise((resolve) => {
    let made = false;
    const req = indexedDB.open(name);
    req.onupgradeneeded = () => {
      made = true;
      if (create) Object.entries(create).forEach(([s, kp]) => req.result.createObjectStore(s, kp ? { keyPath: kp } : undefined));
    };
    req.onsuccess = () => {
      const db = req.result;
      if (made && !create) {
        db.close();
        indexedDB.deleteDatabase(name);
        return resolve(null);
      }
      resolve(db);
    };
    req.onerror = () => resolve(null);
  });
const reqP = (r) => new Promise((res, rej) => ((r.onsuccess = () => res(r.result)), (r.onerror = () => rej(r.error))));

async function collectLocal(base, now) {
  const units = new Map();
  // bancos que não abriram agora: não dá para saber o que tem neles (não é "apagado")
  units.unread = new Set();
  // localStorage
  for (let i = 0; i < localStorage.length; i += 1) {
    const k = localStorage.key(i);
    if (k == null || isLocalOnly(k)) continue;
    const raw = rawGetItem(k);
    if (raw == null) continue;
    const t = mtimes[k] ? Math.min(mtimes[k] + clockOff, now) : 0;
    let obj = null;
    if (raw.length > 1 && raw[0] === '{') {
      try {
        const o = JSON.parse(raw);
        if (isObj(o)) obj = o;
      } catch {
        /* texto */
      }
    }
    if (obj) {
      units.set(`lo:${k}`, { h: 'o', t, v: '' });
      for (const [f, val] of Object.entries(obj)) {
        const s = JSON.stringify(val);
        if (s !== undefined) units.set(`lf:${k}${SEP}${f}`, { h: hash(s), t, v: s });
      }
    } else units.set(`ls:${k}`, { h: hash(raw), t, v: raw });
  }
  // IndexedDB
  units.dbs = await idbNames();
  for (const name of units.dbs) {
    const db = await openDb(name);
    if (!db) {
      units.unread.add(name);
      continue;
    }
    try {
      for (const storeName of [...db.objectStoreNames]) {
        if (name !== 'orbe-media' && SKIP_STORES.has(storeName)) continue;
        const st = db.transaction(storeName, 'readonly').objectStore(storeName);
        const [keys, vals] = await Promise.all([reqP(st.getAllKeys()), reqP(st.getAll())]);
        keys.forEach((key, i) => {
          const val = vals[i];
          if (name === 'orbe-media') {
            if (!(val instanceof Blob) || typeof key !== 'string') return;
            const id = `mb:${key}`;
            const h = `b${val.size}${val.type}`;
            units.set(id, { h, t: base[id] && base[id][0] === h ? base[id][1] : now, v: JSON.stringify({ type: val.type, size: val.size }), blob: val });
            return;
          }
          let s;
          try {
            s = JSON.stringify({ kp: st.keyPath, val });
          } catch {
            return;
          }
          if (!s || s.includes('"__proto__"')) return;
          const id = `ix:${name}${SEP}${storeName}${SEP}${JSON.stringify(key)}`;
          const h = hash(s);
          units.set(id, { h, t: base[id] && base[id][0] === h ? base[id][1] : now, v: s });
        });
      }
    } finally {
      db.close();
    }
  }
  return units;
}

// ---------- fotos e áudios ----------
const dataUrlToBytes = (url) => {
  const m = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(url || '');
  if (!m) return null;
  const bin = m[2] ? atob(m[3]) : decodeURIComponent(m[3]);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return { mime: m[1] || 'application/octet-stream', bytes: out };
};
const bytesToDataUrl = (bytes, mime) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return `data:${mime};base64,${btoa(s)}`;
};
// a foto guarda o tipo no próprio arquivo: 1 byte de tamanho + o tipo + os bytes
const packImg = ({ mime, bytes }) => {
  const m = new TextEncoder().encode(mime);
  const out = new Uint8Array(1 + m.length + bytes.length);
  out[0] = m.length;
  out.set(m, 1);
  out.set(bytes, 1 + m.length);
  return out;
};
const unpackImg = (b) => ({ mime: new TextDecoder().decode(b.subarray(1, 1 + b[0])), bytes: b.subarray(1 + b[0]) });

async function uploadMedia(token, byName, ids, local, remote) {
  for (const id of ids) {
    const R = remote.units[id];
    if (id.startsWith('mb:')) {
      const name = BLOB + id.slice(3);
      // apagado: o arquivo só sai da nuvem na faxina, 15 dias depois (uma cópia diária ainda pode precisar dele)
      if (R && R.d) continue;
      const L = local.get(id);
      if (L && L.blob && !byName.has(name)) byName.set(name, await driveWrite(token, { name, mime: L.blob.type || 'application/octet-stream', data: L.blob }));
      continue;
    }
    if (!R || R.d || !R.v) continue;
    for (const imgId of imageIdsIn(R.v)) {
      const name = IMG + imgId;
      if (byName.has(name)) continue;
      const parsed = dataUrlToBytes(getImageById(imgId));
      if (parsed) byName.set(name, await driveWrite(token, { name, data: packImg(parsed) }));
    }
  }
}

// fotos citadas nos textos daqui que não estão neste aparelho (um download falhou antes): busca de novo
async function fetchImages(token, byName, need) {
  const imgs = {};
  let failed = 0;
  for (const x of need) {
    const f = byName.get(IMG + x);
    if (!f) continue;
    try {
      const { mime, bytes } = unpackImg(await driveRead(token, f.id));
      imgs[x] = bytesToDataUrl(bytes, mime);
    } catch {
      failed += 1; // tenta de novo na próxima sincronização
    }
  }
  putImagesById(imgs);
  await flushImageStore();
  return failed;
}
const missingImages = (local) => {
  const need = new Set();
  local.forEach((u) => imageIdsIn(u.v).forEach((x) => !getImageById(x) && need.add(x)));
  return need;
};

// ---------- gravar no aparelho o que chegou ----------
const keyOf = (id) => (id.startsWith('lf:') ? id.slice(3, id.indexOf(SEP)) : id.slice(3));
/** Devolve os pedacinhos que NÃO deu para gravar (só o que gravou de verdade conta como sincronizado). */
async function applyIncoming(token, byName, remote, incoming, local) {
  const failed = new Set();
  const inc = new Set(incoming);
  const finalOf = (id) => {
    if (inc.has(id)) {
      const R = remote.units[id];
      return R && !R.d ? R : null;
    }
    return local.get(id) || null;
  };
  // 1) fotos que faltam
  const need = new Set();
  incoming.forEach((id) => {
    const R = remote.units[id];
    if (R && !R.d && R.v && (id.startsWith('ls:') || id.startsWith('lf:'))) imageIdsIn(R.v).forEach((x) => !getImageById(x) && need.add(x));
  });
  await fetchImages(token, byName, need);

  // 2) localStorage (chave por chave)
  const keys = new Set(incoming.filter((id) => /^(ls|lo|lf):/.test(id)).map(keyOf));
  if (keys.size) {
    const fieldIds = new Map(); // chave -> ids lf: (daqui e de lá)
    const addF = (id) => {
      if (!id.startsWith('lf:')) return;
      const k = keyOf(id);
      if (!keys.has(k)) return;
      if (!fieldIds.has(k)) fieldIds.set(k, new Set());
      fieldIds.get(k).add(id);
    };
    local.forEach((_, id) => addF(id));
    Object.keys(remote.units).forEach(addF);
    suppress += 1;
    try {
      keys.forEach((k) => {
        const whole = finalOf(`ls:${k}`);
        if (whole) return rawSetItem(k, whole.v);
        if (finalOf(`lo:${k}`)) {
          let obj = {};
          try {
            const cur = JSON.parse(rawGetItem(k));
            if (isObj(cur)) obj = cur;
          } catch {
            /* começa vazio */
          }
          (fieldIds.get(k) || []).forEach((id) => {
            const f = id.slice(id.indexOf(SEP) + 1);
            const u = finalOf(id);
            if (u) obj[f] = JSON.parse(u.v);
            else delete obj[f];
          });
          return rawSetItem(k, JSON.stringify(obj));
        }
        localStorage.removeItem(k);
      });
    } finally {
      suppress -= 1;
    }
  }

  // 3) IndexedDB
  const idb = incoming.filter((id) => id.startsWith('mb:') || id.startsWith('ix:'));
  for (const id of idb) {
    const R = remote.units[id];
    try {
      if (id.startsWith('mb:')) {
        const key = id.slice(3);
        const db = await openDb('orbe-media', { files: null });
        if (!db) throw new Error(tx('banco fechado'));
        let value = null;
        if (R && !R.d) {
          const f = byName.get(BLOB + key);
          if (!f) {
            db.close();
            failed.add(id);
            continue;
          }
          const meta = JSON.parse(R.v || '{}');
          try {
            value = new Blob([await driveRead(token, f.id)], { type: meta.type || '' });
          } catch (e) {
            db.close();
            throw e;
          }
        }
        await txDone(db, 'files', (st) => (value ? st.put(value, key) : st.delete(key)));
      } else {
        const [name, storeName, keyJson] = id.slice(3).split(SEP);
        const data = R && !R.d ? JSON.parse(R.v) : null;
        const db = await openDb(name, { [storeName]: data ? data.kp : 'dateKey' });
        if (!db || !db.objectStoreNames.contains(storeName)) {
          if (db) db.close();
          if (data) failed.add(id);
          continue;
        }
        await txDone(db, storeName, (st) => {
          if (!data) st.delete(JSON.parse(keyJson));
          else if (st.keyPath) st.put(data.val);
          else st.put(data.val, JSON.parse(keyJson));
        });
      }
    } catch (e) {
      failed.add(id);
      console.warn('[nuvem] não gravou', id, e);
    }
  }
  return failed;
}
// grava e só termina bem se o banco confirmou
const txDone = (db, store, fn) =>
  new Promise((res, rej) => {
    const t = db.transaction(store, 'readwrite');
    fn(t.objectStore(store));
    t.oncomplete = () => res();
    t.onerror = t.onabort = () => rej(t.error || new Error(tx('não gravou')));
  }).finally(() => db.close());

// ---------- cópia do dia na nuvem ----------
// antes de uma troca grande (primeira conexão, backup restaurado): guarda como a nuvem estava
async function beforeSnapshot(token, text) {
  const name = `${SNAP}${dayKey()}-antes-${Date.now().toString(36)}.json.gz`;
  await driveWrite(token, { name, mime: 'application/gzip', data: await gzip(text) });
}
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
async function dailySnapshot(token, files, bytes) {
  const name = `${SNAP}${dayKey()}.json.gz`;
  // uma cópia por dia: se a de hoje já existe, não envia de novo (envio fica pela metade)
  if (files.some((f) => f.name === name && Number(f.size) < 5e6)) return;
  const same = files.find((f) => f.name === name);
  await driveWrite(token, { id: same && same.id, name, mime: 'application/gzip', data: bytes });
  const snaps = files.filter((f) => f.name.startsWith(SNAP) && f.name !== name).sort((a, b) => b.name.localeCompare(a.name));
  for (const f of snaps.slice(KEEP_SNAPS - 1)) await driveDelete(token, f.id).catch(() => {});
}
export async function listCloudSnapshots() {
  const token = await cloudToken({ interactive: true });
  if (!token) return [];
  return (await driveList(token))
    .filter((f) => f.name.startsWith(SNAP))
    .map((f) => ({ id: f.id, name: f.name, day: f.name.slice(SNAP.length, SNAP.length + 10), before: f.name.includes('-antes-'), size: Number(f.size) || 0 }))
    .sort((a, b) => b.day.localeCompare(a.day));
}

// ---------- textos da última sincronização (só listas com id) ----------
const BV_DB = 'orbe-sync-base';
const bvOpen = () =>
  new Promise((res) => {
    if (typeof indexedDB === 'undefined') return res(null);
    const r = indexedDB.open(BV_DB, 2);
    r.onupgradeneeded = () => ['v', 'r'].forEach((n) => !r.result.objectStoreNames.contains(n) && r.result.createObjectStore(n));
    r.onsuccess = () => res(r.result);
    r.onerror = () => res(null);
  });
async function loadBaseVals() {
  const db = await bvOpen();
  if (!db) return new Map();
  try {
    const st = db.transaction('v', 'readonly').objectStore('v');
    const [keys, vals] = await Promise.all([reqP(st.getAllKeys()), reqP(st.getAll())]);
    return new Map(keys.map((k, i) => [k, vals[i]]));
  } catch {
    return new Map();
  } finally {
    db.close();
  }
}
async function saveBaseVals(map) {
  const db = await bvOpen();
  if (!db) return;
  await new Promise((res) => {
    const t = db.transaction('v', 'readwrite');
    const st = t.objectStore('v');
    st.clear();
    map.forEach((v, k) => st.put(v, k));
    t.oncomplete = t.onerror = t.onabort = () => res();
  });
  db.close();
}

// cópia local do arquivo da nuvem (não baixa de novo se ninguém mudou nada)
async function remoteCache(op, value) {
  const db = await bvOpen();
  if (!db) return null;
  try {
    if (op === 'get') return (await reqP(db.transaction('r', 'readonly').objectStore('r').get('state'))) || null;
    await new Promise((res) => {
      const t = db.transaction(['r', 'v'], 'readwrite');
      if (op === 'clear') {
        t.objectStore('r').clear();
        t.objectStore('v').clear();
      } else t.objectStore('r').put(value, 'state');
      t.oncomplete = t.onerror = t.onabort = () => res();
    });
    return null;
  } catch {
    return null;
  } finally {
    db.close();
  }
}

// ---------- faxina: fotos/áudios na nuvem que nada mais usa ----------
// Só apaga depois de 15 dias sem uso (as cópias diárias guardam 14 dias e podem precisar delas).
async function cleanOrphans(token, files, remote, meta, now) {
  const imgs = new Set();
  const blobs = new Set();
  Object.entries(remote.units).forEach(([id, u]) => {
    if (u.d) return;
    if (id.startsWith('mb:')) blobs.add(id.slice(3));
    else if (u.v) imageIdsIn(u.v).forEach((x) => imgs.add(x));
  });
  const seen = { ...(meta.orphans || {}) };
  const next = {};
  for (const f of files) {
    const orphan = (f.name.startsWith(IMG) && !imgs.has(f.name.slice(IMG.length))) || (f.name.startsWith(BLOB) && !blobs.has(f.name.slice(BLOB.length)));
    if (!orphan) continue;
    const since = seen[f.name] || now;
    if (now - since > 15 * 864e5) await driveDelete(token, f.id).catch(() => (next[f.name] = since));
    else next[f.name] = since;
  }
  meta.orphans = next;
}

// ---------- sincronizar ----------
const deviceName = () => `${cloudPlatform() === 'desktop' ? 'PC' : cloudPlatform() === 'android' ? 'Celular' : 'Site'}${navigator.userAgent.includes('Android') ? ' (Android)' : navigator.userAgent.includes('iPhone') ? ' (iPhone)' : ''}`;
let running = null;
let applying = false; // gravando agora o que chegou
let again = false;

/**
 * apply: true = grava agora no aparelho o que chegou de outro aparelho;
 *        false = só avisa (fica esperando "Atualizar"); 'boot' = grava se o programa ainda está abrindo.
 * mode:  'merge' (normal) · 'cloud' (este aparelho fica igual à nuvem) · 'device' (a nuvem fica igual a este aparelho)
 */
export function syncNow(opts = {}) {
  if (running) {
    // pedido seu ("Atualizar", "Trazer da nuvem"…): espera a que está rodando e faz a seguir
    if (opts.apply === true || opts.interactive || opts.remoteOverride || (opts.mode && opts.mode !== 'merge')) return running.catch(() => {}).then(() => syncNow(opts));
    again = true;
    return running;
  }
  running = doSync(opts).finally(() => {
    running = null;
    if (again) {
      again = false;
      schedulePush(1500);
    }
  });
  return running;
}

async function doSync({ interactive = false, apply = false, mode = 'merge', remoteOverride = null } = {}) {
  if (!cloudAccount()) return null;
  const pushRestore = !remoteOverride && mode === 'merge' && localStorage.getItem(PUSH_DEVICE_KEY) === '1';
  if (pushRestore) mode = 'device';
  let token;
  try {
    token = await cloudToken({ interactive });
  } catch (e) {
    setStatus({ state: 'error', error: e.message, busy: false });
    throw e;
  }
  if (!token) {
    setStatus({ state: cloudAccount() ? 'needs-click' : 'off', busy: false });
    return null;
  }
  setStatus({ state: 'syncing', busy: true, error: '' });
  try {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const files = await driveList(token);
      const byName = new Map(files.map((f) => [f.name, f]));
      const stFile = byName.get(STATE);
      let remote = { f: 1, units: {} };
      let remoteText = null;
      if (stFile) {
        const cached = await remoteCache('get');
        remoteText = cached && cached.version === String(stFile.version) ? cached.text : await gunzip(await driveRead(token, stFile.id));
        remote = JSON.parse(remoteText);
        if (!cached || cached.version !== String(stFile.version)) await remoteCache('put', { version: String(stFile.version), text: remoteText });
      }
      if (!remote.units) remote.units = {};
      const version = stFile ? stFile.version : null;
      if (remoteOverride) remote.units = remoteOverride;
      // o que não viaja mais (ex.: histórico da Árvore) sai da nuvem
      let cleaned = false;
      Object.keys(remote.units).forEach((id) => {
        if (skipId(id)) {
          delete remote.units[id];
          cleaned = true;
        }
      });
      const meta = readMeta();
      const base = Object.fromEntries(Object.entries(meta.base || {}).filter(([id]) => !skipId(id)));
      await measureClock(token, byName);
      const now = serverNow();
      // nada na nuvem pode ter mudado depois da última gravação dela (aparelho com o relógio adiantado)
      const top = Date.parse((stFile && stFile.modifiedTime) || '') || now;
      Object.values(remote.units).forEach((u) => u.t > top && (u.t = top));
      // primeira vez neste aparelho: vale o que você escolheu, mesmo se a internet caiu no meio
      const first = !remoteOverride && meta.firstMode ? meta.firstMode : null;
      if (first && mode === 'merge') mode = first;
      const local = await collectLocal(base, now);
      const fresh = first === 'merge' ? (isFreshDevice((k) => rawGetItem(k)) ? 'fresh' : 'used') : null;
      // flashcards apagados por você; dados que estragaram aqui (a nuvem devolve)
      const mediaDel = readJson(MEDIA_DEL_KEY, {});
      const recover = new Set(readJson(RECOVER_KEY, []));
      const incoming = [];
      const outgoing = [];
      const newBase = { ...base };
      const ids = new Set([...local.keys(), ...Object.keys(remote.units), ...Object.keys(base)]);
      const baseVals = await loadBaseVals();
      // (decidido aqui, sem nenhuma espera até começar a gravar: ao abrir, se o programa já começou, fica esperando)
      const doApply = apply === true || (apply === 'boot' && booting);
      const blocks = decideBlocks({ ids, local, base, remote: remote.units, now, mode, first });
      ids.forEach((id) => {
        const L = local.get(id);
        const B = base[id];
        const R = remote.units[id];
        const alive = R && !R.d;
        if (!L && id.startsWith('mb:')) {
          if (local.unread.has('orbe-media')) return; // não abriu agora: não mexe
          if (alive && mode === 'merge') {
            // sumiu daqui sem você ter apagado (download que falhou, navegador que limpou): traz de novo
            if (mediaDel[id.slice(3)]) {
              remote.units[id] = { d: 1, t: now };
              outgoing.push(id);
            } else if (byName.has(BLOB + id.slice(3))) incoming.push(id);
            return;
          }
        }
        if (!L && id.startsWith('ix:')) {
          const name = id.slice(3).split(SEP)[0];
          if (local.unread.has(name)) return;
          if (alive && mode === 'merge' && !local.dbs.includes(name)) return incoming.push(id);
        }
        if (recover.has(keyOf(id)) && alive && mode === 'merge' && /^(ls|lo|lf):/.test(id)) return (!L || L.h !== R.h) && incoming.push(id);
        const block = blocks.get(id);
        const take = block ? ((L ? L.h : null) === (alive ? R.h : null) ? 'same' : block) : decideUnit({ L, B, R, mode, now, first: fresh && !/^(ls|lo|lf):orbe-vault/.test(id) ? fresh : fresh && 'fresh', baseVal: baseVals.get(id) ?? null, counter: isCounterField(id), log: isLogKey(id) ? { key: keyOf(id), field: id.startsWith('lf:') ? id.slice(id.indexOf(SEP) + 1) : '' } : null });
        if (take === 'same') {
          if (L) newBase[id] = [L.h, (R && R.t) || L.t || 0];
          else delete newBase[id];
          // a nuvem conhece o arquivo mas ele não está lá: envia de novo
          if (L && L.blob && !byName.has(BLOB + id.slice(3))) outgoing.push(id);
          return;
        }
        if (typeof take === 'object') {
          // lista com id mudada dos dois lados (ex.: habilidades): junta item por item
          if (!doApply) return incoming.push(id); // espera o "Atualizar" (gravar por baixo do programa aberto é arriscado)
          remote.units[id] = { h: hash(take.merged), t: now, v: take.merged };
          incoming.push(id);
          outgoing.push(id);
          return;
        }
        if (take === 'out') {
          remote.units[id] = L ? { h: L.h, t: L.t || now, v: L.v } : { d: 1, t: now };
          outgoing.push(id);
        } else incoming.push(id);
      });
      // lápides velhas saem
      const old = now - TOMB_DAYS * 864e5;
      Object.entries(remote.units).forEach(([id, u]) => u.d && u.t < old && delete remote.units[id]);

      // troca grande: antes, guarda na nuvem uma cópia de como ela estava
      if (remoteText && outgoing.length && !remoteOverride && (first || mode === 'device')) await beforeSnapshot(token, remoteText);
      let notApplied = new Set();
      if (incoming.length && doApply) {
        applying = true;
        try {
          notApplied = await applyIncoming(token, byName, remote, incoming, local);
        } finally {
          applying = false;
        }
        incoming.forEach((id) => {
          if (notApplied.has(id)) return; // fica para a próxima
          const R = remote.units[id];
          if (R && !R.d) newBase[id] = [R.h, R.t];
          else delete newBase[id];
        });
      }
      if (outgoing.length || remoteOverride || cleaned) {
        await uploadMedia(token, byName, outgoing, local, remote);
        if (stFile && !remoteOverride) {
          const m = await driveMeta(token, stFile.id);
          if (String(m.version) !== String(version)) continue; // outro aparelho gravou agora: refaz
        }
        remote.at = now;
        remote.dev = deviceName();
        const text = JSON.stringify(remote);
        const bytes = await gzip(text);
        const w = await driveWrite(token, { id: stFile && stFile.id, name: STATE, mime: 'application/gzip', data: bytes });
        if (w && w.version != null) await remoteCache('put', { version: String(w.version), text });
        await dailySnapshot(token, files, bytes).catch(() => {});
        outgoing.forEach((id) => {
          const R = remote.units[id];
          if (R && !R.d) newBase[id] = [R.h, R.t];
          else delete newBase[id];
        });
      }
      const held = doApply ? 0 : incoming.length;
      const lostImgs = await fetchImages(token, byName, missingImages(local));
      const retry = notApplied.size + lostImgs;
      // guarda o texto das listas com id (para juntar item por item da próxima vez)
      const vals = new Map();
      Object.keys(newBase).forEach((id) => {
        if (!id.startsWith('lf:') && !id.startsWith('ls:')) return;
        const u = remote.units[id];
        // texto que bate com a última sincronização; se nenhum lado bate (mudança esperando), mantém o antigo
        const v = u && !u.d && u.h === newBase[id][0] ? u.v : local.get(id) && local.get(id).h === newBase[id][0] ? local.get(id).v : baseVals.get(id) || null;
        if (v && (isCounterField(id) || isIdListValue(v))) vals.set(id, v);
      });
      await saveBaseVals(vals).catch(() => {});
      // uma vez por dia: apaga da nuvem fotos/áudios que nada mais usa
      if (!meta.lastClean || now - meta.lastClean > 864e5) {
        await cleanOrphans(token, files, remote, meta, now).catch(() => {});
        meta.lastClean = now;
      }
      const { firstMode, ...rest } = meta;
      writeMeta({ ...rest, ...(firstMode && held ? { firstMode } : {}), base: newBase, lastSync: Date.now() });
      if (!held) localStorage.removeItem(RECOVER_KEY);
      const delLeft = Object.fromEntries(Object.entries(readJson(MEDIA_DEL_KEY, {})).filter(([k]) => !mediaDel[k]));
      if (Object.keys(delLeft).length) localStorage.setItem(MEDIA_DEL_KEY, JSON.stringify(delLeft));
      else localStorage.removeItem(MEDIA_DEL_KEY);
      if (pushRestore) localStorage.removeItem(PUSH_DEVICE_KEY);
      setStatus({ state: 'idle', busy: false, lastSync: Date.now(), pending: held, retry, error: '', remoteAt: remote.at || 0, remoteDev: remote.dev || '' });
      return { incoming: incoming.length, outgoing: outgoing.length, applied: doApply && incoming.length > notApplied.size, retry };
    }
    throw new Error(tx('A nuvem mudou várias vezes seguidas. Tente de novo.'));
  } catch (e) {
    if (e && e.status === 401) {
      // chave vencida ou acesso tirado: pede o login de novo (no PC renova sozinho)
      localStorage.removeItem('orbe-cloud-token');
      setStatus({ state: cloudPlatform() === 'desktop' ? 'error' : 'needs-click', busy: false, error: tx('O Google pediu para entrar de novo.') });
      throw e;
    }
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    setStatus({ state: 'error', busy: false, error: offline ? tx('Sem internet agora. Tudo fica guardado aqui e sobe quando voltar.') : e.message || String(e) });
    throw e;
  }
}

const cloudHasFreshTokenSafe = () => {
  try {
    return cloudHasFreshToken();
  } catch {
    return false;
  }
};

// ---------- abrir o programa ----------
/** Chamado no main.jsx antes do programa começar: traz o que mudou nos outros aparelhos. */
export async function cloudBoot() {
  installCloudSync();
  if (!cloudAccount()) {
    booting = false;
    return;
  }
  preloadCloudAuth();
  try {
    await Promise.race([syncNow({ apply: 'boot' }), new Promise((r) => setTimeout(r, 8000))]);
  } catch {
    /* sem internet: abre com o que tem */
  }
  booting = false;
  // passou dos 8 s mas já está gravando o que chegou: espera acabar (abrir no meio misturaria os dados)
  if (applying && running) await running.catch(() => {});
  // com o programa aberto: confere de tempos em tempos e quando volta para a janela
  let lastCheck = Date.now();
  const check = () => {
    if (!cloudAccount() || document.hidden || Date.now() - lastCheck < 60000) return;
    lastCheck = Date.now();
    syncNow().catch(() => {});
  };
  setInterval(check, 3 * 60000);
  window.addEventListener('focus', check);
  document.addEventListener('visibilitychange', check);
  window.addEventListener('online', () => schedulePush(1000));
  // chegou mudança de outro aparelho e você está parado (ou com a janela escondida):
  // grava e recarrega sozinho, sem precisar clicar em "Atualizar"
  let lastInput = Date.now();
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((ev) => window.addEventListener(ev, () => (lastInput = Date.now()), { capture: true, passive: true }));
  const typing = () => {
    const a = document.activeElement;
    return Boolean(a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable));
  };
  let autoBusy = false;
  const autoApply = async () => {
    if (autoBusy || !status.pending || running || !cloudAccount() || !cloudHasFreshTokenSafe()) return;
    const idle = Date.now() - lastInput > 90000;
    if (!(document.hidden || (idle && !typing() && !document.querySelector('[role="dialog"], .dlg-backdrop')))) return;
    autoBusy = true;
    try {
      await syncNow({ apply: true });
      if (status.pending === 0) {
        await flushImageStore();
        window.location.reload();
      }
    } catch {
      /* tenta de novo depois */
    } finally {
      autoBusy = false;
    }
  };
  setInterval(autoApply, 20000);
  document.addEventListener('visibilitychange', () => document.hidden && setTimeout(autoApply, 1500));
}

/** "Atualizar": grava o que chegou e recarrega o programa */
export async function applyCloudAndReload() {
  await syncNow({ apply: true, interactive: true });
  await flushImageStore();
  window.location.reload();
}

// ---------- conectar / desconectar ----------
let chosenAccount = null;
// "Fulano · 5000 diamantes · 8 habilidades" (para comparar os dois lados antes de escolher)
const summary = (get) => {
  try {
    const k = `rpg_profile_data_${localStorage.getItem('rpg_active_profile_id') || 'profile_default'}`;
    const key = get(k, 'nickname') ? k : 'rpg_profile_data_profile_default';
    const name = get(key, 'nickname');
    return name ? `${name} · ${Number(get(key, 'diamonds')) || 0} diamantes · ${(get(key, 'skills') || []).length} habilidades` : '';
  } catch {
    return '';
  }
};
/** 1º passo: login + ver se a nuvem já tem dados. Devolve { email, hasRemote, remoteAt, remoteDev } */
export async function cloudConnect() {
  installCloudSync();
  const token = await cloudSignIn();
  const about = await driveAbout(token);
  const user = (about && about.user) || {};
  const files = await driveList(token);
  const st = files.find((f) => f.name === STATE);
  let remoteAt = 0;
  let remoteDev = '';
  let remoteInfo = '';
  if (st) {
    try {
      const r = JSON.parse(await gunzip(await driveRead(token, st.id)));
      remoteAt = r.at || 0;
      remoteDev = r.dev || '';
      remoteInfo = summary((k, f) => {
        const u = r.units[`lf:${k}${SEP}${f}`];
        return u && !u.d ? JSON.parse(u.v) : null;
      });
    } catch {
      /* ok */
    }
  }
  // nova conexão: começa a comparação do zero (e esquece o que era da conta anterior)
  await remoteCache('clear');
  // só fica "conectado" depois da escolha (cloudFirstSync): até lá nada sobe nem desce
  chosenAccount = { email: user.emailAddress || '', name: user.displayName || '' };
  const localInfo = summary((k, f) => (JSON.parse(rawGetItem(k)) || {})[f]);
  return { email: user.emailAddress || '', hasRemote: Boolean(st), remoteAt, remoteDev, remoteInfo, localInfo };
}
/** 2º passo (depois de escolher o que fazer com os dados) */
export async function cloudFirstSync(mode) {
  if (chosenAccount) {
    writeMeta({ base: {}, lastSync: 0, firstMode: mode });
    setCloudAccount(chosenAccount);
    chosenAccount = null;
    booting = false;
    setStatus({ state: 'idle', error: '' });
  }
  return syncNow({ apply: true, mode, interactive: true });
}

export async function cloudDisconnect() {
  chosenAccount = null;
  await cloudSignOut();
  localStorage.removeItem(META_KEY);
  await remoteCache('clear');
  setStatus({ state: 'off', pending: 0, error: '', lastSync: 0 });
}

/** Volta tudo (este aparelho e a nuvem) para a cópia de um dia */
export async function restoreCloudSnapshot(id) {
  const token = await cloudToken({ interactive: true });
  if (!token) throw new Error(tx('Conecte de novo ao Google.'));
  const snap = JSON.parse(await gunzip(await driveRead(token, id)));
  await measureClock(token, new Map((await driveList(token)).map((f) => [f.name, f])));
  const now = serverNow();
  const units = {};
  Object.entries(snap.units || {}).forEach(([k, u]) => (units[k] = u.d ? u : { ...u, t: now }));
  // o que existe agora e não existia na cópia: sai
  const meta = readMeta();
  Object.keys(meta.base || {}).forEach((k) => !units[k] && (units[k] = { d: 1, t: now }));
  // este aparelho fica igual à cópia, e a nuvem também (os outros aparelhos seguem)
  await syncNow({ apply: true, mode: 'cloud', remoteOverride: units, interactive: true });
  await flushImageStore();
  window.location.reload();
}

/** Apaga TUDO o que o app guardou na nuvem (este aparelho continua com os dados) e desconecta */
export async function cloudWipeRemote() {
  const token = await cloudToken({ interactive: true });
  if (!token) throw new Error(tx('Conecte de novo ao Google.'));
  const files = await driveList(token);
  for (const f of files) await driveDelete(token, f.id);
  await cloudDisconnect();
  return files.length;
}
