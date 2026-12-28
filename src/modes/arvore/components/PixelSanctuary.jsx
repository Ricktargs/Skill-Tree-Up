/* =========================================================
   SANTUÁRIO EM PIXEL ART
   O mundo inteiro em 2D, no mesmo pixel dos personagens.
   A Árvore gigante é a casa do herói: pela porta do tronco ele
   entra, sobe a escada, sai na varanda e usa o baú (Personagem),
   o relógio (Pomodoro), a estante (Notas) e a cama (dia ↔ noite).
   - Ao lado: lago fundo (dá para nadar e mergulhar) com
     vitórias-régias e um sapinho; e a horta, que abre uma
     fazenda vista de cima com 2 canteiros de 4 × 6.
   - O chão é feito de blocos de 4 pixels (modo desenvolvedor).
   - Mouse: arrastar move a vista · roda dá zoom (até 600%).
   - Celular/tablet: botões na tela ou joystick (liga no 🕹️).
   A D / ← → andar · Espaço pular/nadar · 1 interagir · ↑ porta/escada
   Na horta: WASD andar · 1 colher/sair · 2 plantar · 3 regar · Q semente
========================================================= */
import { Fragment, Suspense, lazy, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HeroModel } from "../../../atualizacao2_0/Hero.jsx";
import { DEFAULT_HERO, normalizeHero } from "../../../atualizacao2_0/HeroModels.js";
import { readProfileValue } from "../../../atualizacao2_0/ProfileStorage.js";
import { getActiveProfileId, getProfileNick } from "../../../shared/activeProfile.js";
import { IS_TOUCH } from "../../../shared/touch.js";
import { tx as txRaw, useLanguage } from "../../../i18n/index.jsx";
import { isPadOn, nameOf, useControls, withKeys } from "../../../shared/controls.js";
import { usePad } from "./padControl.js";
import { sfx } from "../lib/sound";
import { aimAt, aimGap, aiming, sideShot } from "./heroAim.js";
import { atShore, canFishAt, castDir, REACH } from "./fishSpot.js";
import { BICHOS, BICHO_IDS, pickBicho } from "../lib/bichos.js";
import { ENDING, haulOf, newFishGame, pullLine, stepFishGame } from "../lib/fishGame.js";
import FishWheel, { drawFishWheel } from "./FishWheel.jsx";
import { levelScene, EXTRA_SCENES, landScene, SPRITES, drawSprite, seasonImg, skinImg, seasonSkin, fitSceneImage, itemSkinPath, loadSkinImage, npcSkinPath, sceneSkinPath, skinUrl, hasSkin } from "../../../shared/skins.js";
import { SEASONS, seasonOf, setSanctuary } from "./Sanctuary.jsx";
import { useMode } from "../../modeState.js";
import { COINS_PER_DIAMOND } from "../../../atualizacao2_0/DiamondHistory.jsx";
import { arcLayout } from "./TouchPad.jsx";
import PixelSceneEditor from "./PixelSceneEditor.jsx";
import { grownLeft, artKey, blobToCanvas, loadDevData, solidKey, spotsKey } from "./sanctuaryDevStore.js";
import { addItem, BLOOM_MAX, bloomCount, bloomOpen, pickBlooms, EDIBLE, FRUITS, FRUIT_IDS, FRUIT_OF, groveFull, hasFruit, pickGrove, pickTree, appleCount, chestTotal, eatItem, fromChest, pickApple, toChest } from "../lib/garden.js";
import { drawBlooms, POLE_MAX_ANG, POLE_X, appleSpots, drawApples, drawPole, drawPoleRest, poleMouth } from "./appleTree.js";
import { itemName } from "../../../shared/names.js";
import { PICK_LEVELS, buyOre, buyPick, levelsOf, pickArt, rubiPrice, sellToRubi, isSapling, treeType, ORES, ORE_ITEMS, RAW_IDS, headStart, ESSENCE_IDS, essenceFrom, rollEssence, minedItem, refineOre, buyPotion, buyWeed, drinkPotion, weedPrice, WOODS, chopTree, mineOre, minedNow, oreBack, oreIn, buyerOf, offerOf, MINER_CRIT, oreHits, plantTree, toolLevel, treeHits, treeStage, upgradeTool, woodsTrees } from "../lib/garden.js";
import { ALCHEMIST, mageSolid, MAGE_BOUNDS, MAGE_DOOR, MAGE_SPOT, MINER, RUBI, LEATHER, buildTannery, buildTanneryFront, buildMage, drawCauldron } from "./villageWorld.js";
import { BREW, BREW_POT_X, HUT_DOOR, SELL_SPOT, buildAlchemy, buildAlchemyFront, drawAlert, drawHutSmoke, drawToss, newAlchemist, stepAlchemist, tossK } from "./alchemyHouse.js";
import { WALL_HIT, stepMiner } from "./minerWalk.js";
import { HUNT_TOTEM, ORE_SPOTS, ORE_VARIANTS, oreInLevel, rubiShop, TREE_SPOTS, ZONE_EXIT_Y, ZONE_SIGN, ZONE_START, PICKED, buildMine, buildWoods, drawOre, drawTorchFlames, drawWoodTree, inZoneLevel, isZoneGate, oreAt, treeAt, zoneBox, zoneCount, zoneIn, zoneSolid } from "./zonesWorld.js";
import { PICKED as BARE, drawForest, putTree } from "./trees.js";
import { drawTotem } from "./huntMobs.js";
import { drawWaves, SEA_WATER } from "./beach.js";
import { drawFalls } from "./skyIsle.js";
import { rangeOf, startNpc, stepNpc } from "./npcWalk.js";
import { TOWN_TREES } from "../lib/townPlots.js";
import { drawItem } from "./pixelIcons.jsx";
import { MAX_PLACE_LEVEL, placeCosts, BED_COLS, BED_ROWS, bedsAt, nextPlaceCost, placeLevel, upgradePlace } from "../lib/garden.js";
import { holdArm, movedPoint, playAction, rodPose } from "./heroActions.js";
import { ZIP_HOOKS, heldDrawing, heldLeft, ROD_TIP } from "./heldItems.jsx";
import { CANS, canLevel, canMax, canArt, upgradeCan, GRIND, PREP_IDS, prepOf, prepYield, chopPlant, grindPrep, DYES, DYE_IDS, CRAFTS, CRAFT_IDS, buyFromJose, removeItem, BAG_SIZE, PACKS, packLevel, packSize, packSlots, upgradePack, HAND_L, HAND_R, HOT_SIZE, TICKETS_PER_COIN, chestToSlot, tradeTickets } from "../lib/garden.js";
import { PixelIcon, hasPixelIcon } from "./pixelIcons.jsx";
import CharSheet, { GemCount } from "../../../atualizacao2_0/CharSheet.jsx";
import { buildInterior } from "./houseInterior.js";
import { metalOf } from "./itemArt.js";
import { ANVIL_SIZE, FIRE_SIZE, BREW_SIZE, drawAnvilArt, drawFire, drawPotArt } from "./workshopArt.js";
import { COOK_SIZE, drawCook, drawKitchen } from "./kitchen.js";
import { ANVIL_AT, HIT_MS, buildCellar, buildCellarDark, drawCellarPot, drawForge, drawShelves } from "./cellar.js";
import { WHISTLE_ID, catchFrog, frogOut, ITEM_CATS, catOf, sortItems, WILD, WILD_PLACES, setWeed, weedOf, setGardener, TOWN_MS, SAPLING_OF, APPLE_MAX, homeTime, treeTime, POT_PLACES, starId, humusPot, potTreeIn, CAULDRON, FORGE, lacks, HAMMER_PRICE, bucketsOf, hitAnvil, putAnvil, cancelMelt, addCoal, coalIn, takeCoal, MELT_MS, buyForge, buyHammer, hasCellar, meltOf, meltRoom, startMelt, takeMelt, brewNeeds, brewPotion, buyCauldron, canBrew, fromShelf, shelfOf, stockOf, toShelf, BASKET, BASKET_ID, DUNG, DUNG_ID, buyBasket, buyDung, dungAt, growing, hasBasket, loadBasket, spillAt, sowAll, sowBlock, TREE_STAGES, POTS, buyPot, clearPot, harvestPot, placePot, plantPot, takePot, waterPot, HUMUS, HUMUS_ID, HUMUS_MS, buyHumus, humusAt, humusUntil, isStar, plainId, starBonus, BIG_VALUE, isBig, CROPS, CROP_IDS, WEED_IDS, TREE_NAMES, FISH_IDS, ORBS, ORB_IDS, addFish, buySeed, equipRing, giveOrb, pickFish, priceOf, reapAt, ripeIn, STAGE_AT, STAGES, isWet, sellItem, stageOf, countItem, harvestAt, itemInfo, loadGarden, moveSlot, nextSeed, plantAt, refillCan, saveGarden, sell, thirstyBlock, tickGarden, waterAt, waterBlock } from "../lib/garden.js";
import { RAIN_MODES, WEATHER_TEXT, weatherAt } from "../lib/weather.js";
import { BOMB, BOMB_ID, RECIPES, RECIPE_IDS, recipeItem, potionItem, potionPlain, POTIONS, POTION_IDS, POTION_ITEMS, STAR_MS, activeFx, brewOdds, healOf, withPotions } from "../lib/potions.js";
import { POT_SIZE, drawPot, drawPots, overPot } from "./pots.js";
import { bridgeBefore, bridgeDrop, bridgeJump, bridgeLand, bridgeLights, bridgeWalk, drawBridge } from "./lakeBridge.js";
import { drawWorms } from "./worms.js";
import { isNightNow } from "../lib/night.js";
import { drawFlies, farmFlies, nightFall } from "./nightLight.js";
import { charName, currentChar, getHeroClass, heroSize, raceName, raceOf, skillName, weaponOf } from "../../../atualizacao2_0/HeroModels.js";
import { hitsWith, perksOf } from "../../../atualizacao2_0/heroSkills.js";
import { RING_HEAD, ownLand } from "./clearingScenes.js";
import { previewFile } from "./scenePreview.js";
import { FT, bedIndex, buildFarm, drawBigCrop, drawCrop, drawLevelSign, drawOutsidePlants, drawPuff, puffsInside, puffsOutside, drawSoilState, farmLayout, farmSolid, isCrate, isFarmSign, isGate, isWell, tileOfIndex } from "./farmWorld.js";
import { art, clearArt } from "./artCache.js";
import { warmOutside, warmPlaces } from "./sceneWarm.js";
import { windowVars } from "./windowArt.js";
import { BLOOMS } from "./houseTree.js";
import { WOOD_H, WOOD_W } from "./woodTree.js";
import { drawTopBlooms, CANOPY_BOUNDS, CANOPY_SPOTS, CANOPY_W, GRID_CANOPY, buildCanopy, canopySolid, drawStarSky } from "./canopyWorld.js";
import {
  GRID_SHOP,
  NPCS,
  SHOP_BOUNDS,
  VENDOR,
  FROG,
  SHOP_DOOR,
  VILLAGE_SPOTS,
  buildShop,
  buildShopFront,
  shopSolid
} from "./villageWorld.js";
import { BRIDGES, FORGE_X, GRID_VILLAGE, RIDE_SPEED, ZIP_DOWN, bridgeY, VILLAGE_BOUNDS, VILLAGE_W, VPAD, rideAt, rideLength, villageSolid } from "./villageLayout.js";
import { buildVillage, drawRides } from "./giantVillage.js";
import {
  BOT,
  OUT_VB,
  FAR,
  GRID_IN,
  GRID_CELLAR,
  CELLAR_BOUNDS,
  HOUSE_W,
  SKYLIGHT_X,
  HOUSE_BOUNDS,
  GRID_KITCHEN,
  inKitchen,
  kitchenSolid,
  cellarSolid,
  inCellar,
  GRID_OUT,
  GROUND,
  IN_W,
  LAKE_SURF,
  LILIES,
  MID,
  OUT_W,
  FAR_PAD,
  PAD,
  drawStarShot,
  PAL,
  SCENES,
  SCENE_IDS,
  SPOTS,
  TILE,
  TX,
  VH,
  buildFar,
  buildMid,
  buildWorld,
  composeLayer,
  defaultSolid,
  drawClouds,
  drawSun,
  disc,
  drawFish,
  makeFish,
  updateFish,
  drawLakeFront,
  millX,
  mineX,
  BENCHES,
  groveFruit, groveSprite,
  groveTrees,
  villageSignX,
  drawNight,
  drawPendulum,
  drawRoomWindow,
  drawSky,
  lakeOf,
  lilyX,
  lakeKinds,
  px,
  rect
} from "./pixelWorld.js";
import "./PixelSanctuary.css";
import "./PixelWindows.css";

// física em pixels de arte por segundo
const MAX_SPEED = 84;
const ACCEL = 640;
const DECEL = 820;
const AIR_CONTROL = 0.6;
const JUMP_SPEED = 262; // pulo um pouco maior
const GRAVITY = 720;
const TOP_JUMP = 175; // pulo na vista de cima (horta, mina e madeireira)
const FALL_MULT = 1.5;
const CUT_JUMP = 0.38; // soltar cedo = pulinho; segurar = pulo alto
const COYOTE = 0.1;
const BUFFER = 0.12;
const CLIMB_TIME = 0.85;
// nadando
const SWIM_STROKE = 125;
const SWIM_SPEED = 0.55;
const SWIM_FAST = 1.15; // com Espaço
const LEAP_UP = 215; // Espaço nadando na superfície: salta para fora da água…
const LEAP_SPEED = 185; // …e vai mais longe e mais rápido do que nadando
const SWIM_LINE = LAKE_SURF + 15; // boiando: ombros para fora da água
// horta (vista de cima)
const FARM_SPEED = 80;
const FOOT = 9;
// caixa do herói (para bater nos blocos)
const HALF = 7;
const HEIGHT = 36;
const VB = VH + BOT;
// até onde a câmera desce: do lado de fora, até o fim da terra
const floorOf = (where) => (where === "out" || where === "village" ? OUT_VB : VB);

const ZOOM_MIN = 0.6;
const ZOOM_FAR = 0.25; // ao ar livre e nos mapas vistos de cima dá para afastar bem mais
const FAR_PLACES = ["out", "village", "farm", "mine", "woods"];
const ZOOM_MAX = 6;
const ZOOM_KEY = "pw-zoom";
const JOY_KEY = "pw-joystick-v2"; // no toque: só joystick (o botão mostra/esconde)

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const approach = (v, target, step) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));
const isTyping = (el) => el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
const modalOpen = () => document.querySelector(".modal-backdrop, .ui-dialog-backdrop, .pwd-editor, .pw-win-back, .pw-hunt");
/** Texto no idioma, com "Num1" e afins trocados pela tecla ou pelo botão do controle de agora. */
const tx = (...a) => withKeys(txRaw(...a));
/** Tecla (ou botão do controle) de uma ação, como a pessoa escolheu. */
const Key = ({ id }) => <kbd>{txRaw(nameOf(id))}</kbd>;
const WalkKeys = ({ all = false }) => (isPadOn() ? <kbd>{txRaw("Analógico")}</kbd> : <>{(all ? ["up", "left", "down", "right"] : ["left", "right"]).map((id) => <Key key={id} id={id} />)}</>);
const MOUSE_REST = 2000; // mouse parado some depois disso
const FLOOR1 = 212; // chão dentro de casa
const FLOOR1_SHOP = FLOOR1 - 18; // o vendedor fica num degrau atrás do balcão
const WEAPON_ICON = { wizard: "🪄", archer: "🏹", warrior: "⚔️", elf: "🌿", miner: "⛏️", fairy: "🪄" };
const readLS = (k, fb) => {
  try {
    const v = localStorage.getItem(k);
    return v === null ? fb : v;
  } catch {
    return fb;
  }
};
const writeLS = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* sem armazenamento */
  }
};

export const SKY_MODES = [
  { id: "auto", label: "Pelo relógio" },
  { id: "dia", label: "Dia" },
  { id: "noite", label: "Noite" }
];

// onde o personagem estava: volta para o mesmo lugar ao sair e voltar ou ao atualizar a página
const PLACE_KEY = "pw-last-place";
const KEEP_PLACES = ["out", "in", "farm", "mine", "woods", "canopy", "village", "shop", "forge", "mage", "alchemy"];
const INDOORS = ["in", "shop", "forge", "mage", "alchemy"]; // dentro de casa: luz própria e nada de chuva
// lugares vistos de cima (anda nas 4 direções): horta, mina e madeireira
const TOP_PLACES = ["farm", "mine", "woods"];
const isTop = (w) => TOP_PLACES.includes(w);
const TOP_EXIT = { farm: "garden", mine: "mine", woods: "mill" };
// tamanho do mapa em cada nível e o quadradinho da placa
const topBox = (where, level) => (where === "farm" ? { x: 0, y: 0, w: farmLayout(level).w, h: farmLayout(level).h } : zoneBox(level));
const isSign = (where, c, r, level) => (where === "farm" ? isFarmSign(c, r, level) : c === ZONE_SIGN.c && r === ZONE_SIGN.r);
// aviso "aperte para abrir" quando o herói chega perto da placa
const SIGN_SPOTS = new Map();
const HuntStage = lazy(() => import("./HuntStage.jsx")); // só carrega quando a caçada abre
const HUNT_SPOT = { id: "hunt", where: "woods", x: (HUNT_TOTEM.c + 0.5) * FT, y: (HUNT_TOTEM.r + 1) * FT, up: 66, label: "Entrar na mata", act: "hunt" };
/** Totem da caçada: vale quando ele está mais perto que a placa do nível (ou de frente para ele). */
function huntSpotNear(p) {
  if (p.where !== "woods" || p.busy) return null;
  const d = Math.abs(p.fx - HUNT_SPOT.x);
  if (d > FT * 1.7 || Math.abs(p.fy - HUNT_SPOT.y) > FT * 1.7) return null;
  const [, dy] = FACE[p.fdir] || FACE.down;
  if (dy > 0 && p.fy > HUNT_SPOT.y - 4) return null; // de frente para a saída
  return d < Math.abs(p.fx - (ZONE_SIGN.c + 0.5) * FT) - 2 ? HUNT_SPOT : null;
}
// caixa de verduras da horta: a de frente ou a até um quadradinho e meio
const CRATE_SPOTS = new Map();
function crateSpotNear(p, level, on) {
  if (p.where !== "farm" || p.busy) return null;
  const { crate } = farmLayout(level);
  const x = (crate.c + 0.5) * FT;
  const y = (crate.r + 1) * FT;
  const [dx, dy] = FACE[p.fdir] || FACE.down;
  if (!isCrate(Math.floor(p.fx / FT) + dx, Math.floor((p.fy - 4) / FT) + dy, level)) return null;
  const key = `${level}:${on}`;
  if (!CRATE_SPOTS.has(key)) CRATE_SPOTS.set(key, { id: `caixa:${key}`, where: "farm", x, y, up: 46, label: on ? "Esconder a lista" : "Mostrar a lista", act: "crate" });
  return CRATE_SPOTS.get(key);
}
function signSpotNear(p, level, G) {
  const s = p.where === "farm" ? farmLayout(level).sign : ZONE_SIGN;
  const x = (s.c + 0.5) * FT;
  const y = (s.r + 1) * FT;
  // de frente para a saída o botão sai; de frente para uma planta ele cuida dela
  const [dx, dy] = FACE[p.fdir] || FACE.down;
  const c = Math.floor(p.fx / FT) + dx;
  const r = Math.floor((p.fy - 4) / FT) + dy;
  const out = p.where === "farm" ? isGate(c, r, level) || r > farmLayout(level).fence.r1 : isZoneGate(c, r) || r > ZONE_SIGN.r;
  const bed = p.where === "farm" ? bedIndex(c, r, level) : -1;
  if ((bed >= 0 && G.tiles[bed]) || wildAt(G, p.where, c, r)) return null;
  if (p.busy || Math.abs(p.fx - x) > FT * 1.7 || Math.abs(p.fy - y) > FT * 1.7) return null;
  const key = `${p.where}:${level}:${out ? "out" : "sign"}`;
  if (!SIGN_SPOTS.has(key)) SIGN_SPOTS.set(
      key,
      out
        ? { id: `sign:${key}`, where: p.where, x: x - 1.5 * FT, y: y + 2.4 * FT, up: 46, label: tx("Sair"), act: "leaveTop" }
        : { id: `sign:${key}`, where: p.where, x, y, up: 46, label: tx("Ver níveis"), act: "levelSign" }
    );
  return SIGN_SPOTS.get(key);
}
// árvore da madeireira com frutas: a que está na frente dele ou, se não for nenhuma, a mais perto
const FRUIT_SPOTS = new Map();
function fruitSpotNear(p, level, G, faced) {
  if (p.where !== "woods" || p.busy) return null;
  const [dx, dy] = FACE[p.fdir] || FACE.down;
  const c = Math.floor(p.fx / FT) + dx;
  const r = Math.floor((p.fy - 4) / FT) + dy;
  const trees = woodsTrees(G, TREE_SPOTS.length);
  const now = Date.now();
  let best = null;
  TREE_SPOTS.forEach((q, i) => {
    const d = q.c === c && q.r === r ? 0 : faced ? Infinity : Math.hypot((q.c + 0.5) * FT - p.fx, (q.r + 0.5) * FT - (p.fy - 4));
    if (d < FT * 1.5 && (!best || d < best.d) && inZoneLevel(q, level) && hasFruit(trees[i], treeType(trees[i], q.type), now)) best = { d, i, q, type: treeType(trees[i], q.type) };
  });
  if (!best) return null;
  const { i, q, type } = best;
  const key = `${i}${type}`;
  if (!FRUIT_SPOTS.has(key)) FRUIT_SPOTS.set(key, { id: `fruta:${i}`, where: "woods", x: (q.c + 0.5) * FT, y: (q.r + 1) * FT, up: 58, label: FRUITS[FRUIT_OF[type]].pick, act: "fruit", tree: { type, i } });
  return FRUIT_SPOTS.get(key);
}
// morador da vila: cuida da própria pose, para andar sem redesenhar a tela inteira
// vaso ao alcance de quem está em pé; o texto do aviso segue o que tem nele
const POT_SPOTS = new Map();
const potsAt = (G, where, scene) => (G.pots || []).filter((q) => q.where === where && (!q.scene || q.scene === scene));
// até que distância dá para mexer: [de pé perto, com algo para pôr nele]
const POT_NEAR = { pote: [26, 40], jardineira: [38, 54], [WILD]: [13, 13] };
// o mato plantado no chão neste quadradinho (horta e madeireira)
const wildAt = (G, where, c, r) => (G.pots || []).find((q) => q.kind === WILD && q.where === where && Math.floor(q.x / FT) === c && Math.floor((q.y - 1) / FT) === r) || null;
function potNear(p, G, scene) {
  if (isTop(p.where) || p.busy || p.climb || p.air || p.swim) return null;
  return potsAt(G, p.where, scene).reduce((best, q) => {
    return Math.abs(q.y - p.y) < 6 && Math.abs(q.x - p.x) < POT_NEAR[q.kind][0] && (!best || aimGap(p, q.x) < aimGap(p, best.x)) ? q : best;
  }, null);
}
// o vaso mais perto com algo que ainda cresce (para o esterco e o cesto)
function potGrowing(p, G, scene) {
  if (isTop(p.where) || p.busy || p.climb || p.air || p.swim) return null;
  const reach = (q) => Math.abs(q.x - p.x);
  return potsAt(G, p.where, scene).filter((q) => Math.abs(q.y - p.y) < 10 && reach(q) < POT_NEAR[q.kind][1] && growing(G, { pot: q.id })).sort((a, b) => aimGap(p, a.x) - aimGap(p, b.x))[0] || null;
}
/** O lugar de um vaso ou mato, para achar de novo depois (o nome dele muda). */
const placeOfPot = (q) => ({ where: q.where, scene: q.scene, x: q.x, y: q.y, ...(q.kind === WILD ? {} : { vase: true }) });
// o que está embaixo do mouse, em (x, y) do mapa: { key, pot } | { key, home } | { key, type, i } (madeireira) | { key, type, id } (caminho)
function treeUnder(where, x, y, G, art) {
  const now = Date.now();
  if (where === "woods") {
    const trees = woodsTrees(G, TREE_SPOTS.length);
    let best = null;
    TREE_SPOTS.forEach((q, i) => {
      const stage = treeStage(trees[i], now);
      if (stage < 0 || !inZoneLevel(q, art.levels.woods)) return;
      const k = [0.3, 0.5, 0.75, 1][stage];
      const up = (q.r + 1) * FT + 2 - y;
      // a árvore da frente ganha
      if (up >= 0 && up < WOOD_H * k && Math.abs(x - (q.c + 0.5) * FT) < WOOD_W * k * 0.45 && (!best || q.r > best.r)) best = { r: q.r, key: `m${i}`, i, type: treeType(trees[i], q.type) };
    });
    return best;
  }
  if (isTop(where)) return null;
  const pot = potsAt(G, where, art.kind).findLast((q) => (q.plant || q.town || q.humus > now) && overPot(q, x, y, now));
  if (pot) return { key: `v${pot.id}`, pot: pot.id };
  if (where === "canopy") return y > GROUND + 4 ? { key: "casa", home: true } : null;
  if (where !== "out" && where !== "village") return null;
  const q = (where === "out" ? groveTrees(art.kind) : TOWN_TREES).findLast((t) => {
    const img = groveSprite(t, art.season);
    const up = GROUND + 4 - y;
    return up >= 0 && up < img.height - 4 && Math.abs(x - t.x) < img.width * 0.42;
  });
  if (q) return { key: q.id, id: q.id, type: q.type };
  if (where === "village") return null;
  return BLOOMS.some((s) => s && Math.abs(s.x - x) < 26 && Math.abs(s.y - y) < 20) ? { key: "casa", home: true } : null;
}
// com semente ou muda na mão: o vaso vazio do tipo certo mais perto (alcança também quem está do lado)
const saplingOf = (h) => (h.id === "item" && isSapling(h.item.id) ? h.item.id : null);
function potToPlant(h, p, G, scene) {
  if (h.tool === "dung") return potGrowing(p, G, scene);
  const kind = saplingOf(h) ? "jardineira" : h.tool === "seed" ? "pote" : h.tool === "weed" ? "todos" : null;
  if (!kind || isTop(p.where) || p.busy || p.climb || p.air || p.swim) return null;
  const reach = (q) => Math.abs(q.x - p.x);
  return potsAt(G, p.where, scene).filter((q) => (q.kind === kind || kind === "todos") && !q.plant && Math.abs(q.y - p.y) < 10 && reach(q) < POT_NEAR[q.kind][1]).sort((a, b) => aimGap(p, a.x) - aimGap(p, b.x))[0] || null;
}
function potSpotNear(p, G, scene, h) {
  const free = potToPlant(h, p, G, scene);
  if (free) {
    const label = free.plant ? "Adubar aqui" : "Plantar aqui";
    const key = `${free.id}|${label}`;
    if (!POT_SPOTS.has(key)) POT_SPOTS.set(key, { id: `vaso:${free.id}`, where: free.where, x: free.x, y: free.y, up: 66, label, act: "plantPot", pot: free.id });
    return POT_SPOTS.get(key);
  }
  const q = potNear(p, G, scene);
  if (!q) return null;
  const b = q.plant;
  const now = Date.now();
  const label = !b
    ? q.town ? "Ver o vaso da vila" : q.kind === "pote" ? "Guardar o pote" : "Guardar a jardineira"
    : b.set ? "Pegar o mato" : b.crop ? (stageOf(b) === 3 ? "Colher" : "Ver a planta") : hasFruit(b, b.type, now) ? FRUITS[FRUIT_OF[b.type]].pick : "Ver a árvore";
  const key = `${q.id}|${label}`;
  if (!POT_SPOTS.has(key)) POT_SPOTS.set(key, { id: `vaso:${q.id}`, where: q.where, x: q.x, y: q.y, up: q.kind === WILD ? 50 : 66, label, act: "pot", pot: q.id });
  return POT_SPOTS.get(key);
}
// o que este morador pode regar no passeio dele: { id, x, y = altura da terra, gap = distância para parar }
const townThirsty = (n, s, G) => {
  const [x0, x1] = rangeOf(n, s);
  const near = (q) => q.x > x0 - 30 && q.x < x1 + 30;
  const pots = (G.pots || []).filter((q) => q.town && q.plant && q.y === s.y && near(q)).map((q) => ({ id: q.id, x: q.x, y: q.y - POT_SIZE[q.kind][1], gap: q.kind === "pote" ? 24 : 32 }));
  return s.y === GROUND ? [...pots, ...TOWN_TREES.filter(near).map((q) => ({ id: q.id, x: q.x, y: s.y, gap: 24 }))] : pots;
};
let canImg = null;
const canPic = () => {
  const skin = skinImg("itens/regador.png");
  if (skin) return skin;
  if (!canImg) {
    canImg = document.createElement("canvas");
    canImg.width = canImg.height = 32;
    drawItem(canImg.getContext("2d"), "can");
  }
  return canImg;
};
const FARM_LIST = "pw-farm-list";
const POT_REACH = 170; // até onde o mouse põe o vaso, a partir do personagem
// o chão embaixo de (x, y): a largura toda do vaso apoiada e com espaço livre em cima (null = não tem)
function floorUnder(grid, G, x, y, half) {
  const c0 = Math.floor((x - half) / TILE);
  const c1 = Math.floor((x + half - 1) / TILE);
  const solid = (r) => {
    if (c0 < 0 || c1 >= G.cols || r >= G.rows) return "all";
    let n = 0;
    for (let c = c0; c <= c1; c++) n += r >= 0 && grid[r * G.cols + c] ? 1 : 0;
    return n > c1 - c0 ? "all" : n ? "some" : "";
  };
  let r = Math.floor((y + G.oy) / TILE);
  // apontou para dentro do chão: sobe até a superfície; no ar: desce até o chão mais perto
  let up = 0;
  while (solid(r) === "all" && up < 14) {
    r -= 1;
    up += 1;
  }
  if (up === 14) return null;
  for (let k = 0; k < 40; k++, r++) {
    const here = solid(r + 1);
    if (!here) continue;
    if (here === "some" || r + 1 >= G.rows) return null;
    for (let h = 0; h < Math.ceil(24 / TILE); h++) if (solid(r - h)) return null;
    return (r + 1) * TILE - G.oy;
  }
  return null;
}
const HeroView = memo(HeroModel);
const inRubi = (c, r, level) => ((m) => c >= m.c0 && c <= m.c1 && r >= m.r0 && r <= m.r1)(rubiShop(level));
const CLIMBING = ["zip", "climb"]; // mãos ocupadas: guarda a arma e os itens
// `kind`: classes a mais · "pw-alive" = pisca e respira (só os vendedores)
const Villager = memo(function Villager({ n, night, refs, kind = "", named = true }) {
  const [pose, setPose] = useState({ is: null, left: false });
  return (
    <div
      ref={(el) => {
        refs.current[n.id] = el;
        if (el) el.pwPose = setPose;
      }}
      className={`pw-hero pw-npc ${night ? "night" : ""} ${kind}`}
    >
      <HeroView hero={n.hero} cls={n.hero.cls} skinPath={npcSkinPath(n.id)} pose={pose.is} flip={pose.left} noItem={CLIMBING.includes(pose.is)} held={pose.is === "zip" ? ZIP_HOOKS : null} />
      {named && <span className="pw-npc-name">{n.name}</span>}
    </div>
  );
});
// vendedor atrás do balcão: dá uns passinhos, para e olha em volta; com alguém falando com ele, fica virado para a pessoa
function stepSeller(s, dt, range, look) {
  s.moving = false;
  if (look) {
    s.dir = look;
    s.wait = Math.max(s.wait, 1.2);
    return;
  }
  s.wait -= dt;
  if (s.wait > 0) {
    s.turn -= dt;
    if (s.turn <= 0) {
      s.dir *= -1;
      s.turn = 1.6 + Math.random() * 2.4;
    }
    return;
  }
  const d = s.to - s.x;
  const step = 13 * dt;
  if (Math.abs(d) > step) {
    s.dir = Math.sign(d);
    s.x += s.dir * step;
    s.moving = true;
    return;
  }
  s.x = s.to;
  s.wait = 2.5 + Math.random() * 3.5;
  s.turn = 1 + Math.random() * 2;
  s.to = (Math.random() * 2 - 1) * range;
}
// variável de CSS só quando muda (mexer nela a cada quadro pesa)
function setVar(el, name, value) {
  const c = el.pwVars || (el.pwVars = {});
  if (c[name] === value) return;
  c[name] = value;
  el.style.setProperty(name, value);
}
// altura do pé: na ponte de corda acompanha a curva, sem pular de tábua em tábua
function footY(p) {
  if (p.where !== "village" || p.air || p.climb) return p.y;
  const B = BRIDGES.find((b) => p.x > b.x0 && p.x < b.x1);
  if (!B) return p.y;
  const y = bridgeY(B, p.x);
  return Math.abs(y - p.y) <= 5 ? y : p.y;
}
const PLACE_NAME = { farm: "Horta", mine: "Mina", woods: "Madeireira" };
function readPlace() {
  try {
    const v = JSON.parse(localStorage.getItem(PLACE_KEY));
    if (!v || !KEEP_PLACES.includes(v.where)) return null;
    // guardado antes de o mapa de fora crescer para a esquerda
    return v.where === "out" ? { ...v, x: v.x + grownLeft(v.w) } : v;
  } catch {
    return null;
  }
}
function savePlace(p) {
  // no meio de uma escada, cabo ou troca de lugar: fica o último lugar firme
  if (p.climb || p.busy) return;
  try {
    localStorage.setItem(PLACE_KEY, JSON.stringify({ where: p.where, x: Math.round(p.x), y: Math.round(p.y), fx: Math.round(p.fx), fy: Math.round(p.fy), fdir: p.fdir, face: p.face, w: OUT_W }));
  } catch {
    /* sem armazenamento */
  }
}

// abertura "de cinema"
const CINE = {
  santuario: { title: "Santuário", sub: "Sua casa na árvore gigante. Plante na horta, nade no lago, suba até a copa para ver as estrelas e siga o caminho da esquerda até a vila." },
  vila: { title: "Vila Folhaverde", sub: "Elfos, magos e vizinhos amigáveis. Suba a árvore gigante: tem escada, cipó, elevador de cesto e cabos com ganchos." }
};

const readHero = () => normalizeHero(readProfileValue("rpg_hero_v1", getActiveProfileId(), DEFAULT_HERO));

// blocos padrão + o que foi mudado no modo desenvolvedor
export function solidGrid(where, kind, rec) {
  const grid = defaultSolid(where, kind);
  if (rec && rec.diff) Object.entries(rec.diff).forEach(([i, v]) => (grid[+i] = v ? 1 : 0));
  return grid;
}
// objetos (porta, baú...) com as posições mudadas no modo desenvolvedor
export function spotsFor(kind, data) {
  const list = SPOTS.map((s) => {
    const rec = data[spotsKey(s.where, kind)];
    const o = rec && rec.map && rec.map[s.id];
    return o ? { ...s, x: o.x, y: o.y } : s;
  });
  // caminho para a vila: na placa do lado esquerdo da horta; mais para lá, a mina e a madeireira
  const works = [
        { id: "mine", where: "out", x: mineX(kind), y: GROUND, w: 30, label: tx("Entrar na mina"), act: "toMine" },
        { id: "mill", where: "out", x: millX(kind), y: GROUND, w: 30, label: tx("Entrar na madeireira"), act: "toWoods" }
  ];
  return [
    ...list,
    { id: "toVillage", where: "out", x: villageSignX(kind) - 2, y: GROUND, up: 112, w: 40, label: tx("Ir para a vila"), act: "toVillage" },
    ...works,
    ...groveTrees(kind).filter((q) => FRUIT_OF[q.type]).map((q) => ({ id: `arvore:${q.id}`, where: "out", x: q.x, y: GROUND, w: 40, label: FRUITS[FRUIT_OF[q.type]].pick, act: "fruit", tree: q })),
    ...BENCHES[kind].map((x) => ({ id: `banco${x}`, where: "out", x, y: GROUND, w: 34, label: tx("Sentar no banco"), act: "sit" })),
    { id: "applePole", where: "out", x: POLE_X + 6, y: GROUND, w: 36, label: tx("Pegar a vara de colher mangas e flores"), act: "pole" },
    ...TOWN_TREES.map((q) => ({ id: `arvore:${q.id}`, where: "village", x: q.x, y: GROUND, w: 36, label: FRUITS[FRUIT_OF[q.type]].pick, act: "fruit", tree: q })),
    ...VILLAGE_SPOTS,
    ...CANOPY_SPOTS
  ];
}

const FACE = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const FARM_REACH = 3; // o mouse alcança até 3 quadradinhos do personagem
// distância do personagem até o meio do quadradinho (justo mesmo parado na divisa)
const farmInReach = (c, r, p) => Math.abs((c + 0.5) * 32 - p.fx) <= (FARM_REACH + 0.6) * 32 && Math.abs((r + 0.5) * 32 - (p.fy - 4)) <= (FARM_REACH + 0.6) * 32;
// barra de itens (roda do mouse ou clique): 5 fixos + a 1ª fileira do inventário
// Num: 1 = interagir · 2 = bater, atirar, usar a arma · 3 = colocar / usar o item · 4 = inventário · 5 = destruir vasos · 6 = orbe do anel
// barra de itens = os 10 primeiros espaços da bolsa (ferramentas também são itens)
// nas pontas ficam as mãos: esquerda (tecla ') e direita (tecla 0)
const HOT_ORDER = [HAND_L, ...Array.from({ length: HOT_SIZE }, (_, i) => i)];
const hotKey = (i) => (i === HAND_L ? "'" : i === HAND_R ? "0" : String(i + 1));
const HAND_NAME = { [HAND_L]: "Mão esquerda", [HAND_R]: "Mão direita" };
const seedSlotOf = (g) => g.inv.findIndex((s) => s && s.id === "tool:seed");
const HOT_KEY = "pw-hotbar";
const SOAK_WAIT = 0.12; // regador segurado: um toque rápido não mostra a barra…
const SOAK_FILL = 0.38; // …que enche em 0,5 s contando do aperto e rega 4 de uma vez (segundos)
const HIT_EVERY = 430; // segurando: um golpe a cada 0,43 s
const RUN = 1.5; // toque duplo na direção: corre 1,5x
const DOUBLE_TAP = 300;
// ataque de cada classe (Num 2)
const ATTACK = { wizard: "spell", archer: "arrow", warrior: "sword", elf: "leaves", miner: "pick", fairy: "star" };
// a Fada não pula: segurar o Espaço por 0,5 s enche a barra "voou" e ela sai voando, com 10 batidas de asa (mais com a skill Voo)
const FLY_HOLD = 0.5;
const FLY_UP = 178; // impulso de cada batida
const FLY_GRAVITY = 270; // voando, a gravidade puxa de leve
const FLOAT_FALL = 13; // poção de flutuação: quase parado no ar
const FLY_FALL = 58; // o mais rápido que ela desce
// o que um espaço da bolsa vira na mão
const heldOf = (s, where, g) => {
  if (!s) return { id: "empty" };
  if (String(s.id).startsWith("tool:")) {
    const t = s.id.slice(5);
    // na madeireira, o saco de sementes vira a muda de árvore
    if (where === "woods" && t === "seed") return saplingHeld(g);
    if (t === "pick" && toolLevel(g, "pick") > 0) return { id: t, art: pickArt(toolLevel(g, "pick")) };
    if (t === "can" && canLevel(g) > 0) return { id: t, art: canArt(g) };
    return { id: t };
  }
  // o cesto com adubo dentro tem outro desenho
  return { id: "item", item: s, info: itemInfo(s.id), ...(s.id === BASKET_ID && g.dung > 0 ? { art: `${BASKET_ID}-cheio` } : {}) };
};
const buildMidArt = (kind, season) => art(`mid:${kind}`, `${kind}|${season}`, () => buildMid(kind, season));
const heldAt = (i, g, where) => heldOf(g.inv[i], where, g);

// o saco de sementes na madeireira: mostra a primeira muda da bolsa
const saplingHeld = (g) => {
  const id = g.inv.find((s) => s && isSapling(s.id))?.id || `wood:${SAPLING_OF.mangueira}`;
  return { id: "item", item: { id, n: countItem(g, id) }, info: itemInfo(id) };
};
const WOOD_IDS = Object.keys(WOODS).map((id) => `wood:${id}`);
// todos os quadradinhos do canteiro onde fica `i`
const bedTiles = (i) => Array.from({ length: BED_COLS * BED_ROWS }, (_, k) => Math.floor(i / (BED_COLS * BED_ROWS)) * BED_COLS * BED_ROWS + k);
// foice: os quadradinhos de terra na área de 3 × 3 em volta de (c, r)
const reapArea = (c, r, level) => [-1, 0, 1].flatMap((dr) => [-1, 0, 1].map((dc) => bedIndex(c + dc, r + dr, level))).filter((i) => i >= 0);

// o que nasce na horta e nos potes (matos também): aqui o Botânico soma com a Coleta
const isPlant = (id) => /^(crop|big):/.test(String(id));

export default function PixelSanctuary({ prefs }) {
  useLanguage();
  const kind = SCENES[prefs.scene] ? prefs.scene : "campo";
  const season = seasonOf(prefs.season);
  const night = isNightNow(prefs.night);
  // "Dia"/"Noite" fixados (ou ao dormir) voltam ao relógio depois de 2 horas
  useEffect(() => {
    if (prefs.night === "auto") return undefined;
    const left = (prefs.nightUntil || 0) - Date.now();
    const t = setTimeout(() => setSanctuary({ night: "auto" }), Math.max(0, left));
    return () => clearTimeout(t);
  }, [prefs.night, prefs.nightUntil]);

  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const frontRef = useRef(null);
  const heroRef = useRef(null);
  const promptRef = useRef(null);
  const view = useRef({ s: 3, cw: 400, ch: VH, cam: 0, top: 0, panX: 0, panY: 0 });
  const keys = useRef(new Set());
  const parts = useRef([]);
  const spotRef = useRef(null);
  const nightRef = useRef(night);
  nightRef.current = night;
  const zoomRef = useRef(clamp(parseFloat(readLS(ZOOM_KEY, "1")) || 1, ZOOM_FAR, ZOOM_MAX));
  const fitRef = useRef(() => {});
  const frog = useRef({ id: null, lake: "", face: 1, pad: 2, x: 0, y: LAKE_SURF - 1, air: false, next: 3, jump: null, croak: false, croakAt: 5 });
  const splashes = useRef([]);
  const hoverTile = useRef(null);
  const mouseAt = useRef(null); // ponteiro na tela, para a dica das árvores
  const treeRef = useRef(null);
  const [tipTree, setTipTree] = useState(null); // árvore (ou vaso) embaixo do mouse
  const tipRef = useRef(null);
  const tipAt = useRef(null);
  const [tipPlant, setTipPlant] = useState(null); // planta embaixo do mouse (número do quadradinho)
  const fishRef = useRef({ key: null, list: [] });

  const [hero, setHero] = useState(readHero);
  const startPlace = useRef(undefined);
  if (startPlace.current === undefined) startPlace.current = readPlace();
  const [where, setWhere] = useState(() => (startPlace.current ? startPlace.current.where : "out"));
  const [pose, setPose] = useState("idle");
  const [facing, setFacing] = useState(1);
  const [spot, setSpot] = useState(null);
  const [fade, setFade] = useState(false);
  const [sleeping, setSleeping] = useState(false);
  const [panel, setPanel] = useState(false);
  const [editor, setEditor] = useState(false);
  const [zoomBadge, setZoomBadge] = useState(null);
  const [joy, setJoy] = useState(() => IS_TOUCH && readLS(JOY_KEY, "1") === "1");
  const [devData, setDevData] = useState({});
  const [layers, setLayers] = useState(null);
  const [hot, setHotState] = useState(() => {
    const n = parseInt(readLS(HOT_KEY, "0"), 10);
    return HOT_ORDER.includes(n) ? n : 0;
  });
  const hotRef = useRef(hot);
  hotRef.current = hot;
  const setHot = useCallback((i) => {
    const n = HOT_ORDER.includes(i) ? i : 0;
    hotRef.current = n;
    setHotState(n);
    setPicked((k) => k + 1);
    writeLS(HOT_KEY, String(n));
  }, []);
  // vara de colher mangas: held = na mão · ang = inclinação (← →)
  const pole = useRef({ held: false, ang: 0, apple: -9, msgAt: 0 });
  const [poleHeld, setPoleHeld] = useState(false);
  const swingAt = useRef(-9);
  const swingKind = useRef("bonk");
  const leftBusy = useRef(false); // o item da mão esquerda está mesmo desenhado nela
  const rodHeld = useRef(false); // a vara está presa numa posição da pesca
  const playAct = useCallback((kind) => playAction(heroRef.current, kind, hotRef.current === HAND_L && leftBusy.current), []);
  const [picked, setPicked] = useState(0); // sobe a cada escolha na barra: mostra o nome do item por 1,5 s
  const blasts = useRef([]); // bombas estourando
  const blastRef = useRef(null);
  const shots = useRef([]); // flechas, feitiços e folhas voando
  const lastAttack = useRef(-9);
  // o que as skills do personagem em uso fazem aqui
  const perksRef = useRef(null);
  const [fxOn, setFxOn] = useState(""); // poções fazendo efeito agora
  perksRef.current = useMemo(() => withPotions(perksOf(currentChar(hero)), fxOn.split(" ")), [hero, fxOn]);
  const { giant, thrift } = perksRef.current;
  useEffect(() => setGardener({ giant, thrift }), [giant, thrift]);
  const [chestOpen, setChestOpen] = useState(false);
  const [forgeOpen, setForgeOpen] = useState(false);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const [smeltOpen, setSmeltOpen] = useState(false); // forja do porão
  const [cook, setCook] = useState(null); // cozinha: "faca" ou "pilao"
  const [brewOpen, setBrewOpen] = useState(false); // caldeirão
  const [bookOpen, setBookOpen] = useState(false); // livros do atril
  const [anvilOpen, setAnvilOpen] = useState(false); // escolher o balde da bigorna
  // balão com o que você tem da horta: a caixa de verduras liga e desliga
  const [farmList, setFarmList] = useState(() => localStorage.getItem(FARM_LIST) !== "0");
  const crateRef = useRef({});
  crateRef.current = {
    on: farmList,
    flip: (log = true) => {
      sfx.play(farmList ? "close" : "open");
      localStorage.setItem(FARM_LIST, farmList ? "0" : "1");
      setFarmList(!farmList);
      if (log) logPot({ list: true }); // Ctrl+Z desfaz junto com os vasos e matos
    }
  };
  const anvilHit = useRef(0); // hora da última marretada
  const anvilHold = useRef(0); // segurando a tecla: continua batendo até o metal ficar pronto
  /** Põe os baldes desse metal na bigorna e o personagem do lado dela. */
  const layAnvil = (type) => {
    const res = updateGarden((g) => putAnvil(g, type));
    if (!res.ok) return say(tx(res.msg));
    Object.assign(st.current, { x: ANVIL_AT.stand, face: -1 });
    sfx.play("drop");
    setAnvilOpen(false);
  };
  const [cellarTab, setCellarTab] = useState(null); // estantes do porão: "matos", "essencias" ou "pocoes"
  const [rubiOpen, setRubiOpen] = useState(false); // loja da Rubi, dentro da mina
  const alchemist = useRef(null); // o que o Traceiro está fazendo (começa de novo cada vez que você entra)
  const sellerMove = useRef({}); // passinhos dos vendedores atrás do balcão
  const minerRef = useRef(null); // Tião, o mineiro que anda pela mina
  const [huntOpen, setHuntOpen] = useState(false); // acampamento da caçada (totem da madeireira)
  const huntGive = useRef(null); // na mata: dá o item para o Jabu
  const hunting = useRef(false); // no meio da caçada: o Santuário fica parado embaixo
  const [toast, setToast] = useState(null);
  const [cine, setCine] = useState(() => ({ ...CINE.santuario, id: Date.now() }));
  const cineRef = useRef(cine);
  cineRef.current = cine;
  const [hintOn, setHintOn] = useState(true);
  const [dragging, setDragging] = useState(false);
  const toastTimer = useRef(0);
  const say = useCallback((text) => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1800);
  }, []);
  // aviso com o desenho do item (o mesmo do inventário): sayItem([[id, texto], ...])
  const sayItem = useCallback(
    (...list) =>
      say(
        list.map(([id, text]) => (
          <span key={id} className="pw-toast-item">
            <ItemIcon id={id} fallback={null} /> {text}
          </span>
        ))
      ),
    [say]
  );

  // clima (sorteado a cada 3 horas de verdade)
  const seasonRef = useRef(season);
  seasonRef.current = season;
  const [weather, setWeather] = useState(() => weatherAt(Date.now(), season));
  const weatherRef = useRef(weather);
  weatherRef.current = weather;
  useEffect(() => {
    const upd = () => setWeather((w) => {
      const n = weatherAt(Date.now(), seasonRef.current);
      return w.slot === n.slot && w.rain === n.rain && w.snow === n.snow && w.wind === n.wind ? w : n;
    });
    upd();
    const id = setInterval(upd, 15000);
    return () => clearInterval(id);
  }, [season, prefs.rain]);

  // inventário (4), loja e conversas
  const [invOpen, setInvOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [alchemyOpen, setAlchemyOpen] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(false); // balcão do Alberto, o Anfíbio
  const [bubble, setBubble] = useState(null); // { npc, text }
  const bubbleRef = useRef(null);
  const npcRefs = useRef({});
  const npcState = useRef(null);
  if (!npcState.current) {
    npcState.current = Object.fromEntries(NPCS.map((n, i) => [n.id, startNpc(n, i)]));
  }
  bubbleRef.current = bubble;
  useEffect(() => {
    if (!bubble) return undefined;
    const id = setTimeout(() => setBubble(null), Math.max(200, bubble.until - Date.now()));
    return () => clearTimeout(id);
  }, [bubble]);

  // horta
  const [garden, setGardenState] = useState(() => tickGarden(loadGarden(), Date.now(), season));
  const gardenRef = useRef(garden);
  gardenRef.current = garden;
  // o tempo passa: atualiza o crescimento a cada segundo
  useEffect(() => {
    const id = setInterval(() => setGardenState((g) => tickGarden(g, Date.now(), seasonRef.current)), 1000);
    const save = () => saveGarden(tickGarden(gardenRef.current, Date.now(), seasonRef.current));
    window.addEventListener("beforeunload", save);
    return () => {
      clearInterval(id);
      window.removeEventListener("beforeunload", save);
      save();
    };
  }, []);

  useEffect(() => {
    const onG = () => {
      const g = tickGarden(loadGarden(), Date.now(), seasonRef.current);
      gardenRef.current = g;
      setGardenState(g);
    };
    window.addEventListener("orbe-garden-changed", onG);
    return () => window.removeEventListener("orbe-garden-changed", onG);
  }, []);

  const st = useRef(null);
  if (!st.current) {
    st.current = { where: "out", x: TX + 112, y: GROUND, vx: 0, vy: 0, air: false, swim: false, coyote: 0, buffer: 0, z: 0, vz: 0, climb: null, busy: false, face: 1, pose: "idle", analog: 0, analogY: 0, fx: farmLayout(1).start.x, fy: farmLayout(1).start.y, fdir: "up", moving: false };
    const sp = startPlace.current;
    if (sp) Object.assign(st.current, { where: sp.where, x: sp.x, y: sp.y - 2, fx: sp.fx || farmLayout(1).start.x, fy: sp.fy || farmLayout(1).start.y, fdir: sp.fdir || "up", face: sp.face || 1 });
  }

  /* ---------- desenhos ---------- */
  // base (desenhada pelo código), refeita só quando muda o cenário ou a estação
  // (uma camada por vez, para o app abrir sem travar)
  const [bases, setBases] = useState(null);
  const [artVer, setArtVer] = useState(0); // sobe quando a placa de vídeo reinicia
  useEffect(() => {
    let alive = true;
    const pause = () => new Promise((r) => setTimeout(r, 0));
    (async () => {
      const key = `${kind}|${season}`;
      // em segundo plano; o que não vier pronto de lá é desenhado aqui embaixo
      await warmOutside(kind, season);
      await pause();
      if (!alive) return;
      const house = art("house", season, () => buildInterior(season));
      await pause();
      if (!alive) return;
      const far = art(`far:${kind}`, key, () => buildFar(kind, season));
      await pause();
      if (!alive) return;
      const mid = buildMidArt(kind, season);
      await pause();
      if (!alive) return;
      const world = art(`world:${kind}`, key, () => buildWorld(kind, season));
      setBases({ far, mid, world: world.c, worldLights: world.lights, house: house.c, houseLights: house.lights, win: house.win });
    })();
    return () => {
      alive = false;
    };
  }, [kind, season, artVer]);
  // a placa de vídeo reiniciou (apaga os desenhos): desenha tudo de novo
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return undefined;
    const again = () => {
      clearArt();
      setArtVer((n) => n + 1);
    };
    c.addEventListener("contextrestored", again);
    return () => c.removeEventListener("contextrestored", again);
  }, []);
  // horta, mina e madeireira: o mapa cresce com o nível
  const farmLv = placeLevel(garden, "farm");
  const mineLv = placeLevel(garden, "mine");
  const woodsLv = placeLevel(garden, "woods");
  const [signOf, setSignOf] = useState(null); // placa aberta: "farm", "mine" ou "woods"
  const zoneHits = useRef({}); // golpes da picareta / do machado ("mine:3": 2)
  const shakeAt = useRef({ key: "", t: -9 });
  const darkRef = useRef(null);
  // vila, lojinha, couraria e torre: cada uma só é desenhada quando alguém entra nela
  const villageArt = useMemo(() => {
    const isle = kind === "ilha"; // na ilha voadora a vila também fica no ar
    const place = isle ? "ilha" : "campo";
    const world = () => art("village", `${season}|${isle}`, () => buildVillage(season, isle));
    const shop = () => art("shop", season, () => buildShop(season));
    const forge = () => art("forge", season, () => buildTannery(season));
    const mage = () => art("mage", season, () => buildMage(season));
    const alchemy = () => art("alchemy", season, () => buildAlchemy(season));
    return {
      get far() { return art("villageFar", `${season}|${isle}`, () => buildFar(place, season, false)); },
      get mid() { return buildMidArt(place, season); },
      get world() { return world().c; },
      get lights() { return world().lights; },
      get shop() { return shop().c; },
      get shopLights() { return shop().lights; },
      get shopFront() { return art("shopFront", "", buildShopFront); },
      get forge() { return forge().c; },
      get forgeLights() { return forge().lights; },
      get forgeFront() { return art("forgeFront", "", buildTanneryFront); },
      get mage() { return mage().c; },
      get mageLights() { return mage().lights; },
      get alchemy() { return alchemy().c; },
      get alchemyLights() { return alchemy().lights; },
      get alchemyFront() { return art("alchemyFront", "", buildAlchemyFront); }
    };
  }, [season, kind]);
  // já do lado de fora: adianta a horta, a vila, a mina… (senão entrar em cada uma travava)
  const { cauldron, forge } = garden;
  const ready = Boolean(bases);
  useEffect(() => {
    if (!ready) return undefined;
    let alive = true;
    warmPlaces({ kind, season, farm: farmLv, mine: mineLv, woods: woodsLv, cauldron, forge }, () => alive).catch(() => {});
    return () => {
      alive = false;
    };
  }, [ready, kind, season, farmLv, mineLv, woodsLv, cauldron, forge, artVer]);
  const villageGrids = useMemo(() => ({ village: villageSolid(), shop: shopSolid(), mage: mageSolid(), canopy: canopySolid(), cellar: cellarSolid(), kitchen: kitchenSolid() }), []);
  const [sitting, setSitting] = useState(false);
  const [gazing, setGazing] = useState(false);
  const gaze = useRef({ k: 0, target: 0 });
  // pesca: idle · charge (medindo a força) · cast · wait · bite (!) · game (minigame)
  const fishing = useRef({ phase: "idle" });
  const seaFish = useRef(null);
  const [fishGame, setFishGame] = useState(null);
  const fishCanvas = useRef(null);
  const fishClock = useRef(null);
  const orbCd = useRef(0);
  const [orbFlash, setOrbFlash] = useState(0);

  // skins da pasta public/skins/cenario substituem o desenho do código
  const [skinBases, setSkinBases] = useState(null);
  useEffect(() => {
    if (!bases) return undefined;
    let alive = true;
    (async () => {
      const pick = async (layer, base) => {
        if (!base) return base;
        const img = await loadSkinImage(seasonSkin(sceneSkinPath(kind, layer), season));
        return img ? fitSceneImage(img, base) : base;
      };
      const [far, mid, world, house] = await Promise.all([pick("far", bases.far), pick("mid", bases.mid), pick("world", bases.world), pick("house", bases.house)]);
      if (alive) setSkinBases({ ...bases, far, mid, world, house });
    })();
    return () => {
      alive = false;
    };
  }, [bases, kind, season]);

  // edições do modo desenvolvedor
  useEffect(() => {
    let alive = true;
    loadDevData().then((d) => alive && setDevData(d));
    return () => {
      alive = false;
    };
  }, []);

  // base (código ou skin) + edições = o que aparece no jogo
  useEffect(() => {
    if (!skinBases) return undefined;
    const b0 = skinBases;
    let alive = true;
    (async () => {
      const apply = async (layer, base) => {
        if (!base) return base;
        const rec = devData[artKey(layer, kind)];
        if (!rec) return base;
        const overlay = await blobToCanvas(rec.overlay, base.width, base.height);
        const erase = await blobToCanvas(rec.erase, base.width, base.height);
        return composeLayer(base, { overlay, erase });
      };
      const [far, mid, world, house] = await Promise.all([apply("far", b0.far), apply("mid", b0.mid), apply("world", b0.world), apply("house", b0.house)]);
      if (alive) setLayers({ far, mid, world, house, worldLights: b0.worldLights, houseLights: b0.houseLights, win: b0.win });
    })();
    return () => {
      alive = false;
    };
  }, [skinBases, devData, kind]);

  const grids = useMemo(() => ({ out: solidGrid("out", kind, devData[solidKey("out", kind)]), in: solidGrid("in", kind, devData[solidKey("in", kind)]) }), [kind, devData]);
  const spots = useMemo(() => spotsFor(kind, devData), [kind, devData]);

  const artRef = useRef({});
  artRef.current = { layers, kind, season, grids, spots, levels: { farm: farmLv, mine: mineLv, woods: woodsLv }, lake: lakeOf(kind), villageArt, villageGrids,
    get farmArt() { return art("farm", `${season}|${farmLv}|${kind}`, () => buildFarm(season, farmLv, kind)); },
    get mineArt() { return art("mine", `${mineLv}`, () => buildMine(mineLv)); },
    get woodsArt() { return art("woods", `${season}|${woodsLv}|${kind}`, () => buildWoods(season, woodsLv, kind)); },
    get cellarArt() {
      const { cauldron, forge } = gardenRef.current;
      return art("cellar", `${cauldron}|${forge}`, () => {
        const { c, lights } = art("cellarRaw", `${cauldron}|${forge}`, () => buildCellar({ cauldron, forge }));
        let last = null;
        return { c, dark: art("cellarDark", "", buildCellarDark), lights: (house) => (last && last.house === house ? last : (last = { house, all: [...house, ...lights] })).all };
      });
    },
    get canopyArt() { return art("canopy", season, () => buildCanopy(season)); }
  };

  useEffect(() => {
    const save = () => savePlace(st.current);
    const id = setInterval(save, 5000);
    window.addEventListener("beforeunload", save);
    return () => {
      clearInterval(id);
      window.removeEventListener("beforeunload", save);
      save();
    };
  }, []);

  useEffect(() => {
    if (!cine) return undefined;
    const end = () => setCine(null);
    const id = setTimeout(end, 4800);
    const onKey = (e) => {
      if (document.querySelector(".modal-backdrop, .ui-dialog-backdrop")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      end();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      clearTimeout(id);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [cine]);
  // a dica do topo some em 3 segundos (volta ao mudar de lugar)
  useEffect(() => {
    setHintOn(true);
    const id = setTimeout(() => setHintOn(false), 3000);
    return () => clearTimeout(id);
  }, [where]);

  // personagem atualizado quando muda no menu
  useEffect(() => {
    const onHero = (e) => setHero(normalizeHero(e.detail || readHero()));
    window.addEventListener("orbe-hero-changed", onHero);
    return () => window.removeEventListener("orbe-hero-changed", onHero);
  }, []);

  // mudou de cenário: o herói volta para a porta de casa
  const lastKind = useRef(kind);
  useEffect(() => {
    if (lastKind.current === kind) return;
    lastKind.current = kind;
    const p = st.current;
    if (p.where === "out") {
      const door = artRef.current.spots.find((s) => s.id === "door");
      p.x = door.x + 40;
      p.y = door.y;
      p.vy = 0;
      view.current.snap = true;
    }
  }, [kind]);

  /* ---------- câmera ---------- */
  // onde a câmera quer ficar (sem o arrasto do mouse)
  // mapa visto de cima; na praia e na ilha a câmera sobe até o alto das copas de trás
  const camBox = (place) => {
    const b = topBox(place, artRef.current.levels[place]);
    return place !== "mine" && ownLand(artRef.current.kind) ? { ...b, y: b.y - 40, h: b.h + 40 } : b;
  };
  const camBase = (p, v) => {
    const { cw, ch } = v;
    if (isTop(p.where)) {
      const { x, y, w: MW, h: MH } = camBox(p.where);
      const cam = MW <= cw ? x + (MW - cw) / 2 : clamp(p.fx - cw / 2, x, x + MW - cw);
      const camY = MH <= ch ? y + (MH - ch) / 2 : clamp(p.fy - 24 - ch / 2, y, y + MH - ch);
      return { cam, top: -camY };
    }
    const worldW = p.where === "out" ? OUT_W : p.where === "village" ? VILLAGE_W : p.where === "canopy" ? CANOPY_W : p.where === "in" ? HOUSE_W : IN_W;
    const cam = worldW <= cw ? (worldW - cw) / 2 : clamp(p.x - cw / 2, 0, worldW - cw);
    // na vila a câmera sobe a árvore junto com o herói
    // na ilha voadora a câmera desce um pouco, para aparecer a rocha por baixo
    const isle = artRef.current.kind === "ilha";
    const under = inCellar(p); // no porão a câmera desce junto
    const feet = v.barTop ? v.barTop / v.s : Infinity; // celular: até onde os pés podem descer na tela
    if (p.where === "village") return { cam, top: clamp(Math.round(Math.min(feet, ch * (isle ? 0.56 : 0.7)) - footY(p)), ch - OUT_VB, VPAD) };
    let top = ch >= VH ? Math.round((ch - VH) * 0.62) : Math.round(ch * 0.62 - p.y);
    if (under) top = Math.round(ch * 0.74 - p.y);
    if (isle && p.where === "out") top -= 46;
    const low = Math.round(feet - Math.max(p.y, p.where === "out" ? GROUND : 212));
    top = Math.min(top, low);
    // sempre com o herói à vista (mergulhando no lago, na varanda...)
    if (p.y + top > ch - 14) top = ch - 14 - p.y;
    if (p.y - 48 + top < 6) top = 54 - p.y;
    return { cam, top: clamp(top, Math.min(low, ch - floorOf(p.where)), PAD) };
  };
  const camClamp = (p, v, cam, top) => {
    const { cw, ch } = v;
    if (isTop(p.where)) {
      const camY = -top;
      const { x, y, w: MW, h: MH } = camBox(p.where);
      return {
        cam: MW <= cw ? x + (MW - cw) / 2 : clamp(cam, x - 40, x + MW - cw + 40),
        top: -(MH <= ch ? y + (MH - ch) / 2 : clamp(camY, y - 40, y + MH - ch + 40))
      };
    }
    const worldW = p.where === "out" ? OUT_W : p.where === "village" ? VILLAGE_W : p.where === "canopy" ? CANOPY_W : p.where === "in" ? HOUSE_W : IN_W;
    return {
      cam: worldW <= cw ? (worldW - cw) / 2 : clamp(cam, 0, worldW - cw),
      top: clamp(top, Math.min(ch - floorOf(p.where), v.barTop ? Math.round(v.barTop / v.s - (p.where === "in" ? Math.max(212, p.y) : 212)) : 0, 0), p.where === "village" ? VPAD : PAD)
    };
  };
  const camRef = useRef({ camBase, camClamp });
  camRef.current = { camBase, camClamp };

  /* ---------- tamanho da tela e zoom ---------- */
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const front = frontRef.current;
    if (!wrap || !canvas || !front) return undefined;
    const fit = () => {
      const r = wrap.getBoundingClientRect();
      if (!r.width || !r.height) return;
      // tela em pé (celular): mostra pelo menos ~300 pixels de largura
      const base = Math.max(1, Math.min(r.height / VH, r.width / 300));
      // o mais longe que o lugar aguenta: até caber da copa ao fim da terra (no celular e dentro de casa, como sempre)
      const place = st.current.where;
      const far = r.width >= 768 && FAR_PLACES.includes(place);
      const least = far ? clamp(Math.max(r.width / 1500, r.height / 780) / base, ZOOM_FAR, ZOOM_MIN) : ZOOM_MIN;
      // celular em pé: a barra de itens fica fixa embaixo; os pés do personagem ficam acima dela
      const ps = r.height <= 560 ? 0.74 : r.height <= 640 ? 0.84 : 1;
      view.current.barTop = IS_TOUCH && r.width <= 640 ? r.height - 96 - 248 * ps : null;
      view.current.place = place;
      view.current.least = least;
      const s = base * Math.max(zoomRef.current, least);
      const cw = Math.ceil(r.width / s);
      const ch = Math.ceil(r.height / s);
      view.current.s = s;
      view.current.cw = cw;
      view.current.ch = ch;
      [canvas, front].forEach((c) => {
        c.width = cw;
        c.height = ch;
        c.style.width = `${cw * s}px`;
        c.style.height = `${ch * s}px`;
      });
      wrap.style.setProperty("--pw-s", String(s));
    };
    fitRef.current = fit;
    view.current.snap = true;
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  const badgeTimer = useRef(0);
  // zoom: mantém parado o ponto que está embaixo do mouse (ou o meio da tela)
  const setZoom = useCallback((z, mx, my) => {
    const next = clamp(z, view.current.least || ZOOM_MIN, ZOOM_MAX);
    if (Math.abs(next - zoomRef.current) < 0.001) return;
    const v = view.current;
    const p = st.current;
    const ax = mx ?? (v.cw * v.s) / 2;
    const ay = my ?? (v.ch * v.s) / 2;
    const wx = v.cam + ax / v.s;
    const wy = ay / v.s - v.top;
    zoomRef.current = next;
    writeLS(ZOOM_KEY, String(next.toFixed(2)));
    fitRef.current();
    const T = camRef.current.camBase(p, v);
    const want = camRef.current.camClamp(p, v, wx - ax / v.s, ay / v.s - wy);
    v.cam = want.cam;
    v.top = want.top;
    v.panX = want.cam - T.cam;
    v.panY = T.top - want.top;
    setZoomBadge(Math.round(next * 100));
    clearTimeout(badgeTimer.current);
    badgeTimer.current = setTimeout(() => setZoomBadge(null), 900);
  }, []);

  /* ---------- horta: ações ---------- */
  const updateGarden = useCallback((fn) => {
    const res = fn(tickGarden(gardenRef.current, Date.now(), seasonRef.current));
    if (res.g !== gardenRef.current) {
      gardenRef.current = res.g;
      setGardenState(res.g);
      saveGarden(res.g);
    }
    return res;
  }, []);

  // skill Coleta: às vezes vem 1 a mais do que foi colhido (devolve os avisos)
  // essências que vieram na colheita: `got` = [[item, quantos], ...]
  const essenceOf = useCallback((...got) => got.flatMap(([item, n]) => {
    const e = `essence:${essenceFrom(item)}`;
    const k = rollEssence(item, n, perksRef.current.essence + (isPlant(item) ? perksRef.current.cropEssence : 0));
    return k && updateGarden((g) => addItem(g, e, k)).ok ? [[e, `+${k} ${tx(itemInfo(e).name).toLowerCase()}`]] : [];
  }), [updateGarden]);
  const extraOf = useCallback((id, chance = perksRef.current.extra + (isPlant(id) ? perksRef.current.cropExtra : 0), why = "extra") => (id && Math.random() < chance && updateGarden((g) => addItem(g, id, 1)).ok ? [[id, `+1 ${tx(itemInfo(id).name)} (${tx(why)})`]] : []), [updateGarden]);

  const transition = useCallback((fn) => {
    const p = st.current;
    p.busy = true;
    setFade(true);
    setTimeout(() => {
      fn(p, artRef.current.spots);
      p.vx = 0;
      p.vy = 0;
      p.air = false;
      p.swim = false;
      setWhere(p.where);
      view.current.panX = 0;
      view.current.panY = 0;
      view.current.snap = true;
      setFade(false);
      setTimeout(() => {
        p.busy = false;
      }, 120);
    }, 260);
  }, []);

  const leaveFarm = useCallback(() => {
    const p = st.current;
    if (p.busy) return;
    sfx.play("close");
    const exitId = TOP_EXIT[p.where] || "garden";
    zoneHits.current = {};
    transition((q, list) => {
      const t = list.find((s) => s.id === exitId) || list.find((s) => s.id === "garden");
      q.where = "out";
      q.x = t.x;
      q.y = t.y;
      q.face = 1;
    });
  }, [transition]);

  // placa do nível: mostra os tamanhos e o preço
  const openSignRef = useRef(() => {});
  openSignRef.current = (place) => {
    if (st.current.busy) return;
    keys.current.clear();
    sfx.play("open");
    setSignOf(place);
  };

  // usa a ferramenta num quadradinho da horta
  // brilhinhos e adubo caindo: { x, y, vx, vy, t0, col, star } em posição do mapa
  const glints = useRef([]);
  const dungBurst = (x, y, wide = 26, n = 14) => {
    const t0 = performance.now() / 1000;
    for (let k = 0; k < n; k++) glints.current.push({ x: x + (Math.random() - 0.5) * wide, y: y - Math.random() * 16, vx: (Math.random() - 0.5) * 26, vy: -18 - Math.random() * 34, t0: t0 + Math.random() * 0.15, star: k % 3 !== 0, col: k % 3 === 0 ? "#5a3719" : k % 2 ? "#ffe66b" : "#b9f28a" });
  };
  const dungFx = useRef(() => {});
  const humusWeedsRef = useRef(() => {});
  dungFx.current = ([pose, x, y, wide]) => {
    playAct(pose);
    sfx.play("catch");
    dungBurst(x, y, wide);
  };
  const farmUse = useCallback(
    (toolId, c, r) => {
      const lv = placeLevel(gardenRef.current, "farm");
      if (isFarmSign(c, r, lv)) return openSignRef.current("farm");
      if (isCrate(c, r, lv)) return crateRef.current.flip();
      const idx = bedIndex(c, r, lv);
      if ((toolId === "hand" || toolId === "scythe") && heldApi.current.topWeed(c, r)) return;
      if (toolId === "hand") {
        if (isGate(c, r, lv) || r > farmLayout(lv).fence.r1) return leaveFarm();
        if (idx >= 0) {
          const res = updateGarden((g) => harvestAt(g, idx));
          if (res.ok) {
            playAct("grab");
            sfx.play(res.big ? "catch" : "pop");
            if (res.set) return heldApi.current.tookWeed(res.id, { tile: idx });
            sayItem([res.id, `+${res.n} ${tx(itemInfo(plainId(res.id)).name)}${res.double ? ` · ${tx("o húmus dobrou!")}` : ""}`], ...extraOf(res.id), ...essenceOf([res.id, res.n]));
          } else if (res.msg) say(tx(res.msg));
          else say(tx("Terra vazia: escolha a semente na barra e aperte Num3"));
          return;
        }
        if (isWell(c, r, lv)) return say(tx("Com o regador na mão, aperte Num3 para encher"));
        return;
      }
      if (toolId === "seed") {
        if (idx < 0) return say(tx("Plante na terra arada dos canteiros"));
        if (wildAt(gardenRef.current, "farm", c, r)) return say(tx("Já tem planta aqui"));
        const res = updateGarden((g) => headStart(g, plantAt(g, idx), perksRef.current.sprout));
        if (res.ok) {
          playAct("grab");
          sfx.play(res.big ? "catch" : "dig");
          if (res.big) sayItem([`big:${res.crop}`, `${tx("As 4 viraram uma planta gigante")}: ${tx(itemInfo(`big:${res.crop}`).name)}!`]);
        } else if (res.msg) say(tx(res.msg));
        return;
      }
      if (toolId === "dung") {
        const res = idx < 0 ? { msg: tx("Use o esterco numa planta que está crescendo") } : updateGarden((g) => dungAt(g, { tile: idx }));
        if (!res.ok) return say(tx(res.msg));
        const q = tileOfIndex(idx);
        dungFx.current(["grab", (q.c + 0.5) * FT, (q.r + 0.6) * FT]);
        return sayItem([DUNG_ID, tx("Cresceu na hora! Já dá para colher")]);
      }
      if (toolId === "humus") {
        const wild = idx < 0 && wildAt(gardenRef.current, "farm", c, r);
        if (wild) return humusWeedsRef.current(wild);
        const res = updateGarden((g) => humusAt(g, idx, Date.now(), seasonRef.current));
        if (!res.ok) return say(`${tx(res.msg)}${res.left ? ` (${tx("por mais")} ${timeLeft(res.left)})` : ""}`);
        playAct("grab");
        sfx.play("dig");
        // terra caindo no canteiro todo
        const t0 = performance.now() / 1000;
        bedTiles(idx).forEach((i) => {
          const q = tileOfIndex(i);
          for (let k = 0; k < 4; k++) splashes.current.push({ x: q.c * FT + 4 + Math.random() * 24, y: q.r * FT + 6 + Math.random() * 18, vy: -24 - Math.random() * 26, vx: -14 + Math.random() * 28, t0, col: k % 2 ? "#6b4427" : "#2a170d" });
        });
        return sayItem([HUMUS_ID, tx("10 minhocas soltas: este canteiro cresce 2x mais rápido por 12 horas")]);
      }
      if (toolId === "scythe") {
        // corta a área de 3 × 3 em volta do quadradinho da frente
        playAct("slash");
        swingKind.current = "slash";
        swingAt.current = performance.now() / 1000 + 0.1;
        sfx.play("swing");
        const list = reapArea(c, r, lv);
        const before = gardenRef.current.tiles;
        const res = updateGarden((g) => reapAt(g, list));
        if (!res.ok) return say(tx(res.msg));
        sfx.play("pop");
        const t0 = performance.now() / 1000;
        list.filter((i) => before[i] && !gardenRef.current.tiles[i]).forEach((i) => {
          const q = tileOfIndex(i);
          for (let k = 0; k < 6; k++) splashes.current.push({ x: q.c * FT + 6 + Math.random() * 20, y: q.r * FT + 8 + Math.random() * 14, vy: -30 - Math.random() * 30, vx: -22 + Math.random() * 44, t0, col: k % 2 ? "#8fd05a" : "#2f7d32" });
        });
        return sayItem(...res.got.map(([id, n]) => [id, `+${n} ${tx(itemInfo(id).name)}`]), ...res.grown.flatMap(([id]) => extraOf(id)), ...essenceOf(...res.grown));
      }
      if (toolId === "can") {
        if (isWell(c, r, lv)) {
          updateGarden((g) => ({ g: refillCan(g), ok: true }));
          playAct("dip");
          sfx.play("splash");
          return sayItem([canArt(gardenRef.current), tx("Regador cheio!")]);
        }
        if (idx < 0) return say(tx("Regue a terra dos canteiros (ou encha no poço)"));
        const res = updateGarden((g) => headStart(g, waterAt(g, idx, seasonRef.current), perksRef.current.sprout));
        if (res.ok) {
          if (res.weed) sayItem([`${res.big ? "big" : "crop"}:${res.weed}`, `${tx("Está nascendo mato")}: ${tx(CROPS[res.weed].name)}`]);
          playAct("water");
          sfx.play("water");
          const now = performance.now() / 1000;
          for (let k = 0; k < 8; k++) splashes.current.push({ x: c * FT + 8 + Math.random() * 16, y: r * FT + 10 + Math.random() * 10, vy: -20 - Math.random() * 25, vx: -10 + Math.random() * 20, t0: now });
        } else if (res.msg) say(tx(res.msg));
      }
    },
    [leaveFarm, playAct, say, sayItem, updateGarden]
  );
  // picareta na mina, machado e muda na madeireira
  const zoneUse = (h, c, r) => {
    const p = st.current;
    const zone = p.where;
    const G = gardenRef.current;
    const now = Date.now();
    const chips = (col) => {
      const t0 = performance.now() / 1000;
      for (let k = 0; k < 7; k++) splashes.current.push({ x: c * FT + 8 + Math.random() * 16, y: r * FT + 8 + Math.random() * 12, vy: -30 - Math.random() * 30, vx: -18 + Math.random() * 36, t0, col });
    };
    const lv = placeLevel(G, zone);
    if (isSign(zone, c, r, lv)) return openSignRef.current(zone);
    if (isZoneGate(c, r)) return leaveFarm();
    if (heldApi.current.topWeed(c, r)) return;
    if (h.tool === "pick" || h.tool === "axe") playAct("chop");
    if (zone === "mine") {
      const i = oreAt(c, r, lv);
      const back = i < 0 ? 0 : oreBack(G, i, now);
      if (back > 0) return say(`${tx("Este minério volta em")} ${timeLeft(back)}`);
      if (i < 0) return say(tx(h.tool === "pick" ? "Bata a picareta num minério" : "Aqui só se usa a picareta (escolha na barra)"));
      if (h.tool !== "pick") return say(tx("Escolha a picareta na barra para quebrar o minério"));
      const type = oreIn(G, i);
      const key = `mine:${i}`;
      const n = (zoneHits.current[key] || 0) + 1;
      shakeAt.current = { key, t: performance.now() / 1000 };
      chips(ORES[type].color === "#111827" ? "#4b5563" : ORES[type].color);
      const perks = perksRef.current;
      // o Mineiro bate mais forte que a picareta de ametista: metade dos minérios quebra já no primeiro golpe
      const miner = raceOf(heroClsRef.current) === "miner";
      if (n < (miner ? oreHits(G, true) : hitsWith(oreHits(G), perks)) && !(miner && Math.random() < MINER_CRIT)) {
        zoneHits.current[key] = n;
        return sfx.play("clink");
      }
      delete zoneHits.current[key];
      const res = updateGarden((g) => mineOre(g, i, now));
      if (res.ok) {
        sfx.play("crack");
        sayItem([minedItem(res.type), `+1 ${tx(itemInfo(minedItem(res.type)).name)}`], ...extraOf(minedItem(res.type), perks.doubleOre, tx('em dobro')), ...extraOf(minedItem(res.type)), ...extraOf("raw:ametista", perks.gem, "sorte"));
      } else if (res.msg) say(tx(res.msg));
      return;
    }
    // madeireira
    const i = treeAt(c, r, lv);
    if (i < 0) return say(tx("Use o machado nas árvores (e plante mudas nos tocos)"));
    const trees = woodsTrees(G, TREE_SPOTS.length);
    const stage = treeStage(trees[i], now);
    const type = treeType(trees[i], TREE_SPOTS[i].type);
    if (h.tool === "dung") {
      const res = updateGarden((g) => dungAt(g, { tree: i, of: TREE_SPOTS.length }));
      if (!res.ok) return say(tx(stage < 0 ? "Plante uma muda antes de adubar" : res.msg));
      dungFx.current(["grab", (TREE_SPOTS[i].c + 0.5) * FT, (TREE_SPOTS[i].r + 0.6) * FT, 40]);
      return sayItem([DUNG_ID, tx("A muda virou árvore adulta na hora!")]);
    }
    // toco: cresce de novo sozinho em 12 horas. Com uma muda na mão, a árvore nova é a da muda
    const holdingMuda = h.id === "item" && isSapling(h.item.id);
    if (stage < 0 && !holdingMuda) {
      if (performance.now() - (zoneHits.current.felledAt || 0) < 1500) return; // acabou de derrubar, com o Num3 segurado
      return say(`${tx(TREE_NAMES[type])}: ${tx("cresce de novo em")} ${timeLeft(treeTime(trees[i], type, now).ms)} · ${tx("com outra muda na mão você troca a árvore")}`);
    }
    if (holdingMuda) {
      const res = updateGarden((g) => plantTree(g, i, TREE_SPOTS.length, now, h.item.id));
      if (res.ok) {
        playAct("grab");
        sfx.play("dig");
        sayItem([res.sapling, `${tx(itemInfo(res.sapling).name)}: ${tx("plantada! Vira árvore em")} ${timeLeft(treeTime(woodsTrees(gardenRef.current, TREE_SPOTS.length)[i], type, now).ms)}`]);
      } else if (res.msg) say(tx(res.msg));
      return;
    }
    if (h.tool !== "axe") return say(tx("Escolha o machado na barra para cortar"));
    if (stage < 3) return say(`${tx(TREE_NAMES[type])}: ${tx(["Muda", "Broto", "Árvore jovem"][stage])}`);
    const key = `woods:${i}`;
    const n = (zoneHits.current[key] || 0) + 1;
    shakeAt.current = { key, t: performance.now() / 1000 };
    chips("#c48a52");
    if (n < hitsWith(treeHits(G), perksRef.current)) {
      zoneHits.current[key] = n;
      return sfx.play("chop");
    }
    delete zoneHits.current[key];
    const res = updateGarden((g) => chopTree(g, i, TREE_SPOTS.length, Math.random, type));
    zoneHits.current.felledAt = performance.now();
    if (res.ok) {
      sfx.play("fall");
      sayItem([res.item, `+${res.wood} ${tx(itemInfo(res.item).name).toLowerCase()}`], ...(res.muda ? [[res.sapling, `+${res.muda} ${tx(res.muda > 1 ? "mudas" : "muda")}`]] : []), ...(res.fruits ? [[res.fruit, `+${res.fruits} ${tx(FRUITS[res.fruit].many)}`]] : []), ...extraOf(res.item));
    } else if (res.msg) say(tx(res.msg));
  };
  const farmTarget = () => {
    const p = st.current;
    const c = Math.floor(p.fx / FT);
    const r = Math.floor((p.fy - 4) / FT);
    const [dx, dy] = FACE[p.fdir] || FACE.down;
    return { c: c + dx, r: r + dy };
  };
  /* ---------- regador ou semente segurados: enche a barra e molha (ou planta) 4 de uma vez ---------- */
  const soak = useRef(null); // { t0, at, first } — at = quadradinho clicado (sem ele, o da frente do personagem); first = o que o aperto já plantou
  const soakStart = (at = null) => {
    const { c, r } = at || farmTarget();
    if (bedIndex(c, r, placeLevel(gardenRef.current, "farm")) >= 0) soak.current = { t0: performance.now() / 1000, at };
  };
  // a cada quadro: devolve { k: 0 a 1, block } enquanto a barra aparece
  const soakTick = () => {
    const S = soak.current;
    if (!S || S.done) return null;
    if (st.current.where !== "farm" || modalOpen() || !["can", "seed"].includes(toolOfHeld().tool)) {
      soak.current = null;
      return null;
    }
    const h = toolOfHeld();
    const sow = h.tool === "seed";
    const now = performance.now() / 1000;
    if (now - S.t0 < SOAK_WAIT) return null;
    const { c, r } = S.at || farmTarget();
    const idx = bedIndex(c, r, placeLevel(gardenRef.current, "farm"));
    const G = sow && h.seed ? { ...gardenRef.current, seed: h.seed } : gardenRef.current;
    const first = sow && S.first === idx && G.tiles[idx] ? idx : -1;
    const block = sow ? sowBlock(G, idx, FACE[st.current.fdir], first) : thirstyBlock(G, idx, FACE[st.current.fdir]);
    if (!block) {
      S.t0 = now - SOAK_WAIT; // sem planta com sede (ou lugar para semear) aqui: a barra espera
      return null;
    }
    const k = (now - S.t0 - SOAK_WAIT) / SOAK_FILL;
    if (now > (S.nextAct || 0)) {
      S.nextAct = now + 0.6;
      playAct(sow ? "grab" : "water");
    }
    if (k < 1) return { k, block: first >= 0 ? [first, ...block] : block, sow };
    S.done = true; // para regar (ou plantar) mais 4, solta e segura de novo
    if (sow) {
      const done = updateGarden((g) => headStart(g, sowAll(h.seed ? { ...g, seed: h.seed } : g, block), perksRef.current.sprout));
      if (!done.ok) return null;
      sfx.play(done.big ? "catch" : "dig");
      if (done.big) sayItem([`big:${done.crop}`, `${tx("As 4 viraram uma planta gigante")}: ${tx(itemInfo(`big:${done.crop}`).name)}!`]);
      else {
        const n = done.n + (first >= 0 ? 1 : 0);
        sayItem([`seed:${done.crop}`, `${n} ${tx(n > 1 ? "sementes plantadas" : "semente plantada")}`]);
      }
      return null;
    }
    const res = updateGarden((g) => waterBlock(g, block, seasonRef.current));
    if (res.ok) {
      sfx.play("water");
      sfx.play("splash");
      block.forEach((i) => {
        const p = tileOfIndex(i);
        for (let q = 0; q < 9; q++) splashes.current.push({ x: p.c * FT + 4 + Math.random() * 24, y: p.r * FT + 6 + Math.random() * 18, vy: -25 - Math.random() * 30, vx: -14 + Math.random() * 28, t0: now });
      });
      sayItem([canArt(gardenRef.current), tx("Regou tudo de uma vez!")]);
    }
    return null;
  };
  const soakApi = useRef({});
  soakApi.current = { start: soakStart, tick: soakTick };
  const farmKey = (toolId) => {
    const tgt = farmTarget();
    farmUse(toolId, tgt.c, tgt.r);
  };
  const farmKeyRef = useRef(farmKey);
  farmKeyRef.current = farmKey;

  // roda do mouse, arrastar a vista e pinça
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return undefined;
    const ui = (e) => e.target.closest && e.target.closest(".pw-panel, .pw-joy, .sanc-pad, .pw-hotbar, .pw-joy-toggle, .pw-fishgame, .pw-win-back, button");
    let wheelAcc = 0;
    let wheelT = 0;
    const onWheel = (e) => {
      if (e.target.closest && e.target.closest(".pw-panel, .pw-win-back, .pw-fishgame, .sanc-pad, .pw-joy")) return e.stopPropagation(); // rola a janela; sem isto a árvore de Habilidades, atrás, usava a roda
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        // Ctrl + roda (ou pinça no touchpad): zoom
        const r = wrap.getBoundingClientRect();
        setZoom(zoomRef.current * Math.exp(-e.deltaY * (Math.abs(e.deltaY) < 30 ? 0.01 : 0.0018)), e.clientX - r.left, e.clientY - r.top);
        return;
      }
      const now = performance.now();
      if (now - wheelT > 350) wheelAcc = 0;
      wheelT = now;
      wheelAcc += e.deltaY || e.deltaX;
      if (Math.abs(wheelAcc) >= 40) {
        hotStepRef.current(Math.sign(wheelAcc));
        wheelAcc = 0;
      }
    };
    const touches = new Map();
    let pinch = null;
    let drag = null;
    const onDown = (e) => {
      if (ui(e)) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) {
        const [a, b] = [...touches.values()];
        const r = wrap.getBoundingClientRect();
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: zoomRef.current, cx: (a.x + b.x) / 2 - r.left, cy: (a.y + b.y) / 2 - r.top };
        drag = null;
        return;
      }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
      // segurando o clique na horta com o regador (ou a semente): enche a barra que rega (ou planta) 4 de uma vez
      if (st.current.where === "farm") {
        const v = view.current;
        const r = wrap.getBoundingClientRect();
        const at = { c: Math.floor((v.cam + (e.clientX - r.left) / v.s) / FT), r: Math.floor(((e.clientY - r.top) / v.s - v.top) / FT) };
        if (farmInReach(at.c, at.r, st.current)) soakApi.current.start(at);
      }
      // segurando o clique na mina/madeireira: continua batendo no mesmo lugar
      if (isTop(st.current.where) && st.current.where !== "farm") {
        const d0 = drag;
        const fire = () => {
          if (d0.moved || drag !== d0) return;
          const v = view.current;
          const r = wrap.getBoundingClientRect();
          const c = Math.floor((v.cam + (d0.sx - r.left) / v.s) / FT);
          const row = Math.floor(((d0.sy - r.top) / v.s - v.top) / FT);
          if (farmInReach(c, row, st.current)) farmToolRef.current(c, row);
        };
        d0.holdT = setTimeout(() => {
          if (d0.moved || drag !== d0) return;
          d0.held = true;
          fire();
          d0.rep = setInterval(fire, HIT_EVERY);
        }, 380);
      }
    };
    const onMove = (e) => {
      if (!touches.has(e.pointerId)) return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && touches.size === 2) {
        const [a, b] = [...touches.values()];
        setZoom((pinch.z * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.d, pinch.cx, pinch.cy);
        return;
      }
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) return;
      if (!drag.moved) {
        drag.moved = true;
        soak.current = null;
        setDragging(true);
      }
      drag.x = e.clientX;
      drag.y = e.clientY;
      const v = view.current;
      v.panX -= dx / v.s;
      v.panY -= dy / v.s;
    };
    const onUp = (e) => {
      touches.delete(e.pointerId);
      if (touches.size < 2) pinch = null;
      if (drag && drag.id === e.pointerId) {
        clearTimeout(drag.holdT);
        clearInterval(drag.rep);
        // clique sem arrastar na horta: usa a ferramenta no quadradinho
        const soaked = soak.current && soak.current.done;
        soak.current = null;
        if (!drag.moved && !drag.held && !soaked && isTop(st.current.where)) {
          const v = view.current;
          const r = wrap.getBoundingClientRect();
          const wx = v.cam + (e.clientX - r.left) / v.s;
          const wy = (e.clientY - r.top) / v.s - v.top;
          const c = Math.floor(wx / FT);
          const row = Math.floor(wy / FT);
          const p = st.current;
          const pc = Math.floor(p.fx / FT);
          const pr = Math.floor((p.fy - 4) / FT);
          // a placa abre de qualquer distância
          if (isSign(p.where, c, row, placeLevel(gardenRef.current, p.where))) openSignRef.current(p.where);
          else if (p.where === "farm" && isCrate(c, row, placeLevel(gardenRef.current, "farm"))) crateRef.current.flip();
          // clique na loja da Rubi, estando na frente dela
          else if (spotRef.current?.act === "rubi" && inRubi(c, row, artRef.current.levels.mine)) actRef.current(spotRef.current);
          else if (farmInReach(c, row, p) || (heldApi.current.held().tool === "weed" && heldApi.current.topPlace(c, row).at)) {
            if (c !== pc || row !== pr) p.fdir = Math.abs(c - pc) >= Math.abs(row - pr) ? (c > pc ? "right" : "left") : row > pr ? "down" : "up";
            if (p.fdir === "left") p.face = -1;
            if (p.fdir === "right") p.face = 1;
            farmToolRef.current(c, row);
          } else say(tx("Chegue mais perto"));
        }
        // vaso na mão, fora da horta: o clique põe no lugar da prévia
        if (!drag.moved && e.type === "pointerup" && !isTop(st.current.where) && ["decor", "weed"].includes(heldApi.current.held().tool)) {
          const r = wrap.getBoundingClientRect();
          potMouse.current = { sx: e.clientX - r.left, sy: e.clientY - r.top, t: performance.now() };
          if (heldApi.current.held().tool === "weed") heldApi.current.plantWeed();
          else heldApi.current.use("down");
          if (e.pointerType === "touch") potMouse.current = null;
        }
        drag = null;
        setDragging(false);
      }
    };
    // mouse parado por 2 segundos: some da tela e larga o que estava marcando, até mexer de novo
    let restT = 0;
    let restAt = "";
    const rest = () => {
      wrap.dataset.mouse = "off";
      hoverTile.current = null;
      mouseAt.current = null;
    };
    const wake = (e) => {
      if (e.pointerType === "touch") return;
      const at = `${e.clientX},${e.clientY}`;
      if (e.type === "pointermove" && at === restAt) return; // a tela mexeu embaixo do mouse, ele não
      restAt = at;
      delete wrap.dataset.mouse;
      clearTimeout(restT);
      if (!e.buttons) restT = setTimeout(rest, MOUSE_REST); // segurando o botão ele não some
    };
    const WAKE = ["pointermove", "pointerdown", "pointerup", "wheel"];
    WAKE.forEach((k) => wrap.addEventListener(k, wake, { capture: true, passive: true }));
    restT = setTimeout(rest, MOUSE_REST);
    const onHover = (e) => {
      if (wrap.dataset.mouse) return;
      const v = view.current;
      const r = wrap.getBoundingClientRect();
      mouseAt.current = ui(e) || e.pointerType === "touch" ? null : { sx: e.clientX - r.left, sy: e.clientY - r.top };
      potMouse.current = ui(e) ? null : { sx: e.clientX - r.left, sy: e.clientY - r.top, t: performance.now() };
      if (!isTop(st.current.where)) return;
      hoverTile.current = { c: Math.floor((v.cam + (e.clientX - r.left) / v.s) / FT), r: Math.floor(((e.clientY - r.top) / v.s - v.top) / FT) };
    };
    const onLeave = () => {
      hoverTile.current = null;
      mouseAt.current = null;
      potMouse.current = null;
    };
    wrap.addEventListener("pointermove", onHover);
    wrap.addEventListener("pointerleave", onLeave);
    const onDbl = (e) => {
      if (ui(e)) return;
      view.current.panX = 0;
      view.current.panY = 0;
    };
    wrap.addEventListener("wheel", onWheel, { passive: false });
    wrap.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    wrap.addEventListener("dblclick", onDbl);
    return () => {
      wrap.removeEventListener("wheel", onWheel);
      wrap.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      wrap.removeEventListener("dblclick", onDbl);
      wrap.removeEventListener("pointermove", onHover);
      WAKE.forEach((k) => wrap.removeEventListener(k, wake, { capture: true }));
      clearTimeout(restT);
      wrap.removeEventListener("pointerleave", onLeave);
    };
  }, [setZoom, say]);
  const farmToolRef = useRef(() => {});
  // clique num quadradinho da horta: usa o item da mão (regador, semente) ou colhe
  farmToolRef.current = (c, r) => {
    const h = toolOfHeld();
    if (h.tool === "basket") return heldApi.current.use("down");
    if (st.current.where !== "farm") return h.tool === "weapon" ? attack() : zoneUse(h, c, r);
    if (h.tool === "weapon") return attack();
    if (h.seed && h.seed !== gardenRef.current.seed) updateGarden((g) => ({ g: { ...g, seed: h.seed }, ok: true }));
    farmUse(["seed", "can", "scythe", "humus", "dung"].includes(h.tool) ? h.tool : "hand", c, r);
  };
  const hotStepRef = useRef(() => {});
  hotStepRef.current = (d) => hotPickRef.current(HOT_ORDER[(HOT_ORDER.indexOf(hotRef.current) + d + HOT_ORDER.length * 9) % HOT_ORDER.length]);
  // escolheu um espaço (1 a 9 e 0 de cima, roda ou clique)
  const hotPickRef = useRef(() => {});
  hotPickRef.current = (i) => {
    setHot(i);
    sfx.play("tick");
    // mato na mão: diz como plantar
    const it = gardenRef.current.inv[i];
    if (it && weedOf(it.id) && st.current.where !== "mine") say(tx(isTop(st.current.where) ? "Clique num quadradinho de terra para plantar (ou aperte Num1)" : "Clique no chão de terra, num pote ou numa jardineira para plantar (ou aperte Num1)"));
  };

  // joystick: limpa os botões de baixo — só enquanto o Santuário está na tela
  // (o Santuário continua montado ao trocar de modo; antes a barra de baixo sumia)
  const appMode = useMode();
  useEffect(() => {
    const html = document.documentElement;
    const here = appMode === "arvore";
    html.classList.toggle("pw-joy-on", joy && here);
    html.classList.toggle("pw-sanct-touch", IS_TOUCH && here);
    return () => html.classList.remove("pw-joy-on", "pw-sanct-touch");
  }, [joy, appMode]);

  /* ---------- ações (fora e dentro de casa) ---------- */
  const act = useCallback(
    (s) => {
      const p = st.current;
      if (!s || p.busy || p.climb) return;
      const find = (list, id) => list.find((q) => q.id === id);
      switch (s.act) {
        case "enter":
          sfx.play("door");
          transition((q, list) => {
            const t = find(list, "exit");
            q.where = "in";
            q.x = t.x + 32;
            q.y = t.y;
            q.face = 1;
          });
          break;
        case "exit":
          sfx.play("door");
          transition((q, list) => {
            const t = find(list, "door");
            q.where = "out";
            q.x = t.x;
            q.y = t.y;
            q.face = 1;
          });
          break;
        case "deckOut":
          sfx.play("door");
          transition((q, list) => {
            const t = find(list, "deckdoor");
            q.where = "out";
            q.x = t.x + 16;
            q.y = t.y;
            q.face = 1;
          });
          break;
        case "deckIn":
          sfx.play("door");
          transition((q, list) => {
            const t = find(list, "deck");
            q.where = "in";
            q.x = t.x - 10;
            q.y = t.y;
            q.face = -1;
          });
          break;
        case "toCanopy":
          sfx.play("branch");
          transition((q) => {
            q.where = "canopy";
            q.x = 474;
            q.y = GROUND;
            q.face = 1;
          });
          break;
        case "crate":
          return crateRef.current.flip();
        case "plantPot":
          return heldApi.current.use("down");
        case "pot": {
          const q = (gardenRef.current.pots || []).find((x) => x.id === s.pot);
          if (!q) return;
          const b = q.plant;
          const now = Date.now();
          if (b && b.crop && stageOf(b) < 3) {
            const { ms } = ripeIn(b, Math.max(now, b.last), weatherRef.current.rain && q.where !== "in", q.humus || 0);
            return say(`${tx(CROPS[b.crop].name)}: ${tx("pronta em")} ${timeLeft(ms)}${isWet(b, now, weatherRef.current.rain && q.where !== "in") ? "" : ` · ${tx("terra seca: metade da velocidade")}`}${q.humus > now ? ` · ${tx("com minhocas")}` : ""}`);
          }
          if (b && b.type && !hasFruit(b, b.type, now)) {
            const stage = treeStage(b, now);
            const rainOn = weatherRef.current.rain && q.where !== "in";
            const left = potTreeIn(q, now, rainOn);
            return say(`${tx(TREE_NAMES[b.type])}: ${tx(TREE_STAGES[stage]).toLowerCase()}${left > 0 ? ` · ${tx(stage < 3 ? "adulta em" : "carrega de novo em")} ${timeLeft(left)}${rainOn || b.wetUntil > now ? ` · ${tx("terra molhada")}` : ""}${q.humus > now ? ` · ${tx("com minhocas")}` : ""}` : ""}`);
          }
          if (!b && q.town) return say(`${tx("Vaso da vila: os moradores plantam de novo em")} ${timeLeft(gardenRef.current.townAt + TOWN_MS - now)}`);
          const r = updateGarden((g) => (b ? harvestPot(g, q.id) : takePot(g, q.id)));
          if (!r.ok) return say(tx(r.msg || "Inventário cheio"));
          playAct("grab");
          sfx.play("pop");
          if (r.set) return heldApi.current.tookWeed(r.id, placeOfPot(q));
          if (!b) {
            potLog.current = { past: [...potLog.current.past, { put: false, pot: q }], next: [] };
            return sayItem([r.item, tx("Guardado na mochila")]);
          }
          sayItem([r.id || r.fruit, `+${r.n} ${tx(r.id ? itemInfo(r.id).name : FRUITS[plainId(r.fruit)].many)}${r.double ? ` · ${tx("o húmus dobrou!")}` : ""}`], ...(r.sapling ? [[r.sapling, `+1 ${tx(itemInfo(r.sapling).name).toLowerCase()}`]] : []), ...extraOf(r.id || r.fruit), ...essenceOf([r.id || r.fruit, r.n]));
          break;
        }
        case "frog": {
          const f = frog.current;
          if (!f.id || f.jump) return;
          const id = f.id;
          const r = updateGarden((g) => catchFrog(g, f.lake, id));
          if (!r.ok) return say(tx(r.msg || "Inventário cheio"));
          f.id = null;
          p.face = f.x < p.x ? -1 : 1;
          playAct("grab");
          sfx.play("catch");
          sayItem([`bicho:${id}`, `+1 ${tx(BICHOS[id].name)}`]);
          break;
        }
        case "blooms": {
          const r = updateGarden((g) => pickBlooms(g, s.list, 6));
          if (!r.ok) return say(tx(r.msg));
          playAct("grab");
          sfx.play("pop");
          sayItem([r.fruit, `+${r.n} ${tx(FRUITS[r.fruit].many)}`], ...(r.sapling ? [[r.sapling, `+1 ${tx(itemInfo(r.sapling).name).toLowerCase()}`]] : []), ...extraOf(r.fruit), ...essenceOf([r.fruit, r.n]));
          break;
        }
        case "fromCanopy":
          sfx.play("branch");
          p.sitting = false;
          setSitting(false);
          transition((q) => {
            q.where = "in";
            q.x = SKYLIGHT_X;
            q.y = 120;
            q.face = -1;
          });
          break;
        case "fruit": {
          // colhe as frutas (ou florzinhas) sem derrubar a árvore
          const { type, i, id } = s.tree;
          const r = updateGarden((g) => (id ? pickGrove(g, id, type) : pickTree(g, i, TREE_SPOTS.length, type)));
          if (r.ok) {
            sfx.play("pick");
            playAct("grab");
            sayItem([r.fruit, `+${r.n} ${tx(FRUITS[r.fruit].many)}`], ...(r.sapling ? [[r.sapling, `+1 ${tx(itemInfo(r.sapling).name).toLowerCase()}`]] : []), ...extraOf(r.fruit), ...essenceOf([r.fruit, r.n]));
          } else say(tx(r.msg || "Inventário cheio"));
          break;
        }
        case "sit":
          if (p.sitting) {
            p.sitting = false;
            setSitting(false);
          } else {
            sfx.play("tick");
            p.sitting = true;
            p.x = s.x;
            p.vx = 0;
            p.face = 1;
            setSitting(true);
          }
          break;
        case "stargaze":
          sfx.play("open");
          keys.current.clear();
          gaze.current.target = 1;
          setGazing(true);
          break;
        case "toVillage":
          sfx.play("rustle");
          transition((q) => {
            q.where = "village";
            q.x = VILLAGE_W - 100;
            q.y = GROUND;
            q.face = -1;
            setCine({ ...CINE.vila, id: Date.now() });
          });
          break;
        case "toHome":
          sfx.play("rustle");
          transition((q) => {
            q.where = "out";
            q.x = villageSignX(artRef.current.kind) + 24;
            q.y = GROUND;
            q.face = 1;
          });
          break;
        case "toShop":
          sfx.play("door");
          transition((q) => {
            q.where = "shop";
            q.x = 82;
            q.y = 212;
            q.face = 1;
          });
          break;
        case "fromShop":
          sfx.play("door");
          transition((q) => {
            q.where = "village";
            q.x = SHOP_DOOR.x;
            q.y = SHOP_DOOR.y;
            q.face = 1;
          });
          break;
        case "toForge":
          sfx.play("door");
          transition((q) => {
            q.where = "forge";
            q.x = 82;
            q.y = 212;
            q.face = 1;
          });
          break;
        case "fromForge":
          sfx.play("door");
          transition((q) => {
            q.where = "village";
            q.x = FORGE_X + 14;
            q.y = GROUND;
            q.face = 1;
          });
          break;
        case "toMage":
          sfx.play("door");
          transition((q) => {
            q.where = "mage";
            q.x = 82;
            q.y = 212;
            q.face = 1;
          });
          break;
        case "fromMage":
          sfx.play("door");
          transition((q) => {
            q.where = "village";
            q.x = MAGE_DOOR.x;
            q.y = MAGE_DOOR.y;
            q.face = 1;
          });
          break;
        case "toAlchemy":
          sfx.play("door");
          transition((q) => {
            q.where = "alchemy";
            q.x = 82;
            q.y = 212;
            q.face = 1;
          });
          break;
        case "fromAlchemy":
          sfx.play("door");
          transition((q) => {
            q.where = "village";
            q.x = HUT_DOOR.x;
            q.y = HUT_DOOR.y;
            q.face = 1;
          });
          break;
        case "alchemist":
          if (alchemist.current?.mode !== "sell") {
            // ainda está no caldeirão ou correndo para a bancada
            setBubble({ npc: ALCHEMIST.id, text: tx("Já vou, já vou!"), until: Date.now() + 1200 });
            break;
          }
          sfx.play("open");
          keys.current.clear();
          setBubble({ npc: ALCHEMIST.id, text: ALCHEMIST.lines[Math.floor(Math.random() * ALCHEMIST.lines.length)], until: Date.now() + 3200 });
          setAlchemyOpen(true);
          break;
        case "cauldron":
          sfx.play("water");
          say(nightRef.current ? tx("Blub, blub... o Mestre Nilson está de olho na receita") : tx("Blub, blub... O Mestre Nilson está passeando pela vila. À noite ele volta"));
          break;
        case "smith":
          sfx.play("open");
          keys.current.clear();
          setBubble({ npc: LEATHER.id, text: LEATHER.lines[Math.floor(Math.random() * LEATHER.lines.length)], until: Date.now() + 3200 });
          setForgeOpen(true);
          break;
        case "rubi":
          sfx.play("open");
          keys.current.clear();
          setBubble({ npc: RUBI.id, text: RUBI.lines[Math.floor(Math.random() * RUBI.lines.length)], until: Date.now() + 3200 });
          setRubiOpen(true);
          break;
        case "trade":
          sfx.play("open");
          keys.current.clear();
          setBubble({ npc: VENDOR.id, text: VENDOR.lines[Math.floor(Math.random() * VENDOR.lines.length)], until: Date.now() + 3200 });
          setShopOpen(true);
          break;
        case "talk": {
          const n = s.npc;
          sfx.play("tick");
          if (n.id === FROG.id) {
            keys.current.clear();
            setBubble({ npc: n.id, text: n.lines[Math.floor(Math.random() * n.lines.length)], until: Date.now() + 3200 });
            setTicketOpen(true);
            break;
          }
          if (n.id === "nilson") {
            const g = gardenRef.current;
            if (!g.orbs || !g.orbs.casa) {
              updateGarden((g2) => giveOrb(g2, "casa"));
              sfx.play("magic");
              setBubble({ npc: n.id, text: tx("Tome, jovem: o Orbe Casateleportador! Já coloquei no seu anel. Aperte 6 para voltar para casa."), until: Date.now() + 5200 });
              sayItem(["orb:casa", tx("Você ganhou o Orbe Casateleportador!")]);
              break;
            }
            if (Math.random() < 0.4) {
              setBubble({ npc: n.id, text: tx("Os outros dois orbes ainda dormem... volte no futuro."), until: Date.now() + 3800 });
              break;
            }
          }
          setBubble({ npc: n.id, text: n.lines[Math.floor(Math.random() * n.lines.length)], until: Date.now() + 3500 });
          break;
        }
        case "pole": {
          const P = pole.current;
          sfx.play("branch");
          if (P.held) {
            P.held = false;
            setPoleHeld(false);
            say(tx("Vara guardada"));
          } else {
            P.held = true;
            P.ang = 0;
            keys.current.clear();
            setPoleHeld(true);
            say(tx("← → inclinar a vara · A D andar · 1 guardar"));
          }
          break;
        }
        case "hunt":
          if (IS_TOUCH) return say(tx("A mata por enquanto só funciona com teclado"));
          keys.current.clear();
          sfx.play("open");
          setHuntOpen(true);
          break;
        case "toMine":
        case "toWoods":
          sfx.play(s.act === "toMine" ? "door" : "rustle");
          keys.current.clear();
          pole.current.held = false;
          setPoleHeld(false);
          zoneHits.current = {};
          transition((q) => {
            q.where = s.act === "toMine" ? "mine" : "woods";
            q.fx = ZONE_START.x;
            q.fy = ZONE_START.y;
            q.fdir = "up";
          });
          break;
        case "farm":
          sfx.play("rustle");
          keys.current.clear();
          transition((q) => {
            q.where = "farm";
            const { start } = farmLayout(placeLevel(gardenRef.current, "farm"));
            q.fx = start.x;
            q.fy = start.y;
            q.fdir = "up";
          });
          break;
        case "ride":
        case "rideDown": {
          p.drop = 0;
          const using = s.ride.cable && NPCS.find((n) => npcState.current[n.id].ride?.ride === s.ride);
          if (using) return say(`${using.name} ${tx("está usando: espere um pouquinho")}`);
          // caminhos da vila: escada, cipó, corda, cesto e teleférico, até a outra ponta
          sfx.play(s.ride.cable ? "open" : "branch");
          p.vx = 0;
          p.vy = 0;
          const len = rideLength(s.ride);
          p.climb = { ride: s.ride, len, d: s.end ? len : 0, dir: s.end ? -1 : 1 };
          break;
        }
        case "up":
        case "down": {
          sfx.play("branch");
          const other = find(artRef.current.spots, s.to || (s.act === "up" ? "down" : "up"));
          p.x = s.x;
          p.vx = 0;
          p.vy = 0;
          p.climb = { y0: p.y, y1: other.y, t: 0 };
          break;
        }
        case "soon":
          sfx.play("tick");
          say(`${tx(s.what || "Isso")} ${tx("ainda está fechada. Em breve!")}`);
          break;
        case "smelt":
          sfx.play("open");
          keys.current.clear();
          setSmeltOpen(true);
          break;
        case "cook":
          sfx.play("open");
          keys.current.clear();
          setCook(s.tab);
          break;
        case "books":
          sfx.play("open");
          keys.current.clear();
          setBookOpen(true);
          break;
        case "anvil":
          sfx.play("open");
          keys.current.clear();
          setAnvilOpen(true);
          break;
        case "anvilHit": {
          if (Date.now() - anvilHit.current < HIT_MS) break;
          const res = updateGarden((g) => hitAnvil(g));
          if (!res.ok) break;
          anvilHit.current = Date.now();
          Object.assign(st.current, { x: ANVIL_AT.stand, face: -1 });
          sfx.play("anvil");
          const t0 = performance.now() / 1000 + 0.08;
          for (let i = 0; i < (res.done ? 26 : 14); i++) glints.current.push({ x: ANVIL_AT.x + (Math.random() - 0.5) * 8, y: ANVIL_AT.y, vx: (Math.random() - 0.5) * 90, vy: -20 - Math.random() * 60, t0, star: res.done && i % 4 === 0, col: metalOf(res.id)[1 + (i % 3)] });
          if (res.done) sayItem([`ore:${res.id}`, `+${res.n} ${tx(ORES[res.id].name)}`]);
          break;
        }
        case "cellar":
          sfx.play("open");
          keys.current.clear();
          if (s.tab === "fazer") setBrewOpen(true);
          else setCellarTab(s.tab);
          break;
        case "chest":
          sfx.play("open");
          keys.current.clear();
          setChestOpen(true);
          break;
        case "hero":
          sfx.play("open");
          window.dispatchEvent(new Event("orbe-open-hero-menu"));
          break;
        case "wardrobe":
          sfx.play("open");
          keys.current.clear();
          window.dispatchEvent(new CustomEvent("orbe-open-hero-menu", { detail: "edit" }));
          break;
        case "notes":
          sfx.play("folder");
          window.dispatchEvent(new Event("orbe-open-notes"));
          break;
        case "pomodoro":
          sfx.play("tick");
          window.dispatchEvent(new Event("orbe-open-pomodoro"));
          break;
        case "sleep": {
          p.busy = true;
          sfx.play("hold");
          setSleeping(true);
          setTimeout(() => {
            setSanctuary({ night: nightRef.current ? "dia" : "noite" });
          }, 900);
          setTimeout(() => {
            setSleeping(false);
            p.busy = false;
          }, 2000);
          break;
        }
        default:
      }
    },
    [transition]
  );
  const actRef = useRef(act);
  actRef.current = act;

  // húmus nos matos plantados direto na terra
  const humusWeeds = (q) => {
    const r = updateGarden((g) => humusPot(g, q.id));
    if (!r.ok) return say(tx(r.msg));
    playAct("grab");
    sfx.play("dig");
    return sayItem([HUMUS_ID, `${tx("Minhocas na terra: matos com estrela")}: ${r.wild}`]);
  };
  humusWeedsRef.current = humusWeeds;

  /* ---------- pesca ---------- */
  // a água perto do personagem: o lago ou, na praia, o mar (do trapiche ou da areia)
  const waterNear = () => (artRef.current.kind === "praia" && st.current.x < SEA_WATER.x1 + REACH ? SEA_WATER : artRef.current.lake);
  const canFish = () => canFishAt(st.current, waterNear());
  const startFishGame = () => {
    const F = fishing.current;
    const G = newFishGame(F.fish);
    fishing.current = { ...F, phase: "game", G, at: performance.now(), seen: null, side: F.bx > st.current.x ? 1 : -1 };
    keys.current.clear();
    sfx.play("splash");
    setFishGame({ fish: G.fish, rules: G.rules, phase: G.phase, side: fishing.current.side, note: "", lines: G.lines, pulls: 0, result: "", haul: [] });
  };
  const quitFishGame = () => {
    fishing.current = { phase: "idle" };
    setFishGame(null);
  };
  // Num3, Espaço, clique ou toque enquanto o peixe está na linha (devolve true se era com ele)
  const fishTap = () => {
    const F = fishing.current;
    if (F.phase === "bite") startFishGame();
    else if (F.phase !== "game") return false;
    else if (F.G.phase === "play") pullLine(F.G, (performance.now() - F.at) / 1000);
    else if (F.G.phase !== "intro" && F.G.t - F.G.phaseAt > 0.5) quitFishGame(); // já acabou: fecha
    return true;
  };
  const fishPress = () => {
    const F = fishing.current;
    const now = performance.now() / 1000;
    if (F.phase === "idle") {
      if (!canFish()) return say(tx("Chegue mais perto da água para pescar"));
      keys.current.clear();
      fishing.current = { phase: "charge", t0: now };
      return;
    }
    if (fishTap()) return;
    if (F.phase === "wait" || F.phase === "cast") {
      fishing.current = { phase: "idle" };
      return say(tx("Você recolheu a linha"));
    }
  };
  const fishRelease = () => {
    const F = fishing.current;
    if (F.phase !== "charge") return;
    const now = performance.now() / 1000;
    const power = 0.5 - 0.5 * Math.cos((now - F.t0) * 3.4);
    const p = st.current;
    const L = waterNear();
    // na ponte e no trapiche tem água dos dois lados: joga para onde está olhando
    const dir = castDir(p, L);
    p.face = dir;
    const bx = p.x + dir * (24 + power * 200);
    if (bx < L.x0 + 6 || bx > L.x1 - 6) {
      fishing.current = { phase: "idle" };
      return say(tx(power < 0.5 ? "Fraco demais: o anzol caiu na terra" : "Longe demais!"));
    }
    sfx.play("cast");
    fishing.current = { phase: "cast", t0: now, bx, power, sea: Boolean(L.sea) };
  };
  const fishApi = useRef({});
  fishApi.current = { press: fishPress, release: fishRelease, tap: fishTap, quit: quitFishGame };

  /* ---------- barra de itens: 2 usa o que está na mão, 3 come ---------- */
  const toolOfHeld = () => {
    const h = heldAt(hotRef.current, gardenRef.current, st.current.where);
    if (h.id === "item" && h.info.kind === "seed") return { ...h, tool: "seed", seed: h.info.crop.id };
    if (h.id === "item" && h.item.id === HUMUS_ID) return { ...h, tool: "humus" };
    if (h.id === "item" && (h.info.kind === "dung" || h.info.kind === "basket")) return { ...h, tool: h.info.kind };
    if (h.id === "item" && h.info.kind === "decor") return { ...h, tool: "decor" };
    if (h.id === "item" && weedOf(h.item.id)) return { ...h, tool: "weed" };
    if (h.id === "empty") return { ...h, tool: "hand" };
    // na mina, a arma do Mineiro é uma picareta de verdade
    if (h.id === "weapon" && st.current.where === "mine" && weaponOf(heroClsRef.current) === "miner") return { ...h, tool: "pick" };
    return { ...h, tool: h.id };
  };
  const swing = (kind) => {
    playAct(kind);
    swingKind.current = kind;
    swingAt.current = performance.now() / 1000 + 0.1; // o risco sai quando o braço desce
    sfx.play("swing");
  };
  const heroClsRef = useRef(hero.cls);
  const flyRef = useRef(null);
  heroClsRef.current = hero.cls;
  const drink = ({ potion: { id }, stars }) => {
    const r = updateGarden((g) => drinkPotion(g, id, Date.now(), stars));
    if (!r.ok) return say(tx(r.msg));
    playAct("eat");
    sfx.play("spell");
    const p = st.current;
    const [x, y] = isTop(p.where) ? [p.fx, p.fy] : [p.x, p.y];
    for (let i = 0; i < 16; i++) glints.current.push({ x: x + (Math.random() - 0.5) * 24, y: y - 6 - Math.random() * 28, vx: (Math.random() - 0.5) * 34, vy: -12 - Math.random() * 26, t0: performance.now() / 1000, col: i % 3 ? POTIONS[id].color : "#ffffff" });
    sayItem([potionItem(id, stars), `${tx(POTIONS[id].name)}: ${tx(POTIONS[id].note)} · +${STAR_MS[stars] / 60000} min`]);
  };
  // saquinho de bombas: joga uma para a frente; ela estoura onde cai
  const throwBomb = () => {
    const now = performance.now() / 1000;
    if (now - lastAttack.current < 0.45) return;
    lastAttack.current = now;
    if (!updateGarden((g) => removeItem(g, BOMB_ID, 1)).ok) return;
    playAct("cast");
    sfx.play("swing");
    setTimeout(() => {
      const p = st.current;
      const farm = isTop(p.where);
      const [dx, dy] = farm ? FACE[p.fdir] || FACE.down : sideShot(p);
      const x = farm ? p.fx : p.x;
      const y = farm ? p.fy : p.y;
      // de cima: voa 2 quadradinhos e meio; de lado: faz um arco até o chão
      shots.current.push({ kind: "bomb", x0: x + dx * 10, y0: farm ? y : y - 22, vx: dx * (farm ? 130 : 150), vy: farm ? dy * 130 : -120 + Math.min(0, dy) * 60, floor: p.air ? GROUND : p.y, farm, t0: performance.now() / 1000, where: p.where });
    }, 170);
  };
  // onde a bomba caiu: na mina, quebra os minérios em volta (3 x 3)
  blastRef.current = (q) => {
    blasts.current.push({ x: q.x, y: q.y, t0: performance.now() / 1000, where: q.where });
    sfx.play("boom");
    if (q.where !== "mine") return;
    const c = Math.floor(q.x / FT);
    const r = Math.floor((q.y - 4) / FT);
    const lv = placeLevel(gardenRef.current, "mine");
    const now = Date.now();
    const got = {};
    let full = null;
    const near = new Set([-1, 0, 1].flatMap((dr) => [-1, 0, 1].map((dc) => oreAt(c + dc, r + dr, lv))));
    near.forEach((i) => {
      if (i < 0 || oreBack(gardenRef.current, i, now) > 0) return;
      const res = updateGarden((g) => mineOre(g, i, now));
      if (!res.ok) return void (full = res.msg);
      delete zoneHits.current[`mine:${i}`];
      const id = minedItem(res.type);
      got[id] = (got[id] || 0) + 1;
    });
    if (Object.keys(got).length) sayItem(...Object.entries(got).map(([id, n]) => [id, `+${n} ${tx(itemInfo(id).name)}`]));
    else if (full) say(tx(full));
  };
  // Num 2: ataca com a arma da habilidade (arqueiro: flecha · mago: magia · guerreiro: espada; a raça pode mudar a arma)
  const hitsZone = (h) => {
    const w = st.current.where;
    if (!isTop(w) || w === "farm" || (h.tool !== "pick" && h.tool !== "axe")) return false;
    const t = farmTarget();
    return !isZoneGate(t.c, t.r) && !isSign(w, t.c, t.r, placeLevel(gardenRef.current, w));
  };
  const attack = () => {
    if (fishing.current.phase === "game") return;
    const now = performance.now() / 1000;
    if (now - lastAttack.current < 0.32 / perksRef.current.swing) return;
    lastAttack.current = now;
    const h = toolOfHeld();
    if (h.id === "item" && h.item.id === BOMB_ID) {
      lastAttack.current = 0;
      return throwBomb();
    }
    const p = st.current;
    // picareta e machado batem de verdade no minério ou na árvore da frente
    if (hitsZone(h)) {
      const t = farmTarget();
      return zoneUse(h, t.c, t.r);
    }
    if (h.tool !== "weapon") return swing(h.id === "empty" || h.tool === "hand" ? "punch" : h.tool === "scythe" ? "slash" : h.tool === "pick" || h.tool === "axe" ? "chop" : "bonk"); // sem a arma: bate com o que tem na mão
    const kind = ATTACK[weaponOf(heroClsRef.current)] || "sword";
    if (kind === "sword") return swing("slash");
    if (kind === "pick") return swing("chop");
    playAct(kind === "arrow" ? "bow" : "cast");
    // o tiro sai no momento em que o braço solta
    setTimeout(() => {
      const farm = isTop(p.where);
      const [dx, dy] = farm ? FACE[p.fdir] || FACE.down : sideShot(p);
      const x = farm ? p.fx : p.x;
      const y = farm ? p.fy - 12 - p.z : p.y - 14;
      const speed = (kind === "arrow" ? 280 : kind === "spell" ? 170 : kind === "star" ? 190 : 150) * perksRef.current.shot;
      shots.current.push({ kind, x: x + dx * 14, y: farm ? y : y + dy * 14, vx: dx * speed, vy: dy * speed + (kind === "arrow" && !farm && !dy ? -45 : 0), t0: performance.now() / 1000, where: p.where, grav: kind === "arrow" && !farm });
      sfx.play(kind === "arrow" ? "bow" : kind === "spell" || kind === "star" ? "spell" : "leaves");
    }, 170);
  };
  const potLog = useRef({ past: [], next: [] });
  const logPot = (entry) => (potLog.current = { past: [...potLog.current.past, entry], next: [] });
  /* ---------- matos da mochila: num vaso, num canteiro ou direto na terra ---------- */
  const tookWeed = (item, at) => {
    logPot({ put: false, weed: item, at });
    sayItem([item, tx("Voltou para a mochila")]);
  };
  const putWeed = (item, at) => {
    const q = at.pot && (gardenRef.current.pots || []).find((x) => x.id === at.pot);
    const r = updateGarden((g) => setWeed(g, item, at));
    if (!r.ok) return say(tx(r.msg || "Já tem planta aqui"));
    playAct("grab");
    sfx.play("dig");
    logPot({ put: true, weed: item, at: q ? placeOfPot(q) : at });
    sayItem([item, `${tx(itemInfo(plainId(item)).name)}: ${tx("no lugar!")}`]);
  };
  // onde um mato da mão iria neste quadradinho da horta ou da madeireira: { at } ou { msg }
  const topPlace = (c, r) => {
    const G = gardenRef.current;
    const w0 = st.current.where;
    const lv = placeLevel(G, w0);
    if (w0 === "mine") return { msg: "Aqui é só pedra: plante os matos na terra" };
    const at = { where: w0, x: (c + 0.5) * FT, y: (r + 1) * FT };
    if (w0 === "farm") {
      const tile = bedIndex(c, r, lv);
      if (tile >= 0) return G.tiles[tile] ? { msg: "Já tem planta aqui" } : { at: { tile } };
      return farmSolid(c, r, lv) || r >= farmLayout(lv).fence.r1 ? { msg: "Aqui não dá para plantar" } : { at };
    }
    return isZoneGate(c, r) || treeAt(c, r, lv) >= 0 || zoneSolid("woods", c, r, { level: lv, trees: woodsTrees(G, TREE_SPOTS.length), mined: [], now: Date.now() }) ? { msg: "Aqui não dá para plantar" } : { at };
  };
  // vista de cima: pega o mato do chão deste quadradinho ou planta o que está na mão. false = nada a fazer aqui
  const topWeed = (c, r) => {
    const w0 = st.current.where;
    const q = wildAt(gardenRef.current, w0, c, r);
    if (q) {
      const res = updateGarden((g) => harvestPot(g, q.id));
      if (!res.ok) return say(tx(res.msg || "Inventário cheio")), true;
      playAct("grab");
      sfx.play("pop");
      tookWeed(res.id, placeOfPot(q));
      return true;
    }
    const h = toolOfHeld();
    if (h.tool !== "weed") return false;
    const spot = topPlace(c, r);
    // canteiro ocupado: segue para a colheita
    if (spot.msg) return w0 === "farm" && bedIndex(c, r, placeLevel(gardenRef.current, "farm")) >= 0 ? false : (say(tx(spot.msg)), true);
    putWeed(h.item.id, spot.at);
    return true;
  };
  // de lado: no vaso vazio embaixo do mouse ou no chão, onde a prévia mostra
  const weedAim = () => {
    const p = st.current;
    if (isTop(p.where) || p.busy || p.climb || p.swim || p.sitting) return null;
    const M = potMouse.current;
    if (M) {
      const v = view.current;
      const x = v.cam + M.sx / v.s;
      const y = M.sy / v.s - v.top;
      const q = potsAt(gardenRef.current, p.where, artRef.current.kind).findLast((k) => !k.plant && Math.abs(k.x - x) <= POT_SIZE[k.kind][0] / 2 + 3 && y < k.y + 4 && y > k.y - POT_SIZE[k.kind][1] - 22);
      if (q) return { pot: q.id, x: q.x, y: q.y - POT_SIZE[q.kind][1] + 2, msg: null };
    }
    if (!WILD_PLACES.includes(p.where)) return null;
    return potAim(WILD);
  };
  const plantWeed = () => {
    const h = toolOfHeld();
    const p = st.current;
    if (h.tool !== "weed") return;
    if (isTop(p.where)) {
      const t = farmTarget();
      return topWeed(t.c, t.r);
    }
    const at = weedAim();
    if (!at) return p.busy || p.climb || p.swim || p.sitting || p.air ? undefined : say(tx(p.bridge ? "Na ponte não tem terra: plante na terra firme" : "Aqui não tem terra: ponha o mato num pote ou numa jardineira"));
    if (at.msg) return say(tx(at.msg));
    if (Math.abs(at.x - p.x) > 4) p.face = Math.sign(at.x - p.x);
    const { msg: _msg, ...place } = at;
    return putWeed(h.item.id, at.pot ? { pot: at.pot } : place);
  };
  // desfaz ou refaz um mato posto ou pego
  const weedUndo = (last, put) => {
    const { weed, at } = last;
    const G = gardenRef.current;
    const q = at.tile === undefined && (G.pots || []).find((x) => x.where === at.where && x.scene === at.scene && x.x === Math.round(at.x) && x.y === Math.round(at.y));
    const b = at.tile !== undefined ? G.tiles[at.tile] : q && q.plant;
    if (put) return updateGarden((g) => setWeed(g, weed, at.tile !== undefined ? at : at.vase ? { pot: q ? q.id : "nenhum" } : at));
    if (!b || !b.set || b.crop !== weedOf(weed)) return { ok: false };
    return updateGarden((g) => (q ? harvestPot(g, q.id) : harvestAt(g, at.tile)));
  };
  // vaso perto: planta, rega, colhe ou tira o que está nele. Devolve false se o item não serve para vasos
  const tendPot = (h, q) => {
    const b = q.plant;
    if (h.tool === "weed") {
      if (b) return false;
      putWeed(h.item.id, { pot: q.id });
      return true;
    }
    if (q.kind === WILD && !["axe", "pick", "scythe"].includes(h.tool)) return false;
    const sapling = saplingOf(h);
    const done = (r, act, sound) => {
      if (!r.ok) say(`${tx(r.msg || "Inventário cheio")}${r.left ? ` (${tx("de novo em")} ${timeLeft(r.left)})` : ""}`);
      else {
        playAct(act);
        sfx.play(sound);
      }
      return r.ok;
    };
    if (h.tool === "seed" && q.kind === "jardineira" && !b) return say(tx("A jardineira é para árvores: plante uma muda. Sementes vão no pote")), true;
    if (h.tool === "seed" || sapling) {
      if (h.seed && h.seed !== gardenRef.current.seed) updateGarden((g) => ({ g: { ...g, seed: h.seed }, ok: true }));
      const r = updateGarden((g) => headStart(g, plantPot(g, q.id, sapling), perksRef.current.sprout));
      if (done(r, "grab", "dig")) sayItem([r.item, `${tx(itemInfo(r.item).name)}: ${tx(q.kind === "pote" ? "plantada no pote" : "plantada! Em 12 horas vira árvore")}`]);
      return true;
    }
    if (h.tool === "dung") {
      const r = updateGarden((g) => dungAt(g, { pot: q.id }));
      if (!r.ok) return say(tx(r.msg)), true;
      dungFx.current(["grab", q.x, q.y - 26, q.kind === "pote" ? 26 : 46]);
      sayItem([DUNG_ID, tx(b.crop ? "Cresceu na hora! Já dá para colher" : "A muda virou árvore adulta na hora!")]);
      return true;
    }
    if (h.tool === "can" && b) {
      if (done(updateGarden((g) => waterPot(g, q.id)), "water", "water")) sayItem([canArt(gardenRef.current), tx(b.type ? (FRUIT_OF[b.type] ? "Árvore regada: frutas e flores 1,5x mais rápido por 12 horas" : "Árvore regada: cresce 1,5x mais rápido por 12 horas") : "Terra molhada: cresce 2x mais rápido por 30 minutos")]);
      return true;
    }
    if (["axe", "pick", "scythe"].includes(h.tool) && b) {
      const adult = b.type && treeStage(b) === 3;
      if (adult && h.tool !== "axe") return say(tx("Use o machado para cortar a árvore")), true;
      swing(h.tool === "scythe" ? "slash" : "chop");
      if (adult) {
        const key = `vaso:${q.id}`;
        const n = (zoneHits.current[key] || 0) + 1;
        zoneHits.current[key] = n;
        if (n < hitsWith(treeHits(gardenRef.current), perksRef.current)) return sfx.play("clink"), true;
        delete zoneHits.current[key];
      }
      const r = updateGarden((g) => clearPot(g, q.id));
      if (!r.ok) return say(tx(r.msg || "Inventário cheio")), true;
      sfx.play("pop");
      if (r.set) return tookWeed(r.id, placeOfPot(q)), true;
      if (r.wood) sayItem([r.item, `+${r.wood} ${tx(itemInfo(r.item).name).toLowerCase()}`], ...(r.muda ? [[r.sapling, `+${r.muda} ${tx(r.muda > 1 ? "mudas" : "muda")}`]] : []), ...(r.fruits ? [[r.fruit, `+${r.fruits} ${tx(FRUITS[plainId(r.fruit)].many)}`]] : []));
      else if (r.back) sayItem([r.back, tx("Voltou para a mochila")]);
      else if (r.id) sayItem([r.id, `+${r.n} ${tx(itemInfo(r.id).name)}`], ...extraOf(r.id), ...essenceOf([r.id, r.n]));
      return true;
    }
    return false;
  };
  // Ctrl+Z e Ctrl+Y: desfaz e refaz pôr e guardar os vasos
  const potUndo = (redo) => {
    const L = potLog.current;
    const from = redo ? L.next : L.past;
    const last = from[from.length - 1];
    if (!last) return false;
    if (last.list) {
      potLog.current = redo ? { past: [...L.past, last], next: from.slice(0, -1) } : { past: from.slice(0, -1), next: [...L.next, last] };
      crateRef.current.flip(false);
      return true;
    }
    if (last.weed) {
      const back = last.put === redo;
      const r = weedUndo(last, back);
      // não deu mais (alguém já mexeu ali): esquece este passo
      potLog.current = redo ? { past: r.ok ? [...L.past, last] : L.past, next: from.slice(0, -1) } : { past: from.slice(0, -1), next: r.ok ? [...L.next, last] : L.next };
      if (!r.ok) return say(tx(r.msg || "Não deu para desfazer")), true;
      sfx.play("dig");
      sayItem([last.weed, tx(back ? "De volta ao lugar" : "Voltou para a mochila")]);
      return true;
    }
    // o vaso ganha outro nome ao voltar: procura pelo lugar
    const { pot } = last;
    const same = (gardenRef.current.pots || []).find((x) => x.where === pot.where && x.scene === pot.scene && x.kind === pot.kind && x.x === pot.x && x.y === pot.y);
    const put = last.put === redo;
    const r = updateGarden((g) => (put ? placePot(g, pot.kind, pot) : takePot(g, same && same.id)));
    if (!r.ok) {
      say(tx(r.msg || "Não deu para desfazer"));
      return true;
    }
    potLog.current = redo ? { past: [...L.past, last], next: from.slice(0, -1) } : { past: from.slice(0, -1), next: [...L.next, last] };
    sfx.play("dig");
    sayItem([`decor:${pot.kind}`, tx(put ? "De volta ao lugar" : "Guardado na mochila")]);
    return true;
  };
  const potUndoRef = useRef(potUndo);
  potUndoRef.current = potUndo;
  // vaso na mão: onde ele vai ficar. Segue o mouse (até POT_REACH do personagem) ou fica no lugar do personagem
  const potMouse = useRef(null); // { sx, sy, t } na tela; sai de cena quando o personagem anda
  const potAim = (kind) => {
    const p = st.current;
    if (isTop(p.where) || p.busy || p.climb || p.swim || p.sitting || !POT_PLACES.includes(p.where)) return null;
    const M = potMouse.current;
    const half = { pote: 8, jardineira: 20 }[kind] || 5;
    let at = { x: Math.round(p.x), y: Math.round(p.y) };
    let msg = null;
    if (M) {
      const v = view.current;
      const [grid, G] = p.where === "out" ? [artRef.current.grids.out, GRID_OUT] : inCellar(p) ? [artRef.current.villageGrids.cellar, GRID_CELLAR] : inKitchen(p) ? [artRef.current.villageGrids.kitchen, GRID_KITCHEN] : p.where === "in" ? [artRef.current.grids.in, GRID_IN] : [artRef.current.villageGrids[p.where], p.where === "village" ? GRID_VILLAGE : GRID_CANOPY];
      // os matos vão em qualquer ponto da tela; os vasos, só perto do personagem
      const far = kind === WILD ? 1e4 : POT_REACH;
      const x = Math.round(clamp(v.cam + M.sx / v.s, p.x - far, p.x + far));
      const my = clamp(M.sy / v.s - v.top, p.y - far * 0.8, p.y + far * 0.8);
      const y = floorUnder(grid, G, x, my, half);
      if (y === null) msg = kind === WILD ? "Aqui não tem terra: ponha o mato num pote ou numa jardineira" : "Aqui não tem chão para o vaso";
      at = { x, y: y === null ? Math.round(my) : y };
    } else if (p.air || p.bridge) return null;
    const L = p.where === "out" ? artRef.current.lake : null;
    // matos: só na terra, nada de tábuas e andares
    if (!msg && kind === WILD && at.y !== GROUND) msg = "Aqui não tem terra: ponha o mato num pote ou numa jardineira";
    if (!msg && L && at.x > L.x0 - 8 && at.x < L.x1 + 8 && at.y > GROUND - 30) msg = kind === WILD ? "Na água não: plante na terra firme" : "Na água não: ponha os vasos na terra firme";
    // mato não atrapalha a passagem: pode ficar na frente de portas e placas
    const spot = kind !== WILD && artRef.current.spots.some((q) => q.where === p.where && Math.abs(q.y - at.y) < 8 && Math.abs(q.x - at.x) < q.w / 2 + half);
    if (!msg && (spot || (kind !== WILD && p.where === "village" && BRIDGES.some((b) => at.x > b.x0 - 8 && at.x < b.x1 + 8 && Math.abs(bridgeY(b, at.x) - at.y) < 14)))) msg = "Aqui atrapalha a passagem: ponha um pouco para o lado";
    const place = { where: p.where, scene: p.where === "out" ? artRef.current.kind : undefined, ...at };
    if (!msg) {
      const r = kind === WILD ? setWeed(gardenRef.current, toolOfHeld().item?.id, place) : placePot(gardenRef.current, kind, place);
      if (!r.ok) msg = r.msg;
    }
    return { ...place, msg };
  };
  // põe no chão o vaso que está na mão, onde a prévia mostra
  const putPot = (kind) => {
    const p = st.current;
    if (p.busy || p.climb || p.swim || p.sitting) return;
    if (isTop(p.where)) return say(tx("Ponha os vasos na casa, na vila, no topo da copa ou no caminho de fora"));
    const at = potAim(kind);
    if (!at) return p.bridge ? say(tx("Na ponte não: ponha os vasos na terra firme")) : p.air ? undefined : say(tx("Aqui não dá para pôr vasos"));
    if (at.msg) return say(tx(at.msg));
    const r = updateGarden((g) => placePot(g, kind, at));
    if (!r.ok) return say(tx(r.msg));
    if (Math.abs(at.x - p.x) > 4) p.face = Math.sign(at.x - p.x);
    playAct("grab");
    sfx.play("dig");
    potLog.current = { past: [...potLog.current.past, { put: true, pot: r.pot }], next: [] };
    sayItem([`decor:${kind}`, tx(kind === "pote" ? "No lugar! Agora plante uma semente nele" : "No lugar! Agora plante uma muda nela")]);
  };
  // Num 5: destrói o vaso perto (o pote ou a jardineira e o que estiver plantado voltam para a mochila)
  const smash = () => {
    if (fishing.current.phase !== "idle") return;
    const p = st.current;
    const q = potNear(p, gardenRef.current, artRef.current.kind);
    if (!q) return say(tx("Chegue perto de um pote ou de uma jardineira para destruir"));
    if (q.town) return say(tx("Este vaso é da vila"));
    if (Math.abs(q.x - p.x) > 4) p.face = Math.sign(q.x - p.x);
    swing("bonk");
    const b = q.plant;
    if (q.kind === WILD) {
      const r = updateGarden((g) => harvestPot(g, q.id));
      if (!r.ok) return say(tx(r.msg || "Inventário cheio"));
      sfx.play("pop");
      return tookWeed(r.id, placeOfPot(q));
    }
    if (b && b.type && treeStage(b) === 3) {
      // árvore adulta: os mesmos golpes do machado
      const key = `vaso:${q.id}`;
      const n = (zoneHits.current[key] || 0) + 1;
      zoneHits.current[key] = n;
      if (n < hitsWith(treeHits(gardenRef.current), perksRef.current)) return sfx.play("clink");
      delete zoneHits.current[key];
    }
    // tudo ou nada: sem espaço na mochila, o vaso fica inteiro
    let got = {};
    const r = updateGarden((g) => {
      if (b) got = clearPot(g, q.id);
      if (b && !got.ok) return { ...got, g };
      const t = takePot(b ? got.g : g, q.id);
      return t.ok ? t : { ...t, g };
    });
    if (!r.ok) return say(tx(r.msg || "Inventário cheio"));
    sfx.play("pop");
    // caquinhos de barro
    const t0 = performance.now() / 1000;
    for (let i = 0; i < 14; i++) glints.current.push({ x: q.x + (Math.random() - 0.5) * (q.kind === "pote" ? 18 : 36), y: q.y - 3 - Math.random() * 12, vx: (Math.random() - 0.5) * 70, vy: -20 - Math.random() * 40, t0, col: ["#b5613a", "#d98452", "#7a3d22", "#5a3719"][i % 4] });
    potLog.current = { past: [...potLog.current.past, { put: false, pot: { ...q, plant: null } }], next: [] };
    sayItem(
      [r.item, tx(q.kind === "pote" ? "Pote desfeito: voltou para a mochila" : "Jardineira desfeita: voltou para a mochila")],
      ...(got.wood ? [[got.item, `+${got.wood} ${tx(itemInfo(got.item).name).toLowerCase()}`]] : []),
      ...(got.muda ? [[got.sapling, `+${got.muda} ${tx(got.muda > 1 ? "mudas" : "muda")}`]] : []),
      ...(got.fruits ? [[got.fruit, `+${got.fruits} ${tx(FRUITS[plainId(got.fruit)].many)}`]] : []),
      ...(got.back ? [[got.back, `+1 ${tx(itemInfo(got.back).name).toLowerCase()}`]] : []),
      ...(got.id ? [[got.id, `+${got.n} ${tx(itemInfo(got.id).name)}`]] : [])
    );
  };
  // Num 3: usa o item da mão (joga a vara, rega, planta, come verduras e frutas...)
  const useItem = (phase = "down") => {
    if (phase === "up") soak.current = null;
    if (fishing.current.phase === "game") return phase === "down" && fishTap();
    const h = toolOfHeld();
    if (h.id === "item" && h.item.id === WHISTLE_ID) {
      if (phase !== "down") return;
      playAct("grab");
      sfx.play("whistle");
      return sayItem([WHISTLE_ID, tx("O Jabu só escuta o apito lá na mata")]);
    }
    const p = st.current;
    const farm = isTop(p.where);
    if (farm && phase === "down") {
      const tgt = farmTarget();
      if (isSign(p.where, tgt.c, tgt.r, placeLevel(gardenRef.current, p.where))) return openSignRef.current(p.where);
    }
    if (h.tool === "basket") {
      if (phase !== "down") return;
      // com esterco na mochila, cada Num3 põe mais um (+100); sem, só diz quanto tem
      if (gardenRef.current.dung > 0 && !countItem(gardenRef.current, DUNG_ID)) return sayItem([`${BASKET_ID}-cheio`, `${gardenRef.current.dung} ${tx("de esterco")} · ${tx("passe perto das plantas e mudas que o cesto derrama")}`]);
      const r = updateGarden((g) => loadBasket(g));
      if (!r.ok) return say(tx(r.msg));
      playAct("grab");
      sfx.play("drop");
      return sayItem([`${BASKET_ID}-cheio`, `+${r.n} · ${tx("Esterco no cesto")}: ${r.g.dung}`]);
    }
    if (h.tool === "humus" && !farm) {
      if (phase !== "down") return;
      const q = potNear(p, gardenRef.current, artRef.current.kind);
      if (!q) return say(tx("Use o húmus num canteiro da horta, num vaso ou num mato plantado"));
      if (q.kind === WILD) return humusWeeds(q);
      const r = updateGarden((g) => humusPot(g, q.id));
      if (!r.ok) return say(`${tx(r.msg)}${r.left ? ` (${tx("por mais")} ${timeLeft(r.left)})` : ""}`);
      playAct("grab");
      sfx.play("dig");
      return sayItem([HUMUS_ID, tx("Minhocas no vaso: cresce 2x mais rápido por 12 horas e a colheita ganha estrela")]);
    }
    if (h.tool === "humus" && p.where !== "farm") {
      if (phase !== "down") return;
      const tgt = farmTarget();
      const q = wildAt(gardenRef.current, p.where, tgt.c, tgt.r);
      return q ? humusWeeds(q) : say(tx("Use o húmus num canteiro da horta, num vaso ou num mato plantado"));
    }
    if (farm && p.where !== "farm" && phase === "down" && h.tool !== "weapon" && !(h.id === "item" && (EDIBLE[h.item.id] || h.info.potion || h.item.id === BOMB_ID))) {
      const tgt = farmTarget();
      return zoneUse(h, tgt.c, tgt.r);
    }
    if (h.tool === "rod") {
      if (farm) return phase === "down" && say(tx("Pesque perto da água"));
      return phase === "down" ? fishPress() : fishRelease();
    }
    if (phase !== "down") return;
    if (h.id === "item" && h.item.id === BOMB_ID) return throwBomb();
    if (h.tool === "decor") return putPot(h.info.pot);
    const pot = potToPlant(h, p, gardenRef.current, artRef.current.kind) || potNear(p, gardenRef.current, artRef.current.kind);
    if (pot && tendPot(h, pot)) return;
    if (h.tool === "weapon") return say(tx(IS_TOUCH ? "Para usar a arma, toque no 2" : "Para usar a arma, aperte Num2"));
    if (h.id === "item" && h.info.potion) return drink(h.info);
    if (h.id === "item" && EDIBLE[h.item.id]) {
      const r = updateGarden((g) => eatItem(g, h.item.id));
      if (r.ok) {
        playAct("eat");
        sfx.play("eat");
        sayItem([h.item.id, `${tx("Nham! Comeu")}: ${tx(h.info.name).toLowerCase()}`]);
      }
      return;
    }
    if (h.tool === "weed" && !farm) return plantWeed();
    if (h.seed && h.seed !== gardenRef.current.seed) updateGarden((g) => ({ g: { ...g, seed: h.seed }, ok: true }));
    if (farm) {
      const tgt = farmTarget();
      if (h.tool === "can") soakStart();
      if (h.tool === "seed") {
        // planta uma já no aperto; segurando, completa 4
        const idx = bedIndex(tgt.c, tgt.r, placeLevel(gardenRef.current, "farm"));
        const before = gardenRef.current.tiles[idx];
        farmUse("seed", tgt.c, tgt.r);
        soakStart();
        if (soak.current && gardenRef.current.tiles[idx] !== before) soak.current.first = idx;
        return;
      }
      if (h.tool === "can" || h.tool === "scythe" || h.tool === "humus" || h.tool === "dung" || h.tool === "hand" || h.tool === "weed") return farmUse(h.tool === "weed" ? "hand" : h.tool, tgt.c, tgt.r);
    } else if (h.tool === "can") {
      if (atShore(st.current, waterNear())) {
        updateGarden((g) => ({ g: refillCan(g), ok: true }));
        playAct("dip");
        sfx.play("splash");
        return sayItem([canArt(gardenRef.current), tx("Regador cheio!")]);
      }
      playAct("water");
      return say(tx("Regue as plantas na horta (ou encha o regador na beira do lago)"));
    } else if (h.tool === "seed") return say(tx("Plante na horta ou num pote"));
    else if (h.tool === "dung") return say(tx("Use o esterco de frente para uma planta ou muda que está crescendo"));
    else if (h.tool === "scythe") {
      swing("slash");
      return say(tx("A foice colhe as plantas e os matos da horta"));
    } else if (h.tool === "pick" || h.tool === "axe") {
      swing("chop");
      return say(tx(h.tool === "pick" ? "A picareta quebra os minérios da mina" : "O machado corta as árvores da madeireira"));
    }
    else if (h.tool === "hand") return say(tx("Mão vazia: escolha um item (1 a 9, roda do mouse ou a barra)"));
    if (h.id === "item") return say(tx("Isso não dá para usar aqui: venda na lojinha da vila"));
    if (h.id === "empty") say(tx("Espaço vazio na barra"));
  };
  // cesto de adubo na mão: perto das plantas e mudas que crescem, derrama e cada uma cresce uma fase por segundo
  const spillT = useRef({ drip: 0, grow: 0, fed: {} }); // fed = quando cada lugar recebeu adubo pela última vez
  const spill = () => {
    const G = gardenRef.current;
    const p = st.current;
    if (!(G.dung > 0) || p.busy || p.climb || modalOpen()) return;
    if (toolOfHeld().tool !== "basket" && G.inv[HAND_L]?.id !== BASKET_ID) return;
    const now = performance.now() / 1000;
    const S = spillT.current;
    if (now < S.drip) return;
    S.drip = now + 0.07;
    const top = isTop(p.where);
    const x = top ? p.fx : p.x;
    const y = top ? p.fy : p.y;
    const c = Math.floor(p.fx / FT);
    const r = Math.floor((p.fy - 4) / FT);
    // `near` = já derrama; `list` = o que ainda pode crescer: [lugar, x, y, largura]
    let near = false;
    let list = [];
    if (p.where === "farm") {
      const area = reapArea(c, r, placeLevel(G, "farm"));
      near = area.length > 0;
      list = area.filter((i) => G.tiles[i] && growing(G, { tile: i })).map((i) => { const q = tileOfIndex(i); return [{ tile: i }, (q.c + 0.5) * FT, (q.r + 0.6) * FT, 26]; });
    } else if (p.where === "woods") {
      list = TREE_SPOTS.flatMap((q, i) => (inZoneLevel(q, artRef.current.levels.woods) && Math.hypot(q.c - c, q.r - r) < 2.3 && growing(G, { tree: i, of: TREE_SPOTS.length }) ? [[{ tree: i, of: TREE_SPOTS.length }, (q.c + 0.5) * FT, (q.r + 0.6) * FT, 40]] : []));
    } else {
      const q = potGrowing(p, G, artRef.current.kind);
      if (q) list = [[{ pot: q.id }, q.x, q.y - 26, q.kind === "pote" ? 26 : 46]];
    }
    if (!near && !list.length) return;
    const side = p.face || 1;
    glints.current.push({ x: x + side * 10 + (Math.random() - 0.5) * 8, y: y - 13, vx: side * 6 + (Math.random() - 0.5) * 18, vy: -8 - Math.random() * 14, t0: now, col: Math.random() < 0.5 ? "#5a3719" : "#7d5228" });
    if (Math.random() < 0.6) glints.current.push({ x: x + side * 10 + (Math.random() - 0.5) * 20, y: y - 10 - Math.random() * 14, vx: (Math.random() - 0.5) * 12, vy: -14, t0: now, star: true, col: Math.random() < 0.6 ? "#ffe66b" : "#b9f28a" });
    const placeOf = (a) => a.pot || (a.of ? `m${a.tree}` : `q${isBig(G.tiles[a.tile]) ? G.tiles[a.tile].big : a.tile}`);
    // cada planta espera 1 segundo entre uma fase e outra
    list = list.filter(([a]) => now - (S.fed[placeOf(a)] || -9) >= 1);
    if (!list.length || now < S.grow) return;
    S.grow = now + 0.09;
    const [at, tx0, ty0, wide] = list.sort((a, b) => Math.hypot(a[1] - x, a[2] - y) - Math.hypot(b[1] - x, b[2] - y))[0];
    const res = updateGarden((g) => spillAt(g, at));
    if (!res.ok) return;
    S.fed[placeOf(at)] = now;
    sfx.play("pop");
    dungBurst(tx0, ty0, wide, 9);
    if (!res.g.dung) sayItem([BASKET_ID, tx("O cesto de adubo ficou vazio")]);
  };
  const heldApi = useRef({});
  // segurar Num3 (ou o mouse) com picareta/machado na mina/madeireira: continua batendo
  const canRepeat = () => {
    const w0 = st.current.where;
    const t0 = toolOfHeld().tool;
    return (w0 === "mine" && t0 === "pick") || (w0 === "woods" && t0 === "axe");
  };
  heldApi.current = { attack, hits: () => hitsZone(toolOfHeld()), smash, use: useItem, aim: potAim, weedAim, plantWeed, topWeed, topPlace, tookWeed, spill, canRepeat, held: toolOfHeld, planting: () => potToPlant(toolOfHeld(), st.current, gardenRef.current, artRef.current.kind) };
  const holdHit = useRef(0);
  const returnPole = () => {
    pole.current.held = false;
    setPoleHeld(false);
    sfx.play("branch");
    say(tx("Vara guardada"));
  };

  /* ---------- orbe Casateleportador (tecla 6) ---------- */
  const useOrb = () => {
    const g = gardenRef.current;
    if (!g.orbs || !g.orbs.casa) return say(tx("Você ainda não tem orbes: fale com o Mestre Nilson na vila"));
    if (g.ring !== "casa") return say(tx("Coloque o Orbe Casateleportador no anel (inventário, 4)"));
    const now = Date.now();
    if (now < orbCd.current) return say(`${tx("O orbe está recarregando")}… ${Math.ceil((orbCd.current - now) / 1000)}s`);
    orbCd.current = now + 8000;
    fishing.current = { phase: "idle" };
    setFishGame(null);
    gaze.current.target = 0;
    setGazing(false);
    st.current.sitting = false;
    setSitting(false);
    pole.current.held = false;
    setPoleHeld(false);
    sfx.play("magic");
    setOrbFlash(now);
    transition((q, list) => {
      const door = list.find((x) => x.id === "door");
      q.where = "out";
      q.x = door.x + 24;
      q.y = door.y;
      q.face = 1;
    });
    sayItem(["orb:casa", tx("Casateleportador!")]);
  };
  const useOrbRef = useRef(useOrb);
  useOrbRef.current = useOrb;
  const UPISH = ["up", "ride", "enter", "exit", "deckIn", "deckOut", "farm", "toCanopy", "toMine", "toWoods", "toMage", "fromMage"];
  const jump = () => {
    if (fishTap()) return;
    st.current.buffer = BUFFER;
  };
  const upAction = () => {
    const s = spotRef.current;
    if (st.current.swim) return keys.current.add("w"); // na água: sobe enquanto segura
    if (s && UPISH.includes(s.act)) actRef.current(s);
    else jump();
  };
  const downAt = useRef(0);
  const downAction = () => {
    const s = spotRef.current;
    const p = st.current;
    if (p.swim) return keys.current.add("s"); // na água: mergulha enquanto segura
    if (s && (s.act === "down" || s.act === "rideDown")) {
      downAt.current = 0;
      actRef.current(s);
      return;
    }
    // duas vezes para baixo: atravessa a plataforma e cai no andar de baixo
    const now = performance.now();
    if (now - downAt.current < 340) {
      downAt.current = 0;
      p.wantDrop = true;
    } else downAt.current = now;
  };
  const press1 = () => {
    if (fishTap()) return;
    const s = spotRef.current;
    const w0 = st.current.where;
    const nearSign = s && s.act === "levelSign";
    if (w0 === "farm") {
      // perto da placa abre os níveis; de frente para uma planta ou a porteira, vale o que está na frente
      if (s && s.act === "crate") crateRef.current.flip();
      else if (nearSign) openSignRef.current("farm");
      else if (s && s.act === "leaveTop") leaveFarm();
      else farmKeyRef.current("hand");
    }
    else if (isTop(w0)) {
      const tgt = farmTarget();
      if (s && ["fruit", "rubi", "talk", "hunt"].includes(s.act)) actRef.current(s);
      else if (isSign(w0, tgt.c, tgt.r, 1)) openSignRef.current(w0);
      else if (isZoneGate(tgt.c, tgt.r) || tgt.r > ZONE_SIGN.r) leaveFarm();
      else if (nearSign) openSignRef.current(w0);
      else if (heldApi.current.topWeed(tgt.c, tgt.r)) return;
      else say(tx(w0 === "mine" ? "Picareta na mão + Num2 quebra o minério · saída embaixo" : "Machado na mão + Num2 corta a árvore · saída embaixo"));
    }
    else if (pole.current.held && (!s || s.act === "pole")) returnPole();
    else if (s) actRef.current(s);
    else if (heldApi.current.held().tool === "weed") heldApi.current.plantWeed();
  };
  // marretadas seguidas enquanto segura; pronto o metal, para (e não abre a janela da bigorna)
  const hammerRef = useRef(() => {});
  hammerRef.current = (on) => {
    clearInterval(anvilHold.current);
    anvilHold.current = 0;
    if (!on) return;
    const beat = () => (spotRef.current?.act === "anvilHit" && !modalOpen() ? actRef.current(spotRef.current) : hammerRef.current(false));
    anvilHold.current = setInterval(beat, HIT_MS + 30);
    beat();
  };
  useEffect(() => {
    const up = () => hammerRef.current(false);
    ["pointerup", "pointercancel"].forEach((k) => window.addEventListener(k, up));
    return () => {
      up();
      ["pointerup", "pointercancel"].forEach((k) => window.removeEventListener(k, up));
    };
  }, []);
  const press1Ref = useRef(press1);
  press1Ref.current = press1;

  /* ---------- teclado ---------- */
  useEffect(() => {
    const blocked = (e) => e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target) || isTyping(document.activeElement) || modalOpen();
    // ← → não andam (só A e D): com a vara de mangas inclinam; com arma/equipamento viram o personagem
    const MOVE = { a: "a", d: "d", w: "w", s: "s", arrowup: "w", arrowdown: "s" };
    // teclado da direita (Num): ações · 1 a 9 e 0 de cima: escolhem o item da barra
    // toque duplo na mesma direção: corre
    let lastTap = { k: "", t: 0 };
    const tapRun = (k) => {
      const now = performance.now();
      if (lastTap.k === k && now - lastTap.t < DOUBLE_TAP) st.current.run = true;
      lastTap = { k, t: now };
    };
    // pular: Espaço ou Backspace
    const isJumpKey = (e) => e.key === " " || e.code === "Space" || e.key === "Backspace";
    const numOf = (e) => {
      const m = /^Numpad(\d)$/.exec(e.code || "");
      return m ? m[1] : null;
    };
    const onDown = (e) => {
      const undoKey = (e.ctrlKey || e.metaKey) && !e.altKey && /^[zy]$/i.test(e.key || "");
      if (undoKey && !isTyping(e.target) && !isTyping(document.activeElement) && !modalOpen() && potUndoRef.current(e.shiftKey || /y/i.test(e.key))) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (blocked(e)) return;
      const raw = (e.key || "").toLowerCase();
      const code = e.code || "";
      const num = numOf(e);
      const dg = /^Digit(\d)$/.exec(code);
      const farm = isTop(st.current.where);
      const stop = () => {
        e.preventDefault();
        e.stopImmediatePropagation();
      };
      const space = isJumpKey(e);
      // peixe na linha: o teclado é só dele (nada de abrir inventário ou trocar de item no meio)
      if (fishing.current.phase === "game" && !/^f\d+$/.test(raw)) {
        stop();
        if (e.repeat) return;
        if (raw === "escape") fishApi.current.quit();
        else if (space || raw === "enter" || num === "1" || num === "3" || dg?.[1] === "3") fishApi.current.tap();
        return;
      }
      // balde na bigorna: Espaço ou 3 também batem com a marreta
      if ((isActKey(e) || num === "1" || num === "2") && spotRef.current?.act === "anvilHit") {
        stop();
        if (!anvilHold.current) hammerRef.current(true);
        return;
      }
      if (raw === "+" || raw === "=" || raw === "-" || code === "NumpadAdd" || code === "NumpadSubtract" || num === "0") {
        stop();
        setZoom(num === "0" ? 1 : zoomRef.current * (raw === "-" || code === "NumpadSubtract" ? 1 / 1.25 : 1.25));
        return;
      }
      if (dg) {
        stop();
        // o 3 de cima do teclado também planta, de frente para um vaso vazio
        if (!e.repeat && dg[1] === "3" && heldApi.current.planting()) heldApi.current.use("down");
        else if (!e.repeat) hotPickRef.current(dg[1] === "0" ? 9 : +dg[1] - 1);
        return;
      }
      // ' (à esquerda do 1): mão esquerda
      if (code === "Backquote" || raw === "'") {
        stop();
        if (!e.repeat) hotPickRef.current(HAND_L);
        return;
      }
      // Num 5: destrói o vaso que está perto
      if (num === "5") {
        stop();
        if (!e.repeat) heldApi.current.smash();
        return;
      }
      // Num 6: orbe do anel (em qualquer lugar do Santuário)
      if (num === "6") {
        stop();
        if (!e.repeat) useOrbRef.current();
        return;
      }
      const fishPhase = fishing.current.phase;
      // Num 2: ataca
      if (num === "2") {
        stop();
        if (!e.repeat) {
          heldApi.current.attack();
          clearInterval(holdHit.current);
          holdHit.current = setInterval(() => heldApi.current.hits() && heldApi.current.attack(), HIT_EVERY);
        }
        return;
      }
      // Num 3: usa o item da mão (com a vara: lança e fisga)
      if (num === "3") {
        stop();
        if (!e.repeat) {
          heldApi.current.use("down");
          clearInterval(holdHit.current);
          holdHit.current = setInterval(() => heldApi.current.canRepeat() && heldApi.current.use("down"), HIT_EVERY);
        }
        return;
      }
      if (fishPhase === "bite" && (space || num === "1")) {
        stop();
        fishApi.current.press();
        return;
      }
      if (gaze.current.target === 1) {
        if (num === "1" || ["escape", " ", "backspace", "a", "d", "w", "s", "arrowleft", "arrowright", "arrowup", "arrowdown"].includes(raw)) {
          stop();
          gaze.current.target = 0;
          setGazing(false);
        }
        return;
      }
      if (num === "8") {
        stop();
        if (!e.repeat) {
          keys.current.clear();
          sfx.play("open");
          setInvOpen(true);
        }
        return;
      }
      if (num === "7") {
        stop();
        if (!e.repeat) {
          keys.current.clear();
          sfx.play("open");
          setSkillsOpen(true);
        }
        return;
      }
      if (num === "1") {
        stop();
        if (!e.repeat) press1Ref.current();
        return;
      }
      if (num) return;
      if (farm) {
        if ((raw === "q" || raw === "tab") && st.current.where === "farm") {
          stop();
          if (!e.repeat) {
            const res = updateGarden((g) => ({ g: nextSeed(g), ok: true }));
            sfx.play("tick");
            const k = seedSlotOf(res.g);
            if (HOT_ORDER.includes(k)) setHot(k);
            sayItem([`seed:${res.g.seed}`, `${tx("Semente")}: ${tx(CROPS[res.g.seed].name)}`]);
          }
          return;
        }
        if (raw === "escape") {
          stop();
          leaveFarm();
          return;
        }
        if (space) {
          stop();
          if (!e.repeat) jump();
          return;
        }
        if (MOVE[raw]) {
          stop();
          if (!e.repeat) tapRun(MOVE[raw]);
          keys.current.add(MOVE[raw]);
        }
        return;
      }
      const s = spotRef.current;
      if (raw === "w" || raw === "arrowup") {
        stop();
        if (!e.repeat) upAction();
        return;
      }
      if (raw === "s" || raw === "arrowdown") {
        stop();
        if (!e.repeat) downAction();
        return;
      }
      // com a vara na mão, ← e → inclinam (A e D continuam andando)
      if (pole.current.held && (raw === "arrowleft" || raw === "arrowright")) {
        stop();
        keys.current.add(raw === "arrowleft" ? "tl" : "tr");
        return;
      }
      // ← → : vira para o lado (mirar com o arco/arma sem sair do lugar)
      if (raw === "arrowleft" || raw === "arrowright") {
        stop();
        st.current.face = raw === "arrowleft" ? -1 : 1;
        return;
      }
      const k = { a: "a", d: "d" }[raw];
      // pescando: o personagem fica parado (andar não atrapalha a vara)
      if (k && fishing.current.phase !== "idle") {
        stop();
        return;
      }
      // sentado ou subindo no cesto: A e D só viram para o lado
      if (k && (st.current.sitting || (st.current.climb && st.current.climb.ride))) {
        stop();
        st.current.face = k === "a" ? -1 : 1;
        return;
      }
      if (k) {
        stop();
        if (!e.repeat) tapRun(k);
        keys.current.add(k);
        return;
      }
      if (space) {
        stop();
        st.current.spaceHeld = true;
        if (!e.repeat) jump();
      }
    };
    const onUp = (e) => {
      if (isActKey(e) || ["1", "2"].includes(numOf(e))) hammerRef.current(false);
      if (e.key === " " || e.code === "Space" || e.key === "Backspace") st.current.spaceHeld = false;
      const raw = (e.key || "").toLowerCase();
      const k = MOVE[raw];
      if (k) {
        keys.current.delete(k);
        if (!["a", "d", "w", "s"].some((x) => keys.current.has(x))) st.current.run = false;
      }
      if (raw === "arrowleft") keys.current.delete("tl");
      if (raw === "arrowright") keys.current.delete("tr");
      const num = numOf(e);
      if (num === "2") clearInterval(holdHit.current);
      if (num === "3") {
        clearInterval(holdHit.current);
        heldApi.current.use("up");
      }
      if (isTop(st.current.where)) {
        if (isJumpKey(e) && st.current.vz > 0 && !st.current.glide) st.current.vz *= CUT_JUMP;
      } else if ((isJumpKey(e) || raw === "w" || raw === "arrowup") && st.current.vy < 0 && !st.current.swim && !st.current.leap && !st.current.glide) st.current.vy *= CUT_JUMP;
    };
    const clear = () => {
      keys.current.clear();
      hammerRef.current(false);
      soak.current = null;
      clearInterval(holdHit.current);
      st.current.run = false;
      st.current.spaceHeld = false;
    };
    window.addEventListener("keydown", onDown, true);
    window.addEventListener("keyup", onUp, true);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", onDown, true);
      window.removeEventListener("keyup", onUp, true);
      window.removeEventListener("blur", clear);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setZoom, leaveFarm, say, updateGarden, setHot]);

  /* ---------- controle de Xbox ---------- */
  useControls(); // trocou de aparelho ou de botão: os avisos na tela mudam junto
  const padRan = useRef(false);
  usePad({
    here: () => appMode === "arvore",
    wrap: () => wrapRef.current,
    top: () => isTop(st.current.where),
    move: (x, y, run) => {
      const p = st.current;
      const still = !isTop(p.where) && fishing.current.phase !== "idle"; // pescando, fica parado
      p.analog = still ? 0 : x;
      p.analogY = still ? 0 : y;
      if (run || padRan.current) p.run = run;
      padRan.current = run;
    },
    // setas: só viram a mira
    aim: (x, y) => aimAt(st.current, x, y, isTop(st.current.where)),
    // olhar em volta: solta e a vista volta sozinha. Devolve se ainda está longe do personagem
    look: (x, y, dt) => {
      const v = view.current;
      const k = 1 - Math.exp(-dt * 7);
      v.panX += (x * v.cw * 0.9 - v.panX) * k;
      v.panY += (y * v.ch * 0.9 - v.panY) * k;
      if (x || y || Math.hypot(v.panX, v.panY) > 1) return true;
      v.panX = 0;
      v.panY = 0;
      return false;
    },
    poleHeld: () => pole.current.held && st.current.where === "out",
    canLeave: () => isTop(st.current.where) || gaze.current.target === 1 || fishing.current.phase === "game" || Boolean(cineRef.current),
    wantsUp: () => st.current.swim || UPISH.includes(spotRef.current?.act),
    step: (d) => fishing.current.phase !== "game" && hotStepRef.current(d),
    hello: () => say(txRaw("Controle conectado"))
  });

  // janela de cenário (L ou o botão de layout)
  useEffect(() => {
    const toggle = () => {
      if (document.querySelector(".pwd-editor")) return;
      setPanel((v) => !v);
    };
    window.addEventListener("orbe-sanctuary-layout", toggle);
    return () => window.removeEventListener("orbe-sanctuary-layout", toggle);
  }, []);
  useEffect(() => {
    if (!panel || editor) return undefined;
    const onKey = (e) => {
      if (e.key !== "Escape" || modalOpen()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setPanel(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [panel, editor]);

  /* ---------- laço do jogo ---------- */
  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const gridOf = (p) =>
      p.where === "out"
        ? [artRef.current.grids.out, GRID_OUT]
        : p.where === "village"
          ? [artRef.current.villageGrids.village, GRID_VILLAGE]
          : ["shop", "forge", "mage", "alchemy"].includes(p.where)
            ? [artRef.current.villageGrids[p.where === "mage" ? "mage" : "shop"], GRID_SHOP]
            : p.where === "canopy"
              ? [artRef.current.villageGrids.canopy, GRID_CANOPY]
              : inCellar(p)
                ? [artRef.current.villageGrids.cellar, GRID_CELLAR]
                : inKitchen(p)
                ? [artRef.current.villageGrids.kitchen, GRID_KITCHEN]
                : [artRef.current.grids.in, GRID_IN];
    const boxHits = (p, x, y) => {
      if (p.drop && y < p.drop) return false; // atravessando a plataforma
      // a Fada não entra na água: passa flutuando por cima
      if (y > GROUND && p.where === "out" && artRef.current.lake && isFairy()) {
        const { x0, x1 } = artRef.current.lake;
        if (x > x0 && x < x1) return true;
      }
      const [grid, G] = gridOf(p);
      const c0 = Math.floor((x - HALF) / TILE);
      const c1 = Math.floor((x + HALF - 0.001) / TILE);
      const r0 = Math.floor((y - HEIGHT + G.oy) / TILE);
      const r1 = Math.floor((y - 0.001 + G.oy) / TILE);
      for (let r = r0; r <= r1; r++) {
        if (r < 0) continue;
        if (r >= G.rows) return true;
        for (let c = c0; c <= c1; c++) {
          if (c < 0 || c >= G.cols) return true;
          if (!grid[r * G.cols + c]) continue;
          // Fada voando na vila: pontes e plataformas só seguram quem vem de cima, pisando na parte de cima delas
          const top = r * TILE - G.oy;
          if (p.ghost && top < GROUND && (top < p.y - 0.01 || (r > 0 && grid[(r - 1) * G.cols + c]))) continue;
          return true;
        }
      }
      return false;
    };
    const isFairy = () => raceOf(heroClsRef.current) === "fairy";
    // voo da Fada: no chão, segurar o Espaço enche a barra e ela decola; no ar, cada clique é uma batida de asas.
    // Sem voar ela não pula, e toda descida é planando
    const updateFly = (p, dt, onGround) => {
      p.ghost = p.where === "village" && isFairy() && !p.climb && (!onGround || p.vy < 0);
      if (!isFairy() || p.busy || p.climb || p.sitting) {
        if (!isFairy()) p.wings = 0;
        p.flyK = 0;
        p.glide = false;
        return;
      }
      if (!onGround) p.glide = true;
      else if (p.vy >= 0) {
        p.glide = false;
        p.wings = 0; // pousou: segura de novo para voar
      }
      if (!p.spaceHeld) p.flyWait = false; // depois de decolar, só recarrega com um aperto novo
      const can = p.spaceHeld && !p.flyWait && onGround && fishing.current.phase === "idle" && gaze.current.target !== 1;
      p.flyK = can ? Math.min(1, (p.flyK || 0) + dt / FLY_HOLD) : 0;
      if (p.flyK >= 1) {
        p.wings = perksRef.current.wings + 1; // a decolagem não gasta nenhuma (10 no nível 1 de Voo)
        p.flyK = 0;
        p.flyWait = true;
        p.buffer = BUFFER;
        sfx.play("spell");
      }
      if (!p.wings) p.buffer = 0;
    };
    // poção de flutuação: segurando o pulo no ar, ele quase não desce
    const floats = (p) => {
      if (!perksRef.current.float || !p.spaceHeld || p.busy) return false;
      if (Math.random() < 0.12) {
        const [fx, fy] = isTop(p.where) ? [p.fx, p.fy - p.z] : [p.x, p.y];
        glints.current.push({ x: fx + (Math.random() - 0.5) * 22, y: fy + 2, vx: (Math.random() - 0.5) * 16, vy: 10 + Math.random() * 16, t0: performance.now() / 1000, col: Math.random() < 0.5 ? "#ffd6f4" : "#f07bd0" });
      }
      return true;
    };
    // um clique com a barra cheia: devolve true se ela bateu as asas
    const flap = (p) => {
      if (!isFairy() || !p.wings || p.buffer <= 0 || p.busy) return false;
      p.wings -= 1;
      p.buffer = 0;
      p.coyote = 0;
      p.glide = true;
      p.ghost = p.where === "village";
      p.flapAt = performance.now();
      sfx.play("leaves");
      const [fx, fy] = isTop(p.where) ? [p.fx, p.fy - p.z] : [p.x, p.y];
      const t0 = performance.now() / 1000;
      for (let i = 0; i < 8; i++) glints.current.push({ x: fx + (Math.random() - 0.5) * 26, y: fy - 8 - Math.random() * 18, vx: (Math.random() - 0.5) * 30, vy: 6 + Math.random() * 20, t0, col: ["#fff7c2", "#fda4c8", "#bfe9ff"][i % 3] });
      return true;
    };
    // dá para atravessar o chão daqui? Só se for uma plataforma fina, com lugar para pisar embaixo
    const dropDepth = (p) => {
      const G = gridOf(p)[1];
      const end = G.rows * TILE - G.oy;
      for (let t = TILE; t <= TILE * 4; t += TILE) {
        const y = p.y + t + HEIGHT;
        if (y >= end || boxHits(p, p.x, y)) continue;
        for (let q = y; q < end; q += TILE) if (boxHits(p, p.x, q)) return y;
        return 0;
      }
      return 0;
    };
    const boundsOf = (p) => (p.where === "out" ? SCENES[artRef.current.kind].bounds : p.where === "village" ? VILLAGE_BOUNDS : ["shop", "forge", "alchemy"].includes(p.where) ? SHOP_BOUNDS : p.where === "mage" ? MAGE_BOUNDS : p.where === "canopy" ? CANOPY_BOUNDS : inCellar(p) ? CELLAR_BOUNDS : HOUSE_BOUNDS);

    // horta (vista de cima): anda nas 4 direções e bate na cerca, no poço...
    const farmHits = (x, y) => {
      const pts = [
        [x - FOOT, y - 8],
        [x + FOOT, y - 8],
        [x - FOOT, y - 1],
        [x + FOOT, y - 1]
      ];
      const w0 = st.current.where;
      const G = gardenRef.current;
      const level = placeLevel(G, w0);
      if (w0 === "farm") return pts.some(([px0, py0]) => farmSolid(Math.floor(px0 / FT), Math.floor(py0 / FT), level));
      const ctx = { level, mined: minedNow(G), trees: woodsTrees(G, TREE_SPOTS.length), now: Date.now() };
      return pts.some(([px0, py0]) => zoneSolid(w0, Math.floor(px0 / FT), Math.floor(py0 / FT), ctx));
    };
    // pulo na vista de cima: sobe e desce no lugar (z = altura do chão), andando ou parado
    const updateHop = (p, dt) => {
      updateFly(p, dt, p.z <= 0);
      if (flap(p)) {
        p.vz = Math.min(130, Math.max(0, p.vz) + 110) * perksRef.current.leap;
        p.z = Math.max(p.z, 0.01);
      }
      p.buffer -= dt;
      if (p.buffer > 0 && p.z <= 0 && !p.busy) {
        p.buffer = 0;
        p.vz = TOP_JUMP * perksRef.current.jump;
        p.z = 0.01;
        sfx.play("jump");
      }
      if (p.z <= 0) return;
      p.vz = p.glide ? Math.max(-FLY_FALL, p.vz - FLY_GRAVITY * dt) : p.vz - GRAVITY * dt;
      if (floats(p)) p.vz = Math.max(-FLOAT_FALL, p.vz);
      p.z = Math.min(90, p.z + p.vz * dt);
      if (p.z <= 0) {
        p.z = 0;
        p.vz = 0;
      }
    };
    const updateFarm = (dt) => {
      const p = st.current;
      updateHop(p, dt);
      const farmL = farmLayout(placeLevel(gardenRef.current, "farm"));
      // o mapa mudou de tamanho (ou nasceu algo em cima dele): volta para a entrada
      if (!p.busy && farmHits(p.fx, p.fy)) {
        const start = p.where === "farm" ? farmL.start : ZONE_START;
        p.fx = start.x;
        p.fy = start.y;
      }
      let dx = p.busy ? 0 : (keys.current.has("d") ? 1 : 0) - (keys.current.has("a") ? 1 : 0);
      let dy = p.busy ? 0 : (keys.current.has("s") ? 1 : 0) - (keys.current.has("w") ? 1 : 0);
      if (!dx && !dy && !p.busy && (p.analog || p.analogY)) {
        dx = p.analog;
        dy = p.analogY;
      }
      const len = Math.hypot(dx, dy);
      p.moving = len > 0.05;
      if (!p.moving) return;
      const k = (FARM_SPEED * perksRef.current.speed * (p.run ? RUN : 1) * dt * Math.min(1, len)) / len;
      const mx = dx * k;
      const my = dy * k;
      if (aiming(p, true)) {
        // mirando com as setas do controle: anda sem virar
      } else if (Math.abs(dx) >= Math.abs(dy)) {
        p.fdir = dx > 0 ? "right" : "left";
        p.face = dx > 0 ? 1 : -1;
      } else p.fdir = dy > 0 ? "down" : "up";
      if (!farmHits(p.fx + mx, p.fy)) p.fx += mx;
      if (!farmHits(p.fx, p.fy + my)) p.fy += my;
      // saiu pela porteira
      if (p.fy > (p.where === "farm" ? farmL.exitY : ZONE_EXIT_Y)) leaveFarmRef.current();
    };

    const update = (dt) => {
      const p = st.current;
      if (modalOpen()) keys.current.clear();
      updateNpcs(dt);
      updateMiner(dt);
      updateFishing(dt);
      // saiu do campo (casa, horta, vila...): a vara volta para o lugar
      if (pole.current.held && p.where !== "out") {
        pole.current.held = false;
        setPoleHeld(false);
      }
      if (isTop(p.where)) return updateFarm(dt);
      p.z = 0;
      p.vz = 0;
      if (p.climb && p.climb.ride) {
        const R = p.climb;
        R.d = clamp(R.d + R.dir * (R.ride.kind === "zip" && R.dir < 0 && rideAt(R.ride, R.d).onCable ? ZIP_DOWN : RIDE_SPEED[R.ride.kind]) * (p.run ? 1.4 : 1) * dt, 0, R.len);
        const at = rideAt(R.ride, R.d);
        if (Math.abs(at.x - p.x) > 0.01) p.face = at.x > p.x ? 1 : -1;
        else if (p.analog) p.face = Math.sign(p.analog); // no cesto: olha para os lados
        p.x = at.x;
        p.y = at.y;
        R.pose = R.ride.cable ? (at.onCable ? (R.ride.kind === "zip" ? "zip" : "idle") : "walk") : R.ride.kind === "stairs" ? "walk" : "climb";
        if ((R.dir > 0 && R.d >= R.len) || (R.dir < 0 && R.d <= 0)) {
          p.climb = null;
          sfx.play("land");
        }
        return;
      }
      if (p.climb) {
        p.climb.t += dt / CLIMB_TIME;
        const k = Math.min(1, p.climb.t);
        p.y = p.climb.y0 + (p.climb.y1 - p.climb.y0) * k;
        if (k >= 1) {
          p.y = p.climb.y1;
          p.climb = null;
        }
        return;
      }
      const G = gridOf(p)[1];
      if (gaze.current.target === 1 || gaze.current.k > 0.02) {
        keys.current.clear();
        p.buffer = 0;
      }
      if (p.sitting) {
        // A, D ou o joystick só viram o personagem; pular ou usar a ação levanta
        if (p.analog) p.face = Math.sign(p.analog);
        if (p.buffer <= 0) return;
        p.sitting = false;
        setSitting(false);
      }
      const L = p.where === "out" ? artRef.current.lake : null;
      bridgeBefore(p, L, dt);
      if (p.wantDrop && bridgeDrop(p)) {
        p.wantDrop = false;
        sfx.play("jump");
      }
      if (p.wantDrop) {
        p.wantDrop = false;
        const to = !p.busy && !p.air && !p.swim && !p.sitting ? dropDepth(p) : 0;
        if (to) {
          p.drop = to;
          p.vy = 60;
          sfx.play("jump");
        }
      }
      if (p.drop && p.y >= p.drop) p.drop = 0;
      // ficou preso dentro de blocos (editados por cima dele): sobe até sair
      if (boxHits(p, p.x, p.y)) {
        let up = 0;
        while (up < 96 && boxHits(p, p.x, p.y - up)) up += 1;
        p.y -= up;
        p.vy = 0;
      }
      const wasSwim = p.swim;
      // só nada com o corpo dentro da água: entra um pouco mais fundo do que sai, para não ficar trocando na beirada
      p.swim = Boolean(L && !isFairy() && p.x > L.x0 && p.x < L.x1 && p.y > LAKE_SURF + (wasSwim ? 3 : 9)) && !(p.leap && p.vy < 0);
      if (p.leap && p.swim) p.vy = Math.min(p.vy, 110); // volta do salto sem afundar muito: logo dá para saltar de novo
      if (p.leap && (p.swim || (!p.air && p.vy >= 0) || p.busy)) p.leap = false;
      p.leapWait = Math.max(0, (p.leapWait || 0) - dt);
      if (p.swim && !wasSwim) {
        spray(p.x, Math.sign(p.vx));
        sfx.play("splash");
        p.float = true; // caiu na água: volta sozinho para a superfície
      }
      if (!p.swim && wasSwim) ["w", "s"].forEach((k) => keys.current.delete(k));
      let dir = p.busy ? 0 : (keys.current.has("d") ? 1 : 0) - (keys.current.has("a") ? 1 : 0);
      const ahead = dir || Math.sign(p.analog || 0);
      if (p.swim && ahead && !p.busy && p.y < SWIM_LINE + 10 && (p.buffer > 0 || (p.spaceHeld && !p.leapWait))) {
        // na superfície: salto de golfinho para a frente (segurando Espaço, um atrás do outro)
        p.leap = true;
        p.leapWait = 0.75;
        p.swim = false;
        p.air = true;
        p.vy = -LEAP_UP;
        p.vx = ahead * LEAP_SPEED * perksRef.current.swim;
        p.buffer = 0;
        spray(p.x, ahead);
        sfx.play("splash");
      } else if (p.swim && p.buffer > 0 && ahead) {
        // Espaço nadando: braçada forte para a frente (segurando, continua rápido)
        p.dash = 0.5;
        p.buffer = 0;
        sfx.play("water");
      }
      p.dash = p.swim ? Math.max(p.spaceHeld ? 0.1 : 0, (p.dash || 0) - dt) : 0;
      const K = perksRef.current;
      let speed = p.leap ? LEAP_SPEED * K.swim : MAX_SPEED * (p.swim ? (p.dash > 0 ? SWIM_FAST : SWIM_SPEED) * K.swim : (p.run ? RUN : 1) * K.speed);
      if (!dir && !p.busy && p.analog) {
        dir = Math.sign(p.analog);
        speed *= Math.min(1, Math.abs(p.analog));
      }
      const ctl = p.air && !p.swim ? AIR_CONTROL : 1;
      p.vx = dir ? approach(p.vx, dir * speed, ACCEL * ctl * dt) : approach(p.vx, 0, DECEL * ctl * dt);
      if (dir && !aiming(p, false)) {
        p.face = dir;
        p.aimed = 0;
      }

      // anda para os lados (sobe degraus de 1 bloco)
      const dx = p.vx * dt;
      const nx = Math.max(1, Math.ceil(Math.abs(dx)));
      let blocked = false; // encostou na margem
      for (let i = 0; i < nx; i++) {
        const tx0 = p.x + dx / nx;
        if (!boxHits(p, tx0, p.y)) {
          p.x = tx0;
          continue;
        }
        // sobe degrau de 1 bloco; nadando na superfície junto da margem, sai da água
        let stepped = false;
        const maxStep = p.swim && p.y - TILE * 6 < GROUND ? TILE * 6 : TILE;
        if (!p.air || p.swim) {
          for (let h = TILE; h <= maxStep; h += TILE) {
            if (h > TILE && p.y - h > GROUND) continue; // degrau alto só para sair da água
            if (!boxHits(p, tx0, p.y - h)) {
              p.x = tx0;
              p.y -= h;
              stepped = true;
              break;
            }
          }
        }
        if (!stepped) {
          p.vx = 0;
          blocked = true;
          break;
        }
      }
      bridgeWalk(p, L);
      // descendo a ponte de corda: o pé acompanha a tábua
      if (p.where === "village" && !p.air && p.vy === 0 && dx && !boxHits(p, p.x, p.y + 0.5) && boxHits(p, p.x, p.y + TILE + 0.5)) p.y += TILE;
      const [a, b] = boundsOf(p);
      if (p.x < a || p.x > b) {
        p.x = clamp(p.x, a, b);
        p.vx = 0;
      }

      // pulo, nado e gravidade
      const grounded = p.bridge || boxHits(p, p.x, p.y + 0.5);
      updateFly(p, dt, grounded);
      if (flap(p)) {
        p.vy = -FLY_UP * perksRef.current.leap;
        bridgeJump(p, L);
      }
      p.buffer -= dt;
      p.coyote = grounded ? COYOTE : p.drop ? 0 : p.coyote - dt;
      if (p.swim) {
        // na água: boia na superfície; W sobe, S mergulha; Espaço parado dá um impulso para cima
        if (!p.busy && p.buffer > 0) {
          p.vy = -SWIM_STROKE;
          p.buffer = 0;
          sfx.play("water");
        }
        const down = keys.current.has("s");
        const up = keys.current.has("w") || (p.spaceHeld && !dir) || (blocked && dir);
        const atTop = clamp((SWIM_LINE - p.y) * 4, -45, 45); // puxa para a linha da água
        const want = p.busy ? 0 : down ? 95 : up ? Math.max(-85, atTop < -40 ? -85 : atTop) : p.float || p.y < SWIM_LINE + 26 ? atTop : 10;
        if (down) p.float = false;
        p.vy = approach(p.vy, want, 460 * dt);
      } else if (!p.busy && p.buffer > 0 && p.coyote > 0) {
        p.vy = -JUMP_SPEED * perksRef.current.jump;
        p.coyote = 0;
        p.buffer = 0;
        bridgeJump(p, L);
        sfx.play("jump");
      }
      if (!grounded || p.vy < 0) {
        if (p.glide) p.vy = Math.min(FLY_FALL, p.vy + FLY_GRAVITY * dt);
        else if (!p.swim) p.vy += GRAVITY * (p.vy > 0 ? FALL_MULT : 1) * dt;
        if (!p.swim && !p.leap && floats(p)) p.vy = Math.min(FLOAT_FALL, p.vy);
        const dy = p.vy * dt;
        const y0 = p.y;
        const ny = Math.max(1, Math.ceil(Math.abs(dy)));
        for (let i = 0; i < ny; i++) {
          const ty = p.y + dy / ny;
          if (boxHits(p, p.x, ty)) {
            if (dy > 0) p.y = Math.floor((ty + G.oy) / TILE) * TILE - G.oy;
            if (dy > 0 && p.vy > 200) sfx.play("land");
            p.vy = 0;
            break;
          }
          p.y = ty;
        }
        if (bridgeLand(p, L, y0)) sfx.play("land");
        // o céu tem teto: até onde a câmera alcança
        const sky = p.where === "village" ? 80 - VPAD : p.where === "in" ? -Infinity : 60 - PAD;
        if (p.glide && p.y < sky) {
          p.y = sky;
          p.vy = Math.max(0, p.vy);
        }
      } else p.vy = 0;
      p.air = !p.bridge && !boxHits(p, p.x, p.y + 0.5);
      // caiu do mundo: volta para a porta
      if (p.y > floorOf(p.where) + 60) {
        const door = artRef.current.spots.find((s) => s.id === ({ out: "door", village: "home", shop: "shopexit", forge: "forgeexit", mage: "mageexit", alchemy: "alchemyexit" }[p.where] || "exit"));
        p.x = door.x + 30;
        p.y = door.y;
        p.vy = 0;
      }
      updatePole(p, dt);
    };

    // gotas que espirram ao saltar da água e ao cair nela
    const spray = (x, dir) => {
      for (let i = 0; i < 14; i++) parts.current.push({ type: "spray", x: x + (Math.random() - 0.5) * 16, y: LAKE_SURF - 1, vx: (Math.random() - 0.5) * 70 - dir * 14, vy: -50 - Math.random() * 70, ph: Math.random() * 6, life: 0.5 + Math.random() * 0.25 });
    };
    const saplingToast = (r) => (r.sapling ? [[r.sapling, `+1 ${tx(itemInfo(r.sapling).name).toLowerCase()}`]] : []);
    // vara de colher mangas: ← → inclinam; a cestinha pega a manga que encostar
    const updatePole = (p, dt) => {
      const P = pole.current;
      if (!P.held) return;
      if (p.where !== "out" || p.swim) {
        P.held = false;
        setPoleHeld(false);
        return;
      }
      const tilt = (keys.current.has("tr") ? 1 : 0) - (keys.current.has("tl") ? 1 : 0);
      if (tilt) P.ang = clamp(P.ang + tilt * 1.3 * dt, -POLE_MAX_ANG, POLE_MAX_ANG);
      if (Math.abs(P.ang) > 0.08) p.face = P.ang > 0 ? 1 : -1;
      const { mx, my } = poleMouth(p.x, p.y - 16, P.ang);
      const g = gardenRef.current;
      if (!g.apples) return;
      // florzinhas de ipê: a cestinha leva todas as que encostar
      const touch = BLOOMS.flatMap((s, i) => (s && i < BLOOM_MAX / 2 && Math.hypot(s.x - mx, s.y - my) < 11 && bloomOpen(g, i) ? [i] : []));
      if (touch.length) {
        const r = updateGarden((g2) => pickBlooms(g2, touch, touch.length));
        if (r.ok) {
          sfx.play("pick");
          P.apple = performance.now() / 1000;
          P.got = "flower";
          sayItem([r.fruit, `${tx("Colheu florzinha de ipê!")} (${bloomCount(r.g)} ${tx("na árvore")})`], ...saplingToast(r), ...extraOf(r.fruit));
        }
      }
      const list = appleSpots();
      for (let i = 0; i < list.length; i++) {
        if (!g.apples[i] || Math.hypot(list[i].x - mx, list[i].y - my) > 11) continue;
        const r = updateGarden((g2) => pickApple(g2, i));
        const now = performance.now();
        if (r.ok) {
          sfx.play("pick");
          P.apple = now / 1000;
          P.got = "manga";
          sayItem(["food:manga", `${tx("Pegou uma manga!")} (${appleCount(r.g)} ${tx("na árvore")})`], ...saplingToast(r), ...extraOf("food:manga"), ...essenceOf(["food:manga", 1]));
        } else if (now - P.msgAt > 2500) {
          P.msgAt = now;
          say(tx(r.msg || "Inventário cheio"));
        }
        break;
      }
    };

    // dentes-de-leão crescidos em vasos ou direto na terra: [x, y de onde saem as sementinhas, chão]
    const puffsPlaced = (where, scene, cam, cw) =>
      potsAt(gardenRef.current, where, scene)
        .filter((q) => q.plant && q.plant.crop === "dente-de-leao" && stageOf(q.plant) === 3 && q.x > cam - 90 && q.x < cam + cw + 90)
        .map((q) => [q.x + 1, q.y - POT_SIZE[q.kind][1] - 22, q.y - 5]);
    // partículas: neve, folhas (com vento no outono), pétalas, chuva, vagalumes e poeira
    const particles = (dt, t, cam, cw) => {
      const list = parts.current;
      const { kind: k, season: se } = artRef.current;
      const p = st.current;
      const W = weatherRef.current;
      const isNight = nightRef.current;
      const outdoor = p.where === "out" || p.where === "village" || p.where === "farm" || p.where === "woods";
      const farm = isTop(p.where);
      const { ch } = view.current;
      const max = W.rain ? 420 : 90;
      if (outdoor && list.length < max) {
        if (W.snow && Math.random() < dt * 34) list.push({ type: "snow", x: cam + Math.random() * cw, y: farm || p.where === "village" ? -view.current.top - 4 : -4 - Math.random() * PAD, vx: -4 + Math.random() * 8, vy: 14 + Math.random() * 12, ph: Math.random() * 6 });
        if (W.rain) {
          for (let k2 = 0; k2 < 7; k2++) {
            list.push({ type: "rain", x: cam + Math.random() * (cw + 60), y: -view.current.top - Math.random() * 30, vx: -50, vy: 300 + Math.random() * 60, ph: 0, life: farm ? ch / 300 + 0.3 : undefined });
          }
        }
        if (W.wind && Math.random() < dt * 9) {
          // vento de folhas atravessando a tela
          list.push({ type: "wind", x: cam - 10, y: (farm || p.where === "village" ? -view.current.top : 0) + Math.random() * (farm ? ch : 190), vx: 70 + Math.random() * 50, vy: 6 + Math.random() * 10, ph: Math.random() * 6, c: Math.random() < 0.5 ? 2 : 3, life: (cw + 40) / 80 });
        } else if (!farm && (se === "outono" || se === "primavera") && Math.random() < dt * (se === "outono" ? 1.2 : 2.5)) {
          list.push({ type: se === "outono" ? "leaf" : "petal", x: (p.where === "village" ? cam + Math.random() * cw : TX - 420 + Math.random() * 840), y: (p.where === "village" ? -view.current.top : 30) + Math.random() * 50, vx: -6 + Math.random() * 4, vy: 10 + Math.random() * 8, ph: Math.random() * 6, c: Math.random() < 0.5 ? 2 : 3 });
        }
        // sementinhas saindo dos dentes-de-leão prontos e viajando pelo mapa
        if (!W.rain && Math.random() < dt * 2.2 && list.filter((q) => q.type === "puff").length < 26) {
          const beds = p.where === "farm" ? puffsInside : p.where === "out" ? puffsOutside : null;
          const from = [...(beds ? beds(gardenRef.current.tiles, artRef.current.levels.farm) : []), ...puffsPlaced(p.where, k, cam, cw)];
          const at = from[Math.floor(Math.random() * from.length)];
          const dir = Math.floor(Date.now() / 40000) % 2 ? 1 : -1; // a brisa muda de lado
          const way = Math.random() * 6.28; // vista de cima: espalha para todos os lados
          if (at) list.push({ type: "puff", where: p.where, x: at[0], y: at[1], ...(farm && !W.wind ? { vx: Math.cos(way) * 20, vy: Math.sin(way) * 20 } : { vx: dir * (W.wind ? 46 : 14 + Math.random() * 16), vy: -4 - Math.random() * 6 }), ph: Math.random() * 6, turn: Math.random() * 6.28, spin: (Math.random() - 0.5) * 0.7, life: 16 + Math.random() * 12 });
        }
        // florzinhas dos ipês carregados ao vento: 3 vezes menos que as sementinhas
        if ((p.where === "out" || p.where === "woods") && !W.rain && Math.random() < dt * 0.73 && list.filter((q) => q.type === "bloom").length < 9) {
          const G = gardenRef.current;
          const trees = woodsTrees(G, TREE_SPOTS.length);
          const from =
            p.where === "out"
              ? groveTrees(k).filter((q) => q.type.startsWith("ipe") && q.x > cam - 90 && q.x < cam + cw + 90 && groveFull(G, q.id, q.type)).map((q) => [q.x, GROUND - (q.big ? 95 : 70), q.type]).concat(BLOOMS.filter((s, i) => s && i % 12 === 0 && s.x > cam && s.x < cam + cw && bloomOpen(G, i)).map((s) => [s.x, s.y, "ipe"]))
              : TREE_SPOTS.flatMap((q, i) => {
                  const type = treeType(trees[i], q.type);
                  return type.startsWith("ipe") && inZoneLevel(q, artRef.current.levels.woods) && hasFruit(trees[i], type) ? [[(q.c + 0.5) * FT, q.r * FT - 40, type]] : [];
                });
          const at = from[Math.floor(Math.random() * from.length)];
          const dir = Math.floor(Date.now() / 40000) % 2 ? 1 : -1;
          if (at) list.push({ type: "bloom", where: p.where, x: at[0] + (Math.random() - 0.5) * 60, y: at[1] + (Math.random() - 0.5) * 30, vx: dir * (W.wind ? 40 : 10 + Math.random() * 14), vy: 5 + Math.random() * 5, ph: Math.random() * 6, c: at[2] === "ipe" ? ["#ffd93d", "#c2670c"] : ["#b48cf0", "#ffe9a8"], life: 12 + Math.random() * 8 });
        }
        if (!farm && isNight && !W.snow && !W.rain && list.filter((q) => q.type === "fly").length < 14 && Math.random() < dt * 4) {
          list.push({ type: "fly", x: cam + Math.random() * cw, y: (p.where === "village" ? -view.current.top + ch * 0.4 : 120) + Math.random() * (p.where === "village" ? ch * 0.5 : 70), vx: 0, vy: 0, ph: Math.random() * 6, life: 8 + Math.random() * 6 });
        }
      }
      const indoor = INDOORS.includes(p.where);
      if (indoor && list.length < 14 && Math.random() < dt * 1.2) {
        list.push({ type: "dust", x: 40 + Math.random() * ((p.where === "in" ? HOUSE_W : IN_W) - 80), y: 40 + Math.random() * 160, vx: 2 - Math.random() * 4, vy: -1 - Math.random() * 2, ph: Math.random() * 6, life: 5 + Math.random() * 4 });
      }
      // dente-de-leão num vaso dentro de casa ou na copa: sem vento, as sementinhas flutuam por perto
      if (!outdoor && Math.random() < dt * 1.6 && list.filter((q) => q.type === "puff").length < 16) {
        const from = puffsPlaced(p.where, k, cam, cw);
        const at = from[Math.floor(Math.random() * from.length)];
        if (at) list.push({ type: "puff", where: p.where, x: at[0], y: at[1], floor: at[2], vx: (Math.random() - 0.5) * 18, vy: -5 - Math.random() * 6, ph: Math.random() * 6, turn: Math.random() * 6.28, spin: (Math.random() - 0.5) * 0.7, life: 8 + Math.random() * 6 });
      }
      // bolhinhas saindo da boca de quem nada
      if (p.swim && p.y - 22 > LAKE_SURF + 6 && Math.random() < dt * (p.dash > 0 ? 16 : 5)) {
        const y = p.y - 20 + Math.random() * 4;
        const up = 16 + Math.random() * 14;
        list.push({ type: "bubble", x: p.x + p.face * 12, y, vx: p.vx * 0.2, vy: -up, ph: Math.random() * 6, big: Math.random() < 0.35, life: (y - LAKE_SURF - 2) / up });
      }
      for (let i = list.length - 1; i >= 0; i--) {
        const q = list[i];
        q.ph += dt;
        if (q.type === "fly") {
          q.x += Math.sin(q.ph * 1.3) * 10 * dt;
          q.y += Math.cos(q.ph * 0.9) * 7 * dt;
        } else if (q.type === "spray") {
          q.vy += 320 * dt;
          q.x += q.vx * dt;
          q.y += q.vy * dt;
        } else if (q.type === "bloom") {
          // rodopia e vai descendo devagar
          q.x += (q.vx + Math.sin(q.ph * 1.6) * 12) * dt;
          q.y += (q.vy + Math.cos(q.ph * 2.3) * 5) * dt;
          if (q.where === "out") q.y = Math.min(q.y, GROUND - 2);
        } else if (q.type === "puff") {
          // sobe e desce devagar, balançando no paraquedas
          q.x += (q.vx + Math.sin(q.ph * 0.9) * 8) * dt;
          q.y += (q.vy * (isTop(q.where) ? 1 : Math.cos(q.ph * 0.35)) + Math.sin(q.ph * 1.7) * 5) * dt;
          if (q.where === "out" || q.where === "village") q.y = Math.min(q.y, GROUND - 5);
          else if (q.floor) q.y = Math.min(q.y, q.floor); // raspa no chão e segue
        } else if (q.type === "dust" || q.type === "rain") {
          q.x += q.vx * dt;
          q.y += q.vy * dt;
        } else if (q.type === "wind") {
          q.x += q.vx * dt;
          q.y += (q.vy + Math.sin(q.ph * 4) * 22) * dt;
        } else {
          q.x += (q.vx + Math.sin(q.ph * 2) * 10) * dt;
          q.y += q.vy * dt;
        }
        if (q.life !== undefined) q.life -= dt;
        const floor = farm ? Infinity : k === "ilha" && p.where === "out" ? OUT_VB : GROUND + 3;
        const dead = q.life !== undefined ? q.life <= 0 : q.y > floor;
        const wrong = indoor ? q.type !== "dust" && !(q.type === "puff" && q.where === p.where) : q.type === "dust" || ((q.type === "puff" || q.type === "bloom") && q.where !== p.where);
        if (dead || wrong) {
          // pinguinho de chuva respingando no chão
          if (q.type === "rain" && !farm && q.y > floor && list.length < max + 40) list.push({ type: "splash", x: q.x, y: GROUND - 1, vx: 0, vy: 0, ph: 0, life: 0.15 });
          list.splice(i, 1);
        }
      }
      return list;
    };

    const drawParts = (g, list, ox, t, afterNight, oy = 0) => {
      const P = PAL[artRef.current.season];
      list.forEach((q) => {
        const x = Math.round(q.x + ox);
        const y = Math.round(q.y + oy);
        if (q.type === "fly") {
          if (!afterNight) return;
          if (Math.sin(t * 3 + q.ph * 4) > -0.2) {
            px(g, x, y, "#fff59d");
            px(g, x + 1, y, "#fde047");
          }
          return;
        }
        // chuva por cima de tudo (depois do céu cinza e da noite)
        if ((q.type === "rain" || q.type === "splash") !== afterNight) return;
        if (q.type === "rain") {
          px(g, x, y, "#dbeafe");
          px(g, x, y - 1, "#bfdbfe");
          px(g, x - 1, y - 2, "#93b4d8");
          px(g, x - 1, y - 3, "#93b4d8");
          px(g, x - 1, y - 4, "rgba(147, 180, 216, 0.5)");
        } else if (q.type === "splash") {
          px(g, x - 1, y, "rgba(220, 235, 250, 0.8)");
          px(g, x + 1, y, "rgba(220, 235, 250, 0.8)");
        } else if (q.type === "bubble") {
          if (q.big) {
            [[0, -1], [-1, 0], [1, 0], [0, 1]].forEach(([a, b]) => px(g, x + a, y + b, "rgba(214, 244, 255, 0.75)"));
            px(g, x - 1, y - 1, "#ffffff");
          } else px(g, x, y, "rgba(230, 250, 255, 0.9)");
        } else if (q.type === "snow") px(g, x, y, "#ffffff");
        else if (q.type === "spray") px(g, x, y, q.ph > 3 ? "#ffffff" : "#a9dcf5");
        else if (q.type === "bloom") {
          // florzinha de ipê girando: ora em cruz, ora em xis, ora de lado
          const turn = Math.floor(q.ph * 2.5) % 3;
          (turn === 0 ? [[-1, 0], [1, 0], [0, -1], [0, 1]] : turn === 1 ? [[-1, -1], [1, -1], [-1, 1], [1, 1]] : [[-1, 0], [1, 0], [2, 0]]).forEach(([a, b]) => px(g, x + a, y + b, q.c[0]));
          px(g, x, y, q.c[1]);
        } else if (q.type === "puff") drawPuff(g, x, y, q.turn + Math.sin(q.ph * 0.8) * 0.7 + q.ph * q.spin);
        else if (q.type === "dust") px(g, x, y, "rgba(255, 236, 180, 0.7)");
        else if (q.type === "petal") {
          px(g, x, y, P.bloom || "#f9a8d4");
          px(g, x + 1, y, "#fbcfe8");
        } else {
          const col = q.type === "wind" ? ["#c2410c", "#ea580c", "#f59e0b", "#b45309"][Math.floor(q.ph * 3) % 4] : P.leaf[q.c];
          px(g, x, y, col);
          px(g, x + (Math.sin(q.ph * 3) > 0 ? 1 : -1), y, col);
          if (q.type === "wind") {
            px(g, x, y + 1, col);
            px(g, x + 1, y - (Math.sin(q.ph * 5) > 0 ? 1 : 0), col);
          }
        }
      });
    };
    // chuva escurece o céu e o mundo um pouquinho
    const rainTint = (g, cw, ch) => {
      if (!weatherRef.current.rain) return;
      g.save();
      // a tela toda (mesmo quando o desenho está deslocado para baixo): sem faixa clara em cima
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = "multiply";
      g.fillStyle = "#b4bccb";
      g.fillRect(-1, -1, cw + 2, ch + 2);
      g.restore();
    };

    // pesca: espera, mordida e o minigame da barra
    const updateFishing = (dt) => {
      const F = fishing.current;
      if (F.phase === "idle") return;
      const p = st.current;
      const now = performance.now() / 1000;
      const end = (msg, sound) => {
        fishing.current = { phase: "idle" };
        setFishGame(null);
        if (sound) sfx.play(sound);
        if (msg) say(msg);
      };
      if (p.where !== "out") return end();
      if (F.phase === "charge" || F.phase === "game") {
        keys.current.clear();
        p.analog = 0;
      }
      else if (keys.current.size || p.buffer > 0 || p.analog) return end(tx("Você recolheu a linha"));
      if (F.phase === "cast" && now - F.t0 > 0.55) {
        F.phase = "wait";
        F.biteAt = now + 1.4 + Math.random() * 4.6;
      } else if (F.phase === "wait" && now > F.biteAt) {
        F.phase = "bite";
        F.fish = pickFish(() => Math.random() ** (1 / perksRef.current.fish)); // com sorte, os raros mordem mais
        F.biteUntil = now + 1.4 - F.fish.difficulty * 0.6; // o raro dá menos tempo para fisgar
        sfx.play("bite");
      } else if (F.phase === "bite" && now > F.biteUntil) {
        end(tx("O peixe escapou..."), "fail");
      } else if (F.phase === "game") {
        const G = F.G;
        if (!modalOpen()) stepFishGame(G, dt);
        F.at = performance.now();
        const note = G.event && G.t - G.event.t < 0.8 ? G.event.type : "";
        // novidade: som e textos (o desenho é a cada quadro, sem passar pelo React)
        const haul = haulOf(G);
        const seen = `${G.phase}|${note}|${G.lines}|${G.pulls}|${haul.length}`;
        if (seen !== F.seen) {
          F.seen = seen;
          if (G.event && G.event !== F.heard) {
            F.heard = G.event;
            const snd = { pull: "reel", perfect: "clink", miss: "crack", dash: "splash", dive: "splash" }[G.event.type];
            if (snd) sfx.play(snd);
          }
          if (G.phase === "win" && !F.result) {
            const r = updateGarden((g) => addFish(g, G.fish.id));
            const more = r.ok && Math.random() < perksRef.current.extra && updateGarden((g) => addFish(g, G.fish.id)).ok; // Coleta: vem mais um
            const friends = haul.filter((id) => updateGarden((g) => addItem(g, `bicho:${id}`, 1)).ok).map((id) => ` + ${tx(BICHOS[id].name)}`); // presos na rede
            F.result = r.ok ? `${tx("Pescou")}: ${tx(G.fish.name)}${more ? " × 2" : ""}${friends.join("")}!` : tx(r.msg);
            sfx.play(r.ok ? "catch" : "fail");
          } else if (G.phase === "lose" && !F.result) {
            F.result = tx(G.lines > 0 ? "Demorou demais: o peixe fugiu!" : "A linha arrebentou!");
            sfx.play("fail");
          }
          setFishGame({ fish: G.fish, rules: G.rules, phase: G.phase, side: F.side, note, lines: G.lines, pulls: G.pulls, result: F.result || "", haul });
        }
        if (fishCanvas.current) drawFishWheel(fishCanvas.current, G);
        if (fishClock.current) fishClock.current.style.transform = `scaleX(${(G.left / G.rules.time).toFixed(3)})`;
        if ((G.phase === "win" || G.phase === "lose") && G.t - G.phaseAt > ENDING) end();
      }
    };

    // regador na mão do morador e a água caindo na terra
    const townWater = (g2, ox, top, t) => {
      NPCS.forEach((n) => {
        const s = npcState.current[n.id];
        const k = s.water ? performance.now() / 1000 - s.water.t0 : 9;
        if (k > 2.7) return;
        const x = Math.round(s.x + s.dir * 13) + ox;
        const y = s.y + top - 17;
        g2.save();
        g2.translate(x, y);
        if (s.dir > 0) g2.scale(-1, 1); // o bico do desenho fica à esquerda
        g2.rotate(-0.4 * Math.min(1, k * 4, (2.7 - k) * 4));
        g2.drawImage(canPic(), -8, -8, 16, 16);
        g2.restore();
        if (k < 0.25 || k > 2.45) return;
        const y1 = s.water.y + top;
        for (let i = 0; i < 9; i++) {
          const f = (t * 1.9 + i / 9) % 1;
          rect(g2, Math.round(x + s.dir * (8 + f * 5 + (i % 3))), Math.round(y + 2 + f * f * (y1 - y - 2)), 1, 2, i % 2 ? "#93c5fd" : "#dbeafe");
        }
      });
    };
    // moradores da vila: andam de um lado para o outro e param para conversar
    const updateNpcs = (dt) => {
      const p = st.current;
      if (p.where !== "village") return;
      const talking = bubbleRef.current && bubbleRef.current.until > Date.now() ? bubbleRef.current.npc : null;
      // o cesto e o teleférico levam um de cada vez
      const busy = (R) => (p.climb && p.climb.ride === R) || Boolean(npcOn(R));
      const now = performance.now() / 1000;
      NPCS.forEach((n) => {
        const s = npcState.current[n.id];
        if (talking === n.id && !s.ride) {
          s.dir = p.x < s.x ? -1 : 1;
          s.water = null;
          s.pose = null;
          return;
        }
        stepNpc(n, s, dt, busy);
        if (s.air) {
          // rastro de brilho enquanto voa
          s.water = null;
          if (Math.random() < dt * 5) glints.current.push({ x: s.x - s.dir * 6 + (Math.random() - 0.5) * 14, y: s.y - 6 - Math.random() * 14, vx: (Math.random() - 0.5) * 12, vy: 10 + Math.random() * 14, t0: now, col: n.hero.wings || "#fff7c2" });
          return;
        }
        if (!s.moving || s.ride || s.trip.length) return;
        s.water = null;
        // chegou do lado de um vaso ou de uma árvore: para e rega (cada um de novo só depois de 50 s)
        const T = townThirsty(n, s, gardenRef.current).find((q) => Math.abs(q.x - s.dir * q.gap - s.x) < 2 && !(now - (s.did?.[q.id] ?? -99) < 50));
        if (!T) return;
        s.did = { ...s.did, [T.id]: now };
        s.water = { x: T.x, y: T.y, t0: now };
        s.wait = 2.8;
        s.pose = null;
      });
    };
    // Tião: anda até uma parede da mina e bate a picareta nela
    const updateMiner = (dt) => {
      const p = st.current;
      if (p.where !== "mine") return;
      const G = gardenRef.current;
      const level = placeLevel(G, "mine");
      if (!minerRef.current || minerRef.current.level !== level) minerRef.current = { level };
      const s = minerRef.current;
      const b = bubbleRef.current;
      const ctx = { level, mined: minedNow(G) };
      const hit = stepMiner(s, dt, { zone: zoneIn(level), solid: (c, r) => zoneSolid("mine", c, r, ctx), talking: b && b.npc === MINER.id && b.until > Date.now() ? (p.fx < s.x ? "left" : "right") : null, speed: MINER.speed });
      if (hit !== WALL_HIT) return;
      playAction(npcRefs.current[MINER.id], "chop");
      const t0 = performance.now() / 1000;
      const d = s.dir === "left" ? -1 : 1;
      for (let k = 0; k < 6; k++) splashes.current.push({ x: s.x + d * 17, y: s.y - 14 - Math.random() * 10, vx: -d * (8 + Math.random() * 26), vy: -26 - Math.random() * 26, t0, col: ["#9ca3af", "#6b7280", "#d1d5db"][k % 3] });
    };
    const npcOn = (R) => NPCS.find((n) => npcState.current[n.id].ride?.ride === R);
    // quem está em cada caminho: a pessoa e os moradores
    const riders = (p) => [p.climb && p.climb.ride ? p.climb : null, ...NPCS.map((n) => npcState.current[n.id].ride)].filter((r) => r && r.ride);

    // sapinho: fica numa vitória-régia, coaxa e pula para outra de vez em quando
    const updateFrog = (t, L) => {
      const f = frog.current;
      const lake = artRef.current.kind;
      // sapos e rãs são do lago do campo e da ilha; na praia não tem. Depois de pegar um, o próximo demora
      if (!L || lake === "praia" || !frogOut(gardenRef.current, lake)) return (f.id = null);
      if (!f.id || f.lake !== lake) Object.assign(f, { id: pickBicho("sapo"), lake, pad: Math.floor(Math.random() * LILIES.length), jump: null, air: false, next: t + 4 + Math.random() * 4 });
      if (f.jump) {
        const k = Math.min(1, (t - f.jump.t0) / f.jump.dur);
        f.x = f.jump.x0 + (f.jump.x1 - f.jump.x0) * k;
        f.y = LAKE_SURF - 2 - Math.sin(Math.PI * k) * 22;
        f.air = true;
        if (k >= 1) {
          f.jump = null;
          f.air = false;
          f.pad = f.jump_to;
          f.next = t + 6 + Math.random() * 6;
        }
      } else {
        f.x = lilyX(L, f.pad);
        f.y = LAKE_SURF - 2;
        if (f.next < 1) f.next = t + 2;
        f.croak = Math.sin(t * 9) > 0 && (t % 6) < 0.8;
        if (t > f.next) {
          let to = f.pad;
          while (to === f.pad) to = clamp(f.pad + Math.floor(Math.random() * 5) - 2, 0, LILIES.length - 1); // para uma folha vizinha
          f.jump_to = to;
          f.face = lilyX(L, to) < f.x ? -1 : 1;
          f.jump = { t0: t, dur: 0.75, x0: f.x, x1: lilyX(L, to) };
        }
      }
      return f;
    };

    // cenário da pasta (o da estação de agora, se tiver)
    const sceneImg = (path) => seasonImg(path, artRef.current.season);
    const render = (t) => {
      const canvas = canvasRef.current;
      const front = frontRef.current;
      if (!canvas || !front) return;
      // mudou de lugar: o zoom mais distante só vale do lado de fora
      if (view.current.place !== st.current.where) fitRef.current();
      const g = canvas.getContext("2d");
      const gf = front.getContext("2d");
      g.imageSmoothingEnabled = false;
      gf.imageSmoothingEnabled = false;
      const v = view.current;
      const { cw, ch } = v;
      const p = st.current;
      const where0 = p.where;
      const moving = isTop(where0) ? p.moving : Math.abs(p.vx) > 5 || Math.abs(p.vy) > 5;
      // andou: a vista volta devagar para o herói
      if (cineRef.current && v.cinePan !== cineRef.current.id) {
        // começa olhando um pouco para o lado e para o céu
        v.cinePan = cineRef.current.id;
        v.panX = -Math.min(160, v.cw * 0.35);
        v.panY = -Math.min(28, v.ch * 0.1);
      }
      if (cineRef.current) {
        v.panX *= 0.985;
        v.panY *= 0.985;
      }
      if (moving) {
        v.panX *= 0.9;
        v.panY *= 0.9;
        if (Math.abs(v.panX) < 0.5) v.panX = 0;
        if (Math.abs(v.panY) < 0.5) v.panY = 0;
      }
      const T = camRef.current.camBase(p, v);
      const want = camRef.current.camClamp(p, v, T.cam + v.panX, T.top - v.panY);
      if (v.snap) {
        v.cam = want.cam;
        v.top = want.top;
        v.snap = false;
      } else {
        // mesma suavidade com a tela a 30, 60 ou 144 quadros por segundo
        const k = 1 - 0.84 ** (clamp(t - (v.t || t), 0, 0.1) * 60);
        v.cam += (want.cam - v.cam) * k;
        v.top += (want.top - v.top) * k;
        if (Math.abs(want.cam - v.cam) < 0.05) v.cam = want.cam;
        if (Math.abs(want.top - v.top) < 0.05) v.top = want.top;
      }
      v.t = t;
      // olhar as estrelas: a câmera sobe devagar para o céu
      const gz = gaze.current;
      gz.k = gz.target ? Math.min(1, gz.k + 0.006) : Math.max(0, gz.k - 0.012);
      const ease = gz.k * gz.k * (3 - 2 * gz.k);
      const cam = Math.round(v.cam);
      const top = Math.round(v.top + ease * ch * 1.3);
      const ox = -cam;
      const isNight = nightRef.current;
      const L = artRef.current.layers;
      gf.clearRect(0, 0, cw, ch);

      if (isTop(where0)) {
        if (where0 === "farm") renderFarm(g, gf, cam, top, t, isNight);
        else renderZone(g, gf, cam, top, t, isNight, where0);
        // pulando: a sombra fica no chão
        if (p.z > 0) {
          const sw0 = Math.round(11 - Math.min(4, p.z / 6));
          g.fillStyle = "rgba(0, 0, 0, 0.28)";
          g.fillRect(Math.round(p.fx) + ox - sw0, Math.round(p.fy) + top - 2, sw0 * 2, 3);
          g.fillRect(Math.round(p.fx) + ox - sw0 + 2, Math.round(p.fy) + top - 3, sw0 * 2 - 4, 5);
        }
        const list = particles(1 / 60, t, cam, cw);
        rainTint(g, cw, ch);
        drawParts(gf, list, ox, t, false, top);
      } else {
        const list = particles(1 / 60, t, cam, cw);
        const out = where0 === "out";
        const outdoor = out || where0 === "village" || where0 === "canopy";
        if (outdoor) {
          drawSky(g, cw, isNight, t, VH + top);
          // embaixo do céu vem a terra; na ilha voadora, mais céu
          rect(g, 0, VH + top, cw, Math.max(0, ch - VH - top), artRef.current.kind === "ilha" && where0 !== "canopy" ? (isNight ? "#304476" : "#dcf4fe") : "#5e3a1d");
        } else rect(g, 0, 0, cw, ch, "#24150a");
        g.save();
        g.translate(0, top);
        const V = artRef.current.villageArt;
        // vasos com plantas e árvores: atrás do personagem
        const potsHere = () => drawPots(g, potsAt(gardenRef.current, where0, artRef.current.kind), where0, ox, cw, artRef.current.season, t, Date.now());
        const raining = weatherRef.current.rain;
        if (L && out) {
          drawClouds(g, cw, cam, isNight, t, top);
          if (L.far) g.drawImage(L.far, Math.round(-900 - cam * FAR), -FAR_PAD);
          if (L.mid) g.drawImage(L.mid, Math.round(-900 - cam * MID), -PAD);
          g.drawImage(L.world, ox, -PAD);
          // frutas e flores das árvores do caminho que estão carregadas
          groveTrees(artRef.current.kind).forEach((q) => {
            if (FRUIT_OF[q.type] && q.x + ox > -80 && q.x + ox < cw + 80 && groveFull(gardenRef.current, q.id, q.type)) groveFruit(g, q, artRef.current.season, ox);
          });
          // mangas na copa e a vara guardada ao lado da árvore
          drawBlooms(g, ox, gardenRef.current, cw, Date.now());
          drawApples(g, ox, gardenRef.current.apples);
          if (!pole.current.held) drawPoleRest(g, ox);
          potsHere();
          // peixes no lago (a água da frente passa por cima deles)
          const lk = artRef.current.lake;
          if (lk) {
            drawBridge(g, ox, lk, "back", artRef.current.season === "inverno");
            if (fishRef.current.key !== artRef.current.kind) fishRef.current = { key: artRef.current.kind, list: makeFish(lk, Math.round((lk.x1 - lk.x0) / 70), lakeKinds()) };
            updateFish(fishRef.current.list, lk, 1 / 60, t);
            drawFish(g, ox, fishRef.current.list);
          }
          if (artRef.current.kind === "praia") {
            // peixes do mar (não pulam: o trapiche está em cima)
            if (!seaFish.current) seaFish.current = makeFish(SEA_WATER, 9).map((f) => ({ ...f, nextJump: Infinity }));
            if (ox > -SEA_WATER.x1 - 40) {
              updateFish(seaFish.current, SEA_WATER, 1 / 60, t);
              drawFish(g, ox, seaFish.current);
            }
            drawWaves(g, ox, t);
          }
          if (artRef.current.kind === "ilha") drawFalls(g, ox, SCENES.ilha.islands, t);
          const now = Date.now();
          drawOutsidePlants(g, ox, gardenRef.current.tiles, artRef.current.levels.farm, now, t, raining);
          drawParts(g, list, ox, t, false);
          rainTint(g, cw, ch);
          if (isNight) drawNight(g, cw, lk ? [...L.worldLights, ...bridgeLights(lk)] : L.worldLights, ox, false, top);
        } else if (where0 === "village") {
          drawClouds(g, cw, cam, isNight, t, top);
          // subindo a árvore, a paisagem de longe desce mais devagar
          const lift = Math.round(clamp(top * 0.12, 0, 70));
          g.drawImage(V.far, Math.round(-900 - cam * FAR), -FAR_PAD - lift);
          g.drawImage(sceneImg(sceneSkinPath(artRef.current.kind === "ilha" ? "ilha" : "campo", "mid")) || V.mid, Math.round(-900 - cam * MID), -PAD - Math.round(lift * 0.4));
          const skin = sceneImg(artRef.current.kind === "ilha" ? EXTRA_SCENES.vilaIlha : EXTRA_SCENES.vila);
          g.drawImage(skin && skin.width === VILLAGE_W ? skin : V.world, ox, -VPAD);
          TOWN_TREES.forEach((q) => q.x + ox > -80 && q.x + ox < cw + 80 && putTree(g, q.x + ox, GROUND, q.type, groveFull(gardenRef.current, q.id, q.type) ? 3 : BARE, artRef.current.season));
          drawHutSmoke(g, ox, t);
          drawRides(g, ox, 0, riders(p), false, t);
          potsHere();
          townWater(gf, ox, top, t);
          drawRides(gf, ox, top, riders(p), true, t);
          drawParts(g, list, ox, t, false);
          rainTint(g, cw, ch);
          if (isNight) drawNight(g, cw, V.lights, ox, false, top);
        } else if (where0 === "canopy") {
          const C = artRef.current.canopyArt;
          drawClouds(g, cw, cam, isNight, t, top);
          // lá de cima a floresta fica bem lá embaixo
          if (L && L.far) g.drawImage(L.far, Math.round(-900 - cam * FAR * 0.5), -FAR_PAD + 120);
          g.drawImage(sceneImg(EXTRA_SCENES.copa) || C.c, ox, -PAD);
          drawTopBlooms(g, ox, gardenRef.current, Date.now());
          potsHere();
          drawParts(g, list, ox, t, false);
          rainTint(g, cw, ch);
          if (isNight) drawNight(g, cw, C.lights, ox, false, top);
        } else if (where0 === "mage") {
          g.drawImage(sceneImg(EXTRA_SCENES.torre) || V.mage, ox, 0);
          drawParts(g, list, ox, t, false);
          if (isNight) drawNight(g, cw, V.mageLights, ox, true, top);
          drawCauldron(g, ox, t);
        } else if (where0 === "alchemy") {
          g.drawImage(sceneImg(EXTRA_SCENES.alquimista) || V.alchemy, ox, 0);
          drawParts(g, list, ox, t, false);
          if (isNight) drawNight(g, cw, V.alchemyLights, ox, true, top);
          drawCauldron(g, ox, t, BREW_POT_X, BREW);
        } else if (where0 === "forge") {
          g.drawImage(sceneImg(EXTRA_SCENES.couraria) || V.forge, ox, 0);
          drawParts(g, list, ox, t, false);
          if (isNight) drawNight(g, cw, V.forgeLights, ox, true, top);
        } else if (where0 === "shop") {
          g.drawImage(sceneImg(EXTRA_SCENES.loja) || V.shop, ox, 0);
          drawParts(g, list, ox, t, false);
          if (isNight) drawNight(g, cw, V.shopLights, ox, true, top);
        } else if (L) {
          g.drawImage(L.house, ox, 0);
          drawRoomWindow(g, L.win, ox, isNight, t);
          drawPendulum(g, ox, t);
          drawKitchen(g, ox, t);
          const under = artRef.current.cellarArt;
          const { cauldron, forge, hammer } = gardenRef.current;
          const own = cauldron || forge;
          g.drawImage(skinImg(own ? EXTRA_SCENES.porao : EXTRA_SCENES.poraoEscuro) || (own ? under.c : under.dark), ox, 0);
          if (cauldron) drawShelves(g, ox, gardenRef.current.shelves);
          potsHere();
          drawParts(g, list, ox, t, false);
          if (isNight) drawNight(g, cw, own ? under.lights(L.houseLights) : L.houseLights, ox, true, top);
          if (cauldron) drawCellarPot(g, ox, t);
          if (forge) drawForge(g, ox, t, { jobs: meltOf(gardenRef.current), hammer, coal: coalIn(gardenRef.current), anvil: gardenRef.current.anvil, hitAt: anvilHit.current }, Date.now());
        }
        drawParts(g, list, ox, t, true);
        g.restore();
        // por cima do herói: a água do lago, as vitórias-régias e o sapo
        const lake = out ? artRef.current.lake : null;
        if (!lake && rodHeld.current) {
          holdArm(heroRef.current, null);
          rodHeld.current = false;
        }
        if (lake) {
          gf.save();
          gf.translate(0, top);
          drawBridge(gf, ox, lake, "front", artRef.current.season === "inverno", isNight);
          drawLakeFront(gf, ox, lake, t, updateFrog(t, lake), isNight);
          const F = fishing.current;
          const rq = F.phase === "idle" ? null : rodPose(F, t);
          if (rq || rodHeld.current) holdArm(heroRef.current, rq);
          rodHeld.current = Boolean(rq);
          if (F.phase !== "idle") {
            const tip = movedPoint(ROD_TIP, rq);
            const face = p.face || 1;
            const hx2 = Math.round(p.x) + ox;
            const hy2 = Math.round(p.y);
            // ponta da vara que está na mão (grade do personagem: 1 quadradinho = 1 px;
            // centro do desenho em c 17,5 e os pés na linha 39)
            const size = heroSize(heroClsRef.current);
            const tipX = hx2 + Math.round(face * (tip.c - 17.5) * size);
            const tipY = hy2 - Math.round((39 - tip.r) * size) - (raceOf(heroClsRef.current) === "fairy" ? 5 : 0);
            if (F.phase === "charge") {
              const pw = 0.5 - 0.5 * Math.cos((t - F.t0) * 3.4);
              rect(gf, hx2 - face * 18 - 2, hy2 - 54, 5, 28, "#1f130a");
              rect(gf, hx2 - face * 18 - 1, hy2 - 27 - Math.round(pw * 26), 3, Math.round(pw * 26), pw > 0.72 ? "#22c55e" : pw > 0.4 ? "#facc15" : "#ef4444");
            } else {
              let bx = F.bx + ox;
              const surf = LAKE_SURF - 1 + (F.sea ? 5 : 0); // no mar, na frente do trapiche
              let by = surf;
              if (F.phase === "cast") {
                const k = Math.min(1, (t - F.t0) / 0.55);
                bx = tipX + (F.bx + ox - tipX) * k;
                by = tipY + (surf - tipY) * k - Math.sin(Math.PI * k) * 42;
              } else if (F.phase === "bite" || F.phase === "game") by += Math.sin(t * 25) > 0 ? 2 : 0;
              else by += Math.sin(t * 2) > 0.6 ? 1 : 0;
              const dots = Math.max(48, Math.ceil(Math.hypot(bx - tipX, by - tipY) * 1.2)); // da ponte a linha é mais comprida
              for (let k = 0; k <= dots; k++) {
                const f = k / dots;
                px(gf, tipX + (bx - tipX) * f, tipY + (by - tipY) * f + Math.sin(Math.PI * f) * (F.phase === "game" ? 2 : 9), "rgba(240, 240, 240, 0.75)");
              }
              if (!drawSprite(gf, SPRITES.bobber, bx, by - 1)) {
                rect(gf, bx - 1, by - 2, 3, 2, "#ef4444");
                rect(gf, bx - 1, by, 3, 1, "#ffffff");
              }
              if (F.phase === "bite") {
                // "!" grande, pulando e piscando (vermelho/amarelo) para chamar atenção
                const jy = Math.round(Math.abs(Math.sin(t * 9)) * -4);
                const colB = Math.sin(t * 14) > 0 ? "#facc15" : "#ff6b6b";
                rect(gf, hx2 - 6, hy2 - 92 + jy, 13, 20, "#1f130a");
                rect(gf, hx2 - 4, hy2 - 90 + jy, 9, 16, colB);
                rect(gf, hx2 - 6, hy2 - 69 + jy, 13, 10, "#1f130a");
                rect(gf, hx2 - 4, hy2 - 67 + jy, 9, 6, colB);
              }
            }
          }
          // pingos de chuva fazendo rodinhas no lago
          if (raining) {
            for (let k = 0; k < 6; k++) {
              const rx = lake.x0 + ((Math.floor(t * 7) * 53 + k * 97) % (lake.x1 - lake.x0));
              px(gf, rx + ox - 1, LAKE_SURF, "#e0f2fe");
              px(gf, rx + ox + 1, LAKE_SURF, "#e0f2fe");
            }
          }
          gf.restore();
        }
        // a vara na mão (na frente do herói)
        if (out && pole.current.held) {
          gf.save();
          gf.translate(0, top);
          drawPole(gf, ox, Math.round(p.x), Math.round(p.y) - 16, pole.current.ang, t - pole.current.apple < 0.7 && (pole.current.got || true));
          gf.restore();
        }
        // balcão da loja na frente do vendedor
        if (where0 === "shop") gf.drawImage(sceneImg(EXTRA_SCENES.balcao) || V.shopFront, ox, top);
        if (where0 === "alchemy") {
          const a = alchemist.current;
          gf.drawImage(sceneImg(EXTRA_SCENES.alquimistaBalcao) || V.alchemyFront, ox, top);
          if (a) {
            gf.save();
            gf.translate(0, top);
            drawToss(gf, ox, tossK(a), a.tosses);
            if (a.mode === "alert") drawAlert(gf, a.x + ox, FLOOR1 - 66, a.t);
            gf.restore();
          }
        }
        if (where0 === "forge") gf.drawImage(sceneImg(EXTRA_SCENES.courariaBalcao) || V.forgeFront, ox, top);
      }

      // golpe da arma (2): um risco branco em arco na frente do herói
      const sw = t - swingAt.current;
      if (sw >= 0 && sw < 0.24) {
        const hx0 = isTop(where0) ? p.fx : p.x;
        const hy0 = isTop(where0) ? p.fy - p.z : p.y;
        const f = p.face || 1;
        const k = sw / 0.24;
        // soco: estrelinha de impacto na frente da mão
        if (swingKind.current === "punch") {
          const cx = Math.round(hx0 + ox + f * 25);
          const cy = Math.round(hy0 + top - 12);
          const col = `rgba(255, 255, 255, ${(1 - k).toFixed(2)})`;
          for (let a = 0; a < 8; a++) for (let q = 1 + Math.round(k * 4); q < 4 + Math.round(k * 4); q++) px(gf, cx + Math.round(Math.cos((a * Math.PI) / 4) * q), cy + Math.round(Math.sin((a * Math.PI) / 4) * q), col);
        } else for (let a = 0; a < 18; a++) {
          const u = a / 17;
          if (u > k * 1.6) break;
          const an = -1.5 + u * 2.4;
          const col = `rgba(255, 255, 255, ${(0.9 * (1 - k)).toFixed(2)})`;
          const x = Math.round(hx0 + ox + f * (5 + Math.cos(an) * 15));
          const y = Math.round(hy0 + top - 24 + Math.sin(an) * 15);
          px(gf, x, y, col);
          px(gf, x + f, y, col);
        }
      }

      // flechas, feitiços e folhas (Num 2)
      const SH = shots.current;
      for (let i = SH.length - 1; i >= 0; i--) {
        const q = SH[i];
        const age = t - q.t0;
        if (q.kind === "bomb") {
          if (q.where !== where0) {
            SH.splice(i, 1);
            continue;
          }
          // pelo relógio, para cair no mesmo lugar em qualquer computador
          const fly = q.farm ? Math.min(age, 0.6) : age;
          q.x = q.x0 + q.vx * fly;
          q.y = q.y0 + q.vy * fly + (q.farm ? 0 : 200 * fly * fly);
          const landed = q.farm ? age > 0.6 : q.y >= q.floor - 3 && fly > 0.3;
          if (landed && !q.farm) q.y = q.floor - 3;
          if (landed) {
            SH.splice(i, 1);
            blastRef.current(q);
            continue;
          }
          const bx = Math.round(q.x + ox);
          const by = Math.round(q.y + top - (q.farm ? 14 + Math.sin((age / 0.6) * Math.PI) * 18 - (age / 0.6) * 10 : 0));
          if (q.farm) rect(gf, bx - 3, Math.round(q.y + top) - 1, 7, 2, "rgba(0,0,0,0.3)");
          rect(gf, bx - 2, by - 3, 5, 7, "#1b2029");
          rect(gf, bx - 3, by - 2, 7, 5, "#1b2029");
          rect(gf, bx - 2, by - 2, 2, 2, "#8a94a8");
          px(gf, bx + 1, by - 4, "#d8c08a");
          px(gf, bx + 2, by - 5, "#d8c08a");
          rect(gf, bx + 2, by - 7, 2, 2, Math.floor(t * 20) % 2 ? "#fff6bd" : "#ff9a2a");
          for (let k = 1; k <= 4; k++) px(gf, Math.round(bx + 2 - (q.vx / 150) * k * 3), by - 6 + (k % 2), `rgba(255, 176, 60, ${(1 - k / 5).toFixed(2)})`);
          continue;
        }
        if (q.where !== where0 || age > 1.6 || (q.kind !== "arrow" && age > 0.9)) {
          SH.splice(i, 1);
          continue;
        }
        if (q.stuck === undefined) {
          if (q.grav) q.vy += 320 / 60;
          q.x += q.vx / 60;
          q.y += q.vy / 60;
          q.ang = Math.atan2(q.vy, q.vx);
          if (!isTop(where0) && q.y > GROUND - 1) {
            if (q.kind !== "arrow") {
              SH.splice(i, 1);
              continue;
            }
            q.y = GROUND - 1;
            q.stuck = age;
          }
        } else if (age - q.stuck > 0.8) {
          SH.splice(i, 1);
          continue;
        }
        const sx = q.x + ox;
        const sy = q.y + top;
        if (q.kind === "arrow" && drawSprite(gf, SPRITES.arrow, Math.round(sx), Math.round(sy), { ang: q.ang || 0.0001 })) continue;
        if (q.kind === "arrow") {
          const c = Math.cos(q.ang);
          const si = Math.sin(q.ang);
          for (let k = -5; k <= 4; k++) px(gf, Math.round(sx + c * k), Math.round(sy + si * k), k >= 3 ? "#e2e8f0" : k <= -4 ? "#ef4444" : "#8b5a2b");
        } else if (q.kind === "spell") {
          for (let k = 1; k <= 5; k++) px(gf, Math.round(sx - (q.vx / 170) * k * 3 + Math.sin(t * 30 + k) * 1.5), Math.round(sy - (q.vy / 170) * k * 3 + Math.cos(t * 25 + k)), `rgba(192, 132, 252, ${(1 - k / 6).toFixed(2)})`);
          if (drawSprite(gf, SPRITES.spell, Math.round(sx), Math.round(sy))) continue;
          rect(gf, Math.round(sx) - 2, Math.round(sy) - 2, 5, 5, "rgba(168, 85, 247, 0.55)");
          rect(gf, Math.round(sx) - 1, Math.round(sy) - 1, 3, 3, "#e9d5ff");
          px(gf, Math.round(sx), Math.round(sy), "#ffffff");
        } else if (q.kind === "star") {
          // estrelinha com rastro de pó brilhante
          for (let k = 1; k <= 7; k++) px(gf, Math.round(sx - (q.vx / 190) * k * 3), Math.round(sy - (q.vy / 190) * k * 3 + Math.sin(t * 22 + k * 1.7) * 2.4), k % 2 ? `rgba(253, 164, 200, ${(1 - k / 8).toFixed(2)})` : `rgba(254, 240, 138, ${(1 - k / 8).toFixed(2)})`);
          if (!drawSprite(gf, SPRITES.starShot, Math.round(sx), Math.round(sy))) drawStarShot(gf, Math.round(sx), Math.round(sy));
        } else {
          for (let k = 0; k < 3; k++) {
            const a = t * 14 + (k * Math.PI * 2) / 3;
            const lx = Math.round(sx + Math.cos(a) * 4);
            const ly = Math.round(sy + Math.sin(a) * 4);
            if (drawSprite(gf, SPRITES.leafShot, lx, ly)) continue;
            px(gf, lx, ly, "#4ade80");
            px(gf, lx + 1, ly, "#16a34a");
          }
        }
      }

      // bombas: clarão, bola de fogo e fumaça
      blasts.current = blasts.current.filter((b) => b.where === where0 && t - b.t0 < 0.8);
      blasts.current.forEach((b) => {
        const k = (t - b.t0) / 0.8;
        const cx = Math.round(b.x + ox);
        const cy = Math.round(b.y + top - 6);
        const ball = (x, y, r, col) => { for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); rect(gf, x - w, y + j, w * 2 + 1, 1, col); } };
        for (let i = 0; i < 9; i++) {
          const a = i * 0.698 + b.t0;
          const d = 8 + Math.sqrt(k) * 30;
          ball(Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d * 0.7 - k * 12), Math.max(0, Math.round((1 - k) * 8)), k < 0.25 ? "#ffb02e" : k < 0.45 ? "#e2571a" : `rgba(74, 68, 72, ${(0.9 - k * 0.8).toFixed(2)})`);
        }
        if (k < 0.4) ball(cx, cy, Math.round(10 + k * 30), k < 0.12 ? "#ffffff" : k < 0.25 ? "#ffe67a" : "#ff8a1e");
        if (k > 0.1 && k < 0.35) ball(cx, cy, Math.round(6 + k * 18), "#fff4c0");
        for (let i = 0; i < 12; i++) { const a = i * 0.524 + 0.2; const d = k * (40 + (i % 4) * 8); rect(gf, Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d * 0.8 + k * k * 26), 2, 2, i % 2 ? "#ffd23f" : "#4b4048"); }
      });

      // céu estrelado por cima de tudo
      if (ease > 0.01) drawStarSky(gf, cw, ch, t, Math.min(1, ease * 1.15));

      // luz do cenário nos personagens: perto de tocha, poste, janela ou lustre fica mais claro
      const sceneLights =
        !isNight || !L
          ? null
          : where0 === "out"
            ? L.worldLights
            : where0 === "in"
              ? hasCellar(gardenRef.current) ? artRef.current.cellarArt.lights(L.houseLights) : L.houseLights
              : where0 === "village"
                ? artRef.current.villageArt.lights
                : where0 === "mage"
                  ? artRef.current.villageArt.mageLights
                : where0 === "alchemy"
                  ? artRef.current.villageArt.alchemyLights
                : where0 === "forge"
                  ? artRef.current.villageArt.forgeLights
                  : where0 === "shop"
                  ? artRef.current.villageArt.shopLights
                  : where0 === "canopy"
                    ? artRef.current.canopyArt.lights
                    : null;
      const litAt = (x, y) => {
        if (!sceneLights) return 0;
        let best = 0;
        sceneLights.forEach((l) => {
          const lx = l.w ? l.x + l.w / 2 : l.x;
          const ly = l.h ? l.y + l.h / 2 : l.y;
          const R = (l.glow || 20) * 2.3 + 12;
          const d = Math.hypot(lx - x, ly - y);
          if (d < R) best = Math.max(best, (1 - d / R) ** 1.2 * (l.w ? 0.75 : 1));
        });
        return Math.min(1, best);
      };

      // moradores e vendedor (HTML) + balão de fala
      NPCS.forEach((n) => {
        const el = npcRefs.current[n.id];
        if (!el) return;
        if (where0 === "mage") {
          // Mestre Nilson em casa, ao lado do caldeirão (olha para quem chega)
          el.style.transform = `translate(${((MAGE_SPOT.x + ox) * v.s).toFixed(1)}px, ${((MAGE_SPOT.y + top) * v.s).toFixed(1)}px)`;
          setVar(el, "--pw-lit", litAt(MAGE_SPOT.x, MAGE_SPOT.y - 20).toFixed(2));
          const left = p.x < MAGE_SPOT.x;
          if (el.pwLeft !== left) {
            el.pwLeft = left;
            el.pwPose({ is: null, left });
          }
          return;
        }
        const ns = npcState.current[n.id];
        const nx = Math.round(ns.x) + ox;
        const ny = Math.round(ns.y) + top;
        // fora da tela não precisa ser desenhado
        const seen = nx > -50 && nx < cw + 50 && ny > -10 && ny < ch + 80;
        if (el.pwSeen !== seen) {
          el.pwSeen = seen;
          el.style.display = seen ? "" : "none";
        }
        if (!seen) return;
        // o jeito do corpo fica anotado no próprio elemento: ao voltar para a vila ele é outro e recebe tudo de novo
        // (antes o morador voltava virado para a direita e parado, e andava de costas)
        const look = `${ns.pose}${ns.dir < 0}${ns.air ? "voa" : ""}`;
        if (el.pwLook !== look) {
          el.pwLook = look;
          el.classList.toggle("flying", Boolean(ns.air));
          el.pwPose({ is: ns.pose, left: ns.dir < 0 });
        }
        el.style.transform = `translate(${(nx * v.s).toFixed(1)}px, ${(ny * v.s).toFixed(1)}px)`;
        setVar(el, "--pw-lit", (Math.round(litAt(ns.x, ns.y - 20) * 12) / 12).toFixed(2));
      });
      const tiao = where0 === "mine" ? minerRef.current : null;
      const mEl = npcRefs.current[MINER.id];
      if (tiao && mEl) {
        const look = `${tiao.moving}${tiao.dir}`;
        if (mEl.pwLook !== look) {
          mEl.pwLook = look;
          mEl.pwPose({ is: tiao.moving ? "walk" : null, left: tiao.dir === "left" });
        }
        mEl.style.transform = `translate(${((tiao.x + ox) * v.s).toFixed(1)}px, ${((tiao.y + top) * v.s).toFixed(1)}px)`;
        // quem está mais embaixo na tela fica na frente
        mEl.style.zIndex = tiao.y > p.fy ? 3 : "";
      }
      const rubiAt = rubiShop(artRef.current.levels.mine);
      // Traceiro: mexe no caldeirão, leva um susto com a visita e corre para a bancada
      const potion = where0 === "alchemy" ? alchemist.current || (alchemist.current = newAlchemist()) : (alchemist.current = null);
      const tEl = npcRefs.current[ALCHEMIST.id];
      if (potion && tEl) {
        const step = Math.min(0.05, t - (potion.last || t));
        potion.last = t;
        const did = stepAlchemist(potion, step);
        if (did === "toss") {
          playAction(tEl, "chop");
          sfx.play("rustle");
        } else if (did === "alert") sfx.play("pop");
        else if (did === "ready") setBubble({ npc: ALCHEMIST.id, text: tx("Visita! Seja bem-vindo à minha oca!"), until: Date.now() + 2600 });
        let slide = 0;
        if (potion.mode === "sell") {
          const s = potion.stroll || (potion.stroll = { x: 0, dir: -1, wait: 3, turn: 3, to: 0 });
          const said = bubbleRef.current;
          stepSeller(s, step, 9, said && said.npc === ALCHEMIST.id && said.until > Date.now() ? -1 : 0);
          slide = s.x;
          potion.dir = s.dir;
          potion.moving = s.moving;
        }
        const look = `${potion.moving}${potion.dir}`;
        if (tEl.pwLook !== look) {
          tEl.pwLook = look;
          tEl.pwPose({ is: potion.moving ? "walk" : null, left: potion.dir < 0 });
        }
        setVar(tEl, "--walk-dur", potion.mode === "run" ? "0.26s" : "0.5s");
        // atrás da bancada ele sobe num degrau, para aparecer por cima dela
        const floorY = FLOOR1 + (FLOOR1_SHOP - FLOOR1) * clamp((SELL_SPOT + 24 - potion.x) / 14, 0, 1);
        tEl.style.transform = `translate(${((potion.x + slide + ox) * v.s).toFixed(1)}px, ${((floorY + top) * v.s).toFixed(1)}px)`;
        setVar(tEl, "--pw-lit", (Math.round(litAt(potion.x, FLOOR1_SHOP - 20) * 12) / 12).toFixed(2));
      }
      const SELLER = where0 === "mine" ? RUBI : where0 === "forge" ? LEATHER : VENDOR;
      const vEl = npcRefs.current[SELLER.id];
      const sellerX = SELLER === RUBI ? rubiAt.x : SELLER.x;
      if (vEl) {
        const s = sellerMove.current[SELLER.id] || (sellerMove.current[SELLER.id] = { x: 0, dir: -1, wait: 2, turn: 3, to: 0 });
        const said = bubbleRef.current;
        stepSeller(s, Math.min(0.05, t - (s.t || t)), SELLER === RUBI ? 3 : 12, said && said.npc === SELLER.id && said.until > Date.now() ? ((isTop(where0) ? p.fx : p.x) < sellerX + s.x ? -1 : 1) : 0);
        s.t = t;
        const look = `${s.moving}${s.dir}`;
        if (vEl.pwLook !== look) {
          vEl.pwLook = look;
          vEl.pwPose({ is: s.moving ? "walk" : null, left: s.dir < 0 });
        }
        const y = SELLER === RUBI ? rubiAt.y : FLOOR1_SHOP;
        vEl.style.transform = `translate(${((sellerX + s.x + ox) * v.s).toFixed(1)}px, ${((y + top) * v.s).toFixed(1)}px)`;
        if (SELLER !== RUBI) setVar(vEl, "--pw-lit", litAt(SELLER.x, y - 20).toFixed(2));
      }
      const bub = bubbleRef.current;
      const bEl = document.querySelector(".pw-wrap .pw-bubble");
      if (bub && bEl) {
        const mineNpc = bub.npc === RUBI.id ? rubiAt : bub.npc === MINER.id ? minerRef.current : null;
        const shopNpc = bub.npc === VENDOR.id ? VENDOR : bub.npc === LEATHER.id ? LEATHER : bub.npc === ALCHEMIST.id ? alchemist.current : null;
        const bx = mineNpc ? mineNpc.x : shopNpc ? shopNpc.x : where0 === "mage" ? MAGE_SPOT.x : npcState.current[bub.npc] ? npcState.current[bub.npc].x : 0;
        const byy = mineNpc ? mineNpc.y + (mineNpc === rubiAt ? 4 : 0) : shopNpc ? FLOOR1_SHOP : where0 === "mage" ? MAGE_SPOT.y : npcState.current[bub.npc]?.y ?? GROUND;
        bEl.style.transform = `translate(${((bx + ox) * v.s).toFixed(1)}px, ${((byy - 62 + top) * v.s).toFixed(1)}px)`;
      }

      // herói (HTML por cima)
      const heroEl = heroRef.current;
      const hx = isTop(where0) ? p.fx : p.x;
      const hy = isTop(where0) ? p.fy - p.z : footY(p);
      if (heroEl) {
        // posição exata em relação à câmera (arredondar os dois separados fazia o herói tremer)
        const lookUp = top - Math.round(v.top);
        heroEl.style.transform = `translate(${((hx - v.cam) * v.s).toFixed(1)}px, ${((hy + v.top + lookUp) * v.s).toFixed(1)}px)`;
        const sp = isTop(where0) ? (p.moving ? (p.run ? 1.4 : 1) : 0) : Math.min(1.4, Math.abs(p.vx) / MAX_SPEED);
        setVar(heroEl, "--walk-dur", `${(0.5 - Math.round(sp * 5) * 0.032).toFixed(3)}s`);
        heroEl.classList.toggle("swimming", Boolean(p.swim || p.leap));
        if (p.swim || p.leap) {
          // deita na água para nadar; parado fica de pé, boiando; subindo empina, descendo mergulha
          const go = Math.abs(p.vx) > 8;
          const lean = p.leap ? clamp(62 + p.vy * 0.22, 14, 100) : go ? clamp(36 + p.vy * 0.3, 12, 52) : clamp(p.vy * 0.12, -6, 10);
          setVar(heroEl, "--swim-lean", `${Math.round(lean / 4) * 4 * p.face}deg`);
          heroEl.classList.toggle("swim-go", go);
          heroEl.classList.toggle("swim-fast", go && p.dash > 0);
        }
        heroEl.classList.toggle("fishing", fishing.current.phase !== "idle");
        heroEl.classList.toggle("sitting", Boolean(p.sitting));
        setVar(heroEl, "--pw-lit", isTop(where0) ? "0" : (Math.round(litAt(hx, hy - 20) * 12) / 12).toFixed(2));
        heroEl.style.opacity = String(Math.max(0, 1 - ease * 1.4));
      }
      heroEl?.classList.toggle("flying", Boolean(p.glide));
      // a Fada flutua: a sombra fica no chão, menor quanto mais alto ela está
      if (raceOf(heroClsRef.current) === "fairy" && !p.climb && !p.sitting && !isTop(where0)) {
        let gy = hy;
        while (gy < hy + 160 && !boxHits(p, p.x, gy + 0.5)) gy += TILE;
        const w = Math.round(8 * (1 - (gy - hy) / 200));
        if (gy < hy + 160) {
          rect(g, Math.round(hx) + ox - w, Math.round(gy) + top - 1, w * 2, 2, "rgba(20, 14, 30, 0.3)");
          rect(g, Math.round(hx) + ox - w + 2, Math.round(gy) + top - 2, w * 2 - 4, 4, "rgba(20, 14, 30, 0.18)");
        }
      }
      // barra "voou" em cima da Fada: enche segurando o Espaço; cheia, mostra as batidas que restam
      const fly = flyRef.current;
      if (fly) {
        const on = !modalOpen() && (p.flyK > 0.1 || p.wings > 0);
        fly.classList.toggle("on", on);
        if (on) {
          const ready = p.wings > 0 && !(p.flyK > 0.1);
          fly.style.transform = `translate(${((hx - v.cam) * v.s).toFixed(1)}px, ${((hy - 48 + top) * v.s).toFixed(1)}px)`;
          fly.classList.toggle("ready", ready);
          setVar(fly, "--fly", `${Math.round((ready ? p.wings / (perksRef.current.wings || 1) : p.flyK) * 100)}%`);
        }
      }
      const nextPose =
        isTop(where0) ? (p.z > 0 ? "jump" : p.moving ? "walk" : "idle") : p.climb ? p.climb.pose || "climb" : p.swim || p.leap ? "swim" : p.air ? "jump" : Math.abs(p.vx) > 6 ? "walk" : "idle";
      if (nextPose !== p.pose) {
        p.pose = nextPose;
        setPose(nextPose);
      }
      setFacing((f) => (f === p.face ? f : p.face));

      // mouse numa árvore (ou num vaso plantado): cartão com o tempo das frutas e flores
      const M = mouseAt.current;
      const over = M && !modalOpen() ? treeUnder(where0, view.current.cam + M.sx / view.current.s, M.sy / view.current.s - top, gardenRef.current, artRef.current) : null;
      setTipTree((was) => ((was && was.key) === (over && over.key) ? was : over));
      if (over && treeRef.current) {
        const el = treeRef.current;
        const half = el.offsetWidth / 2 + 6;
        const cx = clamp(M.sx, half, Math.max(half, view.current.cw * view.current.s - half));
        const below = M.sy - 14 - el.offsetHeight < 80; // sem espaço em cima
        el.style.transform = `translate(${cx.toFixed(1)}px, ${(below ? M.sy + 26 + el.offsetHeight : M.sy - 14).toFixed(1)}px)`;
      }
      // vaso na mão: prévia de onde ele vai ficar (verde = pode, vermelho = não pode)
      if (potMouse.current && Math.abs(p.vx) > 6 && performance.now() - potMouse.current.t > 700) potMouse.current = null; // andando sem mexer o mouse: volta para o personagem
      const decor = isTop(where0) ? null : heldApi.current.held();
      const weedAt = decor && decor.tool === "weed" && !modalOpen() ? heldApi.current.weedAim() : null;
      if (weedAt) {
        const [ax, ay] = [weedAt.x + ox, weedAt.y + top];
        gf.save();
        gf.globalAlpha = 0.72;
        drawPot(gf, { kind: WILD, y: ay, plant: { crop: decor.info.crop.id, grown: decor.info.crop.grow, set: true } }, ax, artRef.current.season, 0, 0);
        gf.restore();
        const [bx, by, bw, bh] = [Math.round(ax) - 13, ay - 28, 26, 29];
        gf.fillStyle = weedAt.msg ? "rgba(240, 110, 90, 0.3)" : "rgba(150, 220, 110, 0.22)";
        gf.fillRect(bx, by, bw, bh);
        [[bx, by, bw, 1], [bx, by + bh - 1, bw, 1], [bx, by, 1, bh], [bx + bw - 1, by, 1, bh]].forEach(([a, b, w, h]) => rect(gf, a, b, w, h, weedAt.msg ? "#ffc2b5" : "#e6ffd0"));
      }
      const aim = decor && decor.tool === "decor" && !modalOpen() ? heldApi.current.aim(decor.info.pot) : null;
      if (aim) {
        const [pw, ph] = POT_SIZE[decor.info.pot];
        const ax = aim.x + ox;
        const ay = aim.y + top;
        const [soft, line] = aim.msg ? ["rgba(240, 110, 90, 0.3)", "#ffc2b5"] : ["rgba(150, 220, 110, 0.3)", "#e6ffd0"];
        gf.save();
        gf.globalAlpha = 0.72;
        drawPot(gf, { kind: decor.info.pot, y: ay, plant: null }, ax, artRef.current.season, 0, 0);
        gf.restore();
        const [bx, by, bw, bh] = [Math.round(ax - pw / 2) - 3, ay - ph - 3, pw + 6, ph + 5];
        gf.fillStyle = soft;
        gf.fillRect(bx, by, bw, bh);
        [[bx, by, bw, 1], [bx, by + bh - 1, bw, 1], [bx, by, 1, bh], [bx + bw - 1, by, 1, bh]].forEach(([a, b, w, h]) => rect(gf, a, b, w, h, line));
      }
      // cesto de adubo: derrama perto das plantas; o adubo e os brilhinhos ficam por cima de tudo
      heldApi.current.spill();
      const gNow = performance.now() / 1000;
      glints.current = glints.current.filter((d) => gNow - d.t0 < 0.75).slice(-260);
      glints.current.forEach((d) => {
        const k = gNow - d.t0;
        if (k < 0) return;
        const gx = Math.round(d.x + d.vx * k + ox);
        const gy = Math.round(d.y + d.vy * k + (d.star ? 12 : 90) * k * k + top);
        if (!d.star) return rect(gf, gx, gy, 2, 2, d.col);
        // estrelinha que abre e fecha
        px(gf, gx, gy, "#ffffff");
        if (Math.sin(k * 16 + d.x) > -0.2) [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([a, b]) => px(gf, gx + a, gy + b, d.col));
        if (k > 0.15 && k < 0.45) [[-2, 0], [2, 0], [0, -2], [0, 2]].forEach(([a, b]) => px(gf, gx + a, gy + b, d.col));
      });

      // o que dá para usar aqui
      let s =
        isTop(where0) ? topSpotNear(p) : p.busy || p.climb || p.air || gz.k > 0.02
          ? null
          : artRef.current.spots.find((q) => q.where === p.where && (!q.need || (q.need === "cellar" ? hasCellar(gardenRef.current) : gardenRef.current[q.need])) && (q.act !== "fruit" || groveFull(gardenRef.current, q.tree.id, q.tree.type)) && (q.act !== "blooms" || q.list.some((i) => bloomOpen(gardenRef.current, i))) && Math.abs(p.x - q.x) < q.w / 2 + 6 && Math.abs(p.y - q.y) < 6) || npcSpotNear(p);
      if (!s) s = frogSpotNear(p);
      // entre um vaso e outra coisa, vale o que está mais perto
      const vaso = potSpotNear(p, gardenRef.current, artRef.current.kind, heldApi.current.held());
      const mato = vaso && vaso.act === "pot" && (gardenRef.current.pots || []).find((q) => q.id === vaso.pot)?.kind === WILD; // portas e placas valem mais que um mato
      if (vaso && (!s || vaso.act === "plantPot" || (!mato && Math.abs(vaso.x - p.x) < Math.abs(s.x - p.x)))) s = vaso;
      if (s !== spotRef.current) {
        spotRef.current = s;
        setSpot(s);
      }
      const pr = promptRef.current;
      if (pr && s) pr.style.transform = `translate(${((s.x + ox) * v.s).toFixed(1)}px, ${((s.y - (s.up || 66) + top) * v.s).toFixed(1)}px)`;
    };

    const rubiSpot = { id: "rubi", where: "mine", x: 0, y: 0, up: 62, label: tx('Falar com a {name}', { name: tx(RUBI.name) }), act: "rubi" };
    const minerSpot = { id: "npc:tiao", where: "mine", x: 0, y: 0, up: 62, label: tx('Conversar com {name}', { name: tx(MINER.name) }), act: "talk", npc: MINER };
    const topSpotNear = (p) => {
      const lv = artRef.current.levels[p.where];
      if (p.where === "mine" && !p.busy) {
        const m = rubiShop(lv);
        if (p.fx > m.side - 4 && p.fx < m.side + 30 && p.fy > m.y - 46) {
          rubiSpot.x = m.x;
          rubiSpot.y = m.y;
          return rubiSpot;
        }
        const s = minerRef.current;
        if (s && s.x && Math.hypot(s.x - p.fx, s.y - p.fy) < 26) {
          minerSpot.x = s.x;
          minerSpot.y = s.y;
          return minerSpot;
        }
      }
      return fruitSpotNear(p, lv, gardenRef.current, true) || huntSpotNear(p) || crateSpotNear(p, lv, crateRef.current.on) || signSpotNear(p, lv, gardenRef.current) || fruitSpotNear(p, lv, gardenRef.current, false);
    };
    // sapo ou rã na vitória-régia: dá para pegar da margem, da ponte ou nadando
    const frogSpot = { id: "", where: "out", x: 0, y: 0, up: 44, label: "", act: "frog" };
    const frogSpotNear = (p) => {
      const f = frog.current;
      if (p.where !== "out" || p.busy || p.climb || !f.id || f.jump || f.lake !== artRef.current.kind || !artRef.current.lake) return null;
      if (Math.abs(p.x - f.x) > 52 || Math.abs(p.y - f.y) > 80) return null;
      if (frogSpot.id !== f.id) Object.assign(frogSpot, { id: f.id, label: tx("Pegar {name}", { name: tx(BICHOS[f.id].name) }) });
      frogSpot.x = f.x;
      frogSpot.y = f.y;
      return frogSpot;
    };
    // morador perto (para conversar com o 1)
    const npcSpots = Object.fromEntries(NPCS.map((n) => [n.id, { id: `npc:${n.id}`, where: "village", x: 0, y: n.y ?? GROUND, w: 30, label: tx('Conversar com {name}', { name: tx(n.name) }), act: "talk", npc: n }]));
    const mageSpot = { ...npcSpots.nilson, where: "mage", x: MAGE_SPOT.x, y: MAGE_SPOT.y };
    const npcSpotNear = (p) => {
      if (p.where === "mage") return nightRef.current && Math.abs(p.x - MAGE_SPOT.x) < 24 && Math.abs(p.y - MAGE_SPOT.y) < 6 ? mageSpot : null;
      if (p.where !== "village") return null;
      let best = null;
      NPCS.forEach((n) => {
        if (n.id === "nilson" && nightRef.current) return; // à noite ele está na torre
        const ns = npcState.current[n.id];
        const d = Math.abs(ns.x - p.x);
        if (!ns.ride && d < 22 && Math.abs(p.y - ns.y) < 6 && (!best || d < best.d)) best = { d, s: npcSpots[n.id], x: ns.x, y: ns.y };
      });
      if (!best) return null;
      best.s.x = best.x;
      best.s.y = best.y;
      return best.s;
    };

    // já dá para pagar o próximo nível? (a placa ganha uma setinha)
    const canUpgrade = (place) => {
      const cost = nextPlaceCost(gardenRef.current, place);
      return cost !== null && gardenRef.current.coins >= cost;
    };
    // a horta vista de cima
    let soakBar = null;
    const renderFarm = (g, gf, cam, top, t, isNight) => {
      const { cw, ch } = view.current;
      const p = st.current;
      const ox = -cam;
      const lv = artRef.current.levels.farm;
      drawForest(g, ox, top, cw, ch, artRef.current.season, artRef.current.kind);
      g.drawImage(sceneImg(levelScene(landScene("horta", artRef.current.kind), lv)) || artRef.current.farmArt, ox, top - (ownLand(artRef.current.kind) ? RING_HEAD : 0));
      const now = Date.now();
      const tiles = gardenRef.current.tiles;
      const heroRow = Math.floor((p.fy - 4) / FT);
      const open = bedsAt(lv) * BED_COLS * BED_ROWS;
      const { sign } = farmLayout(lv);
      drawLevelSign(sign.r > heroRow ? gf : g, sign.c * FT + ox, sign.r * FT + top, lv, t, canUpgrade("farm"));
      const eachTile = (soil) => tiles.forEach((tile, i) => {
        if (!tile || i >= open) return;
        const { c, r } = tileOfIndex(i);
        const x = c * FT + ox;
        const y = r * FT + top;
        if (x < -FT || x > cw || y < -FT * 2 || y > ch) return;
        if (soil) return drawSoilState(g, x, y, tile, now, t, weatherRef.current.rain);
        if (isBig(tile)) return;
        // plantas mais embaixo que o herói ficam na frente dele
        drawCrop(r > heroRow ? gf : g, x, y, tile, t);
      });
      // primeiro a terra, depois as minhocas do húmus e, por cima, as plantas
      eachTile(true);
      drawWorms(g, gardenRef.current.humus, bedsAt(lv), now, ox, top, t);
      eachTile(false);
      drawWild(g, gf, "farm", ox, top, heroRow, t);
      // as gigantes, por cima da terra dos 4 quadradinhos
      tiles.forEach((tile, i) => {
        if (!isBig(tile) || tile.big !== i || i >= open) return;
        const { c, r } = tileOfIndex(i);
        drawBigCrop(r + 1 > heroRow ? gf : g, c * FT + ox, r * FT + top, tile, t);
      });
      // quadradinho alvo
      const c = Math.floor(p.fx / FT);
      const r = Math.floor((p.fy - 4) / FT);
      const [dx, dy] = FACE[p.fdir] || FACE.down;
      const tc = c + dx;
      const tr = r + dy;
      const x = tc * FT + ox;
      const y = tr * FT + top;
      const ok = bedIndex(tc, tr, lv) >= 0 || isWell(tc, tr, lv) || isGate(tc, tr, lv) || isFarmSign(tc, tr, lv) || isCrate(tc, tr, lv) || wildOk("farm", tc, tr);
      const col = ok ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.35)";
      [
        [x, y, 6, 2],
        [x, y, 2, 6],
        [x + FT - 6, y, 6, 2],
        [x + FT - 2, y, 2, 6],
        [x, y + FT - 2, 6, 2],
        [x, y + FT - 6, 2, 6],
        [x + FT - 6, y + FT - 2, 6, 2],
        [x + FT - 2, y + FT - 6, 2, 6]
      ].forEach(([a, b, w, h]) => rect(gf, a, b, w, h, col));
      // foice na mão: mostra a área de 3 × 3 que ela alcança
      if (heldAt(hotRef.current, gardenRef.current, "farm").id === "scythe") {
        reapArea(tc, tr, lv).forEach((i) => {
          const q = tileOfIndex(i);
          const ripe = tiles[i] && stageOf(tiles[i]) === 3;
          gf.fillStyle = ripe ? "rgba(253, 224, 71, 0.2)" : "rgba(255, 255, 255, 0.1)";
          gf.fillRect(q.c * FT + ox + 1, q.r * FT + top + 1, FT - 2, FT - 2);
        });
      }
      // húmus na mão: mostra o canteiro inteiro que vai receber as minhocas
      const bedAim = bedIndex(tc, tr, lv);
      if (bedAim >= 0 && heldAt(hotRef.current, gardenRef.current, "farm").item?.id === HUMUS_ID) {
        const q = tileOfIndex(bedTiles(bedAim)[0]);
        const [bx, by, bw, bh] = [q.c * FT + ox, q.r * FT + top, BED_COLS * FT, BED_ROWS * FT];
        const free = humusUntil(gardenRef.current, bedAim) <= now;
        gf.fillStyle = free ? "rgba(253, 224, 71, 0.14)" : "rgba(255, 255, 255, 0.07)";
        gf.fillRect(bx, by, bw, bh);
        const edge = free ? "rgba(253, 224, 71, 0.85)" : "rgba(255, 255, 255, 0.4)";
        [[bx, by, bw, 1], [bx, by + bh - 1, bw, 1], [bx, by, 1, bh], [bx + bw - 1, by, 1, bh]].forEach(([a, b, w, h]) => rect(gf, a, b, w, h, edge));
      }
      // quadradinho embaixo do mouse (até 3 de distância): amarelo
      const ht = hoverTile.current;
      if (ht && farmInReach(ht.c, ht.r, p) && (ht.c !== tc || ht.r !== tr)) {
        const hx = ht.c * FT + ox;
        const hy = ht.r * FT + top;
        if (bedIndex(ht.c, ht.r, lv) >= 0 || isWell(ht.c, ht.r, lv) || isFarmSign(ht.c, ht.r, lv) || isCrate(ht.c, ht.r, lv) || wildOk("farm", ht.c, ht.r)) {
          gf.fillStyle = "rgba(253, 224, 71, 0.16)";
          gf.fillRect(hx + 1, hy + 1, FT - 2, FT - 2);
          [[hx, hy, FT, 1], [hx, hy + FT - 1, FT, 1], [hx, hy, 1, FT], [hx + FT - 1, hy, 1, FT]].forEach(([a, b, w, h]) => rect(gf, a, b, w, h, "rgba(253, 224, 71, 0.85)"));
        }
      }
      // mouse numa planta (de qualquer distância): cartão com o tempo que falta
      let over = ht && !IS_TOUCH ? bedIndex(ht.c, ht.r, lv) : -1;
      // terra vazia só tem cartão se estiver com minhocas
      if (over >= 0 && !tiles[over] && humusUntil(gardenRef.current, over) <= now) over = -1;
      if (over >= 0 && isBig(tiles[over])) over = tiles[over].big;
      if (over !== (tipAt.current ?? -1)) {
        tipAt.current = over < 0 ? null : over;
        setTipPlant(tipAt.current);
      }
      if (over >= 0 && tipRef.current) {
        const q = tileOfIndex(over);
        const big = isBig(tiles[over]);
        const s = view.current.s;
        const el = tipRef.current;
        const half = el.offsetWidth / 2 + 6;
        const cx = Math.max(half, Math.min(view.current.cw * s - half, (q.c * FT + ox + (big ? FT : FT / 2)) * s));
        const cy = (q.r * FT + top - 6) * s;
        // sem espaço em cima: vai para baixo da planta
        const below = cy - el.offsetHeight < 80;
        el.style.transform = `translate(${cx.toFixed(1)}px, ${(below ? (q.r * FT + top + (big ? 2 : 1) * FT + 4) * s + el.offsetHeight : cy).toFixed(1)}px)`;
      }
      // regador ou semente segurados: marca os 4 quadradinhos e enche a barra em cima do personagem
      const S = soakApi.current.tick();
      if (S) {
        S.block.forEach((i) => {
          const q = tileOfIndex(i);
          const sx = q.c * FT + ox;
          const sy = q.r * FT + top;
          gf.fillStyle = `rgba(${S.sow ? "150, 220, 110" : "125, 200, 245"}, ${(0.16 + S.k * 0.24).toFixed(2)})`;
          gf.fillRect(sx + 1, sy + 1, FT - 2, FT - 2);
          [[sx, sy, FT, 1], [sx, sy + FT - 1, FT, 1], [sx, sy, 1, FT], [sx + FT - 1, sy, 1, FT]].forEach(([a, b, w, h]) => rect(gf, a, b, w, h, S.sow ? "#e6ffd0" : "#d6f1ff"));
        });
      }
      soakBar = S;
      // gotinhas da rega
      const tNow = performance.now() / 1000;
      splashes.current = splashes.current.filter((d) => tNow - d.t0 < 0.5);
      splashes.current.forEach((d) => {
        const k = tNow - d.t0;
        px(gf, d.x + d.vx * k + ox, d.y + d.vy * k + 60 * k * k + top, d.col || "#93c5fd");
      });
      if (isNight) {
        const flies = farmFlies(tiles, open, lv, ox, top, t);
        nightFall(g, gf, cw, ch, flies);
        drawFlies(gf, flies);
      }
      if (soakBar) {
        const bx = Math.round(p.fx) + ox - 19;
        const by = Math.round(p.fy - p.z) + top - 66;
        rect(gf, bx, by, 38, 9, "#24160d");
        rect(gf, bx + 1, by + 1, 36, 7, "#c99257");
        rect(gf, bx + 2, by + 2, 34, 5, "#24160d");
        const w = Math.round(32 * soakBar.k);
        rect(gf, bx + 3, by + 3, w, 3, soakBar.sow ? "#5cb338" : "#3b9fe0");
        rect(gf, bx + 3, by + 3, w, 1, soakBar.sow ? "#d2f7a8" : "#b5e5ff");
      }
    };

    // matos plantados no chão da horta e da madeireira; os mais embaixo que o herói ficam na frente dele
    const drawWild = (g, gf, zone, ox, top, heroRow, t) =>
      potsAt(gardenRef.current, zone).forEach((q) => {
        const r = Math.floor((q.y - 1) / FT);
        const x = q.x - FT / 2 + ox;
        if (x > -FT && x < view.current.cw) drawCrop(r > heroRow ? gf : g, x, r * FT + top, q.plant, t);
      });
    // com um mato na mão, o quadradinho alvo acende onde dá para plantar; de frente para um, para pegar
    const wildOk = (zone, c, r) => Boolean(wildAt(gardenRef.current, zone, c, r)) || (heldApi.current.held().tool === "weed" && Boolean(heldApi.current.topPlace(c, r).at));
    // mina e madeireira (vista de cima)
    const renderZone = (g, gf, cam, top, t, isNight, zone) => {
      const { cw, ch } = view.current;
      const p = st.current;
      const ox = -cam;
      const A = artRef.current;
      const G = gardenRef.current;
      const now = Date.now();
      const heroRow = Math.floor((p.fy - 4) / FT);
      const tNow = performance.now() / 1000;
      const sh = shakeAt.current;
      const shakeOf = (key) => (sh.key === key && tNow - sh.t < 0.25 ? Math.round(Math.sin((tNow - sh.t) * 60) * 2) : 0);
      const lv = A.levels[zone];
      const box = zoneBox(lv);
      const Z = zoneIn(lv);
      if (zone === "mine") rect(g, 0, 0, cw, ch, "#1c1714");
      else drawForest(g, ox, top, cw, ch, A.season, A.kind);
      if (zone === "mine") {
        g.drawImage(sceneImg(levelScene(EXTRA_SCENES.mina, lv)) || A.mineArt.c, ox + box.x, top + box.y);
        const mined = minedNow(G, now);
        ORE_SPOTS.forEach((s0, i) => {
          if (mined.includes(i) || !oreInLevel(s0, lv)) return;
          drawOre(s0.r > heroRow ? gf : g, s0.c * FT + ox, s0.r * FT + top, oreIn(G, i), zoneHits.current[`mine:${i}`] || 0, shakeOf(`mine:${i}`), (i * 7 + (i >> 2)) % ORE_VARIANTS);
        });
      } else {
        g.drawImage(sceneImg(levelScene(landScene("madeireira", A.kind), lv)) || A.woodsArt.c, ox + box.x, top + box.y - (ownLand(A.kind) ? RING_HEAD : 0));
        const trees = woodsTrees(G, TREE_SPOTS.length);
        drawWild(g, gf, "woods", ox, top, heroRow, t);
        // cortando: o personagem fica na frente das árvores (senão a copa esconde o golpe)
        const chopping = String(sh.key).startsWith("woods:") && tNow - sh.t < 0.9;
        TREE_SPOTS.forEach((s0, i) => {
          if (!oreInLevel(s0, lv)) return;
          const adult = treeStage(trees[i], now);
          const type = treeType(trees[i], s0.type);
          const stg = adult === 3 && FRUIT_OF[type] && !hasFruit(trees[i], type, now) ? PICKED : adult;
          drawWoodTree(!chopping && s0.r >= heroRow && stg >= 2 ? gf : g, s0.c * FT + ox, s0.r * FT + top, stg, A.season, t, shakeOf(`woods:${i}`), type);
        });
      }
      if (zone === "woods") drawTotem(HUNT_TOTEM.r > heroRow ? gf : g, HUNT_TOTEM.c * FT + ox, HUNT_TOTEM.r * FT + top, t);
      drawLevelSign(ZONE_SIGN.r > heroRow ? gf : g, ZONE_SIGN.c * FT + ox, ZONE_SIGN.r * FT + top, lv, t, canUpgrade(zone));
      // quadradinho alvo
      const c = Math.floor(p.fx / FT);
      const r = Math.floor((p.fy - 4) / FT);
      const [dx, dy] = FACE[p.fdir] || FACE.down;
      const tc = c + dx;
      const tr = r + dy;
      const x = tc * FT + ox;
      const y = tr * FT + top;
      const ore = oreAt(tc, tr, lv);
      const ok = isSign(zone, tc, tr, lv) || (zone === "mine" ? ore >= 0 && !oreBack(G, ore, now) : treeAt(tc, tr, lv) >= 0 || wildOk("woods", tc, tr));
      const col = ok ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.3)";
      [[x, y, 6, 2], [x, y, 2, 6], [x + FT - 6, y, 6, 2], [x + FT - 2, y, 2, 6], [x, y + FT - 2, 6, 2], [x, y + FT - 6, 2, 6], [x + FT - 6, y + FT - 2, 6, 2], [x + FT - 2, y + FT - 6, 2, 6]].forEach(([a, b, w, h]) => rect(gf, a, b, w, h, col));
      // lascas de pedra / madeira
      splashes.current = splashes.current.filter((d) => tNow - d.t0 < 0.5);
      splashes.current.forEach((d) => {
        const k = tNow - d.t0;
        rect(gf, d.x + d.vx * k + ox, d.y + d.vy * k + 90 * k * k + top, 2, 2, d.col || "#93c5fd");
      });
      if (zone === "mine") {
        drawTorchFlames(g, ox, top, t, A.mineArt.torches);
        // luz: a caverna onde se anda fica clara; as paredes em volta, escuras
        let m = darkRef.current;
        if (!m || m.width !== cw || m.height !== ch) {
          m = document.createElement("canvas");
          m.width = cw;
          m.height = ch;
          darkRef.current = m;
        }
        const mg = m.getContext("2d");
        mg.globalCompositeOperation = "source-over";
        mg.clearRect(0, 0, cw, ch);
        mg.fillStyle = "rgba(6, 4, 12, 0.9)";
        mg.fillRect(0, 0, cw, ch);
        mg.globalCompositeOperation = "destination-out";
        const ax = Z.c0 * FT + ox;
        const ay = Z.r0 * FT + top;
        const aw = (Z.c1 - Z.c0 + 1) * FT;
        const ah = (Z.r1 - Z.r0 + 1) * FT;
        // borda suave (vai clareando para dentro)
        [[18, 0.25], [12, 0.45], [6, 0.7], [0, 1]].forEach(([d, a]) => {
          mg.fillStyle = `rgba(0,0,0,${a})`;
          mg.fillRect(ax + d - 8, ay + d - 8, aw - d * 2 + 16, ah - d * 2 + 16);
        });
        mg.fillRect(14 * FT + ox, ay + ah, FT * 2, ch);
        const holes = A.mineArt.torches.map((tc0, i) => [tc0.x + ox, tc0.y + top - 4, 46 + Math.sin(t * 9 + i) * 3]);
        holes.forEach(([hx, hy, rr]) => {
          const gr = mg.createRadialGradient(hx, hy, 0, hx, hy, rr);
          gr.addColorStop(0, "rgba(0,0,0,0.9)");
          gr.addColorStop(1, "rgba(0,0,0,0)");
          mg.fillStyle = gr;
          mg.fillRect(hx - rr, hy - rr, rr * 2, rr * 2);
        });
        gf.drawImage(m, 0, 0);
        // brilho quente das tochas
        gf.save();
        gf.globalCompositeOperation = "lighter";
        holes.forEach(([hx, hy]) => {
          const gr = gf.createRadialGradient(hx, hy, 0, hx, hy, 40);
          gr.addColorStop(0, "rgba(255, 170, 60, 0.18)");
          gr.addColorStop(1, "rgba(255, 170, 60, 0)");
          gf.fillStyle = gr;
          gf.fillRect(hx - 40, hy - 40, 80, 80);
        });
        gf.restore();
      } else if (isNight) {
        nightFall(g, gf, cw, ch);
      }
    };

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!hunting.current && !document.querySelector(".pwd-editor")) {
        update(dt);
        render(now / 1000);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  const leaveFarmRef = useRef(leaveFarm);
  leaveFarmRef.current = leaveFarm;

  const inFarm = where === "farm";
  const inTop = isTop(where);
  const inZone = where === "mine" || where === "woods";
  const HINTS = {
    out: "Vá até a porta da árvore para entrar em casa. À esquerda da horta: a placa da vila, a madeireira (machado) e a mina (picareta). A vara encostada na árvore colhe mangas da copa",
    in: "Explore a casa: baú, relógio, estante, cama e varanda",
    village: "Suba pela escada do tronco, escale os cipós ou use os ganchos no cabo. Aperte S duas vezes para descer de uma plataforma. A lojinha fica no primeiro andar, à esquerda; a casa do Traceiro, o Alquimista, no da direita; e a couraria do José, no chão",
    shop: "Fale com o Seu Bartolomeu no balcão para vender e comprar",
    forge: "Fale com o José: ele aumenta a sua mochila",
    alchemy: "A casa do Traceiro, o Alquimista. Fale com ele na bancada: poções, matos e ametistas",
    mage: "A torre do Mestre Nilson. De dia ele passeia pela vila; à noite fica aqui, perto do caldeirão",
    canopy: "No topo da copa: sente no banco ou deite na toalha para olhar as estrelas"
  };
  const hint = spot || inTop ? null : tx(HINTS[where] || HINTS.out);
  const keyFor = (s) => {
    if (isPadOn()) return nameOf(s.act === "anvilHit" ? "jump" : "interact");
    if (s.act === "anvilHit") return `${txRaw(nameOf("jump"))} / 3`;
    return txRaw(nameOf("interact")) + (UPISH.includes(s.act) ? " / ↑" : s.act === "down" || s.act === "rideDown" ? " / ↓" : "");
  };
  const seedCrop = CROPS[garden.seed] || CROPS.cenoura;
  const heroClass = getHeroClass(hero.cls);
  const huntIcon = (id) => <ItemIcon id={id} cls={weaponOf(hero.cls)} fallback={null} />;
  const heldNow = heldAt(hot, garden, where);
  // mão direita: o espaço escolhido (ou o do 0, quando a escolhida é a esquerda). A esquerda mostra sempre o item dela.
  // A vara precisa da mão direita para lançar: escolhida na esquerda, passa para lá enquanto usa
  const usingLeft = hot === HAND_L;
  const swapRod = usingLeft && heldNow.id === "rod";
  const inRight = usingLeft && !swapRod ? heldAt(HAND_R, garden, where) : heldNow;
  const inLeft = swapRod ? { id: "empty" } : heldAt(HAND_L, garden, where);
  leftBusy.current = usingLeft && !swapRod;
  const artKeyOf = (h) => `${h.id}|${h.art || h.item?.id || ""}|${seedCrop.id}`;
  const seedIcon = { id: `seed:${seedCrop.id}`, icon: seedCrop.icon };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const heldArt = useMemo(() => heldDrawing(inRight, seedIcon), [artKeyOf(inRight)]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const heldArtL = useMemo(() => heldLeft(inLeft, seedIcon, weaponOf(hero.cls)), [artKeyOf(inLeft), hero.cls]);
  const hotLabel = (h) =>
    h.id === "hand"
      ? tx("Mão")
      : h.id === "pick"
        ? [tx(itemName("picareta", "Picareta")), toolLevel(garden, "pick") ? tx(PICK_LEVELS[toolLevel(garden, "pick")].name).toLowerCase() : ""].filter(Boolean).join(" ")
        : h.id === "axe"
          ? tx(itemName("machado", "Machado"))
          : h.id === "scythe"
          ? tx(itemName("foice", "Foice"))
          : h.id === "weapon"
        ? tx(heroClass.itemName || "Arma")
        : h.id === "can"
          ? `${tx(canLevel(garden) ? CANS[canLevel(garden)].name : itemName("regador", "Regador"))} ${garden.can}/${canMax(garden)}`
          : h.id === "rod"
            ? tx(itemName("vara-de-pesca", "Vara de pesca"))
            : h.id === "seed"
              ? `${tx("Semente")}: ${tx(seedCrop.name)}`
              : h.id === "item"
                ? h.info.kind === "basket" ? `${tx(h.info.name)}: ${garden.dung} ${tx("de esterco")}` : tx(h.info.name)
                : tx("Vazio");
  const hotIcon = (h) =>
    h.id === "hand" ? (
      <small className="pw-slot-word">{tx("Mão")}</small>
    ) : h.id === "pick" ? (
      <ItemIcon id={h.art || "pick"} fallback={<span className="pw-slot-icon">⛏️</span>} />
    ) : h.id === "axe" ? (
      <ItemIcon id="axe" fallback={<span className="pw-slot-icon">🪓</span>} />
    ) : h.id === "scythe" ? (
      <ItemIcon id="scythe" fallback={null} />
    ) : h.id === "weapon" ? (
      <ItemIcon id="weapon" cls={weaponOf(hero.cls)} fallback={<span className="pw-slot-icon">{WEAPON_ICON[weaponOf(hero.cls)] || "🗡️"}</span>} />
    ) : h.id === "can" ? (
      <ItemIcon id={canArt(garden)} fallback={<span className="pw-slot-icon">🚿</span>} />
    ) : h.id === "rod" ? (
      <ItemIcon id="rod" fallback={<span className="pw-slot-icon">🎣</span>} />
    ) : h.id === "seed" ? (
      <ItemIcon id={`seed:${seedCrop.id}`} fallback={<span className="pw-slot-icon">{seedCrop.icon}</span>} />
    ) : h.id === "item" ? (
      <ItemIcon id={h.art || h.item.id} cls={weaponOf(hero.cls)} fallback={<span className="pw-slot-icon">{h.info.icon}</span>} />
    ) : null;

  return (
    <div ref={wrapRef} style={windowVars(night)} className={`pw-wrap ${night ? "is-night" : ""} ${dragging ? "dragging" : ""} ${inTop ? "in-farm" : ""} ${gazing ? "" : "hot-on"}`} onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => IS_TOUCH && e.preventDefault()}>
      <canvas ref={canvasRef} className="pw-canvas" />

      {where === "village" &&
        NPCS.filter((n) => n.id !== "nilson" || !night).map((n) => (
          <Villager key={n.id} n={n} night={night} refs={npcRefs} kind={n.id === FROG.id ? "pw-alive" : ""} />
        ))}
      {where === "shop" && <Villager n={VENDOR} night={night} refs={npcRefs} kind="inside pw-alive" />}

      {where === "mage" && night && <Villager n={NPCS.find((n) => n.id === "nilson")} night refs={npcRefs} />}
      {where === "mine" && (
        <>
          <Villager n={RUBI} night={false} refs={npcRefs} kind="pw-rubi pw-alive" named={false} />
          <Villager n={MINER} night={false} refs={npcRefs} />
        </>
      )}
      {where === "alchemy" && <Villager n={ALCHEMIST} night={night} refs={npcRefs} kind="inside pw-alive" />}
      {where === "forge" && <Villager n={LEATHER} night={night} refs={npcRefs} kind="inside pw-small pw-alive" />}
      <div ref={heroRef} className={`pw-hero ${night && where !== "mine" ? "night" : ""} ${INDOORS.includes(where) ? "inside" : ""}`}>
        <HeroView
          hero={hero}
          pose={pose === "idle" ? null : pose}
          flip={facing < 0}
          noItem={CLIMBING.includes(pose) || pose === "swim" || inRight.id !== "weapon"}
          held={pose === "zip" ? ZIP_HOOKS : pose === "swim" || CLIMBING.includes(pose) ? null : heldArt}
          heldL={CLIMBING.includes(pose) || pose === "swim" ? null : heldArtL}
        />
      </div>

      <canvas ref={frontRef} className="pw-canvas pw-front" />
      {raceOf(hero.cls) === "fairy" && (
        <div ref={flyRef} className="pw-fly">
          <b>{tx("voou")}</b>
          <span className="pw-fly-bar"><i /></span>
        </div>
      )}

      {spot && !(bubble && spot.npc && spot.npc.id === bubble.npc) && (
        <button ref={promptRef} type="button" className="pw-prompt" onPointerDown={(e) => e.button === 0 && spot.act === "anvilHit" && hammerRef.current(true)} onClick={() => (/^anvil/.test(spot.act) && Date.now() - anvilHit.current < 500 ? undefined : spot.act === "levelSign" ? openSignRef.current(spot.where) : spot.act === "leaveTop" ? leaveFarm() : act(spot))}>
          <kbd>{keyFor(spot)}</kbd>
          {spot.act === "sit" && sitting ? tx("Levantar") : spot.act === "pole" && poleHeld ? tx("Guardar a vara") : tx(spot.label)}
        </button>
      )}

      {tipTree && <TreeTip key={tipTree.key} boxRef={treeRef} garden={garden} at={tipTree} raining={weather.rain} tx={tx} />}
      {inFarm && tipPlant !== null && <PlantTip boxRef={tipRef} garden={garden} i={tipPlant} raining={weather.rain} tx={tx} />}

      {hint && hintOn && !cine && !IS_TOUCH && !gazing && (
        <div className="pw-hint">
          <span>{hint}</span>
          <span className="pw-keys">
            <WalkKeys /> {tx("andar")} · <Key id="jump" /> {tx("pular/nadar")} · <Key id="interact" /> {tx("interagir")} · <Key id="attack" /> {tx("atacar")} · <Key id="use" /> {tx("usar item")} · {isPadOn() ? <><Key id="prev" /> <Key id="next" /></> : <><kbd>1</kbd>–<kbd>9</kbd></>} {tx("escolher item")} · <Key id="smash" /> {tx("destruir vaso")} · <Key id="inventory" /> {tx("inventário")} · <Key id="skills" /> {tx("skills")} · <Key id="orb" /> {tx("orbe")}{!isPadOn() && <> · <kbd>Ctrl</kbd>+{tx("roda")} {tx("zoom")} · <kbd>L</kbd> {tx("cenário")}</>}
          </span>
        </div>
      )}

      {inZone && (
        <>
          <div className="pw-farm-top">
            <b>{tx(PLACE_NAME[where])}</b>
            <button type="button" className="pw-lvl-btn" title={tx("Ver níveis")} onClick={() => openSignRef.current(where)}>
              {tx("nível")} {placeLevel(garden, where)}
            </button>
            <span><Coin /> {garden.coins}</span>
            {(where === "mine" ? ORE_ITEMS : WOOD_IDS)
              .filter((id) => countItem(garden, id) > 0)
              .map((id) => (
                <span key={id}>
                  <ItemIcon id={id} fallback={itemInfo(id).icon} /> {countItem(garden, id)}
                </span>
              ))}
          </div>
          {!IS_TOUCH && hintOn && (
            <div className="pw-hint pw-farm-hint">
              <span className="pw-keys">
                <WalkKeys all /> {tx("andar")} ·{" "}
                {where === "mine" ? (
                  <>
                    {tx("picareta na mão")} + <Key id="attack" /> {tx("quebra o minério (volta em 12 horas)")}
                  </>
                ) : (
                  <>
                    {tx("machado na mão")} + <Key id="attack" /> {tx("corta a árvore")} · <Key id="use" /> {tx("no toco planta uma muda")}
                  </>
                )}{" "}
                · <kbd>{isPadOn() ? nameOf("leave") : "Esc"}</kbd> {tx("sair")}
              </span>
            </div>
          )}
        </>
      )}
      {inFarm && (
        <>
          {farmList && <div className="pw-farm-top">
            <b>{tx("Horta")}</b>
            <button type="button" className="pw-lvl-btn" title={tx("Ver níveis")} onClick={() => openSignRef.current("farm")}>
              {tx("nível")} {farmLv}
            </button>
            <span><Coin /> {garden.coins}</span>
            {[...CROP_IDS, ...WEED_IDS].flatMap((id) => [`crop:${id}`, `crop-s:${id}`]).filter((id) => countItem(garden, id) > 0).map((id) => (
              <span key={id}>
                <ItemIcon id={id} fallback={itemInfo(id).icon} /> {countItem(garden, id)}
              </span>
            ))}
          </div>}
          {!IS_TOUCH && hintOn && (
            <div className="pw-hint pw-farm-hint">
              <span className="pw-keys">
                <WalkKeys all /> {tx("andar")} · <Key id="interact" /> {tx("colher")} · <Key id="use" /> {tx("usar item (semente planta, regador rega / enche no poço, foice colhe 3 × 3)")}{!isPadOn() && <> · <kbd>Q</kbd> {tx("trocar semente")}</>} · <Key id="inventory" /> {tx("inventário")} · <Key id="skills" /> {tx("skills")} · <kbd>{isPadOn() ? nameOf("leave") : "Esc"}</kbd> {tx("sair")}
              </span>
            </div>
          )}
        </>
      )}

      {!gazing && (
        <div className="pw-hotbar" onPointerDown={(e) => e.stopPropagation()}>
          <div key={picked} className="pw-hot-name">{HAND_NAME[hot] ? `${tx(HAND_NAME[hot])}: ` : ""}{hotLabel(heldAt(hot, garden, where))}</div>
          {HOT_ORDER.map((i) => {
            const h = heldAt(i, garden, where);
            return (
              <button
                key={i}
                type="button"
                data-item={garden.inv[i]?.id}
                data-n={garden.inv[i]?.n}
                className={`pw-slot ${hot === i ? "on" : ""} ${HAND_NAME[i] ? "hand" : ""}`}
                onClick={() => {
                  if (h.id === "seed" && hot === i) updateGarden((g) => ({ g: nextSeed(g), ok: true }));
                  setHot(i);
                  sfx.play("tick");
                }}
                title={h.id === "seed" ? `${hotLabel(h)} · ${tx("clique de novo para trocar a semente")}` : HAND_NAME[i] ? `${tx(HAND_NAME[i])}: ${hotLabel(h)}` : hotLabel(h)}
              >
                <kbd className="pw-slot-num">{hotKey(i)}</kbd>
                {HAND_NAME[i] && h.id === "empty" ? <small className="pw-slot-word">{tx(i === HAND_L ? "Esq." : "Dir.")}</small> : hotIcon(h)}
                {h.id === "seed" && <span className="pw-slot-count">{countItem(garden, `seed:${garden.seed}`)}</span>}
                {h.id === "item" && h.item.n > 1 && <span className="pw-slot-count">{h.item.n}</span>}
                {h.info?.kind === "basket" && <span className="pw-slot-count">{garden.dung}</span>}
                {h.id === "item" && h.info.kind === "fish" && <span className="pw-inv-rarity" style={{ background: h.info.fish.color }} />}
                {h.id === "can" && (
                  <span className="pw-can">
                    <span style={{ width: `${(garden.can / canMax(garden)) * 100}%` }} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
      {poleHeld && !IS_TOUCH && (
        <div className="pw-pole-tip">
          {isPadOn() ? <kbd>{txRaw("Analógico direito")}</kbd> : <><kbd>←</kbd> <kbd>→</kbd></>} {tx("inclinar a vara")} · <WalkKeys /> {tx("andar")} · <Key id="interact" /> {tx("guardar")}
        </div>
      )}

      {bubble && <div className="pw-bubble">{tx(bubble.text)}</div>}
      {fishGame && <FishWheel view={fishGame} touch={IS_TOUCH} api={{ canvas: fishCanvas, clock: fishClock, hit: () => fishApi.current.tap(), quit: () => fishApi.current.quit() }} />}
      {orbFlash > 0 && <div key={orbFlash} className="pw-orbflash" />}
      {cine && (
        <div key={cine.id} className="pw-cine" onPointerDown={(e) => { e.stopPropagation(); setCine(null); }}>
          <div className="pw-cine-bar top" />
          <div className="pw-cine-text">
            <small>✦ ✦ ✦</small>
            <h2>{tx(cine.title)}</h2>
            <p>{tx(cine.sub)}</p>
          </div>
          <div className="pw-cine-bar bottom" />
        </div>
      )}
      {gazing && (
        <button
          type="button"
          className="pw-gaze-caption"
          onClick={() => {
            gaze.current.target = 0;
            setGazing(false);
          }}
        >
          {tx("Olhando as estrelas")} · {isPadOn() ? <Key id="leave" /> : <><kbd>1</kbd> / <kbd>Esc</kbd></>} {tx("para voltar")}
        </button>
      )}
      {toast && <div className="pw-toast">{toast}</div>}
      {skillsOpen && <SkillsPanel hero={hero} onClose={() => setSkillsOpen(false)} />}
      {invOpen && (
        <InventoryPanel
          onSkills={() => {
            setInvOpen(false);
            sfx.play("open");
            setSkillsOpen(true);
          }}
          night={night}
          garden={garden}
          hero={hero}
          update={updateGarden}
          onClose={() => setInvOpen(false)}
          onGive={huntOpen ? (id) => {
            setInvOpen(false);
            if (huntGive.current) huntGive.current(id);
          } : null}
          hot={hot}
          where={where}
          hotIcon={hotIcon}
          hotLabel={hotLabel}
          onPickHot={(i) => {
            setHot(i);
            sfx.play("tick");
          }}
        />
      )}
      {signOf && <LevelPanel place={signOf} garden={garden} update={updateGarden} onClose={() => setSignOf(null)} />}
      {huntOpen && (
        <Suspense fallback={null}>
          <HuntStage
            Win={Win}
            icon={huntIcon}
            hero={hero}
            garden={garden}
            update={updateGarden}
            perks={perksRef.current}
            weapon={ATTACK[weaponOf(hero.cls)] || "sword"}
            season={season}
            night={night}
            fairy={raceOf(hero.cls) === "fairy"}
            busy={invOpen || skillsOpen}
            giveRef={huntGive}
            onBag={() => { sfx.play("open"); setInvOpen(true); }}
            onRun={(on) => (hunting.current = on)}
            onClose={() => { hunting.current = false; sfx.play("close"); setHuntOpen(false); }}
          />
        </Suspense>
      )}
      {forgeOpen && <PackPanel garden={garden} update={updateGarden} onClose={() => setForgeOpen(false)} />}
      {smeltOpen && <SmeltPanel garden={garden} update={updateGarden} onClose={() => setSmeltOpen(false)} />}
      {cook && <CookPanel garden={garden} update={updateGarden} start={cook} onClose={() => setCook(null)} />}
      {brewOpen && <BrewPanel garden={garden} update={updateGarden} level={perksRef.current.brew} onClose={() => setBrewOpen(false)} />}
      {bookOpen && <BooksPanel garden={garden} onClose={() => setBookOpen(false)} />}
      {anvilOpen && <AnvilPanel garden={garden} onPick={layAnvil} onClose={() => setAnvilOpen(false)} />}
      {cellarTab && <CellarPanel start={cellarTab} garden={garden} update={updateGarden} onClose={() => setCellarTab(null)} />}
      {chestOpen && <ChestPanel where={where} hotIcon={hotIcon} hotLabel={hotLabel} garden={garden} update={updateGarden} onClose={() => setChestOpen(false)} />}
      {rubiOpen && <RubiPanel garden={garden} update={updateGarden} onClose={() => setRubiOpen(false)} />}
      <PotionTimers fx={garden.fx} onChange={setFxOn} />
      {alchemyOpen && <AlchemyPanel garden={garden} update={updateGarden} onClose={() => setAlchemyOpen(false)} />}
      {shopOpen && <ShopPanel garden={garden} update={updateGarden} onClose={() => setShopOpen(false)} />}
      {ticketOpen && <TicketPanel garden={garden} update={updateGarden} onClose={() => setTicketOpen(false)} />}
      {zoomBadge !== null && <div className="pw-zoom-badge">{zoomBadge}%</div>}

      <div className={`pw-fade ${fade ? "on" : ""}`} />
      <div className={`pw-sleep ${sleeping ? "on" : ""}`}>
        <span>Z</span>
        <span>z</span>
        <span>z</span>
      </div>

      {panel && (
        <div className="pw-panel" onPointerDown={(e) => e.stopPropagation()}>
          <div className="pw-panel-head">
            <strong>{tx("Cenário")}</strong>
            <button type="button" onClick={() => setPanel(false)} title={tx("Fechar (Esc)")}>
              ✕
            </button>
          </div>
          <div className="pw-scenes">
            {SCENE_IDS.map((id) => (
              <button
                key={id}
                type="button"
                className={kind === id ? "on" : ""}
                onClick={() => {
                  sfx.play("rustle");
                  setSanctuary({ scene: id });
                }}
              >
                <ScenePreview id={id} season={season} night={night} />
                <b>{tx(SCENES[id].name)}</b>
                <small>{tx(SCENES[id].desc)}</small>
              </button>
            ))}
          </div>
          <p className="pw-sub">{tx("Estação")}</p>
          <div className="pw-chips">
            {SEASONS.map((s) => (
              <button key={s.id} type="button" className={(prefs.season || "auto") === s.id ? "on" : ""} onClick={() => setSanctuary({ season: s.id })}>
                {tx(s.label)}
              </button>
            ))}
          </div>
          <p className="pw-sub">{tx("Céu")}</p>
          <div className="pw-chips">
            {SKY_MODES.map((s) => (
              <button key={s.id} type="button" className={(prefs.night || "auto") === s.id ? "on" : ""} onClick={() => setSanctuary({ night: s.id })}>
                {tx(s.label)}
              </button>
            ))}
          </div>
          <p className="pw-sub">{tx("Clima agora")}</p>
          <p className="pw-weather">
            {tx(WEATHER_TEXT(weather))}{prefs.rain === "auto" && <> · {tx("muda às")} {new Date(weather.until).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</>}
          </p>
          <p className="pw-sub">{tx("Chuva")}</p>
          <div className="pw-chips">
            {RAIN_MODES.map((m) => (
              <button key={m.id} type="button" className={(prefs.rain || "auto") === m.id ? "on" : ""} onClick={() => setSanctuary({ rain: m.id })}>
                {tx(m.label)}
              </button>
            ))}
          </div>
          <p className="pw-sub">{tx("Zoom")}</p>
          <div className="pw-chips">
            {[0.4, 0.75, 1, 1.5, 2, 3, 4].map((z) => (
              <button key={z} type="button" className={Math.abs(zoomRef.current - z) < 0.01 ? "on" : ""} onClick={() => setZoom(z)}>
                {Math.round(z * 100)}%
              </button>
            ))}
          </div>
          <button
            type="button"
            className="pw-dev-btn"
            onClick={() => {
              sfx.play("open");
              setEditor(true);
            }}
          >
            <span>🛠️</span>
            <span>
              <b>{tx("Modo desenvolvedor")}</b>
              <small>{tx("Editar texturas, blocos e objetos de todo o cenário em pixel art")}</small>
            </span>
          </button>
          <p className="pw-tip">{tx("Arraste a tela com o mouse para olhar em volta (duplo clique volta). Dormir na cama troca entre dia e noite.")}</p>
        </div>
      )}

      {IS_TOUCH && (
        <button
          type="button"
          className={`pw-joy-toggle ${joy ? "on" : ""}`}
          title={joy ? tx("Esconder o joystick") : tx("Mostrar o joystick")}
          onClick={() => {
            const next = !joy;
            setJoy(next);
            writeLS(JOY_KEY, next ? "1" : "0");
            st.current.analog = 0;
            st.current.analogY = 0;
          }}
        >
          🕹️
        </button>
      )}
      {IS_TOUCH && (
        <button type="button" className="pw-joy-toggle pw-bag-btn" title={tx("Inventário")} onClick={() => setInvOpen(true)}>
          8
        </button>
      )}
      {IS_TOUCH && (
        <button type="button" className="pw-joy-toggle pw-bag-btn pw-skill-btn" title={tx("Skills")} onClick={() => setSkillsOpen(true)}>
          7
        </button>
      )}
      {IS_TOUCH && joy && !fishGame && (
        <Joystick
          farm={inTop}
          onAxis={(x, y) => {
            st.current.analog = x;
            st.current.analogY = inTop ? y : 0;
          }}
          onUp={() => !inTop && fishing.current.phase !== "game" && upAction()}
          onDown={() => !inTop && downAction()}
          buttons={
            inTop
              ? [
                  { label: "1", ready: true, press: () => press1Ref.current() },
                  { label: "2", ready: true, press: () => heldApi.current.attack() },
                  { label: "3", ready: true, press: () => heldApi.current.use("down"), release: () => heldApi.current.use("up") },
                  { label: "⤒", big: true, ready: true, press: () => { if (raceOf(hero.cls) === "fairy" || perksRef.current.float) st.current.spaceHeld = true; jump(); }, release: () => { st.current.spaceHeld = false; } }
                ]
              : [
                  { label: "1", ready: Boolean(spot) || poleHeld, press: press1 },
                  { label: "2", ready: true, press: () => heldApi.current.attack() },
                  { label: "3", ready: true, press: () => heldApi.current.use("down"), release: () => heldApi.current.use("up") },
                  // perto de um vaso, o lugar do 6 vira o 5 (destruir)
                  spot?.act === "pot" ? { label: "5", ready: true, press: () => heldApi.current.smash() } : { label: "6", ready: Boolean(garden.ring), press: () => useOrbRef.current() },
                  { label: "⤒", big: true, ready: true, press: () => { if (raceOf(hero.cls) === "fairy" || perksRef.current.float) st.current.spaceHeld = true; jump(); }, release: () => { st.current.spaceHeld = false; } }
                ]
          }
        />
      )}

      {editor &&
        createPortal(
          <PixelSceneEditor
            kind={kind}
            season={season}
            bases={skinBases || bases}
            devData={devData}
            onData={setDevData}
            onClose={() => setEditor(false)}
          />,
          document.body
        )}
      <PadTip garden={garden} heroClass={heroClass} />
    </div>
  );
}

/* ---------- ícone de item: skin da pasta (itens/...) ou o emoji/desenho ---------- */
function ItemIcon({ id, cls, fallback, className = "" }) {
  if (isStar(id)) {
    // colheita com húmus: a mesma imagem, com uma estrelinha no canto
    return (
      <span className={`pw-item-img pw-starred ${String(id).startsWith("big") ? "big" : ""} ${className}`}>
        <ItemIcon id={plainId(id)} fallback={fallback} />
        <ItemIcon id="star" className="pw-star" fallback={null} />
      </span>
    );
  }
  const path = itemSkinPath(id, cls);
  if (hasSkin(path)) return <img className={`pw-item-img ${String(id).startsWith("big:") ? "big" : ""} ${className}`} src={skinUrl(path)} alt="" draggable={false} />;
  const art = id === "weapon" ? `weapon:${cls}` : id;
  if (hasPixelIcon(art)) return <PixelIcon id={art} className={className} />;
  return fallback;
}

/* ---------- cartão da planta embaixo do mouse: nome, tempo que falta e barra com um risco em cada fase ---------- */
const timeLeft = (ms) => {
  const s = Math.max(1, Math.ceil(ms / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.ceil(s / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
};
// cartão da terra sem nada crescendo: o mato assentado ali e quanto tempo de húmus ainda tem
function WormTip({ boxRef, weed = null, left, tx }) {
  const worms = left > 0;
  return (
    <div ref={boxRef} className="pw-plant-tip">
      <div className="pw-tip-head">
        <ItemIcon id={weed ? `crop${weed.rich ? "-s" : ""}:${weed.crop}` : HUMUS_ID} fallback={null} />
        <b>{tx(weed ? CROPS[weed.crop].name : "Terra com húmus")}</b>
        {!weed && <span>{timeLeft(left)}</span>}
      </div>
      {worms && !weed && <div className="pw-tip-bar"><i style={{ width: `${Math.min(100, (left / HUMUS_MS) * 100).toFixed(1)}%` }} /></div>}
      {weed && <small>{tx("Plantado por você: o Num1 pega de volta")}</small>}
      {worms && <small>{weed ? `${tx("Húmus: minhocas por mais")} ${timeLeft(left)}` : `${tx("Minhocas até às")} ${hourAt(Date.now() + left)} · ${tx("o que plantar aqui cresce 2x mais rápido")}`}</small>}
    </div>
  );
}
function PlantTip({ boxRef, garden, i, raining, tx }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const b = garden.tiles[i];
  const worms = humusUntil(garden, i);
  if (!b || b.set) return b || worms > now ? <WormTip boxRef={boxRef} weed={b} left={worms - now} tx={tx} /> : null;
  const { ms, k } = ripeIn(b, Math.max(now, b.last), raining, worms);
  const id = `${isBig(b) ? "big" : "crop"}${b.rich ? "-s" : ""}:${b.crop}`;
  const ready = k >= 1;
  const wet = isWet(b, now, raining);
  const at = new Date(now + ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return (
    <div ref={boxRef} className={`pw-plant-tip ${ready ? "ready" : ""}`}>
      <div className="pw-tip-head">
        <ItemIcon id={id} fallback={null} />
        <b>{tx(itemInfo(plainId(id)).name)}</b>
        <span>{ready ? tx("Pronta!") : timeLeft(ms)}</span>
      </div>
      <div className="pw-tip-bar">
        <i style={{ width: `${(k * 100).toFixed(1)}%` }} />
        {STAGE_AT.slice(0, -1).map((at) => <em key={at} style={{ left: `${at * 100}%` }} />)}
      </div>
      <small>{ready ? tx("Pronta para colher") : `${tx(STAGES[stageOf(b)])} · ${tx("fica pronta às")} ${at}${wet ? "" : ` · ${tx("terra seca: metade da velocidade")}`}`}</small>
      {worms > now && <small>{tx("Húmus: cresce 2x mais rápido")} · {tx("minhocas por mais")} {timeLeft(worms - now)}</small>}
    </div>
  );
}

// cartão da árvore embaixo do mouse: quanto falta para as frutas ou flores nascerem de novo (ou para ela crescer)
const hourAt = (ms) => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
function TreeTip({ boxRef, garden, at, raining, tx }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const row = (icon, name, side) => (
    <div className="pw-tip-head">
      <ItemIcon id={icon} fallback={null} />
      <b>{name}</b>
      <span>{side}</span>
    </div>
  );
  if (at.home) {
    const h = homeTime(garden, now);
    return (
      <div ref={boxRef} className="pw-plant-tip pw-tree-tip">
        {row("food:manga", tx("Mangas"), `${h.apples}/${APPLE_MAX}`)}
        <small>{h.appleIn ? `${tx("Nasce mais uma em")} ${timeLeft(h.appleIn)}` : tx("Todas já nasceram")}</small>
        {row(FRUIT_OF.ipe, tx("Flores de ipê"), `${h.blooms}/${BLOOM_MAX}`)}
        <small>{h.bloomIn ? `${tx("Nasce mais uma em")} ${timeLeft(h.bloomIn)}` : tx("Todas já nasceram")}</small>
      </div>
    );
  }
  const q = at.pot ? (garden.pots || []).find((v) => v.id === at.pot) : null;
  if (q && q.town && !q.plant) {
    return (
      <div ref={boxRef} className="pw-plant-tip pw-tree-tip">
        {row(`decor:${q.kind}`, tx("Vaso da vila"), timeLeft(garden.townAt + TOWN_MS - now))}
        <small>{tx("Vazio: os moradores plantam de novo a cada 12 horas")}</small>
      </div>
    );
  }
  if (q && !q.plant && q.humus > now) return <WormTip boxRef={boxRef} left={q.humus - now} tx={tx} />;
  if (at.pot && !(q && q.plant)) return null;
  const rain = raining && Boolean(q) && q.where !== "in";
  // planta da horta no pote: o mesmo cartão dos canteiros
  if (q && q.plant.crop) return <PlantTip boxRef={boxRef} garden={{ tiles: [q.plant], humus: { 0: q.humus || 0 } }} i={0} raining={rain} tx={tx} />;
  const b = q ? q.plant : at.id ? { at: 0, picked: (garden.picked || {})[at.id] } : woodsTrees(garden, TREE_SPOTS.length)[at.i];
  const type = q ? b.type : at.type;
  const { stage, ms, k } = treeTime(b, type, now, q, rain);
  if (stage < 0) return null;
  const fruit = FRUIT_OF[type];
  const flower = String(fruit).startsWith("flower:");
  const young = stage < 3;
  const wet = q && b.wetUntil > now;
  return (
    <div ref={boxRef} className={`pw-plant-tip pw-tree-tip ${ms ? "" : "ready"}`}>
      {row(young || !fruit ? `wood:${SAPLING_OF[type]}` : fruit, tx(TREE_NAMES[type]), ms ? timeLeft(ms) : fruit ? tx("Carregada!") : tx("Adulta"))}
      <div className="pw-tip-bar">
        <i style={{ width: `${(k * 100).toFixed(1)}%` }} />
        {young && [1, 2].map((n) => <em key={n} style={{ left: `${(n * 100) / 3}%` }} />)}
      </div>
      <small>{young ? `${tx(TREE_STAGES[stage])} · ${tx("falta para ficar adulta")}` : !fruit ? tx("Só dá madeira") : ms ? `${tx(flower ? "Flores de novo às" : "Frutas de novo às")} ${hourAt(now + ms)}` : tx(flower ? "Flores prontas para colher" : "Frutas prontas para colher")}</small>
      {q && (young || fruit) && <small>{q.town ? tx("Os moradores regam: 1,5x mais rápido") : rain && !wet ? tx("Chuva: 1,5x mais rápido") : wet ? `${tx("Regada: 1,5x mais rápido por mais")} ${timeLeft(b.wetUntil - now)}` : tx("Regue: 1,5x mais rápido por 12 horas")}</small>}
      {q && q.humus > now && <small>{tx("Húmus: 2x mais rápido por mais")} {timeLeft(q.humus - now)}</small>}
    </div>
  );
}

const Coin = () => <ItemIcon id="coin" className="pw-coin-img" fallback="🪙" />;

/* ---------- janelas: inventário, baú e lojas ---------- */
// moldura de madeira igual para todas; clicar fora ou no X fecha
function Win({ title, kind = "", coins, lead, onClose, children }) {
  return (
    <div className="pw-win-back" onPointerDown={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); }}>
      <div className={`pw-win ${kind}`} role="dialog" aria-label={title}>
        <strong className="pw-win-sign">{title}</strong>
        <div className="pw-win-body">
          <div className="pw-win-top">
            {lead}
            {coins !== undefined && <span className="pw-coins">{coins}</span>}
            <button type="button" className="pw-bt x" onClick={onClose} title={tx("Fechar (Esc)")} aria-label={tx("Fechar (Esc)")}>
              <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square"><path d="M2.5 2.5l9 9M11.5 2.5l-9 9" /></svg>
            </button>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
// frase do vendedor: as moedas e os diamantes viram os desenhos do jogo
const Talk = ({ text }) => String(text).split(/(🪙|💎)/).map((p, i) => (p === "🪙" ? <Coin key={i} /> : p === "💎" ? <ItemIcon key={i} id="diamond" className="pw-coin-img" fallback="💎" /> : p));
function Seller({ who, text, size = 0.6 }) {
  return (
    <div className="pw-shop-who">
      <div className="pw-shop-portrait pw-well">
        <HeroModel hero={who.hero} cls={who.hero.cls} skinPath={npcSkinPath(who.id)} size={size} />
      </div>
      <p className="pw-paper"><Talk text={text} /></p>
    </div>
  );
}
function Tabs({ list, tab, setTab }) {
  return (
    <div className="pw-tabs">
      {list.map(([id, icon, label]) => (
        <button key={id} type="button" className={`pw-bt ${tab === id ? "on" : ""}`} onClick={() => setTab(id)}>
          <ItemIcon id={icon} fallback={null} /> {tx(label)}
        </button>
      ))}
    </div>
  );
}
// lista das lojas: mostra até 6 itens (5 no celular); passando disso rola com a roda, o dedo ou a barrinha de madeira
const LIST_GAP = 8;
// segurar e arrastar a barrinha de rolagem; clicar no trilho leva a barrinha até ali
function grabBar(e, el, rail, bar) {
  if (e.button) return;
  e.preventDefault();
  const r = rail.getBoundingClientRect();
  const long = r.height * bar.size;
  const y = e.clientY - r.top;
  const from = bar.at * (r.height - long);
  const hold = y >= from && y <= from + long ? y - from : long / 2;
  const go = (ev) => { el.scrollTop = clamp((ev.clientY - r.top - hold) / (r.height - long), 0, 1) * (el.scrollHeight - el.clientHeight); };
  const end = () => {
    window.removeEventListener("pointermove", go);
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
  };
  go(e);
  window.addEventListener("pointermove", go);
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
}
function ShopList({ children }) {
  const box = useRef(null);
  const rail = useRef(null);
  const [bar, setBar] = useState(null); // { at, size } de 0 a 1, ou null quando cabe tudo
  const [tall, setTall] = useState(null);
  const measure = useCallback(() => {
    const el = box.current;
    if (!el) return;
    const cols = getComputedStyle(el).gridTemplateColumns.split(" ").length;
    const next = el.children[cols > 1 ? 3 * cols : 5];
    setTall(next ? next.offsetTop - el.children[0].offsetTop - LIST_GAP : null);
    const room = el.scrollHeight - el.clientHeight;
    const now = room > 2 ? { at: el.scrollTop / room, size: Math.max(0.16, el.clientHeight / el.scrollHeight) } : null;
    setBar((was) => (was && now && Math.abs(was.at - now.at) < 0.001 && Math.abs(was.size - now.size) < 0.001 ? was : now));
  }, []);
  useEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box.current);
    [...box.current.children].forEach((c) => ro.observe(c));
    return () => ro.disconnect();
  }, [measure, children, tall]);
  const step = (dir) => box.current.scrollBy({ top: dir * (box.current.children[0].offsetHeight + LIST_GAP), behavior: "smooth" });
  const grab = (e) => grabBar(e, box.current, rail.current, bar);
  const arrow = (dir, label) => (
    <button type="button" className="pw-bt pw-scroll-step" tabIndex={-1} disabled={dir < 0 ? bar.at < 0.001 : bar.at > 0.999} title={tx(label)} aria-label={tx(label)} onClick={() => step(dir)}>
      <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square"><path d={dir < 0 ? "M2.5 9l4.5-4.5L11.5 9" : "M2.5 5l4.5 4.5L11.5 5"} /></svg>
    </button>
  );
  return (
    <div className="pw-shop-scroll">
      <div ref={box} className="pw-shop-list" style={tall ? { maxHeight: tall } : undefined} onScroll={measure}>
        {children}
      </div>
      {bar && (
        <div className="pw-scroll">
          {arrow(-1, "Subir")}
          <div ref={rail} className="pw-scroll-rail" onPointerDown={grab}>
            <i style={{ height: `${bar.size * 100}%`, top: `${bar.at * (1 - bar.size) * 100}%` }} />
          </div>
          {arrow(1, "Descer")}
        </div>
      )}
    </div>
  );
}
function usePanelKeys(keysToClose, onClose) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    const onKey = (e) => {
      const k = (e.key || "").toLowerCase();
      if (document.querySelector(".ui-dialog-backdrop")) return;
      if (!keysToClose.includes(k) && !(k === "escape")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      sfx.play("close");
      ref.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** Espaço ou 3 (o de cima ou o Num3): a mesma tecla em todas as atividades. */
const isActKey = (e) => !e.ctrlKey && !e.metaKey && !e.altKey && (e.code === "Space" || e.key === " " || e.code === "Digit3" || e.code === "Numpad3");
/** Nas janelas de atividade, Espaço e 3 fazem o mesmo que o clique principal.
    Com `every`, segurar repete a cada `every` ms (a primeira vez espera `wait`) enquanto `fn` devolver true.
    Devolve as propriedades para um botão que também funciona segurando. */
function useActKey(fn, every = 0, wait = every) {
  const ref = useRef(fn);
  ref.current = fn;
  const time = useRef(0);
  const beat = useRef(null);
  const stop = () => clearTimeout(time.current);
  beat.current = (first) => {
    stop();
    if (ref.current() === true && every) time.current = setTimeout(() => beat.current(false), first ? wait : every);
  };
  useEffect(() => {
    const off = () => clearTimeout(time.current);
    const onUp = (e) => isActKey(e) && off();
    window.addEventListener("keyup", onUp, true);
    ["pointerup", "pointercancel", "blur"].forEach((k) => window.addEventListener(k, off));
    return () => {
      off();
      window.removeEventListener("keyup", onUp, true);
      ["pointerup", "pointercancel", "blur"].forEach((k) => window.removeEventListener(k, off));
    };
  }, []);
  useEffect(() => {
    const onKey = (e) => {
      if (!isActKey(e) || document.querySelector(".modal-backdrop, .ui-dialog-backdrop")) return;
      e.preventDefault(); // sem isto, o Espaço também clicaria no último botão usado
      e.stopImmediatePropagation();
      if (!e.repeat) beat.current(true);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  return {
    onPointerDown: (e) => e.button === 0 && beat.current(true),
    onClick: (e) => e.detail === 0 && beat.current(true), // Enter no botão; o clique do mouse já valeu ao apertar
    onContextMenu: (e) => e.preventDefault()
  };
}

/** Mouse em cima de um item + número da barra (1 a 9, 0 e '): o item vai para aquele espaço. */
function useHotNumbers(move) {
  const ref = useRef(move);
  ref.current = move;
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector(".ui-dialog-backdrop")) return;
      const d = /^Digit(\d)$/.exec(e.code || "");
      const to = d ? (d[1] === "0" ? HAND_R : +d[1] - 1) : e.code === "Backquote" || e.key === "'" ? HAND_L : null;
      if (to === null) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const el = document.querySelector('.pw-inv-slot[data-drop^="slot:"]:hover, .pw-inv-slot[data-chest]:hover');
      if (!e.repeat && el) ref.current(to, el.dataset.chest ? null : +el.dataset.drop.slice(5), el.dataset.chest);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
}

/* ---------- arrastar itens com mouse ou dedo (inventário e baú) ----------
   Segura num item e solta em qualquer espaço (data-drop="slot:N") ou no baú
   (data-drop="chest"). Um item "fantasma" segue o ponteiro. */
function usePwDrag(onDrop) {
  const [ghost, setGhost] = useState(null);
  const [over, setOver] = useState(null);
  const dropRef = useRef(onDrop);
  dropRef.current = onDrop;
  const dragged = useRef(false);
  const start = (e, payload, icon) => {
    if (e.button !== undefined && e.button !== 0) return;
    const sx = e.clientX;
    const sy = e.clientY;
    let on = false;
    dragged.current = false;
    const target = (ev) => {
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      const d = el && el.closest && el.closest("[data-drop]");
      return d ? d.getAttribute("data-drop") : null;
    };
    const move = (ev) => {
      if (!on && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
      on = true;
      dragged.current = true;
      if (ev.cancelable) ev.preventDefault();
      setOver(target(ev));
      setGhost({ x: ev.clientX, y: ev.clientY, icon });
    };
    const up = (ev) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      setGhost(null);
      setOver(null);
      if (!on || ev.type === "pointercancel") return;
      const t = target(ev);
      if (t) dropRef.current(payload, t);
      // o clique que vem logo depois de soltar não conta
      setTimeout(() => (dragged.current = false), 0);
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };
  const ghostEl = ghost
    ? createPortal(
        <div className="pw-drag-ghost" style={{ left: ghost.x, top: ghost.y }}>
          {ghost.icon}
        </div>,
        document.body
      )
    : null;
  return { start, over, ghostEl, wasDrag: () => dragged.current };
}

// sol (dia) ou lua (noite) em cima do personagem: os mesmos do céu
const skyPics = {};
function skyPic(night) {
  const path = night ? SPRITES.moon : SPRITES.sun;
  if (hasSkin(path)) return skinUrl(path);
  if (!skyPics[night]) {
    const c = document.createElement("canvas");
    c.width = c.height = 35;
    const g = c.getContext("2d", { willReadFrequently: true });
    if (night) {
      disc(g, 17, 18, 13, "#fef9c3");
      g.globalCompositeOperation = "destination-out";
      disc(g, 22, 14, 11, "#000");
    } else drawSun(g, 17, 17);
    skyPics[night] = c.toDataURL();
  }
  return skyPics[night];
}

// a bolsa (barra 1–0 + mochila), igual no inventário e no baú
function bagSlot({ garden, where, hotIcon, hotLabel, drag, sel, hot, onSlotClick }) {
  return (i, bar) => {
    const s0 = garden.inv[i];
    const h = heldOf(s0, where, garden);
    const icon = s0 ? hotIcon(h) : null;
    const key = `slot:${i}`;
    return (
      <button
        key={i}
        type="button"
        data-drop={key}
        data-item={s0?.id}
        data-n={s0?.n}
        className={`pw-inv-slot ${bar ? "bar" : ""} ${h.info?.kind === "big" ? "giant" : ""} ${sel === i ? "on" : ""} ${bar && hot === i ? "held" : ""} ${drag.over === key ? "over" : ""} ${s0 ? "" : "empty"}`}
        onPointerDown={(e) => s0 && drag.start(e, { from: "slot", i }, icon)}
        onClick={() => !drag.wasDrag() && onSlotClick(i, bar)}
        title={[HAND_NAME[i] && tx(HAND_NAME[i]), s0 && hotLabel(h)].filter(Boolean).join(": ")}
      >
        {bar && <span className="pw-inv-hotnum">{hotKey(i)}</span>}
        {icon}
        {h.id === "item" && h.info.kind === "fish" && <span className="pw-inv-rarity" style={{ background: h.info.fish.color }} />}
        {h.id === "item" && h.item.n > 1 && <span className="pw-inv-n">{h.item.n}</span>}
        {h.info?.kind === "basket" && <span className="pw-inv-n">{garden.dung}</span>}
        {h.id === "seed" && <span className="pw-inv-n">{countItem(garden, `seed:${garden.seed}`)}</span>}
      </button>
    );
  };
}
// a mochila mostra sempre 3 fileiras; as que o José costurou aparecem rolando
function PackGrid({ garden, slot }) {
  const box = useRef(null);
  const rail = useRef(null);
  const [at, setAt] = useState(0);
  const lv = packLevel(garden);
  const bar = lv ? { at, size: BAG_SIZE / packSize(lv) } : null;
  const onScroll = (e) => setAt(e.target.scrollTop / Math.max(1, e.target.scrollHeight - e.target.clientHeight));
  return (
    <div>
      <small className="pw-cap">{tx(PACKS[lv].name)} · {packSize(lv)} {tx("espaços")}{lv > 0 && ` · ${tx("role para ver mais")}`}</small>
      <div className="pw-well pw-pack">
        <div ref={box} className="pw-cells pw-pack-grid" onScroll={onScroll}>{packSlots(garden).map((i) => slot(i, false))}</div>
        {bar && <div ref={rail} className="pw-pack-rail" onPointerDown={(e) => grabBar(e, box.current, rail.current, bar)}><i style={{ height: `${bar.size * 100}%`, top: `${at * (1 - bar.size) * 100}%` }} /></div>}
      </div>
    </div>
  );
}
// `hands`: mostra as duas mãos nas pontas da barra (no inventário elas ficam embaixo do anel)
function BagSlots({ caption, hands = false, ...rest }) {
  const slot = bagSlot(rest);
  return (
    <div className="pw-bagslots">
      <PackGrid garden={rest.garden} slot={slot} />
      <div>
        <small className="pw-cap">{caption}</small>
        <div className={`pw-well pw-cells ${hands ? "with-hands" : "bar"}`}>{HOT_ORDER.filter((i) => hands || !HAND_NAME[i]).map((i) => slot(i, true))}</div>
      </div>
    </div>
  );
}

/** Skills do personagem em uso: a mesma ficha da janela Personagens, em madeira e papel. */
function SkillsPanel({ hero, onClose }) {
  useLanguage();
  usePanelKeys(["7"], onClose);
  const me = currentChar(hero);
  return (
    <Win kind="skills" title={tx("Skills")} coins={<GemCount hero={hero} />} lead={<span className="pw-cap">{tx("Cada nível custa ametistas. Aponte para o preço e veja como fica")}</span>} onClose={onClose}>
      <CharSheet
        here
        hero={hero}
        me={me}
        nameOf={(c) => charName(c, getProfileNick())}
        kind={`${tx(raceName(me))} · ${tx(skillName(me))}`}
        model={<HeroModel hero={hero} cls={hero.cls} size={0.8} />}
        click={() => sfx.play("spell")}
        onRaise={(up) => window.dispatchEvent(new CustomEvent("orbe-hero-up", { detail: up }))}
      />
    </Win>
  );
}
/** O que é o item: nome e para que serve. Sem `update` (no balão da seta do controle), sem os botões. */
function ItemText({ slot, garden, heroClass, update }) {
  const isTool = Boolean(slot && String(slot.id).startsWith("tool:"));
  const toolId = isTool ? slot.id.slice(5) : null;
  const info = slot && !isTool ? itemInfo(slot.id) : null;
  return (
    <>
          {isTool && toolId === "seed" && (
            <>
              <b>{tx("Saco de sementes")}</b>
              <small>
                {tx("Planta a semente escolhida")}: {tx(CROPS[garden.seed].name)} ({countItem(garden, `seed:${garden.seed}`)}). {tx("Na horta, Q troca a semente. Na madeireira vira a muda de árvore.")}
              </small>
            </>
          )}
          {isTool && toolId === "weapon" && (
            <>
              <b>{tx(heroClass.itemName || "Arma")}</b>
              <small>{tx("A arma do seu personagem. Muda com a habilidade e a raça.")}</small>
            </>
          )}
          {isTool && toolId === "can" && (
            <>
              <b>{tx(CANS[canLevel(garden)].name)}</b>
              <small>
                {tx("Água")}: {garden.can}/{canMax(garden)}. {tx("Escolha o regador na barra e aperte Num3: na horta rega; no poço ou na beira do lago enche.")} {tx("Segurando")}: {canAreaText(canLevel(garden))}.
              </small>
            </>
          )}
          {isTool && toolId === "rod" && (
            <>
              <b>{tx("Vara de pesca")}</b>
              <small>{tx("Escolha a vara na barra e fique perto da água (na margem, na ponte ou no trapiche): segure Num3 para medir a força e solte para lançar. Quando aparecer o \"!\", aperte Num3 para fisgar. O peixe dá voltas na água: puxe (Num3, Espaço, clique ou toque) na hora em que ele cruzar a rede. No meio dourado vale por dois puxões; fora da rede arrebenta um fio, e são só três. Quanto mais raro o peixe, mais manhas ele tem.")}</small>
            </>
          )}
          {isTool && toolId === "pick" && (
            <>
              <b>{tx("Picareta")}</b>
              <small>{tx("Na mina: com ela na mão, aperte Num2 de frente para um minério até quebrar. Cada minério volta 12 horas depois de quebrado.")}</small>
            </>
          )}
          {isTool && toolId === "axe" && (
            <>
              <b>{tx("Machado")}</b>
              <small>{tx("Na madeireira: com ele na mão, aperte Num3 de frente para uma árvore adulta até derrubar. Dá madeira e muda.")}</small>
            </>
          )}
          {isTool && toolId === "scythe" && (
            <>
              <b>{tx(itemName("foice", "Foice"))}</b>
              <small>{tx("Na horta: com ela na mão, aperte Num3 e colha de uma vez tudo o que estiver pronto, plantas e matos, na área de 3 × 3 à sua frente. Cada planta que cresceu com húmus tem 1% de chance de devolver um pote de húmus.")}</small>
            </>
          )}
          {!isTool &&
            (info ? (
              <>
                <b>
                  {tx(info.name)} {slot.n ? ` × ${slot.n}` : ""}
                </b>
                {info.star && <small>{tx("Cresceu com húmus de minhoca: vale")} {starBonus(info.crop?.id) * 100}% {tx("a mais")}.</small>}
                {info.kind === "decor" && <small>{tx(info.pot === "pote" ? "Com o pote na mão, aponte o mouse e clique (ou aperte Num3) para pôr no chão: na casa, na vila, no topo da copa ou no caminho. Plante uma semente nele, regue e colha como na horta." : "Com a jardineira na mão, aponte o mouse e clique (ou aperte Num3) para pôr no chão: na casa, na vila, no topo da copa ou no caminho. Plante uma muda nela: vira árvore em 3 dias, igual à da madeireira.")}</small>}
                {info.kind === "dung" && (
                  <small>
                    {tx("Com ele na mão, aperte Num3 numa planta ou muda (na horta, na madeireira, no pote ou na jardineira): ela cresce na hora e gasta 1. No cesto de adubo rende muito mais.")}
                  </small>
                )}
                {info.kind === "basket" && (
                  <small>
                    {tx("Esterco no cesto")}: {garden.dung}. {tx("Só cabe adubo de esterco: arraste ele para cá ou use o botão, e cada um soma 100. Com o cesto na mão, passe perto das plantas e mudas que ainda crescem: ele derrama e cada uma cresce uma fase na hora. Ficando por ali (ou passando de novo) 1 segundo depois, cresce mais uma. Cada fase gasta 1.")}
                  </small>
                )}
                {update && (info.kind === "dung" || info.kind === "basket") && countItem(garden, BASKET_ID) > 0 && (
                  <button
                    type="button"
                    className="pw-bt go"
                    disabled={countItem(garden, DUNG_ID) < 1}
                    onClick={() => {
                      update((g) => loadBasket(g));
                      sfx.play("drop");
                    }}
                  >
                    {tx("Pôr 1 esterco no cesto")} (+100)
                  </button>
                )}
                {info.kind === "soil" && <small>{tx("Na horta, com o pote na mão, aperte Num3 num canteiro: solta 10 minhocas por 12 horas, só nele. As plantas crescem 2x mais rápido, têm 30% de chance de vir em dobro e ganham uma estrela: valem 10% a mais (cenoura e batatas, 30%). Também serve no pote e na jardineira: as frutas e flores da árvore saem com estrela.")}</small>}
                {info.kind === "crop" && (
                  <small>
                    {info.crop.weed ? `${tx("Nasce sozinho ao regar terra vazia")}. ${tx("Com ele na mão, clique (ou aperte Num1) para plantar num pote, numa jardineira, num canteiro ou direto na terra")}. ` : ""}
                    {EDIBLE[`crop:${info.crop.id}`] ? `${tx("Dá para comer: coloque na barra e aperte Num3")}. ` : ""}
                    {tx("Vale")} <Coin /> {priceOf(slot.id)} {tx(SELL_AT[buyerOf(slot.id)])}
                  </small>
                )}
                {info.kind === "big" && (
                  <small>
                    {tx("Colheita rara: 4 plantas iguais juntas (2 × 2) têm 30% de chance de virar uma gigante, e mais com a skill Botânico.")} {tx("Vale")} <Coin /> {priceOf(slot.id)} {tx(SELL_AT[buyerOf(slot.id)])}{info.star ? "" : ` (${BIG_VALUE}×)`}.
                  </small>
                )}
                {info.essence && (
                  <small>
                    {tx("Vem às vezes ao colher a planta dela: quanto mais Coleta, mais chance, e magos têm um pouco mais")}. {tx("Ingrediente de")}: {usedIn((R) => R.items[slot.id]) || tx("nenhuma receita ainda")} · {tx("vale")} <Coin /> {priceOf(slot.id)} {tx(SELL_AT[buyerOf(slot.id)])}
                  </small>
                )}
                {info.kind === "whistle" && <small>{tx("Presente do Jabu, o Lobo-da-nuvem. Na mata, sopre com Num3 e ele vem até você, voando se estiver longe")}.</small>}
                {info.kind === "bomb" && <small>{tx("Com ela na mão, aperte Num2 ou Num3 para jogar. Na mina, a explosão quebra os minérios em volta de onde caiu (3 × 3)")}</small>}
                {info.kind === "dye" && <small>{usedIn((R) => R.dyes.includes(info.dye)) ? `${tx("Ingrediente de")}: ${usedIn((R) => R.dyes.includes(info.dye))}` : tx("Tinta da couraria do José")}</small>}
                {info.prep && <small>{usedIn((R) => R.items[slot.id]) ? `${tx("Ingrediente de")}: ${usedIn((R) => R.items[slot.id])}. ` : ""}{tx("No pilão da cozinha")}, {GRIND} {tx("viram")} 1 {tx(DYES[info.prep.dye].name).toLowerCase()} · {tx("vale")} <Coin /> {priceOf(slot.id)}</small>}
                {info.kind === "craft" && <small>{tx(slot.id === "craft:papel" ? "Material para livros. Também entra no saquinho de bombas" : slot.id === "craft:polvora" ? "Vai no caldeirão, para fazer o saquinho de bombas" : "Material para livros")}</small>}
                {info.potion && (
                  <small>
                    {tx("Efeito")}: {info.potion.heal ? `${tx("recupera")} ${Math.round(healOf(info.potion.id, info.stars) * 100)}% ${tx("da vida nas batalhas (em breve)")}` : `${tx(info.potion.note)}, ${tx("por")} ${STAR_MS[info.stars] / 60000} ${tx("minutos. Coloque na barra e aperte Num3 para beber; bebendo outra, soma o tempo (até 30)")}`} · {tx("vale")} <Coin /> {priceOf(slot.id)} {tx(SELL_AT[buyerOf(slot.id)])}
                  </small>
                )}
                {info.metal && <p className="pw-weather">{tx("Leve para a bigorna do porão e bata com a marreta: vira minério pronto")}</p>}
                {info.raw && <p className="pw-weather">{tx("Leve para a Rubi refinar, na mina, ou funda na forja do porão: refinado vale mais e serve para melhorar ferramentas e skills")}</p>}
                {(info.kind === "ore" || info.kind === "wood" || info.kind === "sapling") && (
                  <small>
                    {info.kind === "sapling" ? `${tx("Use num toco da madeireira (muda na mão + Num3) para trocar a árvore, ou plante numa jardineira: cresce em 12 horas, em 4 fases")}. ` : ""}
                    {tx("Vale")} <Coin /> {priceOf(slot.id)} {tx(SELL_AT[buyerOf(slot.id)])}
                  </small>
                )}
                {(info.kind === "food" || info.kind === "flower") && (
                  <small>
                    {tx(slot.id === "food:manga" ? "Colhida na copa da sua casa com a vara, ou na mangueira com o Num1" : "Colhida na árvore com o Num1; também cai ao cortar na madeireira")}
                    {info.kind === "food" ? `. ${tx("Coloque na barra e aperte Num3 para comer")}` : ""} · {tx("vale")} <Coin /> {priceOf(slot.id)} {tx(SELL_AT[buyerOf(slot.id)])}
                  </small>
                )}
                {info.kind === "fish" && (
                  <small>
                    <span className="pw-rarity" style={{ color: info.fish.color }}>
                      ● {tx(info.fish.rarity)}
                    </span>{" "}
                    · {tx("Vale")} <Coin /> {info.fish.sell} {tx(SELL_AT.bartolomeu)}
                  </small>
                )}
                {info.kind === "seed" && (
                  <>
                    <small>
                      {tx("Cresce em")} {Math.round(info.crop.grow / 60000)} {tx('min')} {tx("com a terra molhada")} {tx("(seca, no dobro do tempo)")}.
                    </small>
                    {update && <button
                      type="button"
                      className="pw-bt"
                      onClick={() => {
                        update((g) => ({ g: { ...g, seed: info.crop.id }, ok: true }));
                        sfx.play("tick");
                      }}
                    >
                      {garden.seed === info.crop.id ? tx("Semente escolhida para plantar") : tx("Escolher para plantar (Num3)")}
                    </button>}
                  </>
                )}
              </>
            ) : (
              <small>{tx("Espaço vazio. Arraste qualquer item (ferramentas também) para cá.")}</small>
            ))}
    </>
  );
}
/** Balão ao lado do que a seta do controle aponta: a dica do sistema só aparece com o mouse de verdade. */
function PadTip({ garden, heroClass }) {
  const [at, setAt] = useState(null); // { id, n, title, box }
  const ref = useRef(null);
  useEffect(() => {
    const show = (e) => setAt(e.detail);
    window.addEventListener("orbe-pad-tip", show);
    return () => window.removeEventListener("orbe-pad-tip", show);
  }, []);
  // embaixo do item; sem espaço, em cima dele
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !at) return;
    const b = at.box;
    const x = Math.max(8, Math.min(innerWidth - el.offsetWidth - 8, b.left + b.width / 2 - el.offsetWidth / 2));
    const low = b.bottom + 34 + el.offsetHeight < innerHeight; // 34 = a seta, que fica por cima do item
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(low ? b.bottom + 26 : Math.max(8, b.top - el.offsetHeight - 10))}px)`;
  }, [at]);
  if (!at) return null;
  return createPortal(
    <div ref={ref} className={`pad-tip ${at.id ? "item" : ""}`} role="tooltip">
      {at.id ? <ItemText slot={{ id: at.id, n: at.n }} garden={garden} heroClass={heroClass} /> : at.title}
    </div>,
    document.body
  );
}
function InventoryPanel({ onSkills, garden, hero, night, update, onClose, hot, where, hotIcon, hotLabel, onPickHot, onGive }) {
  useLanguage();
  const [sel, setSel] = useState(0);
  useHotNumbers((to, from) => {
    if (from === to || (!garden.inv[from] && !garden.inv[to])) return;
    update((g) => ({ g: moveSlot(g, from, to), ok: true }));
    sfx.play("drop");
    setSel(to);
  });
  usePanelKeys(["8", "i"], onClose);
  const drag = usePwDrag((p, to) => {
    if (p.from !== "slot" || !to.startsWith("slot:")) return;
    const j = +to.slice(5);
    if (j === p.i) return;
    update((g) => ({ g: moveSlot(g, p.i, j), ok: true }));
    sfx.play("drop");
    setSel(j);
  });
  const heroClass = getHeroClass(hero.cls);
  const slots = {
    garden, where, hotIcon, hotLabel, drag, sel, hot,
    onSlotClick: (i, bar) => {
      setSel(i);
      if (bar) onPickHot(i);
    }
  };
  const handSlot = bagSlot(slots);
  const ringOrb = garden.ring ? ORBS[garden.ring] : null;
  const isRing = sel === "ring";
  const slot = isRing ? null : garden.inv[sel];

  return (
    <Win title={tx("Inventário")} coins={<><Coin /> {garden.coins}</>} lead={<span className="pw-cap">{tx(IS_TOUCH ? "Arraste para organizar · clique para ver" : "Arraste, ou aponte e aperte 1 a 9, para organizar")}</span>} onClose={onClose}>
        {drag.ghostEl}
        <div className="pw-inv-main">
          <div className="pw-inv-hero pw-well">
            <div className="pw-inv-hero-stage">
              <img className="pw-inv-sky" src={skyPic(night)} alt="" draggable={false} />
              <HeroModel hero={hero} cls={hero.cls} />
            </div>
            <b title={tx(heroClass.name)}>{charName(currentChar(hero), getProfileNick())}</b>
            <button type="button" className="pw-bt go pw-inv-skills" onClick={onSkills} title={tx("Skills do personagem (Num7)")}><ItemIcon id="ore:ametista" fallback={null} /> {tx("Skills")}</button>
            <div className="pw-inv-equip">
              <small>{tx("Anel")}</small>
              <button type="button" className={`pw-inv-slot ${isRing ? "on" : ""}`} title={tx("Anel")} onClick={() => setSel("ring")}>
                <ItemIcon id={ringOrb ? `orb:${ringOrb.id}` : "ring"} fallback={<span className="pw-inv-icon">{ringOrb ? ringOrb.icon : "💍"}</span>} />
              </button>
            </div>
            <div className="pw-inv-hands">
              {[HAND_L, HAND_R].map((i) => (
                <label key={i}>
                  <small>{tx(i === HAND_L ? "Esquerda" : "Direita")}</small>
                  {handSlot(i, true)}
                </label>
              ))}
            </div>
          </div>
          <BagSlots {...slots} caption={`${tx("Barra de itens")} · ${tx("clique para pôr na mão")}`} />
        </div>
        <div className="pw-inv-info pw-paper">
          <span className="pw-cell">
            {isRing ? <ItemIcon id={ringOrb ? `orb:${ringOrb.id}` : "ring"} fallback={null} /> : slot ? hotIcon(heldOf(slot, where, garden)) : null}
          </span>
          <div className="pw-inv-text">
          {isRing && (
            <>
              <b>{tx("Anel")}</b>
              <small>{tx("Coloque um orbe de magia no anel. Orbes são ganhos com o Mestre Nilson, na vila.")}</small>
              <div className="pw-orbs">
                {ORB_IDS.map((id) => {
                  const o = ORBS[id];
                  const have = Boolean(garden.orbs && garden.orbs[id]);
                  const locked = !o.ready;
                  return (
                    <div key={id} className={`pw-orb ${have ? "have" : ""} ${locked ? "locked" : ""} ${garden.ring === id ? "on" : ""}`}>
                      <span className="pw-orb-icon">
                        <ItemIcon id={`orb:${id}`} fallback={locked ? "🔒" : o.icon} />
                      </span>
                      <span className="pw-orb-name">
                        <b>{locked ? tx("Orbe bloqueado") : tx(o.name)}</b>
                        <small>{tx(o.desc)}</small>
                      </span>
                      {!locked && have && (
                        <button
                          type="button"
                          className="pw-bt"
                          onClick={() => {
                            update((g) => equipRing(g, garden.ring === id ? null : id));
                            sfx.play("tick");
                          }}
                        >
                          {garden.ring === id ? tx("Tirar") : tx("Colocar")}
                        </button>
                      )}
                      {!locked && !have && <small className="pw-orb-tip">{tx("Fale com o Mestre Nilson")}</small>}
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {!isRing && <ItemText slot={slot} garden={garden} heroClass={heroClass} update={update} />}
          {onGive && slot && plainId(slot.id) === "food:jabuticaba" && <button type="button" className="pw-bt go" onClick={() => onGive(slot.id)}>{tx("Dar para o Jabu")}</button>}
          </div>
        </div>
    </Win>
  );
}

/* ---------- baú da casa: cabe tudo ---------- */
function ChestPanel({ garden, update, onClose, where, hotIcon, hotLabel }) {
  useLanguage();
  useHotNumbers((to, from, id) => {
    if (id) sfx.play(update((g) => chestToSlot(g, id, to)).ok ? "pop" : "tick");
    else if (from !== to && (garden.inv[from] || garden.inv[to])) {
      update((g) => ({ g: moveSlot(g, from, to), ok: true }));
      sfx.play("drop");
    }
  });
  usePanelKeys([], onClose);
  const total = chestTotal(garden);
  const [cat, setCat] = useState("");
  const all = sortItems(Object.keys(garden.chest || {}));
  const ids = cat ? all.filter((id) => catOf(id) === cat) : all;
  const has = new Set(all.map(catOf));
  const store = (i) => {
    const r = update((g) => toChest(g, i));
    sfx.play(r.ok ? "drop" : "tick");
  };
  const take = (id, n) => {
    const r = update((g) => fromChest(g, id, n));
    sfx.play(r.ok ? "pop" : "tick");
  };
  const drag = usePwDrag((p, to) => {
    if (p.from === "slot" && to === "chest") return store(p.i);
    if (p.from === "slot" && to.startsWith("slot:")) {
      const j = +to.slice(5);
      if (j !== p.i) update((g) => ({ g: moveSlot(g, p.i, j), ok: true }));
      sfx.play("drop");
      return;
    }
    if (p.from === "chest" && to.startsWith("slot:")) {
      const r = update((g) => chestToSlot(g, p.id, +to.slice(5)));
      sfx.play(r.ok ? "pop" : "tick");
    }
  });
  return (
    <Win title={tx("Baú")} coins={`${total} ${tx(total === 1 ? "item" : "itens")}`} lead={<span className="pw-cap">{all.length ? tx("Guardado no baú · clique para pegar ou arraste") : tx("O baú está vazio. Arraste itens para cá.")}</span>} onClose={onClose}>
      {drag.ghostEl}
      {/* só as categorias que têm alguma coisa guardada (e a escolhida, mesmo que esvazie) */}
      <div className="pw-chest-cats" role="group" aria-label={tx("Categorias do baú")}>
        {[{ id: "", name: "Tudo" }, ...ITEM_CATS.filter((c) => has.has(c.id) || c.id === cat)].map((c) => (
          <button key={c.id || "tudo"} type="button" className={`pw-bt ${cat === c.id ? "on" : ""}`} aria-pressed={cat === c.id} onClick={() => { setCat(c.id); sfx.play("tick"); }}>
            {c.icon && <ItemIcon id={c.icon.replace("tool:", "")} fallback={null} />}
            {tx(c.name)}
          </button>
        ))}
      </div>
      <div>
        <div key={cat} className={`pw-well pw-cells pw-chest-grid ${drag.over === "chest" ? "over" : ""}`} data-drop="chest">
              {ids.map((id) => {
                const n = garden.chest[id];
                const h = heldOf({ id, n }, where, garden);
                const icon = hotIcon(h);
                return (
                  <button
                    key={id}
                    type="button"
                    data-chest={id}
                    data-item={id}
                    data-n={n}
                    className="pw-inv-slot"
                    title={`${tx(itemInfo(id).name)} × ${n} · ${tx("clique: pegar tudo")}`}
                    onPointerDown={(e) => drag.start(e, { from: "chest", id }, icon)}
                    onClick={() => !drag.wasDrag() && take(id, n)}
                  >
                    {icon}
                    <span className="pw-inv-n">{n > 999 ? "999+" : n}</span>
                  </button>
                );
              })}
          {Array.from({ length: Math.max(30, Math.ceil(ids.length / 10) * 10) - ids.length }, (_, k) => (
            <span key={`v${k}`} className="pw-cell" />
          ))}
        </div>
      </div>
      <div className="pw-chest-bar">
        <span className="pw-cap">{tx("Clique num item da bolsa para guardar")}</span>
        <button
          type="button"
          className="pw-bt go"
                onClick={() => {
                  update((g) => {
                    let cur = g;
                    cur.inv.forEach((s, i) => {
                      // "guardar tudo" deixa as ferramentas (dá para guardar uma por uma)
                      if (s && !String(s.id).startsWith("tool:")) cur = toChest(cur, i).g;
                    });
                    return { g: cur, ok: true };
                  });
                  sfx.play("drop");
                }}
        >
          {tx("Guardar tudo")}
        </button>
      </div>
            <BagSlots
              garden={garden}
              where={where}
              hotIcon={hotIcon}
              hotLabel={hotLabel}
              drag={drag}
              sel={null}
              hot={-1}
              hands
              caption={tx("Barra de itens e mãos")}
              onSlotClick={(i) => garden.inv[i] && store(i)}
            />
    </Win>
  );
}

/* ---------- placa do nível: tamanho e preço de cada um ---------- */
const PLACE_WHAT = { farm: "quadradinhos de terra", mine: "minérios a cada 12 horas", woods: "árvores" };
function LevelPanel({ place, garden, update, onClose }) {
  useLanguage();
  usePanelKeys(["1"], onClose);
  const [msg, setMsg] = useState(null);
  const now = placeLevel(garden, place);
  const cost = nextPlaceCost(garden, place);
  const count = (lv) => (place === "farm" ? bedsAt(lv) * BED_COLS * BED_ROWS : zoneCount(place, lv));
  const buy = () => {
    const r = update((g) => upgradePlace(g, place));
    sfx.play(r.ok ? "catch" : "tick");
    setMsg(r.ok ? `${tx("Aumentou! Agora é nível")} ${r.level}.` : tx(r.msg));
  };
  return (
    <Win kind="level" title={`${tx(PLACE_NAME[place])}: ${tx("nível")} ${now}`} coins={<><Coin /> {garden.coins}</>} onClose={onClose}>
        <div className="pw-shop-list">
          {Array.from({ length: MAX_PLACE_LEVEL }, (_, i) => i + 1).map((lv) => {
            const Z = zoneIn(lv);
            const [w, h] = place === "farm" ? [farmLayout(lv).cols - 6, farmLayout(lv).rows - 6] : [Z.c1 - Z.c0 + 1, Z.r1 - Z.r0 + 1];
            return (
              <div key={lv} className={`pw-shop-row pw-paper ${lv === now ? "on" : ""}`}>
                <span className="pw-lvl-map">
                  <i className={lv <= now ? "own" : ""} style={{ width: w * 2, height: h * 2 }} />
                </span>
                <span className="pw-shop-name">
                  <b>{tx("Nível")} {lv}</b>
                  <small>
                    {w} × {h} · {count(lv)} {tx(PLACE_WHAT[place])}
                  </small>
                </span>
                {lv === now && <em>{tx("atual")}</em>}
                {lv > now && (
                  <span className="pw-shop-act">
                  <button type="button" className="pw-bt go" disabled={lv > now + 1 || garden.coins < cost} title={lv > now + 1 ? tx("Compre o nível anterior primeiro") : undefined} onClick={buy}>
                    <Coin /> {placeCosts(place)[lv - 1]}
                  </button>
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <p className="pw-lvl-msg">
          {msg || (cost === null ? tx("Já está no tamanho máximo.") : garden.coins < cost ? `${tx("Faltam")} ${cost - garden.coins} ${tx("moedas para o próximo nível.")}` : tx("O que já está plantado continua no lugar."))}
        </p>
    </Win>
  );
}

// refinar os minérios brutos (com a Rubi)
function RefineRows({ garden, run, thanks }) {
  return RAW_IDS.map((id) => {
    const have = countItem(garden, `raw:${id}`);
    const cost = ORES[id].refine;
    const all = Math.min(have, Math.floor(garden.coins / cost)); // até onde as moedas dão
    const go = (n) => run((g) => refineOre(g, id, n), `+${n} ${tx(ORES[id].name).toLowerCase()}! ${tx(thanks)}`, "crack");
    return (
      <div key={id} className={`pw-shop-row pw-paper ${all ? "" : "dim"}`}>
        <span className="pw-cell">
          <ItemIcon id={`raw:${id}`} fallback={ORES[id].icon} />
        </span>
        <span className="pw-shop-name">
          <b>{tx(itemInfo(`raw:${id}`).name)}</b>
          <small>
            {tx("Você tem")} {have} · <Coin /> {tx(cost)} {tx("cada")} · {tx("vira")} <ItemIcon id={`ore:${id}`} fallback={ORES[id].icon} className="pw-coin-img" /> {tx(ORES[id].name).toLowerCase()}
          </small>
        </span>
        <span className="pw-shop-act">
          <button type="button" className="pw-bt go" disabled={!all} onClick={() => go(1)}>
            {tx("Refinar 1")}
          </button>
          <button type="button" className="pw-bt" disabled={all < 2} onClick={() => go(all)}>
            {tx("Tudo")}
          </button>
        </span>
      </div>
    );
  });
}
// couraria do José: a mochila, em 6 níveis
// nomes das receitas do caldeirão que usam alguma coisa: "Poção de salto, Saquinho de bombas"
const usedIn = (test) => RECIPE_IDS.filter((id) => test(RECIPES[id])).map((id) => tx(RECIPES[id].name).toLowerCase()).join(", ");
const canAreaText = (lv) => (lv === CANS.length - 1 ? tx("rega o canteiro inteiro") : `${tx("rega")} ${CANS[lv].area.join(" × ")}`);
const JOSE_TABS = [["mochila", "pack:1", "Mochila"], ["regador", "can:1", "Regador"], ["livros", "craft:capa", "Materiais"], ["corantes", "dye:azul", "Corantes"], ["vender", "wood:madeira-mangueira", "Vender"]];
const joseGood = (id, it, note, thanks) => ({ id, it, get note() { return typeof note === "function" ? note() : tx(note); }, buy: (g, n) => buyFromJose(g, id, n), get thanks() { return tx(thanks); } });
const CRAFT_GOODS = CRAFT_IDS.map((id) => joseGood(`craft:${id}`, CRAFTS[id], { capa: "couro costurado à mão", papel: "vai no saquinho de bombas", tinteiro: "com a pena junto", polvora: "vai no saquinho de bombas" }[id], id === "polvora" ? "Longe do fogo, viu? Isso aí é bravo, sô!" : "Capricha na letra, uai!"));
const DYE_GOODS = DYE_IDS.map((id) => {
  const used = RECIPE_IDS.filter((r) => RECIPES[r].dyes.includes(id)).map((r) => (r === BOMB.id ? "bombas" : r === "flutuacao" ? "flutuação" : r === "forca" ? "força" : r === "regeneracao" ? "regeneração" : r));
  return joseGood(`dye:${id}`, DYES[id], used.length ? () => tx('usado em: {v1}', { v1: used.map((u) => tx(u)).join(", ") }) : 'tinta para couro e pano', 'Cor que não desbota, sô!');
});
function PackPanel({ garden, update, onClose }) {
  useLanguage();
  usePanelKeys(["1"], onClose);
  const [msg, setMsg] = useState(null);
  const [tab, setTab] = useState("mochila");
  const run = (fn, okText) => {
    const r = update(fn);
    sfx.play(r.ok ? "coin" : "tick");
    setMsg(r.ok ? okText : tx(r.msg));
  };
  const now = packLevel(garden);
  const can = canLevel(garden);
  const buy = () => {
    const r = update(upgradePack);
    sfx.play(r.ok ? "coin" : "tick");
    setMsg(r.ok ? `${tx("Prontinho, uai! Agora cabem")} ${packSize(now + 1)} ${tx("coisas diferentes na mochila.")}` : tx(r.msg));
  };
  return (
    <Win kind="shop" title={tx("Couraria do José")} coins={<><Coin /> {garden.coins}</>} lead={<Seller who={LEATHER} text={msg || tx("Ô trem bão! Tem mochila maior, regador, material de livro, pólvora e corante de toda cor.")} size={0.55} />} onClose={onClose}>
      <Tabs tab={tab} setTab={setTab} list={JOSE_TABS} />
      <ShopList key={tab}>
        {tab === "vender" && <SellRows who="jose" ids={WOOD_IDS} garden={garden} run={run} thanks="Madeira boa demais da conta, sô!" empty="Traz madeira e muda de árvore que eu compro, uai! Pago mais que o Bartolomeu." />}
        {["livros", "corantes"].includes(tab) && <GoodsRows list={tab === "livros" ? CRAFT_GOODS : DYE_GOODS} garden={garden} run={run} />}
        {tab === "regador" && CANS.map((q, lv) => lv > 0 && (
          <div key={lv} className={`pw-shop-row pw-paper ${lv === can ? "on" : ""} ${lv > can + 1 || (lv > can && garden.coins < q.coins) ? "dim" : ""}`}>
            <span className="pw-cell"><ItemIcon id={`can:${lv}`} fallback={null} /></span>
            <span className="pw-shop-name">
              <b>{tx(q.name)}</b>
              <small>{tx("Nível")} {lv} · {tx(q.water)} {tx("de água")} · {canAreaText(lv)}{lv > can && <> · <Coin /> {tx(q.coins)}</>}</small>
            </span>
            {lv === can && <em>{tx("É o seu")}</em>}
            {lv > can && (
              <span className="pw-shop-act">
                <button type="button" className="pw-bt go" disabled={lv > can + 1 || garden.coins < q.coins} title={lv > can + 1 ? tx("Compre o nível anterior primeiro") : undefined} onClick={() => run(upgradeCan, tx("Já vai cheinho d'água, uai!"))}>{tx("Melhorar")}</button>
              </span>
            )}
          </div>
        )).filter(Boolean)}
        {tab === "mochila" && PACKS.map((q, lv) => lv > 0 && (
          <div key={lv} className={`pw-shop-row pw-paper ${lv === now ? "on" : ""} ${lv > now + 1 || (lv > now && garden.coins < q.coins) ? "dim" : ""}`}>
            <span className="pw-cell"><ItemIcon id={`pack:${lv}`} fallback={null} /></span>
            <span className="pw-shop-name">
              <b>{tx(q.name)}</b>
              <small>{tx("Nível")} {lv} · {packSize(lv)} {tx("espaços")}{lv > now && <> · <Coin /> {tx(q.coins)}</>}</small>
            </span>
            {lv === now && <em>{tx("É a sua")}</em>}
            {lv > now && (
              <span className="pw-shop-act">
                <button type="button" className="pw-bt go" disabled={lv > now + 1 || garden.coins < q.coins} title={lv > now + 1 ? tx("Compre o nível anterior primeiro") : undefined} onClick={buy}>{tx("Melhorar")}</button>
              </span>
            )}
          </div>
        )).filter(Boolean)}
      </ShopList>
    </Win>
  );
}

// Rubi: melhora as ferramentas, vende picaretas prontas e minérios, e compra os minérios (dentro da mina)
const TOOLS_UP = [
  { id: "pick", name: "Picareta", what: "2 golpes a menos em cada minério" },
  { id: "axe", name: "Machado", what: "1 golpe a menos em cada árvore" }
];
function RubiPanel({ garden, update, onClose }) {
  useLanguage();
  usePanelKeys(["1"], onClose);
  const [tab, setTab] = useState("picaretas");
  const [msg, setMsg] = useState(null);
  const run = (fn, okText, sound = "coin") => {
    const r = update(fn);
    if (r.ok) {
      sfx.play(sound);
      setMsg(okText);
    } else setMsg(tx(r.msg || "Não deu"));
  };
  const lv = toolLevel(garden, "pick");
  // preço em moedas e materiais: cada material com o desenho e quanto já tem
  const price = (cost) => <><Coin /> {cost.coins}{Object.entries(cost.needs).map(([id, n]) => <Fragment key={id}> + <ItemIcon id={id} fallback={null} className="pw-coin-img" /> {Math.min(n, stockOf(garden, id))}/{n} {tx(itemInfo(id).name).toLowerCase()}</Fragment>)}</>;
  const row = (key, icon, name, note, buttons, dim) => (
    <div key={key} className={`pw-shop-row pw-paper ${dim ? "dim" : ""}`}>
      <span className="pw-cell">
        <ItemIcon id={icon} fallback={null} />
      </span>
      <span className="pw-shop-name">
        <b>{name}</b>
        <small>{note}</small>
      </span>
      <span className="pw-shop-act">{buttons}</span>
    </div>
  );
  const bt = (label, disabled, onClick, go = true) => (
    <button key={label} type="button" className={`pw-bt ${go ? "go" : ""}`} disabled={disabled} onClick={onClick}>
      {label}
    </button>
  );
  return (
    <Win kind="shop" title={tx("Loja da Rubi")} coins={<><Coin /> {garden.coins}</>} lead={<Seller who={RUBI} text={msg || tx("Picareta boa e minério fresco, direto da parede da mina!")} size={0.62} />} onClose={onClose}>
      <Tabs tab={tab} setTab={setTab} list={[["picaretas", "pick:5", "Ferramentas"], ["refinar", "raw:ouro", "Refinar"], ["comprar", "ore:ametista", "Comprar"], ["vender", "ore:ouro", "Vender"], ["porao", "cauldron", "Porão"]]} />
      <ShopList key={tab}>
        {tab === "picaretas" &&
          TOOLS_UP.map((t) => {
            const at = toolLevel(garden, t.id);
            const next = levelsOf(t.id)[at + 1];
            if (next?.shop || (!next && t.id === "pick")) return null; // daí para cima, só as picaretas prontas
            const have = next ? countItem(garden, `ore:${next.ore}`) : 0;
            const can = next && garden.coins >= next.coins && have >= next.n;
            return row(
              `up-${t.id}`,
              t.id === "pick" ? pickArt(at) : t.id,
              `${tx(t.name)} ${tx(levelsOf(t.id)[at].name).toLowerCase()}`,
              next ? <>{tx("Vira")} {tx(next.name).toLowerCase()}: <Coin /> {next.coins} + <ItemIcon id={`ore:${next.ore}`} fallback={null} className="pw-coin-img" /> {Math.min(have, next.n)}/{next.n} {tx(ORES[next.ore].name).toLowerCase()} · {tx(t.what)}</> : tx("No melhor nível!"),
              next && bt(tx("Melhorar"), !can, () => run((g) => upgradeTool(g, t.id), `${tx("Pronto! Sua ferramenta ficou")} ${tx(next.name).toLowerCase()}.`, "crack")),
              next && !can
            );
          })}
        {tab === "picaretas" &&
          PICK_LEVELS.map((q, i) => ({ q, i }))
            .filter(({ q }) => q.shop)
            .map(({ q, i }) =>
              row(
                i,
                pickArt(i),
                `${tx("Picareta")} ${tx(q.name).toLowerCase()}`,
                <>
                  <Coin /> {tx(q.coins)} · {tx("quebra com")} {tx(q.hits)} {tx("golpes")} ({tx("a sua")}: {tx(PICK_LEVELS[lv].hits)})
                </>,
                bt(tx(lv === i ? "É a sua" : lv > i ? "Já tem melhor" : "Comprar"), lv >= i || garden.coins < q.coins, () => run((g) => buyPick(g, i), `${tx("É sua! Agora cada minério quebra com")} ${q.hits} ${tx("golpes")}.`, "crack")),
                lv < i && garden.coins < q.coins
              )
            )}
        {tab === "comprar" &&
          ORE_ITEMS.map((id) => {
            const cost = rubiPrice(id);
            const name = tx(itemInfo(id).name);
            const buy = (n) => run((g) => buyOre(g, id, n), `+${n} ${name.toLowerCase()}! ${tx("Bom proveito!")}`);
            return row(id, id, name, <><Coin /> {cost} {tx("cada")} · {tx("você tem")} {countItem(garden, id)}</>, [bt(tx("Comprar 1"), garden.coins < cost, () => buy(1)), bt("5", garden.coins < cost * 5, () => buy(5), false)], garden.coins < cost);
          })}
        {tab === "porao" && [
          row(
            "cauldron",
            "cauldron",
            tx("Caldeirão"),
            garden.cauldron
              ? tx("Já está no porão da sua casa: desça pelo alçapão, ao lado do baú")
              : <>{price(CAULDRON)} · {tx("faz poções e vem com estantes para matos, essências e poções")}</>,
            !garden.cauldron && bt(tx("Comprar"), !!lacks(garden, CAULDRON), () => run(buyCauldron, tx("Ferro do bom! Já mandei entregar no porão da sua casa."), "crack")),
            !garden.cauldron && !!lacks(garden, CAULDRON)
          ),
          row(
            "forge",
            "forge",
            tx("Forja"),
            garden.forge
              ? tx("Já está no porão da sua casa: desça pelo alçapão, ao lado do baú")
              : <>{price(FORGE)} · {tx("fica no porão da sua casa e funde minério bruto com carvão")}</>,
            !garden.forge && bt(tx("Comprar"), !!lacks(garden, FORGE), () => run(buyForge, tx("Vai ser pesada de carregar, mas já está indo para o seu porão!"), "crack")),
            !garden.forge && !!lacks(garden, FORGE)
          ),
          row(
            "hammer",
            "hammer",
            tx("Marreta"),
            garden.hammer ? tx("Está em cima da bigorna da forja") : <><Coin /> {HAMMER_PRICE} · {tx("para forjar o metal derretido na bigorna")}</>,
            !garden.hammer && bt(tx("Comprar"), garden.coins < HAMMER_PRICE, () => run(buyHammer, tx("Bate com vontade! Ela fica na bigorna."), "crack")),
            !garden.hammer && garden.coins < HAMMER_PRICE
          )
        ]}
        {tab === "refinar" && <RefineRows garden={garden} run={run} thanks="Olha só que lindo ficou!" />}
        {tab === "vender" &&
          ORE_ITEMS.map((id) => {
            const o = itemInfo(id).ore;
            const have = countItem(garden, id);
            const sell = (n) => run((g) => sellToRubi(g, id, n), `+${o.sell * n} ${tx("moedas")}! ${tx("Belezura de pedra!")}`);
            return row(id, id, tx(o.name), <>{tx("Você tem")} {have} · <Coin /> {o.sell} {tx("cada")}</>, [bt(tx("Vender 1"), !have, () => sell(1)), bt(tx("Tudo"), have < 2, () => sell(have), false)], !have);
          })}
      </ShopList>
    </Win>
  );
}

// Alberto, o Anfíbio: troca os tickets do 🎮 Videogame por moedas (10 = 1)
function TicketPanel({ garden, update, onClose }) {
  useLanguage();
  usePanelKeys(["1"], onClose);
  const [msg, setMsg] = useState(null);
  const tickets = garden.tickets || 0;
  const can = Math.floor(tickets / TICKETS_PER_COIN);
  const trade = (n) => {
    const r = update((g) => tradeTickets(g, n));
    if (r.ok) {
      sfx.play("coin");
      setMsg(`+🪙 ${n}! ${tx("Croac! Volte sempre!")}`);
    } else setMsg(tx("Croac... faltam tickets. Jogue mais no Videogame!"));
  };
  const toDiamonds = (n) => {
    const cost = n * COINS_PER_DIAMOND;
    const r = update((g) => ((g.coins || 0) < cost ? { g, ok: false } : { g: { ...g, coins: (g.coins || 0) - cost }, ok: true }));
    if (!r.ok) return setMsg(tx("Croac... faltam moedas."));
    window.dispatchEvent(new CustomEvent("orbe-exchange-diamonds", { detail: { n, reason: tx('{v1} moedas do Santuário (com o Alberto)', { v1: cost }) } }));
    sfx.play("coin");
    setMsg(`+💎 ${n}! ${tx("Croac! Brilha que é uma beleza!")}`);
  };
  return (
    <Win kind="shop" title={tx("Alberto, o Anfíbio")} coins={<><ItemIcon id="ticket" className="pw-coin-img" fallback="🎟️" /> {tickets} <Coin /> {garden.coins}</>} lead={<Seller who={FROG} text={msg || tx("Croac! Os tickets que você ganha no Videogame valem moedas comigo: 10 tickets, 1 moeda. E 500 moedas viram 1 💎!")} size={0.6} />} onClose={onClose}>
        <ShopList>
          {[1, 5].map((n) => (
            <div key={n} className={`pw-shop-row pw-paper ${can < n ? "dim" : ""}`}>
              <span className="pw-cell"><ItemIcon id="ticket" fallback="🎟️" /></span>
              <span className="pw-shop-name">
                <b>
                  {n * TICKETS_PER_COIN} {tx("tickets")} → <Coin /> {n}
                </b>
                <small>
                  {tx("Você tem")} {tickets} {tx("tickets")}
                </small>
              </span>
              <span className="pw-shop-act">
              <button type="button" className="pw-bt go" disabled={can < n} onClick={() => trade(n)}>
                {tx("Trocar")}
              </button>
              </span>
            </div>
          ))}
          {/* 🪙 moedas → 💎 diamantes (500 = 1, igual à janela dos diamantes) */}
          {[1, Math.floor((garden.coins || 0) / COINS_PER_DIAMOND)].filter((n, i) => i === 0 || n > 1).map((n) => (
            <div key={`d${n}`} className={`pw-shop-row pw-paper ${(garden.coins || 0) < n * COINS_PER_DIAMOND ? "dim" : ""}`}>
              <span className="pw-cell"><ItemIcon id="diamond" fallback="💎" /></span>
              <span className="pw-shop-name">
                <b>
                  <Coin /> {n * COINS_PER_DIAMOND} → <ItemIcon id="diamond" className="pw-coin-img" fallback="💎" /> {n}
                </b>
                <small>{n > 1 ? tx("Trocar todas as moedas que dá") : `${tx("Você tem")} ${garden.coins || 0} ${tx("moedas")}`}</small>
              </span>
              <span className="pw-shop-act">
              <button type="button" className="pw-bt go" disabled={(garden.coins || 0) < n * COINS_PER_DIAMOND} onClick={() => toDiamonds(n)}>
                {tx("Trocar")}
              </button>
              </span>
            </div>
          ))}
          <div className={`pw-shop-row pw-paper ${can < 1 ? "dim" : ""}`}>
            <span className="pw-cell"><ItemIcon id="coinBag" fallback="💰" /></span>
            <span className="pw-shop-name">
              <b>{tx("Trocar tudo")}</b>
              <small>
                {can * TICKETS_PER_COIN} {tx("tickets")} → <Coin /> {can}
                {tickets % TICKETS_PER_COIN ? ` · ${tx("sobram")} ${tickets % TICKETS_PER_COIN}` : ""}
              </small>
            </span>
            <span className="pw-shop-act">
            <button type="button" className="pw-bt go" disabled={can < 1} onClick={() => trade(can)}>
              {tx("Tudo")}
            </button>
            </span>
          </div>
        </ShopList>
    </Win>
  );
}

// o que a lojinha vende além das sementes
const GOODS = [
  { id: HUMUS_ID, it: HUMUS, note: "um canteiro, 12 h: cresce 2x", buy: buyHumus, thanks: "Um pote cheio de minhocas! Oinc!" },
  { id: DUNG_ID, it: DUNG, note: "planta ou muda cresce na hora", buy: buyDung, thanks: "Fresquinho do meu quintal! Oinc!" },
  { id: BASKET_ID, it: BASKET, one: true, note: "cada esterco soma 100: gasta 1 por fase", buy: buyBasket, thanks: "Só cabe esterco, viu? Oinc!" },
  { id: "decor:pote", it: POTS.pote, note: "para uma planta, em qualquer lugar", buy: (g, n) => buyPot(g, "pote", n), thanks: "Vai ficar uma graça, oinc!" },
  { id: "decor:jardineira", it: POTS.jardineira, note: "para uma árvore, em qualquer lugar", buy: (g, n) => buyPot(g, "jardineira", n), thanks: "Uma árvore dentro de casa? Oinc, que chique!" }
];
/** Quem paga o preço cheio por cada item. */
const SELL_AT = { bartolomeu: "com o Seu Bartolomeu", rubi: "com a Rubi", traceiro: "com o Traceiro", jose: "com o José" };
/** Linhas de vender: só o que você tem na bolsa. `who` = o vendedor (o especialista paga mais). `empty` = o que ele diz quando não há nada. */
function SellRows({ ids, who, garden, run, thanks, empty }) {
  const list = ids.filter((id) => countItem(garden, id) > 0);
  if (!list.length) return empty ? <p className="pw-paper pw-sell-none">{tx(empty)}</p> : null;
  return list.map((id) => {
    const it = itemInfo(id);
    const have = countItem(garden, id);
    const price = offerOf(id, who);
    const sale = (n) => run((g) => sellItem(g, id, n, who), `+${price * n} ${tx("moedas")}! ${tx(thanks)}`);
    return (
      <div key={id} className="pw-shop-row pw-paper">
        <span className="pw-cell"><ItemIcon id={id} fallback={it.icon} /></span>
        <span className="pw-shop-name">
          <b>{tx(it.name)} {it.fish && <span className="pw-rarity" style={{ color: it.fish.color }}>● {tx(it.fish.rarity)}</span>}</b>
          <small>
            {tx("Você tem")} {have} · <Coin /> {price} {tx("cada")}
            {buyerOf(id) !== who && priceOf(id) > price && <> · {tx(SELL_AT[buyerOf(id)])}: <Coin /> {priceOf(id)}</>}
          </small>
        </span>
        <span className="pw-shop-act">
          <button type="button" className="pw-bt go" onClick={() => sale(1)}>{tx("Vender 1")}</button>
          <button type="button" className="pw-bt" disabled={have < 2} onClick={() => sale(have)}>{tx("Tudo")}</button>
        </span>
      </div>
    );
  });
}
// linhas de "comprar 1 / comprar 5"
function GoodsRows({ list, garden, run }) {
  return list.map(({ id, it, note, buy, thanks, one }) => (
      <div key={id} className={`pw-shop-row pw-paper ${garden.coins >= it.price && !(one && hasBasket(garden)) ? "" : "dim"}`}>
        <span className="pw-cell">
          <ItemIcon id={id} fallback={it.icon} />
        </span>
        <span className="pw-shop-name">
          <b>{tx(it.name)}</b>
          <small>
            <Coin /> {it.price} · {tx(note)} · {tx("você tem")} {countItem(garden, id)}
          </small>
        </span>
        <span className="pw-shop-act">
          <button type="button" className="pw-bt go" disabled={garden.coins < it.price || (one && hasBasket(garden))} onClick={() => run((g) => buy(g, 1), tx(thanks))}>
            {tx("Comprar 1")}
          </button>
          {!one && (
          <button type="button" className="pw-bt" disabled={garden.coins < it.price * 5} onClick={() => run((g) => buy(g, 5), tx(thanks))}>
            {tx("Comprar")} 5
          </button>
          )}
        </span>
      </div>
  ));
}
// Traceiro, o Alquimista: vende ametistas
const WEED_GOODS = WEED_IDS.map((w) => ({ id: `crop:${w}`, it: { ...itemInfo(`crop:${w}`), price: weedPrice(w) }, get note() { return tx("mato da horta"); }, buy: (g, n) => buyWeed(g, w, n), thanks: "Colhido hoje cedo, ainda com orvalho!" }));
const POTION_GOODS = POTION_IDS.map((id) => ({ id: `potion:${id}`, it: POTIONS[id], get note() { return POTIONS[id].heal ? tx(POTIONS[id].note) : tx('{note} · 3 estrelas, 10 min', { note: tx(POTIONS[id].note) }); }, buy: (g, n) => buyPotion(g, id, n), thanks: "Saiu agora do caldeirão. Um gole só, hein!" }));
// poções que estão fazendo efeito, com o tempo que falta
function PotionTimers({ fx, onChange }) {
  const [now, setNow] = useState(() => Date.now());
  const on = activeFx(fx, Math.max(now, Date.now()));
  const key = Object.keys(on).join(" ");
  useEffect(() => onChange(key), [key, onChange]);
  useEffect(() => {
    if (!key) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [key]);
  if (!key) return null;
  return (
    <div className="pw-fx">
      {Object.entries(on).map(([id, until]) => {
        const s = Math.ceil((until - Date.now()) / 1000);
        return (
          <span key={id} title={`${tx(POTIONS[id].name)}: ${tx(POTIONS[id].note)}`}>
            <ItemIcon id={potionPlain(id)} fallback={POTIONS[id].icon} /> {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}
          </span>
        );
      })}
    </div>
  );
}
const GEM_GOODS = [{ id: "ore:ametista", it: ORES.ametista, note: "melhora as skills do personagem", buy: (g, n) => buyOre(g, "ametista", n), thanks: "Cristalizada no meu caldeirão. Use com sabedoria!" }];
/** Canvas pequeno, ampliado em pixels: `draw(g, t)` a cada quadro (ou uma vez só, se `still`). */
function PixelStage({ size, draw, still, className }) {
  const ref = useRef(null);
  const fn = useRef(draw);
  fn.current = draw;
  useEffect(() => {
    const g = ref.current.getContext("2d");
    if (still) return void fn.current(g, 0);
    let id = 0;
    let last = 0;
    const loop = (t) => {
      id = requestAnimationFrame(loop);
      if (t - last < 60) return;
      last = t;
      fn.current(g, t / 1000);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [still]);
  return <canvas ref={ref} width={size[0]} height={size[1]} className={className} aria-hidden="true" />;
}
/** Quadradinho com item e quantidade, para clicar. */
const ItemSlot = ({ id, n, title, className = "", children, ...on }) => (
  <button type="button" data-item={id || undefined} data-n={n} className={`pw-inv-slot ${className}`} title={title || (id ? tx(itemInfo(id).name) : "")} {...on}>
    {id && <ItemIcon id={id} fallback={itemInfo(id).icon} />}
    {n !== undefined && <span className="pw-inv-n">{n > 999 ? "999+" : n}</span>}
    {children}
  </button>
);
/** Bigorna: escolher o balde que vai em cima; depois é bater com a marreta. */
function AnvilPanel({ garden, onPick, onClose }) {
  useLanguage();
  usePanelKeys(["1"], onClose);
  const list = bucketsOf(garden);
  useActKey(() => list.length && onPick(list[0]));
  return (
    <Win kind="work anvil" title={tx("Bigorna")} lead={<span className="pw-cap">{tx(!garden.hammer ? "Falta a marreta: a Rubi vende, lá na mina" : list.length ? "Escolha um balde e bata 3 vezes com a marreta" : "Nenhum balde: funda minério bruto na forja")}</span>} onClose={onClose}>
      <div className="pw-anvil-top">
        <span className={`pw-cell ${garden.hammer ? "" : "lack"}`} title={tx("Marreta")}><ItemIcon id="hammer" fallback={null} /></span>
        <PixelStage size={ANVIL_SIZE} draw={drawAnvilArt} still className="pw-anvil-art" />
      </div>
      <div className="pw-work-row">
        {list.map((id) => <ItemSlot key={id} id={`melt:${id}`} n={stockOf(garden, `melt:${id}`)} onClick={() => onPick(id)} />)}
        {!list.length && <span className="pw-cell" />}
      </div>
    </Win>
  );
}
/** Forja: minérios em cima esquentando, o fogo no meio e o carvão embaixo. Pronto, sai o balde de metal derretido. */
function SmeltPanel({ garden, update, onClose }) {
  useLanguage();
  usePanelKeys(["1"], onClose);
  const [now, setNow] = useState(() => Date.now());
  const [msg, setMsg] = useState("");
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const jobs = meltOf(garden);
  const coal = stockOf(garden, "ore:carvao");
  const inside = coalIn(garden);
  const raws = Object.keys(MELT_MS).filter((id) => stockOf(garden, `raw:${id}`));
  const ready = jobs.filter((j) => j.end <= now).length;
  const heat = jobs.length > ready;
  const power = useRef(0);
  const run = (fn, sound, text = "") => {
    const r = update(fn);
    setNow(Date.now());
    sfx.play(r.ok ? sound : "tick");
    setMsg(r.ok ? (typeof text === "function" ? text(r) : text) : tx(r.msg));
  };
  const take = (spot) => run((g) => takeMelt(g, spot), "pop", (r) => r.jobs.map((j) => `+${j.n} ${tx(itemInfo(`melt:${j.id}`).name).toLowerCase()}`).join(" · "));
  // leva `n` de um lado para o outro: carvão, minério bruto ou balde pronto
  const move = (it, n) => {
    if (it.spot !== undefined) return it.ready ? take(it.spot) : run((g) => cancelMelt(g, it.spot), "pop");
    if (it.from === "forge") return run((g) => takeCoal(g, n), "pop");
    if (it.id === "ore:carvao") return run((g) => addCoal(g, n), "drop");
    const type = it.id.slice(4);
    run((g) => startMelt(g, type, Math.max(1, Math.min(n, meltRoom(g, type)))), "spell");
  };
  const drag = usePwDrag((it, to) => to !== it.from && move(it, Infinity));
  // Espaço ou 3: pega o que está pronto; se não, põe o carvão; se não, o primeiro minério que couber
  useActKey(() => {
    if (ready) return take(null), true;
    if (!inside && coal) return move({ from: "bag", id: "ore:carvao" }, Infinity), true;
    const raw = inside > 0 && raws.find((id) => meltRoom(garden, id) > 0);
    if (raw) move({ from: "bag", id: `raw:${raw}` }, Infinity);
    return Boolean(raw);
  }, 420);
  // arrastar ou clicar leva tudo; o botão direito leva 1
  const grab = (it) => ({
    onPointerDown: (e) => drag.start(e, it, <ItemIcon id={it.id} fallback={null} />),
    onClick: () => !drag.wasDrag() && move(it, Infinity),
    onContextMenu: (e) => { e.preventDefault(); move(it, 1); }
  });
  const bag = [...(coal ? [["ore:carvao", coal]] : []), ...raws.map((id) => [`raw:${id}`, stockOf(garden, `raw:${id}`)])];
  return (
    <Win kind="work forge" title={tx("Forja")} lead={<span className="pw-cap" aria-live="polite">{msg || tx(inside || jobs.length ? "Cada minério gasta 1 carvão" : "Primeiro ponha carvão")}</span>} onClose={onClose}>
      <div className={`pw-furnace ${drag.over === "forge" ? "over" : ""}`} data-drop="forge">
        <div className="pw-furnace-top">
          {jobs.map((j, i) => {
            const left = j.end - now;
            const s = Math.ceil(left / 1000);
            const it = { from: "forge", spot: i, ready: left <= 0, id: `${left > 0 ? "raw" : "melt"}:${j.id}` };
            return (
              <span key={`${j.end}-${i}`} className={`pw-heat ${it.ready ? "ready" : ""}`}>
                <ItemSlot id={it.id} n={j.n} className={it.ready ? "" : "hot"} style={{ "--heat": 1 - Math.max(0, left) / MELT_MS[j.id] }} {...grab(it)} />
                <small>{it.ready ? tx("Pegar") : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`}</small>
              </span>
            );
          })}
          {!jobs.length && <span className="pw-heat"><span className="pw-cell" /><small>{tx("Minério")}</small></span>}
        </div>
        <PixelStage size={FIRE_SIZE} draw={(g, t) => { power.current += ((heat ? 1 : inside ? 0.25 : 0) - power.current) * 0.12; drawFire(g, t, power.current); }} className="pw-furnace-fire" />
        <div className="pw-furnace-coal">
          {inside ? <ItemSlot id="ore:carvao" n={inside} {...grab({ from: "forge", id: "ore:carvao" })} /> : <span className="pw-cell" />}
          <small>{tx("Carvão")}</small>
        </div>
        {ready > 1 && <button type="button" className="pw-bt go pw-furnace-all" onClick={() => take(null)}>{tx("Pegar tudo")}</button>}
      </div>
      <span className="pw-cap">{tx("Arraste para pôr ou tirar · botão direito leva 1")}</span>
      <div className={`pw-work-row pw-work-bag ${drag.over === "bag" ? "over" : ""}`} data-drop="bag">
        {bag.map(([id, n]) => <ItemSlot key={id} id={id} n={n} title={id === "ore:carvao" ? undefined : tx('{v1} · {v2} min', { v1: tx(itemInfo(id).name), v2: MELT_MS[id.slice(4)] / 60000 })} {...grab({ from: "bag", id })} />)}
        {Array.from({ length: Math.max(0, 8 - bag.length) }, (_, i) => <span key={i} className="pw-cell" />)}
      </div>
      {drag.ghostEl}
    </Win>
  );
}
/** Cozinha: a tábua com a faca pica as plantas; o pilão transforma os picados em corante. Põe com o mouse e bate. */
const COOK_HITS = 3;
const COOK_TABS = [["faca", "prep:cenoura", "Tábua e faca"], ["pilao", "dye:vermelho", "Pilão"]];
function CookPanel({ garden, update, start, onClose }) {
  useLanguage();
  usePanelKeys(["1"], onClose);
  const [tool, setTool] = useState(start);
  const [on, setOn] = useState(null); // o que está na tábua ou no pilão: { id, n, hits }
  const [msg, setMsg] = useState("");
  const hitAt = useRef(-1e4);
  const knife = tool === "faca";
  const ids = [...new Set([...garden.inv.filter(Boolean).map((s) => s.id), ...Object.keys(garden.chest || {})])].filter((id) => (knife ? prepOf(id) : itemInfo(id).prep));
  const rest = (id) => stockOf(garden, id) - (on && on.id === id ? on.n : 0);
  const bag = ids.map((id) => [id, rest(id)]).filter(([, n]) => n > 0);
  const outOf = (q) => (knife ? [`prep:${prepOf(q.id)}`, q.n * prepYield(q.id)] : [`dye:${itemInfo(q.id).prep.dye}`, Math.floor(q.n / GRIND)]);
  const put = (id, n) => {
    const add = Math.min(n, rest(id));
    if (add < 1) return;
    sfx.play("drop");
    setMsg("");
    setOn((q) => (q && q.id === id ? { ...q, n: q.n + add } : { id, n: add, hits: 0 }));
  };
  const take = (n) => {
    sfx.play("pop");
    setOn((q) => (q && q.n > n ? { ...q, n: q.n - n } : null));
  };
  const move = (it, n) => (it.from === "bag" ? put(it.id, n) : take(n));
  const drag = usePwDrag((it, to) => to !== it.from && move(it, Infinity));
  const grab = (it) => ({
    onPointerDown: (e) => drag.start(e, it, <ItemIcon id={it.id} fallback={null} />),
    onClick: () => !drag.wasDrag() && move(it, Infinity),
    onContextMenu: (e) => { e.preventDefault(); move(it, 1); }
  });
  const hit = () => {
    if (!on || performance.now() - hitAt.current < 220) return;
    if (!knife && on.n < GRIND) return setMsg(tx("O pilão precisa de 3 picados iguais"));
    hitAt.current = performance.now();
    sfx.play(knife ? "chop" : "dig");
    if (!knife) [320, 640].forEach((ms) => setTimeout(() => performance.now() - hitAt.current >= ms - 40 && sfx.play("dig"), ms));
    // devolve true enquanto falta bater: segurando, continua sozinho até acabar
    if (on.hits + 1 < COOK_HITS) return setOn({ ...on, hits: on.hits + 1 }), true;
    const r = update((g) => (knife ? chopPlant : grindPrep)(g, on.id, on.n));
    const left = knife ? 0 : on.n % GRIND;
    setOn(r.ok && left ? { id: on.id, n: left, hits: 0 } : null);
    if (r.ok) sfx.play("pop");
    setMsg(r.ok ? `+${r.n} ${tx(itemInfo(r.item).name).toLowerCase()}` : tx(r.msg));
  };
  const holdHit = useActKey(hit, knife ? 300 : 760);
  const swap = (id) => { hitAt.current = -1e4; setTool(id); setOn(null); setMsg(""); };
  const out = on && outOf(on);
  return (
    <Win kind="work kitchen" title={tx("Cozinha")} lead={<span className="pw-cap" aria-live="polite">{msg || tx(on ? (IS_TOUCH ? (knife ? "Clique na tábua para picar (segure para não parar)" : "Clique no pilão para bater (segure para não parar)") : knife ? "Clique na tábua, Espaço ou 3 para picar (segure para não parar)" : "Clique no pilão, Espaço ou 3 para bater (segure para não parar)") : knife ? "Ponha uma planta na tábua" : "Ponha 3 ou mais picados no pilão")}</span>} onClose={onClose}>
      <Tabs tab={tool} setTab={swap} list={COOK_TABS} />
      <div className={`pw-cook ${drag.over === "station" ? "over" : ""}`} data-drop="station">
        <span className="pw-cook-side">{on ? <ItemSlot id={on.id} n={on.n} {...grab({ from: "station", id: on.id })} /> : <span className="pw-cell" />}<small>{tx(knife ? "Planta" : "Picado")}</small></span>
        <button type="button" className="pw-cook-art" {...holdHit} aria-label={tx(knife ? "Picar" : "Bater")}>
          <PixelStage size={COOK_SIZE} draw={(g, t) => { const ms = performance.now() - hitAt.current; const k = ms / 260; drawCook(g, t, { ms, tool, id: on && on.id, out: out && out[0], hit: k < 0.35 ? k / 0.35 : k < 1 ? 1 - (k - 0.35) / 0.65 : 0, done: on ? on.hits / COOK_HITS : 0 }); }} />
          <span className="pw-cook-hits">{Array.from({ length: COOK_HITS }, (_, i) => <i key={i} className={on && i < on.hits ? "on" : ""} />)}</span>
        </button>
        <span className="pw-cook-side">{out && out[1] ? <ItemSlot id={out[0]} n={out[1]} className="soon" /> : <span className="pw-cell" />}<small>{tx(knife ? "Vira picado" : "Vira corante")}</small></span>
      </div>
      <span className="pw-cap">{tx("Arraste para pôr ou tirar · botão direito leva 1")}</span>
      <div className={`pw-work-row pw-work-bag ${drag.over === "bag" ? "over" : ""}`} data-drop="bag">
        {bag.map(([id, n]) => <ItemSlot key={id} id={id} n={n} {...grab({ from: "bag", id })} />)}
        {Array.from({ length: Math.max(0, 8 - bag.length) }, (_, i) => <span key={i} className="pw-cell" />)}
      </div>
      {drag.ghostEl}
    </Win>
  );
}
const Stars = ({ n }) => <span className="pw-stars" title={`${n} ${tx(n > 1 ? "estrelas" : "estrela")}`}>{Array.from({ length: n }, (_, i) => <ItemIcon key={i} id="star" fallback="★" />)}</span>;
/** Caldeirão: escolhe a poção, vê os ingredientes caindo dentro e prepara. */
function BrewPanel({ garden, update, level, onClose }) {
  useLanguage();
  usePanelKeys(["1"], onClose);
  const [pick, setPick] = useState(() => RECIPE_IDS.find((id) => canBrew(garden, id)) || RECIPE_IDS[0]);
  const [msg, setMsg] = useState(null);
  const odds = brewOdds(level);
  const pc = (v) => `${Math.round(v * 100)}%`;
  const P = RECIPES[pick];
  const bomb = pick === BOMB.id;
  const brew = () => {
    const r = update((g) => brewPotion(g, pick, level));
    if (!r.ok) return void setMsg({ text: tx(r.msg) });
    sfx.play(r.stars ? "spell" : "fail");
    setMsg(r.stars ? { good: true, text: bomb ? `${tx("Deu certo!")} +${r.stars} ${tx(BOMB.name).toLowerCase()}` : tx("Deu certo!"), stars: bomb ? 0 : r.stars } : { bad: true, text: tx("Deu errado: a mistura queimou e os ingredientes se perderam") });
    return canBrew(r.g, pick);
  };
  const holdBrew = useActKey(() => canBrew(garden, pick) && brew(), 700);
  return (
    <Win kind="work brew" title={tx("Caldeirão")} coins={`${tx("Alquimia")} ${level}`} lead={<span className={`pw-cap pw-brew-msg ${msg?.bad ? "bad" : msg?.good ? "good" : ""}`} aria-live="polite">{msg ? <>{msg.text} {msg.stars > 0 && <Stars n={msg.stars} />}</> : tx("Escolha uma receita")}</span>} onClose={onClose}>
      <div className="pw-brew-main">
        <div className="pw-brew-list">
          {RECIPE_IDS.map((id) => <ItemSlot key={id} id={recipeItem(id)} title={tx(RECIPES[id].name)} className={`${pick === id ? "on" : ""} ${canBrew(garden, id) ? "" : "lack"}`} onClick={() => { sfx.play("click"); setPick(id); setMsg(null); }} />)}
        </div>
        <div className="pw-brew-pot">
          <div className="pw-work-row">
            {brewNeeds(garden, pick).map(([item, n, have]) => (
              <span key={item} className={`pw-need ${have >= n ? "" : "lack"}`}>
                <span className="pw-cell" title={tx(itemInfo(item).name)}><ItemIcon id={item} fallback={itemInfo(item).icon} /></span>
                <small>{Math.min(have, 999)}/{n}</small>
              </span>
            ))}
          </div>
          <PixelStage size={BREW_SIZE} draw={(g, t) => drawPotArt(g, t, [P.color, "#ffffff"])} className="pw-brew-art" />
        </div>
        <div className="pw-brew-side pw-paper">
          <b>{tx(P.name)}</b>
          <small>{tx(P.note)}</small>
          <span className="pw-brew-odds">
            {[3, 2, 1].map((n) => <span key={n}>{bomb ? <span className="pw-stars">× {n}</span> : <Stars n={n} />} <b>{pc(odds[n])}</b> <small>{P.heal || bomb ? "" : tx('{v1} min', { v1: STAR_MS[n] / 60000 })}</small></span>)}
            <span>{tx("Errar")} <b>{pc(odds.fail)}</b></span>
          </span>
          <button type="button" className="pw-bt go" disabled={!canBrew(garden, pick)} {...holdBrew}>{tx("Preparar")}</button>
        </div>
      </div>
    </Win>
  );
}
// atril: os livros que dá para ler (por enquanto, todos liberados)
const BOOKS = [["receitas", "bookPotions", "Receitas de poções"]];
function BooksPanel({ garden, onClose }) {
  useLanguage();
  usePanelKeys(["1"], onClose);
  const [book, setBook] = useState(BOOKS[0][0]);
  const made = garden.brewed || {};
  return (
    <Win kind="work book" title={tx(BOOKS.find(([id]) => id === book)[2])} lead={<span className="pw-cap">{Object.keys(made).length}/{RECIPE_IDS.length} {tx("receitas feitas")}</span>} onClose={onClose}>
      {BOOKS.length > 1 && <Tabs tab={book} setTab={setBook} list={BOOKS} />}
      <div className="pw-pages">
        {[RECIPE_IDS.slice(0, 4), RECIPE_IDS.slice(4)].map((page, k) => (
          <div key={k} className="pw-page">
            {page.map((id) => {
              const P = RECIPES[id];
              return (
                <article key={id} className={`pw-recipe ${made[id] ? "" : "unknown"}`}>
                  <span className="pw-recipe-art"><ItemIcon id={recipeItem(id)} fallback={P.icon} /></span>
                  <div>
                    <b>{tx(P.name)}</b>
                    <small>{made[id] ? <>{tx("Seu melhor")}: {id === BOMB.id ? tx('{v1} de uma vez', { v1: made[id] }) : <Stars n={made[id]} />}</> : tx("Ainda não feita")}</small>
                    <small>{tx(P.note)}</small>
                    <ul>
                      {brewNeeds(garden, id).map(([item, n, have]) => {
                        return (
                          <li key={item} className={have >= n ? "" : "miss"} data-tip={tx(itemInfo(item).name)}><ItemIcon id={item} fallback={itemInfo(item).icon} /> {Math.min(have, n)}/{n}</li>
                        );
                      })}
                    </ul>
                  </div>
                </article>
              );
            })}
          </div>
        ))}
      </div>
    </Win>
  );
}
// estantes do porão: guardar matos, essências e poções
const CELLAR_TABS = [["materiais", "dye:azul", "Materiais"], ["essencias", "essence:manga", "Essências"], ["matos", "crop:samambaia", "Plantas"], ["pocoes", potionPlain("sorte"), "Poções"]];
function CellarPanel({ garden, update, start, onClose }) {
  useLanguage();
  usePanelKeys(["1"], onClose);
  const [tab, setTab] = useState(start);
  const move = (fn, sound) => sfx.play(update(fn).ok ? sound : "tick");
  const shelf = Object.keys(garden.shelves || {}).filter((id) => shelfOf(id) === tab).sort();
  const bag = [...new Set([...garden.inv.filter(Boolean).map((s) => s.id), ...Object.keys(garden.chest || {})])].filter((id) => shelfOf(id) === tab); // o baú conta como bolsa
  const cells = (ids, count, onPick, least) => (
    <div className="pw-well pw-cells pw-chest-grid">
      {ids.map((id) => (
        <button key={id} type="button" className="pw-inv-slot" title={`${tx(itemInfo(id).name)} × ${count(id)}`} onClick={() => onPick(id)}>
          <ItemIcon id={id} fallback={itemInfo(id).icon} />
          <span className="pw-inv-n">{count(id) > 999 ? "999+" : count(id)}</span>
        </button>
      ))}
      {Array.from({ length: Math.max(least, Math.ceil(ids.length / 10) * 10) - ids.length }, (_, k) => <span key={`v${k}`} className="pw-cell" />)}
    </div>
  );
  return (
    <Win kind="shop" title={tx("Estantes")} onClose={onClose}>
      <Tabs tab={tab} setTab={setTab} list={CELLAR_TABS} />
          <span className="pw-cap">{tx("Na estante · clique para pegar")}</span>
          {cells(shelf, (id) => garden.shelves[id], (id) => move((g) => fromShelf(g, id), "pop"), 20)}
          <div className="pw-chest-bar">
            <span className="pw-cap">{tx("Na bolsa e no baú · clique para guardar")}</span>
            <button type="button" className="pw-bt go" disabled={!bag.length} onClick={() => move((g) => ({ g: bag.reduce((q, id) => toShelf(q, id).g, g), ok: true }), "drop")}>{tx("Guardar tudo")}</button>
          </div>
          {cells(bag, (id) => stockOf(garden, id), (id) => move((g) => toShelf(g, id), "drop"), 10)}
    </Win>
  );
}
function AlchemyPanel({ garden, update, onClose }) {
  useLanguage();
  usePanelKeys(["1"], onClose);
  const [tab, setTab] = useState("pocoes");
  const [msg, setMsg] = useState(null);
  const run = (fn, okText) => {
    const r = update(fn);
    if (r.ok) sfx.play("coin");
    setMsg(r.ok ? okText : tx(r.msg || "Não deu"));
  };
  return (
    <Win kind="shop" title={tx("Traceiro, o Alquimista")} coins={<><Coin /> {garden.coins}</>} lead={<Seller who={ALCHEMIST} text={msg || tx("Que susto você me deu! Tenho poções prontas, matos fresquinhos e ametistas das boas.")} size={0.56} />} onClose={onClose}>
      <Tabs tab={tab} setTab={setTab} list={[["pocoes", "potion:velocidade", "Poções"], ["matos", "crop:samambaia", "Matos"], ["ametista", "ore:ametista", "Ametista"], ["vender", "essence:tomate", "Vender"]]} />
      <ShopList key={tab}>
        {tab === "vender" && <SellRows who="traceiro" ids={[...WEED_IDS.flatMap((id) => [`crop-s:${id}`, `crop:${id}`, `big-s:${id}`, `big:${id}`]), ...PREP_IDS.map((id) => `prep:${id}`), ...ESSENCE_IDS.map((id) => `essence:${id}`), ...POTION_ITEMS]} garden={garden} run={run} thanks="Isso vai direto para o caldeirão!" empty="Traga matos, picados, essências e poções: por isso eu pago mais que o Bartolomeu." />}
        {tab === "pocoes" && <GoodsRows list={POTION_GOODS} garden={garden} run={run} />}
        {tab === "matos" && <GoodsRows list={WEED_GOODS} garden={garden} run={run} />}
        {tab === "ametista" && <GoodsRows list={GEM_GOODS} garden={garden} run={run} />}
      </ShopList>
    </Win>
  );
}
function ShopPanel({ garden, update, onClose }) {
  useLanguage();
  usePanelKeys(["1"], onClose);
  const [tab, setTab] = useState("vender");
  const [msg, setMsg] = useState(null);
  const run = (fn, okText) => {
    const r = update(fn);
    if (r.ok) {
      sfx.play("coin");
      setMsg(okText);
    } else setMsg(tx(r.msg || "Não deu"));
  };
  return (
    <Win kind="shop" title={tx("Lojinha do Seu Bartolomeu")} coins={<><Coin /> {garden.coins}</>} lead={<Seller who={VENDOR} text={msg || tx("Oinc! Trouxe verdura fresquinha? Também tenho sementes boas, preço justo!")} size={0.6} />} onClose={onClose}>
        <Tabs tab={tab} setTab={setTab} list={[["vender", "crop:trigo", "Vender"], ["sementes", "seed:trigo", "Sementes"], ["itens", "decor:pote", "Itens"]]} />
        <ShopList key={tab}>
          {tab === "vender" && (
            <SellRows who="bartolomeu" garden={garden} run={run} thanks="Oinc! Que beleza!" ids={[...[...CROP_IDS, ...WEED_IDS].map((id) => `crop-s:${id}`), ...WEED_IDS.map((id) => `crop:${id}`), ...[...CROP_IDS, ...WEED_IDS].flatMap((id) => [`big-s:${id}`, `big:${id}`]), ...FRUIT_IDS.map(starId), ...FRUIT_IDS, ...FISH_IDS.map((id) => `fish:${id}`), ...BICHO_IDS.map((id) => `bicho:${id}`), ...PREP_IDS.map((id) => `prep:${id}`), ...POTION_ITEMS, ...ESSENCE_IDS.map((id) => `essence:${id}`), ...ORE_ITEMS, ...WOOD_IDS]} />
          )}
          {tab === "itens" &&
            <GoodsRows list={GOODS} garden={garden} run={run} />}
          {tab !== "itens" && CROP_IDS.map((id) => {
            const c = CROPS[id];
            if (tab === "vender") {
              const have = countItem(garden, `crop:${id}`);
              return (
                <div key={id} className={`pw-shop-row pw-paper ${have ? "" : "dim"}`}>
                  <span className="pw-cell">
                    <ItemIcon id={`crop:${id}`} fallback={c.icon} />
                  </span>
                  <span className="pw-shop-name">
                    <b>{tx(c.name)}</b>
                    <small>
                      {tx("Você tem")} {have} · <Coin /> {tx(c.sell)} {tx("cada")}
                    </small>
                  </span>
                  <span className="pw-shop-act">
                  <button type="button" className="pw-bt go" disabled={!have} onClick={() => run((g) => sell(g, id, 1), `+🪙 ${c.sell}! ${tx("Oinc, obrigado!")}`)}>
                    {tx("Vender 1")}
                  </button>
                  <button type="button" className="pw-bt" disabled={have < 2} onClick={() => run((g) => sell(g, id, have), `+🪙 ${c.sell * have}! ${tx("Que colheita!")}`)}>
                    {tx("Tudo")}
                  </button>
                  </span>
                </div>
              );
            }
            const seeds = countItem(garden, `seed:${id}`);
            return (
              <div key={id} className={`pw-shop-row pw-paper ${garden.coins >= c.seed ? "" : "dim"}`}>
                <span className="pw-cell">
                  <ItemIcon id={`seed:${id}`} fallback="🌱" />
                </span>
                <span className="pw-shop-name">
                  <b>
                    {tx("Semente de")} {tx(c.name).toLowerCase()}
                  </b>
                  <small>
                    <Coin /> {tx(c.seed)} · {Math.round(c.grow / 60000)} {tx('min ·')} {tx("vende por")} <Coin /> {tx(c.sell)}{c.drop ? ` (${c.drop.join("-")} ${tx("por colheita")})` : ""} · {tx("você tem")} {seeds}
                  </small>
                </span>
                <span className="pw-shop-act">
                <button type="button" className="pw-bt go" disabled={garden.coins < c.seed} onClick={() => run((g) => buySeed(g, id, 1), `${tx("Semente de")} ${tx(c.name).toLowerCase()}! ${tx("Boa plantação!")}`)}>
                  {tx("Comprar 1")}
                </button>
                <button type="button" className="pw-bt" disabled={garden.coins < c.seed * 5} onClick={() => run((g) => buySeed(g, id, 5), `5 ${tx("sementes")}! ${tx("Oinc!")}`)}>
                  {tx("Comprar")} 5
                </button>
                </span>
              </div>
            );
          })}
        </ShopList>
    </Win>
  );
}

/* ---------- joystick (celular/tablet) ---------- */
function Joystick({ farm, onAxis, onUp, onDown, buttons }) {
  const baseRef = useRef(null);
  const knobRef = useRef(null);
  const drag = useRef(null);
  const pos = arcLayout(buttons);
  // o pino anda direto no estilo (sem redesenhar a tela a cada movimento)
  const setKnob = ({ x, y }) => {
    if (knobRef.current) knobRef.current.style.transform = `translate(${x}px, ${y}px)`;
  };
  const release = () => {
    drag.current = null;
    setKnob({ x: 0, y: 0 });
    onAxis(0, 0);
  };
  return (
    <div className="pw-joy" onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}>
      <div
        ref={baseRef}
        className="pw-joy-base"
        onPointerDown={(e) => {
          e.preventDefault();
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            /* sem captura */
          }
          const r = baseRef.current.getBoundingClientRect();
          drag.current = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, up: false, down: false, R: (r.width / 2) * 0.78 };
          drag.current.move = (ev) => {
            const d = drag.current;
            if (!d) return;
            let x = ev.clientX - d.cx;
            let y = ev.clientY - d.cy;
            const len = Math.hypot(x, y);
            if (len > d.R) {
              x = (x / len) * d.R;
              y = (y / len) * d.R;
            }
            setKnob({ x, y });
            const ax = x / d.R;
            const ay = y / d.R;
            onAxis(Math.abs(ax) < 0.15 ? 0 : ax, Math.abs(ay) < 0.15 ? 0 : ay);
            if (farm) return;
            // empurrar para cima/baixo: porta e escada (para cima sem nada perto: pula)
            if (ay < -0.7 && !d.up) {
              d.up = true;
              onUp();
            } else if (ay > -0.4) d.up = false;
            if (ay > 0.7 && !d.down) {
              d.down = true;
              onDown();
            } else if (ay < 0.4) d.down = false;
          };
          drag.current.move(e);
        }}
        onPointerMove={(e) => drag.current && drag.current.move(e)}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
      >
        <span ref={knobRef} className="pw-joy-knob" />
      </div>
      <div className="pw-joy-actions">
        {buttons.map((b, i) => (
          <button
            key={b.label}
            type="button"
            style={{ left: pos[i].left, top: pos[i].top, width: pos[i].size, height: pos[i].size }}
            className={`pw-joy-btn ${b.big ? "jump" : "act"} ${b.ready ? "ready" : ""}`}
            onPointerDown={(e) => {
              e.preventDefault();
              b.press();
            }}
            onPointerUp={() => b.release && b.release()}
            onPointerCancel={() => b.release && b.release()}
          >
            {b.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// miniatura do cenário (imagem pronta; de noite, só escurece)
function ScenePreview({ id, season, night }) {
  return <img className={`pw-preview${night ? " night" : ""}`} src={`./skins/${previewFile(id, season)}`} alt="" draggable={false} />;
}

