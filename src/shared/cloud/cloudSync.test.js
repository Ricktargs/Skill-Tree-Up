// =========================================================
// ☁️ Testes da sincronização inteira, com um Drive e um navegador de mentira.
// Nasceram da auditoria 6.0.1: cada um é uma perda de dados que já aconteceu num teste.
// =========================================================
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const drive = { files: new Map(), n: 0, failRead: null, log: [] };
let account = null;
const realNow = Date.now.bind(Date); // o relógio do Google
vi.mock('./cloudAuth.js', () => ({
  cloudAccount: () => account,
  setCloudAccount: (a) => (account = a),
  cloudHasFreshToken: () => true,
  cloudPlatform: () => 'desktop',
  cloudSignIn: async () => 'tok',
  cloudSignOut: async () => (account = null),
  cloudToken: async () => 'tok',
  preloadCloudAuth: () => {}
}));
vi.mock('./drive.js', () => ({
  driveAbout: async () => ({ user: { emailAddress: 'a@b.c', displayName: 'A' } }),
  driveList: async () => [...drive.files.values()].map(({ data: _d, ...f }) => ({ ...f })),
  driveMeta: async (_t, id) => ({ ...drive.files.get(id) }),
  driveRead: async (_t, id) => {
    const f = drive.files.get(id);
    if (drive.failRead && drive.failRead(f.name)) throw new Error('sem internet');
    return f.data;
  },
  driveWrite: async (_t, { id, name, data }) => {
    const key = id || `f${(drive.n += 1)}`;
    const bytes = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : data;
    drive.files.set(key, { id: key, name, version: String((drive.n += 1)), size: bytes.length, data: bytes, modifiedTime: new Date(realNow()).toISOString() });
    drive.log.push(`grava ${name}`);
    return drive.files.get(key);
  },
  driveDelete: async (_t, id) => {
    drive.log.push(`apaga ${drive.files.get(id).name}`);
    drive.files.delete(id);
  },
  gzip: async (t) => new TextEncoder().encode(t),
  gunzip: async (b) => new TextDecoder().decode(b)
}));

// ---------- navegador de mentira ----------
class FakeStorage {
  constructor() {
    this.m = new Map();
  }
  get length() {
    return this.m.size;
  }
  key(i) {
    return [...this.m.keys()][i] ?? null;
  }
  getItem(k) {
    return this.m.has(k) ? this.m.get(k) : null;
  }
  setItem(k, v) {
    this.m.set(k, String(v));
  }
  removeItem(k) {
    this.m.delete(k);
  }
  clear() {
    this.m.clear();
  }
}
const later = (fn) => setTimeout(fn, 0);
const request = (get) => {
  const r = {};
  later(() => {
    r.result = get();
    r.onsuccess && r.onsuccess();
  });
  return r;
};
function fakeIdb() {
  const dbs = new Map();
  const wrap = (stores) => ({
    get objectStoreNames() {
      const l = [...stores.keys()];
      l.contains = (n) => stores.has(n);
      return l;
    },
    createObjectStore: (n) => stores.set(n, new Map()),
    close: () => {},
    transaction: () => {
      const t = {
        objectStore: (n) => ({
          keyPath: null,
          getAllKeys: () => request(() => [...stores.get(n).keys()]),
          getAll: () => request(() => [...stores.get(n).values()]),
          get: (k) => request(() => stores.get(n).get(k)),
          put: (v, k) => stores.get(n).set(k, v),
          delete: (k) => stores.get(n).delete(k),
          clear: () => stores.get(n).clear()
        })
      };
      setTimeout(() => t.oncomplete && t.oncomplete(), 1);
      return t;
    }
  });
  return {
    dbs,
    databases: async () => [...dbs.keys()].map((name) => ({ name })),
    deleteDatabase: (n) => dbs.delete(n),
    open: (name) => {
      const r = {};
      later(() => {
        const isNew = !dbs.has(name);
        if (isNew) dbs.set(name, new Map());
        r.result = wrap(dbs.get(name));
        if (isNew) r.onupgradeneeded && r.onupgradeneeded();
        r.onsuccess && r.onsuccess();
      });
      return r;
    }
  };
}

