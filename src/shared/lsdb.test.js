// =========================================================
// 🗄️ Testes da guarda sem limite (IndexedDB + cópia no localStorage)
// =========================================================
import { describe, expect, it } from 'vitest';
import { SENTINEL, createStore, pickInitial } from './lsdb.js';

const M = (o) => new Map(Object.entries(o));

describe('qual cópia vale ao abrir', () => {
  it('primeira vez: o que está no localStorage', () => {
    const r = pickInitial(null, M({ a: '1', b: '2' }), null);
    expect(r.from).toBe('ls');
    expect(Object.fromEntries(r.data)).toEqual({ a: '1', b: '2' });
  });
  it('as duas iguais (com a marca de cópia completa): IndexedDB', () => {
    const r = pickInitial(M({ a: '1' }), M({ a: '1', [SENTINEL]: '1' }), { mirrorOk: true });
    expect(r.from).toBe('idb');
  });
  it('cópia completa mas diferente (voltou para uma versão antiga e mexeu): vale o localStorage', () => {
    const r = pickInitial(M({ a: '1' }), M({ a: 'mudou', [SENTINEL]: '1' }), { mirrorOk: true });
    expect(r.from).toBe('ls');
    expect(r.data.get('a')).toBe('mudou');
    expect(r.data.has(SENTINEL)).toBe(false);
  });
  it('a cópia tinha enchido: vale o IndexedDB, mesmo diferente', () => {
    const r = pickInitial(M({ a: '1', grande: 'x' }), M({ a: '1' }), { mirrorOk: false });
    expect(r.from).toBe('idb');
    expect(r.data.get('grande')).toBe('x');
  });
  it('localStorage vazio/sem a marca (fechou bem na hora em que a cópia foi limpa): NÃO perde nada', () => {
    const r = pickInitial(M({ a: '1', b: '2' }), M({}), { mirrorOk: true });
    expect(r.from).toBe('idb');
    expect(r.data.size).toBe(2);
  });
});

function setup({ initial = {}, mirrorFails = false, startMirror = true } = {}) {
  const saved = new Map(Object.entries(initial));
  const mirror = new Map(Object.entries(initial));
  const sent = [];
  const store = createStore({
    initial: new Map(Object.entries(initial)),
    delay: 0,
    mirrorOk: startMirror,
    persist: async (batch, ok) => {
      batch.forEach((v, k) => (v === null ? saved.delete(k) : saved.set(k, v)));
      saved.set('__mirrorOk', String(ok));
    },
    mirror: {
      set: (k, v) => {
        if (mirrorFails && v.length > 5) {
          const e = new Error('quota');
          e.name = 'QuotaExceededError';
          throw e;
        }
        mirror.set(k, v);
      },
      remove: (k) => mirror.delete(k),
      clear: () => mirror.clear(),
      wipe: () => mirror.clear()
    },
    broadcast: (m) => sent.push(m)
  });
  return { store, saved, mirror, sent };
}

describe('guarda', () => {
  it('lê e grava como o localStorage (e salva no IndexedDB)', async () => {
    const { store, saved, mirror } = setup({ initial: { a: '1' } });
    expect(store.getItem('a')).toBe('1');
    expect(store.getItem('nada')).toBe(null);
    store.setItem('b', 2);
    store.removeItem('a');
    expect(store.getItem('b')).toBe('2');
    expect(store.length).toBe(1);
    expect(store.key(0)).toBe('b');
    await store.flush();
    expect(saved.get('b')).toBe('2');
    expect(saved.has('a')).toBe(false);
    expect(mirror.get('b')).toBe('2');
  });

  it('sem limite: quando a cópia no localStorage enche, os dados continuam salvos no IndexedDB', async () => {
    const { store, saved, mirror } = setup({ initial: { a: '1' }, mirrorFails: true });
    store.setItem('grande', 'x'.repeat(100));
    expect(store.getItem('grande')).toBe('x'.repeat(100));
    expect(store.isMirrorOk()).toBe(false);
    expect(mirror.size).toBe(0); // cópia pela metade foi descartada
    await store.flush();
    expect(saved.get('grande')).toBe('x'.repeat(100));
    expect(saved.get('a')).toBe('1');
    expect(saved.get('__mirrorOk')).toBe('false'); // na próxima abertura vale o IndexedDB
  });

  it('cópia que já tinha enchido antes: nem tenta mais', () => {
    const { store, mirror } = setup({ initial: {}, startMirror: false });
    store.setItem('a', '1');
    expect(mirror.size).toBe(0);
  });

  it('avisa as outras janelas e recebe as mudanças delas', () => {
    const { store, sent } = setup({ initial: {} });
    store.setItem('a', '1');
    expect(sent).toEqual([{ t: 's', k: 'a', v: '1' }]);
    store.applyRemote({ t: 's', k: 'b', v: 'de lá' });
    expect(store.getItem('b')).toBe('de lá');
    store.applyRemote({ t: 'c' });
    expect(store.length).toBe(0);
  });

  it('limpar tudo (restaurar backup) apaga no IndexedDB também', async () => {
    const { store, saved } = setup({ initial: { a: '1', b: '2' } });
    store.clear();
    store.setItem('c', '3');
    await store.flush();
    expect([...saved.keys()].filter((k) => k !== '__mirrorOk')).toEqual(['c']);
  });
});

describe('quando o IndexedDB recusa a gravação', () => {
  it('tenta de novo sozinho, avisa na 3ª falha e grava quando volta', async () => {
    let broken = true;
    let warned = 0;
    const saved = new Map();
    const store = createStore({
      initial: new Map(),
      delay: 0,
      retry: [5, 5, 5],
      onFail: () => (warned += 1),
      persist: async (batch) => {
        if (broken) throw new Error('disco');
        batch.forEach((v, k) => saved.set(k, v));
      },
      mirror: { set() {}, remove() {}, clear() {}, wipe() {} }
    });
    store.setItem('a', '1');
    await new Promise((r) => setTimeout(r, 120));
    expect(warned).toBeGreaterThan(0);
    broken = false;
    await new Promise((r) => setTimeout(r, 60));
    expect(saved.get('a')).toBe('1');
  });
});
