// =========================================================
// BLOQUEIO COM SENHA (🔒) — quadros, pastas de quadros, notas e pastas
// A senha nunca é guardada: só a "impressão digital" dela, feita com um cálculo
// lento de propósito (PBKDF2, 600 mil voltas), para não dar para testar milhões
// de senhas por segundo com o arquivo de dados na mão.
// O item guarda lock: { salt, hash, it }. Cadeado sem "it" é o antigo (SHA-256):
// continua abrindo e é trocado pelo novo ao digitar a senha certa. Desbloquear vale até fechar a janela
// (Kanban ou notas) ou até clicar em "Trancar agora".
// Senha: de 4 a 64 caracteres (letras, números, símbolos e espaços no meio).
// =========================================================
import { useSyncExternalStore } from 'react';
import { askPassword } from './Dialog.jsx';
import { captureVault, forgetVault } from './vault.js';
import { rememberKey } from './noteCrypto.js';
import { tx } from '../i18n/index.jsx';

export const PW_RULE = /^[^\s\p{C}](?:[^\p{C}]{2,62})[^\s\p{C}]$/u;
export const PW_HINT = 'De 4 a 64 caracteres. Quanto maior, mais difícil de descobrir: prefira uma frase curta.';

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

// Reserva (sem crypto.subtle): FNV-1a repetido, só para não travar o app
function weakHash(text) {
  let out = '';
  let h = 0x811c9dc5;
  for (let round = 0; round < 8; round++) {
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i) + round;
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    out += h.toString(16).padStart(8, '0');
  }
  return `w${out}`;
}

async function digest(pw, salt) {
  const text = `${salt}:${pw}`;
  try {
    if (globalThis.crypto && crypto.subtle) return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  } catch {
    /* usa a reserva */
  }
  return weakHash(text);
}

