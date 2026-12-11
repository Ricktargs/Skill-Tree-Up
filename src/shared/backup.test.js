// =========================================================
// 💾 Testes do backup: gerar o arquivo, ler de volta e restaurar
// (com um localStorage de mentira, em memória)
// =========================================================
import { beforeEach, describe, expect, it } from 'vitest';

// localStorage em memória (cada teste ganha um novo, com o próprio "protótipo")
function fakeStorage(limit = Infinity) {
  class MemStorage {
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
      const used = [...this.m.entries()].reduce((n, [a, b]) => (a === k ? n : n + a.length + b.length), 0);
      if (used + k.length + String(v).length > limit) {
        const e = new Error('quota');
        e.name = 'QuotaExceededError';
        throw e;
      }
      this.m.set(k, String(v));
    }
    removeItem(k) {
      this.m.delete(k);
    }
    clear() {
      this.m.clear();
    }
  }
  return new MemStorage();
}
const install = (limit) => {
  const ls = fakeStorage(limit);
  globalThis.localStorage = ls;
  globalThis.window = { localStorage: ls, dispatchEvent: () => true, addEventListener: () => {}, removeEventListener: () => {} };
  return ls;
};

const load = async () => {
  // módulo novo a cada teste (o "congelar" depois de restaurar é por página)
  const v = Date.now() + Math.random();
  const ps = await import(/* @vite-ignore */ `../atualizacao2_0/ProfileStorage.js?t=${v}`);
  return ps;
};

describe('arquivo de backup', () => {
  beforeEach(() => install());

  it('não leva o login do Google nem o controle da nuvem', async () => {
    const { collectBackupStorage } = await load();
    localStorage.setItem('rpg_profile_data_p1', '{"skills":[]}');
    localStorage.setItem('orbe-cloud-v1', '{"connected":true,"email":"x@y.z"}');
    localStorage.setItem('orbe-cloud-token', '{"t":"segredo"}');
    localStorage.setItem('orbe-cloud-refresh', 'segredo2');
    localStorage.setItem('orbe-sync-meta', '{"base":{}}');
    localStorage.setItem('orbe-autobackup-at', '123');
    const all = collectBackupStorage();
    expect(all['rpg_profile_data_p1']).toBe('{"skills":[]}');
    expect(Object.keys(all).some((k) => k.startsWith('orbe-cloud') || k.startsWith('orbe-sync') || k.startsWith('orbe-autobackup'))).toBe(false);
  });

  it('gera o .zip e lê de volta igual (com foto dentro do texto)', async () => {
    const { buildBackupZip, readBackupFile } = await import('./backupFile.js');
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    localStorage.setItem('neuronios-v1__p1', JSON.stringify({ notes: [{ id: 'a', content: `<img src="${png}">` }, { id: 'b', content: `<img src="${png}">` }] }));
    localStorage.setItem('rpg_profile_data_p1', '{"nickname":"Herói","skills":[{"id":"s1","title":"Java"}]}');
    localStorage.setItem('orbe-cloud-token', 'segredo');
    const { blob, stats } = await buildBackupZip({ appVersion: '9.9.9' });
    expect(stats.images).toBe(1); // a mesma foto repetida vai uma vez só
    const parsed = await readBackupFile(new Uint8Array(await blob.arrayBuffer()));
    expect(parsed.manifest.app).toBe('ORBE-G');
    expect(parsed.manifest.appVersion).toBe('9.9.9');
    expect(parsed.fullStorage['rpg_profile_data_p1']).toBe(localStorage.getItem('rpg_profile_data_p1'));
    expect(parsed.fullStorage['neuronios-v1__p1']).toBe(localStorage.getItem('neuronios-v1__p1'));
    expect(parsed.fullStorage['orbe-cloud-token']).toBeUndefined();
  });

  it('recusa arquivo que não é backup do ORBE-G', async () => {
    const { readBackupFile } = await import('./backupFile.js');
    await expect(readBackupFile(new TextEncoder().encode('isto não é json'))).rejects.toThrow('json');
  });
});

