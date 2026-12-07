import { describe, expect, it } from 'vitest';
import { decideUnit, isIdListValue, mergeIdList } from './cloudMerge.js';

const U = (h, t = 1, v = h) => ({ h, t, v });

describe('decideUnit', () => {
  it('igual dos dois lados: nada', () => expect(decideUnit({ L: U('a'), B: ['x', 0], R: U('a') })).toBe('same'));
  it('só mudou aqui: envia', () => expect(decideUnit({ L: U('b'), B: ['a', 0], R: U('a') })).toBe('out'));
  it('só mudou lá: traz', () => expect(decideUnit({ L: U('a'), B: ['a', 0], R: U('b') })).toBe('in'));
  it('novo aqui: envia', () => expect(decideUnit({ L: U('a'), B: undefined, R: undefined })).toBe('out'));
  it('novo lá: traz', () => expect(decideUnit({ L: undefined, B: undefined, R: U('a') })).toBe('in'));
  it('apagado aqui: envia a lápide', () => expect(decideUnit({ L: undefined, B: ['a', 0], R: U('a') })).toBe('out'));
  it('apagado lá: traz (apaga aqui)', () => expect(decideUnit({ L: U('a'), B: ['a', 0], R: { d: 1, t: 5 } })).toBe('in'));
  it('mudou nos dois: vence o mais novo', () => {
    expect(decideUnit({ L: U('b', 10), B: ['a', 0], R: U('c', 5) })).toBe('out');
    expect(decideUnit({ L: U('b', 5), B: ['a', 0], R: U('c', 10) })).toBe('in');
  });
  it('1ª conexão (sem data aqui): a nuvem vence o conflito', () => expect(decideUnit({ L: U('b', 0), B: undefined, R: U('c', 5) })).toBe('in'));
  it('modos cloud/device', () => {
    expect(decideUnit({ L: U('b'), B: undefined, R: U('c'), mode: 'cloud' })).toBe('in');
    expect(decideUnit({ L: U('b'), B: undefined, R: U('c'), mode: 'device' })).toBe('out');
  });
  it('lista com id mudada dos dois lados: junta', () => {
    const base = JSON.stringify([{ id: 'a', n: 1 }, { id: 'b', n: 1 }]);
    const l = JSON.stringify([{ id: 'a', n: 2 }, { id: 'b', n: 1 }]);
    const r = JSON.stringify([{ id: 'a', n: 1 }, { id: 'b', n: 3 }]);
    const d = decideUnit({ L: U('l', 5, l), B: ['b', 0], R: U('r', 6, r), baseVal: base });
    expect(JSON.parse(d.merged)).toEqual([{ id: 'a', n: 2 }, { id: 'b', n: 3 }]);
  });
});

describe('mergeIdList', () => {
  const S = (a) => JSON.stringify(a);
  it('adições dos dois lados ficam', () => {
    const m = JSON.parse(mergeIdList(S([{ id: 1 }]), S([{ id: 1 }, { id: 2 }]), S([{ id: 1 }, { id: 3 }])));
    expect(m.map((x) => x.id).sort()).toEqual([1, 2, 3]);
  });
  it('apagado de um lado sem mexer no outro: sai', () => {
    const m = JSON.parse(mergeIdList(S([{ id: 1 }, { id: 2 }]), S([{ id: 1 }]), S([{ id: 1 }, { id: 2 }])));
    expect(m).toEqual([{ id: 1 }]);
  });
  it('apagado de um lado e editado no outro: fica (não perde dado)', () => {
    const m = JSON.parse(mergeIdList(S([{ id: 1, n: 1 }]), S([]), S([{ id: 1, n: 2 }])));
    expect(m).toEqual([{ id: 1, n: 2 }]);
  });
  it('mesmo item mudado nos dois: vence o mais novo', () => {
    const b = S([{ id: 1, n: 0 }]);
    expect(JSON.parse(mergeIdList(b, S([{ id: 1, n: 1 }]), S([{ id: 1, n: 2 }]), 10, 5))).toEqual([{ id: 1, n: 1 }]);
    expect(JSON.parse(mergeIdList(b, S([{ id: 1, n: 1 }]), S([{ id: 1, n: 2 }]), 5, 10))).toEqual([{ id: 1, n: 2 }]);
  });
  it('mantém a ordem nova de quem reordenou', () => {
    const b = S([{ id: 1 }, { id: 2 }, { id: 3 }]);
    const m = JSON.parse(mergeIdList(b, S([{ id: 3 }, { id: 1 }, { id: 2 }]), b));
    expect(m.map((x) => x.id)).toEqual([3, 1, 2]);
  });
  it('isIdListValue', () => {
    expect(isIdListValue(S([{ id: 'a', x: 1 }, { id: 'b', x: 2 }]))).toBe(true);
    expect(isIdListValue(S([1, 2, 3, 4, 5, 6, 7, 8]))).toBe(false);
    expect(isIdListValue(S({ id: 'a', long: 'xxxxxxxxxxxxxxx' }))).toBe(false);
  });
});
