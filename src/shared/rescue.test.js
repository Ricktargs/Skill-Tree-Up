import { describe, expect, it } from 'vitest';
import { BROKEN_PREFIX, RECOVER_KEY, rescueBroken } from './rescue.js';

const store = (o) => {
  const m = new Map(Object.entries(o));
  return { m, get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
};

describe('dados estragados', () => {
  it('guarda o original à parte e tira do lugar', () => {
    const cut = '{"notes":[{"id":"a"';
    const s = store({ 'neuronios-v1__profile_default': cut, tema: '{cortado', 'rpg_hero_v1__profile_1': '{"ok":1}' });
    expect(rescueBroken(s, 7)).toEqual(['neuronios-v1__profile_default']);
    expect(s.getItem(`${BROKEN_PREFIX}7:neuronios-v1__profile_default`)).toBe(cut);
    expect(s.getItem('neuronios-v1__profile_default')).toBe(null);
    expect(s.getItem('tema')).toBe('{cortado');
    expect(rescueBroken(s, 8)).toEqual([]);
  });
  it('refaz a lista de perfis e pede à nuvem', () => {
    const s = store({ rpg_profiles_list: '[{"id"', rpg_profile_data_profile_1: '{"nickname":"Ana"}', 'orbe-cloud-v1': '{}' });
    rescueBroken(s, 1);
    expect(JSON.parse(s.getItem('rpg_profiles_list'))[0]).toMatchObject({ id: 'profile_1', name: 'Ana' });
    expect(JSON.parse(s.getItem(RECOVER_KEY))).toEqual(['rpg_profiles_list']);
  });
  it('sem espaço para a cópia: não mexe no original', () => {
    const s = store({ rpg_profile_data_a: '{"x"' });
    s.setItem = () => {
      throw new Error('quota');
    };
    expect(rescueBroken(s)).toEqual([]);
    expect(s.getItem('rpg_profile_data_a')).toBe('{"x"');
  });
});
