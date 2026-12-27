// =========================================================
// ☁️ GOOGLE DRIVE — só a pasta escondida do app (appDataFolder)
// Ninguém vê esses arquivos no Drive (nem bagunçam as pastas); o app só
// enxerga o que ele mesmo criou.
// =========================================================
import { googleFetch } from './cloudAuth.js';
import { tx } from '../../i18n/index.jsx';

const API = 'https://www.googleapis.com/drive/v3';
const UP = 'https://www.googleapis.com/upload/drive/v3';
const dec = new TextDecoder();

const fail = (r, what) => {
  let msg = '';
  try {
    const j = JSON.parse(dec.decode(r.bytes));
    msg = (j.error && (j.error.message || j.error)) || '';
  } catch {
    /* ok */
  }
  const e = new Error(`${what}: ${r.status}${msg ? ` · ${msg}` : ''}`);
  e.status = r.status;
  return e;
};
const json = (r) => JSON.parse(dec.decode(r.bytes));

/** Todos os arquivos do app: [{ id, name, modifiedTime, size, version }] */
export async function driveList(token) {
  const out = [];
  let page = '';
  do {
    const url = `${API}/files?spaces=appDataFolder&pageSize=1000&fields=nextPageToken,files(id,name,modifiedTime,size,version)${page ? `&pageToken=${encodeURIComponent(page)}` : ''}`;
    const r = await googleFetch(token, url);
    if (!r.ok) throw fail(r, tx('Listar arquivos'));
    const j = json(r);
    out.push(...(j.files || []));
    page = j.nextPageToken || '';
  } while (page);
  return out;
}

export async function driveMeta(token, id) {
  const r = await googleFetch(token, `${API}/files/${id}?fields=id,name,modifiedTime,size,version`);
  if (!r.ok) throw fail(r, tx('Ler arquivo'));
  return json(r);
}

/** Conteúdo do arquivo (bytes) */
export async function driveRead(token, id) {
  const r = await googleFetch(token, `${API}/files/${id}?alt=media`);
  if (!r.ok) throw fail(r, tx('Baixar arquivo'));
  return r.bytes;
}

const toBytes = async (data) => (data instanceof Uint8Array ? data : data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : new TextEncoder().encode(String(data)));

/** Cria (sem id) ou troca o conteúdo (com id). Devolve { id, modifiedTime, version } */
export async function driveWrite(token, { id, name, mime = 'application/octet-stream', data }) {
  const bytes = await toBytes(data);
  if (id) {
    const r = await googleFetch(token, `${UP}/files/${id}?uploadType=media&fields=id,modifiedTime,version`, { method: 'PATCH', headers: { 'Content-Type': mime }, body: bytes });
    if (!r.ok) throw fail(r, tx('Enviar arquivo'));
    return json(r);
  }
  const b = `orbe${Math.random().toString(36).slice(2)}`;
  const enc = new TextEncoder();
  const head = enc.encode(`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: ['appDataFolder'], mimeType: mime })}\r\n--${b}\r\nContent-Type: ${mime}\r\n\r\n`);
  const tail = enc.encode(`\r\n--${b}--`);
  const body = new Uint8Array(head.length + bytes.length + tail.length);
  body.set(head, 0);
  body.set(bytes, head.length);
  body.set(tail, head.length + bytes.length);
  const r = await googleFetch(token, `${UP}/files?uploadType=multipart&fields=id,modifiedTime,version`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body });
  if (!r.ok) throw fail(r, tx('Enviar arquivo'));
  return json(r);
}

export async function driveDelete(token, id) {
  const r = await googleFetch(token, `${API}/files/${id}`, { method: 'DELETE' });
  if (!r.ok && r.status !== 404) throw fail(r, tx('Apagar arquivo'));
}

/** Conta conectada e espaço do Drive */
export async function driveAbout(token) {
  const r = await googleFetch(token, `${API}/about?fields=user(emailAddress,displayName),storageQuota(limit,usage)`);
  if (!r.ok) throw fail(r, tx('Ler a conta'));
  return json(r);
}

// ---------- compressão (gzip nativo do navegador) ----------
export async function gzip(text) {
  const s = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
export async function gunzip(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(s).text();
}
