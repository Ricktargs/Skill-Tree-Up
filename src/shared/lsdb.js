// =========================================================
// 🗄️ GUARDA SEM O LIMITE DE ~5 MB DO NAVEGADOR
// Todo o programa lê e grava com localStorage.getItem/setItem (não mudou nada
// por fora). Por baixo, agora:
//   • os dados ficam numa cópia na memória, salva no IndexedDB (centenas de
//     MB, sem o limite de ~5 MB do localStorage);
//   • o localStorage de antes continua recebendo uma cópia enquanto couber
//     (garantia extra e volta para versões antigas do programa);
//   • outras janelas/abas abertas (janela solta do PC, duas abas do site)
//     ficam sabendo de cada mudança na hora (BroadcastChannel).
// Se o IndexedDB não estiver disponível ou demorar, nada muda: segue no
// localStorage de sempre.
// =========================================================

const DB = 'orbe-lsdb';
const STORE = 'kv';
const META = '\u0001meta'; // registro de controle (fica junto, com chave que ninguém usa)
// marca no localStorage nativo: "esta cópia está completa". Some quando a cópia
// deixa de caber — aí, na próxima abertura, vale sempre o IndexedDB.
export const SENTINEL = 'orbe-lsdb-mirror';
// marca no localStorage nativo: "os dados só cabem no IndexedDB". Com ela, abrir sem o IndexedDB mostraria
// o programa vazio, então a abertura espera (ou avisa) em vez de seguir.
export const IDB_ONLY = 'orbe-lsdb-only';
const RETRY = [1000, 5000, 30000];

/**
 * Decide o conteúdo inicial: o do IndexedDB (idb) ou o do localStorage (ls).
 *   idb: Map | null (null = nunca usou)   ls: Map   meta: { mirrorOk }
 * - primeira vez: o que está no localStorage
 * - a cópia no localStorage estava completa e está diferente → alguém gravou
 *   só no localStorage (ex.: voltou para uma versão antiga): vale o localStorage
 * - a cópia não cabia mais (mirrorOk false): vale o IndexedDB
 */
export function pickInitial(idb, lsWithSentinel, meta) {
  const ls = new Map(lsWithSentinel);
  const complete = ls.delete(SENTINEL);
  ls.delete(IDB_ONLY);
  if (!idb || !idb.size) return { from: 'ls', data: ls };
  // cópia do localStorage incompleta (encheu) ou sem a marca: vale o IndexedDB
  if ((meta && meta.mirrorOk === false) || !complete) return { from: 'idb', data: new Map(idb) };
  let same = idb.size === ls.size;
  if (same) for (const [k, v] of ls) if (idb.get(k) !== v) {
    same = false;
    break;
  }
  return same ? { from: 'idb', data: new Map(idb) } : { from: 'ls', data: ls };
}

/**
 * Núcleo (testável sem navegador): a memória + quem salva.
 * persist(changes: Map<key, string|null>, mirrorOk) → Promise  (grava no IndexedDB)
 * mirror: { set(k, v), remove(k), clear() } (localStorage nativo; pode lançar erro)
 * broadcast(msg) / onRemote: avisos entre janelas
 */
