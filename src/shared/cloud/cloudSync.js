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
import { cloudAccount, cloudPlatform, cloudSignIn, cloudSignOut, cloudToken, preloadCloudAuth, setCloudAccount } from './cloudAuth.js';
import { driveAbout, driveDelete, driveList, driveMeta, driveRead, driveWrite, gunzip, gzip } from './drive.js';

const STATE = 'orbe-state.json.gz';
const SNAP = 'orbe-snap-';
const IMG = 'img-';
const BLOB = 'blob-';
const META_KEY = 'orbe-sync-meta';
const MTIME_KEY = 'orbe-sync-mtime';
const SEP = '\u0001';
const KEEP_SNAPS = 14;
const TOMB_DAYS = 60;
// coisas deste aparelho (não viajam): a própria nuvem, cópias locais, abas abertas…
const LOCAL_ONLY = [/^orbe-sync/, /^orbe-cloud/, /^orbe-autobackup/, /^orbe-last-backup/, /^orbe-backup-remind/, /^og-/, /^rpg_active_profile_id$/];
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
export function schedulePush(delay = 4000) {
  if (!cloudAccount() || booting) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => syncNow().catch(() => {}), delay);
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
    const r = set.call(this, k, v);
    if (this === window.localStorage) touch(String(k));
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
  // localStorage
  for (let i = 0; i < localStorage.length; i += 1) {
    const k = localStorage.key(i);
    if (k == null || isLocalOnly(k)) continue;
    const raw = rawGetItem(k);
    if (raw == null) continue;
    const t = mtimes[k] || 0;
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
  for (const name of await idbNames()) {
    const db = await openDb(name);
    if (!db) continue;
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
      if (R && R.d) {
        if (byName.has(name)) await driveDelete(token, byName.get(name).id).catch(() => {});
        continue;
      }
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

// ---------- gravar no aparelho o que chegou ----------
const keyOf = (id) => (id.startsWith('lf:') ? id.slice(3, id.indexOf(SEP)) : id.slice(3));
async function applyIncoming(token, byName, remote, incoming, local) {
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
  const imgs = {};
  for (const x of need) {
    const f = byName.get(IMG + x);
    if (!f) continue;
    try {
      const { mime, bytes } = unpackImg(await driveRead(token, f.id));
      imgs[x] = bytesToDataUrl(bytes, mime);
    } catch {
      /* fica sem a foto */
    }
  }
  putImagesById(imgs);
  await flushImageStore();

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
        if (!db) continue;
        let value = null;
        if (R && !R.d) {
          const f = byName.get(BLOB + key);
          if (!f) {
            db.close();
            continue;
          }
          const meta = JSON.parse(R.v || '{}');
          value = new Blob([await driveRead(token, f.id)], { type: meta.type || '' });
        }
        await new Promise((res) => {
          const t = db.transaction('files', 'readwrite');
          const st = t.objectStore('files');
          if (value) st.put(value, key);
          else st.delete(key);
          t.oncomplete = t.onerror = t.onabort = () => res();
        });
        db.close();
      } else {
        const [name, storeName, keyJson] = id.slice(3).split(SEP);
        const data = R && !R.d ? JSON.parse(R.v) : null;
        const db = await openDb(name, { [storeName]: data ? data.kp : 'dateKey' });
        if (!db || !db.objectStoreNames.contains(storeName)) {
          if (db) db.close();
          continue;
        }
        await new Promise((res) => {
          const t = db.transaction(storeName, 'readwrite');
          const st = t.objectStore(storeName);
          if (data) (st.keyPath ? st.put(data.val) : st.put(data.val, JSON.parse(keyJson)));
          else st.delete(JSON.parse(keyJson));
          t.oncomplete = t.onerror = t.onabort = () => res();
        });
        db.close();
      }
    } catch (e) {
      console.warn('[nuvem] não gravou', id, e);
    }
  }
}

// ---------- cópia do dia na nuvem ----------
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
    .map((f) => ({ id: f.id, name: f.name, day: f.name.slice(SNAP.length, SNAP.length + 10), size: Number(f.size) || 0 }))
    .sort((a, b) => b.day.localeCompare(a.day));
}

// ---------- sincronizar ----------
const deviceName = () => `${cloudPlatform() === 'desktop' ? 'PC' : 'Site'}${navigator.userAgent.includes('Android') ? ' (Android)' : navigator.userAgent.includes('iPhone') ? ' (iPhone)' : ''}`;
let running = null;
let again = false;

/**
 * apply: true = grava agora no aparelho o que chegou de outro aparelho;
 *        false = só avisa (fica esperando "Atualizar"); 'boot' = grava se o programa ainda está abrindo.
 * mode:  'merge' (normal) · 'cloud' (este aparelho fica igual à nuvem) · 'device' (a nuvem fica igual a este aparelho)
 */
