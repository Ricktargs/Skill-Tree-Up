// =========================================================
// ARQUIVO DE BACKUP (formato 5: .zip compacto)
// Antes (formato 4) era um .json enorme: dados repetidos 2x, texto "bonito"
// com espaços, e cada foto virava texto base64 (+33%), às vezes repetida.
// Agora é um .zip:
//   manifest.json  — o que é, de quando, de qual versão
//   storage.json   — tudo o que o programa guarda (localStorage), sem fotos
//   idb.json       — os bancos do IndexedDB (sem os arquivos)
//   media/…        — fotos e áudios como arquivos de verdade (sem base64),
//                    cada foto igual guardada uma vez só
// O texto vai comprimido (DEFLATE); fotos/áudios já são comprimidos (STORE).
// Mídia que nada mais usa (sobrou de nota/capa apagada) fica de fora.
// Importar aceita o .zip novo e os .json antigos.
// =========================================================
import JSZip from 'jszip';
import { collectBackupStorage } from '../atualizacao2_0/ProfileStorage.js';
import { collectIndexedDb, collectDesktopSettings } from './fullBackup.js';

export const BACKUP_FORMAT = 5;

// fotos coladas dentro do texto das notas (data URL)
const DATA_IMG = /data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)/g;
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'audio/wav': 'wav' };
const extOf = (type) => EXT[(type || '').split(';')[0]] || 'bin';

const b64ToBytes = (b64) => {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
};
const bytesToB64 = (bytes) => {
  let s = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(s);
};

