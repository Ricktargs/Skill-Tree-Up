import { describe, expect, it } from 'vitest';
import { DEFAULT_HERO, HERO_CLASSES, RACES, SKILLS, addChar, charName, currentChar, getLook, heroAs, moldOf, normalizeHero, patchChar, readyChars, removeChar, weaponOf, raceName, skillName } from './HeroModels.js';

describe('personagens criados', () => {
  it('toda raça tem todas as habilidades, cada uma com o seu molde', () => {
    const ids = RACES.flatMap((r) => SKILLS.map((s) => moldOf(r.id, s.id).id));
    expect(new Set(ids).size).toBe(12);
    expect(HERO_CLASSES).toHaveLength(12);
    expect([moldOf('elf', 'mage'), moldOf('miner', 'warrior'), moldOf('fairy', 'archer')].map((c) => weaponOf(c.id))).toEqual(['elf', 'miner', 'archer']);
    expect(moldOf('fairy', 'archer').name).toBe('Fada arqueira');
  });

  it('os dados de antes viram personagens: o que estava em uso, os personalizados e os desenhados', () => {
    const px = { '1,1': '#ffffff' };
    const h = normalizeHero({ cls: 'custom:x1', looks2d: { elf: { hair: '#111111' }, archer: {} }, pixelOverrides: { warrior: px }, customs: [{ id: 'x1', name: 'Zé', pixels: px }], stats: { elf: { atk: 2 } } });
    expect(h.chars.map((c) => [c.id, c.cls])).toEqual([['m-warrior', 'warrior'], ['m-elf', 'elf'], ['x1', 'warrior']]);
    expect(charName(currentChar(h))).toBe('Zé');
    expect(charName(h.chars[0])).toBe(raceName(h.chars[0]));
    expect(h.pixelOverrides.warrior).toBe(px);
    expect(getLook(heroAs(h, 'm-elf')).hair).toBe('#111111');
    expect(h.stats.elf.atk).toBe(2);
    expect(normalizeHero(h)).toEqual(h);
    expect(normalizeHero(JSON.parse(JSON.stringify(h)))).toEqual(h);
    expect(normalizeHero(DEFAULT_HERO).chars.map((c) => c.cls)).toEqual(['wizard']);
    expect(normalizeHero(null).cls).toBe('wizard');
  });

  it('cada raça que falta aparece pronta, com a arma de sempre', () => {
    const list = readyChars(normalizeHero({ cls: 'archer' }));
    expect(list.map((c) => [raceName(c), skillName(c), weaponOf(c.cls)])).toEqual([['Elfa', 'Maga', 'elf'], ['Mineiro', 'Guerreiro', 'miner'], ['Fada', 'Maga', 'fairy']]);
    expect(readyChars(addChar(normalizeHero({ cls: 'archer' }), { cls: 'fairy', g: 'f' }))).toHaveLength(2);
  });

  it('o mineiro criado como mago sem querer volta a guerreiro; com nome, fica', () => {
    const id = `c${(1798620000000).toString(36)}abc`;
    const of = (c) => normalizeHero({ chars: [{ id, cls: 'miner-mage', ...c }], cur: id }).cls;
    expect([of({}), of({ name: 'Zé' }), of({ id: `c${(1798640000000).toString(36)}abc` })]).toEqual(['miner', 'miner-mage', 'miner-mage']);
  });

  it('a aparência vale para as 3 habilidades da raça e cada raça lembra a sua', () => {
    let h = normalizeHero({ cls: 'elf', looks2d: { elf: { hair: '#111111' } } });
    h = patchChar(h, { cls: 'elf-archer' });
    expect(getLook(h).hair).toBe('#111111');
    h = patchChar(h, { cls: 'fairy' });
    expect(getLook(h).hair).toBe('#f9a8d4');
    expect(getLook(patchChar(h, { cls: 'elf' })).hair).toBe('#111111');
  });

  it('trocar o gênero troca o molde e o nome; o desenho à mão fica no molde em que foi feito', () => {
    let h = normalizeHero({ cls: 'wizard' });
    h = patchChar(h, { px: { wizard: { '1,1': '#ffffff' } } });
    expect(h.pixelOverrides.wizard).toBeTruthy();
    h = patchChar(h, { g: 'f' });
    expect([raceName(currentChar(h)), skillName(currentChar(h)), getLook(h).beard, getLook(h).hat]).toEqual(['Humana', 'Maga', 'nenhuma', 'chapeu-mago']);
    expect(h.pixelOverrides).toEqual({});
    h = patchChar(h, { looks: { 'human-f': { hair: '#111111' } }, cls: 'archer' });
    expect(getLook(h).hair).toBe('#111111');
    h = patchChar(h, { cls: 'wizard', g: 'm' });
    expect([getLook(h).hair, Boolean(h.pixelOverrides.wizard)]).toEqual(['#e5e7eb', true]);
    expect(raceName({ cls: 'elf', g: 'm' })).toBe('Elfo');
    expect(normalizeHero({ cls: 'elf', g: 'm' }).g).toBe('m');
  });

  it('criar entra em uso; apagar passa para o vizinho e nunca deixa vazio', () => {
    let h = addChar(normalizeHero(DEFAULT_HERO), { id: 'n1', cls: 'elf-warrior', g: 'm' });
    expect([h.cur, h.cls, h.g]).toEqual(['n1', 'elf-warrior', 'm']);
    h = removeChar(h, 'n1');
    expect(h.cur).toBe('m-wizard');
    expect(removeChar(h, 'm-wizard').chars).toHaveLength(1);
  });
});
