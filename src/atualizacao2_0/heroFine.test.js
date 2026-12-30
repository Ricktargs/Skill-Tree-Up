import { describe, expect, it } from 'vitest';
import { buildHero2D } from './Hero2D.js';
import { DEFAULT_HERO, getLook, normalizeHero } from './HeroModels.js';
import { crispScale } from './crispScale.js';
import { finePixels } from './heroFine.js';

const cells = buildHero2D('mage', getLook(normalizeHero(DEFAULT_HERO), 'mage'));
const inked = ({ data }) => { let n = 0; for (let i = 3; i < data.length; i += 4) n += data[i] / 255; return n; };
const count = (part) => { let n = 0; cells.forEach((v) => { for (let q = v; q; q = q.under) if (q.part === part) { n += 1; break; } }); return n; };

describe('acabamento do personagem', () => {
  it('todas as partes saem inteiras em qualquer tamanho', () => {
    for (const part of ['head', 'body', 'armL', 'armR', 'legL', 'legR']) for (const n of [1, 2, 3, 4, 5]) {
      const area = inked(finePixels(cells, part, null, n)) / (n * n);
      expect(area, `${part} ${n}`).toBeGreaterThan(count(part) * 0.93);
    }
  });
  it('a imagem tem o tamanho exato da tela', () => {
    const { w, h, data } = finePixels(cells, 'head', null, 3);
    expect([w, h, data.length]).toEqual([150, 174, 150 * 174 * 4]);
  });
  it('nenhum pixel é alisado: só as cores do desenho, todas cheias', () => {
    const colors = new Set();
    cells.forEach((v) => { for (let q = v; q; q = q.under) colors.add(parseInt([...q.color.slice(1)].map((x) => (q.color.length === 4 ? x + x : x)).join(''), 16)); });
    for (const n of [1, 2, 3, 4]) {
      const { data } = finePixels(cells, 'head', null, n);
      for (let i = 0; i < data.length; i += 4) if (data[i + 3] && (data[i + 3] !== 255 || !colors.has((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]))) throw new Error(`pixel misturado com ${n}`);
    }
  });
  it('dá para pegar só umas linhas (a mão por cima do cabo)', () => {
    const hand = inked(finePixels(cells, 'armR', [31, 32]));
    expect(hand).toBeGreaterThan(0);
    expect(hand).toBeLessThan(inked(finePixels(cells, 'armR')));
  });
  it('o personagem se encaixa nos pixels da tela com um número inteiro por quadradinho', () => {
    for (const s of [1.5, 1.8, 2, 2.6, 3, 4.3]) for (const k of [0.7, 0.86, 1]) for (const dpr of [1, 1.25, 1.5, 2]) {
      const now = s * k * dpr;
      const fit = crispScale(s, k, dpr) * k * dpr;
      expect(Math.abs(fit - Math.round(fit)), `${s} ${k} ${dpr}`).toBeLessThan(1e-9);
      expect(Math.abs(fit / now - 1), `${s} ${k} ${dpr}`).toBeLessThan(now < 1.5 ? 0.5 : 0.34);
    }
  });
});