/** Monta o .zip do backup. Devolve { blob, stats }. */
export async function buildBackupZip({ appVersion = '', platform = '' } = {}) {
  const zip = new JSZip();
  const media = zip.folder('media');
  const stats = { images: 0, files: 0, skippedOrphans: 0 };

  // ---- localStorage: tira as fotos de dentro do texto (cada foto igual 1x)
  const seen = new Map(); // base64 -> nome do arquivo
  const storage = collectBackupStorage(); // sem o login do Google e o controle da nuvem
  const allText = []; // para achar mídia que ninguém usa
  for (const [k, v] of Object.entries(storage)) {
    if (typeof v !== 'string') continue;
    allText.push(v);
    if (!v.includes('data:image/')) continue;
    storage[k] = v.replace(DATA_IMG, (m, type, b64) => {
      let name = seen.get(b64);
      if (!name) {
        name = `i${seen.size + 1}.${extOf(type)}`;
        seen.set(b64, name);
        media.file(name, b64ToBytes(b64), { compression: 'STORE' });
        stats.images += 1;
      }
      return `orbe-file:${type}:${name}`;
    });
  }

  // ---- IndexedDB: arquivos (Blob) viram arquivos do zip
  const idb = await collectIndexedDb({ raw: true });
  // textos dos bancos também contam como "usa esta mídia"
  for (const dump of Object.values(idb)) {
    for (const st of Object.values(dump.stores || {})) {
      for (const [, value] of st.records || []) {
        if (!(value instanceof Blob)) {
          try {
            allText.push(JSON.stringify(value));
          } catch {
            /* ignora */
          }
        }
      }
    }
  }
  const haystack = allText.join('\n');
  let n = 0;
  const packBlobs = async (v) => {
    if (v instanceof Blob) {
      n += 1;
      const name = `b${n}.${extOf(v.type)}`;
      const bytes = new Uint8Array(await v.arrayBuffer());
      // foto/áudio já é comprimido; o resto (raro) comprime
      media.file(name, bytes, { compression: /^(image|audio|video)\//.test(v.type) ? 'STORE' : 'DEFLATE' });
      stats.files += 1;
      return { __orbeFile: name, type: v.type };
    }
    if (Array.isArray(v)) return Promise.all(v.map(packBlobs));
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      const out = {};
      for (const [k, x] of Object.entries(v)) out[k] = await packBlobs(x);
      return out;
    }
    return v;
  };
  for (const [dbName, dump] of Object.entries(idb)) {
    for (const st of Object.values(dump.stores || {})) {
      const records = [];
      for (const [key, value] of st.records || []) {
        // depósito de mídia: o que nada mais cita é sobra (nota/capa apagada)
        if (dbName === 'orbe-media' && typeof key === 'string' && key.startsWith('md_') && !haystack.includes(key)) {
          stats.skippedOrphans += 1;
          continue;
        }
        records.push([key, await packBlobs(value)]);
      }
      st.records = records;
    }
  }

  const manifest = { app: 'ORBE-G', backupFormat: BACKUP_FORMAT, createdAt: new Date().toISOString(), appVersion, platform, ...stats };
  zip.file('manifest.json', JSON.stringify(manifest));
  zip.file('storage.json', JSON.stringify(storage));
  zip.file('idb.json', JSON.stringify(idb));
  zip.file('desktop.json', JSON.stringify((await collectDesktopSettings()) || null));
  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/zip', compression: 'DEFLATE', compressionOptions: { level: 9 } });
  return { blob, stats: { ...stats, bytes: blob.size } };
}

/** Lê um arquivo de backup (zip novo ou json antigo).
 *  Devolve { fullStorage, indexedDb, desktopSettings, legacy } — indexedDb no
 *  formato do restoreIndexedDb (Blob já como Blob). legacy = o JSON antigo inteiro. */
export async function readBackupFile(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  // "PK": é um zip
  if (u8[0] === 0x50 && u8[1] === 0x4b) {
    let zip;
    try {
      zip = await JSZip.loadAsync(u8);
    } catch {
      throw new Error('zip');
    }
    const read = async (name) => {
      const f = zip.file(name);
      return f ? JSON.parse(await f.async('string')) : null;
    };
    const manifest = await read('manifest.json');
    if (!manifest || manifest.app !== 'ORBE-G') throw new Error('notbackup');
    const fileB64 = new Map();
    const getB64 = async (name) => {
      if (!fileB64.has(name)) {
        const f = zip.file(`media/${name}`);
        fileB64.set(name, f ? bytesToB64(await f.async('uint8array')) : '');
      }
      return fileB64.get(name);
    };
    // localStorage: volta as fotos para dentro do texto
    const storage = (await read('storage.json')) || {};
    for (const [k, v] of Object.entries(storage)) {
      if (typeof v !== 'string' || !v.includes('orbe-file:')) continue;
      const names = [...new Set([...v.matchAll(/orbe-file:([a-z0-9.+/-]+):([A-Za-z0-9._-]+)/g)].map((m) => m[2]))];
      for (const name of names) await getB64(name);
      storage[k] = v.replace(/orbe-file:([a-z0-9.+/-]+):([A-Za-z0-9._-]+)/g, (m, type, name) => `data:${type};base64,${fileB64.get(name) || ''}`);
    }
    // IndexedDB: arquivos voltam a ser Blob
    const idb = (await read('idb.json')) || {};
    const unpackFiles = async (v) => {
      if (v && typeof v === 'object' && typeof v.__orbeFile === 'string') {
        const f = zip.file(`media/${v.__orbeFile}`);
        const data = f ? await f.async('uint8array') : new Uint8Array();
        return new Blob([data], { type: v.type || '' });
      }
      if (Array.isArray(v)) return Promise.all(v.map(unpackFiles));
      if (v && typeof v === 'object') {
        const out = {};
        for (const [k, x] of Object.entries(v)) out[k] = await unpackFiles(x);
        return out;
      }
      return v;
    };
    for (const dump of Object.values(idb)) {
      for (const st of Object.values(dump.stores || {})) {
        const recs = [];
        for (const [key, value] of st.records || []) recs.push([key, await unpackFiles(value)]);
        st.records = recs;
      }
    }
    return { fullStorage: storage, indexedDb: idb, desktopSettings: await read('desktop.json'), manifest, legacy: null };
  }
  // JSON antigo (formatos 1 a 4). Tira o BOM se houver.
  let text = new TextDecoder('utf-8').decode(u8);
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('json');
  }
  return { fullStorage: data && data.fullStorage, indexedDb: data && data.indexedDb, desktopSettings: data && data.desktopSettings, manifest: null, legacy: data };
}

/** Lê um File/Blob do seletor como bytes. */
export const fileToBytes = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(new Uint8Array(r.result));
    r.onerror = () => reject(r.error);
    r.readAsArrayBuffer(file);
  });

export const backupFileName = (d = new Date()) => `orbe-g-backup-${d.getDate()}-${d.getMonth() + 1}-${d.getFullYear()}.zip`;

/** Tamanho legível: 1,4 MB */
export const prettySize = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
};