let sync;
let auth;
let idb;
const P = 'rpg_profile_data_profile_default';
const put = (k, v) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
const get = (k) => JSON.parse(localStorage.getItem(k));
const media = () => idb.dbs.get('orbe-media')?.get('files') || new Map();
const seedMedia = (id) => idb.dbs.set('orbe-media', new Map([['files', new Map([[id, new Blob(['som'], { type: 'audio/webm' })]])]]));
const cloudFile = (name) => [...drive.files.values()].find((f) => f.name === name);
const cloudUnits = () => JSON.parse(new TextDecoder().decode(cloudFile('orbe-state.json.gz').data)).units;

/** Um aparelho novo (outro computador): memória vazia, mesma nuvem. */
async function newDevice() {
  account = null;
  vi.resetModules();
  class S extends FakeStorage {}
  vi.stubGlobal('localStorage', new S());
  idb = fakeIdb();
  vi.stubGlobal('indexedDB', idb);
  vi.stubGlobal('window', { localStorage, addEventListener: (n, f) => (listeners[n] = f) });
  vi.stubGlobal('navigator', { userAgent: 'teste', onLine: true });
  sync = await import('./cloudSync.js');
  auth = await import('./cloudAuth.js');
}
const listeners = {};
const connect = async (mode) => {
  const info = await sync.cloudConnect();
  await sync.cloudFirstSync(mode);
  return info;
};
const swap = () => ({ ls: localStorage, idb, sync, auth, account });
const back = (d) => {
  vi.stubGlobal('localStorage', d.ls);
  window.localStorage = d.ls;
  vi.stubGlobal('indexedDB', d.idb);
  ({ idb, sync, auth, account } = d);
};
const starter = { nickname: 'Seu Nick', extraXp: 0, diamonds: 1, diamondLog: [], skills: [{ id: 'skill_java', level: 0 }] };

// o envio automático (4 s depois de mexer) de um teste não pode cair no meio do seguinte
const realTimeout = globalThis.setTimeout;
vi.stubGlobal('setTimeout', (fn, ms, ...a) => (ms >= 1400 ? 0 : realTimeout(fn, ms, ...a)));

beforeEach(async () => {
  drive.files.clear();
  drive.failRead = null;
  drive.log = [];
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  await newDevice();
});

describe('arquivos dos flashcards', () => {
  it('download que falha NÃO apaga da nuvem e é tentado de novo', async () => {
    seedMedia('md_1');
    put(P, { nickname: 'Ana', diamonds: 9 });
    await connect('merge');
    const pc1 = swap();
    await newDevice();
    drive.failRead = (n) => n.startsWith('blob-');
    await connect('merge');
    expect(sync.cloudStatus().retry).toBe(1);
    await sync.syncNow({ apply: true });
    expect(cloudFile('blob-md_1')).toBeTruthy();
    expect(cloudUnits()['mb:md_1'].d).toBeUndefined();
    drive.failRead = null;
    await sync.syncNow({ apply: true });
    expect(media().has('md_1')).toBe(true);
    expect(sync.cloudStatus().retry).toBe(0);
    back(pc1);
    await sync.syncNow({ apply: true });
    expect(media().has('md_1')).toBe(true);
  });
  it('sumiu daqui sem você apagar: volta da nuvem', async () => {
    seedMedia('md_1');
    await connect('merge');
    media().clear();
    await sync.syncNow({ apply: true });
    expect(media().has('md_1')).toBe(true);
  });
  it('apagado por você: sai dos outros aparelhos', async () => {
    seedMedia('md_1');
    await connect('merge');
    const pc1 = swap();
    await newDevice();
    await connect('merge');
    expect(media().has('md_1')).toBe(true);
    media().clear();
    put('orbe-sync-media-del', { md_1: 1 });
    await sync.syncNow({ apply: true });
    expect(cloudUnits()['mb:md_1'].d).toBe(1);
    expect(localStorage.getItem('orbe-sync-media-del')).toBe(null);
    back(pc1);
    await sync.syncNow({ apply: true });
    expect(media().has('md_1')).toBe(false);
  });
  it('a nuvem perdeu o arquivo, mas este aparelho tem: envia de novo', async () => {
    seedMedia('md_1');
    await connect('merge');
    drive.files.delete(cloudFile('blob-md_1').id);
    await sync.syncNow({ apply: true });
    expect(cloudFile('blob-md_1')).toBeTruthy();
  });
});

