// 🔒 Senha das notas: conferência lenta (não dá para testar milhões por segundo)
// e troca do cadeado antigo pelo novo sem perder o texto.
import { beforeEach, describe, expect, it, vi } from 'vitest';

let typed = '';
vi.mock('./Dialog.jsx', () => ({ askPassword: async ({ check }) => (!check || (await check(typed)) ? typed : null) }));
const { askUnlock, checkLock, LOCK_ITER, makeLock, onLockUpgrade, PW_RULE, relockAll } = await import('./locks.js');
const { __reset, openWithKeys, rememberKey, settle, toMemory, toStorage } = await import('./noteCrypto.js');

const oldLock = async (pw) => {
  const salt = 'sal-antigo';
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pw}`));
  return { salt, hash: [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('') };
};
const save = async (notes, lock) => {
  toStorage(notes, () => lock, () => {});
  await settle();
  return toStorage(notes, () => lock, () => {});
};

describe('senha das notas', () => {
  beforeEach(() => {
    __reset();
    relockAll();
  });

  it('cadeado novo: confere certo e usa o cálculo lento', async () => {
    const lock = await makeLock('minha frase secreta!');
    expect(lock.it).toBe(LOCK_ITER);
    expect(await checkLock(lock, 'minha frase secreta!')).toBe(true);
    expect(await checkLock(lock, 'minha frase secreta')).toBe(false);
  });

  it('cadeado antigo continua abrindo', async () => {
    const lock = await oldLock('123456');
    expect(await checkLock(lock, '123456')).toBe(true);
    expect(await checkLock(lock, '123457')).toBe(false);
  });

  it('ao abrir, o antigo vira novo e o texto continua abrindo com a mesma senha', async () => {
    const lock = await oldLock('123456');
    await rememberKey(lock, '123456');
    const note = { id: 'n1', title: 'Diário', content: '<p>SEGREDO</p>', lock };
    const stored = await save([note], lock);
    __reset(); // fechou o programa

    let next = null;
    const off = onLockUpgrade((hash, l) => {
      expect(hash).toBe(lock.hash);
      next = l;
    });
    typed = '123456';
    expect(await askUnlock(note, 'a nota', 'notes')).toBe(true);
    off();
    expect(next.it).toBe(LOCK_ITER);
    const [opened] = await openWithKeys(toMemory(stored));
    expect(opened.content).toBe('<p>SEGREDO</p>');
    const again = await save([{ ...opened, lock: next }], next);
    // nada do cadeado antigo sobra no que fica guardado
    expect(JSON.stringify(again)).not.toContain(lock.hash);
    expect(JSON.stringify(again)).not.toContain('SEGREDO');

    __reset(); // fechou de novo: abre só com o novo
    await rememberKey(next, '123456');
    expect((await openWithKeys(toMemory(again)))[0].content).toBe('<p>SEGREDO</p>');
  });

  it('senha errada não troca nada', async () => {
    const lock = await oldLock('123456');
    const fn = vi.fn();
    const off = onLockUpgrade(fn);
    typed = '000000';
    expect(await askUnlock({ id: 'x', lock }, 'a nota', 'notes')).toBe(false);
    off();
    expect(fn).not.toHaveBeenCalled();
  });

  it('regra: aceita frase e símbolo; recusa curta e espaço nas pontas', () => {
    ['1234', 'José', 'gato azul no telhado', 'a#1$'].forEach((p) => expect(PW_RULE.test(p)).toBe(true));
    ['123', ' 1234', '1234 ', 'a'.repeat(65)].forEach((p) => expect(PW_RULE.test(p)).toBe(false));
  });
});
