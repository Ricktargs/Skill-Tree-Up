/* =========================================================
   MODO DESENVOLVEDOR DO SANTUÁRIO — onde as edições ficam
   Guardado no IndexedDB (as imagens são grandes demais para o
   localStorage), separado por perfil.
   Chaves:
     art:out:<cena>:world|mid|far · art:in:house  → { overlay: Blob, erase: Blob }
     solid:out:<cena> · solid:in                   → { diff: { índice: 0|1 } }
     spots:out:<cena> · spots:in                   → { map: { id: {x, y} } }
========================================================= */
import { getActiveProfileId } from "../../../shared/activeProfile.js";
import { lowered } from "../../../shared/skins.js";

// o mapa de fora cresceu para os dois lados (eram 2800, depois 3800, agora 4500): o que foi guardado antes anda junto
const WIDTH = 4500;
/** Quanto a casa andou para a direita desde que o mapa tinha `w` de largura (sem `w` = 2800). */
export const grownLeft = (w) => (w === WIDTH ? 0 : w === 3800 ? 700 : 1200);
function grow(key, rec) {
  const left = rec ? grownLeft(rec.w) : 0;
  if (!left) return rec;
  if (key.startsWith("solid:out:") && rec.diff) {
    const cols = (rec.w || 2800) / 4;
    const diff = {};
    Object.entries(rec.diff).forEach(([i, v]) => (diff[Math.floor(+i / cols) * (WIDTH / 4) + (+i % cols) + left / 4] = v));
    return { ...rec, w: WIDTH, diff };
  }
  if (key.startsWith("spots:out:") && rec.map) return { ...rec, w: WIDTH, map: Object.fromEntries(Object.entries(rec.map).map(([id, p]) => [id, { ...p, x: p.x + left }])) };
  return rec;
}
// imagem guardada mais estreita: quanto ela anda (nos 2800 de antes, 1200 dos 1700 pixels novos ficaram à esquerda;
// 935 e 510 são o mesmo nas camadas do meio e do fundo)
// a casa cresceu só para a direita (440 -> 676): o que já estava pintado fica no lugar
const growShare = (extra) => (extra === 236 ? 0 : [1700, 935, 510].some((v) => Math.abs(v - extra) < 2) ? 1200 / 1700 : 1);

const DB = "orbe-sanctuary-dev";
const STORE = "records";
let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch (e) {
      reject(e);
    }
  });
  return dbPromise;
}

const prefix = () => `${getActiveProfileId() || "default"}|`;

function tx(mode, fn) {
  return open().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const st = t.objectStore(STORE);
        const out = fn(st);
        t.oncomplete = () => resolve(out && out.result !== undefined ? out.result : undefined);
        t.onerror = () => reject(t.error);
      })
  );
}

/** Todas as edições do perfil atual: { chave: valor } */
export async function loadDevData() {
  try {
    const p = prefix();
    const db = await open();
    return await new Promise((resolve) => {
      const out = {};
      const t = db.transaction(STORE, "readonly");
      const req = t.objectStore(STORE).openCursor();
      req.onsuccess = () => {
        const cur = req.result;
        if (!cur) return;
        if (String(cur.key).startsWith(p)) {
          const key = String(cur.key).slice(p.length);
          out[key] = grow(key, cur.value);
        }
        cur.continue();
      };
      t.oncomplete = () => resolve(out);
      t.onerror = () => resolve(out);
    });
  } catch {
    return {};
  }
}

export function saveDev(key, value) {
  return tx("readwrite", (st) => st.put(value, prefix() + key)).catch(() => {});
}
export function removeDev(key) {
  return tx("readwrite", (st) => st.delete(prefix() + key)).catch(() => {});
}

export const canvasToBlob = (c) => new Promise((resolve) => c.toBlob((b) => resolve(b), "image/png"));
export async function blobToCanvas(blob, w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  if (!blob) return c;
  try {
    const bmp = await createImageBitmap(blob);
    // edição guardada antes de o desenho crescer: para cima alinha pelo pé, para os lados acompanha a casa
    c.getContext("2d").drawImage(bmp, Math.max(0, Math.round((w - bmp.width) * growShare(w - bmp.width))), Math.max(0, h - bmp.height - lowered(bmp.height, h)));
  } catch {
    /* imagem estragada: fica vazia */
  }
  return c;
}

export const artKey = (layer, kind) => (layer === "house" ? "art:in:house" : `art:out:${kind}:${layer}`);
export const solidKey = (where, kind) => (where === "in" ? "solid:in" : `solid:out:${kind}`);
export const spotsKey = (where, kind) => (where === "in" ? "spots:in" : `spots:out:${kind}`);