describe('primeira conexão', () => {
  const real = { nickname: 'Ana', extraXp: 98000, diamonds: 5000, diamondLog: [{ id: 'd1' }], skills: [{ id: 's1', level: 9 }] };
  beforeEach(async () => {
    put(P, real);
    put('neuronios-v1__profile_default', { notes: [{ id: 'n1', title: 'da nuvem' }] });
    await connect('merge');
    await newDevice();
  });
  it('aparelho novo + "Juntar": a nuvem vence, sem misturar os exemplos', async () => {
    sync.installCloudSync();
    put(P, starter);
    put('neuronios-v1__profile_default', { notes: [{ id: 'x1', title: 'Bem-vindo' }] });
    const info = await connect('merge');
    expect(info.remoteInfo).toContain('5000 diamantes');
    expect(info.localInfo).toContain('1 diamantes');
    expect(get(P)).toEqual(real);
    expect(get('neuronios-v1__profile_default').notes.map((n) => n.id)).toEqual(['n1']);
    expect(JSON.parse(cloudUnits()[`lf:${P}\u0001diamonds`].v)).toBe(5000);
  });
  it('aparelho já usado + "Juntar": as listas somam e a nuvem vence o resto', async () => {
    put(P, { ...starter, nickname: 'Notebook', diamonds: 70, diamondLog: [{ id: 'd2' }] });
    put('neuronios-v1__profile_default', { notes: [{ id: 'n2', title: 'só daqui' }] });
    await connect('merge');
    expect(get(P).nickname).toBe('Ana');
    expect(get(P).diamonds).toBe(5000);
    expect(get('neuronios-v1__profile_default').notes.map((n) => n.id).sort()).toEqual(['n1', 'n2']);
  });
  it('com a pergunta na tela, nada é gravado na nuvem', async () => {
    drive.log = [];
    put(P, starter);
    await sync.cloudConnect();
    expect(auth.cloudAccount()).toBe(null);
    put(P, { ...starter, diamonds: 2 });
    await sync.syncNow();
    expect(drive.log).toEqual([]);
    await sync.cloudFirstSync('cloud');
    expect(get(P)).toEqual(real);
  });
  it('a internet cai no meio: a escolha continua valendo na próxima', async () => {
    put(P, starter);
    await sync.cloudConnect();
    drive.failRead = (n) => n.startsWith('orbe-state');
    await sync.cloudFirstSync('merge').catch(() => {});
    drive.failRead = null;
    await sync.syncNow({ apply: true });
    expect(get(P).diamonds).toBe(5000);
  });
  it('"Mandar este aparelho" guarda antes uma cópia de como a nuvem estava', async () => {
    put(P, starter);
    await connect('device');
    expect(get(P).diamonds).toBe(1);
    const antes = (await sync.listCloudSnapshots()).find((s) => s.before);
    expect(JSON.parse(new TextDecoder().decode(drive.files.get(antes.id).data)).units[`lf:${P}\u0001diamonds`].v).toBe('5000');
  });
});

describe('dois aparelhos ligados', () => {
  it('lista solta mudada nos dois lados: junta os itens', async () => {
    put('lista', [{ id: 'a', t: 'um' }]);
    await connect('merge');
    const pc1 = swap();
    await newDevice();
    await connect('merge');
    put('lista', [{ id: 'a', t: 'um' }, { id: 'c', t: 'do pc2' }]);
    await sync.syncNow({ apply: true });
    back(pc1);
    put('lista', [{ id: 'a', t: 'um' }, { id: 'b', t: 'do pc1' }]);
    await sync.syncNow({ apply: true });
    expect(get('lista').map((x) => x.id).sort()).toEqual(['a', 'b', 'c']);
  });
  it('"Atualizar" durante outra sincronização não é ignorado', async () => {
    put('k', 'um');
    await connect('merge');
    const pc1 = swap();
    await newDevice();
    await connect('merge');
    put('k', 'dois');
    await sync.syncNow();
    back(pc1);
    const auto = sync.syncNow();
    await sync.syncNow({ apply: true });
    await auto;
    expect(localStorage.getItem('k')).toBe('dois');
  });
  it('dado que estragou aqui volta da nuvem, mesmo com o inicial já gravado', async () => {
    put(P, { nickname: 'Ana', diamonds: 5000 });
    await connect('merge');
    put(P, { nickname: 'Seu Nick', diamonds: 1 });
    put('orbe-sync-recover', [P]);
    await sync.syncNow({ apply: true });
    expect(get(P)).toEqual({ nickname: 'Ana', diamonds: 5000 });
    expect(localStorage.getItem('orbe-sync-recover')).toBe(null);
  });
  it('mudança feita numa janela solta conta como mudança daqui', async () => {
    sync.installCloudSync();
    localStorage.m.set('nota', 'texto'); // a guarda aplica sem passar pelo setItem
    listeners['orbe-remote-change']({ detail: { key: 'nota' } });
    await new Promise((r) => setTimeout(r, 900));
    expect(get('orbe-sync-mtime').nota).toBeGreaterThan(0);
  });
  it('gravar o mesmo valor não conta como mudança', async () => {
    put('k', 'um');
    sync.installCloudSync();
    put('k', 'um');
    await new Promise((r) => setTimeout(r, 900));
    expect(localStorage.getItem('orbe-sync-mtime')).toBe(null);
  });
});

