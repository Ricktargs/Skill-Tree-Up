// =========================================================
// 🔐 CRIPTOGRAFIA DAS NOTAS COM SENHA
// Antes, o cadeado só escondia a nota na tela: o texto ficava legível no
// aparelho, nos backups e na nuvem. Agora o texto (e as páginas) de toda
// nota protegida — pela senha dela, da pasta ou do quadro do Kanban — é
// guardado CRIPTOGRAFADO (AES-GCM 256, chave tirada da senha com PBKDF2).
//
// Como fica guardado:  { ...nota, content: '', pages: {..sem texto..},
//   enc: { v, lock: {salt, hash, it?}, iv, ct, refs } }
//   lock = o cadeado que trancou (para pedir a senha certa mesmo se o
//          cadeado mudar ou sumir) · refs = fotos/arquivos citados no texto
//          (à vista, para a limpeza de fotos não apagar nada).
// Na memória: nota trancada = texto vazio + _locked: true; ao digitar a
// senha, o texto é aberto só na memória. A senha nunca é guardada.
// =========================================================
import { decodeImages, encodeImages, imageIdsIn } from './imageStore.js';

const ITER = 150000; // cadeado antigo; o novo diz quantas voltas usa (lock.it)
const enc = new TextEncoder();
const dec = new TextDecoder();
const subtle = () => (globalThis.crypto && globalThis.crypto.subtle) || null;
export const cryptoSupported = () => Boolean(subtle());

const b64 = (buf) => {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 1) s += String.fromCharCode(bytes[i]);
  return btoa(s);
};
const unb64 = (str) => {
  const bin = atob(str);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
};
// hash rápido (só para saber se o texto mudou)
const quickHash = (s) => {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i += 1) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  return `${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}${s.length.toString(36)}`;
};

/* ---------- chaves (só na memória) ---------- */
const keys = new Map(); // lock.hash -> CryptoKey
const keyListeners = new Set();
export const onKeyAdded = (fn) => {
  keyListeners.add(fn);
  return () => keyListeners.delete(fn);
};
export const hasKey = (lock) => Boolean(lock && keys.has(lock.hash));

