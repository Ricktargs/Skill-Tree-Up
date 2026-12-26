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
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HeroModel } from "../../../atualizacao2_0/Hero.jsx";
import { DEFAULT_HERO, normalizeHero } from "../../../atualizacao2_0/HeroModels.js";
import { readProfileValue } from "../../../atualizacao2_0/ProfileStorage.js";
import { getActiveProfileId } from "../../../shared/activeProfile.js";
import { IS_TOUCH } from "../../../shared/touch.js";
import { tx, useLanguage } from "../../../i18n/index.jsx";
import { sfx } from "../lib/sound";
import { ENDING, newFishGame, pullLine, stepFishGame } from "../lib/fishGame.js";
import FishWheel, { drawFishWheel } from "./FishWheel.jsx";
import { levelScene, EXTRA_SCENES, SPRITES, drawSprite, seasonImg, seasonSkin, fitSceneImage, itemSkinPath, loadSkinImage, npcSkinPath, sceneSkinPath, skinUrl, hasSkin } from "../../../shared/skins.js";
import { SEASONS, seasonOf, setSanctuary } from "./Sanctuary.jsx";
import { useMode } from "../../modeState.js";
import { COINS_PER_DIAMOND } from "../../../atualizacao2_0/DiamondHistory.jsx";
import { arcLayout } from "./TouchPad.jsx";
import PixelSceneEditor from "./PixelSceneEditor.jsx";
import { artKey, blobToCanvas, loadDevData, solidKey, spotsKey } from "./sanctuaryDevStore.js";
import { APPLE, CHEST_MAX, EDIBLE, appleCount, chestTotal, eatItem, fromChest, pickApple, toChest } from "../lib/garden.js";
import { POLE_MAX_ANG, POLE_X, appleSpots, drawApples, drawPole, drawPoleRest, poleMouth } from "./appleTree.js";
import { itemName } from "../../../shared/names.js";
import { ORES, TOOL_LEVELS, WOODS, chopTree, mineOre, minedToday, oreHits, plantTree, sellToSmith, smithPrice, todayKey, toolLevel, treeHits, treeStage, upgradeTool, woodsTrees, oreTypeAt } from "../lib/garden.js";
import { mageSolid, MAGE_BOUNDS, MAGE_DOOR, MAGE_SPOT, SMITH, buildForge, buildForgeFront, buildMage, drawCauldron } from "./villageWorld.js";
import { ORE_SPOTS, ORE_VARIANTS, TREE_SPOTS, ZONE_EXIT_Y, ZONE_SIGN, ZONE_START, buildMine, buildWoods, drawOre, drawTorchFlames, drawWoodTree, inZoneLevel, isZoneGate, oreAt, treeAt, zoneBox, zoneCount, zoneIn, zoneSolid } from "./zonesWorld.js";
import { drawForest } from "./trees.js";
import { MAX_PLACE_LEVEL, PLACE_COST, BED_COLS, BED_ROWS, bedsAt, nextPlaceCost, placeLevel, upgradePlace } from "../lib/garden.js";
import { holdArm, movedPoint, playAction, rodPose } from "./heroActions.js";
import { ZIP_HOOKS, heldDrawing, ROD_TIP } from "./heldItems.jsx";
import { HOT_SIZE, TICKETS_PER_COIN, chestToSlot, tradeTickets } from "../lib/garden.js";
import { PixelIcon, hasPixelIcon } from "./pixelIcons.jsx";
import { buildInterior } from "./houseInterior.js";
import { BIG_VALUE, bigSell, isBig, CAN_MAX, CROPS, CROP_IDS, FISH, FISH_IDS, INV_SIZE, ORBS, ORB_IDS, addFish, buySeed, equipRing, giveOrb, pickFish, priceOf, sellItem, countItem, harvestAt, itemInfo, loadGarden, moveSlot, nextSeed, plantAt, refillCan, saveGarden, sell, tickGarden, waterAt } from "../lib/garden.js";
import { WEATHER_TEXT, weatherAt } from "../lib/weather.js";
import { classFor } from "../../../atualizacao2_0/HeroModels.js";
import { FT, bedIndex, buildFarm, drawBigCrop, drawCrop, drawLevelSign, drawOutsidePlants, drawSoilState, farmLayout, farmSolid, isFarmSign, isGate, isWell, tileOfIndex } from "./farmWorld.js";
import { art, clearArt } from "./artCache.js";
import { windowVars } from "./windowArt.js";
import { CANOPY_BOUNDS, CANOPY_SPOTS, CANOPY_W, GRID_CANOPY, buildCanopy, canopySolid, drawStarSky } from "./canopyWorld.js";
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
  FAR,
  GRID_IN,
  GRID_OUT,
  GROUND,
  IN_BOUNDS,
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
  composeLayer,
  defaultSolid,
  drawClouds,
  drawFish,
  makeFish,
  updateFish,
  drawLakeFront,
  hasWorks,
  MILL_X,
  MINE_X,
  villageSignX,
  drawNight,
  drawPendulum,
  drawRoomWindow,
  drawSky,
  drawWaves,
  lakeOf,
  lilyX,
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
const SWIM_SINK = 38;
const SWIM_SPEED = 0.55;
// horta (vista de cima)
const FARM_SPEED = 80;
const FOOT = 9;
// caixa do herói (para bater nos blocos)
const HALF = 7;
const HEIGHT = 36;
const VB = VH + BOT;

const ZOOM_MIN = 0.6;
const ZOOM_MAX = 6;
const ZOOM_KEY = "pw-zoom";
const JOY_KEY = "pw-joystick-v2"; // no toque: só joystick (o botão mostra/esconde)

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const approach = (v, target, step) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));
const isTyping = (el) => el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
const modalOpen = () => document.querySelector(".modal-backdrop, .ui-dialog-backdrop, .pwd-editor, .pw-win-back");
const FLOOR1_SHOP = 212 - 18; // o vendedor fica num degrau atrás do balcão
const WEAPON_ICON = { wizard: "🪄", archer: "🏹", warrior: "⚔️", elf: "🌿" };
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
const autoNight = () => {
  const h = new Date().getHours();
  return h >= 19 || h < 6;
};
export const isNightNow = (mode) => (mode === "noite" ? true : mode === "dia" ? false : autoNight());

