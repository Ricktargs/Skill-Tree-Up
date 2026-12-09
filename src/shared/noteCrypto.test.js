// =========================================================
// 🔐 Testes da criptografia das notas com senha
// =========================================================
import { beforeEach, describe, expect, it } from 'vitest';
import { __reset, closeInMemory, openWithKeys, rememberKey, settle, toMemory, toStorage } from './noteCrypto.js';

const LOCK = { salt: 'sal123', hash: 'hash-da-senha-certa' };
const OTHER = { salt: 'outro', hash: 'outra-senha' };
const note = (extra = {}) => ({ id: 'n1', title: 'Diário', content: '<p>SEGREDO MUITO SECRETO md_foto1</p>', pages: { pg1: { id: 'pg1', title: 'Pág', content: '<p>PÁGINA SECRETA</p>' } }, ...extra });

// grava como o store grava (a 1ª vez dispara a criptografia; a 2ª já sai criptografada)
async function save(notes, lockOf) {
  let again = false;
  toStorage(notes, lockOf, () => (again = true));
  await settle();
  expect(again).toBe(true);
  return toStorage(notes, lockOf, () => {});
}

describe('criptografia das notas', () => {
  beforeEach(() => __reset());

  it('guarda o texto e as páginas criptografados (nada legível)', async () => {
    await rememberKey(LOCK, '1234');
    const stored = await save([note()], () => LOCK);
    const raw = JSON.stringify(stored);
    expect(raw).not.toContain('SEGREDO');
    expect(raw).not.toContain('PÁGINA SECRETA');
    expect(stored[0].content).toBe('');
    expect(stored[0].pages.pg1.title).toBe('Pág'); // o título da página continua (só o texto é secreto)
    expect(stored[0].enc.lock.hash).toBe(LOCK.hash);
    expect(stored[0].enc.refs).toContain('md_foto1'); // arquivos citados ficam à vista (a limpeza não apaga)
  });

  it('ao abrir de novo: trancada até digitar a senha; com a senha, o texto volta igual', async () => {
    await rememberKey(LOCK, '1234');
    const stored = await save([note()], () => LOCK);
    __reset(); // "fechou o programa": a senha não fica guardada
    const mem = toMemory(stored);
    expect(mem[0]._locked).toBe(true);
    expect(mem[0].content).toBe('');
    expect(await openWithKeys(mem)).toBe(mem); // sem a senha, nada abre
    await rememberKey(LOCK, '1234');
    const opened = await openWithKeys(mem);
    expect(opened[0]._locked).toBeUndefined();
    expect(opened[0].content).toBe(note().content);
    expect(opened[0].pages.pg1.content).toBe('<p>PÁGINA SECRETA</p>');
  });

  it('senha errada não abre', async () => {
    await rememberKey(LOCK, '1234');
    const stored = await save([note()], () => LOCK);
    __reset();
    await rememberKey(LOCK, 'errada'); // (na tela a senha errada nem passa; aqui só a chave)
    const mem = toMemory(stored);
    const opened = await openWithKeys(mem);
    expect(opened[0]._locked).toBe(true);
    expect(opened[0].content).toBe('');
  });

  it('nota trancada na memória: mudar cor/título não estraga o texto guardado', async () => {
    await rememberKey(LOCK, '1234');
    const stored = await save([note()], () => LOCK);
    __reset();
    const mem = toMemory(stored).map((n) => ({ ...n, color: '#f00' }));
    const again = toStorage(mem, () => LOCK, () => {});
    expect(again[0].enc).toEqual(stored[0].enc);
    expect(again[0].color).toBe('#f00');
    expect(again[0]._locked).toBeUndefined();
  });

  it('tirou a senha: o texto volta a ser guardado normal', async () => {
    await rememberKey(LOCK, '1234');
    const stored = await save([note()], () => LOCK);
    const opened = await openWithKeys(toMemory(stored));
    const plain = toStorage(opened, () => null, () => {});
    expect(plain[0].enc).toBeUndefined();
    expect(plain[0].content).toContain('SEGREDO');
  });

  it('trocou a senha: criptografa de novo com a nova', async () => {
    await rememberKey(LOCK, '1234');
    const stored = await save([note()], () => LOCK);
    const opened = await openWithKeys(toMemory(stored));
    await rememberKey(OTHER, 'nova');
    const re = await save(opened, () => OTHER);
    expect(re[0].enc.lock.hash).toBe(OTHER.hash);
    expect(JSON.stringify(re)).not.toContain('SEGREDO');
  });

  it('trancou de novo: o texto sai da memória (só depois de estar guardado criptografado)', async () => {
    await rememberKey(LOCK, '1234');
    const n = note();
    await save([n], () => LOCK);
    const closed = closeInMemory([n], () => false);
    expect(closed[0]._locked).toBe(true);
    expect(closed[0].content).toBe('');
    // texto mudou e ainda não foi criptografado: não tira (não perde a edição)
    const edited = { ...n, content: '<p>novo</p>' };
    expect(closeInMemory([edited], () => false)[0].content).toBe('<p>novo</p>');
  });

  it('sem cadeado e nunca criptografada: fica como está', () => {
    const out = toStorage([note()], () => null, () => {});
    expect(out[0].content).toContain('SEGREDO');
    expect(out[0].enc).toBeUndefined();
  });
});
