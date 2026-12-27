/* =========================================================
   DEIXA OS CENÁRIOS PRONTOS ANTES DE PRECISAR
   Pede os desenhos ao sceneWorker.js e guarda no artCache.
   Se o segundo plano não funcionar neste aparelho, ninguém
   percebe: o art() desenha na hora, como antes.
========================================================= */
import { SKIN_FILES, loadSkinImage } from "../../../shared/skins.js";
import { IS_TOUCH } from "../../../shared/touch.js";
import { hasArt, putArt } from "./artCache.js";
import { giveCanopyTile, hasCanopyTile } from "./clearing.js";
import { BLOOMS, FRINGE } from "./houseTree.js";
import { giveIcons, hasIconUrl } from "./iconArt.js";
import { TREE_BLOBS, giveGrove, missingGroves } from "./pixelWorld.js";
import { giveTree, missingTrees } from "./trees.js";
import { givePieces, missingPieces } from "./windowArt.js";

const LIMIT = 20000; // não respondeu nesse tempo: desiste e desenha na hora
let workerP = null;
let seq = 0;
const waiting = new Map();

const giveUp = () => {
  workerP = Promise.resolve(null);
  waiting.forEach((done) => done(null));
  waiting.clear();
};

function ensureWorker() {
  if (workerP) return workerP;
  // no celular continua como era (não foi testado lá)
  if (IS_TOUCH || typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return (workerP = Promise.resolve(null));
  workerP = (async () => {
    const [{ default: SceneWorker }, skins] = await Promise.all([
      import("./sceneWorker.js?worker&inline"),
      // as suas texturas também entram nos cenários
      Promise.all(
        SKIN_FILES.filter((p) => /\.(png|webp|gif|jpe?g)$/i.test(p)).map(async (p) => {
          const img = await loadSkinImage(p);
          return img ? [p, await createImageBitmap(img)] : null;
        })
      )
    ]);
    const w = new SceneWorker();
    w.onmessage = ({ data }) => {
      const done = waiting.get(data.id);
      waiting.delete(data.id);
      if (data.error) console.warn("[santuário] segundo plano:", data.error);
      if (done) done(data.error ? null : data);
      else data.image?.close();
    };
    w.onerror = giveUp;
    const list = skins.filter(Boolean);
    w.postMessage({ skins: list }, list.map(([, b]) => b));
    return w;
  })().catch(() => null);
  return workerP;
}

async function ask(msg) {
  const w = await ensureWorker();
  if (!w) return null;
  const id = ++seq;
  return new Promise((resolve) => {
    const t = setTimeout(() => {
      waiting.delete(id);
      resolve(null);
    }, LIMIT);
    waiting.set(id, (v) => {
      clearTimeout(t);
      resolve(v);
    });
    w.postMessage({ id, ...msg });
  });
}

const fill = (to, from) => {
  if (to.length) return;
  from.forEach((v) => to.push(v));
};
const doing = new Map();
/** Desenha em segundo plano o cenário `name` (o mesmo nome e a mesma chave do art()). */
export function warm(name, key, what, ...args) {
  if (hasArt(name, key)) return Promise.resolve();
  const k = `${name}|${key}`;
  if (!doing.has(k))
    doing.set(
      k,
      ask({ what, args })
        .then((r) => {
          if (!r) return;
          if (r.marks) {
            fill(BLOOMS, r.marks.BLOOMS);
            fill(FRINGE, r.marks.FRINGE);
            fill(TREE_BLOBS, r.marks.TREE_BLOBS);
          }
          if (!hasArt(name, key)) putArt(name, key, r.none ? null : r.image, r.rest);
        })
        .finally(() => doing.delete(k))
    );
  return doing.get(k);
}

/** O lado de fora e a casa: o que aparece ao entrar no Santuário. */
export async function warmOutside(kind, season) {
  const key = `${kind}|${season}`;
  await Promise.all([
    warm("house", season, "buildInterior", season),
    warm(`far:${kind}`, key, "buildFar", kind, season),
    warm(`mid:${kind}`, key, "buildMid", kind, season),
    warm(`world:${kind}`, key, "buildWorld", kind, season)
  ]);
}

/** As árvores soltas (frutas do caminho, madeireira): eram desenhadas na hora em que apareciam na tela. */
export async function warmTrees(kind, season) {
  const trees = missingTrees(season);
  const groves = missingGroves(kind, season);
  const forest = !hasCanopyTile(season); // a mata em volta da horta e da madeireira
  if (!trees.length && !groves.length && !forest) return;
  const r = await ask({ trees, groves, forest, season });
  if (!r) return;
  r.trees.forEach((img, i) => giveTree(...trees[i], season, img));
  r.groves.forEach((img, i) => giveGrove(groves[i], season, img));
  if (r.tile) giveCanopyTile(season, r.tile);
}

/** Os outros lugares, um por vez, enquanto você está do lado de fora. `alive()` = ainda vale a pena? `only` = só um lugar. */
export async function warmPlaces({ kind, season, farm, mine, woods, cauldron, forge }, alive, only = null) {
  const isle = kind === "ilha";
  const place = isle ? "ilha" : "campo";
  const list = [
    ["farm", `${season}|${farm}|${kind}`, "buildFarm", season, farm, kind],
    ["village", `${season}|${isle}`, "buildVillage", season, isle],
    ["villageFar", `${season}|${isle}`, "buildFar", place, season, false],
    [`mid:${place}`, `${place}|${season}`, "buildMid", place, season],
    ["mine", `${mine}`, "buildMine", mine],
    ["woods", `${season}|${woods}|${kind}`, "buildWoods", season, woods, kind],
    ["shop", season, "buildShop", season],
    ["shopFront", "", "buildShopFront"],
    ["forge", season, "buildTannery", season],
    ["forgeFront", "", "buildTanneryFront"],
    ["alchemy", season, "buildAlchemy", season],
    ["alchemyFront", "", "buildAlchemyFront"],
    ["mage", season, "buildMage", season],
    ["cellarRaw", `${cauldron}|${forge}`, "buildCellar", { cauldron, forge }],
    ["cellarDark", "", "buildCellarDark"],
    ["canopy", season, "buildCanopy", season]
  ];
  await warmTrees(kind, season);
  for (const job of list) {
    if (!alive()) return;
    if (only && !job[0].startsWith(only) && !(only === "village" && job[0].startsWith("mid:"))) continue;
    await warm(...job);
    await new Promise((r) => setTimeout(r, 60));
  }
}

/** Ícones e molduras das janelas (virar PNG é o que demora). */
export async function warmIcons(ids) {
  const icons = [...new Set(ids)].filter((id) => !hasIconUrl(id));
  const pieces = missingPieces();
  if (!icons.length && !pieces.length) return;
  const r = await ask({ icons, pieces });
  if (!r) return;
  giveIcons(r.urls);
  givePieces(r.parts);
}
