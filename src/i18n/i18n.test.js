import { describe, expect, it } from 'vitest';
import en from './en.js';
import es from './es.js';
import itl from './it.js';
import ja from './ja.js';
import zh from './zh-CN.js';

const vars = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
describe('traduções', () => {
  it('as variáveis ({n}, {t}…) são as mesmas do texto em português', () => {
    Object.entries({ en, es, it: itl, ja, zh }).forEach(([lang, dict]) => {
      Object.entries(dict).forEach(([pt, v]) => expect(vars(v), `${lang}: ${pt}`).toBe(vars(pt)));
    });
  });
});