const newSalt = () => {
  try {
    return hex(crypto.getRandomValues(new Uint8Array(12)));
  } catch {
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
};

export const LOCK_ITER = 600000;
// o sal é diferente do usado na chave das notas (|orbe-enc): o que fica guardado
// aqui não serve para abrir o texto
async function slowDigest(pw, salt, it) {
  const s = globalThis.crypto && crypto.subtle;
  if (!s) return null;
  const te = new TextEncoder();
  const base = await s.importKey('raw', te.encode(String(pw)), 'PBKDF2', false, ['deriveBits']);
  return `p${hex(await s.deriveBits({ name: 'PBKDF2', salt: te.encode(`${salt}|orbe-check`), iterations: it, hash: 'SHA-256' }, base, 256))}`;
}

export async function makeLock(pw) {
  const salt = newSalt();
  const strong = await slowDigest(pw, salt, LOCK_ITER).catch(() => null);
  return strong ? { salt, hash: strong, it: LOCK_ITER } : { salt, hash: await digest(pw, salt) };
}

export async function checkLock(lock, pw) {
  if (!lock || !lock.hash) return true;
  if (lock.it) return (await slowDigest(pw, lock.salt, lock.it).catch(() => null)) === lock.hash;
  const h = await digest(pw, lock.salt);
  return h === lock.hash;
}

// ---------- Cadeado antigo → novo (a mesma senha) ----------
const upgraders = new Set();
export const onLockUpgrade = (fn) => {
  upgraders.add(fn);
  return () => upgraders.delete(fn);
};
async function upgradeLock(id, lock, pw) {
  if (!lock || !lock.hash || lock.it) return;
  try {
    const next = await makeLock(pw);
    if (!next.it) return; // sem criptografia neste aparelho: fica como está
    await rememberKey(next, pw); // a chave nova antes da troca: o texto nunca fica sem chave
    await captureVault(id, next.hash, pw);
    upgraders.forEach((fn) => fn(lock.hash, next));
  } catch {
    /* continua com o antigo: tenta de novo na próxima vez */
  }
}

// ---------- O que está desbloqueado agora (só na memória) ----------
const open = new Map(); // id -> escopo ('kb' | 'notes')
let ver = 0;
const subs = new Set();
const emit = () => {
  ver += 1;
  subs.forEach((f) => f());
};
const subscribe = (f) => {
  subs.add(f);
  return () => subs.delete(f);
};

const openedAt = new Map(); // id -> quando foi desbloqueado (ms)
export const isUnlocked = (id) => open.has(id);
export const unlockId = (id, scope) => {
  open.set(id, scope);
  openedAt.set(id, Date.now());
  emit();
};
/** Desbloqueado agora E faz no máximo `ms` (a busca só mostra trancadas abertas há pouco). */
export const unlockedWithin = (id, ms) => open.has(id) && Date.now() - (openedAt.get(id) || 0) <= ms;
export const relockId = (id) => {
  if (open.delete(id)) emit();
};
// fechou a janela: tudo o que foi aberto nela volta a ficar trancado
export const relockScope = (scope) => {
  let changed = false;
  open.forEach((s, id) => {
    if (s === scope) {
      open.delete(id);
      changed = true;
    }
  });
  if (changed) emit();
};
// redesenha quem usa isUnlocked quando algo é aberto/trancado
export const useLocks = () => useSyncExternalStore(subscribe, () => ver);
/** Avisa (fora do React) quando algo é aberto ou trancado. */
export const onLocksChange = subscribe;

// trancado E ainda não aberto agora?
export const isClosed = (item) => Boolean(item && item.lock && !open.has(item.id));

// ---------- Janelas de senha ----------
// Pede a senha e abre o item. true = abriu.
export async function askUnlock(item, what, scope) {
  if (!item || !item.lock) return true;
  if (open.has(item.id)) return true;
  const pw = await askPassword({
    icon: '🔒',
    title: tx('Desbloquear {what}', { what }),
    message: tx('Digite a senha de “{v1}”.', { v1: item.title || item.name || tx('Sem título') }),
    yes: tx('Desbloquear'),
    auto: true,
    check: (v) => checkLock(item.lock, v)
  });
  if (pw == null) return false;
  captureVault(item.id, item.lock.hash, pw); // guarda no cofre (se existir)
  await rememberKey(item.lock, pw); // 🔐 abre o texto criptografado das notas dele
  unlockId(item.id, scope);
  await upgradeLock(item.id, item.lock, pw);
  return true;
}

// Cria a senha nova (com confirmação). Devolve o lock ou null.
export async function askNewLock(item, what) {
  const pw = await askPassword({
    icon: '🔒',
    title: tx('Bloquear {what}', { what }),
    message: tx('Crie uma senha para “{v1}”. {PW_HINT}\nSem a senha não dá para ver o conteúdo: guarde-a bem.', { v1: item.title || item.name || tx('Sem título'), PW_HINT: tx(PW_HINT) }),
    yes: tx('Bloquear'),
    isNew: true
  });
  if (pw == null) return null;
  const lock = await makeLock(pw);
  captureVault(item.id, lock.hash, pw);
  await rememberKey(lock, pw); // 🔐 já dá para criptografar as notas com esta senha
  return lock;
}

// Tirar o bloqueio: pede a senha atual. true = pode tirar.
export async function askRemoveLock(item, what) {
  const pw = await askPassword({
    icon: '🔓',
    title: tx('Tirar o bloqueio {what}', { what: tx(what) }),
    message: tx('Digite a senha de “{v1}” para tirar o cadeado.', { v1: item.title || item.name || tx('Sem título') }),
    yes: tx('Tirar o bloqueio'),
    check: (v) => checkLock(item.lock, v)
  });
  if (pw == null) return false;
  await rememberKey(item.lock, pw); // 🔐 o texto volta a ser normal (precisa abrir antes)
  forgetVault(item.id);
  relockId(item.id);
  return true;
}

// Nota: trancada por ela mesma ou por alguma pasta acima dela (ainda não aberta)
export function noteLocker(note, folders) {
  if (!note) return null;
  if (isClosed(note)) return note;
  return folderLocker(note.folderId, folders);
}
export function folderLocker(folderId, folders) {
  let cur = folderId;
  let guard = 0;
  while (cur && guard++ < 60) {
    const f = folders.find((x) => x.id === cur);
    if (!f) return null;
    if (isClosed(f)) return f;
    cur = f.parentId;
  }
  return null;
}
// Nota com cadeado (dela ou de pasta acima), aberta ou não
export function noteHasLock(note, folders) {
  if (!note) return false;
  if (note.lock) return true;
  let cur = note.folderId;
  let guard = 0;
  while (cur && guard++ < 60) {
    const f = folders.find((x) => x.id === cur);
    if (!f) return false;
    if (f.lock) return true;
    cur = f.parentId;
  }
  return false;
}

// Trocar a senha: pede a atual e depois a nova (2x). Devolve o lock novo ou null.
export async function askChangeLock(item, what) {
  const name = item.title || item.name || tx('Sem título');
  const cur = await askPassword({
    icon: '🔐',
    title: tx('Trocar a senha {what}', { what }),
    message: tx('Primeiro, digite a senha atual de “{name}”.', { name }),
    yes: tx('Continuar'),
    check: (v) => checkLock(item.lock, v)
  });
  if (cur == null) return null;
  captureVault(item.id, item.lock.hash, cur);
  await rememberKey(item.lock, cur); // 🔐 abre com a senha antiga (para trocar pela nova)
  const pw = await askPassword({
    icon: '🔐',
    title: tx('Nova senha {what}', { what }),
    message: tx('Crie a nova senha de “{name}”. {PW_HINT}', { name, PW_HINT: tx(PW_HINT) }),
    yes: tx('Salvar nova senha'),
    isNew: true
  });
  if (pw == null) return null;
  relockId(item.id);
  const lock = await makeLock(pw);
  captureVault(item.id, lock.hash, pw);
  await rememberKey(lock, pw);
  return lock;
}

// Tranca tudo o que estiver aberto agora
export const relockAll = () => {
  if (!open.size) return;
  open.clear();
  emit();
};

/**
 * Nota trancada contando também o Kanban (é a mesma coisa dos dois lados):
 * a nota, a pasta dela, ou um quadro com senha onde ela é um cartão
 * (ou a pasta de quadros desse quadro). Devolve quem está trancado (ou null).
 */
export function noteLockerAll(note, { folders = [], boards = [], boardFolders = [] } = {}) {
  const own = noteLocker(note, folders);
  if (own || !note) return own;
  for (const b of boards) {
    if (!(b.cards || []).some((c) => c.noteId === note.id)) continue;
    if (isClosed(b)) return b;
    const bf = b.folderId && boardFolders.find((f) => f.id === b.folderId);
    if (bf && isClosed(bf)) return bf;
  }
  // 🔐 texto ainda criptografado (ex.: a senha foi trocada ou tirada em outro
  // aparelho): pede a senha com que ele foi trancado
  if (note._locked && note.enc && note.enc.lock && !isUnlocked(`enc:${note.id}`)) {
    return { id: `enc:${note.id}`, lock: note.enc.lock, title: note.title || tx('Nota'), name: note.title || 'Nota', encOnly: true };
  }
  return null;
}
