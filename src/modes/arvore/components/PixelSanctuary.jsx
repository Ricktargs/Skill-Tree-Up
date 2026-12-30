/* =========================================================
   SANTUÁRIO EM PIXEL ART
   O mundo inteiro em 2D, no mesmo pixel dos personagens.
   A Árvore gigante é a casa do herói: pela porta do tronco ele
   entra, sobe a escada, sai na varanda e usa o baú (Personagem),
   o relógio (Pomodoro), a estante (Notas) e a cama (dia ↔ noite).
   - Ao lado: lago fundo (dá para nadar e mergulhar) com
     vitórias-régias e um sapinho; e a horta, que abre uma
     fazenda vista de cima com 2 canteiros de 4 × 6.
   - O chão é feito de blocos de 4 pixels.
   - Mouse: arrastar move a vista · roda dá zoom (até 600%).
   - Celular/tablet: botões na tela ou joystick (liga no 🕹️).
   A D / ← → andar · Espaço pular/nadar · 1 interagir · ↑ porta/escada
   Na horta: WASD andar · 1 colher/sair · 2 plantar · 3 regar · Q semente
========================================================= */
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HeroModel } from "../../../atualizacao2_0/Hero.jsx";
import { DEFAULT_HERO, normalizeHero } from "../../../atualizacao2_0/HeroModels.js";
import { readProfileValue } from "../../../atualizacao2_0/ProfileStorage.js";
import { getActiveProfileId } from "../../../shared/activeProfile.js";
import { IS_TOUCH } from "../../../shared/touch.js";
import { tx as txRaw, useLanguage } from "../../../i18n/index.jsx";
import { isPadOn, nameOf, useControls, withKeys } from "../../../shared/controls.js";
import { usePad } from "./padControl.js";
import { sfx } from "../lib/sound";
import { aimAt, aimGap, aiming, sideShot } from "./heroAim.js";
import { atShore, canFishAt, castDir, REACH } from "./fishSpot.js";
import { BICHOS, pickBicho } from "../lib/bichos.js";
import { ENDING, haulOf, newFishGame, pullLine, stepFishGame } from "../lib/fishGame.js";
import FishWheel, { drawFishWheel } from "./FishWheel.jsx";
import { levelScene, EXTRA_SCENES, landScene, SPRITES, drawSprite, seasonImg, seasonSkin, fitSceneImage, itemSkinPath, loadSkinImage, npcSkinPath, sceneSkinPath, skinUrl, hasSkin } from "../../../shared/skins.js";
import { SEASONS, seasonOf, setSanctuary } from "./Sanctuary.jsx";
import { useMode } from "../../modeState.js";
import { COINS_PER_DIAMOND } from "../../../atualizacao2_0/DiamondHistory.jsx";
import { arcLayout } from "./TouchPad.jsx";
import { addItem, BLOOM_MAX, bloomCount, bloomOpen, pickBlooms, EDIBLE, FRUITS, FRUIT_OF, groveFull, hasFruit, pickGrove, jabuOpen, pickJabu, jabuCount, JABU_TOTAL, appleCount, chestTotal, eatItem, fromChest, pickApple, toChest } from "../lib/garden.js";
import { drawBlooms, drawJabus, JABU_SPOTS, POLE_MAX_ANG, POLE_X, appleSpots, drawApples, drawPole, drawPoleRest, poleMouth } from "./appleTree.js";
import { itemName } from "../../../shared/names.js";
import { isSapling, drinkPotion, treeStage } from "../lib/garden.js";
import { drawPalm, palmWind } from "./palmPose.js";
import { PICKED, drawForest, palmSprite, treeSpriteFor } from "./trees.js";
import { drawWaves, SEA_WATER } from "./beach.js";
import { drawFalls } from "./skyIsle.js";
import { READY, bodyOf, drawAct, eyesShut, newAct, nextAct, stepAct } from "./sellerActs.js";
import { drawBartSmoke } from "./bartHouse.js";
import { drawFly, flyBox, newFly, onFly, stepFly } from "./jabuFly.js";
import { MAX_PLACE_LEVEL, placeCosts, BED_COLS, BED_ROWS, bedsAt, nextPlaceCost, placeLevel, upgradePlace } from "../lib/garden.js";
import { holdArm, movedPoint, playAction, rodPose } from "./heroActions.js";
import { heldDrawing, ROD_TIP } from "./heldItems.jsx";
import { CAN_MAX, removeItem, BAG_SIZE, packSlots, HOT_SIZE, TICKETS_PER_COIN, chestToSlot, tradeTickets } from "../lib/garden.js";
import { PixelIcon, hasPixelIcon } from "./pixelIcons.jsx";
import { buildInterior } from "./houseInterior.js";
import { catchFrog, frogOut, ITEM_CATS, catOf, sortItems, WILD, WILD_PLACES, setWeed, weedOf, SAPLING_OF, APPLE_MAX, homeTime, treeTime, POT_PLACES, humusPot, potTreeIn, BASKET, BASKET_ID, DUNG, DUNG_ID, buyBasket, buyDung, dungAt, growing, hasBasket, loadBasket, spillAt, sowAll, sowBlock, TREE_STAGES, POTS, buyPot, clearPot, harvestPot, placePot, plantPot, takePot, waterPot, HUMUS, HUMUS_ID, HUMUS_MS, buyHumus, humusAt, humusUntil, isStar, plainId, starBonus, BIG_VALUE, isBig, CROPS, CROP_IDS, WEED_IDS, TREE_NAMES, addFish, buySeed, pickFish, priceOf, reapAt, ripeIn, STAGE_AT, STAGES, isWet, sellItem, stageOf, countItem, harvestAt, itemInfo, loadGarden, moveSlot, nextSeed, plantAt, refillCan, saveGarden, sell, thirstyBlock, tickGarden, waterAt, waterBlock } from "../lib/garden.js";
import { RAIN_MODES, WEATHER_TEXT, weatherAt } from "../lib/weather.js";
import { BOMB_ID, potionItem, potionPlain, POTIONS, STAR_MS, activeFx, healOf, hitsWith, perksWith } from "../lib/potions.js";
import { POT_SIZE, drawPot, drawPots, overPot } from "./pots.js";
import { drawWorms } from "./worms.js";
import { isNightNow } from "../lib/night.js";
import { drawFlies, farmFlies, nightFall } from "./nightLight.js";
import { crispScale } from "../../../atualizacao2_0/crispScale.js";
import { heroSize, raceOf } from "../../../atualizacao2_0/HeroModels.js";
import { RING_HEAD, ownLand } from "./clearingScenes.js";
import { previewFile } from "./scenePreview.js";
import { FT, bedIndex, buildFarm, drawBigCrop, drawCrop, drawLevelSign, drawOutsidePlants, drawPuff, puffsInside, puffsOutside, drawSoilState, farmLamps, farmLayout, farmPosts, farmYard, postFoot, farmSolid, farmTree, treeFoot, WELL_BOX, wellArt, isCrate, isFarmSign, isGate, isWell, tileOfIndex } from "./farmWorld.js";
import { art, clearArt } from "./artCache.js";
import { warmOutside, warmPlaces } from "./sceneWarm.js";
import { POST_FOOT, postSprite } from "./lamps.js";
import { windowVars } from "./windowArt.js";
import { BLOOMS } from "./houseTree.js";
import { drawTopBlooms, CANOPY_BOUNDS, CANOPY_SPOTS, CANOPY_W, GRID_CANOPY, buildCanopy, canopySolid, drawStarSky } from "./canopyWorld.js";
import {
  GRID_SHOP,
  SHOP_BOUNDS,
  SHOP_SPOTS,
  VENDOR,
  buildShop,
  buildShopFront,
  shopSolid
} from "./villageWorld.js";
import {
  BOT,
  OUT_VB,
  FAR,
  GRID_IN,
  HOUSE_W,
  SKYLIGHT_X,
  HOUSE_BOUNDS,
  GRID_OUT,
  GROUND,
  IN_W,
  LAKE_SURF,
  LILIES,
  MID,
  OUT_W,
  FAR_PAD,
  PAD,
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
  defaultSolid,
  drawClouds,
  drawFish,
  makeFish,
  updateFish,
  drawLakeFront,
  shopX,
  BENCHES,
  groveFruit, groveSprite,
  groveTrees,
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
const TOP_JUMP = 175; // pulo na vista de cima (horta)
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
const floorOf = (where) => (where === "out" ? OUT_VB : VB);

const ZOOM_MIN = 0.6;
const ZOOM_FAR = 0.25; // ao ar livre e na horta dá para afastar bem mais
const FAR_PLACES = ["out", "farm"];
const SHOP_TOP = 40; // onde começa o teto da loja no desenho
const SHOP_BAR = 142; // pixels da tela ocupados embaixo pela barra de itens e pelas abas
const ZOOM_MAX = 6;
// o padrão no computador é 70% do lado de fora e 100% dentro de casa e na lojinha (o zoom de fora volta ao sair)
const ZOOM_START = IS_TOUCH ? 1 : 0.7;
const ZOOM_ROOM = 1;
const ZOOM_KEY = IS_TOUCH ? "pw-zoom" : "pw-zoom-2";
const JOY_KEY = "pw-joystick-v2"; // no toque: só joystick (o botão mostra/esconde)

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const approach = (v, target, step) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));
const isTyping = (el) => el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
// a janela do Layout abre logo abaixo dos botões do canto (que ficam por cima do cenário), nunca atrás deles
function belowButtons(el) {
  const nav = el && document.querySelector(".top-nav-buttons.tr-desk");
  const box = nav && nav.getBoundingClientRect();
  if (box && box.height) el.style.setProperty("--panel-top", `${Math.round(box.bottom - el.offsetParent.getBoundingClientRect().top)}px`);
}
// o que veio junto com as frutas: uma muda ou um tronco
const luckToast = (r) => [r.sapling, r.trunk].filter(Boolean).map((id) => [id, `+1 ${tx(itemInfo(id).name).toLowerCase()}`]);
const modalOpen = () => document.querySelector(".modal-backdrop, .ui-dialog-backdrop, .pw-win-back");
/** Texto no idioma, com "Num1" e afins trocados pela tecla ou pelo botão do controle de agora. */
const tx = (...a) => withKeys(txRaw(...a));
/** Tecla (ou botão do controle) de uma ação, como a pessoa escolheu. */
const Key = ({ id }) => <kbd>{txRaw(nameOf(id))}</kbd>;
const WalkKeys = ({ all = false }) => (isPadOn() ? <kbd>{txRaw("Analógico")}</kbd> : <>{(all ? ["up", "left", "down", "right"] : ["left", "right"]).map((id) => <Key key={id} id={id} />)}</>);
const MOUSE_REST = 2000; // mouse parado some depois disso
const FLOOR1 = 212; // chão dentro de casa
const FLOOR1_SHOP = FLOOR1 - 18; // o vendedor fica num degrau atrás do balcão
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
// personagens sempre em cima de um pixel inteiro da tela: em meio pixel, o navegador borra o desenho
// (`off` = da posição dele até a beirada do desenho, que é quem precisa cair no pixel inteiro)
const snap = (v, off = 0) => `${(Math.round((v + off) * devicePixelRatio) / devicePixelRatio - off).toFixed(3)}px`;
// beirada esquerda e de cima do desenho, com `size` pixels por quadradinho (veja .h2d-model e .h2d-flip)
const heroEdge = (size, k, left) => [-(left ? 25.5 : 24.5) * size * k, -(0.14 + 55.86 * k) * size];
const KEEP_PLACES = ["out", "in", "farm", "canopy", "shop"];
const INDOORS = ["in", "shop"]; // dentro de casa: luz própria e nada de chuva
// lugar visto de cima (anda nas 4 direções): a horta
const isTop = (w) => w === "farm";
// tamanho do mapa em cada nível e o quadradinho da placa
const topBox = (level) => ({ x: 0, y: 0, w: farmLayout(level).w, h: farmLayout(level).h });
// aviso "aperte para abrir" quando o herói chega perto da placa
const SIGN_SPOTS = new Map();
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
// árvore do pomar carregada, de frente para o herói
const FARM_TREES = new Map();
function treeSpotNear(p, level, G) {
  if (p.where !== "farm" || p.busy) return null;
  const [dx, dy] = FACE[p.fdir] || FACE.down;
  const q = farmTree(Math.floor(p.fx / FT) + dx, Math.floor((p.fy - 4) / FT) + dy, level);
  if (!q || !groveFull(G, q.id, q.type)) return null;
  const key = `${level}:${q.id}`;
  if (!FARM_TREES.has(key)) {
    const [x, y] = treeFoot(q);
    FARM_TREES.set(key, { id: `arvore:${q.id}`, where: "farm", x, y, up: 66, label: FRUITS[FRUIT_OF[q.type]].pick, act: "fruit", tree: q });
  }
  return FARM_TREES.get(key);
}
// que árvore do pomar tem a copa ou o tronco neste ponto do mapa (a da frente ganha)
const orchardAt = (x, y, level) => [...farmLayout(level).trees].sort((a, b) => a.r - b.r).findLast((q) => {
  const [fx, fy] = treeFoot(q);
  const up = fy - y;
  return up >= -3 && up < 108 && Math.abs(x - fx) < (up < 30 ? 14 : 38);
}) || null;
function signSpotNear(p, level, G) {
  const s = farmLayout(level).sign;
  const x = (s.c + 0.5) * FT;
  const y = (s.r + 1) * FT;
  // de frente para a saída o botão sai; de frente para uma planta ele cuida dela
  const [dx, dy] = FACE[p.fdir] || FACE.down;
  const c = Math.floor(p.fx / FT) + dx;
  const r = Math.floor((p.fy - 4) / FT) + dy;
  const out = isGate(c, r, level) || r > farmLayout(level).fence.r1;
  const bed = bedIndex(c, r, level);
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
// quem atende na lojinha: cuida da própria pose, para andar sem redesenhar a tela inteira
// vaso ao alcance de quem está em pé; o texto do aviso segue o que tem nele
const POT_SPOTS = new Map();
const potsAt = (G, where, scene) => (G.pots || []).filter((q) => q.where === where && (!q.scene || q.scene === scene));
// até que distância dá para mexer: [de pé perto, com algo para pôr nele]
const POT_NEAR = { pote: [26, 40], jardineira: [38, 54], [WILD]: [13, 13] };
// o mato plantado no chão neste quadradinho da horta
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
// o que está embaixo do mouse, em (x, y) do mapa: { key, pot } | { key, home } | { key, type, id } (caminho)
function treeUnder(where, x, y, G, art) {
  const now = Date.now();
  if (isTop(where)) {
    const q = orchardAt(x, y, art.farmLv);
    return q && { key: q.id, id: q.id, type: q.type };
  }
  const pot = potsAt(G, where, art.kind).findLast((q) => (q.plant || q.humus > now) && overPot(q, x, y, now));
  if (pot) return { key: `v${pot.id}`, pot: pot.id };
  if (where === "canopy") return y > GROUND + 4 ? { key: "casa", home: true } : null;
  if (where !== "out") return null;
  const q = groveTrees(art.kind).findLast((t) => {
    const img = groveSprite(t, art.season);
    const up = GROUND + 4 - y;
    return up >= 0 && up < img.height - 4 && Math.abs(x - t.x) < img.width * 0.42;
  });
  if (q) return { key: q.id, id: q.id, type: q.type };
  const near = (dx, dy) => (s) => s && Math.abs(s.x - x) < dx && Math.abs(s.y - y) < dy;
  return BLOOMS.some(near(26, 20)) || JABU_SPOTS.some(near(20, 16)) ? { key: "casa", home: true } : null;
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
    ? q.kind === "pote" ? "Guardar o pote" : "Guardar a jardineira"
    : b.set ? "Pegar o mato" : b.crop ? (stageOf(b) === 3 ? "Colher" : "Ver a planta") : hasFruit(b, b.type, now) ? FRUITS[FRUIT_OF[b.type]].pick : "Ver a árvore";
  const key = `${q.id}|${label}`;
  if (!POT_SPOTS.has(key)) POT_SPOTS.set(key, { id: `vaso:${q.id}`, where: q.where, x: q.x, y: q.y, up: q.kind === WILD ? 50 : 66, label, act: "pot", pot: q.id });
  return POT_SPOTS.get(key);
}
const TREE_BLOWS = 4; // golpes para cortar a árvore adulta de um vaso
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
      <HeroView hero={n.hero} cls={n.hero.cls} skinPath={npcSkinPath(n.id)} pose={pose.is} flip={pose.left} noItem={false} />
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
function readPlace() {
  try {
    const v = JSON.parse(localStorage.getItem(PLACE_KEY));
    if (!v || !KEEP_PLACES.includes(v.where)) return null;
    // estava no porão, que não existe mais: fica no andar de cima dele
    if (v.where === "in" && v.y > FLOOR1) return { ...v, y: FLOOR1 };
    // no lado da casa que saiu (era a cozinha)
    if (v.where === "in" && v.x > HOUSE_BOUNDS[1]) return { ...v, x: HOUSE_BOUNDS[1] };
    // guardado antes de o mapa de fora crescer para a esquerda
    return v.where === "out" ? { ...v, x: v.x + (v.w === OUT_W ? 0 : v.w === 3800 ? 700 : 1200) } : v;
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
  santuario: { title: "Santuário", sub: "Sua casa na árvore gigante. Plante na horta, nade no lago, suba até a copa para ver as estrelas e siga o caminho até a lojinha do Seu Bartolomeu." }
};

const readHero = () => normalizeHero(readProfileValue("rpg_hero_v1", getActiveProfileId(), DEFAULT_HERO));

/** Tudo o que dá para usar neste cenário: portas, bancos, árvores… */
export function spotsFor(kind) {
  return [
    ...SPOTS,
    { id: "shopdoor", where: "out", x: shopX(kind), y: GROUND, w: 30, label: tx("Entrar na lojinha"), act: "toShop" },
    ...groveTrees(kind).filter((q) => FRUIT_OF[q.type]).map((q) => ({ id: `arvore:${q.id}`, where: "out", x: q.x, y: GROUND, w: 40, label: FRUITS[FRUIT_OF[q.type]].pick, act: "fruit", tree: q })),
    ...BENCHES[kind].map((x) => ({ id: `banco${x}`, where: "out", x, y: GROUND, w: 34, label: tx("Sentar no banco"), act: "sit" })),
    { id: "applePole", where: "out", x: POLE_X + 6, y: GROUND, w: 36, label: tx("Pegar a vara de colher mangas, flores e jabuticabas"), act: "pole" },
    ...SHOP_SPOTS,
    ...CANOPY_SPOTS
  ];
}

const FACE = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const FARM_REACH = 3; // o mouse alcança até 3 quadradinhos do personagem
// distância do personagem até o meio do quadradinho (justo mesmo parado na divisa)
const farmInReach = (c, r, p) => Math.abs((c + 0.5) * 32 - p.fx) <= (FARM_REACH + 0.6) * 32 && Math.abs((r + 0.5) * 32 - (p.fy - 4)) <= (FARM_REACH + 0.6) * 32;
// barra de itens (roda do mouse ou clique): 5 fixos + a 1ª fileira do inventário
// Num: 1 = interagir · 3 = colocar / usar o item · 4 = esconder a barra · 5 = inventário · 6 = tirar o vaso
// barra de itens = os 9 primeiros espaços da bolsa (ferramentas também são itens)
const HOT_ORDER = Array.from({ length: HOT_SIZE }, (_, i) => i);
const HOT_HIDE = "pw-hot-hide"; // barra de itens escondida
const seedSlotOf = (g) => g.inv.findIndex((s) => s && s.id === "tool:seed");
const HOT_KEY = "pw-hotbar";
const SOAK_WAIT = 0.12; // regador segurado: um toque rápido não mostra a barra…
const SOAK_FILL = 0.38; // …que enche em 0,5 s contando do aperto e rega 4 de uma vez (segundos)
const RUN = 1.5; // toque duplo na direção: corre 1,5x
const DOUBLE_TAP = 300;
// a Fada não pula: segurar o Espaço por 0,5 s enche a barra "voou" e ela sai voando, com 10 batidas de asa (mais com a skill Voo)
const FLY_HOLD = 0.5;
const FLY_UP = 178; // impulso de cada batida
const FLY_GRAVITY = 270; // voando, a gravidade puxa de leve
const FLOAT_FALL = 13; // poção de flutuação: quase parado no ar
const FLY_FALL = 58; // o mais rápido que ela desce
// o que um espaço da bolsa vira na mão
const heldOf = (s, g) => {
  if (!s) return { id: "empty" };
  if (String(s.id).startsWith("tool:")) {
    const t = s.id.slice(5);
    return { id: t };
  }
  // o cesto com adubo dentro tem outro desenho
  return { id: "item", item: s, info: itemInfo(s.id), ...(s.id === BASKET_ID && g.dung > 0 ? { art: `${BASKET_ID}-cheio` } : {}) };
};
const buildMidArt = (kind, season) => art(`mid:${kind}`, `${kind}|${season}`, () => buildMid(kind, season));
const heldAt = (i, g) => heldOf(g.inv[i], g);

// todos os quadradinhos do canteiro onde fica `i`
const bedTiles = (i) => Array.from({ length: BED_COLS * BED_ROWS }, (_, k) => Math.floor(i / (BED_COLS * BED_ROWS)) * BED_COLS * BED_ROWS + k);
// foice: os quadradinhos de terra na área de 3 × 3 em volta de (c, r)
const reapArea = (c, r, level) => [-1, 0, 1].flatMap((dr) => [-1, 0, 1].map((dc) => bedIndex(c + dc, r + dr, level))).filter((i) => i >= 0);

// o que nasce na horta e nos potes (matos também): aqui o Botânico soma com a Coleta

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
  const zoomRef = useRef(clamp(parseFloat(readLS(ZOOM_KEY, String(ZOOM_START))) || ZOOM_START, ZOOM_FAR, ZOOM_MAX));
  const sellerReady = useRef(() => {});
  sellerReady.current = (want) => {
    if (want) actRef.current({ act: "trade" });
    else setBubble({ npc: VENDOR.id, text: tx(READY[sellerAct.current.kind]), until: Date.now() + 3200 });
  };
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
  const [zoomBadge, setZoomBadge] = useState(null);
  const [joy, setJoy] = useState(() => IS_TOUCH && readLS(JOY_KEY, "1") === "1");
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
  const rodHeld = useRef(false); // a vara está presa numa posição da pesca
  const playAct = useCallback((kind) => playAction(heroRef.current, kind), []);
  const [picked, setPicked] = useState(0); // sobe a cada escolha na barra: mostra o nome do item por 1,5 s
  const blasts = useRef([]); // bombas estourando
  const blastRef = useRef(null);
  const shots = useRef([]); // bombas voando
  const lastAttack = useRef(-9);
  // o que as poções estão mudando no personagem
  const perksRef = useRef(null);
  const [fxOn, setFxOn] = useState(""); // poções fazendo efeito agora
  perksRef.current = useMemo(() => perksWith(fxOn.split(" ")), [fxOn]);
  const [chestOpen, setChestOpen] = useState(false);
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
  // barra de itens escondida (Num4); os números e a roda continuam trocando o item
  const [barHidden, setBarHidden] = useState(() => localStorage.getItem(HOT_HIDE) === "1");
  const hideRef = useRef({});
  hideRef.current = {
    flip: (log = true) => {
      sfx.play(barHidden ? "open" : "close");
      if (barHidden) localStorage.removeItem(HOT_HIDE);
      else localStorage.setItem(HOT_HIDE, "1");
      setBarHidden(!barHidden);
      if (!barHidden) say(tx("Barra de itens escondida (Num4 mostra de novo)"));
      if (log) logPot({ bar: true });
    }
  };
  const sellerMove = useRef({}); // passinhos do vendedor atrás do balcão
  const sellerAct = useRef({ kind: null, s: null }); // a cena que ele faz quando você entra (sellerActs.js)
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
  const [bubble, setBubble] = useState(null); // { npc, text }
  const bubbleRef = useRef(null);
  const npcRefs = useRef({});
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
    // a horta mudou (ganhou o pomar): se o lugar guardado agora tem alguma coisa, começa na porteira
    if (sp && sp.where === "farm" && farmSolid(Math.floor(sp.fx / FT), Math.floor((sp.fy - 4) / FT), placeLevel(gardenRef.current, "farm"))) sp.fx = sp.fy = 0;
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
  // a horta cresce com o nível
  const farmLv = placeLevel(garden, "farm");
  const [signOpen, setSignOpen] = useState(false); // placa dos tamanhos da horta
  // a lojinha só é desenhada quando alguém entra nela
  const shopArt = useMemo(() => {
    const shop = () => art("shop", season, () => buildShop(season));
    return {
      get c() { return shop().c; },
      get lights() { return shop().lights; },
      get front() { return art("shopFront", "", buildShopFront); }
    };
  }, [season]);
  // já do lado de fora: adianta a horta, a lojinha e a copa (senão entrar em cada uma travava)
  const ready = Boolean(bases);
  useEffect(() => {
    if (!ready) return undefined;
    let alive = true;
    warmPlaces({ kind, season, farm: farmLv }, () => alive).catch(() => {});
    return () => {
      alive = false;
    };
  }, [ready, kind, season, farmLv, artVer]);
  const roomGrids = useMemo(() => ({ shop: shopSolid(), canopy: canopySolid() }), []);
  const [sitting, setSitting] = useState(false);
  const [gazing, setGazing] = useState(false);
  const gaze = useRef({ k: 0, target: 0 });
  // pesca: idle · charge (medindo a força) · cast · wait · bite (!) · game (minigame)
  const fishing = useRef({ phase: "idle" });
  const seaFish = useRef(null);
  const [fishGame, setFishGame] = useState(null);
  const fishCanvas = useRef(null);
  const fishClock = useRef(null);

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

  // a base (código ou imagem da pasta) é o que aparece no jogo
  useEffect(() => {
    if (skinBases) setLayers({ far: skinBases.far, mid: skinBases.mid, world: skinBases.world, house: skinBases.house, worldLights: skinBases.worldLights, houseLights: skinBases.houseLights, win: skinBases.win });
  }, [skinBases]);

  const grids = useMemo(() => ({ out: defaultSolid("out", kind), in: defaultSolid("in", kind) }), [kind]);
  const spots = useMemo(() => spotsFor(kind), [kind]);

  const artRef = useRef({});
  artRef.current = { layers, kind, season, grids, spots, farmLv, lake: lakeOf(kind), shopArt, roomGrids,
    get farmArt() { return art("farm", `${season}|${farmLv}|${kind}`, () => buildFarm(season, farmLv, kind)); },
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
    const id = setTimeout(() => setHintOn(false), 2200);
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
  const camBox = () => {
    const b = topBox(artRef.current.farmLv);
    return ownLand(artRef.current.kind) ? { ...b, y: b.y - 40, h: b.h + 40 } : b;
  };
  // até onde a câmera vai de cada lado: do lado de fora, um pouco além de onde dá para andar
  const sidesOf = (where) => {
    if (where !== "out") return [0, where === "canopy" ? CANOPY_W : where === "in" ? HOUSE_W : IN_W];
    const [a, b] = SCENES[artRef.current.kind].bounds;
    return [a - 120, b + 120];
  };
  const camBase = (p, v) => {
    const { cw, ch } = v;
    if (isTop(p.where)) {
      const { x, y, w: MW, h: MH } = camBox();
      const cam = MW <= cw ? x + (MW - cw) / 2 : clamp(p.fx - cw / 2, x, x + MW - cw);
      const camY = MH <= ch ? y + (MH - ch) / 2 : clamp(p.fy - 24 - ch / 2, y, y + MH - ch);
      return { cam, top: -camY };
    }
    const [x0, x1] = sidesOf(p.where);
    const inShop = p.where === "shop";
    // na loja a câmera olha para o meio dela, puxando só um pouco para o lado do personagem
    const look = inShop ? IN_W / 2 + (p.x - IN_W / 2) * 0.35 : p.x;
    const cam = x1 - x0 <= cw ? (x0 + x1 - cw) / 2 : clamp(look - cw / 2, x0, x1 - cw);
    // na ilha voadora a câmera desce um pouco, para aparecer a rocha por baixo
    const isle = artRef.current.kind === "ilha";
    // até onde os pés podem descer na tela: em cima dos controles do celular e, dentro de casa, da barra de itens
    const feet = v.barTop ? v.barTop / v.s : p.where === "in" && !IS_TOUCH ? ch - SHOP_BAR / v.s : Infinity;
    let top = ch >= VH ? Math.round((ch - VH) * 0.62) : Math.round(ch * 0.62 - p.y);
    if (isle && p.where === "out") top -= 46;
    // na loja, do teto ao chão bem no meio do espaço em cima da barra de itens
    if (inShop && !IS_TOUCH) top = Math.round((ch - SHOP_BAR / v.s - (SHOP_TOP + FLOOR1 + 8)) / 2);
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
      const { x, y, w: MW, h: MH } = camBox();
      return {
        cam: MW <= cw ? x + (MW - cw) / 2 : clamp(cam, x - 40, x + MW - cw + 40),
        top: -(MH <= ch ? y + (MH - ch) / 2 : clamp(camY, y - 40, y + MH - ch + 40))
      };
    }
    const [x0, x1] = sidesOf(p.where);
    return {
      cam: x1 - x0 <= cw ? (x0 + x1 - cw) / 2 : clamp(cam, x0, x1 - cw),
      top: clamp(top, Math.min(ch - floorOf(p.where), v.barTop ? Math.round(v.barTop / v.s - (p.where === "in" ? Math.max(212, p.y) : 212)) : 0, 0), PAD)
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
      // o mais longe que o lugar aguenta: até caber da copa ao fim da terra (no celular, como sempre; dentro de casa, até ela encher a largura da tela)
      const place = st.current.where;
      // dentro de casa e na lojinha começa sempre no padrão; ao sair, volta o zoom de fora
      const room = !IS_TOUCH && INDOORS.includes(place);
      if (room && !view.current.outZoom) {
        view.current.outZoom = zoomRef.current;
        zoomRef.current = ZOOM_ROOM;
      } else if (!room && view.current.outZoom) {
        zoomRef.current = view.current.outZoom;
        view.current.outZoom = 0;
      }
      const far = r.width >= 768 && FAR_PLACES.includes(place);
      const least = far ? clamp(Math.max(r.width / 1500, r.height / 780) / base, ZOOM_FAR, ZOOM_MIN) : place === "in" && r.width >= 768 ? ZOOM_MIN : place === "shop" && !IS_TOUCH ? clamp(Math.min(r.width / IN_W, (r.height - SHOP_BAR) / (FLOOR1 + 8 - SHOP_TOP)) / base, ZOOM_MIN, ZOOM_ROOM) : ZOOM_MIN;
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
    if (!view.current.outZoom) writeLS(ZOOM_KEY, String(next.toFixed(2)));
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

  // poção de sorte: às vezes vem 1 a mais do que foi colhido (devolve os avisos)
  const extraOf = useCallback((id, chance = perksRef.current.extra, why = "extra") => (id && Math.random() < chance && updateGarden((g) => addItem(g, id, 1)).ok ? [[id, `+1 ${tx(itemInfo(id).name)} (${tx(why)})`]] : []), [updateGarden]);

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
    transition((q, list) => {
      const t = list.find((s) => s.id === "garden");
      q.where = "out";
      q.x = t.x;
      q.y = t.y;
      q.face = 1;
    });
  }, [transition]);

  // placa do nível: mostra os tamanhos e o preço
  const openSignRef = useRef(() => {});
  openSignRef.current = () => {
    if (st.current.busy) return;
    keys.current.clear();
    sfx.play("open");
    setSignOpen(true);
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
  const pickTreeRef = useRef(() => {});
  // colhe as frutas (ou florzinhas) sem derrubar a árvore
  pickTreeRef.current = ({ type, id }) => {
    const r = updateGarden((g) => pickGrove(g, id, type));
    if (!r.ok) return say(tx(r.msg || "Inventário cheio"));
    sfx.play("pick");
    playAct("grab");
    sayItem([r.fruit, `+${r.n} ${tx(FRUITS[r.fruit].many)}`], ...luckToast(r), ...extraOf(r.fruit));
  };
  const farmUse = useCallback(
    (toolId, c, r) => {
      const lv = placeLevel(gardenRef.current, "farm");
      if (isFarmSign(c, r, lv)) return openSignRef.current();
      if (isCrate(c, r, lv)) return crateRef.current.flip();
      const idx = bedIndex(c, r, lv);
      const tree = farmTree(c, r, lv);
      if (tree) return pickTreeRef.current(tree);
      if ((toolId === "hand" || toolId === "scythe") && heldApi.current.topWeed(c, r)) return;
      if (toolId === "hand") {
        if (isGate(c, r, lv) || r > farmLayout(lv).fence.r1) return leaveFarm();
        if (idx >= 0) {
          const res = updateGarden((g) => harvestAt(g, idx));
          if (res.ok) {
            playAct("grab");
            sfx.play(res.big ? "catch" : "pop");
            if (res.set) return heldApi.current.tookWeed(res.id, { tile: idx });
            sayItem([res.id, `+${res.n} ${tx(itemInfo(plainId(res.id)).name)}${res.double ? ` · ${tx("o húmus dobrou!")}` : ""}`], ...extraOf(res.id));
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
        const res = updateGarden((g) => plantAt(g, idx));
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
        return sayItem(...res.got.map(([id, n]) => [id, `+${n} ${tx(itemInfo(id).name)}`]), ...res.grown.flatMap(([id]) => extraOf(id)));
      }
      if (toolId === "can") {
        if (isWell(c, r, lv)) {
          updateGarden((g) => ({ g: refillCan(g), ok: true }));
          playAct("dip");
          sfx.play("splash");
          return sayItem(["can", tx("Regador cheio!")]);
        }
        if (idx < 0) return say(tx("Regue a terra dos canteiros (ou encha no poço)"));
        const res = updateGarden((g) => waterAt(g, idx, seasonRef.current));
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
      const done = updateGarden((g) => sowAll(h.seed ? { ...g, seed: h.seed } : g, block));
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
      sayItem(["can", tx("Regou tudo de uma vez!")]);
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

  const flyer = useRef(null); // o Jabu que passa ao fundo
  if (!flyer.current) flyer.current = newFly();
  const flyHit = useRef(() => false);
  flyHit.current = (x, y) => {
    const v = view.current;
    const r = wrapRef.current.getBoundingClientRect();
    return st.current.where === "out" && gaze.current.k < 0.02 && onFly(flyer.current, v.cam, (x - r.left) / v.s, (y - r.top) / v.s - v.top);
  };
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
        // clique sem arrastar na horta: usa a ferramenta no quadradinho
        const soaked = soak.current && soak.current.done;
        soak.current = null;
        if (!drag.moved && !soaked && isTop(st.current.where)) {
          const v = view.current;
          const r = wrap.getBoundingClientRect();
          const wx = v.cam + (e.clientX - r.left) / v.s;
          const wy = (e.clientY - r.top) / v.s - v.top;
          // clicou na copa de uma árvore do pomar: vale o quadradinho do tronco
          const tree = orchardAt(wx, wy, placeLevel(gardenRef.current, "farm"));
          const c = tree ? tree.c : Math.floor(wx / FT);
          const row = tree ? tree.r : Math.floor(wy / FT);
          const p = st.current;
          const pc = Math.floor(p.fx / FT);
          const pr = Math.floor((p.fy - 4) / FT);
          // a placa abre de qualquer distância
          if (isFarmSign(c, row, placeLevel(gardenRef.current, "farm"))) openSignRef.current();
          else if (p.where === "farm" && isCrate(c, row, placeLevel(gardenRef.current, "farm"))) crateRef.current.flip();
          else if (farmInReach(c, row, p) || (heldApi.current.held().tool === "weed" && heldApi.current.topPlace(c, row).at)) {
            if (c !== pc || row !== pr) p.fdir = Math.abs(c - pc) >= Math.abs(row - pr) ? (c > pc ? "right" : "left") : row > pr ? "down" : "up";
            if (p.fdir === "left") p.face = -1;
            if (p.fdir === "right") p.face = 1;
            farmToolRef.current(c, row);
          } else say(tx("Chegue mais perto"));
        }
        // clique no Jabu que está passando ao fundo: ele deixa um recado
        const jabu = !drag.moved && e.type === "pointerup" && flyHit.current(e.clientX, e.clientY);
        if (jabu) {
          sfx.play("pop");
          setBubble({ npc: "jabu", text: "Jogue Jabuia!", until: Date.now() + 5200 });
        }
        // vaso na mão, fora da horta: o clique põe no lugar da prévia
        else if (!drag.moved && e.type === "pointerup" && !isTop(st.current.where) && ["decor", "weed"].includes(heldApi.current.held().tool)) {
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
    if (it && weedOf(it.id)) say(tx(isTop(st.current.where) ? "Clique num quadradinho de terra para plantar (ou aperte Num1)" : "Clique no chão de terra, num pote ou numa jardineira para plantar (ou aperte Num1)"));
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
          const r = updateGarden((g) => (b ? harvestPot(g, q.id) : takePot(g, q.id)));
          if (!r.ok) return say(tx(r.msg || "Inventário cheio"));
          playAct("grab");
          sfx.play("pop");
          if (r.set) return heldApi.current.tookWeed(r.id, placeOfPot(q));
          if (!b) {
            potLog.current = { past: [...potLog.current.past, { put: false, pot: q }], next: [] };
            return sayItem([r.item, tx("Guardado na mochila")]);
          }
          sayItem([r.id || r.fruit, `+${r.n} ${tx(r.id ? itemInfo(r.id).name : FRUITS[plainId(r.fruit)].many)}${r.double ? ` · ${tx("o húmus dobrou!")}` : ""}`], ...luckToast(r), ...extraOf(r.id || r.fruit));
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
          sayItem([r.fruit, `+${r.n} ${tx(FRUITS[r.fruit].many)}`], ...luckToast(r), ...extraOf(r.fruit));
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
        case "fruit":
          pickTreeRef.current(s.tree);
          break;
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
            q.where = "out";
            q.x = shopX(artRef.current.kind);
            q.y = GROUND;
            q.face = 1;
          });
          break;
        case "trade":
          sfx.play("open");
          keys.current.clear();
          // ocupado com a cena dele: vê você na hora e atende assim que voltar para o balcão
          if (sellerAct.current.s && sellerAct.current.s.mode !== "sell") {
            sellerAct.current.s.seen = true;
            sellerAct.current.want = true;
            break;
          }
          setBubble({ npc: VENDOR.id, text: VENDOR.lines[Math.floor(Math.random() * VENDOR.lines.length)], until: Date.now() + 3200 });
          setShopOpen(true);
          break;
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
    // no trapiche tem água dos dois lados: joga para onde está olhando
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
    const h = heldAt(hotRef.current, gardenRef.current);
    if (h.id === "item" && h.info.kind === "seed") return { ...h, tool: "seed", seed: h.info.crop.id };
    if (h.id === "item" && h.item.id === HUMUS_ID) return { ...h, tool: "humus" };
    if (h.id === "item" && (h.info.kind === "dung" || h.info.kind === "basket")) return { ...h, tool: h.info.kind };
    if (h.id === "item" && h.info.kind === "decor") return { ...h, tool: "decor" };
    if (h.id === "item" && weedOf(h.item.id)) return { ...h, tool: "weed" };
    if (h.id === "empty") return { ...h, tool: "hand" };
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
  blastRef.current = (q) => {
    blasts.current.push({ x: q.x, y: q.y, t0: performance.now() / 1000, where: q.where });
    sfx.play("boom");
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
  // onde um mato da mão iria neste quadradinho da horta: { at } ou { msg }
  const topPlace = (c, r) => {
    const G = gardenRef.current;
    const lv = placeLevel(G, "farm");
    const at = { where: "farm", x: (c + 0.5) * FT, y: (r + 1) * FT };
    const tile = bedIndex(c, r, lv);
    if (tile >= 0) return G.tiles[tile] ? { msg: "Já tem planta aqui" } : { at: { tile } };
    return farmSolid(c, r, lv) || isFarmSign(c, r, lv) || isWell(c, r, lv) || r >= farmLayout(lv).fence.r1 ? { msg: "Aqui não dá para plantar" } : { at };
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
    if (spot.msg) return bedIndex(c, r, placeLevel(gardenRef.current, "farm")) >= 0 ? false : (say(tx(spot.msg)), true);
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
    if (!at) return p.busy || p.climb || p.swim || p.sitting || p.air ? undefined : say(tx("Aqui não tem terra: ponha o mato num pote ou numa jardineira"));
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
    if (q.kind === WILD && h.tool !== "scythe") return false;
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
      const r = updateGarden((g) => plantPot(g, q.id, sapling));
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
      if (done(updateGarden((g) => waterPot(g, q.id)), "water", "water")) sayItem(["can", tx(b.type ? (FRUIT_OF[b.type] ? "Árvore regada: frutas e flores 1,5x mais rápido por 12 horas" : "Árvore regada: cresce 1,5x mais rápido por 12 horas") : "Terra molhada: cresce 2x mais rápido por 30 minutos")]);
      return true;
    }
    if (h.tool === "scythe" && b) {
      if (b.type && treeStage(b) === 3) return say(tx("Aperte Num6 para cortar a árvore")), true;
      swing("slash");
      const r = updateGarden((g) => clearPot(g, q.id));
      if (!r.ok) return say(tx(r.msg || "Inventário cheio")), true;
      sfx.play("pop");
      if (r.set) return tookWeed(r.id, placeOfPot(q)), true;
      if (r.wood) sayItem([r.item, `+${r.wood} ${tx(itemInfo(r.item).name).toLowerCase()}`], ...(r.muda ? [[r.sapling, `+${r.muda} ${tx(r.muda > 1 ? "mudas" : "muda")}`]] : []), ...(r.fruits ? [[r.fruit, `+${r.fruits} ${tx(FRUITS[plainId(r.fruit)].many)}`]] : []));
      else if (r.back) sayItem([r.back, tx("Voltou para a mochila")]);
      else if (r.id) sayItem([r.id, `+${r.n} ${tx(itemInfo(r.id).name)}`], ...extraOf(r.id));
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
    if (last.list || last.bar) {
      potLog.current = redo ? { past: [...L.past, last], next: from.slice(0, -1) } : { past: from.slice(0, -1), next: [...L.next, last] };
      (last.bar ? hideRef : crateRef).current.flip(false);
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
      const [grid, G] = p.where === "out" ? [artRef.current.grids.out, GRID_OUT]  : p.where === "in" ? [artRef.current.grids.in, GRID_IN] : [artRef.current.roomGrids[p.where], GRID_CANOPY];
      // os matos vão em qualquer ponto da tela; os vasos, só perto do personagem
      const far = kind === WILD ? 1e4 : POT_REACH;
      const x = Math.round(clamp(v.cam + M.sx / v.s, p.x - far, p.x + far));
      const my = clamp(M.sy / v.s - v.top, p.y - far * 0.8, p.y + far * 0.8);
      const y = floorUnder(grid, G, x, my, half);
      if (y === null) msg = kind === WILD ? "Aqui não tem terra: ponha o mato num pote ou numa jardineira" : "Aqui não tem chão para o vaso";
      at = { x, y: y === null ? Math.round(my) : y };
    } else if (p.air) return null;
    const L = p.where === "out" ? artRef.current.lake : null;
    // matos: só na terra, nada de tábuas e andares
    if (!msg && kind === WILD && at.y !== GROUND) msg = "Aqui não tem terra: ponha o mato num pote ou numa jardineira";
    if (!msg && L && at.x > L.x0 - 8 && at.x < L.x1 + 8 && at.y > GROUND - 30) msg = kind === WILD ? "Na água não: plante na terra firme" : "Na água não: ponha os vasos na terra firme";
    // mato não atrapalha a passagem: pode ficar na frente de portas e placas
    const spot = kind !== WILD && artRef.current.spots.some((q) => q.where === p.where && Math.abs(q.y - at.y) < 8 && Math.abs(q.x - at.x) < q.w / 2 + half);
    if (!msg && spot) msg = "Aqui atrapalha a passagem: ponha um pouco para o lado";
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
    if (isTop(p.where)) return say(tx("Ponha os vasos na casa, no topo da copa ou no caminho de fora"));
    const at = potAim(kind);
    if (!at) return p.air ? undefined : say(tx("Aqui não dá para pôr vasos"));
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
  const potHits = useRef({}); // golpes em cada árvore de vaso
  const smash = () => {
    if (fishing.current.phase !== "idle") return;
    const p = st.current;
    const q = potNear(p, gardenRef.current, artRef.current.kind);
    if (!q) return say(tx("Chegue perto de um pote ou de uma jardineira para destruir"));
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
      // árvore adulta: cai depois de alguns golpes
      const key = `vaso:${q.id}`;
      const n = (potHits.current[key] || 0) + 1;
      potHits.current[key] = n;
      if (n < hitsWith(TREE_BLOWS, perksRef.current)) return sfx.play("chop");
      delete potHits.current[key];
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
    const p = st.current;
    const farm = isTop(p.where);
    if (farm && phase === "down") {
      const tgt = farmTarget();
      if (isFarmSign(tgt.c, tgt.r, placeLevel(gardenRef.current, "farm"))) return openSignRef.current();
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
    if (h.tool === "rod") {
      if (farm) return phase === "down" && say(tx("Pesque perto da água"));
      return phase === "down" ? fishPress() : fishRelease();
    }
    if (phase !== "down") return;
    if (h.id === "item" && h.item.id === BOMB_ID) return throwBomb();
    if (h.tool === "decor") return putPot(h.info.pot);
    const pot = potToPlant(h, p, gardenRef.current, artRef.current.kind) || potNear(p, gardenRef.current, artRef.current.kind);
    if (pot && tendPot(h, pot)) return;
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
        return sayItem(["can", tx("Regador cheio!")]);
      }
      playAct("water");
      return say(tx("Regue as plantas na horta (ou encha o regador na beira do lago)"));
    } else if (h.tool === "seed") return say(tx("Plante na horta ou num pote"));
    else if (h.tool === "dung") return say(tx("Use o esterco de frente para uma planta ou muda que está crescendo"));
    else if (h.tool === "scythe") {
      swing("slash");
      return say(tx("A foice colhe as plantas e os matos da horta"));
    }
    else if (h.tool === "hand") return say(tx("Mão vazia: escolha um item (1 a 9, roda do mouse ou a barra)"));
    if (h.id === "item") return say(tx("Isso não dá para usar aqui: venda na lojinha do Seu Bartolomeu"));
    if (h.id === "empty") say(tx("Espaço vazio na barra"));
  };
  // cesto de adubo na mão: perto das plantas e mudas que crescem, derrama e cada uma cresce uma fase por segundo
  const spillT = useRef({ drip: 0, grow: 0, fed: {} }); // fed = quando cada lugar recebeu adubo pela última vez
  const spill = () => {
    const G = gardenRef.current;
    const p = st.current;
    if (!(G.dung > 0) || p.busy || p.climb || modalOpen()) return;
    if (toolOfHeld().tool !== "basket") return;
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
    } else {
      const q = potGrowing(p, G, artRef.current.kind);
      if (q) list = [[{ pot: q.id }, q.x, q.y - 26, q.kind === "pote" ? 26 : 46]];
    }
    if (!near && !list.length) return;
    const side = p.face || 1;
    glints.current.push({ x: x + side * 10 + (Math.random() - 0.5) * 8, y: y - 13, vx: side * 6 + (Math.random() - 0.5) * 18, vy: -8 - Math.random() * 14, t0: now, col: Math.random() < 0.5 ? "#5a3719" : "#7d5228" });
    if (Math.random() < 0.6) glints.current.push({ x: x + side * 10 + (Math.random() - 0.5) * 20, y: y - 10 - Math.random() * 14, vx: (Math.random() - 0.5) * 12, vy: -14, t0: now, star: true, col: Math.random() < 0.6 ? "#ffe66b" : "#b9f28a" });
    const placeOf = (a) => a.pot || `q${isBig(G.tiles[a.tile]) ? G.tiles[a.tile].big : a.tile}`;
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
  heldApi.current = { smash, use: useItem, aim: potAim, weedAim, plantWeed, topWeed, topPlace, tookWeed, spill, held: toolOfHeld, planting: () => potToPlant(toolOfHeld(), st.current, gardenRef.current, artRef.current.kind) };
  const returnPole = () => {
    pole.current.held = false;
    setPoleHeld(false);
    sfx.play("branch");
    say(tx("Vara guardada"));
  };

  const UPISH = ["up", "ride", "enter", "exit", "deckIn", "deckOut", "farm", "toCanopy", "toShop", "fromShop"];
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
    if (s && s.act === "down") {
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
      else if (nearSign) openSignRef.current();
      else if (s && s.act === "leaveTop") leaveFarm();
      else farmKeyRef.current("hand");
    }
    else if (pole.current.held && (!s || s.act === "pole")) returnPole();
    else if (s) actRef.current(s);
    else if (heldApi.current.held().tool === "weed") heldApi.current.plantWeed();
  };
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
      if (raw === "+" || raw === "=" || raw === "-" || code === "NumpadAdd" || code === "NumpadSubtract" || num === "0") {
        stop();
        setZoom(num === "0" ? (view.current.outZoom ? ZOOM_ROOM : ZOOM_START) : zoomRef.current * (raw === "-" || code === "NumpadSubtract" ? 1 / 1.25 : 1.25));
        return;
      }
      if (dg) {
        stop();
        // o 3 de cima do teclado também planta, de frente para um vaso vazio
        if (!e.repeat && dg[1] === "3" && heldApi.current.planting()) heldApi.current.use("down");
        else if (!e.repeat && dg[1] !== "0") hotPickRef.current(+dg[1] - 1);
        return;
      }
      // Num 4: esconde e mostra a barra de itens
      if (num === "4") {
        stop();
        if (!e.repeat) hideRef.current.flip();
        return;
      }
      // Num 6: destrói o vaso que está perto
      if (num === "6") {
        stop();
        if (!e.repeat) heldApi.current.smash();
        return;
      }
      const fishPhase = fishing.current.phase;
      // Num 3: usa o item da mão (com a vara: lança e fisga)
      if (num === "3") {
        stop();
        if (!e.repeat) {
          heldApi.current.use("down");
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
      if (num === "5") {
        stop();
        if (!e.repeat) {
          keys.current.clear();
          sfx.play("open");
          setInvOpen(true);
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
        if (raw === "q" || raw === "tab") {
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
      // sentado: A e D só viram para o lado
      if (k && st.current.sitting) {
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
      if (num === "3") heldApi.current.use("up");
      if (isTop(st.current.where)) {
        if (isJumpKey(e) && st.current.vz > 0 && !st.current.glide) st.current.vz *= CUT_JUMP;
      } else if ((isJumpKey(e) || raw === "w" || raw === "arrowup") && st.current.vy < 0 && !st.current.swim && !st.current.leap && !st.current.glide) st.current.vy *= CUT_JUMP;
    };
    const clear = () => {
      keys.current.clear();
      soak.current = null;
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
      setPanel((v) => !v);
    };
    window.addEventListener("orbe-sanctuary-layout", toggle);
    return () => window.removeEventListener("orbe-sanctuary-layout", toggle);
  }, []);
  useEffect(() => {
    if (!panel) return undefined;
    const onKey = (e) => {
      if (e.key !== "Escape" || modalOpen()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setPanel(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [panel]);

  /* ---------- laço do jogo ---------- */
  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const gridOf = (p) =>
      p.where === "out"
        ? [artRef.current.grids.out, GRID_OUT]
        : p.where === "shop"
          ? [artRef.current.roomGrids.shop, GRID_SHOP]
          : p.where === "canopy"
            ? [artRef.current.roomGrids.canopy, GRID_CANOPY]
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
          if (grid[r * G.cols + c]) return true;
        }
      }
      return false;
    };
    const isFairy = () => raceOf(heroClsRef.current) === "fairy";
    // voo da Fada: no chão, segurar o Espaço enche a barra e ela decola; no ar, cada clique é uma batida de asas.
    // Sem voar ela não pula, e toda descida é planando
    const updateFly = (p, dt, onGround) => {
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
    const boundsOf = (p) => (p.where === "out" ? SCENES[artRef.current.kind].bounds : p.where === "shop" ? SHOP_BOUNDS : p.where === "canopy" ? CANOPY_BOUNDS : HOUSE_BOUNDS);

    // horta (vista de cima): anda nas 4 direções e bate na cerca, no poço...
    const farmHits = (x, y) => {
      const pts = [
        [x - FOOT, y - 8],
        [x + FOOT, y - 8],
        [x - FOOT, y - 1],
        [x + FOOT, y - 1]
      ];
      const level = placeLevel(gardenRef.current, "farm");
      return pts.some(([px0, py0]) => farmSolid(Math.floor(px0 / FT), Math.floor(py0 / FT), level));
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
        const { start } = farmL;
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
      if (p.fy > farmL.exitY) leaveFarmRef.current();
    };

    const update = (dt) => {
      const p = st.current;
      if (modalOpen()) keys.current.clear();
      updateFishing(dt);
      // saiu do campo (casa, horta, lojinha...): a vara volta para o lugar
      if (pole.current.held && p.where !== "out") {
        pole.current.held = false;
        setPoleHeld(false);
      }
      if (isTop(p.where)) return updateFarm(dt);
      p.z = 0;
      p.vz = 0;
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
      const [a, b] = boundsOf(p);
      if (p.x < a || p.x > b) {
        p.x = clamp(p.x, a, b);
        p.vx = 0;
      }

      // pulo, nado e gravidade
      const grounded = boxHits(p, p.x, p.y + 0.5);
      updateFly(p, dt, grounded);
      if (flap(p)) {
        p.vy = -FLY_UP * perksRef.current.leap;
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
        sfx.play("jump");
      }
      if (!grounded || p.vy < 0) {
        if (p.glide) p.vy = Math.min(FLY_FALL, p.vy + FLY_GRAVITY * dt);
        else if (!p.swim) p.vy += GRAVITY * (p.vy > 0 ? FALL_MULT : 1) * dt;
        if (!p.swim && !p.leap && floats(p)) p.vy = Math.min(FLOAT_FALL, p.vy);
        const dy = p.vy * dt;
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
        // o céu tem teto: até onde a câmera alcança
        const sky = p.where === "in" ? -Infinity : 60 - PAD;
        if (p.glide && p.y < sky) {
          p.y = sky;
          p.vy = Math.max(0, p.vy);
        }
      } else p.vy = 0;
      p.air = !boxHits(p, p.x, p.y + 0.5);
      // caiu do mundo: volta para a porta
      if (p.y > floorOf(p.where) + 60) {
        const door = artRef.current.spots.find((s) => s.id === ({ out: "door", shop: "shopexit" }[p.where] || "exit"));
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
          sayItem([r.fruit, `${tx("Colheu florzinha de ipê!")} (${bloomCount(r.g)} ${tx("na árvore")})`], ...luckToast(r), ...extraOf(r.fruit));
        }
      }
      // jabuticabas do tronco: vem o cacho inteiro
      const bunch = JABU_SPOTS.findIndex((s, i) => Math.hypot(s.x - mx, s.y - my) < 12 && jabuOpen(g, i));
      if (bunch >= 0) {
        const r = updateGarden((g2) => pickJabu(g2, bunch));
        if (r.ok) {
          sfx.play("pick");
          P.apple = performance.now() / 1000;
          P.got = "berry";
          sayItem([r.fruit, `+${r.n} ${tx(FRUITS[r.fruit].many)} (${jabuCount(r.g)} ${tx("na árvore")})`], ...luckToast(r), ...extraOf(r.fruit));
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
          sayItem(["food:manga", `${tx("Pegou uma manga!")} (${appleCount(r.g)} ${tx("na árvore")})`], ...luckToast(r), ...extraOf("food:manga"));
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
      const outdoor = p.where === "out" || p.where === "farm";
      const farm = isTop(p.where);
      const { ch } = view.current;
      const max = W.rain ? 420 : 90;
      if (outdoor && list.length < max) {
        if (W.snow && Math.random() < dt * 34) list.push({ type: "snow", x: cam + Math.random() * cw, y: farm ? -view.current.top - 4 : -4 - Math.random() * PAD, vx: -4 + Math.random() * 8, vy: 14 + Math.random() * 12, ph: Math.random() * 6 });
        if (W.rain) {
          for (let k2 = 0; k2 < 7; k2++) {
            list.push({ type: "rain", x: cam + Math.random() * (cw + 60), y: -view.current.top - Math.random() * 30, vx: -50, vy: 300 + Math.random() * 60, ph: 0, life: farm ? ch / 300 + 0.3 : undefined });
          }
        }
        if (W.wind && Math.random() < dt * 9) {
          // vento de folhas atravessando a tela
          list.push({ type: "wind", x: cam - 10, y: (farm ? -view.current.top : 0) + Math.random() * (farm ? ch : 190), vx: 70 + Math.random() * 50, vy: 6 + Math.random() * 10, ph: Math.random() * 6, c: Math.random() < 0.5 ? 2 : 3, life: (cw + 40) / 80 });
        } else if (!farm && (se === "outono" || se === "primavera") && Math.random() < dt * (se === "outono" ? 1.2 : 2.5)) {
          list.push({ type: se === "outono" ? "leaf" : "petal", x: TX - 420 + Math.random() * 840, y: 30 + Math.random() * 50, vx: -6 + Math.random() * 4, vy: 10 + Math.random() * 8, ph: Math.random() * 6, c: Math.random() < 0.5 ? 2 : 3 });
        }
        // sementinhas saindo dos dentes-de-leão prontos e viajando pelo mapa
        if (!W.rain && Math.random() < dt * 2.2 && list.filter((q) => q.type === "puff").length < 26) {
          const beds = p.where === "farm" ? puffsInside : p.where === "out" ? puffsOutside : null;
          const from = [...(beds ? beds(gardenRef.current.tiles, artRef.current.farmLv) : []), ...puffsPlaced(p.where, k, cam, cw)];
          const at = from[Math.floor(Math.random() * from.length)];
          const dir = Math.floor(Date.now() / 40000) % 2 ? 1 : -1; // a brisa muda de lado
          const way = Math.random() * 6.28; // vista de cima: espalha para todos os lados
          if (at) list.push({ type: "puff", where: p.where, x: at[0], y: at[1], ...(farm && !W.wind ? { vx: Math.cos(way) * 20, vy: Math.sin(way) * 20 } : { vx: dir * (W.wind ? 46 : 14 + Math.random() * 16), vy: -4 - Math.random() * 6 }), ph: Math.random() * 6, turn: Math.random() * 6.28, spin: (Math.random() - 0.5) * 0.7, life: 16 + Math.random() * 12 });
        }
        // florzinhas dos ipês carregados ao vento: 3 vezes menos que as sementinhas
        if (p.where === "out" && !W.rain && Math.random() < dt * 0.73 && list.filter((q) => q.type === "bloom").length < 9) {
          const G = gardenRef.current;
          const from = groveTrees(k).filter((q) => q.type.startsWith("ipe") && q.x > cam - 90 && q.x < cam + cw + 90 && groveFull(G, q.id, q.type)).map((q) => [q.x, GROUND - (q.big ? 95 : 70), q.type]).concat(BLOOMS.filter((s, i) => s && i % 12 === 0 && s.x > cam && s.x < cam + cw && bloomOpen(G, i)).map((s) => [s.x, s.y, "ipe"]));
          const at = from[Math.floor(Math.random() * from.length)];
          const dir = Math.floor(Date.now() / 40000) % 2 ? 1 : -1;
          if (at) list.push({ type: "bloom", where: p.where, x: at[0] + (Math.random() - 0.5) * 60, y: at[1] + (Math.random() - 0.5) * 30, vx: dir * (W.wind ? 40 : 10 + Math.random() * 14), vy: 5 + Math.random() * 5, ph: Math.random() * 6, c: at[2] === "ipe" ? ["#ffd93d", "#c2670c"] : ["#b48cf0", "#ffe9a8"], life: 12 + Math.random() * 8 });
        }
        if (!farm && isNight && !W.snow && !W.rain && list.filter((q) => q.type === "fly").length < 14 && Math.random() < dt * 4) {
          list.push({ type: "fly", x: cam + Math.random() * cw, y: 120 + Math.random() * 70, vx: 0, vy: 0, ph: Math.random() * 6, life: 8 + Math.random() * 6 });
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
          if (q.where === "out") q.y = Math.min(q.y, GROUND - 5);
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
          // só pula para uma folha perto; sozinho numa folha longe das outras, fica onde está
          const near = LILIES.map((_, i) => i).filter((i) => i !== f.pad && Math.abs(lilyX(L, i) - f.x) < 110);
          if (!near.length) {
            f.next = t + 10;
            return f;
          }
          const to = near[Math.floor(Math.random() * near.length)];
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
        renderFarm(g, gf, cam, top, t, isNight);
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
        const outdoor = out || where0 === "canopy";
        if (outdoor) {
          drawSky(g, cw, isNight, t, VH + top);
          // embaixo do céu vem a terra; na ilha voadora, mais céu
          rect(g, 0, VH + top, cw, Math.max(0, ch - VH - top), artRef.current.kind === "ilha" && where0 !== "canopy" ? (isNight ? "#304476" : "#dcf4fe") : "#5e3a1d");
        } else rect(g, 0, 0, cw, ch, "#24150a");
        g.save();
        g.translate(0, top);
        // vasos com plantas e árvores: atrás do personagem
        const potsHere = () => drawPots(g, potsAt(gardenRef.current, where0, artRef.current.kind), where0, ox, cw, artRef.current.season, t, Date.now());
        const raining = weatherRef.current.rain;
        if (L && out) {
          drawClouds(g, cw, cam, isNight, t, top);
          if (L.far) g.drawImage(L.far, Math.round(-900 - cam * FAR), -FAR_PAD);
          // o Jabu passa entre o fundo de longe e as árvores de trás
          stepFly(flyer.current, t, cam, cw, bubbleRef.current?.npc === "jabu");
          drawFly(g, flyer.current, t, cam, cw);
          if (L.mid) g.drawImage(L.mid, Math.round(-900 - cam * MID), -PAD);
          { const bx = shopX(artRef.current.kind) + ox; if (bx > -120 && bx < cw + 120) drawBartSmoke(g, bx, GROUND, t); }
          g.drawImage(L.world, ox, -PAD);
          // frutas e flores das árvores do caminho que estão carregadas
          groveTrees(artRef.current.kind).forEach((q) => {
            if (FRUIT_OF[q.type] && q.x + ox > -80 && q.x + ox < cw + 80 && groveFull(gardenRef.current, q.id, q.type)) groveFruit(g, q, artRef.current.season, ox);
          });
          // mangas na copa, jabuticabas no tronco e a vara guardada ao lado da árvore
          drawBlooms(g, ox, gardenRef.current, cw, Date.now());
          drawJabus(g, ox, gardenRef.current, Date.now());
          drawApples(g, ox, gardenRef.current.apples);
          if (!pole.current.held) drawPoleRest(g, ox);
          potsHere();
          // peixes no lago (a água da frente passa por cima deles)
          const lk = artRef.current.lake;
          if (lk) {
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
          drawOutsidePlants(g, ox, gardenRef.current.tiles, artRef.current.farmLv, now, t, raining);
          drawParts(g, list, ox, t, false);
          rainTint(g, cw, ch);
          if (isNight) drawNight(g, cw, L.worldLights, ox, false, top);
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
        } else if (where0 === "shop") {
          g.drawImage(sceneImg(EXTRA_SCENES.loja) || artRef.current.shopArt.c, ox, 0);
          drawParts(g, list, ox, t, false);
          if (isNight) drawNight(g, cw, artRef.current.shopArt.lights, ox, true, top);
        } else if (L) {
          g.drawImage(L.house, ox, 0);
          drawRoomWindow(g, L.win, ox, isNight, t);
          drawPendulum(g, ox, t);
          potsHere();
          drawParts(g, list, ox, t, false);
          if (isNight) drawNight(g, cw, L.houseLights, ox, true, top);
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
              const dots = Math.max(48, Math.ceil(Math.hypot(bx - tipX, by - tipY) * 1.2));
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
        // o que o vendedor segura e solta, e o balcão na frente de tudo
        if (where0 === "shop" && sellerAct.current.s) {
          gf.save();
          gf.translate(0, top);
          drawAct(gf, sellerAct.current.s.x + ox, FLOOR1_SHOP - sellerAct.current.s.up, sellerAct.current.s);
          gf.restore();
        }
        if (where0 === "shop") gf.drawImage(sceneImg(EXTRA_SCENES.balcao) || artRef.current.shopArt.front, ox, top);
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

      // bombas voando
      const SH = shots.current;
      for (let i = SH.length - 1; i >= 0; i--) {
        const q = SH[i];
        const age = t - q.t0;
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
              ? L.houseLights
              : where0 === "shop"
                ? artRef.current.shopArt.lights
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

      // vendedor (HTML) + balão de fala
      const vEl = npcRefs.current[VENDOR.id];
      if (vEl) {
        const s = sellerMove.current[VENDOR.id] || (sellerMove.current[VENDOR.id] = { x: 0, dir: -1, wait: 2, turn: 3, to: 0 });
        const said = bubbleRef.current;
        const dt = Math.min(0.05, t - (s.t || t));
        const talking = Boolean(said && said.npc === VENDOR.id && said.until > Date.now());
        s.t = t;
        // cada vez que você entra ele está fazendo uma coisa
        const act = sellerAct.current;
        if (!act.s) {
          act.kind = nextAct(act.kind);
          act.s = newAct(act.kind, VENDOR.x);
          s.x = s.to = 0;
        }
        const A = act.s;
        const did = stepAct(A, dt);
        if (did === "throw") playAction(vEl, "grab", (act.left = !act.left));
        else if (did === "bite") { playAction(vEl, "eat"); sfx.play("bite"); }
        else if (did === "catch" || did === "gulp") { playAction(vEl, "eat"); sfx.play("eat"); }
        else if (did === "ready") {
          sellerReady.current(act.want);
          act.want = false;
        } else if (did) sfx.play({ alert: "pop", drop: "drop", jump: "jump", land: "land" }[did]);
        const acting = A.mode !== "sell";
        if (acting) Object.assign(s, { moving: A.moving, dir: A.dir });
        else stepSeller(s, dt, 12, talking ? (p.x < VENDOR.x + s.x ? -1 : 1) : 0);
        const tag = vEl.lastElementChild;
        const show = acting ? "0" : "";
        if (tag.style.opacity !== show) tag.style.opacity = show; // o nome não fica por cima da cena
        vEl.classList.toggle("pw-doze", eyesShut(A));
        const B = bodyOf(A);
        setVar(vEl, "--dip-head", `${B.head}px`);
        setVar(vEl, "--dip-body", `${B.body}px`);
        setVar(vEl, "--pw-s", String(crispScale(v.s)));
        const look = `${s.moving}${s.dir}`;
        if (vEl.pwLook !== look) {
          vEl.pwLook = look;
          vEl.pwPose({ is: s.moving ? "walk" : null, left: s.dir < 0 });
        }
        const vx = acting ? A.x : VENDOR.x + s.x;
        const [vl, vt] = heroEdge(crispScale(v.s), 1, s.dir < 0);
        vEl.style.transform = `translate(${snap((vx + ox) * v.s, vl)}, ${snap((FLOOR1_SHOP - A.up + top) * v.s, vt)})`;
        setVar(vEl, "--pw-lit", litAt(vx, FLOOR1_SHOP - 20).toFixed(2));
      } else sellerAct.current.s = null; // saiu da loja: na próxima, outra cena
      const bub = bubbleRef.current;
      const bEl = document.querySelector(".pw-wrap .pw-bubble");
      if (bub && bEl) {
        const jabu = bub.npc === "jabu";
        let [bx, by, under] = [(VENDOR.x + ox) * v.s, (FLOOR1_SHOP - 62 + top) * v.s, false];
        if (jabu) {
          // perto dele, sem sair da tela: sem espaço em cima, vai para baixo
          const B = flyBox(flyer.current, cam);
          const half = bEl.offsetWidth / 2 + 8;
          bx = clamp(B.x * v.s, half, Math.max(half, cw * v.s - half));
          by = (B.top + top) * v.s - 8;
          under = by - bEl.offsetHeight < 70;
          if (under) by = (B.bottom + top) * v.s + bEl.offsetHeight + 8;
        }
        bEl.classList.toggle("under", under);
        bEl.style.visibility = jabu && where0 !== "out" ? "hidden" : "";
        bEl.style.transform = `translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px)`;
      }

      // herói (HTML por cima)
      const heroEl = heroRef.current;
      const hx = isTop(where0) ? p.fx : p.x;
      const hy = isTop(where0) ? p.fy - p.z : p.y;
      if (heroEl) {
        // posição exata em relação à câmera (arredondar os dois separados fazia o herói tremer)
        const lookUp = top - Math.round(v.top);
        const size = heroSize(heroClsRef.current);
        const hs = crispScale(v.s, size);
        const [hl, ht] = heroEdge(hs, size, p.face < 0);
        setVar(heroEl, "--pw-s", String(hs));
        heroEl.style.transform = `translate(${snap((hx - v.cam) * v.s, hl)}, ${snap((hy + v.top + lookUp) * v.s, ht)})`;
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
        isTop(where0) ? (p.z > 0 ? "jump" : p.moving ? "walk" : "idle") : p.climb ? "climb" : p.swim || p.leap ? "swim" : p.air ? "jump" : Math.abs(p.vx) > 6 ? "walk" : "idle";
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
          : artRef.current.spots.find((q) => q.where === p.where && (q.act !== "fruit" || groveFull(gardenRef.current, q.tree.id, q.tree.type)) && (q.act !== "blooms" || q.list.some((i) => bloomOpen(gardenRef.current, i))) && Math.abs(p.x - q.x) < q.w / 2 + 6 && Math.abs(p.y - q.y) < 6);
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

    const topSpotNear = (p) => {
      const lv = artRef.current.farmLv;
      return treeSpotNear(p, lv, gardenRef.current) || crateSpotNear(p, lv, crateRef.current.on) || signSpotNear(p, lv, gardenRef.current);
    };
    // sapo ou rã na vitória-régia: dá para pegar da margem ou nadando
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
    // já dá para pagar o próximo nível? (a placa ganha uma setinha)
    const canUpgrade = () => {
      const cost = nextPlaceCost(gardenRef.current, "farm");
      return cost !== null && gardenRef.current.coins >= cost;
    };
    // a horta vista de cima
    let soakBar = null;
    const renderFarm = (g, gf, cam, top, t, isNight) => {
      const { cw, ch } = view.current;
      const p = st.current;
      const ox = -cam;
      const lv = artRef.current.farmLv;
      drawForest(g, ox, top, cw, ch, artRef.current.season, artRef.current.kind);
      g.drawImage(sceneImg(levelScene(landScene("horta", artRef.current.kind), lv)) || artRef.current.farmArt, ox, top - (ownLand(artRef.current.kind) ? RING_HEAD : 0));
      const now = Date.now();
      const tiles = gardenRef.current.tiles;
      const heroRow = Math.floor((p.fy - 4) / FT);
      const open = bedsAt(lv) * BED_COLS * BED_ROWS;
      const { sign, well } = farmLayout(lv);
      drawLevelSign(sign.r > heroRow ? gf : g, sign.c * FT + ox, sign.r * FT + top, lv, t, canUpgrade());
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
      // pomar: as árvores da frente do herói passam por cima dele e ficam meio transparentes quando o escondem
      const wind = palmWind(t);
      [...farmLayout(lv).trees].sort((a, b) => a.r - b.r).forEach((q) => {
        const [fx, fy] = treeFoot(q);
        if (fx + ox < -60 || fx + ox > cw + 60) return;
        const G = fy > p.fy ? gf : g;
        const hides = G === gf && Math.abs(p.fx - fx) < 40 && fy - p.fy < 100;
        const put = (img) => (q.type === "coqueiro" ? drawPalm(G, img, fx + ox, fy + top, wind, t + q.c * 0.7) : G.drawImage(img, Math.round(fx - img.width / 2) + ox, fy + 4 - img.height + top));
        G.save();
        if (hides) G.globalAlpha = 0.5;
        const palm = q.type === "coqueiro" && ((part) => palmSprite(q.c * 3 + q.r, part, artRef.current.season));
        put(palm ? palm("bare") : treeSpriteFor(q.type, PICKED, artRef.current.season));
        if (groveFull(gardenRef.current, q.id, q.type, now)) put(palm ? palm("fruit") : seasonImg(`plantas/frutas-${q.type}.png`, artRef.current.season) || groveSprite(q, artRef.current.season));
        G.restore();
      });
      farmPosts(lv).forEach((q) => {
        const [fx, fy] = postFoot(q);
        (fy > p.fy ? gf : g).drawImage(postSprite(q.side), fx - POST_FOOT[0] + ox, fy - POST_FOOT[1] + top);
      });
      // o poço fica na frente das árvores de trás dele (e de quem passa por trás)
      (heroRow <= well.r ? gf : g).drawImage(wellArt(artRef.current.season), (well.c + 1) * FT - WELL_BOX + ox, well.r * FT - WELL_BOX + top);
      // quadradinho alvo
      const c = Math.floor(p.fx / FT);
      const r = Math.floor((p.fy - 4) / FT);
      const [dx, dy] = FACE[p.fdir] || FACE.down;
      const tc = c + dx;
      const tr = r + dy;
      const x = tc * FT + ox;
      const y = tr * FT + top;
      const ok = bedIndex(tc, tr, lv) >= 0 || isWell(tc, tr, lv) || isGate(tc, tr, lv) || isFarmSign(tc, tr, lv) || isCrate(tc, tr, lv) || farmTree(tc, tr, lv) || wildOk("farm", tc, tr);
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
      if (heldAt(hotRef.current, gardenRef.current).id === "scythe") {
        reapArea(tc, tr, lv).forEach((i) => {
          const q = tileOfIndex(i);
          const ripe = tiles[i] && stageOf(tiles[i]) === 3;
          gf.fillStyle = ripe ? "rgba(253, 224, 71, 0.2)" : "rgba(255, 255, 255, 0.1)";
          gf.fillRect(q.c * FT + ox + 1, q.r * FT + top + 1, FT - 2, FT - 2);
        });
      }
      // húmus na mão: mostra o canteiro inteiro que vai receber as minhocas
      const bedAim = bedIndex(tc, tr, lv);
      if (bedAim >= 0 && heldAt(hotRef.current, gardenRef.current).item?.id === HUMUS_ID) {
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
        if (bedIndex(ht.c, ht.r, lv) >= 0 || isWell(ht.c, ht.r, lv) || isFarmSign(ht.c, ht.r, lv) || isCrate(ht.c, ht.r, lv) || farmTree(ht.c, ht.r, lv) || wildOk("farm", ht.c, ht.r)) {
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
        nightFall(g, gf, cw, ch, flies, [...farmLamps(lv), ...farmPosts(lv).map((q) => ({ x: postFoot(q)[0] + 9 * q.side, y: postFoot(q)[1] - 37, glow: 40 }))].map((q) => ({ ...q, x: q.x + ox, y: q.y + top })), { ...farmYard(lv), x: farmYard(lv).x + ox, y: farmYard(lv).y + top });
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

    // matos plantados no chão da horta; os mais embaixo que o herói ficam na frente dele
    const drawWild = (g, gf, zone, ox, top, heroRow, t) =>
      potsAt(gardenRef.current, zone).forEach((q) => {
        const r = Math.floor((q.y - 1) / FT);
        const x = q.x - FT / 2 + ox;
        if (x > -FT && x < view.current.cw) drawCrop(r > heroRow ? gf : g, x, r * FT + top, q.plant, t);
      });
    // com um mato na mão, o quadradinho alvo acende onde dá para plantar; de frente para um, para pegar
    const wildOk = (zone, c, r) => Boolean(wildAt(gardenRef.current, zone, c, r)) || (heldApi.current.held().tool === "weed" && Boolean(heldApi.current.topPlace(c, r).at));
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      update(dt);
      render(now / 1000);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  const leaveFarmRef = useRef(leaveFarm);
  leaveFarmRef.current = leaveFarm;

  const inFarm = where === "farm";
  const inTop = isTop(where);
  const hint = !spot && !inTop;
  const keyFor = (s) => {
    if (isPadOn()) return nameOf("interact");
    return txRaw(nameOf("interact")) + (UPISH.includes(s.act) ? " / ↑" : s.act === "down" ? " / ↓" : "");
  };
  const seedCrop = CROPS[garden.seed] || CROPS.cenoura;
  const heldNow = heldAt(hot, garden, where);
  const artKeyOf = (h) => `${h.id}|${h.art || h.item?.id || ""}|${seedCrop.id}`;
  const seedIcon = { id: `seed:${seedCrop.id}`, icon: seedCrop.icon };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const heldArt = useMemo(() => heldDrawing(heldNow, seedIcon), [artKeyOf(heldNow)]);
  const hotLabel = (h) =>
    h.id === "hand"
      ? tx("Mão")
      : h.id === "scythe"
        ? tx(itemName("foice", "Foice"))
        : h.id === "can"
          ? `${tx(itemName("regador", "Regador"))} ${garden.can}/${CAN_MAX}`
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
    ) : h.id === "scythe" ? (
      <ItemIcon id="scythe" fallback={null} />
    ) : h.id === "can" ? (
      <ItemIcon id="can" fallback={<span className="pw-slot-icon">🚿</span>} />
    ) : h.id === "rod" ? (
      <ItemIcon id="rod" fallback={<span className="pw-slot-icon">🎣</span>} />
    ) : h.id === "seed" ? (
      <ItemIcon id={`seed:${seedCrop.id}`} fallback={<span className="pw-slot-icon">{seedCrop.icon}</span>} />
    ) : h.id === "item" ? (
      <ItemIcon id={h.art || h.item.id} fallback={<span className="pw-slot-icon">{h.info.icon}</span>} />
    ) : null;

  return (
    <div ref={wrapRef} style={windowVars(night)} className={`pw-wrap ${night ? "is-night" : ""} ${dragging ? "dragging" : ""} ${inTop ? "in-farm" : ""} ${gazing ? "" : "hot-on"}`} onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => IS_TOUCH && e.preventDefault()}>
      <canvas ref={canvasRef} className="pw-canvas" />

      {where === "shop" && <Villager n={VENDOR} night={night} refs={npcRefs} kind="inside pw-alive" />}
      <div ref={heroRef} className={`pw-hero ${night ? "night" : ""} ${INDOORS.includes(where) ? "inside" : ""}`}>
        <HeroView
          hero={hero}
          pose={pose === "idle" ? null : pose}
          flip={facing < 0}
          noItem // aqui ninguém anda com a arma: ela só aparece na tela inicial
          held={pose === "swim" || pose === "climb" ? null : heldArt}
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
        <button ref={promptRef} type="button" className="pw-prompt" onClick={() => (spot.act === "levelSign" ? openSignRef.current() : spot.act === "leaveTop" ? leaveFarm() : act(spot))}>
          <kbd>{keyFor(spot)}</kbd>
          {spot.act === "sit" && sitting ? tx("Levantar") : spot.act === "pole" && poleHeld ? tx("Guardar a vara") : tx(spot.label)}
        </button>
      )}

      {tipTree && <TreeTip key={tipTree.key} boxRef={treeRef} garden={garden} at={tipTree} raining={weather.rain} tx={tx} />}
      {inFarm && tipPlant !== null && <PlantTip boxRef={tipRef} garden={garden} i={tipPlant} raining={weather.rain} tx={tx} />}

      {hint && hintOn && !cine && !IS_TOUCH && !gazing && (
        <div className="pw-hint">
          <span className="pw-keys">
            <WalkKeys /> {tx("andar")} · <Key id="jump" /> {tx("pular")} · <Key id="interact" /> {tx("interagir")} · <Key id="use" /> {tx("usar")} · <Key id="inventory" /> {tx("inventário")}
          </span>
        </div>
      )}

      {inFarm && (
        <>
          {farmList && <div className="pw-farm-top">
            <b>{tx("Horta")}</b>
            <button type="button" className="pw-lvl-btn" title={tx("Ver níveis")} onClick={() => openSignRef.current()}>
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
                <Key id="interact" /> {tx("colher")} · <Key id="use" /> {tx("usar")} · {!isPadOn() && <><kbd>Q</kbd> {tx("trocar semente")} · </>}<kbd>{isPadOn() ? nameOf("leave") : "Esc"}</kbd> {tx("sair")}
              </span>
            </div>
          )}
        </>
      )}

      {!gazing && !(barHidden && !IS_TOUCH) && (
        <div className="pw-hotbar" onPointerDown={(e) => e.stopPropagation()}>
          <div key={picked} className="pw-hot-name">{hotLabel(heldAt(hot, garden, where))}</div>
          {HOT_ORDER.map((i) => {
            const h = heldAt(i, garden, where);
            return (
              <button
                key={i}
                type="button"
                data-item={garden.inv[i]?.id}
                data-n={garden.inv[i]?.n}
                className={`pw-slot ${hot === i ? "on" : ""}`}
                onClick={() => {
                  if (h.id === "seed" && hot === i) updateGarden((g) => ({ g: nextSeed(g), ok: true }));
                  if (hot !== i) hotPickRef.current(i);
                  else sfx.play("tick");
                }}
                title={h.id === "seed" ? `${hotLabel(h)} · ${tx("clique de novo para trocar a semente")}` : hotLabel(h)}
              >
                <kbd className="pw-slot-num">{i + 1}</kbd>
                {hotIcon(h)}
                {h.id === "seed" && <span className="pw-slot-count">{countItem(garden, `seed:${garden.seed}`)}</span>}
                {h.id === "item" && h.item.n > 1 && <span className="pw-slot-count">{h.item.n}</span>}
                {h.info?.kind === "basket" && <span className="pw-slot-count">{garden.dung}</span>}
                {h.id === "item" && h.info.kind === "fish" && <span className="pw-inv-rarity" style={{ background: h.info.fish.color }} />}
                {h.id === "can" && (
                  <span className="pw-can">
                    <span style={{ width: `${(garden.can / CAN_MAX) * 100}%` }} />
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
      {invOpen && (
        <InventoryPanel
          garden={garden}
          update={updateGarden}
          onClose={() => setInvOpen(false)}
          hot={hot}
          where={where}
          hotIcon={hotIcon}
          hotLabel={hotLabel}
          onPickHot={(i) => hotPickRef.current(i)}
        />
      )}
      {signOpen && <LevelPanel garden={garden} update={updateGarden} onClose={() => setSignOpen(false)} />}
      {chestOpen && <ChestPanel where={where} hotIcon={hotIcon} hotLabel={hotLabel} garden={garden} update={updateGarden} onClose={() => setChestOpen(false)} />}
      <PotionTimers fx={garden.fx} onChange={setFxOn} />
      {shopOpen && <ShopPanel garden={garden} update={updateGarden} onClose={() => setShopOpen(false)} />}
      {garden.moved && !shopOpen && <MovedPanel moved={garden.moved} garden={garden} onClose={() => updateGarden((g) => ({ g: { ...g, moved: null }, ok: true }))} />}
      {zoomBadge !== null && <div className="pw-zoom-badge">{zoomBadge}%</div>}

      <div className={`pw-fade ${fade ? "on" : ""}`} />
      <div className={`pw-sleep ${sleeping ? "on" : ""}`}>
        <span>Z</span>
        <span>z</span>
        <span>z</span>
      </div>

      {panel && (
        <div className="pw-panel" ref={belowButtons} onPointerDown={(e) => e.stopPropagation()}>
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
            {[0.4, 0.7, 1, 1.5, 2, 3, 4].map((z) => (
              <button key={z} type="button" className={Math.abs(zoomRef.current - z) < 0.01 ? "on" : ""} onClick={() => setZoom(z)}>
                {Math.round(z * 100)}%
              </button>
            ))}
          </div>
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
                  { label: "3", ready: true, press: () => heldApi.current.use("down"), release: () => heldApi.current.use("up") },
                  { label: "⤒", big: true, ready: true, press: () => { if (raceOf(hero.cls) === "fairy" || perksRef.current.float) st.current.spaceHeld = true; jump(); }, release: () => { st.current.spaceHeld = false; } }
                ]
              : [
                  { label: "1", ready: Boolean(spot) || poleHeld, press: press1 },
                  { label: "3", ready: true, press: () => heldApi.current.use("down"), release: () => heldApi.current.use("up") },
                  // perto de um vaso: tirar
                  ...(spot?.act === "pot" ? [{ label: "6", ready: true, press: () => heldApi.current.smash() }] : []),
                  { label: "⤒", big: true, ready: true, press: () => { if (raceOf(hero.cls) === "fairy" || perksRef.current.float) st.current.spaceHeld = true; jump(); }, release: () => { st.current.spaceHeld = false; } }
                ]
          }
        />
      )}

      <PadTip garden={garden} />
    </div>
  );
}

/* ---------- ícone de item: skin da pasta (itens/...) ou o emoji/desenho ---------- */
function ItemIcon({ id, fallback, className = "" }) {
  if (isStar(id)) {
    // colheita com húmus: a mesma imagem, com uma estrelinha no canto
    return (
      <span className={`pw-item-img pw-starred ${String(id).startsWith("big") ? "big" : ""} ${className}`}>
        <ItemIcon id={plainId(id)} fallback={fallback} />
        <ItemIcon id="star" className="pw-star" fallback={null} />
      </span>
    );
  }
  const path = itemSkinPath(id);
  if (hasSkin(path)) return <img className={`pw-item-img ${String(id).startsWith("big:") ? "big" : ""} ${className}`} src={skinUrl(path)} alt="" draggable={false} />;
  if (hasPixelIcon(id)) return <PixelIcon id={id} className={className} />;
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
        {row("food:jabuticaba", tx("Jabuticabas"), `${h.jabus}/${JABU_TOTAL}`)}
        <small>{h.jabuIn ? `${tx("Nasce mais um cacho em")} ${timeLeft(h.jabuIn)}` : tx("Todas já nasceram")}</small>
        {row(FRUIT_OF.ipe, tx("Flores de ipê"), `${h.blooms}/${BLOOM_MAX}`)}
        <small>{h.bloomIn ? `${tx("Nasce mais uma em")} ${timeLeft(h.bloomIn)}` : tx("Todas já nasceram")}</small>
      </div>
    );
  }
  const q = at.pot ? (garden.pots || []).find((v) => v.id === at.pot) : null;
  if (q && !q.plant && q.humus > now) return <WormTip boxRef={boxRef} left={q.humus - now} tx={tx} />;
  if (at.pot && !(q && q.plant)) return null;
  const rain = raining && Boolean(q) && q.where !== "in";
  // planta da horta no pote: o mesmo cartão dos canteiros
  if (q && q.plant.crop) return <PlantTip boxRef={boxRef} garden={{ tiles: [q.plant], humus: { 0: q.humus || 0 } }} i={0} raining={rain} tx={tx} />;
  const b = q ? q.plant : at.id ? { at: 0, picked: (garden.picked || {})[at.id] } : null;
  if (!b) return null;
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
      <small>{young ? `${tx(TREE_STAGES[stage])} · ${tx("falta para ficar adulta")}` : !fruit ? tx("Corte com o Num6: dá madeira") : ms ? `${tx(flower ? "Flores de novo às" : "Frutas de novo às")} ${hourAt(now + ms)}` : tx(flower ? "Flores prontas para colher" : "Frutas prontas para colher")}</small>
      {q && (young || fruit) && <small>{rain && !wet ? tx("Chuva: 1,5x mais rápido") : wet ? `${tx("Regada: 1,5x mais rápido por mais")} ${timeLeft(b.wetUntil - now)}` : tx("Regue: 1,5x mais rápido por 12 horas")}</small>}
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

/** Mouse em cima de um item + número da barra (1 a 9): o item vai para aquele espaço. */
function useHotNumbers(move) {
  const ref = useRef(move);
  ref.current = move;
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector(".ui-dialog-backdrop")) return;
      const d = /^Digit(\d)$/.exec(e.code || "");
      if (!d) return;
      const to = +d[1] - 1;
      e.preventDefault();
      e.stopImmediatePropagation();
      const el = document.querySelector('.pw-inv-slot[data-drop^="slot:"]:hover, .pw-inv-slot[data-chest]:hover');
      if (!e.repeat && el && to >= 0) ref.current(to, el.dataset.chest ? null : +el.dataset.drop.slice(5), el.dataset.chest);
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

// a bolsa (barra 1 a 9 + mochila), igual no inventário e no baú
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
        title={s0 ? hotLabel(h) : ""}
      >
        {bar && <span className="pw-inv-hotnum">{i + 1}</span>}
        {icon}
        {h.id === "item" && h.info.kind === "fish" && <span className="pw-inv-rarity" style={{ background: h.info.fish.color }} />}
        {h.id === "item" && h.item.n > 1 && <span className="pw-inv-n">{h.item.n}</span>}
        {h.info?.kind === "basket" && <span className="pw-inv-n">{garden.dung}</span>}
        {h.id === "seed" && <span className="pw-inv-n">{countItem(garden, `seed:${garden.seed}`)}</span>}
      </button>
    );
  };
}
function PackGrid({ slot }) {
  return (
    <div>
      <small className="pw-cap">{tx("Mochila")} · {BAG_SIZE} {tx("espaços")}</small>
      <div className="pw-well pw-pack">
        <div className="pw-cells pw-pack-grid">{packSlots.map((i) => slot(i, false))}</div>
      </div>
    </div>
  );
}
function BagSlots({ caption, ...rest }) {
  const slot = bagSlot(rest);
  return (
    <div className="pw-bagslots">
      <PackGrid slot={slot} />
      <div>
        <small className="pw-cap">{caption}</small>
        <div className="pw-well pw-cells bar">{HOT_ORDER.map((i) => slot(i, true))}</div>
      </div>
    </div>
  );
}

/** O que é o item: nome e para que serve. Sem `update` (no balão da seta do controle), sem os botões. */
function ItemText({ slot, garden, update }) {
  const isTool = Boolean(slot && String(slot.id).startsWith("tool:"));
  const toolId = isTool ? slot.id.slice(5) : null;
  const info = slot && !isTool ? itemInfo(slot.id) : null;
  return (
    <>
          {isTool && toolId === "seed" && (
            <>
              <b>{tx("Saco de sementes")}</b>
              <small>
                {tx("Planta a semente escolhida")}: {tx(CROPS[garden.seed].name)} ({countItem(garden, `seed:${garden.seed}`)}). {tx("Na horta, Q troca a semente.")}
              </small>
            </>
          )}
          {isTool && toolId === "can" && (
            <>
              <b>{tx("Regador")}</b>
              <small>
                {tx("Água")}: {garden.can}/{CAN_MAX}. {tx("Escolha o regador na barra e aperte Num3: na horta rega; no poço ou na beira do lago enche.")} {tx("Segurando, rega 4 quadradinhos de uma vez.")}
              </small>
            </>
          )}
          {isTool && toolId === "rod" && (
            <>
              <b>{tx("Vara de pesca")}</b>
              <small>{tx("Escolha a vara na barra e fique perto da água (na margem ou no trapiche): segure Num3 para medir a força e solte para lançar. Quando aparecer o \"!\", aperte Num3 para fisgar. O peixe dá voltas na água: puxe (Num3, Espaço, clique ou toque) na hora em que ele cruzar a rede. No meio dourado vale por dois puxões; fora da rede arrebenta um fio, e são só três. Quanto mais raro o peixe, mais manhas ele tem.")}</small>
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
                {info.kind === "decor" && <small>{tx(info.pot === "pote" ? "Com o pote na mão, aponte o mouse e clique (ou aperte Num3) para pôr no chão: na casa, no topo da copa ou no caminho. Plante uma semente nele, regue e colha como na horta." : "Com a jardineira na mão, aponte o mouse e clique (ou aperte Num3) para pôr no chão: na casa, no topo da copa ou no caminho. Plante uma muda nela: vira árvore em 12 horas.")}</small>}
                {info.kind === "dung" && (
                  <small>
                    {tx("Com ele na mão, aperte Num3 numa planta ou muda (na horta, no pote ou na jardineira): ela cresce na hora e gasta 1. No cesto de adubo rende muito mais.")}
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
                    {tx("Vale")} <Coin /> {priceOf(slot.id)} {tx(SELL_AT)}
                  </small>
                )}
                {info.kind === "big" && (
                  <small>
                    {tx("Colheita rara: 4 plantas iguais juntas (2 × 2) têm 30% de chance de virar uma gigante.")} {tx("Vale")} <Coin /> {priceOf(slot.id)} {tx(SELL_AT)}{info.star ? "" : ` (${BIG_VALUE}×)`}.
                  </small>
                )}
                {info.kind === "bomb" && <small>{tx("Com ela na mão, aperte Num3 para jogar. Só faz barulho e fumaça")} · {tx("vale")} <Coin /> {priceOf(slot.id)} {tx(SELL_AT)}</small>}
                {info.kind === "craft" && <small>{tx("Vale")} <Coin /> {priceOf(slot.id)} {tx(SELL_AT)}</small>}
                {info.potion && (
                  <small>
                    {tx("Efeito")}: {info.potion.heal ? `${tx("recupera")} ${Math.round(healOf(info.potion.id, info.stars) * 100)}% ${tx("da vida nas batalhas (em breve)")}` : `${tx(info.potion.note)}, ${tx("por")} ${STAR_MS[info.stars] / 60000} ${tx("minutos. Coloque na barra e aperte Num3 para beber; bebendo outra, soma o tempo (até 30)")}`} · {tx("vale")} <Coin /> {priceOf(slot.id)} {tx(SELL_AT)}
                  </small>
                )}
                {(info.kind === "wood" || info.kind === "sapling") && (
                  <small>
                    {info.kind === "sapling" ? `${tx("Plante numa jardineira (muda na mão + Num3): cresce em 12 horas, em 4 fases")}. ` : ""}
                    {tx("Vale")} <Coin /> {priceOf(slot.id)} {tx(SELL_AT)}
                  </small>
                )}
                {(info.kind === "food" || info.kind === "flower") && (
                  <small>
                    {tx(slot.id === "food:jabuticaba" ? "Colhida no tronco da sua casa ou na jabuticabeira, com o Num1" : slot.id === "food:manga" ? "Colhida na copa da sua casa com a vara, ou na mangueira com o Num1" : "Colhida na árvore com o Num1, também nas que você planta nas jardineiras")}
                    {info.kind === "food" ? `. ${tx("Coloque na barra e aperte Num3 para comer")}` : ""} · {tx("vale")} <Coin /> {priceOf(slot.id)} {tx(SELL_AT)}
                  </small>
                )}
                {info.kind === "fish" && (
                  <small>
                    <span className="pw-rarity" style={{ color: info.fish.color }}>
                      ● {tx(info.fish.rarity)}
                    </span>{" "}
                    · {tx("Vale")} <Coin /> {info.fish.sell} {tx(SELL_AT)}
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
function PadTip({ garden }) {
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
      {at.id ? <ItemText slot={{ id: at.id, n: at.n }} garden={garden} /> : at.title}
    </div>,
    document.body
  );
}
function InventoryPanel({ garden, update, onClose, hot, where, hotIcon, hotLabel, onPickHot }) {
  useLanguage();
  const [sel, setSel] = useState(0);
  useHotNumbers((to, from) => {
    if (from === to || (!garden.inv[from] && !garden.inv[to])) return;
    update((g) => ({ g: moveSlot(g, from, to), ok: true }));
    sfx.play("drop");
    setSel(to);
  });
  usePanelKeys(["5", "i"], onClose);
  const drag = usePwDrag((p, to) => {
    if (p.from !== "slot" || !to.startsWith("slot:")) return;
    const j = +to.slice(5);
    if (j === p.i) return;
    update((g) => ({ g: moveSlot(g, p.i, j), ok: true }));
    sfx.play("drop");
    setSel(j);
  });
  const slots = {
    garden, where, hotIcon, hotLabel, drag, sel, hot,
    onSlotClick: (i, bar) => {
      setSel(i);
      if (bar) onPickHot(i);
    }
  };
  const slot = garden.inv[sel];

  return (
    <Win title={tx("Inventário")} coins={<><Coin /> {garden.coins}</>} lead={<span className="pw-cap">{tx(IS_TOUCH ? "Arraste para organizar · clique para ver" : "Arraste, ou aponte e aperte 1 a 9, para organizar")}</span>} onClose={onClose}>
        {drag.ghostEl}
        <div className="pw-inv-main">
          <BagSlots {...slots} caption={`${tx("Barra de itens")} · ${tx("clique para pôr na mão")}`} />
        </div>
        <div className="pw-inv-info pw-paper">
          <span className="pw-cell">
            {slot ? hotIcon(heldOf(slot, where, garden)) : null}
          </span>
          <div className="pw-inv-text">
          <ItemText slot={slot} garden={garden} update={update} />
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
              caption={tx("Barra de itens")}
              onSlotClick={(i) => garden.inv[i] && store(i)}
            />
    </Win>
  );
}

/* ---------- placa do nível: tamanho e preço de cada um ---------- */
function LevelPanel({ garden, update, onClose }) {
  useLanguage();
  usePanelKeys(["1"], onClose);
  const [msg, setMsg] = useState(null);
  const now = placeLevel(garden, "farm");
  const cost = nextPlaceCost(garden, "farm");
  const count = (lv) => bedsAt(lv) * BED_COLS * BED_ROWS;
  const buy = () => {
    const r = update((g) => upgradePlace(g, "farm"));
    sfx.play(r.ok ? "catch" : "tick");
    setMsg(r.ok ? `${tx("Aumentou! Agora é nível")} ${r.level}.` : tx(r.msg));
  };
  return (
    <Win kind="level" title={`${tx("Horta")}: ${tx("nível")} ${now}`} coins={<><Coin /> {garden.coins}</>} onClose={onClose}>
        <div className="pw-shop-list">
          {Array.from({ length: MAX_PLACE_LEVEL }, (_, i) => i + 1).map((lv) => {
            const [w, h] = [farmLayout(lv).cols - 6, farmLayout(lv).rows - 6];
            return (
              <div key={lv} className={`pw-shop-row pw-paper ${lv === now ? "on" : ""}`}>
                <span className="pw-lvl-map">
                  <i className={lv <= now ? "own" : ""} style={{ width: w * 2, height: h * 2 }} />
                </span>
                <span className="pw-shop-name">
                  <b>{tx("Nível")} {lv}</b>
                  <small>
                    {w} × {h} · {count(lv)} {tx("quadradinhos de terra")}
                  </small>
                </span>
                {lv === now && <em>{tx("atual")}</em>}
                {lv > now && (
                  <span className="pw-shop-act">
                  <button type="button" className="pw-bt go" disabled={lv > now + 1 || garden.coins < cost} title={lv > now + 1 ? tx("Compre o nível anterior primeiro") : undefined} onClick={buy}>
                    <Coin /> {placeCosts()[lv - 1].toLocaleString("pt-BR")}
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

// o que a lojinha vende além das sementes
const GOODS = [
  { id: HUMUS_ID, it: HUMUS, note: "um canteiro, 12 h: cresce 2x", buy: buyHumus, thanks: "Um pote cheio de minhocas! Oinc!" },
  { id: DUNG_ID, it: DUNG, note: "planta ou muda cresce na hora", buy: buyDung, thanks: "Fresquinho do meu quintal! Oinc!" },
  { id: BASKET_ID, it: BASKET, one: true, note: "cada esterco soma 100: gasta 1 por fase", buy: buyBasket, thanks: "Só cabe esterco, viu? Oinc!" },
  { id: "decor:pote", it: POTS.pote, note: "para uma planta, em qualquer lugar", buy: (g, n) => buyPot(g, "pote", n), thanks: "Vai ficar uma graça, oinc!" },
  { id: "decor:jardineira", it: POTS.jardineira, note: "para uma árvore, em qualquer lugar", buy: (g, n) => buyPot(g, "jardineira", n), thanks: "Uma árvore dentro de casa? Oinc, que chique!" }
];
const SELL_AT = "com o Seu Bartolomeu";
/** O que dá para vender agora (as plantas normais já têm a linha delas, mesmo sem nenhuma). */
const sellList = (g) => sortItems([...new Set(g.inv.filter(Boolean).map((s) => s.id))].filter((id) => !/^(seed|tool):/.test(id) && !CROP_IDS.includes(id.replace(/^crop:/, "")) && priceOf(id) > 0));
/** Linhas de vender: só o que você tem na bolsa. */
function SellRows({ ids, garden, run, thanks }) {
  return ids.map((id) => {
    const it = itemInfo(id);
    const have = countItem(garden, id);
    const price = priceOf(id);
    const sale = (n) => run((g) => sellItem(g, id, n), `+${price * n} ${tx("moedas")}! ${tx(thanks)}`);
    return (
      <div key={id} className="pw-shop-row pw-paper">
        <span className="pw-cell"><ItemIcon id={id} fallback={it.icon} /></span>
        <span className="pw-shop-name">
          <b>{tx(it.name)} {it.fish && <span className="pw-rarity" style={{ color: it.fish.color }}>● {tx(it.fish.rarity)}</span>}</b>
          <small>
            {tx("Você tem")} {have} · <Coin /> {price} {tx("cada")}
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
/** Trocas: tickets do Videogame por moedas e moedas por diamantes. */
function TradeRows({ garden, update, say }) {
  const coins = garden.coins || 0;
  const tickets = garden.tickets || 0;
  const can = Math.floor(tickets / TICKETS_PER_COIN);
  const gems = Math.floor(coins / COINS_PER_DIAMOND);
  const trade = (n) => {
    const r = update((g) => tradeTickets(g, n));
    sfx.play(r.ok ? "coin" : "tick");
    say(r.ok ? `+🪙 ${n}! ${tx("Oinc, obrigado!")}` : tx(r.msg));
  };
  const toDiamonds = (n) => {
    const cost = n * COINS_PER_DIAMOND;
    const r = update((g) => ((g.coins || 0) < cost ? { g, ok: false } : { g: { ...g, coins: g.coins - cost }, ok: true }));
    if (!r.ok) return say(tx("Moedas insuficientes"));
    window.dispatchEvent(new CustomEvent("orbe-exchange-diamonds", { detail: { n, reason: tx("{v1} moedas do Santuário", { v1: cost }) } }));
    sfx.play("coin");
    say(`+💎 ${n}! ${tx("Oinc! Que beleza!")}`);
  };
  const row = (key, icon, name, note, ok, go) => (
    <div key={key} className={`pw-shop-row pw-paper ${ok ? "" : "dim"}`}>
      <span className="pw-cell"><ItemIcon id={icon} fallback={null} /></span>
      <span className="pw-shop-name"><b>{name}</b><small>{note}</small></span>
      <span className="pw-shop-act"><button type="button" className="pw-bt go" disabled={!ok} onClick={go}>{tx("Trocar")}</button></span>
    </div>
  );
  const diamond = <ItemIcon id="diamond" className="pw-coin-img" fallback="💎" />;
  return [
    ...[1, can].filter((n, i) => i === 0 || n > 1).map((n) => row(`t${n}`, "ticket", <>{n * TICKETS_PER_COIN} {tx("tickets")} → <Coin /> {n}</>, n > 1 ? tx("Trocar tudo") : `${tx("Você tem")} ${tickets} ${tx("tickets")}`, can >= n, () => trade(n))),
    ...[1, gems].filter((n, i) => i === 0 || n > 1).map((n) => row(`d${n}`, "diamond", <><Coin /> {n * COINS_PER_DIAMOND} → {diamond} {n}</>, n > 1 ? tx("Trocar todas as moedas que dá") : `${tx("Você tem")} ${coins} ${tx("moedas")}`, gems >= n, () => toDiamonds(n)))
  ];
}
/** Aviso único: o que voltou para o jogador quando o porão, a mina, a madeireira e a vila saíram. */
function MovedPanel({ moved, garden, onClose }) {
  useLanguage();
  usePanelKeys(["1"], onClose);
  return (
    <Win kind="shop" title={tx("O Santuário ficou mais simples")} coins={<><Coin /> {garden.coins}</>} onClose={onClose}>
      <p className="pw-paper pw-sell-none">{tx("O porão, a cozinha, a mata, a mina, a madeireira, a vila, os minérios, as skills e as melhorias de mochila e regador foram embora. O que você pagou voltou em moedas e o que estava guardado foi para o seu baú.")}</p>
      <ShopList>
        {moved.coins > 0 && (
          <div className="pw-shop-row pw-paper">
            <span className="pw-cell"><Coin /></span>
            <span className="pw-shop-name"><b>+{moved.coins} {tx("moedas")}</b><small>{tx("pelo que você pagou e pelos itens que saíram do jogo")}</small></span>
          </div>
        )}
        {moved.items > 0 && (
          <div className="pw-shop-row pw-paper">
            <span className="pw-cell"><ItemIcon id="decor:pote" fallback={null} /></span>
            <span className="pw-shop-name"><b>{moved.items} {tx(moved.items > 1 ? "itens" : "item")}</b><small>{tx("no baú")}</small></span>
          </div>
        )}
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
    <Win kind="shop" title={tx("Lojinha do Seu Bartolomeu")} coins={<><Coin /> {garden.coins}</>} lead={<Seller who={VENDOR} text={msg || tx("Oinc! Compro de tudo, preço justo! Também tenho sementes, vasos, adubos e troco os seus tickets.")} size={0.6} />} onClose={onClose}>
        <Tabs tab={tab} setTab={setTab} list={[["vender", "crop:trigo", "Vender"], ["sementes", "seed:trigo", "Sementes"], ["itens", "decor:pote", "Itens"], ["trocas", "ticket", "Trocas"]]} />
        <ShopList key={tab}>
          {tab === "vender" && (
            <SellRows garden={garden} run={run} thanks="Oinc! Que beleza!" ids={sellList(garden)} />
          )}
          {tab === "itens" &&
            <GoodsRows list={GOODS} garden={garden} run={run} />}
          {tab === "trocas" && <TradeRows garden={garden} update={update} say={setMsg} />}
          {["vender", "sementes"].includes(tab) && CROP_IDS.map((id) => {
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