export function createStore({ initial, persist, mirror, broadcast = () => {}, onFail = () => {}, delay = 40, retry = RETRY, mirrorOk: startMirror = true }) {
  const data = new Map(initial);
  let pending = new Map();
  let timer = null;
  let mirrorOk = startMirror;
  let writing = Promise.resolve();
  let fails = 0;

  const flush = () => {
    clearTimeout(timer);
    timer = null;
    if (!pending.size) return writing;
    const batch = pending;
    pending = new Map();
    const ok = mirrorOk;
    writing = writing
      .then(() => persist(batch, ok))
      .then(() => {
        fails = 0;
      })
      .catch((e) => {
        // não deu para gravar no IndexedDB: tenta de novo sozinho (1 s, 5 s, 30 s…) e, na 3ª falha, avisa
        batch.forEach((v, k) => !pending.has(k) && pending.set(k, v));
        console.warn('[guarda] IndexedDB falhou, tentando de novo', e);
        fails += 1;
        if (fails >= 3) onFail(e);
        if (!timer) timer = setTimeout(flush, retry[Math.min(fails, retry.length) - 1]);
      });
    return writing;
  };
  const schedule = () => {
    if (!timer) timer = setTimeout(flush, delay);
  };
  const tryMirror = (fn) => {
    if (!mirrorOk) return;
    try {
      fn();
    } catch {
      mirrorOk = false; // o localStorage encheu: a partir daqui vale o IndexedDB (sem limite)
      try {
        mirror.wipe(); // cópia pela metade não serve (e libera o espaço); a marca some junto
      } catch {
        /* ok */
      }
    }
  };

  const api = {
    get length() {
      return data.size;
    },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (k) => (data.has(String(k)) ? data.get(String(k)) : null),
    setItem: (k, v) => {
      const key = String(k);
      const val = String(v);
      if (data.get(key) === val) return;
      data.set(key, val);
      pending.set(key, val);
      tryMirror(() => mirror.set(key, val));
      broadcast({ t: 's', k: key, v: val });
      schedule();
    },
    removeItem: (k) => {
      const key = String(k);
      if (!data.has(key)) return;
      data.delete(key);
      pending.set(key, null);
      tryMirror(() => mirror.remove(key));
      broadcast({ t: 'r', k: key });
      schedule();
    },
    clear: () => {
      [...data.keys()].forEach((k) => pending.set(k, null));
      data.clear();
      tryMirror(() => mirror.clear()); // limpa a cópia, mas ela continua completa (marca fica)
      broadcast({ t: 'c' });
      schedule();
    },
    /** mudança que veio de outra janela (já foi gravada por ela) */
    applyRemote: (m) => {
      if (!m) return;
      if (m.t === 's') data.set(m.k, m.v);
      else if (m.t === 'r') data.delete(m.k);
      else if (m.t === 'c') data.clear();
    },
    flush,
    keys: () => [...data.keys()],
    isMirrorOk: () => mirrorOk,
    snapshot: () => new Map(data)
  };
  return api;
}

/* =========================================================
   NAVEGADOR: IndexedDB + troca do localStorage
   ========================================================= */
const openDb = () =>
  new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
const readAll = (db) =>
  new Promise((resolve, reject) => {
    const st = db.transaction(STORE, 'readonly').objectStore(STORE);
    const kr = st.getAllKeys();
    const vr = st.getAll();
    vr.onsuccess = () => {
      const m = new Map();
      (kr.result || []).forEach((k, i) => m.set(String(k), vr.result[i]));
      resolve(m);
    };
    vr.onerror = () => reject(vr.error);
  });

let active = false;
export const lsdbActive = () => active;

