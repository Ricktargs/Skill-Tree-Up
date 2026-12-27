/* =========================================================
   DESENHOS DO SANTUÁRIO EM SEGUNDO PLANO
   Montar um cenário são centenas de milhares de quadradinhos.
   Aqui isso acontece fora da tela, sem travar o programa
   (quem pede é o sceneWarm.js).
========================================================= */
import "./sceneEnv.js";
import { giveSkin } from "../../../shared/skins.js";
import { buildAlchemy, buildAlchemyFront } from "./alchemyHouse.js";
import { canopyTile } from "./clearing.js";
import { buildCanopy } from "./canopyWorld.js";
import { buildCellar, buildCellarDark } from "./cellar.js";
import { buildFarm } from "./farmWorld.js";
import { buildVillage } from "./giantVillage.js";
import { buildInterior } from "./houseInterior.js";
import { BLOOMS, FRINGE } from "./houseTree.js";
import { drawIcon } from "./iconArt.js";
import { TREE_BLOBS, buildFar, buildMid, buildWorld, groveSprite } from "./pixelWorld.js";
import { treeSpriteFor } from "./trees.js";
import { buildMage, buildShop, buildShopFront, buildTannery, buildTanneryFront } from "./villageWorld.js";
import { drawWindowPiece } from "./windowArt.js";
import { buildMine, buildWoods } from "./zonesWorld.js";

const BUILD = { buildAlchemy, buildAlchemyFront, buildCanopy, buildCellar, buildCellarDark, buildFar, buildFarm, buildInterior, buildMage, buildMid, buildMine, buildShop, buildShopFront, buildTannery, buildTanneryFront, buildVillage, buildWoods, buildWorld };

const pngUrl = async (c) => new FileReaderSync().readAsDataURL(await c.convertToBlob({ type: "image/png" }));

self.onmessage = async ({ data }) => {
  const { id, skins, what, args, icons, pieces, trees, groves, forest, season } = data;
  if (skins) {
    skins.forEach(([path, img]) => giveSkin(path, img));
    return;
  }
  try {
    if (icons) {
      const urls = {};
      for (const k of icons) {
        const c = drawIcon(k);
        if (c) urls[k] = await pngUrl(c);
      }
      const parts = {};
      for (const [k, night] of pieces) parts[`${k}|${night}`] = await pngUrl(drawWindowPiece(k, night));
      self.postMessage({ id, urls, parts });
      return;
    }
    if (trees) {
      const a = await Promise.all(trees.map(([type, st]) => createImageBitmap(treeSpriteFor(type, st, season))));
      const b = await Promise.all(groves.map((q) => createImageBitmap(groveSprite(q, season))));
      const tile = forest ? await createImageBitmap(canopyTile(season)) : null;
      self.postMessage({ id, trees: a, groves: b, tile }, [...a, ...b, tile].filter(Boolean));
      return;
    }
    const raw = BUILD[what](...args);
    if (!raw) {
      self.postMessage({ id, none: true });
      return;
    }
    // alguns desenhos são só a tela; outros vêm com luzes, tochas…: { c, lights }
    const { c, ...more } = raw instanceof OffscreenCanvas ? { c: raw } : raw;
    const rest = raw === c ? null : more;
    const image = c.transferToImageBitmap();
    // lugares medidos no desenho da árvore-casa (mangas e flores): o jogo também precisa deles
    const marks = what === "buildWorld" ? { BLOOMS, FRINGE, TREE_BLOBS } : null;
    self.postMessage({ id, image, rest, marks }, [image]);
  } catch (e) {
    self.postMessage({ id, error: String((e && e.stack) || e) });
  }
};