describe('restaurar', () => {
  beforeEach(() => install());

  it('troca os dados, mas mantém o login da nuvem deste aparelho e manda a nuvem seguir o backup', async () => {
    const { restoreFullStorage } = await load();
    localStorage.setItem('rpg_profile_data_p1', 'ANTIGO');
    localStorage.setItem('so-existe-aqui', 'x');
    localStorage.setItem('orbe-cloud-v1', '{"connected":true}');
    localStorage.setItem('orbe-cloud-token', 'meu-token');
    localStorage.setItem('orbe-sync-meta', '{"base":{"a":1}}');
    const ok = restoreFullStorage({
      rpg_profile_data_p1: 'DO BACKUP',
      'orbe-cloud-token': 'token-de-outra-pessoa',
      'orbe-sync-meta': '{"base":{}}'
    });
    expect(ok).toBe(true);
    expect(localStorage.getItem('rpg_profile_data_p1')).toBe('DO BACKUP');
    expect(localStorage.getItem('so-existe-aqui')).toBe(null); // o que não estava no backup sai
    expect(localStorage.getItem('orbe-cloud-token')).toBe('meu-token');
    expect(localStorage.getItem('orbe-sync-meta')).toBe('{"base":{"a":1}}');
    expect(localStorage.getItem('orbe-sync-push-device')).toBe('1');
  });

  it('diário de humor: o que foi anotado depois do backup não some', async () => {
    const { restoreFullStorage } = await load();
    const k = 'orbe-mood-log-v1__p1';
    const [x, y, z] = ['09', '10', '11'].map((d) => ({ at: `2026-12-${d}T12:00:00.000Z`, e: d }));
    localStorage.setItem(k, JSON.stringify([x, z]));
    restoreFullStorage({ a: '1', [k]: JSON.stringify([x, y]) });
    expect(JSON.parse(localStorage.getItem(k))).toEqual([x, y, z]);
  });

  it('ranking e histórico dos jogos: restaurar um backup antigo não apaga', async () => {
    const { restoreFullStorage } = await load();
    const at = (n) => ({ at: n, score: n });
    localStorage.setItem('orbe-videogame-best-v2', '{"sky":21,"run":10}');
    localStorage.setItem('orbe-jogo-adedonha-v1__p1', JSON.stringify({ mode: 120, log: [at(95)] }));
    localStorage.setItem('orbe-jogo-palavreando-v1__p1', JSON.stringify({ day: '2026-12-10', guesses: ['NOITE'], history: [at(3), at(2)], stats: { played: 3, won: 3 } }));
    restoreFullStorage({
      'orbe-videogame-best-v2': '{"sky":4,"run":38,"rain":7}',
      'orbe-jogo-palavreando-v1__p1': JSON.stringify({ day: '2026-12-09', guesses: ['LOUSA'], history: [at(1)], stats: { played: 1, won: 1 } })
    });
    const get = (k) => JSON.parse(localStorage.getItem(k));
    expect(get('orbe-videogame-best-v2')).toEqual({ sky: 21, run: 38, rain: 7 });
    expect(get('orbe-jogo-adedonha-v1__p1').log).toEqual([at(95)]);
    expect(get('orbe-jogo-palavreando-v1__p1')).toEqual({ day: '2026-12-10', guesses: ['NOITE'], history: [at(3), at(2), at(1)], stats: { played: 3, won: 3 } });
  });

  it('sem nuvem conectada, não marca envio para a nuvem', async () => {
    const { restoreFullStorage } = await load();
    expect(restoreFullStorage({ a: '1' })).toBe(true);
    expect(localStorage.getItem('orbe-sync-push-device')).toBe(null);
  });

  it('depois de restaurar, o programa aberto não grava por cima até recarregar', async () => {
    const { restoreFullStorage } = await load();
    restoreFullStorage({ rpg_profile_data_p1: 'DO BACKUP' });
    localStorage.setItem('rpg_profile_data_p1', 'SALVAMENTO ATRASADO DA MEMÓRIA');
    localStorage.removeItem('rpg_profile_data_p1');
    localStorage.clear();
    expect(localStorage.getItem('rpg_profile_data_p1')).toBe('DO BACKUP');
  });

  it('se não couber, volta tudo como estava', async () => {
    install(60);
    const { restoreFullStorage, lastRestoreError } = await load();
    localStorage.setItem('meu', 'dado');
    const ok = restoreFullStorage({ grande: 'x'.repeat(200) });
    expect(ok).toBe(false);
    expect(localStorage.getItem('meu')).toBe('dado');
    expect(localStorage.getItem('grande')).toBe(null);
    const mod = await import(/* @vite-ignore */ '../atualizacao2_0/ProfileStorage.js');
    expect(mod.lastRestoreError ?? lastRestoreError).toBeDefined();
  });

  it('arquivo vazio ou estranho não apaga nada', async () => {
    const { restoreFullStorage } = await load();
    localStorage.setItem('meu', 'dado');
    expect(restoreFullStorage(null)).toBe(false);
    expect(restoreFullStorage({})).toBe(false);
    expect(restoreFullStorage({ 'orbe-cloud-token': 'só coisa do aparelho' })).toBe(false);
    expect(localStorage.getItem('meu')).toBe('dado');
  });
});

describe('vigia do espaço', () => {
  it('avisa quando o espaço acaba (e o erro continua chegando para quem gravou)', async () => {
    const ls = install(50);
    const events = [];
    window.dispatchEvent = (e) => events.push(e.detail);
    globalThis.CustomEvent = class {
      constructor(type, o) {
        this.type = type;
        this.detail = o && o.detail;
      }
    };
    const { installStorageGuard, isQuotaError } = await import(/* @vite-ignore */ `./storageGuard.js?t=${Date.now()}`);
    installStorageGuard();
    expect(() => ls.setItem('k', 'x'.repeat(100))).toThrow();
    expect(events).toEqual([{ kind: 'full', pct: 100 }]);
    expect(isQuotaError({ name: 'QuotaExceededError' })).toBe(true);
    expect(isQuotaError(new Error('outra coisa'))).toBe(false);
  });
});