export function syncNow(opts = {}) {
  if (running) {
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
      if (stFile) remote = JSON.parse(await gunzip(await driveRead(token, stFile.id)));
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
      const now = Date.now();
      const local = await collectLocal(base, now);
      const incoming = [];
      const outgoing = [];
      const newBase = { ...base };
      const ids = new Set([...local.keys(), ...Object.keys(remote.units), ...Object.keys(base)]);
      ids.forEach((id) => {
        const L = local.get(id);
        const B = base[id];
        const R = remote.units[id];
        const Lh = L ? L.h : null;
        const Bh = B ? B[0] : null;
        const Rh = R && !R.d ? R.h : null;
        if (Lh === Rh) {
          if (Lh) newBase[id] = [Lh, (R && R.t) || L.t || 0];
          else delete newBase[id];
          return;
        }
        let take;
        if (mode === 'cloud') take = 'in';
        else if (mode === 'device') take = 'out';
        else if (Lh === Bh) take = 'in';
        else if (Rh === Bh) take = 'out';
        else take = (L ? L.t || 0 : now) > (R ? R.t || 0 : 0) ? 'out' : 'in';
        if (take === 'out') {
          remote.units[id] = L ? { h: L.h, t: L.t || now, v: L.v } : { d: 1, t: now };
          outgoing.push(id);
        } else incoming.push(id);
      });
      // lápides velhas saem
      const old = now - TOMB_DAYS * 864e5;
      Object.entries(remote.units).forEach(([id, u]) => u.d && u.t < old && delete remote.units[id]);

      const doApply = apply === true || (apply === 'boot' && booting);
      if (incoming.length && doApply) {
        await applyIncoming(token, byName, remote, incoming, local);
        incoming.forEach((id) => {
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
        const bytes = await gzip(JSON.stringify(remote));
        await driveWrite(token, { id: stFile && stFile.id, name: STATE, mime: 'application/gzip', data: bytes });
        await dailySnapshot(token, files, bytes).catch(() => {});
        outgoing.forEach((id) => {
          const R = remote.units[id];
          if (R && !R.d) newBase[id] = [R.h, R.t];
          else delete newBase[id];
        });
      }
      const held = doApply ? 0 : incoming.length;
      writeMeta({ ...meta, base: newBase, lastSync: now });
      setStatus({ state: 'idle', busy: false, lastSync: now, pending: held, error: '', remoteAt: remote.at || 0, remoteDev: remote.dev || '' });
      return { incoming: incoming.length, outgoing: outgoing.length, applied: doApply && incoming.length > 0 };
    }
    throw new Error('A nuvem mudou várias vezes seguidas. Tente de novo.');
  } catch (e) {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    setStatus({ state: 'error', busy: false, error: offline ? 'Sem internet agora. Tudo fica guardado aqui e sobe quando voltar.' : e.message || String(e) });
    throw e;
  }
}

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
}

/** "Atualizar": grava o que chegou e recarrega o programa */
export async function applyCloudAndReload() {
  await syncNow({ apply: true, interactive: true });
  await flushImageStore();
  window.location.reload();
}

// ---------- conectar / desconectar ----------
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
  if (st) {
    try {
      const r = JSON.parse(await gunzip(await driveRead(token, st.id)));
      remoteAt = r.at || 0;
      remoteDev = r.dev || '';
    } catch {
      /* ok */
    }
  }
  setCloudAccount({ email: user.emailAddress || '', name: user.displayName || '' });
  // nova conexão: começa a comparação do zero
  writeMeta({ base: {}, lastSync: 0 });
  booting = false;
  setStatus({ state: 'idle', error: '' });
  return { email: user.emailAddress || '', hasRemote: Boolean(st), remoteAt, remoteDev };
}
/** 2º passo (depois de escolher o que fazer com os dados) */
export async function cloudFirstSync(mode) {
  const r = await syncNow({ apply: true, mode, interactive: true });
  return r;
}

export async function cloudDisconnect() {
  await cloudSignOut();
  localStorage.removeItem(META_KEY);
  setStatus({ state: 'off', pending: 0, error: '', lastSync: 0 });
}

/** Volta tudo (este aparelho e a nuvem) para a cópia de um dia */
export async function restoreCloudSnapshot(id) {
  const token = await cloudToken({ interactive: true });
  if (!token) throw new Error('Conecte de novo ao Google.');
  const snap = JSON.parse(await gunzip(await driveRead(token, id)));
  const now = Date.now();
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
  if (!token) throw new Error('Conecte de novo ao Google.');
  const files = await driveList(token);
  for (const f of files) await driveDelete(token, f.id);
  await cloudDisconnect();
  return files.length;
}
