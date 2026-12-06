// =========================================================
// 🔐 COFRE DE SENHAS (Configurações → Senhas)
// As senhas dos itens continuam só como "impressão digital" (hash) para
// conferir. O cofre guarda, ALÉM disso, uma cópia criptografada de cada
// senha, que só a senha do cofre consegue abrir:
//   • par de chaves RSA-OAEP 2048 (WebCrypto);
//   • a chave pública fica à vista: serve só para TRANCAR (qualquer hora
//     que você cria, abre ou troca uma senha, ela entra no cofre);
//   • a chave privada fica criptografada com AES-256-GCM, usando uma chave
//     tirada da senha do cofre (PBKDF2-SHA256, 250 mil voltas, com sal).
// Sem a senha do cofre ninguém lê as cópias. Cada perfil tem o seu cofre
// (vai junto nos backups).
// =========================================================
import { getActiveProfileId } from './activeProfile.js';

const VAULT = 'orbe-vault-v1';
const BOXES = 'orbe-vault-boxes-v1';
const ITER = 250000;
const enc = new TextEncoder();
const dec = new TextDecoder();

const k = (base) => `${base}__${getActiveProfileId() || 'default'}`;
const read = (base, fb) => {
  try {
    const v = JSON.parse(localStorage.getItem(k(base)) || 'null');
    return v == null ? fb : v;
  } catch {
    return fb;
  }
};
const write = (base, v) => {
  try {
    if (v == null) localStorage.removeItem(k(base));
    else localStorage.setItem(k(base), JSON.stringify(v));
  } catch {
    /* sem espaço: só não guarda */
  }
};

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

const subtle = () => (globalThis.crypto && crypto.subtle) || null;
export const vaultSupported = () => Boolean(subtle());
export const hasVault = () => Boolean(read(VAULT, null));

async function deriveKey(master, salt) {
  const base = await subtle().importKey('raw', enc.encode(master), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** Cria o cofre com a senha dele. Devolve a chave privada (cofre já aberto). */
export async function createVault(master) {
  const pair = await subtle().generateKey({ name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt']);
  const pub = await subtle().exportKey('jwk', pair.publicKey);
  const priv = await subtle().exportKey('pkcs8', pair.privateKey);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(master, salt);
  const encPriv = await subtle().encrypt({ name: 'AES-GCM', iv }, key, priv);
  write(VAULT, { v: 1, iter: ITER, salt: b64(salt), iv: b64(iv), priv: b64(encPriv), pub });
  write(BOXES, {});
  return subtle().importKey('pkcs8', priv, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
}

/** Abre o cofre. Senha errada → null. */
export async function openVault(master) {
  const v = read(VAULT, null);
  if (!v || !subtle()) return null;
  try {
    const key = await deriveKey(master, unb64(v.salt));
    const priv = await subtle().decrypt({ name: 'AES-GCM', iv: unb64(v.iv) }, key, unb64(v.priv));
    return await subtle().importKey('pkcs8', priv, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
  } catch {
    return null;
  }
}

/** Guarda (trancada) a senha de um item. Chamado ao criar, abrir ou trocar. */
export async function captureVault(id, hash, pw) {
  try {
    const v = read(VAULT, null);
    if (!v || !id || !pw || !subtle()) return;
    const boxes = read(BOXES, {});
    if (boxes[id] && boxes[id].h === hash) return; // já guardada
    const pub = await subtle().importKey('jwk', v.pub, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
    const ct = await subtle().encrypt({ name: 'RSA-OAEP' }, pub, enc.encode(pw));
    write(BOXES, { ...read(BOXES, {}), [id]: { h: hash, b: b64(ct) } });
  } catch {
    /* o cofre é um extra: nada quebra se falhar */
  }
}

export function forgetVault(id) {
  const boxes = read(BOXES, {});
  if (!boxes[id]) return;
  delete boxes[id];
  write(BOXES, boxes);
}

/** Tem cópia guardada desta senha (a atual)? */
export const vaultHas = (id, hash) => {
  const b = read(BOXES, {})[id];
  return Boolean(b && b.h === hash);
};

/** Mostra a senha guardada (precisa do cofre aberto). */
export async function revealVault(privKey, id, hash) {
  const b = read(BOXES, {})[id];
  if (!privKey || !b || b.h !== hash) return null;
  try {
    return dec.decode(await subtle().decrypt({ name: 'RSA-OAEP' }, privKey, unb64(b.b)));
  } catch {
    return null;
  }
}

/** Esqueceu a senha do cofre: apaga o cofre e as cópias (os bloqueios continuam). */
export function resetVault() {
  write(VAULT, null);
  write(BOXES, null);
}
