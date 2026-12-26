import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sanctuarySkins } from './skinsList.js';

const DIR = 'public/skins/_originais/';

describe('texturas do Santuário na pasta', () => {
  it('toda textura trocável tem o original em _originais', () => {
    expect(sanctuarySkins().filter((p) => !existsSync(DIR + p))).toEqual([]);
  });
  it('os caminhos não se repetem e nenhum tem nome quebrado', () => {
    const list = sanctuarySkins();
    expect(list.filter((p, i) => list.indexOf(p) !== i || /undefined|null/.test(p))).toEqual([]);
  });
  it('os originais são PNG de verdade e não estão vazios', () => {
    for (const p of sanctuarySkins()) {
      const b = readFileSync(DIR + p);
      expect(b.subarray(1, 4).toString(), p).toBe('PNG');
      expect(b.length, p).toBeGreaterThan(70);
    }
  });
});
