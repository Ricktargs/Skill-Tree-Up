// =========================================================
// BACKUP DE TUDO o que fica FORA do localStorage
// O localStorage já vai inteiro (collectFullStorage). Aqui entram:
//   - IndexedDB: fotos e áudios (flashcards, capas e imagens das notas),
//     edições do Santuário (desenhos/skins) e pontos de restauração da Árvore
//   - App de PC: opções do Windows/Mac (fechar na bandeja, iniciar com o PC)
// Imagens e áudios viram texto (data URL) dentro do arquivo de backup e
// voltam a ser arquivos ao restaurar.
// =========================================================

// Só cache (baixa de novo sozinho): não precisa ir no backup
// orbe-ls-images: as fotos do localStorage já vão no backup junto com o texto
const SKIP_DBS = new Set(['orbe-spell-v1', 'orbe-ls-images', 'orbe-autobackup']); // autobackup: as cópias automáticas não entram no backup (seria cópia dentro de cópia)
// Se o navegador não souber listar os bancos, estes são os do programa
const KNOWN_DBS = ['orbe-media', 'orbe-sanctuary-dev', 'eu-sou-arvore'];

const blobToDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
const dataUrlToBlob = async (url) => (await fetch(url)).blob();

// Blob (em qualquer lugar do valor) → { __orbeBlob: dataURL }
async function pack(v) {
  if (typeof Blob !== 'undefined' && v instanceof Blob) return { __orbeBlob: await blobToDataUrl(v), type: v.type };
  if (Array.isArray(v)) return Promise.all(v.map(pack));
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    const out = {};
    for (const [k, x] of Object.entries(v)) out[k] = await pack(x);
    return out;
  }
  return v;
}
async function unpack(v) {
  // já é arquivo (backup .zip): fica como está
  if (typeof Blob !== 'undefined' && v instanceof Blob) return v;
  if (v && typeof v === 'object' && typeof v.__orbeBlob === 'string') {
    const b = await dataUrlToBlob(v.__orbeBlob);
    return v.type && b.type !== v.type ? new Blob([b], { type: v.type }) : b;
  }
  if (Array.isArray(v)) return Promise.all(v.map(unpack));
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, x] of Object.entries(v)) out[k] = await unpack(x);
    return out;
  }
  return v;
}

const req2p = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

async function listDbs() {
  if (typeof indexedDB === 'undefined') return [];
  let names = [];
  try {
    if (indexedDB.databases) names = (await indexedDB.databases()).map((d) => d.name).filter(Boolean);
  } catch {
    names = [];
  }
  if (!names.length) {
    // sem a lista: tenta os conhecidos + as Árvores de cada perfil
    names = [...KNOWN_DBS];
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const m = /^eu-sou-arvore-tree__(.+)$/.exec(localStorage.key(i) || '');
        if (m) names.push(`eu-sou-arvore__${m[1]}`);
      }
    } catch {
      /* sem localStorage */
    }
  }
  return [...new Set(names)].filter((n) => !SKIP_DBS.has(n));
}

// Abre um banco que já existe (sem criar um vazio)
const openExisting = (name) =>
  new Promise((resolve) => {
    let created = false;
    const req = indexedDB.open(name);
    req.onupgradeneeded = () => {
      created = true; // não existia
    };
    req.onsuccess = () => {
      const db = req.result;
      if (created) {
        db.close();
        indexedDB.deleteDatabase(name);
        resolve(null);
      } else resolve(db);
    };
    req.onerror = () => resolve(null);
  });

// raw: devolve os arquivos como Blob (o .zip guarda eles como arquivos)
export async function collectIndexedDb({ raw = false } = {}) {
  const out = {};
  for (const name of await listDbs()) {
    const db = await openExisting(name);
    if (!db) continue;
    try {
      const stores = {};
      for (const storeName of [...db.objectStoreNames]) {
        const t = db.transaction(storeName, 'readonly');
        const st = t.objectStore(storeName);
        const [keys, values] = await Promise.all([req2p(st.getAllKeys()), req2p(st.getAll())]);
        const records = [];
        for (let i = 0; i < keys.length; i += 1) records.push([keys[i], raw ? values[i] : await pack(values[i])]);
        stores[storeName] = { keyPath: st.keyPath, autoIncrement: st.autoIncrement, records };
      }
      out[name] = { version: db.version, stores };
    } catch (e) {
      console.warn('[backup] não deu para copiar', name, e);
    } finally {
      db.close();
    }
  }
  return out;
}

// Abre o banco criando as gavetas (object stores) que faltarem
const openWithStores = (name, specs) =>
  new Promise((resolve, reject) => {
    const first = indexedDB.open(name);
    first.onupgradeneeded = () => {
      const db = first.result;
      Object.entries(specs).forEach(([s, spec]) => {
        if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, spec.keyPath ? { keyPath: spec.keyPath, autoIncrement: !!spec.autoIncrement } : { autoIncrement: !!spec.autoIncrement });
      });
    };
    first.onerror = () => reject(first.error);
    first.onsuccess = () => {
      const db = first.result;
      const missing = Object.keys(specs).filter((s) => !db.objectStoreNames.contains(s));
      if (!missing.length) return resolve(db);
      const v = db.version + 1;
      db.close();
      const again = indexedDB.open(name, v);
      again.onupgradeneeded = () => {
        missing.forEach((s) => {
          const spec = specs[s];
          again.result.createObjectStore(s, spec.keyPath ? { keyPath: spec.keyPath, autoIncrement: !!spec.autoIncrement } : { autoIncrement: !!spec.autoIncrement });
        });
      };
      again.onsuccess = () => resolve(again.result);
      again.onerror = () => reject(again.error);
    };
  });

/** Devolve a lista do que NÃO deu para restaurar (vazia = tudo certo). */
export async function restoreIndexedDb(all) {
  const failed = [];
  if (!all || typeof all !== 'object' || typeof indexedDB === 'undefined') return failed;
  for (const [name, dump] of Object.entries(all)) {
    if (SKIP_DBS.has(name) || !dump || typeof dump.stores !== 'object') continue;
    try {
      const db = await openWithStores(name, dump.stores);
      for (const [storeName, spec] of Object.entries(dump.stores)) {
        // primeiro transforma tudo de volta em arquivos, depois grava de uma vez
        const rows = [];
        for (const [key, value] of spec.records || []) rows.push([key, await unpack(value)]);
        await new Promise((resolve, reject) => {
          const t = db.transaction(storeName, 'readwrite');
          const st = t.objectStore(storeName);
          st.clear();
          rows.forEach(([key, value]) => (st.keyPath ? st.put(value) : st.put(value, key)));
          t.oncomplete = resolve;
          t.onerror = () => reject(t.error);
          t.onabort = () => reject(t.error);
        });
      }
      db.close();
    } catch (e) {
      console.warn('[backup] não deu para restaurar', name, e);
      failed.push(name);
    }
  }
  return failed;
}

// ---------- Opções do app de PC ----------
const desk = () => (typeof window !== 'undefined' ? window.orbeDesktop : null);
export async function collectDesktopSettings() {
  try {
    const d = desk();
    if (!d || !d.getSettings) return null;
    const { closeToTray, openAtLogin } = await d.getSettings();
    return { closeToTray, openAtLogin };
  } catch {
    return null;
  }
}
export async function restoreDesktopSettings(s) {
  try {
    const d = desk();
    if (s && d && d.setSettings) await d.setSettings(s);
  } catch {
    /* só no app de PC */
  }
}