/** Liga a guarda nova. Chamado antes de qualquer coisa ler os dados. */
export async function installLsdb({ timeout = 4000 } = {}) {
  if (active || typeof window === 'undefined' || typeof indexedDB === 'undefined' || !window.localStorage) return false;
  const proto = Object.getPrototypeOf(window.localStorage);
  const nat = { get: proto.getItem, set: proto.setItem, remove: proto.removeItem, clear: proto.clear, key: proto.key };
  const lengthDesc = Object.getOwnPropertyDescriptor(proto, 'length');
  const ls = window.localStorage;
  const only = nat.get.call(ls, IDB_ONLY) !== null;
  try {
    let db = await Promise.race([openDb(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), only ? 60000 : timeout))]);
    const stored = await readAll(db);
    const meta = stored.get(META) ? JSON.parse(stored.get(META)) : null;
    stored.delete(META);
    // o que está no localStorage nativo agora
    const native = new Map();
    const n = lengthDesc.get.call(ls);
    for (let i = 0; i < n; i += 1) {
      const k = nat.key.call(ls, i);
      if (k !== null) native.set(k, nat.get.call(ls, k));
    }
    const pick = pickInitial(meta ? stored : null, native, meta);
    // a cópia no localStorage já tinha enchido antes: não tenta mais (vale o IndexedDB)
    const startMirror = !(meta && meta.mirrorOk === false && pick.from === 'idb');

    const persist = async (batch, mirrorOk) => {
      let t;
      try {
        t = db.transaction(STORE, 'readwrite');
      } catch {
        // o navegador fechou a conexão: abre outra
        db = await openDb();
        t = db.transaction(STORE, 'readwrite');
      }
      return new Promise((resolve, reject) => {
        const st = t.objectStore(STORE);
        batch.forEach((v, k) => (v === null ? st.delete(k) : st.put(v, k)));
        st.put(JSON.stringify({ v: 1, mirrorOk, at: Date.now() }), META);
        t.oncomplete = resolve;
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      });
    };
    const chan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('orbe-lsdb') : null;
    const store = createStore({
      initial: pick.data,
      persist,
      mirror: {
        set: (k, v) => nat.set.call(ls, k, v),
        remove: (k) => nat.remove.call(ls, k),
        clear: () => {
          nat.clear.call(ls);
          nat.set.call(ls, SENTINEL, '1');
        },
        wipe: () => {
          nat.clear.call(ls);
          nat.set.call(ls, IDB_ONLY, '1');
        }
      },
      onFail: (e) => window.dispatchEvent(new CustomEvent('orbe-storage-warning', { detail: { kind: /quota/i.test(`${e && e.name}`) ? 'full' : 'write', pct: 100 } })),
      mirrorOk: startMirror,
      broadcast: (m) => chan && chan.postMessage(m)
    });
    // a cópia no localStorage começa igual aos dados: põe a marca de "completa"
    if (!startMirror) {
      try {
        nat.set.call(ls, IDB_ONLY, '1');
      } catch {
        /* ok */
      }
    } else {
      try {
        nat.remove.call(ls, IDB_ONLY);
        if (pick.from === 'idb' && !native.has(SENTINEL)) {
          // (não deveria acontecer: só vence o IndexedDB com a marca ou com a cópia cheia)
          nat.clear.call(ls);
          pick.data.forEach((v, k) => nat.set.call(ls, k, v));
        }
        nat.set.call(ls, SENTINEL, '1');
      } catch {
        try {
          nat.clear.call(ls);
        } catch {
          /* ok */
        }
      }
    }
    if (chan)
      chan.onmessage = (e) => {
        store.applyRemote(e.data);
        // avisa quem guarda cópia na memória (notas, Kanban…) que outra janela mudou esta chave
        const m = e.data;
        if (m && (m.t === 's' || m.t === 'r')) window.dispatchEvent(new CustomEvent('orbe-remote-change', { detail: { key: m.k } }));
      };

    // primeira vez (ou o localStorage venceu): grava tudo no IndexedDB
    if (pick.from === 'ls') {
      const all = new Map(pick.data);
      // apaga do IndexedDB o que não existe mais
      stored.forEach((_, k) => !all.has(k) && all.set(k, null));
      await persist(all, true);
    }

    // troca o localStorage pela guarda nova (para window.localStorage)
    proto.getItem = function getItem(k) {
      return this === ls ? store.getItem(k) : nat.get.call(this, k);
    };
    proto.setItem = function setItem(k, v) {
      return this === ls ? store.setItem(k, v) : nat.set.call(this, k, v);
    };
    proto.removeItem = function removeItem(k) {
      return this === ls ? store.removeItem(k) : nat.remove.call(this, k);
    };
    proto.clear = function clear() {
      return this === ls ? store.clear() : nat.clear.call(this);
    };
    proto.key = function key(i) {
      return this === ls ? store.key(i) : nat.key.call(this, i);
    };
    Object.defineProperty(proto, 'length', {
      configurable: true,
      get() {
        return this === ls ? store.length : lengthDesc.get.call(this);
      }
    });
    // fechou/escondeu: grava já o que falta
    const now = () => store.flush();
    window.addEventListener('pagehide', now);
    window.addEventListener('beforeunload', now);
    document.addEventListener('visibilitychange', () => document.hidden && now());
    window.__orbeLsdb = store; // (para conferir pelo console)
    active = true;
    return true;
  } catch (e) {
    console.warn('[guarda] IndexedDB indisponível: segue no localStorage', e);
    if (only) throw new Error('orbe-data-locked'); // os dados existem, só não abriram: não segue vazio
    return false;
  }
}

/** Grava já tudo o que está esperando (antes de recarregar a página). */
export const flushLsdb = () => (typeof window !== 'undefined' && window.__orbeLsdb ? window.__orbeLsdb.flush() : Promise.resolve());
