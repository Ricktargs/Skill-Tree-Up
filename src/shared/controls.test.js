import { describe, expect, it } from 'vitest';
import { ACTIONS, cleanControls, keyAllowed, keyOf, padOf, rebind } from './controls.js';

const none = cleanControls(null);
describe('controles do Santuário', () => {
  it('de fábrica não há duas ações na mesma tecla ou botão (só o vaso e o cursor dividem o RS)', () => {
    const keys = ACTIONS.filter((a) => a.key).map((a) => a.key);
    expect(new Set(keys).size).toBe(keys.length);
    const pads = ACTIONS.filter((a) => a.id !== 'cursor' && a.pad >= 0).map((a) => a.pad);
    expect(new Set(pads).size).toBe(pads.length);
  });
  it('trocar por uma tecla em uso inverte as duas', () => {
    const c = rebind(none, 'key', 'interact', 'Space');
    expect(keyOf('interact', c)).toBe('Space');
    expect(keyOf('jump', c)).toBe('Numpad1');
    expect(rebind(c, 'key', 'interact', 'Numpad1')).toEqual(none);
  });
  it('botões também invertem, e o vaso pode dividir com o cursor', () => {
    const c = rebind(none, 'pad', 'jump', 3);
    expect([padOf('jump', c), padOf('interact', c)]).toEqual([3, 0]);
    const d = rebind(none, 'pad', 'cursor', 10); // o RS continua com o vaso: esconder a barra fica sem botão
    expect([padOf('cursor', d), padOf('smash', d), padOf('hidebar', d)]).toEqual([10, 11, -1]);
    expect(padOf('cursor', rebind(d, 'pad', 'cursor', 11))).toBe(11);
  });
  it('o LT faz o mesmo que o Y e pode ser trocado', () => {
    expect([padOf('interact2', none), padOf('run', none)]).toEqual([6, -1]);
    const c = rebind(none, 'pad', 'run', 6);
    expect([padOf('run', c), padOf('interact2', c), padOf('interact', c)]).toEqual([6, -1, 3]);
  });
  it('recusa teclas do sistema e dados estragados', () => {
    expect(['Digit1', 'Escape', 'F5', 'ControlLeft', 'Numpad0'].some(keyAllowed)).toBe(false);
    expect(['KeyE', 'ShiftLeft', 'Numpad9'].every(keyAllowed)).toBe(true);
    expect(cleanControls({ key: { jump: 'Escape', nada: 'KeyE', run: 'KeyR' }, pad: { jump: 99, use: 'x' } })).toEqual(none);
  });
});