describe('relógio errado', () => {
  const HOUR = 36e5;
  const skew = (ms) => vi.spyOn(Date, 'now').mockImplementation(() => realNow() + ms);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  afterEach(() => vi.restoreAllMocks());
  // o PC1 muda primeiro; o PC2, depois: tem que valer o do PC2, com qualquer relógio
  const run = async (skew1, skew2) => {
    skew(skew1);
    sync.installCloudSync();
    put('k', 'um');
    await connect('merge');
    const pc1 = swap();
    skew(skew2);
    await newDevice();
    sync.installCloudSync();
    await connect('merge');
    const mid = swap();
    skew(skew1);
    back(pc1);
    put('k', 'primeiro');
    await sync.syncNow({ apply: true });
    await wait(20);
    const pc1b = swap();
    skew(skew2);
    back(mid);
    put('k', 'depois');
    await sync.syncNow({ apply: true });
    expect(localStorage.getItem('k')).toBe('depois');
    skew(skew1);
    back(pc1b);
    await sync.syncNow({ apply: true });
    expect(localStorage.getItem('k')).toBe('depois');
  };
  it('o que mudou antes está com o relógio adiantado 5 h', () => run(5 * HOUR, 0));
  it('o que mudou depois está com o relógio atrasado 5 h', () => run(0, -5 * HOUR));
  it('hora no futuro que uma versão antiga deixou na nuvem não vence para sempre', async () => {
    sync.installCloudSync();
    put('k', 'um');
    await connect('merge');
    const f = cloudFile('orbe-state.json.gz');
    const st = JSON.parse(new TextDecoder().decode(f.data));
    Object.assign(st.units['ls:k'], { h: 'outro', v: 'futuro', t: realNow() + 48 * HOUR });
    Object.assign(drive.files.get(f.id), { data: new TextEncoder().encode(JSON.stringify(st)), version: 'x1', modifiedTime: new Date(realNow()).toISOString() });
    await wait(20);
    put('k', 'novo');
    await sync.syncNow({ apply: true });
    expect(localStorage.getItem('k')).toBe('novo');
  });
});

describe('Santuário nos dois aparelhos', () => {
  const G = 'eu-sou-arvore-canteiro__profile_default';
  const g0 = { coins: 10, inv: ['trigo'], chest: {}, tickets: 100, tiles: [0], apples: [0] };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const play = async (pc1Change, pc2Change) => {
    sync.installCloudSync();
    put(G, g0);
    await connect('merge');
    const pc1 = swap();
    await newDevice();
    sync.installCloudSync();
    await connect('merge');
    expect(get(G)).toEqual(g0);
    put(G, { ...g0, ...pc2Change });
    await sync.syncNow({ apply: true });
    await wait(20);
    const pc2 = swap();
    back(pc1);
    put(G, { ...g0, ...pc1Change });
    await sync.syncNow({ apply: true });
    const a = get(G);
    back(pc2);
    await sync.syncNow({ apply: true });
    expect(get(G)).toEqual(a);
    return a;
  };
  it('vender aqui e comprar lá não mistura moedas de um com a bolsa do outro', async () => {
    const out = await play({ coins: 5, chest: { semente: 1 } }, { coins: 17, inv: [] });
    expect(out).toEqual({ ...g0, coins: 5, chest: { semente: 1 } });
  });
  it('quem jogou vence quem só deixou o Santuário aberto (mesmo aberto por último)', async () => {
    const out = await play({ apples: [1], tiles: [9] }, { coins: 17, inv: [] });
    expect(out).toEqual({ ...g0, coins: 17, inv: [] });
  });
  it('tickets: soma os ganhos num aparelho e os gastos no outro', async () => {
    const out = await play({ tickets: 101 }, { tickets: 0, coins: 20 });
    expect(out).toEqual({ ...g0, tickets: 1, coins: 20 });
  });
});