export async function deriveKey(pw, lock) {
  const base = await subtle().importKey('raw', enc.encode(String(pw)), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey({ name: 'PBKDF2', salt: enc.encode(`${lock.salt}|orbe-enc`), iterations: lock.it || ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
/** Chamado quando a pessoa digita (ou cria) a senha de um cadeado. */
export async function rememberKey(lock, pw) {
  if (!lock || !lock.hash || !cryptoSupported()) return;
  try {
    if (!keys.has(lock.hash)) keys.set(lock.hash, await deriveKey(pw, lock));
    // avisa sempre: destravou de novo → as notas dele abrem de novo
    keyListeners.forEach((fn) => {
      try {
        fn(lock);
      } catch {
        /* ok */
      }
    });
  } catch {
    /* sem criptografia neste aparelho */
  }
}
/** Esquece todas as chaves (ex.: "Trancar tudo"). */
export const forgetKeys = () => keys.clear();

/* ---------- texto da nota <-> pacote ---------- */
// o que é secreto: o texto da nota e o de cada página
export const bundleOf = (note) => {
  const p = {};
  Object.entries(note.pages || {}).forEach(([id, pg]) => {
    if (pg && pg.content) p[id] = pg.content;
  });
  return JSON.stringify({ c: note.content || '', p });
};
export const hasSecret = (note) => Boolean(note && (note.content || Object.values(note.pages || {}).some((pg) => pg && pg.content)));
const withBundle = (note, bundleText) => {
  const b = JSON.parse(bundleText);
  const pages = note.pages ? Object.fromEntries(Object.entries(note.pages).map(([id, pg]) => [id, { ...pg, content: (b.p && b.p[id]) || '' }])) : note.pages;
  return { ...note, content: b.c || '', ...(pages ? { pages } : {}) };
};
const stripSecret = (note) => {
  const pages = note.pages ? Object.fromEntries(Object.entries(note.pages).map(([id, pg]) => [id, { ...pg, content: '' }])) : note.pages;
  return { ...note, content: '', ...(pages ? { pages } : {}) };
};
// fotos e arquivos citados (ficam à vista para ninguém apagar)
const refsOf = (text) => {
  const ids = imageIdsIn(text).map((id) => `orbe-lsimg:${id}`);
  const md = text.match(/md_[A-Za-z0-9_-]+/g) || [];
  return [...new Set([...ids, ...md])].join(' ');
};

export async function encryptBundle(bundleText, lock) {
  const key = keys.get(lock.hash);
  if (!key) throw new Error('nokey');
  const packed = encodeImages(bundleText); // fotos viram referências (continuam no depósito de fotos)
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = await subtle().encrypt({ name: 'AES-GCM', iv }, key, enc.encode(packed));
  return { v: 1, lock: { salt: lock.salt, hash: lock.hash, ...(lock.it ? { it: lock.it } : {}) }, iv: b64(iv), ct: b64(ct), refs: refsOf(packed) };
}
export async function decryptBundle(e) {
  const key = keys.get(e.lock.hash);
  if (!key) throw new Error('nokey');
  const pt = await subtle().decrypt({ name: 'AES-GCM', iv: unb64(e.iv) }, key, unb64(e.ct));
  return decodeImages(dec.decode(pt));
}

/* =========================================================
   ARMAZENAMENTO: memória (texto aberto) <-> guardado (criptografado)
   ========================================================= */
const cache = new Map(); // noteId -> { lockHash, h (hash do texto), enc }
const pending = new Map(); // noteId -> Promise

/** Ao carregar: notas criptografadas ficam trancadas na memória (sem o texto). */
export const toMemory = (notes) => (notes || []).map((n) => (n && n.enc ? { ...stripSecret(n), _locked: true } : n));

/**
 * Ao gravar (síncrono): cada nota protegida vai criptografada.
 * lockOf(note) = cadeado que protege a nota agora (ou null).
 * schedule() = gravar de novo quando a criptografia que estava faltando ficar pronta.
 */
export function toStorage(notes, lockOf, schedule) {
  return (notes || []).map((n) => {
    if (!n) return n;
    const { _locked, ...note } = n;
    if (_locked) return note; // trancada: o que está guardado (enc) continua igual
    const lock = lockOf(note);
    if (!lock || !cryptoSupported()) {
      // sem cadeado (tirou a senha): o texto volta a ser normal
      if (note.enc) {
        const { enc: _e, ...plain } = note;
        return plain;
      }
      return note;
    }
    const bundle = bundleOf(note);
    const h = quickHash(bundle);
    const c = cache.get(note.id);
    // já criptografado com o texto de agora (com a senha de agora, ou com a anterior
    // enquanto a de agora não foi digitada)
    if (c && c.h === h && (c.lockHash === lock.hash || !keys.has(lock.hash))) return { ...stripSecret(note), enc: c.enc };
    const prev = (c && c.enc) || note.enc || null;
    // com qual senha criptografar: a do cadeado de agora; se ela ainda não foi
    // digitada, a senha com que o texto já estava criptografado
    const target = keys.has(lock.hash) ? lock : prev && prev.lock && keys.has(prev.lock.hash) ? prev.lock : null;
    if (target && !pending.has(note.id)) {
      const p = encryptBundle(bundle, target)
        .then((e) => {
          cache.set(note.id, { lockHash: target.hash, h, enc: e });
          schedule();
        })
        .catch(() => {})
        .finally(() => pending.delete(note.id));
      pending.set(note.id, p);
    }
    // enquanto a criptografia nova fica pronta (milésimos): a versão criptografada
    // anterior. Texto aberto só se a nota nunca foi criptografada e a senha ainda
    // não foi digitada nesta sessão (fica criptografado assim que for).
    if (prev) return { ...stripSecret(note), enc: prev };
    return note;
  });
}

/** Espera as criptografias que estão em andamento (antes de trancar de novo). */
export const settle = () => Promise.all([...pending.values()]);

/**
 * Abre na memória as notas cujo cadeado já tem a chave.
 * Devolve a lista nova (ou a mesma, se nada mudou).
 */
export async function openWithKeys(notes, canOpen = () => true) {
  let changed = false;
  const out = [];
  for (const n of notes || []) {
    if (n && n._locked && n.enc && keys.has(n.enc.lock.hash) && canOpen(n)) {
      try {
        const bundle = await decryptBundle(n.enc);
        const { _locked, ...rest } = n;
        const opened = withBundle(rest, bundle);
        cache.set(n.id, { lockHash: n.enc.lock.hash, h: quickHash(bundleOf(opened)), enc: n.enc });
        out.push(opened);
        changed = true;
        continue;
      } catch {
        /* senha não abre este texto: continua trancada */
      }
    }
    out.push(n);
  }
  return changed ? out : notes;
}

/** Tranca de novo na memória as notas cujo cadeado fechou (o texto sai da memória). */
export function closeInMemory(notes, isOpen) {
  let changed = false;
  const out = (notes || []).map((n) => {
    if (!n || n._locked) return n;
    if (isOpen(n)) return n;
    const c = cache.get(n.id); // a versão criptografada do texto de agora (se já existe)
    // só tira da memória se o que está guardado é o texto de agora
    if (!c || c.h !== quickHash(bundleOf(n))) return n;
    changed = true;
    return { ...stripSecret(n), enc: c.enc, _locked: true };
  });
  return changed ? out : notes;
}

// para os testes
export const __reset = () => {
  keys.clear();
  cache.clear();
  pending.clear();
};
