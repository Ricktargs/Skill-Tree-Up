import { afterEach, describe, expect, it, vi } from 'vitest';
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

// nomes montados do Santuário ("Semente de cenoura"): traduzidos pela frase + a peça
describe('nomes montados', () => {
  const load = async (lang) => {
    vi.resetModules();
    vi.stubGlobal('localStorage', { getItem: (k) => (k === 'rpg_language_v1' ? lang : null), setItem() {}, removeItem() {} });
    return (await import('./index.jsx')).tx;
  };
  afterEach(() => vi.unstubAllGlobals());
  it('inglês, espanhol e português', async () => {
    const en = await load('en');
    expect(en('Semente de cenoura')).toBe('Carrot seed');
    expect(en('Corante azul')).toBe('Blue dye');
    expect(en('Falar com Rubi')).toBe('Talk to Rubi');
    expect(en('Texto que não existe')).toBe('Texto que não existe');
    const es = await load('es');
    expect(es('Semente de cenoura')).toBe('Semilla de zanahoria');
    const it = await load('it');
    expect(it('Semente de cenoura')).toBe('Carrot seed'); // sem tradução própria: inglês
    const pt = await load('pt');
    expect(pt('Semente de cenoura')).toBe('Semente de cenoura');
  });
});
