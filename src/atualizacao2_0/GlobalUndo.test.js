import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let undo;
let on;
const K = 'neuronios-v1__p';
const put = (k, v) => (localStorage.setItem(k, JSON.stringify(v)), vi.advanceTimersByTime(1000));
const get = (k) => JSON.parse(localStorage.getItem(k));

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  on = {};
  class S {
    m = new Map();
    getItem(k) {
      return this.m.get(k) ?? null;
    }
    setItem(k, v) {
      this.m.set(k, String(v));
    }
    removeItem(k) {
      this.m.delete(k);
    }
  }
  vi.stubGlobal('localStorage', new S());
  vi.stubGlobal('window', { localStorage, addEventListener: (n, f) => (on[n] = f), dispatchEvent: () => {} });
  undo = await import('./GlobalUndo.js');
  undo.installGlobalUndo();
  vi.advanceTimersByTime(3000);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('mexer no Kanban é uma ação: desfaz só ela, sem levar o resto', () => {
  put(K, { notes: [{ id: 'n', title: 'a' }], boards: [] });
  put(K, { notes: [{ id: 'n', title: 'b' }], boards: [] });
  put(K, { notes: [{ id: 'n', title: 'b' }], boards: [{ id: 'q' }] });
  undo.globalUndo();
  expect(get(K)).toEqual({ notes: [{ id: 'n', title: 'b' }], boards: [] });
  undo.globalRedo();
  expect(get(K).boards).toEqual([{ id: 'q' }]);
});
it('refazer devolve também o que não conta como ação (posição no mapa)', () => {
  put(K, { notes: [{ id: 'n', title: 'a', x: 1 }] });
  put(K, { notes: [{ id: 'n', title: 'b', x: 1 }] });
  put(K, { notes: [{ id: 'n', title: 'b', x: 50 }] });
  undo.globalUndo();
  vi.advanceTimersByTime(1000);
  undo.globalRedo();
  expect(get(K).notes[0]).toEqual({ id: 'n', title: 'b', x: 50 });
});
it('outra janela escreveu na mesma chave: o Ctrl+Z daqui não apaga o que ela fez', () => {
  put('outra', 1);
  put(K, { notes: [{ id: 'n', title: 'a' }] });
  put(K, { notes: [{ id: 'n', title: 'b' }] });
  localStorage.m.set(K, JSON.stringify({ notes: [{ id: 'n', title: 'b' }, { id: 'nova' }] }));
  on['orbe-remote-change']({ detail: { key: K } });
  undo.globalUndo(); // desfaz a ação de antes, em outra chave
  expect(get(K).notes.length).toBe(2);
  expect(localStorage.getItem('outra')).toBe(null);
  expect(undo.globalUndo()).toBe(false);
});
