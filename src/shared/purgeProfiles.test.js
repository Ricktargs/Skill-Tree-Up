import { beforeEach, describe, expect, it } from 'vitest';
import { markDeletedProfile, purgeDeletedProfiles } from './purgeProfiles.js';

beforeEach(() => {
  const m = new Map();
  globalThis.localStorage = {
    get length() {
      return m.size;
    },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k)
  };
  const s = (k, v) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  s('rpg_active_profile_id', 'p1');
  s('rpg_profiles_list', [{ id: 'p1' }, { id: 'p1x' }]);
  ['p1', 'p1x', 'p2'].forEach((p) => {
    s(`neuronios-v1__${p}`, p);
    s(`rpg_profile_data_${p}`, p);
  });
  s('neuronios-v1', 'antigo');
  s('neuronios-v1__claimed_by', 'p2');
  s('rpg_language_v1', 'pt');
});
const keys = () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).sort();

describe('perfis excluídos', () => {
  it('apaga só o que é do perfil excluído, inclusive os dados antigos que eram dele', () => {
    markDeletedProfile('p2');
    expect(purgeDeletedProfiles()).toEqual(['p2']);
    expect(keys()).toEqual(['neuronios-v1__claimed_by', 'neuronios-v1__p1', 'neuronios-v1__p1x', 'rpg_active_profile_id', 'rpg_language_v1', 'rpg_profile_data_p1', 'rpg_profile_data_p1x', 'rpg_profiles_list']);
  });
  it('perfil que voltou com Ctrl+Z fica inteiro', () => {
    const before = keys();
    markDeletedProfile('p1x');
    expect(purgeDeletedProfiles()).toEqual([]);
    expect(keys()).toEqual(before);
  });
  it('sem marca, ou com a lista ilegível, não apaga nada', () => {
    const before = keys();
    expect(purgeDeletedProfiles()).toEqual([]);
    expect(keys()).toEqual(before);
    markDeletedProfile('p2');
    localStorage.setItem('rpg_profiles_list', '{estragado');
    expect(purgeDeletedProfiles()).toEqual([]);
    expect(localStorage.getItem('neuronios-v1__p2')).toBe('p2');
  });
});
