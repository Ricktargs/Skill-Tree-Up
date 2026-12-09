// =========================================================
// FOTOS FORA DO localStorage
// O localStorage é pequeno: 10 MB no PC, mas só 5 MB no Android/iPhone.
// As fotos coladas nas notas (data:image/…;base64) ocupavam quase tudo, e o
// backup do PC não cabia no celular ("este aparelho não tem espaço").
// Agora, ao gravar, cada foto grande vai para o IndexedDB (que aguenta
// centenas de MB) e no localStorage fica só uma marquinha `orbe-lsimg:<id>`.
// Ao ler, a marquinha volta a ser a foto, então o resto do programa não
// percebe diferença nenhuma (getItem/setItem continuam iguais).
// =========================================================

const DB_NAME = 'orbe-ls-images';
const STORE = 'img';
const TOKEN = 'orbe-lsimg:';
const TOKEN_RE = /orbe-lsimg:([a-z0-9]+)/g;
// só fotos de verdade (≥ ~1,5 KB); ícones minúsculos ficam no texto
const DATA_IMG = /data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]{2048,}/g;

const cache = new Map(); // id -> data URL
const pending = new Map(); // id -> data URL ainda não gravado no IndexedDB
let db = null;
let installed = false;
let writing = Promise.resolve();
let flushTimer = null;
let rawGetFn = null;
let rawSetFn = null;

// ---- para a nuvem (shared/cloud): ler/gravar o texto "cru" (com as marquinhas) e as fotos por id
export const rawGetItem = (key) => (rawGetFn ? rawGetFn.call(window.localStorage, key) : window.localStorage.getItem(key));
export const rawSetItem = (key, value) => (rawSetFn ? rawSetFn.call(window.localStorage, key, value) : window.localStorage.setItem(key, value));
export const imageIdsIn = (value) => (typeof value === 'string' && value.indexOf(TOKEN) !== -1 ? [...new Set([...value.matchAll(TOKEN_RE)].map((m) => m[1]))] : []);
export const getImageById = (id) => cache.get(id) || null;
export const putImagesById = (map) => {
  Object.entries(map || {}).forEach(([id, url]) => {
    if (!url || cache.get(id) === url) return;
    cache.set(id, url);
    pending.set(id, url);
  });
  scheduleWrite();
};

// id curto a partir do conteúdo (a mesma foto = o mesmo id)
const hashId = (s) => {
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

const openDb = () =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('blocked'));
  });

const scheduleWrite = () => {
  if (flushTimer || !db) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    const batch = [...pending.entries()];
    if (!batch.length) return;
    writing = writing.then(
      () =>
        new Promise((resolve) => {
          try {
            const t = db.transaction(STORE, 'readwrite');
            const st = t.objectStore(STORE);
            batch.forEach(([id, url]) => st.put(url, id));
            t.oncomplete = () => {
              batch.forEach(([id, url]) => {
                if (pending.get(id) === url) pending.delete(id);
              });
              resolve();
            };
            t.onerror = t.onabort = () => {
              console.warn('[fotos] não gravou no IndexedDB', t.error);
              resolve();
            };
          } catch (e) {
            console.warn('[fotos] não gravou no IndexedDB', e);
            resolve();
          }
        })
    );
  }, 0);
};

/** texto → texto com as fotos grandes trocadas por marquinhas */
export const encodeImages = (value) => {
  if (!installed || typeof value !== 'string' || value.indexOf('data:image/') === -1) return value;
  return value.replace(DATA_IMG, (url) => {
    const id = hashId(url);
    if (!cache.has(id)) {
      cache.set(id, url);
      pending.set(id, url);
      scheduleWrite();
    }
    return TOKEN + id;
  });
};

/** texto com marquinhas → texto com as fotos */
export const decodeImages = (value) => {
  if (typeof value !== 'string' || value.indexOf(TOKEN) === -1) return value;
  return value.replace(TOKEN_RE, (t, id) => cache.get(id) || t);
};

/** espera as fotos novas terminarem de gravar (antes de recarregar a página) */
export const flushImageStore = async () => {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
    if (pending.size) {
      scheduleWrite();
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  await writing;
  // 🗄️ e o resto dos dados (guarda no IndexedDB) também termina de gravar
  try {
    if (typeof window !== 'undefined' && window.__orbeLsdb) await window.__orbeLsdb.flush();
  } catch {
    /* segue */
  }
};

// apaga do IndexedDB as fotos que nenhum dado usa mais (nota apagada, backup restaurado)
const cleanup = async (rawGet) => {
  const used = new Set();
  for (let i = 0; i < localStorage.length; i += 1) {
    const k = localStorage.key(i);
    const v = k === null ? null : rawGet.call(localStorage, k);
    if (v && v.indexOf(TOKEN) !== -1) for (const m of v.matchAll(TOKEN_RE)) used.add(m[1]);
  }
  const drop = [...cache.keys()].filter((id) => !used.has(id) && !pending.has(id));
  if (!drop.length) return;
  await writing;
  await new Promise((resolve) => {
    const t = db.transaction(STORE, 'readwrite');
    const st = t.objectStore(STORE);
    drop.forEach((id) => {
      st.delete(id);
      cache.delete(id);
    });
    t.oncomplete = t.onerror = t.onabort = () => resolve();
  });
};

/** Chamado antes de tudo no main.jsx. Carrega as fotos e liga a troca automática. */
export async function installImageStore() {
  if (installed || typeof window === 'undefined' || typeof indexedDB === 'undefined') return;
  try {
    db = await Promise.race([openDb(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 6000))]);
    await new Promise((resolve, reject) => {
      const st = db.transaction(STORE, 'readonly').objectStore(STORE);
      const keysReq = st.getAllKeys();
      const valsReq = st.getAll();
      valsReq.onsuccess = () => {
        const keys = keysReq.result || [];
        valsReq.result.forEach((v, i) => cache.set(String(keys[i]), v));
        resolve();
      };
      valsReq.onerror = () => reject(valsReq.error);
    });
  } catch (e) {
    console.warn('[fotos] IndexedDB indisponível: as fotos continuam no localStorage', e);
    db = null;
    return;
  }

  const proto = Object.getPrototypeOf(window.localStorage);
  const rawGet = proto.getItem;
  const rawSet = proto.setItem;
  installed = true;
  rawGetFn = rawGet;
  rawSetFn = rawSet;
  proto.getItem = function getItem(key) {
    const v = rawGet.call(this, key);
    return this === window.localStorage ? decodeImages(v) : v;
  };
  proto.setItem = function setItem(key, value) {
    return rawSet.call(this, key, this === window.localStorage ? encodeImages(String(value)) : value);
  };

  // dados antigos: tira as fotos que ainda estão no localStorage (libera espaço)
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      const raw = k === null ? null : rawGet.call(localStorage, k);
      if (raw && raw.indexOf('data:image/') !== -1) {
        const enc = encodeImages(raw);
        if (enc !== raw) rawSet.call(localStorage, k, enc);
      }
    }
  } catch (e) {
    console.warn('[fotos] não deu para mover as fotos antigas', e);
  }
  await flushImageStore();
  cleanup(rawGet).catch(() => {});
}