// onde o personagem estava ao sair do Santuário (vila e loja não contam)
const PLACE_KEY = "pw-last-place";
const KEEP_PLACES = ["out", "in", "farm", "mine", "woods", "canopy"];
// lugares vistos de cima (anda nas 4 direções): horta, mina e madeireira
const TOP_PLACES = ["farm", "mine", "woods"];
const isTop = (w) => TOP_PLACES.includes(w);
const TOP_EXIT = { farm: "garden", mine: "mine", woods: "mill" };
// tamanho do mapa em cada nível e o quadradinho da placa
const topBox = (where, level) => (where === "farm" ? { x: 0, y: 0, w: farmLayout(level).w, h: farmLayout(level).h } : zoneBox(level));
const isSign = (where, c, r, level) => (where === "farm" ? isFarmSign(c, r, level) : c === ZONE_SIGN.c && r === ZONE_SIGN.r);
// aviso "aperte para abrir" quando o herói chega perto da placa
const SIGN_SPOTS = new Map();
function signSpotNear(p, level, tiles) {
  const s = p.where === "farm" ? farmLayout(level).sign : ZONE_SIGN;
  const x = (s.c + 0.5) * FT;
  const y = (s.r + 1) * FT;
  // de frente para a saída o botão sai; de frente para uma planta ele cuida dela
  const [dx, dy] = FACE[p.fdir] || FACE.down;
  const c = Math.floor(p.fx / FT) + dx;
  const r = Math.floor((p.fy - 4) / FT) + dy;
  const out = p.where === "farm" ? isGate(c, r, level) || r > farmLayout(level).fence.r1 : isZoneGate(c, r) || r > ZONE_SIGN.r;
  const bed = p.where === "farm" ? bedIndex(c, r, level) : -1;
  if (bed >= 0 && tiles[bed]) return null;
  if (p.busy || Math.abs(p.fx - x) > FT * 1.7 || Math.abs(p.fy - y) > FT * 1.7) return null;
  const key = `${p.where}:${level}:${out ? "out" : "sign"}`;
  if (!SIGN_SPOTS.has(key)) SIGN_SPOTS.set(
      key,
      out
        ? { id: `sign:${key}`, where: p.where, x: x - 1.5 * FT, y: y + 2.4 * FT, up: 46, label: "Sair", act: "leaveTop" }
        : { id: `sign:${key}`, where: p.where, x, y, up: 46, label: "Ver níveis", act: "levelSign" }
    );
  return SIGN_SPOTS.get(key);
}
// morador da vila: cuida da própria pose, para andar sem redesenhar a tela inteira
const HeroView = memo(HeroModel);
const Villager = memo(function Villager({ n, night, refs }) {
  const [pose, setPose] = useState({ walk: false, left: false });
  return (
    <div
      ref={(el) => {
        refs.current[n.id] = el;
        if (el) el.pwPose = setPose;
      }}
      className={`pw-hero pw-npc ${night ? "night" : ""}`}
    >
      <HeroView hero={n.hero} cls={n.hero.cls} skinPath={npcSkinPath(n.id)} pose={pose.walk ? "walk" : null} flip={pose.left} />
      <span className="pw-npc-name">{n.name}</span>
    </div>
  );
});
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
    return v && KEEP_PLACES.includes(v.where) ? v : null;
  } catch {
    return null;
  }
}
function savePlace(p) {
  try {
    if (!KEEP_PLACES.includes(p.where)) localStorage.removeItem(PLACE_KEY);
    else localStorage.setItem(PLACE_KEY, JSON.stringify({ where: p.where, x: Math.round(p.x), y: Math.round(p.y), fx: Math.round(p.fx), fy: Math.round(p.fy), fdir: p.fdir, face: p.face }));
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
  const works = hasWorks(kind)
    ? [
        { id: "mine", where: "out", x: MINE_X, y: GROUND, w: 30, label: "Entrar na mina", act: "toMine" },
        { id: "mill", where: "out", x: MILL_X, y: GROUND, w: 30, label: "Entrar na madeireira", act: "toWoods" }
      ]
    : [];
  return [
    ...list,
    { id: "toVillage", where: "out", x: villageSignX(kind) - 2, y: GROUND, up: 112, w: 40, label: "Ir para a vila", act: "toVillage" },
    ...works,
    { id: "applePole", where: "out", x: POLE_X + 6, y: GROUND, w: 36, label: "Pegar a vara de colher maçãs", act: "pole" },
    ...VILLAGE_SPOTS,
    ...CANOPY_SPOTS
  ];
}

const FACE = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const FARM_REACH = 3; // o mouse alcança até 3 quadradinhos do personagem
// distância do personagem até o meio do quadradinho (justo mesmo parado na divisa)
const farmInReach = (c, r, p) => Math.abs((c + 0.5) * 32 - p.fx) <= (FARM_REACH + 0.6) * 32 && Math.abs((r + 0.5) * 32 - (p.fy - 4)) <= (FARM_REACH + 0.6) * 32;
// barra de itens (roda do mouse ou clique): 5 fixos + a 1ª fileira do inventário
// 1 = interagir · 2 = usar o que está na mão · 3 = comer / consumir
// barra de itens = os 10 primeiros espaços da bolsa (ferramentas também são itens)
const HOT_LEN = HOT_SIZE;
const seedSlotOf = (g) => g.inv.findIndex((s) => s && s.id === "tool:seed");
const HOT_KEY = "pw-hotbar";
const HOT_ON_KEY = "pw-hotbar-on";
const HIT_EVERY = 430; // segurando: um golpe a cada 0,43 s
const RUN = 1.5; // toque duplo na direção: corre 1,5x
const DOUBLE_TAP = 300;
// ataque de cada classe (Num 2)
const ATTACK = { wizard: "spell", archer: "arrow", warrior: "sword", elf: "leaves" };
// o que um espaço da bolsa vira na mão
const heldOf = (s, where, g) => {
  if (!s) return { id: "empty" };
  if (String(s.id).startsWith("tool:")) {
    const t = s.id.slice(5);
    // na madeireira, o saco de sementes vira a muda de árvore
    if (where === "woods" && t === "seed") return { id: "item", item: { id: "wood:muda", n: countItem(g, "wood:muda") }, info: itemInfo("wood:muda") };
    return { id: t };
  }
  return { id: "item", item: s, info: itemInfo(s.id) };
};
const buildMidArt = (kind, season) => art(`mid:${kind}`, `${kind}|${season}`, () => buildMid(kind, season));
const heldAt = (i, g, where) => heldOf(g.inv[i], where, g);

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
  const zoomRef = useRef(clamp(parseFloat(readLS(ZOOM_KEY, "1")) || 1, ZOOM_MIN, ZOOM_MAX));
  const fitRef = useRef(() => {});
  const frog = useRef({ pad: 2, x: 0, y: LAKE_SURF - 1, air: false, next: 3, jump: null, croak: false, croakAt: 5 });
  const splashes = useRef([]);
  const hoverTile = useRef(null);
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
  const [hot, setHotState] = useState(() => clamp(parseInt(readLS(HOT_KEY, "0"), 10) || 0, 0, HOT_LEN - 1));
  const hotRef = useRef(hot);
  hotRef.current = hot;
  const setHot = useCallback((i) => {
    const n = ((i % HOT_LEN) + HOT_LEN) % HOT_LEN;
    hotRef.current = n;
    setHotState(n);
    writeLS(HOT_KEY, String(n));
  }, []);
  // vara de colher maçãs: held = na mão · ang = inclinação (← →)
  const pole = useRef({ held: false, ang: 0, apple: -9, msgAt: 0 });
  const [poleHeld, setPoleHeld] = useState(false);
  const swingAt = useRef(-9);
  const swingKind = useRef("bonk");
  const rodHeld = useRef(false); // a vara está presa numa posição da pesca
  const playAct = useCallback((kind) => playAction(heroRef.current, kind), []);
  // barra de itens escondida até apertar o 8 do teclado da direita
  const [hotOn, setHotOn] = useState(() => readLS(HOT_ON_KEY, "0") === "1");
  const hotOnRef = useRef(hotOn);
  hotOnRef.current = hotOn;
  const shots = useRef([]); // flechas, feitiços e folhas voando
  const lastAttack = useRef(-9);
  const [chestOpen, setChestOpen] = useState(false);
  const [forgeOpen, setForgeOpen] = useState(false);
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
  }, [season]);

  // inventário (4), loja e conversas
  const [invOpen, setInvOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(false); // balcão do Alberto, o Anfíbio
  const [bubble, setBubble] = useState(null); // { npc, text }
  const bubbleRef = useRef(null);
  const npcRefs = useRef({});
  const npcState = useRef(null);
  if (!npcState.current) {
    npcState.current = Object.fromEntries(NPCS.map((n, i) => [n.id, { x: n.x0 + ((n.x1 - n.x0) * ((i * 37) % 10)) / 10, dir: i % 2 ? 1 : -1, wait: 0, moving: false }]));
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
  // vila, lojinha, ferraria e torre: cada uma só é desenhada quando alguém entra nela
  const villageArt = useMemo(() => {
    const world = () => art("village", season, () => buildVillage(season));
    const shop = () => art("shop", season, () => buildShop(season));
    const forge = () => art("forge", season, () => buildForge(season));
    const mage = () => art("mage", season, () => buildMage(season));
    return {
      get far() { return art("villageFar", season, () => buildFar("campo", season, false)); },
      get mid() { return buildMidArt("campo", season); },
      get world() { return world().c; },
      get lights() { return world().lights; },
      get shop() { return shop().c; },
      get shopLights() { return shop().lights; },
      get shopFront() { return art("shopFront", "", buildShopFront); },
      get forge() { return forge().c; },
      get forgeLights() { return forge().lights; },
      get forgeFront() { return art("forgeFront", "", buildForgeFront); },
      get mage() { return mage().c; },
      get mageLights() { return mage().lights; }
    };
  }, [season]);
  const villageGrids = useMemo(() => ({ village: villageSolid(), shop: shopSolid(), mage: mageSolid(), canopy: canopySolid() }), []);
  const [sitting, setSitting] = useState(false);
  const [gazing, setGazing] = useState(false);
  const gaze = useRef({ k: 0, target: 0 });
  // pesca: idle · charge (medindo a força) · cast · wait · bite (!) · game (minigame)
  const fishing = useRef({ phase: "idle" });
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
    get farmArt() { return art("farm", `${season}|${farmLv}`, () => buildFarm(season, farmLv)); },
    get mineArt() { return art("mine", `${mineLv}`, () => buildMine(mineLv)); },
    get woodsArt() { return art("woods", `${season}|${woodsLv}`, () => buildWoods(season, woodsLv)); },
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
  const firstKind = useRef(true);
  useEffect(() => {
    if (firstKind.current) {
      firstKind.current = false;
      return;
    }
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
  const camBase = (p, v) => {
    const { cw, ch } = v;
    if (isTop(p.where)) {
      const { x, y, w: MW, h: MH } = topBox(p.where, artRef.current.levels[p.where]);
      const cam = MW <= cw ? x + (MW - cw) / 2 : clamp(p.fx - cw / 2, x, x + MW - cw);
      const camY = MH <= ch ? y + (MH - ch) / 2 : clamp(p.fy - 24 - ch / 2, y, y + MH - ch);
      return { cam, top: -camY };
    }
    const worldW = p.where === "out" ? OUT_W : p.where === "village" ? VILLAGE_W : p.where === "canopy" ? CANOPY_W : IN_W;
    const cam = worldW <= cw ? (worldW - cw) / 2 : clamp(p.x - cw / 2, 0, worldW - cw);
    // na vila a câmera sobe a árvore junto com o herói
    if (p.where === "village") return { cam, top: clamp(Math.round(ch * 0.7 - footY(p)), ch - VB, VPAD) };
    let top = ch >= VH ? Math.round((ch - VH) * 0.62) : Math.round(ch * 0.62 - p.y);
    // sempre com o herói à vista (mergulhando no lago, na varanda...)
    if (p.y + top > ch - 14) top = ch - 14 - p.y;
    if (p.y - 48 + top < 6) top = 54 - p.y;
    return { cam, top: clamp(top, ch - VB, PAD) };
  };
  const camClamp = (p, v, cam, top) => {
    const { cw, ch } = v;
    if (isTop(p.where)) {
      const camY = -top;
      const { x, y, w: MW, h: MH } = topBox(p.where, artRef.current.levels[p.where]);
      return {
        cam: MW <= cw ? x + (MW - cw) / 2 : clamp(cam, x - 40, x + MW - cw + 40),
        top: -(MH <= ch ? y + (MH - ch) / 2 : clamp(camY, y - 40, y + MH - ch + 40))
      };
    }
    const worldW = p.where === "out" ? OUT_W : p.where === "village" ? VILLAGE_W : p.where === "canopy" ? CANOPY_W : IN_W;
    return {
      cam: worldW <= cw ? (worldW - cw) / 2 : clamp(cam, 0, worldW - cw),
      top: clamp(top, Math.min(ch - VB, 0), p.where === "village" ? VPAD : PAD)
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
      const s = base * zoomRef.current;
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
    const next = clamp(z, ZOOM_MIN, ZOOM_MAX);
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
  const farmUse = useCallback(
    (toolId, c, r) => {
      const lv = placeLevel(gardenRef.current, "farm");
      if (isFarmSign(c, r, lv)) return openSignRef.current("farm");
      const idx = bedIndex(c, r, lv);
      if (toolId === "hand") {
        if (isGate(c, r, lv) || r > farmLayout(lv).fence.r1) return leaveFarm();
        if (idx >= 0) {
          const res = updateGarden((g) => harvestAt(g, idx));
          if (res.ok) {
            playAct("grab");
            sfx.play(res.big ? "catch" : "pop");
            say(`${CROPS[res.crop].icon} ${tx("Colheu")} ${res.n > 1 ? `${res.n} ` : ""}${tx(res.big ? itemInfo(`big:${res.crop}`).name : CROPS[res.crop].name).toLowerCase()}!`);
          } else if (res.msg) say(tx(res.msg));
          else say(tx("Terra vazia: escolha a semente na barra e aperte Num3"));
          return;
        }
        if (isWell(c, r, lv)) return say(tx("Com o regador na mão, aperte Num3 para encher"));
        return;
      }
      if (toolId === "seed") {
        if (idx < 0) return say(tx("Plante na terra arada dos canteiros"));
        const res = updateGarden((g) => plantAt(g, idx));
        if (res.ok) {
          playAct("grab");
          sfx.play(res.big ? "catch" : "dig");
          if (res.big) say(`${CROPS[res.crop].icon} ${tx("As 4 viraram uma planta gigante")}: ${tx(itemInfo(`big:${res.crop}`).name)}!`);
        } else if (res.msg) say(tx(res.msg));
        return;
      }
      if (toolId === "can") {
        if (isWell(c, r, lv)) {
          updateGarden((g) => ({ g: refillCan(g), ok: true }));
          playAct("dip");
          sfx.play("splash");
          return say(`💧 ${tx("Regador cheio!")}`);
        }
        if (idx < 0) return say(tx("Regue a terra dos canteiros (ou encha no poço)"));
        const res = updateGarden((g) => waterAt(g, idx, seasonRef.current));
        if (res.ok) {
          playAct("water");
          sfx.play("water");
          const now = performance.now() / 1000;
          for (let k = 0; k < 8; k++) splashes.current.push({ x: c * FT + 8 + Math.random() * 16, y: r * FT + 10 + Math.random() * 10, vy: -20 - Math.random() * 25, vx: -10 + Math.random() * 20, t0: now });
        } else if (res.msg) say(tx(res.msg));
      }
    },
    [leaveFarm, playAct, say, updateGarden]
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
    if (h.tool === "pick" || h.tool === "axe") playAct("chop");
    if (zone === "mine") {
      const i = oreAt(c, r, lv);
      if (i < 0 || minedToday(G, now).includes(i)) return say(tx(h.tool === "pick" ? "Bata a picareta num minério" : "Aqui só se usa a picareta (escolha na barra)"));
      if (h.tool !== "pick") return say(tx("Escolha a picareta na barra para quebrar o minério"));
      const type = oreTypeAt(todayKey(now), i);
      const key = `mine:${i}`;
      const n = (zoneHits.current[key] || 0) + 1;
      shakeAt.current = { key, t: performance.now() / 1000 };
      chips(ORES[type].color === "#111827" ? "#4b5563" : ORES[type].color);
      if (n < oreHits(G, type)) {
        zoneHits.current[key] = n;
        return sfx.play("clink");
      }
      delete zoneHits.current[key];
      const res = updateGarden((g) => mineOre(g, i, now));
      if (res.ok) {
        sfx.play("crack");
        say(`+1 ${tx(ORES[res.type].name)}`);
      } else if (res.msg) say(tx(res.msg));
      return;
    }
    // madeireira
    const i = treeAt(c, r, lv);
    if (i < 0) return say(tx("Use o machado nas árvores (e plante mudas nos tocos)"));
    const trees = woodsTrees(G, TREE_SPOTS.length);
    const stage = treeStage(trees[i], now);
    // no toco: planta uma muda do inventário (não precisa estar na mão)
    if (stage < 0 || (h.id === "item" && h.item.id === "wood:muda")) {
      if (stage >= 0) return say(tx("Já tem árvore aqui"));
      // acabou de derrubar: não planta sem querer com o Num3 segurado
      const holdingMuda = h.id === "item" && h.item.id === "wood:muda";
      if (!holdingMuda && performance.now() - (zoneHits.current.felledAt || 0) < 1500) return;
      const res = updateGarden((g) => plantTree(g, i, TREE_SPOTS.length, now));
      if (res.ok) {
        playAct("grab");
        sfx.play("dig");
        say(tx("Muda plantada! Em 3 dias vira árvore"));
      } else if (res.msg) say(tx(res.msg));
      return;
    }
    if (h.tool !== "axe") return say(tx("Escolha o machado na barra para cortar"));
    if (stage < 3) return say(`${tx("Ainda crescendo")}: ${tx(["Muda", "Broto", "Árvore jovem"][stage])}`);
    const key = `woods:${i}`;
    const n = (zoneHits.current[key] || 0) + 1;
    shakeAt.current = { key, t: performance.now() / 1000 };
    chips("#c48a52");
    if (n < treeHits(G)) {
      zoneHits.current[key] = n;
      return sfx.play("chop");
    }
    delete zoneHits.current[key];
    const res = updateGarden((g) => chopTree(g, i, TREE_SPOTS.length));
    zoneHits.current.felledAt = performance.now();
    if (res.ok) {
      sfx.play("fall");
      say(`+${res.wood} ${tx("madeira")}${res.muda ? ` · +${res.muda} ${tx(res.muda > 1 ? "mudas" : "muda")}` : ""}`);
    } else if (res.msg) say(tx(res.msg));
  };
  const farmTarget = () => {
    const p = st.current;
    const c = Math.floor(p.fx / FT);
    const r = Math.floor((p.fy - 4) / FT);
    const [dx, dy] = FACE[p.fdir] || FACE.down;
    return { c: c + dx, r: r + dy };
  };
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
      if (e.target.closest && e.target.closest(".pw-panel, .pw-win-back, .pw-fishgame, .sanc-pad, .pw-joy")) return;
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
        if (!drag.moved && !drag.held && isTop(st.current.where)) {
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
          else if (farmInReach(c, row, p)) {
            if (c !== pc || row !== pr) p.fdir = Math.abs(c - pc) >= Math.abs(row - pr) ? (c > pc ? "right" : "left") : row > pr ? "down" : "up";
            if (p.fdir === "left") p.face = -1;
            if (p.fdir === "right") p.face = 1;
            farmToolRef.current(c, row);
          } else say(tx("Chegue mais perto"));
        }
        drag = null;
        setDragging(false);
      }
    };
    const onHover = (e) => {
      if (!isTop(st.current.where)) return;
      const v = view.current;
      const r = wrap.getBoundingClientRect();
      hoverTile.current = { c: Math.floor((v.cam + (e.clientX - r.left) / v.s) / FT), r: Math.floor(((e.clientY - r.top) / v.s - v.top) / FT) };
    };
    const onLeave = () => (hoverTile.current = null);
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
      wrap.removeEventListener("pointerleave", onLeave);
    };
  }, [setZoom, say]);
  const farmToolRef = useRef(() => {});
  // clique num quadradinho da horta: usa o item da mão (regador, semente) ou colhe
  farmToolRef.current = (c, r) => {
    const h = toolOfHeld();
    if (st.current.where !== "farm") return h.tool === "weapon" ? attack() : zoneUse(h, c, r);
    if (h.tool === "weapon") return attack();
    if (h.seed && h.seed !== gardenRef.current.seed) updateGarden((g) => ({ g: { ...g, seed: h.seed }, ok: true }));
    farmUse(h.tool === "seed" || h.tool === "can" ? h.tool : "hand", c, r);
  };
  const hotStepRef = useRef(() => {});
  hotStepRef.current = (d) => hotOnRef.current && hotPickRef.current(hotRef.current + d);
  // escolheu um espaço (1 a 9 e 0 de cima, roda ou clique); com a barra escondida, mostra o nome
  const hotPickRef = useRef(() => {});
  hotPickRef.current = (i) => {
    // só troca de ferramenta com a barra de itens aberta (Num8)
    if (!hotOnRef.current) {
      say(tx("Abra a barra de itens (Num8) para trocar de ferramenta"));
      return;
    }
    setHot(i);
    sfx.play("tick");
    if (!hotOnRef.current) say(hotLabelRef.current(heldAt(((i % HOT_LEN) + HOT_LEN) % HOT_LEN, gardenRef.current, st.current.where)));
  };
  const toggleHotRef = useRef(() => {});
  toggleHotRef.current = () => {
    const v = !hotOnRef.current;
    hotOnRef.current = v;
    setHotOn(v);
    writeLS(HOT_ON_KEY, v ? "1" : "0");
    sfx.play(v ? "open" : "close");
  };
  const hotLabelRef = useRef(() => "");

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
        case "fromCanopy":
          sfx.play("branch");
          p.sitting = false;
          setSitting(false);
          transition((q) => {
            q.where = "in";
            q.x = 366;
            q.y = 120;
            q.face = -1;
          });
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
        case "cauldron":
          sfx.play("water");
          say(nightRef.current ? tx("Blub, blub... o Mestre Nilson está de olho na receita") : tx("Blub, blub... O Mestre Nilson está passeando pela vila. À noite ele volta"));
          break;
        case "smith":
          sfx.play("open");
          keys.current.clear();
          setBubble({ npc: SMITH.id, text: SMITH.lines[Math.floor(Math.random() * SMITH.lines.length)], until: Date.now() + 3200 });
          setForgeOpen(true);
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
              setBubble({ npc: n.id, text: "Tome, jovem: o Orbe Casateleportador! Já coloquei no seu anel. Aperte 6 para voltar para casa.", until: Date.now() + 5200 });
              say(`🔮 ${tx("Você ganhou o Orbe Casateleportador!")}`);
              break;
            }
            if (Math.random() < 0.4) {
              setBubble({ npc: n.id, text: "Os outros dois orbes ainda dormem... volte no futuro.", until: Date.now() + 3800 });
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
          const other = find(artRef.current.spots, s.act === "up" ? "down" : "up");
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
        case "chest":
          sfx.play("open");
          keys.current.clear();
          setChestOpen(true);
          break;
        case "hero":
          sfx.play("open");
          window.dispatchEvent(new Event("orbe-open-hero-menu"));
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

  /* ---------- pesca ---------- */
  const canFish = () => {
    const p = st.current;
    const L = artRef.current.lake;
    return p.where === "out" && L && !p.swim && !p.air && !p.climb && Math.abs(p.y - GROUND) < 6 && p.x > L.x0 - 70 && p.x < L.x1 + 70;
  };
  const startFishGame = () => {
    const F = fishing.current;
    const G = newFishGame(F.fish);
    fishing.current = { ...F, phase: "game", G, at: performance.now(), seen: null, side: F.bx > st.current.x ? 1 : -1 };
    keys.current.clear();
    sfx.play("splash");
    setFishGame({ fish: G.fish, rules: G.rules, phase: G.phase, side: fishing.current.side, note: "", lines: G.lines, pulls: 0, result: "" });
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
      if (!canFish()) return say(tx("Vá até a beira do lago para pescar"));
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
    const L = artRef.current.lake;
    const dir = p.x < (L.x0 + L.x1) / 2 ? 1 : -1;
    p.face = dir;
    const bx = p.x + dir * (24 + power * 200);
    if (bx < L.x0 + 6 || bx > L.x1 - 6) {
      fishing.current = { phase: "idle" };
      return say(tx(power < 0.5 ? "Fraco demais: o anzol caiu na terra" : "Longe demais!"));
    }
    sfx.play("cast");
    fishing.current = { phase: "cast", t0: now, bx, power };
  };
  const fishApi = useRef({});
  fishApi.current = { press: fishPress, release: fishRelease, tap: fishTap, quit: quitFishGame };

  /* ---------- barra de itens: 2 usa o que está na mão, 3 come ---------- */
  const toolOfHeld = () => {
    const h = heldAt(hotRef.current, gardenRef.current, st.current.where);
    if (h.id === "item" && h.info.kind === "seed") return { ...h, tool: "seed", seed: h.info.crop.id };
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
  heroClsRef.current = hero.cls;
  // Num 2: ataca com a arma da classe (arqueiro: flecha · mago: feitiço · guerreiro: espada · elfa: folhas)
  const attack = () => {
    if (fishing.current.phase === "game") return;
    const now = performance.now() / 1000;
    if (now - lastAttack.current < 0.32) return;
    lastAttack.current = now;
    const h = toolOfHeld();
    const p = st.current;
    if (h.tool !== "weapon") return swing(h.id === "empty" || h.tool === "hand" ? "punch" : h.tool === "pick" || h.tool === "axe" ? "chop" : "bonk"); // sem a arma: bate com o que tem na mão
    const kind = ATTACK[heroClsRef.current] || "sword";
    if (kind === "sword") return swing("slash");
    playAct(kind === "arrow" ? "bow" : "cast");
    // o tiro sai no momento em que o braço solta
    setTimeout(() => {
      const farm = isTop(p.where);
      const [dx, dy] = farm ? FACE[p.fdir] || FACE.down : [p.face || 1, 0];
      const x = farm ? p.fx : p.x;
      const y = farm ? p.fy - 12 - p.z : p.y - 14;
      const speed = kind === "arrow" ? 280 : kind === "spell" ? 170 : 150;
      shots.current.push({ kind, x: x + dx * 14, y, vx: dx * speed, vy: dy * speed + (kind === "arrow" && !farm ? -45 : 0), t0: performance.now() / 1000, where: p.where, grav: kind === "arrow" && !farm });
      sfx.play(kind === "arrow" ? "bow" : kind === "spell" ? "spell" : "leaves");
    }, 170);
  };
  // Num 3: usa o item da mão (joga a vara, rega, planta, come verduras e maçãs...)
  const useItem = (phase = "down") => {
    if (fishing.current.phase === "game") return phase === "down" && fishTap();
    const h = toolOfHeld();
    const p = st.current;
    const farm = isTop(p.where);
    if (farm && phase === "down") {
      const tgt = farmTarget();
      if (isSign(p.where, tgt.c, tgt.r, placeLevel(gardenRef.current, p.where))) return openSignRef.current(p.where);
    }
    if (farm && p.where !== "farm" && phase === "down" && h.tool !== "weapon" && !(h.id === "item" && EDIBLE[h.item.id])) {
      const tgt = farmTarget();
      return zoneUse(h, tgt.c, tgt.r);
    }
    if (h.tool === "rod") {
      if (farm) return phase === "down" && say(tx("Pesque na beira do lago"));
      return phase === "down" ? fishPress() : fishRelease();
    }
    if (phase !== "down") return;
    if (h.tool === "weapon") return attack();
    if (h.id === "item" && EDIBLE[h.item.id]) {
      const r = updateGarden((g) => eatItem(g, h.item.id));
      if (r.ok) {
        playAct("eat");
        sfx.play("eat");
        say(`${tx("Nham! Comeu")}: ${tx(h.info.name).toLowerCase()}`);
      }
      return;
    }
    if (h.seed && h.seed !== gardenRef.current.seed) updateGarden((g) => ({ g: { ...g, seed: h.seed }, ok: true }));
    if (farm) {
      const tgt = farmTarget();
      if (h.tool === "seed" || h.tool === "can" || h.tool === "hand") return farmUse(h.tool, tgt.c, tgt.r);
    } else if (h.tool === "can") {
      if (canFish()) {
        updateGarden((g) => ({ g: refillCan(g), ok: true }));
        playAct("dip");
        sfx.play("splash");
        return say(tx("Regador cheio!"));
      }
      playAct("water");
      return say(tx("Regue as plantas na horta (ou encha o regador na beira do lago)"));
    } else if (h.tool === "seed") return say(tx("Plante na horta: entre pelo portão da horta"));
    else if (h.tool === "pick" || h.tool === "axe") {
      swing("chop");
      return say(tx(h.tool === "pick" ? "A picareta quebra os minérios da mina" : "O machado corta as árvores da madeireira"));
    }
    else if (h.tool === "hand") return say(tx("Mão vazia: escolha um item (1 a 9, roda do mouse ou a barra)"));
    if (h.id === "item") return say(tx("Isso não dá para usar aqui: venda na lojinha da vila"));
    if (h.id === "empty") say(tx("Espaço vazio na barra"));
  };
  const heldApi = useRef({});
  // segurar Num3 (ou o mouse) com picareta/machado na mina/madeireira: continua batendo
  const canRepeat = () => {
    const w0 = st.current.where;
    const t0 = toolOfHeld().tool;
    return (w0 === "mine" && t0 === "pick") || (w0 === "woods" && t0 === "axe");
  };
  heldApi.current = { attack, use: useItem, canRepeat };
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
    say(`🔮 ${tx("Casateleportador!")}`);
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
    if (s && UPISH.includes(s.act)) actRef.current(s);
    else jump();
  };
  const downAt = useRef(0);
  const downAction = () => {
    const s = spotRef.current;
    const p = st.current;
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
      if (nearSign) openSignRef.current("farm");
      else if (s && s.act === "leaveTop") leaveFarm();
      else farmKeyRef.current("hand");
    }
    else if (isTop(w0)) {
      const tgt = farmTarget();
      if (isSign(w0, tgt.c, tgt.r, 1)) openSignRef.current(w0);
      else if (isZoneGate(tgt.c, tgt.r) || tgt.r > ZONE_SIGN.r) leaveFarm();
      else if (nearSign) openSignRef.current(w0);
      else say(tx(w0 === "mine" ? "Picareta na mão + Num3 quebra o minério · saída embaixo" : "Machado na mão + Num3 corta a árvore · saída embaixo"));
    }
    else if (pole.current.held && (!s || s.act === "pole")) returnPole();
    else if (s) actRef.current(s);
  };
  const press1Ref = useRef(press1);
  press1Ref.current = press1;

  /* ---------- teclado ---------- */
  useEffect(() => {
    const blocked = (e) => e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target) || isTyping(document.activeElement) || modalOpen();
    // ← → não andam (só A e D): com a vara de maçãs inclinam; com arma/equipamento viram o personagem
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
        else if (space || raw === "enter" || num === "1" || num === "3") fishApi.current.tap();
        return;
      }
      if (raw === "+" || raw === "=" || raw === "-" || code === "NumpadAdd" || code === "NumpadSubtract" || num === "0") {
        stop();
        setZoom(num === "0" ? 1 : zoomRef.current * (raw === "-" || code === "NumpadSubtract" ? 1 / 1.25 : 1.25));
        return;
      }
      if (dg) {
        stop();
        if (!e.repeat) hotPickRef.current(dg[1] === "0" ? 9 : +dg[1] - 1);
        return;
      }
      // Num 8: mostra / esconde a barra de itens
      if (num === "8") {
        stop();
        if (!e.repeat) toggleHotRef.current();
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
        if (!e.repeat) heldApi.current.attack();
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
      if (num === "4") {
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
        if ((raw === "q" || raw === "tab") && st.current.where === "farm") {
          stop();
          if (!e.repeat) {
            const res = updateGarden((g) => ({ g: nextSeed(g), ok: true }));
            sfx.play("tick");
            const k = seedSlotOf(res.g);
            if (hotOnRef.current && k >= 0 && k < HOT_LEN) setHot(k);
            say(`${CROPS[res.g.seed].icon} ${tx("Semente")}: ${tx(CROPS[res.g.seed].name)}`);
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
      if (k) {
        stop();
        if (!e.repeat) tapRun(k);
        keys.current.add(k);
        return;
      }
      if (space) {
        stop();
        if (!e.repeat) jump();
      }
    };
    const onUp = (e) => {
      const raw = (e.key || "").toLowerCase();
      const k = MOVE[raw];
      if (k) {
        keys.current.delete(k);
        if (!["a", "d", "w", "s"].some((x) => keys.current.has(x))) st.current.run = false;
      }
      if (raw === "arrowleft") keys.current.delete("tl");
      if (raw === "arrowright") keys.current.delete("tr");
      const num = numOf(e);
      if (num === "3") {
        clearInterval(holdHit.current);
        heldApi.current.use("up");
      }
      if (isTop(st.current.where)) {
        if (isJumpKey(e) && st.current.vz > 0) st.current.vz *= CUT_JUMP;
      } else if ((isJumpKey(e) || raw === "w" || raw === "arrowup") && st.current.vy < 0 && !st.current.swim) st.current.vy *= CUT_JUMP;
    };
    const clear = () => {
      keys.current.clear();
      clearInterval(holdHit.current);
      st.current.run = false;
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
          : p.where === "shop" || p.where === "forge" || p.where === "mage"
            ? [artRef.current.villageGrids[p.where === "mage" ? "mage" : "shop"], GRID_SHOP]
            : p.where === "canopy"
              ? [artRef.current.villageGrids.canopy, GRID_CANOPY]
              : [artRef.current.grids.in, GRID_IN];
    const boxHits = (p, x, y) => {
      if (p.drop && y < p.drop) return false; // atravessando a plataforma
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
    const boundsOf = (p) => (p.where === "out" ? SCENES[artRef.current.kind].bounds : p.where === "village" ? VILLAGE_BOUNDS : p.where === "shop" || p.where === "forge" ? SHOP_BOUNDS : p.where === "mage" ? MAGE_BOUNDS : p.where === "canopy" ? CANOPY_BOUNDS : IN_BOUNDS);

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
      const ctx = { level, mined: minedToday(G), trees: woodsTrees(G, TREE_SPOTS.length), now: Date.now() };
      return pts.some(([px0, py0]) => zoneSolid(w0, Math.floor(px0 / FT), Math.floor(py0 / FT), ctx));
    };
    // pulo na vista de cima: sobe e desce no lugar (z = altura do chão), andando ou parado
    const updateHop = (p, dt) => {
      p.buffer -= dt;
      if (p.buffer > 0 && p.z <= 0 && !p.busy) {
        p.buffer = 0;
        p.vz = TOP_JUMP;
        p.z = 0.01;
        sfx.play("jump");
      }
      if (p.z <= 0) return;
      p.vz -= GRAVITY * dt;
      p.z += p.vz * dt;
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
      const k = (FARM_SPEED * (p.run ? RUN : 1) * dt * Math.min(1, len)) / len;
      const mx = dx * k;
      const my = dy * k;
      if (Math.abs(dx) >= Math.abs(dy)) {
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
        const wants = keys.current.size > 0 || p.buffer > 0 || p.analog;
        if (!wants) return;
        p.sitting = false;
        setSitting(false);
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
      const L = p.where === "out" ? artRef.current.lake : null;
      const wasSwim = p.swim;
      p.swim = Boolean(L && p.x > L.x0 && p.x < L.x1 && p.y > LAKE_SURF + 3);
      if (p.swim && !wasSwim) sfx.play("splash");
      let dir = p.busy ? 0 : (keys.current.has("d") ? 1 : 0) - (keys.current.has("a") ? 1 : 0);
      let speed = MAX_SPEED * (p.swim ? SWIM_SPEED : p.run ? RUN : 1);
      if (!dir && !p.busy && p.analog) {
        dir = Math.sign(p.analog);
        speed *= Math.min(1, Math.abs(p.analog));
      }
      const ctl = p.air && !p.swim ? AIR_CONTROL : 1;
      p.vx = dir ? approach(p.vx, dir * speed, ACCEL * ctl * dt) : approach(p.vx, 0, DECEL * ctl * dt);
      if (dir) p.face = dir;

      // anda para os lados (sobe degraus de 1 bloco)
      const dx = p.vx * dt;
      const nx = Math.max(1, Math.ceil(Math.abs(dx)));
      for (let i = 0; i < nx; i++) {
        const tx0 = p.x + dx / nx;
        if (!boxHits(p, tx0, p.y)) {
          p.x = tx0;
          continue;
        }
        // sobe degrau de 1 bloco; nadando perto da margem, sobe até 4 (sai da água)
        let stepped = false;
        const maxStep = p.swim ? TILE * 4 : TILE;
        if (!p.air || p.swim) {
          for (let h = TILE; h <= maxStep; h += TILE) {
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
          break;
        }
      }
      // descendo a ponte de corda: o pé acompanha a tábua
      if (p.where === "village" && !p.air && p.vy === 0 && dx && !boxHits(p, p.x, p.y + 0.5) && boxHits(p, p.x, p.y + TILE + 0.5)) p.y += TILE;
      const [a, b] = boundsOf(p);
      if (p.x < a || p.x > b) {
        p.x = clamp(p.x, a, b);
        p.vx = 0;
      }

      // pulo, nado e gravidade
      const grounded = boxHits(p, p.x, p.y + 0.5);
      p.buffer -= dt;
      p.coyote = grounded ? COYOTE : p.drop ? 0 : p.coyote - dt;
      if (p.swim) {
        // na água: afunda devagar; Espaço dá uma braçada para cima
        if (!p.busy && p.buffer > 0) {
          p.vy = -SWIM_STROKE;
          p.buffer = 0;
          sfx.play("water");
        }
        p.vy = Math.min(SWIM_SINK, p.vy + GRAVITY * 0.22 * dt);
      } else if (!p.busy && p.buffer > 0 && p.coyote > 0) {
        p.vy = -JUMP_SPEED;
        p.coyote = 0;
        p.buffer = 0;
        sfx.play("jump");
      }
      if (!grounded || p.vy < 0) {
        if (!p.swim) p.vy += GRAVITY * (p.vy > 0 ? FALL_MULT : 1) * dt;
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
      } else p.vy = 0;
      p.air = !boxHits(p, p.x, p.y + 0.5);
      // caiu do mundo: volta para a porta
      if (p.y > VB + 60) {
        const door = artRef.current.spots.find((s) => s.id === ({ out: "door", village: "home", shop: "shopexit", forge: "forgeexit", mage: "mageexit" }[p.where] || "exit"));
        p.x = door.x + 30;
        p.y = door.y;
        p.vy = 0;
      }
      updatePole(p, dt);
    };

    // vara de colher maçãs: ← → inclinam; a cestinha pega a maçã que encostar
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
      const list = appleSpots();
      for (let i = 0; i < list.length; i++) {
        if (!g.apples[i] || Math.hypot(list[i].x - mx, list[i].y - my) > 11) continue;
        const r = updateGarden((g2) => pickApple(g2, i));
        const now = performance.now();
        if (r.ok) {
          sfx.play("pick");
          P.apple = now / 1000;
          say(`${tx("Pegou uma maçã!")} (${appleCount(r.g)} ${tx("na árvore")})`);
        } else if (now - P.msgAt > 2500) {
          P.msgAt = now;
          say(tx(r.msg || "Inventário cheio"));
        }
        break;
      }
    };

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
        if (!farm && isNight && !W.snow && !W.rain && list.filter((q) => q.type === "fly").length < 14 && Math.random() < dt * 4) {
          list.push({ type: "fly", x: cam + Math.random() * cw, y: (p.where === "village" ? -view.current.top + ch * 0.4 : 120) + Math.random() * (p.where === "village" ? ch * 0.5 : 70), vx: 0, vy: 0, ph: Math.random() * 6, life: 8 + Math.random() * 6 });
        }
      }
      const indoor = p.where === "in" || p.where === "shop" || p.where === "forge" || p.where === "mage";
      if (indoor && list.length < 14 && Math.random() < dt * 1.2) {
        list.push({ type: "dust", x: 40 + Math.random() * (IN_W - 80), y: 40 + Math.random() * 160, vx: 2 - Math.random() * 4, vy: -1 - Math.random() * 2, ph: Math.random() * 6, life: 5 + Math.random() * 4 });
      }
      // bolhinhas saindo da boca de quem nada
      if (p.swim && p.y - 22 > LAKE_SURF + 6 && Math.random() < dt * 5) {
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
        const floor = farm ? Infinity : k === "ilha" && p.where === "out" ? VB : GROUND + 3;
        const dead = q.life !== undefined ? q.life <= 0 : q.y > floor;
        const wrong = indoor ? q.type !== "dust" : q.type === "dust";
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
        F.fish = pickFish();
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
        const seen = `${G.phase}|${note}|${G.lines}|${G.pulls}`;
        if (seen !== F.seen) {
          F.seen = seen;
          if (G.event && G.event !== F.heard) {
            F.heard = G.event;
            const snd = { pull: "reel", perfect: "clink", miss: "crack", dash: "splash", dive: "splash" }[G.event.type];
            if (snd) sfx.play(snd);
          }
          if (G.phase === "win" && !F.result) {
            const r = updateGarden((g) => addFish(g, G.fish.id));
            F.result = r.ok ? `${tx("Pescou")}: ${tx(G.fish.name)}!` : tx(r.msg);
            sfx.play(r.ok ? "catch" : "fail");
          } else if (G.phase === "lose" && !F.result) {
            F.result = tx(G.lines > 0 ? "Demorou demais: o peixe fugiu!" : "A linha arrebentou!");
            sfx.play("fail");
          }
          setFishGame({ fish: G.fish, rules: G.rules, phase: G.phase, side: F.side, note, lines: G.lines, pulls: G.pulls, result: F.result || "" });
        }
        if (fishCanvas.current) drawFishWheel(fishCanvas.current, G);
        if (fishClock.current) fishClock.current.style.transform = `scaleX(${(G.left / G.rules.time).toFixed(3)})`;
        if ((G.phase === "win" || G.phase === "lose") && G.t - G.phaseAt > ENDING) end();
      }
    };

    // moradores da vila: andam de um lado para o outro e param para conversar
    const updateNpcs = (dt) => {
      const p = st.current;
      if (p.where !== "village") return;
      const talking = bubbleRef.current && bubbleRef.current.until > Date.now() ? bubbleRef.current.npc : null;
      NPCS.forEach((n) => {
        const s = npcState.current[n.id];
        let moving = false;
        if (talking === n.id) {
          s.dir = p.x < s.x ? -1 : 1;
        } else if (s.wait > 0) s.wait -= dt;
        else {
          s.x += s.dir * n.speed * dt;
          moving = true;
          if (s.x < n.x0 || s.x > n.x1) {
            s.x = clamp(s.x, n.x0, n.x1);
            s.dir *= -1;
            s.wait = 1 + Math.random() * 2.5;
          } else if (Math.random() < dt * 0.15) s.wait = 1 + Math.random() * 2;
        }
        if (s.moving !== moving || s.lastDir !== s.dir) {
          s.moving = moving;
          s.lastDir = s.dir;
          const el = npcRefs.current[n.id];
          if (el && el.pwPose) el.pwPose({ walk: moving, left: s.dir < 0 });
          else s.lastDir = 0;
        }
      });
    };

    // sapinho: fica numa vitória-régia, coaxa e pula para outra de vez em quando
    const updateFrog = (t, L) => {
      const f = frog.current;
      if (!L) return null;
      if (f.jump) {
        const k = Math.min(1, (t - f.jump.t0) / f.jump.dur);
        f.x = f.jump.x0 + (f.jump.x1 - f.jump.x0) * k;
        f.y = LAKE_SURF - 2 - Math.sin(Math.PI * k) * 22;
        f.air = true;
        if (k >= 1) {
          f.jump = null;
          f.air = false;
          f.pad = f.jump_to;
          f.next = t + 3 + Math.random() * 5;
        }
      } else {
        f.x = lilyX(L, f.pad);
        f.y = LAKE_SURF - 2;
        if (f.next < 1) f.next = t + 2;
        f.croak = Math.sin(t * 9) > 0 && (t % 6) < 0.8;
        if (t > f.next) {
          let to = f.pad;
          while (to === f.pad) to = Math.floor(Math.random() * LILIES.length);
          f.jump_to = to;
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
          rect(g, 0, VH + top, cw, ch, "#5e3a1d");
        } else rect(g, 0, 0, cw, ch, "#24150a");
        g.save();
        g.translate(0, top);
        const V = artRef.current.villageArt;
        const raining = weatherRef.current.rain;
        if (L && out) {
          drawClouds(g, cw, cam, isNight, t);
          if (L.far) g.drawImage(L.far, Math.round(-900 - cam * FAR), -FAR_PAD);
          if (L.mid) g.drawImage(L.mid, Math.round(-900 - cam * MID), -PAD);
          g.drawImage(L.world, ox, -PAD);
          // maçãs na copa e a vara guardada ao lado da árvore
          drawApples(g, ox, gardenRef.current.apples);
          if (!pole.current.held) drawPoleRest(g, ox);
          // peixes no lago (a água da frente passa por cima deles)
          const lk = artRef.current.lake;
          if (lk) {
            if (fishRef.current.key !== artRef.current.kind) fishRef.current = { key: artRef.current.kind, list: makeFish(lk, Math.round((lk.x1 - lk.x0) / 70)) };
            updateFish(fishRef.current.list, lk, 1 / 60, t);
            drawFish(g, ox, fishRef.current.list);
          }
          if (artRef.current.kind === "praia") drawWaves(g, ox, t);
          const now = Date.now();
          drawOutsidePlants(g, ox, gardenRef.current.tiles, artRef.current.levels.farm, now, t, raining);
          drawParts(g, list, ox, t, false);
          rainTint(g, cw, ch);
          if (isNight) drawNight(g, cw, L.worldLights, ox, false, top);
        } else if (where0 === "village") {
          drawClouds(g, cw, cam, isNight, t);
          // subindo a árvore, a paisagem de longe desce mais devagar
          const lift = Math.round(clamp(top * 0.12, 0, 70));
          g.drawImage(V.far, Math.round(-900 - cam * FAR), -FAR_PAD - lift);
          g.drawImage(sceneImg(sceneSkinPath("campo", "mid")) || V.mid, Math.round(-900 - cam * MID), -PAD - Math.round(lift * 0.4));
          const skin = sceneImg(EXTRA_SCENES.vila);
          g.drawImage(skin && skin.width === VILLAGE_W ? skin : V.world, ox, -VPAD);
          drawRides(g, ox, 0, p.climb && p.climb.ride ? p.climb : null, false, t);
          drawRides(gf, ox, top, p.climb && p.climb.ride ? p.climb : null, true, t);
          drawParts(g, list, ox, t, false);
          rainTint(g, cw, ch);
          if (isNight) drawNight(g, cw, V.lights, ox, false, top);
        } else if (where0 === "canopy") {
          const C = artRef.current.canopyArt;
          drawClouds(g, cw, cam, isNight, t);
          // lá de cima a floresta fica bem lá embaixo
          if (L && L.far) g.drawImage(L.far, Math.round(-900 - cam * FAR * 0.5), -FAR_PAD + 120);
          g.drawImage(sceneImg(EXTRA_SCENES.copa) || C.c, ox, -PAD);
          drawParts(g, list, ox, t, false);
          rainTint(g, cw, ch);
          if (isNight) drawNight(g, cw, C.lights, ox, false, top);
        } else if (where0 === "mage") {
          g.drawImage(sceneImg(EXTRA_SCENES.torre) || V.mage, ox, 0);
          drawParts(g, list, ox, t, false);
          if (isNight) drawNight(g, cw, V.mageLights, ox, true, top);
          drawCauldron(g, ox, t);
        } else if (where0 === "forge") {
          g.drawImage(sceneImg(EXTRA_SCENES.ferraria) || V.forge, ox, 0);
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
            const tipX = hx2 + Math.round(face * (tip.c - 17.5));
            const tipY = hy2 - Math.round(39 - tip.r);
            if (F.phase === "charge") {
              const pw = 0.5 - 0.5 * Math.cos((t - F.t0) * 3.4);
              rect(gf, hx2 - face * 18 - 2, hy2 - 54, 5, 28, "#1f130a");
              rect(gf, hx2 - face * 18 - 1, hy2 - 27 - Math.round(pw * 26), 3, Math.round(pw * 26), pw > 0.72 ? "#22c55e" : pw > 0.4 ? "#facc15" : "#ef4444");
            } else {
              let bx = F.bx + ox;
              let by = LAKE_SURF - 1;
              if (F.phase === "cast") {
                const k = Math.min(1, (t - F.t0) / 0.55);
                bx = tipX + (F.bx + ox - tipX) * k;
                by = tipY + (LAKE_SURF - 1 - tipY) * k - Math.sin(Math.PI * k) * 42;
              } else if (F.phase === "bite" || F.phase === "game") by += Math.sin(t * 25) > 0 ? 2 : 0;
              else by += Math.sin(t * 2) > 0.6 ? 1 : 0;
              for (let k = 0; k <= 48; k++) {
                const f = k / 48;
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
          drawPole(gf, ox, Math.round(p.x), Math.round(p.y) - 16, pole.current.ang, t - pole.current.apple < 0.7);
          gf.restore();
        }
        // balcão da loja na frente do vendedor
        if (where0 === "shop") gf.drawImage(sceneImg(EXTRA_SCENES.balcao) || V.shopFront, ox, top);
        if (where0 === "forge") gf.drawImage(sceneImg(EXTRA_SCENES.ferrariaBalcao) || V.forgeFront, ox, top);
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
              : where0 === "village"
                ? artRef.current.villageArt.lights
                : where0 === "mage"
                  ? artRef.current.villageArt.mageLights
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
            el.pwPose({ walk: false, left });
          }
          return;
        }
        const ns = npcState.current[n.id];
        const nx = Math.round(ns.x) + ox;
        const ny = (n.y ?? GROUND) + top;
        // fora da tela não precisa ser desenhado
        const seen = nx > -50 && nx < cw + 50 && ny > -10 && ny < ch + 80;
        if (el.pwSeen !== seen) {
          el.pwSeen = seen;
          el.style.display = seen ? "" : "none";
        }
        if (!seen) return;
        el.style.transform = `translate(${(nx * v.s).toFixed(1)}px, ${(ny * v.s).toFixed(1)}px)`;
        setVar(el, "--pw-lit", (Math.round(litAt(ns.x, (n.y ?? GROUND) - 20) * 12) / 12).toFixed(2));
      });
      const SELLER = where0 === "forge" ? SMITH : VENDOR;
      const vEl = npcRefs.current[SELLER.id];
      if (vEl) {
        vEl.style.transform = `translate(${((SELLER.x + ox) * v.s).toFixed(1)}px, ${((FLOOR1_SHOP + top) * v.s).toFixed(1)}px)`;
        vEl.style.setProperty("--pw-lit", litAt(SELLER.x, FLOOR1_SHOP - 20).toFixed(2));
      }
      const bub = bubbleRef.current;
      const bEl = document.querySelector(".pw-wrap .pw-bubble");
      if (bub && bEl) {
        const shopNpc = bub.npc === VENDOR.id ? VENDOR : bub.npc === SMITH.id ? SMITH : null;
        const bx = shopNpc ? shopNpc.x : where0 === "mage" ? MAGE_SPOT.x : npcState.current[bub.npc] ? npcState.current[bub.npc].x : 0;
        const byy = shopNpc ? FLOOR1_SHOP : where0 === "mage" ? MAGE_SPOT.y : (NPCS.find((n) => n.id === bub.npc) || {}).y ?? GROUND;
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
        heroEl.classList.toggle("swimming", Boolean(p.swim));
        if (p.swim) {
          // deita na água para nadar; parado fica de pé, boiando; subindo empina, descendo mergulha
          const go = Math.abs(p.vx) > 8;
          const lean = go ? clamp(36 + p.vy * 0.3, 12, 52) : clamp(p.vy * 0.12, -6, 10);
          setVar(heroEl, "--swim-lean", `${Math.round(lean / 4) * 4 * p.face}deg`);
          heroEl.classList.toggle("swim-go", go);
        }
        heroEl.classList.toggle("fishing", fishing.current.phase !== "idle");
        heroEl.classList.toggle("sitting", Boolean(p.sitting));
        setVar(heroEl, "--pw-lit", isTop(where0) ? "0" : (Math.round(litAt(hx, hy - 20) * 12) / 12).toFixed(2));
        heroEl.style.opacity = String(Math.max(0, 1 - ease * 1.4));
      }
      const nextPose =
        isTop(where0) ? (p.z > 0 ? "jump" : p.moving ? "walk" : "idle") : p.climb ? p.climb.pose || "climb" : p.swim ? "swim" : p.air ? "jump" : Math.abs(p.vx) > 6 ? "walk" : "idle";
      if (nextPose !== p.pose) {
        p.pose = nextPose;
        setPose(nextPose);
      }
      setFacing((f) => (f === p.face ? f : p.face));

      // o que dá para usar aqui
      const s =
        isTop(where0) ? signSpotNear(p, artRef.current.levels[where0], gardenRef.current.tiles) : p.busy || p.climb || p.air || gz.k > 0.02
          ? null
          : artRef.current.spots.find((q) => q.where === p.where && Math.abs(p.x - q.x) < q.w / 2 + 6 && Math.abs(p.y - q.y) < 6) || npcSpotNear(p);
      if (s !== spotRef.current) {
        spotRef.current = s;
        setSpot(s);
      }
      const pr = promptRef.current;
      if (pr && s) pr.style.transform = `translate(${((s.x + ox) * v.s).toFixed(1)}px, ${((s.y - (s.up || 66) + top) * v.s).toFixed(1)}px)`;
    };

    // morador perto (para conversar com o 1)
    const npcSpots = Object.fromEntries(NPCS.map((n) => [n.id, { id: `npc:${n.id}`, where: "village", x: 0, y: n.y ?? GROUND, w: 30, label: `Conversar com ${n.name}`, act: "talk", npc: n }]));
    const mageSpot = { ...npcSpots.nilson, where: "mage", x: MAGE_SPOT.x, y: MAGE_SPOT.y };
    const npcSpotNear = (p) => {
      if (p.where === "mage") return nightRef.current && Math.abs(p.x - MAGE_SPOT.x) < 24 && Math.abs(p.y - MAGE_SPOT.y) < 6 ? mageSpot : null;
      if (p.where !== "village") return null;
      let best = null;
      NPCS.forEach((n) => {
        if (n.id === "nilson" && nightRef.current) return; // à noite ele está na torre
        const ns = npcState.current[n.id];
        const d = Math.abs(ns.x - p.x);
        if (d < 22 && Math.abs(p.y - (n.y ?? GROUND)) < 6 && (!best || d < best.d)) best = { d, s: npcSpots[n.id], x: ns.x };
      });
      if (!best) return null;
      best.s.x = best.x;
      return best.s;
    };

    // já dá para pagar o próximo nível? (a placa ganha uma setinha)
    const canUpgrade = (place) => {
      const cost = nextPlaceCost(gardenRef.current, place);
      return cost !== null && gardenRef.current.coins >= cost;
    };
    // a horta vista de cima
    const renderFarm = (g, gf, cam, top, t, isNight) => {
      const { cw, ch } = view.current;
      const p = st.current;
      const ox = -cam;
      const lv = artRef.current.levels.farm;
      drawForest(g, ox, top, cw, ch, artRef.current.season);
      g.drawImage(sceneImg(levelScene(EXTRA_SCENES.horta, lv)) || artRef.current.farmArt, ox, top);
      const now = Date.now();
      const tiles = gardenRef.current.tiles;
      const heroRow = Math.floor((p.fy - 4) / FT);
      const open = bedsAt(lv) * BED_COLS * BED_ROWS;
      const { sign } = farmLayout(lv);
      drawLevelSign(sign.r > heroRow ? gf : g, sign.c * FT + ox, sign.r * FT + top, lv, t, canUpgrade("farm"));
      tiles.forEach((tile, i) => {
        if (!tile || i >= open) return;
        const { c, r } = tileOfIndex(i);
        const x = c * FT + ox;
        const y = r * FT + top;
        if (x < -FT || x > cw || y < -FT * 2 || y > ch) return;
        drawSoilState(g, x, y, tile, now, t, weatherRef.current.rain);
        if (isBig(tile)) return;
        // plantas mais embaixo que o herói ficam na frente dele
        drawCrop(r > heroRow ? gf : g, x, y, tile, t);
      });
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
      const ok = bedIndex(tc, tr, lv) >= 0 || isWell(tc, tr, lv) || isGate(tc, tr, lv) || isFarmSign(tc, tr, lv);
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
      // quadradinho embaixo do mouse (até 3 de distância): amarelo
      const ht = hoverTile.current;
      if (ht && farmInReach(ht.c, ht.r, p) && (ht.c !== tc || ht.r !== tr)) {
        const hx = ht.c * FT + ox;
        const hy = ht.r * FT + top;
        if (bedIndex(ht.c, ht.r, lv) >= 0 || isWell(ht.c, ht.r, lv) || isFarmSign(ht.c, ht.r, lv)) {
          gf.fillStyle = "rgba(253, 224, 71, 0.16)";
          gf.fillRect(hx + 1, hy + 1, FT - 2, FT - 2);
          [[hx, hy, FT, 1], [hx, hy + FT - 1, FT, 1], [hx, hy, 1, FT], [hx + FT - 1, hy, 1, FT]].forEach(([a, b, w, h]) => rect(gf, a, b, w, h, "rgba(253, 224, 71, 0.85)"));
        }
      }
      // gotinhas da rega
      const tNow = performance.now() / 1000;
      splashes.current = splashes.current.filter((d) => tNow - d.t0 < 0.5);
      splashes.current.forEach((d) => {
        const k = tNow - d.t0;
        px(gf, d.x + d.vx * k + ox, d.y + d.vy * k + 60 * k * k + top, d.col || "#93c5fd");
      });
      if (isNight) {
        g.save();
        g.globalCompositeOperation = "multiply";
        g.fillStyle = "#5866a8";
        g.fillRect(0, 0, cw, ch);
        g.restore();
        gf.save();
        gf.globalCompositeOperation = "source-atop";
        gf.fillStyle = "rgba(30, 40, 90, 0.45)";
        gf.fillRect(0, 0, cw, ch);
        gf.restore();
      }
    };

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
      else drawForest(g, ox, top, cw, ch, A.season);
      if (zone === "mine") {
        g.drawImage(sceneImg(levelScene(EXTRA_SCENES.mina, lv)) || A.mineArt.c, ox + box.x, top + box.y);
        const mined = minedToday(G, now);
        const day = todayKey(now);
        ORE_SPOTS.forEach((s0, i) => {
          if (mined.includes(i) || !inZoneLevel(s0, lv)) return;
          drawOre(s0.r > heroRow ? gf : g, s0.c * FT + ox, s0.r * FT + top, oreTypeAt(day, i), zoneHits.current[`mine:${i}`] || 0, shakeOf(`mine:${i}`), (i * 7 + (i >> 2)) % ORE_VARIANTS);
        });
      } else {
        g.drawImage(sceneImg(levelScene(EXTRA_SCENES.madeireira, lv)) || A.woodsArt.c, ox + box.x, top + box.y);
        const trees = woodsTrees(G, TREE_SPOTS.length);
        TREE_SPOTS.forEach((s0, i) => {
          if (!inZoneLevel(s0, lv)) return;
          const stg = treeStage(trees[i], now);
          drawWoodTree(s0.r >= heroRow && stg >= 2 ? gf : g, s0.c * FT + ox, s0.r * FT + top, stg, A.season, t, shakeOf(`woods:${i}`), s0.type);
        });
      }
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
      const ok = isSign(zone, tc, tr, lv) || (zone === "mine" ? ore >= 0 && !minedToday(G, now).includes(ore) : treeAt(tc, tr, lv) >= 0);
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
        g.save();
        g.globalCompositeOperation = "multiply";
        g.fillStyle = "#5866a8";
        g.fillRect(0, 0, cw, ch);
        g.restore();
        gf.save();
        gf.globalCompositeOperation = "source-atop";
        gf.fillStyle = "rgba(30, 40, 90, 0.45)";
        gf.fillRect(0, 0, cw, ch);
        gf.restore();
      }
    };

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!document.querySelector(".pwd-editor")) {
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
    out: "Vá até a porta da árvore para entrar em casa. À esquerda da horta: a placa da vila, a mina (picareta) e a madeireira (machado). A vara encostada na árvore colhe maçãs da copa",
    in: "Explore a casa: baú, relógio, estante, cama e varanda",
    village: "Suba pela escada do tronco, escale os cipós ou use os ganchos no cabo. Aperte S duas vezes para descer de uma plataforma. A lojinha fica no primeiro andar, à esquerda, e a ferraria do José no chão",
    shop: "Fale com o Seu Bartolomeu no balcão para vender e comprar",
    forge: "Fale com o José: ele compra minérios e melhora a picareta e o machado",
    mage: "A torre do Mestre Nilson. De dia ele passeia pela vila; à noite fica aqui, perto do caldeirão",
    canopy: "No topo da copa: sente no banco ou deite na toalha para olhar as estrelas"
  };
  const hint = spot || inTop ? null : tx(HINTS[where] || HINTS.out);
  const keyFor = (s) => (UPISH.includes(s.act) ? "Num1 / ↑" : s.act === "down" || s.act === "rideDown" ? "Num1 / ↓" : "Num1");
  const seedCrop = CROPS[garden.seed] || CROPS.cenoura;
  const heroClass = classFor(hero, hero.cls);
  const heldNow = heldAt(hot, garden, where);
  const heldKey = `${heldNow.id}|${heldNow.item ? heldNow.item.id : ""}|${seedCrop.id}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const heldArt = useMemo(() => heldDrawing(heldNow, { id: `seed:${seedCrop.id}`, icon: seedCrop.icon }), [heldKey]);
  const hotLabel = (h) =>
    h.id === "hand"
      ? tx("Mão")
      : h.id === "pick"
        ? tx(itemName("picareta", "Picareta"))
        : h.id === "axe"
          ? tx(itemName("machado", "Machado"))
          : h.id === "weapon"
        ? tx(heroClass.itemName || "Arma")
        : h.id === "can"
          ? `${tx(itemName("regador", "Regador"))} ${garden.can}/${CAN_MAX}`
          : h.id === "rod"
            ? tx(itemName("vara-de-pesca", "Vara de pesca"))
            : h.id === "seed"
              ? `${tx("Semente")}: ${tx(seedCrop.name)}`
              : h.id === "item"
                ? tx(h.info.name)
                : tx("Vazio");
  hotLabelRef.current = hotLabel;
  const hotIcon = (h) =>
    h.id === "hand" ? (
      <small className="pw-slot-word">{tx("Mão")}</small>
    ) : h.id === "pick" ? (
      <ItemIcon id="pick" fallback={<span className="pw-slot-icon">⛏️</span>} />
    ) : h.id === "axe" ? (
      <ItemIcon id="axe" fallback={<span className="pw-slot-icon">🪓</span>} />
    ) : h.id === "weapon" ? (
      <ItemIcon id="weapon" cls={hero.cls} fallback={<span className="pw-slot-icon">{WEAPON_ICON[hero.cls] || "🗡️"}</span>} />
    ) : h.id === "can" ? (
      <ItemIcon id="can" fallback={<span className="pw-slot-icon">🚿</span>} />
    ) : h.id === "rod" ? (
      <ItemIcon id="rod" fallback={<span className="pw-slot-icon">🎣</span>} />
    ) : h.id === "seed" ? (
      <ItemIcon id={`seed:${seedCrop.id}`} fallback={<span className="pw-slot-icon">{seedCrop.icon}</span>} />
    ) : h.id === "item" ? (
      <ItemIcon id={h.item.id} cls={hero.cls} fallback={<span className="pw-slot-icon">{h.info.icon}</span>} />
    ) : null;

  return (
    <div ref={wrapRef} style={windowVars(night)} className={`pw-wrap ${night ? "is-night" : ""} ${dragging ? "dragging" : ""} ${inTop ? "in-farm" : ""} ${!gazing && hotOn ? "hot-on" : ""}`} onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => IS_TOUCH && e.preventDefault()}>
      <canvas ref={canvasRef} className="pw-canvas" />

      {where === "village" &&
        NPCS.filter((n) => n.id !== "nilson" || !night).map((n) => (
          <Villager key={n.id} n={n} night={night} refs={npcRefs} />
        ))}
      {where === "shop" && (
        <div ref={(el) => (npcRefs.current[VENDOR.id] = el)} className={`pw-hero pw-npc ${night ? "night inside" : ""}`}>
          <HeroModel hero={VENDOR.hero} cls={VENDOR.hero.cls} skinPath={npcSkinPath(VENDOR.id)} flip />
          <span className="pw-npc-name">{VENDOR.name}</span>
        </div>
      )}

      {where === "mage" && night && <Villager n={NPCS.find((n) => n.id === "nilson")} night refs={npcRefs} />}
      {where === "forge" && (
        <div ref={(el) => (npcRefs.current[SMITH.id] = el)} className={`pw-hero pw-npc pw-small ${night ? "night inside" : ""}`}>
          <HeroModel hero={SMITH.hero} cls={SMITH.hero.cls} skinPath={npcSkinPath(SMITH.id)} flip />
          <span className="pw-npc-name">{SMITH.name}</span>
        </div>
      )}
      <div ref={heroRef} className={`pw-hero ${night && where !== "mine" ? "night" : ""} ${where === "in" || where === "shop" || where === "forge" || where === "mage" ? "inside" : ""}`}>
        <HeroView
          hero={hero}
          pose={pose === "climb" ? "walk" : pose === "idle" ? null : pose}
          flip={facing < 0}
          noItem={pose === "zip" || pose === "swim" || heldNow.id !== "weapon"}
          held={pose === "zip" ? ZIP_HOOKS : pose === "swim" ? null : heldArt}
        />
      </div>

      <canvas ref={frontRef} className="pw-canvas pw-front" />

      {spot && !(bubble && spot.npc && spot.npc.id === bubble.npc) && (
        <button ref={promptRef} type="button" className="pw-prompt" onClick={() => (spot.act === "levelSign" ? openSignRef.current(spot.where) : spot.act === "leaveTop" ? leaveFarm() : act(spot))}>
          <kbd>{keyFor(spot)}</kbd>
          {spot.act === "sit" && sitting ? tx("Levantar") : spot.act === "pole" && poleHeld ? tx("Guardar a vara") : tx(spot.label)}
        </button>
      )}

      {hint && hintOn && !cine && !IS_TOUCH && !gazing && (
        <div className="pw-hint">
          <span>{hint}</span>
          <span className="pw-keys">
            <kbd>A</kbd>
            <kbd>D</kbd> {tx("andar")} · <kbd>{tx("Espaço")}</kbd> {tx("pular/nadar")} · <kbd>Num1</kbd> {tx("interagir")} · <kbd>Num2</kbd> {tx("atacar")} · <kbd>Num3</kbd> {tx("usar item")} · <kbd>1</kbd>–<kbd>9</kbd> {tx("escolher item")} · <kbd>Num8</kbd> {tx("barra")} · <kbd>Num4</kbd> {tx("inventário")} · <kbd>Num6</kbd> {tx("orbe")} · <kbd>Ctrl</kbd>+{tx("roda")} {tx("zoom")} · <kbd>L</kbd> {tx("cenário")}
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
            {(where === "mine" ? Object.keys(ORES).map((id) => `ore:${id}`) : ["wood:madeira", "wood:muda"])
              .filter((id) => countItem(garden, id) > 0)
              .map((id) => (
                <span key={id}>
                  {itemInfo(id).icon} {countItem(garden, id)}
                </span>
              ))}
          </div>
          {!IS_TOUCH && hintOn && (
            <div className="pw-hint pw-farm-hint">
              <span className="pw-keys">
                <kbd>W</kbd>
                <kbd>A</kbd>
                <kbd>S</kbd>
                <kbd>D</kbd> {tx("andar")} ·{" "}
                {where === "mine" ? (
                  <>
                    {tx("picareta na mão")} + <kbd>Num3</kbd> {tx("quebra o minério (voltam todo dia)")}
                  </>
                ) : (
                  <>
                    {tx("machado na mão")} + <kbd>Num3</kbd> {tx("corta a árvore")} · <kbd>Num3</kbd> {tx("no toco planta uma muda")}
                  </>
                )}{" "}
                · <kbd>Esc</kbd> {tx("sair")}
              </span>
            </div>
          )}
        </>
      )}
      {inFarm && (
        <>
          <div className="pw-farm-top">
            <b>{tx("Horta")}</b>
            <button type="button" className="pw-lvl-btn" title={tx("Ver níveis")} onClick={() => openSignRef.current("farm")}>
              {tx("nível")} {farmLv}
            </button>
            <span><Coin /> {garden.coins}</span>
            {CROP_IDS.filter((id) => countItem(garden, `crop:${id}`) > 0).map((id) => (
              <span key={id}>
                {CROPS[id].icon} {countItem(garden, `crop:${id}`)}
              </span>
            ))}
          </div>
          {!IS_TOUCH && hintOn && (
            <div className="pw-hint pw-farm-hint">
              <span className="pw-keys">
                <kbd>W</kbd>
                <kbd>A</kbd>
                <kbd>S</kbd>
                <kbd>D</kbd> {tx("andar")} · <kbd>Num1</kbd> {tx("colher")} · <kbd>Num3</kbd> {tx("usar item (semente planta, regador rega / enche no poço)")} · <kbd>Q</kbd> {tx("trocar semente")} · <kbd>Num4</kbd> {tx("inventário")} · <kbd>Esc</kbd> {tx("sair")}
              </span>
            </div>
          )}
        </>
      )}

      {!gazing && hotOn && (
        <div className="pw-hotbar" onPointerDown={(e) => e.stopPropagation()}>
          <div className="pw-hot-name">{hotLabel(heldAt(hot, garden, where))}</div>
          {Array.from({ length: HOT_LEN }, (_, i) => {
            const h = heldAt(i, garden, where);
            return (
              <button
                key={i}
                type="button"
                className={`pw-slot ${hot === i ? "on" : ""}`}
                onClick={() => {
                  if (h.id === "seed" && hot === i) updateGarden((g) => ({ g: nextSeed(g), ok: true }));
                  setHot(i);
                  sfx.play("tick");
                }}
                title={h.id === "seed" ? `${hotLabel(h)} · ${tx("clique de novo para trocar a semente")}` : hotLabel(h)}
              >
                <kbd className="pw-slot-num">{i === 9 ? 0 : i + 1}</kbd>
                {hotIcon(h)}
                {h.id === "seed" && <span className="pw-slot-count">{countItem(garden, `seed:${garden.seed}`)}</span>}
                {h.id === "item" && h.item.n > 1 && <span className="pw-slot-count">{h.item.n}</span>}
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
          <kbd>←</kbd>
          <kbd>→</kbd> {tx("inclinar a vara")} · <kbd>A</kbd>
          <kbd>D</kbd> {tx("andar")} · <kbd>Num1</kbd> {tx("guardar")}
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
          {tx("Olhando as estrelas")} · <kbd>1</kbd> / <kbd>Esc</kbd> {tx("para voltar")}
        </button>
      )}
      {toast && <div className="pw-toast">{toast}</div>}
      {invOpen && (
        <InventoryPanel hotOn={hotOn}
          garden={garden}
          hero={hero}
          update={updateGarden}
          onClose={() => setInvOpen(false)}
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
      {forgeOpen && <ForgePanel garden={garden} update={updateGarden} onClose={() => setForgeOpen(false)} />}
      {chestOpen && <ChestPanel hero={hero} where={where} hotIcon={hotIcon} hotLabel={hotLabel} garden={garden} update={updateGarden} onClose={() => setChestOpen(false)} />}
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
            {tx(WEATHER_TEXT(weather))} · {tx("muda às")} {new Date(weather.until).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </p>
          <p className="pw-sub">{tx("Zoom")}</p>
          <div className="pw-chips">
            {[0.75, 1, 1.5, 2, 3, 4].map((z) => (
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
          4
        </button>
      )}
      {IS_TOUCH && (
        <button type="button" className="pw-joy-toggle pw-bar-btn" title={tx("Barra de itens")} onClick={() => toggleHotRef.current()}>
          ▤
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
                  { label: "3", ready: true, press: () => heldApi.current.use("down") },
                  { label: "⤒", big: true, ready: true, press: jump }
                ]
              : [
                  { label: "1", ready: Boolean(spot) || poleHeld, press: press1 },
                  { label: "2", ready: true, press: () => heldApi.current.attack() },
                  { label: "3", ready: true, press: () => heldApi.current.use("down"), release: () => heldApi.current.use("up") },
                  { label: "6", ready: Boolean(garden.ring), press: () => useOrbRef.current() },
                  { label: "⤒", big: true, ready: true, press: jump }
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
    </div>
  );
}

/* ---------- ícone de item: skin da pasta (itens/...) ou o emoji/desenho ---------- */
function ItemIcon({ id, cls, fallback, className = "" }) {
  const path = itemSkinPath(id, cls);
  if (hasSkin(path)) return <img className={`pw-item-img ${String(id).startsWith("big:") ? "big" : ""} ${className}`} src={skinUrl(path)} alt="" draggable={false} />;
  const art = id === "weapon" ? `weapon:${cls}` : id;
  if (hasPixelIcon(art)) return <PixelIcon id={art} className={className} />;
  return fallback;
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
            <span className="pw-coins">{coins}</span>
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

// a bolsa (barra 1–0 + mochila), igual no inventário e no baú
function BagSlots({ garden, where, hotIcon, hotLabel, drag, sel, hot, hotOn, onSlotClick, caption }) {
  const slot = (i, bar) => {
    const s0 = garden.inv[i];
    const h = heldOf(s0, where, garden);
    const icon = s0 ? hotIcon(h) : null;
    const key = `slot:${i}`;
    return (
      <button
        key={i}
        type="button"
        data-drop={key}
        className={`pw-inv-slot ${bar ? "bar" : ""} ${h.info?.kind === "big" ? "giant" : ""} ${sel === i ? "on" : ""} ${bar && hotOn && hot === i ? "held" : ""} ${drag.over === key ? "over" : ""} ${s0 ? "" : "empty"}`}
        onPointerDown={(e) => s0 && drag.start(e, { from: "slot", i }, icon)}
        onClick={() => !drag.wasDrag() && onSlotClick(i, bar)}
        title={s0 ? hotLabel(h) : ""}
      >
        {bar && <span className="pw-inv-hotnum">{i === 9 ? 0 : i + 1}</span>}
        {icon}
        {h.id === "item" && h.info.kind === "fish" && <span className="pw-inv-rarity" style={{ background: h.info.fish.color }} />}
        {h.id === "item" && h.item.n > 1 && <span className="pw-inv-n">{h.item.n}</span>}
        {h.id === "seed" && <span className="pw-inv-n">{countItem(garden, `seed:${garden.seed}`)}</span>}
      </button>
    );
  };
  return (
    <div className="pw-bagslots">
      <div>
        <small className="pw-cap">{tx("Mochila")}</small>
        <div className="pw-well pw-cells">{Array.from({ length: INV_SIZE - HOT_SIZE }, (_, k) => slot(HOT_SIZE + k, false))}</div>
      </div>
      <div>
        <small className="pw-cap">{caption}</small>
        <div className="pw-well pw-cells">{Array.from({ length: HOT_SIZE }, (_, i) => slot(i, true))}</div>
      </div>
    </div>
  );
}

function InventoryPanel({ garden, hero, update, onClose, hot, hotOn, where, hotIcon, hotLabel, onPickHot }) {
  useLanguage();
  usePanelKeys(["4", "i"], onClose);
  const [sel, setSel] = useState(0);
  const drag = usePwDrag((p, to) => {
    if (p.from !== "slot" || !to.startsWith("slot:")) return;
    const j = +to.slice(5);
    if (j === p.i) return;
    update((g) => ({ g: moveSlot(g, p.i, j), ok: true }));
    sfx.play("drop");
    setSel(j);
  });
  const heroClass = classFor(hero, hero.cls);
  const ringOrb = garden.ring ? ORBS[garden.ring] : null;
  const isRing = sel === "ring";
  const slot = isRing ? null : garden.inv[sel];
  const isTool = isRing || Boolean(slot && String(slot.id).startsWith("tool:"));
  const toolId = isRing ? "ring" : isTool ? slot.id.slice(5) : null;
  const info = slot && !isTool ? itemInfo(slot.id) : null;

  return (
    <Win title={tx("Inventário")} coins={<><Coin /> {garden.coins}</>} lead={<span className="pw-cap">{tx("Arraste para organizar · clique para ver")}</span>} onClose={onClose}>
        {drag.ghostEl}
        <div className="pw-inv-main">
          <div className="pw-inv-hero pw-well">
            <div className="pw-inv-hero-stage">
              <HeroModel hero={hero} cls={hero.cls} />
            </div>
            <b>{tx(heroClass.name)}</b>
            <div className="pw-inv-equip">
              <small>{tx("Anel")}</small>
              <button type="button" className={`pw-inv-slot ${isRing ? "on" : ""}`} title={tx("Anel")} onClick={() => setSel("ring")}>
                <ItemIcon id={ringOrb ? `orb:${ringOrb.id}` : "ring"} fallback={<span className="pw-inv-icon">{ringOrb ? ringOrb.icon : "💍"}</span>} />
              </button>
            </div>
          </div>
          <BagSlots
            garden={garden}
            where={where}
            hotIcon={hotIcon}
            hotLabel={hotLabel}
            drag={drag}
            sel={sel}
            hot={hot}
            hotOn={hotOn}
            caption={`${tx("Barra de itens")} · ${hotOn ? tx("clique para pôr na mão") : tx("abra a barra (Num8) para trocar")}`}
            onSlotClick={(i, bar) => {
              setSel(i);
              // trocar o que está na mão: só com a barra de itens aberta
              if (bar && hotOn) onPickHot(i);
            }}
          />
        </div>
        <div className="pw-inv-info pw-paper">
          <span className="pw-cell">
            {isRing ? <ItemIcon id={ringOrb ? `orb:${ringOrb.id}` : "ring"} fallback={null} /> : slot ? hotIcon(heldOf(slot, where, garden)) : null}
          </span>
          <div className="pw-inv-text">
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
              <small>{tx("A arma do seu personagem. Muda junto com a classe.")}</small>
            </>
          )}
          {isTool && toolId === "can" && (
            <>
              <b>{tx("Regador")}</b>
              <small>
                {tx("Água")}: {garden.can}/{CAN_MAX}. {tx("Escolha o regador na barra e aperte Num3: na horta rega; no poço ou na beira do lago enche.")}
              </small>
            </>
          )}
          {isTool && toolId === "rod" && (
            <>
              <b>{tx("Vara de pesca")}</b>
              <small>{tx("Escolha a vara na barra e vá até a beira do lago: segure Num3 para medir a força e solte para lançar. Quando aparecer o \"!\", aperte Num3 para fisgar. O peixe dá voltas na água: puxe (Num3, Espaço, clique ou toque) na hora em que ele cruzar a rede. No meio dourado vale por dois puxões; fora da rede arrebenta um fio, e são só três. Quanto mais raro o peixe, mais manhas ele tem.")}</small>
            </>
          )}
          {isTool && toolId === "pick" && (
            <>
              <b>{tx("Picareta")}</b>
              <small>{tx("Na mina: com ela na mão, aperte Num3 de frente para um minério até quebrar. Os minérios voltam todo dia.")}</small>
            </>
          )}
          {isTool && toolId === "axe" && (
            <>
              <b>{tx("Machado")}</b>
              <small>{tx("Na madeireira: com ele na mão, aperte Num3 de frente para uma árvore adulta até derrubar. Dá madeira e muda.")}</small>
            </>
          )}
          {isTool && toolId === "ring" && (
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
          {!isTool && !isRing &&
            (info ? (
              <>
                <b>
                  {tx(info.name)} {slot ? ` × ${slot.n}` : ""}
                </b>
                {info.kind === "crop" && (
                  <small>
                    {tx("Dá para comer: coloque na barra e aperte Num3")}.{" "}
                    {tx("Venda na lojinha da vila (Seu Bartolomeu)")}: <Coin /> {info.crop.sell} {tx("cada")}
                  </small>
                )}
                {info.kind === "big" && (
                  <small>
                    {tx("Colheita rara: 4 plantas iguais juntas (2 × 2) têm 30% de chance de virar uma gigante.")} {tx("Vale")} <Coin /> {bigSell(info.crop.id)} {tx("na lojinha da vila")} ({BIG_VALUE}×).
                  </small>
                )}
                {(info.kind === "ore" || info.kind === "wood" || info.kind === "sapling") && (
                  <small>
                    {info.kind === "sapling" ? `${tx("Plante num toco da madeireira (muda na mão + Num3): vira árvore em 3 dias, em 4 fases")}. ` : ""}
                    {tx("Vale")} <Coin /> {info.kind === "ore" ? info.ore.sell : WOODS[info.kind === "sapling" ? "muda" : "madeira"].sell} {tx("na lojinha da vila")}
                  </small>
                )}
                {info.kind === "food" && (
                  <small>
                    {tx("Colhida na copa com a vara ao lado da árvore. Coloque na barra e aperte Num3 para comer")} · {tx("vale")} <Coin /> {APPLE.sell} {tx("na lojinha")}
                  </small>
                )}
                {info.kind === "fish" && (
                  <small>
                    <span className="pw-rarity" style={{ color: info.fish.color }}>
                      ● {tx(info.fish.rarity)}
                    </span>{" "}
                    · {tx("Vale")} <Coin /> {info.fish.sell} {tx("na lojinha da vila")}
                  </small>
                )}
                {info.kind === "seed" && (
                  <>
                    <small>
                      {tx("Cresce em")} {Math.round(info.crop.grow / 60000)} min {tx("com a terra molhada")} {tx("(seca, no dobro do tempo)")}.
                    </small>
                    <button
                      type="button"
                      className="pw-bt"
                      onClick={() => {
                        update((g) => ({ g: { ...g, seed: info.crop.id }, ok: true }));
                        sfx.play("tick");
                      }}
                    >
                      {garden.seed === info.crop.id ? tx("Semente escolhida para plantar") : tx("Escolher para plantar (Num3)")}
                    </button>
                  </>
                )}
              </>
            ) : (
              <small>{tx("Espaço vazio. Arraste qualquer item (ferramentas também) para cá.")}</small>
            ))}
          </div>
        </div>
    </Win>
  );
}

/* ---------- baú da casa: guarda até 5 mil itens ---------- */
function ChestPanel({ garden, update, onClose, hero, where, hotIcon, hotLabel }) {
  useLanguage();
  usePanelKeys([], onClose);
  const total = chestTotal(garden);
  const ids = Object.keys(garden.chest || {}).sort((a, b) => itemInfo(a).name.localeCompare(itemInfo(b).name));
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
    <Win title={tx("Baú")} coins={`${total} / ${CHEST_MAX}`} lead={<span className="pw-cap">{ids.length ? tx("Guardado no baú · clique para pegar ou arraste") : tx("O baú está vazio. Arraste itens para cá.")}</span>} onClose={onClose}>
      {drag.ghostEl}
      <div>
        <div className={`pw-well pw-cells pw-chest-grid ${drag.over === "chest" ? "over" : ""}`} data-drop="chest">
              {ids.map((id) => {
                const n = garden.chest[id];
                const h = heldOf({ id, n }, where, garden);
                const icon = hotIcon(h);
                return (
                  <button
                    key={id}
                    type="button"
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
        <button
          type="button"
          className="pw-bt"
          onClick={() => {
            onClose();
            window.dispatchEvent(new Event("orbe-open-hero-menu"));
          }}
        >
          {tx("Personagem")}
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
              hotOn={false}
              caption={tx("Barra de itens")}
              onSlotClick={(i) => garden.inv[i] && store(i)}
            />
    </Win>
  );
}

/* ---------- ferraria do José ---------- */
/* ---------- placa do nível: tamanho e preço de cada um ---------- */
const PLACE_WHAT = { farm: "quadradinhos de terra", mine: "minérios por dia", woods: "árvores" };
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
                    <Coin /> {PLACE_COST[lv - 1]}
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

function ForgePanel({ garden, update, onClose }) {
  useLanguage();
  usePanelKeys(["1"], onClose);
  const [tab, setTab] = useState("melhorar");
  const [msg, setMsg] = useState(null);
  const run = (fn, okText, sound = "coin") => {
    const r = update(fn);
    if (r.ok) {
      sfx.play(sound);
      setMsg(okText);
    } else setMsg(tx(r.msg || "Não deu"));
  };
  const TOOLS_UP = [
    { id: "pick", name: "Picareta", icon: "⛏️", what: "1 golpe a menos em cada minério" },
    { id: "axe", name: "Machado", icon: "🪓", what: "1 golpe a menos em cada árvore" }
  ];
  return (
    <Win kind="shop" title={tx("Ferraria do José")} coins={<><Coin /> {garden.coins}</>} lead={<Seller who={SMITH} text={msg || tx("Ô trem bão! Traz minério que eu pago bem, e deixo suas ferramentas tinindo, uai.")} size={0.55} />} onClose={onClose}>
        <Tabs tab={tab} setTab={setTab} list={[["melhorar", "pick", "Melhorar ferramentas"], ["vender", "ore:ferro", "Vender minérios (+10%)"]]} />
        <div className="pw-shop-list">
          {tab === "melhorar" &&
            TOOLS_UP.map((t) => {
              const lv = toolLevel(garden, t.id);
              const next = TOOL_LEVELS[lv + 1];
              const have = next ? countItem(garden, `ore:${next.ore}`) : 0;
              const can = next && garden.coins >= next.coins && have >= next.n;
              return (
                <div key={t.id} className={`pw-shop-row pw-paper ${next && !can ? "dim" : ""}`}>
                  <span className="pw-cell">
                    <ItemIcon id={t.id} fallback={t.icon} />
                  </span>
                  <span className="pw-shop-name">
                    <b>
                      {tx(t.name)} {tx(TOOL_LEVELS[lv].name).toLowerCase()}
                    </b>
                    <small>
                      {next
                        ? `${tx("Próximo")}: ${tx(next.name).toLowerCase()} · ${next.coins} ${tx("moedas")} + ${next.n} ${tx(ORES[next.ore].name).toLowerCase()} (${tx("você tem")} ${have}) · ${tx(t.what)}`
                        : tx("No melhor nível!")}
                    </small>
                  </span>
                  {next && (
                    <span className="pw-shop-act">
                    <button type="button" className="pw-bt go" disabled={!can} onClick={() => run((g) => upgradeTool(g, t.id), `${tx("Pronto! Sua")} ${tx(t.name).toLowerCase()} ${tx("ficou")} ${tx(next.name).toLowerCase()}. ${tx("Trem bão!")}`, "crack")}>
                      {tx("Melhorar")}
                    </button>
                    </span>
                  )}
                </div>
              );
            })}
          {tab === "vender" &&
            Object.keys(ORES).map((id) => {
              const o = ORES[id];
              const have = countItem(garden, `ore:${id}`);
              const price = smithPrice(id);
              return (
                <div key={id} className={`pw-shop-row pw-paper ${have ? "" : "dim"}`}>
                  <span className="pw-cell">
                    <ItemIcon id={`ore:${id}`} fallback={o.icon} />
                  </span>
                  <span className="pw-shop-name">
                    <b>{tx(o.name)}</b>
                    <small>
                      {tx("Você tem")} {have} · <Coin /> {price} {tx("cada")}
                    </small>
                  </span>
                  <span className="pw-shop-act">
                  <button type="button" className="pw-bt go" disabled={!have} onClick={() => run((g) => sellToSmith(g, id, 1), `+🪙 ${price}! ${tx("Uai, que beleza!")}`)}>
                    {tx("Vender 1")}
                  </button>
                  <button type="button" className="pw-bt" disabled={have < 2} onClick={() => run((g) => sellToSmith(g, id, have), `+🪙 ${price * have}! ${tx("Ô trem bão!")}`)}>
                    {tx("Tudo")}
                  </button>
                  </span>
                </div>
              );
            })}
        </div>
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
    window.dispatchEvent(new CustomEvent("orbe-exchange-diamonds", { detail: { n, reason: `${cost} moedas do Santuário (com o Alberto)` } }));
    sfx.play("coin");
    setMsg(`+💎 ${n}! ${tx("Croac! Brilha que é uma beleza!")}`);
  };
  return (
    <Win kind="shop" title={tx("Alberto, o Anfíbio")} coins={<><ItemIcon id="ticket" className="pw-coin-img" fallback="🎟️" /> {tickets} <Coin /> {garden.coins}</>} lead={<Seller who={FROG} text={msg || tx("Croac! Os tickets que você ganha no Videogame valem moedas comigo: 10 tickets, 1 moeda. E 500 moedas viram 1 💎!")} size={0.6} />} onClose={onClose}>
        <div className="pw-shop-list">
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
        </div>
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
        <Tabs tab={tab} setTab={setTab} list={[["vender", "crop:trigo", "Vender colheita e peixes"], ["comprar", "seed:trigo", "Comprar sementes"]]} />
        <div className="pw-shop-list">
          {tab === "vender" &&
            [...CROP_IDS.map((id) => `big:${id}`), ...Object.keys(ORES).map((id) => `ore:${id}`), "wood:madeira", "wood:muda"]
              .filter((id) => countItem(garden, id) > 0)
              .map((id) => {
                const it = itemInfo(id);
                const have = countItem(garden, id);
                const price = priceOf(id);
                return (
                  <div key={id} className="pw-shop-row pw-paper">
                    <span className="pw-cell">
                      <ItemIcon id={id} fallback={it.icon} />
                    </span>
                    <span className="pw-shop-name">
                      <b>{tx(it.name)}</b>
                      <small>
                        {tx("Você tem")} {have} · <Coin /> {price} {tx("cada")}
                      </small>
                    </span>
                    <span className="pw-shop-act">
                    <button type="button" className="pw-bt go" onClick={() => run((g) => sellItem(g, id, 1), `+🪙 ${price}! ${tx("Oinc!")}`)}>
                      {tx("Vender 1")}
                    </button>
                    <button type="button" className="pw-bt" disabled={have < 2} onClick={() => run((g) => sellItem(g, id, have), `+🪙 ${price * have}! ${tx("Oinc oinc!")}`)}>
                      {tx("Tudo")}
                    </button>
                    </span>
                  </div>
                );
              })}
          {tab === "vender" && countItem(garden, "food:maca") > 0 && (
            <div className="pw-shop-row pw-paper">
              <span className="pw-cell">
                <ItemIcon id="food:maca" fallback={APPLE.icon} />
              </span>
              <span className="pw-shop-name">
                <b>{tx(APPLE.name)}</b>
                <small>
                  {tx("Você tem")} {countItem(garden, "food:maca")} · <Coin /> {APPLE.sell} {tx("cada")}
                </small>
              </span>
              <span className="pw-shop-act">
              <button type="button" className="pw-bt go" onClick={() => run((g) => sellItem(g, "food:maca", 1), `+🪙 ${APPLE.sell}! ${tx("Maçã fresquinha, oinc!")}`)}>
                {tx("Vender 1")}
              </button>
              <button
                type="button"
                className="pw-bt"
                disabled={countItem(garden, "food:maca") < 2}
                onClick={() => {
                  const n = countItem(garden, "food:maca");
                  run((g) => sellItem(g, "food:maca", n), `+🪙 ${APPLE.sell * n}! ${tx("Oinc oinc!")}`);
                }}
              >
                {tx("Tudo")}
              </button>
              </span>
            </div>
          )}
          {tab === "vender" &&
            FISH_IDS.filter((id) => countItem(garden, `fish:${id}`) > 0).map((id) => {
              const f = FISH[id];
              const have = countItem(garden, `fish:${id}`);
              return (
                <div key={id} className="pw-shop-row pw-paper">
                  <span className="pw-cell">
                    <ItemIcon id={`fish:${id}`} fallback={f.icon} />
                  </span>
                  <span className="pw-shop-name">
                    <b>
                      {tx(f.name)} <span className="pw-rarity" style={{ color: f.color }}>● {tx(f.rarity)}</span>
                    </b>
                    <small>
                      {tx("Você tem")} {have} · <Coin /> {f.sell} {tx("cada")}
                    </small>
                  </span>
                  <span className="pw-shop-act">
                  <button type="button" className="pw-bt go" onClick={() => run((g) => sellItem(g, `fish:${id}`, 1), `+🪙 ${f.sell}! ${tx("Que peixão, oinc!")}`)}>
                    {tx("Vender 1")}
                  </button>
                  <button type="button" className="pw-bt" disabled={have < 2} onClick={() => run((g) => sellItem(g, `fish:${id}`, have), `+🪙 ${f.sell * have}! ${tx("Oinc oinc!")}`)}>
                    {tx("Tudo")}
                  </button>
                  </span>
                </div>
              );
            })}
          {CROP_IDS.map((id) => {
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
                      {tx("Você tem")} {have} · <Coin /> {c.sell} {tx("cada")}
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
                    <Coin /> {c.seed} · {Math.round(c.grow / 60000)} min · {tx("vende por")} <Coin /> {c.sell}{c.drop ? ` (${c.drop.join("-")} ${tx("por colheita")})` : ""} · {tx("você tem")} {seeds}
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
        </div>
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

// miniatura do cenário (pedacinho do mundo em volta da casa)
function ScenePreview({ id, season, night }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    const w = 300;
    c.width = w;
    c.height = VH;
    const far = buildFar(id, season);
    const mid = buildMid(id, season);
    const { c: world, lights } = buildWorld(id, season);
    const focus = id === "praia" ? SCENES.praia.sand + 60 : id === "ilha" ? 1260 : TX + 120;
    const cam = focus - w / 2;
    drawSky(g, w, night, 0);
    g.drawImage(far, Math.round(-900 - cam * FAR), -FAR_PAD);
    if (mid) g.drawImage(mid, Math.round(-900 - cam * MID), -PAD);
    g.drawImage(world, -cam, -PAD);
    if (night) drawNight(g, w, lights, -cam, false);
  }, [id, season, night]);
  return <canvas ref={ref} className="pw-preview" />;
}

